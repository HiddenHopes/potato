// Spud Strike game server: static file hosting + WebSocket game rooms.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  TICK_RATE, PLAYER, REGEN_DELAY, REGEN_RATE, RESPAWN_TIME, SPAWN_PROTECT, MAX_PLAYERS, BOT_FILL,
  WEAPONS, PRIMARIES, GRENADE, MELEE, MODES, TEAMS, STREAKS, HOTFRIES_TIME, GOLDEN_TIME,
  HATS, CHARACTERS, CHARACTER_IDS, charDef, PICKUP_RESPAWN, shotDamage, DIFFICULTY, HIDE_REVEAL,
} from './shared/constants.js';
import { MAPS } from './shared/maps.js';
import { moveBody, lineOfSight, raycastMap, raySphere, hideAt, HITBOX } from './shared/physics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const ROUND_TIME = Number(process.env.ROUND_TIME) || 0; // optional override (seconds), handy for testing

// ---------------------------------------------------------------- static files
const ROUTES = [
  ['/vendor/', path.join(__dirname, 'node_modules', 'three', 'build')],
  ['/shared/', path.join(__dirname, 'shared')],
  ['/', path.join(__dirname, 'public')],
];
// Room names: 2–24 letters, digits, "-" or "_". Names that clash with asset folders are reserved.
const ROOM_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{1,23}$/;
const RESERVED = new Set(['css', 'js', 'vendor', 'shared', 'index', 'favicon', 'api', 'health']);
const ROOM_PATH = /^\/[A-Za-z0-9][A-Za-z0-9_-]{1,23}\/?$/;
const EMPTY_ROOM_TTL = 10 * 60 * 1000; // private rooms survive this long with nobody in them
const roomKey = name => String(name).toLowerCase();
const validRoomName = n => typeof n === 'string' && ROOM_NAME.test(n) && !RESERVED.has(n.toLowerCase());

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); res.end('Bad request'); return; }
  if (url === '/health') {
    // used by the Vercel-hosted page to wake this server and by Render's health check
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  if (url.startsWith('/api/room/')) {
    // who is in a room, for the invite banner (works cross-origin for the Vercel-hosted page)
    const name = url.slice('/api/room/'.length);
    const room = validRoomName(name) ? rooms.get(roomKey(name)) : null;
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(room ? { exists: true, ...room.summary() } : { exists: false }));
    return;
  }
  // "/" and share links like "/testroom" both serve the game page
  if (url === '/' || ROOM_PATH.test(url)) url = '/index.html';
  for (const [prefix, root] of ROUTES) {
    if (!url.startsWith(prefix)) continue;
    const file = path.normalize(path.join(root, url.slice(prefix.length)));
    if (!file.startsWith(root)) break;
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
    return;
  }
  res.writeHead(404); res.end('Not found');
});

// ---------------------------------------------------------------- helpers
const now = () => Date.now();
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const BOT_NAMES = ['Spudnik', 'Tater Tot', 'Mr. Mash', 'Baked Bob', 'Hashbrown', 'Chip', 'Wedgie', 'Gnocchi',
  'Russet Ruth', 'Yukon Gil', 'Scallop', 'Fritz', 'Couch Potato', 'Sir Fries', 'Lumpy', 'Spudette'];

let nextId = 1;
const rooms = new Map();

function makeCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do { c = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join(''); } while (rooms.has(roomKey(c)));
  return c;
}

function cleanName(n) {
  const s = String(n || '').replace(/[^\w \-.!?']/g, '').trim().slice(0, 16);
  return s || 'Spud' + Math.floor(Math.random() * 1000);
}

// ---------------------------------------------------------------- Room
class Room {
  // mapChoice: a map index to always play, or -1 to rotate through every map
  constructor(code, mode, isPublic, bots, mapChoice = -1, difficulty = 'normal') {
    this.code = code;
    this.mode = mode;
    this.isPublic = isPublic;
    this.botsEnabled = bots;
    this.difficulty = DIFFICULTY[difficulty] ? difficulty : 'normal';
    this.mapChoice = mapChoice;
    this.players = new Map();
    this.projectiles = [];
    this.projId = 1;
    this.mapIndex = mapChoice >= 0 ? mapChoice : Math.floor(Math.random() * MAPS.length);
    this.tick = 0;
    this.startRound();
  }

  get cfg() { return MODES[this.mode]; }
  get map() { return MAPS[this.mapIndex]; }
  nextMapIndex() { return this.mapChoice >= 0 ? this.mapChoice : (this.mapIndex + 1) % MAPS.length; }
  summary() {
    return { name: this.code, mode: this.mode, map: this.map.name, rotate: this.mapChoice < 0, max: MAX_PLAYERS,
      bots: this.botsEnabled, difficulty: this.difficulty,
      players: [...this.players.values()].map(p => ({ name: p.name, bot: !!p.bot })) };
  }
  get diff() { return DIFFICULTY[this.difficulty]; }
  humans() { return [...this.players.values()].filter(p => !p.bot); }

  startRound() {
    this.state = 'playing';
    this.endsAt = now() + (ROUND_TIME || this.cfg.time) * 1000;
    this.teamScores = [0, 0];
    this.projectiles = [];
    this.pickups = this.map.pickups.map(p => ({ ...p, active: true, respawnAt: 0 }));
    this.hill = { idx: 0, moveAt: now() + 60000, owner: -1, acc: 0 };
    for (const p of this.players.values()) {
      p.kills = p.deaths = p.streak = p.score = 0;
      p.alive = false;
      p.deadAt = 0;
    }
  }

  send(p, msg) {
    if (p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg));
  }

  broadcast(msg, except) {
    const data = JSON.stringify(msg);
    for (const p of this.players.values()) {
      if (p !== except && p.ws && p.ws.readyState === 1) p.ws.send(data);
    }
  }

  info(p) {
    return { id: p.id, name: p.name, char: p.char, color: p.color, hat: p.hat, team: p.team, weapon: p.weapon,
      bot: p.bot, kills: p.kills, deaths: p.deaths, score: p.score, ping: p.ping, ready: !!p.ready };
  }

  pickTeam() {
    if (!this.cfg.teams) return -1;
    const c = [0, 0];
    for (const p of this.players.values()) if (p.team >= 0) c[p.team]++;
    return c[0] <= c[1] ? 0 : 1;
  }

  addPlayer(p) {
    p.team = this.pickTeam();
    this.players.set(p.id, p);
    this.broadcast({ t: 'pj', p: this.info(p) }, p);
  }

  removePlayer(p) {
    this.players.delete(p.id);
    this.broadcast({ t: 'pl', id: p.id });
  }

  balanceBots() {
    const humans = this.humans().length;
    const bots = [...this.players.values()].filter(p => p.bot);
    const want = this.botsEnabled ? Math.max(0, BOT_FILL - humans) : 0;
    if (bots.length > want) {
      for (const b of bots.slice(want)) this.removePlayer(b);
    } else {
      const used = new Set(bots.map(b => b.name));
      const D = this.diff;
      // tougher bots also pick the long-range guns
      const guns = this.difficulty === 'easy' ? ['rifle', 'smg', 'shotgun', 'smg']
        : this.difficulty === 'normal' ? ['rifle', 'smg', 'shotgun', 'dmr', 'rifle']
          : ['rifle', 'smg', 'shotgun', 'dmr', 'dmr', 'rifle'];
      for (let i = bots.length; i < want; i++) {
        const name = BOT_NAMES.find(n => !used.has(n)) || 'Bot' + i;
        used.add(name);
        const ch = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
        const b = makePlayer(null, {
          name, char: ch.id, color: Math.floor(Math.random() * ch.colors.length), hat: HATS[Math.floor(Math.random() * HATS.length)],
          weapon: guns[Math.floor(Math.random() * guns.length)],
        });
        b.bot = true;
        b.ready = true;
        b.skill = rand(D.skill[0], D.skill[1]);
        this.addPlayer(b);
        this.spawn(b);
      }
    }
  }

  // ------------------------------------------------------------ spawning
  pickSpawn(p) {
    const enemies = [...this.players.values()].filter(o => o.alive && o !== p && (p.team < 0 || o.team !== p.team));
    let best = null, bestScore = -Infinity;
    for (const s of this.map.spawns) {
      let minD = 80;
      for (const e of enemies) minD = Math.min(minD, dist3(s, [e.x, e.y, e.z]));
      let score = minD + Math.random() * 6;
      if (p.team >= 0) {
        const side = s[0] + s[2] < 0 ? 0 : 1;
        if (side === p.team) score += 12;
      }
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best;
  }

  spawn(p) {
    const s = this.pickSpawn(p);
    p.x = s[0]; p.y = s[1] + 0.05; p.z = s[2];
    p.vx = p.vy = p.vz = 0;
    p.yaw = Math.atan2(s[0], s[2]); // face the middle
    p.pitch = 0;
    p.hp = PLAYER.maxHp;
    p.shield = 0;
    p.alive = true;
    p.spawnAt = now();
    p.nextShotOk = [0, 0];
    p.lastDamage = 0;
    p.nades = GRENADE.start;
    p.weapon = p.pendingWeapon;
    p.wslot = 0;
    p.hotfriesUntil = 0;
    p.goldenUntil = 0;
    p.streak = 0;
    if (p.ai) p.ai = null;
    p.botMag = WEAPONS[p.weapon].mag;
    const pw = WEAPONS[p.weapon], pp = WEAPONS.pistol;
    p.ammoLeft = [pw.mag + pw.reserve, pp.mag + pp.reserve];
    p.lastSt = now();
    p.hist = [{ t: now(), x: p.x, y: p.y, z: p.z }];
    p.knockUntil = 0;
    this.broadcast({ t: 'spawn', id: p.id, p: [r2(p.x), r2(p.y), r2(p.z)], yaw: r2(p.yaw), w: p.weapon });
    this.send(p, { t: 'inv', nades: p.nades });
  }

  // Players who have joined but not started yet (still on the "click to play" screen) can't be hurt.
  protectedNow(p) { return !p.ready || now() - p.spawnAt < SPAWN_PROTECT * 1000; }

  // ------------------------------------------------------------ combat
  damage(victim, amount, attacker, weapon, head, srcPos) {
    if (!victim.alive || this.state !== 'playing') return;
    if (this.protectedNow(victim)) return;
    if (attacker && attacker !== victim && !attacker.ready) return;
    if (attacker && attacker !== victim && this.cfg.teams && attacker.team === victim.team) return;
    if (attacker === victim) amount *= 0.5;
    amount = Math.round(amount);
    if (amount <= 0) return;
    let rest = amount;
    if (victim.shield > 0) {
      const a = Math.min(victim.shield, rest);
      victim.shield -= a;
      rest -= a;
    }
    victim.hp -= rest;
    victim.lastDamage = now();
    const killed = victim.hp <= 0;
    this.send(victim, { t: 'hurt', hp: Math.max(0, Math.round(victim.hp)), sh: Math.round(victim.shield), src: srcPos ? srcPos.map(r2) : null });
    if (attacker && attacker !== victim) {
      this.send(attacker, { t: 'hitc', id: victim.id, hd: !!head, k: killed, d: amount });
      if (victim.ai && !victim.ai.target) victim.ai.target = attacker.id;
    }
    if (killed) this.kill(victim, attacker, weapon, head);
  }

  kill(victim, attacker, weapon, head) {
    victim.alive = false;
    victim.hp = 0;
    victim.deadAt = now();
    victim.deaths++;
    victim.streak = 0;
    let streakMsg = null;
    if (attacker && attacker !== victim) {
      attacker.kills++;
      attacker.score += 10;
      attacker.streak++;
      if (this.mode === 'teams') this.teamScores[attacker.team]++;
      const s = STREAKS[attacker.streak];
      if (s && attacker.alive) {
        this.applyStreak(attacker, s.key);
        streakMsg = s.key;
      }
    }
    this.broadcast({
      t: 'kill', k: attacker ? attacker.id : victim.id, v: victim.id, w: weapon, hd: !!head,
      p: [r2(victim.x), r2(victim.y), r2(victim.z)], // where the funny death effect plays
      ks: attacker ? [attacker.kills, attacker.deaths, attacker.score] : null,
      vs: [victim.kills, victim.deaths, victim.score],
      st: streakMsg,
    });
    this.checkEnd();
  }

  applyStreak(p, key) {
    if (key === 'crispy') p.shield = Math.max(p.shield, 50);
    if (key === 'hotfries') p.hotfriesUntil = now() + HOTFRIES_TIME * 1000;
    if (key === 'golden') {
      p.hp = PLAYER.maxHp;
      p.shield = 100;
      p.goldenUntil = now() + GOLDEN_TIME * 1000;
    }
    this.send(p, { t: 'perk', key, hp: p.hp, sh: p.shield });
  }

  explode(x, y, z, radius, maxDmg, owner, weapon) {
    this.broadcast({ t: 'boom', p: [r2(x), r2(y), r2(z)], r: radius });
    for (const p of [...this.players.values()]) {
      if (!p.alive) continue;
      const c = [p.x, p.y + HITBOX.bodyY, p.z];
      const d = dist3([x, y, z], c);
      if (d > radius + 0.4) continue;
      if (!lineOfSight([x, y + 0.2, z], c, this.map.boxes) && !lineOfSight([x, y + 0.2, z], [p.x, p.y + HITBOX.headY, p.z], this.map.boxes)) continue;
      const f = clamp(1 - Math.max(0, d - 0.5) / radius, 0.15, 1);
      p.knockUntil = now() + 1500;
      this.damage(p, maxDmg * f, owner, weapon, false, [x, y, z]);
    }
  }

  // ------------------------------------------------------------ messages
  onState(p, m) {
    if (!p.alive || !p.ready) return; // not started yet: stay put at the spawn point
    if (!Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(isNum)) return;
    const t = now();
    const elapsed = Math.min(1, (t - p.lastSt) / 1000);
    const nx = clamp(m.p[0], -60, 60), ny = clamp(m.p[1], -20, 60), nz = clamp(m.p[2], -60, 60);
    const speedMul = (t < p.goldenUntil ? 1.25 : 1) * (t < p.knockUntil ? 4 : 1);
    const allowed = PLAYER.speed * 1.1 * speedMul * elapsed * 1.6 + 1.2;
    const horiz = Math.hypot(nx - p.x, nz - p.z);
    const rise = ny - p.y;
    const maxRise = (t < p.knockUntil ? 12 : 9) * elapsed + 1.5;
    if (horiz > allowed || rise > maxRise || this.insideWall(nx, ny, nz)) {
      p.lastSt = t;
      this.send(p, { t: 'tp', p: [r2(p.x), r2(p.y), r2(p.z)] });
      return;
    }
    p.lastSt = t;
    p.x = nx; p.y = ny; p.z = nz;
    if (isNum(m.ya)) p.yaw = m.ya;
    if (isNum(m.pi)) p.pitch = clamp(m.pi, -1.6, 1.6);
    p.wslot = m.ws === 1 ? 1 : 0;
    if (p.y < -15) this.kill(p, null, 'fall', false);
  }

  // true if a body at (x,y,z) would be stuck deep inside level geometry
  insideWall(x, y, z) {
    const r = PLAYER.radius * 0.5, h = PLAYER.height * 0.6, y0 = y + 0.3;
    for (const b of this.map.boxes) {
      if (x + r > b[0] && x - r < b[3] && y0 + h > b[1] && y0 < b[4] && z + r > b[2] && z - r < b[5]) return true;
    }
    return false;
  }

  useAmmo(p, slot) {
    if (!p.ammoLeft) return true;
    if (p.ammoLeft[slot] <= 0) return false;
    p.ammoLeft[slot]--;
    return true;
  }

  // Where a player was at server time t (blended between recorded ticks)
  posAt(target, t) {
    const h = target.hist;
    if (!h || !h.length) return null;
    if (t <= h[0].t) return h[0];
    for (let i = h.length - 1; i >= 0; i--) {
      if (h[i].t <= t) {
        const a = h[i], b = h[i + 1];
        if (!b) return a;
        if (Math.hypot(b.x - a.x, b.z - a.z) > 8) return a; // respawned in between
        const f = (t - a.t) / Math.max(1, b.t - a.t);
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
      }
    }
    return h[0];
  }

  // Precise lag compensation: the shooter tells us the server time it was showing (rt).
  // Test the target there and one tick either side (for timing jitter), with a small margin.
  rayHitsAt(eye, dir, target, rt, wantHead) {
    let best = null;
    for (const dt of [0, -34, 34, -67, 67]) {
      const h = this.posAt(target, rt + dt);
      if (!h) continue;
      const tb = raySphere(eye, dir, h.x, h.y + HITBOX.bodyY, h.z, HITBOX.bodyR + 0.12);
      const th = raySphere(eye, dir, h.x, h.y + HITBOX.headY, h.z, HITBOX.headR + 0.08);
      const t = Math.min(tb, th);
      if (t === Infinity) continue;
      const head = wantHead && th !== Infinity;
      if (!best || (head && !best.head) || (head === best.head && t < best.t)) best = { t, head };
      if (best.head || !wantHead) break; // the closest time match already confirms it
    }
    return best;
  }

  // Fallback (older clients without rt): did this ray pass through the target at any recent position?
  rayHitsHistory(eye, dir, target, maxLag, wantHead) {
    const t0 = now() - maxLag;
    let best = null;
    for (const h of target.hist || []) {
      if (h.t < t0) continue;
      const tb = raySphere(eye, dir, h.x, h.y + HITBOX.bodyY, h.z, HITBOX.bodyR + 0.35);
      const th = raySphere(eye, dir, h.x, h.y + HITBOX.headY, h.z, HITBOX.headR + 0.2);
      const t = Math.min(tb, th);
      if (t === Infinity) continue;
      const head = wantHead && th !== Infinity;
      if (!best || (head && !best.head) || (head === best.head && t < best.t)) best = { t, head };
    }
    return best;
  }

  currentWeaponKey(p) { return p.wslot === 1 ? 'pistol' : p.weapon; }

  // Fire rate. Shots can arrive bunched up or spread out by the network, so a shot may come a bit
  // early, but every shot books one full interval: firing faster than the gun for long gets refused.
  rateOk(p, w) {
    const mult = now() < p.hotfriesUntil ? 1.5 : 1;
    const t = now();
    const interval = w.rate / mult;
    const slack = Math.min(interval * 0.6, 120) + 40;
    const slot = p.wslot === 1 ? 1 : 0; // the primary and the pistol each keep their own timing
    if (!p.nextShotOk) p.nextShotOk = [0, 0];
    if (t < p.nextShotOk[slot] - slack) return false;
    p.nextShotOk[slot] = Math.max(t, p.nextShotOk[slot]) + interval;
    p.lastShot = t;
    p.lastAttack = t; // firing gives away a hiding place
    if (t - p.spawnAt < SPAWN_PROTECT * 1000) p.spawnAt = 0; // shooting drops protection
    return true;
  }

  onShot(p, m) {
    if (!p.alive || !p.ready || this.state !== 'playing') return;
    const key = this.currentWeaponKey(p);
    const w = WEAPONS[key];
    if (w.kind !== 'hit' || !this.rateOk(p, w)) return;
    // fire from where the shooter's camera really was, if that's close to where we have them
    // (positions arrive 30 times a second, so ours can be a step behind) and not through a wall
    const srv = [p.x, p.y + PLAYER.eye, p.z];
    let eye = srv;
    if (Array.isArray(m.o) && m.o.length === 3 && m.o.every(isNum)) {
      const dx = m.o[0] - srv[0], dy = m.o[1] - srv[1], dz = m.o[2] - srv[2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1.6 && (dist < 0.01 || raycastMap(srv, [dx / dist, dy / dist, dz / dist], this.map.boxes, dist) >= dist)) eye = m.o;
    }
    const rt = isNum(m.rt) ? m.rt : null;
    const ends = Array.isArray(m.e) ? m.e.slice(0, 4).filter(e => Array.isArray(e) && e.length === 3 && e.every(isNum)) : [];
    this.broadcast({ t: 'fx', id: p.id, w: key, e: ends.map(e => e.map(r2)) }, p);

    if (!this.useAmmo(p, p.wslot)) return;
    const hits = Array.isArray(m.h) ? m.h.slice(0, w.pellets) : [];
    const dirs = Array.isArray(m.d) ? m.d.slice(0, w.pellets).map(normDir) : [];
    const maxLag = Math.min(600, (p.ping || 100) + 250);
    // rewind no further than one second (and never into the future)
    const rewind = rt !== null && rt <= now() + 50 && rt >= now() - 1000 ? rt : null;
    const used = new Set();
    const totals = new Map();
    for (const h of hits) {
      const target = this.players.get(h && h.id);
      if (!target || target === p || !target.alive || !target.ready) continue;
      if (this.cfg.teams && target.team === p.team) continue;
      const i = Number.isInteger(h.i) ? h.i : -1;
      const dir = dirs[i];
      if (!dir || used.has(i)) continue;
      used.add(i);
      const hit = rewind !== null
        ? this.rayHitsAt(eye, dir, target, rewind, !!h.hd)
        : this.rayHitsHistory(eye, dir, target, maxLag, !!h.hd);
      if (!hit || hit.t > 260) continue;
      if (raycastMap(eye, dir, this.map.boxes, hit.t) < hit.t - 0.6) continue; // wall in the way
      const d = hit.t;
      const dmg = shotDamage(w, d, hit.head);
      const cur = totals.get(target) || { dmg: 0, hd: false };
      cur.dmg += dmg;
      cur.hd = cur.hd || hit.head;
      totals.set(target, cur);
    }
    for (const [target, v] of totals) this.damage(target, v.dmg, p, key, v.hd, eye);
  }

  onRocket(p, m) {
    if (!p.alive || !p.ready || this.state !== 'playing' || p.wslot !== 0 || p.weapon !== 'launcher') return;
    const w = WEAPONS.launcher;
    if (!this.rateOk(p, w) || !this.useAmmo(p, 0)) return;
    const d = normDir(m.d);
    if (!d) return;
    const o = [p.x + d[0] * 0.8, p.y + PLAYER.eye - 0.1 + d[1] * 0.8, p.z + d[2] * 0.8];
    this.projectiles.push({ id: this.projId++, type: 1, owner: p.id, x: o[0], y: o[1], z: o[2],
      vx: d[0] * w.projSpeed, vy: d[1] * w.projSpeed, vz: d[2] * w.projSpeed, born: now() });
    this.broadcast({ t: 'fx', id: p.id, w: 'launcher', e: [] }, p);
  }

  onNade(p, m) {
    if (!p.alive || !p.ready || this.state !== 'playing' || p.nades <= 0) return;
    if (now() - (p.lastNade || 0) < 600) return;
    const d = normDir(m.d);
    if (!d) return;
    this.throwNade(p, d);
  }

  throwNade(p, d) {
    p.lastNade = now();
    p.lastAttack = now();
    p.nades--;
    if (p.spawnAt) p.spawnAt = 0;
    this.send(p, { t: 'inv', nades: p.nades });
    const s = GRENADE.speed;
    this.projectiles.push({ id: this.projId++, type: 0, owner: p.id, x: p.x + d[0] * 0.6, y: p.y + PLAYER.eye, z: p.z + d[2] * 0.6,
      vx: d[0] * s, vy: d[1] * s + 3, vz: d[2] * s, born: now() });
  }

  onMelee(p, m) {
    if (!p.alive || !p.ready || this.state !== 'playing') return;
    if (now() - (p.lastMelee || 0) < MELEE.rate * 0.8) return;
    p.lastMelee = now();
    p.lastAttack = now();
    this.broadcast({ t: 'fx', id: p.id, w: 'melee', e: [] }, p);
    const target = this.players.get(m.id);
    if (!target || !target.alive || target === p) return;
    const d = Math.hypot(target.x - p.x, target.z - p.z);
    if (d > MELEE.range + 1 || Math.abs(target.y - p.y) > 2) return;
    this.damage(target, MELEE.dmg, p, 'melee', false, [p.x, p.y + 1, p.z]);
  }

  onRespawn(p, m) {
    if (PRIMARIES.includes(m.w)) p.pendingWeapon = m.w;
    if (p.alive || this.state !== 'playing') return;
    if (p.deadAt && now() - p.deadAt < RESPAWN_TIME * 1000 - 300) return;
    this.spawn(p);
  }

  // ------------------------------------------------------------ simulation
  update(dt) {
    this.tick++;
    const t = now();
    if (this.state === 'ended') {
      if (t >= this.restartAt) {
        this.mapIndex = this.nextMapIndex();
        this.startRound();
        this.broadcast({ t: 'round', map: this.mapIndex, ends: this.endsAt - t, players: [...this.players.values()].map(p => this.info(p)) });
        for (const p of this.players.values()) this.spawn(p);
      }
      return;
    }
    if (t >= this.endsAt) { this.endRound(); return; }

    for (const p of this.players.values()) {
      if (!p.alive) { p.hidden = false; continue; }
      if (p.hp < PLAYER.maxHp && t - p.lastDamage > REGEN_DELAY * 1000) {
        p.hp = Math.min(PLAYER.maxHp, p.hp + REGEN_RATE * dt);
      }
      // concealed inside a bush/grass/steam, unless they attacked a moment ago
      p.hideIdx = hideAt(this.map.hides, p.x, p.y, p.z);
      p.hidden = p.hideIdx >= 0 && t - (p.lastAttack || 0) > HIDE_REVEAL * 1000;
    }

    for (const p of this.players.values()) if (p.bot) this.botThink(p, dt);
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      if (!p.hist) p.hist = [];
      p.hist.push({ t, x: p.x, y: p.y, z: p.z });
      while (p.hist.length && p.hist[0].t < t - 1000) p.hist.shift();
    }

    this.updateProjectiles(dt);
    this.updatePickups();
    if (this.mode === 'hill') this.updateHill(dt);

    this.sendSnapshot(); // 30 per second, every tick, so other players move smoothly
    if (this.tick % TICK_RATE === 0) this.sendBoard();
  }

  updateProjectiles(dt) {
    const boxes = this.map.boxes;
    const inside = (x, y, z) => {
      for (const b of boxes) if (x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]) return true;
      return false;
    };
    const keep = [];
    for (const pr of this.projectiles) {
      const owner = this.players.get(pr.owner);
      const age = (now() - pr.born) / 1000;
      let boom = false;
      if (pr.type === 1) {
        // rocket: straight-ish flight, explodes on contact
        pr.vy -= 3 * dt;
        const steps = 4;
        for (let i = 0; i < steps && !boom; i++) {
          pr.x += pr.vx * dt / steps; pr.y += pr.vy * dt / steps; pr.z += pr.vz * dt / steps;
          if (inside(pr.x, pr.y, pr.z)) boom = true;
          for (const p of this.players.values()) {
            if (!p.alive || p.id === pr.owner) continue;
            if (Math.hypot(p.x - pr.x, p.y + HITBOX.bodyY - pr.y, p.z - pr.z) < 0.8) boom = true;
          }
        }
        if (age > 5) boom = true;
        if (boom) {
          const w = WEAPONS.launcher;
          this.explode(pr.x - pr.vx * 0.01, pr.y - pr.vy * 0.01, pr.z - pr.vz * 0.01, w.radius, w.dmg, owner, 'launcher');
        }
      } else {
        // grenade: bounce with friction
        pr.vy -= 22 * dt;
        const ax = ['x', 'y', 'z'], av = ['vx', 'vy', 'vz'];
        for (let a = 0; a < 3; a++) {
          const old = pr[ax[a]];
          pr[ax[a]] += pr[av[a]] * dt;
          if (inside(pr.x, pr.y, pr.z)) {
            pr[ax[a]] = old;
            pr[av[a]] *= a === 1 ? -0.4 : -0.45;
            if (a === 1) { pr.vx *= 0.7; pr.vz *= 0.7; }
          }
        }
        if (age >= GRENADE.fuse) {
          boom = true;
          this.explode(pr.x, pr.y, pr.z, GRENADE.radius, GRENADE.dmg, owner, 'nade');
        }
      }
      if (!boom) keep.push(pr);
    }
    this.projectiles = keep;
  }

  updatePickups() {
    const t = now();
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (!pk.active) {
        if (t >= pk.respawnAt) pk.active = true;
        continue;
      }
      for (const p of this.players.values()) {
        if (!p.alive || p.bot || !p.ready) continue;
        if (Math.hypot(p.x - pk.x, p.z - pk.z) > 1.4 || Math.abs(p.y - pk.y) > 2) continue;
        if (pk.kind === 'nade') {
          if (p.nades >= GRENADE.max) continue;
          p.nades++;
          this.send(p, { t: 'inv', nades: p.nades });
        } else {
          const pw = WEAPONS[p.weapon], pp = WEAPONS.pistol;
          if (p.ammoLeft) {
            p.ammoLeft[0] = Math.min(pw.mag + pw.reserve, p.ammoLeft[0] + pw.mag * 2);
            p.ammoLeft[1] = Math.min(pp.mag + pp.reserve, p.ammoLeft[1] + pp.mag * 2);
          }
          this.send(p, { t: 'ammo' });
        }
        pk.active = false;
        pk.respawnAt = t + PICKUP_RESPAWN * 1000;
        this.broadcast({ t: 'pick', i, id: p.id, kind: pk.kind });
        break;
      }
    }
  }

  updateHill(dt) {
    const t = now();
    if (t >= this.hill.moveAt) {
      this.hill.idx = (this.hill.idx + 1) % this.map.hills.length;
      this.hill.moveAt = t + 60000;
      this.broadcast({ t: 'hillmove', idx: this.hill.idx });
    }
    const [hx, hy, hz] = this.map.hills[this.hill.idx];
    const present = [false, false];
    const inZone = [];
    for (const p of this.players.values()) {
      if (!p.alive || p.team < 0 || !p.ready) continue;
      if (Math.hypot(p.x - hx, p.z - hz) <= 4 && p.y >= hy - 1 && p.y <= hy + 3) {
        present[p.team] = true;
        inZone.push(p);
      }
    }
    let owner = -1;
    if (present[0] && present[1]) owner = 2;
    else if (present[0]) owner = 0;
    else if (present[1]) owner = 1;
    this.hill.owner = owner;
    if (owner === 0 || owner === 1) {
      this.hill.acc += dt;
      if (this.hill.acc >= 1) {
        this.hill.acc -= 1;
        this.teamScores[owner]++;
        for (const p of inZone) p.score++;
        this.checkEnd();
      }
    } else {
      this.hill.acc = 0;
    }
  }

  checkEnd() {
    if (this.state !== 'playing') return;
    const lim = this.cfg.scoreLimit;
    if (this.cfg.teams) {
      if (this.teamScores[0] >= lim || this.teamScores[1] >= lim) this.endRound();
    } else {
      for (const p of this.players.values()) if (p.kills >= lim) { this.endRound(); return; }
    }
  }

  endRound() {
    this.state = 'ended';
    this.restartAt = now() + 12000;
    const list = [...this.players.values()].map(p => this.info(p)).sort((a, b) => b.score - a.score || b.kills - a.kills);
    let winner;
    if (this.cfg.teams) {
      winner = this.teamScores[0] === this.teamScores[1] ? 'Draw!' : TEAMS[this.teamScores[0] > this.teamScores[1] ? 0 : 1].name + ' win!';
    } else {
      winner = list.length ? list[0].name + ' wins!' : 'Round over';
    }
    this.projectiles = [];
    this.broadcast({ t: 'end', winner, list, scores: this.teamScores, next: MAPS[this.nextMapIndex()].name, in: 12 });
  }

  sendSnapshot() {
    const pl = [];
    for (const p of this.players.values()) {
      pl.push([p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.pitch), Math.ceil(p.hp), p.alive ? 1 : 0, p.wslot,
        Math.round(p.shield), this.protectedNow(p) ? 1 : 0, now() < p.goldenUntil ? 1 : 0,
        p.ready ? 1 : 0, p.hidden ? 1 : 0]);
    }
    const pr = this.projectiles.map(q => [q.id, q.type, r2(q.x), r2(q.y), r2(q.z)]);
    const pk = this.pickups.map(q => (q.active ? 1 : 0));
    const msg = {
      t: 's', st: now(), pl, pr, pk,
      ts: this.teamScores,
      tl: Math.max(0, Math.round((this.endsAt - now()) / 1000)),
    };
    if (this.mode === 'hill') msg.hill = [this.hill.idx, this.hill.owner, Math.round((this.hill.moveAt - now()) / 1000)];
    this.broadcast(msg);
  }

  sendBoard() {
    const b = [...this.players.values()].map(p => [p.id, p.kills, p.deaths, p.score, p.ping || 0]);
    this.broadcast({ t: 'board', b });
    for (const p of this.players.values()) {
      if (p.ws && this.tick % (TICK_RATE * 2) === 0) this.send(p, { t: 'ping', s: now() });
    }
  }

  // ------------------------------------------------------------ bots
  botThink(b, dt) {
    const t = now();
    if (!b.alive) {
      if (this.state === 'playing' && t - b.deadAt > RESPAWN_TIME * 1000) this.spawn(b);
      return;
    }
    if (!b.ai) b.ai = { target: null, retarget: 0, wp: null, stuck: 0, lx: b.x, lz: b.z, strafe: 1, strafeAt: 0, react: 0, nextShot: 0, reloadUntil: 0, seen: false, nadeAt: t + 3000, retreat: false };
    const ai = b.ai;
    const D = this.diff;
    const boxes = this.map.boxes;
    const eye = [b.x, b.y + PLAYER.eye, b.z];

    if (t >= ai.retarget) {
      ai.retarget = t + 250;
      let best = null, bestD = D.sight;
      for (const o of this.players.values()) {
        // players still on the "click to play" screen are left alone
        if (o === b || !o.alive || !o.ready || (this.cfg.teams && o.team === b.team)) continue;
        const d = dist3(eye, [o.x, o.y + 1, o.z]);
        if (o.hidden && d > D.seeHidden) continue; // can't spot a spud in a bush unless it's close
        if (d < bestD && lineOfSight(eye, [o.x, o.y + HITBOX.bodyY, o.z], boxes)) { best = o; bestD = d; }
      }
      const prev = ai.target;
      ai.target = best ? best.id : null;
      ai.seen = !!best;
      if (best && prev !== best.id) ai.react = t + rand(D.react[0], D.react[1]);
    }

    const w = WEAPONS[b.weapon];
    let moveX = 0, moveZ = 0;
    const target = ai.target != null ? this.players.get(ai.target) : null;

    if (target && target.alive && ai.seen) {
      const dx = target.x - b.x, dz = target.z - b.z, dy = (target.y + 0.9) - (b.y + PLAYER.eye);
      const hd = Math.hypot(dx, dz);
      const wantYaw = Math.atan2(-dx, -dz);
      const wantPitch = Math.atan2(dy, hd);
      let diff = wantYaw - b.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      b.yaw += diff * Math.min(1, dt * D.turn);
      b.pitch += (wantPitch - b.pitch) * Math.min(1, dt * D.turn);

      if (t >= ai.strafeAt) { ai.strafe = Math.random() < 0.5 ? -1 : 1; ai.strafeAt = t + rand(500, 1400); }
      const pref = { shotgun: 6, smg: 11, rifle: 16, dmr: 24 }[b.weapon] || 15;
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
      const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
      const approach = hd > pref + 3 ? 1 : hd < pref - 3 ? -0.6 : 0;
      moveX = fx * approach + rx * ai.strafe * D.strafe;
      moveZ = fz * approach + rz * ai.strafe * D.strafe;

      // lob a Hot Potato at targets in grenade range (hard and expert bots like doing this)
      if (D.nade > 0 && b.nades > 0 && hd > 7 && hd < 20 && t >= ai.nadeAt && t >= ai.react && Math.random() < D.nade * dt * 3) {
        ai.nadeAt = t + rand(5000, 9000);
        this.throwNade(b, botNadeDir(b.yaw, hd, target.y - b.y));
      }

      if (t >= ai.reloadUntil && b.botMag <= 0) { ai.reloadUntil = t + w.reload * 1000; b.botMag = w.mag; }
      const canShoot = t >= ai.react && t >= ai.nextShot && t >= ai.reloadUntil && Math.abs(diff) < 0.2 && this.state === 'playing';
      if (canShoot && hd < (b.weapon === 'shotgun' ? 18 : 60)) {
        ai.nextShot = t + w.rate * (w.auto ? 1 : rand(1.2, 2));
        b.botMag--;
        b.lastAttack = t;
        if (b.spawnAt) b.spawnAt = 0;
        const d = dist3(eye, [target.x, target.y + 1, target.z]);
        // moving targets are harder to hit; a hidden target in a bush even more so
        const tSpeed = Math.hypot(target.vx || 0, target.vz || 0);
        const tMoving = target.bot ? (tSpeed > 1 ? 0.85 : 1) : 1;
        const acc = clamp((0.7 - d * 0.012) * b.skill * tMoving * (target.hidden ? 0.6 : 1), 0.04, D.accMax);
        let dmg = 0, head = false;
        const ends = [];
        for (let i = 0; i < w.pellets; i++) {
          const hit = Math.random() < acc;
          if (hit) {
            const hd2 = Math.random() < D.hs;
            head = head || hd2;
            dmg += shotDamage(w, d, hd2);
            if (ends.length < 3) ends.push([target.x, target.y + 0.8, target.z]);
          } else if (ends.length < 3) {
            ends.push([target.x + rand(-1.5, 1.5), target.y + rand(0, 2), target.z + rand(-1.5, 1.5)]);
          }
        }
        this.broadcast({ t: 'fx', id: b.id, w: b.weapon, e: ends.map(e => e.map(r2)) });
        if (dmg > 0) this.damage(target, dmg, b, b.weapon, head, eye);
      }
    } else {
      // smart bots duck into the nearest bush to heal when hurt, otherwise wander between waypoints
      const wps = this.map.waypoints;
      const hides = this.map.hides;
      if (D.retreat && b.hp < 45 && !ai.retreat && hides.length) {
        let near = null, nd = Infinity;
        for (const h of hides) { const d = Math.hypot(h.x - b.x, h.z - b.z); if (d < nd) { nd = d; near = h; } }
        if (near && nd < 30) { ai.wp = [near.x, near.y, near.z]; ai.retreat = true; }
      }
      if (ai.retreat && b.hp >= PLAYER.maxHp - 1) { ai.retreat = false; ai.wp = null; }
      const atWp = ai.wp && Math.hypot(ai.wp[0] - b.x, ai.wp[2] - b.z) < (ai.retreat ? 0.6 : 2);
      if (ai.retreat && atWp) {
        // sit tight in the bush and keep looking around
        b.yaw += dt * 0.6;
        b.pitch *= 0.9;
        b.vx *= 0.8; b.vz *= 0.8;
        moveBody(b, dt, boxes, PLAYER);
        return;
      }
      if (!ai.wp || atWp) ai.wp = wps[Math.floor(Math.random() * wps.length)];
      const dx = ai.wp[0] - b.x, dz = ai.wp[2] - b.z;
      const wantYaw = Math.atan2(-dx, -dz);
      let diff = wantYaw - b.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      b.yaw += diff * Math.min(1, dt * 5);
      b.pitch *= 0.9;
      moveX = -Math.sin(b.yaw);
      moveZ = -Math.cos(b.yaw);
    }

    const len = Math.hypot(moveX, moveZ);
    const spd = PLAYER.speed * 0.85 * w.speed;
    if (len > 0.01) { moveX /= len; moveZ /= len; }
    b.vx += (moveX * spd * Math.min(1, len) - b.vx) * Math.min(1, dt * 10);
    b.vz += (moveZ * spd * Math.min(1, len) - b.vz) * Math.min(1, dt * 10);
    moveBody(b, dt, boxes, PLAYER);

    // stuck detection
    const moved = Math.hypot(b.x - ai.lx, b.z - ai.lz);
    ai.lx = b.x; ai.lz = b.z;
    if (len > 0.3 && moved < spd * dt * 0.3) {
      ai.stuck += dt;
      if (ai.stuck > 0.25 && b.onGround) b.vy = PLAYER.jump;
      if (ai.stuck > 1.2) { ai.wp = null; ai.stuck = 0; ai.strafe *= -1; b.yaw += rand(-2, 2); }
    } else {
      ai.stuck = Math.max(0, ai.stuck - dt);
    }
    if (b.y < -15) this.kill(b, null, 'fall', false);
  }
}

// Direction for a bot's grenade so it lands near a target `dist` metres ahead (dy = target height difference).
function botNadeDir(yaw, dist, dy) {
  const s = GRENADE.speed, g = 22;
  let best = 0.3, bestErr = Infinity;
  for (let a = 0.05; a <= 0.95; a += 0.05) {
    const vx = Math.cos(a) * s, vy = Math.sin(a) * s + 3;
    const tFlight = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * (dy || 0)))) / g;
    const err = Math.abs(vx * tFlight - dist * 0.92);
    if (err < bestErr) { bestErr = err; best = a; }
  }
  const spread = rand(-0.06, 0.06);
  return [-Math.sin(yaw + spread) * Math.cos(best), Math.sin(best), -Math.cos(yaw + spread) * Math.cos(best)];
}

function normDir(d) {
  if (!Array.isArray(d) || d.length !== 3 || !d.every(isNum)) return null;
  const l = Math.hypot(d[0], d[1], d[2]);
  if (l < 1e-6) return null;
  return [d[0] / l, d[1] / l, d[2] / l];
}

function makePlayer(ws, m) {
  return {
    id: nextId++, ws, bot: false, name: cleanName(m.name),
    char: CHARACTER_IDS.includes(m.char) ? m.char : 'potato',
    color: clamp(Number(m.color) | 0, 0, charDef(CHARACTER_IDS.includes(m.char) ? m.char : 'potato').colors.length - 1),
    hat: HATS.includes(m.hat) ? m.hat : 'none',
    weapon: PRIMARIES.includes(m.weapon) ? m.weapon : 'rifle',
    pendingWeapon: PRIMARIES.includes(m.weapon) ? m.weapon : 'rifle',
    team: -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: false, yaw: 0, pitch: 0,
    hp: 0, shield: 0, alive: false, deadAt: 0, spawnAt: 0, lastDamage: 0, lastShot: 0,
    ready: false, hidden: false, hideIdx: -1, lastAttack: 0, // ready: has clicked "play" since joining
    kills: 0, deaths: 0, streak: 0, score: 0, nades: 0, wslot: 0, hotfriesUntil: 0, goldenUntil: 0, ping: 0,
  };
}

// ---------------------------------------------------------------- networking
const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });

wss.on('connection', ws => {
  let player = null;
  let room = null;

  const leave = () => {
    if (!room || !player) return;
    room.removePlayer(player);
    if (room.humans().length > 0) room.balanceBots();
    else if (room.isPublic) rooms.delete(roomKey(room.code));
    else {
      // keep private rooms (and their share link) alive for a while, but stop simulating them
      room.emptySince = now();
      for (const b of [...room.players.values()]) room.removePlayer(b);
    }
    room = null;
    player = null;
  };

  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;

    if (m.t === 'join') {
      leave();
      const mode = MODES[m.mode] ? m.mode : 'ffa';
      const fail = msg => { ws.send(JSON.stringify({ t: 'err', m: msg })); room = null; };
      const mapChoice = Number.isInteger(m.map) && m.map >= 0 && m.map < MAPS.length ? m.map : -1;
      const difficulty = DIFFICULTY[m.difficulty] ? m.difficulty : 'normal';
      const name = m.room ?? m.code; // "code" kept for older clients
      if (name) {
        if (!validRoomName(name)) return fail('Room names use 2–24 letters, numbers, - or _');
        room = rooms.get(roomKey(name));
        if (!room) {
          // share links and "Create" make the room on first use; the Join box only joins existing rooms
          if (!m.create) return fail(`Room "${name}" not found. Check the name, or create it.`);
          room = new Room(name, mode, false, m.bots === true, mapChoice, difficulty); // friends' rooms: no bots unless asked for
          rooms.set(roomKey(name), room);
        }
        if (room.humans().length >= MAX_PLAYERS) return fail('Room is full');
      } else if (m.create) {
        room = new Room(makeCode(), mode, false, m.bots === true, mapChoice, difficulty);
        rooms.set(roomKey(room.code), room);
      } else {
        // quick play: a public room with the same mode, map choice and bot difficulty
        room = [...rooms.values()].find(r => r.isPublic && r.mode === mode && r.humans().length < MAX_PLAYERS
          && r.difficulty === difficulty && (mapChoice < 0 || r.mapChoice === mapChoice));
        if (!room) {
          room = new Room(makeCode(), mode, true, true, mapChoice, difficulty);
          rooms.set(roomKey(room.code), room);
        }
      }
      if (room.emptySince) { room.emptySince = 0; room.startRound(); } // waking an idle private room: fresh round
      player = makePlayer(ws, m);
      room.addPlayer(player);
      room.balanceBots();
      room.send(player, {
        t: 'welcome', id: player.id, code: room.code, mode: room.mode, map: room.mapIndex, pub: room.isPublic, rotate: room.mapChoice < 0,
        bots: room.botsEnabled, difficulty: room.difficulty,
        players: [...room.players.values()].map(p => room.info(p)), ends: room.endsAt - now(), state: room.state,
      });
      if (room.state === 'playing') room.spawn(player);
      return;
    }

    if (!room || !player) return;
    switch (m.t) {
      case 'st': room.onState(player, m); break;
      case 'shot': room.onShot(player, m); break;
      case 'rocket': room.onRocket(player, m); break;
      case 'nade': room.onNade(player, m); break;
      case 'melee': room.onMelee(player, m); break;
      case 'respawn': room.onRespawn(player, m); break;
      case 'ready':
        // the player clicked/tapped "play": from now on they can fight and be fought
        if (!player.ready) {
          player.ready = true;
          if (player.alive) { player.spawnAt = now(); player.lastSt = now(); }
          room.broadcast({ t: 'ready', id: player.id });
        }
        break;
      case 'loadout':
        if (PRIMARIES.includes(m.w)) player.pendingWeapon = m.w;
        break;
      case 'chat': {
        const text = String(m.m || '').slice(0, 120).trim();
        if (text) room.broadcast({ t: 'chat', id: player.id, m: text });
        break;
      }
      case 'pong': if (isNum(m.s)) player.ping = Math.min(999, now() - m.s); break;
      case 'leave': leave(); break;
      case 'dbg_tp': // test-only hook, disabled unless DEBUG_HOOKS=1
        if (process.env.DEBUG_HOOKS === '1' && Array.isArray(m.p) && m.p.length === 3 && m.p.every(isNum)) {
          [player.x, player.y, player.z] = m.p;
          player.lastSt = now();
          room.send(player, { t: 'tp', p: m.p });
        }
        break;
    }
  });

  ws.on('close', leave);
  ws.on('error', leave);
});

// Fixed-rate game loop. Timers are coarse on some systems (about 15.6 ms steps on Windows, which
// turned a 33 ms interval into 47 ms), so check often and run a tick each time one is due.
const TICK_MS = 1000 / TICK_RATE;
let last = now(), acc = 0;
setInterval(() => {
  const t = now();
  acc += t - last;
  last = t;
  if (acc > TICK_MS * 4) acc = TICK_MS; // the process was stalled: don't try to catch up all at once
  while (acc >= TICK_MS) {
    acc -= TICK_MS;
    for (const [key, room] of rooms) {
      if (room.emptySince) {
        if (t - room.emptySince > EMPTY_ROOM_TTL) rooms.delete(key);
        continue;
      }
      try { room.update(TICK_MS / 1000); } catch (e) { console.error('Room update error', e); }
    }
  }
}, 8);

server.listen(PORT, () => {
  console.log(`Spud Strike server running at http://localhost:${PORT}`);
  const lan = Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal);
  for (const a of lan) console.log(`  On your network: http://${a.address}:${PORT}  (share rooms as http://${a.address}:${PORT}/<room>)`);
});
