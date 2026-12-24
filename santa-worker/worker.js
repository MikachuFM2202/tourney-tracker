/* Secret Santa draw. One Durable Object holds the whole draw, so two people who
   tap at the same moment can never get the same person.

   GET  /state                    who is in, who has drawn (never who got whom, until the reveal)
   POST /draw  {id, claim}        draw for id. The phone makes up `claim` and keeps it: the same
                                  claim always gets the same answer, any other claim is refused.
   POST /shuffle                  open to everyone: clears all draws, keeps who is in
   POST /admin {pw, action, id}   in | out | release | reveal | hide | reset */
import { DurableObject } from 'cloudflare:workers';

const PEOPLE = ['rosie', 'mika', 'barath', 'anand', 'ash', 'cynthia', 'maddy', 'karthi', 'isla', 'jolene'];
const START_OUT = ['cynthia']; // not confirmed yet
const SITE = 'https://mikachufm2202.github.io';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const fresh = () => ({ in: PEOPLE.filter((p) => !START_OUT.includes(p)), to: {}, claim: {}, revealed: false });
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

export class Draw extends DurableObject {
  load() { return this.ctx.storage.kv.get('s') || fresh(); }
  keep(s) { this.ctx.storage.kv.put('s', s); }
  view(s) {
    return {
      people: PEOPLE.map((id) => ({ id, in: s.in.includes(id), drawn: !!s.claim[id] })),
      revealed: s.revealed, pairs: s.revealed ? s.to : null, shuffled: s.shuffled || 0,
    };
  }
  async state() { return { status: 200, body: this.view(this.load()) }; }

  async draw(id, claim) {
    const s = this.load();
    if (!PEOPLE.includes(id) || typeof claim !== 'string' || !/^[\w-]{16,64}$/.test(claim)) return no(400, 'bad');
    if (!s.in.includes(id)) return no(409, 'out');
    if (s.claim[id] && s.claim[id] !== claim) return no(409, 'taken');
    if (!s.to[id]) {
      const to = pick(s, id);
      if (!to) return no(409, 'nobody');
      s.to[id] = to;
    }
    s.claim[id] = claim;
    this.keep(s);
    return { status: 200, body: { to: s.to[id], state: this.view(s) } };
  }

  async shuffle() {
    const s = this.load();
    if (s.revealed) return no(409, 'revealed');
    const next = { ...fresh(), in: s.in, shuffled: Date.now() };
    this.keep(next);
    return { status: 200, body: { state: this.view(next) } };
  }

  async admin(pw, action, id) {
    const now = Date.now(), kv = this.ctx.storage.kv;
    const miss = (kv.get('miss') || []).filter((t) => now - t < 600000);
    if (miss.length >= 15) return no(429, 'wait');
    if (!this.env.ADMIN_PW || String(pw || '').trim().toLowerCase() !== this.env.ADMIN_PW) { kv.put('miss', [...miss, now]); return no(403, 'password'); }
    let s = this.load();
    if (action === 'reset') s = fresh();
    else if (action === 'reveal' || action === 'hide') s.revealed = action === 'reveal';
    else if (action !== 'check') {
      if (!PEOPLE.includes(id)) return no(400, 'bad');
      if (action === 'release') delete s.claim[id]; // keeps the same person, so nobody else's draw changes
      else if (action === 'in') { if (!s.in.includes(id)) s.in = PEOPLE.filter((p) => p === id || s.in.includes(p)); }
      else if (action === 'out') {
        if (s.to[id] || Object.values(s.to).includes(id)) return no(409, 'involved');
        s.in = s.in.filter((p) => p !== id);
      } else return no(400, 'bad');
      if (stuck(s)) return no(409, 'stuck');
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
    if (path === '/admin') return send(await draw.admin(b.pw, b.action, b.id));
    return send(no(404, 'not found'));
  },
};
