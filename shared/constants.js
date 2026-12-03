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
// Handling (how each gun feels; the server only checks fire rate, ammo and hits):
//   spread / adsSpread / moveSpread: cone half-angle in radians from the hip, when aimed, and extra at full run speed
//   adsTime: seconds to aim down sights. bloom: extra spread per shot in a burst, capped at bloomMax, recovering bloomRec rad/s
//   kickV / kickH: view recoil per shot (up / sideways). recover: how fast the view settles after you stop firing
//   vmKick: how hard the gun model kicks back
export const WEAPONS = {
  rifle: {
    name: 'Spud Rifle', type: 'Assault rifle', desc: 'Full-auto all-rounder', kind: 'hit', auto: true,
    dmg: 22, rate: 105, mag: 30, reserve: 120, pellets: 1, spread: 0.012, adsSpread: 0.005,
    moveSpread: 0.03, hs: 1.6, reload: 1.9, fall: [25, 60], zoom: 1.35, speed: 1, recoil: 0.012,
    adsTime: 0.17, bloom: 0.0032, bloomMax: 0.02, bloomRec: 0.1, kickV: 0.0105, kickH: 0.0042, recover: 9, vmKick: 0.75,
  },
  shotgun: {
    name: 'Mash Blaster', type: 'Shotgun', desc: 'Devastating up close', kind: 'hit', auto: false,
    dmg: 12, rate: 700, mag: 5, reserve: 25, pellets: 9, spread: 0.085, adsSpread: 0.07,
    moveSpread: 0.01, hs: 1.25, reload: 2.3, fall: [6, 20], zoom: 1.2, speed: 1.03, recoil: 0.05,
    adsTime: 0.2, bloom: 0, bloomMax: 0, bloomRec: 0, kickV: 0.048, kickH: 0.01, recover: 6, vmKick: 1.5,
  },
  sniper: {
    name: 'Peeler .50', type: 'Sniper rifle', desc: 'One-shot headshots, scope in', kind: 'hit', auto: false,
    dmg: 90, rate: 1300, mag: 4, reserve: 16, pellets: 1, spread: 0.1, adsSpread: 0,
    moveSpread: 0.05, hs: 2.2, reload: 2.6, fall: [80, 200], zoom: 4.5, speed: 0.92, recoil: 0.06,
    scope: true,
    adsTime: 0.3, bloom: 0, bloomMax: 0, bloomRec: 0, kickV: 0.06, kickH: 0.009, recover: 4.5, vmKick: 1.6,
  },
  smg: {
    name: 'Fry Sprayer', type: 'SMG', desc: 'Fast and mobile', kind: 'hit', auto: true,
    dmg: 14, rate: 62, mag: 40, reserve: 160, pellets: 1, spread: 0.028, adsSpread: 0.016,
    moveSpread: 0.015, hs: 1.4, reload: 1.6, fall: [12, 40], zoom: 1.25, speed: 1.08, recoil: 0.008,
    adsTime: 0.12, bloom: 0.0028, bloomMax: 0.026, bloomRec: 0.13, kickV: 0.0065, kickH: 0.0052, recover: 11, vmKick: 0.55,
  },
  dmr: {
    name: 'Russet Ranger', type: 'Marksman rifle', desc: 'Precise semi-auto marksman', kind: 'hit', auto: false,
    dmg: 38, rate: 260, mag: 12, reserve: 60, pellets: 1, spread: 0.03, adsSpread: 0.002,
    moveSpread: 0.03, hs: 1.75, reload: 2.1, fall: [40, 100], zoom: 2.2, speed: 0.97, recoil: 0.03,
    adsTime: 0.21, bloom: 0.007, bloomMax: 0.021, bloomRec: 0.07, kickV: 0.024, kickH: 0.0045, recover: 7, vmKick: 1.05,
  },
  launcher: {
    name: 'Spudzooka', type: 'Rocket launcher', desc: 'Explosive potato rockets', kind: 'proj', auto: false,
    dmg: 110, radius: 4.2, projSpeed: 32, rate: 900, mag: 2, reserve: 8, pellets: 1,
    spread: 0, adsSpread: 0, moveSpread: 0, hs: 1, reload: 2.8, zoom: 1.3, speed: 0.94, recoil: 0.07,
    adsTime: 0.26, bloom: 0, bloomMax: 0, bloomRec: 0, kickV: 0.055, kickH: 0.006, recover: 4, vmKick: 1.7,
  },
  pistol: {
    name: 'Tot Pistol', type: 'Pistol', desc: 'Sidearm', kind: 'hit', auto: false,
    dmg: 24, rate: 180, mag: 12, reserve: 60, pellets: 1, spread: 0.014, adsSpread: 0.006,
    moveSpread: 0.015, hs: 1.6, reload: 1.4, fall: [15, 45], zoom: 1.25, speed: 1.05, recoil: 0.02,
    adsTime: 0.12, bloom: 0.0045, bloomMax: 0.016, bloomRec: 0.07, kickV: 0.017, kickH: 0.0045, recover: 9, vmKick: 0.85,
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

// Playable produce. Every character uses the same hitbox, so the choice is purely cosmetic.
// `colors` are the variety swatches offered for that character (the colour index picks one).
const c = (name, hex) => ({ name, hex });
export const CHARACTERS = [
  // vegetables
  { id: 'potato', name: 'Potato', group: 'veg', colors: COLORS },
  { id: 'tomato', name: 'Tomato', group: 'veg', colors: [c('Red', '#e2412f'), c('Golden', '#f2a531'), c('Green', '#8fbf3a')] },
  { id: 'onion', name: 'Onion', group: 'veg', colors: [c('Red', '#9b3b6e'), c('Yellow', '#d9a54a'), c('White', '#efe6d2')] },
  { id: 'carrot', name: 'Carrot', group: 'veg', colors: [c('Orange', '#f07c1c'), c('Purple', '#7a3b8f'), c('Yellow', '#f2c230')] },
  { id: 'cucumber', name: 'Cucumber', group: 'veg', colors: [c('Green', '#3f8a35'), c('Pale', '#86b85a')] },
  { id: 'eggplant', name: 'Eggplant', group: 'veg', colors: [c('Purple', '#5a2d6e'), c('Lilac', '#a77cc2'), c('White', '#ece4f2')] },
  { id: 'okra', name: 'Okra', group: 'veg', colors: [c('Green', '#5f9e45'), c('Red', '#a83a3a')] },
  { id: 'spinach', name: 'Spinach', group: 'veg', colors: [c('Green', '#3a8a35'), c('Baby', '#6fbf4f')] },
  { id: 'cabbage', name: 'Cabbage', group: 'veg', colors: [c('Green', '#8cc46a'), c('Red', '#8a3f8f')] },
  { id: 'cauliflower', name: 'Cauliflower', group: 'veg', colors: [c('White', '#f3ecd9'), c('Orange', '#f2b35a'), c('Purple', '#9b5fb5')] },
  { id: 'broccoli', name: 'Broccoli', group: 'veg', colors: [c('Green', '#3f8a3a'), c('Romanesco', '#9ccf5a')] },
  { id: 'pepper', name: 'Bell Pepper', group: 'veg', colors: [c('Red', '#e0352b'), c('Yellow', '#f6c624'), c('Green', '#3f9a3a'), c('Orange', '#f28a1c')] },
  { id: 'pumpkin', name: 'Pumpkin', group: 'veg', colors: [c('Orange', '#f0861d'), c('White', '#efe8d8'), c('Green', '#5f8f4a')] },
  { id: 'radish', name: 'Radish', group: 'veg', colors: [c('Red', '#d9375a'), c('Purple', '#8a3f8f'), c('White', '#f2f0ea')] },
  // fruits
  { id: 'apple', name: 'Apple', group: 'fruit', colors: [c('Red', '#d8322e'), c('Green', '#8cc63f'), c('Yellow', '#f2d14a')] },
  { id: 'banana', name: 'Banana', group: 'fruit', colors: [c('Yellow', '#f7d64a'), c('Green', '#b5d14a'), c('Red', '#b8433a')] },
  { id: 'mango', name: 'Mango', group: 'fruit', colors: [c('Golden', '#f5b02e'), c('Red', '#e9603a'), c('Green', '#8fbf3a')] },
  { id: 'orange', name: 'Orange', group: 'fruit', colors: [c('Orange', '#f58a1f'), c('Blood', '#d9462f')] },
  { id: 'grapes', name: 'Grapes', group: 'fruit', colors: [c('Purple', '#6a3a8a'), c('Green', '#a8c94a'), c('Red', '#a8344a')] },
  { id: 'watermelon', name: 'Watermelon', group: 'fruit', colors: [c('Green', '#3f8f3a'), c('Dark', '#2a5f2a')] },
  { id: 'pineapple', name: 'Pineapple', group: 'fruit', colors: [c('Golden', '#e0a73a'), c('Green', '#9aa83a')] },
  { id: 'papaya', name: 'Papaya', group: 'fruit', colors: [c('Orange', '#f29a2e'), c('Green', '#7fae3a')] },
  { id: 'guava', name: 'Guava', group: 'fruit', colors: [c('Green', '#a8cf6a'), c('Yellow', '#e4d96a')] },
  { id: 'pomegranate', name: 'Pomegranate', group: 'fruit', colors: [c('Red', '#b8202f'), c('Pink', '#d9586a')] },
  { id: 'strawberry', name: 'Strawberry', group: 'fruit', colors: [c('Red', '#e0283a'), c('White', '#f2e4e0')] },
  { id: 'jackfruit', name: 'Jackfruit', group: 'fruit', colors: [c('Green', '#9ab64a'), c('Yellow', '#d6c14a')] },
  { id: 'lychee', name: 'Lychee', group: 'fruit', colors: [c('Pink', '#e2566a'), c('Red', '#b8303f')] },
  { id: 'coconut', name: 'Coconut', group: 'fruit', colors: [c('Brown', '#7a4a2a'), c('Green', '#6f9a3a')] },
  { id: 'lemon', name: 'Lemon', group: 'fruit', colors: [c('Yellow', '#f7e04a')] },
  { id: 'lime', name: 'Lime', group: 'fruit', colors: [c('Green', '#8cc63f')] },
];
export const CHARACTER_IDS = CHARACTERS.map(ch => ch.id);
export const charDef = id => CHARACTERS.find(ch => ch.id === id) || CHARACTERS[0];
export const charColor = (id, idx) => { const cs = charDef(id).colors; return (cs[idx] || cs[0]).hex; };

export const PICKUP_RESPAWN = 15; // seconds

// Bot difficulty presets, chosen when a room with bots is created.
//  skill: accuracy multiplier range, react: ms before the first shot at a new target,
//  turn: aim turn speed, sight: how far bots notice enemies (m), hs: headshot chance,
//  accMax: best possible hit chance, nade: grenade throws per second when in range,
//  seeHidden: how close a hidden player must be to get spotted (m), strafe: dodge strength.
export const DIFFICULTY = {
  easy:   { name: 'Easy',   desc: 'Chill bots, slow aim',    skill: [0.25, 0.42], react: [800, 1300], turn: 3.5, sight: 42, hs: 0.04, accMax: 0.32, nade: 0,    seeHidden: 2.5, strafe: 0.4, retreat: false },
  normal: { name: 'Normal', desc: 'A fair fight',            skill: [0.45, 0.8],  react: [400, 750],  turn: 7,   sight: 65, hs: 0.1,  accMax: 0.55, nade: 0.04, seeHidden: 4,   strafe: 0.8, retreat: false },
  hard:   { name: 'Hard',   desc: 'Sharp, sneaky, grenades', skill: [0.8, 1.05],  react: [220, 420],  turn: 11,  sight: 80, hs: 0.2,  accMax: 0.7,  nade: 0.1,  seeHidden: 5.5, strafe: 1,   retreat: true },
  expert: { name: 'Expert', desc: 'No mercy',                skill: [1.05, 1.3],  react: [120, 260],  turn: 16,  sight: 95, hs: 0.3,  accMax: 0.82, nade: 0.16, seeHidden: 7,   strafe: 1.2, retreat: true },
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTY);

// Hiding places (bushes, tall grass, steam): a player inside one is hidden from enemies
// until they attack, and for this many seconds afterwards they stay visible.
export const HIDE_REVEAL = 1.5;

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
