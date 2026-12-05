[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/KanekiCraynet/letter-mutiny/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/KanekiCraynet/letter-mutiny/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# LETTER MUTINY

**Change ONE letter. Make a new word.**

The word is already on screen — you never guess a hidden word. You *mutate*
the visible one, one letter at a time, and every valid mutation buys you
more time on a draining 60-second fuse. That is the whole twist: no hidden
word, no board, no rack, no opponent. One word, one letter, real time.

## The wordplay at its heart

Every move is a neighbour search in a real dictionary graph. From BAND you
can go to BANS, BARD, BARE, BARK, BARN, BATS — any 4-letter word that differs
in exactly one position. Chain them: BAND → BANS → MANS → MARS → MARE →
CARE. Streaks multiply your points (×2 at 3, ×3 at 6, ×5 at 10), and a
golden letter — one per round — doubles any word that uses it. The skill is
vocabulary breadth plus spotting neighbours fast, under a fuse that only
good words can feed.

## Rules

- The current word is always exactly 4 letters.
- A mutation is valid when it differs in exactly one position, is a real
  word in the dictionary (1,354 common 4-letter words, filtered from the
  public-domain ENABLE list), and has not been used already this round.
- Valid mutation: **+10 × streak multiplier** (double if it uses the golden
  letter), **+2 seconds** on the fuse (capped at 60 s), streak +1.
- Invalid attempt: **−2 seconds**, streak reset. The message line always
  says why: not a word, wrong number of letters changed, same word, or
  already used.
- Hint (1): reveals one valid neighbour. Skip (2): deals a fresh start word.
  Each costs **−5 seconds**, 2 per round, and neither works under 6 s of fuse.
- The fuse starts at 60 s and drains in real time. At 0:00 the round ends.
- Ranks: 8 mutants → MUTINEER, 14 → WORD SMITH, 20 → LETTER LEGEND.
- No dead ends: when only 1 unused neighbour is left you are warned; when
  0 are left, a fresh word is dealt free, streak kept.
- Best score is kept in `localStorage` (this browser only).

## Controls

| Key | Action |
|---|---|
| `Enter` | Start / submit the typed word / play again |
| `←` / `→` (or `Tab` / `Shift+Tab`) | Pick a letter tile |
| `A`–`Z` | Type the replacement letter (auto-advances) |
| `Backspace` | Clear the tile and step back |
| `1` / `2` | Hint / skip (−5 s, 2 per round) |
| `Esc` | Pause / resume (fuse freezes) |
| `0` | Mute / unmute |

Mouse-only play works too: click a tile, click letters on the on-screen
A–Z strip, click SUBMIT / HINT / SKIP / START MUTINY / PLAY AGAIN.

## How to run

No install, no build step, no network. Serve `game/` with any static server
and open `index.html`:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

`?seed=N` replays a fixed round (same start word, same golden letter).
`?shot=start|play|end&seed=N` stages a screenshot scene instead of the
interactive game.

## Files

- `game/src/config.js` — all tuning, colours, geometry
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/words.js` — the filtered word list (data) + blocklist
- `game/src/dictionary.js` — word set, neighbour graph, validity rules
- `game/src/game.js` — pure round state and rules (no rendering/input)
- `game/src/input.js` — keyboard + mouse → actions
- `game/src/render.js` — the only file that draws
- `game/src/audio.js` — WebAudio bleeps, no audio files
- `game/src/shots.js` — screenshot staging + autopilot
- `game/src/main.js` — boot + fixed 1/60 s loop + screen state machine
