// Spud Strike client.
import * as THREE from 'three';
import {
  PLAYER, WEAPONS, PRIMARIES, GRENADE, MELEE, MODES, TEAMS, STREAKS, HOTFRIES_TIME, GOLDEN_TIME,
  HATS, RESPAWN_TIME, SEND_RATE, CHARACTERS, CHARACTER_IDS, charDef, charColor, DIFFICULTY, DIFFICULTY_IDS,
} from '/shared/constants.js';
import { MAPS } from '/shared/maps.js';
import { moveBody, raycastMap, rayPlayer, hideAt, rayBox } from '/shared/physics.js';
import * as M from './models.js';
import * as A from './audio.js';
import { DeathFX, deathInfo, deathLine } from './deathfx.js';
import * as T from './touch.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const isNum = v => typeof v === "number" && Number.isFinite(v);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nowMs = () => performance.now();

// ---------------------------------------------------------------- persistence
const store = {
  get(k, d) { try { const v = localStorage.getItem('spud.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('spud.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const IS_TOUCH = T.isTouchDevice();
const settings = {
  sens: store.get('sens', 1), fov: store.get('fov', 80), vol: store.get('vol', 0.6),
  // graphics: low (phones), medium, high. Defaults to medium on touch devices.
  quality: store.get('quality', IS_TOUCH ? 'medium' : 'high'),
  touch: store.get('touch', 'auto'),     // touch controls: auto | on | off
  touchSens: store.get('touchSens', 1),
};
if (!['low', 'medium', 'high'].includes(settings.quality)) settings.quality = 'high';
if (!['auto', 'on', 'off'].includes(settings.touch)) settings.touch = 'auto';
const touchMode = () => settings.touch === 'on' || (settings.touch === 'auto' && IS_TOUCH);
const profile = {
  name: store.get('name', ''), char: store.get('char', 'potato'), color: store.get('color', 0), hat: store.get('hat', 'none'),
  weapon: store.get('weapon', 'rifle'), mode: store.get('mode', 'ffa'),
  map: store.get('map', -1), // -1 = rotate through every map
  difficulty: store.get('difficulty', 'normal'),
};
if (!Number.isInteger(profile.map) || profile.map < -1 || profile.map >= MAPS.length) profile.map = -1;
if (!PRIMARIES.includes(profile.weapon)) profile.weapon = 'rifle';
if (!CHARACTER_IDS.includes(profile.char)) profile.char = 'potato';
if (!(profile.color >= 0 && profile.color < charDef(profile.char).colors.length)) profile.color = 0;
if (!DIFFICULTY[profile.difficulty]) profile.difficulty = 'normal';
const myHex = () => charColor(profile.char, profile.color);
if (!MODES[profile.mode]) profile.mode = 'ffa';
A.setVolume(settings.vol);

// ---------------------------------------------------------------- renderer
const QUALITY = {
  low:    { ratio: 1,    shadows: false, shadowSize: 1024, grass: 0,   ambient: 160, fx: 0.5 },
  medium: { ratio: 1.5,  shadows: true,  shadowSize: 1024, grass: 0.5, ambient: 300, fx: 0.8 },
  high:   { ratio: 2,    shadows: true,  shadowSize: 2048, grass: 1,   ambient: 520, fx: 1 },
};
const Q = () => QUALITY[settings.quality];
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'low', powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.autoClear = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 400);
camera.rotation.order = 'YXZ';
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xdde8ff, 0x6a4a2a, 0.75);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.6);
sun.position.set(30, 50, 20);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 160 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// first-person weapon layer
const vmScene = new THREE.Scene();
const vmCamera = new THREE.PerspectiveCamera(65, 1, 0.01, 10);
vmScene.add(new THREE.HemisphereLight(0xffffff, 0x664422, 1.0));
const vmSun = new THREE.DirectionalLight(0xffffff, 2.2);
vmSun.position.set(1, 2, 1);
vmScene.add(vmSun);
const vmRim = new THREE.DirectionalLight(0xffd8a0, 1.2);
vmRim.position.set(-1.5, 0.5, -1);
vmScene.add(vmRim);

// Apply the graphics preset: resolution, shadows (materials recompile when shadows toggle)
// dynScale: automatic resolution scaling (1 = the preset's full resolution), see adaptResolution()
let dynScale = 1;
const pixelRatio = () => Math.max(0.6, Math.min(window.devicePixelRatio, Q().ratio) * dynScale);
function applyQuality() {
  const q = Q();
  dynScale = 1;
  renderer.setPixelRatio(pixelRatio());
  const changed = renderer.shadowMap.enabled !== q.shadows;
  renderer.shadowMap.enabled = q.shadows;
  if (sun.shadow.mapSize.x !== q.shadowSize) {
    sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  if (changed) scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
  resize();
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = vmCamera.aspect = w / h;
  camera.updateProjectionMatrix();
  vmCamera.updateProjectionMatrix();
  document.body.classList.toggle('portrait', h > w);
}
window.addEventListener('resize', resize);

// Keep the game smooth: if frames take too long for a couple of seconds, render at a lower
// resolution (in small steps); when there is plenty of headroom again, step back up.
const perf = { ema: 16.7, slowFor: 0, fastFor: 0, failed: new Map() };
function adaptResolution(frameMs, dt) {
  if (frameMs > 250) return; // tab was in the background: not a real frame
  perf.ema += (frameMs - perf.ema) * 0.05;
  // under ~45 fps is slow; at or near a 60 Hz screen's full rate is fine
  if (perf.ema > 22) { perf.slowFor += dt; perf.fastFor = 0; }
  else if (perf.ema < 18) { perf.fastFor += dt; perf.slowFor = 0; }
  else { perf.slowFor = perf.fastFor = 0; }
  let next = dynScale;
  if (perf.slowFor > 1.5 && dynScale > 0.55) {
    next = Math.round((dynScale - 0.15) * 100) / 100;
    perf.failed.set(dynScale, (perf.failed.get(dynScale) || 0) + 1);
  } else if (dynScale < 1) {
    // try the next step up after a while; wait longer each time that step proved too slow
    const up = Math.min(1, Math.round((dynScale + 0.15) * 100) / 100);
    if (perf.fastFor > 5 * (1 + 3 * (perf.failed.get(up) || 0))) next = up;
  }
  if (next !== dynScale) {
    dynScale = next;
    perf.slowFor = perf.fastFor = 0;
    renderer.setPixelRatio(pixelRatio());
    resize();
  }
}
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
applyQuality();

// ---------------------------------------------------------------- game state
const G = {
  ws: null, myId: null, room: null, pub: true, mode: 'ffa', inGame: false, state: 'playing',
  mapIndex: 0, map: null, world: null, endsAt: 0, teamScores: [0, 0], hill: null,
  players: new Map(), projMeshes: new Map(), pickupMeshes: [], hillMesh: null,
  locked: false, chatOpen: false, boardOpen: false, ping: 0,
  touchActive: false, // touch mode: the player tapped "play" (the touch equivalent of pointer lock)
  readySent: false,   // told the server we've started (until then nobody can hurt us)
  difficulty: 'normal', bots: false,
  hideMeshes: [], ambient: null, groundDetail: null, myHide: -1, envRT: null,
  // network clock: server time ~= performance.now() + clk. Remote players are drawn interpDelay ms in the past.
  frameMs: 16, clk: null, clkAt: 0, jitter: 0, interpDelay: 90, lastSnapSt: 0, snapGap: 33, lastHitPredict: 0,
};
const me = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: false, yaw: 0, pitch: 0,
  alive: false, hp: 100, shield: 0, slot: 0, weapon: 'rifle', ammo: [], reloadingUntil: 0, reloadSlot: 0,
  nextFire: 0, switchUntil: 0, nades: 0, ads: false, adsT: 0, deadAt: 0, killer: null, deathPos: null,
  hotfriesUntil: 0, goldenUntil: 0, protected: false, lastSend: 0, nadeCd: 0, meleeCd: 0, autoReload: false,
  meleeAnim: 0, throwAnim: 0, camY: 0, shake: 0, bobT: 0,
  hidden: false, slipUntil: 0, slipDir: 0, roll: 0, wasGround: true, fallV: 0, heartAt: 0,
  // recoil: a view offset on top of where you aim (kicks up while firing, settles after), plus spread bloom
  recP: 0, recY: 0, recPendP: 0, recPendY: 0, bloom: 0, burst: 0, lastShotAt: 0, slotNext: [0, 0],
};
const input = { keys: {}, mouseDown: false, rightDown: false, triggerPressed: false, triggerAt: 0 };
const dfx = new DeathFX(scene);

// True while the player is actually controlling their spud (not on a menu or overlay).
const isActive = () => G.locked || (touchMode() && G.touchActive);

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

  // bot difficulty (used for Quick Play and for new rooms with bots)
  const diffEl = $('difficulty');
  for (const k of DIFFICULTY_IDS) {
    const d = DIFFICULTY[k];
    const b = document.createElement('button');
    b.className = `chip diff-${k}` + (k === profile.difficulty ? ' sel' : '');
    b.type = 'button';
    b.innerHTML = `${d.name}<small>${d.desc}</small>`;
    b.onclick = () => {
      profile.difficulty = k; store.set('difficulty', k);
      [...diffEl.children].forEach(x => x.classList.toggle('sel', x === b));
    };
    diffEl.appendChild(b);
  }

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
  bindSlider('touchSens', 'touchSens', v => v.toFixed(2));
  bindSlider('fov', 'fov', v => String(v));
  bindSlider('vol', 'vol', v => Math.round(v * 100) + '%', v => A.setVolume(v));
  const bindChoice = (id, key, apply) => {
    const el = $(id);
    for (const b of el.querySelectorAll('button')) {
      b.classList.toggle('sel', b.dataset.v === settings[key]);
      b.onclick = () => {
        settings[key] = b.dataset.v; store.set(key, settings[key]);
        for (const x of el.querySelectorAll('button')) x.classList.toggle('sel', x === b);
        apply?.(settings[key]);
      };
    }
  };
  bindChoice('quality', 'quality', () => { applyQuality(); if (G.map) loadMap(G.mapIndex); });
  bindChoice('touchCtl', 'touch', () => { document.body.classList.toggle('touch', touchMode()); updateHelpForInput(); });
  document.body.classList.toggle('touch', touchMode());
  updateHelpForInput();

  // the same settings card works from the main menu (without the in-game parts)
  $('btnSettings').onclick = () => {
    $('pause').classList.add('menu-mode');
    $('pauseTitle').textContent = 'Settings';
    $('btnResume').textContent = 'Done';
    $('pause').hidden = false;
  };
  $('btnResume').onclick = () => {
    if (!G.inGame) { $('pause').hidden = true; return; }
    if (me.alive && G.state === 'playing') lock(); else closePause();
  };
  $('btnLeave').onclick = () => leaveGame();
  $('clickToPlay').onclick = lock;
  $('btnRespawn').onclick = requestRespawn;
  $('btnRotateOk').onclick = () => { $('rotateHint').hidden = true; G.rotateDismissed = true; };

  T.initTouch($('touch'), {
    action(id) {
      switch (id) {
        case 'reload': startReload(); break;
        case 'swap': switchSlot(me.slot === 0 ? 1 : 0); break;
        case 'nade': throwNade(); break;
        case 'melee': doMelee(); break;
        case 'pause': G.touchActive = false; openPause(); break;
        case 'board':
          G.boardOpen = !G.boardOpen;
          if (G.boardOpen) renderBoard();
          $('board').hidden = !G.boardOpen;
          break;
        case 'chat': openChat(); break;
      }
    },
  });
}

// The help window and "click to play" card describe touch or keyboard controls
function updateHelpForInput() {
  const t = touchMode();
  for (const el of document.querySelectorAll('.only-touch')) el.hidden = !t;
  for (const el of document.querySelectorAll('.only-desktop')) el.hidden = t;
  $('ctpTitle').textContent = t ? 'Tap to play' : 'Click to play';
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
  r.toneMappingExposure = 1.15;
  const env = M.makeEnvMap(r, 0xbfdfff, 0xfff0dd, 0x806040, new THREE.Vector3(1, 2, 1.5));
  const lightUp = s => {
    s.environment = env.texture;
    s.environmentIntensity = 0.8;
    s.add(new THREE.HemisphereLight(0xffffff, 0x886644, 1.2));
    const d = new THREE.DirectionalLight(0xffffff, 2.4);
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
  env.dispose();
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
  $('btnPlay').querySelector('.btn-label').textContent = name ? 'JOIN ROOM' : 'PLAY';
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
  const botsText = info.bots ? ` · ${esc(DIFFICULTY[info.difficulty]?.name ?? 'Normal')} bots` : '';
  el.innerHTML = `<div class="invite-meta">${esc(MODES[info.mode]?.name ?? info.mode)} · ${esc(info.map)}${info.rotate ? ' (rotating)' : ''}${botsText} · ${humans.length}/${info.max} players</div>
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
  const bots = G.bots ? ` · <span class="diff-tag diff-${G.difficulty}">${esc(DIFFICULTY[G.difficulty]?.name ?? '')} bots</span>` : '';
  $('roomcode').innerHTML = `<b>${G.pub ? 'Public' : 'Private'} room ${esc(G.room)}</b> · ${MODES[G.mode].name} · ${esc(G.map.name)}${G.rotate ? '' : ' only'}${bots} <span class="hint-key">${touchMode() ? '☰: menu &amp; invite' : 'Esc: menu &amp; invite'}</span>`;
}

// menu potato preview
const pv ={ renderer: null, scene: null, camera: null, potato: null };
function initPreview() {
  const c = $('preview');
  pv.renderer = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true });
  pv.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  pv.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  pv.renderer.toneMappingExposure = 1.1;
  pv.renderer.shadowMap.enabled = true;
  pv.renderer.shadowMap.type = THREE.PCFShadowMap;
  pv.scene = new THREE.Scene();
  pv.scene.environment = M.makeEnvMap(pv.renderer, 0xffe2b8, 0xfff2dc, 0x6d4b2c, new THREE.Vector3(1, 2, 2)).texture;
  pv.scene.environmentIntensity = 0.7;
  pv.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  pv.camera.position.set(0, 1.1, 4);
  pv.camera.lookAt(0, 0.85, 0);
  pv.scene.add(new THREE.HemisphereLight(0xfff0dd, 0x553311, 0.8));
  const d = new THREE.DirectionalLight(0xffffff, 2.4);
  d.position.set(2, 4, 3);
  d.castShadow = true;
  d.shadow.mapSize.set(512, 512);
  Object.assign(d.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
  pv.scene.add(d);
  const rim = new THREE.DirectionalLight(0xffc68a, 1.4);
  rim.position.set(-3, 2, -2);
  pv.scene.add(rim);
  // a little round stage for the character to stand on
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.12, 40),
    new THREE.MeshPhysicalMaterial({ color: 0x8a5a30, roughness: 0.45, clearcoat: 0.6 }));
  stage.position.y = -0.06;
  stage.receiveShadow = true;
  pv.scene.add(stage);
  rebuildPreview();
}
function rebuildPreview() {
  if (!pv.scene) return;
  if (pv.potato) pv.scene.remove(pv.potato);
  pv.potato = M.buildCharacter({ char: profile.char, color: profile.color, hat: profile.hat, variant: 3 });
  pv.potato.traverse(o => { if (o.isMesh) o.castShadow = true; });
  M.setPotatoGun(pv.potato, profile.weapon);
  pv.scene.add(pv.potato);
}
let pvLast = 0;
function renderPreview(t) {
  if (!pv.renderer || $('menu').hidden) return;
  const c = pv.renderer.domElement;
  const w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  if (c.width !== Math.floor(w * pv.renderer.getPixelRatio())) { pv.renderer.setSize(w, h, false); pv.camera.aspect = w / h; pv.camera.updateProjectionMatrix(); }
  if (pv.potato) {
    const dt = Math.min(0.05, (t - pvLast) / 1000);
    M.setPotatoGun(pv.potato, profile.weapon);
    pv.potato.rotation.y = Math.PI + Math.sin(t / 1200) * 0.7;
    pv.potato.position.y = Math.abs(Math.sin(t / 400)) * 0.05;
    M.animateCharacter(pv.potato, t, dt, 2.5 + Math.sin(t / 900) * 2.5);
  }
  pvLast = t;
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
  if (G.joining) return;
  G.joining = true;
  document.body.classList.add('connecting');
  $('menuMsg').textContent = 'Connecting…';
  try { await wakeServer(); await connect(); } catch (e) {
    $('menuMsg').textContent = e.message;
    G.joining = false;
    document.body.classList.remove('connecting');
    return;
  }
  $('menuMsg').textContent = '';
  send({ t: 'join', name: profile.name, char: profile.char, color: profile.color, hat: profile.hat, weapon: profile.weapon, mode: profile.mode, map: profile.map, difficulty: profile.difficulty, ...opts });
  // the welcome (or an error) clears the busy state
  setTimeout(() => { G.joining = false; document.body.classList.remove('connecting'); }, 8000);
}

function handle(m) {
  switch (m.t) {
    case 'welcome': G.joining = false; document.body.classList.remove('connecting'); onWelcome(m); break;
    case 'err': G.joining = false; document.body.classList.remove('connecting'); $('menuMsg').textContent = m.m; break;
    case 'ready': { const p = G.players.get(m.id); if (p) { p.info.ready = true; p.ready = true; } break; }
    case 'pj': addPlayer(m.p); sysChat(`${m.p.name} joined the patch`); break;
    case 'pl': { const p = G.players.get(m.id); if (p) sysChat(`${p.info.name} left`); removePlayer(m.id); break; }
    case 's': onSnap(m); break;
    case 'spawn': onSpawn(m); break;
    case 'hurt': onHurt(m); break;
    case 'hitc': onHitConfirm(m); break;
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
  G.clk = null; G.lastSnapSt = 0; G.jitter = 0;
  G.room = m.code;
  G.pub = m.pub;
  G.rotate = m.rotate !== false;
  G.mode = m.mode;
  G.state = m.state;
  G.endsAt = nowMs() + m.ends;
  G.bots = !!m.bots;
  G.difficulty = m.difficulty || 'normal';
  G.readySent = false;  // protected until we click/tap to play
  G.touchActive = false;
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
  G.touchActive = false;
  me.alive = false;
  clearPlayers();
  dfx.clear();
  T.showTouch(false);
  setScreenFx(null);
  for (const pm of G.projMeshes.values()) scene.remove(pm);
  G.projMeshes.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  for (const id of ['hud', 'pause', 'death', 'endscreen', 'clickToPlay', 'rotateHint']) $(id).hidden = true;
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
    if (!c.isMesh && !c.isPoints && !c.isSprite) return;
    if (!c.isSprite) c.geometry?.dispose();
    for (const m of [].concat(c.material || [])) if (!m.userData.keep) mats.add(m);
  });
  for (const m of mats) m.dispose(); // shared map textures are flagged "keep"
}

const SUN_DIR = new THREE.Vector3(30, 50, 20).normalize();
function loadMap(idx) {
  if (G.world) { scene.remove(G.world); disposeTree(G.world); }
  for (const h of holes) scene.remove(h);
  holes.length = 0;
  dfx.clear();
  G.mapIndex = idx;
  G.map = MAPS[idx];
  G.world = new THREE.Group();
  G.world.add(M.buildMapMeshes(G.map), M.buildScenery(G.map), M.buildSky(G.map.sky, G.map.fog, SUN_DIR));
  G.clouds = M.buildClouds();
  G.world.add(G.clouds);
  // hiding places (bushes, hedges, tall grass, steam, brush, snowy shrubs)
  G.hideMeshes = G.map.hides.map((h, i) => { const m = M.buildHide(h, i); G.world.add(m); return m; });
  G.myHide = -1;
  // floating motes (pollen, embers, dust, snow) and grass tufts
  G.ambient = M.buildAmbient(G.map.theme, G.map.size, Q().ambient);
  G.world.add(G.ambient);
  G.groundDetail = M.buildGroundDetail(G.map, Q().grass);
  G.world.add(G.groundDetail);
  scene.add(G.world);
  scene.background = new THREE.Color(G.map.fog);
  scene.fog = new THREE.Fog(G.map.fog, 60, 300);
  sun.color.set(G.map.sun);
  hemi.color.set(G.map.sky);
  const groundCol = G.map.theme === 'snow' ? 0x9fb4c8 : G.map.theme === 'canyon' ? 0x9a6a44 : G.map.theme === 'factory' ? 0x5a5550 : 0x6a5a3a;
  hemi.groundColor.set(groundCol);
  // image-based lighting from this map's sky, so glossy skins and metal reflect it
  G.envRT?.dispose();
  G.envRT = M.makeEnvMap(renderer, G.map.sky, G.map.fog, groundCol, SUN_DIR);
  scene.environment = G.envRT.texture;
  scene.environmentIntensity = 0.55;

  pickupGroup.clear();
  G.pickupMeshes = G.map.pickups.map(pk => {
    const mesh = pk.kind === 'ammo' ? M.buildAmmoBox() : M.buildNadePickup();
    mesh.position.set(pk.x, pk.y + 0.55, pk.z);
    mesh.userData.baseY = pk.y + 0.55;
    pickupGroup.add(mesh);
    return mesh;
  });
  buildMinimapBase();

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
function makeNameTag(info, ready = true) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const text = ready ? info.name : '💤 ' + info.name;
  g.font = 'bold 34px Nunito, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.strokeText(text, 128, 44, 250);
  g.fillStyle = ready ? teamColor(info) : '#9fdcff';
  g.fillText(text, 128, 44, 250);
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
  const p = { info, buf: [], alive: false, hp: 100, wslot: 0, mesh: null, tag: null, pos: null, prot: false, gold: false,
    ready: info.ready !== false, hidden: false, bubble: null, speed: 0, lastFx: 0 };
  G.players.set(info.id, p);
  if (info.id !== G.myId) {
    p.mesh = M.buildCharacter({ char: info.char, color: info.color, hat: info.hat, team: isTeams() ? info.team : -1, variant: info.id });
    M.setPotatoGun(p.mesh, info.weapon);
    p.mesh.visible = false;
    // shimmering bubble while they're still on the "click to play" screen (can't be hurt yet)
    p.bubble = M.buildBubble();
    p.bubble.position.y = 0.78;
    p.bubble.visible = false;
    p.mesh.add(p.bubble);
    scene.add(p.mesh);
  }
}

// name tags need my team, so build them lazily once it's known
function ensureTag(p) {
  if (!p.mesh || myTeam() === undefined) return;
  if (p.tag && p.tagReady === p.ready) return;
  if (p.tag) { scene.remove(p.tag); p.tag.material.map.dispose(); p.tag.material.dispose(); }
  p.tag = makeNameTag(p.info, p.ready);
  p.tagReady = p.ready;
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

// Snapshot clock. Each snapshot carries the server time it was taken (st). We keep
//   clk = the largest (st - arrival) seen, i.e. the offset measured over the fastest delivery,
// let it drift down slowly so it can follow clock drift, and track how late snapshots usually
// arrive (jitter). Remote players are drawn at serverNow - interpDelay, where the delay is just
// big enough to always have two snapshots to blend between.
function syncClock(st) {
  const t = nowMs();
  const sample = st - t;
  if (G.clk === null || Math.abs(sample - G.clk) > 1500) { G.clk = sample; G.jitter = 0; }
  else {
    G.clk = Math.max(sample, G.clk - (t - G.clkAt) * 0.002);
    G.jitter += (Math.min(250, G.clk - sample) - G.jitter) * 0.08;
  }
  G.clkAt = t;
  if (G.lastSnapSt) G.snapGap += (clamp(st - G.lastSnapSt, 10, 200) - G.snapGap) * 0.1;
  G.lastSnapSt = st;
}
const serverNow = () => nowMs() + (G.clk ?? 0);
function targetInterpDelay() { return clamp(G.snapGap * 1.6 + G.jitter * 1.8 + 8, 45, 250); }

function onSnap(m) {
  if (isNum(m.st)) syncClock(m.st);
  const t = isNum(m.st) ? m.st : serverNow();
  for (const a of m.pl) {
    const [id, x, y, z, ya, pi, hp, alive, ws, sh, prot, gold, ready = 1, hidden = 0] = a;
    if (id === G.myId) {
      me.hp = hp; me.shield = sh; me.protected = !!prot;
      if (!!hidden !== me.hidden) { me.hidden = !!hidden; onHiddenChange(); }
      continue;
    }
    const p = G.players.get(id);
    if (!p) continue;
    const last = p.buf[p.buf.length - 1];
    if (!last || t > last.t) { // skip out-of-order or duplicate snapshots
      // a respawn or teleport: don't slide across the map, jump there
      if (last && Math.hypot(x - last.x, z - last.z) > 8) p.buf.length = 0;
      p.buf.push({ t, x, y, z, ya, pi });
      if (p.buf.length > 40) p.buf.shift();
    }
    if (!p.pos) p.pos = { x, y, z, ya, pi };
    p.alive = !!alive; p.hp = hp; p.wslot = ws; p.prot = !!prot; p.gold = !!gold;
    p.ready = !!ready; p.hidden = !!hidden;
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
  G.endsAt = nowMs() + m.tl * 1000;
  G.hill = m.hill || null;
}

function lerpSnap(a, c, f) {
  let dy = c.ya - a.ya;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  return { x: a.x + (c.x - a.x) * f, y: a.y + (c.y - a.y) * f, z: a.z + (c.z - a.z) * f, ya: a.ya + dy * f, pi: a.pi + (c.pi - a.pi) * f };
}
// Where a remote player was at server time rt: blend the two snapshots around it, or
// carry on along the last movement for a moment if the next snapshot is late.
function sampleBuf(b, rt) {
  if (rt <= b[0].t) return { ...b[0] };
  const n = b.length;
  if (rt >= b[n - 1].t) {
    if (n < 2) return { ...b[n - 1] };
    const a = b[n - 2], c = b[n - 1];
    const ahead = Math.min(rt - c.t, 100); // extrapolate at most 100 ms
    const f = 1 + ahead / Math.max(1, c.t - a.t);
    const s = lerpSnap(a, c, f);
    s.y = Math.max(s.y, Math.min(a.y, c.y)); // never push them through the floor
    return s;
  }
  for (let i = n - 2; i >= 0; i--) {
    if (b[i].t <= rt) return lerpSnap(b[i], b[i + 1], (rt - b[i].t) / Math.max(1, b[i + 1].t - b[i].t));
  }
  return { ...b[0] };
}
// The server time we're currently showing other players at (sent with shots for lag compensation)
const renderTime = () => serverNow() - G.interpDelay;

function interpolatePlayers(dt) {
  const now = nowMs();
  // ease the delay toward its target so the view never jumps in time
  G.interpDelay += (targetInterpDelay() - G.interpDelay) * Math.min(1, dt * 2);
  const rt = renderTime();
  for (const p of G.players.values()) {
    if (!p.mesh) continue;
    const b = p.buf;
    if (b.length) {
      const s = sampleBuf(b, rt);
      const prev = p.pos;
      p.pos = { ...s };
      const step = prev ? Math.hypot(s.x - prev.x, s.z - prev.z) : 0;
      // smoothed speed drives the walk animation
      p.speed += (Math.min(12, step / Math.max(dt, 0.001)) - p.speed) * Math.min(1, dt * 10);
      const moving = p.speed > 0.4;
      p.mesh.position.set(s.x, s.y, s.z);
      p.mesh.rotation.y = s.ya;
      p.mesh.userData.gunPivot.rotation.x = s.pi;
      const body = p.mesh.userData.body;
      const wob = moving ? Math.sin(now / 70 + p.info.id) * 0.04 : Math.sin(now / 600 + p.info.id) * 0.008; // idle breathing
      body.scale.set(1 - wob * 0.5, 1 + wob * 0.8, 1 - wob * 0.5);
      M.animateCharacter(p.mesh, now, dt, p.speed);
      // rustle when a visible spud brushes through a bush near us
      if (moving && p.pos && G.map.hides.length && Math.random() < dt * 3) {
        const hi = hideAt(G.map.hides, s.x, s.y, s.z);
        if (hi >= 0) {
          const d = Math.hypot(s.x - me.x, s.z - me.z);
          if (d < 14) A.playRustle(0.18 * (1 - d / 14));
          if (G.hideMeshes[hi]) G.hideMeshes[hi].userData.shake = 1;
        }
      }
    }
    // unready players get the bubble instead of the spawn-protection blink
    const blink = p.prot && p.ready && Math.floor(now / 120) % 2 === 0;
    p.mesh.visible = p.alive && !!p.pos && !blink;
    if (p.bubble) {
      p.bubble.visible = p.alive && !p.ready;
      if (p.bubble.visible) p.bubble.material.uniforms.time.value = now / 1000;
    }
    M.setPotatoGun(p.mesh, p.wslot === 1 ? 'pistol' : p.info.weapon);
    ensureTag(p);
    if (p.tag) {
      // enemies hiding in a bush lose their name tag unless you're right next to them
      const near = p.pos ? Math.hypot(p.pos.x - me.x, p.pos.z - me.z) < 4 : false;
      const concealed = p.hidden && isEnemy(p) && !near;
      p.tag.visible = p.alive && !!p.pos && !concealed;
      if (p.pos) p.tag.position.set(p.pos.x, p.pos.y + 2.05, p.pos.z);
      p.tag.material.opacity = p.ready ? 1 : 0.65;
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
  me.slipUntil = 0; me.roll = 0;
  resetRecoil();
  if (!isActive()) showClickToPlay();
}

// The "click/tap to play" card. Until the first click after joining, nobody can hurt you.
function showClickToPlay() {
  $('ctpSafe').hidden = G.readySent;
  $('clickToPlay').hidden = false;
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
  me.hidden = false;
  onHiddenChange();
  G.touchActive = false;
  T.setAds(false);
  // your own character falls apart in its own funny way (the death cam shows it)
  const fx = dfx.play(profile.char, profile.color, m.p || [me.x, me.y, me.z], { myDist: 0 });
  A.playDeath(fx.sound, 0);
  const killerName = me.killer ? pname(me.killer) : null;
  const def = deathInfo(profile.char);
  $('deathTitle').textContent = def.title;
  $('deathBy').innerHTML = killerName
    ? `${esc(deathLine(profile.char, '\u0001', 'you')).replace('\u0001', `<b>${esc(killerName)}</b>`)}<br><small>with the ${esc(weaponLabel(m.w))}${m.hd ? ' · headshot' : ''}</small>`
    : m.w === 'fall' ? 'You fell off the world. Oops.' : 'You got yourself. Oops.';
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
  else if (victim && (victim.pos || m.p)) {
    victim.alive = false;
    const pos = m.p || [victim.pos.x, victim.pos.y, victim.pos.z];
    const myDist = Math.hypot(pos[0] - me.x, pos[2] - me.z);
    const fx = dfx.play(victim.info.char, victim.info.color, pos, { killerIsMe: m.k === G.myId, myDist: me.alive ? myDist : 99 });
    A.playDeath(fx.sound, myDist);
    if (fx.screen) setScreenFx(fx.screen);
  }
  if (m.k === G.myId && m.v !== G.myId) {
    A.playKill();
    const line = victim ? deathLine(victim.info.char, 'You', pname(m.v)) : `You got ${pname(m.v)}`;
    centerMsg(`${line}${m.hd ? ' · HEADSHOT' : ''}`);
    scorePop('+10');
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
// Start (or resume) playing: pointer lock on desktop, or a tap on touch screens.
function lock() {
  A.initAudio();
  if (!G.inGame) return;
  if (touchMode()) {
    G.touchActive = true;
    $('clickToPlay').hidden = true;
    $('pause').hidden = true;
    goFullscreen();
    onStarted();
    return;
  }
  // ask for raw mouse input (no OS pointer acceleration) for 1:1 aim; fall back if unsupported
  const plain = () => { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* ignore */ } };
  try {
    const r = canvas.requestPointerLock({ unadjustedMovement: true });
    if (r && r.catch) r.catch(plain); else if (!r) { /* old browsers return undefined and lock anyway */ }
  } catch { plain(); }
}

// The first time the player starts after joining, the server lifts the "not ready" protection.
function onStarted() {
  if (G.readySent) return;
  G.readySent = true;
  send({ t: 'ready' });
  A.playReady();
  if (me.alive) centerMsg('Go! You can now fight (and be fought)');
}

// Phones: go full screen and landscape when the match starts (where the browser allows it)
function goFullscreen() {
  if (document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
    .catch(() => {});
}

let unlockedAt = 0;
function openPause() {
  $('pause').classList.remove('menu-mode');
  $('pauseTitle').textContent = 'Menu';
  $('btnResume').textContent = 'Resume';
  refreshWeaponGrid($('pauseWeapons'));
  renderPauseRoster();
  T.showTouch(false);
  $('pause').hidden = false;
  $('clickToPlay').hidden = true;
}
function closePause() {
  $('pause').hidden = true;
  if (me.alive && G.state === 'playing' && !isActive()) showClickToPlay();
}

document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === canvas;
  if (G.locked) {
    $('clickToPlay').hidden = true;
    $('pause').hidden = true;
    onStarted();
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
  if (!G.locked) { if (me.alive && !touchMode()) lock(); return; }
  if (e.button === 0) { input.mouseDown = true; input.triggerPressed = true; input.triggerAt = nowMs(); }
  if (e.button === 2) input.rightDown = true;
});
document.addEventListener('mouseup', e => {
  if (e.button === 0) input.mouseDown = false;
  if (e.button === 2) input.rightDown = false;
});
document.addEventListener('contextmenu', e => { if (G.inGame) e.preventDefault(); });
document.addEventListener('mousemove', e => {
  if (!G.locked || !me.alive) return;
  // some browsers report a huge bogus jump right after locking or on focus changes: ignore it
  if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return;
  const s = 0.0022 * settings.sens / lookScale();
  applyLook(-e.movementX * s, -e.movementY * s);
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
  T.resetTouch();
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
// phones: the on-screen keyboard's "go" key sends, and tapping away closes the chat
$('chatin').addEventListener('blur', () => {
  if (!G.chatOpen || !touchMode()) return;
  const v = $('chatin').value.trim();
  if (v) send({ t: 'chat', m: v });
  closeChat();
});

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
  // each gun keeps its own cooldown, and a fresh burst starts accurate
  me.slotNext[me.slot] = me.nextFire;
  me.slot = s;
  me.nextFire = me.slotNext[s] || 0;
  me.bloom = 0; me.burst = 0;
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
// Turn the aim direction by small angles (radians) right and up, in view space.
function offsetDir(d, ox, oy) {
  if (!ox && !oy) return d;
  const f = new THREE.Vector3(...d);
  tmpR.set(1, 0, 0).applyQuaternion(camera.quaternion);
  tmpU.set(0, 1, 0).applyQuaternion(camera.quaternion);
  f.addScaledVector(tmpR, Math.tan(ox)).addScaledVector(tmpU, Math.tan(oy)).normalize();
  return [f.x, f.y, f.z];
}
// Where pellet i of n lands inside the spread cone.
// Single bullets: random, weighted toward the middle of the crosshair.
// Shotguns: a fixed, slightly turned pattern (one pellet dead centre, an inner and an outer ring),
// so the same aim always does the same damage.
function pelletOffset(i, n, spread, rot) {
  if (spread <= 0) return [0, 0];
  if (n > 1) {
    if (i === 0) return [0, 0];
    const ring = i % 2 ? 1 : 0.5;
    const a = ((i - 1) / (n - 1)) * Math.PI * 2 + rot + (Math.random() - 0.5) * 0.25;
    const r = spread * ring * (0.88 + Math.random() * 0.12);
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  const a = Math.random() * Math.PI * 2, r = spread * Math.pow(Math.random(), 1.35);
  return [Math.cos(a) * r, Math.sin(a) * r];
}
// How aimed-in you are for accuracy. Scopes only become accurate right at the end of the scope-in.
function aimAmount(w) {
  if (!me.ads) return 0;
  return w.scope ? Math.pow(me.adsT, 3) : me.adsT;
}
// The current cone half-angle in radians (also drives the crosshair size)
function currentSpread() {
  const w = W();
  const a = aimAmount(w);
  let s = w.spread + (w.adsSpread - w.spread) * a;
  s += w.moveSpread * Math.min(1, Math.hypot(me.vx, me.vz) / PLAYER.speed) * (1 - 0.5 * a);
  if (!me.onGround) s += 0.03;
  return s + me.bloom * (1 - 0.5 * a);
}

function muzzleWorld() {
  const v = new THREE.Vector3(me.ads ? 0 : 0.22, me.ads ? -0.1 : -0.2, -0.9);
  return v.applyQuaternion(camera.quaternion).add(camera.position);
}

// ---------------------------------------------------------------- recoil
// Each shot pushes the view up (and a little sideways) on top of where you aim. Automatic guns
// sway in a steady, learnable wave. Pulling the mouse/finger against the kick cancels it, and
// when you stop firing the view settles back where you were aiming.
function resetRecoil() {
  me.recP = me.recY = me.recPendP = me.recPendY = 0;
  me.bloom = 0; me.burst = 0; me.lastShotAt = 0; me.slotNext = [0, 0];
}
function kickRecoil(w) {
  const t = nowMs();
  me.burst = t - me.lastShotAt < w.rate * 1.8 + 60 ? me.burst + 1 : 0;
  me.lastShotAt = t;
  const aim = me.ads ? 0.65 : 1;
  const ramp = Math.min(1, 0.55 + me.burst * 0.15); // the first shots of a burst kick less
  me.recPendP += w.kickV * aim * ramp * (0.92 + Math.random() * 0.16);
  const side = w.auto
    ? Math.sin(me.burst * 0.75 + 0.6) * 0.8 + (Math.random() - 0.5) * 0.4
    : (Math.random() - 0.5) * 1.6;
  me.recPendY += w.kickH * aim * side;
  me.bloom = Math.min(w.bloomMax, me.bloom + w.bloom);
  vm.kick = w.vmKick;
  vm.kickSide = side;
}
function updateRecoil(dt, w) {
  // the kick arrives over a few frames instead of snapping
  const k = Math.min(1, dt * 30);
  const dp = me.recPendP * k, dy = me.recPendY * k;
  me.recPendP -= dp; me.recPendY -= dy;
  me.recP = Math.min(0.35, me.recP + dp);
  me.recY = clamp(me.recY + dy, -0.12, 0.12);
  const resting = nowMs() - me.lastShotAt > w.rate + 70;
  if (resting) {
    const d = Math.exp(-dt * w.recover);
    me.recP *= d; me.recY *= d;
    me.bloom = Math.max(0, me.bloom - w.bloomRec * dt);
  }
}
// Mouse/touch look. Pulling against the recoil first uses up the recoil offset.
function applyLook(dyaw, dpitch) {
  if (dpitch < 0 && me.recP > 0) { const take = Math.min(me.recP, -dpitch); me.recP -= take; dpitch += take; }
  if (dyaw * me.recY < 0) {
    const take = Math.min(Math.abs(me.recY), Math.abs(dyaw));
    me.recY -= Math.sign(me.recY) * take;
    dyaw -= Math.sign(dyaw) * take;
  }
  me.yaw += dyaw;
  me.pitch = clamp(me.pitch + dpitch, -1.5, 1.5);
  vm.swayX += dyaw; vm.swayY += dpitch;
}
// Look sensitivity is scaled by zoom so the same hand movement covers the same part of the screen.
function lookScale() {
  const w = W();
  return me.ads ? 1 + (w.zoom - 1) * me.adsT : 1;
}

function tryFire(catchUp = 0) {
  const t = nowMs();
  const w = W();
  if (!me.alive || G.state !== 'playing' || G.chatOpen) return;
  // semi-auto: a click shortly before the gun is ready still fires (buffered), an old one doesn't
  if (!w.auto && (!input.triggerPressed || t - input.triggerAt > 220)) { input.triggerPressed = false; return; }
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
  // keep an exact fire rate even though we only fire on frames: a shot that was due part-way
  // through the last frame counts from when it was due (at most one frame back)
  const interval = w.rate / (t < me.hotfriesUntil ? 1.5 : 1);
  me.nextFire = Math.max(me.nextFire, t - Math.min(interval, catchUp, 100)) + interval;
  me.protected = false;
  const o = [camera.position.x, camera.position.y, camera.position.z];
  const fwd = aimDir();
  const muzzle = muzzleWorld();

  if (w.kind === 'proj') {
    send({ t: 'rocket', d: fwd.map(r2) });
  } else {
    const spread = currentSpread();
    const rot = Math.random() * Math.PI * 2;
    const boxes = G.map.boxes;
    const ends = [], hits = [], dirs = [];
    for (let i = 0; i < w.pellets; i++) {
      const [ox, oy] = pelletOffset(i, w.pellets, spread, rot);
      const d = offsetDir(fwd, ox, oy).map(v => Math.round(v * 10000) / 10000);
      dirs.push(d);
      let best = raycastMap(o, d, boxes, 300);
      let hit = null;
      for (const p of G.players.values()) {
        if (!p.mesh || !p.alive || !p.pos || !p.ready || !isEnemy(p)) continue;
        const r = rayPlayer(o, d, p.pos.x, p.pos.y, p.pos.z);
        if (r && r.t < best) { best = r.t; hit = { id: p.info.id, hd: r.head, i }; }
      }
      const end = [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
      ends.push(end.map(r2));
      if (hit) {
        hits.push(hit);
        const p = G.players.get(hit.id);
        // juice in the colour of whatever fruit or veg you hit
        const di = p ? deathInfo(p.info.char) : null;
        burst(end, 4, new THREE.Color(di ? di.juice : '#f4e4b8').getHex(), 3, 0.07, 0.5);
        if (p) burst(end, 2, new THREE.Color(charColor(p.info.char, p.info.color)).getHex(), 3, 0.06, 0.5);
      } else if (best < 300) {
        burst(end, 3, 0x9a8a70, 2, 0.06, 0.4);
        if (i < 3) bulletHole(o, d, best);
      }
      if (i < 5) tracer(muzzle, end);
    }
    // the server rewinds the other players to exactly what we saw (rt) and fires from our eye (o)
    send({ t: 'shot', e: ends.slice(0, 4), h: hits, d: dirs, o: o.map(v => Math.round(v * 1000) / 1000), rt: Math.round(renderTime()) });
    // instant hit feedback; the server's confirmation follows a moment later
    // (not on spawn-protected targets: those take no damage)
    const hurtable = hits.filter(h => !G.players.get(h.id)?.prot);
    if (hurtable.length) {
      const hd = hurtable.some(h => h.hd);
      showHitmarker(hd, false);
      A.playHit(hd);
      G.lastHitPredict = t;
    }
  }
  kickRecoil(w);
  if (me.hidden) { me.hidden = false; onHiddenChange(); } // firing gives your bush away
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
    if (!p.mesh || !p.alive || !p.pos || !p.ready || !isEnemy(p)) continue;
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

// Small scorch marks where bullets hit the level (oldest are recycled)
const holes = [];
const holeMat = new THREE.MeshBasicMaterial({ color: 0x1a120a, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: M.softTexture() });
const holeGeo = new THREE.PlaneGeometry(0.16, 0.16);
function bulletHole(o, d, t) {
  // find which box face we hit to orient the mark
  let bestT = Infinity, bestB = null;
  for (const b of G.map.boxes) {
    const bt = rayBox(o[0], o[1], o[2], d[0], d[1], d[2], b);
    if (bt < bestT) { bestT = bt; bestB = b; }
  }
  if (!bestB || Math.abs(bestT - t) > 0.05) return;
  const p = new THREE.Vector3(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
  const eps = 0.02, n = new THREE.Vector3();
  if (Math.abs(p.x - bestB[0]) < eps) n.set(-1, 0, 0); else if (Math.abs(p.x - bestB[3]) < eps) n.set(1, 0, 0);
  else if (Math.abs(p.y - bestB[1]) < eps) n.set(0, -1, 0); else if (Math.abs(p.y - bestB[4]) < eps) n.set(0, 1, 0);
  else if (Math.abs(p.z - bestB[2]) < eps) n.set(0, 0, -1); else n.set(0, 0, 1);
  let m = holes.length >= 40 ? holes.shift() : new THREE.Mesh(holeGeo, holeMat);
  m.position.copy(p).addScaledVector(n, 0.01);
  m.lookAt(p.clone().add(n));
  m.rotation.z = Math.random() * 6;
  m.scale.setScalar(0.7 + Math.random() * 0.6);
  scene.add(m);
  holes.push(m);
}

// ---------------------------------------------------------------- viewmodel
const vm = { gun: null, key: null, kick: 0, kickSide: 0, swayX: 0, swayY: 0, flash: null, flashUntil: 0 };
{
  const fm = new THREE.MeshBasicMaterial({ map: M.flashTexture(), color: 0xffe0a0, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  vm.flash = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), fm);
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
  // sway: the gun trails a little behind fast turns (much less when aiming down sights)
  const sway = 1 - me.adsT * 0.85;
  pos.x += clamp(vm.swayX, -0.4, 0.4) * 0.08 * sway;
  pos.y -= clamp(vm.swayY, -0.4, 0.4) * 0.08 * sway;
  vm.swayX *= Math.exp(-dt * 12); vm.swayY *= Math.exp(-dt * 12);
  let rx = vm.kick * 0.12, ry = vm.kick * vm.kickSide * 0.03, rz = -vm.kick * vm.kickSide * 0.05;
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

const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });

// Camera-facing sprite effects (fireballs, smoke, flashes)
function spriteFx(pos, { color = 0xffffff, size = 1, grow = 2, life = 0.5, flash = false, rise = 0, opacity = 1 } = {}) {
  if (fxList.length > 400 * Q().fx) return;
  const mat = new THREE.SpriteMaterial({ map: flash ? M.flashTexture() : M.puffTexture(), color, transparent: true, depthWrite: false, opacity,
    blending: flash ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(mat);
  s.position.set(pos[0], pos[1], pos[2]);
  s.scale.setScalar(size);
  s.material.rotation = Math.random() * Math.PI * 2;
  scene.add(s);
  fxList.push({ m: s, life, max: life, kind: 'sprite', size, grow, rise, opacity });
}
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
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  sphere.position.set(x, y, z);
  scene.add(sphere);
  fxList.push({ m: sphere, life: 0.35, max: 0.35, kind: 'boom', r: m.r });
  // fireball, then rolling smoke
  for (let i = 0; i < 6; i++) {
    spriteFx([x + (Math.random() - 0.5) * 1.2, y + 0.3 + Math.random() * 0.8, z + (Math.random() - 0.5) * 1.2],
      { color: 0xffb060, size: m.r * 0.55, grow: 1.6, life: 0.35 + Math.random() * 0.2, flash: true });
  }
  for (let i = 0; i < 7; i++) {
    spriteFx([x + (Math.random() - 0.5) * 2, y + 0.5 + Math.random(), z + (Math.random() - 0.5) * 2],
      { color: 0x5a524a, size: m.r * 0.5, grow: 2.2, life: 1.4 + Math.random() * 0.8, rise: 1.2, opacity: 0.75 });
  }
  // shockwave ring on the ground
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y + 0.1, z);
  scene.add(ring);
  fxList.push({ m: ring, life: 0.4, max: 0.4, kind: 'ring', r: m.r * 1.4 });
  burst([x, y, z], 14, 0xff7a2a, 9, 0.2, 0.7, { g: 4 });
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
  p.lastFx = nowMs(); // shows up on the minimap for a moment
  const dist = Math.hypot(p.pos.x - me.x, p.pos.y - me.y, p.pos.z - me.z);
  if (m.w === 'melee') { A.playMelee(); return; }
  A.playShot(m.w, dist);
  const yaw = p.pos.ya;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const muzzle = new THREE.Vector3(p.pos.x + fx * 0.9 + Math.cos(yaw) * 0.4, p.pos.y + 0.8, p.pos.z + fz * 0.9 - Math.sin(yaw) * 0.4);
  if (dist < 60) {
    muzzleFlash(muzzle, false);
    spriteFx([muzzle.x, muzzle.y, muzzle.z], { color: 0xffd08a, size: 0.5, grow: 0.5, life: 0.06, flash: true });
  }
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
      f.m.material.opacity = 0.6 * k;
      f.m.material.color.setHSL(0.08 * k, 1, 0.5 + 0.2 * k);
    } else if (f.kind === 'sprite') {
      const s = f.size * (1 + (1 - k) * f.grow);
      f.m.scale.set(s, s, 1);
      f.m.position.y += f.rise * dt;
      f.m.material.opacity = f.opacity * Math.min(1, k * 1.8);
    } else if (f.kind === 'ring') {
      f.m.scale.setScalar(0.5 + (1 - k) * f.r);
      f.m.material.opacity = 0.8 * k;
    }
    if (f.life <= 0) {
      scene.remove(f.m);
      if (f.kind !== 'p') { f.m.material.dispose(); if (f.kind === 'boom' || f.kind === 'ring') f.m.geometry.dispose(); }
      fxList.splice(i, 1);
    }
  }
  flashLight.intensity *= Math.exp(-dt * 30);
}

// ---------------------------------------------------------------- HUD
// We already showed a hitmarker when we fired; the server's word upgrades it (headshot, kill)
// and only plays a sound again if this hit wasn't predicted (a grenade, a rocket, a late pellet).
function onHitConfirm(m) {
  const predicted = nowMs() - G.lastHitPredict < 350;
  if (m.k || !predicted) { showHitmarker(m.hd, m.k); A.playHit(m.hd); }
  else if (m.hd) showHitmarker(true, false);
}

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

// Full-screen gags from funny kills: onion tears, citrus squirt, spicy heat, jackfruit stink
let screenFxTimer = 0;
const SCREEN_FX_TEXT = { tears: '😭 Onion tears!', citrus: '🍋 Juice in your eye!', spicy: '🌶️ Spicy!', stink: '🤢 What is that smell?!' };
function setScreenFx(kind) {
  const el = $('screenfx');
  clearTimeout(screenFxTimer);
  el.className = kind || '';
  el.dataset.text = kind ? SCREEN_FX_TEXT[kind] || '' : '';
  if (kind) screenFxTimer = setTimeout(() => { el.className = ''; el.dataset.text = ''; }, 2800);
}

// "+10" floating up from the crosshair
function scorePop(text) {
  const el = document.createElement('div');
  el.className = 'scorepop';
  el.textContent = text;
  $('hud').appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

// Entering or leaving cover in a bush (the server decides when you're hidden)
function onHiddenChange() {
  $('hiddenBadge').hidden = !me.hidden;
  $('leafVignette').classList.toggle('on', me.hidden);
  if (me.hidden) A.playRustle(0.3);
}

// ---------------------------------------------------------------- minimap
// Top-down radar that turns with you. Teammates always show; enemies blip when they fire
// (unless they're hiding in a bush).
const MM = { base: null, scale: 4, size: 0 };
function buildMinimapBase() {
  const map = G.map;
  const s = MM.scale, ext = map.size + 1;
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(ext * 2 * s);
  const g = c.getContext('2d');
  const floor = { farm: '#5f8f3f', factory: '#7d7871', town: '#8e877b', canyon: '#cfa56c', snow: '#dfe9f2' }[map.theme] || '#6a8a4a';
  g.fillStyle = floor;
  g.fillRect(0, 0, c.width, c.height);
  const X = x => (x + ext) * s, Z = z => (z + ext) * s;
  const boxes = [...map.boxes].filter(b => b[4] > 0.05).sort((a, b) => a[4] - b[4]);
  for (const b of boxes) {
    const h = b[4];
    const l = Math.max(0.12, 0.55 - h * 0.05);
    g.fillStyle = `rgba(20,14,8,${h < 1.3 ? 0.35 : 0.55})`;
    g.fillRect(X(b[0]), Z(b[2]), (b[3] - b[0]) * s, (b[5] - b[2]) * s);
    g.fillStyle = `rgba(255,240,215,${l * 0.35})`;
    g.fillRect(X(b[0]) + 1, Z(b[2]) + 1, Math.max(0, (b[3] - b[0]) * s - 2), Math.max(0, (b[5] - b[2]) * s - 2));
  }
  for (const h of map.hides) {
    g.fillStyle = h.kind === 'steam' ? 'rgba(240,240,240,0.7)' : h.kind === 'snowbush' ? 'rgba(60,120,80,0.85)' : h.kind === 'brush' ? 'rgba(150,120,60,0.85)' : 'rgba(40,120,40,0.85)';
    g.beginPath();
    if (h.round) g.ellipse(X(h.x), Z(h.z), h.w / 2 * s, h.d / 2 * s, 0, 0, 7);
    else g.rect(X(h.x - h.w / 2), Z(h.z - h.d / 2), h.w * s, h.d * s);
    g.fill();
  }
  for (const p of map.pickups) {
    g.fillStyle = p.kind === 'ammo' ? '#9be36b' : '#ff9a4a';
    g.beginPath(); g.arc(X(p.x), Z(p.z), 2.5, 0, 7); g.fill();
  }
  MM.base = c;
  MM.ext = ext;
}

function drawMinimap() {
  const cv = $('minimap');
  if (!MM.base || cv.offsetParent === null) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(cv.clientWidth * dpr);
  if (cv.width !== W) { cv.width = cv.height = W; }
  const g = cv.getContext('2d');
  const R = W / 2, range = 34, k = R / range; // pixels per metre on screen
  g.clearRect(0, 0, W, W);
  g.save();
  g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip();
  g.fillStyle = 'rgba(20,12,6,0.6)'; g.fillRect(0, 0, W, W);
  g.translate(R, R);
  g.rotate(me.yaw);
  const s = k / MM.scale;
  g.globalAlpha = 0.92;
  g.drawImage(MM.base, (-me.x - MM.ext) * k, (-me.z - MM.ext) * k, MM.base.width * s, MM.base.height * s);
  g.globalAlpha = 1;
  // hot spot zone
  if (G.mode === 'hill' && G.hill) {
    const h = G.map.hills[G.hill[0]];
    g.strokeStyle = '#f5b335'; g.lineWidth = 2 * dpr;
    g.beginPath(); g.arc((h[0] - me.x) * k, (h[2] - me.z) * k, 4 * k, 0, 7); g.stroke();
  }
  const t = nowMs();
  for (const p of G.players.values()) {
    if (!p.mesh || !p.alive || !p.pos) continue;
    const friend = !isEnemy(p);
    const recent = t - p.lastFx < 2500;
    if (!friend && (!recent || p.hidden)) continue;
    const x = (p.pos.x - me.x) * k, z = (p.pos.z - me.z) * k;
    g.fillStyle = friend ? '#5aa8ff' : `rgba(255,70,50,${1 - (t - p.lastFx) / 2500})`;
    g.beginPath(); g.arc(x, z, 3.5 * dpr, 0, 7); g.fill();
  }
  g.restore();
  // me: an arrow in the middle pointing up
  g.fillStyle = me.hidden ? '#7dff9a' : '#ffd36a';
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1.5 * dpr;
  g.beginPath(); g.moveTo(R, R - 7 * dpr); g.lineTo(R + 5 * dpr, R + 5 * dpr); g.lineTo(R, R + 2 * dpr); g.lineTo(R - 5 * dpr, R + 5 * dpr); g.closePath();
  g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,220,160,0.4)'; g.lineWidth = 2 * dpr;
  g.beginPath(); g.arc(R, R, R - 1.5 * dpr, 0, 7); g.stroke();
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
    const joining = !mine && p && !p.ready;
    return `<li class="${mine ? 'me' : ''}${dead ? ' dead' : ''}${team ? ' team' : ''}"${team}>
      <span class="rk">${n + 1}</span><span class="dot" style="background:${charColor(i.char, i.color)}" title="${esc(charDef(i.char).name)}"></span>
      <span class="nm">${esc(i.name)}${i.bot ? '<small>bot</small>' : ''}${joining ? '<small class="joining">joining</small>' : ''}</span><span class="sc">${i.score}</span></li>`;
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

// Slow ambient motion: drifting clouds, floating motes, swaying bushes and steam
function animateWorld(dt) {
  const t = nowMs();
  if (G.clouds) G.clouds.rotation.y += dt * 0.004;
  if (G.ambient) M.animateAmbient(G.ambient, t, dt);
  // the bush you're standing in turns see-through so you can still aim out of it
  G.myHide = G.inGame && me.alive && G.map ? hideAt(G.map.hides, me.x, me.y, me.z) : -1;
  G.hideMeshes.forEach((h, i) => {
    M.animateHide(h, t, dt, i === G.myHide);
    const sh = h.userData.shake || 0;
    if (sh > 0) { h.rotation.x = Math.sin(t / 30) * 0.03 * sh; h.userData.shake = Math.max(0, sh - dt * 3); }
  });
  dfx.update(dt);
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
  if (me.protected && me.alive) perks.push(G.readySent ? 'Spawn protected' : 'Safe until you start');
  $('perks').textContent = perks.join(' · ');

  // low health: red pulse and a heartbeat
  const low = me.alive && hp <= 30;
  $('lowhp').classList.toggle('on', low);
  if (low && t > me.heartAt) { me.heartAt = t + 900; A.playHeartbeat(); }

  drawMinimap();

  // touch controls only while actually playing; a rotate hint for portrait phones
  T.showTouch(G.inGame && touchMode() && G.touchActive && me.alive && G.state === 'playing' && $('pause').hidden && !G.chatOpen);
  $('rotateHint').hidden = !(touchMode() && G.inGame && document.body.classList.contains('portrait') && !G.rotateDismissed);

  // crosshair
  const scoped = w.scope && me.adsT > 0.85 && me.alive;
  $('scope').hidden = !scoped;
  const ch = $('crosshair');
  ch.style.display = scoped || !me.alive ? 'none' : '';
  // crosshair turns red over an enemy you can hurt
  let over = false;
  if (me.alive && G.map) {
    const o = [camera.position.x, camera.position.y, camera.position.z], d = aimDir();
    const wall = raycastMap(o, d, G.map.boxes, 120);
    for (const p of G.players.values()) {
      if (!p.mesh || !p.alive || !p.pos || !p.ready || !isEnemy(p)) continue;
      const r = rayPlayer(o, d, p.pos.x, p.pos.y, p.pos.z);
      if (r && r.t < wall) { over = true; break; }
    }
  }
  ch.classList.toggle('enemy', over);
  G.overEnemy = over;
  // the gap is exactly the edge of the spread cone on screen
  const target = 3 + Math.tan(currentSpread()) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (window.innerHeight / 2);
  crossGap += (target - crossGap) * Math.min(1, dt * 25);
  const gap = crossGap;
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

let crossGap = 8;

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

    const touching = touchMode() && G.touchActive && !G.chatOpen;
    const tc = T.touch;
    me.ads = ((input.rightDown && G.locked) || (touching && tc.ads)) && !me.reloadingUntil;
    me.adsT = clamp(me.adsT + (me.ads ? dt : -dt) / (w.adsTime || 0.15), 0, 1);
    updateRecoil(dt, w);

    // touch look: drag distance in pixels -> radians (a little slower over an enemy = gentle aim assist)
    if (touching) {
      const { dx, dy, pressed } = T.consumeTouch();
      const s = 0.0052 * settings.touchSens / lookScale() * (G.overEnemy ? 0.6 : 1);
      if (dx || dy) applyLook(-dx * s, -dy * s);
      if (pressed) { input.triggerPressed = true; input.triggerAt = nowMs(); }
    } else T.consumeTouch();

    // movement: keyboard, or the touch joystick (analog)
    const k = input.keys;
    let f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0);
    let s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    if (touching && (tc.moveX || tc.moveY)) { f = -tc.moveY; s = tc.moveX; }
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    const rx = Math.cos(me.yaw), rz = -Math.sin(me.yaw);
    let mx = fx * f + rx * s, mz = fz * f + rz * s;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const speed = PLAYER.speed * w.speed * (t < me.goldenUntil ? 1.25 : 1) * (me.ads ? 0.7 : 1);
    const slipping = t < me.slipUntil;
    const accel = slipping ? 0.4 : me.onGround ? 14 : 2.5;
    const blend = Math.min(1, accel * dt);
    if (me.onGround || ml > 0) {
      me.vx += (mx * speed - me.vx) * blend;
      me.vz += (mz * speed - me.vz) * blend;
    }
    if ((k.Space || (touching && tc.jump)) && me.onGround && !slipping) { me.vy = PLAYER.jump; me.onGround = false; A.playJump(); }

    // banana peels: step on one and whee!
    if (me.onGround && !slipping && Math.hypot(me.vx, me.vz) > 1.5) {
      const peel = dfx.slipCheck(me.x, me.y, me.z, t);
      if (peel) {
        const sp = Math.hypot(me.vx, me.vz);
        me.vx = me.vx / sp * 10.5; me.vz = me.vz / sp * 10.5; me.vy = 3.5;
        me.slipUntil = t + 1100;
        me.slipDir = Math.random() < 0.5 ? -1 : 1;
        A.playSlip();
        centerMsg('Whoa! Banana peel!');
      }
    }

    me.fallV = me.vy;
    moveBody(me, dt, boxes, PLAYER);
    // dust puff and a little camera dip when landing from a height
    if (me.onGround && !me.wasGround && me.fallV < -9) {
      burst([me.x, me.y + 0.05, me.z], 8, G.map.theme === 'snow' ? 0xffffff : 0xb8a07a, 2.5, 0.12, 0.6, { up: 0.2, g: 3 });
      me.camY -= Math.min(0.25, -me.fallV * 0.015);
    }
    me.wasGround = me.onGround;

    // camera first, so a shot this frame goes exactly where the crosshair is right now
    me.camY += (me.y - me.camY) * Math.min(1, dt * 18);
    if (Math.abs(me.y - me.camY) > 1) me.camY = me.y;
    camera.position.set(me.x, me.camY + PLAYER.eye, me.z);
    // slipping on a peel: the view rolls and spins
    if (t < me.slipUntil) {
      const p = 1 - (me.slipUntil - t) / 1100;
      me.roll = Math.sin(p * Math.PI) * 0.45 * me.slipDir;
      me.yaw += dt * 5 * me.slipDir * Math.sin(p * Math.PI);
    } else me.roll *= Math.exp(-dt * 10);
    camera.rotation.set(clamp(me.pitch + me.recP, -1.55, 1.55), me.yaw + me.recY, me.roll);
    const zoom = 1 + (w.zoom - 1) * me.adsT;
    camera.fov = settings.fov / zoom;
    camera.updateMatrixWorld();

    if (input.mouseDown || input.triggerPressed || (touching && tc.fire)) {
      // on a slow frame a fast automatic can owe more than one shot: fire them (up to 3)
      for (let n = 0; n < 3; n++) {
        const before = me.nextFire;
        tryFire(G.frameMs);
        if (me.nextFire === before || !W().auto || nowMs() < me.nextFire) break;
      }
    }

    if (t - me.lastSend > 1000 / SEND_RATE) {
      me.lastSend = t;
      send({ t: 'st', p: [r2(me.x), r2(me.y), r2(me.z)], ya: r2(me.yaw + me.recY), pi: r2(clamp(me.pitch + me.recP, -1.55, 1.55)), ws: me.slot });
    }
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
    const bob = Math.sin(t / 400 + m.position.x) * 0.12;
    m.position.y = m.userData.baseY + bob;
    // the glow ring stays on the floor and pulses
    for (const c of m.children) if (c.userData.ring) { c.position.y = -0.5 - bob; c.material.opacity = 0.3 + Math.sin(t / 250) * 0.15; }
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
  const frameMs = t - lastT;
  const dt = Math.min(0.05, frameMs / 1000);
  lastT = t;
  renderPreview(t);
  if (!G.inGame) { if (!$('menu').hidden) renderMenuBackdrop(t, dt); return; }
  if (!G.map) return;
  G.frameMs = Math.min(frameMs, 250);
  if (!document.hidden) adaptResolution(frameMs, dt);
  updateLocal(dt);
  interpolatePlayers(dt);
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
