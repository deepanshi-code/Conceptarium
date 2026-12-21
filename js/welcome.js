// Welcome intro: stardust flies in and writes a cursive "hello" from left to right, inside a thin figure frame
// like the ones on the home page, then bursts apart and opens into "Welcome to Conceptarium". About four seconds
// in all. Plays each time the site is opened on the home page; #/hello replays it.
// Skippable at any moment (button, Esc), and replaced by a still welcome card if the device asks for less motion.
import { CATALOG, SUBJECTS } from './catalog.js';
import { startTour } from './tour.js';

// "hello" as one hand-drawn line (our own lettering). It is never drawn as a line: the stardust settles along it.
const HELLO = 'M 28 200 C 60 185, 105 130, 112 85 C 117 55, 92 48, 86 75 C 79 108, 76 160, 74 205 C 84 168, 100 142, 120 143 C 140 144, 136 178, 140 196 C 145 212, 165 206, 180 190 C 198 172, 214 150, 198 140 C 182 131, 165 155, 168 180 C 171 205, 200 212, 226 190 C 252 166, 276 112, 276 82 C 276 56, 253 56, 251 86 C 248 122, 246 176, 256 198 C 263 212, 282 206, 296 190 C 322 166, 346 112, 346 82 C 346 56, 323 56, 321 86 C 318 122, 316 176, 326 198 C 333 212, 352 206, 368 188 C 382 168, 398 142, 418 142 C 443 142, 448 176, 433 196 C 418 214, 386 206, 389 180 C 392 158, 421 140, 446 150 C 462 156, 476 152, 492 140';

let active = null;
let autoShown = false;

/** The automatic intro on opening the site: shown once per page load (boot.js and main.js both ask for it). */
export function autoWelcome() {
  if (autoShown) return;
  autoShown = true;
  showWelcome();
}

export function showWelcome() {
  if (active) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const opener = document.activeElement;
  const el = document.createElement('div');
  el.className = 'welcome';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Welcome to Conceptarium');
  el.innerHTML = `
    <canvas class="welcome-sky" aria-hidden="true"></canvas>
    <div class="welcome-glow" aria-hidden="true"></div>
    <div class="welcome-stage" aria-hidden="true">
      <svg class="welcome-word" viewBox="0 0 520 260"><path d="${HELLO}" data-word/></svg>
      <div class="welcome-hud">
        <i></i><i></i><i></i><i></i>
        <span class="tl">Fig. 00</span>
        <span class="tr">Hello · made of stardust</span>
        <span class="bl"><b></b>Conceptarium</span>
        <span class="br">${CATALOG.length} models · ${Object.keys(SUBJECTS).length} subjects</span>
      </div>
    </div>
    <div class="welcome-final" data-final hidden>
      <div class="welcome-mark"><span class="welcome-ring"></span><span class="logo">✦</span></div>
      <p class="welcome-label">A planetarium for engineering concepts</p>
      <h1>Welcome to<br>Concept<em>arium.</em></h1>
      <p class="welcome-tag">${CATALOG.length} interactive 3D models across ${Object.keys(SUBJECTS).length} subjects. New here? A one-minute tour shows you around.</p>
      <div class="welcome-actions">
        <button class="btn welcome-start" type="button" data-tour>Take a quick tour →</button>
        <button class="welcome-later" type="button" data-start>Skip, I’ll explore</button>
      </div>
      <p class="welcome-foot">Free · no sign-up · your progress stays on this device</p>
    </div>
    <button class="welcome-skip" type="button" data-skip>Skip intro</button>`;
  document.body.append(el);
  document.body.classList.add('welcome-open');
  document.documentElement.classList.remove('intro'); // the intro covers the page now
  performance.mark('welcome-shown');
  active = el;

  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const word = el.querySelector('[data-word]');
  const sky = reduce ? { stop() {}, write() {}, burst() {} } : startSky(el.querySelector('canvas'), word);
  const stage = el.querySelector('.welcome-stage');
  const final = el.querySelector('[data-final]');
  const skip = el.querySelector('[data-skip]');

  function showFinal() {
    timers.forEach(clearTimeout);
    sky.burst();
    stage.hidden = true;
    skip.hidden = true;
    final.hidden = false;
    el.classList.add('is-final');
    el.querySelector('[data-tour]').focus();
  }

  function close() {
    if (!active) return;
    timers.forEach(clearTimeout);
    active = null;
    el.classList.add('leaving');
    document.body.classList.remove('welcome-open');
    window.dispatchEvent(new Event('welcome-closed')); // the home page builds its 3D skies now (see home.js)
    document.removeEventListener('keydown', onKey, true);
    const done = () => { sky.stop(); el.remove(); };
    if (reduce) done();
    else setTimeout(done, 650);
    if (opener && opener !== document.body) opener.focus?.();
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') { // keep focus inside
      const items = [...el.querySelectorAll('button')].filter((b) => !b.hidden && b.offsetParent);
      if (items.length) {
        e.preventDefault();
        const k = items.indexOf(document.activeElement);
        const step = e.shiftKey ? -1 : 1; // Shift+Tab goes backwards
        items[k < 0 ? (step > 0 ? 0 : items.length - 1) : (k + step + items.length) % items.length].focus();
      }
    }
  }
  document.addEventListener('keydown', onKey, true);
  skip.addEventListener('click', showFinal);
  el.querySelector('[data-start]').addEventListener('click', close);
  // The tour starts once the welcome screen has faded away.
  el.querySelector('[data-tour]').addEventListener('click', () => { close(); setTimeout(startTour, reduce ? 0 : 500); });

  if (reduce) {
    showFinal();
    return;
  }
  skip.focus();

  // The stardust writes "hello", holds it a moment, then bursts as the welcome screen takes over.
  later(350, () => { stage.classList.add('in'); sky.write(); });
  later(350 + WRITE_MS + 800, () => { stage.classList.add('out'); sky.burst(); });
  later(350 + WRITE_MS + 800 + 500, showFinal);
}

const WRITE_MS = 2500; // how long the word takes to appear
const FLY_MS = 900; // how long one grain takes to reach its place

// Slowly rising, twinkling stars behind the greeting, and the stardust that writes it: grains spread along the
// "hello" path, each flying in from somewhere on the screen, the ones at the start of the word first.
function startSky(canvas, path) {
  const ctx = canvas.getContext('2d');
  // Mostly white stars with a few lavender and aqua ones, like the home page sky.
  const colors = ['#ffffff', '#ffffff', '#ffffff', '#e0d7ff', '#c4b5fd', '#a5f3fc'];
  let w = 0;
  let h = 0;
  let raf = 0;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const resize = () => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);
  const count = Math.round(Math.min(90, (w * h) / 14000));
  // One glowing-dot image per colour, drawn once; each frame only stamps them (a live canvas blur per star
  // every frame was the slowest part of the intro).
  const sprites = Object.fromEntries([...new Set(colors)].map((c) => {
    const size = 32;
    const sp = document.createElement('canvas');
    sp.width = sp.height = size;
    const g = sp.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, c);
    grad.addColorStop(0.18, c);
    grad.addColorStop(0.4, `${c}55`);
    grad.addColorStop(1, `${c}00`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return [c, sp];
  }));
  const dots = Array.from({ length: count }, () => ({
    x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.2, v: 0.004 + Math.random() * 0.012,
    c: colors[Math.floor(Math.random() * colors.length)], p: Math.random() * Math.PI * 2,
  }));
  // The grains. Their places are kept in the lettering's own coordinates (a 520 × 260 box) and mapped to the
  // screen each frame, so the word stays put if the window is resized.
  const total = path.getTotalLength();
  const grainCount = w < 700 ? 1500 : 2600;
  const tints = ['#ffffff', '#ffffff', '#e0d7ff', '#c4b5fd'];
  const spread = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;
  const grains = Array.from({ length: grainCount }, (_, i) => {
    const along = i / grainCount;
    const at = path.getPointAtLength(along * total);
    const far = 0.5 + Math.random() * 0.6;
    const dir = Math.random() * Math.PI * 2;
    return {
      x: at.x + spread() * 4.5, y: at.y + spread() * 4.5,
      fromX: Math.cos(dir) * far, fromY: Math.sin(dir) * far, // start: this far from the word, as a share of the screen
      delay: along * (WRITE_MS - FLY_MS) + Math.random() * 120,
      r: 0.5 + Math.random() * 1.3, c: tints[Math.floor(Math.random() * tints.length)], p: Math.random() * Math.PI * 2,
    };
  });
  let box = path.ownerSVGElement.getBoundingClientRect();
  const rebox = () => { box = path.ownerSVGElement.getBoundingClientRect(); };
  addEventListener('resize', rebox);
  let wroteAt = 0;
  let burstAt = 0;
  const drawGrains = (t) => {
    if (!wroteAt) return;
    const sx = box.width / 520;
    const gone = burstAt ? Math.min(1, (t - burstAt) / 520) : 0;
    if (gone >= 1) return;
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    ctx.globalCompositeOperation = 'lighter';
    for (const g of grains) {
      const k = Math.min(1, (t - wroteAt - g.delay) / FLY_MS);
      if (k <= 0) continue;
      const e = 1 - (1 - k) ** 3;
      const tx = box.left + g.x * sx;
      const ty = box.top + g.y * sx;
      // On the way in a grain curls round its place; once there it only shimmers.
      const curl = (1 - e) * 46;
      let x = tx + (g.fromX * w) * (1 - e) + Math.cos(g.p + k * 5) * curl;
      let y = ty + (g.fromY * h) * (1 - e) + Math.sin(g.p + k * 5) * curl;
      if (gone) { // the burst: straight out from the middle of the word, faster and faster
        const push = gone * gone * (260 + 240 * Math.sin(g.p) ** 2);
        const d = Math.hypot(tx - cx, ty - cy) || 1;
        x += ((tx - cx) / d) * push + Math.cos(g.p) * push * 0.35;
        y += ((ty - cy) / d) * push + Math.sin(g.p) * push * 0.35;
      }
      ctx.globalAlpha = Math.min(1, k * 2.5) * (0.7 + 0.3 * Math.sin(t / 260 + g.p)) * (1 - gone);
      const size = g.r * (5.5 + (1 - e) * 7);
      ctx.drawImage(sprites[g.c], x - size / 2, y - size / 2, size, size);
    }
    // A bright point at the head of the writing.
    const head = (t - wroteAt) / (WRITE_MS - FLY_MS * 0.4);
    if (head < 1 && !burstAt) {
      const at = path.getPointAtLength(Math.max(0, head) * total);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(sprites['#ffffff'], box.left + at.x * sx - 22, box.top + at.y * sx - 22, 44, 44);
    }
    ctx.globalCompositeOperation = 'source-over';
  };
  const frame = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      d.y -= d.v / 60;
      if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
      ctx.globalAlpha = 0.35 + 0.45 * Math.sin(t / 900 + d.p);
      const size = d.r * 7;
      ctx.drawImage(sprites[d.c], d.x * w - size / 2, d.y * h - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
    drawGrains(t);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    write() { rebox(); wroteAt = performance.now(); },
    burst() { if (wroteAt && !burstAt) burstAt = performance.now(); },
    stop() { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('resize', rebox); },
  };
}
