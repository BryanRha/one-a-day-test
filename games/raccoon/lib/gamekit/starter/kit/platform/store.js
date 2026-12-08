/* gamekit starter · 스토어형 BM 공통(모바일 · web 흉내) — 무료 + 인앱 결제 + 광고
   설정(게임 main.js · 플랫폼 이름 없이 '상품표'만): cfg.platforms.mobile = {
     products: { <sku>: { price: '₩1,200', title, consumable?: true } },   흉내 가격 · 제목(진짜 스토어면 스토어 가격이 덮음)
     premium: '<sku>',                                                    사면 광고 없이 보상 · 소장자 꾸미기(원어데이 '소장'과 같은 자리)
     ads: { rewardPerDay: 5, interEvery: 3, interAfterPlays: 3 },         보상형 하루 한도 · 전면은 N판마다 · 처음 N판 X(실패 직후 X — kit 이 결과 본 뒤에만 부름)
   }
   골드는 없음(원어데이만) — 이어하기는 광고로만, 꾸미기는 무료 길(누적 진행) 또는 인앱 */
import { basePlatform, ledger } from './base.js';
import { mockStore, mockAds } from './mock.js';

export async function storePlatform(name, cfg, env = {}) {
  const M = (cfg.platforms && cfg.platforms.mobile) || {};
  const products = M.products || {};
  const AD = Object.assign({ rewardPerDay: 5, interEvery: 3, interAfterPlays: 3 }, M.ads || {});
  const P = basePlatform(name, cfg);
  P.ok = true; P.currency = 'money'; P.premiumSku = M.premium || null;
  Object.assign(P.caps, { iap: true, ads: M.ads !== false, restore: true, achievements: true });
  const L = ledger(`${cfg.id}.plat`, { ach: {}, best: 0, results: 0 });
  const store = env.store || mockStore(P, { storeName: env.storeName || '스토어', products });
  const ads = env.ads || mockAds(P);
  P.test = !!(store.mock || ads.mock);
  P.storeName = store.name || env.storeName;
  const owned = new Set();
  const price = {};
  try { for (const p of await store.products(Object.keys(products))) price[p.id] = p.price; } catch (e) { console.warn('[gamekit] 상품 목록을 못 받음', e && e.message); }
  try { for (const id of await store.owned()) owned.add(id); } catch (e) { /* 아직 */ }

  const t = (k, d) => { try { return P.K ? P.K.t(k) : d; } catch (e) { return d; } };
  Object.assign(P, {
    store, ads,
    offer: (sku) => (sku && price[sku] && !(owned.has(sku) && !(products[sku] || {}).consumable) ? { label: price[sku], gold: false } : null),
    price: (sku) => (price[sku] ? 1 : 0),
    hasItem: (sku) => owned.has(sku),
    owned: () => !!(M.premium && owned.has(M.premium)),
    async buy(sku) {
      const r = await store.buy(sku);
      if (r && r.ok && !(products[sku] || {}).consumable) owned.add(sku);
      P.track(r && r.ok ? 'iap_ok' : 'iap_fail', { sku, why: r && r.reason });
      return r || { ok: false, reason: 'error' };
    },
    async restorePurchases() {
      try { const ids = await store.restore(); for (const id of ids) owned.add(id); P.track('iap_restore', { n: ids.length }); return { ok: true, items: ids }; }
      catch (e) { return { ok: false, reason: 'error' }; }
    },
    adReady: () => P.caps.ads && (P.owned() || L.daily('ads').n < AD.rewardPerDay),
    adLeft: () => (P.owned() ? AD.rewardPerDay : Math.max(0, AD.rewardPerDay - L.daily('ads').n)),
    async rewarded(placement) {
      if (!P.caps.ads) return { ok: false, reason: 'off' };
      if (P.owned()) return { ok: true, via: 'owner' };   /* 프리미엄 = 광고 없이 보상(원어데이 소장과 같은 약속) */
      const d = L.daily('ads');
      if (d.n >= AD.rewardPerDay) return { ok: false, reason: 'limit' };
      const r = await ads.rewarded(placement);
      if (r && r.ok) { d.n++; L.save(); }
      P.track('ad_reward', { placement, ok: r && r.ok ? 1 : 0 });
      return r || { ok: false, reason: 'error' };
    },
    async interstitial(placement) {
      L.data.results = (L.data.results || 0) + 1; L.save();
      const plays = P.K ? P.K.save.data.plays : 0;
      if (!P.caps.ads || P.owned() || plays <= AD.interAfterPlays || L.data.results % AD.interEvery) return { shown: false };
      const r = await ads.interstitial(placement);
      P.track('ad_inter', { placement });
      return r || { shown: false };
    },
    async submitScore(score) { if (score > (L.data.best || 0)) { L.data.best = score; L.save(); } return { ok: true, best: L.data.best, local: true }; },
    achieve(id) {
      if (L.data.ach[id]) return false;
      L.data.ach[id] = Date.now(); L.save();
      const a = (cfg.achievements || []).find((x) => x.id === id);
      if (env.achieve) env.achieve(id); else if (P.K) P.K.ui.toast(`${t('achieved', '업적')} · ${a ? a.name : id}`, { kind: 'good', ms: 2400 });
      P.track('achieve', { id });
      return true;
    },
  });
  Object.defineProperty(P, 'achievements', { get: () => Object.keys(L.data.ach), configurable: true });   /* Object.assign 은 getter 를 값으로 굳혀 버려 따로 */
  return P;
}
