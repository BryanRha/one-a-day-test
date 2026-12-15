// One a Day 앱 화면: 아래 탭 [홈 · 운세 · 너랑 · MY] (2026-12-03 이름만 바꿈 · 안쪽 이름 today · fortune · neorang · box 그대로 — 예전 이름 오늘 · 점방 · 너랑 · 보관함) + 설정 시트(머리줄 톱니) + 게임 실행(iframe) + 잠금 해제(테스트 광고)
//   2026-10-30 대표 A안 확정 (lab/story-mock/oad.html) — 예전 탭 오늘 · 라이브러리 · 컬렉션 · 설정은 게임 · 보관함 칸 · 설정 시트로 옮김
//   2026-11-04 대표 '오늘 허브'(lab/home-hub/b 4칸 안): 첫 탭 = 오늘 허브(게임 · 점방 · 너랑 카드) + 그 아래 이번 주 게임(달력 · 진열장) — hub.js
import { installGuard } from './guard.js?v=1587d53373';   /* 그림 · 버튼 길게 누르기 메뉴 · 우클릭 · 끌기 막기 (12-09 시트 감성커피 21 · 입력칸 · 운세 결과 글은 예외) — 아래 맨 처음에 켬 */
import * as OS from './onestore.js?v=1587d53373';   /* 원스토어 앱 안이면 SDK 를 불러 초기화 (OS.ready) — 밖에서는 아무것도 안 함 */
import * as PV from './provider.js?v=1587d53373';
import { PLANNED, TEASE, START, NEW_UNTIL } from './catalog.js?v=1587d53373';
import * as R from './rules.js?v=1587d53373';
import * as I from './install.js?v=1587d53373';
import * as T from './track.js?v=1587d53373';
import * as P from './pay.js?v=1587d53373';
import * as A from './account.js?v=1587d53373';
import * as C from './cloud.js?v=1587d53373';
import * as SY from './sync.js?v=1587d53373';   /* 계정 기준 앱 상태 (2026-11-27): 링 · 출석 · 게임 기록 · 하루 열기 · 이용권 · 화면 모드 · (동의하면) 점방 내 정보 */
import * as BM from './bm.js?v=1587d53373';
import * as HUB from './hub.js?v=1587d53373';
import * as TD from './todo.js?v=1587d53373';
import * as NT from './notice.js?v=1587d53373';   /* 12-05 공지 · 이벤트 · 새 소식 알림 창 + 설정 › 알림함 (서버 _lib/notice.js · 운영실 「공지」 탭) */   /* 12-04 첫 경험 개편 B: 오늘의 할 일 · 첫 실행 가이드 (테스트 서버만 · rules.js TODO_ON) */
import * as O from './operator.js?v=1587d53373';
import * as LK from './oslinks.js?v=1587d53373';   /* 원스토어 앱 안 링크 지킴이 (11-28): 새 창 링크가 원스토어 틀을 벗기지 않게 */
import * as RS from './rank.js?v=1587d53373';   /* 공통 랭킹 (2026-11-27): 순위표 · 이름 · 전광판 · 상세 줄 · 점방 대박 · 너랑 많이 본 작품 · 받기 · 오프라인 보관 */
import { ic, coin, ring, ringReset } from './ui.js?v=1587d53373';   /* 2026-11-26 시안 3 피트니스: 선 아이콘 · 골드 동전 · 진행 링 */
/* 원스토어 안(다른 주소가 감쌈)이면 처음부터 '원스토어 모드' (11-27 QA A1 · C4): SDK 준비 전 · 연결 실패 때도 웹 공급자(토스 결제창 · 원어데이 테스트 광고 · 구글 로그인 · 크롬으로 열기)로 가지 않음
   준비가 끝나면 아래 OS.ready 에서 진짜 원스토어 공급자로 바꿈 · 안 되면 이 '기다림' 공급자가 그대로 남아 '다시 연결' 안내만 */
if (OS.looks) PV.use({ name: 'onestore', reward: async () => ({ ok: false, reason: 'off' }), inter: async () => false, canReward: () => false, canInter: () => false, canBuy: () => false, buy: async () => ({ ok: false, reason: 'off', msg: OS.failText() }) });
// 오늘의 운세: 엔진(330KB)은 처음 볼 때만 불러옴
let FT = null; const ft = () => FT ? Promise.resolve(FT) : import('./fortune/fortune.js?v=1587d53373').then(m => (FT = m));
/* 운세 덧붙이기(2026-10-28 과제 F): 오늘의 타로 · 사주 유형 · AI 상담 실험 — 새 파일로 나눠 두고 여기선 연결만 */
let EX = null; const ex = () => EX ? Promise.resolve(EX) : Promise.all([ft(), import('./fortune/tarot.js?v=1587d53373'), import('./fortune/types.js?v=1587d53373'), import('./fortune/chat.js?v=1587d53373'), import('./fortune/oneword-ui.js?v=1587d53373')]).then(([, tarot, types, chat, ow]) => (EX = { tarot, types, chat, ow }));
const XC = () => ({ H, $, ft, R, T, P, A, won, fwon, face, openSheet: fSheet, closeSheet, sdClose, toast, go, paidPage, partnerForm, fortuneForm, shareLink, saveImage, shareBase, shareTo, needLogin, goldOf, gnum, rewardAd: label => PV.reward('app', label).then(x => { if (!x.ok) adFail(x); return x.ok; }) });
/* 「AI 가 본 나, 한 단어」 (2026-11-02 대표 확정 B안 · fortune/oneword-ui.js): 운세 탭 진입 카드 → 겹 화면 · 닫으면 진입 카드만 다시 그림 */
let owF = null;
const owOpen = (from, pair = null) => ex().then(E => E.ow.open({ ...XC(), onClose: () => { const el = $('.owentry'); if (el && tab === 'fortune') el.outerHTML = E.ow.entry(XC(), owF); if (tab === 'today') hubRedraw(); } }, from, pair)).catch(er => { console.error(er); toast('잠시 뒤 다시 열어 주세요'); });
/* 한 단어 모듈만 (홈 카드 · 게임 뒤 띠 — 2026-11-30 · 테스트 서버만): 운세 엔진 없이 오늘 주제 · 받은 단어를 읽음 · 겹 화면은 위 owOpen(ex) 이 엶 */
let OWM = null; const owLoad = () => OWM ? Promise.resolve(OWM) : import('./fortune/oneword-ui.js?v=1587d53373').then(m => (OWM = m));
const owShare = from => owLoad().then(m => m.shareToday(XC(), from)).catch(er => { console.error(er); toast('잠시 뒤 다시 눌러 주세요'); });
/* 공유 링크로 들어온 사람 (2026-11-02): ?type=<유형>[&from=share] · ?from=compat — 첫 화면에서 그 안내를 먼저 띄우고 소개 · 설치 제안은 이번엔 쉼 */
const LAND = (() => { const q = new URLSearchParams(location.search), type = q.get('type'), from = q.get('from'); return type || from === 'share' || from === 'compat' || from === 'oneword' ? { type, from: from || 'link', g: q.get('g') || '', f: /^f\d{3}$/.test(q.get('f') || '') ? q.get('f') : '', sp: q } : null; })();   /* 한 단어 v2(2026-11-03): sp 에 친구 비교 정보(r · d · q · a · g · m) */

installGuard(document);
const $ = s => document.querySelector(s);
const view = $('#view');
const VERSION = '0.99.163';
window.OAD_VERSION = VERSION;
/* 광고 · 결제 공급자 (provider.js): 일반 브라우저 = 원어데이 테스트 광고 · 토스 / 원스토어 안 = 원스토어 광고 · 인앱결제 */
PV.setWeb({ reward: (g, label) => fakeAd(label, true).then(ok => ok ? { ok: true, via: 'test' } : { ok: false, reason: 'cancel' }), inter: (g, label) => fakeAd(label, false).then(() => true) , canReward: () => !R.PROD, canInter: () => !R.PROD });   /* 실서버 웹(원스토어 밖)은 진짜 광고망이 없음 → 광고 단추 없음 · 시험 광고 창으로 공짜로 열리지 않게 (대표 11-28 실서버 제보) */
function adFail(x) { if (x.reason === 'nofill') toast('지금은 볼 수 있는 광고가 없어요 · 잠시 뒤 다시 해 주세요'); else if (x.reason === 'timeout') toast('광고 확인이 늦어지고 있어요 · 잠시 뒤 다시 해 주세요'); else if (x.reason === 'limit') toast('오늘은 여기까지 볼 수 있어요'); else if (x.reason !== 'cancel') toast('광고를 불러오지 못했어요'); }
let tab = 'today', timer = null, boxSeg = 'game';   /* tab: 'today'(오늘 허브 + 게임) · 'fortune'(점방) · 'neorang' · 'box' — boxSeg: 보관함 안 칸 'game' · 'coll' · 'mem' */

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const fmtDate = d => `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
const fmtKey = k => { const [, m, d] = k.split('-').map(Number); return `${m}월 ${d}일`; };
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [s / 3600, (s % 3600) / 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'); };
const G = id => R.GAMES[id];
/* PC 판별: 마우스(정밀 포인터)이고 폰 · 앱 속 브라우저가 아님 (화면 배치 · 설치 문구 · 게임 창 높이에 씀) */
const isPC = () => !I.env.inApp && !I.env.ios && !I.env.android && (matchMedia('(pointer:fine)').matches || innerWidth >= 1200);
const KB = 'tabindex="0" role="button"';   /* div 로 만든 눌리는 것: Tab 으로 가고 Enter · Space 로 누름 */

/* 옛 메인 A/B 실험 주소 ?home=a|b 는 지움 (2026-11-04 오늘 허브로 바로 전환 · 실험 끝) */
{ const u = new URL(location.href); if (u.searchParams.has('home')) { u.searchParams.delete('home'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } }
/* 표지 · 아이콘은 webp 먼저 (빌드가 covers/*.webp · *_600.webp 를 만듦) — 빌드가 못 만든 게임(window.OAD_PNG)은 png · 그래도 못 읽으면 아래에서 png 로 */
const NOWEBP = new Set(Array.isArray(window.OAD_PNG) ? window.OAD_PNG : []);
const webp = (src, w) => { if (!src || !/\.png$/.test(src)) return src; const stem = src.replace(/^.*\//, '').replace(/(_icon)?\.png$/, ''); return NOWEBP.has(stem) ? src : src.replace(/\.png$/, w ? `_${w}.webp` : '.webp'); };
document.addEventListener('error', e => { const el = e.target; if (!el || el.tagName !== 'IMG' || !el.dataset.png || el.src.endsWith('.png')) return; const pic = el.closest('picture'); if (pic) pic.querySelectorAll('source').forEach(x => x.remove()); el.src = el.dataset.png; }, true);
const img = (src, w, extra = '') => `<img src="${webp(src, w)}" data-png="${src}" alt="" ${extra}>`;

/* 원스토어 광고 뒤 소리 되살리기 (대표 11-28 실서버 제보 「광고 보상 받고 오면 소리가 안 나요」): 광고가 폰의 소리를 가져갔다 돌려줄 때 안드로이드 웹뷰는
   게임 iframe 에 '가려짐' 신호를 주지 않아 게임 소리 엔진이 멈춘 채 남음 → 광고가 끝나면 열린 게임 · 너랑 iframe 에 가려짐 → 보임 신호를 한 번 흉내 냄
   (게임들은 visibilitychange 로 소리를 끊고 다시 켬 — 끊었다 켜야 소리를 다시 가져옴) · 같은 주소 iframe 만 · 흉내 값은 바로 지워 원래대로 */
function kickAudio() {
  document.querySelectorAll('iframe').forEach(f => {
    let d; try { d = f.contentDocument; } catch { return; } if (!d || !d.defaultView) return;
    const fake = (h) => { try { Object.defineProperty(d, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(d, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') }); d.dispatchEvent(new Event('visibilitychange')); } catch { /* */ } };
    fake(true); setTimeout(() => { fake(false); try { delete d.hidden; delete d.visibilityState; } catch { /* */ } }, 200);
    setTimeout(() => { try { const w = d.defaultView, h = w.__oadOS || w.__oadSnd; if (h && h.kick) h.kick('ad'); } catch { /* */ } }, 400);   /* 손잡이(oshook → sndguard)가 소리 엔진을 직접 끊었다 켬 — '켜짐'인데 무음인 경우(룬다이스) */
  });
}
/* 게임 소리 되살리기 기록 (12-15 소리 끊김 제보 · shell/sndguard.js · oshook.js 가 부름): 어떤 까닭(stall 시간 멈춤 · state 엔진 꺼짐 · device 장치 바뀜 · idle_touch · os_mute 등)으로
   되살렸는지 운영실 기록 snd_revive{reason, game, n} — 같은 게임 · 같은 까닭은 한 판에 한 번만 (기록이 넘치지 않게) */
const sndSeen = new Set();
window.__oadSndNote = (why, n) => { try { if (!playing || !/^[a-z_]{2,16}$/.test(String(why))) return; const k = `${playing.t}:${why}`; if (sndSeen.has(k)) return; sndSeen.add(k); T.track('snd_revive', { reason: why, game: playing.id, n: Number(n) || 0 }); } catch { /* */ } };
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 1800); }
LK.start(toast);

// ── 탭 ─────────────────────────────────────────────
const RENDER = { today: renderToday, fortune: renderFortune, neorang: renderNeorang, box: renderBox };
/* 주소 (탭을 바꾸면 지금 기록 칸의 주소만 바꿈 — 새로 고침 · 새 버전 자동 새로 고침에도 그 탭 그대로)
   (없음) · #today 오늘 허브 · #game 오늘 허브의 게임 칸(이번 주 게임)으로 내려감 · #fortune 점방 · #neorang · #box · #box/collection · #box/memory
   옛 주소: #home → 오늘 · #library → 보관함 게임 칸 · #collection → 보관함 컬렉션 칸 · #settings → 오늘 + 설정 시트 */
const ROUTE = { '': ['today'], today: ['today'], home: ['today'], game: ['today', 'games'], fortune: ['fortune'], neorang: ['neorang'], box: ['box'], library: ['box', 'game', 0, 1], collection: ['box', 'coll', 0, 1], settings: ['today', '', 1] };
function parseRoute(h) {
  const [a, b] = String(h || '').replace(/^#\/?/, '').split('/'), r = ROUTE[a]; if (!r) return null;
  const seg = r[0] !== 'box' ? '' : r[1] || ({ collection: 'coll', coll: 'coll', memory: 'mem', mem: 'mem' })[b] || 'game';
  return { tab: r[0], seg, settings: !!r[2], moved: !!r[3], games: r[1] === 'games' };
}
/* 오늘 허브 아래 '이번 주 게임' 칸으로 내려가기 (#game · 허브 '내일 0시' 칸) */
const toGames = (smooth) => { const el = $('#hgames'); if (!el) return; const top = el.getBoundingClientRect().top + scrollY - (isPC() && innerWidth >= 960 ? (tabsEl.getBoundingClientRect().height + 8) : 8); window.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' }); };
const hashOf = (t, seg) => t === 'today' ? '' : t === 'box' ? '#box' + ({ coll: '/collection', mem: '/memory' }[seg] || '') : '#' + t;
/* 구글 로그인에서 돌아온 주소(#access_token=… · #error=…)는 계정 모듈이 읽을 때까지 그대로 둠 — 탭 주소로 덮어쓰면 로그인이 사라짐 (2026-11-16 실서버 첫 로그인에서 발견) */
const authHash = () => /[#&](access_token|error|error_description)=/.test(location.hash || '');
function setHash() { if (authHash()) return; const h = hashOf(tab, boxSeg); if ((location.hash || '') === h) return; try { history.replaceState(history.state, '', location.pathname + location.search + h); } catch { /* */ } }
/* 저장된 마지막 탭 값 옮기기: 예전 셸은 탭을 저장하지 않았지만 'oad_tab' 에 옛 이름이 남아 있으면 새 이름으로 */
try { const v = localStorage.getItem('oad_tab'), r = v && parseRoute(v); if (v && r && hashOf(r.tab, r.seg) !== v) localStorage.setItem('oad_tab', hashOf(r.tab, r.seg) || '#game'); } catch { /* */ }
function go(t, via, seg) {
  if (t === 'settings') return openSettings();   /* 옛 '설정 탭' 부르기 → 설정 시트 */
  if (t === 'library' || t === 'collection') { seg = t === 'collection' ? 'coll' : 'game'; t = 'box'; }
  if (!RENDER[t]) t = 'today';
  if (via !== 'back' && via !== 'oneword' && via !== 'open' && !tbSkip && player.hidden && t !== tab) {   /* open: 앱을 처음 열 때(새로 고침 — 지금 칸 그대로) */   /* 탭을 옮길 때: 이 탭에 쌓인 칸(시트 · 접어 둔 단계 · 한 단어 · 너랑 시안 안 · 받침)을 먼저 한 번에 되돌림 (탭 뒤로가기 아래 설명) */
    if (eatN) { eatGo = [t, via, seg]; return; }   /* 앱이 되돌리는 중: 지금 칸 번호(lvl)는 아직 옛 칸 → 그대로 세면 한 칸 더 되돌려 셸 밖으로 나감(2026-11-30 느린 되돌리기 시험) · 다 도착한 뒤 옮김 */
    const goal = tab === 'today' ? tabLvl : t === 'today' ? (tbPushed ? tbLvl - 1 : tabLvl) : tbBase() || tabLvl, sp = spare && tab === 'today' ? 1 : 0;   /* 게임 탭의 막 닫은 시트 칸은 받침 칸으로 다시 씀 */
    const k = (tab === 'neorang' ? nrDepth() : 0) + Math.max(0, lvl() - goal - sp);
    if (k > 0) { layersOff(); return tbLeave(k, t, via, seg); }
  }
  if (t !== tab && via !== 'back' && via !== 'oneword') layersOff(true);
  if (t === 'neorang' && tab === 'neorang' && $('#nrframe')) return;   /* 너랑 시안은 다시 그리지 않음 (안에서 보던 화면 유지) */
  const re = !via && t === tab && t === 'today' && HM.live;   /* 같은 메인을 다시 그리기만(설치 가능 · 로그인 반영 등) = 노출 기록은 이어 감 */
  if (!re) HM.live = false;
  if (t === 'box' && seg) boxSeg = seg;
  if (tab !== t) T.track('tab', { tab: t, ...(t === 'box' ? { what: boxSeg } : {}) });
  if (tab !== t) document.querySelectorAll('.tabtip').forEach(x => x.remove());   /* 탭을 옮기면 안내 말풍선은 닫음 (자리가 바뀜) */
  const from = tab; tab = t; document.body.dataset.tab = t;   /* PC 넓은 화면은 '오늘'만 넓힘 (app.css) */
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === t); if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  clearInterval(timer);
  if (t === 'today') { tbPushed = false; tbNeed = false; unwatchTab(); } else if (!tbPushed) tbEnter(); else if (!tcw) watchTab();
  if (from !== t) tabLvl = tbPushed ? tbLvl : lvl() - (spare ? 1 : 0);   /* 이 탭 맨 아래 칸 (탭을 옮길 때 여기까지 되돌림) */
  FVIA = via || '';
  if (t !== 'today') R.checkIn();   /* 🔥 출석은 어느 탭으로 들어와도 (오늘 탭은 그리면서 함) */
  if (from !== t) ringReset();   /* 링은 탭에 새로 들어올 때만 0부터 차오름 · 같은 탭을 다시 그리면(로그인 · 설치 가능 · 늦게 온 값) 이어서 (ui.js ring) */
  view.innerHTML = RENDER[t]();
  if (from !== t) view.firstElementChild?.classList.add('fadein');   /* 등장 흐림도 탭에 들어올 때만 (같은 탭 다시 그리기에서 되풀이 안 함) */
  window.scrollTo(0, 0); onScroll();
  setHash(); tabDot();
  if (t === 'neorang') nrSetup();
  if (via === 'oneword') { hpush({ nrw: 1 }); watchTab(); }   /* 한 단어에서 너랑으로: 그 위에 한 칸 → 너랑에서 뒤로가기 = 한 단어(재하 미리보기)로 */
  if (t === 'today') { tick(); timer = setInterval(tick, 1000); hubLoad(); hubEnter(via || 're', re); if (via !== 'game') setTimeout(maybeOffer, 900); RS.tickerMount(); }
  if (t === 'today' || t === 'fortune' || t === 'neorang') RS.warm(rankRedraw);
}
/* 순위 값이 늦게 오면 그 자리만 다시: 홈 전광판 · 점방 대박 줄 · 너랑 많이 본 작품 줄 */
function rankRedraw() {
  if (tab === 'today') { const el = $('#rkTicker'); if (el && !RS.tickerRefresh()) { const x = document.createElement('div'); x.innerHTML = RS.tickerHTML(); el.replaceWith(x.firstElementChild); RS.tickerMount(); } }   /* 카드가 이미 돌고 있으면 그 자리에서 값만 (보던 장 그대로) */
  if (tab === 'fortune') { const el = $('.rk-luckslot'); if (el) el.innerHTML = RS.luckHTML(); }
  if (tab === 'neorang') nrBar();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.tab, 'tab'));
/* 탭 바 높이 → 너랑 시안 칸 크기 (PC 넓은 창은 위쪽 메뉴) */
const tabsEl = $('#tabs');
const tabH = () => { const r = tabsEl.getBoundingClientRect(); document.documentElement.style.setProperty('--tabh', Math.round(r.height) + 'px'); };
addEventListener('resize', tabH); tabH();
/* 탭 바뀜 안내 (첫 주 한 번): 예전부터 쓰던 사람에게 '라이브러리와 컬렉션은 보관함으로 옮겼어요' 말풍선 — 보관함 탭 위 · 누르면 보관함으로
   처음 본 날부터 7일 안에 한 번만 · 새로 온 사람(만난 게임 없음)은 띄우지 않음 · 옛 주소(#library · #collection)로 오면 그 자리에서 */
function moveNote(force) {
  let v = null; try { v = JSON.parse(localStorage.getItem('oad_tabs4') || 'null'); } catch { /* */ }
  const k = R.keyOf(new Date()), old = Object.keys(R.state().library || {}).length > 0;
  if (!v) { v = { at: k, shown: old ? 0 : 1 }; try { localStorage.setItem('oad_tabs4', JSON.stringify(v)); } catch { /* */ } }
  if ((v.shown && !force) || (force && v.shown === 2) || (new Date(k) - new Date(v.at)) / 864e5 >= 7 || !player.hidden || $('.tabtip')) return;
  v.shown = 2; try { localStorage.setItem('oad_tabs4', JSON.stringify(v)); } catch { /* */ }
  const el = document.createElement('div'); el.className = 'tabtip'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>📦 라이브러리와 컬렉션은 <b>MY</b>로 옮겼어요</span><button type="button">확인</button>`;
  const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); };
  el.onclick = e => { bye(); if (!e.target.closest('button') && tab !== 'box') go('box', 'tab'); };
  document.body.append(el); setTimeout(bye, 9000);
  /* 꼬리가 보관함 탭을 가리키게 (폰 아래 탭 · PC 위쪽 메뉴 모두) */
  const b = tabsEl.querySelector('[data-tab="box"]').getBoundingClientRect(), cx = b.left + b.width / 2;
  el.style.right = Math.max(10, Math.round(innerWidth - cx - 51)) + 'px';
}
/* 너랑 탭의 '새것' 점: 한 번 들어가 보면 사라짐 · 그 뒤로는 새 화가 열려 안 읽었거나 점심 쪽지가 왔을 때 (오늘 허브와 같은 셈 · hub.js nrDot) */
function tabDot() { let seen = false; try { seen = localStorage.getItem('oad_nr_seen') === '1'; if (tab === 'neorang' && !seen) { localStorage.setItem('oad_nr_seen', '1'); seen = true; } } catch { /* */ }
  let news = false; if (seen && tab !== 'neorang' && !R.NR_OFF) try { news = HUB.nrDot(hubX()); } catch { /* */ }
  const b = tabsEl.querySelector('[data-tab="neorang"]'); if (b) b.classList.toggle('dot', !seen || news); }

/* 머리줄 오른쪽 (2026-11-26 시안 3): 골드 알약(로그인했을 때) · 내 정보(= 설정 시트 · 계정이 맨 위) · 예전 톱니는 사람 아이콘으로 */
const gearBtn = () => `<button class="u-avatar u-press" data-settings aria-label="내 정보 · 설정">${ic('person')}</button>`;
/* 이용 방법 (2026-12-03 첫 플레이 감상 A): 진열장 아래 글자 링크 대신 머리줄 오른쪽 위 ? — 어느 탭에서나 언제든 */
const helpBtn = () => `<button class="u-avatar u-help u-press" type="button" data-intro aria-label="이용 방법">${ic('help')}</button>`;
const goldChip = () => A.current() ? `<button class="u-gp u-press goldchip" data-shop aria-label="내 골드 ${gnum(goldOf())}">${coin(16)}<b class="u-num">${gnum(goldOf())}</b></button>` : '';
/* 머리줄: 게임 탭 = 로고 · 연속 · 톱니(시안 01) · 다른 탭 = 제목 · 골드 · 톱니(시안 02 · 04) — 설정은 톱니 → 시트 */
/* 2026-11-26 시안 3: 큰 제목(위에 작은 설명) + 오른쪽 골드 · 내 정보 → 스크롤하면 위에 작은 머리줄(.u-navbar · body.scrolled) */
function header(title, cap = '') {
  return `<div class="u-navbar" aria-hidden="true">${title}</div><header class="u-large top"><div><div class="t-cap">${cap}</div><h1 class="t-large">${title}</h1></div><span class="tchips u-hr">${goldChip()}${helpBtn()}${gearBtn()}</span></header>`;
}
/* 큰 제목이 접히는 때: 44px 넘게 내리면 (오늘 · 보관함) */
const onScroll = () => document.body.classList.toggle('scrolled', (tab === 'today' || tab === 'box') && window.scrollY > 44);
addEventListener('scroll', onScroll, { passive: true });
/* 누름 반응: 눌리면 살짝 작아지고 떼면 스프링으로 (.u-press · CSS) · ?still=1 = 움직임 끔(화면 비교 캡처용) */
document.addEventListener('pointerdown', e => { const t = e.target.closest && e.target.closest('.u-press'); if (t) t.classList.add('down'); }, { passive: true });
['pointerup', 'pointercancel', 'pointerleave'].forEach(k => document.addEventListener(k, () => document.querySelectorAll('.u-press.down').forEach(x => x.classList.remove('down')), true));
if (new URLSearchParams(location.search).has('still')) document.documentElement.classList.add('still');

// ── 오늘 (2026-11-26 대표 "3 피트니스" · 시안 lab/ui-apple/3): 큰 제목 '오늘' → 오늘 허브(hub.js — 링 · 연속 기록 · 다음 할 일 · 이번 주 · 내일) → 설치 띠 → 게임 진열장
//   예전 '이번 주 게임'(달력 · 오늘의 게임 큰 카드 · 내일 예고 · 만난 게임 줄)은 허브의 다음 할 일 · 이번 주 링 · 내일도 여기서 · 보관함 기록으로 옮김 — 진열장(잠긴 게임 → 상세)은 그대로
const hubX = () => ({ R, G, webp, fmtDate, PROD: R.PROD, NR_OFF: R.NR_OFF, FT: () => FT, ft, OW: () => OWM, owLoad, bought: boughtFn, isNew: homeSt() === 'new' && !(JSON.parse(localStorage.getItem('nr_v2') || localStorage.getItem('nr_v1') || '{}') || {}).onboarded,
  gold: A.current() ? goldOf() : null, first: !!(A.current() && A.current().first) || !A.current(), nrAd: !R.BM_OFF && (PV.store() ? PV.canReward('neorang') : !R.PROD), fill: !!(R.fillable() && PV.canReward()),
  todo: R.TODO_ON, TD, A, cfg: () => payCfg, adOn: () => PV.canReward('app') });
/* 늦게 온 값(운세 엔진 · 너랑 작품 · 서버 home)으로 허브 덩어리만 다시 그림 — 스크롤 · 아래 게임 칸은 그대로 */
let hubLast = '';
/* 링 애니메이션 표시(진행 중 지연 · 멈춤)만 다른 것은 같은 화면으로 봄 → 다시 그리지 않음 (대표 11-26 '링이 두 번 움직여') */
const hubNorm = h => h.replace(/;animation-delay:-?\d+ms/g, '').replace(/class="u-rf[^"]*"/g, 'class="u-rf"');
let hub2Last = '';
const hub2Redraw = () => { const el = $('#hub2'); if (!el || tab !== 'today') return; let h = ''; try { h = HUB.html2(hubX()); } catch (er) { console.error(er); return; } if (hubNorm(h) === hubNorm(hub2Last)) return; hub2Last = h; const x = document.createElement('div'); x.innerHTML = h; el.replaceWith(x.firstElementChild); };   /* 12-04: 진열장 아래 덩어리 */
const hubRedraw = () => { const el = $('#hub'); if (!el || tab !== 'today') return; hub2Redraw(); let h = ''; try { h = HUB.html(hubX()); } catch (er) { console.error(er); return; } if (hubNorm(h) === hubNorm(hubLast)) return; hubLast = h; const x = document.createElement('div'); x.innerHTML = h; el.replaceWith(x.firstElementChild); tick(); tabDot(); };
const hubHTML = () => { try { return (hubLast = HUB.html(hubX())); } catch (er) { console.error(er); return '<div class="u-hub" id="hub"></div>'; } };
const hub2HTML = () => { try { return (hub2Last = HUB.html2(hubX())); } catch (er) { console.error(er); return ''; } };
const hubLoad = () => { try { HUB.load(hubX(), hubRedraw); TD.load(hubX(), hubRedraw); } catch (er) { console.error(er); } };
function renderToday() {
  R.checkIn();   /* 들어오기만 해도 출석 */
  const games = R.DAILY.length ? `<section class="u-games" id="hgames" data-blk="games">
    <div class="u-sh"><h3 class="t-title">게임 진열장</h3><span class="t-sub">${R.DAILY.length}개 · ${R.RULES.openAll ? '모두 무료 · 언제든' : '돌아오는 날엔 무료'}</span></div>
    ${shelf()}
    <p class="u-foot" data-blk="howto">아이콘을 누르면 바로 시작 · <i class="u-ii">${ic('info')}</i> 는 게임 설명</p>
  </section>` : '';
  /* 12-04 B 첫 화면 줄이기: 오늘의 할 일 · 오늘의 운세(허브 위) → 진열장(+콜라보 · 처음이라면 3개) → 나머지(허브 아래 덩어리 · 설치 띠) */
  if (R.TODO_ON) return `<div class="today u-today">${header('홈', fmtDate(R.now()))}<div class="u-page">${RS.tickerHTML()}${hubHTML()}${brandStrip()}${starters()}${games}${hub2HTML()}${installBanner()}${siteFoot()}</div></div>`;
  return `<div class="today u-today">${header('홈', fmtDate(R.now()))}<div class="u-page">${RS.tickerHTML()}${brandStrip()}${hubHTML()}${installBanner()}${starters()}${games}${siteFoot()}</div></div>`;
}
/* 2026-12-03 첫 플레이 감상 A (team/dev/tasks/261203-oad-first-play) ───────────────
   게임 꼬리표: 난이도 · 한 판 시간 (catalog.js level · time) — 장르 · 난이도가 제각각이라 처음 고르기 어렵다는 감상 */
const gameTag = g => [g.level, g.time].filter(Boolean).join(' · ');
/* 진열장 · 추천 줄 · 브랜드관 공통: 할 수 있는 게임 = 누르면 바로 시작 · 잠긴 게임 = 상세(오늘 하려면) — 잠금 규칙은 그대로(C 결정 대기) */
const tapAttr = gid => R.canPlay(gid) ? `data-play="${gid}"` : `data-open="${gid}"`;
const infoBtn = (gid, title) => `<button class="u-gi-i" type="button" data-open="${gid}" aria-label="${title} 설명 보기">${ic('info')}</button>`;
/* 콜라보 브랜드관: 홈 위쪽에 늘 (진열장 순서 · 잠김과 상관없이) */
function brandStrip() {
  if (!R.BRAND.length) return '';
  const row = R.BRAND.map(gid => { const g = G(gid); return `<div class="u-bs u-press" ${tapAttr(gid)} data-from="home_brand" ${KB} aria-label="${g.title} · 콜라보"><div class="im">${img(g.icon, 0, 'loading="lazy"')}</div><span class="u-lt"><b>${g.title}</b><small>${g.genre} · ${gameTag(g)}</small></span>${infoBtn(gid, g.title)}</div>`; }).join('');
  return `<section class="u-brand" data-blk="brand"><div class="u-sh"><h3 class="t-title">콜라보 브랜드관</h3><span class="t-sub">브랜드와 함께 만든 게임</span></div><div class="u-card u-bsrow">${row}</div></section>`;
}
/* 처음이라면 이 3개: 쉽고 짧은 게임 (catalog.js START · 실서버에 없는 게임은 빠짐 · 지금 할 수 있는 게임 먼저) */
function starters() {
  const ids = START.filter(id => R.DAILY.includes(id) && G(id)).sort((a, b) => R.canPlay(b) - R.canPlay(a)).slice(0, 3);
  if (ids.length < 2) return '';
  const tiles = ids.map(gid => { const g = G(gid); return `<div class="u-st u-press" ${tapAttr(gid)} data-from="home_start" ${KB} aria-label="${g.title} · ${gameTag(g)}"><div class="im">${img(g.icon, 0, 'loading="lazy"')}</div><span class="u-lt"><b>${g.title}</b><small>${g.genre}</small><em>${gameTag(g)}</em></span>${infoBtn(gid, g.title)}</div>`; }).join('');
  return `<section class="u-start" data-blk="start"><div class="u-sh"><h3 class="t-title">처음이라면 이 3개</h3><span class="t-sub">쉽고 한 판이 짧아요</span></div><div class="u-card u-strow">${tiles}</div></section>`;
}
/* 맨 아래 회사 정보 · copyright (operator.js 한 곳 — 값이 아직 없으면 '등록 예정' 자리만 · 대표가 서버 환경변수로 채움) */
const siteFoot = () => `<footer class="u-site bizfoot" data-blk="foot">${O.footerHTML()}<p class="opcopy">© ${new Date().getFullYear()} ${esc(O.current().name)} · One a Day. All rights reserved.</p></footer>`;
/* 새 게임 표시 (catalog.js NEW_UNTIL · 날짜까지 진열장 아이콘에 NEW — 12-05 플립사이드 실서버 새로 오픈) */
const isNew = gid => !!NEW_UNTIL[gid] && Date.now() < Date.parse(NEW_UNTIL[gid]);
/* 게임 진열장: 오늘 → 내일 → 다시 돌아오는 순서 · 잠김 = 'D-n 무료'(누르면 상세 · 광고 · 골드) · 아직 공개 전 = ? (목록에서 내린 게임은 DAILY 에 없어 자동 제외) */
function shelf() {
  const n = R.DAILY.length, di = R.dayIndex(), ids = [];
  for (let k = 0; k < n; k++) ids.push(R.gameOn(di + k));
  const tiles = ids.map((gid, k) => {
    const g = G(gid), a = R.access(gid);
    if (k > 0 && !R.isReleased(gid)) return `<div class="u-gt u-press" data-wk="${gid}" data-off="${k}" ${KB} aria-label="${k === 1 ? '내일' : k + '일 뒤'} 공개 · ${g.genre}"><div class="im">${img(g.icon, 0, 'loading="lazy" class="blur"')}<span class="q">?</span></div><b>${k === 1 ? '내일 공개' : `D-${k} 공개`}</b><small>${g.genre}</small></div>`;
    const lab = { today: ['today', R.DOUBLE ? '오늘 · 보상 2배' : R.FREE_PLAY ? '오늘의 게임' : '오늘 무료'], owned: ['open', '소장'], unlocked: ['open', '오늘 열림'], free: ['open', R.FREE_PLAY ? '무료' : '자유 플레이'] }[a] || ['ad', `D-${k} 무료`];   /* 12-04 F1: 전부 열림 → '무료' · 오늘의 게임은 오늘의 할 일 보상 2배 */
    /* 2026-12-03: 할 수 있으면 아이콘을 누르는 즉시 시작 · 설명은 오른쪽 위 작은 ⓘ · 이름 아래 난이도 · 한 판 시간 */
    return `<div class="u-gt u-press" ${tapAttr(gid)} data-from="home_shelf" ${KB} aria-label="${g.title} · ${lab[1]} · ${gameTag(g)}"><div class="im">${img(g.icon, 0, 'loading="lazy"')}${a === 'owned' ? `<i class="u-own">${ic('cloud')}</i>` : ''}${a === 'today' ? '<i class="u-tdm"></i>' : ''}${R.isBrand(gid) ? '<span class="u-collab">콜라보</span>' : isNew(gid) ? '<span class="u-collab u-new">NEW</span>' : ''}</div>${infoBtn(gid, g.title)}<b>${g.title}</b><small class="${lab[0]}">${lab[1]}</small><small class="u-tag">${gameTag(g)}</small></div>`;
  });
  return `<section class="u-card u-shelf" data-blk="shelf">${tiles.join('')}</section>`;
}
// ── 오늘 허브 기록 (2026-11-04): hub_view(열 때 한 번 · 세 카드 상태) · hub_card{svc, state}(카드 누름) · 설치 노출 — 옛 메인 실험 기록(home_view · blk_* · home_depth · home_perf)은 끝냄 ──
const HM = { live: false, via: '', t: 0, nth: 0 };
const tabsH = () => { const tb = $('#tabs'); const r = tb && tb.getBoundingClientRect(); return r && r.top > innerHeight / 2 ? r.height : 0; };
function homeSt() {
  const s = R.state();
  if (Object.values(s.owned).some(Boolean)) return 'own';
  try { if (P.myReceipts().length) return 'pay'; if (localStorage.getItem('oad_fortune_me')) return 'fort'; } catch { /* */ }
  return Object.keys(s.library).length ? 'ret' : 'new';
}
function hubEnter(via, re) {
  if (re) return;
  HM.live = true; HM.via = via; HM.t = performance.now();
  let x = {}; try { const S = HUB.states(hubX()); x = { gs: S.g.st, fs: S.f.st, ns: S.n.st, n: [S.g, S.f, S.n].filter(v => v.done).length }; } catch { /* */ }
  const bottom = innerHeight - tabsH(), fold = [...view.querySelectorAll('[data-hub]')].filter(el => { const r = el.getBoundingClientRect(); return r.height && r.top < bottom && r.bottom > 0; }).map(el => el.dataset.hub).join(',');
  T.track('hub_view', { via, st: homeSt(), h: R.now().getHours(), fold, vh: innerHeight, ...x });
  /* 설치 노출: 오늘 화면에 보인 설치 버튼(배너 · 내일 칸)마다 한 번 */
  const how = I.how();
  new Set([...view.querySelectorAll('[data-install],[data-ext]')].map(b => { const k = b.closest('[data-blk]'); return k ? k.dataset.blk : 'home'; }).map(b => b === 'install' ? 'banner' : b)).forEach(where => T.track('install_view', { where, how, br: I.env.br, osv: I.env.osv }));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') HM.live = false; else if (tab === 'today' && player.hidden && !HM.live && view.querySelector('.today')) { hubLoad(); hubEnter('resume'); } });
/* 허브 카드 누르기: 게임 = 바로 플레이(data-play) · 점방 = 점방 탭(버튼이 훅이면 그 풀이) · 너랑 = 너랑 탭(그 작품 · 화로 바로) · '내일 0시' = 아래 게임 칸 */
let nrDeep = '', nrVia = '';   /* nrVia: 너랑에 들어온 길 (너랑 이용 기록 nr_open 의 via · 2026-11-05 운영실 지표) */
function hubTap(el, t) {
  const svc = el.dataset.hub, st = el.dataset.hst || '';
  T.track('hub_card', { svc, state: st });
  if (svc === 'ow') return t.closest('[data-ow-share]') ? owShare('home') : owOpen('home');   /* 오늘의 한 단어 (홈 카드 · 테스트 서버만) */
  if (svc === 'tk') return toGames(true);   /* 하루 열기권 → 진열장(잠긴 게임을 골라 씀) */
  if (svc === 'game' || svc === 'tmr_game') { if (el.dataset.hgo) return toGames(true); if (!el.dataset.play) toGames(true); return 'play'; }
  if (svc === 'fort' || svc === 'tmr_fort') { if (t.closest('[data-paid]')) return 'paid'; FFROM = 'hub'; return go('fortune', 'tab'); }   /* tmr_fort: 게임이 아직 없는 실서버의 '내일 0시 · 점방' 칸 */
  if (svc === 'nr' || svc === 'lunch' || svc === 'tmr_nr') { if (!R.NR_OFF && el.dataset.nr) nrDeep = el.dataset.nr; nrVia = 'hub'; return go('neorang', 'tab'); }
}
document.addEventListener('click', e => { const el = e.target.closest('[data-hub]'); if (el && view.contains(el) && player.hidden) hubTap(el, e.target); });
/* 어디서 눌렀나 (game_start · fortune_view · paid_click · paywall_view 의 from) */
let PFROM = '', FFROM = '', FVIA = '';   /* FVIA: 지금 그린 탭이 어떻게 열렸나 (운세 노출 기록은 다시 그리기 말고 열 때만) */
// ── 오늘의 운세 ─────────────────────────────────────
const CITIES = [['서울', 126.98], ['인천', 126.7], ['경기', 127.0], ['강원', 128.2], ['대전·충청', 127.4], ['대구·경북', 128.6], ['부산·울산·경남', 129.1], ['광주·전라', 126.9], ['제주', 126.5], ['해외·모름', 0]];
const CH = ['heukryeon', 'geumdan', 'danjoe', 'hoegwi', 'tusim'];
const won = n => n.toLocaleString('ko-KR') + '원';
/* 원스토어 안 원화 표시 = 손님 결제가(부가세 포함 · 서버 상품표 OS.products — 원스토어 기본가격 × 1.1 · 11-26 대표 B안) · 그 밖(웹 · 토스)은 원래 가격 그대로
   shown(원스토어 상품 ID, 웹 가격[, 기본가격]) · 운세도 원스토어 기본가격 = 웹 가격(19,900 → 결제가 21,890 · 11-29 대표 '콘솔에 맞춰 앱에서') */
const shown = (pid, web, base = web) => (PV.store() ? OS.paidPrice(pid, base) : web);
const fprice = (id, web) => shown('oad_fortune_' + id, web);   /* 원스토어 기본가격 = 웹 가격 그대로(11-29 대표 · 서버 FORTUNE_BASE) → 결제가 = 웹 × 1.1 */
/* 12-04 F3 (rules.js GOLD_FORT): 점방 유료 풀이는 골드만 · 값은 서버 gold.js FORT_GOLD(/api/pay/config fort) → 가격 글자가 전부 'N골드'로 바뀜 · 원화 결제 버튼은 골드 쓰기로 감
   서버 값이 오기 전에는 같은 임시 표(FORT_GOLD0) — 서버 표와 같게 둠
   12-09 채널별(대표 "원스토어는 골드만" · "oneaday는 원화"): 골드만인지는 FG() 한 곳 = rules.js fortGold(원스토어 안이면 골드 · 웹은 결제가 켜져 있을 때만 원화)
   서버에도 채널을 알림(CHN — 테스트 서버는 한 배포가 두 채널을 받으므로 · 실서버는 배포 채널 OAD_CHANNEL 이 이김) */
const FG = () => R.fortGold(PV.store(), payCfg);
const CHN = () => (PV.store() ? 'onestore' : 'web');
const FORT_GOLD0 = { monthly: 190, exam: 190, wealth: 490, newyear: 690, compat: 690, reunion: 690, inner: 690, cheating: 890, forbidden: 890, after: 990, pack: 1290 };
const fgold = (id, web) => (FG() ? ((payCfg.fort && payCfg.fort[id]) || FORT_GOLD0[id] || Math.round((web || 0) / 10)) : Math.round((web || 0) / 10));
const fwon = (id, web) => (FG() ? `${gnum(fgold(id, web))}골드` : won(fprice(id, web)));
// ── 골드 상점 (1골드 = 10원 · 보너스는 무상 골드 · 가격은 서버가 다시 확인) ──
const PACKS = [['g100', 1000, 100, 0], ['g315', 3000, 300, 15], ['g550', 5000, 500, 50], ['g1100', 10000, 1000, 100], ['g2300', 20000, 2000, 300], ['g6000', 50000, 5000, 1000]];
const gnum = n => Number(n || 0).toLocaleString('ko-KR');
const goldOf = () => { const m = A.current(); return (m && m.gold && m.gold.total) || 0; };
/* 카톡 · 인스타 · 네이버 등 앱 속 브라우저: 구글이 로그인을 막음(403 disallowed_useragent) → 로그인 버튼 대신 '사파리/크롬으로 열기' */
const browserName = () => I.env.ios ? '사파리' : '크롬';
const browserRo = () => browserName() + (I.env.ios ? '로' : '으로');   /* 조사: 사파리로 · 크롬으로 (11-27 QA C2) */
const inAppLoginNote = () => `${I.env.kakao ? '카카오톡' : '이 앱'} 안에서는 구글 로그인이 막혀 있어요 · ${browserRo()} 열어서 로그인해 주세요`;
/* 원스토어 안인데 계정이 아직 없을 때 한 화면 (11-27 QA A1): 연결 중(SDK 준비 · 최대 12초) · 서버 거절(상한 · 오류 — 서버 문구 그대로) · SDK 실패 → 다시 연결 */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));   /* 서버 문구를 화면에 넣을 때 */
function osWaitHTML() {
  const wait = !OS.settled, sdkFail = OS.settled && !OS.on;
  return `<div class="intro"><h2>${wait ? '원스토어와 연결하고 있어요' : '원스토어 계정을 연결하지 못했어요'}</h2><p class="fsub">${esc(OS.failText())}</p><p class="fsub" style="font-size:12px">골드 · 소장 · 산 풀이는 원스토어 계정에 저장돼요</p>
    <div class="stack">${wait ? '' : `<button class="btn" ${sdkFail ? 'data-osretry' : 'data-login'}>다시 연결</button>`}<button class="btn ghost" data-close>닫기</button></div></div>`;
}
function needLogin(why) {
  if (PV.store() || OS.looks) return openSheet(osWaitHTML());   /* 원스토어 안: 구글 로그인 · 바깥 브라우저 안내 없음 — 서버가 준 이유 그대로 + 다시 연결 */
  if (I.env.inApp) return openSheet(`<div class="intro"><h2>로그인이 필요해요</h2><p class="fsub">${why || '골드는 계정에 저장돼요'}</p><p class="fsub">${inAppLoginNote()}</p>
    <div class="stack"><button class="btn" data-ext>🌐 ${browserRo()} 열기</button><button class="btn ghost" data-copy>🔗 주소 복사하기</button><button class="btn ghost" data-close>나중에</button></div></div>`);
  openSheet(`<div class="intro"><h2>로그인이 필요해요</h2><p class="fsub">${why || '골드는 계정에 저장돼요'} · 폰을 바꿔도 그대로 이어져요</p>
    <div class="stack"><button class="btn" data-login>구글로 로그인</button><p class="fsub" style="margin:0;font-size:12px">만 14세 이상만 가입할 수 있어요.</p><button class="btn ghost" data-close>나중에</button></div></div>`);
}
/* 결제 동의 문구 (PG 심사 · 전자상거래법 — 2026-11-04): 결제 버튼 가까이 · 환불 정책 · 유료 안내 링크 (정책 페이지는 새 창 — 앱 화면 그대로) */
const NEW = 'target="_blank" rel="noopener"';
/* 충전 골드 환불 한 줄 (대표 12-01 '웹 충전 골드 환불 · 소멸' — 7일 안 · 그 결제 골드를 하나도 안 썼을 때만 전액 취소 · 일부 사용 환불 · 7일 뒤 10% 환불 없앰) */
const GOLD_REFUND = '결제 후 7일 안에, 그 결제로 받은 골드를 하나도 쓰지 않았을 때만 전액 환불돼요';
const agreeNote = (kind = 'fortune') => `<p class="paynote agree">${kind === 'gold' ? `골드는 현금으로 바꾸거나 다른 계정에 줄 수 없어요 · 유효기간 ${PV.store() ? '충전 골드 5년 · 보너스 골드 1년' : '충전 골드 1년 · 보너스 골드 3개월 (지나면 소멸)'} · ` : ''}미성년자는 법정대리인 동의 후 결제해 주세요 (동의 없는 결제는 취소 가능).<br><b>주문 내용(상품 · 가격 · 환불 조건)을 확인했으며, 구매 조건 확인 및 결제 진행에 동의합니다.</b> <a href="refund/" ${NEW}>환불 정책</a> · <a href="paid/" ${NEW}>유료 서비스 안내</a> · <a href="terms/" ${NEW}>이용약관</a></p>`;
/* 골드 시트 (2026-11-26 시안 3 · 사업 A1): 지갑(지금 할 수 있는 것) · 첫 구매 · 묶음 6개마다 '이걸로 무엇을 할 수 있나' — 쓰임 줄은 시트를 연 곳에 맞춤
   ctx: 'game'(게임 상세 · 하루 열기 · 소장) · 'nr'(너랑 · 기본 🪙2 · 깊은 🪙6) · 'fort'(점방 · 풀이 한 편 값 = 웹 가격 ÷ 10) · 'home'(머리줄 알약 · 세 서비스 한 줄씩)
   need: 모자란 골드 — 그만큼 채우는 가장 작은 묶음 하나만 '이걸로 충분해요' (근거 없는 '인기' 같은 말은 쓰지 않음) · 가격은 원스토어 결제가 그대로(shown) */
let shopCtx = { ctx: 'home', need: 0, pid: '' };
const NRP = () => ({ basic: 2, deep: 6 });   /* 너랑 한 번 값 기본 (서버 nr_room.js NR_PRICE · 너랑 home 응답과 같은 값) */
const fortCost = pid => { const m = FT; const p = m && m.paidOf(pid || 'reunion'); return p ? fgold(p.id, p.price) : 1490; };
const setCost = () => Math.min(2500, setCount() * 300);
function useLine(g, ctx, pid) {
  if (ctx === 'nr') { const P0 = NRP(); return `기본 대화 ${gnum(Math.floor(g / P0.basic))}번 · 깊은 대화 ${gnum(Math.floor(g / P0.deep))}번`; }
  if (ctx === 'fort') { const c = fortCost(pid), n = Math.floor(g / c), t = FT ? FT.paidOf(pid || 'reunion').title : '풀이'; return n ? `${t} ${n}편${!R.FREE_PLAY && g - n * c >= 10 ? ` + 하루 열기 ${Math.floor((g - n * c) / 10)}번` : ''}` : `입문 운세 ${Math.floor(g / fortCost('monthly'))}편${R.FREE_PLAY ? '' : ` · 하루 열기 ${Math.floor(g / 10)}번`}`; }
  const sc = setCost();
  if (sc && g >= sc && setCount() > 1) return `전체 소장 + ${gnum(g - sc)}골드 남음`;
  if (R.FREE_PLAY) { const own = Math.floor(g / 300); return own ? `게임 ${own}개 소장 · 너랑 대화 ${gnum(Math.floor((g - own * 300) / NRP().basic))}번` : `너랑 대화 ${gnum(Math.floor(g / NRP().basic))}번 · 입문 운세 ${Math.floor(g / fortCost('monthly'))}편`; }
  const own = Math.floor(g / 300), day = Math.floor((g - own * 300) / 10);
  return own ? `${own === 1 && day < 5 ? '게임 1개 소장' : `소장 ${own}개`}${day >= 5 ? ` + 하루 열기 ${day}번` : ''}` : `하루 열기 ${day}번`;
}
function wallet(g, ctx, pid) {
  const cell = (n, u, t) => `<span><b class="u-num">${gnum(n)}</b>${u}<small>${t}</small></span>`;
  if (ctx === 'nr') { const P0 = NRP(); return `<div class="u-can">${cell(Math.floor(g / P0.basic), '번', '기본 대화')}${cell(Math.floor(g / P0.deep), '번', '깊은 대화')}</div>`; }
  if (ctx === 'fort') return `<div class="u-can">${cell(Math.floor(g / fortCost(pid)), '편', FT ? FT.paidOf(pid || 'reunion').title : '풀이')}${R.FREE_PLAY ? cell(Math.floor(g / fortCost('monthly')), '편', '입문 운세') : cell(Math.floor(g / 10), '번', '하루 열기')}</div>`;
  if (ctx === 'home' && R.FREE_PLAY) return `<div class="u-can three">${cell(Math.floor(g / NRP().basic), '번', '너랑 대화')}${cell(Math.floor(g / fortCost('monthly')), '편', '입문 운세')}${cell(Math.floor(g / 300), '개', '게임 소장')}</div>`;   /* 12-04 F1: 하루 열기 없음 */
  if (ctx === 'home') return `<div class="u-can three">${cell(Math.floor(g / 10), '번', '하루 열기')}${cell(Math.floor(g / NRP().basic), '번', '너랑 대화')}${cell(Math.floor(g / fortCost('monthly')), '편', '입문 운세')}</div>`;
  return `<div class="u-can">${cell(Math.floor(g / 10), '번', '하루 열기')}${cell(Math.floor(g / 300), '개', '게임 소장')}</div>`;
}
function shop(note, ctx, need, pid) {
  const m = A.current(); if (!m) return needLogin('골드를 사려면 로그인해 주세요');
  shopCtx = { ctx: ctx || (tab === 'fortune' ? 'fort' : 'home'), need: Math.max(0, need || 0), pid: pid || '' };
  const C0 = shopCtx, g0 = goldOf();
  T.track('shop_view', { first: m.first ? 1 : 0, ctx: C0.ctx, need: C0.need ? 1 : 0 });
  const head = `<div class="u-sheethead"><span style="width:32px"></span><b class="t-head">골드</b><button class="u-x u-press" data-close aria-label="닫기">${ic('x')}</button></div>`;
  const wal = `<div class="u-card u-gw wallet"><div class="u-gwt"><span class="t-sub">내 골드</span><button class="u-lnk lnk" data-ghist>내역</button></div><div class="u-wn u-num">${coin(28)}<b>${gnum(g0)}</b></div>${wallet(g0, C0.ctx, C0.pid)}</div>`;
  if (PV.store() ? !PV.canBuy() : (R.PROD && payCfg.goldSale !== true)) {   /* 골드 충전 판매 전(서버 gold.js GOLD_SALE_PROD · 원스토어는 결제 지원 · 판매 켬) — 지갑 · 내역만 */
    T.track('shop_closed');
    return openSheet(`<div class="intro shop">${head}${note ? `<p class="u-note">${note}</p>` : ''}${wal}
    <p class="fsub" style="margin:16px 4px 0">골드 충전은 아직 열지 않았어요. 선물 · 출석으로 받은 골드는 그대로 쓸 수 있어요${PV.store() ? '' : ', 점방의 유료 운세는 카드로 바로 결제할 수 있어요'}.</p>
    <div class="stack">${osTestBtn()}<button class="btn" data-tab-go="fortune">점방 가기</button></div></div>`, 'u full');
  }
  /* 모자란 만큼을 채우는 가장 작은 묶음 (첫 구매 포함) */
  const all = [...(m.first ? [['first', 1000, 200, 0]] : []), ...PACKS];
  const fit = C0.need ? (all.find(([, , p, f]) => g0 + p + f >= g0 + C0.need) || [])[0] : '';
  const max = 6000;
  const row = ([id, price, paid, free]) => `<button class="u-row u-pk pack u-press${fit === id ? ' fit' : ''}" data-pack="${id}" aria-label="${gnum(paid + free)} 골드 ${won(shown(OS.packId(id), price))}">${coin(26)}<span class="u-lt"><b class="u-num">${gnum(paid + free)} 골드${free ? ` <em>+${Math.round(free / paid * 100)}%</em>` : ''}${fit === id ? '<span class="fitag">이걸로 충분해요</span>' : ''}</b><span>${useLine(paid + free, C0.ctx, C0.pid)}</span><i class="u-mt"><i style="width:${Math.max(4, (paid + free) / max * 100)}%"></i></i></span><span class="u-pb pp u-num">${won(shown(OS.packId(id), price))}</span></button>`;
  openSheet(`<div class="intro shop">${head}${note ? `<p class="u-note">${note}</p>` : ''}${wal}
    ${m.first ? `<button class="u-card u-first pack first u-press${fit === 'first' ? ' fit' : ''}" data-pack="first"><span class="tag">처음 한 번만 · 두 배</span><span class="u-lt"><b class="u-num">200 골드${fit === 'first' ? '<span class="fitag" style="color:var(--u-gold)"> 이걸로 충분해요</span>' : ''}</b><span>같은 값에 두 배 · ${useLine(200, C0.ctx, C0.pid)}</span></span><span class="u-btn sm fill gold pp u-num">${won(shown('oad_gold_first', 1000))}</span></button>` : ''}
    <div class="u-ghead">무엇을 할 수 있는지 보고 고르세요</div>
    <div class="u-group packs">${PACKS.map(row).join('')}</div>
    <div class="u-legal"><p class="paynote">${PV.store() ? '가격은 부가세 포함이에요 · 보너스 골드는 무료 골드로 먼저 쓰여요 · 원스토어로 결제해요 · 환불은 원스토어 환불 정책을 따라요' : '1골드 = 10원 · 보너스 골드는 무료 골드로 먼저 쓰여요 · ' + GOLD_REFUND}.</p>
    ${agreeNote('gold')}</div>
    ${osTestBtn() ? `<div class="stack">${osTestBtn()}</div>` : ''}</div>`, 'u full');
}
/* ── 원스토어 결제 시험 (테스트 서버 + 원스토어 앱 안에서만): 등록 상품을 한 화면에서 하나씩 결제 → 서버 확인 · 골드 · consume
   검증요청 전에 상품마다 샌드박스 결제 1회('테스트 여부 Y')가 필요해서 (team/dev/tasks/261124-onestore/onestore_docs.md 3절)
   운세 상품도 여기서는 그 값의 골드만 받음(풀이는 열지 않음) · 결과는 이 기기에 남겨 다 했는지 보이게 */
const osTestBtn = () => (!R.PROD && PV.store() ? '<button class="btn ghost" data-ostest>🧪 원스토어 결제 시험</button>' : '');
const OST_KEY = 'oad_ostest';
const ostGet = () => { try { return JSON.parse(localStorage.getItem(OST_KEY) || '{}'); } catch { return {}; } };
let ostBusy = false;
function osTest() {
  const done = ostGet(), ids = Object.keys(OS.products).sort((a, b) => (OS.products[a].price || 0) - (OS.products[b].price || 0) || a.localeCompare(b));
  const n = ids.filter(id => done[id] === 'ok').length;
  const row = id => { const p = OS.products[id] || {}, r = done[id];
    return `<div class="payrow"><span>${p.name || id}<small style="display:block;opacity:.6">${id}${r && r !== 'ok' ? ` · ${r}` : ''}</small></span><button class="btn${r === 'ok' ? ' ghost' : ''}" data-osbuy="${id}" style="flex:none;width:auto;padding:8px 12px">${r === 'ok' ? '✓ 다시' : won(p.price || 0)}</button></div>`; };
  openSheet(`<div class="intro"><h2>🧪 원스토어 결제 시험</h2>
    <p class="fsub">샌드박스(테스트 ID)라 돈이 나가지 않아요 · ${n} / ${ids.length} 완료 · 결제 지원 ${OS.canBuy() ? '켜짐' : '꺼짐'} · 판매 ${OS.sale ? '켬' : '끔'} · 서버 ${OS.mode}</p>
    ${ids.length ? ids.map(row).join('') : '<p class="fsub">서버에서 상품 목록을 받지 못했어요</p>'}
    <div class="stack"><button class="btn ghost" data-close>닫기</button></div></div>`);
}
async function osTestBuy(id) {
  if (ostBusy) return toast('앞의 결제가 끝나길 기다리는 중이에요'); ostBusy = true; toast('원스토어 결제창을 여는 중…');
  let x;
  try { x = await Promise.race([PV.buy(id), new Promise(r => setTimeout(() => r({ ok: false, reason: 'no_answer', msg: '원스토어가 2분 동안 답이 없어요' }), 120000))]); }
  catch (e) { x = { ok: false, reason: 'error', msg: e.message }; }
  finally { ostBusy = false; }
  const d = ostGet(); d[id] = x.ok ? 'ok' : (x.reason || 'error'); try { localStorage.setItem(OST_KEY, JSON.stringify(d)); } catch { /* */ }
  T.track('os_test', { product: id, ok: x.ok ? 1 : 0, reason: x.ok ? '' : String(x.reason || '') });
  if (x.ok) A.refresh().catch(() => {});
  toast(x.ok ? `결제 확인 · 골드 ${gnum(x.gold && x.gold.paid != null ? x.gold.paid : 0)}` : `${x.reason || 'error'} · ${x.msg || '실패'}`);
  if (!sheet.hidden) osTest();
}
/* 결제 준비 중 시트 (2026-12-01 토스 심사 1단계 · intent.md '토스 심사 먼저'): 결제 키가 아직 없는 웹(실서버 MODE off)에서도 상품 · 가격 · 약관 · 결제 버튼까지 보이고
   버튼은 '결제 준비 중'(누르면 안내 한 줄) — 오류처럼 보이지 않게 · 가격은 서버가 정한 값(/api/pay/config products) · 서버가 없는 주소(깃허브)는 예전처럼 안내만 */
function payReadyOnly(c, id, { gold, fortune, cancel }) {
  const pr = (c.products || {})[id];
  if (!P.ON || !pr) return toast('결제는 곧 열려요 · 조금만 기다려 주세요');
  const note = gold ? GOLD_REFUND + '.' : '결제 후 풀이가 바로 제공되어 단순 변심 환불은 제한돼요 (오류 · 중복 결제는 전액 환불).';
  const html = `<div class="intro paysheet"><h2>${gold ? '' : '🔓 '}${pr.name}</h2><p class="fsub">결제 준비 중이에요 · 곧 토스페이 · 계좌이체로 결제할 수 있어요</p>
    <div class="payrow"><span>${pr.name}</span><b>${won(pr.price)}</b></div>
    <p class="paynote">${note}</p>${agreeNote(gold ? 'gold' : 'fortune')}
    <div class="stack"><button class="${fortune ? 'sdbtn' : 'btn'}" id="payReady" aria-disabled="true">${won(pr.price)} 결제하기 · 준비 중</button><button class="btn ghost" id="payCancel">닫기</button></div></div>`;
  if (fortune) { fSheet(html); $('#sheet .panel').classList.add('sdpanel'); } else openSheet(html);
  $('#payCancel').onclick = cancel;
  $('#payReady').onclick = () => toast('결제는 곧 열려요 · 조금만 기다려 주세요');
  T.track('pay_click', { product: id, via: 'ready' });
}
/* 웹 결제 시트 (2026-12-01 운영 · 토스 결제위젯 · team/dev/tasks/261201-toss-web): 상품 · 금액 → 결제수단(토스페이 · 퀵계좌이체 · 브랜드페이) · 약관 → 결제 버튼
   토스(키 있음): 위젯이 수단 · 약관을 그림 → 결제 버튼 = 토스 화면으로 갔다가 돌아와 P.resume() 이 마무리 · 모의(테스트 서버): 같은 자리에 같은 수단 → 바로 승인 → done(r)
   fortune: 점방 시트 모양(fSheet · sdpanel · sdbtn) · 결제 버튼 id 는 예전 시험(tabs_check)과 같게 mockPay */
async function webPay(o, c, { title, note, agree, gold, fortune, me, pt, cancel, done }) {
  const mock = c.mode !== 'toss', label = mock ? '동의하고 테스트로 결제하기' : `${won(o.amount)} 결제하기`;
  const html = `<div class="intro paysheet"><h2>${title}</h2>${mock ? '<p class="fsub">테스트 결제예요 · 실제로 돈이 나가지 않아요</p>' : ''}
    <div class="payrow"><span>${o.orderName}</span><b>${won(o.amount)}</b></div>
    <div id="tpMethods" class="tpbox"></div><div id="tpAgree"></div>
    <p class="paynote">${note}</p>${agree}
    <div class="stack"><button class="${fortune ? 'sdbtn' : 'btn'}" id="mockPay" disabled>결제수단 불러오는 중…</button><button class="btn ghost" id="payCancel">취소</button></div></div>`;
  if (fortune) { fSheet(html); $('#sheet .panel').classList.add('sdpanel'); } else openSheet(html);
  $('#payCancel').onclick = cancel;
  let go; try { go = await P.widget(o, { gold, me, pt }); } catch { $('#mockPay').textContent = '결제창을 열지 못했어요'; return toast('결제창을 열지 못했어요 · 잠시 뒤 다시 해 주세요'); }
  const b = $('#mockPay'); if (!b) return;
  b.disabled = false; b.textContent = label;
  b.onclick = async () => { b.disabled = true; b.textContent = '결제 중…';
    try { const r = await go(); if (r) await done(r); }
    catch (er) { toast(er.message || '결제를 마치지 못했어요'); b.disabled = false; b.textContent = label; } };
}
async function buyPack(id) {
  if (PV.store()) { const pk = PACKS.find(x => x[0] === id), name = id === 'first' ? '첫 구매 골드 200' : `골드 ${gnum(pk ? pk[2] + pk[3] : 0)}`; T.track('pay_click', { product: id, via: PV.name() }); return storeBuy(OS.packId(id), () => A.refresh().then(() => goldDone(name))); }
  if (R.PROD && payCfg.goldSale !== true) return toast('골드 충전은 아직 열지 않았어요');
  const c = await P.config(); if (c.mode === 'off') return payReadyOnly(c, id, { gold: true, cancel: () => shop() });
  const tk = await A.token(); if (!tk) return needLogin();
  T.track('pay_click', { product: id });
  let o; try { o = await P.orderGold(id, tk); } catch (e) { return toast(e.message); }
  webPay(o, c, { title: o.orderName, note: GOLD_REFUND + '.', agree: agreeNote('gold'), gold: true, cancel: () => shop(), done: async () => { await A.refresh(); goldDone(o.orderName); } });
}
/* 스토어 결제(원스토어): 결제 → 서버가 원스토어에 확인 → 골드 → (운세 · 소장이면) 이어서 그 골드로 열기 — 실패해도 골드는 남음 */
let storeBusy = false;
async function storeBuy(productId, after) {
  if (storeBusy) return; storeBusy = true; toast('원스토어 결제창을 여는 중…');
  try {
    const x = await PV.buy(productId);
    if (x.ok) { T.track('gold_bought', { product: productId, via: PV.name() }); await A.refresh().catch(() => {}); return after && after(x); }
    if (x.reason === 'owned') A.refresh().catch(() => {});
    if (x.reason !== 'cancel') toast(x.msg || '결제하지 못했어요');
  } finally { storeBusy = false; }
}
function goldDone(name) { T.track('gold_bought'); shop(`${name} 충전 완료! 고마워요 ✨`); }
async function goldHistory() {
  let r; try { r = await A.call({ act: 'history' }); } catch (e) { return toast(e.message); }
  const W = { buy: '충전', grant: '선물', own: '게임 소장', day: '하루 열기', set: '전체 소장', fortune: '점방', refund: '환불', back: '돌려받음', mission: '오늘의 할 일', install: '설치 선물' };   /* back = 너랑 미리 뺀 골드를 답이 안 나와 돌려줌 (2026-11-27) */
  openSheet(`<div class="intro"><h2>골드 내역</h2><div class="ghist">${(r.ledger || []).map(l => `<div><span>${W[l.reason] || l.reason}<small>${new Date(l.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}${l.kind === 'free' ? ' · 무료 골드' : ''}</small></span><b class="${l.amount > 0 ? 'p' : 'm'}">${l.amount > 0 ? '+' : ''}${gnum(l.amount)}</b></div>`).join('') || '<p class="fsub">아직 내역이 없어요</p>'}</div>
    <div class="stack"><button class="btn ghost" data-shop>상점으로</button><button class="btn ghost" data-close>닫기</button></div></div>`);
}
// 소장 완료: 지금까지의 기록을 바로 계정으로 → 무엇을 옮겼는지 보여 줌
function progressLine(id) {
  const lib = R.state().library[id], sum = C.hasLocal(id) ? C.localSummary(id) : '';
  if (!lib) return sum;
  const days = Math.max(1, Math.round((R.now() - new Date(lib.first)) / 864e5) + 1);
  return [`${fmtKey(lib.first)}부터 ${days}일`, `${lib.plays}판`, sum].filter(Boolean).join(' · ');
}
/* 원스토어 안: 소장 · 하루 열기 · 전체 소장을 현금으로 바로 (11-26 대표: 지우지 않음) — 원스토어 상품(서버 PRODUCTS)으로 결제 → 같은 값의 유상 골드 → 바로 그 골드로 spend
   골드 값이 같아(300 · 10 · 2,500 = 기본가격 ÷ 10) 남지 않음 · 어떤 게임인지는 원스토어 결제에 싣지 않고 이어지는 spend 에 game 으로 (실패하면 골드로 남아 골드로 다시 살 수 있음) */
const CASH = { own: ['oad_own_game', 3000, '으로 바로 소장'], day: ['oad_day_pass', 100, '으로 오늘 하루 열기'], set: ['oad_own_set', 25000, '으로 전체 게임 소장'] };
const cashBtn = (what, id) => (PV.store() && PV.canBuy() && !R.BM_OFF ? `<button class="btn ghost u-cashbtn" data-cbuy="${what}"${id ? ` data-gid="${id}"` : ''}>${ic('card')}${won(OS.paidPrice(CASH[what][0], CASH[what][1]))}${CASH[what][2]}</button>` : '');   /* 원스토어 현금 결제 (원화는 여기에만 — 사업 B2) */
function cashBuy(what, id, b) {
  if (!A.current()) return needLogin('원스토어 계정을 확인한 뒤 다시 눌러 주세요');
  T.track('pay_click', { product: CASH[what][0], game: id || '', via: PV.name() });
  return storeBuy(CASH[what][0], () => spendGold(what, id, b));
}
async function ownedDone(id) {
  const line = progressLine(id);
  openSheet(`<div class="intro"><h2>${G(id).title} 소장 완료</h2><p class="fsub" id="odmsg">${C.hasLocal(id) ? '지금까지의 기록을 계정으로 옮기는 중…' : '이제 언제든 할 수 있고, 기록은 계정에 저장돼요'}</p>
    ${line ? `<div class="cloudcard"><b>${ic('cloud')} 내 계정</b><span>${line}</span></div>` : ''}
    <div class="stack"><button class="btn" data-play="${id}">▶ 플레이</button><button class="btn ghost" data-close>닫기</button></div></div>`);
  if (!C.hasLocal(id)) return;
  const r = await C.push(id, { force: true }); const el = $('#odmsg');
  if (el) el.textContent = r.ok ? '내 기록, 이제 계정에 안전하게 옮겼어요 · 폰을 바꿔도 이어져요' : '기록은 다음에 게임을 닫을 때 계정에 올라가요';
}
// 두 기기 모두 바뀌었을 때: 어느 쪽으로 할지 한 번 묻기 (더 최근 쪽이 기본)
function cloudAsk(id, r) {
  const t = x => x ? new Date(x).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const serverNewer = !r.local.at || new Date(r.server.at) > new Date(r.local.at);
  openSheet(`<div class="intro"><h2>어느 기록으로 할까요?</h2><p class="fsub">${G(id).title} 기록이 이 기기와 계정(다른 기기)에서 따로 바뀌었어요. 고르지 않은 쪽도 계정에 하나 남아서, 게임 정보 화면에서 되돌릴 수 있어요.</p>
    <div class="cpick"><button class="cloudcard ${serverNewer ? 'on' : ''}" data-cpick="server" data-gid="${id}"><b>${ic('cloud')} 계정 (다른 기기)</b><span>${r.server.sum || '저장된 기록'}</span><small>${t(r.server.at)}</small></button>
    <button class="cloudcard ${serverNewer ? '' : 'on'}" data-cpick="local" data-gid="${id}"><b>${ic('phone')} 이 기기</b><span>${r.local.sum || '이 기기 기록'}</span><small>${r.local.at ? t(r.local.at) + ' 이후 바뀜' : ''}</small></button></div>
    <div class="stack"><button class="btn ghost" data-close>취소</button></div></div>`);
}
async function cloudPick(id, side, b) {
  b.disabled = true;
  try { if (side === 'server') await C.pull(id); else await C.push(id, { force: true }); }
  catch { toast('연결이 불안정해요 · 이 기기 기록으로 시작해요'); }
  play(id, true);
}
// 소장 권유 (성장형 게임 · 3판 이상 · 게임당 주 1회 · 앱 하루 1회 · 다시 보지 않기)
function nudgeOwn(id) {
  if (R.BM_OFF) return false;   /* 실서버 BM 을 끈 때(rules.js PROD_BM_OFF)만: 300골드 소장 권유 안 띄움 */
  if (!A.ON || !SAVES_OK(id) || R.state().owned[id] || (R.state().library[id] || {}).plays < 3) return false;
  let n = {}; try { n = JSON.parse(localStorage.getItem('oad_ownnudge') || '{}'); } catch { /* */ }
  const today = R.keyOf(R.now());
  if (n.off || n.day === today || (n[id] && Date.now() - n[id] < 7 * 864e5)) return false;
  n[id] = Date.now(); n.day = today; try { localStorage.setItem('oad_ownnudge', JSON.stringify(n)); } catch { /* */ }
  T.track('own_nudge', { game: id });
  setTimeout(() => openSheet(`<div class="intro"><h2>내 기록, 이제 계정에 안전하게</h2><p class="fsub">${G(id).title}에 쌓은 기록은 지금 이 기기에 저장돼 있어요. 소장하면 계정에 저장돼 폰을 바꿔도 그대로 이어지고, 언제든 할 수 있어요.</p>
    <div class="cloudcard"><b>${ic('phone')} 이 기기</b><span>${progressLine(id)}</span></div>
    <div class="stack"><button class="btn gold" data-gbuy="own" data-gid="${id}">${coin(18)} 300골드로 소장하기</button>${cashBtn('own', id)}<button class="btn ghost" data-close>나중에</button><button class="lnk" data-nudge-off style="margin:4px auto 0;border:0;background:none;color:var(--mute);font:13px 'Jua';text-decoration:underline">다시 보지 않기</button></div></div>`), 400);
  return true;
}
const SAVES_OK = id => C.hasLocal(id) || false;
// 운세를 골드로: 서버가 골드를 빼고 영수증을 줌 → 이 기기에 보관 → 전체 풀이 (상품은 버튼의 data-gfort)
async function fortuneGold(b) {
  const id = b.dataset.gfort || b.dataset.buy || 'cheating';
  if (!A.current()) { sdClose(); return needLogin('골드로 열려면 로그인해 주세요'); }
  const m = await ft(), PR = m.paidOf(id), me0 = m.loadMe(), me = m.toInput(me0), pt = m.toInput(m.pairOf(id, me0)), label = b.textContent;
  const adult = m.isAdultFortune(id); if (adult) { if (m.isUnder19(me0)) return adultOnly(); if (!(await adultCheck(id, `🪙 ${gnum(fgold(id, PR.price))}골드로 열기`))) return paidPage(id); }
  b.disabled = true; b.textContent = '여는 중…';
  try { const r = await A.call({ act: 'spend', what: id, me, partner: pt, adult, ch: CHN() }); P.keepReceipt(r.receipt, me, pt); T.track('gold_spend', { what: id }); A.refresh().catch(() => {}); sdClose(); toast('전체 풀이가 열렸어요'); paidPage(id); }
  catch (e) { if (e.short) { sdClose(); const have = e.paidOnly ? (e.gold && e.gold.paid) || 0 : (e.gold && e.gold.total) || 0; return shop(`${e.paidOnly ? '충전한 ' : ''}골드가 ${gnum(e.need - have)}개 모자라요${e.paidOnly ? ' (보너스 골드는 입문 운세에만 쓸 수 있어요)' : ''}`, 'fort', e.need - have, id); } toast(e.message); b.disabled = false; b.textContent = label; }
}
// 골드로 사기: 소장 · 하루 열기 · 전체 소장 (모자라면 상점으로)
async function spendGold(what, id, b) {
  const m = A.current(); if (!m) return needLogin('골드로 사려면 로그인해 주세요');
  const cost = what === 'day' ? 10 : what === 'own' ? 300 : setCost(), have = goldOf();
  if (have < cost) { T.track('gold_short', { what, game: id || '' }); return shop(`${what === 'day' ? '하루 열기' : what === 'own' ? '소장' : '전체 소장'}에 ${gnum(cost)}골드가 필요해요 · ${gnum(cost - have)}골드 모자라요`, 'game', cost - have); }   /* 사업 A3: 막다른 단추 없이 그 자리에서 충전 */
  if (b) { b.disabled = true; b.dataset.t = b.textContent; b.textContent = '처리 중…'; }
  try {
    const r = await A.call({ act: 'spend', what, game: id });
    R.syncItems(r.items); T.track('gold_spend', { what, game: id || '' }); closeSheet();
    if (what === 'set') { toast('모든 게임을 소장했어요! 기록을 계정에 옮기는 중…'); go(tab); let n = 0; for (const g of R.ORDER) if (C.hasLocal(g)) { const x = await C.push(g); if (x.ok) n++; } if (n) toast(`☁ ${n}개 게임 기록을 계정에 안전하게 옮겼어요`); return; }
    if (what === 'own') return ownedDone(id);
    openLog(id); toast(`${G(id).title} 오늘 하루 열림!`); play(id);
  } catch (e) {
    if (b) { b.disabled = false; b.textContent = b.dataset.t; }
    if (e.short) return shop(`골드가 ${gnum(e.need - ((e.gold && e.gold.total) || 0))}개 모자라요`, 'game', e.need - ((e.gold && e.gold.total) || 0));
    toast(e.message);
  }
}
/* 점쟁이 얼굴: 원화가 있으면 그림, 없으면 오행 아이콘 (새 점쟁이 5명) */
function face(m, ch, cls = '') { const c = m.CHARS[ch]; return c.art ? `<img src="fortune/char/${ch}.webp" alt="">` : `<div class="ohg ohg-${c.el} ${cls}"><b>${m.HAN[c.el]}</b><small>${c.name}</small></div>`; }
const FACE0 = '<img src="fortune/char/heukryeon.webp" alt="">';
function fortuneCardStatic() {
  let me = null; try { me = JSON.parse(localStorage.getItem('oad_fortune_me') || 'null'); } catch { /* */ }
  if (!me) return `<div class="sdcard" data-fortune-edit ${KB}>${FACE0}<div class="sdin"><div class="sdtag">오늘의 신점 · 매일 무료</div><h2>오늘 너를 읽어 줄<br><em>점쟁이</em>가 기다린다</h2><p>생년월일과 태어난 시를 넣으면, 그날의 기운에 따라 다른 점쟁이가 나와 오늘을 읽어 준다.</p><span class="sdgo">내 사주 넣고 오늘 운세 보기 →</span></div><span class="seal">獨說</span></div>`;
  ex().then(E => { const m = FT, el = $('#fortuneCard'); if (!el) return; const f = m.fortune(me, R.now()); m.markDay(R.keyOf(R.now()), { v: 1 }); E.chat.markGroup(XC()); el.innerHTML = fortuneCard(me, f, m); });
  return `<div class="sdcard"><div class="sdin"><div class="sdtag">오늘의 신점</div><h2>${me.name}, 잠깐 앉아 봐</h2><p>읽는 중…</p></div></div>`;
}
/* 이 상품을 이 두 사람(solo 는 나)으로 이미 샀는지 — 훅에서 빼려고 */
const boughtFn = (m, me) => id => { const pt = m.pairOf(id, me); return !!(P.ON && pt && P.receiptFor(id, m.toInput(me), m.toInput(pt))); };
function fortuneCard(me, f, m) {
  const c = m.CHARS[f.ch], key = R.keyOf(R.now()), h = m.hookOf(f, key, boughtFn(m, me)), day = m.days()[key] || {};
  const eve = R.now().getHours() >= 18;
  const gift = freebieOk() ? `<div class="sdgift" data-freebie ${KB}>연속 7일 달성 선물 (계정당 한 번) · 입문 운세(${fwon('monthly', 3900)}) 무료로 열기 →</div>` : '';
  const recap = !eve ? '' : day.r ? `<div class="recap done">오늘의 회고 ${({ y: '⭕ 맞았다', h: '🔺 반반', n: '✖ 아니던데' })[day.r]} · <button class="lnk" data-fcal>운세 달력 보기</button></div>`
    : `<div class="recap"><b>오늘, 맞았나요?</b><span><button data-recap="y">맞았다</button><button data-recap="h">반반</button><button data-recap="n">아니던데</button></span></div>`;
  return `<div class="sdcard" data-fortune ${KB}>${face(m, f.ch)}<div class="sdin"><div class="sdtag">${c.name}의 오늘의 신점 · ${f.today.ko}일</div>
    <div class="sdscore"><b>${f.total}</b><small>점</small></div><h2>“${f.say}”</h2><p class="sdwarn">⚠ ${f.warn}</p>
    ${h ? `<div class="sdhook buy" data-paid="${h.id}" ${KB}><small>오늘 이 부분이 신경 쓰여요 · ${m.paidOf(h.id).title}</small><p>${h.text}</p><span class="hbtn"><span>🔮 살짝 엿보기</span><i>무료 →</i></span></div>` : ''}${recap}${gift}
    <div class="sdmini">${EX ? EX.tarot.line(m, me, f, XC()) + EX.chat.line(m, me, f, XC()) : ''}</div><div class="sdall">📜 ${me.name}의 오늘 운세 전부 보기 <i>→</i></div></div><span class="seal">${c.seal}</span></div>`;
}
/* 저녁 회고: 1탭 (메모 없음 · 기기에만) */
async function recapAnswer(ans) {
  const m = await ft(), me = m.loadMe(); if (!me) return;
  const f = m.fortune(me, R.now()); m.markDay(R.keyOf(R.now()), { r: ans });
  T.track('fortune_recap', { answer: ans, ch: f.ch }); toast(`${m.CHARS[f.ch].name}: ${m.recapLine(f, ans)}`);
  const el = $('#fortuneCard'); if (el) el.innerHTML = fortuneCard(me, f, m);
}
/* 운세 달력: 지난 날짜는 저장 없이 다시 계산 · 칸 = 총점 색 + 도장(들어옴 · 운세 · 게임 · 회고) */
async function fortuneCalendar(ym) {
  const m = await ft(), me = m.loadMe(); if (!me) return fortuneForm();
  const t = R.now(), [y, mo] = ym ? ym.split('-').map(Number) : [t.getFullYear(), t.getMonth() + 1];
  const first = new Date(y, mo - 1, 1), n = new Date(y, mo, 0).getDate(), log = m.days(), hist = R.state().history, todayK = R.keyOf(t);
  const cells = []; for (let i = 0; i < first.getDay(); i++) cells.push('<i></i>');
  let stamps = 0, yes = 0;
  for (let d = 1; d <= n; d++) {
    const dt = new Date(y, mo - 1, d), k = R.keyOf(dt);
    if (k > todayK) { cells.push(`<i class="fut"><small>${d}</small></i>`); continue; }
    const f = m.fortune(me, dt), L = log[k] || {}, col = f.total >= 80 ? 'hi' : f.total >= 65 ? 'md' : 'lo';
    const st = (L.v ? '👣' : '') + (L.f ? '🔮' : '') + (L.tc != null ? '🃏' : '') + (L.c ? '💬' : '') + (hist[k] ? '🎮' : '') + (L.r ? ({ y: '⭕', h: '🔺', n: '✖' })[L.r] : '');
    if (L.v) stamps++; if (L.r === 'y') yes++;
    cells.push(`<i class="c-${col}${k === todayK ? ' now' : ''}" data-fday="${k}" ${KB}><small>${d}</small><b>${f.total}</b><em>${f.key}</em><s>${st}</s></i>`);
  }
  const pm = new Date(y, mo - 2, 1), nm = new Date(y, mo, 1), ymOf = x => `${x.getFullYear()}-${x.getMonth() + 1}`, canNext = nm <= t;
  sdOff(); fSheet(`<div class="intro fcalw"><h2>📅 ${y}년 ${mo}월 운세 달력</h2><p class="fsub">이번 달 도장 ${stamps}개 · 내가 '맞았다' 누른 날 ${yes}일 · 지난 날을 누르면 그날 운세를 다시 볼 수 있어요</p>
    <div class="fcalnav"><button class="btn ghost small" data-fcal="${ymOf(pm)}">◀ 지난달</button>${canNext ? `<button class="btn ghost small" data-fcal="${ymOf(nm)}">다음 달 ▶</button>` : ''}</div>
    <div class="fcal"><u>일</u><u>월</u><u>화</u><u>수</u><u>목</u><u>금</u><u>토</u>${cells.join('')}</div>
    <p class="fsub">👣 들어온 날 · 🔮 운세 본 날 · 🃏 타로 · 💬 AI 상담 · 🎮 오늘의 게임 · ⭕🔺✖ 저녁 회고 — 기록은 이 기기에만 있어요</p>
    <div class="stack"><button class="btn ghost" data-close>닫기</button></div></div>`);
  T.track('fortune_calendar', { ym: `${y}-${mo}` });
}
let sdOpen = false;
/* how: 'pop'(뒤로가기로 닫힘) · 'keep'(같은 칸에 다시 그림) · 없으면 버튼 · 다른 화면으로 넘어가며 닫힘 → 남은 칸은 다음 화면이 다시 쓰거나 바로 되돌림(markSpare) */
function sdClose(how) { const el = $('#sd'); if (el) el.remove(); const was = sdOpen; sdOpen = false; sdOver = 0; document.body.style.overflow = ''; if (was && how !== 'pop' && how !== 'keep') markSpare(); }
/* 운세 전체 화면에서 시트로 넘어갈 때(사주 고치기 · 그 사람 정보 · 달력 · 결제 확인 등): 전체 화면은 그 칸에 접어 두고 시트는 새 칸 → 뒤로가기 = 전체 화면 */
function sdOff() { if (sdOpen && $('#sd')) park(); else sdClose(); }
/* 뒤로가기 한 번 = 맨 위 한 단계 (2026-11-04 대표 '뒤로가기는 모든 곳에서 바로 전 단계로')
   처리기는 이것 하나 (2026-11-30 마루미 '플레이 중 강제로 나가짐' — 예전엔 게임 쪽 처리기가 따로 돌아, 앱이 스스로 되돌린 칸의 popstate 가 다음 게임이 열린 뒤 늦게 오면 게임에 뒤로가기를 보내 닫음)
   순서: 앱이 스스로 되돌린 칸(eat · 탭 옮기기 포함) → 탭 옮기기 중 → 게임 중(게임에게 묻기) → 시트 → 한 단어 겹 화면(oneword-ui onPop) → 운세 전체 화면(#sd) → 접어 둔 단계 되살리기 → 받침 아래면 게임 탭 */
addEventListener('popstate', () => {
  if (eatN && Date.now() - eatAt > EAT_MS) { eatN = 0; eatDone(); }   /* 끝내 안 온 되돌리기(갈 칸이 없던 go 등): 그 뒤 popstate 는 사람이 누른 것 */
  if (eatN) {
    eatN--;
    if (!eatN) eatDone();
    if ($('#player').hidden && !tbGoing) setHash();
    return;
  }
  if (tbGoing) { tbArrive(); return; }
  if (!$('#player').hidden) { gamePop(); return; }   /* 게임 중: 게임에게 묻기 (게임 안 시트가 있으면 시트 먼저 — askGame) */
  if (!sheet.hidden) { closeSheet(true); unparkHere(); setHash(); return; }
  spare = false; clearTimeout(spareT);
  if (EX && EX.ow.onPop && EX.ow.onPop()) return;   /* 한 단어 겹 화면: 뒤로가기 = 이전 단계 (fortune/oneword-ui.js onPop) */
  if (sdOpen) { sdClose('pop'); unparkHere(); setHash(); return; }
  if (unparkHere()) { setHash(); return; }
  /* 게임 탭이 아닌 탭: 받침까지 되돌아오면(받침 아래 칸) 게임 탭으로 · 너랑 시안 안 이동(#hash)은 시안이 받음 */
  if (tab !== 'today' && (tbPushed ? lvl() < tbLvl : !isTb(history.state) && !lvl())) { tbPushed = false; go('today', 'back'); return; }
  setHash();   /* 되돌아간 칸의 주소를 지금 탭에 맞춤 */
});
/* 주소의 # 만 바꿔 들어온 경우(같은 페이지에서 옛 주소 #library 등): 지금 탭과 다르면 그 탭으로 · 뒤로가기로 바뀐 주소는 popstate 가 먼저 지금 탭에 맞춰 둠 */
addEventListener('hashchange', () => {
  const r = parseRoute(location.hash); if (!r || !$('#player').hidden) return;
  if (r.tab !== tab || (r.tab === 'box' && r.seg !== boxSeg)) go(r.tab, 'hash', r.seg);
  if (r.games) setTimeout(() => toGames(false), 60);
  if (r.settings) openSettings();
  if (r.moved) moveNote(true);
});
/* 운세 화면: 오늘은 운세 탭(renderFortune) · 지난 날(운세 달력)은 예전처럼 전체 화면(#sd)으로 — 본문은 fortuneBody 하나를 같이 씀 */
async function fortuneDetail(dayKey) {
  if (!dayKey || dayKey === R.keyOf(R.now())) { sdClose(); closeSheet(); return go('fortune', 'tab'); }
  await ex(); const m = FT, me = m.loadMe(); if (!me) return fortuneForm();
  const date = new Date(...dayKey.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0))), f = m.fortune(me, date);
  const el = document.createElement('div'); el.id = 'sd'; el.innerHTML = `<div class="sdpage">
    <button class="sdx" data-sd-close aria-label="닫기">✕</button>
    ${fortuneBody(m, me, f, date, true)}
    <div class="sdbtns"><button class="sdbtn ghost" data-fortune-edit>내 정보 고치기</button><button class="sdbtn" data-sd-close>닫기</button></div></div>`;
  document.body.append(el); document.body.style.overflow = 'hidden'; if (!sdOpen) { sdOpen = true; sdOver = takePark(); hpush({ sd: 1 }); }
  T.track('fortune_view', { ch: f.ch, score: f.total, past: 1, from: FFROM || 'cal' }); FFROM = '';
}
function fortuneBody(m, me, f, date, past) {
  const S = f.chart, c = m.CHARS[f.ch];
  const pil = (p, n) => p ? `<div class="pil"><small>${n}주</small><b class="e-${p.stemElement}">${p.stem}</b><b class="e-${p.branchElement}">${p.branch}</b><em>${p.ko}</em></div>` : `<div class="pil none"><small>${n}주</small><b>?</b><b>?</b><em>시간 모름</em></div>`;
  const EL = ['wood', 'fire', 'earth', 'metal', 'water'], EN = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
  const lg = m.luckyGame(f, R.openGames()), lucky = lg && G(lg);
  const bar = (k, v) => `<div class="sbar"><span>${k}</span><div><s style="width:${v}%"></s></div><b>${v}</b></div>`;
  const PK = m.PACK, pkWon = fwon('pack', PK.price), single = [PK.base, ...PK.picks].map(id => (FG() ? fgold(id, m.paidOf(id).price) : fprice(id, m.paidOf(id).price))), money = n => (FG() ? `${gnum(n)}골드` : won(n)), maxSum = single[0] + single.slice(1).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0), minSum = single[0] + single.slice(1).sort((a, b) => a - b).slice(0, 2).reduce((a, b) => a + b, 0);
  const packCard = `<div class="sdp pk" data-fpack ${KB}>${face(m, 'wolryeong', 'sm')}<div class="sdpi"><small>월령선생 · 묶음</small><b>${PK.title} · ${pkWon}</b><p>“신년운세 + 원하는 풀이 2개”</p><ul><li>재물·횡재 · 우리 궁합 · 이번 달 · 합격운 중 2개</li><li>낱개로 사면 ${money(minSum)}~${money(maxSum)}</li></ul><em>구성 고르기 → ${pkWon}${FG() ? '' : ` (충전 골드 ${gnum(PK.price / 10)})`}</em></div><span class="seal sm">月令</span></div>`;
  /* 만 19세 미만(내 생년 기준): 연애 독설 5종은 새로 사는 카드를 빼고(산 건 그대로) 맨 아래 안내 한 칸 */
  const young = m.isUnder19(me), bought = boughtFn(m, me), list = m.PAID.filter(p => !(young && m.isAdultFortune(p.id) && !bought(p.id)));
  const youngCard = young && list.length < m.PAID.length ? `<div class="sdp young"><div class="sdpi"><b>연애 운세는 만 19세부터 열려요</b><p>대신 오늘은 궁합이랑 이번 달 운세 어때요?</p><div class="sdbtns" style="margin-top:8px"><button class="sdbtn ghost" data-paid="compat">우리 궁합 보기</button><button class="sdbtn ghost" data-paid="monthly">이번 달 내 운세</button></div></div></div>` : '';
  const paid = (bought(PK.base) ? '' : packCard) + list.map(p => `<div class="sdp${bought(p.id) ? ' own' : ''}" data-paid="${p.id}" ${KB}>${m.isAdultFortune(p.id) ? '<span class="a19" aria-label="만 19세 이상 이용 가능">19+</span>' : ''}${face(m, p.ch, 'sm')}<div class="sdpi"><small>${m.CHARS[p.ch].name}${p.entry ? ' · 입문' : ''}</small><b>${p.title} · ${fwon(p.id, p.price)}</b><p>“${p.hook}”</p><ul>${p.tease.map(t => `<li>${t}</li>`).join('')}</ul><em>${bought(p.id) ? '✓ 열림 · 전체 풀이 다시 보기' : `무료 미리보기 → 전체 ${fwon(p.id, p.price)}${p.entry && !FG() ? ' · 보너스 골드 OK' : ''}`}</em></div><span class="seal sm">${m.CHARS[p.ch].seal}</span></div>`).join('') + youngCard;
  return `<div class="sdhero">${face(m, f.ch, 'lg')}<div class="sdheroin"><div class="sdtag">${c.name} · ${fmtDate(date)} · ${f.today.ko}일</div><h1>${me.name},<br>${past ? '그날은' : '오늘은'} <em>${f.key}</em>의 날${past ? '이었다' : '이다'}</h1><div class="sdscore big"><b>${f.total}</b><small>/100</small></div></div><span class="seal lg">${c.seal}</span></div>
    ${!past ? `<div class="rk-luckslot">${RS.luckHTML()}</div>` : ''}
    ${!past && EX ? EX.chat.entry(m, me, f, XC()) : ''}
    ${!past && EX && EX.ow ? ((owF = f), EX.ow.entry(XC(), f)) : ''}
    <section><h3>${past ? '그날의' : '오늘의'} 한마디</h3><blockquote>“${f.say}”</blockquote><p class="sdwarn">⚠ ${past ? '그날' : '오늘'} 조심할 것 — ${f.warn}</p><p class="sdwhy">왜 ${c.name}? ${f.why}</p>${!past ? `<button class="sdbtn ghost" data-tarot style="margin-top:10px">🃏 오늘의 타로 한 장</button>` : ''}</section>
    <section><h3>분야별 운</h3>${Object.entries(f.scores).map(([k, v]) => bar(k, v)).join('')}</section>
    <section class="sdlove"><h3>${f.tone >= 7 ? '💔 연애 독설' : '💗 연애 한마디'}</h3><p class="big">${f.dokLove}</p><p>${f.love}</p></section>
    <section><h3>돈 · 일</h3><p><b>돈</b> ${f.money}</p><p><b>일</b> ${f.work}</p>${f.notes.length ? `<p class="sdnote">${f.notes.join(' ')}</p>` : ''}</section>
    <section><h3>행운</h3><div class="sluck"><div><small>색</small><b><i style="background:${f.color.hex}"></i>${f.color.name}</b></div><div><small>숫자 · 재미로</small><b>${f.numbers.join(' · ')}</b></div><div><small>방향</small><b>${f.dir}</b></div></div>
      ${!past && lucky ? `<div class="sdgame" data-play="${lg}" ${KB}><img src="${lucky.icon}" alt=""><div><small>오늘 어울리는 게임 · 지금 바로 할 수 있어요</small><b>${lucky.title}</b></div><span>플레이 →</span></div>` : ''}
      <button class="sdbtn ghost" data-fcal style="margin-top:10px">📅 운세 달력 · 지난 날 다시 보기</button></section>
    <section><h3>${me.name}의 사주 여덟 글자</h3><button class="typecta" data-type><span class="ti">🧩</span><span class="tx"><b>내 사주 유형 카드 · 친구와 궁합</b><small>카드로 저장하고 친구에게 보내 궁합 보기</small></span><span class="ar">›</span></button><div class="pils">${pil(S.hour, '시')}${pil(S.day, '일')}${pil(S.month, '월')}${pil(S.year, '년')}</div>
      <div class="fel">${EL.map(e => `<div><b class="e-${e}">${EN[e]}</b><s style="height:${S.elementCount[e] * 14 + 4}px" class="b-${e}"></s><small>${S.elementCount[e]}</small></div>`).join('')}</div></section>
    <section><h3>점쟁이들의 <em>깊은 풀이</em></h3><p class="sdsub">무료 미리보기를 먼저 보고, 마음에 들면 열어 보세요. 가격은 처음부터 다 보여 드려요.</p>${paid}</section>
    <p class="sdfoot">명리학(사주팔자) 규칙으로 계산한 전통 풀이이며 재미로 참고해 주세요. 행운 숫자는 복권 당첨을 예측하지 않아요. 특정인을 단정하지 않아요. 생년월일 원본은 내 폰에만 · AI 상담 때는 해석 요약만 보내고 저장하지 않아요.</p>`;
}
/* ── 운세 탭 (2026-10-30 A안 · 시안 shots/oad/02): 예전 운세 전체 화면을 탭으로 — 닫기 ✕ 대신 머리줄(운세 · 골드 · 톱니)과 아래 탭 ── */
const ftop = () => `<div class="ftop"><h1 class="ttl"><img class="jblogo" src="fortune/brand/c/logo_dark.svg" alt="점방" height="28"><span class="sr">점방 · 너의 하루를 안내하는 점방</span></h1><span class="tchips">${goldChip()}${helpBtn()}${gearBtn()}</span></div>`;
function renderFortune() {
  let me = null; try { me = JSON.parse(localStorage.getItem('oad_fortune_me') || 'null'); } catch { /* */ }
  const via = FVIA;
  if (!me) return `<div class="ftab sdpage new">${ftop()}<div class="fnew">${fortuneCardStatic()}<div class="rk-luckslot">${RS.luckHTML()}</div><p class="sdfoot">생년월일 원본은 내 폰에만 저장돼요 · 재미로 보는 운세예요</p></div></div>`;
  ex().then(() => {
    const m = FT, el = $('#ftab'); if (!el || tab !== 'fortune') return;
    const f = m.fortune(me, R.now()); m.markDay(R.keyOf(R.now()), { v: 1, f: 1 });
    el.innerHTML = `${ftop()}${fortuneBody(m, me, f, R.now(), false)}<div class="sdbtns"><button class="sdbtn ghost" data-fortune-edit>내 정보 고치기</button></div>`;
    if (via) { T.track('fortune_view', { ch: f.ch, score: f.total, past: 0, from: FFROM || (via === 'tab' ? 'tab' : via) }); FFROM = ''; }
  }).catch(er => { console.error(er); const el = $('#ftab'); if (el) el.querySelector('.fwait').textContent = '잠시 뒤 다시 열어 주세요'; });
  return `<div class="ftab sdpage" id="ftab">${ftop()}<div class="fwait serif">${me.name}, 잠깐 앉아 봐 · 읽는 중…</div></div>`;
}
function birthFields(v, who) {
  const opt = (a, b, x) => Array.from({ length: b - a + 1 }, (_, i) => a + i).map(n => `<option ${n === x ? 'selected' : ''}>${n}</option>`).join('');
  return `<label>${who} 이름<input name="name" maxlength="10" value="${v.name || ''}" placeholder="이름 또는 별명" required></label>
    <div class="seg"><label><input type="radio" name="cal" value="solar" ${v.cal !== 'lunar' ? 'checked' : ''}>양력</label><label><input type="radio" name="cal" value="lunar" ${v.cal === 'lunar' ? 'checked' : ''}>음력</label><label class="lp"><input type="checkbox" name="leap" ${v.leap ? 'checked' : ''}>윤달</label></div>
    <div class="row3"><label>년<select name="y">${opt(1930, R.now().getFullYear(), v.y || 1993)}</select></label><label>월<select name="m">${opt(1, 12, v.m || 1)}</select></label><label>일<select name="d">${opt(1, 31, v.d || 1)}</select></label></div>
    <div class="row3"><label>태어난 시<select name="h"><option value="">모름</option>${opt(0, 23, v.h)}</select></label><label>분<select name="mi">${opt(0, 59, v.mi || 0)}</select></label><label>태어난 곳<select name="lon">${CITIES.map(([n, l]) => `<option value="${l}" ${l === (v.lon ?? 126.98) ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="seg"><label><input type="radio" name="sex" value="f" ${v.sex === 'f' ? 'checked' : ''}>여성</label><label><input type="radio" name="sex" value="m" ${v.sex !== 'f' ? 'checked' : ''}>남성</label></div>`;
}
const readBirth = fd => { const n = k => fd.get(k) === '' || fd.get(k) == null ? null : Number(fd.get(k)); return { name: String(fd.get('name')).trim().slice(0, 10) || '그 사람', y: n('y'), m: n('m'), d: n('d'), h: n('h'), mi: n('h') == null ? 0 : n('mi'), cal: fd.get('cal'), leap: !!fd.get('leap'), lon: n('lon') || null, sex: fd.get('sex') }; };
/* 연애 독설 5종에 만 19세 미만이 들어왔을 때(공유 링크 · 바로가기 · 카드 어디서든): 막지 않고 다른 길 — 이미 산 풀이는 그대로 보여 줌 */
function adultOnly() {
  sdOff(); fSheet(`<div class="intro"><h2>이 운세는 만 19세 이상만 볼 수 있어요</h2><p class="fsub">연애 · 외도 같은 어른 주제를 다뤄서 나이를 확인하고 있어요.<br>친구가 보낸 궁합은 같이 볼 수 있어요!</p>
    <div class="stack"><button class="sdbtn" data-paid="compat">우리 궁합 보기</button><button class="btn ghost" data-fortune>오늘의 운세로</button></div></div>`);
  $('#sheet .panel').classList.add('sdpanel'); T.track('adult_block');
}
/* 결제 직전 확인 한 줄 (카드 · 골드 공통): 미리 체크하지 않음 · 체크해야 진행 · 체크하면 기록(adult_ok, 기기번호만) → true / 닫으면 false */
function adultCheck(id, label) {
  sdOff();   /* 풀이 화면은 접어 두고 시트로 — 취소하면 그 칸으로 돌아가 풀이 화면이 다시 보임 (park) */
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; onSheetClose = null; if (v) closeSheet(); res(v); };
    fSheet(`<div class="intro paysheet"><h2>🔞 결제 전에 확인해 주세요</h2>
      <label class="adultck"><input type="checkbox" id="adultOk"><span><b>만 19세 이상이에요.</b> 연애 · 외도를 다루는 성인용 풀이라는 걸 알고 볼게요.</span></label>
      <p class="adultmsg" id="adultMsg" hidden>만 19세 이상인지 먼저 체크해 주세요</p>
      <div class="stack"><button class="sdbtn" id="adultGo">${label}</button><button class="btn ghost" data-close>취소</button></div></div>`);
    $('#sheet .panel').classList.add('sdpanel');
    onSheetClose = () => { if (!done) { done = true; res(false); } };
    const ck = $('#adultOk'), go = $('#adultGo'), sync = () => go.classList.toggle('off', !ck.checked);
    sync(); ck.onchange = sync;
    go.onclick = () => { if (!ck.checked) { const msg = $('#adultMsg'); msg.hidden = false; go.classList.remove('shake'); void go.offsetWidth; go.classList.add('shake'); return; } T.track('adult_ok', { id }); fin(true); };
  });
}
async function partnerForm(id = 'cheating') {
  const m = await ft(), PR = m.paidOf(id), me = m.loadMe(); if (!me) return fortuneForm();
  if (m.isAdultFortune(id) && m.isUnder19(me) && !boughtFn(m, me)(id) && !acctHas(id)) return adultOnly();
  if (PR.solo) { T.track('paid_open', { product: id }); return paidPage(id); }   /* 내 사주만 보는 상품은 입력 없이 바로 미리보기 */
  const p = m.loadPartner(id) || { sex: me.sex === 'm' ? 'f' : 'm' }, [ttl, sub, who] = PR.form;
  sdOff(); fSheet(`<form class="fform sdform" id="pForm"><h2>${ttl}</h2><p class="fsub">${sub}</p>${birthFields(p, who)}<div class="stack"><button class="sdbtn" type="submit">${PR.title} 무료 미리보기</button></div></form>`);
  $('#sheet .panel').classList.add('sdpanel');
  $('#pForm').onsubmit = async e => { e.preventDefault(); const v = readBirth(new FormData(e.target)); try { await m.paidPreview(id, me, v); m.savePartner(v, id); } catch { toast('날짜를 다시 확인해 주세요'); return; } T.track('partner_form', { product: id, hour: v.h == null ? 0 : 1 }); park(); paidPage(id); };   /* 입력 시트는 접어 둠 → 풀이에서 뒤로가기 = 입력 */
}
const acctHas = id => { const me = A.current(); return !!(me && (me.items || []).some(x => x.startsWith(`fortune:${id}:`))); };
/* 카드 결제 완료: 주문번호 + 복원 코드 (로그인했으면 '계정에 저장됨') → 전체 풀이 */
function payDone(product, r) {
  const open = product === 'pack' ? 'newyear' : product, txt = `원어데이 주문번호 ${r.orderId}${r.code ? ` · 복원 코드 ${r.code}` : ''}`;
  fSheet(`<div class="intro paysheet"><h2>🎉 결제 완료</h2><p class="fsub">${r.saved ? '내 계정에 저장됐어요 · 다른 기기에서 로그인해도 다시 볼 수 있어요' : '이 풀이는 이 기기에 저장돼요 · 다른 기기나 브라우저에서 다시 보려면 아래 두 가지를 적어 두세요'}</p>
    <div class="payrow"><span>주문번호</span><b style="font-size:13px">${r.orderId}</b></div>${r.code ? `<div class="payrow"><span>복원 코드</span><b>${r.code}</b></div>` : ''}
    <p class="paynote">다시 받기: 설정 → 내 구매 → ‘주문번호로 다시 받기’ · 문의할 때도 주문번호를 알려 주세요</p>
    <div class="stack"><button class="sdbtn" data-mypaid="${open}">전체 풀이 보기</button><button class="btn ghost" id="payCopy">주문번호 · 코드 복사</button></div></div>`);
  $('#sheet .panel').classList.add('sdpanel');
  $('#payCopy').onclick = () => navigator.clipboard.writeText(txt).then(() => toast('복사했어요'), () => toast(txt));
}
// 유료 풀이 화면 (5종 공용): 무료 미리보기(점수 · 근거 · 무료 섹션 2개 + 잠긴 섹션 흐림) → 결제하면 서버에서 전체 본문
async function paidPage(id = 'cheating') {
  const m = await ft(), PR = m.paidOf(id), C = m.CHARS[PR.ch], me = m.loadMe(), pt = me && m.pairOf(id, me);
  if (!me) return fortuneForm(); if (!pt) return partnerForm(id);
  if (m.isAdultFortune(id) && m.isUnder19(me) && !boughtFn(m, me)(id) && !acctHas(id)) return adultOnly();   /* 산 건 나이와 관계없이 다시 보기 */
  let rp = await m.paidPreview(id, me, pt), paid = false;
  // 이 두 사람을 결제했으면 서버에서 전체 풀이를 받아 옴 (유료 본문은 이 앱 코드에 없음)
  let rc = P.ON && P.receiptFor(id, m.toInput(me), m.toInput(pt));
  /* 이 기기엔 없지만 계정에 산 기록이 있으면(다른 기기 · 다른 브라우저에서 산 것) 계정에서 영수증을 다시 받아 옴 */
  if (!rc && P.ON && acctHas(id)) { try { const r = await A.call({ act: 'restore', product: id, me: m.toInput(me), partner: m.toInput(pt) }); P.keepReceipt(r.receipt, m.toInput(me), m.toInput(pt)); rc = P.receiptFor(id, m.toInput(me), m.toInput(pt)); T.track('receipt_restore', { how: 'account', product: id }); } catch { /* 다른 사람 정보로 산 것 → 미리보기 그대로 */ } }
  if (rc) { try { rp = await P.report(rc, m.toInput(me), m.toInput(pt)); paid = true; } catch (e) { toast(e.message); } }
  const pk = paid ? null : (await import('./fortune/peek.js?v=1587d53373')).peek(id, rp, me, pt, m);   /* 궁금증 설계: 개인화 부제 · 첫 문장 앞부분 · 절벽 (fortune/peek.js) */
  let lk = 0;
  const lvlCol = PR.cols[rp.grade.level], locked = rp.sections.filter(s => !s.free).length, gold = gnum(fgold(id, PR.price)), life = rp.line === 'life', paidGold = !FG() && PR.price > 3900, prWon = fwon(id, PR.price);
  /* 가려진 시기: 미리보기엔 ██ · 결제 후 서버가 계산한 같은 값 */
  const teas = rp.teasers && rp.teasers.length ? `<div class="tzs">${rp.teasers.map(t => `<div class="tz"><small>${t.label}</small><b>${t.value || '██'}</b></div>`).join('')}</div>` : '';
  const chart = rp.chart ? `<section class="rsec"><small>2027 · 열두 달</small><h3>월별 총운 그래프</h3><div class="ych">${rp.chart.map(x => `<div><s style="height:${Math.max(6, x.score - 30)}px"></s><b>${x.score}</b><small>${x.label}</small></div>`).join('')}</div></section>` : '';
  const cal = rp.calendar ? `<section class="rsec"><small>${rp.ym ? `${rp.ym.slice(0, 4)}년 ${Number(rp.ym.slice(5))}월` : '앞으로 90일'}</small><h3>${PR.cal || '달력'}</h3><div class="wcal">${rp.calendar.map(d => `<span class="lv${d.level}"><b>${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8))}</b>${'★'.repeat(d.level)}</span>`).join('') || '<p>이번 90일엔 크게 겹치는 날이 없어요</p>'}</div></section>` : '';
  const sec = s => s.free || (paid && s.body) ? `<section class="rsec"><small>${s.chapter}</small><h3>${s.title}</h3>${s.body.map(x => `<p>${x}</p>`).join('')}</section>`
    : `<section class="rsec lock"><small>${s.chapter} · 🔒 잠긴 장</small><h3>${s.title}</h3>${pk && pk.sub[s.id] ? `<p class="psub">${pk.sub[s.id]}</p>` : ''}<p class="plead">${pk && pk.lead[s.id] ? pk.lead[s.id] : ''} <span class="blur">${life ? '이 흐름은 ██월 무렵 가장 또렷해지는데, 그때 ████ 쪽을 먼저 챙기면 한 해의 결이 달라져요. 자세한 날짜와 이유는 ██에서 이어져요.' : '이 부분은 두 사람 원국이 만나는 자리에서 갈라지는데, ██월 무렵의 흐름과 ████의 기운이 겹치는 지점에서 결이 달라져요. 그 이유와 대처는 ██에서 이어져요.'}</span></p></section>`
      + (++lk % 3 === 0 && lk < locked ? `<div class="pinbuy"><span>잠긴 ${locked - lk}장이 더 있어요</span><button class="sdbtn ghost" data-buy="${id}">🔓 이어서 전부 읽기 · ${prWon}</button></div>` : '');
  const q = PR.q.replace('{p}', pt.name).replace('{me}', me.name).replace('{m}', rp.ym ? Number(rp.ym.slice(5)) : '');
  const wasOpen = sdOpen; sdClose('keep'); sdOpen = wasOpen;   /* 운세 상세 위에서 바로 열 때(solo) 화면이 두 겹 되지 않게 */
  const el = document.createElement('div'); el.id = 'sd'; el.innerHTML = `<div class="sdpage">
    <button class="sdx" data-sd-close aria-label="닫기">✕</button>
    <div class="sdhero">${face(m, PR.ch, 'lg')}<div class="sdheroin"><div class="sdtag">${C.name}의 ${PR.title} · ${paid ? '전체 풀이 · 결제 완료' : '무료 미리보기'}</div><h1>${q}</h1>
      <div class="gauge"><div class="gv" style="--p:${rp.score};--c:${lvlCol}"><b>${rp.score}</b><small>${rp.gauge || '바람기 지수'}</small></div><div class="gl" style="color:${lvlCol}">${rp.grade.label}</div></div></div><span class="seal lg">${C.seal}</span></div>
    ${paid ? '' : `<div class="pcbuy"><div><b>전체 풀이 · 잠긴 ${locked}장</b><small>아래 목차와 무료 미리보기를 먼저 읽어 보세요</small></div><button class="sdbtn" data-buy="${id}">전체 풀이 열기 · ${prWon}</button></div>`}
    <section><blockquote>“${rp.grade.summary}”</blockquote>${rp.factors.length ? `<div class="factors">${rp.factors.map(f => `<span${f.points < 0 ? ' style="opacity:.6"' : ''}>${f.points < 0 ? '−' : ''}${f.label}</span>`).join('')}</div>` : ''}</section>
    ${teas}${rp.share ? `<div class="shbtn"><button class="sdbtn ghost" data-share="${id}"><span class="nos">💌 궁합 결과 링크 보내기 (점수 · 한 줄만)</span><span class="yos">🔗 링크 복사</span></button><button class="sdbtn ghost" data-sharecard="${id}">🖼 카드 이미지 저장</button></div>` : ''}
    ${paid ? '' : `<section class="ptoc"><h3>이 풀이에 들어 있는 것 <small>${rp.sections.length}장 중 ${rp.sections.length - locked}장 무료</small></h3><ol>${rp.sections.map(s => `<li class="${s.free ? 'fr' : 'lk'}"><i>${s.free ? '무료' : '🔒'}</i><div><b>${s.title}</b>${!s.free && pk.sub[s.id] ? `<small>${pk.sub[s.id]}</small>` : ''}</div></li>`).join('')}</ol></section>`}
    ${rp.sections.filter(s => s.free).map(sec).join('')}
    ${paid ? '' : `<div class="pcliff"><small>${pk.who}</small><p>${pk.cliff}</p></div>`}
    ${paid ? '' : `<div class="paywall"><b>${life ? '여기서부터 자세히 볼게요.' : '여기서부터 진짜다.'}</b><p>남은 ${locked}개 풀이 — ${PR.lock}${teas ? ' · 위에 가려진 시기도 실제 계산값 그대로 열려요' : ''}</p>
      <button class="sdbtn" data-buy="${id}">${FG() ? coin(18) : ''}전체 풀이 열기 · ${prWon}</button>${FG() && A.current() ? `<small class="gfmine">내 골드 ${gnum(goldOf())}${goldOf() < fgold(id, PR.price) ? ` · ${gnum(fgold(id, PR.price) - goldOf())}골드 모자라면 상점에서 채워요` : ''}</small>` : ''}${A.ON && !FG() ? `<button class="sdbtn ghost gfort" data-gfort="${id}">🪙 ${gold}골드로 열기${paidGold ? ' (충전 골드)' : ''}${A.current() ? ` · 내 골드 ${gnum(goldOf())}` : ''}</button>` : ''}<small>한 번 결제하면 ${PR.monthly ? `${rp.ym ? Number(rp.ym.slice(5)) : ''}월 풀이는` : PR.solo ? '내 풀이는' : '이 두 사람 풀이는'} 계속 볼 수 있어요${FG() ? ' · 모은 골드(보너스 포함)로 열어요' : paidGold ? ' · 보너스 골드는 입문 운세에만 쓸 수 있어요' : ' · 보너스 골드도 쓸 수 있어요'}${PR.monthly ? ' · 21일부터는 다음 달 운세로 팔아요' : ''}</small>${FG() ? '' : agreeNote()}</div>`}
    ${chart}${cal}
    ${rp.sections.filter(s => !s.free).map(sec).join('')}
    ${paid ? '' : `<div class="paywall"><button class="sdbtn" data-buy="${id}">🔓 ${prWon}에 전부 열기</button></div>`}
    <p class="sdfoot">${life ? `명리학 규칙으로 계산한 전통 풀이이며 재미로 참고해 주세요.${id === 'wealth' ? ' 복권 번호를 알려 주지 않고, 복권 · 투자 결과를 예측하거나 보장하지 않아요.' : ''}${id === 'newyear' ? ' 건강 · 시험 결과를 단정하지 않아요.' : ''} 생년월일 원본은 내 폰에만 저장돼요.` : `사주 원국의 경향을 풀이한 것으로 특정인의 실제 행동이나 마음을 단정하지 않아요. 재미로 참고해 주세요.${id === 'after' ? ' 법률 · 상담이 필요한 일은 전문가와 상의해 주세요.' : ''} 두 사람 정보는 이 기기에만 저장돼요.`}${m.isAdultFortune(id) ? (paid ? ' 사주는 사실 확인이 아니에요. 궁금한 건 대화로 확인하세요.' : ' 만 19세 이상 · 연애 · 외도 등 성인 주제를 다뤄요. 사주는 재미로 보는 참고용이에요.') : ''}</p>
    <div class="sdbtns">${PR.solo ? '<button class="sdbtn ghost" data-fortune-edit>내 정보 고치기</button>' : `<button class="sdbtn ghost" data-paid-edit="${id}">그 사람 정보 고치기</button>`}<button class="sdbtn" data-sd-close>닫기</button></div></div>`;
  document.body.append(el); document.body.style.overflow = 'hidden'; if (!sdOpen) { sdOpen = true; sdOver = takePark(); hpush({ sd: 1 }); }
  T.track(paid ? 'report_view' : 'paywall_view', { product: id, score: rp.score, level: rp.grade.level, from: FFROM || 'other' }); FFROM = '';
}
/* ── 신년 패키지: 신년운세 + 2개 고르기 (이미 산 건 빼고 표시 · 가격 먼저) ── */
async function fortunePack() {
  const m = await ft(), me = m.loadMe(); if (!me) return fortuneForm();
  const PK = m.PACK, has = boughtFn(m, me), gold = gnum(fgold('pack', PK.price)), pkWon = fwon('pack', PK.price);
  if (has(PK.base)) return toast('신년운세를 이미 가지고 있어요 · 나머지는 낱개로 골라 보세요');
  const row = id => { const p = m.paidOf(id), owned = has(id), needPt = id === 'compat' && !m.loadPartner('compat');
    return `<label class="pkrow${owned ? ' off' : ''}"><input type="checkbox" name="pk" value="${id}" ${owned ? 'disabled' : ''}><b>${p.title}</b><span>${owned ? '이미 있어요' : `낱개 ${fwon(id, p.price)}${needPt ? ' · 상대 정보 필요' : ''}`}</span></label>`; };
  sdOff(); fSheet(`<form class="intro paysheet" id="pkForm"><h2>🎁 ${PK.title}</h2><p class="fsub">${FG() ? pkWon : `${pkWon} · 충전 골드 ${gold}`} — 신년운세(${fwon(PK.base, m.paidOf(PK.base).price)})에 아래에서 <b>2개</b>를 더해요</p>
    <div class="pkrow on"><b>2027 정미년 신년운세</b><span>기본 포함</span></div>${PK.picks.map(row).join('')}
    <p class="paynote">이번 달 운세 · 합격운은 지금 팔리는 달(${Number(m.curYm().slice(5))}월) 기준이에요. 결제 후 고른 풀이가 모두 바로 열려 단순 변심 환불은 제한돼요.</p>${FG() ? '' : agreeNote()}
    <div class="stack"><button class="sdbtn" type="submit" data-how="${FG() ? 'gold' : 'won'}" data-label="${FG() ? `🪙 ${gold}골드로 열기` : `${pkWon}로 결제하기`}" disabled>2개를 골라 주세요</button>${A.ON && !FG() ? `<button class="sdbtn ghost" type="submit" data-how="gold" disabled>🪙 충전 골드 ${gold}로 열기</button>` : ''}<button class="btn ghost" type="button" data-close>닫기</button></div></form>`);
  $('#sheet .panel').classList.add('sdpanel');
  const f = $('#pkForm'), picks = () => [...f.querySelectorAll('input[name=pk]:checked')].map(x => x.value);
  f.onchange = e => { if (picks().length > 2) e.target.checked = false; const n = picks().length; f.querySelectorAll('input[name=pk]:not([disabled])').forEach(x => x.parentElement.classList.toggle('pkdim', n >= 2 && !x.checked)); f.querySelectorAll('[data-how]').forEach(b => { b.disabled = n !== 2; }); const won1 = f.querySelector('[data-label]'); won1.textContent = n === 2 ? won1.dataset.label : `${2 - n}개 더 골라 주세요`; };
  f.onsubmit = e => { e.preventDefault(); const how = (e.submitter && e.submitter.dataset.how) || 'won'; packBuy(picks(), how, e.submitter); };
}
async function packBuy(picks, how, btn) {
  const m = await ft(), me0 = m.loadMe(); if (picks.length !== 2) return;
  if (picks.includes('compat') && !m.loadPartner('compat')) { closeSheet(); toast('궁합 상대 정보를 먼저 넣어 주세요'); return partnerForm('compat'); }
  const me = m.toInput(me0), pt = picks.includes('compat') ? m.toInput(m.loadPartner('compat')) : null, extra = { picks, ym: m.curYm() };
  T.track('pack_click', { picks: picks.join(','), how });
  if (how === 'gold') {
    if (!A.current()) { closeSheet(); return needLogin('골드로 열려면 로그인해 주세요'); }
    btn.disabled = true; btn.textContent = '여는 중…';
    try { const r = await A.call({ act: 'spend', what: 'pack', me, partner: pt, ...extra, ch: CHN() }); keepMany(r.receipts || []); T.track('gold_spend', { what: 'pack' }); A.refresh().catch(() => {}); closeSheet(); toast('신년 패키지가 열렸어요'); paidPage('newyear'); }
    catch (e) { if (e.short) { closeSheet(); return FG() ? shop(`골드가 ${gnum(e.need - ((e.gold && e.gold.total) || 0))}개 모자라요`, 'fort', e.need - ((e.gold && e.gold.total) || 0), 'pack') : shop(`충전한 골드가 ${gnum(e.need - ((e.gold && e.gold.paid) || 0))}개 모자라요 (보너스 골드는 입문 운세에만)`); } toast(e.message); btn.disabled = false; btn.textContent = '다시 시도'; }
    return;
  }
  if (PV.store()) return storeBuy('oad_fortune_pack', async x => {   /* 원스토어: 패키지 값의 충전 골드 → 바로 그 골드로 엶 (os = 이 결제 · 받은 골드만큼 정확히) */
    try { const r = await A.call({ act: 'spend', what: 'pack', me, partner: pt, ...extra, os: x.purchaseId, ch: CHN() }); keepMany(r.receipts || []); T.track('pay_done', { product: 'pack', via: PV.name() }); A.refresh().catch(() => {}); closeSheet(); toast('신년 패키지가 열렸어요'); paidPage('newyear'); }
    catch (e) { toast(`골드로 넣어 두었어요 · ${e.message}`); }
  });
  const c = await P.config(); if (c.mode === 'off') { closeSheet(); return payReadyOnly(c, 'pack', { fortune: true, cancel: () => closeSheet() }); }
  const tk = A.current() ? await A.token().catch(() => '') : '';
  let o; try { o = await P.order('pack', me, pt, extra, tk); } catch (e) { return toast(e.message); }
  closeSheet();
  webPay(o, c, { title: `🎁 ${m.PACK.title}`, note: `신년운세 + ${picks.map(id => m.paidOf(id).title).join(' + ')} · 결제 후 바로 열리는 콘텐츠라 단순 변심 환불은 제한돼요.`, agree: agreeNote(), fortune: true, me, pt, cancel: () => closeSheet(), done: r => { closeSheet(); payDone('pack', r); } });
}
/* ── 🔥 7일 연속 출석 선물: 입문 운세 1회 무료 (계정당 한 번 · 서버가 막음 · 이 기기도 한 번) ── */
function freebieOk() { try { return R.state().streak.count >= 7 && localStorage.getItem('oad_freebie') !== '1'; } catch { return false; } }
async function freebieOpen() {
  const m = await ft(), me = m.loadMe(); if (!me) return fortuneForm();
  const has = boughtFn(m, me), ids = m.PAID.filter(p => p.entry);
  sdOff(); fSheet(`<div class="intro paysheet"><h2>🔥 ${R.state().streak.count}일 연속 출석 선물</h2><p class="fsub">입문 운세 하나를 무료로 열어 드려요 (계정당 한 번${PV.store() ? ' · 원스토어 계정' : ' · 로그인 필요'})</p>
    ${ids.map(p => `<button class="sdbtn ${has(p.id) ? 'ghost' : ''}" data-fbclaim="${p.id}" ${has(p.id) ? 'disabled' : ''}>${p.title} (${fwon(p.id, p.price)}) ${has(p.id) ? '· 이미 있어요' : '무료로 열기'}</button>`).join('')}
    <div class="stack"><button class="btn ghost" data-close>나중에</button></div></div>`);
  $('#sheet .panel').classList.add('sdpanel');
}
async function freebieClaim(id, b) {
  if (!A.current()) { closeSheet(); return needLogin('출석 선물은 로그인하고 받을 수 있어요'); }
  const m = await ft(), me0 = m.loadMe(), me = m.toInput(me0), pt = m.toInput(m.pairOf(id, me0));
  b.disabled = true; b.textContent = '여는 중…';
  try { const r = await A.call({ act: 'freebie', what: id, me, partner: pt, ch: CHN() }); P.keepReceipt(r.receipt, me, pt); localStorage.setItem('oad_freebie', '1'); T.track('freebie', { what: id }); closeSheet(); toast('출석 선물이 열렸어요 🎁'); paidPage(id); }
  catch (e) { if (e.used) { try { localStorage.setItem('oad_freebie', '1'); } catch { /* */ } } closeSheet(); toast(e.message); go(tab); }
}
/* 링크 공유 (2026-11-02 대표 제보): 그림 파일을 같이 보내면 안드로이드 카카오톡 · 인스타가 글 · 주소를 버리고 그림만 보냄 → 받은 사람이 들어올 길이 없었음
   그래서 공유 단추는 주소만 보냄 — 주소의 공유 페이지(s/…, tools/share_og.mjs)가 메신저 미리보기에 카드 그림을 크게 띄움 · 공유 창이 없으면 복사 */
/* 공유 주소를 채널별로 (12-05 대표 · 토스페이먼츠 붙기 전까지 원스토어와 웹을 따로 관리 · team/dev/inbox/261205-director-share-split.md)
   원스토어 앱 안(PV.store) → 받는 사람도 원스토어로: <사이트>store/?utm_source=share&utm_medium=onestore&utm_content=<무엇> (공유 글의 점수 · 유형은 그대로)
   웹 → 실서버 빌드는 늘 https://oneaday.kr/ (원스토어 앱이 www 로 열어도 www 없이) · 테스트 서버 · 실서버 미리보기(OAD_VIEW)는 지금 주소 그대로 */
const SITE = 'https://oneaday.kr/';
const shareBase = () => (R.PROD && !window.OAD_VIEW ? SITE : location.origin + location.pathname.replace(/[^/]*$/, ''));
const shareTo = (path, what) => (PV.store() ? `${shareBase()}store/?utm_source=share&utm_medium=onestore&utm_content=${encodeURIComponent(what)}` : shareBase() + path);
async function shareLink(title, text, url) {
  if (navigator.share && !LK.active()) { try { await navigator.share({ title, text, url }); return 'link'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; } }   /* 원스토어 앱 안은 공유 창이 막혀 있어 바로 복사(12-05) */
  /* 2026-12-01 대표 실서버 제보: 원스토어 앱 안(틀 속 iframe)은 공유 창 · clipboard API 가 다 막혀 긴 주소가 알림으로 그대로 떴음 → 옛 복사(execCommand)까지 · 그래도 안 되면 주소 칸 시트(눌러 길게 복사) */
  if (await I.copyText(`${text} ${url}`)) { toast('링크를 복사했어요 · 친구에게 붙여 넣어 보내 주세요'); return 'copy'; }
  linkSheet(url); return 'shown';
}
function linkSheet(url) {
  openSheet(`<div class="intro"><h2>친구에게 보낼 링크</h2><p class="fsub">아래 칸을 길게 눌러 복사한 뒤 카카오톡 · 문자에 붙여 넣어 주세요</p></div>
    <textarea class="linkbox" readonly rows="3" style="width:100%;box-sizing:border-box;font-size:14px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);resize:none">${esc(url)}</textarea>
    <div class="stack"><button class="btn" data-linkcopy>복사</button><button class="btn ghost" data-close>닫기</button></div>`);
  const box = $('#sheet .linkbox'); if (box) { box.focus(); box.select(); }
  const b = $('#sheet [data-linkcopy]'); if (b) b.onclick = async () => { box && box.select(); const ok = await I.copyText(url); if (ok) { closeSheet(); toast('링크를 복사했어요 · 친구에게 붙여 넣어 보내 주세요'); } else toast('칸을 길게 눌러 복사해 주세요'); };
}
/* 카드 그림 저장 (보조 단추): 그림 파일 공유 창 또는 내려받기 — 그림 맨 아래에 oneaday.kr 가 적혀 있어 그림만 퍼져도 찾아올 수 있음 */
async function saveImage(blob, name) {
  if (LK.active()) { LK.showShot(blob); return 'shot'; }   /* 원스토어 앱 안: 내려받기 · 공유 창이 막혀 있음 → 캡처 안내 (11-28) */
  const file = new File([blob], name, { type: blob.type || 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return 'file'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('카드 그림을 저장했어요'); return 'download';
}
/* 궁합 결과 공유: 점수 · 등급 · 한 줄만 (이름 · 생년월일 없음) — 링크는 등급별 공유 페이지 s/c/<등급>.html → /?from=compat (친구도 무료 운세 · 유형 테스트로) */
const CGRADE = ['effort', 'tune', 'good', 'best'];   /* grade.level 0~3 (life.ts GRADES.compat: 노력형 · 맞춰 가는 · 잘 맞는 · 찰떡) */
async function compatShare(id) {
  const m = await ft(), me = m.loadMe(), pt = me && m.pairOf(id, me); if (!pt) return null;
  const rp = await m.paidPreview(id, me, pt); return rp.share ? { sh: rp.share, g: CGRADE[rp.grade.level] || 'tune' } : null;
}
async function shareCompat(id) {
  const c = await compatShare(id); if (!c) return;
  const how = await shareLink(`우리 궁합 ${c.sh.score}점 · ${c.sh.label}`, `우리 궁합 ${c.sh.score}점 · ${c.sh.label} — 원어데이에서 내 오늘의 운세도 무료로 봐요 →`, shareTo(`s/c/${c.g}.html`, 'compat'));
  T.track('share_card', { product: id, score: c.sh.score, how });
}
async function saveCompatCard(id) {
  const c = await compatShare(id); if (!c) return; const sh = c.sh;
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 1350); g.addColorStop(0, '#2a0f1c'); g.addColorStop(1, '#0d0b0c'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  x.textAlign = 'center'; x.fillStyle = '#E8C98A'; x.font = '600 44px serif'; x.fillText('해솔선녀의 우리 궁합', 540, 220);
  x.fillStyle = '#FF6FA0'; x.font = '900 300px serif'; x.fillText(String(sh.score), 540, 640);
  x.fillStyle = '#fff'; x.font = '800 72px serif'; x.fillText(sh.label, 540, 790);
  x.fillStyle = '#ddd'; x.font = '44px sans-serif'; const words = sh.line.split(' '); let ln = '', y = 900; for (const w of words) { if (x.measureText(ln + w).width > 880) { x.fillText(ln, 540, y); ln = ''; y += 62; } ln += w + ' '; } x.fillText(ln, 540, y);
  x.strokeStyle = 'rgba(232,201,138,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(340, 1170); x.lineTo(740, 1170); x.stroke();
  x.fillStyle = '#E8C98A'; x.font = '700 64px sans-serif'; x.fillText('oneaday.kr', 540, 1248);
  x.fillStyle = '#aaa'; x.font = '34px sans-serif'; x.fillText('원어데이 · 오늘의 운세 · 사주 유형 테스트 무료', 540, 1302);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const how = await saveImage(blob, 'oneaday-compat.png');
  T.track('share_card', { product: id, score: sh.score, how: 'image_' + how });
}
/* 궁합 공유 링크로 들어온 친구: 나도 무료로 (유형 테스트 · 오늘의 운세) */
function compatLanding() {
  fSheet(`<div class="intro"><h2>💞 친구가 궁합 결과를 보냈어요</h2><p class="fsub">원어데이에선 오늘의 운세와 사주 유형 테스트가 무료예요. 생년월일만 넣으면 30초, 이 폰에서만 계산해요.</p>
    <div class="stack"><button class="sdbtn" data-type>🔮 내 사주 유형 보기 (무료)</button><button class="sdbtn ghost" data-tab-go="fortune">🌙 오늘의 운세 무료로 보기</button><button class="btn ghost" data-close>나중에</button></div></div>`);
}
// 결제: 토스 키가 있으면 토스 결제창, 테스트 서버는 모의 결제, 그 밖에는 '곧 열려요'
async function buy(product) {
  if (PV.store()) {   /* 원스토어: 그 운세 값만큼의 충전 골드를 사서 바로 그 골드로 엶 (영수증 · 계정 연결은 골드로 산 것과 같음 · os = 이 결제 → 받은 골드만큼 정확히 빠짐) */
    const m = await ft(), me0 = m.loadMe(), me = m.toInput(me0), pt = m.toInput(m.pairOf(product, me0)), PR = m.paidOf(product);
    const adult = m.isAdultFortune(product); if (adult) { if (m.isUnder19(me0)) return adultOnly(); if (!(await adultCheck(product, `${fwon(product, PR.price)} 결제하기`))) return paidPage(product); }
    T.track('pay_click', { product, via: PV.name() });
    return storeBuy('oad_fortune_' + product, async x => {
      try { const r = await A.call({ act: 'spend', what: product, me, partner: pt, adult, os: x.purchaseId, ch: CHN() }); P.keepReceipt(r.receipt, me, pt); T.track('pay_done', { product, via: PV.name() }); A.refresh().catch(() => {}); sdClose(); toast('전체 풀이가 열렸어요'); paidPage(product); }
      catch (e) { toast(`골드로 넣어 두었어요 · ${e.message}`); }
    });
  }
  const c = await P.config();
  if (c.mode === 'off') { sdOff(); return payReadyOnly(c, product, { fortune: true, cancel: () => { if (!closeSheet()) paidPage(product); } }); }
  const m = await ft(), me0 = m.loadMe(), me = m.toInput(me0), pt = m.toInput(m.pairOf(product, me0)), PR = m.paidOf(product);
  const adult = m.isAdultFortune(product); if (adult) { if (m.isUnder19(me0)) return adultOnly(); if (!(await adultCheck(product, `${won(PR.price)} 결제하기`))) return paidPage(product); }
  const tk = A.current() ? await A.token().catch(() => '') : '';   /* 로그인 상태면 주문을 계정에 연결 */
  let o; try { o = await P.order(product, me, pt, adult ? { adult: true } : null, tk); } catch (e) { return toast(e.message); }
  sdOff();
  webPay(o, c, { title: `🔓 ${PR.title} 전체 풀이`, note: '결제 후 풀이가 바로 제공되어 단순 변심 환불은 제한돼요 (오류 · 중복 결제는 전액 환불).', agree: agreeNote(), fortune: true, me, pt,
    cancel: () => { if (!closeSheet()) paidPage(product); },   /* 접어 둔 풀이 화면이 있으면 그대로 돌아옴 */
    done: r => { closeSheet(); payDone(product, r); } });
}
function fortuneForm() {
  let me = null; try { me = JSON.parse(localStorage.getItem('oad_fortune_me') || 'null'); } catch { /* */ } me ||= { name: '', y: 1995, m: 1, d: 1, cal: 'solar', sex: 'f', h: null, mi: 0, lon: 126.98 };
  const opt = (a, b, v) => Array.from({ length: b - a + 1 }, (_, i) => a + i).map(n => `<option ${n === v ? 'selected' : ''}>${n}</option>`).join('');
  sdOff(); fSheet(`<form class="fform sdform" id="fForm"><h2>사주를 내놔라</h2><p class="fsub">태어난 시까지 넣어야 제대로 읽는다. 생년월일 원본은 내 폰에만 · AI 상담 때는 해석 요약만 보내고 저장하지 않아요.</p>
    <label>이름<input name="name" maxlength="10" placeholder="이름 또는 별명" value="${me.name}" required></label>
    <div class="seg"><label><input type="radio" name="cal" value="solar" ${me.cal !== 'lunar' ? 'checked' : ''}>양력</label><label><input type="radio" name="cal" value="lunar" ${me.cal === 'lunar' ? 'checked' : ''}>음력</label><label class="lp"><input type="checkbox" name="leap" ${me.leap ? 'checked' : ''}>윤달</label></div>
    <div class="row3"><label>년<select name="y">${opt(1930, R.now().getFullYear(), me.y)}</select></label><label>월<select name="m">${opt(1, 12, me.m)}</select></label><label>일<select name="d">${opt(1, 31, me.d)}</select></label></div>
    <div class="row3"><label>태어난 시<select name="h"><option value="">모름</option>${opt(0, 23, me.h)}</select></label><label>분<select name="mi">${opt(0, 59, me.mi)}</select></label><label>태어난 곳<select name="lon">${CITIES.map(([n, l]) => `<option value="${l}" ${l === me.lon ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="seg"><label><input type="radio" name="sex" value="f" ${me.sex !== 'm' ? 'checked' : ''}>여성</label><label><input type="radio" name="sex" value="m" ${me.sex === 'm' ? 'checked' : ''}>남성</label></div>
    ${SY.fmeAllowed() ? `<label class="lp" style="display:flex;gap:8px;align-items:center;font-size:13px;margin:4px 0 0"><input type="checkbox" name="cloud" ${SY.fmeOn() ? 'checked' : ''}>다른 기기에서도 이어 보려고 계정에 저장해요</label>` : `<p class="fsub" style="font-size:12px;margin:2px 0 0">이 기기에만 저장돼요 · 다른 기기에서는 다시 넣어야 해요${A.current() || (R.PROD && !R.PROD_FME_OPEN) ? '' : ' (로그인하면 계정에 저장할 수 있어요)'}</p>`}
    <div class="stack"><button class="sdbtn" type="submit">오늘의 신점 보기</button>${localStorage.getItem('oad_fortune_me') ? '<button class="btn ghost small" type="button" data-fortune-del>내 정보 지우기</button>' : ''}</div></form>`);
  $('#fForm').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target), n = k => fd.get(k) === '' || fd.get(k) == null ? null : Number(fd.get(k));
    const v = { name: String(fd.get('name')).trim().slice(0, 10) || '나', y: n('y'), m: n('m'), d: n('d'), h: n('h'), mi: n('h') == null ? 0 : n('mi'), cal: fd.get('cal'), leap: !!fd.get('leap'), lon: n('lon') || null, sex: fd.get('sex') };
    try { const m = await ft(); m.myChart(v); m.saveMe(v); } catch { toast('날짜를 다시 확인해 주세요'); return; }
    if (SY.fmeAllowed()) SY.fmeSet(!!fd.get('cloud')); T.track('fortune_form', { hour: v.h == null ? 0 : 1 }); closeSheet(); FFROM = 'form'; go('fortune', 'form'); };
  $('#sheet .panel').classList.add('sdpanel'); }

// ── 홈 화면에 추가 (2026-10-28 설치 안내 · team/dev/tasks/261028-install-guide) ──
//   배너(시안 b) · 권유 사다리(첫 게임 끝 → 다음 날 재방문 → 3일 연속, 평생 3번 · '나중에'면 3일 쉼) · 그림 안내(install-guide.js) · 설치 앱 첫 실행 선물
const INSTALL_REWARD = true;   /* 설치 선물 50골드 문구 · 지급 (biz 3 · 켬/끔 실험은 운영 결정 뒤 bm.js 로) */
const todayKey = () => R.keyOf(R.now());
const visitAgain = () => { const f = localStorage.getItem('oad_first'); return !!f && f < new Date().toISOString().slice(0, 10); };   /* 처음 온 날이 아님 */
const offerState = () => { try { return JSON.parse(localStorage.getItem('oad_install_offer') || '{}') || {}; } catch { return {}; } };
const offerSave = o => { try { localStorage.setItem('oad_install_offer', JSON.stringify(o)); } catch { /* */ } };
const plusDays = (k, n) => { const d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return R.keyOf(d); };
const coverOf = () => { const g = G(R.todayId()); return g ? { cover: webp(g.cover, 600), title: g.title } : {}; };
/* 배너: 설치 전 · 오늘 닫지 않음 · 처음 온 날이 아님(카톡 안은 첫날부터) · 오늘 권유 시트를 띄운 날은 숨김 · PC 는 설치 창을 띄울 수 있을 때만 */
function installBanner() {
  if (I.installed() || localStorage.getItem('oad_hide_install') === todayKey()) return '';
  if (isPC() ? !I.canPrompt() : !I.env.inApp && !visitAgain()) return '';
  if (offerState().last === todayKey()) return '';
  return `<div class="ibwrap" data-blk="install">${I.bannerHTML({ reward: INSTALL_REWARD })}</div>`;
}
let promptedAt = 0;
/* 설치: 설치 창이 있으면 바로 · 없으면 환경별 그림 안내 · 그림이 없는 환경(PC 등)은 글 안내 */
async function doInstall(where = '') {
  const h = I.how();
  if (h === 'prompt' || h === 'pc_prompt') {
    promptedAt = Date.now(); const r = await I.prompt();
    T.track('install_prompt', { where, ok: r === 'accepted' ? 1 : r === 'error' ? -1 : 0 });
    if (r === 'accepted') setTimeout(() => go(tab), 300);
    if (r !== 'error') return;
  }
  try {
    const UI = await I.ui();
    if (UI.hasGuide(I.how())) { const r = await UI.openGuide(I.how(), { where, ...coverOf() }); if (r === 'yes' || r === 'accepted') go(tab); return; }
  } catch (e) { T.trackError('install_ui', e); }
  T.track('install_guide', { where, how: I.how() }); openSheet(I.guide());
}
async function extOpen() {
  const r = await I.openExt();
  if (r === 'copied') toast(`주소를 복사했어요 · ${browserName()}에 붙여 넣어 주세요`);
  else if (r === 'failed') toast('오른쪽 위 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요');
}
/* 권유 사다리 (biz 4-1): 각 차례 한 번씩 · 평생 3번 · 하루 1번 · '나중에'면 3일 쉼 · 시트 · 운세 상세 · 게임 · 안내가 열려 있으면 안 띄움
   첫 게임 끝인데 안드로이드 크롬 설치 창이 아직이면 미룸(차례를 쓰지 않음, ops A4) */
async function offerInstall(kind, streak) {
  if (I.installed() || (isPC() && !I.canPrompt())) return false;
  const o = offerState(), k = todayKey();
  if ((o.n || 0) >= 3 || (o.done || []).includes(kind) || (o.next && k < o.next) || o.last === k) return false;
  if (!sheet.hidden || !player.hidden || $('#sd') || document.querySelector('.ig')) return false;
  if (kind === 'first' && I.shouldWaitPrompt()) return false;
  const UI = await I.ui().catch(() => null); if (!UI) return false;
  if (!sheet.hidden || !player.hidden || document.querySelector('.ig')) return false;
  o.n = (o.n || 0) + 1; o.last = k; o.done = [...(o.done || []), kind]; offerSave(o);
  const r = await UI.openOffer(kind, { where: 'nudge', nth: o.n, reward: INSTALL_REWARD, streak: kind === 'first' ? null : streak || R.streakNow() });
  if (r === 'accept') { if (I.env.inApp) extOpen(); else doInstall('nudge'); }
  else { o.next = plusDays(k, 3); offerSave(o); }
  if (tab === 'today') go('today');   /* 배너는 시트를 띄운 날 숨김 */
  return true;
}
/* 2일째 · 3일째 권유는 연속 숫자(rules.js streakNow — 홈 연속 칸과 같은 값)로만 정함 (2026-11-26: 예전엔 '처음 온 날이 아님(visitAgain)'으로 띄우고 시트에 '2일 연속'을 박아 써서, 며칠 쉬고 온 사람에게 홈은 1일 · 시트는 2일로 어긋났음) */
function maybeOffer() {
  if (LAND || tab !== 'today' || I.installed()) return;   /* 공유 링크로 들어온 판엔 설치 제안을 겹치지 않음 */
  const sn = R.streakNow();
  if (!sn.today) return;
  if (sn.count >= 3) offerInstall('day3', sn);
  else if (sn.count === 2) offerInstall('day2', sn);
}
/* 설치 앱 첫 실행: 기록(install_open · ref 로 원래 기기와 이어 붙임) + 설치 완료 화면 · 선물은 로그인한 계정에 한 번 (서버 me act install) */
const GIFT = 'oad_install_gift';
{ const fo = I.firstOpen(); if (fo) { T.track('install_open', { first: 1, how: fo.ih, ref: fo.ref }); if (INSTALL_REWARD) localStorage.setItem(GIFT, 'pending'); else localStorage.setItem(GIFT, 'none'); } }
async function showInstalled() {
  const UI = await I.ui().catch(() => null); if (!UI) return;
  const m = A.current();
  const r = await UI.openInstalled({ loggedIn: !!m, reward: INSTALL_REWARD && localStorage.getItem(GIFT) !== 'done',
    claim: async () => {
      try { await A.call({ act: 'install', app: 1 }); localStorage.setItem(GIFT, 'done'); T.track('install_open', { what: 'gift', ok: 1 }); go(tab); return { ok: true }; }
      catch (e) { if (e.used) { localStorage.setItem(GIFT, 'done'); go(tab); return { used: true }; } T.track('install_open', { what: 'gift', ok: 0, reason: String(e.message || '').slice(0, 40) }); return { ok: false, error: e.message }; }
    },
    login: () => { localStorage.setItem(GIFT, 'pending'); if (I.env.inApp) needLogin(); else A.login().catch(er => toast(er.message)); } });
  if (r === 'skip' && localStorage.getItem(GIFT) === 'pending') localStorage.setItem(GIFT, 'later');
  if (r === 'skip' && !INSTALL_REWARD) localStorage.setItem(GIFT, 'none');
}
const giftOpen = () => I.standalone() && INSTALL_REWARD && ['pending', 'later'].includes(localStorage.getItem(GIFT) || '');

function tick() { const v = hms(R.msToTomorrow()); document.querySelectorAll('#cd,[data-cd]').forEach(el => { el.textContent = v; }); if (tab === 'today') HUB.tick(hubX(), hubRedraw); if (R.msToTomorrow() < 1000) setTimeout(() => go('today', 'midnight'), 1200); }


// ── 보관함 = 기록 (2026-11-26 대표 "3 피트니스" · 시안 lab/ui-apple/3 box): 만난 게임 링 · 플레이한 날 · 소장 → 이어 하기(게임 · 너랑) → 내 게임(소장 먼저 · 최근 순) → 브랜드관
//   예전 안쪽 칸 [게임 · 컬렉션 · 너랑 기억]은 한 화면으로 합침 (옛 주소 #box/collection · #box/memory 는 이 화면으로) · 배지는 다음 단계(자리만)
function renderBox() {
  boxSeg = 'game';
  const st = R.state(), lib = st.library, total = Math.max(PLANNED, R.DAILY.length), met = R.DAILY.filter(id => lib[id]).length;
  const ids = R.myGames().filter(id => !R.isBrand(id)), last = id => (lib[id] && lib[id].last) || '';
  const own = ids.filter(id => st.owned[id]).sort((x, y) => (last(y) > last(x) ? 1 : -1)), rest = ids.filter(id => !st.owned[id]).sort((x, y) => (last(y) > last(x) ? 1 : -1));
  const days = Object.keys(st.history || {}).length, owns = Object.keys(st.owned || {}).filter(k => st.owned[k] && G(k)).length;
  const stats = `<section class="u-card u-stats3" data-blk="stats">
      <div>${ring(met / total, 64, 7, 'var(--u-game)', 'var(--u-tg)', 'box')}<b class="u-num">${met}<small>/${total}</small></b><span>만난 게임</span></div>
      <div><span class="big u-num">${days}</span><span>플레이한 날</span></div>
      <div><span class="big u-num">${owns}</span><span>소장</span></div></section>`;
  const grid = list => `<section class="u-grid4">${list.map(boxTile).join('')}</section>`;
  const mine = ids.length ? `<div class="u-sh"><h3 class="t-title">내 게임</h3><span class="t-sub">소장 먼저 · 최근 순</span></div>${grid([...own, ...rest])}`
    : `<div class="u-card u-empty-box">${R.DAILY.length ? `<p>아직 비어 있어요.<br>오늘의 게임을 하면 여기에 모여요</p><button class="u-btn fill g u-press" data-tab-go="today">오늘의 게임 보러 가기</button>` : `<p>게임은 곧 하나씩 열려요.<br>열리면 플레이한 게임이 여기에 모여요</p><button class="u-btn fill f u-press" data-tab-go="fortune">오늘의 운세 무료로 보기</button>`}</div>`;   /* 실서버에 보이는 게임이 아직 없으면 점방으로 안내 */
  if (!R.NR_OFF) try { HUB.load(hubX(), boxContRedraw); } catch { /* */ }
  return `<div class="boxtab u-box">${header('MY', '내 기록')}<div class="u-page">
    ${stats}
    <!-- 배지 선반 자리 (다음 단계 intent — 연속 · 첫 소장 · 만난 게임 · 너랑 첫 장면) -->
    <div id="boxcont">${boxCont()}</div>
    ${mine}
    ${R.BRAND.length ? `<div class="u-sh"><h3 class="t-title">브랜드관</h3><span class="t-sub">브랜드와 함께 만든 게임</span></div>${grid(R.BRAND)}` : ''}
    <p class="u-foot">소장한 게임은 광고 없이 언제든 · 기록은 계정에</p>${siteFoot()}</div></div>`;
}
/* 이어 하기: 최근에 한 게임 · 너랑 방을 섞어 최근 순 5개 */
function boxCont() {
  const lib = R.state().library, today = R.keyOf(R.now());
  const when = k => { if (k === today) return '오늘'; const y = R.now(); y.setDate(y.getDate() - 1); return k === R.keyOf(y) ? '어제' : fmtKey(k); };
  const games = Object.keys(lib).filter(id => G(id) && lib[id].last).map(id => ({ t: Date.parse(lib[id].last + 'T12:00:00'), h: (() => {
    const g = G(id), a = R.access(id), sum = C.hasLocal(id) ? C.localSummary(id) : '', ok = a !== 'locked';
    const sub = [`${when(lib[id].last)}${lib[id].td === today && lib[id].tn ? ` ${lib[id].tn}판` : ''}`, `모두 ${lib[id].plays}판`, sum].filter(Boolean).join(' · ');
    return `<div class="u-row u-cr u-press" ${ok ? `data-play="${id}" data-from="box_cont"` : `data-open="${id}"`} ${KB} aria-label="${g.title} ${ok ? '이어 하기' : '열기'}">${img(g.icon, 0, 'class="u-th" loading="lazy"')}<div class="u-lt"><b>${g.title}</b><span>${sub}</span></div><span class="u-pb2" aria-hidden="true">${ok ? ic('play') : ic('lock')}</span></div>`;
  })() }));
  let rooms = []; try { rooms = R.NR_OFF ? [] : HUB.nrRooms(); } catch { /* */ }
  const nr = rooms.map(({ w, r, cover }) => ({ t: r.at || 0, h: `<div class="u-row u-cr u-press" data-nrgo="room/${w.id}" ${KB} aria-label="너랑 ${w.title} 이어 하기">${cover ? `<img class="u-th nr" src="${cover}" alt="" loading="lazy">` : `<i class="u-ti n">${ic('chat')}</i>`}<div class="u-lt"><b>${w.title}</b><span>${r.turns}번째 장면 · ${w.ch.short}${josa(w.ch.short, '이', '가')} 기다려요</span></div><span class="u-pb2 n" aria-hidden="true">${ic('play')}</span></div>` }));
  const all = [...games, ...nr].sort((x, y) => y.t - x.t).slice(0, 5);
  return all.length ? `<div class="u-sh"><h3 class="t-title">이어 하기</h3></div><section class="u-card u-cl">${all.map(x => x.h).join('')}</section>` : '';
}
const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 ? a : b; };
const boxContRedraw = () => { const el = $('#boxcont'); if (!el || tab !== 'box') return; const h = boxCont(); if (el.innerHTML !== h) el.innerHTML = h; };
/* 내 게임 칸: 아이콘 · 이름 · 소장(구름) · 오늘의 게임(파란 점) · 콜라보 */
function boxTile(id) {
  const g = G(id), a = R.access(id);
  const sub = { today: R.RULES.openAll ? '오늘의 게임' : '오늘 무료', owned: '소장', unlocked: '오늘 열림', free: '무료' }[a] || '돌아오는 날 무료';   /* 12-05: 전부 열림이면 '오늘 무료'가 다른 게임은 유료처럼 읽힘 */
  return `<div class="u-gi u-press" data-open="${id}" ${KB} aria-label="${g.title} · ${sub}"><div class="im">${img(g.icon, 0, 'loading="lazy"')}${a === 'owned' ? `<i class="u-own">${ic('cloud')}</i>` : a === 'today' ? '<i class="u-tdm"></i>' : ''}${R.isBrand(id) ? '<span class="u-collab">콜라보</span>' : ''}</div><b>${g.title}</b></div>`;
}

// ── 너랑 (웹소설 + AI 캐릭터 대화 · 2026-11-04 대표 승인 시안 D → 실제 화면 neorang/ · 옛 캐릭터 4명 시안(lab/story-mock)은 내림) ──
//   탭 안 iframe 에 /neorang/ (같은 주소 · 너랑 쪽 아래 탭은 스스로 숨김) · 실서버는 rules.js PROD_NR_OPEN 이 꺼져 있을 때만 '곧 공개' 안내 (2026-11-24 엶)
//   뒤로가기: 아래 '탭 뒤로가기' 받침 {tb} 위에 너랑 안 이동(#hash)이 쌓임 → 너랑 안에서 먼저 바로 전 화면으로, 끝까지 가면 오늘 탭(첫 화면)으로
const NR_SRC = 'neorang/';   /* 상대 주소: 원스토어 테스트 앞말(/ost/<표>/) 안에서도 열리게 (2026-11-24) */
function renderNeorang() {
  if (R.NR_OFF) return `<div class="nrtab">${header('<span class="nrlogo">너랑<small>NEORANG</small></span>')}${nrSoon()}</div>`;
  const deep = nrDeep && /^[a-z]+(\/[a-z0-9]+){0,3}$/.test(nrDeep) ? '#' + nrDeep : ''; nrDeep = '';   /* 오늘 허브 너랑 카드: 그 작품 · 화로 바로 (너랑 첫 칸 = 그 화면 → 뒤로가기 = 오늘 허브) */
  const via = nrVia || ({ open: 'link', oneword: 'oneword' })[FVIA] || 'tab'; nrVia = '';   /* 들어온 길 → 너랑 기록(nr_open) : 허브 카드 · 앱을 #neorang 으로 엶 · 한 단어 · 탭 */
  return `<div class="nrtab live"><div class="rk-nrslot"></div><div class="nrbox"><iframe id="nrframe" title="너랑" src="${NR_SRC}?via=${via}${PV.store() ? '&os=1' : ''}${deep}" allow="autoplay"></iframe><div class="nrfail" hidden>${nrSoon(R.PROD ? '너랑을 불러오지 못했어요 · 잠시 뒤 다시 열어 주세요' : '너랑을 불러오지 못했어요 · test.oneaday.kr 에서 열어 주세요')}</div></div></div>`;
}
const nrSoon = note => `<div class="nrsoon"><div class="moon" aria-hidden="true"></div><span class="tag">AI 캐릭터 대화</span><b class="serif">너랑, 곧 만나요</b><p>매일 밤 9시, 캐릭터마다 사건 하나.<br>기억이 이어지는 대화를 준비하고 있어요.</p>
  <div class="nrcards" aria-hidden="true">${['로맨스', '미스터리', '로판'].map(t => `<div><span>${t}</span><i>?</i></div>`).join('')}</div>${note ? `<p class="note">${note}</p>` : '<p class="note">공개되면 이 탭에서 바로 열려요</p>'}</div>`;
let nrHist = [];
/* 너랑 탭 위 '오늘 많이 본 작품' 한 줄 (공통 랭킹 1차 · 오늘 대화한 사람 수 · 하한 미만이면 줄 없음) — 작품 이름은 작품 목록에서 */
let NRW = null;
function nrBar() {
  const slot = $('.rk-nrslot'); if (!slot || R.NR_OFF) return;
  if (!NRW) { nrWorks().then(nrBar); return; }
  const h = RS.nrHTML(id => NRW.find(w => w.id === id)); slot.innerHTML = h; $('.nrtab').classList.toggle('withbar', !!h);
}
let NRWP = null;
const nrWorks = () => NRWP || (NRWP = Promise.all([import('./neorang/works.js?v=1587d53373'), import('./neorang/works2.js?v=1587d53373').catch(() => ({ WORKS2: [] }))]).then(([m, m2]) => { NRW = [...(m2.WORKS2 || []), ...(m.WORKS || [])]; return NRW; }).catch(() => (NRW = [])));   /* works2 가 같은 id 의 새 판 (hub.js 와 같은 순서) */
function openWork(id) {
  if (R.NR_OFF) return;
  const fr = $('#nrframe');
  if (tab === 'neorang' && fr) { try { fr.contentWindow.location.hash = 'w/' + id; return; } catch { /* */ } }
  nrDeep = 'w/' + id; nrVia = 'rank'; go('neorang', 'tab');
}
function nrSetup() {
  nrBar();
  const fr = $('#nrframe'); if (!fr) return;
  fr.addEventListener('load', () => {
    let w, d; try { w = fr.contentWindow; d = fr.contentDocument; } catch { /* */ }
    if (!d || d.documentElement.dataset.nr !== '1') { fr.hidden = true; const x = view.querySelector('.nrfail'); if (x) x.hidden = false; return; }   /* 너랑 페이지가 맞는지 (neorang/nr.js 가 표시) */
    nrHist = [w.location.href];
    /* 탐색 API 가 없는 브라우저용: 시안 안 칸 수를 주소 변화로 셈 (바로 전 주소로 가면 되돌아간 것) */
    w.addEventListener('hashchange', e => { if (nrHist.length > 1 && nrHist[nrHist.length - 2] === e.newURL) nrHist.pop(); else nrHist.push(e.newURL); });
  });
}
/* 너랑(iframe)의 부탁 (2026-11-26 개편 · 한 번마다 원어데이 골드): 골드 상점 · 로그인 · 광고 +5번 → 셸이 처리하고 결과를 돌려줌
   원스토어 안이면 상점 = 원스토어 결제 · 광고 = 원스토어 리워드(서버가 SSV 로 확인 · game 'neorang' 하루 3번) · 웹 테스트 서버는 테스트 광고 */
addEventListener('message', e => {
  const d = e.data; if (!d || d.type !== 'oad:nr' || e.origin !== location.origin) return;
  const fr = $('#nrframe'); if (!fr || e.source !== fr.contentWindow) return;
  const done = result => { try { fr.contentWindow.postMessage({ type: 'oad:nrres', id: d.id, result }, location.origin); } catch { /* */ } };
  if (d.fn === 'shop') { const go = () => { shop(String(d.note || '').slice(0, 80), 'nr', NRP().basic - goldOf()); onSheetClose = () => { A.refresh().catch(() => {}); done({ ok: true }); }; }; return A.current() ? go() : (needLogin('너랑에서 골드로 이어 가려면 로그인해 주세요'), onSheetClose = () => done({ ok: !!A.current() })); }
  if (d.fn === 'login') { if (A.current()) return done({ ok: true }); needLogin('너랑에서 골드로 이어 가려면 로그인해 주세요 · 골드는 원어데이 계정에 있어요'); onSheetClose = () => done({ ok: !!A.current() }); return; }
  if (d.fn === 'ad') {
    if (R.BM_OFF || !PV.canReward('neorang')) return done({ ok: false, reason: 'off' });
    T.track('bm_offer', { game: 'neorang', placement: 'nr_more', what: 'ad' });
    return PV.reward('neorang', '너랑 · 광고 보고 +5번').then(x => { if (x.ok) T.track('bm_ad', { game: 'neorang', placement: 'nr_more', via: x.via || PV.name() }); done(x.ok ? { ok: true, via: x.via || 'test' } : { ok: false, reason: x.reason || 'cancel' }); });
  }
  done({ ok: false, reason: 'unknown' });
});
function nrDepth() {
  const fr = $('#nrframe'); let k = Math.max(0, nrHist.length - 1);
  try { const n = fr && fr.contentWindow.navigation; if (n && n.currentEntry) k = n.currentEntry.index; } catch { /* */ }
  return k;
}

// ── 탭 뒤로가기 (2026-10-30 대표 제보 '운세 탭에서 뒤로가기 → 앱이 꺼짐' 근본 수정) ──
//   규칙: 오늘 탭(첫 화면 · 안쪽 이름 today)이 아닌 탭(점방 · 너랑 · 보관함)에서 뒤로가기 = 오늘 탭으로 · 오늘 탭에서만 앱 동작(나가기)
//   ① 받침 한 칸 {tb}: 게임 탭 → 다른 탭으로 갈 때 '터치 안에서' pushState (폰 크롬은 터치 없이 만든 기록을 뒤로가기 때 건너뛰어 앱이 꺼짐 — 게임 뒤로가기와 같은 문제)
//      다른 탭끼리 옮길 때는 받침 그대로 · 터치가 없으면(새로 고침 · 새 버전 · #fortune 로 바로 열림) 첫 터치 때 채움(게임 rearm 과 같은 방식)
//   ② CloseWatcher (안드로이드 크롬 120+ · PC 는 Esc 와 겹쳐 안 씀): 기록보다 먼저 뒤로가기를 받음 → 시트 · 운세 풀이 · 너랑 시안 안 칸이 있으면 history.back(그쪽이 처리), 없으면 게임 탭으로
//   너랑: 시안 안 이동(#hash)은 받침 위에 쌓임 → 뒤로가기는 시안 안에서 먼저 → 받침까지 오면 게임 탭 · 다른 탭을 누르면 시안 안 칸(+ 게임 탭이면 받침)을 한 번에 되돌림
let tbPushed = false, tbNeed = false, tbGoing = null, tbTimer = 0, tbSkip = false, tcw = null, tbLvl = 0, tabLvl = 0;
const isTb = st => !!(st && (st.tb || st.nr));   /* nr: 0.93.0 의 너랑 받침 (새로 고침해도 이어 씀) */
const tbBase = () => tbPushed ? tbLvl : 0;   /* 이 탭 맨 아래 칸 (받침) */
function tbEnter() {
  if (!player.hidden || tab === 'today') return;
  if (isTb(history.state)) { tbPushed = true; tbNeed = false; tbLvl = lvl(); return watchTab(); }   /* 새로 고침: 이미 있는 받침을 그대로 씀 */
  if (!spare && !canPush()) { tbNeed = true; return watchTab(); }   /* 터치 없이 만들면 폰 크롬이 건너뜀 → 첫 터치 때 (그 전 뒤로가기는 CloseWatcher 로 → 게임 탭) */
  tbNeed = false;
  hpush({ tb: 1 }); tabLvl = tbLvl = lvl();   /* 버튼으로 닫은 시트의 남은 한 칸이 있으면 그 칸을 씀 */
  tbPushed = true; watchTab();
}
/* 첫 터치 · 키 누름 때 받침 · 터치 없이 열린 시트 칸 채우기 (너랑 시안 안 터치는 위 창으로 이벤트가 안 오므로 사용자 활성 상태도 살핌) */
const tbArm = () => {
  if (!player.hidden || !navigator.userActivation || !navigator.userActivation.isActive) return;
  if (tbNeed && tab !== 'today') tbEnter();
  if (sheetNeed && !sheet.hidden && !sheetPushed) { sheetNeed = false; hpush({ sheet: 1 }); sheetPushed = true; }
};
['pointerdown', 'pointerup', 'touchend', 'mousedown', 'keydown', 'click'].forEach(ev => addEventListener(ev, tbArm, true));
setInterval(tbArm, 300);
function unwatchTab() { if (tcw) { const c = tcw; tcw = null; c.onclose = null; try { c.destroy(); } catch { /* */ } } }
function watchTab() {
  unwatchTab(); if ((tab === 'today' && !(sheetNeed && !sheet.hidden)) || !player.hidden || !('CloseWatcher' in window) || isPC()) return;
  try { tcw = new CloseWatcher(); tcw.onclose = () => { tcw = null; tabBack(); }; } catch { tcw = null; }
}
/* 뒤로가기 한 번 (CloseWatcher 로 받은 것): 열린 것부터 닫고, 없으면 게임 탭으로 */
function tabBack() {
  if (!player.hidden) return;
  if (!sheet.hidden && !sheetPushed) { closeSheet(true); setTimeout(watchTab, 0); return; }   /* 칸 없이 열린 시트(터치 전 공유 링크) */
  if (!sheet.hidden || sdOpen || $('#ow') || (tab === 'neorang' && nrDepth() > 0) || lvl() > tbBase()) { history.back(); setTimeout(watchTab, 0); return; }   /* 쌓인 칸이 있으면 기록 한 칸 (popstate 가 한 단계) */
  if (tab === 'today') return;
  if (tbPushed) go('today', 'cw'); else go('today', 'back');
}
/* 기록 k 칸을 한 번에 되돌린 뒤 그 탭으로 (popstate 에서 tbArrive · 안 오면 0.8초 뒤) */
function tbLeave(k, t, via, seg) {
  tbGoing = { t, via, seg }; clearTimeout(tbTimer); tbTimer = setTimeout(tbArrive, 800);
  owe(); history.go(-k);   /* 이 popstate 도 앱이 먹음 — 0.8초 뒤 먼저 탭을 옮겨도 늦게 온 것은 먹음 (예전엔 게임을 막 연 뒤 도착하면 게임이 닫힘 · 2026-11-30) */
}
function tbArrive() { clearTimeout(tbTimer); const g = tbGoing; tbGoing = null; if (!g) return; tbSkip = true; try { go(g.t, g.via || 'tab', g.seg); } finally { tbSkip = false; } }   /* 한 번 되돌린 뒤에는 다시 되돌리지 않음 (기록이 어긋나도 헛돌지 않게) */

// ── 설정 ───────────────────────────────────────────
// 계정 카드: 로그인 전 = 구글 로그인 버튼 · 후 = 이름 · 골드
function accountCard() {
  const m = A.current();
  if (!m && OS.looks) return `<div class="acct"><div><b>원스토어 계정</b><p>${esc(OS.failText())}</p></div>${OS.settled ? `<button class="gbtn" ${OS.on ? 'data-login' : 'data-osretry'}>다시 연결</button>` : ''}</div>`;   /* 원스토어 안: 웹 로그인 안내로 떨어지지 않음 (QA A1) */
  if (!m && I.env.inApp) return `<div class="acct"><div><b>원어데이 계정</b><p>${inAppLoginNote()}</p></div><button class="gbtn" data-ext>🌐 ${browserRo()} 열기</button></div>`;
  if (!m && A.prov && A.prov.kakao) return `<div class="acct"><div><b>원어데이 계정</b><p>로그인하면 골드와 구매 내역이 계정에 저장돼 폰을 바꿔도 이어져요 · 게임은 로그인 없이도 그대로</p></div><div class="stack" style="min-width:150px"><button class="btn kk" data-login="kakao">카카오로 로그인</button><button class="gbtn" data-login>구글로 로그인</button></div></div>`;
  if (!m) return `<div class="acct"><div><b>원어데이 계정</b><p>로그인하면 골드와 구매 내역이 계정에 저장돼 폰을 바꿔도 이어져요 · 게임은 로그인 없이도 그대로</p></div><button class="gbtn" data-login><svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>구글로 로그인</button></div>`;
  /* 원스토어 앱 안 (2026-11-27 대표: 일반 게임처럼) — 연결 전 = 게스트(원스토어 계정에 저장) + [구글로 계정 연결] (실서버도 · 카카오 안 함 11-28) · 연결 뒤 = 그 계정 이름 · 이메일 */
  if (OS.on && !A.osMode()) { const pv = A.prov || {}; return `<div class="acct in"><div class="av">G</div><div class="who"><b>게스트</b><small>원스토어 계정에 저장돼요</small></div><button class="gold" data-shop><span>골드 · 충전</span><b>${coin(15)} ${gnum((m.gold && m.gold.total) || 0)}</b></button></div>${`<div class="stack" style="margin:-4px 0 10px"><button class="btn ghost" data-osconnect="google">구글로 계정 연결</button><p class="fsub" style="margin:0;font-size:12px">연결하면 다른 폰 · 브라우저에서도 이어져요 · 안 해도 지금처럼 쓸 수 있어요</p></div>`}`; }
  return `<div class="acct in"><div class="av">${(m.name || m.email || (OS.on ? '원' : '?'))[0]}</div><div class="who"><b>${m.name || '원어데이 친구'}</b><small>${m.email || (OS.on ? '원스토어 계정으로 연결됨' : '')}</small></div><button class="gold" data-shop><span>골드 · 충전</span><b>${coin(15)} ${gnum((m.gold && m.gold.total) || 0)}</b></button>${OS.on ? '' : '<button class="lo" data-logout>로그아웃</button>'}</div>`;   /* 원스토어 앱 안: 계정 = 원스토어 계정(늘 연결 · account.js logout 이 하는 일 없음) → 눌러도 안 바뀌는 로그아웃 단추를 두지 않음 (2026-11-27 대표 제보) */
}
/* 내 구매: 이 기기의 운세 영수증 + (로그인) 계정에 남은 운세 · 다른 기기에서 산 건 그 풀이를 열면 계정에서 자동 복원 */
function purchasesRow() {
  if (!P.ON) return '';
  const n = new Set([...P.myReceipts().map(r => r.product), ...((A.current() && A.current().items) || []).filter(x => x.startsWith('fortune:') && !x.startsWith('fortune:pack:')).map(x => x.split(':')[1])]).size;
  return `<div><span>내 구매 (운세)<br><small style="color:var(--mute)">${n ? `${n}가지 · ` : ''}다른 기기에서 산 풀이 다시 받기</small></span><button data-mybuy>보기</button></div>`;
}
async function myBuys() {
  const m = await ft(), me = A.current(), local = P.myReceipts();
  const acct = me ? [...new Set((me.items || []).filter(x => x.startsWith('fortune:') && !x.startsWith('fortune:pack:')).map(x => x.split(':')[1]))] : [];
  const ids = [...new Set([...local.map(r => r.product), ...acct])].filter(id => m.paidOf(id));
  const row = id => { const r = local.filter(x => x.product === id).slice(-1)[0];
    return `<div class="pkrow" data-mypaid="${id}" ${KB}><b>${m.paidOf(id).title}</b><span>${r ? `${r.orderId && /^oad/.test(r.orderId) ? `주문 ${r.orderId}${r.code ? ` · 복원 코드 ${r.code}` : ''}` : '골드로 열기'}` : '☁ 계정에 있음 · 열면 복원'}</span></div>`; };
  openSheet(`<div class="intro"><h2>🧾 내 구매</h2><p class="fsub">${me ? '로그인한 상태로 산 풀이는 계정에 남아 다른 기기에서도 열려요 · 산 때와 같은 사람 정보면 바로 열려요' : '로그인하지 않고 산 풀이는 이 기기에만 있어요 · 주문번호와 복원 코드를 적어 두면 다른 기기에서 다시 받을 수 있어요'}</p>
    ${ids.length ? `<div class="stack" style="gap:6px">${ids.map(row).join('')}</div>` : '<p class="fsub">아직 산 풀이가 없어요</p>'}
    <div class="stack"><button class="btn ghost" data-restore-code>주문번호로 다시 받기</button><button class="btn ghost" data-close>닫기</button></div></div>`);
}
function restoreForm() {
  openSheet(`<form class="fform" id="rcForm"><h2>🧾 주문번호로 다시 받기</h2><p class="fsub">결제 완료 화면의 주문번호와 복원 코드를 넣어 주세요 · 이 기기의 운세 정보가 산 때와 같아야 열려요</p>
    <label>주문번호<input name="o" required placeholder="oad…" autocomplete="off"></label><label>복원 코드<input name="c" required maxlength="8" placeholder="8자리" autocomplete="off" style="text-transform:uppercase"></label>
    <div class="stack"><button class="btn" type="submit">다시 받기</button><button class="btn ghost" type="button" data-close>닫기</button></div></form>`);
  $('#rcForm').onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target), b = e.target.querySelector('[type=submit]'), orderId = String(fd.get('o')).trim(), code = String(fd.get('c')).trim();
    b.disabled = true; b.textContent = '확인 중…';
    try {
      const m = await ft(), me0 = m.loadMe(); if (!me0) { closeSheet(); toast('내 사주 정보를 먼저 넣어 주세요'); return fortuneForm(); }
      const a = await P.restoreByCode({ orderId, code }), partners = {};
      for (const id of a.products) { const pt = m.pairOf(id, me0); if (pt && !m.paidOf(id).solo) partners[id] = m.toInput(pt); }
      const r = await P.restoreByCode({ orderId, code, me: m.toInput(me0), partners });
      for (const x of r.receipts) { const pt = m.pairOf(x.product, me0); if (pt) P.keepReceipt({ ...x, code: code.toUpperCase() }, m.toInput(me0), m.toInput(pt)); }
      T.track('receipt_restore', { how: 'code', n: r.receipts.length }); closeSheet(); toast('영수증을 다시 받았어요'); paidPage(r.receipts[0].product === 'pack' ? 'newyear' : r.receipts[0].product);
    } catch (er) { toast(er.message); b.disabled = false; b.textContent = '다시 받기'; } };
}
/* 회원 탈퇴: 남은 충전 골드 안내 → 한 번 더 확인 → 서버가 계정 · 저장 · 순위 · 가진 것 삭제 (이 기기의 게임 기록은 그대로) */
function deleteAccount() {
  const m = A.current(); if (!m) return;
  const paid = (m.gold && m.gold.paid) || 0, free = (m.gold && m.gold.free) || 0;
  openSheet(`<div class="intro"><h2>탈퇴하고 내 정보 지우기</h2><p class="fsub">원어데이 계정과 계정에 저장된 것(소장 게임 · 클라우드 저장 · 명예의 전당 · 계정에 남은 운세 구매)이 모두 지워지고 되돌릴 수 없어요.</p>
    ${paid || free ? `<div class="payrow"><span>남은 골드</span><b>${coin(18)} ${gnum(paid + free)}</b></div><p class="fsub">${paid ? `충전한 골드 ${gnum(paid)}개(${won(paid * (PV.store() ? 11 : 10))})도 함께 사라져요. 결제 후 7일 안에 그 결제로 받은 골드를 하나도 쓰지 않았다면 환불받을 수 있으니, 지우기 전에 <a href="refund/" ${NEW}>환불 정책</a>을 확인하고 고객센터에 먼저 문의해 주세요.` : '선물로 받은 무료 골드도 함께 사라져요.'}</p>` : ''}
    <p class="fsub">결제 기록은 법에 따라 5년 보관하지만, 이 계정과의 연결은 끊어요. 이 기기의 게임 기록 · 운세 정보는 그대로예요 (지우려면 '모든 기록 지우기').</p>
    <div class="stack"><button class="btn warn" data-delacct>탈퇴하고 지우기</button><button class="btn ghost" data-close>그만두기</button></div></div>`);
}
async function deleteAccountGo(b) {
  if (!b.dataset.confirm) { b.dataset.confirm = 1; b.textContent = '정말 지울게요 (한 번 더)'; return; }
  b.disabled = true; b.textContent = '지우는 중…';
  try { await A.call({ act: 'delete', sure: true }); T.track('account_delete'); await A.logout().catch(() => {}); closeSheet(); go('settings'); toast('계정을 지웠어요 · 그동안 고마웠어요'); }
  catch (e) { toast(e.message); b.disabled = false; b.textContent = '다시 시도'; }
}
/* 설정 시트 (2026-10-30 A안 · 시안 shots/oad/05): 머리줄 톱니로 엶 · 뒤 화면은 그대로 · 폰 '뒤로'는 시트만 닫음(openSheet 기록 한 칸) */
const OWT = ['ISTJ', 'ISFJ', 'INFJ', 'INTJ', 'ISTP', 'ISFP', 'INFP', 'INTP', 'ESTP', 'ESFP', 'ENFP', 'ENTP', 'ESTJ', 'ESFJ', 'ENFJ', 'ENTJ'];
function owTypeRow() { let t = ''; try { t = localStorage.getItem('oad_ow_type') || ''; } catch { /* */ }
  return `<h4 class="sgh">운세 · 한 단어 카드</h4><div class="group"><div><span>내 성격 유형 (선택)<br><small style="color:var(--mute)">한 단어 카드에 작은 칩 · 친구 비교에 한 줄 · 이 기기에만 저장 · AI 엔 보내지 않아요</small></span>
    <select class="owtsel" data-owtype aria-label="내 성격 유형"><option value="">안 씀</option>${OWT.map(x => `<option${x === t ? ' selected' : ''}>${x}</option>`).join('')}</select></div></div>`; }
/* ── 원스토어 앱 안 로그인 시험 (2026-11-27 · 테스트 서버만 · 로그인은 늘 선택 — 안 해도 원스토어 번호 계정으로 골드 · 내역 · 소장 그대로) ──
   ① WebView 안 구글 로그인 세 가지(이 화면 · 원스토어 화면 전체 · 새 창) ② 바깥 브라우저로 로그인 → 뒤로 가기로 돌아오면 이어짐 · 결과는 os_login_try{how, what, ok, reason, ctr} */
const OSM = { frame: '이 화면', top: '전체', pop: '새 창' };
function osLoginRows() {
  const m = A.osMode(), now = m === 'google' ? '구글(이 화면 로그인)' : m === 'link' ? '구글(브라우저로 이음)' : '원스토어 번호';
  return `<div><span>테스트: 웹뷰 안에서 바로 계정 연결(G)<br><small style="color:var(--mute)">지금 계정: ${now} · 결과는 기록(os_login_try)으로 남아요</small></span><span>${Object.entries(OSM).map(([k, t]) => `<button data-oslogin="${k}">${t}</button>`).join(' ')}</span></div>
      <div><span>테스트: 바깥 브라우저로 로그인<br><small style="color:var(--mute)">브라우저에서 로그인 → 뒤로 가기로 돌아오면 이어져요</small></span><button data-oslink>열기</button></div>
      ${m ? '<div><span>테스트: 원스토어 번호 계정으로 돌아가기</span><button data-osplain>돌아가기</button></div>' : ''}`;
}
async function osLoginTry(how) {
  const r = await A.googleTry(how).catch(e => ({ ok: 0, reason: String(e && e.message || 'err').slice(0, 60) }));
  T.track('os_login_try', { how, what: 'start', ok: r.ok, reason: r.reason, ctr: CTR });
  if (!r.ok) toast(`시작하지 못했어요 (${r.reason})`);
}
/* 바깥 브라우저 열기: 원스토어 화면 전체를 안드로이드 인텐트로(원스토어가 바깥 앱으로 넘기면 됨) → 안 되면 새 창 → 그래도 안 되면 주소 복사 */
let osLinkT = 0;
async function osLinkStart(p = '') {
  let L; try { L = await A.linkStart(p); } catch (e) { T.track('os_login_try', { how: 'ext', what: 'start', ok: 0, reason: String(e.message || '').slice(0, 60), ctr: CTR }); return toast(e.message || '잠시 뒤 다시 해 주세요'); }
  const it = `intent://${L.url.replace(/^https?:\/\//, '')}#Intent;scheme=https;S.browser_fallback_url=${encodeURIComponent(L.url)};end`;
  let via = 'intent';
  try { window.top.location.href = it; } catch { via = 'pop'; const w = window.open(L.url, '_blank'); if (!w) { via = 'copy'; try { await navigator.clipboard.writeText(L.url); } catch { /* */ } } }
  T.track('os_login_try', { how: 'ext', what: 'start', ok: 1, reason: via, ctr: CTR });
  if (via === 'copy') toast('주소를 복사했어요 · 브라우저에 붙여 넣어 열어 주세요');
  /* 1.5초 뒤에도 이 화면이 그대로면(원스토어가 인텐트를 넘기지 않음) 주소를 보여 줌 — 길게 눌러 복사 · 브라우저에 붙여 넣기 */
  setTimeout(() => { if (document.visibilityState !== 'visible' || !A.linkPending()) return; T.track('os_login_try', { how: 'ext', what: 'stuck', ok: 0, reason: via, ctr: CTR });
    openSheet(`<h2 style="margin:0 0 8px">브라우저에서 열어 주세요</h2><p class="fsub">아래 주소를 복사해 크롬 · 삼성 인터넷에 붙여 넣으면 로그인 화면이 나와요 · 10분 안에</p><input readonly value="${L.url}" style="width:100%;font-size:13px;padding:10px;border-radius:10px" onfocus="this.select()"><div class="stack" style="margin-top:12px"><button class="btn" type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(this.closest('.panel,#sheet').querySelector('input').value).then(()=>this.textContent='복사했어요')">주소 복사</button><button class="btn ghost" data-close>닫기</button></div>`); }, 1500);
  osLinkWatch();
}
/* 돌아왔을 때 + 3초마다(최대 10분) 열쇠를 물어 묶였으면 그 계정으로 */
function osLinkWatch() {
  if (osLinkT || !A.linkPending()) return;
  const t0 = Date.now();
  const tick = async () => {
    if (!A.linkPending() || Date.now() - t0 > 10 * 60e3) { clearInterval(osLinkT); osLinkT = 0; return; }
    if (await A.linkPoll()) { clearInterval(osLinkT); osLinkT = 0; T.track('os_login_try', { how: 'ext', what: 'back', ok: 1, reason: 'linked', ctr: CTR }); toast('로그인됐어요 · 이 계정으로 이어 갈게요'); go(tab); refreshSettings(); }
  };
  osLinkT = setInterval(tick, 3000); tick();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && A.linkPending()) { clearInterval(osLinkT); osLinkT = 0; osLinkWatch(); } });
function settingsHTML() {
  const s = R.state();
  const TH = [['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']], tp = themePick();
  return `<div class="sethead"><h2>설정</h2><button class="u-x u-press" data-close aria-label="닫기">${ic('x')}</button></div>
    ${A.ON ? accountCard() : ''}
    <h4 class="sgh">화면</h4>
    <div class="group"><div><span>화면 모드<br><small style="color:var(--mute)">자동은 폰 설정(라이트 · 다크)을 따라가요</small></span><span class="u-seg" role="radiogroup" aria-label="화면 모드">${TH.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === tp}" class="${k === tp ? 'on' : ''}" data-theme-set="${k}">${t}</button>`).join('')}</span></div></div>
    <h4 class="sgh">앱</h4>
    <div class="group">
      ${I.hosted() ? '' : `<div><span>${isPC() ? 'PC에 앱으로 설치' : '홈 화면에 추가'}</span>${I.standalone() ? '<span class="badge open">설치 앱으로 열림</span>' : I.installed() ? '<span><span class="badge open">추가됨</span> <button data-install data-where="settings">다시 추가</button></span>' : `<button data-install data-where="settings">${isPC() ? '설치' : '추가하기'}</button>`}</div>`}
      ${giftOpen() ? '<div><span>🎁 설치 선물 50골드</span><button data-igift>받기</button></div>' : ''}
      ${I.hosted() ? '' : '<div><span>설치가 안 돼요<br><small style="color:var(--mute)">내 폰 · 브라우저를 살펴보고 알려 드려요</small></span><button data-idiag>진단</button></div>'}
      <div><span>이용 방법 다시 보기</span><button data-intro>보기</button></div>
      ${NT.inboxRow()}
      ${A.current() && RS.SHOW ? '<div><span>순위에 보일 이름<br><small style="color:var(--mute)">게임 순위에는 이 이름만 보여요 · 하루 한 번 바꿀 수 있어요</small></span><button data-rk-nick>바꾸기</button></div>' : ''}
      <div><span>버전</span><span class="badge">v${VERSION}</span></div>
    </div>
    ${owTypeRow()}
    <h4 class="sgh">개인정보 · 결제</h4>
    <div class="group">
      <div><span>이용 기록 보내지 않기<br><small style="color:var(--mute)">이름 없는 통계만 모아요 · 끄면 서비스 개선에 쓰지 않아요</small></span><button data-track-off>${T.optedOut() ? '켜기' : '끄기'}</button></div>
      <div><span>이용약관 · 개인정보처리방침</span><span><a class="btnlink" href="terms/" ${NEW}>약관</a> <a class="btnlink" href="privacy/" ${NEW}>개인정보</a></span></div>
      <div><span>환불 정책 · 유료 서비스 안내</span><span><a class="btnlink" href="refund/" ${NEW}>환불</a> <a class="btnlink" href="paid/" ${NEW}>유료</a></span></div>
      <div><span>AI 생성 콘텐츠 안내<br><small style="color:var(--mute)">점쟁이 대화 · 너랑 · 한 단어는 AI가 만들어요 · 재미 · 참고용</small></span><a class="btnlink" href="ai/" ${NEW}>보기</a></div>
      <div><span>고객센터<br><small style="color:var(--mute)">문의 · 자주 묻는 질문 · 환불은 주문번호와 함께</small></span><a class="btnlink" href="help/" ${NEW}>열기</a></div>
      ${purchasesRow()}
      ${SY.fmeAllowed() ? `<div><span>점방 내 정보를 계정에 저장<br><small style="color:var(--mute)">다른 기기에서도 이어 보려고 · 서버에 암호화해 둬요${SY.FME.off ? ' · 지금은 서버 준비 중' : ''}</small></span><button data-fme="${SY.fmeOn() ? '0' : '1'}">${SY.fmeOn() ? '끄기' : '켜기'}</button></div><div><span>계정에 저장된 내 정보 지우기<br><small style="color:var(--mute)">이 기기의 점방 정보는 그대로</small></span><button data-fmedel>지우기</button></div>` : ''}
      ${A.current() ? '<div><span>탈퇴하고 내 정보 지우기<br><small style="color:var(--mute)">계정과 계정에 저장된 것을 지워요</small></span><button data-delacct-open>탈퇴</button></div>' : ''}
    </div>
    ${R.PROD ? '' : '<h4 class="sgh">테스트</h4>'}
    <div class="group">
      ${R.PROD ? '' : `<div><span>테스트: 날짜 이동 <span class="badge">${s.dayOffset >= 0 ? '+' : ''}${s.dayOffset}일</span></span><span><button data-day="-1">‹ 하루 전</button> <button data-day="1">하루 뒤 ›</button></span></div>
      <div><span>테스트: 날짜 되돌리기</span><button data-day="0">오늘로</button></div>
      <div><span>테스트: 게임 안 BM 그룹 <span class="badge">${BM.group()}</span><br><small style="color:var(--mute)">A 지금 그대로 · B 보상형 광고 + 골드 · C B + 약한 전면 광고</small></span><span><button data-bmg="A">A</button> <button data-bmg="B">B</button> <button data-bmg="C">C</button></span></div>
      <div><span>테스트: 연속 실패 응원 선물 <span class="badge">${BM.helpOn() ? '켜짐' : '꺼짐'}</span></span><span><button data-helpg="on">켜기</button> <button data-helpg="off">끄기</button></span></div>
      <div><span>테스트: 하루 한 게임 규칙<br><small style="color:var(--mute)">켜면 실제처럼 잠기고 광고 · 골드로 열어요</small></span><button data-strict>${R.RULES.openAll ? '켜기' : '끄기'}</button></div>
      ${OS.on && A.current() ? osLoginRows() : ''}
      <div><span>테스트: 너랑 새 창으로<br><small style="color:var(--mute)">원어데이 탭 밖에서 너랑만 열어요</small></span><span><button data-lab="/neorang/">너랑</button></span></div>`}
      ${R.PROD ? '' : '<div><span>모든 기록 지우기 (테스트 서버만)</span><button class="warn" data-reset>초기화</button></div>'}   <!-- 실서버는 뺌 (대표 11-28 · 탈퇴는 론칭 뒤 따로) -->
    </div>
    <div class="box"><div class="jua" style="font-size:18px;margin-bottom:6px">이용 규칙 (현재)</div><ul class="rules" style="margin:0;padding-left:18px">
      ${R.RULES.openAll ? `<li><b>${R.PROD ? '지금은 모든 게임을 무료로 자유롭게 할 수 있어요' : '지금은 테스트 기간이라 모든 게임을 자유롭게 할 수 있어요'}</b></li>` : ''}
      ${R.FREE_PLAY ? `<li>모든 게임 무료 · 언제든 (오늘의 게임은 매일 자정에 바뀌어요)</li>${R.BM_OFF ? '' : '<li>소장 300골드 · 전체 소장 2,500골드 — 광고 없이 · 기록은 계정에 (로그인 필요)</li>'}` : `<li>오늘의 게임은 하루 종일 무료</li>
      ${R.BM_OFF ? '' : `<li>다른 게임은 광고를 보면 ${R.RULES.adUnlock === 'day' ? '그날 하루' : '한 판'} 열려요${PV.store() ? '' : ' (지금은 테스트 광고)'}</li>
      <li>골드로 하루 열기 10골드 · 소장 300골드 · 전체 소장 2,500골드 (로그인 필요)</li>`}`}</ul>   <!-- 12-05 실서버 F1: 전 게임 열림이면 하루 열기 줄 없음 -->
      ${A.current() && setCount() && !R.BM_OFF ? `<div class="stack" style="margin-top:10px"><button class="btn gold ghost" data-gbuy="set">${coin(16)} ${setCount()}개 게임 전체 소장 · ${gnum(Math.min(2500, setCount() * 300))}골드</button>${setLeft() * 300 >= 2500 ? cashBtn('set') : ''}</div>` : ''}</div>
    <div class="bizfoot">${O.footerHTML()}</div>
    <div class="stack"><button class="btn ghost" data-close>닫기</button></div>`;   /* 닫기를 맨 끝으로: PC 에서 시트 바닥에 붙어 늘 보임(app.css .stack:last-child) */
}
const settingsOpen = () => !sheet.hidden && panel.classList.contains('setpanel');
function openSettings() { openSheet(settingsHTML(), 'u full'); panel.classList.add('setpanel'); }
/* 설정 시트가 열려 있으면 내용만 새로 (로그인 · 설치 가능 · 테스트 스위치 등) */
function refreshSettings() { if (settingsOpen()) openSettings(); }

/* 전체 소장 대상 = 지금 목록의 일반 게임 (브랜드 제외 · 실서버는 등급 받은 게임만) */
const setCount = () => R.ORDER.filter(id => !R.isBrand(id)).length;
/* 아직 소장 안 한 일반 게임 수 — 서버는 min(2,500, 남은 수 × 300)골드를 뺌 → 현금 전체 소장(2,500골드어치)은 다 쓰일 때(9개 이상)만 보여 줌 (남는 골드 없게) */
const setLeft = () => R.ORDER.filter(id => !R.isBrand(id) && !R.state().owned[id]).length;
// ── 시트(상세 · 광고 · 소개) ─────────────────────────
const sheet = $('#sheet'), panel = $('#sheet .panel');
/* 시트 모양 (2026-11-26 시안 3): cls 없음 = 새 체계 'u'(라이트/다크 · 뒤 화면이 살짝 물러남) · 'u full' = 키 큰 시트(상세 · 골드 · 설정) · 'f' = 점방 쪽 시트(예전 톤 그대로 — fSheet) */
const fSheet = html => openSheet(html, 'f');
const recede = () => { const on = !sheet.hidden && panel.classList.contains('u') && player.hidden && !isPC(); if (on) document.documentElement.style.setProperty('--u-sy', Math.round(scrollY) + 'px'); document.documentElement.classList.toggle('u-recede', on); };
function openSheet(html, cls = 'u') {
  if (stepNext && Date.now() - stepNext < 3000 && !sheet.hidden && sheetPushed && $('#player').hidden) park();   /* 시트 안에서 다음 화면(설정 → 내 구매 등): 앞 화면은 그 칸에 접어 두고 새 칸 */
  stepNext = 0;
  const keepVt = !sheet.hidden && panel.classList.contains('vt');   /* 펼침 전환으로 연 시트 안에서 다음 화면 · 다시 그리기: 올라오기 애니메이션을 되풀이하지 않음 */
  panel.classList.remove('sdpanel', 'setpanel', 'u', 'full', 'f', 'vt'); String(cls).split(' ').forEach(c => c && panel.classList.add(c)); if (keepVt) panel.classList.add('vt'); sheet.classList.toggle('over', !!$('#sd'));   /* 운세 상세 위에서 열면 그 위로 — 닫으면 상세로 돌아감 */
  panel.innerHTML = `<div class="grab"></div>${html}`;
  /* 폰 '뒤로'가 앱을 나가지 않고 이 창만 닫게: 게임 밖에서 처음 열 때 기록 한 칸 (2026-10-29 대표 — 상담 창에서 뒤로 누르면 나가 버림)
     터치 없이 열린 시트(공유 링크로 들어옴 등)는 지금 칸을 넣으면 폰 크롬이 그 아래 칸을 건너뜀 → 첫 터치 때 넣고(tbArm), 그 전엔 CloseWatcher 로 받음 */
  if (sheet.hidden && !sheetPushed && $('#player').hidden) {
    if (spare || canPush()) { sheetOver = takePark(); hpush({ sheet: 1 }); sheetPushed = true; } else { sheetNeed = true; sheet.hidden = false; watchTab(); }
  }
  sheet.hidden = false; panel.scrollTop = 0; recede(); }
let onSheetClose = null, sheetPushed = false, spare = false, sheetNeed = false, sheetOver = 0, sdOver = 0, stepNext = 0;
/* 버튼으로 닫을 때는 그 자리에서 history.back() 을 부르지 않음 — 닫자마자 게임 · 상세를 여는 흐름(광고 보고 열기 → play 등)에서
   늦게 도착한 '뒤로'가 막 연 화면을 닫아 버림(0.87.1 버그 · 2026-10-29) → 남은 칸(spare)은 같은 순간에 열리는 다음 화면이 다시 쓰고, 아무것도 안 열리면 바로 되돌림(markSpare)
   접어 둔 앞 단계 위에서 열린 시트면 닫는 순간 앞 단계를 되살림 (돌려주는 값 true) */
function closeSheet(fromPop) {
  const was = !sheet.hidden; sheet.hidden = true; sheetNeed = false; recede();
  let back = false;
  if (sheetPushed) { sheetPushed = false; if (fromPop !== true) { markSpare(); if (sheetOver && PARK.has(sheetOver)) { unpark(sheetOver); back = true; } } }
  sheetOver = 0;
  const f = onSheetClose; onSheetClose = null; if (f) f();
  if (was && tab === 'today' && !$('#sd')) unwatchTab();
  return back;
}
$('#sheet > .dim').onclick = () => closeSheet();

// ── 기록 칸 (뒤로가기) ──────────────────────────────
//   칸마다 state.n = 몇 번째 칸(페이지 첫 칸 0) → 탭을 옮길 때 이 탭에 쌓인 칸 수를 정확히 셈(go) · 받침(tb) 아래로 내려갔는지 앎(popstate)
//   hpush: 누른 순간 한 칸 (막 닫은 화면의 남은 칸이 있으면 그 칸을 다시 씀) · hdrop: n 칸 되돌리고 그 popstate 는 앱이 먹음
//   park: 맨 위 화면(시트 → 없으면 운세 전체 화면)을 그 칸째 접어 둠(DOM 그대로 보관) → 새 화면은 위 칸 · 뒤로가기로 그 칸에 오면 그대로 되살림(unpark)
const lvl = () => (history.state && history.state.n) || 0;
let eatN = 0, eatAt = 0, eatTm = 0, eatGo = null, spareT = 0; const eatAfter = [], PARK = new Map();
/* 앱이 부른 되돌리기의 popstate 를 기다리는 한도: 원스토어 WebView 는 무거운 게임이 준비하는 3~5초 동안 popstate 가 줄 서 있다 들어옴 → 넉넉히 · 그래도 안 오면(갈 칸 없음) 그 뒤는 사람이 누른 것 */
const EAT_MS = 12000;
/* 앱이 되돌리기를 부름: 그 popstate 하나를 먹을 몫 · 한도까지 안 오면 없던 것으로 */
function owe() { eatN++; eatAt = Date.now(); clearTimeout(eatTm); eatTm = setTimeout(() => { if (eatN && Date.now() - eatAt >= EAT_MS) { eatN = 0; eatDone(); } }, EAT_MS + 50); }
/* 앱이 부른 되돌리기가 다 도착함: 도착한 칸에 할 일(hrep · 접어 둔 단계) → 탭 옮기기 마무리 → 기다리던 탭 이동 → 게임 중이면 게임 칸 다시 채움 */
function eatDone() {
  clearTimeout(eatTm);
  if ($('#player').hidden && !tbGoing) unparkHere();
  const f = eatAfter.splice(0); f.forEach(x => { try { x(); } catch (er) { console.error(er); } });
  if (tbGoing) tbArrive();   /* 다른 탭 · 게임 탭으로: 쌓인 기록을 다 되돌림 */
  if (eatGo && $('#player').hidden) { const a = eatGo; eatGo = null; go(...a); } else eatGo = null;
  if (!$('#player').hidden) rearm();   /* 게임 중에 도착: 게임에게는 묻지 않고 게임 칸만 다시 채움 (기록이 게임 칸 아래로 내려갔을 수 있음) */
} let parkSeq = 0, parkTop = 0;
function hpush(st) { if (spare) { spare = false; clearTimeout(spareT); if (!eatN) eatAfter.length = 0; history.replaceState({ ...st, n: lvl() }, ''); } else history.pushState({ ...st, n: lvl() + 1 }, ''); }
function hrep(st) { if (eatN || spare) eatAfter.push(() => history.replaceState({ ...st, n: lvl() }, '')); else history.replaceState({ ...st, n: lvl() }, ''); }   /* 되돌리는 중이면 도착한 칸에 */
function hdrop(k, after) { if (after) eatAfter.push(after); if (k <= 0) { if (!eatN) eatAfter.splice(0).forEach(x => x()); return; } owe(); history.go(-k); }
function markSpare() { spare = true; clearTimeout(spareT); spareT = setTimeout(() => { if (spare && $('#player').hidden) { spare = false; hdrop(1); } }, 0); }
function park() {
  let it = null;
  if (!sheet.hidden && sheetPushed) { it = { sheet: [...panel.childNodes], cls: panel.className, over: sheet.classList.contains('over'), onClose: onSheetClose, under: sheetOver }; onSheetClose = null; sheet.hidden = true; sheetPushed = false; sheetOver = 0; }
  else if (sdOpen && $('#sd')) { it = { sd: $('#sd'), under: sdOver }; it.sd.remove(); sdOpen = false; sdOver = 0; document.body.style.overflow = ''; }
  else { if (!sheet.hidden) closeSheet(); return 0; }
  const id = ++parkSeq; PARK.set(id, it); if (PARK.size > 12) PARK.delete(PARK.keys().next().value);
  history.replaceState({ ...(history.state || {}), re: id }, ''); parkTop = id; return id;
}
const takePark = () => { const id = parkTop; parkTop = 0; return id; };
function unpark(id) {
  const it = PARK.get(id); if (!it) return false; PARK.delete(id);
  if (it.sd) { document.body.append(it.sd); sdOpen = true; sdOver = it.under; document.body.style.overflow = 'hidden'; }
  if (it.sheet) { panel.className = it.cls; panel.replaceChildren(...it.sheet); sheet.classList.toggle('over', it.over); sheet.hidden = false; sheetPushed = true; onSheetClose = it.onClose; sheetOver = it.under; recede(); }
  return true;
}
const unparkHere = () => { const st = history.state; return !!(st && st.re && unpark(st.re)); };
const H = { push: hpush, rep: hrep, drop: hdrop, lvl };
/* 탭을 옮길 때: 열린 화면 · 접어 둔 단계 · 한 단어(접어 둔 것 포함)를 기록 없이 치움 (soft: 막 닫은 시트의 남은 칸은 다음 화면이 쓰게 둠) */
function layersOff(soft) {
  if (!sheet.hidden) { sheetPushed = false; closeSheet(true); }
  if ($('#sd')) sdClose('pop');
  PARK.clear(); parkTop = 0;
  if (EX && EX.ow.discard) EX.ow.discard();
  if (!soft) { spare = false; clearTimeout(spareT); }
}

/* 게임 상세 시트 (2026-11-26 시안 3 · 사업 A3 · B2 · B3): 표지 → 아이콘 · 제목 → (잠김) 무료로 돌아오는 날 D-n → '오늘 하려면'(이용권 · 광고 · 골드 하루 · 소장) → 고정 단추
   광고 줄 = 실제 한도와 같은 '오늘 N번 남음'(bm.js appLeft · 앱 15) · 0이면 흐리게 + 아래 단추가 '골드로 플레이' · 골드가 모자라면 그 자리에서 골드 시트(spendGold)
   쓰임 줄에는 골드만(B2 · 원화는 골드 묶음 · 원스토어 현금 단추에만) · 이번 주 2번 넘게 연 게임은 소장 줄을 위로(B3) · 소장한 게임은 '플레이' 하나 */
const OPENS = 'oad_opens';
function openLog(id) { try { const o = JSON.parse(localStorage.getItem(OPENS) || '{}'), w = R.weekOf(R.now()); o[id] = [...(o[id] || []).filter(k => k >= w), R.keyOf(R.now())].slice(-7); localStorage.setItem(OPENS, JSON.stringify(o)); } catch { /* */ } }
function opensThisWeek(id) { try { const o = JSON.parse(localStorage.getItem(OPENS) || '{}'), w = R.weekOf(R.now()); return (o[id] || []).filter(k => k >= w).length; } catch { return 0; } }
/* 진열장에서 그 게임이 무료로 돌아오는 날 (없으면 null) */
function backDay(id) { const n = R.DAILY.length, di = R.dayIndex(); for (let k = 1; k < n; k++) if (R.gameOn(di + k) === id) { const d = R.now(); d.setDate(d.getDate() + k); return { k, n, d }; } return null; }
function detail(id, from) {
  const g = G(id), a = R.access(id), lib = R.state().library[id], login = !!A.current();
  const own = A.current() && R.state().owned[id], last = C.on(id) && C.lastSaved(id);
  const when = d => d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const where = !A.ON || !lib ? '' : C.on(id)
    ? `<div class="saveat"><span>${ic('cloud')} 저장 위치 · <b>내 계정</b></span><small>${last ? `마지막 저장 ${when(last)}` : '게임을 닫으면 저장돼요'}${C.canUndo(id) ? ` · <button class="lnk" data-cundo="${id}">직전 저장으로 되돌리기</button>` : ''}</small></div>`
    : `<div class="saveat"><span>${ic('phone')} 저장 위치 · <b>이 기기</b></span><small>${progressLine(id)}</small></div>`;
  const way = (cls, icon, t, sub, pill, data, extra = '') => `<button class="u-way u-press${extra}" type="button" ${data}><i class="u-wi ${cls}">${icon}</i><span class="u-lt"><b>${t}</b><span>${sub}</span></span><span class="u-wb${pill[1] ? ' fill' : ''} u-num">${pill[0]}</span></button>`;
  const ownWay = (sub) => way('own', ic('cloud'), '소장하기', sub, [`${coin(14)}300`], `data-gbuy="own" data-gid="${id}"`);
  const brand = R.isBrand(id), adOn = PV.canReward() && !R.BM_OFF, adLeft = adOn ? BM.appLeft() : 0, tk = brand ? 0 : R.tickets();
  const gold = login ? `<span class="t-sub">내 골드 ${coin(13)} <b class="u-num">${gnum(goldOf())}</b></span>` : '';
  let body;
  if (a !== 'locked') {
    const canOwn = A.ON && !own && !R.BM_OFF;   /* 브랜드 게임도 소장 가능 (2026-11-09 대표: 브랜드 게임도 일반 게임과 같은 골드 규칙) */
    /* 전부 열림(12-05 대표 지적): 무료 게임이 유료처럼 읽히지 않게 — [플레이] 밑에 '무료 · 언제든'을 분명히, 소장은 '선택'인 덤으로 낮춤 · 하루 한 게임 규칙(오늘의 게임 · 오늘 열림)은 예전 문구 */
    const always = R.RULES.openAll && a !== 'owned';
    const ownBox = always
      ? `<div class="u-sh in"><h3 class="t-head">더 편하게 하려면 <span class="u-opt">선택</span></h3>${gold}</div><div class="u-card u-ways u-ways-opt">${ownWay('광고 없이 · 기록은 계정에 남아요')}</div>`
      : `<div class="u-sh in"><h3 class="t-head">언제든 하려면</h3>${gold}</div><div class="u-card u-ways">${ownWay('광고 없이 · 기록은 계정에 안전하게')}</div>`;
    body = `${where}<button class="u-btn block fill g u-press" data-play="${id}">${ic('play')}플레이</button>
      ${always ? `<p class="u-freeln">${ic('check')}<b>무료</b> · 언제든 할 수 있어요</p>` : ''}
      ${canOwn ? `${ownBox}${cashBtn('own', id) ? `<div class="u-cash">${cashBtn('own', id)}</div>` : ''}` : ''}`;
  } else {
    const bd = brand ? null : backDay(id), W = ['일', '월', '화', '수', '목', '금', '토'];
    const cnt = bd ? `<div class="u-card u-cnt"><div class="u-ct"><b>${bd.d.getMonth() + 1}월 ${bd.d.getDate()}일 ${W[bd.d.getDay()]}요일엔 무료</b><span class="u-num">D-${bd.k}</span></div><div class="u-cb"><i style="width:${Math.max(4, (bd.n - bd.k) / bd.n * 100)}%"></i></div><small>오늘의 게임으로 돌아오는 날까지 기다려도 돼요</small></div>` : '';
    const wk = opensThisWeek(id), ownFirst = wk >= 2 && A.ON;
    const rows = [];
    if (tk) rows.push(way('tk', ic('ticket'), '하루 열기 이용권 쓰기', `출석판 선물 · ${tk}장 있어요`, ['쓰기', 1], `data-ticket="${id}"`));
    if (adOn) rows.push(adLeft > 0 ? way('ad', ic('tv'), '광고 한 편 보고 오늘 하루', `짧은 광고 · 오늘 밤 12시까지 마음껏 · 오늘 ${adLeft}번 남음`, ['무료', !tk], `data-ad="${id}"`, tk ? '' : ' best')
      : `<div class="u-way off" aria-disabled="true"><i class="u-wi ad">${ic('tv')}</i><span class="u-lt"><b>광고 한 편 보고 오늘 하루</b><span>오늘 볼 수 있는 광고를 다 봤어요 · 내일 다시 ${BM.LIMIT.rewardApp}번</span></span><span class="u-wb u-num">무료</span></div>`);
    if (!brand) rows.push(way('day', coin(22), '골드로 오늘 하루', '광고 없이 바로', [`${coin(14)}10`], `data-gbuy="day" data-gid="${id}"`));
    const ow = ownWay(ownFirst ? `이번 주 ${wk}번 열었어요 · 언제든 · 광고 없이 · 기록은 계정에` : '언제든 · 광고 없이 · 기록은 계정에');
    if (ownFirst) rows.unshift(ow.replace('class="u-way u-press"', 'class="u-way u-press hi"')); else rows.push(ow);
    const cta = tk ? `<button class="u-btn block fill g u-press" data-ticket="${id}">${ic('ticket')}이용권으로 플레이</button>`
      : adOn && adLeft > 0 ? `<button class="u-btn block fill g u-press" data-ad="${id}">${ic('play')}광고 보고 플레이</button>`
      : !brand ? `<button class="u-btn block fill gold u-press" data-gbuy="day" data-gid="${id}">${coin(18)}골드로 플레이 · 10</button>`
      : `<button class="u-btn block fill gold u-press" data-gbuy="own" data-gid="${id}">${coin(18)}300골드로 소장하고 플레이</button>`;
    const cash = [brand ? '' : cashBtn('day', id), cashBtn('own', id)].join('');
    body = `${cnt}<div class="u-sh in"><h3 class="t-head">오늘 하려면</h3>${gold}</div><div class="u-card u-ways">${rows.join('')}</div>${cta}${cash ? `<div class="u-cash">${cash}</div>` : ''}`;
  }
  T.track('detail_open', { game: id, how: a, from: tab === 'today' ? 'home' : tab });
  setTimeout(() => RS.detailLoad(id), 0);
  const html = `<div class="u-sheethead"><span></span><button class="u-x u-press" data-close aria-label="닫기">${ic('x')}</button></div>
    <div class="u-dsc"><div class="u-dcv u-ph cover" role="img" aria-label="${g.title}" data-vt>${img(g.cover, 0, 'decoding="async"')}</div>
    <div class="u-dti">${img(g.icon, 0, 'class="u-li"')}<div class="u-lt"><span class="u-eb">${g.genre} · ${gameTag(g)}</span><h1 class="t-title">${g.title}</h1><span>${g.tagline || ''}</span></div></div>
    ${lib || R.ratingBadge(id) ? `<div class="u-meta">${lib ? `<span>${fmtKey(lib.first)} 첫 플레이 · ${lib.plays}판</span>` : ''}${R.ratingBadge(id)}</div>` : ''}
    ${RS.detailRows(id)}
    ${body}
    <p class="u-desc">${g.desc}</p></div>`;
  /* 카드 펼침 전환 (시안 3 · View Transition): 누른 칸의 그림이 상세 표지 자리로 커지며 펼쳐짐 — 지원 안 하는 브라우저 · 동작 줄이기 · 게임 중에는 그냥 시트 */
  const src = from && from.closest && from.closest('[data-open]'), pic = src && src.querySelector('img');
  if (!pic || !document.startViewTransition || !player.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('still')) return openSheet(html, 'u full');
  pic.style.viewTransitionName = 'u-hero';
  try {
    document.startViewTransition(() => { pic.style.viewTransitionName = ''; openSheet(html, 'u full vt'); const c = panel.querySelector('.u-dcv'); if (c) c.style.viewTransitionName = 'u-hero'; })
      .finished.finally(() => { const c = panel.querySelector('.u-dcv'); if (c) c.style.viewTransitionName = ''; });   /* vt 는 남겨 둠 — 지우면 그 순간 시트가 아래에서 다시 올라옴 */
  } catch { pic.style.viewTransitionName = ''; openSheet(html, 'u full'); }
}
/* 출석판 오늘 칸 받기 (대표 11-26): 서버가 하루 한 번만 줌 → 하루 열기권은 이 기기에 · 너랑 무료 +N 은 서버 칸에 → 칭찬 시트 + 바로 쓰는 곳으로 이어지는 단추 */
let attBusy = false;
async function attClaimGo(b) {
  if (attBusy) return; attBusy = true; if (b) { b.disabled = true; b.classList.add('busy'); }
  let r; try { r = await HUB.attClaim(); } catch { r = { ok: false, error: '연결이 불안정해요 · 잠시 뒤 다시 눌러 주세요' }; } finally { attBusy = false; }
  hubRedraw(); hubLoad();
  if (!r.ok) { toast(r.already ? '오늘 칸은 이미 받았어요 · 내일 다음 칸이 열려요' : r.error); return; }
  const g = r.got || {}; if (g.tk) R.addTickets(g.tk, `att:${R.keyOf(R.now())}`);   /* 열쇠는 날짜만 — 출석은 하루 한 번이라 그릇 · 칸이 달라도 장부에 한 번 (QA R1) */
  T.track('att_claim', { cell: g.cell, nr: g.nr || 0, tk: g.tk || 0 });
  const big = g.cell === 7;
  const rows = [g.nr && !R.NR_OFF ? `<div class="u-row"><i class="u-ti n">${ic('chat')}</i><span class="u-lt"><b>너랑 무료 +${g.nr}번</b><span>오늘 밤 12시까지 · 기본 대화에 먼저 쓰여요</span></span><button class="u-btn sm fill n" data-att-go="neorang">너랑 열기</button></div>` : '',
    g.tk ? `<div class="u-row"><i class="u-ti g">${ic('ticket')}</i><span class="u-lt"><b>게임 하루 열기 ${g.tk}장</b><span>잠긴 게임 하나를 오늘 열어요 · 지금 ${R.tickets()}장</span></span><button class="u-btn sm fill g" data-att-go="games">게임 고르기</button></div>` : ''].join('');
  openSheet(`<div class="intro u-attdone"><div class="u-attbadge${big ? ' big' : ''}">${big ? ic('gift') : ic('check')}</div>
    <h2>${big ? '7칸 다 모았어요! 큰 선물이에요' : `${g.cell}칸째 출석, 잘하고 있어요`}</h2>
    <p class="fsub">${R.state().streak.count || 1}일 연속으로 왔어요 · ${big ? '내일부터 1칸부터 다시 모아요' : `${7 - g.cell}번 더 오면 큰 선물`}</p>
    <div class="u-card u-group">${rows}</div>
    <div class="stack"><button class="btn ghost" data-close>좋아요</button></div></div>`);
}
/* ── 12-04 오늘의 할 일 · 첫 실행 가이드 (todo.js · 테스트 서버만) ──
   data-mclaim="fort|game|ad|all" 칸 골드 받기 · data-todo="fort|ad" 하기 · data-guide="fort|game|ad|skip|claim|restart" */
let tdBusy = false;
const tdAd = from => { T.track('ad_view', { what: 'todo', from }); return PV.reward('app', from === 'guide' ? '가이드' : '오늘의 할 일').then(r => { if (!r.ok) { adFail(r); return false; } BM.useApp(); TD.markAd(hubX()); T.track('todo_ad', { from }); hubRedraw(); toast(from === 'guide' ? '좋아요! 마지막 단계까지 왔어요' : '광고 한 번 · 받기를 눌러 골드를 받아요'); return true; }); };
async function tdClaim(id, b) {
  if (tdBusy) return;
  if (!A.current()) return needLogin(id === 'guide' ? '로그인하면 가이드 선물 골드가 지갑에 들어가요' : '로그인하면 오늘의 할 일 골드가 지갑에 쌓여요');
  tdBusy = true; if (b) b.disabled = true;
  try {
    const r = await TD.claim(hubX(), id); T.track('todo_claim', { id, amount: r.amount || 0 });
    if (id === 'guide') { TD.guideGot(); guideDone(r.amount); } else toast(`+${gnum(r.amount)}골드 받았어요 · 내 골드 ${gnum(goldOf())}`);
  } catch (e) {
    if (e.state) TD.setState(e.state);
    if (e.used && id === 'guide') { TD.guideGot(); toast('이 계정은 가이드 선물을 이미 받았어요'); }
    else toast(e.used ? '오늘은 이미 받았어요' : e.off ? '아직 열지 않은 기능이에요' : e.message);
  } finally { tdBusy = false; hubRedraw(); refreshChips(); }
}
const refreshChips = () => view.querySelectorAll('.tchips').forEach(e => { const c = e.querySelector('.goldchip'); if (c) c.outerHTML = goldChip(); else if (A.current()) e.insertAdjacentHTML('afterbegin', goldChip()); });
function guideDone(n) {
  openSheet(`<div class="intro u-attdone"><div class="u-attbadge big">${ic('gift')}</div><h2>${gnum(n || 0)}골드가 지갑에 들어왔어요</h2>
    <p class="fsub">원어데이 한 바퀴 끝! 매일 오늘의 할 일을 하면 골드가 계속 쌓여요</p>
    <div class="u-card u-group"><div class="u-row"><i class="u-ti f">${ic('moon')}</i><span class="u-lt"><b>점방 깊은 풀이</b><span>모은 골드로 열어요 · 모자라면 상점에서 채워요</span></span></div>
    ${R.NR_OFF ? '' : `<div class="u-row"><i class="u-ti n">${ic('chat')}</i><span class="u-lt"><b>너랑 대화</b><span>무료를 다 쓴 뒤에도 골드로 이어 가요</span></span></div>`}
    <div class="u-row"><i class="u-ti g">${ic('cloud')}</i><span class="u-lt"><b>게임 소장</b><span>광고 없이 · 기록은 계정에 안전하게</span></span></div></div>
    <div class="stack"><button class="btn" data-close>좋아요</button></div></div>`);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-mclaim],[data-guide],[data-todo]'); if (!t || !player.hidden) return;
  const d = t.dataset;
  if (d.guide === 'restart') { TD.guideStart(); closeSheet(); go('today', 'tab'); try { window.scrollTo(0, 0); } catch { /* */ } T.track('guide_start', { how: 'help' }); return; }
  if (!view.contains(t)) return;
  if (d.mclaim) return tdClaim(d.mclaim, t);
  const k = d.guide || d.todo, from = d.guide ? 'guide' : 'todo';
  T.track('todo_tap', { k, from });
  if (k === 'fort') { FFROM = from; return go('fortune', 'tab'); }
  if (k === 'game') { const id = R.todayId() || START.find(x => R.canPlay(x)); if (id) { PFROM = from; play(id); } return; }
  if (k === 'ad') return tdAd(from);
  if (k === 'skip') { TD.guideSkip(); hubRedraw(); return toast('언제든 오른쪽 위 ? 에서 다시 볼 수 있어요'); }
  if (k === 'claim') return tdClaim('guide', t);
});
/* 하루 열기권 쓰기 (상세 시트 · 잠긴 게임) */
function useTicketGo(id) { if (!R.useTicket(id)) return toast('하루 열기권이 없어요'); T.track('ticket_use', { game: id }); openLog(id); closeSheet(); toast(`${G(id).title} 오늘 하루 열림!`); PFROM = 'ticket'; play(id); }
/* 화면 모드: auto(폰 설정) · light · dark — index.html 첫 스크립트(__oadTheme)가 html[data-theme] 를 다시 정함 */
function setTheme(v) { SY.touchSet('theme'); try { if (v === 'auto') localStorage.removeItem('oad_theme'); else localStorage.setItem('oad_theme', v); } catch { /* */ } if (window.__oadTheme) window.__oadTheme(); T.track('theme', { v }); refreshSettings(); }
const themePick = () => document.documentElement.dataset.themePick || 'auto';
function watchAd(id) {
  if (R.BM_OFF) return toast('지금은 모든 게임을 무료로 할 수 있어요');   /* 실서버 BM 을 끈 때(rules.js PROD_BM_OFF): 모든 게임 무료라 원래 오지 않음 */
  if (PV.store()) { T.track('ad_view', { game: id, from: 'detail_locked', via: PV.name() }); return PV.reward('app', '광고').then(r => { if (!r.ok) return adFail(r); T.track('ad_done', { game: id, from: 'detail_locked', via: PV.name() }); BM.useApp(); openLog(id); R.unlockByAd(id); toast(`${G(id).title} 열림!`); PFROM = 'ad'; play(id); }); }
  if (R.PROD) return toast('광고는 원스토어 앱에서 볼 수 있어요');   /* 실서버 웹: 시험 광고 창 금지 (11-28) */
  let left = R.RULES.adSeconds;
  T.track('ad_view', { game: id, from: 'detail_locked' });
  openSheet(`<div class="ad"><div class="screen">광고 영역 (테스트)</div><div class="count" id="adc">${left}</div><div class="note">실제 서비스에서는 여기에 광고가 나와요</div>
    <div class="stack"><button class="btn" id="adok" disabled>보상 받기</button></div></div>`);
  const iv = setInterval(() => {
    left--; const c = $('#adc'); if (c) c.textContent = left;
    if (left <= 0) { clearInterval(iv); const b = $('#adok'); if (b) { b.disabled = false; b.onclick = () => { T.track('ad_done', { game: id, from: 'detail_locked' }); BM.useApp(); openLog(id); R.unlockByAd(id); closeSheet(); toast(`${G(id).title} 열림!`); PFROM = 'ad'; play(id); }; } }
  }, 1000);
}

/* 놓친 날 도장 보충: 광고 1회 (골드로는 팔지 않음) */
function stampAd() {
  if (!R.fillable()) return go('today');
  if (PV.store()) { T.track('ad_view', { what: 'stamp', from: 'stamp', via: PV.name() }); return PV.reward('app', '광고').then(r => { if (!r.ok) return adFail(r); BM.useApp(); R.fillByAd(); T.track('stamp_fill'); go('today'); toast(`🔥 ${R.state().streak.count}일 연속으로 이어졌어요!`); }); }
  if (R.PROD) return toast('광고는 원스토어 앱에서 볼 수 있어요');   /* 실서버 웹: 시험 광고 창 금지 (11-28) */
  let left = R.RULES.adSeconds; T.track('ad_view', { what: 'stamp', from: 'stamp' });
  openSheet(`<div class="ad"><div class="screen">광고 영역 (테스트)</div><div class="count" id="adc">${left}</div><div class="note">광고를 끝까지 보면 어제 도장이 채워져요</div>
    <div class="stack"><button class="btn" id="adok" disabled>도장 받기</button></div></div>`);
  const iv = setInterval(() => {
    left--; const c = $('#adc'); if (c) c.textContent = left;
    if (left <= 0) { clearInterval(iv); const b = $('#adok'); if (b) { b.disabled = false; b.onclick = () => { BM.useApp(); R.fillByAd(); T.track('stamp_fill'); closeSheet(); go('today'); toast(`🔥 ${R.state().streak.count}일 연속으로 이어졌어요!`); }; } }
  }, 1000);
}
function intro() {
  /* 실서버에 아직 보이는 게임이 없으면(catalog.js RATING 비어 있음) 게임 안내 대신 점방 중심 안내 — 테스트 · 개발은 게임이 늘 있어 그대로 */
  if (R.PROD && !R.DAILY.length) {
    openSheet(`<div class="intro"><h2 data-home role="link" style="cursor:pointer">🌙 One a Day</h2><p style="color:var(--sub);margin:4px 0 6px">하루에 하나, 오늘을 챙기는 곳</p>
    <div class="step"><div class="num">1</div><div><b>오늘의 신점 · 매일 무료</b><p>생년월일만 넣으면 그날의 점쟁이가 오늘을 읽어 줘요. 생년월일 원본은 내 폰에만 저장돼요.</p></div></div>
    <div class="step"><div class="num">2</div><div><b>더 깊은 풀이는 점방에서</b><p>무료 미리보기를 먼저 읽고, 마음에 들면 전체 풀이를 열어요.</p></div></div>
    <div class="step"><div class="num">3</div><div><b>게임은 곧 하나씩</b><p>준비가 끝난 게임부터 매일 하나씩 공개할게요.</p></div></div>
    <div class="stack"><button class="btn" data-close>시작하기</button></div></div>`);
    R.state().intro = true; R.save(); return;
  }
  openSheet(`<div class="intro"><h2 data-home role="link" style="cursor:pointer">🌙 One a Day</h2><p style="color:var(--sub);margin:4px 0 6px">${R.FREE_PLAY ? '매일 운세 · 게임 · 이야기를 챙기는 무료 앱' : '하루에 하나, 새로운 게임을 만나요'}</p>
    <div class="step"><div class="num">1</div><div><b>${R.FREE_PLAY ? '매일 자정, 오늘의 게임' : '매일 자정, 새 게임 공개'}</b><p>${R.FREE_PLAY ? '모든 플레이어에게 같은 오늘의 게임이 정해져요. 오늘의 운세도 매일 새로 나와요.' : '모든 플레이어에게 같은 게임이 열려요. 친구와 오늘 기록을 겨뤄 보세요.'}</p></div></div>
    <div class="step"><div class="num">2</div><div><b>아이콘을 누르면 바로 시작</b><p>진열장 아이콘을 누르면 곧바로 플레이 · 작은 ⓘ 는 게임 설명이에요. 한 번 만난 게임은 MY 에 모여요.</p></div></div>
    <div class="step"><div class="num">3</div><div><b>${R.FREE_PLAY ? '모든 게임 무료 · 언제든' : '또 하고 싶다면'}</b><p>${R.FREE_PLAY ? `${R.DOUBLE ? '오늘의 게임은 오늘의 할 일 보상이 2배예요. ' : '진열장의 모든 게임을 언제든 무료로 할 수 있어요. '}${R.AD_FIRST ? '막힌 곳은 광고 한 편으로 열리고, 골드는 광고 대신 쓰는 지름길이에요.' : '마음에 드는 게임은 소장하면 기록이 계정에 남아요.'}` : '오늘의 게임이 아닌 날엔 광고를 보거나 소장해서 다시 즐길 수 있어요.'}</p></div></div>
    ${R.TODO_ON ? `<div class="step"><div class="num">4</div><div><b>오늘의 할 일로 골드 모으기</b><p>출석 · 운세 · 게임 한 판 · 광고 한 번마다 골드가 쌓여요. 모은 골드로 점방 풀이 · 너랑 대화를 열어요.</p></div></div>` : ''}
    <div class="stack">${R.TODO_ON ? '<button class="btn" data-guide="restart">처음 가이드 다시 따라 하기</button><button class="btn ghost" data-close>닫기</button>' : '<button class="btn" data-close>시작하기</button>'}</div></div>`);
  R.state().intro = true; R.save();
}

// ── 게임 실행 ──────────────────────────────────────
// 게임 화면(iframe)은 열 때마다 새로 만들고 닫을 때 지움 → 방문 기록이 쌓이지 않고, 소리·메모리도 깨끗이 정리됨
const player = $('#player');
let frame = null, playing = null;
function play(id, synced) {
  if (R.access(id) === 'hidden') return toast('이 게임은 곧 열려요');
  if (!R.canPlay(id)) return detail(id);
  if (!synced && C.alwaysOn(id) && !C.on(id)) { openSheet(`<div class="intro"><h2>계정 기록 확인 중…</h2></div>`); C.syncAlways(id, 'before').then(() => play(id, true)); return; }
  if (!synced && C.on(id)) {
    const t0 = Date.now();
    openSheet(`<div class="intro"><h2>계정 기록 확인 중…</h2><p class="fsub">${G(id).title}</p></div>`);
    C.syncAlways(id, 'before').then(() => C.beforePlay(id)).then(r => {
      if (r.act === 'ask') return cloudAsk(id, r);
      if (r.act === 'pull') { openSheet(`<div class="intro"><h2>계정 기록을 불러왔어요</h2><p class="fsub">다른 기기에서 하던 ${G(id).title} 기록이에요${r.sum ? ` · ${r.sum}` : ''}</p><div class="stack"><button class="btn" data-play-synced="${id}">▶ 이어서 하기</button></div></div>`); return; }
      if (Date.now() - t0 > 2500) { openSheet(`<div class="intro"><h2>준비됐어요</h2><div class="stack"><button class="btn" data-play-synced="${id}">▶ 플레이</button></div></div>`); return; }
      play(id, true);
    });
    return;
  }
  closeSheet(); HM.live = false; unwatchTab();   /* 탭 받침 CloseWatcher 는 게임 동안 쉼 (게임 쪽 CloseWatcher 가 받음 · 닫으면 go 가 다시 켬) */
  playing = { id, t: Date.now() };
  const now0 = performance.now();
  T.track('game_start', { game: id, how: R.access(id), today: R.gameOn(R.dayIndex()) === id ? 1 : 0, from: synced ? (PFROM ? PFROM : 'synced') : PFROM || 'other', ms: HM.t ? Math.round(now0 - HM.t) : -1, ms0: Math.round(now0), nth: ++HM.nth }); PFROM = '';
  R.recordPlay(id);
  // 게임용 기록 여러 칸을 '누른 순간', 게임 화면(iframe)을 넣기 '전에' 만들어 둠
  //   · 폰 크롬은 터치 없이 만든 기록을 뒤로가기 때 건너뛰어 앱이 꺼짐 → 터치 순간에 미리 쌓고, 하나씩 씀
  //   · iframe 을 먼저 넣으면 게임이 불러와지면서 방금 만든 기록이 사라질 수 있음
  /* 앱이 스스로 되돌리는 중(게임 닫기 hdrop · 시트 남은 칸 markSpare · 탭 옮기기 tbLeave · 너랑 안 칸)이면 그 popstate 가 다 온 뒤 게임 칸을 쌓음 (popstate 처리기 → rearm)
     먼저 쌓으면 늦게 온 되돌리기가 게임 칸을 지움 · 막 닫은 시트의 남은 칸은 그 되돌리기 아래로 사라지므로 다시 쓰지 않음 */
  if (eatN) { spare = false; clearTimeout(spareT); needArm = true; }
  else hpush({ game: id, g: 1 });   /* 막 닫은 시트(계정 기록 확인 등)의 남은 칸을 게임 칸으로 — 게임을 닫은 뒤 헛도는 칸이 남지 않게 */
  frame = document.createElement('iframe'); backReady = false; gReady = false;
  frame.id = 'frame'; frame.title = G(id).title; frame.allow = 'autoplay; fullscreen; vibrate';
  frame.src = `${G(id).path}${G(id).path.includes('?') ? '&' : '?'}v=${(window.OAD_GV && window.OAD_GV[id]) || VERSION}`;   /* 꼬리표 = 빌드가 준 그 게임 내용 해시(index.html OAD_GV · 12-11) — 게임만 바뀐 배포도 새 index.html 을 받게 */
  player.prepend(frame); lockFrame(true);
  // 게임 안 오류도 함께 기록 (같은 주소라 직접 들을 수 있음)
  frame.addEventListener('load', () => { try { const w = frame && frame.contentWindow; if (!w) return; w.addEventListener('error', e => T.trackError('game:' + id, e.error || e.message)); w.addEventListener('unhandledrejection', e => T.trackError('game:' + id, e.reason)); } catch { /* 다른 주소면 건너뜀 */ } });
  player.hidden = false; recede();
  document.body.style.overflow = 'hidden';
  watch();
}
// 게임 창 고정: 앱 속 브라우저(카톡 등)는 주소창이 앱 바깥이라 화면 높이 자체가 바뀜 → 지금까지 본 '가장 작은 높이'를 px 로 고정
//   커질 때는 그대로(게임은 크기 변화를 모름) · 더 작아질 때만 한 번 줄임 · 폭이 바뀌면(화면 회전) 새로 잼
//   PC(마우스 · 앱 속 브라우저 아님)는 주소창이 출렁이지 않으므로 창 높이를 늘 그대로 따름 (줄였다 늘린 창에서 게임이 작게 멈추던 문제)
let lockW = 0, lockH = 0;
/* 키보드 구분 (2026-10-30 다꾸 · 폴드 접힘 제보: 입력칸 키보드를 내린 뒤에도 게임이 낮은 높이로 남아 아래 절반이 빔)
   예전 규칙 '더 작아질 때만 줄임'이 키보드로 줄어든 높이까지 잠가 버렸음 → 키보드일 때는 잠금은 그대로 두고 화면만 잠깐 맞춤
   키보드로 봄: 같은 폭에서 잠근 높이의 25% 넘게 줄었음 · 또는 게임(iframe) 안 입력칸에 포커스가 있음 (주소창 출렁임은 보통 10% 안쪽) */
const KB_DROP = 0.75;
function frameTyping() {
  try { if (!frame || document.activeElement !== frame) return false; const a = frame.contentDocument && frame.contentDocument.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); } catch { return false; }
}
function lockFrame(on) {
  document.documentElement.classList.toggle('playing', on); document.body.classList.toggle('playing', on);
  if (!on) { document.documentElement.style.removeProperty('--ph'); lockW = lockH = 0; return; }
  const vv = window.visualViewport, h = Math.round(Math.min(innerHeight, vv ? vv.height : innerHeight));
  let ph;
  if (isPC()) { lockW = innerWidth; lockH = innerHeight; ph = lockH; }
  else if (!lockH || Math.abs(innerWidth - lockW) > 40) { lockW = innerWidth; lockH = h; ph = h; }   /* 처음 · 화면 회전(폭이 바뀜): 새로 잼 */
  else if (h < lockH * KB_DROP || (h < lockH && frameTyping())) ph = h;   /* 키보드: 잠금은 그대로 · 보이는 높이에만 잠깐 맞춤 → 내리면 원래 높이로 */
  else { lockH = Math.min(lockH, h); ph = lockH; }   /* 앱 속 브라우저 주소창 출렁임: 지금까지 본 가장 작은 높이로 고정 (커질 때는 그대로) */
  document.documentElement.style.setProperty('--ph', ph + 'px');
}
addEventListener('resize', () => { if (!player.hidden) lockFrame(true); });
window.visualViewport && visualViewport.addEventListener('resize', () => { if (!player.hidden) lockFrame(true); });
/* via: 어떻게 끝났나 — os(원스토어 백키) · pop(방문 기록 뒤로) · cw(CloseWatcher 뒤로) · 뒤에 _t 가 붙으면 게임이 답하지 않아 시간 초과 · _n 은 게임 창 없음
        game(게임 안 「원어데이로」 oad:exit) · button(시트의 나가기 단추) · home(원어데이 로고) · other · ready: 게임 준비 신호(oad:ready)를 받았나 (2026-11-30 — 다음엔 기록만 보고 가림) */
function closeGame(via) {
  const was = playing && playing.id, sec = playing ? Math.round((Date.now() - playing.t) / 1000) : 0;
  if (playing) { T.track('game_end', { game: playing.id, sec, via: via || 'other', ready: gReady ? 1 : 0 }); playing = null; }
  if (was) owBand(sec);
  player.hidden = true; lockFrame(false); recede();
  if (frame) { frame.remove(); frame = null; }
  document.body.style.overflow = '';
  go(tab, 'game');
  setTimeout(() => { if (player.hidden) unparkHere(); }, 0);   /* 접어 둔 앞 단계 위에서 연 게임이면 닫은 뒤 그 단계로 */
  // 소장 게임: 닫은 뒤 계정에 올림 · 아니면 (조건 맞을 때) 소장 권유
  if (was && C.alwaysOn(was)) setTimeout(() => C.syncAlways(was, 'after'), 300);
  if (was && C.on(was)) setTimeout(() => C.afterPlay(was).then(r => { if (r.ok) toast('계정에 저장됐어요'); }), 300);
  else if (was && nudgeOwn(was)) return;
  // 첫 게임을 마치고 돌아오면 홈 화면 추가 권유 (사다리 1차 · 예전 한 번 권유를 이미 본 사람은 1차를 쓴 것으로)
  if (localStorage.getItem('oad_nudged')) { const o = offerState(); if (!(o.done || []).includes('first')) { o.done = [...(o.done || []), 'first']; o.n = (o.n || 0) + 1; offerSave(o); } }
  else setTimeout(() => offerInstall('first'), 500);
}
/* 한 단어 · 게임 뒤 한 줄 띠 (2026-11-30 대표 "운세 안에 넣으니까 묻혀" · 11-30 대표 "켜" · 실서버도)
   게임을 한 판(20초 넘게) 하고 돌아왔을 때 · 하루 한 번(oad_ow_band = 띄운 날) · 오늘 이미 받았으면 안 띄움
   소장 · 설치 권유 시트가 떠 있으면 이번엔 쉼(띄운 날로 셈하지 않음) · 9초 뒤 저절로 내려감 · 빨간 점 · 알림 없음 */
const OWB = 'oad_ow_band';
function owBand(sec) {
  if (sec < 20) return;
  const day = R.keyOf(R.now());
  try { if (localStorage.getItem(OWB) === day) return; const r = JSON.parse(localStorage.getItem('oad_oneword') || 'null'); if (r && r.day === day && r.res) return; } catch { return; }
  setTimeout(() => {
    if (!player.hidden || !sheet.hidden || document.getElementById('ow') || $('.owband')) return;
    try { localStorage.setItem(OWB, day); } catch { /* */ }
    const b = document.createElement('div'); b.className = 'owband'; b.style.bottom = (tabsH() + 10) + 'px';
    b.innerHTML = `<button class="owb-go" type="button" data-owband="go"><i>${ic('spark')}</i><span><b>오늘 나를 한 단어로?</b><small>질문 5개 · 30초 · 하루 1번 무료</small></span><em>받기</em></button><button class="owb-x" type="button" data-owband="x" aria-label="닫기">${ic('x')}</button>`;
    document.body.append(b); T.track('oneword_band', { what: 'view', tab });
    b._t = setTimeout(() => owBandOff(b, 'auto'), 9000);
  }, 900);
}
function owBandOff(b, what) { if (!b || !b.isConnected) return; clearTimeout(b._t); b.classList.add('off'); setTimeout(() => b.remove(), 260); if (what !== 'go') T.track('oneword_band', { what }); }
document.addEventListener('click', e => { const t = e.target.closest('[data-owband]'); if (!t) return; const b = t.closest('.owband'), go1 = t.dataset.owband === 'go'; owBandOff(b, go1 ? 'go' : 'close'); if (go1) owOpen('game'); });
// 뒤로가기: 먼저 게임에게 물어봄 (팝업 닫기 · 이전 화면 · 일시정지) → 게임이 처리하면 다시 막아 두고, 게임 첫 화면이면 원어데이로
let backWait = null, backReady = false, gReady = false, backVia = '';   // backReady: 게임이 뒤로가기를 직접 처리한다고 알려 옴 · gReady: 준비 신호(oad:ready)가 옴 · backVia: 지금 묻는 뒤로가기가 어디서 왔나
/* 준비 신호 전: 게임에 뒤로가기 처리기가 아직 없음 → 물으면 답이 없어 셸이 닫던 길. 원스토어 백키 · 방문 기록 뒤로는 무시(8초 넘게 안 오면 옛 게임으로 보고 그대로 닫음) */
const READY_MS = 8000, notReady = () => !!playing && !gReady && Date.now() - playing.t < READY_MS;
// 뒤로가기 받기 두 가지:
//  ① CloseWatcher (안드로이드 크롬 120+ 등): 폰의 뒤로가기를 방문 기록보다 먼저 받음 → 기록을 쓰지 않으니 앱이 꺼질 일이 없음
//  ② 방문 기록 한 칸 (그 밖의 브라우저): 폰 크롬은 터치 없이 만든 기록을 건너뛰므로, 기록은 '터치가 있을 때만' 다시 채움
const DEPTH = 1, gDepth = () => (history.state && history.state.game ? history.state.g || 1 : 0);
let cw = null, needArm = false;
const active = () => !navigator.userActivation || navigator.userActivation.isActive;
/* 칸을 지금 넣어도 되나: 터치 중이거나, 크롬 계열이 아님 (터치 없이 넣은 칸의 아래 칸을 건너뛰는 건 크롬 · 삼성 인터넷 · 앱 속 브라우저(WebView) — 사파리 · 아이폰은 그대로 넣는 게 나음) */
const CHROMIUM = /Chrome\/\d/.test(navigator.userAgent) && !/CriOS|EdgiOS|FxiOS/.test(navigator.userAgent);
const canPush = () => active() || !CHROMIUM;
function watch() { if (!('CloseWatcher' in window) || player.hidden) return; try { if (cw) cw.destroy(); cw = new CloseWatcher(); cw.onclose = () => { cw = null; askGame('cw'); }; } catch { cw = null; } }
function rearm() { if (player.hidden) return; if (eatN) { needArm = true; return; }   /* 앱이 되돌리는 중: 그 popstate 가 다 온 뒤 (popstate 처리기가 다시 부름) */
  if (!active()) { needArm = true; return; } needArm = false; if (!cw) watch(); if (gDepth() < DEPTH) hpush({ game: true, g: gDepth() + 1 }); }
// 게임을 만지면(터치 활성) 비어 있던 받침을 다시 채움
setInterval(() => { if (!player.hidden && (needArm || !cw && 'CloseWatcher' in window) && navigator.userActivation && navigator.userActivation.isActive) rearm(); }, 250);
// 게임 닫기: 받침 정리 · 남은 게임 기록을 되돌려 원어데이 첫 기록으로
function leaveGame(via) { const g = eatN ? 0 : gDepth();   /* 되돌리는 중에 연 게임은 게임 칸을 아직 안 쌓음(play) — 지금 칸은 옛 게임 칸이라 세면 한 칸 더 되돌림 */ if (cw) { const c = cw; cw = null; c.onclose = null; try { c.destroy(); } catch { /* */ } } needArm = false; clearTimeout(backWait); backWait = null; closeGame(via); if (g) hdrop(g); }
function exitGame(via) { leaveGame(via || 'other'); }
function goHome() { if (!sheet.hidden) closeSheet(); if (!player.hidden) exitGame('home'); go('today', 'tab'); try { window.scrollTo(0, 0); } catch { /* */ } }
// 뒤로가기 한 번: 확인 창 → 게임에게 묻기(팝업 닫기 · 이전 화면) → 게임 첫 화면이면 원어데이로
function askGame(via) {
  if (player.hidden) return;
  if (!$('#sheet').hidden) { closeSheet(); watch(); rearm(); return; }
  if (!frame || !frame.contentWindow) return leaveGame(via + '_n');
  clearTimeout(backWait); backVia = via || 'other';
  backWait = setTimeout(() => { backWait = null; leaveGame(backVia + '_t'); }, backReady ? 3000 : 450);   // 응답 없는 게임(옛 버전)은 바로 닫음 · 처리하는 게임은 넉넉히 기다림
  frame.contentWindow.postMessage({ type: 'oad:back' }, '*');
}
/* 게임 중 방문 기록 뒤로(앱이 먹을 칸이 아닌 것): 준비 신호 전이면 무시하고 게임 칸만 다시 (원스토어 안은 백키가 기록을 쓰지 않으니 이때 온 것은 늘 늦게 온 되돌리기 ·
   그 밖에는 칸을 바로 다시 넣을 수 있을 때만 — 못 넣는데 무시하면 다음 뒤로가기가 앱을 나감) */
function gamePop() {
  if (notReady() && (OS.on || canPush())) { rearm(); return; }
  askGame('pop');
}
// 게임 쪽에서 보내는 메시지: { type: 'oad:exit' } → 원어데이로 · { type: 'oad:reset' } → 처음부터(계정 저장도 새 판) · { type: 'oad:back-result', handled } → 뒤로가기 처리 결과
addEventListener('message', e => {
  const d = e.data; if (!d || player.hidden) return;
  if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;   // 지금 띄운 우리 게임이 보낸 것만
  if (d.type === 'oad:req' && playing) return gameReq(playing.id, d);
  if (d.type === 'oad:exit') exitGame('game');
  else if (d.type === 'oad:ready') { backReady = !!d.back; gReady = true; }
  else if (d.type === 'oad:reset' && playing) C.markReset(playing.id);   /* 게임 설정의 「처음부터」 → 계정 저장도 새 판으로 (cloud.js markReset) */
  else if (d.type === 'oad:error' && playing) T.trackError('game:' + playing.id, d.msg);
  else if (d.type === 'oad:track' && playing && typeof d.name === 'string') T.track('g_' + d.name.slice(0, 20), { game: playing.id, ...(d.p && typeof d.p === 'object' ? d.p : {}) });
  else if (d.type === 'oad:back-result' && backWait) { clearTimeout(backWait); backWait = null; if (d.handled) { watch(); rearm(); } else leaveGame(backVia); }
});

// ── 게임 안 BM: 게임(iframe)의 요청 → 확인 · 광고 · 골드 → 결과를 돌려줌 (게임 혼자서는 골드가 빠지지 않음) ──
try { const k = 'oad_exp_day', t = R.keyOf(new Date()); if (localStorage.getItem(k) !== t) { localStorage.setItem(k, t); setTimeout(() => T.track('exp', { bm: BM.group(), help: BM.helpOn() ? 1 : 0 }), 1500); } } catch { /* */ }
let payCfg = {}; const payReady = P.config().then(c => { const fg0 = FG(); payCfg = c || {}; if (FG() !== fg0 && tab === 'fortune' && player.hidden && sheet.hidden) go('fortune');   /* 12-09: 설정이 와서 점방 원화/골드가 바뀌면 보고 있던 점방 가격 글자를 다시 그림 */ if (c && c.ads) { for (const k of Object.keys(BM.LIMIT)) if (Number.isFinite(c.ads[k])) BM.LIMIT[k] = c.ads[k]; if (c.ads.rewardBy && typeof c.ads.rewardBy === 'object') BM.LIMIT.rewardBy = { ...BM.LIMIT.rewardBy, ...c.ads.rewardBy }; } });   /* rewardBy: 게임별 보상형 한도 (브랜드 게임 10 · 2026-11-09) */
const reply = (id, result) => { try { frame && frame.contentWindow.postMessage({ type: 'oad:res', id, result }, location.origin); } catch { /* */ } };
/* 그날 운세와 같은 씨앗 (오늘의 패 등 — 날짜 · 점쟁이 · 키워드 · 점수의 해시만 · 생년월일 X) · 운세 정보가 없으면 '' (게임은 날짜 씨앗) */
function fortuneSeed() { try { const me = FT && FT.loadMe(); if (!me) return ''; const f = FT.fortune(me, R.now()); let h = 2166136261; for (const c of `${R.keyOf(R.now())}|${f.ch}|${f.key}|${f.total}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); } catch { return ''; } }
async function gameReq(gid, d) {
  const fn = d.fn, a = d.args || [], grp = BM.group(), me = A.current(), owned = !!(me && R.state().owned[gid]);
  const shopOf = () => ((me && me.shop) || payCfg.shop || {})[gid] || {};
  const done = r => reply(d.id, r);
  if (fn === 'hello') {
    if (!(me && me.shop) && !payCfg.shop) await Promise.race([payReady.catch(() => {}), new Promise(r => setTimeout(r, 600))]);   /* 가격표 오기 전 hello 에 빈 가격으로 답하면 게임이 그 세션 내내 골드 상품을 숨김 (룬 다이스 11-03) — 짧게 기다림 */
    const on = grp !== 'A' && A.ON;
    return done({ ok: true, v: 1, group: grp, login: !!me, owned, noAds: owned, gold: me ? (me.gold && me.gold.total) || 0 : null,
      prices: on ? Object.fromEntries(Object.entries(shopOf()).filter(([, v]) => !v.off).map(([k, v]) => [k, v.gold])) : {}, items: me ? (me.items || []).filter(x => x.startsWith('item:' + gid + ':')).map(x => x.split(':')[2]) : [],
      ads: { reward: on && BM.rewardLeft(gid) > 0 && PV.canReward(gid), rewardLeft: on && PV.canReward(gid) ? BM.rewardLeft(gid) : 0, inter: grp === 'C' && !owned && PV.canInter(gid) }, help: BM.helpOn(),
      env: R.FLAGS.env, coupon: R.FLAGS.coupon, fortune: { seed: fortuneSeed() }, today: gid === R.todayId(), double: R.DOUBLE && gid === R.todayId(), adFirst: R.AD_FIRST });   /* today · double: 12-04 F1 오늘의 게임이면 게임 안 보상 2배를 걸 수 있게 · adFirst: F2 막는 곳은 광고로 뚫고 골드는 지름길(게임마다 사업 PD 가 반영) · coupon: 브랜드 매장 쿠폰 발급 여부 (실서버 끔 — catalog.js BRAND_COUPON_PROD) */
  }
  if (fn === 'rewardedAd') {
    const place = String(a[0] || '').slice(0, 20);
    if (grp === 'A') return done({ ok: false, reason: 'off' });
    if (BM.rewardLeft(gid) <= 0) { T.track('bm_limit', { game: gid, placement: place }); return done({ ok: false, reason: 'limit' }); }
    if (owned) { BM.useReward(gid); T.track('bm_ad', { game: gid, placement: place, via: 'owner' }); toast('소장 혜택 · 광고 없이 받았어요'); return done({ ok: true, via: 'owner' }); }
    T.track('bm_offer', { game: gid, placement: place, what: 'ad' });
    if (!PV.canReward(gid)) return done({ ok: false, reason: 'off' });
    return PV.reward(gid, '보상형 광고 (테스트)').then(x => { if (x.ok) { BM.useReward(gid); T.track('bm_ad', { game: gid, placement: place, via: x.via || PV.name() }); } else if (PV.store()) adFail(x); done(x.ok ? { ok: true, via: x.via || 'test' } : { ok: false, reason: x.reason === 'cancel' || x.reason === 'limit' ? x.reason : PV.store() ? 'off' : 'cancel' }); });
  }
  if (fn === 'interstitial') {
    BM.countPlay(gid);
    if (!BM.interOk(gid, owned)) return done({ ok: true, shown: false });
    BM.useInter(gid); T.track('bm_inter', { game: gid, placement: String(a[0] || '').slice(0, 20) });
    return PV.inter(gid, '전면 광고 (테스트)').then(sh => done({ ok: true, shown: !!sh }));
  }
  if (fn === 'spend') {
    const item = String(a[0] || ''), ref = /^[A-Za-z0-9-]{8,64}$/.test(a[1] || '') ? a[1] : Math.random().toString(36).slice(2) + Date.now().toString(36);
    const x = shopOf()[item];
    if (grp === 'A' || !A.ON) return done({ ok: false, reason: 'off' });
    if (!me) { onSheetClose = () => done({ ok: false, reason: 'login' }); needLogin('게임 안에서 골드를 쓰려면 로그인해 주세요 (로그인하면 게임이 처음 화면으로 돌아가요)'); return; }
    if (!x) return done({ ok: false, reason: 'error' });
    const gold = (me.gold && me.gold.total) || 0;
    T.track('bm_offer', { game: gid, item, what: 'gold' });
    onSheetClose = () => done({ ok: false, reason: 'cancel' });
    openSheet(`<div class="intro"><h2>${x.name}</h2><div class="payrow"><span>내 골드 ${gnum(gold)}</span><b>${coin(18)} ${gnum(x.gold)}</b></div>
      <div class="stack">${gold >= x.gold ? `<button class="btn" id="bmUse">${coin(18)} ${gnum(x.gold)} 골드 쓰기</button>` : `<button class="btn gold" id="bmShop">골드 충전하기 (${gnum(x.gold - gold)}개 모자라요)</button>`}<button class="btn ghost" id="bmNo">괜찮아요</button></div></div>`);
    $('#bmNo').onclick = () => closeSheet();
    const sb = $('#bmShop'); if (sb) sb.onclick = () => { onSheetClose = () => done({ ok: false, reason: 'short' }); shop(); };
    const ub = $('#bmUse'); if (ub) ub.onclick = async () => {
      ub.disabled = true; ub.textContent = '쓰는 중…';
      try { const r = await A.call({ act: 'use', game: gid, item, ref }); onSheetClose = null; closeSheet(); T.track('bm_use', { game: gid, item, gold: x.gold }); done({ ok: true, ref, gold: r.gold && r.gold.total }); if (x.kind === 'item') A.refresh(); }
      catch (e) { onSheetClose = null; closeSheet(); toast(e.message); done({ ok: false, reason: e.reason || (e.short ? 'short' : 'error') }); }
    };
    return;
  }
  /* 공통 랭킹 (2026-11-27): 옛 v2 submitScore = 판 이름이 게임 id 인 주간 판 · 로그인한 누구나(소장 조건 없음) · assisted 판도 오름 (대표 11-27) · 연결이 끊기면 기기에 보관했다 다시 보냄 */
  if (fn === 'score') {
    try { const r = await RS.fromLegacy(gid, a[0], !!(a[1] && a[1].assisted)); if (r.ok) T.track('hall_post', { game: gid, rank: r.rank }); return done(r); }
    catch (e) { return done({ ok: false, reason: 'error' }); }
  }
  /* v3 bm.rank.start · submit · open · mine — 판은 그 게임 것만 (rank.js boardOf) */
  if (fn === 'rank') {
    try { return done(await RS.fromGame(gid, String(a[0] || ''), (a[1] && typeof a[1] === 'object') ? a[1] : {})); }
    catch (e) { return done({ ok: false, reason: 'error' }); }
  }
  if (fn === 'board') {
    try { const t = await A.token().catch(() => ''); const r = await fetch('/api/me', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify({ act: 'board', game: gid }) }).then(x => x.json()); return done(r && r.ok ? r : { ok: false, reason: 'error' }); }
    catch { return done({ ok: false, reason: 'error' }); }
  }
  done({ ok: false, reason: 'unknown' });
}
// 테스트 광고 (진짜 광고망은 승인 후): 보상형은 5초 뒤 '보상 받기', 전면은 5초 뒤 '닫기'
function fakeAd(label, reward) {
  if (R.PROD) return Promise.resolve(!reward);   /* 실서버: 시험 광고 창은 절대 안 띄움 — 보상형 '못 봄' · 전면 '건너뜀' (11-28 대표 제보 · 원스토어 밖 웹) */
  if (R.BM_OFF) return Promise.resolve(!reward);   /* 실서버 BM 을 끈 때(rules.js PROD_BM_OFF)만: 보상형은 '못 봄', 전면은 '건너뜀' (그룹 A 고정이라 원래 여기까지 오지 않음 · 이중 안전) */
  return new Promise(res => {
    let left = R.RULES.adSeconds, fin = false; const end = ok => { if (fin) return; fin = true; clearInterval(iv); onSheetClose = null; closeSheet(); res(ok); };
    openSheet(`<div class="ad"><div class="screen">${label}</div><div class="count" id="adc">${left}</div><div class="note">실제 서비스에서는 여기에 광고가 나와요</div>
      <div class="stack"><button class="btn" id="adok" disabled>${reward ? '보상 받기' : '닫기'}</button>${reward ? '<button class="btn ghost" id="adno">그만 보기 (보상 없음)</button>' : ''}</div></div>`);
    onSheetClose = () => { if (!fin) { fin = true; clearInterval(iv); res(!reward); } };
    const iv = setInterval(() => { left--; const c = $('#adc'); if (c) c.textContent = Math.max(0, left); if (left <= 0) { clearInterval(iv); const b = $('#adok'); if (b) { b.disabled = false; b.onclick = () => end(true); } } }, 1000);
    const no = $('#adno'); if (no) no.onclick = () => end(false);
  });
}

// ── 공통 클릭 처리 ─────────────────────────────────
/* 시트 안에서 눌러 다른 시트 화면으로 넘어가는 것 = 한 단계 (뒤로가기 = 앞 시트 화면) */
const STEP_KEYS = ['gbuy', 'mybuy', 'restoreCode', 'delacctOpen', 'shop', 'ghist', 'fortuneEdit', 'paid', 'paidEdit', 'type', 'chat', 'fpack', 'freebie', 'login'];
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tarot],[data-type],[data-tyshare],[data-tycard],[data-sharecard],[data-chat],[data-mypaid],[data-mybuy],[data-restore-code],[data-delacct-open],[data-delacct],[data-fpack],[data-freebie],[data-fbclaim],[data-recap],[data-fcal],[data-fday],[data-stampfill],[data-share],[data-paid-edit],[data-rest],[data-helpg],[data-bmg],[data-play-synced],[data-cpick],[data-nudge-off],[data-cundo],[data-shop],[data-pack],[data-ghist],[data-cbuy],[data-gbuy],[data-strict],[data-gfort],[data-login],[data-logout],[data-track-off],[data-sd-close],[data-paid],[data-buy],[data-fortune],[data-fortune-edit],[data-fortune-del],[data-play],[data-open],[data-ad],[data-close],[data-exit],[data-intro],[data-day],[data-reset],[data-tab-go],[data-install],[data-ext],[data-copy],[data-hide-install],[data-idiag],[data-igift],[data-wk],[data-lab],[data-settings],[data-bseg],[data-home],[data-att-claim],[data-att-go],[data-ticket],[data-theme-set],[data-nrgo],[data-oslogin],[data-oslink],[data-osplain],[data-osconnect],[data-fme],[data-fmedel],[data-osretry]');
  if (!t) return;
  const d = t.dataset;
  /* 게임 · 운세로 넘어갈 때 붙일 from: 오늘 허브 카드(hub) · 아래 게임 칸(home_<칸>) */
  const bk = t.closest('[data-blk]'), hb = t.closest('[data-hub]'), home = !!(bk && HM.live && view.contains(bk));
  const inF = sdOpen || (tab === 'fortune' && sheet.hidden && view.contains(t));   /* 운세 화면(탭 · 지난 날) 안에서 누름 */
  if (d.play) PFROM = d.from || (inF ? 'fort_lucky' : !sheet.hidden ? 'detail' : home ? 'home_' + bk.dataset.blk : tab === 'today' ? 'home' : tab);
  if ('fortune' in d || d.paid) FFROM = hb ? (d.paid ? 'hub_hook' : 'hub') : home ? 'home_card' : inF ? 'detail' : !sheet.hidden ? 'sheet' : tab === 'today' ? 'home' : tab;
  const iwhere = d.where || (home ? (bk.dataset.blk === 'install' ? 'banner' : bk.dataset.blk) : !sheet.hidden ? 'sheet' : tab);
  if ('install' in d || 'ext' in d || 'hideInstall' in d) T.track('install_click', { where: iwhere, how: I.how(), what: 'install' in d ? 'install' : 'ext' in d ? 'ext' : 'hide' });
  if (!sheet.hidden && t.closest('#sheet') && STEP_KEYS.some(k => k in d)) stepNext = Date.now();   /* 시트 안에서 다음 화면 → 한 단계 (openSheet) */
  if ('attClaim' in d) attClaimGo(t);
  else if (d.attGo) { closeSheet(); if (d.attGo === 'neorang') { nrVia = 'att'; go('neorang', 'tab'); } else { if (tab !== 'today') go('today', 'tab'); setTimeout(() => toGames(true), 80); } }
  else if (d.ticket) useTicketGo(d.ticket);
  else if (d.themeSet) setTheme(d.themeSet);
  else if (d.nrgo !== undefined) { if (!R.NR_OFF) nrDeep = d.nrgo; nrVia = 'box'; go('neorang', 'tab'); }
  else if ('settings' in d) { T.track('tab', { tab: 'settings' }); openSettings(); }
  else if (d.bseg) { if (d.bseg !== boxSeg) { boxSeg = d.bseg; T.track('tab', { tab: 'box', what: d.bseg }); } go('box', 'seg', d.bseg); }
  else if (d.mypaid) { park(); paidPage(d.mypaid); }   /* 내 구매 → 풀이: 내 구매는 접어 둠 */
  else if ('mybuy' in d) myBuys();
  else if ('restoreCode' in d) restoreForm();
  else if ('delacctOpen' in d) deleteAccount();
  else if ('delacct' in d) deleteAccountGo(t);
  else if ('fpack' in d) fortunePack();
  else if ('freebie' in d) freebieOpen();
  else if (d.fbclaim) freebieClaim(d.fbclaim, t);
  else if ('tarot' in d) ex().then(E => E.tarot.open(XC())).catch(er => { console.error(er); toast('잠시 뒤 다시 해 주세요'); });
  else if ('type' in d) ex().then(E => E.types.open(XC())).catch(er => { console.error(er); toast('잠시 뒤 다시 해 주세요'); });
  else if (d.tyshare) ex().then(E => E.types.share(XC(), d.tyshare)).catch(er => { console.error(er); toast('잠시 뒤 다시 해 주세요'); });
  else if (d.tycard) ex().then(E => E.types.saveCard(XC(), d.tycard)).catch(er => { console.error(er); toast('잠시 뒤 다시 해 주세요'); });
  else if ('chat' in d) ex().then(E => E.chat.open(XC())).catch(er => { console.error(er); toast('잠시 뒤 다시 해 주세요'); });
  else if (d.recap) recapAnswer(d.recap);
  else if ('fcal' in d) fortuneCalendar(d.fcal || '');
  else if (d.fday) { FFROM = 'cal'; park(); fortuneDetail(d.fday); }   /* 달력 → 지난 날: 달력은 접어 둠 → 뒤로가기 = 달력 */
  else if ('stampfill' in d) stampAd();
  else if (d.share) shareCompat(d.share);
  else if (d.sharecard) saveCompatCard(d.sharecard);
  else if (d.paidEdit) partnerForm(d.paidEdit);
  else if (d.helpg) { BM.setHelp(d.helpg); T.track('exp', { bm: BM.group(), help: BM.helpOn() ? 1 : 0 }); go('settings'); toast(`응원 선물 ${d.helpg === 'on' ? '켜짐' : '꺼짐'}`); }
  else if (d.bmg) { BM.setGroup(d.bmg); T.track('exp', { bm: BM.group(), help: BM.helpOn() ? 1 : 0 }); go('settings'); toast(`BM 그룹 ${d.bmg}`); }
  else if (d.playSynced) play(d.playSynced, true);
  else if (d.cpick) cloudPick(d.gid, d.cpick, t);
  else if ('nudgeOff' in d) { try { const n = JSON.parse(localStorage.getItem('oad_ownnudge') || '{}'); n.off = 1; localStorage.setItem('oad_ownnudge', JSON.stringify(n)); } catch { /* */ } closeSheet(); toast('다시 보지 않을게요'); }
  else if (d.cundo) { if (!t.dataset.confirm) { t.dataset.confirm = 1; t.textContent = '한 번 더 누르면 되돌려요'; } else C.undo(d.cundo).then(() => { closeSheet(); toast('☁ 직전 저장으로 되돌렸어요'); }).catch(er => toast(er.message)); }
  else if ('shop' in d) shop('', d.shop || (tab === 'fortune' ? 'fort' : 'home'), d.shop === 'nr' ? NRP().basic - (A.current() ? goldOf() : 0) : 0);
  else if (d.pack) buyPack(d.pack);
  else if ('ghist' in d) goldHistory();
  else if (d.cbuy) cashBuy(d.cbuy, d.gid, t);
  else if (d.gbuy) spendGold(d.gbuy, d.gid, t);
  else if ('gfort' in d) fortuneGold(t);
  else if ('lab' in d) { if (!R.PROD && /^\/lab\/[a-z0-9-]+\/$/.test(d.lab)) location.href = d.lab; }
  else if ('strict' in d) { try { localStorage.setItem('oad_strict', R.RULES.openAll ? '1' : '0'); } catch { /* */ } location.reload(); }
  else if ('oslogin' in d) osLoginTry(d.oslogin);
  else if ('oslink' in d) osLinkStart();
  else if ('osretry' in d) location.reload();   /* SDK 를 못 불러옴 · 12초 넘음: 셸을 다시 띄워 원스토어와 처음부터 */
  else if ('fme' in d) SY.fmeSet(d.fme === '1').then(() => { toast(d.fme === '1' ? '점방 정보를 계정에 저장해요' : '계정에 저장된 점방 정보를 지웠어요'); refreshSettings(); });
  else if ('fmedel' in d) SY.fmeDel().then(ok => toast(ok ? '계정에 저장된 점방 정보를 지웠어요' : '잠시 뒤 다시 해 주세요'));
  else if ('osconnect' in d) { T.track('login_click', { via: 'os_' + d.osconnect }); closeSheet(); osLinkStart(d.osconnect); }
  else if ('osplain' in d) A.osPlain().then(() => { toast('원스토어 번호 계정으로 돌아왔어요'); refreshSettings(); });
  else if ('login' in d) { T.track('login_click'); if (PV.store() || OS.looks) A.login().then(() => { closeSheet(); toast('원스토어 계정으로 연결됐어요'); }, er => { toast(er.message); if (!sheet.hidden && $('#sheet .intro')) openSheet(osWaitHTML()); }); else if (I.env.inApp) needLogin(); else A.login(d.login === 'kakao' ? 'kakao' : 'google').catch(er => toast(er.message)); }
  else if ('logout' in d) { A.logout().then(() => { go('settings'); toast('로그아웃했어요'); }); }
  else if ('trackOff' in d) { T.setOptOut(!T.optedOut()); go('settings'); toast(T.optedOut() ? '이용 기록을 보내지 않아요' : '이용 기록 보내기를 다시 켰어요'); }
  else if ('sdClose' in d) { if (sdOpen) history.back(); else sdClose(); }
  else if (d.paid) { T.track('paid_click', { product: d.paid, from: FFROM || 'other' }); partnerForm(d.paid); }
  else if ('buy' in d) { T.track('buy_click', { product: d.buy, gold: FG() ? 1 : 0 }); if (FG()) fortuneGold(t); else buy(d.buy); }   /* 12-04 F3 · 12-09: 원스토어 · 결제 꺼진 웹은 원화 결제 대신 골드 (FG) */
  else if ('fortune' in d) fortuneDetail();
  else if ('fortuneEdit' in d) fortuneForm();
  else if ('fortuneDel' in d) { localStorage.removeItem('oad_fortune_me'); SY.fmeDel(); closeSheet(); go(tab); toast('사주 정보를 지웠어요'); }
  else if (d.play) { if (sdOpen) sdClose(); play(d.play); }
  else if (d.open) detail(d.open, t);
  else if (d.ad) watchAd(d.ad);
  else if ('close' in d) closeSheet();
  else if ('home' in d) { e.preventDefault(); goHome(); }   /* 원어데이 로고 = 어디서든 오늘 허브 맨 위 */
  else if ('exit' in d) { closeSheet(); if (!player.hidden) exitGame('button'); else history.back(); }
  else if ('intro' in d) intro();
  else if ('install' in d) { closeSheet(); doInstall(iwhere); }
  else if ('idiag' in d) I.ui().then(UI => UI.openDiag()).catch(() => toast('잠시 뒤 다시 해 주세요'));
  else if ('igift' in d) showInstalled();
  else if ('ext' in d) extOpen();
  else if ('copy' in d) I.copyLink().then(ok => ok ? toast('주소를 복사했어요. 브라우저에 붙여 넣어 주세요') : linkSheet(location.href.split('#')[0]));
  else if ('hideInstall' in d) { localStorage.setItem('oad_hide_install', todayKey()); go(tab); }
  else if (d.tabGo) { closeSheet(); go(d.tabGo, 'tab'); }
  else if (d.wk) { const g = G(d.wk), off = Number(d.off) || 0; toast(off === 1 ? `내일 0시 공개 · ${TEASE[d.wk] || g.genre}` : `${off}일 뒤 공개 · ${g.genre} · 두근두근`); }
  else if (d.day !== undefined && !R.PROD) { const s = R.state(); s.dayOffset = d.day === '0' ? 0 : s.dayOffset + Number(d.day); R.save(); go(tab); openSettings(); toast(`${fmtDate(R.now())}로 이동`); }
  else if ('reset' in d && !R.PROD) { if (t.dataset.confirm) { R.resetAll(); closeSheet(); SY.resetAll().then(r => { go('today'); toast(r && r.ok === false ? '이 기기는 지웠어요 · 계정 기록은 잠시 뒤에 다시 해 주세요' : '초기화했어요'); }); } else { t.dataset.confirm = 1; t.textContent = '한 번 더'; } }
});

// ── 키보드 (PC) ───────────────────────────────────
//   Esc: 열린 시트 → 운세 전체 화면(#sd) 순서로 닫음 · 게임 중에는 건드리지 않음(CloseWatcher · askGame 흐름 그대로)
//   Enter · Space: role="button" 인 div(게임 카드 · 타일 · 운세 카드)를 누름
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') {
    if (!player.hidden) return;
    if (!sheet.hidden) { e.preventDefault(); closeSheet(); return; }
    if ($('#sd')) { e.preventDefault(); if (sdOpen) history.back(); else sdClose(); }
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"]:not(button)')) { e.preventDefault(); e.target.click(); }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

// 새 버전 확인: 앱을 열거나 다시 볼 때마다 서버의 version.json 을 확인 → 바뀌었으면 (게임 중이 아닐 때) 새로고침
async function checkUpdate() {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    const { version } = await r.json();
    // 같은 버전으로는 한 번만 새로고침 (캐시 때문에 옛 파일이 오더라도 무한 새로고침 방지)
    if (version && version !== VERSION && player.hidden && sessionStorage.getItem('oad_reloaded') !== version) {
      sessionStorage.setItem('oad_reloaded', version);
      toast('새 버전으로 바꾸는 중…'); setTimeout(() => location.reload(), 600);
    }
  } catch { /* 오프라인 */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); else if (playing && C.on(playing.id)) C.push(playing.id, { keepalive: true }); });
setTimeout(checkUpdate, 1500);
document.addEventListener('oad:installable', () => { if (tab === 'today') go(tab); refreshSettings(); });
document.addEventListener('oad:installed', () => { T.track('installed', { via: Date.now() - promptedAt < 6e4 ? 'prompt' : 'menu' }); toast('홈 화면에 추가됐어요! 아이콘으로 열면 골드 50'); go(tab); });
/* ctr: 어느 그릇에서 열렸나 (2026-11-27 저장 칸 조사 — 그릇마다 저장소가 따로) os = 원스토어(다른 주소가 감싼 iframe) · pwa = 홈 화면 설치 아이콘(standalone) · frame = 같은 주소 iframe · web = 브라우저 */
const CTR = OS.looks ? 'os' : I.standalone() ? 'pwa' : window.parent !== window ? 'frame' : 'web';
T.start(VERSION, { br: I.env.br, osv: I.env.osv, ctr: CTR });
/* 원스토어 안 구글 로그인 시험에서 돌아왔나 (테스트 서버만) · 바깥 브라우저 로그인 기다리는 중이면 다시 물음 */
if (!R.PROD) A.googleBack().then(r => { if (r) { T.track('os_login_try', { how: r.how, what: 'back', ok: r.ok, reason: r.reason, ctr: CTR }); toast(r.ok ? '구글로 로그인됐어요 (시험)' : `로그인 결과: ${r.reason}`); } }).catch(() => {});
if (OS.looks) OS.ready.then(on => { if (on && A.linkPending()) osLinkWatch(); if (on) setTimeout(osAsk, 2500); });
A.providers().then(() => refreshSettings()).catch(() => {});
SY.start(() => { if (!player.hidden) return; if (tab === 'today' && sheet.hidden) go(tab); else if (tab === 'today') hubRedraw(); });
/* 원스토어 앱 첫 화면 안내 (한 번만 · 조르지 않음 · 실서버도 11-28): 게스트로 시작 / 구글로 계속하기 (카카오는 안 함 · 대표 11-28) */
function osAsk() {
  if (!OS.on || A.osMode() || A.linkPending() || !sheet.hidden || playing) return;
  try { if (localStorage.getItem('oad_os_ask')) return; localStorage.setItem('oad_os_ask', new Date().toISOString().slice(0, 10)); } catch { return; }
  const pv = A.prov || {};
  T.track('login_click', { via: 'os_ask_view' });
  openSheet(`<div class="intro"><h2>원어데이 시작하기</h2><p class="fsub">게스트로 바로 시작해도 골드 · 소장 · 산 풀이는 원스토어 계정에 저장돼요. 계정을 연결하면 다른 폰 · 브라우저에서도 이어져요.</p>
    <div class="stack"><button class="btn" data-close data-osguest>게스트로 시작</button><button class="btn ghost" data-osconnect="google">구글로 계속하기</button><p class="fsub" style="margin:0;font-size:12px">나중에 설정에서 언제든 연결할 수 있어요</p></div></div>`);
}
/* 원스토어 안이면 어디서 열렸는지 한 번 (저장 칸이 들어오는 길마다 나뉘는지 보려고 · host 만 · n = 이 칸에 든 저장 키 수) */
if (OS.where) { let n = 0; try { n = localStorage.length; } catch { /* */ } T.track('os_where', { ...OS.where, n, new: T.isNew ? 1 : 0 }); }
// 계정: 로그인돼 있으면 불러오기 · 구글에서 막 돌아왔으면 환영
/* 운세 탭은 다시 그리면 읽던 자리가 맨 위로 가므로 머리줄 골드만 새로 · 너랑 시안은 그대로 */
A.onChange(m => { if (m) R.syncItems(m.items); if (tab === 'fortune' || tab === 'neorang') view.querySelectorAll('.ftop .tchips, .top.tt .tchips').forEach(e => { e.innerHTML = goldChip() + gearBtn(); }); else go(tab); refreshSettings(); });
A.remote().then(c => { O.apply(c && c.op); refreshSettings(); }).catch(() => {});   /* 운영자(사업자) 정보: 서버 환경변수 값으로 설정 아래 푸터를 채움 */
A.init().then(m => { if (I.standalone() && localStorage.getItem(GIFT) === 'pending') setTimeout(showInstalled, new URLSearchParams(location.search).has('login') ? 1200 : 300); if (new URLSearchParams(location.search).has('login')) { history.replaceState(null, '', location.pathname); if (m) { T.track('login', { new: m.isNew ? 1 : 0 }); toast(m.isNew ? `${m.name || ''}님, 원어데이에 오신 걸 환영해요!` : `${m.name || ''}님, 다시 오셨네요`); go('settings'); } } });
// 토스 결제창에서 돌아온 경우
/* 신년 패키지 영수증 여러 장 → 상품별 '두 사람'(solo 는 나 · 달 상품은 그 달 · 궁합은 상대)으로 보관 */
const keepMany = rcs => { const m = FT, me = m && m.loadMe(); if (!me) return; for (const r of rcs) { const pt = m.pairOf(r.product, me); if (pt) P.keepReceipt(r, m.toInput(me), m.toInput(pt)); } };
P.setPackKeeper(keepMany);
/* 테스트 서버 시험용: /?ai=1 이면 이 기기를 AI 상담 실험군으로 (?ai=0 해제) — 실서버는 상담 자체가 꺼져 있음 */
{ const a = new URLSearchParams(location.search).get('ai'); if (a === '1' || a === '0') { try { a === '1' ? localStorage.setItem('oad_ai', '1') : localStorage.removeItem('oad_ai'); } catch { /* */ } history.replaceState(null, '', location.pathname); toast(a === '1' ? 'AI 상담 시험 모드를 켰어요' : 'AI 상담 시험 모드를 껐어요'); } }
/* 공유 링크로 들어온 사람 (LAND): /?type=<유형>&from=share → 친구 유형 화면 · /?from=compat → 나도 무료로 — 기록(share_landing)하고 주소는 깨끗이 */
if (LAND) { history.replaceState(null, '', location.pathname); T.track('share_landing', { from: LAND.from, type: LAND.type || '', g: LAND.g });
  if (LAND.type) ex().then(E => setTimeout(() => E.types.landing(XC(), LAND.type), 300)).catch(er => console.error(er));
  else if (LAND.from === 'compat') setTimeout(compatLanding, 300);
  else if (LAND.from === 'oneword') ex().then(E => setTimeout(() => { go('today', 'share'); E.ow.landing(XC(), LAND.sp); }, 300)).catch(er => console.error(er)); }   /* 한 단어 링크는 홈 위에 (2026-11-30 대표: 점방 · 내 운세 위에 띄우지 말 것) */
/* 한 단어: 운세 탭 진입 카드 · 공유 랜딩 시트의 '받기' */
document.addEventListener('click', e => { const t = e.target.closest('[data-ostest],[data-osbuy]'); if (!t) return; if (t.dataset.osbuy) return osTestBuy(t.dataset.osbuy); osTest(); });
document.addEventListener('click', e => { if (!e.target.closest('[data-ow-sendmine]')) return; closeSheet(); owShare('land'); });   /* 내 카드 링크를 내가 열었을 때 '친구에게 보내기' */
document.addEventListener('click', e => { const o = e.target.closest('[data-ow-open]'); if (!o) return; if (!sheet.hidden) closeSheet(); let pair = null; try { pair = o.dataset.owPair ? JSON.parse(o.dataset.owPair) : null; } catch { /* */ } owOpen(o.closest('.owentry') ? 'tab' : pair ? 'pair' : 'land', pair); });
/* 한 단어 카드 '내 유형'(설정 · 선택 · 이 기기에만 — 카드 작은 칩 · 친구 비교 한 줄에만 쓰고 AI 엔 안 보냄, 2026-11-03 대표) */
document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('[data-owtype]'); if (!s) return; try { if (s.value) localStorage.setItem('oad_ow_type', s.value); else localStorage.removeItem('oad_ow_type'); } catch { /* */ } T.track('oneword_type', { set: s.value ? 1 : 0 }); toast(s.value ? '한 단어 카드에 작게 붙여 둘게요' : '유형 칩을 뺐어요'); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('.owentry[data-ow-open]')) owOpen('tab'); });
/* 토스 심사용 로그인 (2026-12-01 · 숨은 입구 /review → /?review=1 · vercel.json): 아이디(이메일) · 비밀번호 — 새 가입 없음 · 원스토어 앱 안에서는 안 열림 */
function reviewLogin() {
  openSheet(`<form class="intro paysheet rvform" id="rvForm"><h2>심사용 로그인</h2><p class="fsub">안내받은 아이디와 비밀번호로 로그인해요</p>
    <label>아이디<input name="rid" type="email" autocomplete="username" inputmode="email" required></label>
    <label>비밀번호<input name="rpw" type="password" autocomplete="current-password" required></label>
    <div class="stack"><button class="btn" type="submit">로그인</button><button class="btn ghost" type="button" data-close>닫기</button></div></form>`);
  $('#rvForm').onsubmit = async e => { e.preventDefault(); const f = e.target, b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = '로그인 중…';
    try { await A.passwordLogin(f.rid.value, f.rpw.value); closeSheet(); toast('로그인됐어요 · 상점 · 점방에서 결제를 확인해 주세요'); }
    catch (er) { toast(er.message); b.disabled = false; b.textContent = '로그인'; } };
}
if (new URLSearchParams(location.search).has('review') && !OS.looks) { history.replaceState(null, '', location.pathname); reviewLogin(); }
ft().then(() => P.resume()).then(r => { if (!r) return; if (r.ok && r.gold) { A.refresh().then(() => goldDone('골드')); return; } if (r.ok) payDone(r.product, r); else toast(r.msg); });
/* 공통 랭킹: 시트 · 기록 · 계정 함수를 넘겨 줌 → 앱을 열고 로그인이 확인되면 보관한 제출을 보내고 지난주 선물을 알림 */
RS.init({ openSheet, closeSheet, toast, A, T, G, R, needLogin, openOut: LK.openOut, img: (src, w, extra) => img(src, w, extra), tab: () => tab, sheetHidden: () => sheet.hidden, playerHidden: () => player.hidden,
  myLuck: () => { FFROM = 'rank'; go('fortune', 'tab'); }, openWork,
  /* 전광판 장 누르기: 점방 → 점방 탭 + 대박 시트 · 게임 → 그 게임 상세 · 전체 수 → 게임 진열장 · 공지 · 이벤트의 탭 이동 */
  goLuck: () => { FFROM = 'ticker'; go('fortune', 'tab'); setTimeout(() => { if (tab === 'fortune') RS.luckSheet(); }, 450); },
  openGame: id => detail(id), toGames: () => toGames(true), rankRedraw, goTab: t => go(t, 'tab'),
  work: id => (R.NR_OFF || !NRW ? null : NRW.find(w => w.id === id) || null) });
if (!R.NR_OFF) nrWorks().then(() => rankRedraw());   /* 전광판 너랑 장(작품 이름)이 쓰도록 작품 목록을 미리 받음 */
A.onChange(m => { if (R.TODO_ON && tab === 'today') TD.load(hubX(), hubRedraw); /* 계정이 바뀐 때만 다시 받음(todo.js load · 같은 계정은 1분 묶음) — 강제로 받으면 응답의 골드가 다시 onChange 를 불러 돌고 돎 */ if (m) { RS.resend(); setTimeout(() => { if (tab === 'today' && sheet.hidden && player.hidden) RS.gifts(); }, 1500); } });
/* 처음 열 때: 주소(#fortune · #box · #game … · 옛 #library · #collection · #settings)대로 · 없으면 오늘 허브 */
{ const r = parseRoute(location.hash) || { tab: 'today' }; go(r.tab, 'open', r.seg); if (r.games) setTimeout(() => toGames(false), 60); if (r.settings) setTimeout(openSettings, 300); setTimeout(() => moveNote(r.moved), 1200); }
if (!R.state().intro && !LAND) { if (R.TODO_ON) { TD.guideStart(); R.state().intro = true; R.save(); T.track('guide_start', { how: 'first' }); } else setTimeout(intro, 400); }   /* 12-04 B: 테스트 서버는 소개 창 대신 홈 맨 위 따라 하기 가이드 */   /* 공유 링크로 온 첫 방문은 친구 화면 먼저 · 소개는 다음에 */
/* 알림 창: 앞 창(소개 · 가이드 · 랭킹 선물)이 닫히고 홈이 비어 있을 때 한 번 (notice.js) */
NT.init({ R, A, T, G, img: (src, w, extra) => img(src, w, extra), openSheet, closeSheet, onClose: f => { onSheetClose = f; }, detail, goTab: t => go(t, 'tab'), ch: () => (OS.looks || PV.store() ? 'onestore' : 'web'),
  free: () => tab === 'today' && sheet.hidden && player.hidden && !sdOpen && !$('#ow') && !document.hidden && !LAND });
NT.boot();
document.addEventListener('click', e => { if (e.target.closest('[data-nt-inbox]')) NT.openInbox(); });
window.__oad = { R, go, play, SY, PV, exitGame, detail, shareTo, shareLink };   /* 시험 손잡이 (PV: adsound_check 가 원스토어 광고를 띄움 · exitGame: oneword_place_check 가 게임 뒤 띠를 봄 · detail: prod_view_check 가 상세 문구를 봄) */
/* 원스토어 앱 안 (onestore.js): 백키는 200ms 안에 동기로 답함 — 열린 창 닫기 → 게임에게 바로 묻기(첫 화면이면 게임 닫기) → 오늘 탭으로 → 그다음은 원스토어의 '종료할까요'
   종료(exit): 게임 화면 저장은 onestore.js 가 먼저(동기) · 소장 게임은 계정 저장도 보냄(keepalive) · 첫 화면을 그린 뒤 로딩 화면을 걷음(startGameAsync) */
if (OS.looks) OS.ready.then(on => { if (!on) { refreshSettings(); return; }
  window.OAD_OS_MUTE = OS.RINGER_MUTE && OS.silent;
  document.documentElement.classList.add('os'); const st = document.documentElement.style; st.setProperty('--safe-t', OS.safe.top + 'px'); st.setProperty('--safe-b', OS.safe.bottom + 'px'); T.track('os_safe', { raw: OS.safeRaw, t: OS.safe.top, b: OS.safe.bottom, dpr: window.devicePixelRatio || 1, h: innerHeight });   /* safeArea 단위 확인용 (11-27 상단 밀림) */   /* 원스토어 앱이 알려 준 시스템바 높이 (iframe 안이라 env(safe-area) 가 0) */
  /* ad_shown: 원스토어 광고가 실제로 끝까지 보였을 때만 (리워드 = 서버가 포스트백 확인 · 전면 = 표시 완료) — 운영실 '매출 나눠 보기' 광고 칸 */
  PV.use({ name: 'onestore', reward: g => OS.rewarded(g).finally(kickAudio).then(x => { if (x.ok) T.track('ad_shown', { what: 'reward', game: g || 'app', via: 'onestore', ms: window.OAD_AD_MS || 0 }); if (window.OAD_AD_MS) T.track('ad_len', { what: 'reward', game: g || 'app', ms: window.OAD_AD_MS, status: x.ok ? 'rewarded' : (x.reason || 'fail') }); window.OAD_AD_MS = 0; return x; }), inter: g => OS.interstitial(g).finally(kickAudio).then(x => { if (x.shown) T.track('ad_shown', { what: 'inter', game: g || 'app', via: 'onestore', ms: x.ms }); T.track('ad_len', { what: 'inter', game: g || 'app', ms: x.ms, status: x.status, reason: x.reason || '' }); return x.shown; }), canReward: OS.canReward, canInter: OS.canInter, canBuy: OS.canBuy, buy: OS.buy });
  OS.progress(60); go(tab, 'open');   /* 공급자가 바뀌었으니 단추(광고 · 결제)를 다시 그림 */
  /* 원스토어가 알려 주는 상품 가격과 서버 상품표(손님 결제가)가 다르면 기록만 (화면은 늘 서버 값) — 운영실 오류 기록 'os_price' */
  OS.priceCheck().then(d => { if (d.length) { console.warn('원스토어 가격이 상품표와 달라요', d); T.trackError('os_price', d.map(x => `${x.id} ${x.store}/${x.ours}`).join(' ')); } }).catch(() => {});
  OS.handle({
    back() {
      if (!sheet.hidden) { closeSheet(); return true; }
      if (!player.hidden) { if (notReady()) { toast('게임을 불러오고 있어요'); return true; } const r = OS.backInto(frame); if (r !== true) leaveGame(r === false ? 'os' : 'os_t'); return true; }   /* 준비 신호 전: 게임에 처리기가 없어 물으면 바로 닫힘 → 무시 (2026-11-30) */
      if (sdOpen) { sdClose(); return true; }
      if (tab === 'neorang') { try { const fr = $('#nrframe'), h = fr.contentWindow.location.hash.replace(/^#/, ''), bs = fr.contentDocument.querySelectorAll('[data-back]');
        if (bs.length && (nrDepth() > 0 || !/^(home|ob(\/1)?)?$/.test(h))) { bs[bs.length - 1].click(); return true; } } catch { /* */ } }   /* 너랑 안: 너랑의 ← (창 · 바로 전 화면) — 너랑 첫 화면(홈 · 첫 안내 1)이면 오늘 탭으로 */
      if (tab !== 'today') { go('today', 'tab'); return true; }
      return false;
    },
    exit() { try { if (playing && C.on(playing.id)) C.push(playing.id, { keepalive: true }); } catch { /* */ } },
  });
  requestAnimationFrame(() => OS.start());
  OS.recover().then(x => { if (x && x.recovered) { A.refresh().catch(() => {}); toast('지난 결제의 골드를 넣어 드렸어요'); } });
});
