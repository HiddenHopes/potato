// Procedural models and textures: potatoes, hats, guns and map materials.
import * as THREE from 'three';
import { COLORS, TEAMS, charColor } from '/shared/constants.js';
import { MAT } from '/shared/maps.js';

const std = (color, rough = 0.8, metal = 0, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

// ---------------------------------------------------------------- textures
function canvasTex(size, draw, repeat = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function speckle(g, s, base, colors, n, size = 2) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const r = rnd() * size + 0.5;
    g.fillRect(rnd() * s, rnd() * s, r, r);
  }
}

function planks(g, s, base, line, rows) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  const h = s / rows;
  for (let i = 0; i < rows; i++) {
    g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.12})`;
    g.fillRect(0, i * h, s, h);
    for (let k = 0; k < 30; k++) {
      g.fillStyle = `rgba(60,30,10,${rnd() * 0.15})`;
      g.fillRect(rnd() * s, i * h + rnd() * h, rnd() * 30 + 5, 1);
    }
    g.fillStyle = line; g.fillRect(0, i * h, s, 2);
  }
}

const TEX_BUILDERS = {
  [MAT.GRASS]: (g, s) => {
    speckle(g, s, '#5f9a3c', ['#4f8a30', '#6fae46', '#78b84f', '#548f35', '#86c25a'], 3000, 3);
  },
  [MAT.CRATE]: (g, s) => {
    planks(g, s, '#b07a43', '#6b4423', 4);
    g.strokeStyle = '#5a381c'; g.lineWidth = 10; g.strokeRect(5, 5, s - 10, s - 10);
    g.lineWidth = 8; g.beginPath(); g.moveTo(8, 8); g.lineTo(s - 8, s - 8); g.stroke();
  },
  [MAT.HAY]: (g, s) => {
    g.fillStyle = '#d9b84f'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 400; i++) {
      g.strokeStyle = ['#c9a43a', '#e8cf6f', '#b8902c', '#f0da84'][Math.floor(rnd() * 4)];
      g.lineWidth = 1 + rnd();
      const x = rnd() * s, y = rnd() * s;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 20 - 10, y + rnd() * 6 - 3); g.stroke();
    }
  },
  [MAT.STONE]: (g, s) => {
    speckle(g, s, '#8d8a85', ['#7d7a75', '#9d9a95', '#85827c'], 1500, 3);
    g.strokeStyle = '#5d5a55'; g.lineWidth = 3;
    const rows = 4, h = s / rows;
    for (let r = 0; r < rows; r++) {
      g.beginPath(); g.moveTo(0, r * h); g.lineTo(s, r * h); g.stroke();
      const off = r % 2 ? s / 4 : 0;
      for (let x = off; x < s; x += s / 2) { g.beginPath(); g.moveTo(x, r * h); g.lineTo(x, r * h + h); g.stroke(); }
    }
  },
  [MAT.METAL]: (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, s);
    gr.addColorStop(0, '#9aa3ad'); gr.addColorStop(1, '#7d8690');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.fillStyle = '#5d646c';
    for (let x = 0; x < s; x += s / 4) g.fillRect(x, 0, 2, s);
    g.fillStyle = '#c0c7cf';
    for (const [x, y] of [[10, 10], [s - 10, 10], [10, s - 10], [s - 10, s - 10]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  },
  [MAT.ROOF]: (g, s) => {
    g.fillStyle = '#a63a2c'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) { g.fillStyle = '#8c2f23'; g.fillRect(x, 0, 6, s); }
  },
  [MAT.PLANK]: (g, s) => planks(g, s, '#c08a55', '#7d5530', 6),
  [MAT.SACK]: (g, s) => {
    g.fillStyle = '#c4a574'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(90,60,30,0.25)';
    for (let i = 0; i < s; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke(); }
    g.fillStyle = '#6b4a2a'; g.font = `bold ${s / 5}px sans-serif`; g.textAlign = 'center'; g.fillText('SPUDS', s / 2, s / 2 + s / 14);
  },
  [MAT.CONCRETE]: (g, s) => {
    speckle(g, s, '#a7a39c', ['#9a968f', '#b3afa8', '#8f8b84'], 2500, 2);
    g.strokeStyle = 'rgba(70,70,70,0.4)'; g.lineWidth = 2; g.strokeRect(0, 0, s, s);
  },
  [MAT.DIRT]: (g, s) => speckle(g, s, '#7a5634', ['#6a4828', '#8a6440', '#5e3f22', '#94704a'], 3000, 3),
  [MAT.HAZARD]: (g, s) => {
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#222';
    for (let i = -s; i < s * 2; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - s, s); g.lineTo(i - s, s); g.fill(); }
  },
  [MAT.DARK]: (g, s) => speckle(g, s, '#3b3633', ['#2f2b28', '#45403c', '#4a3a2a'], 1500, 2),
  [MAT.CONTAINER_R]: (g, s) => {
    g.fillStyle = '#b8432f'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 12) { g.fillStyle = '#9c3624'; g.fillRect(x, 0, 5, s); }
  },
  [MAT.CONTAINER_B]: (g, s) => {
    g.fillStyle = '#2f6db8'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 12) { g.fillStyle = '#255a9c'; g.fillRect(x, 0, 5, s); }
  },
  [MAT.BRICK]: (g, s) => {
    g.fillStyle = '#d8c8b0'; g.fillRect(0, 0, s, s); // mortar
    const rows = 8, h = s / rows, w = s / 4;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? w / 2 : 0;
      for (let x = -w; x < s + w; x += w) {
        const c = new THREE.Color('#b5523b').offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.12);
        g.fillStyle = '#' + c.getHexString();
        g.fillRect(x + off + 1.5, r * h + 1.5, w - 3, h - 3);
      }
    }
  },
  [MAT.COBBLE]: (g, s) => {
    g.fillStyle = '#8f887d'; g.fillRect(0, 0, s, s);
    const n = 6, c = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const col = new THREE.Color('#b3aa9c').offsetHSL(0, 0, (rnd() - 0.5) * 0.1);
      g.fillStyle = '#' + col.getHexString();
      g.beginPath();
      g.roundRect(i * c + 2 + rnd() * 2, j * c + 2 + rnd() * 2, c - 5, c - 5, 6);
      g.fill();
    }
  },
  [MAT.SAND]: (g, s) => {
    speckle(g, s, '#e2c28a', ['#d6b57a', '#ecd29e', '#cfa86a', '#f0dcae'], 3500, 2);
    g.strokeStyle = 'rgba(160,120,60,0.18)'; g.lineWidth = 2;
    for (let y = 8; y < s; y += 22) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(s / 3, y - 6, s * 2 / 3, y + 6, s, y); g.stroke(); }
  },
  [MAT.ROCK]: (g, s) => {
    speckle(g, s, '#b9784e', ['#a8693f', '#c98a5c', '#9d6138', '#d49a6c'], 2500, 3);
    for (let y = 0; y < s; y += 16) { g.fillStyle = `rgba(90,45,20,${0.12 + rnd() * 0.12})`; g.fillRect(0, y, s, 3 + rnd() * 3); }
  },
  [MAT.SNOW]: (g, s) => speckle(g, s, '#eef4fb', ['#dfe9f5', '#ffffff', '#d3e1f0', '#f7fbff'], 3000, 3),
  [MAT.ICE]: (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, s);
    gr.addColorStop(0, '#bfe6f7'); gr.addColorStop(1, '#8cc8e8');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      let x = rnd() * s, y = rnd() * s;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
  },
  [MAT.CACTUS]: (g, s) => {
    g.fillStyle = '#4f9a45'; g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) { g.fillStyle = '#3f8237'; g.fillRect(x, 0, 5, s); g.fillStyle = '#f2efd0'; for (let y = 6; y < s; y += 18) g.fillRect(x + 10, y, 2, 2); }
  },
};
const TEX_SCALE = { [MAT.GRASS]: 6, [MAT.CONCRETE]: 4, [MAT.DIRT]: 3, [MAT.SAND]: 6, [MAT.SNOW]: 6, [MAT.COBBLE]: 1.6, [MAT.ROCK]: 3 };

// How bumpy each map material looks (bump mapping from its own texture)
const BUMP = {
  [MAT.GRASS]: 1.2, [MAT.CRATE]: 2, [MAT.HAY]: 2.5, [MAT.STONE]: 3, [MAT.METAL]: 0.6, [MAT.ROOF]: 1.5, [MAT.PLANK]: 1.8,
  [MAT.SACK]: 2.5, [MAT.CONCRETE]: 1.2, [MAT.DIRT]: 2.5, [MAT.HAZARD]: 0.5, [MAT.DARK]: 1, [MAT.CONTAINER_R]: 1.5,
  [MAT.CONTAINER_B]: 1.5, [MAT.BRICK]: 3, [MAT.COBBLE]: 3, [MAT.SAND]: 1.5, [MAT.ROCK]: 3, [MAT.SNOW]: 0.8, [MAT.ICE]: 0.4, [MAT.CACTUS]: 1.5,
};

let matCache = null;
export function mapMaterials() {
  if (matCache) return matCache;
  matCache = {};
  for (const k of Object.keys(TEX_BUILDERS)) {
    const id = Number(k);
    seed = 1000 + id * 77;
    const map = canvasTex(256, (g, s) => { g.scale(2, 2); TEX_BUILDERS[k](g, 128); });
    const metal = [MAT.METAL, MAT.CONTAINER_B, MAT.CONTAINER_R].includes(id) ? 0.55 : 0;
    const rough = id === MAT.ICE ? 0.12 : id === MAT.METAL ? 0.4 : [MAT.CONTAINER_B, MAT.CONTAINER_R, MAT.HAZARD].includes(id) ? 0.55 : 0.88;
    const extra = { map, bumpMap: map, bumpScale: BUMP[id] ?? 1, vertexColors: true };
    if (id === MAT.ICE) {
      matCache[k] = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });
    } else {
      matCache[k] = std(0xffffff, rough, metal, extra);
    }
    matCache[k].userData.keep = true;
  }
  return matCache;
}

// ---------------------------------------------------------------- rounded boxes
// A box with bevelled (rounded) edges that catch the light, plus optional tiled UVs
// (uvScale metres per texture repeat) and baked ambient occlusion in vertex colours.
// Built from a 3x3x3 subdivided box: the outer ring of each face becomes the bevel.
export function roundedBox(w, h, d, r = 0.05, uvScale = 0, ao = 0) {
  r = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const half = [w / 2, h / 2, d / 2];
  const remap = (v, hh) => (Math.abs(Math.abs(v) - hh) < hh * 1e-4 + 1e-7 ? v : Math.sign(v) * (hh - r));
  const colors = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3(), inner = new THREE.Vector3(), delta = new THREE.Vector3();
  const per = pos.count / 6;
  for (let i = 0; i < pos.count; i++) {
    p.set(remap(pos.getX(i), half[0]), remap(pos.getY(i), half[1]), remap(pos.getZ(i), half[2]));
    const face = Math.floor(i / per); // px, nx, py, ny, pz, nz
    if (uvScale) {
      const [x, y, z] = [p.x, p.y, p.z];
      const [hx, hy, hz] = half;
      const U = [hz - z, z + hz, x + hx, x + hx, x + hx, hx - x][face];
      const V = [y + hy, y + hy, hz - z, z + hz, y + hy, y + hy][face];
      uv.setXY(i, U / uvScale, V / uvScale);
    }
    // fake ambient occlusion: darker towards the ground and on the underside
    let c = 1;
    if (ao) c = 0.58 + 0.42 * THREE.MathUtils.smoothstep(p.y + half[1], 0, 1.5);
    if (face === 3) c *= 0.7;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = c;
    inner.set(
      THREE.MathUtils.clamp(p.x, -half[0] + r, half[0] - r),
      THREE.MathUtils.clamp(p.y, -half[1] + r, half[1] - r),
      THREE.MathUtils.clamp(p.z, -half[2] + r, half[2] - r));
    delta.subVectors(p, inner);
    const len = delta.length();
    if (len > 1e-7) {
      delta.divideScalar(len);
      p.copy(inner).addScaledVector(delta, r);
      nor.setXYZ(i, delta.x, delta.y, delta.z);
    }
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

// ---------------------------------------------------------------- sky and scenery
// Gradient sky dome with a soft sun glow. Not affected by fog.
export function buildSky(top, horizon, sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) },
      sunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 col = mix(horizon, top, pow(max(h, 0.0), 0.55));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.92, 0.75) * (pow(s, 600.0) * 1.6 + pow(s, 12.0) * 0.18);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), mat);
  sky.renderOrder = -10;
  return sky;
}

const sceneryMat = (color, extra = {}) => std(color, 0.9, 0, { flatShading: true, ...extra });

// Puffy low-poly clouds that drift slowly (animate with group.userData.drift).
export function buildClouds(count = 14) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, flatShading: true, emissive: 0x9aa6b8, emissiveIntensity: 0.35 });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  seed = 4242;
  for (let i = 0; i < count; i++) {
    const c = new THREE.Group();
    const n = 3 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(geo, mat);
      const r = 5 + rnd() * 6;
      m.scale.set(r * 1.4, r * 0.7, r);
      m.position.set((k - n / 2) * 7 + rnd() * 3, rnd() * 3, rnd() * 6 - 3);
      c.add(m);
    }
    const a = rnd() * Math.PI * 2, d = 90 + rnd() * 140;
    c.position.set(Math.cos(a) * d, 70 + rnd() * 40, Math.sin(a) * d);
    group.add(c);
  }
  return group;
}

function lowTree(g, x, z, s, leaf, trunk) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 2.4 * s, 6), trunk);
  t.position.set(x, 1.2 * s, z);
  g.add(t);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry((1.6 - i * 0.3) * s, 0), leaf);
    b.position.set(x + (rnd() - 0.5) * s, (2.8 + i * 1.1) * s, z + (rnd() - 0.5) * s);
    b.rotation.set(rnd() * 3, rnd() * 3, 0);
    g.add(b);
  }
}
function pine(g, x, z, s, leaf, trunk, snowCap) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 1.4 * s, 6), trunk);
  t.position.set(x, 0.7 * s, z);
  g.add(t);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry((2 - i * 0.5) * s, 2.4 * s, 7), i === 2 && snowCap ? snowCap : leaf);
    c.position.set(x, (2 + i * 1.5) * s, z);
    g.add(c);
  }
}

// Decorative scenery outside the arena walls, plus a ground plane and a mountain ring.
export function buildScenery(map) {
  const g = new THREE.Group();
  const size = map.size || 40;
  seed = 777 + size;
  const T = {
    farm:    { ground: 0x6aa84f, mount: 0x7d9c6b, peak: 0x9cb58c },
    factory: { ground: 0x8c8780, mount: 0x8f8a86, peak: 0xa59f99 },
    town:    { ground: 0x73ad55, mount: 0x7f9fb0, peak: 0xa8c1cf },
    canyon:  { ground: 0xdcb57c, mount: 0xc07a4c, peak: 0xd89a68 },
    snow:    { ground: 0xeaf2fa, mount: 0xc9d9ea, peak: 0xffffff },
  }[map.theme] || { ground: 0x6aa84f, mount: 0x7d9c6b, peak: 0x9cb58c };

  const ground = new THREE.Mesh(new THREE.CircleGeometry(340, 48), std(T.ground, 1));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  g.add(ground);

  // distant mountain ring
  const mMat = sceneryMat(T.mount), pMat = sceneryMat(T.peak);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.15;
    const d = 170 + rnd() * 60, h = 30 + rnd() * 45, r = 28 + rnd() * 26;
    const flat = map.theme === 'canyon';
    const m = new THREE.Mesh(flat ? new THREE.CylinderGeometry(r * 0.7, r, h * 0.6, 7) : new THREE.ConeGeometry(r, h, 6), mMat);
    m.position.set(Math.cos(a) * d, (flat ? h * 0.3 : h / 2) - 1, Math.sin(a) * d);
    m.rotation.y = rnd() * 3;
    g.add(m);
    if (!flat && h > 50) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, h * 0.32, 6), pMat);
      cap.position.set(m.position.x, h - 1 - h * 0.16, m.position.z);
      cap.rotation.y = m.rotation.y;
      g.add(cap);
    }
  }

  // themed props in a ring just outside the walls
  const ring = (n, min, max, fn) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = size + min + rnd() * (max - min);
      let x = Math.cos(a) * d, z = Math.sin(a) * d;
      // the arena is square, so push anything near a corner back outside the walls
      const edge = Math.max(Math.abs(x), Math.abs(z));
      if (edge < size + min) { const f = (size + min) / edge; x *= f; z *= f; }
      fn(x, z, a);
    }
  };
  const trunk = sceneryMat(0x6b4426);
  switch (map.theme) {
    case 'farm': case 'town': {
      const leaves = [sceneryMat(0x4f9a3a), sceneryMat(0x5fae44), sceneryMat(0x3f8a34)];
      ring(map.theme === 'farm' ? 70 : 45, 6, 60, (x, z) => lowTree(g, x, z, 1.4 + rnd() * 1.2, leaves[Math.floor(rnd() * 3)], trunk));
      if (map.theme === 'town') {
        const walls = [sceneryMat(0xe9dcc4), sceneryMat(0xd6c2a0), sceneryMat(0xc9d6e0)];
        const roof = sceneryMat(0xa63a2c);
        ring(22, 8, 40, (x, z, a) => {
          const w = 6 + rnd() * 4, h = 4 + rnd() * 5;
          const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), walls[Math.floor(rnd() * 3)]);
          b.position.set(x, h / 2, z); b.rotation.y = -a;
          const r = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 3, 4), roof);
          r.position.set(x, h + 1.5, z); r.rotation.y = -a + Math.PI / 4;
          g.add(b, r);
        });
      } else {
        const hay = sceneryMat(0xe0c05a);
        ring(14, 6, 30, (x, z) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.6, 10), hay); h.rotation.z = Math.PI / 2; h.position.set(x, 1, z); g.add(h); });
      }
      break;
    }
    case 'factory': {
      const grey = [sceneryMat(0x8b8f96), sceneryMat(0x6f747c), sceneryMat(0xa3a19c)];
      const red = sceneryMat(0xb8432f), white = sceneryMat(0xeeeeee);
      ring(18, 8, 45, (x, z, a) => {
        const w = 8 + rnd() * 10, h = 8 + rnd() * 14;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.7), grey[Math.floor(rnd() * 3)]);
        b.position.set(x, h / 2, z); b.rotation.y = -a; g.add(b);
      });
      ring(8, 12, 40, (x, z) => {
        const h = 22 + rnd() * 16;
        for (let k = 0; k < 4; k++) {
          const c = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, h / 4, 10), k % 2 ? white : red);
          c.position.set(x, h / 8 + k * h / 4, z); g.add(c);
        }
      });
      ring(10, 6, 25, (x, z) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 6, 14), grey[2]); t.position.set(x, 3, z); g.add(t); });
      break;
    }
    case 'canyon': {
      const rock = [sceneryMat(0xb9784e), sceneryMat(0xa8693f), sceneryMat(0xc98a5c)];
      const cactus = sceneryMat(0x4f9a45);
      ring(26, 6, 50, (x, z) => {
        const h = 6 + rnd() * 18, r = 4 + rnd() * 8;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 6), rock[Math.floor(rnd() * 3)]);
        m.position.set(x, h / 2, z); m.rotation.y = rnd() * 3; g.add(m);
      });
      ring(30, 4, 40, (x, z) => {
        const h = 2.5 + rnd() * 2;
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, h, 6), cactus);
        c.position.set(x, h / 2, z); g.add(c);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.2, 6), cactus);
        arm.position.set(x + 0.6, h * 0.6, z); g.add(arm);
      });
      break;
    }
    case 'snow': {
      const leaf = sceneryMat(0x2f6b47), cap = sceneryMat(0xf4f8fc);
      ring(80, 5, 60, (x, z) => pine(g, x, z, 1.3 + rnd() * 1.3, leaf, trunk, cap));
      const ice = sceneryMat(0xbfe6f7);
      ring(12, 6, 30, (x, z) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2 + rnd() * 2, 0), ice); m.position.set(x, 1, z); g.add(m); });
      break;
    }
  }
  return g;
}

// Box geometry whose UVs tile with world size.
export function tiledBox(w, h, d, scale = 2) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / scale, uv.getY(i) * dims[f][1] / scale);
    }
  }
  const c = new Float32Array(g.attributes.position.count * 3).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

export function buildMapMeshes(map) {
  const mats = mapMaterials();
  const group = new THREE.Group();
  for (const b of map.boxes) {
    const w = b[3] - b[0], h = b[4] - b[1], d = b[5] - b[2];
    const big = w * d > 400 || b[1] < -0.5; // floors and huge slabs stay sharp-edged
    const minDim = Math.min(w, h, d);
    const geo = big
      ? tiledBox(w, h, d, TEX_SCALE[b[6]] || 2)
      : roundedBox(w, h, d, Math.min(0.07, minDim * 0.18), TEX_SCALE[b[6]] || 2, b[1] < 0.3 ? 1 : 0);
    const mesh = new THREE.Mesh(geo, mats[b[6]]);
    mesh.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
    mesh.castShadow = w * h * d < 4000;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

// ---------------------------------------------------------------- environment lighting
// A tiny scene (sky gradient, ground and a bright sun) that the renderer turns into an
// environment map, so shiny things (fruit skins, gun metal, ice) reflect the sky.
export function buildEnvScene(top, horizon, ground, sunDir) {
  const s = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) },
      ground: { value: new THREE.Color(ground) }, sunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = d.y > 0.0 ? mix(horizon, top, pow(d.y, 0.5)) : mix(horizon, ground * 0.7, pow(-d.y, 0.35));
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.95, 0.85) * (pow(s, 200.0) * 18.0 + pow(s, 8.0) * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat));
  return s;
}

// Turns buildEnvScene into a lighting texture for this renderer.
export function makeEnvMap(renderer, top, horizon, ground, sunDir) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = buildEnvScene(top, horizon, ground, sunDir);
  const rt = pm.fromScene(s, 0.02);
  s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  pm.dispose();
  return rt;
}

// ---------------------------------------------------------------- soft sprite textures
const spriteCache = {};
// Round soft-edged dot, white (tint it with the material colour)
export function softTexture() {
  if (spriteCache.soft) return spriteCache.soft;
  const t = canvasTex(64, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }, false);
  t.colorSpace = THREE.NoColorSpace;
  return (spriteCache.soft = t);
}
// Billowy puff for smoke and steam
export function puffTexture() {
  if (spriteCache.puff) return spriteCache.puff;
  seed = 9191;
  const t = canvasTex(128, (g, s) => {
    for (let i = 0; i < 14; i++) {
      const x = s / 2 + (rnd() - 0.5) * s * 0.4, y = s / 2 + (rnd() - 0.5) * s * 0.4, r = s * (0.18 + rnd() * 0.16);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }, false);
  t.colorSpace = THREE.NoColorSpace;
  return (spriteCache.puff = t);
}
// Star-shaped flash for muzzle flashes and explosions
export function flashTexture() {
  if (spriteCache.flash) return spriteCache.flash;
  const t = canvasTex(128, (g, s) => {
    const c = s / 2;
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.25, 'rgba(255,210,110,0.9)'); gr.addColorStop(0.6, 'rgba(255,120,30,0.35)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? c * 0.38 : c * 0.98;
      i ? g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) : g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.fill();
    g.globalCompositeOperation = 'lighter';
    g.beginPath(); g.arc(c, c, c * 0.45, 0, 7); g.fill();
  }, false);
  t.colorSpace = THREE.NoColorSpace;
  return (spriteCache.flash = t);
}
// Irregular juice splat for the ground (white, tinted by material colour)
export function splatTexture(n = 0) {
  const key = 'splat' + n;
  if (spriteCache[key]) return spriteCache[key];
  seed = 3030 + n * 17;
  const t = canvasTex(128, (g, s) => {
    const c = s / 2;
    g.fillStyle = '#fff';
    g.beginPath();
    const pts = 22;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2, r = c * (0.45 + rnd() * 0.25);
      i ? g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) : g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.fill();
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, d = c * (0.55 + rnd() * 0.38), r = 2 + rnd() * 7;
      g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, r, 0, 7); g.fill();
    }
    // a lighter wet highlight
    g.fillStyle = 'rgba(255,255,255,0.0)';
  }, false);
  t.colorSpace = THREE.NoColorSpace;
  return (spriteCache[key] = t);
}

// ---------------------------------------------------------------- potato
function potatoTexture(hex) {
  seed = parseInt(hex.slice(1), 16) % 100000 + 7;
  return canvasTex(256, (g, s) => {
    const base = new THREE.Color(hex);
    g.fillStyle = hex; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1600; i++) {
      const c = base.clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.12);
      g.fillStyle = '#' + c.getHexString();
      g.fillRect(rnd() * s, rnd() * s, 2, 2);
    }
    // potato "eyes" & blemishes
    for (let i = 0; i < 26; i++) {
      const c = base.clone().offsetHSL(0, -0.05, -0.18 - rnd() * 0.1);
      g.fillStyle = '#' + c.getHexString();
      g.beginPath();
      g.ellipse(rnd() * s, rnd() * s, 2 + rnd() * 5, 1.5 + rnd() * 3, rnd() * 3, 0, 7);
      g.fill();
    }
  }, false);
}

const lumpCache = new Map();
function lumpyGeometry(variant = 0) {
  if (lumpCache.has(variant)) return lumpCache.get(variant);
  const g = new THREE.SphereGeometry(0.55, 28, 20);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 7 + variant) * Math.sin(v.y * 5 + 1.3) * Math.cos(v.z * 6 + variant * 2) * 0.5
      + Math.sin(v.x * 13 + v.z * 11) * 0.2;
    v.multiplyScalar(1 + n * 0.08);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  lumpCache.set(variant, g);
  return g;
}

const texCache = new Map();
export function potatoMaterial(colorIdx) {
  const hex = (COLORS[colorIdx] || COLORS[0]).hex;
  if (!texCache.has(hex)) {
    const m = std(0xffffff, 0.85, 0, { map: potatoTexture(hex) });
    m.userData.keep = true; // shared by every potato of this colour
    texCache.set(hex, m);
  }
  return texCache.get(hex);
}

export function buildHat(kind) {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  switch (kind) {
    case 'tophat': {
      const black = std(0x1a1a1a, 0.6);
      add(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 20), black, 0, 0.02);
      add(new THREE.CylinderGeometry(0.22, 0.24, 0.42, 20), black, 0, 0.24);
      add(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 20), std(0xb22222), 0, 0.08);
      break;
    }
    case 'chef': {
      const white = std(0xf8f8f8, 0.9);
      add(new THREE.CylinderGeometry(0.23, 0.23, 0.22, 20), white, 0, 0.1);
      const puff = add(new THREE.SphereGeometry(0.3, 16, 12), white, 0, 0.3);
      puff.scale.set(1, 0.7, 1);
      break;
    }
    case 'cap': {
      const c = std(0x2b5fc4, 0.7);
      const dome = add(new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 0);
      dome.scale.set(1, 0.7, 1);
      add(new THREE.BoxGeometry(0.34, 0.03, 0.26), c, 0, 0.01, -0.36);
      break;
    }
    case 'crown': {
      const gold = std(0xf5c542, 0.3, 0.8);
      add(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 16, 1, true), gold, 0, 0.07).material.side = THREE.DoubleSide;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(new THREE.ConeGeometry(0.05, 0.14, 6), gold, Math.cos(a) * 0.24, 0.2, Math.sin(a) * 0.24);
      }
      add(new THREE.SphereGeometry(0.035, 8, 6), std(0xe02040, 0.2), 0, 0.08, -0.255);
      break;
    }
    case 'beanie': {
      const c = std(0x2f9e57, 0.95);
      const dome = add(new THREE.SphereGeometry(0.31, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, -0.03);
      dome.scale.set(1, 0.85, 1);
      add(new THREE.TorusGeometry(0.29, 0.05, 8, 20), std(0x23804a, 0.95), 0, -0.01).rotation.x = Math.PI / 2;
      add(new THREE.SphereGeometry(0.08, 10, 8), std(0xf0f0f0, 1), 0, 0.27);
      break;
    }
    case 'party': {
      const c = add(new THREE.ConeGeometry(0.2, 0.5, 16), std(0xff4fa3, 0.6), 0, 0.24);
      c.rotation.z = 0.15;
      add(new THREE.SphereGeometry(0.05, 8, 6), std(0xffe14f, 0.6), -0.04, 0.5);
      break;
    }
    case 'cowboy': {
      const b = std(0x8b5a2b, 0.9);
      const brim = add(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 24), b, 0, 0.02);
      brim.scale.set(1, 1, 0.8);
      add(new THREE.CylinderGeometry(0.2, 0.25, 0.28, 16), b, 0, 0.16);
      add(new THREE.CylinderGeometry(0.255, 0.255, 0.05, 16), std(0x3a2414), 0, 0.06);
      break;
    }
    default: break;
  }
  return g;
}

// ---------------------------------------------------------------- produce characters
// Every character is built in rough units, then scaled to the standard player size
// (about 1.45m tall, 1.1m wide), so all of them match the same hitbox.

const skinCache = new Map();
// Cached skin material. style: potato, gloss, speckle, lines, stripes, rings, seeds,
// dimple, diamond, fiber, bumps, veins, mottled, or "grad:<hex>:top|bottom".
function skinMat(hex, style = 'speckle', rough = 0.6) {
  const key = `${hex}|${style}|${rough}`;
  if (skinCache.has(key)) return skinCache.get(key);
  const [kind, c2, where] = style.split(':');
  seed = (parseInt(hex.slice(1), 16) % 9973) + kind.length * 31 + 5;
  const base = new THREE.Color(hex);
  const tone = (d, ds = 0) => '#' + base.clone().offsetHSL(0, ds, d).getHexString();
  const map = canvasTex(256, (g, s) => {
    g.fillStyle = hex; g.fillRect(0, 0, s, s);
    const dots = (n, size, spread, darkOnly = false) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = tone(darkOnly ? -rnd() * spread : (rnd() - 0.5) * spread);
        g.fillRect(rnd() * s, rnd() * s, size, size);
      }
    };
    switch (kind) {
      case 'potato':
        dots(1600, 2, 0.12);
        for (let i = 0; i < 26; i++) {
          g.fillStyle = tone(-0.18 - rnd() * 0.1, -0.05);
          g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 2 + rnd() * 5, 1.5 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
        }
        break;
      case 'gloss': dots(500, 2, 0.06); break;
      case 'lines':
        dots(800, 2, 0.08);
        for (let x = 0; x < s; x += s / 18) { g.fillStyle = tone(0.07); g.fillRect(x + rnd() * 4, 0, 2, s); }
        break;
      case 'stripes':
        // light rind with darker wavy stripes in the variety colour
        g.fillStyle = tone(0.2, -0.1); g.fillRect(0, 0, s, s);
        dots(900, 2, 0.08);
        g.strokeStyle = hex; g.lineWidth = 15;
        for (let i = 0; i < 9; i++) {
          const x0 = (i + 0.5) * s / 9;
          g.beginPath();
          for (let y = -4; y <= s + 4; y += 8) { const x = x0 + Math.sin(y * 0.09 + i * 2) * 5; y < 0 ? g.moveTo(x, y) : g.lineTo(x, y); }
          g.stroke();
        }
        break;
      case 'rings':
        dots(700, 2, 0.08);
        for (let y = 6; y < s; y += 14 + rnd() * 10) { g.fillStyle = tone(-0.12); g.fillRect(rnd() * s * 0.4, y, s * (0.3 + rnd() * 0.5), 2); }
        break;
      case 'seeds':
        dots(500, 2, 0.06);
        for (let r = 0; r < 12; r++) for (let k = 0; k < 10; k++) {
          const x = (k + (r % 2) * 0.5) * s / 10, y = (r + 0.5) * s / 12;
          g.fillStyle = tone(-0.15); g.beginPath(); g.ellipse(x, y + 1, 4, 5, 0, 0, 7); g.fill();
          g.fillStyle = '#f3d36a'; g.beginPath(); g.ellipse(x, y, 2.2, 3.2, 0, 0, 7); g.fill();
        }
        break;
      case 'dimple': dots(3200, 1.6, 0.12, true); break;
      case 'diamond': {
        dots(600, 2, 0.1);
        const st = s / 8;
        g.strokeStyle = '#6b4a1e'; g.lineWidth = 3;
        for (let i = -8; i < 16; i++) {
          g.beginPath(); g.moveTo(i * st, 0); g.lineTo(i * st + s, s); g.stroke();
          g.beginPath(); g.moveTo(i * st, s); g.lineTo(i * st + s, 0); g.stroke();
        }
        for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
          g.fillStyle = tone(-0.2); g.beginPath(); g.arc((k + 0.5) * st, (r + 0.5) * st, 3, 0, 7); g.fill();
        }
        break;
      }
      case 'fiber':
        for (let i = 0; i < 1800; i++) {
          g.strokeStyle = tone((rnd() - 0.5) * 0.25); g.lineWidth = 1 + rnd();
          const x = rnd() * s, y = rnd() * s, a = rnd() * Math.PI;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); g.stroke();
        }
        break;
      case 'bumps':
        for (let r = 0; r < 16; r++) for (let k = 0; k < 16; k++) {
          const x = (k + (r % 2) * 0.5) * s / 16, y = (r + 0.5) * s / 16;
          g.fillStyle = tone(-0.12); g.beginPath(); g.arc(x, y + 1, 7, 0, 7); g.fill();
          g.fillStyle = tone(0.06); g.beginPath(); g.arc(x - 1, y - 1, 5, 0, 7); g.fill();
        }
        break;
      case 'veins':
        dots(700, 2, 0.08);
        g.strokeStyle = tone(0.12); g.lineWidth = 3;
        for (let x = s / 8; x < s; x += s / 4) {
          g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke();
          for (let y = 10; y < s; y += 26) {
            g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x - 22, y - 16); g.moveTo(x, y); g.lineTo(x + 22, y - 16); g.stroke();
          }
          g.lineWidth = 3;
        }
        break;
      case 'mottled':
        for (let i = 0; i < 60; i++) {
          g.fillStyle = tone((rnd() - 0.5) * 0.2); g.globalAlpha = 0.35;
          g.beginPath(); g.arc(rnd() * s, rnd() * s, 8 + rnd() * 22, 0, 7); g.fill();
        }
        g.globalAlpha = 1; dots(500, 2, 0.08);
        break;
      case 'grad': {
        const gr = g.createLinearGradient(0, where === 'top' ? 0 : s, 0, where === 'top' ? s * 0.55 : s * 0.45);
        gr.addColorStop(0, c2); gr.addColorStop(1, hex);
        g.fillStyle = gr; g.fillRect(0, 0, s, s);
        dots(900, 2, 0.08);
        break;
      }
      default: dots(1400, 2, 0.12);
    }
  }, false);
  // physically based skin: glossy produce gets a clear coat, fuzzy produce a soft sheen,
  // and bumpy produce (potato eyes, citrus dimples, pineapple scales) a bump map
  const look = SKIN_LOOK[kind] || SKIN_LOOK.default;
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map, roughness: rough, metalness: 0,
    bumpMap: map, bumpScale: look.bump,
    clearcoat: look.coat, clearcoatRoughness: look.coatRough ?? 0.15,
    sheen: look.sheen || 0, sheenRoughness: 0.6, sheenColor: new THREE.Color(hex).offsetHSL(0, -0.2, 0.25),
  });
  m.userData.keep = true;
  skinCache.set(key, m);
  return m;
}
const SKIN_LOOK = {
  potato: { bump: 2.2, coat: 0.05 }, gloss: { bump: 0.25, coat: 1, coatRough: 0.08 }, lines: { bump: 0.6, coat: 0.45 },
  stripes: { bump: 0.4, coat: 0.6 }, rings: { bump: 1.4, coat: 0.15 }, seeds: { bump: 1.6, coat: 0.7 },
  dimple: { bump: 1.8, coat: 0.35 }, diamond: { bump: 3, coat: 0.1 }, fiber: { bump: 3, coat: 0, sheen: 1 },
  bumps: { bump: 2.6, coat: 0.1 }, veins: { bump: 1.2, coat: 0.25 }, mottled: { bump: 0.5, coat: 0.6 },
  grad: { bump: 0.4, coat: 0.5, sheen: 0.3 }, speckle: { bump: 0.8, coat: 0.25, sheen: 0.4 }, default: { bump: 0.8, coat: 0.2 },
};

const leafCache = new Map();
const leafMat = hex => {
  if (!leafCache.has(hex)) {
    const m = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.6, side: THREE.DoubleSide, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(hex).offsetHSL(0, 0, 0.2), clearcoat: 0.2 });
    m.userData.keep = true;
    leafCache.set(hex, m);
  }
  return leafCache.get(hex);
};
const LEAF = '#4f9a3a', DARK_LEAF = '#2f6f2a', STEM = '#6b4a26';

const V2 = THREE.Vector2;
const lathe = (pts, segs = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(Math.max(0.0005, r), y)), segs);
// lathe from a radius function r(t), t = 0 (bottom) .. 1 (top)
const latheFn = (h, rFn, n = 28, segs = 32) => {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([rFn(t), t * h]); }
  return lathe(pts, segs);
};
function displace(geo, fn) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  return geo;
}
function part(g, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const crown = m => { m.userData.crown = true; return m; }; // hidden when a hat is worn, ignored when sizing

// Flat leaves fanned around the top (tomato, strawberry and eggplant caps)
function calyx(g, y, n, len, mat, droop = 0.35) {
  const geo = new THREE.SphereGeometry(1, 10, 6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const leaf = crown(part(g, geo, mat, Math.cos(a) * len * 0.45, y, Math.sin(a) * len * 0.45));
    leaf.scale.set(len * 0.5, 0.025, len * 0.15);
    leaf.rotation.set(0, -a, -droop);
  }
}
// Leaves or spikes sprouting upwards and outwards (carrot tops, pineapple crown, onion sprouts)
function fronds(g, y, n, len, mat, spread = 0.45, r = 0.06, twist = 0) {
  const geo = new THREE.ConeGeometry(r, len, 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + twist;
    const pivot = crown(new THREE.Group());
    pivot.position.set(0, y, 0);
    pivot.rotation.y = -a;
    const tilt = new THREE.Group();
    tilt.rotation.z = -spread;
    const f = part(tilt, geo, mat, 0, len / 2, 0);
    f.userData.crown = true;
    pivot.add(tilt);
    g.add(pivot);
  }
}
const stem = (g, y, h = 0.2, r = 0.045, color = STEM, tilt = 0.15) => {
  const m = crown(part(g, new THREE.CylinderGeometry(r * 0.8, r, h, 6), leafMat(color), 0, y + h / 2 - 0.03, 0));
  m.rotation.z = tilt;
  return m;
};
const ang = v => Math.atan2(v.z, v.x);
const shade = (hex, dl) => '#' + new THREE.Color(hex).offsetHSL(0, 0, dl).getHexString();

// Each builder adds meshes to g and returns the mesh (or group) the face goes on.
// face: where the eyes and mouth sit, as fractions of the core's height.
const BUILDERS = {
  potato(g, hex, variant) {
    const core = part(g, lumpyGeometry(variant % 4), skinMat(hex, 'potato', 0.85), 0, 0.75, 0);
    core.scale.set(0.95, 1.36, 0.88);
    return { core };
  },
  tomato(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.58, 36, 26), v => {
      const k = 1 + 0.04 * Math.cos(6 * ang(v));
      v.x *= k; v.z *= k;
      if (v.y > 0) v.y *= 0.9;
    });
    const core = part(g, geo, skinMat(hex, 'gloss', 0.3), 0, 0.62, 0);
    core.scale.y = 1.15;
    calyx(g, 1.2, 6, 0.55, leafMat(LEAF), 0.3);
    stem(g, 1.2, 0.16, 0.04, LEAF);
    return { core };
  },
  onion(g, hex) {
    const geo = latheFn(1.38, t => 0.58 * Math.pow(Math.sin(Math.PI * t), 0.7) * (1 - 0.6 * t * t));
    const core = part(g, geo, skinMat(hex, 'lines', 0.45), 0, 0.02, 0);
    fronds(g, 1.33, 3, 0.4, leafMat(LEAF), 0.25, 0.035);
    for (let i = 0; i < 5; i++) {
      const r = part(g, new THREE.CylinderGeometry(0.008, 0.012, 0.14, 4), leafMat('#d9c9a0'), Math.cos(i) * 0.04, 0.0, Math.sin(i) * 0.04);
      r.rotation.z = (i - 2) * 0.3;
    }
    return { core, face: { eye: 0.55, mouth: 0.38 } };
  },
  carrot(g, hex) {
    const geo = lathe([[0.015, 0], [0.11, 0.2], [0.23, 0.5], [0.33, 0.85], [0.4, 1.1], [0.41, 1.24], [0.3, 1.33], [0.001, 1.36]]);
    const core = part(g, geo, skinMat(hex, 'rings', 0.6), 0, 0, 0);
    fronds(g, 1.3, 6, 0.6, leafMat(LEAF), 0.5, 0.05);
    fronds(g, 1.3, 3, 0.5, leafMat('#6fbf4f'), 0.15, 0.04, 0.5);
    return { core, face: { eye: 0.76, mouth: 0.6 } };
  },
  cucumber(g, hex) {
    const geo = displace(new THREE.CapsuleGeometry(0.34, 0.8, 10, 24), v => { v.x += 0.07 * v.y * v.y; });
    const core = part(g, geo, skinMat(hex, 'lines', 0.5), 0, 0.74, 0);
    stem(g, 1.45, 0.08, 0.05, '#6b8a3a', 0);
    return { core };
  },
  eggplant(g, hex) {
    const geo = latheFn(1.32, t => 0.54 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), 0.75) * (1 - 0.5 * t));
    const core = part(g, geo, skinMat(hex, 'gloss', 0.28), 0, 0, 0);
    calyx(g, 1.2, 5, 0.42, leafMat(DARK_LEAF), 0.95);
    stem(g, 1.25, 0.28, 0.06, '#4f7a35', 0.2);
    return { core, face: { eye: 0.55, mouth: 0.38 } };
  },
  okra(g, hex) {
    const geo = displace(latheFn(1.34, t => (t < 0.86 ? 0.42 * Math.pow(t / 0.86, 0.6) : 0.42 * (1 - ((t - 0.86) / 0.14) * 0.45)), 28, 40),
      v => { const k = 1 + 0.13 * Math.cos(5 * ang(v)); v.x *= k; v.z *= k; });
    const core = part(g, geo, skinMat(hex, 'lines', 0.6), 0, 0, 0);
    part(g, new THREE.CylinderGeometry(0.24, 0.26, 0.1, 10), leafMat('#4f7a35'), 0, 1.36, 0);
    stem(g, 1.4, 0.22, 0.05, '#4f7a35', 0.3);
    return { core, face: { eye: 0.72, mouth: 0.56 } };
  },
  spinach(g, hex) {
    const geo = new THREE.SphereGeometry(1, 28, 18);
    const back = skinMat(shade(hex, -0.07), 'veins', 0.65);
    const core = part(g, geo, skinMat(hex, 'veins', 0.6), 0, 0.8, -0.05);
    core.scale.set(0.52, 0.72, 0.17);
    core.rotation.x = 0.12;
    for (const s of [-1, 1]) {
      const l = part(g, geo, back, s * 0.32, 0.78, 0.12);
      l.userData.noFit = true; // side leaves don't count towards the body size
      l.scale.set(0.42, 0.64, 0.12);
      l.rotation.set(0.1, s * 0.6, s * -0.35);
    }
    for (const x of [-0.06, 0, 0.06]) part(g, new THREE.CylinderGeometry(0.03, 0.035, 0.24, 5), leafMat('#8cc46a'), x, 0.12, 0.02);
    return { core };
  },
  cabbage(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.56, 32, 24), v => { const k = 1 + 0.025 * Math.sin(v.x * 9) * Math.sin(v.y * 7); v.multiplyScalar(k); });
    const core = part(g, geo, skinMat(hex, 'veins', 0.7), 0, 0.66, 0);
    core.scale.y = 1.08;
    const outer = skinMat(shade(hex, 0.08), 'veins', 0.7);
    outer.side = THREE.DoubleSide;
    for (const phi of [0, Math.PI / 2, Math.PI]) {
      const shell = part(g, new THREE.SphereGeometry(0.63, 20, 14, phi - 0.85, 1.7, 1.0, 1.5), outer, 0, 0.66, 0);
      shell.scale.y = 1.05;
    }
    return { core };
  },
  cauliflower(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.55, 44, 32), v => {
      const k = 1 + 0.06 * Math.abs(Math.sin(v.x * 16) * Math.sin(v.y * 16) * Math.sin(v.z * 16));
      v.multiplyScalar(k);
    });
    const core = part(g, geo, skinMat(hex, 'bumps', 0.85), 0, 0.92, 0);
    core.scale.y = 0.88;
    part(g, new THREE.CylinderGeometry(0.22, 0.26, 0.5, 10), leafMat('#b9d68a'), 0, 0.25, 0);
    const leaf = new THREE.SphereGeometry(1, 12, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      if (Math.abs(Math.sin(a) + 1) < 0.35) continue; // keep the face clear
      const l = part(g, leaf, leafMat('#4f8f3a'), Math.cos(a) * 0.42, 0.5, Math.sin(a) * 0.42);
      l.scale.set(0.12, 0.42, 0.26);
      l.rotation.set(0, -a, 0);
      l.rotateZ(-0.5);
    }
    return { core, face: { eye: 0.62, mouth: 0.38 } };
  },
  broccoli(g, hex) {
    part(g, new THREE.CylinderGeometry(0.22, 0.28, 0.8, 10), leafMat('#9cc26a'), 0, 0.4, 0);
    const head = new THREE.Group();
    g.add(head);
    const fl = new THREE.IcosahedronGeometry(1, 2);
    displace(fl, v => v.multiplyScalar(1 + 0.08 * Math.sin(v.x * 9) * Math.sin(v.y * 9) * Math.sin(v.z * 9)));
    const mat = skinMat(hex, 'bumps', 0.9);
    const spots = [[0, 1.12, 0, 0.36], [0.3, 1.0, 0.1, 0.28], [-0.3, 1.0, 0.1, 0.28], [0.18, 1.02, -0.26, 0.28], [-0.18, 1.02, -0.26, 0.28],
      [0, 0.92, -0.32, 0.26], [0.32, 0.86, -0.12, 0.22], [-0.32, 0.86, -0.12, 0.22], [0, 0.9, 0.3, 0.26], [0.14, 1.3, 0.04, 0.22], [-0.16, 1.26, -0.1, 0.22]];
    for (const [x, y, z, r] of spots) { const m = part(head, fl, mat, x, y, z); m.scale.setScalar(r); }
    return { core: head, face: { eye: 0.55, mouth: 0.3 } };
  },
  pepper(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.55, 40, 30), v => {
      const yy = v.y / 0.55;
      const k = (1 + 0.11 * Math.cos(4 * ang(v))) * (1 - 0.12 * Math.max(0, -yy));
      v.x *= k; v.z *= k;
      if (yy > 0.75) v.y -= (yy - 0.75) * 0.2;
    });
    const core = part(g, geo, skinMat(hex, 'gloss', 0.22), 0, 0.68, 0);
    core.scale.y = 1.2;
    part(g, new THREE.CylinderGeometry(0.12, 0.14, 0.05, 10), leafMat('#3f7a2f'), 0, 1.28, 0);
    stem(g, 1.3, 0.22, 0.05, '#3f7a2f', 0.35);
    return { core };
  },
  pumpkin(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.6, 48, 30), v => {
      const k = 1 - 0.08 * (1 - Math.cos(10 * ang(v))) / 2;
      v.x *= k; v.z *= k;
      const r = Math.hypot(v.x, v.z) / 0.6;
      if (v.y > 0) v.y -= 0.12 * Math.max(0, 1 - r * 2.2);
    });
    const core = part(g, geo, skinMat(hex, 'lines', 0.55), 0, 0.7, 0);
    core.scale.y = 1.12;
    stem(g, 1.28, 0.3, 0.07, '#5f6a2a', 0.25);
    return { core };
  },
  radish(g, hex) {
    const geo = lathe([[0.001, 0], [0.02, 0.06], [0.05, 0.25], [0.18, 0.45], [0.42, 0.66], [0.53, 0.88], [0.49, 1.08], [0.32, 1.22], [0.08, 1.3], [0.001, 1.32]]);
    const core = part(g, geo, skinMat(hex, 'grad:#f4f1ea:bottom', 0.4), 0, 0, 0);
    fronds(g, 1.28, 5, 0.55, leafMat(LEAF), 0.4, 0.08);
    return { core, face: { eye: 0.72, mouth: 0.55 } };
  },
  apple(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.57, 36, 26), v => {
      const r = Math.hypot(v.x, v.z) / 0.57;
      if (v.y > 0) v.y -= 0.14 * Math.max(0, 1 - r * 1.7);
      else v.y += 0.08 * Math.max(0, 1 - r * 2);
      const k = 1 + 0.06 * (v.y / 0.57);
      v.x *= k; v.z *= k;
    });
    const core = part(g, geo, skinMat(hex, 'lines', 0.35), 0, 0.66, 0);
    core.scale.y = 1.12;
    stem(g, 1.18, 0.24, 0.035, STEM, 0.2);
    const leaf = crown(part(g, new THREE.SphereGeometry(1, 10, 6), leafMat(LEAF), 0.14, 1.32, 0));
    leaf.scale.set(0.16, 0.025, 0.07);
    leaf.rotation.z = 0.5;
    return { core };
  },
  banana(g, hex) {
    const geo = displace(new THREE.CylinderGeometry(0.34, 0.34, 1.5, 7, 24), v => {
      const t = (v.y + 0.75) / 1.5;
      const taper = Math.pow(Math.sin(Math.PI * (0.06 + t * 0.88)), 0.55);
      v.x *= taper; v.z *= taper;
      v.z += 0.42 * Math.pow(2 * (t - 0.5), 2);
    });
    const core = part(g, geo, skinMat(hex, 'lines', 0.45), 0, 0.75, -0.1);
    const tip = leafMat('#4a3520');
    part(g, new THREE.CylinderGeometry(0.035, 0.05, 0.14, 6), tip, 0, 0.02, 0.33);
    part(g, new THREE.CylinderGeometry(0.05, 0.07, 0.22, 6), leafMat('#7a6a2a'), 0, 1.54, 0.3).rotation.x = -0.4;
    return { core, face: { eye: 0.66, mouth: 0.52 } };
  },
  mango(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.5, 36, 26), v => { v.x += 0.05 * Math.cos(v.y * 3.2); });
    const core = part(g, geo, skinMat(hex, 'grad:#7fae3a:top', 0.4), 0, 0.72, 0);
    core.scale.set(1.05, 1.38, 0.86);
    core.rotation.z = 0.1;
    stem(g, 1.38, 0.1, 0.03, STEM, 0.2);
    return { core };
  },
  orange(g, hex) {
    const core = part(g, new THREE.SphereGeometry(0.58, 36, 26), skinMat(hex, 'dimple', 0.6), 0, 0.66, 0);
    core.scale.y = 1.1;
    stem(g, 1.28, 0.07, 0.04, '#4f7a35', 0);
    const leaf = crown(part(g, new THREE.SphereGeometry(1, 10, 6), leafMat(DARK_LEAF), 0.13, 1.33, 0));
    leaf.scale.set(0.16, 0.025, 0.08);
    leaf.rotation.z = 0.35;
    return { core };
  },
  grapes(g, hex) {
    const cluster = new THREE.Group();
    g.add(cluster);
    const geo = new THREE.SphereGeometry(0.19, 16, 12);
    const mat = skinMat(hex, 'gloss', 0.25);
    for (let i = 0; i < 6; i++) {
      const R = 0.42 * (1 - i * 0.15), y = 1.18 - i * 0.2;
      const n = Math.max(1, Math.round((2 * Math.PI * R) / 0.34));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + i * 0.5;
        part(cluster, geo, mat, Math.cos(a) * R, y, Math.sin(a) * R);
      }
      if (R > 0.2) part(cluster, geo, mat, 0, y, 0);
    }
    stem(g, 1.32, 0.22, 0.035, STEM, 0);
    const leaf = crown(part(g, new THREE.SphereGeometry(1, 10, 6), leafMat(LEAF), -0.18, 1.44, 0));
    leaf.scale.set(0.24, 0.025, 0.2);
    leaf.rotation.z = -0.3;
    return { core: cluster };
  },
  watermelon(g, hex) {
    const core = part(g, new THREE.SphereGeometry(0.56, 40, 28), skinMat(hex, 'stripes', 0.45), 0, 0.73, 0);
    core.scale.y = 1.3;
    stem(g, 1.44, 0.08, 0.03, '#5f7a35', 0.4);
    return { core };
  },
  pineapple(g, hex) {
    const core = part(g, new THREE.SphereGeometry(0.5, 36, 26), skinMat(hex, 'diamond', 0.8), 0, 0.66, 0);
    core.scale.y = 1.3;
    fronds(g, 1.25, 9, 0.62, leafMat('#3f8a3a'), 0.38, 0.09);
    fronds(g, 1.25, 5, 0.5, leafMat('#5faa45'), 0.12, 0.07, 0.6);
    return { core };
  },
  papaya(g, hex) {
    const geo = lathe([[0.001, 0], [0.28, 0.04], [0.46, 0.25], [0.51, 0.5], [0.45, 0.8], [0.33, 1.1], [0.2, 1.3], [0.05, 1.38], [0.001, 1.4]]);
    const core = part(g, geo, skinMat(hex, 'grad:#7fae3a:top', 0.4), 0, 0, 0);
    stem(g, 1.38, 0.1, 0.04, '#5f7a35', 0);
    return { core, face: { eye: 0.58, mouth: 0.42 } };
  },
  guava(g, hex) {
    const geo = lathe([[0.001, 0], [0.3, 0.05], [0.52, 0.35], [0.55, 0.62], [0.46, 0.92], [0.3, 1.15], [0.13, 1.26], [0.001, 1.28]]);
    const core = part(g, geo, skinMat(hex, 'speckle', 0.55), 0, 0, 0);
    stem(g, 1.26, 0.12, 0.03, STEM, 0.2);
    const leaf = crown(part(g, new THREE.SphereGeometry(1, 10, 6), leafMat(LEAF), -0.14, 1.38, 0));
    leaf.scale.set(0.18, 0.025, 0.08);
    leaf.rotation.z = -0.4;
    return { core, face: { eye: 0.6, mouth: 0.44 } };
  },
  pomegranate(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.56, 36, 26), v => { const k = 1 + 0.03 * Math.cos(6 * ang(v)); v.x *= k; v.z *= k; });
    const core = part(g, geo, skinMat(hex, 'mottled', 0.4), 0, 0.64, 0);
    core.scale.y = 1.06;
    const dark = leafMat(shade(hex, -0.12));
    part(g, new THREE.CylinderGeometry(0.12, 0.16, 0.14, 10), dark, 0, 1.24, 0);
    fronds(g, 1.28, 6, 0.16, dark, 0.5, 0.045);
    return { core };
  },
  strawberry(g, hex) {
    const geo = lathe([[0.001, 0], [0.08, 0.05], [0.3, 0.35], [0.48, 0.72], [0.52, 0.98], [0.42, 1.16], [0.2, 1.24], [0.001, 1.26]]);
    const core = part(g, geo, skinMat(hex, 'seeds', 0.35), 0, 0, 0);
    calyx(g, 1.23, 7, 0.55, leafMat(LEAF), 0.2);
    stem(g, 1.24, 0.18, 0.035, LEAF, 0.1);
    return { core, face: { eye: 0.66, mouth: 0.5 } };
  },
  jackfruit(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.52, 48, 36), v => {
      v.multiplyScalar(1 + 0.05 * Math.abs(Math.sin(v.x * 28) * Math.sin(v.y * 28) * Math.sin(v.z * 28)));
    });
    const core = part(g, geo, skinMat(hex, 'bumps', 0.8), 0, 0.72, 0);
    core.scale.set(1, 1.36, 0.95);
    stem(g, 1.42, 0.14, 0.06, '#6b5a2a', 0.15);
    return { core };
  },
  lychee(g, hex) {
    const geo = displace(new THREE.SphereGeometry(0.55, 44, 32), v => {
      v.multiplyScalar(1 + 0.035 * Math.abs(Math.sin(v.x * 20) * Math.sin(v.y * 20) * Math.sin(v.z * 20)));
    });
    const core = part(g, geo, skinMat(hex, 'bumps', 0.7), 0, 0.66, 0);
    core.scale.y = 1.12;
    stem(g, 1.27, 0.12, 0.03, STEM, 0.2);
    return { core };
  },
  coconut(g, hex) {
    const core = part(g, new THREE.SphereGeometry(0.57, 36, 26), skinMat(hex, 'fiber', 1), 0, 0.66, 0);
    core.scale.y = 1.1;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      crown(part(g, new THREE.SphereGeometry(0.06, 8, 6), leafMat('#2a1a0e'), Math.cos(a) * 0.12, 1.27, Math.sin(a) * 0.12)).scale.y = 0.5;
    }
    return { core };
  },
  lemon(g, hex) {
    const geo = lathe([[0.001, 0], [0.07, 0.04], [0.32, 0.2], [0.5, 0.5], [0.53, 0.68], [0.48, 0.92], [0.3, 1.16], [0.07, 1.3], [0.001, 1.34]]);
    const core = part(g, geo, skinMat(hex, 'dimple', 0.45), 0, 0, 0);
    stem(g, 1.32, 0.06, 0.04, '#7a8a35', 0);
    return { core, face: { eye: 0.64, mouth: 0.48 } };
  },
  lime(g, hex) {
    const geo = lathe([[0.001, 0], [0.08, 0.04], [0.4, 0.22], [0.55, 0.55], [0.55, 0.75], [0.42, 1.04], [0.1, 1.24], [0.001, 1.27]]);
    const core = part(g, geo, skinMat(hex, 'dimple', 0.45), 0, 0, 0);
    stem(g, 1.25, 0.06, 0.04, '#5f7a35', 0);
    return { core, face: { eye: 0.64, mouth: 0.48 } };
  },
};

const ray = new THREE.Raycaster();
// Finds the front surface (towards -Z) of the core at a given height and sideways offset.
function frontZ(core, x, y, fallback) {
  ray.set(new THREE.Vector3(x, y, -5), new THREE.Vector3(0, 0, 1));
  const hit = ray.intersectObject(core, true)[0];
  return hit ? hit.point.z : fallback;
}

// Builds a playable character. Forward is -Z, feet at y = 0.
export function buildCharacter({ char = 'potato', color = 0, hat = 'none', team = -1, variant = 0 } = {}) {
  const root = new THREE.Group();
  const wobble = new THREE.Group(); // squashes while walking (pivot at the feet)
  const body = new THREE.Group();
  wobble.add(body);
  root.add(wobble);
  const id = BUILDERS[char] ? char : 'potato';
  const hex = charColor(id, color);
  const { core, face = {} } = BUILDERS[id](body, hex, variant);

  // fit the main body (not leaves or stems) into the standard player size
  body.updateMatrixWorld(true);
  const box = new THREE.Box3();
  body.traverse(o => {
    if (!o.isMesh || o.userData.crown || o.userData.noFit) return;
    let p = o.parent, skip = false;
    while (p && p !== body) { if (p.userData.crown) skip = true; p = p.parent; }
    if (!skip) box.expandByObject(o);
  });
  const size = box.getSize(new THREE.Vector3());
  // slightly shorter than the hitbox so the little feet fit underneath
  const k = Math.min(1.36 / size.y, 1.12 / Math.max(size.x, size.z));
  body.scale.setScalar(k);
  const ctr = box.getCenter(new THREE.Vector3());
  body.position.set(-ctr.x * k, -box.min.y * k + 0.11, -ctr.z * k);
  wobble.updateMatrixWorld(true);

  // face on the front of the core: glossy eyes with irises, highlights and lids that blink
  const cb = new THREE.Box3().setFromObject(core);
  const eyeY = cb.min.y + (cb.max.y - cb.min.y) * (face.eye ?? 0.68);
  const mouthY = cb.min.y + (cb.max.y - cb.min.y) * (face.mouth ?? 0.52);
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const z = frontZ(core, s * 0.15, eyeY, -0.4);
    const eye = new THREE.Group();
    eye.position.set(s * 0.15, eyeY, z + 0.05);
    eye.add(new THREE.Mesh(faceGeo.eye, faceMats.white));
    const iris = new THREE.Mesh(faceGeo.iris, faceMats.iris);
    iris.position.set(0, 0, -0.072);
    const pupil = new THREE.Mesh(faceGeo.pupil, faceMats.black);
    pupil.position.set(0, 0, -0.093);
    const shine = new THREE.Mesh(faceGeo.shine, faceMats.shine);
    shine.position.set(0.025, 0.03, -0.108);
    eye.add(iris, pupil, shine);
    // eyelid: a skin-coloured cap that closes over the eye when blinking
    const lid = new THREE.Mesh(faceGeo.lid, lidMat(hex));
    lid.rotation.x = -Math.PI / 2;
    lid.visible = false;
    eye.add(lid);
    eye.userData.lid = lid;
    wobble.add(eye);
    eyes.push(eye);
    const brow = new THREE.Mesh(faceGeo.brow, faceMats.brow);
    brow.position.set(s * 0.15, eyeY + 0.145, z - 0.02);
    brow.rotation.z = s * -0.15;
    brow.userData.side = s;
    wobble.add(brow);
    brows.push(brow);
    // rosy cheeks
    const cz = frontZ(core, s * 0.27, mouthY + 0.04, -0.4);
    const cheek = new THREE.Mesh(faceGeo.cheek, faceMats.cheek);
    cheek.position.set(s * 0.27, mouthY + 0.04, cz - 0.004);
    cheek.rotation.y = Math.PI + s * 0.45;
    wobble.add(cheek);
  }
  const mz = frontZ(core, 0, mouthY, -0.45);
  const mouth = new THREE.Mesh(faceGeo.mouth, faceMats.mouth);
  mouth.position.set(0, mouthY, mz + 0.005);
  mouth.rotation.set(0.25, 0, Math.PI);
  wobble.add(mouth);
  const tongue = new THREE.Mesh(faceGeo.tongue, faceMats.tongue);
  tongue.position.set(0, mouthY - 0.05, mz + 0.012);
  tongue.rotation.set(0.25, Math.PI, 0);
  wobble.add(tongue);

  // little shoes that step while walking
  const feet = [];
  for (const s of [-1, 1]) {
    const foot = new THREE.Group();
    foot.position.set(s * 0.19, 0, 0);
    const shoe = new THREE.Mesh(faceGeo.shoe, faceMats.shoe);
    shoe.position.set(0, 0.075, -0.05);
    shoe.castShadow = true;
    const sole = new THREE.Mesh(faceGeo.sole, faceMats.sole);
    sole.position.set(0, 0.018, -0.05);
    foot.add(shoe, sole);
    root.add(foot);
    feet.push(foot);
  }

  // team ring at the feet
  if (team >= 0) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 32), std(TEAMS[team].color, 0.4, 0, { emissive: TEAMS[team].color, emissiveIntensity: 0.35 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    root.add(ring);
  }

  // hat sits on top of the body; leafy tops make way for it
  const top = box.max.y * k + body.position.y;
  if (hat !== 'none') body.traverse(o => { if (o.userData.crown) o.visible = false; });
  const hatMesh = buildHat(hat);
  hatMesh.position.y = top - 0.05;
  hatMesh.rotation.z = 0.08;
  wobble.add(hatMesh);

  const halfW = Math.min(0.55, (size.x * k) / 2);
  const gunPivot = new THREE.Group();
  gunPivot.position.set(Math.max(0.32, halfW * 0.85), 0.75, -0.25);
  root.add(gunPivot);
  // cartoon hands that hold the gun (they follow its pitch)
  const handMat = lidMat(hex);
  const hand = new THREE.Mesh(faceGeo.hand, handMat);
  hand.position.set(0, -0.1, 0.03);
  hand.castShadow = true;
  const offHand = new THREE.Mesh(faceGeo.hand, handMat);
  offHand.position.set(-0.05, -0.06, -0.26);
  offHand.castShadow = true;
  gunPivot.add(hand, offHand);
  root.userData = {
    body: wobble, gunPivot, gun: null, gunKey: null, char: id, hex, eyes, brows, feet, hands: [hand, offHand],
    skin: core.isMesh ? core.material : core.children.find(c => c.isMesh)?.material,
    seed: (variant * 7.31) % 10, step: 0, blinkAt: 0,
  };
  return root;
}

// Per-frame life for a character: blinking, stepping feet, eyebrows bouncing.
// speed: horizontal speed in m/s, t: time in ms, dt: seconds since the last frame.
export function animateCharacter(root, t, dt, speed = 0) {
  const u = root.userData;
  if (!u.eyes) return;
  // blink every few seconds (each character on its own rhythm)
  const cycle = 3200 + u.seed * 260;
  const ph = (t + u.seed * 1000) % cycle;
  const close = ph < 140 ? Math.sin((ph / 140) * Math.PI) : 0;
  for (const e of u.eyes) {
    const lid = e.userData.lid;
    lid.visible = close > 0.03;
    lid.scale.y = 0.05 + close;
    e.scale.y = 1 - close * 0.2;
  }
  // feet: a little walk cycle
  const moving = Math.min(1, speed / 4);
  u.step += dt * (4 + speed * 1.7) * (moving > 0.05 ? 1 : 0);
  u.feet.forEach((f, i) => {
    const s = Math.sin(u.step + i * Math.PI);
    f.position.z = s * 0.13 * moving;
    f.position.y = Math.max(0, Math.cos(u.step + i * Math.PI)) * 0.07 * moving;
    f.rotation.x = -s * 0.35 * moving;
  });
}

// See-through bubble shown around players who have joined but not started yet (they can't be hurt)
export function buildBubble() {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { color: { value: new THREE.Color(0x8fd8ff) }, time: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; uniform float time; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); float shimmer = 0.5 + 0.5 * sin(time * 3.0 + vN.y * 8.0);
        gl_FragColor = vec4(color + shimmer * 0.15, f * 0.85 + 0.06); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  m.scale.set(0.95, 1.05, 0.95);
  m.renderOrder = 4;
  return m;
}

const faceGeo = {
  eye: new THREE.SphereGeometry(0.11, 20, 14),
  iris: new THREE.SphereGeometry(0.058, 16, 12),
  pupil: new THREE.SphereGeometry(0.034, 12, 10),
  shine: new THREE.SphereGeometry(0.016, 8, 6),
  lid: new THREE.SphereGeometry(0.14, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  brow: roundedBox(0.15, 0.034, 0.034, 0.015),
  mouth: new THREE.TorusGeometry(0.09, 0.022, 8, 18, Math.PI),
  tongue: new THREE.CircleGeometry(0.035, 14),
  cheek: new THREE.CircleGeometry(0.055, 18),
  hand: new THREE.SphereGeometry(0.085, 16, 12),
  shoe: new THREE.SphereGeometry(1, 18, 12).scale(0.12, 0.075, 0.18),
  sole: new THREE.CylinderGeometry(0.115, 0.115, 0.03, 18).scale(1, 1, 1.5),
};
const faceMats = {
  white: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
  iris: new THREE.MeshPhysicalMaterial({ color: 0x5a3a1e, roughness: 0.3, clearcoat: 1 }),
  black: new THREE.MeshPhysicalMaterial({ color: 0x0a0a0a, roughness: 0.2, clearcoat: 1 }),
  shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  brow: std(0x3a2414, 0.7),
  mouth: std(0x3a1a10, 0.5),
  tongue: std(0xe8606a, 0.5, 0, { side: THREE.DoubleSide }),
  cheek: new THREE.MeshBasicMaterial({ color: 0xff6f7f, transparent: true, opacity: 0.35, depthWrite: false }),
  shoe: new THREE.MeshPhysicalMaterial({ color: 0x8a3b22, roughness: 0.45, clearcoat: 0.6 }),
  sole: std(0xf2ebdd, 0.8),
};
for (const m of Object.values(faceMats)) m.userData.keep = true;
const lidCache = new Map();
// Plain material in a slightly darker shade of the character colour (eyelids, hands)
function lidMat(hex) {
  if (!lidCache.has(hex)) {
    const m = new THREE.MeshPhysicalMaterial({ color: shade(hex, -0.06), roughness: 0.55, clearcoat: 0.3 });
    m.userData.keep = true;
    lidCache.set(hex, m);
  }
  return lidCache.get(hex);
}

// The main skin material of a character (used for the chunks flying off in death effects).
const charSkinCache = new Map();
export function charSkin(char, colorIdx = 0) {
  const id = BUILDERS[char] ? char : 'potato';
  const hex = charColor(id, colorIdx);
  const key = id + hex;
  if (!charSkinCache.has(key)) {
    const tmp = new THREE.Group();
    const { core } = BUILDERS[id](tmp, hex, 0);
    const mat = core.isMesh ? core.material : core.children.find(c => c.isMesh)?.material;
    const shared = new Set(lumpCache.values());
    tmp.traverse(o => { if (o.isMesh && !shared.has(o.geometry)) o.geometry.dispose(); });
    charSkinCache.set(key, mat || skinMat(hex));
  }
  return charSkinCache.get(key);
}

// Kept for older callers: a potato is just one of the characters.
export function buildPotato(opts = {}) { return buildCharacter({ ...opts, char: 'potato' }); }

// Small rounded nub in the character's colour (the first-person "hand")
export function buildNub(hex) {
  const m = new THREE.Mesh(lumpyGeometry(1), skinMat(hex, 'speckle', 0.7));
  return m;
}

export function setPotatoGun(potato, key) {
  const ud = potato.userData;
  if (ud.gunKey === key) return;
  if (ud.gun) ud.gunPivot.remove(ud.gun);
  const gun = buildGun(key);
  gun.scale.setScalar(0.9);
  gun.traverse(o => { if (o.isMesh) o.castShadow = true; });
  ud.gunPivot.add(gun);
  ud.gun = gun;
  ud.gunKey = key;
}

// ---------------------------------------------------------------- guns
let gunMats = null;
function getGunMats() {
  if (gunMats) return gunMats;
  seed = 5150;
  const grain = canvasTex(128, (g, s) => {
    g.fillStyle = '#8a5528'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${50 + rnd() * 40},${25 + rnd() * 20},10,${0.15 + rnd() * 0.3})`;
      g.lineWidth = 0.8 + rnd() * 1.6;
      const y = rnd() * s;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 3);
      g.stroke();
    }
  });
  const knurl = canvasTex(64, (g, s) => {
    g.fillStyle = '#2a2c30'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#1a1b1e'; g.lineWidth = 1.5;
    for (let i = -s; i < s * 2; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); g.beginPath(); g.moveTo(i, s); g.lineTo(i + s, 0); g.stroke(); }
  });
  knurl.repeat.set(2, 2);
  gunMats = {
    metal: new THREE.MeshPhysicalMaterial({ color: 0x2e3136, roughness: 0.32, metalness: 0.9, clearcoat: 0.3 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x6d737c, roughness: 0.25, metalness: 1 }),
    poly: new THREE.MeshPhysicalMaterial({ color: 0x24262a, roughness: 0.62, metalness: 0.05, clearcoat: 0.15 }),
    grip: new THREE.MeshStandardMaterial({ color: 0xffffff, map: knurl, bumpMap: knurl, bumpScale: 2, roughness: 0.8 }),
    wood: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: grain, bumpMap: grain, bumpScale: 1.2, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    accent: new THREE.MeshPhysicalMaterial({ color: 0xe8b84f, roughness: 0.3, metalness: 0.8, clearcoat: 0.6 }),
    brass: new THREE.MeshPhysicalMaterial({ color: 0xd9a441, roughness: 0.25, metalness: 1 }),
    olive: new THREE.MeshPhysicalMaterial({ color: 0x5b6b34, roughness: 0.55, metalness: 0.2, clearcoat: 0.3 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xb8322a, roughness: 0.45, clearcoat: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x3a6aa8, roughness: 0.04, metalness: 0.3, clearcoat: 1, emissive: 0x0a2244, emissiveIntensity: 0.6 }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
    glow: new THREE.MeshBasicMaterial({ color: 0x7dffb0 }),
  };
  for (const m of Object.values(gunMats)) m.userData.keep = true;
  return gunMats;
}

export function buildGun(key) {
  const g = new THREE.Group();
  const M = getGunMats();
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, r = 0.012) => add(roundedBox(w, h, d, Math.min(r, w * 0.3, h * 0.3, d * 0.3)), mat, x, y, z);
  const cyl = (r, len, mat, x, y, z, r2 = r, seg = 16) => {
    const m = add(new THREE.CylinderGeometry(r, r2, len, seg), mat, x, y, z);
    m.rotation.x = Math.PI / 2; return m;
  };
  // Picatinny rail: a strip with little teeth
  const rail = (len, x, y, z) => {
    box(0.042, 0.014, len, M.metal, x, y, z, 0.004);
    for (let i = 0; i < Math.floor(len / 0.028); i++) box(0.046, 0.01, 0.012, M.metal, x, y + 0.01, z - len / 2 + 0.014 + i * 0.028, 0.002);
  };
  // optic with lenses at both ends; `dot` adds a glowing red dot
  const scope = (len, r, y, z, dot) => {
    cyl(r, len, M.poly, 0, y, z);
    cyl(r * 1.25, 0.05, M.metal, 0, y, z - len / 2);
    cyl(r * 1.15, 0.05, M.metal, 0, y, z + len / 2);
    const front = add(new THREE.CircleGeometry(r * 1.1, 20), M.glass, 0, y, z - len / 2 - 0.026); front.rotation.y = Math.PI;
    add(new THREE.CircleGeometry(r * 1.0, 20), M.glass, 0, y, z + len / 2 + 0.026);
    cyl(r * 0.45, 0.05, M.metal, 0, y + r * 1.1, z); // turret
    box(0.03, 0.04, 0.03, M.metal, 0, y - r - 0.02, z - len * 0.3);
    box(0.03, 0.04, 0.03, M.metal, 0, y - r - 0.02, z + len * 0.3);
    if (dot) add(new THREE.SphereGeometry(0.006, 6, 4), M.dot, 0, y, z + len / 2 + 0.03);
  };
  const triggerGuard = (y, z) => {
    const t = add(new THREE.TorusGeometry(0.035, 0.007, 6, 14, Math.PI), M.metal, 0, y, z);
    t.rotation.set(0, Math.PI / 2, Math.PI);
    box(0.012, 0.04, 0.012, M.steel, 0, y + 0.005, z - 0.005, 0.004).rotation.x = 0.3; // trigger
  };
  let muzzle = -0.6;
  switch (key) {
    case 'rifle': {
      box(0.075, 0.1, 0.36, M.metal, 0, 0.005, -0.06);                  // upper receiver
      box(0.07, 0.07, 0.3, M.poly, 0, -0.06, -0.04);                     // lower receiver
      box(0.085, 0.09, 0.3, M.poly, 0, 0.005, -0.38, 0.02);               // handguard
      for (let i = 0; i < 4; i++) box(0.088, 0.02, 0.04, M.metal, 0, 0.005, -0.28 - i * 0.065, 0.006); // vents
      cyl(0.016, 0.24, M.steel, 0, 0.02, -0.62);                         // barrel
      cyl(0.026, 0.07, M.metal, 0, 0.02, -0.7, 0.024, 10);                // muzzle brake
      rail(0.42, 0, 0.065, -0.2);
      scope(0.11, 0.026, 0.115, -0.1, true);                              // red dot
      box(0.012, 0.045, 0.012, M.metal, 0, 0.09, -0.48, 0.004);          // front sight
      const mag = box(0.05, 0.17, 0.08, M.poly, 0, -0.16, -0.12, 0.012); // curved magazine
      mag.rotation.x = 0.22;
      box(0.05, 0.06, 0.07, M.poly, 0, -0.25, -0.15, 0.012).rotation.x = 0.4;
      box(0.05, 0.15, 0.06, M.grip, 0, -0.12, 0.08, 0.015).rotation.x = -0.35; // pistol grip
      triggerGuard(-0.1, 0.0);
      box(0.06, 0.1, 0.24, M.wood, 0, -0.03, 0.26, 0.025);               // wooden stock
      box(0.065, 0.12, 0.03, M.poly, 0, -0.03, 0.39, 0.012);              // butt pad
      box(0.02, 0.025, 0.04, M.accent, 0.04, 0.03, 0.04, 0.006);          // charging handle
      muzzle = -0.74; break;
    }
    case 'shotgun': {
      box(0.085, 0.11, 0.34, M.metal, 0, 0, -0.03);
      cyl(0.028, 0.62, M.steel, 0, 0.03, -0.5);                          // barrel
      cyl(0.024, 0.5, M.metal, 0, -0.03, -0.44);                         // tube magazine
      const pump = box(0.095, 0.075, 0.2, M.wood, 0, -0.03, -0.42, 0.025); // pump
      for (let i = 0; i < 5; i++) box(0.1, 0.008, 0.012, M.metal, 0, -0.03, -0.5 + i * 0.04, 0.003);
      pump.userData.pump = true;
      add(new THREE.SphereGeometry(0.009, 8, 6), M.brass, 0, 0.065, -0.79); // bead sight
      box(0.07, 0.12, 0.3, M.wood, 0, -0.05, 0.3, 0.03);                 // stock
      box(0.075, 0.13, 0.03, M.poly, 0, -0.05, 0.46, 0.012);
      box(0.05, 0.12, 0.06, M.wood, 0, -0.1, 0.12, 0.015).rotation.x = -0.3;
      triggerGuard(-0.08, 0.03);
      // side saddle with shells
      box(0.012, 0.05, 0.14, M.poly, 0.05, 0, -0.02, 0.004);
      for (let i = 0; i < 4; i++) {
        const sh = cyl(0.012, 0.05, M.red, 0.065, 0, -0.07 + i * 0.033, 0.012, 8);
        sh.rotation.set(0, 0, 0); sh.position.y = 0.005;
        add(new THREE.CylinderGeometry(0.013, 0.013, 0.012, 8), M.brass, 0.065, -0.026, -0.07 + i * 0.033);
      }
      muzzle = -0.81; break;
    }
    case 'sniper': {
      box(0.07, 0.09, 0.4, M.metal, 0, 0, -0.05);
      const barrel = cyl(0.02, 0.62, M.steel, 0, 0.02, -0.56);
      barrel.userData.fluted = true;
      for (let i = 0; i < 3; i++) cyl(0.022, 0.015, M.metal, 0, 0.02, -0.4 - i * 0.12);
      cyl(0.03, 0.08, M.metal, 0, 0.02, -0.89, 0.027, 10);                // muzzle brake
      scope(0.34, 0.04, 0.12, -0.07, false);
      box(0.025, 0.04, 0.025, M.metal, 0, 0.065, -0.18);
      box(0.025, 0.04, 0.025, M.metal, 0, 0.065, 0.04);
      cyl(0.01, 0.06, M.steel, 0.05, 0.02, 0.05).rotation.set(0, 0, Math.PI / 2); // bolt handle
      add(new THREE.SphereGeometry(0.018, 10, 8), M.steel, 0.085, 0.02, 0.05);
      box(0.065, 0.13, 0.3, M.wood, 0, -0.04, 0.3, 0.03);                // stock
      box(0.06, 0.05, 0.12, M.wood, 0, 0.04, 0.28, 0.02);                // cheek rest
      box(0.05, 0.13, 0.06, M.grip, 0, -0.1, 0.1, 0.015).rotation.x = -0.25;
      triggerGuard(-0.07, 0.02);
      box(0.04, 0.07, 0.07, M.poly, 0, -0.08, -0.04);                    // magazine
      for (const s of [-1, 1]) { const leg = cyl(0.007, 0.22, M.metal, s * 0.025, -0.03, -0.42); leg.rotation.x = Math.PI / 2 - 0.12; } // folded bipod
      muzzle = -0.93; break;
    }
    case 'smg': {
      box(0.075, 0.1, 0.3, M.metal, 0, 0, -0.04);
      box(0.07, 0.06, 0.12, M.poly, 0, 0.005, -0.24);
      cyl(0.028, 0.14, M.metal, 0, 0.02, -0.33);                         // short suppressor
      rail(0.18, 0, 0.06, -0.06);
      box(0.01, 0.03, 0.01, M.metal, 0, 0.08, -0.16, 0.003);
      box(0.012, 0.03, 0.02, M.metal, 0, 0.08, 0.06, 0.004);
      box(0.042, 0.26, 0.05, M.poly, 0, -0.17, -0.12, 0.01);             // stick magazine
      box(0.046, 0.12, 0.055, M.grip, 0, -0.1, 0.06, 0.014).rotation.x = -0.3;
      triggerGuard(-0.08, -0.01);
      // folding wire stock
      box(0.012, 0.012, 0.22, M.steel, 0.025, 0.01, 0.2, 0.004);
      box(0.012, 0.012, 0.22, M.steel, -0.025, 0.01, 0.2, 0.004);
      box(0.06, 0.07, 0.015, M.poly, 0, -0.01, 0.31, 0.006);
      box(0.06, 0.018, 0.05, M.accent, 0, 0.06, -0.12, 0.006);
      muzzle = -0.41; break;
    }
    case 'dmr': {
      box(0.072, 0.1, 0.42, M.metal, 0, 0, -0.06);
      box(0.08, 0.085, 0.22, M.wood, 0, -0.01, -0.36, 0.025);            // wooden handguard
      cyl(0.019, 0.3, M.steel, 0, 0.02, -0.58);
      cyl(0.024, 0.05, M.metal, 0, 0.02, -0.73);
      scope(0.2, 0.03, 0.11, -0.06, false);
      box(0.045, 0.15, 0.07, M.poly, 0, -0.13, -0.12, 0.012);            // box magazine
      box(0.05, 0.13, 0.06, M.grip, 0, -0.1, 0.08, 0.014).rotation.x = -0.3;
      triggerGuard(-0.08, 0.0);
      box(0.068, 0.12, 0.25, M.accent, 0, -0.03, 0.27, 0.03);           // golden stock
      box(0.072, 0.13, 0.03, M.poly, 0, -0.03, 0.41, 0.012);
      muzzle = -0.76; break;
    }
    case 'launcher': {
      cyl(0.085, 0.9, M.olive, 0, 0.03, -0.15, 0.085, 20);
      cyl(0.1, 0.09, M.metal, 0, 0.03, -0.6, 0.1, 20);
      cyl(0.105, 0.09, M.metal, 0, 0.03, 0.3, 0.095, 20);
      for (const z of [-0.35, 0.05]) cyl(0.089, 0.03, M.accent, 0, 0.03, z, 0.089, 20); // stripes
      box(0.045, 0.15, 0.06, M.grip, 0, -0.11, -0.05, 0.014);
      box(0.045, 0.12, 0.06, M.grip, 0, -0.1, -0.3, 0.014);
      triggerGuard(-0.08, -0.08);
      box(0.06, 0.09, 0.13, M.poly, -0.08, 0.11, -0.2, 0.015);          // sight box
      add(new THREE.CircleGeometry(0.025, 14), M.glass, -0.08, 0.11, -0.136);
      add(new THREE.SphereGeometry(0.006, 6, 4), M.glow, -0.08, 0.13, -0.135);
      const spud = new THREE.Mesh(lumpyGeometry(2), potatoMaterial(0));
      spud.scale.set(0.15, 0.15, 0.24); spud.rotation.x = Math.PI / 2; spud.position.set(0, 0.03, -0.66); g.add(spud);
      muzzle = -0.68; break;
    }
    case 'pistol':
    default: {
      box(0.05, 0.05, 0.22, M.metal, 0, 0.01, -0.06, 0.01);               // slide
      for (let i = 0; i < 5; i++) box(0.052, 0.035, 0.006, M.poly, 0, 0.015, 0.02 + i * 0.012, 0.002); // serrations
      box(0.046, 0.04, 0.2, M.poly, 0, -0.03, -0.05, 0.01);               // frame
      cyl(0.011, 0.03, M.steel, 0, 0.012, -0.18);
      box(0.045, 0.14, 0.065, M.grip, 0, -0.1, 0.03, 0.016).rotation.x = -0.2;
      triggerGuard(-0.06, -0.04);
      box(0.012, 0.016, 0.012, M.metal, 0, 0.043, -0.155, 0.003);
      box(0.03, 0.016, 0.012, M.metal, 0, 0.043, 0.04, 0.003);
      add(new THREE.SphereGeometry(0.004, 6, 4), M.glow, 0, 0.052, -0.155);
      box(0.02, 0.02, 0.02, M.accent, 0, 0.02, 0.06, 0.005);
      muzzle = -0.2; break;
    }
  }
  g.userData.muzzle = muzzle;
  return g;
}

// ---------------------------------------------------------------- small props
export function buildAmmoBox() {
  const g = new THREE.Group();
  const M = getGunMats();
  const body = new THREE.Mesh(roundedBox(0.62, 0.34, 0.4, 0.04), std(0x3f6b2f, 0.55, 0.15, { vertexColors: false }));
  g.add(body);
  const band = new THREE.Mesh(roundedBox(0.64, 0.08, 0.42, 0.02), std(0xf2c230, 0.4, 0.3));
  band.position.y = 0.02;
  g.add(band);
  const lid = new THREE.Mesh(roundedBox(0.6, 0.04, 0.38, 0.015), std(0x355a28, 0.5, 0.2));
  lid.position.y = 0.19;
  g.add(lid);
  for (let i = 0; i < 4; i++) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), M.brass);
    shell.position.set(-0.12 + i * 0.08, 0.27, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 10), M.steel);
    tip.position.y = 0.09;
    shell.add(tip);
    g.add(shell);
  }
  g.add(glowRing(0x7ed957));
  return g;
}

// Soft glowing ring under pickups so they are easy to spot
function glowRing(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.75, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = -0.5;
  m.userData.ring = true;
  return m;
}

export function buildMiniPotato(colorIdx = 0, glow = false) {
  const m = new THREE.Mesh(lumpyGeometry(1), glow
    ? new THREE.MeshPhysicalMaterial({ color: 0xff7a2a, roughness: 0.5, emissive: 0xff3300, emissiveIntensity: 0.9, clearcoat: 0.5 })
    : potatoMaterial(colorIdx));
  m.scale.set(0.22, 0.3, 0.2);
  return m;
}

// Hot Potato grenade pickup: a glowing spud with a ring
export function buildNadePickup() {
  const g = new THREE.Group();
  const p = buildMiniPotato(0, true);
  p.scale.multiplyScalar(1.3);
  g.add(p, glowRing(0xff7a2a));
  return g;
}

// ---------------------------------------------------------------- hiding places
// Bushes, hedges, tall grass, steam, desert brush and snowy shrubs. They don't collide:
// players walk in and are concealed. Each one gets its own materials so the one you're
// standing in can fade out (userData.fade) while the others stay solid.
let leafTexCache = null;
function leafTexture() {
  if (leafTexCache) return leafTexCache;
  seed = 6060;
  leafTexCache = canvasTex(256, (g, s) => {
    g.fillStyle = '#3f7f33'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 520; i++) {
      const x = rnd() * s, y = rnd() * s, a = rnd() * Math.PI, l = 8 + rnd() * 10;
      const c = new THREE.Color().setHSL(0.26 + rnd() * 0.07, 0.45 + rnd() * 0.25, 0.22 + rnd() * 0.22);
      g.fillStyle = '#' + c.getHexString();
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke();
      g.restore();
    }
  });
  return leafTexCache;
}

function blobGeo(r, seedN) {
  const geo = new THREE.IcosahedronGeometry(r, 2);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 5 + seedN) * Math.sin(v.y * 6 + seedN * 2) * Math.sin(v.z * 5 + seedN * 3);
    v.multiplyScalar(1 + n * 0.12 + Math.sin(v.x * 17 + v.z * 13) * 0.03);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildHide(h, idx = 0) {
  const g = new THREE.Group();
  g.position.set(h.x, h.y, h.z);
  seed = 8000 + idx * 131 + Math.round(h.x * 7 + h.z * 3);
  const fade = [];
  const mat = (opts) => { const m = new THREE.MeshStandardMaterial({ transparent: false, opacity: 1, ...opts }); fade.push(m); return m; };
  const rx = h.w / 2, rz = h.d / 2;
  switch (h.kind) {
    case 'bush': case 'brush': case 'hedge': {
      const dry = h.kind === 'brush';
      const leaf = mat({ map: leafTexture(), bumpMap: leafTexture(), bumpScale: 3, roughness: 0.85, color: dry ? 0xb59a5a : 0xffffff });
      if (h.kind === 'hedge') {
        const core = new THREE.Mesh(roundedBox(h.w, h.h * 0.92, h.d, 0.35), leaf);
        core.geometry.deleteAttribute('color');
        core.position.y = h.h * 0.46;
        core.castShadow = core.receiveShadow = true;
        g.add(core);
        const n = Math.max(3, Math.round((h.w + h.d) / 1.2));
        for (let i = 0; i < n; i++) {
          const b = new THREE.Mesh(blobGeo(0.55, i), leaf);
          const along = h.w > h.d;
          b.position.set(along ? -rx + 0.5 + rnd() * (h.w - 1) : (rnd() - 0.5) * h.w * 0.6, h.h * 0.86 + rnd() * 0.12,
            along ? (rnd() - 0.5) * h.d * 0.6 : -rz + 0.5 + rnd() * (h.d - 1));
          b.castShadow = true;
          g.add(b);
        }
      } else {
        // a dome of overlapping leafy blobs, tall enough to swallow a spud
        const n = dry ? 9 : 11;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
          const ring = i % 3 === 0 ? 0.25 : 0.72;
          const r = (0.75 + rnd() * 0.3) * Math.min(rx, rz) * (ring < 0.5 ? 0.85 : 0.62);
          const b = new THREE.Mesh(blobGeo(r, i + idx), leaf);
          b.position.set(Math.cos(a) * rx * ring, r * 0.85 + (ring < 0.5 ? h.h * 0.32 : 0.05), Math.sin(a) * rz * ring);
          b.scale.y = dry ? 0.85 : 1;
          b.castShadow = b.receiveShadow = true;
          g.add(b);
        }
        const top = new THREE.Mesh(blobGeo(Math.min(rx, rz) * 0.62, idx + 9), leaf);
        top.position.y = h.h - Math.min(rx, rz) * 0.45;
        top.castShadow = true;
        g.add(top);
        if (dry) {
          // twigs poking out
          const twig = mat({ color: 0x6b4a2a, roughness: 0.9 });
          for (let i = 0; i < 10; i++) {
            const t = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.8, 5), twig);
            const a = rnd() * Math.PI * 2;
            t.position.set(Math.cos(a) * rx * 0.8, 0.6 + rnd() * h.h * 0.6, Math.sin(a) * rz * 0.8);
            t.rotation.set(rnd() - 0.5, 0, Math.cos(a) * 0.9);
            g.add(t);
          }
        } else {
          // a sprinkle of flowers or berries
          const petal = mat({ color: [0xffd1e8, 0xfff1a8, 0xff6f6f][idx % 3], roughness: 0.5, emissive: 0x221111 });
          const fg = new THREE.SphereGeometry(0.06, 8, 6);
          for (let i = 0; i < 14; i++) {
            const a = rnd() * Math.PI * 2, y = 0.5 + rnd() * (h.h - 0.5);
            const f = new THREE.Mesh(fg, petal);
            const rr = Math.sqrt(Math.max(0, 1 - Math.pow((y - h.h * 0.5) / (h.h * 0.6), 2)));
            f.position.set(Math.cos(a) * rx * 0.95 * rr, y, Math.sin(a) * rz * 0.95 * rr);
            g.add(f);
          }
        }
      }
      break;
    }
    case 'grass': {
      // dense tall grass: instanced blades plus a darker filling so nobody peeks through
      const blade = new THREE.PlaneGeometry(0.16, 1, 1, 4);
      const p = blade.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) + 0.5;
        p.setX(i, p.getX(i) * (1 - y * 0.85));
        p.setZ(i, y * y * 0.25);
        p.setY(i, y);
      }
      blade.computeVertexNormals();
      const bm = mat({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.7, vertexColors: false });
      const count = Math.round(h.w * h.d * 42);
      const inst = new THREE.InstancedMesh(blade, bm, count);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
      const col = new THREE.Color();
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
        ps.set(Math.cos(a) * rx * rr, 0, Math.sin(a) * rz * rr);
        e.set((rnd() - 0.5) * 0.3, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.3);
        q.setFromEuler(e);
        const hh = h.h * (0.75 + rnd() * 0.45) * (1 - rr * 0.25);
        sc.set(1 + rnd(), hh, 1);
        m4.compose(ps, q, sc);
        inst.setMatrixAt(i, m4);
        inst.setColorAt(i, col.setHSL(0.2 + rnd() * 0.09, 0.5 + rnd() * 0.2, 0.3 + rnd() * 0.18));
      }
      inst.castShadow = true;
      g.add(inst);
      const fill = mat({ color: 0x3f6f2a, roughness: 1 });
      const core = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), fill);
      core.scale.set(rx * 0.72, h.h * 0.62, rz * 0.72);
      core.position.y = h.h * 0.32;
      g.add(core);
      g.userData.sway = inst;
      break;
    }
    case 'steam': {
      // a floor grate venting thick steam
      const grate = new THREE.Mesh(new THREE.CylinderGeometry(rx * 0.55, rx * 0.6, 0.12, 24), std(0x2a2c30, 0.45, 0.8));
      grate.position.y = 0.06;
      g.add(grate);
      const bars = std(0x55595f, 0.4, 0.9);
      for (let i = -3; i <= 3; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(rx * 1.05, 0.05, 0.05), bars);
        bar.position.set(0, 0.13, i * rx * 0.14);
        g.add(bar);
      }
      const puffs = [];
      for (let i = 0; i < 26; i++) {
        const sm = new THREE.SpriteMaterial({ map: puffTexture(), color: 0xf4f1ea, transparent: true, opacity: 0.9, depthWrite: false });
        fade.push(sm);
        const s = new THREE.Sprite(sm);
        s.userData = { ph: rnd(), ox: (rnd() - 0.5) * rx * 0.9, oz: (rnd() - 0.5) * rz * 0.9, sp: 0.25 + rnd() * 0.25 };
        g.add(s);
        puffs.push(s);
      }
      g.userData.puffs = puffs;
      break;
    }
    case 'snowbush': {
      const leaf = mat({ map: leafTexture(), color: 0x7fa58a, roughness: 0.85, bumpMap: leafTexture(), bumpScale: 2 });
      const snow = mat({ color: 0xf6fbff, roughness: 0.7 });
      const spots = [[0, 0, 1], [0.6, 0.3, 0.75], [-0.55, 0.4, 0.8], [0.15, -0.6, 0.78], [-0.2, 0.65, 0.7]];
      for (const [px, pz, s] of spots) {
        for (let k = 0; k < 3; k++) {
          const c = new THREE.Mesh(new THREE.ConeGeometry((1.3 - k * 0.35) * s * Math.min(rx, rz) * 0.8, 1.1 * s, 9), k === 2 ? snow : leaf);
          c.position.set(px * rx * 0.7, (0.55 + k * 0.55) * s * (h.h / 2), pz * rz * 0.7);
          c.castShadow = true;
          g.add(c);
        }
      }
      const drift = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), snow);
      drift.scale.set(rx * 0.95, h.h * 0.55, rz * 0.95);
      g.add(drift);
      break;
    }
  }
  g.userData.fade = fade;
  g.userData.kind = h.kind;
  g.userData.opacity = 1;
  return g;
}

// Gentle motion for hiding places: swaying grass, rising steam, and fading the one you stand in.
export function animateHide(g, t, dt, inside) {
  const u = g.userData;
  const want = inside ? (u.kind === 'steam' ? 0.25 : 0.32) : 1;
  u.opacity += (want - u.opacity) * Math.min(1, dt * 8);
  for (const m of u.fade) {
    if (m.isSpriteMaterial) continue; // steam puffs fade below
    m.opacity = u.opacity;
    m.transparent = u.opacity < 0.98;
    m.depthWrite = !m.transparent;
  }
  if (u.sway) u.sway.rotation.z = Math.sin(t / 900 + g.position.x) * 0.02;
  else if (u.kind !== 'steam') g.rotation.z = Math.sin(t / 1300 + g.position.x) * 0.006;
  if (u.puffs) {
    for (const s of u.puffs) {
      const d = s.userData;
      const ph = (d.ph + t / 1000 * d.sp) % 1;
      s.position.set(d.ox * (1 + ph * 0.6), 0.2 + ph * 3.2, d.oz * (1 + ph * 0.6));
      const sz = 1.2 + ph * 2.4;
      s.scale.set(sz, sz, 1);
      s.material.opacity = Math.sin(ph * Math.PI) * 0.9 * (inside ? 0.35 : 1);
    }
  }
}

// ---------------------------------------------------------------- ambient particles
// Floating motes that give each map some life: pollen, factory embers, dust, snow.
export function buildAmbient(theme, size, count = 500) {
  const cfg = {
    farm: { color: 0xfff6c8, size: 0.09, fall: -0.05, drift: 0.4, opacity: 0.7, blend: THREE.AdditiveBlending },
    town: { color: 0xffffff, size: 0.08, fall: -0.04, drift: 0.35, opacity: 0.55, blend: THREE.AdditiveBlending },
    factory: { color: 0xffa14a, size: 0.08, fall: -0.5, drift: 0.3, opacity: 0.85, blend: THREE.AdditiveBlending },
    canyon: { color: 0xe8c48c, size: 0.12, fall: 0.05, drift: 1.4, opacity: 0.45, blend: THREE.NormalBlending },
    snow: { color: 0xffffff, size: 0.16, fall: 1.1, drift: 0.5, opacity: 0.95, blend: THREE.NormalBlending },
  }[theme] || { color: 0xffffff, size: 0.08, fall: 0, drift: 0.3, opacity: 0.5, blend: THREE.AdditiveBlending };
  const pos = new Float32Array(count * 3);
  const ext = size + 6;
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * ext;
    pos[i * 3 + 1] = Math.random() * 14;
    pos[i * 3 + 2] = (Math.random() * 2 - 1) * ext;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: cfg.color, size: cfg.size, map: softTexture(), transparent: true, opacity: cfg.opacity, depthWrite: false, blending: cfg.blend, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData = { cfg, ext };
  return pts;
}

export function animateAmbient(pts, t, dt) {
  const { cfg, ext } = pts.userData;
  const a = pts.geometry.attributes.position;
  const arr = a.array;
  for (let i = 0; i < arr.length; i += 3) {
    arr[i] += Math.sin(t / 2000 + i) * cfg.drift * dt;
    arr[i + 1] -= cfg.fall * dt * (0.6 + (i % 7) / 10);
    arr[i + 2] += Math.cos(t / 2300 + i * 0.7) * cfg.drift * dt;
    if (arr[i + 1] < 0) arr[i + 1] += 14;
    if (arr[i + 1] > 14) arr[i + 1] -= 14;
    if (arr[i] > ext) arr[i] -= ext * 2; else if (arr[i] < -ext) arr[i] += ext * 2;
    if (arr[i + 2] > ext) arr[i + 2] -= ext * 2; else if (arr[i + 2] < -ext) arr[i + 2] += ext * 2;
  }
  a.needsUpdate = true;
}

// ---------------------------------------------------------------- ground detail
// Instanced grass tufts and little flowers on grassy floors (only where nothing stands).
export function buildGroundDetail(map, density = 1) {
  const g = new THREE.Group();
  if (density <= 0) return g;
  const grassy = map.boxes.filter(b => b[6] === MAT.GRASS && b[4] <= 0.05 && (b[3] - b[0]) > 20);
  if (!grassy.length) return g;
  seed = 4400 + map.size;
  const blade = new THREE.PlaneGeometry(0.08, 0.35, 1, 2);
  const p = blade.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.175; p.setX(i, p.getX(i) * (1 - y * 2.2)); p.setY(i, y); p.setZ(i, y * y * 0.6); }
  blade.computeVertexNormals();
  const count = Math.round(2400 * density);
  const inst = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.85 }), count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), col = new THREE.Color();
  const blocked = (x, z) => map.boxes.some(b => b[4] > 0.05 && x > b[0] - 0.2 && x < b[3] + 0.2 && z > b[2] - 0.2 && z < b[5] + 0.2);
  let n = 0;
  for (let tries = 0; n < count && tries < count * 3; tries++) {
    const x = (rnd() * 2 - 1) * map.size, z = (rnd() * 2 - 1) * map.size;
    if (blocked(x, z)) continue;
    for (let k = 0; k < 3 && n < count; k++) {
      ps.set(x + (rnd() - 0.5) * 0.3, 0, z + (rnd() - 0.5) * 0.3);
      e.set(0, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.4);
      q.setFromEuler(e);
      const s = 0.7 + rnd() * 0.9;
      sc.set(s, s, s);
      m4.compose(ps, q, sc);
      inst.setMatrixAt(n, m4);
      inst.setColorAt(n, col.setHSL(0.24 + rnd() * 0.06, 0.45 + rnd() * 0.2, 0.28 + rnd() * 0.15));
      n++;
    }
  }
  inst.count = n;
  inst.receiveShadow = true;
  g.add(inst);
  // flowers
  const fcount = Math.round(260 * density);
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), fcount);
  let f = 0;
  for (let tries = 0; f < fcount && tries < fcount * 4; tries++) {
    const x = (rnd() * 2 - 1) * map.size, z = (rnd() * 2 - 1) * map.size;
    if (blocked(x, z)) continue;
    ps.set(x, 0.18 + rnd() * 0.1, z);
    m4.compose(ps, q.identity(), sc.set(1, 0.7, 1));
    fl.setMatrixAt(f, m4);
    fl.setColorAt(f, col.set([0xffffff, 0xffe066, 0xff8fb1, 0xb18fff][Math.floor(rnd() * 4)]));
    f++;
  }
  fl.count = f;
  g.add(fl);
  return g;
}
