// engine/2d/map — 맵 v1 형식 (만들기 · 검사 · 판 올리기 · 저장 문자열)
// 하나의 형식으로 세 종류 게임을 담는다: 위에서 비스듬히(마을형 · 35.2°) · 정면 위(길 디펜스형) · 옆(지형형).
// 좌표: 월드 단위(1 = 유니티 1m). x 오른쪽 · y 위 · z 앞(화면 안쪽). 2D 바닥 격자는 x·z 평면, 옆 보기 격자는 x·y 평면.
// 원작 씬(도깨비 .unity)을 변환한 맵도 같은 형식이다(_scripts/dkb_map/map_build.py) — 그때는 objects 가 원작 메시 · 행렬을 그대로 든다.

export const MAP_FORMAT = 'map';
export const MAP_VERSION = 1;

// 시점 3종 — 카메라 기본값(편집기 · 게임이 덮어쓸 수 있음)
export const VIEW_PRESETS = {
  oblique: { mode: 'oblique', pitch: 35.2, yaw: 0, fov: 0 },   // 위에서 비스듬히(원작 전투 카메라 35.2° · 직교)
  top: { mode: 'top', pitch: 90, yaw: 0, fov: 0 },             // 정면 위(디펜스 길)
  side: { mode: 'side', pitch: 0, yaw: 0, fov: 0 },            // 옆(레밍스류) — 격자는 x·y 평면
  perspective: { mode: 'perspective', pitch: 8.79, yaw: 0, fov: 17 }, // 원작 씬 카메라처럼 원근
};

// 빈 맵 — 격자 cols × rows, 칸 cell(월드 단위)
export function createMap({ name = 'untitled', view = 'oblique', cols = 32, rows = 24, cell = 1, ppu = 32 } = {}) {
  const v = { ...(VIEW_PRESETS[view] || VIEW_PRESETS.oblique), ppu };
  const plane = v.mode === 'side' ? 'xy' : 'xz';
  return {
    format: MAP_FORMAT, v: MAP_VERSION, name,
    view: v,
    grid: { cols, rows, cell, x0: 0, z0: 0, plane },
    bounds: plane === 'xy' ? { min: [0, 0, -1], max: [cols * cell, rows * cell, 1] } : { min: [0, 0, 0], max: [cols * cell, 4, rows * cell] },
    camera: { start: null, bounds: null, presets: [] },
    env: { ambient: { sky: [0.95, 0.95, 0.95], equator: [0.75, 0.75, 0.75], ground: [0.4, 0.4, 0.4] }, lights: [{ kind: 'sun', dir: [0.35, -0.8, 0.45], color: [1, 0.98, 0.94], intensity: 1.2 }], fog: { on: false }, clear: [0.12, 0.13, 0.15] },
    palette: { mats: {}, meshes: {}, sprites: {}, tiles: [], images: {}, packs: [] },
    layers: [],
    objects: [],
    collision: { plane, x0: 0, z0: 0, cell, w: cols, h: rows, rle: [1, cols * rows], value: '1=걷기' },
    regions: [],
    events: [],
    skin: {},
  };
}

// 타일 층(바닥 칠하기) — data[i] = palette.tiles 번호, -1 = 빈 칸
export function createTileLayer(map, { id, name, y = 0, kind = 'ground' } = {}) {
  const g = map.grid;
  return { id: id || 'L' + (map.layers.length + 1), type: 'tile', name: name || '바닥', kind, y, visible: true, data: new Array(g.cols * g.rows).fill(-1) };
}

// 격자 RLE ([값, 개수, 값, 개수 …]) ↔ 배열
export function rleDecode(rle, n) {
  const out = new Uint8Array(n); let p = 0;
  for (let i = 0; i < rle.length; i += 2) { const v = rle[i], c = rle[i + 1]; out.fill(v, p, Math.min(n, p + c)); p += c; }
  return out;
}
export function rleEncode(arr) {
  const out = []; let i = 0;
  while (i < arr.length) { let j = i; while (j < arr.length && arr[j] === arr[i] && j - i < 65535) j++; out.push(arr[i], j - i); i = j; }
  return out;
}
// 타일 층 data(-1 포함 정수) 압축 저장: [값, 개수 …]
export function packInts(a) { const out = []; let i = 0; while (i < a.length) { let j = i; while (j < a.length && a[j] === a[i]) j++; out.push(a[i], j - i); i = j; } return out; }
export function unpackInts(p, n) { const out = new Array(n).fill(-1); let k = 0; for (let i = 0; i < p.length; i += 2) for (let c = 0; c < p[i + 1] && k < n; c++) out[k++] = p[i]; return out; }

// 판 올리기 — v 가 엔진보다 크면 오류
export function upgradeMap(m) {
  if (!m || m.format !== MAP_FORMAT) throw new Error('맵 형식이 아님');
  if ((m.v | 0) > MAP_VERSION) throw new Error('엔진보다 새 맵 판: v' + m.v);
  m.v = MAP_VERSION;
  m.palette = Object.assign({ mats: {}, meshes: {}, sprites: {}, tiles: [], images: {}, packs: [] }, m.palette || {});
  for (const k of ['layers', 'objects', 'regions', 'events']) if (!Array.isArray(m[k])) m[k] = [];
  m.skin = m.skin || {}; m.camera = m.camera || { start: null, bounds: null, presets: [] };
  for (const l of m.layers) if (l.type === 'tile' && l.packed) { l.data = unpackInts(l.packed, m.grid.cols * m.grid.rows); delete l.packed; }
  return m;
}

// 검사 — 문제 목록(빈 배열 = 통과)
export function validateMap(m) {
  const err = [];
  if (m.format !== MAP_FORMAT) err.push('format');
  if (m.v !== MAP_VERSION) err.push('v');
  if (!m.view || !m.view.mode) err.push('view');
  const ids = new Set();
  for (const o of m.objects) { if (ids.has(o.id)) err.push('물체 id 겹침 ' + o.id); ids.add(o.id);
    if (o.kind === 'mesh' && !m.palette.meshes[o.mesh] && !(o.pack)) err.push('메시 없음 ' + o.id);
    if (o.kind === 'sprite' && !m.palette.sprites[o.sprite] && !(o.pack)) err.push('스프라이트 없음 ' + o.id); }
  if (m.grid) for (const l of m.layers) if (l.type === 'tile' && l.data && l.data.length !== m.grid.cols * m.grid.rows) err.push('층 크기 ' + l.id);
  /* 점광원(map.lights · 2026-12-07): { id, name?, pos, color(감마), intensity, range, flicker?:{amount, speed}, glow?: 반경 | { size: r | [w,h], rect, intensity, pos }, rim?, off? } — 없으면 칸 자체가 없음(예전 맵 저장 문자열 그대로) */
  if (m.lights !== undefined) { if (!Array.isArray(m.lights)) err.push('lights'); else for (const l of m.lights) { if (!l.pos || l.pos.length !== 3) err.push('광원 위치 ' + l.id); if (ids.has(l.id)) err.push('광원 id 겹침 ' + l.id); ids.add(l.id); } }
  if (m.collision && m.collision.rle) { let n = 0; for (let i = 1; i < m.collision.rle.length; i += 2) n += m.collision.rle[i]; if (n !== m.collision.w * m.collision.h) err.push('충돌 격자 크기'); }
  return err;
}

// 저장 문자열 — 키 순서 고정 · 타일 층은 압축(packed) · 런타임 전용 칸(_ 로 시작) 제외
const ORDER = ['format', 'v', 'name', 'source', 'units', 'view', 'grid', 'bounds', 'camera', 'env', 'palette', 'skin', 'layers', 'objects', 'collision', 'regions', 'events', 'lights', 'stats'];
export function serializeMap(m, { pretty = false } = {}) {
  const out = {};
  for (const k of ORDER) if (m[k] !== undefined) out[k] = m[k];
  for (const k of Object.keys(m)) if (!(k in out) && !k.startsWith('_')) out[k] = m[k];
  out.layers = (m.layers || []).map((l) => { const c = {}; for (const k of Object.keys(l)) if (!k.startsWith('_')) c[k] = l[k];
    if (l.type === 'tile' && l.data) { c.packed = packInts(l.data); delete c.data; } return c; });
  out.objects = (m.objects || []).map((o) => { const c = {}; for (const k of Object.keys(o)) if (!k.startsWith('_')) c[k] = o[k]; return c; });
  return JSON.stringify(out, (k, v) => (k.startsWith('_') ? undefined : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e5) / 1e5 : v), pretty ? 1 : 0);   /* _ 로 시작하는 칸 = 런타임(GPU · 바이너리) */
}
export function parseMap(text) { return upgradeMap(typeof text === 'string' ? JSON.parse(text) : text); }

// 물체 행렬(열 우선 16) — o.m 이 있으면 그대로, 없으면 pos · rot(도, y 축 먼저 x 다음 z — 유니티 오일러 ZXY) · scale
export function objectMatrix(o, out = new Float32Array(16)) {
  if (o.m) { for (let i = 0; i < 16; i++) out[i] = o.m[i]; return out; }
  const p = o.pos || [0, 0, 0], r = o.rot || [0, 0, 0], s = o.scale || [1, 1, 1];
  const d = Math.PI / 180, cx = Math.cos(r[0] * d), sx = Math.sin(r[0] * d), cy = Math.cos(r[1] * d), sy = Math.sin(r[1] * d), cz = Math.cos(r[2] * d), sz = Math.sin(r[2] * d);
  // R = Ry · Rx · Rz (유니티)
  const m00 = cy * cz + sy * sx * sz, m01 = -cy * sz + sy * sx * cz, m02 = sy * cx;
  const m10 = cx * sz, m11 = cx * cz, m12 = -sx;
  const m20 = -sy * cz + cy * sx * sz, m21 = sy * sz + cy * sx * cz, m22 = cy * cx;
  out[0] = m00 * s[0]; out[1] = m10 * s[0]; out[2] = m20 * s[0]; out[3] = 0;
  out[4] = m01 * s[1]; out[5] = m11 * s[1]; out[6] = m21 * s[1]; out[7] = 0;
  out[8] = m02 * s[2]; out[9] = m12 * s[2]; out[10] = m22 * s[2]; out[11] = 0;
  out[12] = p[0]; out[13] = p[1]; out[14] = p[2]; out[15] = 1;
  return out;
}
export function objectPos(o) { return o.m ? [o.m[12], o.m[13], o.m[14]] : (o.pos || [0, 0, 0]).slice(); }
export function setObjectPos(o, p) { if (o.m) { o.m[12] = p[0]; o.m[13] = p[1]; o.m[14] = p[2]; } else o.pos = p.slice(); }
