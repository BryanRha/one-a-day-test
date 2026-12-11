/* 결재 쾅 ↔ 원어데이 BM 연결 (작은 도우미 — 공통 파일 oad_bm.js 는 고치지 않음 · 오행 머지 bmflow 방식)
   · hello 한 번 · 원어데이 밖이면 ok=false → 골드 · 광고 단추 숨김(게임은 그대로)
   · 이어하기 = '서류 다시 받기' : SKU continue(20) → continue2(40) · 판당 2번 · 첫 번째는 광고 1회로도(첫 번째를 광고로 넘겼으면 두 번째도 광고 가능)
   · 실적 2배 = 결과 화면 보상형 광고 1회(골드 아님 · bm-policy 3장)
   · 전면 광고: 결과 화면을 본 뒤 '다시 결재'로 다음 판이 열리기 직전(afterRound) · 실패 직후 X
   · 광고 · 확인 창 동안 소리 · 판 멈춤(onPause) · 기록 oad:track (game: 'stamp') */
import { bm } from './oad_bm.js?v=7af2cd650c';

let hp = null;
const frameOn = () => { try { return window.parent !== window; } catch { return true; } };
function helloOnce() {
  return hp || (hp = bm.hello().then(h => {
    /* ?oadtest=1 가짜 지갑엔 이 게임 가격이 없어 시험값만 채움(실제는 서버 SHOP.stamp — 총괄 · 운영 요청) */
    if (h && h.test && h.prices) { h.prices.continue = h.prices.continue || 20; h.prices.continue2 = h.prices.continue2 || 40; }
    return h;
  }));
}
function track(name, p = {}) {
  try { (window.__tracks || (window.__tracks = [])).push({ name, p }); } catch { /* */ }
  if (frameOn()) try { window.parent.postMessage({ type: 'oad:track', name, p: Object.assign({ game: 'stamp' }, p) }, location.origin); } catch { /* */ }
}
let pending = false;
export const OADBM = {
  bm, helloOnce, track,
  get ok() { return !!bm.info.ok; },
  price: sku => (bm.info.ok ? bm.price(sku) : 0),
  adReady: () => !!(bm.info.ok && (bm.info.owned || (bm.info.ads && bm.info.ads.reward))),
  adLeft: () => (bm.info.ok && bm.info.ads ? (bm.info.owned ? (bm.info.ads.rewardLeft ?? 5) : (bm.info.ads.rewardLeft || 0)) : 0),
  owned: () => !!(bm.info.ok && bm.info.owned),
  helpOn: () => bm.helpOn(),
  roundOver() { pending = true; },
  async afterRound() { if (!pending) return; pending = false; try { await bm.interstitial('round_end'); } catch { /* 늘 넘어감 */ } },
  setPause(fn) { bm.onPause = fn; },
};
helloOnce();
