/* Secret Santa draw. One Durable Object holds the whole draw, so two people who
   tap at the same moment can never get the same person.

   GET  /state                    who is in, who has drawn (never who got whom, until the reveal)
   POST /draw  {id, claim}        draw for id. The phone makes up `claim` and keeps it: the same
                                  claim always gets the same answer, any other claim is refused.
   POST /shuffle                  open to everyone: clears all draws, keeps who is in
   POST /mine {id, claim}         has this phone's person changed since it last looked?
   POST /people {action, id, n}   open to everyone: add {n} | in | out | remove {id}
   POST /admin {pw, action, id}   check | release | reveal | hide | reset */
import { DurableObject } from 'cloudflare:workers';

const PEOPLE = ['rosie', 'mika', 'barath', 'anand', 'ash', 'cynthia', 'maddy', 'karthi', 'isla', 'jolene'];
const START_OUT = ['cynthia']; // not confirmed yet
const SITE = 'https://mikachufm2202.github.io';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const MAX = 24; // names on the list, extras included
const NAME = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’-]{0,13}$/u;

const fresh = () => ({ in: PEOPLE.filter((p) => !START_OUT.includes(p)), to: {}, claim: {}, revealed: false });
const all = (s) => [...PEOPLE, ...(s.extra || []).map((x) => x.id)];
const no = (status, error) => ({ status, body: { error } });

function rand(n) {
  const lim = Math.floor(2 ** 32 / n) * n, b = new Uint32Array(1);
  do crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}
/* people still to draw, and people nobody has drawn yet */
export function left(s) {
  const taken = new Set(Object.values(s.to));
  return { givers: s.in.filter((p) => !s.to[p]), free: s.in.filter((p) => !taken.has(p)) };
}
/* The draw only gets stuck when the last person to draw is also the last one left to be drawn. */
export function stuck(s) {
  const l = left(s);
  return l.givers.length === 1 && l.free[0] === l.givers[0];
}
export function pick(s, id) {
  const ok = left(s).free.filter((r) => r !== id && !stuck({ ...s, to: { ...s.to, [id]: r } }));
  return ok.length ? ok[rand(ok.length)] : null;
}

/* Call after the list of people changed. Gives a new person to anyone who lost theirs, keeps the draw
   finishable, moves as few people as possible, and marks those whose person changed. */
export function settle(s, was) {
  const swap = (id) => { // id has only themselves left: take someone's person and give them id instead
    const w = s.in.filter((p) => p !== id && s.to[p]);
    if (w.length) { const g = w[rand(w.length)]; s.to[id] = s.to[g]; s.to[g] = id; }
  };
  for (const id of s.in) if (was[id] && !s.to[id]) { const to = pick(s, id); if (to) s.to[id] = to; else swap(id); }
  if (stuck(s)) { const id = left(s).givers[0]; swap(id); delete s.to[id]; }
  s.changed = s.changed || {};
  for (const id of s.in) if (s.claim[id] && s.to[id] !== was[id]) s.changed[id] = true;
}
export function takeOut(s, id) {
  const was = { ...s.to };
  s.in = s.in.filter((p) => p !== id);
  delete s.to[id]; delete s.claim[id]; delete (s.changed || {})[id];
  for (const g in s.to) if (s.to[g] === id) delete s.to[g];
  settle(s, was);
}
export function putIn(s, id) {
  const was = { ...s.to };
  s.in = all(s).filter((p) => p === id || s.in.includes(p));
  settle(s, was);
}

export class Draw extends DurableObject {
  load() { return this.ctx.storage.kv.get('s') || fresh(); }
  keep(s) { this.ctx.storage.kv.put('s', s); }
  view(s) {
    return {
      people: all(s).map((id) => ({ id, n: (s.extra || []).find((x) => x.id === id)?.n, in: s.in.includes(id), drawn: !!s.claim[id] })),
      revealed: s.revealed, pairs: s.revealed ? s.to : null, shuffled: s.shuffled || 0, list: s.list || 0,
    };
  }
  async state() { return { status: 200, body: this.view(this.load()) }; }

  async draw(id, claim) {
    const s = this.load();
    if (!all(s).includes(id) || typeof claim !== 'string' || !/^[\w-]{16,64}$/.test(claim)) return no(400, 'bad');
    if (!s.in.includes(id)) return no(409, 'out');
    if (s.claim[id] && s.claim[id] !== claim) return no(409, 'taken');
    if (!s.to[id]) {
      const to = pick(s, id);
      if (!to) return no(409, 'nobody');
      s.to[id] = to;
    }
    s.claim[id] = claim;
    if (s.changed) delete s.changed[id];
    this.keep(s);
    return { status: 200, body: { to: s.to[id], state: this.view(s) } };
  }

  async shuffle() {
    const s = this.load();
    if (s.revealed) return no(409, 'revealed');
    const next = { ...fresh(), in: s.in, extra: s.extra, list: s.list, shuffled: Date.now() };
    this.keep(next);
    return { status: 200, body: { state: this.view(next) } };
  }

  async mine(id, claim) {
    const s = this.load();
    return { status: 200, body: { changed: !!claim && s.claim[id] === claim && !!(s.changed || {})[id] } };
  }

  async people(action, id, n) {
    const s = this.load(), extra = s.extra || [];
    if (s.revealed) return no(409, 'revealed');
    if (action === 'add') {
      const name = String(n || '').normalize('NFC').replace(/\s+/g, ' ').trim(), same = name.toLowerCase();
      if (!NAME.test(name)) return no(400, 'name');
      if (PEOPLE.includes(same) || extra.some((x) => x.n.toLowerCase() === same)) return no(409, 'exists');
      if (all(s).length >= MAX) return no(409, 'full');
      id = 'x' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
      s.extra = [...extra, { id, n: name }];
      putIn(s, id);
    } else {
      if (!all(s).includes(id)) return no(400, 'bad');
      const here = s.in.includes(id);
      if (action === 'in') { if (!here) putIn(s, id); }
      else if (action === 'out' || action === 'remove') {
        if (action === 'remove' && PEOPLE.includes(id)) return no(400, 'bad');
        if (here) { if (s.in.length < 3) return no(409, 'few'); takeOut(s, id); }
        if (action === 'remove') s.extra = extra.filter((x) => x.id !== id);
      } else return no(400, 'bad');
    }
    s.list = Date.now();
    this.keep(s);
    return { status: 200, body: { state: this.view(s) } };
  }

  async admin(pw, action, id) {
    const now = Date.now(), kv = this.ctx.storage.kv;
    const miss = (kv.get('miss') || []).filter((t) => now - t < 600000);
    if (miss.length >= 15) return no(429, 'wait');
    if (!this.env.ADMIN_PW || String(pw || '').trim().toLowerCase() !== this.env.ADMIN_PW) { kv.put('miss', [...miss, now]); return no(403, 'password'); }
    let s = this.load();
    if (action === 'reset') s = { ...fresh(), extra: s.extra, in: s.in, list: s.list, shuffled: Date.now() };
    else if (action === 'reveal' || action === 'hide') s.revealed = action === 'reveal';
    else if (action !== 'check') {
      if (action !== 'release' || !all(s).includes(id)) return no(400, 'bad');
      delete s.claim[id]; // keeps the same person, so nobody else's draw changes
    }
    this.keep(s);
    return { status: 200, body: { state: this.view(s) } };
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const okOrigin = origin === SITE || (env.DEV === '1' && LOCAL.test(origin));
    const headers = {
      'Access-Control-Allow-Origin': okOrigin ? origin : SITE, 'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin', 'Cache-Control': 'no-store',
    };
    const send = (r) => Response.json(r.body, { status: r.status, headers });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const path = new URL(req.url).pathname, draw = env.DRAW.get(env.DRAW.idFromName('2026'));
    if (req.method === 'GET' && path === '/state') return send(await draw.state());
    if (req.method !== 'POST' || !okOrigin) return send(no(404, 'not found'));
    if (path === '/shuffle') return send(await draw.shuffle());
    let b;
    try { b = await req.json(); } catch { b = null; }
    if (!b || typeof b !== 'object') return send(no(400, 'bad'));
    if (path === '/draw') return send(await draw.draw(b.id, b.claim));
    if (path === '/mine') return send(await draw.mine(b.id, b.claim));
    if (path === '/people') return send(await draw.people(b.action, b.id, b.n));
    if (path === '/admin') return send(await draw.admin(b.pw, b.action, b.id));
    return send(no(404, 'not found'));
  },
};
