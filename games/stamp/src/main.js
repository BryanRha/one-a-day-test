/* 결재 쾅 — 화면 · 입력 · 연출 · 저장 · 원어데이 연결
   · 판 규칙은 rules.js(Run) · 그림은 art.js · 소리는 audio.js · BM 은 bmflow.js(oad_bm.js 공통 파일)
   · 논리 좌표: 가로 390 고정 · 세로 H = 화면 비율대로(최소 700) → 폰 390×844 는 1:1 · PC 는 가운데 판
   · 조작: 화면 아래(HUD 밑) 왼쪽 절반 = 승인 · 오른쪽 절반 = 반려 · PC ← → (A · D 도)
   · 저장 키 stamp.v1 (최고 기록 · 최고 직급 · 근속 실적 · 본 규칙 · 소리 · 응원 선물 · 수집 구조) */
import { Run, RANKS, ZONES, RULE_TEXT, floorAt, rankAt, GAUGE, COFFEE, GUIDE_N, stageAt } from './rules.js?v=7af2cd650c';
import * as A from './art.js?v=7af2cd650c';
import { sfx, unlock, setSfx, setBgm, pause as apause, startBgm, setTempo, isMuted, musicOn } from './audio.js?v=7af2cd650c';
import { OADBM } from './bmflow.js?v=7af2cd650c';

const VERSION = '0.1.1';
const KEY = 'stamp.v1';
const Q = new URLSearchParams(location.search);
const W = 390;

/* ── 저장 ── */
/* guide = 멈추고 크게 보여 준 규정 변경 수(GUIDE_N 까지) · intro = 시작 전 규정 안내 창을 봤는지 */
const DEF = () => ({ v: 1, best: { n: 0, score: 0, floor: 1, combo: 0 }, topRank: 0, career: 0, plays: 0, seen: {}, sfx: 1, bgm: 1, short: 0, help: { day: '', n: 0 }, guide: 0, intro: 0,
  col: { stamps: ['basic'], themes: ['morning'], stamp: 'basic', theme: 'morning' }, last: 0 });
let SV = load();
function load() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.v === 1) { const d = DEF(); return Object.assign(d, o, { best: Object.assign(d.best, o.best || {}), help: Object.assign(d.help, o.help || {}), col: Object.assign(d.col, o.col || {}) }); } } catch { /* */ } return DEF(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch { /* */ } }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
setSfx(SV.sfx !== 0); setBgm(SV.bgm !== 0);

/* ── 캔버스 · 판 크기 ── */
const cv = document.getElementById('cv'), c = cv.getContext('2d');
const ui = document.getElementById('ui');
let DPR = 1, CW = 0, CH = 0, K = 1, H = 844, X0 = 0, L = {};
let bgCache = null, bgZone = 0, bgPrev = 0, bgFade = 1;
/* 크기 0(숨긴 iframe · 백그라운드 탭에서 로드) 이면 배치를 미루고 그리지 않음 → 크기가 생기면 다시(resize · ResizeObserver · 매 프레임 크기 확인)
   (2026-12-07 총괄 제보: K = 0 → H = Infinity → 버튼 좌표 NaN → createLinearGradient 오류) */
let ready = false;
const finiteL = () => ready && [K, H, X0, L.btnY, L.btnH, L.pcy, L.ph, L.tbase].every(Number.isFinite) && K > 0;
function layout() {
  const w = innerWidth, h = innerHeight;
  if (!(w > 0 && h > 0)) { ready = false; return; }
  DPR = Math.min(3, window.devicePixelRatio || 1); CW = w; CH = h;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR); cv.style.width = CW + 'px'; cv.style.height = CH + 'px';
  K = Math.min(CW / W, CH / 700); H = CH / K; X0 = (CW - W * K) / 2;
  ui.style.width = W + 'px'; ui.style.height = H + 'px'; ui.style.transform = `translate(${X0}px,0) scale(${K})`;
  const btnH = Math.max(104, Math.min(140, H * 0.16));
  L = { hud: 112, btnH, btnY: H - btnH - Math.max(18, Math.min(40, H * 0.035)), btnW: 172 };
  L.btnAx = 15; L.btnRx = W - 15 - L.btnW;
  L.areaTop = 126; L.areaBot = L.btnY - 14;
  let pw = 276, ph = pw * 1.3;
  const room = L.areaBot - L.areaTop - 8;
  if (ph > room) { ph = room; pw = ph / 1.3; }
  L.pw = pw; L.ph = ph; L.pcx = 168; L.pcy = (L.areaTop + L.areaBot) / 2 + 4;
  L.ptop = L.pcy - ph / 2; L.pbot = L.pcy + ph / 2;
  L.tx = 349; L.tbase = L.btnY - 8; L.tmax = Math.max(20, Math.floor((L.tbase - 165) / 6));
  bgCache = null;
  document.documentElement.style.setProperty('--ptop', L.ptop + 'px');
  document.documentElement.style.setProperty('--pbot', L.pbot + 'px');
  document.documentElement.style.setProperty('--btny', L.btnY + 'px');
  ready = true;
}
addEventListener('resize', layout); layout();
try { new ResizeObserver(() => layout()).observe(document.documentElement); } catch { /* 옛 브라우저: resize · 매 프레임 확인으로 */ }

/* ── 배경 원화 (층 구역마다) ── */
const BG = ZONES.map((z, i) => { const im = new Image(); im.src = `img/bg${i + 1}_${['lobby', 'office', 'exec', 'ceo', 'sky'][i]}.webp`; im.onload = () => { bgCache = null; }; return im; });
function coverDraw(ctx, im, x, y, w, h) {
  if (!im.complete || !im.naturalWidth) { ctx.fillStyle = '#efe6d6'; ctx.fillRect(x, y, w, h); return; }
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s;
  ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) * 0.35, iw, ih);
}
function outerBg() {
  /* PC 가장자리: 같은 원화를 흐리게 · 어둡게 */
  if (bgCache && bgCache.z === bgZone && bgCache.w === cv.width) return bgCache.cv;
  const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(cv.width / 4)); o.height = Math.max(1, Math.round(cv.height / 4));
  const x = o.getContext('2d'); x.filter = 'blur(6px) brightness(0.55) saturate(0.9)'; coverDraw(x, BG[bgZone], -10, -10, o.width + 20, o.height + 20);
  bgCache = { z: bgZone, w: cv.width, cv: o }; return o;
}

/* ── 상태 ── */
const G = {
  scr: 'title', run: null, t: 0, paused: false, modal: null,
  flying: [], parts: [], floats: [], shake: 0, press: { A: 0, R: 0 }, stamp: null,
  enter: 1, shownDoc: null, hist: [], sway: 0, swayV: 0, plateBump: 0, memoFlash: 0,
  ending: 0, revVia: [], doubled: false, coffee: 0, flipT: 0, bestGlow: 0, lastAns: 0,
  ann: null, fly: null, blink: 0, memoHi: null,
};
window.__stamp = { G, ok: () => finiteL(), get SV() { return SV; }, L: () => L, view, act, start: () => startRun(), back: () => back(), version: VERSION, zone: i => { bgZone = i; bgPrev = i; bgFade = 1; bgCache = null; }, setSave: o => { SV = Object.assign(DEF(), o); save(); } };

/* ── 화면에 보이는 판정 정보 (봇 · 시험용: 그려진 서류와 메모 그대로) ── */
function view() {
  const r = G.run; if (!r || G.scr !== 'play') return { scr: G.scr, modal: G.modal ? G.modal.kind : null };
  const v = r.view(); v.scr = G.scr; v.modal = G.modal ? G.modal.kind : null; v.paused = G.paused; v.ending = G.ending > 0;
  v.practice = r.mode === 'practice' ? r.practice.rule : null; v.score = r.score; v.combo = r.combo;
  return v;
}

/* ── DOM 창 ── */
function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
function closeSheets(kind) { for (const s of ui.querySelectorAll('.sheet')) if (!kind || s.dataset.kind === kind) s.remove(); if (!kind || (G.modal && G.modal.kind === kind)) G.modal = null; }
function sheet(kind, html, cls = '') {
  closeSheets(kind);
  const s = el(`<div class="sheet ${cls}" data-kind="${kind}"><div class="box">${html}</div></div>`);
  ui.appendChild(s); requestAnimationFrame(() => s.classList.add('in'));
  G.modal = { kind, el: s }; return s;
}
let toastT = 0;
function toast(msg, kind = '') {
  const t = document.getElementById('toast'); t.textContent = msg; t.className = 'toast on ' + kind; clearTimeout(toastT); toastT = setTimeout(() => { t.className = 'toast'; }, 1500);
}
let bannerT = 0;
function banner(title, sub = '', kind = '') {
  const b = document.getElementById('banner');
  b.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`; b.className = 'banner ' + kind; void b.offsetWidth; b.className = 'banner on ' + kind;
  clearTimeout(bannerT); bannerT = setTimeout(() => { b.className = 'banner ' + kind; }, 1400);
}
const fmt = n => Math.round(n).toLocaleString('ko-KR');

/* ── 첫 화면 ── */
function showTitle() {
  G.scr = 'title'; G.run = null; G.paused = false; closeSheets(); setTempo(92);
  document.getElementById('practice').className = 'practice';
  const rk = RANKS[SV.topRank].name;
  const tl = document.getElementById('title');
  tl.innerHTML = `
    <div class="logo"><span class="l1">결재</span><span class="l2">쾅</span><i class="seal">승인</i></div>
    <p class="tag">서류를 읽고, 쾅. 찍은 서류로 탑을 쌓아 사장실까지</p>
    <div class="rec">${SV.plays ? `<div><small>최고 결재</small><b>${fmt(SV.best.n)}<em>장</em></b></div><div><small>최고 층</small><b>${SV.best.floor}<em>F</em></b></div><div><small>최고 직급</small><b>${rk}</b></div>` : `<div class="first">왼쪽은 <b class="g">승인</b>, 오른쪽은 <b class="r">반려</b><br>규정 메모만 보면 누구나 할 수 있어요</div>`}</div>
    <button class="go" id="goBtn">출근하기</button>
    <div class="row"><span><button class="ghost" id="setBtn">소리 설정</button> <button class="ghost" id="ruleBtn">규정 안내</button></span>${SV.career ? `<span class="careerT">근속 실적 ${fmt(SV.career)}</span>` : ''}</div>
    <p class="keys">PC: ← 승인 · → 반려</p>`;
  tl.className = 'title on';
  tl.querySelector('#goBtn').onclick = () => { unlock(); startBgm(); sfx.tap(); tl.className = 'title'; startRun(); };
  tl.querySelector('#setBtn').onclick = () => { unlock(); sfx.tap(); openSettings(); };
  tl.querySelector('#ruleBtn').onclick = () => { unlock(); sfx.tap(); openGuide(); };
}

/* ── 규정 안내 창 (테스터 의견 261209 · 첫 판 시작 전 1번 + 첫 화면 · 멈춤 창에서 다시 보기)
   '결재 몇 장째에 어떤 규정이 붙는지'를 그림 줄로 · 그림은 메모 · 서류와 같은 기호(art.js) ── */
const GUIDE_ROWS = [
  { k: 'color', txt: '<b class="b">파란 띠</b> 승인 · <b class="r">빨간 띠</b> 반려' },
  { k: 'sign', txt: '서명 칸이 비면 반려' },
  { k: 'dup', txt: '이미 도장 찍힌 서류는 반려' },
  { k: 'flip', txt: '15~25장마다 <b>승인 색이 뒤바뀜</b>' },
  { k: 'late', txt: '빨간 모래시계(기한 지남)는 반려' },
  { k: 'urgent', txt: '금색 클립 긴급은 <b>무조건 승인</b>' },
];
function ruleIcon(c, k, x, y, s, approve = 'blue') {
  /* 규칙 하나를 메모 줄과 같은 그림으로: 표시 + 승인/반려 동그라미 */
  const other = approve === 'blue' ? 'red' : 'blue';
  if (k === 'color') { A.bandChip(c, approve, x - s * 2.3, y, s * 1.9, s * 1.3); A.mark(c, true, x - s * 0.7, y, s * 0.55); A.bandChip(c, other, x + s * 1.05, y, s * 1.9, s * 1.3); A.mark(c, false, x + s * 2.65, y, s * 0.55); }
  else if (k === 'flip') { A.bandChip(c, approve, x - s * 1.7, y, s * 1.9, s * 1.3); c.save(); c.fillStyle = A.INK; c.font = `800 ${Math.round(s * 1.3)}px P, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⇄', x, y); c.restore(); A.bandChip(c, other, x + s * 1.7, y, s * 1.9, s * 1.3); }
  else if (k === 'sign') { A.miniSign(c, x - s * 0.9, y, s * 0.75); A.mark(c, false, x + s * 1.3, y, s * 0.55); }
  else if (k === 'dup') { A.oldStamp(c, x - s * 0.9, y, s * 0.85, -0.3); A.mark(c, false, x + s * 1.3, y, s * 0.55); }
  else if (k === 'late') { A.hourglass(c, x - s * 0.9, y, s * 0.75, true); A.mark(c, false, x + s * 1.3, y, s * 0.55); }
  else if (k === 'urgent') { A.clip(c, x - s * 0.9, y, s * 1.5, 0.2); A.mark(c, true, x + s * 1.3, y, s * 0.55); }
}
function openGuide(onGo) {
  const at = stageAt(SV.plays >= 1);   /* 판과 같은 조건(short = plays ≥ 1) · 같은 함수 */
  const rows = GUIDE_ROWS.map((g, i) => `<li><span class="at">${at[i] ? `<b>${at[i]}</b>장` : '<b>처음</b>'}</span><canvas data-k="${g.k}" width="152" height="56"></canvas><span class="tx">${g.txt}</span></li>`).join('');
  const s = sheet('guide', `<h3>규정은 결재할수록 늘어나요</h3>
    <p class="small">처리한 장수에 따라 규정이 하나씩 붙어요</p>
    <ol class="guide">${rows}</ol>
    <p class="gnote">규정이 바뀌면 <b>화면 가운데</b>에 크게 알려 드려요. 처음 몇 번은 판도 잠깐 멈춰요.<br>그 뒤엔 왼쪽 위 <b>규정 메모</b>에 붙어 있어요</p>
    <button class="btn pri" id="gGo">${onGo ? '알겠어요, 출근!' : '닫기'}</button>`, 'guidebox');
  for (const cv2 of s.querySelectorAll('canvas[data-k]')) { const x = cv2.getContext('2d'); x.scale(2, 2); ruleIcon(x, cv2.dataset.k, 38, 14, 9); }
  s.querySelector('#gGo').onclick = () => { sfx.tap(); SV.intro = 1; save(); closeSheets('guide'); if (onGo) onGo(); else if (G.scr === 'play' && G.paused) openPause(); };
  OADBM.track('rule_guide', { first: onGo ? 1 : 0 });
}

/* ── 소리 설정 (원어데이 사운드 점검: window.__settings · data-a sfx/bgm/close) ── */
function openSettings() {
  const s = sheet('settings', `<h3>소리 설정</h3>
    <button class="tg" data-a="sfx">효과음 <b>${isMuted() ? '꺼짐' : '켜짐'}</b></button>
    <button class="tg" data-a="bgm">배경음 <b>${musicOn() ? '켜짐' : '꺼짐'}</b></button>
    <button class="btn" data-a="close">닫기</button>`);
  s.querySelector('[data-a="sfx"]').onclick = e => { unlock(); setSfx(isMuted()); SV.sfx = isMuted() ? 0 : 1; save(); e.currentTarget.querySelector('b').textContent = isMuted() ? '꺼짐' : '켜짐'; sfx.tap(); };
  s.querySelector('[data-a="bgm"]').onclick = e => { unlock(); setBgm(!musicOn()); SV.bgm = musicOn() ? 1 : 0; save(); e.currentTarget.querySelector('b').textContent = musicOn() ? '켜짐' : '꺼짐'; sfx.tap(); };
  s.querySelector('[data-a="close"]').onclick = () => { sfx.tap(); closeSheets('settings'); if (G.scr === 'play' && G.paused) openPause(); };
}
window.__settings = openSettings;

/* ── 판 시작 ── */
async function startRun(opt = {}) {
  closeSheets(); document.getElementById('title').className = 'title';
  G.scr = 'play'; G.paused = false; G.flying = []; G.parts = []; G.floats = []; G.hist = []; G.stamp = null; G.ending = 0; G.revVia = []; G.doubled = false;
  G.sway = 0; G.swayV = 0; G.enter = 1; G.shownDoc = null; G.memoFlash = 0; G.bestGlow = 0; G.flipT = 0;
  G.ann = null; G.fly = null; G.blink = 0; G.memoHi = null;
  bgZone = 0; bgPrev = 0; bgFade = 1; bgCache = null; setTempo(100);
  /* 응원 선물(아케이드 점수형: 짧은 판 3판 연속 · 하루 2회) */
  let coffee = 0;
  if (SV.help.day !== today()) SV.help = { day: today(), n: 0 };
  if (!opt.skipHelp && SV.short >= 3 && SV.help.n < 2) {
    await OADBM.helloOnce().catch(() => {});
    const on = OADBM.helpOn();
    OADBM.track('help_eligible', { short: SV.short, on: on ? 1 : 0 });
    if (on) { coffee = await offerHelp(); if (G.scr !== 'play') return; }
  }
  /* 첫 판 시작 전: 규정이 몇 장마다 바뀌는지 그림 안내(한 번) */
  if (!SV.intro && !SV.plays) { await new Promise(res => openGuide(res)); if (G.scr !== 'play') return; }
  const seed = Number(Q.get('seed')) || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  G.run = new Run({ seed, short: SV.plays >= 1, seen: SV.seen, coffee, best: SV.best.n, guide: Math.max(0, GUIDE_N - (SV.guide || 0)) });
  G.coffee = coffee;
  G.run.takeEvents().forEach(onEvent);
  OADBM.track('run_start', { plays: SV.plays, short: SV.plays >= 1 ? 1 : 0, coffee });
}
function offerHelp() {
  return new Promise(res => {
    OADBM.track('help_offer', { short: SV.short });
    const s = sheet('help', `<div class="gift">☕</div><h3>손이 풀리는 중이에요</h3><p>세 판 연속 열심히 하셨네요. 응원 선물 챙겨 드릴게요.<br><b>출근 커피</b> · 처음 ${COFFEE}장 동안 게이지가 줄지 않아요</p>
      <button class="btn pri" id="hTake">받을게요</button><button class="btn" id="hNo">혼자 해 볼게요</button>`);
    s.querySelector('#hTake').onclick = () => { sfx.good(); SV.help.n++; SV.short = 0; save(); OADBM.track('help_take', {}); closeSheets('help'); res(COFFEE); };
    s.querySelector('#hNo').onclick = () => { sfx.tap(); SV.short = 0; save(); OADBM.track('help_decline', {}); closeSheets('help'); res(0); };
  });
}

/* ── 입력 ── */
function act(side) {
  const r = G.run;
  if (G.scr !== 'play' || !r || G.paused || G.modal || G.ending > 0) return { ignored: true };
  unlock();
  if (r.mode === 'announce') {
    /* 가운데 큰 안내 중: 누르면 계속(잠금 시간 안엔 무시 · 도장 아님) */
    const res = r.answer(side);
    if (res.acked) sfx.tap();
    r.takeEvents().forEach(onEvent);
    return res;
  }
  G.press[side] = 1;
  const doc = r.doc;
  const res = r.answer(side);
  if (res.blocked) { toast(res.blocked === 'flip' ? '규정이 바뀌는 중이에요 · 잠깐만요' : '잠깐만요'); return res; }
  const gold = r.fever > 0 && res.ok;
  G.lastAns = G.t;
  /* 도장 쾅 */
  G.stamp = { kind: side, t: 0, gold };
  const cx = L.pcx, cy = L.pcy;
  const copy = Object.assign({}, doc, { mark: side, markRot: (Math.random() - 0.5) * 0.5, markGold: gold, markT: 0, markX: (Math.random() - 0.5) * L.pw * 0.12, markY: -L.ph * 0.02 + (Math.random() - 0.5) * 12 });
  ink(cx + copy.markX, cy + copy.markY, gold ? '#e2a617' : side === 'A' ? '#1f9a3a' : '#d42b33', gold ? 22 : 14);
  if (res.practice) {
    if (!res.ok) {
      sfx.miss(); G.shake = 6; G.flying.push({ d: Object.assign(copy, { fix: 1 }), x: cx, y: cy, t: 0, dur: 0.5, kind: 'off' });
      toast('다시 한 번 · ' + res.why, 'soft');
      return res;
    }
    sfx.stamp(side, 0); G.shake = 5;
    G.flying.push({ d: copy, x: cx, y: cy, t: 0, dur: 0.42, kind: 'away' });
    if (res.more) toast('좋아요! 하나 더', 'good');
    G.enter = 0;
  } else if (res.ok) {
    sfx.stamp(side, r.combo, gold); G.shake = gold ? 9 : 6;
    if (r.combo % 10 === 0 && r.combo > 0) sfx.combo(r.combo);
    G.hist[r.n - 1] = gold ? 'G' : side;
    G.flying.push({ d: copy, x: cx, y: cy, t: 0, dur: 0.3, kind: 'tower' });
    G.floats.push({ x: L.pcx + L.pw * 0.36, y: L.ptop - 14, t: 0, text: '+' + res.pts, col: gold ? '#ffd23f' : '#fff' });
    G.enter = 0;
  } else {
    sfx.miss(); G.shake = 11; G.swayV += 2.4; G.memoFlash = 1;
    G.flying.push({ d: Object.assign(copy, { fix: 1 }), x: cx, y: cy, t: 0, dur: 0.55, kind: 'off' });
    toast(res.why, 'bad');
    G.floats.push({ x: 300, y: 112, t: 0, text: '−' + Math.round(res.cut) + '%', col: '#ff8a7a' });
    G.enter = 0;
  }
  r.takeEvents().forEach(onEvent);
  return res;
}
function ink(x, y, col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260;
    G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 60, r: 2 + Math.random() * 4.5, t: 0, life: 0.35 + Math.random() * 0.3, col, g: 600 });
  }
}
function confetti(x, y, n, cols) {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 220 + Math.random() * 320;
    G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 4, t: 0, life: 1.1 + Math.random() * 0.6, col: cols[i % cols.length], g: 520, sq: 1, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14 });
  }
}

/* ── 판 사건 ── */
function onEvent(e) {
  const r = G.run;
  switch (e.type) {
    case 'practice': {
      const T = RULE_TEXT[e.rule];
      const p = document.getElementById('practice');
      p.innerHTML = `<small>연습 서류 · 시간이 멈춰 있어요</small><b>${T.title}</b><span>${T.body}</span><em>반짝이는 곳을 보고, 빛나는 버튼을 눌러 보세요</em>`;
      p.className = 'practice on';
      OADBM.track('practice', { rule: e.rule });
      break;
    }
    case 'practice_retry': break;
    case 'practice_done': {
      document.getElementById('practice').className = 'practice';
      sfx.good(); toast(['좋아요, 바로 익히셨네요!', '완벽해요! 감이 좋으시네요', '역시! 금방 익히시네요'][Math.floor(Math.random() * 3)], 'good');
      SV.seen = Object.assign(SV.seen, r.seen); save();
      OADBM.track('practice_done', { rule: e.rule });
      break;
    }
    /* 규정 변경 알림(테스터 의견 261209): 위 띠 대신 화면 가운데 → 끝나면 왼쪽 위 메모로 날아가 붙음 */
    case 'announce': {
      G.ann = { kind: e.practice ? 'new' : 'guided', rule: e.rule, approve: e.approve, at: e.at, t: 0 }; G.blink = 1.6; sfx.bell();
      if (!e.practice) { SV.guide = (SV.guide || 0) + 1; save(); }
      OADBM.track('rule_stop', { rule: e.rule, practice: e.practice ? 1 : 0 });
      break;
    }
    case 'announce_done': { const R = annRect(G.ann); flyToMemo(e.rule, R); G.ann = null; break; }
    case 'notice': G.ann = { kind: 'strip', rule: e.rule, approve: r.approve, t: 0 }; G.blink = 1.0; sfx.bell(); break;
    case 'flipwarn': sfx.bell(); G.memoFlash = 1; G.flipT = GAUGE.flipWarn; G.blink = GAUGE.flipWarn; break;
    case 'flip':
      if (e.practice) { G.memoFlash = 1; break; }
      if (e.guided) { sfx.flip(); break; }   /* 멈춤 안내가 바로 이어서 뜸 */
      sfx.flip(); flyToMemo('flip', flipRect());
      toast(`이제 ${e.approve === 'blue' ? '파란' : '빨간'} 띠 = 승인`, 'soft');
      break;
    case 'fever_on': sfx.fever(); setTempo(128); banner('결재 폭주!', '5초 동안 점수 ×2 · 게이지 멈춤', 'fever'); confetti(L.pcx, L.pcy, 26, ['#ffd23f', '#fff1a8', '#f5a623']); break;
    case 'fever_off': sfx.feverEnd(); setTempo(100 + Math.min(20, r.stage * 3)); break;
    case 'promote': {
      const name = RANKS[e.rank].name, first = e.rank > SV.topRank;
      sfx.promote(); banner(`${name} 승진!`, first ? '첫 승진 축하드려요' : `결재 ${fmt(RANKS[e.rank].n)}장 돌파`, 'promote');
      confetti(W / 2, L.pcy - 40, first ? 60 : 34, ['#3dba4b', '#f5c13b', '#3b7fe6', '#e4484d', '#ffffff']);
      OADBM.track('promote', { rank: e.rank, first: first ? 1 : 0 });
      break;
    }
    case 'zone': { bgPrev = bgZone; bgZone = e.zone; bgFade = 0; bgCache = null; banner(`${ZONES[e.zone].f}F · ${ZONES[e.zone].name}`, '사무실이 한 층 더 높아졌어요', 'zone'); break; }
    case 'floor': sfx.floor(); G.plateBump = 1; break;
    case 'best': G.bestGlow = 1; toast('신기록 갱신 중!', 'good'); sfx.good(); break;
    case 'over': onOver(); break;
    default: break;
  }
}

/* ── 끝 · 이어하기 · 결과 ── */
function onOver() {
  G.ending = 1.0; sfx.scatter(); G.swayV += 4;
  for (let i = 0; i < 18; i++) G.parts.push({ x: L.tx + (Math.random() - 0.5) * 50, y: L.tbase - Math.random() * 200, vx: (Math.random() - 0.7) * 260, vy: -120 - Math.random() * 200, r: 9, t: 0, life: 1.4, col: '#fbfaf6', g: 260, sq: 2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8 });
}
function afterEnding() {
  const r = G.run;
  const k = r.revives;
  const nearBest = SV.best.n > 0 && (r.n >= SV.best.n * 0.7);
  const can = OADBM.ok && k < 2 && SV.plays >= 3 && r.n >= 20 && (nearBest || r.n > SV.best.n);
  if (!can) return showResult();
  const sku = k === 0 ? 'continue' : 'continue2', price = OADBM.price(sku);
  const adOk = OADBM.adReady() && (k === 0 || G.revVia[0] === 'ad');
  if (!price && !adOk) return showResult();
  OADBM.track('cont_offer', { n: r.n, k: k + 1 });
  const gap = SV.best.n - r.n;
  const hope = r.n > SV.best.n ? `신기록 진행 중! 지금 ${fmt(r.n)}장` : `최고 기록까지 ${fmt(gap + 1)}장 남았어요`;
  const s = sheet('cont', `<h3>좋은 흐름이에요!</h3><p class="hope">${hope}</p>
    <div class="ring"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/></svg><b id="cdn">8</b></div>
    <p class="small">서류를 다시 받아요 · 게이지 절반 · 탑은 그대로</p>
    ${adOk ? `<button class="btn pri" id="cAd">${OADBM.owned() ? '소장 혜택으로 이어서' : '광고 보고 이어서'}</button>` : ''}
    ${price ? `<button class="btn ${adOk ? '' : 'pri'}" id="cGold">🪙${price} 이어서</button>` : ''}
    <button class="btn ghost" id="cNo">그만하고 결과 보기</button>
    ${adOk && !OADBM.owned() ? `<p class="small left">오늘 광고 보상 ${OADBM.adLeft()}번 남음</p>` : ''}`, 'cont');
  let left = 8, done = false;
  const tick = setInterval(() => { if (G.modal && G.modal.kind === 'busy') return; left--; const b = s.querySelector('#cdn'); if (b) b.textContent = Math.max(0, left); if (left <= 0) finish(false); }, 1000);
  const finish = ok => { if (done) return; done = true; clearInterval(tick); closeSheets('cont'); if (!ok) { OADBM.track('cont_skip', { n: r.n, k: k + 1 }); showResult(); } };
  const take = async via => {
    if (done) return; sfx.tap(); clearInterval(tick);
    const out = via === 'ad' ? await OADBM.bm.rewardedAd('continue') : await OADBM.bm.spend(sku);
    if (out && out.ok) { done = true; closeSheets('cont'); G.revVia.push(via); OADBM.track('cont_take', { via, k: k + 1, n: r.n }); G.ending = 0; r.revive(); r.takeEvents(); sfx.good(); banner('다시 결재!', '탑은 그대로예요', 'zone'); return; }
    toast(out && out.reason === 'short' ? '골드가 모자라요' : out && out.reason === 'limit' ? '오늘 광고를 다 봤어요' : '이어하기를 못 했어요 · 결과로 갈게요');
    setTimeout(() => finish(false), 900);
  };
  if (adOk) s.querySelector('#cAd').onclick = () => take('ad');
  if (price) s.querySelector('#cGold').onclick = () => take('gold');
  s.querySelector('#cNo').onclick = () => { sfx.tap(); finish(false); };
}
const PRAISE = {
  low: ['첫 출근 치고 손이 빨라요!', '규정을 금방 익히셨네요', '좋은 시작이에요. 다음 판은 더 높이!'],
  mid: ['서류 보는 눈이 확실히 좋아요', '이 속도면 곧 과장이에요', '흔들림 없는 결재였어요'],
  high: ['사무실 전체가 감탄했어요', '결재의 달인이시네요', '이 탑, 회사 전설로 남겠어요'],
  best: ['신기록! 오늘 최고의 결재였어요', '최고 기록 경신! 손이 완전히 풀렸네요'],
};
function showResult() {
  const r = G.run; G.scr = 'result'; G.ending = 0;
  const newBest = r.n > SV.best.n;
  const prevTop = SV.topRank;
  SV.plays++; SV.career += r.n; SV.last = Date.now();
  if (newBest) SV.best.n = r.n;
  SV.best.score = Math.max(SV.best.score, r.score); SV.best.floor = Math.max(SV.best.floor, floorAt(r.n)); SV.best.combo = Math.max(SV.best.combo, r.maxCombo);
  SV.topRank = Math.max(SV.topRank, rankAt(r.n));
  /* 짧은 판 연속(응원 선물): 15~29장 = 셈 · 30장 이상 = 초기화 · 15장 미만 = 일부러 지기로 보고 안 셈 */
  if (r.n >= 30) SV.short = 0; else if (r.n >= 15 && !r.revives) SV.short++;
  SV.seen = Object.assign(SV.seen, r.seen);
  save();
  OADBM.track('run_end', { n: r.n, score: r.score, sec: Math.round(r.t), floor: floorAt(r.n), rank: rankAt(r.n), wrong: r.wrong, cont: r.revives, fevers: r.fevers, flips: r.flips, combo: r.maxCombo, coffee: G.coffee });
  OADBM.roundOver();
  if (OADBM.ok) OADBM.bm.submitScore(r.n, { assisted: r.revives > 0 || G.coffee > 0 }).catch(() => {});
  const tier = newBest ? 'best' : r.n >= 150 ? 'high' : r.n >= 60 ? 'mid' : 'low';
  const praise = PRAISE[tier][Math.floor(Math.random() * PRAISE[tier].length)];
  const rk = rankAt(r.n), nx = RANKS[rk + 1];
  const acc = r.n + r.wrong ? Math.round((r.n / (r.n + r.wrong)) * 100) : 100;
  const canDouble = OADBM.adReady() && r.n > 0;
  const s = sheet('result', `
    ${newBest ? '<div class="ribbon">신기록</div>' : ''}
    <p class="praise">${praise}</p>
    <div class="big"><small>오늘 올린 결재</small><b>${fmt(r.n)}<em>장</em></b></div>
    <div class="chips"><span class="chip f">${floorAt(r.n)}F</span><span class="chip r">${RANKS[rk].name}${rk > prevTop ? ' · 첫 승진' : ''}</span></div>
    ${nx ? `<p class="next">${nx.name}까지 ${fmt(nx.n - r.n)}장</p>` : '<p class="next">최고 직급 달성!</p>'}
    <div class="stats"><div><small>점수</small><b>${fmt(r.score)}</b></div><div><small>최장 연속</small><b>${r.maxCombo}</b></div><div><small>정확도</small><b>${acc}%</b></div></div>
    <div class="career"><span>근속 실적 <b id="cGain">+${fmt(r.n)}</b></span><small>누적 ${fmt(SV.career)} · 직급 트랙에 쌓여요</small>
      ${canDouble ? `<button class="btn mini" id="dbl">${OADBM.owned() ? '소장 혜택 · 실적 2배' : '광고 보고 실적 2배'}</button>` : ''}</div>
    <button class="btn pri" id="again">다시 결재</button>
    <button class="btn ghost" id="home">처음으로</button>`, 'result');
  if (newBest) confetti(W / 2, 140, 50, ['#ffd23f', '#3dba4b', '#3b7fe6', '#fff']);
  if (canDouble) s.querySelector('#dbl').onclick = async e => {
    const b = e.currentTarget; if (G.doubled) return; b.disabled = true; sfx.tap();
    const o = await OADBM.bm.rewardedAd('double');
    if (o && o.ok) { G.doubled = true; SV.career += r.n; save(); s.querySelector('#cGain').textContent = '+' + fmt(r.n * 2); b.textContent = '실적 2배 받았어요'; sfx.good(); OADBM.track('double_take', { n: r.n }); }
    else { b.disabled = false; toast(o && o.reason === 'limit' ? '오늘 광고를 다 봤어요' : '광고를 못 불렀어요'); }
  };
  s.querySelector('#again').onclick = async () => { sfx.tap(); await OADBM.afterRound(); startRun(); };
  s.querySelector('#home').onclick = async () => { sfx.tap(); await OADBM.afterRound(); showTitle(); };
}

/* ── 멈춤 · 뒤로가기 ── */
function openPause() {
  if (G.scr !== 'play') return;
  G.paused = true;
  const s = sheet('pause', `<h3>잠깐 쉬어요</h3><p class="small">게이지도 같이 멈춰 있어요</p>
    <button class="btn pri" id="pGo">계속하기</button><button class="btn" id="pRule">규정 안내</button><button class="btn" id="pSet">소리 설정</button><button class="btn ghost" id="pHome">이 판 그만하기</button>`);
  s.querySelector('#pGo').onclick = () => { sfx.tap(); resume(); };
  s.querySelector('#pSet').onclick = () => { sfx.tap(); openSettings(); };
  s.querySelector('#pRule').onclick = () => { sfx.tap(); openGuide(); };
  s.querySelector('#pHome').onclick = () => { sfx.tap(); closeSheets(); G.paused = false; if (G.run && G.run.n > 0) { G.run.mode = 'over'; showResult(); } else showTitle(); };
}
function resume() { closeSheets(); G.paused = false; }
function back() {
  if (G.modal) {
    const k = G.modal.kind;
    if (k === 'settings') { closeSheets('settings'); if (G.scr === 'play' && G.paused) openPause(); return true; }
    if (k === 'guide') { const b = G.modal.el.querySelector('#gGo'); if (b) b.click(); return true; }
    if (k === 'pause') { resume(); return true; }
    if (k === 'cont') { const b = G.modal.el.querySelector('#cNo'); if (b) b.click(); return true; }
    if (k === 'help') { const b = G.modal.el.querySelector('#hNo'); if (b) b.click(); return true; }
    if (k === 'result') { const b = G.modal.el.querySelector('#home'); if (b) b.click(); return true; }
    closeSheets(); return true;
  }
  if (G.scr === 'play') { if (G.ending > 0) return true; openPause(); return true; }
  if (G.scr === 'result') { showTitle(); return true; }
  return false;
}
if (window.OADBACK) window.OADBACK.installBack(back);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && G.scr === 'play' && !G.paused && !G.modal && G.ending <= 0) openPause(); });
OADBM.setPause(on => { G.bmPause = !!on; apause(on); });

/* 입력 연결 */
function toLogical(e) { return { x: (e.clientX - X0) / K, y: e.clientY / K }; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!finiteL()) return;
  const p = toLogical(e);
  if (G.scr !== 'play') return;
  /* 멈춤 단추(오른쪽 위) */
  if (Math.hypot(p.x - 362, p.y - 34) < 30 && !(G.run && G.run.mode === 'practice')) { unlock(); sfx.tap(); openPause(); return; }
  if (G.run && G.run.mode === 'announce') { act('A'); return; }   /* 가운데 안내: 아무 곳이나 눌러 계속 */
  if (p.y < L.hud || p.x < 0 || p.x > W) return;
  act(p.x < W / 2 ? 'A' : 'R');
}, { passive: false });
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (G.scr === 'play' && !G.modal) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { act('A'); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { act('R'); e.preventDefault(); }
    else if (e.key === 'Escape' || e.key === 'p') openPause();
    else if ((e.key === 'Enter' || e.key === ' ') && G.run && G.run.mode === 'announce') { act('A'); e.preventDefault(); }
  } else if (e.key === 'Escape') back();
  else if ((e.key === 'Enter' || e.key === ' ') && G.scr === 'title' && !G.modal) document.getElementById('goBtn').click();
});
addEventListener('touchmove', e => e.preventDefault(), { passive: false });

/* ── 그리기 ── */
const coarse = matchMedia('(pointer: coarse)').matches;
function frame(dt) {
  G.t += dt;
  const r = G.run;
  /* 판 진행 */
  if (G.scr === 'play' && r && !G.paused && !G.modal && !G.bmPause) {
    if (G.ending > 0) { G.ending -= dt; if (G.ending <= 0) { G.ending = 0; afterEnding(); } }
    else { r.update(dt); r.takeEvents().forEach(onEvent); }
    if (G.flipT > 0) G.flipT -= dt;
    if (G.ann) { G.ann.t += dt; if (G.ann.kind === 'strip' && G.ann.t > STRIP_HOLD) { flyToMemo(G.ann.rule, annRect(G.ann)); G.ann = null; } }
  }
  G.blink = Math.max(0, G.blink - dt);
  if (G.fly) { G.fly.t += dt; if (G.fly.t >= G.fly.dur) { G.memoFlash = 1; G.memoHi = { k: memoKey(G.fly.rule), t: 1.6 }; G.fly = null; } }
  if (G.memoHi) { G.memoHi.t -= dt; if (G.memoHi.t <= 0) G.memoHi = null; }
  /* 연출 값 */
  G.shake = Math.max(0, G.shake - dt * 40);
  G.press.A = Math.max(0, G.press.A - dt * 7); G.press.R = Math.max(0, G.press.R - dt * 7);
  G.enter = Math.min(1, G.enter + dt * 9);
  G.memoFlash = Math.max(0, G.memoFlash - dt * 1.2);
  G.plateBump = Math.max(0, G.plateBump - dt * 3);
  G.bestGlow = Math.max(0, G.bestGlow - dt * 0.3);
  bgFade = Math.min(1, bgFade + dt * 1.2);
  /* 탑 흔들림(용수철) */
  const tall = r ? Math.min(1, Math.min(r.n, L.tmax) / L.tmax) : 0;
  G.swayV += (-G.sway * 30 - G.swayV * 3.2) * dt + Math.sin(G.t * 1.3) * tall * 0.4 * dt;
  G.sway += G.swayV * dt;
  if (G.stamp) { G.stamp.t += dt; if (G.stamp.t > 0.3) G.stamp = null; }
  for (const f of G.flying) { f.t += dt; f.d.markT = Math.min(1, f.t / 0.08); }
  G.flying = G.flying.filter(f => f.t < f.dur + 0.09);
  for (const p of G.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt; }
  G.parts = G.parts.filter(p => p.t < p.life);
  for (const f of G.floats) f.t += dt;
  G.floats = G.floats.filter(f => f.t < 0.9);
  draw();
}

function draw() {
  if (!finiteL()) return;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  /* 바깥(PC 가장자리) */
  if (X0 > 1) { c.drawImage(outerBg(), 0, 0, CW, CH); }
  c.setTransform(DPR * K, 0, 0, DPR * K, DPR * X0, 0);
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
  const sh = G.shake, sx = sh ? (Math.random() - 0.5) * sh : 0, sy = sh ? (Math.random() - 0.5) * sh : 0;
  c.translate(sx, sy);
  /* 배경(층 구역 교차) */
  if (bgFade < 1) coverDraw(c, BG[bgPrev], -8, -8, W + 16, H + 16);
  c.globalAlpha = bgFade; coverDraw(c, BG[bgZone], -8, -8, W + 16, H + 16); c.globalAlpha = 1;
  const r = G.run;
  if (G.scr === 'title' || !r) { drawTitleScene(); c.restore(); return; }
  const fever = r.fever > 0;
  if (fever) { const g = c.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.75); g.addColorStop(0, 'rgba(255,214,90,0)'); g.addColorStop(1, `rgba(255,190,40,${0.32 + 0.1 * Math.sin(G.t * 10)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  /* 서류 탑 */
  const tw = A.drawTower(c, L.tx, L.tbase, r.n, { maxShow: L.tmax, sway: G.sway * 0.12, hist: G.hist });
  if (r.n > 0 || true) {
    const glow = G.bestGlow > 0 || fever;
    if (glow) { c.save(); c.globalAlpha = fever ? 0.6 : G.bestGlow; c.fillStyle = '#ffd34d'; c.beginPath(); c.ellipse(tw.topX, tw.topY, 40, 10, 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    A.floorPlate(c, tw.topX - 4, tw.topY - 26, `${floorAt(r.n)}F`, 1 + G.plateBump * 0.25);
  }
  /* 다음 서류(아래로 살짝) */
  if (r.mode !== 'flipwarn') {
    A.rr(c, L.pcx - L.pw / 2 - 5, L.ptop + 9, L.pw, L.ph, 8); c.fillStyle = '#e9edf3'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = A.INK; c.stroke();
  }
  /* 현재 서류 */
  const doc = r.doc;
  G.shownDoc = doc;
  if (doc) {
    const e = 1 - Math.pow(1 - G.enter, 3);
    const yy = L.pcy + (1 - e) * (L.ph * 0.5), sc = 0.92 + 0.08 * e;
    A.drawDoc(c, doc, L.pcx, yy, L.pw, L.ph, { scale: sc, hint: r.mode === 'practice' ? doc.hint : null, t: G.t });
  } else if (r.mode === 'flipwarn') drawFlipCard(r);
  /* 결재 창 점멸: 규정이 바뀌는 순간 서류 둘레가 주황 · 흰빛으로 깜빡 */
  if (G.blink > 0 && r.mode !== 'flipwarn') {
    const on = Math.sin(G.t * 22) > 0;
    c.save(); A.rr(c, L.pcx - L.pw / 2 - 7, L.ptop - 7, L.pw + 14, L.ph + 14, 14); c.lineWidth = 6; c.strokeStyle = on ? '#ff7a1a' : 'rgba(255,255,255,.95)'; c.stroke(); c.restore();
  }
  /* 날아가는 서류 */
  for (const f of G.flying) drawFlying(f, tw);
  /* 도장 */
  if (G.stamp) {
    const t = G.stamp.t, down = t < 0.05 ? t / 0.05 : t < 0.1 ? 1 : Math.max(0, 1 - (t - 0.1) / 0.18);
    const y = L.pcy - 150 + down * 150 - (t > 0.1 ? 0 : 0);
    c.save(); c.globalAlpha = t > 0.1 ? Math.max(0, 1 - (t - 0.1) / 0.2) : 1;
    A.drawStamp(c, G.stamp.kind, L.pcx, y + 8, 46, G.stamp.gold); c.restore();
  }
  /* 입자 */
  for (const p of G.parts) {
    const a = 1 - p.t / p.life; c.globalAlpha = Math.max(0, Math.min(1, a * 1.5)); c.fillStyle = p.col;
    if (p.sq) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); if (p.sq === 2) { c.fillRect(-p.r, -p.r * 1.3, p.r * 2, p.r * 2.6); c.strokeStyle = A.INK; c.lineWidth = 1.5; c.strokeRect(-p.r, -p.r * 1.3, p.r * 2, p.r * 2.6); } else c.fillRect(-p.r / 2, -p.r, p.r, p.r * 2); c.restore(); }
    else { c.beginPath(); c.arc(p.x, p.y, p.r * (0.6 + a * 0.4), 0, Math.PI * 2); c.fill(); }
  }
  c.globalAlpha = 1;
  /* 아래 버튼 */
  const want = r.mode === 'practice' && r.doc ? (r.doc.clip ? 'A' : (!r.doc.signed || r.doc.dup || r.doc.glass === 2) ? 'R' : r.doc.band === r.approve ? 'A' : 'R') : null;
  A.bigButton(c, 'A', L.btnAx, L.btnY, L.btnW, L.btnH, G.press.A, { glow: want === 'A', t: G.t, key: coarse ? '' : '←' });
  A.bigButton(c, 'R', L.btnRx, L.btnY, L.btnW, L.btnH, G.press.R, { glow: want === 'R', t: G.t, key: coarse ? '' : '→' });
  if (r.mode === 'flipwarn') { c.fillStyle = 'rgba(20,24,36,.35)'; A.rr(c, L.btnAx, L.btnY, W - 30, L.btnH, 26); c.fill(); }
  /* HUD */
  drawHud(r);
  drawAnnounce(r);
  for (const f of G.floats) { const a = 1 - f.t / 0.9; c.globalAlpha = a; A.bigText(c, f.text, f.x, f.y - f.t * 40, 22, f.col); }
  c.globalAlpha = 1;
  c.restore();
}

function drawFlying(f, tw) {
  const t = Math.min(1, f.t / f.dur), hold = f.t < 0.09;
  let x = f.x, y = f.y, rot = 0, sc = 1, al = 1;
  if (!hold) {
    const u = Math.min(1, (f.t - 0.09) / f.dur), e = u * u * (3 - 2 * u);
    if (f.kind === 'tower') { x = f.x + (tw.topX - f.x) * e; y = f.y + (tw.topY - 6 - f.y) * e - Math.sin(e * Math.PI) * 60; rot = e * 0.9; sc = 1 - 0.78 * e; al = 1 - Math.max(0, e - 0.85) * 6; }
    else if (f.kind === 'away') { x = f.x - 40 * e; y = f.y - 400 * e; rot = -0.5 * e; sc = 1 - 0.4 * e; al = 1 - e; }
    else { x = f.x - 220 * e; y = f.y + 160 * e * e; rot = -0.8 * e; sc = 1 - 0.2 * e; al = 1 - e * 0.9; }
  }
  void t;
  if (al <= 0) return;
  A.drawDoc(c, f.d, x, y, L.pw, L.ph, { rot, scale: sc, alpha: al });
}

function drawFlipCard(r) {
  /* 규정 변경 예고: 바뀔 메모를 크게 미리 보여 줌 */
  const next = r.approve === 'blue' ? 'red' : 'blue', prev = r.approve;
  const x = L.pcx, y = L.pcy, w = L.pw * 0.92, h = 210;
  c.save(); c.translate(x, y); c.rotate(-0.03);
  c.fillStyle = A.COL.note; c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 16; c.fillRect(-w / 2, -h / 2, w, h); c.shadowBlur = 0;
  c.lineWidth = 3; c.strokeStyle = A.INK; c.strokeRect(-w / 2, -h / 2, w, h);
  if (Math.sin(G.t * 22) > 0) { c.lineWidth = 6; c.strokeStyle = '#ff7a1a'; c.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); }
  A.bigText(c, '규정 변경', 0, -h / 2 + 34, 28, '#ff7a3d');
  A.bandChip(c, next, -w * 0.2, -4, 70, 44); A.mark(c, true, w * 0.2, -4, 20);
  A.bandChip(c, prev, -w * 0.2, 56, 70, 44); A.mark(c, false, w * 0.2, 56, 20);
  const left = Math.max(0, G.flipT) / GAUGE.flipWarn;
  c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(-w / 2 + 16, h / 2 - 18, w - 32, 7); c.fillStyle = '#ff7a3d'; c.fillRect(-w / 2 + 16, h / 2 - 18, (w - 32) * left, 7);
  c.restore();
}

/* ── 규정 변경 알림 (가운데) ──
   · new / guided: 판 멈춤 · 큰 카드 + 어둡게 · 잠금 1초 뒤 '눌러서 계속' · 끝나면 메모로 날아감
   · strip: 멈춤 없이(게이지만 잠깐 멈춤) 서류 가운데 띠 — 판정 자리(띠 · 모래시계 · 도장 칸 · 서명 칸)는 가리지 않음 */
const STRIP_HOLD = 0.85;
const memoKey = k => (k === 'urgent' ? 'urgent' : (k === 'color' || k === 'flip') ? 'color' : 'reject');
function annRect(a) {
  if (a && a.kind === 'strip') return { x: W / 2 - 4 - 150, y: L.pcy - 40, w: 300, h: 80 };
  const w = 330, h = 286; return { x: W / 2 - w / 2, y: Math.max(L.hud + 6, L.pcy - h / 2 - 10), w, h };
}
function flipRect() { const w = L.pw * 0.92, h = 210; return { x: L.pcx - w / 2, y: L.pcy - h / 2, w, h }; }
function flyToMemo(rule, from) { G.fly = { rule, from, t: 0, dur: 0.42, approve: G.run ? G.run.approve : 'blue' }; }
function annText(a, r) {
  if (a.rule === 'flip' && a.kind !== 'new') return { tag: '규정 변경', title: '승인 색이 바뀌었어요', body: `이제 <${a.approve === 'blue' ? '파란' : '빨간'} 띠>가 승인이에요`, small: '바뀐 직후 두 장은 실수해도 가볍게' };
  const T = RULE_TEXT[a.rule];
  return { tag: a.kind === 'new' ? '새 규정' : '규정 추가', title: T.title.replace('새 규정 · ', ''), body: T.body, small: `결재 ${a.at}장부터 붙는 규정 · 지금부터 적용` };   /* 안내 표와 같은 숫자(지금 장수 r.n 은 폭주 뒤엔 더 클 수 있음) */
}
function wrapLine(c, text, x, y, maxW, lh) {
  /* <...> 는 강조색 · 넘치면 낱말 단위로 줄 바꿈 */
  const words = text.split(' '); let line = '', yy = y; const out = [];
  for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t.replace(/[<>]/g, '')).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  for (const l of out) { c.fillText(l.replace(/[<>]/g, ''), x, yy); yy += lh; }
  return yy;
}
function drawAnnounce(r) {
  /* 날아가 붙는 메모 */
  if (G.fly) {
    const f = G.fly, u = Math.min(1, f.t / f.dur), e = u * u * (3 - 2 * u), to = { x: 10, y: 12, w: 108, h: A.memoHeight(r.memo()) };
    const x = f.from.x + (to.x - f.from.x) * e, y = f.from.y + (to.y - f.from.y) * e - Math.sin(e * Math.PI) * 30, w = f.from.w + (to.w - f.from.w) * e, h = f.from.h + (to.h - f.from.h) * e;
    c.save(); c.globalAlpha = 1 - e * 0.35; c.translate(x + w / 2, y + h / 2); c.rotate(-0.035 * e);
    c.fillStyle = A.COL.note; c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 12; c.fillRect(-w / 2, -h / 2, w, h); c.shadowBlur = 0;
    c.lineWidth = 2.5; c.strokeStyle = A.INK; c.strokeRect(-w / 2, -h / 2, w, h);
    ruleIcon(c, f.rule === 'flip' ? 'color' : f.rule, 0, 0, Math.max(5, 14 * (1 - e) + 6 * e), f.approve);
    c.restore();
  }
  const a = G.ann; if (!a) return;
  const R = annRect(a), on = Math.sin(G.t * 22) > 0;
  if (a.kind === 'strip') {
    const pop = Math.min(1, a.t / 0.14), s = 0.7 + 0.3 * (1 - Math.pow(1 - pop, 3));
    c.save(); c.translate(R.x + R.w / 2, R.y + R.h / 2); c.scale(s, s); c.rotate(-0.02);
    c.fillStyle = A.COL.note; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14; c.fillRect(-R.w / 2, -R.h / 2, R.w, R.h); c.shadowBlur = 0;
    c.lineWidth = 3; c.strokeStyle = A.INK; c.strokeRect(-R.w / 2, -R.h / 2, R.w, R.h);
    if (on) { c.lineWidth = 5; c.strokeStyle = '#ff7a1a'; c.strokeRect(-R.w / 2 - 5, -R.h / 2 - 5, R.w + 10, R.h + 10); }
    ruleIcon(c, a.rule, -R.w / 2 + 52, 0, 12, a.approve);
    c.fillStyle = '#d2550f'; c.font = '800 13px P, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('규정 추가', -R.w / 2 + 112, -16);
    c.fillStyle = A.INK; c.font = '800 15.5px P, sans-serif'; wrapLine(c, RULE_TEXT[a.rule].body, -R.w / 2 + 112, 6, R.w - 124, 19);
    c.restore();
    return;
  }
  /* 멈춤 안내: 뒤를 어둡게 · 카드 점멸 테두리 */
  c.fillStyle = 'rgba(16,20,32,.55)'; c.fillRect(0, 0, W, H);
  const pop = Math.min(1, a.t / 0.22), s = 0.6 + 0.4 * (1 - Math.pow(1 - pop, 3)) + (pop >= 1 ? 0 : 0.06 * Math.sin(pop * Math.PI));
  const T = annText(a, r);
  c.save(); c.translate(R.x + R.w / 2, R.y + R.h / 2); c.scale(s, s); c.rotate(-0.015);
  if (G.blink > 0 && on) { c.fillStyle = 'rgba(255,122,26,.55)'; A.rr(c, -R.w / 2 - 12, -R.h / 2 - 12, R.w + 24, R.h + 24, 18); c.fill(); }
  c.fillStyle = A.COL.note; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 18; c.fillRect(-R.w / 2, -R.h / 2, R.w, R.h); c.shadowBlur = 0;
  c.lineWidth = 3.5; c.strokeStyle = A.INK; c.strokeRect(-R.w / 2, -R.h / 2, R.w, R.h);
  c.beginPath(); c.arc(0, -R.h / 2 + 5, 8, 0, Math.PI * 2); c.fillStyle = '#e8a33a'; c.fill(); c.lineWidth = 2.5; c.stroke();
  /* 꼬리표 · 제목 */
  c.font = '800 14px P, sans-serif'; const tw = c.measureText(T.tag).width + 22;
  A.rr(c, -tw / 2, -R.h / 2 + 18, tw, 26, 13); c.fillStyle = a.rule === 'flip' ? '#f2632a' : '#d2550f'; c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(T.tag, 0, -R.h / 2 + 31.5);
  A.bigText(c, T.title, 0, -R.h / 2 + 72, 28, '#ffffff');
  /* 그림(메모 줄과 같은 기호 · 크게) */
  c.fillStyle = 'rgba(255,255,255,.65)'; A.rr(c, -R.w / 2 + 22, -R.h / 2 + 96, R.w - 44, 70, 14); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(29,36,51,.25)'; c.stroke();
  ruleIcon(c, a.rule === 'flip' ? 'color' : a.rule, 0, -R.h / 2 + 131, 18, a.approve);   /* 뒤집기 = 바뀐 뒤의 색 뜻 그대로 */
  /* 설명 */
  c.fillStyle = A.INK; c.font = '800 17px P, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  let y = wrapLine(c, T.body, 0, -R.h / 2 + 190, R.w - 40, 22);
  c.fillStyle = '#7a6a30'; c.font = '700 12.5px P, sans-serif'; c.fillText(T.small, 0, y + 2);
  /* 눌러서 계속 (잠금 동안은 채워지는 막대) */
  const lock = Math.min(1, a.t / GAUGE.annLock);
  if (lock < 1) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(-60, R.h / 2 - 26, 120, 6); c.fillStyle = '#ff7a1a'; c.fillRect(-60, R.h / 2 - 26, 120 * lock, 6); }
  else { c.globalAlpha = 0.65 + 0.35 * Math.sin(G.t * 6); c.fillStyle = '#d2550f'; c.font = '800 15px P, sans-serif'; c.fillText(a.kind === 'new' ? '화면을 눌러 연습 서류 받기' : '화면을 눌러 계속', 0, R.h / 2 - 22); c.globalAlpha = 1; }
  c.restore();
  /* 붙을 자리(왼쪽 위 메모) 다시 밝게 */
  A.drawMemo(c, r.memo(), 10, 12, 108, { flash: on ? 0.8 : 0.2 });
}

function drawHud(r) {
  /* 규정 메모(왼쪽 위 · 상시) */
  const lines = r.memo();
  if (r.mode === 'practice') { const want = memoKey(r.practice.rule); for (const l of lines) if (l.k === want) l.hi = 1; }
  if (G.memoHi) for (const l of lines) if (l.k === G.memoHi.k && Math.sin(G.t * 12) > -0.3) l.hi = 1;
  A.drawMemo(c, lines, 10, 12, 108, { flash: G.memoFlash > 0 ? 0.5 + 0.5 * Math.sin(G.t * 18) * G.memoFlash : 0 });
  if (r.mode === 'practice') return;   /* 연습 중엔 오른쪽 위에 연습 카드(DOM) */
  /* 점수 · 콤보 */
  A.bigText(c, fmt(r.score), 222, 38, 34, '#ffe14d', { grad: ['#fff6a0', '#ffc928'] });
  if (r.combo >= 2) A.comboBadge(c, 318, 36, 22 + Math.min(4, r.combo / 25), '×' + r.combo, r.fever > 0);
  /* 멈춤 단추 */
  c.save(); c.beginPath(); c.arc(362, 34, 19, 0, Math.PI * 2); c.fillStyle = '#2f6fe0'; c.fill(); c.lineWidth = 3; c.strokeStyle = A.INK; c.stroke();
  c.fillStyle = '#fff'; c.fillRect(355, 25, 5, 18); c.fillRect(364, 25, 5, 18); c.restore();
  /* 게이지 */
  const frozen = r.fever > 0 || r.pauseT > 0 || r.mode === 'flipwarn' || (r.coffee > 0 && r.n < r.coffee);
  const label = r.fever > 0 ? `폭주 ${Math.ceil(r.fever)}초` : (r.coffee > 0 && r.n < r.coffee) ? `커피 ${r.coffee - r.n}장` : null;
  A.drawStamp(c, 'A', 146, 84, 13, r.fever > 0);
  A.gauge(c, 160, 66, 220, 28, r.gauge, { fever: r.fever > 0, frozen, label });
  if (r.fever > 0 && r.fever < 1 && Math.sin(G.t * 20) > 0) A.bigText(c, '곧 끝나요', 270, 108, 13, '#fff');
  /* 직급 · 속도 */
  c.save(); c.font = '800 13px P, sans-serif'; const rk = RANKS[rankAt(r.n)].name;
  const tw = c.measureText(rk).width + 22;
  A.rr(c, 160, 100, tw, 22, 11); c.fillStyle = 'rgba(29,36,51,.78)'; c.fill();
  c.fillStyle = '#ffe9a8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(rk, 160 + tw / 2, 111.5);
  c.restore();
}

/* 첫 화면 장면: 책상 위 서류 한 장 + 쌓인 탑 */
function drawTitleScene() {
  const t = G.t;
  const n = Math.max(24, Math.min(L.tmax, SV.best.n || 40));
  const tw = A.drawTower(c, L.tx, L.tbase, n, { maxShow: L.tmax, sway: Math.sin(t * 0.8) * 0.05 });
  A.floorPlate(c, tw.topX - 4, tw.topY - 26, `${Math.max(1, SV.best.floor)}F`);
  const d = { title: '기안서', band: 'blue', signed: true, dup: false, glass: 0, clip: false, seed: 11, mark: 'A', markRot: -0.2, markT: 1 };
  c.globalAlpha = 0.5; A.drawDoc(c, d, L.pcx, L.pcy + 70, L.pw * 0.9, L.ph * 0.9, { rot: -0.06 }); c.globalAlpha = 1;
}

/* ── 루프 ── */
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (innerWidth !== CW || innerHeight !== CH || !ready) layout();
  frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
document.fonts && document.fonts.ready.then(() => { /* 글꼴 뒤 첫 화면 다시 그림 */ });
if (Q.get('play') === '1') { startRun(); } else showTitle();
