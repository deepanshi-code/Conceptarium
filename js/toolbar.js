// Small toolbar in the corner of every 3D view: reset the camera, go fullscreen, save a screenshot, copy a share link.
// Keyboard: R resets, F toggles fullscreen (see main.js).
import { stageFor } from './stage.js';
import { shareLink } from './share.js';
import { hasPractice } from './practice/paths.js';

// Line icons in one style (so no colour emoji next to monochrome glyphs). They take the button's text colour.
const icon = (paths) => `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  reset: icon('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
  full: icon('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>'),
  shot: icon('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'),
  share: icon('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>'),
};

export function attachToolbar(viewport, concept) {
  viewport.querySelector('.view-tools')?.remove();
  const stage = stageFor(viewport);
  if (!stage) return;
  stage.saveHome();
  // Screen readers: describe the 3D model; its controls and readouts are in the panel next to it.
  const canvas = viewport.querySelector('canvas');
  canvas?.setAttribute('role', 'img');
  canvas?.setAttribute('aria-label', `3D model: ${concept.title}. ${concept.idea} Use the controls in the panel to change it.`);

  const bar = document.createElement('div');
  bar.className = 'view-tools';
  // Only promise a practice problem in the link on concepts that have one.
  const shareTitle = `Copy a link that opens this concept with the current settings${hasPractice(concept.path) ? ' and practice problem' : ''}`;
  bar.innerHTML = `
    <button type="button" data-tool="reset" title="Put the camera back where it started (R)">${ICONS.reset} <span>Reset view</span></button>
    <button type="button" data-tool="full" title="Fill the screen (F)">${ICONS.full} <span>Full screen</span></button>
    <button type="button" data-tool="shot" title="Download a picture of the model">${ICONS.shot} <span>Save image</span></button>
    <button type="button" data-tool="share" title="${shareTitle}">${ICONS.share} <span>Share</span></button>
  `;
  bar.addEventListener('click', (e) => {
    const tool = e.target.closest('[data-tool]')?.dataset.tool;
    if (tool === 'reset') stage.resetView();
    if (tool === 'full') toggleFullscreen(viewport);
    if (tool === 'shot') saveShot(stage, concept);
    if (tool === 'share') copyLink(viewport, concept);
  });
  viewport.append(bar);
}

// Copy a link to this exact state. Falls back to showing the link if the clipboard is not available.
async function copyLink(viewport, concept) {
  const link = shareLink(viewport.closest('#app') ?? document, concept.path);
  let copied = false;
  try {
    await navigator.clipboard.writeText(link);
    copied = true;
  } catch {
    /* clipboard blocked (e.g. not https): show the link instead */
  }
  viewport.querySelector('.share-toast')?.remove();
  const toast = document.createElement('div');
  toast.className = 'share-toast';
  // Say what the link really holds: a practice problem only when one is in it (?p=…).
  const withProblem = /[?&]p=/.test(link);
  toast.innerHTML = copied ? `Link copied: it opens this concept with these settings${withProblem ? ' and this practice problem' : ''}.` : `Copy this link: <input readonly value="${link.replace(/"/g, '&quot;')}">`;
  viewport.append(toast);
  toast.querySelector('input')?.select();
  setTimeout(() => toast.remove(), copied ? 3500 : 15000);
}

export function toggleFullscreen(viewport) {
  if (document.fullscreenElement) document.exitFullscreen();
  else viewport?.requestFullscreen?.();
}

function saveShot(stage, concept) {
  const a = document.createElement('a');
  a.href = stage.snapshot();
  a.download = `conceptarium-${concept.path.replace(/\//g, '-')}.png`;
  a.click();
}
