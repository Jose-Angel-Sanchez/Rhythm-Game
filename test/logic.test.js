import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LEVELS, customGoal, starsFor, judge, pointsFor, analyzeTempo, onsetEnvelope, distanceToBeat, buildChart, chartFromNotes, multiplierFor, playerLevel, rollChest, dailyReward, nextStreak, isUnlocked, formatTime, chartOptions, MODES, laneFallTime, laneNoteY, laneHoldTailY, laneGrade, isLaneHitWindow, lanePoints, holdEndFromPress, chartFromAuthored, SKINS, UNIVERSES, PETS, UPGRADES, rewardMultiplier, drainFactor, bonusItem } from '../src/logic.js';

test('piano songs come first and every level has a goal and price', () => {
  assert.equal(LEVELS.length, 69);
  assert.ok(LEVELS.slice(0, 8).every((l) => l.song.startsWith('assets/music/piano-') && l.tempo));
  assert.equal(LEVELS[8].song, 'assets/music/music1');
  assert.ok(LEVELS.every((l) => l.goal >= 100));
  assert.equal(LEVELS[0].price, 0);
  assert.ok(LEVELS.slice(1).every((l, i) => l.price >= LEVELS[i].price));
});

test('twelve additional OpenGameArt CC0 levels have both audio formats', () => {
  const addedLevels = LEVELS.slice(31, 43);
  assert.equal(addedLevels.length, 12);
  assert.ok(addedLevels.every((level) =>
    level.id.includes('cc0-')
    && existsSync(`${level.song}.mp3`)
    && existsSync(`${level.song}.ogg`)));
});

test('twelve more CC0 levels have both audio formats', () => {
  const addedLevels = LEVELS.slice(43, 55);
  assert.equal(addedLevels.length, 12);
  assert.ok(addedLevels.every((level) =>
    level.id.includes('cc0-')
    && existsSync(`${level.song}.mp3`)
    && existsSync(`${level.song}.ogg`)));
});

test('four CC0 chiptune levels have both audio formats', () => {
  const addedLevels = LEVELS.slice(55, 59);
  assert.equal(addedLevels.length, 4);
  assert.ok(addedLevels.every((level) =>
    level.id.includes('arcade-cc0-')
    && existsSync(`${level.song}.mp3`)
    && existsSync(`${level.song}.ogg`)));
});

test('spawn upgrade adds notes without changing the song tempo', () => {
  const base = chartOptions(LEVELS[4], MODES[0]);
  const boosted = chartOptions(LEVELS[4], MODES[2]);
  assert.ok(boosted.density > base.density);
  assert.ok(boosted.minGap < base.minGap);
  assert.ok(boosted.subdivision >= base.subdivision);
  assert.equal(boosted.tempo, base.tempo);
});

test('falling notes forgive small timing offsets', () => {
  assert.equal(isLaneHitWindow(10, 9.75), true);
  assert.equal(isLaneHitWindow(10, 10.25), true);
  assert.equal(isLaneHitWindow(10, 9.74), false);
  assert.equal(isLaneHitWindow(10, 10.26), false);
  assert.equal(isLaneHitWindow(10, 8.6, 1.5), true);
  assert.equal(isLaneHitWindow(10, 8.4, 1.5), false);
  assert.equal(laneGrade(0.05), 'perfect');
  assert.equal(laneGrade(-0.12), 'great');
  assert.equal(laneGrade(0.22), 'good');
  assert.equal(lanePoints(0, 1.5), 10);
  assert.ok(lanePoints(-0.2, 1.5) < lanePoints(-0.05, 1.5));
  assert.equal(lanePoints(-1.5, 1.5), 1);
  assert.ok(lanePoints(0.25, 1.5) > 0);
});

test('fall time follows the playable distance and difficulty speed', () => {
  const portrait = laneFallTime(600, 800, MODES[1].life);
  const landscape = laneFallTime(300, 800, MODES[1].life);
  assert.equal(portrait, landscape * 2);
  assert.ok(laneFallTime(60, 300, MODES[3].life) >= 0.45);
  assert.ok(laneFallTime(500, 800, MODES[3].life) < laneFallTime(500, 800, MODES[0].life));
});

test('lane holds last their charted duration from the press, not the fall time', () => {
  assert.equal(holdEndFromPress(4, 5.2, 3.5), 4.7);
  assert.equal(holdEndFromPress(4, 5.2, 4), 5.2);
});

test('lane holds stay at their captured height while their tail counts down', () => {
  const capturedY = laneNoteY(4, 3.8, 600, 50, 1.8);
  assert.ok(capturedY < 600);
  assert.equal(laneNoteY(4, 4.8, 600, 50, 1.8, capturedY), capturedY);
  const tailStart = laneHoldTailY(capturedY, 1, 550, 1.8, 50);
  const tailHalfway = laneHoldTailY(capturedY, 0.5, 550, 1.8, 50);
  assert.ok(tailHalfway > tailStart);
  assert.equal(laneHoldTailY(capturedY, 0, 550, 1.8, 50), capturedY);
});

test('hard falling notes keep a human reaction window and spacing', () => {
  const hard = chartOptions(LEVELS[52], MODES[2]);
  const hardChart = chartFromNotes([[0.5, 0], [0.6, 0], [0.75, 0], [1, 0], [1.25, 0]], { period: 0.5, phase: 0 }, hard);
  assert.equal(hard.subdivision, 2);
  assert.ok(hard.minGap >= 0.3);
  assert.ok(laneFallTime(600, 800, MODES[2].life) >= 1.8);
  assert.ok(hardChart.every((note, index) => index === 0 || note.time - hardChart[index - 1].time >= hard.minGap));
});

test('authored charts keep timing and respect difficulty rules', () => {
  const notes = [{ t: 2, type: 'hold', len: 1 }, { t: 1, type: 'tap' }, { t: 3, type: 'bomb' }];
  const hard = chartFromAuthored(notes, chartOptions(LEVELS[12], MODES[2]));
  assert.deepEqual(hard.map((n) => n.time), [1, 2, 3]);
  assert.equal(hard[1].holdEnd, 3);
  const easy = chartFromAuthored(notes, chartOptions(LEVELS[12], MODES[0]));
  assert.deepEqual(easy.map((n) => [n.time, n.hold, n.bomb]), [[1, false, false], [2, false, false]]);
  assert.ok(LEVELS.every((l) => ['piano', 'rock', 'arcade'].includes(l.genre)));
});

test('shop themes start free and grow in price', () => {
  assert.equal(SKINS[0].price, 0);
  assert.ok(SKINS.slice(1).every((skin, i) => skin.price > SKINS[i].price && skin.minPlayer >= SKINS[i].minPlayer));
  assert.deepEqual(SKINS.slice(-4).map((skin) => skin.id), ['aurora', 'ember', 'mint', 'monochrome']);
  assert.equal(new Set(UNIVERSES.map((u) => u.id)).size, UNIVERSES.length);
});

test('difficulties follow their note rules', () => {
  const [easy, normal, hard, expert] = MODES.map((m) => chartOptions(LEVELS[12], m));
  assert.equal(easy.holdEvery, 0);
  assert.equal(easy.bombEvery, 0);
  assert.ok(normal.holdEvery > 0);
  assert.equal(normal.bombEvery, 0);
  assert.ok(hard.holdEvery > 0 && hard.bombEvery > 0);
  assert.equal(expert.holdEvery, 0);
  assert.ok(expert.bombEvery > 0);
  assert.deepEqual(MODES.map((m) => m.maxSingles), [1, 2, 2, 3]);
});

test('stars follow accuracy', () => {
  assert.equal(starsFor(0.9), 3);
  assert.equal(starsFor(0.899), 2);
  assert.equal(starsFor(0.75), 2);
  assert.equal(starsFor(0.749), 1);
});

test('custom song goal scales to playable notes and excludes bombs', () => {
  assert.equal(customGoal([{ bomb: false }, { bomb: true }, { bomb: false }]), 10);
  assert.equal(customGoal([]), 1);
});

test('player level grows without a cap', () => {
  assert.deepEqual(playerLevel(0), { level: 1, current: 0, needed: 1000 });
  assert.equal(playerLevel(1000).level, 2);
  assert.ok(playerLevel(50_000_000).level > 100);
});

test('chests, daily rewards and streaks', () => {
  assert.equal(rollChest(() => 0.01).multiplier, 3);
  assert.equal(rollChest(() => 0.9).multiplier, 0.25);
  assert.equal(dailyReward(1), 100);
  assert.equal(dailyReward(30), 700);
  assert.equal(nextStreak('2026-12-06', '2026-12-07', 3), 4);
  assert.equal(nextStreak('2026-12-01', '2026-12-07', 3), 1);
  assert.equal(nextStreak('2026-12-07', '2026-12-07', 3), 3);
});

test('hits are graded by distance to the note time', () => {
  assert.equal(judge(0.2, 1), 'perfect');
  assert.equal(judge(0.5, 1), 'great');
  assert.equal(judge(0.9, 1), 'good');
  assert.equal(pointsFor(0, 1), 10);
  assert.equal(pointsFor(0.5, 1), 5);
  assert.equal(pointsFor(0.99, 1), 1);
  assert.ok(pointsFor(0.2, 1) > pointsFor(0.6, 1));
  assert.equal(multiplierFor(14), 1);
  assert.equal(multiplierFor(15), 2);
  assert.equal(multiplierFor(30), 3);
});

test('charts place notes on strong beats of the grid with holds and spacing', () => {
  const hop = 0.01;
  const envelope = new Float32Array(6000);
  for (let i = 13; i < envelope.length; i += 50) envelope[i] = 1;
  const tempo = analyzeTempo(envelope, hop);
  const chart = buildChart(envelope, hop, tempo, { subdivision: 2, density: 0.6, holdEvery: 4, minGap: 0.3 });
  assert.ok(chart.length > 50);
  for (const note of chart) {
    const beats = (note.time - tempo.phase) / tempo.period;
    assert.ok(Math.abs(beats - Math.round(beats)) < 0.01);
  }
  assert.ok(chart.some((note) => note.hold && note.holdEnd > note.time));
  assert.ok(chart.every((note) => note.x >= 0.1 && note.x <= 0.9 && note.y >= 0.1 && note.y <= 0.9));
});

test('tempo analysis finds the beat period and phase of a pulse train', () => {
  const hop = 0.01;
  const envelope = new Float32Array(3000);
  for (let i = 13; i < envelope.length; i += 50) envelope[i] = 1;
  const tempo = analyzeTempo(envelope, hop);
  assert.ok(Math.abs(tempo.period - 0.5) < 0.002);
  assert.ok(Math.abs(tempo.phase - 0.13) < 0.01);
  assert.ok(distanceToBeat(tempo, 1.14) < 0.02);
  assert.ok(distanceToBeat(tempo, 1.38) > 0.2);
});

test('onset envelope rises on a bass hit', () => {
  const rate = 8000;
  const samples = new Float32Array(rate);
  for (let i = rate / 2; i < rate; i++) samples[i] = Math.sin((i / rate) * 2 * Math.PI * 60);
  const envelope = onsetEnvelope(samples, rate, 256);
  const peak = envelope.indexOf(Math.max(...envelope));
  assert.ok(Math.abs(peak * 256 - rate / 2) <= 512);
});

test('levels unlock in order', () => {
  assert.equal(isUnlocked(1, {}), true);
  assert.equal(isUnlocked(2, {}), false);
  assert.equal(isUnlocked(2, { [LEVELS[0].id]: 9000 }), true);
  assert.equal(isUnlocked(5, {}, [LEVELS[4].id]), true);
});

test('time is shown in seconds', () => {
  assert.equal(formatTime(12345), '12.35 s');
});

test('pets and upgrades scale rewards and protect the player', () => {
  assert.equal(PETS[0].price, 0);
  assert.ok(PETS.every((p, i) => i === 0 || p.price > PETS[i - 1].price));
  assert.ok(UPGRADES.every((u) => u.prices.length === 3 && u.minPlayer.length === 3));
  assert.equal(rewardMultiplier('beat', 0), 1);
  assert.equal(rewardMultiplier('rey', 3), 1.35);
  assert.equal(rewardMultiplier('missing'), 1);
  assert.equal(drainFactor(3).toFixed(2), '0.64');
  assert.equal(bonusItem(() => 0.1), 'revive');
  assert.equal(bonusItem(() => 0.5), null);
  assert.equal(rollChest(() => 0.045, 0).multiplier, 1);
  assert.equal(rollChest(() => 0.045, 3).multiplier, 3);
});

test("ten public domain piano levels ship audio and score charts", () => {
  const added = LEVELS.slice(59);
  assert.equal(added.length, 10);
  assert.ok(added.every((level) => level.genre === "piano" && level.tempo?.period > 0 && ["mp3", "ogg", "json"].every((ext) => existsSync(`${level.song}.${ext}`))));
});
