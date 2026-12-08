/* gamekit starter · 플랫폼 층 — 게임 코드(play.js · main.js)는 어디에 나가는지 모른다. 다른 것은 전부 여기 어댑터가 맡음
   어댑터(같은 꼴 · base.js 의 basePlatform 을 채움):
     oneaday  원어데이 셸 안 · 밖(지금 동작 그대로) — 골드 하나 · oad_bm · 이어하기 골드/광고 · 광고 2배 · 소장 · 뒤로가기 postMessage
     mobile   Capacitor(구글 플레이 · 앱스토어) — 무료 + 인앱 결제 + 광고 · 하드웨어 뒤로 가기 · 앱 전환 멈춤 · 진동 · 공유 · 기기 저장
              결제 · 광고는 '플러그인 자리'(window.GKStore · GKAds 계약) — 없으면 흉내(mock.js)
     steam    Electron + Steamworks(steamworks.js) — 유료 판매(광고 · 골드 없음) · DLC 자리 · 업적 · 스팀 클라우드 · 창 포커스 멈춤 · 전체 화면 · 끝내기
              Electron 밖(브라우저)이면 흉내 다리(steam_mock) 로 같은 흐름
     web      흉내 · 시험용 — 모바일 BM(인앱 · 광고)을 브라우저에서 흉내(봇 · 화면 시험)
   고르는 순서: 주소 ?platform= → window.GK_TARGET(build_target.mjs 가 넣음) → 실행 환경(Capacitor · Electron 다리) → cfg.platform → 'oneaday' */

const Q = new URLSearchParams(location.search);
export const PLATFORMS = ['oneaday', 'mobile', 'steam', 'web'];

export function pickPlatform(cfg = {}) {
  const want = Q.get('platform') || window.GK_TARGET;
  if (PLATFORMS.includes(want)) return want;
  try { if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return 'mobile'; } catch (e) { /* 없음 */ }
  if (window.gkSteam) return 'steam';
  return PLATFORMS.includes(cfg.platform) ? cfg.platform : 'oneaday';
}

/** 어댑터를 불러 만든다 — create(cfg) 는 저장을 되살리는 일(기기 저장 · 클라우드)까지 끝낸 뒤 돌아옴 */
export async function loadPlatform(cfg = {}) {
  const name = pickPlatform(cfg);
  const mod = name === 'oneaday' ? await import('./oneaday.js') : name === 'mobile' ? await import('./mobile.js') : name === 'steam' ? await import('./steam.js') : await import('./web.js');
  const P = await mod.create(cfg);
  window.__gkplatform = P;
  return P;
}
