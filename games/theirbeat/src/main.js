// 남의 순찰 — 화면 흐름 · 입력 · 도둑 판 진행. 경비 판은 editor.js · 다시 보기는 replay.js
import * as M from './map.js?v=0.99.137';
import { createSim, step, DT, nearLoot, nearKeyCar, score, rewind, TUNE } from './sim.js?v=0.99.137';
import { Night, loadArt, fmt } from './render.js?v=0.99.137';
import { unsafeRaster, STEPS, CELLS } from './validate.js?v=0.99.137';
import { PERIOD, carAt } from './patrol.js?v=0.99.137';
import { audioInit, audioFrame, audioQuiet, sfx, setSound } from './audio.js?v=0.99.137';
import { BOT_PATROLS } from '../data/bot_patrols.js?v=0.99.137';
import { openEditor } from './editor.js?v=0.99.137';
import { openReplays, openReplay } from './replay.js?v=0.99.137';
import { humanBot } from './bots.js?v=0.99.137';

const $ = id => document.getElementById(id);
const app = $('app'), cv = $('cv'), scr = $('scr'), hud = $('hud');
export const store = {
  get(k, d) { try { const v = localStorage.getItem('tb.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tb.' + k, JSON.stringify(v)); } catch (e) { /* 저장 공간 부족: 오래된 다시 보기부터 지움 */ const r = store.get('replays', []); if (r.length > 2) { r.splice(0, 3); localStorage.setItem('tb.replays', JSON.stringify(r)); } } },
};
export const settings = Object.assign({ fx: 'high', bright: 1, sound: true, tap: true }, store.get('settings', {}));
export const night = new Night(cv);
night.fx = settings.fx; night.bright = settings.bright;
setSound(settings.sound);
export const G = { screen: 'title', sim: null, patrol: null, cam: { x: 640, y: 600, z: 1 }, paused: false, U: null, frame: null, rewindsLeft: 2, attract: null };
window.__G = G;

/* ── 화면 크기 ── */
export function size() { const r = app.getBoundingClientRect(); night.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, settings.fx === 'high' ? 2.5 : 1.5)); return r; }
window.addEventListener('resize', size);

/* ── 순찰 목록 ── */
export const allPatrols = () => [...store.get('mine', []), ...BOT_PATROLS];
const stars = (n) => '<span class="stars">' + [0, 1, 2].map(i => i < n ? '★' : '<span class="off">★</span>').join('') + '</span>';
const diffName = d => d < 0.25 ? '쉬움' : d < 0.5 ? '보통' : d < 0.7 ? '까다로움' : '어려움';

/* ── 화면들 ── */
export function show(html, cls = '') { scr.innerHTML = `<div class="screen ${cls}">${html}</div>`; return scr.firstChild; }
function title() {
  G.screen = 'title'; hud.classList.add('hide'); audioQuiet();
  startAttract();
  const el = show(`
    <h1>남의 순찰</h1><div class="en">THEIR BEAT</div>
    <p>경비원은 AI가 아니다.<br>누군가 손가락으로 직접 걸어 둔 <em>40초</em>다.<br>읽으면 뚫린다. 들키면 달려라.</p>
    <button class="big amber" id="go">털러 가기 <small>도둑</small></button>
    <button class="big bpb" id="ed">순찰 짜기 <small>경비</small></button>
    <div class="row"><button class="ghost small" id="rp">다시 보기</button><button class="ghost small" id="sk">꾸미기</button><button class="ghost small" id="st">설정</button></div>`, 'title');
  el.querySelector('#go').onclick = () => { audioInit(); sfx.tap(); list(); };
  el.querySelector('#ed').onclick = () => { audioInit(); sfx.tap(); stopAttract(); openEditor(); };
  el.querySelector('#rp').onclick = () => { audioInit(); sfx.tap(); stopAttract(); openReplays(); };
  el.querySelector('#sk').onclick = () => { audioInit(); sfx.tap(); skins(); };
  el.querySelector('#st').onclick = () => { audioInit(); sfx.tap(); settingsScreen(); };
}
export { title };
function list() {
  G.screen = 'list';
  const best = store.get('best', {});
  const items = allPatrols().map((p, i) => {
    const st = p.stats || {}, mine = p.author === 'me';
    return `<button class="item" data-i="${i}"><div><div class="nm">${p.name}${mine ? '' : `<span class="diff">${diffName(st.diff ?? 0.5)}</span>`}</div>
      <div class="meta">${mine ? '내가 짠 순찰' : '봇이 짠 순찰'} · ${st.tests ? `시험 도둑 ${st.tests}명 중 ${st.caught}명 잡힘` : '아직 도전 기록 없음'}</div></div>
      <div class="rt">${stars(best[p.id] || 0)}</div></button>`;
  }).join('');
  const el = show(`<div class="sheet"><h2>오늘 털 블록</h2><p class="sub">같은 블록, 다른 순찰. 순찰은 40초마다 똑같이 되풀이돼요 — 읽으면 반드시 풀려요.</p><div class="list">${items}</div><button class="ghost small big" id="bk">돌아가기</button></div>`);
  el.querySelectorAll('.item').forEach(b => b.onclick = () => { sfx.tap(); intro(allPatrols()[+b.dataset.i]); });
  el.querySelector('#bk').onclick = () => { sfx.tap(); title(); };
}
function intro(patrol) {
  G.screen = 'intro'; G.patrol = patrol;
  const st = patrol.stats || {};
  const el = show(`<div class="sheet"><h2>${patrol.name}</h2>
    <p class="sub">${patrol.author === 'me' ? '내가 짠 순찰' : '봇이 짠 순찰'} · 순찰차 ${patrol.car ? 1 : 0} · 도보 경비 ${patrol.guards.length} · 카메라 ${patrol.cams.length} · 바리케이드 ${patrol.bars.length}</p>
    <div class="kv"><span>털 곳</span><b>진열장 2 · 금고 1</b></div>
    <div class="kv"><span>탈출선</span><b>다리 · 동쪽 큰길 · 서쪽 계단(걸어서만)</b></div>
    <div class="kv"><span>별 셋</span><b>다 털기 · 안 들키기 · ${fmt(TUNE.par)} 안</b></div>
    <p class="note">따뜻한 빛 안이 '보이는 곳'이에요. 손전등 · 전조등 · 가로등 빛에 들면 눈치가 차고, 다 차면 수배가 붙어요. 청록 점선 그늘에서 멈추면 안 보여요.</p>
    <button class="big amber" id="go">순찰 훑어보고 시작</button>
    <div class="row"><button class="ghost small" id="now">바로 시작</button><button class="ghost small" id="bk">다른 순찰</button></div></div>`);
  el.querySelector('#go').onclick = () => { sfx.tap(); begin(patrol, true); };
  el.querySelector('#now').onclick = () => { sfx.tap(); begin(patrol, false); };
  el.querySelector('#bk').onclick = () => { sfx.tap(); list(); };
}
/* 판 시작: 창밖에서 순찰 한 바퀴 훑기(빨리 감기) → 잠입 */
function begin(patrol, preview) {
  stopAttract();
  G.patrol = patrol; G.sim = createSim(patrol); G.rewindsLeft = 2; G.paused = false; night.trail = [];
  G.U = null; setTimeout(() => { G.U = unsafeRaster(patrol); }, 30);
  scr.innerHTML = '';
  if (preview) {
    G.screen = 'preview'; G.prevT = 0;
    const el = show(`<div style="margin-top:auto;padding:0 18px calc(env(safe-area-inset-bottom) + 24px)"><div class="card" style="position:static;max-width:none;margin-bottom:10px">창밖에서 순찰 한 바퀴 (40초 → 5초)<small>빨간 점선 = 순찰차 길 · 호박색 점 = 경비가 갈 길</small></div><button class="big ghost" id="sk">건너뛰기</button></div>`);
    el.querySelector('#sk').onclick = () => { sfx.tap(); play(); };
  } else play();
}
function play() {
  G.screen = 'play'; scr.innerHTML = ''; hud.classList.remove('hide');
  const st = G.patrol.stats || {};
  $('hInfo').innerHTML = `<small>이 블록의 순찰 · ${G.patrol.author === 'me' ? '내가 짬' : '봇이 짬'}</small>${st.tests ? `도둑 ${st.tests}명이 들어와 ${st.caught}명이 잡혔어요` : G.patrol.name}`;
  $('hInfo').style.opacity = 1; setTimeout(() => { if ($('hInfo')) $('hInfo').style.opacity = 0; }, 5000);
  G.cam = { x: G.sim.p.x, y: G.sim.p.y, z: 1 };
}
function result() {
  const s = G.sim, sc = score(s), ok = s.over === 'escaped';
  saveReplay(s, 'thief');
  if (ok) { const best = store.get('best', {}); best[G.patrol.id] = Math.max(best[G.patrol.id] || 0, sc.n); store.set('best', best); }
  G.screen = 'result'; hud.classList.add('hide'); audioQuiet();
  const close = s.p.bag.length > 0 ? '가방에 든 게 있었는데, 아까워요.' : '순찰 버릇을 거의 다 읽었어요.';
  const el = show(ok ? `<div class="sheet result"><h2>빠져나왔어요</h2><p class="sub">${M.ESCAPES.find(e => e.id === s.escape).name}으로 탈출 · ${fmt(s.t)}</p>
      <div class="bigstars"><div class="${sc.stars[0] ? 'on' : ''}"><b>★</b>다 털기</div><div class="${sc.stars[1] ? 'on' : ''}"><b>★</b>안 들키기</div><div class="${sc.stars[2] ? 'on' : ''}"><b>★</b>${fmt(TUNE.par)} 안</div></div>
      <div class="kv"><span>털어 온 값</span><b>${sc.loot.toLocaleString()}</b></div><div class="kv"><span>가장 높았던 수배</span><b>${s.maxWanted}단계</b></div>
      <button class="big amber" id="next">다음 순찰</button><div class="row"><button class="ghost small" id="again">같은 순찰 다시</button><button class="ghost small" id="rp">다시 보기</button></div></div>`
    : `<div class="sheet result"><h2>잡혔어요</h2><p class="sub">${close} ${fmt(s.t)} 버팀 · 가방 ${s.p.bag.length}/3</p>
      <button class="big amber" id="rw" ${G.rewindsLeft > 0 && s.snaps.length ? '' : 'disabled style="opacity:.4"'}>2초 전으로 되감기 <small><span class="coin">🪙${G.rewindsLeft === 2 ? 20 : 40}</span> 자리 · 시험판 무료 · ${G.rewindsLeft}번</small></button>
      <div class="row"><button class="ghost small" id="again">처음부터 (무료)</button><button class="ghost small" id="rp">다시 보기</button></div>
      <button class="ghost small big" id="next">다른 순찰</button>
      <p class="note">되감기는 가방을 그대로 지켜 줘요. 결제는 아직 연결하지 않았어요(자리만).</p></div>`, 'result');
  el.querySelector('#again').onclick = () => { sfx.tap(); begin(G.patrol, false); };
  el.querySelector('#next').onclick = () => { sfx.tap(); list(); };
  el.querySelector('#rp').onclick = () => { sfx.tap(); openReplay(store.get('replays', []).slice(-1)[0], () => result()); };
  const rw = el.querySelector('#rw');
  if (rw) rw.onclick = () => { if (G.rewindsLeft <= 0) return; G.rewindsLeft--; rewind(G.sim); sfx.rewind(); night.trail = []; play(); };
}
export function saveReplay(s, kind, extra = {}) {
  const r = store.get('replays', []);
  const fr = s.frames.filter((f, i) => i % 2 === 0 || i === s.frames.length - 1);
  r.push({ id: Date.now() + '' + Math.floor(Math.random() * 1000), kind, patrol: s.patrol.id, name: s.patrol.name, over: s.over, t: Math.round(s.t), bag: s.p.bag.length, date: Date.now(), frames: fr, events: s.events.filter(e => ['spotted', 'loot', 'caught', 'escaped', 'enter', 'exit', 'wantedUp'].includes(e.type)).map(e => ({ t: Math.round(e.t * 10) / 10, type: e.type, x: Math.round(e.x), y: Math.round(e.y), w: e.w })), patrolData: s.patrol.author === 'bot' ? null : s.patrol, ...extra });
  while (r.length > 14) r.shift();
  store.set('replays', r);
}
function settingsScreen() {
  const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(settings[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const el = show(`<div class="sheet"><h2>설정</h2>
    <div class="set"><div>빛 효과<small>낮음: 저가 폰에서 부드럽게</small></div>${seg('fx', [['high', '높음'], ['low', '낮음']])}</div>
    <div class="set"><div>밝기<small>어두운 화면에서 판정 빛을 더 또렷하게</small></div>${seg('bright', [[1, '보통'], [1.25, '밝게']])}</div>
    <div class="set"><div>소리</div>${seg('sound', [[true, '켬'], [false, '끔']])}</div>
    <div class="set"><div>탭 이동 보조<small>걷는 동안 누른 곳까지 걸어가요</small></div>${seg('tap', [[true, '켬'], [false, '끔']])}</div>
    <button class="ghost small big" id="bk">돌아가기</button></div>`);
  el.querySelectorAll('.seg').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = sg.dataset.k, raw = b.dataset.v; settings[k] = raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw;
    store.set('settings', settings); night.fx = settings.fx; night.bright = settings.bright; setSound(settings.sound); size(); sfx.tap(); settingsScreen();
  }));
  el.querySelector('#bk').onclick = () => { sfx.tap(); title(); };
}
function skins() {
  const it = [['청록 해치백 · 기본', '#62e3cb', '가진 것'], ['자정 남색 차체', '#3b5bdb', '🪙150 자리'], ['구리빛 차체', '#d9822b', '🪙200 자리'], ['도둑 옷 · 비옷', '#7a8fa6', '🪙100 자리'], ['손전등 빛깔 · 백색', '#f1f3f5', '건물 명성 해금'], ['발자국 연출 · 별가루', '#ffd8a8', '🪙80 자리']];
  const el = show(`<div class="sheet"><h2>꾸미기</h2><p class="sub">차 · 옷 · 내 건물. 빠르기 · 크기 · 부딪힘은 모두 같아요(보이는 것만 달라요).</p>
    <div class="shop">${it.map(([n, c, p]) => `<div><i style="--c:${c}"></i>${n}<small>${p}</small></div>`).join('')}</div>
    <p class="note">시험판이라 사기 · 입어 보기는 아직 연결하지 않았어요(화면 자리만).</p><button class="ghost small big" id="bk">돌아가기</button></div>`);
  el.querySelector('#bk').onclick = () => { sfx.tap(); title(); };
}
function pauseMenu() {
  G.paused = true;
  const el = show(`<div class="sheet"><h2>잠깐 멈춤</h2><p class="sub">순찰도 같이 멈춰 있어요.</p><button class="big amber" id="c">계속</button><div class="row"><button class="ghost small" id="r">처음부터</button><button class="ghost small" id="q">그만두기</button></div></div>`);
  el.querySelector('#c').onclick = () => { scr.innerHTML = ''; G.paused = false; };
  el.querySelector('#r').onclick = () => { begin(G.patrol, false); };
  el.querySelector('#q').onclick = () => { G.paused = false; title(); };
}

/* ── 입력 ── */
const inp = { mx: 0, my: 0, act: false, sec: false, boost: false, tap: null };
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, t0: 0, on: false };
const touch = $('touch'), stickEl = $('stick'), knob = stickEl.querySelector('.knob');
const keys = new Set();
touch.addEventListener('pointerdown', e => {
  audioInit();
  if (G.screen !== 'play' || G.paused) return;
  if (stick.id !== null) return;
  stick.id = e.pointerId; stick.ox = stick.x = e.clientX; stick.oy = stick.y = e.clientY; stick.t0 = performance.now(); stick.on = false;
  touch.setPointerCapture(e.pointerId);
});
touch.addEventListener('pointermove', e => {
  if (e.pointerId !== stick.id) return;
  stick.x = e.clientX; stick.y = e.clientY;
  if (!stick.on && Math.hypot(stick.x - stick.ox, stick.y - stick.oy) > 10) { stick.on = true; const r = app.getBoundingClientRect(); stickEl.style.left = (stick.ox - r.left - 56) + 'px'; stickEl.style.top = (stick.oy - r.top - 56) + 'px'; stickEl.style.bottom = 'auto'; stickEl.classList.add('on'); }
});
const endStick = e => {
  if (e.pointerId !== stick.id) return;
  if (!stick.on && performance.now() - stick.t0 < 260 && settings.tap && G.sim && G.sim.p.mode === 'foot') {
    const r = app.getBoundingClientRect(), c = G.cam;
    inp.tap = { x: c.x + (stick.ox - r.left - r.width / 2) / c.z, y: c.y + (stick.oy - r.top - r.height / 2) / c.z };
  }
  stick.id = null; stick.on = false; stickEl.classList.remove('on'); stickEl.style.left = ''; stickEl.style.top = ''; stickEl.style.bottom = ''; knob.style.transform = '';
};
touch.addEventListener('pointerup', endStick); touch.addEventListener('pointercancel', endStick);
const bPri = $('bPri'), bSec = $('bSec');
bPri.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); inp.act = true; bPri.classList.add('press'); if (G.sim && G.sim.p.mode === 'car') inp.boost = true; else if (G.sim && !nearLoot(G.sim) && nearKeyCar(G.sim) < 0) { toast('빛나는 진열장 · 금고 가까이 가면 털 수 있어요'); sfx.deny(); } });
const priUp = () => { inp.act = false; bPri.classList.remove('press'); };
bPri.addEventListener('pointerup', priUp); bPri.addEventListener('pointerleave', priUp); bPri.addEventListener('pointercancel', priUp);
bSec.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); inp.sec = true; });
$('bPause').onclick = () => { if (G.screen === 'play') pauseMenu(); };
window.addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); if (e.key === ' ') inp.act = true; if (e.key.toLowerCase() === 'e') inp.sec = true; if (e.key === 'Shift') inp.boost = true; if (e.key === 'Escape' && G.screen === 'play') pauseMenu(); });
window.addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); if (e.key === ' ') inp.act = false; });
function readStick() {
  let mx = 0, my = 0;
  if (stick.on) { const dx = stick.x - stick.ox, dy = stick.y - stick.oy, l = Math.hypot(dx, dy), m = Math.min(1, l / 50); if (l > 0) { mx = dx / l * m; my = dy / l * m; } knob.style.transform = `translate(${dx / Math.max(1, l) * Math.min(l, 40)}px, ${dy / Math.max(1, l) * Math.min(l, 40)}px)`; }
  const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  if (kx || ky) { const l = Math.hypot(kx, ky), run = keys.has('shift') ? 1 : 0.8; mx = kx / l * run; my = ky / l * run; }
  return [mx, my];
}
/* 봇이 조종(회귀 · 화면 확인용): window.__bot = s => 입력 */

/* ── HUD ── */
let toastT = 0, bannerT = 0;
export function toast(msg, ms = 2200) { const el = $('hToast'); el.textContent = msg; el.classList.remove('hide'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; toastT = performance.now() + ms; }
function banner(html, calm, ms = 3200) { const el = $('hBanner'); el.innerHTML = html; el.classList.toggle('calm', !!calm); el.classList.remove('hide'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; bannerT = performance.now() + ms; $('hInfo').style.opacity = 0; }
const WANT_TXT = ['', '순찰이 마지막 목격 지점으로 와요', '순찰차가 길을 벗어나 쫓아와요', '지원 순찰차 · 다리 입구가 막혀요'];
let lastHud = '';
function hudUpdate(s) {
  const now = performance.now();
  if (toastT && now > toastT) { $('hToast').classList.add('hide'); toastT = 0; }
  if (bannerT && now > bannerT) { $('hBanner').classList.add('hide'); bannerT = 0; }
  const loot = nearLoot(s), kc = nearKeyCar(s), car = s.p.mode === 'car';
  const left = TUNE.par - s.t;
  const key = [s.p.bag.length, s.wanted, Math.floor(left), !!loot, kc, car, s.p.crouch, s.boosts, s.boostT > 0].join('|');
  if (key !== lastHud) {
    lastHud = key;
    $('hLoot').querySelector('b').textContent = s.p.bag.length + '/3';
    $('hWanted').querySelectorAll('i').forEach((el, i) => { el.className = i < s.wanted ? 'on ' + (i % 2 ? 'b' : 'r') : ''; });
    $('hTime').querySelector('b').textContent = left >= 0 ? fmt(left) : '+' + fmt(-left); $('hTime').classList.toggle('over', left < 0);
    if (car) { bPri.innerHTML = `<b>부스트</b><small>${s.boosts}번 남음</small>`; bPri.classList.toggle('dim', s.boosts <= 0); bSec.textContent = '내리기'; bSec.classList.remove('me'); }
    else { bPri.innerHTML = '<b>털기</b><small>길게 누름</small>'; bPri.classList.toggle('dim', !loot); bSec.textContent = kc >= 0 ? '타기' : s.p.crouch ? '일어서기' : '숨기'; bSec.classList.toggle('me', kc >= 0 || s.p.crouch); }
  }
}
function events(s, from) {
  for (let i = from; i < s.events.length; i++) {
    const e = s.events[i];
    if (e.type === 'loot') { sfx.loot(); toast(`+${M.LOOT[e.id].value.toLocaleString()} · ${s.p.bag.length}/3 ${s.p.bag.length === 3 ? '— 다 털었어요! 탈출선으로' : ''}`); vibrate(25); }
    if (e.type === 'spotted') { sfx.spotted(); vibrate([40, 40, 40]); }
    if (e.type === 'wantedUp') { sfx.wantedUp(); banner(`수배 ${e.w}단계 · ${WANT_TXT[e.w]}<small>시야 밖에서 ${TUNE.oosDown}초 버티면 한 단계 내려가요 · 골목 · 차고에선 두 배 빨리</small>`); }
    if (e.type === 'wantedDown') { sfx.wantedDown(); banner(e.w ? `수배 ${e.w}단계로 내려갔어요` : '따돌렸어요 · 순찰이 제자리로 돌아가요', true, 2200); }
    if (e.type === 'needLoot') { toast('아직 턴 게 없어요 — 빛나는 진열장부터'); sfx.deny(); }
    if (e.type === 'exitBlocked') { toast('여기선 내릴 자리가 없어요 · 조금 움직여요'); sfx.deny(); }
    if (e.type === 'autoReverse') toast('끼여서 뒤로 빼요', 1200);
    if (e.type === 'enter' || e.type === 'exit') sfx.door();
    if (e.type === 'bump') { sfx.bump(e.k); G.shake = Math.max(G.shake || 0, e.k * 5); }
    if (e.type === 'boost') sfx.boost();
    if (e.type === 'crouch' || e.type === 'stand') sfx.crouch();
    if (e.type === 'caught') { sfx.caught(); vibrate(200); }
    if (e.type === 'escaped') sfx.escaped();
  }
}
const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* 무시 */ } };
/* 순찰 시간줄: 지금 내 자리가 보이게 되는 때를 붉게 */
const lineCv = $('lineCv'), lx = lineCv.getContext('2d');
let lineK = -1;
function timeline(s) {
  const k = Math.floor(s.t * 4);
  if (k === lineK) return; lineK = k;
  const W = lineCv.width, H = lineCv.height, ph = (s.t % PERIOD) / PERIOD;
  lx.clearRect(0, 0, W, H);
  lx.fillStyle = 'rgba(255,255,255,.12)'; lx.fillRect(0, H / 2 - 2, W, 4);
  if (G.U && s.wanted === 0) {
    const cell = Math.floor(s.p.y / M.C) * M.GC + Math.floor(s.p.x / M.C);
    lx.fillStyle = 'rgba(255,77,94,.85)';
    for (let i = 0; i < STEPS; i++) if (G.U[i * CELLS + cell]) lx.fillRect(i / STEPS * W, H / 2 - 6, W / STEPS + 0.5, 12);
  }
  lx.fillStyle = '#f2b65a'; lx.fillRect(0, H / 2 - 2, ph * W, 4);
  lx.fillStyle = '#fff'; lx.fillRect(ph * W - 1.5, 2, 3, H - 4);
  $('lineT').textContent = fmt(s.t % PERIOD) + ' / 0:40';
}

/* ── 타이틀 뒤 화면: 봇 도둑이 봇 순찰을 터는 장면 ── */
function startAttract() { G.attract = createSim(BOT_PATROLS[0]); G.attractBot = humanBot(3, { careful: 1, greed: 0.9 }); G.cam = { x: 420, y: 520, z: 0.9 }; }
function stopAttract() { G.attract = null; }

/* ── 루프 ── */
let last = performance.now(), acc = 0, fpsN = 0, fpsT = 0, fpsShow = /fps/.test(location.search);
export const perf = { fps: 0, frames: 0 };
if (fpsShow) $('fps').classList.remove('hide');
function loop(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000); last = now;
  fpsN++; fpsT += dtReal; if (fpsT > 1) { perf.fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if (fpsShow) $('fps').textContent = perf.fps.toFixed(0) + ' fps'; }
  perf.frames++;
  try { frame(dtReal); } catch (e) { console.error(e); }
  requestAnimationFrame(loop);
}
function frame(dtReal) {
  const sc = G.screen;
  if (sc === 'editor' || sc === 'replay' || sc === 'replays') { if (G.frame) G.frame(dtReal); return; }
  if (sc === 'title' || sc === 'list' || sc === 'intro' || sc === 'settings') {
    const s = G.attract;
    if (s) { for (let i = 0; i < 2; i++) { if (s.over) { G.attract = createSim(BOT_PATROLS[(Math.random() * BOT_PATROLS.length) | 0]); G.attractBot = humanBot((Math.random() * 1e6) | 0, { careful: 1 }); break; } step(s, G.attractBot(s)); } follow(s, dtReal, 0.85); night.begin(G.cam); night.draw(s, { labels: false }); night.post(s); }
    return;
  }
  if (sc === 'preview') {
    const s = G.sim; G.prevT += dtReal; const t = Math.min(PERIOD, G.prevT * 8);
    const view = createPreviewState(s, t);
    const z = night.w / M.W * 1.05; G.cam = { x: M.W / 2, y: 140 + Math.min(1, G.prevT / 5) * 760 + 160, z: Math.max(z, 0.32) };
    night.begin(G.cam); night.draw(view, { labels: false }); night.post(view);
    if (G.prevT > 5) play();
    return;
  }
  if (sc === 'play' || sc === 'result') {
    const s = G.sim;
    if (sc === 'play' && !G.paused) {
      acc += dtReal;
      const nEv = s.events.length;
      while (acc >= DT) {
        acc -= DT;
        let i;
        if (window.__bot) i = window.__bot(s) || {};
        else { const [mx, my] = readStick(); i = { mx, my, act: inp.act, sec: inp.sec, boost: inp.boost, tap: inp.tap }; }
        step(s, i);
        inp.sec = false; inp.boost = false; inp.tap = null;
        if (s.over) break;
      }
      if (s.p.mode === 'foot' && s.p.moving && (!night.trail.length || Math.hypot(night.trail[night.trail.length - 1][0] - s.p.x, night.trail[night.trail.length - 1][1] - s.p.y) > 14)) { night.trail.push([s.p.x, s.p.y]); if (night.trail.length > 26) night.trail.shift(); }
      events(s, nEv);
      if (s.p.mode === 'foot' && inp.act && nearLoot(s) && Math.random() < 0.15) sfx.robTick();
      hudUpdate(s); timeline(s);
      audioFrame(s, s.p.mode === 'car', s.p.speed, dtReal);
      if (s.over && s.overT === 0) { s.overT = 0.0001; setTimeout(result, s.over === 'caught' ? 900 : 1100); }
    }
    follow(s, dtReal, s.p.mode === 'car' ? 0.74 : 1);
    if (G.shake > 0) { G.cam.x += (Math.random() - 0.5) * G.shake; G.cam.y += (Math.random() - 0.5) * G.shake; G.shake *= 0.85; if (G.shake < 0.2) G.shake = 0; }
    night.begin(G.cam); night.draw(s); night.post(s);
  }
}
function follow(s, dt, z) {
  const c = G.cam, p = s.p;
  let tx = p.x, ty = p.y;
  if (p.mode === 'car') { const car = s.cars[p.car]; tx += Math.cos(car.a) * car.v * 0.35; ty += Math.sin(car.a) * car.v * 0.35; }
  ty += 40 / z; /* 손가락이 아래를 가리므로 나를 화면 조금 위에 */
  const k = 1 - Math.exp(-dt * 5);
  c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.z += (z - c.z) * (1 - Math.exp(-dt * 2.5));
  const hw = night.w / 2 / c.z, hh = night.h / 2 / c.z;
  c.x = Math.max(hw - 40, Math.min(M.W - hw + 40, c.x)); c.y = Math.max(hh - 80, Math.min(M.H - hh + 80, c.y));
}
/* 훑어보기: 시각 t 의 순찰 모습만 */
function createPreviewState(s, t) {
  const v = createSim(s.patrol);
  v.t = t; for (let i = 0; i < 1; i++) step(v, {});
  return v;
}
size();
loadArt().then(() => { title(); requestAnimationFrame(loop); });
window.__theirbeat = { G, createSim, step, night, title };
