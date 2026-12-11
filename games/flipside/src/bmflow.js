/* 플립사이드 ↔ 원어데이 BM 연결 (작은 도우미 — 공통 파일 oad_bm.js 는 고치지 않음 · blocks/pae 방식)
   main.js(일반 스크립트)는 window.OADBM 으로만 씀 — 모듈이 늦게 떠도 main 은 '원어데이 밖'처럼 돌아감
   · hello 한 번 + 가격이 비었으면 다시 묻기(판 시작 · 막힘 창 직전) · 원어데이 밖이면 ok=false → 골드 · 광고 단추 숨김
   · 전면 광고: 판을 깼을 때만 roundOver(), 결과 창에서 '다음 판'으로 넘어갈 때 afterRound() 를 기다림
   · 광고 · 확인 창 동안 소리 멈춤(onPause) · 기록 oad:track */
import { bm } from './oad_bm.js?v=511a6d71ef';

let hp = null;
const frameOn = () => { try { return window.parent !== window; } catch { return true; } };
function helloOnce() {
  return hp || (hp = bm.hello().then(h => {
    /* ?oadtest=1 가짜 지갑엔 플립사이드 가격이 없어 시험값만 채움(실제는 서버 SHOP.flipside) */
    if (h && h.test && h.prices) { h.prices.continue = h.prices.continue || 20; h.prices.continue2 = h.prices.continue2 || 40; h.prices.tools = h.prices.tools || 20; }
    return h;
  }));
}
const NEED = ['continue', 'continue2', 'tools'];
const pricesMissing = () => !bm.info.ok || (bm.info.group !== 'A' && NEED.some(k => !bm.price(k)));
let rq = null;
async function refreshHello(ms = 1500) {
  await helloOnce();
  if (!frameOn() || bm.info.test || !pricesMissing()) return bm.info;
  if (rq) return rq;
  rq = new Promise(res => {
    const id = 'fh' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const fin = r => {
      removeEventListener('message', on); clearTimeout(t); rq = null;
      if (r && r.ok) { const c = bm.info; Object.assign(c, r); if (!c.prices) c.prices = {}; if (!c.items) c.items = []; if (!c.ads) c.ads = {}; }
      res(bm.info);
    };
    const on = e => { if (e.source === window.parent && e.data && e.data.type === 'oad:res' && e.data.id === id) fin(e.data.result); };
    const t = setTimeout(() => fin(null), ms);
    addEventListener('message', on);
    try { window.parent.postMessage({ type: 'oad:req', id, fn: 'hello', args: [] }, location.origin); } catch { fin(null); }
  });
  return rq;
}
let pending = false;
function track(name, p = {}) {
  try { (window.__tracks || (window.__tracks = [])).push({ name, p }); } catch { /* */ }
  if (frameOn()) try { window.parent.postMessage({ type: 'oad:track', name, p: Object.assign({ game: 'flipside' }, p) }, location.origin); } catch { /* */ }
}
window.OADBM = {
  bm, helloOnce, refreshHello, track,
  get ok() { return !!bm.info.ok; },
  price: sku => (bm.info.ok ? bm.price(sku) : 0),
  adReady: () => !!(bm.info.ok && (bm.info.owned || (bm.info.ads && bm.info.ads.reward))),
  adLeft: () => (bm.info.ads && bm.info.ads.rewardLeft) || 0,
  owned: () => !!(bm.info.ok && bm.info.owned),
  helpOn: () => bm.helpOn(),
  roundOver() { pending = true; },
  async afterRound() { if (!pending) return; pending = false; try { await bm.interstitial('round_end'); } catch { /* 늘 넘어감 */ } },
  setPause(fn) { bm.onPause = fn; },
};
helloOnce();
window.dispatchEvent(new Event('oadbm'));
