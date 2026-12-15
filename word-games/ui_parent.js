// ui_parent.js — 부모 페이지(보기 전용): 전체 세트 미리보기 + 진행/제한 관리 + TTS 점검.
import { isMediaImage, faceValues } from './logic.js';
import { emptyProgress, todayStr } from './storage.js';

export async function renderParent(root, ctx) {
  const cats = ctx.data;
  const sets = {};
  for (const cat of cats) {
    for (const sid of cat.sets) sets[sid] = await ctx.loadSet(sid);
  }
  const progress = ctx.loadProgress();

  root.innerHTML = `
    <div class="screen parent">
      <button class="back-btn" aria-label="뒤로">←</button>
      <h1 class="title">부모 페이지</h1>

      <h2>진행 / 하루 제한 (오늘: ${todayStr()})</h2>
      <div class="status"></div>
      <div class="controls">
        <button class="reset-today">오늘 제한 초기화</button>
        <button class="reset-all">전체 진행 초기화</button>
      </div>

      <h2>전체 세트</h2>
      <div class="catalog"></div>
    </div>`;

  // 진행 상태
  const status = root.querySelector('.status');
  cats.forEach((cat) => {
    const used = (progress.daily && progress.daily.date === todayStr() && progress.daily.counts[cat.id]) || 0;
    const done = ((progress.completed && progress.completed[cat.id]) || []).length;
    const p = document.createElement('p');
    p.textContent = `${cat.title}: 오늘 ${used}/6 세트, 수행 ${done}/${cat.sets.length}`;
    status.appendChild(p);
  });

  // 카탈로그
  const catalog = root.querySelector('.catalog');
  cats.forEach((cat) => {
    const h = document.createElement('h3');
    h.textContent = `${cat.icon} ${cat.title}`;
    catalog.appendChild(h);
    cat.sets.forEach((sid) => {
      const set = sets[sid];
      const row = document.createElement('div');
      row.className = 'set-row';
      const head = document.createElement('strong');
      head.textContent = `${set.title} (${set.items.length}문제)`;
      row.appendChild(head);
      set.items.forEach((item) => {
        const wrap = document.createElement('span');
        wrap.className = 'item-preview';
        if (set.gameType === 'add') {
          const sum = item.a + item.b;
          const a = item.blank === 'a' ? '?' : item.a;
          const b = item.blank === 'b' ? '?' : item.b;
          const s = item.blank === 'sum' ? '?' : sum;
          wrap.textContent = `${a} + ${b} = ${s}`;
          row.appendChild(wrap);
          return;
        }
        const faces = [];
        faceValues(item, 'image').forEach((v) => {
          faces.push(isMediaImage(v) ? `<img class="thumb" src="${v}" alt="" />` : `<span class="thumb">${v}</span>`);
        });
        if (faceValues(item, 'en').length) faces.push(`<span>${faceValues(item, 'en').join('/')}</span>`);
        if (faceValues(item, 'ko').length) faces.push(`<span>${faceValues(item, 'ko').join('/')}</span>`);
        wrap.innerHTML = faces.join(' · ');
        const tts = document.createElement('button');
        tts.className = 'tts-btn';
        tts.textContent = '🔊';
        tts.onclick = () => {
          ctx.audio.unlock();
          const langs = faceValues(item, 'en').length && faceValues(item, 'ko').length ? ['en', 'ko']
            : faceValues(item, 'en').length ? ['en'] : ['ko'];
          ctx.audio.sayLangs(item, langs);
        };
        wrap.appendChild(tts);
        row.appendChild(wrap);
      });
      catalog.appendChild(row);
    });
  });

  // 컨트롤
  root.querySelector('.reset-today').onclick = () => {
    const p = ctx.loadProgress();
    p.daily = { date: '', counts: {} };
    ctx.saveProgress(p);
    ctx.goParent();
  };
  root.querySelector('.reset-all').onclick = () => {
    ctx.saveProgress(emptyProgress());
    ctx.goParent();
  };
  root.querySelector('.back-btn').onclick = () => ctx.goHome();
}
