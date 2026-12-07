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

export default { saveRecord, getRecord, getAllRecords };
