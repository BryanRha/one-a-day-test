// 경비 판 — 도면 위에 순찰차 경로 · 도보 경비(손가락으로 걸려 녹화) · 카메라 · 바리케이드를 두고, 검증 봇 3단계를 통과하면 저장
import * as M from './map.js?v=0.99.137';
import { G, show, night, store, title, saveReplay, size } from './main.js?v=0.99.137';
import { blueprint, drawPatrolBP, drawConeBP, drawBarBP, drawCar, drawPerson, COL, fmt, tag } from './render.js?v=0.99.137';
import { PERIOD, HZ, LIMITS, carPath, snapBarricade, snapCamera, expandRoute } from './patrol.js?v=0.99.137';
import { copsAt, validate, runBot } from './validate.js?v=0.99.137';
import { walkPath, patrolName, rng, humanBot } from './bots.js?v=0.99.137';
import { sfx } from './audio.js?v=0.99.137';

const cv = document.getElementById('cv'), scr = document.getElementById('scr'), app = document.getElementById('app');
let P, tool, cam, ui, tPrev = 0, playing = false, rec = null, marks = [], trans = 0, drag = null, lastResult = null;
const blank = () => ({ id: 'me' + Date.now(), name: '', author: 'me', car: { route: [] }, guards: [{ path: [] }, { path: [] }], cams: [], bars: [], created: Date.now() });

export function openEditor(existing) {
  G.screen = 'editor'; document.getElementById('hud').classList.add('hide');
  P = existing ? JSON.parse(JSON.stringify(existing)) : (store.get('draft', null) || blank());
  while (P.guards.length < 2) P.guards.push({ path: [] });
  tool = 'car'; marks = []; trans = 0; playing = false; rec = null; lastResult = null;
  size(); cam = fitCam();
  render();
  G.frame = frame;
}
function fitCam() { const r = app.getBoundingClientRect(), top = 76, bot = 270, z = Math.min(r.width / M.W, (r.height - top - bot) / M.H); return { x: M.W / 2, y: M.H / 2 + (bot - top) / 2 / z, z }; }
function save() { store.set('draft', P); }
function counts() {
  return { car: P.car.route.length >= 2 ? 1 : 0, g0: P.guards[0].path.length ? 1 : 0, g1: P.guards[1].path.length ? 1 : 0, cam: P.cams.length, bar: P.bars.length };
}
const HELP = {
  car: '<b>교차로 동그라미</b>를 차례로 누르면 순찰차 길이 생겨요. 마지막에서 첫 교차로로 저절로 돌아가요. 40초에 한 바퀴(또는 두 바퀴) 돌아요.',
  g0: '<b>경비 1</b> · 시작 자리를 누른 뒤 <b>녹화</b>를 누르고, 손가락을 대고 있는 쪽으로 경비가 걸어요. 떼면 서고, 경비 곁에서 살짝 그으면 고개를 돌려요. 40초가 차면 시작 자리로 저절로 돌아가요.',
  g1: '<b>경비 2</b> · 경비 1과 같아요. 둘이 서로 빈틈을 메우게 걸려 보세요.',
  cam: '벽에 붙은 칸을 누르면 <b>카메라</b>가 벽 반대쪽을 보고 8초마다 좌우로 훑어요. 1대까지.',
  bar: '차도 직선 구간을 누르면 <b>바리케이드</b>(차만 막음 · 사람은 지나감). 2개까지 · 다시 누르면 빼요.',
};
function render() {
  const c = counts(), allowRec = tool === 'g0' || tool === 'g1';
  const gi = tool === 'g1' ? 1 : 0, g = P.guards[gi];
  const el = show(`
    <div class="bar"><button class="back" id="bk">‹</button><div><h3>순찰 짜기 · 블록 1</h3><small>RIVERSIDE BLOCK · 40s LOOP</small></div></div>
    ${rec ? `<div class="rec"><i></i>녹화 중 <b id="recT">0.0</b>초 / 40 · 손가락 쪽으로 걸어요<button class="ghost" id="recEnd" style="height:28px;border-radius:9px;padding:0 10px;margin-left:4px">끝</button></div>` : ''}
    <div class="tools">
      <div class="scrub"><button id="pl">${playing ? '❚❚' : '▶'}</button><input id="sl" type="range" min="0" max="400" value="${Math.round(tPrev * 10)}"><span id="tl">${fmt(tPrev)}</span></div>
      <div class="chips">
        <button data-t="car" class="${tool === 'car' ? 'on' : ''} ${c.car ? 'done' : ''}">순찰차 경로<span class="n">${c.car}/1</span></button>
        <button data-t="g0" class="${tool === 'g0' ? 'on' : ''} ${c.g0 ? 'done' : ''}">경비 1<span class="n">${c.g0 ? '녹화됨' : '—'}</span></button>
        <button data-t="g1" class="${tool === 'g1' ? 'on' : ''} ${c.g1 ? 'done' : ''}">경비 2<span class="n">${c.g1 ? '녹화됨' : '—'}</span></button>
        <button data-t="cam" class="${tool === 'cam' ? 'on' : ''} ${c.cam ? 'done' : ''}">카메라<span class="n">${c.cam}/1</span></button>
        <button data-t="bar" class="${tool === 'bar' ? 'on' : ''} ${c.bar ? 'done' : ''}">바리케이드<span class="n">${c.bar}/2</span></button>
      </div>
      <div class="help">${HELP[tool]}</div>
      <div class="row">
        ${tool === 'car' ? `<button class="bpb small big" id="clr">길 지우기</button>` : ''}
        ${allowRec ? `<button class="bpb small big" id="rec" ${g.start ? '' : 'disabled style="opacity:.45"'}>${g.path.length ? '다시 녹화' : '녹화'}</button><button class="bpb small big" id="clr">지우기</button>` : ''}
        ${tool === 'cam' || tool === 'bar' ? `<button class="bpb small big" id="clr">모두 빼기</button>` : ''}
        <button class="big amber small" id="val">검증하고 올리기</button>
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
  layer.addEventListener('pointerdown', e => { layer.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cy: cam.y, cx: cam.x, moved: false, t: performance.now() }; if (rec) rec.finger = toWorld(e); });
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
    if (best < 0) return deny('교차로 동그라미를 눌러요');
    const r = P.car.route; if (r[r.length - 1] === best) return;
    r.push(best); sfx.tap();
  } else if (tool === 'g0' || tool === 'g1') {
    if (M.SOLID_WALK.has(M.tileAtPx(w.x, w.y))) return deny('걸을 수 있는 자리를 눌러요');
    const gi = tool === 'g1' ? 1 : 0; P.guards[gi] = { path: [], start: [Math.round(w.x), Math.round(w.y)] }; sfx.tap();
  } else if (tool === 'cam') {
    const c = snapCamera(w.x, w.y); if (!c) return deny('벽에 붙은 칸을 눌러요');
    P.cams = [c]; sfx.tap();
  } else if (tool === 'bar') {
    const hit = P.bars.findIndex(b => Math.hypot(b.x - w.x, b.y - w.y) < 50);
    if (hit >= 0) { P.bars.splice(hit, 1); sfx.tap(); }
    else { const b = snapBarricade(w.x, w.y); if (!b) return deny('차도 직선 구간을 눌러요 (교차로 X)'); if (P.bars.length >= LIMITS.bars) return deny('바리케이드는 2개까지예요'); P.bars.push(b); sfx.tap(); }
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
  const k = Math.min(1, dt * 4); cam.z += (0.8 - cam.z) * k; cam.x += (r.x - cam.x) * k; cam.y += (r.y + 60 - cam.y) * k;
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
  if (!pat.car && !pat.guards.length && !pat.cams.length) return deny('순찰을 하나 이상 두세요');
  marks = [];
  const el = document.createElement('div'); el.className = 'modal';
  el.innerHTML = `<div class="sheet"><h2>검증 봇이 뚫어 보는 중</h2><p class="sub">막힘 없는 순찰만 올릴 수 있어요. 세 가지를 확인해요.</p>
    <div class="prog"><i id="vp"></i></div><div id="vl" class="note">준비</div>
    <div id="vs"></div><div id="vb"></div></div>`;
  scr.appendChild(el);
  const g = validate(pat);
  const tick = () => {
    const t0 = performance.now(); let r;
    while (performance.now() - t0 < 30) { r = g.next(); if (r.done) break; }
    if (!r.done) { el.querySelector('#vp').style.width = (r.value.p * 100) + '%'; el.querySelector('#vl').textContent = r.value.label; setTimeout(tick, 0); return; }
    done(r.value);
  };
  const NAMES = { A: '㉠ 안 들키고 다 털고 걸어서 나가는 길', B: '㉡ 수배 3단계에서 걸어서 · 차로 탈출', C: '㉢ 바리케이드가 탈출선을 다 막지 않음' };
  const done = (res) => {
    lastResult = res; sfx.validate(res.ok);
    el.querySelector('#vp').style.width = '100%'; el.querySelector('#vl').textContent = res.ok ? '통과' : '고칠 곳이 있어요';
    const order = ['A', 'B', 'C'].map(id => res.stages.find(s => s.id === id));
    el.querySelector('#vs').innerHTML = order.map(s => `<div class="stage ${s.ok ? 'ok' : 'no'}"><div class="ic">${s.ok ? '✓' : '!'}</div><div>${NAMES[s.id]}<small>${s.msg}</small></div></div>`).join('');
    marks = res.stages.filter(s => !s.ok).flatMap(s => s.where || []);
    if (res.ok) {
      el.querySelector('#vb').innerHTML = `<button class="big amber" id="sv">이 순찰 올리기</button><div class="row"><button class="bpb small big" id="see">검증 봇의 숨은 길 보기</button><button class="bpb small big" id="cl">닫기</button></div>`;
      el.querySelector('#sv').onclick = () => { publish(pat, res); el.remove(); };
    } else {
      el.querySelector('#vb').innerHTML = `<p class="note">도면에 붉게 표시한 곳을 고쳐 보세요. 그대로는 올릴 수 없어요(막힘 0).</p><button class="bpb small big" id="cl">고치러 가기</button>`;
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
  import('./replay.js?v=0.99.137').then(m => m.openReplay({ kind: 'plan', name: '검증 봇의 숨은 길', patrolData: pat, frames: A.sim.frames, events: A.sim.events.map(e => ({ t: e.t, type: e.type, x: e.x, y: e.y })), over: A.sim.over, t: Math.round(A.sim.frames.slice(-1)[0][0]) }, () => openEditor(P)));
}
/* 올리기: 내 순찰 목록 + 봇 도둑 10명이 바로 도전 → 잡힌 장면 · 뚫린 장면 */
function publish(pat, res) {
  pat.name = patrolName(rng(Date.now()));
  pat.id = 'me' + Date.now();
  const mine = store.get('mine', []);
  const el = document.createElement('div'); el.className = 'modal';
  el.innerHTML = `<div class="sheet"><h2>「${pat.name}」 올림</h2><p class="sub">이름은 정해진 낱말 조합으로만 지어요. 지금 봇 도둑 10명이 들어가 보는 중…</p><div class="prog"><i id="bp"></i></div><div id="bo"></div></div>`;
  scr.appendChild(el);
  let i = 0, caught = 0;
  const tick = () => {
    const s = runBot(pat, humanBot(9000 + i + (Date.now() % 1000)), { maxT: 200 });
    if (s.over === 'caught') caught++;
    if (i < 4 || s.over === 'caught' && caught <= 3) saveReplay(s, 'guard');
    i++; el.querySelector('#bp').style.width = i * 10 + '%';
    if (i < 10) { setTimeout(tick, 0); return; }
    pat.stats = { tests: 10, caught, diff: caught / 10 };
    mine.unshift(pat); while (mine.length > 8) mine.pop(); store.set('mine', mine); store.set('draft', null);
    el.querySelector('#bo').innerHTML = `<div class="kv"><span>도둑</span><b>10명이 들어와 ${caught}명을 잡았어요</b></div><p class="note">잡힌 장면 · 뚫린 장면은 '다시 보기'의 '내 순찰에 온 도둑'에 있어요. 뚫린 길은 고칠 힌트예요.</p>
      <button class="big amber" id="rp">잡힌 장면 보기</button><button class="bpb small big" id="hm">처음 화면</button>`;
    el.querySelector('#rp').onclick = () => { G.frame = null; import('./replay.js?v=0.99.137').then(m => m.openReplays('guard')); };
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
  if (e < 1) { night.begin({ ...cam }); night.ground(); x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, night.cv.width, night.cv.height); x.restore(); }
  else night.begin(cam);
  const sweep = night.vy0 + (night.vy1 - night.vy0) * e;
  x.save(); x.beginPath(); x.rect(-100, -100, M.W + 200, sweep + 100); x.clip();
  x.drawImage(bp, 0, 0, M.W, M.H);
  /* 순찰 */
  const pat = clean(P);
  drawPatrolBP(x, pat, tPrev, { sel: tool === 'g1' ? 1 : tool === 'g0' ? 0 : -1 });
  for (const b of P.bars) drawBarBP(x, b);
  for (const z of M.SHADE) { x.strokeStyle = 'rgba(98,227,203,.7)'; x.setLineDash([3, 3]); x.strokeRect(z.x, z.y, z.w, z.h); x.setLineDash([]); }
  for (const l of M.LAMPS) { x.strokeStyle = 'rgba(255,190,92,.35)'; x.beginPath(); x.arc(l.x, l.y, M.LAMP_R, 0, 7); x.stroke(); }
  for (const es of M.ESCAPES) { x.fillStyle = 'rgba(98,227,203,.18)'; x.fillRect(es.x, es.y, es.w, es.h); x.strokeStyle = COL.me; x.strokeRect(es.x + .5, es.y + .5, es.w - 1, es.h - 1); tag(x, es.x + es.w / 2 + (es.id === 'stairs' ? 40 : es.id === 'east' ? -40 : 0), es.y + es.h / 2 + (es.id === 'bridge' ? 46 : 0), '탈출 · ' + es.name, { color: COL.me, bg: 'rgba(14,20,48,.85)', size: 26 }); }
  for (const l of M.LOOT) { x.strokeStyle = '#ffbe5c'; x.lineWidth = 1.5; x.strokeRect(l.x - 10, l.y - 10, 20, 20); x.beginPath(); x.moveTo(l.x - 14, l.y); x.lineTo(l.x + 14, l.y); x.moveTo(l.x, l.y - 14); x.lineTo(l.x, l.y + 14); x.stroke(); x.lineWidth = 1; }
  x.save(); x.font = '600 24px Menlo, monospace'; x.fillStyle = COL.me; x.fillText('▲ 도둑 시작', M.START.x - 20, M.START.y - 14); x.restore();
  /* 교차로 마디 */
  if (tool === 'car') M.NODES.forEach((n, i) => { const k = P.car.route.indexOf(i); x.beginPath(); x.arc(n.x, n.y, 22, 0, 7); x.fillStyle = k >= 0 ? 'rgba(255,91,107,.3)' : 'rgba(143,227,255,.1)'; x.fill(); x.strokeStyle = k >= 0 ? '#ff5b6b' : 'rgba(143,227,255,.7)'; x.lineWidth = 1.5; x.stroke(); x.lineWidth = 1; if (k >= 0) { x.fillStyle = '#fff'; x.font = '700 26px Menlo'; x.textAlign = 'center'; x.fillText(String(k + 1), n.x, n.y + 9); x.textAlign = 'start'; } });
  /* 시각 t 의 순찰과 시야 */
  const cops = copsAt(pat, tPrev);
  for (const c of cops) drawConeBP(x, c.poly, c.type);
  for (const c of cops) { if (c.type === 'car') drawCar(x, c, 1); else if (c.type === 'guard') drawPerson(x, c, c.a, '#cfefff', '#ffffff'); else { x.fillStyle = '#fff'; x.fillRect(c.x - 4, c.y - 4, 8, 8); } }
  (P.guards || []).forEach((g, i) => { if (g.start && !g.path.length) { x.strokeStyle = COL.bpLine; x.setLineDash([2, 2]); x.beginPath(); x.arc(g.start[0], g.start[1], 12, 0, 7); x.stroke(); x.setLineDash([]); tag(x, g.start[0], g.start[1] - 22, '경비 ' + (i + 1) + ' 시작', { bg: 'rgba(14,20,48,.9)', color: COL.bpLine, size: 24 }); } });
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
