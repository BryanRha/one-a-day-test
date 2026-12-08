// engine/2d/map — 맵 시험 플레이: 캐릭터 세우기 · 누른 곳으로 길찾기 걷기(걷기/서기 동작) · 스킬 이펙트 · 카메라 따라가기
// demo_play.html 과 편집기 '시험 플레이'가 같이 쓴다. 게임 자원(어떤 캐릭터 · 어떤 이펙트)은 cast 로 받는다(도깨비 = demo_dokkaebi.js).
//   const P = await createPlay({ R, map, packs, cam, cast, count: 12 });
//   매 프레임: P.update(dt); R.render(map, cam, { packs, extra: P.extra });
//   입력: P.tap(sx, sy)(css px) · P.skill('slash' | …) · P.setCount(n)
//   cast = { makeAvatar(i, player) → Promise<아바타>, fxLib, skills: { 이름: { fx | fxDir[8], at: 'self' | 'front' | 'ground', action?, scale?, hit? } }, hitFx?, up? }
import { createNav } from './map_nav.js';
import { bakeNav } from './map_bake.js';
import { createActorRenderer } from './map_actors.js';
import { createFxWorld } from '../avatar/fx_player.js';

export async function createPlay({ R, map, packs = {}, cam, cast, count = 8, follow = true, seed = 7 }) {
  let rs = seed >>> 0 || 1; const rnd = () => ((rs = (Math.imul(rs, 1103515245) + 12345) >>> 0) / 4294967296);
  /* 길: 맵 통행 격자(원작 내비 · 편집기로 칠한 것) — 없으면 메시에서 굽기 */
  let baked = null;
  if (!map.collision || !map.collision.rle) { baked = bakeNav(map, packs); }
  const nav = baked ? createNav({ collision: baked }) : createNav(map);
  const P = { nav, baked, actors: [], fx: [], items: [], player: null, follow, stats: { walkCells: 0 }, cast, map, speed: cast.speed || 4.2 };
  const AR = createActorRenderer(R, {}); P.AR = AR;
  const FX = cast.fxLib ? createFxWorld(cast.fxLib, { ppu: 50, pitch: cam.fov > 0 ? cam.pitch : cam.pitch }) : null; P.FX = FX;
  const walkable = []; for (let k = 0; k < nav.W * nav.H; k++) if (nav.cells[k] === 1) walkable.push(k); P.stats.walkCells = walkable.length;
  const hAt = (x, z, fb) => { if (!nav.heights) return fb ?? 0; const h = nav.heightAt(x, z); return Number.isFinite(h) ? h : fb; };   /* 높이 없는 격자(편집기 맵)는 바닥 층 높이 */
  const center = (k) => { const [x, z] = nav.center(k % nav.W, (k / nav.W) | 0); return [x, hAt(x, z, 0), z]; };
  function spawnPoint(near, r) {
    if (!walkable.length) return near ? near.slice() : [0, 0, 0];
    for (let t = 0; t < 60; t++) { const k = walkable[Math.floor(rnd() * walkable.length)]; const p = center(k); if (!near || Math.hypot(p[0] - near[0], p[2] - near[2]) < r) return p; }
    return center(walkable[Math.floor(rnd() * walkable.length)]);
  }
  /* 시작점: 등장 지점 → 가장 가까운 걷는 칸 */
  const sp = (map.events.find((e) => e.kind === 'spawn') || {}).pos;
  function snap(p) { if (!p) return spawnPoint(); const [i, j] = nav.cellOf(p[0], p[2]); const q = nav.ok(i, j) ? [i, j] : nav.nearestOk(i, j, 60); if (!q) return spawnPoint(); const c = nav.center(q[0], q[1]); return [c[0], hAt(c[0], c[1], p[1]), c[1]]; }
  const start = snap(sp);
  async function addActor(i) {
    const isP = i === 0; const a = await cast.makeAvatar(i, isP); if (!a) return null;
    const pos = isP ? start.slice() : spawnPoint(start, 14);
    const u = { kind: 'avatar', avatar: a, pos, path: null, speed: isP ? P.speed : 1.6 + rnd() * 1.2, wait: rnd() * 3, player: isP, up: cast.up || 1.4, busy: 0 };
    a.setAction('idle'); a.setDir(Math.floor(rnd() * 8)); return u;
  }
  P.setCount = async (n) => {
    n = Math.max(1, n | 0);
    while (P.actors.length > n) P.actors.pop();
    const add = []; for (let i = P.actors.length; i < n; i++) add.push(addActor(i));
    for (const u of await Promise.all(add)) if (u) P.actors.push(u);
    P.player = P.actors[0];
  };
  await P.setCount(count);
  /* 화면 방향 → 아바타 8방향 */
  const tmpA = [0, 0, 0], tmpB = [0, 0, 0];
  function face(u, dx, dz) { cam.project(u.pos[0], u.pos[1], u.pos[2], tmpA); cam.project(u.pos[0] + dx, u.pos[1], u.pos[2] + dz, tmpB); u.avatar.faceTo(tmpB[0] - tmpA[0], tmpB[1] - tmpA[1]); }
  function goTo(u, x, z) { const p = nav.findPath(u.pos[0], u.pos[2], x, z); if (p && p.length) { u.path = p; u.pi = 0; return true; } return false; }
  /* 화면(css px) → 바닥 점: 평면 교차 → 그 점 높이로 다시(지형 따라 4번) */
  P.pick = (sx, sy) => {
    let h = P.player ? P.player.pos[1] : 0, p = null;
    for (let k = 0; k < 5; k++) { p = cam.unprojectToPlane(sx, sy, 'xz', h); if (!p) return null; const nh = nav.heightAt(p[0], p[2]); if (!Number.isFinite(nh)) break; h = nh; }
    return p;
  };
  P.tap = (sx, sy) => { const p = P.pick(sx, sy); if (!p || !P.player) return null; P.lastTap = p; const ok = goTo(P.player, p[0], p[2]); return ok ? P.player.path : null; };
  P.goTo = (x, z) => P.player && goTo(P.player, x, z);
  /* 스킬 → 동작 + 이펙트(원작 프리팹) */
  function spawnFx(name, pos, o = {}) {
    if (!FX || !name) return null; const inst = FX.spawn(name, { x: 0, y: 0, dir: o.dir || 0, scale: o.scale || 1, yaw: o.yaw, attach: o.attach, ground: o.ground });   /* ground = 바닥에 까는 이펙트(캐릭터 밑) */
    if (!inst) return null; const it = { kind: 'fx', world: FX, inst, pos: pos && pos.slice(), follow: o.follow || null, up: o.up || 1.4 }; P.fx.push(it); return it;
  }
  P.spawnFx = spawnFx;
  P.skill = (name, from = P.player) => {
    const s = cast.skills[name]; if (!s || !from) return false; const a = from.avatar; const d = a.dir;
    if (s.action) { from.path = null; a.setAction(s.action, { restart: true, loop: false }); from.busy = s.lock || 0.5; }
    const fwd = dirVec(d); const at = s.at === 'front' ? [from.pos[0] + fwd[0] * (s.dist || 3), 0, from.pos[2] + fwd[1] * (s.dist || 3)] : from.pos.slice();
    at[1] = hAt(at[0], at[2], from.pos[1]);
    const fx = s.fxDir ? s.fxDir[d] : s.fx;
    spawnFx(fx, at, { dir: d, scale: s.scale || 1, yaw: s.yaw, attach: s.attach, ground: s.ground, follow: s.at === 'self' && s.follow ? () => from.pos : null });
    if (s.hit && cast.hitFx) for (const u of P.actors) if (u !== from && Math.hypot(u.pos[0] - at[0], u.pos[2] - at[2]) < (s.radius || 2.5)) {
      spawnFx(cast.hitFx, [u.pos[0], u.pos[1] + 0.65 * (u.up / 1.4), u.pos[2]], { dir: d }); u.avatar.flash = 0.15; }
    return true;
  };
  /* 화면 기준 8방향 번호 → 바닥 방향(xz) — 카메라 오른쪽 · 앞(바닥에 눌린) 축으로 */
  function dirVec(d) {
    const sv = [[0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071], [1, 0], [0.7071, 0.7071]][d];   /* 화면 (x 오른쪽, y 아래) */
    const r = [cam.r[0], cam.r[2]], f = [cam.f[0], cam.f[2]]; const fl = Math.hypot(...f) || 1; f[0] /= fl; f[1] /= fl;
    return [r[0] * sv[0] - f[0] * sv[1], r[1] * sv[0] - f[1] * sv[1]];
  }
  P.update = (dt) => {
    for (const u of P.actors) {
      const a = u.avatar;
      if (u.busy > 0) { u.busy -= dt; if (u.busy <= 0 || a.ended) { u.busy = 0; a.setAction('idle'); } }
      else if (u.path) {
        let rem = u.speed * dt;
        while (rem > 0 && u.path) {
          const t = u.path[u.pi]; const dx = t[0] - u.pos[0], dz = t[1] - u.pos[2]; const d = Math.hypot(dx, dz);
          if (d < 1e-3) { if (++u.pi >= u.path.length) u.path = null; continue; }
          const k = Math.min(1, rem / d); u.pos[0] += dx * k; u.pos[2] += dz * k; face(u, dx, dz);
          if (k < 1) break;   /* 남은 거리를 다 씀(빼기를 되풀이하면 부동소수 찌꺼기로 끝없이 돌 수 있음) */
          rem -= d; if (++u.pi >= u.path.length) u.path = null;
        }
        u.pos[1] = hAt(u.pos[0], u.pos[2], u.pos[1]);
        a.setAction(u.path ? 'walk' : 'idle');
      } else if (!u.player) {
        u.wait -= dt; if (u.wait <= 0) { u.wait = 1.5 + rnd() * 4; const p = spawnPoint(u.pos, 9); goTo(u, p[0], p[2]); }
        a.setAction('idle');
      } else a.setAction('idle');
      a.update(dt);
    }
    if (FX) { FX.update(dt); for (let k = P.fx.length - 1; k >= 0; k--) if (!P.fx[k].inst.alive) P.fx.splice(k, 1); }
    if (P.follow && P.player) { const t = cam.pos ? null : cam.target; if (t) { const k = 1 - Math.exp(-dt * 6); t[0] += (P.player.pos[0] - t[0]) * k; t[1] += (P.player.pos[1] - t[1]) * k; t[2] += (P.player.pos[2] - t[2]) * k; } }
    P.items.length = 0; for (const u of P.actors) P.items.push(u); for (const f of P.fx) P.items.push(f);
  };
  P.extra = (gl, ctx) => AR.draw(ctx, P.items, map);
  return P;
}
