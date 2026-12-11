/* 참조 컨트롤러 — 명세 10.4 (안티스웨이 + 위치 서보 + 적분 · 게임과 같은 스텝)
   검증 봇 · (나중에) '자력 안정화' 아이템이 같은 코드를 씀. 일부러 완벽하지 않음
   정책 셋(명세 19.4 대조): ref · sloppy(화물은 보지만 대충) · naive(진자를 안 보고 트롤리만) */
import { PHYS, SIM, clamp, predict, towerTop, btnAcc } from './sim.js?v=0da858f600';

const REF = { kp: 2.20, kw: 0.45, ki: 0.70, tau: 0.14 };

/* 엄지 정책 — 사람 손 흉내: 단추만(◀ · ▶ · 뗌 = 가속 ±최대 또는 0) · 0.1초마다 판단 · 본 것에 0.15초 늦게 반응
   '마커가 초록이면 뗀다'만 앎 (참조 컨트롤러의 연속 가속 · 적분 없음) — 사람 손으로 정밀이 나오나 보는 대리 시험 */
export function createThumb(opt = {}) {
  const lag = Math.round((opt.lag ?? 0.15) / SIM.dt), every = Math.round((opt.every ?? 0.1) / SIM.dt);
  const ramp = opt.ramp !== false;
  const hist = []; let move = 0, heldT = 0, k = 0;
  return function thumb(s) {
    if (s.phase !== 'CARRY' || !s.cargo) { hist.length = 0; move = 0; heldT = 0; return { move: 0, hold: true }; }
    const top = towerTop(s.tower);
    hist.push({ p: predict(s), x: s.x, bob: s.x + s.L * Math.sin(s.th), v: s.v, swing: s.L * s.thDot, target: top.x + Math.sin(s.phi) * top.h });
    if (hist.length > lag + 1) hist.shift();
    if (k++ % every === 0) {
      const seen = hist[0];
      const tolOk = seen.p.impact < (s.cargo.tol || 1e9) * 0.97;
      if (Math.abs(seen.p.e) <= 12 && Math.abs(seen.p.vx) <= 110 && Math.abs(seen.p.thDeg) <= 4 && tolOk) return { move: 0, hold: false };
      /* 사람 방식: 트롤리를 목표 위로 데려가 세우고 → 출렁임이 잦아들길 기다림 → 화물이 어긋났으면 살짝 톡 → 초록이면 뗌 */
      const dxT = seen.target - seen.x, dxB = seen.target - seen.bob, nm0 = move;
      if (Math.abs(dxT) > 70) { const want = Math.sign(dxT) * Math.min(opt.cruise || 260, Math.abs(dxT) * 1.2); move = want - seen.v > 40 ? 1 : want - seen.v < -40 ? -1 : 0; }
      else if (Math.abs(seen.v) > 35) move = -Math.sign(seen.v);
      else if (Math.abs(dxB) > 10 && Math.abs(seen.swing) < 70) move = Math.sign(dxB);
      else move = 0;
      if (move !== nm0) heldT = 0;
    }
    if (move) heldT += SIM.dt;
    return { acc: move ? (ramp ? btnAcc(move, heldT) : move * PHYS.aMax) : 0, hold: true };
  };
}

export function createPilot(policy = 'ref', opt = {}) {
  let ii = 0, lastIdx = -1, aimNoise = 0;
  const rnd = opt.rnd || Math.random;
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return function pilot(s) {
    if (s.phase !== 'CARRY' || !s.cargo) return { move: 0, hold: s.phase === 'SUPPLY' };
    if (s.idx !== lastIdx) { lastIdx = s.idx; ii = 0; aimNoise = (opt.sigmaE || 0) * gauss(); }
    const top = towerTop(s.tower);
    const target = top.x + Math.sin(s.phi) * top.h + aimNoise;
    const p = predict(s);
    if (policy === 'naive') {
      const a = clamp((clamp(2.2 * (target - s.x), -PHYS.vMax, PHYS.vMax) - s.v) / 0.14, -PHYS.aMax, PHYS.aMax);
      const go = Math.abs(target - s.x) < 6 && Math.abs(s.v) < 40;
      return { acc: a, hold: !go };
    }
    const xb = s.x + s.L * Math.sin(s.th);
    ii = clamp(ii + (target - xb) * SIM.dt, -250, 250);
    const vDes = clamp(REF.kp * (target - s.x) - REF.kw * (s.L * s.thDot) + REF.ki * ii, -PHYS.vMax, PHYS.vMax);
    let a = (vDes - s.v) / REF.tau;
    if (s.cargo.slip) { const lim = 0.45 * PHYS.g * Math.tan(s.cargo.slip); a = clamp(a, -lim, lim); }
    a = clamp(a, -PHYS.aMax, PHYS.aMax);
    let go;
    if (policy === 'sloppy') go = s.cargoT > 0.4 && Math.abs(p.e) < 45 && Math.abs(p.vx) < 300 && p.impact < (s.cargo.tol || 1e9);
    else {
      const thTol = (opt.sigmaTh || 0) * Math.abs(gauss());
      go = s.cargoT > 0.3 && Math.abs(p.e) < 7 && Math.abs(p.thDeg) < 2 + thTol && Math.abs(p.vx) < 70 && p.impact < (s.cargo.tol || 1e9) * 0.97;
    }
    return { acc: a, hold: !go };
  };
}
