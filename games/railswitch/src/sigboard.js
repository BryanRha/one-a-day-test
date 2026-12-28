/* 신호 상황판(12-28 대표 '신주쿠에 넣기' · team/dev/tasks/261210-rail-switch/signals_video.md 1 · 2) — 보이는 것만 · 판정(engine)은 안 건드림
   "지금 놓인 분기기 · 신호 그대로 두면" 다음 신호까지의 구간이 비는가를 신호마다 셈.
   idle 다가오는 열차 없음(옅은 초록) · clear 비어 있음(초록) · busy 앞이 막힘(노랑) · held 내가 세움(빨강 · open = 앞이 비어 놓아도 됨) */

export const LOOK_T = 26;    /* 이 틱 안에 닿을 열차만 '다가온다'(약 3초) */
export const SAFE_W = 4;     /* 세운 열차: 손이 이 틱(약 0.5초)까지 늦어도 초록이 거짓말이 되지 않게 */

/* 열차가 지금 놓인 분기기대로 지날 [마디, 닿는 틱, 다음 마디] · heldStop = 빨강 신호 앞에서 끊음(급행은 안 섬) */
export function route(sim, t, heldStop = false) {
  const b = sim.b, T = sim.tick, out = [];
  let n, eta, dep;
  if (t.state === 'node') { n = t.node; eta = T; dep = Math.max(T + 1, t.dwellUntil); }
  else if (t.state === 'moving') { n = t.to; eta = T + t.left; dep = eta; }
  else if (t.state === 'blocked') { n = t.to; eta = T + 1; dep = eta; }
  else return out;
  for (let i = 0; i < 64; i++) {
    const outs = b.out.get(n);
    const nxt = outs && outs.length ? (b.isSwitch(n) ? outs[sim.sw.get(n)] : outs[0]) : null;
    if (i && b.kind.get(n) === 'dock') dep = b.through ? eta + b.stopTicks(n, t.color) : Infinity;
    if (nxt === null || !isFinite(dep) || (heldStop && t.kind !== 'X' && sim.holds.has(n))) { out.push([n, eta, null]); break; }
    out.push([n, eta, nxt]);
    eta = dep + b.cost(n, nxt, t.kind); n = nxt; dep = eta;
  }
  return out;
}

/* 엔진 사본을 그대로 돌려(분기기 · 빨강은 지금대로) 신호마다 '다음 신호까지 간 열차'가 사고 나나 · 앞이 안 비어 WAIT_T 틱 넘게 기다리나
   돌려주는 값: Map(신호 -> { tid, bad }) · only 를 주면 그 신호에서 떠나는 열차만 */
const WAIT_T = 4;
function ahead(sim, S0, horizon, look, relS = null, relAt = 0) {
  const c = sim.clone(), T = sim.tick, res = new Map(), cur = new Map();
  c.crashMode = 'continue';
  for (let i = 0; i < horizon; i++) {
    if (relS !== null && i === relAt) c.holds.delete(relS);
    c.step();
    for (const x of c.crashes.splice(0)) for (const id of x[2]) if (cur.has(id)) cur.get(id).bad = true;
    for (const t of c.trains) {
      if (t.state === 'gone') continue;
      const atSig = t.state === 'node' && S0.has(t.node), ready = t.state === 'node' && c.tick >= t.dwellUntil && !(c.holds.has(t.node) && t.kind !== 'X');
      const S = atSig && ready ? t.node : t.state === 'moving' && t.departTick === c.tick && S0.has(t.from) ? t.from : null;
      if (S !== null) {
        const e = cur.get(t.id);
        if (!e || e.S !== S) {
          const n = { S, tid: t.id, bad: false, wait: 0 };
          cur.set(t.id, n);
          if (!res.has(S) && c.tick - T <= look) res.set(S, n);
        }
      } else if (atSig) { cur.delete(t.id); continue; }
      const e = cur.get(t.id);
      if (e && (t.state === 'blocked' || (ready && t.enterTick < c.tick)) && ++e.wait >= WAIT_T) e.bad = true;
    }
  }
  return res;
}

/* 신호 S 마다 { st, open, tid } — sigs = 신호가 있는 마디들 */
export function sigStates(sim, sigs) {
  const S0 = new Set(sigs), res = new Map();
  const A = ahead(sim, S0, LOOK_T + 34, LOOK_T);
  for (const S of sigs) {
    if (!sim.holds.has(S)) { const e = A.get(S); res.set(S, { st: !e ? 'idle' : e.bad ? 'busy' : 'clear', open: false, tid: e ? e.tid : null }); continue; }
    const me = sim.trains.find((t) => t.state === 'node' && t.node === S && t.kind !== 'X');
    /* 세운 열차: 지금 놓아도 · 손이 SAFE_W 틱까지 늦어도 앞이 비어 있을 때만 '놓아도 됨' */
    let open = !!me && sim.tick >= me.dwellUntil;
    for (let k = 0; open && k <= SAFE_W; k++) { const e = ahead(sim, S0, 38 + k, 9, S, k).get(S); if (!e || e.bad) open = false; }
    res.set(S, { st: 'held', open, tid: me ? me.id : null });
  }
  return res;
}
