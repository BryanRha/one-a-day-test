/* 플립사이드 — 화면 · 손맛 · 흐름 (규칙은 안별 모듈: ① rules.js · ② rules2.js · ③ rules3.js)
   세 안이 화면 · 타일 · 손맛 · 소리를 같이 쓰고 규칙만 다르다(대표가 같은 손맛에서 규칙만 비교)
   화면: 처음(title · 안 고르기) → 판 고르기(select) → 게임(game) · 창(modal: 일시정지 · 결과 · 막힘 · 규칙 · 설정)
   주소 옵션: ?mode=1|2|3 안 · ?lv=N 바로 그 판 · ?fast=1 연출 빠르게(봇) · ?nosave=1 저장 안 함 · ?all=1 모든 판 열기 */
(function () {
  'use strict';
  const SND = window.SND;
  let FS = window.FS, LV = window.LEVELS;
  const Q = new URLSearchParams(location.search);
  const FAST = Q.get('fast') === '1', NOSAVE = Q.get('nosave') === '1';
  const SPD = FAST ? 0.12 : 1;
  const $ = id => document.getElementById(id);

  /* ---------- 그림 10종 · 다섯 짝 (시안 색 그대로) ---------- */
  const SYM = ['S', 'M', 'F', 'W', 'B', 'N', 'R', 'P', 'G', 'L'];
  const NAME = ['해', '달', '불', '물', '꽃', '눈', '새', '물고기', '새싹', '낙엽'];
  const COL = [['#f6b947', '#d4861c', '#a8650f'], ['#a596ec', '#6c5ac4', '#4a3c98'], ['#f2684a', '#c73b25', '#97291a'], ['#33bdb2', '#15867f', '#0d5f5a'],
    ['#f28fb0', '#c9577e', '#9a3d5e'], ['#94d8f2', '#4ea4d0', '#2f7aa3'], ['#c477d6', '#8b3ea2', '#64297a'], ['#5a88ec', '#2c52bb', '#1d398a'],
    ['#82cf6c', '#479a39', '#2f7126'], ['#d18a45', '#9b5520', '#6f3a12']];
  /* 받침 따라 조사(은/는 · 을/를 · 이/가) */
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? a : b; };
  const grad = f => `linear-gradient(165deg,${COL[f][0]},${COL[f][1]} 78%)`;
  const ico = (f, cls) => `<svg class="${cls || ''}"><use href="#i-${SYM[f]}"/></svg>`;
  const svg = (id, cls, st) => `<svg class="${cls || ''}" style="${st || ''}"><use href="#i-${id}"/></svg>`;
  /* 안 세 개 — 규칙 모듈 · 판 · 저장 키 · 장 · 한 줄 */
  const MODES = {
    1: { FS: window.FS, LV: window.LEVELS, key: 'flipside.v1', name: '뒤집기 모드', no: '①', line: '모든 타일에는 뒷면이 있다',
      ch: [{ from: 1, to: 3, name: '배우기', f: 0 }, { from: 4, to: 6, name: '익히기', f: 2 }, { from: 7, to: 10, name: '넓히기', f: 4 },
        { from: 11, to: 15, name: '본 게임', f: 6 }, { from: 16, to: 20, name: '다섯 짝', f: 8 }, { from: 21, to: 24, name: '장인', f: 9 }] },
    2: { FS: window.FS2, LV: window.LEVELS2, key: 'flipside.m2', name: '추리 모드', no: '②', line: '금실과 색으로 물음표를 읽는다',
      ch: [{ from: 1, to: 2, name: '배우기', f: 1 }, { from: 3, to: 4, name: '익히기', f: 3 }, { from: 5, to: 7, name: '넓히기', f: 5 }, { from: 8, to: 10, name: '본 게임', f: 7 }, { from: 11, to: 12, name: '명탐정', f: 9 }] },
    /* 본편 = 1막 '세 물가' 100판(levelsA · 판마다 eng: hand 손 rulesW · flip 뒤집기 rules.js · ded 추리 rules2) — 저장 flipside.a1 (11-30 재설계) */
    3: { FS: window.FSW, LV: window.LEVELSA, key: 'flipside.a1', name: '본편', no: '③', line: '세상의 뒷면을 맞추는 사람',
      ch: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(c => ({ from: c * 10 - 9, to: c * 10, name: c + '장', f: 0 })) },
  };
  /* 엔진: 판을 그리고 규칙을 쓰는 쪽(EM 1 뒤집기 · 2 추리 · 3 손) — MODE(진행 · 저장 쪽: 1 · 2 연습장 · 3 본편)와 따로
     본편은 판마다 lv.eng 으로 엔진을 바꾼다(한 입구) · 연습장은 EM = MODE */
  const ENGM = { hand: 3, flip: 1, ded: 2 }, ENGFS = { 1: window.FS, 2: window.FS2, 3: window.FSW };
  const W = window.WORLD, S1 = window.SCRIPT1 || {};
  let MODE = 1, EM = 1, CHAPTERS = MODES[1].ch;
  /* 1막 지역: 판 번호 → 군도 · 호수 · 온실 · 교차 */
  const regionOf = n => (n <= 30 ? 'isle' : n <= 60 ? 'lake' : n <= 90 ? 'green' : 'cross');
  function useEngine(em) {
    EM = em; FS = ENGFS[em];
    const reg = MODE === 3 && G && G.lv && G.lv.n && !G.lv.tut ? ' story r-' + (G.lv.daily ? 'isle' : regionOf(G.lv.n)) : MODE === 3 ? ' story' : '';
    $('app').className = 'm' + em + reg;
  }

  /* ---------- 저장 (기기에만) ---------- */
  /* SET = 'flipside.v1'(설정 + ① 진행 — ① 목업 때와 같은 꼴) · PROG = 지금 안의 진행(① 이면 SET 그 자체, ② · ③ 은 따로 키) */
  const SKEY = 'flipside.v1';
  let SET = { open: 1, stars: {}, best: {}, sound: 1, vib: 1, seen: {}, all: 0 };
  try { const raw = !NOSAVE && localStorage.getItem(SKEY); if (raw) SET = Object.assign(SET, JSON.parse(raw)); } catch (e) { /* 저장 못 읽으면 처음부터 */ }
  if (Q.get('all') === '1') SET.all = 1;
  const PROGS = { 1: SET };
  for (const m of [2, 3]) {
    PROGS[m] = { open: 1, stars: {}, best: {}, seen: {} };
    try {
      const raw = !NOSAVE && localStorage.getItem(MODES[m].key);
      if (raw) Object.assign(PROGS[m], JSON.parse(raw));
      else if (m === 3 && !NOSAVE) migrateA1();
    } catch (e) { /* 처음부터 */ }
  }
  /* 새 키 flipside.a1 이 없을 때 이어받기(first100.md · 옛 키는 지우지 않음)
     flipside.w1(군도 1~100): 판 1~30 은 같은 판 번호로 별 · 최고 기록 그대로 · 판 31~100 은 '불'(깬 판 수)로만 남겨 2막 군도 장에 넣음 · 세계 진행(w)은 그대로
     w1 도 없고 flipside.m3(예전 본편 28판)만 있으면: 예전 판 n → 새 판 MAP3[n](11-19 이어받기 규칙) 중 30 이하만 */
  function migrateA1() {
    const P = PROGS[3];
    let raw = localStorage.getItem('flipside.w1'), from = 'w1';
    if (!raw) { raw = localStorage.getItem('flipside.m3'); from = 'm3'; }
    if (!raw) return;
    const o = JSON.parse(raw);
    if (from === 'm3' && !o.v2) {
      const M = [0, 1, 2, 4, 6, 8, 10, 12, 14, 17, 20, 23, 26], st = {}, be = {};
      for (const k in o.stars || {}) if (M[k]) st[M[k]] = o.stars[k];
      for (const k in o.best || {}) if (M[k]) be[M[k]] = o.best[k];
      o.stars = st; o.best = be; o.open = o.stars[12] ? 27 : M[Math.min(12, o.open || 1)];
    }
    let fires = 0;
    for (const k in o.stars || {}) { const n = +k; if (n >= 1 && n <= 30) { P.stars[n] = o.stars[k]; if (o.best && o.best[k]) P.best[n] = o.best[k]; } else if (n > 30) fires++; }
    P.open = Math.max(1, Math.min(31, o.open || 1));
    P.w = o.w || null; P.carry = { from, fires2: fires }; P.seen = o.seen || {};
    if (P.w) { P.w.scene = {}; P.w.mech = {}; P.w.bag = {}; }
  }
  /* 세계 진행(여행 가방 · 배 일지 · 오늘의 물빛 · 보관 힌트 · 응원 선물 · 장면 본 것) — 같은 flipside.w1 안 */
  PROGS[3].w = Object.assign({ intro: 0, scene: {}, bag: {}, hints: 0, log: { n: 0, day: '', streak: 0, last: '' }, daily: { day: '', done: 0 }, fails: {}, help: { day: '', n: 0 }, mech: {}, cut: {}, card: {}, resume: {}, offers: {} }, PROGS[3].w || {});
  let PROG = SET;
  /* 처음 실행: 저장이 하나도 없으면 튜토리얼 → 본편 1판 · 이미 진행한 기기면 튜토리얼 건너뜀 */
  const hasProg = m => (PROGS[m].open || 1) > 1 || Object.keys(PROGS[m].stars || {}).length > 0;
  if (!SET.tut3 && (hasProg(1) || hasProg(2) || hasProg(3))) SET.tut3 = 1;
  /* 모드(① 뒤집기 · ② 추리)는 본편 5판을 깨면 함께 열림 — 두 모드를 같은 때 열어야 어느 쪽을 더 하나 비교가 공정 */
  const MODE_OPEN_AT = 5;
  const modeOpen = m => m === 3 || SET.all || !!(PROGS[3].stars || {})[MODE_OPEN_AT] || hasProg(m);

  /* ---------- 플레이 기록(기기에만 · 개인정보 없음 · 나중에 서버 지표로 옮길 수 있는 사건 꼴) ---------- */
  const STK = 'flipside.stats';
  let STATS = { v: 1, m: {}, ev: [] };
  try { const raw = !NOSAVE && localStorage.getItem(STK); if (raw) STATS = Object.assign(STATS, JSON.parse(raw)); } catch (e) { /* 처음부터 */ }
  for (const m of [1, 2, 3]) STATS.m[m] = Object.assign({ s: 0, c: 0, ms: 0, q: {} }, STATS.m[m] || {});
  const saveStats = () => { if (NOSAVE) return; try { localStorage.setItem(STK, JSON.stringify(STATS)); } catch (e) { /* 조용히 */ } };
  function stat(k, m, lv, ms, mv) {
    const r = STATS.m[m]; if (!r) return;
    if (k === 'start') r.s++;
    if (k === 'clear') { r.c++; r.ms += ms; }
    if (k === 'quit') { r.q[lv] = (r.q[lv] || 0) + 1; r.ms += ms; }
    STATS.ev.push({ t: Date.now(), k, m, lv, ms: Math.round(ms || 0), mv: mv || 0 }); if (STATS.ev.length > 500) STATS.ev.splice(0, STATS.ev.length - 500);
    saveStats();
  }
  /* 판을 끝내지 않고 떠나면(다시 시작 · 다른 판 · 처음 화면) '이탈' · 앱을 닫으면 다음 실행 때 */
  function statLeave() {
    if (!G || G.tut || G.ended || !G.t0) return;
    G.ended = 1; SET.cur = null; save();
    stat('quit', MODE, G.lv.n, (G.ms || 0) + (Date.now() - G.t0), G.s.moves);
    if (MODE === 3 && !G.lv.daily) track('stage_leave', { lv: G.lv.n, mode: modeOf(G.lv), trick: trickOf(G.lv), mv: G.s.moves, back: G.hist.length ? 0 : 1 });
  }
  /* 화면이 숨으면 그때까지 시간을 기록해 두고(다음 실행에 '이탈'로 셈) 돌아오면 다시 잼 */
  document.addEventListener('visibilitychange', () => {
    if (!G || G.tut || G.ended || !G.t0) return;
    if (document.hidden) { G.ms = (G.ms || 0) + (Date.now() - G.t0); G.t0 = 0; SET.cur = { m: MODE, lv: G.lv.n, ms: G.ms }; save(); }
    else G.t0 = Date.now();
  });
  /* 지난번에 판을 끝내지 않고 앱을 닫았으면 그 판을 '이탈'로 */
  if (SET.cur && SET.cur.m) { stat('quit', SET.cur.m, SET.cur.lv, Math.min(SET.cur.ms || 0, 3600000), 0); SET.cur = null; }
  const save = () => {
    if (NOSAVE) return;
    try { localStorage.setItem(SKEY, JSON.stringify(SET)); for (const m of [2, 3]) localStorage.setItem(MODES[m].key, JSON.stringify(PROGS[m])); } catch (e) { /* 저장 실패는 조용히 */ }
  };
  SND.set(SET.sound);
  const buzz = p => { if (SET.vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* 진동 없음 */ } };
  const isOpen = n => SET.all || (n <= PROG.open && (MODE !== 3 || gateOK(Math.ceil(n / 10))));
  function setMode(m) {
    m = MODES[m] ? +m : 1;
    MODE = m; LV = MODES[m].LV; CHAPTERS = MODES[m].ch; PROG = PROGS[m];
    if (m !== (SET.mode || 1)) { SET.mode = m; save(); }
    useEngine(m === 3 ? 3 : m);
  }

  /* ---------- 화면 맞추기: 폰은 꽉 · PC 는 가운데 판 + 양옆 ---------- */
  let SCALE = 1;
  function fit() {
    const W = innerWidth, H = innerHeight, app = $('app'), st = $('stage');
    const wide = W >= 900 && W / H > 1.15;
    const s = Math.min(W / 390, H / 844);
    SCALE = s;
    const L = (W - 390 * s) / 2, T = (H - 844 * s) / 2;
    app.style.transform = `translate(${L}px,${T}px) scale(${s})`;
    st.classList.toggle('wide', wide);
    if (wide) {
      const ss = Math.min(1, s * 1.05);
      $('side-l').style.transform = `translate(${Math.max(20, L - 360 * ss)}px,${T + 120 * s}px) scale(${ss})`;
      $('side-r').style.transform = `translate(${L + 390 * s + 60 * ss}px,${T + 120 * s}px) scale(${ss})`;
    }
  }
  addEventListener('resize', fit);

  /* ---------- 화면 바꾸기 ---------- */
  let SCR = '';
  function show(id) {
    if (typeof cancelDrag === 'function' && G) cancelDrag();
    if (id !== 'game') statLeave();
    /* 처음 화면 = 세계 지도(갈라진 세상) · 본편 판 고르기 = 군도 해도 */
    if (id === 'title') id = 'world';
    if (id === 'select' && MODE === 3) id = 'region';
    if (id === 'world' || id === 'region' || id === 'intro' || id === 'scene' || id === 'cut') setMode(3);
    if (id !== 'cut' && window.CUT) window.CUT.stop();
    SCR = id;
    for (const s of document.querySelectorAll('.scr')) s.classList.toggle('on', s.id === id);
    closeModal();
    if (id === 'world') drawWorld();
    if (id === 'region') drawRegion();
    if (id === 'select') drawSelect();
    drawSides();
  }

  /* ---------- 창 ---------- */
  function modal(html, top) {
    const m = $('modal'); m.innerHTML = `<div class="sheet" style="top:${top || 200}px">${html}</div>`; m.classList.add('on');
    return m;
  }
  function closeModal() { $('modal').classList.remove('on'); $('modal').innerHTML = ''; }
  $('modal').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    SND.init(); SND.play('ui');
    const a = b.dataset.a;
    if (a === 'resume') closeModal();
    else if (a === 'restart') { closeModal(); failMark(); if (G.lv.n) delete PW().resume[G.lv.n]; if (G.lv.daily) startLevelObj(G.lv); else startLevel(G.lv.n); }
    else if (a === 'select') { failMark(); show('select'); }
    else if (a === 'title') { failMark(); show('title'); }
    else if (a === 'next') nextAfterClear();
    else if (a === 'world') show('world');
    else if (a === 'rules') rulesSheet();
    else if (a === 'bagit') { const c = +b.dataset.c, it = W1.itemOf(c); $('bagtxt').innerHTML = PW().bag[c] ? `<b style="color:#ffe2a0">${it.name}${it.pair ? ' · 반쪽' : ''}</b><br>${it.desc}` : `${c}장을 마치면 들어와요`; }
    else if (a === 'practice') { const m = +b.dataset.m; if (!practiceOpen(m)) { SND.play('no'); toast(`본편 판 ${PRACTICE_AT[m]}을 깨면 열려요`); return; } closeModal(); track('practice_start', { mode: m === 3 ? 'hand' : m === 1 ? 'flip' : 'ded' }); if (m === 3) { startDaily(); return; } setMode(m); if (!PROG.seen.tut) startTutorial(m); else show('select'); }
    else if (a === 'daily') { closeModal(); startDaily(); }
    else if (a === 'practicego') { closeModal(); const m = EM === 3 ? 3 : EM; if (m === 3 || !practiceOpen(m)) { startDaily(); return; } setMode(m); track('practice_start', { mode: m === 1 ? 'flip' : 'ded', from: 'help' }); startLevel(Math.min(PROG.open, LV.length)); }
    else if (a === 'lgnext') { const q = G && G.guide; if (q && q.i < q.pages.length - 1) { lakeGuide(q.pages, G.guideAfter, q.i + 1); return; } closeModal(); const f = G && G.guideAfter; if (G) { G.guideAfter = null; G.guide = null; } f && f(); }
    else if (a === 'limitgo') { closeModal(); const f = G && G.limitAfter; if (G) G.limitAfter = null; f && f(); }
    else if (a === 'resumego') { closeModal(); resumeApply(); }
    else if (a === 'resumeno') { closeModal(); delete PW().resume[G.lv.n]; save(); }
    else if (a === 'lite') { SET.lite = SET.lite ? 0 : 1; save(); b.classList.toggle('on', !!SET.lite); }
    else if (a === 'storyagain') { closeModal(); PW().cut = {}; PW().card = {}; save(); showIntro(0); }
    else if (a === 'retry') { closeModal(); const n = PW().retry; PW().retry = 0; save(); setMode(3); startLevel(n || curLevel()); }
    else if (a === 'contad' || a === 'contgold') contBuy(a === 'contad');
    else if (a === 'contno') { closeModal(); G.contNo = 1; track('cont_decline', { lv: G.lv.n }); const k = G.softK || G.deadK || 1; G.softK = 0; if (MODE === 3 && !G.tut) deadSheet(k); else doUndo(true, k); }
    else if (a === 'toolsad' || a === 'toolsgold') toolsBuy(a === 'toolsad');
    else if (a === 'helptake') helpTake();
    else if (a === 'helpno') { closeModal(); track('help_decline', { lv: G.lv.n }); }
    else if (a === 'restart0') { closeModal(); failMark(); delete PW().resume[G.lv.n]; startLevel(G.lv.n); }
    else if (a === 'freeundo') { closeModal(); doUndo(true); }
    else if (a === 'stallhint') { closeModal(); doHint(); }
    else if (a === 'deadundo') { closeModal(); if (G.undo < 99) G.undo--; doUndo(true, +b.dataset.k || 1); }
    else if (a === 'undoad') { closeModal(); undoByAd(+b.dataset.k || 1); }
    else if (a === 'lobbygo') { closeModal(); if (window.OADBACK) window.OADBACK.exitToOAD(); }
    else if (a === 'sound') { SET.sound = SET.sound ? 0 : 1; SND.set(SET.sound); save(); b.classList.toggle('on', !!SET.sound); }
    else if (a === 'vib') { SET.vib = SET.vib ? 0 : 1; save(); b.classList.toggle('on', !!SET.vib); }
    else if (a === 'all') { SET.all = SET.all ? 0 : 1; save(); b.classList.toggle('on', !!SET.all); }
    else if (a === 'tapmove') { SET.tapMove = SET.tapMove ? 0 : 1; save(); b.classList.toggle('on', !!SET.tapMove); if (G) { G.sel = null; G.selHand = null; drawSel(); } }
    else if (a === 'close') closeModal();
    else if (a === 'tutagain') { closeModal(); PROGS[1].seen.tut = 0; PROGS[2].seen.tut = 0; save(); const m = SCR === 'game' && G && !G.tut ? MODE : 3; setMode(m); startTutorial(m); }
    else if (a === 'stats') statsSheet();
    else if (a === 'tutskip') { closeModal(); tutFinish(true); }
  });
  function settingsSheet(inGame) {
    modal(`<h2>설정</h2>
      <div style="margin-top:14px">
       <div class="tog ${SET.sound ? 'on' : ''}" data-a="sound">효과음<i></i></div>
       <div class="tog ${SET.vib ? 'on' : ''}" data-a="vib">진동<i></i></div>
       <div class="tog ${SET.tapMove ? 'on' : ''}" data-a="tapmove">탭으로 옮기기(눌러 고르고 눌러 놓기)<i></i></div>
       <div class="tog ${SET.lite ? 'on' : ''}" data-a="lite">가벼운 연출(컷씬 움직임 줄이기)<i></i></div>
       <div class="tog ${SET.all ? 'on' : ''}" data-a="all">모든 판 열기(시험용)<i></i></div>
      </div>
      <div class="btns">${inGame && G && !G.tut ? '<div class="bs" data-a="rules">이 판 규칙 보기</div>' : ''}<div class="two"><div class="bs" data-a="tutagain">튜토리얼 다시 보기</div><div class="bs" data-a="stats">플레이 기록</div></div><div class="bs" data-a="storyagain">이야기 처음부터 다시 보기</div><div class="bm" data-a="close">닫기</div></div><div style="text-align:center;font:700 10px/1 P;color:#5f7080;margin-top:10px">플립사이드 v${VER}</div>`, 190);
  }
  /* 규칙 한 줄(규칙 창 · 설정) — 얼음 · 건넴은 '마지막 한 번으로 다 맞춰도 클리어'를 안내 창 · 실패 창과 같은 말로(12-09 테스터 시트 14) */
  const RULE_NAME = { ice: '얼음 = 뒤집기 횟수', one: '자물쇠 짐', fog: '물안개', anchor: '닻 내린 섬', order: '출항 순서', rope: '밧줄 짐', soot: '짙은 그을음', beam: '빛 한 줄기', handoff: '건넴 = 손 뒤집기 횟수' };
  const LAST_OK = nm => `<b>마지막 ${nm}으로 다 맞춰도 클리어</b> · 다 쓴 뒤에도 옮기기는 돼요`;
  function ruleRow(k) {
    const L = G.lv, ic = k === 'ice' ? iceGem('on', 24) : k === 'one' ? `<span class="lgt one" style="width:32px;height:35px">${TK.one('f6')}${ONE_FR}</span>` : `<span class="rkdot m${EM}"></span>`;
    const txt = k === 'ice' ? `얼음 ${L.flips}개 = 뒤집기 ${L.flips}번까지 · ${LAST_OK('얼음')} · 되돌리면 돌아와요`
      : k === 'handoff' ? `손에서 뒤집기 ${L.flips}번까지 · ${LAST_OK('건넴')} · 되돌리면 돌아와요`
      : k === 'one' ? '쇠 띠 · 자물쇠 표가 있는 짐은 뒤집을 수 없고 옮기기만 돼요(밑에 깔려도 표가 보여요)'
      : trickText(k, L).rule;
    return `<div class="r rk" data-rk="${k}"><div class="ic" style="display:flex;align-items:center;justify-content:center">${ic}</div><div><b style="color:#ffe2a0">${RULE_NAME[k]}</b> — ${txt}</div></div>`;
  }
  function ruleBlock() {
    if (!(G && SCR === 'game' && MODE === 3 && !G.lv.tut)) return '';
    const ks = rulesIn().filter(k => k !== 'lake');
    return ks.length ? `<div class="rk0">이 판의 규칙</div>${ks.map(ruleRow).join('')}<div class="rk0 base">기본 규칙</div>` : '';
  }
  function rulesSheet() {
    const tile = (f, hid) => `<div class="t" style="position:absolute;left:0;top:0;transform:scale(.8);transform-origin:0 0"><div class="edge" style="background:${TK.edge(f, EM === 1 ? f ^ 1 : f, hid)}"></div><div class="box"><div class="fa">${faceHTML(f, hid)}</div></div></div>`;
    /* 이 판의 규칙(12-09 테스터 시트 15): 새 규칙 안내와 같은 목록(rulesIn) — 판 데이터의 '주 장치' 하나가 아니라 이 판에 있는 규칙 전부 · 맨 위에 */
    const rb = ruleBlock();
    if (EM === 2) {
      modal(`<h2>규칙 · ${MODE === 3 ? '유리 온실 · 추리' : '② 추리 정렬'}</h2><div class="rules">${rb}
        <div class="r"><div class="ic">${tile(0)}</div><div>줄 <b>끝 타일</b>을 <b>같은 그림 위</b>나 <b>빈 줄</b>에 놓아요 · 같은 그림으로 꽉 차면 닫혀요</div></div>
        <div class="r"><div class="ic">${tile(0, true)}</div><div><b>? 의 짝 색</b>은 짝 두 그림 중 하나(해·달, 불·물 …)</div></div>
        <div class="r"><div class="ic"><div class="rthread"></div></div><div>위아래가 <b>금실로 이어지면 같은 그림</b>, 이어지지 않으면 다른 그림</div></div>
        <div class="r"><div class="ic">${svg('check', '', 'width:30px;height:30px;margin:7px;color:#e2bf7a')}</div><div>같은 그림이 다 모이면 <b>? 가 섞여 있어도 닫혀요</b> — 읽은 대로면 ? 가 금빛으로 뒤집혀요 · 위 숫자는 숨은 장수</div></div>
        </div><div class="btns"><div class="bm" data-a="close">알겠어요</div></div>`, 130);
      return;
    }
    if (EM === 3) {
      const L = G && SCR === 'game' ? G.lv : null, ex = [];
      if (L && L.flips && MODE !== 3) ex.push(`<b>손 뒤집기</b> — 손의 타일을 톡 · 짝 그림으로(${L.flips}번)`);
      if (L && L.cap) ex.push('<b>부두 길이</b> — 줄마다 높이가 달라요(점 개수만큼)');
      if (L && /B/.test(L.cols.join(' '))) ex.push('<b>큰 짐(×2)</b> — 손 두 칸 · 같은 그림 두 장 몫');
      if (L && L.buoy) ex.push('<b>부표</b> — 아무 그림이나 한 장 맡기는 칸');
      if (L && L.fam) ex.push('<b>비친 색</b> — ? 의 색은 짝 두 그림 중 하나');
      modal(`<h2>규칙 · ${MODE === 3 && G && G.lv.n > 90 ? '1막 매듭 · 건넴' : '뒤집힌 군도'}</h2><div class="rules">${rb}${ex.length ? `<div class="r" style="display:block;text-align:left;color:#ffe2a0">이 판의 장치 · ${ex.join('<br>')}</div>` : ''}
        <div class="r"><div class="ic">${tile(0)}</div><div>줄 <b>끝 타일</b>을 <b>같은 그림 위</b>나 <b>빈 줄</b>에 놓아요</div></div>
        <div class="r"><div class="ic">${tile(3)}</div><div>집은 타일을 <b>아래 손(3칸)</b>에 맡길 수 있어요 · 손의 그림을 끌어 다시 내려놓아요</div></div>
        <div class="r"><div class="ic">${tile(4)}</div><div>손에 <b>같은 그림 3장</b>이 모이면 터져요 · 그 그림은 <b>남은 장수만</b> 한 줄에 모아도 닫혀요(타일에 '남은 n' · 줄 아래 'n장이면 닫힘')</div></div>
        <div class="r"><div class="ic">${tile(0, true)}</div><div>? 는 줄 끝에 드러날 때 열려요 · 손이 꽉 차면 막힐 수 있어요</div></div>
        </div><div class="btns"><div class="bm" data-a="close">알겠어요</div></div>`, 150);
      return;
    }
    modal(`<h2>규칙${MODE === 3 ? ' · 거울 호수 · 뒤집기' : ''}</h2><div class="rules">${rb}
      <div class="r"><div class="ic">${tile(0)}</div><div>줄 <b>끝 타일</b>을 집어 <b>같은 그림 위</b>나 <b>빈 줄</b>에 놓아요</div></div>
      <div class="r"><div class="ic">${tile(1)}</div><div>집은 타일을 <b>뒤집으면 짝 그림</b>이 돼요(한 수) · 모서리 원이 뒷면이에요</div></div>
      <div class="r"><div class="ic">${tile(4)}</div><div>한 줄이 <b>같은 그림으로 꽉 차면</b> 닫히고 빈 줄이 돼요</div></div>
      <div class="r"><div class="ic">${tile(0, true)}</div><div>줄이 닫히면 <b>양옆 줄의 ?</b>가 열려요</div></div>
      </div><div class="btns"><div class="bm" data-a="close">알겠어요</div></div>`, 150);
  }

  /* ---------- 처음 화면 ---------- */
  function bigTile(f, back, x, y, rot, sc, extra, spin, faHTML) {
    return `<div class="bigtile" style="left:${x}px;top:${y}px;transform:rotate(${rot}deg) scale(${sc});${extra || ''}">
      <div class="t top${spin ? ' tspin' : ''}" style="perspective:300px"><div class="shadow"></div><div class="edge" style="background:${TK.edge(f, back)}"></div>
      <div class="box" style="${spin ? 'animation:titlespin 4.2s cubic-bezier(.6,0,.3,1) infinite 1s' : ''}"><div class="sl" style="background:${TK.slab(f, back, 0, 1)}"></div><div class="sr" style="background:${TK.slab(f, back, 0, 0)}"></div>
      <div class="fa">${faHTML || faceHTML(f, 0, null, sc > 2)}</div><div class="fb">${faceHTML(back, 0, null, sc > 2)}</div></div></div></div>`;
  }
  /* 처음 화면(통합): 본편 이어 하기가 가장 크게 · 모드 2개 · 판 고르기 · 규칙 · 설정 */
  function drawTitle() {
    const P3 = PROGS[3], L3 = MODES[3].LV, n = Math.min(P3.open, L3.length), lv = L3[n - 1];
    let h = `<style>@keyframes titlespin{0%,35%{transform:rotateY(0)}50%,85%{transform:rotateY(180deg)}100%{transform:rotateY(360deg)}}</style>`;
    [[2, 30, 90, -14, 1.1, .25], [5, 300, 120, 12, 1.0, .22], [8, 40, 560, 10, 1.2, .2], [7, 300, 600, -10, 1.1, .22], [4, 320, 400, 8, .9, .18], [9, 20, 400, -8, .9, .18]]
      .forEach(([f, x, y, r, sc, o]) => { h += bigTile(f, f ^ 1, x, y, r, sc, `opacity:${o};filter:blur(1.5px)`); });
    h += `<div style="position:absolute;left:0;top:-36px;width:390px;height:400px;transform:scale(.86);transform-origin:50% 40%">`;
    h += bigTile(0, 1, 96, 216, -8, 2.6) + bigTile(1, 0, 186, 206, 8, 2.6, '', true);
    h += `<svg style="position:absolute;left:150px;top:180px;width:90px;height:40px;overflow:visible" viewBox="0 0 90 40"><path d="M6 34 C 20 4, 70 4, 84 30" fill="none" stroke="#e2bf7a" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="2 6"/><path d="M78 23l6 8 5-8" fill="none" stroke="#e2bf7a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
    h += `<div class="logo" style="top:368px"><div class="k goldtxt">플립사이드</div><div class="e">FLIPSIDE</div><div class="s">${MODES[3].line}</div></div>`;
    h += `<div class="bmain" data-t="go" style="top:540px;height:66px"><div class="a">${P3.open > 1 ? '이어서 하기' : '시작하기'}</div><div class="b">본편 STAGE ${n} · ${lv.name}</div></div>`;
    h += `<div class="mcards">${[1, 2].map(m => { const open = modeOpen(m), P = PROGS[m]; let st = 0; for (const k in P.stars) st += P.stars[k];
      return `<div class="mcard${open ? '' : ' lock'}" data-t="mode" data-m="${m}"><div class="mt">${open ? '' : svg('lock', 'lk')}${MODES[m].name}</div><div class="ml">${open ? MODES[m].line : `본편 ${MODE_OPEN_AT}판을 깨면 열려요`}</div>${open ? `<div class="ms">${svg('star')}${st} / ${MODES[m].LV.length * 3}</div>` : ''}</div>`; }).join('')}</div>`;
    h += `<div class="bsub" data-t="select" style="left:28px;width:160px;top:740px">본편 판 고르기</div>
      <div class="bsub" data-t="rules" style="right:28px;width:160px;top:740px">규칙 보기</div>
      <div class="btn" data-t="gear" style="right:14px;top:16px">${svg('gear')}</div>`;
    $('title').innerHTML = h;
  }
  $('title').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    SND.init(); SND.play('ui');
    const a = b.dataset.t;
    if (a === 'go') { setMode(3); startLevel(Math.min(PROG.open, LV.length)); }
    else if (a === 'select') { setMode(3); show('select'); }
    else if (a === 'rules') rulesSheet();
    else if (a === 'gear') settingsSheet();
    else if (a === 'mode') {
      const m = +b.dataset.m;
      if (!modeOpen(m)) { SND.play('no'); shakeEl(b); toast(`본편 ${MODE_OPEN_AT}판을 깨면 열려요 · 먼저 손맛을 익혀요`); return; }
      setMode(m);
      if (!PROG.seen.tut) startTutorial(m); else show('select');
    }
  });

  /* ================= 갈라진 세상: 세계 지도 · 군도 해도 · 프롤로그 · 장면 · 오늘의 물빛 · 배 일지 · 여행 가방 ================= */
  const P3 = () => PROGS[3], PW = () => PROGS[3].w;
  const chOf = n => Math.ceil(n / 10);
  const pad2 = x => String(x).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
  /* 1막은 한 줄 길(앞 장을 깨면 다음 장) — 예전 UNLOCK_TEMP(섞임 장 임시 열림)는 1막 길에서 필요 없어 지움 */
  const gateOK = () => true;
  const litCount = () => Object.keys(P3().stars).filter(k => +k >= 1 && +k <= 100).length;
  const starCount = () => { let t = 0; for (const k in P3().stars) t += P3().stars[k]; return t; };
  const curLevel = () => Math.min(P3().open, window.LEVELSA.length);
  /* 배 일지는 판 10 뒤(사업 11-30 요청 9) */
  const logOpen = () => !!P3().stars[10] || SET.all;
  const isBoss = lv => !!(lv && lv.boss);
  const par3 = L => (MODE === 3 && !L.tut ? L.par + Math.max(1, Math.ceil(L.par * 0.1)) : L.par);
  const addHints = k => { PW().hints = Math.min(9, (PW().hints || 0) + k); };
  function chapterState(c) {
    const P = P3(), from = c * 10 - 9;
    if (c > 10) return { n: c, open: from <= P.open, done: 0, soon: 1, boss: c === 12 };
    let done = 0, st = 0; for (let n = from; n < from + 10; n++) if (P.stars[n]) { done++; st += P.stars[n]; }
    return { n: c, open: (SET.all || from <= P.open) && gateOK(c), done, stars: st, boss: c === 3 || c === 6 || c === 9 || c === 10 };
  }
  const W1 = window.WORLD1;
  /* 장 이름은 지역 안 번호(시안: '거울 호수 · 2장') — 교차 = 군도 4장 */
  const chLab = c => (c <= 3 ? c : c <= 6 ? c - 3 : c <= 9 ? c - 6 : 4) + '장';
  /* 지역 판 범위 · 다음 지역까지 남은 판(지도 '호수까지 n판') */
  const REGN = { isle: [1, 30], lake: [31, 60], green: [61, 90], cross: [91, 100] };
  const doneIn = (a, b) => { let d = 0; for (let n = a; n <= b; n++) if (P3().stars[n]) d++; return d; };
  function drawWorld() {
    const P = P3(), n = curLevel(), lv = window.LEVELSA[n - 1], c = chOf(n), reg = regionOf(n), R = W1.REG[reg];
    const allDone = !!P.stars[100], dd = PW().daily, L = PW().log;
    const chs = [null]; for (let k = 1; k <= 10; k++) chs.push(chapterState(k));
    const left = (from) => Math.max(0, from - n);
    const lockText = { lake: `호수까지 ${left(31)}판`, green: `온실까지 ${left(61)}판`, cross: `매듭까지 ${left(91)}판` };
    const tk = lv.lock ? '닻 내린 섬' : lv.order ? '출항 순서' : lv.flips && lv.eng === 'flip' ? `얼음 수면 · 뒤집기 ${lv.flips}번만` : lv.fog ? '물안개' : /s( |$)/.test(lv.cols.join(' ')) && lv.eng === 'ded' ? '짙은 그을음' : /l( |$)/.test(lv.cols.join(' ')) && lv.eng === 'ded' ? '빛 한 줄기' : lv.flips ? `건넴 · ${lv.flips}번` : W1.CH[c].mech;
    const o = {
      lit: litCount(), total: 100, bar: [doneIn(1, 30) + doneIn(91, 100), doneIn(31, 60), doneIn(61, 90)],
      chips: { hand: doneIn(1, 30) >= 30, flip: doneIn(31, 60) >= 30, ded: doneIn(61, 90) >= 30 }, ch: chs, cur: allDone ? 0 : c, lockText,
      card: allDone ? { kicker: '1막 세 물가 · 완주', name: '먼 등대에 불이 켜졌다', sub: `${W.star(1)} 별 ${starCount()} / 300 · 2막은 준비 중`, btn: '해도', col: '#e9c47c' }
        : { kicker: `${reg === 'cross' ? '1막 매듭 · 군도 4장' : R.name + ' · ' + chLab(c)} · 판 ${n}`, name: lv.name, sub: tk, btn: P.open > 1 ? '이어서' : '출항', col: R.col },
      daily: { sub: dd.day === dayKey() && dd.done ? '오늘 완료' : '맑음 · 군도', done: dd.day === dayKey() && dd.done },
      log: { open: logOpen(), stamps: L.n ? ((L.n - 1) % 7) + 1 : 0, sub: L.streak >= 2 ? `${L.streak}일 연속` : `도장 ${L.n}` },
      bag: Object.keys(PW().bag).length, practice: [1, 2, 3].filter(m => practiceOpen(m)).length,
      lobby: !!(window.OADBACK && window.OADBACK.inOAD) || Q.get('oadtest') === '1' || Q.get('lobby') === '1',
    };
    $('world').innerHTML = W1.routeMap(o);
    if (!G || !G.mapSeen) track('map_open', { lit: o.lit });
  }
  /* 연습장: 그 방식을 처음 배운 순간 열림(손 판 10 · 뒤집기 판 40 · 추리 판 70 — play.md) · 손 연습장 = 오늘의 물빛 판 모음 대신 예전 손 판(levelsW) */
  const PRACTICE_AT = { 3: 10, 1: 40, 2: 70 };
  const practiceOpen = m => SET.all || !!P3().stars[PRACTICE_AT[m]] || (m !== 3 && hasProg(m));
  let REG_SEL = 0;
  function drawRegion(sel) {
    if (sel) REG_SEL = sel;
    if (!REG_SEL) REG_SEL = Math.min(10, chOf(curLevel()));
    const chapters = [null]; for (let c = 1; c <= 10; c++) chapters.push(chapterState(c));
    const c = REG_SEL, lv = [], reg = W1.regOfCh(c), [a, b] = REGN[reg];
    for (let n = c * 10 - 9; n <= c * 10; n++) { const L = window.LEVELSA[n - 1], open = isOpen(n); lv.push({ n, open, stars: P3().stars[n] || 0, next: n === P3().open && !P3().stars[n], boss: !!L.boss, rest: !!L.rest }); }
    $('region').innerHTML = W1.regionMap({ reg, chapters, sel: c, lv, lit: litCount(), regLit: doneIn(a, b), replay: !!PW().scene[c] });
  }
  /* 프롤로그(처음 한 번 · 언제든 건너뛰기) */
  let INTRO_I = 0;
  /* 프롤로그 = 컷씬 CS-00 → 튜토리얼(마지막 컷의 안내 카드에서 바로 이어짐) */
  function showIntro(i) { INTRO_I = i || 0; playCut('CS-00', introDone, { from: INTRO_I }); }
  function introDone() {
    PW().intro = 1; save();
    if (!SET.tut3) startTutorial(3); else { setMode(3); startLevel(curLevel()); }
  }
  /* ---------- 컷씬(cutscene.js) · 새 방식 카드 ----------
     판 30 · 60 · 90 · 100 끝(장 끝 장면 뒤) = CS-01 · 03 · 05 · 10 / 판 31 · 61 앞 = CS-02 · 04(끝에 새 방식 카드) / 판 91 앞 = 교차 카드 / 처음 실행 = CS-00
     한 번 본 컷씬은 다시 안 나옴(해도 › 장 끝 장면 다시 보기 · 설정 › 이야기 다시 보기) · 전면 광고는 컷씬 앞뒤에 부르지 않음 */
  const CUT_AFTER = { 30: 'CS-01', 60: 'CS-03', 90: 'CS-05', 100: 'CS-10' }, CUT_BEFORE = { 31: ['CS-02', 'lake'], 61: ['CS-04', 'green'], 91: [null, 'cross'] };
  function playCut(id, after, opt) {
    opt = opt || {};
    show('cut'); SC = null;
    track('cut_view', { id, replay: opt.replay ? 1 : 0 });
    window.CUT.play($('cut'), id, Object.assign({ lite: SET.lite, done: (skipped) => { PW().cut[id] = 1; save(); if (skipped) track('cut_skip', { id }); after && after(); } }, opt));
  }
  function modeCardScreen(kind, after) {
    show('cut'); $('cut').innerHTML = `<div class="abs" style="inset:0;background:radial-gradient(90% 60% at 50% 40%,#1b2833,#0a1015 75%)"></div><div class="abs" style="left:24px;right:24px;top:300px">${W1.modeCard(kind, false)}</div>`;
    CARD_AFTER = after; PW().card[kind] = 1; save(); track('mode_enter', { mode: kind });
  }
  let CARD_AFTER = null;
  /* 판 31 · 61 · 91 처음 들어갈 때: 컷씬(+ 카드) 먼저 */
  function preLevel(n, go) {
    const b = CUT_BEFORE[n]; if (MODE !== 3 || !b || PW().card[b[1]] || FAST_SKIPCUT) return go();
    if (b[0] && !PW().cut[b[0]]) playCut(b[0], () => modeCardScreen(b[1], go), { card: b[1] }); else modeCardScreen(b[1], go);
  }
  const FAST_SKIPCUT = Q.get('nocut') === '1';
  /* 장 끝 장면 · 중간 사건: 컷을 넘기고 끝나면 after() */
  let SC = null;
  function showScene(ch, after, reward, btn, item) {
    SC = { ch, k: 0, after, reward, btn, item };
    show('scene'); drawScene();
  }
  function drawScene() { $('scene').innerHTML = W1.scene(SC.ch, { reward: SC.reward, btn: SC.btn, item: SC.item, lite: SET.lite }); }
  function sceneNext() {
    if (!SC) return;
    const a = SC.after; SC = null; a ? a() : show('region');
  }
  /* 장 보상(10판마다): 여행 가방 1 + 보관 힌트 1 + 짧은 장면 — 한 번만 */
  function chapterReward(ch, after) {
    const W0 = PW(), first = !W0.scene[ch];
    const big = ch === 3 || ch === 6 || ch === 9 || ch === 10;
    if (first) { W0.scene[ch] = 1; W0.bag[ch] = 1; addHints(1); if (big) addHints(2); save(); track('chapter_clear', { ch }); }
    const it = W1.itemOf(ch);
    const reward = first ? `여행 가방 · ${it.name} · 보관 힌트 +${big ? 3 : 1}` : '';
    /* 판 100 짝 물건은 반쪽만(나머지는 2막 — 사업 요청 10) */
    showScene(ch, () => { const id = CUT_AFTER[ch * 10]; if (id && (!PW().cut[id] || !first) && first) playCut(id, after); else after(); }, reward, ch === 10 ? '세계 지도로' : '다음', first ? (it.pair ? it.desc + ' 나머지 반쪽은 2막에서 찾아요.' : it.desc) : '');
  }
  /* 오늘의 물빛: 열린 장의 판 하나를 날마다 다른 모습으로(줄 순서 · 그림 바꿈 — 구조가 같아 풀림 · 운 0 그대로) · 600 밖 */
  function hashStr(t) { let h = 2166136261; for (const ch of t) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function dailyLevel(day) {
    const seed = hashStr('flip' + (day || dayKey()));
    const maxCh = Math.max(1, Math.min(3, chOf(Math.max(1, P3().open - 1))));
    const pool = window.LEVELSA.filter(l => l.daily5 && l.ch <= maxCh);
    return Object.assign(FSW_.dailyFrom(pool[seed % pool.length], seed), { name: '오늘의 물빛 · 맑음' });
  }
  const FSW_ = window.FSW;
  function startDaily() { setMode(3); startLevelObj(dailyLevel()); }
  /* 배 일지: 그날 처음 깬 판에 도장 하나(누적 · 끊겨도 그대로) · 3일 연속이면 '순풍' 보관 힌트 +1 — 30판을 지나면 열림 */
  const LOGR = [null, ['보관 힌트 1', 1], ['도장 그림', 0], ['보관 힌트 1', 1], ['도장 그림', 0], ['보관 힌트 2', 2], ['도장 그림', 0], ['배 꾸미기', 0]];
  function stampLog() {
    if (!logOpen()) return '';
    const L = PW().log, d = dayKey();
    if (L.day === d) return '';
    L.streak = L.last === yesterday() ? L.streak + 1 : 1; L.last = d; L.day = d; L.n++;
    const pos = ((L.n - 1) % 7) + 1, r = LOGR[pos];
    let msg = `배 일지 도장 ${pos}/7`;
    if (pos === 7) { if (L.n <= 56) { PW().deco = (PW().deco || 0) + 1; msg += ' · 배 꾸미기 하나'; } else { addHints(3); msg += ' · 보관 힌트 +3'; } }
    else if (r[1]) { addHints(r[1]); msg += ` · ${r[0]}`; }
    if (L.streak >= 3 && L.streak % 3 === 0) { addHints(1); msg += ' · 순풍 +1'; }
    save(); track('logbook_stamp', { n: L.n, streak: L.streak });
    return msg;
  }
  function logSheet() {
    const L = PW().log;
    if (!logOpen()) { toast('판 10을 지나면 배 일지를 받아요'); return; }
    const pos = L.n ? ((L.n - 1) % 7) + 1 : 0;
    const cells = LOGR.slice(1).map((r, i) => `<div class="lc${i < pos ? ' on' : ''}">${i + 1}<span>${r[0].replace('보관 ', '').replace(' 그림', '')}</span></div>`).join('');
    modal(`<h2>배 일지</h2><p>그날 판 하나를 깨면 도장 하나 · 하루 빠져도 쌓인 도장은 그대로예요<br>3일 연속이면 순풍 — 보관 힌트 +1</p>
      <div class="logrow">${cells}</div><p style="font-size:12px">모은 도장 ${L.n}개 · 연속 ${L.streak}일 · 보관 힌트 ${PW().hints}/9 · 배 꾸미기 ${PW().deco || 0}</p>
      <div class="btns"><div class="bm" data-a="close">닫기</div></div>`, 190);
  }
  function bagSheet() {
    const B = PW().bag;
    const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(c => `<div class="it${B[c] ? '' : ' off'}" data-a="bagit" data-c="${c}">${W.tile(B[c] ? W1.CH[c].f : -1, 0, 0, 34, 'position:relative')}</div>`).join('');
    modal(`<h2>여행 가방</h2><p>장을 마칠 때마다 하나씩 · ${Object.keys(B).length} / 10</p><div class="bag">${items}</div><div class="bagtxt" id="bagtxt">물건을 눌러 보세요</div>
      <div class="btns"><div class="bm" data-a="close">닫기</div></div>`, 170);
  }
  /* 연습장: 방식마다 따로 쌓이는 판(손 = 오늘의 물빛 · 뒤집기 ① 24판 · 추리 ② 12판) — 그 방식을 처음 배운 판을 깨면 열림 */
  function practiceSheet() {
    const nm = { 3: '손 · 오늘의 물빛', 1: '뒤집기 연습장', 2: '추리 연습장' }, line = { 3: '날마다 바뀌는 손 판 하나', 1: MODES[1].line, 2: '금실과 짝 색으로 물음표를 읽는다' };
    const card = m => { const open = practiceOpen(m), P = PROGS[m]; let st = 0; if (m !== 3) for (const k in P.stars) st += P.stars[k];
      return `<div class="bs" data-a="practice" data-m="${m}" style="height:60px;flex-direction:column;gap:4px">${open ? '' : svg('lock', '', 'width:14px;height:14px;display:inline-block')}${nm[m]}<small style="font:700 11.5px/1 P;color:#9fb0bd">${open ? (m === 3 ? line[m] : `${line[m]} · 별 ${st} / ${MODES[m].LV.length * 3}`) : `본편 판 ${PRACTICE_AT[m]}을 깨면 열려요`}</small></div>`; };
    modal(`<h2>연습장</h2><p>본편과 따로 쌓여요 · 막힌 판이 있으면 여기서 손을 풀어요</p><div class="btns">${card(3)}${card(1)}${card(2)}<div class="bm" data-a="close">닫기</div></div>`, 170);
  }
  function worldTap(e) {
    const b = e.target.closest('[data-w]'); if (!b) return;
    SND.init(); SND.play('ui');
    const a = b.dataset.w;
    if (a === 'go') { if (P3().stars[100]) { drawRegion(10); show('region'); return; } setMode(3); startLevel(curLevel()); }
    else if (a === 'region') { const r = b.dataset.r, R = W1.REG[r], c = R.chs[0]; if (!chapterState(c).open) { SND.play('no'); shakeEl(b); toast(`${R.name} · ${b.querySelector('span:last-child') ? '' : ''}앞 지역을 마치면 열려요`); return; } let k = R.chs[0]; for (const x of R.chs) if (chapterState(x).open) k = x; drawRegion(k); show('region'); }
    else if (a === 'lockR') toast(b.dataset.r === 'tide' ? '물때 해협은 2막에서 열려요' : '이음매 등대는 3막에서 열려요');
    else if (a === 'replay') { const c = +b.dataset.c; showScene(c, () => { const id = CUT_AFTER[c * 10]; if (id && PW().cut[id]) playCut(id, () => { drawRegion(c); show('region'); }, { replay: 1 }); else { drawRegion(c); show('region'); } }, '', '해도로'); }
    else if (a === 'cardgo') { const f = CARD_AFTER; CARD_AFTER = null; if (f) f(); else show('world'); }
    else if (a === 'daily') { const d = PW().daily; if (d.day === dayKey() && d.done) toast('오늘의 물빛은 다 깼어요 · 다시 하기는 언제나 무료'); startDaily(); }
    else if (a === 'log') logSheet();
    else if (a === 'bag') bagSheet();
    else if (a === 'glass') toast('유리 세트 1 / 10 · 지역을 마치면 새 유리가 열려요');
    else if (a === 'practice') practiceSheet(b.dataset.k);
    else if (a === 'settings') settingsSheet();
    else if (a === 'lobby') { if (window.OADBACK && window.OADBACK.inOAD) window.OADBACK.exitToOAD(); else toast('원어데이 앱에서 열면 로비로 돌아가요'); }
    else if (a === 'world') show('world');
    else if (a === 'rules') rulesSheet();
    else if (a === 'chap') { const c = +b.dataset.c, C = chapterState(c); if (!C.open) { SND.play('no'); shakeEl(b); toast('앞 장을 마치면 열려요'); return; } drawRegion(c); if (SCR !== 'region') show('region'); }
    else if (a === 'lv') { const n = +b.dataset.n; if (!isOpen(n)) { SND.play('no'); shakeEl(b); toast('앞 판을 깨면 열려요'); return; } setMode(3); startLevel(n); }
    else if (a === 'chgo') { const c = REG_SEL, from = c * 10 - 9, C = chapterState(c); if (!C.open) { SND.play('no'); toast('앞 장을 마치면 열려요'); return; } let n = from; while (n < c * 10 && P3().stars[n]) n++; if (!isOpen(n)) n = from; setMode(3); startLevel(n); }
    else if (a === 'scenenext' || a === 'sceneskip') sceneNext();
  }
  for (const id of ['world', 'region', 'intro', 'scene', 'cut']) $(id).addEventListener('click', worldTap);
  const track = (name, p) => { try { if (window.OADBM) window.OADBM.track(name, p || {}); else (window.__tracks || (window.__tracks = [])).push({ name, p: p || {} }); } catch (e) { /* 기록 실패는 조용히 */ } };

  /* ---------- 판 고르기 ---------- */
  function drawSelect() {
    let total = 0; for (const k in PROG.stars) total += PROG.stars[k];
    let h = `<div class="btn" data-l="back" style="left:14px;top:16px">${svg('back')}</div>
      <div class="hd">${MODE === 3 ? '본편' : MODES[MODE].name}</div><div class="sub">${MODE === 3 ? MODES[3].line : MODES[MODE].line} · 별 ${total} / ${LV.length * 3}</div><div class="grid">`;
    for (const ch of CHAPTERS) {
      h += `<div class="chap">${mini(ch.f)}${ch.name} · ${ch.from}–${ch.to}</div><div class="row">`;
      for (let n = ch.from; n <= ch.to; n++) {
        const open = isOpen(n), st = PROG.stars[n] || 0, next = n === PROG.open && !st;
        h += `<div class="lv${open ? '' : ' lock'}${next ? ' next' : ''}" data-l="${n}" style="background-image:url(${TK.url(open ? 'p' + ch.f : 'ph')})">
          <div class="no">${open ? n : '?'}</div>${open ? `<div class="st">${[0, 1, 2].map(i => svg('star', i < st ? 'on' : '')).join('')}</div>` : ''}</div>`;
      }
      h += `</div>`;
    }
    $('select').innerHTML = h + `</div>`;
  }
  $('select').addEventListener('click', e => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    SND.init();
    if (b.dataset.l === 'back') { SND.play('ui'); show('title'); return; }
    const n = +b.dataset.l;
    if (!isOpen(n)) { SND.play('no'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); toast('앞 판을 깨면 열려요'); return; }
    SND.play('ui'); startLevel(n);
  });

  /* ---------- PC 양옆 ---------- */
  function drawSides() {
    const used = G && SCR === 'game' ? (EM === 1 ? G.lv.pairs : EM === 2 ? G.lv.faces.length / 2 : 5) : 5;
    const pr = [0, 2, 4, 6, 8].map((f, i) => `<div class="pr${i < used ? '' : ' off'}">${mini(f)}${svg(EM === 1 ? 'flip' : 'pencil', 'ar')}${mini(f + 1)}<span>${NAME[f]} · ${NAME[f + 1]}</span></div>`).join('');
    const sideHead = `<div class="t1 goldtxt">플립사이드</div><div class="t2">FLIPSIDE${MODE === 1 ? '' : ' · ' + MODES[MODE].no + ' ' + MODES[MODE].name}</div>`;
    if (EM === 3) {
      const fl = G && SCR === 'game' ? G.lv.faces : [0, 3, 4, 7, 8, 2, 5, 6, 1, 9];
      $('side-l').innerHTML = sideHead + `<div class="h" style="margin-top:46px">이 판의 그림</div>` + fl.map(f => `<div class="pr">${mini(f)}<span>${NAME[f]}</span></div>`).join('');
    } else $('side-l').innerHTML = sideHead + `<div class="h" style="margin-top:46px">${EM === 1 ? '짝 표' : '집안(? 의 색) 표'}</div>${pr}`;
    const key = (k, t) => `<div class="key"><span>${k}</span><span>${t}</span></div>`;
    let info = '';
    if (G && SCR === 'game') {
      const L = G.lv, n = G.s.cols.length, e = L.cols.filter(c => !c).length;
      const kinds = EM === 1 ? `짝 ${L.pairs}쌍` : `그림 ${L.faces.length}종`;
      const extra = EM === 1 ? (L.flips ? '뒤집기 ' + L.flips + '번까지' : '뒤집기 제한 없음') : EM === 2 ? '단서: 집안 색 + 금실' : '손 3칸';
      info = `<div class="h">이 판</div><div class="info">STAGE ${L.n} · ${L.name}<br>${kinds} · 줄 ${n} · 빈 줄 ${e} · 높이 ${L.H}<br>${extra} · 되돌리기 ${G.undo}<br>별 3개: ${par3(L)}수 이하</div>`;
    }
    const keys = EM === 1 ? key('끌기', '줄 끝 타일 옮기기(점선 줄 = 뒤집고 놓기)') + key('클릭', '끝 타일 뒤집기 · 우클릭도') + key('Space', '끄는 중 뒤집기')
      : EM === 2 ? key('끌기', '줄 끝 타일 옮기기')
        : key('끌기', '줄 끝 타일 옮기기 · 아래 손으로 내리기') + key('클릭', '끝 타일을 손에 맡기기');
    $('side-r').innerHTML = `<div class="h" style="margin-top:0">조작</div>${keys}${key('Z', '되돌리기')}${key('H', '힌트')}${key('Esc', '내려놓기 · 일시정지')}${info}`;
  }

  /* ---------- 타일 그림 ---------- */
  /* 타일 앞면 = 구운 젤리 유리 그림(tiles.js) · 끝 타일용과 묻힌 타일용 두 장을 두고 CSS 가 하나만 보임 · big = 처음 화면 큰 타일 */
  function faceHTML(f, hid, memo, big, tf) {
    /* 빛 한 줄기: 빛이 든 '?' 는 그림이 비침 · 짙은 그을음: 짝 색도 안 보이는 숯빛 '?' */
    if (hid && tf && tf.includes('l') && f >= 0) return `<div class="face tk">${TK.faceImgs(f)}<div class="litq">?</div></div>`;
    if (hid && tf && tf.includes('s')) return `<div class="face tk">${TK.faceImgs(-2)}</div>`;
    if (hid && (EM === 2 || (EM === 3 && G && G.lv && G.lv.fam) || (EM === 1 && G && G.lv && G.lv.fog)) && f >= 0) {
      return `<div class="face tk">${TK.faceImgs(-1, f & ~1)}${memo != null ? `<div class="memo" style="background:${grad(memo)}">${ico(memo)}</div>` : ''}</div>`;
    }
    if (hid) return `<div class="face tk">${TK.faceImgs(-1)}</div>`;
    return `<div class="face tk">${TK.faceImgs(f, null, big)}</div>`;
  }
  /* 작은 그림 타일(짝 표 · 장 머리 · 뒤집기 단추) */
  const mini = (f, cls) => `<div class="mini tkm${cls ? ' ' + cls : ''}">${TK.one('f' + f)}</div>`;

  /* 판 버전(설정 창 아래 · 봇 기록) — 12-05 v0.7.3 테스터 2차 반영 */
  const VER = '0.7.5';
  /* ================= 게임 ================= */
  let G = null;
  const EL = new Map(); /* 타일 id → 요소 */
  const DYING = new Map(); /* 닫혀서 사라지는 중인 타일 요소 */
  const PENDING = new Set(); /* 상태로는 열렸지만 공개 연출 전인 타일 */
  let TOOLY = 716;
  const AREA = { top: 176, bot: 640 };
  /* 본편 판 아래 영역(play.md 2절 · 시안 play_lake_ice · trick_order_first)
     손: 손 3칸(판 아래) · 출항 깃발 띠(판 위) / 뒤집기(호수): 수면 띠(끝 타일의 짝이 물에 비침) + 큰 뒤집기 단추 · 얼음 결정(판 위) / 추리(온실): 남은 장수 띠(판 아래)
     연습장 ① ② 는 예전 배치 그대로 */
  const LAKE = { reflY: 516, capY: 598, toolY: 640 };
  const STORY = () => MODE === 3 && G && G.lv && !G.lv.tut;
  const ICE_GAP_TOP = 148; /* 얼음 결정 줄 아래(96 + 46) + 6px — 판 테두리가 이보다 위로 못 올라옴 */
  const areaTop = () => { if (EM === 3) return G && G.lv.order ? 150 : 124; if (STORY()) return EM === 1 && G.lv.flips ? 132 : 110; return AREA.top; };
  const areaBot = () => { if (EM === 3) return HAND.y - 30; if (STORY()) return EM === 1 ? LAKE.reflY - 10 : 562; return AREA.bot; };
  /* 판 이벤트 칸(사업 4-2): 방식 · 트릭 */
  const modeOf = lv => (lv.eng || (EM === 1 ? 'flip' : EM === 2 ? 'ded' : 'hand')) + (lv.eng === 'hand' && lv.flips ? '+' : '');
  const trickOf = lv => !lv ? '' : lv.lock ? 'anchor' : lv.order ? 'order' : lv.eng === 'flip' && lv.flips ? 'ice' : lv.fog ? 'fog' : lv.eng === 'hand' && lv.flips ? 'handoff' : lv.eng === 'ded' && /l( |$)/.test(lv.cols.join(' ')) ? 'beam' : lv.eng === 'ded' && /s( |$)/.test(lv.cols.join(' ')) ? 'soot' : lv.eng === 'flip' && /o( |$)/.test(lv.cols.join(' ')) ? 'one' : /~/.test(lv.cols.join(' ')) ? 'rope' : '';
  const TRICK0 = { anchor: ['닻 내린 섬', '장부지기', '배 {n}척이 떠나기 전엔 닻 줄에서 꺼내지도 놓지도 못해요.'], order: ['출항 순서', '장부지기', '다 모인 줄은 깃발 차례가 올 때까지 그 자리에서 기다려요.'],
    ice: ['얼음 수면', '등불지기', '이 판의 뒤집기는 {n}번까지예요. 아껴서 건너요.'], fog: ['물안개', '', '‘?’에 짝 색만 보여요. 뒤집어서 원하는 면으로 써요.'], soot: ['짙은 그을음', '정원사', '짙은 ‘?’는 색도 안 보여요. 납선과 남은 장수로 읽어요.'],
    beam: ['빛 한 줄기', '정원사', '빛이 든 줄은 ‘?’가 다 보여요. 거기서부터 읽어요.'], handoff: ['건넴', '등불지기', '손에 든 짐을 눌러 짝으로 뒤집어요. 이 판은 {n}번까지.'],
    one: ['자물쇠 짐', '', '쇠 띠 · 자물쇠 표가 있는 짐은 뒤집을 수 없어요. 옮기기만 돼요.'], rope: ['밧줄 짐', '장부지기', '밧줄로 묶인 두 짐은 함께 옮겨요. 손에 실으면 풀려요.'] };
  /* 트릭 글: 작가 글(SCRIPT1.tricks) → 없으면 뼈대 · {n} 은 판 숫자(닻 = 척 수 · 얼음 · 건넴 = 횟수) */
  function trickText(k, lv) {
    const t = (S1.tricks || {})[k] || {}, z = TRICK0[k] || ['', '', ''];
    const n = k === 'anchor' ? (lv.lock ? lv.lock[0][1] : 2) : lv.flips || '';
    const fillN = x => String(x || '').replace(/\{n\}/g, n);
    return { name: t.name || z[0], who: t.who != null ? t.who : z[1], story: fillN(t.story || ''), rule: fillN(t.rule || z[2]), cheer: t.cheer || '' };
  }

  function startLevel(n) { if (MODE === 3) preLevel(n, () => startLevelObj(LV[n - 1])); else startLevelObj(LV[n - 1]); }
  function startLevelObj(lv) {
    const n = lv.n;
    statLeave();
    const em = MODE === 3 ? (lv.eng ? ENGM[lv.eng] : 3) : MODE;
    EM = em; FS = ENGFS[em];
    G = {
      lv, s: FS.fromLevel(lv), hist: [], undo: MODE === 3 && !lv.tut ? 1 : 5, undoAd: MODE === 3 && !lv.tut ? 1 : 0, hint: 3, sel: null, busy: 0, score: 0, flipCloses: 0, hintsUsed: 0,
      lastNo: -1, idle: 0, tutorFlipDone: false, hintMark: null, shown: 0, cleared: 0, gen: (G ? G.gen : 0) + 1,
      memo: {}, reads: 0, misreads: 0, selHand: null, handPend: [], handHide: new Set(), bursts: 0,
      extra: 0, contUsed: 0, contNo: 0, toolsUsed: 0, stuckMax: 0,
    };
    useEngine(em);
    /* 장 보스 · 큰 보스는 무료 되돌리기 8 · 힌트 4 (bm_plan 5-1) */
    /* 되돌리기(QA 6 · 12-03): 본편은 판마다 무료 1번 → 광고 보고 1번 → 그 뒤 단추 없음 · 다시 시작은 언제나 무료 · 보스는 힌트만 4 */
    if (MODE === 3 && isBoss(lv)) G.hint = 4;
    /* 사업 덧붙임(20261203-flipside-biz-undo): 첫 3판 · 튜토리얼 = 무제한 · 원어데이 밖 · 광고 없는 그룹(A) = 무료 2(광고 단추 대신 1 더) · 광고 한도 끝 = 광고 단추 숨김(adReady 가 막음) */
    if (MODE === 3 && !lv.tut) {
      const o = O(), A = o && o.bm && o.bm.info && o.bm.info.group === 'A';
      if (!lv.daily && lv.n <= 3) { G.undo = 99; G.undoAd = 0; } else if (!o || !o.ok || A) { G.undo = 2; G.undoAd = 0; }
    }
    for (const el of DYING.values()) el.remove(); DYING.clear(); PENDING.clear();
    if (lv.tut) G.tut = { i: 0, mode: MODE };
    else if (lv.daily) { G.t0 = Date.now(); track('stage_start', { lv: 'daily', base: lv.base }); }
    else { PROG.last = n; G.t0 = Date.now(); SET.cur = { m: MODE, lv: n, ms: 0 }; save(); stat('start', MODE, n); if (MODE === 3) track('stage_start', { lv: n, ch: lv.ch, mode: modeOf(lv), trick: trickOf(lv), first: PROG.stars[n] ? 0 : 1 }); }
    /* 타일 표시 표식(트릭): 짙은 그을음 s · 빛 l · 비치지 않는 짐 o */
    G.tf = {}; for (const c of G.s.cols) for (const t of c) if (t.s || t.l || t.o) G.tf[t.id] = (t.s ? 's' : '') + (t.l ? 'l' : '') + (t.o ? 'o' : '');
    handGeo();
    if (window.OADBM && MODE === 3) window.OADBM.refreshHello(1500);
    show('game');
    $('board').innerHTML = ''; EL.clear(); $('fx').innerHTML = ''; liftBoard(false);
    layout();
    buildCols();
    renderAll(true);
    drawHud();
    drawSides();
    /* 판 머리말 */
    const prev = LV[n - 2];
    /* 시작 카드(머리말): 뒤집기 횟수 제한이 있는 판은 '얼음 n개 · 뒤집기 n번까지' 한 줄을 함께 · 조금 더 오래 */
    const LIM = MODE === 3 ? limitOf() : null;
    if (LIM) G.preShown = { k: LIM.k, n: LIM.n, how: 'banner' };
    if (!lv.tut) banner(lv.daily ? '오늘의 물빛' : MODE === 3 ? `${lv.ch}장 · 판 ${n}` : `STAGE ${n}`, lv.daily ? '맑음 · 군도 바다' : lv.name, LIM ? limitLine(LIM) : '');
    if (prev && lv.pairs > prev.pairs) setTimeout(() => { const p = document.querySelectorAll('#g-pairs .pair'); const el = p[lv.pairs - 1]; if (el) el.classList.add('new'); }, 300);
    if (lv.flips && MODE !== 3 && !PROG.seen['flips' + lv.flips]) { PROG.seen['flips' + lv.flips] = 1; save(); setTimeout(() => toast(`이 판은 뒤집기가 ${lv.flips}번뿐이에요 · 아껴 쓰세요`, 'warm', 3200), 900 * SPD); }
    if (MODE === 2 && lv.n === 4 && !PROG.seen.count) { PROG.seen.count = 1; save(); setTimeout(() => toast('위 숫자는 아직 숨은 장수 · 세어 보면 남은 ? 가 보여요', 'warm', 4200), 1200 * SPD); }
    if (lv.tut) setTimeout(() => { if (G && G.tut) tutShow(); }, 600 * SPD);
    else if (lv.n === 1 && !(MODE === 3 ? SET.tut3 : PROG.seen.tut)) tutor();
    else if (MODE === 3 && !lv.daily) { mechTip(lv); helpCheck(lv); }
    if (MODE === 3 && !lv.tut && !lv.daily) resumeOffer(lv);
  }
  /* ---------- 얼음 결정(코드 아트 · 12-05) ----------
     육각 결정을 위에서 본 모양: 바깥 육각 → 안쪽 육각(윗면) 사이 여섯 깎인 면을 빛 방향(왼쪽 위)에 맞춰 밝기를 달리 칠함 · 윗면 반사광 · 반짝임 · 은은한 빛
     on = 남은 얼음 · used = 쓴 얼음(금 간 서리 결정 · 빛 없음) · crack = 방금 깨짐(흔들림 + 조각) */
  const GEM_O = [[14, 1], [26, 8], [26, 24], [14, 31], [2, 24], [2, 8]], GEM_I = [[14, 9], [20, 12.5], [20, 19.5], [14, 23], [8, 19.5], [8, 12.5]];
    function ensureIceDefs() {
    if (document.getElementById('icedefs')) return;
    document.body.insertAdjacentHTML('beforeend', `<svg id="icedefs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="iceTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4fcff"/><stop offset=".45" stop-color="#bfe8fa"/><stop offset="1" stop-color="#6fb5dc"/></linearGradient>
      <linearGradient id="iceUsed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b7d93"/><stop offset="1" stop-color="#2a4458"/></linearGradient>
      <radialGradient id="iceCore" cx=".42" cy=".38" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".5" stop-color="#e6f7ff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs></svg>`);
  }
  /* 12-09 테스터 시트 10 '얼음 아이콘 퀄리티': 6면 결정이 평평한 육각 상자처럼 보였음 → 깎인 면 12개(면마다 빛 방향에 맞춘 밝기 계산) · 윗면 서리 결정 무늬(얼음으로 읽히게)
     · 빛 쪽 가장자리 밝은 선 / 그늘 쪽 어두운 선 · 대각 반사 띠 · 안쪽 빛 · 서리 점 · 반짝임 / 쓴 얼음 = 탁하게 언 결정 + 가는 금(굵은 흰 선 대신) — 모양은 한 번만 계산(GEM_SVG) */
  const GEM_SVG = {};
  function gemSvg(on) {
    const key = on ? 'on' : 'used'; if (GEM_SVG[key]) return GEM_SVG[key];
    const P = a => a.map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(' '), cx = 14, cy = 16, Lx = -0.62, Ly = -0.78;
    let f = '';
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6, tri = [[GEM_O[i], GEM_O[j], GEM_I[i]], [GEM_O[j], GEM_I[j], GEM_I[i]]];
      tri.forEach((t, h) => {
        const mx = (t[0][0] + t[1][0] + t[2][0]) / 3 - cx, my = (t[0][1] + t[1][1] + t[2][1]) / 3 - cy, d = Math.hypot(mx, my) || 1;
        const b = Math.max(0, Math.min(1, 0.5 + 0.5 * (mx / d * Lx + my / d * Ly) + (h ? -0.07 : 0.06)));
        const c = on ? `hsl(${198 + (1 - b) * 10},${68 + b * 12}%,${32 + b * 52}%)` : `hsl(206,${14 + b * 8}%,${20 + b * 26}%)`;
        f += `<polygon points="${P(t)}" fill="${c}" stroke="${c}" stroke-width=".25" stroke-linejoin="round"/>`;
      });
    }
    const top = `<polygon points="${P(GEM_I)}" fill="url(#${on ? 'iceTop' : 'iceUsed'})"/>`;
    /* 윗면 서리 결정 무늬(가지 달린 여섯 줄기) — 다이아몬드가 아니라 얼음 */
    let flake = '';
    for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k - Math.PI / 2, ex = cx + Math.cos(a) * 4.6, ey = cy + Math.sin(a) * 4.6, bx = cx + Math.cos(a) * 3, by = cy + Math.sin(a) * 3;
      flake += `M${cx} ${cy}L${ex.toFixed(2)} ${ey.toFixed(2)}M${bx.toFixed(2)} ${by.toFixed(2)}L${(bx + Math.cos(a + .75) * 1.4).toFixed(2)} ${(by + Math.sin(a + .75) * 1.4).toFixed(2)}M${bx.toFixed(2)} ${by.toFixed(2)}L${(bx + Math.cos(a - .75) * 1.4).toFixed(2)} ${(by + Math.sin(a - .75) * 1.4).toFixed(2)}`; }
    const fl = `<path d="${flake}" fill="none" stroke="#fff" stroke-width=".55" stroke-linecap="round" opacity="${on ? .55 : .22}"/>`;
    /* 가장자리: 빛 쪽(왼쪽 위) 밝게 · 그늘 쪽 어둡게 */
    let rim = '';
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, mx = (GEM_O[i][0] + GEM_O[j][0]) / 2 - cx, my = (GEM_O[i][1] + GEM_O[j][1]) / 2 - cy, d = Math.hypot(mx, my), lit = (mx / d * Lx + my / d * Ly) > 0;
      rim += `<line x1="${GEM_O[i][0]}" y1="${GEM_O[i][1]}" x2="${GEM_O[j][0]}" y2="${GEM_O[j][1]}" stroke="${lit ? (on ? '#f6fdff' : '#9db5c6') : (on ? '#1f5f8c' : '#18293a')}" stroke-width="${lit ? 1.1 : .9}" stroke-linecap="round" opacity="${on ? .95 : .7}"/>`; }
    const inner = GEM_I.map((q, i) => `<line x1="${q[0]}" y1="${q[1]}" x2="${GEM_O[i][0]}" y2="${GEM_O[i][1]}" stroke="#fff" stroke-width=".4" opacity="${on ? .5 : .16}"/>`).join('')
      + `<polygon points="${P(GEM_I)}" fill="none" stroke="#fff" stroke-width=".5" opacity="${on ? .6 : .2}"/>`;
    const shine = on ? `<polygon points="5.2,9.6 12.4,5.3 13.6,6.6 6.6,11.2" fill="#fff" opacity=".7"/><polygon points="9,13 15.5,9.6 16.2,10.5 9.8,14" fill="#fff" opacity=".35"/><ellipse cx="12.6" cy="14.4" rx="5.2" ry="4.4" fill="url(#iceCore)"/>
      <circle cx="18.2" cy="20.6" r=".55" fill="#fff" opacity=".8"/><circle cx="9.4" cy="21.4" r=".4" fill="#fff" opacity=".6"/><circle cx="20.6" cy="12.4" r=".35" fill="#fff" opacity=".7"/>
      <path class="spk" d="M21 4.6l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z" fill="#fff"/>` : '';
    const crack = on ? '' : `<path d="M13.2 2.2L14.6 9.6L11.6 15.2L15.4 21.6L13.6 29.6" fill="none" stroke="#cfe6f5" stroke-width=".7" stroke-linejoin="round" opacity=".75"/><path d="M14.6 9.6L21.6 7.6M11.6 15.2L5.4 17.8M15.4 21.6L21.2 24.6M13.4 12.6L9.6 10.4" fill="none" stroke="#cfe6f5" stroke-width=".45" opacity=".55"/><polygon points="${P(GEM_O)}" fill="#a9c2d4" opacity=".08"/>`;
    return (GEM_SVG[key] = f + top + fl + inner + rim + shine + crack);
  }
  function iceGem(st, size) {
    ensureIceDefs();
    const on = st === 'on', shards = st === 'crack' ? '<b class="sh s1"></b><b class="sh s2"></b><b class="sh s3"></b><b class="sh s4"></b>' : '';
    const w = size || 24;
    return `<i class="gem ${st}" style="width:${w}px;height:${w * 32 / 28}px"><svg viewBox="0 0 28 32" width="100%" height="100%">${gemSvg(on)}</svg>${shards}</i>`;
  }
  /* ---------- 뒤집기 횟수 제한(얼음 · 건넴) — 12-05 테스터: '얼음이 모자라요'만 나오고 미리 알려 주지 않았음
     판 상태에서 바로 읽음(데이터 표시와 엔진이 어긋나지 않게) → 처음 나오는 판은 시작 전 안내 창 · 그 뒤 판은 시작 카드(머리말)에 한 줄 */
  const limitOf = () => !G || G.lv.tut ? null : EM === 1 && isFinite(FS.flipsLeft(G.s)) ? { k: 'ice', n: FS.flipsLeft(G.s) } : EM === 3 && G.s.flipMax > 0 ? { k: 'handoff', n: G.s.flipMax } : null;
  const limitLine = L => L.k === 'ice' ? `얼음 ${L.n}개 · 뒤집기 ${L.n}번까지` : `건넴 ${L.n}번 · 손에서 뒤집기 ${L.n}번까지`;
  function limitIntro(L, after) {
    const ice = L.k === 'ice';
    let gems = ''; for (let i = 0; i < Math.min(L.n, 8); i++) gems += iceGem(i === 0 ? 'used' : 'on', 30);
    const pic = ice ? `<div class="limgems">${gems}</div><div class="limcap"><span>한 번 뒤집으면</span><b>얼음 하나가 깨져요</b></div>`
      : `<div class="limgems hand"><span class="lhf">${mini(G.s.faces ? G.s.faces[0] : 0)}<i>⟳</i>${mini((G.s.faces ? G.s.faces[0] : 0) ^ 1)}</span></div><div class="limcap"><span>손에 든 짐을 누르면</span><b>짝 그림으로 뒤집혀요</b></div>`;
    G.preShown = { k: L.k, n: L.n, how: 'intro' };
    track('limit_intro', { lv: G.lv.n, k: L.k, n: L.n });
    const T = trickText(ice ? 'ice' : 'handoff', G.lv);
    modal(`<h2>${ice ? `얼음 ${L.n}개로 건너요` : `건넴 ${L.n}번으로 풀어요`}</h2>${T.story ? `<p class="lgwhy">${T.who ? `<b>${T.who}</b> ` : ''}“${T.story}”</p>` : ''}
      <p>이 판은 <b style="color:#ffe2a0">뒤집기를 ${L.n}번까지</b> 쓸 수 있어요.<br>${ice ? `얼음 ${L.n}개면 충분히 건널 수 있게 만들어 둔 판이에요.` : `${L.n}번이면 충분히 풀 수 있게 만들어 둔 판이에요.`}</p>
      ${pic}<p class="limlast"><b>마지막 ${ice ? '얼음' : '건넴'}으로 다 맞춰도 클리어</b>예요<br><span>다 쓴 뒤에도 옮기기는 돼요 · 되돌리면 쓴 ${ice ? '얼음' : '건넴'}도 돌아와요</span></p>
      <div class="btns"><div class="bm" data-a="limitgo">${ice ? '건너 볼게요' : '해 볼게요'}</div></div>`, 190);
    G.limitAfter = after;
  }
  /* 장치 첫 등장: 그 장 1판에 한 줄 + 손가락(해결기 첫 수 중 장치를 쓰는 수) — 한 번만 */
  /* 트릭 띠(판 아래 맨 끝): 트릭 판이면 늘 규칙 한 줄 · 그 트릭 첫 판이면 '새 트릭' 표 + 손가락 · 새 방식 첫 판(31 · 61 · 91)은 방식 안내 한 줄 */
  const FIRST_MODE = { 31: 'lake', 61: 'green', 91: 'cross' };
  /* 뒤집기 횟수 제한(얼음 · 건넴)이 처음 나오는 판: 판을 만지기 전에 안내 창 → 닫으면 트릭 띠 · 손가락(트릭 · 방식 첫 판과 겹쳐도 창이 먼저) */
  /* 호수 놀이법 미리 보기(12-05 테스터 총평 '뒤집기보다 먼저 플레이 방식을 알려 달라'): 호수에 처음 들어갈 때 네 장(뒤집기 · 수면 = 뒤집으면 될 짝 · 비치지 않는 짐 · 얼음)
     한 장씩 그림 + 한 줄 · 이미 호수를 지난 기기는 그 장치가 처음 나오는 판에서 그 장만 */
  const LG = {
    flip: ['뒤집기', '줄 끝 짐을 고르고 <b>뒤집기</b>를 누르면 짝 그림이 돼요.', () => `<span class="lgt">${TK.one('f0')}</span><span class="lgar">⟳</span><span class="lgt">${TK.one('f1')}</span>`],
    surf: ['수면 아래 = 뒤집으면 될 짝', '판 아래 물에 비친 그림이 <b>뒤집으면 나올 그림</b>이에요. 비친 그림으로 줄을 맞춰 봐요.', () => `<span class="lgsurf"><span class="lgt">${TK.one('f2')}</span><i class="lgline"></i><span class="lgt rf">${TK.one('f3')}</span></span>`],
    one: ['자물쇠 짐 — 뒤집히지 않아요', '등불지기가 <b>쇠 띠와 자물쇠로 묶어 둔 짐</b>이에요.<br>뒷면이 없어 <b>뒤집을 수 없고</b> 옮기기만 돼요.<br><span style="color:#9fb0bd;font-size:12.5px">위 오른쪽 자물쇠 표로 알아봐요 · 밑에 깔려 있어도 보여요</span>', () => `<span class="lgcmp"><span class="lgc"><span class="lgt">${TK.one('f6')}<i class="lgbk">${TK.one('m7')}</i></span><small>보통 짐<br><b>뒤집힘</b></small></span><span class="lgc"><span class="lgt one">${TK.one('f6')}${ONE_FR}</span><small>자물쇠 짐<br><b class="no">안 뒤집힘</b></small></span></span>`],
    ice: ['얼음 = 뒤집기 횟수', '어떤 판은 뒤집기 횟수가 정해져 있어요. <b>얼음 하나 = 뒤집기 한 번</b> · 얼음 수만큼이면 풀리게 만들어 둔 판이에요.', () => `<span class="lgice">${iceGem('used', 26)}${iceGem('on', 26)}${iceGem('on', 26)}</span>`],
  };
  function lakeGuide(pages, after, i = 0) {
    const k = pages[i], c = LG[k], last = i === pages.length - 1;
    G.guideAfter = after; G.guide = { pages, i };
    const dots = pages.length > 1 ? `<div class="lgdots">${pages.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>` : '';
    modal(`<div class="lgk0">${pages.length > 1 ? `호수 놀이법 ${i + 1} / ${pages.length}` : '새 짐'}</div><h2>${c[0]}</h2><div class="lgpic">${c[2]()}</div><p>${c[1]}</p>${dots}
      <div class="btns"><div class="bm" data-a="lgnext">${last ? '알겠어요' : '다음'}</div></div>`, 200);
    if (i === 0) track('guide_open', { lv: G.lv.n, pages: pages.join(',') });
  }
  /* 새 장치 카드(12-05 테스터: 새 규칙이 갑자기 나와 뜻을 모르겠다) — 장치가 처음 나오는 판 시작 전에 '무엇이(이름) · 왜(이야기 한 줄) · 어떻게 보이나(실제 타일 그림) · 어떻게 하나(규칙)'
     얼음 · 건넴은 횟수 안내 창(limitIntro)이 같은 일을 함 · 비치지 않는 짐은 호수 놀이법 장(one)이 함 */
  const TPIC = {
    anchor: () => `<span class="lgcol"><span class="lgt">${TK.one('f3')}</span><span class="lgt">${TK.one('f4')}</span><i class="lganc"><svg viewBox="0 0 24 24"><path d="M12 3v15M7 8h10M5 13c0 4 3.5 6 7 6s7-2 7-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><b>2</b></i></span>`,
    order: () => `<span class="lgflags">${[4, 0, 3].map((f, i) => `<span class="lgflag${i === 0 ? ' now' : ''}"><i></i><span>${mini(f)}</span><b>${i + 1}</b></span>`).join('')}</span>`,
    fog: () => `<span class="lgt">${TK.faceImgs(-1, 2)}</span><span class="lgar">⟳</span><span class="lgt">${TK.one('f2')}</span><span class="lgor">또는</span><span class="lgt">${TK.one('f3')}</span>`,
    soot: () => `<span class="lgt">${TK.faceImgs(-1, 2)}</span><span class="lgvs">보통 ‘?’</span><span class="lgt">${TK.faceImgs(-2)}</span><span class="lgvs">짙은 ‘?’</span>`,
    beam: () => `<span class="lgt lit">${TK.faceImgs(5)}<i class="litq">?</i></span><span class="lgvs">빛이 든 줄은<br>‘?’가 비쳐요</span>`,
    rope: () => `<span class="lgcol"><span class="lgt">${TK.one('f7')}</span><span class="lgt">${TK.one('f8')}</span><i class="lgrope"></i></span>`,
  };
  function trickCard(k, lv, after) {
    const T = trickText(k, lv), pic = TPIC[k];
    G.guideAfter = after; G.guide = { pages: ['_'], i: 0 };
    track('trick_card', { lv: lv.n, trick: k });
    modal(`<div class="lgk0">새 장치</div><h2>${T.name}</h2>${T.story ? `<p class="lgwhy">${T.who ? `<b>${T.who}</b> ` : ''}“${T.story}”</p>` : ''}<div class="lgpic">${pic()}</div><p>${T.rule}</p>
      <div class="btns"><div class="bm" data-a="lgnext">알겠어요</div></div>`, 200);
  }
  /* ---------- 새 규칙 첫 등장 안내 — 한 장치(12-09 테스터 시트 9 · 12 · 16 · 17) ----------
     예전엔 장치 카드(판 데이터 trickOf) · 호수 놀이법(호수 첫 판에 네 장 미리) · 횟수 안내가 따로 떠서, 한 판에 장치가 둘이면(58 얼음 + 자물쇠 · 53 얼음 + 물안개)
     판 데이터가 '주 장치' 하나만 알려 나머지는 안내 없이 나오거나, 한참 뒤에 나올 규칙(얼음 · 자물쇠)을 미리 몰아 보여 정작 그 판에선 잊음
     → 판 상태(엔진)에서 이 판에 실제로 있는 규칙을 읽고(rulesIn) · 한 번도 안내 안 한 규칙은 판을 만지기 전에 하나씩 그림 안내(규칙마다 RULES 한 줄) · 본 것은 PW().rk
     규칙 창(?) · 설정의 '이 판 규칙'도 같은 rulesIn 으로 이 판의 규칙을 모두 보여 줌 · 봇 tools/rulecheck.mjs 가 판 1~100 × (차례로 · 건너뛰어) 확인 */
  const RULE_ORDER = ['lake', 'ice', 'one', 'fog', 'anchor', 'order', 'rope', 'soot', 'beam', 'handoff'];
  function rulesIn() {
    if (!G || !G.s) return [];
    const s = G.s, k = new Set(), all = [].concat(...s.cols, s.tray || []).filter(Boolean);
    if (EM === 1) { k.add('lake'); if (isFinite(FS.flipsLeft(s))) k.add('ice'); if (s.fog) k.add('fog'); if (all.some(t => t.o)) k.add('one'); }
    if (EM === 2) { if (all.some(t => t.s)) k.add('soot'); if (all.some(t => t.l)) k.add('beam'); }
    if (EM === 3) { if (s.flipMax > 0) k.add('handoff'); if (s.lock) k.add('anchor'); if (s.order) k.add('order'); if (all.some(t => t.r != null)) k.add('rope'); }
    return RULE_ORDER.filter(x => k.has(x));
  }
  /* 본 규칙: 예전 기록(호수 놀이법 · 횟수 안내 · 장치 카드)을 한 번 옮겨 담음 — 이미 안내받은 사람에게 다시 띄우지 않게 */
  function ruleSeen() {
    const w = PW();
    if (!w.rk) { const r = w.rk = {}, lg = w.lg || {}, sl = w.seenLimit || {}, tc = w.tcard || {}; if (lg.flip) r.lake = 1; if (lg.oneAt) r.one = 1; if (sl.ice) r.ice = 1; if (sl.handoff) r.handoff = 1; for (const x in tc) if (tc[x]) r[x] = 1; }
    return w.rk;
  }
  function ruleIntro(k, lv, after) {
    (G.introLog || (G.introLog = [])).push(k);
    if (k === 'lake') return lakeGuide(['flip', 'surf'], after);
    if (k === 'one') return lakeGuide(['one'], after);
    if (k === 'ice' || k === 'handoff') { const L = limitOf(); if (L) return limitIntro(L, after); return after(); }
    return trickCard(k, lv, after);
  }
  function mechTip(lv) {
    const rk = ruleSeen(), nw = MODE === 3 && !lv.daily && !lv.tut && !RULE_OFF ? rulesIn().filter(k => !rk[k]) : [];
    if (nw.length) { const k = nw[0]; rk[k] = 1; save(); ruleIntro(k, lv, () => { if (G && G.lv === lv) mechTip(lv); }); return; }
    const had = G.introLog && G.introLog.length;
    if (had && !PW().rkTip) { PW().rkTip = 1; save(); setTimeout(() => { if (!G || G.lv !== lv) return; $('b-rules').classList.add('glow'); toast('규칙은 오른쪽 아래 ? 에서 언제든 다시 봐요', 'warm', 3000); setTimeout(() => $('b-rules').classList.remove('glow'), 3200); }, 700 * SPD); }
    mechTip0(lv, had);
  }
  let RULE_OFF = 0; /* 봇 자가 시험용(rulecheck): 안내를 끈 판을 봇이 잡는지 */
  function mechTip0(lv, late) {
    const k = trickOf(lv), bar = $('trickbar'), fm = FIRST_MODE[lv.n];
    bar.className = ''; bar.innerHTML = '';
    if (fm) { const c = (S1.modeCards || {})[fm] || {}; bar.innerHTML = `<span class="tg">새 방식</span><span class="rl">${c.first || ''}</span>`; bar.className = 'on m' + EM; G.mechFinger = 1; setTimeout(() => { if (G && G.lv === lv) tutor(); }, (late ? 400 : 600) * SPD); return; }
    if (!k) return;
    const T = trickText(k, lv), first = !PW().mech[k];
    bar.innerHTML = first ? `<span class="tg">새 트릭 · ${T.name}</span><span class="rl">${T.rule}</span>` : T.who && T.story ? `<span class="wh">${T.who}</span><span class="rl">“${T.story}”</span>` : `<span class="tg dim">${T.name}</span><span class="rl">${T.rule}</span>`;
    bar.className = 'on m' + EM + (first ? ' first' : '');
    if (first) { PW().mech[k] = 1; save(); track('trick_first', { lv: lv.n, trick: k }); G.mechFinger = 1; G.trickFirst = k; setTimeout(() => { if (G && G.lv === lv) tutor(); }, (late ? 400 : 1200) * SPD); }
  }

  /* 판 배치: 줄 수 · 높이에 맞춰 크게(줄이 적으면 확대) */
  function layout() {
    /* 부표 한 칸(산 효과)은 원래 줄 수로 가로줄을 정하고 마지막 가로줄 오른쪽 끝에 붙임 — 이웃 공개 계산(rules.js)과 같은 가로줄 */
    const n = G.s.cols.length, nb = G.s.nBase != null ? G.s.nBase : n, m = FS.perRow(nb), rows = Math.ceil(nb / m), H = G.s.cap ? Math.max(G.s.H, ...G.s.cap) : G.s.H;
    const colH = 12 + (H - 1) * 26 + 50;
    const bw = (m + (n - nb)) * 60 - 6, bh = rows * colH + (rows - 1) * 18;
    const top = areaTop();
    const bot = areaBot();
    /* 호수(본편): 판 + 수면 띠를 한 덩어리로 위 영역 가운데에 — 판과 수면 사이 빈 곳 없이 · 타일은 크게(시안 play_lake_ice) */
    const lakeS = STORY() && EM === 1;
    /* 12-09 테스터 시트 11: 얼음 결정 줄(#flags 96~142)과 판 테두리(felt = 판 + 12×배율 여백)가 겹침 — 큰 판(42~44 · 46 · 48~50 · 57 · 58 · 60)에서 판 위쪽 여백을 세지 않아 4~8px 파고듦
       → 얼음 판은 '여백까지 포함한 판 윗변 ≥ 얼음 줄 아래 + 6px(ICE_GAP_TOP)'이 되게 배율을 먼저 정하고 위치를 내림(rulecheck 봇이 모든 얼음 판 × 4화면에서 확인) */
    const iceTop = lakeS && G.lv.flips ? ICE_GAP_TOP : 0;
    const s = lakeS ? Math.min(1.75, 350 / bw, iceTop ? (LAKE.toolY - 120 - iceTop) / (bh + 12) : (LAKE.toolY - 120 - top) / bh) : Math.min(1.45, 350 / bw, (bot - top) / bh);
    const top1 = iceTop ? Math.max(top, iceTop + 12 * s) : top;
    const L = (390 - bw * s) / 2, T = lakeS ? top1 + Math.max(0, ((LAKE.toolY - 104 - top1) - bh * s) / 2) : top + ((bot - top) - bh * s) / 2;
    if (lakeS) LAKE.reflY = Math.round(T + bh * s + 8);
    const pos = [];
    for (let c = 0; c < n; c++) {
      if (c >= nb) { pos.push({ x: (m + c - nb) * 60, y: (rows - 1) * (colH + 18) + colH - 62 }); continue; }
      const r = Math.floor(c / m), inRow = Math.min(m, nb - r * m), off = (m - inRow) * 30;
      pos.push({ x: off + (c % m) * 60, y: r * (colH + 18) });
    }
    G.L = { n, m, rows, colH, bw, bh, s, L, T, pos };
    TOOLY = STORY() && EM === 1 ? LAKE.toolY : 716;
    const b = $('board'); b.style.transform = `translate(${L}px,${T}px) scale(${s})`;
    const f = $('felt'); const pad = 12 * s;
    Object.assign(f.style, { left: (L - pad) + 'px', top: (T - pad) + 'px', width: (bw * s + pad * 2) + 'px', height: (bh * s + pad * 2) + 'px' });
  }
  /* 보드 좌표 → 앱 좌표 */
  const toApp = (x, y) => ({ x: G.L.L + x * G.L.s, y: G.L.T + y * G.L.s });
  const tilePos = (c, i) => ({ x: G.L.pos[c].x + 4, y: G.L.pos[c].y + 6 + i * 26 });

  function buildCols() {
    const b = $('board');
    for (let c = 0; c < G.L.n; c++) {
      const d = document.createElement('div'); d.className = 'col'; d.dataset.c = c;
      const p = G.L.pos[c];
      /* 줄마다 높이(부두 길이 · 부표) — 짧은 줄은 짧게 그림 */
      const cap = G.s.cap ? G.s.cap[c] : G.s.H, ch = 12 + (cap - 1) * 26 + 50;
      Object.assign(d.style, { left: p.x + 'px', top: p.y + 'px', height: ch + 'px' });
      let dots = '<div class="dots">'; for (let i = 0; i < cap; i++) dots += `<b style="top:${6 + i * 26 + 22}px"></b>`;
      const isBuoy = !!(G.s.buoy && G.s.buoy[c]) || (EM !== 3 && cap === 1);
      d.innerHTML = dots + '</div>' + (isBuoy ? '<div class="buoyring"></div>' : '');
      d.classList.toggle('buoy', isBuoy);
      d.classList.toggle('long', cap > G.s.H);
      /* 닻 내린 섬: 남은 척 수 · 빛 한 줄기: 빛 기둥 */
      if (G.s.lock && G.s.lock.some(l => l.c === c)) { d.classList.add('anchor'); d.insertAdjacentHTML('beforeend', `<div class="anc"><svg viewBox="0 0 24 24"><path d="M12 3v15M7 8h10M5 13c0 4 3.5 6 7 6s7-2 7-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="3.6" r="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><b></b></div>`); }
      if (EM === 2 && G.s.cols[c].some(t => t.l)) d.insertAdjacentHTML('beforeend', '<div class="beamcol"></div>');
      b.appendChild(d);
    }
    /* 뒤집기 단추 */
    if (!$('chip')) { const chip = document.createElement('div'); chip.className = 'chip'; chip.id = 'chip'; $('game').appendChild(chip); }
  }
  const colEl = c => $('board').children[c];

  const LOCK_SVG = '<svg viewBox="0 0 16 16"><rect x="3.2" y="7" width="9.6" height="7" rx="1.6" fill="currentColor"/><path d="M5.3 7V5.2a2.7 2.7 0 0 1 5.4 0V7" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  const ONE_FR = `<i class="onefr"><i class="bd l"></i><i class="bd r"></i><b></b><b></b><b></b><b></b><i class="onelock">${LOCK_SVG}</i></i>`;
  function mkTile(t) {
    const el = document.createElement('div'); el.className = 't';
    el.innerHTML = `<div class="shadow"></div><div class="edge"></div><div class="box"><div class="sl"></div><div class="sr"></div><div class="fa"></div><div class="fb"></div></div><div class="back"></div>`;
    el.style.perspective = '260px';
    el._f = null; el._h = null; el._id = t.id;
    $('board').appendChild(el); EL.set(t.id, el);
    return el;
  }
  /* 면 칠하기 (앞면 = 지금 면) */
  function paint(el, f, h) {
    const memo = EM === 2 && h && G && G.memo[el._id] != null ? G.memo[el._id] : null;
    if (el._f === f && el._h === h && el._m === memo) return;
    el._f = f; el._h = h; el._m = memo;
    const tf = G && G.tf ? G.tf[el._id] || '' : '';
    el.querySelector('.fa').innerHTML = faceHTML(f, h, memo, false, h ? tf : '');
    el.classList.toggle('one', tf.includes('o')); el.classList.toggle('lit', !!h && tf.includes('l')); el.classList.toggle('soot', !!h && tf.includes('s'));
    /* 옆면 색: ① 은 뒷면(짝) 색 · ② ③ 은 뒷면이 없으니 제 색 */
    const backF = EM === 1 ? f ^ 1 : f;
    el.querySelector('.edge').style.background = TK.edge(f, backF, h);
    el.querySelector('.sl').style.background = TK.slab(f, backF, h, 1); el.querySelector('.sr').style.background = TK.slab(f, backF, h, 0);
    const bk = el.querySelector('.back');
    /* 비치지 않는 짐(12-05 테스터: 굵은 테두리가 3D 앞면에 가려 다른 타일과 똑같아 보였음 · 모서리엔 짝 표까지 있어 '뒤집힌다'로 읽힘)
       → 타일 위 층에 쇠 테(굵은 테 + 모서리 징) · 모서리 짝 표 대신 자물쇠 · 윤기를 죽인 무광 · 수면 띠엔 '안 비침' 표 */
    const one = tf.includes('o') && !h;
    /* 12-09 테스터 시트 13: '테두리가 두꺼운 건 안 뒤집힌다는데 아무리 봐도 같다' — 쇠 테가 묻힌 타일(윗부분만 보임)에선 테두리 차이뿐이었고 자물쇠는 맨 위 타일에만 보였음
       → 그림 = 판정: 세로 쇠 띠 두 줄 + 위 오른쪽 자물쇠 표(묻혀 있어도 보이는 자리) · 짝 표(뒷면 원)는 없음(뒤집을 뒷면이 없으니까) — 무늬는 ONE_FR 하나를 판 · 안내 · 규칙 창이 같이 씀 */
    bk.innerHTML = one ? '' : TK.one('m' + backF);
    let fr = el.querySelector('.onefr'); if (one && !fr) { el.insertAdjacentHTML('beforeend', ONE_FR); } else if (!one && fr) fr.remove();
    el.classList.toggle('hidden', !!h);
  }
  function place(el, c, i, top) {
    const p = tilePos(c, i);
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.zIndex = el.classList.contains('drag') ? 400 + i : 10 + i;
    el.classList.toggle('buried', !top); el.classList.toggle('top', !!top);
    el._c = c; el._i = i;
  }
  /* 상태 그대로 그리기 (애니메이션 없이) */
  function renderAll(fresh) {
    const alive = new Set();
    G.s.cols.forEach((col, c) => col.forEach((t, i) => {
      alive.add(t.id);
      const el = EL.get(t.id) || mkTile(t);
      if (!PENDING.has(t.id)) paint(el, t.f, t.h);
      if (el._w !== t.w) { el._w = t.w; el.classList.toggle('big', t.w === 2); const tg = el.querySelector('.bigtag'); if (t.w === 2 && !tg) el.insertAdjacentHTML('beforeend', '<div class="bigtag">×2</div>'); else if (t.w !== 2 && tg) tg.remove(); }
      /* 밧줄: 아래 짝과 묶인 위 타일에 꼰 줄을 달아 함께 움직임(끌 때도 붙어 다님) */
      const tied = t.r != null && col[i - 1] && col[i - 1].id === t.r, rp = el.querySelector(':scope > .rope');
      if (tied && !rp) el.insertAdjacentHTML('beforeend', '<div class="rope" style="left:-6px;top:-20px;height:42px"></div>'); else if (!tied && rp) rp.remove();
      place(el, c, i, i === col.length - 1);
      /* 남은 n(QA 7): 손에서 터진 그림의 끝 타일에 남은 장수 */
      const sh = EM === 3 && MODE === 3 && !t.h && i === col.length - 1 && G.s.rem && G.s.rem[t.f] > 0 && G.s.rem[t.f] < G.s.H ? G.s.rem[t.f] : 0;
      let sb = el.querySelector(':scope > .remt'); if (sh && !sb) { el.insertAdjacentHTML('beforeend', '<div class="remt"></div>'); sb = el.querySelector(':scope > .remt'); }
      if (sb) { sb.textContent = sh ? '남은 ' + sh : ''; sb.style.display = sh ? '' : 'none'; }
      if (fresh) el.animate([{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 260 * SPD + 1, delay: (c * 25 + i * 18) * SPD, fill: 'backwards', easing: 'ease-out' });
    }));
    for (const [id, el] of EL) if (!alive.has(id)) { el.remove(); EL.delete(id); }
    if (EM === 2) drawThreads();
    drawDots();
    drawSel();
    if (MODE === 3 && G.lv && !G.lv.tut) drawStoryHud();
  }
  /* ② 금실: 맞닿은 두 타일이 같은 그림이고 하나라도 '?' 면 실로 이음(줄 왼쪽 가장자리 — 그림을 가리지 않게) */
  function drawThreads() {
    $('board').querySelectorAll('.thread').forEach(e => e.remove());
    const where = {}; G.s.cols.forEach((col, c) => col.forEach((t, i) => { where[t.id] = { c, i, t }; }));
    for (const [a, b, same] of G.s.links) {
      if (!same) continue;
      const A = where[a], B = where[b];
      if (!A || !B || A.c !== B.c || B.i !== A.i + 1 || (!A.t.h && !B.t.h)) continue;
      const pa = tilePos(A.c, A.i), th = document.createElement('div'); th.className = 'thread';
      th.style.left = (pa.x + 5) + 'px'; th.style.top = (pa.y + 9) + 'px'; th.style.height = '34px'; th.style.zIndex = 60;
      $('board').appendChild(th);
    }
  }
  function drawDots() {
    G.s.cols.forEach((col, c) => { const d = colEl(c).querySelectorAll('.dots b'); d.forEach((b, i) => b.classList.toggle('f', i < col.length)); });
  }

  function drawHud() {
    const L = G.lv;
    $('g-num').textContent = L.n;
    let p = ''; for (let i = 0; i < G.s.total; i++) p += `<i class="${i < G.shown ? 'on' : ''}"></i>`;
    $('g-pips').innerHTML = p;
    let pr = '';
    if (EM === 1) {
      for (let k = 0; k < L.pairs; k++) pr += `<div class="pair">${mini(k * 2)}${svg('flip', 'ar')}${mini(k * 2 + 1)}</div>`;
      $('g-pairs').innerHTML = pr;
      $('g-pairs').style.justifyContent = L.pairs < 4 ? 'center' : 'space-around';
      $('g-pairs').style.gap = L.pairs < 4 ? '22px' : '0';
    } else if (EM === 2) {
      /* 숨은 장수: 그림마다 아직 '?' 속에 있는 장수(보이는 것 · 닫힌 것을 빼면 셀 수 있는 정보) — 짝끼리 붙여 집안이 보이게 */
      const hidCnt = {}; for (const c of G.s.cols) for (const t of c) if (t.h) hidCnt[t.f] = (hidCnt[t.f] || 0) + 1;
      for (let k = 0; k < L.faces.length; k += 2) {
        pr += `<div class="pair">` + [L.faces[k], L.faces[k + 1]].map(f => `<div class="cnt${hidCnt[f] ? '' : ' zero'}">${mini(f)}<span>${hidCnt[f] || 0}</span></div>`).join('') + `</div>`;
      }
      $('g-pairs').innerHTML = `<div class="cntlab">숨은<br>장수</div>` + pr;
      $('g-pairs').style.justifyContent = 'space-around'; $('g-pairs').style.gap = '0';
    } else drawHand();
    const fc = $('g-flipcnt');
    if (L.flips) { const left = FS.flipsLeft(G.s); fc.style.display = 'block'; fc.innerHTML = `${EM === 3 ? (MODE === 3 ? '건넴' : '손 뒤집기') : '남은 뒤집기'} <b>${left}</b> / ${L.flips}`; fc.classList.toggle('low', left <= 3); } else fc.style.display = 'none';
    const nt = 2, w = 390 / nt; /* 연필은 단추 없이 '?' 를 톡(11-19 대표 "켜기 끄기가 뭔지 모르겠음") */
    $('b-undo').style.cssText = `left:${w * 0 + w / 2 - 32}px;top:${TOOLY}px`;
    $('b-memo').style.display = 'none';
    $('b-hint').style.cssText = `left:${w * (nt - 1) + w / 2 - 32}px;top:${TOOLY}px`;
    $('g-pairs').style.display = EM === 3 || (STORY() && EM === 1) ? 'none' : 'flex';
    $('hand').style.display = EM === 3 ? 'block' : 'none';
    drawStoryHud();
    const tut = !!G.tut;
    for (const id of ['b-undo', 'b-hint', 'b-pause', 'b-gear', 'b-rules']) $(id).style.display = tut ? 'none' : '';
    /* 규칙 보기 단추(12-05 테스터: 규칙은 일시정지 안에만 있었음) — 힌트 오른쪽 · 엄지 닿는 줄 · 판 · 손 · 수면 띠를 가리지 않음 */
    $('b-rules').style.left = '340px'; $('b-rules').style.top = (STORY() && EM === 1 ? TOOLY + 6 : TOOLY) + 4 + 'px';
    $('tutskip').style.display = tut ? 'flex' : 'none';
    if (!tut) $('tutbar').className = '';
    $('g-num').textContent = tut ? '연습' : L.daily ? '물빛' : L.n;
    document.querySelector('#game .stagehd .lab').textContent = MODE === 3 && !tut ? (L.daily ? 'TODAY · 오늘의 물빛' : `${regionOf(L.n) === 'cross' ? '1막 매듭 · 군도 4장' : W1.REG[regionOf(L.n)].name + ' · ' + chLab(L.ch)}${L.boss >= 2 ? ' · 큰 보스' : L.boss ? ' · 보스' : L.rest ? ' · 쉼' : ''}`) : 'STAGE';
    $('n-undo').textContent = G.undo >= 99 ? '∞' : G.undo > 0 || MODE !== 3 ? G.undo : '광고'; $('n-undo').classList.toggle('zero', G.undo <= 0 && MODE !== 3); $('n-undo').classList.toggle('ad', MODE === 3 && G.undo <= 0);
    if (!undoShown()) $('b-undo').style.display = 'none';
    $('n-hint').textContent = G.hint; $('n-hint').classList.toggle('zero', G.hint <= 0);
  }

  /* ---------- 본편 판 아래 · 판 위 영역(방식별) ---------- */
  function drawStoryHud() {
    const st = STORY(), L = G.lv, s = G.s;
    /* 호수: 뒤집기 단추 · 수면 띠 · 얼음 결정 */
    const lake = st && EM === 1;
    $('b-flip').style.display = lake ? '' : 'none'; $('reflect').style.display = lake ? '' : 'none';
    $('flags').style.display = 'none';
    if (st && EM !== 3) $('g-flipcnt').style.display = 'none';
    if (lake) {
      const left = FS.flipsLeft(s), lim = isFinite(left);
      $('b-undo').style.cssText = `left:${92 - 32}px;top:${TOOLY + 6}px`; $('b-hint').style.cssText = `left:${298 - 32}px;top:${TOOLY + 6}px`;
      $('b-flip').querySelector('.l').textContent = lim ? `뒤집기 · ${left}` : '뒤집기';
      $('b-flip').classList.toggle('off', lim && left <= 0);
      $('b-flip').classList.toggle('pulse', !!(G.trickFirst === 'ice' || L.n === 31) && !G.acted);
      /* 얼음 결정: 남은 수 = 온전한 결정 · 쓴 수 = 금 간 결정 */
      if (L.flips) {
        /* 12-05 테스터: 예전 결정은 CSS 육각형 + 빈 칸 X 라 급조된 모형 같았음 → 깎인 면 · 반사광 · 은은한 빛의 결정(iceGem) · 쓴 얼음은 금 간 서리 결정 · 오른쪽에 '남은 얼음 n / N'
           방금 깨진 결정은 한 번 흔들리며 조각이 튐 */
        const was = G.iceShown == null ? s.flips : G.iceShown; G.iceShown = s.flips;
        /* 12-06 얼음이 6장 깊은 판 · 보스에 다시 나오며 10개가 넘는 판(물안개 + 얼음)이 생김 → 9개부터 결정을 작게 · 간격 좁게(한 줄 · 이름표와 안 겹침 · overlapcheck) */
        const gz = L.flips > 8 ? Math.max(14, Math.floor((256 - (L.flips - 1) * 4) / L.flips)) : 24;
        let h = ''; for (let i = 0; i < L.flips; i++) h += iceGem(i < s.flips ? (i >= was && i < s.flips ? 'crack' : 'used') : 'on', gz);
        $('flags').innerHTML = `<div class="icerow${L.flips > 8 ? ' many' : ''}">${h}</div><div class="icelab${left <= 1 ? ' low' : ''}">남은 얼음<b>${left}</b><small>/ ${L.flips}</small></div>`; $('flags').style.display = ''; $('flags').className = 'icebar';
      }
      drawReflect();
    }
    /* 온실: 남은 장수 띠를 판 아래로 */
    $('g-pairs').classList.toggle('bottom', st && EM === 2);
    /* 손: 출항 깃발 띠 */
    if (st && EM === 3 && s.order) {
      const o = s.order, k = o.seq.length;
      $('flags').className = 'flagbar'; $('flags').style.display = '';
      $('flags').innerHTML = o.seq.map((f, i) => `<div class="flag${i < o.idx ? ' done' : i === o.idx ? ' now' : ''}" style="left:${(390 - k * 110) / 2 + i * 110 + 22}px"><i class="pole"></i><div class="cloth">${mini(f)}</div><b>${i + 1}</b></div>`).join('');
    }
    /* 손 판: 다 모였지만 깃발 차례를 기다리는 줄 · 터져서 '남은 장수'만 모으면 닫히는 줄 표시(QA 7 — 판정은 규칙대로, 화면에 미리 보이게) */
    if (EM === 3) for (let c = 0; c < s.cols.length; c++) {
      const e = colEl(c); if (!e) continue;
      const w = !!(s.order && FS.waiting(s, c)); e.classList.toggle('wait', w);
      const col = s.cols[c], t = FS.top(col); let tag = '';
      if (w) tag = '깃발 대기';
      else if (t && !t.h && s.rem[t.f] > 0 && s.rem[t.f] < s.H && !col.some(x => x.h || x.f !== t.f)) tag = `${s.rem[t.f]}장이면 닫힘`;
      let b = e.querySelector('.remc'); if (tag && !b) { e.insertAdjacentHTML('beforeend', '<div class="remc"></div>'); b = e.querySelector('.remc'); }
      if (b) { b.textContent = tag; b.style.display = tag ? '' : 'none'; }
    }
    /* 닻: 남은 척 수 */
    if (s.lock) for (const l of s.lock) { const e = colEl(l.c); if (!e) continue; const k = FS.lockLeft(s, l.c); e.classList.toggle('anchor', k > 0); const b = e.querySelector('.anc b'); if (b) b.textContent = k; const a = e.querySelector('.anc'); if (a) a.style.display = k > 0 ? '' : 'none'; }
  }
  /* 수면 띠: 아래 가로줄 줄마다 끝 타일의 짝이 물에 비침(= 뒤집으면 될 그림) · 비치지 않는 짐 · '?' 는 비치지 않음 */
  function drawReflect() {
    const s = G.s, el = $('reflect'), m = G.L.m, lastRow = G.L.rows - 1;
    el.style.top = LAKE.reflY + 'px';
    let h = `<i class="surf"></i><div class="cap">수면 아래 = 뒤집으면 될 짝</div>`;
    for (let c = 0; c < G.L.n; c++) {
      if (Math.floor(c / m) !== lastRow) continue;
      const t = FS.top(s.cols[c]); if (!t || t.h) continue;
      const a = toApp(G.L.pos[c].x + 4, 0), w = 46 * G.L.s;
      if (t.o) { h += `<div class="rf no" style="left:${a.x}px;width:${w}px;height:${w * .62}px"><span>안 비침</span></div>`; continue; }
      h += `<div class="rf" style="left:${a.x}px;width:${w}px;height:${w * .62}px">${TK.one("f" + (t.f ^ 1))}</div>`;
    }
    el.innerHTML = h;
  }
  function flipWhy(c) {
    const t = FS.top(G.s.cols[c]);
    if (t && t.o) return '자물쇠 짐은 뒤집히지 않아요 · 옮기기만 돼요';
    if (t && t.h) return '? 는 열린 뒤에 뒤집어요';
    if (EM === 1 && FS.flipsLeft(G.s) <= 0) return '얼음을 다 썼어요 · 되돌리면 쓴 얼음이 돌아와요';
    return '지금은 뒤집을 수 없어요';
  }
  /* 큰 뒤집기 단추(호수): 끄는 중이면 끄는 타일 · 아니면 마지막으로 만진 줄 끝 */
  function flipButton() {
    if (D && D.started && D.kind === 'col') { flipWhileDrag(); return; }
    const c = G.sel != null ? G.sel : G.lastCol;
    if (c == null || !G.s.cols[c] || !G.s.cols[c].length) { SND.play('no'); toast('뒤집을 줄 끝 타일을 먼저 눌러요'); return; }
    if (!FS.canFlip(G.s, c)) { SND.play('no'); toast(flipWhy(c)); return; }
    doFlip(c);
  }

  /* 남은 장수 카드(처음 한 번 · 규칙 창에도 같은 줄) */
  function shortCard(f, rem) {
    const t = () => `<span class="sct">${TK.one("f" + f)}</span>`;
    /* 12-05 대표 제보: 타일 6 + 글 2 를 한 줄에 늘어놓아 창 밖으로 넘침 → '터짐 3장' · '닫힘 n장' 두 묶음(타일 아래 이름) · 좁으면 묶음째 다음 줄 */
    const grp = (n, lab, col) => `<div class="scg"><div class="sct3">${Array(n).fill(0).map(t).join('')}</div><b style="color:${col}">${lab}</b></div>`;
    modal(`<h2>남은 ${rem}장이면 닫혀요</h2><p>손에서 세 장이 터진 그림은<br><b style="color:#ffe2a0">남은 ${rem}장만 한 줄에 모아도</b> 줄이 닫혀요</p>
      <div class="scrow">${grp(3, '손에서 터짐', '#9fb0bd')}<span class="scar">→</span>${grp(rem, `${rem}장이면 닫힘`, '#9ff0de')}</div>
      <p style="font-size:12px">그 그림 타일과 줄에 남은 장수가 표시돼요</p><div class="btns"><div class="bm" data-a="close">알겠어요</div></div>`, 220);
  }

  /* ---------- ③ 손 3칸 ---------- */
  /* 손 3칸: 판 아래 · 되돌리기/힌트 단추 위(엄지가 닿는 띠) — 칸 62×64 앱px(폴드에서도 54px 이상) */
  const HAND = { x: 62, y: 582, w: 266, h: 92, sp: 82 };
  /* 손 칸 수(3 · '한 칸 더' 4 · 5)에 맞춰 손 띠 폭과 칸 간격을 정함 — 폰 390 · 폴드 344 에서 넘치지 않게 */
  function handGeo() {
    const size = G && EM === 3 ? G.s.tsize : 3;
    HAND.sp = size <= 3 ? 82 : size === 4 ? 76 : 68;
    HAND.w = 40 + (size - 1) * HAND.sp + 62; HAND.x = Math.round((390 - HAND.w) / 2);
    const el = $('hand'); el.style.left = HAND.x + 'px'; el.style.width = HAND.w + 'px'; el.classList.toggle('wide', size >= 4);
  }
  /* 손 k 번째 타일의 칸 자리(큰 짐은 두 칸이라 앞 타일 무게만큼 밀림) */
  const unitsBefore = k => { let u = 0; const tr = G ? G.s.tray : []; for (let i = 0; i < k && i < tr.length; i++) u += tr[i].w || 1; return u + Math.max(0, k - tr.length); };
  const slotXY = k => ({ x: HAND.x + 20 + unitsBefore(k) * HAND.sp + 4, y: HAND.y + 14 + 4 });
  function drawHand() {
    if (EM !== 3 || !G) return;
    const tray = G.s.tray.concat(G.handPend), size = G.s.tsize;
    const cnt = {}; for (const t of tray) cnt[t.f] = (cnt[t.f] || 0) + (t.w || 1);
    const pairF = Object.keys(cnt).find(f => cnt[f] === 2);
    let used = 0; for (const t of tray) used += t.w || 1;
    const tense = used >= size - 1;
    const canIn = G.sel != null && FS.canTrayIn(G.s, G.sel);
    const flipOk = G.s.flips > 0;
    let h = `<div class="hcap">손<br>${size}칸</div>`, u = 0;
    for (const t of tray) {
      const w = t.w || 1, x = 20 + u * HAND.sp;
      h += `<div class="slot${w === 2 ? ' w2' : ''}${G.selHand === t.f ? ' sel' : ''}${G.handHide.has(t.id) ? ' hide' : ''}${flipOk ? ' flipok' : ''}" data-hf="${t.f}" data-id="${t.id}" style="left:${x}px${w === 2 ? `;width:${62 + HAND.sp}px` : ''}"><div class="ht"${w === 2 ? ` style="left:${(HAND.sp + 62) / 2 - 27}px"` : ''}>${faceHTML(t.f)}<div class="edge" style="background:${TK.edge(t.f, t.f)}"></div></div>${w === 2 ? '<div class="bigtag">큰 짐 · 두 장 몫</div>' : ''}</div>`;
      u += w;
    }
    for (let i = u; i < size; i++) {
      const x = 20 + i * HAND.sp;
      if (pairF != null && i === u) h += `<div class="slot want" style="left:${x}px">${ico(+pairF)}</div>`;
      else h += `<div class="slot" style="left:${x}px"></div>`;
    }
    let pill = '';
    const waitF = G.s.order ? Object.keys(cnt).find(f => cnt[f] >= 3 && !FS.mayGo(G.s, +f)) : null;
    if (waitF != null) pill = `깃발 차례를 기다려요 · ${NAME[waitF]}${josa(NAME[waitF], '은', '는')} 아직`;
    else if (used >= size) pill = '손이 꽉 찼어요 · 내려놓을 곳을 찾아요';
    else if (pairF != null) pill = `${NAME[pairF]} 2/3 · 한 장 더 모이면 터져요 · 남은 칸 ${size - used}`;
    else if (used === size - 1) pill = `남은 칸 ${size - used}`;
    else if (flipOk && tray.length) pill = `손의 타일을 톡 — 짝 그림으로 뒤집기 (${G.s.flips}번 남음)`;
    if (canIn) pill = '여기에 맡기기';
    h += pill ? `<div class="hlab${canIn ? ' in' : ''}"><span class="pill">${pill}</span></div>` : '';
    const el = $('hand');
    el.innerHTML = h;
    el.classList.toggle('tense', tense && !canIn);
    el.classList.toggle('target', canIn);
  }

  /* ---------- 고른 타일 · 놓을 곳 표시 ---------- */
  function targetsOf(c) {
    const s = G.s, out = { put: [], flip: [] };
    if (EM === 3 && G.selHand != null) { for (let j = 0; j < s.cols.length; j++) if (FS.canTrayOut(s, G.selHand, j)) out.put.push(j); return out; }
    if (c == null) return out;
    for (let j = 0; j < s.cols.length; j++) if (FS.canPlace(s, c, j)) out.put.push(j);
    if (FS.canFlip(s, c)) {
      const x = FS.clone(s); const t = FS.top(x.cols[c]); t.f ^= 1; x.flips++;
      for (let j = 0; j < s.cols.length; j++) if (!out.put.includes(j) && FS.canPlace(x, c, j)) out.flip.push(j);
    }
    return out;
  }
  function drawSel() {
    const s = G.s, c = G.sel;
    document.querySelectorAll('#board .ghost,#board .flipnote').forEach(e => e.remove());
    for (const el of EL.values()) el.classList.remove('sel', 'lift', 'dimt');
    const chip = $('chip');
    if (EM === 3) drawHand();
    if (EM === 3 && G.selHand != null) {
      const tg = targetsOf(null);
      for (let j = 0; j < s.cols.length; j++) {
        const e = colEl(j), isPut = tg.put.includes(j);
        e.classList.toggle('target', isPut); e.classList.remove('fliptarget'); e.classList.toggle('dim', !isPut);
        if (!isPut) for (const t of s.cols[j]) { const te = EL.get(t.id); if (te) te.classList.add('dimt'); }
        else { const g = document.createElement('div'); g.className = 'ghost'; g.style.top = (6 + s.cols[j].length * 26) + 'px'; g.innerHTML = svg('down'); e.appendChild(g); }
      }
      chip.className = 'chip'; return;
    }
    if (c == null || !s.cols[c].length) {
      G.sel = null;
      for (let j = 0; j < s.cols.length; j++) colEl(j).classList.remove('dim', 'target', 'fliptarget');
      chip.className = 'chip'; return;
    }
    const col = s.cols[c], r = FS.unitLen ? FS.unitLen(col) : FS.runLen(col);
    for (let i = col.length - r; i < col.length; i++) EL.get(col[i].id).classList.add(i === col.length - 1 ? 'sel' : 'lift');
    const tg = targetsOf(c);
    let noteDone = false;
    for (let j = 0; j < s.cols.length; j++) {
      const e = colEl(j), isPut = tg.put.includes(j), isFlip = tg.flip.includes(j);
      e.classList.toggle('target', isPut); e.classList.toggle('fliptarget', isFlip);
      const dim = j !== c && !isPut && !isFlip;
      e.classList.toggle('dim', dim);
      if (dim) for (const t of s.cols[j]) { const te = EL.get(t.id); if (te) te.classList.add('dimt'); }
      if (isPut || isFlip) {
        const g = document.createElement('div'); g.className = 'ghost' + (isFlip ? ' flip' : '');
        g.style.top = (6 + s.cols[j].length * 26) + 'px'; g.innerHTML = svg(isFlip ? 'flip' : 'down');
        e.appendChild(g);
        if (isFlip && !noteDone && G.lv.n <= 8) {
          noteDone = true;
          const nt = document.createElement('div'); nt.className = 'flipnote'; nt.innerHTML = '뒤집으면<br>여기도 OK';
          nt.style.left = (G.L.pos[j].x - 14) + 'px'; nt.style.top = (G.L.pos[j].y + G.L.colH + 4) + 'px';
          $('board').appendChild(nt);
        }
      }
    }
    if (EM !== 1 || STORY()) { chip.className = 'chip'; if (EM === 3) drawHand(); return; }
    /* 뒤집기 단추: 집은 타일 바로 아래 */
    const t = FS.top(col), back = t.f ^ 1, p = G.L.pos[c];
    /* 줄 아래 · 판 밖 첫 빈자리(타일을 가리지 않음) — 아래 가로줄이면 판 아래, 위 가로줄이면 두 가로줄 사이 대신 판 아래 */
    const a = toApp(p.x + 27, G.L.bh + 12);
    const lim = G.lv.flips ? `<span class="cnt">${FS.flipsLeft(s)}</span>` : '';
    chip.innerHTML = `${svg('flip')}뒤집기<span class="sw">${TK.one('f' + back)}</span>${lim}`;
    chip.className = 'chip on' + (FS.canFlip(s, c) ? '' : ' off') + (G.lv.n === 1 && !G.acted && SET.tapMove ? ' pulse' : '');
    const w = chip.offsetWidth || 130;
    let x = a.x - w / 2, y = a.y + 2;
    x = Math.max(8, Math.min(390 - w - 8, x));
    if (y + 44 > TOOLY - 4) y = TOOLY - 48;
    chip.style.left = x + 'px'; chip.style.top = y + 'px';
  }

  /* ---------- 입력 ---------- */
  function colAt(e) {
    const el = e.target.closest && e.target.closest('.col'); if (el) return +el.dataset.c;
    /* 타일은 pointer-events 없음 → 줄 위로 떨어짐. 여유: 줄 사이 틈은 가까운 줄로 */
    const r = $('board').getBoundingClientRect(); const s = G.L.s * SCALE;
    const bx = (e.clientX - r.left) / s, by = (e.clientY - r.top) / s;
    for (let c = 0; c < G.L.n; c++) { const p = G.L.pos[c]; if (bx >= p.x - 3 && bx <= p.x + 57 && by >= p.y - 6 && by <= p.y + G.L.colH + 14) return c; }
    return -1;
  }
  /* ---------- 끌기(스와이프)로 옮기기 — 기본 입력 (대표 11-19 "터치가 아니라 스와이프로") ----------
     끌기 / 탭 구분: 누른 뒤 10(앱 px) 넘게 움직이면 끌기 · 그 안에서 350ms 안에 떼면 탭 · 그보다 오래 누르고 안 움직이면 아무 일 없음
     흡착: 손가락이 줄 테두리에서 SNAP(28 앱 px) 안이면 그 줄로 빨려 듦 · 겹치면 '놓을 수 있는' 줄 중 가장 가까운 줄
     플릭: 놓을 줄에 흡착되지 않았고, 누른 지 250ms 안에 24(앱 px) 넘게 휙 밀고 뗐으면 → 민 방향 ±30° 안의 놓을 수 있는 줄 중 방향이 가장 맞는 줄
           (순간 속도 대신 '누른 뒤 뗄 때까지 시간'으로 잼 — 폰마다 터치 이벤트 간격이 달라 순간 속도가 흔들림)
     탭: ① 끝 타일 뒤집기 · ② '?' 에 연필 메모 · ③ 끝 타일을 손에 맡기기
     끄는 중 다른 손가락으로 '뒤집기' 단추(①) → 끌고 있는 타일이 뒤집힘(점선 줄이 실선으로 바뀜) */
  const DRAG = { MOVE: 10, TAP_MS: 350, SNAP: 28, FLICK_MS: 250, FLICK_D: 24, FLICK_DEG: 30 };
  let D = null;
  const appXY = e => { const r = $('app').getBoundingClientRect(); return { x: (e.clientX - r.left) / SCALE, y: (e.clientY - r.top) / SCALE }; };
  const colRect = c => { const p = G.L.pos[c], a = toApp(p.x, p.y); return { x: a.x, y: a.y, w: 54 * G.L.s, h: G.L.colH * G.L.s }; };
  const rectDist = (r, x, y) => Math.hypot(Math.max(r.x - x, 0, x - (r.x + r.w)), Math.max(r.y - y, 0, y - (r.y + r.h)));
  /* 끌던 것을 c(또는 'hand')에 놓으면 무슨 수가 되나 — 놓을 수 없으면 null */
  function dropMove(c) { const m = dropMove0(c); return m && tutAllows(m) ? m : null; }
  function dropMove0(c) {
    if (!D) return null;
    const s = G.s;
    if (D.kind === 'hand') return typeof c === 'number' && FS.canTrayOut(s, D.f, c) ? { k: 'tout', f: D.f, to: c } : null;
    if (c === 'hand') return EM === 3 && FS.canTrayIn(s, D.c) ? { k: 'tin', from: D.c } : null;
    if (c === D.c) return null;
    if (FS.canPlace(s, D.c, c)) return { k: 'm', from: D.c, to: c };
    if (EM === 1 && FS.canFlip(s, D.c)) { const x = FS.clone(s); FS.top(x.cols[D.c]).f ^= 1; x.flips++; if (FS.canPlace(x, D.c, c)) return { k: 'fm', from: D.c, to: c }; }
    return null;
  }
  function hoverAt(x, y) {
    const cand = [];
    for (let c = 0; c < G.L.n; c++) { const d = rectDist(colRect(c), x, y); if (d <= DRAG.SNAP) cand.push({ c, d, ok: !!dropMove(c) }); }
    if (EM === 3 && D.kind === 'col') { const d = rectDist({ x: HAND.x, y: HAND.y, w: HAND.w, h: HAND.h }, x, y); if (d <= DRAG.SNAP) cand.push({ c: 'hand', d, ok: !!dropMove('hand') }); }
    if (!cand.length) return null;
    cand.sort((a, b) => (b.ok - a.ok) || (a.d - b.d));
    return cand[0];
  }
  function flickTarget() {
    const now = D.trail[D.trail.length - 1];
    const dist = Math.hypot(now.x - D.x0, now.y - D.y0);
    if (now.t - D.t0 > DRAG.FLICK_MS || dist < DRAG.FLICK_D) return null;
    const dir = Math.atan2(now.y - D.y0, now.x - D.x0);
    let best = null;
    const all = [...Array(G.L.n).keys()].concat(EM === 3 && D.kind === 'col' ? ['hand'] : []);
    for (const c of all) {
      if (!dropMove(c)) continue;
      const r = c === 'hand' ? { x: HAND.x, y: HAND.y, w: HAND.w, h: HAND.h } : colRect(c);
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, ang = Math.atan2(cy - now.y, cx - now.x);
      let dd = Math.abs(ang - dir); if (dd > Math.PI) dd = 2 * Math.PI - dd;
      if (dd > DRAG.FLICK_DEG * Math.PI / 180) continue;
      /* 민 방향과 각도가 가장 가까운 줄(같으면 가까운 줄) — '가리킨 줄'로 가게 */
      const dist2 = Math.hypot(cx - now.x, cy - now.y), sc = dd * 200 + dist2 * 0.1;
      if (!best || sc < best.d) best = { c, d: sc };
    }
    return best ? best.c : null;
  }
  /* 판 층: 끄는 동안 · 되돌아가는 동안 · 놓은 뒤 내려앉는 동안 판을 맨 위 층으로 */
  let liftT = 0;
  function liftBoard(on, ms) {
    clearTimeout(liftT);
    if (on) { $('board').classList.add('lift'); if (ms) liftT = setTimeout(() => { if (!D || !D.started) $('board').classList.remove('lift'); }, ms * SPD); }
    else $('board').classList.remove('lift');
  }
  function dragEls() { return D.kind === 'col' ? D.ids.map(id => EL.get(id)).filter(Boolean) : []; }
  function startDrag() {
    const s = G.s;
    if (D.kind === 'col') {
      const col = s.cols[D.c], t = FS.top(col);
      if (!t || t.h) { D.dead = 1; return false; }
      const r = FS.unitLen ? FS.unitLen(col) : FS.runLen(col); if (!r) { D.dead = 1; toast('밧줄 아래 짝이 아직 ? 예요 · 먼저 열어요'); return false; }
      D.ids = col.slice(col.length - r).map(x => x.id);
      for (const el of dragEls()) { el.classList.add('drag'); el.style.zIndex = 400 + el._i; }
      liftBoard(true);
      G.sel = D.c; G.selHand = null;
    } else {
      if (!G.s.tray.some(t => t.f === D.f)) { D.dead = 1; return false; }
      D.ids = G.s.tray.filter(t => t.f === D.f).map(t => t.id);
      const proto = document.createElement('div'); proto.className = 't';
      proto.innerHTML = `<div class="shadow"></div><div class="edge" style="background:${TK.edge(D.f, D.f)}"></div><div class="box"><div class="fa">${faceHTML(D.f)}</div><div class="fb"></div></div>`;
      D.clone = flyClone(proto, D.x - 27, D.y - 28, 1.17); D.clone.classList.add('drag');
      for (const id of D.ids) G.handHide.add(id);
      G.selHand = D.f; G.sel = null; liftBoard(false); /* 손에서 끄는 타일이 판 뒤로 숨지 않게(QA 4) */
    }
    D.started = 1; G.dragging = 1;
    clearHintMark(); clearFinger();
    SND.play('pick'); buzz(6);
    drawSel();
    return true;
  }
  function follow() {
    if (D.kind === 'col') {
      const dx = (D.x - D.x0) / G.L.s, dy = (D.y - D.y0) / G.L.s;
      for (const el of dragEls()) el.style.transform = `translate(${dx}px,${dy - 10}px) scale(1.08)`;
    } else D.clone.style.transform = `translate(${D.x - 32}px,${D.y - 40}px) scale(1.25)`;
    const h = hoverAt(D.x, D.y), key = h ? String(h.c) : '';
    if (key !== D.hoverKey) {
      document.querySelectorAll('.col.hover,#hand.hover').forEach(e => e.classList.remove('hover'));
      if (h && h.ok) (h.c === 'hand' ? $('hand') : colEl(h.c)).classList.add('hover');
      if (h && h.ok) buzz(4);
      D.hoverKey = key;
    }
    D.hover = h;
  }
  /* 끌던 것 제자리로(부드럽게) */
  function snapBack(why, quiet) {
    const d = D; D = null; G.dragging = 0;
    document.querySelectorAll('.col.hover,#hand.hover').forEach(e => e.classList.remove('hover'));
    if (!d || !d.started) return;
    if (d.kind === 'col') {
      for (const el of d.ids.map(id => EL.get(id)).filter(Boolean)) {
        const cur = el.style.transform; el.style.transform = ''; el.classList.remove('drag'); el.style.zIndex = 10 + el._i;
        if (cur) el.animate([{ transform: cur }, { transform: 'translateY(-4px)', offset: .8 }, { transform: 'none' }], { duration: 240 * SPD + 1, easing: 'cubic-bezier(.3,.7,.4,1)' });
      }
      liftBoard(true, 280);
      G.sel = null;
    } else {
      const k = G.s.tray.findIndex(t => t.f === d.f), sl = slotXY(Math.max(0, k));
      const fl = d.clone; fl.animate([{ transform: fl.style.transform }, { transform: `translate(${sl.x}px,${sl.y}px) scale(1.17)` }], { duration: 220 * SPD + 1, easing: 'ease-out', fill: 'forwards' })
        .onfinish = () => { fl.remove(); for (const id of d.ids) G.handHide.delete(id); drawHand(); };
      G.selHand = null;
    }
    drawSel();
    if (!quiet) { SND.play('no'); if (why) toast(why); }
  }
  function cancelDrag() { if (D && D.started) snapBack('', true); D = null; if (G) G.dragging = 0; }
  function dropDrag() {
    if (G.busy) { setTimeout(dropDrag, 30); return; } /* 끄는 중 뒤집기 연출이 끝나길 기다림 */
    let c = D.hover && D.hover.ok ? D.hover.c : null, flick = false;
    /* 놓을 줄에 흡착되지 않았으면(제 줄 · 못 놓는 줄 위 포함) 빠르게 휙 민 경우에만 플릭 */
    if (c == null) { c = flickTarget(); flick = c != null; }
    const m = c != null ? dropMove(c) : null;
    if (!m) {
      if (G.tut) return snapBack('빛나는 곳으로 끌어 볼까요');
      if (D.hover && D.hover.c === D.c) return snapBack('', true);
      if (D.hover && typeof D.hover.c === 'number') { const hc = D.hover.c; snapBack((D.kind === 'hand' && FS.whyOrder && FS.whyOrder(G.s, { k: 'tout', f: D.f, to: hc })) || FS.whyNot(G.s, D.kind === 'hand' ? -1 : D.c, hc)); const e = colEl(hc); e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); return; }
      if (D.hover && D.hover.c === 'hand') return snapBack((FS.whyOrder && FS.whyOrder(G.s, { k: 'tin', from: D.c })) || '손이 꽉 찼어요 · 손의 타일을 먼저 내려놓아요');
      return snapBack('줄 가까이에 놓으면 옮겨져요');
    }
    const d = D; D = null; G.dragging = 0;
    document.querySelectorAll('.col.hover,#hand.hover').forEach(e => e.classList.remove('hover'));
    if (d.kind === 'col') {
      G.dragOff = { dx: (d.x - d.x0) / G.L.s, dy: (d.y - d.y0) / G.L.s - 10 };
      liftBoard(true, 800); /* 뒤집고 놓기(330ms) + 내려앉기까지 */
      for (const el of d.ids.map(id => EL.get(id)).filter(Boolean)) { el.style.transform = ''; el.classList.remove('drag'); }
    } else {
      G.dragApp = { x: d.x - 32, y: d.y - 40, sc: 1.25 };
      d.clone.remove(); for (const id of d.ids) G.handHide.delete(id);
    }
    G.lastFlick = flick ? m : null;
    act(m);
    G.dragOff = null; G.dragApp = null;
  }
  /* 탭: 안마다 한 가지 */
  function tapAction(t) {
    if (G.busy) { const tt = Date.now(); const wait = () => { if (!G.busy) tapAction(t); else if (Date.now() - tt < 700) setTimeout(wait, 25); }; setTimeout(wait, 25); return; }
    clearHintMark();
    if (t.kind === 'hand') {
      /* 9장: 손 칸 안에서 뒤집기(톡) */
      if (EM === 3 && t.f != null && G.s.flips > 0) { if (FS.canHandFlip(G.s, t.f)) act({ k: 'hf', f: t.f }); return; }
      if (EM === 3 && t.f != null && G.lv.flips) { SND.play('no'); toast('손 뒤집기를 다 썼어요 · 되돌리기로 아껴 볼까요'); return; }
      toast('손의 타일은 끌어서 줄에 놓아요'); return;
    }
    const c = t.c, col = G.s.cols[c];
    /* ② '?' 를 톡: 메모 없음(11-19 대표 두 번째 피드백 — 메모가 진짜 뒤집힌 타일로 보임) · 그 '?' 만 살짝 흔들고 한 줄 */
    if (EM === 2 && col.length && memoTarget(c, t.ev)) { qNudge(c, t.ev); return; }
    if (!col.length) { toast('빈 줄이에요 · 줄 끝 타일을 끌어다 놓아요'); return; }
    if (EM === 1) { doFlip(c); return; }
    if (EM === 3) { if (FS.canTrayIn(G.s, c)) act({ k: 'tin', from: c }); else { SND.play('no'); toast((FS.whyOrder && FS.whyOrder(G.s, { k: 'tin', from: c })) || '손이 꽉 찼어요 · 손의 타일을 먼저 내려놓아요'); shakeEl($('hand')); } return; }
    toast('줄 끝 타일은 끌어서 옮겨요');
  }
  function qNudge(c, ev) {
    const col = G.s.cols[c], r = $('board').getBoundingClientRect(), sc = G.L.s * SCALE;
    const i = Math.max(0, Math.min(col.length - 1, Math.floor(((ev.clientY - r.top) / sc - G.L.pos[c].y - 6) / 26)));
    const el = EL.get(col[i].id); if (el) el.animate([{ transform: 'none' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 220 });
    SND.play('ui'); toast('? 는 위가 비면 열려요 · 금실과 색으로 미리 읽어 봐요');
  }
  function memoTarget(c, ev) {
    const col = G.s.cols[c], r = $('board').getBoundingClientRect(), sc = G.L.s * SCALE;
    const by = (ev.clientY - r.top) / sc - G.L.pos[c].y - 6;
    const i = Math.max(0, Math.min(col.length - 1, Math.floor(by / 26)));
    return col[i] && col[i].h;
  }

  $('game').addEventListener('pointerdown', e => {
    SND.init();
    if (SCR !== 'game' || !G) return;
    G.idle = 0; clearFinger();
    if (e.target.closest('#tutskip')) { cancelDrag(); SND.play('ui'); tutFinish(true); return; }
    if (e.target.closest('#b-pause')) { cancelDrag(); SND.play('ui'); pauseSheet(); return; }
    if (e.target.closest('#b-gear')) { cancelDrag(); SND.play('ui'); settingsSheet(true); return; }
    if (e.target.closest('#b-undo')) { cancelDrag(); doUndo(false); return; }
    if (e.target.closest('#b-hint')) { cancelDrag(); doHint(); return; }
    if (e.target.closest('#b-rules')) { cancelDrag(); SND.play('ui'); track('rules_open', { lv: G.lv.n || 'daily', from: 'game' }); rulesSheet(); return; }
    if (e.target.closest('#b-flip')) { flipButton(); return; }
    if (e.target.closest('#chip')) { if (D && D.started && D.kind === 'col') flipWhileDrag(); else if (G.sel != null) doFlip(G.sel); return; }
    if (D) return; /* 두 번째 손가락은 끌기에 쓰지 않음(단추만) */
    const c0 = colAt(e);
    if (c0 >= 0) G.lastCol = c0;
    if (e.button === 2 && EM === 1) { if (c0 >= 0 && G.s.cols[c0].length && !G.busy) { G.sel = c0; doFlip(c0); } return; }
    if (SET.tapMove) {
      /* 예전 방식: 눌러 고르고 눌러 놓기 */
      if (G.busy) return;
      if (EM === 3 && e.target.closest('#hand')) { handTap(e); return; }
      if (EM === 2 && c0 >= 0 && G.s.cols[c0].length && memoTarget(c0, e)) { qNudge(c0, e); return; }
      if (c0 < 0) { if (G.sel != null) { G.sel = null; drawSel(); } return; }
      tapCol(c0); return;
    }
    const p = appXY(e);
    if (EM === 3 && e.target.closest('#hand')) {
      const sl = e.target.closest('[data-hf]');
      D = { pid: e.pointerId, kind: 'hand', f: sl ? +sl.dataset.hf : null, x0: p.x, y0: p.y, x: p.x, y: p.y, t0: Date.now(), trail: [{ x: p.x, y: p.y, t: Date.now() }], ev: e };
      if (!sl) D.dead = 1;
    } else {
      if (c0 < 0) return;
      D = { pid: e.pointerId, kind: 'col', c: c0, x0: p.x, y0: p.y, x: p.x, y: p.y, t0: Date.now(), trail: [{ x: p.x, y: p.y, t: Date.now() }], ev: e };
    }
    try { $('game').setPointerCapture(e.pointerId); } catch (er) { /* 캡처 못 해도 window 로 받음 */ }
  });
  addEventListener('pointermove', e => {
    if (!D || e.pointerId !== D.pid || !G) return;
    const p = appXY(e); D.x = p.x; D.y = p.y; D.trail.push({ x: p.x, y: p.y, t: Date.now() }); if (D.trail.length > 12) D.trail.shift();
    if (D.dead) return;
    if (!D.started) {
      if (Math.hypot(p.x - D.x0, p.y - D.y0) < DRAG.MOVE || G.busy) return;
      if (!startDrag()) return;
    }
    follow();
  });
  function endPointer(e, cancelled) {
    if (!D || e.pointerId !== D.pid || !G) return;
    const p = appXY(e); D.x = p.x; D.y = p.y; D.trail.push({ x: p.x, y: p.y, t: Date.now() });
    if (D.started) { if (cancelled) snapBack('', true); else { follow(); dropDrag(); } return; }
    const d = D; D = null;
    if (!cancelled && !d.dead && Date.now() - d.t0 < DRAG.TAP_MS && Math.hypot(p.x - d.x0, p.y - d.y0) < DRAG.MOVE) tapAction(d);
    else if (!cancelled && d.kind === 'hand' && d.dead) toast('줄 끝 타일을 끌어 여기 놓으면 손에 맡겨요');
  }
  addEventListener('pointerup', e => endPointer(e, false));
  addEventListener('pointercancel', e => endPointer(e, true));
  /* ① 끄는 중 뒤집기: 끌고 있는 끝 타일이 뒤집혀 그 줄의 덩어리가 새로 정해짐 */
  function flipWhileDrag() {
    if (G.busy || !FS.canFlip(G.s, D.c)) { SND.play('no'); toast(FS.canFlip(G.s, D.c) ? '' : '뒤집기를 다 썼어요'); return; }
    const old = D.ids.slice();
    const tid = FS.top(G.s.cols[D.c]).id;
    act({ k: 'f', c: D.c, keepDrag: 1 });
    const col = G.s.cols[D.c];
    if (!col.length || !D) { D = null; G.dragging = 0; return; } /* 뒤집자마자 닫힘 */
    const r = FS.runLen(col); D.ids = col.slice(col.length - r).map(x => x.id);
    for (const id of old) if (!D.ids.includes(id)) { const el = EL.get(id); if (el) { el.style.transform = ''; el.classList.remove('drag'); } }
    for (const el of dragEls()) { el.classList.add('drag'); el.style.zIndex = 400 + el._i; }
    void tid;
    G.sel = D.c; drawSel(); D.hoverKey = null; follow();
  }

  $('game').addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (SCR !== 'game' || !G) return;
    if ($('modal').classList.contains('on')) { if (e.key === 'Escape') closeModal(); return; }
    SND.init();
    if (e.key === ' ') { e.preventDefault(); if (D && D.started && D.kind === 'col') flipWhileDrag(); else if (G.sel != null) doFlip(G.sel); }
    else if (e.key === 'z' || e.key === 'Z') doUndo(false);
    else if (e.key === 'h' || e.key === 'H') doHint();
    else if (e.key === 'Escape') { if (G.sel != null) { G.sel = null; drawSel(); } else pauseSheet(); }
  });

  function tapCol(c) {
    const s = G.s;
    clearHintMark();
    if (EM === 3 && G.selHand != null) {
      const f = G.selHand;
      if (FS.canTrayOut(s, f, c)) { act({ k: 'tout', f, to: c }); return; }
      G.selHand = null; drawSel();
      rejectCol(c, FS.whyNot(s, -1, c)); return;
    }
    if (G.sel == null) {
      if (!s.cols[c].length) { rejectCol(c, '빈 줄이에요 · 먼저 줄 끝 타일을 집어요'); return; }
      select(c); return;
    }
    if (c === G.sel) { G.sel = null; drawSel(); SND.play('ui'); return; }
    const tg = targetsOf(G.sel);
    if (tg.put.includes(c)) { act({ k: 'm', from: G.sel, to: c }); return; }
    if (tg.flip.includes(c)) { act({ k: 'fm', from: G.sel, to: c }); return; }
    /* 놓을 수 없는 곳: 부드럽게 거절 · 같은 줄을 한 번 더 누르면 그 줄을 집음 */
    if (G.lastNo === c && s.cols[c].length) { G.lastNo = -1; select(c); return; }
    G.lastNo = c;
    rejectCol(c, FS.whyNot(s, G.sel, c));
  }
  function select(c) {
    G.sel = c; G.lastNo = -1; G.selHand = null; SND.play('pick'); buzz(6); drawSel();
  }
  /* ③ 손 누르기: 줄 끝을 집고 있으면 맡기기 · 아니면 손의 그림 고르기 */
  function handTap(e) {
    clearHintMark();
    if (G.sel != null) {
      if (FS.canTrayIn(G.s, G.sel)) { act({ k: 'tin', from: G.sel }); return; }
      SND.play('no'); buzz(12); toast('손이 꽉 찼어요 · 손의 타일을 먼저 내려놓아요'); shakeEl($('hand')); return;
    }
    const sl = e.target.closest('[data-hf]');
    if (!sl) { toast('줄 끝 타일을 집은 뒤 손을 누르면 맡겨요'); return; }
    const f = +sl.dataset.hf;
    G.selHand = G.selHand === f ? null : f;
    SND.play(G.selHand == null ? 'ui' : 'pick'); buzz(6);
    drawSel();
  }
  function shakeEl(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  /* ② 연필 메모: 메모 모드에서 '?' 를 누르면 짝 두 그림 → 지움 순서로 적힘 */

  function rejectCol(c, why) {
    SND.play('no'); buzz(12);
    const e = colEl(c); e.classList.remove('no'); void e.offsetWidth; e.classList.add('no');
    toast(why);
  }

  /* ---------- 수 두기 + 연출 ---------- */
  function act(m) {
    if (G.busy) return;
    if (G.tut && !m.keepDrag && !tutAllows(m)) { SND.play('no'); toast('빛나는 곳을 따라 해 볼까요'); return; }
    /* 뒤집을 수 없는 이유를 정확히(12-05: 예전엔 굵은 테 짐 · '?' 도 '뒤집기를 다 썼어요'라 나와 제한 없는 판 45 에서 횟수 제한이 있는 줄 알게 됨) */
    if ((m.k === 'f' || m.k === 'fm') && !FS.canFlip(G.s, m.k === 'f' ? m.c : m.from)) { rejectCol(m.k === 'f' ? m.c : m.from, flipWhy(m.k === 'f' ? m.c : m.from)); return; }
    clearHintMark();
    G.hist.push({ s: FS.clone(G.s), score: G.score, flipCloses: G.flipCloses });
    const ev = FS.apply(G.s, m);
    /* 긴 판(기준 40수 넘음) 진행 저장 — 나갔다 와도 그 자리에서(사업 요청 11) */
    if (MODE === 3 && !G.tut && !G.lv.daily && G.lv.par > 40) { (G.mv || (G.mv = [])).push(m.keepDrag ? { k: m.k, c: m.c } : m); PW().resume[G.lv.n] = { mv: G.mv, t: Date.now(), sig: lvSig(G.lv) }; save(); }
    if (MODE === 3 && !G.tut) { G.deadTry = 0; deadCheck(); stallCheck(ev); }
    /* 12-09 테스터 시트 14: 마지막 얼음 · 건넴을 쓴 순간 — 다 맞췄으면 그대로 클리어 · 아니면 '끝난 게 아니라 옮기기는 계속'을 한 줄로(못 푸는 길이면 막다른 길 창이 대신 뜸) */
    const usedLast = G.lv.flips && ((EM === 1 && (m.k === 'f' || m.k === 'fm') && FS.flipsLeft(G.s) === 0) || (EM === 3 && ev.some(e => e.k === 'hflip') && G.s.flips === 0));
    if (usedLast && !FS.won(G.s)) setTimeout(() => { if (G && !FS.won(G.s) && !$('modal').classList.contains('on') && !G.stuckSeen) toast(EM === 1 ? '마지막 얼음이에요 · 이제 옮기기로 맞춰요' : '마지막 건넴이에요 · 이제 옮기기로 맞춰요', 'warm', 2600); }, 900 * SPD);
    if (m.k === 'f' || m.k === 'fm') { G.tutorFlipDone = true; }
    /* 뒤집은 뒤 그 줄을 계속 집고 있을지: 탭으로 옮기기 방식 · 끄는 중 뒤집기일 때만(스와이프 방식의 탭 뒤집기는 내려놓음) */
    const keepSel = m.k === 'f' && G.s.cols[m.c].length && (SET.tapMove || m.keepDrag) ? m.c : null;
    G.acted = 1;
    /* 집은 표시 · 놓을 곳 · 뒤집기 단추는 바로 내림(돌고 있는 타일의 들림은 연출이 맡음) */
    const flipEl = (m.k === 'f' || m.k === 'fm') ? EL.get(ev.find(e => e.k === 'flip').id) : null;
    G.sel = null; G.selHand = null;
    if (EM === 3) for (const e of ev) { if (e.k === 'tin') e.ids.forEach(id => G.handHide.add(id)); if (e.k === 'burst') for (const id of e.ids) G.handPend.push({ id, f: e.f }); }
    drawSel();
    if (flipEl) flipEl.classList.add('sel');
    animate(ev, m, () => {
      if (G.sel == null && keepSel != null && G.s.cols[keepSel].length) { G.sel = keepSel; drawSel(); }
    });
    if (G.tut) tutDid(m);
  }
  /* 얼음 · 건넴이 모자라 이미 못 푸는 길이면 바로 알림(해결기 판정 · 요청 4) — 연출 뒤에 짧게 */
  /* 막다른 길 바로 알림(QA 2 · 8 근본 원인 — 예전엔 '둘 수가 하나도 없을 때'만 알렸고, 둘 수는 있지만 끝까지 못 가는 길은 말없이 헤매게 됨)
     모든 방식 · 매 수 뒤: 해결기가 지금 판을 못 풀고(넓은 폭으로 한 번 더) 몇 수 전 판은 풂 → 그 수만큼 되돌리라고 창으로 · 해결기가 시간 안에 모르면 말하지 않음 */
  const DEAD_TIERS = [[60, 300], [250, 1500], [600, 3500]];
  const solveT = (s, w, ms) => (EM === 2 ? FS.solve(s, w, 200, { ms, timeout: 1 }) : FS.solve(s, w, 240, { ms, timeout: 1 }));
  /* 일꾼(deadworker.js)이 넓은 해결기를 화면 밖에서 돌림 — 새 수를 두면 하던 일은 버리고 새로(늦게 온 답은 판 · 수가 같을 때만 씀) · 일꾼을 못 쓰면 예전처럼 이 화면에서 단계별로 */
  let DW = null, DWbusy = 0, DWid = 0;
  function dwPost(msg) {
    try {
      if (DW && DWbusy) { DW.terminate(); DW = null; }
      if (!DW) { DW = new Worker('src/deadworker.js'); DW.onmessage = e => { DWbusy = 0; dwDone(e.data); }; DW.onerror = () => { DWbusy = 0; DW = null; DEAD_NOWORKER = 1; }; }
      DWbusy = 1; DW.postMessage(msg); return true;
    } catch (e) { DEAD_NOWORKER = 1; return false; }
  }
  let DEAD_NOWORKER = 0, DWreq = null;
  function dwDone(r) {
    const q = DWreq; if (!q || r.id !== q.id || G !== q.g || G.gen !== q.gen || G.hist.length !== q.n0) return;
    DWreq = null;
    if (r.res !== 'dead') return;
    showDead(r.k);
  }
  function showDead(k) {
    if (!G || G.busy || D || $('modal').classList.contains('on') || FS.won(G.s)) return;
    G.deadK = k; G.stuckSeen = 1; G.progMax = Math.max(G.progMax || 0, FS.progress(G.s));
    if (G.lv.flips) { G.iceShort = 1; track('ice_short', { lv: G.lv.n, mode: modeOf(G.lv), k }); }
    G.softK = k;
    if (k && contEligible()) { contSheet(); return; }
    const iceN = EM === 1 ? FS.flipsLeft(G.s) : G.s.flips, nm0 = EM === 1 ? '얼음' : '건넴';
    deadSheet(k, G.lv.flips ? (iceN > 0 ? `남은 ${nm0} ${iceN}${EM === 1 ? '개' : '번'}로는 남은 짝을 다 못 맞춰요.` : `${nm0} 없이 옮기기만으로는 남은 짝을 못 맞춰요.`) : '', G.lv.flips ? (EM === 1 ? 'ice' : 'handoff') : '');
  }
  /* 헤맴 알림(구조적 안전망 · QA 12-04): 해결기가 시간 안에 판정 못 하는 큰 판에서도 — 같은 판 모양이 세 번째로 나오거나,
     닫힘 · 터짐 · 새로 열림 없이 (기준 수의 절반, 최소 14수) 이어지면 [힌트][처음부터 다시][계속] 창 · 한 번 뜨면 다시 그만큼 지나야 또 뜸 */
  function stallCheck(ev) {
    const prog = ev.some(e => e.k === 'close' || e.k === 'burst' || e.k === 'reveal');
    if (prog) { G.idleMv = 0; } else G.idleMv = (G.idleMv || 0) + 1;
    const k = FS.key(G.s); G.seen = G.seen || new Map(); const c = (G.seen.get(k) || 0) + 1; G.seen.set(k, c);
    const lim = Math.max(14, Math.ceil(G.lv.par / 2));
    if ((c >= 3 || G.idleMv >= lim) && !(G.stallAt && G.s.moves - G.stallAt < lim)) {
      G.stallAt = G.s.moves;
      setTimeout(() => {
        if (!G || G.busy || D || $('modal').classList.contains('on') || FS.won(G.s)) return;
        track('stall', { lv: G.lv.n, mode: modeOf(G.lv), rep: c, idle: G.idleMv });
        stallSheet(c);
      }, 900 * SPD);
    }
  }
  function deadCheck() {
    const g = G, gen = G.gen, n0 = G.hist.length;
    setTimeout(() => {
      if (G !== g || G.gen !== gen || G.hist.length !== n0 || FS.won(G.s)) return;
      /* 빠른 확인은 여기서(폭 60 · 0.3초) — 풀리면 끝 · 아니면 일꾼에게 넓게 */
      const r0 = solveT(G.s, 60, 300); if (r0 && r0.path) return;
      if (!DEAD_NOWORKER) {
        const hist = []; for (let i = 1; i <= Math.min(10, G.hist.length); i++) hist.push(G.hist[G.hist.length - i].s);
        DWreq = { id: ++DWid, g, gen, n0 };
        if (dwPost({ id: DWid, em: EM, s: G.s, hist })) return;
      }
      /* 일꾼 없음: 이 화면에서 단계별(예전 방식) */
      const tier = DEAD_TIERS[G.deadTry || 0];
      const r = solveT(G.s, tier[0], tier[1]);
      if (r && r.path) return;
      if ((G.deadTry || 0) < DEAD_TIERS.length - 1) { G.deadTry = (G.deadTry || 0) + 1; setTimeout(() => { if (G === g && G.hist.length === n0) deadCheck(); }, 120); return; }
      if (r && r.timeout) return;
      let k = 0; for (let i = 1; i <= Math.min(10, G.hist.length); i++) { const q = solveT(G.hist[G.hist.length - i].s, 120, 300); if (q && q.path) { k = i; break; } }
      showDead(k);
    }, 650 * SPD);
  }
  function stallSheet(c) {
    modal(`<h2>길이 잘 안 보이나요?</h2><p>${c >= 3 ? '같은 모양으로 돌아왔어요' : '한동안 줄이 닫히지 않았어요'}<br>힌트는 지금 실제로 되는 한 수를 짚어 줘요</p><div class="btns">${G.hint > 0 || PW().hints > 0 ? '<div class="bm" data-a="stallhint">힌트 보기</div>' : ''}<div class="bs" data-a="restart">처음부터 다시 (무료)</div><div class="bs" data-a="close">계속하기</div></div>`, 260);
  }
  /* 긴 판 이어 하기: 저장된 수를 조용히 다시 둠(둘 수 없는 수가 나오면 거기까지) */
  /* 판 지문(12-06 판 모양 다시 만듦): 이어 하기 기록은 그 판 모양일 때만 — 판이 바뀐 뒤(v0.7.4 전 기록 · 지문 없음)면 조용히 지움 */
  const lvSig = lv => { const t = lv.H + '#' + (lv.flips || 0) + '#' + lv.cols.join('|'); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
  function resumeOffer(lv) {
    const R = PW().resume[lv.n]; if (R && R.sig !== lvSig(lv)) { delete PW().resume[lv.n]; save(); return; }
    if (!R || !R.mv || !R.mv.length || lv.par <= 40) return;
    setTimeout(() => { if (G && G.lv === lv && !G.s.moves && !G.limitAfter && !G.guideAfter) resumeSheet(R.mv.length); }, 500 * SPD);
  }
  function resumeSheet(n) { modal(`<h2>이어서 할까요?</h2><p>지난번에 ${n}수까지 두었어요</p><div class="btns"><div class="bm" data-a="resumego">그 자리에서 이어서</div><div class="bs" data-a="resumeno">처음부터</div></div>`, 260); }
  function undoAdSheet() { modal(`<h2>되돌리기</h2><p>무료 되돌리기를 썼어요<br>광고를 보면 한 번 더 되돌릴 수 있어요</p><div class="btns"><div class="bm" data-a="undoad" data-k="1">광고 보고 되돌리기</div><div class="bs" data-a="close">괜찮아요</div></div>`, 260); }
  function resumeApply() {
    const R = PW().resume[G.lv.n]; if (!R) return;
    G.mv = [];
    for (const m of R.mv) {
      const ok = FS.moves(G.s, { all: 1 }).some(x => x.k === m.k && x.from === m.from && x.to === m.to && x.c === m.c && x.f === m.f) || (m.k === 'fm' && FS.canFlip(G.s, m.from));
      if (!ok) break;
      G.hist.push({ s: FS.clone(G.s), score: G.score, flipCloses: G.flipCloses }); FS.apply(G.s, m); G.mv.push(m);
    }
    G.shown = G.s.closed; G.acted = 1;
    renderAll(false); drawHud(); drawSides();
    toast(`${G.mv.length}수 자리에서 이어요`, 'warm');
  }
  function doFlip(c) {
    if (G.busy) return;
    if (!G.s.cols[c].length) return;
    act({ k: 'f', c });
  }

  /* 연출 순서: 뒤집기(0) → 날아가 앉기 → [여기서 손 풀림] → 닫힘 · 이웃 공개 · 연쇄(배경에서 계속)
     닫히는 타일은 EL 에서 떼어 DYING 으로 — 다음 수를 바로 둬도 그림 = 상태가 어긋나지 않음 */
  function animate(ev, m, done) {
    G.busy++;
    const s = G.s, gen = G.gen;
    let t0 = 0;
    const at = (ms, fn) => setTimeout(() => { if (G && G.gen === gen) fn(); }, ms * SPD);
    const closes = ev.filter(e => e.k === 'close');
    const closedIds = new Set(); closes.forEach(e => e.ids.forEach(id => closedIds.add(id)));
    /* 뒤집기 */
    const flipEv = ev.find(e => e.k === 'flip');
    if (flipEv) {
      spin(EL.get(flipEv.id), flipEv.f, 0);
      SND.play('flip'); buzz(10);
      t0 = 330;
    }
    /* 옮기기: 포물선으로 날아가 '착' */
    const mv = ev.find(e => e.k === 'move');
    if (mv) {
      const dstLen = s.cols[mv.to].length;
      const landing = mv.ids.map((id, k) => {
        if (closedIds.has(id)) { const ce = closes.find(e => e.ids.includes(id)); return { c: ce.c, i: ce.ids.indexOf(id), n: ce.ids.length }; }
        return { c: mv.to, i: dstLen - mv.ids.length + k, n: dstLen };
      });
      const off = G.dragOff;
      mv.ids.forEach((id, k) => {
        const el = EL.get(id), from = tilePos(el._c, el._i), L = landing[k], to = tilePos(L.c, L.i);
        place(el, L.c, L.i, L.i === L.n - 1);
        el.classList.add('flying'); el.style.zIndex = 300 + k;
        /* 끌어서 놓았으면 손가락 자리에서 짧게 내려앉고, 탭/플릭이면 포물선 */
        const dx = from.x - to.x + (off ? off.dx : 0), dy = from.y - to.y + (off ? off.dy : 0);
        const lift = off && !G.lastFlick ? 6 : Math.min(70, 26 + Math.abs(dx) * 0.12);
        el.animate([
          { transform: off ? `translate(${dx}px,${dy}px) scale(1.08)` : `translate(${dx}px,${dy}px) translateY(8px) scale(1.07)` },
          { transform: `translate(${dx * 0.5}px,${dy * 0.5 - lift}px) scale(1.1)`, offset: 0.45 },
          { transform: 'translate(0,0) scale(1.04,0.94)', offset: 0.86 },
          { transform: 'none' }], { duration: 240 * SPD + 1, delay: (t0 + k * 34) * SPD, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' })
          .onfinish = () => { el.classList.remove('flying'); el.style.zIndex = 10 + L.i; };
      });
      at(t0 + 210 + mv.ids.length * 34, () => { SND.play('drop', mv.ids.length); buzz(14); });
      t0 += 250 + mv.ids.length * 34;
    }
    /* ③ 손에 맡기기: 판의 타일이 손 칸으로 날아감 */
    const tin = ev.find(e => e.k === 'tin');
    if (tin) {
      const off = G.dragOff || { dx: 0, dy: 0 };
      tin.ids.forEach((id, k) => {
        const el = EL.get(id); if (!el) return;
        const from = tilePos(el._c, el._i), a = toApp(from.x + off.dx, from.y + off.dy), sl = slotXY(tin.slot + k);
        const fl = flyClone(el, a.x, a.y, G.L.s);
        fl.querySelectorAll('.rope').forEach(r => r.remove());
        el.remove(); EL.delete(id);
        fl.animate([{ transform: `translate(${a.x}px,${a.y}px) scale(${G.L.s})` }, { transform: `translate(${(a.x + sl.x) / 2}px,${Math.min(a.y, sl.y) - 40}px) scale(${(G.L.s + 1.17) / 2})`, offset: .5 }, { transform: `translate(${sl.x}px,${sl.y}px) scale(1.17)` }],
          { duration: 300 * SPD + 1, delay: k * 40 * SPD, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' }).onfinish = () => { fl.remove(); G.handHide.delete(id); drawHand(); };
      });
      if (tin.cut) at(200, () => fxPop('매듭 풀림', HAND.x + HAND.w / 2 - 30, HAND.y - 28, 'teal'));
      at(260, () => { SND.play('drop', tin.ids.length); buzz(10); });
      t0 += 310 + (tin.ids.length - 1) * 40;
    }
    /* 9장: 손 칸 안에서 뒤집기 */
    const hfl = ev.find(e => e.k === 'hflip');
    if (hfl) {
      drawHand();
      const sl = $('hand').querySelector(`[data-id="${hfl.id}"]`); if (sl) { sl.classList.add('spin'); }
      SND.play('flip'); buzz(10);
      t0 += 260;
    }
    /* ③ 손에서 내려놓기: 손 칸 → 줄 */
    const tout = ev.find(e => e.k === 'tout');
    if (tout) {
      liftBoard(false);
      const dstLen = s.cols[tout.to].length;
      tout.ids.forEach((id, k) => {
        const ce = closes.find(e => e.ids.includes(id));
        const L = ce ? { c: ce.c, i: ce.ids.indexOf(id), n: ce.ids.length } : { c: tout.to, i: dstLen - tout.ids.length + k, n: dstLen };
        const t = { id, f: tout.f, h: false };
        const el = mkTile(t); paint(el, t.f, false); place(el, L.c, L.i, L.i === L.n - 1);
        el.style.visibility = 'hidden';
        const to = tilePos(L.c, L.i), b = toApp(to.x, to.y);
        const sl = G.dragApp ? { x: G.dragApp.x, y: G.dragApp.y - k * 8 } : slotXY(Math.max(0, G.s.tray.length + k)), ssc = G.dragApp ? G.dragApp.sc : 1.17;
        const fl = flyClone(el, sl.x, sl.y, ssc, t);
        fl.animate([{ transform: `translate(${sl.x}px,${sl.y}px) scale(${ssc})` }, { transform: `translate(${(b.x + sl.x) / 2}px,${Math.min(b.y, sl.y) - 30}px) scale(${(G.L.s + 1.17) / 2})`, offset: .45 }, { transform: `translate(${b.x}px,${b.y}px) scale(${G.L.s})` }],
          { duration: 280 * SPD + 1, delay: k * 40 * SPD, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' }).onfinish = () => { fl.remove(); el.style.visibility = ''; };
      });
      at(250 + tout.ids.length * 40, () => { SND.play('drop', tout.ids.length); buzz(14); });
      t0 += 300 + tout.ids.length * 40;
    }
    /* 닫히는 타일은 떼어 둠 */
    for (const id of closedIds) { const el = EL.get(id); if (el) { DYING.set(id, el); EL.delete(id); } }
    /* 공개될 타일은 연출 전까지 '?' 그대로 */
    for (const e of ev) if (e.k === 'reveal') e.ids.forEach(id => PENDING.add(id));
    /* 끝 타일 공개(옮긴 뒤 드러난 '?') */
    for (const e of ev.filter(e => e.k === 'reveal' && e.why === 'top')) {
      at(Math.max(0, t0 - 140), () => { for (const id of e.ids) { revealTile(id); if (EM === 2) checkMemo(id); } SND.play('reveal', 1); });
    }
    /* 닫힘 · 이웃 공개 · 연쇄 */
    const steps = [...new Set(ev.filter(e => e.step > 0).map(e => e.step))].sort((a, b) => a - b);
    let chainN = 0, revealedTotal = 0;
    const flipFirst = !!flipEv;
    const STEP = 560;
    /* 단계 시각(앱 ms · t0 기준): 기본은 단계마다 560ms
       12-05 테스터: 출항 순서 판에서 1번 깃발 줄을 마지막에 맞추면 기다리던 줄들이 한 줄씩 560ms 간격으로 떠나며(+ 매번 화면 흔들림) 너무 길고 요란했음
       → 두 번째 단계부터 '떠나기만 하는 단계'(닫힘 · 깃발 · 닻만 있고 터짐 · 공개 없음)는 한 묶음으로 짧게 겹쳐 떠남(90ms 간격) · 흔들림 없음 · 판 판정은 그대로 */
    const plain = st => ev.every(e => e.step !== st || e.k === 'close' || e.k === 'flag' || e.k === 'unlock');
    const STT = []; let acc = 0, lastPlain = false;
    steps.forEach((st, k) => {
      const grp = !!G.s.order && k > 0 && plain(st) && ev.some(e => e.step < st && (e.k === 'close' || e.k === 'burst'));
      acc += k === 0 ? 0 : grp ? (lastPlain ? 90 : 420) : STEP; STT.push(acc); lastPlain = grp;
    });
    G.cascade = STT.length > 1 && STT[STT.length - 1] < (STT.length - 1) * STEP;
    const stepEnd = steps.length ? STT[STT.length - 1] + (G.cascade ? 420 : STEP) : 0;
    steps.forEach((st, k) => {
      const T = t0 + 10 + STT[k];
      ev.filter(e => e.step === st && e.k === 'burst').forEach(e => at(T + 60, () => burstFx(e)));
      ev.filter(e => e.step === st && e.k === 'close').forEach(e => { chainN++; const n = chainN, lite = G.cascade && k > 0; at(T, () => closeFx(e, n, flipFirst && n === 1, lite)); });
      ev.filter(e => e.step === st && e.k === 'reveal').forEach(e => {
        revealedTotal += e.ids.length;
        at(T + 280, () => {
          e.ids.forEach((id, j) => at(j * 70, () => revealTile(id)));
          SND.play('reveal', e.ids.length);
          const p = G.L.pos[e.c], a = toApp(p.x + 27, p.y);
          fxPop(`? ${e.ids.length}장 열림`, a.x - 34, a.y - 26, 'teal');
          if (!PROG.seen.nb) { PROG.seen.nb = 1; save(); at(500, () => toast('줄을 닫으면 양옆 ?가 열려요', 'warm', 3000)); }
        });
      });
    });
    /* 출항 순서 깃발이 넘어감 · 닻이 오름 — 트릭이 처음 작동하는 순간 칭찬 한 줄(tricks.md 6절 3) */
    steps.forEach((st, k) => {
      const T = t0 + 10 + STT[k];
      ev.filter(e => e.step === st && e.k === 'flag').forEach(e => at(T + 360, () => { drawStoryHud(); const fl = document.querySelectorAll('#flags .flag')[e.idx - 1]; if (fl) fl.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-8px) rotate(-6deg)' }, { transform: 'translateY(0)' }], { duration: 420 }); SND.play('star', Math.min(2, e.idx - 1)); if (!G.flagCheer) { G.flagCheer = 1; praise(trickText('order', G.lv).cheer || '순서를 맞췄어요', s.order.idx < s.order.seq.length ? `다음 깃발 · ${NAME[s.order.seq[s.order.idx]]}` : '깃발이 다 올랐어요 · 이제 순서 없이'); } }));
      ev.filter(e => e.step === st && e.k === 'unlock').forEach(e => at(T + 420, () => { const ce = colEl(e.c); drawStoryHud(); if (ce) ce.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 380, easing: 'ease-out' }); SND.play('close', 1); praise(trickText('anchor', G.lv).cheer || '닻이 올랐어요', '이제 그 섬에서도 꺼내고 놓을 수 있어요'); }));
    });
    G.score += revealedTotal * 5;
    if (closes.some(e => e.hidIds && e.hidIds.length) && FS.won(s)) G.deducedLast = 1;
    const totalCloses = closes.length;
    if (ev.some(e => e.k === 'burst') && !totalCloses && !FS.won(s)) {
      const b = ev.find(e => e.k === 'burst');
      const rem = G.s.rem[b.f], nm = NAME[b.f];
      at(t0 + 10 + (steps.length ? STT[STT.length - 1] : 0) + 180, () => {
        praise('터짐!', rem > 0 ? `손이 비었어요 · ${nm}${josa(nm, '은', '는')} 남은 ${rem}장만 모으면 닫혀요` : `${nm}${josa(nm, '을', '를')} 손에서 다 모았어요`);
        /* QA 7(12-04): 남은 장수로 닫히는 규칙을 처음 터질 때 한 번 그림 카드로 — 그다음부턴 타일의 '남은 n' 표와 줄 아래 'n장이면 닫힘' 표 */
        if (rem > 0 && MODE === 3 && !G.tut && !PW().seen) PW().seen = {};
        if (rem > 0 && MODE === 3 && !G.tut && !PW().seen.short) { PW().seen.short = 1; save(); setTimeout(() => { if (G && !G.ended && !$('modal').classList.contains('on')) shortCard(b.f, rem); }, 900 * SPD); }
      });
    }
    if (totalCloses && !FS.won(s)) {
      at(t0 + 10 + (steps.length ? STT[STT.length - 1] : 0) + 180, () => {
        let big, sub = '';
        const deduced = closes.reduce((a, e) => a + (e.hidIds ? e.hidIds.length : 0), 0);
        if (deduced) { big = '읽은 대로 닫힘!'; sub = `? ${deduced}장이 모두 맞았어요`; }
        else if (totalCloses >= 2) { big = `연쇄 ×${totalCloses}!`; sub = `한 수로 ${totalCloses}줄을 닫았어요`; }
        else if (flipFirst && closes[0].step === 1) { big = '뒤집어서 완성!'; sub = revealedTotal ? '한 수로 줄을 닫았어요 · 양옆 줄이 열렸어요' : '한 수로 줄을 닫았어요'; }
        else { big = PRAISE[(G.s.closed + G.lv.n) % PRAISE.length]; sub = revealedTotal ? '양옆 줄이 열렸어요' : ''; }
        praise(big, sub);
      });
    }
    /* 손 풀림: 앉고 나면 바로 다음 수 가능 */
    at(t0 + 10, () => {
      G.busy = Math.max(0, G.busy - 1);
      renderAll(false); drawHud(); drawSides();
      done && done();
    });
    /* 연출이 다 끝난 뒤: 클리어 · 막힘 판단 */
    const endT = t0 + (steps.length ? 10 + stepEnd + 200 : 30);
    at(endT, () => {
      if (FS.won(G.s)) { if (!G.cleared) { G.cleared = 1; if (G.tut) tutFinish(false); else clearLevel(); } return; }
      if (!G.busy && FS.isStuck(G.s) && !$('modal').classList.contains('on')) stuckSheet();
    });
  }
  /* 날아가는 복제(앱 좌표 · #fx 위) */
  function flyClone(el, x, y, sc, t) {
    const fl = el.cloneNode(true); fl.classList.remove('sel', 'lift', 'dimt', 'buried', 'hintt'); fl.classList.add('top', 'flying');
    fl.style.cssText = `position:absolute;left:0;top:0;z-index:300;transform-origin:0 0;transform:translate(${x}px,${y}px) scale(${sc});perspective:260px`;
    if (t) { fl.querySelector('.fa').innerHTML = faceHTML(t.f); }
    $('fx').appendChild(fl); return fl;
  }
  /* ③ 터짐: 손의 세 장이 가운데로 모여 빛나며 사라짐 */
  function burstFx(e) {
    const hand = $('hand'), cx = HAND.x + HAND.w / 2, cy = HAND.y + HAND.h / 2;
    const els = e.ids.map(id => hand.querySelector(`[data-id="${id}"]`)).filter(Boolean);
    els.forEach((sl, k) => {
      const x = parseFloat(sl.style.left) + 31, dx = HAND.x + x - cx;
      sl.animate([{ transform: 'none' }, { transform: `translate(${-dx}px,-6px) scale(1.15)`, offset: .55 }, { transform: `translate(${-dx}px,-10px) scale(.4)`, opacity: 0 }], { duration: 480 * SPD + 1, easing: 'ease-in', fill: 'forwards' });
    });
    G.bursts++;
    setTimeout(() => {
      G.handPend = G.handPend.filter(t => !e.ids.includes(t.id)); drawHand();
      rays(cx, cy, 16, 30, 26);
      for (let k = 0; k < 12; k++) { const sp = document.createElement('div'); sp.className = 'spark'; const ang = Math.random() * Math.PI * 2, d = 40 + Math.random() * 60; sp.style.cssText = `left:${cx}px;top:${cy}px;--dx:${Math.cos(ang) * d}px;--dy:${Math.sin(ang) * d}px`; $('fx').appendChild(sp); setTimeout(() => sp.remove(), 850); }
      fxPop('터짐!', cx - 24, cy - 40);
      SND.play('close', 2); buzz([10, 30, 20]);
      G.score += 80;
    }, 420 * SPD);
  }
  /* ② 연필로 적어 둔 그림이 맞았나 */
  function checkMemo(id) {
    const m = G.memo[id]; if (m == null) return;
    delete G.memo[id];
    const t = findTile(id), el = EL.get(id); if (!t || !el) return;
    const a = toApp(el._c != null ? tilePos(el._c, el._i).x + 23 : 0, tilePos(el._c, el._i).y);
    if (m === t.f) {
      G.reads++; G.score += 30;
      fxPop(G.reads > 1 ? `읽은 대로! ×${G.reads}` : '읽은 대로!', a.x - 36, a.y - 22);
      el.classList.add('gold'); setTimeout(() => el.classList.remove('gold'), 700);
      SND.play('star', Math.min(2, G.reads - 1)); buzz(18);
    } else { G.misreads++; toast(`아, ${NAME[t.f]}${josa(NAME[t.f], '이었', '였')}네요 · 남은 장수를 다시 세어 봐요`); }
  }
  function revealTile(id) {
    if (!PENDING.has(id)) return;
    PENDING.delete(id);
    const t = findTile(id), el = EL.get(id);
    if (t && el) spin(el, t.f, 1);
  }
  const PRAISE = ['딱 맞았어요', '깔끔해요', '좋아요!', '정리 완료', '멋진 수', '착착'];
  function findTile(id) { for (const c of G.s.cols) for (const t of c) if (t.id === id) return t; return null; }

  /* 3D 뒤집기: 상자를 180° 돌려 뒷면(새 면)을 보이고, 끝나면 앞면에 새 면을 칠하고 0° 로 */
  function spin(el, newF, reveal) {
    if (!el) return;
    const box = el.querySelector('.box'), fb = el.querySelector('.fb');
    el.classList.add('turning');
    if (reveal) {
      /* 가려진 면 → 열린 면: 앞면에 새 면, 뒷면에 '?' 를 두고 180° → 0° */
      fb.innerHTML = faceHTML(newF, true);
      paint(el, newF, false);
      box.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(90deg) translateZ(6px)', offset: 0.5 }, { transform: 'rotateY(0deg)' }], { duration: 380 * SPD + 1, easing: 'cubic-bezier(.4,.1,.3,1)' })
        .onfinish = () => { el.classList.remove('turning'); };
      return;
    }
    fb.innerHTML = faceHTML(newF, false);
    /* 끄는 중이면 손가락 자리에 그대로(들썩임 없이) */
    const lift = el.classList.contains('drag') ? null : el.animate([{ transform: 'translateY(8px) scale(1.07)' }, { transform: 'translateY(-6px) scale(1.18)', offset: 0.5 }, { transform: 'translateY(8px) scale(1.07)' }], { duration: 340 * SPD + 1, easing: 'ease-in-out' });
    const a = box.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], { duration: 320 * SPD + 1, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
    /* 끝나면 '지금 상태'의 면으로 칠함(도는 사이 되돌리기를 해도 어긋나지 않게) */
    a.onfinish = () => { const t = findTile(el._id); if (t && !PENDING.has(t.id)) paint(el, t.f, t.h); a.cancel(); el.classList.remove('turning'); };
    void lift;
  }

  /* 닫힘 연출: 금 테두리 → 금띠 '닫힘' · 빛줄기 · 불꽃 → 타일이 떠오르며 사라짐 */
  /* lite = 출항 순서 묶음 떠남(두 번째 줄부터): 빛살 · 불꽃을 줄이고 화면 흔들림 없음 */
  function closeFx(e, n, byFlip, lite) {
    const p = G.L.pos[e.c];
    const ce = colEl(e.c);
    const ring = document.createElement('div'); ring.className = 'closing'; ce.appendChild(ring); setTimeout(() => ring.remove(), 800);
    SND.play('close', lite ? 0 : n - 1); if (!lite) buzz([10, 40, 22]);
    const mid = toApp(p.x + 27, p.y + G.L.colH / 2);
    const band = document.createElement('div'); band.className = 'band';
    const bw = 66 * Math.max(.85, Math.min(1.2, G.L.s));
    band.style.cssText = `left:${mid.x - bw / 2}px;top:${mid.y - 15}px;width:${bw}px`; band.innerHTML = `${svg('check')}닫힘`;
    $('fx').appendChild(band); setTimeout(() => band.remove(), 950);
    if (!lite) rays(mid.x, mid.y, 14, 44 * G.L.s, 22);
    for (let k = 0; k < (lite ? 4 : 10); k++) {
      const sp = document.createElement('div'); sp.className = 'spark';
      const ang = Math.random() * Math.PI * 2, d = 40 + Math.random() * 50;
      sp.style.cssText = `left:${mid.x + (Math.random() - .5) * 40}px;top:${mid.y + (Math.random() - .5) * 90 * G.L.s}px;--dx:${Math.cos(ang) * d}px;--dy:${Math.sin(ang) * d}px`;
      $('fx').appendChild(sp); setTimeout(() => sp.remove(), 850);
    }
    const pts = byFlip ? 120 : 100 + (n > 1 ? 50 * (n - 1) : 0);
    G.score += pts; if (byFlip) G.flipCloses++;
    const pb = toApp(p.x + 27, p.y + G.L.colH);
    fxPop('+' + pts, pb.x - 18, pb.y + 4);
    /* ② 추리로 닫기: 섞여 있던 '?' 가 금빛으로 뒤집히며 정답을 보여 줌 */
    if (e.hidIds && e.hidIds.length) {
      e.hidIds.forEach((id, k) => {
        const el = DYING.get(id); if (!el) return;
        const m = G.memo[id];
        if (m != null) { delete G.memo[id]; if (m === e.f) G.reads++; else G.misreads++; }
        setTimeout(() => spin(el, e.f, 1), k * 60 * SPD);
      });
      G.score += 40 * e.hidIds.length; G.deduced = (G.deduced || 0) + 1;
    }
    /* 타일: 금빛 → 위로 떠오르며 사라짐 */
    e.ids.forEach((id, k) => {
      const el = DYING.get(id); if (!el) return;
      el.classList.add('gold');
      el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-4px) scale(1.06)', opacity: 1, offset: 0.35 }, { transform: 'translateY(-26px) scale(.9)', opacity: 0 }],
        { duration: 440 * SPD + 1, delay: (140 + (e.ids.length - k) * 32) * SPD, easing: 'ease-in', fill: 'forwards' })
        .onfinish = () => { el.remove(); DYING.delete(id); };
    });
    /* 닫은 줄 막대 */
    G.shown = Math.min(G.s.total, G.shown + 1);
    const ps = $('g-pips').children; if (ps[G.shown - 1]) ps[G.shown - 1].classList.add('on', 'new');
    if (n >= 2 && !G.cascade) { const app = $('app'); app.classList.remove('shake'); void app.offsetWidth; app.classList.add('shake'); }
  }
  function rays(cx, cy, n, r0, len) {
    for (let i = 0; i < n; i++) {
      const r = document.createElement('div'); r.className = 'ray'; const a = i * 360 / n + 6;
      r.style.cssText = `left:${cx - 1.5}px;top:${cy - r0 - len}px;height:${len}px;transform-origin:50% ${r0 + len}px;transform:rotate(${a}deg)`;
      $('fx').appendChild(r); setTimeout(() => r.remove(), 720);
    }
  }
  function fxPop(txt, x, y, cls) {
    const p = document.createElement('div'); p.className = 'pop' + (cls ? ' ' + cls : ''); p.textContent = txt;
    p.style.left = x + 'px'; p.style.top = y + 'px'; $('fx').appendChild(p); setTimeout(() => p.remove(), 1250);
  }
  function praise(big, sub, force) {
    if (G && G.tut && !force) return; /* 튜토리얼은 안내 띠가 말함(겹치지 않게) */
    document.querySelectorAll('#fx .praise').forEach(e => e.remove());
    const d = document.createElement('div'); d.className = 'praise';
    d.style.top = (MODE === 3 || EM === 3 ? 74 : Math.min(TOOLY - 60, G.L.T + G.L.bh * G.L.s + 14 * G.L.s + 4)) + 'px';
    d.innerHTML = `<div class="big">${big}</div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
    $('fx').appendChild(d); setTimeout(() => d.remove(), 1550);
  }
  function banner(a, b, lim) {
    const d = document.createElement('div'); d.className = 'praise banner';
    d.style.top = (G.L.T + G.L.bh * G.L.s / 2 - 30) + 'px';
    d.innerHTML = `<div class="big" style="font-size:24px">${a}</div><div class="sub">${b}</div>${lim ? `<div class="lim">${EM === 1 ? iceGem('on', 14) : ''}<span>${lim}</span></div>` : ''}`;
    const ms = lim ? 2600 : 1600;
    d.style.animationDuration = ms / 1000 + 's';
    $('fx').appendChild(d); setTimeout(() => d.remove(), ms + 50);
  }
  let toastT = 0;
  function toast(msg, cls, ms) {
    const t = $('toast'); if (!t) return;
    const tt = $('toast'); tt.className = 'on' + (cls ? ' ' + cls : ''); tt.innerHTML = `<span>${msg}</span>`;
    tt.style.top = (SCR === 'game' && G ? (MODE === 3 || EM === 3 ? 80 : Math.max(150, G.L.T - 12 * G.L.s - 46)) : 780) + 'px';
    if (SCR !== 'game') { /* 게임 밖: 앱 위에 */ $('app').appendChild(tt); } else if (tt.parentNode !== $('game')) $('game').appendChild(tt);
    clearTimeout(toastT); toastT = setTimeout(() => { tt.className = ''; }, ms || 1900);
  }

  /* ---------- 되돌리기 · 힌트 · 막힘 ---------- */
  const adOK = () => !!(O() && O().ok && O().adReady());
  const undoShown = () => !(MODE === 3 && G && !G.tut && G.undo <= 0 && !(G.undoAd > 0 && adOK()));
  /* 광고 보고 되돌리기(보상형 · 판마다 1번) → 되면 k수 되돌림 */
  async function undoByAd(k) {
    const o = O(), g = G; if (!o || !adOK() || g.undoAd <= 0) return;
    const r = await o.bm.rewardedAd('flipside_undo');
    if (G !== g) return;
    if (!r || !r.ok) { const m = failMsg(r); if (m) toast(m); return; }
    g.undoAd--; g.sawAd = 1; track('undo_ad', { lv: g.lv.n, k, mode: modeOf(g.lv) });
    doUndo(true, k);
  }
  function doUndo(free, k) {
    cancelDrag();
    if (G.busy) return;
    if (!G.hist.length) { toast('처음 상태예요'); SND.play('no'); return; }
    if (!free && G.undo <= 0) {
      if (MODE === 3 && !G.tut && G.undoAd > 0 && adOK()) { undoAdSheet(); return; }
      toast('되돌리기를 다 썼어요 · 다시 시작은 언제나 무료예요'); SND.play('no'); return;
    }
    if (!free && G.undo < 99) G.undo--;
    k = Math.max(1, Math.min(k || 1, G.hist.length));
    while (k-- > 1) G.hist.pop();
    const h = G.hist.pop();
    const before = new Map(); for (const [id, el] of EL) before.set(id, tilePos(el._c, el._i));
    G.s = h.s; G.score = h.score; G.flipCloses = h.flipCloses; G.sel = null;
    /* '한 칸 더'로 산 효과는 되돌려도 그대로(산 것은 이 판 끝까지) — 산 때보다 앞 상태로 가면 효과를 다시 얹음 */
    let relay = false;
    for (const b of G.buys || []) if (b.at > G.hist.length) { applyEff(b.eff); b.at = G.hist.length; if (b.eff === 'buoy') relay = true; }
    if (EM === 3) handGeo();
    if (relay) { for (const el of EL.values()) el.remove(); EL.clear(); $('board').innerHTML = ''; layout(); buildCols(); }
    /* 아직 도는 연출은 멈추고 정리 */
    G.gen++; for (const el of DYING.values()) el.remove(); DYING.clear(); PENDING.clear();
    G.shown = G.s.closed; G.cleared = 0; G.handPend = []; G.handHide.clear(); G.selHand = null;
    document.querySelectorAll('#fx .praise,#fx .band,#fx .pop').forEach(e => e.remove());
    clearHintMark();
    SND.play('undo');
    renderAll(false);
    /* 돌아가는 움직임 */
    for (const [id, el] of EL) {
      const b = before.get(id); const now = tilePos(el._c, el._i);
      if (b) { if (b.x !== now.x || b.y !== now.y) el.animate([{ transform: `translate(${b.x - now.x}px,${b.y - now.y}px)` }, { transform: 'none' }], { duration: 220 * SPD + 1, easing: 'ease-out' }); }
      else el.animate([{ opacity: 0, transform: 'translateY(-16px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 260 * SPD + 1, easing: 'ease-out' });
    }
    drawHud(); drawSides();
    if (free) toast('한 수 돌렸어요 · 다른 길을 찾아봐요', 'warm');
  }
  function clearHintMark() {
    document.querySelectorAll('.hintt').forEach(e => e.classList.remove('hintt'));
    document.querySelectorAll('.hintc').forEach(e => e.classList.remove('hintc'));
    $('b-undo').classList.remove('glow');
    document.querySelectorAll('.hintarrow').forEach(e => e.remove());
    G && (G.hintMark = null);
  }
  /* 힌트: 가려진 것까지 아는 해결기로 '지금 실제로 풀리는 길'의 다음 한 수만 */
  function doHint() {
    if (G.busy) return;
    let stored = 0;
    if (G.hint <= 0) {
      /* 판 무료 힌트를 다 쓰면 보관 힌트(오늘의 물빛 · 장 보상 · 배 일지에서 받음 · 판매 없음) → 그다음 도구 채우기 */
      if (MODE === 3 && PW().hints > 0) stored = 1;
      else { if (toolsOffer()) return; toast('힌트를 다 썼어요 · 다시 시작은 언제나 무료예요'); SND.play('no'); return; }
    }
    G.busy++;
    toast('길을 찾는 중…');
    setTimeout(() => {
      let sol = (EM === 2 && FS.solve(G.s, 70, 240, { safe: true })) || FS.solve(G.s, 70, 240) || FS.solve(G.s, 260, 240);
      G.busy--;
      if (sol && sol.path.length) {
        if (stored) { PW().hints--; save(); toast(`보관 힌트를 썼어요 · 남은 ${PW().hints}`, 'warm'); } else G.hint--;
        G.hintsUsed++; G.hintPath = sol.path; drawHud(); SND.play('hint'); track('hint_use', { lv: G.lv.n, stored });
        showHint(sol.path[0]);
        return;
      }
      /* 이미 풀 수 없는 길: 몇 수 전으로 돌아가면 풀리는지 */
      for (let k = 1; k <= G.hist.length; k++) {
        if (FS.solve(G.hist[G.hist.length - k].s, 70, 240)) {
          /* 이미 풀 수 없는 길(둘 수는 남았지만 막힘)도 '길이 막혔어요' 순간 — 조건이 맞으면 '한 칸 더'를 같은 창에서(무료 k수 되돌리기와 같은 크기) */
          if (MODE === 3 && !G.tut) { G.stuckSeen = 1; G.softK = k; G.deadK = k; G.progMax = Math.max(G.progMax || 0, FS.progress(G.s)); if (contEligible()) { contSheet(); return; } deadSheet(k); return; }
          $('b-undo').classList.add('glow');
          toast(`${k}수 되돌리면 풀리는 길이 있어요`, 'warm', 3000);
          G.undo = Math.max(G.undo, k); drawHud();
          return;
        }
      }
      toast('다시 시작해 볼까요? 언제나 무료예요', 'warm', 3000);
    }, 30);
  }
  function showHint(m) {
    G.sel = null; drawSel();
    if (m.k === 'f') {
      const el = EL.get(FS.top(G.s.cols[m.c]).id); el.classList.add('hintt');
      toast(SET.tapMove ? '이 타일을 집어 뒤집어 보세요' : '빛나는 타일을 톡 눌러 뒤집어 보세요', 'warm', 2600);
      G.hintMark = m;
    } else if (m.k === 'tin') {
      EL.get(FS.top(G.s.cols[m.from]).id).classList.add('hintt'); $('hand').classList.add('hintc');
      toast(SET.tapMove ? '빛나는 타일을 집어 손에 맡겨 보세요' : '빛나는 타일을 손으로 끌어 올려 보세요', 'warm', 2600);
      G.hintMark = m;
    } else if (m.k === 'hf') {
      /* 9장 손 뒤집기 힌트: 손의 그 타일을 톡 */
      const el = $('hand').querySelector(`[data-hf="${m.f}"]`); if (el) el.classList.add('hintt');
      toast(`손의 ${NAME[m.f]}${josa(NAME[m.f], '을', '를')} 톡 — ${NAME[m.f ^ 1]}${josa(NAME[m.f ^ 1], '으로', '로')} 뒤집어요`, 'warm', 2600);
      G.hintMark = m;
    } else if (m.k === 'tout') {
      $('hand').querySelectorAll(`[data-hf="${m.f}"]`).forEach(e => e.classList.add('hintt'));
      colEl(m.to).classList.add('hintc');
      toast(`손의 ${NAME[m.f]}${josa(NAME[m.f], '을', '를')} 빛나는 줄로`, 'warm', 2600);
      G.hintMark = m;
    } else {
      EL.get(FS.top(G.s.cols[m.from]).id).classList.add('hintt');
      colEl(m.to).classList.add('hintc');
      /* 점선 화살: 집을 타일 → 놓을 자리 */
      const A = tilePos(m.from, G.s.cols[m.from].length - 1), B = tilePos(m.to, G.s.cols[m.to].length);
      const a = toApp(A.x + 23, A.y + 25), b = toApp(B.x + 23, B.y + 25);
      const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 50;
      const ang = Math.atan2(b.y - my, b.x - mx), h1 = ang + 2.6, h2 = ang - 2.6;
      const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      sv.setAttribute('class', 'hintarrow'); sv.setAttribute('width', 390); sv.setAttribute('height', 844);
      sv.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none';
      sv.innerHTML = `<path d="M${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}" fill="none" stroke="#fff1c9" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/>
        <path d="M${b.x + Math.cos(h1) * 12} ${b.y + Math.sin(h1) * 12} L${b.x} ${b.y} L${b.x + Math.cos(h2) * 12} ${b.y + Math.sin(h2) * 12}" fill="none" stroke="#fff1c9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
      $('fx').appendChild(sv);
      toast(SET.tapMove ? '빛나는 타일을 빛나는 줄로' : '빛나는 타일을 빛나는 줄로 끌어요', 'warm', 2400);
      G.hintMark = m;
    }
  }
  function stuckSheet() {
    if (MODE === 3 && !G.tut) {
      G.stuckSeen = 1;
      const pr = FS.progress(G.s); G.progMax = Math.max(G.progMax || 0, pr);
      track('stuck', { lv: G.lv.daily ? 'daily' : G.lv.n, prog: Math.round(pr * 100) });
      if (contEligible()) { contSheet(); return; }
    }
    /* 12-05 테스터: 얼음을 다 쓰고 막혔을 때, 막다른 길 확인(650ms 뒤)과 연출 끝 막힘 확인 중 먼저 온 쪽에 따라
       '얼음이 모자라요' 창 또는 '놓을 곳이 없어요' 창이 번갈아 떠 판정이 들쭉날쭉해 보였음 → 막힘 창도 같은 말 · 같은 되돌릴 수(해결기로 셈) */
    const lim = G.lv.flips ? (EM === 1 ? 'ice' : 'handoff') : '', out = lim && (EM === 1 ? FS.flipsLeft(G.s) <= 0 : G.s.flips <= 0);
    /* 12-09 테스터 시트 14: '다 쓰면 끝난다'로 읽히지 않게 — 실패 이유는 '다 씀'이 아니라 '남은 짝을 옮기기만으로 못 맞춤'(마지막 한 번으로 맞추면 클리어 · 안내 창 · 규칙 창과 같은 규칙) */
    const why = out ? (EM === 1 ? '얼음 없이 옮기기만으로는 남은 짝을 못 맞춰요.' : '건넴 없이 옮기기만으로는 남은 짝을 못 맞춰요.') : EM === 1 ? '놓을 곳이 없고, 뒤집어도 이어지지 않아요.' : EM === 3 ? '놓을 곳도, 손에 맡길 칸도 없어요.' : '더 놓을 곳이 없어요.';
    if (MODE === 3 && !G.tut) {
      let k = G.deadK || 0;
      if (!k) for (let i = 1; i <= Math.min(10, G.hist.length); i++) { const q = solveT(G.hist[G.hist.length - i].s, 120, 300); if (q && q.path) { k = i; break; } }
      if (out) { G.iceShort = 1; track('ice_short', { lv: G.lv.daily ? 'daily' : G.lv.n, mode: modeOf(G.lv), k, from: 'stuck' }); }
      deadSheet(k, why, out ? lim : ''); return;
    }
    modal(`<h2>길이 막혔어요</h2><p>${why}<br>이번 되돌리기는 횟수를 쓰지 않아요.</p>
      <div class="btns"><div class="bm" data-a="freeundo">한 수 되돌리기 (무료)</div><div class="bs" data-a="restart">처음부터 다시</div></div>`, 250);
  }
  /* 막다른 길 창(본편): k수 되돌리기 = 무료 되돌리기가 남았으면 무료 · 아니면 광고 · 처음부터 다시는 언제나 무료 */
  function deadBtns(k) {
    if (!k) return `<div class="bm" data-a="restart">처음부터 다시 (무료)</div>`;
    const kk = k > 1 ? k + '수' : '한 수';
    const a = G.undo > 0 ? `<div class="bm" data-a="deadundo" data-k="${k}" style="flex-direction:column;gap:3px">${kk} 되돌리기<small style="display:block;font:700 11px/1.2 P;opacity:.75">무료 되돌리기 1번 써요</small></div>`
      : G.undoAd > 0 && adOK() ? `<div class="bm" data-a="undoad" data-k="${k}">광고 보고 ${kk} 되돌리기</div>` : '';
    return a + `<div class="bs" data-a="restart">처음부터 다시 (무료)</div>`;
  }
  /* lim = 'ice' | 'handoff': 얼음 · 건넴이 모자란 경우 — 무엇을 하면 되는지(되돌리면 쓴 얼음도 돌아옴 · 아껴 쓸 곳) 한 줄 더 */
  function deadSheet(k, why, lim) {
    track('dead_end', { lv: G.lv.daily ? 'daily' : G.lv.n, k, mode: modeOf(G.lv), trick: trickOf(G.lv) });
    const nm = lim === 'ice' ? '얼음' : '건넴';
    const tip = lim ? `<p style="font-size:12.5px;color:#bfe3f2">${k ? `되돌리면 쓴 ${nm}도 함께 돌아와요.<br>` : ''}${lim === 'ice' ? '물에 비친 짝이 바로 줄을 닫을 때만 뒤집어 봐요.' : '손에서 바로 세 장이 모일 때만 뒤집어 봐요.'}</p>` : '';
    modal(`<h2>${lim ? `${nm}을 조금만 아끼면 돼요` : '이 길로는 끝까지 못 가요'}</h2><p>${why ? why + '<br>' : ''}${k ? `<b style="color:#ffe2a0">${k > 1 ? k + '수' : '한 수'} 전으로 돌아가면</b> 풀리는 길이 있어요` : '처음부터 다시 하면 풀려요 · 언제나 무료예요'}</p>${tip}<div class="btns">${deadBtns(k)}</div>`, 230);
    $('b-undo').classList.add('glow');
  }
  /* ---------- BM: '한 칸 더'(이어하기) · 도구 채우기 · 응원 선물 (bm_plan 3 · 4 · 5장) ---------- */
  const O = () => window.OADBM;
  /* '한 칸 더' 효과는 방식마다 하나(사업 11-30 요청 1 · SKU 는 continue · continue2 그대로)
     손 = 손 +1칸 · 교차 = 손 +1칸 먼저, 안 풀리면 건넴 +2 · 얼음 판 = 얼음 녹이기(뒤집기 +2) · 얼음 없는 호수 판 · 추리 판 = 부표 한 칸 */
  const EFF = { hand: ['한 칸 더', s => `손 ${s.tsize} → ${s.tsize + 1}칸`], handoff: ['건넴 +2', s => `손에서 뒤집기 ${s.flips} → ${s.flips + 2}번`], ice: ['얼음 녹이기', s => `뒤집기 +2번 · 남은 ${FS.flipsLeft(s)} → ${FS.flipsLeft(s) + 2}`], buoy: ['부표 한 칸', () => '아무 그림이나 한 장 맡기는 칸 하나'] };
  const NOOFFER = n => n <= 3 || (n >= 31 && n <= 33) || (n >= 61 && n <= 63) || (n >= 91 && n <= 93); /* 첫 3판 · 방식 바뀐 첫 3판(요청 2) */
  function effTest(eff, s, ms) {
    if (eff === 'hand') return FS.solvableWithExtra(s, ms);
    if (eff === 'handoff') { const x = FS.clone(s); x.flips += 2; const t0 = Date.now(); const r = FS.solve(x, 60, 240, { ms }); return { ok: !!r, ms: Date.now() - t0 }; }
    if (eff === 'ice') return FS.solvableWithExtra(s, ms);
    return EM === 1 ? FS.solvableWithExtra(s, ms, 'buoy') : FS.solvableWithExtra(s, ms);
  }
  function contEligible() {
    const o = O(), L = G.lv; if (!o || !o.ok) return false;
    const k = L.daily ? 0 : (L.n - 1) % 10 + 1;
    if (!L.daily && (NOOFFER(L.n) || k === 1 || L.rest)) return false;     /* 첫 3판 · 방식 전환 첫 3판 · 장 1판(소개) · 쉬어 가는 판 */
    if (G.contNo || G.contUsed >= 2) return false;                         /* 거절한 판은 다시 묻지 않음 · 판당 2번 */
    if (!o.price(G.contUsed ? 'continue2' : 'continue')) return false;
    if (FS.progress(G.s) < (isBoss(L) ? 0.4 : 0.6)) return false;          /* 진행 60%(보스 40%) 이상 */
    /* 노출 상한(요청 3): 1막 100판 중 10판 · 장마다 3판(이미 권유한 판은 그 판 안에서 다시 가능) */
    const OF = PW().offers || (PW().offers = {});
    if (!L.daily && !OF[L.n]) { const all = Object.keys(OF).length, inCh = Object.keys(OF).filter(x => chOf(+x) === L.ch).length; if (all >= 10 || inCh >= 3) return false; }
    const cands = EM === 3 ? (L.flips ? ['hand', 'handoff'] : ['hand']) : EM === 1 ? (L.flips ? ['ice'] : ['buoy']) : ['buoy'];
    for (const eff of cands) {
      if (eff === 'buoy' && G.s.cap && EM !== 3) continue;
      const r = effTest(eff, G.s, 50);                                      /* 해결기가 '이 효과면 풀림'을 50ms 안에 확인한 때만 */
      G.contMs = r.ms;
      if (r.ok) { G.eff = eff; return true; }
    }
    return false;
  }
  /* 산 효과를 상태에 얹기(되돌리기로 산 이전 상태로 가도 이 판 끝까지 유지) */
  function applyEff(eff) {
    if (eff === 'hand') G.s.tsize++;
    else if (eff === 'handoff') { G.s.flips += 2; G.s.flipMax = (G.s.flipMax || 0) + 2; }
    else if (eff === 'ice') G.s.flipLimit += 2;
    else if (eff === 'buoy') G.s = FS.addBuoy(G.s);
  }
  function contSheet() {
    const o = O(), first = !G.contUsed, price = o.price(first ? 'continue' : 'continue2');
    const ad = first && o.adReady();
    const closedN = G.s.faces && G.s.rem ? G.s.faces.filter(f => !G.s.rem[f]).length : 0;
    const E = EFF[G.eff || 'hand'];
    if (!G.lv.daily) { PW().offers[G.lv.n] = 1; save(); }
    track('cont_offer', { lv: G.lv.daily ? 'daily' : G.lv.n, n: G.contUsed + 1, ms: G.contMs, eff: G.eff, mode: modeOf(G.lv), trick: trickOf(G.lv) });
    modal(`<h2>길이 막혔어요</h2><p class="praiseline">여기까지 ${closedN || Math.round(FS.progress(G.s) * 100) + '%'}${closedN ? '가지 그림을' : '를'} 끝냈어요</p><p>${E[0]}면 이어져요 · ${E[1](G.s)}</p>
      <div class="btns"><div class="bmrow">${ad ? `<div class="bmb" data-a="contad">광고 보고 ${E[0]}<small>남은 ${o.adLeft()}번</small></div>` : ''}<div class="bmb gold" data-a="contgold">골드 ${price} · ${E[0]}<small>이 판 끝까지</small></div></div>
      <div class="bmrow"><div class="bmb free" data-a="contno">${G.softK > 1 ? G.softK + '수' : '한 수'} 되돌리기<small>무료</small></div><div class="bmb free" data-a="restart0">처음부터 다시<small>무료</small></div></div></div>`, 230);
  }
  function failMsg(r) {
    const why = r && r.reason;
    if (why === 'short') return '골드가 조금 모자라요';
    if (why === 'login') return '로그인하면 쓸 수 있어요';
    if (why === 'limit') return '오늘은 여기까지예요 · 내일 다시';
    if (why === 'cancel' || why === 'off') return '';
    return '지금은 쓸 수 없어요 · 잠시 뒤에 다시';
  }
  async function contBuy(ad) {
    const o = O(), g = G; if (!o) return;
    closeModal();
    const r = ad ? await o.bm.rewardedAd('flipside_continue') : await o.bm.spend(g.contUsed ? 'continue2' : 'continue');
    if (G !== g) return;
    if (!r || !r.ok) { const m = failMsg(r); if (m) toast(m); stuckSheet(); return; }
    const eff = g.eff || 'hand';
    g.contUsed++; g.extra++; applyEff(eff); (g.buys || (g.buys = [])).push({ eff, at: g.hist.length }); if (ad) g.sawAd = 1;
    if (eff === 'buoy') window.__fs.redraw(); else { handGeo(); drawHand(); drawHud(); }
    track(ad ? 'cont_ad' : 'cont_gold', { lv: g.lv.daily ? 'daily' : g.lv.n, n: g.contUsed, eff, mode: modeOf(g.lv) });
    SND.play('close', 1); buzz([10, 30, 20]);
    praise(EFF[eff][0] + '!', eff === 'hand' ? `손이 ${g.s.tsize}칸이 됐어요 · 이 판 끝까지` : eff === 'buoy' ? '판 끝에 부표 한 칸 · 이 판 끝까지' : '뒤집기 두 번이 더 생겼어요 · 이 판 끝까지', true);
  }
  /* 도구 채우기: 판 무료 되돌리기나 힌트를 다 쓴 뒤 그 단추를 누를 때만(먼저 띄우지 않음) · 판당 1번 */
  function toolsOffer() {
    const o = O(); if (MODE !== 3 || !o || !o.ok || G.toolsUsed || !o.price('tools')) return false;
    const T = PW().toolsAd || {}, adOk = o.adReady() && !(T.day === dayKey() && T.n >= 2);
    track('tools_offer', { lv: G.lv.daily ? 'daily' : G.lv.n });
    modal(`<h2>도구 채우기</h2><p>이번 판 힌트 +3<br>다시 시작은 언제나 무료예요</p>
      <div class="btns"><div class="bmrow">${adOk ? `<div class="bmb" data-a="toolsad">광고 보고 채우기<small>오늘 ${2 - (T.day === dayKey() ? T.n : 0)}번</small></div>` : ''}<div class="bmb gold" data-a="toolsgold">골드 ${o.price('tools')} · 채우기<small>이번 판</small></div></div>
      <div class="bm" data-a="close" style="background:rgba(255,255,255,.07);color:#f3ead7;box-shadow:inset 0 0 0 1.5px rgba(226,191,122,.45)">닫기</div></div>`, 250);
    return true;
  }
  async function toolsBuy(ad) {
    const o = O(), g = G; if (!o) return;
    closeModal();
    const r = ad ? await o.bm.rewardedAd('flipside_tools') : await o.bm.spend('tools');
    if (G !== g) return;
    if (!r || !r.ok) { const m = failMsg(r); if (m) toast(m); return; }
    g.toolsUsed = 1; g.hint += 3; if (ad) { g.sawAd = 1; const T = PW().toolsAd && PW().toolsAd.day === dayKey() ? PW().toolsAd : { day: dayKey(), n: 0 }; T.n++; PW().toolsAd = T; save(); }
    drawHud(); track(ad ? 'tools_ad' : 'tools_gold', { lv: g.lv.daily ? 'daily' : g.lv.n });
    toast('힌트 +3', 'warm');
  }
  /* 응원 선물: 같은 판에서 30% 넘게 간 뒤 막혀 '처음부터' · '나가기'를 고르면 실패 1 → 3번째 · 6번째 시작 때 한 번 */
  function failMark() {
    if (!G || MODE !== 3 || G.tut || G.lv.daily || !G.stuckSeen || (G.progMax || 0) < 0.3) return;
    const n = G.lv.n; PW().fails[n] = (PW().fails[n] || 0) + 1; G.stuckSeen = 0; save();
    track('stage_fail', { lv: n, mode: modeOf(G.lv), trick: trickOf(G.lv), cause: G.iceShort ? 'ice' : 'stuck', prog: Math.round((G.progMax || 0) * 100) });
  }
  function helpSheet(big) {
    modal(`<h2>응원 선물</h2><p class="praiseline">여기까지 온 것도 대단해요</p><p>이번 판에 힌트 +${big ? 3 : 2} · 되돌리기 +${big ? 2 : 1}을 챙겨 드릴게요</p>
        <div class="btns"><div class="bm" data-a="helptake">받기</div><div class="bs" data-a="helpno">혼자 해 볼게요</div>
        <div class="two"><div class="bs" data-a="practicego">연습장 한 판</div><div class="bs" data-a="daily">오늘의 물빛</div></div></div>`, 220);
  }
  function helpCheck(lv) {
    const f = PW().fails[lv.n] || 0; if (f !== 3 && f !== 6) return;
    const H = PW().help; if (H.day !== dayKey()) { H.day = dayKey(); H.n = 0; }
    if (H.n >= 2 || (PW().helpAt || {})[lv.n] === f) return;
    const on = O() ? O().helpOn() : true;
    track('help_eligible', { lv: lv.n, fails: f, on });
    if (!on) return;
    (PW().helpAt || (PW().helpAt = {}))[lv.n] = f; save();
    const big = f >= 6;
    setTimeout(() => {
      if (!G || G.lv !== lv) return;
      track('help_offer', { lv: lv.n, fails: f });
      helpSheet(big);
      PW().retry = lv.n; save();
      G.helpBig = big;
    }, 900 * SPD);
  }
  function helpTake() {
    closeModal(); const big = G.helpBig;
    G.hint += big ? 3 : 2; G.undo += big ? 2 : 1; G.helped = 1; PW().help.n++; save(); drawHud();
    track('help_take', { lv: G.lv.n });
    toast(`힌트 +${big ? 3 : 2} · 되돌리기 +${big ? 2 : 1}`, 'warm');
  }
  /* 결과 창 '다음' — 전면 광고는 여기서만(판 깼을 때 roundOver 해 둔 경우) · 장 끝이면 장면 → 해도 */
  async function nextAfterClear() {
    const g = G; closeModal();
    if (O()) await O().afterRound();
    if (MODE !== 3) { const n = g.lv.n + 1; if (LV[n - 1]) startLevel(n); else show('select'); return; }
    if (g.lv.daily) { show('world'); return; }
    const n = g.lv.n;
    if (n % 10 === 0) { const c = n / 10; chapterReward(c, () => { if (c >= 10) show('world'); else { REG_SEL = c + 1; show('region'); } }); return; }
    if (!isOpen(n + 1)) { REG_SEL = chOf(n + 1); show('region'); toast('호수 · 온실 3장을 마치면 열려요'); return; }
    startLevel(n + 1);
  }
  function pauseSheet() {
    modal(`<h2>${MODE === 3 && !G.lv.daily ? `판 ${G.lv.n}` : 'STAGE ' + G.lv.n}</h2><p>${G.lv.name} · 지금 ${G.s.moves}수 · 별 3개 ${par3(G.lv)}수</p>
      <div class="btns"><div class="bm" data-a="resume">계속하기</div><div class="two"><div class="bs" data-a="restart">다시 시작</div><div class="bs" data-a="select">${MODE === 3 ? '해도' : '판 고르기'}</div></div><div class="two"><div class="bs" data-a="rules">규칙 · 장치</div><div class="bs" data-a="title">세계 지도</div></div></div>`, 200);
  }

  /* ---------- 판 클리어 ---------- */
  function clearLevel() {
    const L = G.lv, mv = G.s.moves;
    if (!G.ended && G.t0 !== undefined) { G.ended = 1; SET.cur = null; stat('clear', MODE, L.n, (G.ms || 0) + (G.t0 ? Date.now() - G.t0 : 0), mv); }
    const wasModeOpen = modeOpen(1);
    G.backOut = !!(G.stuckSeen || G.iceShort);
    G.stuckSeen = 0;
    /* '한 칸 더'를 쓴 판은 별 최대 2(3칸 그대로 깨면 하나 더 — 보너스 말투) */
    /* 별 3 = 해결기 수 + 10%(최소 +1수 · 사업 11-30 요청 5 · 본편만) */
    const P3S = par3(L);
    let stars = mv <= P3S ? 3 : mv <= Math.ceil(L.par * 1.5) ? 2 : 1;
    if (G.contUsed) stars = Math.min(2, stars);
    const prevBest = L.daily ? 0 : PROG.best[L.n];
    let logMsg = '', firstClear = false;
    if (L.daily) {
      const d = PW().daily, first = !(d.day === dayKey() && d.done);
      if (first) { d.day = dayKey(); d.done = 1; addHints(stars === 3 ? 2 : 1); logMsg = stampLog(); track('daily_clear', { stars, base: L.base }); }
      save();
    } else {
      firstClear = !PROG.stars[L.n];
      PROG.stars[L.n] = Math.max(PROG.stars[L.n] || 0, stars);
      PROG.best[L.n] = prevBest ? Math.min(prevBest, mv) : mv;
      if (PROG.open < L.n + 1) PROG.open = Math.min(LV.length, L.n + 1);
      if (L.n === LV.length) PROG.open = LV.length;
      if (MODE === 3) { logMsg = stampLog(); delete PW().fails[L.n]; delete PW().resume[L.n]; track('stage_clear', { lv: L.n, mv, stars, ms: (G.ms || 0) + (G.t0 ? Date.now() - G.t0 : 0), cont: G.contUsed, hints: G.hintsUsed, mode: modeOf(L), trick: trickOf(L), first: firstClear ? 1 : 0, eff: G.buys ? G.buys.map(b => b.eff).join(',') : '' }); }
      else track('practice_clear', { mode: MODE === 1 ? 'flip' : 'ded', lv: L.n });
      save();
    }
    /* 전면 광고 자리: 판을 깼을 때만 · 첫 3판 · 장 1판 · 장 끝(장면 앞) · 오늘의 물빛 · 보상형을 본 판 · 응원 선물 판은 빼고 */
    /* 전면 광고 제외(요청 8): 첫 3판 · 장 1판 · 장 끝(보스 · 컷씬 앞) · 방식 전환 첫 3판 · 기준 15수 미만 판 · 보상형을 본 판 · 응원 선물 판 */
    if (MODE === 3 && O() && !L.daily && !NOOFFER(L.n) && L.n % 10 !== 1 && L.n % 10 !== 0 && !L.boss && L.par >= 15 && !G.sawAd && !G.helped) O().roundOver();
    SND.play('clear'); buzz([20, 60, 30, 60, 50]);
    /* 금빛 파도 */
    for (let c = 0; c < G.L.n; c++) { const e = colEl(c); e.animate([{ boxShadow: '0 0 0 0 rgba(255,214,130,0)' }, { boxShadow: '0 0 0 2px #ffe2a0, 0 0 26px 6px rgba(255,214,130,.55)' }, { boxShadow: '0 0 0 0 rgba(255,214,130,0)' }], { duration: 700 * SPD + 1, delay: c * 60 * SPD }); }
    const title = stars === 3 ? '완벽해요!' : stars === 2 ? '멋져요!' : '완성!';
    const lines = [];
    if (mv < L.par) lines.push('기준보다 적은 수로 풀었어요');
    else if (stars === 3) lines.push('가장 짧은 길을 찾았어요');
    if (!G.hintsUsed) lines.push('힌트 없이 혼자 힘으로');
    if (EM === 1 && G.flipCloses >= 2) lines.push(`뒤집기로 닫은 줄 ${G.flipCloses}개 · 뒤집기 장인`);
    if (EM === 2 && G.deduced) lines.push(`? 섞인 줄을 읽은 대로 ${G.deduced}번 닫았어요`);
    if (MODE === 3 && G.bursts) lines.push(`손에서 ${G.bursts}번 터뜨렸어요`);
    if (stars < 3) lines.push(`${P3S}수 안에 풀면 별 3개`);
    if (MODE === 3 && G.backOut) lines.push('<b style="color:#9ff0de">막힌 길을 잘 되짚었어요</b>');
    void wasModeOpen;
    if (MODE === 3 && G.contUsed) lines.push('3칸 그대로 깨면 등불 하나 더 · 언제든 다시 도전');
    if (MODE === 3 && firstClear) lines.push(`켜진 불 ${litCount()} · 등불(별) ${starCount()}`);
    if (MODE === 3 && firstClear && L.n === 10) lines.push('<b style="color:#ffe2a0">배 일지 · 연습장이 열렸어요 · 세계 지도 아래</b>');
    if (MODE === 3 && firstClear && (L.n === 40 || L.n === 70)) lines.push(`<b style="color:#ffe2a0">${L.n === 40 ? '뒤집기' : '추리'} 연습장이 열렸어요</b>`);
    if (L.daily) lines.push('오늘의 물빛 보상 · 보관 힌트 +' + (stars === 3 ? 2 : 1));
    if (logMsg) lines.push(`<b style="color:#9ff0de">${logMsg}</b>`);
    const newBest = prevBest && mv < prevBest;
    setTimeout(() => {
      modal(`<div style="font:800 12px/1 P;letter-spacing:.2em;color:#9fb0bd">${L.daily ? '오늘의 물빛' : MODE === 3 ? `${L.ch}장 · 판 ${L.n}` : 'STAGE ' + L.n} 완성</div><h2 class="goldtxt" style="margin-top:8px;font-size:32px">${title}</h2>
        <div class="stars">${[0, 1, 2].map(i => svg('star', '', 'animation-delay:' + (0.15 + i * 0.22) + 's')).join('')}</div>
        <p>${lines.join('<br>')}</p>
        <div class="stat"><div><b>${mv}</b>내 수${newBest ? ' · 최고!' : ''}</div><div><b>${P3S}</b>별 3개 기준</div><div><b>${G.score}</b>점수</div></div>
        <div class="btns">${MODE !== 3 && PW().retry ? '<div class="bm" data-a="retry">막힌 판 다시 도전</div>' : ''}${MODE === 3 ? `<div class="bm" data-a="next">${L.daily ? '세계 지도로' : L.n % 10 === 0 ? `${L.ch}장 마무리 · 항해 일지` : '다음 판'}</div>` : L.n < LV.length ? '<div class="bm" data-a="next">다음 판</div>' : '<div class="bm" data-a="select">모든 판 완성! 판 고르기</div>'}<div class="two"><div class="bs" data-a="restart">다시 하기</div><div class="bs" data-a="${L.daily ? 'world' : 'select'}">${MODE === 3 ? (L.daily ? '세계 지도' : '해도') : '판 고르기'}</div></div></div>`, 150);
      const ss = document.querySelectorAll('#modal .stars svg');
      ss.forEach((e, i) => { if (i < stars) { e.classList.add('on'); setTimeout(() => SND.play('star', i), (150 + i * 220) * SPD); } });
    }, 500 * SPD);
  }

  /* ---------- 1판: 말없이 가르치기(손가락) ---------- */
  let fingerT = 0;
  function clearFinger() { document.querySelectorAll('.finger').forEach(e => e.remove()); }
  /* 1판 안내: 손 안 대고 4초면 손가락 그림이 '지금 실제로 되는 수'(해결기 첫 수)를 보여 줌 — 옮기기는 끄는 동작, 뒤집기는 톡 */
  function tutor() {
    clearInterval(fingerT);
    fingerT = setInterval(() => {
      if (SCR !== 'game' || !G || (G.lv.n !== 1 && !G.mechFinger) || G.acted || FS.won(G.s)) { clearInterval(fingerT); clearFinger(); return; }
      if ($('modal').classList.contains('on') || G.busy || D) return;
      G.idle += 1;
      /* 짝 표의 해 · 달이 저절로 한 번 뒤집힘(짝 = 뒤집으면 바뀜) */
      if (EM === 1 && G.idle % 3 === 0) document.querySelectorAll('#g-pairs .mini').forEach((m, i) => setTimeout(() => { m.classList.remove('spin'); void m.offsetWidth; m.classList.add('spin'); }, i * 250));
      if (G.idle >= 4 && !document.querySelector('.finger')) {
        const sol = FS.solve(G.s, 60, 60); if (!sol || !sol.path.length) return;
        /* 장치 첫 판: 풀이 중 장치를 쓰는 첫 수가 바로 둘 수 있는 수면 그것, 아니면 첫 수 */
        const m = (G.mechFinger && sol.path.find((x, i) => i < 3 && (x.k === 'hf' || (x.k === 'tin' && FS.tinIds && FS.tinIds(G.s, x.from) && FS.tinIds(G.s, x.from).length > 1)))) || sol.path[0];
        if (m.k === 'hf') { const k = G.s.tray.findIndex(t => t.f === m.f), sl = slotXY(k); fingerAt({ x: sl.x + 27, y: sl.y + 28 }, null); return; }
        const tileApp = c => { const col = G.s.cols[c], p = tilePos(c, Math.max(0, col.length - 1)); return toApp(p.x + 23, p.y + 30); };
        const colApp = c => { const p = tilePos(c, G.s.cols[c].length); return toApp(p.x + 23, p.y + 30); };
        const f = document.createElement('div'); f.className = 'finger'; f.innerHTML = svg('finger', '', 'width:40px;height:48px');
        f.style.left = '0px'; f.style.top = '0px';
        let A, B = null;
        if (SET.tapMove && EM === 1 && m.k === 'f') { if (G.sel == null) A = tileApp(m.c); else { const ch = $('chip'); A = { x: ch.offsetLeft + 40, y: ch.offsetTop + 22 }; } }
        else if (m.k === 'f') A = tileApp(m.c);
        else if (m.k === 'tin') { A = tileApp(m.from); B = { x: HAND.x + HAND.w / 2, y: HAND.y + HAND.h / 2 }; }
        else if (m.k === 'tout') { const k = G.s.tray.findIndex(t => t.f === m.f), sl = slotXY(k); A = { x: sl.x + 27, y: sl.y + 28 }; B = colApp(m.to); }
        else { A = tileApp(m.from); B = colApp(m.to); }
        const P = (q, sc, op) => ({ transform: `translate(${q.x - 14}px,${q.y}px) scale(${sc})`, opacity: op });
        if (!B) f.animate([P({ x: A.x, y: A.y + 16 }, 1, 0), { ...P(A, 1, 1), offset: .3 }, { ...P(A, .88, 1), offset: .5 }, { ...P(A, 1, 1), offset: .65 }, { ...P(A, 1, 1), offset: .85 }, P(A, 1, 0)], { duration: 1600, iterations: Infinity });
        else f.animate([P({ x: A.x, y: A.y + 16 }, 1, 0), { ...P(A, 1, 1), offset: .15 }, { ...P(A, .88, 1), offset: .25 }, { ...P(B, .88, 1), offset: .7 }, { ...P(B, 1, 1), offset: .8 }, P(B, 1, 0)], { duration: 2000, iterations: Infinity, easing: 'ease-in-out' });
        $('fx').appendChild(f);
      }
    }, 1000);
  }

  /* ---------- 튜토리얼(짧게 · 직접 해 보기) ----------
     본편: 끌어서 같은 그림 위로 → 다 모이면 닫힘 → 아래 손에 맡기기 → ? 는 위가 비면 열림 → 손에 3장이면 터짐 → 마지막 하나 (손이 움직이는 수 5번 · 30초 안)
     모드: 그 모드만의 차이 2~3단계. 정해진 수만 받고, 다른 수는 부드럽게 되돌림 · 언제든 '건너뛰기' · 1판 안내 손가락과 하나로 합침 */
  const TUTS = {
    3: { lv: { n: 0, tut: 1, name: '30초 연습', faces: [0, 3, 4], H: 3, tray: 3, par: 5, cols: ['0 0', '?4 4 0', '3 3 4', '3'] },
      steps: [
        { m: { k: 'm', from: 1, to: 0 }, t: '같은 그림 위로 끌어다 놓아요' },
        { auto: 1500, t: '같은 그림이 다 모이면 줄이 닫혀요 · 좋아요!' },
        { m: { k: 'tin', from: 2 }, t: '둘 곳이 마땅치 않으면 아래 손으로 끌어 내려요' },
        { m: { k: 'tin', from: 1 }, t: '같은 그림을 손에 하나 더' },
        { auto: 1500, t: '위가 비면 ? 가 열려요' },
        { m: { k: 'tin', from: 1 }, t: '손에 같은 그림 세 장을 모으면…' },
        { auto: 1500, t: '터져요! 손이 다시 비었어요' },
        { m: { k: 'm', from: 3, to: 2 }, t: '마지막 한 장 — 물을 물 위로' },
      ] },
    1: { lv: { n: 0, tut: 1, name: '뒤집기 연습', pairs: 1, H: 3, flips: 0, par: 2, cols: ['0 0 1', '1 1', '0'] },
      steps: [
        { m: { k: 'f', c: 0 }, t: '끝 타일을 톡 — 뒷면(짝 그림)으로 뒤집혀요' },
        { auto: 1300, t: '뒤집어서 같은 그림이 모였어요!' },
        { m: { k: 'fm', from: 2, to: 1 }, alt: { k: 'f', c: 2 }, t: '점선 줄은 뒤집으면 놓을 수 있는 곳 — 끌어다 놓아요' },
      ] },
    2: { lv: { n: 0, tut: 1, name: '추리 연습', faces: [0, 1], H: 3, clue: 'C', par: 2, cols: ['?0 0', '1 0', '1 1'] },
      steps: [
        { m: { k: 'm', from: 1, to: 0 }, t: '? 의 색은 해·달 중 하나 · 금실로 이어지면 같은 그림 — 해를 해 위로' },
        { auto: 1700, t: '읽은 대로 닫힘! ? 를 읽으면 열기 전에 맞힐 수 있어요' },
        { m: { k: 'm', from: 1, to: 2 }, t: '마지막 — 달을 달 위로' },
      ] },
  };
  function startTutorial(m) {
    setMode(m);
    startLevelObj(Object.assign({}, TUTS[m].lv));
  }
  const tutStep = () => G && G.tut ? TUTS[G.tut.mode].steps[G.tut.i] : null;
  const sameMove = (a, b) => a && b && a.k === b.k && a.from === b.from && a.to === b.to && a.c === b.c;
  /* 튜토리얼에서 이 수를 받나 */
  function tutAllows(m) {
    if (!G || !G.tut) return true;
    const st = tutStep(); if (!st || !st.m) return false;
    return sameMove(m, st.m) || sameMove(m, st.alt) || (st.alt && G.tut.altDone && sameMove(m, { k: 'm', from: st.m.from, to: st.m.to }));
  }
  function tutShow() {
    const bar = $('tutbar'), st = tutStep();
    clearFinger(); clearHintMark();
    if (!G || !G.tut || !st) { bar.className = ''; return; }
    bar.innerHTML = `<span>${st.t}</span>`; bar.className = 'on' + (st.auto ? ' auto' : '');
    bar.style.top = (MODE === 3 || EM === 3 ? 74 : Math.max(150, G.L.T - 12 * G.L.s - 46)) + 'px';
    $('tutskip').style.display = 'flex';
    if (st.auto) { const gi = G.tut.i, gen = G.gen; setTimeout(() => { if (G && G.tut && G.tut.i === gi && G.gen === gen) { G.tut.i++; tutShow(); } }, st.auto * SPD); return; }
    /* 손가락: 지금 해야 할 수를 그대로 */
    const m = st.memo ? null : (G.tut.altDone ? { k: 'm', from: st.m.from, to: st.m.to } : st.m);
    if (st.memo) { const q = tilePos(st.memo.c, st.memo.i), a = toApp(q.x + 23, q.y + 12); fingerAt(a, null); EL.get(G.s.cols[st.memo.c][st.memo.i].id).classList.add('hintt'); return; }
    const tileApp = c => { const col = G.s.cols[c], q = tilePos(c, Math.max(0, col.length - 1)); return toApp(q.x + 23, q.y + 30); };
    const colApp = c => { const q = tilePos(c, G.s.cols[c].length); return toApp(q.x + 23, q.y + 30); };
    if (m.k === 'f') { fingerAt(tileApp(m.c), null); EL.get(FS.top(G.s.cols[m.c]).id).classList.add('hintt'); return; }
    const A = tileApp(m.from), B = m.k === 'tin' ? { x: HAND.x + HAND.w / 2, y: HAND.y + HAND.h / 2 } : colApp(m.to);
    EL.get(FS.top(G.s.cols[m.from]).id).classList.add('hintt');
    if (m.k === 'tin') $('hand').classList.add('hintc'); else colEl(m.to).classList.add('hintc');
    fingerAt(A, B);
  }
  function fingerAt(A, B) {
    const f = document.createElement('div'); f.className = 'finger'; f.innerHTML = svg('finger', '', 'width:40px;height:48px');
    const P = (q, sc, op) => ({ transform: `translate(${q.x - 14}px,${q.y}px) scale(${sc})`, opacity: op });
    if (!B) f.animate([P({ x: A.x, y: A.y + 16 }, 1, 0), { ...P(A, 1, 1), offset: .3 }, { ...P(A, .88, 1), offset: .5 }, { ...P(A, 1, 1), offset: .65 }, { ...P(A, 1, 1), offset: .85 }, P(A, 1, 0)], { duration: 1600, iterations: Infinity });
    else f.animate([P({ x: A.x, y: A.y + 16 }, 1, 0), { ...P(A, 1, 1), offset: .15 }, { ...P(A, .88, 1), offset: .25 }, { ...P(B, .88, 1), offset: .7 }, { ...P(B, 1, 1), offset: .8 }, P(B, 1, 0)], { duration: 2000, iterations: Infinity, easing: 'ease-in-out' });
    $('fx').appendChild(f);
  }
  /* 기대한 수를 뒀을 때 → 다음 단계 */
  function tutDid(m) {
    if (!G || !G.tut) return;
    const st = tutStep(); if (!st) return;
    if (st.alt && sameMove(m, st.alt)) { G.tut.altDone = 1; clearFinger(); setTimeout(() => G && G.tut && tutShow(), 420 * SPD); return; }
    G.tut.i++; G.tut.altDone = 0; clearFinger(); clearHintMark();
    $('tutbar').className = '';
    setTimeout(() => { if (G && G.tut && !FS.won(G.s)) tutShow(); }, 520 * SPD);
  }
  function tutFinish(skipped) {
    if (!G) return;
    const m = G.tut ? G.tut.mode : MODE;
    if (m === 3) SET.tut3 = 1; else PROGS[m].seen.tut = 1;
    save();
    $('tutbar').className = ''; $('tutskip').style.display = 'none'; clearFinger();
    if (!skipped) { SND.play('clear'); praise(m === 3 ? '준비 끝!' : '좋아요!', m === 3 ? '이제 본편 1판으로 가요' : '이제 이 모드 1판으로', true); }
    setTimeout(() => { setMode(m); startLevel(1); }, (skipped ? 0 : 1300) * SPD);
  }
  /* 플레이 기록 창 */
  function statsSheet() {
    const row = m => { const r = STATS.m[m], q = Object.entries(r.q).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([lv, c]) => `${lv}판(${c})`).join(' · ') || '-';
      return `<tr><td>${m === 3 ? '본편' : MODES[m].name}</td><td>${r.s}</td><td>${r.c}</td><td>${r.s ? Math.round(r.c / r.s * 100) : 0}%</td><td>${Math.round(r.ms / 60000)}분</td><td>${q}</td></tr>`; };
    modal(`<h2>플레이 기록</h2><p style="font-size:12px">이 기기에만 쌓여요 · 개인정보 없음 · 판 시작 · 클리어 · 이탈(끝내지 않고 떠남)</p>
      <table class="stt"><tr><th></th><th>시작</th><th>클리어</th><th>비율</th><th>시간</th><th>많이 그만둔 판</th></tr>${[3, 1, 2].map(row).join('')}</table>
      <p style="font-size:11px">최근 기록 ${STATS.ev.length}건(사건 단위 · 나중에 서버 지표로 옮길 수 있는 꼴)</p>
      <div class="btns"><div class="bm" data-a="close">닫기</div></div>`, 170);
  }

  /* ---------- 봇 · 시험용 손잡이 ---------- */
  window.__fs = {
    VER,
    get G() { return G; }, get FS() { return FS; }, get LV() { return LV; }, get SAVE() { return PROG; }, SET, get mode() { return MODE; }, setMode, startLevel, show, tapCol, act, doUndo, doHint, colEl, toApp, tilePos,
    get scr() { return SCR; }, get busy() { return G ? G.busy : 0; }, get sel() { return G ? G.sel : null; },
    get drag() { return D ? { x0: D.x0, y0: D.y0, x: D.x, y: D.y, tf: D.ids && EL.get(D.ids[0]) ? EL.get(D.ids[0]).style.transform : '', kind: D.kind, c: D.c, started: !!D.started, hover: D.hover ? D.hover.c : null, ok: D.hover ? D.hover.ok : false, ids: D.ids } : null; }, DRAG, HAND,
    flickPick: () => (D ? flickTarget() : null),
    get PW() { return PROGS[3].w; }, contSheetTest: () => contSheet(), PROGS, startDaily, dailyLevel, showIntro, showScene, drawRegion, contEligible, handGeo, get HANDGEO() { return Object.assign({}, HAND); }, failMark, nextAfterClear, stampLog,
    tutStep: () => tutStep(), playCut,
    /* 새 규칙 안내 봇(tools/rulecheck.mjs): 판 상태에서 읽은 규칙 · 이번 판에 띄운 안내 · 안내 끄기(자가 시험) */
    rulesIn: () => rulesIn(), get introLog() { return G && G.introLog ? G.introLog.slice() : []; }, set ruleOff(v) { RULE_OFF = v ? 1 : 0; }, RULE_NAME: k => RULE_NAME[k], rulesSheet: () => rulesSheet(), settingsSheet: g => settingsSheet(g),
    /* 창 넘침 검사 봇(tools/sheetcheck.mjs)이 모든 창을 하나씩 열어 봄 */
    sheets: { settings: () => settingsSheet(false), settingsGame: () => settingsSheet(true), rules: () => rulesSheet(), log: () => logSheet(), bag: () => bagSheet(), practice: () => practiceSheet(), stats: () => statsSheet(),
      short3: () => shortCard(G.s.faces ? G.s.faces[0] : 0, 3), short5: () => shortCard(G.s.faces ? G.s.faces[0] : 0, 5), stall: () => stallSheet(3), resume: () => resumeSheet(57), undoAd: () => undoAdSheet(), help: () => helpSheet(true),
      stuck: () => stuckSheet(), dead: () => deadSheet(2, '손에 맡길 칸이 없어요'), deadIce: () => deadSheet(2, '얼음 없이 옮기기만으로는 남은 짝을 못 맞춰요.', 'ice'), deadHand: () => deadSheet(1, '건넴 없이 옮기기만으로는 남은 짝을 못 맞춰요.', 'handoff'),
      limitIce: () => limitIntro({ k: 'ice', n: 7 }, null), limitHand: () => limitIntro({ k: 'handoff', n: 4 }, null), guide0: () => lakeGuide(['flip', 'surf', 'one', 'ice'], null, 0), guide1: () => lakeGuide(['flip', 'surf', 'one', 'ice'], null, 1), guide2: () => lakeGuide(['flip', 'surf', 'one', 'ice'], null, 2), guide3: () => lakeGuide(['flip', 'surf', 'one', 'ice'], null, 3), ...Object.fromEntries(['anchor', 'order', 'fog', 'soot', 'beam', 'rope'].map(k => ['card_' + k, () => trickCard(k, G.lv, null)])), dead0: () => deadSheet(0), cont: () => contSheet(), tools: () => toolsOffer(), pause: () => pauseSheet(), clear: () => clearLevel() },
    modeCardScreen,
    /* 봇용: 일꾼과 같은 단계로 이 판이 막다른 길인가('alive' | 'dead' | 'unknown') */
    deadVerdict() { if (FS.won(G.s)) return 'alive'; if (FS.isStuck(G.s)) return 'dead'; let r = null; for (const [w, ms] of [[60, 300], [250, 1500], [600, 4000], [1500, 15000]]) { r = solveT(G.s, w, ms); if (r && r.path) return 'alive'; } if (r && r.timeout) return 'unknown'; if (G.s.cols.reduce((a, c) => a + c.length, 0) + (G.s.tray ? G.s.tray.length : 0) <= 40 || G.s.flipLimit > 0 || G.s.flipMax > 0) { const q = solveT(G.s, 3000, 25000); if (q && q.path) return 'alive'; } return 'dead'; }, preLevel, get EM() { return EM; }, regionOf, trickOf, par3: L => par3(L),
    redraw() { for (const el of EL.values()) el.remove(); EL.clear(); $('board').innerHTML = ''; layout(); buildCols(); renderAll(false); drawHud(); },
    modalOn: () => $('modal').classList.contains('on'),
    /* 화면에 보이는 것과 상태가 맞나(그림 = 판정) */
    check() {
      if (!G) return 'no game';
      let n = 0;
      for (const [c, col] of G.s.cols.entries()) for (const [i, t] of col.entries()) {
        n++; const el = EL.get(t.id); if (!el) return `tile ${t.id} 요소 없음`;
        if (el._c !== c || el._i !== i) return `tile ${t.id} 자리 다름`;
        if (!PENDING.has(t.id) && (el._f !== t.f || el._h !== t.h)) return `tile ${t.id} 면 다름`;
        if (col.length > (G.s.cap ? G.s.cap[c] : G.s.H)) return `줄 ${c} 넘침`;
        if (!D && (el.style.transform || el.classList.contains('drag'))) return `tile ${t.id} 끌기 흔적 남음`;
      }
      if (EL.size !== n) return `요소 수 ${EL.size} ≠ 타일 ${n}`;
      return '';
    },
  };

  /* ---------- 원어데이 뒤로가기 (oad:back · 2026-11-29 운영 등록) ----------
     창이 열렸으면 그 창의 '닫기 쪽' 단추와 같게 → 판 안이면 일시정지 창 · 끝난 판이면 해도 → 해도 · 판 고르기 · 장면이면 세계 지도 · 해도
     세계 지도 · 프롤로그 = 첫 화면 → false (앱이 게임을 닫음) */
  function onBack() {
    if (D && typeof cancelDrag === 'function') { cancelDrag(); return true; }
    const m = $('modal');
    if (m.classList.contains('on')) {
      for (const a of ['contno', 'helpno', 'freeundo', 'resume', 'close']) {
        const b = m.querySelector(`[data-a="${a}"]`);
        if (b) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return true; }
      }
      if (SCR === 'game' && G && G.ended) { show('select'); return true; }
      closeModal(); return true;
    }
    if (SCR === 'game' && G) { if (G.ended) show('select'); else { if (G.sel != null) { G.sel = null; drawSel(); } pauseSheet(); } return true; }
    if (SCR === 'scene') { show('region'); return true; }
    if (SCR === 'region' || SCR === 'select') { show('title'); return true; }
    return false;
  }
  if (window.OADBACK) window.OADBACK.installBack(onBack);

  /* ---------- 시작 ---------- */
  fit();
  setMode(+Q.get('mode') || 3);
  const qlv = +Q.get('lv');
  /* 광고 · 확인 창 동안 소리 멈춤 */
  const hookBM = () => { if (window.OADBM) window.OADBM.setPause(on => SND.set(on ? 0 : SET.sound)); };
  hookBM(); addEventListener('oadbm', hookBM);
  /* 예전 기기(진행 있음)는 프롤로그를 건너뜀 */
  if (!PW().intro && (hasProg(1) || hasProg(2) || hasProg(3) || SET.tut3)) { PW().intro = 1; save(); }
  if (qlv && LV[qlv - 1]) { if (!isOpen(qlv)) PROG.open = Math.max(PROG.open, qlv); startLevelObj(LV[qlv - 1]); }
  else if (Q.get('intro') === '1') showIntro(+Q.get('cut') || 0);
  else if (Q.get('daily') === '1') startDaily();
  else if (Q.get('scene')) showScene(+Q.get('scene'), () => show('region'));
  else if (Q.get('region') === '1') { if (Q.get('ch')) REG_SEL = +Q.get('ch'); show('region'); }
  else if (Q.get('tut') === '1') startTutorial(Q.get('mode') && +Q.get('mode') !== 3 ? +Q.get('mode') : 3);
  else if (!NOSAVE && !PW().intro) showIntro(0); /* 처음 실행 → 프롤로그 3컷 → 30초 튜토리얼 → 1장 판 1 */
  else if (!NOSAVE && !SET.tut3) startTutorial(3);
  else show('title');
})();
