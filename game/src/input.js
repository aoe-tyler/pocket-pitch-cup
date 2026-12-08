// Keyboard and mouse input. Keys are tracked as a held set; one-shot actions (pass,
// shoot, tackle, pause, confirm) are latched as bits and read once per frame with
// takeActions(), so a press is never lost between simulation steps.

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_TACKLE = 4;
export const ACTION_PAUSE = 8;
export const ACTION_CONFIRM = 16;
export const ACTION_RESTART = 32;

const KEY_ACTIONS = {
  Space: ACTION_PASS,
  KeyJ: ACTION_SHOOT,
  KeyK: ACTION_TACKLE,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
  KeyR: ACTION_RESTART,
};

/**
 * Listen on `canvas`. `toPitch(clientX, clientY)` converts a mouse position to pitch
 * coordinates (render.js owns the layout, so main.js passes its converter in).
 */
export function createInput(canvas, toPitch) {
  const held = new Set();
  let actions = 0;
  let mousePitch = { x: 0, y: 0 };
  let mouseClient = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    const bit = KEY_ACTIONS[event.code];
    if (bit) actions |= bit;
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => {
    mouseClient = { x: event.clientX, y: event.clientY };
    mousePitch = toPitch(event.clientX, event.clientY);
  });
  canvas.addEventListener('mousedown', (event) => {
    mouseClient = { x: event.clientX, y: event.clientY };
    mousePitch = toPitch(event.clientX, event.clientY);
    actions |= ACTION_SHOOT | ACTION_CONFIRM;
  });

  return {
    /** The movement direction the player is asking for, as a unit vector (or zero). */
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    sprinting() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** Read and clear the one-shot action bits latched since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Peek at the latched bits without clearing them (the title screen uses this). */
    peekActions() {
      return actions;
    },
    /** The mouse position in pitch coordinates, for aiming passes and shots. */
    mouse() {
      return mousePitch;
    },
    mouseClient() {
      return mouseClient;
    },
  };
}
