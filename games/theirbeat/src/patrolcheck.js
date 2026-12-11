// 올린 순찰 정리 · 모양 검사 — 서버가 받은 그대로 믿지 않는다(벽 통과 경비 · 순간 이동 · 한도 넘기 · 엉뚱한 자리 카메라를 막음).
// 통과하면 정리된 순찰(우리가 아는 필드만)을 돌려준다. 그다음 validate.js 3단계를 서버에서 다시 돌린다.
import * as M from './map.js?v=777828d376';
import { limits } from './patrol.js?v=777828d376';
import { kindsHere } from './plankinds.js?v=777828d376';
import { LEVELS, DEFAULT_LEVEL, useLevel } from '../levels/index.js?v=777828d376';

export function cleanPatrol(p) {
  const bad = why => ({ ok: false, why });
  if (!p || typeof p !== 'object') return bad('형식');
  /* 지도: 없으면 b1 · 모르는 지도는 거부 → 그 지도를 켜고 아래 검사(벽 · 교차로 · 붙이기 자리가 지도마다 다름) */
  const block = p.block == null ? DEFAULT_LEVEL : p.block;
  if (typeof block !== 'string' || !Object.prototype.hasOwnProperty.call(LEVELS, block)) return bad('지도');
  useLevel(block);
  /* 요소마다 검사(방어 플랜 요소 종류 표 plankinds.js · 이번 지도에서 쓰는 것만 · 자리만 정한 요소의 필드는 버림) */
  const out = { block }, L = limits();
  for (const k of kindsHere()) if (k.check) { const why = k.check(p[k.field], out, L); if (why) return bad(why); }
  if (!out.car && !out.guards.length && !out.cams.length) return bad('빈 순찰');
  return { ok: true, patrol: out };
}
/* 같은 배치 거르기용 지문(정리된 순찰 기준) — 기본 지도(b1)는 block 을 빼고 셈: 지도 id 를 넣기 전에 올린 순찰과 지문이 같게 */
export function patrolKey(p) {
  let o = p;
  if (p && typeof p === 'object' && 'block' in p && p.block === DEFAULT_LEVEL) { const { block, ...rest } = p; o = rest; }
  const s = JSON.stringify(o); let h1 = 0x811c9dc5, h2 = 0x1234567;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}
