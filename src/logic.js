const TRACKS = [
  ['piano-twinkle', 'Estrellita', 0, 50, 500, 0.5],
  ['piano-ode', 'Oda a la alegría', 0, 210, 600, 0.42],
  ['piano-minuet', 'Minueto en Sol', 1, 140, 550, 0.45],
  ['piano-greensleeves', 'Greensleeves', 1, 100, 550, 0.42],
  ['piano-elise', 'Para Elisa', 2, 175, 550, 0.6],
  ['piano-canon', 'Canon en Re', 2, 310, 550, 0.46],
  ['piano-king', 'Rey de la montaña', 3, 15, 600, 0.4],
  ['piano-turca', 'Marcha turca', 4, 330, 800, 0.5],
  ['music1', 'Fácil', 1, 190, 450],
  ['music2', 'Normal', 2, 160, 500],
  ['music3', 'Difícil', 3, 120, 600],
  ['music4', 'Intenso', 3, 45, 700],
  ['music5', 'Experto', 4, 20, 750],
  ['music6', 'Experto+', 5, 340, 800],
  ['music7', 'Maestro', 6, 290, 800],
  ['music8', 'Leyenda', 7, 255, 1050],
  ['rock-ransom', 'Rock City Ransom', 4, 15, 950],
  ['rock-downtown', 'Downtown Destruction', 5, 0, 1050],
  ['arcade-boss', 'Boss Fight', 2, 120, 700],
  ['arcade-stage', 'Stage 2', 1, 60, 650],
  ['arcade-stage1', 'Stage 1', 0, 100, 450],
  ['rock-goblins', 'Groovy Goblins', 2, 140, 700],
  ['rock-berserker', 'Hammer of the Berserker', 3, 0, 600],
  ['rock-spike', 'Last Spike', 3, 30, 650],
  ['rock-warp', 'Welcome to Warp Zone', 3, 190, 750],
  ['rock-gnosis', 'This Mad Gnosis', 4, 300, 900],
  ['rock-elf', 'Youthful Elf Seeking Adventure', 4, 220, 1300],
  ['rock-nosferatu', 'Castle Nosferatu', 5, 350, 850],
  ['rock-toadstool', 'Anarchy in the Toadstool Kingdom', 6, 90, 1500],
  ['rock-speed', 'Cheap Speed Think Fast', 7, 10, 900],
  ['rock-thrash', 'Plutonian Thrash', 7, 280, 1800],
  ['arcade-cc0-ascended-nostalgia', 'Ascended Nostalgia', 3, 210, 850],
  ['arcade-cc0-augmented-pathway', 'Augmented Pathway', 3, 265, 850],
  ['arcade-cc0-benny-record', 'Benny Where Is My Record', 4, 35, 950],
  ['arcade-cc0-colorless-machine', 'Colorless Machine', 4, 195, 900],
  ['arcade-cc0-diminished-man', 'Diminished Man', 5, 300, 1000],
  ['arcade-cc0-exotic-dome', 'Exotic Dome', 4, 55, 900],
  ['arcade-cc0-husband-ragtime', 'Husband Of Ragtime', 3, 40, 850],
  ['arcade-cc0-monument-chocolate', 'The Monument Of Chocolate Jack', 5, 120, 1000],
  ['arcade-cc0-yellow-goof', 'Yellow Goof', 5, 185, 1050],
  ['rock-cc0-brazilian-swing', 'Brazilian Swing From The Northeast', 3, 25, 800],
  ['arcade-cc0-floresta-chuva', 'Floresta Chuva Unimisto', 4, 155, 900],
  ['arcade-cc0-futurista', 'Futurista Unimisto', 5, 275, 1050],
  ['arcade-cc0-nes-boss', 'NES Boss', 4, 0, 900],
  ['arcade-cc0-nes-map', 'NES Map', 3, 210, 800],
  ['arcade-cc0-nes-mars', 'NES Mars', 4, 10, 850],
  ['arcade-cc0-nes-mercury', 'NES Mercury', 4, 40, 900],
  ['arcade-cc0-nes-venus', 'NES Venus', 3, 60, 750],
  ['arcade-cc0-sector', 'Sector', 4, 240, 900],
  ['arcade-cc0-pulse', 'Pulse', 5, 300, 1050],
  ['arcade-cc0-urgent', 'Urgent', 5, 350, 1100],
  ['piano-cc0-spooky-waltz', 'Spooky Waltz', 4, 260, 1000],
  ['piano-cc0-cute-tune', 'Cute Tune', 3, 340, 900],
  ['piano-cc0-sad-tune', 'Sad Tune', 4, 200, 1000],
  ['piano-cc0-happy-polka', 'Happy Polka', 5, 100, 1100],
  ['arcade-cc0-starlight-city', 'Starlight City', 4, 190, 950],
  ['arcade-cc0-hush-hamlet', 'Hush Hamlet', 3, 275, 850],
  ['arcade-cc0-the-cool-factor', 'The Cool Factor', 5, 45, 1050],
  ['arcade-cc0-sideways-city', 'Sideways City', 4, 145, 900],
  ['piano-birthday', 'Cumpleaños feliz', 0, 330, 450, 0.42],
  ['piano-lullaby', 'Canción de cuna de Brahms', 0, 230, 350, 0.5],
  ['piano-gymnopedie', 'Gymnopédie n.º 1', 1, 200, 200, 0.62],
  ['piano-jingle', 'Jingle Bells', 1, 0, 600, 0.32],
  ['piano-fifth', 'Quinta sinfonía', 2, 350, 250, 0.36],
  ['piano-habanera', 'Habanera de Carmen', 2, 15, 350, 0.42],
  ['piano-nachtmusik', 'Pequeña serenata nocturna', 2, 160, 400, 0.36],
  ['piano-moonlight', 'Sonata Claro de luna', 3, 240, 500, 0.62],
  ['piano-entertainer', 'The Entertainer', 3, 45, 550, 0.6],
  ['piano-prelude', 'Preludio en Do de Bach', 3, 190, 800, 0.5],
];

export const LEVELS = TRACKS.map(([id, difficulty, tier, hue, goal, period], index) => ({
  number: index + 1,
  id,
  genre: id.startsWith('piano-') ? 'piano' : id.startsWith('arcade-') ? 'arcade' : 'rock',
  goal,
  difficulty,
  hue,
  tier,
  price: index === 0 ? 0 : Math.min(60000, Math.round((1500 * 1.28 ** (index - 1)) / 100) * 100),
  minPlayer: index === 0 ? 1 : 1 + Math.floor(index * 0.6),
  song: `assets/music/${id}`,
  tempo: period ? { period, phase: 0.5 % period } : null,
  life: Math.max(0.95, 1.6 - tier * 0.09),
  holdEvery: Math.max(6, 10 - tier),
  bombEvery: tier < 1 ? 0 : Math.max(8, 15 - tier),
}));

export const MODES = [
  { name: 'Fácil', fall: 1, boost: 0, gap: 1.8, life: 1.6, reward: 1, drain: 0.035, holds: false, bombs: false, maxSingles: 1, price: 0, minPlayer: 1 },
  { name: 'Normal', fall: 1.25, boost: 1, gap: 1.35, life: 1.45, reward: 1.5, drain: 0.045, holds: true, bombs: false, maxSingles: 2, price: 0, minPlayer: 1 },
  { name: 'Difícil', fall: 1.55, boost: 2, gap: 1.05, life: 1.25, reward: 2, drain: 0.055, holds: true, bombs: true, maxSingles: 2, price: 15000, minPlayer: 5 },
  { name: 'Experto', fall: 1.9, boost: 3, gap: 0.9, life: 1.1, reward: 3, drain: 0.065, holds: false, bombs: true, maxSingles: 3, price: 45000, minPlayer: 10 },
];

export const LANE_WINDOW = 0.25;
export const BOMB_HUE = 350;

// Keeps notes and effects clear of the bomb red: BTS stays purple, other themes skip red and orange. Hue 0 is the neutral grey label.
export function hueFor(h, bts = false) {
  if (h === 0 || h === BOMB_HUE) return h;
  h = ((h % 360) + 360) % 360;
  if (bts) return 262 + (h % 46);
  if (h < 50) return 50 + h * 0.8;
  return h > 330 ? 300 + (h - 330) : h;
}

export function laneFallTime(distance, viewportHeight, difficultyLife) {
  const pixelsPerSecond = Math.max(180, viewportHeight / (2 * difficultyLife));
  return Math.max(0.45, distance / pixelsPerSecond);
}

export function laneNoteY(noteTime, now, hitLine, top, fallDuration, heldY) {
  if (Number.isFinite(heldY)) return heldY;
  return hitLine - ((noteTime - now) / fallDuration) * (hitLine - top);
}

export function laneHoldTailY(headY, remaining, distance, fallDuration, top) {
  const speed = distance / Math.max(0.45, fallDuration);
  return Math.max(top, headY - Math.max(0, remaining) * speed);
}

export function laneGrade(offset) {
  const distance = Math.abs(offset);
  if (distance <= 0.09) return 'perfect';
  return distance <= 0.16 ? 'great' : 'good';
}

export function isLaneHitWindow(noteTime, currentTime, fallDuration = LANE_WINDOW) {
  const offset = currentTime - noteTime;
  return offset >= -Math.max(LANE_WINDOW, fallDuration) && offset <= LANE_WINDOW;
}

export function lanePoints(offset, fallDuration = LANE_WINDOW) {
  const duration = Math.max(LANE_WINDOW, fallDuration);
  return Math.max(1, Math.round(10 * (1 - Math.min(1, Math.abs(offset) / duration))));
}

export function holdEndFromPress(noteTime, holdEnd, pressedAt) {
  return pressedAt + Math.max(0, holdEnd - noteTime);
}

export const CHART_MODES = ['facil', 'normal', 'dificil', 'experto'];

export function chartFromAuthored(notes, options) {
  const { holdEvery = 0, bombEvery = 0, seed = 7 } = options;
  const random = seeded(seed);
  let x = 0.5;
  let y = 0.5;
  return notes
    .filter((note) => Number.isFinite(note.t) && (note.type !== 'bomb' || bombEvery))
    .sort((a, b) => a.t - b.t)
    .map((note) => {
      const angle = random() * Math.PI * 2;
      const jump = 0.18 + random() * 0.22;
      x = Math.min(0.9, Math.max(0.1, x + Math.cos(angle) * jump));
      y = Math.min(0.9, Math.max(0.1, y + Math.sin(angle) * jump));
      const hold = note.type === 'hold' && holdEvery > 0;
      return { time: note.t, x, y, hold, bomb: note.type === 'bomb', ...(hold ? { holdEnd: note.t + Math.max(0.3, note.len || 0.5) } : {}) };
    });
}

export const SKINS = [
  { id: 'default', name: 'Noche', price: 0, minPlayer: 1 },
  { id: 'sunset', name: 'Atardecer', price: 4000, minPlayer: 2 },
  { id: 'ocean', name: 'Océano', price: 8000, minPlayer: 3 },
  { id: 'forest', name: 'Bosque', price: 12000, minPlayer: 4 },
  { id: 'gold', name: 'Oro', price: 25000, minPlayer: 6 },
  { id: 'vapor', name: 'Vaporwave', price: 40000, minPlayer: 8 },
  { id: 'ice', name: 'Hielo', description: 'Azules fríos para el tablero y el menú.', price: 52000, minPlayer: 9 },
  { id: 'arcade', name: 'Arcade', description: 'Cian y magenta con energía retro.', price: 68000, minPlayer: 11 },
  { id: 'pulse', name: 'Pulso', description: 'Rojos intensos para cada partida.', price: 86000, minPlayer: 13 },
  { id: 'cosmos', name: 'Cosmos', description: 'Violeta y turquesa para un ambiente espacial.', price: 110000, minPlayer: 15 },
  { id: 'aurora', name: 'Aurora', description: 'Destellos verdes y violetas.', price: 130000, minPlayer: 17 },
  { id: 'ember', name: 'Brasa', description: 'Naranja cálido con reflejos dorados.', price: 155000, minPlayer: 19 },
  { id: 'mint', name: 'Menta', description: 'Verde fresco con acentos luminosos.', price: 185000, minPlayer: 22 },
  { id: 'monochrome', name: 'Monocromo', description: 'Contraste plateado y blanco.', price: 225000, minPlayer: 25 },
];

export const UNIVERSES = [
  { id: 'classic', name: 'Clásico' },
  { id: 'space', name: 'Espacial' },
  { id: 'depth', name: '3D' },
  { id: 'sketch', name: 'Boceto' },
  { id: 'minimal', name: 'Minimalista' },
];

export const PETS = [
  { id: 'beat', name: 'Beat', description: 'Tu compañero de siempre, con audífonos.', price: 0, minPlayer: 1, bonus: 0 },
  { id: 'nota', name: 'Nota', description: 'Gatita musical. +3 % de puntos al ganar.', price: 3000, minPlayer: 2, bonus: 0.03 },
  { id: 'robo', name: 'Robo', description: 'Robot con visor de neón. +6 % de puntos.', price: 9000, minPlayer: 4, bonus: 0.06 },
  { id: 'draco', name: 'Draco', description: 'Dragón de cuernos dorados. +10 % de puntos.', price: 22000, minPlayer: 7, bonus: 0.1 },
  { id: 'astro', name: 'Astro', description: 'Explorador con casco espacial. +15 % de puntos.', price: 48000, minPlayer: 10, bonus: 0.15 },
  { id: 'rey', name: 'Rey Tecla', description: 'Monarca del piano. +20 % de puntos.', price: 95000, minPlayer: 14, bonus: 0.2 },
];

export const UPGRADES = [
  { id: 'shield', name: 'Escudo', description: 'Ignora fallos al inicio de cada nivel.', effect: (n) => `${n} fallo${n === 1 ? '' : 's'} sin daño`, prices: [5000, 14000, 32000], minPlayer: [2, 5, 9] },
  { id: 'battery', name: 'Batería', description: 'Cada fallo quita menos energía.', effect: (n) => `-${n * 12} % de daño`, prices: [6000, 16000, 36000], minPlayer: [3, 6, 10] },
  { id: 'magnet', name: 'Imán', description: 'Más puntos al terminar un nivel.', effect: (n) => `+${n * 5} % de puntos`, prices: [8000, 20000, 45000], minPlayer: [3, 7, 12] },
  { id: 'luck', name: 'Trébol', description: 'Mejores cofres con más frecuencia.', effect: (n) => `+${n * 8} % de suerte`, prices: [7000, 18000, 40000], minPlayer: [4, 8, 13] },
];

export const REVIVE_PRICE = 2500;

export function rewardMultiplier(petId, magnet = 0) {
  const pet = PETS.find((p) => p.id === petId) ?? PETS[0];
  return 1 + pet.bonus + magnet * 0.05;
}

export function drainFactor(battery = 0) {
  return 1 - 0.12 * battery;
}

export function bonusItem(random = Math.random, luck = 0) {
  return random() < 0.12 + 0.03 * luck ? 'revive' : null;
}

export const FREE_CHEST_MS = 10 * 60 * 1000;

export function streakBonus(wins) {
  return 1 + Math.min(wins, 10) * 0.1;
}

export function customGoal(chart) {
  const notes = chart.filter((note) => !note.bomb).length;
  return Math.max(1, notes * 5);
}

export function chartOptions(level, mode = MODES[1]) {
  const { boost } = mode;
  const density = Math.min(0.9, 0.6 + level.tier * 0.045);
  const minimumGaps = [0.48, 0.4, 0.3, 0.22];
  const minGap = Math.max(minimumGaps[boost], Math.max(0.14, 0.34 - level.tier * 0.03) * mode.gap);
  return {
    ...level,
    subdivision: boost >= 3 ? 4 : 2,
    density: Math.min(0.95, density + boost * 0.025),
    minGap,
    holdEvery: mode.holds ? level.holdEvery : 0,
    bombEvery: mode.bombs ? Math.max(6, level.bombEvery || 10) : 0,
    seed: level.number * 97,
  };
}

export function starsFor(accuracy) {
  if (accuracy >= 0.9) return 3;
  if (accuracy >= 0.75) return 2;
  return 1;
}

export function playerLevel(total) {
  let level = 1;
  let floor = 0;
  let need = 1000;
  while (total >= floor + need) {
    floor += need;
    level += 1;
    need = Math.round(1000 * level ** 1.35);
  }
  return { level, current: total - floor, needed: need };
}

export function rollChest(random = Math.random, luck = 0) {
  const roll = random() * (1 - 0.08 * luck);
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

export const MAX_POINTS = 10;

export function judge(reaction, life) {
  const fraction = reaction / life;
  if (fraction <= 0.4) return 'perfect';
  return fraction <= 0.7 ? 'great' : 'good';
}

export function pointsFor(reaction, life) {
  return Math.max(1, Math.ceil(MAX_POINTS * (1 - Math.max(0, reaction) / life)));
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
  return placeNotes(slots.filter((slot) => slot.strength >= threshold && slot.strength > 0), tempo, options);
}

export function chartFromNotes(notes, tempo, options) {
  const onBeat = (time) => Math.abs((time - tempo.phase) / tempo.period - Math.round((time - tempo.phase) / tempo.period)) < 0.01;
  return placeNotes(notes.map(([time, dur]) => ({ time, dur, onBeat: onBeat(time) })), tempo, options);
}

function placeNotes(slots, tempo, options) {
  const { holdEvery = 8, bombEvery = 0, minGap = 0.25, seed = 7 } = options;
  const holdLength = Math.max(0.6, tempo.period * 1.5);
  const random = seeded(seed);
  const notes = [];
  let x = 0.5;
  let y = 0.5;
  let holdDue = false;
  for (const slot of slots) {
    if (notes.length && slot.time - notes[notes.length - 1].time < minGap - 1e-6) continue;
    const index = notes.length;
    const angle = random() * Math.PI * 2;
    const jump = 0.18 + random() * 0.22;
    x = Math.min(0.9, Math.max(0.1, x + Math.cos(angle) * jump));
    y = Math.min(0.9, Math.max(0.1, y + Math.sin(angle) * jump));
    const note = { time: slot.time, x, y, hold: false, bomb: false };
    if (holdEvery && index % holdEvery === holdEvery - 1) holdDue = true;
    if (bombEvery && index % bombEvery === bombEvery - 1 && !slot.onBeat) note.bomb = true;
    else if (slot.dur !== undefined) {
      if (slot.dur >= holdLength) {
        note.hold = true;
        note.holdEnd = slot.time + slot.dur * 0.85;
      }
    } else if (holdDue && slot.onBeat) {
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
  const alpha = 1 - Math.exp((-2 * Math.PI * 2500) / sampleRate);
  let low = 0;
  let previousHigh = 0;
  let previousFull = 0;
  for (let f = 0; f < frames; f++) {
    let highEnergy = 0;
    let fullEnergy = 0;
    for (let i = f * hop, end = i + hop; i < end; i++) {
      low += alpha * (samples[i] - low);
      const high = samples[i] - low;
      highEnergy += high * high;
      fullEnergy += samples[i] * samples[i];
    }
    const highLog = Math.log1p(1000 * Math.sqrt(highEnergy / hop));
    const fullLog = Math.log1p(1000 * Math.sqrt(fullEnergy / hop));
    envelope[f] = Math.max(0, highLog - previousHigh) + 0.5 * Math.max(0, fullLog - previousFull);
    previousHigh = highLog;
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

export function isUnlocked(levelNumber, records, owned = []) {
  const level = LEVELS[levelNumber - 1];
  return levelNumber === 1 || owned.includes(level.id) || Boolean(records[LEVELS[levelNumber - 2].id]);
}

export function formatTime(ms) {
  return `${(ms / 1000).toFixed(2)} s`;
}

export function gradeFor(accuracy, misses) {
  if (misses === 0) return 'S';
  if (accuracy >= 0.93) return 'A';
  if (accuracy >= 0.85) return 'B';
  return accuracy >= 0.7 ? 'C' : 'D';
}

const GRADE_ORDER = ['D', 'C', 'B', 'A', 'S'];

export function betterGrade(a, b) {
  return GRADE_ORDER.indexOf(a) >= GRADE_ORDER.indexOf(b) ? a : b;
}

export const ACHIEVEMENTS = [
  { id: 'first-clear', name: 'Primer acorde', description: 'Supera tu primer nivel.', stat: 'clears', goal: 1, reward: 300 },
  { id: 'clears-10', name: 'Pianista en ascenso', description: 'Gana 10 niveles.', stat: 'clears', goal: 10, reward: 1500 },
  { id: 'clears-50', name: 'Virtuoso', description: 'Gana 50 niveles.', stat: 'clears', goal: 50, reward: 6000 },
  { id: 'combo-50', name: 'Mano firme', description: 'Alcanza un combo de 50.', stat: 'bestCombo', goal: 50, reward: 1000 },
  { id: 'combo-150', name: 'Imparable', description: 'Alcanza un combo de 150.', stat: 'bestCombo', goal: 150, reward: 4000 },
  { id: 'full-combo', name: 'Sin errores', description: 'Termina un nivel sin fallar.', stat: 'fullCombos', goal: 1, reward: 2000 },
  { id: 'grade-s-5', name: 'Coleccionista S', description: 'Consigue 5 calificaciones S.', stat: 'sGrades', goal: 5, reward: 5000 },
  { id: 'pets-5', name: 'Amigo fiel', description: 'Atrapa 5 mascotas bonus.', stat: 'petsCaught', goal: 5, reward: 1200 },
  { id: 'chests-20', name: 'Cazatesoros', description: 'Abre 20 cofres.', stat: 'chests', goal: 20, reward: 2000 },
  { id: 'streak-7', name: 'Constancia', description: 'Mantén una racha diaria de 7 días.', stat: 'streak', goal: 7, reward: 3000 },
  { id: 'challenge-3', name: 'Retador', description: 'Completa 3 desafíos diarios.', stat: 'challenges', goal: 3, reward: 2500 },
];

export function achievementList(stats = {}, claimed = []) {
  return ACHIEVEMENTS.map((a) => {
    const value = Math.min(a.goal, Number(stats[a.stat]) || 0);
    return { ...a, value, done: value >= a.goal, claimed: claimed.includes(a.id) };
  });
}

export function challengeLevel(day, levelNumbers) {
  if (!levelNumbers.length) return 1;
  let hash = 7;
  for (const char of day) hash = (hash * 31 + char.charCodeAt(0)) % 100003;
  return levelNumbers[hash % levelNumbers.length];
}

export const CHALLENGE_BONUS = 2;
