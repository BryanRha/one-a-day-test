/* gamekit starter · 플랫폼: steam(PC · 맥 · 스팀 덱 — Electron + steamworks.js)
   - 유료 판매 전제: 골드 · 광고 · 인앱 없음 · 소장(owned) = 산 게임이라 늘 참 · 이어하기는 판당 무료 N번(cfg.platforms.steam.cont.free, 기본 1)
   - DLC 자리: cfg.platforms.steam.dlc = { <꾸미기 sku>: <DLC 앱 ID> } → 설치돼 있으면 그 꾸미기가 열림 · 아니면 '스팀 상점' 단추(오버레이)
   - 업적: cfg.achievements[].id → cfg.platforms.steam.achievements[id](스팀 업적 API 이름 · 없으면 id 그대로)
   - 저장: localStorage + 스팀 클라우드(가능하면 Steamworks Remote Storage · 아니면 앱 데이터 폴더 파일) → 시작 때 더 새것
   - 창: 가로 · 크기 바꾸기 · 전체 화면(F11 · Alt+Enter · 설정) · 포커스를 잃거나 스팀 오버레이가 뜨면 판 멈춤 · 첫 화면 Esc/B = 끝낼지 묻기
   - 다리: Electron preload 가 window.gkSteam 을 줌(targets/steam/preload.cjs). 없으면(브라우저 ?platform=steam) 흉내 다리 */
import { basePlatform, ledger, toKitLang } from './base.js';
import { h } from '../dom.js';

/** 브라우저에서 돌 때 쓰는 흉내 다리(같은 꼴) */
function mockBridge(id) {
  const L = ledger(`${id}.steammock`, { ach: {}, cloud: {} });
  const focus = [], overlay = [];
  addEventListener('blur', () => focus.forEach((f) => f(false)));
  addEventListener('focus', () => focus.forEach((f) => f(true)));
  return {
    mock: true,
    info: async () => ({ steam: false, appId: 0, lang: navigator.language, deck: false, mock: true }),
    achieve: async (name) => { L.data.ach[name] = Date.now(); L.save(); return true; },
    cloudRead: async (key) => L.data.cloud[key] || null,
    cloudWrite: async (key, str) => { L.data.cloud[key] = str; L.save(); return true; },
    dlcInstalled: async () => false,
    store: async () => false,
    setFullscreen: async (v) => { try { if (v) await document.documentElement.requestFullscreen(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) { /* 헤드리스 등 */ } return !!document.fullscreenElement; },
    isFullscreen: async () => !!document.fullscreenElement,
    quit: () => { window.__gkQuit = (window.__gkQuit || 0) + 1; },
    onFocus: (f) => focus.push(f),
    onOverlay: (f) => overlay.push(f),
  };
}

export async function create(cfg) {
  const S = (cfg.platforms && cfg.platforms.steam) || {};
  const B = window.gkSteam || mockBridge(cfg.id);
  const info = await B.info().catch(() => ({ steam: false }));
  const P = basePlatform('steam', cfg);
  P.ok = true; P.currency = 'none'; P.test = !info.steam; P.bridge = B; P.info = info;
  P.freeContinues = (S.cont && S.cont.free != null) ? S.cont.free : 1;
  Object.assign(P.caps, { quit: true, fullscreen: true, gamepad: true, achievements: true, cloud: true, dlc: !!S.dlc, share: false, haptics: false, back: false, orientation: 'landscape' });

  /* DLC: 설치 여부를 시작 때 한 번 읽음(스팀이 DLC 설치 · 제거 시 게임을 다시 켜게 함) */
  const dlc = S.dlc || {}, haveDlc = new Set();
  for (const [sku, app] of Object.entries(dlc)) { try { if (app && await B.dlcInstalled(app)) haveDlc.add(sku); } catch (e) { /* */ } }
  const ACH = S.achievements || {};
  const L = ledger(`${cfg.id}.plat`, { ach: {}, best: 0 });

  Object.assign(P, {
    owned: () => true,
    hasItem: (sku) => haveDlc.has(sku),
    storeLink: (sku) => (sku in dlc && !haveDlc.has(sku) ? { label: 'Steam', run: async () => { const ok = await B.store(dlc[sku]); if (!ok && P.K) P.K.ui.toast('스팀 상점(DLC 자리) — 시험 앱이라 열 상품이 없어요'); P.track('dlc_store', { sku }); } } : null),
    async restore(key) {
      try {
        const v = await B.cloudRead(key); if (!v) return;
        let cur = null; try { cur = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { cur = null; }
        if (!cur || (JSON.parse(v).last || 0) > (cur.last || 0)) localStorage.setItem(key, v);
      } catch (e) { console.warn('[gamekit] 스팀 클라우드 읽기 실패', e && e.message); }
    },
    mirror: (key, json) => { B.cloudWrite(key, json).catch(() => {}); },
    achieve(id) {
      if (L.data.ach[id]) return false;
      L.data.ach[id] = Date.now(); L.save();
      B.achieve(ACH[id] || id).catch(() => {});
      /* 진짜 스팀은 오버레이가 알림을 띄움 — 흉내일 때만 토스트 */
      if (!info.steam && P.K) { const a = (cfg.achievements || []).find((x) => x.id === id); P.K.ui.toast(`업적 · ${a ? a.name : id}`, { kind: 'good', ms: 2400 }); }
      P.track('achieve', { id });
      return true;
    },
    async submitScore(score) { if (score > (L.data.best || 0)) { L.data.best = score; L.save(); } return { ok: true, best: L.data.best, local: true }; },
    lang: () => toKitLang(info.lang || navigator.language),
    setFullscreen: (v) => B.setFullscreen(!!v),
    isFullscreen: () => B.isFullscreen(),
    quit: () => { P.track('quit', {}); B.quit(); },
    /* 첫 화면에서 Esc · 게임패드 B = 끝낼지 묻기(PC 게임 관례 — 말없이 꺼지지 않게) */
    rootBack() {
      const K = P.K; if (!K) return false;
      if (K.ui.modals.some((m) => m.card.classList.contains('gk-quitask'))) return true;
      K.ui.modal({ title: K.t('quitAsk'), cls: 'gk-quitask', body: h('p', K.t('quitBody')), actions: [
        /* 기본(주 단추 · 패드 Ⓐ 가 초점 없을 때 누르는 것)은 '계속하기' — 실수로 Ⓐ 한 번에 꺼지지 않게 */
        { label: K.t('quitNo'), kind: 'primary', a: 'quit_no' },
        { label: K.t('quitYes'), kind: 'quiet', a: 'quit_yes', onClick: () => P.quit() }] });
      return true;
    },
  });
  B.onFocus((f) => P.appPause(!f));
  B.onOverlay((on) => P.appPause(!!on));
  Object.defineProperty(P, 'achievements', { get: () => Object.keys(L.data.ach), configurable: true });   /* Object.assign 은 getter 를 값으로 굳혀 버려 따로 */
  return P;
}
