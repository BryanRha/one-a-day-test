/* gamekit starter · 흉내 스토어 · 흉내 광고 — 진짜 결제 · 광고 플러그인이 없을 때(브라우저 · 개발 빌드 · 봇) 같은 흐름을 보여 줌
   진짜를 붙이는 자리는 아래 '계약' 두 개. 앱에 플러그인을 넣고 이 꼴로 감싸 window.GKStore · window.GKAds 에 두면 kit 이 그것을 씀
     GKStore = { name, async products(ids) → [{ id, price(현지 가격 글), title }], async buy(id) → { ok, reason }, async owned() → [id], async restore() → [id] }
       (구글 Play Billing · StoreKit 을 감싼 플러그인 — 예: @capgo/native-purchases · RevenueCat — README '진짜 결제 붙이기')
     GKAds   = { async rewarded(placement) → { ok, reason }, async interstitial(placement) → { shown } }
       (AdMob — 예: @capacitor-community/admob · 시험 단위 ID 는 구글 공식 시험 ID)
   흉내는 실제 돈 · 광고가 오가지 않음. '시험 결제' · '시험 광고' 라고 화면에 씀 */
import { h, sleep } from '../dom.js';
import { ledger } from './base.js';

/** 흉내 스토어: 상품표(cfg) 그대로 · 산 것은 이 기기 장부(<id>.store) — 스토어 계정 것이라 게임 '기록 지우기'와 따로 */
export function mockStore(P, { storeName = '스토어', products = {}, key }) {
  const L = ledger(key || `${P.id}.store`, { owned: [] });
  const ask = (id) => new Promise((resolve) => {
    const K = P.K, pr = products[id];
    if (!K || !K.ui) return resolve(true);   /* UI 전(드묾) — 바로 승인 */
    let done = false;
    const fin = (v) => { if (done) return; done = true; resolve(v); };
    K.ui.modal({
      title: `시험 결제 · ${storeName}`, sfx: 'open', cls: 'gk-mockpay',
      body: h('div', h('p', { style: { margin: '0 0 6px', color: 'var(--gk-text)', fontWeight: 700 } }, pr.title || id), h('p.gk-num', { style: { margin: '0 0 8px', fontSize: '20px', fontWeight: 800 } }, pr.price || ''), h('p', { style: { margin: 0, fontSize: '13px' } }, '실제 결제가 아니에요 · 개발 · 시험용 화면')),
      actions: [{ label: '결제', kind: 'primary', a: 'iap_buy', onClick: () => fin(true) }, { label: '취소', kind: 'quiet', a: 'iap_cancel', onClick: () => fin(false) }],
      onClose: () => fin(false),
    });
  });
  return {
    name: storeName, mock: true,
    async products(ids) { return ids.filter((i) => products[i]).map((i) => ({ id: i, price: products[i].price, title: products[i].title || i })); },
    async buy(id) {
      if (!products[id]) return { ok: false, reason: 'off' };
      P.hold(true);
      try {
        const yes = await ask(id);
        if (!yes) return { ok: false, reason: 'cancel' };
        await sleep(120);
        if (!products[id].consumable && !L.data.owned.includes(id)) { L.data.owned.push(id); L.save(); }
        return { ok: true, via: 'test' };
      } finally { P.hold(false); }
    },
    async owned() { return L.data.owned.slice(); },
    async restore() { return L.data.owned.slice(); },
  };
}

/** 흉내 광고: 화면을 덮는 '시험 광고' 판(끝까지 보면 보상) · 길이는 봇 배속을 따름 */
export function mockAds(P, { ms = 1500 } = {}) {
  const show = async (kind, placement) => {
    const K = P.K;
    P.hold(true);
    try {
      if (K && K.stage) {
        const sp = Math.max(1, K.speed || 1), left = h('b.gk-num', Math.ceil(ms / 1000));
        const el = h('div.gk-mockad', { role: 'dialog', 'aria-label': '시험 광고' }, h('div.gk-mockad-in', h('div.gk-eyebrow', kind === 'rewarded' ? '보상형 · 시험 광고' : '전면 · 시험 광고'), h('div.gk-display.gk-h2', '광고 자리'), h('p.gk-dim', `${placement || ''} · 실제 광고가 아니에요`), left));
        K.stage.append(el);
        const t0 = performance.now();
        while (performance.now() - t0 < ms / sp) { left.textContent = Math.max(0, Math.ceil((ms / sp - (performance.now() - t0)) / 1000 * sp)); await sleep(50); }
        el.remove();
      } else await sleep(50);
    } finally { P.hold(false); }
  };
  return {
    mock: true,
    async rewarded(placement) { await show('rewarded', placement); return { ok: true, via: 'test' }; },
    async interstitial(placement) { await show('inter', placement); return { shown: true, via: 'test' }; },
  };
}
