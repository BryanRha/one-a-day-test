// 방어 플랜 요소 종류 표 — 편집기(도구 칩 · 누르면 놓기 · 한도 · 도움말) · 서버 모양 검사(patrolcheck) · 정리(clean)가 모두 이 표 하나를 씀.
// 새 요소(기획의 경보 · 봉쇄 자리 등) = 아래 KINDS 에 한 줄(+ 지도 데이터의 후보 자리 · strings.js 의 ed.k.<id> · ed.help.<id> 글). DOM 없음(서버에서도 씀).
// 한 종류: id · group(묶음: patrol 순찰 · cam 카메라 · block 막기 · alarm 경보 · lock 봉쇄 · treasure 보물 · part 도시 부품 — 기획서 20-1 표) · field(플랜 데이터의 필드)
//           ready(이번에 편집기 · 검사가 있음 — false 는 자리만: 칩 · 검사 없음, 올리면 그 필드는 버림) · on() 이 지도에서 쓰나(후보 칸이 있나) · spots() 후보 칸(지도 plan · 8-6)
//           limit(L) 한도(L = 지도 limits) · count(P) 놓은 수 · tap(P, w, i, L) 도면을 눌렀을 때(못 놓으면 { deny: 글 키, n }) · choice() 도면 대신 고르는 것(값 목록)
//           clear(P, i) 지우기 · check(src, out, L) 서버 검사(틀리면 이유 글(한국어 원문 = pc.* 키) · 맞으면 out 에 정리해 넣음)
// 요소가 아닌 편집기 일: 시험 침투(내 플랜을 내가 털어 봄 · 저장 · 올리기 없음 — editor.js) · 버전(META.version · 다음 과제)
import * as M from './map.js?v=777828d376';
import { PERIOD, HZ, snapBarricade, snapCamera } from './patrol.js?v=777828d376';

const STEP_MAX = 78 / HZ * 1.25 + 1; /* 녹화 걸음(78px/초) 한 칸 최대 + 여유 */
/* 벽 안쪽 깊이 들어감(가장자리에 붙어 걷는 건 됨 — sim 이 몸 반지름만큼 밀어냄) */
const deepSolid = (x, y) => [[-8, -8], [8, -8], [-8, 8], [8, 8], [0, -8], [0, 8], [-8, 0], [8, 0]].every(([dx, dy]) => M.SOLID_WALK.has(M.tileAtPx(x + dx, y + dy)));
const num = v => typeof v === 'number' && isFinite(v);
const nearest = (list, w, r) => { let b = null, bd = r; for (const q of list) { const d = Math.hypot(q.x - w.x, q.y - w.y); if (d < bd) { bd = d; b = q; } } return b; };

export const KINDS = [
  /* 순찰차: 교차로(마디) 번호 2~12개 · 같은 마디 연달아 X */
  { id: 'car', group: 'patrol', ready: true, field: 'car', on: () => true, limit: L => L.car, count: P => P.car && P.car.route.length >= 2 ? 1 : 0,
    tap(P, w) { const n = nearest(M.NODES.map((q, i) => ({ x: q.x, y: q.y, i })), w, 60); if (!n) return { deny: 'ed.deny.node' }; const r = P.car.route; if (r[r.length - 1] === n.i) return null; r.push(n.i); return null; },
    clear(P) { P.car.route = []; },
    check(src, out) {
      out.car = null;
      if (!(src && Array.isArray(src.route) && src.route.length)) return null;
      const r = src.route;
      if (r.length < 2 || r.length > 12 || !r.every(i => Number.isInteger(i) && i >= 0 && i < M.NODES.length)) return '순찰차 길';
      for (let i = 0; i < r.length; i++) if (r[i] === r[(i + 1) % r.length]) return '순찰차 같은 교차로 반복';
      out.car = { route: r.slice() }; return null;
    } },
  /* 도보 경비: 한도만큼 · 400칸(40초 × 10) · 걷는 칸 · 순간 이동 X · 처음 자리로 돌아옴 · 경비 문이 있는 지도는 문에서 시작(녹화는 편집기) */
  { id: 'guard', group: 'patrol', ready: true, field: 'guards', multi: true, on: () => true, limit: L => L.guards, count: P => P.guards.filter(g => g.path && g.path.length).length,
    tap(P, w, i) {
      if (M.GUARD_DOORS.length) { const d = nearest(M.GUARD_DOORS, w, 70); if (!d) return { deny: 'ed.deny.door' }; P.guards[i] = { path: [], start: [d.x, d.y], door: d.id }; return null; }
      if (M.SOLID_WALK.has(M.tileAtPx(w.x, w.y))) return { deny: 'ed.deny.walk' };
      P.guards[i] = { path: [], start: [Math.round(w.x), Math.round(w.y)] }; return null;
    },
    clear(P, i) { P.guards[i] = { path: [] }; },
    check(src, out, L) {
      out.guards = [];
      const gs = Array.isArray(src) ? src.filter(g => g && Array.isArray(g.path) && g.path.length) : [];
      if (gs.length > L.guards) return '경비 수';
      for (const g of gs) {
        const path = g.path;
        if (path.length !== PERIOD * HZ) return '경비 길 길이';
        for (let i = 0; i < path.length; i++) {
          const q = path[i];
          if (!Array.isArray(q) || q.length !== 3 || !q.every(num)) return '경비 길 형식';
          if (q[0] < 0 || q[1] < 0 || q[0] > M.W || q[1] > M.H || deepSolid(q[0], q[1])) return '경비가 벽 · 물 위';
          if (i && Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) > STEP_MAX) return '경비 순간 이동';
        }
        if (M.GUARD_DOORS.length && !M.GUARD_DOORS.some(d => Math.hypot(d.x - path[0][0], d.y - path[0][1]) < 40)) return '경비 문';
        if (Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]) > STEP_MAX * 2) return '경비가 처음 자리로 안 돌아옴';
        out.guards.push({ path: path.map(q => [Math.round(q[0]), Math.round(q[1]), Math.round(q[2] * 100) / 100]) });
      }
      return null;
    } },
  /* 카메라: 우리 규칙대로 다시 붙여 같은 자리만 · 후보 자리 지도(파리 K1~K5)는 보는 방향 넷 중 · 한 후보에 하나 · 다시 누르면 90° */
  { id: 'cam', group: 'cam', ready: true, field: 'cams', spots: () => M.CAM_SPOTS || [], on: () => true, limit: L => L.cams, count: P => P.cams.length,
    tap(P, w, _, L) {
      const hit = M.CAM_SPOTS ? P.cams.findIndex(q => Math.hypot(q.x - w.x, q.y - w.y) < 40) : -1;
      if (hit >= 0) { const q = P.cams[hit]; q.a = Math.round(Math.atan2(Math.sin(q.a + Math.PI / 2), Math.cos(q.a + Math.PI / 2)) * 1e4) / 1e4; return null; }
      const c = snapCamera(w.x, w.y); if (!c) return { deny: M.CAM_SPOTS ? 'ed.deny.camSpot' : 'ed.deny.wall' };
      if (L.cams <= 1) P.cams = [c]; else if (P.cams.length >= L.cams) return { deny: 'ed.deny.cams', n: L.cams }; else P.cams.push(c);
      return null;
    },
    clear(P) { P.cams = []; },
    check(src, out, L) {
      out.cams = [];
      const cams = Array.isArray(src) ? src : [];
      if (cams.length > L.cams) return '카메라 수';
      for (const c of cams) {
        const s = c && num(c.x) && num(c.y) ? snapCamera(c.x, c.y) : null; if (!s || Math.abs(s.x - c.x) > 1 || Math.abs(s.y - c.y) > 1) return '카메라 자리';
        if (M.CAM_SPOTS && num(c.a)) { if (![0, 1, 2, 3].some(k => Math.abs(Math.atan2(Math.sin(c.a - k * Math.PI / 2), Math.cos(c.a - k * Math.PI / 2))) < 0.01)) return '카메라 자리'; s.a = Math.round(c.a * 1e4) / 1e4; }
        if (out.cams.some(o => o.x === s.x && o.y === s.y)) return '카메라 자리';
        out.cams.push(s);
      }
      return null;
    } },
  /* 바리케이드(차만 막음): 차도 직선 · 후보 자리 지도(파리 B1 · B3)는 그 자리만 · 다시 누르면 뺌 */
  { id: 'bar', group: 'block', ready: true, field: 'bars', spots: () => M.BAR_SPOTS || [], on: () => true, limit: L => L.bars, count: P => P.bars.length,
    tap(P, w, _, L) {
      const hit = P.bars.findIndex(b => Math.hypot(b.x - w.x, b.y - w.y) < 50);
      if (hit >= 0) { P.bars.splice(hit, 1); return null; }
      const b = snapBarricade(w.x, w.y); if (!b) return { deny: M.BAR_SPOTS ? 'ed.deny.barSpot' : 'ed.deny.road' };
      if (P.bars.length >= L.bars) return { deny: 'ed.deny.bars' }; P.bars.push(b); return null;
    },
    clear(P) { P.bars = []; },
    check(src, out, L) {
      out.bars = [];
      const bars = Array.isArray(src) ? src : [];
      if (bars.length > L.bars) return '바리케이드 수';
      for (const b of bars) {
        /* 편집기가 누른 자리(±8px)에서 붙인 값과 같으면 됨 — 붙이기가 반올림이라 자기 자신에서는 다를 수 있음 */
        let s = null;
        if (b && num(b.x) && num(b.y)) for (const d of [0, -8, 8]) for (const e of [0, -8, 8]) { const t = snapBarricade(b.x + d, b.y + e); if (t && t.x === b.x && t.y === b.y && t.horiz === !!b.horiz) s = t; }
        if (!s || out.bars.some(o => o.x === s.x && o.y === s.y)) return '바리케이드 자리'; out.bars.push(s);
      }
      return null;
    } },
  /* 불 켜지는 순서(경비대 전용 부품 · 시간표 지도): A/B/C 중 하나 — 도면을 누르지 않고 칩 아래 고르기 */
  { id: 'light', group: 'part', ready: true, field: 'lightOrder', choice: () => Object.keys(M.LIGHT_GROUPS), on: () => !!M.LIGHT_GROUPS, limit: () => 1, count: () => 1,
    tap: null, clear: null,
    check(src, out) { if (src == null) return null; if (!Object.prototype.hasOwnProperty.call(M.LIGHT_GROUPS, src)) return '불 순서'; out.lightOrder = src; return null; } },
  /* 보물 자리: 의뢰 필수 표적을 후보 진열장 중 어디에(id) — 지도가 바뀜(levels/index.js levelFor: 맞바꿈) · 검증 봇도 그 자리로 봄 */
  { id: 'treasure', group: 'treasure', ready: true, field: 'treasure', spots: () => M.PLAN && M.PLAN.treasure ? M.PLAN.treasure.spots : [], choice: () => M.PLAN.treasure.spots.map(q => q.id),
    on: () => !!(M.PLAN && M.PLAN.treasure), limit: () => 1, count: () => 1, tap: null, clear: null,
    check(src, out) { if (src == null) return null; if (!M.PLAN.treasure.spots.some(q => q.id === src)) return '보물 자리'; out.treasure = src; return null; } },
  /* ── 자리만(다음 과제 · 기획서 20-1): 후보 칸 · 한도 자리 · 필드 이름만 정해 둠 — 칩 · 검사 · sim 없음 ── */
  /* 경보 연결: 진열장 · 금고 · 문 · 창 후보 중 단계 한도(2/3/4)만큼 → 털리거나 열리면 수배 1 + 출동 시각 · 값 = 후보 id 목록 */
  { id: 'alarm', group: 'alarm', ready: false, field: 'alarms', spots: () => M.PLAN && M.PLAN.alarms || [], on: () => !!(M.PLAN && M.PLAN.alarms), limit: L => L.alarms || 0, count: P => (P.alarms || []).length },
  /* 출동 문: 경찰이 들어오는 문 후보 중 2 · 값 = id 목록(sim 의 지원 순찰차 들어오는 곳 SPAWNS 를 바꿈) */
  { id: 'police', group: 'lock', ready: false, field: 'policeDoors', spots: () => M.PLAN && M.PLAN.policeDoors || [], on: () => !!(M.PLAN && M.PLAN.policeDoors), limit: L => L.policeDoors || 0, count: P => (P.policeDoors || []).length },
  /* 봉쇄 바리케이드: 수배 3 자동 바리케이드 자리(EXTRA_BAR)를 후보 B1~B4 중 1 · 탈출선 하나 이상은 늘 열림(㉢) */
  { id: 'lock', group: 'lock', ready: false, field: 'lock', spots: () => M.PLAN && M.PLAN.lock || [], on: () => !!(M.PLAN && M.PLAN.lock), limit: L => L.lock || 0, count: P => P.lock ? 1 : 0 },
  /* 탐조등(1.0): 밤 판정의 움직이는 빛 원 · 후보 셋 */
  { id: 'searchlight', group: 'lock', ready: false, field: 'searchlights', spots: () => M.PLAN && M.PLAN.searchlights || [], on: () => !!(M.PLAN && M.PLAN.searchlights), limit: L => L.searchlights || 0, count: P => (P.searchlights || []).length },
];
/* 플랜 머리(요소가 아닌 것): 버전 — 올린 뒤 고치면 새 버전 · 점수는 반만 이어받음(기획서 20-2 ④ · 다음 과제 · 서버 몫) */
export const META = { version: { field: 'ver', parent: 'parent', carry: 0.5, ready: false } };
/* 지금 지도에서 쓰는 종류 */
export const kindsHere = () => KINDS.filter(k => k.ready && k.on());
export const kindOf = id => KINDS.find(k => k.id === id);
