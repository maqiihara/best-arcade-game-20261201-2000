// Keyboard and pointer input. Held keys steer the orbit; one-shot presses (start or restart,
// pause, flare) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. The mouse steers too: move it and the keeper
// eases toward the mouse's orbit position; click (or F) fires the flare.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FLARE = 4;

const FASTER = new Set(['ArrowRight', 'KeyD']);
const SLOWER = new Set(['ArrowLeft', 'KeyA']);
const OUT = new Set(['ArrowUp', 'KeyW']);
const IN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const FLARE = new Set(['KeyF']);

export function createInput(target) {
  let faster = false;
  let slower = false;
  let out = false;
  let inward = false;
  let actions = 0;
  /** The mouse position in canvas pixels, and when it last moved. */
  const mouse = { x: 0, y: 0, movedAt: -Infinity, down: false };

  window.addEventListener('keydown', (event) => {
    if (FASTER.has(event.code)) faster = true;
    else if (SLOWER.has(event.code)) slower = true;
    else if (OUT.has(event.code)) out = true;
    else if (IN.has(event.code)) inward = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (FLARE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_FLARE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (FASTER.has(event.code)) faster = false;
    else if (SLOWER.has(event.code)) slower = false;
    else if (OUT.has(event.code)) out = false;
    else if (IN.has(event.code)) inward = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    faster = false;
    slower = false;
    out = false;
    inward = false;
  });

  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.movedAt = performance.now();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.movedAt = performance.now();
    mouse.down = true;
    // A click starts the game on the title / game-over screens; during play the loop reads
    // it as a flare (see main.js).
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', () => {
    mouse.down = false;
  });

  return {
    /** -1 to slow the orbit, 1 to speed it up, 0 for neither or both. */
    omegaDirection() {
      return (faster ? 1 : 0) - (slower ? 1 : 0);
    },
    /** -1 to pull inward, 1 to push outward, 0 for neither or both. */
    radiusDirection() {
      return (out ? 1 : 0) - (inward ? 1 : 0);
    },
    /** The mouse position in canvas pixels, scaled by the caller to field coordinates. */
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
