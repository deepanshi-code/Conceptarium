// "Predict, then check" card at the top of a concept's Explore tab (questions in predict-data.js).
//   1. Guess: the student picks what one change will do, before touching the model.
//   2. Check: the model is set to the starting state, then the change glides in while they watch.
//   3. Result: right or not, and why. Results are remembered on this device (one line per concept).
import { PREDICTIONS } from './predict-data.js';
import { applyActions, animateActions } from './model-actions.js';

const KEY = 'conceptarium:predict:v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const save = (data) => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode */ } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** How many predictions this device has made, and how many were right first time (for the home page). */
export function predictionSummary() {
  const all = Object.values(load());
  return { made: all.length, right: all.filter((r) => r.firstRight).length };
}

/**
 * Adds (or keeps) the card at the top of the Explore pane. Calling it again for the same concept keeps the card
 * and its state (the panel is re-laid out when practice problems arrive), only moving it back to the top.
 */
export function renderPredict(pane, concept, viewRoot) {
  if (!pane) return;
  const existing = pane.querySelector(':scope > .predict');
  if (existing?.dataset.path === concept.path) { pane.prepend(existing); return; }
  existing?.remove();
  const p = PREDICTIONS[concept.path];
  if (!p) return;

  const card = document.createElement('section');
  card.className = 'predict';
  card.dataset.path = concept.path;
  card.setAttribute('aria-label', 'Predict, then check');
  pane.prepend(card);

  let choice = null;
  let busy = false;

  const header = '<p class="predict-kicker"><span aria-hidden="true">🔮</span> Predict, then check</p>';

  function askView() {
    choice = null;
    card.classList.remove('done');
    card.innerHTML = `${header}
      <p class="predict-q">${p.question}</p>
      <div class="predict-options" role="group" aria-label="Your prediction">
        ${p.options.map((o, i) => `<button type="button" class="predict-opt" data-opt="${i}" aria-pressed="false">${o}</button>`).join('')}
      </div>
      <button type="button" class="btn small predict-go" data-go disabled>Check it in the model ▶</button>
      <p class="predict-hint">Guess first: committing to an answer is what makes the result stick.</p>`;
  }

  // Compact line for a concept already predicted on this device.
  function doneLine(record) {
    card.classList.add('done');
    card.innerHTML = `${header}
      <p class="predict-done">${record.firstRight ? '✓ You predicted this one correctly.' : 'You have tried this prediction.'}
      <button type="button" class="link-btn" data-again>Try it again</button></p>`;
  }

  async function check() {
    if (busy || choice === null) return;
    busy = true;
    const right = choice === p.answer;
    const data = load();
    if (!data[concept.path]) data[concept.path] = { firstRight: right, tries: 0 };
    data[concept.path].tries += 1;
    save(data);

    card.querySelectorAll('.predict-opt, [data-go]').forEach((b) => { b.disabled = true; });
    const go = card.querySelector('[data-go]');
    go.textContent = 'Watch the model…';
    card.insertAdjacentHTML('beforeend', `<p class="predict-watch" role="status">${p.watch}</p>`);
    // Bring the model into view on phones, where it sits above the panel.
    viewRoot.querySelector('.viewport')?.scrollIntoView?.({ block: 'nearest' });

    applyActions(viewRoot, p.setup);
    await sleep(900); // let the student see the starting state
    if (!card.isConnected) return;
    await animateActions(viewRoot, p.change, 1500);
    await sleep(500);
    if (!card.isConnected) return;

    card.querySelector('.predict-watch')?.remove();
    card.querySelectorAll('.predict-opt').forEach((b, i) => {
      if (i === p.answer) b.classList.add('right');
      else if (i === choice) b.classList.add('wrong');
    });
    go.remove();
    card.querySelector('.predict-hint')?.remove();
    card.insertAdjacentHTML('beforeend', `
      <div class="predict-result ${right ? 'right' : 'wrong'}" role="status" tabindex="-1">
        <p><b>${right ? '✓ Your prediction was right.' : `✗ Not quite: the answer is “${p.options[p.answer]}”.`}</b></p>
        <p>${p.why}</p>
        <p class="predict-next">Now try other changes yourself with the controls below.
          <button type="button" class="link-btn" data-again>Predict again</button></p>
      </div>`);
    card.querySelector('.predict-result').focus({ preventScroll: true });
    busy = false;
  }

  card.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-opt]');
    if (opt && !busy) {
      choice = Number(opt.dataset.opt);
      card.querySelectorAll('.predict-opt').forEach((b) => b.setAttribute('aria-pressed', String(b === opt)));
      card.querySelector('[data-go]').disabled = false;
    }
    if (e.target.closest('[data-go]')) check();
    if (e.target.closest('[data-again]')) askView();
  });

  const record = load()[concept.path];
  if (record) doneLine(record);
  else askView();
}
