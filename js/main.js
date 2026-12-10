// Hash router. Routes look like #/drawing or #/structures/heap (optionally ?settings, see share.js); each view
// mounts into #app and returns a cleanup. A view's code is only downloaded when it is first opened.
import { mountHome } from './home.js';
import { renderHowTo } from './coach.js';
import { renderPredict } from './predict.js';
import { attachToolbar, toggleFullscreen } from './toolbar.js';
import { renderQuiz } from './quiz.js';
import { coursesFor } from './courses.js';
import { markVisited } from './progress.js';
import { openPalette, closePalette } from './palette.js';
import { openAsk, closeAsk } from './ask.js';
import { hasPractice } from './practice/paths.js';

// A failed download must not be cached: forget it so the next concept page (or Retry) tries again.
let practiceModule = null;
const loadPractice = () => (practiceModule ??= import('./practice.js').catch((e) => { practiceModule = null; throw e; }));
import { showWelcome, autoWelcome } from './welcome.js';
import { stageFor } from './stage.js';
import { scrollBehavior } from './motion.js';
import { startNebula } from './nebula.js';
import { CATALOG, SUBJECTS, findByPath } from './catalog.js';
import { parseHash, applyState, shareLink, reportLink, REPO_URL } from './share.js';

// Routes are file names in js/views/; each file exports one mountXxx(root, arg) function.
const ROUTES = new Set([
  'eigen',
  'transforms',
  'descent',
  'structures',
  'drawing',
  'development',
  'beam',
  'fourier',
  'sections',
  'sorting',
  'scheduling',
  'efield',
  'waves',
  'projectile',
  'logic',
  'sequential',
  'hanoi',
  'stackqueue',
  'network',
  'search',
  'shm',
  'perceptron',
  'paging',
  'orbitals',
  'vsepr',
  'crystal',
  'gears',
  'engine',
  'dna',
  'cell',
  'heart',
  'mitosis',
  'replication',
  'neuron',
  'periodic',
  'bonding',
  'gaslaws',
  'galvanic',
  'photosynthesis',
  'breathing',
  'meiosis',
  'enzymes',
  'rates',
  'acidbase',
  'circuits',
  'induction',
  'threephase',
  'truss',
  'fluid',
  'stressstrain',
  'pid',
  'sampling',
  'diode',
]);

async function loadView(route) {
  const mod = await import(`./views/${route}.js`);
  return Object.values(mod).find((v) => typeof v === 'function' && v.name.startsWith('mount'));
}

const webglSupported = (() => {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
})();

const app = document.getElementById('app');
let unmount = null;

const currentPath = () => parseHash().path;
let renderId = 0;

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function render() {
  const id = ++renderId;
  const { path, params } = parseHash();
  const parts = path.split('/').filter(Boolean);
  const route = parts[0];
  // Tidy the address of a known route (#/beam/, #/beam/xyz, #/structures/heap/, #/structures) to the concept's own
  // path, so breadcrumbs, tabs and the toolbar find it. replaceState does not fire another hashchange.
  let canonical = route === 'structures' ? parts.slice(0, 2).join('/') : (route ?? '');
  if (route === 'structures' && !findByPath(canonical)) canonical = 'structures/list';
  if (ROUTES.has(route) && canonical !== path) {
    history.replaceState(null, '', `#/${canonical}${params.toString() ? `?${params}` : ''}`);
  }
  const arg = canonical.split('/')[1];
  // #/hello replays the welcome intro over the home page.
  if (route === 'hello') {
    history.replaceState(null, '', '#/');
    showWelcome();
  }
  // A #/ route we don't know (a mistyped or old link). In-page anchors such as #sky are not routes.
  const unknown = Boolean(route) && route !== 'hello' && !ROUTES.has(route) && location.hash.startsWith('#/');
  unmount?.();
  unmount = null;
  const isView = ROUTES.has(route);
  app.className = isView ? 'view' : 'home-view';
  app.replaceChildren();
  window.scrollTo(0, 0);
  if (!isView) {
    unmount = mountHome(app);
    refreshChrome();
    if (unknown) showNotFound(path);
    return;
  }
  if (!webglSupported) {
    showProblem('webgl');
    return;
  }
  app.innerHTML = '<div class="view-loading" role="status"><span class="spinner"></span>Loading…</div>';
  // Point the header and Prev/Next at the new concept now, so repeated ← → presses during the download keep moving on.
  updateHeader(findByPath(currentPath()));
  let mount;
  try {
    mount = await loadView(route);
  } catch (err) {
    if (id === renderId) showProblem('load', err);
    return;
  }
  if (id !== renderId) return; // the user moved on while this view was downloading
  app.replaceChildren();
  try {
    unmount = mount(app, arg);
  } catch (err) {
    showProblem('crash', err);
    return;
  }
  promoteTitle(app.querySelector('.panel'));
  refreshChrome(params);
  if ([...params.keys()].some((k) => k !== 'p')) applyState(app, params);
  // A shared practice problem opens on the Practice tab.
  const panel = app.querySelector('.panel');
  if (params.has('p') && panel?.querySelector(':scope > .pane[data-pane="practice"]')) showPane(panel, 'practice');
}

// A friendly card instead of a blank page when a view can't be shown.
function showProblem(kind, err) {
  const concept = findByPath(currentPath());
  app.className = 'home-view';
  const text = {
    webgl: ['Your browser can\'t show 3D here', 'This page needs WebGL. Try turning on <b>hardware acceleration</b> in your browser settings, updating your browser, or opening it in Chrome, Edge or Firefox.'],
    load: navigator.onLine
      ? ['This concept didn\'t load', 'Check your internet connection and reload the page. If it keeps happening, please report it.']
      : ['You\'re offline', 'This concept hasn\'t been opened on this device yet, so it isn\'t saved. Concepts you have opened before still work: go back to all concepts and pick one marked ✓.'],
    crash: ['Something went wrong in this concept', 'It\'s a bug on our side, not yours. Please report it so it can be fixed.'],
  }[kind];
  const detail = err ? `\n**Error:** \`${String(err.message ?? err).slice(0, 300)}\`` : '';
  app.innerHTML = `<div class="problem-card"><h2>${text[0]}</h2><p>${text[1]}</p>
    <div class="btn-row"><a class="btn" href="#/">← All concepts</a>${concept ? `<a class="btn secondary" target="_blank" rel="noopener" href="${reportLink(concept, location.href, detail)}">Report it</a>` : ''}</div></div>`;
  refreshChrome();
}

// A mistyped or outdated #/ link: say so above the home page instead of silently showing it.
function showNotFound(path) {
  let shown = path;
  try { shown = decodeURIComponent(path); } catch { /* malformed %-escape: show it as typed */ }
  const body = `This link didn't open anything: ${location.href}\n\nWhere I found it:\n`;
  const issue = `${REPO_URL}/issues/new?title=${encodeURIComponent(`[Broken link] #/${path.slice(0, 80)}`)}&body=${encodeURIComponent(body)}`;
  const card = document.createElement('div');
  card.className = 'problem-card';
  card.setAttribute('role', 'alert');
  card.innerHTML = `<h2>We couldn't find "${escapeHtml(shown)}"</h2><p>The link may be mistyped or out of date. Pick a concept below or use Ask.</p>
    <div class="btn-row"><a class="btn" href="#/">← All concepts</a><a class="btn secondary" target="_blank" rel="noopener" href="${issue}">Report the link</a></div>`;
  app.prepend(card);
  document.title = 'Not found · Conceptarium';
}

// Errors after a view is running (e.g. inside its animation), and failed promises, get a small dismissable note
// with a report link: about the open concept when there is one, otherwise a general issue with this page's address.
function showErrorToast(message) {
  if (document.querySelector('.error-toast')) return; // one at a time, never a stack
  const concept = findByPath(currentPath());
  const detail = `\n**Error:** \`${String(message).slice(0, 300)}\``;
  const href = concept
    ? reportLink(concept, location.href, detail)
    : `${REPO_URL}/issues/new?title=${encodeURIComponent('[Bug] Something went wrong')}&body=${encodeURIComponent(`**Page:** ${location.href}${detail}`)}`;
  const toast = document.createElement('div');
  toast.className = 'error-toast';
  toast.setAttribute('role', 'alert');
  toast.innerHTML = `Something went wrong. <a target="_blank" rel="noopener" href="${href}">Report it</a> <button aria-label="Dismiss">×</button>`;
  toast.querySelector('button').addEventListener('click', () => toast.remove());
  document.body.append(toast);
}
window.addEventListener('error', (e) => showErrorToast(e.message));
window.addEventListener('unhandledrejection', (e) => showErrorToast(e.reason?.message ?? String(e.reason)));

// Breadcrumbs, prev/next and the concept panel's tabs all follow the current concept.
function refreshChrome(params = new URLSearchParams()) {
  const concept = findByPath(currentPath()) ?? findByPath(currentPath().split('/')[0]);
  updateHeader(concept);
  if (concept) updatePanel(concept, params);
}

// The header: breadcrumbs, the page title and the Prev/Next links.
function updateHeader(concept) {
  const crumbs = document.querySelector('[data-crumbs]');
  const prev = document.querySelector('[data-prev]');
  const next = document.querySelector('[data-next]');
  document.body.classList.toggle('in-concept', Boolean(concept));
  if (!concept) {
    crumbs.innerHTML = '';
    document.title = 'Conceptarium';
    return;
  }
  const subject = SUBJECTS[concept.subject];
  crumbs.innerHTML = `<span class="crumb-subject" style="--c:${subject.color}">${subject.name}</span><span class="crumb-sep">›</span><span>${concept.title}</span>`;
  document.title = `${concept.title} · Conceptarium`;
  const i = CATALOG.indexOf(concept);
  const before = CATALOG[(i - 1 + CATALOG.length) % CATALOG.length];
  const after = CATALOG[(i + 1) % CATALOG.length];
  prev.href = `#/${before.path}`;
  prev.title = `Previous: ${before.title}`;
  next.href = `#/${after.path}`;
  next.innerHTML = `Next: ${after.title} →`;
  // The label is cut off on narrow screens: the tooltip and the accessible name carry the whole title.
  next.title = `Next: ${after.title}`;
  next.setAttribute('aria-label', `Next concept: ${after.title}`);
}

// The 3D view's toolbar and the concept panel (idea, tabs, practice, quiz, report), once the view has mounted.
function updatePanel(concept, params) {
  const viewport = app.querySelector('.viewport');
  if (viewport) attachToolbar(viewport, concept);
  const panel = app.querySelector('.panel');
  simplifyPanel(panel, concept);
  if (panel) {
    renderQuiz(panel, concept);
    renderReport(panel, concept);
    layoutPanel(panel, concept);
    // The practice problem code (all generators and their solvers) only downloads on concept pages that use it;
    // the Practice tab appears as soon as it arrives.
    if (hasPractice(concept.path)) {
      const seed = Number(params.get('p'));
      loadPractice().then(({ renderPractice }) => {
        if (findByPath(currentPath()) !== concept || !panel.isConnected) return; // moved on meanwhile
        renderPractice(panel, concept, app, Number.isInteger(seed) && seed > 0 ? seed : undefined);
        layoutPanel(panel, concept);
        if (params.has('p')) showPane(panel, 'practice');
      }, () => {
        // The download failed (usually a dropped connection). Keep the Practice tab, with a way to try again.
        // (A bug inside renderPractice is not caught here: it still reaches the error note.)
        if (findByPath(currentPath()) !== concept || !panel.isConnected) return;
        panel.querySelector('.practice')?.remove();
        const section = document.createElement('section');
        section.className = 'practice';
        section.innerHTML = '<div class="notice" role="status">Practice problems couldn\'t load. Check your connection. <button type="button" class="btn secondary" data-retry>Retry</button></div>';
        section.querySelector('[data-retry]').addEventListener('click', () => refreshChrome(params));
        panel.append(section);
        layoutPanel(panel, concept);
      });
    }
  }
  markVisited(concept.path);
}

// The concept panel in three numbered tabs, so only one job shows at a time:
//   1 Explore (how-to steps, the model's controls and results) · 2 Practice (a numerical problem) · 3 Quiz.
// The title and the one-line idea stay above the tabs. Runs again on data-structure tab changes: idempotent.
const PANES = [['explore', 'Explore'], ['practice', 'Practice'], ['quiz', 'Quiz']];

// The concept's name is the page's main heading: views write it as the panel's first <h2>, and this makes it an
// <h1> (keeping its attributes, e.g. data-title, which structures.js updates on tab changes). Idempotent.
function promoteTitle(panel) {
  const h2 = panel?.querySelector(':scope > h2');
  if (!h2 || panel.querySelector(':scope > .panel-title')) return;
  const h1 = document.createElement('h1');
  for (const { name, value } of h2.attributes) h1.setAttribute(name, value);
  h1.classList.add('panel-title');
  h1.innerHTML = h2.innerHTML;
  h2.replaceWith(h1);
}
const panelTitle = (panel) => panel.querySelector(':scope > .panel-title, :scope > h2');

function layoutPanel(panel, concept) {
  let explore = panel.querySelector(':scope > .pane[data-pane="explore"]');
  if (!explore) {
    const header = new Set([panelTitle(panel), panel.querySelector(':scope > .big-idea'), panel.querySelector(':scope > details.more')]);
    explore = document.createElement('div');
    explore.className = 'pane';
    explore.dataset.pane = 'explore';
    explore.id = 'pane-explore';
    explore.setAttribute('role', 'tabpanel');
    explore.setAttribute('aria-labelledby', 'tab-explore');
    for (const el of [...panel.children]) {
      if (!header.has(el) && !el.matches('.practice, .quiz, .report')) explore.append(el);
    }
    const tabs = document.createElement('nav');
    tabs.className = 'panel-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Concept sections');
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-show]');
      if (b) showPane(panel, b.dataset.show);
    });
    // The ARIA tab pattern: ← → move between tabs (wrapping), Home/End jump to the ends. Stopping the event keeps
    // the global ← → (previous/next concept) shortcut from firing while a tab has focus.
    tabs.addEventListener('keydown', (e) => {
      const buttons = [...tabs.querySelectorAll('[role=tab]')];
      const i = buttons.indexOf(e.target.closest('[role=tab]'));
      if (i < 0) return;
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      const b = buttons[(to + buttons.length) % buttons.length];
      showPane(panel, b.dataset.show);
      b.focus();
    });
    const last = [...header].filter(Boolean).at(-1);
    if (last) last.after(tabs, explore);
    else panel.prepend(tabs, explore);
  }
  // Practice and quiz are re-rendered on every refresh; put each into its own pane.
  for (const [name] of PANES.slice(1)) {
    const section = panel.querySelector(`.${name}`);
    let pane = panel.querySelector(`:scope > .pane[data-pane="${name}"]`);
    if (!section) { pane?.remove(); continue; }
    if (!pane) {
      pane = document.createElement('div');
      pane.className = 'pane';
      pane.dataset.pane = name;
      pane.id = `pane-${name}`;
      pane.setAttribute('role', 'tabpanel');
      pane.setAttribute('aria-labelledby', `tab-${name}`);
      const report = panel.querySelector(':scope > .report');
      if (report) report.before(pane);
      else panel.append(pane);
    }
    pane.replaceChildren(section);
  }
  renderHowTo(explore, concept);
  renderPredict(explore, concept, app); // "Predict, then check" goes above the how-to steps
  const tabs = panel.querySelector('.panel-tabs');
  const available = PANES.filter(([name]) => panel.querySelector(`:scope > .pane[data-pane="${name}"]`));
  tabs.innerHTML = available.map(([name, label], i) => `<button type="button" role="tab" id="tab-${name}" aria-controls="pane-${name}" data-show="${name}"><b>${i + 1}</b> ${label}</button>`).join('');
  showPane(panel, available.some(([n]) => n === panel.dataset.pane) ? panel.dataset.pane : 'explore');
}

function showPane(panel, name) {
  panel.dataset.pane = name;
  for (const pane of panel.querySelectorAll(':scope > .pane')) pane.hidden = pane.dataset.pane !== name;
  for (const b of panel.querySelectorAll('.panel-tabs [data-show]')) {
    const selected = b.dataset.show === name;
    b.setAttribute('aria-selected', String(selected));
    b.tabIndex = selected ? 0 : -1; // one tab stop for the tab list; arrows move within it
  }
  const tabs = panel.querySelector('.panel-tabs');
  if (tabs && panel.scrollTop > tabs.offsetTop) panel.scrollTop = tabs.offsetTop - 8;
}

// "?" opens the how-to steps (Explore tab).
function showHowTo() {
  const panel = app.querySelector('.panel');
  if (!panel) return;
  showPane(panel, 'explore');
  const box = panel.querySelector('.howto');
  if (box) {
    box.open = true;
    box.scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });
  }
}

// "Report a mistake" at the bottom of every concept: opens a pre-filled GitHub issue with a link to this exact state.
function renderReport(panel, concept) {
  panel.querySelector('.report')?.remove();
  const p = document.createElement('p');
  p.className = 'report';
  p.innerHTML = '<a target="_blank" rel="noopener" href="#">⚑ Spotted a mistake? Report it</a>';
  p.querySelector('a').addEventListener('click', (e) => { e.currentTarget.href = reportLink(concept, shareLink(app, concept.path)); });
  panel.append(p);
}

// Keep the side panel light: the one-line idea and a real-world use come first, and the longer
// explanation is folded under "Explain more". Runs again on data-structure tab changes, so it is idempotent.
function simplifyPanel(panel, concept) {
  if (!panel || !concept.idea) return;
  let idea = panel.querySelector('.big-idea');
  if (!idea) {
    idea = document.createElement('div');
    idea.className = 'big-idea';
    const lede = panel.querySelector('.lede');
    if (lede) {
      lede.before(idea);
      const more = document.createElement('details');
      more.className = 'more';
      more.innerHTML = '<summary>Explain more</summary>';
      lede.replaceWith(more);
      more.append(lede);
    } else {
      panelTitle(panel)?.after(idea);
    }
  }
  const courses = coursesFor(concept.path);
  idea.innerHTML = `<p>${concept.idea}</p><small><span aria-hidden="true">🌍</span> Used in: ${concept.real}</small>`
    + (courses.length ? `<small class="course-line"><span aria-hidden="true">📘</span> Course: ${courses.join(', ')}</small>` : '');
}

// Long hints are clamped to two lines in CSS; a click shows the rest.

// Keyboard shortcuts. Ctrl/⌘ + K or / opens quick search anywhere; the rest only apply inside a concept and
// never while typing in a field (arrow keys still move sliders when a slider has focus).
window.addEventListener('keydown', (e) => {
  if (document.querySelector('.palette-overlay, .welcome, .gt')) return; // search, Ask, the intro or the tour handles its own keys
  const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
  if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
    e.preventDefault();
    openPalette();
    return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || !document.body.classList.contains('in-concept')) return;
  // Widgets that use the arrow keys themselves (tab lists, option groups, sliders) keep them. Ordinary buttons and
  // links don't, so ← → still work after clicking a control.
  const arrowWidget = e.target.closest?.('[role=tablist], [role=radiogroup], [role=listbox], [role=menu], [role=slider]');
  if (arrowWidget && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) return;
  const viewport = app.querySelector('.viewport');
  if (e.key === 'ArrowRight') document.querySelector('[data-next]').click();
  else if (e.key === 'ArrowLeft') document.querySelector('[data-prev]').click();
  // R and F need a 3D view (not the "didn't load" card); without one the keys do nothing.
  else if (viewport && (e.key === 'r' || e.key === 'R')) stageFor(viewport)?.resetView();
  else if (viewport && (e.key === 'f' || e.key === 'F')) toggleFullscreen(viewport);
  else if (e.key === '?') showHowTo();
  else return;
  e.preventDefault();
});
document.querySelector('[data-search-open]')?.addEventListener('click', openPalette);
document.querySelector('[data-ask-open]')?.addEventListener('click', openAsk);

// Back/Forward (or any route change) closes Ask and quick search, so they don't sit over the new page.
// No focus restore: the page underneath is being replaced.
window.addEventListener('hashchange', () => { closeAsk({ restore: false }); closePalette({ restore: false }); });
startNebula(); // usually already started by boot.js; safe to call twice
window.addEventListener('hashchange', render);
window.addEventListener('concept-change', () => refreshChrome());
// Opening the site on the home page plays the welcome intro (not when arriving through a link to a concept,
// and not when moving back to the home page inside the site).
if (!currentPath()) autoWelcome(); // usually already started by boot.js
render();

// --- Install as an app, and offline use ---------------------------------------------------------------------
// sw.js saves the site as you use it, so concepts you have opened work without internet. (Service workers only
// run on https or localhost.)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* offline features off */ }));
}
// Browsers that can install the site fire beforeinstallprompt: show our own "Install app" button for it.
let installPrompt = null;
const installBtn = document.querySelector('[data-install]');
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installBtn.hidden = true;
});
window.addEventListener('appinstalled', () => { installBtn.hidden = true; });
// A short note when the connection drops or comes back.
function connectionNote(text) {
  document.querySelector('.net-toast')?.remove();
  const note = document.createElement('div');
  note.className = 'net-toast';
  note.setAttribute('role', 'status');
  note.textContent = text;
  document.body.append(note);
  setTimeout(() => note.remove(), 5000);
}
window.addEventListener('offline', () => connectionNote('You\'re offline. Concepts you have opened before still work.'));
window.addEventListener('online', () => connectionNote('Back online.'));
