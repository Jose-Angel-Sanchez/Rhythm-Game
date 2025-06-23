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

// Estado global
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



// --- Sincronización de parpadeo con agudos de la música ---
let audioContext = null;
let analyser = null;
let sourceNode = null;
let freqData = null;

let audioElement = null;

//Musica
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


// Configuración de puntos por nivel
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
  // Ajusta tamaño de las esferas: 30% más pequeñas en móvil
  const baseRadius = 30;
  const mobile = width <= 800 || height > width; // consider portrait/orientation
  const r = mobile ? baseRadius * 0.7 : baseRadius;
  // Trayectoria fija: cada círculo tiene su propio ángulo y velocidad
  const angle = Math.random() * 2 * Math.PI;
  // Velocidad base incrementada por nivel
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
    redUntil: 0 // timestamp en ms hasta cuando está roja
  };
}

function makeCircleRed(circle) {
  circle.redUntil = Date.now() + 1000; // 1 segundo
}

function triggerScreenShake() {
  shakeTime = 20; // frames
  flashTime = 30; // frames (~0.5s at 60fps)
}

function updateCirclesPhysics() {
  circleAnimPhase += 0.03;
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    c.x += c.vx;
    c.y += c.vy;
    // Rebote contra bordes del canvas (En lugar de respawn infinito)
    if (c.x + c.r > canvas.width) { c.x = canvas.width - c.r; c.vx *= -1; }
    if (c.x - c.r < 0) { c.x = c.r; c.vx *= -1; }
    if (c.y + c.r > canvas.height) { c.y = canvas.height - c.r; c.vy *= -1; }
    if (c.y - c.r < 0) { c.y = c.r; c.vy *= -1; }
  }
  // Rebote entre esferas: solo intercambia velocidades si colisionan, NO mueve posiciones
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i], b = circles[j];
      const dx = (a.x) - (b.x);
      const dy = (a.y) - (b.y);
      const dist = Math.sqrt(dx * dx + dy * dy);
      // Si están lo suficientemente cerca, intercambian velocidades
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
  // Red flash
  if (flashTime > 0) {
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    flashTime--;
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
  const boxHeight = 80; // increased for proper spacing
  const marginTop = 18;
  const xBox = (width / 2 ) - boxWidth/2;
  ctx.beginPath();
  ctx.roundRect(xBox, marginTop, boxWidth, boxHeight, 18);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Ajustar tipografía del contenedor y espaciar líneas
  ctx.font = `bold ${Math.max(16, width * 0.02)}px Inter, Segoe UI, Arial, sans-serif`;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Nivel (25% down box)
  ctx.fillText(`Nivel: ${level} / ${levelSongs.length}`, width / 2, marginTop + boxHeight * 0.25);
  // Límite de puntos para el nivel actual
  let pointsLimit = 10 + (level-1)*10;
  if (typeof levelConfig !== 'undefined' && levelConfig[level-1] && levelConfig[level-1].points) {
    pointsLimit = levelConfig[level-1].points;
  }
  // Dibujar contenedor de estado con puntos
  ctx.font = `${Math.max(12, width * 0.012)}px Press Start 2P`;
  // Meta (55% down box)
  ctx.fillStyle = highlightColor;
  ctx.fillText(`Meta: ${pointsLimit}`, width / 2, marginTop + boxHeight * 0.55);
  // Puntos (85% down box)
  ctx.fillStyle = textColor;
  ctx.fillText(`Puntos: ${score}`, width / 2, marginTop + boxHeight * 0.85);
  ctx.restore();

  updateCirclesPhysics();

  // Parpadeo sincronizado (SOLO si hay música que yo mismo coloqué en el juego)
  let glow = 0.5;
  let pulseColorMod = 0;
  let pulseSat = 80;
  let pulseLum = 60;
  if (audioElement && !audioElement.paused && !audioElement.ended) {
    const bass = getHighsLevel();
    glow = 0.5 + 1.5 * bass;
    // Parpadeo global: cambia el color base de todas las esferas según graves
    // Hacemos el cambio de color MUY notorio:
    pulseColorMod = 180 * bass;
    // Adjust brightness and saturation; darker for light theme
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
    // Determina si está roja
    let isRed = c.redUntil && Date.now() < c.redUntil;
    let hue, sat, lum, alpha;
    if (isRed) {
      hue = 0;
      sat = 90;
      lum = 55;
      alpha = 0.7;
    } else {
      const pulseColorMod = 0; // puedes dejarlo si quieres efecto musical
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

// Bucle de juego
function gameLoop() {
  if (!playing) return;
  ctx.restore();
  draw();
  requestAnimationFrame(gameLoop);
}

for (let i = levelConfig.length; i < levelSongs.length; i++) {
  levelConfig.push({ points: Math.round((45 + (i-1)*25) / 2) });
}


// ————— Menú de Pausa —————
function pauseGame() {
  // Sólo limpia el menú de pausa
  if (pauseMenu) {
    pauseMenu.remove();
    pauseMenu = null;
  }
  // Detener spawn de nuevas esferas
  if (spawnIntervalHandle) {
    clearInterval(spawnIntervalHandle);
    spawnIntervalHandle = null;
  }
  isPaused = false;
  playing = false;
}

function showPauseMenu() {
  // Stop any existing game and UI
  closeAllMenus();
  pauseGame();
  isPaused = true;
  playing = false;
  if (audioElement) audioElement.pause();
  // Menu mode: hide pause button, show fullscreen button
  mobilePauseBtn.style.display = 'none';
  fullscreenBtn.style.display = 'block';

  pauseMenu = document.createElement('div');
  pauseMenu.id = 'pause-menu-container';
  pauseMenu.classList.add('menu-container'); // Apply common menu styling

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
      themeTogglePause.textContent = 'Modo Oscuro';
    } else {
      document.body.classList.replace('theme-light', 'theme-dark');
      themeTogglePause.textContent = 'Modo Claro';
    }
  };
  pauseContainer.appendChild(themeTogglePause);

  // Volumen
  document.getElementById('pause-volume').oninput = (e) => {
    if (audioElement) audioElement.volume = parseFloat(e.target.value);
  };

  // Brillo
  document.getElementById('pause-brightness').oninput = (e) => {
    brightness = parseFloat(e.target.value);
    document.body.style.filter = `brightness(${brightness})`;
  };

  // Reanudar
  document.getElementById('pause-resume').onclick = () => {
    pauseGame();
    closeAllMenus();
    document.body.style.filter = `brightness(${brightness})`;
    if (audioElement && audioElement.paused) {
      audioElement.play().catch(console.error);
    }
    playing = true;
    // Reanudar spawn de esferas sin limpiar las existentes
    const spawnIntervalMs = Math.max(150, (1000 - (level - 1) * 100) / 2);
    spawnIntervalHandle = setInterval(() => {
      if (circles.length >= maxCircles) {
        // Si ya hay demasiadas esferas, elimina la más antigua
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

  // Reiniciar
  document.getElementById('pause-restart').onclick = () => {
    pauseGame();
    score = 0;
    brightness = 1;
    document.body.style.filter = 'brightness(1)';
    startGame(true);
  };
}

// Atajo para pausar con Escape
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (playing && !isPaused) {
      showPauseMenu();
    } else if (isPaused) {
      document.getElementById('pause-resume').click();
    }
  }
});

// --- Cambia de canción al cambiar de nivel ---
function playSongForLevel(level) {
  if (audioElement) {
    audioElement.pause();
    audioElement = null;
  }
  // Usa el formato soportado por el navegador (mp3 u ogg)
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

// Dummy fileExists: asume que los archivos existen, pero puedes mejorarlo con fetch si quieres robustez
function fileExists(path) {
  return true;
}

// --- Modifica nextLevel y startGame para cambiar la canción ---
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

// ————— Inicio y flujo de niveles —————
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
  // Begin spawning circles synced with music
  scheduleCirclesWithMusic();
  requestAnimationFrame(gameLoop);
}

// ————— Menú de Inicio —————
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
      <button id='exit-btn'>Salir</button>
    </div>
  `;
  document.body.appendChild(menu);
  // Menu mode: hide pause, show fullscreen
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
      themeToggleBtn.textContent = 'Modo Oscuro';
    } else {
      document.body.classList.replace('theme-light', 'theme-dark');
      themeToggleBtn.textContent = 'Modo Claro';
    }
  };
  menu.querySelector('div').appendChild(themeToggleBtn);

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
      - Las esferas parpadean al ritmo de la música.<br>
      - Debes alcanzar la meta de puntos antes de que termine la canción.<br>
      - Al completar un nivel, verás tu tiempo y podrás avanzar.<br>
      - ¡Intenta superar tu récord en cada nivel!<br><br>
      <b>Controles:</b><br>
      - Mouse/touch: Haz clic o toca las esferas.<br>
      - ESC: Pausa/reanuda el juego.<br>
    `;
  };
  document.getElementById('exit-btn').onclick = () => window.close();

  // Ensure instructions panel scrolls and is placed correctly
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
// Initial visibility: pause hidden, fullscreen hidden
mobilePauseBtn.style.display = 'none';
fullscreenBtn.style.display = 'none';

// ————— Menú de Inicio —————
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
      <button id='exit-btn'>Salir</button>
    </div>
  `;
  document.body.appendChild(menu);
  // Menu mode: hide pause, show fullscreen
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
      themeToggleBtn.textContent = 'Modo Oscuro';
    } else {
      document.body.classList.replace('theme-light', 'theme-dark');
      themeToggleBtn.textContent = 'Modo Claro';
    }
  };
  menu.querySelector('div').appendChild(themeToggleBtn);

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
      - Las esferas parpadean al ritmo de la música.<br>
      - Debes alcanzar la meta de puntos antes de que termine la canción.<br>
      - Al completar un nivel, verás tu tiempo y podrás avanzar.<br>
      - ¡Intenta superar tu récord en cada nivel!<br><br>
      <b>Controles:</b><br>
      - Mouse/touch: Haz clic o toca las esferas.<br>
      - ESC: Pausa/reanuda el juego.<br>
    `;
  };
  document.getElementById('exit-btn').onclick = () => window.close();

  // Ensure instructions panel scrolls and is placed correctly
  const howtoPanel = document.getElementById('howto-panel');
  howtoPanel.addEventListener('scroll', e => e.stopPropagation());
}

// Add mobile pause button
mobilePauseBtn.onclick = () => showPauseMenu();
document.body.appendChild(mobilePauseBtn);

// Add fullscreen button for mobile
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
// Initial visibility: pause hidden, fullscreen hidden
mobilePauseBtn.style.display = 'none';
fullscreenBtn.style.display = 'none';

// ————— Menú de Inicio —————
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
      <button id='exit-btn'>Salir</button>
    </div>
  `;
  document.body.appendChild(menu);
  // Menu mode: hide pause, show fullscreen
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
      themeToggleBtn.textContent = 'Modo Oscuro';
    } else {
      document.body.classList.replace('theme-light', 'theme-dark');
      themeToggleBtn.textContent = 'Modo Claro';
    }
  };
  menu.querySelector('div').appendChild(themeToggleBtn);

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
      - Las esferas parpadean al ritmo de la música.<br>
      - Debes alcanzar la meta de puntos antes de que termine la canción.<br>
      - Al completar un nivel, verás tu tiempo y podrás avanzar.<br>
      - ¡Intenta superar tu récord en cada nivel!<br><br>
      <b>Controles:</b><br>
      - Mouse/touch: Haz clic o toca las esferas.<br>
      - ESC: Pausa/reanuda el juego.<br>
    `;
  };
  document.getElementById('exit-btn').onclick = () => window.close();

  // Ensure instructions panel scrolls and is placed correctly
  const howtoPanel = document.getElementById('howto-panel');
  howtoPanel.addEventListener('scroll', e => e.stopPropagation());
}

// Pause on device orientation change to prevent distortion
window.addEventListener('orientationchange', () => {
  if (playing && !isPaused) {
    showPauseMenu();
  }
});

showStartMenu(true);

// ————— Sincronización de audio y esferas —————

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
  // Toma la energía de los graves (por ejemplo, 40Hz a 250Hz)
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

// Llama setupAudioSync('assets/tu-cancion.mp3') para activar la sincronización con agudos
// Ejemplo: setupAudioSync('assets/mi-cancion.mp3');

canvas.addEventListener('click', (e) => {
  if (!playing) return;
  // Obtener posición del mouse relativa al canvas
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const my = (e.clientY - rect.top) * (canvas.height / rect.height);
  // Buscar la esfera más cercana primero
  let clickedIndex = -1;
  let minDist = Infinity;
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const dx = mx - (c.x + (c._floatX || 0));
    const dy = my - (c.y + c._floatY);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < c.r && dist < minDist) {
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

// --- Aparición de esferas sincronizada con el BPM de la música ---
let circleQueue = [];
let circleTimers = [];
let lastCircleTime = 0;
let bpm = 120; // Valor por defecto, puedes ajustar o detectar automáticamente
let spawnIntervalHandle = null;  // handle for continuous spawn
let hasScheduled = false;        // flag to avoid re-scheduling on resume
let maxCircles = 15;

function estimateBPM() {
  // Si quieres detección automática, puedes usar una librería externa o un valor fijo por canción
  // Aquí puedes personalizar el BPM por canción si lo sabes
  // Ejemplo simple:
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
  return 120; // default
}

function scheduleCirclesWithMusic() {
  // Limpia esferas y intervalos previos
  circles = [];
  if (spawnIntervalHandle) clearInterval(spawnIntervalHandle);
  const spawnIntervalMs = Math.max(150, (1000 - (level - 1) * 100) / 2);
  spawnIntervalHandle = setInterval(() => {
    if (circles.length >= maxCircles) {
      // Si ya hay demasiadas esferas, elimina la más antigua
      circles.shift();
    } else {
      const c = spawnCircle();
      circles.push(c);
    }
    // Aleatoriamente vuelve roja una esfera existente
    if (circles.length > 0 && Math.random() < 0.22) {
      const idx = Math.floor(Math.random() * circles.length);
      makeCircleRed(circles[idx]);
    }
  }, spawnIntervalMs);
}

// --- SCORE Y AVANCE DE NIVEL ---
let levelStartTime = null;

function startLevel() {
  circles = Array.from({length: 10}, spawnCircle);
  levelStartTime = Date.now();
  hasScheduled = false;  // reset scheduling for new level
  playSongForLevel(level);
}

function checkLevelUp() {
  const cfg = levelConfig[level-1];
  if (score >= cfg.points) {
    // Calcula tiempo y muestra panel de score
    const timeMs = Date.now() - levelStartTime;
    showScorePanel(timeMs);
    playing = false;
    if (audioElement) audioElement.pause();
  }
}

function showScorePanel(timeMs) {
  closeAllMenus();
  setTimeout(()=>{
  // --- Lógica de estrellas ---
  const secondsRaw = timeMs / 1000;
  const seconds = parseFloat(secondsRaw.toFixed(2));
  const thresholdThree = 15 + (level - 1) * 5;
  const thresholdTwo = 30 + (level - 1) * 5;
  const stars = seconds <= thresholdThree ? 3 : seconds <= thresholdTwo ? 2 : 1;

  // --- Panel visual ---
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
  // Menu mode: hide pause, show fullscreen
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
      themeToggleScore.textContent = 'Modo Oscuro';
    } else {
      document.body.classList.replace('theme-light', 'theme-dark');
      themeToggleScore.textContent = 'Modo Claro';
    }
  };
  scoreContainer.appendChild(themeToggleScore);

  // Botones de navegación
  document.getElementById('next-level-btn').onclick = () => {
    closeAllMenus(); panel.remove();
    if (level < levelSongs.length) { level++; score = 0; playing = true; startLevel(); gameLoop(); }
    else { alert('¡Felicidades! Completaste todos los niveles.'); showStartMenu(true); }
  };
  document.getElementById('restart-btn').onclick = () => { closeAllMenus(); panel.remove(); score = 0; playing = true; startLevel(); gameLoop(); };
  document.getElementById('menu-btn').onclick = () => { closeAllMenus(); panel.remove(); showStartMenu(true); };
},500)
}

// Función para cerrar todos los menús activos
function closeAllMenus() {
  if (menu) { menu.remove(); menu = null; }
  if (pauseMenu) { pauseMenu.remove(); pauseMenu = null; }
  const scorePanel = document.getElementById('score-panel');
  if (scorePanel) { scorePanel.remove(); }
  // Gameplay mode: show pause, hide fullscreen
  mobilePauseBtn.style.display = 'block';
  fullscreenBtn.style.display = 'none';
}

// Export functions for testing if module.exports is available
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    closeAllMenus,
    showStartMenu,
    showPauseMenu,
    showScorePanel
  };
}