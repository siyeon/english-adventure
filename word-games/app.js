// app.js — 부트스트랩 + 라우팅.
import { loadProgress, saveProgress } from './storage.js';
import * as audio from './audio.js?v=11';
import { renderHome, renderCategory } from './ui_home.js';
import { renderPlay } from './ui_play.js';
import { renderParent } from './ui_parent.js';

const root = document.getElementById('app');
let DATA = null;
const setCache = {};

async function loadIndex() {
  const res = await fetch('data/index.json');
  DATA = await res.json();
}

async function loadSet(setId) {
  if (setCache[setId]) return setCache[setId];
  const res = await fetch(`data/sets/${setId}.json`);
  const data = await res.json();
  setCache[setId] = data;
  return data;
}

const ctx = {
  get data() {
    return DATA;
  },
  loadSet,
  audio,
  loadProgress,
  saveProgress,
  goHome: () => renderHome(root, ctx),
  goCategory: (catId) => renderCategory(root, ctx, catId),
  goPlay: (catId, setId) =>
    Promise.resolve(renderPlay(root, ctx, catId, setId)).catch((e) => {
      root.innerHTML = `<div class="screen"><p style="color:#c00">불러오기 실패: ${e.message}</p></div>`;
    }),
  goParent: () => {const a=6+Math.floor(Math.random()*4),b=6+Math.floor(Math.random()*4);if(prompt(`부모님 확인: ${a} × ${b} = ?`)!==String(a*b))return;return Promise.resolve(renderParent(root, ctx)).catch((e) => {
      root.innerHTML = `<div class="screen"><p style="color:#c00">불러오기 실패: ${e.message}</p></div>`;
    });},
};

(async function main() {
  try {
    await loadIndex();
    const q = new URLSearchParams(location.search);
    const cat = DATA.find(c => c.id === q.get('category'));
    const set = q.get('set');
    if (cat && set && cat.sets.some(s => (typeof s === 'string' ? s : s.id) === set)) {
      const practice = {...ctx, loadProgress: () => {try{return JSON.parse(localStorage.getItem(EA.key('word-practice'))) || {completed:{},daily:{date:'',counts:{}}}}catch{return {completed:{},daily:{date:'',counts:{}}}}}, saveProgress: p => EA.set('word-practice',p), goCategory: () => {location.href=EA.link('../index.html#phonics')}};
      root.innerHTML = '<div class="screen"><h1>Word practice</h1><button id="practice-start" class="cat-btn">▶ 연습 시작</button></div>';
      document.getElementById('practice-start').onclick = () => {audio.unlock();renderPlay(root, practice, cat.id, set).catch(e=>{root.textContent=e.message;});};
    } else if (cat) ctx.goCategory(cat.id); else ctx.goHome();
  } catch (e) {
    root.innerHTML = `<div class="screen"><p style="color:#c00">데이터를 불러오지 못했어요: ${e.message}</p></div>`;
  }
})();
