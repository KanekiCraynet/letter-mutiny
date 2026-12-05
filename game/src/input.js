// Keyboard and pointer input. One-shot presses (confirm, pause, hint,
// skip, mute, restart) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
// Letter keys and tile clicks act on the round directly through the
// callbacks the main loop installs.
import { AZ_ROWS, BUTTONS, azKeyRect, tileRect } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HINT = 4;
export const ACTION_SKIP = 8;
export const ACTION_MUTE = 16;
export const ACTION_RESTART = 32;

function inside(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function createInput(canvas, hooks) {
  let actions = 0;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  // Action keys are digits / Escape, never letters: H/S/P/M/R are all
  // typeable letters, so giving them action priority made five letters
  // untypeable on the keyboard (spec §4.1's scheme was self-contradictory
  // on this point — see README). Letter keys always type the letter.
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const code = event.code;
    if (code === 'Enter' || code === 'Space') actions |= ACTION_CONFIRM;
    else if (code === 'Escape') actions |= ACTION_PAUSE;
    else if (code === 'Digit1' || code === 'Numpad1') actions |= ACTION_HINT;
    else if (code === 'Digit2' || code === 'Numpad2') actions |= ACTION_SKIP;
    else if (code === 'Digit0' || code === 'Numpad0') actions |= ACTION_MUTE;
    else if (code === 'ArrowLeft') hooks.moveTile(-1, false);
    else if (code === 'ArrowRight') hooks.moveTile(1, false);
    else if (code === 'Tab') hooks.moveTile(event.shiftKey ? -1 : 1, false);
    else if (code === 'Backspace') hooks.backspace();
    else if (/^Key[A-Z]$/.test(code)) hooks.typeLetter(code.slice(3));
    else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    hooks.unlockAudio();
    if (hooks.clickButton(point.x, point.y)) return;
    for (let i = 0; i < 4; i += 1) {
      if (inside(point.x, point.y, tileRect(i))) {
        hooks.selectTile(i);
        return;
      }
    }
    for (const row of AZ_ROWS) {
      for (const letter of row) {
        const rect = azKeyRect(letter);
        if (rect && inside(point.x, point.y, rect)) {
          hooks.typeLetter(letter);
          return;
        }
      }
    }
    // Clicking anywhere else on the title / end screen starts the game.
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True when the point hit a named button (handled by the caller). */
    buttonAt(x, y) {
      for (const [name, rect] of Object.entries(BUTTONS)) {
        if (inside(x, y, rect)) return name;
      }
      return null;
    },
  };
}
