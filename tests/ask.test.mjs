import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, SUBJECTS } from '../js/catalog.js';
import { QUIZ } from '../js/quiz.js';
import { GENERATORS, seeded } from '../js/practice/problems.js';
import { buildDocs, buildIndex, search, stem, tokenize } from '../js/ask/engine.js';

const docs = buildDocs({ catalog: CATALOG, subjects: SUBJECTS, quiz: QUIZ, practice: GENERATORS, seeded });
const index = buildIndex(docs);
const top = (q, current) => search(index, q, { current })[0]?.doc;

test('stemming and tokenizing', () => {
  assert.equal(stem('bending'), stem('bend'));
  assert.equal(stem('gases'), 'gas');
  assert.equal(stem('running'), 'run');
  assert.deepEqual(tokenize('What is the <b>BMD</b>?'), ['bmd']);
  assert.ok(tokenize('bmd', { expand: true }).includes(stem('bending')));
});

test('every concept is searchable by its own title', () => {
  for (const c of CATALOG) assert.equal(top(c.title)?.path, c.path, c.title);
});

test('typical student questions find the right concept and kind of answer', () => {
  assert.equal(top('what is bending moment').path, 'beam');
  assert.deepEqual([top('how to find max BMD').path, top('how to find max BMD').kind], ['beam', 'example']);
  assert.equal(top('round robin scheduling').path, 'scheduling');
  assert.equal(top('what happens in mitosis').path, 'mitosis');
  assert.equal(top('learning rate too high').path, 'descent');
  assert.equal(top('difference between first angle and third angle').path, 'drawing');
});

test('questions without a topic answer about the open concept', () => {
  assert.deepEqual([top('how do I use this', 'circuits').path, top('how do I use this', 'circuits').kind], ['circuits', 'steps']);
  assert.deepEqual([top('solve an example', 'gaslaws').path, top('solve an example', 'gaslaws').kind], ['gaslaws', 'example']);
});

test('off-topic questions get no answer instead of a random one', () => {
  assert.equal(search(index, 'why is the sky blue').length, 0);
  assert.equal(search(index, 'who won the cricket match').length, 0);
  assert.equal(search(index, '').length, 0);
});

test('quiz passages show the right option', () => {
  const d = docs.find((x) => x.kind === 'quiz' && x.path === 'beam');
  assert.ok(d.html.includes('PL/4'));
});

test('quiz passages read as full sentences', async () => {
  const { quizAnswerHtml } = await import('../js/ask/engine.js');
  const text = (h) => h.replace(/<[^>]+>/g, '');
  // Fill-in-the-blank items become one sentence, with ordinary words lowercased and names kept.
  assert.ok(text(quizAnswerHtml('An AVL tree keeps every balance factor in…', '{−1, 0, 1}', 'Why.')).startsWith('An AVL tree keeps every balance factor in {−1, 0, 1}.'));
  assert.ok(text(quizAnswerHtml('If the learning rate is too large, gradient descent can…', 'Overshoot and diverge', 'W.')).includes('can overshoot and diverge.'));
  assert.ok(text(quizAnswerHtml('Insert 1, 2, 3 into a BST. You get…', 'A chain of height 3', 'W.')).includes('You get a chain of height 3.'));
  assert.ok(text(quizAnswerHtml('If det(A) = 0, then…', 'A squashes space flat', 'W.')).includes('then A squashes space flat.'));
  assert.ok(text(quizAnswerHtml('The ~9% overshoot is called…', 'Gibbs phenomenon', 'W.')).includes('called Gibbs phenomenon.'));
  assert.ok(text(quizAnswerHtml('Extract-max costs…', 'O(log n)', 'W.')).includes('costs O(log n).'));
  // Direct questions keep the question, then answer in a sentence.
  assert.equal(text(quizAnswerHtml('Which gate is exclusive?', 'XOR', 'One or the other.')), 'Which gate is exclusive?XOR. One or the other.');
  // No quiz passage keeps a dangling "…" or the old "answer: explanation" form.
  for (const d of docs.filter((x) => x.kind === 'quiz')) assert.ok(!/…<\/b>|…\s*<\/p>/.test(d.html), d.html.slice(0, 80));
});

test('questions about the site itself get the right site answer', () => {
  const site = (q, current = null) => { const r = search(index, q, { current }); return r.length === 1 && r[0].doc.kind === 'general' ? r[0].doc.id : null; };
  assert.equal(site('hi'), 'hello');
  assert.equal(site('hi', 'beam'), 'hello');
  assert.equal(site('what is this app about'), 'about');
  assert.equal(site('is this AI?'), 'ai');
  assert.equal(site('is it free'), 'free');
  assert.equal(site('do I need to sign up'), 'free');
  assert.equal(site('does it work offline'), 'offline');
  assert.equal(site('how do I start'), 'start');
  assert.equal(site('how many concepts'), 'subjects');
  assert.equal(site('who made this'), 'maker');
  assert.equal(site('thanks'), 'thanks');
  // Concept questions still go to concepts, and unrelated ones are still "not covered".
  assert.equal(top('what is avl tree').path, 'structures/tree');
  assert.equal(search(index, 'why is the sky blue').length, 0);
});
