import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerLevel, rollChest, dailyReward, nextStreak, SKINS, UNIVERSES, PETS, UPGRADES, rewardMultiplier, drainFactor, bonusItem, achievementList, ACHIEVEMENTS, challengeLevel } from '../src/logic.js';

test('shop themes start free and grow in price', () => {
  assert.equal(SKINS[0].price, 0);
  assert.ok(SKINS.slice(1).every((skin, i) => skin.price > SKINS[i].price && skin.minPlayer >= SKINS[i].minPlayer));
  assert.deepEqual(SKINS.slice(-4).map((skin) => skin.id), ['aurora', 'ember', 'mint', 'monochrome']);
  assert.equal(new Set(UNIVERSES.map((u) => u.id)).size, UNIVERSES.length);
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

test('achievements track progress and claims', () => {
  const list = achievementList({ clears: 12, bestCombo: 60 }, ['first-clear']);
  const byId = Object.fromEntries(list.map((a) => [a.id, a]));
  assert.equal(list.length, ACHIEVEMENTS.length);
  assert.equal(byId['first-clear'].claimed, true);
  assert.equal(byId['clears-10'].done, true);
  assert.equal(byId['clears-50'].value, 12);
  assert.equal(byId['combo-150'].done, false);
  assert.ok(ACHIEVEMENTS.every((a) => a.goal > 0 && a.reward > 0));
});

test('the daily challenge is stable for a day and picks an unlocked level', () => {
  const unlocked = [1, 2, 3, 4, 5];
  assert.equal(challengeLevel('2026-12-08', unlocked), challengeLevel('2026-12-08', unlocked));
  assert.ok(unlocked.includes(challengeLevel('2026-12-09', unlocked)));
  assert.equal(challengeLevel('2026-12-08', []), 1);
});
