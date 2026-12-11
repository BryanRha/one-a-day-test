// 그리기 — 밤 미니어처(도둑 판) · 도면(경비 판 · 다시 보기). 빛 = 판정: 시야 다각형을 그대로 빛으로 그린다.
import * as M from './map.js?v=777828d376';
import { barRect, carAt, guardAt, carPath, PERIOD, CAM_SWEEP } from './patrol.js?v=777828d376';
import { copView, copViewDay, taken, phaseAt, inDayShade, crowdsAt, lightTimes, nearAnchor, bagLoad } from './sim.js?v=777828d376';
import { cone, VIEW, VIEW_DAY } from './vision.js?v=777828d376';
import { t as tr } from './i18n.js?v=777828d376';

export const COL = { amber: '#f2b65a', me: '#62e3cb', red: '#ff4d5e', blue: '#4f8bff', ink: '#0b0f15', bp: '#0e1430', bpLine: '#8fe3ff' };
let bg = [], cars = null, ready = false, artFor = null; /* artFor: 배경 그림을 불러온 지도 id — 지금 지도와 다르면 배경 없이(어두운 바닥) */
/* 15° 기울인 카메라(대표 11-30): 판정은 위에서 본 2D 그대로, 그리기만 땅을 세로 cos15 로 누름. 아트 bg15 = 땅 층 + 건물 층(사람 위) */
export const TILT = { on: false, k: 1, meta: null, g: [], o: [], people: null };
const K15 = Math.cos(15 * Math.PI / 180);
export function loadArt(base = 'art/') {
  const ps = [], A = M.ART; artFor = M.LEVEL.id;
  if (A.bg15 && !/[?&]flat=1/.test(location.search)) ps.push(fetch(base + A.bg15 + '/meta.json').then(r => r.ok ? r.json() : null).then(m => {
    if (!m) return;
    const one = (arr, name, r, c) => new Promise(res => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = `${base}${A.bg15}/${name.replace('{r}', r).replace('{c}', c)}`; (arr[r] || (arr[r] = []))[c] = i; });
    const all = [];
    for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) { all.push(one(TILT.g, m.ground, r, c)); all.push(one(TILT.o, m.over, r, c)); }
    all.push(new Promise(res => { const i = new Image(); i.onload = () => { TILT.people = i; res(true); }; i.onerror = () => res(false); i.src = base + 'people.png'; }));
    return Promise.all(all).then(ok => { if (ok.slice(0, -1).every(Boolean)) { TILT.meta = m; TILT.on = true; TILT.k = K15; } });
  }).catch(() => {}));
  if (A.tiles) for (let r = 0; r < A.tileRows; r++) for (let c = 0; c < A.tileCols; c++) ps.push(new Promise(res => { const i = new Image(); i.onload = () => res(); i.onerror = () => res(); i.src = `${base}bg/${A.tiles}_${r}_${c}.jpg`; (bg[r] || (bg[r] = []))[c] = i; }));
  ps.push(new Promise(res => { cars = new Image(); cars.onload = res; cars.onerror = res; cars.src = base + 'cars.png'; }));
  return Promise.all(ps).then(() => { ready = true; });
}
/* 차 그림: 0 청록(내 차) · 1 순찰차 · 2 회색 세단 · 3 승합 */
function drawCar(x, c, look, glow) {
  x.save(); x.translate(c.x, c.y); x.rotate(c.a);
  x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); roundRect(x, -37 + 3, -19 + 4, 74, 38, 9); x.fill();
  if (cars && cars.complete && cars.naturalWidth) x.drawImage(cars, look * 148, 0, 148, 76, -37, -19, 74, 38);
  else { x.fillStyle = look === 0 ? COL.me : look === 1 ? '#eee' : '#555'; x.fillRect(-37, -19, 74, 38); }
  x.restore();
}
function roundRect(x, a, b, w, h, r) { x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
/* 사람: 위에서 본 어깨 + 머리 */
function drawPerson(x, p, a, body, head, scale = 1, walkT = 0) {
  x.save(); x.translate(p.x, p.y); x.rotate(a); x.scale(scale, scale);
  x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.ellipse(2, 3, 9, 10, 0, 0, 7); x.fill();
  const sw = Math.sin(walkT * 12) * 2.5;
  x.fillStyle = body; x.beginPath(); x.ellipse(sw * 0.3, -7 - sw, 3, 3.4, 0, 0, 7); x.ellipse(-sw * 0.3, 7 + sw, 3, 3.4, 0, 0, 7); x.fill();
  x.beginPath(); x.ellipse(0, 0, 5.5, 8.5, 0, 0, 7); x.fill();
  x.fillStyle = head; x.beginPath(); x.arc(1.5, 0, 4.4, 0, 7); x.fill();
  x.restore();
}
/* 15° 서 있는 사람(아트 people.png): 돌리지 않고 발 기준으로 세움 · 왼쪽으로 가면 뒤집기 · 걸으면 1→0→2→0 · 숙이면 0.8배 */
function drawStand(x, p, a, row, walkT, crouch, ring) {
  const im = TILT.people;
  x.save(); x.translate(p.x, p.y);
  x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(1, 1, 9, 6, 0, 0, 7); x.fill();
  if (ring) { x.strokeStyle = ring; x.lineWidth = 1.2; x.beginPath(); x.ellipse(0, 0, 9, 9, 0, 0, 7); x.stroke(); }
  const f = walkT ? [1, 0, 2, 0][Math.floor(walkT * 8) % 4] : 0, flip = Math.cos(a) < -0.1;
  x.scale((flip ? -1 : 1), (crouch ? 0.8 : 1) / (x.getTransform().d / x.getTransform().a || 1) * 1);
  x.drawImage(im, f * 48, row * 72, 48, 72, -12, -36 * 0.97, 24, 36);
  x.restore();
}
/* 둥근 칠 박스(말풍선 꼬리표) */
export function tag(x, tx, ty, text, opt = {}) {
  x.save(); x.font = `600 ${opt.size || 11}px Pretendard, "Apple SD Gothic Neo", sans-serif`; x.textBaseline = 'middle';
  const w = x.measureText(text).width + 14, h = (opt.size || 11) + 9;
  x.fillStyle = opt.bg || 'rgba(9,13,19,.78)'; x.beginPath(); roundRect(x, tx - w / 2, ty - h / 2, w, h, h / 2); x.fill();
  if (opt.line) { x.strokeStyle = opt.line; x.lineWidth = 1; x.stroke(); }
  x.fillStyle = opt.color || '#eef1f4'; x.textAlign = 'center'; x.fillText(text, tx, ty + 0.5); x.restore();
}
const fmt = t => { t = Math.max(0, t); return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };

/* ── 밤 장면 ─────────────────────────────── */
export class Night {
  constructor(canvas) { this.cv = canvas; this.x = canvas.getContext('2d'); this.lm = document.createElement('canvas'); this.lx = this.lm.getContext('2d'); this.fx = 'high'; this.bright = 1; this.trail = []; }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px'; const q = this.fx === 'high' ? 0.5 : 0.34; this.lm.width = Math.ceil(w * q); this.lm.height = Math.ceil(h * q); this.lq = q; }
  /* cam: {x,y,z} 화면 가운데 월드 좌표 · 배율 */
  /* flat: 도면(경비 판 · 다시 보기)은 기울이지 않음 */
  begin(cam, flat = false) {
    const x = this.x; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#05080c'; x.fillRect(0, 0, this.cv.width, this.cv.height);
    const tilt = TILT.on && artFor === M.LEVEL.id;
    const k = this.k = flat || !tilt ? 1 : TILT.k; this.flat = flat || !tilt;
    x.setTransform(this.dpr * cam.z, 0, 0, this.dpr * cam.z * k, this.dpr * (this.w / 2 - cam.x * cam.z), this.dpr * (this.h / 2 - cam.y * cam.z * k));
    this.cam = cam;
    this.vx0 = cam.x - this.w / 2 / cam.z; this.vy0 = cam.y - this.h / 2 / cam.z / k; this.vx1 = cam.x + this.w / 2 / cam.z; this.vy1 = cam.y + this.h / 2 / cam.z / k;
  }
  /* 월드 → 화면 px(글 · 칸 계산용) */
  toScreen(wx, wy) { const c = this.cam; return { x: this.w / 2 + (wx - c.x) * c.z, y: this.h / 2 + (wy - c.y) * c.z * this.k }; }
  ground(s) {
    const x = this.x;
    if (!this.flat) { this.tiles(TILT.g); return; }
    const A = M.ART, BGW = A.tileW; if (!A.tiles && !A.bg15) { this.gray(); if (s) this.grayMarks(s); return; } if (artFor !== M.LEVEL.id || !A.tiles) return;
    for (let r = 0; r < A.tileRows; r++) for (let c = 0; c < A.tileCols; c++) {
      const wx = c * BGW, wy = r * BGW; if (wx > this.vx1 || wy > this.vy1 || wx + BGW < this.vx0 || wy + BGW < this.vy0) continue;
      const im = bg[r] && bg[r][c]; if (im && im.naturalWidth) x.drawImage(im, wx, wy, im.naturalWidth / 2, im.naturalHeight / 2);
    }
  }
  /* ── 회색 상자(그림 없는 지도): 칸 · 바닥 재질 그대로 그림(그림 = 판정) ── */
  gray() {
    const x = this.x, T = M.T, c0 = Math.max(0, Math.floor(this.vx0 / T) - 1), c1 = Math.min(M.COLS - 1, Math.ceil(this.vx1 / T)), r0 = Math.max(0, Math.floor(this.vy0 / T) - 1), r1 = Math.min(M.ROWS - 1, Math.ceil(this.vy1 / T));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const ch = M.GRID[r][c], X = c * T, Y = r * T;
      if (ch === '#' || ch === 'w') { x.fillStyle = ch === '#' ? '#23262c' : '#30343b'; x.fillRect(X, Y, T, T); continue; }
      if (ch === '~') { x.fillStyle = '#17304a'; x.fillRect(X, Y, T, T); x.strokeStyle = 'rgba(140,190,230,.18)'; x.lineWidth = 1; x.beginPath(); x.moveTo(X + 4, Y + 12 + (c % 2) * 6); x.lineTo(X + 14, Y + 9 + (c % 2) * 6); x.stroke(); continue; }
      const mat = M.matAt(X + 16, Y + 16), base = GRAY[ch === '=' ? 'asphalt' : ch === 'k' ? 'gravel' : ch === 'b' ? 'wood' : ch === 't' ? 'metal' : mat || 'stone'] || GRAY.stone;
      x.fillStyle = base[0]; x.fillRect(X, Y, T, T);
      x.strokeStyle = base[1]; x.fillStyle = base[1]; x.lineWidth = 1;
      if (mat === 'parquet' && ch === 'f') { x.beginPath(); for (let k = 0; k < 4; k++) { x.moveTo(X, Y + 4 + k * 8); x.lineTo(X + T, Y + 4 + k * 8); } x.stroke(); }
      else if (mat === 'carpet' && ch === 'f') { x.fillRect(X, Y + 13, T, 6); }
      else if (ch === 'k' || mat === 'gravel') { for (let k = 0; k < 5; k++) x.fillRect(X + ((c * 7 + k * 13) % 29), Y + ((r * 11 + k * 7) % 29), 2, 2); }
      else if (ch === 'b') { x.beginPath(); for (let k = 0; k < 4; k++) { x.moveTo(X + 4 + k * 8, Y); x.lineTo(X + 4 + k * 8, Y + T); } x.stroke(); }
      else if (ch === 't' || ch === 'x') { x.beginPath(); for (let k = 0; k < 4; k++) { x.moveTo(X, Y + 4 + k * 8); x.lineTo(X + T, Y + 4 + k * 8); } x.moveTo(X + 16, Y); x.lineTo(X + 16, Y + T); x.stroke(); }
      else if (ch === '=') { if (r % 4 === 1 && c % 3 === 0) { x.fillStyle = 'rgba(230,230,210,.35)'; x.fillRect(X + 4, Y + 30, 18, 3); } }
      else { x.strokeStyle = 'rgba(0,0,0,.08)'; x.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1); }
      if (ch === 'd') { x.fillStyle = '#5b4632'; x.fillRect(X + 4, Y + 4, T - 8, T - 8); }
      if (ch === 'G') { x.fillStyle = 'rgba(150,205,230,.55)'; x.fillRect(X, Y, T, T); x.strokeStyle = 'rgba(230,250,255,.45)'; x.beginPath(); x.moveTo(X, Y + T); x.lineTo(X + T, Y); x.stroke(); }
      if (ch === 'V') { x.fillStyle = '#b79a3c'; x.fillRect(X, Y, T, T); x.strokeStyle = '#3d3214'; x.lineWidth = 2; if (M.GRID[r - 1] && M.GRID[r - 1][c] !== 'V') { x.beginPath(); x.moveTo(X, Y + 1); x.lineTo(X + T, Y + 1); x.stroke(); } if (M.GRID[r + 1] && M.GRID[r + 1][c] !== 'V') { x.beginPath(); x.moveTo(X, Y + T - 1); x.lineTo(X + T, Y + T - 1); x.stroke(); } }
    }
    /* 벽 윗면 밝은 테두리(상자로 보이게) */
    x.save(); x.strokeStyle = 'rgba(190,200,215,.35)'; x.lineWidth = 1.5; x.beginPath();
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const ch = M.GRID[r][c]; if (ch !== '#' && ch !== 'w') continue; const X = c * M.T, Y = r * M.T, o = (cc, rr) => !'#w'.includes(M.tileAt(cc, rr)); if (o(c, r + 1)) { x.moveTo(X, Y + M.T - 1); x.lineTo(X + M.T, Y + M.T - 1); } if (o(c, r - 1)) { x.moveTo(X, Y + 1); x.lineTo(X + M.T, Y + 1); } if (o(c + 1, r)) { x.moveTo(X + M.T - 1, Y); x.lineTo(X + M.T - 1, Y + M.T); } if (o(c - 1, r)) { x.moveTo(X + 1, Y); x.lineTo(X + 1, Y + M.T); } }
    x.stroke(); x.restore();
    for (const f of M.FURNITURE) { x.fillStyle = f.kind === 'safe' ? '#4a4f58' : 'rgba(200,230,240,.55)'; x.fillRect(f.x, f.y, f.w, f.h); x.strokeStyle = '#1a1d22'; x.lineWidth = 1.5; x.strokeRect(f.x, f.y, f.w, f.h); }
  }
  /* 시간표 판정 표시(땅 위): 닫힌 구역 테두리 + 빗금(1:00 에 서쪽부터 퍼짐) · 낮 그림자(남색) · 인파(원 · 흐름 화살표 · 점 사람) · 떨어진 물건 */
  grayMarks(s) {
    if (!M.SCHED) return;
    const x = this.x, t = s.t, S = M.SCHED, T = M.T;
    for (const z of zoneRects()) {
      const X = z[0] * T, Y = z[1] * T, W = (z[2] - z[0] + 1) * T, H = (z[3] - z[1] + 1) * T;
      if (X > this.vx1 || Y > this.vy1 || X + W < this.vx0 || Y + H < this.vy0) continue;
      const k = z[4] === 1 ? 1 : Math.max(0, Math.min(1, (t - S.close) / 4));
      x.save(); x.strokeStyle = z[4] === 1 || k > 0 ? 'rgba(255,120,110,.55)' : 'rgba(255,190,120,.4)'; x.setLineDash(k > 0 ? [] : [6, 6]); x.lineWidth = 2; x.strokeRect(X + 2, Y + 2, W - 4, H - 4); x.setLineDash([]);
      if (k > 0) { x.beginPath(); x.rect(X, Y, W * k, H); x.clip(); x.strokeStyle = 'rgba(255,110,100,.16)'; x.lineWidth = 2; x.beginPath(); for (let i = -H; i < W; i += 18) { x.moveTo(X + i, Y + H); x.lineTo(X + i + H, Y); } x.stroke(); }
      x.restore();
    }
    if (t < S.dusk[1] && M.DAY_SHADE) { x.fillStyle = `rgba(20,30,70,${t < S.dusk[0] ? 0.3 : 0.3 * (S.dusk[1] - t) / (S.dusk[1] - S.dusk[0])})`; for (const z of M.DAY_SHADE[t < S.shade2 ? 0 : 1]) x.fillRect(z.x, z.y, z.w, z.h); }
    for (const g of crowdsAt(t)) {
      if (g.x < this.vx0 - 80 || g.x > this.vx1 + 80 || g.y < this.vy0 - 80 || g.y > this.vy1 + 80) continue;
      x.save(); x.fillStyle = 'rgba(255,255,255,.08)'; x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.2; x.setLineDash([4, 4]); x.beginPath(); x.arc(g.x, g.y, g.r, 0, 7); x.fill(); x.stroke(); x.setLineDash([]);
      const a = Math.atan2(g.dy, g.dx); x.translate(g.x, g.y); x.rotate(a); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo(g.r + 10, 0); x.lineTo(g.r - 2, -7); x.lineTo(g.r - 2, 7); x.fill(); x.rotate(-a);
      for (let k = 0; k < 9; k++) { const u = (k * 2.399 + g.j) % 6.283, d = g.r * (0.25 + 0.6 * ((k * 37) % 10) / 10), w = Math.sin(t * 3 + k) * 1.5; x.fillStyle = k % 3 ? 'rgba(220,215,205,.85)' : 'rgba(170,190,210,.85)'; x.beginPath(); x.arc(Math.cos(u) * d + w, Math.sin(u) * d, 3.2, 0, 7); x.fill(); }
      x.restore();
    }
    for (const d of s.dropped || []) { x.save(); x.strokeStyle = COL.amber; x.lineWidth = 2; x.setLineDash([3, 3]); x.beginPath(); x.arc(d.x, d.y, 11, 0, 7); x.stroke(); x.setLineDash([]); x.fillStyle = COL.amber; x.beginPath(); x.moveTo(d.x, d.y - 6); x.lineTo(d.x + 5, d.y); x.lineTo(d.x, d.y + 6); x.lineTo(d.x - 5, d.y); x.fill(); x.restore(); }
  }
  /* 낮 · 해 질 녘: 시야는 빛이 아니라 '옅은 눈길 띠'(닫힌 구역 안에서만 진함) · 내 발 소리 원 · 수상함 눈 · 소리 듣고 돌아본 경비 '?' */
  dayTop(s, ui) {
    if (!M.SCHED) return;
    const x = this.x, ph = phaseAt(s.t);
    if (ph !== 'night') {
      const closed = closedPath(s.t), fade = ph === 'dusk' ? (M.SCHED.dusk[1] - s.t) / (M.SCHED.dusk[1] - M.SCHED.dusk[0]) : 1;
      for (const cop of s.cops) {
        const P = cop.dpoly; if (!P || !P.length) continue;
        x.save(); x.beginPath(); x.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) x.lineTo(P[i], P[i + 1]); x.closePath();
        x.fillStyle = `rgba(255,236,190,${0.12 * fade})`; x.fill(); x.strokeStyle = `rgba(255,214,150,${0.5 * fade})`; x.lineWidth = 1; x.stroke();
        x.clip(); x.fillStyle = `rgba(255,120,70,${0.32 * fade})`; x.fill(closed); x.restore();
      }
    }
    const p = s.p;
    if (s.noise > 0) { x.save(); x.strokeStyle = 'rgba(160,220,255,.55)'; x.lineWidth = 1.5; x.setLineDash([2, 5]); x.beginPath(); x.arc(p.x, p.y, s.noise, 0, 7); x.stroke(); x.restore(); }
    for (const cop of s.cops) if (cop.look && ui.labels !== false) tag(x, cop.x, cop.y - 24, '?', { color: '#ffd59a' });
    if (s.sus && !s.over && s.wanted === 0 && ph !== 'night') {
      const seen = s.seenNow, ex = p.x, ey = p.y - 34;
      x.save(); x.fillStyle = seen ? 'rgba(255,77,94,.92)' : 'rgba(30,24,16,.85)'; x.strokeStyle = seen ? '#fff' : '#ffd59a'; x.lineWidth = 1.6;
      x.beginPath(); x.ellipse(ex, ey, 11, 7, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = seen ? '#fff' : '#ffd59a'; x.beginPath(); x.arc(ex, ey, 3, 0, 7); x.fill(); x.restore();
      if (ui.labels !== false) tag(x, ex + 54, ey, tr('sus.' + s.sus), { color: seen ? '#ffb3bc' : '#ffd59a' });
    }
  }
  /* 적외선 안경(정보만 · 판정과 무관): 카메라 훑는 범위 전체 + 지금 원뿔(화면 밖 카메라는 가장자리 화살표) · 1:00 에 닫힐 구역 미리 보기 · 이 바닥의 걷기/뛰기 소리 반경 */
  irTop(s, ui) {
    if (!s.irOn) return;
    const x = this.x, t = s.t, ph = M.SCHED ? phaseAt(t) : 'night', GR = '#7dff9a', lab = ui.labels !== false;
    x.save();
    for (const cop of s.cops) if (cop.type === 'cam') {
      const c = s.patrol.cams[cop.i], v = ph === 'day' ? VIEW_DAY.cam : VIEW.cam, env = cone(cop.x, cop.y, c.a, v.fov + CAM_SWEEP * 2, v.range, 36);
      pathPoly(x, env); x.fillStyle = 'rgba(125,255,154,.10)'; x.fill(); x.setLineDash([5, 5]); x.strokeStyle = 'rgba(125,255,154,.55)'; x.lineWidth = 1.5; x.stroke(); x.setLineDash([]);
      const P = cop.poly && cop.poly.length ? cop.poly : null;
      if (P) { pathPoly(x, P); x.fillStyle = 'rgba(125,255,154,.18)'; x.fill(); x.strokeStyle = GR; x.lineWidth = 2; x.stroke(); }
      if (cop.x < this.vx0 + 10 || cop.x > this.vx1 - 10 || cop.y < this.vy0 + 10 || cop.y > this.vy1 - 10) {
        const m = 26 / this.cam.z, ex = Math.max(this.vx0 + m, Math.min(this.vx1 - m, cop.x)), ey = Math.max(this.vy0 + m, Math.min(this.vy1 - m, cop.y)), a = Math.atan2(cop.y - ey, cop.x - ex), k = 1 / this.cam.z;
        x.save(); x.translate(ex, ey); x.rotate(a); x.scale(k, k); x.fillStyle = GR; x.beginPath(); x.moveTo(12, 0); x.lineTo(-6, -8); x.lineTo(-6, 8); x.closePath(); x.fill(); x.restore();
      }
    }
    if (M.SCHED && t < M.SCHED.close) for (const z of zoneRects()) if (z[4] === 2) {
      const X = z[0] * M.T, Y = z[1] * M.T, W = (z[2] - z[0] + 1) * M.T, H = (z[3] - z[1] + 1) * M.T;
      x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.strokeStyle = 'rgba(125,255,154,.22)'; x.lineWidth = 2; x.beginPath(); for (let i = -H; i < W; i += 22) { x.moveTo(X + i, Y + H); x.lineTo(X + i + H, Y); } x.stroke(); x.restore();
      x.strokeStyle = 'rgba(125,255,154,.7)'; x.lineWidth = 2; x.setLineDash([8, 6]); x.strokeRect(X + 3, Y + 3, W - 6, H - 6); x.setLineDash([]);
      if (lab) tag(x, X + W / 2, Y + H / 2, tr('ir.closeIn', { s: Math.ceil(M.SCHED.close - t) }), { color: GR, bg: 'rgba(6,24,12,.85)' });
    }
    const p = s.p;
    if (M.MATS && p.mode === 'foot') {
      const mul = M.BAG ? 1 + M.BAG.soundMul * bagLoad(p) : 1, w = M.floorNoise(p.x, p.y, false) * mul, r = M.floorNoise(p.x, p.y, true) * mul;
      for (const [rad, a, key] of [[r, 0.45, 'ir.run'], [w, 0.85, 'ir.walk']]) {
        if (!(rad > 0)) continue;
        x.strokeStyle = `rgba(125,255,154,${a})`; x.lineWidth = 1.5; x.setLineDash(key === 'ir.run' ? [3, 6] : [8, 4]); x.beginPath(); x.arc(p.x, p.y, rad, 0, 7); x.stroke(); x.setLineDash([]);
        if (lab) tag(x, p.x + rad * 0.71 + 26, p.y - rad * 0.71, tr(key, { n: Math.round(rad) }), { color: GR, bg: 'rgba(6,24,12,.8)' });
      }
    }
    x.restore();
  }
  /* bg15 조각: 그림 y = 월드 y·2·cos15 + 원점 → 월드 y 로 되돌려 지금 변환(세로 cos15)에 그대로 */
  tiles(arr) {
    const x = this.x, m = TILT.meta, C = m.chunk, k = TILT.k;
    for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) {
      const im = arr[r] && arr[r][c]; if (!im || !im.naturalWidth) continue;
      const wx = c * C / 2, wy = (r * C - m.y_offset) / (2 * k), ww = im.naturalWidth / 2, wh = im.naturalHeight / (2 * k);
      if (wx > this.vx1 || wy > this.vy1 || wx + ww < this.vx0 || wy + wh < this.vy0) continue;
      x.drawImage(im, wx, wy, ww, wh);
    }
  }
  /* 건물 층(사람 · 차 위) + 가림 규칙: 건물 화면 사각형(meta.buildings)이 나 · 경비 · 차의 몸(발~머리)을 실제로 덮을 때만
     그 둘레 타원 안을 0.25 로 — 두 번 그림(타원 밖 1.0 · 안 0.25 · 화면 크기 보조 캔버스 없이) */
  over(s) {
    if (this.flat) return;
    const m = TILT.meta, k = TILT.k, x = this.x;
    if (!this.bld) this.bld = m.buildings.map(b => ({ x0: b.x0 / 2, x1: b.x1 / 2, y0: (b.y0 - m.y_offset) / (2 * k), y1: (b.y1 - m.y_offset) / (2 * k) }));
    const ents = [{ x: s.p.x, y: s.p.y, h: s.p.mode === 'car' ? 30 : 38, r: s.p.mode === 'car' ? 90 : 62 }];
    for (const c of s.cops) if (c.type !== 'cam') ents.push({ x: c.x, y: c.y, h: c.type === 'guard' ? 38 : 30, r: c.type === 'guard' ? 62 : 90 });
    const cut = [];
    for (const e of ents) {
      if (e.x < this.vx0 - 100 || e.x > this.vx1 + 100 || e.y < this.vy0 - 100 || e.y > this.vy1 + 150) continue;
      const top = e.y - e.h / k;
      if (this.bld.some(b => e.x > b.x0 - 6 && e.x < b.x1 + 6 && e.y > b.y0 && top < b.y1 && !(e.y > b.y1 - 2))) cut.push(e);
    }
    if (!cut.length) { this.tiles(TILT.o); return; }
    const ell = () => { for (const e of cut) { x.moveTo(e.x + e.r, e.y - e.r * 0.45); x.ellipse(e.x, e.y - e.r * 0.45, e.r, e.r * 1.25, 0, 0, Math.PI * 2); } };
    x.save(); x.beginPath(); x.rect(this.vx0 - 10, this.vy0 - 10, this.vx1 - this.vx0 + 20, this.vy1 - this.vy0 + 20); ell(); x.clip('evenodd'); this.tiles(TILT.o); x.restore();
    x.save(); x.beginPath(); ell(); x.clip(); x.globalAlpha = 0.25; this.tiles(TILT.o); x.restore();
  }
  /* 판정 표시(그늘 · 탈출선 · 발자국 · 털 곳 · 열쇠 차 고리) — 15° 에선 건물 층 위에 그려야 안 가려짐 */
  marks(s, t) {
    const x = this.x;
    /* 그늘 · 탈출선 */
    x.save(); x.setLineDash([4, 4]); x.lineWidth = 1.2;
    /* 밤 그늘(숨는 곳)은 낮엔 안 그림 */
    if (!M.SCHED || phaseAt(s.t) !== 'day') for (const z of M.SHADE) { x.fillStyle = 'rgba(98,227,203,.07)'; x.fillRect(z.x, z.y, z.w, z.h); x.strokeStyle = 'rgba(98,227,203,.55)'; x.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2); }
    x.setLineDash([]); x.restore();
    for (const e of M.ESCAPES) {
      const pul = 0.6 + 0.4 * Math.sin(t * 3);
      x.save(); x.shadowColor = COL.me; x.shadowBlur = 12; x.strokeStyle = `rgba(98,227,203,${0.55 + 0.35 * pul})`; x.lineWidth = 4; x.lineCap = 'round';
      const sd = M.escSide(e); /* 지도 가장자리 쪽에 빛줄 */
      x.beginPath(); if (sd === 'top') { x.moveTo(e.x + 10, e.y + 18); x.lineTo(e.x + e.w - 10, e.y + 18); } else if (sd === 'right') { x.moveTo(e.x + e.w - 14, e.y + 10); x.lineTo(e.x + e.w - 14, e.y + e.h - 10); } else if (sd === 'bottom') { x.moveTo(e.x + 10, e.y + e.h - 18); x.lineTo(e.x + e.w - 10, e.y + e.h - 18); } else { x.moveTo(e.x + 6, e.y + 8); x.lineTo(e.x + 6, e.y + e.h - 8); }
      x.stroke(); x.restore();
    }
    /* 내 발자국 */
    x.fillStyle = 'rgba(98,227,203,.5)';
    this.trail.forEach((p, i) => { x.globalAlpha = i / this.trail.length * 0.6; x.beginPath(); x.arc(p[0], p[1], 1.8, 0, 7); x.fill(); });
    x.globalAlpha = 1;
    /* 털 곳 */
    for (const l of M.LOOT) {
      const done = taken(s, l.id), prog = (s.p.rob[l.id] || 0) / l.hold;
      x.save(); x.translate(l.x, l.y);
      x.strokeStyle = done ? 'rgba(242,182,90,.45)' : COL.amber; x.lineWidth = 2;
      x.beginPath(); x.arc(0, 0, 13, 0, 7); x.stroke();
      if (!done) { x.globalAlpha = 0.35 + 0.25 * Math.sin(t * 4); x.beginPath(); x.arc(0, 0, 17 + 2 * Math.sin(t * 4), 0, 7); x.stroke(); x.globalAlpha = 1; }
      if (prog > 0 && !done) { x.lineWidth = 3.5; x.strokeStyle = '#ffe0a8'; x.beginPath(); x.arc(0, 0, 13, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); x.stroke(); }
      if (done) { x.strokeStyle = COL.amber; x.lineWidth = 2; x.beginPath(); x.moveTo(-5, 0); x.lineTo(-1, 4); x.lineTo(6, -4); x.stroke(); }
      x.restore();
    }
    /* 밧줄 걸 자리(초록 십자) · 짝 사이 점선 — 밧줄을 든 판은 40px 안 자리를 진하게 */
    if (M.ANCHORS.length) {
      const na = s.tool === 'rope' && s.toolLeft > 0 && !s.rope && s.p.mode === 'foot' ? nearAnchor(s) : null;
      x.save(); x.lineCap = 'round';
      for (const a of M.ANCHORS) {
        x.strokeStyle = 'rgba(94,224,138,.35)'; x.lineWidth = 1.5; x.setLineDash([3, 6]); x.beginPath(); x.moveTo(a.a[0], a.a[1]); x.lineTo(a.b[0], a.b[1]); x.stroke(); x.setLineDash([]);
        for (const e of [a.a, a.b]) { const hot = na && na.x === e[0] && na.y === e[1]; drawCross(x, e[0], e[1], hot ? 11 : 8, hot ? '#9dffb8' : 'rgba(94,224,138,.9)', hot ? 3 : 2.2); if (hot) { x.strokeStyle = 'rgba(157,255,184,.8)'; x.lineWidth = 1.5; x.setLineDash([4, 4]); x.beginPath(); x.arc(e[0], e[1], 40, 0, 7); x.stroke(); x.setLineDash([]); } }
      }
      x.restore();
    }
    /* 열쇠 꽂힌 차 표시 */
    if (s.p.mode === 'foot') for (const c of s.cars) if (c.kind === 'key') { const d = Math.hypot(c.x - s.p.x, c.y - s.p.y); if (d < 220) { x.save(); x.strokeStyle = `rgba(98,227,203,${d < 44 ? 0.95 : 0.45})`; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); x.ellipse(c.x, c.y, 46, 46, 0, 0, 7); x.stroke(); x.restore(); } }
  }
  /* 판 그리기 */
  draw(s, ui = {}) {
    const x = this.x, t = s.t, wanted = s.wanted;
    this.ground(s);
    /* 바퀴 자국 */
    x.save(); x.fillStyle = 'rgba(0,0,0,.28)';
    for (const k of s.skids) { x.save(); x.translate(k[0], k[1]); x.rotate(k[2]); x.fillRect(-2, -14, 5, 3); x.fillRect(-2, 11, 5, 3); x.restore(); }
    x.restore();
    if (this.flat) this.marks(s, t);
    /* 바리케이드 */
    for (const b of (s.extraBar ? [...s.bars, s.extraBar] : s.bars)) drawBar(x, b, t);
    /* 순찰차 앞길(빨간 점선) · 경비 미래 위치 */
    if (wanted === 0 && ui.hints !== false) {
      for (const cop of s.cops) {
        if (cop.mode !== 'patrol') continue;
        if (cop.type === 'car') {
          x.save(); x.strokeStyle = 'rgba(255,77,94,.75)'; x.setLineDash([7, 7]); x.lineWidth = 2; x.beginPath();
          for (let k = 0; k <= 30; k++) { const q = carAt(s.patrol.car, t + 0.5 + k * 0.2); if (k === 0) x.moveTo(q.x, q.y); else x.lineTo(q.x, q.y); }
          x.stroke(); x.restore();
        } else if (cop.type === 'guard') {
          const g = s.patrol.guards[cop.i];
          x.fillStyle = 'rgba(242,182,90,.7)';
          for (let k = 1; k <= 12; k++) { const q = guardAt(g, t + k * 0.5); x.beginPath(); x.arc(q.x, q.y, 1.6, 0, 7); x.fill(); }
          const gh = guardAt(g, t + 3);
          if (Math.hypot(gh.x - cop.x, gh.y - cop.y) > 30) { x.save(); x.setLineDash([3, 3]); x.strokeStyle = 'rgba(242,182,90,.8)'; x.lineWidth = 1.2; x.beginPath(); x.arc(gh.x, gh.y, 9, 0, 7); x.stroke(); x.restore(); if (ui.labels !== false) tag(x, gh.x + 40, gh.y - 2, tr('tag.here', { t: fmt((t + 3) % PERIOD) })); }
        }
      }
    }
    /* 차들 */
    for (const c of s.cars) drawCar(x, c, c.kind === 'key' ? 0 : c.look || 2, false);
    for (const cop of s.cops) if (cop.type === 'car' || cop.type === 'reinf') drawCar(x, cop, 1);
    /* 경비 · 카메라 */
    for (const cop of s.cops) {
      if (cop.type === 'guard') { if (!this.flat && TILT.people) drawStand(x, cop, cop.a, 1, t * (cop.mode === 'patrol' ? 1 : 1.4), false); else drawPerson(x, cop, cop.a, '#3a4b63', '#56677f', 1.25, cop.mode === 'patrol' ? t : t * 1.4); }
      if (cop.type === 'cam') { x.save(); x.translate(cop.x, cop.y); x.rotate(cop.a); x.fillStyle = '#222'; x.fillRect(-5, -4, 12, 8); x.fillStyle = '#9aa'; x.fillRect(5, -2.5, 4, 5); x.fillStyle = wanted ? COL.red : '#ff6b6b'; x.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); x.beginPath(); x.arc(-2, 0, 1.6, 0, 7); x.fill(); x.restore(); }
    }
    /* 도둑 도구: 꺼진 카메라 · 소리 미끼 자리 · 가 보는 경비 */
    for (const cop of s.cops) {
      if (cop.type === 'cam' && cop.off > t) { x.save(); x.strokeStyle = 'rgba(98,227,203,.85)'; x.setLineDash([2, 3]); x.beginPath(); x.arc(cop.x, cop.y, 13, 0, 7); x.stroke(); x.restore(); if (ui.labels !== false) tag(x, cop.x, cop.y - 22, tr('tag.camOff', { n: Math.ceil(cop.off - t) }), { color: COL.me }); }
      if (cop.type === 'guard' && cop.mode === 'lure' && ui.labels !== false) tag(x, cop.x, cop.y - 24, '?', { color: '#ffd59a' });
    }
    if (s.lure && t - s.lure.t < 7) { const k = (t - s.lure.t) % 1; x.save(); x.strokeStyle = `rgba(98,227,203,${0.8 * (1 - k)})`; x.lineWidth = 1.5; x.beginPath(); x.arc(s.lure.x, s.lure.y, 6 + k * 30, 0, 7); x.stroke(); x.fillStyle = COL.me; x.beginPath(); x.arc(s.lure.x, s.lure.y, 2.5, 0, 7); x.fill(); x.restore(); }
    /* 나 */
    if (s.p.mode === 'foot') {
      const p = s.p;
      x.save(); const g = x.createRadialGradient(p.x, p.y, 2, p.x, p.y, 22); g.addColorStop(0, 'rgba(98,227,203,.35)'); g.addColorStop(1, 'rgba(98,227,203,0)'); x.fillStyle = g; x.fillRect(p.x - 22, p.y - 22, 44, 44); x.restore();
      if (!this.flat && TILT.people) drawStand(x, p, p.a, 0, p.moving ? t : 0, p.crouch, 'rgba(98,227,203,.85)'); else drawPerson(x, p, p.a, p.crouch ? '#1d4f49' : '#24605a', COL.me, p.crouch ? 0.85 : 1, p.moving ? t : 0);
      if (s.hidden) { x.save(); x.strokeStyle = 'rgba(98,227,203,.9)'; x.setLineDash([2, 3]); x.beginPath(); x.arc(p.x, p.y, 14, 0, 7); x.stroke(); x.restore(); }
      /* 밧줄: 1.2초 무방비 진행 고리 · 짝 자리까지 줄 */
      if (s.rope) { const r = s.rope, k = Math.max(0, Math.min(1, (t - r.t0) / (r.until - r.t0))); x.save(); x.strokeStyle = 'rgba(157,255,184,.75)'; x.lineWidth = 1.5; x.setLineDash([2, 4]); x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(r.x, r.y); x.stroke(); x.setLineDash([]); drawCross(x, r.x, r.y, 9, '#9dffb8', 2.5); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 5; x.beginPath(); x.arc(p.x, p.y, 20, 0, 7); x.stroke(); x.strokeStyle = '#9dffb8'; x.lineWidth = 3.5; x.lineCap = 'round'; x.beginPath(); x.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); x.stroke(); x.restore(); }
    } else {
      const c = s.cars[s.p.car];
      x.save(); x.strokeStyle = 'rgba(98,227,203,.8)'; x.lineWidth = 2; x.beginPath(); x.ellipse(c.x, c.y, 44, 44, 0, 0, 7); x.stroke(); x.restore();
    }
    /* 건물 층(15°) — 빛 합성 앞에(밤 어둠이 같이 먹게) */
    this.over(s);
    if (!this.flat) this.marks(s, t);
    /* 빛(= 판정) */
    this.lights(s);
    this.dayTop(s, ui);
    this.irTop(s, ui);
    /* 시야 가장자리(판정 경계선) */
    x.save(); x.lineWidth = 1;
    for (const cop of s.cops) {
      if (!cop.poly || !cop.poly.length || cop.poly === cop.dpoly) continue;
      x.strokeStyle = cop.type === 'guard' ? 'rgba(255,214,150,.55)' : 'rgba(235,240,255,.45)';
      x.beginPath(); x.moveTo(cop.poly[0], cop.poly[1]); for (let i = 2; i < cop.poly.length; i += 2) x.lineTo(cop.poly[i], cop.poly[i + 1]); x.closePath(); x.stroke();
    }
    const on = M.SCHED ? lightTimes(s.patrol) : null;
    for (const [li, l] of M.LAMPS.entries()) { if (l.x < this.vx0 - l.r - 12 || l.x > this.vx1 + l.r + 12 || l.y < this.vy0 - l.r - 12 || l.y > this.vy1 + l.r + 12) continue; if (on && s.t < on[li]) { if (this.flat) drawLampPost(x, l, true); continue; } x.strokeStyle = 'rgba(242,182,90,.28)'; x.setLineDash([2, 4]); x.beginPath(); x.arc(l.x, l.y, l.r, 0, 7); x.stroke(); x.setLineDash([]); if (this.flat) drawLampPost(x, l); }
    x.restore();
    /* 경광등 */
    for (const cop of s.cops) if ((cop.type === 'car' || cop.type === 'reinf') && cop.mode !== 'patrol') {
      const ph = Math.sin(t * 14 + cop.x) > 0;
      x.save(); x.globalCompositeOperation = 'lighter';
      for (const [col, sx] of [[COL.red, ph ? 1 : 0.25], [COL.blue, ph ? 0.25 : 1]]) {
        const ox = col === COL.red ? -6 : 6, cx = cop.x + Math.cos(cop.a + Math.PI / 2) * ox, cy = cop.y + Math.sin(cop.a + Math.PI / 2) * ox;
        const g = x.createRadialGradient(cx, cy, 1, cx, cy, 70); g.addColorStop(0, hexA(col, 0.55 * sx)); g.addColorStop(1, hexA(col, 0)); x.fillStyle = g; x.fillRect(cx - 70, cy - 70, 140, 140);
      }
      x.restore();
    }
    /* 수배 중 '시야 밖' 진행 고리 */
    if (s.wanted > 0 && !s.seenNow && !s.over) {
      const rr = s.p.mode === 'car' ? 48 : 18, k = Math.min(1, s.oos / 4);
      x.save(); x.strokeStyle = COL.me; x.lineWidth = 3; x.lineCap = 'round'; x.shadowColor = COL.me; x.shadowBlur = 8;
      x.beginPath(); x.arc(s.p.x, s.p.y, rr, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); x.stroke(); x.restore();
      if (ui.labels !== false) tag(x, s.p.x + rr + 44, s.p.y, tr('tag.oos', { s: s.oos.toFixed(1) }));
    }
    /* 눈치 꼬리표 */
    if (s.wanted === 0 && s.notice > 0.03 && ui.labels !== false) tag(x, s.p.x, s.p.y - 26, tr('tag.notice', { n: Math.round(s.notice * 100) }), { color: '#ff8a96' });
    if (s.wanted > 0 && s.lastSeen && !s.seenNow) { x.save(); x.strokeStyle = COL.red; x.lineWidth = 1.5; x.setLineDash([3, 3]); x.beginPath(); x.arc(s.lastSeen.x, s.lastSeen.y, 10, 0, 7); x.stroke(); x.restore(); if (ui.labels !== false) tag(x, s.lastSeen.x, s.lastSeen.y - 22, tr('tag.lastSeen'), { color: '#ff8a96' }); }
  }
  lights(s) {
    const x = this.x, lx = this.lx, q = this.lq, cam = this.cam;
    let amb = this.flat ? (this.fx === 'high' ? 0.29 : 0.4) : (this.fx === 'high' ? 0.34 : 0.42); /* 15° 배경: 아트 제안 0.38~0.42 는 시안 A 보다 물 빠져 보여 0.34(빛 대비 유지) */
    /* 시간표 지도: 낮은 밝게(0.97) · 해 질 녘 6초 동안 밤 밝기로 · 시야는 낮엔 빛이 아님(dayTop 이 눈길 띠로 그림) */
    const ph = M.SCHED ? phaseAt(s.t) : 'night', on = M.SCHED ? lightTimes(s.patrol) : null, D = M.SCHED && M.SCHED.dusk;
    const nk = ph === 'day' ? 0 : ph === 'dusk' ? (s.t - D[0]) / (D[1] - D[0]) : 1;
    if (M.SCHED) amb = 0.97 + (amb - 0.97) * Math.min(1, nk * 1.15);
    lx.setTransform(1, 0, 0, 1, 0, 0);
    const a = Math.round(255 * amb * this.bright);
    lx.globalCompositeOperation = 'source-over'; lx.fillStyle = `rgb(${a - 6},${a},${a + 14})`; lx.fillRect(0, 0, this.lm.width, this.lm.height);
    lx.setTransform(q * cam.z, 0, 0, q * cam.z * this.k, q * (this.w / 2 - cam.x * cam.z), q * (this.h / 2 - cam.y * cam.z * this.k));
    lx.globalCompositeOperation = 'lighter';
    for (const [li, l] of M.LAMPS.entries()) { if (on && s.t < on[li]) continue; if (l.x < this.vx0 - l.r - 22 || l.x > this.vx1 + l.r + 22 || l.y < this.vy0 - l.r - 22 || l.y > this.vy1 + l.r + 22) continue; const g = lx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); g.addColorStop(0, 'rgba(255,185,100,1)'); g.addColorStop(0.7, 'rgba(255,160,70,.55)'); g.addColorStop(1, 'rgba(255,160,70,.0)'); lx.fillStyle = g; lx.fillRect(l.x - l.r - 2, l.y - l.r - 2, l.r * 2 + 4, l.r * 2 + 4); }
    for (const cop of s.cops) {
      if (!cop.poly || !cop.poly.length || ph === 'day') continue;
      const v = copView(cop), warm = cop.type === 'guard';
      lx.save(); lx.beginPath(); lx.moveTo(cop.poly[0], cop.poly[1]); for (let i = 2; i < cop.poly.length; i += 2) lx.lineTo(cop.poly[i], cop.poly[i + 1]); lx.closePath(); lx.clip();
      const g = lx.createRadialGradient(v.x, v.y, 0, v.x, v.y, v.range);
      if (warm) { g.addColorStop(0, 'rgba(255,215,150,.95)'); g.addColorStop(1, 'rgba(255,190,110,.35)'); } else if (cop.type === 'cam') { g.addColorStop(0, 'rgba(255,200,150,.7)'); g.addColorStop(1, 'rgba(255,180,120,.25)'); } else { g.addColorStop(0, 'rgba(240,240,255,.95)'); g.addColorStop(1, 'rgba(220,225,255,.32)'); }
      lx.fillStyle = g; lx.fillRect(v.x - v.range, v.y - v.range, v.range * 2, v.range * 2); lx.restore();
    }
    /* 수배: 붉은 · 파란 빛이 길을 물들임 */
    if (s.wanted > 0) for (const cop of s.cops) if (cop.type === 'car' || cop.type === 'reinf') { const ph = Math.sin(s.t * 14 + cop.x) > 0; const g = lx.createRadialGradient(cop.x, cop.y, 0, cop.x, cop.y, 120); g.addColorStop(0, ph ? 'rgba(255,60,80,.55)' : 'rgba(70,120,255,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = g; lx.fillRect(cop.x - 120, cop.y - 120, 240, 240); }
    /* 내 몸 둘레 아주 약한 빛(어두운 폰에서도 나를 찾게) */
    const g = lx.createRadialGradient(s.p.x, s.p.y, 0, s.p.x, s.p.y, 60); g.addColorStop(0, 'rgba(90,140,140,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = g; lx.fillRect(s.p.x - 60, s.p.y - 60, 120, 120);
    /* 합성: 곱하기(어둠) → 더하기(빛 번짐) */
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = true;
    x.globalCompositeOperation = 'multiply'; x.drawImage(this.lm, 0, 0, this.cv.width, this.cv.height);
    if (this.fx === 'high' && (!M.SCHED || nk > 0)) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = M.SCHED ? 0.34 * nk : 0.34; /* 낮엔 더하기 번짐을 끔(물 빠져 보임) */ x.drawImage(this.lm, 0, 0, this.cv.width, this.cv.height); x.globalAlpha = 1; }
    x.restore();
    /* 시야 안을 한 번 더 따뜻하게(판정 면이 또렷하게) */
    x.save(); x.globalCompositeOperation = 'lighter';
    for (const cop of s.cops) {
      if (!cop.poly || !cop.poly.length || ph === 'day') continue; const v = copView(cop), warm = cop.type !== 'car' && cop.type !== 'reinf';
      x.beginPath(); x.moveTo(cop.poly[0], cop.poly[1]); for (let i = 2; i < cop.poly.length; i += 2) x.lineTo(cop.poly[i], cop.poly[i + 1]); x.closePath();
      const g = x.createRadialGradient(v.x, v.y, 0, v.x, v.y, v.range); g.addColorStop(0, warm ? 'rgba(255,170,70,.30)' : 'rgba(200,210,255,.22)'); g.addColorStop(1, warm ? 'rgba(255,150,60,.06)' : 'rgba(200,210,255,.04)');
      x.fillStyle = g; x.fill();
    }
    x.restore();
  }
  /* 화면 효과: 수배 가장자리 번짐 · 위아래 흐림 대신 어둠 */
  post(s) {
    const x = this.x; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); const W = this.cv.width, H = this.cv.height;
    let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(3,5,9,.55)'); g.addColorStop(0.16, 'rgba(3,5,9,0)'); g.addColorStop(0.8, 'rgba(3,5,9,0)'); g.addColorStop(1, 'rgba(3,5,9,.6)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (s.irOn) { x.fillStyle = 'rgba(40,255,120,.09)'; x.fillRect(0, 0, W, H); const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7); v.addColorStop(0, 'rgba(0,40,10,0)'); v.addColorStop(1, 'rgba(0,40,10,.45)'); x.fillStyle = v; x.fillRect(0, 0, W, H); } /* 안경 화면 물들임(정보만) */
    if (s.wanted > 0) {
      const ph = Math.sin(s.t * 7) > 0, k = 0.18 + s.wanted * 0.08;
      for (const [col, side] of [[ph ? COL.red : COL.blue, 0], [ph ? COL.blue : COL.red, 1]]) { const gg = x.createLinearGradient(side ? W : 0, 0, side ? W - W * 0.22 : W * 0.22, 0); gg.addColorStop(0, hexA(col, k)); gg.addColorStop(1, hexA(col, 0)); x.fillStyle = gg; x.fillRect(side ? W * 0.78 : 0, 0, W * 0.22, H); }
    }
    x.restore();
  }
}
function pathPoly(x, P) { x.beginPath(); x.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) x.lineTo(P[i], P[i + 1]); x.closePath(); }
function drawCross(x, cx, cy, r, col, w) { x.save(); x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = w + 2.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - r, cy); x.lineTo(cx + r, cy); x.moveTo(cx, cy - r); x.lineTo(cx, cy + r); x.stroke(); x.strokeStyle = col; x.lineWidth = w; x.stroke(); x.restore(); }
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
/* 회색 상자 바닥 색 [바탕, 무늬] */
const GRAY = { stone: ['#8d8b85', '#7c7a74'], carpet: ['#7d3a38', '#94504a'], parquet: ['#8f6c44', '#7a5a36'], lino: ['#71807d', '#66726f'], metal: ['#636c75', '#525a62'], gravel: ['#827a6c', '#6c6558'], wood: ['#7d5d3b', '#664a2e'], asphalt: ['#3f4348', '#36393d'] };
/* 구역 사각형 · 지금 닫힌 곳 Path2D(낮 눈길 띠가 진해지는 곳) — 지도마다 */
let ZR = null, ZP = {};
M.onLevel(d => { ZR = (d.zones || []).filter(z => z[4]); ZP = {}; });
const zoneRects = () => ZR || [];
function closedPath(t) {
  const k = M.SCHED && t >= M.SCHED.close ? 2 : 1;
  if (ZP[k]) return ZP[k];
  const p = new Path2D(); for (const z of zoneRects()) if (z[4] === 1 || k === 2) p.rect(z[0] * M.T, z[1] * M.T, (z[2] - z[0] + 1) * M.T, (z[3] - z[1] + 1) * M.T);
  return (ZP[k] = p);
}
function drawLampPost(x, l, off) { if (off) { x.save(); x.fillStyle = '#3a3f45'; x.beginPath(); x.arc(l.x, l.y, 3, 0, 7); x.fill(); x.restore(); return; } x.save(); x.fillStyle = 'rgba(0,0,0,.5)'; x.beginPath(); x.arc(l.x + 2, l.y + 3, 3.5, 0, 7); x.fill(); x.fillStyle = '#3a3f45'; x.beginPath(); x.arc(l.x, l.y, 3, 0, 7); x.fill(); x.fillStyle = '#ffd59a'; x.beginPath(); x.arc(l.x, l.y, 1.6, 0, 7); x.fill(); x.restore(); }
function drawBar(x, b, t) {
  const r = barRect(b);
  x.save(); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(r.x + 3, r.y + 4, r.w, r.h);
  x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.clip();
  x.fillStyle = '#e9e4da'; x.fillRect(r.x, r.y, r.w, r.h);
  x.fillStyle = '#c8262c'; const L = Math.max(r.w, r.h);
  for (let i = -L; i < L; i += 14) { x.beginPath(); if (b.horiz) { x.moveTo(r.x + i, r.y + r.h); x.lineTo(r.x + i + 7, r.y + r.h); x.lineTo(r.x + i + 7 + r.h, r.y); x.lineTo(r.x + i + r.h, r.y); } else { x.moveTo(r.x, r.y + i); x.lineTo(r.x, r.y + i + 7); x.lineTo(r.x + r.w, r.y + i + 7 + r.w); x.lineTo(r.x + r.w, r.y + i + r.w); } x.fill(); }
  x.restore();
  if (b.extra) { x.save(); x.fillStyle = Math.sin(t * 8) > 0 ? COL.red : COL.blue; x.beginPath(); x.arc(r.x + 4, r.y + 4, 3, 0, 7); x.arc(r.x + r.w - 4, r.y + r.h - 4, 3, 0, 7); x.fill(); x.restore(); }
}

/* ── 도면 ─────────────────────────────── */
let BP = null;
/* 언어를 바꾸면 도면 글도 다시 그림 · 지도가 바뀌어도 */
export function resetBlueprint() { BP = null; }
M.onLevel(() => { BP = null; });
export function blueprint() {
  if (BP) return BP;
  const S = 2, c = document.createElement('canvas'); c.width = M.W * S; c.height = M.H * S;
  const x = c.getContext('2d'); x.scale(S, S); const T = M.T;
  x.fillStyle = COL.bp; x.fillRect(0, 0, M.W, M.H);
  x.strokeStyle = 'rgba(143,227,255,.06)'; x.lineWidth = 0.5;
  for (let i = 0; i <= M.W; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, M.H); x.stroke(); }
  for (let i = 0; i <= M.H; i += 16) { x.beginPath(); x.moveTo(0, i); x.lineTo(M.W, i); x.stroke(); }
  const t = (cc, r) => M.tileAt(cc, r);
  /* 물 빗금 */
  const wh = M.BP.water;
  if (wh > 0) { x.save(); x.beginPath(); x.rect(0, 0, M.W, wh); x.clip(); x.strokeStyle = 'rgba(143,227,255,.12)'; for (let i = -200; i < M.W; i += 10) { x.beginPath(); x.moveTo(i, wh); x.lineTo(i + wh, 0); x.stroke(); } x.restore(); }
  /* 벽 덩어리: 빗금 + 테두리 */
  x.save(); x.beginPath(); for (let r = 0; r < M.ROWS; r++) for (let cc = 0; cc < M.COLS; cc++) if ('#w'.includes(t(cc, r))) x.rect(cc * T, r * T, T, T); x.clip();
  x.fillStyle = 'rgba(143,227,255,.05)'; x.fillRect(0, 0, M.W, M.H);
  x.strokeStyle = 'rgba(143,227,255,.16)'; for (let i = -M.H; i < M.W; i += 7) { x.beginPath(); x.moveTo(i, M.H); x.lineTo(i + M.H, 0); x.stroke(); }
  x.restore();
  const edge = (set, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let r = 0; r < M.ROWS; r++) for (let cc = 0; cc < M.COLS; cc++) { if (!set.includes(t(cc, r))) continue; if (!set.includes(t(cc + 1, r))) { x.moveTo(cc * T + T, r * T); x.lineTo(cc * T + T, r * T + T); } if (!set.includes(t(cc - 1, r))) { x.moveTo(cc * T, r * T); x.lineTo(cc * T, r * T + T); } if (!set.includes(t(cc, r + 1))) { x.moveTo(cc * T, r * T + T); x.lineTo(cc * T + T, r * T + T); } if (!set.includes(t(cc, r - 1))) { x.moveTo(cc * T, r * T); x.lineTo(cc * T + T, r * T); } } x.stroke(); };
  edge('#w', 'rgba(230,246,255,.85)', 1.5);
  edge('=p', 'rgba(143,227,255,.35)', 1);
  edge('a', 'rgba(143,227,255,.25)', 0.8);
  /* 회색 상자 지도(파리): 물 빗금 · 유리(피라미드 — 걷기 막음 · 시야 통과) 점선 · 서 있는 큰 차 상자 · 차도 */
  if (M.SCHED) {
    x.save(); x.beginPath(); for (let r = 0; r < M.ROWS; r++) for (let cc = 0; cc < M.COLS; cc++) if (t(cc, r) === '~') x.rect(cc * T, r * T, T, T); x.clip(); x.strokeStyle = 'rgba(143,227,255,.14)'; for (let i = -M.H; i < M.W; i += 10) { x.beginPath(); x.moveTo(i, M.H); x.lineTo(i + M.H, 0); x.stroke(); } x.restore();
    x.setLineDash([4, 4]); edge('G', 'rgba(143,227,255,.6)', 1.2); x.setLineDash([]);
    edge('V', 'rgba(230,246,255,.6)', 1.2); edge('~', 'rgba(143,227,255,.4)', 1);
  }
  x.strokeStyle = 'rgba(143,227,255,.35)'; x.setLineDash([10, 10]); x.lineWidth = 1;
  for (const [x0, y0, x1, y1] of M.BP.lines) { x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); }
  x.setLineDash([]);
  for (const f of M.FURNITURE) { x.strokeStyle = 'rgba(230,246,255,.7)'; x.lineWidth = 1; x.strokeRect(f.x, f.y, f.w, f.h); }
  x.font = '600 22px Menlo, monospace'; x.fillStyle = 'rgba(143,227,255,.6)'; x.textAlign = 'center';
  for (const [key, lx, ly] of M.BP.labels) x.fillText(tr(key), lx, ly);
  BP = c; return c;
}
/* 도면 위 순찰 · 시야 (경비 판 · 다시 보기 공용) */
export function drawPatrolBP(x, patrol, t, opt = {}) {
  /* 순찰차 길 */
  const cp = patrol.car && carPath(patrol.car);
  if (cp) {
    x.save(); x.strokeStyle = 'rgba(255,91,107,.8)'; x.setLineDash([8, 6]); x.lineWidth = 2; x.beginPath();
    cp.pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke(); x.setLineDash([]);
    for (let k = 0; k < cp.pts.length; k += 60) { const a = cp.pts[k], b = cp.pts[(k + 3) % cp.pts.length], an = Math.atan2(b[1] - a[1], b[0] - a[0]); x.save(); x.translate(a[0], a[1]); x.rotate(an); x.fillStyle = 'rgba(255,91,107,.9)'; x.beginPath(); x.moveTo(6, 0); x.lineTo(-4, -4); x.lineTo(-4, 4); x.fill(); x.restore(); }
    x.restore();
  }
  /* 경비 길 */
  (patrol.guards || []).forEach((g, gi) => {
    if (!g.path || !g.path.length) return;
    x.save(); x.strokeStyle = gi === opt.sel ? 'rgba(143,227,255,.95)' : 'rgba(143,227,255,.55)'; x.setLineDash([3, 4]); x.lineWidth = 1.5; x.beginPath();
    g.path.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.setLineDash([]);
    let lp = null; for (let k = 0; k < g.path.length; k += 50) { const p = g.path[k]; if (lp && Math.hypot(lp[0] - p[0], lp[1] - p[1]) < 40) continue; lp = p; x.fillStyle = 'rgba(143,227,255,.8)'; x.font = '600 18px Menlo, monospace'; x.fillText('0:' + String(k / 10).padStart(2, '0'), p[0] + 6, p[1] - 6); x.beginPath(); x.arc(p[0], p[1], 2, 0, 7); x.fill(); }
    x.restore();
  });
}
export function drawConeBP(x, poly, kind) {
  x.save(); x.beginPath(); x.moveTo(poly[0], poly[1]); for (let i = 2; i < poly.length; i += 2) x.lineTo(poly[i], poly[i + 1]); x.closePath();
  x.fillStyle = kind === 'guard' ? 'rgba(255,190,92,.16)' : 'rgba(255,255,255,.1)'; x.fill();
  x.clip(); x.strokeStyle = kind === 'guard' ? 'rgba(255,190,92,.45)' : 'rgba(255,255,255,.3)'; x.lineWidth = 1;
  const [x0, y0] = [poly[0], poly[1]]; for (let i = -260; i < 260; i += 7) { x.beginPath(); x.moveTo(x0 + i, y0 - 260); x.lineTo(x0 + i + 260, y0); x.stroke(); }
  x.restore();
  x.save(); x.strokeStyle = kind === 'guard' ? '#ffbe5c' : 'rgba(255,255,255,.75)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(poly[0], poly[1]); for (let i = 2; i < poly.length; i += 2) x.lineTo(poly[i], poly[i + 1]); x.closePath(); x.stroke(); x.restore();
}
export function drawBarBP(x, b) { const r = barRect(b); x.save(); x.strokeStyle = '#ff5b6b'; x.lineWidth = 1.5; x.strokeRect(r.x, r.y, r.w, r.h); x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.clip(); for (let i = -130; i < 130; i += 8) { x.beginPath(); x.moveTo(r.x + i, r.y + r.h); x.lineTo(r.x + i + r.h, r.y); x.stroke(); } x.restore(); }
export { drawCar, drawPerson, drawBar, fmt };
