/* 궤도 스위치 — 완성품 판 소리 (plinkfx 위에 직접 합성한 소리 · 직접 작곡한 도착 멜로디)
   모든 소리는 plinkfx 의 소리 자료 형식(층 · 파형 · 감쇠)으로 여기서 만들어 SFX.play 로 낸다 → 같은 음량 · 잠금 풀기 · 리미터를 탐.
   실제 역 발차 멜로디는 쓰지 않는다. 도착 멜로디는 이 파일의 MELODY 가 원곡(F장조 · 5마디 · 약 7초). */
import { SFX, loadSound, hasSound, playBuffer, music, stopMusic, musicNow, musicLevel, duck, fileLimit } from '../../lib/gamekit/sfx/plinkfx/kit.js?v=a67f6ff4ac';
import * as S4 from './sound4.js?v=a67f6ff4ac';

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
/* 12-11 대표 소리 설계 → 소리 4판(art/sound4.js · 바탕 = 시안 C)이 기본. 아래 예전 소리(1~3판)는 ?sound=old 일 때만 — 임시 막기(RAIL_ONLY)는 걷어냄
   NEW: 이 파일의 내보내는 함수들이 소리 4판으로 넘김(main.js 부르는 자리는 그대로) */
const NEW = S4.ON;
export const RAIL_ONLY = false;
const play = (s, o) => { if (NEW) return null; try { return SFX.play(s, o); } catch (e) { return null; } };

/* 선로 이음매 '타탄'(열차가 마디를 지날 때) */
const JOINT = { vary: 0.5, gain: 0.55, layers: [
  { wave: 'noise', bp: 900, q: 1.6, a: 0.001, d: 0.035, shape: -6, gain: 0.9 },
  { wave: 'sine', freq: 120, to: 70, a: 0.001, d: 0.06, shape: -5, gain: 0.8 },
  { wave: 'noise', bp: 820, q: 1.6, at: 0.105, a: 0.001, d: 0.03, shape: -6, gain: 0.7 },
  { wave: 'sine', freq: 110, to: 65, at: 0.105, a: 0.001, d: 0.05, shape: -5, gain: 0.6 },
] };
/* 분기기 철컥: 쇠 부딪힘 + 짧은 낮은 쿵 */
const CLACK = { vary: 0.3, gain: 0.7, layers: [
  { wave: 'metal', freq: 520, a: 0.001, d: 0.09, shape: -6, hp: 700, gain: 0.55 },
  { wave: 'noise', bp: 2600, q: 2, a: 0.001, d: 0.02, shape: -6, gain: 0.6 },
  { wave: 'sine', freq: 160, to: 90, a: 0.001, d: 0.07, shape: -5, gain: 0.7 },
  { wave: 'metal', freq: 610, at: 0.045, a: 0.001, d: 0.06, shape: -6, hp: 900, gain: 0.3 },
] };
/* 급행 기적(두 음 · 디젤 기적 느낌) */
const HORN = { vary: 0, gain: 0.32, layers: [
  { wave: 'saw', freq: 311, lp: 1600, a: 0.04, h: 0.38, d: 0.2, shape: -3, gain: 0.5 },
  { wave: 'saw', freq: 370, lp: 1600, a: 0.04, h: 0.38, d: 0.2, shape: -3, gain: 0.45 },
  { wave: 'square', freq: 155.5, lp: 520, a: 0.04, h: 0.36, d: 0.16, shape: -3, gain: 0.18 },
] };
/* 건널목 경보 '깡' */
const BELL = { vary: 0, gain: 0.22, layers: [
  { wave: 'metal', freq: 760, a: 0.001, d: 0.24, shape: -4, hp: 520, gain: 0.7 },
  { wave: 'modal', freq: 1520, modes: [1, 2.4, 4.1], a: 0.001, d: 0.3, shape: -4, gain: 0.35 },
] };
/* 한 칸 차: 레일 위 쇠 스침(짧고 높게) */
const GRAZE = { vary: 0.2, gain: 0.5, layers: [
  { wave: 'noise', bp: 5200, bpTo: 3400, q: 9, a: 0.005, h: 0.05, d: 0.18, shape: -3, gain: 0.9 },
  { wave: 'saw', freq: 2350, to: 1900, bp: 2400, q: 6, a: 0.005, h: 0.05, d: 0.16, shape: -3, gain: 0.2 },
] };

/* 도착 멜로디 — 직접 작곡(F장조 · 8분음 0.17초 · 5마디). [8분음 칸, 미디 번호, 길이(칸)] */
export const EIGHTH = 0.17;
export const MELODY = [
  [0, 72, 1], [1, 69, 1], [2, 72, 1], [3, 77, 1], [4, 76, 2], [6, 77, 1], [7, 79, 1],
  [8, 81, 2], [10, 79, 1], [11, 77, 1], [12, 74, 2], [14, 72, 2],
  [16, 74, 1], [17, 77, 1], [18, 81, 1], [19, 84, 1], [20, 82, 2], [22, 81, 1], [23, 79, 1],
  [24, 77, 1], [25, 79, 1], [26, 81, 1], [27, 77, 1], [28, 79, 2], [30, 72, 1], [31, 76, 1],
  [32, 77, 8], [32, 72, 8], [32, 69, 8],
];
const BASS = [[0, 41, 4], [4, 48, 4], [8, 46, 4], [12, 48, 4], [16, 50, 4], [20, 46, 4], [24, 43, 4], [28, 48, 4], [32, 41, 8]];
const VIB = new Map(), LOW = new Map();
function vib(m) {
  if (!VIB.has(m)) {
    const f = hz(m);
    VIB.set(m, { vary: 0, gain: 0.5, verb: [0.5, 0.22], layers: [
      { wave: 'modal', freq: f, modes: [1, 3.93, 9.5], a: 0.003, d: 1.1, shape: -3.5, gain: 0.85 },
      { wave: 'sine', freq: f, a: 0.004, d: 0.9, shape: -3, gain: 0.45 },
      { wave: 'sine', freq: f * 2, a: 0.002, d: 0.22, shape: -5, gain: 0.1 },
    ] });
  }
  return VIB.get(m);
}
function low(m) {
  if (!LOW.has(m)) LOW.set(m, { vary: 0, gain: 0.5, layers: [{ wave: 'triangle', freq: hz(m), a: 0.012, h: 0.12, d: 0.55, shape: 2, lp: 900, gain: 1 }] });
  return LOW.get(m);
}

/* 미리 합성(첫 소리 지연 없게) */
export function preloadArtSounds() {
  if (NEW) return;
  try {
    SFX.preload([JOINT, CLACK, HORN, BELL, GRAZE, ...new Set(MELODY.map((n) => n[1]))].map((x) => (typeof x === 'number' ? vib(x) : x)), 1);
    SFX.preload(['car-crash', 'tire-screech', 'door-slide', 'sparkle', 'star', 'card-flip', 'lever'], 2);
  } catch (e) { /* 소리 준비 실패는 무시 */ }
}

export const V1 = { JOINT, CLACK };
export const sfx = {
  clack: (v = 1) => (NEW ? S4.tap() : play(CLACK, { volume: 0.8 * v })),
  joint: (v = 1, pan = 0) => (NEW ? null : play(JOINT, { volume: 0.35 * v, pan, voices: 6 })),
  horn: () => (NEW ? S4.horn() : play(HORN, { volume: 0.8 })),
  bell: () => (NEW ? S4.xing() : play(BELL, { volume: 0.5, voices: 2 })),
  graze: () => { if (NEW) return S4.near(); play(GRAZE, { volume: 0.9 }); play('sparkle', { volume: 0.9 }); v3Duck(-6, 0.15); },
  crash: () => { if (NEW) return S4.crash(); play('tire-screech', { volume: 0.55, rate: 1.4 }); play('car-crash', { volume: 1, delay: 0.12 }); },
  door: (people) => (NEW ? S4.ui('door') : V3.on ? v3Door(people) : play('door-slide', { volume: 0.35, rate: 1.25 })),
  star: (i) => (NEW ? S4.screen('star', i) : play('star', { volume: 0.7, rate: 1 + i * 0.12 })),
  card: () => (NEW ? S4.screen('card') : play('card-flip', { volume: 0.8 })),
};

/* 무사 도착마다 멜로디의 다음 반 마디(4칸)를 이어서 낸다 → 판을 이어 가면 곡이 된다 */
let chunk = 0;
/* 멜로디 크기(소리 2판은 낮춰서 판 위 소리를 덮지 않게 · 결과 화면은 따로) */
let MEL = 1;
export function setMelodyGain(g) { MEL = g; }
export function resetMelody() { chunk = 0; }
export function arrivalPhrase() {
  if (NEW) return 0;   /* 소리 4판: 도착 소리는 main 이 S4.arrive(색 · 맞음)로 냄 */
  const c = chunk % 8;
  chunk++;
  const s0 = c * 4;
  const q = v3Grid();
  if (V3.on) { duck(-8, { attack: 0.03, hold: q + 0.7, release: 0.4 }); lastPhraseAt = performance.now() + q * 1000; }
  for (const [s, m, l] of MELODY) if (s >= s0 && s < s0 + 4) play(vib(m), { delay: q + (s - s0) * EIGHTH, volume: 0.75 * MEL, voices: 8, cooldown: 0 });
  for (const [s, m] of BASS) if (s === s0) play(low(m), { delay: q, volume: 0.45 * MEL, voices: 4, cooldown: 0 });
  return c;
}
/* 무리 전부 무사: 끝 마디(으뜸화음) */
export function cadence() {
  if (NEW) return S4.screen('allclear');
  if (V3.on) { duck(-10, { attack: 0.03, hold: 1.2, release: 0.6 }); lastPhraseAt = performance.now(); }
  for (const [s, m] of MELODY) if (s === 32) play(vib(m), { volume: 0.7 * MEL * (MEL < 1 ? 0.7 : 1), voices: 8, cooldown: 0 });
  play(low(41), { volume: 0.5 * MEL, cooldown: 0 });
}
/* 결과 화면: 별 수만큼(별 3 = 끝까지 · 약 7초) */
export function playMelody(stars) {
  if (NEW) { S4.result(0.2); return 0; }
  const upto = stars >= 3 ? 40 : stars === 2 ? 24 : stars === 1 ? 16 : 0;
  v3Result(0.05 + upto * EIGHTH + 0.9);
  for (const [s, m] of MELODY) if (s < upto) play(vib(m), { delay: 0.05 + s * EIGHTH, volume: 0.8, voices: 10, cooldown: 0 });
  for (const [s, m] of BASS) if (s < upto) play(low(m), { delay: 0.05 + s * EIGHTH, volume: 0.45, voices: 6, cooldown: 0 });
  return upto * EIGHTH;
}

/* ================= 소리 2판(12-10 대표 '기차 소리가 자동차 같고 어색해 집중이 떨어짐') =================
   기차다움은 엔진이 아니라 바퀴: 이음매 '따닥 · 따닥'(대차 둘 × 축 둘) · 분기기 '철커덕' · 곡선 끽(작게) · 정차 '칙'.
   상시 엔진음은 빼고(멀리서 들리듯 아주 작게만) · 달림 소리는 가까운(화면 아래) 두 대만 · 조작음은 짧고 또렷하게 맨 위.
   수치 근거는 team/dev/tasks/261210-rail-switch/sound_v2.md 표 */
export const V2 = {
  /* 바퀴 한 축이 이음매를 넘음: 둔한 '똑'(낮은 쿵 + 짧은 쇠 딸깍) */
  wheel: { vary: 0.35, gain: 0.6, layers: [
    { wave: 'sine', freq: 92, to: 58, a: 0.001, d: 0.055, shape: -5, gain: 1 },
    { wave: 'noise', bp: 1250, q: 1.3, a: 0.001, d: 0.016, shape: -6, gain: 0.55 },
    { wave: 'metal', freq: 1900, hp: 1500, a: 0.001, d: 0.025, shape: -6, gain: 0.12 },
  ] },
  /* 분기기 크로싱을 넘음 '철커덕': 무겁게 두 번 + 쇠 울림 */
  frog: { vary: 0.3, gain: 0.62, layers: [
    { wave: 'sine', freq: 80, to: 48, a: 0.001, d: 0.09, shape: -4, gain: 1 },
    { wave: 'noise', bp: 900, q: 1.1, a: 0.001, d: 0.03, shape: -6, gain: 0.7 },
    { wave: 'modal', freq: 640, modes: [1, 2.76, 5.4], a: 0.001, d: 0.16, shape: -4, hp: 400, gain: 0.16 },
    { wave: 'sine', freq: 75, to: 46, at: 0.06, a: 0.001, d: 0.08, shape: -4, gain: 0.75 },
    { wave: 'noise', bp: 760, q: 1.1, at: 0.06, a: 0.001, d: 0.028, shape: -6, gain: 0.5 },
  ] },
  /* 곡선 · 분기 곡선 바퀴 끽(가늘고 짧게 · 흔들림) */
  squeal: { vary: 0.6, gain: 0.35, layers: [
    { wave: 'sine', freq: 3150, to: 2980, vib: [9, 0.25], a: 0.06, h: 0.22, d: 0.28, shape: -2, gain: 0.8 },
    { wave: 'noise', bp: 3100, q: 22, a: 0.06, h: 0.2, d: 0.25, shape: -2, gain: 0.5 },
  ] },
  /* 정차 공기 브레이크 '칙 —' */
  brake: { vary: 0.3, gain: 0.5, layers: [
    { wave: 'noise', hp: 2600, a: 0.004, d: 0.05, shape: -5, gain: 0.7 },
    { wave: 'pink', bp: 4800, q: 0.7, a: 0.02, h: 0.12, d: 0.42, shape: -2.5, gain: 0.8 },
  ] },
  /* 디젤 동차 공회전(멀리서): 낮은 맥동만 · 고역 없음 */
  idle: { loop: true, vary: 0, gain: 0.5, layers: [
    { wave: 'saw', freq: 36, lp: 150, a: 0.2, h: 2.6, d: 0, gain: 0.8 },
    { wave: 'brown', lp: 120, a: 0.2, h: 2.6, d: 0, gain: 0.3 },
  ] },
  /* 조작: 톡(분기기 전환) — 짧고 또렷한 '탁' · 열차 소리보다 높은 대역 */
  tap: { vary: 0.15, gain: 0.7, layers: [
    { wave: 'noise', bp: 3400, q: 2.2, a: 0.001, d: 0.018, shape: -6, gain: 0.9 },
    { wave: 'metal', freq: 1250, hp: 900, a: 0.001, d: 0.06, shape: -6, gain: 0.45 },
    { wave: 'sine', freq: 420, to: 260, a: 0.001, d: 0.035, shape: -5, gain: 0.35 },
  ] },
  /* 꾹(세움): 레버를 당겨 거는 '척' — 톡보다 낮고 조금 길게 */
  hold: { vary: 0.1, gain: 0.65, layers: [
    { wave: 'noise', bp: 1900, q: 2, a: 0.001, d: 0.025, shape: -6, gain: 0.7 },
    { wave: 'metal', freq: 760, hp: 500, a: 0.001, d: 0.09, shape: -5, gain: 0.4 },
    { wave: 'sine', freq: 210, to: 140, a: 0.001, d: 0.07, shape: -4, gain: 0.5 },
  ] },
  /* 놓기: 가벼운 '틱'(위로) */
  rel: { vary: 0.1, gain: 0.5, layers: [
    { wave: 'noise', bp: 4200, q: 2.5, a: 0.001, d: 0.014, shape: -6, gain: 0.8 },
    { wave: 'sine', freq: 520, to: 760, a: 0.001, d: 0.03, shape: -5, gain: 0.3 },
  ] },
  /* 건널목 '깡'(작게) */
  bell: { vary: 0, gain: 0.22, layers: [
    { wave: 'modal', freq: 1180, modes: [1, 2.32, 4.25], a: 0.001, d: 0.22, shape: -4, gain: 0.6 },
    { wave: 'metal', freq: 1180, hp: 900, a: 0.001, d: 0.1, shape: -5, gain: 0.25 },
  ] },
  /* 사고: 쇠끼리 부딪고 끌림(자동차 소리 아님) */
  crashHit: { vary: 0.3, gain: 0.9, layers: [
    { wave: 'brown', lp: 900, lpTo: 200, a: 0.001, d: 0.5, shape: 2, drive: 1.5, gain: 0.9 },
    { wave: 'sine', freq: 70, to: 38, a: 0.001, d: 0.3, shape: -2, gain: 1 },
    { wave: 'modal', freq: 410, modes: [1, 2.76, 5.4, 8.9], a: 0.001, d: 0.8, shape: -3, gain: 0.35 },
    { wave: 'noise', bp: 2400, q: 1, a: 0.001, d: 0.06, shape: -5, gain: 0.6 },
  ] },
  crashGrind: { vary: 0.3, gain: 0.4, layers: [
    { wave: 'noise', bp: 2600, bpTo: 1500, q: 6, a: 0.02, h: 0.25, d: 0.4, shape: -2, gain: 0.7 },
    { wave: 'saw', freq: 1700, to: 1250, bp: 1800, q: 5, a: 0.02, h: 0.25, d: 0.35, shape: -2, gain: 0.15 },
  ] },
};
/* 섞음 기준(최대 크기 · 1 = 기준): 조작 > 멜로디 > 바퀴(가까운 차) > 나머지 */
export const MIX = { tap: 0.9, hold: 0.85, rel: 0.7, wheel1: 0.36, wheel2: 0.18, frog: 0.34, squeal: 0.14, brake: 0.3, idle: 0.035, bell: 0.28, wind: 0.035, bird: 0.07, horn: 0.45, crash: 0.5 };

/* 대차 박자: 차 길이 20m · 대차 중심 14m · 축 거리 2.1m · 레일 25m 를 '한 간선 = 레일 한 개'로 줄여 씀
   → 한 간선 시간 P 안에 [0 · 축 · 대차 · 대차+축] = [0, 0.084P, 0.56P, 0.644P] (급행은 P 가 4/5) */
const AX = 2.1 / 25, BO = 14 / 25;
export function wheelsOnEdge(P, vol, pan, frogFirst) {
  if (NEW) return;   /* 소리 4판: S4.tick 이 열차 종류마다 냄 */
  const at = [0, AX * P, BO * P, (BO + AX) * P], gv = [1, 0.85, 0.9, 0.78];
  at.forEach((d, i) => {
    if (frogFirst && i === 0) { play(V2.frog, { volume: MIX.frog * Math.max(vol, 0.5), pan, voices: 3, cooldown: 0 }); recPart('rec_rail', 'frog' + ((Math.random() * 2) | 0), MIX3.frogRec * Math.max(vol, 0.5), { pan }); v3Duck(-6, 0.1); }
    else {
      play(V2.wheel, { delay: d, volume: MIX.wheel1 * vol * gv[i], pan, voices: 8, cooldown: 0 });
      if (i === 0 || i === 2) recPart('rec_rail', 'joint' + ((Math.random() * 4) | 0), MIX3.jointRec * vol * gv[i], { pan, delay: d });
    }
  });
}
export const sfx2 = {
  tap: () => { if (NEW) return S4.tap(); v3Duck(-4, 0, 0.25); return play(V2.tap, { volume: MIX.tap, cooldown: 0.02 }); },
  hold: () => { if (NEW) return S4.sigRed(); v3Duck(-4, 0, 0.25); return play(V2.hold, { volume: MIX.hold }); },
  rel: () => { if (NEW) return S4.sigGo(); v3Duck(-4, 0, 0.25); return play(V2.rel, { volume: MIX.rel }); },
  squeal: (vol, pan, delay = 0) => play(V2.squeal, { volume: MIX.squeal * vol, pan, delay, voices: 1, cooldown: 0.4 }),
  brake: (vol, pan) => { if (NEW) { S4.brake(vol, pan); return null; } if (vol >= 0.9) { recPart('rec_station', 'brake', MIX3.brakeRec * vol, { pan, dur: 1.4 }); v3Duck(-6, 0.1); } return play(V2.brake, { volume: MIX.brake * vol, pan, voices: 2, cooldown: 0.12 }); },
  bell: () => { if (NEW) return S4.xing(); v3Xing(); return play(V2.bell, { volume: MIX.bell, voices: 2 }); },
  horn: (pan = 0) => (NEW ? S4.horn(pan) : play(HORN, { volume: MIX.horn })),
  crash: () => { if (NEW) return S4.crash(); play(V2.crashHit, { volume: MIX.crash }); play(V2.crashGrind, { volume: 0.6, delay: 0.05 }); v3Crash(); },
};
/* 디젤 공회전: 동차가 판 위에 있을 때만 · 아주 작게(멀리서) */
let idle2 = null;
export function idleHum(on) {
  if (NEW) return;   /* 소리 4판: 공회전은 S4.tick(디젤 역만) */
  try {
    if (!on) { if (idle2) { idle2.stop(0.6); idle2 = null; } loopOff('rec_idle', 0.6); return; }
    if (!idle2) idle2 = play(V2.idle, { volume: MIX.idle, loop: true });
    loopOn('rec_idle', MIX3.idleRec);
  } catch (e) { /* 무시 */ }
}
/* 고원 환경음: 바람(아주 작게 · 계속) + 새 소리(가끔 · 좌우 아무 데) */
let wind = null, birdAt = 0;
export function ambience(on, now) {
  if (NEW) return S4.ambience(on);
  try {
    if (V3.on && V3.ready) return ambience3(on, now);
    if (!on) { if (wind) { wind.stop(0.8); wind = null; } return; }
    if (!wind) { wind = play('wind-loop', { volume: MIX.wind, loop: true }); birdAt = now + 4000; }
    if (false && now > birdAt) { /* 12-11 대표 '새 소리 거슬려' → 끔 */ play('bird-chirp', { volume: MIX.bird * (0.6 + Math.random() * 0.4), pan: Math.random() * 1.4 - 0.7, rate: 0.9 + Math.random() * 0.25 }); birdAt = now + 7000 + Math.random() * 9000; }
  } catch (e) { /* 무시 */ }
}
export function stopAll2() { if (NEW) return S4.stopAll(); idleHum(false); ambience(false, 0); if (wind) { wind.stop(0.8); wind = null; } }
export function preloadV2() { if (NEW) { S4.load(); return; } try { SFX.preload([...Object.values(V2), 'wind-loop', 'bird-chirp'], 2); } catch (e) { /* 무시 */ } loadV3(); }

/* ================= 소리 3판(12-10 대표 A안 · 근거 team/dev/tasks/261210-rail-switch/sound_v3_plan.md · sound_v3.md) =================
   ① 배경음: 시나노노쿠니(1900 · 공공 영역) 선율을 새로 편곡한 판 안 · 결과 화면 두 버전 + 우리 작곡 발차 멜로디(assets/sound · tools/sound/build.sh)
   ② 효과음: CC0 실제 녹음을 '몸통'으로 지금 합성 밑에 섞음(박자 · 타이밍은 합성 규칙 그대로)
   ③ 판 안 크기는 바람 정도로 낮게 · 중요한 소리 때 배경음만 잠깐 줄임(duck) · ?bgm=0 배경음 끔 · ?sfx=v2 3판 전체 끔(2판 그대로)
   크기는 전부 '목표 dBFS'로 적고 파일의 최대 · RMS(sounds.json)로 나눠 볼륨을 셈 */
const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
const V3 = { on: QS.get('sfx') !== 'v1' && QS.get('sfx') !== 'v2', bgm: QS.get('bgm') !== '0', ready: false, info: null };
const SND = 'assets/sound/';
/* 목표 크기(dBFS · 판 안) — sound_v3_plan 1-5 · 2-3 표 */
const DB3 = {
  bgm: -40, bgmResult: -34, depart: -24,        /* 배경음(RMS) · 결과 화면(RMS) · 발차 멜로디(최대) */
  morning: -47, birds: -30, crowd: -38, pa: -34,  /* 아침 바람(RMS · 지금 바람 RMS -46.8) · 새(최대) · 웅성거림(최대) · 방송 웅얼(최대) */
  joint: -24, frog: -20, brake: -22, idle: -46, xing: -30,   /* 녹음 몸통: 합성 아래(바퀴 -14.5 · 분기기 -13.7 · 칙 -18.2 · 공회전 RMS -43.6 · 건널목 -24) */
  door: -30, chime: -32, bell: -32, steps: -34,  /* 승강장 창 */
};
const LVL = 0.8;   /* startSfx 음량(전체 갈래가 곱함) */
const vdb = (target, file) => Math.pow(10, (target - file) / 20) / LVL;
const MIX3 = {};
function setMix() {
  const I = V3.info, sp = (f, k) => I[f].sprite[k][2];
  Object.assign(MIX3, {
    bgm: vdb(DB3.bgm, I.bgm_nobeyama_play.rms), bgmResult: vdb(DB3.bgmResult, I.bgm_nobeyama_result.rms), depart: vdb(DB3.depart, I.depart_nobeyama.peak),
    morning: vdb(DB3.morning, I.amb_morning.rms), birds: vdb(DB3.birds, -3), crowd: vdb(DB3.crowd, I.amb_crowd.peak), pa: vdb(DB3.pa, I.pa_murmur.peak),
    jointRec: vdb(DB3.joint, -3), frogRec: vdb(DB3.frog, -3), brakeRec: vdb(DB3.brake, sp('rec_station', 'brake')), idleRec: vdb(DB3.idle, I.rec_idle.rms), xingRec: vdb(DB3.xing, I.rec_xing.peak),
    door: vdb(DB3.door, sp('rec_station', 'door')), chime: vdb(DB3.chime, sp('rec_station', 'chime')), bell: vdb(DB3.bell, sp('rec_station', 'bell')), steps: vdb(DB3.steps, sp('rec_station', 'steps')),
  });
}
export function loadV3() {
  if (!V3.on || V3.loading) return;
  V3.loading = true;
  fileLimit(-12);   /* 녹음 · 배경음 갈래는 작게 깔리므로 합성 갈래와 겹쳐도 합이 넘지 않게 */
  fetch(SND + 'sounds.json').then((r) => r.json()).then((info) => {
    V3.info = info; setMix();
    return Promise.all(Object.keys(info).map((k) => loadSound(SND + k + '.m4a')));
  }).then(() => {
    V3.ready = true;
    if (typeof window !== 'undefined') { window.__v3ready = true; window.__v3 = { music: () => musicNow(), loops: () => [...loops.keys()], mix: () => ({ ...MIX3 }), dbg: () => ({ hold: bgmHoldUntil, now: performance.now(), bgm: V3.bgm, ctx: SFX.context().state }) }; }   /* 봇 확인용 */
  }).catch((e) => console.warn('소리 3판 준비 실패', e));
}
export const v3Ready = () => V3.ready;
/* 묶음(스프라이트) 한 칸 */
function recPart(file, part, vol, o = {}) {
  if (NEW) return null;
  if (!V3.on || !V3.ready || vol <= 0) return null;
  const p = V3.info[file] && V3.info[file].sprite[part];
  if (!p) return null;
  return playBuffer(SND + file + '.m4a', { offset: p[0], dur: o.dur != null ? Math.min(o.dur, p[1]) : p[1], volume: vol, pan: o.pan, delay: o.delay, rate: o.rate });
}
/* 반복 소리 켜기 · 끄기(이름마다 하나) */
const loops = new Map();
function loopOn(file, vol, fade = 0.8) {
  if (NEW) return;
  if (!V3.on || !V3.ready || loops.has(file)) return;
  const I = V3.info[file];
  const h = playBuffer(SND + file + '.m4a', { loop: true, loopStart: I.loopStart, loopEnd: I.loopEnd, offset: I.loopStart, volume: vol, fadeIn: fade });
  if (h) loops.set(file, h);
}
function loopOff(file, fade = 0.6) { const h = loops.get(file); if (h) { h.stop(fade); loops.delete(file); } }
/* 배경음 */
let bgmT0 = 0, bgmHoldUntil = 0, lastPhraseAt = 0, lastTouchAt = 0, paAt = 0, birdAt3 = 0, bellAt = 0, xingUntil = 0, slow3 = false;
function bgmStart(restart) {
  if (!V3.bgm || !V3.ready) return;
  const I = V3.info.bgm_nobeyama_play;
  const h = music(SND + 'bgm_nobeyama_play.m4a', { volume: MIX3.bgm, loopStart: I.loop[0], loopEnd: I.loop[1], fade: 1.5, restart });
  if (h) { bgmT0 = SFX.context().currentTime; musicLevel(slow3 ? 0.7 : 1, 0.05); }
}
/* 도착 구절을 배경음 16분음 칸(4분음 ÷ 4 = 0.1705초)에 맞추는 지연 — 늦어도 한 칸 */
function v3Grid() {
  if (!V3.on || !musicNow()) return 0;
  const g = 60 / 88 / 4, t = SFX.context().currentTime - bgmT0;
  const r = g - (t % g);
  return r > g * 0.9 ? 0 : r;
}
function v3Duck(db, hold = 0, release = 0.4) { if (V3.on && musicNow()) duck(db, { attack: 0.02, hold, release }); if (db <= -4) lastTouchAt = performance.now(); }
/* 판 시작: 발차 멜로디(우리 작곡) → 끝날 즈음 배경음 들머리 */
export function v3Start(st, electric) {
  if (NEW) return S4.start(st, electric);
  if (!V3.on) return;
  if (!V3.ready) { loadV3(); return; }
  stopMusic(0.3);
  playBuffer(SND + 'depart_nobeyama.m4a', { volume: MIX3.depart });
  bgmHoldUntil = performance.now() + 5200;
  birdAt3 = performance.now() + 3000; paAt = performance.now() + 30000 + Math.random() * 15000;
}
function v3Crash() { if (!V3.on || !musicNow()) return; stopMusic(0.25); bgmHoldUntil = performance.now() + 2000; }
/* 조준 슬로: 배경음 -3dB(빠르기 · 음 높이는 그대로) */
export function slowMusic(on) { if (NEW) return S4.slowMusic(on); if (!V3.on || on === slow3) return; slow3 = on; if (musicNow()) musicLevel(on ? 0.7 : 1, 0.12); }
/* 결과 화면: 판 배경음은 내려가 있음(stopAll2) → 도착 멜로디가 끝나면 결과 버전 */
let resultTimer = 0;
function v3Result(after) {
  if (!V3.on) return;
  stopMusic(0.5);
  for (const k of [...loops.keys()]) loopOff(k, 0.8);
  clearTimeout(resultTimer);
  if (!V3.bgm || !V3.ready) return;
  const I = V3.info.bgm_nobeyama_result;
  resultTimer = setTimeout(() => { music(SND + 'bgm_nobeyama_result.m4a', { volume: MIX3.bgmResult, loopStart: I.loop[0], loopEnd: I.loop[1], fade: 1.5 }); /* 12-11 대표 '새소리 · 휘파람 같은 소리 빼' → 아침 녹음(새 섞임) 끔 */ }, after * 1000);
}
export function v3Leave() { clearTimeout(resultTimer); stopMusic(0.8); for (const k of [...loops.keys()]) loopOff(k, 0.5); }
/* 건널목: 녹음 경보 반복을 합성 '깡' 아래에 — 0.6초 안에 다시 안 부르면 꺼짐 */
function v3Xing() {
  if (!V3.on || !V3.ready) return;
  xingUntil = performance.now() + 600;
  loopOn('rec_xing', MIX3.xingRec, 0.05);
}
/* 승강장 창: 문 열림 = 차임 '띵-동'(우리 음 높이 합성 + 녹음 초인종 몸통) → 문 '슈욱' → 내리는 승객 발걸음 */
const CHIME = [81, 77].map((m) => ({ vary: 0, gain: 0.5, verb: [0.4, 0.25], layers: [
  { wave: 'modal', freq: hz(m), modes: [1, 2.76, 5.4], a: 0.002, d: 0.9, shape: -3.5, gain: 0.7 },
  { wave: 'sine', freq: hz(m), a: 0.003, d: 0.7, shape: -3, gain: 0.4 },
] }));
function v3Door(people) {
  const now = performance.now();
  if (Math.abs(now - lastPhraseAt) > 300) {
    play(CHIME[0], { volume: MIX3.chime * 0.9, cooldown: 0 }); play(CHIME[1], { volume: MIX3.chime * 0.9, delay: 0.42, cooldown: 0 });
    recPart('rec_station', 'chime', MIX3.chime * 0.45, { rate: 1.364, dur: 1.4 });
  }
  recPart('rec_station', 'door', MIX3.door * 0.8, { delay: 0.12, dur: 1.3 });
  if (people) recPart('rec_station', Math.random() < 0.7 ? 'steps' : 'case', MIX3.steps, { delay: 0.5, dur: 1.6 });
}
/* 창에서 열차가 떠날 때: 발차 벨 대용(일반 전기 벨 · 짧게) — 줄 서 있으면 첫 대만 · 4초에 한 번까지 */
export function departBell(queued) {
  if (NEW) { if (!queued) S4.depart(0.25); return; }
  if (!V3.on || !V3.ready) return;
  const now = performance.now();
  if (queued || now - bellAt < 4000) return;
  bellAt = now;
  recPart('rec_station', 'bell', MIX3.bell, { dur: 0.75 });
}
/* 판 안 환경: 아침 산 바람(새 · 먼 개울) · 역 웅성거림(거꾸로 — 알아듣는 말 0) · 새 녹음 · 조용할 때 '띵동 + 웅얼' 방송 · 배경음 */
function ambience3(on, now) {
  if (!on) {
    for (const k of ['amb_morning', 'amb_crowd', 'rec_xing']) loopOff(k, 0.8);
    stopMusic(0.6);
    return;
  }
  if (wind) { wind.stop(0.8); wind = null; }   /* 준비 전에 켠 2판 바람은 넘겨줌 */
  /* 12-11 대표 '새소리 · 휘파람 같은 소리 빼' → 아침 녹음(새 섞임) 끔 */
  loopOn('amb_crowd', MIX3.crowd, 2.5);
  if (loops.has('rec_xing') && now > xingUntil) loopOff('rec_xing', 0.15);
  if (V3.bgm && !musicNow() && now > bgmHoldUntil) bgmStart(true);
  if (false && now > birdAt3) {   /* 12-11 대표 '새 소리 거슬려' → 끔 */
    const ks = Object.keys(V3.info.rec_birds.sprite);
    recPart('rec_birds', ks[(Math.random() * ks.length) | 0], MIX3.birds * (0.6 + Math.random() * 0.4), { pan: Math.random() * 1.4 - 0.7 });
    birdAt3 = now + 7000 + Math.random() * 9000;
  }
  if (now > paAt && now - lastTouchAt > 2500 && now - lastPhraseAt > 2500) {
    playBuffer(SND + 'pa_murmur.m4a', { volume: MIX3.pa, pan: 0.25 });
    paAt = now + 30000 + Math.random() * 15000;
  }
}

/* 열차 달리는 소리: 디젤 공회전 낮게(선로 위 열차 수에 따라) — 판이 조용하면 끔 */
let idle = null;
export function engineHum(n) {
  if (NEW) return;
  try {
    if (n <= 0) { if (idle) { idle.stop(0.3); idle = null; } return; }
    if (!idle) idle = play('engine-idle', { volume: 0.06, loop: true });
    if (idle) idle.rate(0.75 + 0.07 * Math.min(n, 5));
  } catch (e) { /* 무시 */ }
}
export function stopHum() { if (idle) { try { idle.stop(0.2); } catch (e) { /* 무시 */ } idle = null; } }

/* 자연 효과 소리(바람 하나 · gamekit fx/nature 와 같은 방향): 새 떼가 날아오를 때 그 쪽에서 날갯짓 + 짹 · 돌풍이 올 때 바람 가는 쪽으로 휘익 */
const FLUTTER = { vary: 0.4, gain: 0.5, layers: [
  { wave: 'noise', bp: 1400, q: 1.2, a: 0.002, d: 0.05, shape: -5, gain: 0.7 },
  { wave: 'noise', bp: 1250, q: 1.2, at: 0.07, a: 0.002, d: 0.05, shape: -5, gain: 0.6 },
  { wave: 'noise', bp: 1500, q: 1.2, at: 0.13, a: 0.002, d: 0.05, shape: -5, gain: 0.5 },
  { wave: 'noise', bp: 1300, q: 1.2, at: 0.2, a: 0.002, d: 0.05, shape: -5, gain: 0.35 },
] };
const GUST = { vary: 0.3, gain: 0.4, layers: [
  { wave: 'noise', bp: 520, bpTo: 900, q: 0.8, a: 0.5, h: 0.3, d: 0.9, shape: -2, gain: 0.9 },
  { wave: 'noise', bp: 2400, bpTo: 1600, q: 1.5, a: 0.6, h: 0.2, d: 0.8, shape: -2, gain: 0.25 },
] };
export const natureSfx = {
  birds: (pan) => { return; /* 12-11 대표 '새 소리 거슬려' → 끔 */ play(FLUTTER, { volume: 0.16, pan, cooldown: 0.4 }); play('bird-chirp', { volume: MIX.bird * 1.2, pan, delay: 0.08, rate: 1.05 + Math.random() * 0.2, cooldown: 0.4 }); },
  gust: (pan) => { return; /* 12-11 대표 '휘파람 같은 소리' → 돌풍 휘익 끔 */ }, _gustOld: (pan) => play(GUST, { volume: 0.09, pan, cooldown: 4 }),
};
