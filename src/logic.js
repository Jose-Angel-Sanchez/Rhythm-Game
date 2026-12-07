export const GOALS = [110, 140, 350, 130, 260, 520, 380, 800, 390, 150, 240];
const TIERS = [0, 1, 2, 3, 4, 5, 6, 7, 2, 3, 4];

const DIFFICULTIES = ['Fácil', 'Normal', 'Difícil', 'Intenso', 'Experto', 'Experto+', 'Maestro', 'Leyenda', 'Piano I', 'Piano II', 'Piano III'];
const HUES = [190, 160, 120, 45, 20, 340, 290, 255, 210, 175, 310];

export const LEVELS = GOALS.map((goal, index) => {
  const i = TIERS[index];
  return {
  number: index + 1,
  goal,
  difficulty: DIFFICULTIES[index],
  hue: HUES[index],
  song: `assets/music/music${index + 1}`,
  approach: Math.max(0.6, 1.15 - i * 0.07),
  subdivision: i < 2 ? 1 : 2,
  density: Math.min(0.85, 0.45 + i * 0.06),
  holdEvery: Math.max(5, 9 - i),
  bombEvery: i < 1 ? 0 : Math.max(7, 14 - i),
  minGap: Math.max(0.2, 0.5 - i * 0.045),
  };
});

export function starsFor(accuracy) {
  if (accuracy >= 0.95) return 3;
  if (accuracy >= 0.8) return 2;
  return 1;
}

export function playerLevel(total) {
  let level = 1;
  let floor = 0;
  let need = 300;
  while (total >= floor + need) {
    floor += need;
    level += 1;
    need = Math.round(300 * level ** 1.35);
  }
  return { level, current: total - floor, needed: need };
}

export function rollChest(random = Math.random) {
  const roll = random();
  if (roll < 0.04) return { multiplier: 3, label: '¡JACKPOT!' };
  if (roll < 0.18) return { multiplier: 1, label: '¡Cofre épico!' };
  if (roll < 0.5) return { multiplier: 0.5, label: 'Cofre raro' };
  return { multiplier: 0.25, label: 'Cofre común' };
}

export function dailyReward(streak) {
  return 100 * Math.min(Math.max(1, streak), 7);
}

export function nextStreak(lastDay, today, streak) {
  if (lastDay === today) return streak;
  const gap = Math.round((Date.parse(today) - Date.parse(lastDay)) / 86400000);
  return gap === 1 ? streak + 1 : 1;
}

export const HIT_WINDOW = 0.16;

export function judge(offset) {
  const distance = Math.abs(offset);
  if (distance <= 0.05) return 'perfect';
  if (distance <= 0.1) return 'great';
  return distance <= HIT_WINDOW ? 'good' : 'miss';
}

export function pointsFor(grade) {
  return grade === 'perfect' ? 2 : grade === 'miss' ? 0 : 1;
}

export function multiplierFor(combo) {
  return combo >= 30 ? 3 : combo >= 15 ? 2 : 1;
}

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export function buildChart(envelope, hopSeconds, tempo, options, duration = envelope.length * hopSeconds) {
  const { subdivision = 1, density = 0.5, holdEvery = 8, bombEvery = 0, minGap = 0.25, seed = 7 } = options;
  const step = tempo.period / subdivision;
  const radius = Math.max(1, Math.round(Math.min(0.07, step * 0.3) / hopSeconds));
  const peakNear = (time) => {
    const center = Math.round(time / hopSeconds);
    let peak = 0;
    let at = center;
    for (let i = Math.max(0, center - radius); i <= Math.min(envelope.length - 1, center + radius); i++) {
      if (envelope[i] > peak) {
        peak = envelope[i];
        at = i;
      }
    }
    return { peak, at: at * hopSeconds };
  };
  const slots = [];
  for (let time = tempo.phase; time < duration - 0.5; time += step) {
    const { peak, at } = peakNear(time);
    if (time >= 1) slots.push({ time: peak > 0 ? at : time, strength: peak, onBeat: Math.abs((time - tempo.phase) / tempo.period - Math.round((time - tempo.phase) / tempo.period)) < 0.01 });
  }
  const sorted = slots.map((slot) => slot.strength).sort((a, b) => a - b);
  const threshold = sorted[Math.floor(sorted.length * (1 - density))] ?? 0;
  const random = seeded(seed);
  const notes = [];
  let x = 0.5;
  let y = 0.5;
  let holdDue = false;
  for (const slot of slots) {
    if (slot.strength < threshold || slot.strength <= 0) continue;
    if (notes.length && slot.time - notes[notes.length - 1].time < minGap - 1e-6) continue;
    const index = notes.length;
    const angle = random() * Math.PI * 2;
    const jump = 0.18 + random() * 0.22;
    x = Math.min(0.9, Math.max(0.1, x + Math.cos(angle) * jump));
    y = Math.min(0.9, Math.max(0.1, y + Math.sin(angle) * jump));
    const note = { time: slot.time, x, y, hold: false, bomb: false };
    if (holdEvery && index % holdEvery === holdEvery - 1) holdDue = true;
    if (bombEvery && index % bombEvery === bombEvery - 1 && !slot.onBeat) note.bomb = true;
    else if (holdDue && slot.onBeat) {
      holdDue = false;
      note.hold = true;
      note.holdEnd = slot.time + tempo.period * (random() < 0.5 ? 1 : 2);
    }
    notes.push(note);
  }
  return notes;
}

export const DEFAULT_TEMPO = { period: 0.5, phase: 0 };

export function onsetEnvelope(samples, sampleRate, hop = 512) {
  const frames = Math.floor(samples.length / hop);
  const envelope = new Float32Array(frames);
  const alpha = 1 - Math.exp((-2 * Math.PI * 150) / sampleRate);
  let low = 0;
  let previousLow = 0;
  let previousFull = 0;
  for (let f = 0; f < frames; f++) {
    let lowEnergy = 0;
    let fullEnergy = 0;
    for (let i = f * hop, end = i + hop; i < end; i++) {
      low += alpha * (samples[i] - low);
      lowEnergy += low * low;
      fullEnergy += samples[i] * samples[i];
    }
    const lowLog = Math.log1p(1000 * Math.sqrt(lowEnergy / hop));
    const fullLog = Math.log1p(1000 * Math.sqrt(fullEnergy / hop));
    envelope[f] = Math.max(0, lowLog - previousLow) + 0.5 * Math.max(0, fullLog - previousFull);
    previousLow = lowLog;
    previousFull = fullLog;
  }
  let mean = 0;
  for (const value of envelope) mean += value;
  mean /= frames || 1;
  for (let f = 0; f < frames; f++) envelope[f] = Math.max(0, envelope[f] - mean);
  return envelope;
}

export function analyzeTempo(envelope, hopSeconds, minBpm = 80, maxBpm = 160) {
  const minLag = Math.round(60 / maxBpm / hopSeconds);
  const maxLag = Math.round(60 / minBpm / hopSeconds);
  if (envelope.length < maxLag * 4) return DEFAULT_TEMPO;
  let bestLag = minLag;
  let bestScore = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let score = 0;
    for (let i = lag; i < envelope.length; i++) score += envelope[i] * envelope[i - lag];
    score /= envelope.length - lag;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  let bestOffset = 0;
  let bestSum = -Infinity;
  for (let offset = 0; offset < bestLag; offset++) {
    let sum = 0;
    for (let i = offset; i < envelope.length; i += bestLag) sum += envelope[i];
    if (sum > bestSum) {
      bestSum = sum;
      bestOffset = offset;
    }
  }
  let period = bestLag;
  let phase = bestOffset;
  let best = -Infinity;
  for (let candidate = bestLag - 1; candidate <= bestLag + 1; candidate += 0.02) {
    for (let offset = 0; offset < candidate; offset += 0.5) {
      let sum = 0;
      for (let position = offset; position < envelope.length; position += candidate) sum += envelope[Math.round(position)];
      if (sum > best) {
        best = sum;
        period = candidate;
        phase = offset;
      }
    }
  }
  return { period: period * hopSeconds, phase: phase * hopSeconds };
}

export function beatIndex(tempo, time) {
  return Math.floor((time - tempo.phase) / tempo.period);
}

export function distanceToBeat(tempo, time) {
  const k = beatIndex(tempo, time);
  const before = tempo.phase + k * tempo.period;
  return Math.min(time - before, before + tempo.period - time);
}

export function isUnlocked(levelNumber, records) {
  return levelNumber === 1 || Boolean(records[levelNumber - 1]);
}

export function formatTime(ms) {
  return `${(ms / 1000).toFixed(2)} s`;
}
