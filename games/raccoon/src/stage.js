/* 밤 무대(GL) — 방 데이터(rooms.js)를 gamekit 엔진 맵으로 바꿔 진짜 빛 · 그림자로 바닥을 그림 (2026-12-08 · gamekit engine 0.4)
   규칙 · 판정은 그대로(sim.js · geom.js) — 이 파일은 그림만. 같은 방 사각형을 높이만 붙여 상자로 세우고, 위에서 똑바로 내려다봄(top · 직교)
   좌표: 게임 u(960 × 1600, y 아래로) → 맵 m(x = u/100 · z = (1600 − y)/100 · 높이 y 위로). 화면 위 = 맵 +z = 게임 −y 라 위치가 그대로 겹침
   빛: 창문 달빛(스포트 · 그림자) · 냉장고 문틈 빛 · TV 깜빡임(그림자) · 집주인 손전등(시선 방향 스포트 · 그림자 · 움직임) · 로봇 불빛 · 센서등(켜지면 · 그림자)
   엄폐 칸은 '그림자만 드리우는' 얇은 판으로 세워 그 칸이 실제로 어두워짐 → 너구리가 그 안에서 어둡게 보임(lum)
   WebGL2 가 없거나 ?gl=0 이면 만들지 않음(play.js 가 예전 2D 바닥으로 그림) */
import { createMapRenderer } from '../lib/gkengine/engine/2d/map/map_gl.js?v=28aad55267';
import { createCamera, applyView } from '../lib/gkengine/engine/2d/map/map_camera.js?v=28aad55267';
import { boxMap } from '../lib/gkengine/engine/2d/map/map_prims.js?v=28aad55267';
import { lightAt } from '../lib/gkengine/engine/2d/sense/sense.js?v=28aad55267';
import { ROOM, OWNER } from './constants.js?v=28aad55267';
import { bakeRoom } from './art.js?v=28aad55267';
import { createLitRenderer } from '../lib/gkasset/lit_gl.js?v=28aad55267';
import { ART, roomProps, sortItems, toLitItems } from './art_assets.js?v=28aad55267';

const U = 100, WM = ROOM.W / U, DM = ROOM.H / U;
export const toMap = (x, y) => [x / U, (ROOM.H - y) / U];
/* 가구 높이(m) — 그림 종류 k 마다. 없는 종류는 0.8 */
const HEIGHT = {
  tv: 0.55, tv_v: 0.55, cabinet: 1.0, cabinet_v: 1.0, shelf: 1.8, shelf_v: 1.8, shelf_h: 1.8, shelf_low: 0.9, books: 1.6, sofa: 0.8, sofa_v: 0.8,
  lowtable: 0.45, dining: 0.75, table: 0.75, desk: 0.75, plant: 1.3, armchair: 0.9, readchair: 0.9, chair: 0.85, fridge: 1.8,
  counter: 0.9, counter_v: 0.9, island: 0.9, globe: 1.0, bin: 0.5, coat: 1.6, curtain: 2.2, basket: 0.45, mat: 0.02,
};
/* 엄폐 칸: 그림자만 드리우는 판 [아래, 위] — 칸 위를 덮어 그 바닥이 어두워짐(판 아래 너구리 높이 0.35 를 품지 않게 0.5 이상) */
const COVER = { curtain: [0.9, 2.2], plant: [0.55, 1.2], coat: [0.6, 1.6], basket: [0.5, 0.56], books: [0.5, 0.6], chair: [0.5, 0.85], table: [0.7, 0.78],
  sofa: [0.5, 0.8], cabinet: [0.8, 0.9], desk: [0.7, 0.78], armchair: [0.5, 0.9] };
const WALL_T = 18 / U, WALL_H = 2.4;

export function createStage(opt = {}) {
  const st = { ok: false, R: null, map: null, canvas: null, roomId: null, px: 0, lights: null, err: '' };
  try {
    if (typeof document === 'undefined' || opt.off) return st;
    const cv = document.createElement('canvas');
    const R = createMapRenderer(cv, { quality: opt.quality || 'auto' });
    st.R = R; st.canvas = cv; st.ok = true;
    /* v0.2 그림 리소스: 같은 GL 에 노멀맵 스프라이트(맵 빛을 그대로 받음) — 깊이 기준은 벽(2.4m)보다 앞(2.6) → 가구 · 캐릭터가 벽 띠에 잘리지 않음 */
    try { st.LR = createLitRenderer(cv.getContext('webgl2'), { bias: 2.6, shadowAlpha: 0.42 }); } catch (e) { st.LR = null; st.err = 'lit ' + String(e && e.message || e); }
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); st.ok = false; st.err = 'context lost'; });   /* 폰에서 GL 을 잃으면 예전 2D 바닥으로 이어 그림 */
  } catch (e) { st.err = String(e && e.message || e); st.ok = false; return st; }
  const R = st.R;
  const cam = applyView(createCamera({ dist: 40, near: -50, far: 100 }), { mode: 'top', pitch: 90, yaw: 0, fov: 0 });
  const lumCache = { t: -1, v: new Map() };

  /* 방 → 맵(방이 바뀔 때 · 바닥 그림 해상도가 바뀔 때만) */
  function build(room, px) {
    const R0 = (r) => [r.x / U, (ROOM.H - r.y - r.h) / U, (r.x + r.w) / U, (ROOM.H - r.y) / U];
    const boxes = [];
    const spr = !!(ART.ready && st.LR);   /* 그림 리소스가 있으면 가구 상자는 '그림자만'(색은 서 있는 스프라이트가) */
    for (const r of room.occ) { const [x0, z0, x1, z1] = R0(r); boxes.push({ min: [x0, 0, z0], max: [x1, HEIGHT[r.k] ?? 0.8, z1], mat: 'room', shadow: spr ? 'only' : undefined }); }
    /* 벽(위 · 왼 · 오른 · 아래는 창문 자리 비움) */
    const w = room.window;
    boxes.push({ min: [0, 0, DM - WALL_T], max: [WM, WALL_H, DM], mat: 'room' }, { min: [0, 0, 0], max: [WALL_T, WALL_H, DM], mat: 'room' }, { min: [WM - WALL_T, 0, 0], max: [WM, WALL_H, DM], mat: 'room' });
    if (w.x > 0) boxes.push({ min: [0, 0, 0], max: [w.x / U, WALL_H, WALL_T], mat: 'room' });
    if (w.x + w.w < ROOM.W) boxes.push({ min: [(w.x + w.w) / U, 0, 0], max: [WM, WALL_H, WALL_T], mat: 'room' });
    for (const h of room.hide) { const c = COVER[h.k] || [0.6, 0.7]; const [x0, z0, x1, z1] = R0(h); boxes.push({ min: [x0 + 0.04, c[0], z0 + 0.04], max: [x1 - 0.04, c[1], z1 - 0.04], mat: 'room', shadow: 'only' }); }
    /* 빛 */
    const L = [];
    const wx = (w.x + w.w / 2) / U;
    L.push({ id: 'moon', pos: [wx, 1.9, -0.6], color: [0.55, 0.68, 1], intensity: 38, range: 12, shadow: true, shadowStrength: 0.9, spot: { dir: [0, -0.32, 1], angle: 64, soft: 0.45 } });
    for (const r of room.occ) {
      const [x0, z0, x1, z1] = R0(r), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      /* 방 가운데 쪽 면 바로 앞 — 빛이 자기 상자 안에 갇히지 않게 */
      const toC = [WM / 2 - cx, DM / 2 - cz], horiz = Math.abs(toC[0]) / (x1 - x0) > Math.abs(toC[1]) / (z1 - z0);
      const front = horiz ? [toC[0] > 0 ? x1 + 0.12 : x0 - 0.12, cz] : [cx, toC[1] > 0 ? z1 + 0.12 : z0 - 0.12];
      if (r.k === 'fridge') L.push({ id: 'fridge', pos: [front[0], 0.9, front[1]], color: [0.82, 0.93, 1], intensity: 4, range: 2.6 });
      if (r.k === 'tv' || r.k === 'tv_v') L.push({ id: 'tv', pos: [front[0], 0.6, front[1]], color: [0.5, 0.7, 1], intensity: 9, range: 6, shadow: true, flicker: { amount: 0.22, speed: 5 } });
    }
    for (let i = 0; i < room.owners.length; i++) L.push({ id: 'torch' + i, owner: i, pos: [0, 1.05, 0], color: [1, 0.9, 0.72], intensity: 15, range: OWNER.range / U + 0.6, shadow: true, dynamic: true, shadowStrength: 0.92, spot: { dir: [1, -0.3, 0], angle: OWNER.fovDeg + 6, soft: 0.25 } });
    for (let i = 0; i < room.robots.length; i++) L.push({ id: 'robot' + i, robot: i, pos: [0, 0.35, 0], color: [0.55, 0.9, 1], intensity: 2.2, range: 1.6, dynamic: true });
    for (let i = 0; i < room.sensors.length; i++) { const z = room.sensors[i]; const [lx, lz] = toMap(z.lamp.x, z.lamp.y);
      L.push({ id: 'sensor' + i, sensor: i, pos: [lx, 2.1, lz], color: [1, 0.86, 0.62], intensity: 0, range: Math.max(z.w, z.h) / U * 0.95 + 0.6, off: true }); }
    st.map = boxMap({ name: 'raccoon_' + room.id, size: [WM, DM], view: 'top', boxes, height: 3,
      mats: { room: { kind: 'lit', tex: 'canvas:raccoon_room' } }, floor: { mat: 'room' },
      env: { ambient: { sky: [0.36, 0.4, 0.56], equator: [0.3, 0.33, 0.46], ground: [0.2, 0.22, 0.3] }, lights: [{ kind: 'sun', dir: [0.3, -0.9, 0.2], color: [0.6, 0.7, 1], intensity: 0.08 }], clear: [0.03, 0.035, 0.05], shadowStrength: 0,
        post: { tonemap: 'neutral', exposure: 1.0, bloom: { threshold: 1.1, intensity: 0.35, scatter: 0.55 } } },
      lights: L });
    st.lights = L; st.roomId = room.id; st.px = px; st.art = spr ? ART.ver : 0;
    st.props = spr ? roomProps(room) : [];
    R.setTexture('canvas:raccoon_room', bakeRoom(room, px, { lit: true, sprites: spr }));
  }

  /* 한 프레임: 판(sim)의 지금 상태로 빛을 옮기고 그림 → st.canvas(방 크기 × dpr) */
  st.frame = ({ room, sim, s, dpr, t, items = [], ghosts = [] }) => {
    const px = Math.min(2, s * dpr);
    st.lastDpr = dpr;
    if (st.roomId !== room.id || Math.abs(st.px - px) > 0.01 || st.art !== (ART.ready && st.LR ? ART.ver : 0)) build(room, px);
    for (const l of st.lights) {
      if (l.owner != null) { const e = sim.owners[l.owner]; if (!e) { l.off = true; continue; } const [x, z] = toMap(e.x, e.y), a = e.ang, dx = Math.cos(a), dz = -Math.sin(a);
        l.off = false; l.pos[0] = x + dx * 0.34; l.pos[2] = z + dz * 0.34; const n = Math.hypot(dx, 0.3, dz); l.spot.dir = [dx / n, -0.3 / n, dz / n];
        l.intensity = e.state === 'look' || e.gauge > 0.35 ? 22 : 15; }
      else if (l.robot != null) { const e = sim.robots[l.robot]; if (!e) { l.off = true; continue; } const [x, z] = toMap(e.x, e.y); l.pos[0] = x; l.pos[2] = z; l.color = e.state === 'chase' ? [1, 0.35, 0.3] : [0.55, 0.9, 1]; l.intensity = e.state === 'chase' ? 3.2 : 2.2; }
      else if (l.sensor != null) { const z = sim.sensors[l.sensor]; const on = z && (z.state === 'on' || z.state === 'warn'); l.off = !on;
        l.intensity = !on ? 0 : z.state === 'on' ? 16 * Math.min(1, (3.5 - z.t) * 4 + 0.3) : (Math.sin(t * 40) > 0 ? 6 : 1); }
    }
    const casters = [];
    const put = (x, y, w, h) => { const [mx, mz] = toMap(x, y); casters.push({ pos: [mx, 0, mz], size: [w, h, w] }); };
    for (const e of sim.owners) put(e.x, e.y, 0.5, e.o.pose === 'sit' ? 0.95 : 1.6);
    for (const e of sim.cats) put(e.x, e.y, 0.32, 0.3);
    for (const e of sim.robots) put(e.x, e.y, 0.4, 0.16);
    if (sim.P && !sim.P.hidden) put(sim.P.x, sim.P.y, 0.36, 0.34);
    st.casters = casters;
    cam.w = ROOM.W * s; cam.h = ROOM.H * s; cam.ppu = s * U; cam.target = [WM / 2, 0, DM / 2]; cam.update();
    st.items = st.LR && st.art ? toLitItems(sortItems([...st.props, ...items]), ROOM.H) : null;
    st.ghosts = st.items && ghosts.length ? toLitItems(ghosts, ROOM.H).map((g) => { g.pos[1] += 0.5; return g; }) : null;
    st.stats = R.render(st.map, cam, { casters, time: t, dpr, extra: st.items ? extra : undefined });
    lumCache.t = -1;
    return st.canvas;
  };
  /* 스프라이트 빛: 스포트(손전등 · 달빛)는 스프라이트 셰이더가 원뿔을 모르므로 원뿔 가운데쯤의 점광원으로 바꿔 줌 */
  const pl = [];
  function spriteLights(list) {
    pl.length = 0;
    for (const l of list) {
      if (l.off) continue;
      const sp = l.spot;
      if (sp && sp.dir) { const d = l.id === 'moon' ? 2.4 : 1.5, r = l.id === 'moon' ? 7 : (l.range || 5) * 0.55;
        pl.push({ pos: [l.pos[0] + sp.dir[0] * d, 1.0, l.pos[2] + sp.dir[2] * d], color: l.color, intensity: (l.intensity ?? 1) * (l.id === 'moon' ? 0.32 : 0.5), range: r, _f: l._f }); }
      else pl.push(l);
    }
    return pl;
  }
  function extra(gl, ctx) {
    const c2 = { ...ctx, lights: spriteLights(ctx.lights || []) };
    st.LR.drawMap(c2, st.items, st.map);
    if (st.ghosts) { st.LR.shadow = false; st.LR.drawMap(c2, st.ghosts, st.map); st.LR.shadow = true; }
    st.spriteStats = { ...st.LR.stats };
  }
  /* 게임 좌표 (x, y) 의 밝기(빛 몫 합 · 바탕 빛 뺌) — 너구리 · 집주인 그림을 어둡게 할 때(그림만 · 판정 아님) */
  st.lumAt = (x, y, h = 0.35) => { if (!st.map) return 1; const [mx, mz] = toMap(x, y); return lightAt(R, st.map, [mx, h, mz]).lum; };
  /* 성능 도구용(gamekit/tools/engine_perf.mjs): 마지막 프레임을 그대로 다시 그림 */
  st.redraw = () => { if (st.map) R.render(st.map, cam, { casters: st.casters || [], time: (R.time || 0) + 1 / 60, dpr: st.lastDpr || 1, extra: st.items ? extra : undefined }); };
  return st;
}

/* 그림자 속 몸빛: 시트를 같은 모양의 어두운 남색으로 한 장 더 구움 → 원래 그림 위에 투명도로 덮음 */
export function darkSheet(sheet, color = 'rgba(8,12,26,1)') {
  const c = document.createElement('canvas'); c.width = sheet.cv.width; c.height = sheet.cv.height; const g = c.getContext('2d');
  g.drawImage(sheet.cv, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return { ...sheet, cv: c };
}
