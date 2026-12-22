// The home page skies. Two modes:
//  - 'hero': a night dome with northern lights and a glowing planet horizon that rises as the page scrolls;
//            nothing to click. (Not used by the home page at the moment.)
//  - 'map':  an orrery of subjects: constellations of concepts orbiting a core, drawn over the page's own sky.
//            Hover a star for its name, click to open it.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { CATALOG, SUBJECTS } from './catalog.js';
import { reduceMotion } from './motion.js';

const CAMERA_DIST = 18;
const MAP_DIST = 21;

export function buildSky(container, { mode = 'map', scrollEl = null } = {}) {
  // The hero sky is a soft backdrop whose nebula shaders run per pixel: a low resolution looks the same and costs
  // far less, and 30 frames a second is plenty. The map is small stars and text, so it is drawn at full sharpness.
  // On touch screens a finger on the sky must scroll the page, not turn the sky (it fills the screen's width, so
  // turning it would trap the scroll); a tap still opens a star.
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const stage = createStage(container, { cameraPosition: [0, 1.2, CAMERA_DIST], axes: false, grid: false, maxPixelRatio: mode === 'hero' ? 1 : (touch ? 1.5 : 2), maxFps: mode === 'hero' || touch ? 30 : 0, staticLabels: mode !== 'hero' });
  const { controls, scene: root } = stage;
  controls.target.set(0, 0.6, 0);
  controls.enableZoom = false;
  controls.enablePan = false;
  if (touch) { controls.enabled = false; controls.domElement.style.touchAction = 'pan-y'; }
  // Let people look around a little without flipping the sky over.
  controls.minAzimuthAngle = -0.45;
  controls.maxAzimuthAngle = 0.45;
  controls.minPolarAngle = 1.25;
  controls.maxPolarAngle = 1.75;

  if (mode === 'hero') {
    root.background = new THREE.Color(0x040616);
    const shaders = [buildDome(), ...buildAurora()];
    root.add(...shaders, buildStarfield());
    controls.enableRotate = false; // the hero is a backdrop; the page scrolls instead
    const planet = buildPlanet();
    // On tall, narrow screens the hero text runs lower, so sink the horizon a little further.
    if (container.clientWidth < 700) planet.baseY -= 5;
    planet.group.position.y = planet.baseY;
    root.add(planet.group);
    shaders.push(...planet.shaders);
    let rise = 0;
    stage.onFrame((dt) => {
      // With "reduce motion" on, the planet stays put at its horizon and the aurora holds still.
      if (reduceMotion.matches) {
        planet.group.position.y = planet.baseY;
        return;
      }
      // Scrolling down lifts the planet towards the centre, like rising over a horizon.
      const scrolled = scrollEl ? Math.min(1, scrollEl.scrollTop / Math.max(1, container.clientHeight)) : 0;
      rise += (scrolled - rise) * Math.min(1, dt * 6);
      planet.group.position.y = planet.baseY + rise * 7;
      planet.group.rotation.y += dt * 0.02;
      for (const mesh of shaders) mesh.material.uniforms.uTime.value += dt;
    });
    return stage;
  }

  // Map mode: an orrery of subjects. Each subject is a constellation that travels round a glowing core on one of
  // two tilted orbits (turning opposite ways), so near ones pass large and bright in front while far ones shrink
  // and dim behind. The page's own nebula and stardust show through: this scene has no backdrop of its own.
  const cam = stage.camera;
  cam.position.set(0, 0.4, MAP_DIST);
  controls.target.set(0, 0, 0);
  const narrow = container.clientWidth < 700;
  const halfH = MAP_DIST * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const halfW = halfH * (container.clientWidth / Math.max(1, container.clientHeight));
  const spread = narrow ? 0.7 : 1;
  // How far the orbits lean towards the viewer (nearer means lower on screen). A phone's frame is tall and
  // narrow, so there the orbits are seen much more from above and fill the height instead of the width.
  const TILT = narrow ? 1.05 : 0.5;
  const orbits = [
    { rx: Math.min(halfW * (narrow ? 0.42 : 0.34), 7), rz: narrow ? 5 : 4.2, speed: -0.075 },
    { rx: Math.min(halfW * (narrow ? 0.74 : 0.7), 15), rz: narrow ? 10.5 : 8, speed: 0.05 },
  ];
  const onOrbit = (orbit, a, out) => {
    const zr = Math.sin(a) * orbit.rz;
    return out.set(Math.cos(a) * orbit.rx, -zr * Math.sin(TILT), zr * Math.cos(TILT));
  };

  const sky = new THREE.Group();
  sky.position.y = narrow ? 0.4 : 1.1;
  root.add(sky);
  const glow = glowTexture();

  // The core, and a thin trail of dust along each orbit.
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xf0a9c2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  core.scale.setScalar(narrow ? 3 : 4.6);
  sky.add(core);
  const coreDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  coreDot.scale.setScalar(narrow ? 1 : 1.5);
  sky.add(coreDot);
  const tmp = new THREE.Vector3();
  for (const orbit of orbits) {
    const pos = [];
    for (let k = 0; k < 520; k++) {
      onOrbit(orbit, Math.random() * Math.PI * 2, tmp);
      pos.push(tmp.x + (Math.random() - 0.5) * 0.5, tmp.y + (Math.random() - 0.5) * 0.16, tmp.z + (Math.random() - 0.5) * 0.5);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    sky.add(new THREE.Points(geom, new THREE.PointsMaterial({ map: glow, color: 0xcbbcff, size: 0.16, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })));
  }

  // Subjects with the most concepts take the roomier outer orbit.
  const subjects = Object.entries(SUBJECTS)
    .map(([key, subject]) => ({ key, subject, members: CATALOG.filter((c) => c.subject === key) }))
    .filter((s) => s.members.length);
  const bySize = [...subjects].sort((a, b) => b.members.length - a.members.length);
  const outer = new Set(bySize.slice(0, Math.ceil(subjects.length * 0.6)).map((s) => s.key));
  const counts = [subjects.length - outer.size, outer.size];
  const placed = [0, 0];

  const stars = [];
  const clusters = subjects.map(({ key, subject, members }) => {
    const ring = outer.has(key) ? 1 : 0;
    const angle = (placed[ring]++ / counts[ring]) * Math.PI * 2 + ring * 0.4;
    const color = new THREE.Color(subject.color);
    const group = new THREE.Group();
    const radius = members.length === 1 ? 0 : (0.45 + 0.12 * members.length) * spread;
    const points = members.map((_, k) => {
      const a = angle + (k / members.length) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius * 0.8, Math.sin(k * 2.1) * 0.4);
    });
    const cluster = { key, ring, angle, group, color, radius, stars: [], line: null, label: null, depth: 0 };
    members.forEach((concept, k) => {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color(0xffffff), 0.45), transparent: true }));
      orb.position.copy(points[k]);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(1.2);
      orb.add(halo);
      orb.userData = { concept, subject, halo, cluster, phase: Math.random() * Math.PI * 2 };
      group.add(orb);
      cluster.stars.push(orb);
      stars.push(orb);
    });
    if (points.length > 1) {
      const loop = points.length > 2 ? [...points, points[0]] : points;
      cluster.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(loop), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.3 }));
      group.add(cluster.line);
    }
    cluster.label = textSprite(subject.name, subject.color, narrow ? 0.62 : 0.42);
    cluster.label.position.set(0, -(radius + 0.62), 0);
    group.add(cluster.label);
    sky.add(group);
    return cluster;
  });
  // The labels are drawn into small pictures; draw them again once the site's own font has arrived.
  document.fonts?.ready.then(() => { for (const c of clusters) c.label.userData.redraw(); });

  // One name tag follows whichever star the pointer is on.
  const tip = document.createElement('div');
  tip.className = 'sky-tip';
  tip.hidden = true;
  container.appendChild(tip);

  // Hover to highlight, click to open. Stars far away are tiny, so the nearest one within a thumb's reach counts.
  const canvas = container.querySelector('canvas');
  const mouse = { x: 0, y: 0, inside: false };
  let hovered = null;
  let downAt = null;
  const screenOf = (orb, out) => {
    orb.getWorldPosition(out).project(cam);
    out.x = (out.x * 0.5 + 0.5) * canvas.clientWidth;
    out.y = (-out.y * 0.5 + 0.5) * canvas.clientHeight;
    return out;
  };
  const pick = () => {
    if (!mouse.inside) return null;
    let best = null;
    let bestD = 26;
    for (const orb of stars) {
      screenOf(orb, tmp);
      const d = Math.hypot(tmp.x - mouse.x, tmp.y - mouse.y) - orb.userData.cluster.depth * 6; // near stars win ties
      if (d < bestD) { bestD = d; best = orb; }
    }
    return best;
  };
  const setHover = (hit) => {
    if (hit === hovered) return;
    hovered = hit;
    canvas.style.cursor = hovered ? 'pointer' : 'grab';
    tip.hidden = !hovered;
    if (hovered) {
      const { concept, subject } = hovered.userData;
      tip.style.setProperty('--c', subject.color);
      tip.innerHTML = `<small>${subject.name}</small><b>${concept.title}</b><span>${touch ? 'Tap again to open' : 'Click to open'} →</span>`;
    }
  };
  const track = (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    mouse.inside = true;
  };
  // A finger has no hover: the first tap on a star shows its name, a second tap on the same star opens it.
  let tapped = null;
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') track(e); });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') mouse.inside = false; });
  canvas.addEventListener('pointerdown', (e) => { track(e); downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    const finger = e.pointerType === 'touch';
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > (finger ? 12 : 5)) return;
    track(e);
    const hit = pick();
    if (finger && hit !== tapped) { tapped = hit; mouse.inside = Boolean(hit); return; }
    if (hit) location.hash = `#/${hit.userData.concept.path}`;
  });

  let time = 0;
  let flow = 1; // how fast the orbits turn: stopped while a star is picked, so it can be clicked
  stage.onFrame((dt) => {
    // With "reduce motion" on, the orbits stand still and the stars stop twinkling; hover and click still work.
    const still = reduceMotion.matches;
    if (!still) time += dt;
    setHover(pick());
    flow += ((still || hovered ? 0 : 1) - flow) * Math.min(1, dt * 4);
    core.material.opacity = 0.5 + (still ? 0 : 0.08 * Math.sin(time * 1.3));

    for (const c of clusters) {
      const orbit = orbits[c.ring];
      c.angle += orbit.speed * flow * dt;
      onOrbit(orbit, c.angle, c.group.position);
      c.depth = Math.sin(c.angle) * 0.5 + 0.5; // 0 at the back of the orbit, 1 at the front
      const lit = hovered ? (hovered.userData.cluster === c ? 1 : 0.75) : 1;
      const fade = (0.6 + 0.4 * c.depth) * lit;
      if (c.line) c.line.material.opacity = (hovered?.userData.cluster === c ? 0.9 : 0.32) * fade;
      c.label.material.opacity = Math.min(1, 0.62 + 0.5 * c.depth) * lit;
      for (const orb of c.stars) {
        const { halo, phase } = orb.userData;
        orb.material.opacity = Math.min(1, fade + 0.15);
        halo.material.opacity = fade;
        const twinkle = still ? 1.2 : 1.2 + 0.2 * Math.sin(time * 2 + phase);
        const target = orb === hovered ? 1.15 : 1;
        if (Math.abs(orb.scale.x - target) > 0.001) orb.scale.setScalar(THREE.MathUtils.lerp(orb.scale.x, target, 0.2));
        halo.scale.setScalar(twinkle);
      }
    }
    if (hovered) {
      screenOf(hovered, tmp);
      tip.style.transform = `translate(${Math.round(tmp.x)}px, ${Math.round(tmp.y)}px) translate(-50%, calc(-100% - 16px))`;
    }
  });
  return {
    dispose() {
      tip.remove();
      stage.dispose();
    },
  };
}

// A subject's name as a small picture that always faces the viewer (no HTML to lay out while the orbits turn).
function textSprite(text, color, height) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const size = 64;
  const label = text.toUpperCase();
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  const redraw = () => {
    const font = `600 ${size}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    ctx.font = font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '10px';
    const width = Math.ceil(ctx.measureText(label).width) + 24;
    canvas.width = width;
    canvas.height = size * 1.6;
    ctx.font = font; // resizing a canvas resets its settings
    if ('letterSpacing' in ctx) ctx.letterSpacing = '10px';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = color;
    ctx.fillText(label, 12, canvas.height / 2);
    texture.needsUpdate = true;
    sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  };
  redraw();
  sprite.userData.redraw = redraw;
  return sprite;
}

// A huge planet below the view whose sunlit rim shows as a glowing arc at the bottom of the hero:
// purple on the left, white at the top, cyan on the right. An outer shell adds the soft atmosphere halo.
// Placement: with the camera at y = 1.2 looking level, a radius-60 sphere centred 78 units lower and
// 43 units ahead has its top edge about 19° below the view centre, i.e. near the bottom of the hero.
function buildPlanet() {
  const R = 60;
  const rimColor = /* glsl */ `
    vec3 rimColor(float x) {
      float t = x * 0.5 + 0.5;
      vec3 purple = vec3(0.62, 0.30, 1.0);
      vec3 white = vec3(0.95, 0.93, 1.0);
      vec3 cyan = vec3(0.25, 0.85, 1.0);
      return mix(mix(purple, white, smoothstep(0.2, 0.5, t)), cyan, smoothstep(0.5, 0.85, t));
    }`;
  const vertex = /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vView;
    varying vec3 vWorldNormal;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vView = normalize(-mv.xyz);
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * mv;
    }`;
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(R, 128, 64),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: vertex,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vWorldNormal;
        ${NOISE_GLSL}
        ${rimColor}
        void main() {
          float fres = pow(1.0 - max(dot(vNormal, vView), 0.0), 3.0);
          float bands = fbm(vec2(vWorldNormal.x * 3.0 + uTime * 0.01, vWorldNormal.y * 9.0));
          vec3 surface = vec3(0.012, 0.014, 0.04) + vec3(0.02, 0.015, 0.05) * bands;
          gl_FragColor = vec4(surface + rimColor(vWorldNormal.x) * fres * 1.8, 1.0);
        }`,
    }),
  );
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.06, 128, 64),
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader: vertex,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vWorldNormal;
        ${rimColor}
        void main() {
          // 0 at the halo's outer edge, rising towards the planet's surface.
          float glow = smoothstep(0.0, 0.34, abs(dot(vNormal, vView)));
          gl_FragColor = vec4(rimColor(vWorldNormal.x) * glow * 0.8, glow * 0.8);
        }`,
    }),
  );
  const group = new THREE.Group();
  group.add(body, halo);
  const baseY = 1.2 - 78;
  group.position.set(0, baseY, -25);
  return { group, baseY, shaders: [body, halo] };
}

// Small value-noise + fractal Brownian motion, shared by the dome and aurora shaders.
const NOISE_GLSL = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
`;

// Night-sky dome: near-black overhead, a faint teal glow at the horizon and soft violet nebula patches.
function buildDome() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${NOISE_GLSL}
      void main() {
        float h = vDir.y;
        vec3 top = vec3(0.012, 0.016, 0.05);
        vec3 horizon = vec3(0.07, 0.035, 0.16);
        vec3 col = mix(horizon, top, smoothstep(-0.15, 0.55, h));
        float neb = fbm(vDir.xy * 2.2 + vec2(3.0, 1.0));
        col += vec3(0.04, 0.07, 0.18) * smoothstep(0.55, 0.85, neb) * smoothstep(-0.2, 0.4, h);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(120, 48, 32), material);
}

// Aurora: tall translucent curtains whose folds drift and whose vertical rays shimmer. A bright teal-violet
// lower edge fades up into magenta, the purple end of a real aurora.
function buildAurora() {
  const curtains = [
    { z: -38, y: 2, width: 120, height: 30, hue: 0.75, speed: 1, strength: 1.5 },
    { z: -48, y: 6, width: 140, height: 34, hue: 0.2, speed: 0.7, strength: 1.0 },
    { z: -30, y: -1, width: 90, height: 22, hue: 1, speed: 1.3, strength: 0.75 },
  ];
  return curtains.map((c, i) => {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: i * 7.13 },
        uHue: { value: c.hue },
        uSpeed: { value: c.speed },
        uStrength: { value: c.strength },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uSeed;
        uniform float uSpeed;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          // The curtain's folds sway slowly back and forth.
          p.z += sin(p.x * 0.08 + uTime * 0.25 * uSpeed + uSeed) * 6.0 + sin(p.x * 0.21 - uTime * 0.17 * uSpeed) * 2.5;
          p.y += sin(p.x * 0.05 + uTime * 0.1 + uSeed) * 2.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSeed;
        uniform float uHue;
        uniform float uSpeed;
        uniform float uStrength;
        varying vec2 vUv;
        ${NOISE_GLSL}
        void main() {
          float t = uTime * uSpeed;
          // Vertical rays: noise stretched tall and drifting sideways.
          float rays = smoothstep(0.25, 0.95, fbm(vec2(vUv.x * 28.0 + uSeed + t * 0.12, vUv.y * 1.5 - t * 0.2)));
          // Sharp lower edge, long fade upwards, soft ends left and right, slowly travelling bright bands.
          float edge = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.8);
          float sides = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x);
          float band = 0.55 + 0.45 * sin(vUv.x * 9.0 + t * 0.3 + uSeed);
          vec3 teal = vec3(0.18, 0.85, 0.85);
          vec3 violet = vec3(0.52, 0.36, 1.0);
          vec3 magenta = vec3(0.86, 0.36, 0.95);
          vec3 col = mix(mix(teal, violet, uHue), magenta, smoothstep(0.3, 0.95, vUv.y));
          float a = edge * sides * band * (0.25 + 0.75 * rays) * uStrength;
          gl_FragColor = vec4(col * a, a);
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(c.width, c.height, 160, 1), material);
    mesh.position.set(0, c.y + c.height / 2 - 6, c.z);
    return mesh;
  });
}

// Two layers of stars with slightly different tints, for depth.
function buildStarfield() {
  const group = new THREE.Group();
  for (const [count, size, tint] of [[1600, 0.16, 0xcfd8ff], [500, 0.28, 0xe4d8ff]]) {
    const pos = [];
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(55 + Math.random() * 50);
      if (v.z > 10) v.z *= -1; // keep stars in front of the camera, where they can be seen
      pos.push(v.x, v.y, v.z);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    group.add(new THREE.Points(geom, new THREE.PointsMaterial({ color: tint, size, transparent: true, opacity: 0.85, depthWrite: false })));
  }
  return group;
}

function glowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
