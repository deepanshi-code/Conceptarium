// Student-facing text uses the curly apostrophe (’) everywhere, as the catalogue does, so the same term never
// shows up both as "Hund's" and "Hund’s". This scans the content files for a straight apostrophe between letters
// outside comments. It is a line-based check (no JS parser), so whole-line and trailing // comments are skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const js = (p) => join(root, 'js', p);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : [];
  });
}

const files = [
  js('catalog.js'), js('quiz.js'), js('home.js'), js('welcome.js'), js('tour.js'), js('ask.js'),
  ...walk(js('practice')), ...walk(js('views')),
];

test('content strings use ’ rather than a straight apostrophe', () => {
  const bad = [];
  for (const file of files) {
    readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      const code = line.replace(/\s\/\/\s.*$/, '');
      if (/[A-Za-z]'[a-z]/.test(code)) bad.push(`${file}:${i + 1}: ${line.trim().slice(0, 80)}`);
    });
  }
  assert.deepEqual(bad, []);
});
