# Rhythm Circles

![Rhythm Circles](assets/banner.png)

Web rhythm game built with HTML, CSS and vanilla JavaScript. Tap the glowing spheres on the beat, chain combos, avoid the red ones and beat your best time across 8 levels, each with its own song.

**Play:** https://rhythm-game-joseangelsanchezs-projects.vercel.app/

## Gameplay

- Each song is analyzed when it loads to find its tempo and beat phase, and spheres spawn on that beat grid.
- Hold spheres stay in place and show a ring: press and keep holding until it fills for a bonus point.
- A hit right on the beat is **Perfect** (+2); any other hit is +1.
- Spheres blink before turning red. Hitting a red sphere costs 1 point and breaks the combo.
- Reach the level goal to unlock the next one. Stars depend on how fast you clear the level.
- The title screen and level select preview each song with a live audio visualizer.
- Best times, volume and theme are saved in the browser.
- Installable as a PWA on mobile and desktop; the game shell and played songs work offline.

| Control | Action |
|---------|--------|
| Click / tap | Hit a sphere |
| `Esc` / `P` | Pause and resume |
| `←` `→`, swipe or wheel | Browse levels in the level select |
| `Enter` or click the centered card | Start the selected level |

## Project structure

| Path | Description |
|------|-------------|
| `index.html` | Screens (menu, countdown, pause, results) and HUD |
| `src/game.js` | Game loop, rendering, audio analysis and screen flow |
| `src/logic.js` | Level configuration, scoring, stars and tempo analysis |
| `src/localRecords.js` | Best times stored in `localStorage` |
| `src/style.css` | Dark and light themes |
| `assets/music/` | One song per level in OGG and MP3 |
| `test/` | Unit tests for the game logic |

## Run locally

Serve the folder over HTTP so the audio analysis works:

```bash
npx serve .
```

Opening `index.html` directly also works, but beat detection falls back to a fixed tempo.

## Tests

```bash
npm test
```

Uses the built-in Node.js test runner (Node 18 or newer), with no dependencies.

## Music notice

The songs in `assets/music/` were generated with [Suno](https://suno.com/) under its free plan. They are provided for demonstration and personal use only. Do not redistribute them or use them in commercial projects.

## License

Code and assets, except the music, are licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). See [LICENSE.txt](LICENSE.txt).
