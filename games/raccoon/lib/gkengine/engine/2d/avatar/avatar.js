/* 엔진 공통 — 아바타 런타임 (게임에서 쓰는 단위 하나)
   const lib = createAvatarLibrary(cfg); const ev = createEventTable(eventsJson, { weaponRels: profile.weaponRels });
   const a = createAvatar(lib, def, { events: ev });
   await a.preload(['idle', 'walk', 'atka', 'atkb']);         // 동작 × 8방향 포즈를 미리 조립(그 뒤 setAction 은 바로 바뀜)
   a.setAction('walk'); a.setDir(2) | a.faceTo(dx, dy);
   a.on('hit', (e) => …); a.on('foot', …); a.on('end', …);   // 동작 이벤트(events.js) · 'end' = 한 번 도는 동작이 끝남
   a.update(dt);                                              // 초
   a.draw(ctx, x, y)  |  a.quads(x, y, out)                   // Canvas2D 로 바로 | 배치 렌더러(batch_gl.js)용 목록
   a.boxes(x, y) → { hurt, weapon }                           // 판정 상자(hitbox.js)
   동작 이름: profile.actions 의 키(idle · walk · atka …) 또는 라이브러리 동작 문자열('cls:atka' · 'm:<클립>' · 'our:<id>' · 'ride:walk') */
import { normalizeDef } from './avatar_def.js';
import { fireBetween } from './events.js';
import { boxesFromQuads } from './hitbox.js';

/* (dx, dy) 화면 방향 → 8방향 번호(profile.dirs 순서: 0 아래 · 1 왼아래 · 2 왼 · 3 왼위 · 4 위 · 5 오른위 · 6 오른 · 7 오른아래) */
export function dirFromVector(dx, dy) {
  if (!dx && !dy) return 0;
  const a = Math.atan2(dy, dx) * 180 / Math.PI;      /* 0 = 오른쪽, 90 = 아래(화면 y 아래로 +) */
  const k = Math.round(((a + 360) % 360) / 45) % 8;  /* 0 오른 1 오른아래 2 아래 3 왼아래 4 왼 5 왼위 6 위 7 오른위 */
  return [6, 7, 0, 1, 2, 3, 4, 5][k];
}

export function createAvatar(lib, def, opt = {}) {
  const PR = lib.profile; const look = normalizeDef(def);
  const ev = opt.events || null;
  const poses = new Map();            /* 동작|방향 → P (조립 끝난 것) */
  const pending = new Map();
  const L = {};                       /* 이벤트 듣는 함수 */
  const S = { action: null, motion: null, dir: opt.dir || 0, t: 0, speed: 1, loop: true, P: null, ended: false, flash: 0, alpha: 1, events: [] };
  const motionOf = (a) => (PR.actions[a] || a);
  const key = (m, d) => m + '|' + d;
  async function load(m, d) {
    const k = key(m, d); if (poses.has(k)) return poses.get(k);
    if (!pending.has(k)) pending.set(k, lib.prepare(Object.assign({}, look, { motion: m, dir: d })).then((P) => { poses.set(k, P); pending.delete(k); return P; }));
    return pending.get(k);
  }
  function preload(actions, dirs) {
    const D = dirs || PR.dirs.map((_, i) => i);
    return Promise.all(actions.flatMap((a) => D.map((d) => load(motionOf(a), d))));
  }
  function loopOf(P) {
    if (P.veh) return true;
    if (P.our) return P.our.loop !== false;
    const b = P.layers.find((l) => l.slot === 'body'); const c = b && b.part.clips[P.clip];
    return c && c.loop != null ? !!c.loop : true;
  }
  function apply(P, restart) {
    S.P = P; S.events = ev ? ev.forPose(P) : [];
    if (restart) { S.t = 0; S.ended = false; S.fired0 = false; }
    S.loop = S.forceLoop != null ? S.forceLoop : loopOf(P);
  }
  function refresh(restart) {
    const k = key(S.motion, S.dir); const P = poses.get(k);
    if (P) { apply(P, restart); return true; }
    load(S.motion, S.dir).then((P2) => { if (S.motion + '|' + S.dir === k) apply(P2, restart); });
    return false;
  }
  const api = {
    look, poses,
    get action() { return S.action; }, get dir() { return S.dir; }, get t() { return S.t; }, get P() { return S.P; },
    get len() { return S.P ? S.P.len : 0; }, get loop() { return S.loop; }, get ended() { return S.ended; }, get events() { return S.events; },
    get flash() { return S.flash; }, set flash(v) { S.flash = v; }, get alpha() { return S.alpha; }, set alpha(v) { S.alpha = v; },
    preload, load: (a, d) => load(motionOf(a), d == null ? S.dir : d),
    /* 이 차림에서 그 동작이 실제로 그려지나(조립해 둔 것 기준) — 의상 몸이 그 동작을 '꺼 둔'(길이 0 · 켜짐 0) 경우 거짓 */
    valid(a, d) { const P = poses.get(key(motionOf(a), d == null ? S.dir : d)); return !!(P && P.len > 0 && !P.missing.includes('body') && P.layers.some((l) => l.slot === 'body')); },
    /* opt: { restart(같은 동작이어도 처음부터) · loop(덮어쓰기) · speed } */
    setAction(a, o = {}) {
      const m = motionOf(a); S.speed = o.speed || 1; S.forceLoop = o.loop != null ? o.loop : null;
      if (S.action === a && !o.restart && S.P) return api;
      S.action = a; S.motion = m; refresh(true); return api;
    },
    setDir(d) { d = ((d % 8) + 8) % 8; if (d === S.dir) return api; S.dir = d; if (S.motion) refresh(false); return api; },
    faceTo(dx, dy) { return api.setDir(dirFromVector(dx, dy)); },
    on(type, fn) { (L[type] = L[type] || []).push(fn); return api; },
    off(type, fn) { if (L[type]) L[type] = L[type].filter((f) => f !== fn); return api; },
    emit(type, e) { for (const f of L[type] || []) f(e, api); for (const f of L['*'] || []) f(e, api); },
    /* 시간 진행 + 이벤트 */
    update(dt) {
      if (S.flash > 0) S.flash = Math.max(0, S.flash - dt);
      const P = S.P; if (!P || S.ended) return;
      const len = P.len || 0; const t0 = S.t; let t1 = t0 + dt * S.speed;
      if (!S.loop && len && t1 >= len) {
        t1 = len; fireBetween(S.events, t0, t1, len, false, (e) => api.emit(e.type, e), true);
        S.t = len; S.ended = true; api.emit('end', { type: 'end', action: S.action }); return;
      }
      fireBetween(S.events, t0, t1, len, S.loop, (e) => api.emit(e.type, e), false);
      S.t = t1;
    },
    /* 그릴 때 쓰는 클립 시간(반복이면 길이로 감고, 한 번 도는 동작이면 끝 프레임에서 멈춤) */
    clipTime() { const P = S.P; if (!P || !P.len) return 0; return S.loop ? S.t % P.len : Math.min(S.t, P.len - 0.001); },
    /* 한 방향만 있는 동작(감정 · 프롤로그)은 그 방향 그림 그대로 — 오른쪽을 보고 있었으면 뒤집어 그림 */
    poseForDraw() { const P = S.P; if (!P) return null; if (P.dirs === 0 && PR.dirs[S.dir][1] && !P.flip) return Object.assign({}, P, { flip: true }); return P; },
    draw(g, x, y) { const P = api.poseForDraw(); if (P) lib.draw(g, P, api.clipTime(), Math.round(x), Math.round(y)); },
    quads(x, y, out = []) { const P = api.poseForDraw(); if (!P) return out; const n0 = out.length; lib.quads(P, api.clipTime(), Math.round(x), Math.round(y), undefined, out);
      if (S.flash > 0 || S.alpha < 1) for (let i = n0; i < out.length; i++) { out[i].flash = S.flash > 0 ? 1 : 0; out[i].alpha = S.alpha; }
      return out; },
    boxes(x, y) { return boxesFromQuads(api.quads(x, y, []), PR); },
  };
  return api;
}
