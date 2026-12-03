// Funny, character-specific death effects: every fruit and vegetable falls apart in its own way.
// Tomatoes splat into ketchup, onions peel into rings (and make the killer cry), bananas leave a
// slippery peel, apples get eaten down to the core, watermelons crack open, and so on.
import * as THREE from 'three';
import * as M from './models.js';

// line: '{k}' = killer, '{v}' = victim. title: big text on your own death screen.
// fx: effect recipe. sound: squish | splat | crunch | pop | sizzle | boing.
// screen: a short full-screen effect for the killer (tears, spicy, citrus) or anyone close (stink).
export const DEATH = {
  potato:      { title: 'Mashed!',        line: '{k} mashed {v}',                         juice: '#f4e4b8', flesh: '#f4e4b8', fx: ['chunks', 'fries', 'splat', 'mash'], sound: 'squish' },
  tomato:      { title: 'Ketchup!',       line: '{k} turned {v} into ketchup',            juice: '#c81e1e', flesh: '#e8463a', fx: ['splat', 'chunks', 'seeds', 'droplets'], seed: '#f2d56a', sound: 'splat' },
  onion:       { title: 'Peeled to tears!', line: '{k} peeled {v} (and cried)',           juice: '#f4eedf', flesh: '#f1ead6', fx: ['rings', 'chunks'], screen: 'tears', sound: 'crunch' },
  carrot:      { title: 'Snapped!',       line: '{k} snapped {v} in half',                juice: '#f6a04a', flesh: '#f39a3e', fx: ['snap', 'leaves', 'chunks'], sound: 'crunch' },
  cucumber:    { title: 'Pickled!',       line: '{k} pickled {v}',                        juice: '#cfe8a0', flesh: '#d6eda8', fx: ['coins', 'droplets'], seed: '#f4f1d2', sound: 'crunch' },
  eggplant:    { title: 'Popped!',        line: '{k} popped {v} like a balloon',          juice: '#efe3c8', flesh: '#efe5cc', fx: ['pop', 'chunks', 'puff'], puff: '#b892d8', sound: 'pop' },
  okra:        { title: 'Slimed!',        line: '{k} slimed {v}',                         juice: '#9ccf5a', flesh: '#c9e39a', fx: ['goo', 'chunks', 'splat', 'seeds'], seed: '#f3f1d8', sound: 'splat' },
  spinach:     { title: 'Tossed salad!',  line: '{k} tossed {v} into a salad',            juice: '#3a8a35', flesh: '#4f9a3a', fx: ['leaves', 'leaves', 'chunks'], leaf: '#3f8f35', sound: 'crunch' },
  cabbage:     { title: 'Coleslaw!',      line: '{k} shredded {v} into coleslaw',         juice: '#d8efc0', flesh: '#e6f3d2', fx: ['leaves', 'shreds', 'chunks'], leaf: '#a9d48a', sound: 'crunch' },
  cauliflower: { title: 'Riced!',         line: '{k} riced {v}',                          juice: '#f3ecd9', flesh: '#f3ecd9', fx: ['florets', 'chunks', 'puff'], puff: '#ffffff', sound: 'crunch' },
  broccoli:    { title: 'Floretted!',     line: '{k} chopped {v} into florets',           juice: '#7fb34a', flesh: '#b5d68a', fx: ['florets', 'chunks'], sound: 'crunch' },
  pepper:      { title: 'Roasted!',       line: '{k} roasted {v}',                        juice: '#ffb04a', flesh: '#f4f0e0', fx: ['flame', 'chunks', 'seeds', 'puff'], seed: '#f6eed0', puff: '#6a5a50', screen: 'spicy', sound: 'sizzle' },
  pumpkin:     { title: 'Pumpkin pie!',   line: '{k} smashed {v} into pie',               juice: '#f39a2e', flesh: '#f6a33c', fx: ['chunks', 'seeds', 'splat', 'halves'], seed: '#f6ecd0', sound: 'splat' },
  radish:      { title: 'Uprooted!',      line: '{k} uprooted {v}',                       juice: '#f4f1ea', flesh: '#f6f3ee', fx: ['spin', 'chunks', 'leaves'], sound: 'pop' },
  apple:       { title: 'Cored!',         line: '{k} ate {v} down to the core',           juice: '#f4ecc0', flesh: '#f7f0cf', fx: ['chunks', 'core', 'droplets'], sound: 'crunch' },
  banana:      { title: 'Banana split!',  line: '{k} split {v} (mind the peel)',          juice: '#f8efc0', flesh: '#f7efc8', fx: ['peel', 'chunks'], sound: 'squish' },
  mango:       { title: 'Smoothie!',      line: '{k} blended {v} into a smoothie',        juice: '#f8a21c', flesh: '#ffb43a', fx: ['splat', 'halves', 'droplets'], sound: 'splat' },
  orange:      { title: 'Squeezed!',      line: '{k} squeezed {v} (right in the eye)',    juice: '#ffa21f', flesh: '#ff9a1f', fx: ['segments', 'droplets', 'splat'], screen: 'citrus', sound: 'splat' },
  grapes:      { title: 'Raisins!',       line: '{k} turned {v} into raisins',            juice: '#7a3a8a', flesh: '#b6d07a', fx: ['grapes', 'splat'], sound: 'boing' },
  watermelon:  { title: 'Cracked open!',  line: '{k} cracked {v} wide open',              juice: '#ff4f6a', flesh: '#ff5a6e', fx: ['halves', 'seeds', 'splat', 'droplets'], seed: '#1a1a1a', fleshTex: 'melon', sound: 'splat' },
  pineapple:   { title: 'Crown launched!', line: '{k} launched {v}\'s crown into orbit',  juice: '#f8d84a', flesh: '#ffe066', fx: ['crown', 'chunks', 'droplets'], sound: 'boing' },
  papaya:      { title: 'Split!',         line: '{k} split {v} in two',                   juice: '#ff8a3a', flesh: '#ff8a3a', fx: ['halves', 'seeds', 'splat'], seed: '#1a1a1a', fleshTex: 'papaya', sound: 'splat' },
  guava:       { title: 'Squished!',      line: '{k} squished {v}',                       juice: '#ff7a8a', flesh: '#ff8696', fx: ['halves', 'splat', 'seeds'], seed: '#f4e6c8', sound: 'splat' },
  pomegranate: { title: 'Ruby shower!',   line: '{k} burst {v} into rubies',              juice: '#b0102a', flesh: '#c81e3a', fx: ['arils', 'splat', 'chunks'], sound: 'pop' },
  strawberry:  { title: 'Jammed!',        line: '{k} made jam out of {v}',                juice: '#d0102a', flesh: '#e8384a', fx: ['splat', 'chunks', 'seeds', 'leaves'], seed: '#f3d36a', sound: 'splat' },
  jackfruit:   { title: 'Stinky!',        line: '{k} stunk up the place with {v}',        juice: '#e8c94a', flesh: '#f2c84a', fx: ['chunks', 'puff', 'splat'], puff: '#9ab84a', screen: 'stink', sound: 'squish' },
  lychee:      { title: 'Peeled!',        line: '{k} peeled {v} to the pearl',            juice: '#f6f2ea', flesh: '#f8f4ec', fx: ['chunks', 'pearl', 'droplets'], sound: 'pop' },
  coconut:     { title: 'Cracked!',       line: '{k} cracked {v} like a coconut',         juice: '#ffffff', flesh: '#fbfaf4', fx: ['halves', 'splat', 'droplets'], sound: 'crunch' },
  lemon:       { title: 'Lemonade!',      line: '{k} made lemonade out of {v}',           juice: '#fff27a', flesh: '#fff27a', fx: ['segments', 'droplets', 'splat'], screen: 'citrus', sound: 'splat' },
  lime:        { title: 'Zested!',        line: '{k} squeezed {v} into a margarita',      juice: '#b8e86a', flesh: '#c7ec7a', fx: ['segments', 'droplets', 'splat'], screen: 'citrus', sound: 'splat' },
};
export const deathInfo = char => DEATH[char] || DEATH.potato;

// Fills in a death line, e.g. deathLine('tomato', 'You', 'Bob') -> "You turned Bob into ketchup"
export function deathLine(char, killer, victim) {
  return deathInfo(char).line.replace('{k}', killer).replace('{v}', victim);
}

const rand = (a, b) => a + Math.random() * (b - a);
const G = {
  chunk: new THREE.IcosahedronGeometry(1, 0),
  ball: new THREE.SphereGeometry(1, 12, 9),
  seed: new THREE.SphereGeometry(1, 7, 5).scale(0.6, 1, 0.4),
  ring: new THREE.TorusGeometry(1, 0.14, 8, 26),
  coin: new THREE.CylinderGeometry(1, 1, 0.16, 18),
  fry: new THREE.BoxGeometry(0.06, 0.06, 0.42),
  aril: new THREE.OctahedronGeometry(1, 0),
  leaf: (() => {
    const g = new THREE.PlaneGeometry(1, 1.4, 2, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setX(i, x * (1 - Math.abs(y) / 0.75)); p.setZ(i, x * x * 0.4); }
    g.computeVertexNormals();
    return g;
  })(),
  half: new THREE.SphereGeometry(1, 22, 14, 0, Math.PI),
  cap: new THREE.CircleGeometry(1, 22),
  splat: new THREE.PlaneGeometry(1, 1),
  segment: (() => {
    // an orange segment: a quarter-moon wedge
    const s = new THREE.Shape();
    s.absarc(0, 0, 1, Math.PI * 0.15, Math.PI * 0.85, false);
    s.absarc(0, -0.35, 0.55, Math.PI * 0.85, Math.PI * 0.15, true);
    return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  })(),
};

const onceCache = new Map();
// Builds a material or geometry the first time it's asked for, then reuses it.
const once = (key, make) => { if (!onceCache.has(key)) onceCache.set(key, make()); return onceCache.get(key); };

const matCache = new Map();
// Wet-looking juicy material
function wet(color, extra = {}) {
  const key = color + JSON.stringify(extra);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08, ...extra }));
  }
  return matCache.get(key);
}

const fleshTexCache = {};
// Cut faces: watermelon (red with black seeds and a green-white rind) and papaya (orange with black seed cavity)
function fleshMat(def) {
  if (!def.fleshTex) return wet(def.flesh);
  if (fleshTexCache[def.fleshTex]) return fleshTexCache[def.fleshTex];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const R = 128;
  if (def.fleshTex === 'melon') {
    g.fillStyle = '#2f7a2a'; g.beginPath(); g.arc(R, R, R, 0, 7); g.fill();
    g.fillStyle = '#e9f4d8'; g.beginPath(); g.arc(R, R, R * 0.92, 0, 7); g.fill();
    g.fillStyle = def.flesh; g.beginPath(); g.arc(R, R, R * 0.85, 0, 7); g.fill();
    g.fillStyle = '#1a1a1a';
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2, d = R * (0.3 + Math.random() * 0.45);
      g.save(); g.translate(R + Math.cos(a) * d, R + Math.sin(a) * d); g.rotate(a);
      g.beginPath(); g.ellipse(0, 0, 6, 3.5, 0, 0, 7); g.fill(); g.restore();
    }
  } else {
    g.fillStyle = '#5f8f2a'; g.beginPath(); g.arc(R, R, R, 0, 7); g.fill();
    g.fillStyle = def.flesh; g.beginPath(); g.arc(R, R, R * 0.93, 0, 7); g.fill();
    g.fillStyle = '#ffb36a'; g.beginPath(); g.arc(R, R, R * 0.42, 0, 7); g.fill();
    g.fillStyle = '#141414';
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2, d = R * Math.random() * 0.36;
      g.beginPath(); g.arc(R + Math.cos(a) * d, R + Math.sin(a) * d, 4.5, 0, 7); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
  return (fleshTexCache[def.fleshTex] = m);
}

export class DeathFX {
  constructor(scene) {
    this.scene = scene;
    this.items = [];   // flying bits
    this.remains = []; // things left on the ground (peels, cores, mash piles)
  }

  clear() {
    for (const it of [...this.items, ...this.remains]) this.scene.remove(it.mesh);
    this.items = [];
    this.remains = [];
  }

  // A flying piece. life in seconds; floor = ground height under the victim.
  piece(mesh, pos, v, life, floor, opts = {}) {
    mesh.position.set(pos[0] + (opts.ox || 0), pos[1] + (opts.oy ?? 0.7), pos[2] + (opts.oz || 0));
    mesh.castShadow = !opts.noShadow;
    this.scene.add(mesh);
    const it = {
      mesh, v: new THREE.Vector3(...v), life, max: life, floor, g: opts.g ?? 16, bounce: opts.bounce ?? 0.35,
      spin: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)).multiplyScalar(opts.spin ?? 1),
      base: mesh.scale.clone(), drag: opts.drag || 0, kind: opts.kind || 'body', onGround: false,
      flutter: opts.flutter || 0, grow: opts.grow || 0, fadeMat: opts.fadeMat || null, roll: opts.roll || false,
      update: opts.update || null, t: 0,
    };
    this.items.push(it);
    return it;
  }

  spray(n, make, pos, floor, speed, life, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, up = rand(opts.upMin ?? 0.35, opts.upMax ?? 1);
      const s = speed * rand(0.45, 1);
      this.piece(make(i), pos, [Math.cos(a) * s * (1 - up * 0.5), up * s, Math.sin(a) * s * (1 - up * 0.5)], life * rand(0.8, 1.2), floor, opts);
    }
  }

  decal(pos, floor, color, size, life = 14) {
    const mat = new THREE.MeshPhysicalMaterial({
      color, map: M.splatTexture(Math.floor(Math.random() * 4)), transparent: true, depthWrite: false,
      roughness: 0.15, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const m = new THREE.Mesh(G.splat, mat);
    m.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    m.position.set(pos[0] + rand(-0.2, 0.2), floor + 0.015, pos[2] + rand(-0.2, 0.2));
    m.scale.setScalar(0.1);
    m.receiveShadow = true;
    this.scene.add(m);
    this.items.push({ mesh: m, life, max: life, kind: 'decal', size, fadeMat: mat, t: 0 });
  }

  sprite(pos, color, size, life, opts = {}) {
    const mat = new THREE.SpriteMaterial({ map: opts.flash ? M.flashTexture() : M.puffTexture(), color, transparent: true, depthWrite: false,
      blending: opts.flash ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: opts.opacity ?? 0.9 });
    const s = new THREE.Sprite(mat);
    s.position.set(pos[0] + rand(-0.3, 0.3), pos[1] + (opts.oy ?? 0.8) + rand(-0.2, 0.3), pos[2] + rand(-0.3, 0.3));
    s.scale.setScalar(size * 0.4);
    this.scene.add(s);
    this.items.push({ mesh: s, life, max: life, kind: 'sprite', size, rise: opts.rise ?? 0.8, fadeMat: mat, opacity: opts.opacity ?? 0.9, t: 0 });
  }

  // Plays the death of `char` (colour index `color`) at feet position pos = [x, y, z].
  // Returns the screen effect the local player should see, if any.
  play(char, color, pos, { killerIsMe = false, myDist = 99 } = {}) {
    const def = deathInfo(char);
    const skin = M.charSkin(char, color);
    const juice = wet(def.juice), flesh = fleshMat(def);
    const floor = pos[1];
    const P = pos;
    for (const step of def.fx) {
      switch (step) {
        case 'chunks':
          this.spray(9, () => { const m = new THREE.Mesh(G.chunk, Math.random() < 0.6 ? skin : flesh); m.scale.setScalar(rand(0.07, 0.15)); return m; }, P, floor, 7, 2.4);
          break;
        case 'fries':
          this.spray(7, () => new THREE.Mesh(G.fry, wet('#f2c94c', { roughness: 0.5, clearcoat: 0.3 })), P, floor, 7, 2.6, { upMin: 0.6 });
          break;
        case 'droplets':
          this.spray(14, () => { const m = new THREE.Mesh(G.ball, juice); m.scale.setScalar(rand(0.035, 0.07)); return m; }, P, floor, 6, 1.4, { bounce: 0, noShadow: true });
          break;
        case 'seeds':
          this.spray(16, () => { const m = new THREE.Mesh(G.seed, wet(def.seed || '#f3d36a')); m.scale.setScalar(rand(0.03, 0.05)); return m; }, P, floor, 6, 2.6, { bounce: 0.2 });
          break;
        case 'splat':
          this.decal(P, floor, def.juice, rand(1.6, 2.4));
          this.spray(8, () => { const m = new THREE.Mesh(G.ball, juice); m.scale.setScalar(rand(0.04, 0.08)); return m; }, P, floor, 5, 1.1, { bounce: 0, noShadow: true });
          break;
        case 'mash': {
          // a little pile of mashed potato with a melting pat of butter
          const pile = new THREE.Mesh(G.ball, wet('#f6ebc8', { roughness: 0.55, clearcoat: 0.4 }));
          pile.scale.set(0.42, 0.16, 0.38);
          const butter = new THREE.Mesh(M.roundedBox(0.16, 0.05, 0.12, 0.02), wet('#ffe27a', { roughness: 0.2 }));
          butter.position.y = 0.95;
          butter.scale.set(1 / 0.42, 1 / 0.16, 1 / 0.38);
          pile.add(butter);
          this.remain(pile, P, floor + 0.05, 14);
          break;
        }
        case 'rings':
          // onion layers fly off as rings
          for (let i = 0; i < 6; i++) {
            const m = new THREE.Mesh(G.ring, i % 2 ? skin : flesh);
            m.scale.setScalar(0.18 + i * 0.05);
            const a = Math.random() * Math.PI * 2, s = rand(3, 6);
            this.piece(m, P, [Math.cos(a) * s, rand(4, 7), Math.sin(a) * s], 2.8, floor, { bounce: 0.45, oy: 0.4 + i * 0.12 });
          }
          break;
        case 'snap': {
          // carrot snaps in two and both halves tumble
          for (const s of [-1, 1]) {
            const m = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 14), skin);
            m.rotation.x = s > 0 ? 0 : Math.PI;
            this.piece(m, P, [s * rand(1.5, 3), rand(4, 6), rand(-1, 1)], 3.2, floor, { oy: s > 0 ? 1.0 : 0.4, bounce: 0.3, spin: 0.6, roll: true });
          }
          break;
        }
        case 'coins':
          // cucumber slices that roll away
          this.spray(9, () => {
            const g = new THREE.Group();
            const c = new THREE.Mesh(G.coin, flesh); g.add(c);
            const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 18), skin); rim.rotation.x = Math.PI / 2; g.add(rim);
            g.scale.setScalar(rand(0.13, 0.17));
            return g;
          }, P, floor, 6, 3.4, { bounce: 0.25, roll: true });
          break;
        case 'pop':
          // eggplant inflates then bursts
          this.sprite(P, 0xffffff, 3.4, 0.25, { flash: true, opacity: 0.8 });
          this.spray(12, () => { const m = new THREE.Mesh(G.leaf, skin); m.scale.setScalar(rand(0.14, 0.24)); return m; }, P, floor, 9, 2.4, { flutter: 1, g: 6, drag: 1.5 });
          break;
        case 'puff':
          for (let i = 0; i < 6; i++) this.sprite(P, def.puff || '#ffffff', rand(2, 3.2), rand(1.4, 2.4), { rise: 0.9, opacity: 0.75 });
          break;
        case 'flame':
          for (let i = 0; i < 6; i++) this.sprite(P, 0xffa040, rand(1.4, 2.4), rand(0.5, 0.9), { flash: true, rise: 2, opacity: 1 });
          break;
        case 'goo':
          // okra slime: stretchy green blobs
          this.spray(10, () => { const m = new THREE.Mesh(G.ball, wet('#8fcf4a', { transmission: 0, opacity: 0.85, transparent: true })); m.scale.set(0.06, 0.18, 0.06); return m; }, P, floor, 5, 2, { bounce: 0, spin: 0.3, grow: 0.6 });
          break;
        case 'leaves': {
          const lm = once('leaf' + (def.leaf || '#4f9a3a'), () => new THREE.MeshPhysicalMaterial({ color: def.leaf || '#4f9a3a', side: THREE.DoubleSide, roughness: 0.6, sheen: 0.5 }));
          this.spray(10, () => { const m = new THREE.Mesh(G.leaf, lm); m.scale.setScalar(rand(0.16, 0.28)); return m; }, P, floor, 5, 4, { flutter: 1, g: 3, drag: 1.2, upMin: 0.7 });
          break;
        }
        case 'shreds':
          this.spray(16, () => { const m = new THREE.Mesh(G.fry, flesh); m.scale.set(0.5, 0.3, rand(0.6, 1)); return m; }, P, floor, 6, 2.4, { g: 9, drag: 0.6 });
          break;
        case 'florets':
          this.spray(9, () => {
            const g = new THREE.Group();
            const head = new THREE.Mesh(G.chunk, skin); head.scale.setScalar(0.16); head.position.y = 0.12; g.add(head);
            const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.18, 6), wet('#b9d68a', { roughness: 0.6 })); g.add(st);
            return g;
          }, P, floor, 6.5, 3, { bounce: 0.4 });
          break;
        case 'halves': {
          for (const s of [-1, 1]) {
            const g = new THREE.Group();
            const shell = new THREE.Mesh(G.half, skin);
            const cap = new THREE.Mesh(G.cap, flesh);
            cap.rotation.y = Math.PI;
            g.add(shell, cap);
            g.scale.set(0.5, 0.58, 0.5);
            g.rotation.y = s > 0 ? 0 : Math.PI;
            const yaw = Math.random() * Math.PI;
            const dx = Math.cos(yaw) * s, dz = Math.sin(yaw) * s;
            g.rotation.y += -yaw;
            this.piece(g, P, [dx * rand(2.5, 4), rand(3.5, 5.5), dz * rand(2.5, 4)], 9, floor, { bounce: 0.25, spin: 0.35, oy: 0.65 });
          }
          break;
        }
        case 'segments':
          this.spray(8, () => { const m = new THREE.Mesh(G.segment, flesh); m.scale.setScalar(0.17); return m; }, P, floor, 6, 3, { bounce: 0.3 });
          break;
        case 'grapes':
          this.spray(22, () => { const m = new THREE.Mesh(G.ball, skin); m.scale.setScalar(rand(0.08, 0.11)); return m; }, P, floor, 7, 4.5, { bounce: 0.65, roll: true });
          break;
        case 'arils':
          this.spray(40, () => { const m = new THREE.Mesh(G.aril, wet('#d4102e', { emissive: 0x3a0008, transmission: 0 })); m.scale.set(0.045, 0.06, 0.045); return m; }, P, floor, 9, 2.6, { bounce: 0.5 });
          break;
        case 'crown': {
          // pineapple crown blasts off like a little rocket, trailing juice
          const crown = new THREE.Group();
          const leaf = new THREE.MeshPhysicalMaterial({ color: '#3f8a3a', roughness: 0.6, sheen: 0.5 });
          for (let i = 0; i < 9; i++) {
            const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.5, 5), leaf);
            const a = (i / 9) * Math.PI * 2;
            c.position.set(Math.cos(a) * 0.06, 0.22, Math.sin(a) * 0.06);
            c.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
            crown.add(c);
          }
          this.piece(crown, P, [rand(-1, 1), 16, rand(-1, 1)], 3.5, floor, { oy: 1.4, g: 9, spin: 0.2,
            update: (it, dt) => { it.mesh.rotation.y += dt * 25; if (it.t < 1.2 && Math.random() < 0.6) this.sprite([it.mesh.position.x, it.mesh.position.y - 0.8, it.mesh.position.z], 0xffe066, 0.7, 0.5, { flash: true, oy: 0, rise: -1 }); } });
          break;
        }
        case 'spin': {
          // radish shoots up spinning before bursting
          const body = new THREE.Mesh(G.ball, skin);
          body.scale.set(0.3, 0.36, 0.3);
          this.piece(body, P, [0, 9, 0], 0.7, floor, { g: 12, spin: 0, bounce: 0,
            update: (it, dt) => { it.mesh.rotation.y += dt * 30; } });
          break;
        }
        case 'peel': {
          // banana peel left on the floor: anyone who walks over it slips!
          const peel = new THREE.Group();
          const pm = once('peel' + def.juice, () => new THREE.MeshPhysicalMaterial({ color: skin.map ? '#ffffff' : '#f7d64a', map: skin.map || null, roughness: 0.45, clearcoat: 0.7, side: THREE.DoubleSide }));
          const tip = once('peeltip', () => new THREE.MeshPhysicalMaterial({ color: '#5a3a1a', roughness: 0.7 }));
          const petal = once('petalgeo', () => {
            const geo = new THREE.PlaneGeometry(0.22, 0.62, 2, 8);
            const p = geo.attributes.position;
            for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.31; p.setX(i, p.getX(i) * (1 - y * 0.9)); p.setZ(i, y * y * 0.35 - Math.abs(p.getX(i)) * 0.4); p.setY(i, y); }
            geo.computeVertexNormals();
            return geo;
          });
          for (let i = 0; i < 4; i++) {
            const piv = new THREE.Group();
            piv.rotation.y = (i / 4) * Math.PI * 2 + 0.3;
            const m = new THREE.Mesh(petal, pm);
            m.rotation.x = -Math.PI / 2 + 0.18;
            m.castShadow = true;
            piv.add(m);
            peel.add(piv);
          }
          const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.12, 8), tip);
          stub.position.y = 0.05;
          peel.add(stub);
          this.remain(peel, P, floor + 0.02, 16, { slip: true });
          break;
        }
        case 'core': {
          // what's left after a big bite: an apple core, with a worm saying hello
          const core = new THREE.Group();
          const cm = once('core', () => new THREE.MeshPhysicalMaterial({ color: '#f5ecc4', roughness: 0.5, clearcoat: 0.5 }));
          const coreGeo = once('coregeo', () => new THREE.LatheGeometry([[0.001, 0], [0.18, 0.02], [0.2, 0.08], [0.09, 0.2], [0.08, 0.32], [0.18, 0.44], [0.2, 0.5], [0.001, 0.52]].map(([r, y]) => new THREE.Vector2(r, y)), 18));
          const capGeo = once('corecap', () => new THREE.CylinderGeometry(0.2, 0.18, 0.06, 18));
          core.add(new THREE.Mesh(coreGeo, cm));
          for (const y of [0.02, 0.5]) { const c = new THREE.Mesh(capGeo, skin); c.position.y = y; core.add(c); }
          const st = new THREE.Mesh(once('stemgeo', () => new THREE.CylinderGeometry(0.015, 0.02, 0.14, 6)), once('stem', () => new THREE.MeshStandardMaterial({ color: '#6b4a26' })));
          st.position.y = 0.6; core.add(st);
          for (const s of [-1, 1]) { const sd = new THREE.Mesh(G.seed, wet('#3a2414')); sd.scale.setScalar(0.03); sd.position.set(s * 0.085, 0.27, -0.03); core.add(sd); }
          const worm = new THREE.Group();
          const wm = once('worm', () => new THREE.MeshPhysicalMaterial({ color: '#ff9fb0', roughness: 0.35, clearcoat: 0.8 }));
          const black = once('black', () => new THREE.MeshBasicMaterial({ color: 0x111111 }));
          for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(G.ball, wm); s.scale.setScalar(0.04 - i * 0.003); s.position.y = i * 0.05; worm.add(s); }
          for (const s of [-1, 1]) { const e = new THREE.Mesh(G.ball, black); e.scale.setScalar(0.008); e.position.set(s * 0.014, 0.2, -0.03); worm.add(e); }
          worm.position.set(0, 0.25, -0.08);
          worm.scale.setScalar(0.01);
          core.add(worm);
          core.scale.setScalar(1.3);
          this.remain(core, P, floor + 0.02, 14, { update: (it, dt) => {
            const k = Math.min(1, Math.max(0, (it.t - 0.6) * 2));
            worm.scale.setScalar(0.01 + k);
            worm.rotation.z = Math.sin(it.t * 7) * 0.4 * k;
            worm.rotation.x = -0.5 * k;
          } });
          break;
        }
        case 'pearl': {
          const m = new THREE.Mesh(G.ball, new THREE.MeshPhysicalMaterial({ color: '#fbf8f2', roughness: 0.1, clearcoat: 1, transmission: 0.3, thickness: 0.2 }));
          m.scale.setScalar(0.22);
          this.piece(m, P, [rand(-1, 1), 6, rand(-1, 1)], 6, floor, { bounce: 0.75, roll: true, oy: 0.8 });
          break;
        }
      }
    }
    let screen = null;
    if (def.screen === 'stink' ? myDist < 7 : (killerIsMe || myDist < 4)) screen = def.screen || null;
    return { screen, sound: def.sound };
  }

  remain(mesh, pos, y, life, opts = {}) {
    mesh.position.set(pos[0], y, pos[2]);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    mesh.scale.multiplyScalar(0.01);
    this.scene.add(mesh);
    const it = { mesh, life, max: life, kind: 'remain', slip: !!opts.slip, x: pos[0], y, z: pos[2], update: opts.update || null, t: 0, full: mesh.scale.clone().multiplyScalar(100), slipped: new Map() };
    this.remains.push(it);
    return it;
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      it.t += dt;
      const k = Math.max(0, it.life / it.max);
      if (it.kind === 'decal') {
        const grow = Math.min(1, it.t * 8);
        it.mesh.scale.setScalar(0.1 + it.size * grow);
        it.fadeMat.opacity = Math.min(1, it.life / 2.5) * 0.92;
      } else if (it.kind === 'sprite') {
        const s = it.size * (0.4 + (1 - k) * 0.9);
        it.mesh.scale.set(s, s, 1);
        it.mesh.position.y += it.rise * dt;
        it.fadeMat.opacity = it.opacity * Math.min(1, k * 1.6);
      } else {
        const m = it.mesh;
        if (it.update) it.update(it, dt);
        it.v.y -= it.g * dt;
        if (it.drag) it.v.multiplyScalar(Math.exp(-it.drag * dt));
        if (it.flutter) {
          it.v.x += Math.sin(it.t * 6 + m.id) * dt * 3;
          it.v.z += Math.cos(it.t * 5 + m.id) * dt * 3;
          if (it.v.y < -1.2) it.v.y = -1.2;
        }
        m.position.addScaledVector(it.v, dt);
        const bottom = it.floor + 0.04;
        if (m.position.y < bottom) {
          m.position.y = bottom;
          if (Math.abs(it.v.y) > 1.2 && it.bounce) it.v.y = -it.v.y * it.bounce;
          else it.v.y = 0;
          it.v.x *= it.roll ? 0.92 : 0.55;
          it.v.z *= it.roll ? 0.92 : 0.55;
          it.spin.multiplyScalar(it.roll ? 0.95 : 0.6);
          it.onGround = true;
        }
        m.rotation.x += it.spin.x * dt;
        m.rotation.y += it.spin.y * dt;
        m.rotation.z += it.spin.z * dt;
        if (it.grow) m.scale.y = it.base.y * (1 + Math.sin(Math.min(1, it.t * 2) * Math.PI) * it.grow * 3);
        // shrink away at the end of their life
        if (it.life < 0.6) m.scale.copy(it.base).multiplyScalar(Math.max(0.01, it.life / 0.6));
      }
      if (it.life <= 0) {
        this.scene.remove(it.mesh);
        if (it.fadeMat) it.fadeMat.dispose();
        this.items.splice(i, 1);
      }
    }
    for (let i = this.remains.length - 1; i >= 0; i--) {
      const it = this.remains[i];
      it.life -= dt;
      it.t += dt;
      const pop = Math.min(1, it.t * 5);
      const end = Math.min(1, it.life / 0.8);
      it.mesh.scale.copy(it.full).multiplyScalar(Math.max(0.01, (1 - Math.pow(1 - pop, 3)) * Math.max(0, end)));
      if (it.update) it.update(it, dt);
      if (it.life <= 0) { this.scene.remove(it.mesh); this.remains.splice(i, 1); }
    }
  }

  // Banana peels near (x, y, z) that this player hasn't slipped on in the last few seconds.
  slipCheck(x, y, z, now) {
    for (const r of this.remains) {
      if (!r.slip || r.t < 0.5) continue;
      if (Math.hypot(r.x - x, r.z - z) > 0.65 || Math.abs(r.y - y) > 0.6) continue;
      if (now - (r.lastSlip || -1e9) < 2500) continue;
      r.lastSlip = now;
      return r;
    }
    return null;
  }
}
