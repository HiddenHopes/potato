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

let matCache = null;
export function mapMaterials() {
  if (matCache) return matCache;
  matCache = {};
  for (const k of Object.keys(TEX_BUILDERS)) {
    const id = Number(k);
    seed = 1000 + id * 77;
    const map = canvasTex(128, TEX_BUILDERS[k]);
    const metal = [MAT.METAL, MAT.CONTAINER_B, MAT.CONTAINER_R].includes(id) ? 0.3 : 0;
    const rough = id === MAT.ICE ? 0.18 : id === MAT.METAL ? 0.55 : 0.9;
    matCache[k] = std(0xffffff, rough, id === MAT.ICE ? 0.1 : metal, { map });
    matCache[k].userData.keep = true;
  }
  return matCache;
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
  return g;
}

export function buildMapMeshes(map) {
  const mats = mapMaterials();
  const group = new THREE.Group();
  for (const b of map.boxes) {
    const w = b[3] - b[0], h = b[4] - b[1], d = b[5] - b[2];
    const mesh = new THREE.Mesh(tiledBox(w, h, d, TEX_SCALE[b[6]] || 2), mats[b[6]]);
    mesh.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
    mesh.castShadow = w * h * d < 4000;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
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
  const m = std(0xffffff, rough, 0, { map });
  m.userData.keep = true;
  skinCache.set(key, m);
  return m;
}

const leafCache = new Map();
const leafMat = hex => {
  if (!leafCache.has(hex)) { const m = std(hex, 0.75, 0, { side: THREE.DoubleSide }); m.userData.keep = true; leafCache.set(hex, m); }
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
  const k = Math.min(1.45 / size.y, 1.12 / Math.max(size.x, size.z));
  body.scale.setScalar(k);
  const ctr = box.getCenter(new THREE.Vector3());
  body.position.set(-ctr.x * k, -box.min.y * k + 0.02, -ctr.z * k);
  wobble.updateMatrixWorld(true);

  // face on the front of the core
  const cb = new THREE.Box3().setFromObject(core);
  const eyeY = cb.min.y + (cb.max.y - cb.min.y) * (face.eye ?? 0.68);
  const mouthY = cb.min.y + (cb.max.y - cb.min.y) * (face.mouth ?? 0.52);
  const white = faceMats.white, black = faceMats.black;
  for (const s of [-1, 1]) {
    const z = frontZ(core, s * 0.15, eyeY, -0.4);
    const eye = new THREE.Mesh(faceGeo.eye, white);
    eye.position.set(s * 0.15, eyeY, z + 0.05);
    const pupil = new THREE.Mesh(faceGeo.pupil, black);
    pupil.position.set(0, 0, -0.08);
    eye.add(pupil);
    wobble.add(eye);
    const brow = new THREE.Mesh(faceGeo.brow, faceMats.brow);
    brow.position.set(s * 0.15, eyeY + 0.14, z - 0.02);
    brow.rotation.z = s * -0.15;
    wobble.add(brow);
  }
  const mz = frontZ(core, 0, mouthY, -0.45);
  const mouth = new THREE.Mesh(faceGeo.mouth, faceMats.mouth);
  mouth.position.set(0, mouthY, mz + 0.005);
  mouth.rotation.set(0.25, 0, Math.PI);
  wobble.add(mouth);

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
  root.userData = { body: wobble, gunPivot, gun: null, gunKey: null, char: id, hex };
  return root;
}

const faceGeo = {
  eye: new THREE.SphereGeometry(0.11, 14, 10),
  pupil: new THREE.SphereGeometry(0.055, 10, 8),
  brow: new THREE.BoxGeometry(0.14, 0.03, 0.03),
  mouth: new THREE.TorusGeometry(0.09, 0.022, 6, 14, Math.PI),
};
const faceMats = { white: std(0xffffff, 0.3), black: std(0x111111, 0.3), brow: std(0x3a2414), mouth: std(0x3a1a10) };
for (const m of Object.values(faceMats)) m.userData.keep = true;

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
export function buildGun(key) {
  const g = new THREE.Group();
  const dark = std(0x2b2d31, 0.45, 0.6);
  const mid = std(0x4b4f57, 0.5, 0.5);
  const wood = std(0x7a4a24, 0.8);
  const accent = std(0xe0b450, 0.5, 0.3);
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const cyl = (r, len, mat, x, y, z, r2 = r) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, len, 12), mat);
    m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m;
  };
  let muzzle = -0.6;
  switch (key) {
    case 'rifle':
      box(0.08, 0.12, 0.5, dark, 0, 0, -0.1);
      cyl(0.022, 0.36, mid, 0, 0.02, -0.52);
      box(0.06, 0.2, 0.08, dark, 0, -0.14, -0.12).rotation.x = 0.25;
      box(0.07, 0.12, 0.24, wood, 0, -0.02, 0.26);
      box(0.06, 0.1, 0.06, wood, 0, -0.1, 0.06).rotation.x = -0.4;
      box(0.02, 0.05, 0.02, accent, 0, 0.09, -0.3);
      box(0.08, 0.06, 0.18, wood, 0, -0.03, -0.32);
      muzzle = -0.72; break;
    case 'shotgun':
      box(0.09, 0.12, 0.42, dark, 0, 0, -0.05);
      cyl(0.03, 0.6, mid, 0, 0.03, -0.5);
      cyl(0.026, 0.5, mid, 0, -0.035, -0.45);
      box(0.1, 0.08, 0.2, wood, 0, -0.04, -0.42);
      box(0.07, 0.14, 0.28, wood, 0, -0.04, 0.3);
      muzzle = -0.8; break;
    case 'sniper':
      box(0.07, 0.1, 0.55, dark, 0, 0, -0.05);
      cyl(0.02, 0.6, mid, 0, 0.02, -0.62);
      cyl(0.045, 0.32, std(0x15171a, 0.3, 0.7), 0, 0.12, -0.08);
      box(0.03, 0.05, 0.03, dark, 0, 0.07, -0.18);
      box(0.03, 0.05, 0.03, dark, 0, 0.07, 0.02);
      box(0.07, 0.15, 0.3, wood, 0, -0.05, 0.33);
      box(0.05, 0.14, 0.06, dark, 0, -0.12, -0.05);
      muzzle = -0.92; break;
    case 'smg':
      box(0.08, 0.12, 0.36, dark, 0, 0, -0.04);
      cyl(0.022, 0.18, mid, 0, 0.02, -0.3);
      box(0.05, 0.28, 0.06, dark, 0, -0.18, -0.1);
      box(0.05, 0.12, 0.06, mid, 0, -0.1, 0.08).rotation.x = -0.3;
      box(0.04, 0.04, 0.2, mid, 0, 0, 0.22);
      box(0.06, 0.02, 0.06, accent, 0, 0.07, -0.12);
      muzzle = -0.4; break;
    case 'dmr':
      box(0.075, 0.12, 0.52, dark, 0, 0, -0.06);
      cyl(0.022, 0.42, mid, 0, 0.02, -0.52);
      cyl(0.035, 0.2, std(0x15171a, 0.3, 0.7), 0, 0.11, -0.06);
      box(0.05, 0.16, 0.07, dark, 0, -0.12, -0.12);
      box(0.07, 0.13, 0.26, accent, 0, -0.03, 0.27);
      muzzle = -0.74; break;
    case 'launcher': {
      cyl(0.085, 0.9, std(0x556b2f, 0.7, 0.2), 0, 0.03, -0.15);
      cyl(0.1, 0.08, dark, 0, 0.03, -0.6);
      cyl(0.1, 0.08, dark, 0, 0.03, 0.3);
      box(0.05, 0.16, 0.06, dark, 0, -0.12, -0.05);
      box(0.06, 0.08, 0.12, accent, 0, 0.14, -0.2);
      const spud = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), potatoMaterial(0));
      spud.scale.set(1, 1, 1.6); spud.position.set(0, 0.03, -0.64); g.add(spud);
      muzzle = -0.66; break;
    }
    case 'pistol':
    default:
      box(0.06, 0.08, 0.26, dark, 0, 0, -0.06);
      box(0.055, 0.15, 0.07, wood, 0, -0.1, 0.03).rotation.x = -0.2;
      box(0.02, 0.03, 0.02, accent, 0, 0.055, -0.17);
      muzzle = -0.2; break;
  }
  g.userData.muzzle = muzzle;
  return g;
}

// ---------------------------------------------------------------- small props
export function buildAmmoBox() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.4), std(0x3f6b2f, 0.7));
  g.add(b);
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.42), std(0xf2c230, 0.5));
  g.add(s);
  return g;
}

export function buildMiniPotato(colorIdx = 0, glow = false) {
  const m = new THREE.Mesh(lumpyGeometry(1), glow ? std(0xff7a2a, 0.6, 0, { emissive: 0xff3300, emissiveIntensity: 0.6 }) : potatoMaterial(colorIdx));
  m.scale.set(0.22, 0.3, 0.2);
  return m;
}
