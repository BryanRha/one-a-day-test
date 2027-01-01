/* 스위치맨 · 신주쿠 러시(시험판 2027-01-01) — 판과 판정
   기본판(engine.js · 120ms 틱)과 따로다. 여기서는 열차가 실제 길이를 갖고 선로 위를 달리고,
   '스침' = 합류점에서 앞 열차 꼬리와 뒤 열차 코 사이의 실제 틈(그림 = 판정). 화면 · 소리를 모른다.
   고정 걸음 1/60초 · 씨앗 난수 → 같은 입력이면 같은 결과(봇 · 예고 고리가 같은 코드를 앞서 돌림) */
import { buildReal } from '../board.js?v=58fe8eec83';
import { buildGeom, bez } from '../art/geom.js?v=58fe8eec83';
import { Mulberry32 } from '../rng.js?v=58fe8eec83';

export const DT = 1 / 60;
export const LEN = 100, WID = 42;            /* 열차 길이 · 폭(가상) — 기본판 72 × 28 */
const KEEP = 8;                              /* 같은 선로에서 앞차와 저절로 지키는 틈 */
const ACC = 620, BRK = 760;
export const NEAR = [34, 70, 112];           /* 스침 세 단계: 꼬리와 코 사이 틈(가상) */
export const SHAPE_COLORS = { B: '#55B8F0', Y: '#F3D93F', R: '#EE6A3C', G: '#1DB48C' };

/* ---------- 판: 신주쿠 선로를 그대로 쓰고, 선로 점은 한 줄로 이어 붙임 ---------- */
const ROWY = [0, 85, 170, 255, 340, 425, 540, 690, 810];
const rowY = (r) => { const i = Math.max(0, Math.min(ROWY.length - 2, Math.floor(r))); return ROWY[i] + (ROWY[i + 1] - ROWY[i]) * (r - i); };
export const SHORT_EXIT = 25;                /* 지름길 카드: 초록 선 전용 나가는 곳 */

export function makeTrack() {
  const b = buildReal('shinjuku');
  const xs = [...b.pos.values()].map((p) => p[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const P = (n) => { const [c, r] = b.pos.get(n); return [540 + (c - cx) * 130, 330 + rowY(r)]; };
  const geom = buildGeom(b, P);
  const nodes = new Map(), edges = new Map(), out = new Map(), inn = new Map();
  for (const [n, k] of b.kind) if (k !== 'lane') { nodes.set(n, { id: n, kind: k, x: P(n)[0], y: P(n)[1], color: b.docks.get(n) || null }); out.set(n, []); inn.set(n, []); }
  const add = (a, c, pts) => {
    const acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const e = { key: a + '>' + c, a, b: c, pts, acc, len: acc[acc.length - 1] };
    edges.set(e.key, e); out.get(a).push(e); inn.get(c).push(e);
  };
  for (const a of nodes.keys()) for (let n of b.out.get(a)) {
    let prev = a; const pts = [];
    for (;;) {
      const c = geom.curves.get(prev + '>' + n).pts;
      for (const q of pts.length ? c.slice(1) : c) pts.push(q);
      if (b.kind.get(n) !== 'lane') break;
      prev = n; n = b.out.get(n)[0];
    }
    add(a, n, pts);
  }
  /* 입구 앞 · 나가는 곳 뒤로 곧게 늘임(화면 밖에서 들어오고 밖으로 나감) */
  for (const e of edges.values()) {
    if (nodes.get(e.a).kind === 'gate') { const [x, y] = e.pts[0]; e.lead = true; e.pts.unshift([x, y - 420, Math.PI / 2]); }
    if (nodes.get(e.b).kind === 'exit') { const [x, y] = e.pts[e.pts.length - 1]; e.pts.push([x, y + 700, Math.PI / 2]); }
    const acc = [0];
    for (let i = 1; i < e.pts.length; i++) acc.push(acc[i - 1] + Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]));
    e.acc = acc; e.len = acc[acc.length - 1];
  }
  /* 지름길: 23 → 곧게 아래(고가 도로 밑으로) */
  { const p = nodes.get(23); nodes.set(SHORT_EXIT, { id: SHORT_EXIT, kind: 'exit', x: p.x, y: 1596, color: null, extra: true }); inn.set(SHORT_EXIT, []); out.set(SHORT_EXIT, []);
    add(23, SHORT_EXIT, [[p.x, p.y, Math.PI / 2], [p.x, 1596, Math.PI / 2], [p.x, 2296, Math.PI / 2]]); edges.get('23>' + SHORT_EXIT).extra = true; }
  /* 분기기 출구는 왼쪽 먼저 */
  for (const [n, o] of out) if (nodes.get(n).kind === 'diverge') o.sort((p, q) => at(p, 90).x - at(q, 90).x);
  const T = { nodes, edges, out, inn, P };
  /* 합류점마다 들어오는 두 선의 '겹치기 시작하는 거리' — 두 선로 가운데가 열차 폭보다 가까워지는 곳 */
  T.foul = new Map();
  for (const [n, es] of inn) if (nodes.get(n).kind === 'merge') {
    let F = 20;
    for (let d = 10; d < Math.min(es[0].len, es[1].len) - 5; d += 4) { const p = at(es[0], es[0].len - d), q = at(es[1], es[1].len - d); if (Math.hypot(p.x - q.x, p.y - q.y) < WID + 4) F = d; else break; }
    T.foul.set(n, F);
  }
  return T;
}
/* 간선 위 거리 d → 점 */
export function at(e, d) {
  const a = e.acc, n = a.length;
  let lo = 1, hi = n - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m + 1; else hi = m; }
  const p = e.pts[lo - 1], q = e.pts[lo], k = Math.max(-1, Math.min(2, (d - a[lo - 1]) / ((a[lo] - a[lo - 1]) || 1)));
  return { x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, ang: Math.atan2(q[1] - p[1], q[0] - p[0]) };
}

/* ---------- 판정 ---------- */
export class Rush {
  constructor(T, o = {}) {
    this.T = T;
    this.t = 0;
    this.trains = [];
    this.nextId = 1;
    this.open = new Set(o.open || [11, 13, 14, 16, 17]);
    this.sw = new Map([...T.nodes.values()].filter((n) => n.kind === 'diverge').map((n) => [n.id, 0]));
    this.vmax = o.vmax || 250;
    this.dwell = o.dwell ?? 1.5;
    this.nearK = o.nearK || 1;
    this.short = !!o.short;
    this.autoSw = !!o.autoSw;
    this.ev = [];
    this.rev = 0;                            /* 앞날이 바뀌는 일(출발 · 급행)마다 +1 → 예고 고리 다시 셈 */
    this.lastAt = new Map();                 /* 합류점 → 마지막으로 들어선 열차 */
    for (const n of this.sw.keys()) this._fixSw(n);
  }
  clone() {
    const c = Object.create(Rush.prototype);
    Object.assign(c, this);
    c.trains = this.trains.map((t) => ({ ...t, route: t.route.slice(), at: t.at.slice(), clr: t.clr.slice() }));
    c.sw = new Map(this.sw);
    c.lastAt = new Map(this.lastAt);
    c.ev = null;
    return c;
  }
  _emit(e) { if (this.ev) this.ev.push(e); }

  /* ----- 길 ----- */
  /* 간선이 쓸 수 있나(닫힌 승강장으로 가는 길 · 안 연 지름길은 못 감) */
  usable(e) {
    const b = this.T.nodes.get(e.b);
    if (e.extra) return this.short;
    if (b.kind === 'dock') return this.open.has(b.id);
    if (b.kind === 'diverge') return this.T.out.get(b.id).some((x) => this.usable(x));
    return true;
  }
  outs(n) { return this.T.out.get(n).filter((e) => this.usable(e)); }
  _fixSw(n) { const o = this.T.out.get(n); if (!this.usable(o[this.sw.get(n)]) && this.usable(o[1 - this.sw.get(n)])) this.sw.set(n, 1 - this.sw.get(n)); }
  swActive(n) { return this.outs(n).length > 1; }
  nextEdge(n) {
    const o = this.T.out.get(n), k = this.T.nodes.get(n).kind;
    if (k === 'diverge') return o[this.sw.get(n)];
    if (n === 23 && this.short) return o.find((e) => e.extra);
    return o.find((e) => !e.extra) || null;
  }
  /* 간선 너머 그 색 승강장이 있나 */
  leads(e, color) { const b = this.T.nodes.get(e.b); if (!this.usable(e)) return false; if (b.kind === 'dock') return b.color === color; return b.kind === 'diverge' ? this.T.out.get(b.id).some((x) => this.leads(x, color)) : false; }
  /* 분기기 위에 열차가 걸쳐 있으면 못 바꿈 */
  swLocked(n) { return this.trains.some((t) => { const i = t.at.findIndex((a) => a.n === n); return i >= 0 && t.s >= t.at[i].s && t.s - LEN < t.at[i].s + 10; }); }
  flip(n) { if (!this.swActive(n) || this.swLocked(n)) return false; this.sw.set(n, 1 - this.sw.get(n)); if (this.trains.some((t) => t.x && t.state === 'in')) this.rev++; return true; }

  /* ----- 열차 ----- */
  spawn(gate, color, express = false) {
    const e = this.T.out.get(gate)[0];
    const t = { id: this.nextId++, color, x: express, route: [e], s0: 0, s: 60, v: this.vmax, end: e.len, at: [], clr: [], state: 'in', dock: 0, stop: null, board: 0, t0: this.t, near: 0, wait: 0 };
    /* 들어오는 선이 이미 꽉 찼으면 못 들어옴 */
    if (this.trains.some((u) => u.route[0] === e && u.route.length === 1 && u.s - LEN < t.s + 30)) return null;
    this.trains.push(t);
    if (express) this.rev++;
    return t;
  }
  ready(t) { return t.state === 'dock' && t.board >= this.dwell; }
  trainAt(dock) { return this.trains.find((t) => t.state === 'dock' && t.dock === dock) || null; }
  send(dock) {
    const t = this.trainAt(dock);
    if (!t || !this.ready(t)) return null;
    t.state = 'out'; t.sent = this.t; t.stop = null; this.rev++;
    this._emit({ type: 'send', id: t.id, dock });
    return t;
  }
  /* 앞 열차까지 남은 틈: 둘이 함께 지나는 마디를 기준으로 잼 */
  _gapAhead(f) {
    let best = 1e9;
    const last = f.route[f.route.length - 1];
    for (const l of this.trains) {
      if (l === f) continue;
      /* 같은 간선(같은 입구) */
      if (l.route[0] === f.route[0] && l.route.length >= 1) {
        const d = l.s - LEN - f.s;
        if (l.s > f.s && this._same(f, l, f.s + 1)) { if (d < best) best = d; continue; }
      }
      /* f 가 지났거나 곧 닿을 마디 N 을 l 이 먼저 지남 */
      for (let i = f.at.length; i >= Math.max(0, f.at.length - 3); i--) {
        const N = i === f.at.length ? last.b : f.at[i].n, sN = i === f.at.length ? f.end : f.at[i].s;
        const la = l.at.find((a) => a.n === N);
        if (!la) continue;
        /* 아직 안 들어선 합류점: 저절로 서 주지 않는다 — 여기가 플레이어 몫 */
        if (this.T.nodes.get(N).kind === 'merge' && !f.clr.includes(N) && la.e !== (i === f.at.length ? last : f.at[i].e)) continue;
        const d = (l.s - LEN - la.s) - (f.s - sN);
        if (d < -LEN) break;                                                   /* 내가 앞 */
        /* 갈라지는 마디를 지나 서로 다른 길로 갔으면 꼬리가 벗어난 뒤엔 상관없음 */
        if (this.T.nodes.get(N).kind === 'diverge' && i < f.at.length) { const le = l.route[l.at.indexOf(la) + 1], fe = f.route[i + 1]; if (le !== fe && l.s - LEN > la.s + 50) break; }
        if (this.T.nodes.get(N).kind === 'diverge' && i === f.at.length) { const le = l.route[l.at.indexOf(la) + 1]; if (le !== this.nextEdge(N) && l.s - LEN > la.s + 30) break; }
        if (d < best) best = d;
        break;
      }
    }
    return best;
  }
  _same(f, l) { const k = Math.min(f.route.length, l.route.length); for (let i = 0; i < k; i++) if (f.route[i] !== l.route[i]) return false; return true; }

  step() {
    this.t += DT;
    const T = this.T;
    if (this.autoSw) this._auto();
    for (const t of this.trains) {
      if (t.state === 'gone') continue;
      if (t.state === 'dock') {
        if (t.board < this.dwell) { t.board += DT; if (t.board >= this.dwell) this._emit({ type: 'ready', id: t.id, dock: t.dock }); } else t.wait += DT;
        continue;
      }
      /* 낼 수 있는 빠르기: 앞차 · 설 자리까지 멈출 수 있게 */
      const top = this.vmax * (t.x ? 1.25 : 1);
      let room = this._gapAhead(t) - KEEP;
      if (t.stop !== null) room = Math.min(room, t.stop - t.s);
      const vOK = room <= 0 ? 0 : Math.sqrt(2 * BRK * 0.8 * room);
      t.v = Math.max(0, Math.min(t.v + ACC * DT, top, vOK, t.v > vOK ? Math.max(vOK, t.v - BRK * 2 * DT) : 1e9));
      if (t.x && t.state === 'in' && t.v < 90) t.slow = true;
      const ds = Math.min(t.v * DT, Math.max(0, room));
      t.s += ds;
      if (t.stop !== null && t.stop - t.s < 0.6) this._dock(t);
    }
    /* 마디 지나기 */
    for (const t of this.trains) {
      if (t.state === 'gone') continue;
      const e = t.route[t.route.length - 1], n = T.nodes.get(e.b);
      if (n.kind === 'merge' && !t.clr.includes(n.id) && t.s >= t.end - T.foul.get(n.id)) { this._merge(t, n.id, e); if (t.state === 'gone') continue; }
      if (n.kind === 'exit') { if (t.s >= t.end - 700 + 60 && !t.paid) { t.paid = true; this._emit({ type: 'exit', id: t.id, color: t.color, x: t.x, near: t.near, ok: t.ok }); } if (t.s - LEN > t.end - 330) t.state = 'gone'; continue; }
      if (t.s >= t.end) {
        t.at.push({ n: n.id, s: t.end, e });
        const nx = this.nextEdge(n.id);
        t.route.push(nx); t.end += nx.len;
        const nb = T.nodes.get(nx.b);
        if (nb.kind === 'dock' && !t.x) { t.stop = t.end + LEN / 2 - 1; t.dock = nb.id; } else if (nb.kind === 'dock') t.dock = nb.id;
        if (n.kind === 'dock' && t.x) { t.state = 'out'; t.ok = n.color === t.color; this._emit({ type: t.ok ? 'pass' : 'mis', id: t.id, color: t.color, dock: n.id }); }
      }
    }
    if (this.trains.some((t) => t.state === 'gone')) this.trains = this.trains.filter((t) => t.state !== 'gone');
  }
  _dock(t) {
    t.s = t.stop; t.v = 0; t.state = 'dock'; t.board = 0; t.wait = 0;
    const c = this.T.nodes.get(t.dock).color;
    t.ok = c === t.color;
    this._emit({ type: t.ok ? 'dock' : 'mis', id: t.id, color: t.color, dock: t.dock });
  }
  /* 합류점에 들어섬: 다른 선에서 먼저 들어선 열차의 꼬리와 내 코 사이 틈을 잰다 */
  _merge(t, n, e) {
    const F = this.T.foul.get(n);   /* 코가 겹치기 시작하는 자리 — 여기선 두 선로가 아직 열차 폭만큼 벌어져 있어 12 까지는 그림도 안 닿음 */
    let hit = null, gap = 1e9;
    for (const l of this.trains) {
      if (l === t || l.state === 'gone' || !l.clr.includes(n)) continue;
      const la = l.at.find((a) => a.n === n), le = la ? la.e : l.route[l.route.length - 1], sN = la ? la.s : l.end;
      if (le === e) continue;
      const g = (l.s - LEN - sN) + F;
      if (g < -12 && l.s < sN + 2 * LEN) { hit = l; break; }
      if (g >= -12 && g < gap) { gap = Math.max(0, g); if (this.lastAt.get(n) === l.id) hit = null; t._l = l.id; }
    }
    t.clr.push(n);
    this.lastAt.set(n, t.id);
    if (hit) {
      this._emit({ type: 'crash', node: n, a: hit.id, b: t.id, ta: { ...hit }, tb: { ...t } });
      this.crashed = (this.crashed || 0) + 1;
      t.state = hit.state = 'gone'; this.rev++;
      return;
    }
    const k = this.nearK, tier = gap <= NEAR[0] * k ? 3 : gap <= NEAR[1] * k ? 2 : gap <= NEAR[2] * k ? 1 : 0;
    if (tier) { t.near++; this.nears = (this.nears || 0) + 1; this._emit({ type: 'near', node: n, tier, gap, a: t._l, b: t.id }); }
  }
  /* 자동 선로 카드: 다음 열차 색에 맞는, 비어 있는 쪽으로 */
  _auto() {
    for (const n of this.sw.keys()) {
      if (!this.swActive(n)) continue;
      const t = this.nextAt(n);
      if (!t || t.end - t.s > 150 || this.swLocked(n)) continue;
      const o = this.T.out.get(n), load = (e) => { const ds = []; const go = (x) => { const b = this.T.nodes.get(x.b); if (b.kind === 'dock') { if (this.open.has(b.id) && b.color === t.color) ds.push(b.id); } else for (const y of this.T.out.get(b.id)) if (this.usable(y)) go(y); }; go(e); return ds.length ? Math.min(...ds.map((d) => this.trains.filter((u) => u.dock === d && u.state !== 'out').length)) : 99; };
      const a = load(o[0]), b = load(o[1]), cur = this.sw.get(n);
      const want = a === b ? cur : a < b ? 0 : 1;
      if (want !== cur) { this.sw.set(n, want); this.rev++; this._emit({ type: 'auto', node: n }); }
    }
  }
  /* 분기기 n 에 다음으로 닿을 열차 */
  nextAt(n) { let b = null; for (const t of this.trains) if (t.state === 'in' && t.route[t.route.length - 1].b === n && (!b || t.end - t.s < b.end - b.s)) b = t; return b; }
}

/* ---------- 예고 고리: 지금부터 k 번째 칸에 보내면 어떻게 되나 ----------
   칸 하나 = CELL 초 · 0 안전 · 1~3 스침 · -1 사고. 실제 판을 베껴 끝까지 돌려 본 결과(추측 아님) */
export const CELL = 0.1, CELLS = 22;
/* 왼쪽 갈래(1~3번선 → 4번 출구) · 오른쪽 갈래는 서로 만나지 않음 */
const leftSide = (t) => (t.dock ? t.dock <= 13 : t.route[0].a === 1);
/* 그 갈래에서 합류점에 영향을 줄 열차만 남긴 사본 */
function slim(sim, dock) {
  const left = dock <= 13, c = sim.clone();
  c.autoSw = false;
  /* 안 선 특급이 다가오면 그 앞에 선 열차까지 다 있어야 맞음(빼면 막혀 있는 특급이 그냥 지나가는 걸로 보임 → 거짓 빨강) */
  const ex = c.trains.some((t) => t.x && t.state === 'in' && leftSide(t) === left);
  c.trains = c.trains.filter((t) => leftSide(t) === left && (ex || t.dock === dock || ((t.state === 'out' || t.x) && !(c.T.nodes.get(t.route[t.route.length - 1].b).kind === 'exit' && t.s - LEN - t.at[t.at.length - 1].s > 160))));
  return c;
}
export class Forecast {
  constructor() { this.rev = -1; this.map = new Map(); this.sim = null; }
  /* 프레임마다 budget 칸씩 채움(가까운 칸부터) */
  update(sim, budget = 8) {
    if (sim !== this.sim || sim.rev !== this.rev) { this.sim = sim; this.rev = sim.rev; this.map.clear(); }
    const k0 = Math.ceil(sim.t / CELL - 1e-6), ds = sim.trains.filter((t) => sim.ready(t));
    for (const d of this.map.keys()) if (!ds.some((t) => t.dock === d)) this.map.delete(d);
    for (const t of ds) {
      if (!this.map.has(t.dock)) this.map.set(t.dock, { c: new Map(), base: null });
      const m = this.map.get(t.dock);
      while (m.next < k0) m.next++;
      if (m.next === undefined) m.next = k0;
    }
    for (let go = true; go && budget > 0;) {
      go = false;
      let t = null, m = null;
      for (const u of ds) { const q = this.map.get(u.dock); if (q.next < k0 + CELLS && (!m || q.next < m.next)) { m = q; t = u; } }
      if (!m) break;
      if (!m.base) m.base = slim(sim, t.dock);
      m.c.set(m.next, outcome(m.base, t.dock, m.next * CELL, true)); m.next++; budget--; go = true;
    }
  }
  /* 아직 안 채운 칸이 있나 */
  more(sim) { const k0 = Math.ceil(sim.t / CELL - 1e-6); for (const m of this.map.values()) if (m.next < k0 + CELLS) return true; return false; }
  get(dock, k) { const m = this.map.get(dock); return m ? m.c.get(k) : undefined; }
}
export function outcome(sim, dock, when, based = false) {
  const b = based ? sim : slim(sim, dock);
  while (b.t < when - 1e-6) b.step();
  const c = b.clone(), t = c.send(dock);
  if (!t) return undefined;
  const n0 = c.nears || 0, x0 = c.crashed || 0;
  let best = 0; c.ev = [];
  for (let i = 0; i < 60 * 8; i++) {
    c.step();
    for (const e of c.ev) if (e.type === 'near' && e.b === t.id) best = Math.max(best, e.tier);
    c.ev.length = 0;
    if ((c.crashed || 0) > x0) return -1;
    if (t.state === 'gone' || (c.T.nodes.get(t.route[t.route.length - 1].b).kind === 'exit' && t.s - LEN > t.at[t.at.length - 1].s)) break;
  }
  return best || ((c.nears || 0) > n0 ? 1 : 0);
}

/* ---------- 한 판: 여섯 웨이브 · 고르기 ----------
   웨이브마다 할 일이 다르다(열차가 오는 모양 + 목표 하나). 기회를 잃는 길은 셋: 부딪힘 · 줄이 입구까지 참 · 목표 못 채움
   v 빠르기 · pat 참는 시간(준비된 뒤 이만큼 서 있으면 제멋대로 떠남) · goal 목표(kind · need) */
export const WAVES = [
  { key: 'near', v: 235, pat: 16, goal: { kind: 'near', need: 3 } },      /* 1 둘씩 나란히 — 스침 배우기 */
  { key: 'chain', v: 245, pat: 14, goal: { kind: 'chain', need: 2 } },    /* 2 셋씩 몰려옴 — 이어 가기 */
  { key: 'express', v: 258, pat: 9, goal: { kind: 'express', need: 4 } },/* 3 특급 — 길을 미리 비우기 */
  { key: 'side', v: 265, pat: 7.5, goal: { kind: 'near', need: 5 } },      /* 4 오른쪽으로 몰림 — 승강장 나눠 쓰기 */
  { key: 'burst', v: 277, pat: 4, goal: { kind: 'calm', need: 28 } },     /* 5 한 입구에 쏟아짐 — 급해지기 전에 보내기 */
  { key: 'last', v: 292, pat: 7, goal: { kind: 'near', need: 10 } },      /* 6 막판 몰아치기 */
];
export const URGENT = 0.45;                  /* 참는 시간이 이만큼 남으면 '급함' */
export const JAM_S = 335;                    /* 입구: 멈춘 코가 이보다 위면 줄이 화면 위 끝까지 찬 것 */
export const JAM = 3.5;                        /* 줄이 입구까지 찬 채 이만큼(초) 지나면 기회 하나 */
const CHANCE = 10;
/* 오는 순서: [입구, 색, 특급, 다음 열차까지 초] */
function plan(key, r) {
  const L = [], R = (gap, x) => L.push([2, 'R', x, gap]), G = (gap, x) => L.push([3, 'G', x, gap]), B = (gap, x) => L.push([1, 'B', x, gap]), Y = (gap, x) => L.push([1, 'Y', x, gap]);
  const any = (gap, x) => [B, Y, R, R, G][Math.floor(r.next() * 5)](gap, x), left = (gap) => (r.next() < 0.62 ? B : Y)(gap);
  if (key === 'near') { for (let i = 0; i < 6; i++) if (i % 3 === 2) { B(0.75); Y(3.4); } else { R(0.3); G(3.4); } }
  else if (key === 'chain') { for (let i = 0; i < 6; i++) if (i % 2) { B(0.7); Y(0.7); R(2.9); } else { R(0.5); G(0.5); R(2.9); } }
  else if (key === 'express') { for (let i = 0; i < 5; i++) { any(0.7); any(0.7); any(0.7); any(0.7); any(2.4); [R, G, B, Y, R][i](1.2, true); } }
  else if (key === 'side') { for (let i = 0; i < 7; i++) { R(0.6); R(0.6); (i % 2 ? G : R)(0.75); if (i % 2) left(1.2); else G(1.2); } }
  else if (key === 'burst') { for (const g of [2, 1, 3, 2, 1, 3]) { const n = g === 3 ? 4 : 6; for (let i = 0; i < n; i++) { const gap = i === n - 1 ? 1.5 : 0.45; if (g === 2) R(gap); else if (g === 3) G(gap); else left(gap); } } }
  else { for (let i = 0; i < 40; i++) any(i % 10 === 9 ? 1.8 : 0.58, i % 10 === 5); }
  return L;
}
export const CARDS = {
  p12: { dock: 12 }, p15: { dock: 15 }, p18: { dock: 18 },
  quick: {}, express: {}, auto: {}, short: {}, crowd: {}, brave: {}, long: {}, cap: {}, life: {},
};
export class Run {
  constructor(T, seed = 1) {
    this.T = T; this.seed = seed; this.rng = new Mulberry32(seed); this.pickRng = new Mulberry32(seed + 7919);
    this.cards = []; this.wave = 0; this.score = 0; this.chain = 0; this.best = 0; this.timer = 0; this.lives = 3;
    this.near = [0, 0, 0, 0]; this.exits = 0; this.crashes = 0; this.mis = 0; this.sumNear = 0;
    this.over = false; this.won = false; this.phase = 'play';
    this.open = new Set([11, 13, 14, 16, 17]);
    this.begin();
  }
  has(k) { return this.cards.includes(k); }
  get cap() { return this.has('cap') ? 8 : 5; }
  get hold() { return this.has('long') ? 8 : 5; }
  get mult() { return Math.max(1, Math.min(this.cap, this.chain)); }
  begin() {
    const w = WAVES[this.wave];
    this.sim = new Rush(this.T, { open: this.open, vmax: w.v, dwell: this.has('quick') ? 0.7 : 1.5, nearK: this.has('brave') ? 1.45 : 1, short: this.has('short'), autoSw: this.has('auto') });
    this.list = plan(w.key, this.rng).map(([g, c, x, gap]) => ({ g, c, x: !!x, gap }));
    /* 승객 몰림 · 특급 카드: 사이사이에 더 끼움 */
    const col = { 1: ['B', 'B', 'Y'], 2: ['R', 'R', 'R'], 3: ['G', 'G', 'G'] }, more = (k, x) => { for (let i = 0; i < k; i++) { const g = [1, 2, 2, 3][Math.floor(this.rng.next() * 4)], c = col[g][Math.floor(this.rng.next() * 3)]; this.list.splice(2 + Math.floor((i + this.rng.next()) * (this.list.length - 2) / k), 0, { g, c, x, gap: x ? 1.4 : 0.8 }); } };
    if (this.has('crowd')) more(Math.round(this.list.length * 0.35), false);
    if (this.has('express')) more(3, true);
    this.li = 0; this.next = 0.4; this.total = this.list.length; this.phase = 'play';
    this.goal = { ...w.goal, have: 0, done: false };
    this.jam = { 1: 0, 2: 0, 3: 0 }; this.calm = { 1: 0, 2: 0, 3: 0 };
  }
  get pat() { return WAVES[this.wave].pat; }
  /* 참을성 남은 몫 1 → 0 */
  left(t) { return this.sim.ready(t) ? Math.max(0, 1 - t.wait / this.pat) : 1; }
  urgent(t) { return this.left(t) < URGENT; }
  /* 곧 들어올 특급(미리 알림) */
  get soon() { const q = this.list[this.li]; return this.phase === 'play' && q && q.x && this.next < 2.6 ? q : null; }
  _lose(why) { this.lives--; if (this.lives <= 0 && !this.why) this.why = { ...why, wave: this.wave }; this.lost = (this.lost || []).concat([{ why: why.type, wave: this.wave }]); }
  step() {
    if (this.phase !== 'play') return [];
    const s = this.sim;
    this.next -= DT;
    if (this.li < this.list.length && this.next <= 0) { let q = this.list[this.li];
      /* 특급끼리는 만나지 않게: 같은 쪽에 아직 안 빠져나간 특급이 있으면 다른 열차 먼저 */
      const meet = q.x && s.trains.some((t) => t.x && (t.route[0].a === 1) === (q.g === 1) && !t.paid);
      if (meet) { const j = this.list.findIndex((z, i) => i > this.li && !z.x); if (j > 0) { const [z] = this.list.splice(j, 1); this.list.splice(this.li, 0, z); q = z; } }
      if (meet && q.x) this.next = 0.35; else if (s.spawn(q.g, q.c, q.x)) { this.li++; this.next = q.gap; } else { /* 그 입구가 꽉 찼으면 다음 것 먼저 */ const j = this.list.findIndex((z, i) => i > this.li && z.g !== q.g); if (j > 0) { const [z] = this.list.splice(j, 1); this.list.splice(this.li, 0, z); } this.next = 0.35; } }
    s.step();
    /* 참다 못한 열차는 제멋대로 떠남 — 안전한지 안 봄(그 전에 보내는 게 플레이어 몫) */
    const own = [];
    /* 공평하게: 안전한 때를 CHANCE 번(0.1초씩) 만난 열차만 — 그동안 길이 계속 막혀 있었으면 더 기다려 줌 */
    for (const t of s.trains) if (s.ready(t) && (t.chance || 0) < CHANCE && Math.floor(t.wait * 10) !== Math.floor((t.wait - DT) * 10) && outcome(s, t.dock, s.t) >= 0) t.chance = (t.chance || 0) + 1;
    for (const t of s.trains) if (s.ready(t) && t.wait >= this.pat && t.chance >= CHANCE) { t.self = true; s.send(t.dock); own.push({ type: 'self', id: t.id, dock: t.dock }); }
    /* 줄이 입구까지 찼나 */
    for (const g of [1, 2, 3]) {
      if (this.calm[g] > 0) { this.calm[g] -= DT; continue; }
      const full = s.trains.some((t) => t.state === 'in' && t.route.length === 1 && t.route[0].a === g && t.s < JAM_S && t.v < 12);
      this.jam[g] = Math.max(0, this.jam[g] + (full ? DT : -DT * 1.5));
      if (this.jam[g] >= JAM) { this.jam[g] = 0; this.calm[g] = 6; this.next = Math.max(this.next, 2.5); own.push({ type: 'jam', gate: g, docks: [...new Set(s.trains.filter((t) => t.state === 'dock' && (g === 1) === (t.dock <= 13)).map((t) => t.dock))] }); }
    }
    const ev = s.ev.splice(0).concat(own);
    for (const e of ev) this._score(e);
    /* 이어 가기: 보낼 열차가 있는데 안 이으면 줄어듦 */
    if (this.chain > 0) { if (s.trains.some((t) => s.ready(t) || t.state === 'out')) this.timer -= DT; if (this.timer <= 0) { ev.push({ type: 'break', was: this.chain }); this.chain = 0; } }
    if (this.lives <= 0) { this.over = true; this.phase = 'over'; ev.push({ type: 'over' }); return ev; }
    if (!this.goal.done && this.goal.have >= this.goal.need) { this.goal.done = true; ev.push({ type: 'goal' }); }
    if (this.li >= this.list.length && !s.trains.length) {
      if (!this.goal.done) { this._lose({ type: 'goal', kind: this.goal.kind, have: this.goal.have, need: this.goal.need }); ev.push({ type: 'goal-miss' });
        /* 막판은 목표를 채워야 완주 */
        if (this.wave === WAVES.length - 1 && !this.why) this.why = { type: 'goal', kind: this.goal.kind, have: this.goal.have, need: this.goal.need, wave: this.wave };
        if (this.lives <= 0 || this.wave === WAVES.length - 1) { this.over = true; this.phase = 'over'; ev.push({ type: 'over' }); return ev; } }
      this.wave++;
      if (this.wave >= WAVES.length) { this.over = this.won = true; this.phase = 'over'; ev.push({ type: 'over' }); } else { this.phase = 'pick'; this.choices = this.deal(); ev.push({ type: 'wave-end' }); }
    }
    return ev;
  }
  _score(e) {
    const g = this.goal, T = (id) => this.sim.trains.find((t) => t.id === id);
    if (e.type === 'near') {
      this.chain++; this.best = Math.max(this.best, this.chain); this.timer = this.hold; this.near[e.tier]++; this.sumNear++; e.add = [0, 100, 200, 400][e.tier] * this.mult; e.chain = this.chain; this.score += e.add;
      if (g.kind === 'near') g.have++; else if (g.kind === 'chain' && this.chain >= 2) g.have++;
    }
    if (e.type === 'send') { const t = T(e.id); if (t) { e.calm = !t.self && this.left(t) >= URGENT; if (g.kind === 'calm' && e.calm && t.ok) g.have++; } }
    /* 배수는 스친 열차만 — 그냥 보낸 열차는 기본 점수, 제멋대로 떠난 열차는 0 */
    if (e.type === 'exit' && e.ok) { const t = T(e.id); this.exits++; e.add = t && t.self ? 0 : (e.x ? 300 : 100) * (this.has('crowd') ? 1.5 : 1) * (e.near || e.x ? this.mult : 1); this.score += e.add; }
    if (e.type === 'pass') { const t = T(e.id); e.clean = !t.slow; if (e.clean && g.kind === 'express') g.have++; }
    if (e.type === 'mis') { this.mis++; e.was = this.chain; this.chain = 0; }
    if (e.type === 'crash') { this.crashes++; e.was = this.chain; this.chain = 0; this._lose({ type: 'crash', a: { dock: e.ta.dock, color: e.ta.color, x: e.ta.x }, b: { dock: e.tb.dock, color: e.tb.color, x: e.tb.x }, node: e.node, self: !!(e.ta.self || e.tb.self) }); }
    if (e.type === 'jam') { this.jams = (this.jams || 0) + 1; this.chain = 0; this._lose({ type: 'jam', gate: e.gate, docks: e.docks }); }
  }
  deal() {
    const pool = Object.keys(CARDS).filter((k) => !this.has(k) && !(k === 'life' && this.lives >= 3) && !(k === 'auto' && !this.cards.some((c) => c[0] === 'p')));
    const r = this.pickRng, take = (a) => a.splice(Math.floor(r.next() * a.length), 1)[0];
    /* 셋 중 하나는 승강장(남아 있으면) — 나머지는 성격이 다른 것 */
    const plat = pool.filter((k) => CARDS[k].dock), rest = pool.filter((k) => !CARDS[k].dock), out = [];
    if (plat.length) out.push(take(plat));
    while (out.length < 3 && rest.length) out.push(take(rest));
    return out;
  }
  pick(k) {
    if (this.phase !== 'pick' || !this.choices.includes(k)) return;
    this.cards.push(k);
    if (CARDS[k].dock) this.open.add(CARDS[k].dock);
    if (k === 'life') this.lives++;
    this.timer = this.hold;
    this.begin();
  }
}
