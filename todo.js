// 오늘의 할 일 · 첫 실행 가이드 (대표 12-04 「진행하자」 B 승인 · team/dev/tasks/261203-oad-first-play intent.md B)
//   첫 화면 맨 위: [가이드(처음 온 사람만)] → [오늘의 할 일] → 오늘의 운세 카드 → 진열장(+콜라보) · 나머지는 진열장 아래로 (hub.js html2)
//   오늘의 할 일 = 출석(7칸판 · 너랑 무료) + 미션 셋(운세 보기 · 게임 한 판 · 광고 한 번) + 셋 다 하면 보너스 — 칸마다 보상 숫자 · 7일 선물 미리 보기
//   골드 숫자는 서버 gold.js MISSION 한 곳(/api/pay/config mission) · 받기 = /api/me { act:'mission' } (계정 지갑이라 로그인 필요 · 원스토어 앱은 늘 로그인)
//   진행 링(게임 · 점방 · 너랑 세 겹)은 첫 화면에서 뺌 — 오늘의 할 일 진행 막대가 그 자리 (링 → '다 하면 보너스'로 보상 연결 · 사업 의견 받는 중)
//   테스트 · 개발만 (rules.js TODO_ON) — 실서버는 대표와 따로
import { ic, coin } from './ui.js?v=b19f0c5b17';

const DEF = { fort: 5, game: 10, today: 20, ad: 5, all: 5, guide: 100 };   /* 서버 값이 오기 전 (gold.js MISSION 과 같게) */
const GKEY = 'oad_guide', AKEY = 'oad_todo_ad';
const ls = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };
const KB = 'role="button" tabindex="0"';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const table = X => { const c = X.cfg && X.cfg(); return (c && c.mission) || DEF; };

/* ── 서버에서 받은 오늘 상태 { day, got:[칸], guide } — 계정이 바뀌면 다시 ── */
const MS = { st: null, who: '', busy: false, at: 0 };
const whoOf = X => { const m = X.A.current(); return m ? String(m.id || m.email || 'me') : ''; };
export function load(X, redraw, force) {
  if (!X.R.TODO_ON || !X.A.ON) return;
  const w = whoOf(X);
  if (!w) { if (MS.st) { MS.st = null; MS.who = ''; redraw(); } return; }
  if (MS.busy || (!force && MS.who === w && Date.now() - MS.at < 60e3 && (!MS.st || !MS.st.day || MS.st.day === dayKey(X)))) return;   /* 같은 계정은 1분에 한 번 (실패해도) — 응답이 계정 변화를 다시 부르더라도 돌고 돌지 않게 */
  MS.busy = true;
  MS.who = w;
  X.A.call({ act: 'mission' }).then(j => { MS.st = j && Array.isArray(j.got) ? j : null; }).catch(() => { /* 꺼져 있거나(실서버) 연결 실패 → 받기 단추만 숨김 */ })
    .finally(() => { MS.busy = false; MS.at = Date.now(); redraw(); });
}
const dayKey = X => X.R.keyOf(X.R.now());
const got = id => !!(MS.st && (MS.st.got || []).includes(id));

/* ── 오늘 한 것 (이 기기 기록 — 서버는 받기만 셈) ── */
function done(X) {
  const R = X.R, s = R.state(), today = dayKey(X), lib = s.library || {}, tid = R.todayId();
  const days = ls('oad_days') || {};
  const fort = !!(days[today] || {}).f;
  const anyGame = Object.values(lib).some(e => e && e.last === today), todayGame = !!(tid && lib[tid] && lib[tid].last === today);
  const ad = ls(AKEY) === today;
  return { fort, game: anyGame, todayGame, ad };
}
/* 광고 한 번 본 날 (오늘의 할 일 · 가이드 3단계가 같이 씀) */
export function markAd(X) { put(AKEY, dayKey(X)); const g = guide(); if (g.on && !g.ad) { g.ad = 1; put(GKEY, g); } }

/* ── 첫 실행 가이드 상태: { on, skip, ad, got } (이 기기) ── */
export const guide = () => ls(GKEY) || {};
export const guideStart = () => { const g = guide(); put(GKEY, { ...g, on: 1, skip: 0, at: g.at || Date.now() }); };
export const guideSkip = () => put(GKEY, { ...guide(), skip: 1 });
export const guideGot = () => put(GKEY, { ...guide(), got: 1, on: 0 });
export const guideOn = X => { const g = guide(); return !!(X.R.TODO_ON && g.on && !g.skip && !g.got); };
/* 가이드 세 단계: 지금까지 한 번이라도 했으면 끝(첫날이 아니어도) */
/* 광고를 볼 수 있는 곳인지 (12-05 실서버: 원스토어 앱 = 진짜 광고 · 실서버 웹 = 광고 없음 → 가이드 · 할 일의 광고 칸을 뺌 · 서버도 웹 계정은 두 가지로 보너스) */
const adOn = X => (X.adOn ? !!X.adOn() : true);
function gsteps(X) {
  const days = ls('oad_days') || {}, lib = X.R.state().library || {};
  return { fort: Object.values(days).some(d => d && d.f), game: Object.keys(lib).length > 0, ad: !adOn(X) || !!guide().ad };
}
export const guideReady = X => { const s = gsteps(X); return s.fort && s.game && s.ad; };

export function guideHTML(X) {
  if (!guideOn(X)) return '';
  const T = table(X), s = gsteps(X), tid = X.R.todayId(), tg = tid && X.G(tid);
  const L = [
    ['fort', '오늘의 운세 보기', '생년월일만 넣으면 매일 무료 · 점쟁이가 오늘을 읽어 줘요', '운세 보기'],
    ['game', '게임 한 판', tg ? `${esc(tg.title)} · 아이콘을 누르면 바로 시작해요` : '진열장 아이콘을 누르면 바로 시작해요', '한 판 하기'],
    ['ad', '광고 한 번 보기', '원어데이는 광고로 무료예요 · 막힌 곳은 광고 한 편으로 열려요', '광고 보기'],
  ].filter(([k]) => k !== 'ad' || adOn(X));
  const cur = L.findIndex(([k]) => !s[k]), all = cur < 0, n = L.filter(([k]) => s[k]).length;
  const li = ([k, t, sub, go], i) => `<li class="${s[k] ? 'ok' : i === cur ? 'now' : ''}"><i class="u-gn" aria-hidden="true">${s[k] ? ic('check') : i + 1}</i><span class="u-lt"><b>${t}</b><span>${sub}</span></span>${i === cur ? `<button class="u-btn sm fill g u-press" type="button" data-guide="${k}">${go}</button>` : ''}</li>`;
  return `<section class="u-card u-guide" data-blk="guide" aria-label="첫 실행 가이드 ${n}/${L.length}">
    <div class="u-gdh"><span class="u-eb g">처음이라면 · ${n}/${L.length}</span>${all ? '' : '<button class="u-lnk" type="button" data-guide="skip">건너뛰기</button>'}</div>
    <h2 class="t-title">${all ? '다 했어요! 선물을 받아요' : `${L.length === 3 ? '세' : '두'} 가지만 따라 하면 ${coin(18)}<b class="u-num">${T.guide}</b>골드`}</h2>
    <ol class="u-gds">${L.map(li).join('')}</ol>
    ${all ? `<button class="u-btn block fill gold u-press" type="button" data-guide="claim">${coin(18)}${T.guide}골드 받기</button>` : '<p class="u-gnote">언제든 오른쪽 위 ? 에서 다시 볼 수 있어요</p>'}
  </section>`;
}

/* ── 오늘의 할 일 카드 ── */
export function html(X, att, attFail) {
  const T = table(X), D = done(X), R = X.R, tid = R.todayId(), tg = tid && X.G(tid), login = !!X.A.current(), on = !!MS.st;
  const gAmt = D.todayGame || !D.game ? T.today : T.game;
  /* 칸 하나: k(색) · id(서버 칸) · 했나 · 받았나 · 하기 단추 */
  const row = (k, id, icon, title, sub, amt, did, go) => {
    const g = got(id), act = g ? `<span class="u-tdok" aria-label="받음">${ic('check')}</span>`
      : did ? `<button class="u-btn sm fill gold u-press" type="button" data-mclaim="${id}">받기</button>`
      : go;
    return `<div class="u-tdr${g ? ' got' : did ? ' ready' : ''}"><i class="u-ti ${k}">${icon}</i><span class="u-lt"><b>${title}</b><span>${sub}</span></span><span class="u-tdrw u-num">${coin(13)}+${amt}</span>${act}</div>`;
  };
  const A0 = att, cells = (A0 && A0.cells) || [];
  const attTxt = c => [c.nr ? `너랑 무료 +${c.nr}` : '', c.tk ? `하루 열기 ${c.tk}장` : ''].filter(Boolean).join(' · ') || '선물';
  const attRow = (() => {
    const c = A0 ? cells[(A0.done ? A0.cell : A0.cell) - 1] || {} : {};
    const act = !A0 ? '' : A0.done ? `<span class="u-tdok" aria-label="받음">${ic('check')}</span>` : `<button class="u-btn sm fill n u-press" type="button" data-att-claim>받기</button>`;
    const sub = !A0 ? (attFail ? '인터넷에 연결되면 출석판이 열려요' : '출석판을 불러오는 중이에요') : `${A0.done ? '오늘 받았어요' : `오늘 ${A0.cell}칸째`} · ${attTxt(c)}`;
    return `<div class="u-tdr${A0 && A0.done ? ' got' : ''}"><i class="u-ti n">${ic('flame')}</i><span class="u-lt"><b>출석 체크 · ${R.state().streak.count || 1}일째</b><span>${sub}</span></span>${act}</div>`;
  })();
  const rows = [
    attRow,
    row('f', 'fort', ic('moon'), '오늘의 운세 보기', '매일 무료 · 생년월일만 있으면 돼요', T.fort, D.fort, `<button class="u-btn sm tint f u-press" type="button" data-todo="fort">보기</button>`),
    row('g', 'game', ic('play'), '게임 한 판', D.game && !D.todayGame ? '오늘의 게임으로 하면 보상 2배였어요' : tg ? `오늘의 게임 ${esc(tg.title)}은 2배 · 다른 게임 +${T.game}` : `아무 게임이나 +${T.game}`, gAmt, D.game, tid ? `<button class="u-btn sm tint g u-press" type="button" data-play="${tid}" data-from="todo">하기</button>` : ''),
    adOn(X) && row('w', 'ad', ic('tv'), '광고 한 번 보기', '짧은 광고 한 편 · 원어데이를 무료로 만드는 힘', T.ad, D.ad, `<button class="u-btn sm tint w u-press" type="button" data-todo="ad">보기</button>`),
  ].filter(Boolean).join('');
  const three = adOn(X) ? ['fort', 'game', 'ad'] : ['fort', 'game'], nDid = three.filter(k => got(k)).length, allReady = nDid === three.length, NW = three.length === 3 ? '세' : '두';
  const bonus = got('all') ? `<div class="u-tdb got">${ic('check')}<span>${NW} 가지 다 했어요 · 보너스 받음</span></div>`
    : `<div class="u-tdb${allReady ? ' ready' : ''}">${ic('gift')}<span>${NW} 가지를 다 받으면 보너스 ${coin(13)}<b class="u-num">+${T.all}</b></span>${allReady ? '<button class="u-btn sm fill gold u-press" type="button" data-mclaim="all">받기</button>' : `<em class="u-num">${nDid}/${three.length}</em>`}</div>`;
  const earned = (MS.st && MS.st.got || []).reduce((a, id) => a + (id === 'game' ? (D.todayGame ? T.today : T.game) : T[id] || 0), 0);
  const total = 1 + three.length, doneN = (A0 && A0.done ? 1 : 0) + three.filter(k => got(k) || (!on && D[k])).length;
  const note = !login ? '<p class="u-tdn">골드는 계정 지갑에 쌓여요 · 받으려면 로그인해 주세요</p>' : '';
  const fill = X.fill ? `<button class="u-fillrow" type="button" data-stampfill data-blk="stamp">${ic('tv')}<span>어제를 놓쳤어요 · 광고 보고 연속 이어 가기</span>${ic('chev')}</button>` : '';
  return `<section class="u-card u-todo2" data-blk="todo" aria-label="오늘의 할 일 ${doneN}/${total}">
    <div class="u-tdh"><div><h2 class="t-title">오늘의 할 일</h2><p class="t-sub">${doneN}/${total} · 칸마다 골드가 쌓여요</p></div><span class="u-tdg">${coin(16)}<b class="u-num">+${earned}</b><small>오늘 받은 골드</small></span></div>
    <div class="u-tdbar" aria-hidden="true"><i style="width:${Math.round(doneN / total * 100)}%"></i></div>
    <div class="u-tdrs">${rows}</div>${bonus}${note}${fill}
    ${week7(X, A0)}
  </section>`;
}
/* 7일 선물 미리 보기: 출석판 7칸(서버 칸 값 그대로) · 7칸째는 크게 + 7일 연속이면 입문 운세 무료(계정당 한 번) */
function week7(X, A0) {
  const cells = (A0 && A0.cells && A0.cells.length ? A0.cells : [{}, {}, {}, {}, {}, {}, {}]), gotN = A0 ? A0.got : 0;   /* 출석판을 아직 못 받았으면 빈 7칸(날짜만) */
  const lab = c => [c.nr ? `너랑 +${c.nr}` : '', c.tk ? `열기권 ${c.tk}` : ''].filter(Boolean).join('<br>');
  const box = (c, i) => `<div class="u-w7${i < gotN ? ' on' : ''}${A0 && !A0.done && i === A0.cell - 1 ? ' now' : ''}${i === 6 ? ' big' : ''}"><small>${i + 1}일</small>${i === 6 ? ic('gift') : i < gotN ? ic('check') : ''}<span>${lab(c)}</span></div>`;
  const last = cells[6] || {};
  return `<div class="u-w7s" aria-label="7일 출석 선물 미리 보기"><div class="u-w7h"><b>7일 출석 선물</b><span>${gotN}/7 받음</span></div>
    <div class="u-w7r">${cells.slice(0, 7).map(box).join('')}</div>
    <p class="u-w7big">${ic('gift')}<span><b>7일째 큰 선물</b>${last.nr ? ` · 너랑 무료 ${last.nr}번` : ''}${last.tk ? ` · 하루 열기 ${last.tk}장` : ''} · 7일 연속이면 입문 운세 1편 무료</span></p></div>`;
}

/* ── 받기: 오늘의 할 일 칸 · 가이드 선물 ── */
export async function claim(X, id) {
  const D = done(X);
  const r = await X.A.call({ act: 'mission', id, today: id === 'game' ? D.todayGame : undefined });
  if (r && r.state) { MS.st = r.state; MS.at = Date.now(); }
  return r;
}
export function setState(st) { if (st) { MS.st = st; MS.at = Date.now(); } }
export const ready = id => !got(id);
