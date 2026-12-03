// Map definitions built from boxes. Material ids are shared with the client renderer.
import { groundAt } from './physics.js';

export const MAT = {
  GRASS: 0, CRATE: 1, HAY: 2, STONE: 3, METAL: 4, ROOF: 5, PLANK: 6,
  SACK: 7, CONCRETE: 8, DIRT: 9, HAZARD: 10, DARK: 11, CONTAINER_R: 12, CONTAINER_B: 13,
  BRICK: 14, COBBLE: 15, SAND: 16, ROCK: 17, SNOW: 18, ICE: 19, CACTUS: 20,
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

  // Lookout tower: platform at 4m, railings on three sides, stairs leaving towards dir.
  const tower = (cx, cz, dir, m = MAT.PLANK) => {
    box(cx, cz, 4, 4, 0.3, 3.7, m);
    for (const [px, pz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) box(cx + px, cz + pz, 0.4, 0.4, 3.7, 0, m);
    if (dir[0] === 0) {
      box(cx, cz - dir[1] * 1.95, 4, 0.1, 0.8, 4, m);
      box(cx - 1.95, cz, 0.1, 4, 0.8, 4, m);
      box(cx + 1.95, cz, 0.1, 4, 0.8, 4, m);
      stairs(cx, cz + dir[1] * 2, dir, 7, 1.6, m);
    } else {
      box(cx - dir[0] * 1.95, cz, 0.1, 4, 0.8, 4, m);
      box(cx, cz - 1.95, 4, 0.1, 0.8, 4, m);
      box(cx, cz + 1.95, 4, 0.1, 0.8, 4, m);
      stairs(cx + dir[0] * 2, cz, dir, 7, 1.6, m);
    }
  };

  // Square arena floor plus perimeter walls.
  const arena = (H, floorMat, wallMat, wallH) => {
    box(0, 0, H * 2 + 2, H * 2 + 2, 1, -1, floorMat);
    box(0, -H - 0.5, H * 2 + 2, 1, wallH, 0, wallMat);
    box(0, H + 0.5, H * 2 + 2, 1, wallH, 0, wallMat);
    box(-H - 0.5, 0, 1, H * 2, wallH, 0, wallMat);
    box(H + 0.5, 0, 1, H * 2, wallH, 0, wallMat);
  };

  return { boxes, box, stairs, wall, tower, arena };
}

function spudFarm() {
  const { boxes, box, stairs, wall, tower } = builder();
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
    [-22, 0], [22, 0], [0, -24], [0, 24], [-11, 14], [11, -14], [-28, -12], [28, 12],
  ];
  const pickupXZ = [
    ['ammo', 0, 0], ['ammo', -23.5, -18.5, 1], ['ammo', 20.5, 21.5, 1], ['ammo', -30, 30], ['ammo', 30, -30],
    ['nade', -10.5, 4], ['nade', 10.5, -4], ['ammo', -20, 26], ['ammo', 20, -26], ['nade', 0, 34], ['nade', 0, -34],
  ];
  return finish({
    id: 'farm', name: 'Spud Farm', desc: 'Open fields, barns and watchtowers', theme: 'farm', size: 40,
    boxes, spawnXZ, pickupXZ,
    hides: [['bush', -6, -20], ['bush', 6, 20], ['grass', -24, -9, 4.4, 4.4], ['grass', 24, 9, 4.4, 4.4], ['bush', -36, 16], ['bush', 36, -16], ['bush', 16, 34], ['bush', -16, -34], ['hedge', -18, 19, 8, 1.7], ['hedge', 18, -19, 8, 1.7]],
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
    id: 'factory', name: 'Fry Factory', desc: 'Catwalks, vats and containers', theme: 'factory', size: 34,
    boxes, spawnXZ, pickupXZ,
    hides: [['steam', -15, 20], ['steam', 15, -20], ['steam', -26, 14.5], ['steam', 26, -14.5]],
    hills: [[0, 3, 0], [0, 3.5, -30], [0, 3.5, 30]],
    sky: 0xf2c48d, fog: 0xe8c9a0, sun: 0xffe0b0,
  });
}

function taterTown() {
  const { boxes, box, stairs, wall, arena } = builder();
  const H = 36;
  arena(H, MAT.COBBLE, MAT.BRICK, 7);

  // houses: doors face the plaza, outside stairs lead to the flat roof
  const house = (cx, cz) => {
    const w = 12, d = 10, h = 3.6, t = 0.5;
    const sx = Math.sign(cx), sz = Math.sign(cz);
    wall(cx, cz - sz * d / 2, w, true, h, t, MAT.BRICK, 2.2);
    wall(cx, cz + sz * d / 2, w, true, h, t, MAT.BRICK);
    wall(cx - sx * w / 2, cz, d, false, h, t, MAT.BRICK, 2.2);
    wall(cx + sx * w / 2, cz, d, false, h, t, MAT.BRICK);
    box(cx, cz, w + 1, d + 1, 0.4, h, MAT.ROOF);
    stairs(cx + sx * (w / 2 + 0.25), cz, [sx, 0], 8, 2, MAT.PLANK);
    box(cx + sx * 3, cz + sz * 2.5, 1, 1, 1.4, 4, MAT.BRICK); // chimney (roof cover)
    box(cx, cz, 1.2, 1.2, 1.2, 0, MAT.CRATE);
    box(cx + sx * 3.5, cz + sz * 2.8, 2, 1, 0.9, 0, MAT.SACK);
  };
  house(-18, -18); house(18, -18); house(-18, 18); house(18, 18);

  // plaza fountain
  box(0, 0, 6, 6, 0.6, 0, MAT.STONE);
  box(0, 0, 1.2, 1.2, 2.4, 0.6, MAT.STONE);

  // market stalls
  const stall = (x, z, alongX) => {
    const w = alongX ? 3.4 : 2.4, d = alongX ? 2.4 : 3.4;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(x + px * (w / 2 - 0.1), z + pz * (d / 2 - 0.1), 0.2, 0.2, 2.4, 0, MAT.PLANK);
    box(x, z, w, d, 0.2, 2.4, MAT.ROOF);
    box(x, z, alongX ? 3 : 0.8, alongX ? 0.8 : 3, 1, 0, MAT.CRATE);
  };
  stall(0, -11, true); stall(0, 11, true); stall(-11, 0, false); stall(11, 0, false);

  // clock towers (tall cover)
  for (const z of [-27, 27]) { box(0, z, 4, 4, 11, 0, MAT.BRICK); box(0, z, 5, 5, 0.5, 11, MAT.ROOF); }

  // planters, carts and low walls
  for (const [x, z] of [[-7, -7], [7, 7], [-7, 7], [7, -7]]) box(x, z, 2, 2, 1, 0, MAT.GRASS);
  box(-27, 0, 0.6, 6, 1.1, 0, MAT.STONE);
  box(27, 0, 0.6, 6, 1.1, 0, MAT.STONE);
  for (const [x, z] of [[-8, -28], [8, 28], [-30, 12], [30, -12]]) { box(x, z, 2.4, 1.4, 1, 0, MAT.PLANK); box(x, z, 1.2, 1.2, 1.2, 1, MAT.CRATE); }
  for (const [x, z, h] of [[-30, -26, 1.2], [30, 26, 2.4], [24, -30, 1.2], [-24, 30, 2.4], [-4, 30, 1.2], [4, -30, 1.2]]) box(x, z, 1.2, 1.2, h, 0, MAT.CRATE);

  const spawnXZ = [
    [-32, -32], [32, 32], [-32, 32], [32, -32], [0, -33], [0, 33], [-32, 0], [32, 0],
    [-18, -6], [18, 6], [-6, 18], [6, -18], [-15, -18, 1], [15, 18, 1], [15, -18, 1], [-15, 18, 1],
  ];
  const pickupXZ = [
    ['ammo', 4.5, 0], ['ammo', -4.5, 0], ['nade', -18, -18], ['nade', 18, 18],
    ['ammo', 15, -21, 1], ['ammo', -15, 21, 1], ['nade', 0, -32], ['ammo', 0, 32], ['ammo', -30, -8], ['ammo', 30, 8],
  ];
  return finish({
    id: 'town', name: 'Tater Town', desc: 'Houses, rooftops and a market plaza', theme: 'town', size: 36,
    boxes, spawnXZ, pickupXZ,
    hides: [['hedge', -26, -7, 1.7, 6], ['hedge', 26, 7, 1.7, 6], ['hedge', -8, 24, 6, 1.7], ['hedge', 8, -24, 6, 1.7], ['bush', -30, -22], ['bush', 30, 22]],
    hills: [[0, 0, 0], [-18, 0, -18], [18, 0, 18]],
    sky: 0x8ccfff, fog: 0xd3ebff, sun: 0xfff3dc,
  });
}

function chipCanyon() {
  const { boxes, box, stairs, wall, tower, arena } = builder();
  const H = 40;
  arena(H, MAT.SAND, MAT.ROCK, 10);

  // two mesas joined by a bridge
  const mesa = cx => {
    box(cx, 0, 10, 16, 3, 0, MAT.ROCK);
    stairs(cx, -8, [0, -1], 6, 3, MAT.ROCK);
    stairs(cx, 8, [0, 1], 6, 3, MAT.ROCK);
  };
  mesa(-16); mesa(16);
  box(0, 0, 22, 3, 0.3, 2.7, MAT.PLANK);
  box(0, -1.45, 22, 0.1, 0.6, 3, MAT.PLANK);
  box(0, 1.45, 22, 0.1, 0.6, 3, MAT.PLANK);
  for (const x of [-5, 5]) box(x, 0, 0.6, 0.6, 2.7, 0, MAT.PLANK);
  box(-16, -3, 1.5, 1.5, 1, 3, MAT.ROCK);
  box(16, 3, 1.5, 1.5, 1, 3, MAT.ROCK);

  // boulders
  const rocks = [
    [-28, -22, 4, 3, 2.5], [28, 22, 4, 3, 2.5], [-6, -26, 3, 3, 1.6], [6, 26, 3, 3, 1.6],
    [-31, 12, 3, 5, 2], [31, -12, 3, 5, 2], [0, -15, 2, 2, 1.2], [0, 15, 2, 2, 1.2],
    [-8, 6, 1.6, 1.6, 1.1], [8, -6, 1.6, 1.6, 1.1],
  ];
  for (const [x, z, w, d, h] of rocks) box(x, z, w, d, h, 0, MAT.ROCK);

  // cacti
  const cactus = (x, z) => {
    box(x, z, 0.6, 0.6, 2.4, 0, MAT.CACTUS);
    box(x + 0.5, z, 0.5, 0.4, 0.4, 1.1, MAT.CACTUS);
    box(x + 0.65, z, 0.35, 0.35, 0.9, 1.3, MAT.CACTUS);
  };
  for (const [x, z] of [[-22, 28], [22, -28], [-34, -8], [34, 8], [-4, -34], [4, 34]]) cactus(x, z);

  // shacks with doors towards the middle
  const shack = (cx, cz) => {
    const sz = Math.sign(cz);
    wall(cx, cz - sz * 2.5, 6, true, 3, 0.4, MAT.PLANK, 2);
    wall(cx, cz + sz * 2.5, 6, true, 3, 0.4, MAT.PLANK);
    wall(cx - 3, cz, 5, false, 3, 0.4, MAT.PLANK);
    wall(cx + 3, cz, 5, false, 3, 0.4, MAT.PLANK);
    box(cx, cz, 7, 6, 0.3, 3, MAT.ROOF);
  };
  shack(-22, -30); shack(22, 30);
  tower(-34, 32, [1, 0]);
  tower(34, -32, [-1, 0]);
  for (const [x, z] of [[-12, -30], [12, 30], [-26, 4], [26, -4]]) { box(x, z, 1.2, 1.2, 1.2, 0, MAT.CRATE); box(x + 1.3, z, 1.8, 0.9, 0.9, 0, MAT.SACK); }

  const spawnXZ = [
    [-35, -35], [35, 35], [-24, 35], [24, -35], [-35, 0], [35, 0], [0, -34], [0, 34],
    [-6, -19], [6, 19], [-24, -12], [24, 12], [-16, 4], [16, -4], [-12, 24], [12, -24],
  ];
  const pickupXZ = [
    ['ammo', 0, 0, 1], ['nade', 0, 0], ['ammo', -16, 2], ['ammo', 16, -2], ['nade', -22, -30, 1], ['nade', 22, 30, 1],
    ['ammo', -32, -20], ['ammo', 32, 20], ['ammo', -34, 32], ['nade', 34, -32],
  ];
  return finish({
    id: 'canyon', name: 'Chip Canyon', desc: 'Desert mesas joined by a high bridge', theme: 'canyon', size: 40,
    boxes, spawnXZ, pickupXZ,
    hides: [['brush', -28, -13], ['brush', 28, 13], ['brush', -12, -21], ['brush', 12, 21], ['brush', -30, 24], ['brush', 30, -24], ['brush', 0, -28]],
    hills: [[-16, 3, 0], [16, 3, 0], [0, 0, -24]],
    sky: 0x7fc3ee, fog: 0xf0d7a8, sun: 0xffe3b0,
  });
}

function frostyFreezer() {
  const { boxes, box, stairs, tower, arena } = builder();
  const H = 34;
  arena(H, MAT.SNOW, MAT.ICE, 7);

  // central ice platform
  box(0, 0, 8, 8, 2, 0, MAT.ICE);
  stairs(4, 0, [1, 0], 4, 3, MAT.SNOW);
  stairs(-4, 0, [-1, 0], 4, 3, MAT.SNOW);
  stairs(0, 4, [0, 1], 4, 3, MAT.SNOW);
  stairs(0, -4, [0, -1], 4, 3, MAT.SNOW);
  box(-2.6, -2.6, 1, 1, 1, 2, MAT.ICE);
  box(2.6, 2.6, 1, 1, 1, 2, MAT.ICE);

  // ice blocks
  const ice = [
    [-12, -12, 3, 3, 2.5], [12, 12, 3, 3, 2.5], [-12, 12, 2, 4, 1.6], [12, -12, 4, 2, 1.6],
    [-22, -4, 2, 2, 3], [22, 4, 2, 2, 3], [-4, -22, 2, 2, 1.2], [4, 22, 2, 2, 1.2],
  ];
  for (const [x, z, w, d, h] of ice) box(x, z, w, d, h, 0, MAT.ICE);

  // snow forts
  for (const [x, z, w, d] of [[-20, 6, 6, 0.8], [20, -6, 6, 0.8], [-6, -18, 0.8, 6], [6, 18, 0.8, 6], [-28, 18, 5, 0.8], [28, -18, 5, 0.8]])
    box(x, z, w, d, 1.3, 0, MAT.SNOW);

  // freezer containers with crate steps
  box(-24, -20, 7, 2.6, 2.6, 0, MAT.CONTAINER_B);
  box(24, 20, 7, 2.6, 2.6, 0, MAT.CONTAINER_B);
  box(-19.9, -20, 1.2, 1.2, 1.2, 0, MAT.CRATE);
  box(19.9, 20, 1.2, 1.2, 1.2, 0, MAT.CRATE);
  box(-8, 28, 2.6, 6, 2.6, 0, MAT.METAL);
  box(8, -28, 2.6, 6, 2.6, 0, MAT.METAL);

  // snowmen
  const snowman = (x, z) => {
    box(x, z, 1, 1, 0.9, 0, MAT.SNOW);
    box(x, z, 0.75, 0.75, 0.7, 0.9, MAT.SNOW);
    box(x, z, 0.5, 0.5, 0.5, 1.6, MAT.SNOW);
  };
  for (const [x, z] of [[-14, 26], [14, -26], [-30, -8], [30, 8]]) snowman(x, z);

  tower(-28, -28, [1, 0]);
  tower(28, 28, [-1, 0]);

  const spawnXZ = [
    [-30, -14], [30, 14], [-14, -30], [14, 30], [-30, 30], [30, -30], [0, -31], [0, 31],
    [-31, 0], [31, 0], [-8, -8], [8, 8], [-20, 12], [20, -12], [-16, 22], [16, -22],
  ];
  const pickupXZ = [
    ['ammo', 0, 0], ['nade', -28, -28], ['nade', 28, 28], ['ammo', -20, -8], ['ammo', 20, 8],
    ['ammo', 0, -26], ['ammo', 0, 26], ['nade', -26, 12], ['nade', 26, -12], ['ammo', -24, -20],
  ];
  return finish({
    id: 'snow', name: 'Frosty Freezer', desc: 'Ice blocks, snow forts and towers', theme: 'snow', size: 34,
    boxes, spawnXZ, pickupXZ,
    hides: [['snowbush', -15, -5], ['snowbush', 15, 5], ['snowbush', -21, 25], ['snowbush', 21, -25], ['snowbush', -3, -27], ['snowbush', 3, 27]],
    hills: [[0, 2, 0], [-20, 0, 20], [20, 0, -20]],
    sky: 0xa9cdf0, fog: 0xe3eef8, sun: 0xffffff,
  });
}

function finish(m) {
  const boxes = m.boxes;
  m.spawns = m.spawnXZ.map(([x, z, maxY = 50]) => [x, groundAt(x, z, boxes, maxY), z]);
  m.pickups = m.pickupXZ.map(([kind, x, z, maxY = 10]) => ({ kind, x, y: groundAt(x, z, boxes, maxY), z }));
  // hiding places: [kind, x, z, w?, d?, h?]. Round ones use an ellipse footprint, hedges a rectangle.
  const HIDE_SIZE = { bush: [3, 3, 1.9], grass: [4, 4, 1.85], hedge: [6, 1.7, 1.9], steam: [3.4, 3.4, 2.6], brush: [3, 3, 1.8], snowbush: [3.2, 3.2, 2] };
  m.hides = (m.hides || []).map(([kind, x, z, w, d, h]) => {
    const def = HIDE_SIZE[kind];
    return { kind, x, z, w: w ?? def[0], d: d ?? def[1], h: h ?? def[2], y: groundAt(x, z, boxes, 0.5), round: kind !== 'hedge' };
  });
  m.waypoints = [...m.spawns, ...m.pickups.map(p => [p.x, p.y, p.z]), ...m.hills, ...m.hides.map(h => [h.x, h.y, h.z])];
  return m;
}

export const MAPS = [spudFarm(), fryFactory(), taterTown(), chipCanyon(), frostyFreezer()];
