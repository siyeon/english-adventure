// logic.js — 순수 게임 로직. app(브라우저)과 tests(node) 양쪽에서 import.

// media 값이 이미지 경로인지(=이모지/텍스트가 아닌지) 판별.
export function isMediaImage(media) {
  if (typeof media !== 'string') return false;
  return /\.(png|jpe?g|gif|webp|svg)$/i.test(media.trim());
}

// 문제별 보기 수 해석. item.choices → defaults.choices → 3.
export function resolveChoiceCount(item, defaults = {}) {
  if (item.choices != null) return item.choices;
  if (defaults.choices != null) return defaults.choices;
  return 3;
}

// 결정적 Fisher-Yates 셔플. rng()는 [0,1) 반환. 새 배열 반환(원본 불변).
export function shuffle(array, rng = Math.random) {
  const a = array.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 같은 문제에서 5회 이상 틀리면 정답 보기에 힌트를 준다.
export function shouldHint(wrongCount) {
  return wrongCount >= 5;
}

// 카테고리의 순서 있는 세트 id들과 완료한 id 집합으로 각 세트 상태를 계산.
export function setStates(setIds, completedIds) {
  const completed = new Set(completedIds);
  let currentAssigned = false;
  return setIds.map((id) => {
    if (completed.has(id)) return { id, state: 'done' };
    if (!currentAssigned) {
      currentAssigned = true;
      return { id, state: 'current' };
    }
    return { id, state: 'locked' };
  });
}

// 오늘 해당 카테고리에서 더 풀 수 있는 세트 수. 날짜가 바뀌면 카운트 리셋.
export function remainingToday(progress, categoryId, today, limit = 6) {
  const daily = progress.daily || {};
  const counts = daily.date === today ? daily.counts || {} : {};
  const used = counts[categoryId] || 0;
  return Math.max(0, limit - used);
}

// 세트 완료 기록 + 오늘 카운트 증가. 새 progress 객체 반환(원본 불변).
export function recordSetCompletion(progress, categoryId, setId, today) {
  const sameDay = progress.daily && progress.daily.date === today;
  const alreadyDone = ((progress.completed || {})[categoryId] || []).includes(setId);
  const next = {
    completed: { ...(progress.completed || {}) },
    daily: { date: today, counts: { ...(sameDay ? progress.daily.counts : {}) } },
  };
  const list = new Set(next.completed[categoryId] || []);
  list.add(setId);
  next.completed[categoryId] = Array.from(list);
  // 재플레이(이미 완료한 세트)는 하루 제한 카운트를 소진하지 않음
  if (!alreadyDone) {
    next.daily.counts[categoryId] = (next.daily.counts[categoryId] || 0) + 1;
  }
  return next;
}

// 하루 제한 적용: 남은 수가 0이면 'current' 세트를 'limit'(잠금+안내)으로 바꾼다.
export function applyDailyLimit(states, remaining) {
  if (remaining > 0) return states;
  return states.map((s) => (s.state === 'current' ? { ...s, state: 'limit' } : s));
}

// 얼굴 값을 배열로 정규화. 문자열→[문자열], 배열→빈값 제거, 없음/빈문자열→[].
export function faceValues(item, face) {
  const v = item[face];
  if (v == null || v === '') return [];
  return (Array.isArray(v) ? v : [v]).filter((x) => x != null && x !== '');
}

// 이 아이템에서 출제 가능한 방향만 추린다.
// 조건: prompt 얼굴 값 존재(audio면 say 언어 얼굴 중 하나 존재) + answer 얼굴 값 존재 + 같은 pool에 오답 후보 1개 이상.
export function usableDirections(item, directions, pool) {
  return directions.filter((d) => {
    if (d.answer === 'spell') {
      return faceValues(item, 'en').length > 0 && faceValues(item, 'image').length > 0;
    }
    if (d.prompt === 'audio') {
      if (!(d.say || []).some((lang) => faceValues(item, lang).length)) return false;
    } else if (!faceValues(item, d.prompt).length) {
      return false;
    }
    const correct = new Set(faceValues(item, d.answer));
    if (!correct.size) return false;
    return pool.some((p) => p !== item && faceValues(p, d.answer).some((v) => !correct.has(v)));
  });
}

// 출제 가능한 방향 중 랜덤 하나. 없으면 null.
export function pickDirection(item, directions, pool, rng = Math.random) {
  const usable = usableDirections(item, directions, pool);
  if (!usable.length) return null;
  return usable[Math.floor(rng() * usable.length)];
}

// 보기 구성. 정답 아이템의 answer 얼굴 값 전부가 정답, 나머지는 다른 아이템들의 값으로 채움. 셔플 반환.
export function buildFaceChoices(item, pool, answerFace, count, rng = Math.random) {
  const correctValues = faceValues(item, answerFace);
  const seen = new Set(correctValues);
  const distractorPool = [];
  for (const p of pool) {
    if (p === item) continue;
    for (const v of faceValues(p, answerFace)) {
      if (!seen.has(v)) { distractorPool.push(v); seen.add(v); }
    }
  }
  const need = Math.max(0, count - correctValues.length);
  const distractors = shuffle(distractorPool, rng).slice(0, need);
  const all = correctValues.map((v) => ({ value: v, correct: true }))
    .concat(distractors.map((v) => ({ value: v, correct: false })));
  return shuffle(all, rng);
}

// 스펠링 타일: 단어 글자 전부 + 디코이(단어에 없는 a~z에서 min(decoyCount, maxTiles-길이)개). 셔플한 소문자 배열.
export function buildSpellTiles(word, decoyCount, maxTiles, rng = Math.random) {
  const letters = String(word).toLowerCase().split('');
  const inWord = new Set(letters);
  const pool = 'abcdefghijklmnopqrstuvwxyz'.split('').filter((c) => !inWord.has(c));
  const n = Math.max(0, Math.min(decoyCount, maxTiles - letters.length));
  const decoys = shuffle(pool, rng).slice(0, n);
  return shuffle(letters.concat(decoys), rng);
}

// 덧셈 보기: 정답 + 근처 오답(±1~3, 1 이상, 부족하면 위로 채움). {value:string, correct} 셔플 반환.
export function buildAddChoices(answer, count, rng = Math.random) {
  const values = [answer];
  const offsets = shuffle([1, -1, 2, -2, 3, -3], rng);
  for (const o of offsets) {
    if (values.length >= count) break;
    const v = answer + o;
    if (v >= 1 && !values.includes(v)) values.push(v);
  }
  let up = answer + 4;
  while (values.length < count) {
    if (!values.includes(up)) values.push(up);
    up += 1;
  }
  return shuffle(values.map((v) => ({ value: String(v), correct: v === answer })), rng);
}
