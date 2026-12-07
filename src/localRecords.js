const RECORDS_KEY = 'rhythmGameBestTimes';

function getAllRecords() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECORDS_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveRecord(level, timeMs) {
  const records = getAllRecords();
  if (records[level] && timeMs >= records[level]) return false;
  records[level] = timeMs;
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    return false;
  }
  return true;
}

function getRecord(level) {
  return getAllRecords()[level] ?? null;
}

const PROGRESS_KEY = 'rhythmGameProgress';

function getProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}');
    return {
      total: Number(saved.total) || 0,
      bestStars: saved.bestStars && typeof saved.bestStars === 'object' ? saved.bestStars : {},
      streak: Number(saved.streak) || 0,
      lastDaily: typeof saved.lastDaily === 'string' ? saved.lastDaily : '',
      spent: Number(saved.spent) || 0,
      owned: Array.isArray(saved.owned) ? saved.owned : [],
      spawn: Math.min(2, Number(saved.spawn) || 0),
      mode: Number.isInteger(saved.mode) ? saved.mode : 1,
      wins: Number(saved.wins) || 0,
      freeAt: Number(saved.freeAt) || 0,
    };
  } catch {
    return { total: 0, bestStars: {}, streak: 0, lastDaily: '', spent: 0, owned: [], spawn: 0, mode: 1, wins: 0, freeAt: 0 };
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    return;
  }
}

export default { saveRecord, getRecord, getAllRecords, getProgress, saveProgress };
