/* 오늘의 오행 머지 — 판 하나의 물리 + 규칙 (화면 없음 · 브라우저와 봇이 같은 파일을 씀)
   · 고정 시간 간격(1/120초) · 씨앗 난수(mulberry32) · 배열 순서 고정 → 같은 씨앗 + 같은 입력(몇 번째 걸음에 어디 떨어뜨렸나)이면 같은 결과
   · 구슬 = 원 하나(그림도 원을 꽉 채움 → 그림 = 판정) · 병 = 선분 여러 개(그림도 같은 점으로 그림) · 돌 · 얼음 = 움직이지 않는 원
   · 상생: 같은 단계 둘이 닿으면 다음 단계 · 상극: 이기는 기운이 지는 기운에 세게(BREAK_V 이상) 부딪히면 지는 쪽 큰 → 작은, 작은 → 사라짐
   · 사건은 매 걸음 events 에 쌓음(화면 연출 · 소리 · 봇 기록용) */

export const W = 360, H = 640;
export const DT = 1 / 120;
export const HOVER_Y = 158;
/* 떠 있는 원석이 HUD(의뢰 카드 · 결 고리 · 다음 원석 · 층 표지) 아래에서 시작하도록 — HUD 아래끝 HUD_B 밑으로 원석 위끝이 오게(12-09 총괄 2차 검수)
   큰 원석일수록 조금 낮게 시작(작은 원석은 예전 HOVER_Y 그대로) · 그림과 판정이 같은 높이 */
export const HUD_B = 130;
export const dropY = t => Math.max(HOVER_Y, HUD_B + RAD[t == null ? 0 : t] + 2);
/* 단계 0~9 = 목(작) 목(큰) 화(작) 화(큰) 토(작) 토(큰) 금(작) 금(큰) 수(작) 수(큰) · 10 = 태극 */
export const RAD = [12, 16, 20, 25, 30, 35, 41, 47, 53, 59, 64];
export const EL_NAME = ['목', '화', '토', '금', '수', '태극'];
export const el = t => (t >= 10 ? 5 : t >> 1);
export const isBig = t => t < 10 && (t & 1) === 1;
export const tierName = t => (t >= 10 ? '태극' : EL_NAME[el(t)] + (isBig(t) ? '(큰)' : '(작)'));
/* 상극: 목→토 · 화→금 · 토→수 · 금→목 · 수→화 = (e + 2) % 5 */
export const beats = e => (e + 2) % 5;
export const POINTS = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 200];
export const BREAK_PTS = 8;

const G = 1500, MAXV = 1000, ITER = 6, REST = 0.1, MU = 0.25;
export const BREAK_V = 300;
const OVER_GRACE = 120, OVER_FAIL = 240, COOL = 50, BREAK_COOL = 30;
const GROW = 8, TAIJI_HOLD = 80, SETTLE_V = 18;

function rngNext(s) {
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [s, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
}

export class Sim {
  constructor(stage, opt = {}) {
    this.st = stage;
    this.jar = stage.jarShape;
    this.segs = this.jar.segs.concat(stage.extraSegs || []);
    this.poly = this.jar.poly;
    this.rs = (stage.seed >>> 0) || 1;
    this.orbs = [];
    this.nid = 1;
    this.step_ = 0;
    this.score = 0;
    this.dropsLeft = stage.drops == null ? Infinity : stage.drops;
    this.drops = 0;
    this.made = new Array(11).fill(0);
    this.breaks = 0; this.freed = 0; this.taiji = 0;
    this.overT = 0;
    this.cool = 0;
    this.state = 'play';
    this.why = '';
    this.endWait = 0;
    this.events = [];
    this.luck = stage.luck == null ? -1 : stage.luck;
    this.seqI = 0;
    this.combo = 0; this.comboT = 0;
    this.stat = { maxV: 0, nan: 0, fix: 0, maxEv: 0, chain: 0, maxChain: 0, steps: 0 };
    this.rules = true;
    /* 처음 배치 · 장애물 */
    for (const s of stage.stones || []) this.add({ t: -1, x: s[0], y: s[1], r: s[2], fixed: 1, stone: 1 });
    for (const o of stage.place || []) this.add({ t: o[0], x: o[1], y: o[2], ice: o[3] === 'ice' ? 1 : 0, fixed: o[3] === 'ice' ? 1 : 0 });
    /* 처음 배치를 규칙 없이 가라앉힘(합침 · 깨뜨림 없음) */
    if ((stage.place || []).length) { this.rules = false; for (let i = 0; i < 240; i++) this.step(); this.rules = true; this.events = []; this.step_ = 0; }
    this.cur = this.pick();
    this.next = this.pick();
    if (opt.noAutoQueue) this.cur = null;
  }

  rand() { const [s, v] = rngNext(this.rs); this.rs = s; return v; }
  pick() {
    const st = this.st;
    if (st.seq && this.seqI < st.seq.length) return st.seq[this.seqI++];
    this.seqI++;
    let tot = 0; for (const p of st.pool) tot += p[1];
    let v = this.rand() * tot;
    for (const p of st.pool) { v -= p[1]; if (v < 0) return p[0]; }
    return st.pool[0][0];
  }

  add(o) {
    const r = o.r || RAD[o.t];
    const b = { id: this.nid++, t: o.t, x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, r, R: r, m: r * r, fixed: o.fixed || 0, ice: o.ice || 0, stone: o.stone || 0, born: this.step_, cool: 0, dead: 0, land: 0, gone: 0 };
    if (o.grow) b.r = o.grow;
    this.orbs.push(b);
    return b;
  }

  canDrop() { return this.state === 'play' && this.cur != null && this.cool === 0 && this.dropsLeft > 0; }
  mouth(r) { return [this.jar.mouthL + r + 1, this.jar.mouthR - r - 1]; }
  clampX(x, t = this.cur) { const [a, b] = this.mouth(RAD[t == null ? 0 : t]); return Math.max(a, Math.min(b, x)); }

  drop(x) {
    if (!this.canDrop()) return null;
    const t = this.cur;
    const b = this.add({ t, x: this.clampX(x, t), y: dropY(t), vy: 60 });
    b.dropped = 1;
    this.dropsLeft--; this.drops++;
    this.cur = null; this.cool = COOL;
    this.stat.chain = 0;
    this.events.push({ k: 'drop', x: b.x, y: b.y, t });
    return b;
  }

  /* 이어하기(기운 섞기): 병 위쪽 절반의 작은 구슬(목 · 화)을 걷어 내고 넘침 시간을 지움 · 다 쓴 판이면 구슬 +5 */
  mix() {
    const cut = this.jar.line + (this.jar.bottom - this.jar.line) * 0.5;
    let n = 0;
    for (const b of this.orbs) if (!b.dead && !b.fixed && b.t <= 3 && b.y < cut) { b.dead = 1; n++; this.events.push({ k: 'mixout', x: b.x, y: b.y, t: b.t }); }
    /* 그래도 선 위에 걸린 구슬이 있으면 그것도 걷음(큰 구슬이라도) */
    for (const b of this.orbs) if (!b.dead && !b.fixed && b.y - b.r < this.jar.line + 8) { b.dead = 1; n++; this.events.push({ k: 'mixout', x: b.x, y: b.y, t: b.t }); }
    this.orbs = this.orbs.filter(b => !b.dead);
    this.overT = 0; this.endWait = 0;
    if (this.dropsLeft <= 0) this.dropsLeft = 5;
    if (this.cur == null) { this.cur = this.next; this.next = this.pick(); }
    this.cool = 0;
    this.state = 'play'; this.why = '';
    return n;
  }

  /* 목표 진행: [{ k, t?, n, have }] */
  goals() {
    return (this.st.goals || []).map(g => {
      let have = 0;
      if (g.k === 'make') have = this.made[g.t];
      else if (g.k === 'break') have = this.breaks;
      else if (g.k === 'score') have = this.score;
      else if (g.k === 'free') have = this.freed;
      else if (g.k === 'taiji') have = this.taiji;
      return Object.assign({}, g, { have: Math.min(have, g.n) });
    });
  }
  progress() { const g = this.goals(); if (!g.length) return 0; let s = 0; for (const x of g) s += x.have / x.n; return s / g.length; }
  goalsMet() { const g = this.goals(); return g.length > 0 && g.every(x => x.have >= x.n); }

  maxSpeed() { let m = 0; for (const b of this.orbs) if (!b.fixed) { const v = Math.hypot(b.vx, b.vy); if (v > m) m = v; } return m; }
  topY() { let m = H; for (const b of this.orbs) if (!b.fixed && !b.dead) m = Math.min(m, b.y - b.r); return m; }

  step() {
    this.events.length = 0;
    const os = this.orbs;
    /* 1. 힘 · 움직임 */
    for (const b of os) {
      if (b.fixed) continue;
      b.vy += G * DT;
      b.vx *= 0.9995; b.vy *= 0.9995;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > this.stat.maxV) this.stat.maxV = sp;
      if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; }
      b.x += b.vx * DT; b.y += b.vy * DT;
      if (b.r < b.R) b.r = Math.min(b.R, b.r + (b.R - b.r) * 0.35 + 0.4);
      if (b.cool > 0) b.cool--;
      if (!(b.x === b.x) || !(b.y === b.y)) { this.stat.nan++; b.x = 180; b.y = HOVER_Y; b.vx = b.vy = 0; }
    }
    /* 2. 짝 찾기(x 로 정렬 후 훑기 · 끼워 넣기 정렬이라 순서가 늘 같음) */
    for (let i = 1; i < os.length; i++) { const a = os[i]; let j = i - 1; while (j >= 0 && os[j].x - os[j].R > a.x - a.R) { os[j + 1] = os[j]; j--; } os[j + 1] = a; }
    const pairs = [];
    for (let i = 0; i < os.length; i++) {
      const a = os[i], ax = a.x + a.R + 2;
      for (let j = i + 1; j < os.length; j++) {
        const b = os[j];
        if (b.x - b.R > ax) break;
        if (a.fixed && b.fixed) continue;
        const dy = b.y - a.y; if (Math.abs(dy) > a.R + b.R + 2) continue;
        pairs.push(a, b);
      }
    }
    /* 3. 부딪힘 풀기 (첫 번째에 다가오던 속도를 기록 → 깨뜨림 판정) */
    const contacts = [];
    for (let it = 0; it < ITER; it++) {
      const first = it === 0;
      for (let k = 0; k < pairs.length; k += 2) {
        const a = pairs[k], b = pairs[k + 1];
        let dx = b.x - a.x, dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) { if (first && d2 < (rr + 0.6) * (rr + 0.6)) contacts.push(a, b, 0); continue; }
        let d = Math.sqrt(d2);
        if (d < 1e-6) { dx = 0; dy = 1; d = 1e-6; } else { dx /= d; dy /= d; }
        const ia = a.fixed ? 0 : 1 / a.m, ib = b.fixed ? 0 : 1 / b.m, w = ia + ib;
        if (w === 0) continue;
        const p = Math.min(rr - d, 6) * 0.85;
        a.x -= dx * p * ia / w; a.y -= dy * p * ia / w;
        b.x += dx * p * ib / w; b.y += dy * p * ib / w;
        const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
        const vn = rvx * dx + rvy * dy;
        if (first) contacts.push(a, b, -vn);
        if (vn < 0) {
          const jn = -(1 + (first ? REST : 0)) * vn / w;
          if (!a.fixed) { a.vx -= dx * jn * ia; a.vy -= dy * jn * ia; }
          if (!b.fixed) { b.vx += dx * jn * ib; b.vy += dy * jn * ib; }
          /* 마찰(쿨롱 근사) */
          const tx = -dy, ty = dx;
          const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
          let jt = -vt / w; const lim = MU * jn; if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
          if (!a.fixed) { a.vx -= tx * jt * ia; a.vy -= ty * jt * ia; }
          if (!b.fixed) { b.vx += tx * jt * ib; b.vy += ty * jt * ib; }
        }
      }
      for (const b of os) if (!b.fixed) this.walls(b, first);
    }
    /* 4. 병 밖으로 빠진 구슬 되돌리기(안전망 · 봇이 횟수를 봄) */
    for (const b of os) if (!b.fixed && b.y > this.jar.top + 3 && !this.inside(b.x, b.y)) { this.stat.fix++; this.pushIn(b); }
    /* 5. 규칙: 상생 · 상극 */
    if (this.rules) this.rulesStep(contacts);
    if (this.events.length > this.stat.maxEv) this.stat.maxEv = this.events.length;
    /* 6. 태극: 잠깐 머문 뒤 작은 구슬(1~4단계)을 데리고 사라짐 */
    for (const b of os) if (b.t === 10 && !b.dead && this.step_ - b.born >= TAIJI_HOLD) {
      let n = 0;
      for (const c of os) if (!c.dead && !c.fixed && c.t >= 0 && c.t <= 3) { c.dead = 1; n++; this.events.push({ k: 'clear', x: c.x, y: c.y, t: c.t }); }
      b.dead = 1; this.score += n * 10;
      this.events.push({ k: 'taijiGone', x: b.x, y: b.y, n });
    }
    if (os.some(b => b.dead)) this.orbs = os.filter(b => !b.dead);
    /* 7. 다음 구슬 · 넘침 · 끝 */
    if (this.cool > 0) { this.cool--; if (this.cool === 0 && this.cur == null && this.dropsLeft > 0 && this.state === 'play') { this.cur = this.next; this.next = this.pick(); } }
    if (this.comboT > 0 && --this.comboT === 0) this.combo = 0;
    if (this.state === 'play' && this.rules) this.judge();
    this.step_++; this.stat.steps++;
  }

  walls(b, first) {
    for (const s of this.segs) {
      const ex = s.bx - s.ax, ey = s.by - s.ay;
      let u = ((b.x - s.ax) * ex + (b.y - s.ay) * ey) / s.l2;
      if (u < 0) u = 0; else if (u > 1) u = 1;
      const qx = s.ax + ex * u, qy = s.ay + ey * u;
      let dx = b.x - qx, dy = b.y - qy;
      const rr = b.r + (s.r || 0);
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = s.nx; dy = s.ny; d = 1e-6; } else { dx /= d; dy /= d; }
      const p = rr - d;
      b.x += dx * p; b.y += dy * p;
      const vn = b.vx * dx + b.vy * dy;
      if (vn < 0) {
        if (first && -vn > (b.land || 0)) b.land = -vn;
        const jn = -(1 + (first ? REST : 0)) * vn;
        b.vx += dx * jn; b.vy += dy * jn;
        const tx = -dy, ty = dx;
        const vt = b.vx * tx + b.vy * ty;
        let jt = -vt; const lim = MU * jn; if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
        b.vx += tx * jt; b.vy += ty * jt;
      }
    }
  }

  inside(x, y) {
    const P = this.poly; let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  pushIn(b) {
    let best = null, bd = Infinity;
    for (const s of this.jar.segs) {
      const ex = s.bx - s.ax, ey = s.by - s.ay;
      let u = ((b.x - s.ax) * ex + (b.y - s.ay) * ey) / s.l2; u = Math.max(0, Math.min(1, u));
      const qx = s.ax + ex * u, qy = s.ay + ey * u, d = Math.hypot(b.x - qx, b.y - qy);
      if (d < bd) { bd = d; best = [qx, qy, s]; }
    }
    if (!best) return;
    b.x = best[0] + best[2].nx * (b.r + 0.5); b.y = best[1] + best[2].ny * (b.r + 0.5);
    b.vx *= 0.3; b.vy *= 0.3;
  }

  rulesStep(c) {
    const ev = this.events;
    let nEv = 0;
    for (let k = 0; k < c.length; k += 3) {
      const a = c[k], b = c[k + 1], vin = c[k + 2];
      if (a.dead || b.dead || a.stone || b.stone) continue;
      if (a.ice || b.ice) continue;
      /* 떨어진 구슬이 처음 닿은 순간(소리 · 찌그러짐) */
      if (vin > 140) { if (a.dropped && !a.landed) { a.landed = 1; ev.push({ k: 'land', id: a.id, x: a.x, y: a.y + a.r, v: vin, t: a.t }); } if (b.dropped && !b.landed) { b.landed = 1; ev.push({ k: 'land', id: b.id, x: b.x, y: b.y + b.r, v: vin, t: b.t }); } }
      if (a.t === b.t && a.t < 10) {
        this.merge(a, b); nEv++;
      } else if (a.t < 10 && b.t < 10 && vin >= BREAK_V * 0.6 && a.cool === 0 && b.cool === 0) {
        const ea = el(a.t), eb = el(b.t);
        let win = null, lose = null;
        if (beats(ea) === eb) { win = a; lose = b; } else if (beats(eb) === ea) { win = b; lose = a; }
        if (!lose) continue;
        /* 작은 정령이 큰 정령을 깨려면 더 세게(크기 비율만큼) — 큰 정령이 작은 정령을 깨기는 쉬움 */
        if (vin < BREAK_V * Math.max(0.6, lose.R / win.R)) continue;
        const was = lose.t;
        win.cool = BREAK_COOL; lose.cool = BREAK_COOL;
        this.breaks++; this.score += BREAK_PTS; nEv++;
        if (isBig(lose.t)) { lose.t -= 1; lose.R = RAD[lose.t]; lose.r = Math.min(lose.r, lose.R); lose.m = lose.R * lose.R; }
        else lose.dead = 1;
        ev.push({ k: 'break', id: lose.id, wid: win.id, x: (a.x * a.r + b.x * b.r) / (a.r + b.r), y: (a.y * a.r + b.y * b.r) / (a.r + b.r), lx: lose.x, ly: lose.y, t: was, to: lose.dead ? -1 : lose.t, win: win.t, v: vin });
      }
    }
    /* 연쇄 = 마지막으로 떨어뜨린 뒤 이어진 사건 수(떨어뜨림 없이 끝없이 이어지면 무한 연쇄) */
    if (nEv) { this.stat.chain += nEv; if (this.stat.chain > this.stat.maxChain) this.stat.maxChain = this.stat.chain; }
  }
  maxSpeedCheap() { let m = 0; for (const b of this.orbs) if (!b.fixed && !b.dead) { const v = Math.abs(b.vx) + Math.abs(b.vy); if (v > m) m = v; } return m; }

  merge(a, b) {
    const t = a.t + 1;
    a.dead = 1; b.dead = 1;
    const m = a.m + b.m;
    const x = (a.x * a.m + b.x * b.m) / m, y = (a.y * a.m + b.y * b.m) / m;
    const n = this.add({ t, x, y, vx: (a.vx * a.m + b.vx * b.m) / m * 0.5, vy: (a.vy * a.m + b.vy * b.m) / m * 0.5 - 40, grow: Math.max(a.r, b.r) });
    n.cool = 10;
    this.made[t]++;
    if (t === 10) this.taiji++;
    const lucky = el(t) === this.luck || (t === 10 && this.luck >= 0);
    this.combo++; this.comboT = 60;
    const pts = POINTS[t] * (lucky ? 2 : 1) * (1 + Math.min(this.combo - 1, 4) * 0.25);
    this.score += Math.round(pts);
    this.events.push({ k: t === 10 ? 'taiji' : 'merge', id: n.id, x, y, t, lucky, combo: this.combo, pts: Math.round(pts) });
    /* 옆에서 합쳐지면 얼음이 풀림 */
    for (const o of this.orbs) if (o.ice && !o.dead && Math.hypot(o.x - x, o.y - y) < o.R + RAD[t] + 16) {
      o.ice = 0; o.fixed = 0; o.vy = -30; this.freed++;
      this.events.push({ k: 'free', x: o.x, y: o.y, t: o.t });
    }
  }

  settled() { return this.maxSpeedCheap() < SETTLE_V * 1.4; }

  judge() {
    if (this.goalsMet()) { this.state = 'clear'; this.events.push({ k: 'clear' }); return; }
    /* 넘침: 떨어진 지 1초 지난 구슬이 점선 위에 2초 넘게 */
    const line = this.jar.line;
    let over = false;
    for (const b of this.orbs) if (!b.fixed && !b.dead && this.step_ - b.born > OVER_GRACE && b.y - b.r < line) { over = true; break; }
    if (over) { this.overT++; if (this.overT === 1) this.events.push({ k: 'warn' }); if (this.overT >= OVER_FAIL) { this.state = 'fail'; this.why = 'over'; this.events.push({ k: 'fail', why: 'over' }); return; } }
    else if (this.overT) this.overT = Math.max(0, this.overT - 3);
    /* 구슬을 다 썼으면 가라앉을 때까지(최대 4초) 기다렸다가 판정 */
    if (this.dropsLeft <= 0 && this.cur == null) {
      this.endWait++;
      if ((this.endWait > 90 && this.settled()) || this.endWait > 480) { this.state = 'fail'; this.why = 'drops'; this.events.push({ k: 'fail', why: 'drops' }); }
    }
  }

  /* 화면용: x 에서 아래로 내린 조준선이 처음 닿는 y */
  aimY(x, r) {
    let y = this.jar.bottom;
    const y0 = dropY(RAD.indexOf(r) < 0 ? 0 : RAD.indexOf(r));
    for (const b of this.orbs) {
      const dx = Math.abs(b.x - x), rr = r + b.r;
      if (dx < rr) { const yy = b.y - Math.sqrt(rr * rr - dx * dx); if (yy < y && yy > y0) y = yy; }
    }
    for (const s of this.segs) {
      for (let u = 0; u <= 1.0001; u += 0.25) {
        const px = s.ax + (s.bx - s.ax) * u, py = s.ay + (s.by - s.ay) * u, rr = r + (s.r || 0);
        const dx = Math.abs(px - x);
        if (dx < rr) { const yy = py - Math.sqrt(rr * rr - dx * dx); if (yy < y && yy > y0) y = yy; }
      }
    }
    return y;
  }

  /* 같은 씨앗 확인용 지문 */
  hash() {
    let h = 2166136261 >>> 0;
    const mix = v => { h ^= (Math.round(v * 100) | 0); h = Math.imul(h, 16777619) >>> 0; };
    for (const b of this.orbs) { mix(b.t); mix(b.x); mix(b.y); }
    mix(this.score); mix(this.breaks); return h.toString(16);
  }

  /* 탐욕 봇이 앞을 내다볼 때 쓰는 복사본 */
  clone() {
    const s = Object.create(Sim.prototype);
    Object.assign(s, this);
    s.orbs = this.orbs.map(b => Object.assign({}, b));
    s.made = this.made.slice(); s.events = []; s.stat = Object.assign({}, this.stat);
    return s;
  }
}
