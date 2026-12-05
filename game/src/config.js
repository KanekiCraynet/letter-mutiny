// Every tuning number, colour and screen geometry in one place.
// The canvas is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const STEP = 1 / 60;
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const FUSE_START_S = 60;
export const TIME_PER_WORD_S = 2;
export const INVALID_COST_S = 2;
export const HINT_COST_S = 5;
export const SKIP_COST_S = 5;
export const HINTS_PER_ROUND = 2;
export const SKIPS_PER_ROUND = 2;
export const MIN_FUSE_FOR_ASSIST_S = 6;
export const WORD_LENGTH = 4;

// Streak tiers: [minimum streak, multiplier]. The multiplier is read off
// the streak AFTER the word that raised it, so the 3rd straight word is
// the first one worth double.
export const STREAK_TIERS = [
  [0, 1],
  [3, 2],
  [6, 3],
  [10, 5],
];
export const BASE_POINTS = 10;

// Mutant counts that earn the end-screen ranks.
export const MILESTONES = [
  { count: 8, rank: 'MUTINEER' },
  { count: 14, rank: 'WORD SMITH' },
  { count: 20, rank: 'LETTER LEGEND' },
];

export const PALETTE = {
  background: '#14161d',
  panel: '#1e2230',
  panelEdge: '#2e3448',
  tile: '#f5f1e6',
  tileInk: '#14161d',
  text: '#f5f1e6',
  muted: '#9aa3b2',
  green: '#2fbf71',
  red: '#e5484d',
  gold: '#f5b301',
  amber: '#f08c00',
  orange: '#ff6b35',
  strip: '#232838',
};

export const FONT = 'Arial, Helvetica, sans-serif';
export const BEST_KEY = 'letter-mutiny.best';

// Geometry of the play screen, shared by the renderer and the input
// hit-testing so a click and a drawing always agree.
export const TILE_SIZE = 120;
export const TILE_GAP = 16;
export const TILE_Y = 168;
export function tileRect(index) {
  const total = WORD_LENGTH * TILE_SIZE + (WORD_LENGTH - 1) * TILE_GAP;
  const x0 = (CANVAS_WIDTH - total) / 2;
  return { x: x0 + index * (TILE_SIZE + TILE_GAP), y: TILE_Y, w: TILE_SIZE, h: TILE_SIZE };
}

// On-screen A-Z strip, QWERTY rows, right-hand panel of the play screen.
// Sized so the widest row (10 keys) fits the 356 px panel exactly.
export const AZ_KEY_SIZE = 32;
export const AZ_KEY_GAP = 4;
export const AZ_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
export function azKeyRect(letter) {
  for (let row = 0; row < AZ_ROWS.length; row += 1) {
    const col = AZ_ROWS[row].indexOf(letter);
    if (col === -1) continue;
    const rowWidth = AZ_ROWS[row].length * (AZ_KEY_SIZE + AZ_KEY_GAP) - AZ_KEY_GAP;
    const x0 = 892 + (356 - rowWidth) / 2;
    return {
      x: x0 + col * (AZ_KEY_SIZE + AZ_KEY_GAP),
      y: 356 + row * (AZ_KEY_SIZE + AZ_KEY_GAP),
      w: AZ_KEY_SIZE,
      h: AZ_KEY_SIZE,
    };
  }
  return null;
}

// Buttons on the play screen (right panel, under the A-Z strip).
export const BUTTONS = {
  submit: { x: 892, y: 500, w: 356, h: 52 },
  hint: { x: 892, y: 562, w: 172, h: 44 },
  skip: { x: 1076, y: 562, w: 172, h: 44 },
  pause: { x: 1212, y: 14, w: 52, h: 52 },
  mute: { x: 1152, y: 14, w: 52, h: 52 },
  start: { x: 460, y: 556, w: 360, h: 72 },
  again: { x: 460, y: 566, w: 360, h: 56 },
};
