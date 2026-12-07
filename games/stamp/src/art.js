/* 결재 쾅 — 코드로 그리는 그림 (승인 시안 04: 두꺼운 외곽선 카툰 · 밝은 오피스)
   · 서류: 판정 자리 고정 — 머리 띠(위 · 색 + 문양 ●/◆) · 기한 모래시계(왼쪽 위 배지) · 기존 도장 칸(오른쪽 위 원) · 서명 칸(오른쪽 아래) · 긴급 금색 클립(위 가장자리)
     색만이 아니라 모양 · 위치로도 구분(색약 대응 · 그림 = 판정)
   · 규정 메모(포스트잇) · 서류 탑 · 도장 · 잉크 튐 · 층 표지 · 결과 도장 자국 */
export const INK = '#1d2433';
export const COL = { blue: '#3b7fe6', blueD: '#2559b8', red: '#e4484d', redD: '#a8282d', green: '#3dba4b', greenD: '#23852f', gold: '#f5c13b', goldD: '#b9861a', paper: '#fbfaf6', paper2: '#eef0f3', note: '#fde58a', noteD: '#e7c45a', navy: '#22325a' };

export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function rngOf(seed) { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/* ── 작은 기호 (메모 · 안내에 같이 씀 — 서류 위 모양과 같게) ── */
export function emblem(c, band, x, y, s) {
  c.save(); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = Math.max(1.5, s * 0.22);
  c.beginPath();
  if (band === 'blue') c.arc(x, y, s, 0, Math.PI * 2);
  else { c.moveTo(x, y - s * 1.15); c.lineTo(x + s * 1.15, y); c.lineTo(x, y + s * 1.15); c.lineTo(x - s * 1.15, y); c.closePath(); }
  c.fill(); c.stroke(); c.restore();
}
export function bandChip(c, band, x, y, w, h) {
  c.save(); rr(c, x - w / 2, y - h / 2, w, h, h * 0.3); c.fillStyle = COL[band]; c.fill();
  if (band === 'red') { c.save(); c.clip(); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = h * 0.18; for (let i = -w; i < w * 2; i += h * 0.55) { c.beginPath(); c.moveTo(x - w / 2 + i, y + h / 2); c.lineTo(x - w / 2 + i + h, y - h / 2); c.stroke(); } c.restore(); }
  rr(c, x - w / 2, y - h / 2, w, h, h * 0.3); c.lineWidth = Math.max(1.5, h * 0.12); c.strokeStyle = INK; c.stroke();
  emblem(c, band, x, y, h * 0.24); c.restore();
}
export function mark(c, ok, x, y, s) {
  c.save(); c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fillStyle = ok ? COL.green : COL.red; c.fill(); c.lineWidth = Math.max(1.5, s * 0.18); c.strokeStyle = INK; c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = s * 0.32; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  if (ok) { c.moveTo(x - s * 0.45, y + s * 0.02); c.lineTo(x - s * 0.1, y + s * 0.38); c.lineTo(x + s * 0.5, y - s * 0.35); }
  else { c.moveTo(x - s * 0.38, y - s * 0.38); c.lineTo(x + s * 0.38, y + s * 0.38); c.moveTo(x + s * 0.38, y - s * 0.38); c.lineTo(x - s * 0.38, y + s * 0.38); }
  c.stroke(); c.restore();
}
export function hourglass(c, x, y, s, late) {
  c.save(); c.translate(x, y);
  const col = late ? COL.red : COL.gold, dk = late ? COL.redD : COL.goldD;
  c.lineWidth = Math.max(1.4, s * 0.16); c.strokeStyle = INK; c.lineJoin = 'round';
  /* 유리 */
  c.beginPath(); c.moveTo(-s * 0.55, -s * 0.8); c.lineTo(s * 0.55, -s * 0.8); c.lineTo(s * 0.08, 0); c.lineTo(s * 0.55, s * 0.8); c.lineTo(-s * 0.55, s * 0.8); c.lineTo(-s * 0.08, 0); c.closePath();
  c.fillStyle = 'rgba(230,240,255,.9)'; c.fill();
  /* 모래: 정상 = 위에 · 지남 = 다 아래로 */
  c.fillStyle = late ? '#ff7a6e' : '#f7c948';
  c.beginPath();
  if (!late) { c.moveTo(-s * 0.42, -s * 0.62); c.lineTo(s * 0.42, -s * 0.62); c.lineTo(s * 0.06, -s * 0.08); c.lineTo(-s * 0.06, -s * 0.08); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-s * 0.2, s * 0.68); c.lineTo(s * 0.2, s * 0.68); c.lineTo(0, s * 0.5); c.closePath(); }
  else { c.moveTo(-s * 0.5, s * 0.72); c.lineTo(s * 0.5, s * 0.72); c.lineTo(s * 0.12, s * 0.12); c.lineTo(-s * 0.12, s * 0.12); c.closePath(); }
  c.fill(); c.stroke();
  /* 틀(위 · 아래 받침) */
  c.fillStyle = col;
  for (const yy of [-0.95, 0.95]) { rr(c, -s * 0.72, s * yy - s * 0.15, s * 1.44, s * 0.3, s * 0.1); c.fill(); c.stroke(); }
  if (late) { c.strokeStyle = dk; c.lineWidth = s * 0.14; c.beginPath(); c.moveTo(s * 0.25, -s * 0.5); c.lineTo(s * 0.05, -s * 0.2); c.lineTo(s * 0.22, -s * 0.05); c.stroke(); }
  c.restore();
}
export function signBox(c, x, y, w, h, signed, seed) {
  c.save();
  rr(c, x, y, w, h, 6); c.fillStyle = signed ? '#fff' : 'rgba(255,255,255,.75)'; c.fill();
  c.lineWidth = 2; c.strokeStyle = signed ? '#8f9aae' : '#5b6578';
  if (!signed) c.setLineDash([6, 5]);
  c.stroke(); c.setLineDash([]);
  if (signed) scribble(c, x + w * 0.12, y + h * 0.6, w * 0.76, h * 0.42, seed);
  c.restore();
}
export function scribble(c, x, y, w, h, seed) {
  const r = rngOf(seed || 7);
  c.save(); c.strokeStyle = COL.navy; c.lineWidth = Math.max(2, h * 0.11); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(x, y);
  let px = x, py = y; const n = 5 + Math.floor(r() * 3);
  for (let i = 1; i <= n; i++) {
    const nx = x + (w * i) / n, ny = y - h * (0.2 + r() * 0.8) * (i % 2 ? 1 : 0.2);
    c.bezierCurveTo(px + (nx - px) * 0.3, py - h * (0.6 + r() * 0.6), nx - (nx - px) * 0.3, ny + h * 0.7, nx, ny);
    px = nx; py = ny;
  }
  c.stroke();
  c.beginPath(); c.moveTo(x + w * 0.1, y + h * 0.22); c.quadraticCurveTo(x + w * 0.5, y + h * 0.05 + r() * h * 0.2, x + w * 0.95, y + h * 0.12); c.stroke();
  c.restore();
}
/* 기존 도장 자국(중복) — 빨간 이중 원 + '결재' */
export function oldStamp(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot || -0.3);
  c.globalAlpha = 0.9; c.strokeStyle = '#d8323a'; c.fillStyle = 'rgba(232,70,76,.12)';
  c.lineWidth = r * 0.14; c.beginPath(); c.arc(0, 0, r * 0.9, 0, Math.PI * 2); c.fill(); c.stroke();
  c.lineWidth = r * 0.06; c.beginPath(); c.arc(0, 0, r * 0.66, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#d8323a'; c.font = `800 ${r * 0.52}px P, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('결재', 0, r * 0.03);
  c.restore();
}
export function emptySlot(c, x, y, r) {
  c.save(); c.beginPath(); c.arc(x, y, r * 0.9, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill();
  c.setLineDash([5, 4]); c.lineWidth = 2; c.strokeStyle = '#7d879a'; c.stroke(); c.setLineDash([]); c.restore();
}
export function clip(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot || 0.12);
  const path = () => { c.beginPath(); c.moveTo(-s * 0.18, s * 0.5); c.lineTo(-s * 0.18, -s * 0.52); c.arc(0, -s * 0.52, s * 0.18, Math.PI, 0); c.lineTo(s * 0.18, s * 0.62); c.arc(-s * 0.02, s * 0.62, s * 0.2, 0, Math.PI); c.lineTo(-s * 0.22, -s * 0.3); };
  c.lineCap = 'round'; c.lineJoin = 'round';
  path(); c.strokeStyle = INK; c.lineWidth = s * 0.17; c.stroke();
  path(); c.strokeStyle = COL.gold; c.lineWidth = s * 0.09; c.stroke();
  path(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = s * 0.025; c.stroke();
  c.restore();
}
export function miniSign(c, x, y, s) { c.save(); rr(c, x - s, y - s * 0.62, s * 2, s * 1.24, s * 0.25); c.fillStyle = '#fff'; c.fill(); c.setLineDash([s * 0.35, s * 0.28]); c.lineWidth = Math.max(1.4, s * 0.16); c.strokeStyle = '#3e475a'; c.stroke(); c.restore(); }

/* ── 서류 한 장 ── 중심 (cx, cy) · 크기 w × h · 회전 rot */
export function drawDoc(c, d, cx, cy, w, h, o = {}) {
  c.save(); c.translate(cx, cy); if (o.rot) c.rotate(o.rot); if (o.scale) c.scale(o.scale, o.scale);
  if (o.alpha != null) c.globalAlpha = o.alpha;
  const x = -w / 2, y = -h / 2;
  /* 그림자 · 뒤 장 */
  c.save(); c.shadowColor = 'rgba(30,35,50,.28)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
  rr(c, x, y, w, h, 8); c.fillStyle = COL.paper; c.fill(); c.restore();
  if (d.clip) { c.save(); rr(c, x - 5, y - 5, w + 10, h + 10, 12); c.strokeStyle = 'rgba(245,193,59,.85)'; c.lineWidth = 6; c.stroke(); c.restore(); }
  rr(c, x, y, w, h, 8); c.fillStyle = COL.paper; c.fill();
  /* 머리 띠 */
  const bh = h * 0.15;
  c.save(); rr(c, x, y, w, h, 8); c.clip();
  c.fillStyle = COL[d.band]; c.fillRect(x, y, w, bh);
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, w, bh * 0.38);
  if (d.band === 'red') { c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = bh * 0.13; for (let i = -bh; i < w + bh; i += bh * 0.42) { c.beginPath(); c.moveTo(x + i, y + bh); c.lineTo(x + i + bh, y); c.stroke(); } }
  c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x, y + bh - 3, w, 3);
  c.restore();
  emblem(c, d.band, 0, y + bh * 0.5, bh * 0.2);
  /* 기한 모래시계 배지(왼쪽 위) */
  if (d.glass) {
    const gx = x + w * 0.14, gy = y + bh * 0.52, gr = bh * 0.42;
    c.save(); c.beginPath(); c.arc(gx, gy, gr, 0, Math.PI * 2); c.fillStyle = d.glass === 2 ? '#ffe3e0' : '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); c.restore();
    hourglass(c, gx, gy, gr * 0.62, d.glass === 2);
  }
  /* 기존 도장 칸(오른쪽 위) */
  const sx = x + w * 0.82, sy = y + bh * 0.98, sr = h * 0.085;
  if (d.dup) { emptySlot(c, sx, sy, sr); oldStamp(c, sx, sy, sr, -0.35 + ((d.seed % 100) / 100 - 0.5) * 0.4); } else emptySlot(c, sx, sy, sr);
  /* 제목 · 본문 */
  c.fillStyle = INK; c.font = `800 ${h * 0.068}px P, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(d.title || '기안서', -w * 0.04, y + h * 0.255);
  const r = rngOf(d.seed || 1);
  c.fillStyle = '#c9ced8';
  const bar = (bx, by, bw) => { rr(c, bx, by, bw, h * 0.018, h * 0.009); c.fill(); };
  bar(x + w * 0.1, y + h * 0.33, w * (0.3 + r() * 0.2)); bar(x + w * 0.1, y + h * 0.36, w * (0.6 + r() * 0.2));
  /* 표 */
  c.save(); c.strokeStyle = '#c3c9d4'; c.lineWidth = 1.5; const tx = x + w * 0.1, ty = y + h * 0.405, tw = w * 0.8, th = h * 0.13;
  c.strokeRect(tx, ty, tw, th); c.beginPath(); c.moveTo(tx + tw * 0.32, ty); c.lineTo(tx + tw * 0.32, ty + th); c.moveTo(tx + tw * 0.7, ty); c.lineTo(tx + tw * 0.7, ty + th); c.moveTo(tx, ty + th / 3); c.lineTo(tx + tw, ty + th / 3); c.moveTo(tx, ty + th * 2 / 3); c.lineTo(tx + tw, ty + th * 2 / 3); c.stroke(); c.restore();
  c.fillStyle = '#d3d7df';
  for (let i = 0; i < 3; i++) bar(tx + 6, ty + th * (i + 0.42) / 3, tw * 0.18);
  c.fillStyle = '#c9ced8';
  bar(x + w * 0.1, y + h * 0.58, w * (0.65 + r() * 0.15)); bar(x + w * 0.1, y + h * 0.615, w * (0.5 + r() * 0.2)); bar(x + w * 0.1, y + h * 0.65, w * (0.6 + r() * 0.2));
  bar(x + w * 0.1, y + h * 0.8, w * 0.2); bar(x + w * 0.1, y + h * 0.84, w * 0.28);
  /* 서명 칸(오른쪽 아래) */
  const bx = x + w * 0.54, by = y + h * 0.73, bw = w * 0.38, bhh = h * 0.18;
  signBox(c, bx, by, bw, bhh, d.signed, d.seed);
  c.fillStyle = '#7d879a'; c.font = `700 ${h * 0.034}px P, sans-serif`; c.textAlign = 'left'; c.fillText('서명', bx + 7, by + h * 0.027);
  /* 외곽선 */
  rr(c, x, y, w, h, 8); c.lineWidth = 3.2; c.strokeStyle = INK; c.stroke();
  /* 긴급 클립(위 가장자리) + '긴급' 꼬리표 */
  if (d.clip) {
    clip(c, x + w * 0.3, y + h * 0.02, h * 0.17, 0.1);
    c.save(); c.translate(x + w * 0.42, y - h * 0.035); rr(c, 0, 0, w * 0.2, h * 0.07, 6); c.fillStyle = COL.gold; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = INK; c.font = `800 ${h * 0.045}px P, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('긴급', w * 0.1, h * 0.037); c.restore();
  }
  /* 결재 자국 */
  if (d.mark) stampMark(c, d.mark, d.markX || 0, d.markY || -h * 0.02, h * 0.17, d.markRot || -0.18, d.markGold, d.markT == null ? 1 : d.markT);
  /* 틀림: '수정' 빨간 줄 */
  if (d.fix) { c.save(); c.globalAlpha = Math.min(1, d.fix); c.strokeStyle = 'rgba(214,40,48,.9)'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + w * 0.1, y + h * 0.75); c.lineTo(x + w * 0.9, y + h * 0.28); c.stroke(); c.restore(); }
  /* 연습 안내: 판정 자리 반짝 테두리 */
  if (o.hint) {
    const p = 0.5 + 0.5 * Math.sin(o.t * 7);
    c.save(); c.strokeStyle = `rgba(255,170,0,${0.55 + p * 0.45})`; c.lineWidth = 5 + p * 2; c.setLineDash([]);
    const ring = (rx, ry, rw, rh, rad) => { rr(c, rx - 6, ry - 6, rw + 12, rh + 12, rad); c.stroke(); };
    if (o.hint === 'band') ring(x, y, w, bh, 10);
    else if (o.hint === 'sign') ring(bx, by, bw, bhh, 10);
    else if (o.hint === 'dup') ring(sx - sr, sy - sr, sr * 2, sr * 2, sr);
    else if (o.hint === 'glass') ring(x + w * 0.14 - bh * 0.42, y + bh * 0.1, bh * 0.84, bh * 0.84, bh * 0.42);
    else if (o.hint === 'clip') ring(x + w * 0.2, y - h * 0.08, w * 0.45, h * 0.2, 12);
    else if (o.hint === 'memo') ring(x, y, w, bh, 10);
    c.restore();
  }
  c.restore();
}

/* 결재 도장 자국: 승인 = 초록 원 · 반려 = 빨간 네모 · 폭주 = 금색 */
export function stampMark(c, kind, x, y, s, rot, gold, t = 1) {
  c.save(); c.translate(x, y); c.rotate(rot);
  const sc = t < 1 ? 1.25 - 0.25 * t : 1; c.scale(sc, sc);
  const col = gold ? '#d69a12' : kind === 'A' ? '#1f9a3a' : '#d42b33';
  c.globalAlpha = 0.92; c.strokeStyle = col; c.fillStyle = col;
  c.lineWidth = s * 0.13;
  if (kind === 'A') { c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.stroke(); c.lineWidth = s * 0.05; c.beginPath(); c.arc(0, 0, s * 0.8, 0, Math.PI * 2); c.stroke(); }
  else { rr(c, -s * 1.15, -s * 0.78, s * 2.3, s * 1.56, s * 0.16); c.stroke(); c.lineWidth = s * 0.05; rr(c, -s * 0.98, -s * 0.62, s * 1.96, s * 1.24, s * 0.1); c.stroke(); }
  c.font = `800 ${s * 0.62}px P, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(kind === 'A' ? '승인' : '반려', 0, s * 0.04);
  if (gold) { c.font = `800 ${s * 0.24}px P, sans-serif`; c.fillText('★', 0, -s * 0.62); }
  /* 잉크 번짐 얼룩 */
  c.globalAlpha = 0.35; const r = rngOf(Math.floor((rot + 3) * 1000));
  for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, d = s * (0.9 + r() * 0.35); c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d * (kind === 'A' ? 1 : 0.72), s * 0.04 + r() * s * 0.05, 0, Math.PI * 2); c.fill(); }
  c.restore();
}

/* 내려찍는 도장(손잡이 + 몸통) — 중심 (x, y) 가 찍히는 면 */
export function drawStamp(c, kind, x, y, s, gold) {
  c.save(); c.translate(x, y);
  const body = gold ? COL.gold : kind === 'A' ? '#2f8f43' : '#c93a3f', dk = gold ? COL.goldD : kind === 'A' ? '#1e6a2f' : '#8f2328';
  c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round';
  /* 고무 면 */
  rr(c, -s * 0.95, -s * 0.22, s * 1.9, s * 0.26, s * 0.06); c.fillStyle = dk; c.fill(); c.stroke();
  /* 받침 */
  rr(c, -s * 0.85, -s * 0.62, s * 1.7, s * 0.44, s * 0.12); c.fillStyle = '#3a3f4c'; c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.15)'; rr(c, -s * 0.78, -s * 0.58, s * 1.56, s * 0.12, s * 0.06); c.fill();
  /* 목 */
  rr(c, -s * 0.16, -s * 1.15, s * 0.32, s * 0.56, s * 0.08); c.fillStyle = '#2b2f3a'; c.fill(); c.stroke();
  /* 손잡이 */
  c.beginPath(); c.ellipse(0, -s * 1.38, s * 0.46, s * 0.4, 0, 0, Math.PI * 2); c.fillStyle = body; c.fill(); c.stroke();
  c.beginPath(); c.ellipse(-s * 0.14, -s * 1.5, s * 0.14, s * 0.1, -0.5, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
  c.restore();
}

/* ── 규정 메모(포스트잇) ── lines = Run.memo() · 왼쪽 위 (x, y) · 반환: 높이 */
export function memoHeight(lines) { return 22 + lines.length * 30; }
export function drawMemo(c, lines, x, y, w, o = {}) {
  const h = memoHeight(lines);
  c.save(); c.translate(x, y); c.rotate(-0.035);
  c.save(); c.shadowColor = 'rgba(30,35,50,.25)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = COL.note; c.fillRect(0, 0, w, h); c.restore();
  c.fillStyle = COL.note; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(0, 0, w, 14);
  if (o.flash) { c.fillStyle = `rgba(255,140,0,${o.flash * 0.45})`; c.fillRect(0, 0, w, h); }
  c.lineWidth = 2.5; c.strokeStyle = INK; c.strokeRect(0, 0, w, h);
  /* 압정 */
  c.beginPath(); c.arc(w / 2, 4, 6, 0, Math.PI * 2); c.fillStyle = '#e8a33a'; c.fill(); c.lineWidth = 2; c.stroke();
  let ly = 30;
  for (const L of lines) {
    if (L.k === 'color') {
      const A = L.approve, R = A === 'blue' ? 'red' : 'blue';
      bandChip(c, A, 18, ly, 26, 18); mark(c, true, 40, ly, 8);
      bandChip(c, R, w - 40, ly, 26, 18); mark(c, false, w - 18, ly, 8);
    } else if (L.k === 'reject') {
      let ix = 13; const n = L.icons.length, gap = Math.min(24, (w - 40) / Math.max(1, n));
      for (const k of L.icons) {
        if (k === 'sign') miniSign(c, ix + 2, ly, 8.5);
        else if (k === 'dup') oldStamp(c, ix + 2, ly, 10, -0.3);
        else if (k === 'late') hourglass(c, ix + 2, ly, 8.5, true);
        ix += gap;
      }
      c.fillStyle = INK; c.font = '800 12px P, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      mark(c, false, w - 18, ly, 8);
    } else if (L.k === 'urgent') {
      clip(c, 16, ly + 1, 18, 0.2);
      c.fillStyle = INK; c.font = '800 13px P, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('긴급', 30, ly + 1);
      mark(c, true, w - 18, ly, 8);
    }
    if (L.hi) { c.strokeStyle = 'rgba(255,120,0,.9)'; c.lineWidth = 3; rr(c, 4, ly - 13, w - 8, 26, 6); c.stroke(); }
    ly += 30;
  }
  c.restore();
  return h;
}

/* ── 서류 탑 ── 바닥 가운데 (x, baseY) · n 장 · 보이는 최대 장수 maxShow · 반환: 꼭대기 y */
export function drawTower(c, x, baseY, n, o = {}) {
  const th = o.th || 6, w = o.w || 66, maxShow = o.maxShow || 100;
  const show = Math.min(n, maxShow), sway = o.sway || 0;
  const hist = o.hist || [];
  const offX = i => sway * 26 * ((i / Math.max(1, maxShow)) ** 2);
  c.save();
  /* 받침 쟁반 */
  rr(c, x - w / 2 - 8, baseY - 4, w + 16, 12, 4); c.fillStyle = '#7a5232'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  for (let i = 0; i < show; i++) {
    const k = n - show + i;               /* 실제 몇 번째 장인지 */
    const sx = x + Math.sin(k * 1.7) * 3.6 + Math.sin(k * 0.37) * 1.5 + offX(i), sy = baseY - 4 - (i + 1) * th;
    const ww = w - 2 + Math.sin(k * 2.3) * 3;
    c.fillStyle = k % 10 === 9 ? '#f6dfa6' : (k % 2 ? '#ffffff' : '#eef1f6');
    c.fillRect(sx - ww / 2, sy, ww, th);
    c.fillStyle = 'rgba(29,36,51,.35)'; c.fillRect(sx - ww / 2, sy + th - 1.5, ww, 1.5); c.fillRect(sx - ww / 2 - 0.5, sy, 1.5, th); c.fillRect(sx + ww / 2 - 1, sy, 1.5, th);
    c.fillStyle = 'rgba(29,36,51,.08)'; c.fillRect(sx + ww / 2 - 8, sy, 8, th);
    if (k % 5 === 2) {
      const t = hist[k], col = t === 'G' ? COL.gold : t === 'R' ? COL.red : COL.green, right = k % 10 < 5;
      const tx = right ? sx + ww / 2 - 3 : sx - ww / 2 - 9;
      c.fillStyle = col; c.fillRect(tx, sy - 2, 12, th + 3); c.strokeStyle = INK; c.lineWidth = 1.5; c.strokeRect(tx, sy - 2, 12, th + 3);
    }
  }
  if (show > 0) {
    c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath();
    const top = baseY - 4 - show * th, tx = x + offX(show - 1);
    c.moveTo(x - w / 2 + 1, baseY - 4); c.lineTo(tx - w / 2 + 1, top); c.lineTo(tx + w / 2 - 1, top); c.lineTo(x + w / 2 - 1, baseY - 4); c.stroke();
  }
  c.restore();
  return { topY: baseY - 4 - show * th, topX: x + offX(Math.max(0, show - 1)) };
}

/* 놋쇠 층 표지 */
export function floorPlate(c, x, y, text, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.font = '800 20px P, sans-serif'; const tw = Math.max(46, c.measureText(text).width + 22);
  c.beginPath(); c.moveTo(-tw / 2 + 6, 15); c.lineTo(-tw / 2 + 2, 24); c.lineTo(tw / 2 - 2, 24); c.lineTo(tw / 2 - 6, 15); c.fillStyle = '#9b6d17'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  rr(c, -tw / 2, -16, tw, 32, 7); c.fillStyle = '#f2b830'; c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, -tw / 2 + 4, -13, tw - 8, 8, 4); c.fill();
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 1);
  c.restore();
}

/* 카툰 큰 글자(두꺼운 외곽선) */
export function bigText(c, text, x, y, size, fill, o = {}) {
  c.save(); c.font = `800 ${size}px P, sans-serif`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = size * 0.22; c.strokeStyle = o.stroke || INK; c.strokeText(text, x, y + size * 0.05);
  c.strokeText(text, x, y);
  if (o.grad) { const g = c.createLinearGradient(0, y - size / 2, 0, y + size / 2); g.addColorStop(0, o.grad[0]); g.addColorStop(1, o.grad[1]); c.fillStyle = g; } else c.fillStyle = fill;
  c.fillText(text, x, y);
  c.restore();
}

/* 콤보 별 배지 */
export function comboBadge(c, x, y, r, text, fever) {
  c.save(); c.translate(x, y);
  c.beginPath(); const sp = 12;
  for (let i = 0; i < sp * 2; i++) { const a = (i / (sp * 2)) * Math.PI * 2 - Math.PI / 2, rr2 = i % 2 ? r * 0.78 : r; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
  c.closePath(); c.fillStyle = fever ? '#ffd23f' : '#f59a23'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  c.restore();
  bigText(c, text, x, y, r * 0.62, '#fff6c8', { grad: ['#fffbe0', '#ffd34d'] });
}

/* 결재 게이지 */
export function gauge(c, x, y, w, h, v, o = {}) {
  c.save();
  rr(c, x, y, w, h, h / 2); c.fillStyle = '#2b3140'; c.fill();
  const iw = Math.max(0, (w - 8) * Math.min(1, v / 100));
  if (iw > 0) {
    rr(c, x + 4, y + 4, Math.max(h - 8, iw), h - 8, (h - 8) / 2);
    const g = c.createLinearGradient(0, y, 0, y + h);
    const col = o.fever ? ['#ffe27a', '#f0a91c'] : v < 25 ? ['#ff8a7a', '#e2433f'] : v < 50 ? ['#ffd36a', '#f2a724'] : ['#7fe08a', '#2fb245'];
    g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, x + 8, y + 6, Math.max(0, iw - 10), (h - 8) * 0.3, 3); c.fill();
  }
  if (o.frozen) { c.fillStyle = 'rgba(160,210,255,.35)'; rr(c, x + 4, y + 4, w - 8, h - 8, (h - 8) / 2); c.fill(); }
  rr(c, x, y, w, h, h / 2); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#fff'; c.font = `800 ${h * 0.56}px P, sans-serif`; c.textAlign = 'right'; c.textBaseline = 'middle';
  c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round';
  const t = o.label || `${Math.ceil(v)}%`;
  c.strokeText(t, x + w - 10, y + h / 2 + 1); c.fillText(t, x + w - 10, y + h / 2 + 1);
  c.restore();
}

/* 큰 카툰 버튼(승인 · 반려) */
export function bigButton(c, kind, x, y, w, h, press, o = {}) {
  const col = kind === 'A' ? ['#5fd06a', '#2ea63e', '#1d7a2b'] : ['#ff7a72', '#e4483f', '#a52a26'];
  const dy = press * 8;
  c.save();
  rr(c, x, y + 10, w, h, 26); c.fillStyle = '#1b2030'; c.fill();
  rr(c, x, y + dy, w, h - 2, 26);
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.fill();
  c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.28)'; rr(c, x + 12, y + dy + 8, w - 24, h * 0.22, 14); c.fill();
  if (o.glow) { c.strokeStyle = `rgba(255,190,40,${0.5 + 0.5 * Math.sin(o.t * 8)})`; c.lineWidth = 6; rr(c, x - 6, y + dy - 6, w + 12, h + 10, 30); c.stroke(); }
  /* 기호 */
  const cx = x + w / 2, cy = y + dy + h * 0.38, s = Math.min(w, h) * 0.22;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const glyph = () => { c.beginPath(); if (kind === 'A') { c.moveTo(cx - s * 0.9, cy); c.lineTo(cx - s * 0.25, cy + s * 0.65); c.lineTo(cx + s * 1.0, cy - s * 0.7); } else { c.moveTo(cx - s * 0.7, cy - s * 0.7); c.lineTo(cx + s * 0.7, cy + s * 0.7); c.moveTo(cx + s * 0.7, cy - s * 0.7); c.lineTo(cx - s * 0.7, cy + s * 0.7); } };
  glyph(); c.strokeStyle = INK; c.lineWidth = s * 0.62; c.stroke();
  glyph(); c.strokeStyle = '#fff'; c.lineWidth = s * 0.4; c.stroke();
  bigText(c, kind === 'A' ? '승인' : '반려', cx, y + dy + h * 0.74, Math.min(34, h * 0.26), '#fff');
  if (o.key) { c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '700 11px P, sans-serif'; c.textAlign = kind === 'A' ? 'left' : 'right'; c.fillText(o.key, kind === 'A' ? x + 14 : x + w - 14, y + dy + h - 14); }
  c.restore();
}
