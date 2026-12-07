import localRecords from './localRecords.js';
import { LEVELS, starsFor, judge, pointsFor, createBeatDetector, isUnlocked, formatTime } from './logic.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const screens = Object.fromEntries([...document.querySelectorAll('[data-screen]')].map((el) => [el.dataset.screen, el]));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const HUD_SPACE = 92;
const WARNING_TIME = 0.45;
const HAZARD_TIME = 1.2;
const SETTINGS_KEY = 'rhythmGameSettings';

const settings = loadSettings();
const audio = new Audio();
audio.loop = true;
audio.preload = 'auto';
audio.volume = settings.volume;
const songFormat = audio.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';

let audioContext = null;
let analyser = null;
let freqData = null;
let palette = null;
let width = 0;
let height = 0;
let state = 'menu';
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
let lastBeatAt = -Infinity;
let beatPulse = 0;
let shake = 0;
let flash = 0;
let detectBeat = createBeatDetector();
let countdownTimer = null;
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
    button.textContent = light ? 'Tema oscuro' : 'Tema claro';
  });
  palette = {
    light,
    bg: getComputedStyle(document.body).getPropertyValue('--bg').trim(),
    lum: light ? 46 : 62,
    text: light ? '#15122a' : '#f4f2ff',
  };
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const topBound = () => (state === 'menu' ? 0 : HUD_SPACE);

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
  screens[name]?.querySelector('.btn.primary')?.focus({ preventScroll: true });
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

function bassEnergy() {
  if (!analyser) return 0;
  analyser.getByteFrequencyData(freqData);
  const binHz = audioContext.sampleRate / analyser.fftSize;
  const from = Math.max(1, Math.floor(40 / binHz));
  const to = Math.max(from, Math.ceil(180 / binHz));
  let sum = 0;
  for (let i = from; i <= to; i++) sum += freqData[i];
  return sum / ((to - from + 1) * 255);
}

function playAudio() {
  audio.play().catch(() => {});
}

function startLevel(number) {
  clearTimeout(countdownTimer);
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
  lastBeatAt = -Infinity;
  beatPulse = 0;
  detectBeat = createBeatDetector();
  audio.pause();
  audio.src = `${level.song}.${songFormat}`;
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
  $('pause-level').textContent = `Nivel ${level.number} de ${LEVELS.length}`;
  show('pause');
}

function resume() {
  if (state !== 'pause') return;
  ensureAudioGraph();
  runCountdown();
}

function goMenu() {
  clearTimeout(countdownTimer);
  audio.pause();
  renderLevels();
  show('menu');
}

function createSphere(ambient = false) {
  const small = Math.min(width, height) < 600;
  const r = (small ? 24 : 32) * (0.85 + Math.random() * 0.3);
  const angle = Math.random() * TAU;
  const speed = (36 + Math.random() * 34) * (ambient ? 0.6 : level.speed);
  const top = topBound();
  const life = ambient ? 8 + Math.random() * 6 : level.lifetime;
  return {
    x: r + Math.random() * Math.max(1, width - 2 * r),
    y: top + r + Math.random() * Math.max(1, height - top - 2 * r),
    r,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    hue: 185 + Math.random() * 100,
    age: 0,
    life,
    ambient,
    hazardAt: !ambient && Math.random() < level.hazardChance ? 0.6 + Math.random() * Math.max(0.2, life - 1.6) : Infinity,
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
    s.age += dt;
    if (s.age < s.life) continue;
    spheres.splice(i, 1);
    if (scoring && modeOf(s) === 'normal') combo = 0;
  }
}

function onBeat() {
  lastBeatAt = elapsed;
  beatPulse = 1;
  for (let i = 0; i < level.perBeat && spheres.length < level.maxSpheres; i++) spheres.push(createSphere());
}

function update(dt) {
  elapsed += dt;
  if (detectBeat(bassEnergy(), elapsed)) onBeat();
  moveSpheres(dt);
  ageSpheres(dt, true);
  updateHud();
}

function ambient(dt) {
  elapsed += dt;
  if (elapsed - lastBeatAt > 0.65) {
    lastBeatAt = elapsed;
    beatPulse = 1;
  }
  if (spheres.length < 9 && Math.random() < dt * 1.5) spheres.push(createSphere(true));
  moveSpheres(dt);
  ageSpheres(dt, false);
}

function findSphere(x, y) {
  let found = -1;
  let best = Infinity;
  spheres.forEach((s, index) => {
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
  const grade = judge(elapsed - lastBeatAt);
  const points = pointsFor(grade);
  score += points;
  combo += 1;
  maxCombo = Math.max(maxCombo, combo);
  if (grade === 'perfect') perfects += 1;
  burst(s, s.hue);
  popup(s.x, s.y - s.r, grade === 'perfect' ? `Perfecto +${points}` : `+${points}`, s.hue);
  updateHud();
  if (score >= level.goal) completeLevel();
}

function completeLevel() {
  audio.pause();
  const timeMs = Math.round(elapsed * 1000);
  const previous = localRecords.getRecord(level.number);
  const isRecord = localRecords.saveRecord(level.number, timeMs);
  const stars = starsFor(level.goal, elapsed);
  const last = level.number === LEVELS.length;
  const starsEl = $('results-stars');
  $('results-level').textContent = `Nivel ${level.number} de ${LEVELS.length}`;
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

function renderLevels() {
  const records = localRecords.getAllRecords();
  if (!isUnlocked(selectedLevel, records)) selectedLevel = 1;
  const list = $('level-list');
  list.replaceChildren();
  for (const l of LEVELS) {
    const best = records[l.number];
    const unlocked = isUnlocked(l.number, records);
    const stars = best ? starsFor(l.goal, best / 1000) : 0;
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'level';
    button.disabled = !unlocked;
    button.dataset.level = String(l.number);
    button.setAttribute('aria-pressed', String(l.number === selectedLevel));
    button.setAttribute('aria-label', unlocked
      ? `Nivel ${l.number}, meta ${l.goal} puntos${best ? `, mejor tiempo ${formatTime(best)}, ${stars} estrellas` : ''}`
      : `Nivel ${l.number} bloqueado`);
    button.innerHTML = `<strong>${l.number}</strong><span class="level-stars" aria-hidden="true">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span><small aria-hidden="true">${best ? formatTime(best) : unlocked ? `Meta ${l.goal}` : 'Bloqueado'}</small>`;
    button.addEventListener('click', () => {
      selectedLevel = l.number;
      list.querySelectorAll('.level').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    });
    button.addEventListener('dblclick', () => startLevel(l.number));
    item.append(button);
    list.append(item);
  }
}

function drawSphere(s) {
  const mode = modeOf(s);
  const fadeIn = Math.min(1, s.age / 0.25);
  const fadeOut = Math.min(1, (s.life - s.age) / 0.6);
  const red = mode === 'red' || (mode === 'warning' && Math.floor(s.age * 12) % 2 === 0);
  const hue = red ? 350 : s.hue;
  const r = s.r * (0.6 + 0.4 * fadeIn) * (1 + beatPulse * 0.12);
  ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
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
  if (!s.ambient) {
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
    ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6);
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
  const cx = width / 2;
  const cy = height * 0.55;
  const reach = Math.max(width, height) * 0.75;
  const backdrop = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
  backdrop.addColorStop(0, `hsla(262, 90%, ${palette.light ? 75 : 35}%, ${0.18 + beatPulse * 0.14})`);
  backdrop.addColorStop(1, `hsla(262, 90%, ${palette.light ? 75 : 35}%, 0)`);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, width, height);
  if (beatPulse > 0 && !reducedMotion.matches) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = `hsla(190, 100%, ${palette.lum}%, ${beatPulse * 0.18})`;
    ctx.beginPath();
    ctx.arc(cx, cy, reach * (1 - beatPulse) * 0.9, 0, TAU);
    ctx.stroke();
  }
  for (const s of spheres) drawSphere(s);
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
  else if (state === 'menu') ambient(dt);
  if (state === 'playing' || state === 'menu') beatPulse = Math.max(0, beatPulse - dt * 4);
  render(dt);
  requestAnimationFrame(frame);
}

function toggleFullscreen() {
  const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  request?.catch(() => {});
}

canvas.addEventListener('pointerdown', hit);
$('play-btn').addEventListener('click', () => startLevel(selectedLevel));
$('howto-btn').addEventListener('click', (event) => {
  const panel = $('howto');
  panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
});
$('pause-btn').addEventListener('click', pause);
$('resume-btn').addEventListener('click', resume);
$('restart-btn').addEventListener('click', () => startLevel(level.number));
$('retry-btn').addEventListener('click', () => startLevel(level.number));
$('next-btn').addEventListener('click', () => startLevel(level.number + 1));
$('fullscreen-btn').addEventListener('click', toggleFullscreen);
$('fullscreen-btn').hidden = !document.fullscreenEnabled;
document.querySelectorAll('[data-go-menu]').forEach((button) => button.addEventListener('click', goMenu));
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
  if (document.hidden) pause();
});
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' && event.key.toLowerCase() !== 'p') return;
  if (state === 'playing' || state === 'countdown') pause();
  else if (state === 'pause') resume();
});
window.addEventListener('resize', resize);

applyTheme();
resize();
const records = localRecords.getAllRecords();
selectedLevel = Math.max(...LEVELS.filter((l) => isUnlocked(l.number, records)).map((l) => l.number));
renderLevels();
show('menu');
requestAnimationFrame(frame);
