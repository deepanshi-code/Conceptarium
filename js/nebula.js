// The site's backdrop: an original deep-space picture, generated once when the page opens. A diagonal band of
// reddish-purple nebula with dark dust lanes runs across a near-black sky full of stars, leaving the bottom-left
// dark so headlines stay readable there. It is drawn once (WebGL for the clouds, 2D for the stars) into one fixed
// canvas behind everything, and redrawn only when the window size changes: no animation, so it costs nothing
// while you use the site. The same seed gives the same sky every visit.

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uSeed;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); // quintic: no visible grid
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8); // turn each octave so their grids never line up
  for (int i = 0; i < 6; i++) { v += a * noise(p); p = rot * p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);

  // The band: from the top middle down to the right edge (GL y points up).
  vec2 c = vec2(0.66 * aspect, 0.58);
  vec2 dir = normalize(vec2(1.0, -0.72));
  float across = dot(p - c, vec2(-dir.y, dir.x));
  across += (fbm(p * 1.4 + 3.0) - 0.5) * 0.34; // wavy edges
  float band = exp(-across * across / 0.05);
  float halo = exp(-across * across / 0.45);

  // A brighter core on the right, where the band is thickest.
  vec2 k = p - vec2(0.84 * aspect, 0.46);
  float core = exp(-dot(k, k) / 0.07);

  float cloud = fbm(p * 2.1 + 11.0);
  float fine = fbm(p * 6.5 + 4.0);
  float neb = band * (0.3 + 0.95 * cloud * cloud);

  vec3 deep = vec3(0.012, 0.013, 0.03);
  vec3 violet = vec3(0.15, 0.08, 0.25);
  vec3 rose = vec3(0.82, 0.2, 0.3);
  vec3 ember = vec3(1.0, 0.62, 0.48);

  vec3 col = deep;
  col += vec3(0.045, 0.03, 0.085) * halo;                                // wide faint glow
  col += violet * neb;                                                    // the band's body
  col += rose * pow(neb, 1.35) * (0.5 + 1.9 * core) * (0.55 + fine);      // warm emission
  col += ember * pow(core * neb, 1.8) * 0.85;                             // hot centre
  col += vec3(0.9, 0.8, 1.0) * pow(core * band, 3.0) * 0.12;               // unresolved starlight

  // Dark dust lanes threading through the band.
  float lanes = smoothstep(0.47, 0.76, fbm(p * 3.4 + vec2(7.0, 2.0))) * band;
  col *= 1.0 - 0.78 * lanes;

  // Vignette: darker towards the edges, and a little more at the bottom left (where headlines sit).
  float r = length((uv - 0.5) * vec2(1.15, 1.0));
  col *= mix(0.45, 1.0, smoothstep(0.95, 0.25, r));
  col *= mix(0.6, 1.0, smoothstep(0.0, 0.55, uv.x + uv.y * 0.6));
  // Tall (phone) screens: the headline sits in the lower half, so keep that part darker.
  if (aspect < 1.0) col *= mix(0.42, 1.0, smoothstep(0.05, 0.75, uv.y));

  gl_FragColor = vec4(col, 1.0);
}`;

// Small, repeatable random numbers (the same sky every visit).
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

function drawClouds(w, h) {
  const gl = document.createElement('canvas').getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) return null;
  gl.canvas.width = w;
  gl.canvas.height = h;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(gl.getUniformLocation(prog, 'uRes'), w, h);
  gl.uniform1f(gl.getUniformLocation(prog, 'uSeed'), 7.31);
  gl.viewport(0, 0, w, h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const out = gl.canvas;
  return { canvas: out, release: () => gl.getExtension('WEBGL_lose_context')?.loseContext() };
}

// Stars: many faint ones everywhere, more along the band, and a few bright ones with a soft glow.
function drawStars(ctx, w, h) {
  const rand = rng(20261206);
  const aspect = w / h;
  const dx = 1 / Math.hypot(1, 0.72);
  const dy = -0.72 * dx;
  const inBand = (x, y) => { // the band in the same coordinates as the shader (y up)
    const px = (x / w) * aspect - 0.66 * aspect;
    const py = (1 - y / h) - 0.58;
    const across = px * -dy + py * dx;
    return Math.exp((-across * across) / 0.06);
  };
  const glow = document.createElement('canvas');
  glow.width = glow.height = 32;
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.15, 'rgba(255,255,255,0.8)');
  grad.addColorStop(0.45, 'rgba(210,200,255,0.18)');
  grad.addColorStop(1, 'rgba(210,200,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);

  const count = Math.round((w * h) / 420);
  const tints = ['255,255,255', '255,255,255', '214,224,255', '255,226,214', '232,220,255'];
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    if (rand() > 0.35 + 0.65 * inBand(x, y)) continue; // denser in the band
    const m = rand();
    const r = m > 0.996 ? 1.6 : m > 0.975 ? 1.0 : 0.3 + rand() * 0.4;
    ctx.globalAlpha = 0.35 + rand() * 0.6;
    ctx.fillStyle = `rgb(${tints[Math.floor(rand() * tints.length)]})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (m > 0.99) { // a few bright stars with a glow
      const s = 10 + rand() * 18;
      ctx.globalAlpha = 0.55 + rand() * 0.4;
      ctx.drawImage(glow, x - s / 2, y - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;
}

let canvas = null;

/** Draws the sky behind the page (and again after the window is resized). Safe to call more than once. */
export function startNebula() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'nebula';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const paint = () => {
    // Soft clouds don't need retina pixels; stars are drawn at the same size, so cap the scale.
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(innerWidth * scale));
    const h = Math.max(1, Math.round(innerHeight * scale));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const clouds = drawClouds(w, h);
    if (clouds) {
      ctx.drawImage(clouds.canvas, 0, 0);
      clouds.release();
    } else {
      document.documentElement.classList.add('no-nebula'); // CSS fallback gradient
    }
    ctx.save();
    ctx.scale(scale, scale);
    drawStars(ctx, innerWidth, innerHeight);
    ctx.restore();
  };
  paint();
  let timer = 0;
  let lastW = innerWidth;
  addEventListener('resize', () => {
    // Phones fire resize when the address bar slides; only redraw for real width changes or big height changes.
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (Math.abs(innerWidth - lastW) < 2 && Math.abs(innerHeight - canvas.height / Math.min(devicePixelRatio || 1, 1.5)) < 120) return;
      lastW = innerWidth;
      paint();
    }, 200);
  });
}
