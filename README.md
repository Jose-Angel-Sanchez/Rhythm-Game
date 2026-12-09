# Rhythm Circles

![Rhythm Circles](assets/banner.png)

Web rhythm game built with HTML, CSS and vanilla JavaScript. Tap the glowing spheres on the beat, chain combos, avoid the red ones and beat your best time across 59 levels, each with its own song.

**Play:** https://rhythm-game-joseangelsanchezs-projects.vercel.app/

## Gameplay

- Each song is decoded and analyzed when it loads (onset envelope, tempo and beat phase) to generate a chart: notes land on the strong beats of the song, so new songs get charts automatically.
- Notes appear on the beat and score up to 10 points based on reaction time; a timer ring drains from green to red until the note is lost.
- Hold notes must stay pressed until their ring fills. Up to 4 simultaneous touches are supported.
- Red notes with an ✕ are bombs: touching one costs a point and breaks the combo.
- Combos raise a fever multiplier (×2 from 15, ×3 from 30) with hit sounds, milestones and particles.
- Finishing a level fades the music and the screen out with a celebration before the results appear.
- Reach the level goal to unlock the next one. Stars depend on accuracy.
- The title screen and level select preview each song with a live audio visualizer.
- Music volume and sound-effect volume have independent controls, and the light/dark theme can be changed in Settings.
- Points accumulate in `localStorage` across runs and raise an uncapped player level shown on the menu.
- Every result offers a reward chest (common, rare, epic or jackpot bonus) and a daily reward grows with the login streak.
- The first 8 levels are public-domain piano pieces with score-based charts; levels 9 to 16 use the demo soundtrack, levels 17 to 31 use OpenGameArt tracks, levels 32 to 55 add 24 CC0 tracks across varied styles, levels 56 to 59 add four CC0 chiptune tracks, and levels 60 to 69 add ten famous public domain piano pieces.
- Before each level you pick a difficulty: Easy (sparse single notes), Normal (adds holds, up to 2 notes at once), Hard (holds and bombs with at least 300 ms between generated notes) or Expert (faster notes and bombs, no holds). Falling notes stay on screen for a longer reaction window, and Hard and Expert multiply points.
- Like Guitar Hero, every miss muffles the music and drains your energy. Songs play to the end; you pass if you reached the goal and still have energy.
- All in-game sound effects are CC0 samples from Juhani Junkala's OpenGameArt collection.
- Two play styles: tap circles as they appear, or tap falling notes in four lanes anywhere on screen before they pass the hit line. Falling notes follow Piano Tiles style rules: three lives, the song loops faster on each lap, and the score grows with the time survived.
- In landscape play, the score and energy gauges move to a vertical HUD at the left, leaving the falling-note lanes clear.
- Tapping the profile avatar opens profile and settings: music and effects volume, theme, falling-note speed, audio sync offset, vibration on misses and a reduced effects mode. Songs in the shop can be previewed before buying.
- Shuffle piano, rock and arcade jump to a new song every 30 seconds, cutting on a bar of the song tempo.
- Charts authored in the admin editor replace the generated chart: `assets/charts/<level>.json` applies to every difficulty following its rules, and `assets/charts/<level>.<facil|normal|dificil|experto>.json` applies to one difficulty exactly as authored.
- You can play any song stored on your device: it is analyzed in the browser to generate its chart.
- After each win you pick one of three chests and see what the others held. Win streaks multiply points and a free chest unlocks every 10 minutes and on every level up. Unopened chests are saved under Rewards on the title screen.
- The shop sells unlockable color themes, including four late-game palettes: Aurora, Ember, Mint and Monochrome. During a level the visual universe shifts every 20 seconds between classic, space, 3D, sketch and minimal styles, with a brief named transition behind the notes; alternate universes pulse and rotate with combos, while the 3D room travels slowly and zooms on perfect hits. Camera motion stays within small zoom and rotation bounds and follows reduced-motion preferences. In the 3D universe the notes become balls bouncing inside a three.js room. Only a miss makes a sound during play: the music muffles and a string snaps.
- A futuristic neon interface with the Orbitron typeface and cut-corner controls, designed mobile first for portrait and landscape. The main menu lists every option (daily challenge, rewards, shop, achievements, settings, how to play and fullscreen) next to a piano-tile play button, and screens and panels fade in and out. The level select is a scrollable list with genre filters and best grades. During play the HUD is a top bar in portrait and a slim side column with full-height progress and energy bars on landscape phones.
- Every win earns a grade from S (no misses) to D. Achievements reward milestones such as combos, wins, S grades, caught pets and opened chests, and a daily challenge picks one unlocked song per day that pays double points. Screen changes are validated by a small state machine in `src/states.js`.
- The shop also sells pets (Beat, Nota, Robo, Draco, Astro and Rey Tecla) that react on the title, results and game over screens and add a points bonus. During a level the pet sometimes flies across the screen as a bonus target worth extra points and energy, and once per level it may sacrifice itself to absorb a miss. Falling notes can be tapped at any point of their fall, scoring more the closer they are to the keyboard. The shop also has upgrades: Shield ignores the first misses, Battery reduces energy loss, Magnet raises earned points and Clover improves chest odds. A Second Chance refills half the energy once per level; it is sold in the shop, granted on each player level up and sometimes found in chests.
- Kenney UI Pack reward stars and SpriteAttack's OpenGameArt treasure chests, both CC0.
- A player profile (name and photo) is stored locally in a versioned format ready to sync with a future online account.
- Best times, stars, points, separate music/effect volume levels and theme are saved in the browser.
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
| `src/localRecords.js` | Best times and reward progress stored in `localStorage` |
| `src/style.css` | Dark and light themes |
| `assets/music/` | One song per level in OGG and MP3 |
| `test/` | Unit tests, one file per block: levels, lanes, charts, scoring, economy, screen states and pets |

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

See [CREDITS.md](CREDITS.md) for every song and sound effect with its license.

Files `music1` to `music8` in `assets/music/` were generated with [Suno](https://suno.com/) under its free plan. They are provided for demonstration and personal use only. Do not redistribute them or use them in commercial projects.

The `piano-*` files are piano arrangements of public domain works, rendered with the Salamander Grand Piano samples by Alexander Holm (CC BY 3.0): Twinkle Twinkle Little Star (traditional), Ode to Joy and Für Elise (Beethoven), Minuet in G (Petzold), Greensleeves (traditional), Canon in D (Pachelbel), In the Hall of the Mountain King (Grieg) and Rondo alla Turca (Mozart). Levels 60 to 69 add Happy Birthday to You (Hill sisters, public domain), Brahms' Lullaby, Gymnopédie No. 1 (Satie), Jingle Bells (Pierpont), the first movement motif of Beethoven's Symphony No. 5, the Habanera from Carmen (Bizet), Eine kleine Nachtmusik (Mozart), the Moonlight Sonata (Beethoven), The Entertainer (Joplin) and the Prelude in C major BWV 846 (Bach).

## License

Code and assets, except the music, are licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). See [LICENSE.txt](LICENSE.txt).
