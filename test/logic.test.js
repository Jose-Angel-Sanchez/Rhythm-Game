import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, starsFor, judge, pointsFor, analyzeTempo, onsetEnvelope, distanceToBeat, isUnlocked, formatTime } from '../src/logic.js';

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
  assert.equal(judge(0.15), 'good');
  assert.equal(judge(0.3), 'good');
  assert.equal(pointsFor('perfect'), 2);
  assert.equal(pointsFor('good'), 1);
});

test('tempo analysis finds the beat period and phase of a pulse train', () => {
  const hop = 0.01;
  const envelope = new Float32Array(3000);
  for (let i = 13; i < envelope.length; i += 50) envelope[i] = 1;
  const tempo = analyzeTempo(envelope, hop);
  assert.ok(Math.abs(tempo.period - 0.5) < 1e-9);
  assert.ok(Math.abs(tempo.phase - 0.13) < 1e-9);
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
  assert.equal(isUnlocked(2, { 1: 9000 }), true);
});

test('time is shown in seconds', () => {
  assert.equal(formatTime(12345), '12.35 s');
});
