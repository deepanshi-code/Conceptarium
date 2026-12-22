// Shared 3D stage: renderer, cameras, orbit controls, axes, labels and a render loop.
// Every visualization mounts one stage and disposes it when the user navigates away.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export const COLORS = {
  x: 0xff5c5c,
  y: 0x5cdb7f,
  z: 0x5c9dff,
  accent: 0xffc845,
  muted: 0x8892a6,
};

// Stages by container element, so shared UI (the view toolbar) can reach the stage of the current view.
const registry = new WeakMap();
export const stageFor = (container) => registry.get(container);

// maxPixelRatio caps the render resolution (soft backdrops don't need retina pixels); maxFps caps the frame rate
// (without it, a stage draws at most about 60 to 72 times a second, however fast the screen is);
// staticLabels: the labels only move with the camera, so they are re-laid-out only when the camera moves.
export function createStage(container, { cameraPosition = [4, 3.5, 5], axisLength = 3.5, axes = true, grid = true, maxPixelRatio = 1.75, maxFps = 0, staticLabels = false } = {}) {
  // Transparent canvas: the page's aurora shows behind every 3D scene.
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  // Start sharp; the frame loop steps the resolution down if this machine can't keep up (see below).
  // Phones have three device pixels per CSS pixel; drawing a smoothed 3D scene at more than 1.5 of them costs their
  // graphics chip a great deal and cannot be told apart at arm's length.
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  let pixelRatio = Math.min(window.devicePixelRatio, coarse ? Math.min(maxPixelRatio, 1.5) : maxPixelRatio);
  renderer.setPixelRatio(pixelRatio);
  renderer.localClippingEnabled = true; // per-material clipping planes, used to cut solids open
  container.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'label-layer';
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.background = null;

  const perspective = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
  perspective.position.set(...cameraPosition);
  const orthographic = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 200);
  let camera = perspective;

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(5, 8, 6);
  scene.add(sun);

  if (grid) scene.add(new THREE.GridHelper(10, 20, 0x3e4579, 0x2a305e));
  if (axes) scene.add(createAxes(axisLength));

  // Views pick their camera for a landscape screen. A fixed vertical field of view would crop the sides on a
  // portrait phone, so when the viewport is narrower than REF_ASPECT the vertical fov widens until the horizontal
  // view matches what REF_ASPECT shows. Camera position (and so the user's zoom and orbit) is left alone.
  // REF_ASPECT is just under the narrowest desktop viewport (about 1.37 at 1280x720 beside the panel), so desktop
  // framing is exactly as the views were designed and only narrower screens are corrected.
  let baseFov = 50;
  const REF_ASPECT = 1.35;
  const MAX_FOV = 80; // beyond this the perspective distorts badly; dolly back instead
  let dolly = 1; // how far the camera has been pushed back (as a distance factor) to make up for the fov cap

  function applyFov() {
    const a = perspective.aspect;
    let fov = baseFov;
    let needDolly = 1;
    if (a < REF_ASPECT) {
      const tanBase = Math.tan(THREE.MathUtils.degToRad(baseFov / 2));
      const wanted = THREE.MathUtils.radToDeg(2 * Math.atan((tanBase * REF_ASPECT) / a));
      fov = Math.min(MAX_FOV, wanted);
      // Past the cap, move the camera back by the rest of the ratio so the scene still fits.
      if (wanted > MAX_FOV) needDolly = Math.tan(THREE.MathUtils.degToRad(wanted / 2)) / Math.tan(THREE.MathUtils.degToRad(MAX_FOV / 2));
    }
    perspective.fov = fov;
    perspective.updateProjectionMatrix();
    if (Math.abs(needDolly - dolly) > 1e-3) {
      // Scale the camera's distance to the target by the change in the needed dolly, so repeated resizes
      // (rotating the phone back and forth) don't keep pushing it further away.
      const offset = perspective.position.clone().sub(controls.target).multiplyScalar(needDolly / dolly);
      perspective.position.copy(controls.target).add(offset);
      dolly = needDolly;
    }
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    perspective.aspect = w / h;
    applyFov();
    updateOrthoFrustum();
  }

  // Size the orthographic frustum so switching cameras keeps the object roughly the same size.
  function updateOrthoFrustum() {
    const { clientWidth: w, clientHeight: h } = container;
    const dist = camera.position.distanceTo(controls.target);
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(perspective.fov / 2));
    const halfW = halfH * (w / h || 1);
    orthographic.left = -halfW;
    orthographic.right = halfW;
    orthographic.top = halfH;
    orthographic.bottom = -halfH;
    orthographic.updateProjectionMatrix();
  }

  function setProjection(mode) {
    const next = mode === 'orthographic' ? orthographic : perspective;
    if (next === camera) return;
    next.position.copy(camera.position);
    next.quaternion.copy(camera.quaternion);
    if (next === orthographic) {
      updateOrthoFrustum();
      orthographic.zoom = 1;
      orthographic.updateProjectionMatrix();
    }
    camera = next;
    controls.object = camera;
    controls.update();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  // Skip rendering while the stage is scrolled out of view (the home page has two skies) or the tab is hidden.
  let onScreen = true;
  const visibility = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; });
  visibility.observe(container);

  // "Home" camera pose for the Reset view button: whatever the view set up when it mounted.
  let home = null;
  let homeMove = null;

  const frameCallbacks = [];
  const clock = new THREE.Clock();
  // Start the clock now: an unstarted Clock's first getDelta() returns 0, and a frame with dt = 0 makes
  // simulations that divide by dt (the PID drone's derivative term) produce NaN.
  clock.start();
  let slowFrames = 0;
  let sinceFrame = 0;
  let lastLabelKey = '';
  let warmed = false;
  // Fast screens (120, 144, 240 Hz) ask for a frame far more often than a model needs: drawing every one of them
  // keeps the processor and the graphics chip busy for nothing and makes the rest of the page stutter. 12 ms lets
  // every frame through at 60 Hz and every second one at 120 and 144 Hz (60 and 72 frames a second).
  const minFrame = maxFps ? 1 / maxFps - 0.002 : 0.012;
  renderer.setAnimationLoop(() => {
    // Nothing to draw while scrolled away, in a background tab, or under the full-screen welcome intro.
    if (!onScreen || document.hidden || document.body.classList.contains('welcome-open')) {
      clock.getDelta();
      // But prepare the scene once (compile its shaders) while nobody is looking: otherwise that work happens the
      // moment it scrolls into view and freezes the page mid-scroll (the home page's concept sky).
      if (!warmed && scene.children.length && !document.hidden) { warmed = true; renderer.compile(scene, camera); }
      return;
    }
    warmed = true;
    sinceFrame += clock.getDelta();
    if (sinceFrame <= 0 || sinceFrame < minFrame) return; // never hand a frame callback dt = 0
    // Clamp dt so a long pause (tab switch, GC hiccup) doesn't make animations jump.
    const dt = Math.min(sinceFrame, 1 / 20);
    sinceFrame = 0;
    // Adaptive resolution: after ~1 s of frames slower than 40 fps, render fewer pixels.
    slowFrames = dt > 1 / 40 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    if (slowFrames > 60 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio - 0.5);
      renderer.setPixelRatio(pixelRatio);
      resize();
      slowFrames = 0;
    }
    for (const fn of frameCallbacks) fn(dt);
    if (homeMove) {
      homeMove.k = Math.min(1, homeMove.k + dt * 1.6);
      const e = homeMove.k * homeMove.k * (3 - 2 * homeMove.k);
      camera.position.lerpVectors(homeMove.from, home.position, e);
      controls.target.lerpVectors(homeMove.fromTarget, home.target, e);
      if (homeMove.k === 1) homeMove = null;
    }
    controls.update();
    renderer.render(scene, camera);
    if (staticLabels) {
      const key = camera.matrixWorld.elements.join() + camera.projectionMatrix.elements[0] + labelRenderer.domElement.clientWidth;
      if (key === lastLabelKey) return;
      lastLabelKey = key;
    }
    labelRenderer.render(scene, camera);
  });

  const api = {
    scene,
    controls,
    container,
    canvas: renderer.domElement,
    get camera() { return camera; },
    setProjection,
    /** Set the landscape field of view; portrait screens still get the widening from applyFov on top. */
    setFov(fov) {
      baseFov = fov;
      applyFov();
      if (camera === orthographic) updateOrthoFrustum();
    },
    onFrame(fn) { frameCallbacks.push(fn); },
    saveHome() {
      home = { position: camera.position.clone(), target: controls.target.clone() };
    },
    resetView() {
      if (home) homeMove = { from: camera.position.clone(), fromTarget: controls.target.clone(), k: 0 };
    },
    /** PNG of the current frame (3D only; HTML labels are not part of the canvas). */
    snapshot() {
      // Screenshots get a solid background (the live view is transparent over the page's aurora).
      const before = scene.background;
      scene.background = new THREE.Color(0x12173c);
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      scene.background = before;
      return url;
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      visibility.disconnect();
      controls.dispose();
      scene.traverse((obj) => {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          // Materials don't dispose their textures (label sprites, canvas textures), so free those too.
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose();
        });
      });
      renderer.dispose();
      // Release the WebGL context right away: browsers cap live contexts (about 16), and fast navigation
      // would otherwise hit "Too many active WebGL contexts" before garbage collection frees old ones.
      renderer.forceContextLoss();
      registry.delete(container);
      container.replaceChildren();
    },
  };
  registry.set(container, api);
  return api;
}

function createAxes(length) {
  const group = new THREE.Group();
  const axes = [
    ['x', new THREE.Vector3(1, 0, 0), COLORS.x],
    ['y', new THREE.Vector3(0, 1, 0), COLORS.y],
    ['z', new THREE.Vector3(0, 0, 1), COLORS.z],
  ];
  for (const [name, dir, color] of axes) {
    const geom = new THREE.BufferGeometry().setFromPoints([
      dir.clone().multiplyScalar(-length),
      dir.clone().multiplyScalar(length),
    ]);
    const line = new THREE.Line(geom, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45 }));
    group.add(line);
    group.add(makeLabel(name, dir.clone().multiplyScalar(length + 0.25), color));
  }
  return group;
}

export function makeLabel(text, position, color = 0xffffff, className = 'axis-label') {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  el.style.color = `#${new THREE.Color(color).getHexString()}`;
  const label = new CSS2DObject(el);
  label.position.copy(position);
  return label;
}

/**
 * Empty a group: dispose GPU resources and remove HTML labels. three.js only removes a label's element when the
 * label itself is removed, not when an ancestor group is, so nested labels would otherwise linger on screen.
 */
export function clearGroup(group) {
  group.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
    if (o.isCSS2DObject) o.element.remove();
  });
  group.clear();
}

/** Show or hide an object together with any HTML labels inside it (labels ignore their parents' visibility). */
export function setVisible(object, visible) {
  object.visible = visible;
  object.traverse((o) => {
    if (o.isCSS2DObject) o.visible = visible;
  });
}

// ArrowHelper breaks visually when its length is shorter than its head, so clamp the head
// and hide arrows that have collapsed to (almost) zero.
export function setArrow(arrow, vec) {
  const len = vec.length();
  arrow.visible = len > 1e-3;
  if (!arrow.visible) return;
  const head = Math.min(0.22, len * 0.35);
  arrow.setDirection(vec.clone().divideScalar(len));
  arrow.setLength(len, head, head * 0.55);
}
