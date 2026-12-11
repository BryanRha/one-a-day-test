/* 왕관석 공방(가제 · 폴더/저장 키는 ohaeng 그대로) — 화면 · 입력 · 연출 · 저장 (물리 · 규칙은 sim.js, 판 데이터는 stages.js)
   화면: 광산 지도(지하 1~5층 · 별 · 오늘의 경매) → 의뢰서 → (새 장치면 그림 카드) → 판 → 결과(별 · 다시 · 다음 / 아깝다 · 잔돌 털기)
   9:16 월드(360×640)를 화면에 맞춰 가운데 · 바탕은 화면 전체 · 물리는 고정 간격(1/120초)으로 따로 돎
   주소: ?lv=N(바로 그 판) · ?nocard=1 · ?daily=1 · ?luck=0~4(시험용: 시세 오른 원석 색 고정) · ?oadtest=1(가짜 지갑) */
import { Sim, W, H, DT, RAD, el, isBig, beats, BREAK_PTS, dropY } from './sim.js?v=7542b25ec3';
import { STAGES, dailyStage, dayElement, dayKey, JARS } from './stages.js?v=7542b25ec3';
import * as A from './art.js?v=7542b25ec3';
const GN = t => A.GEM_NAME[t] || '', GROUP = e => A.GROUP_NAME[e] || '';
/* 안내 글 안 원석 그림: '{8}' = 8단계 원석 아이콘 · '{9i}' = 껍질에 싸인 9단계 — 색 이름 대신 그림으로(12-09 대표 '무슨 말인지 모르겠어') */
const gi = (t, ice) => `<canvas class="ic gi" data-t="${t}"${ice ? ' data-ice="1"' : ''}></canvas>`;
const fmt = s => String(s).replace(/\{(\d+)(i?)\}/g, (m, t, i) => gi(+t, !!i));
import { sfx, unlock, setOn, isOn, pause as apause } from './audio.js?v=7542b25ec3';
import { OADBM } from './bmflow.js?v=7542b25ec3';
import { Aim } from './input.js?v=7542b25ec3';
import { predictHit } from './hint.js?v=7542b25ec3';

const Q = new URLSearchParams(location.search);
/* 위쪽 정보판 배치(12-09 대표 '쪼개기표가 넘 작다') — strip: 쪼개기표 가로 한 줄(기본 · 추천) · ring: 큰 고리 · old: 고치기 전(비교용) */
const HUD = ['strip', 'ring', 'old'].includes(Q.get('hud')) ? Q.get('hud') : 'strip';
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const ui = document.getElementById('ui');
const $ = s => ui.querySelector(s);

/* ---------- 저장 ---------- */
const SKEY = 'ohaeng.v1';
const SV = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { o = {}; } return Object.assign({ stars: {}, best: {}, open: 1, seen: {}, daily: { day: 0, best: 0, plays: 0 }, sound: 1, plays: 0 }, o); })();
const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(SV)); } catch (e) { /* */ } };
setOn(!!SV.sound);

/* ---------- 화면 크기 ---------- */
let vw = 0, vh = 0, dpr = 1, k = 1, ox = 0, oy = 0, K = 1;
let bgLayer = null, fgLayer = null, layerKey = '';
function resize() {
  vw = innerWidth; vh = innerHeight; dpr = Math.min(3, devicePixelRatio || 1);
  k = Math.min(vw / W, vh / H);
  ox = (vw - W * k) / 2; oy = (vh - H * k) * 0.42;
  K = k * dpr;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
  ui.style.left = ox + 'px'; ui.style.top = oy + 'px'; ui.style.width = W * k + 'px'; ui.style.height = H * k + 'px';
  document.documentElement.style.setProperty('--u', k + 'px'); ui.style.setProperty('--u', k + 'px'); /* #ui 의 기본값(1px)을 덮어야 HUD 가 월드 단위로 커짐 — 기기마다 HUD 와 원석 자리가 같게(12-09) */
  A.clearArtCache(); layerKey = '';
  drawIcons();
}
addEventListener('resize', resize);

function buildLayers(theme, jar, extra) {
  const key = [theme, jar ? jar.id : '-', cv.width, cv.height].join('|');
  if (key === layerKey) return;
  layerKey = key;
  const mk = () => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; return c; };
  bgLayer = mk();
  const b = bgLayer.getContext('2d');
  A.paintBackground(b, cv.width, cv.height, K, ox * dpr, oy * dpr, theme);
  fgLayer = null;
  if (jar) {
    b.setTransform(K, 0, 0, K, ox * dpr, oy * dpr);
    A.paintJarBack(b, jar, extra);
    fgLayer = mk();
    const f = fgLayer.getContext('2d');
    f.setTransform(K, 0, 0, K, ox * dpr, oy * dpr);
    A.paintJarFront(f, jar, extra);
  }
}

/* ---------- 상태 ---------- */
let scene = 'select';
let G = null;          /* 지금 판 */
let paused = false;
let tm = 0;
/* 떠다니는 먼지(등불 빛에 반짝) */
const motes = [];
for (let i = 0; i < 18; i++) motes.push({ x: Math.random() * W, y: Math.random() * H, s: 0.8 + Math.random() * 1.4, v: 3 + Math.random() * 6, ph: Math.random() * 6 });

/* 오늘 시세가 오른 원석 색 — 날짜로만 정함(모두 같은 경매 · 순위 공정) · ?luck= 는 시험용 */
function luckToday() {
  const q = Q.get('luck');
  if (q != null && /^[0-4]$/.test(q)) return +q;
  return dayElement(new Date());
}

/* ---------- 판 시작 ---------- */
function goalText(g) {
  if (g.k === 'make') return `${GN(g.t)} ${g.n}개 세공`;
  if (g.k === 'break') return `원석 쪼개기 ${g.n}번`;
  if (g.k === 'score') return `감정가 ${g.n}`;
  if (g.k === 'free') return `껍질 ${g.n}개 벗기기`;
  if (g.k === 'taiji') return `왕관석 ${g.n}개`;
  return '';
}
function goalLeft(g) {
  const r = g.n - g.have;
  if (g.k === 'make') return `${GN(g.t)} ${r}개`;
  if (g.k === 'break') return `쪼개기 ${r}번`;
  if (g.k === 'score') return `감정가 ${r}`;
  if (g.k === 'free') return `껍질 ${r}개`;
  if (g.k === 'taiji') return `왕관석 ${r}개`;
  return '';
}
const goalIcon = g => (g.k === 'make' ? g.t : g.k === 'break' ? 3 : g.k === 'score' ? 5 : g.k === 'free' ? 2 : 10);

function startStage(n, opt = {}) {
  closeSheets();
  const st = n === 0 ? dailyStage(new Date(), luckToday()) : STAGES[n - 1];
  /* 처음 한 번: 게임 시작 전 그림 안내(합치기 · 쪼개기 · 의뢰 완료) — 끝내거나 건너뛰면 다시 안 뜸(지도 '게임 방법' · 멈춤 창에서 다시 보기) */
  if (!SV.seen.tut && Q.get('nocard') !== '1' && !opt.skipTut) { showTutorial(() => { SV.seen.tut = 1; SV.seen.basic = 1; save(); startStage(n, Object.assign({}, opt, { skipTut: 1 })); }); return; }
  if (opt.letter) { showLetter(n, st); return; }
  const card = st.card;
  if (card && !SV.seen[card] && !opt.skipCard && Q.get('nocard') !== '1') { showCard(card, () => { SV.seen[card] = 1; save(); startStage(n, { skipCard: 1 }); }); return; }
  const sim = new Sim(st);
  G = { n, st, sim, aim: new Aim(180), acc: 0, fx: [], pops: [], rings: [], badges: [], cracks: [], slow: 0, cycleHi: null, shake: 0, flash: 0, vis: new Map(), ended: 0, mixUsed: 0, endAt: 0, keys: {}, warnT: 0, hint: null, t0: performance.now(), lastDropStep: -999, appear: 1 };
  scene = 'play'; paused = false;
  buildLayers(st.daily ? 0 : n, st.jarShape, st.extraSegs);
  renderHUD();
  showScreen('play');
  SV.plays++; save();
  OADBM.track('stage_start', { n, daily: st.daily ? 1 : 0 });
  if (st.tip) toast(st.tip, 3200);
  if (st.daily) toast(`오늘은 {${st.luck * 2 + 1}} 색 보석 값이 두 배 — 이 색으로 보석을 만들면 감정가 2배`, 3200);
}

/* ---------- 화면 전환 ---------- */
function showScreen(s) {
  scene = s;
  $('#select').classList.toggle('on', s === 'select');
  $('#hud').classList.toggle('on', s === 'play');
  if (s === 'select') { G = null; buildLayers('map', null); renderSelect(); }
}

/* ---------- 판 고르기: 광산 단면 지도 ---------- */
const FLOOR_GEM = [1, 3, 5, 7, 10];
function renderSelect() {
  const list = $('#stages');
  list.innerHTML = '';
  A.MAP.band.forEach((b, i) => {
    const s = document.createElement('span');
    s.className = 'floor'; s.style.setProperty('--y', b[0] + 10); s.textContent = `지하 ${i + 1}층`;
    list.appendChild(s);
  });
  STAGES.forEach((st, i) => {
    const n = i + 1, open = n <= SV.open, stars = SV.stars[n] || 0, [x, y] = A.MAP.node[i];
    const b = document.createElement('button');
    b.className = 'node' + (open ? '' : ' lock') + (st.boss ? ' boss' : '') + (n === SV.open && !SV.stars[n] ? ' now' : '');
    b.style.setProperty('--x', x); b.style.setProperty('--y', y);
    b.setAttribute('aria-label', `${n}판 ${st.name}${open ? '' : ' 잠김'}`);
    b.innerHTML = `${st.boss ? '<canvas class="crown" data-crown="1"></canvas><canvas class="ic" data-boss="1"></canvas>' : `<canvas class="ic" data-t="${FLOOR_GEM[i]}"></canvas>`}${open ? '' : '<i class="lk"></i>'}<span class="st">${[0, 1, 2].map(j => `<i class="${j < stars ? 'on' : ''}"></i>`).join('')}</span>`;
    b.onclick = () => { unlock(); sfx.tick(); if (!open) { toast('위층 의뢰를 끝내면 열려요', 1600); return; } startStage(n, { letter: 1 }); };
    list.appendChild(b);
    const p = document.createElement('div');
    p.className = 'plate' + (x < 180 || st.boss ? ' r' : ' l') + (open ? '' : ' lock');
    p.style.setProperty('--x', x); p.style.setProperty('--y', y);
    p.innerHTML = `<b>${n}. ${st.name}</b><span>${goalText(st.goals[0])}</span>`;
    p.onclick = b.onclick;
    list.appendChild(p);
  });
  const lk = luckToday();
  const d = $('#dailyBtn');
  const best = SV.daily.day === dayKey() ? SV.daily.best : 0;
  d.innerHTML = `<canvas class="ic" data-t="${lk * 2 + 1}"></canvas><span class="dt">오늘의 경매</span><span class="ds">시세 오른 원석 <b>${GROUP(lk)}</b> ×2</span><span class="db">${best ? '오늘 최고 ' + best.toLocaleString('ko-KR') : '끝없이 쌓는 감정가'}</span>`;
  d.onclick = () => { unlock(); sfx.tick(); startStage(0, { letter: 1 }); };
  $('#sndBtn').textContent = isOn() ? '소리 켬' : '소리 끔';
  drawIcons();
}
function drawIcons() {
  for (const c of ui.querySelectorAll('canvas.crown')) {
    const w = Math.round((c.clientWidth || 30) * dpr), h = Math.round((c.clientHeight || 22) * dpr);
    if (!w) continue;
    c.width = w; c.height = h;
    const g = c.getContext('2d'), r = w / 0.78;
    g.clearRect(0, 0, w, h); A.drawCrownTop(g, w / 2, h * 0.94 + r * 0.8, r);
  }
  for (const c of ui.querySelectorAll('canvas.ic')) {
    const t = +c.dataset.t, s = Math.round((c.clientWidth || 40) * dpr);
    if (!s) continue;
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.clearRect(0, 0, s, s);
    if (c.dataset.boss) { A.drawLetter(g, s / 2, s / 2, s * 0.36); continue; }
    const r = t === 10 ? s * 0.4 : s * 0.46, cy = t === 10 ? s * 0.54 : s / 2;
    A.gem(g, t, s / 2, cy, r, 1);
    if (c.dataset.ice) A.drawCrust(g, s / 2, cy, r, 0);
  }
}

/* ---------- 의뢰서(판 목표) ---------- */
function showLetter(n, st) {
  let html;
  if (st.daily) {
    const best = SV.daily.day === dayKey() ? SV.daily.best : 0;
    html = `<p class="tag">공방 경매장</p><h2>오늘의 경매</h2>
      <p class="quote">오늘 경매장에선 <b>${GROUP(st.luck)}</b> 시세가 올랐어요. 그 색을 세공하면 감정가가 두 배예요.</p>
      <div class="want"><canvas class="ic" data-t="${st.luck * 2 + 1}"></canvas><div><b>감정가 최고 기록</b><span>${best ? '오늘 최고 ' + best.toLocaleString('ko-KR') : '오늘 첫 경매'}</span></div></div>
      <p class="from">모두 같은 원석 순서 · 내일은 다른 색이 올라요</p>`;
  } else {
    const g = st.goals[0];
    html = `<p class="tag">지하 ${st.floor}층 의뢰서</p><h2>${st.name}</h2>
      <p class="quote">“${st.quote}”</p><p class="from">— ${st.client}</p>
      <div class="want"><canvas class="ic" data-t="${goalIcon(g)}" ${g.k === 'free' ? 'data-ice="1"' : ''}></canvas><div><b>${goalText(g)}</b><span>원석 ${st.drops}개 · ★3 ${st.stars[0]}개 남기기</span></div></div>`;
  }
  const d = sheet(`<div class="letter${st.seal ? ' royal' : ''}">${html}<i class="seal"></i></div>
    <div class="btns"><button class="b main" id="lGo">${st.daily ? '경매 시작' : '의뢰 받기'}</button><button class="b" id="lNo">지도로</button></div>`, 'commission');
  sfx.card();
  drawIcons();
  d.querySelector('#lGo').onclick = () => { unlock(); sfx.tick(); startStage(n); };
  d.querySelector('#lNo').onclick = () => { sfx.tick(); closeSheets(); if (scene !== 'select') showScreen('select'); };
}

/* ---------- HUD ---------- */
function renderHUD() {
  if (!G) return;
  const s = G.sim, st = G.st;
  const gl = $('#goal');
  /* 의뢰 목표 양피지 카드(시안 GA2): 제목 · 목표 그림 크게 · 목표 글 · 0/N */
  if (st.daily) {
    gl.innerHTML = `<p class="gt">오늘의 경매</p><canvas class="ic" data-t="${st.luck * 2 + 1}"></canvas><p class="gx">${GROUP(st.luck)} 시세 ×2</p><span class="cnt">최고 ${(SV.daily.day === dayKey() ? SV.daily.best : 0).toLocaleString('ko-KR')}</span>`;
  } else {
    const g = s.goals()[0];
    gl.innerHTML = `<p class="gt">${HUD === 'old' ? '의뢰 목표' : `지하 ${st.floor}층 의뢰`}</p><canvas class="ic" data-t="${goalIcon(g)}" ${g.k === 'free' ? 'data-ice="1"' : ''}></canvas><p class="gx">${goalText(g)}</p><span class="cnt" id="gc">${g.k === 'score' ? g.have.toLocaleString('ko-KR') : g.have} / ${g.k === 'score' ? g.n.toLocaleString('ko-KR') : g.n}</span>`;
  }
  $('#floor').textContent = st.daily ? '경매장' : `지하 ${st.floor}층`;
  $('#nextBox').innerHTML = `<span>다음 원석</span><canvas class="ic" data-t="${s.next}"></canvas>`;
  updateHUD();
  drawIcons();
}
let lastHud = '';
function updateHUD() {
  const s = G.sim;
  const key = [s.score, s.dropsLeft, s.next, s.breaks, s.freed, s.taiji, s.made.join()].join('|');
  if (key === lastHud) return;
  const nextChanged = !lastHud || lastHud.split('|')[2] !== String(s.next);
  lastHud = key;
  $('#score').textContent = s.score.toLocaleString('ko-KR');
  $('#drops').textContent = s.dropsLeft === Infinity ? '∞' : s.dropsLeft;
  $('#dropsWrap').classList.toggle('low', s.dropsLeft !== Infinity && s.dropsLeft <= 3);
  const gc = $('#gc');
  if (gc) { const g = s.goals()[0]; const txt = `${g.k === 'score' ? g.have.toLocaleString('ko-KR') : g.have} / ${g.k === 'score' ? g.n.toLocaleString('ko-KR') : g.n}`; if (gc.textContent !== txt) { gc.textContent = txt; gc.classList.remove('bump'); void gc.offsetWidth; gc.classList.add('bump'); } }
  if (nextChanged) { $('#nextBox').innerHTML = `<span>다음 원석</span><canvas class="ic" data-t="${s.next}"></canvas>`; drawIcons(); }
}

/* ---------- 입력 ----------
   누른 채 좌우로 끌면 끈 거리만큼만 겨냥선이 움직이고, 손을 떼면 떨어짐(누른 곳으로 순간이동 없음 · 테스터 의견 12-09)
   PC 마우스도 같음(누르지 않고 움직이기만 하면 겨냥선 그대로) · 키보드 ←→ 로 옮기고 스페이스/엔터를 뗄 때 떨어짐 · 규칙은 input.js(봇이 같은 파일로 시험) */
function toWorld(e) { return [(e.clientX - ox) / k, (e.clientY - oy) / k]; }
const canAim = () => scene === 'play' && G && !paused && !G.ended;
cv.addEventListener('pointerdown', e => {
  unlock();
  if (!canAim()) return;
  const [x, y] = toWorld(e);
  if (y < 64) return;
  if (!G.aim.down(e.pointerId, x)) return;
  try { cv.setPointerCapture(e.pointerId); } catch (er) { /* */ }
});
cv.addEventListener('pointermove', e => {
  if (!G || scene !== 'play') return;
  const [x] = toWorld(e);
  G.aim.move(e.pointerId, x);
});
cv.addEventListener('pointerup', e => {
  if (!G) return;
  if (!canAim()) { G.aim.cancel(e.pointerId); return; }
  if (G.aim.up(e.pointerId)) dropNow();
});
cv.addEventListener('pointercancel', e => { if (G) G.aim.cancel(e.pointerId); });
/* 예약된 떨어뜨림을 바로 시도(쉬는 중이면 frame 의 물리 걸음에서 이어 시도) */
function dropNow() { const b = G.aim.tick(G.sim); if (b) onDropped(); }
function onDropped() { G.lastDropStep = G.sim.step_; G.appear = 0; G.dropsDone = (G.dropsDone || 0) + 1; if (G.dropsDone >= 2 && !SV.seen.drag) { SV.seen.drag = 1; save(); } }
addEventListener('keydown', e => {
  if (scene !== 'play' || !G) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') G.keys.l = 1;
  else if (e.key === 'ArrowRight' || e.key === 'd') G.keys.r = 1;
  else if ((e.key === ' ' || e.key === 'Enter') && canAim()) { e.preventDefault(); unlock(); G.aim.keyDown(); }
  else if (e.key === 'Escape') back();
});
addEventListener('keyup', e => {
  if (!G) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') G.keys.l = 0;
  if (e.key === 'ArrowRight' || e.key === 'd') G.keys.r = 0;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!canAim()) { G.aim.key = 0; return; } if (G.aim.keyUp()) dropNow(); }
});

/* ---------- 사건 → 연출 ---------- */
function visOf(id) { let v = G.vis.get(id); if (!v) { v = { sq: 0, tw: 0, nb: 1 + Math.random() * 4, tx: 0, ty: 0, pop: 0 }; G.vis.set(id, v); } return v; }
function pop(text, x, y, opt = {}) { G.pops.push({ text, x, y, t: 0, life: opt.life || 1.1, size: opt.size || 16, color: opt.color || '#fff6e2', stroke: opt.stroke || '#1b1520' }); }
function burst(x, y, color, n, sp, size, kind) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8);
    const col = Array.isArray(color) ? color[i % color.length] : color;
    G.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, life: 0.5 + Math.random() * 0.5, t: 0, color: col, size: size * (0.6 + Math.random() * 0.8), kind: kind || 'dot', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
  }
}
const gemCol = t => (t >= 10 ? A.FIRE : A.GEM[t] ? A.GEM[t].base : '#fff');
function handleEvents(evs) {
  for (const e of evs) {
    if (e.k === 'drop') sfx.drop(e.t);
    else if (e.k === 'land') { const v = visOf(e.id); v.sq = Math.min(0.22, e.v / 3200); sfx.land(e.v, e.t); }
    else if (e.k === 'merge') {
      const r = RAD[e.t], col = gemCol(e.t);
      const v = visOf(e.id); v.pop = 1; v.tw = 0.32; v.tx = -0.3; v.ty = -0.35;
      burst(e.x, e.y, [col, A.GEM[e.t].hi], 8 + e.t, 80 + e.t * 12, 2.2 + e.t * 0.25, 'shard');
      burst(e.x, e.y, '#ffffff', 4 + (e.t >> 1), 60 + e.t * 10, 1.8, 'spark');
      G.rings.push({ x: e.x, y: e.y, r: r * 0.6, R: r * 1.7, t: 0, life: 0.45, color: A.GEM[e.t].hi });
      sfx.merge(e.t, e.combo);
      const big = e.t >= 4;
      if (e.lucky) pop(`시세 2배 · ${GN(e.t)}`, e.x, e.y - r - 6, { size: 15, color: '#ffe08a' });
      else if (e.combo >= 2) pop(`연속 세공 ${e.combo}`, e.x, e.y - r - 4, { size: 13 + Math.min(e.combo, 5), color: '#fff0c8' });
      else if (big || e.t >= 2) pop('세공!', e.x, e.y - r - 4, { size: big ? 18 : 14 });
      if (e.t >= 6) G.shake = Math.max(G.shake, 2 + (e.t - 6));
      if (G.n && G.st.goals.some(g => g.k === 'make' && g.t === e.t)) pop(`${GN(e.t)} 완성`, e.x, e.y + 8, { size: 13, color: '#ffe3b0' });
    } else if (e.k === 'break') {
      const col = gemCol(e.t);
      burst(e.lx, e.ly, [col, A.GEM[e.t].hi, A.GEM[e.t].dk], 14, 170, 3.4, 'shard');
      burst(e.x, e.y, '#ffffff', 6, 120, 1.8, 'spark');
      G.rings.push({ x: e.x, y: e.y, r: 4, R: 34, t: 0, life: 0.3, color: '#fff3e6' });
      G.flash = Math.max(G.flash, 0.16);
      pop(`${e.to >= 0 ? '쩍!' : '깨짐!'} +${BREAK_PTS}`, e.x, e.y - 6, { size: e.to >= 0 ? 19 : 17, color: '#ffd7a0' });
      G.shake = Math.max(G.shake, 3.5);
      sfx.brk(e.t);
      if (e.to >= 0) { const v = visOf(e.id); v.sq = 0.18; v.crack = 0.75; }
      /* 원인이 보이게: 쪼갠 원석 → 쪼개진 원석 배지 · 고리에서 그 화살표 강조 */
      G.badges.push({ x: e.x, y: e.y - 44, w: e.win, l: e.t, to: e.to, t: 0, life: 1.5 });
      G.cycleHi = { e: el(e.win), t: 1.4 };
      /* 첫 쪼개짐: 잠깐 느리게 + 한 줄 안내(보너스라는 것까지) */
      if (!SV.seen.brk) { SV.seen.brk = 1; save(); G.slow = 0.8; toast(`쪼개기 성공! {${e.win}} → {${e.t}} · 감정가 +${BREAK_PTS}, 자리도 넓어져요`, 3800); }
    } else if (e.k === 'free') {
      burst(e.x, e.y, ['#a08c74', '#7a6652', '#4e4034'], 16, 150, 3.4, 'shard');
      burst(e.x, e.y, '#ffffff', 6, 90, 1.8, 'spark');
      pop('껍질 벗김!', e.x, e.y - 18, { size: 15, color: '#fff0d2' });
      sfx.free();
    } else if (e.k === 'taiji') {
      G.flash = 0.6; G.shake = 8;
      burst(e.x, e.y, A.FIRE, 40, 260, 3.4, 'shard');
      burst(e.x, e.y, '#fff2b0', 22, 220, 2.4, 'spark');
      G.rings.push({ x: e.x, y: e.y, r: 20, R: 200, t: 0, life: 0.9, color: '#ffd96a' });
      pop('왕관석!', e.x, e.y - 30, { size: 34, life: 1.8, color: '#ffe48a' });
      sfx.taiji();
    } else if (e.k === 'clear') {
      if (e.x != null) { burst(e.x, e.y, gemCol(e.t), 6, 90, 2.2, 'spark'); continue; }
    } else if (e.k === 'taijiGone') {
      if (e.n) pop(`작은 돌 ${e.n}개 치움`, e.x, e.y, { size: 15, color: '#ffe48a' });
      G.rings.push({ x: e.x, y: e.y, r: 30, R: 120, t: 0, life: 0.6, color: '#ffd96a' });
    } else if (e.k === 'mixout') burst(e.x, e.y, '#f4e6c4', 8, 110, 2.4, 'spark');
    else if (e.k === 'warn') sfx.warn();
  }
  for (const e of evs) {
    if (e.k === 'clear' && e.x == null) onEnd(true);
    else if (e.k === 'fail') onEnd(false);
  }
}

/* ---------- 판 끝 ---------- */
function starsFor(st, left) { if (!st.stars) return 1; return left >= st.stars[0] ? 3 : left >= st.stars[1] ? 2 : 1; }
function onEnd(win) {
  if (G.ended) return;
  G.ended = 1;
  const s = G.sim, st = G.st;
  if (st.daily) {
    const day = dayKey();
    if (SV.daily.day !== day) SV.daily = { day, best: 0, plays: 0 };
    const nb = s.score > SV.daily.best;
    SV.daily.best = Math.max(SV.daily.best, s.score); SV.daily.plays++; save();
    OADBM.track('daily_end', { score: s.score, drops: s.drops, mix: G.mixUsed });
    if (OADBM.ok) OADBM.bm.submitScore(s.score, { assisted: G.mixUsed > 0 }).catch(() => {});
    setTimeout(() => showResult({ daily: 1, nb }), 700);
    return;
  }
  if (win) {
    const stars = starsFor(st, s.dropsLeft);
    SV.stars[G.n] = Math.max(SV.stars[G.n] || 0, stars);
    SV.best[G.n] = Math.max(SV.best[G.n] || 0, s.score);
    if (G.n >= SV.open && G.n < STAGES.length) SV.open = G.n + 1;
    save();
    sfx.clear();
    OADBM.track('stage_clear', { n: G.n, left: s.dropsLeft, stars, mix: G.mixUsed });
    OADBM.roundOver();
    setTimeout(() => showResult({ win: 1, stars }), 950);
  } else {
    sfx.fail();
    OADBM.track('stage_fail', { n: G.n, why: s.why, prog: Math.round(s.progress() * 100), mix: G.mixUsed });
    setTimeout(() => showResult({ win: 0 }), 700);
  }
}

/* ---------- 창 ---------- */
function closeSheets() { for (const s of ui.querySelectorAll('.sheet')) s.remove(); paused = false; }
function sheet(html, cls = '') {
  closeSheets();
  const d = document.createElement('div');
  d.className = 'sheet ' + cls;
  d.innerHTML = `<div class="dim"></div><div class="box">${html}</div>`;
  ui.appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  return d;
}
let toastT = 0;
function toast(msg, ms = 1800) {
  const t = $('#toast'); t.innerHTML = fmt(msg); t.classList.add('on'); drawIcons();
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}

let offerTimer = 0;
function showResult(r) {
  const s = G.sim, st = G.st;
  clearInterval(offerTimer);
  if (r.daily) {
    const d = sheet(`<h2>${r.nb ? '오늘 최고 감정가!' : '경매 끝'}</h2>
      <p class="sub">감정가 총액</p><p class="big">${s.score.toLocaleString('ko-KR')}</p>
      <p class="sub">오늘 최고 ${SV.daily.best.toLocaleString('ko-KR')} · 세공에 쓴 원석 ${s.drops}개</p>
      <p class="sub">오늘 시세 오른 원석 ${GROUP(st.luck)} — 내일은 다른 색이 올라요</p>
      <div class="btns"><button class="b main" id="rAgain">한 판 더</button><button class="b" id="rSel">지도로</button></div>`, 'result');
    d.querySelector('#rAgain').onclick = () => { sfx.tick(); startStage(0); };
    d.querySelector('#rSel').onclick = () => { sfx.tick(); closeSheets(); showScreen('select'); };
    addOffer(d, s);
    return;
  }
  if (r.win) {
    const last = G.n >= STAGES.length;
    const praise = r.stars === 3 ? '완벽한 세공!' : r.stars === 2 ? '아주 좋은 솜씨!' : '의뢰 완료!';
    const d = sheet(`<h2>${praise}</h2>
      <div class="stars">${[0, 1, 2].map(i => `<i class="${i < r.stars ? 'on' : ''}" style="--d:${i}"></i>`).join('')}</div>
      <p class="sub">${st.thanks || '의뢰인이 아주 만족했어요'}</p>
      <p class="sub">남은 원석 ${s.dropsLeft}개 · 감정가 ${s.score.toLocaleString('ko-KR')}</p>
      ${r.stars < 3 ? `<p class="hint">★3: 원석 ${st.stars[0]}개 이상 남기고 끝내기</p>` : ''}
      <div class="btns"><button class="b main" id="rNext">${last ? '오늘의 경매' : '다음 의뢰'}</button><button class="b" id="rAgain">다시</button><button class="b" id="rSel">지도로</button></div>`, 'result win');
    [0, 1, 2].forEach(i => { if (i < r.stars) setTimeout(() => sfx.star(i), 350 + i * 260); });
    d.querySelector('#rNext').onclick = async () => { sfx.tick(); await OADBM.afterRound(); startStage(last ? 0 : G.n + 1, { letter: 1 }); };
    d.querySelector('#rAgain').onclick = async () => { sfx.tick(); await OADBM.afterRound(); startStage(G.n, { skipCard: 1 }); };
    d.querySelector('#rSel').onclick = async () => { sfx.tick(); await OADBM.afterRound(); closeSheets(); showScreen('select'); };
    return;
  }
  const prog = s.progress();
  const near = prog >= 0.6;
  const left = s.goals().filter(g => g.have < g.n).map(goalLeft).join(' · ');
  const d = sheet(`<h2>${near ? '아깝다!' : '괜찮아요, 한 번 더'}</h2>
    <p class="sub">${s.why === 'over' ? '원석이 점선 위로 넘쳤어요' : '원석을 다 썼어요'}</p>
    <div class="prog"><i style="width:${Math.round(prog * 100)}%"></i></div>
    <p class="left">${near ? '거의 다 왔어요 — ' : ''}남은 의뢰: <b>${left}</b></p>
    <div class="btns"><button class="b main" id="rAgain">다시</button><button class="b" id="rSel">지도로</button></div>`, 'result fail');
  d.querySelector('#rAgain').onclick = () => { sfx.tick(); startStage(G.n, { skipCard: 1 }); };
  d.querySelector('#rSel').onclick = () => { sfx.tick(); closeSheets(); showScreen('select'); };
  if (prog >= 0.5) addOffer(d, s);
}

/* 이어하기 '잔돌 털기'(구 기운 섞기 · 효과 · SKU 그대로) — 아까운 순간에만 · 처음 3판 X · 판당 2번(20 → 40) · 광고 1회로도 · 원어데이 밖이면 안 보임 */
function addOffer(d, s) {
  if (!OADBM.ok || G.mixUsed >= 2 || SV.plays <= 3) return;
  if (G.st.daily && s.score < 200) return;
  const sku = G.mixUsed ? 'continue2' : 'continue';
  const price = OADBM.price(sku);
  const ad = OADBM.adReady();
  if (!price && !ad) return;
  const box = document.createElement('div');
  box.className = 'offer';
  box.innerHTML = `<p>위쪽 작은 돌을 치우고 이어서 할 수 있어요${s.dropsLeft <= 0 ? ' (+원석 5개)' : ''}</p>
    <div class="obtns">${ad ? '<button class="b ad" id="oAd">광고 보고 이어하기</button>' : ''}${price ? `<button class="b gold" id="oGold">🪙 ${price} 이어하기</button>` : ''}</div><div class="bar"><i></i></div>`;
  d.querySelector('.box').insertBefore(box, d.querySelector('.btns'));
  OADBM.track('mix_offer', { n: G.n, k: G.mixUsed + 1 });
  const fin = () => { clearInterval(offerTimer); box.classList.add('gone'); setTimeout(() => box.remove(), 400); };
  let left = 10; const bar = box.querySelector('.bar i'); bar.style.width = '100%';
  offerTimer = setInterval(() => { left -= 0.1; bar.style.width = Math.max(0, left * 10) + '%'; if (left <= 0) fin(); }, 100);
  const take = async (via) => {
    clearInterval(offerTimer);
    const r = via === 'ad' ? await OADBM.bm.rewardedAd('continue') : await OADBM.bm.spend(sku);
    if (!r.ok) { toast(r.reason === 'short' ? '골드가 모자라요' : r.reason === 'cancel' ? '취소했어요' : '지금은 할 수 없어요'); return; }
    OADBM.track('mix_take', { n: G.n, via, k: G.mixUsed + 1 });
    G.mixUsed++; G.ended = 0;
    closeSheets();
    G.sim.mix();
    handleEvents(G.sim.events); G.sim.events.length = 0;
    toast('위쪽 작은 돌을 치웠어요 — 이어서 해요', 1600);
  };
  const a = box.querySelector('#oAd'), g = box.querySelector('#oGold');
  if (a) a.onclick = () => take('ad');
  if (g) g.onclick = () => take('gold');
}

function showPause() {
  if (!G || G.ended) return;
  const d = sheet(`<h2>잠시 멈춤</h2><p class="sub">${G.st.daily ? '오늘의 경매' : `지하 ${G.st.floor}층 · ${G.st.name}`}</p>
    <div class="btns col"><button class="b main" id="pGo">계속</button><button class="b" id="pAgain">처음부터</button><button class="b" id="pSel">지도로</button><button class="b" id="pHelp">게임 방법</button><button class="b" id="pSnd">${isOn() ? '소리 끄기' : '소리 켜기'}</button></div>`, 'pause');
  paused = true; G.aim.reset();
  d.querySelector('#pGo').onclick = () => { sfx.tick(); closeSheets(); };
  d.querySelector('#pAgain').onclick = () => { sfx.tick(); startStage(G.n, { skipCard: 1 }); };
  d.querySelector('#pSel').onclick = () => { sfx.tick(); closeSheets(); showScreen('select'); };
  d.querySelector('#pHelp').onclick = () => { sfx.tick(); showTutorial(() => showPause()); paused = true; };
  d.querySelector('#pSnd').onclick = e => { setOn(!isOn()); SV.sound = isOn() ? 1 : 0; save(); e.target.textContent = isOn() ? '소리 끄기' : '소리 켜기'; sfx.tick(); };
}

/* ---------- 게임 시작 전 그림 안내(테스터 의견 12-09: 클리어 조건을 먼저 알려 주기) ----------
   세 장: 합치기(누른 채 끌고 떼기 → 같은 돌 둘 = 다음 보석) · 쪼개기(어긋난 결 + 세게 = 쪼개짐 · +8 보너스) · 의뢰 완료(목표 채우기 · 넘침 · 별)
   그림은 짧게 되풀이되는 움직이는 그림(글보다 그림) · 건너뛰기 · 다음 · 마지막 장 '시작' · 뒤로가기 = 건너뛰기 */
const TUT = [
  { title: '합치기', lines: ['화면을 누른 채 좌우로 밀어 자리를 고르고, 손을 떼면 떨어져요', '같은 돌 둘이 닿으면 한 단계 큰 보석이 돼요 {0}+{0}={1}'] },
  { title: '쪼개기', lines: ['돌마다 쪼갤 수 있는 돌이 하나씩 있어요 — 화살표 끝 돌 위에 떨어뜨리면 그 돌이 쪼개져요', '떼기 전에 돌에 금이 보이면 쪼개지는 자리 · 쪼갤 때마다 감정가(점수) +8 · 판 위쪽 쪼개기표를 누르면 다시 보기'] },
  { title: '의뢰 완료', lines: ['위쪽 \'의뢰\' 카드의 목표를 채우면 클리어!', '돌이 빨간 점선 위로 2초 넘게 쌓이면 실패 · 원석을 많이 남길수록 ★'] },
];
function showTutorial(done, page = 0) {
  const d = sheet(`<p class="tag">공방 안내 <b class="tn">1</b> / ${TUT.length}</p><h2 class="tt"></h2><canvas class="pic tut"></canvas>
    <ul class="tl"></ul><div class="dots">${TUT.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div>
    <div class="btns"><button class="b" id="tSkip">건너뛰기</button><button class="b main" id="tNext">다음</button></div>`, 'tut');
  const c = d.querySelector('canvas.tut');
  let pg = page, t0 = performance.now();
  const show = () => {
    const P = TUT[pg];
    d.querySelector('.tn').textContent = pg + 1;
    d.querySelector('.tt').textContent = P.title;
    d.querySelector('.tl').innerHTML = P.lines.map(l => `<li>${fmt(l)}</li>`).join('');
    drawIcons();
    d.querySelectorAll('.dots i').forEach((el2, i) => el2.classList.toggle('on', i === pg));
    d.querySelector('#tNext').textContent = pg === TUT.length - 1 ? '시작' : '다음';
    t0 = performance.now();
  };
  const fin = () => { closeSheets(); done(); };
  d._back = fin;
  d.querySelector('#tSkip').onclick = () => { unlock(); sfx.tick(); fin(); };
  d.querySelector('#tNext').onclick = () => { unlock(); sfx.tick(); if (pg >= TUT.length - 1) fin(); else { pg++; show(); } };
  d.querySelectorAll('.dots i').forEach(el2 => { el2.onclick = () => { pg = +el2.dataset.i; show(); }; });
  show(); sfx.card();
  const loop = now => {
    if (!d.isConnected) return;
    paintTut(c, pg, ((now - t0) / 1000) % TUT_LEN[pg]);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return d;
}
const TUT_LEN = [4.2, 4.2, 4.6];
const ease = q => (q <= 0 ? 0 : q >= 1 ? 1 : 1 - Math.pow(1 - q, 3));
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
/* 안내 그림 한 장(280×170 단위 · t = 그 장 안의 초) */
function paintTut(c, pg, t) {
  const r0 = c.getBoundingClientRect();
  const w = Math.round(r0.width * dpr) || 560, h = Math.round(r0.height * dpr) || 340;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'), s = w / 280;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
  g.setTransform(s, 0, 0, s, 0, 0);
  const H2 = h / s;
  const bg = g.createLinearGradient(0, 0, 0, H2); bg.addColorStop(0, '#3a3644'); bg.addColorStop(1, '#25222c');
  g.fillStyle = bg; g.beginPath(); g.roundRect(1, 1, 278, H2 - 2, 14); g.fill(); g.lineWidth = 2; g.strokeStyle = '#1b1520'; g.stroke();
  const orb = (tt, x, y, rr) => A.gem(g, tt, x, y, rr, s);
  const label = (txt, x, y, size = 11, col = '#f5ecd8') => { g.save(); g.font = `800 ${size}px P, "Apple SD Gothic Neo", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5; g.strokeStyle = '#1b1520'; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); g.restore(); };
  /* 작은 진열함(U 모양) */
  const jar = (x0, x1, top, bot) => { g.beginPath(); g.moveTo(x0, top); g.lineTo(x0, bot - 18); g.quadraticCurveTo(x0, bot, x0 + 18, bot); g.lineTo(x1 - 18, bot); g.quadraticCurveTo(x1, bot, x1, bot - 18); g.lineTo(x1, top); g.lineWidth = 7; g.strokeStyle = '#1b1520'; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c89a4a'; g.stroke(); };
  const finger = (x, y, down) => { g.save(); g.globalAlpha = 0.95; g.beginPath(); g.arc(x, y, down ? 9 : 11, 0, Math.PI * 2); g.fillStyle = down ? 'rgba(255,236,190,0.95)' : 'rgba(255,236,190,0.5)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#1b1520'; g.stroke(); if (down) { g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,226,140,0.7)'; g.lineWidth = 2; g.stroke(); } g.restore(); };
  if (pg === 0) {
    /* 손가락이 아무 데나 누름 → 끈 만큼 원석이 옮겨감 → 떼면 떨어져 같은 돌과 합쳐짐 */
    jar(40, 190, 50, 156);
    const restX = 82, restY = 156 - 4 - 15;
    const fx0 = 220, fx1 = 220 - (130 - restX) * 1;
    const mv = ease(seg(t, 0.6, 1.6)), down = t >= 0.35 && t < 1.9;
    const gx = 130 - (130 - restX) * mv;
    const fall = seg(t, 1.9, 2.35), gy = 30 + (restY - 60) * fall * fall;
    const merged = t >= 2.35;
    if (!merged) {
      orb(0, restX, restY, 15);
      if (t < 1.9) { g.setLineDash([4, 4]); g.strokeStyle = down ? 'rgba(255,232,170,0.9)' : 'rgba(255,246,228,0.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(gx, 48); g.lineTo(gx, restY - 30); g.stroke(); g.setLineDash([]); }
      orb(0, gx, t < 1.9 ? 30 : gy, 15);
    } else {
      const p = seg(t, 2.35, 2.6), sc = 1 + 0.25 * Math.sin(p * Math.PI);
      orb(1, restX, 156 - 4 - 20, 20 * sc);
      if (t < 3.3) label('세공!', restX, 100 - seg(t, 2.35, 3.3) * 10, 14, '#fff0c8');
      for (let i = 0; i < 6 && t < 2.9; i++) { const a = i * 1.05, q = seg(t, 2.35, 2.9); A.star4(g, restX + Math.cos(a) * (14 + q * 26), 132 + Math.sin(a) * (14 + q * 26), 3 * (1 - q), '#ffffff'); }
    }
    /* 손가락(진열함 오른쪽 빈 곳을 눌러도 됨) */
    if (t < 2.2) finger(fx0 + (fx1 - fx0) * mv, 120, down);
    label(down ? '누른 채 끌기' : t < 1.9 ? '아무 데나 누르기' : '떼면 쿵!', 228, 150, 10.5, '#ffe08a');
    label('비취 + 비취 = 에메랄드', 115, 172, 10.5);
  } else if (pg === 1) {
    /* 왼쪽: 다섯 원석 고리 — 화살표 다섯 개가 차례로 하나씩 밝아짐(모든 돌에 쪼갤 상대가 있다) · 오른쪽: 예시 한 쌍이 실제로 쪼개짐 */
    const hiE = t < 2.6 ? Math.floor(t / 0.52) % 5 : 4, ST = HUD === 'strip';
    if (ST) {
      /* 판 화면과 같은 쪼개기표 줄 — 화살표가 차례로 밝아짐 · 아래는 그 예시 한 쌍 */
      A.drawChain(g, 6, 2, 268, 54, { hiE, tm: t, K: s, label: false, ir: 11 });
      label('화살표 쪽 돌이 쪼개져요', 64, 78, 10.5, '#ffe08a');
    } else {
      A.drawCycle(g, 70, 84, 46, null, t, s, hiE);
      label('화살표 끝 돌이 쪼개져요', 70, 164, 10.5, '#ffe08a');
    }
    const jx0 = ST ? 140 : 150, jx1 = ST ? 250 : 270, jTop = ST ? 62 : 40, jBot = ST ? 170 : 158;
    const rubyX = (jx0 + jx1) / 2, rubyY = jBot - 4 - 18;
    jar(jx0, jx1, jTop, jBot);
    const fall = seg(t, 2.6, 3.1), hit = t >= 3.1;
    const sy0 = ST ? jTop + 22 : 20, sy = sy0 + (rubyY - 18 - 22 - sy0) * fall * fall;
    if (!hit) {
      orb(3, rubyX, rubyY, 18);
      if (t >= 2.0) { A.drawCracks(g, rubyX, rubyY, 18, 0.55 + 0.45 * Math.sin(t * 8), 3); if (ST) label('금 = 쪼개짐', 64, rubyY, 10, '#ffcf9a'); else label('금 = 쪼개짐', rubyX, rubyY - 30, 10, '#ffcf9a'); }
      orb(9, rubyX, sy, 22);
    } else {
      const q = seg(t, 3.1, 3.8);
      orb(9, rubyX, rubyY - 18 - 22 + 2 - 8 * Math.sin(Math.min(1, q * 2) * Math.PI), 22);
      orb(2, rubyX + 4, jBot - 4 - 14, 14);
      for (let i = 0; i < 8 && q < 1; i++) { const a = i * 0.8 + 0.3, d2 = 8 + q * 30; g.save(); g.globalAlpha = 1 - q; g.fillStyle = i % 2 ? '#ff97a6' : '#c0223e'; g.translate(rubyX + Math.cos(a) * d2, rubyY + Math.sin(a) * d2 * 0.7); g.rotate(a + q * 4); g.beginPath(); g.moveTo(-4, -2); g.lineTo(4, 0); g.lineTo(-1, 3); g.closePath(); g.fill(); g.restore(); }
      if (ST) { label('쩍! +8', 64, 108 - q * 6, 15, '#ffd7a0'); label('작아져 자리가 생겨요', 64, 140, 9.5, '#f5ecd8'); }
      else { label('쩍! +8', rubyX, 30 - q * 6, 15, '#ffd7a0'); label('작아져 자리가 생겨요', rubyX, 172, 9.5, '#f5ecd8'); }
    }
  } else {
    /* 의뢰 목표 카드가 0/1 → 1/1 · 도장 '완료' · 아래 빨간 점선 = 넘치면 실패 · 남은 원석 = 별 */
    const done = t >= 1.6;
    g.save(); g.translate(70, 84); g.rotate(-0.03);
    g.fillStyle = '#f2e2bc'; g.beginPath(); g.roundRect(-46, -58, 92, 116, 6); g.fill(); g.lineWidth = 2.4; g.strokeStyle = '#1b1520'; g.stroke();
    g.fillStyle = '#4a2e18'; g.font = '800 11px P, "Apple SD Gothic Neo", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('의뢰 목표', 0, -44);
    orb(3, 0, -14, 18);
    g.fillStyle = '#7a4a24'; g.font = '700 9.5px P, "Apple SD Gothic Neo", sans-serif'; g.fillText('루비 1개 세공', 0, 12);
    const bump = done ? 1 + 0.3 * Math.sin(seg(t, 1.6, 1.9) * Math.PI) : 1;
    g.save(); g.translate(0, 34); g.scale(bump, bump); g.fillStyle = done ? '#c0602a' : '#2e1a0c'; g.font = '800 17px P, "Apple SD Gothic Neo", sans-serif'; g.fillText(done ? '1 / 1' : '0 / 1', 0, 0); g.restore();
    if (t >= 2.0) { const q = ease(seg(t, 2.0, 2.3)), z = 1.8 - 0.8 * q; g.save(); g.translate(40, -12); g.rotate(-0.3); g.scale(z, z); g.globalAlpha = q; g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.fillStyle = 'rgba(192,34,62,0.88)'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#1b1520'; g.stroke(); g.fillStyle = '#fff3dc'; g.font = '800 10px P, "Apple SD Gothic Neo", sans-serif'; g.fillText('완료', 0, 1); g.restore(); }
    g.restore();
    /* 오른쪽 위: 남은 원석 → 별 */
    const left = done ? 12 : 13;
    label(`남은 원석 ${left}`, 200, 30, 12, '#fff3dc');
    for (let i = 0; i < 3; i++) { const on = t >= 2.4 + i * 0.25; const x = 176 + i * 24, y = 56; g.save(); g.translate(x, y); const z = on ? 1 + 0.2 * Math.sin(seg(t, 2.4 + i * 0.25, 2.7 + i * 0.25) * Math.PI) : 0.8; g.scale(z, z); g.beginPath(); for (let k2 = 0; k2 < 10; k2++) { const rr = k2 % 2 ? 4.2 : 10, a = -Math.PI / 2 + k2 * Math.PI / 5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fillStyle = on ? '#ffd23a' : 'rgba(255,240,220,0.18)'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#1b1520'; g.stroke(); g.restore(); }
    label('많이 남길수록 ★', 200, 80, 10, '#ffe08a');
    /* 오른쪽 아래: 넘침 점선 */
    g.save(); g.beginPath(); g.rect(150, 96, 112, 60); g.clip();
    g.setLineDash([6, 4]); g.strokeStyle = `rgba(232,72,64,${0.7 + 0.3 * Math.sin(t * 8)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(152, 112); g.lineTo(260, 112); g.stroke(); g.setLineDash([]);
    orb(5, 180, 132, 18); orb(4, 214, 120, 14); orb(1, 244, 134, 14);
    g.restore();
    label('점선 위로 넘치면 실패', 206, 160, 10, '#ffb4a8');
  }
}

/* ---------- 쪼개기표(판 화면 결 고리를 누르면) — 다섯 원석이 차례로 하나씩 쪼개는 고리 · 판이 멈춤 ---------- */
const PAIRS = [0, 1, 2, 3, 4].map(e => `{${e * 2}}{${e * 2 + 1}}→{${beats(e) * 2}}{${beats(e) * 2 + 1}}`).join(' · ');
function showChart(back) {
  const d = sheet(`<p class="tag">쪼개기표</p><h2>어떤 돌이 어떤 돌을 쪼개나</h2><canvas class="pic chart${HUD === 'strip' ? ' st' : ''}"></canvas>
    <ul><li>${fmt('돌마다 쪼갤 수 있는 돌이 하나씩 있어요 — 화살표 방향')}</li><li>${fmt(HUD === 'strip' ? '한 묶음 = 같은 기운의 작은 돌과 큰 돌(판에 떨어지는 그대로) · 맨 끝은 아래 선을 따라 맨 앞을 쪼개요' : PAIRS)}</li><li>${fmt('화살표 끝 돌 위에 떨어뜨려, 떼기 전에 금이 보이면 쪼개져요 · 감정가 +8')}</li></ul>
    <div class="btns"><button class="b main" id="chGo">${back ? '돌아가기' : '계속'}</button></div>`, 'chart');
  if (G && scene === 'play') { paused = true; G.aim.reset(); }
  const c = d.querySelector('canvas.chart');
  const draw = () => { const r = c.getBoundingClientRect(); c.width = Math.round(r.width * dpr) || 520; c.height = Math.round(r.height * dpr) || 300; const g = c.getContext('2d'), s2 = c.width / 280; g.setTransform(s2, 0, 0, s2, 0, 0); const H2 = c.height / s2; g.fillStyle = '#2c2833'; g.beginPath(); g.roundRect(1, 1, 278, H2 - 2, 14); g.fill(); g.lineWidth = 2; g.strokeStyle = '#1b1520'; g.stroke(); if (HUD === 'strip') { A.drawChain(g, 6, H2 / 2 - 34, 268, 68, { cur: G && G.sim ? G.sim.cur : null, pair: G && G.st ? G.st.pair : null, K: s2, ir: 13 }); } else A.drawCycle(g, 140, H2 / 2, Math.min(52, H2 / 2 - 22), null, 0, s2); };
  draw(); drawIcons(); sfx.card();
  d.querySelector('#chGo').onclick = () => { sfx.tick(); closeSheets(); if (back) back(); };
  return d;
}

/* ---------- 새 장치 그림 카드 ---------- */
const CARDS = {
  basic: { title: '보석 만들기', lines: ['화면을 누른 채 좌우로 밀어 자리를 고르고, 손을 떼면 떨어져요', '같은 돌 둘이 닿으면 한 단계 큰 보석이 돼요 {0}+{0}={1}', '돌이 빨간 점선 위로 2초 넘게 쌓이면 실패예요'] },
  clash: { title: '돌 쪼개기', lines: ['돌마다 쪼갤 수 있는 돌이 하나씩 있어요 — 화살표 방향', HUD === 'strip' ? '한 묶음 = 같은 기운의 작은 돌과 큰 돌(판에 떨어지는 그대로) · 맨 끝은 아래 선을 따라 맨 앞을 쪼개요' : PAIRS, '화살표 끝 돌 위에 떨어뜨려요 · 떼기 전에 금이 보이면 쪼개지는 자리(바로 아래 붙은 돌은 너무 가까워 안 쪼개져요)', '쪼개진 보석은 한 단계 작아지고(작은 돌은 사라짐) 감정가 +8 · 위쪽 쪼개기표를 누르면 크게 볼 수 있어요'] },
  funnel: { title: '깔때기 통', lines: ['위는 넓고 아래는 좁은 통이에요', '큰 보석은 위쪽 넓은 곳에서 만들어요', '이번 의뢰는 감정가(점수)를 모아요'] },
  ice: { title: '바위와 돌 껍질', lines: ['껍질에 싸인 돌 {2i}은 움직이지도 합쳐지지도 않아요', '바로 옆에서 같은 돌 둘을 합치면 껍질이 벗겨져요', '회색 바위는 안 깨져요 — 피해서 쌓아요'] },
  divider: { title: '칸막이 통과 왕관석', lines: ['칸막이 위쪽에 껍질에 갇힌 {9i}가 있어요', '그 옆에서 돌을 합치면 껍질이 벗겨져 떨어져요', '{9}+{9}={10} 왕관석! 작은 돌을 한꺼번에 치워 줘요', '쪼개기표를 보면 {5}가 {9}를 쪼개요 — {9} 위엔 {5}를 떨어뜨리지 마세요'] },
};
function showCard(id, done) {
  const c = CARDS[id];
  const d = sheet(`<p class="tag">새로 나와요</p><h2>${c.title}</h2><canvas class="pic" width="560" height="300"></canvas>
    <ul>${c.lines.map(l => `<li>${fmt(l)}</li>`).join('')}</ul><div class="btns"><button class="b main" id="cGo">시작</button></div>`, 'card');
  sfx.card();
  paintCard(d.querySelector('canvas.pic'), id);
  drawIcons();
  d.querySelector('#cGo').onclick = () => { unlock(); sfx.tick(); closeSheets(); done(); };
  d._done = done;
}
function paintCard(c, id) {
  const r = c.getBoundingClientRect();
  c.width = Math.round(r.width * dpr) || 560; c.height = Math.round(r.height * dpr) || 300;
  const g = c.getContext('2d'), s = c.width / 280;
  g.setTransform(s, 0, 0, s, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, 150); bg.addColorStop(0, '#3a3644'); bg.addColorStop(1, '#25222c');
  g.fillStyle = bg; g.beginPath(); g.roundRect(1, 1, 278, 148, 14); g.fill(); g.lineWidth = 2; g.strokeStyle = '#1b1520'; g.stroke();
  const orb = (t, x, y, rr) => A.gem(g, t, x, y, rr, s);
  const arrow = (x1, y1, x2, y2, col = 'rgba(255,240,215,0.85)') => {
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.beginPath(); g.moveTo(x2 + Math.cos(a) * 3, y2 + Math.sin(a) * 3); g.lineTo(x2 + Math.cos(a + 2.4) * 8, y2 + Math.sin(a + 2.4) * 8); g.lineTo(x2 + Math.cos(a - 2.4) * 8, y2 + Math.sin(a - 2.4) * 8); g.closePath(); g.fill();
  };
  const label = (t, x, y, size = 11, col = '#f5ecd8') => { g.fillStyle = col; g.font = `800 ${size}px P, "Apple SD Gothic Neo", sans-serif`; g.textAlign = 'center'; g.fillText(t, x, y); };
  if (id === 'basic') {
    orb(0, 30, 58, 15); label('+', 56, 62, 15); orb(0, 82, 58, 15); arrow(104, 58, 122, 58); orb(1, 146, 58, 20);
    label('비취 둘 → 에메랄드', 88, 94);
    label('끌어서 고르기', 236, 20, 10, 'rgba(245,236,216,0.8)');
    g.strokeStyle = 'rgba(255,240,215,0.6)'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(236, 50); g.lineTo(236, 92); g.stroke(); g.setLineDash([]);
    orb(2, 236, 38, 11); arrow(220, 38, 204, 38); arrow(252, 38, 268, 38);
    label('보석 순서 →', 46, 112, 9.5, 'rgba(245,236,216,0.7)');
    for (let t = 0; t <= 10; t++) orb(t, 20 + t * 23.6, t === 10 ? 132 : 130, 8 + Math.min(t, 10) * 0.25);
  } else if (id === 'clash' && HUD === 'strip') {
    /* 위: 판 화면과 같은 쪼개기표 줄 · 아래: 예시 한 쌍(파랑 → 빨강) */
    A.drawChain(g, 6, 2, 268, 50, { K: s, label: false, ir: 10.5, pair: { e: 4, tag: '' } });
    orb(9, 92, 74, 18); arrow(92, 96, 92, 108); orb(3, 92, 128, 18);
    g.strokeStyle = '#fff3e6'; g.lineWidth = 2; g.beginPath(); g.moveTo(82, 116); g.lineTo(90, 124); g.lineTo(84, 130); g.moveTo(102, 118); g.lineTo(96, 126); g.stroke();
    arrow(118, 128, 140, 128); orb(2, 158, 128, 12); label('쪼개져 작아져요', 196, 96, 10);
  } else if (id === 'clash') {
    orb(9, 52, 34, 22); arrow(52, 60, 52, 78); orb(3, 52, 102, 20);
    g.strokeStyle = '#fff3e6'; g.lineWidth = 2; g.beginPath(); g.moveTo(42, 88); g.lineTo(50, 96); g.lineTo(44, 102); g.moveTo(62, 90); g.lineTo(56, 98); g.stroke();
    arrow(80, 102, 102, 102); orb(2, 122, 102, 14); label('루비 → 홍옥수', 86, 140, 10);
    /* 다섯 색 고리 + 쪼개는 방향 화살표(글자 없음) */
    const cx = 214, cy = 74, R = 48;
    const P = i => [cx + Math.cos(-Math.PI / 2 + i * Math.PI * 0.4) * R, cy + Math.sin(-Math.PI / 2 + i * Math.PI * 0.4) * R];
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,240,220,0.15)'; g.lineWidth = 1; g.stroke();
    for (let i = 0; i < 5; i++) { const [x1, y1] = P(i), [x2, y2] = P(beats(i)); arrow(x1 + (x2 - x1) * 0.22, y1 + (y2 - y1) * 0.22, x1 + (x2 - x1) * 0.72, y1 + (y2 - y1) * 0.72, '#ffc98a'); }
    for (let i = 0; i < 5; i++) { const [x, y] = P(i); orb(i * 2 + 1, x, y, 12); }
  } else if (id === 'funnel') {
    g.save(); g.translate(70, 6); g.scale(0.38, 0.38); g.translate(-30, -190);
    const J = JARS.funnel; g.beginPath(); J.poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = 14; g.strokeStyle = '#1b1520'; g.stroke(); g.lineWidth = 8; g.strokeStyle = '#c87444'; g.stroke(); g.restore();
    orb(4, 136, 48, 12); orb(4, 160, 50, 12); orb(1, 140, 114, 7); orb(0, 152, 124, 6); orb(2, 132, 128, 8);
    label('여기서 만들기', 222, 52, 11); arrow(196, 50, 178, 50);
    label('좁은 아래', 222, 100, 11); arrow(200, 96, 170, 92);
  } else if (id === 'ice') {
    orb(2, 70, 70, 26); A.drawCrust(g, 70, 70, 26, 0.5);
    orb(1, 30, 118, 14); label('+', 54, 122, 14); orb(1, 78, 118, 14); arrow(100, 104, 92, 92);
    label('옆에서 합치면 벗겨져요', 72, 146, 10);
    orb(-1, 200, 72, 24); label('바위는 그대로', 200, 120, 11);
  } else if (id === 'divider') {
    g.fillStyle = '#1b1520'; g.beginPath(); g.roundRect(116, 90, 12, 60, 5); g.fill(); g.fillStyle = '#c08a34'; g.beginPath(); g.roundRect(118, 92, 8, 58, 4); g.fill();
    orb(9, 166, 112, 34); orb(9, 104, 40, 30); A.drawCrust(g, 104, 40, 30, 0.4);
    orb(1, 62, 18, 9); label('+', 62, 40, 11); orb(1, 62, 58, 9);
    arrow(122, 74, 140, 86);
    arrow(212, 100, 232, 84); orb(10, 252, 62, 21);
    label('사파이어 둘 = 왕관석', 206, 18, 11);
  }
}

/* ---------- 뒤로가기 ---------- */
function back() {
  const sh = ui.querySelector('.sheet');
  if (sh) {
    if (sh.classList.contains('tut')) { if (sh._back) sh._back(); else closeSheets(); return true; }
    if (sh.classList.contains('card')) { closeSheets(); showScreen('select'); return true; }
    if (sh.classList.contains('commission')) { closeSheets(); if (scene !== 'select') showScreen('select'); return true; }
    if (sh.classList.contains('pause')) { closeSheets(); return true; }
    if (sh.classList.contains('result')) { closeSheets(); showScreen('select'); return true; }
    closeSheets(); return true;
  }
  if (scene === 'play') { showPause(); return true; }
  return false;
}
if (window.OADBACK) window.OADBACK.installBack(back);

/* ---------- 그리기 ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000); frame.last = now;
  tm += dt;
  if (scene === 'play' && G && !paused) {
    const s = G.sim;
    /* 겨냥 범위 = 지금(쉬는 중이면 다음) 원석 크기에 맞는 입구 */
    const at = s.cur != null ? s.cur : s.next;
    if (at != null) { const [a, b] = s.mouth(RAD[at]); G.aim.setRange(a, b); }
    if (G.keys.l) G.aim.nudge(-220 * dt); if (G.keys.r) G.aim.nudge(220 * dt);
    /* 첫 쪼개짐은 잠깐 느리게(무슨 일이 났는지 보이게) */
    if (G.slow > 0) G.slow -= dt;
    G.acc += G.slow > 0 ? dt * 0.3 : dt;
    let n = 0;
    while (G.acc >= DT && n < 12) {
      if (s.state === 'play') { s.step(); if (s.events.length) handleEvents(s.events); }
      if (G.aim.want > 0 && G.aim.tick(s)) onDropped();
      G.acc -= DT; n++;
    }
    if (n === 12) G.acc = 0;
    if (s.cur != null && G.appear < 1) G.appear = Math.min(1, G.appear + dt * 6);
    updateHUD();
  }
  draw(dt);
}

/* 어긋난 결 고리 자리: 멈춤 단추 아래 · 의뢰 카드 왼쪽 빈칸(HUD 안 — 떠 있는 원석과 안 겹침 · 12-09) · 바깥 반지름 = R + 12 */
const CYC = { x: 25, y: 84, R: 13, out: 20 };
/* 쪼개기표 자리(월드 단위) — 겹침 검사(shots layout)도 이것을 씀 */
const CHART = HUD === 'strip' ? { kind: 'rect', l: 6, t: 70, r: 354, b: 128 }
  : HUD === 'ring' ? { kind: 'circ', x: 58, y: 62, R: 34, r: 47 }
  : { kind: 'circ', x: CYC.x, y: CYC.y, R: CYC.R, r: CYC.out };
/* 어두운 띠 위 짧은 글(월드 단위) */
function tag(text, x, y, color, size = 11.5) {
  ctx.save(); ctx.font = `800 ${size}px P, "Apple SD Gothic Neo", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 14, h = size + 9;
  ctx.fillStyle = 'rgba(27,21,32,0.82)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.stroke();
  ctx.fillStyle = color; ctx.fillText(text, x, y + 0.5); ctx.restore();
}
function draw(dt) {
  if (!bgLayer) buildLayers('map', null);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgLayer, 0, 0);
  ctx.setTransform(K, 0, 0, K, ox * dpr, oy * dpr);
  /* 등불 빛에 떠다니는 먼지 */
  for (const p of motes) {
    p.y -= p.v * dt; p.x += Math.sin(tm * 0.7 + p.ph) * 6 * dt;
    if (p.y < -60) { p.y = H + 40; p.x = Math.random() * W; }
    ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(tm * 2 + p.ph));
    ctx.fillStyle = '#ffe6b0'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (scene !== 'play' || !G) { drawMapFx(dt); return; }
  const s = G.sim, J = s.jar;
  let sx = 0, sy = 0;
  if (G.shake > 0) { sx = (Math.random() - 0.5) * G.shake; sy = (Math.random() - 0.5) * G.shake; G.shake = Math.max(0, G.shake - dt * 30); }
  /* 쪼개기표(위쪽 정보판 · 보석보다 먼저 그려 떠 있는 원석이 위로) */
  if (G.cycleHi && (G.cycleHi.t -= dt) <= 0) G.cycleHi = null;
  const hiE = G.cycleHi ? G.cycleHi.e : -1;
  if (CHART.kind === 'rect') A.drawChain(ctx, CHART.l, CHART.t, CHART.r - CHART.l, CHART.b - CHART.t, { cur: s.cur, hiE, pair: G.st.pair, tm, K, ir: 13.5 });
  else {
    A.drawCycle(ctx, CHART.x, CHART.y, CHART.R, s.cur, tm, K, hiE);
    const ly = CHART.y + CHART.r + (HUD === 'ring' ? 6 : 8);
    ctx.save(); ctx.font = `800 ${HUD === 'ring' ? 10 : 8.5}px P, "Apple SD Gothic Neo", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = '#1b1520'; ctx.strokeText('쪼개기표', CHART.x, ly); ctx.fillStyle = '#ffe08a'; ctx.fillText('쪼개기표', CHART.x, ly); ctx.restore();
  }
  ctx.save(); ctx.translate(sx, sy);
  /* 넘침 점선(빨간 점선 · 시안 GA2) */
  const warn = s.overT > 0 ? Math.min(1, s.overT / 120) : 0;
  ctx.setLineDash([9, 6]); ctx.lineWidth = 2.2;
  ctx.strokeStyle = warn ? `rgba(255,${110 - warn * 60},${100 - warn * 60},${0.6 + 0.4 * Math.abs(Math.sin(tm * 8))})` : 'rgba(232,72,64,0.8)';
  ctx.beginPath(); ctx.moveTo(J.mouthL + 4, J.line); ctx.lineTo(J.mouthR - 4, J.line); ctx.stroke(); ctx.setLineDash([]);
  if (warn) { G.warnT -= dt; if (G.warnT <= 0) { sfx.warn(); G.warnT = 0.7; } }
  /* 보석 */
  for (const b of s.orbs) {
    const v = b.t >= 0 ? visOf(b.id) : null;
    let sxx = 1, syy = 1;
    if (v) {
      v.tw -= dt; v.nb -= dt;
      if (v.nb <= 0) { v.tw = 0.32; v.tx = -0.5 + Math.random() * 0.6; v.ty = -0.55 + Math.random() * 0.5; v.nb = (isBig(b.t) || b.t === 10 ? 1.6 : 3.2) + Math.random() * 3.5; }
      const br = Math.sin(tm * 2.2 + b.id) * 0.008;
      sxx = 1 + v.sq - br; syy = 1 - v.sq + br;
      v.sq *= Math.pow(0.0005, dt);
      if (v.pop > 0) { const p = v.pop; sxx += p * 0.12; syy += p * 0.12; v.pop = Math.max(0, p - dt * 5); }
    }
    const rr = b.r;
    if (b.t === 10) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const hue = (tm * 60) % 360; const gl = ctx.createRadialGradient(b.x, b.y, rr * 0.7, b.x, b.y, rr * 1.5); gl.addColorStop(0, `hsla(${hue},90%,65%,${0.22 + 0.12 * Math.sin(tm * 6)})`); gl.addColorStop(1, `hsla(${hue},90%,65%,0)`); ctx.fillStyle = gl; ctx.fillRect(b.x - rr * 1.5, b.y - rr * 1.5, rr * 3, rr * 3); ctx.restore(); }
    A.gem(ctx, b.t, b.x, b.y, rr, K, sxx, syy);
    if (b.ice) A.drawCrust(ctx, b.x, b.y, rr, tm);
    if (v && v.crack > 0) { A.drawCracks(ctx, b.x, b.y, rr, Math.min(1, v.crack * 1.6), b.id); v.crack = Math.max(0, v.crack - dt); }
    if (v && v.tw > 0 && rr >= 13 && !b.ice) { const q = v.tw / 0.32; A.sparkle(ctx, b.x + v.tx * rr, b.y + v.ty * rr, rr * 0.3 * Math.sin(q * Math.PI), 0.95); }
    if (s.luck >= 0 && b.t >= 0 && b.t < 10 && el(b.t) === s.luck) { const a = tm * 1.5 + b.id; A.sparkle(ctx, b.x + Math.cos(a) * rr * 0.6, b.y + Math.sin(a) * rr * 0.6, 2.4 + Math.sin(tm * 5 + b.id) * 0.8, 0.85); }
  }
  if (fgLayer) { ctx.restore(); ctx.save(); ctx.setTransform(1, 0, 0, 1, sx * K, sy * K); ctx.drawImage(fgLayer, 0, 0); ctx.restore(); ctx.save(); ctx.setTransform(K, 0, 0, K, ox * dpr + sx * K, oy * dpr + sy * K); }
  /* 조준선 · 떠 있는 원석 · 닿을 곳 미리 보기 */
  if (s.cur != null && s.state === 'play' && !G.ended) {
    const r = RAD[s.cur], x = s.clampX(G.aim.x), y0 = dropY(s.cur), hold = G.aim.holding;
    const h = predictHit(s, x); G.hint = h;
    const ay = h.y;
    /* 잡고 있는 동안 선이 굵고 밝아짐(지금 내 손에 있다) · 놓은 상태는 옅은 점선 */
    ctx.strokeStyle = hold ? 'rgba(255,232,170,0.95)' : 'rgba(255,246,228,0.6)'; ctx.lineWidth = hold ? 2.6 : 1.8; ctx.setLineDash(hold ? [8, 4] : [5, 7]); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(x, y0 + r + 4); ctx.lineTo(x, ay); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(x, ay + r * 0.2, r * 0.6, r * 0.14, 0, 0, Math.PI * 2); ctx.fillStyle = hold ? 'rgba(255,232,170,0.28)' : 'rgba(255,246,228,0.16)'; ctx.fill();
    const ap = G.appear, e = 1 - Math.pow(1 - ap, 3);
    const bob = hold ? 0 : Math.sin(tm * 3) * 1.2;
    const gy = y0 + bob - (1 - e) * 8;
    if (hold) { ctx.beginPath(); ctx.arc(x, gy, r + 5, 0, Math.PI * 2); ctx.setLineDash([5, 5]); ctx.lineDashOffset = -tm * 20; ctx.strokeStyle = 'rgba(255,226,140,0.9)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
    A.gem(ctx, s.cur, x, gy, r * (0.4 + 0.6 * e), K);
    /* 어긋난 결 안내(2판): 지금 원석이 쪼갤 수 있는 원석에 옅은 표시 */
    const tgt = beats(el(s.cur));
    if (G.n === 2) for (const b of s.orbs) if (b.t >= 0 && b.t < 10 && !b.ice && el(b.t) === tgt && b !== h.b) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,200,120,${0.3 + 0.2 * Math.sin(tm * 5)})`; ctx.lineWidth = 1.6; ctx.stroke(); }
    /* 닿을 곳 미리 보기(그림 = 판정): 같은 원석이면 금빛 고리 · 쪼개질 만큼 세게 닿으면 쪼개질 돌에 금 + '쪼개짐 +8' */
    if (h.b) {
      const b = h.b, pulse = 0.5 + 0.5 * Math.sin(tm * 6);
      if (h.kind === 'merge') {
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,236,150,${0.55 + 0.35 * pulse})`; ctx.lineWidth = 2.4; ctx.stroke();
      } else if (h.kind === 'break' || h.kind === 'cracked') {
        const vx = h.kind === 'break' ? b.x : x, vy = h.kind === 'break' ? b.y : gy, vr = h.kind === 'break' ? b.r : r;
        if (h.strong || h.edge) {
          A.drawCracks(ctx, vx, vy, vr, h.strong ? 0.75 + 0.25 * pulse : 0.4, h.kind === 'break' ? b.id : 999);
          ctx.beginPath(); ctx.arc(vx, vy, vr + 3, 0, Math.PI * 2); ctx.strokeStyle = h.strong ? `rgba(255,150,90,${0.6 + 0.4 * pulse})` : 'rgba(255,190,130,0.45)'; ctx.lineWidth = h.strong ? 2.4 : 1.6; ctx.stroke();
          if (h.edge) tag('쪼개질 수도', Math.max(50, Math.min(W - 50, vx)), Math.max(y0 + r + 14, vy - vr - 12), '#ffdcb8', 10);
          if (h.strong) {
            const cx = x + (b.x - x) * r / (r + b.r), cy = ay + (b.y - ay) * r / (r + b.r);
            tag(`쪼개짐 +${BREAK_PTS}`, Math.max(50, Math.min(W - 50, cx)), Math.max(y0 + r + 14, cy - 12), '#ffcf9a');
          }
        } else {
          /* 결은 어긋났지만 떨어지는 거리가 짧아 약함 — 판정 조건(떨어지는 높이)을 글 한 마디로 */
          tag('가까워서 안 쪼개져요', Math.max(64, Math.min(W - 64, b.x)), Math.max(y0 + r + 14, b.y - b.r - 12), 'rgba(255,220,190,0.8)', 10);
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2); ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(255,200,140,0.4)'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
        }
      }
    }
    /* 처음 두 번: 조작 안내 한 줄(누른 채 끌고 · 떼면 떨어짐) */
    if (!SV.seen.drag && (G.dropsDone || 0) < 2) {
      const ty = y0 + r + 30, a = 0.75 + 0.25 * Math.sin(tm * 4), sw = Math.sin(tm * 3) * 4;
      ctx.globalAlpha = a; tag('누른 채 좌우로 끌고, 떼면 떨어져요', x, ty, '#fff3d6', 12.5);
      ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#1b1520'; ctx.lineWidth = 2;
      for (const d of [-1, 1]) { const ax = x + d * (r + 12 + sw); ctx.beginPath(); ctx.moveTo(ax + d * 8, y0); ctx.lineTo(ax, y0 - 7); ctx.lineTo(ax, y0 + 7); ctx.closePath(); ctx.stroke(); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
  }
  /* 파문 · 조각 · 글 */
  for (let i = G.rings.length - 1; i >= 0; i--) {
    const r = G.rings[i]; r.t += dt; const p = r.t / r.life; if (p >= 1) { G.rings.splice(i, 1); continue; }
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r + (r.R - r.r) * (1 - Math.pow(1 - p, 2)), 0, Math.PI * 2); ctx.strokeStyle = r.color; ctx.globalAlpha = 1 - p; ctx.lineWidth = 3 * (1 - p) + 0.5; ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += dt; if (f.t >= f.life) { G.fx.splice(i, 1); continue; }
    f.vy += 260 * dt; f.vx *= 0.985; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
    const a = 1 - f.t / f.life;
    ctx.globalAlpha = a; ctx.fillStyle = f.color;
    if (f.kind === 'shard') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.beginPath(); ctx.moveTo(-f.size, -f.size * 0.5); ctx.lineTo(f.size, 0); ctx.lineTo(-f.size * 0.3, f.size * 0.7); ctx.closePath(); ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = '#1b1520'; ctx.stroke(); ctx.restore(); }
    else if (f.kind === 'spark') { A.star4(ctx, f.x, f.y, f.size * 1.6, f.color); }
    else { ctx.beginPath(); ctx.arc(f.x, f.y, f.size * a, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  /* 쪼개짐 원인 배지: 쪼갠 원석 → 쪼개진 원석(→ 작아진 돌) */
  for (let i = G.badges.length - 1; i >= 0; i--) {
    const q = G.badges[i]; q.t += dt; if (q.t >= q.life) { G.badges.splice(i, 1); continue; }
    const p = q.t / q.life, sc = p < 0.12 ? 0.5 + p / 0.12 * 0.5 : 1;
    ctx.save(); ctx.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1; ctx.translate(Math.max(48, Math.min(W - 48, q.x)), q.y); ctx.scale(sc, sc);
    const n = q.to >= 0 ? 3 : 2, w = n === 3 ? 92 : 58;
    ctx.fillStyle = 'rgba(27,21,32,0.86)'; ctx.beginPath(); ctx.roundRect(-w / 2, -14, w, 28, 14); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffb07a'; ctx.stroke();
    const xs = n === 3 ? [-30, 0, 30] : [-15, 15];
    A.gem(ctx, q.w, xs[0], 0, 9, K); A.gem(ctx, q.l, xs[1], 0, 9, K); A.drawCracks(ctx, xs[1], 0, 9, 1, 7);
    if (n === 3) A.gem(ctx, q.to, xs[2], 0, 7, K);
    ctx.fillStyle = '#ffcf9a';
    for (let j = 0; j < n - 1; j++) { const mx = (xs[j] + xs[j + 1]) / 2 + 1; ctx.beginPath(); ctx.moveTo(mx + 4, 0); ctx.lineTo(mx - 2, -4); ctx.lineTo(mx - 2, 4); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (let i = G.pops.length - 1; i >= 0; i--) {
    const p = G.pops[i]; p.t += dt; if (p.t >= p.life) { G.pops.splice(i, 1); continue; }
    const q = p.t / p.life, sc = q < 0.15 ? 0.6 + q / 0.15 * 0.5 : q < 0.25 ? 1.1 - (q - 0.15) : 1;
    ctx.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
    ctx.font = `800 ${p.size * sc}px P, "Apple SD Gothic Neo", sans-serif`;
    const y = p.y - q * 26;
    ctx.lineWidth = 4.2; ctx.strokeStyle = p.stroke; ctx.strokeText(p.text, p.x, y);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  /* 세공 순서 띠 */
  drawOrder(s);
  if (G.flash > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,248,230,${G.flash})`; ctx.fillRect(0, 0, cv.width, cv.height); G.flash = Math.max(0, G.flash - dt * 1.6); }
}
/* 지도: 열린 판 위 반짝 */
function drawMapFx() {
  if (scene !== 'select') return;
  const i = Math.min(STAGES.length, SV.open) - 1, [x, y] = A.MAP.node[i];
  const q = (tm % 1.6) / 1.6;
  if (q < 0.3) A.sparkle(ctx, x + 16, y - 18, 7 * Math.sin(q / 0.3 * Math.PI), 0.95);
}
function drawOrder(s) {
  const y = 626, x0 = 38, step = 28.4;
  const goalT = G.st.goals && G.st.goals[0] && G.st.goals[0].k === 'make' ? G.st.goals[0].t : G.st.goals && G.st.goals[0] && G.st.goals[0].k === 'taiji' ? 10 : -1;
  let maxT = -1; for (const b of s.orbs) if (b.t > maxT) maxT = b.t;
  ctx.fillStyle = 'rgba(40,26,18,0.82)'; ctx.beginPath(); ctx.roundRect(18, y - 14, 324, 28, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1b1520'; ctx.stroke();
  for (let t = 0; t <= 10; t++) {
    const x = x0 + t * step, r = 7 + t * 0.32;
    ctx.globalAlpha = t <= Math.max(maxT, 4) ? 1 : 0.4;
    A.gem(ctx, t, x, t === 10 ? y + 1.5 : y, t === 10 ? r * 0.9 : r, K);
    ctx.globalAlpha = 1;
    if (t === goalT) { ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,226,140,${0.7 + 0.3 * Math.sin(tm * 4)})`; ctx.lineWidth = 2; ctx.stroke(); }
    if (s.luck >= 0 && t < 10 && el(t) === s.luck) A.sparkle(ctx, x + r * 0.6, y - r * 0.7, 2.6, 1);
  }
}

/* ---------- 시작 ---------- */
$('#backBtn').onclick = () => { unlock(); sfx.tick(); showPause(); };
$('#hud').classList.add('h-' + HUD);
$('#cycBtn').onclick = () => { unlock(); sfx.tick(); if (G && !G.ended) showChart(); };
$('#helpBtn').onclick = () => { unlock(); sfx.tick(); showTutorial(() => {}); };
$('#sndBtn').onclick = () => { unlock(); setOn(!isOn()); SV.sound = isOn() ? 1 : 0; save(); renderSelect(); sfx.tick(); };
OADBM.setPause(on => { paused = on || !!ui.querySelector('.sheet.pause'); apause(on); });
document.addEventListener('visibilitychange', () => { if (document.hidden && scene === 'play' && G && !G.ended && !ui.querySelector('.sheet')) showPause(); });

resize();
showScreen('select');
const lv = +Q.get('lv');
if (Q.get('daily') === '1') startStage(0);
else if (lv >= 1 && lv <= STAGES.length) { if (lv > SV.open && Q.get('force') !== '1') SV.open = Math.max(SV.open, lv); startStage(lv); }
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => { A.clearArtCache(); drawIcons(); });
requestAnimationFrame(frame);

/* 시험 도구용(봇 · 사진) */
window.__oh = {
  get G() { return G; }, get scene() { return scene; }, SV, STAGES, startStage, showScreen, showCard, showResult, back, showTutorial, predictHit, CYC, CHART, HUD, toast, dropY, A,
  showLetter: n => showLetter(n, n === 0 ? dailyStage(new Date(), luckToday()) : STAGES[n - 1]),
  world: () => ({ ox, oy, k }),
  dropAt: x => { if (!G) return false; G.aim.x = x; const ok = G.sim.canDrop(); G.aim.want = 64; dropNow(); return ok; },
  fast: n => { if (!G) return; for (let i = 0; i < n && G.sim.state === 'play'; i++) { G.sim.step(); if (G.sim.events.length) handleEvents(G.sim.events); } },
};
