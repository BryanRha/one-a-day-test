/* 방 하나의 순수 로직 — 화면 · DOM 없음. 게임(play.js) · 노드 봇(tools/sim_bot.mjs) · room_check 가 같이 씀
   step(dt, input) 한 번 = 고정 스텝 1/60초. input = { sx, sy(스틱 −1~1 · 길이 = 편차), roll(누른 순간), throwAt({x,y} | 'tap'), cloak(누른 순간) }
   events 배열에 이번 스텝에서 생긴 일을 쌓음(소리 · 연출 · 기록은 바깥이 처리) */
import { ROOM, PLAYER, MOVE, NOISE, HEAR, SEE, OWNER, ROBOT, CAT, SENSOR, LURE, CLOAK, comboMul } from './constants.js?v=28aad55267';
import { rad, angleDiff, turnToward, inRect, inAnyRect, seeDist, clearLine, moveCircle, circleHitsRects, rng, clamp } from './geom.js?v=28aad55267';
import { makeGrid, findPath } from './nav.js?v=28aad55267';

const GEARS = ['stand', 'crawl', 'walk', 'sprint'];
const gridCache = new Map();
function grids(room) {
  let g = gridCache.get(room.id);
  if (!g) { g = { e: makeGrid(room, 40, 36), r: makeGrid(room, 40, 46), p: makeGrid(room, 30, PLAYER.radius + 6) }; gridCache.set(room.id, g); }
  return g;
}

export function createSim(room, opt = {}) {
  const G = grids(room);
  const flags = { roll: !!opt.roll, throw: !!opt.throw };
  const S = {
    room, G, t: 0, flags, events: [], caught: null, exited: false, clean: true, catches: 0,
    stats: { crawl: 0, walk: 0, sprint: 0, hide: 0, rolls: 0, throws: 0, lured: 0, heard: 0, sensor: 0, creak: 0, maxGauge: 0 },
    P: null, owners: [], robots: [], cats: [], sensors: [], flying: [], noises: [], dropped: 0,
    lit: false, inCreak: false, surface: room.surface, noise: 0, gaugeMax: 0,
  };
  const ev = (type, o = {}) => { S.events.push({ type, ...o }); };
  S.ev = ev;

  function resetPlayer(sack, lures, iframes) {
    S.P = {
      x: room.start.x, y: room.start.y, vx: 0, vy: 0, face: -Math.PI / 2, gear: 'stand', gi: 0, speed: 0,
      stamina: MOVE.staminaMax, lock: false, regenWait: 0, rollT: 0, rollCd: 0, rdx: 0, rdy: -1,
      iframes, cloakT: 0, hidden: false, still: 0, inCover: false, sack, lures, lureCd: 0, exitArm: PLAYER.exitArmSec,
      walkPhase: 0, pick: 0,
    };
  }
  function resetEnemies() {
    const r = rng(room.seed ^ 0x9e37);
    S.owners = room.owners.map((o) => {
      const a = rad(o.angles[o.startIndex]);
      return { kind: 'owner', o, x: o.x, y: o.y, hx: o.x, hy: o.y, i: o.startIndex, ang: a, base: a, from: a, to: a, state: 'idle', t: idleSec(o, 0) * (1 - o.idlePhase * 0.5), gauge: 0, unseen: 9, alert: 0, quiet: 0, heard: false, heardCd: 0, path: null, goal: null, look: 0, lure: 0, q: 0, walkT: 0 };
    });
    S.robots = room.robots.map((b) => {
      const a = b.path[b.startSeg], c = b.path[(b.startSeg + 1) % b.path.length];
      return { kind: 'robot', b, x: a.x + (c.x - a.x) * b.startF, y: a.y + (c.y - a.y) * b.startF, seg: (b.startSeg + 1) % b.path.length, ang: Math.atan2(c.y - a.y, c.x - a.x), state: 'patrol', t: 0, gauge: 0, unseen: 9, heard: false, heardCd: 0, path: null, goal: null, q: 0 };
    });
    S.cats = room.cats.map((c) => ({ kind: 'cat', c, x: c.x, y: c.y, hx: c.x, hy: c.y, base: rad(c.face), ang: rad(c.face), state: 'doze', t: c.firstDoze, gauge: 0, unseen: 9, heard: false, heardCd: 0, path: null, goal: null, q: 0, sweep: 0 }));
    S.sensors = room.sensors.map((z) => ({ z, state: 'off', t: 0 }));
    S.flying = []; S.noises = [];
    void r;
  }
  function idleSec(o, alert) {
    const r = rng((room.seed + S.t * 1000 + o.x) | 0);
    return r.range(OWNER.idleMin, OWNER.idleMax) * (o.tv ? OWNER.tvIdleMul : 1) * (alert >= 2 ? OWNER.alertIdleMul : 1);
  }

  resetPlayer(opt.sack ? opt.sack.slice() : [], opt.lures ? opt.lures.slice() : [], 0);
  resetEnemies();

  /* ── 소리 ── */
  function surfaceAt(x, y) {
    for (const f of room.floors) if (inRect(x, y, f)) return f.s;
    return room.surface;
  }
  function playerNoise() {
    const P = S.P;
    if (P.hidden || P.cloakT > 0) return 0;
    const sm = NOISE.surface[S.surface];
    if (P.rollT > 0) return MOVE.roll.noise * sm;
    if (P.speed <= NOISE.movingSpeed) return 0;
    const base = P.gear === 'crawl' ? NOISE.base.crawl : P.gear === 'walk' ? NOISE.base.walk : P.gear === 'sprint' ? NOISE.base.sprint : NOISE.base.crawl;
    let n = (base + NOISE.perItem * P.sack.length) * sm;
    if (S.inCreak) n = Math.max(n, NOISE.creak[P.gear === 'sprint' ? 'sprint' : P.gear === 'walk' ? 'walk' : 'crawl']);
    return n;
  }
  /** 적 e 가 (x,y) 에서 난 반지름 r 소리를 듣나 */
  function hears(e, x, y, r, creak = false) {
    if (r <= 0) return false;
    const mul = e.kind === 'owner' ? HEAR.owner : e.kind === 'robot' ? HEAR.robot : (creak ? HEAR.catCreak : HEAR.cat);
    return Math.hypot(e.x - x, e.y - y) < r * mul;
  }
  function allEnemies() { return [...S.owners, ...S.robots, ...S.cats]; }

  /** 한 번 나는 소리(던짐 · 착탄 · 센서) → 들은 적이 반응 */
  function burst(x, y, r, why, lure = null) {
    for (const e of allEnemies()) {
      if (!hears(e, x, y, r)) continue;
      if (lure) react(e, x, y, 'lure', lure);
      else if (e.lure <= 0 || !e.lure) react(e, x, y, why);
    }
  }

  /* ── 적 반응 ── */
  function react(e, x, y, why, lure = null) {
    const P = S.P;
    if (e.kind === 'owner') {
      if (why !== 'lure' && e.lure > 0) return;
      if (why !== 'lure' && why !== 'sensor') { e.alert = Math.min(2, e.alert + 1); e.quiet = 0; }
      const jx = why === 'lure' ? 0 : (rnd() - 0.5) * 2 * HEAR.jitter, jy = why === 'lure' ? 0 : (rnd() - 0.5) * 2 * HEAR.jitter;
      e.goal = { x: x + jx, y: y + jy };
      e.path = findPath(G.e, e.x, e.y, e.goal.x, e.goal.y);
      e.state = e.path ? 'go' : 'look'; e.t = 0;
      e.lookFor = why === 'lure' ? LURE[lure].owner : OWNER.lookSec;
      e.lure = why === 'lure' ? LURE[lure].dur + 4 : 0;
      e.q = 1.2;
      ev('heard', { who: 'owner', x: e.x, y: e.y, why });
    } else if (e.kind === 'robot') {
      if (why !== 'lure' && e.lure > 0) return;
      e.goal = { x, y }; e.path = findPath(G.r, e.x, e.y, x, y); e.state = e.path ? 'chase' : 'patrol'; e.t = 0;
      e.stay = why === 'lure' ? LURE[lure].robot : 0; e.lure = why === 'lure' ? LURE[lure].dur + 4 : 0;
      e.q = 1.2;
      ev('heard', { who: 'robot', x: e.x, y: e.y, why });
    } else {
      if (why !== 'lure' && e.lure > 0) return;
      if (e.state === 'pounce' || e.state === 'sniff') { if (why !== 'lure') return; }
      e.goal = { x, y }; e.state = 'windup'; e.t = CAT.pounceWindup;
      e.sniffFor = why === 'lure' ? LURE[lure].cat : CAT.sniffSec; e.lure = why === 'lure' ? LURE[lure].dur + 4 : 0;
      e.q = 1.2;
      ev('heard', { who: 'cat', x: e.x, y: e.y, why });
    }
    if (why === 'lure') S.stats.lured++;
    void P;
  }
  let rs = (room.seed * 7 + 13) >>> 0;
  function rnd() { rs = (Math.imul(rs ^ (rs >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return rs / 4294967296; }

  /** 길 따라 걷기 — 다 왔으면 true */
  function walkPath(e, speed, dt) {
    if (!e.path || !e.path.length) return true;
    let left = speed * dt;
    while (left > 0 && e.path.length) {
      const p = e.path[0], dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      if (d > 0.5) e.ang = turnToward(e.ang, Math.atan2(dy, dx), rad(540) * dt);
      if (d <= left) { e.x = p.x; e.y = p.y; e.path.shift(); left -= d; }
      else { e.x += dx / d * left; e.y += dy / d * left; left = 0; }
    }
    return !e.path.length;
  }

  /* ── 발견 게이지 ── */
  function seeFill(e, d, range, dt) {
    const k = clamp(d / range, 0, 1);
    let T = SEE.tNear + SEE.tFar * k;
    if (S.lit) T *= SEE.litTimeMul;
    e.gauge = Math.min(1, e.gauge + dt / T); e.unseen = 0;
  }
  function decay(e, dt) {
    e.unseen += dt;
    if (e.unseen > SEE.decayDelay) e.gauge = Math.max(0, e.gauge - SEE.decay * dt);
  }

  function updateOwner(e, dt, vis, px, py) {
    const o = e.o;
    e.heardCd = Math.max(0, e.heardCd - dt); e.q = Math.max(0, e.q - dt);
    if (e.lure > 0) e.lure -= dt;
    e.quiet += dt;
    if (e.quiet > OWNER.alertDecaySec && e.alert > 0) { e.alert--; e.quiet = 0; }
    /* 시야 */
    const fov = rad(OWNER.fovDeg), range = OWNER.range * (S.lit ? SEE.litRangeMul : 1);
    let d = -1;
    if (vis) d = seeDist(e.x, e.y, e.ang, fov, range, px, py, room.occ);
    if (d >= 0) seeFill(e, d, range, dt); else decay(e, dt);
    const sus = e.gauge > SEE.suspicious && vis && d >= 0;
    if (sus) { e.ang = turnToward(e.ang, Math.atan2(py - e.y, px - e.x), rad(90) * dt); return; }
    if (e.state === 'idle' || e.state === 'warn' || e.state === 'turn') {
      e.t -= dt;
      if (e.state === 'idle' && e.t <= 0) {
        e.state = 'warn'; e.t = OWNER.warnSec;
        e.nextI = (e.i + 1) % o.angles.length; e.to = rad(o.angles[e.nextI]);
      } else if (e.state === 'warn' && e.t <= 0) { e.state = 'turn'; e.t = OWNER.turnSec; e.from = e.ang; }
      else if (e.state === 'turn') {
        const k = 1 - Math.max(0, e.t) / OWNER.turnSec, q = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        e.ang = e.from + angleDiff(e.from, e.to) * q;
        if (e.t <= 0) { e.ang = e.to; e.base = e.to; e.i = e.nextI; e.state = 'idle'; e.t = idleSec(o, e.alert); }
      }
    } else if (e.state === 'go') {
      e.walkT += dt;
      if (walkPath(e, OWNER.walk, dt)) { e.state = 'look'; e.t = 0; e.lookBase = e.ang; }
    } else if (e.state === 'look') {
      e.t += dt;
      const sw = rad(OWNER.lookSweepDeg) * (e.alert >= 2 ? 1.3 : 1);
      e.ang = (e.lookBase ?? e.ang) + Math.sin(e.t * 2.4) * sw;
      if (e.t >= (e.lookFor || OWNER.lookSec)) {
        e.path = findPath(G.e, e.x, e.y, e.hx, e.hy); e.state = e.path ? 'back' : 'idle'; e.t = idleSec(o, e.alert);
        if (!e.path) { e.x = e.hx; e.y = e.hy; }
      }
    } else if (e.state === 'back') {
      e.walkT += dt;
      if (walkPath(e, OWNER.walk, dt)) {
        e.x = e.hx; e.y = e.hy; e.state = 'turn'; e.t = OWNER.turnSec; e.from = e.ang; e.to = rad(o.angles[e.i]); e.nextI = e.i;
      }
    }
  }

  function updateRobot(e, dt, vis, px, py) {
    const b = e.b;
    e.heardCd = Math.max(0, e.heardCd - dt); e.q = Math.max(0, e.q - dt);
    if (e.lure > 0) e.lure -= dt;
    /* 감지: 몸 접촉 또는 감지 원 + 가림 없음 */
    const d = Math.hypot(px - e.x, py - e.y);
    if (vis && d < ROBOT.body + PLAYER.radius) { e.gauge = Math.min(1, e.gauge + dt / CAT.touchT); e.unseen = 0; }
    else if (vis && d < ROBOT.detect && Math.abs(angleDiff(Math.atan2(py - e.y, px - e.x), e.ang)) < rad(ROBOT.coneDeg / 2) && clearLine(e.x, e.y, px, py, room.occ)) { e.gauge = Math.min(1, e.gauge + dt / ROBOT.detectT); e.unseen = 0; }
    else decay(e, dt);
    if (e.state === 'patrol') {
      if (e.t > 0) { e.t -= dt; const n = b.path[e.seg]; e.ang = turnToward(e.ang, Math.atan2(n.y - e.y, n.x - e.x), rad(ROBOT.turnDegPerSec) * dt); return; }
      const n = b.path[e.seg], dx = n.x - e.x, dy = n.y - e.y, dd = Math.hypot(dx, dy), st = ROBOT.speed * dt;
      e.ang = turnToward(e.ang, Math.atan2(dy, dx), rad(ROBOT.turnDegPerSec) * dt);
      if (dd <= st) { e.x = n.x; e.y = n.y; e.seg = (e.seg + 1) % b.path.length; e.t = ROBOT.pauseAtCorner; }
      else { e.x += dx / dd * st; e.y += dy / dd * st; }
    } else if (e.state === 'chase') {
      e.t += dt;
      const done = walkPath(e, ROBOT.chase, dt);
      if (done && e.stay > 0) { e.state = 'stay'; e.t = e.stay; }
      else if (done || (e.t > ROBOT.chaseMax && !(e.lure > 0))) backToPath(e);
    } else if (e.state === 'stay') {
      e.t -= dt; e.ang += rad(160) * dt;
      if (e.t <= 0) backToPath(e);
    } else if (e.state === 'back') {
      if (walkPath(e, ROBOT.speed, dt)) e.state = 'patrol';
    }
  }
  function backToPath(e) {
    const b = e.b; let best = 0, bd = 1e9;
    for (let i = 0; i < b.path.length; i++) { const d = Math.hypot(b.path[i].x - e.x, b.path[i].y - e.y); if (d < bd) { bd = d; best = i; } }
    e.seg = best; e.path = findPath(G.r, e.x, e.y, b.path[best].x, b.path[best].y); e.state = e.path ? 'back' : 'patrol'; e.t = 0; e.stay = 0;
  }

  function updateCat(e, dt, vis, px, py) {
    const c = e.c;
    e.heardCd = Math.max(0, e.heardCd - dt); e.q = Math.max(0, e.q - dt);
    if (e.lure > 0) e.lure -= dt;
    let seen = false;
    if (e.state === 'look' && vis) {
      const d = seeDist(e.x, e.y, e.ang, rad(CAT.fovDeg), CAT.range * (S.lit ? SEE.litRangeMul : 1), px, py, room.occ);
      if (d >= 0) { seeFill(e, d, CAT.range, dt); seen = true; }
    }
    if ((e.state === 'pounce' || e.state === 'sniff' || e.state === 'home') && vis && Math.hypot(px - e.x, py - e.y) < CAT.body + PLAYER.radius) {
      e.gauge = Math.min(1, e.gauge + dt / CAT.touchT); e.unseen = 0; seen = true;
    }
    if (!seen) decay(e, dt);
    e.t -= dt;
    if (e.state === 'doze') { if (e.t <= 0) { e.state = 'meow'; e.t = CAT.meowSec; ev('meow', { x: e.x, y: e.y }); } }
    else if (e.state === 'meow') { if (e.t <= 0) { e.state = 'look'; e.t = CAT.lookSec; e.sweep = 0; } }
    else if (e.state === 'look') {
      e.sweep += dt;
      const k = Math.min(1, e.sweep / CAT.lookSec), sw = rad(CAT.lookSweepDeg);
      e.ang = e.base - sw / 2 + sw * k;
      if (e.t <= 0) { e.state = 'doze'; e.t = dozeSec(); e.ang = e.base; }
    } else if (e.state === 'windup') {
      if (e.t <= 0) { e.path = findPath(G.e, e.x, e.y, e.goal.x, e.goal.y); e.state = e.path ? 'pounce' : 'sniff'; e.t = e.sniffFor; }
    } else if (e.state === 'pounce') {
      if (walkPath(e, CAT.pounceSpeed, dt)) { e.state = 'sniff'; e.t = e.sniffFor || CAT.sniffSec; }
    } else if (e.state === 'sniff') {
      e.ang += Math.sin(S.t * 6) * dt * 2;
      if (e.t <= 0) { e.path = findPath(G.e, e.x, e.y, e.hx, e.hy); e.state = 'home'; }
    } else if (e.state === 'home') {
      if (walkPath(e, CAT.returnSpeed, dt)) { e.x = e.hx; e.y = e.hy; e.state = 'doze'; e.t = dozeSec(); e.ang = e.base; }
    }
    void c;
  }
  function dozeSec() { return CAT.dozeMin + (CAT.dozeMax - CAT.dozeMin) * rnd(); }

  /* ── 한 스텝 ── */
  function step(dt, inp = {}) {
    S.events.length = 0;
    if (S.caught || S.exited) return S.events;
    S.t += dt;
    const P = S.P;
    /* 스틱 → 단(히스테리시스) */
    let sx = inp.sx || 0, sy = inp.sy || 0;
    let mag = Math.min(1, Math.hypot(sx, sy));
    if (mag < 0.06) mag = 0;
    const H = MOVE.hyst;
    const gi = mag === 0 ? 0 : (() => {
      let g = mag <= MOVE.crawlMax ? 1 : mag <= MOVE.walkMax ? 2 : 3;
      if (P.gi > 0 && g !== P.gi) {
        /* 경계에서 0.05 넘어야 바뀜 */
        if (g > P.gi && mag < (P.gi === 1 ? MOVE.crawlMax : MOVE.walkMax) + H) g = P.gi;
        else if (g < P.gi && mag > (P.gi === 2 ? MOVE.crawlMax : MOVE.walkMax) - H) g = P.gi;
      }
      if (inp.gear) g = inp.gear;   /* 키보드: 단을 직접 */
      if (g === 3 && P.lock) g = 2;
      return g;
    })();
    if (gi !== P.gi && gi > 0 && P.gi > 0) ev('gear', { gi });
    P.gi = gi; P.gear = GEARS[gi];
    /* 구르기 */
    P.rollCd = Math.max(0, P.rollCd - dt);
    if (inp.roll && flags.roll && P.rollT <= 0 && P.rollCd <= 0 && !P.lock && P.stamina >= MOVE.roll.cost) {
      P.rollT = MOVE.roll.sec; P.rollCd = MOVE.roll.sec + MOVE.roll.cooldown; P.stamina -= MOVE.roll.cost;
      if (mag > 0) { P.rdx = sx / Math.hypot(sx, sy); P.rdy = sy / Math.hypot(sx, sy); } else { P.rdx = Math.cos(P.face); P.rdy = Math.sin(P.face); }
      P.hidden = false; P.still = 0; S.stats.rolls++; ev('roll', {});
      if (P.stamina <= 0) { P.stamina = 0; P.lock = true; }
    } else if (inp.roll && flags.roll && (P.lock || P.stamina < MOVE.roll.cost)) ev('noStamina', {});
    /* 망토 */
    if (inp.cloak && P.cloakT <= 0) { P.cloakT = CLOAK.sec; ev('cloak', {}); }
    P.cloakT = Math.max(0, P.cloakT - dt);
    P.iframes = Math.max(0, P.iframes - dt);
    /* 이동 */
    let hit = false;
    if (P.rollT > 0) {
      P.rollT -= dt;
      P.vx = P.rdx * MOVE.roll.speed; P.vy = P.rdy * MOVE.roll.speed;
      hit = moveCircle(P, P.vx, P.vy, dt, PLAYER.radius, room.occ, ROOM.W, ROOM.H);
      if (hit) P.rollT = 0;
      P.face = Math.atan2(P.rdy, P.rdx);
    } else {
      const top = gi === 0 ? 0 : Math.max(40, (gi === 1 ? MOVE.crawl : gi === 2 ? MOVE.walk : MOVE.sprint) - Math.min(MOVE.carrySlowMax, MOVE.carrySlow * P.sack.length));
      const tx = mag > 0 ? sx / Math.hypot(sx, sy) * top : 0, ty = mag > 0 ? sy / Math.hypot(sx, sy) * top : 0;
      const ax = tx - P.vx, ay = ty - P.vy, al = Math.hypot(ax, ay), lim = (mag > 0 ? MOVE.accel : MOVE.friction) * dt;
      if (al <= lim) { P.vx = tx; P.vy = ty; } else { P.vx += ax / al * lim; P.vy += ay / al * lim; }
      const ox = P.x, oy = P.y;
      hit = moveCircle(P, P.vx, P.vy, dt, PLAYER.radius, room.occ, ROOM.W, ROOM.H);
      /* 막힌 쪽 속도는 버림(벽에 붙어 미끄러지기) */
      if (hit) { const rvx = (P.x - ox) / dt, rvy = (P.y - oy) / dt; P.vx = Math.abs(rvx) < Math.abs(P.vx) ? rvx : P.vx; P.vy = Math.abs(rvy) < Math.abs(P.vy) ? rvy : P.vy; }
      if (mag > 0) P.face = turnToward(P.face, Math.atan2(sy, sx), rad(720) * dt);
    }
    P.speed = Math.hypot(P.vx, P.vy);
    P.walkPhase += P.speed * dt / 60;
    /* 스태미나 */
    if (P.rollT <= 0) {
      if (gi === 3 && P.speed > 5) { P.stamina -= MOVE.sprintDrain * dt; P.regenWait = 0; if (P.stamina <= 0) { P.stamina = 0; P.lock = true; ev('lock', {}); } }
      else {
        P.regenWait += dt;
        const wait = gi === 0 ? MOVE.regenDelayStop : MOVE.regenDelayCrawl, rate = gi === 2 ? MOVE.walkRegen : MOVE.regen;
        if (P.regenWait >= wait) P.stamina = Math.min(MOVE.staminaMax, P.stamina + rate * dt * (P.hidden ? 1.5 : 1));
      }
    }
    if (P.lock && P.stamina >= MOVE.unlockAt) { P.lock = false; ev('unlock', {}); }
    /* 바닥 · 삐걱 · 센서 */
    S.surface = surfaceAt(P.x, P.y);
    const wasCreak = S.inCreak;
    S.inCreak = inAnyRect(P.x, P.y, room.creak) >= 0 && P.speed > NOISE.movingSpeed && P.cloakT <= 0;
    if (S.inCreak) { S.creakT = (S.creakT || 0) - dt; if (S.creakT <= 0 || !wasCreak) { S.creakT = 0.45; S.stats.creak++; ev('creak', { x: P.x, y: P.y, gear: P.gear }); } }
    S.lit = false;
    for (const s of S.sensors) {
      const inside = inRect(P.x, P.y, s.z);
      if (s.state === 'off') { if (inside && P.speed >= SENSOR.triggerSpeed && P.cloakT <= 0 && P.rollT <= 0) { s.state = 'warn'; s.t = SENSOR.warnSec; ev('sensorWarn', {}); } }
      else if (s.state === 'warn') { s.t -= dt; if (s.t <= 0) { s.state = 'on'; s.t = SENSOR.onSec; S.stats.sensor++; ev('sensorOn', { x: s.z.lamp.x, y: s.z.lamp.y }); for (const e of S.owners) if (!(e.lure > 0) && e.state !== 'go') react(e, s.z.lamp.x, s.z.lamp.y, 'sensor'); } }
      else if (s.state === 'on') { s.t -= dt; if (inside) S.lit = true; if (s.t <= 0) { s.state = 'cool'; s.t = SENSOR.cooldownSec; ev('sensorOff', {}); } }
      else if (s.state === 'cool') { s.t -= dt; if (s.t <= 0) s.state = 'off'; }
    }
    /* 숨기(자동) */
    P.inCover = inAnyRect(P.x, P.y, room.hide, PLAYER.coverPad) >= 0 && !S.lit;
    if (P.speed < 5 && P.rollT <= 0) P.still += dt; else P.still = 0;
    const wasHidden = P.hidden;
    P.hidden = P.inCover && P.still >= PLAYER.hideStillSec;
    if (P.hidden && !wasHidden) ev('hide', {});
    if (!P.hidden && wasHidden) ev('unhide', {});
    /* 기록 */
    if (P.hidden) S.stats.hide += dt;
    else if (P.speed > 5) S.stats[P.gear === 'sprint' ? 'sprint' : P.gear === 'walk' ? 'walk' : 'crawl'] += dt;
    /* 줍기 */
    P.pick = Math.max(0, P.pick - dt);
    for (const l of room.loot) {
      if (l.taken) continue;
      if (Math.hypot(l.x - P.x, l.y - P.y) <= PLAYER.pickupRadius) {
        l.taken = true; P.sack.push({ id: l.id, kind: l.kind, value: l.value, name: l.name });
        P.pick = 0.25;
        ev('loot', { kind: l.kind, id: l.id, name: l.name, value: l.value, x: l.x, y: l.y, n: P.sack.length, mul: comboMul(P.sack.length) });
      }
    }
    for (const u of room.lures) {
      if (u.taken || P.lures.length >= LURE.maxCarry) continue;
      if (Math.hypot(u.x - P.x, u.y - P.y) <= PLAYER.pickupRadius) { u.taken = true; P.lures.push(u.k); ev('lurePick', { k: u.k, first: !flags.throw }); flags.throw = true; }
    }
    /* 던지기 */
    P.lureCd = Math.max(0, P.lureCd - dt);
    if (inp.throwAt && flags.throw && P.lures.length && P.lureCd <= 0) {
      const k = P.lures.shift();
      let tx, ty;
      if (inp.throwAt === 'tap') { tx = P.x + Math.cos(P.face) * LURE.tapRange; ty = P.y + Math.sin(P.face) * LURE.tapRange; }
      else { tx = inp.throwAt.x; ty = inp.throwAt.y; const d = Math.hypot(tx - P.x, ty - P.y); if (d > LURE.maxRange) { tx = P.x + (tx - P.x) / d * LURE.maxRange; ty = P.y + (ty - P.y) / d * LURE.maxRange; } }
      const d = Math.max(1, Math.hypot(tx - P.x, ty - P.y));
      S.flying.push({ k, x: P.x, y: P.y, vx: (tx - P.x) / d * LURE.flight, vy: (ty - P.y) / d * LURE.flight, left: d, bounced: false, h: 0, tot: d });
      P.lureCd = LURE.cooldown; S.stats.throws++;
      ev('throw', { k, x: P.x, y: P.y, tx, ty });
      if (!(P.hidden || P.cloakT > 0)) burst(P.x, P.y, NOISE.throwSelf, 'throw');
    } else if (inp.throwAt && flags.throw && !P.lures.length) ev('noLure', {});
    for (const f of S.flying) {
      const st = Math.min(f.left, LURE.flight * dt), nx = f.x + f.vx / LURE.flight * st, ny = f.y + f.vy / LURE.flight * st;
      const blocked = nx < 8 || ny < 8 || nx > ROOM.W - 8 || ny > ROOM.H - 8 || circleHitsRects(nx, ny, 8, room.occ);
      if (blocked && !f.bounced) {
        /* 한 번 튕김: 어느 축으로 막혔나 */
        const bx = nx < 8 || nx > ROOM.W - 8 || circleHitsRects(nx, f.y, 8, room.occ), by = ny < 8 || ny > ROOM.H - 8 || circleHitsRects(f.x, ny, 8, room.occ);
        if (bx) f.vx = -f.vx; if (by) f.vy = -f.vy; if (!bx && !by) { f.vx = -f.vx; f.vy = -f.vy; }
        f.bounced = true; f.left = Math.min(f.left, 180); ev('bounce', { x: f.x, y: f.y, k: f.k });
      } else if (blocked) { f.left = 0; }
      else { f.x = nx; f.y = ny; f.left -= st; }
      f.h = Math.sin(Math.PI * clamp(1 - f.left / Math.max(1, f.tot), 0, 1)) * 40;
      if (f.left <= 0.01) {
        f.done = true;
        const sp = LURE[f.k], r = sp.radius * (f.bounced ? LURE.bounceMul : 1);
        S.noises.push({ x: f.x, y: f.y, r, t: sp.dur, k: f.k, max: sp.dur });
        ev('land', { k: f.k, x: f.x, y: f.y, r });
        burst(f.x, f.y, r, 'lure', f.k);
        /* 착탄 자리에 물건이 남음(다시 주울 수 있게) — 격자 안 가장 가까운 칸 */
        const kk = G.p.nearest(f.x, f.y, 200);
        if (kk >= 0) room.lures.push({ x: G.p.cx(kk), y: G.p.cy(kk), k: f.k, taken: false, thrown: true, wait: 1.2 });
      }
    }
    S.flying = S.flying.filter((f) => !f.done);
    for (const u of room.lures) if (u.wait) u.wait = Math.max(0, u.wait - dt);
    for (const n of S.noises) n.t -= dt;
    S.noises = S.noises.filter((n) => n.t > 0);
    /* 소리 → 들음(가장자리에서 한 번) */
    const nr = S.noise = playerNoise();
    for (const e of allEnemies()) {
      const now = hears(e, P.x, P.y, nr, S.inCreak);
      if (now && !e.heard && e.heardCd <= 0) { e.heardCd = HEAR.edgeCooldown; S.stats.heard++; react(e, P.x, P.y, 'noise'); }
      e.heard = now;
    }
    /* 적 + 발견 */
    const vis = !(P.hidden || P.iframes > 0 || P.rollT > 0 || P.cloakT > 0);
    let gmax = 0, by = null;
    for (const e of S.owners) { updateOwner(e, dt, vis, P.x, P.y); if (e.gauge > gmax) { gmax = e.gauge; by = e; } }
    for (const e of S.robots) { updateRobot(e, dt, vis, P.x, P.y); if (e.gauge > gmax) { gmax = e.gauge; by = e; } }
    for (const e of S.cats) { updateCat(e, dt, vis, P.x, P.y); if (e.gauge > gmax) { gmax = e.gauge; by = e; } }
    S.gaugeMax = gmax; S.stats.maxGauge = Math.max(S.stats.maxGauge, gmax);
    if (gmax >= 1) caught(by);
    /* 나가기 */
    /* 창문 칸에 머물면 나감 — 자루가 있으면 0.3초 · 빈손이면 1.0초(실수로 빈손 탈출 막기 · 그동안 고리가 참) */
    P.exitArm = Math.max(0, P.exitArm - dt);
    const inWin = P.exitArm <= 0 && inRect(P.x, P.y, room.window, 4) && P.y >= room.window.y - 6;
    if (inWin) { const need = P.sack.length ? PLAYER.exitHold : PLAYER.exitHoldEmpty; P.exitT = (P.exitT || 0) + dt; P.exitK = Math.min(1, P.exitT / need); if (P.exitT >= need && !S.caught) { S.exited = true; ev('exit', { n: P.sack.length }); } }
    else { P.exitT = 0; P.exitK = 0; }
    return S.events;
  }

  function caught(by) {
    const P = S.P;
    const n = P.sack.length, lose = Math.floor(n / 2);
    const lost = P.sack.splice(n - lose, lose);
    /* 쏟아진 야식은 들킨 자리 주변 바닥에(다시 주울 수 있음) */
    const pts = [];
    for (let i = 0; i < lost.length; i++) {
      const a = (i / Math.max(1, lost.length)) * Math.PI * 2 + 0.6, rr = 70 + (i % 2) * 40;
      const k = G.p.nearest(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr, 260);
      const x = k >= 0 ? G.p.cx(k) : P.x, y = k >= 0 ? G.p.cy(k) : P.y;
      room.loot.push({ x, y, kind: lost[i].kind, id: lost[i].id, name: lost[i].name, value: lost[i].value, taken: false, tier: 'drop', dropped: true });
      pts.push({ x, y, kind: lost[i].kind });
    }
    S.caught = { by: by ? by.kind : 'owner', x: P.x, y: P.y, lost: lost.length, kept: P.sack.length, pts };
    S.clean = false; S.catches++;
    ev('caught', { ...S.caught });
  }

  /** 이어하기: 창문에서 다시 · 자루 그대로 · 2초 무적 · 적 · 센서 처음 상태 */
  function revive() {
    const sack = S.P.sack, lures = S.P.lures;
    resetPlayer(sack, lures, PLAYER.reviveIframes);
    resetEnemies();
    S.caught = null; S.exited = false;
  }

  /** 지금 자루 가치(배수 포함 · 보너스 없음) */
  function sackValue() { const s = S.P.sack; const sum = s.reduce((a, b) => a + b.value, 0); return Math.round(sum * comboMul(s.length)); }

  S.step = step; S.revive = revive; S.sackValue = sackValue;
  return S;
}
