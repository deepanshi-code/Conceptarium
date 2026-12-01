import test from 'node:test';
import assert from 'node:assert/strict';
import { createDrone, stepResponse, GRAVITY } from '../js/elec/pid.js';

test('PID: a zero time step leaves the drone state finite (no NaN from the derivative)', () => {
  const d = createDrone({ Kp: 6, Ki: 3, Kd: 4 });
  d.step(5, 0.001);
  d.step(5, 0); // the render loop's first frame used to hand dt = 0
  d.step(5, 0);
  d.step(5, 0.001);
  for (const k of ['y', 'v', 'integral', 'prevError']) assert.ok(Number.isFinite(d.state[k]), `${k} = ${d.state[k]}`);
  assert.ok(d.state.y > 0, 'still climbing after the zero steps');
});

test('PID: NaN or negative dt is ignored too', () => {
  const d = createDrone({ Kp: 6, Ki: 3, Kd: 4 });
  d.step(5, 0.01);
  const before = { ...d.state };
  d.step(5, NaN);
  d.step(5, -0.01);
  assert.deepEqual(d.state, before);
});

test('PID: P-only control never settles, so there is no steady-state error to report', () => {
  const r = stepResponse({ Kp: 4, Ki: 0, Kd: 0 });
  assert.equal(r.settled, false);
  assert.equal(r.steadyError, null);
  // It bounces about a centre g/Kp below the target (here clipped by the ground at 0).
  assert.ok(Math.abs((r.lo + r.hi) / 2 - (5 - GRAVITY / 4)) < 0.1);
});

test('PID: damped responses report settled with a steady-state error', () => {
  const pd = stepResponse({ Kp: 4, Ki: 0, Kd: 3 });
  assert.equal(pd.settled, true);
  assert.ok(Math.abs(pd.steadyError - GRAVITY / 4) < 0.02);
  const pid = stepResponse({ Kp: 6, Ki: 3, Kd: 4 });
  assert.equal(pid.settled, true);
  assert.ok(Math.abs(pid.steadyError) < 0.02);
});
