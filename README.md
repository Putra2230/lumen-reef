# Lumen Reef

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Putra2230/lumen-reef/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Putra2230/lumen-reef/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon arcade shooter for the make.fun bounty **best-arcade-game-20261201-2000**
("Make the best arcade game", $100 prize pool). You pilot a little lanternfish
drone through a deep reef, blasting waves of ink spores that drift, dart,
split and shoot back.

## How to play

- **WASD or arrow keys** — swim
- **Mouse** — aim (a small reticle marks your aim point)
- **Hold click or Space** — fire
- **P or Esc** — pause · **M** — mute · **R** — restart · **Enter or click** — start

Chain kills to raise your combo up to **x8**. Graze a spore — pass close
without touching it — for **+25**. Dead spores sometimes drop a power-up:
**triple shot** (12s), **rapid fire** (10s), **shield** (20s, blocks one hit),
or a **1-up** when you are below three lives. You have three lives; after a
hit you are invulnerable for two seconds. Clearing a wave pays a bonus of
**100 × wave number**, and every wave brings more spores that move 6% faster.

## The spores

| Spore | Behaviour | Worth |
| --- | --- | --- |
| Drifter | drifts slowly at you | 50 |
| Darter | fast zigzag chase | 100 |
| Splitter | tough; bursts into two drifters when killed | 150 |
| Brute | thick hull, keeps its distance and fires aimed orbs | 300 |

From wave 2 on, each spore in the queue has a 10% chance to be a brute,
otherwise 25% to be a splitter, otherwise 50% to be a darter, else a
drifter. Waves hold 8 + 4 × wave spores, spawning faster as the waves climb.

Your best score is saved in the browser (`lumen-reef.best`). Sounds are
synthesised live with WebAudio — no audio files. The game pauses itself when
its tab is hidden, and a live region announces the wave and the game-over
score for screen readers.

## Running it

```sh
# Play straight from the static files (no build step, no network):
python3 -m http.server 8080
# then open http://localhost:8080/game/
# (or: node serve.ts, then open http://localhost:8080)

# Or run the entry program (copies game/ + screenshots/ to output + dossier):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it is built

- `game/` — the game as static files: `index.html` plus ES modules under
  `src/` (tuning, seeded mulberry32 RNG, world simulation, canvas renderer,
  input, synthesised WebAudio sounds, screenshot scenes). No libraries, no
  CDN, no build step; the simulation runs on fixed 1/60 s steps on a
  1280×720 logical arena.
- `main.ts` — the make.fun entry program (Node 22, stdlib only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json` with the
  vendored `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game's own code, staged by
  `?shot=cover|action|danger|end&seed=N` (wave 2 mid-fight, wave 3 triple
  fire, one life left, game over).
- `serve.ts` — a tiny static server for local play (Node 22, stdlib only).

---

<sub>Entered on [make.fun](https://make.fun/?ref=y42a41xa&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
