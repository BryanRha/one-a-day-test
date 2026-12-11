/* gamekit starter · 플랫폼 공통 꼴 — 어댑터는 이것을 만들고 필요한 칸만 덮는다. kit(game.js)은 이 꼴만 부른다
   ┌ 상태
   │ name · ok(BM 이 살아 있나 — 원어데이 밖이면 false) · test(가짜 지갑 · 흉내) · inFrame(원어데이 셸 iframe 안)
   │ currency: 'gold'(원어데이 골드) | 'money'(스토어 결제) | 'none'(유료 판매 · 결제 없음)
   │ caps: { iap, ads, restore(구매 복원 단추), dlc, quit(끝내기 단추), fullscreen, gamepad, achievements, cloud, share, haptics, back(하드웨어 뒤로), orientation }
   ├ 저장: restore(key)(시작 전 기기 · 클라우드 → localStorage) · mirror(key, json)(쓸 때마다 같이)
   ├ 상품: offer(sku) → null | { label, gold(골드면 true), amount } · buy(sku) → { ok, reason } · restore 구매 → restorePurchases()
   │       hasItem(sku) · owned()(원어데이 소장 · 모바일 프리미엄 · 스팀 = 산 게임) · storeLink(sku)(스팀 DLC 상점)
   ├ 광고: adReady() · adLeft() · rewarded(placement) → { ok, via } · interstitial(placement)
   ├ 이어하기: contGold(run) · freeContinues(스팀 = 산 게임이라 무료 몇 번)
   ├ 업적 · 순위: achieve(id) · submitScore(score, assisted)
   ├ 기기: haptic(ms) · share({ title, text, url }) · lang() · openUrl(url) · setFullscreen(on) · isFullscreen() · quit()
   ├ 흐름: installBack(back)(앱 · 기기 뒤로 가기) · rootBack()(첫 화면에서 뒤로 — 원어데이는 앱이 닫고, 모바일은 내려감, 스팀은 끝낼지 묻기)
   │       onAppPause(fn(hidden))(앱 전환 · 창 포커스) · onPause(fn(on))(광고 · 결제 창 동안 멈춤)
   └ 기록: track(name, p) · error(msg) · attach(K)(UI 가 생긴 뒤 한 번 — 흉내 결제 창 · 광고 화면이 kit UI 를 씀) */
import { dayKey } from '../save.js';

export const inFrame = (() => { try { return window.parent !== window; } catch (e) { return true; } })();

export function basePlatform(name, cfg = {}) {
  const id = cfg.id;
  const P = {
    name, id, ok: false, test: false, inFrame, currency: 'none', freeContinues: 0,
    caps: { iap: false, ads: false, restore: false, dlc: false, quit: false, fullscreen: false, gamepad: true, achievements: false, cloud: false, share: !!navigator.share, haptics: false, back: false, orientation: 'portrait' },
    K: null,
    attach(K) { P.K = K; },
    hello: () => Promise.resolve({ ok: P.ok }),
    gold: null,
    async restore() { /* 저장 되살리기 — 기본은 localStorage 그대로 */ },
    mirror() { /* 기본은 localStorage 만 */ },
    offer: () => null,
    price: () => 0,
    hasItem: () => false,
    owned: () => false,
    storeLink: () => null,
    async buy() { return { ok: false, reason: 'off' }; },
    async restorePurchases() { return { ok: false, reason: 'off' }; },
    adReady: () => false,
    adLeft: () => 0,
    async rewarded() { return { ok: false, reason: 'off' }; },
    async interstitial() { return { shown: false }; },
    contGold: () => 0,
    helpOn: () => true,
    submitScore: () => Promise.resolve(null),
    achieve() { return false; },
    haptic(ms = 12) {
      /* 사람이 한 번도 누르지 않은 프레임에서 부르면 크롬이 콘솔 오류를 냄 → 사용자 활성 뒤에만 */
      if (!navigator.vibrate || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
      try { navigator.vibrate(ms); } catch (e) { /* */ }
    },
    async share(o) { if (!navigator.share) return { ok: false, reason: 'off' }; try { await navigator.share(o); return { ok: true }; } catch (e) { return { ok: false, reason: 'cancel' }; } },
    lang: () => null,
    openUrl(url) { try { window.open(url, '_blank', 'noopener'); } catch (e) { /* */ } },
    setFullscreen() {}, isFullscreen: () => false, quit() {},
    installBack() {}, rootBack() { return false; },
    _app: [], _hold: null,
    onAppPause(fn) { P._app.push(fn); },
    appPause(hidden) { for (const f of P._app) try { f(hidden); } catch (e) { console.warn(e); } },
    onPause(fn) { P._hold = fn; },
    hold(on) { try { if (P._hold) P._hold(on); } catch (e) { /* */ } },
    track(n, p = {}) { const rec = { name: n, p: Object.assign({ game: id, plat: name }, p) }; try { (window.__tracks || (window.__tracks = [])).push(rec); } catch (e) { /* */ } },
    error() {},
    exit() {},
  };
  return P;
}

/** 이 기기 작은 장부(흉내 스토어 · 업적 · 하루 광고 횟수) — 게임 저장과 따로(스토어 구매는 계정 것이라 '기록 지우기'로 안 지움) */
export function ledger(key, init = {}) {
  let d = init;
  try { const raw = localStorage.getItem(key); if (raw) d = Object.assign({}, init, JSON.parse(raw)); } catch (e) { /* */ }
  return {
    get data() { return d; },
    save() { try { localStorage.setItem(key, JSON.stringify(d)); } catch (e) { /* */ } },
    /** 하루 한도 세기: daily('ads') → { day, n } */
    daily(k) { const today = dayKey(); let x = d[k]; if (!x || x.day !== today) x = d[k] = { day: today, n: 0 }; return x; },
  };
}

/** 언어 꼬리표 → kit 언어(ko · en) */
export const toKitLang = (s) => { s = String(s || '').toLowerCase(); if (!s) return null; if (s.startsWith('ko') || s === 'koreana') return 'ko'; return 'en'; };
