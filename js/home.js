// Home page, in four sections:
//  1. Hero: a centred headline over the nebula, above a slowly turning whirlpool of stardust.
//  2. The scroll story: as you scroll, the stardust regroups into one concept after another (js/stardust.js),
//     each with a short caption and a link to its model, then scatters into a field of stars that stays behind
//     the rest of the page.
//  3. The concept sky: constellations of concepts; click a star to open it.
//  4. All concepts: searchable, filterable cards that tilt in 3D.
//  5. Good to know (a short FAQ), a closing call to action and the footer.
import { CATALOG, SUBJECTS } from './catalog.js';
import { buildSky } from './sky.js';
import { buildStardust } from './stardust.js';
import { reduceMotion, scrollBehavior } from './motion.js';
import { progressFor, summary, resetProgress } from './progress.js';
import { COURSES } from './courses.js';
import { hasPractice } from './practice/paths.js';
import { startTour } from './tour.js';
import { openAsk } from './ask.js';
import { REPO_URL } from './share.js';

const TRY = ['sections', 'sorting', 'waves', 'structures/tree'];
// The scroll story: the concept each stardust shape stands for, and which side of the screen the shape takes.
const STORY = [
  // `word` is the giant outlined name behind the shape, in two halves that part to leave the shape room;
  // `gap` is how far each half stands from the shape's centre (in % of the screen height: the shapes scale with it),
  // `size` the letters' height (in % of the screen width) and `scale` the shape's own size. Wide shapes are drawn a
  // little smaller, with smaller letters, so the whole word stays on screen.
  { path: 'orbitals', shape: 'atom', side: -1, word: ['At', 'om'], gap: 27, size: 6.4, scale: 0.8 },
  { path: 'dna', shape: 'dna', side: 1, word: ['D', 'NA'], gap: 15, size: 8.6, scale: 0.8 },
  { path: 'waves', shape: 'waves', side: -1, word: ['Wa', 'ves'], gap: 28, size: 6, scale: 0.68 },
  { path: 'structures/tree', shape: 'tree', side: 1, word: ['Tr', 'ees'], gap: 26, size: 6, scale: 0.7 },
  { path: 'truss', shape: 'truss', side: -1, word: ['Tr', 'uss'], gap: 31, size: 6, scale: 0.68 },
];
// Small line drawings set inside the hero headline.
const ICON_ATOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg>';
const ICON_ORBIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2"/><path d="M5 19 19 5"/></svg>';
const FAQ = [
  ['Is it free?', 'Yes. Every model, practice problem and quiz is free, and there is no sign-up.'],
  ['Does it work offline?', 'Yes, once installed. Use <b>Install app</b> in the top bar; the concepts you have opened stay available without a connection.'],
  ['Where is my progress kept?', 'Only in this browser, on this device. Nothing is sent to a server, so clearing the browser data clears it.'],
  ['How long does one concept take?', 'About five minutes: explore the 3D model, try a practice problem, then answer a two-question check.'],
];
const GLYPHS = '01<>/\\[]{}=+*#·:';

/** Shows an element's text as shifting symbols that settle into the real text, left to right. */
function scramble(el) {
  const text = el.dataset.text ?? (el.dataset.text = el.textContent);
  if (reduceMotion.matches) return;
  const start = performance.now();
  const tick = (now) => {
    const done = Math.min(1, (now - start) / 650);
    const fixed = Math.floor(done * text.length);
    let out = text.slice(0, fixed);
    for (let i = fixed; i < text.length; i++) out += text[i] === ' ' ? ' ' : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    el.textContent = out;
    if (done < 1 && el.isConnected) requestAnimationFrame(tick);
    else el.textContent = text;
  };
  requestAnimationFrame(tick);
}

export function mountHome(root) {
  const tryChips = TRY.map((path) => CATALOG.find((c) => c.path === path)).filter(Boolean);
  const story = STORY.map((s) => ({ ...s, concept: CATALOG.find((c) => c.path === s.path) })).filter((s) => s.concept);
  const two = (n) => String(n).padStart(2, '0');
  root.innerHTML = `
    <div class="stardust" data-stardust aria-hidden="true"></div>
    <div class="voyage">
    <section class="hero">
      <div class="hero-copy">
        <h1 class="blur-in" style="--d:0.1s">See the concepts <span class="h-icon" aria-hidden="true">${ICON_ATOM}</span><br>you were told <span class="h-icon round" aria-hidden="true">${ICON_ORBIT}</span> to imagine.</h1>
        <p class="hero-sub blur-in" style="--d:0.3s">${CATALOG.length} interactive 3D models across ${Object.keys(SUBJECTS).length} subjects.<br>Move them, change the numbers, and watch the theory happen.</p>
        <form class="search-bar blur-in" style="--d:0.45s" data-hero-search>
          <span class="search-icon" aria-hidden="true">⌕</span>
          <input type="search" placeholder="Search a concept: projection, AVL, Fourier…" aria-label="Search concepts" data-hero-input>
          <button class="btn" type="submit">Explore</button>
        </form>
        <div class="try blur-in" style="--d:0.6s">
          <span>Try</span>
          ${tryChips.map((c) => `<a class="try-chip" href="#/${c.path}">${c.title}</a>`).join('')}
        </div>
      </div>
      <nav class="hero-index blur-in" style="--d:0.75s" aria-label="On this page">
        <a href="#sky" data-scroll="#sky">The concept sky</a>
        <a href="#catalog" data-scroll="#catalog">All concepts</a>
        <button type="button" data-hero-tour>Take the tour</button>
        <button type="button" data-hero-ask>Ask a question</button>
      </nav>
      <a class="scroll-cue blur-in" style="--d:0.9s" href="#voyage" data-scroll="#voyage">Scroll <span aria-hidden="true">↓</span></a>
    </section>

    <section class="story" id="voyage" aria-label="A few of the concepts, one per screen">
      <nav class="story-rail" aria-label="Story screens">
        ${story.map((s, i) => `<button type="button" data-rail="${i}" aria-label="${s.concept.title}"><span>${two(i + 1)}</span></button>`).join('')}
      </nav>
      ${story.map((s, i) => {
        const c = s.concept;
        const subject = SUBJECTS[c.subject];
        const inSubject = CATALOG.filter((x) => x.subject === c.subject).length;
        return `
      <article class="story-step ${s.side < 0 ? 'text-right' : 'text-left'}" style="--c:${subject.color}" data-step>
        <span class="story-word" style="--gap:${s.gap}vh; --size:${s.size}vw" aria-hidden="true"><b>${s.word[0]}</b><b>${s.word[1]}</b></span>
        <div class="story-hud" aria-hidden="true">
          <i></i><i></i><i></i><i></i>
          <span class="tl">Fig. ${two(i + 1)}</span>
          <span class="tr">${s.word.join('')} · made of stardust</span>
          <span class="bl"><b></b>${subject.name}</span>
          <span class="br">#/${c.path}</span>
        </div>
        <div class="story-card">
          <p class="story-tag"><span data-scramble>${two(i + 1)} / ${two(story.length)} · ${subject.name}</span></p>
          <h2>${c.title}</h2>
          <p class="story-idea">${c.idea ?? c.blurb}</p>
          ${c.steps?.length ? `<ol class="story-try">${c.steps.slice(0, 2).map((t, k) => `<li><b>${k + 1}</b><span>${t}</span></li>`).join('')}</ol>` : ''}
          <p class="story-meta">${inSubject} ${inSubject === 1 ? 'model' : 'models'} in ${subject.name}${c.real ? ` · Used in: ${c.real}` : ''}</p>
          <div class="story-actions">
            <a class="btn" href="#/${c.path}">Open the 3D model →</a>
            <a class="story-skip" href="#catalog" data-scroll="#catalog">Skip to all concepts ↓</a>
          </div>
        </div>
      </article>`;
      }).join('')}
    </section>
    </div>

    <section class="sky-section" id="sky">
      <div class="section-head ruled reveal">
        <p class="rule-label"><b>01</b>The concept sky</p>
        <h2>Every subject is a <em>constellation.</em></h2>
        <p>${window.matchMedia('(pointer: coarse)').matches ? 'Tap a star to see its name, tap it again to open it.' : 'Hover a star to see its name, click to open it. Drag to look around.'}</p>
      </div>
      <p class="sr-only">The concept sky is a visual map of the same concepts listed below.</p>
      <div class="sky-frame reveal" data-map aria-hidden="true"></div>
    </section>

    <section class="catalog" id="catalog">
      <div class="section-head ruled reveal">
        <p class="rule-label"><b>02</b>All concepts</p>
        <h2>Pick a concept.<br><em>Learn it by moving it.</em></h2>
        <ol class="how-steps">
          <li><b>1</b> Pick a concept below</li>
          <li><b>2</b> <span>Explore</span>: play with the 3D model</li>
          <li><b>3</b> <span>Practice</span> a problem, then take the <span>Quiz</span></li>
        </ol>
      </div>
      <div class="progress-strip reveal" data-progress></div>
      <div class="catalog-tools reveal">
        <input type="search" placeholder="Search concepts…" data-search aria-label="Search concepts">
        <select data-subject aria-label="Filter by subject">
          <option value="">All subjects</option>
          ${Object.entries(SUBJECTS).map(([key, sub]) => `<option value="${key}">${sub.name}</option>`).join('')}
        </select>
        <select data-course aria-label="Filter by course">
          <option value="">All courses</option>
          ${Object.keys(COURSES).map((c) => `<option>${c}</option>`).join('')}
        </select>
        <label class="check practice-only"><input type="checkbox" data-practice> Only with practice problems</label>

      </div>
      <div data-cards></div>
      <p class="empty" data-empty hidden>No concept matches that search yet.</p>
    </section>

    <section class="faq" id="faq">
      <div class="section-head ruled reveal">
        <p class="rule-label"><b>03</b>Good to know</p>
        <h2>Short answers, <em>before you start.</em></h2>
      </div>
      <div class="faq-list reveal">
        ${FAQ.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${q}</summary><p>${a}</p></details>`).join('')}
      </div>
    </section>

    <section class="closing">
      <h2 class="reveal">Stop imagining.<br><em>Start moving it.</em></h2>
      <p class="reveal">Pick any concept and you are inside a 3D model in one click.</p>
      <div class="closing-actions reveal">
        <button class="btn big" type="button" data-surprise>Surprise me →</button>
        <button class="btn big ghost" type="button" data-closing-tour>Take the tour</button>
      </div>
    </section>

    <footer class="home-foot">
      <span>✦ Conceptarium · for B.Tech and BCA students</span>
      <nav aria-label="Footer">
        <a href="#sky" data-scroll="#sky">Concept sky</a>
        <a href="#catalog" data-scroll="#catalog">All concepts</a>
        <a href="${REPO_URL}" target="_blank" rel="noopener">Source on GitHub</a>
      </nav>
    </footer>
  `;

  const $ = (sel) => root.querySelector(sel);
  const state = { query: '', subject: '', course: '', practice: false };

  // --- Cards -------------------------------------------------------------
  // With no search or filter, cards are grouped under a heading per subject; otherwise they form one grid.
  // Under a subject heading the subject tag on each card would only repeat it, so grouped cards leave it out.
  // Card titles are h4: they sit under the page h2 ("Pick a concept") and the subject h3.
  const cardHtml = (c, i, showSubject = true) => {
    const s = SUBJECTS[c.subject];
    const p = progressFor(c.path);
    const badge = p.quiz && p.quiz === p.quizTotal ? '<span class="card-badge gold">★ Mastered</span>' : p.visited ? '<span class="card-badge">✓ Explored</span>' : '';
    return `
        <a class="card" href="#/${c.path}" style="--c:${s.color}">
          <div class="card-top">
            <span class="card-no" aria-hidden="true">Fig. ${two(CATALOG.indexOf(c) + 1)}</span>
            ${showSubject ? `<small>${s.name}</small>` : ''}
            <span class="card-icon" aria-hidden="true">${c.icon}</span>
          </div>
          <h4 class="card-title">${c.title}</h4>
          <p>${c.idea ?? c.blurb}</p>
          <div class="card-foot"><span class="go">Explore →</span>${hasPractice(c.path) ? '<span class="card-badge practice">✎ Practice</span>' : ''}${badge}</div>
        </a>`;
  };
  let listed = false;
  function renderCards() {
    // Only the first listing fades up as it scrolls into view. The answer to a search or a filter shows at once:
    // it may sit above the part of the page on screen, where a fade waiting to be scrolled to would never start.
    const fade = listed ? '' : ' reveal';
    listed = true;
    const q = state.query.trim().toLowerCase();
    const list = CATALOG.filter((c) => (!state.subject || c.subject === state.subject)
      && (!state.course || COURSES[state.course].includes(c.path))
      && (!state.practice || hasPractice(c.path))
      && (!q || `${c.title} ${c.idea} ${c.blurb} ${c.real} ${SUBJECTS[c.subject].name}`.toLowerCase().includes(q)));
    const grouped = !q && !state.subject && !state.course && !state.practice;
    $('[data-cards]').innerHTML = grouped
      ? Object.entries(SUBJECTS).map(([key, s]) => {
        const members = list.filter((c) => c.subject === key);
        return `
          <section class="subject-group${fade}" style="--c:${s.color}">
            <h3 class="subject-head">${s.name} <span>${members.length}</span></h3>
            <div class="cards">${members.map((c, i) => cardHtml(c, i, false)).join('')}</div>
          </section>`;
      }).join('')
      : `<div class="cards${fade}">${list.map(cardHtml).join('')}</div>`;
    $('[data-empty]').hidden = list.length > 0;
    root.querySelectorAll('[data-cards] .reveal').forEach((el) => revealer.observe(el));
  }

  // Sections fade up the first time they scroll into view. The cards come in a subject at a time, not one by one:
  // sixty separate fades running while the catalog scrolls kept the page busy restyling them on every frame.
  // (A whole subject can be taller than a phone's screen, so "in view" means its top edge has come a little way
  // up from the bottom, not that some share of it is showing.)
  const revealer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      revealer.unobserve(entry.target);
    }
  }, { root, threshold: 0, rootMargin: '0px 0px -8% 0px' });
  root.querySelectorAll('.reveal').forEach((el) => revealer.observe(el));
  // Each story caption fades in, and its tag "decodes", when its screen arrives.
  const storyWatch = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      scramble(entry.target.querySelector('[data-scramble]'));
      storyWatch.unobserve(entry.target);
    }
  }, { root, threshold: 0.5 });
  root.querySelectorAll('[data-step]').forEach((el) => storyWatch.observe(el));
  // The rail at the side marks the screen you are on; its marks jump to a screen.
  const stepEls = [...root.querySelectorAll('[data-step]')];
  const railBtns = [...root.querySelectorAll('[data-rail]')];
  const railWatch = new IntersectionObserver((entries) => {
    for (const entry of entries) railBtns[stepEls.indexOf(entry.target)]?.classList.toggle('on', entry.isIntersecting);
  }, { root, threshold: 0.55 });
  stepEls.forEach((el) => railWatch.observe(el));
  railBtns.forEach((btn, i) => btn.addEventListener('click', () => stepEls[i].scrollIntoView({ behavior: scrollBehavior() })));

  $('[data-course]').addEventListener('change', (e) => { state.course = e.target.value; renderCards(); });
  $('[data-practice]').addEventListener('change', (e) => { state.practice = e.target.checked; renderCards(); });
  $('[data-search]').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderCards();
  });
  $('[data-subject]').addEventListener('change', (e) => { state.subject = e.target.value; renderCards(); });

  // The hero search filters the catalog and scrolls down to it.
  $('[data-hero-search]').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('[data-hero-input]').value;
    $('[data-search]').value = q;
    state.query = q;
    renderCards();
    $('#catalog').scrollIntoView({ behavior: scrollBehavior() });
  });
  $('[data-hero-tour]').addEventListener('click', () => startTour());
  $('[data-closing-tour]').addEventListener('click', () => startTour());
  $('[data-surprise]').addEventListener('click', () => { location.hash = `#/${CATALOG[Math.floor(Math.random() * CATALOG.length)].path}`; });
  $('[data-hero-ask]').addEventListener('click', () => openAsk());
  root.querySelectorAll('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    $(a.dataset.scroll).scrollIntoView({ behavior: scrollBehavior() });
  }));

  // One gesture, one screen. Through the hero and the story a turn of the mouse wheel (or a trackpad flick) moves
  // exactly one screen instead of scrolling freely; touch swipes get the same from CSS scroll snapping. Past the
  // story (the sky and the catalog) the page scrolls normally.
  const pages = () => {
    const top = root.getBoundingClientRect().top;
    const at = (el) => Math.round(el.getBoundingClientRect().top - top + root.scrollTop);
    // The sky section stops below the top bar (#app's scroll-padding); the full-screen steps stop at the very top.
    const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    return [0, ...[...root.querySelectorAll('[data-step]')].map(at), Math.round(at($('#sky')) - pad)];
  };
  let pagedAt = 0;
  let lastWheel = 0;
  const onWheel = (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; // pinch-zoom or a sideways scroll
    const stops = pages();
    const end = stops[stops.length - 1];
    const y = root.scrollTop;
    const down = e.deltaY > 0;
    if (y > end + 4 || (y >= end - 4 && down)) return; // in the free-scrolling part of the page
    e.preventDefault();
    const now = performance.now();
    // One flick sends a long tail of wheel events: they all belong to the page turn already under way.
    const sameGesture = now - lastWheel < 160 && now - pagedAt < 1600;
    lastWheel = now;
    if (sameGesture || now - pagedAt < 900) return;
    const target = down ? stops.find((s) => s > y + 8) : [...stops].reverse().find((s) => s < y - 8);
    if (target === undefined) return;
    pagedAt = now;
    root.scrollTo({ top: target, behavior: scrollBehavior() });
  };
  root.addEventListener('wheel', onWheel, { passive: false });

  // Touch: a swipe through the story always comes to rest on a whole screen, never between two (where the dust
  // is still a shapeless cloud and the caption is cut in half). CSS snapping only catches swipes that happen to
  // stop near a screen, so on touch screens it is switched off (style.css) and this does the job: once the finger
  // is up and the page has stopped, glide to the next screen in the direction of travel.
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  let touching = false;
  let swiped = false; // only a finger's own scroll is settled: links, the rail and the guided tour scroll where they mean to
  let swipeFrom = 0;
  let settleTimer = 0;
  const settle = () => {
    if (touching || !swiped) return;
    swiped = false;
    if (document.body.classList.contains('touring')) return;
    const stops = pages();
    const y = root.scrollTop;
    if (y >= stops[stops.length - 1] - 2) return; // the free-scrolling part of the page
    const slack = root.clientHeight * 0.1;
    const moved = y - swipeFrom;
    const nearest = stops.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
    const target = Math.abs(moved) < slack ? nearest
      : moved > 0 ? stops.find((s) => s > y - slack) ?? nearest
      : [...stops].reverse().find((s) => s < y + slack) ?? nearest;
    swipeFrom = target;
    if (Math.abs(target - y) > 2) root.scrollTo({ top: target, behavior: scrollBehavior() });
  };
  const settleSoon = () => { clearTimeout(settleTimer); settleTimer = setTimeout(settle, 140); };
  const onTouchStart = () => { touching = true; swiped = true; clearTimeout(settleTimer); swipeFrom = root.scrollTop; };
  const onTouchEnd = (e) => { touching = e.touches.length > 0; settleSoon(); };
  if (coarse) {
    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchend', onTouchEnd, { passive: true });
    root.addEventListener('touchcancel', onTouchEnd, { passive: true });
    root.addEventListener('scroll', settleSoon, { passive: true });
  }

  // The floating top bar docks to the top edge as a solid strip once the hero has scrolled away, so cards
  // never show through it. #app is the scroll container here, not the window.
  const hero = $('.hero');
  const onScroll = () => document.body.classList.toggle('scrolled', root.scrollTop > hero.offsetHeight - 80);
  root.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  // Section jumps (scrollIntoView) stop below the bar, whatever height it wraps to on this screen.
  const bar = document.querySelector('.topbar');
  const barSize = new ResizeObserver(() => root.style.setProperty('--home-bar-h', `${bar.offsetHeight + 14}px`));
  if (bar) barSize.observe(bar);

  // 3D tilt: each card leans gently towards the pointer, and a soft glow in the subject colour follows the cursor. One delegated listener covers cards re-rendered by search.
  const MAX_TILT = 4; // degrees
  const cards = $('[data-cards]');
  cards.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.card');
    if (!card || e.pointerType === 'touch') return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    card.style.transform = `perspective(900px) rotateY(${(px - 0.5) * 2 * MAX_TILT}deg) rotateX(${(0.5 - py) * 2 * MAX_TILT}deg) translateY(-2px)`;
    card.style.setProperty('--mx', `${px * 100}%`);
    card.style.setProperty('--my', `${py * 100}%`);
  });
  cards.addEventListener('pointerout', (e) => {
    const card = e.target.closest('.card');
    if (card && !card.contains(e.relatedTarget)) card.style.transform = '';
  });

  // Progress across all concepts (stored in this browser only).
  function renderProgress() {
    const { visited, mastered, solved } = summary(CATALOG.map((c) => c.path));
    const pct = Math.round((visited / CATALOG.length) * 100);
    $('[data-progress]').innerHTML = visited
      ? `<div class="progress-text"><b>${visited}</b> of ${CATALOG.length} explored · <b>${mastered}</b> mastered · <b>${solved}</b> problems solved <button class="link-btn" data-reset-progress>reset</button></div>
         <div class="progress-bar"><span style="width:${pct}%"></span></div>`
      : '<div class="progress-text">New here? Start anywhere. Each concept takes about 5 minutes, and ends with a 2-question check. Tip: press <kbd>Ctrl K</kbd> to jump to any concept.</div>';
  }
  $('[data-progress]').addEventListener('click', (e) => {
    if (!e.target.closest('[data-reset-progress]')) return;
    resetProgress();
    renderProgress();
    renderCards();
  });

  renderProgress();
  renderCards();

  // The 3D concept sky compiles its shaders when built, which briefly freezes the page. Under the welcome intro
  // that would make "hello" stutter, so it is built once the intro closes. (The hero itself sits on the generated
  // nebula backdrop, js/nebula.js, which needs no 3D scene.)
  let map = null;
  let dust = null;
  let gone = false;
  const build = () => {
    if (gone || map) return;
    // Each stardust shape is fully formed when its caption is in the middle of the screen (the galaxy: at the top).
    const steps = [...root.querySelectorAll('[data-step]')];
    const top = () => root.getBoundingClientRect().top;
    dust = buildStardust($('[data-stardust]'), {
      scrollEl: root,
      scenes: [{ shape: 'vortex', color: '#f0a9c2', side: 0, scale: 1.25, lift: -0.35, liftNarrow: -0.9, spin: true, tilt: 1.02 }, ...story.map((s) => ({ shape: s.shape, color: SUBJECTS[s.concept.subject].color, side: s.side, scale: s.scale }))],
      stops: () => [0, ...steps.map((el) => {
        const r = el.getBoundingClientRect();
        return Math.max(1, r.top - top() + root.scrollTop + (r.height - root.clientHeight) / 2);
      })],
    });
    map = buildSky($('[data-map]'), { mode: 'map' });
  };
  if (document.body.classList.contains('welcome-open')) window.addEventListener('welcome-closed', build, { once: true });
  else build();
  return () => {
    gone = true;
    window.removeEventListener('welcome-closed', build);
    revealer.disconnect();
    storyWatch.disconnect();
    railWatch.disconnect();
    dust?.dispose();
    root.removeEventListener('scroll', onScroll);
    root.removeEventListener('wheel', onWheel);
    clearTimeout(settleTimer);
    root.removeEventListener('touchstart', onTouchStart);
    root.removeEventListener('touchend', onTouchEnd);
    root.removeEventListener('touchcancel', onTouchEnd);
    root.removeEventListener('scroll', settleSoon);
    barSize.disconnect();
    root.style.removeProperty('--home-bar-h');
    document.body.classList.remove('scrolled');
    map?.dispose();
  };
}
