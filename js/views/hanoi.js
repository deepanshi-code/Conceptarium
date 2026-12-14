// Algorithms: Tower of Hanoi and recursion. Solve it yourself by clicking pegs, or watch the recursive solution
// with its call stack beside it: "move n−1 out of the way, move the biggest, move n−1 back on top".
import * as THREE from 'three';
import { createStage, clearGroup, makeLabel } from '../stage.js';
import { hanoiMoves, applyMove, PEG_NAMES } from '../algo/hanoi.js';
import { interact } from '../interact.js';
import { html } from '../ui.js';

const PEG_X = [-3.4, 0, 3.4];
const DISK_H = 0.3;
const LIFT = 3.6;

export function mountHanoi(root) {
  root.innerHTML = html`
    <div class="viewport" data-viewport></div>
    <aside class="panel">
      <h2>Tower of Hanoi</h2>
      <p class="lede">Move the whole tower from A to C. Only one disk at a time, and never a bigger disk on a smaller one. The recursive idea: to move n disks, <b>move n−1 out of the way</b>, move the biggest, then <b>move n−1 back on top</b>. That takes 2ⁿ − 1 moves.</p>

      <label class="slider-row wide"><span>Disks</span><input type="range" min="2" max="7" step="1" value="3" data-n><output data-n-out>3</output></label>
      <div class="btn-row">
        <button class="btn" data-solve>▶ Watch it solve</button>
        <button class="btn secondary" data-reset>Reset</button>
      </div>
      <div class="btn-row player-row">
        <button class="btn small secondary" data-step-back aria-label="Undo the last move">◀ Back</button>
        <button class="btn small secondary" data-step-fwd aria-label="Make the next move of the solution">Next ▶</button>
        <button class="btn small secondary" data-replay>↺ Replay</button>
      </div>
      <label class="slider-row wide"><span>Speed</span><input type="range" min="0.5" max="6" step="0.5" value="1.5" data-speed><output data-speed-out>1.5×</output></label>

      <div class="readout">
        <div class="row-between"><span>Moves</span><strong data-moves>0</strong></div>
        <div class="row-between"><span>Fewest possible (2ⁿ − 1)</span><strong data-min>7</strong></div>
      </div>
      <div class="notice" data-msg>Your turn: <b>click a peg</b> to pick up its top disk, then click where it should go.</div>

      <h3>Call stack</h3>
      <ol class="callstack" data-stack><li class="dim">Press “Watch it solve” to see the recursive calls.</li></ol>
    </aside>
  `;

  const $ = (sel) => root.querySelector(sel);
  const stage = createStage($('[data-viewport]'), { cameraPosition: [0, 5, 14.5], axes: false, grid: false });
  stage.controls.target.set(0, 1.2, 0);
  const scene = stage.scene;
  // plan: the recursive solution's moves; step: how many of them are on the board.
  // done: every move made (by the solver or by hand), newest last, so Back can take any of them back.
  const state = { n: 3, pegs: [], meshes: new Map(), moves: 0, held: null, plan: [], step: 0, done: [], anim: null, solving: false, speed: 1.5 };
  const NO_CALLS = '<li class="dim">Press “Watch it solve” to see the recursive calls.</li>';

  const boardGroup = new THREE.Group();
  scene.add(boardGroup);
  const base = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 2.6), new THREE.MeshStandardMaterial({ color: 0x2a2350, roughness: 0.8 }));
  base.position.y = -0.125;
  scene.add(base);
  const pegs = PEG_X.map((x, i) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3, 16), new THREE.MeshStandardMaterial({ color: 0xc4b5fd, emissive: 0x000000 }));
    peg.position.set(x, 1.5, 0);
    peg.userData.peg = i;
    // A wide invisible column around each peg makes it easy to click.
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.8, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, 1.6, 0);
    hit.userData.peg = i;
    scene.add(peg, hit);
    return { peg, hit };
  });
  PEG_X.forEach((x, i) => scene.add(makeLabel(PEG_NAMES[i], new THREE.Vector3(x, -0.1, 1.5), 0xc4b5fd, 'chart-label')));

  const diskColor = (size) => new THREE.Color().setHSL(0.75 - (size / state.n) * 0.45, 0.75, 0.6);
  const restY = (peg, level) => DISK_H / 2 + level * DISK_H;

  function reset() {
    clearGroup(boardGroup);
    state.pegs = [Array.from({ length: state.n }, (_, i) => state.n - i), [], []];
    state.meshes = new Map();
    for (let size = 1; size <= state.n; size++) {
      const r = 0.35 + (size / state.n) * 1.05;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, DISK_H * 0.92, 40), new THREE.MeshStandardMaterial({ color: diskColor(size), roughness: 0.35, metalness: 0.1 }));
      m.position.set(PEG_X[0], restY(0, state.n - size), 0);
      boardGroup.add(m);
      state.meshes.set(size, m);
    }
    Object.assign(state, { moves: 0, held: null, plan: [], step: 0, done: [], anim: null, solving: false });
    $('[data-solve]').textContent = '▶ Watch it solve';
    $('[data-min]').textContent = 2 ** state.n - 1;
    $('[data-moves]').textContent = 0;
    $('[data-stack]').innerHTML = NO_CALLS;
    setMsg('Your turn: <b>click a peg</b> to pick up its top disk, then click where it should go.');
    highlight(null);
    updateButtons();
  }

  const planActive = () => state.plan.length > 0 && state.step < state.plan.length;
  function updateButtons() {
    $('[data-step-back]').disabled = !state.done.length;
    $('[data-step-fwd]').disabled = state.plan.length > 0 && !planActive();
  }
  function showCalls(m) {
    $('[data-stack]').innerHTML = m ? m.stack.map((call, i) => `<li style="--depth:${i}" class="${i === m.stack.length - 1 ? 'current' : ''}">${call}</li>`).join('') : NO_CALLS;
  }
  function pause() {
    state.solving = false;
    $('[data-solve]').textContent = planActive() ? '▶ Continue' : '▶ Watch it solve';
  }
  // Start the recursive solution from a fresh tower.
  function newPlan() {
    reset();
    state.plan = hanoiMoves(state.n);
  }

  const setMsg = (m) => { $('[data-msg]').innerHTML = m; };
  function highlight(peg) {
    pegs.forEach(({ peg: p }, i) => p.material.emissive.setHex(i === peg ? 0x7c3aed : 0x000000));
  }

  // Animate one move: lift, slide across, drop.
  function startMove(from, to, after, { auto = false, undo = false } = {}) {
    const disk = state.pegs[from].at(-1);
    const err = applyMove(state.pegs, from, to);
    if (err) return err;
    if (!undo) state.done.push({ from, to, disk, auto });
    const mesh = state.meshes.get(disk);
    const start = mesh.position.clone();
    const end = new THREE.Vector3(PEG_X[to], restY(to, state.pegs[to].length - 1), 0);
    const pts = [start, new THREE.Vector3(start.x, LIFT, 0), new THREE.Vector3(end.x, LIFT, 0), end];
    const path = new THREE.CurvePath();
    for (let i = 0; i < 3; i++) if (pts[i].distanceTo(pts[i + 1]) > 1e-4) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    state.anim = { mesh, path, u: 0, after };
    state.moves += undo ? -1 : 1;
    $('[data-moves]').textContent = state.moves;
    updateButtons();
    return null;
  }

  function checkWin() {
    if (state.pegs[2].length !== state.n) return;
    const best = 2 ** state.n - 1;
    setMsg(state.moves === best ? `🎉 Solved in <b>${best}</b> moves, the minimum!` : `Solved in ${state.moves} moves. The minimum is ${best}: can you match it?`);
  }

  // Make the solution's next move. While solving, each finished move starts the next one.
  function playStep() {
    const m = state.plan[state.step];
    state.step += 1;
    showCalls(m);
    setMsg(`Move ${state.step} of ${state.plan.length}: disk <b>${m.disk}</b> from ${PEG_NAMES[m.from]} to ${PEG_NAMES[m.to]}.`);
    startMove(m.from, m.to, afterStep, { auto: true });
  }
  function afterStep() {
    updateButtons();
    if (!planActive()) {
      pause();
      checkWin();
      return;
    }
    if (state.solving) playStep();
  }

  // Take back the newest move (the solver's or your own) by playing it in reverse.
  // Quick clicks should not be lost: land the disk that is still flying, then act.
  function finishMove() {
    const a = state.anim;
    if (!a) return;
    state.solving = false;
    a.mesh.position.copy(a.path.getPointAt(1));
    state.anim = null;
    a.after?.();
  }

  function stepBack() {
    finishMove();
    if (!state.done.length) return;
    state.held = null;
    highlight(null);
    const last = state.done.pop();
    if (last.auto && state.step > 0) state.step -= 1;
    pause(); // after the step count changes, so the button reads "Continue" when the solution can carry on
    startMove(last.to, last.from, afterStep, { undo: true }); // if Continue is pressed mid-flight, solving resumes when it lands
    showCalls(last.auto && state.step > 0 ? state.plan[state.step - 1] : null);
    setMsg(`Back: disk <b>${last.disk}</b> returns from ${PEG_NAMES[last.to]} to ${PEG_NAMES[last.from]}.${last.auto ? ` (Move ${state.step + 1} undone.)` : ''}`);
  }

  $('[data-n]').addEventListener('input', (e) => {
    state.n = Number(e.target.value);
    $('[data-n-out]').textContent = state.n;
    reset();
  });
  $('[data-speed]').addEventListener('input', (e) => {
    state.speed = Number(e.target.value);
    $('[data-speed-out]').textContent = `${state.speed}×`;
  });
  $('[data-reset]').addEventListener('click', reset);
  $('[data-solve]').addEventListener('click', () => {
    if (state.solving) return pause();
    if (!planActive()) newPlan();
    state.solving = true;
    $('[data-solve]').textContent = '❚❚ Pause';
    if (!state.anim) playStep();
  });
  $('[data-step-back]').addEventListener('click', stepBack);
  $('[data-step-fwd]').addEventListener('click', () => {
    finishMove();
    if (!planActive()) newPlan();
    pause();
    playStep();
    $('[data-solve]').textContent = '▶ Continue';
  });
  $('[data-replay]').addEventListener('click', () => {
    newPlan();
    state.solving = true;
    $('[data-solve]').textContent = '❚❚ Pause';
    playStep();
  });

  const stopInteract = interact(stage, {
    pick: () => pegs.map((p) => p.hit),
    cursor: 'pointer',
    onClick: (hit) => {
      if (state.solving || state.anim) return;
      const peg = hit.object.userData.peg;
      if (state.held === null) {
        if (!state.pegs[peg].length) { setMsg(`Peg ${PEG_NAMES[peg]} is empty. Pick a peg with disks.`); return; }
        state.held = peg;
        highlight(peg);
        setMsg(`Holding disk <b>${state.pegs[peg].at(-1)}</b>. Click the peg to put it on.`);
        return;
      }
      const from = state.held;
      state.held = null;
      highlight(null);
      if (from === peg) { setMsg('Put back. Click a peg to pick up its top disk.'); return; }
      const err = startMove(from, peg, checkWin);
      if (!err && state.plan.length) {
        // A move by hand leaves the solver's script: from here on it is your game (Back still works).
        state.plan = [];
        state.step = 0;
        showCalls(null);
        pause();
        updateButtons();
      }
      setMsg(err ? `<span class="warn-text">Not allowed:</span> ${err}` : 'Nice. Keep going! (◀ Back takes a move back.)');
    },
  });

  stage.onFrame((dt) => {
    const a = state.anim;
    if (!a) return;
    a.u = Math.min(1, a.u + (dt * state.speed * 4) / a.path.getLength());
    const e = a.u < 0.5 ? 2 * a.u * a.u : 1 - (-2 * a.u + 2) ** 2 / 2; // ease in-out
    a.mesh.position.copy(a.path.getPointAt(e));
    if (a.u >= 1) {
      state.anim = null;
      a.after?.();
    }
  });

  reset();
  return () => {
    stopInteract();
    stage.dispose();
  };
}
