// Shared collision + raycast helpers. Boxes are arrays: [x0, y0, z0, x1, y1, z1, material]

function overlaps(x, y, z, r, h, b) {
  return x + r > b[0] && x - r < b[3] && y + h > b[1] && y < b[4] && z + r > b[2] && z - r < b[5];
}

function findHit(body, r, h, boxes) {
  for (let i = 0; i < boxes.length; i++) {
    if (overlaps(body.x, body.y, body.z, r, h, boxes[i])) return boxes[i];
  }
  return null;
}

function resolveHorizontal(body, axis, v, boxes, P, canStep) {
  const r = P.radius, h = P.height;
  for (let iter = 0; iter < 4; iter++) {
    const b = findHit(body, r, h, boxes);
    if (!b) return;
    const rise = b[4] - body.y;
    if (canStep && rise > 0 && rise <= P.step) {
      const oy = body.y;
      body.y = b[4] + 0.001;
      if (!findHit(body, r, h, boxes)) continue;
      body.y = oy;
    }
    if (axis === 0) {
      const dir = v !== 0 ? Math.sign(v) : (body.x < (b[0] + b[3]) / 2 ? 1 : -1);
      body.x = dir > 0 ? b[0] - r - 1e-4 : b[3] + r + 1e-4;
      body.vx = 0;
    } else {
      const dir = v !== 0 ? Math.sign(v) : (body.z < (b[2] + b[5]) / 2 ? 1 : -1);
      body.z = dir > 0 ? b[2] - r - 1e-4 : b[5] + r + 1e-4;
      body.vz = 0;
    }
  }
}

// Moves a body {x,y,z,vx,vy,vz,onGround} through the world with gravity and step-up.
export function moveBody(body, dt, boxes, P) {
  body.vy -= P.gravity * dt;
  if (body.vy < -40) body.vy = -40;
  const maxV = Math.max(Math.abs(body.vx), Math.abs(body.vy), Math.abs(body.vz));
  const steps = Math.max(1, Math.ceil(maxV * dt / 0.25));
  const sdt = dt / steps;
  let ground = false;
  for (let s = 0; s < steps; s++) {
    const canStep = body.onGround || ground;
    body.x += body.vx * sdt;
    resolveHorizontal(body, 0, body.vx, boxes, P, canStep);
    body.z += body.vz * sdt;
    resolveHorizontal(body, 2, body.vz, boxes, P, canStep);
    body.y += body.vy * sdt;
    for (let iter = 0; iter < 3; iter++) {
      const b = findHit(body, P.radius, P.height, boxes);
      if (!b) break;
      if (body.vy <= 0) { body.y = b[4]; ground = true; }
      else { body.y = b[1] - P.height - 1e-4; }
      body.vy = 0;
    }
  }
  body.onGround = ground;
  return ground;
}

// Ray vs axis-aligned box (slab method). Returns distance or Infinity.
export function rayBox(ox, oy, oz, dx, dy, dz, b) {
  let tmin = -Infinity, tmax = Infinity;
  const o = [ox, oy, oz], d = [dx, dy, dz];
  for (let a = 0; a < 3; a++) {
    const lo = b[a], hi = b[a + 3];
    if (Math.abs(d[a]) < 1e-9) {
      if (o[a] < lo || o[a] > hi) return Infinity;
    } else {
      let t1 = (lo - o[a]) / d[a], t2 = (hi - o[a]) / d[a];
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return Infinity;
    }
  }
  if (tmax < 0) return Infinity;
  return tmin >= 0 ? tmin : 0;
}

export function raycastMap(o, d, boxes, maxT = 500) {
  let best = maxT;
  for (let i = 0; i < boxes.length; i++) {
    const t = rayBox(o[0], o[1], o[2], d[0], d[1], d[2], boxes[i]);
    if (t < best) best = t;
  }
  return best;
}

export function raySphere(o, d, cx, cy, cz, r) {
  const lx = o[0] - cx, ly = o[1] - cy, lz = o[2] - cz;
  const b = lx * d[0] + ly * d[1] + lz * d[2];
  const c = lx * lx + ly * ly + lz * lz - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  if (t >= 0) return t;
  const t2 = -b + Math.sqrt(disc);
  return t2 >= 0 ? 0 : Infinity;
}

// Potato hitboxes: a body sphere and a "head" (top of the potato) sphere.
export const HITBOX = { bodyY: 0.62, bodyR: 0.52, headY: 1.18, headR: 0.32 };

export function rayPlayer(o, d, px, py, pz) {
  const th = raySphere(o, d, px, py + HITBOX.headY, pz, HITBOX.headR);
  const tb = raySphere(o, d, px, py + HITBOX.bodyY, pz, HITBOX.bodyR);
  if (th === Infinity && tb === Infinity) return null;
  if (th <= tb) return { t: th, head: true };
  return { t: tb, head: false };
}

// True if there is a clear line between points a and b.
export function lineOfSight(a, b, boxes) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  const d = [dx / len, dy / len, dz / len];
  return raycastMap(a, d, boxes, len) >= len - 0.05;
}

// Index of the hiding place (bush, grass, steam) a player standing at (x, y, z) is inside, or -1.
// Hides are soft volumes: nothing collides with them, they only conceal.
export function hideAt(hides, x, y, z) {
  if (!hides) return -1;
  for (let i = 0; i < hides.length; i++) {
    const h = hides[i];
    if (y > h.y + 0.6 || y < h.y - 0.6) continue;
    const dx = (x - h.x) / Math.max(0.3, h.w / 2 - 0.2), dz = (z - h.z) / Math.max(0.3, h.d / 2 - 0.2);
    if (h.round ? dx * dx + dz * dz <= 1 : Math.abs(dx) <= 1 && Math.abs(dz) <= 1) return i;
  }
  return -1;
}

// Height of the highest box top under (x, z).
export function groundAt(x, z, boxes, below = 50) {
  let best = 0;
  for (const b of boxes) {
    if (x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5] && b[4] <= below && b[4] > best) best = b[4];
  }
  return best;
}
