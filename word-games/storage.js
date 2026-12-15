// storage.js — 진행 상태 localStorage 저장/로드.
const KEY = window.EA.key('word-games');

export function emptyProgress() {
  return { completed: {}, daily: { date: '', counts: {} } };
}

export function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

// 로컬 날짜 'YYYY-MM-DD' (UTC 아님 — 자정 경계가 사용자 기준이 되도록).
export function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
