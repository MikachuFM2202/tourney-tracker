/* Two small Christmas games with the same heads as the draw. Best scores stay on this device. */
const W = 360, H = 480;
const CSS = `
.xg{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}
.xg section{background:var(--surface);border-radius:24px;padding:16px;display:flex;flex-direction:column;gap:10px;min-width:0}
.xg h3{font-family:var(--display);font-size:24px;line-height:1.1}.xg .t{display:flex;justify-content:space-between;font-weight:700;font-variant-numeric:tabular-nums}
.xg .box{position:relative;width:100%;aspect-ratio:3/4;max-height:74vh;border-radius:18px;overflow:hidden;background:linear-gradient(#0b2347,#3a5f94 70%,#eef5fb 70%);user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.xg canvas{display:block;width:100%;height:100%;object-fit:contain}.xg canvas.on{touch-action:none}
.xg .ov{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:20px;text-align:center;color:#fff;background:rgba(5,16,36,.62);font-weight:700}
.xg .ov b{font-family:var(--display);font-size:34px;line-height:1.05}.xg .ov button{border:0;border-radius:999px;padding:13px 28px;font-weight:800;background:#fff;color:#8d0f19}
.xg .holes{position:absolute;inset:4% 3% 3%;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);gap:2%}
.xg .hole{position:relative;border:0;padding:0;background:none;overflow:hidden;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.xg .hole::after{content:"";position:absolute;left:6%;right:6%;bottom:0;height:27%;background:repeating-linear-gradient(0deg,#a5432f 0 9px,#7d2f20 9px 11px);border-top:9px solid #fff;border-radius:8px 8px 0 0}
.xg .up{position:absolute;left:50%;bottom:12%;width:72%;margin-left:-36%;transform:translateY(130%);transition:transform .13s ease-out;--s:100%}
.xg .hole.in .up{transform:none}.xg .hole.hit .up{transform:translateY(25%) rotate(24deg) scale(1.08,.72);transition-duration:.08s}
.xg .coal{font-size:56px;line-height:1.3;display:block;text-align:center}
.xg .pop{position:absolute;z-index:1;left:0;right:0;top:4%;text-align:center;font-weight:800;font-size:20px;color:#ffe17a;text-shadow:0 2px 4px #000;pointer-events:none}`;

let ac = null;
function beep(hz, d = 0.09, type = 'triangle') {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 1.5, t + d);
    g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* no sound is fine */ }
}
const rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)];

export function mountGames({ el, head, people, hat, pic, store }) {
  if (!document.getElementById('xg-css')) document.head.append(el('style', { id: 'xg-css', text: CSS }));
  function shell(id, title, how, stage) {
    const score = el('span', { text: 'Score 0' }), time = el('span', { text: '' }), ov = el('div', { class: 'ov' });
    const best = () => +store.get('xmas26.best.' + id) || 0;
    const g = {
      node: el('section', null, el('h3', { text: title }), el('p', { class: 'note', text: how }), el('div', { class: 't' }, score, time), el('div', { class: 'box' }, stage, ov)),
      hud(s, t) { score.textContent = 'Score ' + s; time.textContent = Math.max(0, Math.ceil(t)) + ' s'; },
      open(extra) { ov.textContent = ''; ov.hidden = false; ov.append(...[extra, el('button', { type: 'button', text: extra ? 'Play again' : 'Play', onclick: () => { ov.hidden = true; beep(660); g.start(); } }), best() ? el('span', { text: 'Best on this phone: ' + best() }) : null].filter(Boolean)); },
      over(s) { const rec = s > best(); if (rec) store.set('xmas26.best.' + id, String(s)); beep(rec ? 880 : 330, 0.4); g.open(el('b', { text: (rec ? 'New best! ' : 'Time! ') + s })); },
    };
    return g;
  }

  /* ---------- 1. Bonk the elves: tap heads, leave the coal ---------- */
  const holes = Array.from({ length: 9 }, (_, i) => el('button', { type: 'button', class: 'hole', 'aria-label': 'Chimney ' + (i + 1) }));
  const A = shell('bonk', 'Chimney bonk', '30 seconds. Bonk your friends as they pop out of the chimneys. Leave the coal alone: it costs 3 points.', el('div', { class: 'holes' }, holes));
  A.start = () => {
    let s = 0, next = 0, alive = [], last = null;
    const t0 = performance.now(), LEN = 30;
    const drop = (x) => { x.hole.classList.remove('in', 'hit'); x.hole.onpointerdown = null; x.hole.onclick = null; };
    holes.forEach((n) => { n.textContent = ''; n.classList.remove('in', 'hit'); });
    (function tick(now) {
      if (!A.node.isConnected) { alive.forEach(drop); A.open(); return; }
      const t = (now - t0) / 1000;
      alive = alive.filter((x) => { if (t < x.end) return true; drop(x); x.hole.free = t + 0.2; return false; });
      if (t >= LEN) { alive.forEach(drop); holes.forEach((n) => { n.free = 0; }); A.hud(s, 0); A.over(s); return; }
      if (t > next) {
        next = t + 0.72 - 0.4 * t / LEN;
        const free = holes.filter((n) => !(n.free > t) && !alive.some((x) => x.hole === n));
        if (free.length) {
          const hole = any(free), coal = Math.random() < 0.2, p = any(people.filter((q) => q !== last));
          if (!coal) last = p;
          const x = { hole, end: t + 1.25 - 0.55 * t / LEN, done: false };
          hole.textContent = ''; hole.append(el('span', { class: 'up' }, coal ? el('span', { class: 'coal', text: '🪨' }) : head(p)));
          void hole.offsetWidth; hole.classList.add('in'); alive.push(x);
          const hit = () => {
            if (x.done) return; x.done = true;
            s = Math.max(0, s + (coal ? -3 : 1)); beep(coal ? 130 : rnd(500, 800), 0.1, coal ? 'sawtooth' : 'triangle');
            hole.classList.add('hit'); hole.append(el('span', { class: 'pop', text: coal ? '-3' : 'Bonk!' })); x.end = Math.min(x.end, (performance.now() - t0) / 1000 + 0.22);
          };
          hole.onpointerdown = hit; hole.onclick = hit;
        }
      }
      A.hud(s, LEN - t); requestAnimationFrame(tick);
    })(t0);
  };

  /* ---------- 2. Gift catch: drag a head, catch gifts ---------- */
  const cv = el('canvas', { width: W * 2, height: H * 2, tabindex: '0', 'aria-label': 'Gift catch. Drag, or use the left and right arrow keys.' }), c = cv.getContext('2d');
  c.scale(2, 2);
  const hatImg = new Image(); hatImg.src = 'data:image/svg+xml,' + encodeURIComponent(hat.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" '));
  const pics = {}; people.forEach((p) => { if (p.pic) { pics[p.id] = new Image(); pics[p.id].src = pic(p.id); } });
  const B = shell('catch', 'Gift catch', '40 seconds. Drag to move and catch the gifts. Gold stars are worth 5. Coal costs 3.', cv);
  let px = W / 2, keyd = 0;
  const at = (e) => { const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); px = Math.min(W - 30, Math.max(30, (e.clientX - r.left - (r.width - W * k) / 2) / k)); };
  cv.addEventListener('pointermove', at); cv.addEventListener('pointerdown', at);
  cv.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { keyd = d; e.preventDefault(); } });
  cv.addEventListener('keyup', () => { keyd = 0; }); cv.addEventListener('blur', () => { keyd = 0; });
  const flakes = Array.from({ length: 40 }, () => [rnd(0, W), rnd(0, H), rnd(1, 2.6)]);
  function scene(p, items, dt) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b2347'); g.addColorStop(1, '#4d74ab'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,.8)'; flakes.forEach((f) => { f[1] = (f[1] + dt * 28 * f[2]) % H; c.beginPath(); c.arc(f[0], f[1], f[2], 0, 7); c.fill(); });
    c.fillStyle = '#eef5fb'; c.beginPath(); c.ellipse(W / 2, H + 22, W * 0.8, 62, 0, 0, 7); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '34px system-ui, sans-serif'; c.fillStyle = '#fff';
    items.forEach((i) => { c.save(); c.translate(i.x, i.y); c.rotate(Math.sin(i.y / 40) * 0.3); c.fillText(i.e, 0, 0); c.restore(); });
    const s = 92, x = px - s / 2, y = H - 118;
    if (pics[p.id]) { if (pics[p.id].naturalWidth) c.drawImage(pics[p.id], x, y, s, s); }
    else { c.fillStyle = p.c; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(px, y + s / 2, s * 0.4, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = '800 44px Outfit, sans-serif'; c.fillText(p.n[0], px, y + s / 2 + 2); }
    if (p.hat && hatImg.naturalWidth) { const w = s * (p.hat[3] || 66) / 100, hh = w * 0.6; c.save(); c.translate(x + s * p.hat[0] / 100, y + s * p.hat[1] / 100 + hh / 2); c.rotate(p.hat[2] * Math.PI / 180); c.drawImage(hatImg, -w / 2, -hh / 2, w, hh); c.restore(); }
  }
  B.start = () => {
    const p = any(people), LEN = 40; let s = 0, items = [], next = 0, t = 0, prev = performance.now();
    cv.classList.add('on'); cv.focus({ preventScroll: true });
    (function tick(now) {
      if (!B.node.isConnected) { cv.classList.remove('on'); B.open(); return; }
      const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000)); prev = now; t += dt;
      px = Math.min(W - 30, Math.max(30, px + keyd * 330 * dt));
      if (t > next) { next = t + 0.62 - 0.34 * t / LEN; const r = Math.random(); items.push({ x: rnd(26, W - 26), y: -24, v: rnd(135, 185) + t * 4, e: r < 0.24 ? '🪨' : r < 0.31 ? '🌟' : '🎁' }); }
      items = items.filter((i) => {
        i.y += i.v * dt;
        if (i.y > H - 112 && i.y < H - 36 && Math.abs(i.x - px) < 48) { const v = { '🪨': -3, '🌟': 5, '🎁': 1 }[i.e]; s = Math.max(0, s + v); beep(v < 0 ? 130 : v > 1 ? 990 : 620, 0.1, v < 0 ? 'sawtooth' : 'triangle'); return false; }
        return i.y < H + 30;
      });
      scene(p, items, dt); B.hud(s, LEN - t);
      if (t >= LEN) { cv.classList.remove('on'); B.over(s); return; }
      requestAnimationFrame(tick);
    })(prev);
  };
  scene(people[1], [], 0); A.open(); B.open();
  return el('div', { class: 'xg' }, A.node, B.node);
}
