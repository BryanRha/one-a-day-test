/* 궤도 스위치 — 정리 모드(무리 · 웨이브) 생성기 + 진행기 (대표 12-10 방향 전환)
   tools/sim/rs_waves.py 와 한 줄씩 같다(같은 씨앗 + 같은 입력 → 같은 결과 · tools/bot/sim_compare.mjs).
   엔진 규칙(틱 · 합류 · 블록)은 engine.js 그대로 · 사고는 crashMode 'continue'(두 열차 빠짐) + 그 무리 치움 · 3번이면 판 끝 */
import { Mulberry32 } from './rng.js?v=63fb23bf49';
import { COLORS, routeOffsets, thruOffsets } from './board.js?v=63fb23bf49';
import { plan } from './predict.js?v=63fb23bf49';

export const REST = 20;          /* 무리 사이 쉼 2.4초 */
export const FIRST = 24;         /* 첫 무리 전 미리 보기 */
export const N_WAVES = 8;
export const MAX_FAILS = 3;
/* 신호기 방식(대표 12-10 '세우는 것도 스위치로'): 빨강에 오래 선 열차 — 지연(한 대 한 번) · 저절로 파랑(막힘 0) */
export const SIG_LATE = 60;      /* 7.2초 */
export const SIG_AUTO = 100;     /* 12초 */

export function waveShape(i) {
  const size = i < 3 ? 2 : i < 6 ? 3 : 4;
  const gates = i < 2 ? [3, 5] : i < 5 ? [3, 5, 1] : [3, 5, 1, 7];
  const cap = i < 3 ? 2 : i < 7 ? 3 : 4;
  return { size, gates, cap };
}

/* 실제 역 판: 무리 설계는 판 자료(REAL[key].waves · tools/real/make_realboards.py 한 곳)에서 */
export function realShape(R, i) {
  const w = R.waves;
  return { size: w.sizes[i], gates: R.gateOrder.slice(0, w.open[i]), cap: w.caps[i] };
}

/* board 를 주면(실제 역 판) 그 판의 무리 설계 · 입구별 색 · 간격을 쓴다. 핵심 판은 예전과 같은 난수 순서 */
export function genWaves(seed, n = N_WAVES, board = null) {
  const R = board && board.real;
  if (R) n = R.waves.sizes.length;
  const [g0, g1] = R ? R.waves.gap : [5, 12];
  const rng = new Mulberry32(seed);
  const waves = [];
  for (let i = 0; i < n; i++) {
    const { size, gates, cap } = R ? realShape(R, i) : waveShape(i);
    const trains = [];
    for (let j = 0; j < size; j++) {
      const gate = rng.choice(gates);
      const color = rng.choice(R ? board.colorsOf(gate) : COLORS);
      const gap = rng.randint(g0, g1);
      /* 급행: 판 자료에 무리별 확률이 있을 때만 난수를 더 씀(핵심 판 · 다른 역은 예전 난수 순서 그대로) */
      const kind = R && R.waves.express ? (rng.next() < R.waves.express[i] ? 'X' : 'F') : 'F';
      trains.push({ gate, color, gap, kind });
    }
    waves.push({ trains, cap, gates });
  }
  /* 교차 무리(12-10 총괄 '그림만 있는 교차는 손해'): 판 자료 waves.xpair[i] 가 1 인 무리는 첫 두 열차를
     '평면 교차를 지나는 두 길'로 바꾸고, 두 열차가 교차에 2틱 안으로 닿게 둘째 열차 간격을 맞춤(신호로 한쪽 세우면 별 · 길만 맞추면 사고)
     따로 쓰는 난수(씨앗 + 104729) — 다른 무리 · 다른 역 난수 순서는 그대로 · rs_waves.py 와 같음 */
  const xp = R ? R.waves.xpair : null;
  if (xp) {
    const pairs = xingPairs(board), xr = new Mulberry32(seed + 104729);
    waves.forEach((w, i) => {
      if (!xp[i] || w.trains.length < 2) return;
      const ok = pairs.filter((q) => w.gates.includes(q[0]) && w.gates.includes(q[3]));
      if (!ok.length) return;
      let [ga, ca, ta, gb, cb, tb] = xr.choice(ok);
      if (ta < tb) [ga, ca, ta, gb, cb, tb] = [gb, cb, tb, ga, ca, ta];
      w.trains[0] = { gate: ga, color: ca, gap: w.trains[0].gap, kind: 'F' };
      w.trains[1] = { gate: gb, color: cb, gap: Math.floor(ta - tb + 0.5), kind: 'F', xpair: true };
    });
  }
  /* 되돌아 무리(12-11 후지산역): 판 자료 waves.rpair[i] 가 1 인 무리는 둘째 열차부터 '앞 열차가 거꾸로 나가는 때 목에 닿게' 간격을 맞춤
     간격 = 앞 열차 승강장 도착 + 서 있는 시간 − 이 열차가 목(첫 쌍둥이 자리)에 닿는 때 + rgap 난수 · 긴 열차 둘이 잇달아 오면 둘째는 다른 색
     따로 쓰는 난수(씨앗 + 15485863) — rs_waves.py 와 같음 */
  /* 회송 열차(12-11 가와구치코): 판 자료 waves.kidx[i] = 그 무리에서 회송(K · 유치선행)으로 바꿀 열차 순번 — 난수 안 씀(다른 역 순서 그대로) */
  const ki = R ? R.waves.kidx : null;
  if (ki) waves.forEach((w, i) => { for (const j of ki[i] || []) if (j < w.trains.length) { w.trains[j].color = 'K'; if (R.waves.kgate) w.trains[j].gate = R.waves.kgate; } });   /* kgate = 막차 회송 입구(12-12 미타카 급행선 → 기지) */
  const rp = R ? R.waves.rpair : null;
  if (rp) {
    const [lo, hi] = R.waves.rgap, dwell = R.reverse.dwell, longC = R.longColor, rr = new Mulberry32(seed + 15485863);
    waves.forEach((w, i) => {
      if (!rp[i]) return;
      for (let j = 1; j < w.trains.length; j++) {
        const a = w.trains[j - 1], t = w.trains[j];
        if (longC && a.color === longC && t.color === longC) t.color = [...board.colorsOf(t.gate)].sort().find((c) => c !== longC);
        const ra = routeOffsets(board, board.gates.get(a.gate), a.color), rb = routeOffsets(board, board.gates.get(t.gate), t.color);
        const [neck, into] = rb.find(([n]) => board.twin.has(n));
        /* 앞이 회송: 인상선 끝에서 거꾸로 나와 목(쌍둥이)에 다시 닿는 때 · 손님: 승강장 도착 + 서 있는 시간 */
        const back = a.color === 'K' ? ra.find(([n]) => n === board.twin.get(neck))[1] + R.reverse.shunt : ra[ra.length - 1][1] + dwell;
        t.gap = back - into + rr.randint(lo, hi);
        t.rpair = true;
      }
    });
  }
  /* 통과 열차(12-11 다카오): 판 자료 waves.widx[i] = 그 무리에서 통과 열차(through.pass 색 · 급행 X)로 바꿀 순번 — 난수 안 씀 */
  const wi = R ? R.waves.widx : null;
  if (wi) waves.forEach((w, i) => { for (const j of wi[i] || []) if (j < w.trains.length) { w.trains[j].color = R.through.pass; w.trains[j].kind = 'X'; } });
  /* 화물(12-12 하이지마): 판 자료 waves.fidx[i] = 그 무리에서 화물(T · 느림 H · 입구 freightGate)로 바꿀 순번 — 난수 안 씀 */
  const fi = R ? R.waves.fidx : null;
  if (fi) waves.forEach((w, i) => { for (const j of fi[i] || []) if (j < w.trains.length) Object.assign(w.trains[j], { color: 'T', kind: 'H', gate: R.freightGate }); });
  /* 통과 무리(12-11 다카오): 판 자료 waves.tpair[i] 가 1 인 무리는 '바로 앞이 서는 열차인 통과 열차'의 간격을
     그 둘이 처음 만나는 합류 지점에 같은 때 닿게 맞춤(앞 열차 = 승강장 도착 + 서 있는 시간 + 합류까지 · 통과 열차 = 서지 않고 빠르게) + tgap 난수
     따로 쓰는 난수(씨앗 + 32452843) — rs_waves.py 와 같음 */
  const tp = R ? R.waves.tpair : null;
  if (tp) {
    const [lo, hi] = R.waves.tgap, pc = R.through.pass, tr = new Mulberry32(seed + 32452843);
    waves.forEach((w, i) => {
      if (!tp[i]) return;
      for (let j = 1; j < w.trains.length; j++) {
        const a = w.trains[j - 1], t = w.trains[j];
        if (t.color !== pc || a.color === pc) continue;
        const ra = new Map(thruOffsets(board, board.gates.get(a.gate), a.color, a.kind).map(([n, off]) => [n, off]));
        const [m, off] = thruOffsets(board, board.gates.get(t.gate), t.color, t.kind).find(([n]) => board.isMerge(n) && ra.has(n));
        t.gap = ra.get(m) - off + tr.randint(lo, hi);
        t.tpair = true;
      }
    });
  }
  /* 화물 무리(12-12 하이지마): 판 자료 waves.fpair[i] 가 1 인 무리는 '바로 앞이 화물인 손님 열차'의 간격을
     그 둘이 처음 만나는 합류 지점에 같은 때 닿게 맞춤(화물 = 측선 도착 + 바꿔 다는 시간 + 합류까지 · 느림) + fgap 난수 · 만나는 합류가 없으면 그대로
     따로 쓰는 난수(씨앗 + 49979687) — rs_waves.py 와 같음 */
  const fp = R ? R.waves.fpair : null;
  if (fp) {
    const [lo, hi] = R.waves.fgap, fr = new Mulberry32(seed + 49979687);
    waves.forEach((w, i) => {
      if (!fp[i]) return;
      for (let j = 1; j < w.trains.length; j++) {
        const a = w.trains[j - 1], t = w.trains[j];
        if (a.color !== 'T' || t.color === 'T') continue;
        if (R.waves.ffollow) Object.assign(t, { color: R.waves.ffollow, gate: R.freightGate });   /* 화물 뒤를 따라오는 손님(같은 입구 · 같은 측 승강장) */
        const ra = new Map(thruOffsets(board, board.gates.get(a.gate), a.color, a.kind).map(([n, off]) => [n, off]));
        const hit = thruOffsets(board, board.gates.get(t.gate), t.color, t.kind).find(([n]) => board.isMerge(n) && ra.has(n));
        if (!hit) continue;
        t.gap = ra.get(hit[0]) - hit[1] + fr.randint(lo, hi);
        t.fpair = true;
      }
    });
  }
  /* 접속 쌍(12-12 미타카): 판 자료 waves.cidx[i] = 그 무리에서 쌍으로 묶을 앞 순번 j(j · j+1 · 입구 connGate 의 색 · 보통 열차)
     짝(j+1) 간격 = 서 있는 시간(dwell) + cgap[i] 난수 — 같은 입구 · 같은 길이라 승강장 도착 차 = 간격 · 따로 쓰는 난수(씨앗 + 86028121) — rs_waves.py 와 같음 */
  const ci = R ? R.waves.cidx : null;
  if (ci) {
    const cg = R.connGate, cc = [...board.colorsOf(cg)].sort()[0], cr = new Mulberry32(seed + 86028121);
    waves.forEach((w, i) => {
      const [lo, hi] = R.waves.cgap[i];
      for (const j of ci[i] || []) {
        if (j + 1 >= w.trains.length) continue;
        const p = i * 10 + j + 1;
        Object.assign(w.trains[j], { color: cc, gate: cg, kind: 'F', pair: p });
        Object.assign(w.trains[j + 1], { color: cc, gate: cg, kind: 'F', pair: p, gap: R.through.dwell + cr.randint(lo, hi) });
      }
    });
  }
  /* 완행 무리(12-12 미타카): waves.midx[i] = 완행(입구 mgate 의 색)으로 바꿀 순번 k · 바로 앞 열차와 처음 만나는 합류에 같은 때 닿게 + mgap
     따로 쓰는 난수(씨앗 + 67867967) — rs_waves.py 와 같음 */
  const mi = R ? R.waves.midx : null;
  if (mi) {
    const [lo, hi] = R.waves.mgap, mg = R.waves.mgate, mc = [...board.colorsOf(mg)].sort()[0], mr = new Mulberry32(seed + 67867967);
    waves.forEach((w, i) => {
      for (const k of mi[i] || []) {
        if (k < 1 || k >= w.trains.length) continue;
        const a = w.trains[k - 1], t = w.trains[k];
        Object.assign(t, { color: mc, gate: mg, kind: 'F' });
        const ra = new Map(thruOffsets(board, board.gates.get(a.gate), a.color, a.kind).map(([n, off]) => [n, off]));
        const hit = thruOffsets(board, board.gates.get(t.gate), t.color, t.kind).find(([n]) => board.isMerge(n) && ra.has(n));
        if (!hit) continue;
        t.gap = ra.get(hit[0]) - hit[1] + mr.randint(lo, hi);
        t.mpair = true;
      }
    });
  }
  return waves;
}

/* 평면 교차를 지나는 두 길 묶음 — [입구 A, 색 A, A offset, 입구 B, 색 B, B offset] · 입구가 다른 것만 · rs_waves.xing_pairs 와 같은 순서 */
export function xingPairs(b) {
  const R = b.real, out = [];
  for (const X of (R && R.crossings) || []) {
    if (X.type !== 'flat_diamond') continue;
    const legs = X.edges.map((e, k) => {
      const f = X.f[k], L = [];
      for (const g of [...b.gates.keys()].sort((x, y) => x - y)) {
        for (const c of [...b.colorsOf(g)].sort()) {
          const r = routeOffsets(b, b.gates.get(g), c, 'F');
          if (!r) continue;
          const at = new Map(r.map(([n, off]) => [n, off]));
          for (const [n, off, prv] of r) if (prv === e[0] && n === e[1]) { const st = at.has(e[0]) ? at.get(e[0]) : 1; L.push([g, c, st + f * (off - st)]); }
        }
      }
      return L;
    });
    for (const A of legs[0]) for (const B of legs[1]) if (A[0] !== B[0]) out.push([A[0], A[1], A[2], B[0], B[1], B[2]]);
  }
  return out;
}

/* 같은 역 다른 판 — 건널목(board.variant 'crossing' · 대표 12-10 정정): 열차는 그대로 달리고 플레이어가 차단기를 내리고 올림.
   도로의 차가 오는 시각은 따로 쓰는 난수(기본 판 난수 순서는 그대로) · 판 자료 variants.crossing.car 한 곳 */
export function genRoad(seed, board, auto = true) {
  const R = board && board.real;
  const V = R && board.variant === 'crossing' && R.variants ? R.variants.crossing : null;
  if (!V) return null;
  const c = V.car, xr = new Mulberry32(seed + 7919);
  const arrivals = [];
  for (let t = FIRST + xr.randint(c.gap[0], c.gap[1]); t < 3000; t += xr.randint(c.gap[0], c.gap[1])) arrivals.push(t);
  const keys = Object.values(V.stops).map(([s, n]) => s + '>' + n);
  const stopKey = new Map(Object.values(V.stops).map(([s, n]) => [s, s + '>' + n]));
  return { arrivals, keys, keySet: new Set(keys), stopKey, cross: c.cross, follow: c.follow, wait: c.wait, just: c.just,
    auto, trainSince: false, autoUps: 0, ai: 0, queue: [], on: [], lastIn: -99, down: false, downAt: -99, passed: 0, toggles: 0, estopIds: new Set(), seen: new Set() };
}

/* 지금 넣으면 첫 합류점에서 이미 손쓸 수 없는 열차와 2틱 안에 만나나 — 그러면 1틱 미룬다 */
export function unfair(sim, gate, color, T, kind = 'F') {
  const b = sim.b;
  const r = routeOffsets(b, b.gates.get(gate), color, kind);
  const first = r.find(([n]) => b.isMerge(n));
  if (!first) return false;
  const [M, off] = first;
  const arr = T + 1 + off;
  for (const t of sim.trains) {
    if (t.state === 'gone') continue;
    const steps = plan(sim, t);
    if (!steps) continue;
    for (const [n, eta] of steps) if (n === M && Math.abs(eta - arr) <= 2) return true;
  }
  return false;
}

const FLOW_WAIT = 6;                 /* 착착: 승강장 앞에서 이 틱(0.7초) 넘게 기다리면 '바로'가 아님 (rs_waves FLOW_WAIT 와 같음) */
export class WaveCtl {
  constructor(waves, rest = REST, sig = false, road = null) {
    this.road = road;
    this.sig = sig; this.sigLate = 0; this.sigLateIds = new Set(); this.sigAuto = 0;
    this.waves = waves;
    this.rest = rest;
    this.i = 0; this.phase = 'rest'; this.until = FIRST; this.j = 0; this.lastRel = -99;
    this.fifo = {};
    for (const w of waves) for (const g of w.gates) if (!this.fifo[g]) this.fifo[g] = [];
    this.waveOf = new Map();
    this.known = 0; this.crashSeen = 0; this.fails = 0; this.done = false; this.failed = false;
    this.results = []; this.curOk = 0; this.curMis = 0; this.delSeen = 0;
    this.events = [];             /* 화면용: wave-start · wave-clear · wave-fail */
    /* 건널목 판: 경보 중인 것 · 꾹으로 세운 열차 · 비상 정지 · 보너스 */
    /* 건널목 판: 딱 맞춰 내림 · 비상 정지 · 오래 기다린 차 */
    this.xJust = 0; this.xStops = 0; this.xWaits = 0;
    /* 되돌아 나가기 판: 나가는 길(분기기)을 오래 안 맞춰 준 열차 — 지연(한 대 한 번) · 저절로 맞춤(막힘 0) */
    this.depLate = 0; this.depLateIds = new Set(); this.depAuto = 0;
    /* 접속(12-12 미타카): 이룬 쌍 · 놓친 쌍 · 첫째가 닿은 쌍 */
    this.conn = 0; this.connMiss = 0; this.pairSeen = new Set();
    /* 러시(12-12 신주쿠 · 판 자료 waves.rush = 틱): 앞이 잡혀 막혀 선 채 rush 틱 넘은 열차 — 막힘 지연(한 대 한 번) */
    this.jamLate = 0; this.jamIds = new Set();
    /* 착착(12-12 총괄 '벌보다 보너스'): 승강장 앞에서 FLOW_WAIT 틱 넘게 기다리지 않고 바로 들어온 열차 — 연속 n 번째면 +10 × min(n, 10) · 기다림 · 막힘 · 잘못 도착이면 연속 0 */
    this.waitIds = new Set(); this.flow = 0; this.flowRun = 0; this.flowBest = 0;
  }
  /* 착착 판정(rs_waves WaveCtl._flow 와 같음) */
  _flow(d) {
    if (!d.ok || this.waitIds.has(d.id)) { this.flowRun = 0; return; }
    this.flowRun++; this.flowBest = Math.max(this.flowBest, this.flowRun);
    const add = 10 * Math.min(this.flowRun, 10);
    this.flow += add;
    this.events.push({ type: 'flow', id: d.id, run: this.flowRun, add });
  }
  /* 접속 판정(rs_waves WaveCtl._conn 과 같음): 쌍의 둘째가 승강장에 닿을 때 짝이 같은 섬 다른 쪽 승강장에 서 있으면 접속 · 아니면 놓침(실패 아님) */
  _conn(sim, d) {
    const t = sim.trains.find((x) => x.id === d.id);
    if (!t || !t.pair) return;
    const p = t.pair;
    if (!this.pairSeen.has(p)) { this.pairSeen.add(p); this.events.push({ type: 'conn-first', id: t.id, node: t.node, pair: p }); return; }
    const isl = sim.b.island.get(t.node);
    const u = isl === undefined ? null : sim.trains.find((x) => x.pair === p && x.id !== t.id && x.state === 'node' && x.node !== t.node && sim.b.island.get(x.node) === isl);
    if (d.ok && u) { this.conn++; this.events.push({ type: 'connect', a: u.id, b: t.id, node: t.node, other: u.node }); }
    else { this.connMiss++; this.events.push({ type: 'conn-miss', id: t.id, node: t.node }); }
  }
  /* 차단기 톡: 내림(down) · 올림 */
  setBarrier(down, T) {
    const rd = this.road;
    if (!rd || rd.down === down) return;
    rd.down = down; rd.toggles++;
    if (down) { rd.downAt = T; rd.trainSince = false; }
  }
  queued(sim) { let k = 0; for (const q of sim.queue.values()) k += q.length; return k; }

  pre(sim) {
    if (this.done) return;
    const T = sim.tick;
    if (this.phase === 'rest' && T >= this.until) {
      this.phase = 'run'; this.j = 0; this.lastRel = -99; this.failed = false; this.curOk = 0; this.curMis = 0;
      this.events.push({ type: 'wave-start', i: this.i });
    }
    /* 건널목: 차가 와서 줄 섬 → 차단기가 올라 있고 건널목 위에 열차가 없으면 한 대씩 건넘(cross 틱).
       차가 건널목 위에 있는 동안은 두 선로의 건널목 간선을 막음(엔진 규칙 그대로 — 간선 주인 −1) → 그 앞에 열차가 서면 비상 정지 */
    const rd = this.road;
    if (rd) {
      while (rd.ai < rd.arrivals.length && rd.arrivals[rd.ai] <= T) rd.queue.push(rd.arrivals[rd.ai++]);
      rd.on = rd.on.filter((x) => x > T);
      const trainOn = rd.keys.some((k) => (sim.edgeOwner.has(k) ? sim.edgeOwner.get(k) : -1) >= 0);
      /* 올림 자동(기본 · 12-10 대표 폰 확인): 내린 뒤 열차가 건널목에 들어왔다가 꼬리까지 다 빠지면 저절로 올라감 —
         단 다음 열차가 건널목 바로 앞 구간(정지점으로 오는 간선 · 정지점)에 있으면 내린 채(실제 건널목의 접근 궤도 회로처럼) */
      const near = sim.trains.some((t) => (t.state === 'moving' && rd.stopKey.has(t.to)) || (t.state === 'node' && rd.stopKey.has(t.node)));
      if (rd.auto && rd.down && rd.trainSince && !trainOn && !near) {
        rd.down = false; rd.trainSince = false; rd.autoUps++;
        this.events.push({ type: 'bar-up' });
      }
      if (!rd.down && !trainOn && rd.queue.length && T - rd.lastIn >= rd.follow) {
        rd.queue.shift();
        rd.on.push(T + rd.cross); rd.lastIn = T; rd.passed++;
      }
      for (const a of rd.queue) if (T - a === rd.wait) { this.xWaits++; this.events.push({ type: 'car-wait' }); }
      for (const k of rd.keys) {
        if (rd.on.length) { if (!sim.edgeOwner.has(k)) sim.edgeOwner.set(k, -1); }
        else if (sim.edgeOwner.get(k) === -1) sim.edgeOwner.delete(k);
      }
    }
    if (this.phase === 'run') {
      const w = this.waves[this.i];
      if (this.j < w.trains.length && !this.failed) {
        const on = sim.trains.filter((t) => t.state !== 'gone').length + this.queued(sim);
        const tr = w.trains[this.j];
        if (on < w.cap && T - this.lastRel >= tr.gap && !unfair(sim, tr.gate, tr.color, T, tr.kind)) {
          sim.queue.get(tr.gate).push({ tick: T, gate: tr.gate, color: tr.color, kind: tr.kind || 'F', pair: tr.pair || 0 });
          this.fifo[tr.gate].push(this.i);
          this.j++;
          this.lastRel = T;
        }
      }
    }
  }

  post(sim) {
    if (this.done) return;
    for (const t of sim.trains.slice(this.known)) this.waveOf.set(t.id, this.fifo[t.gate].shift());
    this.known = sim.trains.length;
    for (const d of sim.deliveries.slice(this.delSeen)) {
      if (this.waveOf.get(d.id) === this.i) { if (d.ok) this.curOk++; else this.curMis++; }
      this._conn(sim, d);
      if (sim.b.real && sim.b.real.waves.rush) this._flow(d);
    }
    this.delSeen = sim.deliveries.length;
    if (sim.crashes.length > this.crashSeen) {
      this.crashSeen = sim.crashes.length;
      if (!this.failed) { this.failed = true; this.fails++; }
      const removed = [];
      for (const t of sim.trains) {
        if (t.state !== 'gone' && this.waveOf.get(t.id) === this.i) { removed.push(t.copy()); sim._free(t); t.state = 'gone'; }
      }
      for (const [g, q] of sim.queue) {
        let k = q.length;
        while (k > 0 && this.fifo[g] && this.fifo[g].length && this.fifo[g][this.fifo[g].length - 1] === this.i) { q.pop(); this.fifo[g].pop(); k--; }
      }
      this.j = this.waves[this.i].trains.length;
      this.events.push({ type: 'wave-fail', i: this.i, removed, fails: this.fails });
    }
    /* 건널목: 차 때문에 막혀 정지점에 선 열차 = 비상 정지(한 대 한 번) · 차단기를 내린 지 just 틱 안에 건너기 시작 = 딱 맞춤 */
    const rd = this.road;
    if (rd) {
      const T = sim.tick;
      for (const t of sim.trains) {
        if (t.state === 'node' && t.enterTick < T) {
          const k = rd.stopKey.get(t.node);
          if (k && sim.edgeOwner.get(k) === -1 && !rd.estopIds.has(t.id)) {
            rd.estopIds.add(t.id); this.xStops++;
            this.events.push({ type: 'x-estop', id: t.id, stop: t.node });
          }
        } else if (t.state === 'moving' && rd.keySet.has(t.edge)) {
          if (rd.down) rd.trainSince = true;
          if (rd.seen.has(t.id)) continue;
          rd.seen.add(t.id);
          if (rd.down && T - rd.downAt <= rd.just && !rd.estopIds.has(t.id)) {
            this.xJust++;
            this.events.push({ type: 'x-just', id: t.id, stop: t.node });
          }
        }
      }
    }
    /* 신호기 방식: 빨강 앞에 선 보통 열차 — 모두 합쳐 SIG_LATE 틱 넘게 섰으면 지연 · SIG_AUTO 틱이면 그 신호를 파랑으로 */
    if (this.sig) {
      for (const t of sim.trains) {
        if (t.state !== 'node' || !sim.holds.has(t.node)) continue;
        if (t.held >= SIG_LATE && !this.sigLateIds.has(t.id)) {
          this.sigLateIds.add(t.id); this.sigLate++;
          this.events.push({ type: 'sig-late', id: t.id, node: t.node });
        }
        if (t.held >= SIG_AUTO) {
          sim.holds.delete(t.node); this.sigAuto++;
          this.events.push({ type: 'sig-auto', id: t.id, node: t.node });
        }
      }
    }
    /* 러시(신주쿠): 앞 자리가 잡혀 막혀 선 열차(승강장 앞 · 합류 앞) — waves.rush 틱 넘으면 막힘 지연 (rs_waves 와 같음) */
    if (sim.b.real && sim.b.real.waves.rush) {
      const J = sim.b.real.waves.rush;   /* 막힘 지연 틱 */
      for (const t of sim.trains) {
        if (t.state === 'gone' || this.jamIds.has(t.id)) continue;
        /* 막힘 = 바로 앞 승강장이 다른 열차로 잡혀 기다림(간선 끝에 선 blocked · 또는 승강장 앞 마디에서 빨강 신호 없이) — 그 뒤에 줄 선 열차 · 신호로 세운 열차는 안 셈 */
        let wait = 0;
        if (t.state === 'blocked' && sim.b.kind.get(t.to) === 'dock') wait = sim.tick - t.blockedSince;
        else if (t.state === 'node' && sim.b.kind.get(t.node) !== 'dock' && !sim.holds.has(t.node)) {
          const outs = sim.b.out.get(t.node) || [], nx = sim.b.isSwitch(t.node) ? outs[sim.sw.get(t.node)] : outs[0];
          if (nx !== undefined && sim.b.kind.get(nx) === 'dock' && sim.occupiedByOther(nx, t)) wait = sim.tick - t.enterTick;
        }
        if (wait >= FLOW_WAIT) this.waitIds.add(t.id);
        if (wait < J) continue;
        this.jamIds.add(t.id); this.jamLate++; this.flowRun = 0;
        this.events.push({ type: 'jam-late', id: t.id, node: t.to });
      }
    }
    /* 되돌아 나가기: 서 있는 시간이 끝났는데 나가는 길 분기기가 안 맞아 기다린 열차 — SIG_LATE 지연 · SIG_AUTO 저절로 맞춤 (rs_waves 와 같음) */
    if (sim.b.reverse) {
      for (const t of sim.trains) {
        if (t.state !== 'node' || !t.rev) continue;
        if (t.alignWait >= SIG_LATE && !this.depLateIds.has(t.id)) {
          this.depLateIds.add(t.id); this.depLate++;
          this.events.push({ type: 'dep-late', id: t.id, node: t.node });
        }
        if (t.alignWait >= SIG_AUTO) {
          const n = t.node, m = sim.b.twin.get(sim.b.out.get(n)[0]);
          if (m !== undefined && sim.b.isSwitch(m)) { sim.sw.set(m, sim.b.out.get(m).indexOf(sim.b._twOr(n))); this.events.push({ type: 'dep-auto', id: t.id, node: n, sw: m }); }
          t.alignWait = 0; this.depAuto++;
        }
      }
    }
    if (this.phase === 'run') {
      const w = this.waves[this.i];
      const left = sim.trains.some((t) => t.state !== 'gone' && this.waveOf.get(t.id) === this.i);
      const queued = Object.values(this.fifo).some((f) => f.length);
      if (this.j >= w.trains.length && !left && !queued) {
        const r = { ok: this.curOk, mis: this.curMis, failed: this.failed, size: w.trains.length, end: sim.tick };
        this.results.push(r);
        this.events.push({ type: 'wave-end', i: this.i, ...r });
        this.i++;
        if (this.i >= this.waves.length || this.fails >= (this.maxFails || MAX_FAILS)) this.done = true;   /* maxFails = 조건 카드(main 이 넣음) */
        else { this.phase = 'rest'; this.until = sim.tick + this.rest; }
      }
    }
  }

  /* 화면 미리 보기: 아직 안 나간 열차 [{ gate, color, wave, eta(틱 · 대략) }] */
  upcoming(sim) {
    const out = [];
    if (this.done) return out;
    const T = sim.tick;
    if (this.phase === 'run' && !this.failed) {
      const w = this.waves[this.i];
      let t = Math.max(T, this.lastRel);
      for (let j = this.j; j < w.trains.length; j++) { t += w.trains[j].gap; out.push({ ...w.trains[j], wave: this.i, eta: t - T }); }
    }
    const ni = this.phase === 'rest' ? this.i : this.i + 1;
    if (ni < this.waves.length) {
      let t = this.phase === 'rest' ? this.until : T + 40;
      const w = this.waves[ni];
      w.trains.forEach((tr, j) => { if (j) t += tr.gap; out.push({ ...tr, wave: ni, eta: Math.max(0, t - T), next: this.phase !== 'rest' }); });
    }
    return out;
  }
}

/* 입고 100 · 오입고 −50 · 무사 무리(오입고 0 · 사고 0) +크기×100 · 한 칸 차 +300 · 아슬 +50 */
export function waveScore(sim, ctl) {
  let s = 0;
  for (const d of sim.deliveries) s += d.ok ? 100 : -50;
  for (const r of ctl.results) if (!r.failed && r.mis === 0) s += 100 * r.size;
  return s + 300 * sim.oneTick.length + 50 * sim.twoTick.length + 100 * (ctl.xJust || 0) - 100 * (ctl.xStops || 0) - 20 * (ctl.xWaits || 0) - 50 * (ctl.sigLate || 0) - 50 * (ctl.depLate || 0) + 200 * (ctl.conn || 0) + (ctl.flow || 0);   /* 접속 +200(12-12 미타카) · 착착(신주쿠 · 막힘은 점수를 깎지 않고 별 3 조건만) */
}
