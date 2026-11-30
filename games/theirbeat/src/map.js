// 블록 지도 — 판정의 원본. 배경 그림(생성) · 도면 · 검증 봇이 모두 이 배치에서 나온다.
// 한 칸 32px · 40 × 54 칸 (1280 × 1728)
export const T = 32;
export const COLS = 40, ROWS = 54;
export const W = COLS * T, H = ROWS * T;

/* 칸 종류
   # 건물(벽 · 시야 막음)  w 실내 벽(시야 막음)  ~ 물  | 다리 난간  = 차도  . 보도
   a 골목(걸어서만 · 숨기)  g 차고(숨기 · 내 차 들어감)  f 실내 바닥  d 문  p 주차장  s 계단(탈출) */
function build() {
  const g = [];
  for (let r = 0; r < ROWS; r++) g.push(new Array(COLS).fill('#'));
  const fill = (c0, r0, c1, r1, ch) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) g[r][c] = ch; };
  fill(0, 0, 39, 4, '~'); fill(18, 0, 21, 4, '='); fill(17, 0, 17, 4, '|'); fill(22, 0, 22, 4, '|');
  fill(1, 5, 38, 5, '.');
  fill(1, 5, 1, 50, '.'); fill(38, 5, 38, 50, '.'); fill(1, 50, 38, 50, '.');
  /* 블록 넷: 둘레 보도 · 안은 건물 */
  for (const [c0, r0] of [[6, 10], [22, 10], [6, 30], [22, 30]]) { fill(c0, r0, c0 + 11, r0 + 15, '.'); fill(c0 + 1, r0 + 1, c0 + 10, r0 + 14, '#'); }
  /* 차도 */
  fill(2, 6, 37, 9, '='); fill(2, 26, 37, 29, '='); fill(2, 46, 39, 49, '=');
  fill(2, 6, 5, 49, '='); fill(18, 0, 21, 49, '='); fill(34, 6, 37, 49, '=');
  fill(0, 37, 0, 39, 's');
  /* 북서: 보석상(털 곳 A) */
  fill(8, 11, 8, 24, 'a'); fill(8, 22, 16, 22, 'a');
  fill(9, 14, 15, 21, 'w'); fill(10, 15, 14, 20, 'f'); g[17][9] = 'd'; g[21][12] = 'd';
  /* 북동: 골목 · 차고 */
  fill(23, 17, 32, 17, 'a'); fill(29, 21, 32, 24, 'g');
  /* 남서: 사무실 금고(털 곳 B) */
  fill(7, 32, 16, 32, 'a'); fill(8, 33, 8, 44, 'a');
  fill(10, 33, 16, 39, 'w'); fill(11, 34, 15, 38, 'f'); g[33][13] = 'd'; g[36][16] = 'd';
  /* 남동: 주차장 · 골목 · 차고 */
  fill(23, 31, 28, 36, 'p'); fill(30, 31, 30, 44, 'a'); fill(23, 41, 26, 44, 'g');
  return g.map(r => r.join(''));
}
export const GRID = build();
export const tileAt = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS) ? '#' : GRID[r][c];
export const tileAtPx = (x, y) => tileAt(Math.floor(x / T), Math.floor(y / T));

/* 성질 */
export const SOLID_WALK = new Set(['#', 'w', '~', '|']);
export const SOLID_CAR = new Set(['#', 'w', '~', '|', 'a', 'f', 'd', 's']);
export const BLOCK_VIEW = new Set(['#', 'w']);
export const POLICE_ROAD = new Set(['=']);
export const HIDE_TILE = new Set(['a', 'g']);

/* 가구(걸어서 못 지나감 · 시야는 안 막음) — px 사각형 */
export const FURNITURE = [
  { x: 348, y: 500, w: 30, h: 62, kind: 'case' },
  { x: 418, y: 584, w: 52, h: 26, kind: 'case' },
  { x: 404, y: 490, w: 66, h: 16, kind: 'counter' },
  { x: 468, y: 1094, w: 32, h: 32, kind: 'safe' },
  { x: 368, y: 1180, w: 62, h: 28, kind: 'desk' },
];
/* 털 곳(가구에 붙음) — 반경 안에서 길게 누름 */
export const LOOT = [
  { id: 0, x: 363, y: 531, r: 44, value: 1200, name: '진열장', hold: 1.2 },
  { id: 1, x: 444, y: 597, r: 44, value: 1500, name: '진열장', hold: 1.2 },
  { id: 2, x: 484, y: 1110, r: 44, value: 3000, name: '금고', hold: 1.8 },
];
/* 그늘(숨는 곳) — 그려진 모양 = 판정 */
export const SHADE = [
  { x: 256, y: 576, w: 32, h: 96 },
  { x: 800, y: 544, w: 96, h: 32 },
  { x: 256, y: 1280, w: 32, h: 128 },
  { x: 960, y: 1152, w: 32, h: 128 },
];
/* 가로등: 빛 원 = 드러나는 곳 */
export const LAMP_R = 58;
export const LAMPS = [[17, 10], [6, 25], [22, 10], [33, 25], [17, 30], [6, 45], [22, 45], [33, 30], [13, 5], [26, 5], [1, 20], [1, 43], [38, 20], [38, 36]]
  .map(([c, r]) => ({ x: c * T + T / 2, y: r * T + T / 2 }));
/* 탈출선 */
export const ESCAPES = [
  { id: 'bridge', name: '다리', x: 576, y: 0, w: 128, h: 64, car: true },
  { id: 'east', name: '동쪽 큰길', x: 1216, y: 1472, w: 64, h: 128, car: true },
  { id: 'stairs', name: '서쪽 계단', x: 0, y: 1184, w: 32, h: 96, car: false },
];
export const START = { x: 80, y: 176 };
/* 열쇠 꽂힌 차 · 서 있는 차(장식 · 부딪힘) */
export const KEY_CARS = [
  { x: 176, y: 690, a: -Math.PI / 2 },
  { x: 800, y: 1056, a: 0 },
];
export const PARKED = [
  { x: 300, y: 214, a: Math.PI, kind: 1 },
  { x: 470, y: 214, a: Math.PI, kind: 2 },
  { x: 1194, y: 600, a: Math.PI / 2, kind: 1 },
  { x: 860, y: 1580, a: 0, kind: 3 },
  { x: 864, y: 1120, a: 0, kind: 2 },
  { x: 86, y: 1300, a: -Math.PI / 2, kind: 3 },
];
export const CAR_W = 38, CAR_L = 74;

/* 교차로(순찰차 경로의 마디) */
export const NODES = [];
for (const y of [256, 896, 1536]) for (const x of [128, 640, 1152]) NODES.push({ x, y });
export const NODE_LINKS = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8]];
export const nodeNeighbors = i => NODE_LINKS.filter(l => l[0] === i || l[1] === i).map(l => l[0] === i ? l[1] : l[0]);
/* 지원 순찰차가 들어오는 곳 */
export const SPAWNS = [{ x: 624, y: 60, a: Math.PI / 2 }, { x: 1240, y: 1520, a: Math.PI }];

/* 검증 봇 · 길찾기용 16px 칸 */
export const C = 16, GC = W / C, GR = H / C;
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

/* 빌드 검사: 걸어서 모든 털 곳 · 탈출선이 이어지는가, 탈출선이 둘 이상인가 */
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
