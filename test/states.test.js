import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCREENS, canTransition, nextState } from '../src/states.js';

test('screens follow the game flow', () => {
  assert.ok(canTransition('title', 'select'));
  assert.ok(canTransition('select', 'countdown'));
  assert.ok(canTransition('countdown', 'playing'));
  assert.ok(canTransition('playing', 'pause'));
  assert.ok(canTransition('pause', 'countdown'));
  assert.ok(canTransition('playing', 'ending'));
  assert.ok(canTransition('ending', 'results'));
  assert.ok(canTransition('playing', 'failing'));
  assert.ok(canTransition('failing', 'failed'));
  assert.ok(canTransition('results', 'countdown'));
  assert.ok(canTransition('failed', 'select'));
});

test('invalid jumps are rejected', () => {
  assert.equal(canTransition('title', 'playing'), false);
  assert.equal(canTransition('playing', 'title'), false);
  assert.equal(canTransition('ending', 'failed'), false);
  assert.equal(canTransition('unknown', 'title'), false);
  assert.throws(() => nextState('select', 'results'));
  assert.equal(nextState('title', 'title'), 'title');
});

test('every screen can reach a menu', () => {
  const reach = (from, seen = new Set()) => {
    if (from === 'title' || from === 'select') return true;
    seen.add(from);
    return SCREENS.some((to) => !seen.has(to) && canTransition(from, to) && reach(to, seen));
  };
  assert.ok(SCREENS.every((screen) => reach(screen)));
});
