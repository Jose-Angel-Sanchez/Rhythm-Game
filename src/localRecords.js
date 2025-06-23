// localRecords.js
// Utilidad para guardar y recuperar los mejores tiempos por nivel usando localStorage

const RECORDS_KEY = 'rhythmGameBestTimes';

function getRecords() {
  const raw = localStorage.getItem(RECORDS_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveRecord(level, timeMs) {
  const records = getRecords();
  if (!records[level] || timeMs < records[level]) {
    records[level] = timeMs;
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    return true;
  }
  return false; 
}

function getRecord(level) {
  const records = getRecords();
  return records[level] || null;
}

function getAllRecords() {
  return getRecords();
}

export default {
  saveRecord,
  getRecord,
  getAllRecords
};
