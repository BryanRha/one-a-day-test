/* gamekit starter · 원어데이 연결 (원어데이 셸 안 · 밖 모두)
   원어데이 실제 방식에 맞춤 (~/dev/oneaday — 2026-12-07 기준으로 읽고 맞춤):
   - BM: 공통 파일 oad_bm.js(oneaday/sdk/oad_bm.js 원본을 게임 src/oad_bm.js 로 '그대로' 복사)를 게임이 import 해서 createGame({ bm }) 으로 넘긴다.
         kit 은 그 파일을 고치지 않고 감싸기만 한다. 넘기지 않으면 원어데이 밖과 같음(골드 · 광고 단추 숨김).
   - hello().ok = false(원어데이 밖 · 단독 링크 · 개발 서버) → 골드 · 광고 단추를 숨기고 게임은 그대로 (bm-policy 7장)
   - ?oadtest=1 → oad_bm 의 가짜 지갑(999) · 가짜 광고. 이 게임 상품 가격이 가짜 표에 없으면 createGame({ testPrices }) 로 시험값만 채움
   - 기록: postMessage { type: 'oad:track', name, p: { game, ... } } (앱이 'g_' + name 으로 운영실에 남김 · name 20자)
   - 오류: postMessage { type: 'oad:error', msg } (앱이 game:<id> 오류로 남김)
   - 뒤로가기: 앱 → { type: 'oad:back' } → 게임이 처리(창 닫기 · 판 멈춤 · 결과 → 첫 화면) → { type: 'oad:back-result', handled }
               첫 화면이면 handled=false → 앱이 게임을 닫음. iframe 안 포커스면 CloseWatcher 로 같은 처리 (stamp · ohaeng oad.js 와 같은 규약)
   - 시작 신호: { type: 'oad:ready', back: true } */

export const inFrame = (() => { try { return window.parent !== window; } catch (e) { return true; } })();
const post = (msg, origin = location.origin) => { if (!inFrame) return; try { window.parent.postMessage(msg, origin); } catch (e) { /* */ } };

export function createOad({ id, bm = null, testPrices = {}, log = null } = {}) {
  let hp = null;
  const empty = { ok: false, prices: {}, items: [], ads: {} };
  const info = () => (bm ? bm.info : empty);

  const O = {
    bm,
    inFrame,
    /** hello 한 번(앱이 가격표를 짧게 기다려 줌) */
    hello() {
      if (!bm) return Promise.resolve(empty);
      return hp || (hp = bm.hello().then((h) => {
        if (h && h.test && h.prices) for (const [k, v] of Object.entries(testPrices)) if (!h.prices[k]) h.prices[k] = v;
        return h;
      }).catch(() => empty));
    },
    get ok() { return !!info().ok; },
    get test() { return !!info().test; },
    /** 골드(로그인 안 했으면 null) */
    get gold() { const i = info(); return i.ok ? i.gold : null; },
    price: (sku) => (O.ok && bm ? bm.price(sku) : 0),
    owned: () => !!(O.ok && info().owned),
    /** 이 상품을 이미 가졌나(원어데이 계정의 item:<게임>:<sku>) */
    hasItem: (sku) => !!(O.ok && (info().items || []).includes(sku)),
    adReady: () => !!(O.ok && (info().owned || (info().ads && info().ads.reward))),
    adLeft: () => { const i = info(); return i.ok && i.ads ? (i.owned ? (i.ads.rewardLeft ?? 5) : (i.ads.rewardLeft || 0)) : 0; },
    helpOn: () => (bm ? bm.helpOn() : true),
    /** 골드 쓰기 — 확인 창 · 로그인 · 충전은 앱이 함. { ok, gold } | { ok:false, reason } */
    async spend(sku) {
      if (!O.ok) return { ok: false, reason: 'standalone' };
      /* item 형(꾸미기)은 앱이 계정을 새로 받지만 이 세션의 hello 는 그대로 — kit 이 저장(bought)에 바로 반영함 */
      return (await bm.spend(sku)) || { ok: false, reason: 'error' };
    },
    /** 보상형 광고 — 소장자는 앱이 광고 없이 바로 줌(via 'owner') */
    async rewarded(placement) { if (!O.ok) return { ok: false, reason: 'standalone' }; return (await bm.rewardedAd(placement)) || { ok: false, reason: 'error' }; },
    /** 전면 광고 — 결과를 본 뒤 다음 판으로 갈 때만 부름(실패 직후 X · bm-policy 3장). 조건은 앱이 판단 */
    async interstitial(placement = 'round_end') { if (!O.ok) return { shown: false }; try { return await bm.interstitial(placement); } catch (e) { return { shown: false }; } },
    submitScore: (score, assisted) => (O.ok && bm.submitScore ? bm.submitScore(score, { assisted }).catch(() => null) : Promise.resolve(null)),
    /** 광고 · 확인 창 동안 게임 멈춤 */
    onPause(fn) { if (bm) bm.onPause = fn; },
    track(name, p = {}) {
      const rec = { name, p: Object.assign({ game: id }, p) };
      try { (window.__tracks || (window.__tracks = [])).push(rec); } catch (e) { /* */ }
      if (log) log('track', rec);
      post({ type: 'oad:track', name: String(name).slice(0, 20), p: rec.p });
    },
    error(msg) { post({ type: 'oad:error', msg: String(msg).slice(0, 300) }); },
    exit() { post({ type: 'oad:exit' }, '*'); },
    /** 뒤로가기 설치: back() 이 true 면 게임이 처리함, false 면 앱이 게임을 닫음 */
    installBack(back) {
      post({ type: 'oad:ready', back: true }, '*');
      const run = () => { try { return !!back(); } catch (e) { console.warn(e); return false; } };
      addEventListener('message', (e) => {
        if (!e.data || e.data.type !== 'oad:back') return;
        if (inFrame && e.source !== window.parent) return;
        const handled = run();
        post({ type: 'oad:back-result', handled }, '*');
      });
      if (inFrame && 'CloseWatcher' in window) {
        let w = null;
        const arm = () => { if (w) return; try { w = new CloseWatcher(); w.onclose = () => { w = null; if (run()) arm(); else O.exit(); }; } catch (e) { w = null; } };
        arm(); addEventListener('pointerdown', arm, true);
      }
    },
  };
  /* 잡히지 않은 오류는 앱에도 알림(운영실 오류 목록) */
  addEventListener('error', (e) => O.error((e && e.message) || 'error'));
  addEventListener('unhandledrejection', (e) => O.error('promise: ' + ((e && e.reason && (e.reason.message || e.reason)) || '')));
  O.hello();
  return O;
}
