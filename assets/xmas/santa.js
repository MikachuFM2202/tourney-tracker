/* Christmas tab: Secret Santa draw. The draw itself runs on the small server in santa-worker/.
   The spin is a 1960s TV scene change: a head flies at the screen, spinning, over a sunburst. */
import { mountGames } from './games.js?v=3';

const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const API = LOCAL ? 'http://localhost:8787' : 'https://casual-sg-santa.mikachufm2202.workers.dev';
const PIC = (id) => new URL(id + '.webp?v=2', import.meta.url).href;
/* photos already wear a hat; the letters get a drawn one: [centre x %, top %, turn in degrees, width % if not 66] */
const PEOPLE = [
  { id: 'rosie', n: 'Rosie', pic: 1 },
  { id: 'mika', n: 'Mika', pic: 1 },
  { id: 'barath', n: 'Barath', pic: 1 },
  { id: 'anand', n: 'Anand', pic: 1 },
  { id: 'ash', n: 'Ash', pic: 1 },
  { id: 'cynthia', n: 'Cynthia', c: '#8e44ad', hat: [50, -14, 0] },
  { id: 'maddy', n: 'Maddy', pic: 1 },
  { id: 'karthi', n: 'Karthi', pic: 1 },
  { id: 'isla', n: 'Isla', c: '#c2410c', hat: [50, -14, 0] },
  { id: 'jolene', n: 'Jolene', c: '#0e7490', hat: [50, -14, 0] },
];
const BY = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));
const HUES = ['#b4235a', '#15803d', '#1d4ed8', '#a16207', '#6d28d9', '#0f766e', '#be3a1e', '#475569'];
function meet(list) { // people added on the site join the same lists the draw and the games use
  list.forEach((x) => { if (!BY[x.id]) PEOPLE.push(BY[x.id] = { id: x.id, n: x.n, more: 1, c: HUES[parseInt(x.id.slice(1, 7), 16) % HUES.length], hat: [50, -14, 0] }); });
  for (let i = PEOPLE.length - 1; i >= 0; i--) if (PEOPLE[i].more && !list.some((x) => x.id === PEOPLE[i].id)) PEOPLE.splice(i, 1);
}
/* the colour the $5 gift must be. Worked out from who gets the gift and the last reshuffle, so it stays the same
   on every look, and nobody shares a colour until there are more people than colours */
const COLOURS = [['Red', '#d3202b'], ['Green', '#15803d'], ['Blue', '#1d4ed8'], ['Yellow', '#facc15'], ['Orange', '#f97316'], ['Purple', '#7e22ce'],
  ['Pink', '#f472b6'], ['White', '#ffffff'], ['Black', '#111111'], ['Brown', '#7c4a21'], ['Gold', '#d4a017'], ['Silver', '#b8c0c8']];
export function colourFor(id, st) {
  const mix = COLOURS.slice();
  let h = (st.shuffled || 0) % 4294967296 >>> 0;
  for (let i = mix.length - 1; i > 0; i--) {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const j = ((t ^ (t >>> 14)) >>> 0) % (i + 1); [mix[i], mix[j]] = [mix[j], mix[i]];
  }
  return mix[Math.max(0, st.people.findIndex((x) => x.id === id)) % mix.length];
}
const PLAN = [
  ['7:45 am', 'Meet at ECP', 'Meeting spot to be confirmed in the chat'],
  ['8:00 am', 'Simple volleyball', ''],
  ['10:30 am', 'Cool down and wash up', ''],
  ['11:00 am', '$5 Surprise Santa shopping', 'FairPrice or other shops in the area. 45 minutes, keep it secret!'],
  ['11:45 am', 'Gather back', ''],
  ['12:00 pm', 'BYO lunch and gift exchange', ''],
];
const HAT = '<svg viewBox="0 0 200 120" aria-hidden="true"><path d="M22 92C38 34 92 2 132 14c30 9 46 34 50 62-14-14-26-20-38-20 14 12 24 24 28 40Z" fill="#d3202b" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><circle cx="182" cy="82" r="15" fill="#fff" stroke="#dfe6ee" stroke-width="2"/><rect x="10" y="82" width="158" height="30" rx="15" fill="#fff" stroke="#dfe6ee" stroke-width="2"/></svg>';

const CSS = `
.xm{display:flex;flex-direction:column;gap:16px}
.xm-h{font-family:var(--display);font-weight:700;font-size:clamp(28px,5vw,44px);line-height:1.05;letter-spacing:-.02em;margin-top:12px}
.xm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
@media(min-width:640px){.xm-grid{grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}}
.xm-p{border:0;border-radius:24px;background:var(--surface);padding:40px 10px 14px;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;text-align:center;transition:transform .25s var(--ease)}
.xm-p:not(:disabled):hover{transform:translateY(-3px)}
.xm-p:disabled{cursor:default}.xm-p.off{opacity:.5}
.xm-p.mine{box-shadow:inset 0 0 0 3px var(--gold)}
.xm-p b{font-family:var(--display);font-size:20px;line-height:1.1}
.xm-p small{font-size:13px;color:var(--muted);font-weight:600}.xm-p.done small{color:var(--win)}
.xm-head{position:relative;display:block;width:var(--s,min(118px,80%));aspect-ratio:1;flex:none}
.xm-head img{display:block;width:100%;height:100%}
.xm-head .ini{position:absolute;inset:9%;border-radius:50%;border:max(4px,.05em) solid #fff;display:grid;place-items:center;color:#fff;font-family:var(--display);font-weight:800;container-type:size}
.xm-head .ini i{font-style:normal;font-size:56cqh;line-height:1}
.xm-head svg{position:absolute;width:var(--w);transform:translateX(-50%) rotate(var(--r));left:var(--x);top:var(--y)}
.xm-news{background:#fff3c4;color:#4a3500;border-radius:16px;padding:12px 16px;font-weight:700}
.xm-rows{display:grid;gap:6px;margin-top:8px}.xm-two{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}.xm-rows b{min-width:0;overflow-wrap:anywhere}.xm-card h2{max-width:100%;overflow-wrap:anywhere}
.xm-mix{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}
.xm-bar{height:10px;border-radius:9px;background:var(--surface-2);overflow:hidden}.xm-bar i{display:block;height:100%;background:var(--c2);transition:width .6s var(--ease)}
.xm-plan{list-style:none;margin:0;padding:0;border-radius:24px;background:var(--surface);overflow:hidden}
.xm-plan li{display:grid;grid-template-columns:84px 1fr;gap:12px;padding:14px 18px;border-top:1px solid var(--line)}.xm-plan li:first-child{border:0}
.xm-plan time{font-weight:700;color:var(--accent);font-variant-numeric:tabular-nums}.xm-plan span{display:block;color:var(--muted);font-size:14px}
.xm-pairs{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.xm-pair{display:flex;align-items:center;justify-content:center;gap:12px;background:var(--surface);border-radius:24px;padding:24px 14px 14px;--s:84px;font-weight:700;text-align:center}
.xm-pair>span{display:grid;justify-items:center;gap:4px}.xm-pair em{font-style:normal;color:var(--muted);font-weight:600;font-size:13px}
.xm-org{background:var(--surface);border-radius:24px;padding:14px 18px}.xm-org summary{font-weight:700;cursor:pointer}
.xm-org form,.xm-org .r{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;align-items:center}.xm-org .r b{flex:1 1 6rem}
.xm-msg{font-weight:600;color:var(--err)}.xm-msg:empty{display:none}
dialog.xm-d{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;border:0;padding:0;margin:0;overflow:hidden;background:#a3121d;color:#fff}
.xm-ray{position:absolute;left:50%;top:50%;width:250vmax;height:250vmax;margin:-125vmax;background:repeating-conic-gradient(#c81e2a 0 15deg,#0f7a43 15deg 30deg);animation:xmr 9s linear infinite;will-change:transform}
.xm-ray::after{content:"";position:absolute;inset:0;background:radial-gradient(circle,rgba(255,226,130,.85) 0,rgba(255,226,130,0) 24%)}
@keyframes xmr{to{transform:rotate(360deg)}}
.xm-fly{position:absolute;left:50%;top:50%;--s:min(62vw,52vh);width:var(--s);height:var(--s);margin:calc(var(--s)/-2);will-change:transform}
.xm-card{position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:14px;padding:64px 20px 32px;text-align:center;--s:min(56vw,38vh)}
.xm-card .xm-head:has(svg){margin-top:calc(var(--s)*.26)}
.xm-card h2{font-family:var(--display);font-weight:800;font-size:clamp(44px,14vw,96px);line-height:.95;letter-spacing:-.03em;text-shadow:0 4px 0 rgba(0,0,0,.3)}
.xm-card p{font-weight:700;font-size:18px;max-width:30ch;text-shadow:0 1px 3px rgba(0,0,0,.65)}
.xm-card .xm-col{display:inline-flex;align-items:center;gap:12px;max-width:100%;background:#fff;color:#1a1a1a;border-radius:20px;padding:10px 20px 10px 12px;font-size:20px;font-weight:800;text-shadow:none}
.xm-col i{flex:none;width:40px;height:40px;border-radius:50%;border:2px solid rgba(0,0,0,.35)}
.xm-card button{font-weight:800;font-size:17px;border:0;border-radius:999px;padding:14px 28px;background:#fff;color:#8d0f19}
.xm-card button.q{background:rgba(0,0,0,.45);color:#fff}.xm-card button:focus-visible{outline:3px solid #ffe17a}
@media(prefers-reduced-motion:reduce){.xm-ray{animation:none}.xm-bar i{transition:none}}`;

function el(tag, a, ...kids) {
  const e = document.createElement(tag);
  for (const k in a || {}) {
    if (k === 'text') e.textContent = a[k];
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), a[k]);
    else if (a[k] === true) e.setAttribute(k, '');
    else if (a[k] !== false && a[k] != null) e.setAttribute(k, a[k]);
  }
  kids.flat().forEach((c) => { if (c) e.append(c); });
  return e;
}
function head(p) {
  if (p.pic) return el('span', { class: 'xm-head' }, el('img', { src: PIC(p.id), alt: '', width: 640, height: 640, draggable: 'false' }));
  const s = el('span', { class: 'xm-head', style: `--x:${p.hat[0]}%;--y:${p.hat[1]}%;--r:${p.hat[2]}deg;--w:${p.hat[3] || 66}%` },
    el('span', { class: 'ini', style: 'background:' + p.c, 'aria-hidden': 'true' }, el('i', { text: p.n[0] })));
  s.insertAdjacentHTML('beforeend', HAT);
  return s;
}

/* ---------- sound: a chord and bells when your person lands, made in the browser ---------- */
let ac = null;
function wake() { // must run inside a tap, or phones keep the sound off
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { ac = null; }
}
function env(t, a, d, v, to) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(to); return g; }
function brass(t, notes, d, v, out) {
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(3800, t + 0.06); f.frequency.exponentialRampToValueAtTime(700, t + d);
  f.connect(env(t, 0.02, d, v, out));
  notes.forEach((n) => [-6, 6].forEach((c) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** ((n - 69) / 12); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + d + 0.1); }));
}
function bell(t, v, out) { [2093, 3520, 5274, 6645].forEach((hz, i) => { const o = ac.createOscillator(); o.frequency.value = hz; o.connect(env(t, 0.004, 0.22 - i * 0.03, v / (i + 1), out)); o.start(t); o.stop(t + 0.3); }); }
let bus = null;
function play(ms) { // ms = length of each pass; the last one is the landing
  if (!ac) return;
  bus = ac.createDynamicsCompressor(); bus.connect(ac.destination);
  const t = ac.currentTime + 0.02 + (ms.reduce((a, b) => a + b) - ms[ms.length - 1] * 0.3) / 1000;
  brass(t, [48, 60, 64, 67, 72, 76], 1.5, 0.16, bus);
  for (let k = 0; k < 12; k++) bell(t + k * 0.13, 0.09 * (1 - k / 14), bus);
}
function hush() { if (bus) { bus.disconnect(); bus = null; } }

export function mount(root, store) {
  if (!document.getElementById('xm-css')) document.head.append(el('style', { id: 'xm-css', text: CSS }));
  PEOPLE.forEach((p) => { if (p.pic) new Image().src = PIC(p.id); });
  let st = null, down = false, pw = '', orgMsg = '', busy = false;
  const live = el('div', { class: 'xm' }), org = el('details', { class: 'xm-org' }), dlg = el('dialog', { class: 'xm-d', 'aria-label': 'Secret Santa draw' });
  dlg.addEventListener('close', () => { run++; hush(); dlg.textContent = ''; });
  dlg.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); });
  let run = 0;
  const key = (id) => 'xmas26.' + id;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function call(path, body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch(API + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: c.signal } : { signal: c.signal });
      return { ok: r.ok, body: await r.json() };
    } catch (e) { return { ok: false, body: { error: 'offline' } }; } finally { clearTimeout(t); }
  }
  let shown = '', seq = 0;
  let news = {}, asked = 0; // news: names on this phone whose person changed
  function take(s) {
    const old = st && (s.shuffled !== st.shuffled || s.list !== st.list);
    meet(s.people); st = s; down = false; seq++;
    if (!busy) {
      s.people.forEach((x) => { if (!x.drawn) { store.set(key(x.id), ''); delete news[x.id]; } }); // nothing to show for a name that has not drawn
      if (old && dlg.open) dlg.close(); // the person on screen may be out of date
      if (s.list !== asked) { asked = s.list; look(); }
    }
    paint();
  }
  async function look() {
    for (const x of st.people) {
      const claim = x.drawn && store.get(key(x.id)); if (!claim) continue;
      const r = await call('/mine', { id: x.id, claim });
      if (!r.ok) asked = 0; else if (r.body.changed) news[x.id] = 1;
    }
    paint();
  }
  async function poll() {
    if (!root.isConnected || document.hidden) return;
    const n = seq, r = await call('/state');
    if (n !== seq) return; // something newer arrived meanwhile
    if (r.ok) take(r.body); else { down = true; paint(); }
  }

  function paint() {
    paintWho();
    const sig = JSON.stringify([st, down, mixMsg, news, PEOPLE.map((p) => !!store.get(key(p.id)))]);
    if (sig === shown) return;
    shown = sig;
    live.textContent = '';
    if (!st) { live.append(el('p', { class: 'note', role: 'status', text: down ? 'Cannot reach the draw. Check your connection. It tries again by itself.' : 'Loading the draw…' })); return; }
    const inn = st.people.filter((p) => p.in), n = inn.filter((p) => p.drawn).length;
    if (st.revealed) {
      live.append(el('h2', { class: 'xm-h', text: 'Who got who' }), el('div', { class: 'xm-pairs' }, inn.filter((p) => st.pairs[p.id]).map((p) => el('div', { class: 'xm-pair' },
        el('span', null, head(BY[p.id]), BY[p.id].n), el('em', { text: 'gives to' }), el('span', null, head(BY[st.pairs[p.id]]), BY[st.pairs[p.id]].n)))));
      paintOrg(); return;
    }
    live.append(...[el('h2', { class: 'xm-h', text: 'Who are you?' }),
      el('p', { class: 'note', text: 'Tap your own name to find out who you are buying for. Sound on! Only your phone can see your person, so keep it secret.' }),
      el('p', { role: 'status' }, el('b', { text: `${n} of ${inn.length} have drawn` }), down ? ' · No connection, this may be out of date' : ''),
      st.shuffled ? el('p', { class: 'note', text: 'Reshuffled at ' + new Date(st.shuffled).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '. Any person you got before that no longer counts, so draw again.' }) : null,
      Object.keys(news).length ? el('p', { class: 'xm-news', role: 'alert', text: 'The list changed, so ' + Object.keys(news).map((id) => BY[id].n).join(' and ') + ' now has a different person. Tap the name to see who.' }) : null,
      el('div', { class: 'xm-bar' }, el('i', { style: `width:${inn.length ? n / inn.length * 100 : 0}%` })),
      el('div', { class: 'xm-grid' }, st.people.map((x) => {
        const p = BY[x.id], mine = x.drawn && !!store.get(key(x.id));
        return el('button', { type: 'button', class: 'xm-p' + (x.in ? '' : ' off') + (x.drawn ? ' done' : '') + (mine ? ' mine' : ''), disabled: !x.in || (x.drawn && !mine), onclick: () => (mine ? again(p) : ask(p)) },
          head(p), el('b', { text: p.n }), el('small', { text: !x.in ? 'Not in the draw' : mine ? (news[x.id] ? 'New person! Tap to see' : 'Tap to see your person') : x.drawn ? 'Has drawn ✓' : 'Tap to draw' }));
      })),
      el('div', { class: 'xm-mix' }, two('🔄 Reshuffle everyone', reshuffle), el('p', { class: 'note', role: 'status', text: mixMsg || 'Clears every draw, so everyone has to draw again.' }))].filter(Boolean));
    paintOrg();
  }

  /* ---------- full-screen draw ---------- */
  function card(...kids) { dlg.textContent = ''; dlg.append(el('div', { class: 'xm-ray' }), el('div', { class: 'xm-card' }, kids)); if (!dlg.open) dlg.showModal(); }
  const shut = (text) => el('button', { type: 'button', class: 'q', text, onclick: () => dlg.close() });
  function ask(p) {
    card(head(p), el('p', { text: 'Are you' }), el('h2', { text: p.n + '?' }),
      el('button', { type: 'button', text: 'Yes, spin the heads!', onclick: () => { wake(); go(p, true); } }), shut('No, go back'));
  }
  function again(p) { card(head(p), el('p', { text: 'Make sure nobody is looking.' }), el('h2', { text: p.n }), el('button', { type: 'button', text: 'Show my person', onclick: () => go(p, false) }), shut('Go back')); }
  const WHY = {
    taken: (p) => `${p.n} already drew on another phone. If that was not you, ask Mika to release your name.`,
    out: (p) => `${p.n} is not in the draw. Open “Who is coming?” to put the name back.`,
    nobody: () => 'There is nobody left to draw. Ask Mika to check the list.',
    offline: () => 'No connection. Your draw is safe. Try again when you have signal.',
  };
  async function go(p, spin) {
    if (busy) return;
    busy = true;
    /* the claim is saved before the draw is sent, so a lost reply can be asked for again */
    let claim = store.get(key(p.id));
    if (!claim) { claim = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set(key(p.id), claim); }
    card(head(p), el('p', { role: 'status', text: 'Santa is checking the list…' }));
    const r = await call('/draw', { id: p.id, claim });
    if (!r.ok) {
      busy = false;
      if (r.body.error === 'taken') store.set(key(p.id), '');
      card(head(p), el('p', { role: 'alert', text: (WHY[r.body.error] || (() => 'That did not work. Try again.'))(p) }),
        r.body.error === 'taken' ? null : el('button', { type: 'button', text: 'Try again', onclick: () => go(p, spin) }), shut('Go back'));
      poll(); return;
    }
    const to = BY[r.body.to];
    if (spin) await show(to);
    busy = false;
    delete news[p.id];
    if (st.shuffled > r.body.state.shuffled || st.list > r.body.state.list) { dlg.close(); poll(); return; } // changed while the heads were spinning
    take(r.body.state);
    if (!dlg.open) return;
    const [cn, hex] = colourFor(to.id, st);
    card(el('p', { text: `${p.n}, you are Secret Santa for` }), head(to), el('h2', { text: to.n }),
      el('p', { class: 'xm-col' }, el('i', { style: 'background:' + hex, 'aria-hidden': 'true' }), el('span', { text: `Gift colour: ${cn}` })),
      el('p', { text: '$5 gift in that colour. Shopping is 11:00 to 11:45 am. Keep it secret!' }), el('button', { type: 'button', text: 'Got it, hide it', onclick: () => dlg.close() }));
  }
  async function show(to) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const me = ++run, others = PEOPLE.filter((p) => p.pic && p.id !== to.id);
    for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
    const seqn = Array.from({ length: 6 }, (_, i) => others[i % others.length]), ms = [700, 720, 780, 860, 980, 1150, 1450];
    dlg.textContent = ''; dlg.append(el('div', { class: 'xm-ray' }));
    play(ms);
    for (let i = 0; i < ms.length; i++) {
      const last = i === ms.length - 1, f = el('div', { class: 'xm-fly' }, head(last ? to : seqn[i])), dir = i % 2 ? -1 : 1;
      dlg.append(f);
      const a = f.animate(last
        ? [{ transform: 'scale(0) rotate(-1080deg)' }, { transform: 'scale(1.25) rotate(0deg)', offset: 0.7 }, { transform: 'scale(1) rotate(0deg)' }]
        : [{ transform: 'scale(0) rotate(0deg)' }, { transform: `scale(2) rotate(${dir * 360}deg)`, offset: 0.55 }, { transform: `scale(0) rotate(${dir * 720}deg)` }],
      { duration: ms[i], easing: last ? 'ease-out' : 'linear', fill: 'both' });
      await Promise.race([a.finished.catch(() => {}), wait(ms[i] + 400)]);
      if (me !== run) return;
      if (!last) f.remove();
    }
    await wait(500);
  }

  let mixMsg = '';
  async function reshuffle() {
    const r = await call('/shuffle', {});
    mixMsg = r.ok ? 'Done. Everyone can draw again.' : r.body.error === 'offline' ? 'No connection. Nothing was changed.' : 'That did not work. Refresh the page and try again.';
    shown = '';
    if (r.ok) take(r.body.state); else { paint(); poll(); }
  }

  /* ---------- who is coming: open to everyone ---------- */
  const WHO = { name: 'Use a name with 1 to 14 letters or numbers.', exists: 'That name is already on the list.', full: 'The list is full.', few: 'At least 2 people must stay in.', revealed: 'The pairs are already shown to everyone, so the list is locked.', offline: 'No connection. Nothing was changed.' };
  const field = el('input', { class: 'field', maxlength: '14', placeholder: 'Name', 'aria-label': 'Name to add', autocomplete: 'off' }), said = el('p', { class: 'note', role: 'status' }), rows = el('div', { class: 'xm-rows' });
  const who = el('details', { class: 'xm-org' }, el('summary', { text: 'Who is coming? Add or take out people' }),
    el('p', { class: 'note', text: 'You can change this after people draw. As few people as possible get someone new, and only their own phone tells them.' }),
    el('form', { onsubmit: async (e) => { e.preventDefault(); if (await list('add', null, field.value)) field.value = ''; } }, field, el('button', { class: 'btn', text: 'Add' })), said, rows);
  async function list(action, id, n) {
    const r = await call('/people', { action, id, n });
    const nm = n ? n.trim() : BY[id].n;
    said.textContent = r.ok ? { add: `${nm} is in the draw.`, in: `${nm} is back in the draw.`, out: `${nm} is out of the draw.`, remove: `${nm} is off the list.` }[action] : WHO[r.body.error] || 'That did not work. Try again.';
    if (r.ok) take(r.body.state);
    return r.ok;
  }
  let whoSig = '';
  function paintWho() {
    const sig = st ? JSON.stringify([st.people.map((x) => [x.id, x.in]), st.revealed]) : '';
    if (sig === whoSig) return;
    whoSig = sig; who.hidden = !st || st.revealed;
    rows.replaceChildren(...(st ? st.people : []).map((x) => el('div', { class: 'r' }, el('b', { text: BY[x.id].n + (x.in ? '' : ' · not in the draw') }), el('span', { class: 'xm-two' },
      x.in ? two('Take out', () => list('out', x.id)) : el('button', { type: 'button', class: 'btn', text: 'Put in', onclick: () => list('in', x.id) }),
      BY[x.id].more && !x.in ? two('Delete', () => list('remove', x.id)) : null))));
  }

  /* ---------- organiser ---------- */
  const NOPE = { password: 'That password is not right.', wait: 'Too many wrong passwords. Wait 10 minutes.', offline: 'No connection. Nothing was changed.' };
  async function act(action, id) {
    const r = await call('/admin', { pw, action, id });
    if (!r.ok) { if (r.body.error === 'password') pw = ''; orgMsg = NOPE[r.body.error] || 'That did not work.'; paintOrg(true); return; }
    orgMsg = '';
    if (action === 'reset') PEOPLE.forEach((p) => store.set(key(p.id), ''));
    shown = ''; take(r.body.state); paintOrg(true);
  }
  function two(text, fn) { // needs a second tap
    let t = 0;
    const b = el('button', { type: 'button', class: 'btn', text, onclick: () => { if (t) { clearTimeout(t); t = 0; fn(); } else { b.textContent = 'Tap again to confirm'; t = setTimeout(() => { t = 0; b.textContent = text; }, 3000); } } });
    return b;
  }
  let orgSig = '';
  function paintOrg(force) {
    const sig = JSON.stringify([st, !!pw, orgMsg]);
    if (!force && sig === orgSig) return;
    if (!force && !pw && org.childElementCount) return; // do not wipe a half-typed password
    orgSig = sig;
    org.textContent = '';
    org.append(el('summary', { text: 'Organiser' }), el('p', { class: 'xm-msg', role: 'alert', text: orgMsg }));
    if (!pw || !st) {
      const f = el('input', { class: 'field', type: 'password', placeholder: 'Organiser password', 'aria-label': 'Organiser password', autocomplete: 'off' });
      org.append(el('form', { onsubmit: (e) => { e.preventDefault(); pw = f.value; act('check'); } }, f, el('button', { class: 'btn', text: 'Open' })));
      return;
    }
    org.append(...st.people.filter((x) => x.drawn).map((x) => el('div', { class: 'r' }, el('b', { text: BY[x.id].n + ' · has drawn' }), two('Release name', () => act('release', x.id)))));
    org.append(el('p', { class: 'note', text: 'Release a name if the wrong person tapped it. The right person then draws again and gets the same result.' }),
      el('div', { class: 'r' }, two(st.revealed ? 'Hide who got who' : 'Reveal who got who to everyone', () => act(st.revealed ? 'hide' : 'reveal')), two('Reset the whole draw', () => act('reset'))));
  }

  root.textContent = ''; root.className = 'xm';
  root.append(live, who, el('h2', { class: 'xm-h', text: 'Plan for today' }),
    el('ol', { class: 'xm-plan' }, PLAN.map((r) => el('li', null, el('time', { text: r[0] }), el('div', null, el('b', { text: r[1] }), r[2] ? el('span', { text: r[2] }) : null)))),
    el('h2', { class: 'xm-h', text: 'Mini games' }), mountGames({ el, head, people: PEOPLE, hat: HAT, pic: PIC, store }), org, dlg);
  paint(); paintOrg(true); poll();
  setInterval(poll, 5000);
  document.addEventListener('visibilitychange', poll);
  window.addEventListener('online', poll);
  return { refresh: poll };
}
