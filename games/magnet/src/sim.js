/* 자석 크레인 — 물리 · 판정 (화면 없음 · 게임과 봇이 같은 함수를 씀)
   명세 spec_v1 4~10장 상수를 그대로 옮김. 좌표: 가상 1080 × 1920 (y 아래로 증가) · 블록 높이 b 는 부두 바닥(y 1640) = 0, 위로 증가
   한 스텝 = 1/120초 고정. 렌더 · 프레임과 무관
   ③ 제작: 실는 곳(바닥) 5종 — pad 기초 · truck 트럭 짐칸(칸 2 · 높이 제한) · train 화차(칸이 차면 덜컹 이동) · deck 배 갑판(기우뚱) · mover 움직이는 트럭
   탑은 '쌓는 자리(stack)'마다 하나씩 — 자리마다 기울기 φ · 관절 판정을 따로 함. 한 자리라도 무너지면 판 끝
   판 정의(def)는 levels.js — { id, name, teach, base, cargos, pre, wind, limitSec, assist, order } */

export const WORLD = { W: 1080, H: 1920 };
export const WY = { rail: 340, plat: 1640, baseX: 540, railMin: 130, railMax: 950 };
export const SIM = { dt: 1 / 120, runSec: 70, supplySec: 0.25, returnSpeed: 1800, budget: 11 };
export const PHYS = { g: 3000, vMax: 640, aMax: 1700, drag: 2.4, pendDamp: 1.0, thMax: 62 * Math.PI / 180, asm: 46, lMin: 240, lMax: 1120 };
export const TOWER = { slantDamp: 1.45, leanImpulseK: 0.30, windTorqueK: 0.000075, magnetStick: 8, warnRatio: 0.70 };
export const MAG = { radius: 300, k: 210000, c: 22000, friction: 55, slideMax: 8.0, slideK: 0.010, budget: 22 };
const D2R = Math.PI / 180;
export const CARGO = {
  S: { type: 'S', name: '철제 컨테이너', m: 120, w: 128, h: 76, drop: 112, tol: Infinity, base: 100, slip: null, field: false },
  M: { type: 'M', name: '자석 블록', m: 80, w: 96, h: 66, drop: 96, tol: Infinity, base: 150, slip: null, field: true },
  G: { type: 'G', name: '정밀 유리', m: 45, w: 104, h: 86, drop: 34, tol: 520, base: 250, slip: 34 * D2R, field: false },
  D: { type: 'D', name: '폭발 드럼', m: 70, w: 88, h: 96, drop: 44, tol: 660, base: 200, slip: null, field: false },
  L: { type: 'L', name: '납 무게추', m: 260, w: 112, h: 70, drop: 72, tol: Infinity, base: 300, slip: 22 * D2R, field: false },
  /* 특대 화물(③ 추가 · upgrade.md 3절) — 강관 묶음: 넓고 무거움 · 아래보다 넓으면 양쪽이 떠 있음 · 점수 ×2 */
  X: { type: 'X', name: '특대 강관', m: 200, w: 176, h: 64, drop: 80, tol: Infinity, base: 400, slip: null, field: false },
};
export const PREC = { eMax: 20, vxMax: 140, thMax: 5, eNorm: 48, vxNorm: 340, comboCap: 8, comboStep: 0.25, pinBonus: 40 };
export const SCORE = { break: -150, explode: -350, slip: -200, spill: -120, over: -100, clean: 500, timeBonus: 4 };
export const FOUND = { type: 'F', x: 540, w: 220, h: 40, m: 300, b: 0 };   /* 기초 질량 300 — 명세 19.2 의 M · hc 값으로 역산 */

/* 실는 곳 — 바닥 블록(h = 윗면 높이) · 자리(slot) · 규칙 */
export const BASES = {
  pad: { kind: 'pad', name: '부두 기초', w: 220, h: 40, m: 300 },
  truck: { kind: 'truck', name: '트럭 짐칸', w: 330, h: 40, m: 600, slots: [-84, 84], slotW: 160, limit: 175, enterSec: 1.6 },
  train: { kind: 'train', name: '화차', w: 190, h: 44, m: 400, cars: 3, pitch: 300, per: 2, shiftSec: 1.7, jolt: 0.32 },
  deck: { kind: 'deck', name: '배 갑판', w: 280, h: 110, m: 900, rockA: 3.4 * D2R, rockT: 5.6, rockB: 0.7 * D2R, rockTb: 1.3, tiltK: 0.25 },
  mover: { kind: 'mover', name: '움직이는 트럭', w: 330, h: 40, m: 600, speed: 46, gap: 760, per: 2, x0: 230, ton: 30 },
  /* ── 차종 베리에이션(variation.md · 대표 12-11 '차종마다 판단 하나') ── */
  /* 컨테이너 운반차: 홈(트위스트록) 하나 · 한 대에 컨테이너 하나 · 여러 대가 차례로 — 홈에 딱 맞으면 '고정'(보너스 · 출발 때 안 밀림) */
  chassis: { kind: 'truck', name: '컨테이너 운반차', w: 300, h: 40, m: 500, slots: [0], slotW: 150, cap: 1, enterSec: 1.3, ton: 24, groove: { tol: 16, types: 'S' } },
  /* 무개차: 옆벽 안으로 떨어뜨림(벽에 걸리면 튕김 · 유리 · 드럼은 깨짐) · 벽 높이까지는 벽이 받쳐 줌 */
  gondola: { kind: 'train', name: '무개차', w: 222, h: 40, m: 420, cars: 3, pitch: 330, per: 2, shiftSec: 1.7, jolt: 0.32, ton: 36, walls: { h: 52, inW: 186 } },
  /* 작은 연안선: 앞 · 뒤 두 칸 · 짐이 한쪽이면 배가 그쪽으로 기욺(좌우 무게) · 약한 출렁임 */
  coaster: { kind: 'deck', name: '작은 연안선', w: 380, h: 96, m: 600, slots: [-96, 96], slotW: 150, rockA: 1.3 * D2R, rockT: 5.2, rockB: 0.4 * D2R, rockTb: 1.4, tiltK: 0.25, roll: 15 * D2R, rollT: 0.7, ton: 80 },
  /* ── 그다음 차종(항만 Lv9~14) ── */
  /* 평판 트레일러: 길고 칸 셋 · 앞뒤 축 — 한쪽 축이 30톤을 넘으면 그쪽이 내려앉음(무거운 건 가운데) */
  flatbed: { kind: 'truck', name: '평판 트레일러', w: 440, h: 40, m: 600, slots: [-150, 0, 150], slotW: 140, enterSec: 1.8, ton: 60, axle: { at: 170, max: 32 } },
  /* 2단 화차: 낮은 우물(옆보 40 · 안쪽 152 — 컨테이너만 겨우) · 두 층 모두 홈(아래 컨테이너 위에 위 컨테이너를 딱) */
  well: { kind: 'train', name: '2단 화차', w: 200, h: 20, m: 380, cars: 3, pitch: 320, per: 2, shiftSec: 1.7, jolt: 0.36, ton: 30, walls: { h: 40, inW: 152 }, groove: { tol: 14, types: 'S', stack: true } },
  /* 탱크차 섞인 열차: 둥근 탱크차엔 못 실음 — 크레인 아래 오면 기다리거나(2.5초 뒤 지나감) 출발로 넘김 */
  mixed: { kind: 'train', name: '탱크차 섞인 열차', w: 190, h: 44, m: 400, cars: 5, pitch: 340, per: 2, shiftSec: 1.6, jolt: 0.32, ton: 32, tanks: [1, 3], tankWait: 2.5 },
  /* 바지선: 넓고 낮음 · 칸 셋 · 크고 느린 출렁임 · 약한 좌우 기울기 */
  barge: { kind: 'deck', name: '바지선', w: 520, h: 60, m: 900, slots: [-170, 0, 170], slotW: 140, rockA: 3.8 * D2R, rockT: 7.6, rockB: 0.6 * D2R, rockTb: 1.6, tiltK: 0.25, roll: 7 * D2R, rollT: 1.1, ton: 120 },
  /* 컨테이너선: 칸 셋 · 칸마다 셀 가이드(홈) · 약한 출렁임 */
  boxship: { kind: 'deck', name: '컨테이너선', w: 460, h: 120, m: 1400, slots: [-150, 0, 150], slotW: 136, cap: 2, rockA: 1.6 * D2R, rockT: 5.0, rockB: 0.5 * D2R, rockTb: 1.2, tiltK: 0.25, ton: 100, groove: { tol: 15, types: 'S', stack: true } },
  /* 끌려가는 바지선: 지나감 + 출렁임 — 앞질러 놓으며 수평까지 */
  tow: { kind: 'mover', name: '끌려가는 바지선', w: 360, h: 60, m: 700, speed: 40, gap: 980, per: 3, x0: 200, ton: 60, rockA: 2.4 * D2R, rockT: 5.4, rockB: 0.5 * D2R, rockTb: 1.3, tiltK: 0.25 },
};
/* 차마다 적재 한도(톤) — 기존 차종에도 */
BASES.truck.ton = 40; BASES.train.ton = 32; BASES.deck.ton = 80;
export const tonOf = (type) => Math.round(CARGO[type].m / 10);
/* 날씨(variation.md 2절) — 판단을 바꾸는 것만 */
export const WEATHER = {
  rain: { name: '비', vxK: 0.6, slide: 0.10 },
  gale: { name: '강풍', base: 22, gust: 135, per: 6.8, dur: 2.3, warn: 1.1 },
  fog: { name: '안개', see: 300 },
  snow: { name: '눈', damp: 0.6, acc: 0.85 },
};
export const PENALTY = { overload: -150, loose: -60, lock: 80, wall: 0 };

/* 크레인 부품(upgrade.md 2절) — 좋아지는 것과 대가가 함께 있는 맞바꿈만 */
export const PARTS = {
  mag: {
    std: { name: '표준 자석' },
    strong: { name: '강자석', slipAdd: 6 * D2R, fieldR: 1.3, fieldBudget: 1.5, dampMul: 0.8 },
    light: { name: '경량 자석', aMul: 1.2, slipAdd: -5 * D2R, fieldR: 0.8 },
  },
  cable: {
    std: { name: '표준 케이블' },
    short: { name: '짧은 케이블', lMax: 700 },
  },
  motor: {
    std: { name: '표준 모터' },
    fast: { name: '고속 모터', vMul: 1.3, aMul: 1.25 },
    fine: { name: '정밀 저속', vMul: 0.75, aMul: 0.7 },
  },
  /* 크레인 종류(variation.md 7절) — 위가 아니라 옆(맞바꿈) · 흔들림 모양이 다름 */
  crane: {
    std: { name: '갠트리' },
    /* 타워: 지브가 260u 높음 → 줄이 길어 느리고 크게 흔들림 · 높이 쌓기 가능 · 기둥(x 70)에서 멀수록 들 수 있는 톤이 줄어듦(하중표) */
    tower: { name: '타워 크레인', railDy: -260, chart: [[620, 30], [820, 20], [Infinity, 12]] },
    /* 선박: 배 위 붐 — 매단 점이 배와 같이 좌우로 출렁(진폭 22u · 4.4초) → 흔들림을 계속 밀어 넣음 */
    ship: { name: '선박 크레인', rock: { A: 22, T: 4.4 } },
  },
};
/* 하중표 — 이 x 에서 들 수 있는 톤(타워 크레인만) */
export const chartTon = (P, x) => { if (!P.chart) return Infinity; for (const [lim, t] of P.chart) if (x <= lim) return t; return 0; };
export const chartXMax = (P, ton) => { if (!P.chart) return Infinity; let xm = -Infinity; for (const [lim, t] of P.chart) if (t >= ton) xm = lim; return xm; };
export function partsPhys(parts = {}) {
  const P = { ...PHYS, slipAdd: 0, fieldR: 1, fieldBudget: 1, dampMul: 1, railY: WY.rail, chart: null, rock: null, crane: parts.crane || 'std' };
  for (const slot of ['mag', 'cable', 'motor', 'crane']) {
    const p = (PARTS[slot] || {})[parts[slot] || 'std'] || {};
    if (p.aMul) P.aMax *= p.aMul;
    if (p.vMul) P.vMax *= p.vMul;
    if (p.lMax) P.lMax = p.lMax;
    if (p.slipAdd) P.slipAdd += p.slipAdd;
    if (p.fieldR) P.fieldR *= p.fieldR;
    if (p.fieldBudget) P.fieldBudget *= p.fieldBudget;
    if (p.dampMul) P.dampMul *= p.dampMul;
    if (p.chart) P.chart = p.chart;
    if (p.rock) P.rock = p.rock;
    if (p.railDy) P.railY += p.railDy;
  }
  /* 지브가 높으면 줄도 그만큼 더 풀림 */
  P.lMax += WY.rail - P.railY;
  return P;
}

/* 판 안 지름길(사업 A안) — 안정화: 잡기 전에만 · 이 화물 동안 감쇠 4배 / 균형 잡기: 6초 동안 탑을 세움 · 관절 여유 +10u */
export const ITEMS = { gift: { sec: 3 }, stab: { sec: 8, damp: 4 }, bal: { sec: 6, margin: 10, k: 10, c: 6 } };

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* 단추 가속 곡선(시험 선택지 · 기본 꺼짐 · ?nudge=1) */
export const NUDGE = { start: 0.25, rampSec: 0.4 };
export const btnAcc = (dir, heldSec, aMax = PHYS.aMax) => dir * aMax * Math.min(1, NUDGE.start + (1 - NUDGE.start) * heldSec / NUDGE.rampSec);

const cType = (c) => (typeof c === 'string' ? c : c.t);
const cDx = (c) => (typeof c === 'string' ? 0 : c.dx || 0);
const cSlot = (c) => (typeof c === 'string' ? null : c.slot ?? null);

/* ── 탑(자리 하나) ── */
export function towerTop(tower, st) {
  const t = tower[tower.length - 1];
  if (tower.length === 1 && st) return { x: st.px, h: t.b + t.h, w: st.slotW || t.w, y: WY.plat - (t.b + t.h) };
  return { x: t.x, h: t.b + t.h, w: t.w, y: WY.plat - (t.b + t.h) };
}

/* 관절(이음면)별 무게 중심 판정 — 명세 6.3 · 12.5 (붕괴의 유일한 진실) · extra = 균형 잡기 여유 */
export function towerMetrics(tower, extra = 0, wallTop = 0) {
  let M = 0, mx = 0, mh = 0;
  for (const b of tower) { M += b.m; mx += b.m * b.x; mh += b.m * (b.b + b.h / 2); }
  const xc = mx / M, hc = mh / M;
  let phiC = Math.PI / 3, collapsed = false, minMargin = Infinity, worst = -1;
  const joints = [];
  for (let i = 0; i < tower.length - 1; i++) {
    const lo = tower[i], hi = tower[i + 1];
    let Mu = 0, ux = 0, uh = 0;
    for (let j = i + 1; j < tower.length; j++) { const b = tower[j]; Mu += b.m; ux += b.m * b.x; uh += b.m * (b.b + b.h / 2); }
    const xu = ux / Mu, hu = uh / Mu;
    const cl = Math.max(lo.x - lo.w / 2, hi.x - hi.w / 2), cr = Math.min(lo.x + lo.w / 2, hi.x + hi.w / 2);
    let chalf = Math.max(0, (cr - cl) / 2) + extra;
    if (hi.type === 'M') chalf += TOWER.magnetStick;
    if (hi.lock) chalf += 30;                         /* 홈에 고정된 컨테이너 */
    if (wallTop && lo.b + lo.h < wallTop - 8) chalf += 40;   /* 무개차 옆벽이 받쳐 줌 */
    const ccx = (cl + cr) / 2;
    const margin = chalf - Math.abs(xu - ccx);
    const lever = Math.max(hu - (lo.b + lo.h), 1);
    const ang = Math.atan2(margin, lever);
    joints.push({ i, jh: lo.b + lo.h, chalf, ccx, xu, margin, ang, ratio: chalf > 0 ? margin / chalf : 0 });
    if (margin <= 0) collapsed = true;
    if (ang < phiC) phiC = ang;
    if (margin < minMargin) { minMargin = margin; worst = i; }
  }
  return { M, xc, hc, phiC, joints, collapsed, minMargin, worst };
}

export function windAt(def, t) {
  if (def.weather === 'gale') {
    const G = WEATHER.gale, ph = (t + (def.galeOff || 2.5)) % G.per, env = ph < G.dur ? Math.sin(Math.PI * ph / G.dur) ** 2 : 0;
    return (def.galeDir || 1) * (G.base + G.gust * env) * (def.galeMul || 1);   /* galeMul: 교대 근무 '바람막이' 카드 */
  }
  const w = def.wind; if (!w) return 0;
  return w.a * Math.sin(2 * Math.PI * t / w.ta) + w.b * Math.sin(2 * Math.PI * t / w.tb + 0.7);
}
/* 강풍: 다음 돌풍까지 남은 초(돌풍 중이면 0) — 화면 예보 · 봇이 같이 씀 */
export function gustIn(def, t) {
  if (def.weather !== 'gale') return Infinity;
  const G = WEATHER.gale, ph = (t + (def.galeOff || 2.5)) % G.per;
  return ph < G.dur ? 0 : G.per - ph;
}
export function deckAt(base, t) { return base.rockA * Math.sin(2 * Math.PI * t / base.rockT) + base.rockB * Math.sin(2 * Math.PI * t / base.rockTb + 1.1); }

/* 자리의 기울기(갑판이면 갑판 기울기까지) · 목표 x(놓을 자리 오프셋 · 움직이는 바닥은 lead 초 뒤 자리) */
export const leanOf = (s, st) => st.phi + (s.base.rockA ? s.psi : 0);
export function stackTarget(s, st, lead = 0) {
  const top = towerTop(st.tower, st);
  return top.x + Math.sin(leanOf(s, st)) * top.h + ((s.dxs && s.dxs[s.idx]) || 0) + (st.vx || 0) * lead;
}
export const stackCount = (st) => st.tower.length - 1;
const stackOpen = (s, st) => !st.gone && !st.leaving && !st.tank && stackCount(st) < (st.cap || 99) && st.px > WY.railMin - 60 && st.px < WY.railMax + 60;
/* 차(veh) — 적재 한도 · 실은 톤 */
export const vehOf = (s, st) => s.vehs[st.veh] || s.vehs[0];
export function vehLoad(s, vid) { let t = 0; for (const st of s.stacks) if (st.veh === vid) for (let i = 1; i < st.tower.length; i++) t += tonOf(st.tower[i].type); return t; }
/* 홈에 들어갈 화물인가(운반차 빈 홈 · 화면 마커가 금색) */
export const lockable = (s, st, type) => { const G = s.base.groove; return !!(G && G.types.includes(type) && (st.tower.length === 1 || (G.stack && st.tower.length === 2 && st.tower[1].lock))); };
/* 홈 가운데(x) — 빈 칸이면 칸 자리 · 2층이면 아래 컨테이너 */
export const grooveX = (s, st) => (st.tower.length === 1 ? (s.base.slots ? st.tower[0].x + st.off : st.tower[0].x) : st.tower[1].x);
/* 평판 트레일러 축 무게(톤) — 앞 · 뒤 */
export function axleLoads(s, vid, extra) {
  const A = s.base.axle; if (!A) return null;
  let f = 0, r = 0, bed = null;
  const add = (x, t) => { const k = clamp((x - bed.x + A.at) / (2 * A.at), 0, 1); r += t * k; f += t * (1 - k); };
  for (const st of s.stacks) if (st.veh === vid) { bed = st.tower[0]; for (let i = 1; i < st.tower.length; i++) add(st.tower[i].x, tonOf(st.tower[i].type)); }
  if (extra && bed) add(extra.x, tonOf(extra.type));
  return { f, r, max: A.max };
}
export const willOverload = (s, st, type, x) => {
  if (vehLoad(s, st.veh) + tonOf(type) > vehOf(s, st).ton) return true;
  if (s.base.axle && !vehOf(s, st).axleOver) { const a = axleLoads(s, st.veh, { x: x ?? st.px, type }); if (Math.max(a.f, a.r) > a.max) return true; }
  return false;
};

/* 지금 화물이 겨냥할 자리: 일감이 정한 칸(plan) → 없으면 화물 바로 아래에서 가장 가까운 열린 자리 */
function pickAim(s) {
  const plan = s.plans && s.plans[s.idx];
  let open = s.stacks.filter((st) => stackOpen(s, st));
  /* 트럭 높이 제한: 실으면 넘는 칸은 빼고(다 넘으면 그대로) */
  if (s.base.limit && s.cargo) { const fit = open.filter((st) => towerTop(st.tower, st).h - s.base.h + s.cargo.h <= s.base.limit); if (fit.length) open = fit; }
  if (s.cargo) { const fit = open.filter((st) => !willOverload(s, st, s.cargo.type)); if (fit.length) open = fit; }
  if (plan != null && s.stacks[plan] && stackOpen(s, s.stacks[plan])) return s.stacks.indexOf(s.stacks[plan]);
  if (s.base.kind === 'train') { const c = s.stacks[s.train.cur]; if (c && (stackOpen(s, c) || (c.tank && !c.gone))) return s.train.cur; }   /* 탱크차가 아래면 그대로 겨눔(마커가 '못 실음'을 보여 줌) */
  const bx = s.x + s.L * Math.sin(s.th);
  let best = -1, bd = Infinity;
  for (const st of open) { const d = s.base.kind === 'mover' ? -st.px : Math.abs(stackTarget(s, st) - bx); if (d < bd) { bd = d; best = s.stacks.indexOf(st); } }
  if (best < 0) { /* 열린 자리가 화면에 없으면(움직이는 트럭) 다가오는 것 */ let mx = -Infinity; s.stacks.forEach((st, i) => { if (!st.gone && stackCount(st) < (st.cap || 99) && st.px > mx && st.px < WY.railMin) { mx = st.px; best = i; } }); }
  return best < 0 ? 0 : best;
}
export function aimStack(s) { return s.stacks[s.aim] || s.stacks[0]; }
export function targetX(s, lead = 0) { return stackTarget(s, aimStack(s), lead); }

function highestTop(s) { let y = Infinity; for (const st of s.stacks) if (!st.gone) y = Math.min(y, towerTop(st.tower, st).y); return y; }
/* 줄 길이 — 겨냥한 자리 윗면 위 drop 높이에 화물 바닥이 오게(자리가 바뀌면 감고 풂) */
export function cableLen(type, s, st) {
  const c = CARGO[type];
  const topY = st ? towerTop(st.tower, st).y : highestTop(s);
  return clamp((topY - c.drop) - s.P.railY - (s.P.asm + c.h), s.P.lMin, s.P.lMax);
}
export const REEL = 320;   /* 감기 속도 u/s */
/* 감아올리기(호이스트 · variation.md 6절) — 업그레이드로 열림 · 자석 단추를 누른 채 위/아래
   up: 자동 길이보다 짧게 감을 수 있는 양 · down: 화물 낙하 높이(drop)의 몇 배까지 더 풀 수 있나(탑에 닿기 전) */
export const HOIST = { speed: 600, up: 320, down: 0.75 };

/* ── 판 만들기 ── */
function baseBlock(B, x) { return { type: 'F', x, w: B.w, h: B.h, m: B.m, b: 0 }; }
function mkStack(B, x, o = {}) { return { tower: [o.base || baseBlock(B, x)], phi: 0, phiDot: 0, phiC: Math.PI / 3, minMargin: Infinity, px: x, slotW: o.slotW || 0, cap: o.cap || 0, vx: o.vx || 0, gone: false, veh: o.veh || 0, off: o.off || 0 }; }
/* 짐칸이 하나인 차(트럭 · 운반차 · 연안선): 칸마다 자리 하나 · 짐칸 블록은 같이 씀 */
function spawnBed(s, B, x, vid) {
  const bed = baseBlock(B, x);
  for (const o of B.slots) s.stacks.push(mkStack(B, x + o, { base: bed, slotW: B.slotW, cap: B.cap, veh: vid, off: o }));
  s.vehs[vid] = { ton: B.ton || Infinity, sag: 0, over: false };
}

export function newState(defOrIdx, opt = {}) {
  const def = typeof defOrIdx === 'number' ? opt.levels[defOrIdx] : defOrIdx;
  const B = BASES[def.base || 'pad'];
  const P = partsPhys(def.crane ? { ...(opt.parts || {}), crane: def.crane } : opt.parts);
  const s = {
    def, stage: def, t: 0, tick: 0, phase: 'SUPPLY', phaseT: 0, cargoT: 0, waitT: 0,
    x: def.supplyX || 200, v: 0, L: 600, th: 0, thDot: 0, a: 0, P,
    queue: def.cargos.map(cType), dxs: def.cargos.map(cDx), plans: def.cargos.map(cSlot), rares: def.cargos.map((c) => !!(c && c.rare)), rareDone: 0, idx: 0, cargo: null, grabbed: false, relTh: 0,
    fx: 0, fy: 0, fvx: 0, fvy: 0, fallT: 0,
    base: B, stacks: [], aim: 0, psi: 0, train: null, minMargin: Infinity,
    score: 0, combo: 0, maxCombo: 0, delivered: 0, precision: 0, levelPins: 0,
    breaks: 0, explodes: 0, slips: 0, spills: 0, overs: 0, wind: 0,
    landings: [], events: [], over: false, collapsed: false, endWhy: '',
    damp: PHYS.pendDamp * (opt.dampMul || 1) * P.dampMul, polarity: 1, nudge: MAG.budget * P.fieldBudget,
    stabT: 0, stabIdx: -1, stabUsed: 0, balT: 0, balUsed: 0, giftStab: !!opt.giftStab,
    hoistOn: !!(opt.hoist || def.hoist), hoff: 0,
    enterT: 0, vehs: [], vehCur: 0, fleetLeft: 0, dep: null, roll: 0, rock: 0,
    overloads: 0, locks: 0, looses: 0, walls: 0, wallHit: false, wallDone: false,
  };
  const Wx = WEATHER[def.weather];
  if (def.weather === 'snow') { s.damp *= Wx.damp; P.aMax *= Wx.acc; }
  if (B.kind === 'pad') { s.stacks.push(mkStack(B, FOUND.x, { base: { ...FOUND } })); s.vehs[0] = { ton: Infinity, sag: 0 }; }
  else if (B.kind === 'truck') { spawnBed(s, B, 540 + 600, 0); s.enterT = B.enterSec; s.fleetLeft = (def.fleet || 1) - 1; }
  else if (B.kind === 'train') { s.train = { cur: 0, shiftT: -1, ab: 0, tankT: 0 }; const cars = def.cars || B.cars, tanks = def.tanks || B.tanks || []; for (let i = 0; i < cars; i++) { const st = mkStack(B, 540 + i * B.pitch, { cap: B.per, veh: i }); if (tanks.includes(i)) st.tank = true; s.stacks.push(st); s.vehs[i] = { ton: st.tank ? Infinity : B.ton, sag: 0 }; } }
  else if (B.kind === 'deck') { if (B.slots) spawnBed(s, B, 540, 0); else { s.stacks.push(mkStack(B, 540)); s.vehs[0] = { ton: B.ton, sag: 0 }; } }
  else if (B.kind === 'mover') { const n = Math.ceil(def.cargos.length / B.per); for (let i = 0; i <= n; i++) { s.stacks.push(mkStack(B, B.x0 - i * B.gap, { cap: B.per, vx: B.speed, veh: i })); s.vehs[i] = { ton: B.ton, sag: 0 }; } }
  /* 사전 탑(명세 10.2 pretower) — 첫 자리에 */
  for (const [t, x] of def.pre || []) { const c = CARGO[t], st = s.stacks[0], top = towerTop(st.tower, st); st.tower.push({ type: t, x, w: c.w, h: c.h, m: c.m, b: top.h, pre: true }); }
  loadCargo(s);
  return s;
}

function loadCargo(s) {
  const type = s.queue[s.idx];
  s.cargo = type ? CARGO[type] : null;
  s.grabbed = false; s.cargoT = 0; s.waitT = 0; s.nudge = MAG.budget * s.P.fieldBudget; s.hoff = 0;
  if (!type) return;
  s.th = 0; s.thDot = 0;
  s.phase = 'SUPPLY'; s.phaseT = 0;
  s.aim = pickAim(s);
  s.L = cableLen(type, s, aimStack(s));
  /* 응원 선물: 첫 화물에 짧은 안정화(3초) 무료 */
  if (s.giftStab && s.idx === 0) { s.stabT = ITEMS.gift.sec; s.stabIdx = 0; }
  s.events.push({ k: 'supply', type });
}

/* 지금 놓으면 어디에 떨어지나 — 명세 12.4 predictLandingX (착지 예측 마커 · 봇이 같은 식을 씀) */
export function predict(s) {
  const c = s.cargo; if (!c) return null;
  const st = aimStack(s);
  const bx = s.x + s.L * Math.sin(s.th), by = s.P.railY + s.L * Math.cos(s.th) + s.P.asm + c.h / 2;
  const top = towerTop(st.tower, st);
  const h = top.y - (by + c.h / 2);
  const vx = s.v + s.L * s.thDot * Math.cos(s.th), vy0 = -s.L * s.thDot * Math.sin(s.th);
  const tt = h > 0 ? (-vy0 + Math.sqrt(vy0 * vy0 + 2 * PHYS.g * h)) / PHYS.g : 0;
  const x = bx + vx * tt + 0.5 * s.wind * tt * tt;
  const vyl = vy0 + PHYS.g * tt, vxl = vx + s.wind * tt;
  const target = stackTarget(s, st, tt);
  const rel = vxl - (st.vx || 0);
  const over = !!(s.base.limit && top.h - s.base.h + c.h > s.base.limit);
  const heavy = willOverload(s, st, c.type, x);
  return { x, vx: rel, impact: Math.hypot(vyl, rel), e: x - target, target, thDeg: s.th / D2R, tt, over, heavy, top, tank: !!st.tank };
}

/* 정밀 기준 — 판마다 너그러움(easy)을 곱함: 훈련 1~3 은 '처음엔 누구나 정밀'(난이도 곡선 · 대표 12-11) */
export const precOf = (s) => { const k = (s && s.def && s.def.easy) || 1, wet = s && s.def && s.def.weather === 'rain' ? WEATHER.rain.vxK : 1; return { eMax: PREC.eMax * k, vxMax: PREC.vxMax * k * wet, thMax: PREC.thMax * k }; };
export const pinOk = (s, e, vx, thDeg) => { const q = precOf(s); return Math.abs(e) <= q.eMax && Math.abs(vx) <= q.vxMax && Math.abs(thDeg) <= q.thMax; };
const Pq = (e, vx) => 0.5 * Math.max(0, 1 - Math.abs(e) / PREC.eNorm) + 0.5 * Math.max(0, 1 - Math.abs(vx) / PREC.vxNorm);

/* 판 안 지름길 — 쓸 수 있나('받을 양 0'이면 꺼짐 · 사업 기준 ③) */
export function itemAvail(s, k) {
  if (s.over || !s.cargo) return false;
  if (k === 'stab') return !s.stabUsed && s.stabT <= 0 && (s.phase === 'SUPPLY' || (s.phase === 'CARRY' && !s.grabbed));
  if (k === 'bal') {
    if (s.balUsed || s.balT > 0) return false;
    return s.stacks.some((st) => !st.gone && stackCount(st) >= 2 && (Math.abs(leanOf(s, st)) > 0.25 * st.phiC || towerMetrics(st.tower).joints.some((j) => j.ratio < 0.4)));
  }
  return false;
}
export function useItem(s, k) {
  if (!itemAvail(s, k)) return false;
  if (k === 'stab') { s.stabUsed++; s.stabT = ITEMS.stab.sec; s.stabIdx = s.idx; }
  if (k === 'bal') { s.balUsed++; s.balT = ITEMS.bal.sec; }
  s.events.push({ k: 'item', item: k });
  return true;
}

/* ── 바닥 움직임 ── */
function moveStack(st, dx) { st.px += dx; for (const b of st.tower) b.x += dx; }
function moveVeh(s, vid, dx) {
  let bed = null;
  for (const st of s.stacks) if (st.veh === vid && !st.gone) { if (st.tower[0] !== bed) { bed = st.tower[0]; bed.x += dx; } st.px += dx; for (let i = 1; i < st.tower.length; i++) st.tower[i].x += dx; }
}
/* 다음 차로 넘기기(출발 단추) — 트럭류: 지금 차가 떠나고 다음 차가 들어옴 · 화차류: 열차가 한 칸 앞으로 */
export function canSend(s) {
  if (s.over || s.phase === 'FALL') return false;
  const B = s.base;
  if (B.kind === 'truck') return s.fleetLeft > 0 && !s.dep && s.enterT <= 0 && vehLoad(s, s.vehCur) > 0;
  if (B.kind === 'train') return s.train.shiftT < 0 && s.train.cur < s.stacks.length - 1 && (stackCount(s.stacks[s.train.cur]) > 0 || s.stacks[s.train.cur].tank);
  return false;
}
export function sendVeh(s, auto = false) {
  if (!canSend(s)) return false;
  if (s.base.kind === 'truck') s.dep = { t: 0, vid: s.vehCur };
  else s.train.shiftT = 0;
  s.events.push({ k: 'send', auto });
  return true;
}
function stepBases(s, dt) {
  const B = s.base;
  if (B.kind === 'truck' && s.enterT > 0) {
    /* 뒤에서 들어와 섬 — 600u 를 enterSec 동안(감속) */
    const k0 = 1 - s.enterT / B.enterSec, k1 = 1 - Math.max(0, s.enterT - dt) / B.enterSec;
    const ease = (k) => 1 - (1 - k) * (1 - k);
    const dx = -600 * (ease(k1) - ease(k0)); s.enterT = Math.max(0, s.enterT - dt);
    moveVeh(s, s.vehCur, dx);
  }
  if (B.kind === 'truck' && s.dep) {
    /* 떠남: 고정 안 된 컨테이너는 출발 때 밀림(감점) → 왼쪽으로 빠져나감 → 다음 차 */
    const D = s.dep, u0 = Math.min(1, D.t / 1.3); D.t += dt; const u1 = Math.min(1, D.t / 1.3);
    if (u0 === 0 && B.groove) for (const st of s.stacks) if (st.veh === D.vid && st.tower.length > 1 && !st.tower[1].lock) { s.looses++; s.score += PENALTY.loose; s.events.push({ k: 'loose', x: st.tower[1].x, y: WY.plat - B.h - st.tower[1].h }); }
    for (const st of s.stacks) if (st.veh === D.vid) st.leaving = true;
    moveVeh(s, D.vid, -900 * (u1 * u1 - u0 * u0));
    if (u1 >= 1) {
      for (const st of s.stacks) if (st.veh === D.vid) st.gone = true;
      s.dep = null; s.fleetLeft--; s.vehCur = s.vehs.length; spawnBed(s, B, 540 + 600, s.vehCur); s.enterT = B.enterSec;
      s.events.push({ k: 'arrive' });
      if (s.phase === 'CARRY' || s.phase === 'SUPPLY') s.aim = pickAim(s);
    }
  }
  /* 칸이 다 찬 트럭류는 저절로 출발(남은 차가 있으면) */
  if (B.kind === 'truck' && B.cap && !s.dep && s.enterT <= 0 && s.phase !== 'FALL' && s.fleetLeft > 0) {
    const mine = s.stacks.filter((st) => st.veh === s.vehCur);
    if (mine.length && mine.every((st) => stackCount(st) >= st.cap)) sendVeh(s, true);
  }
  if (B.kind === 'deck') {
    s.rock = deckAt(B, s.t);
    if (B.roll) {
      /* 좌우 무게 → 배가 기욺(천천히 따라감) */
      const bed = s.stacks[0].tower[0]; let mom = 0;
      for (const st of s.stacks) for (let i = 1; i < st.tower.length; i++) mom += st.tower[i].m * (st.tower[i].x - bed.x);
      const want = clamp(B.roll * mom / (B.ton * 10 * B.w / 2), -14 * D2R, 14 * D2R);
      s.roll += (want - s.roll) * Math.min(1, dt / B.rollT);
    }
    s.psi = s.rock + s.roll;
  }
  for (const v of s.vehs) if (v && v.sag > 0) v.sag = Math.max(0.55, v.sag - dt * 0.4);
  if (B.kind === 'mover' && B.rockA) { s.rock = deckAt(B, s.t); s.psi = s.rock; }
  if (B.kind === 'mover') {
    for (const st of s.stacks) { if (st.gone) continue; moveStack(st, st.vx * dt); if (st.px > WORLD.W + 200) st.gone = true; }
    /* 실을 트럭이 다 지나가면 판 끝(남은 화물은 못 실은 것) */
    if (s.phase !== 'FALL' && s.stacks.every((st) => st.gone || st.px > WY.railMax + 60 || stackCount(st) >= st.cap)) finish(s, 'done');
  }
  if (B.kind === 'train') {
    const T = s.train; T.ab = 0;
    /* 탱크차가 크레인 아래면 잠깐 서 있다가 지나감 */
    if (T.shiftT < 0 && s.stacks[T.cur] && s.stacks[T.cur].tank && T.cur < s.stacks.length - 1 && s.phase !== 'FALL') { T.tankT += dt; if (T.tankT >= (B.tankWait || 2.5)) { T.shiftT = 0; s.events.push({ k: 'send', auto: true }); } } else if (T.shiftT < 0) T.tankT = 0;
    if (T.shiftT === 0 && B.groove) for (const st of s.stacks) if (st.veh === T.cur) for (let i = 1; i < st.tower.length; i++) if (!st.tower[i].lock) { s.looses++; s.score += PENALTY.loose; s.events.push({ k: 'loose', x: st.tower[i].x, y: WY.plat - st.tower[i].b - st.tower[i].h }); }
    if (T.shiftT >= 0) {
      const u0 = T.shiftT / B.shiftSec; T.shiftT += dt; const u1 = Math.min(1, T.shiftT / B.shiftSec);
      const prof = (u) => (1 - Math.cos(Math.PI * u)) / 2;
      const dx = -B.pitch * (prof(u1) - prof(u0));
      for (const st of s.stacks) moveStack(st, dx);
      T.ab = -B.pitch * (Math.PI * Math.PI / (2 * B.shiftSec * B.shiftSec)) * Math.cos(Math.PI * u1);
      if (u1 >= 1) { T.shiftT = -1; T.cur++; s.aim = pickAim(s); s.events.push({ k: 'trainStop' }); }
    }
  }
}

/* ── 한 스텝 (명세 4.3 순서) ── inp = { move: -1..1, hold: bool, acc?: 직접 가속(봇), hoist?: -1(감기 · 위)..1(풀기 · 아래) } */
export function step(s, inp) {
  if (s.over) return;
  const dt = SIM.dt, P = s.P;
  s.tick++; s.t += dt; s.phaseT += dt;
  s.wind = windAt(s.def, s.t);

  /* 1) 입력 → 가속 */
  let a = 0;
  if (s.phase === 'CARRY') a = clamp(inp.acc != null ? inp.acc : clamp(inp.move || 0, -1, 1) * P.aMax, -P.aMax, P.aMax);
  if (s.phase === 'RETURN') {
    const sx = s.def.supplyX || 200, dx = sx - s.x, sp = SIM.returnSpeed * dt;
    if (Math.abs(dx) <= sp) { s.x = sx; s.v = 0; loadCargo(s); } else { s.x += Math.sign(dx) * sp; s.v = 0; }
  }
  s.a = a;

  /* 2) 트롤리 · 3) 진자 (화물이 매달렸을 때만) — 안정화 중이면 감쇠 4배 */
  /* 선박 크레인: 매단 점이 배와 같이 좌우로(트롤리 자리에 더함) · 그 가속은 진자를 밈 */
  let ap = 0;
  if (P.rock) { const w = 2 * Math.PI / P.rock.T, xp = P.rock.A * Math.sin(w * s.t); s.x += xp - (s.xp || 0); s.xp = xp; ap = -P.rock.A * w * w * Math.sin(w * s.t); }
  if (s.phase === 'CARRY' || s.phase === 'SUPPLY') {
    s.v += a * dt; s.v -= s.v * PHYS.drag * dt;
    s.v = clamp(s.v, -P.vMax, P.vMax);
    s.x += s.v * dt;
    if (s.x < WY.railMin) { s.x = WY.railMin; s.v = Math.max(0, s.v) * -0.15; }
    if (s.x > WY.railMax) { s.x = WY.railMax; s.v = Math.min(0, s.v) * -0.15; }
    /* 하중표: 쥔 화물이 이 반경에서 너무 무거우면 바깥으로 못 감(경고) */
    if (P.chart && s.grabbed && s.cargo) {
      const xm = chartXMax(P, tonOf(s.cargo.type));
      if (s.x > xm) { s.x = xm; if (s.v > 0) s.v = 0; if (!s.chartT || s.t - s.chartT > 1.2) { s.chartT = s.t; s.events.push({ k: 'chart', x: xm, ton: tonOf(s.cargo.type), lim: chartTon(P, xm + 1) }); } }
    }
    const stabOn = s.stabT > 0 && s.stabIdx === s.idx;
    const damp = s.damp * (stabOn ? ITEMS.stab.damp : 1);
    if (stabOn) s.stabT -= dt;
    const thAcc = -(PHYS.g / s.L) * Math.sin(s.th) - ((a + ap) / s.L) * Math.cos(s.th) - damp * s.thDot + (s.wind / s.L) * Math.cos(s.th);
    s.thDot += thAcc * dt; s.th += s.thDot * dt;
    if (Math.abs(s.th) > PHYS.thMax) { s.th = Math.sign(s.th) * PHYS.thMax; s.thDot *= -0.2; }
  }
  if (s.stabT > 0 && s.stabIdx !== s.idx) s.stabT = 0;

  /* 4) 약한 그립 (납 · 유리) — 자석 부품이 각도를 바꿈 */
  if (s.phase === 'CARRY' && s.cargo && s.cargo.slip) {
    const lim = s.cargo.slip + P.slipAdd;
    const slipped = Math.abs(s.th) > lim || (s.cargo.type === 'L' && Math.abs(s.thDot) > 1.65 * (1 + P.slipAdd * 2));
    if (slipped) { lose(s, 'slip', SCORE.slip); s.slips++; }
  }

  /* 자석 장 (자석 블록을 들고 있을 때 · 탑 블록을 밀고 당김 — 명세 8.2) */
  if (s.phase === 'CARRY' && s.cargo && s.cargo.field && s.nudge > 0) magnetField(s, dt);

  /* 바닥(트럭 들어옴 · 갑판 기우뚱 · 트럭 지나감 · 열차 덜컹) */
  stepBases(s, dt);
  if (s.phase === 'CARRY' || s.phase === 'SUPPLY') {
    s.aim = pickAim(s);
    const auto = cableLen(s.cargo.type, s, aimStack(s));
    if (s.hoistOn && inp.hoist && s.phase === 'CARRY') s.hoff = clamp(s.hoff + clamp(inp.hoist, -1, 1) * HOIST.speed * dt, -HOIST.up, HOIST.down * s.cargo.drop);
    const want = clamp(auto + s.hoff, s.P.lMin, s.P.lMax), rr = (s.hoistOn && s.grabbed ? Math.max(REEL, HOIST.speed) : REEL) * dt, dl = clamp(want - s.L, -rr, rr);
    /* 줄을 감고 풀 때 각운동량 보존: 줄이 당기는 힘은 매단 점을 향하므로 L²θ̇ 가 그대로 → θ̇ ∝ 1/L²
       (아래에서 풀고 양 끝에서 감으면 흔들림이 줄고, 반대면 커짐 — 그네 · variation.md 6절 표로 확인) */
    if (dl) { const L0 = s.L; s.L += dl; s.thDot *= (L0 / s.L) * (L0 / s.L); s.hoistWork = (s.hoistWork || 0) + Math.abs(dl); }
  }

  /* 5) 탑 기울기 · 6) 붕괴 — 자리마다 */
  if (s.balT > 0) s.balT -= dt;
  const extra = s.balT > 0 ? ITEMS.bal.margin : 0;
  let minM = Infinity;
  for (const st of s.stacks) {
    if (st.gone) continue;
    const wallTop = s.base.walls ? s.base.h + s.base.walls.h : 0;
    const m = towerMetrics(st.tower, extra, wallTop);
    st.phiC = m.phiC; st.minMargin = m.minMargin; minM = Math.min(minM, m.minMargin);
    if (m.collapsed) return collapse(s, 'margin', st);
    if (st.tower.length > 1) {
      const h = Math.max(m.hc - st.tower[0].h / 2, 40);
      let phiAcc = -(PHYS.g / h) * Math.sin(st.phi) - TOWER.slantDamp * st.phiDot + s.wind * TOWER.windTorqueK;
      if (s.base.rockA) phiAcc -= s.base.tiltK * (PHYS.g / h) * Math.sin(s.psi);
      if (s.base.kind === 'train' && s.train.ab) phiAcc -= s.base.jolt * (s.train.ab / h) * Math.cos(st.phi);
      if (s.balT > 0) phiAcc -= ITEMS.bal.k * st.phi + ITEMS.bal.c * st.phiDot;
      if (wallTop && m.hc < wallTop + 24) phiAcc -= 14 * st.phi + 7 * st.phiDot;   /* 벽 안 낮은 짐은 안 넘어짐 */
      st.phiDot += phiAcc * dt; st.phi += st.phiDot * dt;
      if (Math.abs(leanOf(s, st)) > m.phiC) return collapse(s, 'lean', st);
    }
  }
  s.minMargin = minM;

  /* 공급 (트럭이 아직 들어오는 중이면 기다림) */
  if (s.phase === 'SUPPLY' && s.phaseT >= SIM.supplySec && s.enterT <= 0) { s.phase = 'CARRY'; s.phaseT = 0; }

  /* 다음 차로 넘기기(출발 단추 · 봇은 send) */
  if (inp.send) sendVeh(s);

  /* 7) 릴리즈 — 자석을 쥐었다가 떼는 순간 (쥐기 전엔 기다려 줌 · 11초 예산은 쥔 뒤부터 · 결정 1) */
  if (s.phase === 'CARRY') {
    if (inp.hold) s.grabbed = true;
    if (s.grabbed) s.cargoT += dt; else s.waitT += dt;
    const forced = s.cargoT > SIM.budget;
    if ((s.grabbed && !inp.hold) || forced) release(s, forced);
  }

  /* 낙하 · 8) 착지 — 떨어지는 화물 아래 가장 먼저 닿는(가장 높은) 자리 */
  if (s.phase === 'FALL') {
    s.fvy += PHYS.g * dt; s.fvx += s.wind * dt;
    s.fx += s.fvx * dt; s.fy += s.fvy * dt; s.fallT += dt;
    const c = s.cargo;
    if (s.base.walls && !s.wallDone) wallCheck(s, c);
    let hit = null, hy = Infinity;
    /* 칸이 나뉜 차(짐칸 · 셀 가이드): 화물은 가장 가까운 칸으로만 — 옆 칸 탑 모서리에 걸려 빗나가지 않게 */
    let near = null;
    if (s.base.slots) { let nd = Infinity; for (const st of s.stacks) { if (st.gone) continue; const d = Math.abs(s.fx - st.px); if (d < nd) { nd = d; near = st; } } }
    for (const st of s.stacks) {
      if (st.gone || (near && st !== near && st.veh === near.veh)) continue;
      const top = towerTop(st.tower, st), tx = top.x + Math.sin(leanOf(s, st)) * top.h;
      const bedL = st.tower.length === 1 && s.base.slots;
      const reach = bedL ? (s.base.w / 2 + c.w / 2) * 0.98 : (top.w + c.w) / 2;
      const cx = bedL ? st.tower[0].x : tx;
      if (Math.abs(s.fx - cx) < reach && s.fy + c.h / 2 >= top.y && (top.y < hy - 0.5 || (Math.abs(top.y - hy) <= 0.5 && Math.abs(s.fx - st.px) < Math.abs(s.fx - hit.px)))) { hit = st; hy = top.y; }
    }
    if (hit) land(s, hit);
    else if (s.fallT > 4 || s.fy > WY.plat + 200) { lose(s, 'spill', SCORE.spill); s.spills++; }
  }

  if (s.phase === 'SETTLE' && s.phaseT > 0.35) next(s);

  if (!s.over && s.t >= s.def.limitSec) finish(s, 'time');
}

/* 무개차 옆벽 — 화물 바닥이 벽 윗면을 지나는 순간 한 번: 깨끗이 들어감 / 벽에 걸려 튕김 / 벽 너머로 떨어짐 */
function wallCheck(s, c) {
  const B = s.base, wy = WY.plat - (B.h + B.walls.h);
  if (s.fy + c.h / 2 < wy) return;
  s.wallDone = true;
  const half = B.walls.inW / 2;
  let car = null, bd = Infinity;
  for (const st of s.stacks) { if (st.gone) continue; const d = Math.abs(s.fx - st.tower[0].x); if (d < bd) { bd = d; car = st; } }
  if (!car || bd > half + c.w / 2 + 40) return;
  /* 이미 벽 위로 쌓인 칸이면 벽은 상관없음 */
  if (towerTop(car.tower, car).h > B.h + B.walls.h) return;
  const cx = car.tower[0].x, d = s.fx - cx, over = Math.abs(d) + c.w / 2 - half;
  if (over <= 0) return;
  if (Math.abs(d) > half - 4) { s.fx = cx + Math.sign(d) * (half + 14 + c.w / 2); s.fvx = Math.sign(d) * Math.max(80, Math.abs(s.fvx)); s.events.push({ k: 'wall', x: cx + Math.sign(d) * half, y: wy, out: true }); s.walls++; return; }
  s.fx -= Math.sign(d) * (over + 1); s.fvx = -Math.sign(d) * (40 + Math.abs(s.fvx) * 0.3); s.fvy *= 0.55;
  s.wallHit = true; s.walls++;
  s.events.push({ k: 'wall', x: cx + Math.sign(d) * half, y: wy });
}

function release(s, forced) {
  const c = s.cargo;
  s.wallHit = false; s.wallDone = false;
  s.fvx = s.v + s.L * s.thDot * Math.cos(s.th);
  s.fvy = -s.L * s.thDot * Math.sin(s.th);
  s.fx = s.x + s.L * Math.sin(s.th);
  s.fy = s.P.railY + s.L * Math.cos(s.th) + s.P.asm + c.h / 2;
  s.relTh = s.th / D2R; s.relForced = !!forced;
  s.phase = 'FALL'; s.phaseT = 0; s.fallT = 0;
  s.events.push({ k: 'release', forced: !!forced });
}

function land(s, st) {
  const c = s.cargo, top = towerTop(st.tower, st), B = s.base;
  const vrx = s.fvx - (st.vx || 0);
  const impact = s.wallHit && c.tol < Infinity ? Infinity : Math.hypot(s.fvy, vrx);   /* 유리 · 드럼이 벽에 걸리면 깨짐 */
  if (s.def.weather === 'rain') s.fx += vrx * WEATHER.rain.slide;   /* 젖은 바닥 — 옆으로 가던 만큼 미끄러짐 */
  const target = stackTarget(s, st);
  const lean = leanOf(s, st);
  /* 너그러움(1~2단계): 탑에 닿는 착지면 자리 한가운데 줄 쪽으로 끌어 줌 — 같은 쪽 어긋남이 쌓여 무너지지 않게
     자석이 '도와준' 느낌만 남고, 흔들림 · 정밀 판정은 그대로 */
  const as = s.def.assist || 0;
  if (as && Math.abs(s.fx - target) < (top.w + c.w) / 2) {
    const aim = st.px + Math.sin(lean) * top.h + ((s.dxs && s.dxs[s.idx]) || 0);
    s.fx -= (s.fx - aim) * as; s.assisted = (s.assisted || 0) + 1;
  }
  const e = s.fx - target, eStatic = s.fx - Math.sin(lean) * top.h - top.x;
  const L = { type: c.type, e, vx: vrx, th: s.relTh, impact, pin: false, gain: 0, combo: 0, x: s.fx, y: top.y, stack: s.stacks.indexOf(st), psi: s.psi };
  /* 1) 파손 */
  if (impact > c.tol) {
    if (c.type === 'D') {
      s.explodes++; s.score += SCORE.explode; s.combo = 0;
      const cut = Math.min(2, st.tower.length - 1); s.events.push({ k: 'explode', x: s.fx, y: top.y, cut, stack: s.stacks.indexOf(st), blocks: st.tower.slice(st.tower.length - cut) });
      st.tower.length -= cut; st.phiDot += 0.30;
    } else { s.breaks++; s.score += SCORE.break; s.combo = 0; s.events.push({ k: 'break', x: s.fx, y: top.y, type: c.type }); }
    L.result = c.type === 'D' ? 'explode' : 'break'; s.landings.push(L);
    return settle(s);
  }
  /* 탱크차 — 둥근 지붕에서 굴러떨어짐 */
  if (st.tank) {
    s.spills++; s.score += SCORE.spill; s.combo = 0;
    s.events.push({ k: 'spill', x: s.fx, y: top.y, tank: true }); L.result = 'spill'; s.landings.push(L);
    return settle(s);
  }
  /* 2) 오버행 — 빈 짐칸 자리는 짐칸 안이면 됨 */
  const onBed = st.tower.length === 1 && !!B.slots;
  const bed = st.tower[0];
  if (onBed ? Math.abs(s.fx - bed.x) + c.w / 2 > bed.w / 2 + c.w * 0.25 : Math.min(top.w, c.w) / 2 - Math.abs(eStatic) <= 0) {
    s.spills++; s.score += SCORE.spill; s.combo = 0;
    s.events.push({ k: 'spill', x: s.fx, y: top.y }); L.result = 'spill'; s.landings.push(L);
    return settle(s);
  }
  /* 3) 배치 → 높이 제한(트럭) → 무게 중심 → 붕괴 검사 */
  const bx = onBed ? s.fx - Math.sin(lean) * top.h : top.x + eStatic;
  if (B.limit && top.h - B.h + c.h > B.limit) {
    s.overs++; s.score += SCORE.over; s.combo = 0;
    s.events.push({ k: 'over', x: s.fx, y: top.y - c.h }); L.result = 'over'; s.landings.push(L);
    return settle(s);
  }
  /* 홈(트위스트록): 컨테이너가 홈 가까이면 딱 들어가 고정 */
  let lock = false, fx = bx;
  if (lockable(s, st, c.type)) {
    const gx = grooveX(s, st);
    if (Math.abs(bx - gx) <= B.groove.tol) { lock = true; fx = gx; }
  }
  if (onBed) st.px = fx;
  st.tower.push({ type: c.type, x: fx, w: c.w, h: c.h, m: c.m, b: top.h, rare: s.rares[s.idx], lock });
  s.delivered++;
  if (lock) { s.locks++; s.score += PENALTY.lock; s.events.push({ k: 'lock', x: fx, y: top.y - c.h }); }
  /* 적재 한도 — 넘으면 차가 내려앉음(감점 · 탑이 흔들림) */
  const V = vehOf(s, st), load = vehLoad(s, st.veh), ax = axleLoads(s, st.veh);
  let overload = false;
  if (ax && Math.max(ax.f, ax.r) > ax.max && !(V.axleOver)) {
    /* 평판 트레일러: 한쪽 축이 넘으면 그쪽이 내려앉음 */
    overload = true; V.sag = 1; V.over = true; V.axleOver = true; s.overloads++; s.score += PENALTY.overload; s.combo = 0;
    for (const o of s.stacks) if (o.veh === st.veh && o.tower.length > 1) o.phiDot += (ax.r > ax.f ? 0.5 : -0.5);
    s.events.push({ k: 'overload', x: fx, y: top.y - c.h, load: Math.round(Math.max(ax.f, ax.r)), ton: ax.max, axle: ax.r > ax.f ? '뒤축' : '앞축', stack: s.stacks.indexOf(st) });
  } else if (load > V.ton) {
    overload = true; V.sag = 1; V.over = true; s.overloads++; s.score += PENALTY.overload; s.combo = 0;
    for (const o of s.stacks) if (o.veh === st.veh && o.tower.length > 1) o.phiDot += (e >= 0 ? 0.55 : -0.55);
    s.events.push({ k: 'overload', x: fx, y: top.y - c.h, load, ton: V.ton, stack: s.stacks.indexOf(st) });
  }
  const mt = towerMetrics(st.tower);
  st.phiDot = clamp(st.phiDot + TOWER.leanImpulseK * c.m * impact * (e / 100) / (mt.M * Math.max(mt.hc, 60)), -2.4, 2.4);
  if (mt.collapsed) { L.result = 'place'; s.landings.push(L); return collapse(s, 'margin', st); }
  /* 4) 점수 */
  const pin = pinOk(s, e, vrx, s.relTh) && !s.relForced && !s.wallHit && !overload;
  if (pin) { s.combo++; s.precision++; if (B.rockA && Math.abs(s.psi) < 1 * D2R) s.levelPins++; } else s.combo = 0;
  s.maxCombo = Math.max(s.maxCombo, s.combo);
  const mult = 1 + PREC.comboStep * Math.min(s.combo, PREC.comboCap);
  let g = c.base * mult * (0.7 + 0.6 * Pq(e, vrx));
  if (pin) g += PREC.pinBonus * Math.min(s.combo, PREC.comboCap);
  if (s.rares[s.idx]) { g *= 2; s.rareDone++; }   /* 특대 화물(가끔 나옴 · 희소성) — 점수 2배 */
  g = Math.round(g); s.score += g;
  Object.assign(L, { pin, gain: g, combo: s.combo, result: 'place' }); s.landings.push(L);
  s.events.push({ k: 'land', pin, gain: g, combo: s.combo, x: fx, y: top.y - c.h, type: c.type, e, impact, stack: s.stacks.indexOf(st), rare: s.rares[s.idx], lock, wall: s.wallHit });
  /* 화차: 지금 칸이 차면 열차가 한 칸 움직임(덜컹) */
  if (B.kind === 'train' && st === s.stacks[s.train.cur] && stackCount(st) >= B.per && s.train.cur < s.stacks.length - 1) { s.train.shiftT = 0; s.events.push({ k: 'trainGo' }); }
  settle(s);
}

function lose(s, why, pts) {
  s.score += pts; s.combo = 0;
  s.events.push({ k: why, x: s.x + s.L * Math.sin(s.th), y: s.P.railY + s.L * Math.cos(s.th) });
  s.landings.push({ type: s.cargo.type, result: why });
  settle(s);
}
function settle(s) { s.phase = 'SETTLE'; s.phaseT = 0; }
function next(s) {
  s.idx++;
  if (s.idx >= s.queue.length) return finish(s, 'done');
  s.phase = 'RETURN'; s.phaseT = 0; s.cargo = CARGO[s.queue[s.idx]]; s.th = 0; s.thDot = 0;
  s.L = cableLen(s.cargo.type, s, aimStack(s));
}
function collapse(s, why, st) {
  s.collapsed = true; s.phase = 'COLLAPSE'; s.over = true; s.endWhy = why;
  s.events.push({ k: 'collapse', why, stack: s.stacks.indexOf(st) });
}
function finish(s, why) {
  if (s.over) return;
  s.over = true; s.phase = 'DONE'; s.endWhy = why;
  if (why === 'done' && s.delivered === s.queue.length && !s.breaks && !s.explodes && !s.slips && !s.spills && !s.overs && !s.overloads) s.score += SCORE.clean;
  if (why === 'done') s.score += Math.round(SCORE.timeBonus * Math.max(0, s.def.limitSec - s.t));
  s.events.push({ k: 'finish', why });
}

function magnetField(s, dt) {
  const mx = s.x + s.L * Math.sin(s.th), my = s.P.railY + s.L * Math.cos(s.th);
  const R = MAG.radius * s.P.fieldR;
  for (const st of s.stacks) for (let i = 1; i < st.tower.length; i++) {
    const b = st.tower[i]; if (b.type !== 'M') continue;
    const by = WY.plat - (b.b + b.h / 2);
    const d = Math.hypot(b.x - mx, by - my);
    if (d > R) continue;
    const acc = MAG.k * b.m / (d * d + MAG.c) * s.P.fieldR;
    if (acc < MAG.friction) continue;
    const v = Math.min(MAG.slideMax, acc * MAG.slideK);
    const dx = s.polarity * ((mx - b.x) / Math.max(d, 1)) * v * dt;
    const used = Math.min(Math.abs(dx), s.nudge);
    b.x += Math.sign(dx) * used; s.nudge -= used;
  }
}

/* 결과 요약 */
export function summary(s) {
  const total = s.queue.length, placed = s.delivered;
  const rate = placed ? s.precision / placed : 0;
  const clear = !s.collapsed && s.endWhy === 'done' && placed > 0 && (s.base.kind !== 'mover' || placed >= Math.ceil(total * 0.6));
  const stars = !clear ? 0 : rate >= 0.8 ? 3 : rate >= 0.6 ? 2 : 1;
  const incidents = s.breaks + s.explodes + s.slips + s.spills + s.overs + s.overloads;
  const grade = s.collapsed ? 'D' : !clear || incidents >= 3 ? 'C' : rate >= 0.8 && !incidents ? 'S' : rate >= 0.6 && !s.breaks ? 'A' : 'B';
  return { stage: s.def.id, key: s.def.key, score: s.score, delivered: placed, total, precision: s.precision, rate, breaks: s.breaks, explodes: s.explodes, slips: s.slips, spills: s.spills, overs: s.overs, collapsed: s.collapsed, why: s.endWhy, sec: +s.t.toFixed(1), maxCombo: s.maxCombo, levelPins: s.levelPins, stars, grade, clear, items: s.stabUsed + s.balUsed, rare: s.rareDone || 0, overloads: s.overloads, locks: s.locks, looses: s.looses, walls: s.walls, heel: +(Math.abs(s.roll) / D2R).toFixed(1) };
}
