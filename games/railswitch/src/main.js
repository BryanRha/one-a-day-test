/* 궤도 스위치 — ① 회색 시제품 (화면 · 입력 · 시계 · 소리)
   판정은 engine.js 가 120ms 틱으로만 한다. 여기는 그 결과를 그리고, 손을 엔진 입력(분기기 방향 · 잡은 분기기)으로 바꾼다.
   질문은 하나: "꾹 → 놓기 → 한 칸 차" 가 손에서 재미있나 (spec v1.1 §15 ①). */
import { buildCore, buildReal, buildRealFrom, REAL_KEYS, cr, COLORS } from './board.js?v=58fe8eec83';
import { REAL } from './realboards.js?v=58fe8eec83';
import { STATIONS } from './stations.js?v=58fe8eec83';
import { CONDS, parseConds } from './conditions.js?v=58fe8eec83';
import { genV11, FIXED } from './script.js?v=58fe8eec83';
import { Sim, RUN_TICKS, scoreParts } from './engine.js?v=58fe8eec83';
import { releaseOutcome, crashAhead } from './predict.js?v=58fe8eec83';
import { SIG_LATE, genWaves, genRoad, WaveCtl, waveScore, N_WAVES, MAX_FAILS, REST } from './waves.js?v=58fe8eec83';
import './art/rec.js?v=58fe8eec83';
import { startSfx, SFX } from '../lib/gamekit/sfx/plinkfx/kit.js?v=58fe8eec83';
import { createFxLayer } from '../lib/gamekit/fx/pixelfx/safe.js?v=58fe8eec83';
import * as fxParry from '../lib/gamekit/fx/pixelfx/src/fx/impacts/parry.js?v=58fe8eec83';
import * as fxCollect from '../lib/gamekit/fx/pixelfx/src/fx/pickups/collect-burst.js?v=58fe8eec83';
import { buildGeom, along } from './art/geom.js?v=58fe8eec83';
import { createBoardArt, DEST, shapePath } from './art/board_art.js?v=58fe8eec83';
import { EMU, loadEmu } from './art/emu.js?v=58fe8eec83';
import { loadTrains, drawTop } from './art/sprites.js?v=58fe8eec83';
import { pickLayout, safeInsets, panelWidth, fitBoard, toScreenV, toVirtV, worldMatrix } from './layout.js?v=58fe8eec83';
import { natureMode, initNature, drawNature, feedTrains, nature, setElectric } from './art/nature_fx.js?v=58fe8eec83';
import { BK, loadBaked, loadSide, loadBirds, sigGeom, sigPlace, drawSignalPiece, drawSignalBoost, drawSignalShade, drawStopBar, drawOver, useSet, m2vRect } from './art/baked.js?v=58fe8eec83';
import { createWindow } from './art/window.js?v=58fe8eec83';
import * as S4 from './art/sound4.js?v=58fe8eec83';   /* 소리 4판(대표 12-11 설계) · ?sound=old 면 예전 */
import { sfx as asfx, preloadArtSounds, resetMelody, arrivalPhrase, cadence, playMelody, engineHum, stopHum, setMelodyGain, sfx2, wheelsOnEdge, idleHum, ambience, stopAll2, preloadV2 , natureSfx, v3Start, slowMusic, departBell, RAIL_ONLY } from './art/audio.js?v=58fe8eec83';
import { plan, autoRoute } from './predict.js?v=58fe8eec83';
import { sigStates, route as wayOf, LOOK_T } from './sigboard.js?v=58fe8eec83';
import { routeOffsets } from './board.js?v=58fe8eec83';
import * as store from './art/store.js?v=58fe8eec83';
import { drawTruck, drawSparks, drawTravel, drawSignal, drawStopTag, drawFinger, drawGateArms, drawXingInfo } from './art/placeholders.js?v=58fe8eec83';
import { mountHowto } from './art/howto.js?v=58fe8eec83';
import { LINE, stopOf, nextOf, renderJourney, miniMapHTML, signHTML as jSign } from './art/journey.js?v=58fe8eec83';
import { showChapter, CHAPTER1 } from './art/chapter.js?v=58fe8eec83';

/* ---------------- 상수 ---------------- */
const TICK_MS = 120;
const ENGAGE_MS = 200;               /* 꾹 인정 */
const SLOW_LOOK = 6;                 /* 짝이 이만큼(틱) 안에 '맞는 순간'이면 슬로 */
const SCAN_K = 8;                    /* 지금 ~ 8틱 뒤에 놓으면 몇 틱 차인지 미리 셈 */
const TILE = 120;                    /* 가상 좌표 한 마디(기획 96u → 폰 폭을 쓰려고 120u · 판정과 무관) */
let BX0 = 60, BX1 = 1020, BY0 = 150, BY1 = 1760;     /* 그리는 판의 가상 범위(완성품 판은 판 크기에 맞춰 다시 정함) */
const nodeX = (c) => 540 + (c - 4) * TILE;
const nodeY = (r) => 330 + r * TILE;
const SNAP = 150;                    /* 누른 곳에서 이 안의 가장 가까운 분기기 */
/* 잡는 반지름은 화면에서 손가락보다 작아지지 않게(12-12 신주쿠 그림 판 · 배율 0.18 이면 150 이 26px) — 화면 32px 아래로는 안 줄임 */
const snapV = () => Math.max(SNAP, view && view.s ? 32 / view.s : SNAP);
const COL = { R: '#ff5a5a', B: '#4ea8ff', Y: '#ffc53d', G: '#59e0a0', K: '#9aa3ad', W: '#eef1f5', T: '#c98a4b' };   /* K = 회송(유치선행 · 12-11 가와구치코) · W = 통과 열차(통과선 · 12-11 다카오) · T = 화물(탱크차 · 12-12 하이지마) */
const SHAPE = { B: 'circle', Y: 'tri', R: 'square', G: 'diamond', K: 'bar', W: 'chev', T: 'hex' };
const NAME = { R: '빨강', B: '파랑', Y: '노랑', G: '초록', K: '회송', W: '통과', T: '화물' };
const SYM = { R: '■', B: '●', Y: '▲', G: '◆', K: '▬', W: '»', T: '⬢' };

const qs = new URLSearchParams(location.search);
/* 조건 카드(?cond= · conditions.js) — 없으면 예전 판 그대로 */
const COND = parseConds(qs);
const MAXF = COND.maxFails || MAX_FAILS;   /* 남은 기회(조건 '기회 한 번' 이면 1) */
const TICK = TICK_MS / COND.speed;          /* 운행 빠르기 조건(러시아워 등) */
let condUse = { sig: 0, sw: 0 };              /* 이번 판에 쓴 횟수 */
const SPEED = Math.max(0.1, Math.min(20, +qs.get('speed') || 1));   /* 봇 · 시험용 배속 */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- 개발 단추 설정 (비교용 · 이 기기에만) ---------------- */
const DEV_KEY = 'rs.v11.dev';
const dev = Object.assign({ mode: 'wave', slow: '2', gesture: '1', stage: '0', motion: 'smooth', beat: '1' }, (() => { try { return JSON.parse(localStorage.getItem(DEV_KEY) || '{}'); } catch (e) { return {}; } })());
for (const k of ['mode', 'slow', 'gesture', 'stage', 'motion', 'beat']) if (qs.has(k)) dev[k] = qs.get(k);
const saveDev = () => { try { localStorage.setItem(DEV_KEY, JSON.stringify(dev)); } catch (e) { /* 저장 못 해도 진행 */ } };

/* ---------------- 소리 (plinkfx 3개: 철컥 lever · 스침 sparkle · 충돌 car-crash) ---------------- */
startSfx({ preload: ['lever', 'sparkle', 'car-crash'], volume: 0.8 });
const snd = (name, o) => { if (S4.ON) return; try { SFX.play(name, o); } catch (e) { /* 소리 실패는 무시 */ } };   /* 12-11 대표 '배경음 · 선로 소리만' */
const buzz = (p) => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) { /* 진동 없음 */ } };

/* ---------------- 상태 ---------------- */
/* 판: 기본 = 핵심 판 map-core · ?board=nobeyama|shinjuku = 실제 역 배선(OSM)을 단순화한 판 */
/* 준비 중인 역(노선도 ready: false — 대표 12-11 '노출되게 하지는 마'): 주소 ?board= 로도 안 열림 · 개발 표시 ?dev=1 이 있을 때만(봇 · 검사 · 굽기 측정) */
const BOARD_ASK = qs.get('board'), BOARD_LOCKED = !!(stopOf(BOARD_ASK) && stopOf(BOARD_ASK).ready === false) && qs.get('dev') !== '1';
const BOARD_KEY = REAL_KEYS.includes(BOARD_ASK) && !BOARD_LOCKED ? BOARD_ASK : null;
/* ?cross=flat (시험 판 · 출시 판 아님): 시골역을 펴기 전 배선 그대로 두고 엇갈림을 평면 교차로 — 규칙 · 그림 확인용 */
const XTEST = !!(BOARD_KEY && qs.get('cross') === 'flat' && REAL[BOARD_KEY].alt && REAL[BOARD_KEY].alt.diamond);
const board = BOARD_KEY ? (XTEST ? buildRealFrom(REAL[BOARD_KEY].alt.diamond) : buildReal(BOARD_KEY)) : buildCore();
/* ② 수직 단면: 노베야마 판은 완성품 그림이 기본 · ?gray=1 이면 예전 회색 판(나란히 비교용) */
/* 완성품 판(구운 판 · 옆 띠)이 있는 역 · 역마다 다른 것: 건널목 길 · 잎 날림(가을) — 그림 자료는 assets/track/<역>/ · side/<역>/ (tools/track_sync.sh) */
/* 역마다 다른 것(완성품 판 여부 · 건널목 길 · 잎 · 눈 · 전철 · 줄 높이 · 소개 · 승객)은 stations.js 한 곳 — 새 역은 tools/station/README.md */
const ART_STA = STATIONS;
/* ?board=<역>&artprev=1 = 구운 판 없이 완성품 판 규칙(칸 200u · ROWY)으로만 펴 봄 — 아트 굽기 준비용 측정(tools/station/keep_dump.mjs) */
const ARTPREV = !!ART_STA[BOARD_KEY] && qs.get('artprev') === '1';
const ART = !!ART_STA[BOARD_KEY] && qs.get('gray') !== '1' && (ART_STA[BOARD_KEY].art || ARTPREV);
const STA = ART_STA[BOARD_KEY] || ART_STA.nobeyama;
/* 작은 재미(대표 12-10 '디테일한 재미'): 하나씩 끌 수 있게 · ?fun=0 = 전부 끔 · ?nofun=grade,ontime,sparks,first,ticker */
const FUN = (() => { const off = qs.get('fun') === '0', no = (qs.get('nofun') || '').split(','); const f = (k) => !off && !no.includes(k); return { grade: f('grade'), ontime: f('ontime'), sparks: f('sparks'), first: f('first'), ticker: f('ticker') }; })();
/* 소리 2판이 기본 · ?sfx=v1 = 예전 소리(전/후 비교 녹음용) */
const SV1 = qs.get('sfx') === 'v1';
if (ART) {
  Object.assign(COL, DEST);
  Object.assign(NAME, { R: '빨강', B: '파랑', Y: '노랑', G: '초록', K: '회송', W: '통과', T: '화물' });
  document.body.classList.add('art');
}
/* 아래 장면(승강장 창) = 얇은 띠(12-11 대표 결정 'C' — 세로 화면: 열차 · 산만 · 역명판 숨김 · 발차 안내 1줄 · 조금 멀리서 그림) */
/* 같은 역 다른 판(?var=crossing · 완성품 판만): 건널목 — 정지점도 꾹 할 수 있는 자리 */
if (ART && qs.get('var') === 'crossing' && board.real.variants && board.real.variants.crossing) board.variant = 'crossing';
/* 건널목 판(12-10 정정): 열차는 그대로 달리고 플레이어가 차단기를 톡 = 내림/올림(도로의 차를 막음) */
const XING = board.variant === 'crossing';
const SWITCHES = board.switches;
/* 세우기(대표 12-10 '세우는 것도 스위치로'): 기본 = 신호기 — 분기기 앞(건널목 판은 정지점)에 따로 선 신호기를 톡 = 빨강/파랑.
   ?stop=hold = 예전 꾹(누르는 동안 섬 · 비교용). 엔진에는 같은 '세우는 점'(sim.holds) — 손으로 켜고 끄는 방식만 다름 */
const SIGMODE = qs.get('stop') !== 'hold';
/* 신호기 시안(구운 판 · 대표 12-10 '수시로 바꿔 보며'): ?sig=A|B|C|D · 기본 D(일본식 둥근 배경판) */
const SIGV = (qs.get('sig') || 'D').toUpperCase().replace(/[^ABCD]/g, '') || 'D';
/* 되돌아 나가기 판(후지산역): 목 앞 들어오는 선에도 신호기(분기기가 아닌 신호기 자리 · board.sigNodes) */
const SIGS = [...SWITCHES, ...board.sigNodes];
const REV = !!board.reverse;
const PRESS = SWITCHES;
let BARS = [];                       /* 차단기 누름 자리(가상) — 선로가 길을 건너는 자리마다(건널목 그 자리에서 톡) */
let SIGINFO = new Map();             /* 신호기 그림 자리: 머리 · 기둥 밑 · 정지점 · 선로 방향 */
const BARRIER_AUTO = qs.get('barrier') !== 'manual';   /* 올림 자동(기본) · ?barrier=manual = 예전 손 올림(비교용) */
let SIGXY = new Map();               /* 신호기 누름 자리(가상 좌표) — 화면 크기마다 다시 놓음(placeSignals) */
let redOrder = [];                   /* 빨강으로 바꾼 순서(예상 차 · 슬로는 마지막 것) */
const lastSig = new Map();
/* 신호 상황판(12-28 · 신주쿠부터): 보이는 것만 바뀜 — 판정 · 점수 · 별은 그대로. 틱 · 누름마다 한 번 셈 */
const SIGBOARD = SIGMODE && (qs.has('sigboard') ? qs.get('sigboard') !== '0' : !!STA.sigBoard);
let sigB = { key: '', m: new Map() };
const sigOpenAt = new Map();         /* 세운 열차 앞이 막 빈 때(번쩍 · 소리) */
function sigBoard() {
  const key = sim.tick + '|' + sim.flips + '|' + [...sim.holds].join();
  if (sigB.sim !== sim) { sigB = { sim, key: '', m: new Map() }; sigOpenAt.clear(); }
  if (sigB.key !== key) {
    const m = sigStates(sim, SIGS);
    for (const [S, v] of m) {
      const was = sigB.m.get(S);
      if (!v.open) sigOpenAt.delete(S);
      /* 막혀 있다가 막 빈 순간만(처음부터 비어 있던 자리는 조용히) */
      else if (was && was.st === 'held' && !was.open && was.tid === v.tid && was.ready && phase === 'play') { sigOpenAt.set(S, performance.now()); if (ART && !SV1) S4.sigClear(panOf(P(S)[0])); buzz(6); }
      const t = v.tid === null ? null : sim.trains.find((x) => x.id === v.tid);
      v.ready = !!(t && t.state === 'node' && t.node === S && sim.tick >= t.dwellUntil);
    }
    sigB = { sim, key, m };
  }
  return sigB.m;
}
/* 다가오는 열차 길: 다음 신호까지 LOOK_T 틱 안인 열차 · 가까운 열차가 위 */
function drawWays(g, alpha) {
  const L = [];
  for (const t of sim.active) {
    if (t.state === 'node' && (sim.holds.has(t.node) || sim.tick < t.dwellUntil - 8)) continue;   /* 서 있는 열차는 빨강 표시가 말함 · 승강장에서는 떠나기 1초 전부터 */
    const r = wayOf(sim, t, true), keys = [];
    let p0 = 0;
    if (t.state === 'moving') { keys.push(t.from + '>' + t.to); p0 = motionP(t, alpha); }
    const past = !!t.dest;
    for (const [n, , nxt] of r) { if (nxt === null || (!past && board.kind.get(n) === 'dock')) break; keys.push(n + '>' + nxt); }
    const s = r.find((q) => SIGXY.has(q[0]) && board.isSwitch(q[0]));
    const d = past ? 0 : s ? s[1] - sim.tick : 0;
    if (!keys.length || d > LOOK_T) continue;
    L.push({ t, keys, p0, d, past });
  }
  L.sort((x, y) => y.past - x.past || y.d - x.d);
  for (const q of L) ARTB.drawTrainWay(g, q.keys, q.p0, COL[q.t.color], q.past ? 0.7 : 1 - 0.4 * Math.max(0, q.d) / LOOK_T);
}
const sigRedAt = new Map();          /* 신호기가 빨강이 된 때(처음 1초 깜빡임) */
const STOPANG = new Map();           /* 정지 막대 자리: 구운 정지 자리에 가장 가까운, 그 분기기로 들어오는 선로(PRED_IN → S)의 게임 곡선 점 [x, y, 방향] */
function stopAt(S) {
  if (STOPANG.has(S)) return STOPANG.get(S);
  const p = BK.sig.places.get(S); let best = 1e18, at = null;
  const in1 = [...GEOM.curves.values()].filter((c) => c.b === S), into = [...in1, ...[...GEOM.curves.values()].filter((c) => in1.some((q) => q.a === c.b))];   /* 들어오는 선 두 칸 */
  if (p && p.stop) for (const c of (into.length ? into : [...GEOM.curves.values()])) for (const q of c.pts) { const d = (q[0] - p.stop[0]) ** 2 + (q[1] - p.stop[1]) ** 2; if (d < best) { best = d; at = q; } }
  STOPANG.set(S, at); return at;
}
const PRED_IN = new Map();           /* 점 -> 들어오는 점(신호기를 선로 위쪽으로 놓으려고) */
for (const [n, outs] of board.out) for (const m of outs) if (!PRED_IN.has(m)) PRED_IN.set(m, n);
const MERGES = board.merges;
/* 실제 역 판: 칸 · 줄을 같은 가상 판(가로 90~990 · 세로 330~1650)에 맞춤 — 칸 최대 200u · 줄 최대 150u (12-10 접힌 폴드 344 기준: 가로를 넓혀 신주쿠 분기기 사이 44px 넘게) */
const RL = board.pos ? (() => {
  const xs = [...board.pos.values()].map((p) => p[0]), ys = [...board.pos.values()].map((p) => p[1]);
  const cmin = Math.min(...xs), cmax = Math.max(...xs), rmax = Math.max(...ys);
  return { cx: (cmin + cmax) / 2, tx: Math.min(200, 900 / Math.max(1, cmax - cmin)), ty: Math.min(150, 1320 / Math.max(1, rmax)) };
})() : null;
/* 완성품 판: 칸 200u · 줄 100u(가로를 넓게 — 분기기 사이 누름 여유 · 건넘선 기울기) */
/* 줄 간격은 고르지 않게(그림만): 먼 접근 선로는 촘촘히 · 분기기 → 합류 → 승강장은 넓게(건넘선 S 곡선 · 승강장 길이) */
/* 펴기 판(12-10 · 건넘선 둘을 앞뒤로): 4→5줄 · 6→7줄이 건넘선 — 그 두 칸을 넓게 */
const ROWY = ART && ART_STA[BOARD_KEY] && ART_STA[BOARD_KEY].rowY ? ART_STA[BOARD_KEY].rowY : board.real && board.real.relayout === 'ladder' ? [0, 85, 170, 255, 340, 490, 590, 740, 860] : [0, 85, 170, 255, 340, 425, 540, 690, 810];
/* 그림 판 칸 너비(가상 u · 기본 200): 선이 많은 역(미타카 · 신주쿠)은 좁혀 세로 폰에서 판을 크게(12-12 총괄 '노는 자리가 가운데 띠에 몰림 · 열차 10px') — 굽기도 이 값(keep_make colW) */
const COLW = ART && ART_STA[BOARD_KEY] && ART_STA[BOARD_KEY].colW ? ART_STA[BOARD_KEY].colW : 200;
const rowY = (r) => { const i = Math.max(0, Math.min(ROWY.length - 2, Math.floor(r))); return ROWY[i] + (ROWY[i + 1] - ROWY[i]) * (r - i); };
const XPOS = new Map();             /* 평면 교차 자리(화면 · 가상 좌표) — 그림의 실제 엇갈림 자리(완성품 판은 곡선끼리 만나는 점) */
const P0 = ART
  ? (n) => { const [c, r] = board.pos.get(n); return [540 + (c - RL.cx) * COLW, 330 + rowY(r)]; }
  : RL
    ? (n) => { const [c, r] = board.pos.get(n); return [540 + (c - RL.cx) * RL.tx, 330 + r * RL.ty]; }
    : (n) => { const [c, r] = cr(n); return [nodeX(c), nodeY(r)]; };
const P = (n) => XPOS.get(n) || P0(n);
for (const X of board.xings) { const [a, b] = X.keys[0].split('>').map(Number), [c, d] = X.keys[1].split('>').map(Number); const pa = P0(a), pb = P0(b), pc = P0(c), pd = P0(d);
  const den = (pb[0] - pa[0]) * (pd[1] - pc[1]) - (pb[1] - pa[1]) * (pd[0] - pc[0]); const t = ((pc[0] - pa[0]) * (pd[1] - pc[1]) - (pc[1] - pa[1]) * (pd[0] - pc[0])) / den;
  XPOS.set(X.id, [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t]); }
let GEOM = null, ARTB = null, WIN = null, winZ = 1;   /* winZ: 얇은 띠에서 옆 장면을 줄여 그린 비(창 좌표 = 장면 좌표 × winZ) */
if (ART) {
  const xs = [...board.pos.values()].map((p) => p[0]), ys = [...board.pos.values()].map((p) => p[1]);
  BX0 = 540 + (Math.min(...xs) - RL.cx - 1.25) * COLW; BX1 = 540 + (Math.max(...xs) - RL.cx + 1.25) * COLW;
  BY0 = 330 - 205; BY1 = 330 + rowY(Math.max(...ys)) + 125;
  GEOM = buildGeom(board, P0);
  for (const C of GEOM.crossings) { const id = board.xingEdge.get(C.top.a + '>' + C.top.b); if (id !== undefined) XPOS.set(id, [C.x, C.y]); }
  ARTB = createBoardArt({ board, P, geom: GEOM, bounds: { x0: BX0, x1: BX1, y0: BY0, y1: BY1 }, road: STA.road, emu: () => !!STA.electric && EMU.ready && qs.get('emu') !== '0' });
  WIN = createWindow();
  if (STA.sideFloor) WIN.floor = STA.sideFloor;   /* 옆 띠 아래 땅 색(저녁 · 밤 역) */
}
/* 되돌아 나가기 회색 판: 그리는 범위를 판에 맞춤(입구 위 미리 보기 · 승강장 띠까지) */
if (!ART && REV) {
  const xs = [...board.pos.values()].map((p) => p[0]), ys = [...board.pos.values()].map((p) => p[1]);
  BX0 = 540 + (Math.min(...xs) - RL.cx) * RL.tx - 250; BX1 = 540 + (Math.max(...xs) - RL.cx) * RL.tx + 250;
  BY0 = 125; BY1 = 330 + Math.max(...ys) * RL.ty + 125;
}
/* 판 맞춤 범위(완성품 판 · 퀄리티 12-11 A-1): 굽기 범위(BX · BY — 좌우 풍경 여백 250u)가 아니라 선로 · 누름 자리(분기기 고리 · 신호기 머리 · 차단기)만
   — 바깥 풍경은 화면 밖으로 잘려도 됨(구운 그림은 그대로 다 깔림) · 위아래(입구 예고 · 승강장 표지)는 그대로 · 신호기 자리가 배율에 따라 바뀌므로 resize 에서 두세 번 맞춰 봄 */
const RING_U = 50;                  /* 분기기 누름 고리 반지름(가상 · board_art RING 과 같음) */
function fitRange(v) {
  if (!ART || !GEOM || qs.get('fit') === 'wide') return { x0: BX0, x1: BX1, y0: BY0, y1: BY1 };
  /* 여유는 가상 단위가 아니라 화면 px 로(fitArea 가 화면 사각형을 줄임) — 배율이 작을수록 여유가 커져 범위가 커지는 되먹임을 없앰 */
  const xs = [...GEOM.curves.values()].flatMap((c) => c.pts.map((q) => q[0]));
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  const add = (x) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); };
  for (const S of PRESS) { add(P(S)[0] - RING_U); add(P(S)[0] + RING_U); }
  if (v) { for (const o of SIGINFO.values()) { add(o.hx); if (o.foot) add(o.foot[0]); } for (const [x] of BARS) add(x); }
  if (ARTB && !(v && v.rot)) for (const q of ARTB.platforms) if (q.signAt) add(q.signAt[0]);   /* 번선 표지(가운데 맞춤 · 반폭 20px 안 — fitArea 여유 34px 가 품음) · 돌린 판은 글자 폭이 판 세로 쪽이라 빼고 */
  else x0 -= 110, x1 += 110;                         /* 신호기 자리 모를 때(첫 맞춤): 선로 옆 여유 */
  /* 위: 선로 · 입구 신호 머리까지(입구 위 빈 풍경은 자름) · 아래: 승강장 표지 · 번선 단추까지 그대로(BY1) */
  let y0 = Math.min(...[...GEOM.curves.values()].flatMap((c) => c.pts.map((q) => q[1])));
  if (v) for (const o of SIGINFO.values()) y0 = Math.min(y0, o.hy);
  return { x0: Math.max(BX0, x0), x1: Math.min(BX1, x1), y0: Math.max(BY0, y0), y1: BY1 };
}
/* 맞춤 사각형: 누름 자리 바깥 여유(옆 34px · 위 28px — 고리 반지름 22px + 화면 끝 막기) · 아래(승강장 표지 쪽)는 BY1 이 이미 품음 · 돌린 판은 세상 x = 화면 세로 */
/* 돌린 판(가로 폰): 위아래 여유를 22px 로 — 높이가 모자란 화면이라 누름 자리 간격(44px)을 먼저 살림 · 분기기 고리는 fitRange 가 이미 품음 */
function fitArea(area, rot) {
  if (!ART || !GEOM || qs.get('fit') === 'wide') return area;
  return rot ? { x: area.x + 28, y: area.y + 22, w: area.w - 28, h: area.h - 44 } : { x: area.x + 34, y: area.y + 28, w: area.w - 68, h: area.h - 28 };
}
const MID_NODE = MERGES[Math.min(3, MERGES.length - 1)] ?? [...board.docks.keys()][0];   /* '전 열차 도착' 글자 자리 */

let sim = null;
let phase = 'title';                 /* title · play · pause · over */
let acc = 0, last = performance.now(), tickMs = TICK, freezeUntil = 0;
let slowOn = false;
let stageIdx = +dev.stage || 0;
let pred = null;                     /* 잡고 있을 때: { S, tid, scan:[결과|null ...], cur } */
let warn = null;                     /* 손대지 않으면 날 충돌 */
let xwarn = null;                    /* 지금 길 그대로면 날 평면 교차 사고(xingAhead) */
let fx = [];                         /* 그림 효과 */
let shake = 0;
let runLog = null;
let ctl = null;                      /* 정리 모드 진행기(무리) — 한 칸 모드면 null */
let waveNote = 0;                    /* 이번 무리 몇 번째 입고(음 높이) */
let sweep = 0;                       /* '전 열차 도착' 불빛 쓸기 시작 시각 */
let replay = null;                   /* 사고 원인 다시 보기 */
let ghosts = [];                     /* 실패한 무리 — 색 바래며 사라지는 열차 */
const WAVE_SEEDS = [1, 2, 3];
const ptrs = new Map();              /* 손가락: id -> { S, down, y0, engaged, first, toggled, passes } */
let holdPtr = null;
let lastToggle = new Map();          /* 분기기 -> 바뀐 시각(레버 움직임) */
let deliverFlash = new Map();        /* 승강장 -> { t, ok } */

const $ = (id) => document.getElementById(id);
const cv = $('cv');
const ctx = cv.getContext('2d');
let view = { s: 1, ox: 0, oy: 0, dpr: 1, w: 0, h: 0 };
let staticLayer = null;
let fxl = null;                      /* pixelfx 도트 이펙트 층(화면 px) */
let arrived = [];                    /* 완성품 판: 승강장에 막 닿은 열차(잠깐 머물다 사라짐) */
let expressSeen = false;             /* 급행 첫 등장 안내 */
let passSeen = false;                /* 통과 열차 첫 등장 안내(다카오) */
let connTip = false;                 /* 접속 쌍 첫 안내(미타카) */
let jamTip = false;                  /* 막힘 지연 첫 안내(신주쿠 러시) */
let lastArrival = null;              /* 발차 LED '도착' 줄 */
let dirLog = [];                     /* 봇: 열차 그림 방향 기록 */
let rsTrace = null;                  /* 녹음 봇: 틱 시각 */
let bellT = 0;                       /* 건널목 종 박자 */

/* ---------------- 화면 맞춤 ---------------- */
/* 보기 틀(layout.js): 레이아웃을 고르고 → 정보판 자리를 CSS 변수로 → HUD · 버튼 · 역 띠 크기를 재서 → 남은 사각형에 판을 맞춤.
   판 중간에 화면을 돌리거나 창 크기가 바뀌어도 여기서 다시 맞춤(시뮬은 그대로 · 그림 층만 새로) */
let layout = 'port';
function resize() {
  const vv = window.visualViewport;
  const w = Math.round(vv ? vv.width : innerWidth), h = Math.round(vv ? vv.height : innerHeight), dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  /* 되돌아 나가기 · 지나가는 역 회색 판(후지산 · 다카오 — 아직 그림 없음)도 가로 폰은 판을 돌림(세로 판 그대로면 분기기 누름 자리가 겹침) */
  layout = ART ? pickLayout(w, h) : (REV || board.through) && pickLayout(w, h) === 'land' ? 'land' : 'port';
  const side = layout !== 'port';
  const ins = safeInsets(), pw = panelWidth(layout, w);
  document.body.classList.toggle('lay-port', !side);
  document.body.classList.toggle('lay-land', layout === 'land');
  document.body.classList.toggle('lay-wide', layout === 'wide');
  document.body.style.setProperty('--pw', pw + 'px');
  const hudH = $('hud').getBoundingClientRect().height + 4;
  lastHudH = hudH;
  const barH = $('bar').getBoundingClientRect().height;
  if (side && ART) {
    /* 정보판: 위에서부터 역 띠(역명판 · 발차 안내 포함) · 맨 아래 버튼 — 역 띠 높이는 폭 × 0.62(넉넉하면) */
    const wt = ins.t + 8, wh = Math.round(Math.max(150, Math.min(h - barH - wt - 8, pw * 0.62)));
    document.body.style.setProperty('--wt', wt + 'px');
    document.body.style.setProperty('--wh', wh + 'px');
    /* 역 띠 아래 빈 칸 = 노선도 띠(64px 넘게 남을 때만) */
    const mt = wt + wh + 8, mh = Math.min(150, h - barH - ins.b - mt - 8), mm = $('minimap');
    if (mm) {
      document.body.style.setProperty('--mt', mt + 'px'); document.body.style.setProperty('--mh', mh + 'px');
      const on = mh >= 64 && !!stopOf(BOARD_KEY);
      if (on) mm.innerHTML = miniMapHTML(BOARD_KEY);
      mm.classList.toggle('hidden', !on);
    }
  } else if ($('minimap')) $('minimap').classList.add('hidden');
  const winH = ART && !side ? $('win').getBoundingClientRect().height : 0;
  const credH = $('credit').classList.contains('hidden') ? 0 : $('credit').getBoundingClientRect().height;
  if (ART) $('credit').style.bottom = side ? (ins.b + 2) + 'px' : (barH + winH) + 'px';
  /* 회색 판 역명판(여정의 다음 역 · .graysign)이 판 위를 덮지 않게 그 아래부터(12-11 다카오 — 판이 길면 입구가 역명판 밑에 깔림) */
  const gs = !ART && !side ? document.querySelector('.graysign') : null;
  const topY = gs ? Math.max(hudH, Math.round(gs.getBoundingClientRect().bottom) + 4) : hudH;
  /* 시작 카드도 역명판 밑에서부터(PC · 가로에서 카드 제목이 역명판에 가리던 것) */
  const gsAll = !ART ? document.querySelector('.graysign') : null;
  if (gsAll) {
    const pad = Math.round(gsAll.getBoundingClientRect().bottom) + 8, card = $('start').querySelector('.card');
    const fits = !side && (!card || !card.offsetHeight || pad + card.offsetHeight + 12 <= h);   /* 가로(옆 패널)는 늘 숨김 — 카드 그림이 나중에 차서 높이가 커져도 안 가리게 */
    $('start').style.paddingTop = fits ? pad + 'px' : '';
    gsAll.classList.toggle('tight', !fits);   /* 카드가 역명판 밑에 다 안 들어가면(가로 폰) 시작 카드 동안 역명판 숨김 · style.css */
  }
  const area = side
    ? { x: ins.l + 6, y: hudH, w: w - pw - ins.r - ins.l - 18, h: h - hudH - ins.b - credH - 6 }
    : { x: 0, y: topY, w, h: Math.max(200, h - topY - barH - winH - credH - 4) };
  const rot = layout === 'land' ? 1 : 0;
  let fr = fitRange(null);
  view = { ...fitBoard(fitArea(area, rot), fr, rot), dpr, w, h, area, layout };
  /* 선로 기준 맞춤: 신호기 자리(배율에 따라 바뀜)를 넣어 다시 → 범위가 거의 안 바뀌면 멈춤 */
  if (ART && GEOM && BK.ready) for (let it = 0; it < 3; it++) {
    placeSignals();
    const nf = fitRange(view);
    if (Math.abs(nf.x0 - fr.x0) < 3 && Math.abs(nf.x1 - fr.x1) < 3 && Math.abs(nf.y0 - fr.y0) < 3) break;
    fr = nf; view = { ...fitBoard(fitArea(area, rot), fr, rot), dpr, w, h, area, layout };
  }
  view.fit = fr;
  BADGE_AT.clear();
  staticLayer = null;
  if (BK.ready) swapSet();
  if (fxl) fxl.resize(w, h, 2);
  if (ART) placeTrackLabels();
  placeSignals();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 60));
/* 화면을 돌린 뒤 윗줄(HUD) 높이가 한 박자 늦게 바뀜(세로 때 두 줄 → 가로 한 줄) — 그때 판 칸을 다시 잼(12-12 하이지마: 돌린 판이 80% 크기로 남아 누름 자리가 붙던 것) */
let lastHudH = 0;
if (window.ResizeObserver) new ResizeObserver(() => { if (view && Math.abs($('hud').getBoundingClientRect().height + 4 - lastHudH) > 1) resize(); }).observe($('hud'));
if (window.visualViewport) visualViewport.addEventListener('resize', resize);   /* 주소창이 줄었다 늘었다 할 때 */


function refreshMini() { const mm = $('minimap'); if (mm && !mm.classList.contains('hidden')) mm.innerHTML = miniMapHTML(BOARD_KEY); }

/* 판 그림 묶음(세로판 · 가로판) 바꿔 끼우기 — 화면을 돌리면 resize 에서 */
function swapSet() {
  if (!BK.sets || !useSet(view.rot === 1)) return;
  staticLayer = null; STOPANG.clear(); placeSignals(); startNature();
}
/* 자연 효과: 소리 좌우 = 화면 x(돌린 판이면 세상 y) · 판 묶음이 바뀌면 다시(식생 · 나무 · 그림자 방향이 그 그림 기준) */
function startNature() {
  if (!GEOM || !ARTB) return;
  const panOf = (x, y) => { const [sx] = toScreen(x, y); return Math.max(-0.8, Math.min(0.8, (sx / Math.max(1, view.w)) * 2 - 1)); };
  const trackPts = [...GEOM.curves.values()].flatMap((c) => c.pts.filter((_, i) => i % 3 === 0).map((q) => [q[0], q[1]]));
  /* 새가 앉지 않을 판정 자리: 분기기 누름 고리 · 신호기 등 · 기둥 밑 · 차단기 — 화면 34px(누름 44px 반지름 + 여유) */
  const AR = 34 / view.s, avoid = [...PRESS.map((S) => [...P(S), AR]), ...[...SIGINFO.values()].flatMap((o) => [[o.hx, o.hy, AR], ...(o.foot ? [[o.foot[0], o.foot[1], AR]] : [])]), ...BARS.map(([x, y]) => [x, y, AR])];
  setElectric(STA.electric);
  initNature({ mode: natureMode(qs), keepRects: ARTB.keepRects(), trackPts, avoid, px: 1 / view.s, leafFall: STA.leafFall, snowFall: STA.snowFall || 0, petalFall: STA.petalFall || 0, rainFall: STA.rainFall || 0, heatHaze: STA.heatHaze || 0, cloudShadow: STA.cloudShadow ?? 0.3, grassWave: STA.grassWave ?? 1, sound: { birds: (e) => natureSfx.birds(panOf(e.x, e.y)), gust: (w) => natureSfx.gust(Math.max(-0.7, Math.min(0.7, (view.rot ? w.y : w.x) * 0.7))) } });
  /* 옆 띠 하늘 구름도 같은 바람으로 */
  const nn = nature(); if (nn && WIN) { WIN.skyFx = (g, w, h, hz) => nn.drawSky(g, w, h, hz); WIN.wind = () => nn.wind; WIN.birdsFx = (g, w, h, hz, kp) => nn.drawSideBirds(g, w, h, hz, kp); if (STA.snowFall || STA.petalFall || STA.rainFall) WIN.snowFx = (g, w, h) => nn.drawSideFall(g, w, h); }
  /* 한여름 아지랑이(하이지마 · gamekit 0.9.8): 판 = 자갈 마당 사각형 안 · 옆 띠 = 지평선 바로 위 띠(먼 층 그린 뒤) */
  if (nn && STA.heatHaze) { nn.setHazeRects((STA.hazeFields || []).map(m2vRect)); if (WIN) WIN.hazeFx = (g, w, h, hz) => nn.drawSideHaze(g, hz - 0.12 * h, hz + 0.03 * h); }   /* 옆 띠 내리는 것(눈 · 꽃잎 · 비 — gamekit 0.9.6) */
}

/* 신호기 자리: 분기기 · 다른 신호기와 화면에서 50px 넘게(누름 44px + 여유) 떨어진 곳 중 선로 위쪽(들어오는 쪽)을 고름.
   기준 화면 = 접힌 폴드 344×882(대표 12-10) — 화면이 바뀌면 그 크기로 다시 놓음 */
/* 승강장 표(가상 [x, y, 반지름]): 번선 표지(26u 네모) · 목적지 판(54u 네모 · 유치선 44u) — 신호 자리 · 검사가 피함 */
function platMarks() {
  if (!ARTB) return [];
  const out = [];
  for (const p of ARTB.platforms) {
    if (p.yard) { const [x, y] = P(p.n); out.push([x, y - 46, 22 * 1.42]); out.push([x + 30, y + 34, 13 * 1.42]); continue; }
    out.push([P(p.n)[0], ARTB.dockY + 84, 27 * 1.42]);
    if (p.signAt) out.push([p.signAt[0], p.signAt[1], 13 * 1.42]);
  }
  return out;
}
function placeSignals() {
  SIGXY = new Map(); SIGINFO = new Map(); BARS = [];
  if (!view) return;
  const D = 50 / view.s;             /* 화면 50px(누름 44px + 여유) — 기준 화면 접힌 폴드 344 */
  if (XING && ARTB) BARS = ARTB.roadCross.map((c) => [c.x, ARTB.ROAD_Y]);
  if (!SIGMODE) return;
  const fixed = [...SWITCHES.map((S) => P(S)), ...BARS];
  const cx0 = (BX0 + BX1) / 2;
  const placed = [];
  /* 판 범위 안 + 지금 보기에서 화면 끝 26px 안쪽(12-12 다카오 새 배치 · 접힌 폴드에서 4번선 출발 신호가 화면 끝 11px — 판 범위만 보면 화면 밖으로 나갈 수 있음) */
  const onScr = (x, y) => { if (!view || !view.w) return true; const [sx, sy] = toScreen(x, y); return sx > 26 && sx < view.w - 26 && sy > 26 && sy < view.h - 26; };
  const ok = (x, y) => x > BX0 + 0.45 * D && x < BX1 - 0.45 * D && y > BY0 + 0.45 * D && y < BY1 - 0.45 * D && onScr(x, y) && markFree(x, y);
  const dmin = (x, y) => Math.min(...[...fixed, ...placed].map((q) => Math.hypot(q[0] - x, q[1] - y)));
  /* 승강장 번호 표지 · 목적지 판(12-12 총괄 '고리가 승강장 번호 · 색 표시를 덮음'): 신호 고리가 그 표에 걸치지 않게 */
  const marks = platMarks();
  const markFree = (x, y) => marks.every(([mx, my, r]) => Math.hypot(mx - x, my - y) >= r * 0.7 + 24 / view.s);   /* 고리(화면 22px) + 여유 2px — layout_check '승강장 표 가림' 과 같은 셈 */
  for (const S of SIGS) {
    const [x, y] = P(S);
    /* 지나가는 역(다카오) 승강장 = 출발 신호기: 승강장 끝(나가는 쪽)에 세움 — 들어오는 쪽에 두면 앞 분기기 신호기로 읽힘 */
    const dep = !!board.through && board.docks.has(S);
    const pr = dep ? P(board.out.get(S)[0]) : PRED_IN.has(S) ? P(PRED_IN.get(S)) : [x, y - 1];
    const len = Math.hypot(pr[0] - x, pr[1] - y) || 1;
    const ux = (pr[0] - x) / len, uy = (pr[1] - y) / len;          /* 들어오는 쪽(위) · 출발 신호기는 나가는 쪽(아래) */
    let nx = -uy, ny = ux;                                         /* 선로에 수직 */
    if ((x + nx - cx0) * (x - cx0) < 0 || Math.abs(x + nx * D - cx0) < Math.abs(x - cx0)) { nx = -nx; ny = -ny; }   /* 바깥쪽 먼저 */
    /* 선로 바로 옆(바깥쪽 → 안쪽) · 정지점에서 조금 위 — 다른 누름 자리와 46px 넘게 떨어진 첫 자리 */
    let pick = null, best = null;
    for (const side of [1, -1]) for (const [bb, o] of [[0.6, 0.75], [0.4, 0.9], [0.85, 0.6], [0.25, 1.0], [1.1, 0.55], [0.6, 1.15], [1.4, 0.6], [1.0, 1.0], [1.6, 0.9]]) {
      const bx = x + ux * bb * D, by = y + uy * bb * D;
      const hx = bx + side * nx * o * D, hy = by + side * ny * o * D;
      if (!ok(hx, hy)) continue;
      const d = dmin(hx, hy);
      if (!best || d > best.d) best = { d, hx, hy, bx, by };
      /* 46px 넘는 자리 중 선로에 가장 가까운 곳(바깥쪽이 같으면 먼저) */
      const cost = o + 0.35 * bb + (side < 0 ? 0.05 : 0);
      if (d >= D && (!pick || cost < pick.cost)) pick = { cost, hx, hy, bx, by };
    }
    /* 출발 신호기가 옆 승강장과 붙어 자리가 없으면(하이지마 6선 · 가로 폰): 선로를 따라 더 아래(나가는 쪽) · 그래도 없으면 승강장 위쪽 — 앞 자리에서 고른 역은 그대로 */
    if (!pick && dep) for (const side of [1, -1]) for (const [bb, o] of [[1.6, 0.35], [2.0, 0.35], [2.4, 0.4], [2.0, 0.7], [2.8, 0.45], [1.3, 0.1], [2.2, 0.1], [3.0, 0.15], [3.6, 0.3], [-0.9, 0.35], [-1.3, 0.4], [-1.7, 0.45]]) {
      const bx = x + ux * bb * D, by = y + uy * bb * D, hx = bx + side * nx * o * D, hy = by + side * ny * o * D;
      if (!ok(hx, hy)) continue;
      const cost = o + 0.35 * bb + (side < 0 ? 0.05 : 0);
      if (dmin(hx, hy) >= D && (!pick || cost < pick.cost)) pick = { cost, hx, hy, bx, by };
    }
    /* 승강장이 촘촘해(신주쿠 8선 · 작은 화면) 위 자리가 다 막히면: 선로 따라 더 위(들어오는 쪽)까지 · 옆으로 더 멀리 넓혀 찾음 — 그래도 없으면 가장 떨어진 자리 */
    if (!pick) for (const side of [1, -1]) for (const bb of [1.0, 1.4, 1.8, 2.2, 2.6, 3.0, 3.5, 4.0]) for (const o of [0.3, 0.6, 0.9, 1.2, 1.5]) {
      const bx = x + ux * bb * D, by = y + uy * bb * D, hx = bx + side * nx * o * D, hy = by + side * ny * o * D;
      if (!ok(hx, hy)) continue;
      const d = dmin(hx, hy);
      if (!best || d > best.d) best = { d, hx, hy, bx, by };
      const cost = o + 0.35 * bb + (side < 0 ? 0.05 : 0);
      if (d >= D && (!pick || cost < pick.cost)) pick = { cost, hx, hy, bx, by };
    }
    const q = pick || best || { hx: x, hy: y - D, bx: x, by: y - 0.5 * D };
    /* 구운 판: 신호기 그림 자리(signals.json · 분기기 앞 16 m 진행 방향 왼쪽)에서 시작해 선로 따라 위아래로 옮겨 보며
       ① 그림(발 ~ 머리)이 건널목 길 띠(ROAD_Y ± 30)에 걸리지 않고 ② 등(누름 자리)이 다른 누름 자리와 50px 넘게 떨어진 가장 가까운 자리
       없으면 위에서 고른 누름 자리에 구운 그림을 맞춰 세움 · 정지 위치 표지는 제자리(열차가 서는 곳) */
    /* 분기기가 아닌 신호 자리(후지산 목 입구 sigNodes · 12-11): 구운 판에 그림 자리(signals.json)가 없음 → 위에서 고른 누름 자리에 같은 구운 신호기 그림을 세움
       정지 표지는 그 마디 조금 앞(열차가 서는 곳) · 화면이 바뀌면 다시 셈(synth) */
    if (ART && BK.ready && BK.sig && (!sigPlace(S) || sigPlace(S).synth) && SIGS.includes(S) && !SWITCHES.includes(S)) {
      const G0 = sigGeom(SIGV), G = view.rot ? { ...G0, hdx: -G0.hdy, hdy: G0.hdx } : G0;
      BK.sig.places.set(S, { foot: [q.hx - G.hdx, q.hy - G.hdy], stop: [x + ux * 0.32 * D, y + uy * 0.32 * D], synth: true });
    }
    if (ART && BK.ready && BK.sig && sigPlace(S)) {
      const G0 = sigGeom(SIGV), F = sigPlace(S).foot;
      /* 돌린 판(가로 폰): 신호기는 화면에 서 있게 그리므로 세상에선 +x 쪽으로 뻗음 → 등 자리 · 길 걸림 셈도 같이 돌림 */
      const G = view.rot ? { ...G0, hdx: -G0.hdy, hdy: G0.hdx, up: G0.half, down: G0.half } : G0;
      const onRoad = (fy) => ARTB && ARTB.ROAD_Y !== undefined && fy - G.up < ARTB.ROAD_Y + 30 && fy + G.down > ARTB.ROAD_Y - 30;
      let got = null;
      for (const dy of [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75, 90, -90, 110, -110, 130, -130, 150, -150, 175, -175, 200, -200]) {
        const fx = F[0], fy = F[1] + dy, hx = fx + G.hdx, hy = fy + G.hdy;
        if (onRoad(fy) || !ok(hx, hy) || dmin(hx, hy) < D) continue;
        got = { fx, fy, hx, hy }; break;
      }
      if (!got) got = { fx: q.hx - G.hdx, fy: q.hy - G.hdy, hx: q.hx, hy: q.hy, fallback: true };
      SIGXY.set(S, [got.hx, got.hy]); SIGINFO.set(S, { baked: true, hx: got.hx, hy: got.hy, foot: [got.fx, got.fy], fallback: !!got.fallback, roadHit: onRoad(got.fy) });
      placed.push([got.hx, got.hy]);
      continue;
    }
    SIGXY.set(S, [q.hx, q.hy]);
    SIGINFO.set(S, { ...q, sx: x + ux * 0.32 * D, sy: y + uy * 0.32 * D, ang: Math.atan2(-uy, -ux) });
    placed.push([q.hx, q.hy]);
  }
}

const toScreen = (x, y) => toScreenV(view, x, y);
const toVirt = (x, y) => toVirtV(view, x, y);

/* ---------------- 판 시작 · 끝 ---------------- */
function newRun() {
  markHowtoSeen();
  if (ART) dev.mode = 'wave';                  /* 완성품 판은 정리 모드만(한 칸 모드는 이번 범위 밖) */
  const st = FIXED[stageIdx % FIXED.length];
  if (dev.mode === 'wave') {
    sim = new Sim(board, [], 3000);
    sim.crashMode = 'continue';                /* 사고 = 그 무리만 실패 */
    const ws = qs.has('wseed') ? +qs.get('wseed') : WAVE_SEEDS[stageIdx % WAVE_SEEDS.length];   /* wseed: 시험용 씨앗 */
    ctl = board.real ? new WaveCtl(genWaves(ws, N_WAVES, board), board.real.waves.rest, SIGMODE, genRoad(ws, board, BARRIER_AUTO)) : new WaveCtl(genWaves(ws), REST, SIGMODE);
    ctl.maxFails = MAXF;
  } else {
    sim = new Sim(board, genV11(st.seed, board));
    ctl = null;
  }
  waveNote = 0; sweep = 0; replay = null; ghosts = []; passSeen = false; connTip = false; jamTip = false; dockY = null;
  acc = 0; tickMs = TICK; freezeUntil = 0; condUse = { sig: 0, sw: 0 }; slowOn = false; pred = null; warn = null; xwarn = null; fx = []; shake = 0;
  ptrs.clear(); holdPtr = null; TRAIL.clear(); lastToggle = new Map(); deliverFlash = new Map(); redOrder = []; lastSig.clear(); sigRedAt.clear(); endCoach(); coachDone.clear(); resize();
  $('pops').innerHTML = '';
  if (ART) { sparks = []; WIN.reset(); resetMelody(); arrived = []; expressSeen = false; lastArrival = null; dirLog = []; $('wpops').innerHTML = ''; show('artres', false); show('cardov', false); show('intro', false); if (!SV1) v3Start(BOARD_KEY || 'nobeyama', !!STA.electric); }
  runLog = {
    at: new Date().toISOString(), mode: dev.mode, board: BOARD_KEY || 'core', stage: st.name, seed: ctl ? WAVE_SEEDS[stageIdx % WAVE_SEEDS.length] : st.seed, slow: dev.slow, gesture: dev.gesture, motion: dev.motion,
    taps: 0, toggles: 0, holds: 0, releases: [], one: 0, two: 0, crash: null, score: 0, delivered: 0, mis: 0, spawn: sim.script.length, secs: 0,
  };
  updateHud();
  phase = 'play';
  last = performance.now();
  show('start', false); show('result', false); show('pause', false);
}

function endRun() {
  if (phase === 'over') return;
  phase = 'over';
  releaseAll();
  if (ctl) return endWaveRun();
  const r = sim.result();
  const p = scoreParts(sim);
  const crashed = r.crash > 0;
  const total = p.deliver + p.one + p.two + (crashed ? 0 : p.clean);
  $('resTitle').textContent = crashed ? '충돌 — 끝' : '90초 완주';
  $('resScore').textContent = total.toLocaleString('ko-KR');
  $('resLine').textContent = `도착 ${r.delivered}/${r.spawnedTotal} · 잘못 도착 ${r.mis} · 충돌 ${r.crash} · 아슬아슬 ${r.oneTick} · 바짝 ${r.twoTick}` + (crashed ? '' : ' · 무사고 +500');
  $('resWhy').textContent = crashed ? crashWhy() : (r.left ? `선로에 남은 열차 ${r.left}대` : '');
  runLog.score = total; runLog.delivered = r.delivered; runLog.mis = r.mis; runLog.one = r.oneTick; runLog.two = r.twoTick; runLog.secs = +(r.tick * 0.12).toFixed(1);
  saveLog(runLog);
  setTimeout(() => show('result', true), crashed ? 900 : 350);
  refreshMini();
}

function endWaveRun() {
  if (ART) return endArtRun();
  const ok = sim.deliveries.filter((d) => d.ok).length, mis = sim.deliveries.length - ok;
  const perfect = ctl.results.filter((r) => !r.failed && r.mis === 0).length;
  const total = waveScore(sim, ctl);
  const lost = ctl.fails >= MAXF;
  $('resTitle').textContent = lost ? `충돌 ${MAXF}번 — 끝` : (perfect === ctl.waves.length ? '모든 웨이브 무사고!' : '운행 완료');
  $('resScore').textContent = total.toLocaleString('ko-KR');
  $('resLine').textContent = `무사고 웨이브 ${perfect}/${ctl.waves.length} · 도착 ${ok} · 잘못 도착 ${mis} · 충돌 ${ctl.fails}/${MAXF} · 아슬아슬 ${sim.oneTick.length} · 바짝 ${sim.twoTick.length}` + (board.real && board.real.waves.rush ? ` · 막힘 ${ctl.jamLate} · 착착 최고 ×${ctl.flowBest} +${ctl.flow.toLocaleString('ko-KR')}` : '');   /* 러시(신주쿠) */
  $('resWhy').textContent = `${(sim.tick * 0.12).toFixed(0)}초`;
  Object.assign(runLog, { score: total, delivered: ok, mis, one: sim.oneTick.length, two: sim.twoTick.length, secs: +(sim.tick * 0.12).toFixed(1), perfect, fails: ctl.fails, waves: ctl.results.length });
  saveLog(runLog);
  if (board.real && stopOf(BOARD_KEY)) {
    /* 여정에 있는 역(회색 시험판): 별 기준은 완성품 판과 같음 → 저장 · 결과에 별 */
    const stars = lost ? 0 : 1 + (perfect >= 6 ? 1 : 0) + (perfect === ctl.waves.length && !ctl.sigLate && !ctl.connMiss && !ctl.jamLate ? 1 : 0);
    store.record(BOARD_KEY, stars, total);
    $('resWhy').textContent += ` · 별 ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
    if (stars === 3) setTimeout(() => chapterEnd(), 2200);
  }
  setTimeout(() => show('result', true), 600);
  refreshMini();
}

function crashWhy() {
  const c = sim.crashes[0];
  const ids = c[2];
  const ts = ids.map((id) => sim.trains.find((t) => t.id === id)).filter(Boolean);
  const names = ts.map((t) => `${NAME[t.color]}${SYM[t.color]}`).join(' · ');
  const rel = runLog.releases.filter((x) => ids.includes(x.tid)).pop();
  let why = `${names} 이(가) 같은 순간 합류 지점에 닿음.`;
  if (rel) why += rel.pred === 0 ? ' 놓을 때 예상: ✕(충돌).' : ` 놓을 때 예상: ${(Math.abs(rel.pred) * 0.12).toFixed(2)}초 차 — 그 뒤 다른 열차가 끼어듦.`;
  runLog.crash = { tick: c[0], node: c[1], why };
  return why;
}

/* ---------------- 시험 기록(이 기기 · 최근 60판) ---------------- */
const LOG_KEY = 'rs.v11.testlog';
function saveLog(entry) {
  try {
    const a = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    a.push(entry);
    while (a.length > 60) a.shift();
    localStorage.setItem(LOG_KEY, JSON.stringify(a));
  } catch (e) { /* 저장 못 해도 진행 */ }
  window.__rs.runs.push(entry);
}

/* ---------------- 시계 ---------------- */
let hudTime = '';                    /* HUD 웨이브 글 — 바뀔 때만 다시 씀(매 프레임 innerHTML 막기) */
const frameWork = [];                /* 한 프레임 일한 시간(ms) — 성능 확인용 최근 600개 */
function frame(now) {
  requestAnimationFrame(frame);
  const w0 = performance.now();
  frameBody(now);
  frameWork.push(performance.now() - w0);
  if (frameWork.length > 600) frameWork.shift();
}
function frameBody(now) {
  const dt = Math.min(now - last, 200) * SPEED;
  last = now;
  if (phase === 'play') {
    checkEngage(now);
    if (coach && now - coach.t0 > 7000) endCoach();
    if (coach) coachTick(now);
    if (now >= freezeUntil && !coach) {
      acc += dt;
      let steps = 0;
      while (acc >= tickMs && steps < 3 * SPEED && phase === 'play' && performance.now() >= freezeUntil) {
        acc -= tickMs;
        doTick();
        steps++;
      }
      if (acc >= tickMs * 3) acc = 0;
    }
  }
  render(now);
}

function doTick() {
  sim.events = [];
  if (ctl) ctl.pre(sim);
  sim.step();
  if (ctl) ctl.post(sim);
  for (const e of sim.events) onEvent(e);
  sim.events = null;
  if (ART) artTick();
  if (ctl) { for (const e of ctl.events) onWaveEvent(e); ctl.events = []; }
  updatePrediction();
  warn = sim.over ? null : crashAhead(sim, 30);
  xwarn = sim.over || !board.xings.length ? null : xingAhead(sim, 20);
  coachCheck();
  /* 슬로는 틱 경계에서만 켜고 끔 */
  const want = !!(pred && pred.scan.slice(0, SLOW_LOOK + 1).some((o) => o && Math.abs(o.gap) === 1)) && dev.slow !== '1';
  if (want && !slowOn) buzz(4);
  slowOn = want;
  if (ART && !SV1) slowMusic(slowOn);
  tickMs = TICK * (slowOn ? +dev.slow : 1);
  if (slowOn && dev.beat === '1' && pred && pred.cur) {
    const g = Math.abs(pred.cur.gap);
    snd('lever', g === 1 ? { rate: 3.4, volume: 0.32 } : { rate: 2.6, volume: 0.12 });
  }
  updateHud();
  if (ctl ? ctl.done : sim.finished) endRun();
}

function onWaveEvent(e) {
  if (ART) S4.ev(e);   /* 늦음 · 자동 · 비상 정지 · 딱 맞춤 · 차단기 · 웨이브 실패 소리(소리 4판 · 다른 길로 안 나는 것만) */
  if (e.type === 'sig-late') { popAt(e.node, '빨강 신호에 오래 정지 · 지연 −50', 'mis', -60); buzz([30, 30]); return; }
  if (e.type === 'sig-auto') { popAt(e.node, '기관사 무전 — 신호를 진행으로', 'tip', -60); if (ART && !SV1) sfx2.rel(); return; }
  if (e.type === 'x-just') { if (BARS.length) popVirt(BARS[0][0], BARS[0][1] - 120, '딱 맞춤 +100', 'ok'); return; }
  if (e.type === 'car-wait') { if (BARS.length && nowMs() - lastWaitPop > 900) { lastWaitPop = nowMs(); popVirt(BARS[0][0] - 120, BARS[0][1] + 90, '자동차가 오래 기다림 −20', 'mis'); } return; }
  if (e.type === 'bar-up') return;
  if (e.type === 'dep-late') { popAt(e.node, '나가는 길을 안 열어 줌 · 지연 −50', 'mis', -60); buzz([30, 30]); return; }
  if (e.type === 'dep-auto') { lastToggle.set(e.sw, performance.now()); popAt(e.sw, '기관사 무전 — 나가는 길 열림', 'tip', -60); return; }
  if (e.type === 'x-estop') { popAt(e.stop, '비상 정지 −100', 'mis', -60); sfx2.brake(1.3, 0); buzz([60, 40, 60]); shake = Math.max(shake, 0.3); return; }
  /* 접속(12-12 미타카): 짝이 같은 섬 다른 쪽에 닿음 = 갈아탐 · 놓침은 벌 없이 알림만 · 첫째 도착 = 짝을 기다리는 안내 */
  if (e.type === 'connect') { const [ax] = P(e.node), [bx] = P(e.other); popVirt((ax + bx) / 2, P(e.node)[1] - 130, '접속! 갈아탐 +200', 'one'); fx.push({ kind: 'two', node: e.node, t: performance.now() }); fx.push({ kind: 'two', node: e.other, t: performance.now() }); buzz([10, 20, 10]); return; }
  /* 러시(신주쿠): 바로 앞 승강장이 잡혀 오래 막힘 — 처음 한 번은 길게 안내 */
  if (e.type === 'jam-late') { popAt(e.node, jamTip ? '막힘 — 착착 끊김' : '막힘 — 같은 색 빈 승강장으로 돌려요', 'two', -90); jamTip = true; return; }
  /* 착착(신주쿠): 바로 들어온 열차 — 점수는 매번 쌓이고 글은 고비에만(×3 · ×5 · ×10 · 그 뒤 5마다 — 러시라 도착이 몰려 글이 겹치던 것) */
  if (e.type === 'flow') { const t = sim.trains.find((q) => q.id === e.id); if ((e.run === 3 || e.run % 5 === 0) && t && t.node != null) popAt(t.node, `착착 ×${e.run}`, 'one', -120); return; }
  if (e.type === 'conn-miss') { popAt(e.node, '접속 놓침 — 짝이 먼저 떠났어요', 'two', -90); return; }
  if (e.type === 'conn-first') { if (!connTip) { connTip = true; popAt(e.node, '깃발 짝을 같은 섬 건너편에 · 신호로 잡아 두기', 'tip', -170); } return; }
  const now = performance.now();
  if (e.type === 'wave-start') { waveNote = 0; if (ART) S4.screen('wave-start'); }
  else if (e.type === 'wave-fail') {
    for (const t of e.removed) ghosts.push({ t: now, train: t });
  } else if (e.type === 'wave-end') {
    const mid = MID_NODE;
    if (!e.failed && e.mis === 0) {
      /* 전 열차 도착: 선로 전체 불빛 쓸기 + 화음 */
      sweep = now;
      if (ART) cadence(); else for (const r of [1, 1.26, 1.5]) snd('sparkle', { volume: 0.55, rate: r });
      buzz([20, 40, 20, 40, 50]);
      popAt(mid, `모두 도착! +${e.size * 100}`, 'one', -140, 'center');
    } else if (!e.failed) { popAt(mid, `웨이브 통과 · 잘못 도착 ${e.mis}`, 'two', -140, 'center'); if (ART) S4.screen('wave-end'); }
  }
}

function onEvent(e) {
  const now = performance.now();
  if (ART) artEvent(e, now);
  if (ART) S4.ev(e, { pan: e.node !== undefined ? panOf(P(e.node)[0]) : e.gate !== undefined && board.gates.has(e.gate) ? panOf(P(board.gates.get(e.gate))[0]) : 0, pass: e.type === 'spawn' && board.through && (sim.trains.find((x) => x.id === e.id) || {}).color === board.through.pass });
  /* 지나가는 역(다카오): 통과 열차 첫 등장 안내(회색 판 · 완성품 판 모두) */
  if (e.type === 'spawn' && board.through && !passSeen) {
    const t = sim.trains.find((x) => x.id === e.id);
    if (t && board.through.pass && t.color === board.through.pass) { passSeen = true; popAt(board.gates.get(e.gate), board.island.size ? '회송 — 오른쪽 차량기지로(승강장에 서지 않아요)' : '통과 열차 — 가운데 통과선으로 · 빨강 신호도 지나가요', 'tip', 40); }
    /* 하이지마: 화물 첫 등장 */
    if (t && t.color === 'T') { passSeen = true; popAt(board.gates.get(e.gate), '화물 — 측선에서 기관차를 바꿔 달고 가선 없는 선으로', 'tip', 40); }
  }
  if (e.type === 'swap') popAt(e.node, '기관차 바꿔 달기', 'tip', -70);
  if (e.type === 'one') {
    freezeUntil = now + 100;                   /* 두 열차 함께 100ms 멈춤 */
    shake = Math.max(shake, reduced ? 0 : 0.45);
    fx.push({ kind: 'one', node: e.node, t: now });
    if (!ART) snd('sparkle', { volume: 1 });
    else if (FUN.grade) { snd('coin', { volume: 0.4, rate: 1.25 }); snd('coin', { volume: 0.3, rate: 1.58, delay: 0.07 }); }
    buzz([6, 12, 6]);
    popAt(e.node, '아슬아슬! +300', 'one');
  } else if (e.type === 'two') {
    fx.push({ kind: 'two', node: e.node, t: now });
    if (ART && FUN.grade) snd('whoosh', { rate: 1.3, volume: 0.22 }); else snd('sparkle', { rate: 0.7, volume: ART ? 0.25 : 0.35 });
    buzz(6);
    if (ART) S4.two();
    popAt(e.node, '바짝! +50', 'two');
  } else if (e.type === 'crash') {
    freezeUntil = now + (ctl ? 900 : 200);
    if (ctl) replay = { t: now, node: e.node, trains: e.ids.map((id) => sim.trains.find((t) => t.id === id)).filter(Boolean).map((t) => t.copy()) };
    shake = reduced ? 0 : 1;
    fx.push({ kind: 'crash', node: e.node, t: now });
    if (ART) { if (SV1) asfx.crash(); else sfx2.crash(); } else snd('car-crash', { volume: 1 });
    buzz([60, 40, 90]);
    popAt(e.node, ctl ? `충돌 ${ctl.fails}/${MAXF} — 이 웨이브만 실패` : '충돌', 'crash');
    runLog.crash = { tick: e.tick, node: e.node };
  } else if (e.type === 'deliver') {
    deliverFlash.set(e.node, { t: now, ok: true });
    if (ctl) {
      /* 무사 도착 = 보상 순간: 철컥 + 승강장 불 + 한 음(이번 무리 입고 순서대로 올라감) */
      const steps = [0, 2, 4, 7, 9, 12, 14, 16];
      if (ART) { arrivalPhrase(); S4.arrive(e.color, true, panOf(P(e.node)[0])); }
      else {
        snd('lever', { volume: 0.35, rate: 1.3 });
        snd('sparkle', { volume: 0.7, rate: 0.85 * Math.pow(2, steps[Math.min(waveNote, 7)] / 12) });
      }
      waveNote++;
      buzz([8, 20]);
      if (!ART && e.color !== 'T') popAt(e.node, board.through && e.color === board.through.pass ? '정시 통과 +100' : '+100', 'ok', -70);
      return;
    }
    popAt(e.node, '+' + (100 + 25 * Math.min(scoreParts(sim).combo, 8)), 'ok', -70);
  } else if (e.type === 'mis') {
    deliverFlash.set(e.node, { t: now, ok: false });
    /* 가와구치코: 인상선 끝(S) · 나가는 곳(O)에서 끝난 잘못 도착 · 회송 → 유치선(K) */
    /* 다카오: 통과선(W) · 통과 열차가 승강장에 섬 */
    /* 하이지마: 가선 없는 선(N) · 본선(O · 화물이 바꿔 단 뒤 본선으로) · 측선(T) */
    /* 미타카: 차량기지(K 기지 입구 · D 기지 나가는 곳) */
    const where = e.dock === 'S' ? '인상선' : e.dock === 'N' ? '가선 없는 선' : e.dock === 'D' ? '차량기지' : e.dock === 'O' ? (board.exitColor.size ? '본선' : '나가는 곳') : e.dock === 'K' ? (board.island.size ? '차량기지' : '유치선') : e.dock === 'W' ? '통과선' : e.dock === 'T' ? '측선' : `${NAME[e.dock]} 승강장`;
    popAt(e.node, `${NAME[e.color]}${e.color === 'K' ? '' : ' 열차'} → ${where}`, 'mis', -70);
    if (ART) S4.arrive(e.color, false, panOf(P(e.node)[0]));
    buzz([40, 30]);
  }
  /* 놓은 기록에 실제 결과 붙이기 */
  if (e.type === 'one' || e.type === 'two' || e.type === 'crash') {
    const ids = e.type === 'crash' ? e.ids : [e.a, e.b];
    for (const rl of runLog.releases) if (rl.real === undefined && rl.M === e.node && ids.includes(rl.tid)) rl.real = e.type === 'crash' ? 0 : e.type === 'one' ? 1 : 2;
  }
}

/* ---------------- 예상 차 ---------------- */
function heldTrainAt(S) {
  const id = sim.nodeOwner.get(S);
  if (id === undefined) return null;
  const t = sim.trains.find((x) => x.id === id);
  return t && t.state === 'node' && t.node === S ? t : null;
}

function updatePrediction() {
  pred = null;
  if (!sim || sim.over) return;
  const S = holdPtr ? holdPtr.S : sigFocus();
  if (S === null) return;
  if (!sim.holds.has(S) || !board.isSwitch(S)) return;
  const t = heldTrainAt(S);
  if (!t) return;
  const scan = [];
  for (let k = 0; k <= SCAN_K; k++) scan.push(releaseOutcome(sim, S, t.id, k));
  pred = { S, tid: t.id, scan, cur: scan[0], at: sim.tick };
  const kIdeal = scan.findIndex((o) => o && Math.abs(o.gap) === 1);
  if (kIdeal >= 0 && holdPtr) holdPtr.ideal = { tick: sim.tick + kIdeal, gap: scan[kIdeal].gap, partner: scan[kIdeal].partner };
}

/* 신호기 방식: 열차가 선 빨강 중 마지막에 바꾼 것(예상 차 · 슬로 대상) */
function sigFocus() {
  if (!SIGMODE) return null;
  for (let i = redOrder.length - 1; i >= 0; i--) {
    const S = redOrder[i];
    if (sim.holds.has(S) && board.isSwitch(S) && heldTrainAt(S)) return S;
  }
  return null;
}

/* ---------------- 입력 ---------------- */
function nearestSwitch(vx, vy) {
  const h = nearestTarget(vx, vy);
  return h && h.kind === 'sw' ? h.S : null;
}
/* 누른 곳에서 가장 가까운 누름 자리: 분기기(sw) · 신호기(sig) */
function nearestTarget(vx, vy) {
  let best = null, bd = snapV() ** 2;
  for (const S of PRESS) {
    const [x, y] = P(S);
    const d = (x - vx) ** 2 + (y - vy) ** 2;
    if (d < bd) { bd = d; best = { S, kind: 'sw' }; }
  }
  for (const [S, [x, y]] of SIGXY) {
    const d = (x - vx) ** 2 + (y - vy) ** 2;
    if (d < bd) { bd = d; best = { S, kind: 'sig' }; }
  }
  if (ctl && ctl.road) for (const [x, y] of BARS) {
    const d = (x - vx) ** 2 + (y - vy) ** 2;
    if (d < bd) { bd = d; best = { S: -1, kind: 'bar' }; }
  }
  return best;
}

/* 붙은 누름 자리 오조작 막기(퀄리티 12-11 A-1 · 분기기와 그 신호기가 화면 50px 남짓): 손가락에서 가장 가까운 둘의 거리 차가 화면 14px 안이면
   바로 하지 않고 손가락 밑에 '무엇이 눌릴지'(밝은 원 + 길/신호) 보여 주고 떼는 순간 실행 — 누른 채 밀면 다른 쪽으로 바뀜 */
const PEND = new Map();              /* pointerId → { h } */
function targetsAt(vx, vy) {
  const out = [];
  for (const S of PRESS) { const [x, y] = P(S); out.push({ S, kind: 'sw', x, y, d: Math.hypot(x - vx, y - vy) }); }
  for (const [S, [x, y]] of SIGXY) out.push({ S, kind: 'sig', x, y, d: Math.hypot(x - vx, y - vy) });
  if (ctl && ctl.road) for (const [x, y] of BARS) out.push({ S: -1, kind: 'bar', x, y, d: Math.hypot(x - vx, y - vy) });
  return out.filter((q) => q.d < snapV()).sort((a, b) => a.d - b.d);
}
/* 조건 카드 남은 횟수(HUD 둘째 줄 맨 앞) */
const condLeft = () => (COND.sigMax < Infinity ? `신호기 ${Math.max(0, COND.sigMax - condUse.sig)} · ` : '') + (COND.swMax < Infinity ? `분기기 ${Math.max(0, COND.swMax - condUse.sw)} · ` : '');
function doTarget(h) {
  /* 조건 카드: 신호기 · 분기기 바꾸기 횟수 제한 — 다 쓰면 안 바뀌고 짧게 알림 */
  if (h.kind === 'sig') { if (condUse.sig >= COND.sigMax) return condNo(h.S, '신호기'); condUse.sig++; toggleSig(h.S); }
  else if (h.kind === 'bar') toggleBar();
  else { if (condUse.sw >= COND.swMax) return condNo(h.S, '분기기'); condUse.sw++; toggle(h.S); }
}
let condNoAt = 0;
function condNo(S, what) { buzz([20, 30, 20]); if (ART) S4.ui('cond-no'); if (performance.now() - condNoAt > 900) { condNoAt = performance.now(); popAt(S, `${what} 횟수를 다 썼어요`, 'mis', -60); } }
function drawPend(g) {
  /* 애매한 누름(가까운 조작물 둘 차이 < 14px · 12-12 총괄): 둘 다 크게 표시 — 지금 고른 쪽은 채운 노란 고리 · 다른 쪽은 점선 고리 · 손을 밀면 고른 쪽이 바뀌고 떼면 실행 */
  for (const { h, alt } of PEND.values()) {
    const R = 34 / view.s;
    if (alt) { g.save(); g.setLineDash([6 / view.s, 5 / view.s]); g.strokeStyle = 'rgba(255,243,196,0.75)'; g.lineWidth = 2.5 / view.s; g.beginPath(); g.arc(alt.x, alt.y, R, 0, 7); g.stroke(); g.restore(); }
    g.fillStyle = 'rgba(255,240,170,0.32)'; g.strokeStyle = '#fff3c4'; g.lineWidth = 3.5 / view.s;
    g.beginPath(); g.arc(h.x, h.y, R, 0, 7); g.fill(); g.stroke();
  }
}

/* 다음 열차 예고(퀄리티 12-11 B-1): 들어오는 입구 바로 옆에 목적지 색 · 모양 큰 표(화면 지름 32px) + 남은 시간 고리 · 두 번째는 작게
   — 판단은 색 · 모양으로 하므로 번선 글자 대신 승강장 표지와 같은 모양 · 자리는 입구 둘레에서 누름 자리와 가장 먼 곳(화면 안) */
/* 누름 고리 세기(12-12 총괄 '고리 18개가 판을 덮음'): 평소 얇고 옅게 · 그 분기기 · 신호에 열차가 HOT_T 틱 안에 닿으면 진하게(가까울수록) — 틱마다 한 번 셈 */
const HOT_T = 16;
let hotCache = { tick: -1, m: new Map() };
function hotOf(S) {
  if (!sim) return 0;
  if (hotCache.tick !== sim.tick) {
    const m = new Map();
    for (const t of sim.trains) {
      if (t.state === 'gone') continue;
      const steps = plan(sim, t);
      if (!steps) continue;
      for (const [n, eta] of steps) {
        const d = eta - sim.tick;
        if (d > HOT_T) break;
        m.set(n, Math.max(m.get(n) || 0, 1 - Math.max(0, d) / HOT_T));
      }
    }
    hotCache = { tick: sim.tick, m };
  }
  return Math.min(1, (hotCache.m.get(S) || 0) * 1.6);
}
const BADGE_AT = new Map();          /* 입구 → 고른 자리(화면이 바뀌면 다시) */
function badgeSpot(gid, gn) {
  const key = gid + '@' + view.s.toFixed(3) + view.rot;
  if (BADGE_AT.has(key)) return BADGE_AT.get(key);
  const [x, y] = P(gn), u = 1 / view.s, F = view.fit || { x0: BX0, x1: BX1, y0: BY0, y1: BY1 };
  const others = [...board.gates.values()].filter((n) => n !== gn).map((n) => P(n));
  const press = [...PRESS.map((S) => P(S)), ...SIGXY.values(), ...BARS];
  let best = null, first = null;
  /* 12-12 총괄 '예고 표가 위쪽 분기 고리와 겹침': 고리 반지름(화면 22px) + 표(19px) + 여유 → 화면 46px 넘게 떨어진 첫 자리(앞 후보일수록 입구에 가까움) */
  for (const [dx, dy] of [[1, 0.2], [-1, 0.2], [1, 1], [-1, 1], [1.4, 0.6], [-1.4, 0.6], [1, 1.8], [-1, 1.8], [1.9, 0.4], [-1.9, 0.4], [1.6, 1.4], [-1.6, 1.4], [0, -1.1], [2.4, 1], [-2.4, 1]]) {
    const bx = x + dx * 34 * u, by = y + dy * 34 * u;
    const [sx, sy] = toScreen(bx, by);
    if (sx < 24 || sx > view.w - 24 || sy < (view.area ? view.area.y : 0) + 20) continue;
    const d = Math.min(...press.map((q) => Math.hypot(q[0] - bx, q[1] - by)), ...others.map((q) => Math.hypot(q[0] - bx, q[1] - by) * 1.6), 1e9);
    if (!best || d > best.d) best = { d, x: bx, y: by };
    if (!first && d >= 46 * u) first = { d, x: bx, y: by };
  }
  const r = first || best || { x: x + 34 * u, y };
  BADGE_AT.set(key, r);
  return r;
}
function drawNextBadges(g, ups) {
  if (!ups || !ups.length || phase !== 'play') return;
  const u = 1 / view.s, per = new Map();
  for (const q of ups) { if (!per.has(q.gate)) per.set(q.gate, []); per.get(q.gate).push(q); }
  for (const [gid, list] of per) {
    const gn = board.gates.get(gid);
    if (gn === undefined) continue;
    const at = badgeSpot(gid, gn);
    list.slice(0, 2).forEach((q, i) => {
      const R = (i ? 10 : 16) * u, x = at.x + (i ? (at.x > P(gn)[0] ? 1 : -1) * 26 * u : 0), y = at.y + (i ? -12 * u : 0);
      const a = q.next ? 0.45 : 1;
      g.save(); g.globalAlpha = a;
      g.fillStyle = 'rgba(12,14,18,0.82)'; g.beginPath(); g.arc(x, y, R + 3 * u, 0, 7); g.fill();
      g.fillStyle = COL[q.color]; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      if (q.kind === 'X') { g.strokeStyle = '#ff5d4a'; g.lineWidth = 3 * u; g.beginPath(); g.arc(x, y, R + 1.5 * u, 0, 7); g.stroke(); }   /* 급행 = 빨간 테 */
      g.translate(x, y); if (view.rot) g.rotate(Math.PI / 2);
      shapePath(g, SHAPE[q.color], 0, 0, R * 0.48); g.fillStyle = '#101214'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.4 * u; g.stroke();
      g.restore();
      if (!i && !q.next && q.eta < 60) {
        g.strokeStyle = '#ffffff'; g.lineWidth = 3 * u; g.lineCap = 'round';
        g.beginPath(); g.arc(x, y, R + 6 * u, -Math.PI / 2, -Math.PI / 2 + (1 - q.eta / 60) * Math.PI * 2); g.stroke();
      }
    });
  }
}

/* 전동차 뒤차가 지나온 굽은 선을 따라가게(emu.js): 열차마다 지나온 선 열쇠(최근 4) → 편성 가운데에서 s 떨어진 선로 위 점
   앞쪽은 지금 분기기 방향대로 다음 선 · 없거나(막다른 곳) 되돌아 나가는 쌍둥이 선(들어온 곡선을 거꾸로)이면 곧게 늘임 */
const TRAIL = new Map();
function noteTrail(t) {
  if (!t.edge) return;
  let h = TRAIL.get(t.id); if (!h) TRAIL.set(t.id, h = []);
  if (h[h.length - 1] !== t.edge) { h.push(t.edge); if (h.length > 4) h.shift(); }
}
const flipOf = (c, d) => c && d && Math.hypot(c.pts[0][0] - d.pts[d.pts.length - 1][0], c.pts[0][1] - d.pts[d.pts.length - 1][1]) < 2 && Math.hypot(c.pts[c.pts.length - 1][0] - d.pts[0][0], c.pts[c.pts.length - 1][1] - d.pts[0][1]) < 2;
function trackAt(t, q) {
  let cur = null;
  if (t.state === 'node') {
    if (t.rev) { const nx = board.out.get(t.node)[0]; cur = nx !== undefined ? GEOM.curves.get(t.node + '>' + nx) : null; }
    else if (t.edge) { const c = GEOM.curves.get(t.edge); if (c && c.b === t.node) cur = c; }
  } else cur = GEOM.curves.get(t.from + '>' + t.to);
  if (!cur) return null;
  const segs = [cur];
  const h = TRAIL.get(t.id) || [];
  for (let i = h.length - 1; i >= 0 && segs.length < 4; i--) {
    const c = GEOM.curves.get(h[i]);
    if (!c || c === segs[0]) continue;
    if (c.b !== segs[0].a || flipOf(c, segs[0])) break;
    segs.unshift(c);
  }
  const b = cur.b, outs = board.out.get(b);
  if (outs && outs.length && !(t.state === 'node' && !t.rev)) {
    const nx = board.isSwitch(b) && sim.sw ? outs[sim.sw.get(b)] : outs[0], c = nx !== undefined && GEOM.curves.get(b + '>' + nx);
    if (c && !flipOf(c, cur)) segs.push(c);
  }
  /* 한 줄로 이음(이음점 겹침 뺌) · 쌓인 길이 */
  const pts = [], cum = [];
  let curOff = 0;
  for (const c of segs) {
    if (c === cur) curOff = cum.length ? cum[cum.length - 1] : 0;
    for (let i = pts.length ? 1 : 0; i < c.pts.length; i++) { const p = c.pts[i]; cum.push(pts.length ? cum[cum.length - 1] + Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) : 0); pts.push(p); }
  }
  /* 지금 자리(q)를 지금 곡선 위로 투영 */
  let best = 1e18, s0 = curOff;
  const i0 = pts.findIndex((p) => p === cur.pts[0] || (Math.abs(p[0] - cur.pts[0][0]) < 0.01 && Math.abs(p[1] - cur.pts[0][1]) < 0.01));
  for (let i = Math.max(0, i0); i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy || 1;
    const k = Math.max(0, Math.min(1, ((q.x - a[0]) * dx + (q.y - a[1]) * dy) / L2)), ex = a[0] + dx * k - q.x, ey = a[1] + dy * k - q.y, d = ex * ex + ey * ey;
    if (d < best) { best = d; s0 = cum[i] + k * Math.sqrt(L2); }
    if (cum[i] > curOff + cur.len + 1) break;
  }
  const tot = cum[cum.length - 1];
  return (s) => {
    const S = s0 + s;
    if (S <= 0 || S >= tot) {
      const [a, c] = S <= 0 ? [pts[0], pts[1]] : [pts[pts.length - 2], pts[pts.length - 1]];
      const ang = Math.atan2(c[1] - a[1], c[0] - a[0]), o = S <= 0 ? S : S - tot, base = S <= 0 ? a : c;
      return { x: base[0] + Math.cos(ang) * o, y: base[1] + Math.sin(ang) * o, ang, seg: S <= 0 ? -1 : -2 };
    }
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= S) lo = m; else hi = m; }
    const a = pts[lo], c = pts[hi], k = (S - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
    return { x: a[0] + (c[0] - a[0]) * k, y: a[1] + (c[1] - a[1]) * k, ang: Math.atan2(c[1] - a[1], c[0] - a[0]), seg: lo };
  };
}

/* 차단기 톡: 내림 ↔ 올림 */
function toggleBar() {
  if (!ctl || !ctl.road) return;
  ctl.setBarrier(!ctl.road.down, sim.tick);
  runLog.bars = (runLog.bars || 0) + 1;
  lastBar = performance.now();
  if (ART && !SV1) { if (S4.ON) S4.ui('barrier', { down: ctl.road.down }); else sfx2.tap(); } else snd('lever', { volume: 0.5 });
  buzz(10);
}
let lastBar = 0;

/* 신호기 톡: 파랑 → 빨강(그 앞에서 섬) · 빨강 → 파랑(출발) */
function toggleSig(S) {
  const now = performance.now();
  lastSig.set(S, now);
  runLog.sigs = (runLog.sigs || 0) + 1;
  if (sim.holds.has(S)) {
    sim.release(S);
    redOrder = redOrder.filter((q) => q !== S);
    if (ART && !SV1) sfx2.rel(); else snd('lever', { rate: 1.2, volume: 0.35 });
    buzz(8);
  } else {
    sim.hold(S);
    redOrder.push(S);
    runLog.holds++;
    if (ART && !SV1) sfx2.hold(); else snd('lever', { rate: 0.7, volume: 0.3 });
    buzz(12);
  }
  updatePrediction();
}

function toggle(S, why) {
  if (!board.isSwitch(S)) { if (why !== 'revert') popAt(S, '건널목 앞은 꾹', 'tip', 40); return; }   /* 정지점: 톡은 할 일이 없음 */
  sim.flip(S);
  lastToggle.set(S, performance.now());
  runLog.toggles++;
  if (ART) { if (SV1) asfx.clack(); else sfx2.tap(); } else snd('lever', { volume: 0.55 });
  buzz(8);
  if (why !== 'revert') updatePrediction();
}

function engage(p) {
  p.engaged = true;
  holdPtr = p;
  sim.hold(p.S);
  runLog.holds++;
  if (ART && !SV1) sfx2.hold(); else snd('lever', { rate: 0.7, volume: 0.25 });
  buzz(12);
  updatePrediction();
}

function release(p, why) {
  if (!p.engaged) return;
  p.engaged = false;
  const S = p.S;
  /* 놓는 순간 기록: 예상 · 틱 안의 위치(ms) · 맞는 순간과의 차(ms) → 사람 손 오차 σ */
  const t = heldTrainAt(S);
  if (t && why !== 'cancel') {
    updatePrediction();
    const cur = pred && pred.tid === t.id ? pred.cur : null;
    const inTick = Math.round(acc);
    const rec = { tick: sim.tick, tid: t.id, M: cur ? cur.M : null, pred: cur ? cur.gap : null, inTickMs: inTick, tickMs, slow: slowOn };
    if (p.ideal) rec.errMs = Math.round((sim.tick - p.ideal.tick) * tickMs + inTick - tickMs / 2);
    runLog.releases.push(rec);
  }
  sim.release(S);
  if (ART && !SV1 && why !== 'cancel') sfx2.rel();
  if (holdPtr === p) holdPtr = null;
  pred = null;
  if (slowOn) { slowOn = false; tickMs = TICK; }
}

function releaseAll() { for (const p of ptrs.values()) release(p, 'cancel'); ptrs.clear(); PEND.clear(); holdPtr = null; }

function checkEngage(now) {
  if (dev.gesture !== '1') return;
  for (const p of ptrs.values()) if (p.first && !p.engaged && !p.done && now - p.down >= ENGAGE_MS) engage(p);
}

cv.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  if (phase !== 'play') return;
  if (ART) { const wr = $('win').getBoundingClientRect(); if (ev.clientX >= wr.left && ev.clientX <= wr.right && ev.clientY >= wr.top && ev.clientY <= wr.bottom) return; }   /* 승강장 창(역 띠)은 누름 없음 — 레이아웃마다 자리가 다름 */
  const [vx, vy] = toVirt(ev.clientX, ev.clientY);
  runLog.taps++;
  if (coach) endCoach();
  if (SIGMODE) {
    /* 신호기 방식: 모든 누름은 톡 — 분기기 = 길 바꿈 · 신호기 = 빨강/파랑 */
    const L = targetsAt(vx, vy);
    if (!L.length) return;
    if (L.length > 1 && (L[1].d - L[0].d) * view.s < 14) { try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* 일부 브라우저 */ } PEND.set(ev.pointerId, { h: L[0], alt: L[1] }); return; }
    doTarget(L[0]);
    return;
  }
  { const h = nearestTarget(vx, vy); if (h && h.kind === 'bar') { toggleBar(); return; } }
  const S = nearestSwitch(vx, vy);
  if (S === null) return;
  try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* 일부 브라우저 */ }
  const first = ![...ptrs.values()].some((q) => q.first);
  const p = { S, down: performance.now(), y0: ev.clientY, engaged: false, first, toggled: false, passes: sim.switchPasses.length };
  ptrs.set(ev.pointerId, p);
  if (!first) { toggle(S); p.done = true; return; }   /* 둘째 손가락은 톡만 */
  if (dev.gesture === '2') { toggle(S); p.toggled = true; }
});

cv.addEventListener('pointermove', (ev) => {
  if (PEND.has(ev.pointerId)) { const [vx, vy] = toVirt(ev.clientX, ev.clientY); const L = targetsAt(vx, vy); if (L.length) Object.assign(PEND.get(ev.pointerId), { h: L[0], alt: L[1] || null }); return; }
  const p = ptrs.get(ev.pointerId);
  if (!p || phase !== 'play' || dev.gesture !== '2' || !p.first || p.engaged || p.done) return;
  if (ev.clientY - p.y0 >= 18) {
    /* 안 2: 아래로 끌면 잡기 — 잡으려던 것이니 방금 바꾼 길은 되돌린다(그 사이 열차가 지나갔으면 그대로) */
    if (p.toggled && sim.switchPasses.length === p.passes) toggle(p.S, 'revert');
    engage(p);
  }
});

function up(ev) {
  if (PEND.has(ev.pointerId)) { const q = PEND.get(ev.pointerId); PEND.delete(ev.pointerId); if (phase === 'play' && ev.type !== 'pointercancel') doTarget(q.h); return; }
  const p = ptrs.get(ev.pointerId);
  if (!p) return;
  ptrs.delete(ev.pointerId);
  if (phase !== 'play') return;
  if (p.engaged) release(p, ev.type === 'pointercancel' ? 'cancel' : 'up');
  else if (p.first && !p.done && dev.gesture === '1' && ev.type !== 'pointercancel') toggle(p.S);
}
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', (e) => e.preventDefault());

function pauseGame() {
  if (phase !== 'play') return;
  releaseAll();
  phase = 'pause';
  if (ART) stopAll2();
  show('pause', true);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
addEventListener('blur', pauseGame);

/* ---------------- DOM ---------------- */
function show(id, on) { $(id).classList.toggle('hidden', !on); }
function updateHud() {
  if (!sim) return;
  if (ctl) {
    const wi = Math.min(ctl.i + 1, ctl.waves.length);
    { const tw = `<small class="tw">웨이브</small>${wi}/${ctl.waves.length}`; if (tw !== hudTime) { hudTime = tw; $('time').innerHTML = tw; } }   /* 낱말은 작게(가운데 역 이름과 안 겹치게) · 숫자는 크게 */
    $('time').classList.toggle('low', ctl.fails >= MAXF - 1);
    $('score').textContent = waveScore(sim, ctl).toLocaleString('ko-KR');
    const ok = sim.deliveries.filter((d) => d.ok).length;
    const restS = ctl.phase === 'rest' && !ctl.done ? ` · 다음 웨이브 ${Math.max(0, Math.ceil((ctl.until - sim.tick) * 0.12))}초` : '';
    if (ART) {
      /* 사고 남은 수(퀄리티 12-11 A-2): 판을 지는 조건이 가장 크게 — 남은 기회 칸(쓴 칸은 ✕) */
      const lv = `<span class="lives" aria-label="남은 기회 ${MAXF - ctl.fails}">${Array.from({ length: MAXF }, (_, i) => `<i class="${i < MAXF - ctl.fails ? 'on' : 'x'}"></i>`).join('')}</span>`;
      const h = `${lv}<span class="st">${condLeft()}도착 ${ok} · 잘못 도착 ${sim.deliveries.length - ok} · 아슬아슬 ${sim.oneTick.length}</span>`;   /* '다음 웨이브 n초' 는 발차 안내판(LED) 에만 — HUD 둘째 줄이 넘쳐 잘리지 않게(12-11 총괄) */
      if ($('stats').dataset.h !== h) { $('stats').innerHTML = h; $('stats').dataset.h = h; }
    } else $('stats').textContent = `도착 ${ok} · 잘못 도착 ${sim.deliveries.length - ok} · 충돌 ${ctl.fails}/${MAXF} · 아슬아슬 ${sim.oneTick.length}${restS}`;
    return;
  }
  const left = Math.max(0, Math.ceil((RUN_TICKS - sim.tick) * 0.12));
  $('time').textContent = left; hudTime = '';
  $('time').classList.toggle('low', left <= 10);
  const p = scoreParts(sim);
  $('score').textContent = (p.deliver + p.one + p.two).toLocaleString('ko-KR');
  const ok = sim.deliveries.filter((d) => d.ok).length;
  $('stats').textContent = `도착 ${ok}/${sim.script.length} · 잘못 도착 ${sim.deliveries.length - ok} · 아슬아슬 ${sim.oneTick.length} · 바짝 ${sim.twoTick.length}`;
}
function popAt(node, text, cls, dy = -54, at) {
  const [x, y] = P(node);
  popVirt(x, y + dy, text, cls, at);
}
let lastWaitPop = 0;
const nowMs = () => performance.now();
function popVirt(x, y, text, cls, at) {
  let [sx, sy] = toScreen(x, y);
  const d = document.createElement('div');
  d.className = 'pop ' + cls;
  d.textContent = text;
  /* 큰 글(전 열차 도착 · 사고)은 사고 = 판 아래 띠 · 칭찬 = 그 자리에서 시작(퀄리티 12-11 B-2) */
  if (ART && cls === 'crash' && view.area) { sx = view.area.x + view.area.w / 2; sy = view.area.y + view.area.h - 64; }
  /* 웨이브 끝 글(모두 도착 · 웨이브 통과)은 판 가운데 빈 곳에서 — 아래 승강장 번호 · 목적지 표 위에 겹치지 않게(12-11 총괄) */
  else if (ART && at === 'center' && view.area) { sx = view.area.x + view.area.w / 2; sy = view.area.y + view.area.h * 0.42; }
  d.style.left = sx + 'px'; d.style.top = sy + 'px';
  $('pops').appendChild(d);
  /* 회색 판: 판 가장자리 마디의 긴 글(사고 · 안내)이 화면 밖으로 잘리지 않게 좌우만 안으로(12-12 하이지마 왼쪽 합류) */
  if (!ART) { const w = d.getBoundingClientRect().width; d.style.left = Math.min(Math.max(sx, w / 2 + 8), innerWidth - w / 2 - 8) + 'px'; }
  /* 누름 자리(분기기 고리 · 신호기 머리 · 차단기) 위에 글이 덮이지 않게 위아래로 비킴 — 글 상자 + 떠오르는 길(위로 24px) + 손가락 여유 26px */
  if (ART && view) {
    const r = d.getBoundingClientRect(), hw = r.width / 2 + 26, top = r.height + 24 + 26;
    const pts = [...PRESS.map((S) => toScreen(...P(S))), ...[...SIGXY.values()].map(([vx, vy]) => toScreen(vx, vy)), ...BARS.map(([vx, vy]) => toScreen(vx, vy)),
      ...[...document.querySelectorAll('#trk .trkno')].map((t) => { const q = t.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; })];   /* 번선 표지도 비킴 */
    const A = view.area || { y: 0, h: innerHeight };
    const cx = Math.min(Math.max(sx, r.width / 2 + 8), innerWidth - r.width / 2 - 8);
    const hit = (cy) => pts.some(([px, py]) => Math.abs(px - cx) < hw && py > cy - top && py < cy + 26);
    let best = sy;
    for (const dy of [0, -36, 36, -72, 72, -108, 108, -150, 150, -200, 200, -260, 260]) { const cy = sy + dy; if (cy - r.height < A.y + 4 || cy > A.y + A.h - 4) continue; if (!hit(cy)) { best = cy; break; } }
    d.style.left = cx + 'px'; d.style.top = best + 'px';
  }
  setTimeout(() => d.remove(), 1700);
}

$('btnStart').onclick = () => newRun();
$('btnAgain').onclick = () => newRun();
$('btnNext').onclick = () => { stageIdx = (stageIdx + 1) % FIXED.length; dev.stage = String(stageIdx); saveDev(); newRun(); };
$('btnPause').onclick = () => pauseGame();
$('btnResume').onclick = () => { show('pause', false); phase = 'play'; last = performance.now(); };
/* 소리 크기 세 줄(멈춤 화면 · 이 기기에 저장) — 놓는 순간 그 갈래 소리로 들려 줌 */
for (const el of document.querySelectorAll('#vols input')) {
  const k = el.dataset.k, out = el.parentNode.querySelector('b');
  const put = () => { out.textContent = el.value; };
  el.value = Math.round(S4.vols[k] * 100); put();
  el.oninput = () => { S4.setVol(k, el.value / 100); put(); };
  el.onchange = () => S4.preview(k);
}
{ const b = $('btnBirds'), put = () => { b.textContent = S4.vols.birds === 0 ? '끔' : '켬'; }; put(); b.onclick = () => { S4.setBirds(S4.vols.birds === 0); put(); }; }   /* 새소리 켬/끔(역 환경음 안 아주 드물게) */
/* 단추 누름 소리(화면 단추 모두 · 판 위 조작은 따로) */
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && ART) S4.screen('button'); }, true);
$('btnQuit').onclick = () => newRun();
/* 발차 안내 열차 종류: 급행 · 긴 열차(후지산 6량 = 그 색) · 보통 — 그림 카드의 '6량은 3번선'과 같은 낱말(퀄리티 12-11 · 전엔 6량도 '보통 ▲') */
const tyHTML = (kind, color) => (board.through && color === board.through.pass ? '<span class="ty x">통과</span>' : kind === 'H' ? '<span class="ty x">화물</span>' : kind === 'X' ? '<span class="ty x">급행</span>' : board.real && board.real.longColor && board.real.longColor === color ? '<span class="ty">6칸</span>' : '<span class="ty">일반</span>');
/* '개발' 단추: 회색 시험판 · ?dev=1 · 내 컴퓨터에서만(완성품 판 · 테스트 주소 · 실서버에선 숨김 — 퀄리티 12-11) */
if (ART && qs.get('dev') !== '1' && !/^(localhost|127\.|192\.168\.)/.test(location.hostname)) $('btnDev').classList.add('hidden');
$('btnDev').onclick = () => { if (phase === 'play') pauseGame(); show('pause', false); show('dev', true); syncDev(); };
$('btnDevClose').onclick = () => { show('dev', false); if (phase === 'pause') show('pause', true); };
$('btnLog').onclick = async () => {
  const txt = localStorage.getItem(LOG_KEY) || '[]';
  try { await navigator.clipboard.writeText(txt); $('logInfo').textContent = `복사함 — ${JSON.parse(txt).length}판`; } catch (e) { $('logInfo').textContent = '복사 못 함 — 콘솔 window.__rs.log() 로 보기'; }
};
function syncDev() {
  document.body.classList.remove('mode-wave', 'mode-one'); document.body.classList.add('mode-' + dev.mode);
  for (const seg of document.querySelectorAll('.seg')) for (const b of seg.querySelectorAll('button')) b.classList.toggle('on', dev[seg.dataset.k] === b.dataset.v);
  $('startInfo').textContent = `${board.real ? board.real.name + ' · ' : ''}${dev.mode === 'wave' ? '웨이브 모드' : '시간 모드'} · ${FIXED[stageIdx % FIXED.length].name} · 느려짐 ${{ 2: '1/2', 1.5: '2/3', 1: '없음' }[dev.slow]} · 꾹 안 ${dev.gesture}`;
}
for (const seg of document.querySelectorAll('.seg')) {
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    dev[seg.dataset.k] = b.dataset.v;
    if (seg.dataset.k === 'stage') stageIdx = +b.dataset.v;
    saveDev(); syncDev();
  });
}

/* ---------------- 그리기 ---------------- */
function drawShape(g, kind, x, y, r) {
  g.beginPath();
  if (kind === 'circle') g.arc(x, y, r, 0, Math.PI * 2);
  else if (kind === 'square') g.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
  else if (kind === 'tri') { g.moveTo(x, y - r * 1.05); g.lineTo(x + r * 1.05, y + r * 0.8); g.lineTo(x - r * 1.05, y + r * 0.8); g.closePath(); }
  else if (kind === 'diamond') { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.15, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r * 1.15, y); g.closePath(); }
  else if (kind === 'bar') g.rect(x - r * 1.2, y - r * 0.42, r * 2.4, r * 0.84);   /* 회송: 가로 막대 */
  else if (kind === 'chev') chevPath(g, x, y, r);   /* 통과: 겹 갈매기(») */
  else if (kind === 'hex') hexPath(g, x, y, r);     /* 화물: 육각(탱크 뚜껑) */
}
/* 화물 표시(⬢) — 눕힌 육각(board_art shapePath 와 같은 꼴) */
/* 서 있는 시간(고리 한 바퀴): 지나가는 역 = 그 승강장 · 측선 시간(하이지마 측선은 기관차 바꿔 달기라 김) · 막다른 역 = dwell */
/* 접속 쌍 깃발(12-12 미타카): 흰 깃발 + 쌍 글자(무리마다 한 쌍 → A~H) — 같은 글자 둘 = 같은 섬 양쪽에 함께 세울 짝 */
function pairTag(g, x, y, pair, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = '#f4f1e8'; g.strokeStyle = 'rgba(16,18,21,0.9)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-2, 16); g.lineTo(-2, -16); g.lineTo(24, -8); g.lineTo(-2, 0); g.closePath(); g.stroke(); g.fill();
  g.beginPath(); g.moveTo(-2, 18); g.lineTo(-2, -16); g.stroke();
  g.fillStyle = '#111316'; g.font = '800 13px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('ABCDEFGH'[Math.floor(pair / 10) % 8], 7, -8);
  g.restore();
}
function dwellLen(t) { return board.through && board.docks.has(t.node) ? Math.max(1, board.stopTicks(t.node, t.color)) : (board.through || board.reverse).dwell; }
function hexPath(g, x, y, r) {
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3, px = x + Math.cos(a) * r * 1.1, py = y + Math.sin(a) * r * 1.1; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.closePath();
}
/* 통과 열차 표시(») — 오른쪽을 향한 갈매기 둘(채우기 경로 · board_art shapePath 와 같은 꼴) */
function chevPath(g, x, y, r) {
  for (const dx of [-0.55, 0.45]) {
    const cx = x + dx * r;
    g.moveTo(cx - r * 0.55, y - r); g.lineTo(cx - r * 0.05, y - r); g.lineTo(cx + r * 0.6, y); g.lineTo(cx - r * 0.05, y + r); g.lineTo(cx - r * 0.55, y + r); g.lineTo(cx + r * 0.1, y); g.closePath();
  }
}

function buildStatic() {
  const c = document.createElement('canvas');
  c.width = cv.width; c.height = cv.height;
  const g = c.getContext('2d');
  worldMatrix(g, view);
  /* 선로 */
  g.lineCap = 'round';
  g.strokeStyle = '#3b4048'; g.lineWidth = 7;
  for (const key of board.edges.keys()) {
    const [a, b] = key.split('>').map(Number);
    const [x0, y0] = P(a), [x1, y1] = P(b);
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  /* 가선 없는 선(하이지마 · 나가는 곳 색 'N' 으로만 가는 간선): 화물색 점선 — 전동차는 못 감 */
  if (board.exitColor.size) {
    const noWire = (n) => (board.kind.get(n) === 'exit' ? board.exitOf(n) === 'N' : board.out.get(n).length === 1 && noWire(board.out.get(n)[0]));
    g.strokeStyle = COL.T; g.lineWidth = 3; g.setLineDash([12, 10]);
    for (const key of board.edges.keys()) {
      const [a, b] = key.split('>').map(Number);
      if (!noWire(b)) continue;
      const [x0, y0] = P(a), [x1, y1] = P(b);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.setLineDash([]);
  }
  /* 고가(엇갈리는 선): 위 선 둘레를 판 바탕색으로 덮어 아래 선을 끊고 · 그림자 · 난간 · 위 선 */
  for (const c of BRIDGES) {
    const { x, y, ux, uy, a, b } = c;
    if (board.xingEdge.has(a + '>' + b)) continue;   /* 평면 교차는 다리 없이(drawXings) */
    const L = 50, nx = -uy, ny = ux;
    const seg = (w, col, ox = 0, oy = 0, dx = 0, dy = 0) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x - ux * L + ox + dx, y - uy * L + oy + dy); g.lineTo(x + ux * L + ox + dx, y + uy * L + oy + dy); g.stroke(); };
    g.lineCap = 'butt';
    seg(26, 'rgba(0,0,0,0.55)', 6, 9);
    seg(28, '#101215');
    seg(3, '#6a717c', nx * 13, ny * 13);
    seg(3, '#6a717c', -nx * 13, -ny * 13);
    g.lineCap = 'round';
    const [x0, y0] = P(a), [x1, y1] = P(b);
    g.strokeStyle = '#4a505a'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  /* 마디 */
  for (const [n, k] of board.kind) {
    if (board.twinSet.has(n)) continue;          /* 되돌아 나가는 길 쌍둥이 = 같은 자리(한 선로) */
    const [x, y] = P(n);
    if (k === 'exit') {
      /* 나가는 곳: 나가는 쪽을 향한 화살(후지산 · 가와구치코 = 위 · 다카오 = 아래) */
      const pv = PRED_IN.has(n) ? P(PRED_IN.get(n)) : [x, y + 1], dn = pv[1] < y ? 1 : -1;
      g.fillStyle = '#2b2f36'; g.fillRect(x - 30, y - 12, 60, 24);
      g.strokeStyle = '#8a9099'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 12, y - 4 * dn); g.lineTo(x, y + 8 * dn); g.lineTo(x + 12, y - 4 * dn); g.stroke();
      if (board.exitOf(n) === 'N') {
        /* 가선 없는 화물선 끝(하이지마): 화물 표시 + 글 — 바꿔 단 화물만 */
        g.fillStyle = COL.T; drawShape(g, SHAPE.T, x + 46, y, 13); g.fill();
        g.font = '700 22px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#a7adb6'; g.fillText('가선 없음', x + 66, y);
      }
      if (board.exitOf(n) === 'D') {
        /* 차량기지 입고선 끝(미타카): 회송 표시 + 글(아래) — 회송만 */
        g.fillStyle = COL.K; drawShape(g, SHAPE.K, x, y + 38, 12); g.fill();
        g.font = '700 22px sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = '#a7adb6'; g.fillText('차량기지', x + 28, y + 70);   /* 오른쪽 끝 맞춤 — 접힌 폴드에서 판 오른쪽 밖으로 잘리지 않게 */
      }
    }
    if (k === 'lane' || k === 'h') { g.fillStyle = '#2b2f36'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
    if (k === 'merge') { g.fillStyle = '#7c838e'; drawShape(g, 'diamond', x, y, 15); g.fill(); }
    if (k === 'gate') { g.fillStyle = '#2b2f36'; g.fillRect(x - 30, y - 12, 60, 24); }
    if (k === 'shunt') {
      /* 인상선 끝(가와구치코): 차막이 — 회색 받침 + 붉은 판 · 회송 모양(가로 막대) */
      g.fillStyle = '#2b2f36'; g.fillRect(x - 30, y - 6, 60, 40);
      g.fillStyle = '#c8433a'; g.fillRect(x - 26, y + 24, 52, 8);
      g.fillStyle = COL.K; drawShape(g, SHAPE.K, x, y + 12, 12); g.fill();
    }
  }
  /* 섬 승강장(미타카): 같은 섬 두 선 사이에 승강장 판 — 이 판 양쪽에 함께 선 짝 = 접속 */
  if (board.island.size) {
    const byI = new Map();
    for (const [n, i] of board.island) { if (!byI.has(i)) byI.set(i, []); byI.get(i).push(P(n)); }
    for (const ps of byI.values()) {
      if (ps.length < 2) continue;
      const xs = ps.map((p) => p[0]).sort((a, b) => a - b), y = ps[0][1];
      g.fillStyle = 'rgba(214,218,224,0.16)'; g.fillRect(xs[0] + 32, y - 52, xs[xs.length - 1] - xs[0] - 64, 104);
      g.fillStyle = 'rgba(214,218,224,0.45)'; g.fillRect(xs[0] + 32, y - 52, xs[xs.length - 1] - xs[0] - 64, 4); g.fillRect(xs[0] + 32, y + 48, xs[xs.length - 1] - xs[0] - 64, 4);
    }
  }
  /* 승강장: 색 띠 + 도형 */
  for (const [n, col] of board.docks) {
    const [x, y] = P(n);
    if (board.through) {
      /* 지나가는 역(다카오): 승강장은 선로 가운데(열차가 서는 곳 · 선로는 아래로 이어짐) · 줄 사이가 좁아 폭을 줄임 · 통과선은 승강장 없이 흰 테만 */
      const hw = 30;
      if (col === board.through.pass) { g.strokeStyle = COL[col] + '88'; g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(x - 20, y - 46, 40, 92); g.setLineDash([]); }
      else { g.fillStyle = COL[col] + '33'; g.fillRect(x - hw, y - 46, hw * 2, 92); g.fillStyle = COL[col]; g.fillRect(x - hw, y + 42, hw * 2, 7); }
      g.fillStyle = COL[col]; drawShape(g, SHAPE[col], x, y - 66, 13); g.fill();   /* 색 표시는 들어오는 쪽(출발 신호기 · 정지 막대는 나가는 쪽) */
      continue;
    }
    const hw = col === 'K' ? 30 : 46;   /* 유치선(회송)은 줄 사이가 좁아 폭을 줄임 */
    g.fillStyle = COL[col] + '33'; g.fillRect(x - hw, y - 10, hw * 2, 70);
    g.fillStyle = COL[col]; g.fillRect(x - hw, y + 52, hw * 2, 8);
    drawShape(g, SHAPE[col], x, y + 26, 16); g.fill();
  }
  staticLayer = c;
}

/* 엇갈리는 두 간선 찾기 → 더 비스듬한 쪽이 위(다리) */
function findBridges() {
  const segs = [...board.edges.keys()].map((k) => k.split('>').map(Number));
  const out = [];
  const cross = (p1, p2, p3, p4) => {
    const d = (A, B, C) => (C[1] - A[1]) * (B[0] - A[0]) - (B[1] - A[1]) * (C[0] - A[0]);
    const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
    if (!(d1 * d2 < 0 && d3 * d4 < 0)) return null;
    const t = d1 / (d1 - d2);
    return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
  };
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const [a, b] = segs[i], [c, d] = segs[j];
      if (new Set([a, b, c, d]).size < 4) continue;
      const pa = P(a), pb = P(b), pc = P(c), pd = P(d);
      const X = cross(pa, pb, pc, pd);
      if (!X) continue;
      const slant = (p, q) => Math.abs(q[0] - p[0]) / Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [oa, ob, op, oq] = slant(pa, pb) >= slant(pc, pd) ? [a, b, pa, pb] : [c, d, pc, pd];
      const len = Math.hypot(oq[0] - op[0], oq[1] - op[1]);
      out.push({ x: X[0], y: X[1], ux: (oq[0] - op[0]) / len, uy: (oq[1] - op[1]) / len, a: oa, b: ob });
    }
  }
  return out;
}
const BRIDGES = findBridges();

/* 되돌아 나가기: 서 있는 시간이 끝났는데 나가는 길이 안 맞아 기다리는 열차 — 열차 머리 위 '길' 표시 + 돌려야 할 분기기 맥동 고리 */
function depWaiting() {
  const out = [];
  for (const t of sim.trains) {
    if (!t.rev || t.state !== 'node' || sim.tick < t.dwellUntil) continue;
    const nx = board.out.get(t.node)[0], m = board.twin.get(nx);
    if (m !== undefined && board.isSwitch(m) && board.out.get(m)[sim.sw.get(m)] !== board._twOr(t.node)) out.push({ t, S: m });
  }
  return out;
}
function drawDepWait(g, now, posOf) {
  const pulse = 0.5 + 0.5 * Math.sin(now / 1000 * Math.PI * 3);
  for (const { t, S } of depWaiting()) {
    const [x, y] = P(S);
    g.strokeStyle = `rgba(255,214,90,${0.45 + 0.5 * pulse})`; g.lineWidth = 6;
    g.beginPath(); g.arc(x, y, 46 + 8 * pulse, 0, 7); g.stroke();
    const xy = posOf.get(t.id);
    if (xy) {
      const wt = Math.min(1, t.alignWait / SIG_LATE);
      g.strokeStyle = wt >= 1 ? '#ff5a48' : 'rgba(255,214,90,0.95)'; g.lineWidth = 5;
      g.beginPath(); g.arc(xy[0], xy[1], 44, -Math.PI / 2, -Math.PI / 2 + wt * Math.PI * 2); g.stroke();
    }
  }
}

function trainPos(t, alpha) {
  if (t.state === 'node') {
    /* 되돌아 나가는 열차: 승강장에 닿는 순간 머리 · 꼬리가 바뀜 → 서 있을 때도 나갈 쪽(다음 점)을 봄 */
    if (t.rev) { const nx = board.out.get(t.node)[0]; if (nx !== undefined) { const [x0, y0] = P(t.node), [x1, y1] = P(nx); return { xy: [x0, y0], ang: Math.atan2(y1 - y0, x1 - x0) }; } }
    return { xy: P(t.node), ang: Math.PI / 2 };
  }
  const [x0, y0] = P(t.from), [x1, y1] = P(t.to);
  let p;
  if (t.state === 'blocked') p = 0.72;
  else {
    const e = t.total - t.left + alpha;        /* 이 간선에서 지난 틱(소수) */
    if (dev.motion === 'step') { const q = Math.min(1, e * TICK_MS / 180); p = 1 - (1 - q) * (1 - q); }
    else p = Math.max(0, Math.min(1, e / t.total));
  }
  return { xy: [x0 + (x1 - x0) * p, y0 + (y1 - y0) * p], ang: Math.atan2(y1 - y0, x1 - x0) };
}

function render(now) {
  if (ART) return renderArt(now);
  if (!staticLayer || staticLayer.width !== cv.width) buildStatic();
  const g = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#101215'; g.fillRect(0, 0, cv.width, cv.height);
  /* 흔들림: 충격량 제곱 · 줄어듦 */
  let sx = 0, sy = 0;
  if (shake > 0.01) {
    const amp = shake * shake * 8 * view.dpr;
    sx = Math.sin(now * 0.091) * amp; sy = Math.cos(now * 0.067) * amp;
    shake *= 0.86;
  } else shake = 0;
  g.drawImage(staticLayer, sx, sy);
  worldMatrix(g, view, sx, sy);
  if (!sim) return;
  const alpha = Math.min(acc / tickMs, 1);   /* 멈춤(한 칸 차 100ms) 동안엔 acc 가 안 늘어 두 열차가 함께 선다 */

  /* 승강장 번쩍 */
  for (const [n, f] of deliverFlash) {
    const k = 1 - (now - f.t) / 400;
    if (k <= 0) { deliverFlash.delete(n); continue; }
    const [x, y] = P(n);
    g.fillStyle = f.ok ? `rgba(255,255,255,${0.35 * k})` : `rgba(255,70,70,${0.55 * k})`;
    g.fillRect(x - 46, y - 10, 92, 70);
  }

  /* 분기기: 고른 길은 밝게, 레버 */
  for (const S of SWITCHES) {
    const [x, y] = P(S);
    const outs = board.out.get(S);
    const sel = sim.sw.get(S);
    const [ax, ay] = P(outs[sel]);
    g.strokeStyle = '#c9cdd4'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (ax - x) * 0.55, y + (ay - y) * 0.55); g.stroke();
    const held = sim.holds.has(S);
    const p = [...ptrs.values()].find((q) => q.S === S && q.first);
    const press = p && !p.engaged ? 0.92 : 1;
    const R = 34 * press;
    g.fillStyle = held ? '#d9443f' : '#1c1f24';
    g.strokeStyle = held ? '#ff8a7a' : '#c9cdd4';
    g.lineWidth = 5;
    g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill(); g.stroke();
    /* 레버: 바뀐 직후 90ms 넘었다 돌아옴 */
    const lt = lastToggle.get(S);
    let over = 0;
    if (lt) { const e = now - lt; if (e < 150) over = e < 90 ? (e / 90) * 0.18 : 0.18 * (1 - (e - 90) / 60); }
    const ang = Math.atan2(ay - y, ax - x) + over;
    g.strokeStyle = held ? '#fff' : '#f0f1f3'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * R * 0.85, y + Math.sin(ang) * R * 0.85); g.stroke();
    /* 꾹 인정까지 차오르는 호(안 1) */
    if (p && !p.engaged && !p.done && dev.gesture === '1') {
      const k = Math.min(1, (now - p.down) / ENGAGE_MS);
      g.strokeStyle = '#ff8a7a'; g.lineWidth = 6;
      g.beginPath(); g.arc(x, y, R + 9, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.stroke();
    }
  }

  /* 충돌 예고: 손대지 않으면 부딪힐 합류점 (멀면 옅게 · 4틱 안이면 맥동) */
  drawXings(g, now);
  if (warn && phase === 'play') {
    const [x, y] = P(warn.node);
    const near = warn.inTicks <= 4;
    const pulse = near ? 0.5 + 0.5 * Math.sin(now / 1000 * Math.PI * 2) : 0;
    g.strokeStyle = near ? `rgba(255,59,59,${0.6 + 0.4 * pulse})` : `rgba(255,59,59,${Math.max(0.18, 0.55 - warn.inTicks / 60)})`;
    g.lineWidth = near ? 7 : 4;
    g.beginPath(); g.arc(x, y, near ? 40 + 14 * pulse : 40, 0, Math.PI * 2); g.stroke();
  }

  /* 열차 */
  const posOf = new Map();
  for (const t of sim.trains) {
    if (t.state === 'gone') continue;
    const { xy, ang } = trainPos(t, alpha);
    posOf.set(t.id, xy);
    g.save();
    g.translate(xy[0], xy[1]);
    g.rotate(ang - Math.PI / 2);
    const warned = warn && warn.ids.includes(t.id);
    g.fillStyle = COL[t.color];
    /* 긴 열차(6량 · 후지산역 3번선만): 몸을 길게 — 앞(+y)은 그대로 · 뒤로 늘림 */
    const longT = (REV && board.real.longColor === t.color) || t.kind === 'H';   /* 화물(하이지마)도 긴 몸 */
    g.beginPath(); g.roundRect(-24, longT ? -66 : -36, 48, longT ? 102 : 72, 12); g.fill();
    if (longT) { g.strokeStyle = 'rgba(16,18,21,0.55)'; g.lineWidth = 3; for (const k of [-34, -4]) { g.beginPath(); g.moveTo(-24, k); g.lineTo(24, k); g.stroke(); } }
    if (window.__rs && window.__rs.dirOn && t.state === 'moving') { const [a, b] = toScreen(xy[0], xy[1]); dirLog.push({ id: t.id, x: a, y: b, ang, t: now, kind: t.kind, rev: !!t.rev, e: t.edge }); }
    /* 급행(회색 판 표시): 앞쪽에 흰 갈매기표 두 줄 */
    if (t.kind === 'X') { g.strokeStyle = '#fff'; g.lineWidth = 4; for (const k of [16, 6]) { g.beginPath(); g.moveTo(-14, k - 8); g.lineTo(0, k + 2); g.lineTo(14, k - 8); g.stroke(); } }
    if (warned) { g.strokeStyle = '#ff3b3b'; g.lineWidth = 5; g.stroke(); }
    if (pred && pred.cur && Math.abs(pred.cur.gap) === 1 && (t.id === pred.cur.partner || t.id === pred.tid)) { g.strokeStyle = '#ffd257'; g.lineWidth = 6; g.stroke(); }
    /* 앞등: 잡혀 있으면 2Hz 깜빡 */
    const heldHere = t.state === 'node' && sim.holds.has(t.node);
    if (!heldHere || Math.floor(now / 250) % 2 === 0) { g.fillStyle = heldHere ? '#fff' : 'rgba(255,255,255,0.55)'; g.fillRect(-12, 26, 24, 6); }
    g.rotate(-(ang - Math.PI / 2));
    g.fillStyle = 'rgba(16,18,21,0.85)';
    drawShape(g, SHAPE[t.color], 0, 0, 12); g.fill();
    if (t.pair) pairTag(g, 34, -58, t.pair, 1.9);   /* 접속 쌍(미타카): 같은 깃발 = 한 쌍 */
    /* 되돌아 나가기: 서 있는 시간 고리(다 차면 출발) */
    if ((t.rev || t.dest) && t.state === 'node' && sim.tick < t.dwellUntil) {
      const k = 1 - (t.dwellUntil - sim.tick - alpha) / dwellLen(t);   /* 지나가는 역: 승강장에 서 있는 시간 */
      g.strokeStyle = 'rgba(232,233,236,0.85)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + Math.max(0, Math.min(1, k)) * Math.PI * 2); g.stroke();
    }
    g.restore();
  }
  if (REV) drawDepWait(g, now, posOf);
  drawSigs(g, now, posOf);
  drawCoach(g, now);

  /* 게이트 위: 줄 선 열차(진하게) + 2.4초 안에 나올 열차(옅게 · 다가올수록 진하게) — 짝이 아직 안 나왔어도 보이게 */
  const ghostAt = new Map();
  for (const [gid, q] of sim.queue) {
    const [x, y] = P(board.gates.get(gid));
    const list = q.slice(0, 3).map((s) => ({ s, a: 1 }));
    if (ctl) {
      /* 정리 모드: 이번 무리 남은 열차 + 다음 무리(옅게) — 쉬는 동안 길을 미리 맞춰 둘 수 있게 */
      for (const u of ctl.upcoming(sim)) if (u.gate === gid && list.length < 4) list.push({ s: u, a: u.next ? 0.3 : Math.max(0.35, 1 - u.eta / 60), eta: u.eta });
      const open = ctl.waves[Math.min(ctl.i, ctl.waves.length - 1)].gates.includes(gid);
      if (!open) { g.strokeStyle = '#3b4048'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 16, y - 16); g.lineTo(x + 16, y + 16); g.moveTo(x + 16, y - 16); g.lineTo(x - 16, y + 16); g.stroke(); }
    } else for (let i = sim.si; i < sim.script.length && sim.script[i].tick <= sim.tick + 20; i++) {
      const s = sim.script[i];
      if (s.gate === gid && list.length < 3) list.push({ s, a: Math.max(0.25, 1 - (s.tick - sim.tick) / 22) });
    }
    list.forEach(({ s, a, eta }, i) => {
      const gx = x, gy = y - 64 - i * 44;
      if (eta !== undefined && eta < 60) { g.strokeStyle = 'rgba(232,233,236,0.5)'; g.lineWidth = 3; g.beginPath(); g.arc(gx, gy, 24, -Math.PI / 2, -Math.PI / 2 + (1 - eta / 60) * Math.PI * 2); g.stroke(); }
      g.globalAlpha = a;
      g.strokeStyle = COL[s.color]; g.lineWidth = 4;
      g.beginPath(); g.roundRect(gx - 17, gy - 15, 34, 30, 8); g.stroke();
      g.fillStyle = COL[s.color]; drawShape(g, SHAPE[s.color], gx, gy, 8); g.fill();
      if (s.pair) pairTag(g, gx + 26, gy - 10, s.pair, 1.2);
      g.globalAlpha = 1;
      if (!ghostAt.has(gid + ':' + s.color)) ghostAt.set(gid + ':' + s.color, [gx, gy]);
    });
  }

  /* 예상 차: 잡고 있는 동안 합류점 위 도형 + 짝 금선 */
  if (pred && pred.cur && phase === 'play') {
    const o = pred.cur;
    const [mx, my] = P(o.M);
    const gap = Math.abs(o.gap);
    const px = mx, py = my - 64;
    g.lineWidth = 6;
    if (gap === 0) { g.strokeStyle = '#ff5a5a'; g.beginPath(); g.moveTo(px - 18, py - 18); g.lineTo(px + 18, py + 18); g.moveTo(px + 18, py - 18); g.lineTo(px - 18, py + 18); g.stroke(); }
    else if (gap === 1) { g.fillStyle = '#ffd257'; star(g, px, py, 26, 11); g.fill(); }
    else if (gap === 2) { g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(px, py, 15, 0, 7); g.fill(); }
    else { g.strokeStyle = '#8a9099'; g.lineWidth = 4; g.beginPath(); g.arc(px, py, 14, 0, 7); g.stroke(); }
    /* 짝 금선 */
    const a = posOf.get(pred.tid);
    let b = o.partner !== null ? posOf.get(o.partner) : null;
    if (!b && o.future) b = ghostAt.get(o.future.gate + ':' + o.future.color) || null;
    if (a && b && gap <= 3) {
      g.strokeStyle = gap === 1 ? 'rgba(255,217,138,0.9)' : 'rgba(255,217,138,0.45)'; g.lineWidth = 3;
      g.setLineDash([10, 8]);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(mx, my); g.lineTo(b[0], b[1]); g.stroke();
      g.setLineDash([]);
    }
  }

  /* 효과 */
  fx = fx.filter((f) => now - f.t < (f.kind === 'crash' ? 1400 : 500));
  for (const f of fx) {
    const [x, y] = P(f.node);
    const e = (now - f.t) / (f.kind === 'crash' ? 1400 : 500);
    if (f.kind === 'one') {
      g.strokeStyle = `rgba(255,210,87,${1 - e})`; g.lineWidth = 8;
      g.beginPath(); g.arc(x, y, 30 + 120 * e, 0, 7); g.stroke();
      if (!reduced) for (let i = 0; i < 8; i++) { const a2 = i * Math.PI / 4 + 0.3; g.beginPath(); g.moveTo(x + Math.cos(a2) * (30 + 70 * e), y + Math.sin(a2) * (30 + 70 * e)); g.lineTo(x + Math.cos(a2) * (50 + 110 * e), y + Math.sin(a2) * (50 + 110 * e)); g.stroke(); }
    } else if (f.kind === 'two') {
      g.strokeStyle = `rgba(242,242,242,${0.8 * (1 - e)})`; g.lineWidth = 5;
      g.beginPath(); g.arc(x, y, 26 + 50 * e, 0, 7); g.stroke();
    } else if (f.kind === 'crash') {
      if (now - f.t < 34 && !reduced) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, 0, cv.width, cv.height); worldMatrix(g, view, sx, sy); }
      g.strokeStyle = '#ff3b3b'; g.lineWidth = 12;
      g.beginPath(); g.moveTo(x - 40, y - 40); g.lineTo(x + 40, y + 40); g.moveTo(x + 40, y - 40); g.lineTo(x - 40, y + 40); g.stroke();
      g.strokeStyle = `rgba(255,59,59,${0.7 * (1 - e)})`; g.lineWidth = 6;
      g.beginPath(); g.arc(x, y, 50 + 160 * e, 0, 7); g.stroke();
    }
  }

  /* 실패한 무리: 색 바래며 사라짐 */
  ghosts = ghosts.filter((gh) => now - gh.t < 1200);
  for (const gh of ghosts) {
    const k = 1 - (now - gh.t) / 1200;
    const t = gh.train;
    const { xy, ang } = trainPos(t, 0);
    g.save(); g.globalAlpha = 0.5 * k; g.translate(xy[0], xy[1]); g.rotate(ang - Math.PI / 2);
    g.fillStyle = '#6b7079'; g.beginPath(); g.roundRect(-24, -36, 48, 72, 12); g.fill(); g.restore();
  }
  /* 사고 원인 다시 보기: 두 열차가 마지막 간선을 다시 달려와 만남(0.5초 · 붉은 테) */
  if (replay) {
    const e = (now - replay.t - 200) / 500;
    if (e > 1.6) replay = null;
    else if (e > 0) {
      const p = 0.3 + 0.7 * Math.min(1, e);
      for (const t of replay.trains) {
        if (t.from === undefined) continue;
        const [x0, y0] = P(t.from), [x1, y1] = P(t.to);
        const xy = [x0 + (x1 - x0) * p, y0 + (y1 - y0) * p];
        g.save(); g.translate(xy[0], xy[1]); g.rotate(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
        g.globalAlpha = 0.85; g.fillStyle = COL[t.color]; g.beginPath(); g.roundRect(-24, -36, 48, 72, 12); g.fill();
        g.strokeStyle = '#ff3b3b'; g.lineWidth = 6; g.stroke(); g.restore();
        g.strokeStyle = 'rgba(255,59,59,0.5)'; g.lineWidth = 4; g.setLineDash([8, 8]);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
      }
    }
  }
  /* 전 열차 도착: 선로 전체를 위에서 아래로 쓸고 가는 금빛 */
  if (sweep && now - sweep < 900) {
    const e = (now - sweep) / 900;
    const yy = BY0 + (BY1 - BY0) * e;
    g.save();
    g.strokeStyle = `rgba(255,210,87,${0.9 * (1 - e)})`; g.lineWidth = 12; g.lineCap = 'round';
    for (const key of board.edges.keys()) {
      const [a, b2] = key.split('>').map(Number);
      const [x0, y0] = P(a), [x1, y1] = P(b2);
      if (Math.max(y0, y1) < yy - 160 || Math.min(y0, y1) > yy) continue;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.restore();
  }

  /* 조준 슬로: 화면 채도를 낮춘다(캔버스 한 번 덮기) */
  if (slowOn && phase === 'play') {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = 'rgba(128,128,128,0.35)';
    g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(20,22,26,0.12)';
    g.fillRect(0, 0, cv.width, cv.height);
  }
}

function star(g, x, y, R, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? r : R;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

/* ================= ② 수직 단면: 완성품 판(노베야마) ================= */
const STATION = stopOf(ART ? BOARD_KEY : 'nobeyama') || stopOf('nobeyama');   /* 노선도에 없는 역(회색 시험판)은 노베야마 표지로 */
const signHTML = (big) => jSign(STATION, big);
const SYMC = { R: '■', B: '●', Y: '▲', G: '◆', K: '▬', W: '»', T: '⬢' };
const GOLD8 = ['#1c1406', '#3d2c0a', '#6e5212', '#a8801c', '#e0b42c', '#ffd85a', '#fff2b0', '#ffffff'];
/* 번선: 닿은 승강장 마디를 알면 그 선 · 색만 알면 그 색 선 전부(후지산 파랑 1 · 2번선 → '1·2') */
const trackOf = (color, node) => {
  const at = node !== undefined && ARTB.platforms.find((q) => q.n === node);
  if (at) return at.label;
  const ps = ARTB.platforms.filter((q) => q.col === color);
  return ps.length ? ps.map((q) => q.label).join('·') : '?';
};
/* 번선 이름: 숫자면 'N번선' · 글이면 그대로('후지 쪽') · 좁은 자리(번선 표지 · 띠 칸 · 카드)는 앞 낱말만('후지') */
const trkTxt = (t) => (/^[\d·]+$/.test(String(t)) ? t + '번선' : String(t));
const trkShort = (t) => String(t).split(' ')[0];

function buildArtStatic() {
  const c = document.createElement('canvas');
  c.width = cv.width; c.height = cv.height;
  const g = c.getContext('2d');
  worldMatrix(g, view);
  ARTB.bakeStatic(g);
  staticLayer = c;
  placeTrackLabels();
}

let labelsSeen = false;
function placeTrackLabels() {
  if (!ARTB) return;
  /* 번선 표지 자리(signAt)는 판을 처음 그릴 때 정해짐 → 처음 한 번 신호 자리를 다시(표지를 피하게 · 12-12) */
  if (!labelsSeen && ARTB.platforms.some((q) => q.signAt)) { labelsSeen = true; placeSignals(); }
  const box = $('trk');
  box.innerHTML = '';
  for (const p of ARTB.platforms) {
    if (!p.signAt) continue;
    const [x, y] = toScreen(p.signAt[0], p.signAt[1]);
    const d = document.createElement('div');
    d.className = 'trkno';
    d.style.left = x + 'px'; d.style.top = y + 'px';
    d.innerHTML = `${trkShort(p.label)}<i style="color:${COL[p.col]}">${SYMC[p.col]}</i>`;
    box.appendChild(d);
  }
}

function motionP(t, alpha) {
  const e = t.total - t.left + alpha;
  if (dev.motion === 'step') { const q = Math.min(1, e * TICK_MS / 180); return 1 - (1 - q) * (1 - q); }
  return Math.max(0, Math.min(1, e / t.total));
}

/* 처음 만난 차: 위에서 작은 카드가 내려왔다 1.8초 뒤 올라감(누름 막지 않음) */
function showFirstCard(kind, color) {
  const el = $('firstcard');
  el.querySelector('img').src = `assets/trains/${kind}_side_${color}.png`;
  el.querySelector('b').textContent = kind === 'express' ? '급행 · 긴 코' : '1칸 디젤 동차';
  el.classList.remove('hidden'); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  snd('card-flip', { volume: 0.5 }); S4.ui('first-card');
  setTimeout(() => el.classList.add('hidden'), 1900);
}
/* 정시: 입구에서 승강장까지 막힘 없이 왔을 때 걸릴 틱과 실제의 차(1틱까지는 정시) */
function lateOf(t) {
  const r = routeOffsets(board, board.gates.get(t.gate), t.color, t.kind);
  const ideal = r ? r[r.length - 1][1] : 0;
  return Math.max(0, sim.tick - t.spawnTick - ideal - 2);
}
let sparks = [];                     /* 작은 재미: 꾹에 걸려 서는 열차 바퀴 불꽃(0.35초) */
function artEvent(e, now) {
  if (e.type === 'spawn') {
    const t = sim.trains.find((x) => x.id === e.id);
    if (t && t.kind === 'X') {
      if (SV1) asfx.horn(); else sfx2.horn(panOf(P(board.gates.get(e.gate))[0]));
      if (!expressSeen) {
        expressSeen = true; popAt(board.gates.get(e.gate), SIGMODE ? '급행 — 빨강 신호도 지나가요' : '급행 — 꾹으로 못 세워요', 'tip', 40);
        if (FUN.first && store.firstSeen('express')) showFirstCard('express', t.color);
      }
    }
  } else if (e.type === 'exit') {
    /* 되돌아 나가는 역: 나가는 곳(판 위 끝)에 닿은 열차는 잠깐 머물다 사라짐 */
    const t = sim.trains.find((x) => x.id === e.id);
    if (t && ART) arrived.push({ t: now, kind: t.kind, color: t.color, node: e.node });
  } else if (e.type === 'deliver') {
    const t = sim.trains.find((x) => x.id === e.id);
    if (t && (!board.reverse || board.stable.has(e.node))) arrived.push({ t: now, kind: t.kind, color: t.color, node: e.node });   /* 되돌아 나가는 역은 열차가 그대로 서 있음 · 유치선(회송)은 끝 */
    if (!SV1) sfx2.brake(0.9, panOf(P(e.node)[0]));
    WIN.push({ kind: t ? t.kind : 'F', color: e.color, track: trackOf(e.color, e.node) });
    lastArrival = { t: now, color: e.color, kind: t ? t.kind : 'F', track: trackOf(e.color, e.node), late: t ? lateOf(t) : 0 };
    if (window.__rs) window.__rs.lates.push(lastArrival.late);
    const [x, y] = P(e.node);
    const [qx, qy] = toScreen(x, y);
    fxl.spawn(fxCollect, qx, qy, { palette: GOLD8 });
  } else if (e.type === 'one') {
    const [x, y] = P(e.node);
    const [qx, qy] = toScreen(x, y);
    fxl.spawn(fxParry, qx, qy + 10, { height: 10 });
    asfx.graze();
  }
}

const panOf = (x) => Math.max(-0.35, Math.min(0.35, (x - 540) / 400 * 0.35));   /* 공간감은 약하게 */
/* 간선 곡률(시작 · 끝 방향 차) — 크면 바퀴 끽 */
const bendOf = (a, b) => { const c = GEOM.curves.get(a + '>' + b); if (!c) return 0; const p = c.pts; let d = Math.abs(p[p.length - 1][2] - p[0][2]); if (d > Math.PI) d = 2 * Math.PI - d; return d; };
let dockY = null;   /* 승강장 줄 높이(통과 열차 지나감 소리) · 판 바뀌면 새로 */
function artTick() {
  if (SV1) {
    let n = 0;
    for (const t of sim.trains) {
      if (t.state !== 'moving' || t.departTick !== sim.tick) continue;
      if (n < 2) { const [x] = P(t.from); asfx.joint(0.8, Math.max(-0.6, Math.min(0.6, (x - 540) / 400))); n++; }
    }
    engineHum(sim.trains.filter((t) => t.state === 'moving').length);
  } else {
    /* 달림 소리는 가까운(화면 아래) 두 대만: 1등 크게 · 2등 절반 · 나머지 무음 */
    const moving = sim.trains.filter((t) => t.state === 'moving').map((t) => ({ t, y: Math.max(P(t.from)[1], P(t.to)[1]) })).sort((a, b) => b.y - a.y);
    if (S4.ON) S4.tick(sim, ctl, { tickMs, board, y: (n) => P(n)[1], pan: (n) => panOf(P(n)[0]), gatePan: (g) => (board.gates.has(g) ? panOf(P(board.gates.get(g))[0]) * 2 : 0), isDock: (n) => !!(board.docks && board.docks.has && board.docks.has(n)), pass: board.through ? board.through.pass : null, atPlatform: (n) => { if (dockY === null) { const ys = [...board.docks.keys()].map((d) => P(d)[1]); dockY = ys.length ? ys.reduce((x, y) => x + y, 0) / ys.length : -1e9; } return Math.abs(P(n)[1] - dockY) < 220; } });
    else moving.slice(0, 2).forEach(({ t }, rank) => {
      if (t.departTick !== sim.tick) return;
      const vol = rank === 0 ? 1 : 0.5, pan = panOf(P(t.from)[0]);
      const frog = board.isSwitch(t.from) || board.isMerge(t.from);
      wheelsOnEdge(t.total * tickMs / 1000, vol, pan, frog);
      if (rank === 0 && bendOf(t.from, t.to) > 0.3) sfx2.squeal(1, pan, t.total * tickMs / 1000 * 0.25);
    });
    /* 꾹에 걸려 막 선 열차: 작은 '칙' */
    for (const t of sim.trains) if (t.state === 'node' && t.held === 1 && sim.holds.has(t.node)) { sfx2.brake(0.55, panOf(P(t.node)[0])); if (FUN.sparks) sparks.push({ id: t.id, t: performance.now() }); }
    idleHum(phase === 'play' && sim.trains.some((t) => t.state !== 'gone' && t.kind !== 'X'));
    ambience(phase === 'play' && qs.get('amb') !== '0', performance.now());
  }
  if (rsTrace) rsTrace.push({ tick: sim.tick, ms: Math.round(performance.now()) });
  updateLed();
}

/* 발차 LED: 다음에 닿을 열차 두 대(종별 · 도형 · 번선 · 남은 시간) — 방금 닿으면 맨 위 '도착' */
function updateLed() {
  const rows = [];
  if (lastArrival && performance.now() - lastArrival.t < 1400) rows.push({ arr: true, ...lastArrival });
  const list = [];
  for (const t of sim.trains) {
    if (t.state === 'gone') continue;
    const st = plan(sim, t);
    if (!st || !st.length) continue;
    list.push({ kind: t.kind, color: t.color, eta: st[st.length - 1][1] - sim.tick });
  }
  if (ctl) for (const u of ctl.upcoming(sim)) {
    if (u.next) continue;
    const r = routeOffsets(board, board.gates.get(u.gate), u.color, u.kind || 'F');
    list.push({ kind: u.kind || 'F', color: u.color, eta: u.eta + (r ? r[r.length - 1][1] : 40) });
  }
  list.sort((a, b) => a.eta - b.eta);
  for (const x of list) { if (rows.length >= 2) break; rows.push(x); }
  const html = rows.map((r) => {
    const ty = tyHTML(r.kind, r.color);
    const sh = `<span class="sh" style="color:${COL[r.color]}">${SYMC[r.color]}</span>`;
    const tm = r.arr ? (FUN.ontime && r.late !== undefined ? (r.late === 0 ? '<span class="tm ok">정시</span>' : `<span class="tm">지연 ${(r.late * 0.12).toFixed(1)}초</span>`) : '<span class="tm ok">도착</span>') : `<span class="tm">${r.eta * 0.12 < 1.5 ? '곧' : '0:' + String(Math.round(r.eta * 0.12)).padStart(2, '0')}</span>`;
    return `<div class="lr">${ty}${sh}<span class="tn">${trkTxt(trackOf(r.color))}</span>${tm}</div>`;
  });
  while (html.length < 2) html.push(`<div class="lr dim"><span class="ty">—</span></div>`);
  if (FUN.ticker && ctl && ctl.phase === 'rest' && !ctl.done && ctl.waves[ctl.i]) {
    const w = ctl.waves[ctl.i];
    const items = w.trains.map((tr) => `${tyHTML(tr.kind, tr.color)}<span class="sh" style="color:${COL[tr.color]}">${SYMC[tr.color]}</span>${trkTxt(trackOf(tr.color))}`).join(' · ');
    html[0] = `<div class="lr tick"><span class="tk">다음 웨이브 ${ctl.i + 1}/${ctl.waves.length} — ${items}${w.cross ? ' · <span class="ty x">건널목 경보 예정</span>' : ''}</span></div>`;
  }
  const s = html.join('');
  if ($('led').dataset.s !== s) { $('led').innerHTML = s; $('led').dataset.s = s; }
}

let fxLast = performance.now();
function renderArt(now) {
  if (!staticLayer || staticLayer.width !== cv.width) buildArtStatic();
  const g = ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#2a2f26'; g.fillRect(0, 0, cv.width, cv.height);
  let sx = 0, sy = 0;
  if (shake > 0.01) { const amp = shake * shake * 8 * view.dpr; sx = Math.sin(now * 0.091) * amp; sy = Math.cos(now * 0.067) * amp; shake *= 0.86; } else shake = 0;
  g.drawImage(staticLayer, sx, sy);
  const VT = () => worldMatrix(g, view, sx, sy);
  VT();
  /* 자연 효과(바람 · 구름 그림자 · 풀 · 새 · 먼지 · 연기): 판 바닥 바로 위 · 판정 그림(진로 띠 · 분기기 · 열차 · 신호기 · 누름 고리)보다 아래 */
  { const nn = nature(); if (nn && nn.setBirdScale) nn.setBirdScale(1 / view.s); }   /* 새 크기는 화면 기준(시트 drawScale × CSS px) */
  drawNature(g, now);
  if (sim) {
    const alpha = Math.min(acc / tickMs, 1);
    /* 승강장 도착 빛: 목적지 띠를 따라 */
    for (const [n, f] of deliverFlash) {
      const k = 1 - (now - f.t) / 600;
      if (k <= 0) { deliverFlash.delete(n); continue; }
      const p = ARTB.platforms.find((q) => q.n === n);
      if (!p) continue;
      if (p.yard) { g.fillStyle = f.ok ? `rgba(255,248,214,${0.55 * k})` : `rgba(255,70,60,${0.6 * k})`; g.fillRect(p.x - 14, p.y - 70, 28, 110); continue; }   /* 유치선 끝 */
      const ex = p.side < 0 ? p.x1 : p.x0;
      g.fillStyle = f.ok ? `rgba(255,248,214,${0.55 * k})` : `rgba(255,70,60,${0.6 * k})`;
      g.fillRect(ex - 14, ARTB.dockY - 112, 28, 136);
    }
    for (const p of ptrs.values()) if (p.first && !p.engaged && !p.done && dev.gesture === '1') p.charge = Math.min(1, (now - p.down) / ENGAGE_MS); else p.charge = undefined;
    ARTB.drawSwitches(g, sim, now, ptrs, holdPtr && holdPtr.S, 1 / view.s, hotOf, SIGBOARD);
    if (SIGBOARD) drawWays(g, alpha);
    drawPend(g);
    const poses = new Map();
    for (const t of sim.trains) if (t.state !== 'gone') poses.set(t.id, ARTB.trainPose(t, null, t.state === 'moving' ? motionP(t, alpha) : 0));
    const posXY = new Map([...poses].map(([id, q]) => [id, [q.x, q.y]]));
    feedTrains(sim.trains, poses, now);
    /* 열차 크기 검사용(?gap 기록): 같은 화면에 있는 두 열차 가운데 거리 · 서로 다른 선로 끝(같은 마디 근처 = 사고 · 사고는 뺌) */
    if (window.__rs && window.__rs.gapOn && !sim.crashes.length) {
      const L = [...sim.trains].filter((t) => t.state !== 'gone' && poses.has(t.id));
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = poses.get(L[i].id), b = poses.get(L[j].id), d = Math.hypot(a.x - b.x, a.y - b.y);
        const ang = Math.abs(Math.sin(Math.atan2(b.y - a.y, b.x - a.x) - a.ang));
        gapLog.push([Math.round(d), +ang.toFixed(2)]);
      }
      if (gapLog.length > 60000) gapLog.splice(0, 30000);
    }
    const cr = ARTB.drawCrossing(g, sim, now, posXY, XING && ctl && ctl.road ? ctl.road.down : undefined);
    if (SV1) { if (cr.blinkEdge && phase === 'play' && Math.floor(now / 380) % 2 === 0) asfx.bell(); }
    else if (phase === 'play') {
      /* 종은 열차가 건널목 위(길에서 반 칸 안)에 있을 때만 · 작게 */
      const onRoad = [...posXY.values()].some(([, y]) => Math.abs(y - ARTB.ROAD_Y) < 55);
      if ((onRoad || (XING && ctl && ctl.road && ctl.road.down)) && now - bellT > 380) { bellT = now; sfx2.bell(); }
    }
    const ups = ctl ? ctl.upcoming(sim) : [];
    ARTB.drawGateSignals(g, ups);
    drawXing(g, now, alpha);
    drawXings(g, now);
    if (warn && phase === 'play') {
      const [x, y] = P(warn.node);
      const near = warn.inTicks <= 4;
      const pulse = near ? 0.5 + 0.5 * Math.sin(now / 1000 * Math.PI * 2) : 0;
      g.strokeStyle = 'rgba(20,10,10,0.5)'; g.lineWidth = near ? 11 : 8; g.beginPath(); g.arc(x, y, near ? 40 + 14 * pulse : 40, 0, 7); g.stroke();
      g.strokeStyle = near ? `rgba(255,59,59,${0.7 + 0.3 * pulse})` : `rgba(255,59,59,${Math.max(0.35, 0.75 - warn.inTicks / 60)})`;
      g.lineWidth = near ? 7 : 4; g.beginPath(); g.arc(x, y, near ? 40 + 14 * pulse : 40, 0, 7); g.stroke();
    }
    ARTB.drawUpcoming(g, ups, now);
    drawNextBadges(g, ups);
    const ghostAt = new Map();
    for (const u of ups) { const gn = board.gates.get(u.gate); if (gn === undefined || ghostAt.has(u.gate + ':' + u.color)) continue; const [x, y] = P(gn); ghostAt.set(u.gate + ':' + u.color, [x, y - 92]); }
    /* 막 닿은 열차: 승강장에 잠깐 서 있다가 사라짐 */
    arrived = arrived.filter((a) => now - a.t < 700);
    for (const a of arrived) {
      const [x, y] = P(a.node); const tg = GEOM.tan.get(a.node);
      ARTB.drawTrain(g, a, { x, y, ang: Math.atan2(tg[1], tg[0]) }, { alpha: Math.min(1, (700 - (now - a.t)) / 400) });
    }
    /* 열차 */
    const rec = window.__rs && window.__rs.dirOn;
    for (const t of sim.trains) {
      if (t.state === 'gone') continue;
      const q = poses.get(t.id);
      const warned = warn && warn.ids.includes(t.id);
      const pair = pred && pred.cur && Math.abs(pred.cur.gap) === 1 && (t.id === pred.cur.partner || t.id === pred.tid);
      const heldHere = t.state === 'node' && sim.holds.has(t.node);
      noteTrail(t);
      const at = STA.electric && EMU.ready ? trackAt(t, q) : null;
      const sp = ARTB.drawTrain(g, t, q, { ring: pair ? '#ffd257' : warned ? '#ff3b3b' : null, headOn: !heldHere || Math.floor(now / 250) % 2 === 0, at });
      /* 이동 방향 = 그림 방향 검사: 전동차면 앞차(전조등 칸)의 그린 방향으로 · 뒤차가 앞차를 앞지르지 않는지(편성 순서)도 */
      if (rec && t.state === 'moving') { const ha = sp && sp.length ? sp[0].ang : q.ang, [a, b] = sp && sp.length ? toScreen(sp[0].x, sp[0].y) : toScreen(q.x, q.y);   /* 전동차: 앞차 자리 · 방향 */ const ord = sp && sp.length > 1 ? (sp[0].x - sp[sp.length - 1].x) * Math.cos(ha) + (sp[0].y - sp[sp.length - 1].y) * Math.sin(ha) : 1; dirLog.push({ id: t.id, x: a, y: b, ang: ha, t: now, kind: t.kind, rev: !!t.rev, e: t.from + '>' + t.to, sg: sp && sp.length ? sp[0].seg : undefined, cars: sp ? sp.length : 1, ord: +ord.toFixed(1) }); }
      /* 되돌아 나가기: 서 있는 시간 고리(다 차면 출발) */
      if ((t.rev || t.dest) && t.state === 'node' && sim.tick < t.dwellUntil) {
        const k = 1 - (t.dwellUntil - sim.tick - alpha) / dwellLen(t);
        g.strokeStyle = 'rgba(20,22,26,0.45)'; g.lineWidth = 8; g.beginPath(); g.arc(q.x, q.y, 44, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(240,241,244,0.95)'; g.lineWidth = 5; g.beginPath(); g.arc(q.x, q.y, 44, -Math.PI / 2, -Math.PI / 2 + Math.max(0, Math.min(1, k)) * Math.PI * 2); g.stroke();
      }
    }
    if (REV) drawDepWait(g, now, new Map([...poses].map(([id, q]) => [id, [q.x, q.y]])));
    /* 열차 위 층(육교 통로) */
    if (BK.ready) drawOver(g);
    drawSigs(g, now, posXY);
    drawCoach(g, now);
    /* 바퀴 불꽃: 선 열차 바퀴 자리(앞뒤)에서 짧은 주황 선 몇 개 */
    sparks = sparks.filter((sp) => now - sp.t < 350);
    for (const sp of sparks) {
      const q = poses.get(sp.id);
      if (!q) continue;
      drawSparks(g, q, (now - sp.t) / 350);
    }
    if (dirLog.length > 4000) dirLog.splice(0, dirLog.length - 4000);
    /* 예상 차(꾹 중) */
    if (pred && pred.cur && phase === 'play') {
      const o = pred.cur;
      const [mx, my] = P(o.M);
      const gap = Math.abs(o.gap);
      const px = mx, py = my - 64;
      g.fillStyle = 'rgba(16,18,21,0.72)'; g.beginPath(); g.arc(px, py, 30, 0, 7); g.fill();
      g.lineWidth = 6;
      if (gap === 0) { g.strokeStyle = '#ff5a5a'; g.beginPath(); g.moveTo(px - 15, py - 15); g.lineTo(px + 15, py + 15); g.moveTo(px + 15, py - 15); g.lineTo(px - 15, py + 15); g.stroke(); }
      else if (gap === 1) { g.fillStyle = '#ffd257'; star(g, px, py, 22, 9); g.fill(); }
      else if (gap === 2) { g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(px, py, 12, 0, 7); g.fill(); }
      else { g.strokeStyle = '#c3c8cf'; g.lineWidth = 4; g.beginPath(); g.arc(px, py, 12, 0, 7); g.stroke(); }
      const a = poses.get(pred.tid);
      let b = o.partner !== null && poses.get(o.partner) ? poses.get(o.partner) : null;
      if (!b && o.future) { const gp = ghostAt.get(o.future.gate + ':' + o.future.color); if (gp) b = { x: gp[0], y: gp[1] }; }
      if (a && b && gap <= 3) {
        g.strokeStyle = gap === 1 ? 'rgba(255,217,138,0.95)' : 'rgba(255,217,138,0.55)'; g.lineWidth = 3.5;
        g.setLineDash([10, 8]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(mx, my); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
      }
    }
    /* 효과(링 · 사고 표시) */
    fx = fx.filter((f) => now - f.t < (f.kind === 'crash' ? 1400 : 500));
    for (const f of fx) {
      const [x, y] = P(f.node);
      const e = (now - f.t) / (f.kind === 'crash' ? 1400 : 500);
      if (f.kind === 'one') { g.strokeStyle = `rgba(255,210,87,${1 - e})`; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 26 + 90 * e, 0, 7); g.stroke(); }
      else if (f.kind === 'two') { g.strokeStyle = `rgba(242,242,242,${0.8 * (1 - e)})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 22 + 40 * e, 0, 7); g.stroke(); }
      else if (f.kind === 'crash') {
        if (now - f.t < 34 && !reduced) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, 0, cv.width, cv.height); VT(); }
        g.strokeStyle = 'rgba(20,10,10,0.6)'; g.lineWidth = 16; g.beginPath(); g.moveTo(x - 34, y - 34); g.lineTo(x + 34, y + 34); g.moveTo(x + 34, y - 34); g.lineTo(x - 34, y + 34); g.stroke();
        g.strokeStyle = '#ff3b3b'; g.lineWidth = 10; g.beginPath(); g.moveTo(x - 34, y - 34); g.lineTo(x + 34, y + 34); g.moveTo(x + 34, y - 34); g.lineTo(x - 34, y + 34); g.stroke();
        g.strokeStyle = `rgba(255,59,59,${0.7 * (1 - e)})`; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 50 + 160 * e, 0, 7); g.stroke();
      }
    }
    ghosts = ghosts.filter((gh) => now - gh.t < 1200);
    for (const gh of ghosts) {
      const t = gh.train;
      const q = ARTB.trainPose(t, null, t.state === 'moving' ? motionP(t, 0) : 0);
      drawTop(g, t.kind, t.color, q.x, q.y, q.ang, { alpha: 0.6 * (1 - (now - gh.t) / 1200), gray: true, noLights: true });
    }
    if (replay) {
      const e = (now - replay.t - 200) / 500;
      if (e > 1.6) replay = null;
      else if (e > 0) {
        const pp = 0.3 + 0.7 * Math.min(1, e);
        for (const t of replay.trains) {
          if (t.from === undefined) continue;
          const c = GEOM.curves.get(t.from + '>' + t.to);
          const q = along(c, pp);
          drawTop(g, t.kind, t.color, q.x, q.y, q.ang, { alpha: 0.9, ring: '#ff3b3b' });
        }
      }
    }
    if (sweep && now - sweep < 900) {
      const e = (now - sweep) / 900, yy = BY0 + (BY1 - BY0) * e;
      g.save(); g.strokeStyle = `rgba(255,214,110,${0.85 * (1 - e)})`; g.lineWidth = 9; g.lineCap = 'round';
      for (const c of GEOM.curves.values()) {
        const pts = c.pts.filter((p) => p[1] > yy - 170 && p[1] < yy);
        if (pts.length < 2) continue;
        g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
      }
      g.restore();
    }
  }
  /* 도트 이펙트(화면 px) */
  g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const dt = (now - fxLast) / 1000; fxLast = now;
  fxl.update(dt); fxl.draw(g);
  if (slowOn && phase === 'play') {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,0.35)'; g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(20,22,26,0.12)'; g.fillRect(0, 0, cv.width, cv.height);
  }
  /* 가로 레이아웃: 오른쪽 정보판 바탕(판 풀색이 비치지 않게) — 역 띠보다 먼저 */
  if (view.layout && view.layout !== 'port') { g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#14181c'; const px = view.area.x + view.area.w + 6; g.fillRect(px, 0, view.w - px, view.h); }
  let wp;
  /* 판과 창이 한 장면(대표 참고 의견 12-11): 사고로 판이 흔들리면 아래 창도 같이 흔들림(조금 작게) */
  const wsx = sx / view.dpr * 0.7, wsy = sy / view.dpr * 0.7;
  /* 얇은 띠(대표 12-11 '자르지 말고 줄여 더 많이 담아'): 예전 큰 창(높이 clamp(168, 22.5vh, 236))에 담기던 장면 전체(하늘 · 산 · 열차 · 승강장)를
     띠 높이에 맞춰 통째로 줄여 그림 → 옆으로는 더 넓게 보임 */
  const wr = $('win').getBoundingClientRect(), z = view.layout === 'port' ? Math.min(1, wr.height / Math.max(168, Math.min(236, view.h * 0.225))) : 1;
  winZ = z;
  wp = WIN.draw(g, { x: (wr.left + wsx) / z, y: (wr.top + wsy) / z, w: wr.width / z, h: wr.height / z }, now, view.dpr * z);

  if (wp && window.__rs && window.__rs.dirOn) dirLog.push({ id: 'win', seq: wp.seq, x: wp.xc, y: 0, ang: 0, t: now, vx: wp.vx });
}

/* 처음 안내(대표 12-10 '차단기는 어떻게 하는 건지 모르겠어'): 신호기 · 차단기가 처음 필요한 순간 판을 멈추고
   손가락이 그 자리를 톡 + 한 줄. 아무 데나 누르면(그 자리를 누르면 그 조작까지) 풀림 · 7초면 저절로 · 한 번 보면 저장(railswitch_v1.seen) · ?coach=1 = 늘 보임(사진용) */
const COACH_FORCE = qs.get('coach') === '1';
let coach = null;
const coachDone = new Set();
function coachCheck() {
  if (coach || phase !== 'play' || !sim || qs.get('coach') === '0') return;
  if (XING && ctl && ctl.road && !coachDone.has('bar') && BARS.length) {
    const e = crossingEtas();
    if (e.length && Math.min(...e) <= 14) {
      coachDone.add('bar');
      if (COACH_FORCE || store.firstSeen('coach-bar')) { const [x, y] = BARS[0]; openCoach('bar', x, y, '자동차가 와요 — 건널목을 톡'); return; }
    }
  }
  /* 평면 교차: 두 선로 열차가 교차에서 만날 예고 → 한 대의 신호를 가리킴 */
  const xw = xwarn || (warn && warn.node >= 900000 ? warn : null);
  if (SIGMODE && board.xings.length && !coachDone.has('xing') && xw && xw.inTicks <= 16) {
    const S = warnSignal(xw);
    if (S !== null) {
      coachDone.add('xing');
      if (COACH_FORCE || store.firstSeen('coach-xing')) { const [x, y] = SIGXY.get(S); openCoach('xing', x, y, '여기서 교차해요 — 한 대를 세워요'); return; }
    }
  }
  if (SIGMODE && !coachDone.has('sig')) {
    const t = sim.trains.find((x) => x.state === 'moving' && x.kind !== 'X' && board.isSwitch(x.to) && x.left <= 4);
    if (t && SIGXY.has(t.to)) {
      coachDone.add('sig');
      if (COACH_FORCE || store.firstSeen('coach-sig')) { const [x, y] = SIGXY.get(t.to); openCoach('sig', x, y, '빨강이면 여기서 서요 — 신호기를 톡'); }
    }
  }
}
/* 교차 예고에 걸린 열차 중 아직 교차 앞 분기기(신호기)에 닿지 않은 보통 열차 → 그 신호기 */
function warnSignal(w) {
  for (const id of w.ids) {
    const t = sim.trains.find((v) => v.id === id);
    if (!t || t.kind === 'X') continue;
    /* 지금 분기기 방향 그대로 따라감(예고와 같은 셈) */
    let n = t.state === 'node' ? t.node : t.to;
    for (let k = 0; k < 40 && n !== undefined && board.kind.get(n) !== 'dock'; k++) {
      const outs = board.out.get(n), nxt = board.isSwitch(n) ? outs[sim.sw.get(n)] : outs[0];
      if (board.xingEdge.get(n + '>' + nxt) === w.node) return SIGXY.has(n) && !(t.state === 'moving' && t.edge === n + '>' + nxt) ? n : null;
      n = nxt;
    }
  }
  return null;
}
function openCoach(kind, x, y, text) {
  coach = { kind, x, y, text, t0: performance.now() };
  const el = $('coach'); el.textContent = text; el.classList.remove('hidden');
  if (ART) S4.ui('coach');
  coachTick(performance.now());
  buzz([20, 40, 20]);
}
function coachTick() {
  if (!coach) return;
  const [sx, sy] = toScreen(coach.x, coach.y), el = $('coach');
  el.style.left = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, sx - el.offsetWidth / 2)) + 'px';
  el.style.top = Math.max(8, sy - 96) + 'px';
}
function endCoach() { coach = null; const el = document.getElementById('coach'); if (el) el.classList.add('hidden'); }
function drawCoach(g, now) { if (coach) drawFinger(g, coach.x, coach.y, 1 / view.s, (now - coach.t0) / 1000); }

/* 평면 교차 예고: 지금 분기기 방향 그대로(길을 고쳐 젓지 않고) 앞으로 돌려 교차 사고가 나나 — 플레이어가 일부러 고른 길도 그대로 봄 */
function xingAhead(s0, horizon) {
  const s2 = s0.clone();
  for (let i = 0; i < horizon; i++) {
    s2.step();
    const c = s2.crashes.find((x) => x[1] >= 900000);
    if (c) return { tick: c[0], node: c[1], ids: c[2], inTicks: c[0] - s0.tick };
    if (s2.over) return null;
  }
  return null;
}
/* 평면 교차(대표 12-10 '평면으로 바꿔'): 같은 높이 X 자 · 한 번에 한 대. 교차 위에 열차가 있으면 판이 노랗게(지금 막힘)
   두 선로 열차가 같이 오면(예고) 빨간 테 — 사고 자리 = 이 판. 판정은 engine onXing(±XWIN) 과 같은 셈 */
function drawXings(g, now) {
  if (!board.xings.length || !sim) return;
  const u = 1;
  for (const X of board.xings) {
    const [x, y] = P(X.id);
    let busy = false;
    for (let i = 0; i < 2; i++) { const tid = sim.edgeOwner.get(X.keys[i]); const t = tid !== undefined && tid >= 0 && sim.trains.find((v) => v.id === tid); if (t && sim.onXing(t, X.keys[i], X.f[i])) busy = true; }
    const w = (xwarn && xwarn.node === X.id) ? xwarn : (warn && warn.node === X.id ? warn : null);
    const pulse = 0.5 + 0.5 * Math.sin(now / 90);
    drawDiamond(g, x, y, X, u, busy, w ? (w.inTicks <= 4 ? 0.7 + 0.3 * pulse : 0.45) : 0);
  }
}
function drawDiamond(g, x, y, X, u, busy, danger) {
  const dirs = X.keys.map((k) => { const [a, b] = k.split('>').map(Number); const pa = P0(a), pb = P0(b); const l = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]); return [(pb[0] - pa[0]) / l, (pb[1] - pa[1]) / l]; });
  const R = 34 * u;
  g.save();
  /* 바닥 철판(마름모): 두 선로 방향을 따라 */
  g.beginPath();
  const [d0, d1] = dirs;
  g.moveTo(x + d0[0] * R, y + d0[1] * R); g.lineTo(x + d1[0] * R, y + d1[1] * R); g.lineTo(x - d0[0] * R, y - d0[1] * R); g.lineTo(x - d1[0] * R, y - d1[1] * R); g.closePath();
  g.fillStyle = busy ? 'rgba(242,190,40,0.85)' : 'rgba(150,158,170,0.55)'; g.fill();
  g.lineWidth = 2 * u; g.strokeStyle = busy ? '#fff3c4' : 'rgba(230,234,240,0.7)'; g.stroke();
  /* 두 선로가 끊김 없이 지나감(같은 높이) */
  for (const d of dirs) { g.strokeStyle = '#e8ebef'; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(x - d[0] * R * 1.15, y - d[1] * R * 1.15); g.lineTo(x + d[0] * R * 1.15, y + d[1] * R * 1.15); g.stroke(); }
  if (danger) { g.strokeStyle = `rgba(255,59,59,${danger})`; g.lineWidth = 5 * u; g.beginPath(); g.arc(x, y, R + 10 * u, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}

/* 신호기(자리표시 그림은 art/placeholders.js) */
function drawSigs(g, now, posOf) {
  if (!SIGMODE || !sim) return;
  const u = 1 / view.s;
  const SB = SIGBOARD ? sigBoard() : null;
  for (const [S, q] of SIGINFO) {
    const sb = SB && SB.get(S);
    const red = sim.holds.has(S);
    const t = red ? heldTrainAt(S) : null;
    const lt = lastSig.get(S);
    if (q.baked) {
      /* 구운 신호기(시안 ?sig=A|B|C|D · 기본 D) + 정지 위치 표지 · 오래 서면 등 둘레에 기다린 시간 고리 · 톡한 순간 번쩍 */
      /* 잘 보이게(대표 12-10): 둘레 어둡게 → 구운 그림 → 큰 머리 · 빨간 빛 · 바닥 정지 막대 */
      if (red) { if (!sigRedAt.has(S)) sigRedAt.set(S, now); } else sigRedAt.delete(S);
      drawSignalShade(g, S, SIGV, q.foot, !!view.rot, u);
      if (red) drawStopBar(g, stopAt(S), u);
      drawSignalPiece(g, S, SIGV, red, q.foot, !!view.rot);
      drawSignalBoost(g, S, SIGV, red, q.foot, !!view.rot, { u, redFor: red ? now - sigRedAt.get(S) : 1e9, hot: red || (lt && now - lt < 900) ? 1 : hotOf(S), st: sb ? sb.st : undefined, open: !!(sb && sb.open), now });
      const oa = sigOpenAt.get(S);
      if (oa !== undefined && now - oa < 420) { const k = (now - oa) / 420; g.strokeStyle = `rgba(120,255,214,${1 - k})`; g.lineWidth = (5 - 3 * k) * u; g.beginPath(); g.arc(q.hx, q.hy, (14 + 26 * k) * u, 0, 7); g.stroke(); }   /* 막 비었음 = 놓을 때 */
      const wt = t && t.kind !== 'X' ? Math.min(1, t.held / SIG_LATE) : 0;
      if (wt > 0) { g.strokeStyle = wt >= 1 ? '#ff5a48' : 'rgba(255,214,90,0.95)'; g.lineWidth = 4 * u; g.beginPath(); g.arc(q.hx, q.hy, 20 * u, -Math.PI / 2, -Math.PI / 2 + wt * Math.PI * 2); g.stroke(); }
      const fl = lt ? Math.max(0, 1 - (now - lt) / 220) : 0;
      if (fl > 0) { g.strokeStyle = `rgba(255,255,255,${fl})`; g.lineWidth = 3 * u; g.beginPath(); g.arc(q.hx, q.hy, (16 + 10 * (1 - fl)) * u, 0, 7); g.stroke(); }
    } else drawSignal(g, q.hx, q.hy, q.bx, q.by, q.sx, q.sy, q.ang, u, { red, wait: t && t.kind !== 'X' ? t.held / SIG_LATE : 0, flash: lt ? Math.max(0, 1 - (now - lt) / 220) : 0 });
    /* 빨강으로 다가오는(또는 서 있는) 보통 열차 머리 위 '여기서 섬' */
    if (red && posOf) for (const tr of sim.trains) {
      if (tr.kind === 'X' || tr.state === 'gone') continue;
      const coming = (tr.state === 'moving' && tr.to === S) || (tr.state === 'node' && tr.node === S);
      const xy = coming && posOf.get(tr.id);
      if (xy) drawStopTag(g, xy[0], xy[1] - 30 * u, u);
    }
  }
}

/* 건널목 판: 열차가 건널목 간선에 올라탈 때까지 남은 틱(선로 위 + 입구에 줄 선 것) — tools/sim crossing_etas 와 같은 셈 */
function crossingEtas() {
  const rd = ctl && ctl.road;
  if (!rd) return [];
  const out = [];
  for (const t of sim.trains) {
    if (t.state === 'gone') continue;
    if (t.state === 'moving' && rd.keySet.has(t.edge)) { out.push(0); continue; }
    const steps = plan(sim, t);
    if (!steps) continue;
    for (const [n, eta, nxt] of steps) if (rd.keySet.has(n + '>' + nxt)) { out.push(Math.max(0, eta - sim.tick)); break; }
  }
  for (const [gid, q] of sim.queue) q.slice(0, 2).forEach((sp, k) => {
    for (const [n, off] of routeOffsets(board, board.gates.get(gid), sp.color, sp.kind || 'F')) if (rd.stopKey.has(n)) { out.push(1 + 2 * k + off); break; }
  });
  return out;
}

/* 건널목 판 그림: 다가오는 차 · 줄 선 차 · 건너는 차(판 크기에서 보이게 2배) · 차단기(내려오는 움직임 · 경보등) · 접근 알림 */
let barAnim = { down: false, t: 0 };
const gapLog = [];
function drawXing(g, now, alpha) {
  if (!XING || !ctl || !ctl.road || !sim || !BARS.length) return;
  const rd = ctl.road, u = 1 / view.s;
  const xl = Math.min(...BARS.map((b) => b[0])), xr = Math.max(...BARS.map((b) => b[0]));
  const ry = ARTB.ROAD_Y + 11, CAR = 2, GAP = 80;
  const stop0 = xl - 30 - 46;                       /* 첫 차가 서는 자리(왼쪽 차단기 앞) */
  /* 다가오는 차: 오기 2.4초 전부터 왼쪽 끝에서 줄 끝까지 */
  for (let i = rd.ai; i < rd.arrivals.length && rd.arrivals[i] - sim.tick <= 20; i++) {
    const left = rd.arrivals[i] - sim.tick - alpha, qx = stop0 - (rd.queue.length + (i - rd.ai)) * GAP;
    drawTruck(g, qx - Math.max(0, left) * 22, ry, CAR);
  }
  rd.queue.forEach((a, i) => drawTruck(g, stop0 - i * GAP, ry, CAR));
  for (const x of rd.on) {
    const q = Math.max(0, Math.min(1, 1 - (x - sim.tick - alpha) / rd.cross));
    drawTruck(g, stop0 + (xr - stop0 + 120) * q, ry, CAR);
  }
  if (barAnim.down !== rd.down) barAnim = { down: rd.down, t: now };
  const e0 = Math.min(1, (now - barAnim.t) / 320), k = rd.down ? e0 : 1 - e0;
  const blink = Math.floor(now / 330) % 2 === 0;
  if (!BK.ready) for (const [x] of BARS) drawGateArms(g, x, ARTB.ROAD_Y, k, blink);   /* 구운 판이면 차단기는 구운 조각(board_art drawCrossing) */
  const etas = crossingEtas();
  drawXingInfo(g, Math.max(BX0 + 60 * u, stop0 - 40), ARTB.ROAD_Y, u, { eta: etas.length ? Math.min(...etas) : null, queue: rd.queue.length });
}

/* ---------- 여정: 노선도 · 다음 역 이동(2.7초 · 건너뛰기) ---------- */
function goStation(key) { location.search = `?board=${key}&mode=wave` + (qs.get('dev') === '1' ? '&dev=1' : ''); }
/* 1장 완주(12-12): 끝판(신주쿠) 별 3 을 처음 받으면 결과 화면 위에 한 번 — 지나온 역이 차례로 불 켜짐 · 2장 예고 · ?chapter=1 미리 보기 */
function chapterEnd(force) {
  if (!force && (BOARD_KEY !== CHAPTER1.last || store.chapterSeen(CHAPTER1.no))) return;
  if (!force) store.markChapter(CHAPTER1.no);
  showChapter($('chapter'), {
    onLight: (i, n) => { if (ART && !SV1) asfx.star(Math.min(2, Math.floor(i * 3 / n))); else snd('lever', { volume: 0.22, rate: 1.2 + i * 0.08 }); buzz(6); },
    onMap: () => openMap(),
  });
}
function openMap() { S4.ui('map'); renderJourney($('journey'), BOARD_KEY, (k) => (k === BOARD_KEY ? ($('journey').classList.add('hidden'), ['intro', 'artres', 'cardov', 'start', 'result'].forEach((o) => $(o) && show(o, false)), newRun()) : goStation(k)), () => { $('journey').classList.add('hidden'); chapterEnd(true); }); }
function travelTo(S) {
  const el = $('travel'), cv2 = el.querySelector('canvas');
  show('artres', false); show('cardov', false);
  el.querySelector('.tlabel').textContent = `${STATION.name} → ${S.name}`;
  el.querySelector('.tsign').innerHTML = jSign(S, true);
  el.classList.remove('hidden', 'arrive');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv2.width = innerWidth * dpr; cv2.height = innerHeight * dpr;
  const g2 = cv2.getContext('2d');
  const t0 = performance.now(); let done = false;
  const end = () => { if (done) return; done = true; goStation(S.key); };
  el.querySelector('.tskip').onclick = end;
  setTimeout(() => { el.classList.add('arrive'); S4.ui('travel-arrive'); }, 1100);
  snd('whoosh', { volume: 0.3, rate: 0.7 }); S4.screen('whoosh');
  const step = (now) => {
    if (done) return;
    const t = (now - t0) / 1000;
    /* 다가오며 느려짐(역에 서는 느낌) */
    const tt = t < 1.4 ? t : 1.4 + (1 - Math.exp(-(t - 1.4) * 1.6)) / 1.6;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0); drawTravel(g2, innerWidth, innerHeight, tt);
    if (t > 2.7) return end();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- 판 끝 → 결과(승강장마다 줄 서 차는 열차 · 별 3) → 도감 카드 ---------- */
let lastResult = null;
function endArtRun() {
  const ok = sim.deliveries.filter((d) => d.ok).length, mis = sim.deliveries.length - ok;
  const perfect = ctl.results.filter((r) => !r.failed && r.mis === 0).length;
  const total = waveScore(sim, ctl);
  const lost = ctl.fails >= MAXF;
  const stars = lost ? 0 : 1 + (perfect >= 6 ? 1 : 0) + (perfect === ctl.waves.length && !(XING && ctl.xStops > 0) && !ctl.sigLate && !ctl.connMiss && !ctl.jamLate ? 1 : 0);   /* 접속 놓침 0(미타카) · 막힘 지연 0(신주쿠) */
  Object.assign(runLog, { score: total, delivered: ok, mis, one: sim.oneTick.length, two: sim.twoTick.length, secs: +(sim.tick * 0.12).toFixed(1), perfect, fails: ctl.fails, waves: ctl.results.length, stars });
  saveLog(runLog);
  stopHum(); stopAll2();
  const byDock = new Map(ARTB.platforms.map((p) => [p.col, []]));
  for (const d of sim.deliveries) {
    const t = sim.trains.find((x) => x.id === d.id);
    if (byDock.has(d.dock)) byDock.get(d.dock).push({ kind: t ? t.kind : 'F', color: d.color, ok: d.ok });
  }
  store.record(BOARD_KEY, stars, total);
  lastResult = { ok, mis, perfect, total, lost, stars, byDock, one: sim.oneTick.length, n: ctl.waves.length, xb: ctl.xJust, xs: ctl.xStops, xw: ctl.xWaits, late: ctl.sigLate };
  setTimeout(showArtResult, 900);
  if (stars === 3) setTimeout(() => chapterEnd(), 900 + 500 + 3 * 380 + 1600);   /* 별 셋이 다 켜지고 가락이 나온 뒤 */
}

function showArtResult() {
  const r = lastResult;
  $('arTitle').textContent = r.lost ? `충돌 ${MAXF}번 — 끝` : r.stars === 3 ? '모든 웨이브 무사고!' : `${(stopOf(BOARD_KEY) || { name: '역' }).name} 운행 완료`;
  { const so = stopOf(BOARD_KEY), el = document.querySelector('#artres .res-sta'); if (so && el) el.textContent = `I${so.no} ${so.name}`; }   /* 결과 머리 역 이름(전엔 노베야마 고정이었음) */
  $('arScore').textContent = r.total.toLocaleString('ko-KR');
  $('arLine').textContent = `무사고 웨이브 ${r.perfect}/${r.n} · 도착 ${r.ok}대 · 잘못 도착 ${r.mis} · 아슬아슬 ${r.one}` + (XING ? ` · 딱 맞춤 ${r.xb} · 비상 정지 ${r.xs} · 기다린 자동차 ${r.xw}` : '') + (SIGMODE ? ` · 지연 ${r.late}` : '');
  $('arLine').textContent = $('arLine').textContent.replace(/ (\d)/g, '\u00a0$1');   /* '지연 / 0' 처럼 낱말과 숫자가 갈라지지 않게 */
  const why = [['끝까지 운행', r.stars >= 1], ['무사고 웨이브 6개 이상', r.stars >= 2], [(XING ? '모든 웨이브 무사고 · 비상 정지 0' : '모든 웨이브 무사고') + (SIGMODE ? ' · 지연 0' : '') + (board.island.size ? ' · 접속 놓침 0' : '') + (board.real && board.real.waves.rush ? ' · 막힘 0' : ''), r.stars >= 3]];
  $('arStars').innerHTML = why.map(([w], i) => `<span class="st" data-i="${i}"><i>★</i><small>${w.replace(/ (\d)/g, '\u00a0$1')}</small></span>`).join('');
  $('btnCard').classList.toggle('hidden', r.stars < 1);
  const nx = nextOf(BOARD_KEY);
  for (const id of ['btnNextSta', 'btnCardNext']) $(id).classList.toggle('hidden', !(r.stars >= 1 && nx && nx.ready !== false));
  /* 강조 단추는 하나(퀄리티 12-11 B-4): 별 셋이면 '다음 역으로' · 아니면 '다시 하기' — 나머지는 테두리 단추 · 강조 단추를 맨 위로 */
  { const goNext = r.stars === 3 && !$('btnNextSta').classList.contains('hidden'), prim = goNext ? $('btnNextSta') : $('btnAgain2');
    for (const b of [$('btnCard'), $('btnNextSta'), $('btnAgain2')]) { b.classList.toggle('big', b === prim); b.classList.toggle('ghost', b !== prim); }
    const first = prim.parentNode.querySelector('button'); if (first !== prim) prim.parentNode.insertBefore(prim, first); }
  show('artres', true);
  why.forEach(([, got], i) => setTimeout(() => { const el = $('arStars').children[i]; if (got) { el.classList.add('on'); asfx.star(i); } else el.classList.add('off'); }, 500 + i * 380));
  drawLines(r);
  setTimeout(() => playMelody(r.stars), 500 + 3 * 380 + 200);
}

/* 승강장마다 그날 닿은 열차가 줄 서서 차오름 */
function drawLines(r) {
  const c = $('arLines');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = c.clientWidth || 320;
  const rows = ARTB.platforms.map((p) => ({ p, list: r.byDock.get(p.col) || [] }));
  const maxN = Math.max(1, ...rows.map((x) => x.list.length));
  /* 한 줄에 너무 많으면 두 줄로 접어 열차를 크게(한 줄 최소 8대) */
  const perRow = Math.max(8, Math.ceil(maxN / 2));
  const slot = Math.min(40, (W - 50) / perRow);
  const sc = slot / 86, lineH = 30;
  const subs = rows.map((x) => Math.max(1, Math.ceil(x.list.length / perRow)));
  const tops = []; let acc0 = 4;
  for (const n of subs) { tops.push(acc0); acc0 += n * lineH + 18; }
  const H = acc0;
  c.style.height = H + 'px';
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const g = c.getContext('2d');
  const t0 = performance.now();
  let lastCount = 0;
  const step = (now) => {
    const e = now - t0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    let shown = 0;
    rows.forEach(({ p, list }, ri) => {
      const y0 = tops[ri], hh = subs[ri] * lineH;
      g.fillStyle = COL[p.col]; g.fillRect(40, y0 + hh + 4, W - 44, 3);
      g.fillStyle = '#1f2f55'; g.beginPath(); g.roundRect(4, y0 + hh / 2 - 15, 30, 30, 6); g.fill();
      const tl = trkShort(p.label), num = /^\d+$/.test(tl);   /* 글 번선(후지)은 30px 칸에 맞게 작게 */
      g.fillStyle = '#fff'; g.font = `800 ${num ? 16 : 11}px -apple-system, "Apple SD Gothic Neo", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(tl, num ? 16 : 18, y0 + hh / 2 + (num ? 1 : 3));
      g.fillStyle = COL[p.col]; g.font = '700 10px sans-serif'; g.fillText(SYMC[p.col], 28, y0 + hh / 2 - 8);
      list.forEach((tr, i) => {
        const at = (ri * 0.5 + i) * 70;
        if (e < at) return;
        shown++;
        const k = Math.min(1, (e - at) / 240);
        const col = i % perRow, sub = Math.floor(i / perRow);
        const y = y0 + sub * lineH + lineH / 2 + 2;
        const x = 44 + slot * (col + 0.5) + Math.pow(1 - k, 3) * (W - 40);
        g.save(); g.scale(sc, sc);
        drawTop(g, tr.kind, tr.color, x / sc, y / sc, 0, { gray: !tr.ok });
        g.restore();
      });
    });
    if (shown > lastCount) { snd('lever', { volume: 0.18, rate: 1.6 }); S4.screen('tick'); lastCount = shown; }
    if (e < 70 * (maxN + 2) + 400 && !$('artres').classList.contains('hidden')) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function showCard() {
  const r = lastResult;
  /* 가장 많이 보낸 색으로 카드 그림 */
  const cnt = {};
  for (const list of r.byDock.values()) for (const t of list) if (t.ok && t.kind === 'F') cnt[t.color] = (cnt[t.color] || 0) + 1;
  const col = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0] || 'R';
  $('cardImg').src = `assets/trains/railcar_side_${col}.png`;
  $('cardov').querySelector('.dcard').style.setProperty('--dc', COL[col]);
  show('artres', false);
  show('cardov', true);
  asfx.card();
}

/* 비교 캡처용: 같은 씨앗으로 n 틱까지 '길만 맞추는' 손으로 바로 돌리고 멈춤(회색판 · 완성품 판이 같은 장면) */
function seekTo(n, holdNext) {
  if (!sim || phase === 'title') newRun();
  while (sim.tick < n && !(ctl && ctl.done)) { autoRoute(sim); doTick(); }
  if (holdNext) {
    /* 분기기 앞에 선 열차를 잡은 모습(예상 차 도형까지) */
    const t = sim.trains.find((x) => x.state === 'moving' && board.isSwitch(x.to));
    if (t) { sim.hold(t.to); holdPtr = { S: t.to, first: true, engaged: true }; }
  }
  phase = 'frozen';
  updatePrediction();
  warn = crashAhead(sim, 30);
  return sim.tick;
}

/* ---------------- 봇 · 시험 손잡이 ---------------- */
window.__rs = {
  runs: [],
  get phase() { return phase; },
  get sim() { return sim; },
  get pred() { return pred; },
  get warn() { return warn; },
  get xwarn() { return xwarn; },
  get BK() { return BK; },
  get set() { return BK.set; },
  get baked() { return { ready: BK.ready, side: BK.sideReady, pax: BK.paxReady, ms: BK.ms, sideMs: BK.sideMs, paxMs: BK.paxMs, sig: SIGV }; },
  get paxLog() { return WIN ? WIN.paxLog : []; },
  get paxNow() { return WIN ? WIN.paxNow : []; },
  get cond() { return { keys: COND.keys, sigMax: COND.sigMax, swMax: COND.swMax, maxFails: MAXF, speed: COND.speed, use: { ...condUse }, ctlMax: ctl ? ctl.maxFails : null }; },
  get emu() { return { ready: EMU.ready, n: Object.keys(EMU.img).length, on: !!STA.electric }; },
  get gapLog() { return gapLog; },
  get paxPer() { return WIN ? WIN.paxPer : []; },
  get sideSeams() { return WIN ? WIN.seams() : null; },
  get nature() { const n = nature(); return n ? n.stats() : null; },
  /* 앉은 새마다 판정 자리까지 화면 거리(px): 분기기 · 신호기 등 · 기둥 밑 · 선로(게임 곡선) */
  birdCheck(reseat = 0) {
    const n = nature(); if (!n || !n.birdSpots || !GEOM) return null;
    const all = [];
    for (let i = 0; i <= reseat; i++) { if (i && BK.birds) n.setBirds({ kinds: BK.birds.kinds, side: BK.birds.side, crow: 0.25 }); all.push(...n.birdSpots()); }   /* reseat 번 다시 앉혀 모아 봄 */
    const scr = (x, y) => toScreen(x, y), d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const judge = [...PRESS.map((S) => scr(...P(S))), ...[...SIGINFO.values()].flatMap((o) => [scr(o.hx, o.hy), ...(o.foot ? [scr(o.foot[0], o.foot[1])] : [])])];
    const track = [...GEOM.curves.values()].flatMap((c) => c.pts.map((q) => scr(q[0], q[1])));
    return all.map((b) => { const p = scr(b.x, b.y); return { kind: b.kind, x: Math.round(p[0]), y: Math.round(p[1]), judge: Math.round(Math.min(...judge.map((q) => d2(p, q)))), track: Math.round(Math.min(...track.map((q) => d2(p, q)))) }; });
  },
  /* 구운 판 좌표 검사: 게임 곡선(열차가 달리는 선)의 점이 판 그림의 선로(자갈 · 레일) 위에 떨어지나 · 분기기 조각 상자가 분기기를 품나 · 신호기 발이 판 안인가 */
  /* 첫 화면 그림 카드 자료 뽑기(tools/howto/make_howto.mjs) — 곡선 점 · 마디 자리 · 판 그림 사각형(가상 좌표) */
  howtoDump() {
    const r2 = (v) => Math.round(v * 10) / 10;
    if (!ART) {
      /* 회색 판(굽기 전 · 12-11 다카오): 판 그림 대신 가상 좌표 그대로(k = 1) · 곡선 = 마디 사이 곧은 선 — 카드는 회색 판처럼 그림(art/howto.js) */
      return {
        gray: true, rect: [BX0, BY0, BX1 - BX0, BY1 - BY0], size: [BX1 - BX0, BY1 - BY0], pass: board.through ? board.through.pass : null,
        curves: Object.fromEntries([...board.edges.keys()].map((k) => [k, k.split('>').map((n) => P(+n).map(r2))])),
        nodes: Object.fromEntries([...board.kind].map(([n, k]) => [n, [k, ...P(n).map(r2)]])),
        out: Object.fromEntries([...board.out].map(([k, v]) => [k, v])),
        docks: Object.fromEntries([...board.docks]), swDefault: board.real ? board.real.switchDefault : {},
        sigs: Object.fromEntries([...SIGXY].map(([S, q]) => [S, q.map(r2)])),
        exitColors: Object.fromEntries([...board.exitColor]),
      };
    }
    if (!GEOM || !BK.sets || !BK.sets.port) return null;
    return {
      rect: BK.sets.port.board.rect, size: BK.sets.port.board.json.size,
      curves: Object.fromEntries([...GEOM.curves].map(([k, c]) => [k, c.pts.map((q) => [r2(q[0]), r2(q[1])])])),
      nodes: Object.fromEntries([...board.kind].map(([n, k]) => [n, [k, ...P(n).map(r2)]])),
      out: Object.fromEntries([...board.out].map(([k, v]) => [k, v])),
      docks: Object.fromEntries([...board.docks]), swDefault: board.real ? board.real.switchDefault : {},
      sigs: Object.fromEntries([...SIGXY].map(([S, q]) => [S, q.map(r2)])),   /* 신호기 누름 자리(가상) — 출발 신호기처럼 구운 그림 자리가 없는 신호기 카드용 */
    };
  },
  /* 되돌아 나가기: 나가는 길(쌍둥이) 곡선이 들어오는 곡선과 얼마나 벌어지나(m · 구운 판엔 들어오는 곡선 하나뿐 → 0 이어야 그림 = 판정) */
  twinGap() {
    if (!GEOM || !board.twinSet) return { n: 0, max: 0 };
    let n = 0, max = 0;
    for (const [k, c] of GEOM.curves) {
      const [a, b] = k.split('>').map(Number);
      if (!board.twinSet.has(a) && !board.twinSet.has(b)) continue;
      const o = GEOM.curves.get(board._twOr(b) + '>' + board._twOr(a)); if (!o || o === c) continue; n++;
      for (const p of c.pts) max = Math.max(max, Math.min(...o.pts.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))) / 5.5);
    }
    return { n, max: +max.toFixed(3) };
  },
  bakedCheck() {
    if (!BK.ready || !GEOM) return null;
    const im = BK.board.img, c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, c.width, c.height).data;
    const [bx, by, bw, bh] = BK.board.rect;
    const grass = (x, y) => { const px = Math.round((x - bx) / bw * c.width), py = Math.round((y - by) / bh * c.height); if (px < 0 || py < 0 || px >= c.width || py >= c.height) return null; const i = (py * c.width + px) * 4; const r = D[i], gg = D[i + 1], b = D[i + 2]; return gg > r + 8 && gg > b + 20; };
    let n = 0, off = 0; const bad = [];
    for (const [key, cv2] of GEOM.curves) for (const q of cv2.pts) { const v = grass(q[0], q[1]); if (v === null) continue; n++; if (v) { off++; if (bad.length < 8) bad.push([key, Math.round(q[0]), Math.round(q[1])]); } }
    const sw = [...BK.sw].map(([S, o]) => { const [x, y] = P(S); const [rx, ry, rw, rh] = o.rect; return { S, inside: x >= rx - 2 && x <= rx + rw + 2 && y >= ry - 2 && y <= ry + rh + 2, dx: Math.round(x - (rx + rw / 2)), dy: Math.round(y - (ry + rh / 2)) }; });
    const sig = [...BK.sig.places].map(([S, p]) => ({ S, foot: p.foot.map(Math.round), onBoard: p.foot[0] > bx && p.foot[0] < bx + bw && p.foot[1] > by && p.foot[1] < by + bh }));
    const sigUse = [...SIGINFO].map(([S, o]) => ({ S, baked: !!o.baked, roadHit: !!o.roadHit, fallback: !!o.fallback, head: [Math.round(o.hx), Math.round(o.hy)], foot: o.foot ? o.foot.map(Math.round) : null }));
    const c4 = [[0, 0], [view.w, 0], [0, view.h], [view.w, view.h]].map(([a, b]) => toVirt(a, b));
    const vis = { x0: Math.round(Math.min(...c4.map((q) => q[0]))), x1: Math.round(Math.max(...c4.map((q) => q[0]))), y0: Math.round(Math.min(...c4.map((q) => q[1]))), y1: Math.round(Math.max(...c4.map((q) => q[1]))), s: +view.s.toFixed(3), layout: view.layout, rot: view.rot };
    return { vis, curvePts: n, onGrass: off, bad, sw, sig, sigUse, trainLen: BK.train.len, trainWid: BK.train.wid, xing: BK.xing.map((o) => o.rect.map(Math.round)), roadY: ARTB.ROAD_Y };
  },
  get ctl() { return ctl; },
  get sweepOn() { return sweep && performance.now() - sweep < 400; },
  get replayOn() { return !!replay; },
  perf() { const a = frameWork.slice().sort((x, y) => x - y); return { n: a.length, avg: +(a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(2), p95: +(a[Math.floor(a.length * 0.95)] || 0).toFixed(2), max: +(a[a.length - 1] || 0).toFixed(2) }; },
  get slow() { return slowOn; },
  get tickMs() { return tickMs; },
  board: BOARD_KEY || 'core',
  art: ART,
  dirOn: false,
  get dirLog() { return dirLog; },
  seek: (n, hold) => seekTo(n, hold),
  auto: () => { if (sim && phase === 'play') autoRoute(sim); },
  lates: [],
  travel: () => travelTo(nextOf(BOARD_KEY)),
  traceOn: () => { rsTrace = []; },
  get trace() { return rsTrace; },
  sfxV: SV1 ? 1 : 2,
  get view() { return { ...view }; },
  get winBusy() { return WIN ? WIN.busy : false; },
  get fxCount() { return fxl ? fxl.count : 0; },
  bridges: BRIDGES.length,
  switchScreen() { return PRESS.map((S) => { const [x, y] = P(S); const [a, b] = toScreen(x, y); return { S, x: a, y: b }; }); },
  snapPx() { return snapV() * view.s; },
  toScreen(x, y) { return toScreen(x, y); },   /* 가상 → 화면 px(검사용) */
  /* 열차 화면 크기(px · 12-12 layout_check '열차 ≥ 16px'): 전동차 편성(72 × 28u) · 아니면 구운 1량 · 회색 판은 그림 크기 */
  trainPx() { const e = STA.electric && EMU.ready; const L = e ? 72 : (BK.ready && BK.train && BK.train.len) || 46, W = e ? 28 : (BK.ready && BK.train && BK.train.wid) || 20; return { len: +(L * view.s).toFixed(1), wid: +(W * view.s).toFixed(1), emu: !!e }; },
  /* 승강장 표(번선 표지 · 목적지 판)와 누름 고리(화면 px) — 고리가 표를 덮는지 검사 */
  marksScreen() { return platMarks().map(([x, y, r]) => { const [a, b] = toScreen(x, y); return { x: a, y: b, r: r * view.s }; }); },
  ringsScreen() { const sw = PRESS.map((S) => { const [a, b] = toScreen(...P(S)); return { k: '분기 ' + S, x: a, y: b, r: Math.max(RING_U * view.s, 22) }; }); const sg = [...SIGXY].map(([S, [x, y]]) => { const [a, b] = toScreen(x, y); return { k: '신호 ' + S, x: a, y: b, r: 22 }; }); return sw.concat(sg); },
  /* 그린 선로 곡선(편성 꺾임 검사 fold_check · 12-12): 그림 판 = 굽기와 같은 곡선 · 회색 판 = 마디 사이 곧은 줄 · flip = 되돌아 나가는 짝 곡선 */
  curves() {
    const list = GEOM ? [...GEOM.curves.entries()].map(([key, c]) => ({ key, a: c.a, b: c.b, pts: c.pts.map((q) => [+q[0].toFixed(1), +q[1].toFixed(1)]) }))
      : [...board.edges.keys()].map((key) => { const [a, b] = key.split('>').map(Number); return { key, a, b, pts: [P(a), P(b)] }; });
    if (GEOM) for (const o of list) { const c = GEOM.curves.get(o.key); for (const [k2, d] of GEOM.curves) if (k2 !== o.key && flipOf(c, d)) o.flip = k2; }
    return { art: !!ART, pitch: 36, curves: list };   /* 2량 편성 앞차 ~ 뒷차 가운데 거리(emu formation 72 · 두 칸) */
  },   /* 누름 잡는 반지름(화면 px · 오조작 검사) */
  signalScreen() { return [...SIGXY].map(([S, [x, y]]) => { const [a, b] = toScreen(x, y); return { S, x: a, y: b, red: !!(sim && sim.holds.has(S)) }; }); },
  get sigMode() { return SIGMODE; },
  /* 굽기 준비 측정: 누름 자리(분기기) · 신호기 누름 자리(등) · 기둥 밑 · 판 범위 · 지금 화면에 보이는 가상 영역(가상 좌표) */
  keepDump() {
    const A = view && view.area, c4 = A ? [[A.x, A.y], [A.x + A.w, A.y], [A.x, A.y + A.h], [A.x + A.w, A.y + A.h]].map(([a, b]) => toVirt(a, b)) : [];   /* 판 칸(HUD · 역 띠 · 단추 줄 뺀 곳) */
    const r = (v) => Math.round(v * 10) / 10;
    return { press: PRESS.map((S) => ({ S, v: P(S).map(r) })), sig: [...SIGINFO].map(([S, o]) => ({ S, head: [r(o.hx), r(o.hy)], foot: o.foot ? o.foot.map(r) : (o.bx !== undefined ? [r(o.bx), r(o.by)] : null), stop: o.sx !== undefined ? [r(o.sx), r(o.sy)] : null })),
      bars: BARS.map((q) => q.map(r)), bounds: [BX0, BX1, BY0, BY1].map(r), vis: c4.length ? { x0: r(Math.min(...c4.map((q) => q[0]))), x1: r(Math.max(...c4.map((q) => q[0]))), y0: r(Math.min(...c4.map((q) => q[1]))), y1: r(Math.max(...c4.map((q) => q[1]))) } : null,
      view: view ? { w: view.w, h: view.h, s: +view.s.toFixed(3), rot: view.rot, layout: view.layout } : null, art: ART, rowY: ROWY, colW: COLW, roadY: ARTB ? ARTB.ROAD_Y : null };
  },
  barScreen() { return BARS.map(([x, y]) => { const [a, b] = toScreen(x, y); return { x: a, y: b, down: !!(ctl && ctl.road && ctl.road.down) }; }); },
  tapBar() { toggleBar(); },
  sigBoard() { return SIGBOARD && sim ? Object.fromEntries(sigBoard()) : null; },
  tapSignal(S) { if (sim && SIGXY.has(S)) toggleSig(S); },
  start: () => newRun(),
  log: () => JSON.parse(localStorage.getItem(LOG_KEY) || '[]'),
  /* 엔진 상태가 말이 되는지(무작위 봇이 틱마다 부름) */
  check() {
    if (!sim) return [];
    const bad = [];
    const own = new Map();
    for (const t of sim.trains) {
      if (t.state === 'gone') continue;
      for (const n of t.occ) { if (own.has(n)) bad.push(`마디 ${n} 두 열차`); own.set(n, t.id); }
      if (t.state === 'moving' && (t.left < 0 || t.left > t.total)) bad.push(`열차 ${t.id} 남은 틱 ${t.left}`);
      if (!COLORS.includes(t.color) && !(t.color === 'K' && board.stable.size) && !(board.through && t.color === board.through.pass) && !(t.color === 'T' && board.dockOf.T != null) && !(t.color === 'K' && board.dockOf.K != null)) bad.push(`열차 ${t.id} 색`);   /* W = 통과 열차(통과선이 있는 판) */   /* K = 회송(유치선이 있는 판) */   /* T = 화물(측선이 있는 판 · 하이지마) */
    }
    for (const [n, id] of sim.nodeOwner) if (own.get(n) !== id) bad.push(`점유표 ${n}`);
    /* 되돌아 나가기 판: 한 자리(원래 · 쌍둥이)에 두 열차가 서 있으면 안 됨(마주 보면 사고로 치움) */
    for (const [n, id] of sim.nodeOwner) { const m = board.twin.get(n); if (m !== undefined && sim.nodeOwner.has(m) && sim.nodeOwner.get(m) !== id) bad.push(`한 자리 두 열차 ${n}`); }
    if (!SIGMODE && sim.holds.size > 1) bad.push('잡기 둘 이상');
    if (holdPtr && !sim.holds.has(holdPtr.S) && phase === 'play') bad.push('잡은 손 ↔ 엔진 어긋남');
    if (!Number.isFinite(acc) || !Number.isFinite(tickMs)) bad.push('시계 값');
    return bad;
  },
};

/* 신호기 방식 안내 문구(?stop=hold 면 예전 꾹 문구 그대로) */
if (SIGMODE) {
  $('hint').textContent = XING ? '톡: 분기기 · 신호기(빨강/파랑) · 차단기' : SIGBOARD ? '톡: 분기기 · 신호기 — 노랑 = 앞이 막힘' : '톡: 분기기 = 길 · 신호기 = 정지/진행';
  for (const el of document.querySelectorAll('.howto')) el.innerHTML = '<span><b>분기기 톡</b> 길 바꾸기</span><span><b>신호기 톡</b> 빨강 = 정지 · 파랑 = 진행</span>';
  const tcs = document.querySelectorAll('.tc small');
  if (tcs[0]) tcs[0].textContent = '빨강 신호 앞에서 섭니다';
  if (tcs[1]) tcs[1].textContent = '빨강 신호도 지나갑니다 · 조금 빠름 (웨이브 4부터)';
  for (const li of document.querySelectorAll('li')) {
    if (li.innerHTML.startsWith('<b>꾹</b>')) li.innerHTML = '<b>신호기</b> — 분기기 옆 신호기를 톡 하면 빨강, 그 앞에 열차가 섭니다(정지). 다시 톡 = 파랑, 출발(진행). 빨강에 7초 넘게 세워 두면 지연 −50.';
    else if (li.innerHTML.startsWith('꾹 잡고 있으면')) li.innerHTML = li.innerHTML.replace('꾹 잡고 있으면', '빨강 앞에 열차가 서 있으면').replace("'지금 놓으면'", "'지금 보내면'");
  }
}

/* 실제 역 판: 역 이름 · 지도 출처 */
if (board.real && ART) {
  $('station').innerHTML = `<span class="ek-no sm" style="--lc:${LINE.color}"><i>${LINE.code}</i><b>${STATION.no}</b></span><b>${STATION.name}</b> <span>${STATION.local}</span>`;
  $('station').classList.remove('hidden');
  $('credit').classList.remove('hidden');
  $('wsign').innerHTML = signHTML(false);
  $('introSign').innerHTML = signHTML(true);
  /* 역마다 소개 한 줄(노베야마 글은 index.html 그대로) · 출처 — 할 일 · 규칙은 그림 카드(art/howto.js) */
  if (STA.facts) document.querySelector('#intro .facts').innerHTML = STA.facts;
  /* 조건 카드(?cond=): 소개 화면에 카드로 · 판 규칙 설명보다 먼저 */
  if (COND.keys.length) {
    const d = document.createElement('div'); d.className = 'condcards';
    d.innerHTML = '<b>오늘의 조건</b>' + COND.keys.map((k) => `<span class="cc"><i>${CONDS[k].name}</i><small>${CONDS[k].desc}</small></span>`).join('');
    document.querySelector('#intro .today').prepend(d);
  }
  if (!/OpenStreetMap/.test(board.real.source)) {
    $('credit').textContent = '선로 배치: 공개 자료를 보고 게임용으로 단순화';
    document.querySelector('#intro .mini.center').textContent = '실제 선로 배치를 공개 자료(위키백과 · 철도 기사)를 보고 게임용으로 단순화';
  }
  if (XING) {
    /* 같은 역 다른 판: 소개에 오늘의 변화 한 줄 */
    const d = document.createElement('div'); d.className = 'varnote';
    d.innerHTML = '<b>오늘은 건널목 판</b> — 열차가 오기 직전 <b>건널목을 톡</b> = 차단기가 내려옴' + (BARRIER_AUTO ? ' · 열차가 다 지나가면 저절로 올라감' : ' · 지나가면 다시 톡(올림)') + '. 1초 안쪽에 내리면 <b>딱 맞춤 +100</b> · 자동차가 선로 위면 비상 정지 −100 · 오래 막으면 자동차가 기다림 −20';
    document.querySelector('#intro .today').prepend(d);
    $('station').insertAdjacentHTML('beforeend', ' <small class="vartag">건널목</small>');
  }
  show('start', false);
  show('intro', true);
  preloadArtSounds(); preloadV2();
  if (!SV1) setMelodyGain(0.55);
  WIN.people = FUN.ontime;
  WIN.onDoor = () => { asfx.door(WIN.people); const d = document.createElement('div'); d.className = 'pop ok wp'; const la = lastArrival && FUN.ontime ? lastArrival.late : null; d.textContent = '무사 도착 +100' + (la === null ? '' : la === 0 ? ' · 정시' : ''); d.style.left = '77%'; d.style.top = (WIN.roofY !== null ? Math.max(14, WIN.roofY * winZ - 2) + 'px' : '30%');   /* 열차 지붕 위 하늘 · 출발 안내판 아래 틈(역명판 · 열차 몸을 가리지 않게) */ $('wpops').appendChild(d); setTimeout(() => d.remove(), 1200); };
  WIN.onOut = (queued) => { if (!SV1) departBell(queued); };
  WIN.onTrack = (c) => { $('wtrk').innerHTML = `${trkShort(c.track)}<i style="color:${COL[c.color]}">${SYMC[c.color]}</i>`; };
  { const p0 = ARTB.platforms[0]; $('wtrk').innerHTML = `${trkShort(p0.label)}<i style="color:${COL[p0.col]}">${SYMC[p0.col]}</i>`; }   /* 첫 승강장(왼쪽) — 역마다 색이 다름 */
  $('introGo').onclick = () => newRun();
  $('btnCard').onclick = () => showCard();
  for (const id of ['btnNextSta', 'btnCardNext']) $(id).onclick = () => { const nx = nextOf(BOARD_KEY); if (nx) travelTo(nx); };
  $('btnAgain2').onclick = () => newRun();
  $('btnCardAgain').onclick = () => newRun();
  $('btnCardHome').onclick = () => { show('cardov', false); show('intro', true); phase = 'title'; };
  loadTrains().then(() => { staticLayer = null; for (const c of ['railcar_side_R', 'express_side_B']) { const im = $('img_' + c); if (im) im.src = `assets/trains/${c}.png`; } });
  /* 구운 판(gamekit/tools/track 결과 · assets/track) — ?baked=0 이면 예전 코드 그림(비교용) */
  if (qs.get('baked') !== '0' && !ARTPREV) loadBaked(DEST, `assets/track/${BOARD_KEY}/`).then(() => {
    useSet(view && view.rot === 1); staticLayer = null; placeSignals();
    resize();   /* 선로 기준 맞춤은 구운 신호기 자리가 있어야 끝남 */
    startNature();
    loadBirds().then(() => startNature(), (e) => console.warn('새 시트 읽기 실패', e));
    if (STA.electric) loadEmu();   /* 판 위 전동차 조각(전철화 역만) */
    /* 가로판은 뒤이어 받음 — 지금 가로 화면이면 받자마자 바꿔 끼움 */
    BK.landP.then(() => { if (view && view.rot === 1) swapSet(); });
    return loadSide('assets/track/', BOARD_KEY);
  }).catch((e) => console.warn('구운 판 읽기 실패', e));
} else if (board.real) {
  /* 여정의 다음 역(회색 시험판 · 최소 그림): 역명판 한 장 + 노선도 단추 */
  const SS = stopOf(BOARD_KEY);
  if (SS) {
    const d = document.createElement('div'); d.className = 'graysign'; d.innerHTML = jSign(SS, false); document.body.appendChild(d);
    document.querySelectorAll('.btnMap').forEach((b) => b.classList.remove('hidden'));
  }
  const R = board.real;
  $('station').innerHTML = `<b>${R.name}</b> <span>${R.local}</span> <small>${R.note}</small>`;
  $('station').classList.remove('hidden');
  $('credit').classList.remove('hidden');
  $('startSub').textContent = `회색 시제품 ① · 실제 역 — ${R.name}(${R.local})`;
  /* 손으로 그린 판(후지산역 — 공개 자료의 배선 설명): 지도 출처 대신 그 출처 · 되돌아 나가기 규칙 한 줄 */
  if (!/OpenStreetMap/.test(R.source)) $('credit').textContent = '선로 배치: 공개 자료를 보고 게임용으로 단순화';
}
/* 첫 화면 그림 카드(대표 12-11 '글 위주 → 그림 위주'): 기본 4장 + 이 역 새 규칙 1장 · 한 번 본 사람은 1장 요약(새 규칙을 아직 안 봤으면 그 카드) */
const HT_KEY = 'railswitch_howto_v1';
const htSeen = (() => { try { return JSON.parse(localStorage.getItem(HT_KEY) || '{}'); } catch (e) { return {}; } })();
const HT_RULE = ART_STA[BOARD_KEY] && ART_STA[BOARD_KEY].rule && !XTEST ? BOARD_KEY : null;
const htSummary = !htSeen.base ? null : HT_RULE && !(htSeen.rules || {})[HT_RULE] ? 'rule' : 'base';
const HOWTO = qs.get('howto') === '0' ? null : mountHowto($(ART ? 'htIntro' : 'htStart'), { station: HT_RULE, rule: HT_RULE, summary: qs.get('howto') === 'full' ? null : htSummary, hold: !SIGMODE });
function markHowtoSeen() {
  htSeen.base = true; if (HT_RULE) htSeen.rules = { ...(htSeen.rules || {}), [HT_RULE]: true };
  try { localStorage.setItem(HT_KEY, JSON.stringify(htSeen)); } catch (e) { /* 저장 못 해도 진행 */ }
}
document.querySelectorAll('.btnMap').forEach((b) => (b.onclick = () => openMap()));
/* 노선도 띠: 판 중에는 보기만(실수로 눌러 판이 멈추지 않게) · 끝난 뒤 · 처음 화면에선 노선도 열기 */
if ($('minimap')) $('minimap').onclick = () => { if (phase !== 'play') openMap(); };
fxl = createFxLayer({ width: innerWidth, height: innerHeight, pixel: 2 });
resize();
syncDev();
requestAnimationFrame(frame);
if (qs.get('autostart') === '1') newRun();

/* 불러오기 끝 — 그때까지 시작 · 출발 단추는 '불러오는 중…'(12-10 대표 폰: 느린 와이파이에서 눌러도 반응 없음) */
for (const id of ['btnStart', 'introGo']) { const b = $(id); if (b) { b.disabled = false; b.textContent = b.dataset.label; } }
/* 1장 완주 장면 미리 보기(?chapter=1 · 저장 표시는 안 남김) */
if (qs.get('chapter') === '1') setTimeout(() => chapterEnd(true), 800);
