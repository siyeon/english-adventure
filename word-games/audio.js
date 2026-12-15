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
  if (/[a-zA-Z]/.test(text)) return 'en-US';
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

export function speak(text, lang) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text));
  u.lang = lang || guessLang(String(text));
  const v = voices.find((vv) => vv.lang && vv.lang.slice(0, 2) === u.lang.slice(0, 2));
  if (v) u.voice = v;
  window.speechSynthesis.speak(u);
}

// 여러 언어를 순서대로 발음. langs는 ['en'] / ['ko'] / ['en','ko'] 등. item[lang]을 읽는다(배열이면 첫 값).
export function sayLangs(item, langs) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  (langs || []).forEach((lang) => {
    const raw = item[lang];
    const text = Array.isArray(raw) ? raw[0] : raw;
    if (!text) return;
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = lang === 'en' ? 'en-US' : 'ko-KR';
    const v = voices.find((vv) => vv.lang && vv.lang.slice(0, 2) === u.lang.slice(0, 2));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u); // 큐잉(중간 cancel 없음)
  });
}


export function praise() {
  speak('Very Good', 'en-US');
}
