// 공지 · 이벤트 · 업데이트 알림 창 (2026-12-05 운영 · team/dev/tasks/261205-prod-update · 설계 261202-onestore-free-gold/intent.md 3장)
//   앱을 열 때 한 번: 소개 · 첫 실행 가이드 · 랭킹 선물 같은 앞 창이 다 닫힌 뒤 · 홈 탭 · 게임 · 결제 · 시트가 없을 때만 (막힘 0 · 귀찮음 최소)
//   한 창에 최대 3장(넘기기 · 점) · 순서 = 꼭 알림 > 이벤트 > 새 소식 > 공지 · 처음 온 날은 1장만
//   보는 횟수: once 한 번 · daily 하루 한 번('오늘 하루 보지 않기') · always 열 때마다(꼭 알림만) — 이 기기 기록(oad_notice)
//   닫은 알림은 설정 › 알림함에서 다시 봄 · 목록은 서버 GET /api/me?notice=1 (server/api/_lib/notice.js · 운영실 「공지」 탭 · CDN 60초)
//   골드 선물은 이번 판에 없음 (원스토어판 무료 골드 대표 결정 뒤)
import { ic } from './ui.js?v=b19f0c5b17';

const SKEY = 'oad_notice', MAXN = 3;
const ls = () => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch { return {}; } };
const put = v => { try { localStorage.setItem(SKEY, JSON.stringify(v)); } catch { /* */ } };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CHIP = { urgent: ['꼭 알림', 'bell'], event: ['이벤트', 'gift'], update: ['새 소식', 'spark'], notice: ['공지', 'bell'] };
const KORD = ['urgent', 'event', 'update', 'notice'];
let X = null, LIST = null, shown = false, loading = null;

export function init(x) { X = x; }
const dayKey = () => X.R.keyOf(X.R.now());
/* 이 기기의 방문 날짜(oad_days)로 새 손님(첫 방문 7일 안) · 돌아온 손님(바로 전 방문이 7일 넘게 전) */
function visits() {
  let days = {}; try { days = JSON.parse(localStorage.getItem('oad_days') || '{}') || {}; } catch { /* */ }
  const ks = Object.keys(days).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort(), today = dayKey(), past = ks.filter(k => k < today);
  const gap = k => Math.round((Date.parse(today) - Date.parse(k)) / 864e5);
  return { first: !ks.length || ks[0] >= today, isNew: !ks.length || gap(ks[0]) < 7, back: past.length > 0 && gap(past[past.length - 1]) >= 7 };
}
/* 사람 조건 (로그인 · 채널 · 새/돌아온 손님) + 기간 · 가는 곳이 지금 앱에 있는지 — 본 횟수는 따로 */
function fits(n, v = visits()) {
  const now = Date.now(), login = !!(X.A && X.A.current()), ch = X.ch ? X.ch() : 'web';
  if (!n || !n.id || !n.title || (n.from && Date.parse(n.from) > now) || (n.to && now >= Date.parse(n.to))) return false;
  if (n.who === 'login' && !login) return false;
  if (n.who === 'guest' && login) return false;
  if (n.who === 'new' && !v.isNew) return false;
  if (n.who === 'back' && !v.back) return false;
  if (n.ch && n.ch !== 'all' && n.ch !== ch) return false;
  if (n.go && n.go.type === 'game' && !X.G(n.go.to)) return false;   /* 이 환경에 없는 게임(실서버에 아직 안 나온 게임)을 가리키면 빼 둠 */
  return true;
}
function due(n, S = ls()) {
  const s = S[n.id] || {}, today = dayKey();
  if (s.off === today) return false;
  if (n.freq === 'always') return n.kind === 'urgent';
  if (n.freq === 'daily') return s.last !== today;
  return !s.n;
}
export const live = () => (LIST || []).filter(n => fits(n)).sort((a, b) => KORD.indexOf(a.kind) - KORD.indexOf(b.kind) || (b.prio || 0) - (a.prio || 0));
export const unread = () => { const S = ls(); return live().filter(n => !(S[n.id] && S[n.id].n)).length; };

/* 목록 받기 — 서버가 있는 주소에서만(test.oneaday.kr · oneaday.kr · vercel) · 실패하면 조용히 없음 */
export function load() {
  if (loading) return loading;
  if (!X.A || !X.A.ON) { LIST = []; return (loading = Promise.resolve(LIST)); }
  loading = fetch('/api/me?notice=1', { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(j => { LIST = (j && Array.isArray(j.popups)) ? j.popups : []; return LIST; }).catch(() => { LIST = []; return LIST; });
  return loading;
}

/* 앱을 열 때 한 번: 목록을 받고, 앞 창이 다 닫히고 홈이 비어 있을 때 띄움 (1.2초마다 40번까지 살핌) */
export function boot() {
  load().then(() => {
    let tries = 0;
    const tick = () => {
      if (shown || tries++ > 40) return;
      if (!X.free()) { setTimeout(tick, 1200); return; }
      const v = visits(), S = ls(), pick = live().filter(n => due(n, S)).slice(0, v.first ? 1 : MAXN);
      if (!pick.length) return;
      shown = true; open(pick, 0, 'open');
    };
    setTimeout(tick, 1800);
  });
}

const fmtD = s => { const d = new Date(Date.parse(s) + 9 * 36e5); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
const period = n => (n.kind === 'event' && (n.from || n.to) ? `${n.from ? fmtD(n.from) : ''} ~ ${n.to ? fmtD(new Date(Date.parse(n.to) - 1).toISOString()) : ''}` : '');
const btnOf = n => (n.go ? (n.btn || ({ game: '바로 하기', tab: '보러 가기', link: '자세히' })[n.go.type]) : (n.btn || '확인'));
function cardHTML(n, i, all, how) {
  const [chip, icn] = CHIP[n.kind] || CHIP.notice, long = (n.body || '').length > 90, p = period(n);
  const art = n.img ? `<div class="u-nt-art">${/^https:/.test(n.img) ? `<img src="${esc(n.img)}" alt="" loading="lazy">` : X.img(n.img, 0, 'alt=""')}</div>` : `<div class="u-nt-art ico k-${n.kind}">${ic(icn)}</div>`;
  const dots = all.length > 1 ? `<div class="u-nt-dots" role="tablist">${all.map((x, k) => `<button type="button" class="${k === i ? 'on' : ''}" data-nt-dot="${k}" role="tab" aria-selected="${k === i}" aria-label="${k + 1}번째 알림"></button>`).join('')}</div>` : '';
  return `<div class="u-nt" data-nt="${esc(n.id)}" data-nt-i="${i}">${art}
    <span class="u-nt-chip k-${n.kind}">${chip}</span>
    <h2 class="u-nt-t">${esc(n.title)}</h2>
    ${n.body ? `<p class="u-nt-b${long ? ' clamp' : ''}">${esc(n.body)}</p>${long ? '<button type="button" class="u-nt-more" data-nt-more>자세히</button>' : ''}` : ''}
    ${p ? `<p class="u-nt-p">${p}</p>` : ''}
    <button type="button" class="u-btn block fill g" data-nt-go>${esc(btnOf(n))}</button>
    <div class="u-nt-f">${n.freq === 'daily' && how === 'open' ? '<label class="u-nt-off"><input type="checkbox" data-nt-off> 오늘 하루 보지 않기</label>' : '<span></span>'}<button type="button" class="u-nt-x" data-nt-close>${all.length > 1 && i < all.length - 1 ? '다음' : '닫기'}</button></div>
    ${dots}</div>`;
}
function seen(n) {
  const S = ls(), s = S[n.id] || {}, today = dayKey();
  if (s.last !== today) X.T.track('notice_view', { id: n.id, kind: n.kind });
  S[n.id] = { ...s, n: (s.n || 0) + 1, last: today };
  const keep = new Set((LIST || []).map(x => x.id)); for (const k of Object.keys(S)) if (!keep.has(k) && LIST && LIST.length) delete S[k];   /* 끝난 알림 기록은 지움 */
  put(S);
}
/* 창 하나에 여러 장: 점 · 다음 · 옆으로 밀기로 넘김 · 버튼 = 가는 곳 · 뒤로 가기 = 닫기(시트 공통) */
function open(all, i, how) {
  const n = all[i]; if (!n) return;
  X.openSheet(cardHTML(n, i, all, how));
  seen(n);
  const root = document.querySelector(`.u-nt[data-nt-i="${i}"]`); if (!root) return;
  let closedBy = 'dim';
  const offNow = () => { const c = root.querySelector('[data-nt-off]'); if (c && c.checked) { const S = ls(); S[n.id] = { ...(S[n.id] || {}), off: dayKey() }; put(S); return 1; } return 0; };
  X.onClose(() => { if (closedBy !== 'step') X.T.track('notice_close', { id: n.id, how: closedBy, off: offNow() }); });
  const step = k => { closedBy = 'step'; offNow(); open(all, k, how); };
  root.querySelector('[data-nt-go]').onclick = () => {
    closedBy = 'go'; X.T.track('notice_click', { id: n.id, go: n.go ? n.go.type : 'ok', to: n.go ? n.go.to : '' }); X.closeSheet();
    const g = n.go; if (!g) return;
    if (g.type === 'game') X.detail(g.to, 'notice');   /* 닫자마자 같은 순간에 열어야 시트가 남긴 기록 칸을 이어 씀(app.js closeSheet · markSpare) — 늦게 열면 닫을 때 앱 밖으로 나감 */
    else if (g.type === 'tab') X.goTab(g.to);
    else if (g.type === 'link') { try { window.open(g.to, '_blank', 'noopener'); } catch { /* */ } }
  };
  root.querySelector('[data-nt-close]').onclick = () => { if (i < all.length - 1) step(i + 1); else { closedBy = 'close'; X.closeSheet(); } };
  root.querySelectorAll('[data-nt-dot]').forEach(b => { b.onclick = () => { const k = +b.dataset.ntDot; if (k !== i) step(k); }; });
  const more = root.querySelector('[data-nt-more]'); if (more) more.onclick = () => { root.querySelector('.u-nt-b').classList.remove('clamp'); more.remove(); };
  if (all.length > 1) {   /* 옆으로 밀어 넘기기 */
    let x0 = null, y0 = 0;
    root.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; }, { passive: true });
    root.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { const k = i + (dx < 0 ? 1 : -1); if (k >= 0 && k < all.length) step(k); } }, { passive: true });
  }
}

/* 설정 › 알림함: 지금 진행 중인 알림 전부 (닫은 것 포함) — 누르면 그 장만 다시 */
export function inboxRow() {
  const u = unread();
  return `<div><span>알림함${u ? ' <i class="u-nt-dot" aria-label="안 본 알림"></i>' : ''}<br><small style="color:var(--mute)">공지 · 이벤트 · 새 소식을 다시 봐요</small></span><button class="btnlink" type="button" data-nt-inbox>보기</button></div>`;
}
export function openInbox() {
  load().then(() => {
    const L = live(), S = ls();
    X.openSheet(`<div class="u-ntl"><h2 class="t-title">알림함</h2>${L.length ? `<div class="u-card">${L.map((n, k) => `<div class="u-ntr u-press" role="button" tabindex="0" data-nt-row="${k}"><span class="u-nt-chip k-${n.kind}">${(CHIP[n.kind] || CHIP.notice)[0]}</span><b>${esc(n.title)}</b>${S[n.id] && S[n.id].n ? '' : '<i class="u-nt-dot" aria-label="안 봄"></i>'}</div>`).join('')}</div>` : '<p class="u-ntl-empty">지금 진행 중인 알림이 없어요</p>'}
      <div class="stack"><button class="u-btn block plain" type="button" data-close>닫기</button></div></div>`, 'u');
    X.T.track('notice_inbox', { n: L.length });
    document.querySelectorAll('[data-nt-row]').forEach(r => { const go = () => open([L[+r.dataset.ntRow]], 0, 'inbox'); r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  });
}
