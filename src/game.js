import localRecords from './localRecords.js';
import { LEVELS, starsFor, judge, pointsFor, analyzeTempo, onsetEnvelope, beatIndex, distanceToBeat, DEFAULT_TEMPO, isUnlocked, formatTime } from './logic.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const screens = Object.fromEntries([...document.querySelectorAll('[data-screen]')].map((el) => [el.dataset.screen, el]));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const TAU = Math.PI * 2;
const HUD_SPACE = 92;
const WARNING_TIME = 0.45;
const HAZARD_TIME = 1.2;
const BARS = 72;
const SETTINGS_KEY = 'rhythmGameSettings';
const LOCK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V8a3 3 0 0 0-6 0v2Z"/></svg>';

const settings = loadSettings();
const audio = new Audio();
audio.loop = true;
audio.preload = 'auto';
audio.volume = settings.volume;
const songFormat = audio.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';

let audioContext = null;
let analyser = null;
let freqData = null;
let audioUnlocked = false;
let palette = null;
let width = 0;
let height = 0;
let state = 'title';
let level = LEVELS[0];
let selectedLevel = 1;
let spheres = [];
let particles = [];
let popups = [];
let score = 0;
let combo = 0;
let maxCombo = 0;
let perfects = 0;
let elapsed = 0;
let lastBeatIndex = null;
let currentSong = '';
const tempoCache = new Map();
let beatPulse = 0;
let shake = 0;
let flash = 0;
let countdownTimer = null;
let previewTimer = null;
let wheelLock = 0;
let lastFrame = performance.now();

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return {
      volume: typeof saved.volume === 'number' ? Math.min(1, Math.max(0, saved.volume)) : 0.8,
      theme: saved.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return { volume: 0.8, theme: 'dark' };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    return;
  }
}

function applyTheme() {
  const light = settings.theme === 'light';
  document.body.classList.toggle('theme-light', light);
  document.body.classList.toggle('theme-dark', !light);
  document.querySelector('meta[name="theme-color"]').content = light ? '#f3f2f8' : '#07060d';
  document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
    button.setAttribute('aria-label', light ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro');
  });
  palette = {
    light,
    bg: getComputedStyle(document.body).getPropertyValue('--bg').trim(),
    lum: light ? 46 : 62,
  };
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const inMenu = () => state === 'title' || state === 'select';
const topBound = () => (inMenu() ? 0 : HUD_SPACE);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const s of spheres) {
    s.x = clamp(s.x, s.r, Math.max(s.r, width - s.r));
    s.y = clamp(s.y, topBound() + s.r, Math.max(topBound() + s.r, height - s.r));
  }
}

function show(name) {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
  $('hud').hidden = !['playing', 'countdown', 'pause'].includes(name);
  state = name;
  screens[name]?.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
}

function ensureAudioGraph() {
  if (audioContext) {
    audioContext.resume().catch(() => {});
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx || !location.protocol.startsWith('http')) return;
  try {
    audioContext = new AudioCtx();
    const source = audioContext.createMediaElementSource(audio);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.55;
    source.connect(analyser);
    analyser.connect(audioContext.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
  } catch {
    analyser = null;
  }
}

function loadTempo(src) {
  if (tempoCache.has(src) || !location.protocol.startsWith('http') || !window.OfflineAudioContext) return;
  tempoCache.set(src, null);
  fetch(src)
    .then((response) => response.arrayBuffer())
    .then((data) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(data))
    .then((buffer) => {
      const hop = 512;
      const samples = buffer.getChannelData(0).subarray(0, Math.min(buffer.length, buffer.sampleRate * 90));
      tempoCache.set(src, analyzeTempo(onsetEnvelope(samples, buffer.sampleRate, hop), hop / buffer.sampleRate));
    })
    .catch(() => tempoCache.set(src, DEFAULT_TEMPO));
}

const currentTempo = () => tempoCache.get(currentSong) || DEFAULT_TEMPO;
const songTime = () => (!audio.paused && audio.readyState > 1 ? audio.currentTime : elapsed);

function playAudio() {
  audio.play().catch(() => {});
}

function loadSong(number) {
  const src = `${LEVELS[number - 1].song}.${songFormat}`;
  currentSong = src;
  loadTempo(src);
  if (!audio.src.endsWith(src)) audio.src = src;
}

function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  ensureAudioGraph();
  $('title-hint').textContent = 'Pulsa Jugar para elegir tu nivel';
  if (inMenu()) previewSong();
}

function previewSong() {
  clearTimeout(previewTimer);
  if (!audioUnlocked) return;
  previewTimer = setTimeout(() => {
    loadSong(selectedLevel);
    playAudio();
  }, 220);
}

function openTitle() {
  clearTimeout(countdownTimer);
  show('title');
}

function openSelect() {
  clearTimeout(countdownTimer);
  renderCarousel();
  show('select');
  previewSong();
}

function startLevel(number) {
  const records = localRecords.getAllRecords();
  if (!isUnlocked(number, records)) return;
  clearTimeout(countdownTimer);
  clearTimeout(previewTimer);
  level = LEVELS[number - 1];
  selectedLevel = number;
  spheres = [];
  particles = [];
  popups = [];
  score = 0;
  combo = 0;
  maxCombo = 0;
  perfects = 0;
  elapsed = 0;
  lastBeatIndex = null;
  beatPulse = 0;
  audio.pause();
  loadSong(number);
  audio.currentTime = 0;
  audioUnlocked = true;
  ensureAudioGraph();
  updateHud();
  runCountdown();
}

function runCountdown() {
  clearTimeout(countdownTimer);
  show('countdown');
  const text = $('countdown-text');
  const steps = ['3', '2', '1', '¡Ya!'];
  let index = 0;
  const tick = () => {
    if (index === steps.length) {
      show('playing');
      playAudio();
      return;
    }
    text.textContent = steps[index++];
    text.style.animation = 'none';
    void text.offsetWidth;
    text.style.animation = '';
    countdownTimer = setTimeout(tick, index === steps.length ? 450 : 650);
  };
  tick();
}

function pause() {
  if (state !== 'playing' && state !== 'countdown') return;
  clearTimeout(countdownTimer);
  audio.pause();
  for (const s of spheres) s.heldBy = undefined;
  $('pause-level').textContent = `Nivel ${level.number} · ${level.difficulty}`;
  show('pause');
}

function resume() {
  if (state !== 'pause') return;
  ensureAudioGraph();
  runCountdown();
}

function createSphere(ambient = false) {
  const small = Math.min(width, height) < 600;
  const r = (small ? 24 : 32) * (0.85 + Math.random() * 0.3);
  const angle = Math.random() * TAU;
  const speed = (36 + Math.random() * 34) * (ambient ? 0.6 : level.speed);
  const top = topBound();
  const hazard = !ambient && Math.random() < level.hazardChance;
  const hold = !ambient && !hazard && Math.random() < level.holdChance ? 0.7 + Math.random() * 0.6 : 0;
  const life = ambient ? 8 + Math.random() * 6 : level.lifetime + hold;
  return {
    x: r + Math.random() * Math.max(1, width - 2 * r),
    y: top + r + Math.random() * Math.max(1, height - top - 2 * r),
    r,
    vx: hold ? 0 : Math.cos(angle) * speed,
    vy: hold ? 0 : Math.sin(angle) * speed,
    hold,
    progress: 0,
    heldBy: undefined,
    hue: 185 + Math.random() * 100,
    age: 0,
    life,
    ambient,
    hazardAt: hazard ? 0.6 + Math.random() * Math.max(0.2, life - 1.6) : Infinity,
  };
}

function modeOf(s) {
  if (s.age >= s.hazardAt && s.age < s.hazardAt + HAZARD_TIME) return 'red';
  if (s.age >= s.hazardAt - WARNING_TIME && s.age < s.hazardAt) return 'warning';
  return 'normal';
}

function moveSpheres(dt) {
  const top = topBound();
  for (const s of spheres) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < s.r || s.x > width - s.r) {
      s.vx *= -1;
      s.x = clamp(s.x, s.r, Math.max(s.r, width - s.r));
    }
    if (s.y < top + s.r || s.y > height - s.r) {
      s.vy *= -1;
      s.y = clamp(s.y, top + s.r, Math.max(top + s.r, height - s.r));
    }
  }
}

function ageSpheres(dt, scoring) {
  for (let i = spheres.length - 1; i >= 0; i--) {
    const s = spheres[i];
    if (s.heldBy !== undefined) continue;
    s.age += dt;
    if (s.age < s.life) continue;
    spheres.splice(i, 1);
    if (scoring && modeOf(s) === 'normal') combo = 0;
  }
}

function update(dt) {
  elapsed += dt;
  const k = beatIndex(currentTempo(), songTime());
  if (k !== lastBeatIndex) {
    lastBeatIndex = k;
    beatPulse = 1;
    if (k % level.beatsPerSpawn === 0) {
      for (let i = 0; i < level.perBeat && spheres.length < level.maxSpheres; i++) spheres.push(createSphere());
    }
  }
  for (const s of [...spheres]) {
    if (s.heldBy === undefined) continue;
    s.progress = Math.min(1, s.progress + dt / s.hold);
    if (s.progress >= 1) {
      spheres.splice(spheres.indexOf(s), 1);
      award(s, s.grade, 1, 'Mantenido');
      if (state !== 'playing') return;
    }
  }
  moveSpheres(dt);
  ageSpheres(dt, true);
  updateHud();
}

function ambient(dt) {
  elapsed += dt;
  const k = audio.paused ? Math.floor(elapsed / 0.65) : beatIndex(currentTempo(), songTime());
  if (k !== lastBeatIndex) {
    lastBeatIndex = k;
    beatPulse = 1;
  }
  if (spheres.length < 7 && Math.random() < dt * 1.2) spheres.push(createSphere(true));
  moveSpheres(dt);
  ageSpheres(dt, false);
}

function findSphere(x, y) {
  let found = -1;
  let best = Infinity;
  spheres.forEach((s, index) => {
    if (s.heldBy !== undefined) return;
    const distance = Math.hypot(x - s.x, y - s.y);
    if (distance < Math.max(s.r * 1.35, 28) && distance < best) {
      best = distance;
      found = index;
    }
  });
  return found;
}

function burst(s, hue) {
  const count = reducedMotion.matches ? 4 : 14;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + Math.random() * 0.4;
    const speed = 120 + Math.random() * 180;
    particles.push({ x: s.x, y: s.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.55, max: 0.55, hue });
  }
}

function popup(x, y, text, hue) {
  popups.push({ x, y, text, hue, life: 0.8, max: 0.8 });
}

function hit(event) {
  if (state !== 'playing') return;
  event.preventDefault();
  const index = findSphere(event.clientX, event.clientY);
  if (index === -1) return;
  const [s] = spheres.splice(index, 1);
  if (modeOf(s) === 'red') {
    score = Math.max(0, score - 1);
    combo = 0;
    flash = 1;
    shake = reducedMotion.matches ? 0 : 0.3;
    burst(s, 350);
    popup(s.x, s.y - s.r, '-1', 350);
    updateHud();
    return;
  }
  const grade = judge(distanceToBeat(currentTempo(), songTime()));
  if (s.hold) {
    s.heldBy = event.pointerId;
    s.grade = grade;
    spheres.push(s);
    return;
  }
  award(s, grade, 0, '');
}

function award(s, grade, bonus, label) {
  const points = pointsFor(grade) + bonus;
  score += points;
  combo += 1;
  maxCombo = Math.max(maxCombo, combo);
  if (grade === 'perfect') perfects += 1;
  burst(s, s.hue);
  popup(s.x, s.y - s.r, `${label || (grade === 'perfect' ? 'Perfecto' : '')} +${points}`.trim(), s.hue);
  updateHud();
  if (score >= level.goal) completeLevel();
}

function release(event) {
  const s = spheres.find((sphere) => sphere.heldBy === event.pointerId);
  if (!s || state !== 'playing') return;
  spheres.splice(spheres.indexOf(s), 1);
  combo = 0;
  popup(s.x, s.y - s.r, 'Soltaste', 0);
  updateHud();
}

function completeLevel() {
  audio.pause();
  const timeMs = Math.round(elapsed * 1000);
  const previous = localRecords.getRecord(level.number);
  const isRecord = localRecords.saveRecord(level.number, timeMs);
  const stars = starsFor(level.goal, elapsed);
  const last = level.number === LEVELS.length;
  const starsEl = $('results-stars');
  $('results-level').textContent = `Nivel ${level.number} · ${level.difficulty}`;
  $('results-title').textContent = last ? '¡Completaste todos los niveles!' : 'Nivel completado';
  starsEl.innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">★</span>`).join('');
  starsEl.setAttribute('role', 'img');
  starsEl.setAttribute('aria-label', `${stars} de 3 estrellas`);
  $('results-record').hidden = !(isRecord && previous !== null);
  $('results-time').textContent = formatTime(timeMs);
  $('results-best').textContent = formatTime(previous === null ? timeMs : Math.min(previous, timeMs));
  $('results-perfect').textContent = String(perfects);
  $('results-combo').textContent = String(maxCombo);
  $('next-btn').hidden = last;
  $('retry-btn').toggleAttribute('data-autofocus', last);
  $('next-btn').toggleAttribute('data-autofocus', !last);
  selectedLevel = last ? level.number : level.number + 1;
  show('results');
}

function updateHud() {
  const pct = Math.min(100, Math.round((score / level.goal) * 100));
  $('hud-level').textContent = `${level.number} / ${LEVELS.length}`;
  $('hud-score').textContent = String(score);
  $('hud-goal').textContent = String(level.goal);
  $('hud-fill').style.width = `${pct}%`;
  $('hud-bar').setAttribute('aria-valuenow', String(pct));
  $('hud-combo').textContent = `x${combo}`;
  $('hud-combo').classList.toggle('hot', combo >= 5);
  $('hud-time').textContent = formatTime(elapsed * 1000);
}

function renderCarousel() {
  const records = localRecords.getAllRecords();
  if (!isUnlocked(selectedLevel, records)) selectedLevel = 1;
  const carousel = $('carousel');
  carousel.replaceChildren();
  for (const l of LEVELS) {
    const best = records[l.number];
    const unlocked = isUnlocked(l.number, records);
    const stars = best ? starsFor(l.goal, best / 1000) : 0;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `level-card${unlocked ? '' : ' locked'}`;
    card.dataset.level = String(l.number);
    card.style.setProperty('--hue', String(l.hue));
    card.setAttribute('aria-label', unlocked
      ? `Nivel ${l.number}, ${l.difficulty}, meta ${l.goal} puntos${best ? `, mejor tiempo ${formatTime(best)}, ${stars} estrellas` : ''}`
      : `Nivel ${l.number}, ${l.difficulty}, bloqueado`);
    card.innerHTML = `
      <span class="card-number" aria-hidden="true">${String(l.number).padStart(2, '0')}</span>
      <span class="card-difficulty" aria-hidden="true">${l.difficulty}</span>
      <span class="meter" aria-hidden="true">${LEVELS.map((_, i) => `<i class="${i < l.number ? 'on' : ''}"></i>`).join('')}</span>
      <span class="card-stars" aria-hidden="true">${[1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">★</span>`).join('')}</span>
      <dl class="card-stats" aria-hidden="true">
        <div><dt>Meta</dt><dd>${l.goal}</dd></div>
        <div><dt>Mejor</dt><dd>${best ? formatTime(best) : '-'}</dd></div>
      </dl>
      ${unlocked ? '' : `<span class="lock" aria-hidden="true">${LOCK_ICON}Supera el nivel ${l.number - 1}</span>`}`;
    card.addEventListener('click', () => {
      if (l.number === selectedLevel) startLevel(l.number);
      else selectLevel(l.number);
    });
    carousel.append(card);
  }
  const cleared = LEVELS.filter((l) => records[l.number]).length;
  $('select-progress').textContent = `${cleared} / ${LEVELS.length} completados`;
  layoutCarousel();
}

function layoutCarousel() {
  const records = localRecords.getAllRecords();
  for (const card of $('carousel').children) {
    const offset = Number(card.dataset.level) - selectedLevel;
    const distance = Math.abs(offset);
    card.style.setProperty('--offset', String(offset));
    card.style.setProperty('--scale', String(distance === 0 ? 1 : Math.max(0.6, 0.82 - (distance - 1) * 0.1)));
    card.style.setProperty('--fade', String(distance > 2 ? 0 : distance === 0 ? 1 : 0.55 - (distance - 1) * 0.25));
    card.style.setProperty('--sat', distance === 0 ? '1' : '0.55');
    card.style.zIndex = String(10 - distance);
    card.style.pointerEvents = distance > 2 ? 'none' : '';
    card.tabIndex = distance === 0 ? 0 : -1;
    card.setAttribute('aria-current', String(distance === 0));
  }
  const current = LEVELS[selectedLevel - 1];
  const unlocked = isUnlocked(selectedLevel, records);
  const start = $('start-btn');
  start.disabled = !unlocked;
  start.textContent = unlocked ? `Jugar nivel ${selectedLevel}` : 'Bloqueado';
  start.setAttribute('aria-label', unlocked ? `Jugar nivel ${selectedLevel}, ${current.difficulty}` : `Nivel ${selectedLevel} bloqueado`);
  $('prev-btn').disabled = selectedLevel === 1;
  $('next-level-btn').disabled = selectedLevel === LEVELS.length;
}

function selectLevel(number) {
  const next = clamp(number, 1, LEVELS.length);
  if (next === selectedLevel) return;
  selectedLevel = next;
  layoutCarousel();
  previewSong();
}

function barLevels() {
  const values = new Array(BARS);
  const live = analyser && !audio.paused;
  if (live) analyser.getByteFrequencyData(freqData);
  for (let i = 0; i < BARS; i++) {
    const mirrored = i < BARS / 2 ? i : BARS - 1 - i;
    if (live) {
      const bin = 2 + Math.floor(Math.pow(mirrored / (BARS / 2), 1.6) * 180);
      values[i] = freqData[bin] / 255;
    } else {
      values[i] = 0.18 + 0.12 * Math.sin(elapsed * 2.2 + mirrored * 0.45) + beatPulse * 0.35;
    }
  }
  return values;
}

function drawVisualizer() {
  const orb = $('play-btn').getBoundingClientRect();
  if (!orb.width) return;
  const cx = orb.left + orb.width / 2;
  const cy = orb.top + orb.height / 2;
  const inner = orb.width / 2 + 22;
  const reach = Math.min(orb.width * 0.55, 140);
  const values = barLevels();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, (TAU * inner) / BARS * 0.45);
  for (let i = 0; i < BARS; i++) {
    const angle = (i / BARS) * TAU - Math.PI / 2;
    const length = 6 + values[i] * reach;
    const hue = 185 + (i / BARS) * 110;
    ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum}%, ${0.35 + values[i] * 0.6})`;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * (inner + length), cy + Math.sin(angle) * (inner + length));
    ctx.stroke();
  }
  if (!reducedMotion.matches) {
    for (const k of [0, 0.5]) {
      const phase = ((elapsed * 0.35 + k) % 1);
      ctx.lineWidth = 2;
      ctx.strokeStyle = `hsla(200, 100%, ${palette.lum}%, ${(1 - phase) * 0.25})`;
      ctx.beginPath();
      ctx.arc(cx, cy, inner + reach + phase * Math.max(width, height) * 0.35, 0, TAU);
      ctx.stroke();
    }
  }
}

function drawSphere(s) {
  const mode = modeOf(s);
  const fadeIn = Math.min(1, s.age / 0.25);
  const fadeOut = Math.min(1, (s.life - s.age) / 0.6);
  const red = mode === 'red' || (mode === 'warning' && Math.floor(s.age * 12) % 2 === 0);
  const hue = red ? 350 : s.hue;
  const r = s.r * (0.6 + 0.4 * fadeIn) * (1 + beatPulse * 0.12);
  ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut)) * (s.ambient ? 0.55 : 1);
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.1, s.x, s.y, r * 1.7);
  glow.addColorStop(0, `hsla(${hue}, 95%, ${palette.lum}%, 0.85)`);
  glow.addColorStop(0.55, `hsla(${hue}, 95%, ${palette.lum}%, 0.3)`);
  glow.addColorStop(1, `hsla(${hue}, 95%, ${palette.lum}%, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 1.7, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum + 8}%, 0.95)`;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, TAU);
  ctx.stroke();
  if (s.hold) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum + 14}%, 0.35)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 13, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum + 18}%, 0.95)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 13, -Math.PI / 2, -Math.PI / 2 + TAU * s.progress);
    ctx.stroke();
    ctx.fillStyle = palette.light ? '#15122a' : '#ffffff';
    ctx.font = '800 10px Inter, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.heldBy === undefined ? 'MANTÉN' : `${Math.round(s.progress * 100)}%`, s.x, s.y);
  }
  if (!s.ambient && s.heldBy === undefined) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum + 14}%, 0.45)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - s.age / s.life));
    ctx.stroke();
  }
  if (mode === 'red') {
    const k = r * 0.35;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - k, s.y - k);
    ctx.lineTo(s.x + k, s.y + k);
    ctx.moveTo(s.x + k, s.y - k);
    ctx.lineTo(s.x - k, s.y + k);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawEffects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = `hsl(${p.hue}, 100%, ${palette.lum + 10}%)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, TAU);
    ctx.fill();
  }
  ctx.font = '800 18px Inter, "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.life -= dt;
    if (p.life <= 0) {
      popups.splice(i, 1);
      continue;
    }
    p.y -= 48 * dt;
    ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
    ctx.fillStyle = `hsl(${p.hue}, 100%, ${palette.lum}%)`;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function render(dt) {
  ctx.save();
  if (shake > 0) {
    shake = Math.max(0, shake - dt);
    const magnitude = 28 * shake;
    ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
  }
  ctx.fillStyle = palette.bg;
  ctx.fillRect(-30, -30, width + 60, height + 60);
  const hue = state === 'select' ? LEVELS[selectedLevel - 1].hue : 262;
  const cx = width / 2;
  const cy = height * 0.55;
  const reach = Math.max(width, height) * 0.75;
  const backdrop = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
  backdrop.addColorStop(0, `hsla(${hue}, 90%, ${palette.light ? 75 : 35}%, ${0.2 + beatPulse * 0.14})`);
  backdrop.addColorStop(1, `hsla(${hue}, 90%, ${palette.light ? 75 : 35}%, 0)`);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);
  if (state === 'playing' && beatPulse > 0 && !reducedMotion.matches) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = `hsla(190, 100%, ${palette.lum}%, ${beatPulse * 0.18})`;
    ctx.beginPath();
    ctx.arc(cx, cy, reach * (1 - beatPulse) * 0.9, 0, TAU);
    ctx.stroke();
  }
  for (const s of spheres) drawSphere(s);
  if (state === 'title') drawVisualizer();
  drawEffects(dt);
  if (flash > 0) {
    flash = Math.max(0, flash - dt * 4);
    ctx.fillStyle = `hsla(350, 100%, 55%, ${flash * 0.16})`;
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }
  ctx.restore();
}

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  if (state === 'playing') update(dt);
  else if (inMenu()) ambient(dt);
  if (state === 'playing' || inMenu()) beatPulse = Math.max(0, beatPulse - dt * 4);
  root.style.setProperty('--pulse', reducedMotion.matches ? '0' : beatPulse.toFixed(3));
  render(dt);
  requestAnimationFrame(frame);
}

function toggleFullscreen() {
  const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  request?.catch(() => {});
}

function toggleHowto(open) {
  $('howto').hidden = !open;
  $('howto-btn').setAttribute('aria-expanded', String(open));
  (open ? $('howto-close') : $('howto-btn')).focus();
}

let swipeStart = null;
$('carousel').addEventListener('pointerdown', (event) => {
  swipeStart = event.clientX;
});
$('carousel').addEventListener('pointerup', (event) => {
  if (swipeStart === null) return;
  const dx = event.clientX - swipeStart;
  swipeStart = null;
  if (Math.abs(dx) > 40) selectLevel(selectedLevel + (dx < 0 ? 1 : -1));
});
$('carousel').addEventListener('wheel', (event) => {
  event.preventDefault();
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  if (Math.abs(delta) < 4 || performance.now() < wheelLock) return;
  wheelLock = performance.now() + 260;
  selectLevel(selectedLevel + Math.sign(delta));
}, { passive: false });

canvas.addEventListener('pointerdown', hit);
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
document.addEventListener('pointerdown', unlockAudio);
$('play-btn').addEventListener('click', () => {
  unlockAudio();
  openSelect();
});
$('howto-btn').addEventListener('click', () => toggleHowto($('howto').hidden));
$('howto-close').addEventListener('click', () => toggleHowto(false));
$('back-btn').addEventListener('click', openTitle);
$('prev-btn').addEventListener('click', () => selectLevel(selectedLevel - 1));
$('next-level-btn').addEventListener('click', () => selectLevel(selectedLevel + 1));
$('start-btn').addEventListener('click', () => startLevel(selectedLevel));
$('pause-btn').addEventListener('click', pause);
$('resume-btn').addEventListener('click', resume);
$('restart-btn').addEventListener('click', () => startLevel(level.number));
$('retry-btn').addEventListener('click', () => startLevel(level.number));
$('next-btn').addEventListener('click', () => startLevel(level.number + 1));
$('fullscreen-btn').addEventListener('click', toggleFullscreen);
$('fullscreen-btn').hidden = !document.fullscreenEnabled;
document.querySelectorAll('[data-go-menu]').forEach((button) => button.addEventListener('click', openSelect));
document.querySelectorAll('[data-theme-toggle]').forEach((button) => button.addEventListener('click', () => {
  settings.theme = settings.theme === 'light' ? 'dark' : 'light';
  saveSettings();
  applyTheme();
}));
const volumeInputs = document.querySelectorAll('[data-volume]');
volumeInputs.forEach((input) => {
  input.value = String(settings.volume);
  input.addEventListener('input', () => {
    settings.volume = Number(input.value);
    audio.volume = settings.volume;
    volumeInputs.forEach((other) => { other.value = input.value; });
    saveSettings();
  });
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreen-btn').setAttribute('aria-label', document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    if (inMenu()) audio.pause();
  } else if (inMenu() && audioUnlocked) {
    playAudio();
  }
});
window.addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key;
  if (state === 'select') {
    if (key === 'ArrowLeft') selectLevel(selectedLevel - 1);
    else if (key === 'ArrowRight') selectLevel(selectedLevel + 1);
    else if (key === 'Enter' && !(event.target instanceof HTMLButtonElement)) startLevel(selectedLevel);
    else if (key === 'Escape') openTitle();
    return;
  }
  if (state === 'title' && key === 'Escape' && !$('howto').hidden) {
    toggleHowto(false);
    return;
  }
  if (key !== 'Escape' && key.toLowerCase() !== 'p') return;
  if (state === 'playing' || state === 'countdown') pause();
  else if (state === 'pause') resume();
});
window.addEventListener('resize', resize);

applyTheme();
resize();
const records = localRecords.getAllRecords();
selectedLevel = Math.max(...LEVELS.filter((l) => isUnlocked(l.number, records)).map((l) => l.number));
show('title');
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
