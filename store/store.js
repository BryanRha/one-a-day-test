// 원어데이 공유 주소 /store (2026-11-29 대표: "원스토어 상품 페이지 공유 → 받은 사람이 원스토어 메인으로 감 · 앱이 없으면 설치 안내만" → 우리 상품으로 오게)
//   원스토어 웹게임 상품(One A Day · PID OH01013449)은 원스토어 웹 상세가 없음(onesto.re → m.onestore 오류 · 11-29 확인) → 공유는 이 주소로
//   안드로이드 브라우저: 원스토어 앱 상세(onestore://common/oneplay/webgame/detail/<PID>)를 한 번 열어 봄 — 앱이 없으면 browser_fallback_url 로 ?fb=1 이 되어 돌아옴
//     앱이 열리면 화면이 가려짐(visibilitychange) · 일정 시간 안에 안 가려지면 이 소개 화면 그대로
//   같은 날 대표 "웹에서는 지금 결제가 안 됨 → 원스토어 실서버 버전으로 유도": 주 단추는 원스토어 하나 · 앱이 없으면 원스토어 설치 → 'One A Day' 검색 · 웹 플레이는 맨 아래 작은 글 링크
//   카카오톡(안드로이드): 바깥 브라우저로 넘겨 같은 흐름 · 그 밖의 앱 안 브라우저: 자동으로 열지 않음(알 수 없는 주소를 열면 오류 화면이 뜰 수 있음) · 아이폰 · PC: 이 주소를 안드로이드 폰으로 보내라는 안내 + 주소 복사
//   기록: events 'store_link' {what, os, br, src, med, cmp, ad, how, ok, ms} — 기기 번호(앱과 같은 oad_did · 없으면 이 창에서만 쓰는 임시 번호) 말고 개인정보 없음
//   utm_* 는 「웹에서 바로 하기」 주소에 그대로 이어 붙임 → 앱의 open 기록이 운영실 광고 링크 추적과 같은 방식으로 셈 (utm_source 가 없으면 store)
import { GAMES, PROD_LIVE } from '../catalog.js';

export const PID = '0001013449';   /* 원스토어 앱 안 웹게임 번호(콘솔 OH01013449 → 00…) · 11-29 대표 폰 공유 링크로 확인 */
/* 원스토어 앱 패키지 (원스토어 연동규격 레퍼런스 · 국내): 통합 원스토어(옛 T store) · olleh마켓 · U+스토어 — 자동 시도는 패키지를 정하지 않음(어느 것이든 onestore:// 를 받는 앱) */
export const PKG = { skt: 'com.skt.skaf.A000Z00040', kt: 'com.kt.olleh.storefront', lg: 'com.lguplus.appstore' };
const WAIT = 2500;   /* 앱이 열리는지 기다리는 시간(ms) — 넘도록 화면이 그대로면 '안 열림' */

const $ = id => document.getElementById(id);
const UA = navigator.userAgent || '';
const q = new URLSearchParams(location.search);
export const env = {
  android: /Android/i.test(UA),
  ios: /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1),
  kakao: /KAKAOTALK/i.test(UA),
  inapp: /KAKAOTALK|; wv\)|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|BAND\//i.test(UA),
};
env.mob = env.android || env.ios || /Mobi/i.test(UA);
const OS = env.android ? 'android' : env.ios ? 'ios' : /Windows/.test(UA) ? 'win' : /Mac/.test(UA) ? 'mac' : 'etc';
const BR = env.kakao ? 'kakao' : env.inapp ? 'inapp' : /SamsungBrowser/i.test(UA) ? 'samsung' : /Whale/i.test(UA) ? 'whale' : /Edg\//.test(UA) ? 'edge' : /Firefox|FxiOS/.test(UA) ? 'firefox' : /Chrome|CriOS/.test(UA) ? 'chrome' : /Safari/.test(UA) ? 'safari' : 'etc';
const DEBUG = q.get('debug') === '1', FB = q.get('fb') === '1';
/* 11-30 기록: 크롬만 짧은 주소를 원스토어 앱에 넘김(앱 링크) · 삼성 인터넷 10명 중 앱 열림 0 → 크롬이 아닌 안드로이드 브라우저는 같은 짧은 주소를 intent(패키지 없이 · 앱 링크로)로 넘김 */
const NAV = /NAVER\(inapp/i.test(UA) ? 'naver' : '';
const VIA = env.android && BR === 'chrome' && !env.inapp ? 'short' : 'intent';

/* ── 주소 ── */
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
export function webUrl() {
  const o = new URLSearchParams();
  for (const k of UTM) { const v = (q.get(k) || '').trim().slice(0, 80); if (v) o.set(k, v); }
  if (!o.has('utm_source')) o.set('utm_source', 'store');
  return location.origin + '/?' + o.toString();
}
/* 앱이 없을 때 크롬 · 삼성 인터넷이 돌아올 주소: 지금 주소 + fb=1 (debug 는 뺌 — 시험 단추는 따로 돌아옴) */
function backUrl(extra) {
  const u = new URL(location.href); u.hash = ''; u.searchParams.delete('debug'); u.searchParams.set('fb', '1');
  if (extra) for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  return u.toString();
}
export const LINKS = {
  scheme: `onestore://common/oneplay/webgame/detail/${PID}?refType=2&callerType=8`,   /* 원스토어 중계 페이지(urlMapping)가 앱에 넘기는 값 그대로 — 값이 없으면 앱이 메인으로 감(11-29 대표 폰) */
  intent: (pkg, back) => `intent://common/oneplay/webgame/detail/${PID}?refType=2&callerType=8#Intent;scheme=onestore;${pkg ? `package=${pkg};` : ''}${back ? `S.browser_fallback_url=${encodeURIComponent(back)};` : ''}end`,
  short: `https://onesto.re/oneplay/${PID}`,
  /* 11-30 시험: 삼성 인터넷 · 네이버는 짧은 주소를 앱 링크로 넘기지 않음(기록 삼성 10명 중 앱 열림 0) → 같은 https 짧은 주소를 원스토어 앱에 '지정'해서 넘김 · 크롬으로 열기 */
  appLink: back => `intent://onesto.re/oneplay/${PID}#Intent;scheme=https;package=${PKG.skt};${back ? `S.browser_fallback_url=${encodeURIComponent(back)};` : ''}end`,
  appLinkAny: `intent://onesto.re/oneplay/${PID}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`,
  chrome: path => `intent://${location.host}${path}#Intent;scheme=https;package=com.android.chrome;end`,
  search: `https://onesto.re/oneplay/${PID}`,   /* 11-29 대표 폰: 검색 주소는 %20 을 그대로 검색해 결과 없음 → 설치한 뒤에는 짧은 주소가 상품 상세로 바로 감 */
};

/* ── 기록 (track.js 와 같은 받는 곳 · 같은 기기 번호 — 다만 앱 열기(open)로 세지 않게 따로 보냄) ── */
const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } } };
const ON = ls.get('oad_track_off') !== '1' && (/(^|\.)oneaday\.kr$/.test(location.hostname) || location.hostname.endsWith('.vercel.app') || ls.get('oad_track') === '1');
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2));
/* 처음 온 사람은 oad_did 를 만들지 않음(만들면 앱이 '새 기기'로 못 셈) → 이 창에서만 쓰는 번호 · 앱과는 utm 으로 이어짐 */
const DID = (() => { const d = ls.get('oad_did'); if (d) return d; try { let t = sessionStorage.getItem('oad_sl_did'); if (!t) { t = rid(); sessionStorage.setItem('oad_sl_did', t); } return t; } catch { return rid(); } })();
const SID = rid().slice(0, 12);
const BASE = { os: OS, br: BR, src: q.get('utm_source') || '', med: q.get('utm_medium') || '', cmp: q.get('utm_campaign') || '', ad: q.get('utm_content') || '' };
export const sent = [];
export function ev(what, p) {
  const e = { n: 'store_link', t: Date.now(), p: { ...BASE, what, ...(p || {}) } };
  sent.push(e.p);
  if (!ON) return;
  const body = JSON.stringify({ d: DID, s: SID, v: 'store', o: '', e: [e] });
  try { if (!(navigator.sendBeacon && navigator.sendBeacon('/api/ev', new Blob([body], { type: 'text/plain' })))) fetch('/api/ev', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {}); } catch { /* 기록 실패는 무시 */ }
}

/* ── 앱이 열렸나 지켜보기: 누른 뒤 WAIT 안에 화면이 가려졌다가(앱으로 넘어감) 다시 보이면 열림 ──
   가려진 뒤 pagehide 가 오면 앱이 아니라 페이지 이동(앱이 없어 fallback 으로 감 · onesto.re 같은 웹 주소) → 여기서는 아무것도 남기지 않음(돌아온 페이지가 fb 를 남김)
   앱으로 넘어가 돌아오지 않은 사람은 셀 수 없음 → 운영실에서는 auto − fb 로 앱이 열린 수를 어림 */
function watch(done) {
  const t0 = Date.now(); let fin = false, hid = 0;
  const off = () => { document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', gone); clearTimeout(tm); };
  const end = ok => { if (fin) return; fin = true; off(); done(ok, (hid || Date.now()) - t0); };
  const vis = () => { if (document.visibilityState === 'hidden') { if (!hid) { hid = Date.now(); clearTimeout(tm); } } else if (hid) end(true); };
  const gone = () => { fin = true; off(); };
  document.addEventListener('visibilitychange', vis); addEventListener('pagehide', gone);
  const tm = setTimeout(() => { if (!hid) end(false); }, WAIT);
}
/* 이동 한 곳 (시험 도구 store_link_check.mjs 가 window.__slGo 로 가로채 intent 주소를 확인) */
const go = url => (typeof window.__slGo === 'function' ? window.__slGo : u => { location.href = u; })(url);
const say = m => { const s = $('st'); s.textContent = m; s.hidden = !m; };

/* ── 화면 ── */
const FEATURE = ['witch', 'seek', 'rhythm', 'war', 'farm', 'beauty', 'blocks', 'ocean', 'dice'];
function wall() {
  const ids = FEATURE.filter(id => PROD_LIVE.includes(id) && GAMES[id]).slice(0, 6);
  $('wall').innerHTML = ids.map((id, i) => { const g = GAMES[id]; const src = '/' + g.cover.replace(/\.png$/, '_600.webp');
    return `<figure><img src="${src}" alt="${g.title}" width="600" height="315" ${i > 1 ? 'loading="lazy" ' : ''}decoding="async"><figcaption>${g.title}<i>${g.genre}</i></figcaption></figure>`; }).join('');
  $('nGames').textContent = `게임 ${PROD_LIVE.length}종`;
}

/* 원스토어 앱이 없거나 안 열림 → 설치가 주 단추 · 설치 뒤 검색 단추 (열기 단추는 숨김 — 설치 뒤에는 검색이 상세까지 데려감) */
function noApp(msg) {
  $('andAct').hidden = true; $('noApp').hidden = false;
  if (msg) say(msg);
}
const OPENING = '원스토어 앱을 여는 중이에요…', NOAPP = '이 폰에는 원스토어 앱이 없어요. 설치한 뒤 One A Day 를 찾아 주세요.', STAY = '원스토어 앱이 열리지 않았어요. 앱이 없다면 먼저 설치해 주세요.';

/* 안드로이드: 주 단추 「원스토어에서 열기」 = 원스토어 앱 상세 (앱 없으면 ?fb=1&no=1 로 돌아옴) */
function android() {
  $('andAct').hidden = false;
  const a = $('get'); a.href = VIA === 'short' ? LINKS.short : LINKS.appLinkAny;   /* 11-30 테스트 기록: 삼성 인터넷은 짧은 주소 ✗ · 패키지 지정(⑦ · ②) ✗ · 패키지 없이 앱 링크로(⑧) ✓ → 크롬이 아닌 곳은 ⑧ */   /* 11-29 대표 폰 시험: 크롬에서 상품 상세까지 가는 건 짧은 주소뿐(앱 직접 부르기는 '정보 조회 실패 응답코드 1') — 예전 메모: 상품 상세까지 가는 건 짧은 주소뿐(원스토어 중계 페이지가 앱에 필요한 값을 붙여 줌) · 앱 없으면 원스토어 설치 안내 */
  a.addEventListener('click', () => {
    ev('get', { via: VIA, nav: NAV }); say(OPENING);
    watch((ok, ms) => { ev(ok ? 'opened' : 'stay', { how: 'get', via: VIA, nav: NAV, ms }); if (ok) say(''); else noApp(STAY); });
  });
  $('stuck').addEventListener('click', () => { ev('stuck', { via: VIA, nav: NAV }); $('help').hidden = false; $('stuck').hidden = true; });
  $('install2').addEventListener('click', () => ev('install', { from: 'help' }));
  $('install').addEventListener('click', () => ev('install'));
  const sr = $('search'); sr.href = LINKS.search;
  sr.addEventListener('click', () => { ev('search'); watch((ok, ms) => ev(ok ? 'opened' : 'stay', { how: 'search', ms })); });
  /* 카카오톡: 바깥 브라우저(크롬 등)로 넘겨 같은 흐름 — 들어오자마자 한 번 · 못 넘어가면 단추 */
  if (env.kakao) {
    $('kakaoAct').hidden = false;
    const out = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
    const ob = $('outBtn'); ob.href = out; ob.addEventListener('click', () => ev('out', { how: 'btn' }));
    let first = true; try { first = !sessionStorage.getItem('oad_sl_out'); sessionStorage.setItem('oad_sl_out', '1'); } catch { /* */ }
    if (first && !DEBUG) { ev('out', { how: 'auto' }); setTimeout(() => go(out), 300); }
  }
}

/* 아이폰 · PC: 원스토어는 안드로이드 전용 → 이 주소를 안드로이드 폰으로 */
function far() {
  $('farAct').hidden = false;
  const u = new URL(location.href); u.hash = ''; ['fb', 'no', 'debug'].forEach(k => u.searchParams.delete(k));
  const share = u.origin + '/store' + (u.search || '');
  $('copy').addEventListener('click', async () => {
    ev('copy');
    let done = false;
    try { await navigator.clipboard.writeText(share); done = true; } catch { /* 아래 */ }
    if (!done) { try { const t = document.createElement('textarea'); t.value = share; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); done = document.execCommand('copy'); t.remove(); } catch { /* */ } }
    say(done ? '주소를 복사했어요. 안드로이드 폰의 카카오톡이나 문자로 보내 열어 주세요.' : '복사가 막혀 있어요. 주소: ' + share);
  });
}

/* 안드로이드 바깥 브라우저: 들어오자마자 한 번 열어 봄 (같은 창에서 두 번 하지 않음 · 앱이 없어 돌아온 fb=1 이면 안 함) */
function autoTry() {
  if (!env.android || env.inapp || DEBUG || FB) return false;
  try { if (sessionStorage.getItem('oad_sl_try')) return false; sessionStorage.setItem('oad_sl_try', '1'); } catch { /* 저장 불가면 한 번만 시도되는 것과 같음 */ }
  ev('auto'); say(OPENING);
  watch((ok, ms) => { ev(ok ? 'opened' : 'stay', { how: 'auto', ms }); if (ok) say(''); else noApp(STAY); });
  go(LINKS.short);   /* 크롬 · 삼성 인터넷은 짧은 주소가 앱 상세로 감 · 카카오톡 등 앱 안 브라우저는 위에서 바깥 브라우저로 먼저 넘김 — 예전 메모: 짧은 주소는 원스토어 서버가 인앱 브라우저 · 일부 브라우저에서 설치 안내만 보여 줌(11-29 대표 폰) → 앱을 직접 부름 */
  return true;
}

/* ── 시험 (?debug=1 · 대표 폰): 단추마다 눌러 보고 결과를 화면에 남김 ── */
function debug() {
  const el = $('dbg'); el.hidden = false;
  const back = backUrl({ debug: '1' });
  const items = [
    ['b1', '① onestore:// 바로', LINKS.scheme],
    ['b2', '② intent:// (원스토어 패키지 지정)', LINKS.intent(PKG.skt, back)],
    ['b3', '③ onesto.re 짧은 주소', LINKS.short],
    ['b4', '④ intent:// (패키지 없이 · 값 붙임)', LINKS.intent('', back)],
    ['b6', '⑥ onestore:// (값 없이)', `onestore://common/oneplay/webgame/detail/${PID}`],
    ['b5', '⑤ 원스토어 검색 \'One A Day\'', LINKS.search],
    ['b7', '⑦ 짧은 주소를 원스토어 앱으로 지정(intent https · 패키지)', LINKS.appLink(back)],
    ['b8', '⑧ 짧은 주소를 앱 링크로(intent https · 패키지 없이)', LINKS.appLinkAny],
    ['b9', '⑨ 이 페이지를 크롬으로 열기', LINKS.chrome('/store/?debug=1')],
  ];
  el.innerHTML = `<h2>원스토어 열기 시험</h2>
    <p>기기 ${OS} · 브라우저 ${BR}${env.inapp ? ' (앱 안 브라우저)' : ''}${FB ? ' · <b>앱이 없어 돌아왔어요(fb=1)</b>' : ''}<br>
    단추를 하나씩 누르고, 원스토어가 열리면 <b>One A Day 상세가 보였는지</b> 확인한 뒤 뒤로 와 주세요. 결과가 아래에 쌓여요.</p>
    ${items.map(([k, t, h]) => `<a href="${h.replace(/"/g, '&quot;')}" data-k="${k}">${t}<small>${h.replace(/</g, '&lt;')}</small></a>`).join('')}
    <ol id="dlog"></ol>`;
  const log = m => { const li = document.createElement('li'); li.textContent = m; $('dlog').appendChild(li); };
  /* 웹 주소로 이동했다가 뒤로 와서 되살아난 경우(bfcache): 앱이 아니라 웹 페이지로 갔던 것 */
  addEventListener('pageshow', e => { const li = $('dlog').lastChild; if (e.persisted && li && li.textContent.endsWith('누름…')) { li.textContent = li.textContent.replace('누름…', '웹 페이지로 이동했다 돌아옴(앱이 아니었음)'); ev('dbg', { how: li.dataset.k, ok: 0, via: 'web' }); } });
  el.querySelectorAll('a[data-k]').forEach(a => a.addEventListener('click', () => {
    const k = a.dataset.k, name = a.firstChild.textContent;
    log(`${name} — 누름…`); $('dlog').lastChild.dataset.k = k;
    watch((ok, ms) => {
      ev('dbg', { how: k, ok: ok ? 1 : 0, ms });
      const li = $('dlog').lastChild;
      li.textContent = ok ? `${name} — 앱으로 넘어갔다 돌아옴(${(ms / 1000).toFixed(1)}초 만에 넘어감). 원스토어의 One A Day 상세였나요?` : `${name} — ${WAIT / 1000}초 동안 그대로(열리지 않음)`;
    });
  }));
}

function main() {
  wall();
  /* 웹 플레이는 맨 아래 작은 글 링크만 (웹에서는 결제가 아직 안 됨 — 대표 11-29) */
  /* 웹 플레이 링크 뺌 (11-30 대표: 웹은 결제가 안 되고 테스트 서버에선 테스트 서버로 감 → 원스토어로만 유도) */

  if (env.android) android(); else far();
  if (FB && env.android) { noApp(NOAPP); ev('fb', { how: q.get('no') === '1' ? 'get' : DEBUG ? 'dbg' : 'auto' }); }
  ev('view', { mob: env.mob ? 1 : 0, w: innerWidth });
  if (DEBUG) debug();   /* 11-29 대표 폰: 자동으로 넘기면(손으로 누르지 않으면) 원스토어가 설치 안내만 보여 줌 · 단추를 눌러야 상품 상세로 감 → 자동 시도 끔(autoTry 는 남겨 둠) */
}
main();
