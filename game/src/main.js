// Boot and the one loop: input is read every frame, the round advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and end.
//
// ?seed=N fixes the start word and the golden letter. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRound, submitWord, tick, useHint, useSkip } from './game.js';
import { greedyChain, stageShot } from './shots.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_HINT, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART,
  ACTION_SKIP, createInput,
} from './input.js';
import {
  SCREEN_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
} from './render.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let round = createRound(seed);
round.titleChain = greedyChain(round.startWord, round.goldenLetter, new Set(), 4);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, round);
  let painted = 0;
  function paint() {
    renderer.draw(round, scene.screen, scene.best, false, round.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastTickSecond = -1;

  function announce(message) {
    status.textContent = message;
  }

  let startedOnce = false;
  function newRound(nextSeed) {
    round = createRound(nextSeed);
    round.titleChain = greedyChain(round.startWord, round.goldenLetter, new Set(), 4);
    accumulator = 0;
  }

  function startGame() {
    // The first start of the visit keeps the ?seed=N round (replayable);
    // every restart after that deals a fresh random seed.
    if (startedOnce) newRound(Math.floor(Math.random() * 4294967296));
    else {
      startedOnce = true;
      newRound(seed);
    }
    screen = SCREEN_PLAY;
    announce(`Playing. Change one letter to make a new word. Fuse 60 seconds.`);
  }

  function endGame() {
    screen = SCREEN_END;
    audio.endPhrase();
    if (round.score > best) {
      best = round.score;
      saveBest(best);
    }
    announce(`Time's up. You made ${round.found.length} words. Score ${round.score}. Best ${best}.`);
  }

  function playSound(event) {
    if (event.kind === 'valid') {
      if (event.golden) audio.goldChime();
      else audio.chime();
      if (event.multiplier > 1) audio.arpeggio();
    } else if (event.kind === 'invalid') {
      audio.buzz();
    }
  }

  function doHint() {
    if (round.over) { endGame(); return; }
    const event = useHint(round);
    if (event.kind === 'hint') audio.pluck();
    else audio.dullClick();
    announce(round.message);
    // A hint landing exactly on 0:00 ends the round now: tick() never
    // fires for an already-over round, so nothing else would end it.
    if (round.over) endGame();
  }

  function doSkip() {
    if (round.over) { endGame(); return; }
    const event = useSkip(round);
    if (event.kind === 'skip') audio.whoosh();
    else audio.dullClick();
    announce(round.message);
    if (round.over) endGame();
  }

  function submitTyped() {
    if (round.over) { endGame(); return; }
    // The submitted word is the current word with the typed letters
    // overlaid: typing one letter into one tile IS the mutation.
    if (round.typed.join('').length === 0) return;
    const candidate = round.current.split('');
    for (let i = 0; i < 4; i += 1) {
      if (round.typed[i]) candidate[i] = round.typed[i];
    }
    const event = submitWord(round, candidate.join(''));
    playSound(event);
    if (event.kind === 'valid') announce(`${event.word} — good! +${event.points}`);
    else if (event.kind === 'invalid') announce(round.message);
    // A penalty driving the fuse to 0:00 ends the round now (D1): tick()
    // early-returns for an already-over round, so only this call ends it.
    if (round.over) endGame();
  }

  const input = createInput(canvas, {
    unlockAudio() { audio.unlock(); },
    selectTile(i) { round.selected = i; },
    moveTile(delta) {
      round.selected = (round.selected + delta + 4) % 4;
    },
    backspace() {
      if (round.over) return;
      if (round.typed[round.selected]) round.typed[round.selected] = '';
      else {
        round.selected = (round.selected + 3) % 4;
        round.typed[round.selected] = '';
      }
    },
    typeLetter(letter) {
      if (screen !== SCREEN_PLAY || round.over) return;
      round.typed[round.selected] = letter;
      round.selected = (round.selected + 1) % 4;
    },
    clickButton(x, y) {
      const name = input.buttonAt(x, y);
      if (!name) return false;
      if (name === 'start' && screen === SCREEN_TITLE) startGame();
      else if (name === 'again' && screen === SCREEN_END) startGame();
      else if (name === 'submit' && screen === SCREEN_PLAY) submitTyped();
      else if (name === 'hint' && screen === SCREEN_PLAY) doHint();
      else if (name === 'skip' && screen === SCREEN_PLAY) doSkip(); else if (name === 'pause' && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
        screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      } else if (name === 'mute') {
        const muted = audio.toggleMute();
        announce(muted ? 'Sound off.' : 'Sound on.');
      } else return false;
      return true;
    },
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_END) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART)) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      }
      return;
    }
    // SCREEN_PLAY
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_CONFIRM) submitTyped();
    if (actions & ACTION_HINT) doHint();
    if (actions & ACTION_SKIP) doSkip();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      round.elapsed += STEP;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Belt and braces for D1: any path that left the round over with the
    // play screen still up ends the game here instead of idling at 0:00.
    if (round.over) { endGame(); return; }
    const second = Math.floor(round.fuse);
    if (tick(round, STEP)) endGame();
    else if (round.fuse <= 10 && second !== lastTickSecond) {
      lastTickSecond = second;
      audio.tick();
    }
    if (round.anim.flip > 0) round.anim.flip = Math.max(0, round.anim.flip - STEP);
    if (round.anim.shake > 0) round.anim.shake = Math.max(0, round.anim.shake - STEP);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(round, screen, best, audio.muted, round.elapsed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Letter Mutiny. Change one letter to make a new word. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
