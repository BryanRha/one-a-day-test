// 다시 보기 — 도면 위에 도둑의 길과 순찰을 시간대로 재생. 내 순찰에 잡힌 장면 · 뚫린 장면 · 내 도둑 판
import * as M from './map.js?v=0.99.137';
import { G, show, night, store, title, size } from './main.js?v=0.99.137';
import { blueprint, drawPatrolBP, drawConeBP, drawCar, drawPerson, COL, fmt, tag } from './render.js?v=0.99.137';
import { cone } from './vision.js?v=0.99.137';
import { copView } from './sim.js?v=0.99.137';
import { BOT_PATROLS } from '../data/bot_patrols.js?v=0.99.137';
import { sfx } from './audio.js?v=0.99.137';

let R, t = 0, speed = 2, playing = true, cam, back;
const findPatrol = r => r.patrolData || BOT_PATROLS.find(p => p.id === r.patrol) || store.get('mine', []).find(p => p.id === r.patrol);
export function openReplays(tab = 'thief') {
  G.screen = 'replays'; G.frame = null; document.getElementById('hud').classList.add('hide');
  const all = store.get('replays', []).slice().reverse();
  const list = all.filter(r => r.kind === tab);
  const el = show(`<div class="sheet"><h2>다시 보기</h2>
    <div class="tabs"><button data-t="thief" class="${tab === 'thief' ? 'on' : ''}">내 도둑 판</button><button data-t="guard" class="${tab === 'guard' ? 'on' : ''}">내 순찰에 온 도둑</button></div>
    <div class="list">${list.length ? list.map(r => `<button class="item" data-id="${r.id}"><div><div class="nm">${r.over === 'caught' ? '잡힌 장면' : r.over === 'escaped' ? '뚫린 장면' : '끝나지 않음'}</div><div class="meta">${r.name} · ${fmt(r.t)} · 가방 ${r.bag}/3</div></div><div class="rt" style="color:${r.over === 'caught' ? '#ff8a96' : '#62e3cb'}">${r.over === 'caught' ? '잡음' : '탈출'}</div></button>`).join('') : `<p class="sub">${tab === 'thief' ? '아직 턴 기록이 없어요.' : '순찰을 짜서 올리면 봇 도둑이 들어와 봐요.'}</p>`}</div>
    <button class="ghost small big" id="bk">돌아가기</button></div>`);
  el.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { sfx.tap(); openReplays(b.dataset.t); });
  el.querySelectorAll('.item').forEach(b => b.onclick = () => { sfx.tap(); openReplay(all.find(r => r.id === b.dataset.id), () => openReplays(tab)); });
  el.querySelector('#bk').onclick = () => { sfx.tap(); title(); };
}
export function openReplay(r, onBack) {
  if (!r || !r.frames || !r.frames.length) return;
  R = r; R.pat = findPatrol(r); back = onBack; t = 0; playing = true; speed = 2;
  G.screen = 'replay'; document.getElementById('hud').classList.add('hide');
  const sz = size(); cam = { x: M.W / 2, y: R.frames[0][2], z: sz.width / M.W * 1.6 };
  const end = R.frames[R.frames.length - 1][0];
  const el = show(`<div class="bar"><button class="back" id="bk">‹</button><div><h3>${R.kind === 'plan' ? '검증 봇의 숨은 길' : R.over === 'caught' ? '잡힌 장면' : '뚫린 장면'}</h3><small>${R.name} · REPLAY</small></div></div>
    <div class="tools"><div class="help" id="cap"></div>
      <div class="scrub"><button id="pl">❚❚</button><input id="sl" type="range" min="0" max="${Math.round(end * 10)}" value="0"><span id="tl">0:00</span><button id="sp">2×</button></div></div>`, 'bp');
  el.querySelector('#bk').onclick = () => { sfx.tap(); G.frame = null; (back || title)(); };
  el.querySelector('#pl').onclick = e => { playing = !playing; if (t >= end) t = 0; e.target.textContent = playing ? '❚❚' : '▶'; };
  el.querySelector('#sp').onclick = e => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; e.target.textContent = speed + '×'; };
  el.querySelector('#sl').oninput = e => { t = e.target.value / 10; playing = false; el.querySelector('#pl').textContent = '▶'; };
  G.frame = (dt) => {
    if (playing) { t += dt * speed; if (t >= end) { t = end; playing = false; el.querySelector('#pl').textContent = '▶'; } el.querySelector('#sl').value = Math.round(t * 10); }
    el.querySelector('#tl').textContent = fmt(t);
    const ev = R.events.filter(e => e.t <= t).slice(-1)[0];
    const CAP = { spotted: '들킴 — 여기서 시야에 걸렸어요', loot: '털기 성공', caught: '잡힘', escaped: '탈출선 통과', enter: '차에 탐', exit: '차에서 내림', wantedUp: '수배가 올랐어요' };
    el.querySelector('#cap').textContent = ev ? `${fmt(ev.t)} · ${CAP[ev.type] || ''}` : '처음 자리에서 출발';
    draw();
  };
}
function frameAt(tt) { const f = R.frames; let lo = 0, hi = f.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (f[m][0] <= tt) lo = m; else hi = m - 1; } return f[lo]; }
function draw() {
  const f = frameAt(t), x = night.x;
  cam.y += (f[2] + 40 - cam.y) * 0.08; cam.x += (Math.max(night.w / 2 / cam.z, Math.min(M.W - night.w / 2 / cam.z, f[1])) - cam.x) * 0.08;
  const hh = night.h / 2 / cam.z; cam.y = Math.max(hh - 90, Math.min(M.H - hh + 150, cam.y));
  night.begin(cam);
  x.drawImage(blueprint(), 0, 0, M.W, M.H);
  if (R.pat) drawPatrolBP(x, R.pat, t);
  for (const es of M.ESCAPES) { x.strokeStyle = COL.me; x.strokeRect(es.x + .5, es.y + .5, es.w - 1, es.h - 1); }
  /* 그 시각의 경찰과 시야 */
  for (const c of f[7]) { const cop = { type: { g: 'guard', m: 'cam', v: 'car', r: 'car' }[c[0]] || 'car', x: c[1], y: c[2], a: c[3] }; const v = copView(cop); drawConeBP(x, cone(v.x, v.y, cop.a, v.fov, v.range, v.n), cop.type); if (cop.type === 'car') drawCar(x, cop, 1); else if (cop.type === 'guard') drawPerson(x, cop, cop.a, '#cfefff', '#fff'); else { x.fillStyle = '#fff'; x.fillRect(cop.x - 4, cop.y - 4, 8, 8); } }
  /* 도둑 길 */
  x.save(); x.strokeStyle = 'rgba(98,227,203,.85)'; x.setLineDash([4, 4]); x.lineWidth = 2; x.beginPath(); let first = true;
  for (const fr of R.frames) { if (fr[0] > t) break; if (first) { x.moveTo(fr[1], fr[2]); first = false; } else x.lineTo(fr[1], fr[2]); }
  x.stroke(); x.restore();
  for (const e of R.events) { if (e.t > t) break; if (e.type === 'spotted') { x.fillStyle = COL.red; x.font = '700 16px sans-serif'; x.fillText('!', e.x - 3, e.y - 10); } if (e.type === 'loot') { x.fillStyle = COL.amber; x.beginPath(); x.moveTo(e.x, e.y - 7); x.lineTo(e.x + 6, e.y); x.lineTo(e.x, e.y + 7); x.lineTo(e.x - 6, e.y); x.fill(); } if (e.type === 'caught') { x.strokeStyle = COL.red; x.lineWidth = 3; x.beginPath(); x.moveTo(e.x - 9, e.y - 9); x.lineTo(e.x + 9, e.y + 9); x.moveTo(e.x + 9, e.y - 9); x.lineTo(e.x - 9, e.y + 9); x.stroke(); x.lineWidth = 1; tag(x, e.x, e.y - 24, '잡힘 ' + fmt(e.t), { color: '#ffb3bc', bg: 'rgba(14,20,48,.9)' }); } if (e.type === 'escaped') tag(x, e.x, e.y + 26, '탈출 ' + fmt(e.t), { color: COL.me, bg: 'rgba(14,20,48,.9)' }); }
  if (f[4]) { x.save(); x.translate(f[1], f[2]); x.strokeStyle = COL.me; x.lineWidth = 2; x.beginPath(); x.ellipse(0, 0, 40, 40, 0, 0, 7); x.stroke(); x.restore(); drawCar(x, { x: f[1], y: f[2], a: f[3] }, 0); }
  else { x.save(); x.shadowColor = COL.me; x.shadowBlur = 12; x.fillStyle = COL.me; x.beginPath(); x.arc(f[1], f[2], 7, 0, 7); x.fill(); x.restore(); }
  if (f[5] > 0) { x.save(); x.setTransform(night.dpr, 0, 0, night.dpr, 0, 0); tag(x, night.w / 2, 92, '수배 ' + f[5] + '단계', { color: '#ffb3bc', bg: 'rgba(40,10,18,.9)', size: 12 }); x.restore(); }
}
