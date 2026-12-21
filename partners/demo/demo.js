// 화이트라벨 데모 동작 (2026-12-02 · 기획 team/strategy/whitelabel-page-brief.md 6장)
//   가상 파트너 앱의 '게임' 탭: 포인트(가짜 잔액) → 골드로 바꾸기(모의 결제 창) → 잠긴 게임을 골드로 오늘 열기 → 실제 원어데이 게임 한 판
//   서버 · 진짜 포인트 · 결제 · 로그인 없음 · 상태는 이 탭의 sessionStorage 에만(닫으면 처음부터) · 게임의 BM 요청(oad:req)에는 '원어데이 밖'으로 답해 게임 안 결제 버튼을 숨김
//   2026-12-22 한패스 제안용: 파트너 설정에 langs 가 있으면 언어 고르기(글 표 i18n.js) · remit 이 있으면 '송금 선물' 카드 · rank 가 있으면 나라별 순위 예시
import { GAMES } from '../../catalog.js';
import { pick } from './partners.js';
import { T, LANGS, LOCALE, GENRE, GENRE_OF } from './i18n.js';

const Q = new URLSearchParams(location.search);
const AUTO = Q.get('auto') === '1';
const P = pick(Q.get('pt') || '');
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const LIST = P.games.filter(id => GAMES[id]);
const DAY = Math.floor((Date.now() + 9 * 36e5) / 864e5);   /* 한국 날짜 기준 하루 번호 */
const TODAY = LIST[DAY % LIST.length];
const icon = id => `../../${GAMES[id].icon.replace(/\.png$/, '.webp')}`;
const cover = id => `../../${GAMES[id].cover.replace(/\.png$/, '_600.webp')}`;

/* ── 언어 (langs 가 있는 파트너만 · 없으면 늘 한국어) : ?lang= → 이 탭에서 고른 것 → 기기 언어 → 한국어 */
const LANG_KEY = 'oad_wl_demo_lang';
const LANG_LIST = (P.langs || []).filter(k => T[k]);
function firstLang() {
  if (!LANG_LIST.length) return 'ko';
  const want = [Q.get('lang') || ''];
  if (!AUTO) try { want.push(sessionStorage.getItem(LANG_KEY) || ''); } catch { /* 저장 불가 */ }
  want.push(...(navigator.languages || [navigator.language || '']));
  for (const w of want) { const k = String(w).toLowerCase().split(/[-_]/)[0]; if (LANG_LIST.includes(k)) return k; }
  return 'ko';
}
let LANG = firstLang();
/* { ko, en, … } 값이면 고른 언어 글 · 아니면 그대로 */
const L = v => (v && typeof v === 'object' && !Array.isArray(v) ? (v[LANG] ?? v.ko) : v);
const t = (k, v = {}) => String(P.str?.[LANG]?.[k] ?? T[LANG]?.[k] ?? T.ko[k] ?? k).replace(/\{(\w+)\}/g, (m, x) => (x in v ? v[x] : m));
const n = v => Number(v).toLocaleString(LOCALE[LANG] || 'ko-KR');
const money = v => (P.money ? (LANG === 'ko' ? n(v) + P.unit : '₩' + n(v)) : n(v) + P.unit);
const genre = id => (LANG === 'ko' ? GAMES[id].genre : GENRE[LANG]?.[GENRE_OF[id]] || GAMES[id].genre);
const gtime = id => (LANG === 'ko' ? GAMES[id].time : String(GAMES[id].time).replace(/\s*분$/, ' ' + t('min')));

/* ── 상태 (모의) */
const KEY = 'oad_wl_demo_' + (Q.get('pt') || 'moremarket');
const fresh = () => ({ points: P.points, gold: 0, att: 0, streak: 3, open: {}, remit: 0 });
let S = fresh();
if (!AUTO) try { const s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (s && typeof s.points === 'number') S = { ...fresh(), ...s }; } catch { /* 저장 불가 */ }
const save = () => { if (!AUTO) try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 저장 불가 */ } };
const isOpen = id => id === TODAY || !!S.open[id];
let RK = 'all';   /* 랭킹 탭: all 전체 · mine 내 나라 */

/* ── 파트너 꾸미기 (언어를 바꾸면 다시 부름) */
const root = document.documentElement.style;
root.setProperty('--pc', P.color); root.setProperty('--pc-ink', P.ink); root.setProperty('--pc-soft', P.soft);
$('#logo').innerHTML = P.logo;
if (P.money) $('#pts').classList.add('money');
const NAVI = ['<path d="M4 11l8-7 8 7v9H4z"/>', '<path d="M4 8h16v4H4zM6 12v8h12v-8M12 8v12M12 8c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"/>', '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/>', '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-3.5 3.8-5 7-5s6 1.5 7 5"/>'];
function chrome() {
  document.documentElement.lang = LANG;
  document.title = t('title', { name: L(P.name) });
  $('#pname').textContent = L(P.name);
  if (P.ribbon) $('#rbt').textContent = L(P.ribbon);
  $('#pts').setAttribute('aria-label', t('ptsAria'));
  $('#pback').textContent = t('back');
  $('#tabs').innerHTML = L(P.nav).map((x, i) => `<button type="button" data-nav="${i}" class="${i === 2 ? 'on' : ''}"${i === 2 ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24">${NAVI[i] || NAVI[0]}</svg>${esc(x)}</button>`).join('');
  if (LANG_LIST.length) {
    const b = $('#lng'); b.hidden = false; b.setAttribute('aria-label', `${t('langT')} · ${LANGS[LANG]}`); $('#lngv').textContent = LANG.toUpperCase();
    const pn = $('#pnote'); pn.hidden = false; pn.textContent = t('gameNote');
  }
}
chrome();

function drawPts(bump) { $('#ptv').textContent = money(S.points); if (bump) { const e = $('#pts'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }

/* ── 랭킹 카드: rank 설정이 있으면 나라 · 언어별 예시, 없으면 원래 예시 그대로 */
function rankCard() {
  if (!P.rank) return `<article class="card rank"><ol><li><em>1</em><span>새벽고래</span><b>48,210</b></li><li><em>2</em><span>초록여우</span><b>41,960</b></li><li><em>3</em><span>${esc(t('me'))}</span><b>${S.gold ? '39,500' : '—'}</b></li></ol>
      <p class="prize">${esc(t('prize', { pt: L(P.pointName) }))}</p></article>`;
  const [flag, a, b] = L(P.rank.mine), me = S.gold ? 39500 : 0;
  const rows = RK === 'mine' ? [[flag, a, 45880], [flag, b, 40630], [flag, t('me'), me, 1]] : [...P.rank.all, [flag, t('me'), me, 1]];
  return `<article class="card rank"><div class="rk" role="tablist"><button type="button" role="tab" data-rk="all" class="${RK === 'all' ? 'on' : ''}" aria-selected="${RK === 'all'}">🌏 ${esc(t('rankAll'))}</button><button type="button" role="tab" data-rk="mine" class="${RK === 'mine' ? 'on' : ''}" aria-selected="${RK === 'mine'}">${flag} ${esc(t('rankMine'))}</button></div>
      <ol>${rows.map(([f, nm, sc, mine], i) => `<li${mine ? ' class="me"' : ''}><em>${i + 1}</em><span><i class="fl">${f}</i>${esc(nm)}</span><b>${sc ? n(sc) : '—'}</b></li>`).join('')}</ol>
      <p class="prize">${esc(t('prize', { pt: L(P.pointName) }))}</p></article>`;
}
/* ── 송금 선물 카드 (remit 설정이 있을 때만) */
function remitCard() {
  if (!P.remit) return '';
  const { gift, perDay } = P.remit, left = perDay - S.remit;
  return `<article class="card remit"><div class="top"><i class="gb" aria-hidden="true">🎁</i><div><b>${esc(t('remitT'))}</b><span>${esc(t('remitS', { g: n(gift), n: perDay }))}</span></div><span class="cnt">${S.remit}/${perDay}</span></div>
      <button class="go${left ? '' : ' ghost'}" type="button" data-remit ${left ? '' : 'disabled'}>${left ? `${esc(t('remitBtn'))} · +${n(gift)}` : esc(t('remitDone'))}</button>
      <p class="rf">${esc(t('remitFine'))}</p></article>`;
}

/* ── 게임 탭 */
function draw() {
  const g = GAMES[TODAY];
  const days = Array.from({ length: 7 }, (_, i) => { const k = i + 1, ok = k <= S.streak + S.att; return `<i class="${ok ? 'ok' : ''}${k === 7 ? ' gift' : ''}">${k === 7 && !ok ? t('gift7') : k}</i>`; }).join('');
  $('#view').innerHTML = `
    <div class="hrow"><div><h1>${esc(t('h1'))}</h1><p>${esc(L(P.greet))}</p></div><button class="goldp" type="button" data-shop aria-label="${esc(t('shopT'))}"><i class="coin"></i><span id="gv">${n(S.gold)}</span></button></div>
    <article class="card today"><div class="cv" style="background-image:url('${cover(TODAY)}')"></div>
      <div class="tx"><div><small>${esc(t('todayFree'))}</small><b>${esc(g.title)}</b><span>${esc(genre(TODAY))} · ${esc(gtime(TODAY))}</span></div><button class="go" type="button" data-play="${TODAY}">${esc(t('play'))}</button></div></article>
    <article class="card att"><div class="top"><div><b>${esc(t('streak', { n: S.streak + S.att }))}</b><span>${esc(t('day7'))}</span></div>
      <button class="go${S.att ? ' ghost' : ''}" type="button" data-att ${S.att ? 'disabled' : ''}>${esc(S.att ? t('attDone') : t('attBtn', { n: P.attend }))}</button></div><div class="days">${days}</div></article>
    ${remitCard()}
    <div class="sec"><h2>${esc(t('all'))}</h2><span>${esc(t('allSub'))}</span></div>
    <div class="grid">${LIST.map(id => { const o = isOpen(id), td = id === TODAY; return `<button class="gi" type="button" data-g="${id}" aria-label="${esc(GAMES[id].title)}${o ? '' : esc(t('locked'))}"><span class="ic${o ? '' : ' lk'}" style="background-image:url('${icon(id)}')">${td ? `<span class="free">${esc(t('freeBadge'))}</span>` : o ? '' : `<span class="lock"><i class="coin"></i>${P.dayCost}</span>`}</span><b>${esc(GAMES[id].title)}</b><small>${esc(genre(id))}</small></button>`; }).join('')}</div>
    <div class="sec"><h2>${esc(t('rankH'))}<span class="ex">${esc(t('ex'))}</span></h2><span>${esc(GAMES[LIST[0]].title)}</span></div>
    ${rankCard()}
    <article class="card"><button class="adm" type="button" data-admin><i>▥</i><div><b>${esc(t('admT'))}</b><span>${esc(t('admS'))}</span></div><span aria-hidden="true">›</span></button></article>
    ${P.credit ? `<p class="credit">${esc(t('credit'))}</p>` : ''}
    <button class="reset" type="button" data-reset>${esc(t('reset'))}</button>`;
}
function bumpGold() { const e = document.querySelector('.goldp'); if (!e) return; $('#gv').textContent = n(S.gold); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }

/* ── 시트 */
const sheet = $('#sheet'), panel = $('#sheet .panel');
function openSheet(html) { panel.innerHTML = html; sheet.hidden = false; panel.scrollTop = 0; }
function closeSheet() { sheet.hidden = true; panel.innerHTML = ''; }
const head = h => `<div class="sh"><h3>${h}</h3><button class="x" type="button" data-x aria-label="${esc(t('close'))}">×</button></div>`;

function shop(need) {
  openSheet(`${head(esc(t('shopT')))}
    <div class="bal"><div><small>${esc(L(P.pointName))}</small><b>${money(S.points)}</b></div><div><small>${esc(t('myGold'))}</small><b><i class="coin"></i>${n(S.gold)}</b></div></div>
    ${need ? `<p class="lbl" style="color:var(--pc);font-weight:700">${esc(t('need', { n: need }))}</p>` : `<p class="lbl">${esc(t('shopLbl'))}</p>`}
    ${P.swaps.map(([p, g, b], i) => `<button class="swap" type="button" data-swap="${i}" ${S.points < p ? 'disabled' : ''}><i class="coin"></i><div><b>${esc(t('gold', { n: n(g) }))}</b>${b ? `<em>${b}</em>` : ''}<span>${esc(t('opens', { n: Math.floor(g / P.dayCost) }))}</span></div><span class="cost">${money(p)}</span></button>`).join('')}
    <p class="fine">${esc(t('shopFine'))}</p>`);
}
/* 결제 창 위쪽 이름: 돈 잔액 파트너는 '월렛'만, 포인트 파트너는 '파트너 이름 + 포인트 이름' */
const payName = () => (P.money ? L(P.pointName) : `${L(P.name)} ${L(P.pointName)}`);
function payAsk(i) {
  const [p, g] = P.swaps[i];
  openSheet(`${head(esc(t('payT')))}
    <div class="pay"><span class="pl"><i class="logo">${P.logo}</i>${esc(payName())}</span>
      <div class="amt">${money(p)}</div><div class="to">${esc(t('payTo', { g: n(g) }))}</div><span class="mock">${esc(t('mock'))}</span></div>
    <div class="row2"><button class="big sub" type="button" data-x>${esc(t('cancel'))}</button><button class="big" type="button" data-pay="${i}">${esc(t('use'))}</button></div>`);
}
async function pay(i) {
  const [p, g] = P.swaps[i];
  if (S.points < p) return;
  openSheet(`<div class="pay"><div class="spin" aria-label="${esc(t('busy'))}"></div><div class="to">${esc(t('checking', { name: L(P.name) }))}</div></div>`);
  await wait(AUTO ? 900 : 1100);
  S.points -= p; S.gold += g; save(); drawPts(true); bumpGold();
  openSheet(`<div class="pay"><div class="done"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><div class="amt" style="font-size:26px">${esc(t('got', { g: n(g) }))}</div><div class="to">${esc(t('left', { pt: L(P.pointName), amt: money(S.points) }))}</div></div>
    <button class="big" type="button" data-x>${esc(t('goOpen'))}</button>`);
}
function detail(id) {
  const g = GAMES[id], o = isOpen(id), short = Math.max(0, P.dayCost - S.gold);
  /* 소개 한 줄(catalog tagline)은 한국어뿐이라 다른 언어에선 '게임 안 글은 계약 뒤 번역' 안내로 바꿈 */
  const line = LANG === 'ko' ? esc(g.tagline || '') : esc(t('gameNote'));
  openSheet(`${head(esc(o ? t('detOpen') : t('detLock')))}
    <div class="gdet"><i class="ic" style="background-image:url('${icon(id)}')"></i><div><b>${esc(g.title)}</b><span>${esc(genre(id))} · ${esc(t('perRound', { time: gtime(id) }))}</span></div></div>
    <p class="fine" style="font-size:13.5px;color:var(--ink2)">${line}</p>
    ${o ? `<button class="big" type="button" data-play="${id}">${esc(t('play'))}</button>`
      : short ? `<button class="big" type="button" data-shop-need="${short}">${esc(t('needBtn', { n: P.dayCost }))}</button>`
        : `<button class="big" type="button" data-unlock="${id}"><i class="coin" style="margin-right:6px"></i>${esc(t('unlockBtn', { n: P.dayCost }))}</button>`}
    <p class="fine">${esc(t('detFine'))}</p>`);
}
function unlock(id) {
  if (S.gold < P.dayCost) return detail(id);
  S.gold -= P.dayCost; S.open[id] = 1; save(); draw(); closeSheet();
  toast(t('opened', { title: GAMES[id].title }));
  if (!AUTO) setTimeout(() => detail(id), 350);
}
function remit() {
  if (!P.remit || S.remit >= P.remit.perDay) return;
  S.remit += 1; S.gold += P.remit.gift; save(); draw(); bumpGold();
  toast(t('remitToast', { g: n(P.remit.gift) }));
}
/* 담당자 화면은 파트너 직원용이라 한국어 그대로 */
function admin() {
  const v = [62, 70, 66, 81, 77, 90, 100];
  openSheet(`${head('담당자 화면 <span class="ex">예시 화면</span>')}
    <div class="kpi"><div><small>오늘 방문</small><b>1,284</b><em>어제보다 +6%</em></div><div><small>7일 재방문</small><b>41%</b><em>지난주 +3%p</em></div><div><small>${P.money ? '골드 구매' : '포인트 사용'}</small><b>31.2만</b><em>이번 주</em></div></div>
    <div class="card"><b style="font-size:14px">게임관 방문 · 최근 7일</b><div class="bars">${v.map(x => `<i style="height:${x}%"></i>`).join('')}</div><div class="bx"><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span><span>일</span></div></div>
    ${P.remit ? '<div class="card"><b style="font-size:14px">송금 선물 · 이번 주</b><div class="kpi" style="margin-top:8px"><div><small>선물 연 사람</small><b>2,310</b></div><div><small>선물 뒤 게임</small><b>63%</b></div><div><small>다시 송금</small><b>+4%p</b></div></div></div>' : ''}
    <p class="fine">숫자는 모두 가짜이며, 실제 보고 화면은 계약 뒤 귀사 지표에 맞춰 만듭니다.</p>`);
}
/* ── 언어 고르기 */
function langSheet() {
  openSheet(`${head(esc(t('langT')))}
    <div class="langs">${LANG_LIST.map(k => `<button type="button" data-lang="${k}" class="${k === LANG ? 'on' : ''}" lang="${k}"${k === LANG ? ' aria-current="true"' : ''}><span>${esc(LANGS[k])}</span><em>${k === LANG ? '✓' : ''}</em></button>`).join('')}</div>
    <p class="fine">${esc(t('gameNote'))}</p>`);
}
function setLang(k) {
  if (!LANG_LIST.includes(k)) return;
  LANG = k;
  if (!AUTO) { try { sessionStorage.setItem(LANG_KEY, k); } catch { /* 저장 불가 */ } try { const u = new URL(location.href); u.searchParams.set('lang', k); history.replaceState(null, '', u); } catch { /* 주소 못 바꿈 */ } }
  chrome(); drawPts(); draw(); closeSheet();
}

/* ── 게임 화면 (원어데이 실제 게임) */
const player = $('#player'), frame = $('#frame');
function play(id) {
  if (AUTO || !isOpen(id)) return detail(id);
  closeSheet(); $('#ptitle').textContent = GAMES[id].title;
  frame.src = '../../' + GAMES[id].path; player.hidden = false;
}
function stop() { player.hidden = true; frame.src = 'about:blank'; }
addEventListener('message', e => {
  if (e.source !== frame.contentWindow || !e.data || typeof e.data !== 'object') return;
  const d = e.data;
  if (d.type === 'oad:exit') stop();
  else if (d.type === 'oad:req') try { frame.contentWindow.postMessage({ type: 'oad:res', id: d.id, result: { ok: false, reason: 'standalone' } }, location.origin); } catch { /* 닫힘 */ }
});

let tt = 0;
function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2200); }

/* ── 누름 */
document.addEventListener('click', e => {
  const b = e.target.closest('button, [data-x]'); if (!b) return;
  const D = b.dataset;
  if ('x' in D) return closeSheet();
  if ('pclose' in D) return stop();
  if (b.id === 'lng') return langSheet();
  if (D.lang) return setLang(D.lang);
  if ('shop' in D || b.id === 'pts') return shop(0);
  if (D.shopNeed) return shop(+D.shopNeed);
  if (D.swap) return payAsk(+D.swap);
  if (D.pay) return pay(+D.pay);
  if (D.g) return isOpen(D.g) && !AUTO ? play(D.g) : detail(D.g);
  if (D.play) return play(D.play);
  if (D.unlock) return unlock(D.unlock);
  if ('remit' in D) return remit();
  if (D.rk) { RK = D.rk; return draw(); }
  if ('att' in D) { if (S.att) return; S.att = 1; S.gold += P.attend; save(); draw(); bumpGold(); return toast(t('attToast', { n: P.attend })); }
  if ('admin' in D) return admin();
  if ('reset' in D) { S = fresh(); RK = 'all'; save(); draw(); drawPts(); return toast(t('resetToast')); }
  if (D.nav && D.nav !== '2') return toast(t('navToast'));
});
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!player.hidden) stop(); else if (!sheet.hidden) closeSheet(); } });

drawPts(); draw();

/* ── 저절로 한 바퀴 (제안 페이지 첫 화면 폰 틀 안) : 출석 → (송금 선물) → 상점 → 포인트 사용 → 골드 → 잠긴 게임 열기 → 처음부터 */
if (AUTO) {
  const fg = $('#finger');
  const tap = async (sel, ms = 900) => {
    const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return;
    const box = el.closest('#view, #sheet .panel'); if (box) { const br = box.getBoundingClientRect(), er = el.getBoundingClientRect(); if (er.top < br.top || er.bottom > br.bottom) box.scrollTo({ top: box.scrollTop + er.top - br.top - br.height / 2 + er.height / 2, behavior: 'smooth' }); } await wait(450);   /* scrollIntoView 는 제안 페이지(바깥)까지 굴려서 쓰지 않음 */
    const r = el.getBoundingClientRect(); fg.style.left = (r.left + r.width / 2) + 'px'; fg.style.top = (r.top + r.height / 2) + 'px'; fg.classList.add('on');
    await wait(650); fg.classList.add('tap'); await wait(160); fg.classList.remove('tap'); el.click(); await wait(ms);
  };
  const view = $('#view');
  (async function loop() {
    for (;;) {
      S = fresh(); RK = 'all'; draw(); drawPts(); closeSheet(); view.scrollTop = 0; await wait(1600);
      await tap('[data-att]', 1300);
      if (P.remit) await tap('[data-remit]', 1500);
      await tap('#pts', 1200);
      await tap('[data-swap="0"]', 1300);
      await tap('[data-pay]', 2300);
      await tap('#sheet [data-x]', 700);
      const locked = LIST.find(id => !isOpen(id));
      await tap(`[data-g="${locked}"]`, 1300);
      await tap('[data-unlock]', 1800);
      fg.classList.remove('on'); view.scrollTo({ top: 0, behavior: 'smooth' }); await wait(2200);
    }
  })();
} else {
  import('../../pitch/pitch.js').then(m => m.log('view')).catch(() => {});
}
