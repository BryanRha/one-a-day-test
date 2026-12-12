/* 궤도 스위치 — 앞으로 돌려 보기(예상 차 · 충돌 예고)
   엔진 사본을 실제 규칙 그대로 몇 십 틱 돌려 본다. 화면 예고와 실제 결과가 다를 수 없게(spec v1.1 P6 · §3.2).
   가정: 다른 분기기는 '각 열차를 제 색 승강장으로 보내도록' 저어진다(sim/rs_human.py lookahead 와 같은 방식).
   잡고 있는 분기기 S 는 놓는 순간의 실제 방향을 그대로 쓴다. */

/* 열차 하나가 홀로 달릴 때의 [노드, 도착 틱, 다음 노드] (sim/rs_plan.py plan · 핵심 판 판) */
export function plan(sim, t) {
  const b = sim.b, T = sim.tick;
  let n, eta, atNode;
  if (t.state === 'moving') { n = t.to; eta = T + t.left; atNode = false; }
  else if (t.state === 'blocked') { n = t.to; eta = T + 1; atNode = false; }
  else if (t.state === 'node') { n = t.node; eta = T; atNode = true; }
  else return null;
  let depart = atNode ? eta + 1 : eta;
  /* 되돌아 나가는 열차: 나가는 곳('O')으로 · 서 있는 시간 뒤 출발 (sim rs_plan plan) */
  let color = t.dest || t.color;
  const rev = !!t.rev;
  if (atNode) depart = Math.max(depart, t.dwellUntil);
  const steps = [];
  for (let guard = 0; guard < 64; guard++) {
    const k = b.kind.get(n);
    if (k === 'exit') { steps.push([n, eta, null]); break; }
    if (k === 'dock' && !((rev || t.dest) && guard === 0)) {
      if (!b.through) { steps.push([n, eta, null]); break; }
      /* 지나가는 역: 승강장에 서 있다가 나가는 곳으로 (sim rs_plan 과 같음) */
      depart = eta + b.stopTicks(n, color); color = b.afterDock(n);
    }
    const nxt = b.nextHop(n, color, t.kind);
    if (nxt === null) { steps.push([n, eta, null]); break; }
    steps.push([n, eta, nxt]);
    eta = depart + b.cost(n, nxt, t.kind);
    n = nxt;
    depart = eta;
    /* 인상선 끝: 회송은 서 있다가 거꾸로 (sim rs_plan 과 같음) */
    if (b.kind.get(n) === 'shunt') depart = eta + b.reverse.shunt;
  }
  return steps;
}

/* 분기기마다 '가장 먼저 닿을 열차'가 원하는 출구 */
export function desiredSwitches(sim) {
  const best = new Map();
  for (const t of sim.active) {
    const steps = plan(sim, t);
    if (!steps) continue;
    steps.forEach(([n, eta, nxt], i) => {
      if (nxt !== null && sim.b.isSwitch(n)) {
        const cur = best.get(n);
        if (!cur || eta < cur[0] || (eta === cur[0] && t.id < cur[1])) best.set(n, [eta, t.id, nxt]);
      } else if (nxt !== null && sim.b.twin.size) {
        /* 되돌아 나가는 열차가 뒤에서 지날 분기기: 내가 오는 선 쪽으로 — n 을 떠나는 때(서 있는 시간 뒤)가 순서 */
        const m = sim.b.twin.get(nxt);
        if (m !== undefined && sim.b.isSwitch(m)) {
          const dep = i + 1 < steps.length ? steps[i + 1][1] - sim.b.edges.get(n + '>' + nxt) : eta;
          const cur = best.get(m);
          if (!cur || dep < cur[0] || (dep === cur[0] && t.id < cur[1])) best.set(m, [dep, t.id, sim.b._twOr(n)]);
        }
      }
    });
  }
  return best;
}

export function autoRoute(sim, keep = null) {
  for (const [S, [, , nxt]] of desiredSwitches(sim)) {
    if (keep !== null && S === keep) continue;
    sim.setSw(S, sim.b.out.get(S).indexOf(nxt));
  }
}

/* 잡힌 열차 tid 를 k 틱 뒤에 놓으면, 그 열차가 다음 합류점 M 에 닿을 때 짝과 몇 틱 차인가.
   돌려주는 값: { gap(0 = 충돌 · 부호: −면 짝보다 먼저), M, partner, tH, tP } 또는 null(합류점이 없음) */
export function releaseOutcome(sim, S, tid, k, horizon = 40) {
  const s2 = sim.clone();
  s2.crashMode = 'continue';          /* 다른 열차끼리의 사고는 빼고 계속 본다 */
  const keepS = sim.sw.get(S);
  let tH = null, M = null;
  for (let i = 0; i < k + horizon; i++) {
    if (i >= k) s2.holds.delete(S); else s2.holds.add(S);
    autoRoute(s2, i <= k ? S : null);
    if (i <= k) s2.sw.set(S, keepS);
    s2.step();
    const c = s2.crashes.find((x) => x[2].includes(tid));
    if (c) {
      const other = c[2].find((x) => x !== tid);
      const u = other >= sim.nextId ? s2.trains.find((x) => x.id === other) : null;
      return { gap: 0, M: c[1], partner: other, tH: c[0], tP: c[0], future: u ? { gate: u.gate, color: u.color, spawn: u.spawnTick } : undefined };
    }
    if (tH === null) {
      for (const [tk, n, id] of s2.mergeEvents) if (id === tid) { tH = tk; M = n; break; }
      if (tH === null) {
        const h = s2.trains.find((t) => t.id === tid);
        if (!h || h.state === 'gone') return null;   /* 합류점 없이 승강장으로 */
      }
    }
    if (tH !== null && s2.tick >= tH + 6) break;
  }
  if (tH === null) return null;
  let best = null;
  for (const [tk, n, id] of s2.mergeEvents) {
    if (n !== M || id === tid) continue;
    const d = tH - tk;
    if (best === null || Math.abs(d) < Math.abs(best.gap)) best = { gap: d, M, partner: id, tH, tP: tk };
  }
  /* 짝이 아직 게이트에 안 나온 열차면 어느 게이트 · 무슨 색인지(화면에 예고로 보여 줌) */
  if (best && best.partner >= sim.nextId) {
    const u = s2.trains.find((x) => x.id === best.partner);
    if (u) best.future = { gate: u.gate, color: u.color, spawn: u.spawnTick };
  }
  /* 사본을 만들기 전에 이미 지나간 열차 */
  const prevArr = sim.lastArr.get(M);
  if (prevArr !== undefined) {
    const d = tH - prevArr;
    if (best === null || Math.abs(d) < Math.abs(best.gap)) best = { gap: d, M, partner: sim.lastMergeTid.get(M), tH, tP: prevArr };
  }
  return best || { gap: 99, M, partner: null, tH, tP: null };
}

/* 손대지 않으면(길은 맞게 저어진다고 보고) 앞으로 horizon 틱 안에 날 첫 충돌 */
export function crashAhead(sim, horizon = 30) {
  const s2 = sim.clone();
  for (let i = 0; i < horizon; i++) {
    autoRoute(s2);
    s2.step();
    if (s2.over) { const c = s2.crashes[0]; return { tick: c[0], node: c[1], ids: c[2], inTicks: c[0] - sim.tick }; }
  }
  return null;
}
