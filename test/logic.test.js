import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, starsFor, judge, pointsFor, createBeatDetector, isUnlocked, formatTime } from '../src/logic.js';

test('levels keep the original goals and one song each', () => {
  assert.deepEqual(LEVELS.map((l) => l.goal), [10, 23, 45, 70, 100, 130, 160, 190]);
  assert.equal(LEVELS[7].song, 'assets/music/music8');
});

test('stars scale with the level goal', () => {
  assert.equal(starsFor(10, 6), 3);
  assert.equal(starsFor(10, 9), 2);
  assert.equal(starsFor(10, 11), 1);
});

test('on-beat hits are perfect and worth double', () => {
  assert.equal(judge(0.05), 'perfect');
  assert.equal(judge(0.3), 'good');
  assert.equal(pointsFor('perfect'), 2);
  assert.equal(pointsFor('good'), 1);
});

test('beat detector fires on energy spikes, respects the gap and falls back on silence', () => {
  const detect = createBeatDetector();
  assert.equal(detect(0.9, 0), true);
  assert.equal(detect(0.9, 0.1), false);
  let t = 0.2;
  for (; t < 1; t += 0.05) detect(0.3, t);
  assert.equal(detect(0.9, t), true);
  const quiet = createBeatDetector();
  quiet(0.9, 0);
  assert.equal(quiet(0, 0.5), false);
  assert.equal(quiet(0, 0.9), true);
});

test('levels unlock in order', () => {
  assert.equal(isUnlocked(1, {}), true);
  assert.equal(isUnlocked(2, {}), false);
  assert.equal(isUnlocked(2, { 1: 9000 }), true);
});

test('time is shown in seconds', () => {
  assert.equal(formatTime(12345), '12.35 s');
});
