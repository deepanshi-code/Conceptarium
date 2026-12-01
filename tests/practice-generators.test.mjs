// Checks on what the practice generators show students and load into the 3D models: no impossible physics in the
// worked steps, "Load into the model" values that the sliders can really hold, and no JavaScript e-notation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GENERATORS, checkAnswer, seeded } from '../js/practice/problems.js';
import { MATERIALS } from '../js/mech/material.js';
import { aliasFrequency } from '../js/ece/signals.js';

const many = (key, n, fn) => {
  const rng = seeded(1234);
  for (let i = 0; i < n; i++) fn(GENERATORS[key](rng), i);
};
const loaded = (p, sel) => p.load.find((a) => a[1] === sel)?.[2];

test('stress–strain problems stay below yield, so the Hooke\'s-law step is true', () => {
  const seen = new Set();
  many('stressstrain', 500, (p) => {
    const key = Object.keys(MATERIALS).find((k) => p.question.includes(`(E = ${MATERIALS[k].E} GPa)`));
    assert.ok(key, `material E matches the 3D model's table: ${p.question}`);
    seen.add(key);
    const m = MATERIALS[key];
    const [d] = p.question.match(/<b>(\d+) mm<\/b>/).slice(1).map(Number);
    const [kN] = p.question.match(/<b>([\d.]+) kN<\/b>/).slice(1).map(Number);
    const stress = (kN * 1000) / ((Math.PI * d * d) / 4);
    assert.ok(stress < m.yield, `${key}: σ = ${stress} MPa vs yield ${m.yield}`);
    assert.match(p.steps[1], /σ<sub>y<\/sub>/);
    assert.ok(!/A aluminium|An (mild|copper)/i.test(p.question), `article: ${p.question}`);
  });
  assert.deepEqual([...seen].sort(), ['aluminium', 'copper', 'steel']);
});

test('transformer problems load exactly the turns ratio of the question, within the sliders', () => {
  let up = 0;
  let down = 0;
  many('induction', 400, (p) => {
    const Vp = loaded(p, '[data-Vp]');
    const Np = loaded(p, '[data-Np]');
    const Ns = loaded(p, '[data-Ns]');
    for (const [v, lo, hi] of [[Vp, 10, 240], [Np, 2, 20], [Ns, 1, 20]]) {
      assert.ok(Number.isInteger(v) && v >= lo && v <= hi, `slider value ${v} outside ${lo}–${hi}`);
    }
    assert.ok(Math.abs((Vp * Ns) / Np - p.answer) < 1e-9, `loaded Vs ${(Vp * Ns) / Np} vs answer ${p.answer}`);
    if (Ns > Np) up++;
    if (Ns < Np) down++;
  });
  assert.ok(up > 0 && down > 0, 'both step-up and step-down cases appear');
});

test('aliasing problems load the same signal frequency as the question (slider max 12 Hz)', () => {
  many('sampling', 400, (p) => {
    const [fq, fsq] = p.question.match(/<b>(\d+) Hz<\/b>.*?<b>(\d+) Hz<\/b>/).slice(1).map(Number);
    const f = loaded(p, '[data-f]');
    const fs = loaded(p, '[data-fs]');
    assert.equal(f, fq);
    assert.equal(fs, fsq);
    assert.ok(f <= 12 && f > fs / 2, `f = ${f}, fs = ${fs}`);
    assert.ok(fs >= 1 && fs <= 20);
    assert.equal(aliasFrequency(f, fs), p.answer);
  });
});

test('no question or worked step shows JavaScript e-notation or a hyphen as a minus sign', () => {
  for (const [key, gen] of Object.entries(GENERATORS)) {
    const rng = seeded(99);
    for (let i = 0; i < 300; i++) {
      const p = gen(rng);
      for (const s of [p.question, ...p.steps]) {
        assert.ok(!/\de[-+]?\d/.test(s), `${key}: e-notation in "${s}"`);
        // A hyphen directly before a digit, after a space, "(" or "[", is a negative number written with "-".
        assert.ok(!/(^|[\s([=])-\d/.test(s.replace(/<[^>]+>/g, '')), `${key}: hyphen-minus in "${s}"`);
      }
    }
  }
});

test('small wording fixes: ordinals, coefficients, units', () => {
  many('fourier', 100, (p) => assert.ok(!/\b3th\b|\b1th\b/.test(p.question), p.question));
  many('descent', 200, (p) => {
    assert.ok(!/= 1x/.test(p.question + p.steps.join(' ')), p.question);
    assert.ok(!/× -|− -|× −\d/.test(p.steps[1]), `negative gradient is bracketed: ${p.steps[1]}`);
  });
  many('search', 20, (p) => assert.equal(p.unit, 'elements'));
  many('stackqueue', 200, (p) => {
    // The question shows − and ×; evaluating it with those symbols mapped back gives the answer.
    const tokens = p.question.match(/<b>([^<]+)<\/b>/)[1].split(' ');
    const st = [];
    for (const t of tokens) {
      if ('+−×'.includes(t)) { const y = st.pop(); const x = st.pop(); st.push(t === '+' ? x + y : t === '−' ? x - y : x * y); } else st.push(Number(t));
    }
    assert.equal(st[0], p.answer);
  });
});

test('answers typed with a real minus sign (as the steps now show them) are accepted', () => {
  const p = { answer: -7, tol: { abs: 0 } };
  assert.equal(checkAnswer('−7', p), true);
  assert.equal(checkAnswer('-7', p), true);
  assert.equal(checkAnswer('7', p), false);
});

test('weak-acid step: the ≈ pH is −log of the approximate x it follows', () => {
  let n = 0;
  many('acidbase', 300, (p) => {
    if (!p.question.includes('acetic')) return;
    n++;
    const c = Number(p.question.match(/<b>([\d.]+) M<\/b>/)[1]);
    const approx = -Math.log10(Math.sqrt(1.8e-5 * c));
    assert.ok(p.steps[2].includes(`≈ ${String(Number(approx.toFixed(2)))} `), p.steps[2]);
  });
  assert.ok(n > 0);
});
