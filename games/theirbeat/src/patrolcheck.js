// 올린 순찰 정리 · 모양 검사 — 서버가 받은 그대로 믿지 않는다(벽 통과 경비 · 순간 이동 · 한도 넘기 · 엉뚱한 자리 카메라를 막음).
// 통과하면 정리된 순찰(우리가 아는 필드만)을 돌려준다. 그다음 validate.js 3단계를 서버에서 다시 돌린다.
import * as M from './map.js?v=0.99.139';
import { PERIOD, HZ, LIMITS, snapBarricade, snapCamera } from './patrol.js?v=0.99.139';

const STEP_MAX = 78 / HZ * 1.25 + 1; /* 녹화 걸음(78px/초) 한 칸 최대 + 여유 */
/* 벽 안쪽 깊이 들어감(가장자리에 붙어 걷는 건 됨 — sim 이 몸 반지름만큼 밀어냄) */
const deepSolid = (x, y) => [[-8, -8], [8, -8], [-8, 8], [8, 8], [0, -8], [0, 8], [-8, 0], [8, 0]].every(([dx, dy]) => M.SOLID_WALK.has(M.tileAtPx(x + dx, y + dy)));
const num = v => typeof v === 'number' && isFinite(v);
export function cleanPatrol(p) {
  const bad = why => ({ ok: false, why });
  if (!p || typeof p !== 'object') return bad('형식');
  const out = { car: null, guards: [], cams: [], bars: [] };
  /* 순찰차: 교차로 번호 2~12개 · 이웃끼리만 */
  if (p.car && Array.isArray(p.car.route) && p.car.route.length) {
    const r = p.car.route;
    if (r.length < 2 || r.length > 12 || !r.every(i => Number.isInteger(i) && i >= 0 && i < M.NODES.length)) return bad('순찰차 길');
    for (let i = 0; i < r.length; i++) if (r[i] === r[(i + 1) % r.length]) return bad('순찰차 같은 교차로 반복');
    out.car = { route: r.slice() };
  }
  /* 도보 경비: 2명까지 · 400칸(40초 × 10) · 걷는 칸만 · 한 칸에 너무 멀리 못 감 · 처음 자리로 돌아옴 */
  const gs = Array.isArray(p.guards) ? p.guards.filter(g => g && Array.isArray(g.path) && g.path.length) : [];
  if (gs.length > LIMITS.guards) return bad('경비 수');
  for (const g of gs) {
    const path = g.path;
    if (path.length !== PERIOD * HZ) return bad('경비 길 길이');
    for (let i = 0; i < path.length; i++) {
      const q = path[i];
      if (!Array.isArray(q) || q.length !== 3 || !q.every(num)) return bad('경비 길 형식');
      if (q[0] < 0 || q[1] < 0 || q[0] > M.W || q[1] > M.H || deepSolid(q[0], q[1])) return bad('경비가 벽 · 물 위');
      if (i && Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) > STEP_MAX) return bad('경비 순간 이동');
    }
    if (Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) > STEP_MAX * 2) return bad('경비가 처음 자리로 안 돌아옴');
    out.guards.push({ path: path.map(q => [Math.round(q[0]), Math.round(q[1]), Math.round(q[2] * 100) / 100]) });
  }
  /* 카메라 · 바리케이드: 우리 규칙대로 다시 붙여 보고 같은 자리일 때만 */
  const cams = Array.isArray(p.cams) ? p.cams : [];
  if (cams.length > LIMITS.cams) return bad('카메라 수');
  for (const c of cams) { const s = c && num(c.x) && num(c.y) ? snapCamera(c.x, c.y) : null; if (!s || Math.abs(s.x - c.x) > 1 || Math.abs(s.y - c.y) > 1) return bad('카메라 자리'); out.cams.push(s); }
  const bars = Array.isArray(p.bars) ? p.bars : [];
  if (bars.length > LIMITS.bars) return bad('바리케이드 수');
  for (const b of bars) {
    /* 편집기가 누른 자리(±8px)에서 붙인 값과 같으면 됨 — 붙이기가 반올림이라 자기 자신에서는 다를 수 있음 */
    let s = null;
    if (b && num(b.x) && num(b.y)) for (const d of [0, -8, 8]) for (const e of [0, -8, 8]) { const t = snapBarricade(b.x + d, b.y + e); if (t && t.x === b.x && t.y === b.y && t.horiz === !!b.horiz) s = t; }
    if (!s) return bad('바리케이드 자리'); out.bars.push(s);
  }
  if (!out.car && !out.guards.length && !out.cams.length) return bad('빈 순찰');
  return { ok: true, patrol: out };
}
/* 같은 배치 거르기용 지문(정리된 순찰 기준) */
export function patrolKey(p) {
  const s = JSON.stringify(p); let h1 = 0x811c9dc5, h2 = 0x1234567;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}
