/* 엔진 공통 — 판정 상자(동작 프레임마다 자동 산출)
   피격 상자 = 그 순간 그려지는 몸 렌더러(profile.hurtRels: 몸 · 팔 · 머리 · 헤어 · 모자 · 탈것) 그림의 '불투명 픽셀 실제 범위'를 합친 상자
   무기 상자 = 무기 렌더러(profile.weaponRels) 그림의 불투명 범위 — 공격 상자로 쓸지는 이벤트(타격 구간)가 정한다
   스프라이트마다 불투명 범위는 한 번만 재서 캐시(events.spriteStats). 좌표는 그린 곳과 같은 논리 px(왼쪽 위 기준 · 뒤집기 반영). */
import { spriteStats } from './events.js';

function quadBox(q) {
  const st = spriteStats(q.part, q.name, q.lut, q.skin); if (!st || !st.box) return null;
  const [bx0, by0, bx1, by1] = st.box;
  const x0 = q.flip ? q.x + (q.w - bx1) : q.x + bx0, x1 = q.flip ? q.x + (q.w - bx0) : q.x + bx1;
  return [x0, q.y + by0, x1, q.y + by1];
}
function union(a, b) { return !a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }
const toRect = (b) => (b ? { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] } : null);

/* quads(라이브러리 quads() 결과) → { hurt, weapon, parts:{rel:box} } */
export function boxesFromQuads(quads, profile) {
  let hurt = null, weapon = null; const parts = {};
  const H = new Set(profile.hurtRels), W = new Set(profile.weaponRels);
  for (const q of quads) {
    if (!H.has(q.rel) && !W.has(q.rel)) continue;
    const b = quadBox(q); if (!b) continue;
    parts[q.rel] = toRect(b);
    if (H.has(q.rel)) hurt = union(hurt, b);
    if (W.has(q.rel)) weapon = union(weapon, b);
  }
  return { hurt: toRect(hurt), weapon: toRect(weapon), parts };
}
export function rectsOverlap(a, b) { return !!(a && b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h); }
export function scaleRect(r, ox, oy, s) { return r && { x: ox + (r.x - ox) * s, y: oy + (r.y - oy) * s, w: r.w * s, h: r.h * s }; }

/* 공격 상자 = 타격 시각부터 win 초 동안 보이는 무기 그림 범위를 합친 것(휘두르는 궤적)
   도트 클립은 타격 시각이 바뀌는 키 바로 앞일 수 있어(예: 원작 그래프 0.23초 · 휘두른 그림 키 0.2333초) 한 프레임만 보면 치켜든 그림이 잡힌다 */
export function weaponSweep(lib, P, t0, win, ox, oy, dir) {
  const ts = new Set([t0, Math.min(P.len - 0.001, t0 + win)]);
  for (const l of P.layers) { if (!lib.profile.weaponRels.includes(l.rel)) continue; const tr = l.part.clips[P.clip] && l.part.clips[P.clip].tracks[l.rel]; for (const [t] of (tr && tr.sprite) || []) if (t > t0 && t < t0 + win) ts.add(t); }
  let u = null;
  for (const t of ts) { const b = boxesFromQuads(lib.quads(P, Math.max(0, Math.min(t, P.len - 0.001)), ox, oy, dir, []), lib.profile).weapon; if (b) u = union(u, [b.x, b.y, b.x + b.w, b.y + b.h]); }
  return toRect(u);
}
