/* 자석 크레인 — 물리 · 판정 (화면 없음 · 게임과 봇이 같은 함수를 씀)
   명세 spec_v1 4~10장 상수를 그대로 옮김. 좌표: 가상 1080 × 1920 (y 아래로 증가) · 탑 높이는 기초 바닥 = 0, 위로 증가
   화면 y = PLAT - 높이 (PLAT 1640 · 기초 슬래브 1600~1640) — 명세 19.1 케이블 길이표(1026u @0단)와 맞춘 기준
   한 스텝 = 1/120초 고정. 렌더 · 프레임과 무관 */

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
};
export const PREC = { eMax: 20, vxMax: 140, thMax: 5, eNorm: 48, vxNorm: 340, comboCap: 8, comboStep: 0.25, pinBonus: 40 };
export const SCORE = { break: -150, explode: -350, slip: -200, spill: -120, clean: 500, timeBonus: 4 };
export const FOUND = { type: 'F', x: 540, w: 220, h: 40, m: 300, b: 0 };   /* 기초 질량 300 — 명세 19.2 의 M · hc 값으로 역산 */

/* 훈련 1~3 (명세 10.3 · 회색 시제품 범위) — 바람 주기는 10.5 규칙(1.9~3.9초 금지) 안 */
export const STAGES = [
  { id: 1, name: '첫 화물', teach: '매달린 화물은 스스로 멈추지 않아요', cargos: ['S', 'S', 'S'], wind: null, supplyX: 200, limitSec: 70 },
  { id: 2, name: '멈추는 법', teach: '미리 줄여서 조용히 도착해요', cargos: ['S', 'S', 'S', 'S', 'S'], wind: { a: 50, ta: 6.5, b: 25, tb: 1.1 }, supplyX: 200, limitSec: 70 },
  { id: 3, name: '정밀', teach: '흔들림이 멎을 때 놓아요 — 유리는 세게 닿으면 깨져요', cargos: ['S', 'G', 'S', 'G'], wind: null, supplyX: 200, limitSec: 70 },
];

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* 단추 가속 곡선(시험 선택지 · 기본 꺼짐 · ?nudge=1) — 누른 첫 순간 1/4 힘, 0.4초에 걸쳐 최대로
   엄지 봇 실측으론 명세 그대로(최대 가속)도 1~3단계 정밀이 나와서 기본은 명세값. 폰에서 '톡'이 거칠다고 느끼면 켜 봄 */
export const NUDGE = { start: 0.25, rampSec: 0.4 };
export const btnAcc = (dir, heldSec) => dir * PHYS.aMax * Math.min(1, NUDGE.start + (1 - NUDGE.start) * heldSec / NUDGE.rampSec);

/* ── 탑 ── */
export function towerTop(tower) { const t = tower[tower.length - 1]; return { x: t.x, h: t.b + t.h, w: t.w, y: WY.plat - (t.b + t.h) }; }

/* 관절(이음면)별 무게 중심 판정 — 명세 6.3 · 12.5 (붕괴의 유일한 진실) */
export function towerMetrics(tower) {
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
    let chalf = Math.max(0, (cr - cl) / 2);
    if (hi.type === 'M') chalf += TOWER.magnetStick;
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

export function windAt(stage, t) {
  const w = stage.wind; if (!w) return 0;
  return w.a * Math.sin(2 * Math.PI * t / w.ta) + w.b * Math.sin(2 * Math.PI * t / w.tb + 0.7);
}

export function cableLen(type, tower) {
  const c = CARGO[type], top = towerTop(tower);
  return clamp((top.y - c.drop) - WY.rail - (PHYS.asm + c.h), PHYS.lMin, PHYS.lMax);
}

/* ── 판 만들기 ── */
export function newState(stageIdx, opt = {}) {
  const stage = STAGES[stageIdx];
  const s = {
    stageIdx, stage, t: 0, tick: 0, phase: 'SUPPLY', phaseT: 0, cargoT: 0,
    x: stage.supplyX, v: 0, L: 600, th: 0, thDot: 0, a: 0,
    queue: stage.cargos.slice(), idx: 0, cargo: null, grabbed: false, relTh: 0,
    fx: 0, fy: 0, fvx: 0, fvy: 0, fallT: 0,
    tower: [{ ...FOUND }], phi: 0, phiDot: 0, phiC: Math.PI / 3, minMargin: Infinity,
    score: 0, combo: 0, maxCombo: 0, delivered: 0, precision: 0,
    breaks: 0, explodes: 0, slips: 0, spills: 0, wind: 0,
    landings: [], events: [], over: false, collapsed: false, endWhy: '',
    damp: PHYS.pendDamp * (opt.dampMul || 1), polarity: 1, nudge: MAG.budget,
  };
  loadCargo(s);
  return s;
}

function loadCargo(s) {
  const type = s.queue[s.idx];
  s.cargo = type ? CARGO[type] : null;
  s.grabbed = false; s.cargoT = 0; s.nudge = MAG.budget;
  if (!type) return;
  s.L = cableLen(type, s.tower); s.th = 0; s.thDot = 0;
  s.phase = 'SUPPLY'; s.phaseT = 0;
  s.events.push({ k: 'supply', type });
}

/* 지금 놓으면 어디에 떨어지나 — 명세 12.4 predictLandingX (착지 예측 마커 · 봇이 같은 식을 씀) */
export function predict(s) {
  const c = s.cargo; if (!c) return null;
  const bx = s.x + s.L * Math.sin(s.th), by = WY.rail + s.L * Math.cos(s.th) + PHYS.asm + c.h / 2;
  const top = towerTop(s.tower);
  const h = top.y - (by + c.h / 2);
  const vx = s.v + s.L * s.thDot * Math.cos(s.th), vy0 = -s.L * s.thDot * Math.sin(s.th);
  const tt = h > 0 ? (-vy0 + Math.sqrt(vy0 * vy0 + 2 * PHYS.g * h)) / PHYS.g : 0;
  const x = bx + vx * tt + 0.5 * s.wind * tt * tt;
  const vyl = vy0 + PHYS.g * tt, vxl = vx + s.wind * tt;
  const target = top.x + Math.sin(s.phi) * top.h;
  return { x, vx: vxl, impact: Math.hypot(vyl, vxl), e: x - target, target, thDeg: s.th / D2R };
}

const isPin = (e, vx, thDeg) => Math.abs(e) <= PREC.eMax && Math.abs(vx) <= PREC.vxMax && Math.abs(thDeg) <= PREC.thMax;
const Pq = (e, vx) => 0.5 * Math.max(0, 1 - Math.abs(e) / PREC.eNorm) + 0.5 * Math.max(0, 1 - Math.abs(vx) / PREC.vxNorm);

/* ── 한 스텝 (명세 4.3 순서) ── inp = { move: -1..1, hold: bool, acc?: 직접 가속(봇) } */
export function step(s, inp) {
  if (s.over) return;
  const dt = SIM.dt;
  s.tick++; s.t += dt; s.phaseT += dt;
  s.wind = windAt(s.stage, s.t);

  /* 1) 입력 → 가속 */
  let a = 0;
  if (s.phase === 'CARRY') a = inp.acc != null ? inp.acc : clamp(inp.move || 0, -1, 1) * PHYS.aMax;
  if (s.phase === 'RETURN') {
    const dx = s.stage.supplyX - s.x, sp = SIM.returnSpeed * dt;
    if (Math.abs(dx) <= sp) { s.x = s.stage.supplyX; s.v = 0; loadCargo(s); } else { s.x += Math.sign(dx) * sp; s.v = 0; }
  }
  s.a = a;

  /* 2) 트롤리 · 3) 진자 (화물이 매달렸을 때만) */
  if (s.phase === 'CARRY' || s.phase === 'SUPPLY') {
    s.v += a * dt; s.v -= s.v * PHYS.drag * dt;
    s.v = clamp(s.v, -PHYS.vMax, PHYS.vMax);
    s.x += s.v * dt;
    if (s.x < WY.railMin) { s.x = WY.railMin; s.v = Math.max(0, s.v) * -0.15; }
    if (s.x > WY.railMax) { s.x = WY.railMax; s.v = Math.min(0, s.v) * -0.15; }
    const thAcc = -(PHYS.g / s.L) * Math.sin(s.th) - (a / s.L) * Math.cos(s.th) - s.damp * s.thDot + (s.wind / s.L) * Math.cos(s.th);
    s.thDot += thAcc * dt; s.th += s.thDot * dt;
    if (Math.abs(s.th) > PHYS.thMax) { s.th = Math.sign(s.th) * PHYS.thMax; s.thDot *= -0.2; }
  }

  /* 4) 약한 그립 (납 · 유리) */
  if (s.phase === 'CARRY' && s.cargo && s.cargo.slip) {
    const slipped = Math.abs(s.th) > s.cargo.slip || (s.cargo.type === 'L' && Math.abs(s.thDot) > 1.65);
    if (slipped) { lose(s, 'slip', SCORE.slip); s.slips++; }
  }

  /* 자석 장 (자석 블록을 들고 있을 때 · 탑 블록을 밀고 당김 — 명세 8.2) */
  if (s.phase === 'CARRY' && s.cargo && s.cargo.field && s.nudge > 0) magnetField(s, dt);

  /* 5) 탑 기울기 · 6) 붕괴 */
  const m = towerMetrics(s.tower);
  s.phiC = m.phiC; s.minMargin = m.minMargin;
  if (m.collapsed) return collapse(s, 'margin');
  if (s.tower.length > 1) {
    const h = Math.max(m.hc, 40);
    const phiAcc = -(PHYS.g / h) * Math.sin(s.phi) - TOWER.slantDamp * s.phiDot + s.wind * TOWER.windTorqueK;
    s.phiDot += phiAcc * dt; s.phi += s.phiDot * dt;
    if (Math.abs(s.phi) > m.phiC) return collapse(s, 'lean');
  }

  /* 공급 */
  if (s.phase === 'SUPPLY' && s.phaseT >= SIM.supplySec) { s.phase = 'CARRY'; s.phaseT = 0; }

  /* 7) 릴리즈 — 자석을 쥐었다가 떼는 순간 (쥐기 전엔 매달린 채 기다려 줌 · 명세 3.3 '패널티 없는 재공급'을 단순화) */
  if (s.phase === 'CARRY') {
    s.cargoT += dt;
    if (inp.hold) s.grabbed = true;
    const forced = s.cargoT > SIM.budget;
    if ((s.grabbed && !inp.hold) || forced) release(s, forced);
  }

  /* 낙하 · 8) 착지 */
  if (s.phase === 'FALL') {
    s.fvy += PHYS.g * dt; s.fvx += s.wind * dt;
    s.fx += s.fvx * dt; s.fy += s.fvy * dt; s.fallT += dt;
    const top = towerTop(s.tower), c = s.cargo;
    if (s.fy + c.h / 2 >= top.y) land(s);
    else if (s.fallT > 4 || s.fy > WY.plat + 200) { lose(s, 'spill', SCORE.spill); s.spills++; }
  }

  if (s.phase === 'SETTLE' && s.phaseT > 0.35) next(s);

  if (!s.over && s.t >= s.stage.limitSec) finish(s, 'time');
}

function release(s, forced) {
  const c = s.cargo;
  s.fvx = s.v + s.L * s.thDot * Math.cos(s.th);
  s.fvy = -s.L * s.thDot * Math.sin(s.th);
  s.fx = s.x + s.L * Math.sin(s.th);
  s.fy = WY.rail + s.L * Math.cos(s.th) + PHYS.asm + c.h / 2;
  s.relTh = s.th / D2R; s.relForced = !!forced;
  s.phase = 'FALL'; s.phaseT = 0; s.fallT = 0;
  s.events.push({ k: 'release', forced: !!forced });
}

function land(s) {
  const c = s.cargo, top = towerTop(s.tower);
  const impact = Math.hypot(s.fvy, s.fvx);
  const target = top.x + Math.sin(s.phi) * top.h;
  const e = s.fx - target, eStatic = s.fx - Math.sin(s.phi) * top.h - top.x;
  const L = { type: c.type, e, vx: s.fvx, th: s.relTh, impact, pin: false, gain: 0, combo: 0, x: s.fx, y: top.y };
  /* 1) 파손 */
  if (impact > c.tol) {
    if (c.type === 'D') {
      s.explodes++; s.score += SCORE.explode; s.combo = 0;
      const cut = Math.min(2, s.tower.length - 1); s.tower.length -= cut; s.phiDot += 0.30;
      s.events.push({ k: 'explode', x: s.fx, y: top.y, cut });
    } else { s.breaks++; s.score += SCORE.break; s.combo = 0; s.events.push({ k: 'break', x: s.fx, y: top.y, type: c.type }); }
    L.result = c.type === 'D' ? 'explode' : 'break'; s.landings.push(L);
    return settle(s);
  }
  /* 2) 오버행 */
  if (Math.min(top.w, c.w) / 2 - Math.abs(eStatic) <= 0) {
    s.spills++; s.score += SCORE.spill; s.combo = 0;
    s.events.push({ k: 'spill', x: s.fx, y: top.y }); L.result = 'spill'; s.landings.push(L);
    return settle(s);
  }
  /* 3) 배치 → 무게 중심 → 붕괴 검사 */
  s.tower.push({ type: c.type, x: top.x + eStatic, w: c.w, h: c.h, m: c.m, b: top.h });
  s.delivered++;
  const mt = towerMetrics(s.tower);
  s.phiDot = clamp(s.phiDot + TOWER.leanImpulseK * c.m * impact * (e / 100) / (mt.M * Math.max(mt.hc, 60)), -2.4, 2.4);
  if (mt.collapsed) { L.result = 'place'; s.landings.push(L); return collapse(s, 'margin'); }
  /* 4) 점수 */
  const pin = isPin(e, s.fvx, s.relTh) && !s.relForced;
  if (pin) { s.combo++; s.precision++; } else s.combo = 0;
  s.maxCombo = Math.max(s.maxCombo, s.combo);
  const mult = 1 + PREC.comboStep * Math.min(s.combo, PREC.comboCap);
  let g = c.base * mult * (0.7 + 0.6 * Pq(e, s.fvx));
  if (pin) g += PREC.pinBonus * Math.min(s.combo, PREC.comboCap);
  g = Math.round(g); s.score += g;
  Object.assign(L, { pin, gain: g, combo: s.combo, result: 'place' }); s.landings.push(L);
  s.events.push({ k: 'land', pin, gain: g, combo: s.combo, x: s.fx, y: top.y - c.h, type: c.type, e, impact });
  settle(s);
}

function lose(s, why, pts) {
  s.score += pts; s.combo = 0;
  s.events.push({ k: why, x: s.x + s.L * Math.sin(s.th), y: WY.rail + s.L * Math.cos(s.th) });
  s.landings.push({ type: s.cargo.type, result: why });
  settle(s);
}
function settle(s) { s.phase = 'SETTLE'; s.phaseT = 0; }
function next(s) {
  s.idx++;
  if (s.idx >= s.queue.length) return finish(s, 'done');
  s.phase = 'RETURN'; s.phaseT = 0; s.cargo = CARGO[s.queue[s.idx]]; s.th = 0; s.thDot = 0;
  s.L = cableLen(s.cargo.type, s.tower);
}
function collapse(s, why) {
  s.collapsed = true; s.phase = 'COLLAPSE'; s.over = true; s.endWhy = why;
  s.events.push({ k: 'collapse', why });
}
function finish(s, why) {
  if (s.over) return;
  s.over = true; s.phase = 'DONE'; s.endWhy = why;
  const total = s.queue.length;
  if (why === 'done' && s.delivered === total && !s.breaks && !s.explodes && !s.slips && !s.spills) s.score += SCORE.clean;
  if (why === 'done') s.score += Math.round(SCORE.timeBonus * Math.max(0, s.stage.limitSec - s.t));
  s.events.push({ k: 'finish', why });
}

function magnetField(s, dt) {
  const mx = s.x + s.L * Math.sin(s.th), my = WY.rail + s.L * Math.cos(s.th);
  for (let i = 1; i < s.tower.length; i++) {
    const b = s.tower[i]; if (b.type !== 'M') continue;
    const by = WY.plat - (b.b + b.h / 2);
    const d = Math.hypot(b.x - mx, by - my);
    if (d > MAG.radius) continue;
    const acc = MAG.k * b.m / (d * d + MAG.c);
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
  const clear = !s.collapsed && s.endWhy === 'done' && placed > 0;
  const stars = !clear ? 0 : rate >= 0.8 ? 3 : rate >= 0.6 ? 2 : 1;
  const incidents = s.breaks + s.explodes + s.slips + s.spills;
  const grade = s.collapsed ? 'D' : !clear || incidents >= 3 ? 'C' : rate >= 0.8 && !incidents ? 'S' : rate >= 0.6 && !s.breaks ? 'A' : 'B';
  return { stage: s.stage.id, score: s.score, delivered: placed, total, precision: s.precision, rate, breaks: s.breaks, explodes: s.explodes, slips: s.slips, spills: s.spills, collapsed: s.collapsed, why: s.endWhy, sec: +s.t.toFixed(1), maxCombo: s.maxCombo, stars, grade, clear };
}
