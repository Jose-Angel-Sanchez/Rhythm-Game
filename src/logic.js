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
}));

export function starsFor(goal, seconds) {
  if (seconds <= goal * 0.6) return 3;
  if (seconds <= goal) return 2;
  return 1;
}

export function judge(secondsSinceBeat) {
  return secondsSinceBeat <= 0.12 ? 'perfect' : 'good';
}

export function pointsFor(grade) {
  return grade === 'perfect' ? 2 : 1;
}

export function createBeatDetector({ threshold = 1.3, floor = 0.16, minGap = 0.26, fallback = 0.85, decay = 0.9 } = {}) {
  let average = 0;
  let last = -Infinity;
  return (energy, time) => {
    const onset = energy > floor && energy > average * threshold && time - last >= minGap;
    average = average * decay + energy * (1 - decay);
    if (onset || time - last >= fallback) {
      last = time;
      return true;
    }
    return false;
  };
}

export function isUnlocked(levelNumber, records) {
  return levelNumber === 1 || Boolean(records[levelNumber - 1]);
}

export function formatTime(ms) {
  return `${(ms / 1000).toFixed(2)} s`;
}
