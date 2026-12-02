// 제안 페이지 공용 (2026-12-02 · team/dev/tasks/261202-proposal-pages) — /partners/(화이트라벨) · /brand/(브랜드 게임) 가 같이 씀
//   ① 레퍼런스 숫자 칸(켜고 끄기 · 기준일) ② 미팅 요청 메일 링크(입력 양식 · 개인정보 수집 없음) ③ 기록 3가지(열림 · 데모 열림 · 미팅 요청 누름)
//   ④ 폰 틀 안 화면 넘기기 · 데모 iframe 크기 맞춤 · 나타나기 ⑤ 아래 사업자 정보(operator.js)
//   기록은 이름 'pitch' 하나 { what: view · demo · meet(창 열림) · meet_copy · meet_mail, where: wl · brand, src: 링크 꼬리표 ?p= } — 어느 회사에 보낸 링크인지만 · 사람 정보 없음
import { load, current, footerHTML } from '../operator.js';

/* ── ① 레퍼런스: 원어데이 숫자 칸 (team/strategy/whitelabel-page-brief.md 4장)
   출처는 운영이 확인한 것만 · 숫자 옆에 기준일 · on: false 면 화면에 안 나옴
   이용자 수 · DAU · 매출 · 재방문율은 지금 꺼 둠(대표 12-02) — 대표가 켜라고 하면 on 과 값 · 기준일만 바꿈
   웹 결제(토스)는 심사 통과 뒤에만 켬 */
export const FACTS = [
  { id: 'games', on: true, v: '17종', t: '지금 서비스 중인 게임', at: '2026-12-02 기준 · 실서버 공개 목록' },
  { id: 'since', on: true, v: '2026.11.16', t: '실서비스 공개', at: 'oneaday.kr 첫 공개일' },
  { id: 'store', on: true, v: '원스토어', t: '정식 입점 · 스토어 결제 · 광고 운영 중', at: '2026-12-01 실서버 점검 기준' },
  { id: 'check', on: true, v: '매일 점검', t: '매일 아침 실서버 자동 감시 · 올리기 전 22항목 점검표', at: '2026-12-01 운영 점검 절차 기준' },
  { id: 'live', on: false, v: '출석 · 랭킹', t: '매일 출석 · 주간 랭킹 · 시상 운영 중', at: '' },
  { id: 'toss', on: false, v: '웹 결제', t: '웹 카드 · 간편결제 운영 중', at: '토스 심사 통과 뒤 켬' },
  { id: 'users', on: false, v: '', t: '이용자 수', at: '대표 결정 전까지 끔' },
  { id: 'revenue', on: false, v: '', t: '매출', at: '대표 결정 전까지 끔' },
];
export function drawFacts(el) {
  if (!el) return;
  el.innerHTML = FACTS.filter(f => f.on && f.v).slice(0, 4).map(f => `<div class="fact"><b>${f.v}</b><span>${f.t}</span>${f.at ? `<small>${f.at}</small>` : ''}</div>`).join('');
}

/* ── ③ 기록: 테스트 · 실서버 주소에서만 · 실패해도 페이지는 그대로 */
const PG = document.body.dataset.pitch || '';
const TAG = (() => { const m = location.search.match(/[?&]p=([A-Za-z0-9_-]{1,24})/); return m ? m[1] : ''; })();
const ON = /(^|\.)oneaday\.kr$/.test(location.hostname) || location.hostname.endsWith('.vercel.app');
const DID = (() => { const r = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12)); try { let d = sessionStorage.getItem('oad_pitch'); if (!d) { d = 'pitch-' + r().slice(0, 18); sessionStorage.setItem('oad_pitch', d); } return d; } catch { return 'pitch-' + r().slice(0, 18); } })();
export function log(what) {
  if (!ON) return;
  const body = JSON.stringify({ d: DID, s: DID.slice(-12), v: 'pitch', e: [{ n: 'pitch', t: Date.now(), p: { what, where: PG, ...(TAG ? { src: TAG } : {}) } }] });
  try { if (!(navigator.sendBeacon && navigator.sendBeacon('/api/ev', new Blob([body], { type: 'text/plain' })))) fetch('/api/ev', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {}); } catch { /* 기록 실패는 무시 */ }
}

/* ── ② 미팅 요청: 메일 앱을 여는 링크만 — 받는 곳은 사업 제휴 메일로 고정(대표 12-02 · 고객센터 메일과 따로) */
export const MEET_MAIL = 'sn_biz@sncompany.com';
const SUBJ = { wl: '[원어데이 게임관] 미팅 요청', brand: '[브랜드 게임 제작] 미팅 요청' };
const BODY = {
  wl: '안녕하세요. 게임관 제안 페이지를 보고 연락드립니다.\n\n회사 · 서비스:\n궁금한 점:\n편한 미팅 날짜:\n',
  brand: '안녕하세요. 브랜드 게임 제안 페이지를 보고 연락드립니다.\n\n브랜드 · 매장 수:\n관심 있는 상품(기본 · 표준 · 운영):\n편한 미팅 날짜:\n',
};
function mailHref() {
  const b = (BODY[PG] || '') + (TAG ? `\n(참고 번호 ${TAG})` : '');
  return `mailto:${MEET_MAIL}?subject=${encodeURIComponent(SUBJ[PG] || '[원어데이] 미팅 요청')}&body=${encodeURIComponent(b)}`;
}
function wireMeet() {
  document.querySelectorAll('[data-meet]').forEach(a => { a.href = mailHref(); });
  document.querySelectorAll('[data-mailaddr]').forEach(e => { e.textContent = MEET_MAIL; });
}
/* 미팅 요청 창 (대표 12-02 — 메일 앱을 바로 열지 말고 주소가 보이게): ① 주소 크게 ② 주소 복사 ③ 원하면 메일 앱(mailto · 제목/본문 틀 그대로) · 닫기
   PC 에 메일 앱이 없어도 주소를 보고 복사할 수 있음 · 스크립트가 안 돌면 버튼은 원래 mailto 로 동작 */
let meetDlg = null;
function meetSheet() {
  if (meetDlg) return meetDlg;
  const d = document.createElement('dialog');
  d.className = 'meetdlg';
  d.setAttribute('aria-labelledby', 'meet-t');
  d.innerHTML = `<div class="mdbox">
    <button type="button" class="mdx" data-close aria-label="닫기">×</button>
    <span class="eyebrow">미팅 요청</span>
    <h3 id="meet-t">아래 주소로 메일 주세요</h3>
    <p class="mdsub">${PG === 'brand' ? '브랜드 이름 · 매장 수 · 편한 날짜만 적어 주시면 됩니다.' : '회사 · 서비스 이름과 편한 날짜만 적어 주시면 됩니다.'}</p>
    <div class="mdaddr" id="meet-addr">${MEET_MAIL}</div>
    <div class="mdbtns">
      <button type="button" class="btn pri" data-copy>주소 복사</button>
      <a class="btn sec" data-mailapp href="${mailHref()}">메일 앱으로 쓰기</a>
    </div>
    <p class="mdok" role="status" aria-live="polite"></p>
  </div>`;
  document.body.appendChild(d);
  const ok = d.querySelector('.mdok'), cp = d.querySelector('[data-copy]');
  d.addEventListener('click', e => {
    if (e.target === d || e.target.closest('[data-close]')) { d.close(); return; }
    if (e.target.closest('[data-copy]')) {
      copyText(MEET_MAIL).then(done => {
        cp.textContent = done ? '복사됨 ✓' : '주소 복사'; cp.classList.toggle('done', done);
        ok.textContent = done ? '메일 주소를 복사했어요.' : '복사가 막혀 있어요. 주소를 선택해 두었으니 직접 복사해 주세요.';
        if (!done) selectAddr(d.querySelector('#meet-addr'));
        log('meet_copy');
      });
    }
    if (e.target.closest('[data-mailapp]')) log('meet_mail');
  });
  return (meetDlg = d);
}
function selectAddr(el) { try { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch { /* 선택 실패는 무시 */ } }
async function copyText(t) {
  try { if (navigator.clipboard && isSecureContext) { await navigator.clipboard.writeText(t); return true; } } catch { /* 아래 예전 방식으로 */ }
  try {
    const x = document.createElement('textarea'); x.value = t; x.setAttribute('readonly', ''); x.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(x); x.select(); x.setSelectionRange(0, t.length); const r = document.execCommand('copy'); x.remove(); return !!r;
  } catch { return false; }
}
function openMeet() {
  const d = meetSheet(), cp = d.querySelector('[data-copy]');
  cp.textContent = '주소 복사'; cp.classList.remove('done'); d.querySelector('.mdok').textContent = '';   /* 열 때마다 처음 모습 */
  if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  cp.focus();
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-meet],[data-demo]'); if (!a) return;
  if (a.hasAttribute('data-meet')) { e.preventDefault(); openMeet(); log('meet'); }
  else log('demo');
});

/* ── ④ 폰 틀 안 화면 넘기기 (data-cycle) · 데모 iframe 을 틀 크기에 맞춰 줄임 · 나타나기 */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function cycle() {
  document.querySelectorAll('[data-cycle]').forEach(scr => {
    const imgs = [...scr.querySelectorAll('img')]; if (!imgs.length) return;
    let i = 0; imgs[0].classList.add('on');
    if (still || imgs.length < 2) return;
    setInterval(() => { if (document.hidden) return; imgs[i].classList.remove('on'); i = (i + 1) % imgs.length; imgs[i].classList.add('on'); }, 3200);
  });
}
function fitFrames() {
  document.querySelectorAll('.phone .scr iframe').forEach(f => { const w = f.parentElement.clientWidth; if (w) f.style.transform = `scale(${w / 390})`; });
}
function lazyFrames() {
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting && x.target.dataset.src) { x.target.src = x.target.dataset.src; delete x.target.dataset.src; io.unobserve(x.target); } }), { rootMargin: '200px' }) : null;
  document.querySelectorAll('iframe[data-src]').forEach(f => { if (getComputedStyle(f.closest('.tryframe, .phone') || f).display === 'none') return; if (io) io.observe(f); else f.src = f.dataset.src; });
}
function reveal() {
  const els = document.querySelectorAll('.rv');
  if (still || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .12 });
  els.forEach(e => io.observe(e));
}
/* 링크 꼬리표(?p=)를 이 페이지의 다른 제안 페이지 · 데모 링크에도 이어 붙임 (어느 회사에서 넘어갔는지 이어 보기) */
function carryTag() {
  if (!TAG) return;
  document.querySelectorAll('a[data-carry]').forEach(a => { const u = new URL(a.getAttribute('href'), location.href); u.searchParams.set('p', TAG); a.href = u.pathname + u.search + u.hash; });
  document.querySelectorAll('iframe[data-src]').forEach(f => { const u = new URL(f.dataset.src, location.href); u.searchParams.set('p', TAG); f.dataset.src = u.pathname + u.search; });
}

export async function mount() {
  drawFacts(document.getElementById('facts'));
  carryTag(); cycle(); reveal(); fitFrames(); lazyFrames();
  addEventListener('resize', fitFrames);
  const draw = o => { wireMeet(o); const f = document.getElementById('opfoot'); if (f) f.innerHTML = footerHTML(o, '../'); };
  draw(current());
  log('view');
  draw(await load());
}
