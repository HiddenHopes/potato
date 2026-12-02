// Spud Strike client.
import * as THREE from 'three';
import {
  PLAYER, WEAPONS, PRIMARIES, GRENADE, MELEE, MODES, TEAMS, STREAKS, HOTFRIES_TIME, GOLDEN_TIME,
  HATS, RESPAWN_TIME, SEND_RATE, CHARACTERS, CHARACTER_IDS, charDef, charColor,
} from '/shared/constants.js';
import { MAPS } from '/shared/maps.js';
import { moveBody, raycastMap, rayPlayer } from '/shared/physics.js';
import * as M from './models.js';
import * as A from './audio.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nowMs = () => performance.now();

// ---------------------------------------------------------------- persistence
const store = {
  get(k, d) { try { const v = localStorage.getItem('spud.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('spud.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const settings = { sens: store.get('sens', 1), fov: store.get('fov', 80), vol: store.get('vol', 0.6) };
const profile = {
  name: store.get('name', ''), char: store.get('char', 'potato'), color: store.get('color', 0), hat: store.get('hat', 'none'),
  weapon: store.get('weapon', 'rifle'), mode: store.get('mode', 'ffa'),
  map: store.get('map', -1), // -1 = rotate through every map
};
if (!Number.isInteger(profile.map) || profile.map < -1 || profile.map >= MAPS.length) profile.map = -1;
if (!PRIMARIES.includes(profile.weapon)) profile.weapon = 'rifle';
if (!CHARACTER_IDS.includes(profile.char)) profile.char = 'potato';
if (!(profile.color >= 0 && profile.color < charDef(profile.char).colors.length)) profile.color = 0;
const myHex = () => charColor(profile.char, profile.color);
if (!MODES[profile.mode]) profile.mode = 'ffa';
A.setVolume(settings.vol);

// ---------------------------------------------------------------- renderer
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 400);
camera.rotation.order = 'YXZ';
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xdde8ff, 0x6a4a2a, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.4);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 160 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// first-person weapon layer
const vmScene = new THREE.Scene();
const vmCamera = new THREE.PerspectiveCamera(65, 1, 0.01, 10);
vmScene.add(new THREE.HemisphereLight(0xffffff, 0x664422, 1.8));
const vmSun = new THREE.DirectionalLight(0xffffff, 1.8);
vmSun.position.set(1, 2, 1);
vmScene.add(vmSun);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = vmCamera.aspect = w / h;
  camera.updateProjectionMatrix();
  vmCamera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- game state
const G = {
  ws: null, myId: null, room: null, pub: true, mode: 'ffa', inGame: false, state: 'playing',
  mapIndex: 0, map: null, world: null, endsAt: 0, teamScores: [0, 0], hill: null,
  players: new Map(), projMeshes: new Map(), pickupMeshes: [], hillMesh: null,
  locked: false, chatOpen: false, boardOpen: false, ping: 0,
};
const me = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: false, yaw: 0, pitch: 0,
  alive: false, hp: 100, shield: 0, slot: 0, weapon: 'rifle', ammo: [], reloadingUntil: 0, reloadSlot: 0,
  nextFire: 0, switchUntil: 0, nades: 0, ads: false, adsT: 0, deadAt: 0, killer: null, deathPos: null,
  hotfriesUntil: 0, goldenUntil: 0, protected: false, lastSend: 0, nadeCd: 0, meleeCd: 0, autoReload: false,
  meleeAnim: 0, throwAnim: 0, camY: 0, shake: 0, bobT: 0,
};
const input = { keys: {}, mouseDown: false, rightDown: false, triggerPressed: false };

const isTeams = () => MODES[G.mode].teams;
const myInfo = () => G.players.get(G.myId)?.info;
const myTeam = () => myInfo()?.team ?? -1;
const isEnemy = p => !isTeams() || p.info.team !== myTeam();
const pname = id => G.players.get(id)?.info.name ?? '???';
const teamColor = info => (isTeams() && info.team >= 0 ? TEAMS[info.team].color : '#fff4e2');

// ---------------------------------------------------------------- menu UI
// 0..1 ratings shown as bars on the loadout cards
function weaponStats(w) {
  const dmg = w.dmg * w.pellets;
  const rpm = 60000 / w.rate;
  const range = w.kind === 'proj' ? 60 : w.fall[1];
  return [
    ['Damage', clamp(dmg / 110, 0.08, 1)],
    ['Fire rate', clamp(Math.sqrt(rpm / 1000), 0.08, 1)],
    ['Range', clamp(Math.sqrt(range / 200), 0.08, 1)],
    ['Mobility', clamp((w.speed - 0.86) / 0.24, 0.08, 1)],
  ];
}

const icons = { guns: {}, maps: {}, chars: {} }; // data URLs, filled in by makeIcons()

function buildWeaponGrid(el, small, onPick) {
  el.innerHTML = '';
  for (const key of PRIMARIES) {
    const w = WEAPONS[key];
    const b = document.createElement('button');
    b.className = 'weapon' + (profile.weapon === key ? ' sel' : '');
    const stats = small ? '' : `<div class="wstats">${weaponStats(w).map(([n, v]) =>
      `<div class="wstat"><span>${n}</span><i><em style="width:${Math.round(v * 100)}%"></em></i></div>`).join('')}</div>`;
    b.innerHTML = `<div class="wicon" data-gun="${key}">${icons.guns[key] ? `<img src="${icons.guns[key]}" alt="">` : ''}</div>
      <div class="wtext"><b>${w.name}</b><span class="wtype">${w.type}</span>${small ? '' : `<span class="wdesc">${w.desc}</span>`}</div>${stats}`;
    b.onclick = () => {
      profile.weapon = key;
      store.set('weapon', key);
      for (const g of document.querySelectorAll('.weapon-grid')) refreshWeaponGrid(g);
      onPick?.(key);
    };
    b.dataset.key = key;
    el.appendChild(b);
  }
}
function refreshWeaponGrid(el) {
  for (const b of el.children) b.classList.toggle('sel', b.dataset.key === profile.weapon);
}

function initMenu() {
  $('name').value = profile.name;
  $('name').addEventListener('input', () => { profile.name = $('name').value; store.set('name', profile.name); });

  // character tabs (veggies / fruits) and grid
  G.charGroup = charDef(profile.char).group;
  for (const b of document.querySelectorAll('.char-tab')) {
    b.onclick = () => { G.charGroup = b.dataset.group; buildCharGrid(); };
  }
  buildCharGrid();
  buildSwatches();

  const hats = $('hats');
  for (const h of HATS) {
    const b = document.createElement('button');
    b.className = 'chip' + (h === profile.hat ? ' sel' : '');
    b.textContent = h === 'tophat' ? 'top hat' : h;
    b.onclick = () => {
      profile.hat = h; store.set('hat', h);
      [...hats.children].forEach(x => x.classList.toggle('sel', x === b));
      rebuildPreview();
    };
    hats.appendChild(b);
  }

  buildWeaponGrid($('weapons'), false);
  buildWeaponGrid($('pauseWeapons'), true, k => send({ t: 'loadout', w: k }));
  buildWeaponGrid($('deathWeapons'), true);

  const modes = $('modes');
  for (const [k, m] of Object.entries(MODES)) {
    const b = document.createElement('button');
    b.className = 'chip' + (k === profile.mode ? ' sel' : '');
    b.innerHTML = `${m.name}<small>${m.desc}</small>`;
    b.onclick = () => {
      profile.mode = k; store.set('mode', k);
      [...modes.children].forEach(x => x.classList.toggle('sel', x === b));
    };
    modes.appendChild(b);
  }

  buildMapGrid();
  $('btnHelp').onclick = () => { $('help').hidden = false; };
  $('btnHelpClose').onclick = () => { $('help').hidden = true; };
  $('help').addEventListener('click', e => { if (e.target === $('help')) $('help').hidden = true; });
  for (const b of document.querySelectorAll('.leave-game')) b.onclick = e => { e.stopPropagation(); leaveGame(); };

  // PLAY = quick match, or join the invited room when opened from a share link
  $('btnPlay').onclick = () => G.invite
    ? joinGame({ room: G.invite, create: true, bots: $('chkBots').checked })
    : joinGame({});
  $('btnNoInvite').onclick = () => setInvite(null);
  $('roomPrefix').textContent = location.host + '/';
  const roomInput = $('roomName');
  roomInput.addEventListener('input', () => {
    // keep it URL friendly as they type: spaces become dashes, other symbols are dropped
    const v = roomInput.value.replace(/\s+/g, '-').replace(/[^A-Za-z0-9_-]/g, '');
    if (v !== roomInput.value) roomInput.value = v;
    $('menuMsg').textContent = '';
  });
  const roomFromInput = () => {
    const v = roomInput.value.trim();
    if (v && !ROOM_NAME.test(v)) { $('menuMsg').textContent = 'Room names need 2–24 letters, numbers, - or _'; return undefined; }
    return v;
  };
  $('btnCreate').onclick = () => {
    const room = roomFromInput();
    if (room === undefined) return;
    joinGame({ ...(room ? { room } : {}), create: true, bots: $('chkBots').checked });
  };
  $('btnJoin').onclick = () => {
    const room = roomFromInput();
    if (room === undefined) return;
    if (!room) { $('menuMsg').textContent = 'Type the room name to join'; roomInput.focus(); return; }
    joinGame({ room });
  };
  roomInput.addEventListener('keydown', e => { if (e.key === 'Enter') $('btnJoin').click(); });

  for (const b of document.querySelectorAll('.copy-link')) b.onclick = e => { e.stopPropagation(); copyInvite(b); };
  for (const el of document.querySelectorAll('.invite-box')) el.addEventListener('click', e => e.stopPropagation());
  setInvite(roomFromPath());

  // settings
  const bindSlider = (id, key, fmt, apply) => {
    const el = $(id), out = $(id + 'Out');
    el.value = settings[key];
    out.textContent = fmt(settings[key]);
    el.addEventListener('input', () => {
      settings[key] = Number(el.value);
      out.textContent = fmt(settings[key]);
      store.set(key, settings[key]);
      apply?.(settings[key]);
    });
  };
  bindSlider('sens', 'sens', v => v.toFixed(2));
  bindSlider('fov', 'fov', v => String(v));
  bindSlider('vol', 'vol', v => Math.round(v * 100) + '%', v => A.setVolume(v));

  $('btnResume').onclick = () => { if (me.alive && G.state === 'playing') lock(); else closePause(); };
  $('btnLeave').onclick = () => leaveGame();
  $('clickToPlay').onclick = lock;
  $('btnRespawn').onclick = requestRespawn;
}

// ---------------------------------------------------------------- character picker
function buildCharGrid() {
  for (const b of document.querySelectorAll('.char-tab')) b.classList.toggle('sel', b.dataset.group === G.charGroup);
  const el = $('chars');
  el.innerHTML = '';
  for (const ch of CHARACTERS.filter(c => c.group === G.charGroup)) {
    const b = document.createElement('button');
    b.className = 'charcard' + (ch.id === profile.char ? ' sel' : '');
    b.dataset.char = ch.id;
    b.title = ch.name;
    b.innerHTML = `<span class="charimg">${icons.chars[ch.id] ? `<img src="${icons.chars[ch.id]}" alt="">` : ''}</span><small>${esc(ch.name)}</small>`;
    b.onclick = () => {
      profile.char = ch.id; store.set('char', ch.id);
      profile.color = 0; store.set('color', 0);
      for (const c of el.children) c.classList.toggle('sel', c.dataset.char === ch.id);
      buildSwatches();
      rebuildPreview();
    };
    el.appendChild(b);
  }
  $('charName').textContent = charDef(profile.char).name;
}

function buildSwatches() {
  const el = $('colors');
  el.innerHTML = '';
  const list = charDef(profile.char).colors;
  list.forEach((c, i) => {
    const s = document.createElement('button');
    s.className = 'swatch' + (i === profile.color ? ' sel' : '');
    s.style.background = `radial-gradient(circle at 35% 30%, ${c.hex}, ${c.hex} 40%, #00000055)`;
    s.title = c.name;
    s.setAttribute('aria-label', c.name);
    s.onclick = () => {
      profile.color = i; store.set('color', i);
      [...el.children].forEach((x, j) => x.classList.toggle('sel', j === i));
      rebuildPreview();
    };
    el.appendChild(s);
  });
  $('varietyRow').hidden = list.length < 2;
  $('charName').textContent = charDef(profile.char).name;
}

// ---------------------------------------------------------------- map picker
function buildMapGrid() {
  const el = $('maps');
  el.innerHTML = '';
  const options = [{ i: -1, name: 'All maps', desc: 'A new map every round' }, ...MAPS.map((m, i) => ({ i, name: m.name, desc: m.desc }))];
  for (const o of options) {
    const b = document.createElement('button');
    b.className = 'mapcard' + (profile.map === o.i ? ' sel' : '');
    b.dataset.map = o.i;
    const thumb = o.i < 0
      ? '<div class="mapthumb rotate"><span>🔁</span></div>'
      : `<div class="mapthumb">${icons.maps[o.i] ? `<img src="${icons.maps[o.i]}" alt="">` : ''}</div>`;
    b.innerHTML = `${thumb}<b>${esc(o.name)}</b><small>${esc(o.desc)}</small>`;
    b.onclick = () => {
      profile.map = o.i; store.set('map', o.i);
      for (const c of el.children) c.classList.toggle('sel', Number(c.dataset.map) === o.i);
      if (o.i >= 0) showMenuMap(o.i);
    };
    el.appendChild(b);
  }
}

// ---------------------------------------------------------------- icons
// Renders each gun and map once into small images used by the menu and HUD.
function makeIcons() {
  let r;
  try {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch { return; }
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.2;
  const lightUp = s => {
    s.add(new THREE.HemisphereLight(0xffffff, 0x886644, 2));
    const d = new THREE.DirectionalLight(0xffffff, 2.2);
    d.position.set(2, 4, 3);
    s.add(d);
  };

  // guns: side view, framed by their bounding box
  r.setSize(240, 110, false);
  for (const key of [...PRIMARIES, 'pistol']) {
    const s = new THREE.Scene();
    lightUp(s);
    const gun = M.buildGun(key);
    gun.rotation.y = -Math.PI / 2; // muzzle to the right
    s.add(gun);
    const box = new THREE.Box3().setFromObject(gun);
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    const half = Math.max(sz.x / 2 / (240 / 110), sz.y / 2) * 1.12;
    const cam = new THREE.OrthographicCamera(-half * 240 / 110, half * 240 / 110, half, -half, 0.01, 10);
    cam.position.set(c.x, c.y + 0.02, c.z + 2);
    cam.lookAt(c.x, c.y, c.z);
    r.setClearColor(0x000000, 0);
    r.render(s, cam);
    icons.guns[key] = r.domElement.toDataURL('image/png');
    disposeTree(s);
  }

  // characters: three-quarter front view
  r.setSize(120, 120, false);
  for (const ch of CHARACTERS) {
    const s = new THREE.Scene();
    lightUp(s);
    const c = M.buildCharacter({ char: ch.id, color: 0, variant: 3 });
    c.rotation.y = Math.PI + 0.45;
    s.add(c);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    cam.position.set(0, 1.25, 3.9);
    cam.lookAt(0, 0.8, 0);
    r.setClearColor(0x000000, 0);
    r.render(s, cam);
    icons.chars[ch.id] = r.domElement.toDataURL('image/png');
  }

  // maps: aerial view
  r.setSize(320, 180, false);
  MAPS.forEach((m, i) => {
    const s = new THREE.Scene();
    lightUp(s);
    s.background = new THREE.Color(m.sky);
    s.add(M.buildMapMeshes(m));
    const cam = new THREE.PerspectiveCamera(45, 320 / 180, 0.5, 400);
    const d = m.size * 1.35;
    cam.position.set(d * 0.75, d * 0.95, d * 0.75);
    cam.lookAt(0, -2, 0);
    r.render(s, cam);
    icons.maps[i] = r.domElement.toDataURL('image/jpeg', 0.85);
    disposeTree(s);
  });
  r.dispose();
  r.forceContextLoss();

  // drop the images into anything already on screen
  for (const el of document.querySelectorAll('.wicon[data-gun]')) {
    if (!el.firstChild && icons.guns[el.dataset.gun]) el.innerHTML = `<img src="${icons.guns[el.dataset.gun]}" alt="">`;
  }
  buildMapGrid();
  buildCharGrid();
  updateWeaponIcon(true);
}

// ---------------------------------------------------------------- menu backdrop
// While the menu is open, the selected map slowly turns behind it.
function showMenuMap(i) {
  if (G.inGame) return;
  if (G.map !== MAPS[i]) loadMap(i);
}
function renderMenuBackdrop(t, dt) {
  if (!G.map) showMenuMap(profile.map >= 0 ? profile.map : 0);
  const a = t / 26000, d = G.map.size * 1.05;
  camera.position.set(Math.cos(a) * d, 16 + Math.sin(t / 9000) * 3, Math.sin(a) * d);
  camera.fov = 60;
  camera.updateProjectionMatrix();
  camera.lookAt(0, 1, 0);
  sun.position.set(30, 50, 20);
  sun.target.position.set(0, 0, 0);
  animateWorld(dt);
  renderer.clear();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- room links
const ROOM_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{1,23}$/;
const RESERVED_ROOMS = new Set(['css', 'js', 'vendor', 'shared', 'index', 'favicon', 'api', 'health']);
const roomLink = name => `${location.origin}/${encodeURIComponent(name)}`;

function roomFromPath() {
  const seg = decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, ''));
  return ROOM_NAME.test(seg) && !RESERVED_ROOMS.has(seg.toLowerCase()) ? seg : null;
}

// Show or clear the "you've been invited" state on the menu
function setInvite(name) {
  G.invite = name;
  $('invite').hidden = !name;
  $('inviteName').textContent = name || '';
  $('btnPlay').textContent = name ? 'JOIN ROOM' : 'PLAY';
  $('modeNote').hidden = !name;
  $('invitePlayers').innerHTML = '';
  if (name) { $('roomName').value = name; loadInviteInfo(name); }
  else if (location.pathname !== '/') history.replaceState(null, '', '/' + location.search);
}

// Show who is already in the invited room (and its mode and map) before joining
async function loadInviteInfo(name) {
  const el = $('invitePlayers');
  el.innerHTML = '<span class="muted">Checking the room…</span>';
  let info;
  try {
    const r = await fetch(`${serverHttp}/api/room/${encodeURIComponent(name)}`, { cache: 'no-store' });
    info = await r.json();
  } catch { el.innerHTML = ''; return; }
  if (G.invite !== name) return;
  if (!info.exists) { el.innerHTML = '<span class="muted">Nobody here yet. You\'ll open the room with your selected mode and map.</span>'; return; }
  const humans = info.players.filter(p => !p.bot);
  const chips = info.players.map(p => `<span class="pchip${p.bot ? ' bot' : ''}">${esc(p.name)}${p.bot ? ' <small>bot</small>' : ''}</span>`).join('');
  el.innerHTML = `<div class="invite-meta">${esc(MODES[info.mode]?.name ?? info.mode)} · ${esc(info.map)}${info.rotate ? ' (rotating)' : ''} · ${humans.length}/${info.max} players</div>
    <div class="pchips">${chips || '<span class="muted">Empty right now</span>'}</div>`;
}

function fillInvite() {
  const link = roomLink(G.room);
  for (const el of document.querySelectorAll('.invite-link')) el.value = link;
  for (const el of document.querySelectorAll('.invite-room')) el.textContent = G.room;
}

async function copyInvite(btn) {
  const link = roomLink(G.room);
  let ok = false;
  try { await navigator.clipboard.writeText(link); ok = true; } catch {
    // clipboard API needs https or localhost; fall back to selecting the text
    const input = btn.parentElement.querySelector('input');
    input.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
  }
  btn.textContent = ok ? 'Copied!' : 'Select & copy';
  setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  if (ok) toast('Invite link copied');
}

let toastTimer = 0;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

function updateRoomLabel() {
  $('roomcode').innerHTML = `<b>${G.pub ? 'Public' : 'Private'} room ${esc(G.room)}</b> · ${MODES[G.mode].name} · ${esc(G.map.name)}${G.rotate ? '' : ' only'} <span class="hint-key">Esc: menu &amp; invite</span>`;
}

// menu potato preview
const pv ={ renderer: null, scene: null, camera: null, potato: null };
function initPreview() {
  const c = $('preview');
  pv.renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
  pv.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  pv.scene = new THREE.Scene();
  pv.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  pv.camera.position.set(0, 1.1, 4);
  pv.camera.lookAt(0, 0.85, 0);
  pv.scene.add(new THREE.HemisphereLight(0xfff0dd, 0x553311, 1.6));
  const d = new THREE.DirectionalLight(0xffffff, 2);
  d.position.set(2, 3, 3);
  pv.scene.add(d);
  rebuildPreview();
}
function rebuildPreview() {
  if (!pv.scene) return;
  if (pv.potato) pv.scene.remove(pv.potato);
  pv.potato = M.buildCharacter({ char: profile.char, color: profile.color, hat: profile.hat, variant: 3 });
  M.setPotatoGun(pv.potato, profile.weapon);
  pv.scene.add(pv.potato);
}
function renderPreview(t) {
  if (!pv.renderer || $('menu').hidden) return;
  const c = pv.renderer.domElement;
  const w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.floor(w * pv.renderer.getPixelRatio())) { pv.renderer.setSize(w, h, false); pv.camera.aspect = w / h; pv.camera.updateProjectionMatrix(); }
  if (pv.potato) {
    M.setPotatoGun(pv.potato, profile.weapon);
    pv.potato.rotation.y = Math.PI + Math.sin(t / 1200) * 0.7;
    pv.potato.position.y = Math.abs(Math.sin(t / 400)) * 0.08;
  }
  pv.renderer.render(pv.scene, pv.camera);
}

// ---------------------------------------------------------------- networking
// Game server address: same site by default, or a separate host (e.g. Render) set in /config.js
const SERVER = (window.SPUD_CONFIG?.server || '').replace(/\/+$/, '');
const serverHttp = SERVER || location.origin;
const serverWs = serverHttp.replace(/^http/, 'ws');

// A sleeping free-tier server needs an HTTP request to wake up before WebSockets will connect
async function wakeServer() {
  if (!SERVER) return;
  const started = Date.now();
  for (let i = 0; Date.now() - started < 90000; i++) {
    try {
      const r = await fetch(serverHttp + '/health', { cache: 'no-store' });
      if (r.ok) return;
    } catch { /* still waking */ }
    if (i === 0) $('menuMsg').textContent = 'Waking up the game server, this can take up to a minute…';
    await new Promise(r => setTimeout(r, 3000));
  }
  throw new Error('The game server is not responding. Try again in a minute.');
}

function connect() {
  return new Promise((resolve, reject) => {
    if (G.ws && G.ws.readyState === 1) { resolve(); return; }
    const ws = new WebSocket(serverWs);
    G.ws = ws;
    ws.onopen = () => resolve();
    ws.onerror = () => reject(new Error('Could not connect to the game server'));
    ws.onclose = () => {
      if (G.ws === ws) G.ws = null;
      if (G.inGame) leaveGame('Disconnected from server');
    };
    ws.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      try { handle(m); } catch (err) { console.error(err); }
    };
  });
}
function send(m) { if (G.ws && G.ws.readyState === 1) G.ws.send(JSON.stringify(m)); }

async function joinGame(opts) {
  A.initAudio();
  $('menuMsg').textContent = 'Connecting…';
  try { await wakeServer(); await connect(); } catch (e) { $('menuMsg').textContent = e.message; return; }
  $('menuMsg').textContent = '';
  send({ t: 'join', name: profile.name, char: profile.char, color: profile.color, hat: profile.hat, weapon: profile.weapon, mode: profile.mode, map: profile.map, ...opts });
}

function handle(m) {
  switch (m.t) {
    case 'welcome': onWelcome(m); break;
    case 'err': $('menuMsg').textContent = m.m; break;
    case 'pj': addPlayer(m.p); sysChat(`${m.p.name} joined the patch`); break;
    case 'pl': { const p = G.players.get(m.id); if (p) sysChat(`${p.info.name} left`); removePlayer(m.id); break; }
    case 's': onSnap(m); break;
    case 'spawn': onSpawn(m); break;
    case 'hurt': onHurt(m); break;
    case 'hitc': showHitmarker(m.hd, m.k); A.playHit(m.hd); break;
    case 'kill': onKill(m); break;
    case 'perk': onPerk(m); break;
    case 'boom': onBoom(m); break;
    case 'fx': onFx(m); break;
    case 'pick':
      if (G.pickupMeshes[m.i]) G.pickupMeshes[m.i].visible = false;
      if (m.id === G.myId) { A.playPickup(); centerMsg(m.kind === 'nade' ? '+1 Hot Potato' : 'Ammo refilled'); }
      break;
    case 'inv': me.nades = m.nades; break;
    case 'tp':
      // server rejected our movement: snap back
      [me.x, me.y, me.z] = m.p;
      me.vx = me.vy = me.vz = 0;
      break;
    case 'ammo': refillAmmo(); break;
    case 'chat': chatLine(m.id, m.m); break;
    case 'board':
      for (const [id, k, d, sc, ping] of m.b) {
        const p = G.players.get(id);
        if (p) Object.assign(p.info, { kills: k, deaths: d, score: sc, ping });
        if (id === G.myId) G.ping = ping;
      }
      if (G.boardOpen) renderBoard();
      break;
    case 'end': onEnd(m); break;
    case 'round': onRound(m); break;
    case 'hillmove': sysChat('The Hot Spot has moved!'); break;
    case 'ping': send({ t: 'pong', s: m.s }); break;
  }
}

function onWelcome(m) {
  G.myId = m.id;
  G.room = m.code;
  G.pub = m.pub;
  G.rotate = m.rotate !== false;
  G.mode = m.mode;
  G.state = m.state;
  G.endsAt = nowMs() + m.ends;
  clearPlayers();
  loadMap(m.map);
  for (const p of m.players) addPlayer(p);
  G.inGame = true;
  $('menu').hidden = true;
  $('hud').hidden = false;
  updateRoomLabel();
  fillInvite();
  // the address bar becomes the share link
  history.replaceState(null, '', '/' + encodeURIComponent(G.room) + location.search);
  G.invite = null;
  $('chatlog').innerHTML = '';
  sysChat(`Welcome to ${G.map.name}! Invite friends: ${roomLink(G.room)}`);
  me.alive = false;
  if (G.state !== 'playing') sysChat('Round ending, you will spawn next round');
}

function leaveGame(msg) {
  send({ t: 'leave' });
  G.inGame = false;
  me.alive = false;
  clearPlayers();
  for (const pm of G.projMeshes.values()) scene.remove(pm);
  G.projMeshes.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  for (const id of ['hud', 'pause', 'death', 'endscreen', 'clickToPlay']) $(id).hidden = true;
  $('menu').hidden = false;
  $('menuMsg').textContent = msg || '';
  // keep the room name handy so they can rejoin with one click
  if (G.room && !G.pub) $('roomName').value = G.room;
  // back to the slowly turning menu view of the selected map
  G.mode = 'ffa';
  $('roster').innerHTML = ''; $('roster').dataset.v = '';
  loadMap(profile.map >= 0 ? profile.map : G.mapIndex);
  setInvite(null);
}

// ---------------------------------------------------------------- world
const pickupGroup = new THREE.Group();
scene.add(pickupGroup);

function disposeTree(o) {
  const mats = new Set();
  o.traverse(c => {
    if (!c.isMesh) return;
    c.geometry?.dispose();
    if (c.material && !c.material.userData.keep) mats.add(c.material);
  });
  for (const m of mats) m.dispose(); // shared map textures are flagged "keep"
}

const SUN_DIR = new THREE.Vector3(30, 50, 20).normalize();
function loadMap(idx) {
  if (G.world) { scene.remove(G.world); disposeTree(G.world); }
  G.mapIndex = idx;
  G.map = MAPS[idx];
  G.world = new THREE.Group();
  G.world.add(M.buildMapMeshes(G.map), M.buildScenery(G.map), M.buildSky(G.map.sky, G.map.fog, SUN_DIR));
  G.clouds = M.buildClouds();
  G.world.add(G.clouds);
  scene.add(G.world);
  scene.background = new THREE.Color(G.map.fog);
  scene.fog = new THREE.Fog(G.map.fog, 60, 300);
  sun.color.set(G.map.sun);
  hemi.color.set(G.map.sky);
  hemi.groundColor.set(G.map.theme === 'snow' ? 0x9fb4c8 : G.map.theme === 'canyon' ? 0x9a6a44 : 0x6a5a3a);

  pickupGroup.clear();
  G.pickupMeshes = G.map.pickups.map(pk => {
    const mesh = pk.kind === 'ammo' ? M.buildAmmoBox() : M.buildMiniPotato(0, true);
    mesh.position.set(pk.x, pk.y + 0.55, pk.z);
    mesh.userData.baseY = pk.y + 0.55;
    pickupGroup.add(mesh);
    return mesh;
  });

  if (G.hillMesh) scene.remove(G.hillMesh);
  G.hillMesh = null;
  if (G.mode === 'hill') {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xf5b335, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 3, 40, 1, true), mat);
    cyl.position.y = 1.5;
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf5b335, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.7, 4, 48), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    grp.add(cyl, ring);
    grp.userData = { mat, ringMat };
    scene.add(grp);
    G.hillMesh = grp;
  }
  for (const pm of G.projMeshes.values()) scene.remove(pm);
  G.projMeshes.clear();
}

// ---------------------------------------------------------------- players
function makeNameTag(info) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Nunito, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.strokeText(info.name, 128, 44);
  g.fillStyle = teamColor(info);
  g.fillText(info.name, 128, 44);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const friendly = isTeams() && info.team === myTeam();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: !friendly, transparent: true }));
  s.scale.set(1.6, 0.4, 1);
  s.renderOrder = 5;
  return s;
}

function addPlayer(info) {
  const existing = G.players.get(info.id);
  if (existing) { Object.assign(existing.info, info); return; }
  const p = { info, buf: [], alive: false, hp: 100, wslot: 0, mesh: null, tag: null, pos: null, prot: false, gold: false };
  G.players.set(info.id, p);
  if (info.id !== G.myId) {
    p.mesh = M.buildCharacter({ char: info.char, color: info.color, hat: info.hat, team: isTeams() ? info.team : -1, variant: info.id });
    M.setPotatoGun(p.mesh, info.weapon);
    p.mesh.visible = false;
    scene.add(p.mesh);
  }
}

// name tags need my team, so build them lazily once it's known
function ensureTag(p) {
  if (p.tag || !p.mesh || myTeam() === undefined) return;
  p.tag = makeNameTag(p.info);
  scene.add(p.tag);
}

function removePlayer(id) {
  const p = G.players.get(id);
  if (!p) return;
  if (p.mesh) scene.remove(p.mesh);
  if (p.tag) { scene.remove(p.tag); p.tag.material.map.dispose(); p.tag.material.dispose(); }
  G.players.delete(id);
}

function clearPlayers() {
  for (const id of [...G.players.keys()]) removePlayer(id);
}

function onSnap(m) {
  const t = nowMs();
  for (const a of m.pl) {
    const [id, x, y, z, ya, pi, hp, alive, ws, sh, prot, gold] = a;
    if (id === G.myId) {
      me.hp = hp; me.shield = sh; me.protected = !!prot;
      continue;
    }
    const p = G.players.get(id);
    if (!p) continue;
    p.buf.push({ t, x, y, z, ya, pi });
    if (p.buf.length > 40) p.buf.shift();
    if (!p.pos) p.pos = { x, y, z, ya, pi };
    p.alive = !!alive; p.hp = hp; p.wslot = ws; p.prot = !!prot; p.gold = !!gold;
  }
  const seen = new Set();
  for (const [id, type, x, y, z] of m.pr) {
    seen.add(id);
    let pm = G.projMeshes.get(id);
    if (!pm) {
      pm = M.buildMiniPotato(0, type === 0);
      if (type === 1) pm.scale.set(0.18, 0.18, 0.4);
      pm.position.set(x, y, z);
      pm.userData = { type, target: new THREE.Vector3(x, y, z), last: new THREE.Vector3(x, y, z) };
      scene.add(pm);
      G.projMeshes.set(id, pm);
    }
    pm.userData.last.copy(pm.userData.target);
    pm.userData.target.set(x, y, z);
  }
  for (const [id, pm] of G.projMeshes) if (!seen.has(id)) { scene.remove(pm); G.projMeshes.delete(id); }
  m.pk.forEach((a, i) => { if (G.pickupMeshes[i]) G.pickupMeshes[i].visible = !!a; });
  G.teamScores = m.ts;
  G.endsAt = t + m.tl * 1000;
  G.hill = m.hill || null;
}

function interpolatePlayers() {
  const rt = nowMs() - 110;
  for (const p of G.players.values()) {
    if (!p.mesh) continue;
    const b = p.buf;
    if (b.length) {
      let s = b[b.length - 1];
      if (rt <= b[0].t) s = b[0];
      else {
        for (let i = b.length - 2; i >= 0; i--) {
          if (b[i].t <= rt) {
            const a = b[i], c = b[i + 1];
            const f = clamp((rt - a.t) / Math.max(1, c.t - a.t), 0, 1);
            let dy = c.ya - a.ya;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            s = { x: a.x + (c.x - a.x) * f, y: a.y + (c.y - a.y) * f, z: a.z + (c.z - a.z) * f, ya: a.ya + dy * f, pi: a.pi + (c.pi - a.pi) * f };
            break;
          }
        }
      }
      const prev = p.pos;
      p.pos = { ...s };
      const moving = prev ? Math.hypot(s.x - prev.x, s.z - prev.z) > 0.005 : false;
      p.mesh.position.set(s.x, s.y, s.z);
      p.mesh.rotation.y = s.ya;
      p.mesh.userData.gunPivot.rotation.x = s.pi;
      const body = p.mesh.userData.body;
      const wob = moving ? Math.sin(nowMs() / 70 + p.info.id) * 0.04 : 0;
      body.scale.set(1 - wob * 0.5, 1 + wob * 0.8, 1 - wob * 0.5);
    }
    const blink = p.prot && Math.floor(nowMs() / 120) % 2 === 0;
    p.mesh.visible = p.alive && !!p.pos && !blink;
    M.setPotatoGun(p.mesh, p.wslot === 1 ? 'pistol' : p.info.weapon);
    ensureTag(p);
    if (p.tag) {
      p.tag.visible = p.alive && !!p.pos;
      if (p.pos) p.tag.position.set(p.pos.x, p.pos.y + 2.05, p.pos.z);
    }
  }
}

// ---------------------------------------------------------------- local player
function curKey() { return me.slot === 1 ? 'pistol' : me.weapon; }
function W() { return WEAPONS[curKey()]; }

function resetAmmo() {
  const w = WEAPONS[me.weapon], p = WEAPONS.pistol;
  me.ammo = [{ mag: w.mag, reserve: w.reserve }, { mag: p.mag, reserve: p.reserve }];
}

function refillAmmo() {
  const w = WEAPONS[me.weapon], p = WEAPONS.pistol;
  me.ammo[0].reserve = Math.min(w.reserve, me.ammo[0].reserve + w.mag * 2);
  me.ammo[1].reserve = Math.min(p.reserve, me.ammo[1].reserve + p.mag * 2);
}

function onSpawn(m) {
  if (m.id !== G.myId) {
    const p = G.players.get(m.id);
    if (p) {
      p.info.weapon = m.w;
      p.buf = [];
      p.pos = { x: m.p[0], y: m.p[1], z: m.p[2], ya: m.yaw, pi: 0 };
      p.alive = true;
    }
    return;
  }
  [me.x, me.y, me.z] = m.p;
  me.vx = me.vy = me.vz = 0;
  me.yaw = m.yaw; me.pitch = 0;
  me.alive = true;
  me.hp = PLAYER.maxHp; me.shield = 0;
  me.weapon = m.w; me.slot = 0;
  me.reloadingUntil = 0; me.nextFire = 0; me.switchUntil = 0;
  me.hotfriesUntil = 0; me.goldenUntil = 0; me.protected = true;
  me.camY = me.y;
  resetAmmo();
  setViewmodel();
  $('death').hidden = true;
  $('endscreen').hidden = true;
  const info = myInfo();
  if (info) info.weapon = m.w;
  if (!G.locked) $('clickToPlay').hidden = false;
}

function requestRespawn() {
  if (me.alive || $('btnRespawn').disabled) return;
  send({ t: 'respawn', w: profile.weapon });
  lock();
}

function die(m) {
  me.alive = false;
  me.deadAt = nowMs();
  me.killer = m.k !== G.myId ? m.k : null;
  me.deathPos = [me.x, me.y, me.z];
  me.ads = false;
  mashBurst(me.x, me.y + 0.7, me.z, myHex());
  A.playSquish(0);
  const killerName = me.killer ? pname(me.killer) : null;
  $('deathTitle').textContent = ['You got mashed!', 'Fried!', 'Baked!', 'Hashed!', 'Peeled!'][Math.floor(Math.random() * 5)];
  $('deathBy').innerHTML = killerName
    ? `Mashed by <b>${esc(killerName)}</b> with the ${esc(weaponLabel(m.w))}${m.hd ? ' (headshot)' : ''}`
    : 'You mashed yourself. Oops.';
  refreshWeaponGrid($('deathWeapons'));
  $('death').hidden = false;
  $('pause').hidden = true;
  $('clickToPlay').hidden = true;
  $('btnRespawn').disabled = true;
  if (document.pointerLockElement) document.exitPointerLock();
}

function weaponLabel(w) {
  if (w === 'nade') return 'Hot Potato';
  if (w === 'melee') return 'Peeler';
  if (w === 'fall') return 'gravity';
  return WEAPONS[w]?.name ?? w;
}

function onHurt(m) {
  const before = me.hp + me.shield;
  me.hp = m.hp; me.shield = m.sh;
  if (m.hp + m.sh < before) {
    A.playHurt();
    flashVignette(clamp((before - m.hp - m.sh) / 60, 0.3, 1));
    if (m.src) showDamageDir(m.src);
  }
}

function onKill(m) {
  const killer = G.players.get(m.k), victim = G.players.get(m.v);
  if (killer && m.ks) [killer.info.kills, killer.info.deaths, killer.info.score] = m.ks;
  if (victim && m.vs) [victim.info.kills, victim.info.deaths, victim.info.score] = m.vs;
  addKillfeed(m);
  if (m.v === G.myId) die(m);
  else if (victim && victim.pos) {
    victim.alive = false;
    mashBurst(victim.pos.x, victim.pos.y + 0.7, victim.pos.z, charColor(victim.info.char, victim.info.color));
    A.playSquish(Math.hypot(victim.pos.x - me.x, victim.pos.z - me.z));
  }
  if (m.k === G.myId && m.v !== G.myId) {
    A.playKill();
    centerMsg(`You mashed ${pname(m.v)}${m.hd ? ' · HEADSHOT' : ''}`);
    if (m.st) {
      const s = Object.values(STREAKS).find(x => x.key === m.st);
      if (s) showStreak(s.name, s.desc);
    }
  } else if (m.st && killer) {
    const s = Object.values(STREAKS).find(x => x.key === m.st);
    if (s) sysChat(`${killer.info.name} earned ${s.name}!`);
  }
}

function onPerk(m) {
  me.hp = m.hp; me.shield = m.sh;
  if (m.key === 'hotfries') me.hotfriesUntil = nowMs() + HOTFRIES_TIME * 1000;
  if (m.key === 'golden') me.goldenUntil = nowMs() + GOLDEN_TIME * 1000;
  A.playStreak();
}

function onEnd(m) {
  G.state = 'ended';
  me.ads = false;
  const card = $('endcard');
  const rows = m.list.map((p, i) =>
    `<tr><td>${i + 1}</td><td style="color:${teamColor(p)}">${esc(p.name)}${p.bot ? ' <small>(bot)</small>' : ''}</td><td class="n">${p.kills}</td><td class="n">${p.deaths}</td><td class="n">${p.score}</td></tr>`).join('');
  const teams = isTeams()
    ? `<p style="font-size:22px"><span style="color:${TEAMS[0].color}">${TEAMS[0].name} ${m.scores[0]}</span> &nbsp;·&nbsp; <span style="color:${TEAMS[1].color}">${TEAMS[1].name} ${m.scores[1]}</span></p>` : '';
  card.innerHTML = `<h2>${esc(m.winner)}</h2>${teams}
    <table><tr><th>#</th><th>Spud</th><th class="n">Kills</th><th class="n">Deaths</th><th class="n">Score</th></tr>${rows}</table>
    <p>Next map: <b>${esc(m.next)}</b> in <span id="endCount">${m.in}</span>s</p>`;
  const until = nowMs() + m.in * 1000;
  const iv = setInterval(() => {
    const el = $('endCount');
    if (!el || G.state !== 'ended') { clearInterval(iv); return; }
    el.textContent = Math.max(0, Math.ceil((until - nowMs()) / 1000));
  }, 250);
  $('endscreen').hidden = false;
  $('death').hidden = true;
  $('pause').hidden = true;
  $('clickToPlay').hidden = true;
  if (document.pointerLockElement) document.exitPointerLock();
}

function onRound(m) {
  G.state = 'playing';
  G.endsAt = nowMs() + m.ends;
  loadMap(m.map);
  for (const info of m.players) addPlayer(info);
  for (const p of G.players.values()) { p.info.kills = p.info.deaths = p.info.score = 0; p.buf = []; p.pos = null; }
  $('endscreen').hidden = true;
  updateRoomLabel();
  sysChat(`New round on ${G.map.name}!`);
}

// ---------------------------------------------------------------- input
function lock() {
  A.initAudio();
  if (!G.inGame) return;
  try {
    const r = canvas.requestPointerLock();
    if (r && r.catch) r.catch(() => {});
  } catch { /* ignore */ }
}

let unlockedAt = 0;
function openPause() {
  refreshWeaponGrid($('pauseWeapons'));
  renderPauseRoster();
  $('pause').hidden = false;
  $('clickToPlay').hidden = true;
}
function closePause() {
  $('pause').hidden = true;
  if (me.alive && G.state === 'playing' && !G.locked) $('clickToPlay').hidden = false;
}

document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === canvas;
  if (G.locked) {
    $('clickToPlay').hidden = true;
    $('pause').hidden = true;
  } else {
    unlockedAt = nowMs();
    input.mouseDown = input.rightDown = false;
    input.keys = {};
    if (G.inGame && me.alive && G.state === 'playing' && !G.chatOpen) openPause();
  }
});

// Esc works everywhere in a match: open the menu (with Leave game), or close it again.
// While the mouse is captured the browser uses Esc to release it, which opens the menu above.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !G.inGame || G.chatOpen || G.locked) return;
  if (nowMs() - unlockedAt < 300) return; // same key press that just released the mouse
  if (!$('help').hidden) { $('help').hidden = true; return; }
  if ($('pause').hidden) openPause(); else closePause();
});

canvas.addEventListener('mousedown', e => {
  if (!G.inGame) return;
  if (!G.locked) { if (me.alive) lock(); return; }
  if (e.button === 0) { input.mouseDown = true; input.triggerPressed = true; }
  if (e.button === 2) input.rightDown = true;
});
document.addEventListener('mouseup', e => {
  if (e.button === 0) input.mouseDown = false;
  if (e.button === 2) input.rightDown = false;
});
document.addEventListener('contextmenu', e => { if (G.inGame) e.preventDefault(); });
document.addEventListener('mousemove', e => {
  if (!G.locked || !me.alive) return;
  const zoom = me.ads ? 1 + (W().zoom - 1) * me.adsT : 1;
  const s = 0.0022 * settings.sens / zoom;
  me.yaw -= e.movementX * s;
  me.pitch = clamp(me.pitch - e.movementY * s, -1.5, 1.5);
});
let lastWheel = 0;
document.addEventListener('wheel', () => {
  if (!G.locked || !me.alive || nowMs() - lastWheel < 250) return;
  lastWheel = nowMs();
  switchSlot(me.slot === 0 ? 1 : 0);
}, { passive: true });

document.addEventListener('keydown', e => {
  if (!G.inGame) return;
  if (G.chatOpen) {
    if (e.key === 'Enter') {
      const v = $('chatin').value.trim();
      if (v) send({ t: 'chat', m: v });
      closeChat();
    } else if (e.key === 'Escape') closeChat();
    return;
  }
  if (e.code === 'Tab') { e.preventDefault(); G.boardOpen = true; renderBoard(); $('board').hidden = false; return; }
  if (e.code === 'Enter' || e.code === 'KeyT') { e.preventDefault(); openChat(); return; }
  if (!me.alive) {
    if (e.code === 'Space' && !$('death').hidden) requestRespawn();
    return;
  }
  if (e.code === 'Space') e.preventDefault();
  input.keys[e.code] = true;
  if (e.repeat) return;
  switch (e.code) {
    case 'KeyR': startReload(); break;
    case 'KeyQ': switchSlot(me.slot === 0 ? 1 : 0); break;
    case 'Digit1': switchSlot(0); break;
    case 'Digit2': switchSlot(1); break;
    case 'KeyE': case 'KeyG': throwNade(); break;
    case 'KeyF': case 'KeyV': doMelee(); break;
  }
});
document.addEventListener('keyup', e => {
  input.keys[e.code] = false;
  if (e.code === 'Tab') { G.boardOpen = false; $('board').hidden = true; }
});
window.addEventListener('blur', () => { input.keys = {}; input.mouseDown = false; input.rightDown = false; });

function openChat() {
  G.chatOpen = true;
  input.keys = {};
  input.mouseDown = false;
  const el = $('chatin');
  el.hidden = false;
  el.value = '';
  setTimeout(() => el.focus(), 0);
}
function closeChat() {
  G.chatOpen = false;
  const el = $('chatin');
  el.blur();
  el.hidden = true;
}

// ---------------------------------------------------------------- weapons
function startReload() {
  const a = me.ammo[me.slot], w = W();
  if (!me.alive || me.reloadingUntil || a.mag >= w.mag || a.reserve <= 0) return;
  me.reloadingUntil = nowMs() + w.reload * 1000;
  me.reloadStart = nowMs();
  me.reloadSlot = me.slot;
  A.playReload();
}

function switchSlot(s) {
  if (s === me.slot || !me.alive) return;
  me.slot = s;
  me.reloadingUntil = 0;
  me.switchUntil = nowMs() + 350;
  A.playSwitch();
  setViewmodel();
}

const tmpV = new THREE.Vector3(), tmpR = new THREE.Vector3(), tmpU = new THREE.Vector3();
function aimDir() {
  camera.getWorldDirection(tmpV);
  return [tmpV.x, tmpV.y, tmpV.z];
}
function jitterDir(d, spread) {
  if (spread <= 0) return d;
  const f = new THREE.Vector3(...d);
  tmpR.set(1, 0, 0).applyQuaternion(camera.quaternion);
  tmpU.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
  f.addScaledVector(tmpR, Math.cos(a) * r).addScaledVector(tmpU, Math.sin(a) * r).normalize();
  return [f.x, f.y, f.z];
}
function currentSpread() {
  const w = W();
  let s = w.spread + (w.adsSpread - w.spread) * (me.ads ? me.adsT : 0);
  s += w.moveSpread * Math.min(1, Math.hypot(me.vx, me.vz) / PLAYER.speed);
  if (!me.onGround) s += 0.03;
  return s;
}

function muzzleWorld() {
  const v = new THREE.Vector3(me.ads ? 0 : 0.22, me.ads ? -0.1 : -0.2, -0.9);
  return v.applyQuaternion(camera.quaternion).add(camera.position);
}

function tryFire() {
  const t = nowMs();
  const w = W();
  if (!me.alive || G.state !== 'playing' || G.chatOpen) return;
  if (!w.auto && !input.triggerPressed) return;
  if (t < me.switchUntil || me.reloadingUntil) { input.triggerPressed = false; return; }
  if (t < me.nextFire) return;
  const a = me.ammo[me.slot];
  if (a.mag <= 0) {
    input.triggerPressed = false;
    A.playEmpty();
    startReload();
    return;
  }
  input.triggerPressed = false;
  a.mag--;
  me.nextFire = t + w.rate / (t < me.hotfriesUntil ? 1.5 : 1);
  me.protected = false;
  const o = [camera.position.x, camera.position.y, camera.position.z];
  const fwd = aimDir();
  const muzzle = muzzleWorld();

  if (w.kind === 'proj') {
    send({ t: 'rocket', d: fwd.map(r2) });
  } else {
    const spread = currentSpread();
    const boxes = G.map.boxes;
    const ends = [], hits = [], dirs = [];
    for (let i = 0; i < w.pellets; i++) {
      const d = jitterDir(fwd, spread);
      dirs.push(d.map(v => Math.round(v * 10000) / 10000));
      let best = raycastMap(o, d, boxes, 300);
      let hit = null;
      for (const p of G.players.values()) {
        if (!p.mesh || !p.alive || !p.pos || !isEnemy(p)) continue;
        const r = rayPlayer(o, d, p.pos.x, p.pos.y, p.pos.z);
        if (r && r.t < best) { best = r.t; hit = { id: p.info.id, hd: r.head, i }; }
      }
      const end = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
      ends.push(end.map(r2));
      if (hit) {
        hits.push(hit);
        const p = G.players.get(hit.id);
        burst(end, 4, 0xf4e4b8, 3, 0.07, 0.5);
        if (p) burst(end, 2, new THREE.Color(charColor(p.info.char, p.info.color)).getHex(), 3, 0.06, 0.5);
      } else if (best < 300) {
        burst(end, 3, 0x9a8a70, 2, 0.06, 0.4);
      }
      if (i < 5) tracer(muzzle, end);
    }
    send({ t: 'shot', e: ends.slice(0, 4), h: hits, d: dirs });
  }
  me.pitch = clamp(me.pitch + w.recoil * (me.ads ? 0.6 : 1), -1.5, 1.5);
  me.yaw += (Math.random() - 0.5) * w.recoil * 0.6;
  vm.kick = 1;
  muzzleFlash(muzzle, true);
  A.playShot(curKey());
  if (a.mag === 0) me.autoReload = true;
}

function throwNade() {
  const t = nowMs();
  if (!me.alive || me.nades <= 0 || t < me.nadeCd || G.state !== 'playing') return;
  me.nadeCd = t + 700;
  me.throwAnim = 1;
  send({ t: 'nade', d: aimDir().map(r2) });
  A.playThrow();
}

function doMelee() {
  const t = nowMs();
  if (!me.alive || t < me.meleeCd || G.state !== 'playing') return;
  me.meleeCd = t + MELEE.rate;
  me.meleeAnim = 1;
  A.playMelee();
  const fwd = aimDir();
  let best = null, bestD = MELEE.range + 0.6;
  for (const p of G.players.values()) {
    if (!p.mesh || !p.alive || !p.pos || !isEnemy(p)) continue;
    const dx = p.pos.x - me.x, dz = p.pos.z - me.z;
    const d = Math.hypot(dx, dz);
    if (d > bestD || Math.abs(p.pos.y - me.y) > 1.6) continue;
    const dot = (dx * fwd[0] + dz * fwd[2]) / (d * Math.hypot(fwd[0], fwd[2]) + 1e-6);
    if (dot < 0.6) continue;
    best = p; bestD = d;
  }
  send({ t: 'melee', id: best ? best.info.id : null });
  if (best) burst([best.pos.x, best.pos.y + 0.9, best.pos.z], 6, 0xf4e4b8, 3, 0.08, 0.6);
}

// ---------------------------------------------------------------- viewmodel
const vm = { gun: null, key: null, kick: 0, flash: null, flashUntil: 0 };
{
  const fm = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  const shape = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.05 : 0.12;
    i === 0 ? shape.moveTo(Math.cos(a) * r, Math.sin(a) * r) : shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  vm.flash = new THREE.Mesh(new THREE.ShapeGeometry(shape), fm);
  vm.flash.visible = false;
}
const flashLight = new THREE.PointLight(0xffb347, 0, 8, 2);
scene.add(flashLight);

function setViewmodel() {
  const key = curKey() + '|' + myHex();
  if (vm.key === key) return;
  if (vm.gun) vmScene.remove(vm.gun);
  vm.gun = M.buildGun(curKey());
  // a little hand in your character's colour holding the gun
  const nub = M.buildNub(myHex());
  nub.scale.set(0.1, 0.1, 0.12);
  nub.position.set(0.02, -0.1, 0.05);
  vm.gun.add(nub);
  vm.flash.position.set(0, 0.02, vm.gun.userData.muzzle - 0.02);
  vm.gun.add(vm.flash);
  vm.gun.scale.setScalar(0.6);
  vmScene.add(vm.gun);
  vm.key = key;
}

function updateViewmodel(dt) {
  if (!vm.gun) return;
  const w = W();
  const t = nowMs();
  const scoped = w.scope && me.adsT > 0.85;
  vm.gun.visible = me.alive && !scoped;
  const hip = new THREE.Vector3(0.2, -0.19, -0.45);
  const ads = new THREE.Vector3(0, -0.085, -0.34);
  const pos = hip.lerp(ads, me.adsT);
  const speed = Math.hypot(me.vx, me.vz);
  if (me.onGround && speed > 0.5) me.bobT += dt * speed * 1.6;
  const bobAmt = (1 - me.adsT * 0.8) * Math.min(1, speed / PLAYER.speed);
  pos.x += Math.sin(me.bobT) * 0.012 * bobAmt;
  pos.y += Math.abs(Math.cos(me.bobT)) * 0.014 * bobAmt;
  pos.z += vm.kick * 0.07;
  let rx = vm.kick * 0.12, ry = 0, rz = 0;
  if (me.reloadingUntil) {
    const p = clamp((t - me.reloadStart) / (me.reloadingUntil - me.reloadStart), 0, 1);
    const s = Math.sin(p * Math.PI);
    rx -= s * 0.7; rz += s * 0.4; pos.y -= s * 0.12;
  }
  if (t < me.switchUntil) pos.y -= ((me.switchUntil - t) / 350) * 0.35;
  if (me.meleeAnim > 0) {
    const s = Math.sin((1 - me.meleeAnim) * Math.PI);
    pos.x -= s * 0.22; pos.z -= s * 0.25; ry += s * 0.9;
    me.meleeAnim = Math.max(0, me.meleeAnim - dt * 3.5);
  }
  if (me.throwAnim > 0) {
    pos.y -= Math.sin((1 - me.throwAnim) * Math.PI) * 0.25;
    me.throwAnim = Math.max(0, me.throwAnim - dt * 3);
  }
  vm.gun.position.copy(pos);
  vm.gun.rotation.set(rx, ry, rz);
  vm.kick *= Math.exp(-dt * 14);
  vm.flash.visible = t < vm.flashUntil;
  vm.flash.rotation.z = Math.random() * 6;
  vmCamera.fov = 65;
  vmCamera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- effects
const fxList = [];
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const matCache = new Map();
function basicMat(color) {
  if (!matCache.has(color)) matCache.set(color, new THREE.MeshLambertMaterial({ color }));
  return matCache.get(color);
}

function burst(p, n, color, speed, size, life, opts = {}) {
  for (let i = 0; i < n; i++) {
    if (fxList.length > 400) break;
    const m = new THREE.Mesh(boxGeo, basicMat(color));
    const s = size * (0.6 + Math.random() * 0.8);
    m.scale.set(s * (opts.long ? 0.4 : 1), s * (opts.long ? 0.4 : 1), s * (opts.long ? 4 : 1));
    m.position.set(p[0], p[1], p[2]);
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    scene.add(m);
    fxList.push({
      m, life, max: life, kind: 'p', g: opts.g ?? 14, base: m.scale.clone(),
      v: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.2 + (opts.up ?? 0.3), (Math.random() - 0.5) * 2).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8)),
      spin: (Math.random() - 0.5) * 12,
    });
  }
}

function mashBurst(x, y, z, hex) {
  const skin = new THREE.Color(hex || '#a8743f').getHex();
  burst([x, y, z], 16, 0xf4e4b8, 7, 0.16, 1.6, { up: 0.8 });
  burst([x, y, z], 8, skin, 6, 0.18, 1.6, { up: 0.8 });
  burst([x, y, z], 6, 0xf2c94c, 6, 0.1, 1.6, { up: 1, long: true }); // fries!
}

const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthWrite: false });
function tracer(from, to) {
  const a = from instanceof THREE.Vector3 ? from : new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const len = a.distanceTo(b);
  if (len < 0.5) return;
  const m = new THREE.Mesh(boxGeo, tracerMat.clone());
  m.scale.set(0.025, 0.025, len);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  scene.add(m);
  fxList.push({ m, life: 0.07, max: 0.07, kind: 'fade' });
}

function muzzleFlash(pos, mine) {
  flashLight.position.copy(pos);
  flashLight.intensity = 6;
  if (mine) vm.flashUntil = nowMs() + 50;
}

function onBoom(m) {
  const [x, y, z] = m.p;
  const dist = Math.hypot(x - me.x, y - me.y, z - me.z);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.85, depthWrite: false }));
  sphere.position.set(x, y, z);
  scene.add(sphere);
  fxList.push({ m: sphere, life: 0.45, max: 0.45, kind: 'boom', r: m.r });
  burst([x, y, z], 14, 0xff7a2a, 9, 0.2, 0.7, { g: 4 });
  burst([x, y, z], 10, 0x555049, 3, 0.4, 1.4, { g: -2, up: 1 });
  burst([x, y, z], 8, 0xf4e4b8, 8, 0.12, 1.2);
  flashLight.position.set(x, y + 0.5, z);
  flashLight.intensity = 30;
  A.playExplosion(dist);
  me.shake = Math.max(me.shake, clamp(1 - dist / 25, 0, 1) * 0.6);
  if (me.alive && dist < m.r + 0.5) {
    const cx = me.x - x, cy = me.y + 0.7 - y, cz = me.z - z;
    const l = Math.hypot(cx, cy, cz) || 1;
    const f = (1 - dist / (m.r + 0.5)) * 13;
    me.vx += (cx / l) * f;
    me.vz += (cz / l) * f;
    me.vy = Math.max(me.vy, Math.max(cy / l, 0.5) * f);
    me.onGround = false;
  }
}

function onFx(m) {
  const p = G.players.get(m.id);
  if (!p || !p.pos) return;
  const dist = Math.hypot(p.pos.x - me.x, p.pos.y - me.y, p.pos.z - me.z);
  if (m.w === 'melee') { A.playMelee(); return; }
  A.playShot(m.w, dist);
  const yaw = p.pos.ya;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const muzzle = new THREE.Vector3(p.pos.x + fx * 0.9 + Math.cos(yaw) * 0.4, p.pos.y + 0.8, p.pos.z + fz * 0.9 - Math.sin(yaw) * 0.4);
  if (dist < 60) muzzleFlash(muzzle, false);
  for (const e of m.e || []) {
    tracer(muzzle, e);
    burst(e, 2, 0x9a8a70, 2, 0.05, 0.3);
  }
}

function updateFx(dt) {
  for (let i = fxList.length - 1; i >= 0; i--) {
    const f = fxList[i];
    f.life -= dt;
    const k = Math.max(0, f.life / f.max);
    if (f.kind === 'p') {
      f.v.y -= f.g * dt;
      f.m.position.addScaledVector(f.v, dt);
      f.m.rotation.x += f.spin * dt;
      f.m.rotation.y += f.spin * dt * 0.7;
      if (G.map && f.m.position.y < 0.05 && f.g > 0) { f.m.position.y = 0.05; f.v.multiplyScalar(0.5); f.v.y = Math.abs(f.v.y) * 0.3; }
      const s = Math.min(1, k * 3);
      f.m.scale.copy(f.base).multiplyScalar(s);
    } else if (f.kind === 'fade') {
      f.m.material.opacity = 0.85 * k;
    } else if (f.kind === 'boom') {
      const s = f.r * (1 - k * k) * 0.9 + 0.3;
      f.m.scale.setScalar(s);
      f.m.material.opacity = 0.85 * k;
      f.m.material.color.setHSL(0.08 * k, 1, 0.5 + 0.2 * k);
    }
    if (f.life <= 0) {
      scene.remove(f.m);
      if (f.kind !== 'p') { f.m.material.dispose(); if (f.kind === 'boom') f.m.geometry.dispose(); }
      fxList.splice(i, 1);
    }
  }
  flashLight.intensity *= Math.exp(-dt * 30);
}

// ---------------------------------------------------------------- HUD
let hitTimer = 0;
function showHitmarker(head, kill) {
  const el = $('hitmarker');
  el.className = 'show' + (kill ? ' kill' : head ? ' head' : '');
  clearTimeout(hitTimer);
  hitTimer = setTimeout(() => { el.className = kill ? 'kill' : ''; }, kill ? 250 : 120);
}

let vigTimer = 0;
function flashVignette(a) {
  const el = $('vignette');
  el.style.transition = 'none';
  el.style.opacity = a;
  clearTimeout(vigTimer);
  vigTimer = setTimeout(() => { el.style.transition = 'opacity .6s'; el.style.opacity = 0; }, 80);
}

function showDamageDir(src) {
  const dx = src[0] - me.x, dz = src[2] - me.z;
  const ang = Math.atan2(-dx, -dz) - me.yaw;
  const el = document.createElement('div');
  el.className = 'dmgdir';
  el.style.transform = `rotate(${-ang}rad)`;
  $('dmgdirs').appendChild(el);
  setTimeout(() => { el.style.opacity = 0; }, 500);
  setTimeout(() => el.remove(), 1400);
}

function addKillfeed(m) {
  const el = document.createElement('div');
  el.className = 'kf' + (m.k === G.myId || m.v === G.myId ? ' me' : '');
  const k = G.players.get(m.k)?.info, v = G.players.get(m.v)?.info;
  const vn = v ? `<span style="color:${teamColor(v)}">${esc(v.name)}</span>` : '???';
  const wpn = icons.guns[m.w]
    ? `<img class="kf-gun" src="${icons.guns[m.w]}" alt="${esc(weaponLabel(m.w))}" title="${esc(weaponLabel(m.w))}">`
    : `<span class="w">${esc(weaponLabel(m.w))}</span>`;
  if (m.k === m.v || !k) el.innerHTML = `${vn}<span class="w">got mashed by ${esc(weaponLabel(m.w))}</span>`;
  else el.innerHTML = `<span style="color:${teamColor(k)}">${esc(k.name)}</span>${wpn}${m.hd ? '<span class="kf-hd" title="Headshot">✶</span>' : ''}${vn}`;
  const feed = $('killfeed');
  feed.appendChild(el);
  while (feed.children.length > 5) feed.firstChild.remove();
  setTimeout(() => el.remove(), 6000);
}

let streakTimer = 0;
function showStreak(name, desc) {
  const el = $('streak');
  el.innerHTML = `${esc(name)}!<small>${esc(desc)}</small>`;
  el.classList.add('show');
  clearTimeout(streakTimer);
  streakTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

let centerTimer = 0;
function centerMsg(text) {
  $('center-msg').textContent = text;
  clearTimeout(centerTimer);
  centerTimer = setTimeout(() => { $('center-msg').textContent = ''; }, 1800);
}

function pushChat(html, cls) {
  const el = document.createElement('div');
  if (cls) el.className = cls;
  el.innerHTML = html;
  const log = $('chatlog');
  log.appendChild(el);
  while (log.children.length > 7) log.firstChild.remove();
  setTimeout(() => { el.style.opacity = 0; }, 10000);
  setTimeout(() => el.remove(), 11000);
}
function sysChat(text) { pushChat(esc(text), 'sys'); }
function chatLine(id, text) {
  const info = G.players.get(id)?.info;
  if (!info) return;
  A.playChat();
  pushChat(`<b style="color:${teamColor(info)}">${esc(info.name)}:</b> ${esc(text)}`);
}

function renderBoard() {
  const list = [...G.players.values()].map(p => p.info).sort((a, b) => b.score - a.score || b.kills - a.kills);
  const table = rows => `<table><tr><th>Spud</th><th class="n">K</th><th class="n">D</th><th class="n">Score</th><th class="n">Ping</th></tr>${rows.map(i => {
    const p = G.players.get(i.id);
    const dead = i.id === G.myId ? !me.alive : !p?.alive;
    return `<tr class="${i.id === G.myId ? 'me' : ''} ${dead ? 'dead' : ''}"><td style="color:${i.id === G.myId ? '' : teamColor(i)}">${esc(i.name)}${i.bot ? ' <small>(bot)</small>' : ''}</td><td class="n">${i.kills}</td><td class="n">${i.deaths}</td><td class="n">${i.score}</td><td class="n">${i.bot ? '-' : i.ping}</td></tr>`;
  }).join('')}</table>`;
  let html = `<h3>${MODES[G.mode].name} · ${esc(G.map?.name ?? '')}</h3>`;
  if (isTeams()) {
    html += '<div class="cols">' + [0, 1].map(t =>
      `<div style="flex:1"><div style="color:${TEAMS[t].color};font-weight:800;margin-bottom:4px">${TEAMS[t].name}: ${G.teamScores[t]}</div>${table(list.filter(i => i.team === t))}</div>`).join('') + '</div>';
  } else html += table(list);
  $('board').innerHTML = html;
}

// Everyone in the room, best first. Used by the always-on HUD list and the pause menu.
function rosterRows(limit) {
  const list = [...G.players.values()].map(p => p.info).sort((a, b) => b.score - a.score || b.kills - a.kills || a.id - b.id);
  const rows = list.slice(0, limit).map((i, n) => {
    const p = G.players.get(i.id);
    const mine = i.id === G.myId;
    const dead = mine ? !me.alive : !p?.alive;
    const team = isTeams() && i.team >= 0 ? ` style="--team:${TEAMS[i.team].color}"` : '';
    return `<li class="${mine ? 'me' : ''}${dead ? ' dead' : ''}${team ? ' team' : ''}"${team}>
      <span class="rk">${n + 1}</span><span class="dot" style="background:${charColor(i.char, i.color)}" title="${esc(charDef(i.char).name)}"></span>
      <span class="nm">${esc(i.name)}${i.bot ? '<small>bot</small>' : ''}</span><span class="sc">${i.score}</span></li>`;
  }).join('');
  return { rows, count: list.length, more: Math.max(0, list.length - limit) };
}

let rosterNext = 0;
function renderRoster(force) {
  const t = nowMs();
  if (!force && t < rosterNext) return;
  rosterNext = t + 300;
  const { rows, count, more } = rosterRows(8);
  const html = `<div class="roster-head"><span>Players</span><b>${count}/12</b></div><ol>${rows}</ol>${more ? `<div class="roster-more">+${more} more · Tab</div>` : ''}`;
  const el = $('roster');
  if (el.dataset.v !== html) { el.innerHTML = html; el.dataset.v = html; }
}

function renderPauseRoster() {
  const { rows, count } = rosterRows(12);
  $('pauseRoster').innerHTML = `<div class="label">In this room (${count})</div><ol class="roster-list">${rows}</ol>`;
}

let shownGun = null;
function updateWeaponIcon(force) {
  if (!G.inGame) return;
  const key = curKey();
  if (!force && key === shownGun) return;
  shownGun = key;
  const el = $('wicon');
  el.innerHTML = icons.guns[key] ? `<img src="${icons.guns[key]}" alt="">` : '';
}

// Slow ambient motion: drifting clouds
function animateWorld(dt) {
  if (G.clouds) G.clouds.rotation.y += dt * 0.004;
}

let fps = 0, fpsAcc = 0, fpsN = 0;
function updateHud(dt) {
  const t = nowMs();
  // timer + scores
  const left = Math.max(0, Math.round((G.endsAt - t) / 1000));
  $('timer').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const cfg = MODES[G.mode];
  let sl = '';
  if (cfg.teams) {
    sl = [0, 1].map(i => `<span class="team" style="background:${TEAMS[i].color}cc">${G.teamScores[i]}</span>`).join('<span class="plain">/ ' + cfg.scoreLimit + '</span>');
  } else {
    let lead = null;
    for (const p of G.players.values()) if (!lead || p.info.kills > lead.kills) lead = p.info;
    const mine = myInfo()?.kills ?? 0;
    sl = `<span class="plain">You ${mine}</span><span class="plain">Leader ${lead ? esc(lead.name) + ' ' + lead.kills : '-'} / ${cfg.scoreLimit}</span>`;
  }
  if ($('scoreline').dataset.v !== sl) { $('scoreline').innerHTML = sl; $('scoreline').dataset.v = sl; }

  // hill
  let hillText = '';
  const hm = $('hillmarker');
  hm.hidden = true;
  if (G.mode === 'hill' && G.hill && G.map) {
    const [idx, owner, moveIn] = G.hill;
    const h = G.map.hills[idx];
    const status = owner === -1 ? 'Unclaimed' : owner === 2 ? 'Contested!' : `${TEAMS[owner].name} hold it`;
    const color = owner === 0 || owner === 1 ? TEAMS[owner].color : owner === 2 ? '#c77dff' : '#f5b335';
    hillText = `<span style="color:${color}">Hot Spot: ${status}</span> · moves in ${moveIn}s`;
    if (G.hillMesh) {
      G.hillMesh.position.set(h[0], h[1], h[2]);
      G.hillMesh.userData.mat.color.set(color);
      G.hillMesh.userData.ringMat.color.set(color);
      G.hillMesh.userData.mat.opacity = 0.18 + Math.sin(t / 300) * 0.06;
    }
    const v = new THREE.Vector3(h[0], h[1] + 2, h[2]).project(camera);
    if (v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2) {
      hm.hidden = false;
      hm.style.left = ((v.x + 1) / 2 * innerWidth) + 'px';
      hm.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
      hm.querySelector('.diamond').style.background = color + 'aa';
      $('hilldist').textContent = Math.round(Math.hypot(h[0] - me.x, h[2] - me.z)) + 'm';
    }
  }
  if ($('hillinfo').dataset.v !== hillText) { $('hillinfo').innerHTML = hillText; $('hillinfo').dataset.v = hillText; }

  // health
  const hp = Math.max(0, Math.round(me.hp));
  $('hptext').textContent = hp;
  $('hpfill').style.width = hp + '%';
  $('hpfill').classList.toggle('low', hp <= 35);
  $('shfill').style.width = Math.min(100, me.shield) + '%';

  // ammo
  const w = W();
  const a = me.ammo[me.slot] || { mag: 0, reserve: 0 };
  $('wname').innerHTML = `${esc(w.name)} <small>${esc(w.type)}</small>${me.reloadingUntil ? ' <em>reloading</em>' : ''}`;
  updateWeaponIcon();
  renderRoster();
  $('mag').textContent = a.mag;
  $('reserve').textContent = a.reserve;
  $('nades').textContent = `Hot Potatoes: ${'●'.repeat(me.nades)}${'○'.repeat(Math.max(0, GRENADE.max - me.nades))}`;
  const perks = [];
  if (t < me.hotfriesUntil) perks.push(`Hot Fries ${Math.ceil((me.hotfriesUntil - t) / 1000)}s`);
  if (t < me.goldenUntil) perks.push(`Golden Spud ${Math.ceil((me.goldenUntil - t) / 1000)}s`);
  if (me.protected && me.alive) perks.push('Spawn protected');
  $('perks').textContent = perks.join(' · ');

  // crosshair
  const scoped = w.scope && me.adsT > 0.85 && me.alive;
  $('scope').hidden = !scoped;
  const ch = $('crosshair');
  ch.style.display = scoped || !me.alive ? 'none' : '';
  const gap = 4 + currentSpread() * 700 * (camera.fov / settings.fov);
  ch.children[0].style.top = (-gap - 9) + 'px';
  ch.children[1].style.top = gap + 'px';
  ch.children[2].style.left = (-gap - 9) + 'px';
  ch.children[3].style.left = gap + 'px';
  ch.style.opacity = me.ads && !w.scope ? 0.5 : 1;

  // death countdown
  if (!me.alive && !$('death').hidden) {
    const rem = RESPAWN_TIME - (t - me.deadAt) / 1000;
    const btn = $('btnRespawn');
    if (rem > 0) { btn.disabled = true; btn.textContent = `Respawn in ${Math.ceil(rem)}`; }
    else { btn.disabled = false; btn.textContent = 'Respawn (Space)'; }
  }

  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; $('stats').textContent = `${fps} fps · ${G.ping} ms`; }
}

// ---------------------------------------------------------------- main loop
function updateLocal(dt) {
  const t = nowMs();
  const boxes = G.map.boxes;
  if (me.alive) {
    const w = W();
    // reload completion
    if (me.reloadingUntil && t >= me.reloadingUntil) {
      if (me.reloadSlot === me.slot) {
        const a = me.ammo[me.slot];
        const take = Math.min(w.mag - a.mag, a.reserve);
        a.mag += take; a.reserve -= take;
      }
      me.reloadingUntil = 0;
    }
    if (me.autoReload && t >= me.nextFire) { me.autoReload = false; startReload(); }

    me.ads = input.rightDown && !me.reloadingUntil && G.locked;
    me.adsT = clamp(me.adsT + (me.ads ? dt : -dt) * 8, 0, 1);

    // movement
    const k = input.keys;
    const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    const s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    const rx = Math.cos(me.yaw), rz = -Math.sin(me.yaw);
    let mx = fx * f + rx * s, mz = fz * f + rz * s;
    const ml = Math.hypot(mx, mz);
    if (ml > 0) { mx /= ml; mz /= ml; }
    const speed = PLAYER.speed * w.speed * (t < me.goldenUntil ? 1.25 : 1) * (me.ads ? 0.7 : 1);
    const accel = me.onGround ? 14 : 2.5;
    const blend = Math.min(1, accel * dt);
    if (me.onGround || ml > 0) {
      me.vx += (mx * speed - me.vx) * blend;
      me.vz += (mz * speed - me.vz) * blend;
    }
    if (k.Space && me.onGround) { me.vy = PLAYER.jump; me.onGround = false; A.playJump(); }
    moveBody(me, dt, boxes, PLAYER);

    if (input.mouseDown || input.triggerPressed) tryFire();

    if (t - me.lastSend > 1000 / SEND_RATE) {
      me.lastSend = t;
      send({ t: 'st', p: [r2(me.x), r2(me.y), r2(me.z)], ya: r2(me.yaw), pi: r2(me.pitch), ws: me.slot });
    }

    // camera
    me.camY += (me.y - me.camY) * Math.min(1, dt * 18);
    if (Math.abs(me.y - me.camY) > 1) me.camY = me.y;
    camera.position.set(me.x, me.camY + PLAYER.eye, me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    const zoom = 1 + (w.zoom - 1) * me.adsT;
    camera.fov = settings.fov / zoom;
  } else if (me.deathPos) {
    // death cam: look at whoever mashed us
    const [x, y, z] = me.deathPos;
    const killer = me.killer ? G.players.get(me.killer) : null;
    const tp = killer?.pos && killer.alive ? new THREE.Vector3(killer.pos.x, killer.pos.y + 1, killer.pos.z) : null;
    const ang = (t - me.deadAt) / 4000;
    const camPos = new THREE.Vector3(x + Math.sin(ang) * 3, y + 3, z + Math.cos(ang) * 3);
    camera.position.lerp(camPos, Math.min(1, dt * 3));
    camera.lookAt(tp || new THREE.Vector3(x, y + 0.5, z));
    camera.fov = settings.fov;
  }
  if (me.shake > 0) {
    camera.rotation.x += (Math.random() - 0.5) * me.shake * 0.1;
    camera.rotation.y += (Math.random() - 0.5) * me.shake * 0.1;
    me.shake = Math.max(0, me.shake - dt * 1.5);
  }
  camera.updateProjectionMatrix();
  // keep the shadow camera centered near the player
  sun.position.set(me.x + 30, 50, me.z + 20);
  sun.target.position.set(me.x, 0, me.z);
}

function updateWorld(dt) {
  const t = nowMs();
  for (const m of G.pickupMeshes) {
    m.rotation.y += dt * 1.5;
    m.position.y = m.userData.baseY + Math.sin(t / 400 + m.position.x) * 0.12;
  }
  for (const pm of G.projMeshes.values()) {
    const u = pm.userData;
    pm.position.lerp(u.target, Math.min(1, dt * 15));
    if (u.type === 1) {
      const dir = u.target.clone().sub(u.last);
      if (dir.lengthSq() > 1e-4) pm.lookAt(pm.position.clone().add(dir));
      if (Math.random() < 0.8) burst([pm.position.x, pm.position.y, pm.position.z], 1, Math.random() < 0.5 ? 0xff9a3a : 0x777777, 0.5, 0.12, 0.4, { g: -1 });
    } else {
      pm.rotation.x += dt * 8;
      pm.rotation.z += dt * 5;
    }
  }
}

let lastT = nowMs();
function frame() {
  requestAnimationFrame(frame);
  const t = nowMs();
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t;
  renderPreview(t);
  if (!G.inGame) { if (!$('menu').hidden) renderMenuBackdrop(t, dt); return; }
  if (!G.map) return;
  updateLocal(dt);
  interpolatePlayers();
  updateWorld(dt);
  animateWorld(dt);
  updateFx(dt);
  updateViewmodel(dt);
  updateHud(dt);
  renderer.clear();
  renderer.render(scene, camera);
  if (me.alive) {
    renderer.clearDepth();
    renderer.render(vmScene, vmCamera);
  }
}

if (new URLSearchParams(location.search).has('debug')) {
  window.__spud = { G, me, input };
  window.__spudDev = { M, THREE, CHARACTERS }; // lets test scripts render models
}

initMenu();
initPreview();
requestAnimationFrame(frame);
setTimeout(makeIcons, 50); // after the first paint, so the menu appears immediately
