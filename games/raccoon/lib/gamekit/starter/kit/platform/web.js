/* gamekit starter · 플랫폼: web(흉내 · 시험용) — 모바일 BM(인앱 · 광고 · 프리미엄 · 구매 복원)을 브라우저에서 그대로 흉내
   봇 · 화면 시험 · 상품표 점검용. 실제 결제 · 광고는 없음 */
import { storePlatform } from './store.js';
import { toKitLang } from './base.js';

export async function create(cfg) {
  const P = await storePlatform('web', cfg, { storeName: '스토어 흉내' });
  P.caps.orientation = 'any';
  P.lang = () => toKitLang(navigator.language);
  return P;
}
