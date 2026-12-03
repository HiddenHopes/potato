// Touch controls for phones and tablets: a floating joystick on the left, drag anywhere on the
// right to look around, and on-screen buttons for shooting, aiming, jumping and the rest.
// Uses Pointer Events, so several fingers work at once (move + look + shoot).

export const touch = {
  moveX: 0, moveY: 0,       // joystick, -1..1 (moveY < 0 = forward)
  lookDX: 0, lookDY: 0,     // look drag accumulated since the last frame, in pixels
  fire: false, firePressed: false, // trigger held / pressed this frame (for semi-auto guns)
  ads: false, jump: false,
};

export function isTouchDevice() {
  return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 1;
}

const BUTTONS = [
  // id, label, side, extra class
  ['fire', '<b>FIRE</b>', 'r', 'big'],
  ['fireL', '<b>FIRE</b>', 'l', 'mid'],
  ['jump', '⤒<small>Jump</small>', 'r', 'mid'],
  ['ads', '◎<small>Aim</small>', 'r', ''],
  ['reload', '⟳<small>Reload</small>', 'r', ''],
  ['swap', '⇄<small>Swap</small>', 'r', ''],
  ['nade', '🥔<small>Throw</small>', 'r', ''],
  ['melee', '🔪<small>Melee</small>', 'r', ''],
];
const TOP = [['pause', '☰', 'Menu'], ['board', '🏆', 'Scores'], ['chat', '💬', 'Chat']];

let el = null;
const stick = { id: null, x: 0, y: 0 };
const looks = new Map(); // pointerId -> last position
const fireIds = new Set();
const R = 58; // joystick radius in px
// keep getting a finger's moves even when it slides off the control (a finger lifted already throws)
const capture = (target, id) => { try { target.setPointerCapture(id); } catch { /* pointer already gone */ } };

export function initTouch(container, on) {
  el = container;
  el.innerHTML = `
    <div class="tzone tleft"></div><div class="tzone tright"></div>
    <div class="tstick" hidden><div class="tknob"></div></div>
    <div class="ttop">${TOP.map(([id, icon, label]) => `<button class="tbtn tsmall" data-b="${id}" aria-label="${label}">${icon}</button>`).join('')}</div>
    ${BUTTONS.map(([id, label, side, cls]) => `<button class="tbtn t-${id} ${cls}" data-b="${id}" data-side="${side}">${label}</button>`).join('')}`;
  const stickEl = el.querySelector('.tstick'), knob = el.querySelector('.tknob');
  const stop = e => { e.preventDefault(); e.stopPropagation(); };

  // left half: floating joystick that appears where the thumb lands
  const left = el.querySelector('.tleft');
  left.addEventListener('pointerdown', e => {
    stop(e);
    if (stick.id !== null) return;
    stick.id = e.pointerId; stick.x = e.clientX; stick.y = e.clientY;
    capture(left, e.pointerId);
    stickEl.hidden = false;
    stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px';
    knob.style.transform = 'translate(-50%, -50%)';
  });
  left.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return;
    stop(e);
    let dx = e.clientX - stick.x, dy = e.clientY - stick.y;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      // drag the base along so the stick never "runs out"
      stick.x += dx * (1 - R / d); stick.y += dy * (1 - R / d);
      dx = e.clientX - stick.x; dy = e.clientY - stick.y;
      stickEl.style.left = stick.x + 'px'; stickEl.style.top = stick.y + 'px';
    }
    touch.moveX = dx / R; touch.moveY = dy / R;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const endStick = e => {
    if (e.pointerId !== stick.id) return;
    stick.id = null; touch.moveX = touch.moveY = 0;
    stickEl.hidden = true;
  };
  left.addEventListener('pointerup', endStick);
  left.addEventListener('pointercancel', endStick);

  // right half: drag to look
  const right = el.querySelector('.tright');
  const lookStart = (e, target) => { looks.set(e.pointerId, [e.clientX, e.clientY]); capture(target, e.pointerId); };
  const lookMove = e => {
    const last = looks.get(e.pointerId);
    if (!last) return;
    touch.lookDX += e.clientX - last[0];
    touch.lookDY += e.clientY - last[1];
    last[0] = e.clientX; last[1] = e.clientY;
  };
  const lookEnd = e => looks.delete(e.pointerId);
  right.addEventListener('pointerdown', e => { stop(e); lookStart(e, right); });
  right.addEventListener('pointermove', e => { stop(e); lookMove(e); });
  right.addEventListener('pointerup', lookEnd);
  right.addEventListener('pointercancel', lookEnd);

  // buttons
  for (const b of el.querySelectorAll('.tbtn')) {
    const id = b.dataset.b;
    b.addEventListener('pointerdown', e => {
      stop(e);
      b.classList.add('down');
      capture(b, e.pointerId);
      if (id === 'fire' || id === 'fireL') {
        // the fire button also steers the view while held, like most mobile shooters
        fireIds.add(e.pointerId);
        touch.fire = true; touch.firePressed = true;
        if (id === 'fire') lookStart(e, b);
      } else if (id === 'jump') touch.jump = true;
      else if (id === 'ads') { touch.ads = !touch.ads; b.classList.toggle('on', touch.ads); }
      else on.action?.(id);
      navigator.vibrate?.(8);
    });
    b.addEventListener('pointermove', e => { if (id === 'fire') { stop(e); lookMove(e); } });
    const up = e => {
      b.classList.remove('down');
      if (id === 'fire' || id === 'fireL') {
        fireIds.delete(e.pointerId);
        touch.fire = fireIds.size > 0;
        lookEnd(e);
      } else if (id === 'jump') touch.jump = false;
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  el.addEventListener('contextmenu', e => e.preventDefault());
}

// Called once per frame by the game after reading the inputs.
export function consumeTouch() {
  const dx = touch.lookDX, dy = touch.lookDY;
  touch.lookDX = touch.lookDY = 0;
  const pressed = touch.firePressed;
  touch.firePressed = false;
  return { dx, dy, pressed };
}

// Drop every held input (when pausing, dying or hiding the controls).
export function resetTouch() {
  stick.id = null;
  looks.clear();
  fireIds.clear();
  Object.assign(touch, { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, fire: false, firePressed: false, jump: false });
  if (el) {
    el.querySelector('.tstick').hidden = true;
    for (const b of el.querySelectorAll('.tbtn.down')) b.classList.remove('down');
  }
}

export function setAds(on) {
  touch.ads = on;
  el?.querySelector('.t-ads')?.classList.toggle('on', on);
}

export function showTouch(visible) {
  if (!el) return;
  if (el.hidden === !visible) return;
  el.hidden = !visible;
  if (!visible) resetTouch();
}
