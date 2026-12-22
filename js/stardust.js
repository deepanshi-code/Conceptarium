// Stardust: the home page's scroll story. A few thousand points of light turn behind the hero as a whirlpool;
// as the page scrolls they regroup into one concept after another (an atom, a DNA helix, ripples, a binary tree,
// a truss bridge) and finally scatter into a wide field of stars that stays behind the rest of the page. One draw
// call: every point has a "from" and a "to" position and the vertex shader blends them, so scrolling only changes
// a few numbers. The pointer does not disturb it.
// With "reduce motion" on, nothing drifts or swirls: the shapes simply change as the page is scrolled.
import * as THREE from 'three';
import { reduceMotion } from './motion.js';

const TAU = Math.PI * 2;

// Small repeatable random numbers, so the shapes look the same on every visit.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (rand) => (rand() + rand() + rand() - 1.5) / 1.5; // roughly -1..1, bunched at 0

/** Spreads n points along straight members ([x1,y1,z1,x2,y2,z2] each), in proportion to their lengths. */
function alongSegments(out, start, n, segs, rand, jitter) {
  const lens = segs.map((s) => Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2]));
  const total = lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) {
    let pick = rand() * total;
    let k = 0;
    while (k < segs.length - 1 && pick > lens[k]) pick -= lens[k++];
    const s = segs[k];
    const t = rand();
    const o = (start + i) * 3;
    out[o] = s[0] + (s[3] - s[0]) * t + gauss(rand) * jitter;
    out[o + 1] = s[1] + (s[4] - s[1]) * t + gauss(rand) * jitter;
    out[o + 2] = s[2] + (s[5] - s[2]) * t + gauss(rand) * jitter;
  }
}

// Each shape fills a Float32Array of n points, roughly inside a ball of radius 2.
const SHAPES = {
  // A whirlpool of light: short streaks of dust circling a dark centre with a bright rim. It lies flat here; the
  // layer tilts it and spins it about its own axis (see `tilt` and `spin`).
  vortex(n, rand) {
    const out = new Float32Array(n * 3);
    let i = 0;
    while (i < n) {
      const rim = rand() < 0.12;
      const r = rim ? 0.72 + Math.abs(gauss(rand)) * 0.07 : 0.78 + Math.pow(rand(), 1.6) * 3.6;
      const start = rand() * TAU;
      const arc = rim ? 0.5 : (0.12 + rand() * 0.5) / Math.sqrt(r); // inner streaks are longer, as if moving faster
      const run = Math.min(n - i, rim ? 6 : 4 + Math.floor(rand() * 9));
      const y = gauss(rand) * 0.035 * r;
      for (let k = 0; k < run; k++, i++) {
        const a = start + (k / run) * arc;
        out[i * 3] = Math.cos(a) * r;
        out[i * 3 + 1] = y;
        out[i * 3 + 2] = Math.sin(a) * r;
      }
    }
    return out;
  },
  // An atom: a nucleus and three tilted electron orbits, each with one bright electron.
  atom(n, rand) {
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x; let y; let z;
      if (rand() < 0.16) {
        const r = Math.cbrt(rand()) * 0.3;
        const u = rand() * 2 - 1;
        const a = rand() * TAU;
        const s = Math.sqrt(1 - u * u);
        x = r * s * Math.cos(a); y = r * u; z = r * s * Math.sin(a);
      } else {
        const ring = Math.floor(rand() * 3);
        const electron = rand() < 0.12;
        const a = electron ? 0.9 + ring * 2.1 + gauss(rand) * 0.05 : rand() * TAU;
        const w = electron ? 0.07 : 0.018;
        const px = Math.cos(a) * 1.85 + gauss(rand) * w;
        const py = Math.sin(a) * 0.62 + gauss(rand) * w;
        const pz = Math.sin(a) * 0.5 + gauss(rand) * w;
        const turn = ring * (Math.PI / 3);
        x = px * Math.cos(turn) - py * Math.sin(turn);
        y = px * Math.sin(turn) + py * Math.cos(turn);
        z = pz;
      }
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    }
    return out;
  },
  // A DNA double helix: two backbones joined by base-pair rungs.
  dna(n, rand) {
    const out = new Float32Array(n * 3);
    const turns = 2.4;
    const rungs = 26;
    for (let i = 0; i < n; i++) {
      let x; let y; let z;
      if (rand() < 0.62) {
        const t = rand();
        const a = t * turns * TAU + (rand() < 0.5 ? 0 : Math.PI);
        x = Math.cos(a) * 0.62 + gauss(rand) * 0.03;
        z = Math.sin(a) * 0.62 + gauss(rand) * 0.03;
        y = (t - 0.5) * 4 + gauss(rand) * 0.02;
      } else {
        const t = (Math.floor(rand() * rungs) + 0.5) / rungs;
        const a = t * turns * TAU;
        const along = (rand() * 2 - 1) * 0.6;
        x = Math.cos(a) * along; z = Math.sin(a) * along;
        y = (t - 0.5) * 4 + gauss(rand) * 0.012;
      }
      // Lean the helix a little so it does not look like a flat ladder.
      out[i * 3] = x + y * 0.22; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    }
    return out;
  },
  // Two wave sources and the interference pattern between them, seen at a slant.
  waves(n, rand) {
    const out = new Float32Array(n * 3);
    const tilt = 0.95;
    for (let i = 0; i < n; i++) {
      const x = (rand() * 2 - 1) * 2.3;
      const z = (rand() * 2 - 1) * 1.9;
      const d1 = Math.hypot(x + 0.8, z);
      const d2 = Math.hypot(x - 0.8, z);
      const y = 0.2 * (Math.sin(d1 * 6.5) / (1 + d1) + Math.sin(d2 * 6.5) / (1 + d2)) * 1.7;
      out[i * 3] = x;
      out[i * 3 + 1] = y * Math.cos(tilt) - z * Math.sin(tilt) * 0.75;
      out[i * 3 + 2] = y * Math.sin(tilt) + z * Math.cos(tilt);
    }
    return out;
  },
  // A balanced binary search tree, four levels deep: round nodes joined by edges.
  tree(n, rand) {
    const out = new Float32Array(n * 3);
    const nodes = [];
    const edges = [];
    const levels = 4;
    for (let d = 0; d < levels; d++) {
      for (let k = 0; k < 2 ** d; k++) {
        const x = ((k + 0.5) / 2 ** d - 0.5) * 3.7;
        const y = 1.55 - d * 1.03;
        nodes.push([x, y]);
        if (d > 0) {
          const parent = nodes[2 ** (d - 1) - 1 + Math.floor(k / 2)];
          edges.push([parent[0], parent[1], 0, x, y, 0]);
        }
      }
    }
    const inNodes = Math.round(n * 0.58);
    for (let i = 0; i < inNodes; i++) {
      const node = nodes[Math.floor(rand() * nodes.length)];
      // Points on a small sphere shell: reads as a ring from the front, a ball when it turns.
      const u = rand() * 2 - 1;
      const a = rand() * TAU;
      const s = Math.sqrt(1 - u * u);
      const r = 0.17 * (0.9 + rand() * 0.1);
      out[i * 3] = node[0] + r * s * Math.cos(a);
      out[i * 3 + 1] = node[1] + r * u;
      out[i * 3 + 2] = r * s * Math.sin(a);
    }
    alongSegments(out, inNodes, n - inNodes, edges, rand, 0.012);
    return out;
  },
  // A truss bridge: two triangulated side frames, joined across the top and the deck.
  truss(n, rand) {
    const out = new Float32Array(n * 3);
    const panels = 6;
    const half = 2.3;
    const h = 0.85;
    const w = 0.42;
    const y0 = -0.45;
    const segs = [];
    const bx = (i) => -half + (i / panels) * 2 * half;
    for (const z of [-w, w]) {
      for (let i = 0; i < panels; i++) {
        segs.push([bx(i), y0, z, bx(i + 1), y0, z]); // bottom chord
        const mid = (bx(i) + bx(i + 1)) / 2;
        segs.push([bx(i), y0, z, mid, y0 + h, z], [mid, y0 + h, z, bx(i + 1), y0, z]); // diagonals
        if (i < panels - 1) segs.push([mid, y0 + h, z, mid + (2 * half) / panels, y0 + h, z]); // top chord
      }
    }
    for (let i = 0; i <= panels; i++) segs.push([bx(i), y0, -w, bx(i), y0, w]); // deck beams
    for (let i = 0; i < panels; i++) {
      const mid = (bx(i) + bx(i + 1)) / 2;
      segs.push([mid, y0 + h, -w, mid, y0 + h, w]); // top bracing
    }
    alongSegments(out, 0, n, segs, rand, 0.012);
    return out;
  },
  // Stars thrown wide: the last shape, as the story hands over to the concept sky.
  scatter(n, rand) {
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rand() * 2 - 1;
      const a = rand() * TAU;
      const s = Math.sqrt(1 - u * u);
      const r = 3.5 + rand() * 7;
      out[i * 3] = r * s * Math.cos(a) * 1.6;
      out[i * 3 + 1] = r * u;
      out[i * 3 + 2] = r * s * Math.sin(a) * 0.45 - 4; // kept well back: a point near the camera is a big soft blob
    }
    return out;
  },
};

const VERT = `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec4 aRnd;
uniform float uMix;
uniform float uTime;
uniform float uSize;
uniform float uCalm;
varying float vTint;
varying float vBlend;
varying float vSpark;

void main() {
  // Each point leaves at its own moment, so a shape dissolves and forms instead of sliding as one block.
  float t = clamp(uMix * 1.5 - aRnd.x * 0.5, 0.0, 1.0);
  float e = t * t * (3.0 - 2.0 * t);
  vec3 p = mix(aFrom, aTo, e);

  // In flight, points swirl off their straight path; settled, they only shimmer.
  float flight = sin(e * 3.14159265);
  vec3 swirl = vec3(
    sin(aRnd.y * 6.2832 + uTime * 0.55 + p.y * 1.3),
    cos(aRnd.z * 6.2832 + uTime * 0.45 + p.x * 1.1),
    sin(aRnd.w * 6.2832 + uTime * 0.65 + p.z * 1.2));
  p += swirl * flight * 1.05 * uCalm;
  p += 0.014 * uCalm * vec3(sin(uTime * 1.3 + aRnd.y * 40.0), cos(uTime * 1.1 + aRnd.z * 40.0), sin(uTime * 0.9 + aRnd.w * 40.0));

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vSpark = 0.72 + 0.28 * sin(uTime * (1.2 + aRnd.y * 2.2) + aRnd.z * 40.0) * uCalm;
  gl_PointSize = uSize * (0.55 + aRnd.w * 0.9) * (1.0 + flight * 0.5) / -mv.z;
  vTint = aRnd.z;
  vBlend = e;
}`;

const FRAG = `
precision mediump float;
uniform vec3 uColFrom;
uniform vec3 uColTo;
uniform float uAlpha;
varying float vTint;
varying float vBlend;
varying float vSpark;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0;
  if (d > 1.0) discard;
  float a = (1.0 - d);
  a *= a;
  // Most points take the concept's colour; the rest stay starlight white, rose or lavender.
  vec3 concept = mix(uColFrom, uColTo, vBlend);
  vec3 star = vTint < 0.5 ? vec3(1.0) : (vTint < 0.75 ? vec3(0.94, 0.66, 0.76) : vec3(0.76, 0.69, 1.0));
  vec3 col = mix(concept, star, step(0.62, fract(vTint * 7.0)));
  gl_FragColor = vec4(col, a * uAlpha * vSpark);
}`;

/**
 * Builds the stardust layer inside `layer` (a sticky, viewport-sized box). `stops()` returns the scroll positions
 * (in pixels, ascending) at which each entry of `scenes` is fully formed; `scenes[i]` is { shape, color, side }
 * plus, optionally, scale, reach, lift, liftNarrow, spin and tilt (see `place` and `turn` below).
 * One more shape, the scatter, is added after the last stop automatically.
 * Returns { dispose, refresh } (call refresh when the layout changes), or null when WebGL is not available.
 */
export function buildStardust(layer, { scrollEl, scenes, stops }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  const narrow = () => layer.clientWidth < 820;
  // Phones and tablets get a lighter layer: fewer points, fewer pixels and half the frame rate while it idles.
  // Their GPUs share memory with the page, so a full-screen layer redrawn 60 times a second makes scrolling the
  // rest of the page stutter. (On every screen, drawing stops once the dust has settled into the still backdrop
  // behind the catalog.)
  const lite = narrow() || window.matchMedia('(pointer: coarse)').matches;
  const count = lite ? 4500 : 15000;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.5));
  renderer.setClearColor(0x000000, 0);
  layer.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
  camera.position.set(0, 0, 8);

  const all = [...scenes, { shape: 'scatter', color: '#ffffff', side: 0 }];
  const clouds = all.map((s, i) => {
    const cloud = SHAPES[s.shape](count, rng(9001 + i * 77));
    // Every concept shape keeps a loose halo of dust round it (one point in ten), which gives it depth.
    if (s.shape !== 'vortex' && s.shape !== 'scatter') {
      const rand = rng(555 + i);
      for (let k = 0; k < count; k += 10) {
        cloud[k * 3] = gauss(rand) * 2.9;
        cloud[k * 3 + 1] = gauss(rand) * 2.3;
        cloud[k * 3 + 2] = gauss(rand) * 2.2 - 0.6;
      }
    }
    return cloud;
  });
  const colors = all.map((s) => new THREE.Color(s.color));

  const rand = rng(424242);
  const rnd = new Float32Array(count * 4);
  for (let i = 0; i < rnd.length; i++) rnd[i] = rand();
  const geometry = new THREE.BufferGeometry();
  const from = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const to = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); // unused; Three needs it
  geometry.setAttribute('aFrom', from);
  geometry.setAttribute('aTo', to);
  geometry.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
  const uniforms = {
    uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: 30 }, uAlpha: { value: 1 }, uCalm: { value: 1 },
    uColFrom: { value: new THREE.Color() }, uColTo: { value: new THREE.Color() },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  // Where a shape sits: beside the text on wide screens (side: 1 right, -1 left), above it on phones.
  let halfW = 4;
  // A scene may also give its own size (`scale`), how far out it sits (`reach`, 0 centre to 1 screen edge) and its
  // height on screen (`lift` on wide screens, `liftNarrow` on phones, in scene units).
  const place = ({ side, scale = 1, reach = 0.44, lift = 0.05, liftNarrow = 1.05 }) => (narrow()
    ? { x: 0, y: liftNarrow, s: Math.min(0.62, halfW / 2.75) * Math.max(1, scale) } // phones never shrink a shape further
    : { x: side * Math.min(halfW * reach, 4.2), y: lift, s: Math.min(1, halfW / 4.2) * scale });
  // How a scene is turned: most sway gently from side to side; one with `spin` turns steadily about its own axis,
  // leaning towards the viewer by `tilt`.
  const turn = ({ spin = false, tilt = 0 }, time, calm) => ({ x: tilt, y: spin ? time * 0.07 : (calm ? Math.sin(time * 0.28) * 0.5 : 0.35) });

  let stopList = [];
  let pair = -1;
  const setPair = (i) => {
    if (i === pair) return;
    pair = i;
    from.array.set(clouds[i]);
    to.array.set(clouds[i + 1]);
    from.needsUpdate = true;
    to.needsUpdate = true;
    uniforms.uColFrom.value.copy(colors[i]);
    uniforms.uColTo.value.copy(colors[i + 1]);
  };

  // The scroll position as "which shape, and how far towards the next one".
  const target = { i: 0, t: 0 };
  const readScroll = () => {
    const y = scrollEl.scrollTop;
    let i = 0;
    while (i < stopList.length - 2 && y >= stopList[i + 1]) i++;
    const span = Math.max(1, stopList[i + 1] - stopList[i]);
    target.i = i;
    // A shape holds while its text is near the middle of the screen, then changes in the gap between sections.
    const raw = Math.min(1, Math.max(0, (y - stopList[i]) / span));
    target.t = Math.min(1, Math.max(0, (raw - 0.18) / 0.64));
  };

  let shown = 0; // the eased position along the whole story: shape index + blend
  let raf = 0;
  let last = 0;
  let running = false;

  const draw = (now) => {
    raf = 0;
    // Frame rate: never more than a 60 Hz screen would ask for (a 144 Hz laptop screen would otherwise redraw this
    // full-screen layer 144 times a second). Phones drop to about 30 while the dust only shimmers in place, and
    // run at the full rate while it is re-forming, which is when the eye follows it.
    const moving = Math.abs(target.i + target.t - shown) > 0.002;
    if (now - last < (lite && !moving ? 30 : 12)) { raf = requestAnimationFrame(draw); return; }
    const dt = Math.min(0.07, (now - last) / 1000 || 0);
    last = now;
    const calm = reduceMotion.matches ? 0 : 1;
    const goal = target.i + target.t;
    // Slow on purpose: the dust takes a couple of seconds to re-form, so the change itself can be watched.
    // A long jump (a link to the catalog, say) catches up faster, so the dust is not left flying over the text.
    shown = calm ? shown + (goal - shown) * Math.min(1, dt * 1.5 * Math.max(1, Math.abs(goal - shown))) : goal;
    if (Math.abs(goal - shown) < 0.002) shown = goal;
    const i = Math.min(all.length - 2, Math.floor(shown));
    const mix = Math.min(1, shown - i);
    setPair(i);
    uniforms.uMix.value = mix;
    uniforms.uCalm.value = calm;
    if (calm) uniforms.uTime.value += dt;

    const a = place(all[i]);
    const b = place(all[i + 1]);
    const e = mix * mix * (3 - 2 * mix);
    points.position.set(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, 0);
    points.scale.setScalar(a.s + (b.s - a.s) * e);
    const ra = turn(all[i], uniforms.uTime.value, calm);
    const rb = turn(all[i + 1], uniforms.uTime.value, calm);
    points.rotation.set(ra.x + (rb.x - ra.x) * e, ra.y + (rb.y - ra.y) * e, 0);
    // The scattered field is only a backdrop for the sections below, so it is dimmer than the shapes.
    uniforms.uAlpha.value = i === all.length - 2 ? 1 - e * (lite ? 0.8 : 0.5) : 1; // fainter on small screens, where it sits right behind the text

    renderer.render(scene, camera);
    const settled = shown === goal && goal >= all.length - 1; // the still backdrop behind the catalog: nothing left to animate
    if (running && !settled && (calm || shown !== goal)) raf = requestAnimationFrame(draw);
  };
  const kick = () => { if (running && !raf) { last = performance.now(); raf = requestAnimationFrame(draw); } };

  const resize = () => {
    const w = Math.max(1, layer.clientWidth);
    const h = Math.max(1, layer.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    halfW = 8 * Math.tan(THREE.MathUtils.degToRad(20)) * camera.aspect;
    uniforms.uSize.value = h * renderer.getPixelRatio() * 0.043;
    stopList = stops();
    stopList.push(stopList[stopList.length - 1] + h); // the scatter finishes one screen after the last shape
    readScroll();
    kick();
  };
  const sizeWatch = new ResizeObserver(resize);
  sizeWatch.observe(layer);

  const onScroll = () => { readScroll(); kick(); };
  scrollEl.addEventListener('scroll', onScroll, { passive: true });

  // Draw only while the layer is on screen and the tab is visible.
  let onScreen = false;
  const sync = () => {
    const want = onScreen && !document.hidden;
    if (want === running) return;
    running = want;
    if (running) kick(); else { cancelAnimationFrame(raf); raf = 0; }
  };
  const viewWatch = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }, { root: scrollEl });
  viewWatch.observe(layer);
  document.addEventListener('visibilitychange', sync);
  reduceMotion.addEventListener('change', kick);

  resize();
  shown = target.i + target.t;

  return {
    refresh: resize,
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      sizeWatch.disconnect();
      viewWatch.disconnect();
      scrollEl.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', sync);
      reduceMotion.removeEventListener('change', kick);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
