import { test } from 'node:test';
import assert from 'node:assert/strict';
import { petSvg, petImageUrl } from '../src/pets.js';
import { PETS } from '../src/logic.js';

test('every pet renders its own art with unique gradient ids', () => {
  for (const pet of PETS) {
    const svg = petSvg(pet.id, 'idle', 'a');
    assert.match(svg, new RegExp(`id="a-${pet.id}-g"`));
    assert.match(svg, /class="mascot-eye"/);
  }
  assert.notEqual(petSvg('robo', 'idle', 'a'), petSvg('nota', 'idle', 'a'));
});

test('moods change the mouth and unknown pets fall back to Beat', () => {
  assert.notEqual(petSvg('beat', 'happy'), petSvg('beat', 'sad'));
  assert.equal(petSvg('missing', 'idle', 'x').replaceAll('missing', 'beat'), petSvg('beat', 'idle', 'x'));
});

test('pet images are standalone svg data urls', () => {
  const url = petImageUrl('draco');
  assert.ok(url.startsWith('data:image/svg+xml'));
  assert.match(decodeURIComponent(url), /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
});
