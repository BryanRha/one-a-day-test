// 화이트라벨 데모 동작 (2026-12-02 · 기획 team/strategy/whitelabel-page-brief.md 6장)
//   가상 파트너 앱의 '게임' 탭: 포인트(가짜 잔액) → 골드로 바꾸기(모의 결제 창) → 잠긴 게임을 골드로 오늘 열기 → 실제 원어데이 게임 한 판
//   서버 · 진짜 포인트 · 결제 · 로그인 없음 · 상태는 이 탭의 sessionStorage 에만(닫으면 처음부터) · 게임의 BM 요청(oad:req)에는 '원어데이 밖'으로 답해 게임 안 결제 버튼을 숨김
import { GAMES } from '../../catalog.js';
import { pick } from './partners.js';

const Q = new URLSearchParams(location.search);
const AUTO = Q.get('auto') === '1';
const P = pick(Q.get('pt') || '');
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = v => Number(v).toLocaleString('ko-KR');
const wait = ms => new Promise(r => setTimeout(r, ms));
const LIST = P.games.filter(id => GAMES[id]);
const DAY = Math.floor((Date.now() + 9 * 36e5) / 864e5);   /* 한국 날짜 기준 하루 번호 */
const TODAY = LIST[DAY % LIST.length];
const icon = id => `../../${GAMES[id].icon.replace(/\.png$/, '.webp')}`;
const cover = id => `../../${GAMES[id].cover.replace(/\.png$/, '_600.webp')}`;

/* ── 상태 (모의) */
const KEY = 'oad_wl_demo_' + (Q.get('pt') || 'moremarket');
const fresh = () => ({ points: P.points, gold: 0, att: 0, streak: 3, open: {} });
let S = fresh();
if (!AUTO) try { const s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (s && typeof s.points === 'number') S = { ...fresh(), ...s }; } catch { /* 저장 불가 */ }
const save = () => { if (!AUTO) try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 저장 불가 */ } };
const isOpen = id => id === TODAY || !!S.open[id];

/* ── 파트너 꾸미기 */
const root = document.documentElement.style;
root.setProperty('--pc', P.color); root.setProperty('--pc-ink', P.ink); root.setProperty('--pc-soft', P.soft);
document.title = `${P.name} 게임 · 데모`;
$('#logo').innerHTML = P.logo; $('#pname').textContent = P.name;
const NAVI = ['<path d="M4 11l8-7 8 7v9H4z"/>', '<path d="M4 8h16v4H4zM6 12v8h12v-8M12 8v12M12 8c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"/>', '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/>', '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-3.5 3.8-5 7-5s6 1.5 7 5"/>'];
$('#tabs').innerHTML = P.nav.map((t, i) => `<button type="button" data-nav="${i}" class="${i === 2 ? 'on' : ''}"${i === 2 ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24">${NAVI[i] || NAVI[0]}</svg>${esc(t)}</button>`).join('');

function drawPts(bump) { $('#ptv').textContent = n(S.points) + P.unit; if (bump) { const e = $('#pts'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }

/* ── 게임 탭 */
function draw() {
  const g = GAMES[TODAY];
  const days = Array.from({ length: 7 }, (_, i) => { const k = i + 1, ok = k <= S.streak + S.att; return `<i class="${ok ? 'ok' : ''}${k === 7 ? ' gift' : ''}">${k === 7 && !ok ? '선물' : k}</i>`; }).join('');
  $('#view').innerHTML = `
    <div class="hrow"><div><h1>게임</h1><p>${esc(P.greet)}</p></div><button class="goldp" type="button" data-shop aria-label="골드 상점"><i class="coin"></i><span id="gv">${n(S.gold)}</span></button></div>
    <article class="card today"><div class="cv" style="background-image:url('${cover(TODAY)}')"></div>
      <div class="tx"><div><small>오늘의 무료 게임</small><b>${esc(g.title)}</b><span>${esc(g.genre)} · ${esc(g.time)}</span></div><button class="go" type="button" data-play="${TODAY}">▶ 플레이</button></div></article>
    <article class="card att"><div class="top"><div><b>${S.streak + S.att}일 연속 출석</b><span>7일째에는 골드 선물</span></div>
      <button class="go${S.att ? ' ghost' : ''}" type="button" data-att ${S.att ? 'disabled' : ''}>${S.att ? '오늘 완료' : `출석 +${P.attend}골드`}</button></div><div class="days">${days}</div></article>
    <div class="sec"><h2>모든 게임</h2><span>잠긴 게임은 골드로 오늘 하루 열기</span></div>
    <div class="grid">${LIST.map(id => { const o = isOpen(id), t = id === TODAY; return `<button class="gi" type="button" data-g="${id}" aria-label="${esc(GAMES[id].title)}${o ? '' : ' · 잠김'}"><span class="ic${o ? '' : ' lk'}" style="background-image:url('${icon(id)}')">${t ? '<span class="free">오늘 무료</span>' : o ? '' : `<span class="lock"><i class="coin"></i>${P.dayCost}</span>`}</span><b>${esc(GAMES[id].title)}</b><small>${esc(GAMES[id].genre)}</small></button>`; }).join('')}</div>
    <div class="sec"><h2>이번 주 랭킹<span class="ex">예시</span></h2><span>${esc(GAMES[LIST[0]].title)}</span></div>
    <article class="card rank"><ol><li><em>1</em><span>새벽고래</span><b>48,210</b></li><li><em>2</em><span>초록여우</span><b>41,960</b></li><li><em>3</em><span>나</span><b>${S.gold ? '39,500' : '—'}</b></li></ol>
      <p class="prize">매주 월요일 상위 10명에게 ${esc(P.pointName)} 선물 (예시 — 상품은 귀사가 정함)</p></article>
    <article class="card"><button class="adm" type="button" data-admin><i>▥</i><div><b>담당자 화면 미리 보기</b><span>방문 · 재방문 · 포인트 사용 (예시 화면)</span></div><span aria-hidden="true">›</span></button></article>
    ${P.credit ? '<p class="credit">게임관 운영 One a Day</p>' : ''}
    <button class="reset" type="button" data-reset>데모 처음으로</button>`;
}
function bumpGold() { const e = document.querySelector('.goldp'); if (!e) return; $('#gv').textContent = n(S.gold); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }

/* ── 시트 */
const sheet = $('#sheet'), panel = $('#sheet .panel');
function openSheet(html) { panel.innerHTML = html; sheet.hidden = false; panel.scrollTop = 0; }
function closeSheet() { sheet.hidden = true; panel.innerHTML = ''; }
const head = t => `<div class="sh"><h3>${t}</h3><button class="x" type="button" data-x aria-label="닫기">×</button></div>`;

function shop(need) {
  openSheet(`${head('골드 상점')}
    <div class="bal"><div><small>${esc(P.pointName)}</small><b>${n(S.points)}${P.unit}</b></div><div><small>내 골드</small><b><i class="coin"></i>${n(S.gold)}</b></div></div>
    ${need ? `<p class="lbl" style="color:var(--pc);font-weight:700">게임을 열려면 ${need}골드가 더 필요해요</p>` : '<p class="lbl">포인트로 골드 바꾸기</p>'}
    ${P.swaps.map(([p, g, b], i) => `<button class="swap" type="button" data-swap="${i}" ${S.points < p ? 'disabled' : ''}><i class="coin"></i><div><b>${n(g)}골드</b>${b ? `<em>${b}</em>` : ''}<span>게임 하루 열기 ${Math.floor(g / P.dayCost)}번</span></div><span class="cost">${n(p)}${P.unit}</span></button>`).join('')}
    <p class="fine">데모의 비율 · 숫자는 예시입니다. 실제 바꾸는 비율 · 골드 기한 · 환불 기준은 귀사 약관에 맞춰 함께 정합니다.</p>`);
}
function payAsk(i) {
  const [p, g] = P.swaps[i];
  openSheet(`${head('포인트 사용')}
    <div class="pay"><span class="pl"><i class="logo">${P.logo}</i>${esc(P.name)} ${esc(P.pointName)}</span>
      <div class="amt">${n(p)}${P.unit}</div><div class="to">사용하고 게임관 골드 ${n(g)}개를 받아요</div><span class="mock">모의 결제 · 실제 포인트는 빠지지 않아요</span></div>
    <div class="row2"><button class="big sub" type="button" data-x>취소</button><button class="big" type="button" data-pay="${i}">사용하기</button></div>`);
}
async function pay(i) {
  const [p, g] = P.swaps[i];
  if (S.points < p) return;
  openSheet(`<div class="pay"><div class="spin" aria-label="처리 중"></div><div class="to">${esc(P.name)} 포인트 확인 중…</div></div>`);
  await wait(AUTO ? 900 : 1100);
  S.points -= p; S.gold += g; save(); drawPts(true); bumpGold();
  openSheet(`<div class="pay"><div class="done"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><div class="amt" style="font-size:26px">${n(g)}골드가 들어왔어요</div><div class="to">남은 ${esc(P.pointName)} ${n(S.points)}${P.unit}</div></div>
    <button class="big" type="button" data-x>골드로 게임 열러 가기</button>`);
}
function detail(id) {
  const g = GAMES[id], o = isOpen(id), short = Math.max(0, P.dayCost - S.gold);
  openSheet(`${head(o ? '바로 플레이' : '오늘 하루 열기')}
    <div class="gdet"><i class="ic" style="background-image:url('${icon(id)}')"></i><div><b>${esc(g.title)}</b><span>${esc(g.genre)} · 한 판 ${esc(g.time)}</span></div></div>
    <p class="fine" style="font-size:13.5px;color:var(--ink2)">${esc(g.tagline || '')}</p>
    ${o ? `<button class="big" type="button" data-play="${id}">▶ 플레이</button>`
      : short ? `<button class="big" type="button" data-shop-need="${short}">골드 ${P.dayCost}개 필요 · 포인트로 바꾸기</button>`
        : `<button class="big" type="button" data-unlock="${id}"><i class="coin" style="margin-right:6px"></i>${P.dayCost}골드로 오늘 열기</button>`}
    <p class="fine">오늘의 무료 게임은 매일 바뀌고, 그 밖의 게임은 골드로 하루 동안 열 수 있어요(데모 규칙 · 예시).</p>`);
}
function unlock(id) {
  if (S.gold < P.dayCost) return detail(id);
  S.gold -= P.dayCost; S.open[id] = 1; save(); draw(); closeSheet();
  toast(`${GAMES[id].title} — 오늘 하루 열렸어요`);
  if (!AUTO) setTimeout(() => detail(id), 350);
}
function admin() {
  const v = [62, 70, 66, 81, 77, 90, 100];
  openSheet(`${head('담당자 화면 <span class="ex">예시 화면</span>')}
    <div class="kpi"><div><small>오늘 방문</small><b>1,284</b><em>어제보다 +6%</em></div><div><small>7일 재방문</small><b>41%</b><em>지난주 +3%p</em></div><div><small>포인트 사용</small><b>31.2만</b><em>이번 주</em></div></div>
    <div class="card"><b style="font-size:14px">게임관 방문 · 최근 7일</b><div class="bars">${v.map(x => `<i style="height:${x}%"></i>`).join('')}</div><div class="bx"><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span><span>일</span></div></div>
    <p class="fine">숫자는 모두 가짜이며, 실제 보고 화면은 계약 뒤 귀사 지표에 맞춰 만듭니다.</p>`);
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
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2200); }

/* ── 누름 */
document.addEventListener('click', e => {
  const t = e.target.closest('button, [data-x]'); if (!t) return;
  const D = t.dataset;
  if ('x' in D) return closeSheet();
  if ('pclose' in D) return stop();
  if ('shop' in D || t.id === 'pts') return shop(0);
  if (D.shopNeed) return shop(+D.shopNeed);
  if (D.swap) return payAsk(+D.swap);
  if (D.pay) return pay(+D.pay);
  if (D.g) return isOpen(D.g) && !AUTO ? play(D.g) : detail(D.g);
  if (D.play) return play(D.play);
  if (D.unlock) return unlock(D.unlock);
  if ('att' in D) { if (S.att) return; S.att = 1; S.gold += P.attend; save(); draw(); bumpGold(); return toast(`출석 완료 · ${P.attend}골드를 받았어요`); }
  if ('admin' in D) return admin();
  if ('reset' in D) { S = fresh(); save(); draw(); drawPts(); return toast('데모를 처음 상태로 돌렸어요'); }
  if (D.nav && D.nav !== '2') return toast('데모에서는 게임 탭만 볼 수 있어요');
});
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!player.hidden) stop(); else if (!sheet.hidden) closeSheet(); } });

drawPts(); draw();

/* ── 저절로 한 바퀴 (제안 페이지 첫 화면 폰 틀 안) : 출석 → 상점 → 포인트 사용 → 골드 → 잠긴 게임 열기 → 처음부터 */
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
      S = fresh(); draw(); drawPts(); closeSheet(); view.scrollTop = 0; await wait(1600);
      await tap('[data-att]', 1300);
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
