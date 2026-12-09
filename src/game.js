import { petSvg, petImageUrl } from './pets.js';
import { nextState } from './states.js';
import localRecords from './localRecords.js';
import * as room3d from './room3d.js';
import { LEVELS, starsFor, judge, pointsFor, multiplierFor, playerLevel, rollChest, dailyReward, nextStreak, analyzeTempo, onsetEnvelope, beatIndex, buildChart, chartFromNotes, chartFromAuthored, CHART_MODES, laneFallTime, laneNoteY, laneHoldTailY, laneGrade, isLaneHitWindow, lanePoints, holdEndFromPress, LANE_WINDOW, DEFAULT_TEMPO, isUnlocked, chartOptions, MODES, SKINS, UNIVERSES, PETS, UPGRADES, REVIVE_PRICE, rewardMultiplier, drainFactor, bonusItem, FREE_CHEST_MS, streakBonus, customGoal, formatTime, gradeFor, betterGrade, achievementList, challengeLevel, CHALLENGE_BONUS, hueFor, BOMB_HUE } from './logic.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const screens = Object.fromEntries([...document.querySelectorAll('[data-screen]')].map((el) => [el.dataset.screen, el]));
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion = { get matches() { return motionQuery.matches || settings.lowFx; } };
const root = document.documentElement;
const TAU = Math.PI * 2;
let HUD_SPACE = 56;
const BARS = 72;
const MAX_POINTERS = 4;
const END_DURATION = 2.2;
const SETTINGS_KEY = 'rhythmGameSettings';
const GRADE_LABELS = { perfect: 'PERFECTO', great: 'GENIAL', good: 'BIEN' };
const LOCK_ICON = '<svg class="lucide" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

const settings = loadSettings();
const audio = new Audio();
audio.preload = 'auto';
audio.volume = settings.musicVolume;
const songFormat = audio.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
const analysisCache = new Map();
const tempoBySong = new Map();
const activePointers = new Set();

let audioContext = null;
let analyser = null;
let freqData = null;
let sfxContext = null;
let sfxMasterGain = null;
let audioUnlocked = false;
let palette = null;
let width = 0;
let height = 0;
let state = 'title';
let level = LEVELS[0];
let selectedLevel = 1;
let currentSong = '';
let analysis = null;
let chart = [];
let noteIndex = 0;
let clockBase = 0;
let songStart = 0;
let introPending = false;
let lastLane = -1;
let spheres = [];
let particles = [];
let popups = [];
let rings = [];
let banners = [];
let score = 0;
let combo = 0;
let maxCombo = 0;
let perfects = 0;
let hits = 0;
let misses = 0;
let progress = localRecords.getProgress();
let mode = MODES[1];
let modeIndex = 1;
let noteLife = 1;
let health = 1;
let shieldsLeft = 0;
let petBonus = null;
let petRescue = null;
let petSaved = false;
let nextPetAt = 20;
const petImage = new Image();
const PET_SAVE_CHANCE = 0.25;
const PET_BONUS_POINTS = 20;
let revived = false;
let failReason = '';
let customLevel = null;
let goalReached = false;
let playStyle = 'circles';
let shuffleState = null;
let universe = 'classic';
let nextUniverseAt = 20;
let universeTransition = null;
let cameraPunch = 0;
const stars = Array.from({ length: 140 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }));
// Circles show slightly before their note so a tap on sight lands on the sound.
const CIRCLE_LEAD = 0.12;
const LANES = 4;
const FRET_HUES = [188, 262, 318, 140];

const safeHue = (h) => hueFor(h, document.body.classList.contains('theme-bts'));
const laneFlash = new Array(LANES).fill(0);
const SEGMENT = 30;
const SHUFFLE_SEGMENTS = 6;
const isHudLandscape = () => width > height && height <= 560;
const LANDSCAPE_PLAYFIELD_LEFT = 92;
const LANDSCAPE_PLAYFIELD_RIGHT = 20;
const laneArea = () => Math.min(width - (isHudLandscape() ? LANDSCAPE_PLAYFIELD_LEFT + LANDSCAPE_PLAYFIELD_RIGHT : 24), 520);
const laneLeft = () => isHudLandscape()
  ? LANDSCAPE_PLAYFIELD_LEFT + (width - LANDSCAPE_PLAYFIELD_LEFT - LANDSCAPE_PLAYFIELD_RIGHT - laneArea()) / 2
  : (width - laneArea()) / 2;
const laneWidth = () => laneArea() / LANES;
const laneX = (lane) => laneLeft() + laneWidth() * (lane + 0.5);
const hitY = () => height - 36;
const fallTime = () => laneFallTime(hitY() - HUD_SPACE, height, mode.life) / (settings.fallSpeed * mode.fall);
const laneY = (time, now) => hitY() - ((time - now) / fallTime()) * (hitY() - HUD_SPACE);
let pendingChest = 0;
let profile = localRecords.getProfile();
let dailyAfterHowto = false;
let pendingCustom = null;
let openAllGiftChests = false;
let filter = null;
let duck = null;
let elapsed = 0;
let lastBeatIndex = null;
let beatPulse = 0;
let shake = 0;
let perfectPulse = 0;
let flash = 0;
let flashHue = 350;
let endTime = 0;
let countdownTimer = null;
let previewTimer = null;
let genreFilter = 'all';
let challengeRun = false;
let laps = 0;
let shopListening = null;
const PLAY_ICON = '<svg class="lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 3 14 9-14 9z"/></svg>';
const STOP_ICON = '<svg class="lucide" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>';
let scoreCarry = 0;
const endless = () => playStyle === 'lanes' && !level.shuffle;
let lastFrame = performance.now();

function inRange(value, min, max) {
  return typeof value === 'number' && value >= min && value <= max ? value : null;
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    const normalizeVolume = (value) => typeof value === 'number' ? Math.min(1, Math.max(0, value)) : null;
    const legacyVolume = normalizeVolume(saved.volume) ?? 0.8;
    return {
      musicVolume: normalizeVolume(saved.musicVolume) ?? legacyVolume,
      sfxVolume: normalizeVolume(saved.sfxVolume) ?? legacyVolume,
      theme: saved.theme === 'light' ? 'light' : 'dark',
      fallSpeed: inRange(saved.fallSpeed, 0.8, 1.4) ?? 1,
      offset: inRange(saved.offset, -200, 200) ?? 0,
      vibrate: saved.vibrate !== false,
      lowFx: saved.lowFx === true,
    };
  } catch {
    return { musicVolume: 0.8, sfxVolume: 0.8, theme: 'dark', fallSpeed: 1, offset: 0, vibrate: true, lowFx: false };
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
  document.body.dataset.skin = progress.skin || 'default';
  document.body.classList.toggle('theme-dark', !light);
  document.body.classList.toggle('low-fx', settings.lowFx);
  document.querySelector('meta[name="theme-color"]').content = light ? '#f2f2f7' : '#000000';
  document.querySelectorAll('[data-theme-option]').forEach((button) => {
    button.checked = button.value === settings.theme;
    button.closest('.theme-option').classList.toggle('selected', button.checked);
  });
  palette = {
    light,
    bg: getComputedStyle(document.body).getPropertyValue('--bg').trim(),
    lum: light ? 34 : 62,
    sat: light ? 85 : 0,
    text: light ? '#15122a' : '#ffffff',
  };
  if (state === 'select') updateSelection(false);
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const inMenu = () => state === 'title' || state === 'select';
const topBound = () => (inMenu() ? 0 : HUD_SPACE);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  HUD_SPACE = isHudLandscape() ? 16 : 56;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const s of spheres) {
    if (s.nx === undefined) continue;
    Object.assign(s, notePosition(s.nx, s.ny, s.r));
  }
}

function show(name) {
  if (state === 'results' && name !== 'results') stashChest();
  if (['title', 'select'].includes(name) && document.body.classList.contains('theme-bts')) {
    document.body.classList.remove('theme-bts');
    applyTheme();
  }
  state = nextState(state, name);
  if (name !== 'playing' && name !== 'pause') clearPets();
  for (const [key, el] of Object.entries(screens)) {
    if (key === name) reveal(el);
    else conceal(el);
  }
  $('bts-badge').hidden = !level.bts || ['title', 'select'].includes(name);
  $('hud').hidden = !['playing', 'countdown', 'pause', 'ending'].includes(name);
  $('profile').hidden = !['title', 'select'].includes(name);
  document.body.dataset.screen = name;
  screens[name]?.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
}

function reveal(el) {
  clearTimeout(el.fadeTimer);
  el.classList.remove('leaving');
  el.hidden = false;
}

function conceal(el) {
  if (el.hidden || el.classList.contains('leaving')) return;
  if (reducedMotion.matches) {
    el.hidden = true;
    return;
  }
  el.classList.add('leaving');
  el.fadeTimer = setTimeout(() => {
    el.hidden = true;
    el.classList.remove('leaving');
  }, 180);
}

function toast(text) {
  const el = $('toast');
  el.hidden = true;
  el.textContent = text;
  void el.offsetWidth;
  el.hidden = false;
  clearTimeout(el.fadeTimer);
  el.fadeTimer = setTimeout(() => { el.hidden = true; }, 2200);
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
    filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 20000;
    duck = audioContext.createGain();
    source.connect(filter).connect(duck).connect(analyser);
    analyser.connect(audioContext.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
  } catch {
    analyser = null;
  }
}

function sfx() {
  if (!sfxContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    sfxContext = new AudioCtx();
    sfxMasterGain = sfxContext.createGain();
    sfxMasterGain.gain.value = settings.sfxVolume;
    sfxMasterGain.connect(sfxContext.destination);
  }
  if (sfxContext.state === 'suspended') sfxContext.resume().catch(() => {});
  return sfxContext;
}

const SAMPLES = {};
['coin', 'fanfare', 'jackpot', 'combo', 'select', 'error'].forEach((name) => {
  SAMPLES[name] = fetch(`assets/sfx/${name}.mp3`).then((response) => response.arrayBuffer()).catch(() => null);
});

async function sample(name, gain = 0.6, delay = 0) {
  const c = sfx();
  if (!c || settings.sfxVolume === 0) return;
  let data = await SAMPLES[name];
  if (!data) return;
  if (data instanceof ArrayBuffer) {
    data = await c.decodeAudioData(data.slice(0)).catch(() => null);
    SAMPLES[name] = Promise.resolve(data);
    if (!data) return;
  }
  const source = c.createBufferSource();
  const volume = c.createGain();
  source.buffer = data;
  volume.gain.value = gain;
  source.connect(volume).connect(sfxMasterGain);
  source.start(c.currentTime + delay);
}

function drumroll() {
  [0, 0.3, 0.55, 0.75, 0.9, 1.02].forEach((delay) => sample('select', 0.45, delay));
}

function chestSound(multiplier) {
  sample(multiplier >= 3 ? 'jackpot' : multiplier >= 1 ? 'fanfare' : 'combo', 0.7);
  const coins = multiplier >= 3 ? 5 : multiplier >= 1 ? 3 : 1;
  for (let i = 0; i < coins; i++) sample('coin', 0.55, 0.25 + i * 0.18);
}

function muffle() {
  if (!filter) return;
  const t = audioContext.currentTime;
  filter.frequency.cancelScheduledValues(t);
  filter.frequency.setValueAtTime(380, t);
  filter.frequency.setTargetAtTime(health < 0.35 ? 1400 : 20000, t + 0.15, 0.2);
  duck.gain.cancelScheduledValues(t);
  duck.gain.setValueAtTime(0.5, t);
  duck.gain.setTargetAtTime(1, t + 0.1, 0.18);
}

function clearMuffle() {
  if (!filter) return;
  const t = audioContext.currentTime;
  filter.frequency.cancelScheduledValues(t);
  filter.frequency.setValueAtTime(20000, t);
  duck.gain.cancelScheduledValues(t);
  duck.gain.setValueAtTime(1, t);
}

function analyzeSong(src, file = null) {
  if (!analysisCache.has(src)) {
    const job = (async () => {
      const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!location.protocol.startsWith('http') || !OfflineContext) return null;
      const data = file ? await file.arrayBuffer() : await (await fetch(src)).arrayBuffer();
      const buffer = await new OfflineContext(1, 1, 44100).decodeAudioData(data);
      const hop = 512;
      const hopSeconds = hop / buffer.sampleRate;
      const envelope = onsetEnvelope(buffer.getChannelData(0), buffer.sampleRate, hop);
      const tempo = analyzeTempo(envelope, hopSeconds);
      tempoBySong.set(src, tempo);
      return { envelope, hopSeconds, tempo, duration: buffer.duration, start: leadingSilence(buffer.getChannelData(0), buffer.sampleRate) };
    })().catch(() => null);
    analysisCache.set(src, job);
  }
  return analysisCache.get(src);
}

// MP3 files carry encoder padding and often some silence before the music starts.
function leadingSilence(samples, sampleRate) {
  const limit = Math.min(samples.length, sampleRate * 5);
  for (let i = 0; i < limit; i++) if (Math.abs(samples[i]) > 0.01) return Math.max(0, i / sampleRate - 0.03);
  return 0;
}

function fallbackAnalysis(duration = 180) {
  const hopSeconds = 0.01;
  const envelope = new Float32Array(Math.max(1, Math.ceil(duration / hopSeconds)));
  for (let i = 0; i < envelope.length; i++) {
    if ((i * hopSeconds) % DEFAULT_TEMPO.period < hopSeconds) envelope[i] = 1;
  }
  return { envelope, hopSeconds, tempo: DEFAULT_TEMPO, duration, fallback: true };
}

let mediaTime = -1;
let mediaAt = 0;
function resetMediaClock() {
  mediaTime = -1;
  mediaAt = performance.now() / 1000;
}

const songTime = () => {
  if (audio.paused || audio.readyState <= 1) return songStart + elapsed - clockBase;
  const now = performance.now() / 1000;
  if (audio.currentTime !== mediaTime) {
    mediaTime = audio.currentTime;
    mediaAt = now;
  }
  const latency = audioContext ? audioContext.outputLatency || audioContext.baseLatency || 0 : 0;
  return mediaTime + Math.min(0.3, now - mediaAt) * audio.playbackRate - Math.min(0.3, latency) - settings.offset / 1000;
};

function playAudio() {
  audio.play().catch(() => {});
}

const songPath = (l) => `${l.song}.${songFormat}`;

function loadSong(src) {
  currentSong = src;
  if (audio.src !== new URL(src, location.href).href) {
    audio.src = src;
    resetMediaClock();
  }
}

function mediaDuration() {
  if (audio.readyState >= 1 && Number.isFinite(audio.duration)) return Promise.resolve(audio.duration);
  return new Promise((resolve) => {
    const finish = () => {
      audio.removeEventListener('loadedmetadata', finish);
      audio.removeEventListener('error', finish);
      resolve(Number.isFinite(audio.duration) ? audio.duration : null);
    };
    audio.addEventListener('loadedmetadata', finish, { once: true });
    audio.addEventListener('error', finish, { once: true });
  });
}

function unlockAudio() {
  sfx();
  if (audioUnlocked) return;
  audioUnlocked = true;
  ensureAudioGraph();
  if (inMenu()) previewSong();
}

function previewSong() {
  clearTimeout(previewTimer);
  if (!audioUnlocked) return;
  previewTimer = setTimeout(() => {
    loadSong(songPath(state === 'title' ? LEVELS.find((l) => l.id === 'music8') : LEVELS[selectedLevel - 1]));
    audio.loop = true;
    audio.volume = settings.musicVolume;
    playAudio();
  }, 220);
}

function openTitle() {
  clearTimeout(countdownTimer);
  show('title');
  previewSong();
}

function openSelect() {
  clearTimeout(countdownTimer);
  renderLevelList();
  show('select');
  previewSong();
}

function startLevel(number, chosenMode = progress.mode, custom = null) {
  const records = localRecords.getAllRecords();
  if (!custom && !isUnlocked(number, records, progress.owned)) return;
  clearTimeout(countdownTimer);
  clearTimeout(previewTimer);
  level = custom || LEVELS[number - 1];
  if (!custom) selectedLevel = number;
  playStyle = progress.style === 'lanes' ? 'lanes' : 'circles';
  universe = 'classic';
  universeTransition = null;
  cameraPunch = 0;
  nextUniverseAt = 20;
  shuffleState = null;
  modeIndex = clamp(chosenMode, 0, MODES.length - 1);
  mode = MODES[modeIndex];
  noteLife = mode.life;
  health = 1;
  shieldsLeft = progress.upgrades.shield;
  petBonus = null;
  petRescue = null;
  petSaved = false;
  nextPetAt = 15 + Math.random() * 15;
  petImage.src = petImageUrl(progress.pet);
  revived = false;
  goalReached = false;
  document.body.classList.toggle('theme-bts', Boolean(level.bts));
  applyTheme();
  clearMuffle();
  audio.playbackRate = 1;
  laps = 0;
  scoreCarry = 0;
  spheres = [];
  particles = [];
  popups = [];
  rings = [];
  banners = [];
  score = 0;
  combo = 0;
  maxCombo = 0;
  perfects = 0;
  hits = 0;
  misses = 0;
  elapsed = 0;
  clockBase = 0;
  songStart = 0;
  introPending = true;
  noteIndex = 0;
  chart = [];
  lastBeatIndex = null;
  beatPulse = 0;
  activePointers.clear();
  audio.pause();
  if (!level.shuffle) loadSong(custom ? custom.src : songPath(level));
  audio.loop = false;
  audio.currentTime = 0;
  resetMediaClock();
  audio.volume = settings.musicVolume;
  audioUnlocked = true;
  ensureAudioGraph();
  sfx();
  updateHud();
  const ready = level.shuffle ? startShuffle() : Promise.all([
    analyzeSong(currentSong, level.file),
    level.custom ? mediaDuration() : Promise.resolve(null),
  ]).then(async ([result, duration]) => {
    analysis = result || fallbackAnalysis(duration || 180);
    if (duration && duration > analysis.duration) analysis = { ...analysis, duration };
    if (level.tempo) analysis = { ...analysis, tempo: level.tempo };
    chart = await chartFor(level, analysis, chartOptions(level, mode));
    songStart = Math.min(analysis.start || 0, chart[0]?.time ?? 0);
    audio.currentTime = songStart;
    if (level.custom) level.goal = customGoal(chart);
    updateHud();
  });
  runCountdown(ready);
}

async function chartFor(l, a, options) {
  const authoredChart = (name) => fetch(`assets/charts/${name}.json`).then((response) => (response.ok ? response.json() : null)).catch(() => null);
  const forMode = l.custom ? null : await authoredChart(`${l.id}.${CHART_MODES[modeIndex]}`);
  if (forMode?.notes?.length) return chartFromAuthored(forMode.notes, { ...options, holdEvery: 1, bombEvery: 1 });
  const authored = l.custom ? null : await authoredChart(l.id);
  if (authored?.notes?.length) return chartFromAuthored(authored.notes, options);
  const sheet = l.tempo ? await fetch(`${l.song}.json`).then((response) => response.json()).catch(() => null) : null;
  return sheet ? chartFromNotes(sheet.notes, a.tempo, options) : buildChart(a.envelope, a.hopSeconds, a.tempo, options, a.duration);
}

function shuffleLevel(genre) {
  return { number: 0, id: `shuffle-${genre}`, custom: true, shuffle: genre, difficulty: `Shuffle ${genre}`, hue: { piano: 210, rock: 340, arcade: 120 }[genre], tier: 3, goal: 1000, price: 0, tempo: null, life: 1.33, holdEvery: 7, bombEvery: 12 };
}

async function prepareSegment() {
  const pool = LEVELS.filter((l) => l.genre === level.shuffle && l !== shuffleState.current?.level);
  const l = pool[Math.floor(Math.random() * pool.length)];
  const src = songPath(l);
  const base = (await analyzeSong(src)) || fallbackAnalysis();
  const a = l.tempo ? { ...base, tempo: l.tempo } : base;
  const full = await chartFor(l, a, chartOptions(l, mode));
  const bar = a.tempo.period * 4;
  const span = Math.max(0, (a.duration || 120) - SEGMENT - 2);
  const start = a.tempo.phase + Math.floor((Math.random() * span) / bar) * bar;
  return { level: l, src, analysis: a, start, end: start + SEGMENT, chart: full.filter((n) => n.time >= start + 0.4 && n.time < start + SEGMENT - 0.5) };
}

async function startShuffle() {
  shuffleState = { count: 0, current: null, next: null, switching: false };
  shuffleState.first = await prepareSegment();
  analysis = shuffleState.first.analysis;
  updateHud();
}

function playSegment(segment) {
  if (!shuffleState || (state !== 'playing' && state !== 'countdown')) return;
  shuffleState.current = segment;
  shuffleState.count += 1;
  shuffleState.switching = false;
  analysis = segment.analysis;
  chart = segment.chart;
  noteIndex = 0;
  spheres = [];
  level.hue = segment.level.hue;
  loadSong(segment.src);
  const begin = () => {
    audio.currentTime = segment.start;
    resetMediaClock();
    playAudio();
  };
  if (audio.readyState >= 1) begin();
  else audio.addEventListener('loadedmetadata', begin, { once: true });
  banner(segment.level.difficulty.toUpperCase(), segment.level.hue, 1.3);
  shuffleState.next = shuffleState.count < SHUFFLE_SEGMENTS ? prepareSegment() : null;
}

function switchUniverse() {
  const options = UNIVERSES.filter((u) => u.id !== universe);
  const next = options[Math.floor(Math.random() * options.length)];
  universe = next.id;
  universeTransition = { name: next.name, hue: safeHue(level.hue), age: 0, duration: 0.85 };
  if (universe === 'depth') room3d.load();
  nextUniverseAt = elapsed + 20;
  shake = reducedMotion.matches ? 0 : 0.25;
  cameraPunch = reducedMotion.matches ? 0 : 1;
}

function drawUniverseTransition(dt) {
  if (!universeTransition) return;
  const transition = universeTransition;
  const progress = clamp(transition.age / transition.duration, 0, 1);
  const envelope = Math.sin(progress * Math.PI);
  ctx.save();
  ctx.globalAlpha = (reducedMotion.matches ? 0.06 : 0.12) * envelope;
  ctx.fillStyle = `hsl(${transition.hue}, 90%, 55%)`;
  ctx.fillRect(0, 0, width, height);
  if (!reducedMotion.matches) {
    ctx.globalAlpha = 0.28 * envelope;
    const sweep = (progress * 1.4 - 0.2) * width;
    ctx.fillRect(sweep - width * 0.035, 0, width * 0.07, height);
    ctx.globalAlpha = 0.16 * envelope;
    for (let y = 0; y < height; y += 18) ctx.fillRect(0, y, width, 1);
    ctx.globalAlpha = 0.65 * envelope;
    ctx.strokeStyle = `hsl(${transition.hue}, 100%, 70%)`;
    ctx.lineWidth = Math.max(3, width * 0.006);
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, Math.max(width, height) * (0.18 + progress * 0.92), 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.9 * envelope;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 italic ${Math.round(Math.min(width * 0.09, 58))}px Orbitron, "Segoe UI", system-ui, sans-serif`;
  ctx.shadowColor = `hsl(${transition.hue}, 100%, 60%)`;
  ctx.shadowBlur = reducedMotion.matches ? 8 : 24;
  ctx.fillStyle = palette.text;
  ctx.fillText(transition.name.toUpperCase(), width / 2, height * 0.38, width * 0.8);
  ctx.restore();
  transition.age += dt;
  if (transition.age >= transition.duration) universeTransition = null;
}

function drawUniverse(dt) {
  if (inMenu() || universe === 'classic' || universe === 'minimal') return;
  ctx.save();
  if (universe === 'space') {
    ctx.fillStyle = palette.text;
    for (const star of stars) {
      star.z -= dt * 0.22;
      if (star.z <= 0.05) star.z = 1;
      const k = 1 / star.z;
      ctx.globalAlpha = Math.min(0.4, (1 - star.z) * 0.5);
      ctx.fillRect(width / 2 + star.x * k * width * 0.5, height / 2 + star.y * k * height * 0.5, k, k);
    }
  } else if (universe === 'depth' && !use3d()) {
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = `hsl(${safeHue(level.hue)}, 80%, ${palette.lum}%)`;
    const horizon = height * 0.35;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(width / 2, horizon);
      ctx.lineTo(width / 2 + i * width * 0.18, height);
      ctx.stroke();
    }
    const offset = (elapsed * 0.6) % 1;
    for (let j = 0; j < 10; j++) {
      const y = horizon + (height - horizon) * ((j + offset) / 10) ** 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (universe === 'sketch') {
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = palette.text;
    for (let y = 40; y < height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y + Math.sin(y) * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawScreenOverlays(hue, fever) {
  const reach = Math.max(width, height) * 0.76;
  const vignette = ctx.createRadialGradient(width / 2, height / 2, reach * 0.2, width / 2, height / 2, reach);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, palette.light ? 'rgba(0, 0, 0, 0.18)' : 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  if (fever && beatPulse > 0 && !reducedMotion.matches) {
    const glow = ctx.createRadialGradient(width / 2, height / 2, reach * 0.35, width / 2, height / 2, reach);
    glow.addColorStop(0, 'rgba(0, 0, 0, 0)');
    glow.addColorStop(1, `hsla(${hue}, 100%, 60%, ${beatPulse * 0.26})`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }
}

let view = new DOMMatrix();

function updateView() {
  const active = ['countdown', 'playing', 'pause', 'ending', 'failing'].includes(state);
  const moving = !use3d() && !reducedMotion.matches && active;
  const animated = universe !== 'classic' && moving;
  const shaking = moving && shake > 0;
  const beatKick = moving ? beatPulse : 0;
  const transitionPunch = moving && universeTransition
    ? Math.sin(clamp(universeTransition.age / universeTransition.duration, 0, 1) * Math.PI)
    : 0;
  const impact = moving ? cameraPunch : 0;
  if (!animated && !shaking && beatKick <= 0 && impact <= 0 && transitionPunch <= 0) {
    view = new DOMMatrix();
    return;
  }
  const t = elapsed;
  const offsetX = (shaking ? (Math.random() - 0.5) * 28 * shake : 0)
    + (moving ? Math.sin(t * 18) * impact * 5 : 0);
  const offsetY = (shaking ? (Math.random() - 0.5) * 28 * shake : 0)
    + (moving ? Math.cos(t * 15) * impact * 4 : 0);
  const rotation = (animated ? Math.sin(t * 0.23) * 1.2 + Math.min(combo, 50) * 0.045 : 0)
    + impact * 0.45
    + transitionPunch * 1.2;
  const zoom = clamp(
    1 + (animated ? 0.02 + (multiplierFor(combo) > 1 ? 0.015 : 0) : 0)
      + beatKick * 0.025 + impact * 0.035 + transitionPunch * 0.06,
    0.95,
    1.12,
  );
  view = new DOMMatrix()
    .translate(width / 2 + (animated ? Math.sin(t * 0.4) * 10 : 0) + offsetX, height / 2 + (animated ? Math.sin(t * 0.27) * 8 : 0) + offsetY)
    .rotate(rotation)
    .scale(zoom)
    .translate(-width / 2, -height / 2);
}

const use3d = () => universe === 'depth' && playStyle === 'circles' && room3d.isReady() && ['countdown', 'playing', 'pause', 'ending', 'failing'].includes(state);

function noteLabel(s, r) {
  if (!s.hold && !s.bomb) return;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 11px Orbitron, "Segoe UI", system-ui, sans-serif';
  if (s.bomb) ctx.fillText('BOMBA', s.x, s.y + r + 14);
  else ctx.fillText(s.heldBy === undefined ? 'MANTÉN' : `${Math.round((s.progress || 0) * 100)}%`, s.x, s.y);
  ctx.restore();
}

function drawNoteMarks(s, now) {
  const remaining = clamp(1 - (now - s.time) / noteLife, 0, 1);
  ctx.save();
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (s.heldBy === undefined && !s.bomb) {
    ctx.strokeStyle = `hsl(${120 * remaining}, 95%, ${palette.lum + 10}%)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * remaining);
    ctx.stroke();
  }
  if (s.hold) {
    ctx.strokeStyle = palette.text;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r + 11, -Math.PI / 2, -Math.PI / 2 + TAU * (s.progress || 0));
    ctx.stroke();
  }
  ctx.restore();
  noteLabel(s, s.r);
}

function drawFlatNote(s, now) {
  if (playStyle === 'lanes' && s.hold) {
    const tail = s.heldBy === undefined
      ? Math.max(HUD_SPACE, laneY(s.holdEnd, now))
      : laneHoldTailY(s.y, s.holdEnd - now, hitY() - HUD_SPACE, fallTime(), HUD_SPACE);
    ctx.fillStyle = `hsla(${s.hue}, 90%, ${palette.lum}%, 0.35)`;
    ctx.fillRect(s.x - s.r * 0.35, tail, s.r * 0.7, Math.max(0, s.y - tail));
  }
  const remaining = clamp(1 - (now - s.time) / noteLife, 0, 1);
  const sketch = universe === 'sketch';
  const r = s.r;
  ctx.save();
  ctx.lineWidth = sketch ? 2 : 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = s.bomb ? '#ff453a' : palette.text;
  ctx.fillStyle = s.bomb ? 'rgba(255, 69, 58, 0.25)' : `hsla(${s.hue}, 80%, ${palette.lum}%, ${sketch ? 0.15 : 0.9})`;
  for (let pass = 0; pass < (sketch ? 2 : 1); pass++) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const angle = (i / 24) * TAU;
      const jitter = sketch ? Math.sin(i * 7.3 + pass * 2 + s.time * 13) * 2.5 : 0;
      ctx.lineTo(s.x + Math.cos(angle) * (r + jitter), s.y + Math.sin(angle) * (r + jitter));
    }
    if (pass === 0) ctx.fill();
    ctx.stroke();
  }
  if (playStyle === 'circles' && s.heldBy === undefined && !s.bomb) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 7, -Math.PI / 2, -Math.PI / 2 + TAU * remaining);
    ctx.stroke();
  }
  if (s.hold) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 12, -Math.PI / 2, -Math.PI / 2 + TAU * (s.progress || 0));
    ctx.stroke();
  }
  if (s.bomb) {
    const k = r * 0.4;
    ctx.beginPath();
    ctx.moveTo(s.x - k, s.y - k);
    ctx.lineTo(s.x + k, s.y + k);
    ctx.moveTo(s.x + k, s.y - k);
    ctx.lineTo(s.x - k, s.y + k);
    ctx.stroke();
  }
  ctx.restore();
  noteLabel(s, r);
}

function paintNote(s, now) {
  if (use3d()) drawNoteMarks(s, now);
  else if (playStyle === 'lanes') drawTile(s, now);
  else if (universe === 'depth') {
    const k = 0.65 + 0.6 * (s.y / height);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(k, k);
    ctx.translate(-s.x, -s.y);
    drawNote(s, now);
    ctx.restore();
  } else if (universe === 'sketch' || universe === 'minimal') drawFlatNote(s, now);
  else drawNote(s, now);
}

function drawLanes() {
  const left = laneLeft();
  const w = laneWidth();
  const y = hitY();
  const top = HUD_SPACE;
  ctx.save();
  for (let i = 0; i < LANES; i++) {
    ctx.fillStyle = palette.light ? `rgba(16, 19, 42, ${i % 2 ? 0.05 : 0.09})` : `rgba(140, 160, 255, ${i % 2 ? 0.03 : 0.06})`;
    ctx.fillRect(left + i * w, top, w, height - top);
  }
  const beat = level.tempo?.period || 0.5;
  const spacing = (y - top) * (beat / fallTime());
  if (spacing > 12) {
    ctx.strokeStyle = palette.text;
    ctx.globalAlpha = 0.07;
    ctx.lineWidth = 1;
    for (let fy = y + ((songTime() / beat) % 1) * spacing - spacing; fy > top; fy -= spacing) {
      ctx.beginPath();
      ctx.moveTo(left, fy);
      ctx.lineTo(left + w * LANES, fy);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = palette.light ? '#0067e6' : '#22e6ff';
  ctx.lineWidth = 1;
  for (let i = 0; i <= LANES; i++) {
    ctx.beginPath();
    ctx.moveTo(left + i * w, top);
    ctx.lineTo(left + i * w, height);
    ctx.stroke();
  }
  const now = performance.now();
  for (let i = 0; i < LANES; i++) {
    const lit = Math.max(0, 1 - (now - laneFlash[i]) / 160);
    if (!lit) continue;
    const glow = ctx.createLinearGradient(0, top, 0, height);
    glow.addColorStop(0, `hsla(${level.bts ? 275 : FRET_HUES[i]}, 100%, 60%, 0)`);
    glow.addColorStop(1, `hsla(${level.bts ? 275 : FRET_HUES[i]}, 100%, 60%, ${lit * 0.22})`);
    ctx.globalAlpha = 1;
    ctx.fillStyle = glow;
    ctx.fillRect(left + i * w, top, w, height - top);
  }
  ctx.restore();
}

function drawTile(s, now) {
  let w = laneWidth() - 8;
  const h = Math.min(w * 1.25, (hitY() - HUD_SPACE) * 0.2);
  const held = s.heldBy !== undefined;
  let top = s.y - h / 2;
  if (s.hold) {
    const tail = held
      ? laneHoldTailY(s.y, s.holdEnd - now, hitY() - HUD_SPACE, fallTime(), HUD_SPACE)
      : Math.max(HUD_SPACE, laneY(s.holdEnd, now));
    top = Math.min(top, tail);
  }
  const bottom = s.y + h / 2;
  const edge = s.bomb ? '#ff3b4e' : `hsl(${s.hue}, 100%, 62%)`;
  ctx.save();
  if (universe === 'depth') {
    const k = 0.55 + 0.45 * clamp((s.y - HUD_SPACE) / (hitY() - HUD_SPACE), 0, 1);
    w *= k;
    ctx.globalAlpha = 0.5 + 0.5 * k;
  }
  const x = s.x - w / 2;
  ctx.beginPath();
  ctx.roundRect(x, top, w, bottom - top, universe === 'minimal' ? 2 : 6);
  if (universe === 'sketch') {
    ctx.fillStyle = s.bomb ? 'rgba(255, 59, 78, 0.25)' : `hsla(${s.hue}, 90%, 60%, 0.22)`;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i += 1) {
      const j = () => (Math.random() - 0.5) * 3;
      ctx.beginPath();
      ctx.moveTo(x + j(), top + j());
      ctx.lineTo(x + w + j(), top + j());
      ctx.lineTo(x + w + j(), bottom + j());
      ctx.lineTo(x + j(), bottom + j());
      ctx.closePath();
      ctx.stroke();
    }
  } else if (universe === 'minimal') {
    ctx.fillStyle = edge;
    ctx.globalAlpha *= held ? 1 : 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, s.bomb ? 'rgba(80, 0, 10, 0.85)' : universe === 'space' ? 'rgba(11, 13, 28, 0.3)' : '#0b0d1c');
    fill.addColorStop(1, s.bomb ? 'rgba(255, 40, 60, 0.85)' : `hsla(${s.hue}, 85%, ${held ? 52 : 26}%, ${universe === 'space' ? 0.7 : 1})`);
    ctx.fillStyle = fill;
    ctx.shadowColor = edge;
    ctx.shadowBlur = (held ? 26 : 12) * (universe === 'space' ? 1.8 : 1);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = edge;
    ctx.lineWidth = universe === 'space' ? 1 : 2;
    ctx.stroke();
    if (universe === 'space') {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i += 1) {
        const t = (elapsed * 0.7 + i / 3 + s.lane * 0.17) % 1;
        ctx.globalAlpha = Math.sin(t * Math.PI);
        ctx.fillRect(x + w * ((i * 0.37 + 0.2) % 1), top + (bottom - top) * t, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.fillStyle = edge;
  ctx.fillRect(x + 4, bottom - 5, w - 8, 3);
  if (s.hold && held) {
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x, bottom - (bottom - top) * (s.progress || 0), w, (bottom - top) * (s.progress || 0));
    ctx.globalAlpha = 1;
  }
  if (s.bomb) {
    const k = Math.min(w, h) * 0.22;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - k, s.y - k);
    ctx.lineTo(s.x + k, s.y + k);
    ctx.moveTo(s.x + k, s.y - k);
    ctx.lineTo(s.x - k, s.y + k);
    ctx.stroke();
  }
  ctx.restore();
  if (s.bomb) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 11px Orbitron, "Segoe UI", system-ui, sans-serif';
    ctx.fillText('BOMBA', s.x, top - 8);
    ctx.restore();
  } else noteLabel(s, h / 2);
}

function runCountdown(ready = Promise.resolve()) {
  clearTimeout(countdownTimer);
  show('countdown');
  const text = $('countdown-text');
  const steps = ['3', '2', '1'];
  let index = 0;
  const tick = () => {
    if (index === steps.length) {
      text.textContent = '…';
      ready.then(() => {
        if (state !== 'countdown') return;
        text.textContent = '¡Ya!';
        countdownTimer = setTimeout(() => {
          if (state !== 'countdown') return;
          show('playing');
          if (level.shuffle) playSegment(shuffleState.first);
          else if (introPending) {
            introPending = false;
            clockBase = Math.max(0, (playStyle === 'lanes' ? fallTime() + 0.4 : CIRCLE_LEAD + 0.5) - ((chart[0]?.time ?? 0) - songStart));
            if (!clockBase) playAudio();
          } else if (elapsed >= clockBase) playAudio();
        }, 350);
      });
      return;
    }
    text.textContent = steps[index++];
    text.style.animation = 'none';
    void text.offsetWidth;
    text.style.animation = '';
    sample('select', index === steps.length ? 0.4 : 0.28);
    countdownTimer = setTimeout(tick, 600);
  };
  tick();
}

function pause() {
  if (state !== 'playing' && state !== 'countdown') return;
  clearTimeout(countdownTimer);
  audio.pause();
  activePointers.clear();
  for (const s of spheres) s.heldBy = undefined;
  $('pause-level').textContent = levelName();
  show('pause');
}

function resume() {
  if (state !== 'pause') return;
  ensureAudioGraph();
  runCountdown();
}

function playBounds() {
  const side = isHudLandscape() && !inMenu();
  return { left: side ? LANDSCAPE_PLAYFIELD_LEFT : 0, right: width - (side ? LANDSCAPE_PLAYFIELD_RIGHT : 0), top: topBound(), bottom: height };
}

const noteRadius = () => clamp(Math.sqrt(width * height) * 0.042, 20, 36);

function notePosition(nx, ny, r) {
  const b = playBounds();
  const left = b.left + r + 16;
  const top = b.top + r + 16;
  return {
    x: left + nx * Math.max(1, b.right - r - 16 - left),
    y: top + ny * Math.max(1, b.bottom - r - 28 - top),
  };
}

function spawnNote(note) {
  const r = noteRadius();
  if (playStyle === 'lanes') {
    let lane = Math.min(LANES - 1, Math.floor(note.x * LANES));
    if (lane === lastLane) lane = (lane + 1 + Math.floor(Math.random() * (LANES - 1))) % LANES;
    const near = (o, l) => Math.abs(o.lane - l) <= 1;
    const blocked = (l) => spheres.some((o) => !o.ambient && (
      (o.lane === l && Math.abs(o.time - note.time) < 0.18)
      || (o.hold && near(o, l) && note.time < o.holdEnd + 0.2)
      || (note.hold && near(o, l) && o.time > note.time - 0.1 && o.time < note.holdEnd + 0.2)));
    if (blocked(lane)) {
      const free = Array.from({ length: LANES }, (_, l) => l).filter((l) => !blocked(l));
      if (!free.length) return;
      lane = free[Math.floor(Math.random() * free.length)];
    }
    if (!note.hold && !note.bomb && spheres.filter((o) => !o.ambient && !o.hold && !o.bomb && Math.abs(o.time - note.time) < 0.05).length >= Math.min(2, mode.maxSingles)) return;
    lastLane = lane;
    spheres.push({ ...note, lane, x: laneX(lane), y: HUD_SPACE, r: Math.min(30, laneWidth() * 0.32), hue: note.bomb ? BOMB_HUE : safeHue(FRET_HUES[lane]), born: songTime(), heldBy: undefined, progress: 0 });
    return;
  }
  const singles = spheres.filter((s) => !s.ambient && !s.hold && !s.bomb && Math.abs(s.time - note.time) < 0.05).length;
  if (!note.hold && !note.bomb && singles >= mode.maxSingles) return;
  let nx = note.x;
  let ny = note.y;
  let position = notePosition(nx, ny, r);
  const crowded = () => spheres.some((o) => !o.ambient && Math.hypot(o.x - position.x, o.y - position.y) < o.r + r + 28);
  for (let attempt = 0; attempt < 30 && crowded(); attempt++) {
    nx = 0.06 + Math.random() * 0.88;
    ny = 0.06 + Math.random() * 0.88;
    position = notePosition(nx, ny, r);
  }
  spheres.push({
    ...note,
    nx,
    ny,
    ...position,
    r,
    hue: note.bomb ? BOMB_HUE : safeHue(level.hue + (Math.random() - 0.5) * 70),
    born: songTime(),
    heldBy: undefined,
    progress: 0,
  });
}

const AMBIENT_SHAPES = ['ring', 'triangle', 'plus', 'square', 'wave'];

function createAmbientSphere() {
  const r = 18 + Math.random() * 30;
  const angle = Math.random() * TAU;
  const speed = 8 + Math.random() * 16;
  return {
    x: r + Math.random() * Math.max(1, width - 2 * r),
    y: r + Math.random() * Math.max(1, height - 2 * r),
    r,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    hue: 185 + Math.random() * 100,
    age: 0,
    life: 10 + Math.random() * 8,
    shape: AMBIENT_SHAPES[Math.floor(Math.random() * AMBIENT_SHAPES.length)],
    spin: (Math.random() - 0.5) * 0.8,
    ambient: true,
  };
}

function ambient(dt) {
  elapsed += dt;
  const tempo = tempoBySong.get(currentSong);
  const k = audio.paused || !tempo ? Math.floor(elapsed / 0.65) : beatIndex(tempo, audio.currentTime);
  if (k !== lastBeatIndex) {
    lastBeatIndex = k;
    beatPulse = 1;
  }
  if (spheres.length < 7 && Math.random() < dt * 1.2) spheres.push(createAmbientSphere());
  for (let i = spheres.length - 1; i >= 0; i--) {
    const s = spheres[i];
    if (!s.ambient) {
      spheres.splice(i, 1);
      continue;
    }
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.x < s.r || s.x > width - s.r) s.vx *= -1;
    if (s.y < s.r || s.y > height - s.r) s.vy *= -1;
    if (s.age >= s.life) spheres.splice(i, 1);
  }
}

function petName() {
  return (PETS.find((p) => p.id === progress.pet) ?? PETS[0]).name.toUpperCase();
}

function updatePet(dt) {
  if (petRescue) {
    petRescue.t += dt;
    if (petRescue.t > 1.4) petRescue = null;
  }
  if (!petBonus) {
    if (elapsed < nextPetAt) return;
    const size = Math.min(84, width * 0.2);
    const dir = Math.random() < 0.5 ? 1 : -1;
    petBonus = { x: dir > 0 ? -size : width + size, y: 0, baseY: HUD_SPACE + size + Math.random() * Math.max(10, height * 0.45 - size), vx: (dir * width) / 3.4, size, r: size / 2, t: 0 };
  }
  petBonus.t += dt;
  petBonus.x += petBonus.vx * dt;
  petBonus.y = petBonus.baseY + Math.sin(petBonus.t * 5) * 14;
  if (petBonus.x < -petBonus.size * 1.5 || petBonus.x > width + petBonus.size * 1.5) {
    petBonus = null;
    nextPetAt = elapsed + 25 + Math.random() * 20;
  }
}

function catchPet() {
  const p = petBonus;
  petBonus = null;
  nextPetAt = elapsed + 25 + Math.random() * 20;
  score += PET_BONUS_POINTS;
  progress.stats.petsCaught = (progress.stats.petsCaught || 0) + 1;
  if (!endless()) health = Math.min(1, health + 0.15);
  burst(p, 140, 26, 1.3);
  popup(p.x, p.y - p.r, `¡${petName()}! +${PET_BONUS_POINTS}`, 140, 22);
  flash = 0.5;
  flashHue = 140;
  updateHud();
  checkGoal();
}

function drawPets() {
  if (!petImage.complete || !petImage.naturalWidth) return;
  ctx.save();
  if (petBonus && state === 'playing') {
    const { x, y, size } = petBonus;
    const pulse = 1 + Math.sin(petBonus.t * 10) * 0.06;
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffd84a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.62 * pulse, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.drawImage(petImage, x - size / 2, y - size / 2, size, size);
    ctx.fillStyle = '#ffd84a';
    ctx.textAlign = 'center';
    ctx.font = '900 11px Orbitron, "Segoe UI", system-ui, sans-serif';
    ctx.fillText('¡TÓCAME!', x, y + size * 0.62 + 12);
  }
  if (petRescue) {
    const k = petRescue.t / 1.4;
    const size = Math.min(110, width * 0.26);
    const y = petRescue.y - k * height * 0.35;
    ctx.globalAlpha = Math.max(0, 1 - k * k);
    ctx.strokeStyle = '#7cf3ff';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#7cf3ff';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(petRescue.x, y, size * (0.6 + k * 0.5), 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.translate(petRescue.x, y);
    ctx.rotate(k * TAU);
    ctx.drawImage(petImage, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
}

function update(dt) {
  elapsed += dt;
  updatePet(dt);
  if (clockBase > 0 && !level.shuffle && audio.paused && Math.abs(audio.currentTime - songStart) < 0.05 && elapsed >= clockBase) playAudio();
  const now = songTime();
  if (level.shuffle) {
    if (shuffleState.switching || audio.paused || audio.readyState < 2) return;
    if (now >= shuffleState.current.end) {
      if (!shuffleState.next) {
        if (goalReached) endLevel();
        else failLevel('El shuffle terminó antes de llegar a la meta.');
        return;
      }
      shuffleState.switching = true;
      audio.pause();
      spheres = [];
      shuffleState.next.then(playSegment);
      return;
    }
  }
  if (endless() && !audio.paused && now >= 0) {
    scoreCarry += dt * 10 * audio.playbackRate;
    const whole = Math.floor(scoreCarry);
    scoreCarry -= whole;
    score += whole;
    checkGoal();
  }
  if (elapsed >= nextUniverseAt) switchUniverse();
  const lead = playStyle === 'lanes' ? fallTime() : CIRCLE_LEAD;
  while (noteIndex < chart.length && chart[noteIndex].time - lead <= now) spawnNote(chart[noteIndex++]);
  const k = beatIndex(analysis.tempo, now);
  if (k !== lastBeatIndex) {
    lastBeatIndex = k;
    beatPulse = 1;
  }
  for (const s of [...spheres]) {
    if (playStyle === 'lanes') {
      s.x = laneX(s.lane);
      s.y = laneNoteY(s.time, now, hitY(), HUD_SPACE, fallTime(), s.heldY);
    }
    if (s.heldBy !== undefined) {
      const holdStart = s.holdStartedAt ?? s.time;
      s.progress = clamp((now - holdStart) / (s.holdEnd - holdStart), 0, 1);
      if (Math.floor(s.progress * 8) > (s.ticks || 0)) {
        s.ticks = Math.floor(s.progress * 8);
        particles.push({ x: s.x, y: s.y - s.r, vx: (Math.random() - 0.5) * 80, vy: -120, life: 0.4, max: 0.4, hue: s.hue });
      }
      if (now >= s.holdEnd) {
        removeSphere(s);
        award(s, s.grade, s.points + 3, 'MANTENIDO');
        if (state !== 'playing') return;
      }
    } else if (now > s.time + (playStyle === 'lanes' ? LANE_WINDOW : noteLife - CIRCLE_LEAD)) {
      removeSphere(s);
      if (!s.bomb) miss(s, 'FALLO');
      if (state !== 'playing') return;
    }
  }
  const chartFinished = !level.custom && noteIndex >= chart.length && spheres.length === 0
    && chart.length && now > chart[chart.length - 1].time + 1.5;
  const customChartFinished = level.custom && noteIndex >= chart.length && spheres.length === 0
    && (!chart.length || now > chart[chart.length - 1].time + 1.5);
  if (endless() && (chartFinished || audio.ended || (level.custom && customChartFinished && chart.length))) {
    loopSong();
    return;
  }
  if ((!level.shuffle && chartFinished) || (audio.ended && (!level.custom || customChartFinished))) {
    const cleanCustomRun = level.custom && customChartFinished && hits > 0 && misses === 0;
    if (goalReached || cleanCustomRun) endLevel();
    else failLevel('La canción terminó antes de llegar a la meta.');
    return;
  }
  updateHud();
}

function loopSong() {
  laps += 1;
  noteIndex = 0;
  spheres = [];
  audio.pause();
  audio.playbackRate = Math.min(1.6, 1 + laps * 0.1);
  audio.currentTime = songStart;
  resetMediaClock();
  // Same lead-in as the level start, so the first notes fall from the top instead of appearing at the hit line.
  clockBase = elapsed + Math.max(0, fallTime() + 0.4 - ((chart[0]?.time ?? 0) - songStart));
  banner(`VUELTA ${laps + 1} · ×${audio.playbackRate.toFixed(1)}`, 190, 1.4);
}

function removeSphere(s) {
  const index = spheres.indexOf(s);
  if (index !== -1) spheres.splice(index, 1);
}

function findSphere(x, y) {
  if (playStyle === 'lanes') {
    const lane = Math.min(LANES - 1, Math.max(0, Math.floor((x - laneLeft()) / laneWidth())));
    laneFlash[lane] = performance.now();
    const now = songTime();
    const half = Math.min((laneWidth() - 8) * 1.25, (hitY() - HUD_SPACE) * 0.2) / 2 + 12;
    const open = spheres
      .filter((s) => !s.ambient && s.heldBy === undefined && s.lane === lane && isLaneHitWindow(s.time, now, fallTime()))
      .sort((a, b) => b.y - a.y);
    return open.find((s) => Math.abs(y - s.y) <= half) || open.find((s) => !s.bomb) || null;
  }
  let found = null;
  for (const s of spheres) {
    if (s.ambient || s.heldBy !== undefined) continue;
    if (Math.hypot(x - s.x, y - s.y) > Math.max(s.r * 1.3, 32)) continue;
    if (!found || s.time < found.time) found = s;
  }
  return found;
}

function burst(s, rawHue, count = 14, speedScale = 1) {
  const hue = safeHue(rawHue);
  const total = reducedMotion.matches ? Math.ceil(count / 3) : count;
  for (let i = 0; i < total; i++) {
    const angle = (i / total) * TAU + Math.random() * 0.4;
    const speed = (120 + Math.random() * 200) * speedScale;
    particles.push({ x: s.x, y: s.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.6, max: 0.6, hue });
  }
  rings.push({ x: s.x, y: s.y, r: s.r, life: 0.4, max: 0.4, hue });
}

function popup(x, y, text, hue, size = 18) {
  popups.push({ x, y, text, hue: safeHue(hue), size: size * 0.85, life: 0.5, max: 0.5 });
}

function banner(text, hue, duration = 1.1) {
  banners.push({ text, hue: safeHue(hue), life: duration * 0.55, max: duration * 0.55 });
}

function hit(event) {
  if (state !== 'playing') return;
  event.preventDefault();
  if (!activePointers.has(event.pointerId) && activePointers.size >= MAX_POINTERS) return;
  activePointers.add(event.pointerId);
  const point = view.inverse().transformPoint(new DOMPoint(event.clientX, event.clientY));
  if (petBonus && Math.hypot(point.x - petBonus.x, point.y - petBonus.y) < petBonus.size * 0.62) {
    catchPet();
    return;
  }
  const s = findSphere(point.x, point.y);
  if (!s) return;
  const lanes = playStyle === 'lanes';
  const now = songTime();
  const reaction = now - s.time + (lanes ? 0 : CIRCLE_LEAD);
  if (lanes && !isLaneHitWindow(s.time, now, fallTime())) return;
  if (s.bomb) {
    removeSphere(s);
    score = Math.max(0, score - 1);
    combo = 0;
    flash = 1;
    flashHue = 350;
    shake = reducedMotion.matches ? 0 : 0.35;
    burst(s, 350, 20);
    popup(s.x, s.y - s.r, 'BOMBA -1', 350, 20);
    misses += 1;
    sample('error', 0.55);
    updateHud();
    damage(mode.drain * 1.5);
    return;
  }
  const grade = lanes ? laneGrade(reaction) : judge(reaction, noteLife);
  const points = lanes ? lanePoints(reaction, fallTime()) : pointsFor(reaction, noteLife);
  if (s.hold) {
    s.heldBy = event.pointerId;
    s.heldY = s.y;
    if (lanes) {
      s.holdStartedAt = songTime();
      s.holdEnd = holdEndFromPress(s.time, s.holdEnd, s.holdStartedAt);
    }
    s.grade = grade;
    s.points = points;
    s.ticks = 0;
    rings.push({ x: s.x, y: s.y, r: s.r, life: 0.3, max: 0.3, hue: s.hue });
    return;
  }
  removeSphere(s);
  award(s, grade, points, '');
}

function release(event) {
  activePointers.delete(event.pointerId);
  if (state !== 'playing') return;
  const s = spheres.find((sphere) => sphere.heldBy === event.pointerId);
  if (!s) return;
  removeSphere(s);
  if (songTime() >= s.holdEnd - 0.15) award(s, s.grade, s.points + 3, 'MANTENIDO');
  else miss(s, 'SOLTASTE');
}

function award(s, grade, base, label) {
  hits += 1;
  combo += 1;
  maxCombo = Math.max(maxCombo, combo);
  if (!reducedMotion.matches) cameraPunch = Math.min(1, cameraPunch + (grade === 'perfect' ? 0.5 : 0.25));
  if (grade === 'perfect' && use3d()) perfectPulse = 1;
  const multiplier = multiplierFor(combo);
  const points = base * multiplier;
  if (!endless()) health = Math.min(1, health + 0.03);
  if (filter && health >= 0.35) filter.frequency.setTargetAtTime(20000, audioContext.currentTime, 0.2);
  if (!endless()) score += points;
  if (grade === 'perfect') perfects += 1;
  const strong = grade === 'perfect';
  burst(s, s.hue, strong ? 22 : 12, strong ? 1.25 : 1);
  popup(s.x, s.y - s.r - 6, endless() ? label || GRADE_LABELS[grade] : `${label || GRADE_LABELS[grade]} +${points}`, strong ? 50 : s.hue, strong ? 22 : 18);
  if (combo % 10 === 0) {
    if (!reducedMotion.matches) cameraPunch = 1;
    banner(`COMBO ${combo}`, level.hue);
    flash = 0.6;
    flashHue = level.hue;
  }
  if (multiplier > multiplierFor(combo - 1)) banner(`FIEBRE ×${multiplier}`, 50, 1.4);
  updateHud();
  checkGoal();
}

function checkGoal() {
  if (goalReached || score < level.goal) return;
  goalReached = true;
  banner('¡META SUPERADA!', 50, 1.6);
  flash = 0.6;
  flashHue = 50;
}

function miss(s, label) {
  misses += 1;
  if (combo >= 10) banner('COMBO PERDIDO', 0, 0.8);
  combo = 0;
  popup(s.x, s.y - s.r, label, 0, 16);
  sample('error', 0.55);
  if (settings.vibrate) navigator.vibrate?.(40);
  updateHud();
  damage(mode.drain);
}

function damage(amount) {
  if (shieldsLeft > 0) {
    shieldsLeft -= 1;
    banner(`ESCUDO · ${shieldsLeft}`, 190, 0.7);
    return;
  }
  if (!petSaved && state === 'playing' && Math.random() < PET_SAVE_CHANCE) {
    petSaved = true;
    petRescue = { t: 0, x: width / 2, y: hitY() - 40 };
    banner(`¡${petName()} TE PROTEGIÓ!`, 140, 1.3);
    return;
  }
  // Piano Tiles rules in lanes: every miss costs one of three lives.
  health = endless() ? Math.max(0, Math.round(health * 3 - 1) / 3) : Math.max(0, health - amount * drainFactor(progress.upgrades.battery));
  muffle();
  if (health <= 0 && state === 'playing' && !revived && progress.revives > 0) {
    revived = true;
    progress.revives -= 1;
    localRecords.saveProgress(progress);
    health = endless() ? 1 / 3 : 0.5;
    banner('¡SEGUNDA OPORTUNIDAD!', 140, 1.4);
  }
  updateHud();
  if (health > 0 || state !== 'playing') return;
  if (!endless()) failLevel('Se agotó tu energía por fallar demasiadas notas.');
  else if (goalReached) endLevel();
  else failLevel('Fallaste 3 notas antes de llegar a la meta.');
}

function levelName() {
  const name = level.custom ? `${level.bts ? 'BTS · ' : ''}${level.difficulty}` : `Nivel ${level.number}: ${level.difficulty}`;
  return `${name}, ${mode.name}`;
}

function failLevel(reason) {
  if (state !== 'playing') return;
  clearPets();
  state = nextState(state, 'failing');
  failReason = reason;
  endTime = 0;
  activePointers.clear();
  for (const s of spheres) burst(s, 0, 8, 0.6);
  spheres = [];
  flash = 1;
  flashHue = 0;
  shake = reducedMotion.matches ? 0 : 0.5;
  audio.preservesPitch = false;
  sample('error', 0.28);
  banner('NIVEL PERDIDO', 0, 1.6);
}

function updateFailing(dt) {
  endTime += dt;
  audio.playbackRate = Math.max(0.3, 1 - endTime * 0.55);
  audio.volume = settings.musicVolume * clamp(1 - endTime / 1.4, 0, 1);
  if (endTime < 1.6) return;
  audio.pause();
  audio.playbackRate = 1;
  audio.preservesPitch = true;
  audio.volume = settings.musicVolume;
  clearMuffle();
  showFailed();
}

function showFailed() {
  progress.wins = 0;
  const accuracy = hits / Math.max(1, hits + misses);
  const consolation = Math.max(10, Math.round(score * 0.3 * mode.reward));
  bank(consolation);
  $('failed-level').textContent = levelName();
  $('failed-reason').textContent = failReason;
  $('failed-score').textContent = fmt(score);
  $('failed-goal').textContent = fmt(level.goal);
  $('failed-accuracy').textContent = `${Math.round(accuracy * 100)}%`;
  $('failed-combo').textContent = String(maxCombo);
  $('failed-earned').textContent = `+${fmt(consolation)} pts de consuelo`;
  show('failed');
}

function restartLevel() {
  startLevel(level.number, modeIndex, level.custom ? level : null);
}

function clearPets() {
  petBonus = null;
  petRescue = null;
}

function endLevel() {
  if (state !== 'playing') return;
  clearPets();
  state = nextState(state, 'ending');
  endTime = 0;
  activePointers.clear();
  for (const s of spheres) burst(s, s.hue, 10, 0.8);
  spheres = [];
  banner('¡NIVEL COMPLETADO!', level.hue, END_DURATION);
  sample('fanfare', 0.7);
}

function updateEnding(dt) {
  endTime += dt;
  audio.volume = settings.musicVolume * clamp(1 - endTime / 1.4, 0, 1);
  if (Math.random() < dt * 8 && endTime < 1.4) {
    burst({ x: width * (0.15 + Math.random() * 0.7), y: height * (0.2 + Math.random() * 0.5), r: 20 }, level.hue + (Math.random() - 0.5) * 120, 18, 1.2);
  }
  if (endTime >= END_DURATION) {
    audio.pause();
    audio.volume = settings.musicVolume;
    completeLevel();
  }
}

function completeLevel() {
  const timeMs = Math.round(elapsed * 1000);
  const previous = localRecords.getRecord(level.id);
  const isRecord = localRecords.saveRecord(level.id, timeMs);
  const accuracy = hits / Math.max(1, hits + misses);
  const stars = starsFor(accuracy);
  const bonus = streakBonus(progress.wins);
  progress.wins += 1;
  const perks = rewardMultiplier(progress.pet, progress.upgrades.magnet);
  const challenge = challengeRun && !level.custom && level.number === todaysChallenge() && progress.challengeDay !== today();
  challengeRun = false;
  const earned = Math.round((score + stars * 50 + maxCombo * 2) * mode.reward * bonus * perks * (challenge ? CHALLENGE_BONUS : 1));
  const grade = gradeFor(accuracy, misses);
  const stats = progress.stats;
  stats.clears = (stats.clears || 0) + 1;
  stats.bestCombo = Math.max(stats.bestCombo || 0, maxCombo);
  if (!misses) stats.fullCombos = (stats.fullCombos || 0) + 1;
  if (grade === 'S') stats.sGrades = (stats.sGrades || 0) + 1;
  if (challenge) {
    progress.challengeDay = today();
    stats.challenges = (stats.challenges || 0) + 1;
  }
  if (!level.custom) progress.bestGrade[level.id] = betterGrade(grade, progress.bestGrade[level.id] || 'D');
  $('results-grade').textContent = grade;
  $('results-grade').dataset.grade = grade;
  if (!level.custom) progress.bestStars[level.id] = Math.max(progress.bestStars[level.id] || 0, stars);
  const levelBefore = playerLevel(progress.total).level;
  bank(earned);
  $('results-earned').textContent = `+${fmt(earned)} pts${challenge ? ' · desafío ×2' : ''}${perks > 1 ? ` · bono ×${perks.toFixed(2)}` : ''}`;
  updateMenuCounts();
  $('results-streak').hidden = progress.wins < 2;
  $('results-streak').textContent = `Racha de ${progress.wins} victorias: puntos ×${bonus.toFixed(1)}`;
  $('results-levelup').hidden = true;
  showLevelUp(levelBefore);
  pendingChest = Math.round(earned * 0.5);
  chestPicker($('chests'), $('chest-label'), $('chest-near'), pendingChest, () => {
    pendingChest = 0;
    showLevelUp(levelBefore);
  });
  const last = level.custom || level.number === LEVELS.length;
  const starsEl = $('results-stars');
  $('results-level').textContent = levelName();
  $('results-title').textContent = level.custom ? 'Canción superada' : last ? '¡Completaste todos los niveles!' : 'Nivel completado';
  starsEl.innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">★</span>`).join('');
  starsEl.setAttribute('role', 'img');
  starsEl.setAttribute('aria-label', `${stars} de 3 estrellas`);
  $('results-record').hidden = !(isRecord && previous !== null);
  $('results-time').textContent = formatTime(timeMs);
  $('results-best').textContent = formatTime(previous === null ? timeMs : Math.min(previous, timeMs));
  $('results-perfect').textContent = `${perfects} · ${Math.round(accuracy * 100)}%`;
  $('results-combo').textContent = String(maxCombo);
  $('next-btn').hidden = last;
  $('retry-btn').toggleAttribute('data-autofocus', last);
  $('next-btn').toggleAttribute('data-autofocus', !last);
  if (!level.custom) selectedLevel = last ? level.number : level.number + 1;
  const panel = screens.results.querySelector('.panel');
  panel.classList.add('arming');
  setTimeout(() => panel.classList.remove('arming'), 900);
  show('results');
}

function bank(points) {
  progress.total += Math.max(0, Math.round(points));
  localRecords.saveProgress(progress);
  renderProfile();
}

function renderProfile() {
  const { level: playerLvl, current, needed } = playerLevel(progress.total);
  const pct = Math.round((current / needed) * 100);
  $('profile-level').textContent = `Nv ${playerLvl}`;
  $('profile-total').textContent = `${fmt(balance())} pts`;
  $('xp-fill').style.width = `${pct}%`;
  $('xp-bar').setAttribute('aria-valuenow', String(pct));
  $('xp-bar').setAttribute('aria-label', `Experiencia: ${current} de ${needed} para el nivel ${playerLvl + 1}`);
}

const CHEST_IMAGE = '<img class="chest-art" src="assets/ui/chest-closed.png" alt="">';
const chestTier = (multiplier) => (multiplier >= 3 ? 'jackpot' : multiplier >= 1 ? 'epic' : multiplier >= 0.5 ? 'rare' : 'common');

function showLevelUp(before) {
  const now = playerLevel(progress.total).level;
  if (now <= before) return;
  progress.freeAt = 0;
  progress.revives += now - before;
  localRecords.saveProgress(progress);
  $('results-levelup').hidden = false;
  $('results-levelup').textContent = `¡Nivel ${now}! Cofre gratis y una segunda oportunidad`;
}

function chestPicker(box, label, near, base, onPicked, onResolved) {
  const luck = progress.upgrades.luck;
  const prizes = [rollChest(Math.random, luck), rollChest(Math.random, luck), rollChest(Math.random, luck)];
  const item = bonusItem(Math.random, luck);
  if (!prizes.some((p) => p.multiplier >= 3) && Math.random() < 0.25) prizes[Math.floor(Math.random() * 3)] = { multiplier: 3, label: '¡JACKPOT!' };
  delete box.dataset.done;
  near.hidden = true;
  label.textContent = 'Elige un cofre';
  box.innerHTML = prizes.map((_, i) => `<button class="pick" type="button" data-i="${i}" aria-label="Abrir cofre ${i + 1}"><span class="pick-glow"></span>${CHEST_IMAGE}<span class="coins"></span><span class="prize"></span></button>`).join('');
  box.onclick = (event) => {
    const button = event.target.closest('.pick');
    if (!button || box.dataset.done) return;
    box.dataset.done = '1';
    const prize = prizes[Number(button.dataset.i)];
    const bonus = Math.max(25, Math.round(base * prize.multiplier));
    button.classList.add('chosen', 'shaking');
    box.classList.add('picking');
    label.textContent = 'Abriendo…';
    drumroll();
    setTimeout(() => {
      button.classList.remove('shaking');
      button.classList.add('open', chestTier(prize.multiplier));
      button.querySelector('.chest-art').src = 'assets/ui/chest-open.png';
      button.querySelector('.prize').textContent = `+${fmt(bonus)}`;
      spawnCoins(button.querySelector('.coins'), prize.multiplier >= 3 ? 46 : prize.multiplier >= 1 ? 30 : 16);
      chestSound(prize.multiplier);
      countUp(label, item ? `${prize.label} + Segunda oportunidad` : prize.label, bonus);
      if (item) progress.revives += 1;
      progress.stats.chests = (progress.stats.chests || 0) + 1;
      bank(bonus);
      if (prize.multiplier >= 3) {
        flash = 1;
        flashHue = 50;
      }
      onPicked?.();
      setTimeout(() => {
        box.querySelectorAll('.pick:not(.chosen)').forEach((other) => {
          const p = prizes[Number(other.dataset.i)];
          other.classList.add('revealed', chestTier(p.multiplier));
          other.querySelector('.prize').textContent = `+${fmt(Math.max(25, Math.round(base * p.multiplier)))}`;
        });
        const missed = prizes.find((p) => p.multiplier > prize.multiplier && p.multiplier >= 1);
        if (missed) {
          near.hidden = false;
          near.textContent = missed.multiplier >= 3 ? 'El jackpot estaba en el cofre de al lado. Gana otro nivel y vuelve a intentarlo.' : 'El cofre épico estaba al lado. Gana otro nivel y vuelve a intentarlo.';
          sample('error', 0.4);
        }
        onResolved?.();
      }, 1100);
    }, 1200);
  };
}

function stashChest() {
  if (!pendingChest) return;
  progress.chests.push(pendingChest);
  pendingChest = 0;
  localRecords.saveProgress(progress);
  updateGift();
}

function rewardCount() {
  return progress.chests.length + ((progress.freeAt || 0) <= Date.now() ? 1 : 0);
}

function openGiftChest() {
  const stored = progress.chests.length > 0;
  const free = !stored && (progress.freeAt || 0) <= Date.now();
  if (!stored && !free) return;
  const base = stored ? progress.chests[0] : 150 + 40 * playerLevel(progress.total).level;
  $('gift-title').textContent = stored
    ? `Cofre guardado${progress.chests.length > 1 ? ` (${progress.chests.length - 1} más)` : ''}`
    : 'Cofre gratis';
  $('gift-actions').hidden = true;
  chestPicker($('gift-chests'), $('gift-label'), $('gift-near'), base, () => {
    if (stored) progress.chests.shift();
    else progress.freeAt = Date.now() + FREE_CHEST_MS;
    localRecords.saveProgress(progress);
    updateGift();
  }, () => {
    const remaining = rewardCount();
    if (openAllGiftChests && remaining > 0) {
      openGiftChest();
      return;
    }
    openAllGiftChests = false;
    if (remaining > 0) {
      $('gift-actions').hidden = false;
      $('gift-next').hidden = false;
      $('gift-open-all').hidden = false;
      $('gift-open-all').textContent = `Abrir todos (${remaining})`;
      return;
    }
    $('gift-title').textContent = 'Recompensas abiertas';
    $('gift-label').textContent = 'Abriste todos los cofres disponibles.';
  });
}

function updateGift() {
  const left = (progress.freeAt || 0) - Date.now();
  const count = rewardCount();
  const wait = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  $('gift-btn').classList.toggle('ready', count > 0);
  $('gift-count').textContent = count > 0 ? String(count) : wait;
  $('gift-timer').textContent = left > 0 ? `Cofre gratis en ${wait}` : 'Cofre gratis disponible';
}

function renderPlayer() {
  $('profile-name').textContent = profile.name;
  $('profile-avatar').hidden = !profile.avatar;
  if (profile.avatar) $('profile-avatar').src = profile.avatar;
}

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const size = 128;
      const canvasEl = document.createElement('canvas');
      canvasEl.width = size;
      canvasEl.height = size;
      const side = Math.min(image.width, image.height);
      canvasEl.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(image.src);
      resolve(canvasEl.toDataURL('image/jpeg', 0.82));
    };
    image.onerror = reject;
    image.src = URL.createObjectURL(file);
  });
}

function spawnCoins(box, count) {
  box.replaceChildren();
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * TAU;
    const distance = 70 + Math.random() * 130;
    const coin = document.createElement('i');
    coin.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    coin.style.setProperty('--dy', `${Math.sin(angle) * distance - 50}px`);
    coin.style.setProperty('--delay', `${Math.random() * 0.2}s`);
    box.append(coin);
  }
}

function countUp(element, label, value) {
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / 900);
    element.textContent = `${label} +${fmt(Math.round(value * (1 - (1 - t) ** 3)))} pts`;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function fmt(value) {
  return value.toLocaleString('es-MX');
}

function balance() {
  return progress.total - progress.spent;
}

function spend(price) {
  if (balance() < price) return false;
  progress.spent += price;
  localRecords.saveProgress(progress);
  renderProfile();
  sample('coin', 0.6);
  return true;
}

const playerLvl = () => playerLevel(progress.total).level;
const canBuy = (item) => playerLvl() >= item.minPlayer && balance() >= item.price;
const priceText = (item) => (playerLvl() < item.minPlayer ? `Requiere nivel ${item.minPlayer}` : `${fmt(item.price)} pts`);

function buyLevel(l) {
  if (playerLvl() < l.minPlayer || !spend(l.price)) return;
  progress.owned.push(l.id);
  localRecords.saveProgress(progress);
  if (state === 'select') renderLevelList();
  if (!$('shop').hidden) renderShop();
}

function buyMode(index) {
  if (index !== 2 + progress.spawn || playerLvl() < MODES[index].minPlayer || !spend(MODES[index].price)) return;
  progress.spawn += 1;
  localRecords.saveProgress(progress);
  if (!$('shop').hidden) renderShop();
  if (!$('difficulty').hidden) renderModes();
}

function buySkin(id) {
  const skin = SKINS.find((item) => item.id === id);
  if (!skin) return;
  if (!progress.skins.includes(id)) {
    if (!canBuy(skin) || !spend(skin.price)) return;
    progress.skins.push(id);
  }
  progress.skin = id;
  localRecords.saveProgress(progress);
  applyTheme();
  renderShop();
}

function todaysChallenge() {
  const records = localRecords.getAllRecords();
  return challengeLevel(today(), LEVELS.filter((l) => isUnlocked(l.number, records, progress.owned)).map((l) => l.number));
}

function renderChallenge() {
  const l = LEVELS[todaysChallenge() - 1];
  const done = progress.challengeDay === today();
  $('challenge-name').textContent = `${l.number} · ${l.difficulty}`;
  $('challenge-meta').textContent = done ? 'Completado hoy. Vuelve mañana por otro desafío.' : `${genreName(l.genre)} · Meta ${fmt(l.goal)} · Gana el doble de puntos`;
  $('challenge-play').querySelector('span').textContent = done ? 'Repetir desafío' : 'Jugar desafío';
  const streak = Math.min(progress.streak || 0, 7);
  $('challenge-track').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((n) => `<li class="${n < streak ? 'done' : n === streak ? 'today' : ''}"><span>Día ${n}</span><span>+${fmt(dailyReward(n))} pts${n <= streak ? ' · Reclamado' : ''}</span></li>`).join('');
}

const TROPHY_ICON = '<svg class="lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';

function renderAchievements() {
  const list = achievementList(progress.stats, progress.claimed);
  $('achievements-count').textContent = `${list.filter((a) => a.done).length} / ${list.length}`;
  $('achievement-list').innerHTML = list.map((a) => `<div class="shop-item achievement${a.done ? ' done' : ''}">
      <span class="achievement-icon">${TROPHY_ICON}</span>
      <div><strong>${a.name}</strong><small>${a.description}</small><span class="bar" aria-hidden="true"><span style="width: ${Math.round((a.value / a.goal) * 100)}%"></span></span></div>
      <div class="achievement-reward"><span>+${fmt(a.reward)}</span>${a.done && !a.claimed ? `<button class="btn gold" type="button" data-claim="${a.id}">Reclamar</button>` : `<small>${a.claimed ? 'Reclamado' : `${a.value} / ${a.goal}`}</small>`}</div>
    </div>`).join('');
}

function claimAchievement(id) {
  const a = achievementList(progress.stats, progress.claimed).find((item) => item.id === id);
  if (!a || !a.done || a.claimed) return;
  progress.claimed.push(id);
  bank(a.reward);
  sample('coin', 0.6);
  toast(`Logro: ${a.name} · +${fmt(a.reward)} pts`);
  renderAchievements();
  updateMenuCounts();
}

function updateMenuCounts() {
  const list = achievementList(progress.stats, progress.claimed);
  const ready = list.filter((a) => a.done && !a.claimed).length;
  $('achievements-text').textContent = ready ? `${ready} por reclamar` : `${list.filter((a) => a.done).length}/${list.length}`;
  $('achievements-btn').classList.toggle('ready', ready > 0);
  $('challenge-text').textContent = progress.challengeDay === today() ? 'Hecho' : `×${CHALLENGE_BONUS} pts`;
}

function buyPet(id) {
  const pet = PETS.find((item) => item.id === id);
  if (!pet) return;
  if (!progress.pets.includes(id)) {
    if (!canBuy(pet) || !spend(pet.price)) return;
    progress.pets.push(id);
    toast(`¡${pet.name} se une a ti!`);
  }
  progress.pet = id;
  localRecords.saveProgress(progress);
  renderPets();
  renderShop();
}

function upgradeOffer(u) {
  const owned = progress.upgrades[u.id];
  return owned >= u.prices.length ? null : { price: u.prices[owned], minPlayer: u.minPlayer[owned] };
}

function buyUpgrade(id) {
  const u = UPGRADES.find((item) => item.id === id);
  const offer = u && upgradeOffer(u);
  if (!offer || !canBuy(offer) || !spend(offer.price)) return;
  progress.upgrades[id] += 1;
  localRecords.saveProgress(progress);
  toast(`${u.name} mejorado · ${u.effect(progress.upgrades[id])}`);
  renderShop();
}

function buyRevive() {
  if (!spend(REVIVE_PRICE)) return;
  progress.revives += 1;
  localRecords.saveProgress(progress);
  toast(`Segunda oportunidad ×${progress.revives}`);
  renderShop();
}

function renderPets() {
  document.querySelectorAll('svg.mascot:not(.shop-pet)').forEach((svg, index) => {
    svg.innerHTML = petSvg(progress.pet, svg.dataset.mood, `m${index}`);
    svg.dataset.pet = progress.pet;
  });
}

function renderShop() {
  $('shop-pets').innerHTML = PETS.map((pet) => {
    const owned = progress.pets.includes(pet.id);
    const active = progress.pet === pet.id;
    return `<div class="shop-item pet-item">
      <svg class="mascot shop-pet" data-mood="idle" viewBox="0 0 120 120" aria-hidden="true">${petSvg(pet.id, 'idle', 'shop')}</svg>
      <div><strong>${pet.name}</strong><small>${active ? 'Te acompaña' : pet.description}</small></div>
      <button class="btn primary" type="button" data-buy-pet="${pet.id}" ${active || (!owned && !canBuy(pet)) ? 'disabled' : ''}>${active ? 'Activa' : owned ? 'Elegir' : priceText(pet)}</button>
    </div>`;
  }).join('');
  $('shop-boosts').innerHTML = UPGRADES.map((u) => {
    const owned = progress.upgrades[u.id];
    const offer = upgradeOffer(u);
    const pips = u.prices.map((_, i) => `<i class="${i < owned ? 'on' : ''}"></i>`).join('');
    return `<div class="shop-item boost-item">
      <div><strong>${u.name} <span class="pips" aria-label="Nivel ${owned} de ${u.prices.length}">${pips}</span></strong><small>${owned ? u.effect(owned) : u.description}</small></div>
      <button class="btn primary" type="button" data-buy-upgrade="${u.id}" ${!offer || !canBuy(offer) ? 'disabled' : ''}>${offer ? priceText(offer) : 'Máximo'}</button>
    </div>`;
  }).join('') + `<div class="shop-item boost-item">
      <div><strong>Segunda oportunidad <span class="count">×${progress.revives}</span></strong><small>Si se agota tu energía, vuelves con la mitad. Una por nivel.</small></div>
      <button class="btn primary" type="button" data-buy-revive ${balance() >= REVIVE_PRICE ? '' : 'disabled'}>${fmt(REVIVE_PRICE)} pts</button>
    </div>`;
  $('shop-skins').innerHTML = SKINS.map((skin) => {
    const owned = progress.skins.includes(skin.id);
    const active = progress.skin === skin.id;
    return `<div class="shop-item skin-item" data-preview="${skin.id}">
      <div><strong>${skin.name}</strong><small>${active ? 'En uso' : owned ? 'Tuyo' : skin.description || 'Paleta de colores para la partida'}</small></div>
      <button class="btn primary" type="button" data-buy-skin="${skin.id}" ${active || (!owned && !canBuy(skin)) ? 'disabled' : ''}>${active ? 'En uso' : owned ? 'Usar' : priceText(skin)}</button>
    </div>`;
  }).join('');
  $('shop-balance').textContent = `${fmt(balance())} pts disponibles`;
  $('shop-upgrades').innerHTML = MODES.map((m, i) => {
    if (i < 2) return '';
    const owned = i < 2 + progress.spawn;
    const next = i === 2 + progress.spawn;
    return `<div class="shop-item">
      <div><strong>${m.name}</strong><small>Puntos ×${m.reward}, más círculos y menos tiempo para tocarlos</small></div>
      <button class="btn primary" type="button" data-buy-mode="${i}" ${owned || !next || !canBuy(m) ? 'disabled' : ''}>${owned ? 'Comprada' : next ? priceText(m) : 'Compra la anterior'}</button>
    </div>`;
  }).join('');
  const records = localRecords.getAllRecords();
  const locked = LEVELS.filter((l) => !isUnlocked(l.number, records, progress.owned));
  $('shop-songs').innerHTML = locked.length
    ? locked.map((l) => `<div class="shop-item song-item" style="--hue: ${l.hue}">
      <button class="listen-btn" type="button" data-listen="${l.number}" aria-pressed="${shopListening === l.number}" aria-label="Escuchar ${l.difficulty}">${shopListening === l.number ? STOP_ICON : PLAY_ICON}</button>
      <div><strong>${l.number}. ${l.difficulty}</strong><small>${playerLvl() < l.minPlayer ? `Sube a nivel ${l.minPlayer} para comprarla` : 'Juégala sin superar el nivel anterior'}</small></div>
      <button class="btn primary" type="button" data-buy-level="${l.number}" ${canBuy(l) ? '' : 'disabled'}>${priceText(l)}</button>
    </div>`).join('')
    : '<p class="hint">Ya tienes todas las canciones.</p>';
}

function listenInShop(number) {
  unlockAudio();
  clearTimeout(previewTimer);
  if (shopListening === number) {
    shopListening = null;
    previewSong();
  } else {
    shopListening = number;
    loadSong(songPath(LEVELS[number - 1]));
    audio.loop = true;
    audio.volume = settings.musicVolume;
    playAudio();
  }
  renderShop();
}

function toggleShop(open) {
  if (open) {
    renderShop();
    openSheet('shop');
  } else closeSheets();
}

const SHEETS = ['shop', 'howto', 'difficulty', 'gift', 'daily', 'settings-sheet', 'achievements', 'challenge'];

function openSheet(id) {
  for (const other of SHEETS) if (other !== id) conceal($(other));
  reveal($(id));
  reveal($('scrim'));
  $(id).querySelector('.sheet-close, button')?.focus({ preventScroll: true });
}

function closeSheets() {
  openAllGiftChests = false;
  if (shopListening) {
    shopListening = null;
    previewSong();
  }
  for (const id of SHEETS) if (id !== 'daily') conceal($(id));
  if ($('daily').hidden) conceal($('scrim'));
  if (dailyAfterHowto) {
    dailyAfterHowto = false;
    checkDaily();
  }
}

function openDifficulty(custom = null) {
  pendingCustom = custom;
  if (custom) challengeRun = false;
  const l = custom || LEVELS[selectedLevel - 1];
  $('difficulty-title').textContent = l.difficulty;
  $('difficulty-meta').textContent = custom
    ? `${custom.bts ? 'Tema BTS. ' : ''}Tu canción. La meta se calcula al analizarla.`
    : `Nivel ${l.number}. Meta de ${fmt(l.goal)} puntos.`;
  if (!custom) analyzeSong(songPath(l));
  renderModes();
  openSheet('difficulty');
}

function renderModes() {
  document.querySelectorAll('[data-style]').forEach((button) => button.setAttribute('aria-checked', String((progress.style || 'circles') === button.dataset.style)));
  $('mode-list').innerHTML = MODES.map((m, i) => {
    const owned = i < 2 + progress.spawn;
    return `<button class="mode${owned ? '' : ' locked'}${i === progress.mode ? ' last' : ''}" type="button" data-mode="${i}">
      <span class="mode-bars" aria-hidden="true">${'<i></i>'.repeat(i + 1)}</span>
      <span class="mode-name">${m.name}</span>
      <span class="mode-meta">${owned ? `×${m.reward}` : playerLvl() < m.minPlayer ? `Nv ${m.minPlayer}` : `${fmt(m.price)} pts`}</span>
    </button>`;
  }).join('');
  $('mode-play').textContent = `Jugar en ${MODES[Math.min(progress.mode, 1 + progress.spawn)].name}`;
}

function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function checkDaily() {
  const day = today();
  if (progress.lastDaily === day) return;
  const streak = progress.lastDaily ? nextStreak(progress.lastDaily, day, progress.streak) : 1;
  $('daily-title').textContent = `Día ${streak} de racha`;
  $('daily-amount').textContent = `+${dailyReward(streak)} pts`;
  $('daily-track').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((n) => `<li class="${n < Math.min(streak, 7) ? 'done' : n === Math.min(streak, 7) ? 'today' : ''}">${n}<small>+${dailyReward(n)}</small></li>`).join('');
  openSheet('daily');
  $('daily-claim').onclick = () => {
    progress.streak = streak;
    progress.lastDaily = day;
    progress.stats.streak = Math.max(progress.stats.streak || 0, streak);
    bank(dailyReward(streak));
    conceal($('daily'));
    conceal($('scrim'));
    updateMenuCounts();
    sample('coin', 0.6);
    sample('combo', 0.5, 0.15);
    $('play-btn').focus();
  };
  $('daily-claim').focus();
}

function updateHud() {
  const pct = Math.min(100, Math.round((score / level.goal) * 100));
  const multiplier = multiplierFor(combo);
  const vertical = isHudLandscape();
  $('hud-level').textContent = level.custom ? 'Tuya' : `${level.number} / ${LEVELS.length}`;
  $('health-fill').style.width = vertical ? '100%' : `${Math.round(health * 100)}%`;
  $('health-fill').style.height = vertical ? `${Math.round(health * 100)}%` : '100%';
  $('health-bar').setAttribute('aria-valuenow', String(Math.round(health * 100)));
  $('health-bar').classList.toggle('low', health < 0.35);
  $('hud-score').textContent = String(score);
  $('hud-goal').textContent = String(level.goal);
  $('hud-fill').style.width = vertical ? '100%' : `${pct}%`;
  $('hud-fill').style.height = vertical ? `${pct}%` : '100%';
  $('hud-bar').setAttribute('aria-valuenow', String(pct));
  $('hud-combo').textContent = multiplier > 1 ? `${combo} ×${multiplier}` : String(combo);
  $('hud-combo').classList.toggle('hot', combo >= 5);
  $('hud').classList.toggle('fever', multiplier > 1);
  $('hud-time').textContent = formatTime(elapsed * 1000);
}

function genreName(genre) {
  return { piano: 'Piano', rock: 'Rock', arcade: 'Arcade' }[genre] ?? genre;
}

function renderLevelList() {
  const records = localRecords.getAllRecords();
  if (!isUnlocked(selectedLevel, records, progress.owned)) selectedLevel = 1;
  const list = $('level-list');
  list.replaceChildren();
  for (const l of LEVELS) {
    if (genreFilter !== 'all' && l.genre !== genreFilter) continue;
    const best = records[l.id];
    const unlocked = isUnlocked(l.number, records, progress.owned);
    const grade = progress.bestGrade[l.id] || '';
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `level-row${unlocked ? '' : ' locked'}`;
    row.dataset.level = String(l.number);
    row.setAttribute('role', 'option');
    row.style.setProperty('--hue', String(l.hue));
    row.setAttribute('aria-label', unlocked
      ? `Nivel ${l.number}, ${l.difficulty}, meta ${l.goal} puntos${best ? `, mejor tiempo ${formatTime(best)}` : ''}${grade ? `, calificación ${grade}` : ''}`
      : `Nivel ${l.number}, ${l.difficulty}, bloqueado`);
    row.innerHTML = `<span class="row-num" aria-hidden="true">${String(l.number).padStart(2, '0')}</span>
      <span class="row-main" aria-hidden="true"><span class="row-name">${l.difficulty}</span><span class="row-meta">${genreName(l.genre)} · Meta ${fmt(l.goal)}${best ? ` · Mejor ${formatTime(best)}` : ''}</span></span>
      ${unlocked ? `<span class="row-grade" data-grade="${grade}" aria-hidden="true">${grade || '-'}</span>` : `<span class="row-lock" aria-hidden="true">${LOCK_ICON}${playerLvl() < l.minPlayer ? `Nv ${l.minPlayer}` : `${fmt(l.price)}`}</span>`}`;
    row.addEventListener('click', () => {
      if (l.number === selectedLevel) $('start-btn').click();
      else selectLevel(l.number);
    });
    list.append(row);
  }
  const cleared = LEVELS.filter((l) => records[l.id]).length;
  $('select-progress').textContent = `${cleared} / ${LEVELS.length}`;
  document.querySelectorAll('[data-genre]').forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.genre === genreFilter)));
  updateSelection(true);
}

function updateSelection(scroll) {
  const records = localRecords.getAllRecords();
  for (const row of $('level-list').children) {
    const current = Number(row.dataset.level) === selectedLevel;
    row.setAttribute('aria-selected', String(current));
    row.tabIndex = current ? 0 : -1;
    if (current && scroll) row.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }
  const current = LEVELS[selectedLevel - 1];
  const unlocked = isUnlocked(selectedLevel, records, progress.owned);
  const start = $('start-btn');
  start.disabled = !unlocked && !canBuy(current);
  start.textContent = unlocked ? `Jugar nivel ${selectedLevel}` : playerLvl() < current.minPlayer ? `Requiere nivel ${current.minPlayer}` : `Comprar · ${fmt(current.price)} pts`;
  start.setAttribute('aria-label', unlocked ? `Jugar nivel ${selectedLevel}, ${current.difficulty}` : `Comprar nivel ${selectedLevel} por ${current.price} puntos`);
}

function visibleLevels() {
  return LEVELS.filter((l) => genreFilter === 'all' || l.genre === genreFilter).map((l) => l.number);
}

function selectLevel(number) {
  const numbers = visibleLevels();
  const next = numbers.includes(number) ? number : numbers[clamp(numbers.indexOf(selectedLevel) + Math.sign(number - selectedLevel), 0, numbers.length - 1)];
  if (!next || next === selectedLevel) return;
  selectedLevel = next;
  updateSelection(true);
  previewSong();
}

function stepLevel(direction) {
  const numbers = visibleLevels();
  const index = numbers.indexOf(selectedLevel);
  const next = numbers[clamp((index === -1 ? 0 : index + direction), 0, numbers.length - 1)];
  if (next) selectLevel(next);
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
  const orb = document.querySelector('.title-screen .mascot-stage').getBoundingClientRect();
  if (!orb.width) return;
  const cx = orb.left + orb.width / 2;
  const cy = orb.top + orb.height / 2;
  const inner = orb.width / 2 + 8;
  const reach = Math.min(orb.width * 0.4, 60);
  const values = barLevels();
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, (TAU * inner) / BARS * 0.45);
  for (let i = 0; i < BARS; i++) {
    const angle = (i / BARS) * TAU - Math.PI / 2;
    const length = 6 + values[i] * reach;
    const hue = 185 + (i / BARS) * 110;
    ctx.strokeStyle = `hsla(${hue}, ${palette.sat}%, ${palette.lum}%, ${0.35 + values[i] * 0.6})`;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * (inner + length), cy + Math.sin(angle) * (inner + length));
    ctx.stroke();
  }
  if (!reducedMotion.matches) {
    for (const k of [0, 0.5]) {
      const phase = ((elapsed * 0.35 + k) % 1);
      ctx.lineWidth = 2;
      ctx.strokeStyle = `hsla(200, ${palette.sat}%, ${palette.lum}%, ${(1 - phase) * 0.25})`;
      ctx.beginPath();
      ctx.arc(cx, cy, inner + reach + phase * Math.max(width, height) * 0.35, 0, TAU);
      ctx.stroke();
    }
  }
}


function drawAmbient(s) {
  const fade = Math.max(0, Math.min(1, s.age / 1.5, (s.life - s.age) / 1.5));
  ctx.save();
  ctx.globalAlpha = fade * 0.32;
  ctx.translate(s.x, s.y);
  ctx.rotate(s.age * s.spin);
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = `hsl(${s.hue}, ${palette.sat}%, ${palette.lum}%)`;
  ctx.beginPath();
  const r = s.r;
  if (s.shape === 'ring') ctx.arc(0, 0, r, 0, TAU);
  else if (s.shape === 'triangle') {
    for (let i = 0; i < 3; i++) ctx.lineTo(Math.cos((i / 3) * TAU - Math.PI / 2) * r, Math.sin((i / 3) * TAU - Math.PI / 2) * r);
    ctx.closePath();
  } else if (s.shape === 'plus') {
    ctx.moveTo(-r * 0.6, 0);
    ctx.lineTo(r * 0.6, 0);
    ctx.moveTo(0, -r * 0.6);
    ctx.lineTo(0, r * 0.6);
  } else if (s.shape === 'square') ctx.rect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  else for (let i = 0; i <= 16; i++) ctx.lineTo(-r + (i / 16) * r * 2, Math.sin(i * 0.8 + s.age * 2) * r * 0.25);
  ctx.stroke();
  ctx.restore();
}

function drawNote(s, now) {
  if (playStyle === 'lanes' && s.hold) {
    const tail = s.heldBy === undefined
      ? Math.max(HUD_SPACE, laneY(s.holdEnd, now))
      : laneHoldTailY(s.y, s.holdEnd - now, hitY() - HUD_SPACE, fallTime(), HUD_SPACE);
    ctx.fillStyle = `hsla(${s.hue}, 90%, ${palette.lum}%, 0.35)`;
    ctx.fillRect(s.x - s.r * 0.35, tail, s.r * 0.7, Math.max(0, s.y - tail));
  }
  const remaining = clamp(1 - (now - s.time) / noteLife, 0, 1);
  const appear = clamp((now - s.born) / 0.12, 0, 1);
  const late = 1 - remaining;
  const hue = s.hue;
  const r = s.r * (0.7 + 0.3 * appear) * (1 + beatPulse * 0.06);
  ctx.globalAlpha = appear * (s.heldBy === undefined ? 1 - late * 0.6 : 1);
  const neon = `hsl(${hue}, 100%, 55%)`;
  ctx.save();
  ctx.shadowColor = neon;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, TAU);
  ctx.fillStyle = `hsla(${hue}, 100%, 55%, 0.5)`;
  ctx.shadowBlur = 24;
  ctx.fill();
  ctx.shadowBlur = 8;
  ctx.lineWidth = 1;
  ctx.strokeStyle = neon;
  ctx.stroke();
  ctx.restore();
  if (playStyle === 'circles' && s.heldBy === undefined && !s.bomb) {
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `hsl(${120 * remaining}, 95%, ${palette.lum + 10}%)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * remaining);
    ctx.stroke();
  }
  ctx.fillStyle = palette.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (s.bomb) {
    const k = r * 0.38;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = palette.text;
    ctx.beginPath();
    ctx.moveTo(s.x - k, s.y - k);
    ctx.lineTo(s.x + k, s.y + k);
    ctx.moveTo(s.x + k, s.y - k);
    ctx.lineTo(s.x - k, s.y + k);
    ctx.stroke();
    noteLabel(s, r);
  } else if (s.hold) {
    ctx.lineWidth = 7;
    ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum + 20}%, 0.25)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 12, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum + 22}%, 1)`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 12, -Math.PI / 2, -Math.PI / 2 + TAU * s.progress);
    ctx.stroke();
    ctx.font = '900 11px Orbitron, "Segoe UI", system-ui, sans-serif';
    ctx.fillText(s.heldBy === undefined ? 'MANTÉN' : `${Math.round(s.progress * 100)}%`, s.x, s.y);
  }
  ctx.globalAlpha = 1;
}

function drawEffects(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    ring.life -= dt;
    if (ring.life <= 0) {
      rings.splice(i, 1);
      continue;
    }
    const t = 1 - ring.life / ring.max;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 4 * (1 - t) + 1;
    ctx.strokeStyle = `hsl(${ring.hue}, 100%, ${palette.lum + 15}%)`;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r * (1 + t * 1.4), 0, TAU);
    ctx.stroke();
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.93;
    p.vy = p.vy * 0.93 + 220 * dt;
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = `hsl(${p.hue}, 100%, ${palette.lum + 12}%)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, TAU);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.life -= dt;
    if (p.life <= 0) {
      popups.splice(i, 1);
      continue;
    }
    const t = 1 - p.life / p.max;
    p.y -= 50 * dt;
    ctx.globalAlpha = Math.min(0.7, (p.life / p.max) * 1.6);
    ctx.font = `900 ${Math.round(p.size * (t < 0.15 ? 0.6 + t * 2.7 : 1))}px Orbitron, "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = p.hue === 0 ? (palette.light ? '#5f5b78' : '#9b97b8') : `hsl(${p.hue}, 100%, ${palette.lum + 8}%)`;
    ctx.fillText(p.text, p.x, p.y);
  }
  for (let i = banners.length - 1; i >= 0; i--) {
    const b = banners[i];
    b.life -= dt;
    if (b.life <= 0) {
      banners.splice(i, 1);
      continue;
    }
    const t = 1 - b.life / b.max;
    const scale = t < 0.2 ? 0.5 + (t / 0.2) * 0.6 : 1.1 - Math.min(0.1, (t - 0.2) * 0.5);
    ctx.globalAlpha = Math.min(0.5, (b.life / b.max) * 2);
    ctx.font = `900 italic ${Math.round(Math.min(width * 0.07, 46) * scale)}px Orbitron, "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = b.hue === 0 ? (palette.light ? '#5f5b78' : '#9b97b8') : `hsl(${b.hue}, 100%, ${palette.lum + 10}%)`;
    ctx.shadowColor = `hsla(${b.hue}, 100%, 60%, 0.8)`;
    ctx.shadowBlur = 24;
    ctx.fillText(b.text, width / 2, height * 0.42 + i * 4);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

function render(dt) {
  ctx.save();
  const in3d = use3d();
  if (in3d) ctx.clearRect(-30, -30, width + 60, height + 60);
  else {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }
  room3d.update(in3d, in3d ? spheres.filter((n) => !n.ambient) : [], state === 'playing' ? dt : 0, width, height, level ? level.hue : 200, {
    beatPulse,
    combo,
    shake,
    perfectPulse,
    reducedMotion: reducedMotion.matches,
  });
  perfectPulse = Math.max(0, perfectPulse - dt * 3);
  const fever = (state === 'playing' || state === 'ending') && multiplierFor(combo) > 1;
  const hue = safeHue(state === 'select' || !inMenu() ? (fever ? (elapsed * 60) % 360 : (inMenu() ? LEVELS[selectedLevel - 1].hue : level.hue)) : 262);
  const cx = width / 2;
  const cy = height * 0.55;
  const reach = Math.max(width, height) * 0.75;
  const backdrop = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
  backdrop.addColorStop(0, `hsla(${hue}, 90%, ${palette.light ? 75 : 30}%, ${palette.light ? 0.2 + beatPulse * (fever ? 0.3 : 0.16) : 0.06 + beatPulse * (fever ? 0.14 : 0.07)})`);
  backdrop.addColorStop(1, `hsla(${hue}, 90%, ${palette.light ? 75 : 35}%, 0)`);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);
  drawScreenOverlays(hue, fever);
  if ((state === 'playing' || state === 'ending') && beatPulse > 0 && !reducedMotion.matches) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = `hsla(${hue}, 100%, ${palette.lum}%, ${beatPulse * 0.2})`;
    ctx.beginPath();
    ctx.arc(cx, cy, reach * (1 - beatPulse) * 0.9, 0, TAU);
    ctx.stroke();
  }
  drawUniverseTransition(dt);
  const now = state === 'title' || state === 'select' ? 0 : songTime();
  updateView();
  ctx.save();
  ctx.transform(view.a, view.b, view.c, view.d, view.e, view.f);
  drawUniverse(dt);
  if (playStyle === 'lanes' && !inMenu() && ['playing', 'countdown', 'pause', 'ending', 'failing'].includes(state)) drawLanes();
  for (const s of spheres) {
    if (s.ambient) drawAmbient(s);
  }
  for (let i = spheres.length - 1; i >= 0; i--) {
    if (!spheres[i].ambient) paintNote(spheres[i], now);
  }
  if (state === 'title') drawVisualizer();
  drawPets();
  drawEffects(dt);
  ctx.restore();
  if (flash > 0) {
    flash = Math.max(0, flash - dt * 4);
    ctx.fillStyle = `hsla(${safeHue(flashHue)}, 100%, 55%, ${flash * 0.16})`;
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }
  const darkness = state === 'ending' ? clamp((endTime - 1) / (END_DURATION - 1), 0, 1) : state === 'results' || state === 'failed' ? 1 : state === 'failing' ? clamp(endTime / 1.6, 0, 1) : 0;
  if (darkness > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${darkness * 0.88})`;
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }
  ctx.restore();
}

function frame(timestamp) {
  const dt = Math.min((timestamp - lastFrame) / 1000, 0.05);
  lastFrame = timestamp;
  if (state === 'playing') update(dt);
  else if (state === 'ending') updateEnding(dt);
  else if (state === 'failing') updateFailing(dt);
  else if (inMenu()) ambient(dt);
  if (state === 'playing' || state === 'ending' || inMenu()) beatPulse = Math.max(0, beatPulse - dt * 4);
  const covered = inMenu() && SHEETS.some((id) => !$(id).hidden && $(id).classList.contains('page'));
  if (state === 'title' && !covered) screens.title.style.setProperty('--pulse', reducedMotion.matches ? '0' : beatPulse.toFixed(2));
  if (!covered) render(dt);
  if (shake > 0) shake = Math.max(0, shake - dt);
  if (cameraPunch > 0) cameraPunch = Math.max(0, cameraPunch - dt * 2.4);
  requestAnimationFrame(frame);
}

function toggleFullscreen() {
  const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  request?.catch(() => {});
}

function updateFullscreenButtons() {
  const label = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
  document.querySelectorAll('[data-fullscreen-toggle]').forEach((button) => button.setAttribute('aria-label', label));
  document.querySelectorAll('[data-fullscreen-label]').forEach((element) => {
    element.textContent = label;
  });
}

function toggleHowto(open) {
  if (open) openSheet('howto');
  else closeSheets();
}

canvas.addEventListener('pointerdown', hit);
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
document.addEventListener('pointerdown', unlockAudio);
$('play-btn').addEventListener('click', () => {
  unlockAudio();
  openSelect();
});
document.querySelectorAll('[data-open-howto]').forEach((button) => {
  button.addEventListener('click', () => toggleHowto(true));
});
$('howto-close').addEventListener('click', () => toggleHowto(false));
document.querySelectorAll('[data-open-settings]').forEach((button) => {
  button.addEventListener('click', () => openSheet('settings-sheet'));
});
document.querySelectorAll('[data-fullscreen-toggle]').forEach((button) => {
  button.hidden = !document.fullscreenEnabled;
  button.addEventListener('click', toggleFullscreen);
});
$('back-btn').addEventListener('click', openTitle);
document.querySelectorAll('[data-genre]').forEach((chip) => chip.addEventListener('click', () => {
  genreFilter = chip.dataset.genre;
  const numbers = visibleLevels();
  if (!numbers.includes(selectedLevel)) selectedLevel = numbers.find((n) => isUnlocked(n, localRecords.getAllRecords(), progress.owned)) ?? numbers[0];
  renderLevelList();
}));
document.querySelectorAll('[data-open-shop]').forEach((button) => button.addEventListener('click', () => toggleShop(true)));
$('challenge-btn').addEventListener('click', () => {
  renderChallenge();
  openSheet('challenge');
});
$('start-btn').addEventListener('pointerdown', () => { challengeRun = false; });
$('challenge-play').addEventListener('click', () => {
  selectedLevel = todaysChallenge();
  challengeRun = true;
  openDifficulty();
});
$('achievements-btn').addEventListener('click', () => {
  renderAchievements();
  openSheet('achievements');
});
$('achievement-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-claim]');
  if (button) claimAchievement(button.dataset.claim);
});
$('start-btn').addEventListener('click', () => {
  if (isUnlocked(selectedLevel, localRecords.getAllRecords(), progress.owned)) openDifficulty();
  else buyLevel(LEVELS[selectedLevel - 1]);
});
$('shop-btn').addEventListener('click', () => toggleShop($('shop').hidden));
$('shop-close').addEventListener('click', () => toggleShop(false));
$('shop-songs').addEventListener('click', (event) => {
  const button = event.target.closest('[data-listen]');
  if (button) listenInShop(Number(button.dataset.listen));
});
$('shop').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.buyMode) buyMode(Number(button.dataset.buyMode));
  else if (button.dataset.buySkin) buySkin(button.dataset.buySkin);
  else if (button.dataset.buyLevel) buyLevel(LEVELS[Number(button.dataset.buyLevel) - 1]);
  else if (button.dataset.buyPet) buyPet(button.dataset.buyPet);
  else if (button.dataset.buyUpgrade) buyUpgrade(button.dataset.buyUpgrade);
  else if ('buyRevive' in button.dataset) buyRevive();
});
$('pause-btn').addEventListener('click', pause);
$('resume-btn').addEventListener('click', resume);
$('restart-btn').addEventListener('click', restartLevel);
$('retry-btn').addEventListener('click', restartLevel);
$('failed-retry').addEventListener('click', restartLevel);
$('next-btn').addEventListener('click', () => startLevel(level.number + 1, modeIndex));
$('scrim').addEventListener('click', closeSheets);
document.querySelectorAll('.sheet-close').forEach((button) => button.addEventListener('click', closeSheets));
$('mode-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-mode]');
  if (!button) return;
  const index = Number(button.dataset.mode);
  if (index >= 2 + progress.spawn) {
    buyMode(index);
    return;
  }
  progress.mode = index;
  localRecords.saveProgress(progress);
  renderModes();
});
$('mode-play').addEventListener('click', () => {
  const index = Math.min(progress.mode, 1 + progress.spawn);
  closeSheets();
  startLevel(selectedLevel, index, pendingCustom);
});
document.querySelectorAll('[data-style]').forEach((button) => button.addEventListener('click', () => {
  progress.style = button.dataset.style;
  localRecords.saveProgress(progress);
  renderModes();
}));
document.querySelectorAll('[data-shuffle]').forEach((button) => button.addEventListener('click', () => {
  unlockAudio();
  openDifficulty(shuffleLevel(button.dataset.shuffle));
}));
$('own-song').addEventListener('change', () => {
  const file = $('own-song').files[0];
  if (!file) return;
  if (customLevel) URL.revokeObjectURL(customLevel.src);
  const src = URL.createObjectURL(file);
  const bts = /(^|[^a-z])bts([^a-z]|$)/i.test(file.name);
  customLevel = { number: 0, id: 'custom', custom: true, bts, file, src, song: src, goal: 400, difficulty: file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').slice(0, 40), hue: bts ? 275 : 200, tier: 3, price: 0, tempo: null, life: 1.33, holdEvery: 7, bombEvery: 12 };
  $('own-song').value = '';
  unlockAudio();
  openDifficulty(customLevel);
});
$('gift-next').addEventListener('click', () => {
  openAllGiftChests = false;
  openGiftChest();
});
$('gift-open-all').addEventListener('click', () => {
  openAllGiftChests = true;
  openGiftChest();
});
$('gift-btn').addEventListener('click', () => {
  if (!rewardCount()) {
    sample('error', 0.35);
    return;
  }
  openAllGiftChests = false;
  openSheet('gift');
  openGiftChest();
});
$('profile-open').addEventListener('click', () => {
  $('name-input').value = profile.name;
  $('profile-preview').src = profile.avatar || 'icons/icon-192.png';
  openSheet('settings-sheet');
});
$('avatar-input').addEventListener('change', async () => {
  const file = $('avatar-input').files[0];
  $('avatar-input').value = '';
  if (!file) return;
  try {
    $('profile-preview').src = await shrinkImage(file);
  } catch {
    sample('error', 0.45);
  }
});
$('profile-save').addEventListener('click', () => {
  const preview = $('profile-preview').src;
  profile = { ...profile, name: $('name-input').value.trim().slice(0, 20) || 'Jugador', avatar: preview.startsWith('data:image/') ? preview : profile.avatar };
  localRecords.saveProfile(profile);
  renderPlayer();
  closeSheets();
});
setInterval(updateGift, 1000);
document.querySelectorAll('[data-go-menu]').forEach((button) => button.addEventListener('click', () => {
  if (state === 'pause' && score > 0) bank(Math.round(score / 2));
  openSelect();
}));
const musicVolumeInput = $('music-volume');
const sfxVolumeInput = $('sfx-volume');
const updateVolumeLabels = () => {
  $('music-volume-value').textContent = `${Math.round(settings.musicVolume * 100)}%`;
  $('sfx-volume-value').textContent = `${Math.round(settings.sfxVolume * 100)}%`;
};
musicVolumeInput.value = String(settings.musicVolume);
sfxVolumeInput.value = String(settings.sfxVolume);
updateVolumeLabels();
musicVolumeInput.addEventListener('input', () => {
  settings.musicVolume = Number(musicVolumeInput.value);
  audio.volume = settings.musicVolume;
  updateVolumeLabels();
});
musicVolumeInput.addEventListener('change', saveSettings);
sfxVolumeInput.addEventListener('change', saveSettings);
document.querySelectorAll('[data-setting]').forEach((input) => {
  const key = input.dataset.setting;
  const output = input.closest('label').querySelector('output');
  const label = () => {
    if (output) output.textContent = input.dataset.format === 'x' ? `×${settings[key].toFixed(1)}` : `${settings[key] > 0 ? '+' : ''}${settings[key]} ms`;
  };
  if (input.type === 'checkbox') input.checked = settings[key];
  else input.value = String(settings[key]);
  label();
  input.addEventListener('input', () => {
    settings[key] = input.type === 'checkbox' ? input.checked : Number(input.value);
    label();
    if (key === 'lowFx') applyTheme();
  });
  input.addEventListener('change', saveSettings);
});
sfxVolumeInput.addEventListener('input', () => {
  settings.sfxVolume = Number(sfxVolumeInput.value);
  if (sfxMasterGain && sfxContext) sfxMasterGain.gain.setTargetAtTime(settings.sfxVolume, sfxContext.currentTime, 0.015);
  updateVolumeLabels();
});
document.querySelectorAll('[data-theme-option]').forEach((input) => input.addEventListener('change', () => {
  settings.theme = input.value;
  saveSettings();
  applyTheme();
}));
document.addEventListener('fullscreenchange', updateFullscreenButtons);
updateFullscreenButtons();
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
  if (SHEETS.some((id) => id !== 'daily' && !$(id).hidden)) {
    if (key === 'Escape') closeSheets();
    return;
  }
  if (state === 'select') {
    if (key === 'ArrowLeft' || key === 'ArrowUp') {
      event.preventDefault();
      stepLevel(-1);
    } else if (key === 'ArrowRight' || key === 'ArrowDown') {
      event.preventDefault();
      stepLevel(1);
    }
    else if (key === 'Enter' && !(event.target instanceof HTMLButtonElement)) $('start-btn').click();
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
selectedLevel = Math.max(...LEVELS.filter((l) => isUnlocked(l.number, records, progress.owned)).map((l) => l.number));
renderProfile();
renderPlayer();
renderPets();
updateMenuCounts();
updateGift();
show('title');
if (!localStorage.getItem('rhythmGameSeenHowto')) {
  localStorage.setItem('rhythmGameSeenHowto', '1');
  dailyAfterHowto = true;
  toggleHowto(true);
} else checkDaily();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
