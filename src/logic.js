export const GOALS = [10, 23, 45, 70, 100, 130, 160, 190];

const DIFFICULTIES = ['Fácil', 'Normal', 'Difícil', 'Intenso', 'Experto', 'Experto+', 'Maestro', 'Leyenda'];
const HUES = [190, 160, 120, 45, 20, 340, 290, 255];

export const LEVELS = GOALS.map((goal, i) => ({
  number: i + 1,
  goal,
  difficulty: DIFFICULTIES[i],
  hue: HUES[i],
  song: `assets/music/music${i + 1}`,
  maxSpheres: 8 + i * 3,
  perBeat: 1 + Math.floor(i / 3),
  speed: 1 + i * 0.18,
  lifetime: Math.max(2.4, 4.6 - i * 0.3),
  hazardChance: 0.12 + i * 0.025,
  holdChance: 0.14 + i * 0.02,
  beatsPerSpawn: i < 2 ? 2 : 1,
}));

export function starsFor(goal, seconds) {
  if (seconds <= goal * 0.6) return 3;
  if (seconds <= goal) return 2;
  return 1;
}

export function judge(secondsFromBeat) {
  return secondsFromBeat <= 0.1 ? 'perfect' : 'good';
}

export function pointsFor(grade) {
  return grade === 'perfect' ? 2 : 1;
}

export const DEFAULT_TEMPO = { period: 0.5, phase: 0 };

export function onsetEnvelope(samples, sampleRate, hop = 512) {
  const frames = Math.floor(samples.length / hop);
  const envelope = new Float32Array(frames);
  const alpha = 1 - Math.exp((-2 * Math.PI * 150) / sampleRate);
  let low = 0;
  let previous = 0;
  for (let f = 0; f < frames; f++) {
    let energy = 0;
    for (let i = f * hop, end = i + hop; i < end; i++) {
      low += alpha * (samples[i] - low);
      energy += low * low;
    }
    energy = Math.sqrt(energy / hop);
    envelope[f] = Math.max(0, energy - previous);
    previous = energy;
  }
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
  return { period: bestLag * hopSeconds, phase: bestOffset * hopSeconds };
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
