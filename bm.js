// 게임 안 BM 규칙: 실험 그룹 · 광고 하루 한도 · 전면 광고 조건 (team/dev/tasks/261027-ingame-bm/summary.md)
//   A = 지금 그대로(대조) · B = 보상형 광고 + 골드 · C = B + 약한 전면 광고
//   소장자: 전면 없음 · 보상형 혜택은 광고 없이 바로 (하루 횟수는 같음)
import { PROD, BM_OFF } from './rules.js?v=a8b05137a4';
const KEY = 'oad_bm';
/* 실서버: 기기 번호로 정한 무작위 그룹 그대로 고정 (설정의 '테스트:' 바꾸기 버튼 없음 · 테스트에서 바꿔 둔 값도 무시) · 실서버 BM 을 끈 때(rules.js PROD_BM_OFF)만 A 고정 */
export const LIMIT = { rewardGame: 5, rewardApp: 15, interGame: 4, interApp: 8, interEvery: 3, interGapMs: 3 * 60e3, interFromPlay: 3, rewardBy: { bagel: 10, gamsung: 10 } };
/* 게임별 보상형 하루 한도 (2026-11-09 대표: 브랜드 게임 마루미 · 감성커피 = 10 · 앱 전체 rewardApp 15 는 그대로) — 없으면 rewardGame · 서버 gold.js ADS.rewardBy 로 바꿀 수 있음 */
export const rewardCap = id => { const v = LIMIT.rewardBy && LIMIT.rewardBy[id]; return Number.isFinite(v) ? v : LIMIT.rewardGame; };

export function group() {
  if (BM_OFF) return 'A';   /* 2026-11-24 대표: 실서버도 테스트와 같은 그룹 규칙으로 되살림 → PROD_BM_OFF 일 때만 · (예전) 2026-11-16 대표 "실서버에서 광고 꺼" + 골드 충전 닫음 → 실서버는 대조군 A 고정(보상형 · 전면 광고 없음 · 게임 안 골드 상품 숨김) · 광고망 · 골드 판매가 열리면 이 줄을 지움 */
  if (!PROD) try { const o = localStorage.getItem('oad_bm_group'); if (o === 'A' || o === 'B' || o === 'C') return o; } catch { /* */ }
  let d = ''; try { d = localStorage.getItem('oad_did') || ''; } catch { /* */ }
  let h = 0; for (const c of d + 'bm1') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 'ABC'[h % 3];
}
// 연속 실패 응원 선물 실험: 켜짐(help) / 꺼짐 50:50 — BM 그룹과 따로 (team/dev/tasks/261028-fail-help/summary.md)
export function helpOn() {
  if (!PROD) try { const o = localStorage.getItem('oad_help_group'); if (o === 'on') return true; if (o === 'off') return false; } catch { /* */ }
  let d = ''; try { d = localStorage.getItem('oad_did') || ''; } catch { /* */ }
  let h = 0; for (const c of d + 'help1') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 2 === 0;
}
export function setHelp(v) { if (PROD) return; try { if (v) localStorage.setItem('oad_help_group', v); else localStorage.removeItem('oad_help_group'); } catch { /* */ } }
export function setGroup(g) { if (PROD) return; try { if (g) localStorage.setItem('oad_bm_group', g); else localStorage.removeItem('oad_bm_group'); } catch { /* */ } }

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function st() {
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* */ }
  if (!s || s.day !== today()) s = { day: today(), r: 0, i: 0, g: {}, first: s ? s.first || today() : today() };
  return s;
}
const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ } };
const gs = (s, id) => s.g[id] || (s.g[id] = { r: 0, i: 0, plays: 0, lastI: 0 });

export const rewardLeft = id => { const s = st(), g = gs(s, id); return Math.max(0, Math.min(rewardCap(id) - g.r, LIMIT.rewardApp - s.r)); };
export function useReward(id) { const s = st(), g = gs(s, id); g.r++; s.r++; save(s); }
/* 앱 자리(게임 상세 '광고 보고 오늘 하루' · 도장 보충): 앱 전체 하루 한도(rewardApp 15)만 셈 — 상세 광고 줄 '오늘 N번 남음'과 같은 숫자 (2026-11-26 사업 A3) */
export const appLeft = () => Math.max(0, LIMIT.rewardApp - st().r);
export function useApp() { const s = st(), g = gs(s, 'app'); g.r++; s.r++; save(s); }
export function countPlay(id) { const s = st(); gs(s, id).plays++; save(s); }
// 전면 광고를 지금 보여도 되나: C 그룹 · 비소장 · 처음 쓴 날이 아님 · 그 게임 3번째 판부터 3판에 1번 · 3분 간격 · 하루 한도
export function interOk(id, owned) {
  if (group() !== 'C' || owned) return false;
  const s = st(), g = gs(s, id);
  if (s.first === today()) return false;
  if (g.plays < LIMIT.interFromPlay || g.plays % LIMIT.interEvery !== 0) return false;
  if (Date.now() - g.lastI < LIMIT.interGapMs) return false;
  return g.i < LIMIT.interGame && s.i < LIMIT.interApp;
}
export function useInter(id) { const s = st(), g = gs(s, id); g.i++; s.i++; g.lastI = Date.now(); save(s); }
