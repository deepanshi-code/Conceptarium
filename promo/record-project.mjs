// Records the whole-project demo of Conceptarium in headless Chrome (DevTools screencast): the home page and concept
// sky, live 3D models across subjects, algorithms step by step, predict-then-check, practice, quiz, Ask and search.
// Each scene is held until its narration line has finished, and the subject montage cuts on the narrator's words
// (durations.json from `project-voice.py speak`). Assemble with make-trailer.py, then `project-voice.py mix`.
// Usage: node promo/record-project.mjs <site-url> <frames-dir>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:5175/';
const OUT = process.argv[3] ?? './project-frames';
const PORT = 9338;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const timing = JSON.parse(readFileSync(`${OUT}/durations.json`, 'utf8'));
// Keep the voice clips (made before recording); clear old frames only.
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (/^f\d+\.jpg$/.test(f)) rmSync(`${OUT}/${f}`);

const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${PORT}`, '--window-size=1280,720', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${process.env.TEMP}/conceptarium-demo-profile`, 'about:blank'], { stdio: 'ignore' });
let ws; let id = 0; const pending = new Map(); const frames = [];
let recording = false;
const marks = {};
for (let i = 0; i < 50 && !ws; i++) { try { const p = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch {} await sleep(200); }
if (ws.readyState !== 1) await new Promise((r) => ws.addEventListener('open', r));
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Page.screencastFrame') {
    if (recording) frames.push({ data: m.params.data, t: m.params.metadata.timestamp });
    send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
  }
  if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description?.split('\n')[0]);
});
const js = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) console.log('eval error:', r.result.exceptionDetails.exception?.description?.split('\n')[0], '\n   in:', expr.slice(0, 80));
  return r.result?.result?.value;
};

// Overlays added to the page by the recorder (not part of the site): captions over the 3D view (never over the
// panel, where the buttons being demonstrated are), a pointer that shows what is clicked, and title cards.
const CSS = `
  .dm-cap { position: fixed; z-index: 9999; left: 24px; bottom: 24px; opacity: 0; transform: translateY(14px); transition: opacity .35s, transform .35s;
    padding: 16px 22px 18px; border-radius: 20px; background: rgba(6,7,26,.92); border: 1px solid rgba(240,169,194,.5);
    box-shadow: 0 24px 60px -20px #000; font-family: Inter, system-ui, sans-serif; }
  .dm-cap.on { opacity: 1; transform: none; }
  .dm-cap .tag { display: inline-block; margin-bottom: 8px; padding: 4px 10px; border-radius: 999px; font: 700 11px/1 'JetBrains Mono', monospace; letter-spacing: .12em; text-transform: uppercase; color: #1a0f18; background: linear-gradient(120deg,#fbcfe8,#f0a9c2 50%,#c4b5fd); }
  .dm-cap b { display: block; font-weight: 800; font-size: 32px; line-height: 1.1; color: #fff; letter-spacing: -.02em; }
  .dm-cap b em { font-style: normal; color: #f0a9c2; }
  .dm-cap small { display: block; margin-top: 6px; font-size: 16px; line-height: 1.35; color: #d6d1ff; }
  .dm-ptr { position: fixed; z-index: 10002; left: 0; top: 0; width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%;
    border: 3px solid #fff; background: rgba(240,169,194,.35); box-shadow: 0 0 0 2px rgba(0,0,0,.35), 0 0 24px rgba(240,169,194,.8);
    opacity: 0; transition: transform .5s cubic-bezier(.3,.7,.2,1), opacity .25s; pointer-events: none; }
  .dm-ptr.on { opacity: 1; }
  .dm-ptr.press::after { content: ''; position: absolute; inset: -14px; border-radius: 50%; border: 3px solid #f0a9c2; animation: dmpress .45s ease-out forwards; }
  @keyframes dmpress { from { transform: scale(.4); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
  .dm-key { position: fixed; z-index: 10002; padding: 6px 12px; border-radius: 8px; background: #fff; color: #111; font: 700 15px/1 'JetBrains Mono', monospace;
    box-shadow: 0 3px 0 #9a94b8, 0 10px 30px rgba(0,0,0,.5); opacity: 0; transform: translateY(6px); transition: opacity .2s, transform .2s; }
  .dm-key.on { opacity: 1; transform: none; }
  .dm-fade { position: fixed; inset: 0; z-index: 10000; background: #05061a; opacity: 0; pointer-events: none; transition: opacity .15s; }
  .dm-fade.on { opacity: 1; }
  .dm-card { position: fixed; inset: 0; z-index: 10001; display: grid; place-items: center; text-align: center; color: #fff;
    background: radial-gradient(120% 100% at 50% 35%, #1d1436 0%, #0b0a1f 55%, #05061a 100%); opacity: 0; transition: opacity .5s; font-family: Inter, system-ui, sans-serif; }
  .dm-card.on { opacity: 1; }
  .dm-card .logo { display: inline-grid; place-items: center; width: 76px; height: 76px; border-radius: 22px; font-size: 36px; background: linear-gradient(120deg,#7c3aed,#c084fc 45%,#f0a9c2); box-shadow: 0 0 70px rgba(192,132,252,.6); }
  .dm-card h1 { margin: 18px 0 6px; font-size: 64px; letter-spacing: -.035em; }
  .dm-card h1 em { font-style: normal; color: #f0a9c2; }
  .dm-card p { margin: 0; font-size: 24px; color: #d6d1ff; }
  .dm-card ol { list-style: none; margin: 30px auto 0; padding: 0; display: grid; gap: 12px; width: max-content; text-align: left; }
  .dm-card li { font-size: 24px; color: #fff; opacity: 0; transform: translateX(-12px); transition: opacity .4s, transform .4s; }
  .dm-card li.on { opacity: 1; transform: none; }
  .dm-card li span { display: inline-grid; place-items: center; width: 34px; height: 34px; margin-right: 14px; border-radius: 50%; background: #f0a9c2; color: #1a0f18; font-weight: 800; font-size: 18px; }
  .dm-card .url { display: inline-block; margin-top: 26px; padding: 12px 24px; border-radius: 999px; font: 700 22px/1 'JetBrains Mono', monospace; color: #fbcfe8; border: 1px solid rgba(240,169,194,.6); }
  .dm-card .tags { margin-top: 18px; font-size: 18px; color: #b5b0e6; }
`;

// Runs inside the page (stringified), so it must not use anything from this file.
function pageHelpers(css) {
  if (window.__cap) return;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.append(st);
  const cap = document.createElement('div'); cap.className = 'dm-cap'; document.body.append(cap);
  const fade = document.createElement('div'); fade.className = 'dm-fade'; document.body.append(fade);
  const ptr = document.createElement('div'); ptr.className = 'dm-ptr'; document.body.append(ptr);
  const key = document.createElement('div'); key.className = 'dm-key'; document.body.append(key);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const el = (sel) => (typeof sel === 'string' ? document.querySelector(sel) : sel);
  window.__cap = (title, sub = '', tag = '') => {
    cap.classList.remove('on');
    if (!title) return;
    setTimeout(() => {
      // Keep the caption over the 3D view, clear of the side panel.
      const panel = document.querySelector('.panel')?.getBoundingClientRect();
      cap.style.maxWidth = `${(panel && panel.left > 300 ? panel.left : innerWidth) - 48}px`;
      cap.innerHTML = (tag ? `<span class="tag">${tag}</span>` : '') + `<b>${title}</b>` + (sub ? `<small>${sub}</small>` : '');
      requestAnimationFrame(() => cap.classList.add('on'));
    }, 150);
  };
  window.__fade = (on) => fade.classList.toggle('on', on);
  // Scroll the side panel so an element sits near its top.
  window.__reveal = (sel, offset = 12) => {
    const p = document.querySelector('.panel'); const e = el(sel);
    if (p && e) p.scrollTop += e.getBoundingClientRect().top - p.getBoundingClientRect().top - offset;
  };
  window.__point = async (sel) => {
    const e = el(sel); if (!e) return null;
    const r = e.getBoundingClientRect();
    ptr.style.transform = `translate(${r.left + r.width / 2}px, ${r.top + r.height / 2}px)`;
    ptr.classList.add('on');
    await wait(550);
    return e;
  };
  window.__click = async (sel, after = 250) => {
    const e = await window.__point(sel); if (!e) return;
    ptr.classList.remove('press'); void ptr.offsetWidth; ptr.classList.add('press');
    e.click();
    await wait(after);
  };
  window.__hidePtr = () => ptr.classList.remove('on');
  window.__type = async (sel, text, ms = 95) => {
    const e = el(sel); e.focus(); e.value = '';
    for (const ch of text) { e.value += ch; e.dispatchEvent(new Event('input', { bubbles: true })); await wait(ms); }
  };
  window.__enter = async (sel) => {
    const e = el(sel); const r = e.getBoundingClientRect();
    key.textContent = 'Enter ⏎';
    Object.assign(key.style, { left: `${r.right - 96}px`, top: `${r.top - 40}px` });
    key.classList.add('on');
    await wait(350);
    e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await wait(700);
    key.classList.remove('on');
  };
  window.__card = (markup) => {
    const c = document.createElement('div'); c.className = 'dm-card'; c.innerHTML = markup;
    document.body.append(c); requestAnimationFrame(() => c.classList.add('on'));
    return c;
  };
  window.__uncard = () => document.querySelectorAll('.dm-card').forEach((c) => { c.classList.remove('on'); setTimeout(() => c.remove(), 500); });
  window.__slide = (sel, from, to, ms) => new Promise((res) => {
    const e = el(sel); if (!e) { res(); return; }
    e.step = 'any'; const t0 = performance.now();
    const f = (t) => {
      const k = Math.min(1, (t - t0) / ms); const s = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
      e.value = from + (to - from) * s; e.dispatchEvent(new Event('input', { bubbles: true }));
      if (k < 1) requestAnimationFrame(f); else res();
    };
    requestAnimationFrame(f);
  });
  window.__orbit = async (speed = 1.2) => {
    const { stageFor } = await import('/js/stage.js');
    const s = stageFor(document.querySelector('.viewport'));
    if (s) { s.controls.autoRotate = true; s.controls.autoRotateSpeed = speed; }
  };
  window.__play = () => [...document.querySelectorAll('.panel button')].find((b) => /^▶|launch|fire|race|send|play/i.test(b.textContent.trim()))?.click();
  window.__keycap = async (text, ms = 1100) => {
    key.textContent = text;
    Object.assign(key.style, { left: `${innerWidth / 2 - 50}px`, top: `${innerHeight * 0.3}px` });
    key.classList.add('on'); await wait(ms); key.classList.remove('on');
  };
  window.__setRange = (sel, v) => { const e = el(sel); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } };
}
const helpers = () => js(`(${pageHelpers})(${JSON.stringify(CSS)})`);
const q = (s) => JSON.stringify(s);
const cap = (title, sub = '', tag = '') => js(`window.__cap(${q(title)}, ${q(sub)}, ${q(tag)})`);
const go = async (hash, wait = 1000) => {
  await js(`window.__cap(''); window.__hidePtr(); window.__fade(true)`); await sleep(170);
  await js(`location.hash = ${q(hash)}`); await sleep(wait);
  await js(`window.__fade(false)`);
};
// A scene lasts at least as long as its narration line (plus a lead-in and a short pause after it).
async function scene(name, action) {
  marks[name] = Date.now() / 1000;
  const t0 = Date.now();
  await action();
  const need = (timing.lead + (timing.lines[name] ?? 0) + 0.45) * 1000; // brisk: a short breath between lines
  const left = need - (Date.now() - t0);
  if (left > 0) await sleep(left);
}

// When the narrator starts saying `word` in a scene's line (seconds from the scene start), for cuts on a word.
const wordAt = (sceneName, word) => {
  const w = timing.words[sceneName].find((x) => x.w.toLowerCase().startsWith(word.toLowerCase()));
  return timing.lead + (w ? w.t : 0);
};
const untilWord = async (t0, sceneName, word, early = 0.25) => {
  const left = (wordAt(sceneName, word) - early) * 1000 - (Date.now() - t0);
  if (left > 0) await sleep(left);
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false });
await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });

// Load a concept first (opening on the home page would play the welcome intro), then warm the cache with every
// scene's code, off camera, so cuts in the video are instant.
await send('Page.navigate', { url: `${BASE}#/beam` });
const ready = await js(`new Promise((res) => { const t0 = Date.now(); const f = () => document.querySelector('#app .panel') ? res(Date.now() - t0 + 1) : Date.now() - t0 > 40000 ? res(false) : setTimeout(f, 100); f(); })`);
if (!ready) { console.log('the site never loaded'); chrome.kill(); process.exit(1); }
console.log('site ready after', ready, 'ms');
// Drop any older copy the service worker kept from a previous recording, so the current styles are filmed.
await js(`(async () => { for (const k of await caches.keys()) await caches.delete(k); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); })()`);
await send('Page.reload', { ignoreCache: true });
await sleep(4000);
await js(`localStorage.clear(); 1`); // a fresh visitor: no predictions or quiz answers remembered from earlier runs
const ROUTES = ['projectile', 'engine', 'eigen', 'orbitals', 'cell', 'circuits', 'truss', 'structures/tree', 'beam'];
for (const h of ROUTES) { await js(`location.hash = '#/${h}'`); await sleep(1300); }
await js(`location.hash = '#/'`);
await sleep(2500);
await helpers();
recording = true;

// 1. Hook: the home page's stardust. The whirlpool, then the dust re-forms into an atom and a tree as the
// narrator names them.
const scrollHome = (target, ms) => js(`(async () => {
  const app = document.querySelector('#app');
  const top = (e) => e.getBoundingClientRect().top - app.getBoundingClientRect().top + app.scrollTop;
  const steps = [...document.querySelectorAll('[data-step]')];
  const to = ${target} === 'sky' ? (() => { const f = document.querySelector('.sky-frame'); return top(f) - (app.clientHeight - f.offsetHeight) / 2 - 20; })() : top(steps[${target === 'sky' ? 0 : target}]);
  const s0 = app.scrollTop; const t0 = performance.now();
  app.style.scrollSnapType = 'none'; // the recorder scrolls by hand; snapping would fight the easing
  await new Promise((res) => { const f = (t) => { const k = Math.min(1, (t - t0) / ${ms}); const e = k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2; app.scrollTop = s0 + (to - s0) * e; if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
})()`);
await scene('hook', async () => {
  const t0 = Date.now();
  await cap('See the concepts you were <em>told to imagine</em>', 'Interactive 3D models for engineering students');
  await untilWord(t0, 'hook', 'Bending', 0.5);
  await cap('');
  await scrollHome(0, 1500); // the atom
  await untilWord(t0, 'hook', 'Recursion', 0.9);
  await scrollHome(3, 2200); // through DNA and waves to the tree
});

// 2. The concept sky.
await scene('sky', async () => {
  await scrollHome("'sky'", 1800);
  await cap('<em>58</em> models · <em>15</em> subjects', 'Every star is a concept you can open');
});

// 3. Beams: drag the load.
await go('#/beam', 900);
await scene('beam', async () => {
  await js(`window.__orbit(0.8)`);
  await cap('Drag the load. <em>Watch the moment follow.</em>', 'Shear force &amp; bending moment, live', 'Mechanics');
  await js(`window.__slide('#app [data-a]', 0.5, 0.15, 1500).then(() => window.__slide('#app [data-a]', 0.15, 0.85, 2300))`);
  await sleep(4000);
});

// 4. Montage: one model per subject, cut as the narrator names it.
await scene('montage', async () => {
  const t0 = Date.now();
  const cuts = [
    ['Projectile', 'projectile', 'Projectile motion', 'Physics'],
    ['four-stroke', 'engine', 'A four-stroke engine', 'Mechanical'],
    ['Eigenvectors', 'eigen', 'Eigenvectors you can <em>see</em>', 'Maths'],
    ['Atomic', 'orbitals', 'Atomic orbitals', 'Chemistry'],
    ['living', 'cell', 'Inside a living cell', 'Biology'],
    ['Circuits', 'circuits', 'Circuits you can <em>rewire</em>', 'Electrical'],
    ['truss', 'truss', 'Forces in a truss bridge', 'Civil'],
  ];
  for (const [word, hash, title, tag] of cuts) {
    await untilWord(t0, 'montage', word, 0.45);
    await go(`#/${hash}`, 130); // a quick blink between subjects: the routes are already cached
    await js(`window.__orbit(1.6); window.__play()`);
    await cap(title, '', tag);
  }
});

// 5. Algorithms step by step: several keys at once, then Back and Undo.
await go('#/structures/tree', 900);
await scene('structures', async () => {
  const t0 = Date.now();
  await js(`window.__setRange('#app [data-speed]', 4)`);
  await js(`window.__reveal('#app [data-controls]', 70)`);
  await cap('Algorithms, <em>step by step</em>', 'Type several keys at once', 'Data structures');
  await js(`window.__point('#app [data-key]')`);
  await js(`window.__type('#app [data-key]', '5, 3, 50, 70', 70)`);
  await js(`window.__enter('#app [data-key]')`);
  await untilWord(t0, 'structures', 'Back', 0.6);
  await js(`window.__cap('Back, Next &amp; <em>Undo</em>', 'Replay any moment', 'Data structures')`);
  await js(`window.__click('#app [data-step-prev]', 700)`);
  await js(`window.__click('#app [data-step-prev]', 700)`);
  await js(`window.__click('#app [data-undo]', 600)`);
  await js(`window.__hidePtr()`);
});

// 6. Predict, then check (projectile: 60° lands as far as 30°).
await go('#/projectile', 1000);
await scene('predict', async () => {
  const t0 = Date.now();
  await js(`window.__reveal('#app .predict-kicker', 70)`);
  await cap('Predict, <em>then check</em>', 'Commit to a guess, then watch the model', 'Learn');
  await sleep(1100);
  await js(`window.__click('#app .predict-opt[data-opt="1"]', 500)`);
  await untilWord(t0, 'predict', 'lands', 1.4);
  await js(`window.__click('#app [data-go]', 400)`);
  await js(`window.__hidePtr()`);
});

// 7. Practice: an exam-style problem, answered and checked.
await go('#/beam?p=4242', 1000);
await scene('practice', async () => {
  await js(`window.__click('.panel-tabs [data-show="practice"]', 400)`);
  await js(`window.__hidePtr()`);
  await cap('<em>Exam-style</em> practice', 'Fresh numbers each time, step-by-step solutions', 'Practice');
  await js(`window.__type('.practice [data-ans]', '30', 160)`);
  await sleep(300);
  await js(`document.querySelector('.practice [data-form]').requestSubmit()`);
});

// 8. Quiz: answer the first question correctly.
await scene('quiz', async () => {
  await js(`window.__click('.panel-tabs [data-show="quiz"]', 500)`);
  await cap('A quick <em>quiz</em>', '', 'Quiz');
  const right = await js(`import('/js/quiz.js').then((m) => m.QUIZ.beam[0][2])`);
  await js(`window.__click('.quiz-q[data-q="0"] [data-k="${right ?? 0}"]', 1500)`);
  await js(`window.__hidePtr()`);
});

// 9. Ask a question.
await scene('ask', async () => {
  await js(`window.__cap(''); window.__click('[data-ask-open]', 300)`);
  await js(`window.__hidePtr()`);
  await js(`window.__type('.ask [data-q]', 'how to find max bending moment', 38)`);
  await js(`document.querySelector('.ask [data-form]').requestSubmit()`);
  await sleep(1800);
});

// 10. Search: Ctrl K.
await scene('search', async () => {
  await js(`document.querySelector('.ask [data-close]')?.click()`);
  await sleep(250);
  await js(`window.__keycap('Ctrl  K', 900)`);
  await js(`document.querySelector('[data-search-open]').click()`);
  await sleep(250);
  await js(`window.__type('.palette [data-q]', 'orbit', 90)`);
});

// 11. End card.
await js(`window.__cap(''); document.querySelector('.palette-overlay')?.remove()`);
await scene('end', async () => {
  await js(`window.__card('<div><span class="logo">✦</span><h1>Concept<em>arium</em></h1><p>Learn engineering concepts by moving them in 3D.</p><span class="url">deepanshi-code.github.io/Conceptarium</span><div class="tags">58 models · 15 subjects · practice · quizzes · free · no sign-up · works offline</div></div>')`);
});
await sleep(600);

recording = false;
await send('Page.stopScreencast');
await sleep(300);
frames.forEach((f, i) => writeFileSync(`${OUT}/f${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')));
writeFileSync(`${OUT}/times.json`, JSON.stringify(frames.map((f) => f.t)));
writeFileSync(`${OUT}/marks.json`, JSON.stringify(marks));
console.log(`frames: ${frames.length}, seconds: ${(frames.at(-1).t - frames[0].t).toFixed(1)}`);
chrome.kill();
process.exit(0);
