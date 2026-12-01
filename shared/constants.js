// Shared game rules used by both the server and the browser client.

export const TICK_RATE = 30;          // server simulation ticks per second
export const SEND_RATE = 30;          // client state uploads per second

export const PLAYER = {
  radius: 0.42,
  height: 1.5,
  eye: 1.3,
  speed: 6.4,
  jump: 8.4,
  gravity: 24,
  maxHp: 100,
  step: 0.55,
};

export const REGEN_DELAY = 5;        // seconds without damage before regen
export const REGEN_RATE = 12;        // hp per second
export const RESPAWN_TIME = 5;       // seconds
export const SPAWN_PROTECT = 2.5;    // seconds
export const MAX_PLAYERS = 12;
export const BOT_FILL = 6;           // rooms with bots keep at least this many players

// kind: 'hit' = hitscan, 'proj' = explosive projectile
export const WEAPONS = {
  rifle: {
    name: 'Spud Rifle', type: 'Assault rifle', desc: 'Full-auto all-rounder', kind: 'hit', auto: true,
    dmg: 22, rate: 105, mag: 30, reserve: 120, pellets: 1, spread: 0.012, adsSpread: 0.005,
    moveSpread: 0.03, hs: 1.6, reload: 1.9, fall: [25, 60], zoom: 1.35, speed: 1, recoil: 0.012,
  },
  shotgun: {
    name: 'Mash Blaster', type: 'Shotgun', desc: 'Devastating up close', kind: 'hit', auto: false,
    dmg: 12, rate: 700, mag: 5, reserve: 25, pellets: 9, spread: 0.085, adsSpread: 0.07,
    moveSpread: 0.01, hs: 1.25, reload: 2.3, fall: [6, 20], zoom: 1.2, speed: 1.03, recoil: 0.05,
  },
  sniper: {
    name: 'Peeler .50', type: 'Sniper rifle', desc: 'One-shot headshots, scope in', kind: 'hit', auto: false,
    dmg: 90, rate: 1300, mag: 4, reserve: 16, pellets: 1, spread: 0.1, adsSpread: 0,
    moveSpread: 0.05, hs: 2.2, reload: 2.6, fall: [80, 200], zoom: 4.5, speed: 0.92, recoil: 0.06,
    scope: true,
  },
  smg: {
    name: 'Fry Sprayer', type: 'SMG', desc: 'Fast and mobile', kind: 'hit', auto: true,
    dmg: 14, rate: 62, mag: 40, reserve: 160, pellets: 1, spread: 0.028, adsSpread: 0.016,
    moveSpread: 0.015, hs: 1.4, reload: 1.6, fall: [12, 40], zoom: 1.25, speed: 1.08, recoil: 0.008,
  },
  dmr: {
    name: 'Russet Ranger', type: 'Marksman rifle', desc: 'Precise semi-auto marksman', kind: 'hit', auto: false,
    dmg: 38, rate: 260, mag: 12, reserve: 60, pellets: 1, spread: 0.03, adsSpread: 0.002,
    moveSpread: 0.03, hs: 1.75, reload: 2.1, fall: [40, 100], zoom: 2.2, speed: 0.97, recoil: 0.03,
  },
  launcher: {
    name: 'Spudzooka', type: 'Rocket launcher', desc: 'Explosive potato rockets', kind: 'proj', auto: false,
    dmg: 110, radius: 4.2, projSpeed: 32, rate: 900, mag: 2, reserve: 8, pellets: 1,
    spread: 0, adsSpread: 0, moveSpread: 0, hs: 1, reload: 2.8, zoom: 1.3, speed: 0.94, recoil: 0.07,
  },
  pistol: {
    name: 'Tot Pistol', type: 'Pistol', desc: 'Sidearm', kind: 'hit', auto: false,
    dmg: 24, rate: 180, mag: 12, reserve: 60, pellets: 1, spread: 0.014, adsSpread: 0.006,
    moveSpread: 0.015, hs: 1.6, reload: 1.4, fall: [15, 45], zoom: 1.25, speed: 1.05, recoil: 0.02,
  },
};

export const PRIMARIES = ['rifle', 'shotgun', 'sniper', 'smg', 'dmr', 'launcher'];

export const GRENADE = { dmg: 120, radius: 5.2, fuse: 2.4, speed: 17, max: 3, start: 2 };
export const MELEE = { dmg: 55, range: 2.4, rate: 550 };

export const MODES = {
  ffa:   { name: 'Free For All', teams: false, scoreLimit: 25,  time: 480, desc: 'Every spud for itself' },
  teams: { name: 'Team Mash',    teams: true,  scoreLimit: 50,  time: 480, desc: 'Mashers vs Fryers' },
  hill:  { name: 'Hot Spot',     teams: true,  scoreLimit: 120, time: 480, desc: 'Hold the hot zone to score' },
};

export const TEAMS = [
  { name: 'Mashers', color: '#3b8cff' },
  { name: 'Fryers',  color: '#ff5a3b' },
];

export const STREAKS = {
  3: { key: 'crispy',   name: 'Crispy Skin', desc: '+50 shield' },
  5: { key: 'hotfries', name: 'Hot Fries',   desc: 'Rapid fire for 15s' },
  8: { key: 'golden',   name: 'Golden Spud', desc: 'Full heal, +100 shield, speed boost' },
};
export const HOTFRIES_TIME = 15;
export const GOLDEN_TIME = 20;

export const COLORS = [
  { name: 'Russet', hex: '#a8743f' },
  { name: 'Yukon Gold', hex: '#dcb65e' },
  { name: 'Red Bliss', hex: '#b5534a' },
  { name: 'Purple Majesty', hex: '#6e4a86' },
  { name: 'Sweet', hex: '#d9823b' },
  { name: 'Fingerling', hex: '#c9a77a' },
];

export const HATS = ['none', 'tophat', 'chef', 'cap', 'crown', 'beanie', 'party', 'cowboy'];

export const PICKUP_RESPAWN = 15; // seconds

export function falloff(w, dist) {
  if (!w.fall) return 1;
  const [a, b] = w.fall;
  if (dist <= a) return 1;
  if (dist >= b) return 0.55;
  return 1 - 0.45 * (dist - a) / (b - a);
}

export function shotDamage(w, dist, head) {
  return w.dmg * falloff(w, dist) * (head ? w.hs : 1);
}
