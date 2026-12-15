// ui_play.js — triple-match + 스펠링. 매 문제 랜덤 방향 선택 후 출제.
import {
  shuffle, resolveChoiceCount, isMediaImage, shouldHint,
  pickDirection, buildFaceChoices, faceValues, buildSpellTiles, buildAddChoices, recordSetCompletion,
} from './logic.js';
import { todayStr } from './storage.js';

const SPELL_DECOYS = 2;
const SPELL_MAX_TILES = 7;
const SPELL_HINT = 3;

const BLOCK_COLORS = ['🟥', '🟧', '🟨', '🟩', '🟦', '🟪', '🟫', '⬛', '⬜'];
function renderBlocks(n) {
  let s = '';
  for (let i = 0; i < n; i += 1) s += BLOCK_COLORS[Math.floor(Math.random() * BLOCK_COLORS.length)];
  return `<span class="blocks">${s}</span>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function renderFace(value, size) {
  if (isMediaImage(value)) return `<img class="media ${size}" src="${value}" alt="" />`;
  return `<span class="media emoji ${size}">${escapeHtml(value)}</span>`;
}
function renderLetter(ch) {
  if (/^[a-z]$/i.test(ch)) return `<img class="letter" src="assets/img/alpha/${ch.toLowerCase()}.png" alt="${escapeHtml(ch)}" />`;
  return `<span class="letter-text">${escapeHtml(ch)}</span>`;
}
function renderEnWord(word) {
  return `<span class="en-word">${String(word).split('').map(renderLetter).join('')}</span>`;
}
function shakeOnce(el) {
  el.classList.remove('shake');
  void el.offsetWidth; // 리플로우로 애니메이션 재시작
  el.classList.add('shake');
}

export async function renderPlay(root, ctx, catId, setId) {
  const set = await ctx.loadSet(setId);
  const enAsImage = set.category !== 'numberblocks';
  const order = shuffle(set.items);
  let idx = 0;
  renderQuestion();

  function advance() { idx += 1; renderQuestion(); }
  function header() {
    return `<button class="back-btn" aria-label="뒤로">←</button><div class="progress">${idx + 1} / ${order.length}</div>`;
  }

  function renderQuestion() {
    if (idx >= order.length) return finish();
    const item = order[idx];
    if (set.gameType === 'add') return renderAdd(item);
    const dir = pickDirection(item, set.directions, set.items);
    if (!dir) return advance();
    if (dir.answer === 'spell') return renderSpell(item);
    return renderMatch(item, dir);
  }

  function renderMatch(item, dir) {
    const count = resolveChoiceCount(item, set.defaults);
    const choices = buildFaceChoices(item, set.items, dir.answer, count);
    let wrong = 0;

    root.innerHTML = `<div class="screen play">${header()}<div class="prompt"></div><div class="choices"></div></div>`;
    root.querySelector('.back-btn').onclick = () => ctx.goCategory(catId);
    const promptEl = root.querySelector('.prompt');
    const choicesEl = root.querySelector('.choices');

    if (dir.prompt === 'audio') {
      promptEl.innerHTML = `<button class="speak-btn big-speak" aria-label="다시 듣기">🔊</button>`;
    } else {
      const pv = faceValues(item, dir.prompt);
      const shown = pv[Math.floor(Math.random() * pv.length)];
      const html = (dir.prompt === 'en' && enAsImage) ? renderEnWord(shown) : renderFace(shown, 'big');
      promptEl.innerHTML = html + `<button class="speak-btn" aria-label="다시 듣기">🔊</button>`;
    }
    promptEl.querySelector('.speak-btn').onclick = () => ctx.audio.sayLangs(item, dir.say);
    ctx.audio.sayLangs(item, dir.say);

    choices.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'choice';
      if (dir.answer === 'image') b.innerHTML = renderFace(c.value, 'choice');
      else if (dir.answer === 'en' && enAsImage) b.innerHTML = renderEnWord(c.value);
      else b.innerHTML = `<span class="choice-text">${escapeHtml(c.value)}</span>`;
      b.onclick = () => onChoice(b, c);
      choicesEl.appendChild(b);
    });

    function onChoice(btn, choice) {
      if (choice.correct) {
        btn.classList.add('correct');
        choicesEl.querySelectorAll('.choice').forEach((b) => (b.disabled = true));
        ctx.audio.chime();
        setTimeout(advance, 2000);
      } else {
        if (dir.answer !== 'image') ctx.audio.speak(choice.value);
        btn.classList.add('wrong');
        btn.disabled = true;
        wrong += 1;
        if (shouldHint(wrong)) {
          choicesEl.querySelectorAll('.choice').forEach((b, i) => { if (choices[i].correct) b.classList.add('hint'); });
        }
      }
    }
  }

  function renderSpell(item) {
    const word = faceValues(item, 'en')[0].toLowerCase();
    const image = faceValues(item, 'image')[0];
    const tiles = buildSpellTiles(word, SPELL_DECOYS, SPELL_MAX_TILES);
    const slots = new Array(word.length).fill(null); // 각 자리: null 또는 { ch, ti }
    const used = new Set(); // 사용된 타일 인덱스
    let wrongFull = 0;
    let hintOn = false;
    let locked = false;

    root.innerHTML = `<div class="screen play spell">${header()}<div class="prompt"></div><div class="blanks"></div><div class="tiles"></div></div>`;
    root.querySelector('.back-btn').onclick = () => ctx.goCategory(catId);
    const promptEl = root.querySelector('.prompt');
    const blanksEl = root.querySelector('.blanks');
    const tilesEl = root.querySelector('.tiles');

    promptEl.innerHTML = renderFace(image, 'big') + `<button class="speak-btn" aria-label="다시 듣기">🔊</button>`;
    promptEl.querySelector('.speak-btn').onclick = () => ctx.audio.sayLangs(item, ['en']);
    ctx.audio.sayLangs(item, ['en']);

    function draw() {
      blanksEl.innerHTML = '';
      slots.forEach((p, i) => {
        const slot = document.createElement('button');
        slot.className = 'blank' + (p ? ' filled' : '');
        slot.innerHTML = p ? renderLetter(p.ch) : '';
        if (p && !locked) slot.onclick = () => { used.delete(p.ti); slots[i] = null; draw(); };
        blanksEl.appendChild(slot);
      });
      tilesEl.innerHTML = '';
      tiles.forEach((ch, ti) => {
        const t = document.createElement('button');
        const isHint = hintOn && word.includes(ch) && !used.has(ti);
        t.className = 'tile' + (used.has(ti) ? ' used' : '') + (isHint ? ' hint' : '');
        t.innerHTML = renderLetter(ch);
        t.disabled = used.has(ti) || locked;
        t.onclick = () => {
          const pos = slots.indexOf(null); // 가장 왼쪽 빈칸
          if (used.has(ti) || pos === -1) return;
          used.add(ti);
          slots[pos] = { ch, ti };
          check();
        };
        tilesEl.appendChild(t);
      });
    }

    function check() {
      if (slots.some((s) => !s)) return draw(); // 아직 다 안 참
      if (slots.map((s) => s.ch).join('') === word) {
        locked = true;
        draw();
        ctx.audio.chime();
        setTimeout(advance, 2000);
      } else {
        wrongFull += 1;
        if (wrongFull >= SPELL_HINT) hintOn = true;
        // 틀린 자리만 다시 빈칸으로(맞은 글자는 유지)
        slots.forEach((s, i) => {
          if (s.ch !== word[i]) { used.delete(s.ti); slots[i] = null; }
        });
        draw();
        shakeOnce(blanksEl);
      }
    }

    draw();
  }

  function speakEquation(a, b, sum, blank) {
    const ko = `${blank === 'a' ? '몇' : a} 더하기 ${blank === 'b' ? '몇' : b} 는 ${blank === 'sum' ? '몇' : sum}?`;
    const en = `${blank === 'a' ? 'what' : a} plus ${blank === 'b' ? 'what' : b} equals ${blank === 'sum' ? 'what' : sum}?`;
    if (Math.random() < 0.5) ctx.audio.speak(ko, 'ko-KR');
    else ctx.audio.speak(en, 'en-US');
  }

  function renderAdd(item) {
    const a = item.a;
    const b = item.b;
    const sum = a + b;
    const blank = item.blank;
    const answer = blank === 'sum' ? sum : blank === 'a' ? a : b;
    const count = resolveChoiceCount(item, set.defaults);
    const choices = buildAddChoices(answer, count);
    let wrong = 0;

    const cell = (val, isBlank) => (isBlank
      ? '<span class="add-q">?</span>'
      : `<span class="add-cell"><span class="add-num">${val}</span>${renderBlocks(val)}</span>`);

    root.innerHTML = `<div class="screen play add">${header()}
      <div class="equation">
        ${cell(a, blank === 'a')}<span class="op">＋</span>${cell(b, blank === 'b')}<span class="op">＝</span>${cell(sum, blank === 'sum')}
        <button class="speak-btn" aria-label="다시 듣기">🔊</button>
      </div>
      <div class="choices"></div></div>`;
    root.querySelector('.back-btn').onclick = () => ctx.goCategory(catId);
    const choicesEl = root.querySelector('.choices');
    root.querySelector('.speak-btn').onclick = () => speakEquation(a, b, sum, blank);
    speakEquation(a, b, sum, blank);

    choices.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'choice';
      btn.innerHTML = `<span class="choice-text">${c.value}</span>`;
      btn.onclick = () => {
        if (c.correct) {
          btn.classList.add('correct');
          choicesEl.querySelectorAll('.choice').forEach((x) => (x.disabled = true));
          ctx.audio.chime();
          setTimeout(advance, 2000);
        } else {
          ctx.audio.speak(c.value); // 틀린 숫자 읽기
          btn.classList.add('wrong');
          btn.disabled = true;
          wrong += 1;
          if (shouldHint(wrong)) {
            choicesEl.querySelectorAll('.choice').forEach((x, i) => { if (choices[i].correct) x.classList.add('hint'); });
          }
        }
      };
      choicesEl.appendChild(btn);
    });
  }

  function finish() {
    const nextProgress = recordSetCompletion(ctx.loadProgress(), catId, setId, todayStr());
    ctx.saveProgress(nextProgress);
    root.innerHTML = `<div class="screen celebrate"><div class="confetti">🎉</div><h1 class="title">Very Good!</h1><button class="home-btn">계속하기</button></div>`;
    ctx.audio.praise();
    root.querySelector('.home-btn').onclick = () => ctx.goCategory(catId);
  }
}
