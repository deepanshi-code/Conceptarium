// Records a narrated feature demo of Conceptarium in headless Chrome (DevTools screencast): typing several values
// at once, seeing any step again, Undo, and Back / Next / Replay on other models. Each scene is held until its
// narration line has finished (durations.json from `demo-voice.py speak`). Assemble with make-trailer.py, then
// `demo-voice.py mix`. Usage: node promo/record-demo.mjs <site-url> <frames-dir>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:5175/';
const OUT = process.argv[3] ?? './demo-frames';
const PORT = 9337;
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
  const need = (timing.lead + (timing.lines[name] ?? 0) + 0.8) * 1000;
  const left = need - (Date.now() - t0);
  if (left > 0) await sleep(left);
}

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false });
await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
// Warm the browser cache with every scene's code first (not recorded), so scene changes in the video are instant.
await send('Page.navigate', { url: `${BASE}#/structures/tree` });
await sleep(3000);
for (const h of ['hanoi', 'mitosis', 'stressstrain', 'structures/tree']) { await js(`location.hash = '#/${h}'`); await sleep(1200); }
await send('Page.navigate', { url: 'about:blank' });
await sleep(300);

// Load the first page off camera and put the title card up, so the video opens on the card, not "Loading…".
await send('Page.navigate', { url: `${BASE}#/structures/tree` });
// Wait for the tree's controls; if the CDN fails, reload once (the profile keeps what did load cached).
const treeReady = () => js(`new Promise((res) => { const t0 = Date.now(); const f = () => document.querySelector('#app [data-key]') ? res(Date.now() - t0 + 1) : Date.now() - t0 > 30000 ? res(false) : setTimeout(f, 100); f(); })`);
let ready = await treeReady();
if (!ready) { console.log('first load failed, reloading'); await send('Page.reload', { ignoreCache: false }); await sleep(500); ready = await treeReady(); }
console.log('tree page ready after', ready, 'ms');
if (!ready) { console.log('the tree page never loaded:', await js('location.href + " | " + document.title + " | " + (document.querySelector("#app")?.innerText || "").slice(0, 200)')); chrome.kill(); process.exit(1); }
await sleep(800);
await helpers();
await js(`window.__setRange('#app [data-speed]', 3)`); // steps at a watchable pace
await js(`window.__card('<div><span class="logo">✦</span><h1>Concept<em>arium</em></h1><p>What our student testers asked for</p><ol><li><span>1</span>Type many values at once</li><li><span>2</span>See any step again</li><li><span>3</span>Go back</li></ol></div>')`);
await sleep(800);
recording = true;

// 1. Title card: what testers asked for. The three items appear as the narration reaches them.
await scene('intro', async () => {
  await sleep(6300);
  for (let k = 1; k <= 3; k++) { await js(`document.querySelector('.dm-card li:nth-child(${k})').classList.add('on')`); await sleep(800); }
});
await js(`window.__uncard()`);
await sleep(400);

// 2. Several values at once.
await scene('multi', async () => {
  await js(`window.__reveal('#app [data-controls]', 70)`);
  await cap('Type <em>many values</em> at once', 'Commas or spaces, then press Enter', 'Fix 1');
  await js(`window.__point('#app [data-key]')`);
  await js(`window.__type('#app [data-key]', '5, 3, 50, 70')`);
  await js(`window.__enter('#app [data-key]')`);
  await js(`window.__hidePtr()`);
  await sleep(9000);
});

// 3. See a step again: click a line in the log, then Back / Next.
await scene('steps', async () => {
  await js(`window.__reveal('#app [data-msg]', 70)`);
  await cap('See <em>any step</em> again', 'Click a step, or use ◀ Back and Next ▶', 'Fix 2');
  await sleep(1200);
  await js(`window.__click('#app [data-log] li:nth-child(5)', 1600)`);
  await js(`window.__click('#app [data-step-prev]', 1300)`);
  await js(`window.__click('#app [data-step-prev]', 1300)`);
  await js(`window.__click('#app [data-step-next]', 1200)`);
});

// 4. Undo.
await scene('undo', async () => {
  await js(`window.__reveal('#app [data-controls]', 70)`);
  await cap('Made a mistake? <em>Undo</em>', 'Up to 30 changes back', 'Fix 3');
  await sleep(1800);
  await js(`window.__click('#app [data-undo]', 1500)`);
  await js(`window.__hidePtr()`);
});

// 5. Tower of Hanoi: watch, pause, step back.
await go('#/hanoi', 1300);
await scene('hanoi', async () => {
  await js(`window.__reveal('#app [data-solve]', 60)`);
  await js(`window.__setRange('#app [data-speed]', 3)`);
  await cap('Back, Next &amp; Replay <em>everywhere</em>', 'Every model that plays now has them', 'All models');
  await js(`window.__click('#app [data-solve]', 4200)`);
  await js(`window.__click('#app [data-step-back]', 1500)`);
  await js(`window.__click('#app [data-step-back]', 1500)`);
  await js(`window.__hidePtr()`);
});

// 6. Mitosis: step through the phases.
await go('#/mitosis', 1300);
await scene('mitosis', async () => {
  await js(`window.__reveal('#app [data-stepper]', 140)`);
  await cap('Step through <em>each phase</em>', '', 'Biology');
  await js(`window.__click('#app [data-stepper-next]', 1100)`);
  await js(`window.__click('#app [data-stepper-next]', 1100)`);
  await js(`window.__click('#app [data-stepper-back]', 900)`);
  await js(`window.__hidePtr()`);
});

// 7. Stress–strain: to fracture and back.
await go('#/stressstrain', 1300);
await scene('stress', async () => {
  await js(`window.__reveal('#app [data-stepper]', 160)`);
  await cap('Step back, and the bar is <em>whole again</em>', '', 'Mechanics');
  // Reach the fracture quickly, so stepping back lines up with the narration, then hold on the mended bar.
  for (let k = 0; k < 3; k++) await js(`window.__click('#app [data-stepper-next]', 750)`);
  await sleep(500);
  await js(`window.__click('#app [data-stepper-back]', 2600)`);
  await js(`window.__hidePtr()`);
});

// 8. End card.
await js(`window.__cap('')`);
await scene('end', async () => {
  await js(`window.__card('<div><span class="logo">✦</span><h1>Concept<em>arium</em></h1><p>Learn engineering concepts by moving them in 3D.</p><span class="url">deepanshi-code.github.io/Conceptarium</span><div class="tags">free · no sign-up · works offline</div></div>')`);
});
await sleep(800);

recording = false;
await send('Page.stopScreencast');
await sleep(300);
frames.forEach((f, i) => writeFileSync(`${OUT}/f${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')));
writeFileSync(`${OUT}/times.json`, JSON.stringify(frames.map((f) => f.t)));
writeFileSync(`${OUT}/marks.json`, JSON.stringify(marks));
console.log(`frames: ${frames.length}, seconds: ${(frames.at(-1).t - frames[0].t).toFixed(1)}`);
chrome.kill();
process.exit(0);
