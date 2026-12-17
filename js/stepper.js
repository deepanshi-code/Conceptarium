// Shared "◀ Back · Next ▶ · ↺ Replay" controls for every model that plays something step by step.
// A model renders stepperRow() into its panel, then calls bindStepper() with what each button means for it.
// The buttons and the "Step 3 of 9" counter refresh themselves every frame from status(), so a model only has
// to say where it is, not remember to update the row after each change.

/** Markup for the row. `label` names the steps for screen readers, e.g. "phase" or "move". */
export function stepperRow({ label = 'step' } = {}) {
  return `
    <div class="btn-row player-row" data-stepper>
      <button class="btn small secondary" data-stepper-back aria-label="Previous ${label}">◀ Back</button>
      <button class="btn small secondary" data-stepper-next aria-label="Next ${label}">Next ▶</button>
      <button class="btn small secondary" data-stepper-replay aria-label="Replay from the start">↺ Replay</button>
      <span class="step-count" data-stepper-count aria-live="polite"></span>
    </div>`;
}

/**
 * Wire a row made by stepperRow().
 * @param {Element} root   an element containing the row
 * @param {object} opts
 *   back(), next(), replay(): what the buttons do
 *   status(): { index, total, canBack?, canNext?, text? } — index is 0-based, or −1 before the first step.
 *     canBack defaults to index > 0 (or ≥ 0 when allowStart), canNext to index < total − 1.
 *   stage: a stage from createStage, to refresh every frame (otherwise call refresh() yourself)
 *   allowStart: Back from the first step returns to the starting state (index −1)
 */
export function bindStepper(root, { back, next, replay, status, stage, allowStart = false }) {
  const row = root.querySelector('[data-stepper]');
  const btn = {
    back: row.querySelector('[data-stepper-back]'),
    next: row.querySelector('[data-stepper-next]'),
    replay: row.querySelector('[data-stepper-replay]'),
  };
  const count = row.querySelector('[data-stepper-count]');
  let last = '';

  function refresh() {
    const s = status();
    const canBack = s.canBack ?? (allowStart ? s.index >= 0 : s.index > 0);
    const canNext = s.canNext ?? s.index < s.total - 1;
    const text = s.text ?? (s.total > 0 ? (s.index >= 0 ? `Step ${s.index + 1} of ${s.total}` : `${s.total} steps`) : '');
    const key = `${canBack}|${canNext}|${text}`;
    if (key === last) return; // most frames change nothing: skip the DOM writes
    last = key;
    btn.back.disabled = !canBack;
    btn.next.disabled = !canNext;
    count.textContent = text;
  }

  const act = (fn) => () => {
    fn();
    refresh();
  };
  btn.back.addEventListener('click', act(back));
  btn.next.addEventListener('click', act(next));
  btn.replay.addEventListener('click', act(replay));
  stage?.onFrame(refresh);
  refresh();
  return { refresh };
}
