import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, chartFromNotes, chartOptions, MODES, laneFallTime, laneNoteY, laneHoldTailY, laneGrade, isLaneHitWindow, lanePoints, holdEndFromPress, hueFor, BOMB_HUE } from '../src/logic.js';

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

test('harder modes make falling notes faster', () => {
  const falls = MODES.map((m) => laneFallTime(600, 800, m.life) / m.fall);
  for (let i = 1; i < falls.length; i++) assert.ok(falls[i] < falls[i - 1]);
});

test('note colors never look like bombs', () => {
  for (let h = 0; h < 720; h += 7) {
    const tone = hueFor(h);
    if (h % 360 !== 0 && h !== BOMB_HUE) assert.ok(tone >= 50 && tone <= 330, `${h} -> ${tone}`);
    const bts = hueFor(h, true);
    if (h % 360 !== 0 && h !== BOMB_HUE) assert.ok(bts >= 262 && bts <= 308, `bts ${h} -> ${bts}`);
  }
  assert.equal(hueFor(BOMB_HUE), BOMB_HUE);
});
