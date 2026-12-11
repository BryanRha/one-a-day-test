/* 봇 두뇌 — 노드 봇(tools/sim_bot.mjs) · kit 안내 봇(hint) 공용. 화면에 보이는 것만 씀:
   적 자리 · 바라보는 쪽 · 다음 시선 그림자(WARN) · 소리 원 · 센서 · 삐걱 칸 · 엄폐 칸 · 야식 자리(그림 그대로)
   스타일: shallow(입구 근처만) · careful(들키지 않기 — 중간까지 + 안전하면 황금) · greedy(전부) · random(무작위 · 가끔 창문으로) */
import { NOISE, HEAR, OWNER, CAT, ROBOT } from './constants.js?v=28aad55267';
import { rad, seeDist, inRect, inAnyRect, clearLine } from './geom.js?v=28aad55267';
import { findPath } from './nav.js?v=28aad55267';

const CELL = 60;

export function createPlanner(style = 'careful', seed = 1) {
  let s = (seed >>> 0) || 1;
  const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296);
  const M = { style, path: null, pathT: 0, target: null, wait: 0, lastX: 0, lastY: 0, stillT: 0, rnd: { sx: 0, sy: 0, t: 0 }, goExit: false, danger: null, dangerT: 0, roomId: null, roomT: 0, thrown: 0, mapRoom: null, skip: new Set() };

  /** 위험 칸 지도(60u) — 지금 보이는 곳 + 곧 볼 곳(WARN 다음 시선) + 로봇 둘레 + 쳐다보는 고양이 */
  function dangerMap(S) {
    const room = S.room, cols = Math.ceil(room.W / CELL), rows = Math.ceil(room.H / CELL);
    const D = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL; let d = 0;
      for (const e of S.owners) {
        const r = OWNER.range * 1.05, f = rad(OWNER.fovDeg + 10);
        if (seeDist(e.x, e.y, e.ang, f, r, x, y, room.occ) >= 0) d = 2;
        else if ((e.state === 'warn' || e.state === 'turn') && seeDist(e.x, e.y, e.to, f, r, x, y, room.occ) >= 0) d = Math.max(d, 2);
        else if (e.state === 'idle' && seeDist(e.x, e.y, rad(e.o.angles[(e.i + 1) % e.o.angles.length]), f, r, x, y, room.occ) >= 0) d = Math.max(d, e.t < 1.4 ? 2 : 1);
        /* 조사하러 오는 중('?'): 가는 자리 둘레 + 그 자리에서 둘러볼 시야 */
        if ((e.state === 'go' || e.state === 'look') && e.goal) { const gd = Math.hypot(x - e.goal.x, y - e.goal.y); if (gd < 230) d = 2; else if (gd < OWNER.range * 0.8 && seeDist(e.goal.x, e.goal.y, Math.atan2(y - e.goal.y, x - e.goal.x), 7, OWNER.range * 0.8, x, y, room.occ) >= 0) d = Math.max(d, 1); }
      }
      for (const e of S.robots) {
        /* 로봇은 지금 자리 + 1.6초 뒤까지 갈 자리(보이는 길 그대로) */
        for (const q of robotAhead(e)) { const dd = Math.hypot(x - q.x, y - q.y); if (dd < ROBOT.detect + 70) d = 2; else if (dd < ROBOT.detect + 160) d = Math.max(d, 1); }
      }
      for (const e of S.cats) {
        if (e.state === 'look' || e.state === 'meow' || (e.state === 'doze' && e.t < 1.2)) { for (let a = -70; a <= 70; a += 20) if (seeDist(e.x, e.y, e.base + rad(a), rad(CAT.fovDeg), CAT.range, x, y, room.occ) >= 0) { d = 2; break; } }
        if (e.state === 'pounce' || e.state === 'sniff' || e.state === 'home') { if (Math.hypot(x - e.x, y - e.y) < 140) d = 2; }
        if ((e.state === 'windup' || e.state === 'pounce') && e.goal && Math.hypot(x - e.goal.x, y - e.goal.y) < 150) d = 2;
      }
      D[j * cols + i] = d;
    }
    return { D, cols, rows, at: (x, y) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= cols || j >= rows ? 0 : D[j * cols + i]; } };
  }

  function robotAhead(e) {
    const pts = [{ x: e.x, y: e.y }];
    if (e.state !== 'patrol') return pts;
    let x = e.x, y = e.y, seg = e.seg, left = ROBOT.speed * 1.6;
    for (let i = 0; i < 4 && left > 0; i++) {
      const n = e.b.path[seg], dx = n.x - x, dy = n.y - y, L = Math.hypot(dx, dy);
      const st = Math.min(L, left); x += dx / (L || 1) * st; y += dy / (L || 1) * st; left -= st; pts.push({ x, y });
      if (st >= L) seg = (seg + 1) % e.b.path.length;
    }
    return pts;
  }

  /** 이 단(gear)으로 움직이면 누가 듣나 */
  function heardAt(S, x, y, gear) {
    const P = S.P, room = S.room;
    let surf = room.surface; for (const f of room.floors) if (inRect(x, y, f)) surf = f.s;
    const creak = inAnyRect(x, y, room.creak) >= 0;
    let n = (NOISE.base[gear] + NOISE.perItem * P.sack.length) * NOISE.surface[surf];
    if (creak) n = Math.max(n, NOISE.creak[gear]);
    for (const e of S.owners) if (Math.hypot(e.x - x, e.y - y) < n * HEAR.owner * 1.15 + 10) return true;
    for (const e of S.robots) if (Math.hypot(e.x - x, e.y - y) < n * HEAR.robot * 1.15 + 10) return true;
    for (const e of S.cats) if (Math.hypot(e.x - x, e.y - y) < n * (creak ? HEAR.catCreak : HEAR.cat) * 1.15 + 10) return true;
    return false;
  }

  function pickTarget(S, R) {
    const P = S.P, room = S.room;
    const left = room.loot.filter((l) => !l.taken);
    const st = M.style;
    const want = left.filter((l) => {
      if (M.skip.has(l.x + ',' + l.y)) return false;
      /* 줍는 자리 자체가 누군가의 귀 안(기어도 들림)이면 노리지 않음 */
      if (heardAt(S, l.x, l.y, 'crawl')) return false;
      if (st === 'shallow') return l.tier === 'near' || l.dropped;
      if (st === 'careful') return l.tier !== 'deep' || l.dropped || (l.kind === 'golden' && P.sack.length >= 3);
      return true;
    });
    const tLimit = st === 'shallow' ? 40 : st === 'careful' ? 80 : 110;
    if (!want.length || R.roomT > tLimit || (st === 'careful' && P.sack.length >= 5) || (st === 'greedy' && P.sack.length >= 6 && !want.some((l) => l.kind === 'golden' || l.kind === 'legend'))) return { x: room.window.x + room.window.w / 2, y: room.window.y + room.window.h / 2, exit: true };
    /* 가까운 것부터 — 탐욕은 입구 · 중간을 먼저 다 담고 깊은 곳(황금 먼저)으로 */
    const tierW = (l) => (st === 'greedy' ? (l.tier === 'deep' ? (l.kind === 'golden' ? 600 : 900) : 0) : 0);
    want.sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) + tierW(a) - Math.hypot(b.x - P.x, b.y - P.y) - tierW(b));
    return want[0];
  }

  /** 한 번 판단 → 입력 */
  function decide(R, dt = 0.1) {
    const S = R.sim; if (!S || S.caught || S.exited) return {};
    const P = S.P, room = S.room;
    if (M.roomId !== room.id + ':' + R.i) { M.roomId = room.id + ':' + R.i; M.path = null; M.wait = 0; M.stillT = 0; M.thrown = 0; M.skip = new Set(); }
    if (M.style === 'random') return randomInput(R, dt);
    /* 너무 오래 머물렀으면(숨었다 나왔다 반복) 위험을 감수하고 창문으로 — 사람도 결국 그렇게 함 */
    if (R.roomT > 150) { const w = room.window, p = findPath(S.G.p, P.x, P.y, w.x + w.w / 2, w.y + w.h / 2); if (p && p.length) { const dx = p[0].x - P.x, dy = p[0].y - P.y, L = Math.hypot(dx, dy) || 1; return { sx: dx / L * 0.6, sy: dy / L * 0.6 }; } }
    M.dangerT -= dt;
    if (!M.danger || M.dangerT <= 0) { M.danger = dangerMap(S); M.dangerT = 0.15; }
    const DM = M.danger;
    const t = pickTarget(S, R);
    M.pathT -= dt;
    if (!M.path || M.pathT <= 0 || M.target !== t.id + ':' + t.x + ',' + t.y) {
      M.target = t.id + ':' + t.x + ',' + t.y;
      M.path = findPath(S.G.p, P.x, P.y, t.x, t.y, (k) => { const x = S.G.p.cx(k), y = S.G.p.cy(k); const d = DM.at(x, y); return (d === 2 ? 900 : d === 1 ? 250 : 0) + (inAnyRect(x, y, room.creak) >= 0 ? 60 : 0) + (inAnyRect(x, y, room.sensors) >= 0 ? 40 : 0) + (heardAt(S, x, y, 'crawl') ? 2500 : 0); }, 9000);
      M.pathT = 0.3;
    }
    if (!M.path || !M.path.length) return nudge();
    let wp = M.path[0];
    while (M.path.length > 1 && Math.hypot(wp.x - P.x, wp.y - P.y) < 18) { M.path.shift(); wp = M.path[0]; }
    const dx = wp.x - P.x, dy = wp.y - P.y, L = Math.hypot(dx, dy) || 1;
    const ux = dx / L, uy = dy / L;
    const ahead = { x: P.x + ux * 70, y: P.y + uy * 70 };
    const here = DM.at(P.x, P.y), next = Math.max(DM.at(ahead.x, ahead.y), !heardAt(S, P.x, P.y, 'crawl') && heardAt(S, ahead.x, ahead.y, 'crawl') && !(t && !t.exit && Math.hypot(t.x - P.x, t.y - P.y) < 75) ? 2 : 0);
    const gmax = S.gaugeMax;
    /* 보이는 중(게이지가 차는 중) → 가장 가까운 안전 칸 · 엄폐로 */
    const robotNear = S.robots.some((e) => Math.hypot(e.x - P.x, e.y - P.y) < ROBOT.detect + 60)
      || S.cats.some((e) => (e.state === 'windup' || e.state === 'pounce') && e.goal && Math.hypot(e.goal.x - P.x, e.goal.y - P.y) < 150);
    /* 엄폐 칸 안이면 멈춰서 숨음(0.25초) — 로봇이 지나가거나 시선이 돌아갈 때까지 */
    if (P.inCover && (robotNear || (gmax > 0.05 && here === 2) || (next === 2 && here !== 0))) { M.coverWait = (M.coverWait || 0) + dt; if (M.coverWait < 7) return {}; }
    else M.coverWait = 0;
    /* 지금 칸이 곧 보일 자리(다음 시선 그림자 · 시선 안)면 목표가 바로 앞이 아닌 한 시선 밖으로 먼저 비킴 */
    const tgtNear = t && !t.exit && Math.hypot(t.x - P.x, t.y - P.y) < 75;
    if (here === 2 && !P.inCover && !tgtNear) {
      const out = nearestClear(S, DM);
      if (out) return go(out.x - P.x, out.y - P.y, S, out, true, heardAt(S, P.x, P.y, 'walk') ? 'crawl' : 'walk');
    }
    if ((gmax > 0.15 || robotNear) && !P.hidden && !P.inCover) {
      const safe = nearestSafe(S, DM);
      if (safe) return go(safe.x - P.x, safe.y - P.y, S, safe, true);
    }
    /* 앞이 위험하면 기다림(지금 칸이 안전할 때) — 너무 오래 막히면 유인 · 결국 감수 */
    if (next === 2 && here !== 2) {
      M.wait += dt;
      if (M.wait > 2.2 && P.lures.length && P.lureCd <= 0 && (M.style !== 'shallow') && R.flags.throw) {
        const o = S.owners[0] || S.cats[0] || S.robots[0];
        if (o) { M.wait = 0; M.thrown++; const ax = o.x - P.x, ay = o.y - P.y, al = Math.hypot(ax, ay) || 1; return { throwAt: { x: o.x + ax / al * 220 + (rnd() - 0.5) * 120, y: o.y + ay / al * 220 + (rnd() - 0.5) * 120 } }; }
      }
      if (M.wait > (M.style === 'greedy' ? 10 : 8) && t && !t.exit) { M.skip.add(t.x + ',' + t.y); M.wait = 0; M.path = null; return {}; }
      if (M.wait < (M.style === 'greedy' ? 12 : 9)) {
        /* 엄폐 칸이 바로 옆이면 그 안에서 기다림 */
        const h = nearHide(S, 120);
        if (h && !P.inCover) return go(h.x - P.x, h.y - P.y, S, h, false, 'crawl');
        return {};
      }
    } else M.wait = Math.max(0, M.wait - dt * 2);
    return go(ux, uy, S, ahead, false);
  }

  function DM0(at) { return M.danger ? M.danger.at(at.x, at.y) : 0; }
  function go(ux, uy, S, at, flee, force) {
    const P = S.P, L = Math.hypot(ux, uy) || 1;
    let gear = force || 'crawl';
    if (!force) {
      if (!heardAt(S, at.x, at.y, 'walk') && !heardAt(S, P.x, P.y, 'walk')) gear = 'walk';
      if (M.style === 'greedy' && gear === 'walk' && !P.lock && P.stamina > 45 && DM0(at) === 0 && !heardAt(S, at.x, at.y, 'sprint') && !heardAt(S, P.x, P.y, 'sprint') && P.sack.length < 3) gear = 'sprint';
      if (gear !== 'crawl' && inAnyRect(at.x, at.y, S.room.sensors) >= 0) {
        const sz = S.sensors.find((z) => inRect(at.x, at.y, z.z));
        if (sz && sz.state === 'off') gear = 'crawl';
      }
      if (flee && M.style !== 'careful' && !P.lock && P.stamina > 30) gear = heardAt(S, P.x, P.y, 'walk') ? 'crawl' : 'walk';
    }
    const mag = gear === 'crawl' ? 0.3 : gear === 'walk' ? 0.6 : 1;
    M.stillT = Math.hypot(P.x - M.lastX, P.y - M.lastY) < 3 ? M.stillT + 0.1 : 0; M.lastX = P.x; M.lastY = P.y;
    if (M.stillT > 4) { M.stillT = 0; M.path = null; const a = rnd() * Math.PI * 2; return { sx: Math.cos(a) * 0.6, sy: Math.sin(a) * 0.6 }; }
    return { sx: ux / L * mag, sy: uy / L * mag };
  }
  function nudge() { const a = rnd() * Math.PI * 2; return { sx: Math.cos(a) * 0.5, sy: Math.sin(a) * 0.5 }; }
  function nearestSafe(S, DM) {
    const P = S.P; let best = null, bd = 1e9;
    /* 시선 밖 엄폐 먼저(시선 안 엄폐로 도망치면 게이지가 계속 참) */
    /* 엄폐 안에서 멈추면 시선 안이어도 안 보임 — 가장 가까운 엄폐(센서 켜진 칸은 빼고) */
    for (const h of S.room.hide) { const x = Math.max(h.x + 20, Math.min(h.x + h.w - 20, P.x)), y = Math.max(h.y + 20, Math.min(h.y + h.h - 20, P.y)), d = Math.hypot(x - P.x, y - P.y); if (d < bd && d < 300 && !S.sensors.some((z) => z.state === 'on' && inRect(x, y, z.z))) { bd = d; best = { x, y }; } }
    if (best) return best;
    for (let a = 0; a < 8; a++) for (const r of [90, 150, 220]) { const x = P.x + Math.cos(a * Math.PI / 4) * r, y = P.y + Math.sin(a * Math.PI / 4) * r; if (x < 30 || y < 30 || x > S.room.W - 30 || y > S.room.H - 30) continue; if (DM.at(x, y) === 0 && S.G.p.isFree(S.G.p.idx(x, y))) { const d = r; if (d < bd) { bd = d; best = { x, y }; } } }
    return best;
  }
  /** 가장 가까운 시선 밖 칸(엄폐 우선) — 길 거리 대신 직선 + 격자 열림 */
  function nearestClear(S, DM) {
    const P = S.P; let best = null, bd = 1e9;
    for (const h of S.room.hide) { const x = Math.max(h.x + 20, Math.min(h.x + h.w - 20, P.x)), y = Math.max(h.y + 20, Math.min(h.y + h.h - 20, P.y)), d = Math.hypot(x - P.x, y - P.y) - 60; if (d < bd && d < 220 && DM.at(x, y) < 2) { bd = d; best = { x, y }; } }
    for (let a = 0; a < 16; a++) for (const r of [70, 120, 180, 250]) {
      const x = P.x + Math.cos(a * Math.PI / 8) * r, y = P.y + Math.sin(a * Math.PI / 8) * r;
      if (x < 30 || y < 30 || x > S.room.W - 30 || y > S.room.H - 30 || r >= bd) continue;
      if (DM.at(x, y) === 0 && S.G.p.isFree(S.G.p.idx(x, y)) && clearLine(P.x, P.y, x, y, S.room.occ)) { bd = r; best = { x, y }; }
    }
    return best;
  }
  function nearHide(S, maxD) {
    const P = S.P; let best = null, bd = maxD;
    for (const h of S.room.hide) { const ix = Math.min(22, h.w / 2), iy = Math.min(22, h.h / 2), x = Math.max(h.x + ix, Math.min(h.x + h.w - ix, P.x)), y = Math.max(h.y + iy, Math.min(h.y + h.h - iy, P.y)), d = Math.hypot(x - P.x, y - P.y); if (d < bd) { bd = d; best = { x, y }; } }
    return best;
  }

  /** 무작위: 0.3~1.2초마다 방향 · 세기 바꿈 · 가끔 구르기 · 던지기 · 20% 판은 40초 뒤 창문으로 */
  function randomInput(R, dt) {
    const S = R.sim, P = S.P, Rm = M.rnd;
    if (R.roomT > 35 + (seed % 5) * 10) { const w = S.room.window; const p = findPath(S.G.p, P.x, P.y, w.x + w.w / 2, w.y + w.h / 2); if (p && p.length) { const dx = p[0].x - P.x, dy = p[0].y - P.y, L = Math.hypot(dx, dy) || 1; return { sx: dx / L * 0.7, sy: dy / L * 0.7 }; } }
    Rm.t -= dt;
    if (Rm.t <= 0) { const a = rnd() * Math.PI * 2, m = rnd() < 0.15 ? 0 : 0.2 + rnd() * 0.8; Rm.sx = Math.cos(a) * m; Rm.sy = Math.sin(a) * m; Rm.t = 0.3 + rnd() * 0.9; }
    const o = { sx: Rm.sx, sy: Rm.sy };
    if (rnd() < 0.01) o.roll = true;
    if (rnd() < 0.006) o.throwAt = rnd() < 0.5 ? 'tap' : { x: rnd() * S.room.W, y: rnd() * S.room.H };
    return o;
  }

  M.decide = decide;
  return M;
}
