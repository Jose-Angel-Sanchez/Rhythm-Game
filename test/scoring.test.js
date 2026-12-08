import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customGoal, starsFor, judge, pointsFor, multiplierFor, formatTime, gradeFor, betterGrade } from '../src/logic.js';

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

test('time is shown in seconds', () => {
  assert.equal(formatTime(12345), '12.35 s');
});

test('grades reward clean runs', () => {
  assert.equal(gradeFor(1, 0), 'S');
  assert.equal(gradeFor(0.95, 1), 'A');
  assert.equal(gradeFor(0.86, 3), 'B');
  assert.equal(gradeFor(0.72, 9), 'C');
  assert.equal(gradeFor(0.4, 20), 'D');
  assert.equal(betterGrade('B', 'S'), 'S');
  assert.equal(betterGrade('A', 'C'), 'A');
});
