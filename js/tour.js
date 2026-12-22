// Guided tour: dims the page, spotlights one real part of the site at a time, and explains it in a small card
// ("3 of 10", Back / Next, Skip tour). It walks the home page, then opens a concept to show the 3D model, its
// toolbar and the Explore / Practice / Quiz tabs. Esc skips; ← → move between steps.
import { scrollBehavior } from './motion.js';

const TOUCH = window.matchMedia('(pointer: coarse)').matches;

const STEPS = [
  { route: '', sel: '.hero .search-bar', title: 'Search any concept', text: 'Type a topic you are studying, like <b>beams</b>, <b>AVL tree</b> or <b>Fourier</b>, and press Explore.' },
  { route: '', sel: '.sky-frame', title: 'The concept sky', text: TOUCH ? 'Every subject is a constellation of stars. Tap a star to see its name, tap it again to open that concept.' : 'Every subject is a constellation of stars. Hover a star to see its name, click it to open that concept.' },
  { route: '', sel: '.catalog-tools', title: 'Filter the list', text: 'Narrow the concepts by subject or by your course, or show only the ones with practice problems.' },
  { route: '', sel: '[data-cards] .card', title: 'One card, one concept', text: 'Each card gives the idea in one line. Badges show what you have explored ✓ and mastered ★.' },
  { route: '', sel: '[data-ask-open]', title: 'Ask a question', text: 'Stuck? Ask in plain words. Answers come from the lessons, quiz explanations and worked examples.' },
  { route: 'beam', sel: '.viewport', title: 'This is the 3D model', text: TOUCH ? 'Drag empty space to rotate, pinch to zoom. Here, drag the <b>red load arrow</b> and watch the bending moment follow it.' : 'Drag empty space to rotate, scroll to zoom. Here, drag the <b>red load arrow</b> and watch the bending moment follow it.' },
  { route: 'beam', sel: '.view-tools', title: 'Model tools', text: 'Reset the camera, go full screen, save a picture, or copy a link that opens exactly this setup.' },
  { route: 'beam', sel: '.panel-tabs', title: 'Explore, Practice, Quiz', text: 'Every concept has <b>Explore</b> and <b>Quiz</b> tabs, and most also have <b>Practice</b>. Start in Explore: move the controls and read the results.' },
  { route: 'beam', sel: '.panel-tabs [data-show="practice"]', title: 'Practice like the exam', text: 'A fresh numerical problem each time, with a step-by-step solution and a button that loads it into the model.' },
  { route: 'beam', sel: '[data-next]', title: 'Keep going', text: 'Move to the next concept from here, or use the ← → keys. That\'s it: enjoy exploring!' },
];

let state = null;

const currentRoute = () => decodeURIComponent(location.hash.replace(/^#\/?/, '').split('?')[0]);
const visible = (el) => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';

// Wait for a step's element (its page may still be loading).
function waitFor(sel, ms = 6000) {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      const el = [...document.querySelectorAll(sel)].find(visible);
      if (el) resolve(el);
      else if (performance.now() - start > ms) resolve(null);
      else setTimeout(tick, 100);
    };
    tick();
  });
}

export function startTour() {
  if (state) return;
  const root = document.createElement('div');
  root.className = 'gt';
  root.innerHTML = `
    <div class="gt-block"></div>
    <div class="gt-spot" aria-hidden="true"></div>
    <div class="gt-card" role="dialog" aria-modal="true" aria-labelledby="gt-title" aria-describedby="gt-text">
      <span class="gt-arrow" aria-hidden="true"></span>
      <div class="gt-top"><span class="gt-count" data-count></span><button type="button" class="gt-skip" data-skip>Skip tour</button></div>
      <h3 id="gt-title" data-title></h3>
      <p id="gt-text" data-text></p>
      <div class="gt-foot">
        <div class="gt-dots" aria-hidden="true">${STEPS.map(() => '<i></i>').join('')}</div>
        <div class="gt-btns">
          <button type="button" class="gt-back" data-back>Back</button>
          <button type="button" class="gt-next" data-next-step>Next <span aria-hidden="true">›</span></button>
        </div>
      </div>
    </div>`;
  document.body.append(root);
  document.body.classList.add('touring');
  state = { root, i: -1, el: null, raf: 0, token: 0 };

  root.querySelector('[data-skip]').addEventListener('click', endTour);
  root.querySelector('[data-back]').addEventListener('click', () => go(state.i - 1));
  root.querySelector('[data-next-step]').addEventListener('click', () => (state.i >= STEPS.length - 1 ? endTour() : go(state.i + 1)));
  document.addEventListener('keydown', onKey, true);
  // Browser Back/Forward (or a link) left the step's page: the card would describe a page that is gone, so end.
  // go() sets state.i before it changes the hash, so the tour's own navigation always matches here.
  state.onHash = () => { if (state && currentRoute() !== STEPS[state.i]?.route) endTour(); };
  addEventListener('hashchange', state.onHash);
  addEventListener('resize', place);
  window.visualViewport?.addEventListener('resize', place);
  addEventListener('scroll', place, true);
  go(0);
}

function onKey(e) {
  if (!state) return;
  if (e.key === 'Escape') endTour();
  else if (e.key === 'ArrowRight') state.root.querySelector('[data-next-step]').click();
  else if (e.key === 'ArrowLeft' && state.i > 0) go(state.i - 1);
  else if (e.key === 'Tab') { // the card is modal: cycle through its buttons, never into the dimmed page
    const b = [...state.root.querySelectorAll('.gt-card button')].filter((x) => !x.hidden);
    const k = b.indexOf(document.activeElement);
    const step = e.shiftKey ? -1 : 1;
    b[k < 0 ? (step > 0 ? 0 : b.length - 1) : (k + step + b.length) % b.length]?.focus();
  } else return;
  e.preventDefault();
  e.stopPropagation();
}

async function go(i) {
  if (!state || i < 0 || i >= STEPS.length) return;
  const token = ++state.token;
  const step = STEPS[i];
  state.i = i;
  const { root } = state;
  root.classList.add('moving');
  if (currentRoute() !== step.route) location.hash = `#/${step.route}`;
  const el = await waitFor(step.sel);
  if (!state || token !== state.token) return;
  if (!el) { // not on this screen size: skip it
    if (i < STEPS.length - 1) go(i + 1); else endTour();
    return;
  }
  state.el = el;
  // Home-page pieces fade in as they scroll into view; show this one now so the spotlight isn't empty.
  for (const r of [el.closest('.reveal'), ...el.querySelectorAll('.reveal')]) r?.classList.add('in');
  bring(el);
  // On touch screens the jump is instant, so anything that shifts the layout just after it (a section fading in,
  // a model finishing its load) is corrected here instead of leaving the spotlight half off the screen.
  if (TOUCH) for (const ms of [150, 500]) setTimeout(() => { if (state && token === state.token) { bring(el); place(); } }, ms);
  // A long smooth scroll, or a card still sliding in, can move the element after the first placement.
  setTimeout(place, 900);
  setTimeout(place, 1600);
  root.querySelector('[data-count]').textContent = `${i + 1} of ${STEPS.length}`;
  root.querySelector('[data-title]').textContent = step.title;
  root.querySelector('[data-text]').innerHTML = step.text;
  root.querySelectorAll('.gt-dots i').forEach((d, k) => d.classList.toggle('on', k === i));
  root.querySelector('[data-back]').hidden = i === 0;
  root.querySelector('[data-next-step]').innerHTML = i === STEPS.length - 1 ? 'Finish' : 'Next <span aria-hidden="true">›</span>';
  // Let the smooth scroll settle, then place the spotlight and card.
  await new Promise((r) => setTimeout(r, 450));
  if (!state || token !== state.token) return;
  place();
  root.classList.remove('moving');
  root.querySelector('[data-next-step]').focus({ preventScroll: true });
}

// What can be seen right now. On phones the browser's own bars and the keyboard shrink this without changing
// innerHeight, and a card placed by innerHeight could end up with its buttons under them.
const viewSize = () => ({ vw: window.visualViewport?.width ?? innerWidth, vh: window.visualViewport?.height ?? innerHeight });

// The box that scrolls an element: #app on the home page, the side panel or #app inside a concept.
function scrollerOf(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return null;
}

// Bring a step's element to the middle of its scroller (or its top, when it is taller than the space there is).
// The position is worked out and set directly: scrollIntoView also moves every other scrollable ancestor, the
// page itself included, which on a phone can slide the whole site under the browser's bars. On touch screens,
// and for a step several screens away, the move is instant: a long glide across moving 3D is slow on a phone,
// and a glide that anything interrupts would leave the spotlight on a part of the page that is not on screen.
function bring(el) {
  const sc = scrollerOf(el);
  if (!sc) return;
  const r = el.getBoundingClientRect();
  const box = sc.getBoundingClientRect();
  const room = Math.min(box.height, viewSize().vh - Math.max(0, box.top));
  // On a short screen a centred element leaves no room for the card above or below it, so a small element sits
  // in the upper part instead and the card goes underneath.
  const upper = room < 780 && r.height < room * 0.5;
  const by = Math.round(r.height > room - 24 ? r.top - box.top - 12
    : upper ? r.top - box.top - Math.max(72, room * 0.14)
    : r.top - box.top - (room - r.height) / 2);
  if (Math.abs(by) < 3) return;
  const far = Math.abs(by) > room * 2;
  if (TOUCH || far || scrollBehavior() === 'auto') sc.scrollTop += by;
  else sc.scrollTo({ top: sc.scrollTop + by, behavior: 'smooth' });
}

// Spotlight around the element; the card goes below it, or above when there is more room there.
function place() {
  // A detached element (its page was re-rendered) measures as 0×0 at the corner: don't move the spotlight to it.
  if (!state?.el || !state.el.isConnected) return;
  cancelAnimationFrame(state.raf);
  state.raf = requestAnimationFrame(() => {
    const { root, el } = state;
    const pad = 8;
    const r = el.getBoundingClientRect();
    const { vw, vh } = viewSize();
    const top = Math.max(6, r.top - pad);
    const left = Math.max(6, r.left - pad);
    const bottom = Math.min(vh - 6, r.bottom + pad);
    const right = Math.min(vw - 6, r.right + pad);
    Object.assign(root.querySelector('.gt-spot').style, { top: `${top}px`, left: `${left}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    // The dimming is one flat layer with a hole cut in it for the spotlight (see .gt-block in style.css).
    const [l, t, rt, b] = [left + 2, top + 2, right - 2, bottom - 2].map((v) => `${Math.round(v)}px`);
    root.querySelector('.gt-block').style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l} ${t}, ${rt} ${t}, ${rt} ${b}, ${l} ${b}, ${l} ${t})`;

    const card = root.querySelector('.gt-card');
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    const below = vh - bottom;
    const above = top;
    let y;
    let side;
    if (below >= ch + 22) { y = bottom + 16; side = 'below'; }
    else if (above >= ch + 22) { y = top - ch - 16; side = 'above'; }
    else { // a big element (the 3D view, the concept sky) leaves no room: float the card inside it, near the bottom
      y = Math.max(10, Math.min(vh - ch - 10, bottom - ch - 20));
      side = 'inside';
    }
    const cx = Math.min(vw - cw - 10, Math.max(10, (left + right) / 2 - cw / 2));
    Object.assign(card.style, { top: `${y}px`, left: `${cx}px` });
    card.dataset.side = side;
    const ax = Math.min(cw - 24, Math.max(24, (left + right) / 2 - cx));
    card.style.setProperty('--ax', `${ax}px`);
  });
}

export function endTour() {
  if (!state) return;
  const { root } = state;
  state.token++;
  cancelAnimationFrame(state.raf);
  document.removeEventListener('keydown', onKey, true);
  removeEventListener('resize', place);
  window.visualViewport?.removeEventListener('resize', place);
  removeEventListener('scroll', place, true);
  removeEventListener('hashchange', state.onHash);
  document.body.classList.remove('touring');
  // The card is about to be removed; move focus out now so it doesn't fall back to <body>.
  if (root.contains(document.activeElement)) document.getElementById('app')?.focus({ preventScroll: true });
  root.classList.add('leaving');
  setTimeout(() => root.remove(), 250);
  state = null;
}

export const isTouring = () => Boolean(state);
