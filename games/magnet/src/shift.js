/* 교대 근무(volume.md B안 ⑤ · 첫 판) — 로그라이크 층
   한 교대 = 배 · 차 4대분(구간 4) · 구간마다 차종 · 화물 섞음 · 날씨 · 크레인을 시드로 무작위
   구간 사이에 카드 셋 중 하나(그 교대에서만) · 한 번 무너지면 교대 끝 · 영구 성장은 항만(열린 차종 · 크레인이 섞이는 풀에 들어옴)
   생성기는 오늘의 하역처럼 참조 봇으로 실제 돌려 깨지는 구간만 냄(못 깨면 다시 섞기 → 그래도 안 되면 원래 일감 그대로) */
import { newState, step, summary } from './sim.js?v=2fd1a3c10f';
import { JOBS, baseOpen, partOpen, jobRow } from './levels.js?v=2fd1a3c10f';
import { createPilot } from './controller.js?v=2fd1a3c10f';

const fnv1a = (str) => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };
const mulberry32 = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pickW = (rnd, w) => { const all = Object.entries(w), sum = all.reduce((a, [, v]) => a + v, 0); let r = rnd() * sum; for (const [k, v] of all) { if ((r -= v) < 0) return k; } return all[0][0]; };

export const SHIFT_LEGS = 4;
const RAMP = [0, 0, 1, 1];   /* 구간마다 더 얹는 화물 수(차 한도 안에서) */
/* 계약 — 구간마다 정밀 비율 하한(뒤로 갈수록 높음). 못 채우면 교대 끝 · '넉넉한 눈금' 카드가 여기서 빛남 */
export const QUOTA = [0, 0.4, 0.5, 0.6];
/* 구간 통과 — 깨고 · 안 무너지고 · 계약 정밀 비율 */
export const legOk = (sum, def) => sum.clear && !sum.collapsed && sum.rate >= (def.quota || 0);
/* 교대 근무가 열리는 항만 단계 — 차종이 셋 이상 섞일 때부터 */
export const SHIFT_LV = 3;

/* 카드 — 구간 사이에 셋 중 하나 · 그 교대에서만 · 서로 맞물림(넉넉한 눈금 + 정밀 수당 · 감기 장치 + 타워 · 바람막이 + 강풍) */
export const CARDS = {
  wide: { name: '넉넉한 눈금', text: '정밀 기준 25% 넓게', tag: '정밀' },
  precPay: { name: '정밀 수당', text: '정밀 착지마다 +60점', tag: '정밀' },
  calm: { name: '바람막이', text: '바람 · 돌풍 40% 약하게', tag: '날씨' },
  hoist: { name: '감기 장치', text: '이번 교대 내내 감아올리기', tag: '줄' },
  fast: { name: '고속 모터', text: '트롤리가 30% 빨리', tag: '몰기' },
  time: { name: '초과 근무', text: '구간마다 제한 시간 +20초', tag: '시간' },
  safe: { name: '무사고 수당', text: '파손 · 과적 없는 구간 +300점', tag: '안전' },
  strong: { name: '강력 자석', text: '무거운 것도 덜 미끄러짐(흔들림은 큼)', tag: '자석' },
};
const CARD_KEYS = Object.keys(CARDS);

/* 섞이는 풀 — 항만에서 열린 차종 · 크레인만(영구 성장) · 훈련 · 감기 · 크레인 줄 일감은 틀로 안 씀 */
function pool(xp) {
  const jobs = JOBS.filter((j) => !j.row && j.base !== 'pad' && baseOpen(jobRow(j), xp) && !j.pre);
  const cranes = ['std', ...['tower', 'ship'].filter((c) => partOpen('crane', c, xp))];
  return { jobs: jobs.length ? jobs : JOBS.filter((j) => !j.row && baseOpen(jobRow(j), xp)), cranes };
}

/* 구간 하나 — 틀 일감에서 차종 · 대수는 그대로, 화물 · 날씨 · 바람 · 크레인을 섞음 */
function remix(rnd, tpl, i, cranes, extra = RAMP[i]) {
  const ok = [...new Set(tpl.cargos.map((c) => (typeof c === 'string' ? c : c.t)))];   /* 틀에 있던 종류 안에서만(차종 제약 · 높이 제한) */
  const w = {}; for (const t of ok) w[t] = t === 'S' ? 40 : 20;
  const cargos = tpl.cargos.map((c, k) => (k < 1 ? c : pickW(rnd, w)));
  /* 뒤 구간일수록 화물이 늘고 바람이 셈(교대가 갈수록 어려워짐 · 참조 봇이 깨는 것만 남음) */
  for (let k = 0; k < extra; k++) cargos.push(pickW(rnd, w));
  const wk = rnd();
  const weather = tpl.weather || (wk < 0.62 ? null : wk < 0.8 ? 'rain' : wk < 0.94 ? 'gale' : null);
  const wind = weather === 'gale' ? null : rnd() < 0.4 - i * 0.08 ? null : { a: Math.round(25 + i * 6 + rnd() * (20 + i * 10)), ta: 6.5 + rnd(), b: Math.round(12 + rnd() * 14), tb: 1.1 + rnd() * 0.3 };
  const crane = tpl.crane || cranes[Math.floor(rnd() * cranes.length * 1.6) % cranes.length];   /* 갠트리가 조금 더 자주 */
  return { ...tpl, cargos, limitSec: (tpl.limitSec || 90) + extra * 14, weather: weather || undefined, wind, crane: crane === 'std' ? undefined : crane, galeDir: rnd() < 0.5 ? -1 : 1, order: undefined };
}

const runRef = (def, parts = {}) => {
  const s = newState(def, { parts });
  let guard = 0;
  while (!s.over && guard++ < 120 * ((def.limitSec || 90) + 20)) { step(s, createPilotCached(s)); s.events.length = 0; }
  return summary(s);
};
let refPilot = null;
const createPilotCached = (s) => { if (!refPilot || refPilot.s !== s) { refPilot = createPilot('ref'); refPilot.s = s; } return refPilot(s); };

/* 교대 하나 만들기 — 같은 시드 · 같은 실적이면 누구에게나 같은 교대(오늘의 교대 순위 자리) */
export function makeShift(seed, xp) {
  const rnd = mulberry32(fnv1a('MC-shift-' + seed));
  const { jobs, cranes } = pool(xp);
  const legs = [];
  let rerolls = 0, fallbacks = 0;
  for (let i = 0; i < SHIFT_LEGS; i++) {
    const tpl = jobs[Math.floor(rnd() * jobs.length)];
    let def = null;
    for (let t = 0; t < 9 && !def; t++) {
      const d = { ...remix(rnd, tpl, i, cranes, t < 4 ? RAMP[i] : 0), key:   /* 뒤 시도는 화물 더 얹기 없이 */ 'shift', mode: 'shift', leg: i, tplKey: tpl.key, name: tpl.name };
      d.quota = QUOTA[i];
      /* 참조 손으로 두 번 — 맨 부품 · 몰기 어려운 카드 조합(강력 자석 + 고속 모터) 둘 다 깨고 계약을 넉넉히(+10%) 넘어야 */
      const r = runRef(d), r2 = r.clear ? runRef(d, { mag: 'strong', motor: 'fast' }) : r;
      const good = (x) => x.clear && !x.collapsed && !x.breaks && !x.overloads && x.rate >= d.quota + 0.1;
      if (good(r) && good(r2)) def = d; else rerolls++;
    }
    if (!def) { def = { ...tpl, key: 'shift', mode: 'shift', leg: i, tplKey: tpl.key, order: undefined, quota: 0 }; fallbacks++; }
    legs.push(def);
  }
  /* 카드 제안 — 구간 사이마다 셋(겹치지 않게) */
  const offers = [];
  for (let i = 0; i < SHIFT_LEGS - 1; i++) {
    const bag = CARD_KEYS.slice(); const o = [];
    while (o.length < 3) o.push(bag.splice(Math.floor(rnd() * bag.length), 1)[0]);
    offers.push(o);
  }
  return { seed, legs, offers, rerolls, fallbacks };
}

/* 고른 카드를 구간 정의 · 새 판 옵션에 입힘 */
export function applyCards(def, cards) {
  const d = { ...def };
  const has = (k) => cards.includes(k);
  if (has('wide')) d.easy = (d.easy || 1) * 1.25;
  if (has('calm')) {
    if (d.wind) d.wind = { ...d.wind, a: Math.round(d.wind.a * 0.6), b: Math.round(d.wind.b * 0.6) };
    d.galeMul = 0.6;
  }
  if (has('time')) d.limitSec = (d.limitSec || 90) + 20;
  if (has('hoist')) d.hoist = true;
  return d;
}
export function cardParts(parts, cards) {
  const p = { ...parts };
  if (cards.includes('fast')) p.motor = 'fast';
  if (cards.includes('strong')) p.mag = 'strong';
  return p;
}
/* 구간 점수에 카드 수당을 더함 */
export function legScore(sum, cards) {
  let s = Math.max(0, sum.score);
  if (cards.includes('precPay')) s += 60 * sum.precision;
  if (cards.includes('safe') && !sum.breaks && !sum.explodes && !sum.overloads && !sum.spills) s += 300;
  return s;
}
