/* Two Christmas games with the same heads as the draw. Everything is drawn on a canvas; best scores stay on this device. */
const W = 360, H = 480, TAU = Math.PI * 2;
const CSS = `
.xg{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.xg section{background:var(--surface);border-radius:24px;padding:16px;display:flex;flex-direction:column;gap:10px;min-width:0}
.xg .top{display:flex;justify-content:space-between;align-items:center;gap:10px}.xg h3{font-family:var(--display);font-size:24px;line-height:1.1}
.xg .mute{border:0;background:none;font-size:22px;min-width:44px;min-height:44px;line-height:1}
.xg .box{position:relative;width:100%;aspect-ratio:3/4;max-height:80vh;border-radius:18px;overflow:hidden;background:#0b2347;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;margin-top:auto}
.xg canvas{display:block;width:100%;height:100%;object-fit:contain;outline-offset:-3px;-webkit-tap-highlight-color:transparent}.xg canvas.on{touch-action:none}
.xg .ov{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center;color:#fff;background:rgba(5,16,36,.74);font-weight:700}
.xg .ov[hidden]{display:none}.xg .ov b{font-family:var(--display);font-size:32px;line-height:1.05}.xg .ov .big{font-size:52px;color:#ffd95a}
.xg .ov .go{border:0;border-radius:999px;padding:13px 32px;font-weight:800;background:#fff;color:#8d0f19}
.xg .pick{display:grid;grid-template-columns:repeat(5,44px);gap:6px}.xg .pick button{width:44px;height:44px;border:0;padding:0;border-radius:50%;background:rgba(255,255,255,.14);display:grid;place-items:center;--s:38px}
.xg .pick button[aria-pressed=true]{background:#ffd95a}`;

const rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k) => { k = clamp(k, 0, 1) - 1; return 1 + 2.4 * k ** 3 + 1.4 * k * k; };
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- sound ---------- */
let ac = null, muted = false, tune = null;
function wake() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { ac = null; } }
function note(hz, d = 0.1, type = 'triangle', v = 0.12, bend = 1, t = 0) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), g = ac.createGain(); t = Math.max(t, ac.currentTime);
  o.type = type; o.frequency.setValueAtTime(hz, t); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(hz * bend, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d);
}
const SFX = {
  hit: (n) => { note(180, 0.09, 'square', 0.09, 0.5); note(440 * 2 ** (Math.min(n, 24) / 12), 0.13, 'triangle', 0.13, 1.3); },
  bad: () => { note(150, 0.35, 'sawtooth', 0.12, 0.4); },
  star: () => [0, 4, 7, 12].forEach((s, i) => note(660 * 2 ** (s / 12), 0.16, 'triangle', 0.11, 1, ac ? ac.currentTime + i * 0.05 : 0)),
  power: () => note(330, 0.35, 'triangle', 0.14, 3), clang: () => note(1500, 0.16, 'square', 0.05, 0.8), tick: (hi) => note(hi ? 990 : 560, 0.14, 'triangle', 0.14),
};
/* Jingle Bells chorus (public domain): [semitones from C5, length in eighths] */
const JINGLE = [[4, 2], [4, 2], [4, 4], [4, 2], [4, 2], [4, 4], [4, 2], [7, 2], [0, 3], [2, 1], [4, 8], [5, 2], [5, 2], [5, 3], [5, 1], [5, 2], [4, 2], [4, 2], [4, 1], [4, 1], [4, 2], [2, 2], [2, 2], [4, 2], [2, 4], [7, 4]];
function music(speed) { // speed() gives seconds per eighth note
  quiet(); if (!ac) return;
  let i = 0, at = ac.currentTime + 0.05;
  tune = setInterval(() => {
    if (at < ac.currentTime) at = ac.currentTime + 0.05;
    while (at < ac.currentTime + 0.25) {
      const [s, n] = JINGLE[i++ % JINGLE.length], e = speed();
      note(523.25 * 2 ** (s / 12), Math.max(0.12, n * e * 0.8), 'triangle', 0.05, 1, at);
      for (let k = 0; k < n; k += 2) { note(130.8 * (k % 4 ? 1.5 : 1), 0.1, 'triangle', 0.06, 1, at + k * e); note(5200, 0.04, 'square', 0.008, 1, at + (k + 1) * e); }
      at += n * e;
    }
  }, 90);
}
function quiet() { clearInterval(tune); tune = null; }

/* ---------- drawing ---------- */
function text(c, s, x, y, size, fill = '#fff', align = 'center') {
  c.font = `800 ${size}px Outfit, system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(6,16,36,.8)'; c.lineWidth = Math.max(3, size / 6); c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y);
}
function put(c, x, y, r, k, fn) { c.save(); c.translate(x, y); c.rotate(r); c.scale(k, k); fn(); c.restore(); }
function emoji(c, e, size) { c.font = `${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(e, 0, 2); }
function glow(c, x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
function star(c, r, fill) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, q = i % 2 ? r * 0.48 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = fill; c.fill(); }
const WRAP = [['#d3202b', '#ffd95a'], ['#16884a', '#fff'], ['#2456c9', '#ffd95a'], ['#8d3fb0', '#fff']];
function gift(c, w) {
  c.fillStyle = w[0]; c.beginPath(); c.roundRect(-16, -10, 32, 27, 3); c.fill(); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(-16, -3, 32, 3);
  c.fillStyle = w[0]; c.beginPath(); c.roundRect(-19, -13, 38, 10, 3); c.fill(); c.fillStyle = w[1]; c.fillRect(-4, -13, 8, 30);
  c.strokeStyle = w[1]; c.lineWidth = 4; c.beginPath(); c.ellipse(-7, -18, 7, 4.5, 0.5, 0, TAU); c.ellipse(7, -18, 7, 4.5, -0.5, 0, TAU); c.stroke();
}
function coal(c) {
  c.beginPath(); [[-18, 2], [-13, -12], [0, -17], [14, -11], [19, 3], [10, 16], [-9, 17]].forEach((p) => c.lineTo(p[0], p[1])); c.closePath();
  c.fillStyle = '#23262e'; c.strokeStyle = '#ff6b57'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.fill(); c.stroke();
  c.fillStyle = '#4b5160'; c.beginPath(); c.moveTo(-13, -12); c.lineTo(0, -17); c.lineTo(2, -4); c.lineTo(-10, 1); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-9, -3); c.lineTo(-3, 0); c.moveTo(10, -3); c.lineTo(4, 0); c.moveTo(-5, 9); c.quadraticCurveTo(0, 4, 6, 9); c.stroke();
}

export function mountGames({ el, head, people, hat, pic, store }) {
  if (!document.getElementById('xg-css')) document.head.append(el('style', { id: 'xg-css', text: CSS }));
  muted = store.get('xmas26.mute') === '1';
  const mutes = [];
  const hatImg = new Image(); hatImg.src = 'data:image/svg+xml,' + encodeURIComponent(hat.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" '));
  const pics = {}; people.forEach((p) => { if (p.pic) { pics[p.id] = new Image(); pics[p.id].src = pic(p.id); } });
  function face(c, p, s) { // centred on 0,0
    const im = pics[p.id];
    if (im) { if (im.naturalWidth) c.drawImage(im, -s / 2, -s / 2, s, s); return; }
    c.fillStyle = p.c; c.strokeStyle = '#fff'; c.lineWidth = s * 0.04; c.beginPath(); c.arc(0, s * 0.08, s * 0.36, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${s * 0.42}px Outfit, sans-serif`; c.fillText(p.n[0], 0, s * 0.13);
    if (hatImg.naturalWidth) c.drawImage(hatImg, -s * 0.34, -s * 0.52, s * 0.72, s * 0.43);
  }
  const flakes = Array.from({ length: 46 }, () => [rnd(0, W), rnd(0, H), rnd(0.8, 2.6)]);
  function sky(c, a, b, dt) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(-20, -20, W + 40, H + 40);
    glow(c, 292, 78, 80, '255,241,184', 0.35); c.fillStyle = '#fff1b8'; c.beginPath(); c.arc(292, 78, 25, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; flakes.forEach((f) => { f[1] = (f[1] + dt * 26 * f[2]) % H; f[0] = (f[0] + dt * 7 + W) % W; c.beginPath(); c.arc(f[0], f[1], f[2], 0, TAU); c.fill(); });
  }

  /* ---------- the part both games share: loop, countdown, pause, effects, end card ---------- */
  function game({ id, title, how, label, setup, step, draw, tap, move, key, ranks, extra }) {
    const cv = el('canvas', { width: W * 2, height: H * 2, tabindex: '0', role: 'img', 'aria-label': label }), c = cv.getContext('2d'), ov = el('div', { class: 'ov' });
    const mute = el('button', { type: 'button', class: 'mute', onclick: () => { muted = !muted; store.set('xmas26.mute', muted ? '1' : ''); mutes.forEach((f) => f()); } });
    const icon = () => { mute.textContent = muted ? '🔇' : '🔊'; mute.setAttribute('aria-label', muted ? 'Turn game sound on' : 'Turn game sound off'); };
    mutes.push(icon); icon();
    const node = el('section', null, el('div', { class: 'top' }, el('h3', { text: title }), mute), el('p', { class: 'note', text: how }), el('div', { class: 'box' }, cv, ov));
    const best = () => +store.get('xmas26.best.' + id) || 0;
    const fx = {
      bits: [], words: [], shake: 0, flash: 0,
      burst(x, y, cols, n = 14, v = 190) { if (still.matches) n = Math.ceil(n / 3); for (let i = 0; i < n && fx.bits.length < 160; i++) { const a = rnd(0, TAU), q = rnd(0.3, 1) * v; fx.bits.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 60, r: rnd(2, 5), col: any(cols), t: 0, d: rnd(0.35, 0.8) }); } },
      say(s, x, y, col = '#ffd95a', size = 22, d = 0.8) { fx.words.push({ s, x: clamp(x, 50, W - 50), y, col, size, t: 0, d }); },
      bump(v) { if (!still.matches) fx.shake = Math.max(fx.shake, v); },
    };
    let S = null, state = 'idle', t0 = 0, prev = 0, raf = 0;
    function paint(dt) {
      c.setTransform(2, 0, 0, 2, 0, 0); fx.shake = Math.max(0, fx.shake - dt * 40);
      c.save(); c.translate(rnd(-1, 1) * fx.shake, rnd(-1, 1) * fx.shake); draw(c, S, dt, fx);
      fx.bits = fx.bits.filter((b) => { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 420 * dt; c.globalAlpha = clamp(1 - b.t / b.d, 0, 1); c.fillStyle = b.col; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill(); return b.t < b.d; });
      fx.words = fx.words.filter((w) => { w.t += dt; c.globalAlpha = clamp((w.d - w.t) * 4, 0, 1); put(c, w.x, w.y - w.t * 34, 0, ease(w.t / 0.18), () => text(c, w.s, 0, 0, w.size, w.col)); return w.t < w.d; });
      c.globalAlpha = 1; c.restore();
      fx.flash = Math.max(0, fx.flash - dt * 2.4); if (fx.flash) { c.fillStyle = `rgba(255,40,40,${fx.flash * 0.4})`; c.fillRect(0, 0, W, H); }
    }
    function loop(now) {
      if (!node.isConnected) { halt(); home(); return; }
      const dt = clamp((now - prev) / 1000, 0, 0.05); prev = now;
      if (state === 'count') {
        const was = t0; t0 -= dt; paint(dt);
        const n = Math.ceil(t0 / 0.6); if (Math.ceil(was / 0.6) !== n) SFX.tick(n <= 0);
        if (t0 <= 0) { state = 'play'; music(() => S.beat); fx.say('GO!', W / 2, H / 2, '#ffd95a', 64, 0.7); } else put(c, W / 2, H / 2, 0, 1 + (t0 % 0.6), () => text(c, String(n), 0, 0, 74));
      } else { const done = step(S, dt, fx); paint(dt); if (done) { over(); return; } }
      raf = requestAnimationFrame(loop);
    }
    function halt() { cancelAnimationFrame(raf); quiet(); cv.classList.remove('on'); }
    function run(how) { live.forEach((g) => g !== self && g.pause()); state = how; prev = performance.now(); cv.classList.add('on'); ov.hidden = true; cv.focus({ preventScroll: true }); raf = requestAnimationFrame(loop); }
    function start() { wake(); fx.bits = []; fx.words = []; fx.shake = fx.flash = 0; S = setup(); t0 = 1.8; SFX.tick(false); run('count'); }
    function card(...kids) { ov.textContent = ''; ov.append(...kids.filter(Boolean)); ov.hidden = false; }
    const go = (s, fn) => el('button', { type: 'button', class: 'go', text: s, onclick: fn });
    function home() { state = 'idle'; S = setup(); card(extra && extra(), go('Play', start), best() ? el('span', { text: 'Best on this phone: ' + best() }) : null); paint(0); }
    function over() {
      halt(); state = 'over'; const old = best(), rec = S.score > old; if (rec) store.set('xmas26.best.' + id, String(S.score));
      if (rec) SFX.star(); else note(330, 0.4, 'triangle', 0.13, 0.7);
      card(el('b', { text: rec ? 'New best!' : ranks.find((r) => S.score >= r[0])[1] }), el('b', { class: 'big', text: String(S.score) }), el('span', { text: S.stats() }), extra && extra(), go('Play again', start), el('span', { text: 'Best on this phone: ' + best() }));
    }
    const self = { node, home, tap, redraw() { if (state === 'idle') paint(0); }, pause() { if (state !== 'play' && state !== 'count') return; const was = state; halt(); state = 'paused'; card(el('b', { text: 'Paused' }), go('Carry on', () => { wake(); run(was); if (was === 'play') music(() => S.beat); })); } };
    const at = (e) => { const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); return [(e.clientX - r.left - (r.width - W * k) / 2) / k, (e.clientY - r.top - (r.height - H * k) / 2) / k]; };
    cv.addEventListener('pointerdown', (e) => { if (state === 'play') { e.preventDefault(); const p = at(e); if (tap) tap(S, p[0], p[1], fx); if (move) move(S, p[0]); } });
    if (move) cv.addEventListener('pointermove', (e) => { if (state === 'play') move(S, at(e)[0]); });
    cv.addEventListener('keydown', (e) => { if (state === 'play' && key(S, e.key, true, fx)) e.preventDefault(); });
    cv.addEventListener('keyup', (e) => { if (S) key(S, e.key, false, fx); }); cv.addEventListener('blur', () => { if (S) S.dir = 0; });
    cv.peek = () => ({ state, S }); // for tests
    live.push(self); return self;
  }
  const live = [];
  document.addEventListener('visibilitychange', () => { if (document.hidden) live.forEach((g) => g.pause()); });
  function combo(c, S, step) { const m = S.mult(); if (m > 1) put(c, W / 2, 24, 0, 1 + 0.25 * Math.max(0, S.pulse), () => text(c, '×' + m, 0, 0, 30, ['', '', '#8be0ff', '#ffd95a', '#ff8ad0'][Math.min(4, m)] || '#ff8ad0')); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(W / 2 - 34, 44, 68, 5); c.fillStyle = '#ffd95a'; c.fillRect(W / 2 - 34, 44, 68 * (m >= 4 ? 1 : (S.combo % step) / step), 5); }

  /* ---------- 1. Chimney bonk ---------- */
  const LEN = 45, RUSH = 10, HOLES = Array.from({ length: 9 }, (_, i) => ({ x: 64 + (i % 3) * 116, y: 176 + Math.floor(i / 3) * 134 }));
  const A = game({
    id: 'bonk2', title: 'Chimney bonk', label: 'Chimney bonk. Tap the heads, or press number keys 1 to 9 for the chimneys.',
    how: 'Bonk friends, not coal. Build a streak for up to ×4. Gold heads pay big, pots need two hits, clocks add 3 seconds. The last 10 seconds pay double.',
    ranks: [[4500, 'Bonk legend!'], [2500, 'Chimney champion!'], [1000, 'Nice bonking!'], [0, 'Time!']],
    setup: () => ({ score: 0, left: LEN, t: 0, next: 0.2, up: [], combo: 0, top: 0, hits: 0, clocks: 0, pulse: 0, swing: null, who: {}, last: null, beat: 0.15, mult() { return 1 + Math.min(3, Math.floor(this.combo / 6)); },
      stats() { const w = Object.entries(this.who).sort((a, b) => b[1] - a[1])[0]; return `${this.hits} bonks · best streak ${this.top}` + (w ? ` · most bonked: ${w[0]}` : ''); } }),
    step(S, dt, fx) {
      const was = S.left; S.t += dt; S.left -= dt; S.pulse = Math.max(0, S.pulse - dt * 5);
      const rush = S.left <= RUSH, k = clamp(S.t / LEN, 0, 1); S.beat = rush ? 0.11 : 0.15;
      if (was > RUSH && rush && !S.rushed) { S.rushed = true; fx.say('DOUBLE TIME!', W / 2, 250, '#ff8ad0', 40, 1.3); SFX.power(); }
      if (rush && S.left > 0 && Math.ceil(was) !== Math.ceil(S.left) && S.left < 5) SFX.tick(false);
      S.up = S.up.filter((u) => { u.t += dt; if (u.hit) u.hit += dt; return u.hit ? u.hit < 0.32 : u.t < u.d; });
      S.next -= dt;
      if (S.next <= 0) {
        S.next = rush ? 0.3 : 0.58 - 0.22 * k;
        const free = HOLES.filter((h) => !S.up.some((u) => u.h === h));
        if (free.length > 2) {
          const r = Math.random(), kind = r < (rush ? 0.06 : 0.17) ? 'coal' : r < 0.24 ? 'gold' : r < 0.24 + 0.14 * k ? 'pot' : r > 0.965 && !rush && S.clocks < 3 ? 'clock' : 'pal';
          const p = any(people.filter((q) => q !== S.last)); S.last = p;
          S.up.push({ h: any(free), p, kind, t: 0, hit: 0, hp: kind === 'pot' ? 2 : 1, d: (1.35 - 0.45 * k) * (kind === 'gold' ? 0.72 : kind === 'pot' ? 1.4 : 1) });
        }
      }
      return S.left <= 0;
    },
    tap(S, x, y, fx) {
      const i = HOLES.findIndex((h) => Math.abs(x - h.x) < 58 && y > h.y - 104 && y < h.y + 30); if (i < 0) return;
      const h = HOLES[i], u = S.up.find((q) => q.h === h && !q.hit); S.swing = { x: h.x, y: h.y - 58, t: 0 };
      if (!u) { if (S.combo > 2) fx.say('Miss', h.x, h.y - 40, '#c9d6ea', 18); S.combo = 0; note(140, 0.06, 'triangle', 0.08); return; }
      const y0 = h.y - 48;
      if (u.kind === 'coal') { u.hit = 0.01; S.combo = 0; S.score = Math.max(0, S.score - 50); fx.say('-50', h.x, y0, '#ff8a7a', 28); fx.burst(h.x, y0, ['#23262e', '#4b5160', '#ff6b57'], 16); fx.bump(9); fx.flash = 1; SFX.bad(); if (navigator.vibrate) navigator.vibrate(90); return; }
      if (--u.hp) { u.t = Math.min(u.t, 0.2); fx.burst(h.x, y0 - 20, ['#c96a3d', '#e08a56'], 12); fx.bump(3); SFX.clang(); return; }
      u.hit = 0.01; S.combo++; S.hits++; S.top = Math.max(S.top, S.combo); S.pulse = 1;
      if (u.kind === 'clock') { S.left += 3; S.clocks++; fx.say('+3 s', h.x, y0, '#8be0ff', 28); fx.burst(h.x, y0, ['#8be0ff', '#fff'], 14); SFX.power(); return; }
      S.who[u.p.n] = (S.who[u.p.n] || 0) + 1;
      const v = { pal: 10, pot: 30, gold: 50 }[u.kind] * S.mult() * (S.left <= RUSH ? 2 : 1); S.score += v;
      fx.say('+' + v, h.x, y0 - 6, u.kind === 'gold' ? '#ffd95a' : '#fff', u.kind === 'gold' ? 32 : 24);
      fx.burst(h.x, y0, u.kind === 'gold' ? ['#ffd95a', '#fff1b8', '#ffb52e'] : ['#fff', '#cfe6ff', '#ffd95a'], u.kind === 'gold' ? 24 : 12); fx.bump(u.kind === 'gold' ? 6 : 3);
      if (u.kind === 'gold') SFX.star(); else SFX.hit(S.combo); if (navigator.vibrate) navigator.vibrate(15);
      if (S.combo && S.combo % 6 === 0 && S.combo <= 18) fx.say('Streak ×' + S.mult(), W / 2, 110, '#8be0ff', 30, 1);
    },
    key(S, k, down, fx) { const h = HOLES[+k - 1]; if (!h || !down) return false; A.tap(S, h.x, h.y - 40, fx); return true; },
    draw(c, S, dt) {
      const rush = S.left <= RUSH; sky(c, rush ? '#4a1040' : '#0b2347', rush ? '#c2455a' : '#4d74ab', dt);
      HOLES.forEach((h, i) => {
        if (i % 3 === 0) { c.fillStyle = ['#c7d9ec', '#dbe8f4', '#eef5fb'][i / 3]; c.beginPath(); c.moveTo(-20, h.y + 34); c.quadraticCurveTo(W / 2, h.y + 10, W + 20, h.y + 34); c.lineTo(W + 20, H + 20); c.lineTo(-20, H + 20); c.fill();
          for (let n = 0; n < 13; n++) { const x = n * 30; c.fillStyle = ['#ff5a4e', '#ffd95a', '#4ade80', '#60c5ff'][(n + Math.floor(S.t * 3)) % 4]; c.beginPath(); c.arc(x, h.y + 42 - 12 * (1 - ((x - W / 2) / (W / 2)) ** 2) + 3 * (n % 2), 3.4, 0, TAU); c.fill(); } }
        const u = S.up.find((q) => q.h === h);
        if (u) {
          const inn = ease(u.t / 0.16), out = clamp((u.d - u.t) / 0.14, 0, 1), up = u.hit ? 1 - u.hit * 1.6 : Math.min(inn, out), sq = u.hit ? Math.max(0.45, 1 - u.hit * 3) : 1;
          c.save(); c.beginPath(); c.rect(h.x - 80, h.y - 150, 160, 150); c.clip(); c.translate(h.x, h.y + 52 - 98 * up);
          if (u.kind === 'gold') glow(c, 0, 0, 62, '255,217,90', 0.95);
          c.rotate(u.hit ? 0.35 * Math.sin(u.hit * 40) : 0.06 * Math.sin(u.t * 9)); c.scale(2 - sq, sq);
          if (u.kind === 'coal') { c.scale(2, 2); coal(c); } else if (u.kind === 'clock') emoji(c, '⏰', 58); else face(c, u.p, 92);
          if (u.kind === 'gold') { put(c, 0, 0, 0, 1, () => { c.strokeStyle = '#ffd95a'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 47, 0, TAU); c.stroke(); }); }
          if (u.kind === 'pot' && u.hp > 1) { c.fillStyle = '#c96a3d'; c.strokeStyle = '#8a4322'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, -12); c.lineTo(-22, -48); c.lineTo(22, -48); c.lineTo(30, -12); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-35, -20, 70, 13, 4); c.fill(); c.stroke(); }
          if (u.hit && u.kind !== 'coal') for (let s = 0; s < 3; s++) { const a = u.hit * 12 + s * TAU / 3; put(c, Math.cos(a) * 44, -34 + Math.sin(a) * 10, 0, 1, () => star(c, 8, '#ffd95a')); }
          c.restore();
        }
        c.fillStyle = '#a5432f'; c.fillRect(h.x - 42, h.y, 84, 40); c.fillStyle = '#7d2f20'; for (let r = 0; r < 4; r++) { c.fillRect(h.x - 42, h.y + r * 10, 84, 2); for (let q = 0; q < 4 - r % 2; q++) c.fillRect(h.x - 32 + q * 22 + (r % 2) * 10, h.y + r * 10, 2, 10); }
        c.fillStyle = '#fff'; c.beginPath(); c.roundRect(h.x - 49, h.y - 7, 98, 15, 7); c.fill(); c.beginPath(); c.arc(h.x - 28, h.y + 8, 7, 0, Math.PI); c.arc(h.x + 14, h.y + 8, 10, 0, Math.PI); c.fill();
      });
      if (S.swing) { S.swing.t += dt; if (S.swing.t > 0.2) S.swing = null; else put(c, S.swing.x + 34, S.swing.y + 4, 0.9 - 1.7 * ease(S.swing.t / 0.09), 1, () => { c.translate(-6, -26); emoji(c, '🔨', 50); }); }
      text(c, String(S.score), 14, 26, 30, '#fff', 'left'); text(c, Math.max(0, Math.ceil(S.left)) + ' s', W - 14, 26, 26, rush ? '#ffd95a' : '#fff', 'right'); combo(c, S, 6);
    },
  });

  /* ---------- 2. Gift catch ---------- */
  const POW = { magnet: ['🧲', 'Magnet', 7], shield: ['🛡️', 'Shield', 12], double: ['✨', 'Double points', 8], slow: ['❄️', 'Slow snow', 6] };
  const FLOOR = H - 74; let me = people.find((p) => p.id === store.get('xmas26.me')) || people[1];
  const B = game({
    id: 'catch2', title: 'Gift catch', label: 'Gift catch. Drag to move, or use the left and right arrow keys.',
    how: 'Pick your head and drag to catch gifts. You have 3 hearts and coal takes one. Dropped gifts cut your streak. Grab magnets, shields, double points and slow snow. It gets faster every level.',
    ranks: [[4000, 'Santa wants you!'], [2000, 'Gift hero!'], [800, 'Good hands!'], [0, 'Out of hearts!']],
    extra: () => { const box = el('div', { class: 'pick', role: 'group', 'aria-label': 'Choose your head' }); people.forEach((p) => box.append(el('button', { type: 'button', 'aria-label': p.n, 'aria-pressed': String(p === me), onclick: (e) => { me = p; store.set('xmas26.me', p.id); [...box.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, head(p)))); return box; },
    setup: () => ({ p: me, score: 0, hearts: 3, t: 0, level: 1, next: 0.2, items: [], combo: 0, top: 0, got: 0, x: W / 2, to: W / 2, dir: 0, tilt: 0, safe: 0, pop: 0, pulse: 0, pow: {}, beat: 0.16,
      mult() { return (1 + Math.min(3, Math.floor(this.combo / 8))) * (this.pow.double > 0 ? 2 : 1); }, stats() { return `Level ${this.level} · ${this.got} gifts · best streak ${this.top}`; } }),
    move(S, x) { S.to = clamp(x, 32, W - 32); },
    key(S, k, down) { const d = { ArrowLeft: -1, ArrowRight: 1 }[k]; if (!d) return false; if (down) S.dir = d; else if (S.dir === d) S.dir = 0; return true; },
    step(S, dt, fx) {
      S.t += dt; S.safe -= dt; S.pop = Math.max(0, S.pop - dt * 5); S.pulse = Math.max(0, S.pulse - dt * 5); for (const k in S.pow) S.pow[k] -= dt;
      const lv = 1 + Math.floor(S.t / 13); if (lv > S.level) { S.level = lv; S.beat = Math.max(0.095, 0.16 - lv * 0.007); fx.say('Level ' + lv, W / 2, 190, '#8be0ff', 44, 1.2); SFX.power(); }
      if (S.dir) S.to = clamp(S.to + S.dir * 400 * dt, 32, W - 32);
      const x0 = S.x; S.x += (S.to - S.x) * Math.min(1, dt * 20); S.tilt += (clamp((S.x - x0) / dt / 900 || 0, -0.4, 0.4) - S.tilt) * Math.min(1, dt * 12);
      S.next -= dt;
      if (S.next <= 0) {
        S.next = Math.max(0.24, 0.8 - 0.06 * lv); const r = Math.random(), bad = Math.min(0.42, 0.17 + 0.028 * lv);
        const kind = r < bad ? 'coal' : r < bad + 0.07 ? 'star' : r < bad + 0.13 ? any(Object.keys(POW)) : r < bad + 0.15 && S.hearts < 3 ? 'heart' : 'gift';
        const x = rnd(34, W - 34); S.items.push({ kind, x, x0: x, y: -26, v: rnd(125, 165) + lv * 17, sway: lv > 2 ? rnd(0, 12 + lv * 3) : 0, a: rnd(0, TAU), w: any(WRAP) });
      }
      const slow = S.pow.slow > 0 ? 0.5 : 1;
      S.items = S.items.filter((i) => {
        i.y += i.v * dt * slow; i.a += dt * 2; i.x = clamp(i.x0 + Math.sin(i.a) * i.sway, 20, W - 20);
        if (S.pow.magnet > 0 && i.kind !== 'coal' && i.y > 110) { i.x0 += (S.x - i.x) * Math.min(1, dt * 5); }
        const reach = i.kind === 'coal' ? 34 : 50;
        if (i.y > FLOOR - 46 && i.y < FLOOR + 30 && Math.abs(i.x - S.x) < reach) {
          const y = FLOOR - 56;
          if (i.kind === 'coal') {
            if (S.safe > 0) return true;
            if (S.pow.shield > 0) { S.pow.shield = 0; S.safe = 0.6; fx.say('Blocked!', S.x, y, '#8be0ff', 26); fx.burst(S.x, y, ['#8be0ff', '#fff'], 20); SFX.clang(); return false; }
            S.hearts--; S.combo = 0; S.safe = 1.3; fx.flash = 1; fx.bump(12); fx.say('Ouch!', S.x, y, '#ff8a7a', 30); fx.burst(S.x, y, ['#23262e', '#4b5160', '#ff6b57'], 20); SFX.bad(); if (navigator.vibrate) navigator.vibrate(120); return false;
          }
          S.pop = 1;
          if (POW[i.kind]) { S.pow[i.kind] = POW[i.kind][2]; fx.say(POW[i.kind][1] + '!', S.x, y, '#8be0ff', 26, 1); fx.burst(S.x, y, ['#8be0ff', '#fff'], 18); SFX.power(); return false; }
          if (i.kind === 'heart') { S.hearts = Math.min(3, S.hearts + 1); fx.say('+1 heart', S.x, y, '#ff8ad0', 26); SFX.star(); return false; }
          S.got++; S.combo++; S.top = Math.max(S.top, S.combo); S.pulse = 1; const v = (i.kind === 'star' ? 50 : 10) * S.mult(); S.score += v;
          fx.say('+' + v, S.x, y, i.kind === 'star' ? '#ffd95a' : '#fff', i.kind === 'star' ? 32 : 22, 0.6); fx.burst(i.x, i.y, i.kind === 'star' ? ['#ffd95a', '#fff1b8'] : [i.w[0], i.w[1]], i.kind === 'star' ? 22 : 9, 150);
          if (i.kind === 'star') SFX.star(); else SFX.hit(S.combo); return false;
        }
        if (i.y < H - 18) return true;
        if (i.kind === 'gift' || i.kind === 'star') { if (S.combo >= 8) fx.say('Dropped', i.x, H - 40, '#c9d6ea', 17); S.combo = Math.max(0, S.combo - 8); fx.burst(i.x, H - 18, ['#fff', '#dbe8f4'], 6, 90); }
        return false;
      });
      return S.hearts <= 0;
    },
    draw(c, S, dt) {
      const night = [['#0b2347', '#4d74ab'], ['#2a1658', '#a8568f'], ['#083a3f', '#3f9a86'], ['#3d1230', '#c2553f']][(S.level - 1) % 4]; sky(c, night[0], night[1], dt * (S.pow.slow > 0 ? 0.4 : 1));
      c.fillStyle = 'rgba(8,40,38,.55)'; for (let i = 0; i < 9; i++) { const x = i * 46 - 6, h = 60 + (i * 37 % 40); c.beginPath(); c.moveTo(x - 26, H - 40); c.lineTo(x, H - 40 - h); c.lineTo(x + 26, H - 40); c.fill(); }
      c.fillStyle = '#eef5fb'; c.beginPath(); c.ellipse(W / 2, H + 22, W * 0.8, 66, 0, 0, TAU); c.fill();
      if (S.pow.magnet > 0) { c.strokeStyle = 'rgba(255,217,90,.5)'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(S.x, FLOOR - 6, 130 - ((S.t * 90 + k * 40) % 120), 0, TAU); c.stroke(); } }
      S.items.forEach((i) => {
        if (i.kind === 'star' || POW[i.kind] || i.kind === 'heart') glow(c, i.x, i.y, 36, i.kind === 'star' ? '255,217,90' : '139,224,255', 0.75);
        put(c, i.x, i.y, Math.sin(i.a) * 0.3, 1.1, () => { if (i.kind === 'gift') gift(c, i.w); else if (i.kind === 'coal') coal(c); else if (i.kind === 'star') star(c, 19, '#ffc62e'); else emoji(c, i.kind === 'heart' ? '❤️' : POW[i.kind][0], 32); });
      });
      if (!(S.safe > 0 && Math.floor(S.safe * 12) % 2)) put(c, S.x, FLOOR - 6 + Math.abs(Math.sin(S.x / 22)) * -4, S.tilt, 1 + 0.14 * S.pop, () => face(c, S.p, 98));
      if (S.pow.shield > 0) { c.strokeStyle = `rgba(139,224,255,${S.pow.shield < 2 && Math.floor(S.pow.shield * 8) % 2 ? 0.25 : 0.9})`; c.lineWidth = 5; c.beginPath(); c.arc(S.x, FLOOR - 6, 60, 0, TAU); c.stroke(); }
      Object.keys(POW).filter((k) => S.pow[k] > 0).forEach((k, n) => { put(c, 24, 72 + n * 34, 0, 1, () => { emoji(c, POW[k][0], 20); c.strokeStyle = '#ffd95a'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 15, -Math.PI / 2, -Math.PI / 2 + TAU * S.pow[k] / POW[k][2]); c.stroke(); }); });
      text(c, String(S.score), 14, 26, 30, '#fff', 'left'); for (let k = 0; k < 3; k++) { c.globalAlpha = k < S.hearts ? 1 : 0.25; put(c, W - 22 - k * 28, 26, 0, 1, () => emoji(c, '❤️', 22)); } c.globalAlpha = 1; combo(c, S, 8);
    },
  });
  A.home(); B.home();
  [hatImg, ...Object.values(pics)].forEach((im) => im.addEventListener('load', () => live.forEach((g) => g.redraw())));
  return el('div', { class: 'xg' }, A.node, B.node);
}
