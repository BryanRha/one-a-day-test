/* 참조 컨트롤러 — 명세 10.4 (안티스웨이 + 위치 서보 + 적분 · 게임과 같은 스텝)
   검증 봇 · (나중에) '자력 안정화' 아이템이 같은 코드를 씀. 일부러 완벽하지 않음
   정책 셋(명세 19.4 대조): ref · sloppy(화물은 보지만 대충) · naive(진자를 안 보고 트롤리만) */
import { PHYS, SIM, CARGO, WEATHER, clamp, predict, targetX, btnAcc, aimStack, stackTarget, towerTop, canSend, willOverload, gustIn, precOf, lockable, axleLoads, WY } from './sim.js?v=2fd1a3c10f';

/* 지금 놓으면 안 되는 때(바닥이 움직이는 중 · 갑판이 많이 기욺) — 봇과 화면 안내가 같은 기준 */
export function baseBusy(s, deckTol = 1.3) {
  if (s.train && s.train.shiftT >= 0) return true;
  if (s.dep || s.enterT > 0) return true;
  /* 배: 출렁임만 봄(짐 무게로 기운 것은 기다려도 안 바뀜) */
  if (s.base.kind === 'deck' && Math.abs(s.rock) > deckTol * Math.PI / 180) return true;
  /* 강풍: 돌풍 중이거나 곧 옴(예보 깃발) */
  if (s.def.weather === 'gale' && gustIn(s.def, s.t) < 1.0) return true;
  return false;
}

/* 다음 차로 넘길까(출발) — 지금 차에 이 화물을 실으면 넘침(톤 · 높이 · 칸) */
export function wantSend(s) {
  if (!s.cargo || !canSend(s)) return false;
  const B = s.base, c = s.cargo;
  const mine = B.kind === 'truck' ? s.stacks.filter((st) => st.veh === s.vehCur && !st.gone) : [s.stacks[s.train.cur]];
  const tank = mine.some((st) => st.tank);
  return tank || mine.every((st) => willOverload(s, st, c.type) || stackCount(st) >= (st.cap || 99) || (B.limit && towerTop(st.tower, st).h - B.h + c.h > B.limit));
}
const stackCount = (st) => st.tower.length - 1;

/* 겨냥할 자리 — 기울어지는 배는 무게가 가벼운 쪽(사람도 배가 기운 걸 보고 고름) · 나머지는 화면 마커 자리 */
export function botStack(s) {
  const B = s.base;
  if (B.axle && s.cargo) {
    /* 평판 트레일러: 앞뒤 축이 고르게 되는 칸(사람도 무거운 건 가운데로) */
    let best = null, bv = Infinity;
    for (const st of s.stacks) { if (st.gone || st.leaving || st.veh !== s.vehCur) continue; const a = axleLoads(s, st.veh, { x: st.px, type: s.cargo.type }); const v = Math.max(a.f, a.r) + 0.02 * towerTop(st.tower, st).h; if (v < bv) { bv = v; best = st; } }
    return best || aimStack(s);
  }
  if (B.roll && s.cargo) {
    const bed = s.stacks[0].tower[0]; let mom = 0;
    for (const st of s.stacks) for (let i = 1; i < st.tower.length; i++) mom += st.tower[i].m * (st.tower[i].x - bed.x);
    let best = null, bv = Infinity;
    for (const st of s.stacks) { if (st.gone) continue; const v = Math.abs(mom + s.cargo.m * (st.px - bed.x)) + 0.3 * towerTop(st.tower, st).h * s.cargo.m; if (v < bv) { bv = v; best = st; } }
    return best || aimStack(s);
  }
  return aimStack(s);
}
const botTarget = (s, lead = 0) => { const st = botStack(s); return st === aimStack(s) ? targetX(s, lead) : stackTarget(s, st, lead); };

const REF = { kp: 2.20, kw: 0.45, ki: 0.70, tau: 0.14 };

/* 엄지 정책 — 사람 손 흉내: 단추만(◀ · ▶ · 뗌 = 가속 ±최대 또는 0) · 0.1초마다 판단 · 본 것에 0.15초 늦게 반응
   '마커가 초록이면 뗀다'만 앎 (참조 컨트롤러의 연속 가속 · 적분 없음) — 사람 손으로 정밀이 나오나 보는 대리 시험 */
export function createThumb(opt = {}) {
  const lag = Math.round((opt.lag ?? 0.15) / SIM.dt), every = Math.round((opt.every ?? 0.1) / SIM.dt);
  const ramp = opt.ramp !== false;
  const think = !opt.noThink;   /* noThink: 톤 · 배 기울기를 안 보는 손(마커만 봄) — 차종 비교표용 */
  const hist = []; let move = 0, heldT = 0, k = 0;
  const seen0 = () => hist.length && hist[0].tv && !move;
  return function thumb(s) {
    if (s.phase !== 'CARRY' || !s.cargo) { hist.length = 0; move = 0; heldT = 0; return { move: 0, hold: true }; }
    { const p = predict(s); hist.push({ p, x: s.x, bob: s.x + s.L * Math.sin(s.th), v: s.v, swing: s.L * s.thDot, target: think ? botTarget(s) : targetX(s), onAim: !think || botStack(s) === aimStack(s), tv: aimStack(s).vx || 0, busy: baseBusy(s, opt.deckTol ?? 1.6) }); }
    if (think && wantSend(s)) return { move: 0, hold: true, send: true };
    if (s.def.weather === 'fog') { const h = hist[hist.length - 1]; if (Math.abs(h.target - h.bob) > WEATHER.fog.see) { h.target = h.bob + Math.sign(540 - h.bob || 1) * Math.min(260, Math.abs(540 - h.bob)) * 0.6 + (h.tv ? 0 : 0); h.p = { ...h.p, e: 999 }; } }
    if (hist.length > lag + 1) hist.shift();
    if (k++ % every === 0) {
      const seen = hist[0];
      const tolOk = seen.p.impact < (s.cargo.tol || 1e9) * 0.97;
      const fits = !seen.p.over && !seen.p.tank && seen.onAim && (!think || !seen.p.heavy || !canSend(s));
      const wet = s.def.weather === 'rain' ? WEATHER.rain.vxK : 1;
      const eOk = lockable(s, aimStack(s), s.cargo.type) ? 10 : 12;   /* 홈: 마커가 금색일 때(더 정확히) */
      if (Math.abs(seen.p.e) <= eOk && Math.abs(seen.p.vx) <= 110 * wet && Math.abs(seen.p.thDeg) <= 4 && tolOk && fits && !seen.busy) return { move: seen.tv ? Math.sign(seen.tv) * 0 : 0, hold: false };
      /* 급한 손(결정 2 시험): 마커가 목표 근처(hasty u)로 지나가는 순간 흔들림과 상관없이 뗌 */
      if (opt.hasty && seen.onAim && Math.abs(seen.p.e) <= opt.hasty && s.cargoT > 0.5) return { move: 0, hold: false };
      /* 사람 방식: 트롤리를 목표 위로 데려가 세우고 → 출렁임이 잦아들길 기다림 → 화물이 어긋났으면 살짝 톡 → 초록이면 뗌 */
      const dxT = seen.target - seen.x, dxB = seen.target - seen.bob, nm0 = move, rv = seen.v - seen.tv;
      if (Math.abs(dxT) > 70) { const want = seen.tv + Math.sign(dxT) * Math.min(opt.cruise || 260, Math.abs(dxT) * 1.2); move = want - seen.v > 40 ? 1 : want - seen.v < -40 ? -1 : 0; }
      else if (Math.abs(rv) > 35) move = -Math.sign(rv);
      else if (Math.abs(dxB) > 10 && Math.abs(seen.swing) < 70) move = Math.sign(dxB);
      else move = 0;
      if (move !== nm0) heldT = 0;
    }
    if (move) heldT += SIM.dt;
    /* 움직이는 목표를 따라갈 때는 마찰만큼 계속 밀어 줌(사람은 단추를 톡톡) */
    const keep = seen0() ? clamp(hist[0].tv * PHYS.drag, -s.P.aMax, s.P.aMax) : 0;
    return { acc: move ? (ramp ? btnAcc(move, heldT, s.P.aMax) : move * s.P.aMax) : keep, hold: true };
  };
}

export function createPilot(policy = 'ref', opt = {}) {
  let ii = 0, lastIdx = -1, aimNoise = 0;
  const rnd = opt.rnd || Math.random;
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return function pilot(s) {
    if (s.phase !== 'CARRY' || !s.cargo) return { move: 0, hold: s.phase === 'SUPPLY' };
    if (s.idx !== lastIdx) { lastIdx = s.idx; ii = 0; aimNoise = (opt.sigmaE || 0) * gauss(); }
    if (wantSend(s)) return { move: 0, hold: true, send: true };
    const p = predict(s);
    const P = s.P, tv = aimStack(s).vx || 0;
    const onAim = botStack(s) === aimStack(s);
    const target = botTarget(s) + aimNoise;
    if (policy === 'naive') {
      const a = clamp((clamp(tv + 2.2 * (target - s.x), -P.vMax, P.vMax) - s.v) / 0.14 + tv * PHYS.drag, -P.aMax, P.aMax);
      const go = Math.abs(target - s.x) < 6 && Math.abs(s.v - tv) < 40;
      return { acc: a, hold: !go };
    }
    const xb = s.x + s.L * Math.sin(s.th);
    ii = clamp(ii + (target - xb) * SIM.dt, -250, 250);
    const vDes = clamp(tv + REF.kp * (target - s.x) - REF.kw * (s.L * s.thDot) + REF.ki * ii, -P.vMax, P.vMax);
    let a = (vDes - s.v) / REF.tau + tv * PHYS.drag;
    if (s.cargo.slip) { const lim = 0.45 * PHYS.g * Math.tan(s.cargo.slip); a = clamp(a, -lim, lim); }
    a = clamp(a, -P.aMax, P.aMax);
    let go;
    const wet = s.def.weather === 'rain' ? WEATHER.rain.vxK : 1;
    const busy = baseBusy(s, 1.6) || p.over || p.tank || !onAim || (p.heavy && canSend(s));
    if (policy === 'sloppy') go = !busy && s.cargoT > 0.4 && Math.abs(p.e) < 45 && Math.abs(p.vx) < 300 && p.impact < (s.cargo.tol || 1e9);
    else {
      const thTol = (opt.sigmaTh || 0) * Math.abs(gauss());
      go = !busy && s.cargoT > 0.3 && Math.abs(p.e) < 7 && Math.abs(p.thDeg) < 2 + thTol && Math.abs(p.vx) < 70 * wet && p.impact < (s.cargo.tol || 1e9) * 0.97;
    }
    return { acc: a, hold: !go };
  };
}

/* 감아올리기 손(variation.md 6절) — 흔들림 위상을 보고: 가장 아래(빠를 때)는 풀고 · 양 끝(멈칫할 때)은 감음 → 흔들림이 줄어듦
   pump: true 면 반대(그네 키우기 — 물리 확인용) · 흔들림이 min° 아래면 안 건드림 */
export function hoistHand(s, opt = {}) {
  if (!s.hoistOn || s.phase !== 'CARRY' || !s.grabbed) return 0;
  const w = s.thDot * Math.sqrt(s.L / PHYS.g), A = Math.hypot(s.th, w);
  if (A < (opt.min ?? 1.2) * Math.PI / 180) return 0;
  const dir = opt.pump ? -1 : 1, c = opt.center ?? -120, span = opt.span ?? 160;
  /* 사람도 먼저 조금 감아 올려 '풀 여유'를 만든 뒤 그 둘레에서 풀고 감음 */
  if (Math.abs(s.th) < 0.42 * A) return s.hoff < c + span ? dir : 0;      /* 아래 → 풀기 */
  if (Math.abs(w) < 0.42 * A) return s.hoff > c - span ? -dir : 0;        /* 양 끝 → 감기 */
  return 0;
}
