/* 궤도 스위치 — 소리 4판 '바탕 꾸러미'(대표 12-11 소리 설계 · team/dev/tasks/261210-rail-switch/sound_spec.md · 바탕 = 시안 C)
   기차(선로 · 분기기 · 레버 · 계전기 · 브레이크 · 문 · 충돌) = CC0 실제 녹음을 저역 중심으로 손질 / 알림(성공 · 아쉬움 · 화면) = 실제 악기 한 음(F장조 5음 음계)
   소리 파일: assets/sound/v4/(tools/sound/build_v4.sh) · 순음(플루트 · 오카리나 · 비브라폰 · 합성 사인) 0 · 실제 역 방송 · 발차 멜로디 · 알아듣는 말 0
   섞음 순위: 조작음 > 성공/실패 알림 > 가까운 열차 > 배경음 > 환경음 — 중요한 소리 때 배경음 · 환경음만 잠깐 낮춤
   갈래 셋(배경음 · 효과음 · 환경음) 크기를 따로 저장(설정) · 전체 음량 · 끄기는 gamekit kit 값(setVolume · setMuted)을 따름
   ?sound=old 면 이 파일은 쉼(예전 소리) */
import { SFX, loadSound, getVolume } from '../../lib/gamekit/sfx/plinkfx/kit.js?v=48dfb07a04';

const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
export const ON = QS.get('sound') !== 'old';
const DIR = 'assets/sound/v4/';
const VKEY = 'railswitch_vol_v1';
let station = QS.get('board') || 'nobeyama';
const S = { ready: false, loading: false, info: null, spr: null, loops: {}, bgm: {} };
let ctx = null, master = null, lim = null, bus = null;
export const vols = { bgm: 1, sfx: 1, amb: 1, birds: 1 };
try { Object.assign(vols, JSON.parse(localStorage.getItem(VKEY) || '{}')); } catch (e) { /* 저장 못 읽으면 기본 */ }
if (QS.get('vols')) { const [b, f, m] = QS.get('vols').split(',').map(Number); Object.assign(vols, { bgm: b, sfx: f, amb: m }); }   /* 녹음 봇 · 갈래 따로 재기(?vols=1,0,0) — 저장 안 함 */

/* ---- 갈래: 소리 → [배경음 → 잠깐 줄임] · [효과음] · [환경음 → 잠깐 줄임] → 전체 → 안전 리미터 → 스피커 ---- */
function graph() {
  if (master || typeof AudioContext === 'undefined') return !!master;
  ctx = SFX.context();
  master = ctx.createGain();
  lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 2; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15;
  master.connect(lim).connect(ctx.destination);
  bus = {};
  for (const k of ['bgm', 'sfx', 'amb']) { const g = ctx.createGain(); g.gain.value = vols[k]; bus[k] = g; }
  bus.bgmDuck = ctx.createGain(); bus.ambDuck = ctx.createGain();
  bus.bgm.connect(bus.bgmDuck).connect(master); bus.amb.connect(bus.ambDuck).connect(master); bus.sfx.connect(master);
  syncMaster();
  return true;
}
function syncMaster() { if (master) master.gain.value = SFX.muted() ? 0 : getVolume() / 0.8; }
/** 설정: 갈래 크기(0~1.5) */
export function setVol(k, v) {
  vols[k] = Math.max(0, Math.min(1.5, +v || 0));
  try { localStorage.setItem(VKEY, JSON.stringify(vols)); } catch (e) { /* 저장 못 해도 진행 */ }
  if (bus) bus[k].gain.setTargetAtTime(vols[k], ctx.currentTime, 0.03);
}

/* ---- 받기 ---- */
export function load() {
  if (!ON || S.loading) return;
  S.loading = true;
  fetch(DIR + 'sfx4.json').then((r) => r.json()).then(async (info) => {
    S.info = info;
    const COMMON = ['roll', 'idle', 'xing'];   /* 역 배경음 · 환경음은 그 역에 갈 때만 받음(need) */
    const [spr, ...rest] = await Promise.all([loadSound(DIR + 'sfx4.m4a'), ...COMMON.map((k) => loadSound(DIR + k + '.m4a'))]);
    S.spr = spr;
    COMMON.forEach((k, i) => { S.loops[k] = rest[i]; });
    S.ready = !!spr;
    need(station);
    if (typeof window !== 'undefined') window.__s4 = { ready: true, vols, music: () => (bgmNow ? bgmNow.key : null), loops: () => Object.keys(live), count: () => ({ ...counts }) };   /* 봇 확인용 */
  }).catch((e) => console.warn('소리 4판 준비 실패', e));
}
export const ready = () => S.ready;
/* 역마다: 배경음 · 끝맺음 · 환경음(없는 역은 노베야마 것) */
const AMB = { nobeyama: 'amb_highland' };
const ambKey = (st) => (S.info && S.info.loops['amb_' + st] ? 'amb_' + st : AMB[st] || 'amb_highland');
const bgmOf = (st) => (S.info && S.info.bgm[st] ? st : 'nobeyama');
function need(st) {
  if (!S.info) return;
  const b = bgmOf(st), a = ambKey(st);
  for (const k of [b, b + '_end']) if (!S.bgm[k] && S.info.bgm[k]) loadSound(DIR + 'bgm_' + k + '.m4a').then((x) => { if (x) S.bgm[k] = x; });
  if (!S.loops[a]) loadSound(DIR + a + '.m4a').then((x) => { if (x) S.loops[a] = x; });
}
/* 새소리(아주 드물게 · 끌 수 있음): 노베야마 = 종다리 · 가와구치코 = 휘파람새 · 다른 역 없음 */
const BIRD = { nobeyama: 'bird_lark', kawaguchiko: 'bird_uguisu' };
let birdAt = 0;
export function setBirds(on) { vols.birds = on ? 1 : 0; try { localStorage.setItem(VKEY, JSON.stringify(vols)); } catch (e) { /* 저장 못 해도 진행 */ } }
function birds(now) {
  const b = BIRD[station];
  if (!b || vols.birds === 0 || !S.info) return;
  if (!birdAt) { birdAt = now + 15000 + Math.random() * 20000; return; }
  if (now < birdAt) return;
  birdAt = now + 30000 + Math.random() * 40000;   /* 30~70초에 한 번 */
  const ks = Object.keys(S.info.sprite).filter((k) => k.startsWith(b));
  if (ks.length) fx(ks[(Math.random() * ks.length) | 0], { vol: 1, pan: (Math.random() - 0.5) * 1.2, bus: 'amb' });
}

/* ---- 내기 ---- */
const counts = {};
function src(buf, o) {
  if (!S.ready || !graph() || ctx.state !== 'running' || !buf) return null;
  const at = ctx.currentTime + Math.max(0, o.delay || 0);
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; s.playbackRate.value = o.rate || 1;
  if (o.loop) { s.loop = true; if (o.loopStart != null) { s.loopStart = o.loopStart; s.loopEnd = o.loopEnd; } }
  const v = o.vol ?? 1;
  if (o.fade) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + o.fade); } else g.gain.value = v;
  let n = s.connect(g);
  if (o.pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); n = n.connect(p); }
  n.connect(bus[o.bus || 'sfx']);
  if (o.loop) s.start(at, o.offset || 0); else s.start(at, o.offset || 0, o.dur);
  let done = false;
  return {
    stop(f = 0.1) { if (done) return; done = true; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + f); try { s.stop(t + f + 0.02); } catch (e) { /* 이미 멈춤 */ } },
    gain(x, sec = 0.2) { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(Math.max(0, x), t + sec); },
    rate(r, sec = 0.5) { s.playbackRate.setTargetAtTime(r, ctx.currentTime, sec / 3); },
  };
}
/** 묶음 한 칸 */
function fx(key, o = {}) {
  const p = S.info && S.info.sprite[key];
  if (!p) return null;
  counts[key] = (counts[key] || 0) + 1;
  return src(S.spr, { ...o, offset: p[0], dur: p[1] });
}
/** 배경음 · 환경음만 잠깐 줄이기(겹치면 깊은 쪽) */
let duckEnd = 0;
function duck(db, hold = 0.2, release = 0.5) {
  if (!S.ready || !graph()) return;
  const t = ctx.currentTime, d = Math.pow(10, db / 20);
  for (const n of [bus.bgmDuck, bus.ambDuck]) {
    const p = n.gain, deeper = t < duckEnd ? Math.min(p.value, d) : d;
    p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.setTargetAtTime(deeper, t, 0.01); p.setTargetAtTime(1, t + 0.03 + hold, release / 3);
  }
  duckEnd = Math.max(duckEnd, t + hold);
}

/* ---- 반복 소리(굴림 · 공회전 · 환경 · 건널목) ---- */
const live = {};
function loopOn(k, vol, busName = 'sfx', fade = 0.6) {
  if (live[k]) { live[k].gain(vol, 0.3); return; }
  const L = S.info && S.info.loops[k];
  if (!L || !S.loops[k]) return;
  live[k] = src(S.loops[k], { loop: true, loopStart: L[0], loopEnd: L[1], offset: L[0], vol, fade, bus: busName });
}
function loopOff(k, fade = 0.6) { if (live[k]) { live[k].stop(fade); delete live[k]; } }

/* ---- 배경음(역마다 주제 선율 편곡 · 지금은 노베야마 한 곡 — 다른 역도 이 곡) ---- */
let bgmNow = null, bgmHold = 0, slow = false;
function bgmKey(st) { return bgmOf(st); }
function bgmStart(st) {
  const k = bgmKey(st), b = S.bgm[k], I = S.info && S.info.bgm[k];
  if (!b || (bgmNow && bgmNow.key === k)) return;
  bgmStop(0.5);
  const h = src(b, { loop: true, loopStart: I.loop[0], loopEnd: I.loop[1], vol: slow ? 0.7 : 1, fade: 1.5, bus: 'bgm' });
  if (h) bgmNow = { key: k, h };
}
function bgmStop(f = 0.6) { if (bgmNow) { bgmNow.h.stop(f); bgmNow = null; } }

/* ================= 게임이 부르는 것 ================= */
let electric = false, streak = 0, murmurAt = 0, bellAt = 0, xingUntil = 0, tapN = 0, inPlay = false;
const said = new Set(), passed = new Set();
/** 판 시작 */
export function start(st, isElectric) {
  if (!ON) return;
  station = st || 'nobeyama'; electric = !!isElectric; streak = 0; said.clear(); passed.clear(); inPlay = true; birdAt = 0;
  if (!S.ready) { load(); return; }
  need(station);
  bgmStop(0.3); bgmHold = performance.now() + 900;
}
/** 판 안 매 틱(main artTick): 열차 달리는 소리 · 출발 예고 · 승강장에서 다시 떠남 · 환경 */
export function tick(sim, ctl, h) {
  if (!ON || !S.ready) return;
  syncMaster();
  const now = performance.now(), tickS = h.tickMs / 1000;
  /* 2 달리는 소리: 화면 아래(가까운) 순서 — 1등 크게 · 2등 절반 · 나머지 아주 작게 */
  const moving = sim.trains.filter((t) => t.state === 'moving').map((t) => ({ t, y: Math.max(h.y(t.from), h.y(t.to)) })).sort((a, b) => b.y - a.y);
  moving.forEach(({ t }, rank) => {
    if (t.departTick !== sim.tick) return;
    const vol = rank === 0 ? 1 : rank === 1 ? 0.5 : 0.15, pan = h.pan(t.from), dur = t.total * tickS;
    const frog = h.board.isSwitch(t.from) || h.board.isMerge(t.from);
    wheels(t, dur, vol, pan, frog, rank);
    /* 6 승강장에서 다시 떠남(되돌아 · 통과 역): 문 닫힘 · 짧은 벨 · 힘 받는 굴림 */
    if (h.pass && t.color === h.pass) { if (h.atPlatform(t.from) && !passed.has(t.id)) { passed.add(t.id); fx('passby', { vol: 1, pan }); } }   /* 통과 열차: 승강장 줄을 서지 않고 지나감 */
    else if (h.isDock(t.from)) depart(pan, true);
  });
  const n = Math.min(2, moving.length);
  if (n) loopOn('roll', 0.45 + 0.3 * n); else loopOff('roll', 0.8);
  if (!electric && sim.trains.some((t) => t.state !== 'gone')) loopOn('idle', 0.8); else loopOff('idle', 0.8);
  /* 1 출발 예고: 입구 쪽(좌우) · 색마다 음 — 판에 들어오기 약 1.7초 전 한 번 */
  if (ctl) {
    const per = {};
    for (const u of ctl.upcoming(sim)) {
      const k = per[u.wave] = (per[u.wave] ?? (u.wave === ctl.i ? ctl.j : 0)) + (per[u.wave] === undefined ? 0 : 1);
      const id = u.wave + ':' + k;
      if (u.eta <= 14 && u.eta >= 0 && !said.has(id)) {
        said.add(id);
        const pan = h.gatePan(u.gate);
        fx('pre_' + (S.info.colorNote[u.color] ? u.color : 'R'), { vol: 1, pan });
        fx('approach', { vol: 0.9, pan, delay: 0.05 });
      }
    }
  }
  if (live.xing && now > xingUntil) loopOff('xing', 0.15);
}
/* 열차 종류마다 무게 · 빠르기(빠르기 = 녹음 빠르기 · 음높이) */
function body(t) {
  if (t.color === 'K') return { rate: 1.1, g: 0.6, two: false };            /* 회송: 빈 차 · 가볍게 */
  if (t.kind === 'X' || t.color === 'W') return { rate: 0.93, g: 1.2, two: true };   /* 급행 · 통과: 무겁고 빠르게 */
  if (t.kind === 'H') return { rate: 0.82, g: 1.3, two: true };             /* 화물(앞으로) */
  return electric ? { rate: 1.06, g: 0.85, two: true } : { rate: 1, g: 1, two: true };   /* 전동차 · 디젤 동차 */
}
let jn = 0, lastRail = 0;
function wheels(t, dur, vol, pan, frog, rank) {
  const b = body(t), now = performance.now();
  if (frog && rank <= 1) { fx('frog' + (jn++ % 2), { vol: vol * b.g, pan, rate: b.rate * (0.97 + Math.random() * 0.06) }); lastRail = now; return; }
  if (rank >= 2 && Math.random() < 0.5) return;
  if (rank === 0 && now - lastRail < 220) return;
  fx('joint' + (jn++ % 5), { vol: vol * b.g, pan, rate: b.rate * (0.96 + Math.random() * 0.08) });
  if (rank === 0) lastRail = now;
  if (b.two && rank === 0 && dur > 0.5) fx('joint' + ((jn + 2) % 5), { vol: vol * b.g * 0.8, pan, rate: b.rate * (0.96 + Math.random() * 0.08), delay: dur * 0.56 });
}
/** 3 승강장 도착: 브레이크 · 웅성거림 · 맞으면 성공음(색 기준 음에서 이어 맞힐수록 한 칸씩 위) */
export function arrive(color, ok, pan) {
  if (!ON || !S.ready) return;
  if (!ok) fx('brake', { vol: 0.8, pan });   /* 맞은 도착의 브레이크는 artEvent 가 brake(0.9) 로 이미 냄 */
  const now = performance.now();
  if (now - murmurAt > 3500) { murmurAt = now; fx('murmur' + ((Math.random() * 2) | 0), { vol: 1, pan: pan * 0.5, delay: 0.3, bus: 'amb' }); }
  if (!ok) { miss(); return; }
  const P = S.info.penta, base = P.indexOf(S.info.colorNote[color] || 65);
  const m = P[Math.min(P.length - 1, Math.max(0, base) + streak)];
  streak++;
  duck(-5, 0.5);
  fx('ok' + m, { vol: 1, delay: 0.05 });
}
/** 7 잘못 도착: 부드러운 낮은 음('아쉽다') */
export function miss() { if (!ON || !S.ready) return; streak = 0; duck(-5, 0.6); fx('mis', { vol: 1, delay: 0.05 }); }
/** 8 충돌: 쇠 부딪힘 + 브레이크 · 배경음 잠깐 멈춤 */
export function crash() {
  if (!ON || !S.ready) return;
  streak = 0; fx('crash', { vol: 1 }); fx('brake', { vol: 0.7, delay: 0.1 });
  bgmStop(0.25); bgmHold = performance.now() + 2200;
}
/** 4 조작: 분기기(레버 두 방향 번갈아) · 신호 빨강(세움) · 파랑(출발) — 누른 순간 바로 · 가장 또렷 */
export function tap() { if (!ON || !S.ready) return; duck(-3, 0.12, 0.3); fx('tap' + (tapN++ % 2), { vol: 1 }); }
export function sigRed() { if (!ON || !S.ready) return; duck(-3, 0.12, 0.3); fx('sig_red', { vol: 1 }); }
/** 신호 상황판(12-28): 세운 열차 앞이 막 비었음 — 출발음을 작고 높게 한 번 */
export function sigClear(pan = 0) { if (ON && S.ready) fx('sig_go', { vol: 0.4, rate: 1.5, pan }); }
export function sigGo() { if (!ON || !S.ready) return; duck(-3, 0.12, 0.3); fx('sig_go', { vol: 1 }); }
/** 브레이크(도착 0.9 · 꾹에 걸려 막 섬 0.55 · 비상 정지 1.3) — 크기는 제곱으로(작은 건 더 작게) */
export function brake(v, pan = 0) { if (ON && S.ready) fx('brake', { vol: Math.min(1, v * v), pan }); }
/** 6 다시 출발(창에서 열차가 떠날 때도) */
export function depart(pan = 0, fromBoard = false) {
  if (!ON || !S.ready) return;
  const now = performance.now();
  fx('door_close', { vol: fromBoard ? 0.6 : 0.9, pan });
  if (now - bellAt > 4000) { bellAt = now; fx('dep_bell', { vol: 1, pan, delay: 0.35 }); }
  fx('motor', { vol: fromBoard ? 0.6 : 0.9, pan, delay: 0.5 });
}
/** 10 아슬아슬 · 바짝 · 급행 기적(멀리) · 건널목 */
export function near() { if (ON && S.ready) { duck(-5, 0.4); fx('near', { vol: 1 }); } }
/** 러시 시험판: 묶음 한 칸을 그대로(크기 · 높이 · 좌우 · db = 배경음 잠깐 낮춤) · 달리는 열차 수만큼 굴림 소리 */
export function one(key, o = {}) { if (!ON || !S.ready) return; syncMaster(); if (o.db) duck(o.db, o.hold || 0.3); fx(key, o); }
export function rolling(n) { if (!ON || !S.ready) return; syncMaster(); if (n) loopOn('roll', 0.35 + 0.16 * Math.min(5, n)); else loopOff('roll', 0.6); }
export function two() { if (ON && S.ready) fx('two', { vol: 1 }); }
export function horn(pan = 0) { if (ON && S.ready) fx('horn', { vol: 1, pan }); }
export function xing() { if (!ON || !S.ready) return; xingUntil = performance.now() + 600; loopOn('xing', 1); }
/** 설정에서 크기 바꿀 때 그 갈래로 짧게 들려 줌 */
export function preview(k) {
  if (!ON || !S.ready) return;
  if (k === 'sfx') fx('tap0', { vol: 1 });
  else if (k === 'amb') fx('murmur0', { vol: 1, bus: 'amb' });
  else if (!bgmNow) { const b = S.bgm[bgmOf(station) + '_end']; if (b) { const h = src(b, { vol: 1, bus: 'bgm' }); if (h) setTimeout(() => h.stop(0.5), 2500); } }
}
/** 9 화면 소리 */
export function screen(k, i = 0) {
  if (!ON || !S.ready) return;
  if (k === 'wave-start') fx('wave_start', { vol: 1 });
  else if (k === 'wave-end') fx('wave_end', { vol: 1 });
  else if (k === 'allclear') { duck(-6, 1.0); fx('allclear', { vol: 1 }); }
  else if (k === 'star') fx('star' + Math.min(2, i), { vol: 1 });
  else if (k === 'card') fx('card', { vol: 1 });
  else if (k === 'button') fx('button', { vol: 1 });
  else if (k === 'tick') fx('tick', { vol: 1 });
  else if (k === 'whoosh') fx('whoosh', { vol: 1 });
}
/** 5 환경 + 배경음(판 안에서만 · 멈춤 · 결과 때 내림) */
export function ambience(on) {
  if (!ON || !S.ready) return;
  if (!on) { for (const k of Object.keys(live)) if (k.startsWith('amb_')) loopOff(k, 0.8); loopOff('roll', 0.5); loopOff('idle', 0.6); loopOff('xing', 0.2); if (inPlay) bgmStop(0.6); return; }
  inPlay = true;
  loopOn(ambKey(station), 1, 'amb', 2.5);
  birds(performance.now());
  if (!bgmNow && performance.now() > bgmHold) bgmStart(station);
}
/** 조준 슬로: 배경음 -3dB */
export function slowMusic(on) { if (!ON || on === slow) return; slow = on; if (bgmNow) bgmNow.h.gain(on ? 0.7 : 1, 0.15); }
/** 결과: 판 배경음을 내리고 그 역 곡의 짧은 끝맺음 한 번 */
export function result(after = 1.4) {
  if (!ON || !S.ready) return;
  inPlay = false;
  for (const k of Object.keys(live)) loopOff(k, 0.6);
  bgmStop(0.8);
  const k = S.bgm[bgmOf(station) + '_end'] ? bgmOf(station) + '_end' : 'nobeyama_end';
  setTimeout(() => { if (!inPlay && S.bgm[k]) src(S.bgm[k], { vol: 1, bus: 'bgm' }); }, after * 1000);
}
export function stopAll() { if (!ON) return; for (const k of Object.keys(live)) loopOff(k, 0.5); bgmStop(0.6); }

/* ================= 게임 사건 → 소리 표(대표 12-11 '효과음도 다 만들고') =================
   판 사건(engine.js · waves.js 의 type)과 화면 사건 전부. 칸: [어디서 내나, 쓰는 소리 칸들]
   tools/sound/sound_cover.mjs 가 코드에서 사건 이름을 뽑아 이 표와 맞춰 '소리 없음 0'을 검사함 */
export const COVER = {
  /* 판 사건 — 열차 */
  spawn: ['tick(출발 예고) · ev(급행 · 통과 기적)', ['pre_R', 'approach', 'horn']],
  deliver: ['main → arrive(색 · 맞음) + brake', ['brake', 'murmur0', 'ok65']],
  mis: ['main → arrive(틀림)', ['brake', 'mis']],
  one: ['audio graze → near', ['near']],
  two: ['main → two', ['two']],
  crash: ['audio crash → crash', ['crash', 'brake']],
  exit: ['ev → leave', ['leave']],
  shunt: ['ev → shunt', ['shunt']],
  swap: ['ev → swap(하이지마 측선 기관차 바꿔 달기 시작 · 12-12 — 소리 담당이 채움)', ['swap']],
  connect: ['ev → connect(미타카 접속 · 갈아탐 · 12-12 — 소리 담당이 채움)', ['connect']],
  'conn-miss': ['ev → conn-miss(미타카 접속 놓침 · 12-12 — 소리 담당이 채움)', ['conn-miss']],
  'conn-first': ['ev → conn-first(미타카 쌍의 첫째 도착 · 12-12 — 소리 담당이 채움)', ['conn-first']],
  'jam-late': ['ev → jam-late(신주쿠 러시 막힘 · 12-12 — 소리 담당이 채움)', ['jam-late']],
  flow: ['ev → flow(신주쿠 착착 · 이어질수록 음 높게 · 12-12 — 소리 담당이 채움)', ['flow']],
  /* 판 사건 — 웨이브 · 신호 · 건널목 */
  'wave-start': ['main → screen', ['wave_start']],
  'wave-end': ['main → cadence(모두 도착) · screen(웨이브 끝)', ['allclear', 'wave_end']],
  'wave-fail': ['ev', ['wave_fail']],
  'sig-late': ['ev', ['warn']],
  'sig-auto': ['audio rel → sigGo', ['sig_go']],
  'dep-late': ['ev', ['warn']],
  'dep-auto': ['ev', ['tap0']],
  'x-estop': ['audio brake(1.3) + ev', ['brake', 'warn']],
  'x-just': ['ev', ['just']],
  'car-wait': ['ev(작게)', ['warn']],
  'bar-up': ['ev', ['bar_up']],
  /* 손 · 화면 사건 */
  'ui:switch': ['분기기 누름', ['tap0', 'tap1']],
  'ui:signal-red': ['신호 빨강(세움) · 꾹 잡기', ['sig_red']],
  'ui:signal-go': ['신호 파랑(출발) · 꾹 놓기', ['sig_go']],
  'ui:barrier': ['건널목 차단기 손으로', ['bar_down', 'bar_up']],
  'ui:held': ['꾹에 걸려 막 선 열차', ['brake']],
  'ui:cond-no': ['조건 카드 횟수 다 씀', ['deny']],
  'ui:coach': ['안내 말풍선', ['tip']],
  'ui:first-card': ['처음 만난 차 카드', ['card']],
  'ui:button': ['화면 단추 모두', ['button']],
  'ui:door': ['승강장 창 · 문 열림 · 웅성거림', ['door_open', 'murmur1']],
  'ui:depart': ['승강장 창 · 다시 출발 · 승강장에서 떠남', ['door_close', 'dep_bell', 'motor']],
  'ui:passby': ['통과 열차가 승강장을 지나감', ['passby']],
  'ui:running': ['달리는 소리(종류별) · 굴림 · 공회전', ['joint0', 'frog0']],
  'ui:crossing': ['건널목 경보(차단기 내려간 동안)', []],
  'ui:slow': ['조준 슬로(배경음 낮춤)', []],
  'ui:stars': ['결과 별', ['star0', 'star1', 'star2']],
  'ui:result-count': ['결과 열차 줄 셈', ['tick']],
  'ui:result-music': ['결과 끝맺음(그 역 곡)', []],
  'ui:card': ['도감 카드', ['card']],
  'ui:map': ['노선도 열기', ['map_open']],
  'ui:travel': ['다음 역 이동 · 도착', ['whoosh', 'travel_arrive']],
  'ui:ambience': ['역 환경음 · 비 · 눈 · 새(아주 가끔)', ['bird_lark0', 'bird_uguisu0']],
};
/** 판 사건 중 다른 길로 소리가 안 나는 것 */
export function ev(e, h = {}) {
  if (!ON || !S.ready) return;
  const t = e.type;
  if (t === 'exit') fx('leave', { vol: 1, pan: h.pan || 0 });
  else if (t === 'shunt') fx('shunt', { vol: 1, pan: h.pan || 0 });
  else if (t === 'swap') fx('swap', { vol: 1, pan: h.pan || 0 });
  else if (t === 'connect' || t === 'conn-miss' || t === 'conn-first' || t === 'jam-late' || t === 'flow') fx(t, { vol: 1, pan: h.pan || 0 });   /* 접속(미타카) — 소리 칸은 소리 담당이 채움(없으면 조용) */   /* 기관차 바꿔 달기(하이지마) — 소리 'swap' 은 소리 담당이 채움(없으면 조용) */
  else if (t === 'wave-fail') { duck(-5, 0.6); fx('wave_fail', { vol: 1, delay: 0.5 }); }
  else if (t === 'sig-late' || t === 'dep-late' || t === 'x-estop') { duck(-4, 0.4); fx('warn', { vol: 1 }); }
  else if (t === 'car-wait') fx('warn', { vol: 0.5 });
  else if (t === 'dep-auto') fx('tap' + (tapN++ % 2), { vol: 0.8 });
  else if (t === 'x-just') { duck(-4, 0.4); fx('just', { vol: 1 }); }
  else if (t === 'bar-up') fx('bar_up', { vol: 1 });
  else if (t === 'spawn' && h.pass) fx('horn', { vol: 0.8, pan: h.pan || 0 });
}
/** 손 · 화면 사건 */
export function ui(k, o = {}) {
  if (!ON || !S.ready) return;
  if (k === 'barrier') fx(o.down ? 'bar_down' : 'bar_up', { vol: 1 });
  else if (k === 'cond-no') fx('deny', { vol: 1 });
  else if (k === 'coach') fx('tip', { vol: 1 });
  else if (k === 'first-card') fx('card', { vol: 0.8 });
  else if (k === 'map') fx('map_open', { vol: 1 });
  else if (k === 'travel-arrive') fx('travel_arrive', { vol: 1 });
  else if (k === 'door') { fx('door_open', { vol: 1, pan: 0.25 }); const now = performance.now(); if (now - murmurAt > 3500) { murmurAt = now; fx('murmur1', { vol: 1, pan: 0.2, delay: 0.4, bus: 'amb' }); } }
}
