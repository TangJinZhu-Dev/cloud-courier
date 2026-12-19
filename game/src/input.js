// Keyboard and mouse input.
//   W / S ........................... throttle up / down
//   ArrowUp / ArrowDown ............. pitch up / down
//   A / D or ArrowLeft / ArrowRight .. bank left / right (the plane turns with bank)
//   Mouse: move left/right to bank, up/down to pitch (optional steering)
//   Space / Enter ................... confirm (start, restart)
//   P / Esc ......................... pause
// One-shot presses (confirm, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const THROTTLE_UP = new Set(['KeyW']);
const THROTTLE_DOWN = new Set(['KeyS']);
const PITCH_UP = new Set(['ArrowUp']);
const PITCH_DOWN = new Set(['ArrowDown']);
const BANK_LEFT = new Set(['ArrowLeft', 'KeyA']);
const BANK_RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let throttleUp = false;
  let throttleDown = false;
  let pitchUp = false;
  let pitchDown = false;
  let bankLeft = false;
  let bankRight = false;
  let actions = 0;
  // Mouse steering: -1..1 in each axis, 0 when the pointer is centred or idle.
  let mouseX = 0;
  let mouseY = 0;
  let mouseActive = false;
  let mouseTimer = 0;

  window.addEventListener('keydown', (event) => {
    if (THROTTLE_UP.has(event.code)) throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = true;
    else if (PITCH_UP.has(event.code)) pitchUp = true;
    else if (PITCH_DOWN.has(event.code)) pitchDown = true;
    else if (BANK_LEFT.has(event.code)) bankLeft = true;
    else if (BANK_RIGHT.has(event.code)) bankRight = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (THROTTLE_UP.has(event.code)) throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = false;
    else if (PITCH_UP.has(event.code)) pitchUp = false;
    else if (PITCH_DOWN.has(event.code)) pitchDown = false;
    else if (BANK_LEFT.has(event.code)) bankLeft = false;
    else if (BANK_RIGHT.has(event.code)) bankRight = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    throttleUp = false;
    throttleDown = false;
    pitchUp = false;
    pitchDown = false;
    bankLeft = false;
    bankRight = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouseActive = true;
    mouseTimer = 0;
  });
  canvas.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Steering for one step: throttle change, pitch and bank inputs, each -1..1. */
    steering(dt) {
      // Mouse steering fades out a second after the pointer stops moving.
      mouseTimer += dt;
      const mouse = mouseTimer < 1 ? 1 : 0;
      const throttle = (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0);
      const pitch = (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0) - mouse * mouseY * 0.9;
      const bank = (bankRight ? 1 : 0) - (bankLeft ? 1 : 0) + mouse * mouseX * 0.9;
      return {
        throttle: Math.max(-1, Math.min(1, throttle)),
        pitch: Math.max(-1, Math.min(1, pitch)),
        bank: Math.max(-1, Math.min(1, bank)),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
