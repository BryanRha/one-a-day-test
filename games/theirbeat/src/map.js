// 지도 — 판정의 원본. 지금 켜진 지도(levels/<id>.js 데이터)를 아래 이름들로 내보낸다(ES 모듈 live binding).
// setLevel(def) 로 바꾸면 값이 다시 계산되고, onLevel(fn) 으로 등록한 모듈(시야 · sim · 검증 · 봇 · 그리기)이 파생 표를 다시 만든다.
// 처음에는 b1 이 켜져 있다(예전 호출 그대로).
import b1 from '../levels/b1.js?v=777828d376';

export const T = 32;

/* 성질 */
/* 칸 종류 더함(파리 회색 상자): G 유리(걷기 막음 · 시야 통과) · V 서 있는 큰 차 상자(관광버스 — 걷기 · 차 · 시야 막음)
   t 테라스 길 · k 아래 강가 산책로 · b 나무 다리 · x 계단(모두 걷기만) — 이 글자가 없는 지도(b1)는 예전 그대로 */
export const SOLID_WALK = new Set(['#', 'w', '~', '|', 'G', 'V']);
export const SOLID_CAR = new Set(['#', 'w', '~', '|', 'a', 'f', 'd', 's', 'G', 'V', 't', 'k', 'b', 'x']);
export const BLOCK_VIEW = new Set(['#', 'w', 'V']);
export const POLICE_ROAD = new Set(['=']);
export const HIDE_TILE = new Set(['a', 'g']);
export const CAR_W = 38, CAR_L = 74;
/* 검증 봇 · 길찾기용 16px 칸 */
export const C = 16;

/* 지금 지도(setLevel 이 채움)
   LEVEL 지도 데이터 · GRID 칸 글자 줄 · COLS/ROWS 칸 수 · W/H px · GC/GR 16px 칸 수
   FURNITURE 가구 · LOOT 털 곳 · SHADE 그늘 · LAMPS 가로등(px) · LAMP_R · ESCAPES 탈출선 · START 출발점
   KEY_CARS 열쇠 차 · PARKED 서 있는 차 · NODES 교차로(LANES × ROADS) · NODE_LINKS · SPAWNS 지원 순찰차
   EXTRA_BAR 수배 3단계 바리케이드 · STAND_B 검증 ㉡ 시작 자리 · BOT 순찰 생성 자리 · BP 도면 · ART 그림 · VIEWS 화면 카메라 */
export let LEVEL = null, GRID, COLS, ROWS, W, H, GC, GR;
export let FURNITURE, LOOT, SHADE, LAMPS, LAMP_R, ESCAPES, START, KEY_CARS, PARKED;
export let LANES, ROADS, NODES, NODE_LINKS, SPAWNS, EXTRA_BAR, STAND_B, BOT, BP, ART, VIEWS;
/* 파리부터 쓰는 일반 필드(없으면 빈 값 → b1 은 예전 그대로)
   STARTS 출발점 목록(첫째 = START) · SCHED 장소 시간표 · ZONE 16px 칸 구역(0 공개 · 1 늘 닫힘 · 2 SCHED.close 에 닫힘)
   FLOOR 16px 칸 바닥 재질 번호 · FLOOR_MUL 큰 홀 배율(×10) · MATS 재질 [이름, 걷기, 뛰기] · DAY_SHADE [1단계, 2단계] 낮 그림자 px 사각형
   CROWDS 인파 무리 · LIGHT_GROUPS 불 켜지는 순서 안(A/B/C) · NEED 의뢰 필수 털 곳 id(없으면 []) · PAR 별 시간
   LIMITS_LV 경비 판 한도 · GUARD_DOORS 경비 문 · CAM_SPOTS 카메라 후보 · BAR_SPOTS 바리케이드 후보 · BAG 가방 규칙
   ANCHORS 밧줄 걸 자리 쌍 [{ id, a: [x, y], b: [x, y] }] · ROOM 지표용 표적 방(칸 사각형 · 들어가는 문 칸) · PLAN 방어 플랜 후보 칸(보물 · 출동 문 · 봉쇄 · 탐조등 · 경보) */
export let STARTS, SCHED, ZONE, FLOOR, FLOOR_MUL, MATS, DAY_SHADE, CROWDS, LIGHT_GROUPS, NEED, PAR, LIMITS_LV, GUARD_DOORS, CAM_SPOTS, BAR_SPOTS, BAG, ANCHORS, ROOM, PLAN;

const hooks = [];
/* 지도가 바뀌면 부름(등록할 때 지도가 이미 켜져 있으면 바로 한 번 부름 — import 때 파생 표 만들기) */
export function onLevel(fn) { hooks.push(fn); if (LEVEL) fn(LEVEL); }
export function setLevel(def) {
  const grid = typeof def.grid === 'function' ? def.grid() : def.grid;
  if (!Array.isArray(grid) || grid.length !== def.rows || grid.some(r => typeof r !== 'string' || r.length !== def.cols)) throw new Error('level ' + def.id + ': grid 크기가 cols × rows 와 다름');
  /* 털 곳: id = 순서 · 여섯까지(검증 ㉠ 길찾기가 필수 털 곳 묶음을 비트로 담음 · 2^6 = 64 묶음) */
  if (!Array.isArray(def.loot) || !def.loot.length || def.loot.length > 6 || def.loot.some((l, i) => l.id !== i)) throw new Error('level ' + def.id + ': loot 는 1~6개 · id 는 0부터 차례로');
  if (!Array.isArray(def.escapes) || !def.escapes.length || !def.start) throw new Error('level ' + def.id + ': escapes · start 필요');
  LEVEL = def; GRID = grid; COLS = def.cols; ROWS = def.rows; W = COLS * T; H = ROWS * T; GC = W / C; GR = H / C;
  FURNITURE = def.furniture || []; LOOT = def.loot; SHADE = def.shade || []; LAMP_R = def.lampR || 58;
  /* 빛: 예전 가로등([열, 행] · 반지름 LAMP_R · 늘 켜짐) + 새 빛({x, y, r, g 켜지는 무리}) */
  LAMPS = (def.lamps || []).map(([c, r]) => ({ x: c * T + T / 2, y: r * T + T / 2, r: LAMP_R }));
  for (const l of def.lights || []) LAMPS.push({ x: l.x, y: l.y, r: l.r, g: l.g });
  ESCAPES = def.escapes; START = def.start; KEY_CARS = def.keyCars || []; PARKED = def.parked || [];
  LANES = def.lanes || []; ROADS = def.roads || [];
  NODES = []; if (def.nodes) for (const [x, y] of def.nodes) NODES.push({ x, y }); else for (const y of ROADS) for (const x of LANES) NODES.push({ x, y });
  NODE_LINKS = def.nodeLinks || []; SPAWNS = def.spawns || [];
  EXTRA_BAR = def.extraBar || null; STAND_B = def.standB || []; BOT = def.bot || null;
  BP = def.blueprint || { water: 0, lines: [], labels: [] }; ART = def.art || {};
  VIEWS = def.views || { attract: { x: W / 2, y: H / 2, z: 0.9 }, preview: { y0: 300, dy: Math.max(0, H - 968) } };
  STARTS = def.starts || [{ id: 'S1', ...def.start }]; SCHED = def.schedule || null; CROWDS = def.crowds || []; LIGHT_GROUPS = def.lightOrders || null;
  NEED = def.mission && def.mission.need || []; PAR = def.par || 0; LIMITS_LV = def.limits || null; GUARD_DOORS = def.guardDoors || []; CAM_SPOTS = def.camSpots || null; BAR_SPOTS = def.barSpots || null; BAG = def.bag || null;
  DAY_SHADE = def.dayShade || null; ANCHORS = def.anchors || []; ROOM = def.room || null; PLAN = def.plan || null;
  /* 16px 칸 겹: 구역 · 바닥 재질(칸 좌표 사각형 [c0, r0, c1, r1, 값] · 뒤에 적은 것이 이김) */
  const cellRects = (rects, put) => { for (const q of rects || []) for (let r = q[1] * 2; r <= q[3] * 2 + 1; r++) for (let c = q[0] * 2; c <= q[2] * 2 + 1; c++) if (c >= 0 && r >= 0 && c < GC && r < GR) put(r * GC + c, q); };
  ZONE = def.zones ? new Uint8Array(GC * GR) : null; cellRects(def.zones, (i, q) => { ZONE[i] = q[4]; });
  MATS = def.floors ? Object.entries(def.floors.mats).map(([k, v]) => [k, v[0], v[1]]) : null;
  FLOOR = MATS ? new Uint8Array(GC * GR).fill(MATS.findIndex(m => m[0] === def.floors.base)) : null; FLOOR_MUL = MATS ? new Uint8Array(GC * GR).fill(10) : null;
  if (MATS) cellRects(def.floors.rects, (i, q) => { FLOOR[i] = MATS.findIndex(m => m[0] === q[4]); FLOOR_MUL[i] = Math.round((q[5] || 1) * 10); });
  for (const fn of hooks) fn(def);
  return def;
}

export const tileAt = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS) ? '#' : GRID[r][c];
export const tileAtPx = (x, y) => tileAt(Math.floor(x / T), Math.floor(y / T));
const cellIdx = (x, y) => { const c = Math.floor(x / C), r = Math.floor(y / C); return c < 0 || r < 0 || c >= GC || r >= GR ? -1 : r * GC + c; };
/* 구역: 그 자리가 시각 t 에 닫혀 있나(1 늘 · 2 는 SCHED.close 뒤) — 구역 겹이 없는 지도는 늘 false */
export const zoneAt = (x, y) => { if (!ZONE) return 0; const i = cellIdx(x, y); return i < 0 ? 0 : ZONE[i]; };
export const closedAt = (x, y, t) => { const z = zoneAt(x, y); return z === 1 || (z === 2 && !!SCHED && t >= SCHED.close); };
/* 바닥 소리 반경(px): 걷기 · 뛰기 — 재질 겹이 없는 지도는 0 */
export const floorNoise = (x, y, run) => { if (!MATS) return 0; const i = cellIdx(x, y); if (i < 0) return 0; const m = MATS[FLOOR[i]]; return (run ? m[2] : m[1]) * FLOOR_MUL[i] / 10; };
export const matAt = (x, y) => { if (!MATS) return null; const i = cellIdx(x, y); return i < 0 ? null : MATS[FLOOR[i]][0]; };
export const nodeNeighbors = i => NODE_LINKS.filter(l => l[0] === i || l[1] === i).map(l => l[0] === i ? l[1] : l[0]);
/* 탈출선이 붙은 지도 가장자리(표시 · 이름표 자리용) */
export const escSide = e => e.side ? e.side : e.y <= 0 ? 'top' : e.x + e.w >= W ? 'right' : e.y + e.h >= H ? 'bottom' : 'left';

export function buildWalkGrid() {
  const g = new Uint8Array(GC * GR);
  for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) {
    const x = c * C + C / 2, y = r * C + C / 2;
    let ok = !SOLID_WALK.has(tileAtPx(x, y));
    if (ok) for (const f of FURNITURE) if (x > f.x - 8 && x < f.x + f.w + 8 && y > f.y - 8 && y < f.y + f.h + 8) ok = false;
    if (ok) for (const p of PARKED) if (Math.hypot(x - p.x, y - p.y) < 34) ok = false;
    g[r * GC + c] = ok ? 1 : 0;
  }
  return g;
}

/* 빌드 검사(지금 지도): 걸어서 모든 털 곳 · 탈출선이 이어지는가, 탈출선이 둘 이상인가 */
export function checkMap() {
  const g = buildWalkGrid(), seen = new Uint8Array(GC * GR), q = [];
  const s = Math.floor(START.y / C) * GC + Math.floor(START.x / C);
  seen[s] = 1; q.push(s);
  while (q.length) { const i = q.pop(), c = i % GC, r = (i / GC) | 0; for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = c + dc, nr = r + dr; if (nc < 0 || nr < 0 || nc >= GC || nr >= GR) continue; const j = nr * GC + nc; if (g[j] && !seen[j]) { seen[j] = 1; q.push(j); } } }
  const reach = (x, y, rad) => { for (let r = 0; r < GR; r++) for (let c = 0; c < GC; c++) if (seen[r * GC + c] && Math.hypot(c * C + 8 - x, r * C + 8 - y) < rad) return true; return false; };
  const bad = [];
  LOOT.forEach(l => { if (!reach(l.x, l.y, l.r - 4)) bad.push('털 곳 ' + l.id); });
  ESCAPES.forEach(e => { if (!reach(e.x + e.w / 2, e.y + e.h / 2, Math.max(e.w, e.h) / 2)) bad.push('탈출선 ' + e.id); });
  if (ESCAPES.length < 2) bad.push('탈출선 둘 미만');
  return bad;
}

setLevel(b1);
