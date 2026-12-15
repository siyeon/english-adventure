// ui_home.js — 홈(카테고리 선택) + 카테고리(세트 진행 길).
import { setStates, remainingToday, applyDailyLimit, isMediaImage } from './logic.js';
import { todayStr } from './storage.js';

export function renderHome(root, ctx) {
  root.innerHTML = `
    <div class="screen home">
      <h1 class="title">오늘 뭐 할까?</h1>
      <div class="cat-grid"></div>
      <button class="parent-btn" aria-label="부모 페이지">🔒</button>
    </div>`;
  const grid = root.querySelector('.cat-grid');
  ctx.data.forEach((cat) => {
    const btn = document.createElement('button');
    btn.className = 'cat-btn';
    btn.innerHTML = isMediaImage(cat.icon)
      ? `<img class="cat-icon" src="${cat.icon}" alt="${cat.title}" />`
      : `<span class="cat-icon">${cat.icon}</span><span class="cat-name">${cat.title}</span>`;
    btn.onclick = () => {
      ctx.audio.unlock();
      ctx.goCategory(cat.id);
    };
    grid.appendChild(btn);
  });
  root.querySelector('.parent-btn').onclick = () => ctx.goParent();
}

export function renderCategory(root, ctx, catId) {
  const cat = ctx.data.find((c) => c.id === catId);
  const progress = ctx.loadProgress();
  const completed = (progress.completed && progress.completed[catId]) || [];
  const remaining = remainingToday(progress, catId, todayStr());
  const states = applyDailyLimit(setStates(cat.sets, completed), remaining);

  const heading = isMediaImage(cat.icon)
    ? `<img class="cat-heading" src="${cat.icon}" alt="${cat.title}" />`
    : `<h1 class="title">${cat.title}</h1>`;
  root.innerHTML = `
    <div class="screen category">
      <button class="back-btn" aria-label="뒤로">←</button>
      ${heading}
      <div class="set-path"></div>
      <p class="limit-msg"></p>
    </div>`;
  const path = root.querySelector('.set-path');
  states.forEach((s, i) => {
    const el = document.createElement('button');
    el.className = `set-node ${s.state}`;
    const icon = s.state === 'done' ? '✅' : s.state === 'current' ? '✨' : '🔒';
    el.innerHTML = `<span class="set-icon">${icon}</span><span class="set-num">${i + 1}</span>`;
    if (s.state === 'current') {
      el.onclick = () => {
        ctx.audio.unlock();
        ctx.goPlay(catId, s.id);
      };
    } else if (s.state === 'done') {
      el.onclick = () => askReplay(s.id);
    }
    path.appendChild(el);
  });
  if (remaining <= 0) {
    root.querySelector('.limit-msg').textContent = '오늘은 충분히 했어요. 내일 또 하자! 🌙';
  }
  root.querySelector('.back-btn').onclick = () => ctx.goHome();

  // 수행한 세트 재플레이: 확인 후 다시 하기
  function askReplay(setId) {
    ctx.audio.unlock();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal">
        <p class="modal-title">다시 할래요?</p>
        <div class="modal-btns">
          <button class="modal-yes" aria-label="예">▶️</button>
          <button class="modal-no" aria-label="아니요">❌</button>
        </div>
      </div>`;
    ctx.audio.speak('다시 할래요?', 'ko-KR'); // 물음 읽어주기
    backdrop.querySelector('.modal-yes').onclick = () => {
      ctx.audio.unlock();
      ctx.goPlay(catId, setId);
    };
    backdrop.querySelector('.modal-no').onclick = () => backdrop.remove();
    backdrop.onclick = (e) => { if (e.target === backdrop) backdrop.remove(); };
    root.appendChild(backdrop);
  }
}
