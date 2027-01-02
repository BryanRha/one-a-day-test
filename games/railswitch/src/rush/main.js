/* 스위치맨 · 신주쿠 러시(시험판 2027-01-01) — 화면 · 손 · 소리
   ① 큰 열차가 스치는 순간 화면이 다가가고 잠깐 느려짐 ② 스침 이어 가기 배수 ③ 웨이브 사이 셋 중 하나
   판정은 sim.js 만 한다. 그리는 자리 = 판정하는 자리(열차 꼬리와 코 사이 틈이 그대로 보임) */
import { startSfx, setMuted } from '../../lib/gamekit/sfx/plinkfx/kit.js?v=48dfb07a04';
import { DEST, SHAPE, shapePath } from '../art/board_art.js?v=48dfb07a04';
import { EMU, loadEmu, carSpots, drawEmu } from '../art/emu.js?v=48dfb07a04';
import * as S4 from '../art/sound4.js?v=48dfb07a04';
import { makeTrack, at, Run, Forecast, WAVES, DT, LEN, WID, CELL, CELLS, SHORT_EXIT, JAM, URGENT } from './sim.js?v=48dfb07a04';
import { INFO, GOAL } from './cards.js?v=48dfb07a04';

const qs = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const KEY = 'railswitch_rush_v1';
let save = { best: 0, chain: 0, plays: 0, learnt: {} };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* 처음이면 기본 */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 저장 못 해도 진행 */ } };
startSfx({ preload: [], volume: 0.8 });
if (qs.get('mute') === '1') setMuted(true);
S4.load();

const T = makeTrack();
const GOLD = '#ffd24a', RED = '#ff4a38';
const TRACKNO = { 11: 1, 12: 2, 13: 3, 14: 4, 15: 5, 16: 6, 17: 7, 18: 8 };
const docks = [...T.nodes.values()].filter((n) => n.kind === 'dock');
const switches = [...T.nodes.values()].filter((n) => n.kind === 'diverge');

/* ---------- 보기 ---------- */
const cv = $('cv'), g = cv.getContext('2d');
const V = { w: 0, h: 0, dpr: 1, s: 1, ox: 0, oy: 0 };
const IMG = { x: -112.5, y: -660, w: 1305, h: 2812.5 };      /* 구운 판 그림의 세상 자리(assets/track/shinjuku/board.json view) */
const ROAD = [1640, 1748];
let boardImg = null, still = null, stillKey = '';
function resize() {
  V.w = innerWidth; V.h = innerHeight; V.dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(V.w * V.dpr); cv.height = Math.round(V.h * V.dpr);
  V.s = Math.min(V.w / 908, V.h / 1480);
  V.ox = V.w / 2 - 540 * V.s;
  const seen = V.h / V.s;
  V.oy = -Math.min(Math.max(90, Math.min(250, 1790 - seen)), IMG.y + IMG.h - seen) * V.s;   /* 긴 화면(접힌 폴드)은 그림 아래 끝에 맞춤 */
  stillKey = '';
}
addEventListener('resize', resize); resize();
/* 다가가기: z 배율 · (x, y) 세상 자리 */
const cam = { z: 1, x: 540, y: 1000, tz: 1, until: 0, sh: 0 };
function view() {
  const px = V.ox + cam.x * V.s, py = V.oy + cam.y * V.s, k = V.s * cam.z;
  return { k, ox: px - cam.x * k, oy: py - cam.y * k };
}
const toWorld = (x, y) => { const v = view(); return [(x - v.ox) / v.k, (y - v.oy) / v.k]; };
const toScreen = (x, y) => { const v = view(); return [v.ox + x * v.k, v.oy + y * v.k]; };

/* 바닥: 판 그림 + 닫힌 승강장 + 새 지름길 선로 — 바뀔 때만 다시 구움 */
function bakeStill() {
  const key = [V.w, V.h, [...run.sim.open].join(), run.sim.short].join('|');
  if (key === stillKey && still) return;
  stillKey = key;
  still = still || document.createElement('canvas'); still.width = cv.width; still.height = cv.height;
  const c = still.getContext('2d'), k = V.s * V.dpr;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0e1428'; c.fillRect(0, 0, still.width, still.height);
  c.setTransform(k, 0, 0, k, V.ox * V.dpr, V.oy * V.dpr);
  c.drawImage(boardImg, IMG.x, IMG.y, IMG.w, IMG.h);
  if (V.w / V.s > IMG.w) for (const [x0, x1] of [[IMG.x - 1, IMG.x + 190], [IMG.x + IMG.w + 1, IMG.x + IMG.w - 190]]) { const gr = c.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#0e1428'); gr.addColorStop(1, '#0e142800'); c.fillStyle = gr; c.fillRect(Math.min(x0, x1), IMG.y, 191, IMG.h); }
  /* 열차가 도드라지게 바닥을 조금 가라앉힘 */
  c.fillStyle = 'rgba(8,12,30,0.24)'; c.fillRect(-3000, -3000, 8000, 8000);
  if (run.sim.short) {
    const p = T.nodes.get(23), y1 = ROAD[0] + 6;
    c.fillStyle = '#323a58'; c.fillRect(p.x - 21, p.y + 20, 42, y1 - p.y - 20);
    c.fillStyle = '#434b6b'; for (let y = p.y + 24; y < y1; y += 9) c.fillRect(p.x - 13, y, 26, 4);
    c.strokeStyle = '#8791b8'; c.lineWidth = 2.2; for (const d of [-8.5, 8.5]) { c.beginPath(); c.moveTo(p.x + d, p.y - 6); c.lineTo(p.x + d, y1); c.stroke(); }
    c.save(); c.beginPath(); c.rect(IMG.x, ROAD[0], IMG.w, ROAD[1] - ROAD[0]); c.clip(); c.drawImage(boardImg, IMG.x, IMG.y, IMG.w, IMG.h); c.fillStyle = 'rgba(8,12,30,0.24)'; c.fillRect(-3000, ROAD[0], 8000, 120); c.restore();
  }
  /* 닫힌 승강장: 그 길을 어둡게 · 입구에 가로막이 */
  for (const d of docks) if (!run.sim.open.has(d.id)) {
    const e = T.inn.get(d.id)[0], o = T.out.get(d.id)[0], w = T.nodes.get(e.a);
    c.lineCap = 'butt'; c.strokeStyle = 'rgba(8,11,26,0.66)'; c.lineWidth = 34;
    c.beginPath(); for (let s = 96; s <= e.len; s += 8) { const q = at(e, s); if (s === 96) c.moveTo(q.x, q.y); else c.lineTo(q.x, q.y); }
    for (let s = 0; s <= o.len - 92; s += 8) { const q = at(o, s); c.lineTo(q.x, q.y); } c.stroke();
    const q = at(e, 112); c.save(); c.translate(q.x, q.y); c.rotate(q.ang - Math.PI / 2);
    c.fillStyle = '#000a'; c.fillRect(-24, -4, 50, 15); c.beginPath(); c.rect(-25, -8, 50, 15); c.fillStyle = '#eef1f8'; c.fill(); c.clip();
    c.fillStyle = '#e2402f'; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(i * 17, 9); c.lineTo(i * 17 + 9, 9); c.lineTo(i * 17 + 19, -9); c.lineTo(i * 17 + 10, -9); c.fill(); } c.restore(); void w;
  }
}

/* ---------- 판 ---------- */
let run = null, F = new Forecast(), phase = 'load', acc = 0, slow = 1, slowUntil = 0, freeze = 0, last = 0, clockMs = 0;
let cause = null;
let parts = [], ghosts = [], rings = [], shakeDock = new Map(), flipAt = new Map(), seed = +qs.get('seed') || 0, shownScore = 0;
const perf = { n: 0, sum: 0, max: 0, list: [] };

function start() {
  run = new Run(T, seed || (Date.now() % 1e6));
  F = new Forecast(); parts = []; ghosts = []; rings = []; acc = 0; slow = 1; freeze = 0; shownScore = 0; cause = null; cam.z = cam.tz = 1; cam.sh = 0;
  if (qs.get('wave')) { run.wave = Math.min(WAVES.length, Math.max(1, +qs.get('wave'))) - 1; for (const k of (qs.get('cards') || '').split(',')) if (INFO[k]) { run.cards.push(k); if (k[0] === 'p') run.open.add(+k.slice(1)); } run.begin(); }   /* 시험용: 뒤 웨이브부터 */
  phase = 'play'; save.plays++; store();
  $('ov').className = ''; $('ov').innerHTML = '';
  S4.start('shinjuku', true); S4.screen('wave-start');
  hud(true); intro();
}
/* 좌우 자리 → 소리 방향 */
const pan = (x) => Math.max(-0.8, Math.min(0.8, (x - 540) / 480));

function onEvent(e) {
  if (e.type === 'near') {
    const n = T.nodes.get(e.node), t3 = e.tier;
    save.learnt.near = 1;
    cam.x = n.x; cam.y = n.y - 30; cam.tz = [1, 1.06, 1.13, 1.22][t3]; cam.until = clockMs + [0, 150, 260, 380][t3];
    if (t3 > 1) { slow = t3 === 3 ? 0.3 : 0.55; slowUntil = clockMs + (t3 === 3 ? 300 : 170); }
    cam.sh = Math.max(cam.sh, [0, 1.5, 4, 8][t3]);
    burst(n, e, t3);
    const r = Math.min(1.7, 0.94 + run.chain * 0.055);
    S4.one('whoosh', { vol: 0.7 + t3 * 0.3, pan: pan(n.x), rate: 1.25 - t3 * 0.08 });
    S4.one(t3 > 1 ? 'near' : 'two', { vol: 0.75 + t3 * 0.1, rate: r, pan: pan(n.x) * 0.5, db: -5, hold: 0.35 });
    if (t3 === 3) S4.one('passby', { vol: 1, pan: pan(n.x), rate: 1.15 });
    pop(n.x, n.y - 150, `${['', '스침', '바짝', '아슬아슬'][t3]}<small>+${e.add}</small>`, GOLD, 17 + t3 * 5);
    const b = $('chain').firstChild; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
  } else if (e.type === 'crash') {
    const n = T.nodes.get(e.node);
    for (const t of [e.ta, e.tb]) ghosts.push({ t, at: clockMs, dx: (Math.random() - 0.5) * 46, da: (Math.random() - 0.5) * 0.7 });
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, v = 90 + Math.random() * 430; parts.push({ x: n.x, y: n.y - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.5, t: 0, c: i % 3 ? '#ffb347' : '#fff1cf', r: 2 + Math.random() * 5, drag: 3 }); }
    rings.push({ x: n.x, y: n.y - 40, t: 0, life: 0.5, r: 210, c: '255,90,60' });
    cam.x = n.x; cam.y = n.y; cam.tz = 1.2; cam.until = clockMs + 520; cam.sh = 20; freeze = clockMs + 620; slow = 0.35; slowUntil = clockMs + 1000;
    cause = { type: 'crash', ta: e.ta, tb: e.tb, n, at: clockMs, until: clockMs + 800 };
    S4.crash(); flash('red', 200);
    pop(n.x, n.y - 215, '쾅!', '#ff6a55', 30);
    if (navigator.vibrate && !qs.get('mute')) try { navigator.vibrate(90); } catch (x) { /* 없으면 넘어감 */ }
    hud(true);
  } else if (e.type === 'send') { const d = T.nodes.get(e.dock); rings.push({ x: d.x, y: d.y, t: 0, life: 0.35, r: 84, c: '255,255,255' }); S4.sigGo(); S4.one('motor', { vol: 0.7, pan: pan(d.x), rate: 1.15 }); }
  else if (e.type === 'dock') S4.one('brake', { vol: 0.45, pan: pan(T.nodes.get(e.dock).x) });
  else if (e.type === 'ready') S4.one('door_close', { vol: 0.5, pan: pan(T.nodes.get(e.dock).x) });
  else if (e.type === 'mis') { const d = T.nodes.get(e.dock); S4.miss(); pop(d.x, d.y, '다른 승강장', '#dfe6fa', 15, true); }
  else if (e.type === 'pass') { const d = T.nodes.get(e.dock); S4.one('passby', { vol: 0.9, pan: pan(d.x) }); streaks(d.x, d.y, Math.PI / 2, 10); }
  else if (e.type === 'exit') { if (e.ok) { const left = e.color === 'B' || e.color === 'Y', n = T.nodes.get(left ? 4 : e.color === 'G' && run.sim.short ? SHORT_EXIT : 5); pop(n.x, 1610, '+' + e.add, e.x ? GOLD : '#dfe6fa', e.x ? 21 : 15); S4.one('ok' + [60, 62, 65, 67, 69][Math.min(4, run.mult - 1)], { vol: 0.5, pan: pan(n.x) }); } }
  else if (e.type === 'break') { if (e.was > 2) S4.one('tick', { vol: 0.8, rate: 0.8 }); }
  else if (e.type === 'auto') flipAt.set(e.node, clockMs);
  else if (e.type === 'self') { const d = T.nodes.get(e.dock); S4.one('horn', { vol: 0.8, pan: pan(d.x) }); pop(d.x, d.y, '못 참고 출발', '#ffb07a', 17, true); }
  else if (e.type === 'jam') {
    cause = { type: 'jam', gate: e.gate, docks: e.docks, at: clockMs, until: clockMs + 1000 }; freeze = clockMs + 700; cam.sh = 9;
    flash('red', 120); S4.one('deny', { vol: 1 }); S4.one('horn', { vol: 1, pan: pan(T.nodes.get(e.gate).x) }); pop(T.nodes.get(e.gate).x, 420, '줄 넘침', '#ff8a78', 24, true); hud(true);
  } else if (e.type === 'goal') { S4.screen('star', 2); const b = $('goal'); b.classList.remove('win'); void b.offsetWidth; b.classList.add('win'); }
  else if (e.type === 'goal-miss') { S4.one('deny', { vol: 1 }); flash('red', 250); $('goal').classList.add('miss'); hud(true); }
  else if (e.type === 'wave-end') { S4.screen('wave-end'); S4.rolling(0); setTimeout(showPick, 650); }
  else if (e.type === 'over') { S4.rolling(0); S4.result(run.won ? 1.6 : 0.9); if (run.won) S4.screen('allclear'); if (cause) cause.until = clockMs + 9e5; setTimeout(showResult, run.won ? 1100 : 1900); }
}
/* 스치는 순간: 바람 줄기 + 빛 + 불꽃 */
function burst(n, e, tier) {
  const t = run.sim.trains.find((u) => u.id === e.b), a = t ? pose(t, t.s).ang : Math.PI / 2;
  const q = t ? pose(t, t.s) : n;
  streaks(q.x, q.y, a, 6 + tier * 9);
  rings.push({ x: q.x, y: q.y, t: 0, life: 0.28 + tier * 0.07, r: 60 + tier * 46, c: '255,214,92', light: tier });
  for (let i = 0; i < tier * 11; i++) { const s = (Math.random() < 0.5 ? -1 : 1), b = a + s * (0.5 + Math.random() * 0.9), v = 150 + Math.random() * 360; parts.push({ x: q.x, y: q.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: 0.22 + Math.random() * 0.33, t: 0, c: i % 2 ? '#ffe9a8' : '#ffb02e', r: 1.5 + Math.random() * 3, drag: 4, line: 1 }); }
}
function streaks(x, y, a, n) {
  const nx = -Math.sin(a), ny = Math.cos(a);
  for (let i = 0; i < n; i++) { const o = (Math.random() - 0.5) * 150, b = (Math.random() - 0.5) * 190, v = 620 + Math.random() * 620; parts.push({ x: x + nx * o + Math.cos(a) * b, y: y + ny * o + Math.sin(a) * b, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.2 + Math.random() * 0.22, t: 0, c: '#e8f0ff', r: 1.3 + Math.random() * 1.8, drag: 1, line: 2.4, a: 0.65 }); }
}
function flash(k, ms) { const E = $('edge'); E.className = k; E.style.opacity = 1; clearTimeout(flash.a); clearTimeout(flash.b);
  flash.a = setTimeout(() => { E.className = k + ' fade'; E.style.opacity = 0; flash.b = setTimeout(() => { E.className = ''; delete H.e; }, 320); }, ms); }
/* side = 짙은 바탕을 깔고 열차 옆으로 비킴(x 가 왼쪽 절반이면 오른쪽에, 아니면 왼쪽에) */
function pop(x, y, html, color, size, side) {
  const [a, b] = toScreen(x, y), d = document.createElement('div');
  d.className = side ? 'pop tag' : 'pop'; d.style.cssText = `left:${Math.max(64, Math.min(V.w - 64, a))}px;top:${Math.max(100, b)}px;color:${color};font-size:${size}px`; d.innerHTML = html;
  $('pops').appendChild(d);
  /* 글자 폭을 재서 화면 안으로(커지는 연출 몫까지 여유) */
  const half = Math.min(V.w / 2, d.offsetWidth * 0.62 + 8); const sx = side ? a + (a < V.w / 2 ? 1 : -1) * (d.offsetWidth / 2 + 34 * V.s * cam.z + 8) : a; d.style.left = Math.max(half, Math.min(V.w - half, sx)) + 'px';
  setTimeout(() => d.remove(), 950);
  while ($('pops').children.length > 9) $('pops').firstChild.remove();
}

/* ---------- 위 띠 ---------- */
const FACE = '<svg viewBox="0 0 19 23"><path d="M3 21V8c0-5 2.500-7 6.500-7S16 3 16 8v13z" fill="#55e0a0"/><path d="M5.500 8c0-2.500 1.500-3.500 4-3.500s4 1 4 3.500v3h-8z" fill="#0c1020"/><circle cx="6.200" cy="16.500" r="1.600" fill="#fff"/><circle cx="12.800" cy="16.500" r="1.600" fill="#fff"/></svg>';
const H = {};
const put = (k, v, f) => { if (H[k] !== v) { H[k] = v; f(v); } };
function hud(all) {
  if (!run) return;
  if (all) for (const k of Object.keys(H)) delete H[k];
  const most = Math.max(3, run.lives);
  put('l', run.lives + '/' + most, () => { $('lives').innerHTML = FACE.repeat(most); [...$('lives').children].forEach((x, i) => x.classList.toggle('off', i >= run.lives)); });
  shownScore += (run.score - shownScore) * 0.22; if (run.score - shownScore < 1) shownScore = run.score;
  put('s', Math.round(shownScore), (v) => { $('score').textContent = v.toLocaleString(); });
  put('c', run.chain > 0 ? run.mult : 0, (v) => { $('chain').classList.toggle('on', v > 0); if (v) $('chain').firstChild.textContent = '×' + v; });
  if (run.chain > 0) { const p = Math.max(0, run.timer / run.hold); $('chain').querySelector('u').style.transform = `scaleX(${p.toFixed(3)})`; put('lo', p < 0.35, (v) => $('chain').classList.toggle('low', v)); }
  if (!$('edge').className) put('e', Math.min(0.85, Math.max(0, (run.chain - 2) * 0.11)).toFixed(2), (v) => { $('edge').style.opacity = v; });
  const G = run.goal;
  put('gk', run.wave + G.kind, () => { $('goal').className = ''; $('goal').innerHTML = `<em>${GOAL[G.kind].icon}</em><i class="${G.need > 8 ? 'solid' : ''}">${G.need > 8 ? '<s></s>' : '<s></s>'.repeat(G.need)}</i>`; });
  put('g', run.wave + ':' + G.have, () => { const q = [...$('goal').querySelectorAll('s')]; if (q.length === 1) q[0].style.setProperty('--p', Math.min(1, G.have / G.need)); else q.forEach((x, i) => x.style.setProperty('--p', i < G.have ? 1 : 0)); $('goal').classList.toggle('done', G.have >= G.need); });
  put('w', run.wave + ':' + run.li, () => { if ($('waves').children.length !== WAVES.length) $('waves').innerHTML = '<s></s>'.repeat(WAVES.length); [...$('waves').children].forEach((x, i) => x.style.setProperty('--p', i < run.wave ? 1 : i > run.wave ? 0 : run.li / run.total)); });
  put('o', run.cards.join(), () => { $('own').innerHTML = run.cards.map((k) => `<span>${INFO[k].icon}</span>`).join(''); });
}

/* ---------- 손 ---------- */
cv.addEventListener('pointerdown', (ev) => {
  if (phase !== 'play' || !run || run.phase !== 'play') return;
  const [x, y] = toWorld(ev.clientX, ev.clientY), pad = Math.max(56, 27 / (V.s * cam.z));
  let best = null;
  for (const d of docks) { if (!run.sim.open.has(d.id)) continue; const dx = Math.abs(x - d.x), dy = Math.max(0, Math.abs(y - d.y) - 64); if (dx < pad && dy < 62) { const q = dx + dy * 0.5; if (!best || q < best.q) best = { q, d }; } }
  for (const n of switches) { if (!run.sim.swActive(n.id)) continue; const q = Math.hypot(x - n.x, y - n.y); if (q < 88 && (!best || q < best.q)) best = { q, n }; }
  if (!best) return;
  if (best.n) { if (run.sim.flip(best.n.id)) { flipAt.set(best.n.id, clockMs); save.learnt.flip = 1; S4.tap(); } else { shakeDock.set(best.n.id, clockMs); S4.one('deny', { vol: 0.6 }); } return; }
  const t = run.sim.trainAt(best.d.id);
  if (t && run.sim.ready(t)) { run.sim.send(best.d.id); save.learnt.send = 1; } else { shakeDock.set(best.d.id, clockMs); if (t) S4.one('deny', { vol: 0.5 }); }
});
$('pause').onclick = () => pause(true);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
function pause(on) {
  if (on && phase === 'play' && run && run.phase === 'play') {
    phase = 'pause'; S4.ambience(false); S4.rolling(0);
    overlay('', `<h1 style="font-size:34px;margin-bottom:22px">잠깐 멈춤</h1><button class="go" data-a="resume">이어서</button><button class="sub" data-a="again">처음부터</button>`);
  } else if (!on) { phase = 'play'; $('ov').className = ''; }
}
function overlay(cls, html) { const o = $('ov'); o.innerHTML = html; o.className = 'on ' + cls; }
$('ov').addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.a) S4.screen('button');
  if (b.dataset.a === 'start' || b.dataset.a === 'again') start();
  else if (b.dataset.a === 'resume') pause(false);
  else if (b.dataset.k && run.phase === 'pick' && !b.classList.contains('sel')) {
    b.classList.add('sel'); S4.screen('card');
    setTimeout(() => { run.pick(b.dataset.k); F = new Forecast(); $('ov').className = ''; phase = 'play'; S4.screen('wave-start'); cause = null; hud(true); intro(); }, 260);
  }
});
/* 웨이브 첫머리: 이번 목표를 그림 + 칸으로 한 번 크게 */
function intro() {
  const G = run.goal, E = $('intro'); E.innerHTML = `<em>${GOAL[G.kind].icon}</em><i>${G.need > 8 ? `<b>${G.need}</b>` : '<s></s>'.repeat(G.need)}</i>`;
  E.className = ''; void E.offsetWidth; E.className = 'on'; setTimeout(() => { E.className = ''; }, 1700);
}
const plate = (d) => { const n = T.nodes.get(d); return `<u class="pl" style="--c:${DEST[n.color]}">${TRACKNO[d]}</u>`; };
/* 진 이유: 승강장 번호판 · 목표 막대로 */
function whyHtml(w) {
  if (!w) return '';
  if (w.type === 'crash') { const t = (q) => (q.dock ? plate(q.dock) : `<u class="pl" style="--c:${DEST[q.color]}">●</u>`); return `<div class="why">${t(w.a)}<svg viewBox="0 0 40 40"><path d="M20 3l4 10 10-5-5 10 9 4-10 3 4 11-9-7-5 9-2-10-11 4 6-9-9-5 10-2-4-10 9 6z" fill="#ff5a42"/></svg>${t(w.b)}<span>${w.self ? '못 참고 떠나 부딪힘' : '합류하다 부딪힘'}</span></div>`; }
  if (w.type === 'jam') return `<div class="why">${w.docks.slice(0, 4).map(plate).join('')}<span>안 비워서 줄이 넘침</span></div>`;
  return `<div class="why"><em>${GOAL[w.kind].icon}</em><i><s style="--p:${Math.min(1, w.have / w.need)}"></s></i><span>${w.have} / ${w.need}</span></div>`;
}
function showPick() {
  if (!run || run.phase !== 'pick') return;
  phase = 'pick'; $('coach').className = '';
  const missed = (run.lost || []).some((l) => l.why === 'goal' && l.wave === run.wave - 1);
  overlay('', `<div class="next">${missed ? '<b class="bad">목표 못 채움 · 기회 −1</b>' : ''}<em>${GOAL[WAVES[run.wave].goal.kind].icon}</em><span>${WAVES.map((_, i) => `<s class="${i < run.wave ? 'ok' : i === run.wave ? 'now' : ''}"></s>`).join('')}</span></div><h1 style="font-size:32px">하나 고르기</h1><div class="picks">${run.choices.map((k) => `<button class="pick" data-k="${k}"><em>${INFO[k].icon}</em><b>${INFO[k].name}</b><span>${INFO[k].line}</span></button>`).join('')}</div>`);
}
function showResult() {
  phase = 'over'; $('coach').className = '';
  const sc = Math.round(run.score), rec = sc > save.best;
  save.best = Math.max(save.best, sc); save.chain = Math.max(save.chain, run.best); store();
  overlay('', `<div class="lo" style="margin:0">${run.won ? '막차까지 모두 보냈어요' : `웨이브 ${run.wave + 1} / ${WAVES.length}`}</div>${run.won ? '' : whyHtml(run.why)}<div class="big">${sc.toLocaleString()}</div>${rec && save.plays > 1 && sc ? '<div class="new">새 기록</div>' : `<div class="lo" style="margin:2px 0 6px">최고 ${save.best.toLocaleString()}</div>`}
    <div class="nums"><div><b>${run.sumNear}</b>스침</div><div><b>${run.best}</b>가장 길게 이은</div><div><b>${run.exits}</b>보낸 열차</div></div><button class="go" data-a="again">한 판 더</button>`);
}

/* ---------- 그리기 ---------- */
/* 길 위 자리 s → 점(지나온 간선을 거슬러) */
function pose(t, s) {
  let i = t.route.length - 1, s0 = t.end - t.route[i].len;
  while (i > 0 && s < s0) { i--; s0 -= t.route[i].len; }
  if (s > t.end) { const nx = run.sim.nextEdge(t.route[i].b); if (nx && i === t.route.length - 1) return at(nx, s - t.end); }
  return at(t.route[i], s - s0);
}
const CARS = { F: [['cab_head', 'front', false], ['cab_tail', 'front', true]], X: [['xcab_head', 'front', false], ['xcab_tail', 'front', true]] };
function drawTrain(t, s, o = {}) {
  const sp = carSpots({ len: LEN, cars: CARS[t.x ? 'X' : 'F'] }, (d) => pose(t, s - LEN / 2 + d));
  /* 앞 빛줄기 */
  if (!o.ghost) {
    const h = sp[0], hx = h.x + Math.cos(h.ang) * h.len / 2, hy = h.y + Math.sin(h.ang) * h.len / 2, R = t.v > 40 ? 150 : 70;
    g.save(); g.translate(hx, hy); g.rotate(h.ang); g.globalCompositeOperation = 'lighter';
    const gr = g.createLinearGradient(0, 0, R, 0); gr.addColorStop(0, 'rgba(255,240,196,0.5)'); gr.addColorStop(1, 'rgba(255,240,196,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -13); g.lineTo(R, -40); g.lineTo(R, 40); g.lineTo(0, 13); g.fill(); g.restore();
  }
  if (o.ghost) { const k = o.ghost; for (const c of sp) { c.x += k.dx * k.p; c.ang += k.da * k.p * (c === sp[0] ? 1 : -1); } }
  drawEmu(g, t.color, sp, { sh: [6, 8], wid: WID, noLights: true, alpha: o.alpha, ring: t.x ? 'rgba(255,255,255,0.9)' : undefined, ringW: 3 });
  const r = 13; g.globalAlpha = o.alpha ?? 1;
  for (const c of t.state === 'dock' ? [] : [sp[0]]) { shapePath(g, SHAPE[t.color], c.x, c.y, r); g.fillStyle = '#101214'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.stroke(); }
  g.globalAlpha = 1;
}
/* 다가오는 열차가 지금 놓인 길로 가면 닿는 승강장까지 — 그 열차 색 띠 · 색이 틀리면 빨강 점선 */
function drawWay(t, s) {
  let e = t.route[t.route.length - 1], from = Math.max(0, e.len - (t.end - s));
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9;
  const line = [];
  let wrong = false;
  for (let k = 0; k < 4; k++) {
    for (let d = from; d < e.len; d += 14) { const q = at(e, d); line.push(q); }
    const b = T.nodes.get(e.b);
    if (b.kind === 'dock') { wrong = b.color !== t.color; break; }
    if (b.kind !== 'diverge') break;
    e = run.sim.nextEdge(b.id); from = 0;
  }
  if (line.length < 2) return wrong;
  g.beginPath(); line.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  if (wrong) { g.setLineDash([16, 20]); g.lineDashOffset = -clockMs / 14; g.strokeStyle = RED; g.globalAlpha = 0.95; } else { g.strokeStyle = DEST[t.color]; g.globalAlpha = 0.46; }
  g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  return wrong;
}
function drawSwitch(n) {
  if (!run.sim.swActive(n.id)) return null;
  const t = run.sim.nextAt(n.id), near = t && t.end - t.s < 430, e = run.sim.nextEdge(n.id), bad = near && !run.sim.leads(e, t.color), lock = run.sim.swLocked(n.id);
  const sk = shakeDock.has(n.id) ? Math.max(0, 1 - (clockMs - shakeDock.get(n.id)) / 260) : 0, x = n.x + Math.sin(clockMs / 14) * 7 * sk, y = n.y;
  const k = flipAt.has(n.id) ? Math.max(0, 1 - (clockMs - flipAt.get(n.id)) / 200) : 0, R = 47 + k * 9;
  g.globalAlpha = lock ? 0.5 : 1;
  g.beginPath(); g.arc(x, y + 4, R, 0, 7); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill();
  g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = k ? '#33406e' : 'rgba(18,25,50,0.9)'; g.fill();
  g.lineWidth = bad ? 7 : 4.5; g.strokeStyle = bad ? (Math.floor(clockMs / 160) % 2 ? RED : '#ffd0c8') : near ? DEST[t.color] : 'rgba(255,255,255,0.62)'; g.stroke();
  /* 화살표: 지금 놓인 쪽(굵게) · 다른 쪽(옅게) */
  for (const o of run.sim.outs(n.id).sort((a) => (a === e ? 1 : -1))) {
    const on = o === e, q = at(o, 78), a = Math.atan2(q.y - n.y, q.x - n.x), ax = Math.cos(a), ay = Math.sin(a), L = on ? 25 : 20;
    g.strokeStyle = on ? (bad ? RED : '#fff') : 'rgba(255,255,255,0.2)'; g.lineWidth = on ? 9 : 6; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x, y - 6); g.lineTo(x + ax * L, y + ay * L); g.stroke();
    if (on) { g.beginPath(); g.moveTo(x + ax * 34 - Math.cos(a - 0.75) * 15, y + ay * 34 - Math.sin(a - 0.75) * 15); g.lineTo(x + ax * 34, y + ay * 34); g.lineTo(x + ax * 34 - Math.cos(a + 0.75) * 15, y + ay * 34 - Math.sin(a + 0.75) * 15); g.stroke(); }
  }
  g.globalAlpha = 1;
  return bad ? n : null;
}
/* 승강장 번호판: 색 + 모양 + 번호 */
function drawPlate(d) {
  const y = d.y - 92, c = DEST[d.color];
  g.beginPath(); g.roundRect(d.x - 27, y - 17, 54, 34, 11); g.fillStyle = '#0d1226'; g.fill(); g.strokeStyle = c; g.lineWidth = 4; g.stroke();
  shapePath(g, SHAPE[d.color], d.x - 11, y, 9); g.fillStyle = c; g.fill();
  g.fillStyle = '#fff'; g.font = '900 25px -apple-system, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(TRACKNO[d.id], d.x + 12, y + 2);
}
/* 예고 고리: 바늘(맨 위)에 오는 칸이 '지금 보내면'의 결과 · 금색 = 스침 · 빨강 = 사고 */
const SPAN = Math.PI * 1.78;
function drawRing(t) {
  const d = T.nodes.get(t.dock), sk = shakeDock.has(d.id) ? Math.max(0, 1 - (clockMs - shakeDock.get(d.id)) / 260) : 0;
  const x = d.x + Math.sin(clockMs / 14) * 7 * sk, y = d.y, R = 45, tm = run.sim.t + acc;
  if (!run.sim.ready(t)) {   /* 타는 중: 차오르는 고리 */
    const p = Math.min(1, t.board / run.sim.dwell);
    g.beginPath(); g.arc(x, y, 30, 0, 7); g.fillStyle = 'rgba(12,16,34,0.5)'; g.fill();
    g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.arc(x, y, 30, 0, 7); g.stroke();
    g.strokeStyle = '#cfd8f2'; g.lineCap = 'butt'; g.beginPath(); g.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); g.stroke();
    shapePath(g, SHAPE[t.color], x, y, 11); g.fillStyle = DEST[t.color]; g.fill();
    return null;
  }
  const kn = Math.round(tm / CELL), now = F.get(t.dock, kn) ?? F.get(t.dock, kn + 1);
  const gold = now > 0, red = now === -1, pul = gold ? 1 + 0.07 * Math.sin(clockMs / 38) : 1;
  g.save(); g.translate(x, y); g.scale(pul, pul);
  g.beginPath(); g.arc(0, 0, R + 8, 0, 7); g.fillStyle = gold ? 'rgba(92,64,0,0.5)' : red ? 'rgba(84,14,10,0.5)' : 'rgba(12,16,34,0.42)'; g.fill();
  if (gold) { g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(0, 0, R, 0, 0, R + 44); gr.addColorStop(0, 'rgba(255,205,70,0.75)'); gr.addColorStop(1, 'rgba(255,205,70,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R + 44, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
  /* 바깥 테 = 남은 참을성(급해지면 주황으로 두껍게) */
  const pl = run.left(t), hot = pl < URGENT;
  if (pl < 0.8) { g.lineCap = 'round'; g.lineWidth = hot ? 9 : 5; g.strokeStyle = hot ? (Math.floor(clockMs / 130) % 2 ? '#ff8a3c' : '#ffd9b8') : 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(0, 0, R + 16, Math.PI / 2 - Math.PI * pl, Math.PI / 2 + Math.PI * pl); g.stroke(); }
  if (hot) { g.fillStyle = '#ff7a2c'; g.beginPath(); g.arc(R * 0.95, R * 0.95, 17, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(R * 0.95 - 3, R * 0.95 - 10, 6, 12, 3); g.fill(); g.beginPath(); g.arc(R * 0.95, R * 0.95 + 7, 3.4, 0, 7); g.fill(); }
  g.lineCap = 'butt';
  const step = SPAN / CELLS;
  let i0 = 0, v0;
  const val = (i) => { const v = F.get(t.dock, Math.round(tm / CELL) + i); return v === undefined ? null : v > 0 ? 1 : v; };
  const off = Math.round(tm / CELL) - tm / CELL;
  v0 = val(0);
  for (let i = 1; i <= CELLS; i++) {
    const v = i < CELLS ? val(i) : 'end';
    if (v === v0) continue;
    if (v0 !== null) {
      const a = -Math.PI / 2 + Math.max(0, (i0 - 0.5 + off)) * step, b = -Math.PI / 2 + Math.max(0, (i - 0.5 + off)) * step;
      g.lineWidth = v0 === 0 ? 6 : 13; g.strokeStyle = v0 === 1 ? GOLD : v0 === -1 ? RED : 'rgba(150,232,190,0.5)';
      g.beginPath(); g.arc(0, 0, R - 2, a, b); g.stroke();
    }
    i0 = i; v0 = v;
  }
  /* 바늘 */
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -R + 9); g.lineTo(-9, -R - 15); g.lineTo(9, -R - 15); g.closePath(); g.fill(); g.strokeStyle = '#0c1022'; g.lineWidth = 2.5; g.stroke();
  /* 가운데: 출발 화살표(아래로) · 사고면 멈춤 손 대신 빨강 가로 막대 */
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); if (red) { g.moveTo(-14, 0); g.lineTo(14, 0); } else { const b = gold ? 0 : Math.sin(clockMs / 170) * 3; g.moveTo(-13, -5 + b); g.lineTo(0, 9 + b); g.lineTo(13, -5 + b); } g.strokeStyle = '#0c1022'; g.lineWidth = 14; g.stroke(); g.strokeStyle = gold ? GOLD : red ? RED : '#fff'; g.lineWidth = 8; g.stroke();
  g.restore();
  /* 오래 기다린 열차: 바깥 테가 붉어짐 */
  return { gold, red, x, y, hot: run.left(t) < URGENT };
}
/* 입구 셋: 줄이 차오르면 빨간 막대가 차고(다 차면 기회 하나) · 특급이 오기 전엔 노란 화살이 먼저 깜빡 */
function drawGates() {
  const v = view(), y = (V.h * 0 + 112 - v.oy) / v.k, so = run.soon;
  for (const id of [1, 2, 3]) {
    const x = T.nodes.get(id).x, p = run.jam[id] / JAM, ex = so && so.g === id;
    if (p > 0.02) {
      const b = 1 + 0.05 * Math.sin(clockMs / 45);
      g.save(); g.translate(x, y); g.scale(b, b); g.beginPath(); g.roundRect(-52, -17, 104, 34, 12); g.fillStyle = '#1a0c10'; g.fill(); g.save(); g.clip(); g.fillStyle = RED; g.fillRect(-52, -17, 104 * p, 34); g.restore(); g.strokeStyle = '#ffb3a8'; g.lineWidth = 4; g.stroke();
      g.fillStyle = '#fff'; for (const d of [-24, 0, 24]) { g.beginPath(); g.roundRect(d - 7, -9, 14, 18, 4); g.fill(); } g.restore();
    } else if (ex && Math.floor(clockMs / 170) % 3) {
      g.strokeStyle = GOLD; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 0; i < 3; i++) { g.globalAlpha = 0.4 + 0.3 * i; g.beginPath(); g.moveTo(x - 21, y - 14 + i * 20); g.lineTo(x, y + i * 20); g.lineTo(x + 21, y - 14 + i * 20); g.stroke(); } g.globalAlpha = 1;
      g.beginPath(); g.arc(x, y - 40, 15, 0, 7); g.fillStyle = DEST[so.c]; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
    }
  }
}
/* 기회를 잃은 까닭: 화면을 가라앉히고 그 열차 · 그 승강장만 밝게 */
function drawCause() {
  if (!cause || clockMs > cause.until) return;
  const p = Math.min(1, (clockMs - cause.at) / 160), out = Math.min(1, (cause.until - clockMs) / 180), b = 1 + 0.12 * Math.sin(clockMs / 90);
  g.globalAlpha = 0.58 * p * out; g.fillStyle = '#060812'; g.fillRect(-3000, -3000, 8000, 8000); g.globalAlpha = out;
  const big = (d) => { const n = T.nodes.get(d); g.save(); g.translate(n.x, n.y - 92); g.scale(1.35 * b, 1.35 * b); g.translate(-n.x, 92 - n.y); drawPlate(n); g.restore(); };
  if (cause.type === 'crash') {
    for (const t of [cause.ta, cause.tb]) {
      /* 온 길: 승강장에서 부딪힌 곳까지 */
      g.strokeStyle = DEST[t.color]; g.lineWidth = 11; g.lineCap = 'round'; g.globalAlpha = 0.8 * out; g.beginPath();
      const dk = t.at.find((a) => a.n === t.dock), s0 = dk ? dk.s : Math.max(0, t.s - 420);
      for (let d = s0; d <= t.s - LEN / 2; d += 12) { const q = pose(t, d); if (d === s0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); } g.stroke(); g.globalAlpha = out;
      drawTrain(t, t.s); if (t.dock) big(t.dock);
    }
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(cause.n.x, cause.n.y - 40, 92 * b, 0, 7); g.stroke(); g.strokeStyle = RED; g.lineWidth = 10; g.beginPath(); g.arc(cause.n.x, cause.n.y - 40, 101 * b, 0, 7); g.stroke();
  } else {
    for (const t of run.sim.trains) if ((t.state === 'in' && t.route[0].a === cause.gate && t.v < 30) || (t.state === 'dock' && cause.docks.includes(t.dock))) drawTrain(t, t.s);
    for (const d of cause.docks) big(d);
  }
  g.globalAlpha = 1;
}
function drawParts(dt) {
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const r of rings) { r.t += dt; const p = Math.min(1, r.t / r.life), k = 1 - (1 - p) * (1 - p); if (p >= 1) continue;
    if (r.light) { const gr = g.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.r * 1.5); gr.addColorStop(0, `rgba(255,240,190,${0.3 * (1 - p) * r.light / 2})`); gr.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = gr; g.beginPath(); g.arc(r.x, r.y, r.r * 1.5, 0, 7); g.fill(); }
    g.strokeStyle = `rgba(${r.c},${0.9 * (1 - p)})`; g.lineWidth = 9 * (1 - p) + 1; g.beginPath(); g.arc(r.x, r.y, r.r * k, 0, 7); g.stroke(); }
  rings = rings.filter((r) => r.t < r.life);
  for (const p of parts) { p.t += dt; const q = 1 - p.t / p.life; if (q <= 0) continue; const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = q * (p.a || 1);
    if (p.line) { g.strokeStyle = p.c; g.lineWidth = p.r; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03 * p.line, p.y - p.vy * 0.03 * p.line); g.stroke(); } else { g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r * q + 0.5, 0, 7); g.fill(); } }
  parts = parts.filter((p) => p.t < p.life);
  g.restore();
}

function render(dt) {
  bakeStill();
  cam.z += ((clockMs < cam.until ? cam.tz : 1) - cam.z) * Math.min(1, dt * (clockMs < cam.until ? 22 : 7));
  if (cam.z < 1.002) cam.z = 1;
  cam.sh *= Math.exp(-dt * 7);
  const sx = Math.sin(clockMs * 0.09) * cam.sh, sy = Math.cos(clockMs * 0.113) * cam.sh, v = view();
  /* 바닥 */
  const k0 = v.k / V.s;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (cam.sh > 0.5) { g.fillStyle = '#0e1428'; g.fillRect(0, 0, cv.width, cv.height); }
  g.drawImage(still, (v.ox - V.ox * k0 + sx) * V.dpr, (v.oy - V.oy * k0 + sy) * V.dpr, cv.width * k0, cv.height * k0);
  g.setTransform(v.k * V.dpr, 0, 0, v.k * V.dpr, (v.ox + sx) * V.dpr, (v.oy + sy) * V.dpr);
  const sim = run.sim, rem = run.phase === 'play' ? acc : 0, pos = (t) => (t.state === 'dock' ? t.s : Math.min(t.s + t.v * rem, t.stop ?? 1e9));
  for (const t of sim.trains) if (t.state === 'in') drawWay(t, pos(t));
  let badSw = null;
  for (const d of docks) if (sim.open.has(d.id)) drawPlate(d);
  for (const n of switches) badSw = drawSwitch(n) || badSw;
  const list = sim.trains.slice().sort((a, b) => a.id - b.id);
  for (const t of list) {
    if (t.route[t.route.length - 1].b === SHORT_EXIT && pos(t) - LEN > t.end - 700 - 30) continue;
    const u = t.state === 'dock' ? run.left(t) : 1, k = u < URGENT ? (1 - u / URGENT) * 3.2 + 0.8 : 0;
    if (k) { g.save(); g.translate(Math.sin(clockMs / 17 + t.id) * k, Math.cos(clockMs / 13) * k * 0.6); drawTrain(t, pos(t)); g.restore(); } else drawTrain(t, pos(t));
  }
  for (const q of ghosts) { const p = (clockMs - q.at) / 900; if (p < 1) drawTrain(q.t, q.t.s, { alpha: 1 - p * p, ghost: { dx: q.dx, da: q.da, p: Math.sqrt(p) } }); }
  ghosts = ghosts.filter((q) => clockMs - q.at < 900);
  /* 고가 도로는 열차 위 */
  if (list.some((t) => t.state === 'out')) { const f = boardImg.naturalWidth / IMG.w; g.drawImage(boardImg, 0, (ROAD[0] - IMG.y) * f, boardImg.naturalWidth, (ROAD[1] - ROAD[0]) * f, IMG.x, ROAD[0], IMG.w, ROAD[1] - ROAD[0]); g.fillStyle = 'rgba(8,12,30,0.24)'; g.fillRect(IMG.x, ROAD[0], IMG.w, ROAD[1] - ROAD[0]); }
  let ringNow = [];
  for (const t of sim.trains) if (t.state === 'dock') { const r = drawRing(t); if (r) ringNow.push(r); }
  drawGates(); drawParts(dt); drawCause();
  coach(badSw, ringNow);
}
/* 처음 한 번만: 손이 할 일 세 가지를 그 자리에서 */
let coachKey = '';
function coach(bad, ringNow) {
  let say = null, L = save.learnt;
  if (phase === 'play' && run.phase === 'play' && run.wave < 2) {
    const gold = ringNow.find((r) => r.gold), any = ringNow.find((r) => !r.red);
    if (!L.flip && bad) say = ['눌러서 길 바꾸기', bad.x, bad.y + 62];
    else if (!L.near && gold) say = ['지금! 금색에 톡', gold.x, gold.y + 70];
    else if (!L.red && L.send && !gold && ringNow.length && ringNow[0].red) { say = ['빨강엔 기다리기', ringNow[0].x, ringNow[0].y + 70]; L.redT = (L.redT || 0) + 1; if (L.redT > 90) L.red = 1; }
    else if (!L.send && any) say = ['톡 — 출발', any.x, any.y + 70];
  }
  if (!say && phase === 'play' && run.phase === 'play' && !L.hot) { const h = ringNow.find((q) => q.hot); if (h) { say = ['급한 열차 먼저', h.x, h.y + 76]; L.hotT = (L.hotT || 0) + 1; if (L.hotT > 110) L.hot = 1; } }
  const C = $('coach'), key = say ? say[0] : '';
  if (key !== coachKey) { coachKey = key; C.className = say ? 'on' : ''; C.firstChild.textContent = key; }
  if (say) { const [x, y] = toScreen(say[1], say[2]); C.style.transform = `translate(${Math.max(80, Math.min(V.w - 80, x))}px,${y}px)`; }
  coach.slow = !!(say && say[0][0] === '지');
}

/* ---------- 시계 ---------- */
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; clockMs += dt * 1000;
  if (!run || !boardImg || !EMU.ready) return;
  const t0 = performance.now();
  if (phase === 'play' && run.phase === 'play' && clockMs >= freeze) {
    if (clockMs > slowUntil) slow += (1 - slow) * Math.min(1, dt * 9);
    acc += dt * (coach.slow ? Math.min(slow, 0.4) : slow);
    while (acc >= DT) { acc -= DT; for (const e of run.step()) onEvent(e); if (run.phase !== 'play') { acc = 0; break; } }
    /* 예고 고리: 한 프레임에 쓸 시간을 정해 두고 채움(느린 폰에서도 끊기지 않게) */
    const f0 = performance.now(); do F.update(run.sim, 1); while (performance.now() - f0 < 2.5 && F.more(run.sim));
    S4.rolling(run.sim.trains.filter((t) => t.v > 60).length); S4.ambience(true);
  }
  render(dt); if (phase !== 'load') hud();
  const ms = performance.now() - t0; perf.n++; perf.sum += ms; perf.max = Math.max(perf.max, ms); perf.list.push(ms); if (perf.list.length > 3000) perf.list.shift();
}

/* ---------- 첫 화면 ---------- */
const im = new Image(); im.src = 'assets/track/shinjuku/board_static.jpg';
Promise.all([im.decode(), loadEmu()]).then(() => {
  boardImg = im; run = new Run(T, 7);
  /* 뒤에서 몇 대가 지나가는 장면을 배경으로 */
  for (let i = 0; i < 60 * 9; i++) { run.step(); }
  phase = 'title'; hud(true); $('hud').style.opacity = 0; $('own').innerHTML = '';
  overlay('start', `<h1>신주쿠 러시</h1><div class="lo">스칠수록 커진다${save.best ? ` · 최고 ${save.best.toLocaleString()}` : ''}</div><button class="go" data-a="start">시작</button>`);
  requestAnimationFrame(frame);
});
new MutationObserver(() => { $('hud').style.opacity = phase === 'title' ? 0 : 1; $('pause').style.display = $('ov').classList.contains('on') ? 'none' : ''; }).observe($('ov'), { attributes: true });
$('pause').style.display = 'none';

/* 시험 손잡이(봇 · 화면 검사) */
window.__rush = { get run() { return run; }, get phase() { return phase; }, get F() { return F; }, get V() { return V; }, get acc() { return acc; }, toScreen, start, cam,
  perf: () => { const l = perf.list.slice().sort((a, b) => a - b); return { n: perf.n, avg: perf.sum / perf.n, p95: l[Math.floor(l.length * 0.95)], max: perf.max }; }, perfReset() { perf.n = perf.sum = perf.max = 0; perf.list = []; },
  skip(sec) { for (let i = 0; i < sec * 60 && run.phase === 'play'; i++) run.step(); }, draw: () => render(0.016) };
