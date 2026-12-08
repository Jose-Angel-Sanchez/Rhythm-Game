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
      style: saved.style === 'lanes' ? 'lanes' : 'circles',
      skins: Array.isArray(saved.skins) ? saved.skins : ['default'],
      skin: typeof saved.skin === 'string' ? saved.skin : 'default',
      chests: Array.isArray(saved.chests) ? saved.chests.filter(Number.isFinite) : [],
      pets: Array.isArray(saved.pets) ? saved.pets : ['beat'],
      pet: typeof saved.pet === 'string' ? saved.pet : 'beat',
      upgrades: { shield: 0, battery: 0, magnet: 0, luck: 0, ...(saved.upgrades && typeof saved.upgrades === 'object' ? saved.upgrades : {}) },
      revives: Number(saved.revives) || 0,
      stats: saved.stats && typeof saved.stats === 'object' ? saved.stats : {},
      claimed: Array.isArray(saved.claimed) ? saved.claimed : [],
      bestGrade: saved.bestGrade && typeof saved.bestGrade === 'object' ? saved.bestGrade : {},
      challengeDay: typeof saved.challengeDay === 'string' ? saved.challengeDay : '',
    };
  } catch {
    return { total: 0, bestStars: {}, streak: 0, lastDaily: '', spent: 0, owned: [], spawn: 0, mode: 1, wins: 0, freeAt: 0, chests: [], style: 'circles', skins: ['default'], skin: 'default', pets: ['beat'], pet: 'beat', upgrades: { shield: 0, battery: 0, magnet: 0, luck: 0 }, revives: 0, stats: {}, claimed: [], bestGrade: {}, challengeDay: '' };
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    return;
  }
}

const PROFILE_KEY = 'rhythmGameProfile';

function getProfile() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? '{}') || {};
  } catch {
    saved = {};
  }
  return {
    schema: 1,
    id: typeof saved.id === 'string' ? saved.id : globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
    name: typeof saved.name === 'string' && saved.name.trim() ? saved.name.trim().slice(0, 20) : 'Jugador',
    avatar: typeof saved.avatar === 'string' && saved.avatar.startsWith('data:image/') ? saved.avatar : '',
    updatedAt: typeof saved.updatedAt === 'string' ? saved.updatedAt : '',
  };
}

function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...profile, schema: 1, updatedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

export default { saveRecord, getRecord, getAllRecords, getProgress, saveProgress, getProfile, saveProfile };
