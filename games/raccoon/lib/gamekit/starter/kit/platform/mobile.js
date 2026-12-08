/* gamekit starter · 플랫폼: mobile(구글 플레이 · 앱스토어 — Capacitor)
   - Capacitor 플러그인은 @capacitor/core 의 capacitor.js(번들 없는 전역 · build_target.mjs 가 www 에 넣음)의 registerPlugin 으로 부름
     App(뒤로 가기 · 앱 전환) · Haptics(진동) · Preferences(기기 저장 — 웹뷰 저장이 지워져도 남게) · Share(공유)
   - 결제 · 광고: window.GKStore · window.GKAds 계약(mock.js 머리말)이 있으면 그것, 없으면 흉내(시험 결제 · 시험 광고)
   - 뒤로 가기: 창 닫기 → 판 멈춤 → 결과/꾸미기 → 첫 화면 순서(kit back) · 첫 화면이면 앱을 내림(안드로이드 관례 — 끄지 않음)
   - 앱 전환(홈 · 다른 앱): 판이면 멈춤 창 · 저장 바로 씀
   - Capacitor 밖(브라우저 ?platform=mobile)이면 같은 흐름을 흉내로 */
import { storePlatform } from './store.js';
import { toKitLang } from './base.js';

const cap = () => window.Capacitor || null;
function plugin(name) {
  const C = cap(); if (!C) return null;
  try { if (C.isNativePlatform && !C.isNativePlatform()) return null; } catch (e) { return null; }
  try { return (C.Plugins && C.Plugins[name]) || (C.registerPlugin ? C.registerPlugin(name) : null); } catch (e) { return null; }
}

export async function create(cfg) {
  const C = cap(), native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const os = native && C.getPlatform ? C.getPlatform() : 'web';
  const App = plugin('App'), Haptics = plugin('Haptics'), Prefs = plugin('Preferences'), Share = plugin('Share');
  const storeName = os === 'ios' ? 'App Store' : 'Google Play';
  const P = await storePlatform('mobile', cfg, { storeName, store: window.GKStore, ads: window.GKAds });
  P.native = native; P.os = os;
  Object.assign(P.caps, { back: os === 'android' || !native, haptics: !!Haptics || !!navigator.vibrate, share: !!Share || !!navigator.share, orientation: 'portrait', cloud: false });

  /* 저장: 웹뷰 localStorage 가 OS 정리로 지워질 수 있어 Preferences(안드로이드 SharedPreferences · iOS UserDefaults)에도 둠 → 시작 때 더 새것을 살림 */
  P.restore = async (key) => {
    if (!Prefs) return;
    try {
      const { value } = await Prefs.get({ key });
      if (!value) return;
      let cur = null; try { cur = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { cur = null; }
      const got = JSON.parse(value);
      if (!cur || (got.last || 0) > (cur.last || 0)) localStorage.setItem(key, value);
    } catch (e) { console.warn('[gamekit] 기기 저장 읽기 실패', e && e.message); }
  };
  P.mirror = (key, json) => { if (Prefs) Prefs.set({ key, value: json }).catch(() => {}); };

  P.haptic = (ms = 12) => {
    if (Haptics) { (ms <= 15 ? Haptics.impact({ style: 'LIGHT' }) : Haptics.vibrate({ duration: Math.min(400, ms) })).catch(() => {}); return; }
    if (navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) try { navigator.vibrate(ms); } catch (e) { /* */ }
  };
  if (Share) P.share = async (o) => { try { await Share.share(o); return { ok: true }; } catch (e) { return { ok: false, reason: 'cancel' }; } };
  P.lang = () => toKitLang(navigator.language);

  P.installBack = (back) => {
    if (!App) return;
    App.addListener('backButton', () => { P.lastBack = Date.now(); if (!back()) P.rootBack(); });
  };
  P.rootBack = () => { P.track('app_minimize', {}); if (App && os === 'android') App.minimizeApp().catch(() => {}); return true; };
  if (App) App.addListener('appStateChange', ({ isActive }) => P.appPause(!isActive));
  P.openUrl = (url) => { try { window.open(url, '_blank'); } catch (e) { /* */ } };
  return P;
}
