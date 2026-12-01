// The catalog, the router's ROUTES and the view files must agree: a concept card whose route is missing, or a
// route without a view file, only shows up as a broken page in the browser. CI only runs node --check, so these
// checks catch the mismatch before a deploy. main.js is read as text (not imported) because it touches the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CATALOG } from '../js/catalog.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

function routes() {
  const match = read('js/main.js').match(/const ROUTES = new Set\(\[([\s\S]*?)\]\)/);
  assert.ok(match, 'ROUTES = new Set([...]) not found in js/main.js');
  return new Set([...match[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]));
}

test('ROUTES is not empty', () => {
  assert.ok(routes().size > 0);
});

test('every catalog path starts with a known route', () => {
  const known = routes();
  for (const concept of CATALOG) {
    const route = concept.path.split(/[/?]/)[0];
    assert.ok(known.has(route), `catalog path "${concept.path}" has no route "${route}" in js/main.js`);
  }
});

test('every route has a view file that exports a mount function', () => {
  for (const route of routes()) {
    const file = `js/views/${route}.js`;
    assert.ok(existsSync(new URL(file, root)), `${file} is missing`);
    assert.match(read(file), /export (async )?function mount\w*\(/, `${file} exports no mount function`);
  }
});

function precached() {
  const match = read('sw.js').match(/const CORE = \[([\s\S]*?)\];/);
  assert.ok(match, 'CORE list not found in sw.js');
  return [...match[1].matchAll(/'(\.\/[^']*)'/g)].map((m) => m[1]).filter((u) => u !== './');
}

test('every local file the service worker precaches exists', () => {
  // cache.addAll fails the whole install if one file is missing, which silently turns offline mode off.
  const local = precached();
  assert.ok(local.length > 0);
  for (const url of local) assert.ok(existsSync(new URL(url, root)), `sw.js precaches ${url}, which does not exist`);
});

test('the service worker precaches every module the app shell imports', () => {
  // Follows static and dynamic imports with a literal path from the two entry scripts (views are imported with a
  // template string, so they are saved as they are visited instead). If the home page imports a module that is
  // not precached, the app does not open offline until that module has been fetched once.
  const core = new Set(precached().map((u) => u.slice(2)));
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const m of read(file).matchAll(/(?:\bfrom|\bimport\s*\(?)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      walk(new URL(m[1], new URL(file, root)).href.slice(root.href.length));
    }
  };
  walk('js/boot.js');
  walk('js/main.js');
  for (const file of seen) assert.ok(core.has(file), `${file} is imported by the app shell but not in sw.js CORE`);
});
