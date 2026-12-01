// Quick search: Ctrl+K (or /) opens a box to jump to any concept by typing part of its name, subject or idea.
// It is a modal combobox: focus stays in the box, arrows move the highlighted option (announced through
// aria-activedescendant), and closing without choosing returns focus to whatever opened it.
import { CATALOG, SUBJECTS } from './catalog.js';
import { progressFor } from './progress.js';

let overlay = null;
let opener = null;

export function openPalette() {
  if (overlay) return;
  opener = document.activeElement;
  overlay = document.createElement('div');
  overlay.className = 'palette-overlay';
  overlay.innerHTML = `
    <div class="palette" role="dialog" aria-modal="true" aria-label="Jump to a concept">
      <input type="text" placeholder="Jump to a concept…" aria-label="Search concepts" data-q
        role="combobox" aria-autocomplete="list" aria-controls="pal-list" aria-expanded="true">
      <ul data-list role="listbox" id="pal-list" aria-label="Concepts"></ul>
      <p class="palette-empty" data-empty aria-live="polite" style="margin: 0"></p>
      <p class="palette-foot">↑ ↓ to move · Enter to open · Esc to close</p>
    </div>`;
  document.body.append(overlay);
  const input = overlay.querySelector('[data-q]');
  const list = overlay.querySelector('[data-list]');
  const empty = overlay.querySelector('[data-empty]');
  let matches = [];
  let active = 0;

  const render = () => {
    const q = input.value.trim().toLowerCase();
    matches = CATALOG.filter((c) => !q || `${c.title} ${SUBJECTS[c.subject].name} ${c.idea} ${c.real}`.toLowerCase().includes(q));
    active = Math.min(active, Math.max(0, matches.length - 1));
    list.innerHTML = matches.map((c, i) => {
      const p = progressFor(c.path);
      const badge = p.quiz && p.quiz === p.quizTotal ? '★' : p.visited ? '✓' : '';
      return `<li role="option" id="pal-opt-${i}" aria-selected="${i === active}" data-i="${i}" class="${i === active ? 'active' : ''}" style="--c:${SUBJECTS[c.subject].color}">
        <span class="palette-icon" aria-hidden="true">${c.icon}</span><span class="palette-title">${c.title}</span>
        <small>${SUBJECTS[c.subject].name}</small><span class="palette-badge" aria-hidden="true">${badge}</span></li>`;
    }).join('');
    // The "no match" note lives outside the listbox (it isn't an option) in a live region, so it is announced.
    list.hidden = !matches.length;
    // Always in the page (a live region that appears together with its text is often not read out); it only
    // takes space while it has something to say.
    empty.textContent = matches.length ? '' : 'No concept matches that.';
    empty.style.padding = matches.length ? '0' : '15px 16px';
    input.setAttribute('aria-expanded', String(matches.length > 0));
    if (matches.length) input.setAttribute('aria-activedescendant', `pal-opt-${active}`);
    else input.removeAttribute('aria-activedescendant');
    list.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  };
  // Choosing a concept: no focus restore here, the router places focus on the new page.
  const go = (c) => {
    if (!c) return;
    closePalette({ restore: false });
    location.hash = `#/${c.path}`;
  };

  input.addEventListener('input', () => { active = 0; render(); });
  // On the overlay, not the input: main.js ignores keys while an overlay is open, so the palette handles them all.
  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { active = Math.min(matches.length - 1, active + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { e.preventDefault(); go(matches[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
    else if (e.key === 'Tab') { e.preventDefault(); input.focus(); } // the input is the only stop: keep focus in the modal
  });
  list.addEventListener('click', (e) => go(matches[Number(e.target.closest('[data-i]')?.dataset.i)]));
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) closePalette(); });
  render();
  input.focus();
}

export function closePalette({ restore = true } = {}) {
  if (!overlay) return;
  overlay.remove();
  overlay = null;
  if (restore && opener && opener !== document.body) opener.focus?.();
  opener = null;
}
