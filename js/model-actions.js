// Drives a view's own controls, so the 3D model and its readouts update exactly as if the student had set them.
// Used by practice problems ("Load into the model") and by Predict, then check.
//   ['click', selector]          press a button
//   ['radio', selector]          choose a radio option
//   ['check', selector, bool]    tick or untick a checkbox
//   ['select', selector, value]  choose a <select> option
//   ['set', selector, number]    move a slider (fires "input")
//   ['change', selector, value]  set a text field (fires "change")
import { reduceMotion } from './motion.js';

// Is value on the slider's step grid (min + k·step)?
function onStep(el, value) {
  const step = Number(el.getAttribute('step'));
  if (!step || el.getAttribute('step') === 'any') return true;
  const k = (Number(value) - Number(el.min || 0)) / step;
  return Math.abs(k - Math.round(k)) < 1e-6;
}

function fire(el, type) {
  el.dispatchEvent(new Event(type, { bubbles: true }));
}

/** Apply actions instantly. */
export function applyActions(root, actions) {
  for (const [kind, sel, value] of actions) {
    const el = root.querySelector(sel);
    if (!el) continue;
    if (kind === 'click') el.click();
    else if (kind === 'radio') { el.checked = true; fire(el, 'change'); }
    else if (kind === 'check') { el.checked = value; fire(el, 'change'); }
    else if (kind === 'select') { el.value = value; fire(el, 'change'); }
    else {
      // Exact values even between the slider's steps, but only when needed: a slider that counts whole things
      // (turns, teeth) keeps its step, so dragging it afterwards still gives whole numbers.
      if (el.type === 'range' && !onStep(el, value)) el.step = 'any';
      el.value = value;
      fire(el, kind === 'change' ? 'change' : 'input');
    }
  }
}

/**
 * Apply actions so the student can watch them, in the order given: sliders glide to their new value (eased, `ms`
 * long; neighbouring slider moves glide together), everything else happens at once. Instant when the device asks
 * for less motion. Resolves when finished.
 */
export async function animateActions(root, actions, ms = 1400) {
  const isSlide = (a) => {
    const el = root.querySelector(a[1]);
    return a[0] === 'set' && el?.type === 'range' && !reduceMotion.matches;
  };
  for (let i = 0; i < actions.length;) {
    if (!isSlide(actions[i])) { applyActions(root, [actions[i]]); i += 1; continue; }
    const group = [];
    while (i < actions.length && isSlide(actions[i])) {
      const el = root.querySelector(actions[i][1]);
      group.push({ sel: actions[i][1], el, from: Number(el.value), to: actions[i][2] });
      i += 1;
    }
    await glide(root, group, ms);
  }
}

function glide(root, slides, ms) {
  // In-between values snap to each slider's own step (a turns slider moves 2 → 3 → 4, never 2.5).
  for (const s of slides) if (!onStep(s.el, s.to)) s.el.step = 'any';
  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2; // ease in-out
      for (const s of slides) {
        // Some views rebuild their sliders when one changes (e.g. the gear list): find this one again.
        if (!s.el.isConnected) {
          s.el = root.querySelector(s.sel);
          if (!s.el) continue;
          if (!onStep(s.el, s.to)) s.el.step = 'any';
        }
        s.el.value = s.from + (s.to - s.from) * e;
        fire(s.el, 'input');
      }
      if (k < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}
