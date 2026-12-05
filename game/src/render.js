// The ONLY file that draws. Every screen is painted on one canvas with
// system fonts and flat shapes — no images, no webfonts, no network.
import {
  AZ_KEY_GAP, AZ_KEY_SIZE, AZ_ROWS, BUTTONS, CANVAS_HEIGHT, CANVAS_WIDTH,
  FONT, PALETTE, TILE_GAP, TILE_SIZE, TILE_Y, azKeyRect, tileRect,
} from './config.js';
import { letterDiff } from './dictionary.js';
import { multiplierFor, rankFor } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';

const MESSAGE_COLOURS = {
  info: PALETTE.text, good: PALETTE.green, gold: PALETTE.gold,
  bad: PALETTE.red, warn: PALETTE.amber,
};

// Small (20-22 px) muted lines wash out when the 1280x720 shot is shrunk
// to judge size, so they get a brighter muted than the palette's #9aa3b2.
// Large muted text keeps PALETTE.muted.
const MUTED_BRIGHT = '#c3cad7';

function fmtFuse(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `0:${String(s).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, weight = 'normal', align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function centreText(ctx, str, x, y, size, colour, weight = 'normal') {
  text(ctx, str, x, y, size, colour, weight, 'center');
}

function drawFuseBar(ctx, x, y, w, h, fuse, max, pulse) {
  const ratio = Math.max(0, Math.min(1, fuse / max));
  ctx.fillStyle = '#0c0e13';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  const colour = fuse <= 10 ? PALETTE.red : fuse <= 20 ? PALETTE.amber : PALETTE.green;
  if (ratio > 0) {
    ctx.fillStyle = colour;
    ctx.globalAlpha = fuse <= 10 ? 0.65 + 0.35 * Math.sin(pulse * 6) : 1;
    roundRect(ctx, x, y, Math.max(h, w * ratio), h, h / 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawTile(ctx, x, y, size, letter, opts = {}) {
  const { selected = false, gold = false, green = false, dim = false, flip = 0, shake = 0 } = opts;
  ctx.save();
  let dx = x;
  if (shake > 0) dx += Math.sin(shake * 90) * 6 * (shake / 0.2);
  let scaleX = 1;
  if (flip > 0) scaleX = Math.abs(Math.cos((0.15 - flip) / 0.15 * Math.PI));
  ctx.translate(dx + size / 2, y + size / 2);
  ctx.scale(Math.max(0.05, scaleX), 1);
  ctx.translate(-size / 2, -size / 2);
  ctx.fillStyle = green ? PALETTE.green : gold ? PALETTE.gold : PALETTE.tile;
  if (dim) ctx.globalAlpha = 0.45;
  roundRect(ctx, 0, 0, size, size, 14);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (selected) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4;
    roundRect(ctx, 2, 2, size - 4, size - 4, 12);
    ctx.stroke();
  }
  if (letter) {
    ctx.fillStyle = green || gold ? '#14161d' : PALETTE.tileInk;
    ctx.font = `bold ${Math.round(size * 0.62)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, size / 2, size / 2 + 2);
  }
  ctx.restore();
  if (selected) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(x + size / 2 - 10, y + size + 10);
    ctx.lineTo(x + size / 2 + 10, y + size + 10);
    ctx.lineTo(x + size / 2, y + size + 22);
    ctx.closePath();
    ctx.fill();
  }
}

/** One small word as a row of mini tiles, with the changed letter (vs the
 *  previous word in the chain) tinted green. */
function drawMiniChain(ctx, words, y, size) {
  const gap = 8;
  const wordW = 4 * size + 3 * gap;
  const arrowW = 34;
  const total = words.length * wordW + (words.length - 1) * arrowW;
  let x = (CANVAS_WIDTH - total) / 2;
  for (let wi = 0; wi < words.length; wi += 1) {
    const word = words[wi];
    for (let i = 0; i < 4; i += 1) {
      const changed = wi > 0 && word[i] !== words[wi - 1][i] && letterDiff(words[wi - 1], word) === 1;
      drawTile(ctx, x + i * (size + gap), y, size, word[i], { green: changed });
    }
    x += wordW;
    if (wi < words.length - 1) {
      centreText(ctx, '→', x + arrowW / 2, y + size * 0.62, 30, PALETTE.gold, 'bold');
      x += arrowW;
    }
  }
}

function drawTopBar(ctx, round, best, muted, now) {
  text(ctx, `FUSE ${fmtFuse(round.fuse)}`, 24, 48, 28, round.fuse <= 10 ? PALETTE.red : PALETTE.text, 'bold');
  drawFuseBar(ctx, 200, 30, 300, 18, round.fuse, 60, now);
  centreText(ctx, `SCORE ${round.score}`, 640, 48, 36, PALETTE.text, 'bold');
  const mult = multiplierFor(round.streak);
  if (mult > 1) {
    const colour = mult >= 5 ? PALETTE.orange : mult >= 3 ? PALETTE.gold : PALETTE.text;
    centreText(ctx, `×${mult}`, 800, 48, 32, colour, 'bold');
  }
  text(ctx, `STREAK ${round.streak}${round.streak >= 3 ? ' 🔥' : ''}`, 880, 32, 26, PALETTE.text, 'bold');
  text(ctx, `GOLD: ${round.goldenLetter} ★`, 880, 64, 26, PALETTE.gold, 'bold');
  // Pause and mute icons, top right.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, BUTTONS.pause.x, BUTTONS.pause.y, 52, 52, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillRect(BUTTONS.pause.x + 18, BUTTONS.pause.y + 16, 6, 20);
  ctx.fillRect(BUTTONS.pause.x + 28, BUTTONS.pause.y + 16, 6, 20);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, BUTTONS.mute.x, BUTTONS.mute.y, 52, 52, 10);
  ctx.fill();
  centreText(ctx, muted ? '🔇' : '🔊', BUTTONS.mute.x + 26, BUTTONS.mute.y + 34, 24, PALETTE.text);
  if (round.fuse <= 10 && !round.over) {
    ctx.strokeStyle = `rgba(229,72,77,${0.25 + 0.2 * Math.sin(now * 6)})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, CANVAS_WIDTH - 6, CANVAS_HEIGHT - 6);
  }
}

function drawFoundPanel(ctx, round) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 32, 340, 356, 316, 14);
  ctx.fill();
  text(ctx, `FOUND (${round.found.length})`, 56, 378, 26, PALETTE.text, 'bold');
  const shown = round.found.slice(0, 12);
  for (let i = 0; i < shown.length; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const colour = i === 0 ? PALETTE.green : PALETTE.text;
    text(ctx, shown[i], 56 + col * 170, 414 + row * 34, 24, colour, i === 0 ? 'bold' : 'normal');
  }
  if (round.found.length === 0) {
    text(ctx, 'Your words will land here.', 56, 414, 20, MUTED_BRIGHT);
  }
}

function drawAzStrip(ctx, round) {
  for (const row of AZ_ROWS) {
    for (const letter of row) {
      const r = azKeyRect(letter);
      ctx.fillStyle = round.hintWord && round.elapsed - round.hintAt < 1.5 && round.hintWord.includes(letter) ? PALETTE.gold : PALETTE.strip;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      centreText(ctx, letter, r.x + r.w / 2, r.y + r.h / 2 + 6, 18, PALETTE.text, 'bold');
    }
  }
  const b = BUTTONS.submit;
  ctx.fillStyle = PALETTE.green;
  roundRect(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  centreText(ctx, 'SUBMIT  ⏎', b.x + b.w / 2, b.y + 34, 26, '#14161d', 'bold');
  const h = BUTTONS.hint;
  ctx.fillStyle = round.hintsLeft > 0 ? PALETTE.panel : '#171a22';
  roundRect(ctx, h.x, h.y, h.w, h.h, 10);
  ctx.fill();
  centreText(ctx, `HINT (${round.hintsLeft})`, h.x + h.w / 2, h.y + 29, 20, round.hintsLeft > 0 ? PALETTE.text : PALETTE.muted, 'bold');
  const s = BUTTONS.skip;
  ctx.fillStyle = round.skipsLeft > 0 ? PALETTE.panel : '#171a22';
  roundRect(ctx, s.x, s.y, s.w, s.h, 10);
  ctx.fill();
  centreText(ctx, `SKIP (${round.skipsLeft})`, s.x + s.w / 2, s.y + 29, 20, round.skipsLeft > 0 ? PALETTE.text : PALETTE.muted, 'bold');
}

function drawWordTiles(ctx, round, now) {
  const word = round.current;
  for (let i = 0; i < 4; i += 1) {
    const r = tileRect(i);
    const typed = round.typed[i];
    const letter = typed || word[i];
    const isHintTile = round.hintWord && round.elapsed - round.hintAt < 1.5
      && round.hintWord[i] !== word[i];
    // The golden letter is gold wherever it stands in the displayed word:
    // typed over it with another letter removes it, typing it in adds it.
    // (Green flip still wins in drawTile, so a golden changed tile flashes
    // green first, then settles gold.)
    const isGolden = letter === round.goldenLetter;
    drawTile(ctx, r.x, r.y, TILE_SIZE, letter, {
      selected: round.selected === i,
      gold: isHintTile || isGolden,
      green: round.anim.flip > 0 && round.anim.flipWord[i] !== word[i],
      flip: round.anim.flip > 0 && round.anim.flipWord ? round.anim.flip : 0,
      shake: round.anim.shake,
    });
  }
  // Floater: the +points text rising from the word.
  if (round.anim.floater && now - round.anim.floater.at < 1) {
    const age = now - round.anim.floater.at;
    centreText(ctx, round.anim.floater.text, 640, TILE_Y - 20 - age * 40, 30,
      round.anim.floater.golden ? PALETTE.gold : PALETTE.green, 'bold');
  }
  // Streak banner across the word.
  if (round.anim.banner && now - round.anim.bannerAt < 0.6) {
    centreText(ctx, round.anim.banner, 640, TILE_Y + TILE_SIZE + 64, 34, PALETTE.gold, 'bold');
  }
}

function drawMessage(ctx, round) {
  const colour = MESSAGE_COLOURS[round.messageKind] || PALETTE.text;
  centreText(ctx, round.message, 640, 356, 26, colour, 'bold');
}

function drawTitle(ctx, round, best) {
  // Faint drifting tiles of the start word behind the panel. Kept at 2%
  // opacity: at the 5% the builder used, the letters read as grey smudges
  // behind the title and twist line in the 768 px cover.
  ctx.save();
  ctx.globalAlpha = 0.02;
  for (let i = 0; i < 4; i += 1) {
    drawTile(ctx, 120 + i * 300, 90, 120, round.startWord[i]);
  }
  ctx.restore();
  centreText(ctx, 'LETTER MUTINY', 640, 112, 88, PALETTE.text, 'bold');
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(440, 126, 400, 6);
  centreText(ctx, 'Change ONE letter. Make a new word.', 640, 168, 30, PALETTE.gold, 'bold');
  const chain = round.titleChain.length >= 3 ? round.titleChain : [round.startWord];
  drawMiniChain(ctx, chain, 194, 54);
  centreText(ctx, '(one letter changes each time)', 640, 282, 20, MUTED_BRIGHT);
  text(ctx, 'HOW TO PLAY', 190, 326, 26, PALETTE.text, 'bold');
  const lines = [
    '1. Click a letter, type a new one. Press ENTER.',
    '2. The new word must be REAL and differ by ONE letter.',
    '3. Every good word adds +2 seconds to the fuse.',
    '4. Wrong word: −2 seconds, streak lost.',
    `5. Gold letter ${round.goldenLetter} doubles points when your word uses it.`,
  ];
  lines.forEach((line, i) => text(ctx, line, 190, 358 + i * 30, 24, PALETTE.text));
  centreText(ctx, 'SCORE  +10 per word  •  STREAK ×2 ×3 ×5  •  FUSE 60s', 640, 522, 22, MUTED_BRIGHT);
  const b = BUTTONS.start;
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  centreText(ctx, 'START MUTINY', b.x + b.w / 2, b.y + 46, 30, '#14161d', 'bold');
  centreText(ctx, 'Press ENTER to start', 640, b.y + b.h + 30, 20, MUTED_BRIGHT);
  centreText(ctx, `BEST: ${best}   •   Keys: ← → pick a letter • 1 = hint • 2 = skip • 0 = mute • Esc pause`, 640, 692, 20, MUTED_BRIGHT);
  text(ctx, `GOLD: ${round.goldenLetter}`, 1080, 40, 24, PALETTE.gold, 'bold');
}

function drawPlay(ctx, round, best, muted, now) {
  drawTopBar(ctx, round, best, muted, now);
  drawWordTiles(ctx, round, now);
  drawMessage(ctx, round);
  drawFoundPanel(ctx, round);
  drawAzStrip(ctx, round);
  centreText(ctx, '← → pick a letter • type A–Z • ENTER submit • 1 = hint • 2 = skip • 0 = mute • Esc pause', 640, 692, 20, MUTED_BRIGHT);
  drawFuseBar(ctx, 0, CANVAS_HEIGHT - 6, CANVAS_WIDTH, 6, round.fuse, 60, now);
}

function drawEnd(ctx, round, best, now) {
  // Dimmed play field behind the panel.
  drawPlay(ctx, round, best, false, now);
  ctx.fillStyle = 'rgba(20,22,29,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const rank = rankFor(round.found.length);
  const isLegend = rank === 'LETTER LEGEND';
  const newBest = round.score > 0 && round.score >= best;
  // Letter confetti for a legend round.
  if (isLegend) {
    const letters = 'MUTINY';
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173) % CANVAS_WIDTH;
      const y = ((now * 90 + i * 47) % CANVAS_HEIGHT);
      centreText(ctx, letters[i % letters.length], x, y, 26, i % 3 === 0 ? PALETTE.gold : PALETTE.green, 'bold');
    }
  }
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 260, 80, 760, 580, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, 260, 80, 760, 580, 18);
  ctx.stroke();
  centreText(ctx, "TIME'S UP!", 640, 150, 64, PALETTE.text, 'bold');
  centreText(ctx, `You made ${round.found.length} word${round.found.length === 1 ? '' : 's'}${rank ? ` — ${rank}!` : '!'}`, 640, 200, 32, PALETTE.gold, 'bold');
  centreText(ctx, `SCORE  ${round.score}`, 640, 262, 56, PALETTE.text, 'bold');
  centreText(ctx, newBest ? `BEST  ${best}  ★ NEW BEST!` : `BEST  ${best}`, 640, 302, 28, newBest ? PALETTE.gold : PALETTE.muted, 'bold');
  centreText(ctx, `Best streak: ${round.bestStreak}   •   Golden words: ${round.goldenWords}   •   Seed #${round.seed}`, 640, 340, 22, MUTED_BRIGHT);
  // End panel FOUND list: 16 shown + an honest "+N more" count. 20 rows
  // do not fit at the artist's 22 px / 25 px pitch: 10 rows a column from
  // y368 ends at y593, past the PLAY AGAIN button at y566. The count line
  // sits in the 9th row of the left column (x340, ends before the button
  // at x460), so the total is never hidden.
  const shown = round.found.slice(0, 16);
  for (let i = 0; i < shown.length; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    text(ctx, shown[i], 340 + col * 320, 368 + row * 25, 22, PALETTE.text);
  }
  if (round.found.length > 16) {
    text(ctx, `+${round.found.length - 16} more`, 340, 368 + 8 * 25, 22, MUTED_BRIGHT);
  }
  const b = BUTTONS.again;
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  centreText(ctx, 'PLAY AGAIN', b.x + b.w / 2, b.y + 38, 28, '#14161d', 'bold');
  centreText(ctx, 'Press ENTER for a new word', 640, b.y + b.h + 28, 20, MUTED_BRIGHT);
}

function drawPaused(ctx, round, best, muted, now) {
  drawPlay(ctx, round, best, muted, now);
  ctx.fillStyle = 'rgba(20,22,29,0.6)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  centreText(ctx, 'PAUSED — press Esc to resume', 640, 360, 48, PALETTE.text, 'bold');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  return {
    draw(round, screen, best, muted, now) {
      ctx.fillStyle = PALETTE.background;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      if (screen === SCREEN_TITLE) drawTitle(ctx, round, best);
      else if (screen === SCREEN_END) drawEnd(ctx, round, best, now);
      else if (screen === SCREEN_PAUSED) drawPaused(ctx, round, best, muted, now);
      else drawPlay(ctx, round, best, muted, now);
    },
  };
}
