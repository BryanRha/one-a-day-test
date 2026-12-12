/* 궤도 스위치 — 핵심 판 지도(map-core: 분기기 7 + 합류 7)
   sim/rs_board.py build_core() 와 노드 번호 · 간선 순서 · 최단 거리표가 같다(봇이 대조함). */

import { REAL } from './realboards.js?v=a67f6ff4ac';

export const W = 9;
export const nid = (c, r) => r * W + c;
export const cr = (n) => [n % W, Math.floor(n / W)];

export const COLORS = ['R', 'B', 'Y', 'G'];
export const GATE_IDS = [1, 3, 5, 7];
export const EDGE = 5;
export const EXPRESS = 4;      /* 급행: 어느 간선이든 4틱(sim rs_board EXPRESS) */
export const FREIGHT = 6;      /* 화물(H · 기관차 견인 탱크차 · 12-12 하이지마): 어느 간선이든 6틱(sim rs_board FREIGHT) — 길 찾기 표는 보통 열차 것(간선이 모두 같은 틱이라 고르는 길이 같음) */

/* 핵심 판: 루프 · 터널 · 가속 · 신호를 걷어 낸 map01 */
const PATCH = {
  '1,2': 'diverge', '3,2': 'merge', '2,2': 'h',
  '7,4': 'merge', '5,4': 'diverge', '6,4': 'h',
  '5,5': 'merge', '7,5': 'diverge', '6,5': 'h',
  '3,7': 'merge', '5,7': 'diverge', '4,7': 'h',
  '5,8': 'merge', '3,8': 'diverge', '4,8': 'h',
  '1,10': 'merge', '3,10': 'diverge', '2,10': 'h',
  '7,10': 'merge', '5,10': 'diverge', '6,10': 'h',
};
const BRIDGES = [[1, 2, 3], [5, 4, 7], [7, 5, 5], [5, 7, 3], [3, 8, 5], [3, 10, 1], [5, 10, 7]];

export class Board {
  constructor() {
    this.kind = new Map();
    this.inn = new Map();
    this.out = new Map();
    this.edges = new Map();     /* 'a>b' -> 틱 */
    this.docks = new Map();     /* 노드 -> 색 */
    this.gates = new Map();     /* 게이트 번호 -> 노드 */
    this.dockOf = {};           /* 색 -> 노드 */
    this._dist = {};
    this._nh = new Map();
    this.pos = null;            /* 실제 역 판: 노드 -> [칸, 줄] (핵심 판은 null → 격자 번호로 자리) */
    this.real = null;           /* 실제 역 판 자료(REAL[key]) */
    this.gateIds = GATE_IDS;    /* 입구 번호 목록 */
    this.gateColors = null;     /* 입구 -> 갈 수 있는 색 (null = 모든 색) */
    this.xings = [];            /* 평면 교차(다이아몬드): { id, keys:['a>b','c>d'], f:[비율, 비율], x, y } — 한 번에 한 대 (sim rs_board xings) */
    this.xingEdge = new Map();  /* 'a>b' -> 교차 id */
    /* 되돌아 나가기(막다른 역 · 12-11 후지산역 · sim rs_board twin · exits · reverse · sig_nodes) */
    this.twin = new Map();      /* 노드 <-> 쌍둥이 노드(같은 자리 · 반대 방향 · 한 선로) */
    this.exits = new Set();     /* 나가는 곳(색 'O' 의 끝) */
    this.reverse = null;        /* { dwell } — 있으면 승강장에서 사라지지 않고 되돌아 나감 */
    this.sigNodes = new Set();  /* 분기기가 아닌 신호기 자리(목 앞) */
    this.twinSet = new Set();   /* 나가는 길 쌍둥이(그림에서 안 그림) */
    this.stable = new Set();    /* 유치선 끝(회송 K 가 닿으면 끝 · 되돌아 나가지 않음 · 12-11 가와구치코) */
    this.through = null;        /* { dwell, pass, dwellBy?, after? } — 지나가는 역(12-11 다카오): 승강장에 서 있다가 앞으로 나가는 곳까지 · pass 색은 서지 않음
                                   dwellBy = 승강장 색별 서 있는 틱(하이지마 측선 T = 기관차 바꿔 달기) · after = 승강장 색별 나가는 곳 색(T → 'N' 가선 없는 선) */
    this.island = new Map();    /* 승강장 -> 섬 번호(12-12 미타카 · 같은 섬 양쪽 = 접속 자리) */
    this.exitColor = new Map(); /* 나가는 곳 -> 색(없으면 'O' · 12-12 하이지마 가선 없는 화물선 'N') */
  }
  exitOf(n) { return this.exitColor.get(n) || 'O'; }
  /* 지나가는 역: 승강장 n 에서 서 있다 나간 열차가 갈 나가는 곳 색 (sim rs_board after_dock 와 같음) */
  afterDock(n) { const a = this.through && this.through.after; return (a && a[this.docks.get(n)]) || 'O'; }
  /* 지나가는 역: 승강장 n 에 color 열차가 서 있는 틱 — 통과 열차 · 통과선은 0 (sim rs_board stop_ticks 와 같음) */
  stopTicks(n, color) {
    const th = this.through, dc = this.docks.get(n);
    if (th.pass && (color === th.pass || dc === th.pass)) return 0;
    return th.dwellBy && dc in th.dwellBy ? th.dwellBy[dc] : th.dwell;
  }
  colorsOf(g) { return this.gateColors ? this.gateColors[g] : COLORS; }
  add(n, k) { this.kind.set(n, k); this.inn.set(n, []); this.out.set(n, []); }
  link(a, b, t = EDGE) { this.edges.set(a + '>' + b, t); this.out.get(a).push(b); this.inn.get(b).push(a); }
  isSwitch(n) { return this.kind.get(n) === 'diverge'; }
  _twOr(n) { const m = this.twin.get(n); return m === undefined ? n : m; }
  isMerge(n) { return this.kind.get(n) === 'merge'; }
  cost(a, b, kind = 'F') { return kind === 'X' ? EXPRESS : kind === 'H' ? FREIGHT : this.edges.get(a + '>' + b); }
  get switches() { return [...this.kind.keys()].filter((n) => this.isSwitch(n)).sort((a, b) => a - b); }
  get merges() { return [...this.kind.keys()].filter((n) => this.isMerge(n)).sort((a, b) => a - b); }

  /* (노드, 색) -> 색이 맞는 승강장까지 남은 틱 (역방향 다익스트라 · 핵심 판은 터널이 없어 색이 안 바뀜) */
  dist(kind = 'F') {
    const tk = kind === 'X' ? 'X' : 'F';
    if (this._dist[tk]) return this._dist[tk];
    const d = new Map();
    const pq = [];
    for (const [n, col] of this.docks) { d.set(n + col, 0); pq.push([0, n, col]); }
    for (const e of [...this.exits].sort((x, y) => x - y)) { const c = this.exitOf(e); d.set(e + c, 0); pq.push([0, e, c]); }
    while (pq.length) {
      let bi = 0;
      for (let i = 1; i < pq.length; i++) {
        const a = pq[i], b = pq[bi];
        if (a[0] < b[0] || (a[0] === b[0] && (a[1] < b[1] || (a[1] === b[1] && a[2] < b[2])))) bi = i;
      }
      const [dv, v, cv] = pq.splice(bi, 1)[0];
      if ((d.get(v + cv) ?? Infinity) < dv) continue;
      /* 승강장 · 유치선은 지나가는 곳이 아님(12-11 가와구치코 — 회송이 승강장을 거쳐 돌아 나가는 길과 비기지 않게 · sim rs_board 와 같음) */
      if (this.docks.has(v) && this.docks.get(v) !== cv) continue;
      for (const u of this.inn.get(v)) {
        const nd = dv + this.cost(u, v, tk);
        if (nd < (d.get(u + cv) ?? Infinity)) { d.set(u + cv, nd); pq.push([nd, u, cv]); }
      }
    }
    this._dist[tk] = d;
    return d;
  }

  /* 다음 마디 — 같으면 out 순서(직진 우선) */
  nextHop(n, color, kind = 'F') {
    const tk = kind === 'X' ? 'X' : 'F';
    const k = n + color + tk;
    if (this._nh.has(k)) return this._nh.get(k);
    const d = this.dist(tk);
    let best = null;
    for (const v of this.out.get(n)) {
      const dv = d.get(v + color);
      if (dv === undefined) continue;
      const c = this.cost(n, v, tk) + dv;
      if (best === null || c < best[0]) best = [c, v];
    }
    const r = best === null ? null : best[1];
    this._nh.set(k, r);
    return r;
  }
}

export function buildCore() {
  const b = new Board();
  for (const c of [1, 3, 5, 7]) {
    for (let r = 0; r < 12; r++) {
      const k = PATCH[`${c},${r}`] || (r === 0 ? 'gate' : r === 11 ? 'dock' : 'lane');
      b.add(nid(c, r), k);
    }
    for (let r = 0; r < 11; r++) b.link(nid(c, r), nid(c, r + 1));
  }
  for (const [c0, row, c1] of BRIDGES) {
    const mid = Math.floor((c0 + c1) / 2);
    const m = nid(mid, row);
    if (!b.kind.has(m)) b.add(m, PATCH[`${mid},${row}`] || 'h');
    b.link(nid(c0, row), m);
    b.link(m, nid(c1, row));
  }
  const DOCKS = [[nid(1, 11), 'R'], [nid(3, 11), 'B'], [nid(5, 11), 'Y'], [nid(7, 11), 'G']];
  for (const [n, c] of DOCKS) { b.docks.set(n, c); b.dockOf[c] = n; }
  for (const g of GATE_IDS) b.gates.set(g, nid(g, 0));
  return b;
}

/* 실제 역 판(OSM 배선을 단순화) — 노드 번호 · 간선 순서 · 분기기 기본 길은 real_stations/boards/<역>.json 그대로 */
export const REAL_KEYS = Object.keys(REAL);
export function buildReal(key) {
  return REAL[key] ? buildRealFrom(REAL[key]) : null;
}
/* 판 자료(dict) → 판 — 골든의 시험 판(평면 교차 검사용 · 파일 밖)도 같은 길 */
export function buildRealFrom(R) {
  const b = new Board();
  b.pos = new Map();
  for (const [n, k, x, y] of R.nodes) { b.add(n, k); b.pos.set(n, [x, y]); }
  for (const [a, c, t] of R.edges) b.link(a, c, t);
  /* 분기기 출구 순서: 기본 길(sw=0)이 먼저 */
  for (const [n, d] of Object.entries(R.switchDefault)) { const o = b.out.get(+n); if (o[0] !== d) o.reverse(); }
  for (const [g, n] of Object.entries(R.gates)) b.gates.set(+g, n);
  for (const [n, c] of Object.entries(R.docks)) { b.docks.set(+n, c); if (!(c in b.dockOf)) b.dockOf[c] = +n; }
  b.gateIds = Object.keys(R.gates).map(Number).sort((x, y) => x - y);
  b.gateColors = Object.fromEntries(Object.entries(R.gateColors).map(([g, cs]) => [+g, cs]));
  b.real = R;
  /* 되돌아 나가기(막다른 역): 쌍둥이 · 나가는 곳 · 서 있는 시간 · 목 앞 신호기 */
  if (R.reverse) {
    for (const [n, m] of Object.entries(R.twins)) b.twin.set(+n, m);
    for (const n of R.exits) b.exits.add(n);
    for (const n of R.sigNodes || []) b.sigNodes.add(n);
    for (const [n, m] of Object.entries(R.twins)) if (+n > m) b.twinSet.add(+n);
    b.reverse = R.reverse;
    for (const n of R.stable || []) b.stable.add(n);
  }
  /* 지나가는 역(12-11 다카오): 나가는 곳 · 출발 신호기(승강장) · 서 있는 시간 */
  if (R.through) {
    for (const n of R.exits) b.exits.add(n);
    for (const n of R.sigNodes || []) b.sigNodes.add(n);
    b.through = R.through;
    for (const [n, c] of Object.entries(R.exitColors || {})) b.exitColor.set(+n, c);
    for (const [n, c] of Object.entries(R.islands || {})) b.island.set(+n, c);
  }
  /* 평면 교차(대표 12-10 '평면으로 바꿔') — 다리(flyover)는 판정 없음 · 자리는 pos 에 같이 넣어 P() 로 그림(사고 자리 · 예고) */
  for (const X of R.crossings || []) {
    if (X.type !== 'flat_diamond') continue;
    const keys = X.edges.map(([a, c]) => a + '>' + c);
    b.xings.push({ id: X.id, keys, f: X.f, x: X.x, y: X.y });
    for (const k of keys) b.xingEdge.set(k, X.id);
    b.pos.set(X.id, [X.x, X.y]);
  }
  return b;
}

/* 지나가는 역: 승강장 뒤로 나가는 곳까지 이어 붙인 길(서 있는 시간 포함) — 통과 무리 간격 맞추기용 (rs_waves thru_offsets 와 같음) */
export function thruOffsets(b, gateNode, color, kind = 'F') {
  const out = routeOffsets(b, gateNode, color, kind);
  if (!out || !b.through) return out;
  let [n, off] = out[out.length - 1];
  off += b.stopTicks(n, color);
  const to = b.afterDock(n);
  while (b.kind.get(n) !== 'exit') {
    const nxt = b.nextHop(n, to, kind);
    if (nxt === null) return null;
    off += b.cost(n, nxt, kind);
    out.push([nxt, off, n]);
    n = nxt;
  }
  return out;
}

/* 게이트에서 색 승강장까지 홀로 달릴 때 각 마디 도착 = 스폰 틱 + offset. [[노드, offset, 이전 노드]] */
export function routeOffsets(b, gateNode, color, kind = 'F') {
  const out = [];
  let n = gateNode, off = 1;
  while (b.kind.get(n) !== 'dock') {
    const nxt = b.nextHop(n, color, kind);
    if (nxt === null) return null;
    const offN = off + b.cost(n, nxt, kind);
    out.push([nxt, offN, n]);
    n = nxt; off = offN;
  }
  return out;
}

/* 합류점마다 그 합류점을 지나는 [게이트, 색, 도착 offset, 들어오는 쪽] 목록 */
export function mergeRoutes(b) {
  const by = new Map();
  for (const g of b.gateIds) {
    for (const c of b.colorsOf(g)) {
      const r = routeOffsets(b, b.gates.get(g), c);
      if (!r) continue;
      for (const [n, off, prev] of r) {
        if (b.isMerge(n)) {
          if (!by.has(n)) by.set(n, []);
          by.get(n).push([g, c, off, prev]);
        }
      }
    }
  }
  return by;
}

/* 지도 무결성(spec v1.1 §6.1 · §16) */
export function integrity(b) {
  const sw = b.switches, mg = b.merges;
  let deadEnds = 0, orphans = 0;
  for (const [n, k] of b.kind) {
    if (k !== 'dock' && k !== 'exit' && !b.out.get(n).length) deadEnds++;
    if (k !== 'gate' && !b.inn.get(n).length) orphans++;
  }
  let reach = 0;
  const d = b.dist();
  for (const [g, gn] of b.gates) for (const c of b.colorsOf(g)) if (d.has(gn + c)) reach++;
  return {
    nodes: b.kind.size, edges: b.edges.size, switches: sw.length, merges: mg.length,
    switchDegOk: sw.every((n) => b.inn.get(n).length === 1 && b.out.get(n).length === 2),
    mergeDegOk: mg.every((n) => b.inn.get(n).length === 2 && b.out.get(n).length === 1),
    deadEnds, orphans, reach,
  };
}
