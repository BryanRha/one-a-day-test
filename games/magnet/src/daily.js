/* 오늘의 하역(데일리) — 명세 10.6 · 10.7
   날짜(서울) 시드 → 9화물 큐 → 참조 컨트롤러로 실제 돌려 '풀리는 판'인지 확인(배치 9 · 붕괴 0 · 파손 0 · 정밀 ≥ 5)
   실패하면 시드+1 (최대 8번) → 그래도 안 되면 훈련 8단계 큐. 검증을 끄는 스위치는 만들지 않음(명세 10.6)
   게임과 봇이 같은 함수(sim.js · controller.js)를 씀 → 같은 날 누구에게나 같은 판 */
import { newState, step, summary } from './sim.js?v=2fd1a3c10f';
import { TRAINING } from './levels.js?v=2fd1a3c10f';
import { createPilot, createThumb } from './controller.js?v=2fd1a3c10f';

/* 서울 날짜 'YYYY-MM-DD' — 자정(서울)에 바뀜 */
export const seoulDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const prevDay = (day) => seoulDay(Date.parse(day + 'T00:00:00+09:00') - 3600e3);

const fnv1a = (str) => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
const mulberry32 = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* 페이즈별 가중치(명세 10.7) — 첫 3화물은 깨지지 않는 것만(학습 구간) */
const PHASES = [
  { upto: 2, w: { S: 85, M: 15 } },
  { upto: 5, w: { S: 35, G: 25, D: 20, M: 10, L: 10 } },
  { upto: 7, w: { S: 25, L: 20, M: 20, D: 15, G: 20 } },
  { upto: 8, w: { S: 30, G: 25, L: 15, D: 15, M: 15 } },
];
const pick = (rnd, w) => { const all = Object.entries(w), sum = all.reduce((a, [, v]) => a + v, 0); let r = rnd() * sum; for (const [k, v] of all) { if ((r -= v) < 0) return k; } return all[0][0]; };

export const DAILY_N = 9, DAILY_SEC = 70;

function genQueue(rnd) {
  const out = [];
  for (let i = 0; i < DAILY_N; i++) {
    const ph = PHASES.find((p) => i <= p.upto);
    const t = pick(rnd, ph.w);
    /* 납은 반드시 자리(±30~45) · 다른 것도 30~50% 확률로 살짝 비켜 놓기(3번째부터) */
    if (t === 'L') out.push({ t, dx: (rnd() < 0.5 ? -1 : 1) * Math.round(30 + rnd() * 15) });
    else if (i >= 3 && rnd() < 0.15) out.push({ t, dx: (rnd() < 0.5 ? -1 : 1) * Math.round(14 + rnd() * 10) });
    else out.push(t);
  }
  /* 특대 화물 — 다섯 날 중 하루쯤(희소성) · 5~8번째 자리 */
  if (rnd() < 0.2) out[4 + Math.floor(rnd() * 4)] = { t: 'X', rare: true };
  return out;
}

function makeDef(day, cargos, wind, weather) {
  return {
    key: 'daily', mode: 'daily', base: 'pad', day, name: '오늘의 하역',
    teach: '날마다 다른 9화물 — 하루 한 번의 진짜 도전', cargos, wind: weather === 'gale' ? null : wind, weather: weather || undefined, galeDir: 1,
    limitSec: weather === 'snow' ? Math.round(DAILY_SEC * 1.6) : DAILY_SEC + (weather === 'gale' ? 15 : 0),   /* 눈은 흔들림이 오래가 기다림이 길어짐 */
  };
}
/* 오늘 날씨(variation.md 2절) — 날짜마다 하나: 맑음 50% · 비 25% · 강풍 25%
   눈은 빼 둠: 부두에 9개를 쌓는 판에선 참조 봇도 무너짐(60일 중 눈 6일 → 5일 대체 큐) · 눈은 일감(2단 화차 · 컨테이너선)에서만
   안개는 움직이는 차가 있는 일감에만 */
export function weatherOf(day) {
  const k = mulberry32(fnv1a('MC-wx-' + day))();
  return k < 0.5 ? null : k < 0.75 ? 'rain' : 'gale';
}

/* 참조 컨트롤러로 끝까지 돌려 봄 — 통과 조건(명세 10.6 4) */
const run = (def, pilot) => {
  const s = newState(def, {});
  let guard = 0;
  while (!s.over && guard++ < 120 * ((def.limitSec || DAILY_SEC) + 20)) { step(s, pilot(s)); s.events.length = 0; }
  return summary(s);
};
/* + 사람 손 흉내(반응 늦음 · 고정 시드) 한 번도 8개 이상 — '참조 봇만 풀 수 있는 판'을 거름(완주율 목표 89%) */
export function verify(def) {
  const r = run(def, createPilot('ref'));
  const ok = r.delivered === DAILY_N && !r.collapsed && !r.breaks && !r.explodes && r.precision >= 5;
  if (!ok) return { ok, r };
  let a = 7; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const h = run(def, createThumb({ rnd, lag: 0.2 }));
  return { ok: h.delivered >= DAILY_N - 1 && !h.collapsed, r, h };
}

const memo = new Map();
export function dailyDef(day = seoulDay()) {
  if (memo.has(day)) return memo.get(day);
  const base = fnv1a('MC-v1-' + day);
  let def = null, tries = 0;
  for (; tries < 8 && !def; tries++) {
    const rnd = mulberry32(base + tries);
    const cargos = genQueue(rnd);
    /* 바람: 날마다 없음 · 약함 · 보통 중 하나(세기는 훈련 4단계 이하) */
    const k = rnd();
    const wind = k < 0.35 ? null : { a: Math.round(30 + rnd() * (k < 0.7 ? 20 : 45)), ta: 6.5 + rnd(), b: Math.round(15 + rnd() * 15), tb: 1.1 + rnd() * 0.3 };
    const d = makeDef(day, cargos, wind, weatherOf(day));
    if (verify(d).ok) def = d;
  }
  if (!def) def = { ...makeDef(day, TRAINING[TRAINING.length - 1].cargos.slice(0, DAILY_N), TRAINING[TRAINING.length - 1].wind, weatherOf(day)), pre: TRAINING[TRAINING.length - 1].pre, fallback: true };
  def.tries = tries;
  memo.set(day, def);
  return def;
}

/* 출근 일수 = 도전한 날(깬 날이 아니라 · bm_review.md A안) — 연속이 끊기면 1부터 */
export function markAttempt(rec, day = seoulDay()) {
  const r = rec || { last: '', streak: 0, days: 0, best: 0, bestDay: '', cleared: '' };
  if (r.last === day) return r;
  r.streak = r.last === prevDay(day) ? r.streak + 1 : 1;
  r.days = (r.days || 0) + 1; r.last = day;
  return r;
}
