/* 궤도 스위치 — 틱 판정 엔진 (sim/rs_engine.py 를 v1.1 핵심 판 규칙으로 옮김)
   틱 처리 순서(고정): ① 이동 ② 도착(움직이던 2대 동시 = 충돌 · 서 있던 열차가 먼저) ③ (루프 없음) ④ 출발(잡힌 분기기면 서기) ⑤ 게이트 투입
   화면 · 소리를 모른다. 같은 스크립트 + 같은 입력이면 파이썬 sim 과 결과가 같아야 한다(tools/bot/sim_compare.mjs). */

import { EXPRESS, FREIGHT } from './board.js?v=63fb23bf49';

export const RUN_TICKS = 750;   /* 90초 */
/* 평면 교차(다이아몬드): 열차 앞머리가 교차 자리 ± XWIN(간선 길이 비율) 안이면 '교차 위' — 두 선로에서 동시에 교차 위 = 사고 (sim rs_engine XWIN) */
export const XWIN = 0.3;

export class Train {
  constructor(id, color, kind, gate, node, tick) {
    this.id = id; this.color = color; this.kind = kind; this.gate = gate;
    this.node = node; this.edge = null; this.left = 0; this.total = 0;
    this.state = 'node'; this.occ = [node];
    this.blockedSince = null; this.spawnTick = tick; this.enterTick = tick; this.held = 0;
    this.departTick = null;
    this.rev = false;           /* 되돌아 나가는 중(승강장에 닿은 뒤 — 머리 · 꼬리 바뀜) */
    this.dest = null;           /* 되돌아 나갈 때 'O'(나가는 곳) — 길 찾기는 dest 또는 color */
    this.dwellUntil = 0;        /* 이 틱부터 거꾸로 출발 가능 */
    this.alignWait = 0;         /* 나가는 길 분기기가 안 맞아 기다린 틱(합) */
    this.pair = 0;              /* 접속 쌍 번호(12-12 미타카 · 0 = 없음 · 판정은 무리 진행기 WaveCtl._conn) */
  }
  copy() {
    const u = Object.create(Train.prototype);
    Object.assign(u, this);
    u.occ = this.occ.slice();
    return u;
  }
}

export class Sim {
  constructor(board, script, runTicks = RUN_TICKS) {
    this.b = board;
    this.runTicks = runTicks;
    this.script = script.map((s, i) => ({ ...s, _i: i })).sort((p, q) => p.tick - q.tick || p.gate - q.gate || p._i - q._i);
    this.si = 0;
    this.tick = 0;
    this.trains = [];
    this.queue = new Map([...board.gates.keys()].map((g) => [g, []]));
    this.nodeOwner = new Map();
    this.edgeOwner = new Map();
    this.sw = new Map(board.switches.map((n) => [n, 0]));
    this.holds = new Set();
    this.nextId = 1;
    this.over = false;
    this.crashMode = 'end';
    /* 기록 */
    this.crashes = [];          /* [tick, node, [id...]] */
    this.deliveries = [];
    this.flips = 0;
    this.lastArr = new Map();
    this.lastMergeTid = new Map();
    this.oneTick = [];          /* [tick, node, 앞 id, 뒤 id] */
    this.twoTick = [];
    this.mergeEvents = [];      /* [tick, node, id] */
    this.switchPasses = [];     /* [tick, 분기기, 출구, id] */
    this.exits = [];            /* [tick, id] — 되돌아 나가 판을 떠남 */
    this.spawned = 0;
    this.events = [];           /* 화면용: 이번 틱에 생긴 일(렌더가 비움) */
  }

  clone() {
    const c = Object.create(Sim.prototype);
    c.b = this.b; c.runTicks = this.runTicks; c.script = this.script; c.si = this.si; c.tick = this.tick;
    c.trains = [];
    for (const t of this.trains) if (t.state !== 'gone') c.trains.push(t.copy());
    c.queue = new Map([...this.queue].map(([g, q]) => [g, q.slice()]));
    c.nodeOwner = new Map(this.nodeOwner);
    c.edgeOwner = new Map(this.edgeOwner);
    c.sw = new Map(this.sw);
    c.holds = new Set(this.holds);
    c.nextId = this.nextId;
    c.over = false;
    c.crashMode = 'end';
    c.crashes = []; c.deliveries = []; c.flips = 0;
    c.lastArr = new Map(this.lastArr);
    c.lastMergeTid = new Map(this.lastMergeTid);
    c.oneTick = []; c.twoTick = []; c.mergeEvents = []; c.switchPasses = []; c.exits = [];
    c.spawned = 0;
    c.events = null;            /* 사본은 화면 기록을 안 남김 */
    return c;
  }

  /* ---------- 조작 ---------- */
  flip(n) { this.sw.set(n, this.sw.get(n) ^ 1); this.flips++; }
  setSw(n, v) { if (this.sw.get(n) !== v) this.flip(n); }
  hold(n) { this.holds.add(n); }
  release(n) { this.holds.delete(n); }

  get active() { return this.trains.filter((t) => t.state !== 'gone'); }
  occupiedByOther(n, t) {
    const o = this.nodeOwner.get(n);
    if (o !== undefined && o !== t.id) return true;
    const m = this.b.twin.get(n);
    if (m === undefined) return false;
    const o2 = this.nodeOwner.get(m);
    return o2 !== undefined && o2 !== t.id;
  }
  /* ---------- 되돌아 나가기 도우미 (sim rs_engine _tw · _train · _facing) ---------- */
  _tw(n) { const m = this.b.twin.get(n); return m === undefined ? n : m; }
  _train(id) { return this.trains.find((u) => u.id === id && u.state !== 'gone') || null; }
  /* n 자리(쌍둥이 포함)에 서 있는 반대 방향 열차 — 마주 봄 = 사고 */
  _facing(n, t) {
    for (const m of [n, this.b.twin.get(n)]) {
      if (m === undefined) continue;
      const o = this.nodeOwner.get(m);
      if (o !== undefined && o !== t.id) { const u = this._train(o); if (u && u.rev !== t.rev) return u; }
    }
    return null;
  }
  _ev(e) { if (this.events) this.events.push(e); }

  _free(t) {
    for (const n of t.occ) if (this.nodeOwner.get(n) === t.id) this.nodeOwner.delete(n);
    t.occ = [];
    if (t.edge !== null && this.edgeOwner.get(t.edge) === t.id) this.edgeOwner.delete(t.edge);
  }

  _logMerge(n, t) {
    const T = this.tick;
    const prev = this.lastArr.get(n);
    if (prev !== undefined) {
      const g = T - prev;
      const front = this.lastMergeTid.get(n);
      if (g === 1) { this.oneTick.push([T, n, front, t.id]); this._ev({ type: 'one', node: n, a: front, b: t.id, tick: T }); }
      else if (g === 2) { this.twoTick.push([T, n, front, t.id]); this._ev({ type: 'two', node: n, a: front, b: t.id, tick: T }); }
    }
    this.lastArr.set(n, T);
    this.lastMergeTid.set(n, t.id);
    this.mergeEvents.push([T, n, t.id]);
  }

  _crash(n, lst) {
    this.crashes.push([this.tick, n, lst.map((t) => t.id)]);
    this._ev({ type: 'crash', node: n, ids: lst.map((t) => t.id), tick: this.tick });
    if (this.crashMode === 'end') this.over = true;
    else for (const t of lst) { this._free(t); t.state = 'gone'; }
  }

  _enter(t, n) {
    if (this.edgeOwner.get(t.edge) === t.id) this.edgeOwner.delete(t.edge);
    t.edge = null; t.left = 0; t.blockedSince = null;
    this.nodeOwner.set(n, t.id);
    t.occ.push(n);
    t.node = n; t.state = 'node'; t.enterTick = this.tick;
    if (this.b.kind.get(n) === 'dock') {
      const ok = this.b.docks.get(n) === t.color;
      const d = { tick: this.tick, id: t.id, color: t.color, kind: t.kind, ok, dock: this.b.docks.get(n) };
      this.deliveries.push(d);
      this._ev({ type: ok ? 'deliver' : 'mis', node: n, id: t.id, color: t.color, dock: d.dock });
      if (this.b.reverse && !this.b.stable.has(n)) {
        /* 막다른 선: 서 있는 동안 선이 잡힘 → dwell 뒤 같은 목으로 거꾸로(머리 · 꼬리 바뀜) · 유치선(stable)은 거기서 끝 */
        t.rev = true; t.dest = 'O'; t.dwellUntil = this.tick + this.b.reverse.dwell;
      } else if (this.b.through) {
        /* 지나가는 역(12-11 다카오): 승강장에서 서 있다가(그동안 선 잡힘) 앞으로 나가는 곳까지 · 통과 열차 · 통과선은 서지 않음 */
        t.dest = this.b.afterDock(n); t.dwellUntil = this.tick + this.b.stopTicks(n, t.color);
        if (ok && this.b.through.after && this.b.through.after[t.color]) this._ev({ type: 'swap', node: n, id: t.id, until: t.dwellUntil });   /* 기관차 바꿔 달기 시작(하이지마 측선) */
      } else {
        this._free(t);
        t.state = 'gone';
      }
    } else if (this.b.kind.get(n) === 'shunt') {
      /* 인상선 끝(12-11 가와구치코): 회송(K)은 잠깐 서 있다가 머리 · 꼬리 바꿔 유치선으로 · 손님 열차가 오면 잘못 도착 */
      if (t.color === 'K' && !t.rev) {
        t.rev = true; t.dwellUntil = this.tick + this.b.reverse.shunt;
        this._ev({ type: 'shunt', node: n, id: t.id });
      } else this._misEnd(t, n, 'S');
    } else if (this.b.kind.get(n) === 'exit') {
      /* 회송이 나가는 곳으로 나감 = 잘못 도착(유치선에 못 넣음) · 승강장에 잘못 들어갔다 나가는 회송(dest 'O')은 이미 셈 */
      if (t.color === 'K' && this.b.reverse && t.dest !== 'O') { this._misEnd(t, n, 'O'); return; }   /* 가와구치코(되돌아 판)만 · 미타카 회송은 기지 나가는 곳 'D' 판정(아래) */
      /* 나가는 곳 색이 다름(12-12 하이지마): 전동차가 가선 없는 선 'N' · 바꿔 단 화물이 본선 'O' = 잘못 도착 · 승강장에서 이미 잘못 도착한 열차는 그 승강장 뒤 길(dest)대로라 여기 안 걸림 */
      if (this.b.exitColor.size && t.dest && this.b.exitOf(n) !== t.dest) { this._misEnd(t, n, this.b.exitOf(n)); return; }
      this.exits.push([this.tick, t.id]);
      this._ev({ type: 'exit', node: n, id: t.id });
      this._free(t);
      t.state = 'gone';
    }
  }

  /* 승강장이 아닌 곳에서 끝난 잘못 도착(인상선 끝 'S' · 나가는 곳 'O') — 판을 떠남 */
  _misEnd(t, n, at) {
    const d = { tick: this.tick, id: t.id, color: t.color, kind: t.kind, ok: false, dock: at };
    this.deliveries.push(d);
    this._ev({ type: 'mis', node: n, id: t.id, color: t.color, dock: at });
    this._free(t);
    t.state = 'gone';
  }

  _depart(t) {
    const n = t.node;
    if (this.tick < t.dwellUntil) return;   /* 서 있는 시간(되돌아 · 인상선 · 지나가는 역 승강장) — 신호 빨강 기다림은 그 뒤부터 셈 */
    if (this.holds.has(n) && t.kind !== 'X') { t.held++; return; }   /* 급행은 꾹에 안 잡힘(sim express_hold) */
    if (this.b.kind.get(n) === 'dock' && !t.rev && !t.dest) return;
    if (t.rev && this.tick < t.dwellUntil) return;
    const outs = this.b.out.get(n);
    const nxt = this.b.isSwitch(n) ? outs[this.sw.get(n)] : outs[0];
    if (t.rev) {
      /* 거꾸로 지나는 분기기(뒤에서 들어감): 분기기가 내가 오는 선 쪽으로 놓여 있어야 출발(진로) — 아니면 기다림 */
      const m = this.b.twin.get(nxt);
      if (m !== undefined && this.b.isSwitch(m) && this.b.out.get(m)[this.sw.get(m)] !== this._tw(n)) { t.alignWait++; return; }
    }
    const key = n + '>' + nxt;
    if (this.edgeOwner.has(key)) return;
    if (this.b.twin.size) {
      /* 한 선로를 마주 보고 달림(쌍둥이 간선에 열차) · 바로 앞 자리에 반대 방향 열차 = 정면 사고 */
      const tid = this.edgeOwner.get(this._tw(nxt) + '>' + this._tw(n));
      let u = tid !== undefined && tid >= 0 ? this._train(tid) : null;
      if (!u) u = this._facing(nxt, t);
      if (u) { this._crash(nxt, [t, u].sort((p, q) => p.id - q.id)); return; }
    }
    if (this.occupiedByOther(nxt, t)) return;
    this.edgeOwner.set(key, t.id);
    if (this.b.isSwitch(n)) this.switchPasses.push([this.tick, n, this.sw.get(n), t.id]);
    t.edge = key; t.from = n; t.to = nxt;
    t.state = 'moving';
    t.left = t.kind === 'X' ? EXPRESS : t.kind === 'H' ? FREIGHT : this.b.edges.get(key);
    t.total = t.left;
    t.departTick = this.tick;
    const keep = [];
    for (const o of t.occ) if (this.nodeOwner.get(o) === t.id) this.nodeOwner.delete(o);
    t.occ = keep;
  }

  /* 열차 t 가 간선 key 위 교차 자리(비율 f) 근처인가 — 움직이는 열차만(막혀 선 열차는 간선 끝 = 교차 밖) */
  onXing(t, key, f) {
    if (t.state !== 'moving' || t.edge !== key) return false;
    const total = t.kind === 'X' ? EXPRESS : t.kind === 'H' ? FREIGHT : this.b.edges.get(key);
    return Math.abs((total - t.left) / total - f) <= XWIN;
  }

  _xingCheck() {
    for (const X of this.b.xings) {
      const on = [];
      for (let i = 0; i < 2; i++) {
        const tid = this.edgeOwner.get(X.keys[i]);
        if (tid === undefined || tid < 0) continue;
        const t = this.trains.find((u) => u.id === tid);
        if (t && this.onXing(t, X.keys[i], X.f[i])) on.push(t);
      }
      if (on.length === 2) {
        this._crash(X.id, on.sort((p, q) => p.id - q.id));
        if (this.over) return;
      }
    }
  }

  step() {
    if (this.over) return;
    this.tick += 1;
    const T = this.tick;
    const act = this.active;
    /* ① 이동 */
    for (const t of act) if (t.state === 'moving') t.left -= 1;
    /* ② 도착 수집 */
    const by = new Map();
    for (const t of act) {
      if ((t.state === 'moving' || t.state === 'blocked') && t.left <= 0) {
        const to = t.to;
        if (!by.has(to)) by.set(to, []);
        by.get(to).push(t);
      }
    }
    for (const n of [...by.keys()].sort((a, b) => a - b)) {
      const lst = by.get(n);
      let movers = lst.filter((t) => t.state === 'moving');
      if (this.b.isMerge(n)) for (const t of movers) this._logMerge(n, t);
      if (movers.length > 1) {
        this._crash(n, movers);
        if (this.over) return;
        movers = [];
      }
      const waiting = lst.filter((t) => t.state === 'blocked').sort((p, q) => p.blockedSince - q.blockedSince || p.id - q.id);
      for (const t of [...waiting, ...movers]) {
        if (this.b.twin.size && t.state !== 'gone') {
          const u = this._facing(n, t);
          if (u) { this._crash(n, [t, u].sort((p, q) => p.id - q.id)); if (this.over) return; continue; }
        }
        if (t.state === 'gone') continue;
        if (this.occupiedByOther(n, t)) {
          if (t.state === 'moving') { t.state = 'blocked'; t.blockedSince = T; }
          continue;
        }
        this._enter(t, n);
      }
    }
    /* ②-b 평면 교차: 엇갈리는 두 간선 위 열차가 동시에 교차 자리에 있으면 사고(앞 신호기로 한 대를 세워야 함) */
    if (this.b.xings.length) {
      this._xingCheck();
      if (this.over) return;
    }
    /* ④ 출발 */
    for (const t of this.active.sort((p, q) => p.id - q.id)) {
      if (t.state === 'node') this._depart(t);
      if (this.over) return;
    }
    /* ⑤ 게이트 투입 */
    while (this.si < this.script.length && this.script[this.si].tick <= T) {
      const s = this.script[this.si];
      this.queue.get(s.gate).push(s);
      this.si++;
    }
    for (const g of [...this.queue.keys()].sort((a, b) => a - b)) {
      const q = this.queue.get(g);
      const gn = this.b.gates.get(g);
      if (q.length && !this.nodeOwner.has(gn)) {
        const s = q.shift();
        const t = new Train(this.nextId++, s.color, s.kind, g, gn, T);
        t.pair = s.pair || 0;
        this.trains.push(t);
        this.nodeOwner.set(gn, t.id);
        this.spawned++;
        this._ev({ type: 'spawn', id: t.id, gate: g });
      }
    }
  }

  get finished() { return this.over || this.tick >= this.runTicks; }

  result() {
    const ok = this.deliveries.filter((d) => d.ok).length;
    const mis = this.deliveries.length - ok;
    return {
      tick: this.tick, spawnedTotal: this.script.length, spawned: this.spawned,
      delivered: ok, mis, crash: this.crashes.length, crashes: this.crashes.map((c) => [c[0], c[1], c[2].slice()]),
      flips: this.flips, oneTick: this.oneTick.length, twoTick: this.twoTick.length,
      oneTickList: this.oneTick.map((x) => x.slice()), deliveries: this.deliveries.map((d) => ({ ...d })),
      left: this.active.length + [...this.queue.values()].reduce((a, q) => a + q.length, 0),
      score: scoreV11(this),
    };
  }
}

/* v1.1 점수: 입고 100 + 25×min(콤보, 8) · 오입고 −100 콤보 0 · 한 칸 차 +300 · 아슬 +50 · 무사고 완주 +500 */
export function scoreParts(sim) {
  let combo = 0, s = 0;
  for (const d of sim.deliveries) {
    if (d.ok) { combo++; s += 100 + 25 * Math.min(combo, 8); }
    else { s -= 100; combo = 0; }
  }
  return { deliver: s, combo, one: sim.oneTick.length * 300, two: sim.twoTick.length * 50, clean: sim.crashes.length === 0 ? 500 : 0 };
}
export function scoreV11(sim) {
  const p = scoreParts(sim);
  return p.deliver + p.one + p.two + p.clean;
}
