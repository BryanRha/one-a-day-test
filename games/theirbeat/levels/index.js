// 지도 목록 — 순찰 · 기록이 어느 지도(block)인지 들고 다니고, sim · 검증 · 정리가 이 목록에서 맞는 지도를 켠다.
// 새 지도 = levels/<id>.js 데이터 하나 + 여기 한 줄 (i18n 글 · 그림은 따로)
import { setLevel, LEVEL } from '../src/map.js?v=777828d376';
import b1 from './b1.js?v=777828d376';
import paris from './paris.js?v=777828d376';

export const LEVELS = { b1, paris };
export const DEFAULT_LEVEL = 'b1';
/* 순찰 · 기록의 지도 id (예전 것은 block 이 없음 → b1) */
export const blockOf = p => (p && typeof p.block === 'string' && p.block) || DEFAULT_LEVEL;
/* id 지도를 켬 — 이미 켜져 있으면 그대로(다시 계산 없음). 모르는 id 는 오류 */
export function useLevel(id) {
  const d = Object.prototype.hasOwnProperty.call(LEVELS, id) ? LEVELS[id] : null; /* '__proto__' 같은 키 막음 */
  if (!d) throw new Error('unknown level: ' + id);
  if (LEVEL !== d) setLevel(d);
  return d;
}
/* 순찰(방어 플랜)이 고른 보물 자리로 바뀐 지도: 의뢰 필수 표적을 그 진열장으로 · 그 자리에 있던 표적은 원래 자리로(맞바꿈) — 바뀐 지도는 같은 id 로 묶어 둠(다시 계산 없게) */
const VARIANT = new Map();
export function levelFor(p) {
  const id = blockOf(p), d = Object.prototype.hasOwnProperty.call(LEVELS, id) ? LEVELS[id] : null;
  if (!d) throw new Error('unknown level: ' + id);
  const T = d.plan && d.plan.treasure, sp = T && p && p.treasure ? T.spots.find(q => q.id === p.treasure) : null;
  if (!sp || sp === T.spots[0]) return d;
  const key = id + ':' + sp.id; if (VARIANT.has(key)) return VARIANT.get(key);
  const loot = d.loot.map(l => ({ ...l })), it = loot[T.item], other = loot.find(l => l !== it && Math.hypot(l.x - sp.x, l.y - sp.y) < 4);
  if (other) { other.x = it.x; other.y = it.y; }
  it.x = sp.x; it.y = sp.y;
  const v = { ...d, loot }; VARIANT.set(key, v); return v;
}
export const usePatrolLevel = p => { const d = levelFor(p); if (LEVEL !== d) setLevel(d); return d; };
