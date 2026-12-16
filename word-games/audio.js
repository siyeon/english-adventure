// audio.js — TTS + 효과음. iOS(WebKit) 제약 반영.
let unlocked = false;
let voices = [];
let audioCtx = null;

// Web Audio 컨텍스트(효과음용). 사용자 제스처 안에서 생성/재개해야 iOS에서 소리가 난다.
function getAudioCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function loadVoices() {
  if (window.speechSynthesis) voices = window.speechSynthesis.getVoices();
}
if (window.speechSynthesis) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices; // iOS 늦로딩 대응
}

// 텍스트에서 언어 추정(숫자/한글→ko, 알파벳→en).
function guessLang(text) {
  if (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(text)) return 'ko-KR';
  if (/^[0-9]+$/.test(text) || /[a-zA-Z]/.test(text)) return 'en-US';
  return 'ko-KR';
}

// 반드시 사용자 탭 핸들러 안에서 1회 호출(iOS 오디오 잠금 해제).
export function unlock() {
  getAudioCtx(); // 효과음 컨텍스트도 제스처 안에서 준비
  if (unlocked || !window.speechSynthesis) return;
  try {
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(' '));
    unlocked = true;
  } catch {
    /* noop */
  }
}

// 정답 효과음: 딩~동 2음(파일 없이 합성). 정답 탭(사용자 제스처) 안에서 호출.
export function chime() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [{ f: 988, t: 0 }, { f: 660, t: 0.18 }].forEach(({ f, t }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, now + t);
    gain.gain.exponentialRampToValueAtTime(0.3, now + t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + t);
    osc.stop(now + t + 0.4);
  });
}

// Prefer an exact US English voice rather than the first English dialect.
function selectVoice(lang) {
  loadVoices();
  const norm = x => String(x || '').replace(/_/g, '-').toLowerCase();
  const target = norm(lang);
  const exact = voices.filter(v => norm(v.lang) === target);
  const candidates = exact.length ? exact : voices.filter(v => norm(v.lang).split('-')[0] === target.split('-')[0]);
  const score = v => (/premium|enhanced|natural|neural/i.test(v.name) ? 8 : 0) + (v.localService ? 4 : 0) + (/samantha|ava|allison|susan|joanna/i.test(v.name) ? 2 : 0);
  return candidates.sort((a,b) => score(b)-score(a))[0];
}
function utterance(text, lang) {
  const value = String(text).trim();
  const isolatedEnglishWord = lang.toLowerCase().startsWith('en') && /^[a-z]+$/i.test(value);
  // Treat standalone vocabulary as a complete utterance, not a weak form in a sentence.
  const u = new SpeechSynthesisUtterance(isolatedEnglishWord ? value + '.' : value);
  u.lang = lang;
  u.rate = isolatedEnglishWord ? 0.82 : (lang.toLowerCase().startsWith('en') ? 0.90 : 1);
  u.pitch = 1;
  u.volume = 1;
  const v = selectVoice(lang);
  if (v) u.voice = v;
  return u;
}
let activeUtterances = [], speechEpoch=0;
function playSpeech(entries) {
  const synth=window.speechSynthesis; const epoch=++speechEpoch;
  window.EAAudio?.cancel(); if(synth) synth.cancel();
  function next(i){if(epoch!==speechEpoch||i>=entries.length)return;
    const [text,lang]=entries[i];const advance=()=>next(i+1);
    const fallback=()=>{if(epoch!==speechEpoch)return;if(!synth)return advance();const u=utterance(text,lang);activeUtterances=[u];u.onend=u.onerror=advance;synth.speak(u);};
    if(!lang.toLowerCase().startsWith('en')||!window.EAAudio?.play(text,advance,fallback))fallback();
  }next(0);
}
export function speak(text, lang) {
  if (String(text).trim()) playSpeech([[text,lang || guessLang(String(text))]]);
}
export function sayLangs(item, langs) {
  const entries = [];
  for (const lang of langs || []) {
    const raw = item[lang];
    const text = Array.isArray(raw) ? raw[0] : raw;
    if (text) entries.push([text,lang === 'en' ? 'en-US' : 'ko-KR']);
  }
  playSpeech(entries);
}


export function praise() {
  speak('Very Good', 'en-US');
}
