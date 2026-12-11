// 경비 판 — 도면 위에 순찰차 경로 · 도보 경비(손가락으로 걸려 녹화) · 카메라 · 바리케이드를 두고, 검증 봇 3단계를 통과하면 저장
// 지도마다 규칙(levels/<id>.js): 한도(limits) · 경비 문(guardDoors: 녹화는 문에서 시작 · 40초 뒤 문으로) · 카메라 후보(camSpots: 보는 방향 넷 중) · 바리케이드 후보(barSpots) · 불 켜지는 순서(lightOrders A/B/C)
import * as M from './map.js?v=777828d376';
import { G, show, night, store, title, saveReplay, size, testRun } from './main.js?v=777828d376';
import { blueprint, drawPatrolBP, drawConeBP, drawBarBP, drawCar, drawPerson, COL, fmt, tag } from './render.js?v=777828d376';
import { PERIOD, HZ, limits, carPath, snapBarricade, snapCamera, expandRoute } from './patrol.js?v=777828d376';
import { copsAt, validate, runBot } from './validate.js?v=777828d376';
import { lightTimes } from './sim.js?v=777828d376';
import { walkPath, patrolName, rng, humanBot } from './bots.js?v=777828d376';
import { sfx } from './audio.js?v=777828d376';
import * as NET from './net.js?v=777828d376';
import { t, has, lk, displayName, whyText, trKo, escapeName } from './i18n.js?v=777828d376';
import { LEVELS, blockOf, useLevel, usePatrolLevel } from '../levels/index.js?v=777828d376';
import { kindsHere, kindOf } from './plankinds.js?v=777828d376';

const cv = document.getElementById('cv'), scr = document.getElementById('scr'), app = document.getElementById('app');
let P, tool, cam, ui, tPrev = 0, playing = false, rec = null, marks = [], trans = 0, drag = null, lastResult = null;
/* 새 방어 플랜: 요소 종류 표에서 도면 대신 고르는 것(불 순서 · 보물 자리)은 첫 값 */
const blank = lv => { useLevel(lv); const p = { id: 'me' + Date.now(), name: '', author: 'me', block: lv, car: { route: [] }, guards: [], cams: [], bars: [], created: Date.now() }; for (const k of kindsHere()) if (k.choice) p[k.field] = k.choice()[0]; return p; };
/* 도구 id → 요소 종류(경비는 'g0' 'g1' … 하나의 종류 guard) */
const kindOfTool = tl => GI(tl) >= 0 ? kindOf('guard') : kindOf(tl);
/* 짜던 순찰(지도마다 하나): 블록 1 은 예전 키 'draft' 그대로 */
export const draftKey = lv => lv === 'b1' ? 'draft' : 'draft.' + lv;
const GI = tl => /^g\d$/.test(tl) ? +tl.slice(1) : -1; /* 도구 'g0' 'g1' 'g2' → 경비 번호 */

export const __cam = () => cam; /* 점검 도구용 */
/* 지도 고르기(새로 짜기 · 짜던 것 이어서) — 순찰은 지도마다 규칙(경비 문 · 카메라 후보 · 예산)이 달라 먼저 고름 */
export function editorPick() {
  G.screen = 'edpick'; G.frame = null; document.getElementById('hud').classList.add('hide');
  const el = show(`<div class="sheet"><h2>${t('ed.pickH')}</h2><p class="sub">${t('ed.pickSub')}</p>
    <div class="list">${Object.keys(LEVELS).map(lv => { const d = store.get(draftKey(lv), null), L = (useLevel(lv), limits()); return `<button class="item" data-edlv="${lv}"><div><div class="nm">${t('lv.' + lv)}</div><div class="meta">${budget(L)}${M.GUARD_DOORS.length ? ' · ' + t('ed.pickDoors', { n: M.GUARD_DOORS.length }) : ''}</div></div><div class="rt">${d ? t('ed.pickDraft') : t('ed.pickNew')}</div></button>`; }).join('')}</div>
    <button class="ghost small big" id="bk">${t('c.back')}</button></div>`);
  el.querySelectorAll('[data-edlv]').forEach(b => b.onclick = () => { sfx.tap(); openEditor(null, b.dataset.edlv); });
  el.querySelector('#bk').onclick = () => { sfx.tap(); title(); };
}
export function openEditor(existing, lv) {
  G.screen = 'editor'; document.getElementById('hud').classList.add('hide');
  lv = existing ? blockOf(existing) : lv || 'b1';
  P = existing ? JSON.parse(JSON.stringify(existing)) : (store.get(draftKey(lv), null) || blank(lv));
  P.block = blockOf(P); useLevel(P.block); /* 그 플랜의 지도로 도면 · 붙이기 자리를 맞춤 */
  const L = limits(); P.guards = (P.guards || []).slice(0, L.guards); while (P.guards.length < L.guards) P.guards.push({ path: [] });
  for (const k of kindsHere()) if (k.choice && !k.choice().includes(P[k.field])) P[k.field] = k.choice()[0];
  usePatrolLevel(P); /* 보물 자리를 고른 플랜은 바뀐 지도(표적 자리) */
  tool = 'car'; marks = []; trans = 0; playing = false; rec = null; lastResult = null;
  size(); cam = fitCam();
  render();
  G.frame = frame;
}
function fitCam() {
  const r = app.getBoundingClientRect();
  /* PC: 오른쪽 도구 판을 뺀 자리에 도면 전체 */
  if (G.wide) { const side = Math.max(340, G.side), top = 80, bot = 24, z = Math.min((r.width - side - 60) / M.W, (r.height - top - bot) / M.H); return { x: M.W / 2 + side / 2 / z, y: M.H / 2 - (top - bot) / 2 / z, z }; }
  /* 폰: 세로가 긴 지도(블록 1)는 폭에 맞춤 · 가로가 긴 지도(파리)는 높이에 맞추고 옆으로 끌어 봄(손가락으로 누를 자리가 너무 작아지지 않게) */
  const top = 76, bot = 270, zw = r.width / M.W, zh = (r.height - top - bot) / M.H, z = M.W > M.H ? Math.max(zw, Math.min(zh, zw * 1.9)) : Math.min(zw, zh);
  return { x: M.W / 2, y: M.H / 2 + (bot - top) / 2 / z, z };
}
function save() { store.set(draftKey(P.block), P); }
/* 예산 한 줄: 요소 종류 표의 한도(경비 · 순찰차 · 카메라 · 바리케이드 …) */
const budget = L => kindsHere().filter(k => !k.choice).map(k => t('ed.k.' + k.id) + ' ' + k.limit(L)).join(' · ');
/* 도움말: 지도별 글(키.<지도>)이 있으면 그것 · 경비 둘째부터는 g1 글 */
const HELP = k => lk('ed.help.' + (GI(k) > 1 ? 'g1' : GI(k) === 0 ? 'g0' : k));
/* 도구 칩: 요소 종류 표 순서 — 경비는 한도만큼 칩 · 고르는 것은 지금 값 */
function chips(L) {
  return kindsHere().map(k => {
    if (k.multi) return P.guards.map((gg, i) => `<button data-t="g${i}" class="${tool === 'g' + i ? 'on' : ''} ${gg.path.length ? 'done' : ''}">${t('ed.gN', { n: i + 1 })}<span class="n">${gg.path.length ? t('ed.recorded') : gg.start && gg.door ? gg.door : '—'}</span></button>`).join('');
    const n = k.choice ? P[k.field] : k.count(P) + '/' + k.limit(L);
    return `<button data-t="${k.id}" class="${tool === k.id ? 'on' : ''} ${k.choice || k.count(P) ? 'done' : ''}">${t('ed.k.' + k.id)}<span class="n">${n}</span></button>`;
  }).join('');
}
function render() {
  const L = limits(), gi = GI(tool), allowRec = gi >= 0, K = kindOfTool(tool);
  const g = P.guards[Math.max(0, gi)];
  const el = show(`
    <div class="bar"><button class="back" id="bk">‹</button><div><h3>${lk('ed.title')}</h3><small>${M.LEVEL.title || M.LEVEL.id.toUpperCase()} · 40s LOOP · ${budget(L)}</small></div></div>
    ${rec ? `<div class="rec"><i></i>${t('ed.rec', { t: '<b id="recT">0.0</b>' })}<button class="ghost" id="recEnd" style="height:28px;border-radius:9px;padding:0 10px;margin-left:4px">${t('ed.recEnd')}</button></div>` : ''}
    <div class="tools">
      <div class="scrub"><button id="pl">${playing ? '❚❚' : '▶'}</button><input id="sl" type="range" min="0" max="400" value="${Math.round(tPrev * 10)}"><span id="tl">${fmt(tPrev)}</span></div>
      <div class="chips">${chips(L)}</div>
      <div class="help">${HELP(tool)}</div>
      ${K && K.choice ? `<div class="seg" id="ch" style="margin:0 0 8px;flex-wrap:wrap">${K.choice().map(v => `<button data-ch="${v}" class="${P[K.field] === v ? 'on' : ''}">${v} · ${t('ed.opt.' + K.id + '.' + v)}</button>`).join('')}</div>` : ''}
      <div class="row">
        ${tool === 'car' ? `<button class="bpb small big" id="clr">${t('ed.clearRoute')}</button>` : ''}
        ${allowRec ? `<button class="bpb small big" id="rec" ${g.start ? '' : 'disabled style="opacity:.45"'}>${g.path.length ? t('ed.reRecord') : t('ed.record')}</button><button class="bpb small big" id="clr">${t('ed.clear')}</button>` : ''}
        ${K && K.clear && !allowRec && tool !== 'car' ? `<button class="bpb small big" id="clr">${t('ed.removeAll')}</button>` : ''}
        <button class="bpb small big" id="try">${t('ed.tryRun')}</button>
        <button class="big amber small" id="val">${t('ed.validate')}</button>
      </div>
    </div>`, 'bp');
  el.querySelector('#bk').onclick = () => { sfx.tap(); save(); G.frame = null; title(); };
  el.querySelectorAll('.chips button').forEach(b => b.onclick = () => { sfx.tap(); tool = b.dataset.t; rec = null; render(); });
  el.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { sfx.tap(); P[K.field] = b.dataset.ch; usePatrolLevel(P); save(); render(); });
  /* 시험 침투: 내 플랜을 내가 도둑으로 털어 봄(검증 없이 · 보상 · 저장 · 올리기 없음 · 끝나면 이 편집기로) */
  el.querySelector('#try').onclick = () => { const pat = clean(P); if (!pat.car && !pat.guards.length && !pat.cams.length) return deny(t('ed.deny.empty')); sfx.tap(); save(); G.frame = null; testRun({ ...pat, name: t('ed.tryName') }, () => openEditor(P)); };
  el.querySelector('#pl').onclick = () => { playing = !playing; render(); };
  el.querySelector('#sl').oninput = e => { tPrev = e.target.value / 10; playing = false; };
  const clr = el.querySelector('#clr');
  if (clr) clr.onclick = () => { sfx.tap(); if (K && K.clear) K.clear(P, gi); save(); marks = []; render(); };
  const rb = el.querySelector('#rec');
  if (rb) rb.onclick = () => { if (!g.start) return; sfx.tap(); startRec(gi); };
  const re = el.querySelector('#recEnd'); if (re) re.onclick = () => finishRec();
  el.querySelector('#val').onclick = () => { sfx.tap(); runValidate(); };
  /* 지도 위 손가락: 끌면 위아래로 밀기 · 짧게 누르면 도구 */
  const layer = document.createElement('div'); layer.style.cssText = 'position:absolute;inset:0'; el.prepend(layer);
  layer.addEventListener('pointerdown', e => { try { layer.setPointerCapture(e.pointerId); } catch (er) { /* 가상 커서 */ } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cy: cam.y, cx: cam.x, moved: false, t: performance.now() }; if (rec) rec.finger = toWorld(e); });
  layer.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; if (rec) { rec.finger = toWorld(e); return; } const dy = e.clientY - drag.y, dx = e.clientX - drag.x; if (Math.hypot(dx, dy) > 8) drag.moved = true; if (drag.moved) { cam.y = drag.cy - dy / cam.z; cam.x = drag.cx - dx / cam.z; clampCam(); } });
  const up = e => { if (!drag || e.pointerId !== drag.id) return; if (rec) { rec.finger = null; drag = null; return; } if (!drag.moved) tapTool(toWorld(e)); drag = null; };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  layer.addEventListener('wheel', e => { cam.y += e.deltaY / cam.z * 0.6; clampCam(); }, { passive: true });
  return el;
}
function toWorld(e) { const r = app.getBoundingClientRect(); return { x: cam.x + (e.clientX - r.left - r.width / 2) / cam.z, y: cam.y + (e.clientY - r.top - r.height / 2) / cam.z }; }
function clampCam() {
  const f = fitCam(), hw = night.w / 2 / cam.z;
  /* 옆: 도면이 화면보다 넓을 때만 끌어 봄(가장자리 40px 까지) · 아니면 맞춘 자리 */
  if (M.W * cam.z > night.w - (G.wide ? Math.max(340, G.side) : 0) + 1) cam.x = Math.max(hw - 40, Math.min(M.W - hw + 40 + (G.wide ? Math.max(340, G.side) / cam.z : 0), cam.x)); else cam.x = f.x;
  if (cam.z <= f.z + 0.01) { cam.y = Math.max(f.y - 200, Math.min(f.y + 200, cam.y)); return; } const hh = night.h / 2 / cam.z; cam.y = Math.max(hh - 120, Math.min(M.H - hh + 200, cam.y));
}
function tapTool(w) {
  marks = [];
  /* 요소 종류 표의 tap: 놓기 · 돌리기 · 빼기(못 하면 까닭 글) — 도면 대신 고르는 것(불 순서 · 보물 자리)은 누를 것 없음 */
  const K = kindOfTool(tool); if (!K || !K.tap) return;
  const r = K.tap(P, w, GI(tool), limits());
  if (r && r.deny) return deny(t(r.deny, { n: r.n }));
  sfx.tap(); save(); render();
}
let denyT = 0, denyMsg = '';
function deny(m) { sfx.deny(); denyMsg = m; denyT = performance.now() + 1600; }

/* 녹화: 손가락 쪽으로 걸음 · 10Hz 로 [x,y,각도] */
function startRec(gi) {
  const g = P.guards[gi];
  rec = { gi, path: [[g.start[0], g.start[1], 0]], x: g.start[0], y: g.start[1], a: 0, t: 0, acc: 0, finger: null };
  playing = false; tPrev = 0; render();
}
function recStep(dt) {
  const r = rec; r.t += dt; r.acc += dt;
  if (r.finger) {
    const dx = r.finger.x - r.x, dy = r.finger.y - r.y, d = Math.hypot(dx, dy);
    if (d > 22) { const sp = Math.min(78, d * 1.4); const o = { x: r.x + dx / d * sp * dt, y: r.y + dy / d * sp * dt }; if (!M.SOLID_WALK.has(M.tileAtPx(o.x, o.y))) { r.x = o.x; r.y = o.y; } else if (!M.SOLID_WALK.has(M.tileAtPx(o.x, r.y))) r.x = o.x; else if (!M.SOLID_WALK.has(M.tileAtPx(r.x, o.y))) r.y = o.y; r.a = turn(r.a, Math.atan2(dy, dx), dt * 7); }
    else if (d > 3) r.a = turn(r.a, Math.atan2(dy, dx), dt * 5);
  }
  while (r.acc >= 1 / HZ) { r.acc -= 1 / HZ; r.path.push([Math.round(r.x), Math.round(r.y), Math.round(r.a * 100) / 100]); }
  const g = P.guards[r.gi], back = walkPath([r.x, r.y], g.start, 78).length;
  const el = document.getElementById('recT'); if (el) el.textContent = r.t.toFixed(1);
  if (r.path.length + back >= PERIOD * HZ - 2) finishRec();
  /* 카메라: 경비를 따라감 */
  const k = Math.min(1, dt * 4); cam.z += (0.8 - cam.z) * k; cam.x += (r.x + (G.wide ? Math.max(340, G.side) / 2 / cam.z : 0) - cam.x) * k; cam.y += (r.y + (G.wide ? 0 : 60) - cam.y) * k;
}
const turn = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + Math.max(-k, Math.min(k, d)); };
function finishRec() {
  if (!rec) return;
  const r = rec, g = P.guards[r.gi];
  const back = walkPath([r.x, r.y], g.start, 78).map(p => [Math.round(p[0]), Math.round(p[1]), Math.round(p[2] * 100) / 100]);
  let path = r.path.concat(back);
  if (path.length > PERIOD * HZ) path = path.slice(0, PERIOD * HZ);
  while (path.length < PERIOD * HZ) { const l = path[path.length - 1]; path.push([l[0], l[1], Math.round((l[2] + 0.03) * 100) / 100]); }
  g.path = path; rec = null; cam = fitCam(); sfx.tap(); save(); render();
}

/* 검증 */
function runValidate() {
  const pat = clean(P);
  if (!pat.car && !pat.guards.length && !pat.cams.length) return deny(t('ed.deny.empty'));
  marks = [];
  const el = document.createElement('div'); el.className = 'modal';
  el.innerHTML = `<div class="sheet"><h2>${t('ed.vh')}</h2><p class="sub">${t('ed.vsub')}</p>
    <div class="prog"><i id="vp"></i></div><div id="vl" class="note">${t('ed.vready')}</div>
    <div id="vs"></div><div id="vb"></div></div>`;
  scr.appendChild(el);
  const g = validate(pat);
  const tick = () => {
    const t0 = performance.now(); let r;
    while (performance.now() - t0 < 30) { r = g.next(); if (r.done) break; }
    if (!r.done) { el.querySelector('#vp').style.width = (r.value.p * 100) + '%'; el.querySelector('#vl').textContent = trKo(r.value.label); setTimeout(tick, 0); return; }
    done(r.value);
  };
  const done = (res) => {
    lastResult = res; sfx.validate(res.ok);
    el.querySelector('#vp').style.width = '100%'; el.querySelector('#vl').textContent = t(res.ok ? 'ed.vpass' : 'ed.vfail');
    const order = ['A', 'B', 'C'].map(id => res.stages.find(s => s.id === id));
    el.querySelector('#vs').innerHTML = order.map(s => `<div class="stage ${s.ok ? 'ok' : 'no'}"><div class="ic">${s.ok ? '✓' : '!'}</div><div>${t('ed.stage.' + s.id)}<small>${trKo(s.msg)}</small></div></div>`).join('');
    marks = res.stages.filter(s => !s.ok).flatMap(s => s.where || []);
    if (res.ok) {
      el.querySelector('#vb').innerHTML = `<button class="big amber" id="sv">${t('ed.publish')}</button><div class="row"><button class="bpb small big" id="see">${t('ed.seePlan')}</button><button class="bpb small big" id="cl">${t('c.close')}</button></div>`;
      el.querySelector('#sv').onclick = () => { publish(pat, res); el.remove(); };
    } else {
      el.querySelector('#vb').innerHTML = `<p class="note">${t('ed.vfailNote')}</p><button class="bpb small big" id="cl">${t('ed.goFix')}</button>`;
    }
    const see = el.querySelector('#see'); if (see) see.onclick = () => { el.remove(); showPlan(pat, res); };
    el.querySelector('#cl').onclick = () => el.remove();
  };
  setTimeout(tick, 50);
}
function clean(p) {
  const o = { id: p.id, name: p.name, author: 'me', block: blockOf(p), created: p.created, car: p.car.route.length >= 2 ? { route: p.car.route.slice() } : null, guards: p.guards.filter(g => g.path && g.path.length).map(g => ({ path: g.path })), cams: p.cams.map(c => ({ x: c.x, y: c.y, a: c.a })), bars: p.bars.slice() };
  for (const k of kindsHere()) if (k.choice && p[k.field] != null) o[k.field] = p[k.field]; /* 불 순서 · 보물 자리 */
  return o;
}
export const __clean = () => clean(P); /* 점검 도구용 */
function showPlan(pat, res) {
  const A = res.stages.find(s => s.id === 'A');
  if (!A.sim) return;
  import('./replay.js?v=777828d376').then(m => m.openReplay({ kind: 'plan', name: t('ed.planName'), patrolData: pat, frames: A.sim.frames, events: A.sim.events.map(e => ({ t: e.t, type: e.type, x: e.x, y: e.y })), over: A.sim.over, t: Math.round(A.sim.frames.slice(-1)[0][0]) }, () => openEditor(P)));
}
/* 올리기: 내 순찰 목록 + 봇 도둑 10명이 바로 도전 → 잡힌 장면 · 뚫린 장면 */
function publish(pat, res) {
  pat.name = patrolName(rng(Date.now()));
  pat.id = 'me' + Date.now();
  const mine = store.get('mine', []);
  const el = document.createElement('div'); el.className = 'modal';
  el.innerHTML = `<div class="sheet"><h2>${t('ed.published', { name: displayName(pat.name) })}</h2><p class="sub">${t('ed.pubSub')}</p><div class="prog"><i id="bp"></i></div><div id="bo"></div></div>`;
  scr.appendChild(el);
  let i = 0, caught = 0;
  const tick = () => {
    const s = runBot(pat, humanBot(9000 + i + (Date.now() % 1000)), { maxT: M.SCHED ? 240 : 200, start: i % M.STARTS.length });
    if (s.over === 'caught') caught++;
    if (i < 4 || s.over === 'caught' && caught <= 3) saveReplay(s, 'guard');
    i++; el.querySelector('#bp').style.width = i * 10 + '%';
    if (i < 10) { setTimeout(tick, 0); return; }
    pat.stats = { tests: 10, caught, diff: caught / 10 };
    /* 서버(시험)에도 올림 — 서버가 모양 검사 · 검증 3단계를 다시 돌린 뒤에만 다른 사람에게 배정 */
    NET.upload(clean(pat)).then(r => { const n = el.querySelector('#srv'); if (r.ok) { pat.serverId = r.id; const m = store.get('mine', []); const me = m.find(q => q.id === pat.id); if (me) { me.serverId = r.id; store.set('mine', m); } } if (n) n.textContent = r.ok ? t('ed.srvOk', { name: displayName(r.name) }) : t('ed.srvFail', { why: whyText(r.why) + (r.detail ? ' · ' + trKo(r.detail) : '') }); });
    mine.unshift(pat); while (mine.length > 8) mine.pop(); store.set('mine', mine); store.set(draftKey(pat.block), null);
    el.querySelector('#bo').innerHTML = `<div class="kv"><span>${t('ed.thieves')}</span><b>${t('ed.pubResult', { n: caught })}</b></div><p class="note" id="srv">${t('ed.uploading')}</p><p class="note">${t('ed.pubNote')}</p>
      <button class="big amber" id="rp">${t('ed.watchCaught')}</button><button class="bpb small big" id="hm">${t('ed.home')}</button>`;
    el.querySelector('#rp').onclick = () => { G.frame = null; import('./replay.js?v=777828d376').then(m => m.openReplays('guard')); };
    el.querySelector('#hm').onclick = () => { G.frame = null; title(); };
  };
  setTimeout(tick, 60);
}

/* 그리기 */
function frame(dt) {
  if (rec) recStep(dt);
  else if (playing) { tPrev = (tPrev + dt * 2) % PERIOD; const sl = document.getElementById('sl'); if (sl) sl.value = Math.round(tPrev * 10); }
  const tl = document.getElementById('tl'); if (tl) tl.textContent = fmt(rec ? rec.t : tPrev);
  trans = Math.min(1, trans + dt / 0.6);
  draw();
}
function draw() {
  const x = night.x, bp = blueprint(), e = trans < 1 ? easeInOut(trans) : 1;
  /* 도면으로 접히는 전환: 밤 장면 위로 도면이 위에서 아래로 펼쳐짐 */
  if (e < 1) { night.begin({ ...cam }, true); night.ground(); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, night.cv.width, night.cv.height); x.restore(); }
  else night.begin(cam, true);
  const sweep = night.vy0 + (night.vy1 - night.vy0) * e;
  x.save(); x.beginPath(); x.rect(-100, -100, M.W + 200, sweep + 100); x.clip();
  x.drawImage(bp, 0, 0, M.W, M.H);
  /* 순찰 */
  const pat = clean(P);
  drawPatrolBP(x, pat, tPrev, { sel: GI(tool) });
  for (const b of P.bars) drawBarBP(x, b);
  for (const z of M.SHADE) { x.strokeStyle = 'rgba(98,227,203,.7)'; x.setLineDash([3, 3]); x.strokeRect(z.x, z.y, z.w, z.h); x.setLineDash([]); }
  for (const l of M.LAMPS) { x.strokeStyle = 'rgba(255,190,92,.35)'; x.beginPath(); x.arc(l.x, l.y, l.r, 0, 7); x.stroke(); }
  for (const es of M.ESCAPES) { x.fillStyle = 'rgba(98,227,203,.18)'; x.fillRect(es.x, es.y, es.w, es.h); x.strokeStyle = COL.me; x.strokeRect(es.x + .5, es.y + .5, es.w - 1, es.h - 1); const lb = t('ed.exitTag', { name: escapeName(es.id) }); x.save(); x.font = '600 26px Pretendard, "Apple SD Gothic Neo", sans-serif'; const hw = x.measureText(lb).width / 2 + 7; x.restore(); /* 글 길이가 언어마다 달라 가장자리 탈출선은 안쪽으로 붙임 */ const sd = M.escSide(es); tag(x, sd === 'left' ? es.x + es.w + 6 + hw : sd === 'right' ? es.x - 6 - hw : es.x + es.w / 2, es.y + es.h / 2 + (sd === 'top' ? 46 : sd === 'bottom' ? -46 : 0), lb, { color: COL.me, bg: 'rgba(14,20,48,.85)', size: 26 }); }
  for (const l of M.LOOT) { x.strokeStyle = '#ffbe5c'; x.lineWidth = 1.5; x.strokeRect(l.x - 10, l.y - 10, 20, 20); x.beginPath(); x.moveTo(l.x - 14, l.y); x.lineTo(l.x + 14, l.y); x.moveTo(l.x, l.y - 14); x.lineTo(l.x, l.y + 14); x.stroke(); x.lineWidth = 1; }
  x.save(); x.font = '600 24px Menlo, monospace'; x.fillStyle = COL.me; for (const st of M.STARTS) x.fillText(M.STARTS.length > 1 ? '▲ ' + st.id : t('ed.thiefStart'), st.x - 20, st.y - 14); x.restore();
  spots(x);
  /* 교차로 마디 */
  if (tool === 'car') M.NODES.forEach((n, i) => { const k = P.car.route.indexOf(i); x.beginPath(); x.arc(n.x, n.y, 22, 0, 7); x.fillStyle = k >= 0 ? 'rgba(255,91,107,.3)' : 'rgba(143,227,255,.1)'; x.fill(); x.strokeStyle = k >= 0 ? '#ff5b6b' : 'rgba(143,227,255,.7)'; x.lineWidth = 1.5; x.stroke(); x.lineWidth = 1; if (k >= 0) { x.fillStyle = '#fff'; x.font = '700 26px Menlo'; x.textAlign = 'center'; x.fillText(String(k + 1), n.x, n.y + 9); x.textAlign = 'start'; } });
  /* 시각 t 의 순찰과 시야 */
  const cops = copsAt(pat, tPrev);
  for (const c of cops) drawConeBP(x, c.poly, c.type);
  for (const c of cops) { if (c.type === 'car') drawCar(x, c, 1); else if (c.type === 'guard') drawPerson(x, c, c.a, '#cfefff', '#ffffff'); else { x.fillStyle = '#fff'; x.fillRect(c.x - 4, c.y - 4, 8, 8); } }
  (P.guards || []).forEach((g, i) => { if (g.start && !g.path.length) { x.strokeStyle = COL.bpLine; x.setLineDash([2, 2]); x.beginPath(); x.arc(g.start[0], g.start[1], 12, 0, 7); x.stroke(); x.setLineDash([]); tag(x, g.start[0], g.start[1] - 22, t('ed.guardStart', { n: i + 1 }), { bg: 'rgba(14,20,48,.9)', color: COL.bpLine, size: 24 }); } });
  if (rec) { drawPerson(x, rec, rec.a, '#ffbe5c', '#fff'); x.strokeStyle = 'rgba(255,190,92,.8)'; x.beginPath(); rec.path.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); if (rec.finger) { x.strokeStyle = 'rgba(255,255,255,.5)'; x.setLineDash([2, 3]); x.beginPath(); x.moveTo(rec.x, rec.y); x.lineTo(rec.finger.x, rec.finger.y); x.stroke(); x.setLineDash([]); } }
  /* 검증 실패 자리 */
  const pul = 0.5 + 0.5 * Math.sin(performance.now() / 160);
  for (const m of marks) { x.strokeStyle = `rgba(255,77,94,${0.5 + pul * 0.5})`; x.lineWidth = 2.5; x.beginPath(); x.arc(m.x, m.y, 18 + pul * 6, 0, 7); x.stroke(); x.lineWidth = 1; }
  x.restore();
  /* 펼쳐지는 가장자리 빛줄 */
  if (e < 1) { x.save(); x.shadowColor = COL.bpLine; x.shadowBlur = 16; x.strokeStyle = 'rgba(200,245,255,.95)'; x.lineWidth = 2 / cam.z; x.beginPath(); x.moveTo(night.vx0, sweep); x.lineTo(night.vx1, sweep); x.stroke(); x.restore(); }
  if (denyT > performance.now()) { x.save(); x.setTransform(night.dpr, 0, 0, night.dpr, 0, 0); tag(x, night.w / 2, night.h * 0.42, denyMsg, { size: 13, bg: 'rgba(40,10,18,.9)', color: '#ffd0d6' }); x.restore(); }
}
/* 경비 쪽 정해진 자리(파리): 경비 문 G · 카메라 후보 K(놓인 것은 보는 방향 화살) · 바리케이드 후보 B · 닫힌 구역 · 도둑 밧줄 걸 자리(참고) — 지금 도구의 자리는 진하게 */
function spots(x) {
  const gi = GI(tool), lab = (tx, ty, s, col) => tag(x, tx, ty, s, { color: col, bg: 'rgba(14,20,48,.9)', size: 22 });
  for (const z of M.LEVEL.zones || []) { if (!z[4]) continue; x.save(); x.strokeStyle = z[4] === 1 ? 'rgba(255,120,110,.45)' : 'rgba(255,190,120,.35)'; x.setLineDash(z[4] === 1 ? [] : [6, 6]); x.lineWidth = 1.5; x.strokeRect(z[0] * M.T + 3, z[1] * M.T + 3, (z[2] - z[0] + 1) * M.T - 6, (z[3] - z[1] + 1) * M.T - 6); x.restore(); }
  for (const a of M.ANCHORS) for (const e of [a.a, a.b]) { x.save(); x.strokeStyle = 'rgba(94,224,138,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(e[0] - 7, e[1]); x.lineTo(e[0] + 7, e[1]); x.moveTo(e[0], e[1] - 7); x.lineTo(e[0], e[1] + 7); x.stroke(); x.restore(); }
  for (const d of M.GUARD_DOORS) { const on = gi >= 0; x.save(); x.strokeStyle = on ? '#ffd59a' : 'rgba(255,213,154,.55)'; x.lineWidth = on ? 3 : 1.8; x.beginPath(); x.arc(d.x, d.y, 26, 0, 7); x.stroke(); if (on) { x.fillStyle = 'rgba(255,190,92,.18)'; x.fill(); } x.restore(); lab(d.x, d.y - 40, d.id, on ? '#ffd59a' : 'rgba(255,213,154,.8)'); }
  if (M.CAM_SPOTS) for (const k of M.CAM_SPOTS) { const on = tool === 'cam', used = P.cams.find(c => Math.hypot(c.x - k.x, c.y - k.y) < 2); x.save(); x.strokeStyle = used ? '#fff' : on ? '#8fe3ff' : 'rgba(143,227,255,.5)'; x.lineWidth = on ? 2.5 : 1.5; x.strokeRect(k.x - 14, k.y - 14, 28, 28); if (used) { x.translate(k.x, k.y); x.rotate(used.a); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(30, 0); x.lineTo(14, -8); x.lineTo(14, 8); x.fill(); } x.restore(); lab(k.x, k.y - 32, k.id, used ? '#fff' : '#8fe3ff'); }
  if (M.BAR_SPOTS) for (const b of M.BAR_SPOTS) { if (P.bars.some(q => Math.hypot(q.x - b.x, q.y - b.y) < 2)) continue; const on = tool === 'bar'; x.save(); x.strokeStyle = on ? 'rgba(255,91,107,.9)' : 'rgba(255,91,107,.4)'; x.setLineDash([5, 4]); x.lineWidth = on ? 2 : 1.2; const r = b.horiz ? [b.x - 64, b.y - 7, 128, 14] : [b.x - 7, b.y - 64, 14, 128]; x.strokeRect(...r); x.restore(); lab(b.x + 34, b.y - 70, b.id, '#ff9aa4'); }
  /* 불 켜지는 순서: 빛 원 둘레에 차례(1 = 먼저) */
  /* 보물 자리 후보(지금 고른 곳 진하게 · 의뢰 필수 표적이 놓이는 진열장) */
  if (M.PLAN && M.PLAN.treasure) for (const q of M.PLAN.treasure.spots) { const on = P.treasure === q.id, hot = tool === 'treasure'; if (!on && !hot) continue; x.save(); x.strokeStyle = on ? '#ffd59a' : 'rgba(255,213,154,.5)'; x.lineWidth = on ? 3 : 1.5; x.setLineDash(on ? [] : [4, 4]); x.beginPath(); x.arc(q.x, q.y, 30, 0, 7); x.stroke(); x.restore(); lab(q.x + 56, q.y, q.id + (on ? ' ★' : ''), on ? '#ffd59a' : 'rgba(255,213,154,.8)'); }
  if (M.LIGHT_GROUPS && tool === 'light') { const on = lightTimes(clean(P)), ord = M.LAMPS.map((l, i) => [i, on[i]]).filter(q => q[1] >= 0).sort((a, b) => a[1] - b[1]); ord.forEach(([i], k) => { const l = M.LAMPS[i], c = k < ord.length / 3 ? '#ffe08a' : k < ord.length * 2 / 3 ? '#ffb547' : '#c77a2a'; x.save(); x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); x.arc(l.x, l.y, Math.min(l.r, 40), 0, 7); x.stroke(); x.fillStyle = c; x.font = '700 18px Menlo, monospace'; x.textAlign = 'center'; x.fillText(String(k + 1), l.x, l.y + 6); x.restore(); }); }
}
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
