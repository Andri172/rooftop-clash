# rooftop-clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Andri172/rooftop-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Andri172/rooftop-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Rooftop Clash is a same-screen fighting game for one or two players, set on
a neon-edged city rooftop at dusk. VOLT (cyan) and EMBER (orange) trade
light and heavy blows in best-of-three rounds with a 60-second clock:
move, jump, crouch-block, and strike, with hit sparks, hit-stop, screen
shake and a trailing damage ghost on the health bars. Player 1 plays on
WASD + F/G, Player 2 on the arrow keys + comma/period, and a lone player
can fight a CPU opponent that closes in, guards incoming swings and leaps
in as the rounds go on. Sound is synthesized live with WebAudio — no
audio files, no libraries, no network: the whole game is plain static
files (Canvas 2D and ES modules) driven by a fixed-tick simulation, so a
match plays out identically on every machine.

## Run it

```sh
node serve.ts
```

That serves the game at http://localhost:8080 — press 1 to fight the CPU
or 2 for two players on one keyboard. `MAKEFUN_OUTPUT_DIR=out node main.ts`
writes the hand-in output (the game, the screenshots and dossier.json).

## Layout

- `game/` — the game itself: `index.html` and ES modules under `src/`
  (config, input, audio, the fight simulation, the renderer, the glue)
- `screenshots/` — three captures from real staged matches
- `main.ts` — copies the game and screenshots to the output and writes
  `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, byte-identical
- `LICENSE` — MIT

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
