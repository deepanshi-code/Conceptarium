// Visualization 4: data structures. A shell with tabs, a shared 3D renderer and a step-by-step player.
// Each tab owns its data and controls, and hands the player a list of frames ({layout, message}) to replay.
import * as THREE from 'three';
import { createStage } from '../stage.js';
import { createGraphRenderer, STATE_COLORS } from '../ds/renderer.js';
import { interact } from '../interact.js';
import { html } from '../ui.js';
import { findByPath } from '../catalog.js';
import { listTab } from './ds/list.js';
import { treeTab } from './ds/tree.js';
import { heapTab } from './ds/heap.js';
import { bplusTab } from './ds/bplus.js';
import { graphTab } from './ds/graph.js';
import { hashTab } from './ds/hash.js';

const TABS = [listTab, treeTab, heapTab, bplusTab, graphTab, hashTab];
const SPEEDS = [1600, 1100, 750, 450, 220]; // ms per step

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hex = (c) => `#${new THREE.Color(c).getHexString()}`;

export function mountStructures(root, initialTab) {
  root.innerHTML = html`
    <div class="viewport" data-viewport></div>
    <aside class="panel">
      <h2 data-title>Data Structures</h2>
      <div class="tabs" role="tablist">
        ${TABS.map((t) => `<button role="tab" data-tab="${t.key}">${t.label}</button>`).join('')}
      </div>
      <p class="lede" data-intro></p>
      <div data-controls></div>
      <div class="btn-row undo-row" data-undo-row hidden>
        <button class="btn small secondary" data-undo disabled>↶ Undo</button>
        <span class="hint" data-undo-note></span>
      </div>

      <h3 class="row-between">Step by step <small class="step-count" data-count></small></h3>
      <div class="notice" data-msg>Pick an operation above.</div>
      <div class="btn-row player-row">
        <button class="btn small secondary" data-step-prev aria-label="Previous step">◀ Back</button>
        <button class="btn small secondary" data-pause>❚❚ Pause</button>
        <button class="btn small secondary" data-step-next aria-label="Next step">Next ▶</button>
        <button class="btn small secondary" data-replay>↺ Replay</button>
        <button class="btn small secondary" data-skip>Skip to end</button>
      </div>
      <label class="slider-row speed"><span>Speed</span><input type="range" min="0" max="4" step="1" value="2" data-speed><output data-speed-out></output></label>
      <ol class="log clickable" data-log aria-label="Steps: choose one to see it again"></ol>

      <div class="readout" data-stats></div>

      <details class="legend">
        <summary>Colours</summary>
        <ul>
          <li><span class="swatch" style="--c:${hex(STATE_COLORS.visit)}"></span> being visited / compared</li>
          <li><span class="swatch" style="--c:${hex(STATE_COLORS.active)}"></span> moving or just changed</li>
          <li><span class="swatch" style="--c:${hex(STATE_COLORS.new)}"></span> newly created</li>
          <li><span class="swatch" style="--c:${hex(STATE_COLORS.warn)}"></span> problem to fix (imbalance, overflow) or being removed</li>
          <li><span class="swatch" style="--c:${hex(STATE_COLORS.found)}"></span> found / result</li>
        </ul>
      </details>
    </aside>
  `;

  const $ = (sel) => root.querySelector(sel);
  const stage = createStage($('[data-viewport]'), { cameraPosition: [3, 5, 13], axes: false, grid: false });
  const renderer = createGraphRenderer(stage);
  const extras = new THREE.Group(); // per-tab static scenery (e.g. the memory floor)
  stage.scene.add(extras);

  const player = { frames: [], index: -1, paused: false, clock: 0, interval: SPEEDS[2] };
  let current = null;
  let cleanup = null;

  function showFrame(i, instant = false) {
    player.index = i;
    player.clock = 0;
    const f = player.frames[i];
    renderer.show(f.layout, { instant });
    $('[data-msg]').innerHTML = f.message;
    root.querySelectorAll('[data-log] li').forEach((li, k) => {
      li.classList.toggle('current', k === i);
      li.classList.toggle('seen', k < i);
    });
    const li = $(`[data-log] li:nth-child(${i + 1})`);
    if (li) li.parentElement.scrollTop = li.offsetTop - li.parentElement.offsetTop - 40;
    updatePlayer();
  }

  function setPaused(paused) {
    player.paused = paused;
    $('[data-pause]').textContent = paused ? '▶ Play' : '❚❚ Pause';
  }

  // Buttons and the "Step 3 of 12" counter follow the player's position.
  function updatePlayer() {
    const n = player.frames.length;
    const i = player.index;
    $('[data-count]').textContent = n > 1 ? `Step ${i + 1} of ${n}` : '';
    $('[data-step-prev]').disabled = i <= 0;
    $('[data-step-next]').disabled = i >= n - 1;
    $('[data-skip]').disabled = i >= n - 1;
    $('[data-replay]').disabled = n < 2;
    $('[data-pause]').disabled = n < 2;
  }

  // Undo: before each operation the shell saves the tab's data; the save is kept only if the operation changed it.
  const undo = { api: null, stack: [] };
  const UNDO_LIMIT = 30;
  function updateUndo() {
    $('[data-undo-row]').hidden = !undo.api;
    $('[data-undo]').disabled = !undo.stack.length;
    const last = undo.stack.at(-1);
    $('[data-undo-note]').textContent = last ? `Undo: ${last.label}` : '';
  }
  function checkpoint(label) {
    const api = undo.api;
    if (!api) return;
    const before = api.save();
    const key = JSON.stringify(before);
    // The tab's own handler runs after this capture-phase listener; compare once it has finished.
    setTimeout(() => {
      if (api !== undo.api || JSON.stringify(api.save()) === key) return;
      undo.stack.push({ state: before, label });
      if (undo.stack.length > UNDO_LIMIT) undo.stack.shift();
      updateUndo();
    }, 0);
  }
  // A short name for what was done, shown on the Undo line: "Insert (5, 12, 8)", "Order → 3 (max 2 keys per node)".
  const labelOf = (el) => {
    if (el.matches('[data-op]')) {
      const box = /insert|remove|delete|search/.test(el.dataset.op) ? ctx.controls.querySelector('input[type="text"]') : null;
      const typed = box?.value.trim();
      return typed ? `${el.textContent.trim()} (${typed})` : el.textContent.trim();
    }
    if (el.type === 'radio') return `switch to ${el.closest('label')?.textContent.trim() ?? el.value}`;
    const name = el.closest('label')?.firstChild?.textContent.trim() || 'Setting';
    return `${name} → ${el.selectedOptions?.[0]?.textContent.trim() ?? el.value}`;
  };

  const ctx = {
    controls: $('[data-controls]'),
    extras,
    /** Replay frames [{layout, message}]. A new run first jumps the previous one to its end. */
    run(frames) {
      if (!frames.length) return;
      player.frames = frames;
      player.clock = 0;
      $('[data-log]').innerHTML = frames.map((f) => `<li tabindex="0">${f.message}</li>`).join('');
      showFrame(0);
    },
    /** Redraw immediately without adding to the log (e.g. after toggling a display option). */
    redraw(layout) {
      renderer.show(layout);
    },
    say(message) {
      $('[data-msg]').innerHTML = message;
    },
    /** Set by a tab to enable Undo: save() returns a copy of its data, load(copy) restores it and returns a layout. */
    history(api) {
      undo.api = api;
      undo.stack = [];
      updateUndo();
    },
    setStats(markup) {
      $('[data-stats]').innerHTML = markup;
    },
    /** Set by a tab: called with a node's id when that node is clicked in the 3D view. */
    onNodeClick: null,
  };

  // Clicking a node in the scene hands it to the current tab (search it, inspect it, start from it…).
  const stopInteract = interact(stage, {
    pick: () => (ctx.onNodeClick ? renderer.meshes() : []),
    onClick: (hit) => ctx.onNodeClick?.(hit.object.userData.nodeId),
    cursor: 'pointer',
  });

  function selectTab(key) {
    cleanup?.();
    renderer.clear();
    extras.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    extras.clear();
    player.frames = [];
    player.index = -1;
    undo.api = null;
    undo.stack = [];
    updateUndo();
    $('[data-log]').innerHTML = '';
    $('[data-msg]').textContent = 'Pick an operation above.';
    updatePlayer();
    ctx.controls.innerHTML = '';
    ctx.setStats('');
    ctx.onNodeClick = null;
    current = TABS.find((t) => t.key === key);
    renderer.setViewDirection(...current.view);
    $('[data-intro]').innerHTML = current.intro;
    // The heading names this concept (e.g. "Heaps"), not the whole family. textContent: titles contain '&'.
    $('[data-title]').textContent = findByPath(`structures/${key}`)?.title ?? 'Data Structures';
    root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === key)));
    cleanup = current.mount(ctx);
    // Keep the URL in sync without triggering a full re-route, then let the shell refresh breadcrumbs and the coach.
    history.replaceState(null, '', `#/structures/${key}`);
    window.dispatchEvent(new Event('concept-change'));
  }

  root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => selectTab(b.dataset.tab)));
  $('[data-pause]').addEventListener('click', () => {
    // Play at the last step starts again from the first.
    if (player.paused && player.index >= player.frames.length - 1) showFrame(0);
    setPaused(!player.paused);
  });
  // Stepping by hand pauses, so the step stays on screen until the learner moves on.
  $('[data-step-prev]').addEventListener('click', () => {
    if (player.index > 0) {
      setPaused(true);
      showFrame(player.index - 1);
    }
  });
  $('[data-step-next]').addEventListener('click', () => {
    if (player.index < player.frames.length - 1) {
      setPaused(true);
      showFrame(player.index + 1);
    }
  });
  $('[data-replay]').addEventListener('click', () => {
    if (!player.frames.length) return;
    setPaused(false);
    showFrame(0);
  });
  $('[data-skip]').addEventListener('click', () => {
    if (player.frames.length) showFrame(player.frames.length - 1);
  });
  // Any line of the log jumps back (or forward) to that step.
  const jumpTo = (li) => {
    const i = [...li.parentElement.children].indexOf(li);
    if (i < 0) return;
    setPaused(true);
    showFrame(i);
  };
  $('[data-log]').addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (li) jumpTo(li);
  });
  $('[data-log]').addEventListener('keydown', (e) => {
    const li = e.target.closest('li');
    if (li && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      jumpTo(li);
    }
  });
  $('[data-undo]').addEventListener('click', () => {
    const last = undo.stack.pop();
    if (!last || !undo.api) return;
    const layout = undo.api.load(structuredClone(last.state));
    setPaused(false);
    ctx.run([{ layout, message: `↶ Undone: <b>${escapeHtml(last.label)}</b>. The structure is back to how it was before.` }]);
    updateUndo();
  });
  // Save a checkpoint before every operation button and every menu or option change inside the tab.
  ctx.controls.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-op]');
    if (btn) checkpoint(labelOf(btn));
  }, true);
  ctx.controls.addEventListener('change', (e) => {
    if (e.target.matches('select, input[type="radio"]')) checkpoint(labelOf(e.target));
  }, true);
  // Enter in a box runs its operation (Insert by default), so values can be typed and sent without the mouse.
  ctx.controls.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('input[type="text"], input[type="number"]')) return;
    const btn = ctx.controls.querySelector(`[data-op="${e.target.dataset.enter ?? ''}"]`) ?? ctx.controls.querySelector('[data-op]');
    if (!btn) return;
    e.preventDefault();
    btn.click();
    e.target.select();
  });
  const speed = $('[data-speed]');
  const setSpeed = () => {
    player.interval = SPEEDS[Number(speed.value)];
    $('[data-speed-out]').textContent = `${(1000 / player.interval).toFixed(1)}/s`;
  };
  speed.addEventListener('input', setSpeed);
  setSpeed();

  stage.onFrame((dt) => {
    renderer.update(dt);
    if (player.paused || player.index >= player.frames.length - 1) return;
    player.clock += dt * 1000;
    if (player.clock >= player.interval) {
      player.clock = 0;
      showFrame(player.index + 1);
    }
  });

  selectTab(TABS.some((t) => t.key === initialTab) ? initialTab : TABS[0].key);
  return () => {
    cleanup?.();
    stopInteract();
    stage.dispose();
  };
}
