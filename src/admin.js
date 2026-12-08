import { LEVELS } from './logic.js';

const REPO = 'Jose-Angel-Sanchez/Rhythm-Game';
const TOKEN_KEY = 'rhythm-game-chart-editor-token';
const $ = (selector) => document.querySelector(selector);

const authPanel = $('#auth-panel');
const editor = $('#editor');
const tokenForm = $('#token-form');
const tokenInput = $('#token-input');
const clearTokenButton = $('#clear-token');
const levelSelect = $('#level-select');
const modeSelect = $('#mode-select');
const chartName = (level) => `${level.id}${modeSelect.value ? `.${modeSelect.value}` : ''}`;
const audio = $('#audio');
const playButton = $('#play-button');
const timeReadout = $('#time-readout');
const viewport = $('#timeline-viewport');
const canvas = $('#timeline');
const context = canvas.getContext('2d');
const zoomLabel = $('#zoom-label');
const bpmInput = $('#bpm-input');
const offsetInput = $('#offset-input');
const snapInput = $('#snap-input');
const noteEditor = $('#note-editor');
const noteType = $('#note-type');
const noteLength = $('#note-length');
const lengthField = $('#length-field');
const selectionLabel = $('#selection-label');
const undoButton = $('#undo-button');
const redoButton = $('#redo-button');
const deleteButton = $('#delete-button');
const copyButton = $('#copy-button');
const pasteButton = $('#paste-button');
const saveButton = $('#save-button');
const notice = $('#notice');

const state = {
  level: null,
  notes: [],
  peaks: null,
  duration: 0,
  pixelsPerSecond: 40,
  selectedId: null,
  range: null,
  clipboard: null,
  undo: [],
  redo: [],
  pointer: null,
  pendingHold: null,
  audioFallback: false,
};

let idSequence = 0;
let noticeTimer;

function makeId() {
  idSequence += 1;
  return `note-${Date.now()}-${idSequence}`;
}

function notify(message, type = '') {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.className = `notice ${type}`.trim();
  if (message) noticeTimer = setTimeout(() => { notice.textContent = ''; }, 9000);
}

function formatTime(seconds) {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.floor(safe / 60);
  const remainder = (safe % 60).toFixed(3).padStart(6, '0');
  return `${minutes}:${remainder}`;
}

function roundSeconds(value) {
  return Math.round(value * 1000) / 1000;
}

function snapshot() {
  return state.notes.map((note) => ({ t: note.t, type: note.type, ...(note.type === 'hold' ? { len: note.len } : {}) }));
}

function restore(notes) {
  state.notes = notes.map((note) => ({ ...note, id: makeId() })).sort((a, b) => a.t - b.t);
  state.selectedId = null;
  state.range = null;
  syncNoteEditor();
  drawTimeline();
}

function recordChange() {
  state.undo.push(snapshot());
  if (state.undo.length > 100) state.undo.shift();
  state.redo.length = 0;
  updateHistoryButtons();
}

function updateHistoryButtons() {
  undoButton.disabled = state.undo.length === 0;
  redoButton.disabled = state.redo.length === 0;
}

function undo() {
  if (!state.undo.length) return;
  state.redo.push(snapshot());
  restore(state.undo.pop());
  updateHistoryButtons();
}

function redo() {
  if (!state.redo.length) return;
  state.undo.push(snapshot());
  restore(state.redo.pop());
  updateHistoryButtons();
}

function getSelectedNote() {
  return state.notes.find((note) => note.id === state.selectedId) || null;
}

function snapTime(time) {
  const safeTime = Math.max(0, time);
  if (!snapInput.checked) return safeTime;
  const bpm = Number(bpmInput.value);
  const offset = Number(offsetInput.value);
  if (!(bpm > 0) || !Number.isFinite(offset)) return safeTime;
  const beat = 60 / bpm;
  return Math.max(0, offset + Math.round((safeTime - offset) / beat) * beat);
}

function setPlayhead(time) {
  if (!Number.isFinite(time)) return;
  audio.currentTime = Math.max(0, Math.min(state.duration || time, time));
  updateTimeReadout();
  drawTimeline();
}

function updateTimeReadout() {
  timeReadout.textContent = `${formatTime(audio.currentTime)} / ${formatTime(state.duration)}`;
  playButton.textContent = audio.paused ? 'Reproducir' : 'Pausar';
  playButton.setAttribute('aria-label', audio.paused ? 'Reproducir' : 'Pausar');
}

function syncNoteEditor() {
  const note = getSelectedNote();
  noteEditor.hidden = !note;
  if (!note) return;
  selectionLabel.textContent = `Nota · ${note.t.toFixed(3)} s`;
  noteType.value = note.type;
  lengthField.hidden = note.type !== 'hold';
  noteLength.value = note.type === 'hold' ? note.len.toFixed(3) : '0.800';
}

function chartData() {
  const notes = state.notes
    .map((note) => ({
      t: roundSeconds(note.t),
      type: note.type,
      ...(note.type === 'hold' ? { len: roundSeconds(note.len) } : {}),
    }))
    .sort((a, b) => a.t - b.t);
  return { version: 1, levelId: state.level.id, notes };
}

function serializeChart() {
  return `${JSON.stringify(chartData(), null, 2)}\n`;
}

function normalizeNotes(raw) {
  if (!Array.isArray(raw)) throw new Error('El campo "notes" debe ser una lista.');
  return raw.map((note, index) => {
    if (!note || !Number.isFinite(note.t) || note.t < 0 || !['tap', 'hold', 'bomb'].includes(note.type)) {
      throw new Error(`La nota ${index + 1} tiene datos inválidos.`);
    }
    if (note.type === 'hold' && (!Number.isFinite(note.len) || note.len <= 0)) {
      throw new Error(`La duración de la nota hold ${index + 1} no es válida.`);
    }
    return {
      id: makeId(),
      t: note.t,
      type: note.type,
      ...(note.type === 'hold' ? { len: note.len } : {}),
    };
  }).sort((a, b) => a.t - b.t);
}

async function loadChart(level) {
  const path = `assets/charts/${encodeURIComponent(chartName(level))}.json`;
  const mode = modeSelect.value;
  try {
    const response = await fetch(path, { cache: 'no-store' });
    if (state.level?.id !== level.id || modeSelect.value !== mode) return;
    if (response.status === 404) {
      state.notes = [];
      notify('No hay chart guardado para esta canción. Se inicia vacío.');
    } else {
      if (!response.ok) throw new Error(`No se pudo leer el chart (${response.status}).`);
      const data = await response.json();
      if (data.version !== 1 || data.levelId !== level.id) {
        throw new Error('El chart tiene una versión o un levelId incompatible.');
      }
      state.notes = normalizeNotes(data.notes);
      notify(`Chart cargado: ${state.notes.length} notas.`);
    }
  } catch (error) {
    if (state.level?.id !== level.id) return;
    state.notes = [];
    notify(`No se pudo cargar el chart: ${error.message}`, 'error');
  }
  state.selectedId = null;
  state.range = null;
  state.undo.length = 0;
  state.redo.length = 0;
  updateHistoryButtons();
  syncNoteEditor();
  drawTimeline();
}

async function loadPeaks(level) {
  const targetId = level.id;
  const audioContext = new AudioContext();
  try {
    let response = await fetch(`${level.song}.mp3`);
    if (!response.ok) response = await fetch(`${level.song}.ogg`);
    if (!response.ok) throw new Error(`No se pudo descargar el audio (${response.status}).`);
    const buffer = await audioContext.decodeAudioData(await response.arrayBuffer());
    if (state.level?.id !== targetId) return;
    state.duration = buffer.duration;
    const channel = buffer.getChannelData(0);
    const bins = Math.max(1, Math.ceil(buffer.duration * 12));
    const peaks = new Float32Array(bins);
    for (let bin = 0; bin < bins; bin += 1) {
      const start = Math.floor((bin / bins) * channel.length);
      const end = Math.max(start + 1, Math.floor(((bin + 1) / bins) * channel.length));
      let peak = 0;
      for (let index = start; index < end; index += 1) peak = Math.max(peak, Math.abs(channel[index]));
      peaks[bin] = peak;
    }
    state.peaks = peaks;
    if (audio.duration && Number.isFinite(audio.duration)) state.duration = audio.duration;
    updateTimeReadout();
    drawTimeline();
  } catch (error) {
    if (state.level?.id === targetId) {
      state.peaks = null;
      notify(`No se pudo dibujar la forma de onda: ${error.message}`, 'error');
      drawTimeline();
    }
  } finally {
    await audioContext.close();
  }
}

async function selectLevel(levelId) {
  const level = LEVELS.find((item) => item.id === levelId);
  if (!level) return;
  audio.pause();
  state.level = level;
  state.duration = 0;
  state.peaks = null;
  state.audioFallback = false;
  audio.src = `${level.song}.mp3`;
  audio.load();
  state.notes = [];
  state.selectedId = null;
  state.range = null;
  updateTimeReadout();
  drawTimeline();
  await Promise.all([loadChart(level), loadPeaks(level)]);
  if (state.level?.id !== level.id) return;
  state.duration = Number.isFinite(audio.duration) ? audio.duration : state.duration;
  updateTimeReadout();
  drawTimeline();
}

function setCanvasSize() {
  const width = Math.max(viewport.clientWidth, Math.ceil((state.duration || 60) * state.pixelsPerSecond));
  const height = 282;
  const ratio = window.devicePixelRatio || 1;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  zoomLabel.textContent = `${state.pixelsPerSecond} px/s`;
  drawTimeline(false);
}

function timeToX(time) {
  return time * state.pixelsPerSecond;
}

function xToTime(x) {
  return Math.max(0, x / state.pixelsPerSecond);
}

function drawTimeline(resize = true) {
  if (resize) {
    setCanvasSize();
    return;
  }
  const width = canvas.clientWidth || 1;
  const height = 282;
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#080c0e';
  context.fillRect(0, 0, width, height);

  const secondsPerMark = state.pixelsPerSecond >= 100 ? 1 : state.pixelsPerSecond >= 45 ? 2 : 5;
  context.font = '11px Segoe UI, Arial, sans-serif';
  context.textBaseline = 'middle';
  for (let second = 0; second <= width / state.pixelsPerSecond; second += secondsPerMark) {
    const x = timeToX(second);
    context.strokeStyle = '#2c383d';
    context.beginPath();
    context.moveTo(x, 26);
    context.lineTo(x, height);
    context.stroke();
    context.fillStyle = '#87969c';
    context.fillText(`${Math.floor(second / 60)}:${String(second % 60).padStart(2, '0')}`, x + 4, 13);
  }

  if (state.peaks?.length) {
    const sampleStep = state.duration / state.peaks.length;
    context.strokeStyle = '#3a9aa0';
    context.globalAlpha = 0.78;
    context.beginPath();
    for (let i = 0; i < state.peaks.length; i += 1) {
      const x = timeToX(i * sampleStep);
      const amplitude = state.peaks[i] * 66;
      context.moveTo(x, 141 - amplitude);
      context.lineTo(x, 141 + amplitude);
    }
    context.stroke();
    context.globalAlpha = 1;
  }

  if (snapInput.checked && Number(bpmInput.value) > 0) {
    const beat = 60 / Number(bpmInput.value);
    const offset = Math.max(0, Number(offsetInput.value) || 0);
    const spacing = beat * state.pixelsPerSecond;
    const stride = spacing < 8 ? Math.ceil(8 / spacing) : 1;
    for (let time = offset, index = 0; time * state.pixelsPerSecond < width; time += beat, index += 1) {
      if (index % stride) continue;
      const x = timeToX(time);
      context.strokeStyle = index % 4 === 0 ? '#334e53' : '#1d3033';
      context.beginPath();
      context.moveTo(x, 27);
      context.lineTo(x, height);
      context.stroke();
    }
  }

  context.fillStyle = '#11191c';
  context.fillRect(0, 184, width, 72);
  if (state.range) {
    const left = timeToX(Math.min(state.range.start, state.range.end));
    const right = timeToX(Math.max(state.range.start, state.range.end));
    context.fillStyle = 'rgba(77, 205, 215, 0.18)';
    context.fillRect(left, 27, Math.max(1, right - left), height - 27);
    context.strokeStyle = '#64d8df';
    context.strokeRect(left, 27, Math.max(1, right - left), height - 27);
  }

  for (const note of state.notes) {
    const x = timeToX(note.t);
    const selected = note.id === state.selectedId;
    const color = note.type === 'bomb' ? '#fb6f72' : note.type === 'hold' ? '#e5c16e' : '#64d8df';
    if (note.type === 'hold') {
      context.fillStyle = `${color}66`;
      context.fillRect(x, 211, Math.max(2, timeToX(note.len)), 9);
    }
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, 215, selected ? 8 : 6, 0, Math.PI * 2);
    context.fill();
    if (selected) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, 215, 11, 0, Math.PI * 2);
      context.stroke();
      context.lineWidth = 1;
    }
  }

  const cursorX = timeToX(audio.currentTime || 0);
  context.strokeStyle = '#f3f7f8';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(cursorX, 26);
  context.lineTo(cursorX, height);
  context.stroke();
  context.lineWidth = 1;
}

function noteAt(x, y) {
  if (y < 185 || y > 256) return null;
  let closest = null;
  let distance = 13;
  for (const note of state.notes) {
    const currentDistance = Math.abs(timeToX(note.t) - x);
    if (currentDistance < distance) {
      closest = note;
      distance = currentDistance;
    }
  }
  return closest;
}

function addNote(type, time = audio.currentTime, len = 0.8, shouldRecord = true) {
  if (!state.level) return null;
  if (shouldRecord) recordChange();
  const note = { id: makeId(), t: roundSeconds(snapTime(time)), type };
  if (type === 'hold') note.len = Math.max(0.05, roundSeconds(len));
  state.notes.push(note);
  state.notes.sort((a, b) => a.t - b.t);
  state.selectedId = note.id;
  state.range = null;
  syncNoteEditor();
  drawTimeline();
  return note;
}

function deleteSelection() {
  if (state.range) {
    const min = Math.min(state.range.start, state.range.end);
    const max = Math.max(state.range.start, state.range.end);
    recordChange();
    state.notes = state.notes.filter((note) => note.t < min || note.t > max);
    state.range = null;
  } else if (state.selectedId) {
    recordChange();
    state.notes = state.notes.filter((note) => note.id !== state.selectedId);
    state.selectedId = null;
  } else {
    return;
  }
  syncNoteEditor();
  drawTimeline();
}

function copyRange() {
  if (!state.range) {
    notify('Selecciona un rango con Shift + arrastrar antes de copiar.', 'error');
    return;
  }
  const min = Math.min(state.range.start, state.range.end);
  const max = Math.max(state.range.start, state.range.end);
  state.clipboard = state.notes
    .filter((note) => note.t >= min && note.t <= max)
    .map((note) => ({ t: note.t - min, type: note.type, ...(note.type === 'hold' ? { len: note.len } : {}) }));
  notify(`Rango copiado: ${state.clipboard.length} notas.`);
}

function pasteRange() {
  if (!state.clipboard?.length) {
    notify('No hay notas copiadas.', 'error');
    return;
  }
  const start = snapTime(audio.currentTime);
  recordChange();
  const pasted = state.clipboard.map((note) => ({
    id: makeId(),
    t: roundSeconds(snapTime(start + note.t)),
    type: note.type,
    ...(note.type === 'hold' ? { len: note.len } : {}),
  }));
  state.notes.push(...pasted);
  state.notes.sort((a, b) => a.t - b.t);
  state.selectedId = pasted[0].id;
  state.range = null;
  syncNoteEditor();
  drawTimeline();
}

function zoom(factor, anchorX = viewport.scrollLeft + viewport.clientWidth / 2) {
  const anchorTime = anchorX / state.pixelsPerSecond;
  state.pixelsPerSecond = Math.max(8, Math.min(240, Math.round(state.pixelsPerSecond * factor)));
  setCanvasSize();
  viewport.scrollLeft = Math.max(0, anchorTime * state.pixelsPerSecond - (anchorX - viewport.scrollLeft));
}

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const time = xToTime(x);
  canvas.focus();
  canvas.setPointerCapture(event.pointerId);
  if (event.shiftKey) {
    state.pointer = { kind: 'range', start: time };
    state.range = { start: time, end: time };
    state.selectedId = null;
    syncNoteEditor();
  } else if (y <= 27) {
    state.pointer = { kind: 'seek' };
    setPlayhead(time);
  } else {
    const note = noteAt(x, y);
    if (note) {
      state.selectedId = note.id;
      state.range = null;
      state.pointer = { kind: 'note', id: note.id, startX: x, startT: note.t, moved: false };
      syncNoteEditor();
    } else {
      state.pointer = { kind: 'seek' };
      state.selectedId = null;
      state.range = null;
      setPlayhead(time);
      syncNoteEditor();
    }
  }
  drawTimeline();
});

canvas.addEventListener('pointermove', (event) => {
  if (!state.pointer) return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const time = xToTime(x);
  if (state.pointer.kind === 'range') {
    state.range.end = time;
  } else if (state.pointer.kind === 'note') {
    const delta = x - state.pointer.startX;
    if (!state.pointer.moved && Math.abs(delta) > 3) {
      recordChange();
      state.pointer.moved = true;
    }
    if (state.pointer.moved) {
      const note = state.notes.find((item) => item.id === state.pointer.id);
      if (note) {
        note.t = roundSeconds(snapTime(Math.max(0, state.pointer.startT + delta / state.pixelsPerSecond)));
        state.notes.sort((a, b) => a.t - b.t);
        selectionLabel.textContent = `Nota · ${note.t.toFixed(3)} s`;
      }
    }
  } else if (state.pointer.kind === 'seek') {
    setPlayhead(time);
  }
  drawTimeline();
});

canvas.addEventListener('pointerup', () => {
  state.pointer = null;
  syncNoteEditor();
  drawTimeline();
});

canvas.addEventListener('pointercancel', () => {
  state.pointer = null;
  syncNoteEditor();
  drawTimeline();
});

viewport.addEventListener('wheel', (event) => {
  event.preventDefault();
  const localX = event.clientX - viewport.getBoundingClientRect().left;
  zoom(event.deltaY < 0 ? 1.15 : 1 / 1.15, viewport.scrollLeft + localX);
}, { passive: false });

$('#zoom-in').addEventListener('click', () => zoom(1.25));
$('#zoom-out').addEventListener('click', () => zoom(1 / 1.25));
$('#undo-button').addEventListener('click', undo);
$('#redo-button').addEventListener('click', redo);
$('#delete-button').addEventListener('click', deleteSelection);
$('#copy-button').addEventListener('click', copyRange);
$('#paste-button').addEventListener('click', pasteRange);

noteType.addEventListener('change', () => {
  const note = getSelectedNote();
  if (!note) return;
  recordChange();
  note.type = noteType.value;
  if (note.type === 'hold') note.len = Math.max(0.05, Number(note.len) || 0.8);
  else delete note.len;
  syncNoteEditor();
  drawTimeline();
});

noteLength.addEventListener('change', () => {
  const note = getSelectedNote();
  if (!note || note.type !== 'hold') return;
  const value = Number(noteLength.value);
  if (!Number.isFinite(value) || value <= 0) {
    notify('La duración debe ser mayor que cero.', 'error');
    syncNoteEditor();
    return;
  }
  recordChange();
  note.len = roundSeconds(value);
  syncNoteEditor();
  drawTimeline();
});

playButton.addEventListener('click', async () => {
  if (audio.paused) {
    try {
      await audio.play();
    } catch (error) {
      notify(`No se pudo reproducir el audio: ${error.message}`, 'error');
    }
  } else {
    audio.pause();
  }
  updateTimeReadout();
});

audio.addEventListener('timeupdate', () => {
  updateTimeReadout();
  drawTimeline();
});

audio.addEventListener('loadedmetadata', () => {
  if (Number.isFinite(audio.duration)) state.duration = audio.duration;
  updateTimeReadout();
  drawTimeline();
});

audio.addEventListener('error', () => {
  if (!state.level || state.audioFallback) {
    if (state.level) notify('No se pudo cargar el audio de esta canción.', 'error');
    return;
  }
  state.audioFallback = true;
  audio.src = `${state.level.song}.ogg`;
  audio.load();
});

bpmInput.addEventListener('input', () => drawTimeline());
offsetInput.addEventListener('input', () => drawTimeline());
snapInput.addEventListener('change', () => drawTimeline());

document.addEventListener('keydown', (event) => {
  const target = event.target;
  const editingField = target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
  if (editingField) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
    event.preventDefault();
    redo();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c' && state.range) {
    event.preventDefault();
    copyRange();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'v' && state.clipboard) {
    event.preventDefault();
    pasteRange();
    return;
  }
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault();
    deleteSelection();
    return;
  }
  if (event.code === 'Space') {
    event.preventDefault();
    playButton.click();
    return;
  }
  if (event.repeat || !state.level) return;
  const key = event.key.toLowerCase();
  if (key === 't' || key === 'j') addNote('tap');
  if (key === 'b') addNote('bomb');
  if (key === 'h') {
    const note = addNote('hold', audio.currentTime, 0.05);
    if (note) state.pendingHold = note.id;
  }
});

document.addEventListener('keyup', (event) => {
  if (event.key.toLowerCase() !== 'h' || !state.pendingHold) return;
  const note = state.notes.find((item) => item.id === state.pendingHold);
  if (note) {
    const end = snapTime(audio.currentTime);
    note.len = Math.max(0.05, roundSeconds(end - note.t));
    syncNoteEditor();
    drawTimeline();
  }
  state.pendingHold = null;
});

window.addEventListener('blur', () => {
  if (!state.pendingHold) return;
  const note = state.notes.find((item) => item.id === state.pendingHold);
  if (note) {
    note.len = Math.max(0.05, roundSeconds(snapTime(audio.currentTime) - note.t));
    syncNoteEditor();
    drawTimeline();
  }
  state.pendingHold = null;
});

function encodeBase64Utf8(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

async function githubRequest(url, options) {
  return fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${sessionStorage.getItem(TOKEN_KEY)}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
  });
}

function explainGithubError(status, message) {
  if (status === 401 || status === 403) {
    return `GitHub respondió ${status}. Verifica que el token sea válido y tenga Contents: read and write en ${REPO}.`;
  }
  return `GitHub respondió ${status}: ${message || 'No se pudo guardar el archivo.'}`;
}

async function saveToGithub() {
  if (!state.level) return;
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) {
    editor.hidden = true;
    authPanel.hidden = false;
    clearTokenButton.hidden = true;
    notify('Introduce de nuevo el token de GitHub.', 'error');
    return;
  }
  saveButton.disabled = true;
  try {
    const path = `assets/charts/${chartName(state.level)}.json`;
    const apiUrl = `https://api.github.com/repos/${REPO}/contents/${path}`;
    const existing = await githubRequest(`${apiUrl}?ref=main`, { method: 'GET' });
    let sha;
    if (existing.ok) {
      const data = await existing.json();
      sha = data.sha;
    } else if (existing.status !== 404) {
      let detail = '';
      try { detail = (await existing.json()).message || ''; } catch {}
      throw new Error(explainGithubError(existing.status, detail));
    }

    const payload = {
      message: `Update chart for ${chartName(state.level)}`,
      content: encodeBase64Utf8(serializeChart()),
      branch: 'main',
      ...(sha ? { sha } : {}),
    };
    const response = await githubRequest(apiUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(explainGithubError(response.status, result.message));
    const commitUrl = result.commit?.html_url;
    notify(`Chart guardado en GitHub.${commitUrl ? ` Commit: ${commitUrl}` : ''}`, 'success');
  } catch (error) {
    notify(error.message || 'No se pudo guardar en GitHub.', 'error');
  } finally {
    saveButton.disabled = false;
  }
}

saveButton.addEventListener('click', saveToGithub);

$('#download-button').addEventListener('click', () => {
  if (!state.level) return;
  const blob = new Blob([serializeChart()], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${chartName(state.level)}.json`;
  link.click();
  URL.revokeObjectURL(url);
});

levelSelect.addEventListener('change', () => selectLevel(levelSelect.value));
modeSelect.addEventListener('change', () => {
  if (state.level) loadChart(state.level);
});

tokenForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const token = tokenInput.value.trim();
  if (!token) return;
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    tokenInput.value = '';
    authPanel.hidden = true;
    editor.hidden = false;
    clearTokenButton.hidden = false;
    selectLevel(levelSelect.value);
    notify('Token disponible solo durante esta sesión.');
  } catch (error) {
    notify(`No se pudo guardar el token en sessionStorage: ${error.message}`, 'error');
  }
});

clearTokenButton.addEventListener('click', () => {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    audio.pause();
    editor.hidden = true;
    authPanel.hidden = false;
    clearTokenButton.hidden = true;
    notify('Token borrado de esta sesión.', 'success');
  } catch (error) {
    notify(`No se pudo borrar el token: ${error.message}`, 'error');
  }
});

for (const level of LEVELS) {
  const option = document.createElement('option');
  option.value = level.id;
  option.textContent = `${level.number}. ${level.difficulty} (${level.id})`;
  levelSelect.append(option);
}

window.addEventListener('resize', () => drawTimeline());

let storedToken = null;
try {
  storedToken = sessionStorage.getItem(TOKEN_KEY);
  if (storedToken) {
    authPanel.hidden = true;
    editor.hidden = false;
    clearTokenButton.hidden = false;
  }
} catch (error) {
  notify(`No se pudo acceder a sessionStorage: ${error.message}`, 'error');
}

if (storedToken) selectLevel(levelSelect.value);
