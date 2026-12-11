/* 참조 컨트롤러 — 명세 10.4 (안티스웨이 + 위치 서보 + 적분 · 게임과 같은 스텝)
   검증 봇 · (나중에) '자력 안정화' 아이템이 같은 코드를 씀. 일부러 완벽하지 않음
   정책 셋(명세 19.4 대조): ref · sloppy(화물은 보지만 대충) · naive(진자를 안 보고 트롤리만) */
import { PHYS, SIM, clamp, predict, targetX, btnAcc, aimStack } from './sim.js?v=21538e0cb1';

/* 지금 놓으면 안 되는 때(바닥이 움직이는 중 · 갑판이 많이 기욺) — 봇과 화면 안내가 같은 기준 */
export function baseBusy(s, deckTol = 1.3) {
  if (s.train && s.train.shiftT >= 0) return true;
  if (s.base.kind === 'deck' && Math.abs(s.psi) > deckTol * Math.PI / 180) return true;
  return false;
}

const REF = { kp: 2.20, kw: 0.45, ki: 0.70, tau: 0.14 };

/* 엄지 정책 — 사람 손 흉내: 단추만(◀ · ▶ · 뗌 = 가속 ±최대 또는 0) · 0.1초마다 판단 · 본 것에 0.15초 늦게 반응
   '마커가 초록이면 뗀다'만 앎 (참조 컨트롤러의 연속 가속 · 적분 없음) — 사람 손으로 정밀이 나오나 보는 대리 시험 */
export function createThumb(opt = {}) {
  const lag = Math.round((opt.lag ?? 0.15) / SIM.dt), every = Math.round((opt.every ?? 0.1) / SIM.dt);
  const ramp = opt.ramp !== false;
  const hist = []; let move = 0, heldT = 0, k = 0;
  const seen0 = () => hist.length && hist[0].tv && !move;
  return function thumb(s) {
    if (s.phase !== 'CARRY' || !s.cargo) { hist.length = 0; move = 0; heldT = 0; return { move: 0, hold: true }; }
    { const p = predict(s); hist.push({ p, x: s.x, bob: s.x + s.L * Math.sin(s.th), v: s.v, swing: s.L * s.thDot, target: targetX(s), tv: aimStack(s).vx || 0, busy: baseBusy(s, opt.deckTol ?? 1.6) }); }
    if (hist.length > lag + 1) hist.shift();
    if (k++ % every === 0) {
      const seen = hist[0];
      const tolOk = seen.p.impact < (s.cargo.tol || 1e9) * 0.97;
      const fits = !seen.p.over;
      if (Math.abs(seen.p.e) <= 12 && Math.abs(seen.p.vx) <= 110 && Math.abs(seen.p.thDeg) <= 4 && tolOk && fits && !seen.busy) return { move: seen.tv ? Math.sign(seen.tv) * 0 : 0, hold: false };
      /* 급한 손(결정 2 시험): 마커가 목표 근처(hasty u)로 지나가는 순간 흔들림과 상관없이 뗌 */
      if (opt.hasty && Math.abs(seen.p.e) <= opt.hasty && s.cargoT > 0.5) return { move: 0, hold: false };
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
    const p = predict(s);
    const P = s.P, tv = aimStack(s).vx || 0;
    const target = targetX(s) + aimNoise;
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
    const busy = baseBusy(s, 1.6) || p.over;
    if (policy === 'sloppy') go = !busy && s.cargoT > 0.4 && Math.abs(p.e) < 45 && Math.abs(p.vx) < 300 && p.impact < (s.cargo.tol || 1e9);
    else {
      const thTol = (opt.sigmaTh || 0) * Math.abs(gauss());
      go = !busy && s.cargoT > 0.3 && Math.abs(p.e) < 7 && Math.abs(p.thDeg) < 2 + thTol && Math.abs(p.vx) < 70 && p.impact < (s.cargo.tol || 1e9) * 0.97;
    }
    return { acc: a, hold: !go };
  };
}
