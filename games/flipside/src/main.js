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
    /* 본편 = '갈라진 세상' 1부 뒤집힌 군도 100판(rulesW · levelsW) — 예전 본편 28판이 판 1~28 그대로 · 저장 flipside.w1 (11-29) */
    3: { FS: window.FSW, LV: window.LEVELSW, key: 'flipside.w1', name: '본편', no: '③', line: '손에 쥘 수 있는 건 셋뿐',
      ch: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(c => ({ from: c * 10 - 9, to: c * 10, name: c + '장', f: 0 })) },
  };
  /* 임시 — 호수/온실 들어오면 끔: 군도 9 · 10장(섞임 장)은 원래 호수 · 온실 3장을 마쳐야 열림 · 첫 100판 테스트 판에서는 풀어 둠 */
  const UNLOCK_TEMP = true;
  const W = window.WORLD;
  let MODE = 1, CHAPTERS = MODES[1].ch;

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
      let raw = !NOSAVE && localStorage.getItem(MODES[m].key);
      /* 새 키 flipside.w1 이 없으면 예전 본편 flipside.m3(28판 · 별)을 1부 판 1~28 로 이어받음 — 옛 키는 지우지 않음 */
      if (!raw && m === 3 && !NOSAVE) { raw = localStorage.getItem('flipside.m3'); if (raw) PROGS[3].fromM3 = 1; }
      if (raw) Object.assign(PROGS[m], JSON.parse(raw));
    } catch (e) { /* 처음부터 */ }
  }
  /* 세계 진행(여행 가방 · 배 일지 · 오늘의 물빛 · 보관 힌트 · 응원 선물 · 장면 본 것) — 같은 flipside.w1 안 */
  PROGS[3].w = Object.assign({ intro: 0, scene: {}, bag: {}, hints: 0, log: { n: 0, day: '', streak: 0, last: '' }, daily: { day: '', done: 0 }, fails: {}, help: { day: '', n: 0 }, mech: {} }, PROGS[3].w || {});
  let PROG = SET;
  /* 본편(③) 판이 12 → 28 로 늘며 예전 n판은 새 MAP[n]판에 그대로 있음 → 진행 · 별 · 최고 기록을 옮겨 잃지 않게(한 번만) */
  const MAP3 = [0, 1, 2, 4, 6, 8, 10, 12, 14, 17, 20, 23, 26];
  if (!PROGS[3].v2) {
    const o = PROGS[3], st = {}, be = {};
    for (const k in o.stars) if (MAP3[k]) st[MAP3[k]] = o.stars[k];
    for (const k in o.best) if (MAP3[k]) be[MAP3[k]] = o.best[k];
    const open = o.stars[12] ? MAP3[12] + 1 : MAP3[Math.min(12, o.open || 1)];
    PROGS[3] = Object.assign(o, { stars: st, best: be, open: Math.max(1, open), v2: 1 });
  }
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
    MODE = m; FS = MODES[m].FS; LV = MODES[m].LV; CHAPTERS = MODES[m].ch; PROG = PROGS[m];
    if (m !== (SET.mode || 1)) { SET.mode = m; save(); }
    $('app').className = 'm' + m;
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
    if (id === 'world' || id === 'region' || id === 'intro' || id === 'scene') setMode(3);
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
    else if (a === 'restart') { closeModal(); failMark(); if (G.lv.daily) startLevelObj(G.lv); else startLevel(G.lv.n); }
    else if (a === 'select') { failMark(); show('select'); }
    else if (a === 'title') { failMark(); show('title'); }
    else if (a === 'next') nextAfterClear();
    else if (a === 'world') show('world');
    else if (a === 'rules') rulesSheet();
    else if (a === 'bagit') { const c = +b.dataset.c, it = W.CHAP[c].item; $('bagtxt').innerHTML = PW().bag[c] ? `<b style="color:#ffe2a0">${it[0]}</b><br>${it[1]}` : `${c}장을 마치면 들어와요`; }
    else if (a === 'practice') { const m = +b.dataset.m; if (!modeOpen(m)) { SND.play('no'); toast(`본편 ${MODE_OPEN_AT}판을 깨면 열려요 · 먼저 손맛을 익혀요`); return; } closeModal(); setMode(m); if (!PROG.seen.tut) startTutorial(m); else show('select'); }
    else if (a === 'contad' || a === 'contgold') contBuy(a === 'contad');
    else if (a === 'contno') { closeModal(); G.contNo = 1; track('cont_decline', { lv: G.lv.n }); const k = G.softK || 1; G.softK = 0; for (let i = 0; i < k; i++) doUndo(true); }
    else if (a === 'toolsad' || a === 'toolsgold') toolsBuy(a === 'toolsad');
    else if (a === 'helptake') helpTake();
    else if (a === 'helpno') { closeModal(); track('help_decline', { lv: G.lv.n }); }
    else if (a === 'restart0') { closeModal(); failMark(); startLevel(G.lv.n); }
    else if (a === 'freeundo') { closeModal(); doUndo(true); }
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
       <div class="tog ${SET.all ? 'on' : ''}" data-a="all">모든 판 열기(시험용)<i></i></div>
      </div>
      <div class="btns"><div class="two"><div class="bs" data-a="tutagain">튜토리얼 다시 보기</div><div class="bs" data-a="stats">플레이 기록</div></div><div class="bm" data-a="close">닫기</div>${inGame ? '' : ''}</div>`, 190);
  }
  function rulesSheet() {
    const tile = (f, hid) => `<div class="t" style="position:absolute;left:0;top:0;transform:scale(.8);transform-origin:0 0"><div class="edge" style="background:${TK.edge(f, MODE === 1 ? f ^ 1 : f, hid)}"></div><div class="box"><div class="fa">${faceHTML(f, hid)}</div></div></div>`;
    if (MODE === 2) {
      modal(`<h2>규칙 · ② 추리 정렬</h2><div class="rules">
        <div class="r"><div class="ic">${tile(0)}</div><div>줄 <b>끝 타일</b>을 <b>같은 그림 위</b>나 <b>빈 줄</b>에 놓아요 · 같은 그림으로 꽉 차면 닫혀요</div></div>
        <div class="r"><div class="ic">${tile(0, true)}</div><div><b>? 의 색</b>은 짝 두 그림 중 하나(해·달, 불·물 …)</div></div>
        <div class="r"><div class="ic"><div class="rthread"></div></div><div>위아래가 <b>금실로 이어지면 같은 그림</b>, 이어지지 않으면 다른 그림</div></div>
        <div class="r"><div class="ic">${svg('check', '', 'width:30px;height:30px;margin:7px;color:#e2bf7a')}</div><div>같은 그림이 다 모이면 <b>? 가 섞여 있어도 닫혀요</b> — 읽은 대로면 ? 가 금빛으로 뒤집혀요 · 위 숫자는 숨은 장수</div></div>
        </div><div class="btns"><div class="bm" data-a="close">알겠어요</div></div>`, 130);
      return;
    }
    if (MODE === 3) {
      const L = G && SCR === 'game' ? G.lv : null, ex = [];
      if (L && L.cap) ex.push('<b>부두 길이</b> — 줄마다 높이가 달라요(점 개수만큼)');
      if (L && /~/.test(L.cols.join(' '))) ex.push('<b>밧줄</b> — 묶인 두 장은 함께 옮겨요 · 손에 실으면 풀려요');
      if (L && /B/.test(L.cols.join(' '))) ex.push('<b>큰 짐(×2)</b> — 손 두 칸 · 같은 그림 두 장 몫');
      if (L && L.buoy) ex.push('<b>부표</b> — 아무 그림이나 한 장 맡기는 칸');
      if (L && L.flips) ex.push(`<b>손 뒤집기</b> — 손의 타일을 톡 · 짝 그림으로(${L.flips}번)`);
      if (L && L.fam) ex.push('<b>비친 색</b> — ? 의 색은 짝 두 그림 중 하나');
      modal(`<h2>규칙 · 뒤집힌 군도</h2><div class="rules">${ex.length ? `<div class="r" style="display:block;text-align:left;color:#ffe2a0">이 판의 장치 · ${ex.join('<br>')}</div>` : ''}
        <div class="r"><div class="ic">${tile(0)}</div><div>줄 <b>끝 타일</b>을 <b>같은 그림 위</b>나 <b>빈 줄</b>에 놓아요</div></div>
        <div class="r"><div class="ic">${tile(3)}</div><div>집은 타일을 <b>아래 손(3칸)</b>에 맡길 수 있어요 · 손의 그림을 끌어 다시 내려놓아요</div></div>
        <div class="r"><div class="ic">${tile(4)}</div><div>손에 <b>같은 그림 3장</b>이 모이면 터져요 · 그 그림은 <b>남은 장수만</b> 모으면 줄이 닫혀요</div></div>
        <div class="r"><div class="ic">${tile(0, true)}</div><div>? 는 줄 끝에 드러날 때 열려요 · 손이 꽉 차면 막힐 수 있어요</div></div>
        </div><div class="btns"><div class="bm" data-a="close">알겠어요</div></div>`, 150);
      return;
    }
    modal(`<h2>규칙</h2><div class="rules">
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
  /* 섞임 장(9 · 10)은 원래 호수 · 온실 3장 뒤 — 첫 100판 판에서는 UNLOCK_TEMP 로 풀어 둠 */
  const gateOK = c => c <= 8 || UNLOCK_TEMP;
  const litCount = () => Object.keys(P3().stars).filter(k => +k >= 1 && +k <= 120).length;
  const starCount = () => { let t = 0; for (const k in P3().stars) t += P3().stars[k]; return t; };
  const curLevel = () => Math.min(P3().open, window.LEVELSW.length);
  const logOpen = () => !!P3().stars[30] || SET.all;
  const isBoss = lv => !!(lv && lv.boss);
  const addHints = k => { PW().hints = Math.min(9, (PW().hints || 0) + k); };
  function chapterState(c) {
    const P = P3(), from = c * 10 - 9;
    if (c > 10) return { n: c, open: from <= P.open, done: 0, soon: 1, boss: c === 12 };
    let done = 0, st = 0; for (let n = from; n < from + 10; n++) if (P.stars[n]) { done++; st += P.stars[n]; }
    return { n: c, open: (SET.all || from <= P.open) && gateOK(c), done, stars: st, boss: c === 4 || c === 8 };
  }
  function drawWorld() {
    const P = P3(), n = curLevel(), lv = window.LEVELSW[n - 1], c = chOf(n), C = W.CHAP[c];
    const allDone = !!P.stars[100];
    let st = 0; for (let k = c * 10 - 9; k <= c * 10; k++) st += P.stars[k] || 0;
    const lit = litCount(), dd = PW().daily, L = PW().log;
    const o = {
      lit, total: 600,
      regions: [{ done: lit, max: 120, open: 1, cur: 1 }, { done: 0, max: 120, open: 0 }, { done: 0, max: 120, open: 0 }],
      cont: allDone ? { kicker: '1부 뒤집힌 군도 · 첫 100판 완주', name: '다음 바다는 준비 중', sub: `${W.star(1)} 별 ${starCount()} / 300 · 아무 판이나 다시 별 3개에 도전해요`, btnA: '해도 보기', btnB: '뒤집힌 군도' }
        : { kicker: `1부 뒤집힌 군도 · ${c}장`, name: C.name, sub: `${W.star(1)} ${st} / 30 · 판 ${(n - 1) % 10 + 1} / 10 · ${C.mech}`, btnA: P.open > 1 ? '이어서 하기' : '출항', btnB: `${c}장 · 판 ${n} · ${lv.name}` },
      daily: { title: '오늘의 물빛', sub: dd.day === dayKey() && dd.done ? '오늘은 맑음 · 다 깼어요' : '오늘은 군도 · 맑음', done: dd.day === dayKey() && dd.done },
      log: { open: logOpen(), stamps: L.n ? ((L.n - 1) % 7) + 1 : 0, sub: logOpen() ? (L.streak >= 2 ? `${L.streak}일 연속 출항` : `도장 ${L.n}개`) : '항해 기록' },
      bag: Object.keys(PW().bag).length, glass: 1, practice: [1, 2].filter(m => modeOpen(m)).length,
    };
    $('world').innerHTML = W.worldMap(o);
  }
  let REG_SEL = 0;
  function drawRegion(sel) {
    if (sel) REG_SEL = sel;
    if (!REG_SEL) REG_SEL = Math.min(10, chOf(curLevel()));
    const chapters = [null]; for (let c = 1; c <= 12; c++) chapters.push(chapterState(c));
    const c = REG_SEL, lv = [];
    if (c <= 10) for (let n = c * 10 - 9; n <= c * 10; n++) { const L = window.LEVELSW[n - 1], open = isOpen(n); lv.push({ n, open, stars: P3().stars[n] || 0, next: n === P3().open && !P3().stars[n], boss: !!L.boss, rest: !!L.rest }); }
    $('region').innerHTML = W.regionMap({ chapters, sel: c, lv, lit: litCount() });
  }
  /* 프롤로그(처음 한 번 · 언제든 건너뛰기) */
  let INTRO_I = 0;
  function showIntro(i) { INTRO_I = i || 0; show('intro'); $('intro').innerHTML = W.introCut(INTRO_I); }
  function introDone() {
    PW().intro = 1; save();
    if (!SET.tut3) startTutorial(3); else { setMode(3); startLevel(curLevel()); }
  }
  /* 장 끝 장면 · 중간 사건: 컷을 넘기고 끝나면 after() */
  let SC = null;
  function showScene(ch, after, reward, btn) {
    SC = { ch, k: 0, after, reward, btn };
    show('scene'); drawScene();
  }
  function drawScene() { $('scene').innerHTML = W.scene(SC.ch, SC.k, { reward: SC.reward, btn: SC.btn }) + W.sceneTiles(SC.ch); }
  function sceneNext(skip) {
    if (!SC) return;
    const C = W.CHAP[SC.ch];
    if (!skip && SC.k < C.scene.length - 1) { SC.k++; drawScene(); SND.play('flip'); return; }
    const a = SC.after; SC = null; a ? a() : show('region');
  }
  /* 장 보상(10판마다): 여행 가방 1 + 보관 힌트 1 + 짧은 장면 — 한 번만 */
  function chapterReward(ch, after) {
    const W0 = PW(), first = !W0.scene[ch];
    if (first) { W0.scene[ch] = 1; W0.bag[ch] = 1; addHints(1); if (ch === 4 || ch === 8) addHints(2); save(); track('chapter_clear', { ch }); }
    const it = W.CHAP[ch].item;
    const reward = first ? `여행 가방 · ${it[0]} · 보관 힌트 +${ch === 4 || ch === 8 ? 3 : 1}` : '';
    showScene(ch, after, reward, ch === 10 ? '세계 지도로' : '해도로');
  }
  /* 오늘의 물빛: 열린 장의 판 하나를 날마다 다른 모습으로(줄 순서 · 그림 바꿈 — 구조가 같아 풀림 · 운 0 그대로) · 600 밖 */
  function hashStr(t) { let h = 2166136261; for (const ch of t) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function dailyLevel(day) {
    const seed = hashStr('flip' + (day || dayKey()));
    const maxCh = Math.max(1, Math.min(8, chOf(Math.max(1, P3().open - 1))));
    const pool = FSW_.dailyPool(window.LEVELSW, maxCh);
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
    if (!logOpen()) { toast('30판을 지나면 배 일지를 받아요'); return; }
    const pos = L.n ? ((L.n - 1) % 7) + 1 : 0;
    const cells = LOGR.slice(1).map((r, i) => `<div class="lc${i < pos ? ' on' : ''}">${i + 1}<span>${r[0].replace('보관 ', '').replace(' 그림', '')}</span></div>`).join('');
    modal(`<h2>배 일지</h2><p>그날 판 하나를 깨면 도장 하나 · 하루 빠져도 쌓인 도장은 그대로예요<br>3일 연속이면 순풍 — 보관 힌트 +1</p>
      <div class="logrow">${cells}</div><p style="font-size:12px">모은 도장 ${L.n}개 · 연속 ${L.streak}일 · 보관 힌트 ${PW().hints}/9 · 배 꾸미기 ${PW().deco || 0}</p>
      <div class="btns"><div class="bm" data-a="close">닫기</div></div>`, 190);
  }
  function bagSheet() {
    const B = PW().bag;
    const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(c => `<div class="it${B[c] ? '' : ' off'}" data-a="bagit" data-c="${c}">${W.tile(B[c] ? W.CHAP[c].f : -1, 0, 0, 34, 'position:relative')}</div>`).join('');
    modal(`<h2>여행 가방</h2><p>장을 마칠 때마다 하나씩 · ${Object.keys(B).length} / 10</p><div class="bag">${items}</div><div class="bagtxt" id="bagtxt">물건을 눌러 보세요</div>
      <div class="btns"><div class="bm" data-a="close">닫기</div></div>`, 170);
  }
  function practiceSheet() {
    const card = m => { const open = modeOpen(m), P = PROGS[m]; let st = 0; for (const k in P.stars) st += P.stars[k];
      return `<div class="bs" data-a="practice" data-m="${m}" style="height:64px;flex-direction:column;gap:4px">${open ? '' : svg('lock', '', 'width:14px;height:14px;display:inline-block')}${MODES[m].name}<small style="font:700 11.5px/1 P;color:#9fb0bd">${open ? `${MODES[m].line} · 별 ${st} / ${MODES[m].LV.length * 3}` : `본편 ${MODE_OPEN_AT}판을 깨면 열려요`}</small></div>`; };
    modal(`<h2>연습장</h2><p>본편과 따로 쌓이는 규칙 연습 판이에요</p><div class="btns">${card(1)}${card(2)}<div class="bm" data-a="close">닫기</div></div>`, 200);
  }
  function worldTap(e) {
    const b = e.target.closest('[data-w]'); if (!b) return;
    SND.init(); SND.play('ui');
    const a = b.dataset.w;
    if (a === 'go') { if (P3().stars[100]) { drawRegion(10); show('region'); return; } setMode(3); startLevel(curLevel()); }
    else if (a === 'region') { const r = +b.dataset.r; if (r === 0) { REG_SEL = 0; show('region'); } else { SND.play('no'); shakeEl(b); toast(`${W.REGIONS[r].name}는 다음 업데이트에서 열려요 · 지금은 군도를 끝까지`); } }
    else if (a === 'lockR') toast(`${W.REGIONS[+b.dataset.r].name} · 앞 지역을 마치면 열려요`);
    else if (a === 'daily') { const d = PW().daily; if (d.day === dayKey() && d.done) toast('오늘의 물빛은 다 깼어요 · 다시 하기는 언제나 무료'); startDaily(); }
    else if (a === 'log') logSheet();
    else if (a === 'bag') bagSheet();
    else if (a === 'glass') toast('유리 세트 1 / 10 · 지역을 마치면 새 유리가 열려요');
    else if (a === 'practice') practiceSheet();
    else if (a === 'settings') settingsSheet();
    else if (a === 'world') show('world');
    else if (a === 'rules') rulesSheet();
    else if (a === 'chap') { const c = +b.dataset.c, C = chapterState(c); if (C.soon) { toast(`${c}장은 다음 업데이트에서 열려요`); return; } if (!C.open && !gateOK(c)) { toast('호수 · 온실 3장을 마치면 열려요'); return; } drawRegion(c); }
    else if (a === 'lv') { const n = +b.dataset.n; if (!isOpen(n)) { SND.play('no'); shakeEl(b); toast('앞 판을 깨면 열려요'); return; } setMode(3); startLevel(n); }
    else if (a === 'chgo') { const c = REG_SEL, from = c * 10 - 9, C = chapterState(c); if (!C.open) { SND.play('no'); toast('앞 장을 마치면 열려요'); return; } let n = from; while (n < c * 10 && P3().stars[n]) n++; if (!isOpen(n)) n = from; setMode(3); startLevel(n); }
    else if (a === 'soon') toast('군도 11 · 12장과 호수 · 온실은 다음 업데이트예요');
    else if (a === 'intronext') { if (INTRO_I < 2) { INTRO_I++; $('intro').innerHTML = W.introCut(INTRO_I); SND.play('flip'); } }
    else if (a === 'introgo' || a === 'introskip') introDone();
    else if (a === 'scenenext') sceneNext(false);
    else if (a === 'sceneskip') sceneNext(true);
  }
  for (const id of ['world', 'region', 'intro', 'scene']) $(id).addEventListener('click', worldTap);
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
    const used = G && SCR === 'game' ? (MODE === 1 ? G.lv.pairs : MODE === 2 ? G.lv.faces.length / 2 : 5) : 5;
    const pr = [0, 2, 4, 6, 8].map((f, i) => `<div class="pr${i < used ? '' : ' off'}">${mini(f)}${svg(MODE === 1 ? 'flip' : 'pencil', 'ar')}${mini(f + 1)}<span>${NAME[f]} · ${NAME[f + 1]}</span></div>`).join('');
    const sideHead = `<div class="t1 goldtxt">플립사이드</div><div class="t2">FLIPSIDE${MODE === 1 ? '' : ' · ' + MODES[MODE].no + ' ' + MODES[MODE].name}</div>`;
    if (MODE === 3) {
      const fl = G && SCR === 'game' ? G.lv.faces : [0, 3, 4, 7, 8, 2, 5, 6, 1, 9];
      $('side-l').innerHTML = sideHead + `<div class="h" style="margin-top:46px">이 판의 그림</div>` + fl.map(f => `<div class="pr">${mini(f)}<span>${NAME[f]}</span></div>`).join('');
    } else $('side-l').innerHTML = sideHead + `<div class="h" style="margin-top:46px">${MODE === 1 ? '짝 표' : '집안(? 의 색) 표'}</div>${pr}`;
    const key = (k, t) => `<div class="key"><span>${k}</span><span>${t}</span></div>`;
    let info = '';
    if (G && SCR === 'game') {
      const L = G.lv, n = G.s.cols.length, e = L.cols.filter(c => !c).length;
      const kinds = MODE === 1 ? `짝 ${L.pairs}쌍` : `그림 ${L.faces.length}종`;
      const extra = MODE === 1 ? (L.flips ? '뒤집기 ' + L.flips + '번까지' : '뒤집기 제한 없음') : MODE === 2 ? '단서: 집안 색 + 금실' : '손 3칸';
      info = `<div class="h">이 판</div><div class="info">STAGE ${L.n} · ${L.name}<br>${kinds} · 줄 ${n} · 빈 줄 ${e} · 높이 ${L.H}<br>${extra} · 되돌리기 ${G.undo}<br>별 3개: ${L.par}수 이하</div>`;
    }
    const keys = MODE === 1 ? key('끌기', '줄 끝 타일 옮기기(점선 줄 = 뒤집고 놓기)') + key('클릭', '끝 타일 뒤집기 · 우클릭도') + key('Space', '끄는 중 뒤집기')
      : MODE === 2 ? key('끌기', '줄 끝 타일 옮기기')
        : key('끌기', '줄 끝 타일 옮기기 · 아래 손으로 내리기') + key('클릭', '끝 타일을 손에 맡기기');
    $('side-r').innerHTML = `<div class="h" style="margin-top:0">조작</div>${keys}${key('Z', '되돌리기')}${key('H', '힌트')}${key('Esc', '내려놓기 · 일시정지')}${info}`;
  }

  /* ---------- 타일 그림 ---------- */
  /* 타일 앞면 = 구운 젤리 유리 그림(tiles.js) · 끝 타일용과 묻힌 타일용 두 장을 두고 CSS 가 하나만 보임 · big = 처음 화면 큰 타일 */
  function faceHTML(f, hid, memo, big) {
    if (hid && (MODE === 2 || (MODE === 3 && G && G.lv && G.lv.fam)) && f >= 0) {
      return `<div class="face tk">${TK.faceImgs(-1, f & ~1)}${memo != null ? `<div class="memo" style="background:${grad(memo)}">${ico(memo)}</div>` : ''}</div>`;
    }
    if (hid) return `<div class="face tk">${TK.faceImgs(-1)}</div>`;
    return `<div class="face tk">${TK.faceImgs(f, null, big)}</div>`;
  }
  /* 작은 그림 타일(짝 표 · 장 머리 · 뒤집기 단추) */
  const mini = (f, cls) => `<div class="mini tkm${cls ? ' ' + cls : ''}">${TK.one('f' + f)}</div>`;

  /* ================= 게임 ================= */
  let G = null;
  const EL = new Map(); /* 타일 id → 요소 */
  const DYING = new Map(); /* 닫혀서 사라지는 중인 타일 요소 */
  const PENDING = new Set(); /* 상태로는 열렸지만 공개 연출 전인 타일 */
  const TOOLY = 716;
  const AREA = { top: 176, bot: 640 };
  /* ③ 은 손(대기 칸)이 판 아래 엄지 쪽(대표 11-19 피드백) — 판은 위로 올리고 손 칸 위까지만 */
  const areaTop = () => MODE === 3 ? 124 : AREA.top;
  const areaBot = () => MODE === 3 ? HAND.y - 30 : AREA.bot;

  function startLevel(n) { startLevelObj(LV[n - 1]); }
  function startLevelObj(lv) {
    const n = lv.n;
    statLeave();
    G = {
      lv, s: FS.fromLevel(lv), hist: [], undo: 5, hint: 3, sel: null, busy: 0, score: 0, flipCloses: 0, hintsUsed: 0,
      lastNo: -1, idle: 0, tutorFlipDone: false, hintMark: null, shown: 0, cleared: 0, gen: (G ? G.gen : 0) + 1,
      memo: {}, reads: 0, misreads: 0, selHand: null, handPend: [], handHide: new Set(), bursts: 0,
      extra: 0, contUsed: 0, contNo: 0, toolsUsed: 0, stuckMax: 0,
    };
    /* 장 보스 · 큰 보스는 무료 되돌리기 8 · 힌트 4 (bm_plan 5-1) */
    if (MODE === 3 && isBoss(lv)) { G.undo = 8; G.hint = 4; }
    for (const el of DYING.values()) el.remove(); DYING.clear(); PENDING.clear();
    if (lv.tut) G.tut = { i: 0, mode: MODE };
    else if (lv.daily) { G.t0 = Date.now(); track('stage_start', { lv: 'daily', base: lv.base }); }
    else { PROG.last = n; G.t0 = Date.now(); SET.cur = { m: MODE, lv: n, ms: 0 }; save(); stat('start', MODE, n); if (MODE === 3) track('stage_start', { lv: n, ch: lv.ch }); }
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
    if (!lv.tut) banner(lv.daily ? '오늘의 물빛' : MODE === 3 ? `${lv.ch}장 · 판 ${n}` : `STAGE ${n}`, lv.daily ? '맑음 · 군도 바다' : lv.name);
    if (prev && lv.pairs > prev.pairs) setTimeout(() => { const p = document.querySelectorAll('#g-pairs .pair'); const el = p[lv.pairs - 1]; if (el) el.classList.add('new'); }, 300);
    if (lv.flips && !PROG.seen['flips' + lv.flips]) { PROG.seen['flips' + lv.flips] = 1; save(); setTimeout(() => toast(`이 판은 뒤집기가 ${lv.flips}번뿐이에요 · 아껴 쓰세요`, 'warm', 3200), 900 * SPD); }
    if (MODE === 2 && lv.n === 4 && !PROG.seen.count) { PROG.seen.count = 1; save(); setTimeout(() => toast('위 숫자는 아직 숨은 장수 · 세어 보면 남은 ? 가 보여요', 'warm', 4200), 1200 * SPD); }
    if (lv.tut) setTimeout(() => { if (G && G.tut) tutShow(); }, 600 * SPD);
    else if (lv.n === 1 && !(MODE === 3 ? SET.tut3 : PROG.seen.tut)) tutor();
    else if (MODE === 3 && !lv.daily) { mechTip(lv); helpCheck(lv); }
  }
  /* 장치 첫 등장: 그 장 1판에 한 줄 + 손가락(해결기 첫 수 중 장치를 쓰는 수) — 한 번만 */
  const MECH_TIP = {
    31: ['부두 길이', '줄마다 길이가 달라요 · 긴 부두엔 더 높이 쌓아 둘 수 있어요'],
    41: ['밧줄 짐', '밧줄로 묶인 두 장은 함께 움직여요 · 손에 실으면 매듭이 풀려요'],
    51: ['큰 짐', '큰 짐(×2)은 손 두 칸을 차지하지만 두 장 몫이에요 · 같은 그림 한 장만 더하면 터져요'],
    61: ['부표', '부표에는 아무 그림이나 한 장 맡길 수 있어요'],
    71: ['그물', '부두 길이 · 밧줄 · 큰 짐이 한 판에 나와요'],
    81: ['손 뒤집기', '손에 있는 타일을 톡 누르면 짝 그림으로 뒤집혀요 · 판마다 횟수가 있어요'],
    91: ['비친 색', '? 에 비친 색은 짝 두 그림 중 하나예요(해·달, 불·물 …)'],
  };
  function mechTip(lv) {
    const t = MECH_TIP[lv.n]; if (!t || PW().mech[lv.n]) return;
    PW().mech[lv.n] = 1; save();
    setTimeout(() => { if (G && G.lv === lv) { toast(`<b>새 장치 · ${t[0]}</b> — ${t[1]}`, 'warm', 5200); G.mechFinger = 1; tutor(); } }, 1700 * SPD);
  }

  /* 판 배치: 줄 수 · 높이에 맞춰 크게(줄이 적으면 확대) */
  function layout() {
    const n = G.s.cols.length, m = FS.perRow(n), rows = Math.ceil(n / m), H = G.s.cap ? Math.max(G.s.H, ...G.s.cap) : G.s.H;
    const colH = 12 + (H - 1) * 26 + 50;
    const bw = m * 60 - 6, bh = rows * colH + (rows - 1) * 18;
    const top = areaTop();
    const bot = areaBot();
    const s = Math.min(1.45, 350 / bw, (bot - top) / bh);
    const L = (390 - bw * s) / 2, T = top + ((bot - top) - bh * s) / 2;
    const pos = [];
    for (let c = 0; c < n; c++) {
      const r = Math.floor(c / m), inRow = Math.min(m, n - r * m), off = (m - inRow) * 30;
      pos.push({ x: off + (c % m) * 60, y: r * (colH + 18) });
    }
    G.L = { n, m, rows, colH, bw, bh, s, L, T, pos };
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
      d.innerHTML = dots + '</div>' + (G.s.buoy && G.s.buoy[c] ? '<div class="buoyring"></div>' : '');
      d.classList.toggle('buoy', !!(G.s.buoy && G.s.buoy[c]));
      d.classList.toggle('long', cap > G.s.H);
      b.appendChild(d);
    }
    /* 뒤집기 단추 */
    if (!$('chip')) { const chip = document.createElement('div'); chip.className = 'chip'; chip.id = 'chip'; $('game').appendChild(chip); }
  }
  const colEl = c => $('board').children[c];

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
    const memo = MODE === 2 && h && G && G.memo[el._id] != null ? G.memo[el._id] : null;
    if (el._f === f && el._h === h && el._m === memo) return;
    el._f = f; el._h = h; el._m = memo;
    el.querySelector('.fa').innerHTML = faceHTML(f, h, memo);
    /* 옆면 색: ① 은 뒷면(짝) 색 · ② ③ 은 뒷면이 없으니 제 색 */
    const backF = MODE === 1 ? f ^ 1 : f;
    el.querySelector('.edge').style.background = TK.edge(f, backF, h);
    el.querySelector('.sl').style.background = TK.slab(f, backF, h, 1); el.querySelector('.sr').style.background = TK.slab(f, backF, h, 0);
    const bk = el.querySelector('.back');
    bk.innerHTML = TK.one('m' + backF);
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
      if (fresh) el.animate([{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 260 * SPD + 1, delay: (c * 25 + i * 18) * SPD, fill: 'backwards', easing: 'ease-out' });
    }));
    for (const [id, el] of EL) if (!alive.has(id)) { el.remove(); EL.delete(id); }
    if (MODE === 2) drawThreads();
    drawDots();
    drawSel();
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
    if (MODE === 1) {
      for (let k = 0; k < L.pairs; k++) pr += `<div class="pair">${mini(k * 2)}${svg('flip', 'ar')}${mini(k * 2 + 1)}</div>`;
      $('g-pairs').innerHTML = pr;
      $('g-pairs').style.justifyContent = L.pairs < 4 ? 'center' : 'space-around';
      $('g-pairs').style.gap = L.pairs < 4 ? '22px' : '0';
    } else if (MODE === 2) {
      /* 숨은 장수: 그림마다 아직 '?' 속에 있는 장수(보이는 것 · 닫힌 것을 빼면 셀 수 있는 정보) — 짝끼리 붙여 집안이 보이게 */
      const hidCnt = {}; for (const c of G.s.cols) for (const t of c) if (t.h) hidCnt[t.f] = (hidCnt[t.f] || 0) + 1;
      for (let k = 0; k < L.faces.length; k += 2) {
        pr += `<div class="pair">` + [L.faces[k], L.faces[k + 1]].map(f => `<div class="cnt${hidCnt[f] ? '' : ' zero'}">${mini(f)}<span>${hidCnt[f] || 0}</span></div>`).join('') + `</div>`;
      }
      $('g-pairs').innerHTML = `<div class="cntlab">숨은<br>장수</div>` + pr;
      $('g-pairs').style.justifyContent = 'space-around'; $('g-pairs').style.gap = '0';
    } else drawHand();
    const fc = $('g-flipcnt');
    if (L.flips) { const left = FS.flipsLeft(G.s); fc.style.display = 'block'; fc.innerHTML = `${MODE === 3 ? '손 뒤집기' : '남은 뒤집기'} <b>${left}</b> / ${L.flips}`; fc.classList.toggle('low', left <= 3); } else fc.style.display = 'none';
    const nt = 2, w = 390 / nt; /* 연필은 단추 없이 '?' 를 톡(11-19 대표 "켜기 끄기가 뭔지 모르겠음") */
    $('b-undo').style.cssText = `left:${w * 0 + w / 2 - 32}px;top:${TOOLY}px`;
    $('b-memo').style.display = 'none';
    $('b-hint').style.cssText = `left:${w * (nt - 1) + w / 2 - 32}px;top:${TOOLY}px`;
    $('g-pairs').style.display = MODE === 3 ? 'none' : 'flex';
    $('hand').style.display = MODE === 3 ? 'block' : 'none';
    const tut = !!G.tut;
    for (const id of ['b-undo', 'b-hint', 'b-pause', 'b-gear']) $(id).style.display = tut ? 'none' : '';
    $('tutskip').style.display = tut ? 'flex' : 'none';
    if (!tut) $('tutbar').className = '';
    $('g-num').textContent = tut ? '연습' : L.daily ? '물빛' : L.n;
    document.querySelector('#game .stagehd .lab').textContent = MODE === 3 && !tut ? (L.daily ? 'TODAY' : `${L.ch}장${L.boss === 2 ? ' · 큰 보스' : L.boss ? ' · 보스' : L.rest ? ' · 쉼' : ''}`) : 'STAGE';
    $('n-undo').textContent = G.undo; $('n-undo').classList.toggle('zero', G.undo <= 0);
    $('n-hint').textContent = G.hint; $('n-hint').classList.toggle('zero', G.hint <= 0);
  }

  /* ---------- ③ 손 3칸 ---------- */
  /* 손 3칸: 판 아래 · 되돌리기/힌트 단추 위(엄지가 닿는 띠) — 칸 62×64 앱px(폴드에서도 54px 이상) */
  const HAND = { x: 62, y: 582, w: 266, h: 92, sp: 82 };
  /* 손 칸 수(3 · '한 칸 더' 4 · 5)에 맞춰 손 띠 폭과 칸 간격을 정함 — 폰 390 · 폴드 344 에서 넘치지 않게 */
  function handGeo() {
    const size = G && MODE === 3 ? G.s.tsize : 3;
    HAND.sp = size <= 3 ? 82 : size === 4 ? 76 : 68;
    HAND.w = 40 + (size - 1) * HAND.sp + 62; HAND.x = Math.round((390 - HAND.w) / 2);
    const el = $('hand'); el.style.left = HAND.x + 'px'; el.style.width = HAND.w + 'px'; el.classList.toggle('wide', size >= 4);
  }
  /* 손 k 번째 타일의 칸 자리(큰 짐은 두 칸이라 앞 타일 무게만큼 밀림) */
  const unitsBefore = k => { let u = 0; const tr = G ? G.s.tray : []; for (let i = 0; i < k && i < tr.length; i++) u += tr[i].w || 1; return u + Math.max(0, k - tr.length); };
  const slotXY = k => ({ x: HAND.x + 20 + unitsBefore(k) * HAND.sp + 4, y: HAND.y + 14 + 4 });
  function drawHand() {
    if (MODE !== 3 || !G) return;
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
    if (used >= size) pill = '손이 꽉 찼어요 · 내려놓을 곳을 찾아요';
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
    if (MODE === 3 && G.selHand != null) { for (let j = 0; j < s.cols.length; j++) if (FS.canTrayOut(s, G.selHand, j)) out.put.push(j); return out; }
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
    if (MODE === 3) drawHand();
    if (MODE === 3 && G.selHand != null) {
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
    if (MODE !== 1) { chip.className = 'chip'; if (MODE === 3) drawHand(); return; }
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
    if (c === 'hand') return MODE === 3 && FS.canTrayIn(s, D.c) ? { k: 'tin', from: D.c } : null;
    if (c === D.c) return null;
    if (FS.canPlace(s, D.c, c)) return { k: 'm', from: D.c, to: c };
    if (MODE === 1 && FS.canFlip(s, D.c)) { const x = FS.clone(s); FS.top(x.cols[D.c]).f ^= 1; x.flips++; if (FS.canPlace(x, D.c, c)) return { k: 'fm', from: D.c, to: c }; }
    return null;
  }
  function hoverAt(x, y) {
    const cand = [];
    for (let c = 0; c < G.L.n; c++) { const d = rectDist(colRect(c), x, y); if (d <= DRAG.SNAP) cand.push({ c, d, ok: !!dropMove(c) }); }
    if (MODE === 3 && D.kind === 'col') { const d = rectDist({ x: HAND.x, y: HAND.y, w: HAND.w, h: HAND.h }, x, y); if (d <= DRAG.SNAP) cand.push({ c: 'hand', d, ok: !!dropMove('hand') }); }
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
    const all = [...Array(G.L.n).keys()].concat(MODE === 3 && D.kind === 'col' ? ['hand'] : []);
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
      G.selHand = D.f; G.sel = null;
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
      if (D.hover && typeof D.hover.c === 'number') { const hc = D.hover.c; snapBack(FS.whyNot(G.s, D.c, hc)); const e = colEl(hc); e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); return; }
      if (D.hover && D.hover.c === 'hand') return snapBack('손이 꽉 찼어요 · 손의 타일을 먼저 내려놓아요');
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
      if (MODE === 3 && t.f != null && G.s.flips > 0) { if (FS.canHandFlip(G.s, t.f)) act({ k: 'hf', f: t.f }); return; }
      if (MODE === 3 && t.f != null && G.lv.flips) { SND.play('no'); toast('손 뒤집기를 다 썼어요 · 되돌리기로 아껴 볼까요'); return; }
      toast('손의 타일은 끌어서 줄에 놓아요'); return;
    }
    const c = t.c, col = G.s.cols[c];
    /* ② '?' 를 톡: 메모 없음(11-19 대표 두 번째 피드백 — 메모가 진짜 뒤집힌 타일로 보임) · 그 '?' 만 살짝 흔들고 한 줄 */
    if (MODE === 2 && col.length && memoTarget(c, t.ev)) { qNudge(c, t.ev); return; }
    if (!col.length) { toast('빈 줄이에요 · 줄 끝 타일을 끌어다 놓아요'); return; }
    if (MODE === 1) { doFlip(c); return; }
    if (MODE === 3) { if (FS.canTrayIn(G.s, c)) act({ k: 'tin', from: c }); else { SND.play('no'); toast('손이 꽉 찼어요 · 손의 타일을 먼저 내려놓아요'); shakeEl($('hand')); } return; }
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
    if (e.target.closest('#chip')) { if (D && D.started && D.kind === 'col') flipWhileDrag(); else if (G.sel != null) doFlip(G.sel); return; }
    if (D) return; /* 두 번째 손가락은 끌기에 쓰지 않음(단추만) */
    const c0 = colAt(e);
    if (e.button === 2 && MODE === 1) { if (c0 >= 0 && G.s.cols[c0].length && !G.busy) { G.sel = c0; doFlip(c0); } return; }
    if (SET.tapMove) {
      /* 예전 방식: 눌러 고르고 눌러 놓기 */
      if (G.busy) return;
      if (MODE === 3 && e.target.closest('#hand')) { handTap(e); return; }
      if (MODE === 2 && c0 >= 0 && G.s.cols[c0].length && memoTarget(c0, e)) { qNudge(c0, e); return; }
      if (c0 < 0) { if (G.sel != null) { G.sel = null; drawSel(); } return; }
      tapCol(c0); return;
    }
    const p = appXY(e);
    if (MODE === 3 && e.target.closest('#hand')) {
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
    if (MODE === 3 && G.selHand != null) {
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
    if ((m.k === 'f' || m.k === 'fm') && !FS.canFlip(G.s, m.k === 'f' ? m.c : m.from)) { rejectCol(m.k === 'f' ? m.c : m.from, '뒤집기를 다 썼어요 · 되돌리기로 아껴 볼까요'); return; }
    clearHintMark();
    G.hist.push({ s: FS.clone(G.s), score: G.score, flipCloses: G.flipCloses });
    const ev = FS.apply(G.s, m);
    if (m.k === 'f' || m.k === 'fm') { G.tutorFlipDone = true; }
    /* 뒤집은 뒤 그 줄을 계속 집고 있을지: 탭으로 옮기기 방식 · 끄는 중 뒤집기일 때만(스와이프 방식의 탭 뒤집기는 내려놓음) */
    const keepSel = m.k === 'f' && G.s.cols[m.c].length && (SET.tapMove || m.keepDrag) ? m.c : null;
    G.acted = 1;
    /* 집은 표시 · 놓을 곳 · 뒤집기 단추는 바로 내림(돌고 있는 타일의 들림은 연출이 맡음) */
    const flipEl = (m.k === 'f' || m.k === 'fm') ? EL.get(ev.find(e => e.k === 'flip').id) : null;
    G.sel = null; G.selHand = null;
    if (MODE === 3) for (const e of ev) { if (e.k === 'tin') e.ids.forEach(id => G.handHide.add(id)); if (e.k === 'burst') for (const id of e.ids) G.handPend.push({ id, f: e.f }); }
    drawSel();
    if (flipEl) flipEl.classList.add('sel');
    animate(ev, m, () => {
      if (G.sel == null && keepSel != null && G.s.cols[keepSel].length) { G.sel = keepSel; drawSel(); }
    });
    if (G.tut) tutDid(m);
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
      at(Math.max(0, t0 - 140), () => { for (const id of e.ids) { revealTile(id); if (MODE === 2) checkMemo(id); } SND.play('reveal', 1); });
    }
    /* 닫힘 · 이웃 공개 · 연쇄 */
    const steps = [...new Set(ev.filter(e => e.step > 0).map(e => e.step))].sort((a, b) => a - b);
    let chainN = 0, revealedTotal = 0;
    const flipFirst = !!flipEv;
    const STEP = 560;
    steps.forEach((st, k) => {
      const T = t0 + 10 + k * STEP;
      ev.filter(e => e.step === st && e.k === 'burst').forEach(e => at(T + 60, () => burstFx(e)));
      ev.filter(e => e.step === st && e.k === 'close').forEach(e => { chainN++; const n = chainN; at(T, () => closeFx(e, n, flipFirst && n === 1)); });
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
    G.score += revealedTotal * 5;
    if (closes.some(e => e.hidIds && e.hidIds.length) && FS.won(s)) G.deducedLast = 1;
    const totalCloses = closes.length;
    if (ev.some(e => e.k === 'burst') && !totalCloses && !FS.won(s)) {
      const b = ev.find(e => e.k === 'burst');
      const rem = G.s.rem[b.f], nm = NAME[b.f];
      at(t0 + 10 + (steps.length - 1) * STEP + 180, () => praise('터짐!', rem > 0 ? `손이 비었어요 · ${nm}${josa(nm, '은', '는')} 남은 ${rem}장만 모으면 닫혀요` : `${nm}${josa(nm, '을', '를')} 손에서 다 모았어요`));
    }
    if (totalCloses && !FS.won(s)) {
      at(t0 + 10 + (steps.length - 1) * STEP + 180, () => {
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
    const endT = t0 + (steps.length ? 10 + steps.length * STEP + 200 : 30);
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
  function closeFx(e, n, byFlip) {
    const p = G.L.pos[e.c];
    const ce = colEl(e.c);
    const ring = document.createElement('div'); ring.className = 'closing'; ce.appendChild(ring); setTimeout(() => ring.remove(), 800);
    SND.play('close', n - 1); buzz([10, 40, 22]);
    const mid = toApp(p.x + 27, p.y + G.L.colH / 2);
    const band = document.createElement('div'); band.className = 'band';
    const bw = 66 * Math.max(.85, Math.min(1.2, G.L.s));
    band.style.cssText = `left:${mid.x - bw / 2}px;top:${mid.y - 15}px;width:${bw}px`; band.innerHTML = `${svg('check')}닫힘`;
    $('fx').appendChild(band); setTimeout(() => band.remove(), 950);
    rays(mid.x, mid.y, 14, 44 * G.L.s, 22);
    for (let k = 0; k < 10; k++) {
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
    if (n >= 2) { const app = $('app'); app.classList.remove('shake'); void app.offsetWidth; app.classList.add('shake'); }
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
    d.style.top = (MODE === 3 ? 74 : Math.min(TOOLY - 60, G.L.T + G.L.bh * G.L.s + 14 * G.L.s + 4)) + 'px';
    d.innerHTML = `<div class="big">${big}</div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
    $('fx').appendChild(d); setTimeout(() => d.remove(), 1550);
  }
  function banner(a, b) {
    const d = document.createElement('div'); d.className = 'praise';
    d.style.top = (G.L.T + G.L.bh * G.L.s / 2 - 30) + 'px';
    d.innerHTML = `<div class="big" style="font-size:24px">${a}</div><div class="sub">${b}</div>`;
    d.style.animationDuration = '1.6s';
    $('fx').appendChild(d); setTimeout(() => d.remove(), 1650);
  }
  let toastT = 0;
  function toast(msg, cls, ms) {
    const t = $('toast'); if (!t) return;
    const tt = $('toast'); tt.className = 'on' + (cls ? ' ' + cls : ''); tt.innerHTML = `<span>${msg}</span>`;
    tt.style.top = (SCR === 'game' && G ? (MODE === 3 ? 80 : Math.max(150, G.L.T - 12 * G.L.s - 46)) : 780) + 'px';
    if (SCR !== 'game') { /* 게임 밖: 앱 위에 */ $('app').appendChild(tt); } else if (tt.parentNode !== $('game')) $('game').appendChild(tt);
    clearTimeout(toastT); toastT = setTimeout(() => { tt.className = ''; }, ms || 1900);
  }

  /* ---------- 되돌리기 · 힌트 · 막힘 ---------- */
  function doUndo(free) {
    cancelDrag();
    if (G.busy) return;
    if (!G.hist.length) { toast('처음 상태예요'); SND.play('no'); return; }
    if (!free && G.undo <= 0) { if (toolsOffer()) return; toast('되돌리기를 다 썼어요 · 다시 시작은 언제나 무료예요'); SND.play('no'); return; }
    if (!free) G.undo--;
    const h = G.hist.pop();
    const before = new Map(); for (const [id, el] of EL) before.set(id, tilePos(el._c, el._i));
    G.s = h.s; G.score = h.score; G.flipCloses = h.flipCloses; G.sel = null;
    /* '한 칸 더'로 늘린 손은 되돌려도 그대로(산 것은 이 판 끝까지) */
    if (MODE === 3 && G.extra) { G.s.tsize = (G.lv.tray || 3) + G.extra; handGeo(); }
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
      let sol = (MODE === 2 && FS.solve(G.s, 70, 240, { safe: true })) || FS.solve(G.s, 70, 240) || FS.solve(G.s, 260, 240);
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
          if (MODE === 3 && !G.tut) { G.stuckSeen = 1; G.softK = k; G.progMax = Math.max(G.progMax || 0, FS.progress(G.s)); if (contEligible()) { G.undo = Math.max(G.undo, k); drawHud(); contSheet(); return; } }
          $('b-undo').classList.add('glow');
          toast(`${k}수 되돌리면 풀리는 길이 있어요`, 'warm', 3000);
          G.undo = Math.max(G.undo, k); drawHud(); /* 막힌 길에서 나올 만큼은 되돌리기를 채워 줌 */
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
    const why = MODE === 1 ? '놓을 곳이 없고, 뒤집어도 이어지지 않아요.' : MODE === 3 ? '놓을 곳도, 손에 맡길 칸도 없어요.' : '더 놓을 곳이 없어요.';
    modal(`<h2>길이 막혔어요</h2><p>${why}<br>이번 되돌리기는 횟수를 쓰지 않아요.</p>
      <div class="btns"><div class="bm" data-a="freeundo">한 수 되돌리기 (무료)</div><div class="bs" data-a="restart">처음부터 다시</div></div>`, 250);
  }
  /* ---------- BM: '한 칸 더'(이어하기) · 도구 채우기 · 응원 선물 (bm_plan 3 · 4 · 5장) ---------- */
  const O = () => window.OADBM;
  function contEligible() {
    const o = O(), L = G.lv; if (!o || !o.ok) return false;
    const k = L.daily ? 0 : (L.n - 1) % 10 + 1;
    if (!L.daily && (L.n <= 3 || k === 1 || k === 5)) return false;      /* 첫 3판 · 장 1판(소개) · 쉬어 가는 판 */
    if (G.contNo || G.contUsed >= 2) return false;                         /* 거절한 판은 다시 묻지 않음 · 판당 2번 */
    if (!o.price(G.contUsed ? 'continue2' : 'continue')) return false;
    if (FS.progress(G.s) < (isBoss(L) ? 0.4 : 0.6)) return false;          /* 진행 60%(보스 40%) 이상 */
    const r = FS.solvableWithExtra(G.s, 50);                               /* 해결기가 '한 칸이면 풀림'을 50ms 안에 확인한 때만 */
    G.contMs = r.ms;
    return r.ok;
  }
  function contSheet() {
    const o = O(), first = !G.contUsed, price = o.price(first ? 'continue' : 'continue2');
    const ad = first && o.adReady();
    const closedN = G.s.faces.filter(f => !G.s.rem[f]).length;
    track('cont_offer', { lv: G.lv.daily ? 'daily' : G.lv.n, n: G.contUsed + 1, ms: G.contMs });
    modal(`<h2>길이 막혔어요</h2><p class="praiseline">여기까지 ${closedN}가지 그림을 끝냈어요</p><p>한 칸만 있으면 이어져요 · 손 ${G.s.tsize} → ${G.s.tsize + 1}칸</p>
      <div class="btns"><div class="bmrow">${ad ? `<div class="bmb" data-a="contad">광고 보고 한 칸 더<small>남은 ${o.adLeft()}번</small></div>` : ''}<div class="bmb gold" data-a="contgold">골드 ${price} · 한 칸 더<small>이 판 끝까지</small></div></div>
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
    g.contUsed++; g.extra++; g.s.tsize++; if (ad) g.sawAd = 1;
    handGeo(); drawHand();
    track(ad ? 'cont_ad' : 'cont_gold', { lv: g.lv.daily ? 'daily' : g.lv.n, n: g.contUsed });
    SND.play('close', 1); buzz([10, 30, 20]);
    praise('한 칸 더!', `손이 ${g.s.tsize}칸이 됐어요 · 이 판 끝까지`, true);
  }
  /* 도구 채우기: 판 무료 되돌리기나 힌트를 다 쓴 뒤 그 단추를 누를 때만(먼저 띄우지 않음) · 판당 1번 */
  function toolsOffer() {
    const o = O(); if (MODE !== 3 || !o || !o.ok || G.toolsUsed || !o.price('tools')) return false;
    const T = PW().toolsAd || {}, adOk = o.adReady() && !(T.day === dayKey() && T.n >= 2);
    track('tools_offer', { lv: G.lv.daily ? 'daily' : G.lv.n });
    modal(`<h2>도구 채우기</h2><p>이번 판 되돌리기 +5 · 힌트 +3<br>다시 시작은 언제나 무료예요</p>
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
    g.toolsUsed = 1; g.undo += 5; g.hint += 3; if (ad) { g.sawAd = 1; const T = PW().toolsAd && PW().toolsAd.day === dayKey() ? PW().toolsAd : { day: dayKey(), n: 0 }; T.n++; PW().toolsAd = T; save(); }
    drawHud(); track(ad ? 'tools_ad' : 'tools_gold', { lv: g.lv.daily ? 'daily' : g.lv.n });
    toast('되돌리기 +5 · 힌트 +3', 'warm');
  }
  /* 응원 선물: 같은 판에서 30% 넘게 간 뒤 막혀 '처음부터' · '나가기'를 고르면 실패 1 → 3번째 · 6번째 시작 때 한 번 */
  function failMark() {
    if (!G || MODE !== 3 || G.tut || G.lv.daily || !G.stuckSeen || (G.progMax || 0) < 0.3) return;
    const n = G.lv.n; PW().fails[n] = (PW().fails[n] || 0) + 1; G.stuckSeen = 0; save();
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
      modal(`<h2>응원 선물</h2><p class="praiseline">여기까지 온 것도 대단해요</p><p>이번 판에 힌트 +${big ? 3 : 2} · 되돌리기 +${big ? 5 : 3}을 챙겨 드릴게요</p>
        <div class="btns"><div class="bm" data-a="helptake">받기</div><div class="bs" data-a="helpno">혼자 해 볼게요</div></div>`, 240);
      G.helpBig = big;
    }, 900 * SPD);
  }
  function helpTake() {
    closeModal(); const big = G.helpBig;
    G.hint += big ? 3 : 2; G.undo += big ? 5 : 3; G.helped = 1; PW().help.n++; save(); drawHud();
    track('help_take', { lv: G.lv.n });
    toast(`힌트 +${big ? 3 : 2} · 되돌리기 +${big ? 5 : 3}`, 'warm');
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
    modal(`<h2>STAGE ${G.lv.n}</h2><p>${G.lv.name} · 지금 ${G.s.moves}수 · 별 3개 ${G.lv.par}수</p>
      <div class="btns"><div class="bm" data-a="resume">계속하기</div><div class="two"><div class="bs" data-a="restart">다시 시작</div><div class="bs" data-a="select">${MODE === 3 ? '해도' : '판 고르기'}</div></div><div class="two"><div class="bs" data-a="rules">규칙 · 장치</div><div class="bs" data-a="title">세계 지도</div></div></div>`, 200);
  }

  /* ---------- 판 클리어 ---------- */
  function clearLevel() {
    const L = G.lv, mv = G.s.moves;
    if (!G.ended && G.t0 !== undefined) { G.ended = 1; SET.cur = null; stat('clear', MODE, L.n, (G.ms || 0) + (G.t0 ? Date.now() - G.t0 : 0), mv); }
    const wasModeOpen = modeOpen(1);
    G.stuckSeen = 0;
    /* '한 칸 더'를 쓴 판은 별 최대 2(3칸 그대로 깨면 하나 더 — 보너스 말투) */
    let stars = mv <= L.par ? 3 : mv <= Math.ceil(L.par * 1.5) ? 2 : 1;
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
      if (MODE === 3) { logMsg = stampLog(); delete PW().fails[L.n]; track('stage_clear', { lv: L.n, mv, stars, ms: (G.ms || 0) + (G.t0 ? Date.now() - G.t0 : 0), cont: G.contUsed, hints: G.hintsUsed }); }
      save();
    }
    /* 전면 광고 자리: 판을 깼을 때만 · 첫 3판 · 장 1판 · 장 끝(장면 앞) · 오늘의 물빛 · 보상형을 본 판 · 응원 선물 판은 빼고 */
    if (MODE === 3 && O() && !L.daily && L.n > 3 && L.n % 10 !== 1 && L.n % 10 !== 0 && !G.sawAd && !G.helped) O().roundOver();
    SND.play('clear'); buzz([20, 60, 30, 60, 50]);
    /* 금빛 파도 */
    for (let c = 0; c < G.L.n; c++) { const e = colEl(c); e.animate([{ boxShadow: '0 0 0 0 rgba(255,214,130,0)' }, { boxShadow: '0 0 0 2px #ffe2a0, 0 0 26px 6px rgba(255,214,130,.55)' }, { boxShadow: '0 0 0 0 rgba(255,214,130,0)' }], { duration: 700 * SPD + 1, delay: c * 60 * SPD }); }
    const title = stars === 3 ? '완벽해요!' : stars === 2 ? '멋져요!' : '완성!';
    const lines = [];
    if (mv < L.par) lines.push('기준보다 적은 수로 풀었어요');
    else if (stars === 3) lines.push('가장 짧은 길을 찾았어요');
    if (!G.hintsUsed) lines.push('힌트 없이 혼자 힘으로');
    if (MODE === 1 && G.flipCloses >= 2) lines.push(`뒤집기로 닫은 줄 ${G.flipCloses}개 · 뒤집기 장인`);
    if (MODE === 2 && G.deduced) lines.push(`? 섞인 줄을 읽은 대로 ${G.deduced}번 닫았어요`);
    if (MODE === 3 && G.bursts) lines.push(`손에서 ${G.bursts}번 터뜨렸어요`);
    if (stars < 3) lines.push(`${L.par}수 안에 풀면 별 3개`);
    if (MODE === 3 && !wasModeOpen && modeOpen(1)) lines.push('<b style="color:#ffe2a0">연습장(뒤집기 · 추리)이 열렸어요 · 세계 지도 아래</b>');
    if (MODE === 3 && G.contUsed) lines.push('3칸 그대로 깨면 등불 하나 더 · 언제든 다시 도전');
    if (MODE === 3 && firstClear) lines.push(`켜진 불 ${litCount()} · 등불(별) ${starCount()}`);
    if (MODE === 3 && firstClear && L.n === 30) lines.push('<b style="color:#ffe2a0">배 일지가 열렸어요 · 날마다 첫 판에 도장</b>');
    if (L.daily) lines.push('오늘의 물빛 보상 · 보관 힌트 +' + (stars === 3 ? 2 : 1));
    if (logMsg) lines.push(`<b style="color:#9ff0de">${logMsg}</b>`);
    const newBest = prevBest && mv < prevBest;
    setTimeout(() => {
      modal(`<div style="font:800 12px/1 P;letter-spacing:.2em;color:#9fb0bd">${L.daily ? '오늘의 물빛' : MODE === 3 ? `${L.ch}장 · 판 ${L.n}` : 'STAGE ' + L.n} 완성</div><h2 class="goldtxt" style="margin-top:8px;font-size:32px">${title}</h2>
        <div class="stars">${[0, 1, 2].map(i => svg('star', '', 'animation-delay:' + (0.15 + i * 0.22) + 's')).join('')}</div>
        <p>${lines.join('<br>')}</p>
        <div class="stat"><div><b>${mv}</b>내 수${newBest ? ' · 최고!' : ''}</div><div><b>${L.par}</b>별 3개 기준</div><div><b>${G.score}</b>점수</div></div>
        <div class="btns">${MODE === 3 ? `<div class="bm" data-a="next">${L.daily ? '세계 지도로' : L.n % 10 === 0 ? `${L.ch}장 마무리 · 항해 일지` : '다음 판'}</div>` : L.n < LV.length ? '<div class="bm" data-a="next">다음 판</div>' : '<div class="bm" data-a="select">모든 판 완성! 판 고르기</div>'}<div class="two"><div class="bs" data-a="restart">다시 하기</div><div class="bs" data-a="${L.daily ? 'world' : 'select'}">${MODE === 3 ? (L.daily ? '세계 지도' : '해도') : '판 고르기'}</div></div></div>`, 150);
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
      if (MODE === 1 && G.idle % 3 === 0) document.querySelectorAll('#g-pairs .mini').forEach((m, i) => setTimeout(() => { m.classList.remove('spin'); void m.offsetWidth; m.classList.add('spin'); }, i * 250));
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
        if (SET.tapMove && MODE === 1 && m.k === 'f') { if (G.sel == null) A = tileApp(m.c); else { const ch = $('chip'); A = { x: ch.offsetLeft + 40, y: ch.offsetTop + 22 }; } }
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
    bar.style.top = (MODE === 3 ? 74 : Math.max(150, G.L.T - 12 * G.L.s - 46)) + 'px';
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
    get G() { return G; }, get FS() { return FS; }, get LV() { return LV; }, get SAVE() { return PROG; }, SET, get mode() { return MODE; }, setMode, startLevel, show, tapCol, act, doUndo, doHint, colEl, toApp, tilePos,
    get scr() { return SCR; }, get busy() { return G ? G.busy : 0; }, get sel() { return G ? G.sel : null; },
    get drag() { return D ? { x0: D.x0, y0: D.y0, x: D.x, y: D.y, tf: D.ids && EL.get(D.ids[0]) ? EL.get(D.ids[0]).style.transform : '', kind: D.kind, c: D.c, started: !!D.started, hover: D.hover ? D.hover.c : null, ok: D.hover ? D.hover.ok : false, ids: D.ids } : null; }, DRAG, HAND,
    flickPick: () => (D ? flickTarget() : null),
    get PW() { return PROGS[3].w; }, contSheetTest: () => contSheet(), PROGS, startDaily, dailyLevel, showIntro, showScene, drawRegion, contEligible, handGeo, get HANDGEO() { return Object.assign({}, HAND); }, failMark, nextAfterClear, stampLog,
    tutStep: () => tutStep(),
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
  if (qlv && LV[qlv - 1]) { if (!isOpen(qlv)) PROG.open = Math.max(PROG.open, qlv); startLevel(qlv); }
  else if (Q.get('intro') === '1') showIntro(+Q.get('cut') || 0);
  else if (Q.get('daily') === '1') startDaily();
  else if (Q.get('scene')) showScene(+Q.get('scene'), () => show('region'));
  else if (Q.get('region') === '1') { if (Q.get('ch')) REG_SEL = +Q.get('ch'); show('region'); }
  else if (Q.get('tut') === '1') startTutorial(Q.get('mode') && +Q.get('mode') !== 3 ? +Q.get('mode') : 3);
  else if (!NOSAVE && !PW().intro) showIntro(0); /* 처음 실행 → 프롤로그 3컷 → 30초 튜토리얼 → 1장 판 1 */
  else if (!NOSAVE && !SET.tut3) startTutorial(3);
  else show('title');
})();
