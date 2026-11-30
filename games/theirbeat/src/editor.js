// 경비 판 — 도면 위에 순찰차 경로 · 도보 경비(손가락으로 걸려 녹화) · 카메라 · 바리케이드를 두고, 검증 봇 3단계를 통과하면 저장
import * as M from './map.js?v=0.99.139';
import { G, show, night, store, title, saveReplay, size } from './main.js?v=0.99.139';
import { blueprint, drawPatrolBP, drawConeBP, drawBarBP, drawCar, drawPerson, COL, fmt, tag } from './render.js?v=0.99.139';
import { PERIOD, HZ, LIMITS, carPath, snapBarricade, snapCamera, expandRoute } from './patrol.js?v=0.99.139';
import { copsAt, validate, runBot } from './validate.js?v=0.99.139';
import { walkPath, patrolName, rng, humanBot } from './bots.js?v=0.99.139';
import { sfx } from './audio.js?v=0.99.139';
import * as NET from './net.js?v=0.99.139';
import { t, displayName, whyText, trKo, escapeName } from './i18n.js?v=0.99.139';

const cv = document.getElementById('cv'), scr = document.getElementById('scr'), app = document.getElementById('app');
let P, tool, cam, ui, tPrev = 0, playing = false, rec = null, marks = [], trans = 0, drag = null, lastResult = null;
const blank = () => ({ id: 'me' + Date.now(), name: '', author: 'me', car: { route: [] }, guards: [{ path: [] }, { path: [] }], cams: [], bars: [], created: Date.now() });

export const __cam = () => cam; /* 점검 도구용 */
export function openEditor(existing) {
  G.screen = 'editor'; document.getElementById('hud').classList.add('hide');
  P = existing ? JSON.parse(JSON.stringify(existing)) : (store.get('draft', null) || blank());
  while (P.guards.length < 2) P.guards.push({ path: [] });
  tool = 'car'; marks = []; trans = 0; playing = false; rec = null; lastResult = null;
  size(); cam = fitCam();
  render();
  G.frame = frame;
}
function fitCam() {
  const r = app.getBoundingClientRect();
  /* PC: 오른쪽 도구 판을 뺀 자리에 도면 전체 */
  if (G.wide) { const side = Math.max(340, G.side), top = 80, bot = 24, z = Math.min((r.width - side - 60) / M.W, (r.height - top - bot) / M.H); return { x: M.W / 2 + side / 2 / z, y: M.H / 2 - (top - bot) / 2 / z, z }; }
  const top = 76, bot = 270, z = Math.min(r.width / M.W, (r.height - top - bot) / M.H); return { x: M.W / 2, y: M.H / 2 + (bot - top) / 2 / z, z };
}
function save() { store.set('draft', P); }
function counts() {
  return { car: P.car.route.length >= 2 ? 1 : 0, g0: P.guards[0].path.length ? 1 : 0, g1: P.guards[1].path.length ? 1 : 0, cam: P.cams.length, bar: P.bars.length };
}
const HELP = k => t('ed.help.' + k);
function render() {
  const c = counts(), allowRec = tool === 'g0' || tool === 'g1';
  const gi = tool === 'g1' ? 1 : 0, g = P.guards[gi];
  const el = show(`
    <div class="bar"><button class="back" id="bk">‹</button><div><h3>${t('ed.title')}</h3><small>RIVERSIDE BLOCK · 40s LOOP</small></div></div>
    ${rec ? `<div class="rec"><i></i>${t('ed.rec', { t: '<b id="recT">0.0</b>' })}<button class="ghost" id="recEnd" style="height:28px;border-radius:9px;padding:0 10px;margin-left:4px">${t('ed.recEnd')}</button></div>` : ''}
    <div class="tools">
      <div class="scrub"><button id="pl">${playing ? '❚❚' : '▶'}</button><input id="sl" type="range" min="0" max="400" value="${Math.round(tPrev * 10)}"><span id="tl">${fmt(tPrev)}</span></div>
      <div class="chips">
        <button data-t="car" class="${tool === 'car' ? 'on' : ''} ${c.car ? 'done' : ''}">${t('ed.car')}<span class="n">${c.car}/1</span></button>
        <button data-t="g0" class="${tool === 'g0' ? 'on' : ''} ${c.g0 ? 'done' : ''}">${t('ed.g0')}<span class="n">${c.g0 ? t('ed.recorded') : '—'}</span></button>
        <button data-t="g1" class="${tool === 'g1' ? 'on' : ''} ${c.g1 ? 'done' : ''}">${t('ed.g1')}<span class="n">${c.g1 ? t('ed.recorded') : '—'}</span></button>
        <button data-t="cam" class="${tool === 'cam' ? 'on' : ''} ${c.cam ? 'done' : ''}">${t('ed.cam')}<span class="n">${c.cam}/1</span></button>
        <button data-t="bar" class="${tool === 'bar' ? 'on' : ''} ${c.bar ? 'done' : ''}">${t('ed.bar')}<span class="n">${c.bar}/2</span></button>
      </div>
      <div class="help">${HELP(tool)}</div>
      <div class="row">
        ${tool === 'car' ? `<button class="bpb small big" id="clr">${t('ed.clearRoute')}</button>` : ''}
        ${allowRec ? `<button class="bpb small big" id="rec" ${g.start ? '' : 'disabled style="opacity:.45"'}>${g.path.length ? t('ed.reRecord') : t('ed.record')}</button><button class="bpb small big" id="clr">${t('ed.clear')}</button>` : ''}
        ${tool === 'cam' || tool === 'bar' ? `<button class="bpb small big" id="clr">${t('ed.removeAll')}</button>` : ''}
        <button class="big amber small" id="val">${t('ed.validate')}</button>
      </div>
    </div>`, 'bp');
  el.querySelector('#bk').onclick = () => { sfx.tap(); save(); G.frame = null; title(); };
  el.querySelectorAll('.chips button').forEach(b => b.onclick = () => { sfx.tap(); tool = b.dataset.t; rec = null; render(); });
  el.querySelector('#pl').onclick = () => { playing = !playing; render(); };
  el.querySelector('#sl').oninput = e => { tPrev = e.target.value / 10; playing = false; };
  const clr = el.querySelector('#clr');
  if (clr) clr.onclick = () => { sfx.tap(); if (tool === 'car') P.car.route = []; else if (tool === 'cam') P.cams = []; else if (tool === 'bar') P.bars = []; else P.guards[gi] = { path: [] }; save(); marks = []; render(); };
  const rb = el.querySelector('#rec');
  if (rb) rb.onclick = () => { if (!g.start) return; sfx.tap(); startRec(gi); };
  const re = el.querySelector('#recEnd'); if (re) re.onclick = () => finishRec();
  el.querySelector('#val').onclick = () => { sfx.tap(); runValidate(); };
  /* 지도 위 손가락: 끌면 위아래로 밀기 · 짧게 누르면 도구 */
  const layer = document.createElement('div'); layer.style.cssText = 'position:absolute;inset:0'; el.prepend(layer);
  layer.addEventListener('pointerdown', e => { try { layer.setPointerCapture(e.pointerId); } catch (er) { /* 가상 커서 */ } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cy: cam.y, cx: cam.x, moved: false, t: performance.now() }; if (rec) rec.finger = toWorld(e); });
  layer.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; if (rec) { rec.finger = toWorld(e); return; } const dy = e.clientY - drag.y, dx = e.clientX - drag.x; if (Math.hypot(dx, dy) > 8) drag.moved = true; if (drag.moved) { cam.y = drag.cy - dy / cam.z; clampCam(); } });
  const up = e => { if (!drag || e.pointerId !== drag.id) return; if (rec) { rec.finger = null; drag = null; return; } if (!drag.moved) tapTool(toWorld(e)); drag = null; };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  layer.addEventListener('wheel', e => { cam.y += e.deltaY / cam.z * 0.6; clampCam(); }, { passive: true });
  return el;
}
function toWorld(e) { const r = app.getBoundingClientRect(); return { x: cam.x + (e.clientX - r.left - r.width / 2) / cam.z, y: cam.y + (e.clientY - r.top - r.height / 2) / cam.z }; }
function clampCam() { const f = fitCam(); if (cam.z <= f.z + 0.01) { cam.y = Math.max(f.y - 200, Math.min(f.y + 200, cam.y)); return; } const hh = night.h / 2 / cam.z; cam.y = Math.max(hh - 120, Math.min(M.H - hh + 200, cam.y)); }
function tapTool(w) {
  marks = [];
  if (tool === 'car') {
    let best = -1, bd = 60; M.NODES.forEach((n, i) => { const d = Math.hypot(n.x - w.x, n.y - w.y); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return deny(t('ed.deny.node'));
    const r = P.car.route; if (r[r.length - 1] === best) return;
    r.push(best); sfx.tap();
  } else if (tool === 'g0' || tool === 'g1') {
    if (M.SOLID_WALK.has(M.tileAtPx(w.x, w.y))) return deny(t('ed.deny.walk'));
    const gi = tool === 'g1' ? 1 : 0; P.guards[gi] = { path: [], start: [Math.round(w.x), Math.round(w.y)] }; sfx.tap();
  } else if (tool === 'cam') {
    const c = snapCamera(w.x, w.y); if (!c) return deny(t('ed.deny.wall'));
    P.cams = [c]; sfx.tap();
  } else if (tool === 'bar') {
    const hit = P.bars.findIndex(b => Math.hypot(b.x - w.x, b.y - w.y) < 50);
    if (hit >= 0) { P.bars.splice(hit, 1); sfx.tap(); }
    else { const b = snapBarricade(w.x, w.y); if (!b) return deny(t('ed.deny.road')); if (P.bars.length >= LIMITS.bars) return deny(t('ed.deny.bars')); P.bars.push(b); sfx.tap(); }
  }
  save(); render();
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
  return { id: p.id, name: p.name, author: 'me', created: p.created, car: p.car.route.length >= 2 ? { route: p.car.route.slice() } : null, guards: p.guards.filter(g => g.path && g.path.length).map(g => ({ path: g.path })), cams: p.cams.slice(), bars: p.bars.slice() };
}
function showPlan(pat, res) {
  const A = res.stages.find(s => s.id === 'A');
  if (!A.sim) return;
  import('./replay.js?v=0.99.139').then(m => m.openReplay({ kind: 'plan', name: t('ed.planName'), patrolData: pat, frames: A.sim.frames, events: A.sim.events.map(e => ({ t: e.t, type: e.type, x: e.x, y: e.y })), over: A.sim.over, t: Math.round(A.sim.frames.slice(-1)[0][0]) }, () => openEditor(P)));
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
    const s = runBot(pat, humanBot(9000 + i + (Date.now() % 1000)), { maxT: 200 });
    if (s.over === 'caught') caught++;
    if (i < 4 || s.over === 'caught' && caught <= 3) saveReplay(s, 'guard');
    i++; el.querySelector('#bp').style.width = i * 10 + '%';
    if (i < 10) { setTimeout(tick, 0); return; }
    pat.stats = { tests: 10, caught, diff: caught / 10 };
    /* 서버(시험)에도 올림 — 서버가 모양 검사 · 검증 3단계를 다시 돌린 뒤에만 다른 사람에게 배정 */
    NET.upload(clean(pat)).then(r => { const n = el.querySelector('#srv'); if (r.ok) { pat.serverId = r.id; const m = store.get('mine', []); const me = m.find(q => q.id === pat.id); if (me) { me.serverId = r.id; store.set('mine', m); } } if (n) n.textContent = r.ok ? t('ed.srvOk', { name: displayName(r.name) }) : t('ed.srvFail', { why: whyText(r.why) + (r.detail ? ' · ' + trKo(r.detail) : '') }); });
    mine.unshift(pat); while (mine.length > 8) mine.pop(); store.set('mine', mine); store.set('draft', null);
    el.querySelector('#bo').innerHTML = `<div class="kv"><span>${t('ed.thieves')}</span><b>${t('ed.pubResult', { n: caught })}</b></div><p class="note" id="srv">${t('ed.uploading')}</p><p class="note">${t('ed.pubNote')}</p>
      <button class="big amber" id="rp">${t('ed.watchCaught')}</button><button class="bpb small big" id="hm">${t('ed.home')}</button>`;
    el.querySelector('#rp').onclick = () => { G.frame = null; import('./replay.js?v=0.99.139').then(m => m.openReplays('guard')); };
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
  drawPatrolBP(x, pat, tPrev, { sel: tool === 'g1' ? 1 : tool === 'g0' ? 0 : -1 });
  for (const b of P.bars) drawBarBP(x, b);
  for (const z of M.SHADE) { x.strokeStyle = 'rgba(98,227,203,.7)'; x.setLineDash([3, 3]); x.strokeRect(z.x, z.y, z.w, z.h); x.setLineDash([]); }
  for (const l of M.LAMPS) { x.strokeStyle = 'rgba(255,190,92,.35)'; x.beginPath(); x.arc(l.x, l.y, M.LAMP_R, 0, 7); x.stroke(); }
  for (const es of M.ESCAPES) { x.fillStyle = 'rgba(98,227,203,.18)'; x.fillRect(es.x, es.y, es.w, es.h); x.strokeStyle = COL.me; x.strokeRect(es.x + .5, es.y + .5, es.w - 1, es.h - 1); const lb = t('ed.exitTag', { name: escapeName(es.id) }); x.save(); x.font = '600 26px Pretendard, "Apple SD Gothic Neo", sans-serif'; const hw = x.measureText(lb).width / 2 + 7; x.restore(); /* 글 길이가 언어마다 달라 가장자리 탈출선은 안쪽으로 붙임 */ tag(x, es.id === 'stairs' ? es.x + es.w + 6 + hw : es.id === 'east' ? es.x - 6 - hw : es.x + es.w / 2, es.y + es.h / 2 + (es.id === 'bridge' ? 46 : 0), lb, { color: COL.me, bg: 'rgba(14,20,48,.85)', size: 26 }); }
  for (const l of M.LOOT) { x.strokeStyle = '#ffbe5c'; x.lineWidth = 1.5; x.strokeRect(l.x - 10, l.y - 10, 20, 20); x.beginPath(); x.moveTo(l.x - 14, l.y); x.lineTo(l.x + 14, l.y); x.moveTo(l.x, l.y - 14); x.lineTo(l.x, l.y + 14); x.stroke(); x.lineWidth = 1; }
  x.save(); x.font = '600 24px Menlo, monospace'; x.fillStyle = COL.me; x.fillText(t('ed.thiefStart'), M.START.x - 20, M.START.y - 14); x.restore();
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
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
