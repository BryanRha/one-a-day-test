/* gamekit starter · 플랫폼: 원어데이 — 0.2.0 때 kit 안에 있던 연결(oad.js)을 그대로 감쌈 (동작 같음 · 봇 · 사진 회귀로 확인)
   - BM 파일: 게임 src/oad_bm.js(원어데이 SDK 원본 사본). cfg.bm 으로 넘기면 그것을, 없으면 게임 main.js 옆 oad_bm.js 를 불러 씀
     (게임 main.js 가 oad_bm 을 import 하지 않아도 됨 — 게임 코드는 플랫폼을 모름) · 위치를 바꾸려면 cfg.oadBm: '경로'
   - 골드 하나 · 이어하기 골드/광고 · 광고 2배 · 소장 · 응원 선물 실험 · 기록 · 오류 · 뒤로가기 postMessage — 규칙은 oad.js 머리말 */
import { createOad } from '../oad.js';
import { basePlatform } from './base.js';
import { num } from '../dom.js';

/** 게임 main.js(페이지의 type=module 스크립트) 옆 oad_bm.js → 없으면 페이지 기준 src/oad_bm.js */
function bmUrl(cfg) {
  if (cfg.oadBm) return new URL(cfg.oadBm, document.baseURI).href;
  const main = document.querySelector('script[type=module][src]');
  return new URL(main ? 'oad_bm.js' : 'src/oad_bm.js', main ? main.src : document.baseURI).href;
}
async function findBm(cfg) {
  if (cfg.bm) return cfg.bm;
  if (cfg.bm === null) return null;
  try { const m = await import(bmUrl(cfg)); return m.bm || null; }
  catch (e) { console.warn('[gamekit] 원어데이 BM 파일(oad_bm.js)을 못 찾음 — 원어데이 밖처럼(골드 · 광고 숨김)', e && e.message); return null; }
}

export async function create(cfg) {
  const bm = await findBm(cfg);
  const oad = createOad({ id: cfg.id, bm, testPrices: cfg.testPrices || {} });
  const P = basePlatform('oneaday', cfg);
  P.currency = 'gold';
  P.caps.back = oad.inFrame;
  P.oad = oad;
  Object.defineProperties(P, {
    ok: { get: () => oad.ok, configurable: true },
    test: { get: () => oad.test, configurable: true },
    gold: { get: () => oad.gold, configurable: true },
    bm: { get: () => oad.bm, configurable: true },
  });
  Object.assign(P, {
    hello: oad.hello,
    price: oad.price,
    offer: (sku) => { const p = oad.price(sku); return p > 0 ? { label: num(p), gold: true, amount: p } : null; },
    hasItem: oad.hasItem,
    owned: oad.owned,
    buy: (sku) => oad.spend(sku),
    spend: (sku) => oad.spend(sku),
    adReady: oad.adReady,
    adLeft: oad.adLeft,
    rewarded: oad.rewarded,
    interstitial: oad.interstitial,
    contGold: (sku) => oad.price(sku),
    helpOn: oad.helpOn,
    submitScore: oad.submitScore,
    onPause: oad.onPause,
    track: oad.track,
    error: oad.error,
    exit: oad.exit,
    installBack: oad.installBack,
    rootBack: () => false,   /* 첫 화면 뒤로 = 앱이 게임을 닫음(oad:back-result handled=false) */
  });
  return P;
}
