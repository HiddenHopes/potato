// Map definitions built from boxes. Material ids are shared with the client renderer.
import { groundAt } from './physics.js';

export const MAT = {
  GRASS: 0, CRATE: 1, HAY: 2, STONE: 3, METAL: 4, ROOF: 5, PLANK: 6,
  SACK: 7, CONCRETE: 8, DIRT: 9, HAZARD: 10, DARK: 11, CONTAINER_R: 12, CONTAINER_B: 13,
};

function builder() {
  const boxes = [];
  const box = (x, z, w, d, h, y = 0, m = MAT.CRATE) =>
    boxes.push([x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, m]);

  // Steps leading down and away from an edge. (x,z) = top end, dir = [dx,dz] outward.
  const stairs = (x, z, dir, n, width, m = MAT.PLANK, rise = 0.5, run = 0.8) => {
    for (let i = 0; i < n; i++) {
      const h = rise * (n - i);
      const off = run * i + run / 2;
      const cx = x + dir[0] * off, cz = z + dir[1] * off;
      if (dir[0] !== 0) box(cx, cz, run, width, h, 0, m);
      else box(cx, cz, width, run, h, 0, m);
    }
  };

  // Wall along x or z with optional centered door gap.
  const wall = (x, z, len, alongX, h, thick, m, gap = 0) => {
    if (!gap) {
      alongX ? box(x, z, len, thick, h, 0, m) : box(x, z, thick, len, h, 0, m);
      return;
    }
    const seg = (len - gap) / 2;
    const o = gap / 2 + seg / 2;
    if (alongX) { box(x - o, z, seg, thick, h, 0, m); box(x + o, z, seg, thick, h, 0, m); box(x, z, gap, thick, h - 2.6, 2.6, m); }
    else { box(x, z - o, thick, seg, h, 0, m); box(x, z + o, thick, seg, h, 0, m); box(x, z, thick, gap, h - 2.6, 2.6, m); }
  };

  return { boxes, box, stairs, wall };
}

function spudFarm() {
  const { boxes, box, stairs, wall } = builder();
  const H = 40;
  box(0, 0, H * 2 + 2, H * 2 + 2, 1, -1, MAT.GRASS); // floor
  // perimeter
  box(0, -H - 0.5, H * 2 + 2, 1, 6, 0, MAT.STONE);
  box(0, H + 0.5, H * 2 + 2, 1, 6, 0, MAT.STONE);
  box(-H - 0.5, 0, 1, H * 2, 6, 0, MAT.STONE);
  box(H + 0.5, 0, 1, H * 2, 6, 0, MAT.STONE);

  // central mound with stairs on all sides
  box(0, 0, 10, 10, 2, 0, MAT.DIRT);
  stairs(5, 0, [1, 0], 3, 4, MAT.DIRT);
  stairs(-5, 0, [-1, 0], 3, 4, MAT.DIRT);
  stairs(0, 5, [0, 1], 3, 4, MAT.DIRT);
  stairs(0, -5, [0, -1], 3, 4, MAT.DIRT);
  box(-3.2, -3.2, 1.4, 0.8, 0.9, 2, MAT.SACK);
  box(3.2, 3.2, 1.4, 0.8, 0.9, 2, MAT.SACK);
  box(3.2, -3.2, 0.8, 1.4, 0.9, 2, MAT.SACK);
  box(-3.2, 3.2, 0.8, 1.4, 0.9, 2, MAT.SACK);

  // barns
  const barn = (cx, cz, flip) => {
    const w = 12, d = 10, h = 4, t = 0.5;
    wall(cx, cz - d / 2, w, true, h, t, MAT.PLANK, flip ? 3 : 0);
    wall(cx, cz + d / 2, w, true, h, t, MAT.PLANK, flip ? 0 : 3);
    wall(cx - w / 2, cz, d, false, h, t, MAT.PLANK, flip ? 0 : 3);
    wall(cx + w / 2, cz, d, false, h, t, MAT.PLANK, flip ? 3 : 0);
    box(cx, cz, w + 1, d + 1, 0.4, h, MAT.ROOF);
    // hay inside
    box(cx - 3, cz - 2.5, 2, 1.2, 1.2, 0, MAT.HAY);
    box(cx - 3, cz - 2.5, 2, 1.2, 1.2, 1.2, MAT.HAY);
    box(cx + 3, cz + 2, 1.2, 2, 1.2, 0, MAT.HAY);
    box(cx + 1, cz - 1, 1.2, 1.2, 1.2, 0, MAT.CRATE);
    // crate stack for roof access
    const s = flip ? 1 : -1;
    const zz = cz + s * (d / 2 + 1.2);
    box(cx + 3, zz, 1.2, 1.2, 1.2, 0, MAT.CRATE);
    box(cx + 1.8, zz, 1.2, 1.2, 2.4, 0, MAT.CRATE);
    box(cx + 0.6, zz, 1.2, 1.2, 3.6, 0, MAT.CRATE);
  };
  barn(-22, -20, false);
  barn(22, 20, true);

  // silos
  box(-26, 24, 4, 4, 9, 0, MAT.METAL);
  box(26, -24, 4, 4, 9, 0, MAT.METAL);

  // watchtowers
  const tower = (cx, cz, dir) => {
    box(cx, cz, 4, 4, 0.3, 3.7, MAT.PLANK);
    for (const [px, pz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) box(cx + px, cz + pz, 0.4, 0.4, 3.7, 0, MAT.PLANK);
    // railings on the three sides without stairs
    box(cx, cz - dir[1] * 1.95, 4, 0.1, 0.8, 4, MAT.PLANK);
    box(cx - 1.95, cz, 0.1, 4, 0.8, 4, MAT.PLANK);
    box(cx + 1.95, cz, 0.1, 4, 0.8, 4, MAT.PLANK);
    stairs(cx, cz + dir[1] * 2, dir, 7, 1.6, MAT.PLANK);
  };
  tower(30, -30, [0, 1]);
  tower(-30, 30, [0, -1]);

  // low stone walls (cover)
  box(-12, 0, 0.6, 7, 1.1, 0, MAT.STONE);
  box(12, 0, 0.6, 7, 1.1, 0, MAT.STONE);
  box(0, -14, 7, 0.6, 1.1, 0, MAT.STONE);
  box(0, 14, 7, 0.6, 1.1, 0, MAT.STONE);
  box(-30, 0, 0.6, 9, 1.1, 0, MAT.STONE);
  box(30, 0, 0.6, 9, 1.1, 0, MAT.STONE);
  box(-8, -30, 9, 0.6, 1.1, 0, MAT.STONE);
  box(8, 30, 9, 0.6, 1.1, 0, MAT.STONE);

  // potato field rows
  for (let i = 0; i < 5; i++) {
    box(-18, 6 + i * 2.2, 10, 1, 0.5, 0, MAT.DIRT);
    box(18, -6 - i * 2.2, 10, 1, 0.5, 0, MAT.DIRT);
  }
  // fences around fields
  box(-18, 4.2, 12, 0.2, 1, 0, MAT.PLANK);
  box(18, -4.2, 12, 0.2, 1, 0, MAT.PLANK);

  // crate clusters & sacks
  const crates = [
    [8, 8, 1.2], [9.2, 8, 1.2], [8, 9.2, 2.4], [-8, -8, 1.2], [-9.2, -8, 2.4], [-8, -9.2, 1.2],
    [-34, -14, 1.2], [-34, -15.2, 2.4], [34, 14, 1.2], [34, 15.2, 2.4], [14, -34, 1.2], [-14, 34, 1.2],
    [20, 32, 1.2], [-20, -32, 1.2], [-6, 24, 1.2], [6, -24, 1.2], [24, 4, 1.2], [-24, -4, 1.2],
  ];
  for (const [x, z, h] of crates) box(x, z, 1.2, 1.2, h, 0, MAT.CRATE);
  const hay = [[-10, 20, 2.4, 1.2], [10, -20, 2.4, 1.2], [32, 6, 1.2, 2.4], [-32, -6, 1.2, 2.4], [16, 10, 2.4, 1.2], [-16, -10, 2.4, 1.2]];
  for (const [x, z, w, d] of hay) box(x, z, w, d, 1.2, 0, MAT.HAY);
  box(-4, 20, 2, 0.8, 0.8, 0, MAT.SACK);
  box(4, -20, 2, 0.8, 0.8, 0, MAT.SACK);

  const spawnXZ = [
    [-36, -36], [36, 36], [-36, 8], [36, -8], [-10, -36], [10, 36], [-36, 36], [36, -36],
    [-22, 0], [22, 0], [0, -24], [0, 24], [-14, 14], [14, -14], [-28, -12], [28, 12],
  ];
  const pickupXZ = [
    ['ammo', 0, 0], ['ammo', -22, -20, 1], ['ammo', 22, 20, 1], ['ammo', -30, 30], ['ammo', 30, -30],
    ['nade', -12, 4], ['nade', 12, -4], ['ammo', -20, 26], ['ammo', 20, -26], ['nade', 0, 34], ['nade', 0, -34],
  ];
  return finish({
    name: 'Spud Farm', boxes, spawnXZ, pickupXZ,
    hills: [[0, 2, 0], [-22, 0, -20], [22, 0, 20]],
    sky: 0x9fd4ff, fog: 0xbfe2ff, sun: 0xfff2d6,
  });
}

function fryFactory() {
  const { boxes, box, stairs } = builder();
  const H = 34;
  box(0, 0, H * 2 + 2, H * 2 + 2, 1, -1, MAT.CONCRETE);
  box(0, -H - 0.5, H * 2 + 2, 1, 8, 0, MAT.METAL);
  box(0, H + 0.5, H * 2 + 2, 1, 8, 0, MAT.METAL);
  box(-H - 0.5, 0, 1, H * 2, 8, 0, MAT.METAL);
  box(H + 0.5, 0, 1, H * 2, 8, 0, MAT.METAL);

  // central cross catwalk at height 3
  box(0, 0, 18, 4, 0.3, 2.7, MAT.PLANK);
  box(0, 0, 4, 18, 0.3, 2.7, MAT.PLANK);
  for (const [x, z] of [[-8.5, -1.7], [-8.5, 1.7], [8.5, -1.7], [8.5, 1.7], [-1.7, -8.5], [1.7, -8.5], [-1.7, 8.5], [1.7, 8.5], [0, 0]])
    box(x, z, 0.5, 0.5, 2.7, 0, MAT.HAZARD);
  stairs(9, 0, [1, 0], 5, 3, MAT.METAL);
  stairs(-9, 0, [-1, 0], 5, 3, MAT.METAL);
  stairs(0, 9, [0, 1], 5, 3, MAT.METAL);
  stairs(0, -9, [0, -1], 5, 3, MAT.METAL);
  // railings on center
  box(-5, -2.05, 4, 0.1, 0.8, 3, MAT.HAZARD);
  box(5, 2.05, 4, 0.1, 0.8, 3, MAT.HAZARD);

  // fryer vats with crates to climb
  const vat = (x, z) => {
    box(x, z, 6, 6, 2.2, 0, MAT.DARK);
    box(x, z, 6.4, 6.4, 0.3, 2.2, MAT.HAZARD);
    box(x + 3.8, z, 1.2, 1.2, 1.2, 0, MAT.CRATE);
  };
  vat(-20, -20);
  vat(20, 20);

  // shipping containers
  const cont = [
    [-22, 8, 7, 2.6, MAT.CONTAINER_R], [22, -8, 7, 2.6, MAT.CONTAINER_B],
    [-10, 24, 2.6, 7, MAT.CONTAINER_B], [10, -24, 2.6, 7, MAT.CONTAINER_R],
    [26, 8, 2.6, 7, MAT.CONTAINER_R], [-26, -8, 2.6, 7, MAT.CONTAINER_B],
  ];
  for (const [x, z, w, d, m] of cont) box(x, z, w, d, 2.6, 0, m);
  box(-23.5, 8, 4, 2.6, 2.6, 2.6, MAT.CONTAINER_B); // stacked
  box(23.5, -8, 4, 2.6, 2.6, 2.6, MAT.CONTAINER_R);
  // step crates to stacked containers
  box(-17.9, 8, 1.2, 1.2, 1.2, 0, MAT.CRATE);
  box(-17.9, 6.8, 1.2, 1.2, 2.4, 0, MAT.CRATE);
  box(17.9, -8, 1.2, 1.2, 1.2, 0, MAT.CRATE);
  box(17.9, -6.8, 1.2, 1.2, 2.4, 0, MAT.CRATE);

  // conveyor belts
  box(-14, -12, 12, 1.4, 1, 0, MAT.DARK);
  box(14, 12, 12, 1.4, 1, 0, MAT.DARK);
  box(-14, -12, 12, 0.2, 0.2, 1, MAT.HAZARD);
  box(14, 12, 12, 0.2, 0.2, 1, MAT.HAZARD);

  // north and south mezzanines
  box(0, -30, 22, 6, 0.3, 3.2, MAT.METAL);
  box(0, 30, 22, 6, 0.3, 3.2, MAT.METAL);
  for (const x of [-10, 10]) { box(x, -27.3, 0.5, 0.5, 3.2, 0, MAT.HAZARD); box(x, 27.3, 0.5, 0.5, 3.2, 0, MAT.HAZARD); }
  box(-8, -26.95, 6, 0.1, 0.9, 3.5, MAT.HAZARD);
  box(8, 26.95, 6, 0.1, 0.9, 3.5, MAT.HAZARD);
  stairs(11, -28, [1, 0], 6, 2.4, MAT.METAL, 0.55);
  stairs(-11, 28, [-1, 0], 6, 2.4, MAT.METAL, 0.55);

  // potato sacks + barriers
  const sacks = [[-6, 14], [6, -14], [-28, 18], [28, -18], [14, 0], [-14, 0], [0, 18], [0, -18]];
  for (const [x, z] of sacks) box(x, z, 1.8, 0.9, 0.9, 0, MAT.SACK);
  const barriers = [[-28, 0, 0.6, 5], [28, 0, 0.6, 5], [-20, 28, 5, 0.6], [20, -28, 5, 0.6], [-6, -20, 4, 0.6], [6, 20, 4, 0.6]];
  for (const [x, z, w, d] of barriers) box(x, z, w, d, 1.1, 0, MAT.HAZARD);
  const crates = [[-30, -30], [30, 30], [-30, 30], [30, -30], [8, 6], [-8, -6], [-4, 28], [4, -28]];
  for (const [x, z] of crates) box(x, z, 1.2, 1.2, 1.2, 0, MAT.CRATE);

  const spawnXZ = [
    [-31, -24], [31, 24], [-31, 24], [31, -24], [-24, 31], [24, -31], [-14, 31], [14, -31],
    [-31, 12], [31, -12], [-12, -16], [12, 16], [-5, -24], [5, 24], [-24, 0], [24, 0],
  ];
  const pickupXZ = [
    ['ammo', 0, 0], ['ammo', -20, -20], ['ammo', 20, 20], ['ammo', 0, -30], ['ammo', 0, 30],
    ['nade', -19.5, 8], ['nade', 19.5, -8], ['nade', -14, 6], ['nade', 14, -6], ['ammo', -30, 0], ['ammo', 30, 0],
  ];
  return finish({
    name: 'Fry Factory', boxes, spawnXZ, pickupXZ,
    hills: [[0, 3, 0], [0, 3.5, -30], [0, 3.5, 30]],
    sky: 0xf2c48d, fog: 0xe8c9a0, sun: 0xffe0b0,
  });
}

function finish(m) {
  const boxes = m.boxes;
  m.spawns = m.spawnXZ.map(([x, z]) => [x, groundAt(x, z, boxes), z]);
  m.pickups = m.pickupXZ.map(([kind, x, z, maxY = 10]) => ({ kind, x, y: groundAt(x, z, boxes, maxY), z }));
  m.waypoints = [...m.spawns, ...m.pickups.map(p => [p.x, p.y, p.z]), ...m.hills];
  return m;
}

export const MAPS = [spudFarm(), fryFactory()];
