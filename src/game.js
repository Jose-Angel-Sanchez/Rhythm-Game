import localRecords from './localRecords.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let width = window.innerWidth;
let height = window.innerHeight;

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
}

// Global state
let score = 0;
let level = 1;
let circles = [];
let enemies = [];
let playing = false;
let isPaused = false;
let menu = null;
let pauseMenu = null;
let brightness = 1; 
let circleAnimPhase = 0;
let shakeTime = 0;
let flashTime = 0;

// --- Flash sync with music highs ---
let audioContext = null;
let analyser = null;
let sourceNode = null;
let freqData = null;

let audioElement = null;

// Music
const levelSongs = [
  'assets/music/music1.mp3',
  'assets/music/music2.mp3',
  'assets/music/music3.mp3',
  'assets/music/music4.mp3',
  'assets/music/music5.mp3',
  'assets/music/music6.mp3',
  'assets/music/music7.mp3',
  'assets/music/music8.mp3'
];

// Level points configuration
const levelConfig = [
  { points: 10 },
  { points: 23 },
  { points: 45 }, 
  { points: 70 }, 
  { points: 100 }, 
  { points: 130 }, 
  { points: 160 }, 
  { points: 190 } 
];

function spawnCircle() {
  // Adjust sphere size: 30% smaller on mobile
  const baseRadius = 30;
  const mobile = width <= 800 || height > width;
  const r = mobile ? baseRadius * 0.7 : baseRadius;
  const angle = Math.random() * 2 * Math.PI;
  const baseSpeed = 0.7 + Math.random() * 0.4;
  const speed = baseSpeed * (1 + (level - 1) * 0.3);
  return {
    x: Math.random() * (canvas.width - 2 * r) + r,
    y: Math.random() * (canvas.height - 2 * r) + r,
    r,
    color: 'rgba(255,100,100,0.8)',
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    _floatX: 0,
    _floatY: 0,
    redUntil: 0 // timestamp in ms until when it's red
  };
}

function makeCircleRed(circle) {
  circle.redUntil = Date.now() + 1000; // 1 second
}

function triggerScreenShake() {
  shakeTime = 30; // frames
  flashTime = 30; // frames (~0.5s at 60fps)
  showRedFlashOverlay();
}

function updateCirclesPhysics() {
  circleAnimPhase += 0.03;
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    c.x += c.vx;
    c.y += c.vy;
    // Bounce against canvas edges
    if (c.x + c.r > canvas.width) { c.x = canvas.width - c.r; c.vx *= -1; }
    if (c.x - c.r < 0) { c.x = c.r; c.vx *= -1; }
    if (c.y + c.r > canvas.height) { c.y = canvas.height - c.r; c.vy *= -1; }
    if (c.y - c.r < 0) { c.y = c.r; c.vy *= -1; }
  }
  // Bounce between spheres: only swap velocities if they collide, DO NOT move positions
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i], b = circles[j];
      const dx = (a.x) - (b.x);
      const dy = (a.y) - (b.y);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < a.r + b.r) {
        const tx = a.vx;
        const ty = a.vy;
        a.vx = b.vx;
        a.vy = b.vy;
        b.vx = tx;
        b.vy = ty;
      }
    }
  }
  // Move enemies
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    e.x += e.vx;
    e.y += e.vy;
    // Bounce on edges
    if (e.x + e.size/2 > canvas.width) { e.x = canvas.width - e.size/2; e.vx *= -1; }
    if (e.x - e.size/2 < 0) { e.x = e.size/2; e.vx *= -1; }
    if (e.y + e.size/2 > canvas.height) { e.y = canvas.height - e.size/2; e.vy *= -1; }
    if (e.y - e.size/2 < 0) { e.y = e.size/2; e.vy *= -1; }
  }
}

function draw() {
  // Screen shake
  if (shakeTime > 0) {
    ctx.save();
    ctx.translate((Math.random()-0.5)*16, (Math.random()-0.5)*16);
    shakeTime--;
  }
  // Adapt canvas colors to current theme
  const style = getComputedStyle(document.body);
  const bgColor = style.getPropertyValue('--bg').trim() || '#232136';
  const containerBgColor = style.getPropertyValue('--container-bg').trim() || 'rgba(57,53,82,0.92)';
  const textColor = style.getPropertyValue('--text-color').trim() || '#EEE';
  const highlightColor = style.getPropertyValue('--highlight').trim() || '#EEE';
  // Determine current theme mode
  const isLight = document.body.classList.contains('theme-light');

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = 0.97;
  ctx.fillStyle = containerBgColor;
  ctx.strokeStyle = highlightColor;
  ctx.lineWidth = 2;
  const boxWidth = Math.min(width * 0.8, 320);
  const boxHeight = 80;
  const marginTop = 18;
  const xBox = (width / 2 ) - boxWidth/2;
  ctx.beginPath();
  ctx.roundRect(xBox, marginTop, boxWidth, boxHeight, 18);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.font = `bold ${Math.max(16, width * 0.02)}px Inter, Segoe UI, Arial, sans-serif`;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Nivel: ${level} / ${levelSongs.length}`, width / 2, marginTop + boxHeight * 0.25);
  let pointsLimit = 10 + (level-1)*10;
  if (typeof levelConfig !== 'undefined' && levelConfig[level-1] && levelConfig[level-1].points) {
    pointsLimit = levelConfig[level-1].points;
  }
  ctx.font = `${Math.max(12, width * 0.012)}px Press Start 2P`;
  ctx.fillStyle = highlightColor;
  ctx.fillText(`Meta: ${pointsLimit}`, width / 2, marginTop + boxHeight * 0.55);
  ctx.fillStyle = textColor;
  ctx.fillText(`Puntos: ${score}`, width / 2, marginTop + boxHeight * 0.85);
  ctx.restore();

  updateCirclesPhysics();

  // Flash sync (ONLY if there's music I placed in the game)
  let glow = 0.5;
  let pulseColorMod = 0;
  let pulseSat = 80;
  let pulseLum = 60;
  if (audioElement && !audioElement.paused && !audioElement.ended) {
    const bass = getHighsLevel();
    glow = 0.5 + 1.5 * bass;
    pulseColorMod = 180 * bass;
    if (isLight) {
      pulseSat = 80 + 10 * bass;
      pulseLum = 30 + 20 * bass;
    } else {
      pulseSat = 200 + 20 * bass;
      pulseLum = 60 + 30 * bass;
    }
  }
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const x = c.x + c._floatX;
    const y = c.y + c._floatY;
    let isRed = c.redUntil && Date.now() < c.redUntil;
    let hue, sat, lum, alpha;
    if (isRed) {
      hue = 0;
      sat = 90;
      lum = 55;
      alpha = 0.7;
    } else {
      const pulseColorMod = 0;
      const pulseSat = 80;
      const pulseLum = 60;
      hue = 220 + 60 * Math.sin(circleAnimPhase + i * 0.7) + pulseColorMod;
      sat = pulseSat;
      lum = pulseLum;
      alpha = 0.38;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, c.r, 0, Math.PI * 2);
    ctx.shadowColor = isRed ? `rgba(255,0,0,0.7)` : `hsla(${hue}, 100%, 70%, 0.55)`;
    ctx.shadowBlur = isRed ? 48 : 32;
    ctx.fillStyle = `hsla(${hue}, ${sat}%, ${lum}%, ${alpha})`;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = isRed ? 'rgba(255,0,0,0.95)' : `hsla(${hue}, 100%, 70%, 0.95)`;
    ctx.stroke();
    ctx.restore();
  }

  if (shakeTime > 0) ctx.restore();
}

// Game loop
function gameLoop() {
  if (!playing) return;
  ctx.restore();
  draw();
  requestAnimationFrame(gameLoop);
}

for (let i = levelConfig.length; i < levelSongs.length; i++) {
  levelConfig.push({ points: Math.round((45 + (i-1)*25) / 2) });
}

// ————— Pause Menu —————
function pauseGame() {
  if (pauseMenu) {
    pauseMenu.remove();
    pauseMenu = null;
  }
  if (spawnIntervalHandle) {
    clearInterval(spawnIntervalHandle);
    spawnIntervalHandle = null;
  }
  isPaused = false;
  playing = false;
}

function showPauseMenu() {
  closeAllMenus();
  pauseGame();
  isPaused = true;
  playing = false;
  if (audioElement) audioElement.pause();
  mobilePauseBtn.style.display = 'none';
  fullscreenBtn.style.display = 'block';

  pauseMenu = document.createElement('div');
  pauseMenu.id = 'pause-menu-container';
  pauseMenu.classList.add('menu-container');

  pauseMenu.innerHTML = `
    <div>
      <h2>Menú de Pausa</h2>
      <div style='margin-bottom:1em;'>
        <label>Volumen: <input id='pause-volume' type='range' min='0' max='1' step='0.01' value='${audioElement ? audioElement.volume : 1}'></label>
      </div>
      <div style='margin-bottom:1em;'>
        <label>Brillo: <input id='pause-brightness' type='range' min='0.5' max='1.5' step='0.01' value='${brightness}'></label>
      </div>
      <button id='pause-resume' style='margin:8px 0 0 0;padding:10px 30px;font-size:1.1em;border-radius:10px;border:none;background:#ffd700;color:#232136;cursor:pointer;'>Reanudar</button>
      <button id='pause-back-to-menu' style='margin:8px 0 0 12px;padding:10px 30px;font-size:1.1em;border-radius:10px;border:none;background:#7ee787;color:#232136;cursor:pointer;'>Menú de inicio</button>
      <button id='pause-restart' style='margin:8px 0 0 12px;padding:10px 30px;font-size:1.1em;border-radius:10px;border:none;background:#ff7f7f;color:#fff;cursor:pointer;'>Reiniciar</button>
    </div>
  `;
  document.body.appendChild(pauseMenu);

  // Theme toggle in pause menu
  const pauseContainer = pauseMenu.querySelector('div');
  const themeTogglePause = document.createElement('button');
  themeTogglePause.textContent = document.body.classList.contains('theme-dark') ? 'Modo Claro' : 'Modo Oscuro';
  themeTogglePause.style.margin = '10px 0';
  themeTogglePause.style.padding = '10px 25px';
  themeTogglePause.style.fontSize = '1em';
  themeTogglePause.style.borderRadius = '8px';
  themeTogglePause.style.border = 'none';
  themeTogglePause.style.background = 'var(--highlight)';
  themeTogglePause.style.color = 'var(--text-color)';
  themeTogglePause.style.cursor = 'pointer';
  themeTogglePause.onclick = () => {
    if (document.body.classList.contains('theme-dark')) {
      document.body.classList.replace('theme-dark', 'theme-light');
      themeTogglePause.textContent = 'Modo Claro';
    } else {
      document.body.classList.replace('theme-light', 'theme-dark');
      themeTogglePause.textContent = 'Modo Oscuro';
    }
  };
  pauseContainer.appendChild(themeTogglePause);

  // Volume
  document.getElementById('pause-volume').oninput = (e) => {
    if (audioElement) audioElement.volume = parseFloat(e.target.value);
  };

  // Brightness
  document.getElementById('pause-brightness').oninput = (e) => {
    brightness = parseFloat(e.target.value);
    document.body.style.filter = `brightness(${brightness})`;
  };

  // Resume
  document.getElementById('pause-resume').onclick = () => {
    mobilePauseBtn.style.display = 'block';
    fullscreenBtn.style.display = 'none';
    pauseGame();
    closeAllMenus();
    document.body.style.filter = `brightness(${brightness})`;
    if (audioElement && audioElement.paused) {
      audioElement.play().catch(console.error);
    }
    playing = true;
    const spawnIntervalMs = Math.max(150, (1000 - (level - 1) * 100) / 2);
    spawnIntervalHandle = setInterval(() => {
      if (circles.length >= maxCircles) {
        circles.shift();
      } else {
        const c = spawnCircle();
        circles.push(c);
      }  
    }, spawnIntervalMs);
    requestAnimationFrame(gameLoop);
  };

  document.getElementById('pause-back-to-menu').onclick = () => {
    pauseGame();
    showStartMenu(true);
  };

  // Restart
  document.getElementById('pause-restart').onclick = () => {
    pauseGame();
    score = 0;
    brightness = 1;
    document.body.style.filter = 'brightness(1)';
    startGame(true);
  };
}

// Pause with Escape key
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (playing && !isPaused) {
      showPauseMenu();
    } else if (isPaused) {
      document.getElementById('pause-resume').click();
    }
  }
});

// --- Change song when changing level ---
function playSongForLevel(level) {
  if (audioElement) {
    audioElement.pause();
    audioElement = null;
  }
  let songBase = levelSongs[Math.max(0, Math.min(level - 1, levelSongs.length - 1))].replace(/\.mp3$/, '');
  let audioSrc = '';
  if (audioCanPlay('audio/ogg') && fileExists(songBase + '.ogg')) {
    audioSrc = songBase + '.ogg';
  } else {
    audioSrc = songBase + '.mp3';
  }
  setupAudioSync(audioSrc);
}

function audioCanPlay(type) {
  let a = document.createElement('audio');
  return !!a.canPlayType && a.canPlayType(type) !== '';
}

// Dummy fileExists: assumes files exist, you can improve with fetch for robustness
function fileExists(path) {
  return true;
}

// --- Modify nextLevel and startGame to change the song ---
function nextLevel() {
  if (level === 1) {
    level = 2;
    circles = Array.from({length: 15}, spawnCircle);
    maxCircles = 20;
  } else if (level === 2) {
    level = 3;
    circles = Array.from({length: 20}, spawnCircle);
    maxCircles = 25;
  } else if (level === 3) {
    level = 4;
    circles = Array.from({length: 25}, spawnCircle);
    maxCircles = 30;
  } else if (level === 4) {
    level = 5;
    circles = Array.from({length: 30}, spawnCircle);
    maxCircles = 35;
  } else if (level === 5) {
    level = 6;
    circles = Array.from({length: 35}, spawnCircle);
    maxCircles = 40;
  }
  playSongForLevel(level);
}

// ————— Start and level flow —————
function startGame(fromPause = false) {
  resizeCanvas();
  if (!fromPause) {
    score = 0;
    level = 1;
  }
  playing = true;
  isPaused = false;
  closeAllMenus();
  playSongForLevel(level);
  levelStartTime = Date.now();
  hasScheduled = false;
  scheduleCirclesWithMusic();
  requestAnimationFrame(gameLoop);
  mobilePauseBtn.style.display = 'block';
  fullscreenBtn.style.display = 'none';
}

// ————— Start Menu —————
function showStartMenu(force = false) {
  if (!force && (playing || isPaused)) return;

  closeAllMenus();

  menu = document.createElement('div');
  menu.id = 'start-menu';
  menu.classList.add('menu-container');
  menu.innerHTML = `
    <div>
      <h1>¡Bienvenido a Rhythm Circles!</h1>
      <p>Haz clic en las esferas al ritmo de la música.<br>¡Completa todos los niveles y supera tu récord!</p>
      <button id='start-btn'>Jugar</button>
      <button id='howto-btn'>¿Cómo jugar?</button>
      <div id='howto-panel' class='howto-panel' style='display:none;'></div>
      <button id='records-btn'>Mejores Tiempos</button>
      <div id='records-table-panel' style='display:none;margin-top:18px;'></div>
      <button id='exit-btn'>Salir</button>
    </div>
  `;
  document.body.appendChild(menu);
  mobilePauseBtn.style.display = 'none';
  fullscreenBtn.style.display = 'block';

  // Replace theme selector dropdown with a toggle button
  const themeToggleBtn = document.createElement('button');
  themeToggleBtn.id = 'theme-toggle-btn';
  themeToggleBtn.textContent = document.body.classList.contains('theme-dark') ? 'Modo Claro' : 'Modo Oscuro';
  Object.assign(themeToggleBtn.style, {
    margin: '10px 0',
    padding: '12px 30px',
    fontSize: '1.1em',
    borderRadius: '10px',
    border: 'none',
    background: 'var(--highlight)',
    color: 'var(--text-color)',
    cursor: 'pointer'
  });
  themeToggleBtn.onclick = () => {
    if (document.body.classList.contains('theme-dark')) {
      document.body.classList.replace('theme-dark', 'theme-light');
      themeToggleBtn.textContent = 'Modo Claro';
    } else {
      document.body.classList.replace('theme-light', 'theme-dark');
      themeToggleBtn.textContent = 'Modo Oscuro';
    }
  };
  menu.querySelector('div').appendChild(themeToggleBtn);

  // --- Mejores Tiempos (Leaderboard) ---
  const recordsBtn = document.getElementById('records-btn');
  const recordsPanel = document.getElementById('records-table-panel');
  let recordsVisible = false;

  function renderRecordsTable() {
    const allRecords = localRecords.getAllRecords();
    let html = `<table style="width:100%;border-collapse:collapse;background:var(--container-bg);color:var(--text-color);font-size:1em;box-shadow:0 2px 8px #0002;border-radius:10px;overflow:hidden;">
      <thead><tr style='background:var(--highlight);color:var(--bg);'><th style='padding:6px 12px;'>Nivel</th><th style='padding:6px 12px;'>Mejor Tiempo</th></tr></thead><tbody>`;
    for (let i = 1; i <= levelSongs.length; i++) {
      const rec = allRecords[i];
      html += `<tr><td style='padding:6px 12px;text-align:center;'>${i}</td><td style='padding:6px 12px;text-align:center;'>${rec ? (rec/1000).toFixed(2) + 's' : '-'}</td></tr>`;
    }
    html += '</tbody></table>';
    recordsPanel.innerHTML = html;
  }

  recordsBtn.onclick = () => {
    recordsVisible = !recordsVisible;
    if (recordsVisible) {
      renderRecordsTable();
      recordsPanel.style.display = 'block';
      recordsBtn.textContent = 'Ocultar Mejores Tiempos';
    } else {
      recordsPanel.style.display = 'none';
      recordsBtn.textContent = 'Mejores Tiempos';
    }
  };

  recordsPanel.style.display = 'none';

  document.getElementById('start-btn').onclick = () => {
    menu.remove();
    menu = null;
    startGame();
  };
  document.getElementById('howto-btn').onclick = () => {
    const panel = document.getElementById('howto-panel');
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    panel.innerHTML = `
      <b>Instrucciones:</b><br>
      - Haz clic en las esferas para sumar puntos.<br>
      - Algunas esferas se vuelven rojas: ¡evítalas! Si haces clic en una roja, pierdes un punto y la pantalla tiembla.<br>
      - Las esferas rebotan y parpadean al ritmo de la música.<br>
      - Debes alcanzar la meta de puntos para completar el nivel.<br>
      - Al completar un nivel, verás tu tiempo y cuántas estrellas lograste.<br>
      - ¡Intenta superar tu récord en cada nivel y completa todos los niveles!<br><br>
      <b>Controles:</b><br>
      - Mouse/touch: Haz clic o toca las esferas.<br>
      - ESC: Pausa/reanuda el juego.<br>
      - Botón de pausa (móvil): Pausa el juego.<br>
      - Botón de pantalla completa: Cambia entre pantalla completa y ventana.<br>
      - Puedes cambiar entre modo claro y oscuro desde los menús.<br>
    `;
  };
  document.getElementById('exit-btn').onclick = () => window.close();

  const howtoPanel = document.getElementById('howto-panel');
  howtoPanel.addEventListener('scroll', e => e.stopPropagation());
}

// Replace declarations to avoid redeclaration errors:
var mobilePauseBtn = document.createElement('button');
mobilePauseBtn.id = 'mobile-pause-btn';
mobilePauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
mobilePauseBtn.onclick = () => showPauseMenu();
document.body.appendChild(mobilePauseBtn);

var fullscreenBtn = document.createElement('button');
fullscreenBtn.id = 'fullscreen-btn';
fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i>';
fullscreenBtn.onclick = () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(console.error);
    fullscreenBtn.innerHTML = '<i class="fas fa-compress"></i>';
  } else {
    document.exitFullscreen().catch(console.error);
    fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i>';
  }
};
document.body.appendChild(fullscreenBtn);
mobilePauseBtn.style.display = 'none';
fullscreenBtn.style.display = 'none';

// Pause on device orientation change to prevent distortion
window.addEventListener('orientationchange', () => {
  if (playing && !isPaused) {
    showPauseMenu();
  }
});

showStartMenu(true);

// --- Audio and sphere sync —————

function setupAudioSync(mp3Path) {
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
  audioElement = new Audio(mp3Path);
  audioElement.crossOrigin = 'anonymous';
  audioElement.loop = true;
  audioElement.volume = 1;
  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  sourceNode = audioContext.createMediaElementSource(audioElement);
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  sourceNode.connect(analyser);
  analyser.connect(audioContext.destination);
  freqData = new Uint8Array(analyser.frequencyBinCount);
  audioElement.onplay = () => {
    if (!hasScheduled) {
      scheduleCirclesWithMusic();
      hasScheduled = true;
    }
  };
  audioElement.onseeked = () => {
    if (!hasScheduled) {
      scheduleCirclesWithMusic();
      hasScheduled = true;
    }
  };
  audioElement.onended = () => {
    if (spawnIntervalHandle) clearInterval(spawnIntervalHandle);
    spawnIntervalHandle = null;
    hasScheduled = false;
  };
  audioElement.play();
}

function getHighsLevel() {
  if (!analyser || !freqData) return 0;
  analyser.getByteFrequencyData(freqData);
  // Take the energy of the bass (e.g., 40Hz to 250Hz)
  const sampleRate = audioContext.sampleRate;
  const binCount = analyser.frequencyBinCount;
  const minHz = 40;
  const maxHz = 250;
  const minBin = Math.floor(minHz / (sampleRate / 2) * binCount);
  const maxBin = Math.floor(maxHz / (sampleRate / 2) * binCount);
  let sum = 0;
  let count = 0;
  for (let i = minBin; i < maxBin; i++) {
    sum += freqData[i];
    count++;
  }
  return count > 0 ? sum / count / 255 : 0;
}

canvas.addEventListener('click', (e) => {
  if (!playing) return;
  // Get mouse position relative to canvas
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const my = (e.clientY - rect.top) * (canvas.height / rect.height);
  // Find the closest sphere first
  let clickedIndex = -1;
  let minDist = Infinity;
  const clickRangeFactor = 1.25; // Increase click range by 25%
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const dx = mx - (c.x + (c._floatX || 0));
    const dy = my - (c.y + c._floatY);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < c.r * clickRangeFactor && dist < minDist) {
      minDist = dist;
      clickedIndex = i;
    }
  }
  if (clickedIndex !== -1) {
    const c = circles[clickedIndex];
    const isRed = c.redUntil && Date.now() < c.redUntil;
    circles.splice(clickedIndex, 1);
    if (isRed) {
      score = Math.max(0, score - 1);
      triggerScreenShake();
    } else {
      score++;
      checkLevelUp();
    }
  }
});

// --- Sphere appearance synced with music BPM ---
let circleQueue = [];
let circleTimers = [];
let lastCircleTime = 0;
let bpm = 120; 
let spawnIntervalHandle = null;
let hasScheduled = false;
let maxCircles = 15;

function estimateBPM() {
  // If you want automatic detection, you can use an external library or a fixed value per song
  // Example:
  const bpmMap = {
    'music1': 120,
    'music2': 140,
    'music3': 128,
    'music4': 110,
    'music5': 100,
    'music6': 150,
    'music7': 135,
    'music8': 125
  };
  if (audioElement && audioElement.src) {
    for (const key in bpmMap) {
      if (audioElement.src.includes(key)) {
        return bpmMap[key];
      }
    }
  }
  return 120;
}

function scheduleCirclesWithMusic() {
  circles = [];
  if (spawnIntervalHandle) clearInterval(spawnIntervalHandle);
  const spawnIntervalMs = Math.max(150, (1000 - (level - 1) * 100) / 2);
  spawnIntervalHandle = setInterval(() => {
    if (circles.length >= maxCircles) {
      circles.shift();
    } else {
      const c = spawnCircle();
      circles.push(c);
    }
    // Randomly turn an existing sphere red
    if (circles.length > 0 && Math.random() < 0.22) {
      const idx = Math.floor(Math.random() * circles.length);
      makeCircleRed(circles[idx]);
    }
  }, spawnIntervalMs);
}

// --- SCORE AND LEVEL PROGRESS ---
let levelStartTime = null;

function startLevel() {
  circles = Array.from({length: 10}, spawnCircle);
  levelStartTime = Date.now();
  hasScheduled = false;
  playSongForLevel(level);
  mobilePauseBtn.style.display = 'block';
  fullscreenBtn.style.display = 'none';
}

function checkLevelUp() {
  const cfg = levelConfig[level-1];
  if (score >= cfg.points) {
    const timeMs = Date.now() - levelStartTime;
    showScorePanel(timeMs);
    playing = false;
    if (audioElement) audioElement.pause();
  }
}

function showScorePanel(timeMs) {
  localRecords.saveRecord(level, timeMs);
  closeAllMenus();
  setTimeout(()=>{
    // --- Star logic ---
    const secondsRaw = timeMs / 1000;
    const seconds = parseFloat(secondsRaw.toFixed(2));
    const thresholdThree = 15 + (level - 1) * 5;
    const thresholdTwo = 30 + (level - 1) * 5;
    const stars = seconds <= thresholdThree ? 3 : seconds <= thresholdTwo ? 2 : 1;

    // --- Visual panel ---
    const panel = document.createElement('div');
    panel.id = 'score-panel';
    panel.classList.add('menu-container');
    panel.innerHTML = `
      <div>
        <h2>¡Nivel completado!</h2>
        <div style='font-size:2.2em;margin-bottom:0.5em;'><span style="color:var(--highlight);">${'★'.repeat(stars)}</span><span style="color:var(--text-color);">${'☆'.repeat(3-stars)}</span></div>
        <div style='font-size:1.2em;margin-bottom:0.5em;'>Tu tiempo: <b>${seconds}s</b></div>
        <button id='next-level-btn'>Siguiente nivel</button>
        <button id='restart-btn'>Reiniciar nivel</button>
        <button id='menu-btn'>Menú de inicio</button>
      </div>
    `;
    document.body.appendChild(panel);
    mobilePauseBtn.style.display = 'none';
    fullscreenBtn.style.display = 'block';

    // Theme toggle in score panel
    const scoreContainer = panel.querySelector('div');
    const themeToggleScore = document.createElement('button');
    themeToggleScore.textContent = document.body.classList.contains('theme-dark') ? 'Modo Claro' : 'Modo Oscuro';
    themeToggleScore.classList.add('theme-toggle-btn');
    themeToggleScore.onclick = () => {
      if (document.body.classList.contains('theme-dark')) {
        document.body.classList.replace('theme-dark', 'theme-light');
        themeToggleScore.textContent = 'Modo Claro';
      } else {
        document.body.classList.replace('theme-light', 'theme-dark');
        themeToggleScore.textContent = 'Modo Oscuro';
      }
    };
    scoreContainer.appendChild(themeToggleScore);

    // Navigation buttons
    document.getElementById('next-level-btn').onclick = () => {
      closeAllMenus(); panel.remove();
      if (level < levelSongs.length) { level++; score = 0; playing = true; startLevel(); gameLoop(); }
      else { alert('¡Felicidades! Has completado todos los niveles.'); showStartMenu(true); }
    };
    document.getElementById('restart-btn').onclick = () => { closeAllMenus(); panel.remove(); score = 0; playing = true; startLevel(); gameLoop(); };
    document.getElementById('menu-btn').onclick = () => { closeAllMenus(); panel.remove(); showStartMenu(true); };
  },500)
}

// Function to close all active menus
function closeAllMenus() {
  if (menu) { menu.remove(); menu = null; }
  if (pauseMenu) { pauseMenu.remove(); pauseMenu = null; }
  const scorePanel = document.getElementById('score-panel');
  if (scorePanel) { scorePanel.remove(); }
}

// --- Red overlay for global flash ---
let redFlashOverlay = document.getElementById('red-flash-overlay');
if (!redFlashOverlay) {
  redFlashOverlay = document.createElement('div');
  redFlashOverlay.id = 'red-flash-overlay';
  Object.assign(redFlashOverlay.style, {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    background: 'rgba(255,0,0,0.38)',
    zIndex: 99999,
    pointerEvents: 'none',
    opacity: 0,
    transition: 'opacity 0.12s',
  });
  document.body.appendChild(redFlashOverlay);
}

function showRedFlashOverlay() {
  redFlashOverlay.style.opacity = 1;
  setTimeout(() => {
    redFlashOverlay.style.opacity = 0;
  }, 220);
}
