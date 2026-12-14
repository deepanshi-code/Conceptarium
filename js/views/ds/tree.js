// Tab: binary search tree with AVL balancing, optionally compared against a plain BST beside it.
import * as avl from '../../ds/avl.js';
import { readInts, randomInts, stat, many, manyHint } from './common.js';

const X_GAP = 1.1;
const Y_GAP = 1.5;
const PAIR_GAP = 1.5; // space between the AVL tree and the plain BST on each side of x = 0

export const treeTab = {
  key: 'tree',
  label: 'BST / AVL',
  view: [0, 0.15, 1], // almost head-on, so the two trees side by side never hide each other
  intro: 'A <b>binary search tree</b> keeps smaller keys on the left and larger on the right, so search takes <em>height</em> steps. An <b>AVL tree</b> rotates after each change to keep the height near log₂ n. The number above each node is its <b>balance factor</b>, and the bar behind it is its <b>subtree height</b>.',

  mount(ctx) {
    let tree = avl.createTree();
    let plain = avl.createTree();

    ctx.controls.innerHTML = `
      <div class="op-inputs">
        <label>Keys <input type="text" autocomplete="off" spellcheck="false" placeholder="e.g. 5, 12, 8" data-key value="25"></label>
      </div>
      <div class="op-group">
        <button class="btn small" data-op="insert">Insert</button>
        <button class="btn small" data-op="remove">Delete</button>
        <button class="btn small" data-op="search">Search</button>
      </div>
      <div class="op-group">
        <button class="btn small secondary" data-op="sorted">Insert 1…7 in order</button>
        <button class="btn small secondary" data-op="random">Insert 8 random</button>
        <button class="btn small secondary" data-op="reset">Clear</button>
      </div>
      <label class="check"><input type="checkbox" data-compare checked> Show a plain BST beside it (same keys, no balancing)</label>
    `;
    const $ = (sel) => ctx.controls.querySelector(sel);
    const compare = () => $('[data-compare]').checked;

    const toFrames = (frames) => frames.map((f) => ({ message: f.message, layout: layout(f.tree, f.highlight, compare() ? avl.snapshot(plain.root) : null) }));

    function apply(op, key) {
      if (op === 'insert') {
        avl.insert(plain, key, { balance: false });
        return avl.insert(tree, key);
      }
      if (op === 'remove') {
        avl.remove(plain, key, { balance: false });
        return avl.remove(tree, key);
      }
      return avl.search(tree, key);
    }

    // Several inserts in a row: replay them as one long animation.
    function batch(keys) {
      const frames = [];
      for (const k of keys) frames.push(...apply('insert', k).map((f) => ({ ...f, message: `<small>[insert ${k}]</small> ${f.message}` })));
      return frames;
    }

    ctx.controls.querySelectorAll('[data-op]').forEach((btn) => btn.addEventListener('click', () => {
      const op = btn.dataset.op;
      let frames;
      if (op === 'reset') {
        tree = avl.createTree();
        plain = avl.createTree();
        frames = [{ tree: null, highlight: {}, message: 'Empty tree.' }];
      } else if (op === 'sorted') {
        tree = avl.createTree();
        plain = avl.createTree();
        frames = batch([1, 2, 3, 4, 5, 6, 7]);
        frames.push({ tree: avl.snapshot(tree.root), highlight: {}, message: `Sorted input turns the plain BST into a <b>linked list</b> of height ${avl.treeHeight(plain.root)}. The AVL tree has height ${avl.treeHeight(tree.root)}. Search is O(n) vs O(log n).` });
      } else if (op === 'random') {
        frames = batch(randomInts(8, 99, inorderKeys(tree.root)));
      } else {
        const keys = readInts($('[data-key]'));
        if (!keys) return ctx.say(manyHint());
        frames = many(op === 'remove' ? 'delete' : op, keys, (k) => apply(op, k));
      }
      ctx.run(toFrames(frames));
      renderStats();
    }));
    $('[data-compare]').addEventListener('change', () => ctx.redraw(layout(avl.snapshot(tree.root), {}, compare() ? avl.snapshot(plain.root) : null)));

    // Click a node in the AVL tree: search for its key (and leave it in the box, ready for Delete).
    ctx.onNodeClick = (id) => {
      const find = (n) => (!n ? null : n.id === id ? n : find(n.left) ?? find(n.right));
      const node = find(tree.root);
      if (!node) return;
      $('[data-key]').value = node.key;
      ctx.run(toFrames(avl.search(tree, node.key)));
    };

    function renderStats() {
      const n = avl.size(tree.root);
      ctx.setStats(`
        ${stat('Keys', n)}
        ${stat('AVL height', avl.treeHeight(tree.root))}
        ${stat('Plain BST height', avl.treeHeight(plain.root))}
        ${stat('Best possible ⌈log₂(n+1)⌉', n ? Math.ceil(Math.log2(n + 1)) : 0)}
        <p class="hint">An AVL tree’s height is at most about 1.44 log₂ n, so search, insert and delete are all O(log n).</p>`);
    }

    tree = avl.createTree();
    plain = avl.createTree();
    ctx.history({
      save: () => structuredClone({ tree, plain }),
      load: (s) => {
        ({ tree, plain } = structuredClone(s));
        renderStats();
        return layout(avl.snapshot(tree.root), {}, compare() ? avl.snapshot(plain.root) : null);
      },
    });
    const start = batch([40, 20, 60, 10, 30]);
    ctx.run(toFrames([{ ...start.at(-1), highlight: {}, message:'A small balanced tree. Try inserting 5, then 3: watch the rotation.' }]));
    renderStats();
  },
};

function inorderKeys(n, out = []) {
  if (n) {
    inorderKeys(n.left, out);
    out.push(n.key);
    inorderKeys(n.right, out);
  }
  return out;
}

function layoutTree(snap, { prefix, x0 = 0, z, highlight, color, details }) {
  const nodes = [];
  const edges = [];
  const items = [];
  let order = 0;
  let root = null;
  (function walk(n, depth) {
    if (!n) return 0;
    const item = { n, depth };
    const hl = walk(n.left, depth + 1);
    item.x = order++;
    items.push(item);
    const hr = walk(n.right, depth + 1);
    item.height = 1 + Math.max(hl, hr);
    item.bf = hl - hr;
    return item.height;
  })(snap, 0);

  for (const it of items) {
    const bad = Math.abs(it.bf) > 1;
    const pos = [x0 + (it.x - (items.length - 1) / 2) * X_GAP, 5 - it.depth * Y_GAP, z];
    if (it.depth === 0) root = pos;
    nodes.push({
      id: prefix + it.n.id,
      kind: 'ball',
      size: 0.36,
      pos,
      label: it.n.key,
      tag: details ? `<span class="bf${bad ? ' bad' : ''}">${it.bf > 0 ? '+' : ''}${it.bf}</span>` : null,
      pillar: details ? it.height * 0.45 : null,
      color,
      state: highlight[it.n.id],
    });
    for (const child of [it.n.left, it.n.right]) if (child) edges.push({ from: prefix + it.n.id, to: prefix + child.id, color: 0x55607a });
  }
  return { nodes, edges, root: root ?? [x0, 5, z] };
}

// Width of a tree laid out by layoutTree: one X_GAP per in-order slot.
const treeWidth = (snap) => Math.max(0, avl.size(snap) - 1) * X_GAP;

function layout(snap, highlight, plainSnap) {
  if (!plainSnap) return layoutTree(snap, { prefix: '', z: 0, highlight, color: 0x3a5a8c, details: true });
  // Side by side in one plane, recomputed every time: sorted input turns the plain BST into a long chain.
  const main = layoutTree(snap, { prefix: '', x0: -(treeWidth(snap) / 2 + PAIR_GAP), z: 0, highlight, color: 0x3a5a8c, details: true });
  const other = layoutTree(plainSnap, { prefix: 'bst-', x0: treeWidth(plainSnap) / 2 + PAIR_GAP, z: 0, highlight: {}, color: 0x4a4f63, details: false });
  // Each caption sits above its own tree's root, so it always names the right tree.
  const caption = ([x, y, z]) => [x, y + 1.3, z];
  const labels = [
    { id: 'lbl-avl', kind: 'marker', pos: caption(main.root), label: 'AVL tree' },
    { id: 'lbl-bst', kind: 'marker', pos: caption(other.root), label: 'Plain BST' },
  ];
  return { nodes: [...main.nodes, ...other.nodes, ...labels], edges: [...main.edges, ...other.edges] };
}
