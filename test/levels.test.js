import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LEVELS, isUnlocked } from '../src/logic.js';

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

test('levels unlock in order', () => {
  assert.equal(isUnlocked(1, {}), true);
  assert.equal(isUnlocked(2, {}), false);
  assert.equal(isUnlocked(2, { [LEVELS[0].id]: 9000 }), true);
  assert.equal(isUnlocked(5, {}, [LEVELS[4].id]), true);
});

test("ten public domain piano levels ship audio and score charts", () => {
  const added = LEVELS.slice(59);
  assert.equal(added.length, 10);
  assert.ok(added.every((level) => level.genre === "piano" && level.tempo?.period > 0 && ["mp3", "ogg", "json"].every((ext) => existsSync(`${level.song}.${ext}`))));
});
