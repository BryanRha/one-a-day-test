// 남의 순찰 — 화면 흐름 · 입력 · 도둑 판 진행. 경비 판은 editor.js · 다시 보기는 replay.js
import * as M from './map.js?v=777828d376';
import { createSim, step, DT, nearLoot, nearKeyCar, nearDropped, nearAnchor, score, rewind, TUNE, TOOLS, phaseAt, taken } from './sim.js?v=777828d376';
import { newLog, logStep, quantInput } from './inputlog.js?v=777828d376';
import { newMeter, meterStep, meterEnd, tierOf } from './metrics.js?v=777828d376';
import { Night, loadArt, fmt, blueprint, resetBlueprint } from './render.js?v=777828d376';
import { unsafeRaster, STEPS, CELLS, ABS_TIME, DTV } from './validate.js?v=777828d376';
import { PERIOD, carAt } from './patrol.js?v=777828d376';
import { audioInit, audioFrame, audioQuiet, sfx, setSound, setVolume } from './audio.js?v=777828d376';
import * as PF from './platform.js?v=777828d376';
import { BOT_PATROLS } from '../data/bot_patrols.js?v=777828d376';
import { PARIS_PATROLS } from '../data/paris_patrols.js?v=777828d376';
import { LEVELS, blockOf, useLevel, usePatrolLevel } from '../levels/index.js?v=777828d376';
import { openEditor, editorPick } from './editor.js?v=777828d376';
import { openReplays, openReplay } from './replay.js?v=777828d376';
import { humanBot } from './bots.js?v=777828d376';
import * as NET from './net.js?v=777828d376';
import { t, getLang, setLang, onLangChange, applyDoc, displayName, whyText, escapeName, lootName, lk } from './i18n.js?v=777828d376';

const $ = id => document.getElementById(id);
const app = $('app'), cv = $('cv'), scr = $('scr'), hud = $('hud');
export const store = {
  get(k, d) { try { const v = localStorage.getItem('tb.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('tb.' + k, JSON.stringify(v)); } catch (e) { /* 저장 공간 부족: 오래된 다시 보기부터 지움 */ const r = store.get('replays', []); if (r.length > 2) { r.splice(0, 3); localStorage.setItem('tb.replays', JSON.stringify(r)); } } cloudSoon(); },
};
/* 데스크톱: 저장을 스팀 클라우드 폴더 파일에도(1.5초 묶음) · 시작할 때 파일 쪽이 더 새것이면 가져옴 */
const SAVE_KEYS = ['mine', 'best', 'replays', 'settings', 'keys', 'draft', 'draft.paris', 'stats', 'metrics'];
let cloudT = 0;
function cloudSoon() { if (!PF.desktop) return; clearTimeout(cloudT); cloudT = setTimeout(() => { const all = { v: 1, at: Date.now() }; for (const k of SAVE_KEYS) all[k] = store.get(k, null); try { localStorage.setItem('tb.savedAt', JSON.stringify(all.at)); } catch (e) { /* 무시 */ } PF.cloudSave(all); }, 1500); }
(function cloudHydrate() {
  const c = PF.cloudLoad(); if (!c || !c.at) return;
  if (c.at <= (store.get('savedAt', 0) || 0)) return;
  for (const k of SAVE_KEYS) if (c[k] != null) try { localStorage.setItem('tb.' + k, JSON.stringify(c[k])); } catch (e) { /* 무시 */ }
  try { localStorage.setItem('tb.savedAt', JSON.stringify(c.at)); } catch (e) { /* 무시 */ }
})();
export const settings = Object.assign({ fx: 'high', bright: 1, sound: true, tap: true, scale: 1, vol: { master: 0.8, music: 0.8, sfx: 0.9 }, display: 'window', win: [1600, 900], rumble: true, ui: 'full' }, store.get('settings', {}));
export const night = new Night(cv);
night.fx = settings.fx; night.bright = settings.bright;
setSound(settings.sound); setVolume(settings.vol); PF.setRumble(settings.rumble);
export const G = { level: store.get('level', 'b1'), start: 0, tool: store.get('tool', null), screen: 'title', sim: null, patrol: null, cam: { x: M.W / 2, y: 600, z: 1 }, paused: false, U: null, frame: null, rewindsLeft: 2, attract: null };
window.__G = G;

/* ── 화면 크기 ── */
export function size() {
  const wide = PF.isWide(); document.body.classList.toggle('pc', wide); G.wide = wide; G.side = settings.ui === 'clean' ? 0 : PF.SIDE();
  document.body.classList.toggle('clean', settings.ui === 'clean');
  document.documentElement.style.setProperty('--side', G.side + 'px');
  const r = app.getBoundingClientRect(); night.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, settings.fx === 'high' ? 2.5 : 1.5) * (settings.scale || 1));
  return r;
}
window.addEventListener('resize', size);

/* ── 순찰 목록 ── */
export const allPatrols = () => [...store.get('mine', []), ...BOT_PATROLS, ...PARIS_PATROLS];
if (!LEVELS[G.level]) G.level = 'b1';
const stars = (n) => '<span class="stars">' + [0, 1, 2].map(i => i < n ? '★' : '<span class="off">★</span>').join('') + '</span>';
const diffName = d => t('diff.' + (d < 0.15 ? 0 : d < 0.3 ? 1 : d < 0.45 ? 2 : d < 0.6 ? 3 : 4));

/* ── 화면들 ── */
export function show(html, cls = '') { scr.innerHTML = `<div class="screen ${cls}">${html}</div>`; return scr.firstChild; }
function title() {
  G.screen = 'title'; hud.classList.add('hide'); audioQuiet();
  startAttract();
  const el = show(`
    <h1>${t('title.h1')}</h1><div class="en">${t('title.sub')}</div>
    <p>${t('title.pitch')}</p>
    <button class="big amber" id="go">${t('title.go')} <small>${t('title.goSub')}</small></button>
    <button class="big bpb" id="ed">${t('title.ed')} <small>${t('title.edSub')}</small></button>
    <div class="row"><button class="ghost small" id="rp">${t('c.replays')}</button><button class="ghost small" id="sk">${t('title.skins')}</button><button class="ghost small" id="st">${t('c.settings')}</button>${PF.desktop ? `<button class="ghost small" id="qt">${t('title.quit')}</button>` : ''}</div>`, 'title');
  const qt = el.querySelector('#qt'); if (qt) qt.onclick = () => PF.quitGame();
  /* 내 건물 소식(서버): 내 순찰에 들어온 도둑 */
  if (NET.net.on && store.get('mine', []).some(p => p.serverId)) NET.news(store.get('newsAt', null)).then(r => {
    if (!r.ok || !r.count || G.screen !== 'title') return;
    const p = el.querySelector('p'); if (p) p.insertAdjacentHTML('afterend', `<div class="news">${t('title.news', { n: r.count, caught: r.caught, escaped: r.escaped })}</div>`);
    store.set('newsAt', new Date().toISOString());
  });
  if (PF.device() === 'pad' || PF.device() === 'kb') el.querySelector('#go').focus();
  el.querySelector('#go').onclick = () => { audioInit(); sfx.tap(); list(); };
  el.querySelector('#ed').onclick = () => { audioInit(); sfx.tap(); editorPick(); }; /* 지도 고르기 → 경비 판 */
  el.querySelector('#rp').onclick = () => { audioInit(); sfx.tap(); stopAttract(); openReplays(); };
  el.querySelector('#sk').onclick = () => { audioInit(); sfx.tap(); skins(); };
  el.querySelector('#st').onclick = () => { audioInit(); sfx.tap(); settingsScreen(); };
}
export { title };
function list() {
  G.screen = 'list';
  const best = store.get('best', {});
  const items = allPatrols().map((p, i) => [p, i]).filter(([p]) => blockOf(p) === G.level).map(([p, i]) => {
    const st = p.stats || {}, mine = p.author === 'me';
    return `<button class="item" data-i="${i}"><div><div class="nm">${displayName(p.name)}${mine ? '' : `<span class="diff">${diffName(st.diff ?? 0.5)}</span>`}</div>
      <div class="meta">${mine ? t('c.byMe') : t('c.byBot')} · ${st.tests ? t('list.tests', { tests: st.tests, caught: st.caught }) : t('list.noTests')}${st.room != null ? ' · ' + t('list.room', { v: t(st.room > 0.8 ? 'room.wide' : st.room > 0.45 ? 'room.mid' : 'room.tight') }) : ''}</div></div>
      <div class="rt">${stars(best[p.id] || 0)}</div></button>`;
  }).join('');
  const lvTabs = `<div class="lvtabs">${Object.keys(LEVELS).map(id => `<button data-lv="${id}" class="${G.level === id ? 'on' : ''}">${t('lv.' + id)}</button>`).join('')}</div>`;
  const el = show(`<div class="sheet"><h2>${t('list.h')}</h2>${lvTabs}<p class="sub">${G.level === 'b1' ? t('list.sub') : t('list.sub.' + G.level)}</p>
    ${NET.net.on ? `<button class="big bpb" id="other">${t('list.other')} <small>${t('list.otherSub')}</small></button><p class="note" id="otherMsg"></p>` : ''}
    <div class="list">${items}</div><button class="ghost small big" id="bk">${t('c.back')}</button></div>`);
  el.querySelectorAll('.item').forEach(b => b.onclick = () => { sfx.tap(); G.run = null; intro(allPatrols()[+b.dataset.i]); });
  /* 키보드 · 패드: 지도 탭이 아니라 첫 순찰에 초점(탭은 위로 올라가면 닿음) */
  if ((PF.device() === 'pad' || PF.device() === 'kb') && el.querySelector('.item')) el.querySelector('.item').focus();
  el.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { sfx.tap(); G.level = b.dataset.lv; store.set('level', G.level); G.start = 0; startAttract(); list(); const f = scr.querySelector(`[data-lv="${G.level}"]`); if (f && PF.device() !== 'touch') f.focus(); });
  const ot = el.querySelector('#other');
  if (ot) ot.onclick = async () => {
    sfx.tap(); ot.disabled = true; el.querySelector('#otherMsg').textContent = t('list.fetching');
    const r = await NET.assign();
    if (G.screen !== 'list') return;
    if (!r.ok) { ot.disabled = false; el.querySelector('#otherMsg').textContent = whyText(r.why); sfx.deny(); return; }
    G.run = r.run; intro(r.patrol);
  };
  el.querySelector('#bk').onclick = () => { sfx.tap(); title(); };
}
/* 도둑 도구 해금(사업 11-30: 팔지 않음 · 플레이로만): 미끼는 처음부터 · 방해기는 탈출 3번 뒤 */
const JAM_AT = 3;
const jamOpen = () => (store.get('stats', {}).escapes || 0) >= JAM_AT;
/* 도구 이름 · 설명 글 키(밧줄은 걸 자리가 있는 지도만 · 안경 · 밧줄은 회색 상자 시험이라 처음부터 열림 — 해금은 캠페인 붙을 때) */
const toolKey = (k, full) => 'tool.' + k + (full ? 'Full' : '');
const toolsHere = () => ['lure', 'jam', ...(M.ANCHORS.length ? ['rope'] : []), 'ir'];
function intro(patrol) {
  if (G.tool === 'jam' && !jamOpen()) G.tool = null;
  G.test = null; usePatrolLevel(patrol); if (G.tool && !toolsHere().includes(G.tool)) G.tool = null;
  G.screen = 'intro'; G.patrol = patrol;
  usePatrolLevel(patrol); if (G.attract && blockOf(G.attract.patrol) !== M.LEVEL.id) { G.attract = createSim(patrol); G.attractBot = humanBot(3, { careful: 1, greed: 0.9 }); } /* 소개 글 · 시작 자리는 그 순찰의 지도 */
  if (G.start >= M.STARTS.length) G.start = 0;
  const st = patrol.stats || {};
  const startSeg = M.STARTS.length > 1 ? `<div class="set"><div>${t('intro.start')}<small>${t('start.' + M.STARTS[G.start].id + 'd')}</small></div><div class="seg" id="sp">${M.STARTS.map((q, i) => `<button data-s="${i}" class="${G.start === i ? 'on' : ''}">${q.id} ${t('start.' + q.id)}</button>`).join('')}</div></div>` : '';
  const el = show(`<div class="sheet"><h2>${displayName(patrol.name)}</h2>
    <p class="sub">${patrol.author === 'me' ? t('c.byMe') : patrol.author === 'other' ? t('c.byOther') : t('c.byBot')} · ${t('intro.meta', { car: patrol.car ? 1 : 0, guards: patrol.guards.length, cams: patrol.cams.length, bars: patrol.bars.length })}</p>
    <div class="kv"><span>${t('intro.targets')}</span><b>${lk('intro.targetsV')}</b></div>
    <div class="kv"><span>${t('intro.exits')}</span><b>${lk('intro.exitsV')}</b></div>
    <div class="kv"><span>${t('intro.stars')}</span><b>${t('intro.starsV', { par: fmt(M.PAR || TUNE.par) })}</b></div>
    <p class="note">${lk('intro.note')}</p>${M.SCHED ? `<p class="note">${t('line.legend', { ebb: t('line.ebb'), close: t('line.close'), lights: t('line.lights') })}</p>` : ''}${startSeg}
    <div class="set" style="flex-wrap:wrap"><div>${t('intro.tool')}<small>${!jamOpen() ? t('intro.jamLocked', { n: JAM_AT, now: (store.get('stats', {}).escapes || 0) }) : ''}${t(G.tool ? 'intro.' + G.tool + 'Desc' : 'intro.noneDesc')}</small></div><div class="seg" id="tl" style="flex-wrap:wrap;width:100%;margin-top:8px">${[['', t('tool.none')], ...toolsHere().map(k => [k, t(toolKey(k))])].map(([v, l]) => `<button data-v="${v}" class="${(G.tool || '') === v ? 'on' : ''}" ${v === 'jam' && !jamOpen() ? 'disabled style="opacity:.4"' : ''}>${v === 'jam' && !jamOpen() ? '🔒 ' : ''}${l}</button>`).join('')}</div></div>
    <button class="big amber" id="go">${t('intro.go')}</button>
    <div class="row"><button class="ghost small" id="now">${t('intro.now')}</button><button class="ghost small" id="bk">${t('c.otherPatrol')}</button></div></div>`);
  el.querySelector('#go').onclick = () => { sfx.tap(); begin(patrol, true); };
  el.querySelectorAll('#tl button').forEach(b => b.onclick = () => { sfx.tap(); G.tool = b.dataset.v || null; store.set('tool', G.tool); intro(patrol); const f = scr.querySelector(`#tl [data-v="${b.dataset.v}"]`); if (f && PF.device() !== 'touch') f.focus(); });
  el.querySelector('#now').onclick = () => { sfx.tap(); begin(patrol, false); };
  el.querySelectorAll('#sp button').forEach(b => b.onclick = () => { sfx.tap(); G.start = +b.dataset.s; intro(patrol); const f = scr.querySelector(`#sp [data-s="${b.dataset.s}"]`); if (f && PF.device() !== 'touch') f.focus(); });
  el.querySelector('#bk').onclick = () => { sfx.tap(); list(); };
}
/* 시험 침투(방어 플랜 편집기): 내 플랜을 내가 털어 봄 — 결과 · 다시 보기 · 별 · 통계 · 시험 기록 · 서버 어디에도 안 남김 · 끝나면 back(편집기) */
export function testRun(patrol, back) { stopAttract(); G.run = null; G.test = { back }; if (G.start >= M.STARTS.length) G.start = 0; if (G.tool && !toolsHere().includes(G.tool)) G.tool = null; begin(patrol, false); }
/* 판 시작: 창밖에서 순찰 한 바퀴 훑기(빨리 감기) → 잠입 */
function begin(patrol, preview) {
  stopAttract();
  G.patrol = patrol; G.sim = createSim(patrol, { tool: G.tool, start: G.start }); G.log = newLog(G.tool, M.STARTS.length > 1 ? G.start : 0); G.rwFlag = false; G.rewindsLeft = 2; G.paused = false; night.trail = [];
  G.meter = G.test ? null : newMeter(); G.runId = Date.now() + '-' + Math.floor(Math.random() * 1e4); /* 시험 기록(지표) — 되감기해도 같은 판 */
  G.U = null; setTimeout(() => { G.U = unsafeRaster(patrol); }, 30);
  scr.innerHTML = '';
  if (preview) {
    G.screen = 'preview'; G.prevT = 0;
    const el = show(`<div style="margin-top:auto;padding:0 18px calc(env(safe-area-inset-bottom) + 24px)"><div class="card" style="position:static;max-width:none;margin-bottom:10px">${t('prev.card')}<small>${t('prev.legend')}</small></div><button class="big ghost" id="sk">${t('prev.skip')}</button></div>`);
    el.querySelector('#sk').onclick = () => { sfx.tap(); play(); };
  } else play();
}
function play() {
  G.screen = 'play'; scr.innerHTML = ''; hud.classList.remove('hide');
  const st = G.patrol.stats || {};
  $('hInfo').innerHTML = `<small>${t('play.info', { who: G.patrol.author === 'me' ? t('play.whoMe') : t('play.whoBot') })}</small>${st.tests ? t('play.tests', { tests: st.tests, caught: st.caught }) : displayName(G.patrol.name)}`;
  $('hInfo').style.opacity = 1; setTimeout(() => { if ($('hInfo')) $('hInfo').style.opacity = 0; }, 5000);
  sideTitle(); keysHtml = '';
  G.cam = { x: G.sim.p.x, y: G.sim.p.y, z: 1 };
}
/* PC 오른쪽 판 머리: 순찰 이름 · 구성 */
function sideTitle() { if (!G.patrol) return; $('sName').textContent = displayName(G.patrol.name); $('sMeta').textContent = t('play.sideMeta', { who: G.patrol.author === 'me' ? t('c.byMe') : t('c.byBot'), car: G.patrol.car ? 1 : 0, guards: G.patrol.guards.length, cams: G.patrol.cams.length }); }
/* 시험 기록(tb.metrics · 기획서 4-3): 판마다 요약 한 줄 + 입력 기록(30KB 안이면 — 도구가 다시 돌려 다시 셈) · 되감기하면 같은 줄을 고침 · 200판까지 */
const METRICS_MAX = 200;
function metricsSave(extra) {
  const all = store.get('metrics', []), k = all.findIndex(r => r.id === G.runId);
  if (k < 0 && !G.sim) return;
  const prev = k >= 0 ? all[k] : null, s = G.sim;
  const runIdx = prev ? prev.runIdx : 1 + all.filter(r => r.block === M.LEVEL.id).length;
  const firstTry = prev ? prev.firstTry : !all.some(r => r.patrol === G.patrol.id);
  const logStr = JSON.stringify(G.log);
  const row = { ...(prev || {}), ...meterEnd({ ...G.meter, rope: 0, ir: 0 }, s), id: G.runId, at: Date.now(), patrol: G.patrol.id, author: G.patrol.author, diff: G.patrol.stats ? G.patrol.stats.diff ?? null : null, tier: tierOf(G.patrol.stats ? G.patrol.stats.diff : null), runIdx, firstTry, log: logStr.length < 30000 ? G.log : null, patrolData: G.patrol.author === 'bot' ? null : G.patrol, ...extra };
  if (k >= 0) all[k] = row; else all.push(row);
  while (all.length > METRICS_MAX) all.shift();
  store.set('metrics', all);
}
function result() {
  const s = G.sim, sc = score(s), ok = s.over === 'escaped';
  if (G.test) return testResult(s, sc, ok);
  saveReplay(s, 'thief'); metricsSave(); G.resultAt = performance.now();
  if (ok) { const best = store.get('best', {}); best[G.patrol.id] = Math.max(best[G.patrol.id] || 0, sc.n); store.set('best', best); }
  steamResult(s, sc, ok);
  if (ok) finishRun();
  G.screen = 'result'; hud.classList.add('hide'); audioQuiet();
  const close = s.p.bag.length > 0 ? t('res.closeBag') : t('res.closeRead');
  /* 가방 규칙이 있는 지도: 들고 나온 것 / 두고 온 것 */
  const names = a => a.length ? a.map(b => lootName(b.id)).join(' · ') : t('res.none');
  const bagRows = M.BAG ? `<div class="kv"><span>${t('res.kept')}</span><b>${names(s.p.bag)}</b></div><div class="kv"><span>${t('res.left')}</span><b>${names(s.dropped || [])}</b></div>` : '';
  const el = show(ok ? `<div class="sheet result"><h2>${t('res.escaped')}</h2><p class="sub">${t('res.via', { exit: escapeName(s.escape), time: fmt(s.t) })}</p>
      <div class="bigstars"><div class="${sc.stars[0] ? 'on' : ''}"><b>★</b>${t('res.starAll')}</div><div class="${sc.stars[1] ? 'on' : ''}"><b>★</b>${t('res.starUnseen')}</div><div class="${sc.stars[2] ? 'on' : ''}"><b>★</b>${t('res.starPar', { par: fmt(M.PAR || TUNE.par) })}</div></div>
      ${bagRows}<div class="kv"><span>${t('res.haul')}</span><b>${sc.loot.toLocaleString()}</b></div><div class="kv"><span>${t('res.peak')}</span><b>${t('res.level', { n: s.maxWanted })}</b></div>
      <button class="big amber" id="next">${t('res.next')}</button><div class="row"><button class="ghost small" id="again">${t('res.again')}</button><button class="ghost small" id="rp">${t('c.replays')}</button></div></div>`
    : `<div class="sheet result"><h2>${t('res.caught')}</h2><p class="sub">${close} ${t('res.lasted', { time: fmt(s.t), bag: s.p.bag.length, all: M.LOOT.length })}</p>
      <button class="big amber" id="rw" ${G.rewindsLeft > 0 && s.snaps.length ? '' : 'disabled style="opacity:.4"'}>${t('res.rewind')} <small>${t('res.rewindLeft', { n: G.rewindsLeft })}</small></button>
      <div class="row"><button class="ghost small" id="again">${t('res.restartFree')}</button><button class="ghost small" id="rp">${t('c.replays')}</button></div>
      <button class="ghost small big" id="next">${t('c.otherPatrol')}</button>
      <p class="note">${t('res.rewindNote')}</p></div>`, 'result');
  const again = () => metricsSave({ again: performance.now() - G.resultAt < 5000 }); /* 스스로 '한 판 더'(5초 안) */
  el.querySelector('#again').onclick = () => { sfx.tap(); again(); finishRun(); begin(G.patrol, false); };
  el.querySelector('#next').onclick = () => { sfx.tap(); again(); finishRun(); list(); };
  if (G.runMsg) el.querySelector('h2').insertAdjacentHTML('afterend', `<p class="note srv">${G.runMsg}</p>`);
  el.querySelector('#rp').onclick = () => { sfx.tap(); openReplay(store.get('replays', []).slice(-1)[0], () => result()); };
  const rw = el.querySelector('#rw');
  if (rw) rw.onclick = () => { if (G.rewindsLeft <= 0) return; G.rewindsLeft--; rewind(G.sim); G.rwFlag = true; sfx.rewind(); night.trail = []; play(); };
}
/* 시험 침투 결과: 저장 없이 — 다시(되감기 포함) · 플랜으로 돌아가기 */
function testResult(s, sc, ok) {
  G.screen = 'result'; hud.classList.add('hide'); audioQuiet();
  const el = show(`<div class="sheet result"><h2>${t(ok ? 'res.escaped' : 'res.caught')}</h2><p class="sub">${t('test.sub', { time: fmt(s.t), w: s.maxWanted })}</p>
    ${!ok ? `<button class="big amber" id="rw" ${G.rewindsLeft > 0 && s.snaps.length ? '' : 'disabled style="opacity:.4"'}>${t('res.rewind')} <small>${t('res.rewindLeft', { n: G.rewindsLeft })}</small></button>` : ''}
    <button class="big ${ok ? 'amber' : 'bpb'}" id="bp">${t('test.back')}</button><div class="row"><button class="ghost small" id="again">${t('res.again')}</button></div><p class="note">${t('test.note')}</p></div>`, 'result');
  el.querySelector('#bp').onclick = () => { sfx.tap(); const b = G.test.back; G.test = null; b(); };
  el.querySelector('#again').onclick = () => { sfx.tap(); begin(G.patrol, false); };
  const rw = el.querySelector('#rw'); if (rw) rw.onclick = () => { if (G.rewindsLeft <= 0) return; G.rewindsLeft--; rewind(G.sim); G.rwFlag = true; sfx.rewind(); night.trail = []; play(); };
}
/* 스팀 업적 · 통계 · 순위표(계정이 없으면 아무 일도 안 함 · 이름표는 docs/steam.md) */
function steamResult(s, sc, ok) {
  const st = store.get('stats', { runs: 0, escapes: 0, loot: 0, caught: 0 });
  st.runs++; if (ok) { st.escapes++; st.loot += sc.loot; } else st.caught++;
  store.set('stats', st);
  PF.steam.stat('runs', st.runs); PF.steam.stat('escapes', st.escapes); PF.steam.stat('loot_total', st.loot);
  if (ok) {
    PF.steam.achieve('ESCAPE_FIRST');
    if (sc.n === 3) PF.steam.achieve('THREE_STARS');
    if (s.maxWanted === 0 && s.p.bag.length === M.LOOT.length) PF.steam.achieve('GHOST');
    if (s.maxWanted === 3) PF.steam.achieve('ESCAPE_WANTED3');
    if (s.rewinds === 0 && s.escape === 'stairs') PF.steam.achieve('STAIRS');
    if (st.escapes >= 25) PF.steam.achieve('ESCAPE_25');
    PF.steam.board('loot_total', st.loot);
    if (sc.n === 3) PF.steam.board('fastest_3star', Math.round(s.t * 1000));
  }
}
/* 서버 판 결과 보내기: 탈출하면 바로 · 잡히면 되감기를 안 고르고 떠날 때. 서버가 입력 기록을 다시 돌려 확인 */
function finishRun() {
  if (!G.run) return;
  const run = G.run, log = G.log, claim = { over: G.sim.over || 'quit', t: G.sim.t }; G.run = null; G.runMsg = t('srv.sending');
  NET.report(run, log, claim).then(r => {
    G.runMsg = r.ok ? t('srv.ok', { res: t(r.result === 'escaped' ? 'srv.escaped' : r.result === 'caught' ? 'srv.caught' : 'srv.quit'), stars: r.stars, d: (r.dRating >= 0 ? '+' : '') + r.dRating, nc: r.counted ? '' : t('srv.notCounted') }) : t('srv.fail', { why: whyText(r.why) });
    const n = scr.querySelector('.srv'); if (n) n.textContent = G.runMsg; else if (G.screen === 'result') { const h = scr.querySelector('h2'); if (h) h.insertAdjacentHTML('afterend', `<p class="note srv">${G.runMsg}</p>`); }
  });
}
export function saveReplay(s, kind, extra = {}) {
  const r = store.get('replays', []);
  const fr = s.frames.filter((f, i) => i % 2 === 0 || i === s.frames.length - 1);
  r.push({ id: Date.now() + '' + Math.floor(Math.random() * 1000), kind, block: M.LEVEL.id, patrol: s.patrol.id, name: s.patrol.name, over: s.over, t: Math.round(s.t), bag: s.p.bag.length, date: Date.now(), frames: fr, events: s.events.filter(e => ['spotted', 'loot', 'caught', 'escaped', 'enter', 'exit', 'wantedUp'].includes(e.type)).map(e => ({ t: Math.round(e.t * 10) / 10, type: e.type, x: Math.round(e.x), y: Math.round(e.y), w: e.w })), patrolData: s.patrol.author === 'bot' ? null : s.patrol, ...extra });
  while (r.length > 14) r.shift();
  store.set('replays', r);
}
/* 설정: 화면(창 · 해상도 · 렌더 배율 · 빛 · 밝기) · 소리(전체 · 음악 · 효과) · 조작(키 바꾸기 · 패드 · 진동 · 탭 이동) */
let setTab = 'screen';
/* 언어 고르기: 각 언어는 제 말로 적음 */
const langSeg = () => `<div class="seg lang">${['ko', 'en'].map(l => `<button data-lang="${l}" class="${getLang() === l ? 'on' : ''}">${t('lang.' + l)}</button>`).join('')}</div>`;
function settingsScreen(back = title) {
  G.screen = G.screen === 'play' ? 'play' : 'settings';
  const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, l]) => `<button data-v="${v}" class="${String(settings[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const slider = (k, l) => `<div class="set"><div>${l}</div><div class="vol"><input type="range" min="0" max="100" step="1" data-vol="${k}" value="${Math.round(settings.vol[k] * 100)}"><b>${Math.round(settings.vol[k] * 100)}</b></div></div>`;
  let body = '';
  if (setTab === 'screen') {
    if (G.wide) {
      body += `<div class="set"><div>${t('set.display')}<small>${PF.desktop ? t('set.displayF11') : t('set.displayWeb')}</small></div>${seg('display', PF.desktop ? [['window', t('set.window')], ['borderless', t('set.borderless')], ['fullscreen', t('set.fullscreen')]] : [['window', t('set.window')], ['fullscreen', t('set.fullscreen')]])}</div>`;
      if (PF.desktop) body += `<div class="set"><div>${t('set.winSize')}<small>${t('set.winSizeSub')}</small></div>${seg('win', PF.WINDOW_SIZES.map(z => [z.join('x'), z.join('×')]))}</div>`;
    }
    body += `<div class="set"><div>${t('set.lang')}</div>${langSeg()}</div>
      <div class="set"><div>${t('set.scale')}<small>${t('set.scaleSub')}</small></div>${seg('scale', [[1, '100%'], [0.75, '75%'], [0.5, '50%']])}</div>
      <div class="set"><div>${t('set.fx')}<small>${t('set.fxSub')}</small></div>${seg('fx', [['high', t('set.high')], ['low', t('set.low')]])}</div>
      <div class="set"><div>${t('set.bright')}<small>${t('set.brightSub')}</small></div>${seg('bright', [[1, t('set.normal')], [1.25, t('set.brighter')], [1.5, t('set.brightest')]])}</div>
      <div class="set"><div>${t('set.ui')}<small>${t('set.uiSub')}</small></div>${seg('ui', [['full', t('set.normal')], ['clean', t('set.uiClean')]])}</div>
      <div class="set"><div>${t('set.testLog')}<small>${t('set.testLogSub', { n: store.get('metrics', []).length })}</small></div><div class="seg"><button id="mx">${t('set.testExport')}</button><button id="mc">${t('set.testClear')}</button></div></div>`;
  } else if (setTab === 'sound') {
    body += `<div class="set"><div>${t('set.sound')}</div>${seg('sound', [[true, t('c.on')], [false, t('c.off')]])}</div>` + slider('master', t('set.master')) + slider('music', t('set.music')) + slider('sfx', t('set.sfx'));
  } else {
    const pad = PF.pad.on;
    body += `<p class="sub">${t('set.keysHelp')}</p><div class="keys">${PF.ACTIONS.map(([a, l]) => `<div class="krow"><span>${t(l)}</span>${[0, 1].map(i => `<button class="kb" data-a="${a}" data-i="${i}">${PF.keyName(PF.keymap[a][i])}</button>`).join('')}</div>`).join('')}</div>
      <div class="row"><button class="ghost small" id="kreset">${t('set.keysReset')}</button></div>
      <div class="set"><div>${t('set.pad')}<small>${pad ? t('set.padOn', { name: PF.pad.name.slice(0, 40) }) : t('set.padOff')} · ${t('set.padHelp')}</small></div></div>
      <div class="set"><div>${t('set.rumble')}</div>${seg('rumble', [[true, t('c.on')], [false, t('c.off')]])}</div>
      <div class="set"><div>${G.wide ? t('set.clickMove') : t('set.tapMove')}<small>${t('set.tapSub')}</small></div>${seg('tap', [[true, t('c.on')], [false, t('c.off')]])}</div>`;
  }
  const el = show(`<div class="sheet settings"><h2>${t('c.settings')}</h2>
    <div class="tabs">${[['screen', t('set.tab.screen')], ['sound', t('set.tab.sound')], ['ctl', t('set.tab.ctl')]].map(([k, l]) => `<button data-tab="${k}" class="${setTab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${body}<button class="ghost small big" id="bk">${t('c.back')}</button></div>`);
  const again = () => { const f = document.activeElement && document.activeElement.dataset; const sel = f && (f.tab ? `[data-tab="${f.tab}"]` : f.lang ? `[data-lang="${f.lang}"]` : f.v != null ? `[data-k="${document.activeElement.parentNode.dataset.k}"] [data-v="${f.v}"]` : f.a ? `[data-a="${f.a}"][data-i="${f.i}"]` : null); settingsScreen(back); if (sel) { const n = scr.querySelector(sel); if (n) n.focus(); } };
  el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sfx.tap(); setTab = b.dataset.tab; again(); });
  /* 언어: 바꾸면 문서(<html lang> · 고정 글)와 지금 화면을 다시 그림 */
  el.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { sfx.tap(); setLang(b.dataset.lang); again(); });
  el.querySelectorAll('.seg[data-k]').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = sg.dataset.k, raw = b.dataset.v;
    settings[k] = k === 'win' ? raw.split('x').map(Number) : raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw;
    store.set('settings', settings); night.fx = settings.fx; night.bright = settings.bright; setSound(settings.sound); PF.setRumble(settings.rumble);
    if (k === 'display' || k === 'win') PF.setDisplay(settings.display, settings.win);
    size(); sfx.tap(); again();
  }));
  el.querySelectorAll('[data-vol]').forEach(r => { r.oninput = () => { settings.vol[r.dataset.vol] = r.value / 100; r.nextElementSibling.textContent = r.value; setVolume(settings.vol); }; r.onchange = () => { store.set('settings', settings); sfx.tap(); }; });
  el.querySelectorAll('.kb').forEach(b => b.onclick = () => {
    b.textContent = t('set.pressKey'); b.classList.add('wait');
    PF.captureKey(code => { if (code !== 'Escape' || b.dataset.a === 'pause') PF.bindKey(b.dataset.a, +b.dataset.i, code); sfx.tap(); again(); });
  });
  const kr = el.querySelector('#kreset'); if (kr) kr.onclick = () => { PF.resetKeys(); sfx.tap(); again(); };
  /* 시험 기록 내보내기: 클립보드 + 파일(tools/metrics.mjs --from 파일 로 요약) · 지우기는 두 번 눌러야 */
  const mx = el.querySelector('#mx'); if (mx) mx.onclick = () => { sfx.tap(); const n = exportMetrics(); mx.textContent = t('set.testDone', { n }); };
  const mc = el.querySelector('#mc'); if (mc) mc.onclick = () => { sfx.tap(); if (mc.dataset.sure) { store.set('metrics', []); again(); } else { mc.dataset.sure = 1; mc.textContent = t('set.testClearSure'); } };
  el.querySelector('#bk').onclick = () => { sfx.tap(); back(); };
}
export function exportMetrics() {
  const runs = store.get('metrics', []), body = JSON.stringify({ v: 1, kind: 'theirbeat-metrics', at: new Date().toISOString(), lang: getLang(), runs });
  try { navigator.clipboard && navigator.clipboard.writeText(body).catch(() => {}); } catch (e) { /* 클립보드 막힘: 파일로만 */ }
  try { const a = document.createElement('a'), d = new Date(); a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' })); a.download = `theirbeat-metrics-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e) { /* 내려받기 막힘 */ }
  return runs.length;
}
function skins() {
  /* 꾸미기는 플레이로만 열림(사업 11-30: 상점 · 결제 자리 없음) */
  const st = store.get('stats', { escapes: 0, runs: 0 }), stars = Object.values(store.get('best', {})).reduce((a, b) => a + b, 0);
  const it = [['#62e3cb', 0, ''], ['#3b5bdb', st.escapes >= 5, t('skin.needEsc', { n: 5 })], ['#d9822b', stars >= 15, t('skin.needStars', { n: 15 })], ['#7a8fa6', st.escapes >= 10, t('skin.needEsc', { n: 10 })], ['#f1f3f5', store.get('mine', []).length >= 3, t('skin.needPatrols', { n: 3 })], ['#ffd8a8', stars >= 30, t('skin.needStars', { n: 30 })]].map(([c, ok, need], i) => [t('skin.' + i), c, i === 0 ? t('skin.owned') : ok ? t('skin.open') : t('skin.locked', { need })]);
  const el = show(`<div class="sheet"><h2>${t('skin.h')}</h2><p class="sub">${t('skin.sub')}</p>
    <div class="shop">${it.map(([n, c, p]) => `<div><i style="--c:${c}"></i>${n}<small>${p}</small></div>`).join('')}</div>
    <p class="note">${t('skin.note')}</p><button class="ghost small big" id="bk">${t('c.back')}</button></div>`);
  el.querySelector('#bk').onclick = () => { sfx.tap(); title(); };
}
function pauseMenu() {
  G.paused = true;
  const el = show(`<div class="sheet"><h2>${t('pause.h')}</h2><p class="sub">${t('pause.sub')}</p><button class="big amber" id="c">${t('pause.resume')}</button><div class="row"><button class="ghost small" id="r">${t('c.restart')}</button><button class="ghost small" id="o">${t('c.settings')}</button><button class="ghost small" id="q">${t('pause.quit')}</button></div></div>`);
  el.querySelector('#o').onclick = () => { sfx.tap(); settingsScreen(pauseMenu); };
  el.querySelector('#c').onclick = () => { scr.innerHTML = ''; G.paused = false; keyActWas = true; };
  el.querySelector('#r').onclick = () => { begin(G.patrol, false); };
  el.querySelector('#q').onclick = () => { G.paused = false; if (G.test) { const b = G.test.back; G.test = null; b(); } else title(); };
  setTimeout(() => { const c = el.querySelector('#c'); if (c && PF.device() !== 'touch') c.focus(); }, 0);
}

/* ── 입력 ──
   폰: 왼손 아무 데나 대고 밀기(가상 스틱) · 짧게 톡 = 그 자리까지 걷기 · 털기/숨기 버튼
   PC: 키보드(바꿀 수 있음) · 마우스(누른 채 끌면 커서 쪽으로 · 짧게 누르면 그 자리까지 · 오른쪽 = 숨기/타기) · 게임패드 */
const inp = { mx: 0, my: 0, act: false, sec: false, boost: false, tool: false, drop: false, tap: null };
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, t0: 0, on: false };
const mouse = { down: false, x: 0, y: 0, t0: 0, ox: 0, oy: 0, follow: false };
const touch = $('touch'), stickEl = $('stick'), knob = stickEl.querySelector('.knob');
const toWorldPx = (cx, cy) => { const r = app.getBoundingClientRect(), c = G.cam; return { x: c.x + (cx - r.left - r.width / 2) / c.z, y: c.y + (cy - r.top - r.height / 2) / c.z / (night.k || 1) }; };
touch.addEventListener('contextmenu', e => e.preventDefault());
touch.addEventListener('pointerdown', e => {
  audioInit();
  if (G.screen !== 'play' || G.paused) return;
  if (e.pointerType === 'mouse') {
    if (e.button === 2) { inp.sec = true; return; }
    if (e.button !== 0) return;
    Object.assign(mouse, { down: true, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, t0: performance.now(), follow: false });
    touch.setPointerCapture(e.pointerId); return;
  }
  if (stick.id !== null) return;
  stick.id = e.pointerId; stick.ox = stick.x = e.clientX; stick.oy = stick.y = e.clientY; stick.t0 = performance.now(); stick.on = false;
  touch.setPointerCapture(e.pointerId);
});
touch.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; if (mouse.down && Math.hypot(mouse.x - mouse.ox, mouse.y - mouse.oy) > 12) mouse.follow = true; return; }
  if (e.pointerId !== stick.id) return;
  stick.x = e.clientX; stick.y = e.clientY;
  if (!stick.on && Math.hypot(stick.x - stick.ox, stick.y - stick.oy) > 10) { stick.on = true; const r = app.getBoundingClientRect(); stickEl.style.left = (stick.ox - r.left - 56) + 'px'; stickEl.style.top = (stick.oy - r.top - 56) + 'px'; stickEl.style.bottom = 'auto'; stickEl.classList.add('on'); }
});
const endStick = e => {
  if (e.pointerType === 'mouse') {
    if (!mouse.down) return;
    if (!mouse.follow && performance.now() - mouse.t0 < 260 && G.sim && G.sim.p.mode === 'foot') inp.tap = toWorldPx(mouse.ox, mouse.oy);
    mouse.down = false; mouse.follow = false; return;
  }
  if (e.pointerId !== stick.id) return;
  if (!stick.on && performance.now() - stick.t0 < 260 && settings.tap && G.sim && G.sim.p.mode === 'foot') inp.tap = toWorldPx(stick.ox, stick.oy);
  stick.id = null; stick.on = false; stickEl.classList.remove('on'); stickEl.style.left = ''; stickEl.style.top = ''; stickEl.style.bottom = ''; knob.style.transform = '';
};
touch.addEventListener('pointerup', endStick); touch.addEventListener('pointercancel', endStick);
const bPri = $('bPri'), bSec = $('bSec');
const denyRob = () => { if (G.sim && G.sim.p.mode === 'foot' && !nearLoot(G.sim) && nearKeyCar(G.sim) < 0 && nearDropped(G.sim) < 0) { toast(t('hud.denyRob')); sfx.deny(); } };
bPri.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); inp.act = true; bPri.classList.add('press'); if (G.sim && G.sim.p.mode === 'car') inp.boost = true; else denyRob(); });
const priUp = () => { inp.act = false; bPri.classList.remove('press'); };
bPri.addEventListener('pointerup', priUp); bPri.addEventListener('pointerleave', priUp); bPri.addEventListener('pointercancel', priUp);
bSec.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); inp.sec = true; });
const bTool = $('bTool');
bTool.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); inp.tool = true; });
const bDrop = $('bDrop');
bDrop.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); inp.drop = true; });
$('bPause').onclick = () => { if (G.screen === 'play') pauseMenu(); };
window.addEventListener('keydown', () => audioInit());
/* 한 프레임 입력 모음: 터치 스틱 > 마우스 > 키보드 · 패드 */
let keyActWas = false;
function readInput(s) {
  let mx = 0, my = 0;
  if (stick.on) { const dx = stick.x - stick.ox, dy = stick.y - stick.oy, l = Math.hypot(dx, dy), m = Math.min(1, l / 50); if (l > 0) { mx = dx / l * m; my = dy / l * m; } knob.style.transform = `translate(${dx / Math.max(1, l) * Math.min(l, 40)}px, ${dy / Math.max(1, l) * Math.min(l, 40)}px)`; }
  else if (mouse.down && (mouse.follow || performance.now() - mouse.t0 > 260)) {
    /* 마우스: 내 몸에서 커서까지 · 멀면(160px+) 뛰기 */
    const r = app.getBoundingClientRect(), c = G.cam, px = r.left + r.width / 2 + (s.p.x - c.x) * c.z, py = r.top + r.height / 2 + (s.p.y - c.y) * c.z * (night.k || 1);
    const dx = mouse.x - px, dy = mouse.y - py, l = Math.hypot(dx, dy);
    if (l > 14) { const m = PF.held('sneak') ? 0.42 : l > 160 ? 1 : 0.8; mx = dx / l * m; my = dy / l * m; }
    mouse.follow = true;
  } else [mx, my] = PF.moveVec();
  const keyAct = PF.held('act') || PF.padHeld(PF.PAD.act);
  const car = s.p.mode === 'car';
  if (keyAct && !keyActWas && !car) denyRob();
  const boost = inp.boost || car && (PF.hit('act') || PF.hit('run') || PF.padHit(PF.PAD.act) || PF.padHit(PF.PAD.rt));
  const sec = inp.sec || PF.hit('sec') || PF.padHit(PF.PAD.sec) || PF.padHit(PF.PAD.back);
  const tool = inp.tool || PF.hit('tool') || PF.padHit(PF.PAD.alt);
  const drop = inp.drop || PF.hit('drop') || PF.padHit(PF.PAD.lb);
  keyActWas = keyAct; inp.tool = false; inp.drop = false;
  return { mx, my, act: inp.act || keyAct, sec, boost, tool, drop, tap: inp.tap };
}
/* 봇이 조종(회귀 · 화면 확인용): window.__bot = s => 입력 */

/* ── HUD ── */
let toastT = 0, bannerT = 0;
export function toast(msg, ms = 2200) { const el = $('hToast'); el.textContent = msg; el.classList.remove('hide'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; toastT = performance.now() + ms; }
function banner(html, calm, ms = 3200) { const el = $('hBanner'); el.innerHTML = html; el.classList.toggle('calm', !!calm); el.classList.remove('hide'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; bannerT = performance.now() + ms; $('hInfo').style.opacity = 0; }
const wantTxt = w => w ? t('want.' + w) : '';
let lastHud = '';
function hudUpdate(s) {
  const now = performance.now();
  if (toastT && now > toastT) { $('hToast').classList.add('hide'); toastT = 0; }
  if (bannerT && now > bannerT) { $('hBanner').classList.add('hide'); bannerT = 0; }
  const loot = nearLoot(s), kc = nearKeyCar(s), car = s.p.mode === 'car';
  const left = (M.PAR || TUNE.par) - s.t;
  const na = s.tool === 'rope' && !car && !s.rope ? !!nearAnchor(s) : false;
  const key = [s.p.bag.length, s.dropped ? s.dropped.length : 0, s.wanted, Math.floor(left), !!loot, kc, car, s.p.crouch, s.boosts, s.boostT > 0, G.wide, PF.device(), s.tool, s.toolLeft, getLang(), na, !!s.rope, s.irOn, Math.ceil(s.irLeft || 0)].join('|');
  if (key !== lastHud) {
    lastHud = key;
    $('hLoot').querySelector('b').textContent = s.p.bag.length + '/' + M.LOOT.length;
    $('hWanted').querySelectorAll('i').forEach((el, i) => { el.className = i < s.wanted ? 'on ' + (i % 2 ? 'b' : 'r') : ''; });
    $('hTime').querySelector('b').textContent = left >= 0 ? fmt(left) : '+' + fmt(-left); $('hTime').classList.toggle('over', left < 0);
    const kp = G.wide ? `<kbd>${glyph('act')}</kbd>` : '', ks = G.wide ? `<kbd>${glyph('sec')}</kbd>` : '';
    if (car) { bPri.innerHTML = `${kp}<b>${t('hud.boost')}</b><small>${t('hud.left', { n: s.boosts })}</small>`; bPri.classList.toggle('dim', s.boosts <= 0); bSec.innerHTML = ks + `<span>${t('hud.getOut')}</span>`; bSec.classList.remove('me'); }
    else { bPri.innerHTML = `${kp}<b>${t('hud.steal')}</b><small>${t('hud.hold')}</small>`; bPri.classList.toggle('dim', !loot); bSec.innerHTML = ks + '<span>' + t(kc >= 0 ? 'hud.getIn' : s.p.crouch ? 'hud.stand' : 'hud.hide') + '</span>'; bSec.classList.toggle('me', kc >= 0 || s.p.crouch); }
    bTool.classList.toggle('hide', !s.tool); bTool.classList.toggle('dim', s.tool === 'ir' ? !s.irOn && !(s.irLeft > 0) : !s.toolLeft || car || (s.tool === 'rope' && !na)); bTool.classList.toggle('me', !!s.irOn);
    bDrop.classList.toggle('hide', !M.BAG || !s.p.bag.length || car);
    if (M.BAG && s.p.bag.length) bDrop.innerHTML = (G.wide ? `<kbd>${glyph('drop')}</kbd>` : '') + `<span>${t('hud.drop')}</span>`;
    if (s.tool) bTool.innerHTML = (G.wide ? `<kbd>${glyph('tool')}</kbd>` : '') + `<span>${t(toolKey(s.tool))}</span><small>${s.tool === 'ir' ? (s.irOn ? 'ON · ' : '') + Math.ceil(s.irLeft) + 's' : s.toolLeft}</small>`;
    if (G.wide) sideKeys(s);
  }
}
function events(s, from) {
  for (let i = from; i < s.events.length; i++) {
    const e = s.events[i];
    if (e.type === 'loot') { sfx.loot(); toast(t('ev.loot', { v: M.LOOT[e.id].value.toLocaleString(), n: s.p.bag.length, all: M.LOOT.length, done: s.p.bag.length === M.LOOT.length ? t('ev.lootAll') : M.LOOT[e.id].twoHand ? t('ev.twoHand') : '' })); vibrate(25); }
    if (e.type === 'drop') { sfx.tap(); toast(t('ev.drop', { name: lootName(e.id) })); }
    if (e.type === 'pick') { sfx.loot(); toast(t('ev.pick', { name: lootName(e.id) })); }
    if (e.type === 'dropNo') { sfx.deny(); toast(t('ev.dropNo')); }
    if (e.type === 'spotted') { sfx.spotted(); vibrate([40, 40, 40]); }
    if (e.type === 'wantedUp') { sfx.wantedUp(); banner(t('ev.wantedUp', { w: e.w, txt: wantTxt(e.w), s: TUNE.oosDown })); }
    if (e.type === 'wantedDown') { sfx.wantedDown(); banner(e.w ? t('ev.wantedDown', { w: e.w }) : t('ev.lost'), true, 2200); }
    if (e.type === 'needLoot') { toast(M.NEED.length ? t('ev.needTarget', { name: lootName(M.NEED[0]) }) : t('ev.needLoot')); sfx.deny(); }
    if (e.type === 'exitBlocked') { toast(t('ev.exitBlocked')); sfx.deny(); }
    if (e.type === 'autoReverse') toast(t('ev.autoReverse'), 1200);
    if (e.type === 'enter' || e.type === 'exit') sfx.door();
    if (e.type === 'bump') { sfx.bump(e.k); G.shake = Math.max(G.shake || 0, e.k * 5); }
    if (e.type === 'boost') sfx.boost();
    if (e.type === 'tool') { if (e.tool === 'jam') { sfx.jam(); toast(t('ev.jam')); } else if (e.tool === 'rope') { sfx.rope(); toast(t('ev.rope'), 1400); vibrate(30); } else if (e.tool === 'ir') { sfx.ir(e.on); toast(t(e.on ? 'ev.irOn' : 'ev.irOff'), 1400); } else { sfx.lure(); toast(t('ev.lure'), 1600); } }
    if (e.type === 'ropeEnd') sfx.door();
    if (e.type === 'irOff') { sfx.ir(false); toast(t('ev.irEmpty')); }
    if (e.type === 'toolNo') { sfx.deny(); toast(t(e.why === 'far' ? 'ev.toolFar' : e.why === 'anchor' ? 'ev.toolAnchor' : e.why === 'battery' ? 'ev.irEmpty' : s.p.mode === 'car' ? 'ev.toolCar' : 'ev.toolNone')); }
    if (e.type === 'crouch' || e.type === 'stand') sfx.crouch();
    if (e.type === 'caught') { sfx.caught(); vibrate(200); }
    if (e.type === 'escaped') sfx.escaped();
  }
}
const vibrate = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* 무시 */ } PF.rumble(Array.isArray(p) ? 160 : p, Array.isArray(p) ? 0.5 : Math.min(1, p / 200)); };
/* 조작 표시: 패드면 버튼 이름, 아니면 지금 묶인 키 */
const PADG = { act: 'A', sec: 'X', run: 'RT', sneak: 'LT', pause: '☰', back: 'B', tool: 'Y' };
export const glyph = a => PF.device() === 'pad' ? PADG[a] : PF.keyOf(a);

/* ── PC 오른쪽 판: 순찰 이름 · 작은 도면 지도(시야 · 경찰 · 나) · 지금 쓸 수 있는 조작 ── */
let miniBase = null, miniT = 0;
M.onLevel(() => { miniBase = null; }); /* 지도가 바뀌면 작은 도면도 다시 */
function miniCanvas() {
  const cv2 = $('mini'), w = Math.max(160, G.side - 36), h = Math.round(w * M.H / M.W), d = Math.min(2, window.devicePixelRatio || 1);
  if (cv2.width !== Math.round(w * d)) { cv2.width = Math.round(w * d); cv2.height = Math.round(h * d); cv2.style.width = w + 'px'; cv2.style.height = h + 'px'; miniBase = null; }
  if (!miniBase) { miniBase = document.createElement('canvas'); miniBase.width = cv2.width; miniBase.height = cv2.height; const bx = miniBase.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(blueprint(), 0, 0, cv2.width, cv2.height); }
  return cv2;
}
function sideUpdate(s, dt) {
  miniT -= dt; if (miniT > 0) return; miniT = 1 / 20;
  const cv2 = miniCanvas(), x = cv2.getContext('2d'), k = cv2.width / M.W;
  x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(miniBase, 0, 0); x.setTransform(k, 0, 0, k, 0, 0);
  /* 지금 화면에 보이는 자리 */
  const c = G.cam, vw = (night.w - G.side) / c.z, vh = night.h / c.z / (night.k || 1), vx = c.x - night.w / 2 / c.z, vy = c.y - vh / 2;
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2 / k * 0.6; x.strokeRect(vx, vy, vw, vh);
  for (const e of M.ESCAPES) { x.fillStyle = 'rgba(98,227,203,.35)'; x.fillRect(e.x, e.y, e.w, e.h); }
  for (const cop of s.cops) if (cop.poly && cop.poly.length) { x.beginPath(); x.moveTo(cop.poly[0], cop.poly[1]); for (let i = 2; i < cop.poly.length; i += 2) x.lineTo(cop.poly[i], cop.poly[i + 1]); x.closePath(); x.fillStyle = cop.type === 'guard' || cop.type === 'cam' ? 'rgba(255,190,92,.38)' : 'rgba(235,240,255,.28)'; x.fill(); }
  for (const l of M.LOOT) { const done = taken(s, l.id); x.fillStyle = done ? 'rgba(242,182,90,.35)' : '#f2b65a'; x.beginPath(); x.arc(l.x, l.y, 14, 0, 7); x.fill(); }
  for (const cop of s.cops) { const ch = cop.type === 'car' || cop.type === 'reinf'; x.fillStyle = s.wanted && ch ? (Math.sin(s.t * 14) > 0 ? '#ff4d5e' : '#4f8bff') : cop.type === 'cam' ? '#ffbe5c' : '#ffffff'; x.beginPath(); x.arc(cop.x, cop.y, ch ? 22 : 14, 0, 7); x.fill(); }
  x.fillStyle = '#62e3cb'; x.shadowColor = '#62e3cb'; x.shadowBlur = 12; x.beginPath(); x.arc(s.p.x, s.p.y, 20, 0, 7); x.fill(); x.shadowBlur = 0;
}
let keysHtml = '';
function sideKeys(s) {
  const car = s.p.mode === 'car', kc = nearKeyCar(s), loot = nearLoot(s), pad = PF.device() === 'pad';
  const mv = pad ? t('side.lstick') : `${PF.keyOf('up')}${PF.keyOf('left')}${PF.keyOf('down')}${PF.keyOf('right')}`;
  const rows = car ? [[mv, t('side.steer')], [glyph('act') + (pad ? ' · RT' : ' · ' + glyph('run')), t('side.boost', { n: s.boosts }), s.boosts > 0], [glyph('sec'), t('side.getOut')]]
    : [[mv, pad ? t('side.padRun') : t('side.walk')], [pad ? t('side.lstickFull') : glyph('run'), t('side.run')], [glyph('sneak'), t('side.sneak')], [glyph('act'), t('side.steal'), !!loot], [glyph('sec'), t(kc >= 0 ? 'side.getIn' : s.p.crouch ? 'side.stand' : 'side.hide'), kc >= 0], [pad ? '' : t('side.mouse'), pad ? '' : t('side.mouseDesc')]];
  if (M.BAG && !car && s.p.bag.length) rows.push([glyph('drop'), t('act.drop'), false]);
  if (s.tool && (!car || s.tool === 'ir')) rows.push([glyph('tool'), s.tool === 'ir' ? t('side.toolIr', { tool: t(toolKey('ir', true)), n: Math.ceil(s.irLeft) }) : t('side.tool', { tool: t(toolKey(s.tool, true)), n: s.toolLeft }), s.tool === 'ir' ? s.irLeft > 0 : s.tool === 'rope' ? s.toolLeft > 0 && !!nearAnchor(s) : s.toolLeft > 0]);
  rows.push([glyph('pause'), t('side.pause')]);
  const html = rows.filter(r => r[0]).map(r => `<div class="${r[2] ? 'hot' : ''}"><kbd>${r[0]}</kbd><span>${r[1]}</span></div>`).join('');
  if (html !== keysHtml) { keysHtml = html; $('sKeys').innerHTML = html; }
}
/* 순찰 시간줄: 지금 내 자리가 보이게 되는 때를 붉게 */
const lineCv = $('lineCv'), lx = lineCv.getContext('2d');
let lineK = -1;
function timeline(s) {
  const k = Math.floor(s.t * 4);
  if (k === lineK) return; lineK = k;
  if (ABS_TIME) return timelineAbs(s);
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

/* 장소 시간표 지도: 판 시각 4분 막대 · 시간대 색(낮 · 해 질 녘 · 밤) · 썰물 · 폐관 · 불 표시 · 40초 순찰 눈금 · 지금 자리가 보이게 되는 때(붉게) */
function timelineAbs(s) {
  const W = lineCv.width, H = lineCv.height, S = M.SCHED, END = S.end, X = v => v / END * W;
  lx.clearRect(0, 0, W, H);
  lx.fillStyle = 'rgba(255,236,190,.22)'; lx.fillRect(0, H / 2 - 3, X(S.dusk[0]), 6);
  lx.fillStyle = 'rgba(255,170,90,.35)'; lx.fillRect(X(S.dusk[0]), H / 2 - 3, X(S.dusk[1] - S.dusk[0]), 6);
  lx.fillStyle = 'rgba(80,110,200,.35)'; lx.fillRect(X(S.dusk[1]), H / 2 - 3, W - X(S.dusk[1]), 6);
  lx.fillStyle = 'rgba(255,255,255,.35)'; for (let q = 40; q < END; q += 40) lx.fillRect(X(q) - 0.5, H / 2 + 4, 1, 4);
  if (G.U && s.wanted === 0) {
    const cell = Math.floor(s.p.y / M.C) * M.GC + Math.floor(s.p.x / M.C);
    lx.fillStyle = 'rgba(255,77,94,.85)';
    for (let i = 0; i < STEPS; i++) if (G.U[i * CELLS + cell] & 1) lx.fillRect(i / STEPS * W, H / 2 - 6, W / STEPS + 0.5, 12);
  }
  /* 장소 시간표 표시(글 대신 색 눈금 — 시간줄 캔버스가 폰에서 납작해짐): 썰물 하늘 · 폐관 빨강 · 불 주황 */
  for (const [v, col] of [[S.ebb, '#7cc8ff'], [S.close, '#ff6b6b'], [S.dusk[0], '#ffb547']]) { lx.fillStyle = col; lx.fillRect(X(v) - 2, 0, 4, H); }
  lx.fillStyle = '#fff'; lx.fillRect(X(Math.min(END, s.t)) - 1.5, 2, 3, H - 4);
  $('lineT').textContent = t('phase.' + phaseAt(s.t)) + ' ' + fmt(s.t) + ' / ' + fmt(END);
}

/* ── 타이틀 뒤 화면: 봇 도둑이 봇 순찰을 터는 장면 ── */
const attractPatrols = () => G.level === 'b1' ? BOT_PATROLS : allPatrols().filter(p => blockOf(p) === G.level && p.author === 'bot');
function startAttract() { G.attract = createSim(attractPatrols()[0]); G.attractBot = humanBot(3, { careful: 1, greed: 0.9 }); G.cam = { ...M.VIEWS.attract }; }
function stopAttract() { G.attract = null; }

/* ── 루프 ── */
let last = performance.now(), acc = 0, fpsN = 0, fpsT = 0, fpsShow = /fps/.test(location.search);
export const perf = { fps: 0, frames: 0 };
if (fpsShow) $('fps').classList.remove('hide');
function loop(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000); last = now;
  fpsN++; fpsT += dtReal; if (fpsT > 1) { perf.fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if (fpsShow) $('fps').textContent = perf.fps.toFixed(0) + ' fps'; }
  perf.frames++;
  PF.beginFrame();
  try { frame(dtReal); } catch (e) { console.error(e); }
  PF.endFrame();
  requestAnimationFrame(loop);
}
function frame(dtReal) {
  const sc = G.screen;
  /* 메뉴(멈춤 포함): 패드 · 방향키로 초점 이동 */
  if ((sc === 'editor' || sc === 'replay') && !scr.querySelector('.modal')) { PF.padCursor(scr.lastElementChild, dtReal); if (PF.hit('pause')) { const b = scr.querySelector('#bk'); if (b) b.click(); } }
  else if (sc !== 'play' && sc !== 'preview' || G.paused) { const wasPaused = G.paused; PF.menuNav(scr.lastElementChild, dtReal); if (wasPaused) PF.consume(); }
  else if (sc === 'preview' && (PF.padHit(PF.PAD.act) || PF.padHit(PF.PAD.back) || PF.hit('pause') || PF.hit('act'))) { play(); return; }
  if (sc === 'play' && !G.paused && !G.sim.over && (PF.hit('pause') || PF.padHit(PF.PAD.start))) { pauseMenu(); return; }
  if (sc === 'editor' || sc === 'replay' || sc === 'replays') { if (G.frame) G.frame(dtReal); return; }
  if (sc === 'title' || sc === 'list' || sc === 'intro' || sc === 'settings' || sc === 'edpick') {
    const s = G.attract;
    if (s) { if (M.LEVEL.id !== blockOf(s.patrol)) useLevel(blockOf(s.patrol)); for (let i = 0; i < 2; i++) { if (s.over || s.t > 200) { const ap = attractPatrols(); G.attract = createSim(ap[(Math.random() * ap.length) | 0]); G.attractBot = humanBot((Math.random() * 1e6) | 0, { careful: 1 }); break; } step(s, G.attractBot(s)); } follow(s, dtReal, (G.wide ? 1.2 : 0.85) * baseZoom(), true); night.begin(G.cam); night.draw(s, { labels: false }); night.post(s); }
    return;
  }
  if (sc === 'preview') {
    const s = G.sim; G.prevT += dtReal; const t = Math.min(PERIOD, G.prevT * 8);
    const view = createPreviewState(s, t);
    if (G.wide) { const z = Math.min((night.w - G.side - 60) / M.W, (night.h - 40) / M.H) * (1 + Math.min(1, G.prevT / 5) * 0.12); G.cam = { x: M.W / 2 + G.side / 2 / z, y: M.H / 2, z }; }
    else { const z = night.w / M.W * 1.05; G.cam = { x: M.W / 2, y: M.VIEWS.preview.y0 + Math.min(1, G.prevT / 5) * M.VIEWS.preview.dy, z: Math.max(z, 0.32) }; }
    night.begin(G.cam); night.draw(view, { labels: false }); night.post(view);
    if (G.prevT > 5) play();
    return;
  }
  if (sc === 'play' || sc === 'result') {
    const s = G.sim;
    if (sc === 'play' && !G.paused) {
      acc += dtReal;
      const nEv = s.events.length;
      const human = window.__bot ? null : readInput(s);
      while (acc >= DT) {
        acc -= DT;
        let i;
        if (window.__bot) i = window.__bot(s) || {};
        else { i = { ...human }; human.sec = false; human.boost = false; human.tool = false; human.drop = false; human.tap = null; }
        i = quantInput(i); logStep(G.log, i, G.rwFlag); G.rwFlag = false; /* 서버가 같은 입력으로 다시 돌려 확인 */
        step(s, i); if (G.meter) meterStep(G.meter, s);
        inp.sec = false; inp.boost = false; inp.tap = null;
        if (s.over) break;
      }
      if (s.p.mode === 'foot' && s.p.moving && (!night.trail.length || Math.hypot(night.trail[night.trail.length - 1][0] - s.p.x, night.trail[night.trail.length - 1][1] - s.p.y) > 14)) { night.trail.push([s.p.x, s.p.y]); if (night.trail.length > 26) night.trail.shift(); }
      events(s, nEv);
      if (s.p.mode === 'foot' && (inp.act || PF.held('act') || PF.padHeld(PF.PAD.act)) && nearLoot(s) && Math.random() < 0.15) sfx.robTick();
      hudUpdate(s); timeline(s); if (G.wide) sideUpdate(s, dtReal);
      audioFrame(s, s.p.mode === 'car', s.p.speed, dtReal);
      if (s.over && s.overT === 0) { s.overT = 0.0001; setTimeout(result, s.over === 'caught' ? 900 : 1100); }
    }
    follow(s, dtReal, (s.p.mode === 'car' ? 0.74 : 1) * baseZoom());
    if (G.shake > 0) { G.cam.x += (Math.random() - 0.5) * G.shake; G.cam.y += (Math.random() - 0.5) * G.shake; G.shake *= 0.85; if (G.shake < 0.2) G.shake = 0; }
    night.begin(G.cam); night.draw(s, { labels: settings.ui !== 'clean' }); night.post(s);
  }
}
function follow(s, dt, z, menu = false) {
  const c = G.cam, p = s.p;
  let tx = p.x, ty = p.y;
  if (p.mode === 'car') { const car = s.cars[p.car]; tx += Math.cos(car.a) * car.v * 0.35; ty += Math.sin(car.a) * car.v * 0.35; }
  if (!G.wide) ty += 40 / z; /* 폰: 손가락이 아래를 가리므로 나를 화면 조금 위에 */
  else if (!menu) tx += G.side / 2 / c.z; /* PC: 오른쪽 판을 뺀 자리의 가운데에 나를 */
  else tx -= Math.min(320, night.w * 0.18) / c.z; /* PC 메뉴: 왼쪽 글 판 옆(오른쪽)에서 털이가 보이게 */
  const k = 1 - Math.exp(-dt * 5);
  c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.z += (z - c.z) * (1 - Math.exp(-dt * 2.5));
  clampCam(c, 40, 80, menu ? 0 : undefined);
}
/* 보이는 자리(PC 는 오른쪽 판 제외)가 지도보다 넓으면 가운데, 아니면 가장자리 40px 까지 */
export function clampCam(c, padX = 40, padY = 80, side = G.wide ? G.side : 0) {
  const viewW = (night.w - side) / c.z, k = night.k || 1, hh = night.h / 2 / c.z / k;
  const left = c.x - night.w / 2 / c.z; /* 보이는 자리 왼쪽 끝(월드) */
  let L = left;
  if (viewW >= M.W + padX * 2) L = (M.W - viewW) / 2; else L = Math.max(-padX, Math.min(M.W + padX - viewW, L));
  c.x = L + night.w / 2 / c.z;
  if (night.h / c.z / k >= M.H + padY * 2) c.y = M.H / 2; else c.y = Math.max(hh - padY, Math.min(M.H - hh + padY, c.y));
}
/* 배율: 폰 1 · PC 는 창 높이에 맞춰(세로 약 820px 이 보이게) — 해상도가 달라도 같은 만큼 보임 */
/* 촬영용 배율: 주소 ?cam=2 면 2배로 가까이(스토어 스크린샷 · 트레일러). 판정과 무관 */
const CAM_MUL = Math.max(0.5, Math.min(4, +(new URLSearchParams(location.search).get('cam')) || 1));
const baseZoom = () => (G.wide ? Math.max(0.6, night.h / 820) : 1) * CAM_MUL;
/* 훑어보기: 시각 t 의 순찰 모습만 */
function createPreviewState(s, t) {
  const v = createSim(s.patrol, { start: G.start });
  v.t = t; for (let i = 0; i < 1; i++) step(v, {});
  return v;
}
/* 언어: 고정 글(index.html) 먼저 채우고, 바꾸면 도면 · 작은 지도 · HUD 를 다시 그림 */
applyDoc();
onLangChange(() => { resetBlueprint(); miniBase = null; lastHud = ''; keysHtml = ''; sideTitle(); });
size();
loadArt().then(() => { title(); requestAnimationFrame(loop); });
window.__theirbeat = { G, createSim, step, night, title };
