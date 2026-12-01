// Procedural models and textures: potatoes, hats, guns and map materials.
import * as THREE from 'three';
import { COLORS, TEAMS } from '/shared/constants.js';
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
};
const TEX_SCALE = { [MAT.GRASS]: 6, [MAT.CONCRETE]: 4, [MAT.DIRT]: 3 };

let matCache = null;
export function mapMaterials() {
  if (matCache) return matCache;
  matCache = {};
  for (const k of Object.keys(TEX_BUILDERS)) {
    seed = 1000 + Number(k) * 77;
    const map = canvasTex(128, TEX_BUILDERS[k]);
    const metal = [MAT.METAL, MAT.CONTAINER_B, MAT.CONTAINER_R].includes(Number(k)) ? 0.3 : 0;
    matCache[k] = std(0xffffff, 0.9, metal, { map });
  }
  return matCache;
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
  if (!texCache.has(hex)) texCache.set(hex, std(0xffffff, 0.85, 0, { map: potatoTexture(hex) }));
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

// Builds a potato character. Forward is -Z.
export function buildPotato({ color = 0, hat = 'none', team = -1, variant = 0 } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Mesh(lumpyGeometry(variant % 4), potatoMaterial(color));
  body.scale.set(0.95, 1.36, 0.88);
  body.position.y = 0.75;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  const white = std(0xffffff, 0.3);
  const black = std(0x111111, 0.3);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), white);
    eye.position.set(s * 0.15, 1.02, -0.39);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), black);
    pupil.position.set(0, 0, -0.08);
    eye.add(pupil);
    root.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), std(0x3a2414));
    brow.position.set(s * 0.15, 1.16, -0.43);
    brow.rotation.z = s * -0.15;
    root.add(brow);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 14, Math.PI), std(0x3a1a10));
  mouth.position.set(0, 0.82, -0.45);
  mouth.rotation.set(0.25, 0, Math.PI);
  root.add(mouth);

  if (team >= 0) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.535, 0.05, 8, 28), std(TEAMS[team].color, 0.5));
    band.rotation.x = Math.PI / 2;
    band.scale.set(1, 0.93, 1);
    band.position.y = 0.55;
    root.add(band);
  }

  const hatMesh = buildHat(hat);
  hatMesh.position.y = 1.45;
  hatMesh.rotation.z = 0.08;
  root.add(hatMesh);

  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.42, 0.75, -0.25);
  root.add(gunPivot);
  root.userData = { body, gunPivot, gun: null, gunKey: null };
  return root;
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
