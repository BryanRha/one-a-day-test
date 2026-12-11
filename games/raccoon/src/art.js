/* 코드 벡터 그림 — 방 배경 굽기(바닥 결 · 가구 · 부드러운 그림자 · 구석 어둠 · 창문 달빛 · 엄폐 · 삐걱 · 센서 자리) + 야식 아이콘
   생성형 이미지 없음. 방에 들어갈 때 오프스크린 캔버스에 한 번 굽고, 프레임마다는 그 그림 한 장 + 움직이는 것만 그림
   좌표는 세계 u(960 × 1600). bakeRoom(room, pxPerU) → 캔버스(가로 960 × pxPerU) */
import { ROOM } from './constants.js?v=28aad55267';
import { ART } from './art_assets.js?v=28aad55267';

export const PAL = {
  night: '#0b0e15', wall: '#141824', wallTop: '#1d2333', amber: '#f2b24c', danger: '#ff6b6b', cover: '#6ee7b7',
  moon: 'rgba(150,180,230,', ink: '#06080d',
};
const FLOOR = {
  carpet: { base: '#37344a', a: '#3e3a52', b: '#312e42' },
  wood: { base: '#4e3b2e', a: '#5a4434', b: '#46352a', line: 'rgba(0,0,0,.3)' },
  tile: { base: '#36404c', a: '#3c4754', b: '#313a45', line: 'rgba(255,255,255,.05)' },
};
/* 가구 색(밤 · 채도 낮게) */
const WOOD = '#6e5340', WOOD2 = '#83634c', FABRIC = '#56627c', FABRIC2 = '#68758f', METAL = '#8d97a4', WHITE = '#d6dbe2';

function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function hashN(i, j, s = 0) { let h = (i * 374761393 + j * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

/* ── 바닥 ── */
/* v0.2: 생성 바닥 무늬(2m = 200u 한 장 · 이음새 없게 굽힌 것) — 리소스가 없으면 아래 코드 무늬 */
const FLOOR_TINT = { carpet: 'rgba(40,34,70,.18)', wood: 'rgba(20,10,0,.10)', tile: 'rgba(10,16,30,.12)' };
function floorTex(g, s, x, y, w, h, seed) {
  const im = ART.floor[s]; if (!im) return false;
  const pat = g.createPattern(im, 'repeat'); if (!pat) return false;
  const k = 200 / im.width, ox = (seed * 37) % 200;
  if (pat.setTransform && typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix().translateSelf(ox, ox * 0.6).scaleSelf(k, k));
  g.save(); g.fillStyle = pat; g.fillRect(x, y, w, h); g.fillStyle = FLOOR_TINT[s] || 'rgba(0,0,0,0)'; g.fillRect(x, y, w, h); g.restore();
  return true;
}
function floorFill(g, s, x, y, w, h, seed = 0) {
  if (ART.ready && floorTex(g, s, x, y, w, h, seed)) return;
  const F = FLOOR[s] || FLOOR.carpet;
  g.fillStyle = F.base; g.fillRect(x, y, w, h);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (s === 'wood') {
    const pw = 52;
    for (let i = 0; x + i * pw < x + w; i++) {
      const px = x + i * pw; let off = hashN(i, 3, seed) * 300;
      for (let yy = y - off; yy < y + h; ) {
        const L = 220 + hashN(i, yy | 0, seed) * 260;
        g.fillStyle = hashN(i, (yy | 0) + 7, seed) < 0.5 ? F.a : F.b; g.fillRect(px + 1, yy + 1, pw - 2, L - 2);
        g.fillStyle = 'rgba(255,230,200,.025)'; g.fillRect(px + 4, yy + 6, 3, L - 14);
        g.strokeStyle = F.line; g.lineWidth = 2; g.strokeRect(px, yy, pw, L);
        yy += L;
      }
    }
  } else if (s === 'tile') {
    const ts = 80;
    for (let j = 0; y + j * ts < y + h; j++) for (let i = 0; x + i * ts < x + w; i++) {
      g.fillStyle = hashN(i, j, seed) < 0.5 ? F.a : F.b; g.fillRect(x + i * ts + 1, y + j * ts + 1, ts - 2, ts - 2);
      g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(x + i * ts + 4, y + j * ts + 4, ts - 8, 6);
    }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
    for (let i = 0; i * ts < w; i++) { g.beginPath(); g.moveTo(x + i * ts, y); g.lineTo(x + i * ts, y + h); g.stroke(); }
    for (let j = 0; j * ts < h; j++) { g.beginPath(); g.moveTo(x, y + j * ts); g.lineTo(x + w, y + j * ts); g.stroke(); }
  } else {
    /* 카펫: 잔결 + 큰 무늬 테두리 */
    for (let k = 0; k < 900; k++) { const px = x + hashN(k, 1, seed) * w, py = y + hashN(k, 2, seed) * h; g.fillStyle = hashN(k, 3, seed) < 0.5 ? F.a : F.b; g.fillRect(px, py, 10, 3); }
    g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = 6; g.strokeRect(x + 60, y + 60, w - 120, h - 120);
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.strokeRect(x + 76, y + 76, w - 152, h - 152);
  }
  g.restore();
}

/* ── 가구(위에서 본 모양) — r = { x, y, w, h, k } ── */
function furniture(g, r) {
  const { x, y, w, h, k } = r;
  const top = (c, rad = 10) => { rr(g, x, y, w, h, rad); g.fillStyle = c; g.fill(); };
  const hl = (rad = 10) => { const gr = g.createLinearGradient(x, y, x + w * 0.4, y + h); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); rr(g, x, y, w, h, rad); g.fillStyle = gr; g.fill(); };
  const edge = (rad = 10) => { rr(g, x + 1.5, y + 1.5, w - 3, h - 3, rad); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.stroke(); };
  switch (k) {
    case 'tv': {
      top('#1a1d24', 8); rr(g, x + 14, y + h - 22, w - 28, 12, 4); g.fillStyle = '#273246'; g.fill();
      g.fillStyle = 'rgba(140,190,255,.55)'; g.fillRect(x + 18, y + h - 14, w - 36, 3); edge(8); break;
    }
    case 'cabinet': case 'cabinet_v': case 'shelf_low': {
      top(WOOD, 8); hl(8);
      const vert = h > w; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
      const n = Math.max(2, Math.round((vert ? h : w) / 90));
      for (let i = 1; i < n; i++) { g.beginPath(); if (vert) { g.moveTo(x + 6, y + h * i / n); g.lineTo(x + w - 6, y + h * i / n); } else { g.moveTo(x + w * i / n, y + 6); g.lineTo(x + w * i / n, y + h - 6); } g.stroke(); }
      if (k === 'shelf_low') { for (let i = 0; i < 4; i++) { g.fillStyle = ['#7a5a3a', '#4c6a7a', '#8a6b4a', '#5a5f72'][i]; rr(g, x + 14 + i * (w - 28) / 4, y + 14, (w - 28) / 4 - 8, h - 28, 6); g.fill(); } }
      edge(8); break;
    }
    case 'shelf_h': case 'shelf_v': case 'shelf': {
      top('#3e2f25', 6);
      const vert = h > w, L = vert ? h : w, n = Math.floor(L / 26);
      for (let i = 0; i < n; i++) {
        const c = ['#6b4a3a', '#4a5a6e', '#7a6a4a', '#5a4a62', '#3f5a4f', '#7a5246'][Math.floor(hashN(i, x | 0) * 6)];
        g.fillStyle = c;
        const t = 6 + i * 26, d = (vert ? w : h) - 16 - hashN(i, 9) * 14;
        if (vert) g.fillRect(x + 8, y + t, d, 20); else g.fillRect(x + t, y + 8, 20, d);
      }
      edge(6); break;
    }
    case 'sofa': case 'sofa_v': {
      top(FABRIC, 22); hl(22);
      const vert = h > w; g.fillStyle = FABRIC2;
      if (vert) { rr(g, x + w * 0.38, y + 14, w * 0.5, h - 28, 14); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 1; i < 3; i++) g.fillRect(x + w * 0.38, y + 14 + (h - 28) * i / 3, w * 0.5, 3); }
      else { rr(g, x + 14, y + h * 0.12, w - 28, h * 0.5, 14); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 1; i < 3; i++) g.fillRect(x + 14 + (w - 28) * i / 3, y + h * 0.12, 3, h * 0.5); }
      edge(22); break;
    }
    case 'armchair': case 'readchair': {
      top(k === 'readchair' ? '#6a4a3e' : FABRIC, 26); hl(26);
      rr(g, x + w * 0.2, y + h * 0.22, w * 0.6, h * 0.6, 16); g.fillStyle = k === 'readchair' ? '#7d5a4a' : FABRIC2; g.fill(); edge(26); break;
    }
    case 'lowtable': case 'dining': case 'desk': case 'island': {
      const c = k === 'island' ? '#565c66' : k === 'desk' ? '#4e3a2c' : WOOD2;
      top(c, 10); hl(10);
      if (k === 'dining') { for (const [px, py] of [[0.3, 0.35], [0.7, 0.65], [0.65, 0.3]]) { g.beginPath(); g.arc(x + w * px, y + h * py, 15, 0, 7); g.fillStyle = '#d9d4ca'; g.fill(); g.beginPath(); g.arc(x + w * px, y + h * py, 9, 0, 7); g.fillStyle = '#bfb8aa'; g.fill(); } }
      if (k === 'desk') { g.fillStyle = '#1b2230'; rr(g, x + w * 0.35, y + 12, w * 0.3, 16, 3); g.fill(); g.fillStyle = 'rgba(140,190,255,.4)'; g.fillRect(x + w * 0.37, y + 25, w * 0.26, 3); g.fillStyle = '#e8dcc0'; g.fillRect(x + 20, y + h - 46, 44, 30); g.fillRect(x + 28, y + h - 52, 44, 30); }
      if (k === 'island') { g.fillStyle = '#6b727d'; rr(g, x + w * 0.1, y + h * 0.25, w * 0.32, h * 0.5, 10); g.fill(); g.fillStyle = '#3d434c'; g.beginPath(); g.arc(x + w * 0.26, y + h * 0.5, 14, 0, 7); g.fill(); g.fillStyle = '#c8b27a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + w * (0.6 + i * 0.1), y + h * 0.45, 10, 0, 7); g.fill(); } }
      if (k === 'lowtable') { g.fillStyle = 'rgba(255,255,255,.06)'; rr(g, x + 12, y + 12, w - 24, h - 24, 6); g.fill(); g.fillStyle = '#c94a3a'; g.fillRect(x + w * 0.6, y + h * 0.3, 14, 22); }
      edge(10); break;
    }
    case 'plant': {
      g.beginPath(); g.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.34, 0, 7); g.fillStyle = '#5a3e2e'; g.fill();
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, d = Math.min(w, h) * 0.26; g.beginPath(); g.ellipse(x + w / 2 + Math.cos(a) * d, y + h / 2 + Math.sin(a) * d, 22, 11, a, 0, 7); g.fillStyle = i % 2 ? '#2f5a44' : '#3b6b50'; g.fill(); }
      g.beginPath(); g.arc(x + w / 2, y + h / 2, 12, 0, 7); g.fillStyle = '#467a5c'; g.fill(); break;
    }
    case 'counter': case 'counter_v': {
      top('#4b525c', 6); hl(6); g.fillStyle = '#5d6570';
      const vert = h > w;
      if (vert) { g.fillRect(x + 8, y + 8, w - 16, h - 16); } else { g.fillRect(x + 8, y + 8, w - 16, h - 16); }
      /* 가스레인지 · 개수대 */
      if (!vert) {
        const sx = x + w * 0.62; g.fillStyle = '#2b2f36'; rr(g, sx, y + 16, 140, h - 32, 8); g.fill();
        g.strokeStyle = '#59616c'; g.lineWidth = 3; for (const [ox, oy] of [[35, 0.32], [105, 0.32], [35, 0.7], [105, 0.7]]) { g.beginPath(); g.arc(sx + ox, y + 16 + (h - 32) * oy, 14, 0, 7); g.stroke(); }
        const kx = x + w * 0.2; g.fillStyle = '#7b8693'; rr(g, kx, y + 18, 120, h - 36, 14); g.fill(); g.fillStyle = '#4c5560'; rr(g, kx + 10, y + 26, 100, h - 52, 10); g.fill();
      }
      edge(6); break;
    }
    case 'fridge': { top(WHITE, 8); hl(8); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(x + 6, y + h * 0.42, w - 12, 3); g.fillStyle = '#8d949e'; g.fillRect(x + 10, y + h * 0.2, 6, 40); g.fillRect(x + 10, y + h * 0.55, 6, 40); edge(8); break; }
    case 'bin': { g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2 - 2, 0, 7); g.fillStyle = METAL; g.fill(); g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2 - 10, 0, 7); g.fillStyle = '#5b636e'; g.fill(); break; }
    case 'globe': { g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2 - 4, 0, 7); g.fillStyle = '#3c5a6e'; g.fill(); g.fillStyle = '#5a7a52'; g.beginPath(); g.ellipse(x + w * 0.42, y + h * 0.45, 18, 12, 0.5, 0, 7); g.fill(); g.strokeStyle = '#b89a5a'; g.lineWidth = 4; g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2 - 2, 0, 7); g.stroke(); break; }
    case 'books': {
      const n = Math.max(2, Math.round(w * h / 5000));
      for (let i = 0; i < n; i++) {
        const bw = 42 + hashN(i, x | 0) * 30, bh = 28 + hashN(i, y | 0) * 20, bx = x + hashN(i, 11, x | 0) * (w - bw), by = y + hashN(i, 13, y | 0) * (h - bh), a = (hashN(i, 17) - 0.5) * 0.6;
        g.save(); g.translate(bx + bw / 2, by + bh / 2); g.rotate(a); g.fillStyle = ['#7a5246', '#4a5a6e', '#7a6a4a', '#5a4a62', '#3f5a4f'][i % 5]; g.fillRect(-bw / 2, -bh / 2, bw, bh); g.fillStyle = '#e6dcc4'; g.fillRect(-bw / 2 + 3, bh / 2 - 6, bw - 6, 3); g.restore();
      }
      break;
    }
    case 'tv_v': { top('#1a1d24', 8); g.fillStyle = 'rgba(140,190,255,.5)'; g.fillRect(x + 8, y + 18, 3, h - 36); edge(8); break; }
    default: top(WOOD, 8); hl(8); edge(8);
  }
}

/* ── 엄폐 칸 그림(커튼 · 의자 · 매트 …) — 지나갈 수 있음 ── */
function coverArt(g, r, spr = false) {
  const { x, y, w, h, k } = r;
  g.save();
  if (spr) { /* v0.2: 커튼 · 바구니 · 옷걸이 · 매트는 서 있는 스프라이트(art_assets.js) — 바닥엔 그늘 · 점선만 */ }
  else if (k === 'curtain') {
    for (let i = 0; i < 6; i++) { const cx = x + (i + 0.5) * w / 6; const gr = g.createLinearGradient(cx - w / 12, 0, cx + w / 12, 0); gr.addColorStop(0, '#3a2f4a'); gr.addColorStop(0.5, '#4d4060'); gr.addColorStop(1, '#2f263c'); g.fillStyle = gr; g.globalAlpha = 0.8; g.fillRect(cx - w / 12, y, w / 6, h); }
  } else if (k === 'mat') { g.globalAlpha = 0.7; rr(g, x + 6, y + 6, w - 12, h - 12, 10); g.fillStyle = '#5b3f3a'; g.fill(); g.strokeStyle = 'rgba(255,220,180,.15)'; g.lineWidth = 3; g.setLineDash([8, 8]); g.stroke(); g.setLineDash([]); }
  else if (k === 'basket') { g.globalAlpha = 0.85; rr(g, x + 10, y + 10, w - 20, h - 20, 16); g.fillStyle = '#7a5f3e'; g.fill(); g.strokeStyle = '#5e472d'; g.lineWidth = 3; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x + 10, y + 10 + (h - 20) * i / 4); g.lineTo(x + w - 10, y + 10 + (h - 20) * i / 4); g.stroke(); } }
  else if (k === 'coat') { g.globalAlpha = 0.8; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + w * (0.25 + i * 0.25), y + h / 2, w * 0.14, h * 0.4, 0, 0, 7); g.fillStyle = ['#4a4a5a', '#5a4a3e', '#3e4a52'][i]; g.fill(); } }
  /* 나머지(소파 뒤 · 식탁 아래 · 책 더미 옆 · 화분 옆 …)는 그늘만 */
  g.restore();
  /* 그늘 + 초록 점선(늘 보임 · 색만이 아니라 점선 모양으로도) */
  g.save();
  rr(g, x + 4, y + 4, w - 8, h - 8, 16);
  g.fillStyle = 'rgba(4,10,12,.32)'; g.fill();
  g.setLineDash([10, 9]); g.lineWidth = 3.5; g.strokeStyle = 'rgba(110,231,183,.42)'; g.stroke();
  g.restore();
}

/* ── 방 굽기 ── */
/** 방 바닥 그림 한 장. opt.lit = GL 조명이 빛 · 그림자를 대신 그림(달빛 번짐 · 창살 그림자 · 가구 가짜 그림자 · 가장자리 어둠을 뺌 · stage.js) */
export function bakeRoom(room, pxPerU, opt = {}) {
  const W = ROOM.W, H = ROOM.H;
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(W * pxPerU)); cv.height = Math.max(2, Math.round(H * pxPerU));
  const g = cv.getContext('2d');
  g.scale(pxPerU, pxPerU);
  const seed = [...room.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  floorFill(g, room.surface, 0, 0, W, H, seed);
  for (const f of room.floors) { floorFill(g, f.s, f.x, f.y, f.w, f.h, seed + 5); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(f.x, f.y, f.w, f.h); }
  /* 삐걱 칸: 들뜬 판자 · 틈 */
  for (const c of room.creak) {
    g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    g.fillStyle = 'rgba(255,200,150,.05)'; g.fillRect(c.x, c.y, c.w, c.h);
    g.strokeStyle = 'rgba(255,190,140,.14)'; g.lineWidth = 2;
    for (let i = 0; i < c.w * c.h / 9000; i++) { const px = c.x + hashN(i, 1, seed) * c.w, py = c.y + hashN(i, 2, seed) * c.h; g.beginPath(); g.moveTo(px, py); g.lineTo(px + 10, py + 5); g.lineTo(px + 22, py + 2); g.stroke(); }
    g.restore();
    g.save(); g.setLineDash([4, 10]); g.strokeStyle = 'rgba(255,190,140,.28)'; g.lineWidth = 3; g.strokeRect(c.x + 3, c.y + 3, c.w - 6, c.h - 6); g.restore();
  }
  /* 센서 칸: 천장 등 자리 + 옅은 앰버 점선 */
  for (const z of room.sensors) {
    g.save(); g.setLineDash([3, 12]); g.lineCap = 'round'; g.strokeStyle = 'rgba(242,178,76,.22)'; g.lineWidth = 4; rr(g, z.x, z.y, z.w, z.h, 40); g.stroke(); g.restore();
  }
  /* 창문 달빛(아래 벽에서 위로 번짐) — GL 이면 진짜 스포트가 비춤 */
  if (!opt.lit) {
  const wx = room.window.x + room.window.w / 2;
  const mg = g.createRadialGradient(wx, H, 20, wx, H - 200, 700);
  mg.addColorStop(0, PAL.moon + '0.22)'); mg.addColorStop(0.5, PAL.moon + '0.07)'); mg.addColorStop(1, PAL.moon + '0)');
  g.fillStyle = mg; g.fillRect(0, 0, W, H);
  /* 창살 그림자가 바닥에 */
  g.save(); g.globalAlpha = 0.08; g.fillStyle = '#000';
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(room.window.x + room.window.w * i / 4, H); g.lineTo(room.window.x + room.window.w * i / 4 + (i - 2) * 90, H - 520); g.lineTo(room.window.x + room.window.w * i / 4 + (i - 2) * 90 + 14, H - 520); g.lineTo(room.window.x + room.window.w * i / 4 + 8, H); g.fill(); }
  g.restore();
  }
  /* 엄폐 칸 */
  for (const r of room.hide) coverArt(g, r, !!opt.sprites);
  /* 가구 그림자(굽기 때 한 번 · 부드럽게) — GL 이면 빛마다 진짜 그림자 */
  if (!opt.lit) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26 * pxPerU; g.shadowOffsetX = 8 * pxPerU; g.shadowOffsetY = 14 * pxPerU;
  for (const r of room.occ) { rr(g, r.x, r.y, r.w, r.h, 12); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill(); }
  g.restore();
  }
  if (!opt.sprites) for (const r of room.occ) furniture(g, r);
  else for (const r of room.occ) { rr(g, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 10); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); }   /* 가구 발밑 어둠(스프라이트가 덮음 · 틈새만 보임) */
  /* 벽 · 구석 어둠(AO) */
  const T = 18;
  g.fillStyle = PAL.wall; g.fillRect(0, 0, W, T); g.fillRect(0, 0, T, H); g.fillRect(W - T, 0, T, H); g.fillRect(0, H - T, W, T);
  g.fillStyle = PAL.wallTop; g.fillRect(0, T - 4, W, 4); g.fillRect(T - 4, 0, 4, H); g.fillRect(W - T, 0, 4, H);
  for (const [x0, y0, x1, y1] of [[0, 0, 0, 90], [0, 0, 90, 0], [W, 0, W - 90, 0], [0, H, 0, H - 90]]) {
    const ag = g.createLinearGradient(x0, y0, x1, y1); ag.addColorStop(0, 'rgba(0,0,0,.42)'); ag.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = ag;
    if (x0 === x1) g.fillRect(0, Math.min(y0, y1), W, 90); else g.fillRect(Math.min(x0, x1), 0, 90, H);
  }
  if (!opt.lit) { const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = vg; g.fillRect(0, 0, W, H); }
  /* 창문(들어온 곳 · 나가는 곳) */
  const w = room.window;
  g.fillStyle = '#0d1526'; g.fillRect(w.x, H - T, w.w, T);
  const wg = g.createLinearGradient(0, H - T, 0, H); wg.addColorStop(0, '#5a7aa8'); wg.addColorStop(1, '#2a3d60'); g.fillStyle = wg; g.fillRect(w.x + 6, H - T + 3, w.w - 12, T - 6);
  g.fillStyle = '#9db6d8'; for (let i = 1; i < 4; i++) g.fillRect(w.x + w.w * i / 4 - 2, H - T + 2, 4, T - 4);
  g.strokeStyle = '#2a3346'; g.lineWidth = 6; g.strokeRect(w.x, H - T, w.w, T);
  return cv;
}

/* ── 야식 아이콘(도감 · 바닥 · 결과 공용) — 가운데 0,0 · 크기 s(지름) ── */
export function drawFood(g, f, s, glow = true) {
  const k = f.kind, c = f.c || '#e8b04a', r = s / 2;
  g.save();
  if (glow) {
    const gc = k === 'legend' ? 'rgba(255,214,90,' : k === 'golden' ? 'rgba(242,178,76,' : 'rgba(242,178,76,';
    const gg = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * (k === 'legend' ? 2.2 : k === 'golden' ? 1.8 : 1.4));
    gg.addColorStop(0, gc + (k === 'snack' ? '0.22)' : '0.4)')); gg.addColorStop(1, gc + '0)'); g.fillStyle = gg; g.beginPath(); g.arc(0, 0, r * 2.2, 0, 7); g.fill();
  }
  /* v0.2: 생성 그림이 있으면 그 한 장(빛 고리는 위에서 그린 것 그대로) */
  const A = ART.ready && ART.A.items, sp = A && A.sprites[f.id];
  if (sp) {
    const fr = A.frames[sp.clips.idle.frames[0][0]], [sx, sy, fw, fh] = fr, kk = s * 1.12 / Math.max(fw, fh);
    g.drawImage(A.image, sx, sy, fw, fh, -fw * kk / 2, -fh * kk / 2, fw * kk, fh * kk);
    if (k === 'legend' || k === 'golden') { g.strokeStyle = k === 'legend' ? 'rgba(255,230,140,.75)' : 'rgba(242,178,76,.55)'; g.lineWidth = Math.max(1, r * 0.06); g.beginPath(); g.ellipse(0, fh * kk * 0.3, r * 1.02, r * 0.45, 0, 0, 7); g.stroke(); }
    g.restore(); return;
  }
  /* 접시(냉장고 · 황금 · 전설) */
  if (k !== 'snack') { g.beginPath(); g.ellipse(0, r * 0.18, r * 0.95, r * 0.8, 0, 0, 7); g.fillStyle = k === 'legend' ? '#f3e2a8' : '#dcd6cc'; g.fill(); g.beginPath(); g.ellipse(0, r * 0.18, r * 0.72, r * 0.58, 0, 0, 7); g.fillStyle = k === 'legend' ? '#e8cf86' : '#c8c1b4'; g.fill(); }
  const dark = 'rgba(0,0,0,.28)';
  const ell = (x, y, a, b, col, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, 7); g.fillStyle = col; g.fill(); };
  switch (f.id) {
    case 'chips': rr(g, -r * 0.55, -r * 0.75, r * 1.1, r * 1.5, r * 0.2); g.fillStyle = c; g.fill(); g.fillStyle = '#c8443a'; g.fillRect(-r * 0.55, -r * 0.2, r * 1.1, r * 0.35); g.fillStyle = '#fff3c4'; g.fillRect(-r * 0.4, -r * 0.62, r * 0.8, r * 0.18); break;
    case 'chocobar': g.save(); g.rotate(-0.5); rr(g, -r * 0.9, -r * 0.32, r * 1.8, r * 0.64, r * 0.12); g.fillStyle = '#5a3420'; g.fill(); g.fillStyle = '#c8443a'; g.fillRect(-r * 0.9, -r * 0.32, r * 0.9, r * 0.64); g.restore(); break;
    case 'gummy': ell(0, r * 0.15, r * 0.5, r * 0.6, c); ell(0, -r * 0.45, r * 0.36, r * 0.32, c); ell(-r * 0.3, -r * 0.7, r * 0.14, r * 0.14, c); ell(r * 0.3, -r * 0.7, r * 0.14, r * 0.14, c); ell(-r * 0.12, -r * 0.25, r * 0.18, r * 0.25, 'rgba(255,255,255,.3)'); break;
    case 'tangerine': ell(0, 0, r * 0.7, r * 0.66, c); ell(-r * 0.22, -r * 0.22, r * 0.2, r * 0.14, 'rgba(255,255,255,.25)'); ell(r * 0.1, -r * 0.66, r * 0.22, r * 0.1, '#3f7a3a', 0.4); break;
    case 'bananamilk': ell(0, r * 0.2, r * 0.6, r * 0.6, c); rr(g, -r * 0.25, -r * 0.8, r * 0.5, r * 0.5, r * 0.1); g.fillStyle = c; g.fill(); g.fillStyle = '#3d6aa8'; g.fillRect(-r * 0.27, -r * 0.82, r * 0.54, r * 0.16); break;
    case 'fishbread': ell(-r * 0.1, 0, r * 0.7, r * 0.42, c); g.beginPath(); g.moveTo(r * 0.5, 0); g.lineTo(r * 0.9, -r * 0.35); g.lineTo(r * 0.9, r * 0.35); g.fillStyle = c; g.fill(); ell(-r * 0.45, -r * 0.08, r * 0.08, r * 0.08, '#4a2c16'); g.strokeStyle = dark; g.lineWidth = r * 0.08; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-r * 0.1 + i * r * 0.22, 0, r * 0.22, -0.9, 0.9); g.stroke(); } break;
    case 'sausage': for (let i = 0; i < 3; i++) ell(-r * 0.3 + i * r * 0.3, -r * 0.1 + i * r * 0.1, r * 0.5, r * 0.16, c, 0.5); break;
    case 'icecream': g.beginPath(); g.moveTo(-r * 0.35, -r * 0.05); g.lineTo(r * 0.35, -r * 0.05); g.lineTo(0, r * 0.75); g.fillStyle = '#d49a52'; g.fill(); ell(0, -r * 0.25, r * 0.45, r * 0.4, c); ell(-r * 0.12, -r * 0.4, r * 0.12, r * 0.1, 'rgba(255,255,255,.5)'); break;
    case 'pudding': g.beginPath(); g.moveTo(-r * 0.6, r * 0.45); g.lineTo(r * 0.6, r * 0.45); g.lineTo(r * 0.4, -r * 0.4); g.lineTo(-r * 0.4, -r * 0.4); g.fillStyle = c; g.fill(); ell(0, -r * 0.42, r * 0.4, r * 0.14, '#7a3e1a'); break;
    case 'onigiri': g.beginPath(); g.moveTo(0, -r * 0.75); g.quadraticCurveTo(r * 0.8, r * 0.5, 0, r * 0.55); g.quadraticCurveTo(-r * 0.8, r * 0.5, 0, -r * 0.75); g.fillStyle = c; g.fill(); g.fillStyle = '#1e2a22'; g.fillRect(-r * 0.3, r * 0.15, r * 0.6, r * 0.42); break;
    case 'yogurt': rr(g, -r * 0.35, -r * 0.55, r * 0.7, r * 1.1, r * 0.25); g.fillStyle = c; g.fill(); g.fillStyle = '#d8443a'; g.fillRect(-r * 0.37, -r * 0.62, r * 0.74, r * 0.2); break;
    case 'dumpling': for (let i = 0; i < 3; i++) { g.save(); g.translate(-r * 0.35 + i * r * 0.35, (i % 2) * r * 0.15 - r * 0.05); g.beginPath(); g.arc(0, 0, r * 0.32, Math.PI, 0); g.lineTo(-r * 0.32, 0); g.fillStyle = c; g.fill(); g.strokeStyle = dark; g.lineWidth = r * 0.05; g.stroke(); g.restore(); } break;
    case 'chicken': for (let i = 0; i < 4; i++) { const a = i * 1.6; ell(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.25, r * 0.36, r * 0.26, i % 2 ? c : '#c47a24', a); } ell(r * 0.3, -r * 0.35, r * 0.1, r * 0.25, '#f2e6d0', 0.6); break;
    case 'jokbal': for (let i = 0; i < 5; i++) ell(-r * 0.4 + i * r * 0.2, (i % 2) * r * 0.1, r * 0.2, r * 0.5, i % 2 ? c : '#6a3a22', 0.3); ell(0, r * 0.55, r * 0.5, r * 0.08, '#d8d0b0'); break;
    case 'pizza': g.beginPath(); g.moveTo(-r * 0.6, -r * 0.5); g.lineTo(r * 0.6, -r * 0.5); g.lineTo(0, r * 0.65); g.fillStyle = c; g.fill(); g.fillStyle = '#c26a2a'; g.fillRect(-r * 0.62, -r * 0.6, r * 1.24, r * 0.16); for (const [px, py] of [[-0.2, -0.2], [0.15, -0.25], [0, 0.15]]) ell(px * r, py * r, r * 0.11, r * 0.11, '#b8352a'); break;
    case 'tteokbokki': for (let i = 0; i < 6; i++) ell(-r * 0.4 + (i % 3) * r * 0.4, -r * 0.15 + Math.floor(i / 3) * r * 0.3, r * 0.26, r * 0.1, '#f0e2c8', 0.3 + i); g.globalAlpha = 0.75; ell(0, 0, r * 0.7, r * 0.5, c); g.globalAlpha = 1; for (let i = 0; i < 4; i++) ell(-r * 0.3 + i * r * 0.2, -r * 0.1 + (i % 2) * r * 0.2, r * 0.2, r * 0.08, '#f4e6cc', 0.4); break;
    case 'cake': g.beginPath(); g.moveTo(-r * 0.6, r * 0.4); g.lineTo(r * 0.6, r * 0.4); g.lineTo(r * 0.6, -r * 0.1); g.lineTo(-r * 0.6, -r * 0.45); g.fillStyle = c; g.fill(); g.fillStyle = '#e8a0a8'; g.fillRect(-r * 0.6, r * 0.05, r * 1.2, r * 0.1); ell(r * 0.2, -r * 0.3, r * 0.14, r * 0.14, '#d8343a'); break;
    case 'malatang': ell(0, 0, r * 0.75, r * 0.6, '#3a2e2a'); ell(0, 0, r * 0.62, r * 0.48, c); for (let i = 0; i < 5; i++) ell(Math.cos(i * 1.3) * r * 0.3, Math.sin(i * 1.3) * r * 0.22, r * 0.12, r * 0.07, i % 2 ? '#f0d890' : '#7aa858', i); break;
    case 'crownchicken': for (let i = 0; i < 6; i++) { const a = i * 1.05; ell(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.28, r * 0.32, r * 0.24, i % 2 ? '#e09a30' : '#c47a24', a); } g.beginPath(); g.moveTo(-r * 0.35, -r * 0.35); g.lineTo(-r * 0.35, -r * 0.75); g.lineTo(-r * 0.15, -r * 0.55); g.lineTo(0, -r * 0.85); g.lineTo(r * 0.15, -r * 0.55); g.lineTo(r * 0.35, -r * 0.75); g.lineTo(r * 0.35, -r * 0.35); g.fillStyle = '#ffd35a'; g.fill(); break;
    case 'bossam': for (let i = 0; i < 5; i++) { ell(-r * 0.45 + i * r * 0.22, -r * 0.05, r * 0.14, r * 0.42, '#f0c8a0', 0.2); ell(-r * 0.45 + i * r * 0.22, -r * 0.3, r * 0.12, r * 0.12, '#f8ecd8'); } ell(r * 0.3, r * 0.45, r * 0.3, r * 0.16, '#c83a2a'); ell(-r * 0.35, r * 0.45, r * 0.3, r * 0.16, '#5a8a48'); break;
    case 'birthdaycake': ell(0, r * 0.1, r * 0.75, r * 0.6, '#ffe6f0'); ell(0, r * 0.1, r * 0.58, r * 0.45, '#f6c0d0'); for (let i = 0; i < 5; i++) { const a = i * 1.26; g.fillStyle = '#7ab8e8'; g.fillRect(Math.cos(a) * r * 0.4 - 2, Math.sin(a) * r * 0.32 - r * 0.3, 4, r * 0.3); ell(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.32 - r * 0.35, r * 0.07, r * 0.1, '#ffd35a'); } break;
    default: ell(0, 0, r * 0.6, r * 0.6, c);
  }
  if (k === 'legend' || k === 'golden') { g.strokeStyle = k === 'legend' ? 'rgba(255,230,140,.9)' : 'rgba(242,178,76,.7)'; g.lineWidth = Math.max(1, r * 0.08); g.beginPath(); g.ellipse(0, r * 0.18, r * 0.98, r * 0.83, 0, 0, 7); g.stroke(); }
  g.restore();
}

/* 유인 물건(캔 · 공) */
export function drawLure(g, k, s) {
  const r = s / 2; g.save();
  const A = ART.ready && ART.A.items, sp = A && A.sprites[k === 'can' ? 'can' : 'ball'];
  if (sp) { const [sx, sy, fw, fh] = A.frames[sp.clips.idle.frames[0][0]], kk = s * 1.1 / Math.max(fw, fh); g.drawImage(A.image, sx, sy, fw, fh, -fw * kk / 2, -fh * kk / 2, fw * kk, fh * kk); g.restore(); return; }
  if (k === 'can') { rr(g, -r * 0.8, -r * 0.45, r * 1.6, r * 0.9, r * 0.3); g.fillStyle = '#a9b4c0'; g.fill(); g.fillStyle = '#c8443a'; g.fillRect(-r * 0.35, -r * 0.45, r * 0.7, r * 0.9); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-r * 0.75, -r * 0.3, r * 1.5, r * 0.12); }
  else { g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); g.fillStyle = '#e8574a'; g.fill(); g.strokeStyle = '#f6e6a8'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(0, 0, r * 0.7, -0.6, 0.9); g.stroke(); g.beginPath(); g.arc(-r * 0.2, -r * 0.25, r * 0.15, 0, 7); g.fillStyle = 'rgba(255,255,255,.4)'; g.fill(); }
  g.restore();
}
export { rr };
