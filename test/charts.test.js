import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, analyzeTempo, onsetEnvelope, distanceToBeat, buildChart, chartOptions, MODES, chartFromAuthored } from '../src/logic.js';

test('spawn upgrade adds notes without changing the song tempo', () => {
  const base = chartOptions(LEVELS[4], MODES[0]);
  const boosted = chartOptions(LEVELS[4], MODES[2]);
  assert.ok(boosted.density > base.density);
  assert.ok(boosted.minGap < base.minGap);
  assert.ok(boosted.subdivision >= base.subdivision);
  assert.equal(boosted.tempo, base.tempo);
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
