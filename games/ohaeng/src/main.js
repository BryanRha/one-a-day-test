/* 오늘의 오행 머지 — 화면 · 입력 · 연출 · 저장 (물리 · 규칙은 sim.js, 판 데이터는 stages.js)
   화면: 판 고르기(1~5 · 별 · 오늘의 판) → (새 장치면 그림 카드) → 판 → 결과(별 · 다시 · 다음 / 아깝다 · 기운 섞기)
   9:16 월드(360×640)를 화면에 맞춰 가운데 · 바탕은 화면 전체 · 물리는 고정 간격(1/120초)으로 따로 돎
   주소: ?lv=N(바로 그 판) · ?nocard=1 · ?daily=1 · ?luck=0~4(오늘의 행운 기운 — 셸이 넘김) · ?oadtest=1(가짜 지갑) */
import { Sim, W, H, DT, HOVER_Y, RAD, el, isBig, tierName, EL_NAME, beats } from './sim.js?v=0.99.152';
import { STAGES, dailyStage, dayElement, dayKey, JARS } from './stages.js?v=0.99.152';
import * as A from './art.js?v=0.99.152';
import { sfx, unlock, setOn, isOn, pause as apause } from './audio.js?v=0.99.152';
import { OADBM } from './bmflow.js?v=0.99.152';

const Q = new URLSearchParams(location.search);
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
  document.documentElement.style.setProperty('--u', k + 'px');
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
const petals = [];
for (let i = 0; i < 14; i++) petals.push({ x: Math.random() * W, y: Math.random() * H, s: 2 + Math.random() * 2.5, v: 8 + Math.random() * 10, ph: Math.random() * 6 });

function luckToday() {
  const q = Q.get('luck');
  if (q != null && /^[0-4]$/.test(q)) return +q;
  if (window.OAD_LUCK != null && window.OAD_LUCK >= 0 && window.OAD_LUCK <= 4) return window.OAD_LUCK | 0;
  return dayElement(new Date());
}

/* ---------- 판 시작 ---------- */
function goalText(g) {
  if (g.k === 'make') return `${tierName(g.t)} ${g.n}개 만들기`;
  if (g.k === 'break') return `상극 깨뜨림 ${g.n}번`;
  if (g.k === 'score') return `점수 ${g.n}`;
  if (g.k === 'free') return `얼음 ${g.n}개 풀기`;
  if (g.k === 'taiji') return `태극 ${g.n}개 만들기`;
  return '';
}
function goalLeft(g) {
  const r = g.n - g.have;
  if (g.k === 'make') return `${tierName(g.t)} ${r}개`;
  if (g.k === 'break') return `깨뜨림 ${r}번`;
  if (g.k === 'score') return `점수 ${r}`;
  if (g.k === 'free') return `얼음 ${r}개`;
  if (g.k === 'taiji') return `태극 ${r}개`;
  return '';
}

function startStage(n, opt = {}) {
  closeSheets();
  const st = n === 0 ? dailyStage(new Date(), luckToday()) : STAGES[n - 1];
  const card = st.card;
  if (card && !SV.seen[card] && !opt.skipCard && Q.get('nocard') !== '1') { showCard(card, () => { SV.seen[card] = 1; save(); startStage(n, { skipCard: 1 }); }); return; }
  const sim = new Sim(st);
  G = { n, st, sim, aimX: 180, aimV: 0, acc: 0, fx: [], pops: [], rings: [], shake: 0, flash: 0, vis: new Map(), ended: 0, mixUsed: 0, endAt: 0, keys: {}, pending: 0, warnT: 0, t0: performance.now(), lastDropStep: -999, appear: 1 };
  scene = 'play'; paused = false;
  buildLayers(st.daily ? 0 : n, st.jarShape, st.extraSegs);
  renderHUD();
  showScreen('play');
  SV.plays++; save();
  OADBM.track('stage_start', { n, daily: st.daily ? 1 : 0 });
  if (st.tip) toast(st.tip, 3200);
  if (st.daily) toast(`오늘의 행운 기운 · ${EL_NAME[st.luck]} — 합치면 점수 2배`, 3200);
}

/* ---------- 화면 전환 ---------- */
function showScreen(s) {
  scene = s;
  $('#select').classList.toggle('on', s === 'select');
  $('#hud').classList.toggle('on', s === 'play');
  if (s === 'select') { G = null; buildLayers(1, null); renderSelect(); }
}

/* ---------- 판 고르기 ---------- */
function stageIcon(st) {
  const g = st.goals[0];
  return g.k === 'make' ? g.t : g.k === 'break' ? 8 : g.k === 'score' ? 4 : g.k === 'free' ? 2 : 10;
}
function renderSelect() {
  const list = $('#stages');
  list.innerHTML = '';
  STAGES.forEach((st, i) => {
    const n = i + 1, open = n <= SV.open, stars = SV.stars[n] || 0;
    const b = document.createElement('button');
    b.className = 'stg' + (open ? '' : ' lock') + (st.boss ? ' boss' : '') + (n === SV.open && !SV.stars[n] ? ' now' : '');
    b.style.setProperty('--x', [0, 1, 0, -1, 0][i]);
    b.innerHTML = `<canvas class="ic" data-t="${stageIcon(st)}" width="80" height="80"></canvas><span class="num">${n}</span><span class="nm">${st.name}</span><span class="gl">${goalText(st.goals[0])}</span><span class="st">${[0, 1, 2].map(j => `<i class="${j < stars ? 'on' : ''}"></i>`).join('')}</span>${open ? '' : '<span class="lk">잠김</span>'}`;
    b.onclick = () => { unlock(); sfx.tick(); if (!open) { toast('앞 판을 깨면 열려요', 1600); return; } startStage(n); };
    list.appendChild(b);
  });
  const lk = luckToday();
  const d = $('#dailyBtn');
  const best = SV.daily.day === dayKey() ? SV.daily.best : 0;
  d.innerHTML = `<canvas class="ic" data-t="${lk * 2 + 1}" width="80" height="80"></canvas><span class="dt">오늘의 판</span><span class="ds">행운 기운 <b>${EL_NAME[lk]}</b> · 합치면 점수 2배</span><span class="db">${best ? '오늘 최고 ' + best.toLocaleString('ko-KR') : '끝없이 쌓는 점수 판'}</span>`;
  d.onclick = () => { unlock(); sfx.tick(); startStage(0); };
  $('#sndBtn').textContent = isOn() ? '소리 켬' : '소리 끔';
  drawIcons();
}
function drawIcons() {
  for (const c of ui.querySelectorAll('canvas.ic')) {
    const t = +c.dataset.t, s = Math.round((c.clientWidth || 40) * dpr);
    if (!s) continue;
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.clearRect(0, 0, s, s);
    const spr = A.orbSprite(t, s * 0.42);
    A.drawSprite(g, spr, s / 2, s / 2, s * 0.42);
    if (c.dataset.ice) A.drawIce(g, s / 2, s / 2, s * 0.42, 0);
  }
}

/* ---------- HUD ---------- */
function renderHUD() {
  if (!G) return;
  const s = G.sim, st = G.st;
  const gl = $('#goal');
  if (st.daily) {
    gl.innerHTML = `<canvas class="ic" data-t="${st.luck * 2 + 1}"></canvas><div><b>오늘의 판</b><span>행운 ${EL_NAME[st.luck]} ×2 · 최고 ${(SV.daily.day === dayKey() ? SV.daily.best : 0).toLocaleString('ko-KR')}</span></div>`;
  } else {
    const gs = s.goals();
    gl.innerHTML = gs.map(g => `<canvas class="ic" data-t="${g.k === 'make' ? g.t : g.k === 'break' ? 8 : g.k === 'score' ? 4 : g.k === 'free' ? 2 : 10}" ${g.k === 'free' ? 'data-ice="1"' : ''}></canvas><div><b>${goalText(g)}</b><span class="cnt" id="gc">${g.k === 'score' ? g.have.toLocaleString('ko-KR') : g.have} / ${g.k === 'score' ? g.n.toLocaleString('ko-KR') : g.n}</span></div>`).join('');
  }
  $('#nextBox').innerHTML = `<span>다음</span><canvas class="ic" data-t="${s.next}"></canvas>`;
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
  if (nextChanged) { $('#nextBox').innerHTML = `<span>다음</span><canvas class="ic" data-t="${s.next}"></canvas>`; drawIcons(); }
}

/* ---------- 입력 ---------- */
function toWorld(e) { return [(e.clientX - ox) / k, (e.clientY - oy) / k]; }
let ptr = null;
cv.addEventListener('pointerdown', e => {
  unlock();
  if (scene !== 'play' || !G || paused || G.ended) return;
  const [x, y] = toWorld(e);
  if (y < 64) return;
  ptr = e.pointerId; G.aimX = x; G.aiming = 1;
  try { cv.setPointerCapture(e.pointerId); } catch (er) { /* */ }
});
cv.addEventListener('pointermove', e => {
  if (!G || scene !== 'play') return;
  const [x] = toWorld(e);
  if (ptr === e.pointerId || e.pointerType === 'mouse') G.aimX = x;
});
const release = e => {
  if (ptr !== e.pointerId) return;
  ptr = null;
  if (!G || paused || G.ended) return;
  G.aiming = 0;
  if (e.type === 'pointercancel') return;
  doDrop();
};
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', release);
function doDrop() {
  const s = G.sim;
  if (s.canDrop()) { s.drop(G.aimX); G.lastDropStep = s.step_; G.appear = 0; G.pending = 0; }
  else if (s.state === 'play' && s.dropsLeft > 0) G.pending = 30;
}
addEventListener('keydown', e => {
  if (scene !== 'play' || !G) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') G.keys.l = 1;
  else if (e.key === 'ArrowRight' || e.key === 'd') G.keys.r = 1;
  else if ((e.key === ' ' || e.key === 'Enter') && !paused && !G.ended) { e.preventDefault(); unlock(); doDrop(); }
  else if (e.key === 'Escape') back();
});
addEventListener('keyup', e => { if (!G) return; if (e.key === 'ArrowLeft' || e.key === 'a') G.keys.l = 0; if (e.key === 'ArrowRight' || e.key === 'd') G.keys.r = 0; });

/* ---------- 사건 → 연출 ---------- */
function visOf(id) { let v = G.vis.get(id); if (!v) { v = { sq: 0, blink: 0, nb: 2 + Math.random() * 4, pop: 0 }; G.vis.set(id, v); } return v; }
function pop(text, x, y, opt = {}) { G.pops.push({ text, x, y, t: 0, life: opt.life || 1.1, size: opt.size || 16, color: opt.color || '#fff6e2', stroke: opt.stroke || 'rgba(60,30,30,0.75)' }); }
function burst(x, y, color, n, sp, size, kind) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.8);
    G.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.3, life: 0.5 + Math.random() * 0.5, t: 0, color, size: size * (0.6 + Math.random() * 0.8), kind: kind || 'dot', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
  }
}
function handleEvents(evs) {
  for (const e of evs) {
    if (e.k === 'drop') sfx.drop(e.t);
    else if (e.k === 'land') { const v = visOf(e.id); v.sq = Math.min(0.22, e.v / 3200); sfx.land(e.v, e.t); }
    else if (e.k === 'merge') {
      const r = RAD[e.t], col = A.EL_COLOR[el(e.t)];
      visOf(e.id).pop = 1;
      burst(e.x, e.y, col, 8 + e.t, 80 + e.t * 12, 2.2 + e.t * 0.25);
      burst(e.x, e.y, '#fff1c8', 4 + (e.t >> 1), 60 + e.t * 10, 1.6, 'spark');
      G.rings.push({ x: e.x, y: e.y, r: r * 0.6, R: r * 1.7, t: 0, life: 0.45, color: col });
      sfx.merge(e.t, e.combo);
      const big = e.t >= 4;
      if (e.lucky) pop(`행운 ${EL_NAME[el(e.t)]} ×2`, e.x, e.y - r - 6, { size: 15, color: '#ffe7a8' });
      else if (e.combo >= 2) pop(`연속 상생 ${e.combo}`, e.x, e.y - r - 4, { size: 13 + Math.min(e.combo, 5), color: '#fff0c8' });
      else if (big || e.t >= 2) pop('상생!', e.x, e.y - r - 4, { size: big ? 18 : 14 });
      if (e.t >= 6) G.shake = Math.max(G.shake, 2 + (e.t - 6));
      if (G.n && G.st.goals.some(g => g.k === 'make' && g.t === e.t)) pop(`${tierName(e.t)} 완성`, e.x, e.y + 8, { size: 13, color: '#ffe3b0' });
    } else if (e.k === 'break') {
      const col = A.EL_COLOR[el(e.t)];
      burst(e.lx, e.ly, col, 12, 160, 3.2, 'shard');
      burst(e.x, e.y, '#ffffff', 6, 120, 1.8, 'spark');
      G.rings.push({ x: e.x, y: e.y, r: 4, R: 34, t: 0, life: 0.3, color: '#fff3e6' });
      G.flash = Math.max(G.flash, 0.18);
      pop('깨뜨림!', e.x, e.y - 10, { size: 17, color: '#ffcfb8', stroke: 'rgba(90,25,20,0.85)' });
      G.shake = Math.max(G.shake, 3.5);
      sfx.brk(e.t);
      if (e.to >= 0) visOf(e.id).sq = 0.18;
    } else if (e.k === 'free') {
      burst(e.x, e.y, '#dff0fb', 14, 140, 3, 'shard');
      pop('얼음 풀림!', e.x, e.y - 18, { size: 15, color: '#e4f4ff', stroke: 'rgba(30,60,90,0.8)' });
      sfx.free();
    } else if (e.k === 'taiji') {
      G.flash = 0.6; G.shake = 8;
      burst(e.x, e.y, '#f6e2a8', 40, 260, 3.4, 'spark');
      burst(e.x, e.y, '#ffffff', 20, 200, 2.4, 'dot');
      G.rings.push({ x: e.x, y: e.y, r: 20, R: 200, t: 0, life: 0.9, color: '#f6e2a8' });
      pop('태극!', e.x, e.y - 30, { size: 34, life: 1.8, color: '#fff2c4', stroke: 'rgba(70,50,20,0.9)' });
      sfx.taiji();
    } else if (e.k === 'clear') {
      if (e.x != null) { burst(e.x, e.y, A.EL_COLOR[el(e.t)], 6, 90, 2.2); continue; }
    } else if (e.k === 'taijiGone') {
      if (e.n) pop(`작은 정령 ${e.n}개 정리`, e.x, e.y, { size: 15, color: '#fff2c4' });
      G.rings.push({ x: e.x, y: e.y, r: 30, R: 120, t: 0, life: 0.6, color: '#fff2c4' });
    } else if (e.k === 'mixout') burst(e.x, e.y, '#e9ddff', 8, 110, 2.4, 'spark');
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
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}

let offerTimer = 0;
function showResult(r) {
  const s = G.sim, st = G.st;
  clearInterval(offerTimer);
  if (r.daily) {
    const d = sheet(`<h2>${r.nb ? '오늘 최고 기록!' : '수고했어요'}</h2>
      <p class="big">${s.score.toLocaleString('ko-KR')}<small>점</small></p>
      <p class="sub">오늘 최고 ${SV.daily.best.toLocaleString('ko-KR')} · 떨어뜨린 정령 ${s.drops}개</p>
      <p class="sub">행운 기운 ${EL_NAME[st.luck]} — 내일은 다른 기운이 와요</p>
      <div class="btns"><button class="b main" id="rAgain">한 판 더</button><button class="b" id="rSel">판 고르기</button></div>`, 'result');
    d.querySelector('#rAgain').onclick = () => { sfx.tick(); startStage(0); };
    d.querySelector('#rSel').onclick = () => { sfx.tick(); closeSheets(); showScreen('select'); };
    addOffer(d, s);
    return;
  }
  if (r.win) {
    const last = G.n >= STAGES.length;
    const praise = r.stars === 3 ? '완벽해요!' : r.stars === 2 ? '아주 좋아요!' : '해냈어요!';
    const d = sheet(`<h2>${praise}</h2>
      <div class="stars">${[0, 1, 2].map(i => `<i class="${i < r.stars ? 'on' : ''}" style="--d:${i}"></i>`).join('')}</div>
      <p class="sub">${G.n}판 · ${st.name}</p>
      <p class="sub">남은 정령 ${s.dropsLeft}개 · 점수 ${s.score.toLocaleString('ko-KR')}</p>
      ${r.stars < 3 ? `<p class="hint">★3: 정령 ${st.stars[0]}개 이상 남기고 깨기</p>` : ''}
      <div class="btns"><button class="b main" id="rNext">${last ? '오늘의 판' : '다음 판'}</button><button class="b" id="rAgain">다시</button><button class="b" id="rSel">판 고르기</button></div>`, 'result win');
    [0, 1, 2].forEach(i => { if (i < r.stars) setTimeout(() => sfx.star(i), 350 + i * 260); });
    d.querySelector('#rNext').onclick = async () => { sfx.tick(); await OADBM.afterRound(); startStage(last ? 0 : G.n + 1); };
    d.querySelector('#rAgain').onclick = async () => { sfx.tick(); await OADBM.afterRound(); startStage(G.n, { skipCard: 1 }); };
    d.querySelector('#rSel').onclick = async () => { sfx.tick(); await OADBM.afterRound(); closeSheets(); showScreen('select'); };
    return;
  }
  const prog = s.progress();
  const near = prog >= 0.6;
  const left = s.goals().filter(g => g.have < g.n).map(goalLeft).join(' · ');
  const d = sheet(`<h2>${near ? '아깝다!' : '괜찮아요, 한 번 더'}</h2>
    <p class="sub">${s.why === 'over' ? '정령이 점선 위로 넘쳤어요' : '정령을 다 떨어뜨렸어요'}</p>
    <div class="prog"><i style="width:${Math.round(prog * 100)}%"></i></div>
    <p class="left">${near ? '거의 다 왔어요 — ' : ''}남은 목표: <b>${left}</b></p>
    <div class="btns"><button class="b main" id="rAgain">다시</button><button class="b" id="rSel">판 고르기</button></div>`, 'result fail');
  d.querySelector('#rAgain').onclick = () => { sfx.tick(); startStage(G.n, { skipCard: 1 }); };
  d.querySelector('#rSel').onclick = () => { sfx.tick(); closeSheets(); showScreen('select'); };
  if (prog >= 0.5) addOffer(d, s);
}

/* 이어하기 '기운 섞기' — 아까운 순간에만 · 처음 3판 X · 판당 2번(20 → 40) · 광고 1회로도 · 원어데이 밖이면 안 보임 */
function addOffer(d, s) {
  if (!OADBM.ok || G.mixUsed >= 2 || SV.plays <= 3) return;
  if (G.st.daily && s.score < 200) return;
  const sku = G.mixUsed ? 'continue2' : 'continue';
  const price = OADBM.price(sku);
  const ad = OADBM.adReady();
  if (!price && !ad) return;
  const box = document.createElement('div');
  box.className = 'offer';
  box.innerHTML = `<p>기운을 섞으면 위쪽 작은 정령이 걷히고 이어서 할 수 있어요${s.dropsLeft <= 0 ? ' (+정령 5개)' : ''}</p>
    <div class="obtns">${ad ? '<button class="b ad" id="oAd">광고 보고 기운 섞기</button>' : ''}${price ? `<button class="b gold" id="oGold">🪙 ${price} 기운 섞기</button>` : ''}</div><div class="bar"><i></i></div>`;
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
    toast('기운을 섞었어요 — 이어서 해요', 1600);
  };
  const a = box.querySelector('#oAd'), g = box.querySelector('#oGold');
  if (a) a.onclick = () => take('ad');
  if (g) g.onclick = () => take('gold');
}

function showPause() {
  if (!G || G.ended) return;
  const d = sheet(`<h2>잠시 멈춤</h2><p class="sub">${G.st.daily ? '오늘의 판' : G.n + '판 · ' + G.st.name}</p>
    <div class="btns col"><button class="b main" id="pGo">계속</button><button class="b" id="pAgain">처음부터</button><button class="b" id="pSel">판 고르기</button><button class="b" id="pSnd">${isOn() ? '소리 끄기' : '소리 켜기'}</button></div>`, 'pause');
  paused = true;
  d.querySelector('#pGo').onclick = () => { sfx.tick(); closeSheets(); };
  d.querySelector('#pAgain').onclick = () => { sfx.tick(); startStage(G.n, { skipCard: 1 }); };
  d.querySelector('#pSel').onclick = () => { sfx.tick(); closeSheets(); showScreen('select'); };
  d.querySelector('#pSnd').onclick = e => { setOn(!isOn()); SV.sound = isOn() ? 1 : 0; save(); e.target.textContent = isOn() ? '소리 끄기' : '소리 켜기'; sfx.tick(); };
}

/* ---------- 새 장치 그림 카드 ---------- */
const CARDS = {
  basic: { title: '정령 합치기', lines: ['화면을 끌어 자리를 고르고, 손을 떼면 정령이 떨어져요', '같은 정령 둘이 닿으면 다음 정령이 돼요', '점선 위로 2초 넘게 넘치면 끝나요'] },
  clash: { title: '상극 — 깨뜨리기', lines: ['이기는 기운이 세게 부딪히면 진 쪽이 한 단계 작아져요', '작은 정령은 깨져서 사라져요', '수 → 화 → 금 → 목 → 토 → 수'] },
  funnel: { title: '깔때기 병', lines: ['위는 넓고 목 아래는 좁은 병이에요', '큰 정령은 깔때기에서 합쳐 자리를 아껴요', '이번 판은 점수를 모아요'] },
  ice: { title: '돌과 얼음', lines: ['얼음에 갇힌 정령은 움직이지도 합쳐지지도 않아요', '바로 옆에서 정령을 합치면 얼음이 깨져요', '돌은 깨지지 않아요 — 비켜서 쌓아요'] },
  divider: { title: '칸막이와 태극', lines: ['병 가운데 칸막이가 있어요 — 얼음에 물(큰)이 갇혀 있어요', '얼음 위에서 정령을 합치면 풀려서 떨어져요', '물(큰) 둘이 닿으면 태극! 작은 정령을 데리고 사라져요', '흙(토)은 물을 깨뜨려요 — 물 위엔 조심'] },
};
function showCard(id, done) {
  const c = CARDS[id];
  const d = sheet(`<p class="tag">새로 나와요</p><h2>${c.title}</h2><canvas class="pic" width="560" height="300"></canvas>
    <ul>${c.lines.map(l => `<li>${l}</li>`).join('')}</ul><div class="btns"><button class="b main" id="cGo">시작</button></div>`, 'card');
  sfx.card();
  paintCard(d.querySelector('canvas.pic'), id);
  d.querySelector('#cGo').onclick = () => { unlock(); sfx.tick(); closeSheets(); done(); };
  d._done = done;
}
function paintCard(c, id) {
  const r = c.getBoundingClientRect();
  c.width = Math.round(r.width * dpr) || 560; c.height = Math.round(r.height * dpr) || 300;
  const g = c.getContext('2d'), s = c.width / 280;
  g.setTransform(s, 0, 0, s, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, 150); bg.addColorStop(0, '#3e5a54'); bg.addColorStop(1, '#2b403c');
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, 280, 150, 14); g.fill();
  const orb = (t, x, y, r) => A.drawSprite(g, A.orbSprite(t, r * s), x, y, r);
  const arrow = (x1, y1, x2, y2, col = 'rgba(255,240,215,0.85)') => {
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.beginPath(); g.moveTo(x2 + Math.cos(a) * 3, y2 + Math.sin(a) * 3); g.lineTo(x2 + Math.cos(a + 2.4) * 8, y2 + Math.sin(a + 2.4) * 8); g.lineTo(x2 + Math.cos(a - 2.4) * 8, y2 + Math.sin(a - 2.4) * 8); g.closePath(); g.fill();
  };
  const label = (t, x, y, size = 11, col = '#f5ecd8') => { g.fillStyle = col; g.font = `800 ${size}px P, "Apple SD Gothic Neo", sans-serif`; g.textAlign = 'center'; g.fillText(t, x, y); };
  if (id === 'basic') {
    orb(0, 30, 58, 15); label('+', 56, 62, 15); orb(0, 82, 58, 15); arrow(104, 58, 122, 58); orb(1, 146, 58, 20);
    label('목(작) 둘 → 목(큰)', 88, 94);
    label('끌어서 고르기', 236, 20, 10, 'rgba(245,236,216,0.8)');
    g.strokeStyle = 'rgba(255,240,215,0.6)'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(236, 50); g.lineTo(236, 92); g.stroke(); g.setLineDash([]);
    orb(2, 236, 38, 11); arrow(220, 38, 204, 38); arrow(252, 38, 268, 38);
    label('상생 순서 →', 50, 112, 9.5, 'rgba(245,236,216,0.7)');
    for (let t = 0; t <= 10; t++) orb(t, 22 + t * 23.6, 130, 8 + Math.min(t, 10) * 0.25);
  } else if (id === 'clash') {
    orb(8, 60, 36, 24); arrow(60, 66, 60, 84); orb(3, 60, 112, 22);
    g.strokeStyle = '#fff3e6'; g.lineWidth = 2; g.beginPath(); g.moveTo(48, 96); g.lineTo(56, 104); g.lineTo(50, 110); g.moveTo(70, 98); g.lineTo(64, 106); g.stroke();
    arrow(92, 112, 116, 112); orb(2, 140, 112, 17); label('화(큰) → 화(작)', 100, 146, 10);
    /* 상극 별 */
    const cx = 220, cy = 72, R = 46;
    const P = i => [cx + Math.cos(-Math.PI / 2 + i * Math.PI * 0.4) * R, cy + Math.sin(-Math.PI / 2 + i * Math.PI * 0.4) * R];
    for (let i = 0; i < 5; i++) { const [x1, y1] = P(i), [x2, y2] = P((i + 2) % 5); arrow(x1 + (x2 - x1) * 0.2, y1 + (y2 - y1) * 0.2, x1 + (x2 - x1) * 0.72, y1 + (y2 - y1) * 0.72, 'rgba(255,175,150,0.9)'); }
    for (let i = 0; i < 5; i++) { const [x, y] = P(i); orb(i * 2, x, y, 12); }
  } else if (id === 'funnel') {
    g.save(); g.translate(70, 6); g.scale(0.38, 0.38); g.translate(-30, -190);
    const J = JARS.funnel; g.beginPath(); J.poly.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = 9; g.strokeStyle = '#8fbcaa'; g.stroke(); g.restore();
    orb(4, 136, 48, 12); orb(4, 160, 50, 12); orb(1, 140, 114, 7); orb(0, 152, 124, 6); orb(2, 132, 128, 8);
    label('여기서 합치기', 222, 52, 11); arrow(196, 50, 178, 50);
    label('좁은 목', 222, 100, 11); arrow(200, 96, 170, 92);
  } else if (id === 'ice') {
    orb(2, 70, 70, 26); A.drawIce(g, 70, 70, 26, 0.5);
    orb(1, 30, 118, 14); label('+', 54, 122, 14); orb(1, 78, 118, 14); arrow(100, 104, 92, 92);
    label('옆에서 합치면 풀려요', 72, 146, 10);
    orb(-1, 200, 72, 24); label('돌은 그대로', 200, 120, 11);
  } else if (id === 'divider') {
    g.fillStyle = '#6e9a8a'; g.beginPath(); g.roundRect(118, 92, 8, 58, 4); g.fill();
    orb(9, 166, 112, 34); orb(9, 104, 40, 30); A.drawIce(g, 104, 40, 30, 0.4);
    orb(1, 62, 18, 9); label('+', 62, 40, 11); orb(1, 62, 58, 9);
    arrow(122, 74, 140, 86);
    arrow(212, 100, 232, 82); orb(10, 252, 58, 22);
    label('물(큰) + 물(큰) = 태극', 204, 18, 11);
  }
}

/* ---------- 뒤로가기 ---------- */
function back() {
  const sh = ui.querySelector('.sheet');
  if (sh) {
    if (sh.classList.contains('card')) { closeSheets(); showScreen('select'); return true; }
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
    if (G.keys.l) G.aimX -= 220 * dt; if (G.keys.r) G.aimX += 220 * dt;
    G.acc += dt;
    let n = 0;
    while (G.acc >= DT && n < 12) {
      if (s.state === 'play') { s.step(); if (s.events.length) handleEvents(s.events); }
      if (G.pending > 0) { G.pending--; if (s.canDrop()) doDrop(); }
      G.acc -= DT; n++;
    }
    if (n === 12) G.acc = 0;
    if (s.cur != null && G.appear < 1) G.appear = Math.min(1, G.appear + dt * 6);
    updateHUD();
  }
  draw(dt);
}

function draw(dt) {
  if (!bgLayer) buildLayers(1, null);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgLayer, 0, 0);
  ctx.setTransform(K, 0, 0, K, ox * dpr, oy * dpr);
  /* 떨어지는 꽃잎 */
  for (const p of petals) {
    p.y += p.v * dt; p.x += Math.sin(tm * 0.8 + p.ph) * 10 * dt + 4 * dt;
    if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; }
    if (p.x > W + 20) p.x = -20;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(tm + p.ph); ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#f4dbe2'; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  if (scene !== 'play' || !G) return;
  const s = G.sim, J = s.jar;
  let sx = 0, sy = 0;
  if (G.shake > 0) { sx = (Math.random() - 0.5) * G.shake; sy = (Math.random() - 0.5) * G.shake; G.shake = Math.max(0, G.shake - dt * 30); }
  ctx.save(); ctx.translate(sx, sy);
  /* 넘침 점선 */
  const warn = s.overT > 0 ? Math.min(1, s.overT / 120) : 0;
  ctx.setLineDash([7, 6]); ctx.lineWidth = 1.6;
  ctx.strokeStyle = warn ? `rgba(255,${150 - warn * 60},${130 - warn * 60},${0.6 + 0.4 * Math.abs(Math.sin(tm * 8))})` : 'rgba(255,244,222,0.55)';
  ctx.beginPath(); ctx.moveTo(J.mouthL + 4, J.line); ctx.lineTo(J.mouthR - 4, J.line); ctx.stroke(); ctx.setLineDash([]);
  if (warn) { G.warnT -= dt; if (G.warnT <= 0) { sfx.warn(); G.warnT = 0.7; } }
  /* 구슬 */
  for (const b of s.orbs) {
    const v = b.t >= 0 ? visOf(b.id) : null;
    let sxx = 1, syy = 1;
    if (v) {
      v.blink -= dt; v.nb -= dt; if (v.nb <= 0) { v.blink = 0.13; v.nb = 2.5 + Math.random() * 4.5; }
      const br = Math.sin(tm * 2.2 + b.id) * 0.012;
      sxx = 1 + v.sq - br; syy = 1 - v.sq + br;
      v.sq *= Math.pow(0.0005, dt);
      if (v.pop > 0) { const p = v.pop; sxx += p * 0.12; syy += p * 0.12; v.pop = Math.max(0, p - dt * 5); }
    }
    const R = b.R;
    const spr = A.orbSprite(b.t, R * K, v && v.blink > 0);
    const rr = b.r;
    A.drawSprite(ctx, spr, b.x, b.y, rr, sxx, syy);
    if (b.ice) A.drawIce(ctx, b.x, b.y, rr, tm);
    if (b.t === 10) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gl = ctx.createRadialGradient(b.x, b.y, rr * 0.6, b.x, b.y, rr * 1.6); gl.addColorStop(0, `rgba(255,230,170,${0.25 + 0.15 * Math.sin(tm * 6)})`); gl.addColorStop(1, 'rgba(255,230,170,0)'); ctx.fillStyle = gl; ctx.fillRect(b.x - rr * 1.6, b.y - rr * 1.6, rr * 3.2, rr * 3.2); ctx.restore(); }
    if (s.luck >= 0 && b.t >= 0 && b.t < 10 && el(b.t) === s.luck) { ctx.save(); ctx.globalAlpha = 0.5 + 0.3 * Math.sin(tm * 3 + b.id); ctx.fillStyle = '#fff3c8'; const a = tm * 1.5 + b.id; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * rr * 0.75, b.y + Math.sin(a) * rr * 0.75, 1.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  }
  if (fgLayer) { ctx.restore(); ctx.save(); ctx.setTransform(1, 0, 0, 1, sx * K, sy * K); ctx.drawImage(fgLayer, 0, 0); ctx.restore(); ctx.save(); ctx.setTransform(K, 0, 0, K, ox * dpr + sx * K, oy * dpr + sy * K); }
  /* 조준선 · 떠 있는 구슬 */
  if (s.cur != null && s.state === 'play' && !G.ended) {
    const r = RAD[s.cur], x = s.clampX(G.aimX), y0 = HOVER_Y;
    const ay = s.aimY(x, r);
    ctx.strokeStyle = 'rgba(255,246,228,0.7)'; ctx.lineWidth = 1.6; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y0 + r + 4); ctx.lineTo(x, ay); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.ellipse(x, ay + r * 0.2, r * 0.6, r * 0.14, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,246,228,0.18)'; ctx.fill();
    const ap = G.appear, e = 1 - Math.pow(1 - ap, 3);
    const bob = Math.sin(tm * 3) * 1.2;
    A.drawSprite(ctx, A.orbSprite(s.cur, r * K), x, y0 + bob - (1 - e) * 8, r * (0.4 + 0.6 * e));
    /* 상극 안내: 지금 정령이 이길 수 있는 정령이 병에 있으면 그 정령에 옅은 표시 */
    const tgt = beats(el(s.cur));
    for (const b of s.orbs) if (b.t >= 0 && b.t < 10 && !b.ice && el(b.t) === tgt && G.n === 2) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,170,140,${0.35 + 0.25 * Math.sin(tm * 5)})`; ctx.lineWidth = 1.5; ctx.stroke(); }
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
    if (f.kind === 'shard') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.beginPath(); ctx.moveTo(-f.size, -f.size * 0.4); ctx.lineTo(f.size, 0); ctx.lineTo(-f.size * 0.3, f.size * 0.6); ctx.closePath(); ctx.fill(); ctx.restore(); }
    else if (f.kind === 'spark') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.fillRect(-f.size * 1.6, -0.5, f.size * 3.2, 1); ctx.fillRect(-0.5, -f.size * 1.6, 1, f.size * 3.2); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(f.x, f.y, f.size * a, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  for (let i = G.pops.length - 1; i >= 0; i--) {
    const p = G.pops[i]; p.t += dt; if (p.t >= p.life) { G.pops.splice(i, 1); continue; }
    const q = p.t / p.life, sc = q < 0.15 ? 0.6 + q / 0.15 * 0.5 : q < 0.25 ? 1.1 - (q - 0.15) : 1;
    ctx.globalAlpha = q > 0.7 ? (1 - q) / 0.3 : 1;
    ctx.font = `800 ${p.size * sc}px P, "Apple SD Gothic Neo", sans-serif`;
    const y = p.y - q * 26;
    ctx.lineWidth = 3.4; ctx.strokeStyle = p.stroke; ctx.strokeText(p.text, p.x, y);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  /* 오행 순환 고리 · 상생 순서 띠 */
  A.drawCycle(ctx, 40, 108, 22, s.cur, tm);
  drawOrder(s);
  if (G.flash > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(255,248,230,${G.flash})`; ctx.fillRect(0, 0, cv.width, cv.height); G.flash = Math.max(0, G.flash - dt * 1.6); }
}
function drawOrder(s) {
  const y = 626, x0 = 38, step = 28.4;
  const goalT = G.st.goals && G.st.goals[0] && G.st.goals[0].k === 'make' ? G.st.goals[0].t : G.st.goals && G.st.goals[0] && G.st.goals[0].k === 'taiji' ? 10 : -1;
  let maxT = -1; for (const b of s.orbs) if (b.t > maxT) maxT = b.t;
  ctx.fillStyle = 'rgba(20,16,24,0.38)'; ctx.beginPath(); ctx.roundRect(18, y - 13, 324, 26, 13); ctx.fill();
  for (let t = 0; t <= 10; t++) {
    const x = x0 + t * step, r = 7 + t * 0.32;
    ctx.globalAlpha = t <= Math.max(maxT, 4) ? 1 : 0.42;
    A.drawSprite(ctx, A.orbSprite(t, r * K), x, y, r);
    ctx.globalAlpha = 1;
    if (t === goalT) { ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,226,160,${0.7 + 0.3 * Math.sin(tm * 4)})`; ctx.lineWidth = 1.8; ctx.stroke(); }
    if (s.luck >= 0 && t < 10 && el(t) === s.luck) { ctx.beginPath(); ctx.arc(x, y - r - 3.5, 1.6, 0, Math.PI * 2); ctx.fillStyle = '#ffe7a8'; ctx.fill(); }
  }
}

/* ---------- 시작 ---------- */
$('#backBtn').onclick = () => { unlock(); sfx.tick(); showPause(); };
$('#sndBtn').onclick = () => { unlock(); setOn(!isOn()); SV.sound = isOn() ? 1 : 0; save(); renderSelect(); sfx.tick(); };
OADBM.setPause(on => { paused = on || !!ui.querySelector('.sheet.pause'); apause(on); });
addEventListener('message', e => { if (e.data && e.data.type === 'oad:luck' && e.data.el >= 0 && e.data.el <= 4) { window.OAD_LUCK = e.data.el | 0; if (scene === 'select') renderSelect(); } });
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
  get G() { return G; }, get scene() { return scene; }, SV, STAGES, startStage, showScreen, showCard, showResult, back,
  world: () => ({ ox, oy, k }),
  dropAt: x => { if (!G) return false; G.aimX = x; const ok = G.sim.canDrop(); doDrop(); return ok; },
  fast: n => { if (!G) return; for (let i = 0; i < n && G.sim.state === 'play'; i++) { G.sim.step(); if (G.sim.events.length) handleEvents(G.sim.events); } },
};
