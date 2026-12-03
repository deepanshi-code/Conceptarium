// Every "Predict, then check" answer must agree with the solver behind its 3D model, and the numbers quoted
// in the explanation must be right, so the card never contradicts what the student then sees.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PREDICTIONS } from '../js/predict-data.js';
import { CATALOG } from '../js/catalog.js';
import { analyzeBeam } from '../js/mech/beam.js';
import { trajectory } from '../js/phys/projectile.js';
import { pressure } from '../js/chem/gas.js';
import { solveCircuit } from '../js/elec/circuits.js';
import { truePeriod } from '../js/phys/shm.js';
import { aliasFrequency } from '../js/ece/signals.js';
import { transformer } from '../js/elec/machines.js';
import { simulate } from '../js/os/paging.js';
import { schedule } from '../js/os/schedule.js';
import { venturi } from '../js/civil/fluid.js';
import { pH } from '../js/chem/acidbase.js';
import { hanoiMoves } from '../js/algo/hanoi.js';
import { simpleTrain } from '../js/mech/gears.js';
import { worstBinary } from '../js/algo/search.js';

const ratio = (after, before) => after / before;
const close = (a, b, tol = 0.03) => Math.abs(a - b) <= tol * Math.abs(b);
// The option each ratio stands for, so the test checks the answer index, not just the physics.
const pick = (p, text) => p.options.findIndex((o) => o.toLowerCase().includes(text));

test('every prediction is well formed and belongs to a real concept', () => {
  const paths = new Set(CATALOG.map((c) => c.path));
  for (const [path, p] of Object.entries(PREDICTIONS)) {
    assert.ok(paths.has(path), path);
    assert.equal(p.options.length, 3, path);
    assert.ok(p.answer >= 0 && p.answer < 3, path);
    assert.ok(p.setup.length && p.change.length && p.why && p.watch, path);
    for (const [kind] of [...p.setup, ...p.change]) assert.ok(['click', 'radio', 'check', 'select', 'set', 'change'].includes(kind), `${path}: ${kind}`);
  }
});

test('beam: doubling the span doubles the max bending moment (20 → 40 kN·m)', () => {
  const m = (L) => Math.abs(analyzeBeam({ type: 'simply', L, N: 2000, loads: [{ kind: 'point', a: L / 2, P: 20 }] }).maxMoment.value);
  assert.ok(close(m(4), 20) && close(m(8), 40));
  assert.ok(close(ratio(m(8), m(4)), 2));
  assert.equal(PREDICTIONS.beam.answer, pick(PREDICTIONS.beam, 'twice'));
});

test('projectile: 30° and 60° at 20 m/s land at the same distance (~35 m)', () => {
  const r30 = trajectory({ v: 20, angle: 30 }).range;
  const r60 = trajectory({ v: 20, angle: 60 }).range;
  assert.ok(close(r30, 35.3) && close(r60, r30, 0.01));
  assert.equal(PREDICTIONS.projectile.answer, pick(PREDICTIONS.projectile, 'same'));
});

test('gas: doubling T at fixed V doubles P', () => {
  assert.ok(close(ratio(pressure(1, 600, 5), pressure(1, 300, 5)), 2, 1e-9));
  assert.equal(PREDICTIONS.gaslaws.answer, pick(PREDICTIONS.gaslaws, 'twice'));
});

test('circuits: three equal resistors from series to parallel gives 9× the current (0.67 A → 6 A)', () => {
  const I = (layout) => { const r = solveCircuit(layout, 12, [6, 6, 6]); return 12 / r.Req; };
  assert.ok(close(I('series'), 12 / 18) && close(I('parallel'), 6));
  assert.ok(close(ratio(I('parallel'), I('series')), 9, 1e-9));
  assert.equal(PREDICTIONS.circuits.answer, pick(PREDICTIONS.circuits, '9'));
});

test('pendulum: 4× longer doubles the period (1.42 s → 2.84 s)', () => {
  const T = (L) => truePeriod(L, 9.81, (10 * Math.PI) / 180);
  assert.ok(close(T(0.5), 1.42) && close(T(2), 2.84));
  assert.ok(close(ratio(T(2), T(0.5)), 2, 0.01));
  assert.equal(PREDICTIONS.shm.answer, pick(PREDICTIONS.shm, 'twice'));
});

test('sampling: a 9 Hz wheel at 10 frames/s looks like 1 Hz', () => {
  assert.ok(close(Math.abs(aliasFrequency(9, 10)), 1, 1e-9));
  assert.equal(PREDICTIONS.sampling.answer, pick(PREDICTIONS.sampling, 'once'));
});

test('transformer: doubling secondary turns doubles Vs (46 V → 92 V)', () => {
  const vs = (Ns) => transformer(230, 10, Ns, 100).Vs; // the model's own turn counts
  assert.ok(close(vs(2), 46) && close(vs(4), 92));
  assert.equal(PREDICTIONS.induction.answer, pick(PREDICTIONS.induction, 'twice'));
});

test("paging: FIFO with one more frame gives MORE faults (Belady's anomaly, 9 → 10)", () => {
  const refs = '1 2 3 4 1 2 5 1 2 3 4 5'.split(' ').map(Number);
  assert.equal(simulate(refs, 3, 'fifo').faults, 9);
  assert.equal(simulate(refs, 4, 'fifo').faults, 10);
  assert.equal(PREDICTIONS.paging.answer, pick(PREDICTIONS.paging, 'more'));
});

test('scheduling: convoy, FCFS 10.75 → SJF 2.5 (about four times smaller)', () => {
  const procs = [[0, 12, 3], [0, 2, 1], [0, 3, 2], [0, 1, 4]].map(([arrival, burst, priority], i) => ({ id: `P${i + 1}`, arrival, burst, priority }));
  const fcfs = schedule(procs, 'fcfs').avgWaiting;
  const sjf = schedule(procs, 'sjf').avgWaiting;
  assert.ok(close(fcfs, 10.75, 1e-9) && close(sjf, 2.5, 1e-9));
  assert.ok(ratio(fcfs, sjf) > 3.5 && ratio(fcfs, sjf) < 5);
  assert.equal(PREDICTIONS.scheduling.answer, pick(PREDICTIONS.scheduling, 'four'));
});

test('fluid: half the diameter makes the flow 4× faster', () => {
  const r = venturi(0.01, 0.1, 0.05);
  assert.ok(close(ratio(r.v2, r.v1), 4, 1e-9));
  assert.equal(PREDICTIONS.fluid.answer, pick(PREDICTIONS.fluid, 'four'));
});

test('acid: diluting 0.1 M HCl 10× raises pH from 1 to 2', () => {
  assert.ok(close(pH('HCl', 0.1), 1, 1e-3) && close(pH('HCl', 0.01), 2, 1e-3));
  assert.equal(PREDICTIONS.acidbase.options[PREDICTIONS.acidbase.answer], '2');
});

test('hanoi: 3 disks take 7 moves, 4 disks take 15', () => {
  assert.equal(hanoiMoves(3).length, 7);
  assert.equal(hanoiMoves(4).length, 15);
  assert.equal(PREDICTIONS.hanoi.answer, pick(PREDICTIONS.hanoi, '15'));
});

test('gears: an idler keeps the output at 30 rpm and reverses it', () => {
  const two = simpleTrain([20, 40], 60).at(-1);
  const three = simpleTrain([20, 30, 40], 60).at(-1);
  assert.ok(close(Math.abs(two), 30, 1e-9) && close(Math.abs(three), 30, 1e-9));
  assert.ok(Math.sign(two) === -Math.sign(three));
  assert.equal(PREDICTIONS.gears.answer, pick(PREDICTIONS.gears, 'other way'));
});

test('binary search: 15 items need 4 comparisons, 63 need 6', () => {
  assert.equal(worstBinary(15), 4);
  assert.equal(worstBinary(63), 6);
  assert.equal(PREDICTIONS.search.options[PREDICTIONS.search.answer], '6 comparisons');
});
