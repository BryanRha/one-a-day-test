/* 오늘의 오행 머지 — 코드 아트 (Canvas 2D · 그림 파일 없음)
   · 정령 구슬: 둥근 몸통이 판정 원을 꽉 채움 · 점 눈 · 오행 장식(새싹 · 불꽃 · 작은 산 · 고리 · 물방울)은 원 안쪽 · 단계가 오를수록 장식이 정교해짐
   · 색은 채도를 낮춘 차분한 톤(시안 C 의 정령 · 청자 · 노을 정자 분위기만 참고 · 그림은 새로 그림)
   · 그림은 기기 픽셀 크기로 한 번 굽고(캐시) 매 장면엔 붙이기만 함 */
import { W, H, el, isBig } from './sim.js?v=0.99.154';

export const PAL = [
  { hi: '#d3e6c2', base: '#8fb37e', dk: '#4e7347', line: '#3f5f3a', leaf: ['#b9d79c', '#5f8f50'], name: '목' },
  { hi: '#f6c7ae', base: '#d27a5e', dk: '#93432f', line: '#7c3627', flame: ['#f8e2a4', '#efa266', '#cf5f45'], name: '화' },
  { hi: '#f1dfb4', base: '#cba668', dk: '#8b6a39', line: '#6f532b', mtn: ['#8a7964', '#5a4d40'], name: '토' },
  { hi: '#fbfaf6', base: '#c9cacd', dk: '#83868e', line: '#62656c', gold: ['#f1d898', '#b98d45'], name: '금' },
  { hi: '#cfe3f3', base: '#729fca', dk: '#3c5f8a', line: '#2f4d73', foam: '#e3f0fa', name: '수' },
  { hi: '#fbf4e2', base: '#eadbb6', dk: '#b89a62', line: '#7c6640', name: '태극' },
];
export const EL_COLOR = ['#8fb37e', '#d27a5e', '#cba668', '#c9cacd', '#729fca', '#e8d29a'];

const cache = new Map();
export function clearArtCache() { cache.clear(); }

/* 구슬 그림 하나(가운데 기준 · 반지름 R 기기 픽셀) — 둘레 여백 PAD */
const PAD = 1.08;
export function orbSprite(t, R, blink) {
  R = Math.max(4, Math.round(R * 2) / 2);
  const key = t + '|' + R + '|' + (blink ? 1 : 0);
  let c = cache.get(key);
  if (c) return c;
  const S = Math.ceil(R * 2 * PAD) + 2;
  c = typeof OffscreenCanvas !== 'undefined' && false ? new OffscreenCanvas(S, S) : document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  if (t === -1) paintStone(g, R); else if (t === 10) paintTaiji(g, R, blink); else paintSpirit(g, t, R, blink);
  cache.set(key, c);
  return c;
}
export function drawSprite(ctx, spr, x, y, r, sx = 1, sy = 1) {
  const s = spr.width, R = (s - 2) / (2 * PAD);
  const k = r / R;
  ctx.drawImage(spr, x - s * k * sx / 2, y - s * k * sy / 2 + (1 - sy) * r * 0.9, s * k * sx, s * k * sy);
}

function circle(g, r) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); }

function bodyBase(g, R, P) {
  const gr = g.createRadialGradient(-0.34 * R, -0.42 * R, 0.04 * R, 0, 0, R * 1.04);
  gr.addColorStop(0, P.hi); gr.addColorStop(0.5, P.base); gr.addColorStop(1, P.dk);
  circle(g, R); g.fillStyle = gr; g.fill();
  /* 아래 반사광 */
  const b = g.createRadialGradient(0.18 * R, 0.78 * R, 0, 0.18 * R, 0.78 * R, 0.8 * R);
  b.addColorStop(0, 'rgba(255,240,220,0.28)'); b.addColorStop(1, 'rgba(255,240,220,0)');
  g.save(); circle(g, R); g.clip(); g.fillStyle = b; g.fillRect(-R, -R, 2 * R, 2 * R); g.restore();
}
function bodyFinish(g, R) {
  /* 윤기 · 테두리 */
  g.save(); circle(g, R); g.clip();
  g.translate(-0.36 * R, -0.5 * R); g.rotate(-0.55);
  const s = g.createRadialGradient(0, 0, 0, 0, 0, 0.34 * R);
  s.addColorStop(0, 'rgba(255,255,255,0.62)'); s.addColorStop(1, 'rgba(255,255,255,0)');
  g.scale(1, 0.55); g.fillStyle = s; g.beginPath(); g.arc(0, 0, 0.34 * R, 0, Math.PI * 2); g.fill();
  g.restore();
  g.beginPath(); g.arc(-0.42 * R, -0.5 * R, 0.045 * R, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
  circle(g, R - Math.max(0.6, R * 0.012)); g.lineWidth = Math.max(1, R * 0.024); g.strokeStyle = 'rgba(40,28,20,0.28)'; g.stroke();
  g.beginPath(); g.arc(0, 0, R * 0.93, Math.PI * 1.05, Math.PI * 1.55); g.lineWidth = Math.max(1, R * 0.03); g.strokeStyle = 'rgba(255,255,255,0.22)'; g.stroke();
}
function eyes(g, R, blink, dy = 0.08, sp = 0.24) {
  const ex = sp * R, ey = dy * R, rx = Math.max(1.1, 0.062 * R), ry = Math.max(1.4, 0.082 * R);
  for (const s of [-1, 1]) {
    if (blink) {
      g.beginPath(); g.ellipse(s * ex, ey + ry * 0.2, rx * 1.1, ry * 0.32, 0, 0, Math.PI); g.lineWidth = Math.max(1, R * 0.028); g.strokeStyle = '#2d2622'; g.lineCap = 'round'; g.stroke();
    } else {
      g.beginPath(); g.ellipse(s * ex, ey, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = '#2b2420'; g.fill();
      g.beginPath(); g.arc(s * ex - rx * 0.3, ey - ry * 0.38, Math.max(0.5, rx * 0.36), 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
    }
  }
  /* 아주 옅은 볼 */
  for (const s of [-1, 1]) {
    const c = g.createRadialGradient(s * (sp + 0.12) * R, ey + 0.13 * R, 0, s * (sp + 0.12) * R, ey + 0.13 * R, 0.11 * R);
    c.addColorStop(0, 'rgba(220,120,110,0.18)'); c.addColorStop(1, 'rgba(220,120,110,0)');
    g.fillStyle = c; g.fillRect(s * (sp + 0.12) * R - 0.12 * R, ey, 0.24 * R, 0.26 * R);
  }
}

function leaf(g, x, y, len, ang, c0, c1, vein) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.beginPath(); g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.45, -len * 0.38, len, 0);
  g.quadraticCurveTo(len * 0.45, len * 0.38, 0, 0);
  const gr = g.createLinearGradient(0, -len * 0.3, 0, len * 0.3); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
  g.fillStyle = gr; g.fill();
  g.beginPath(); g.moveTo(len * 0.08, 0); g.lineTo(len * 0.82, 0); g.lineWidth = Math.max(0.6, len * 0.05); g.strokeStyle = vein; g.stroke();
  g.restore();
}
function flame(g, cx, by, w, h, cols, wob) {
  g.beginPath();
  g.moveTo(cx - w / 2, by);
  g.bezierCurveTo(cx - w * 0.62, by - h * 0.45, cx - w * 0.1, by - h * 0.55, cx - w * 0.06 + wob, by - h);
  g.bezierCurveTo(cx + w * 0.1, by - h * 0.7, cx + w * 0.3, by - h * 0.62, cx + w * 0.22, by - h * 0.86);
  g.bezierCurveTo(cx + w * 0.62, by - h * 0.5, cx + w * 0.6, by - h * 0.12, cx + w / 2, by);
  g.quadraticCurveTo(cx, by + h * 0.12, cx - w / 2, by);
  const gr = g.createLinearGradient(0, by - h, 0, by);
  gr.addColorStop(0, cols[0]); gr.addColorStop(0.45, cols[1]); gr.addColorStop(1, cols[2]);
  g.fillStyle = gr; g.fill();
}

function paintSpirit(g, t, R, blink) {
  const e = el(t), big = isBig(t), P = PAL[e];
  const lv = e * 2 + (big ? 1 : 0); /* 0~9 · 장식 정교도 */
  bodyBase(g, R, P);
  g.save(); circle(g, R * 0.985); g.clip();
  /* 몸통 문양(큰 정령 · 뒤 기운일수록 진하게) */
  const pa = 0.1 + lv * 0.012;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (e === 0) {
    if (big) { g.strokeStyle = `rgba(240,250,225,${pa + 0.05})`; g.lineWidth = R * 0.035; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.7 * R, 0.75 * R); g.bezierCurveTo(s * 0.5 * R, 0.4 * R, s * 0.85 * R, 0.25 * R, s * 0.62 * R, 0.05 * R); g.stroke(); leaf(g, s * 0.62 * R, 0.05 * R, 0.16 * R, s < 0 ? -2.3 : -0.8, 'rgba(230,245,210,0.5)', 'rgba(150,190,120,0.4)', 'rgba(0,0,0,0)'); } }
  } else if (e === 1) {
    g.strokeStyle = `rgba(255,225,190,${pa + (big ? 0.08 : 0)})`; g.lineWidth = R * 0.03;
    const n = big ? 3 : 1;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.42 * R, y = 0.55 * R + (i % 2) * 0.1 * R; g.beginPath(); g.arc(x, y, 0.12 * R, Math.PI * 0.9, Math.PI * 2.3); g.stroke(); g.beginPath(); g.arc(x + 0.13 * R, y, 0.07 * R, Math.PI, Math.PI * 2.2); g.stroke(); }
  } else if (e === 2) {
    g.strokeStyle = `rgba(110,80,40,${pa + 0.04})`; g.lineWidth = R * 0.028;
    const n = big ? 3 : 2;
    for (let i = 0; i < n; i++) { const y = (0.42 + i * 0.16) * R; g.beginPath(); g.moveTo(-R, y); for (let x = -R; x <= R; x += R * 0.2) g.quadraticCurveTo(x + R * 0.1, y + (((x / R * 5) | 0) % 2 ? 1 : -1) * R * 0.04, x + R * 0.2, y); g.stroke(); }
  } else if (e === 3) {
    g.strokeStyle = `rgba(255,255,255,${pa + 0.18})`; g.lineWidth = R * 0.03;
    const cl = (x, y, s) => { g.beginPath(); g.arc(x, y, s, Math.PI, Math.PI * 1.9); g.arc(x + s * 1.1, y + s * 0.1, s * 0.7, Math.PI * 1.1, Math.PI * 2.1); g.stroke(); };
    cl(-0.55 * R, 0.55 * R, 0.14 * R); if (big) { cl(0.25 * R, 0.62 * R, 0.16 * R); cl(-0.1 * R, 0.78 * R, 0.1 * R); }
  } else if (e === 4) {
    /* 물결 띠 */
    const top = big ? 0.42 : 0.5;
    g.beginPath(); g.moveTo(-R, top * R);
    for (let x = -R; x <= R + 1; x += R * 0.25) g.quadraticCurveTo(x + R * 0.125, (top - 0.09) * R, x + R * 0.25, top * R);
    g.lineTo(R, R); g.lineTo(-R, R); g.closePath();
    const wg = g.createLinearGradient(0, top * R, 0, R); wg.addColorStop(0, 'rgba(220,236,250,0.55)'); wg.addColorStop(1, 'rgba(120,160,205,0.25)');
    g.fillStyle = wg; g.fill();
    g.strokeStyle = 'rgba(245,250,255,0.6)'; g.lineWidth = R * 0.028;
    g.beginPath(); g.moveTo(-R, top * R); for (let x = -R; x <= R + 1; x += R * 0.25) g.quadraticCurveTo(x + R * 0.125, (top - 0.09) * R, x + R * 0.25, top * R); g.stroke();
    if (big) { g.beginPath(); for (let x = -R; x <= R + 1; x += R * 0.3) { g.moveTo(x, (top + 0.2) * R); g.quadraticCurveTo(x + R * 0.15, (top + 0.12) * R, x + R * 0.3, (top + 0.2) * R); } g.strokeStyle = 'rgba(245,250,255,0.35)'; g.stroke(); g.beginPath(); g.arc(0.5 * R, 0.72 * R, 0.08 * R, 0, Math.PI * 1.6); g.stroke(); }
  }
  g.restore();
  /* 머리 장식(원 안쪽) */
  const top = -R;
  if (e === 0) {
    const sx = 0, sy = -0.46 * R, h = big ? 0.3 : 0.24;
    g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + 0.04 * R, sy - h * 0.6 * R, sx + 0.01 * R, sy - h * R); g.lineWidth = Math.max(1, R * 0.06); g.strokeStyle = P.line; g.lineCap = 'round'; g.stroke();
    const L = (big ? 0.27 : 0.3) * R, ty = sy - h * R;
    leaf(g, sx, ty, L, -2.55, P.leaf[0], P.leaf[1], 'rgba(60,90,50,0.6)');
    leaf(g, sx, ty, L, -0.55, P.leaf[0], P.leaf[1], 'rgba(60,90,50,0.6)');
    if (big) { leaf(g, sx, ty + 0.02 * R, L * 0.8, -1.57, P.leaf[0], P.leaf[1], 'rgba(60,90,50,0.6)'); g.beginPath(); g.arc(sx - 0.2 * R, sy + 0.02 * R, 0.035 * R, 0, Math.PI * 2); g.fillStyle = '#e9d6e0'; g.fill(); }
  } else if (e === 1) {
    const w = (big ? 0.5 : 0.4) * R, h = (big ? 0.5 : 0.42) * R, by = -0.5 * R;
    flame(g, 0, by, w, h, P.flame, 0);
    if (big) { flame(g, -0.2 * R, by + 0.04 * R, w * 0.5, h * 0.55, P.flame, -0.02 * R); flame(g, 0.21 * R, by + 0.04 * R, w * 0.45, h * 0.5, P.flame, 0.02 * R); }
    flame(g, 0.01 * R, by - 0.02 * R, w * 0.45, h * 0.5, ['#fff6d6', '#f8dc96', '#f2b26c'], 0);
  } else if (e === 2) {
    const by = -0.52 * R, w = (big ? 0.58 : 0.46) * R, h = (big ? 0.38 : 0.34) * R;
    const peak = (cx, ww, hh, c0, c1) => {
      g.beginPath(); g.moveTo(cx - ww / 2, by); g.lineTo(cx - ww * 0.08, by - hh); g.quadraticCurveTo(cx, by - hh * 1.06, cx + ww * 0.08, by - hh * 0.96); g.lineTo(cx + ww / 2, by); g.closePath();
      const gr = g.createLinearGradient(cx - ww / 2, 0, cx + ww / 2, 0); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fill();
      g.beginPath(); g.moveTo(cx - ww * 0.2, by - hh * 0.62); g.lineTo(cx - ww * 0.08, by - hh); g.quadraticCurveTo(cx, by - hh * 1.06, cx + ww * 0.08, by - hh * 0.96); g.lineTo(cx + ww * 0.2, by - hh * 0.6); g.lineTo(cx + ww * 0.05, by - hh * 0.7); g.lineTo(cx - ww * 0.06, by - hh * 0.58); g.closePath(); g.fillStyle = '#efe7d8'; g.fill();
    };
    if (big) peak(-0.17 * R, w * 0.6, h * 0.7, '#9a8a74', '#6c5e50');
    peak(big ? 0.06 * R : 0, w, h, P.mtn[0], P.mtn[1]);
    g.fillStyle = '#7f9e62';
    for (const x of big ? [-0.3, 0.3, -0.05] : [-0.2, 0.2]) { g.beginPath(); g.ellipse(x * R, by + 0.01 * R, 0.07 * R, 0.035 * R, 0, Math.PI, 0); g.fill(); }
  } else if (e === 3) {
    const cy = -0.66 * R, rx = (big ? 0.44 : 0.38) * R, ry = rx * 0.27;
    for (const pass of big ? [0, 1] : [0]) {
      const yy = cy + pass * 0.1 * R, rr = rx * (pass ? 0.78 : 1);
      g.beginPath(); g.ellipse(0, yy, rr, ry * (pass ? 0.8 : 1), 0, 0, Math.PI * 2);
      const gr = g.createLinearGradient(-rr, 0, rr, 0); gr.addColorStop(0, P.gold[1]); gr.addColorStop(0.45, P.gold[0]); gr.addColorStop(1, P.gold[1]);
      g.lineWidth = Math.max(1.2, R * (pass ? 0.04 : 0.06)); g.strokeStyle = gr; g.stroke();
    }
    if (big) { g.save(); g.translate(0, cy - 0.01 * R); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 0.035 * R : 0.09 * R; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#fff8e2'; g.fill(); g.restore(); }
  } else if (e === 4) {
    const by = -0.5 * R, h = (big ? 0.42 : 0.36) * R, w = (big ? 0.36 : 0.3) * R;
    g.beginPath(); g.moveTo(-w / 2, by);
    g.bezierCurveTo(-w * 0.6, by - h * 0.5, -w * 0.1, by - h * 0.8, w * 0.05, by - h);
    g.bezierCurveTo(w * 0.35, by - h * 1.02, w * 0.62, by - h * 0.85, w * 0.55, by - h * 0.66);
    g.bezierCurveTo(w * 0.4, by - h * 0.8, w * 0.15, by - h * 0.76, w * 0.25, by - h * 0.5);
    g.bezierCurveTo(w * 0.5, by - h * 0.25, w * 0.4, by, w / 2, by);
    g.closePath();
    const gr = g.createLinearGradient(0, by - h, 0, by); gr.addColorStop(0, '#e2effa'); gr.addColorStop(1, '#8db6dc');
    g.fillStyle = gr; g.fill();
    g.beginPath(); g.ellipse(-w * 0.12, by - h * 0.45, w * 0.08, h * 0.12, -0.4, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill();
  }
  void top;
  eyes(g, R, blink, big ? 0.1 : 0.08, big ? 0.23 : 0.24);
  bodyFinish(g, R);
}

function paintTaiji(g, R, blink) {
  const P = PAL[5];
  circle(g, R); g.fillStyle = '#efe4c8'; g.fill();
  g.save(); circle(g, R); g.clip();
  /* 어두운 반쪽(S 곡선) */
  g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false); g.arc(0, R / 2, R / 2, Math.PI / 2, -Math.PI / 2, true); g.arc(0, -R / 2, R / 2, Math.PI / 2, -Math.PI / 2, false); g.closePath();
  const dg = g.createLinearGradient(0, -R, R, R); dg.addColorStop(0, '#5f726d'); dg.addColorStop(1, '#2f3c3b');
  g.fillStyle = dg; g.fill();
  /* 밝은 쪽 음영 */
  const lg = g.createRadialGradient(-0.35 * R, -0.45 * R, 0, 0, 0, R); lg.addColorStop(0, 'rgba(255,252,240,0.6)'); lg.addColorStop(0.7, 'rgba(255,250,235,0)'); lg.addColorStop(1, 'rgba(120,96,60,0.35)');
  g.fillStyle = lg; g.fillRect(-R, -R, 2 * R, 2 * R);
  /* 구름 문양 */
  g.strokeStyle = 'rgba(214,190,140,0.75)'; g.lineWidth = R * 0.03;
  for (const [x, y, s] of [[-0.5, 0.45, 0.13], [-0.3, 0.62, 0.09], [0.55, -0.35, 0.11]]) { g.beginPath(); g.arc(x * R, y * R, s * R, Math.PI * 0.8, Math.PI * 2.4); g.stroke(); }
  g.beginPath(); g.arc(0, R / 2, R * 0.1, 0, Math.PI * 2); g.fillStyle = '#efe4c8'; g.fill();
  g.beginPath(); g.arc(0, -R / 2, R * 0.1, 0, Math.PI * 2); g.fillStyle = '#3a4847'; g.fill();
  g.restore();
  /* 눈(밝은 쪽 위) */
  g.save(); g.translate(-0.28 * R, -0.12 * R); eyes(g, R * 0.7, blink, 0, 0.28); g.restore();
  circle(g, R - R * 0.03); g.lineWidth = R * 0.06; const rg = g.createLinearGradient(-R, -R, R, R); rg.addColorStop(0, '#f6e2a8'); rg.addColorStop(0.5, '#c79a4f'); rg.addColorStop(1, '#f1d792'); g.strokeStyle = rg; g.stroke();
  bodyFinish(g, R);
  void P;
}

function paintStone(g, R) {
  const gr = g.createRadialGradient(-0.3 * R, -0.35 * R, 0, 0, 0, R);
  gr.addColorStop(0, '#a9a49b'); gr.addColorStop(0.6, '#77736c'); gr.addColorStop(1, '#4b4844');
  g.beginPath();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, rr = R * (0.96 + ((i * 7) % 5) * 0.01); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath(); g.fillStyle = gr; g.fill();
  g.fillStyle = 'rgba(40,36,32,0.35)';
  for (const [x, y, s] of [[0.2, 0.3, 0.08], [-0.35, 0.1, 0.06], [0.4, -0.2, 0.05], [-0.1, 0.5, 0.05]]) { g.beginPath(); g.arc(x * R, y * R, s * R, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.ellipse(-0.1 * R, -0.62 * R, 0.5 * R, 0.25 * R, -0.2, 0, Math.PI * 2); g.fillStyle = 'rgba(122,150,96,0.75)'; g.fill();
  g.beginPath(); g.arc(-0.35 * R, -0.4 * R, 0.12 * R, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill();
}

/* 얼음 껍질(갇힌 정령 위에 덧그림) */
export function drawIce(ctx, x, y, r, tm) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, 'rgba(236,246,252,0.62)'); g.addColorStop(0.5, 'rgba(190,220,238,0.30)'); g.addColorStop(1, 'rgba(225,242,252,0.55)');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  /* 깎인 면(원 안쪽) */
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.moveTo(-r, -0.2 * r); ctx.lineTo(-0.15 * r, -r); ctx.lineTo(0.2 * r, -r); ctx.lineTo(-0.55 * r, 0.1 * r); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.35 * r, r); ctx.lineTo(r, 0.25 * r); ctx.lineTo(r, 0.6 * r); ctx.lineTo(0.6 * r, r); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(0.5, r * 0.03);
  ctx.beginPath(); ctx.moveTo(-0.55 * r, -0.35 * r); ctx.lineTo(-0.15 * r, -0.5 * r); ctx.lineTo(0.3 * r, -0.42 * r); ctx.moveTo(-0.15 * r, -0.5 * r); ctx.lineTo(0, -0.05 * r); ctx.lineTo(0.45 * r, 0.15 * r); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r - Math.max(0.6, r * 0.03), 0, Math.PI * 2); ctx.lineWidth = Math.max(1, r * 0.06); ctx.strokeStyle = 'rgba(245,252,255,0.9)'; ctx.stroke();
  const sh = (Math.sin(tm * 1.7 + x * 0.05) + 1) / 2;
  ctx.beginPath(); ctx.arc(-0.48 * r, -0.5 * r, r * 0.07 * (0.6 + sh * 0.6), 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${0.5 + sh * 0.4})`; ctx.fill();
  ctx.restore();
}

/* ---------- 배경: 노을 정자 (판마다 시간대 · 계절 빛만 바뀜) ---------- */
export const THEMES = {
  1: { sky: ['#5e6d8e', '#c99db0', '#f3c9a4', '#f7dcb8'], sun: '#fde9c4', m: ['#9a8aa6', '#7d6f8f', '#5d5470'], water: ['#c7a5ae', '#8e7f99'], blossom: '#f1dbe2', glow: 'rgba(255,214,170,0.55)' },
  2: { sky: ['#4f5578', '#b98495', '#ec9f84', '#f6c391'], sun: '#ffd9a6', m: ['#8e7189', '#6c5674', '#4c3f58'], water: ['#c08a8a', '#7a6380'], blossom: '#f3d6d6', glow: 'rgba(255,180,130,0.55)' },
  3: { sky: ['#5c6a86', '#b8a3a2', '#e9c08f', '#f4d9a6'], sun: '#fff0c4', m: ['#93889a', '#756c82', '#575067'], water: ['#c9ad94', '#87798f'], blossom: '#f4e3d2', glow: 'rgba(255,224,160,0.5)' },
  4: { sky: ['#3f4a6a', '#8a7a9a', '#c99aa2', '#e8b9a2'], sun: '#f6d7c0', m: ['#76708e', '#5b5675', '#423f5a'], water: ['#a08ea4', '#625d7c'], blossom: '#e7dce9', glow: 'rgba(230,190,200,0.45)' },
  5: { sky: ['#262c48', '#5b5378', '#a3708a', '#d99a86'], sun: '#f4c8a4', m: ['#5e5676', '#47425f', '#322f47'], water: ['#86708a', '#4a4562'], blossom: '#eadde6', glow: 'rgba(240,170,150,0.45)', stars: 1 },
  0: { sky: ['#20263e', '#3f4566', '#7b6a86', '#b9898a'], sun: '#efe2c8', m: ['#4e4b68', '#3b3953', '#2a283d'], water: ['#6d6480', '#3d3a55'], blossom: '#e6e0ea', glow: 'rgba(220,200,180,0.35)', stars: 1, moon: 1 },
};

/* 바탕 전체(화면 크기 · 기기 픽셀) — k = 월드 1 → 기기 픽셀 · (ox, oy) = 월드 원점 */
export function paintBackground(c, cw, ch, k, ox, oy, theme) {
  const T = THEMES[theme] || THEMES[1];
  const X = x => ox + x * k, Y = y => oy + y * k;
  const sky = c.createLinearGradient(0, 0, 0, Y(420));
  sky.addColorStop(0, T.sky[0]); sky.addColorStop(0.45, T.sky[1]); sky.addColorStop(0.8, T.sky[2]); sky.addColorStop(1, T.sky[3]);
  c.fillStyle = sky; c.fillRect(0, 0, cw, ch);
  if (T.stars) { c.fillStyle = 'rgba(255,248,230,0.7)'; for (let i = 0; i < 70; i++) { const x = (i * 97.3 % 1) * cw, y = ((i * 57.7 % 1) * 0.42) * Y(400); const s = ((i * 13) % 3 + 1) * 0.5 * k; c.fillRect((x + i * 131) % cw, y, s, s); } }
  /* 해(또는 달) + 빛무리 */
  const sx = X(T.moon ? 290 : 64), sy = Y(T.moon ? 110 : 370), sr = 22 * k;
  const gl = c.createRadialGradient(sx, sy, 0, sx, sy, 180 * k); gl.addColorStop(0, T.glow); gl.addColorStop(1, 'rgba(255,220,180,0)');
  c.fillStyle = gl; c.fillRect(0, 0, cw, ch);
  c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fillStyle = T.sun; c.fill();
  if (T.moon) { c.beginPath(); c.arc(sx + 9 * k, sy - 5 * k, sr * 0.92, 0, Math.PI * 2); c.fillStyle = T.sky[0]; c.fill(); }
  /* 엷은 구름 띠 */
  c.fillStyle = 'rgba(255,236,220,0.16)';
  for (const [x, y, w] of [[40, 250, 160], [210, 205, 190], [-20, 300, 140], [250, 290, 170]]) { c.beginPath(); c.ellipse(X(x), Y(y), w * k / 2, 5 * k, 0, 0, Math.PI * 2); c.fill(); }
  /* 산 세 겹 */
  const ridge = (base, amp, seed, col, alpha) => {
    c.beginPath(); c.moveTo(0, ch);
    for (let px = -10; px <= cw + 10; px += 6 * k) {
      const x = (px - ox) / k;
      const y = base - amp * (0.55 * Math.sin(x * 0.021 + seed) + 0.3 * Math.sin(x * 0.053 + seed * 2) + 0.15 * Math.sin(x * 0.11 + seed * 3));
      c.lineTo(px, Y(y));
    }
    c.lineTo(cw, ch); c.closePath(); c.globalAlpha = alpha; c.fillStyle = col; c.fill(); c.globalAlpha = 1;
  };
  ridge(372, 34, 1.3, T.m[0], 0.75); ridge(392, 26, 4.1, T.m[1], 0.85); ridge(410, 18, 2.2, T.m[2], 0.9);
  /* 물 */
  const wg = c.createLinearGradient(0, Y(410), 0, Y(560)); wg.addColorStop(0, T.water[0]); wg.addColorStop(1, T.water[1]);
  c.fillStyle = wg; c.fillRect(0, Y(410), cw, ch - Y(410));
  c.strokeStyle = 'rgba(255,236,214,0.22)'; c.lineWidth = Math.max(1, k * 0.8);
  for (let i = 0; i < 22; i++) { const y = 420 + i * 7 + (i % 3) * 2, x = (i * 53) % 340 - 20, w = 30 + (i * 17) % 50; c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(x + w), Y(y)); c.stroke(); }
  /* 해 반사 */
  if (!T.moon) { c.fillStyle = 'rgba(255,226,180,0.35)'; for (let i = 0; i < 6; i++) { c.fillRect(X(64 - 18 + i * 3), Y(418 + i * 9), (36 - i * 5) * k, 2 * k); } }
  /* 정자(오른쪽) */
  pavilion(c, X, Y, k);
  /* 왼쪽 석등 */
  const lx = X(14), ly = Y(470);
  c.fillStyle = '#3b3141'; c.fillRect(lx - 7 * k, ly - 6 * k, 14 * k, 34 * k);
  c.beginPath(); c.moveTo(lx - 14 * k, ly - 6 * k); c.lineTo(lx, ly - 18 * k); c.lineTo(lx + 14 * k, ly - 6 * k); c.closePath(); c.fill();
  const lg = c.createRadialGradient(lx, ly + 4 * k, 0, lx, ly + 4 * k, 40 * k); lg.addColorStop(0, 'rgba(255,214,150,0.6)'); lg.addColorStop(1, 'rgba(255,214,150,0)');
  c.fillStyle = lg; c.fillRect(lx - 40 * k, ly - 36 * k, 80 * k, 80 * k);
  c.fillStyle = '#ffd99a'; c.fillRect(lx - 4 * k, ly, 8 * k, 9 * k);
  /* 앞 난간 · 돌바닥 */
  const fy = Y(560);
  const fl = c.createLinearGradient(0, fy, 0, ch); fl.addColorStop(0, '#6d5f66'); fl.addColorStop(0.3, '#55494f'); fl.addColorStop(1, '#2e282c');
  c.fillStyle = fl; c.fillRect(0, fy, cw, ch - fy);
  c.strokeStyle = 'rgba(255,230,210,0.08)'; c.lineWidth = k;
  for (let i = 0; i < 6; i++) { const y = 572 + i * 14 + i * i * 2; c.beginPath(); c.moveTo(0, Y(y)); c.lineTo(cw, Y(y)); c.stroke(); }
  c.fillStyle = '#3e2f33';
  c.fillRect(0, Y(498), cw, 6 * k); c.fillRect(0, Y(530), cw, 4 * k);
  for (let x = -40; x < 420; x += 34) { const px = X(x); if (px < -20 || px > cw + 20) continue; c.fillRect(px - 2.5 * k, Y(492), 5 * k, 70 * k); }
  c.fillStyle = 'rgba(255,214,180,0.12)'; c.fillRect(0, Y(498), cw, 1.5 * k);
  /* 매화 가지(왼쪽 위) */
  blossomBranch(c, X, Y, k, T.blossom);
  /* 화면 가장자리 어둡게 */
  const vg = c.createRadialGradient(cw / 2, ch * 0.45, Math.min(cw, ch) * 0.35, cw / 2, ch * 0.5, Math.max(cw, ch) * 0.8);
  vg.addColorStop(0, 'rgba(10,8,16,0)'); vg.addColorStop(1, 'rgba(10,8,16,0.45)');
  c.fillStyle = vg; c.fillRect(0, 0, cw, ch);
}

function pavilion(c, X, Y, k) {
  const base = 470, x0 = 300;
  c.fillStyle = '#3a2c34';
  /* 기둥 */
  for (const x of [x0 - 12, x0 + 30, x0 + 72]) c.fillRect(X(x), Y(base - 120), 6 * k, 120 * k);
  /* 난간 */
  c.fillRect(X(x0 - 20), Y(base - 30), 120 * k, 4 * k);
  for (let x = x0 - 18; x < x0 + 100; x += 9) c.fillRect(X(x), Y(base - 30), 2 * k, 26 * k);
  /* 지붕: 처마가 위로 휘는 곡선 */
  c.beginPath();
  c.moveTo(X(x0 - 52), Y(base - 140));
  c.quadraticCurveTo(X(x0 - 30), Y(base - 128), X(x0 - 6), Y(base - 136));
  c.lineTo(X(x0 + 40), Y(base - 176));
  c.lineTo(X(x0 + 120), Y(base - 176));
  c.lineTo(X(x0 + 120), Y(base - 132));
  c.quadraticCurveTo(X(x0 + 10), Y(base - 120), X(x0 - 52), Y(base - 140));
  c.closePath();
  const rg = c.createLinearGradient(0, Y(base - 176), 0, Y(base - 120)); rg.addColorStop(0, '#4a3b46'); rg.addColorStop(1, '#2b2129');
  c.fillStyle = rg; c.fill();
  c.strokeStyle = 'rgba(255,200,170,0.35)'; c.lineWidth = 1.4 * k;
  c.beginPath(); c.moveTo(X(x0 - 52), Y(base - 140)); c.quadraticCurveTo(X(x0 - 30), Y(base - 128), X(x0 - 6), Y(base - 136)); c.lineTo(X(x0 + 40), Y(base - 176)); c.stroke();
  /* 기와 줄 */
  c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = k;
  for (let i = 1; i < 6; i++) { const x = x0 - 6 + i * 9; c.beginPath(); c.moveTo(X(x), Y(base - 136 - i * 7.5)); c.lineTo(X(x - 12), Y(base - 128 + i * 0.5)); c.stroke(); }
  c.fillStyle = '#2b2129'; c.fillRect(X(x0 - 16), Y(base - 126), 130 * k, 6 * k);
  c.fillStyle = 'rgba(255,190,140,0.25)'; c.fillRect(X(x0 - 16), Y(base - 126), 130 * k, 1.2 * k);
}

function blossomBranch(c, X, Y, k, col) {
  c.strokeStyle = '#3b2a2e'; c.lineCap = 'round';
  const br = [[[-400, 128], [-30, 150], [20, 168], [60, 160], [92, 140]], [[20, 168], [40, 196], [36, 222]], [[60, 160], [84, 172]], [[-30, 150], [8, 136], [30, 118]]];
  for (const b of br) { c.lineWidth = 3.2 * k; c.beginPath(); c.moveTo(X(b[0][0]), Y(b[0][1])); for (let i = 1; i < b.length; i++) c.lineTo(X(b[i][0]), Y(b[i][1])); c.stroke(); c.lineWidth = 2 * k; }
  const fl = (x, y, s) => {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; c.beginPath(); c.ellipse(X(x + Math.cos(a) * s * 0.55), Y(y + Math.sin(a) * s * 0.55), s * 0.5 * k, s * 0.42 * k, a, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
    c.beginPath(); c.arc(X(x), Y(y), s * 0.22 * k, 0, Math.PI * 2); c.fillStyle = '#d99a7a'; c.fill();
  };
  for (const [x, y, s] of [[22, 160, 7], [48, 166, 6], [74, 150, 6.5], [92, 140, 5], [38, 200, 6], [34, 222, 5], [84, 172, 5], [10, 138, 6], [30, 118, 5]]) fl(x, y, s);
}

/* ---------- 병: 청자 항아리 (안쪽 뒷벽 · 앞 테두리 두 겹) ---------- */
function offsetPoly(poly, d) {
  const n = poly.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = poly[Math.max(0, i - 1)], q = poly[i], r = poly[Math.min(n - 1, i + 1)];
    let nx = -(r[1] - p[1]), ny = r[0] - p[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    out.push([q[0] + nx * d, q[1] + ny * d]);
  }
  return out;
}
function pathPoly(c, P, close) { c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]); if (close) c.closePath(); }

/* 뒷벽 · 받침(구슬 뒤) — 월드 좌표로 그림 */
export function paintJarBack(c, jar, extra) {
  const P = jar.poly;
  /* 바닥 그림자 */
  c.beginPath(); c.ellipse(180, jar.bottom + 22, 150, 14, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(20,14,20,0.35)'; c.fill();
  /* 받침 띠 + 번개무늬(회문) */
  let minx = 999, maxx = 0; for (const p of P) if (p[1] > jar.bottom - 12) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); }
  const fx0 = Math.max(60, minx - 6), fx1 = Math.min(300, maxx + 6), fy = jar.bottom + 4;
  c.beginPath(); c.moveTo(fx0 - 4, fy); c.lineTo(fx1 + 4, fy); c.lineTo(fx1 - 6, fy + 18); c.lineTo(fx0 + 6, fy + 18); c.closePath();
  const fg = c.createLinearGradient(fx0, 0, fx1, 0); fg.addColorStop(0, '#4f7a6c'); fg.addColorStop(0.35, '#86b2a1'); fg.addColorStop(1, '#43695d');
  c.fillStyle = fg; c.fill();
  c.strokeStyle = 'rgba(225,240,228,0.45)'; c.lineWidth = 1;
  for (let x = fx0 + 10; x < fx1 - 12; x += 12) { c.beginPath(); c.moveTo(x, fy + 13); c.lineTo(x, fy + 6); c.lineTo(x + 7, fy + 6); c.lineTo(x + 7, fy + 11); c.lineTo(x + 3, fy + 11); c.stroke(); }
  /* 뒷벽 */
  pathPoly(c, P, true);
  const bg = c.createLinearGradient(0, jar.top, 0, jar.bottom);
  bg.addColorStop(0, 'rgba(70,104,94,0.88)'); bg.addColorStop(1, 'rgba(46,74,68,0.94)');
  c.fillStyle = bg; c.fill();
  c.save(); pathPoly(c, P, true); c.clip();
  /* 안쪽 구름 무늬 · 가장자리 그늘 */
  c.strokeStyle = 'rgba(170,205,190,0.12)'; c.lineWidth = 1.6;
  for (const [x, y, s] of [[110, 300, 18], [250, 340, 22], [150, 440, 16], [230, 500, 18], [90, 520, 14]]) { c.beginPath(); c.arc(x, y, s, Math.PI, Math.PI * 2); c.arc(x + s * 1.2, y, s * 0.7, Math.PI, Math.PI * 2.2); c.stroke(); }
  pathPoly(c, P, true); c.lineWidth = 26; c.strokeStyle = 'rgba(20,40,36,0.28)'; c.stroke();
  const hl = c.createLinearGradient(40, 0, 320, 0); hl.addColorStop(0, 'rgba(200,230,215,0.10)'); hl.addColorStop(0.5, 'rgba(200,230,215,0)'); hl.addColorStop(1, 'rgba(200,230,215,0.06)');
  c.fillStyle = hl; c.fillRect(0, 0, W, H);
  c.restore();
  /* 입구 뒤 테(얇은 타원) */
  c.beginPath(); c.ellipse(180, jar.top + 1, (jar.mouthR - jar.mouthL) / 2 + 4, 7, 0, Math.PI, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = 'rgba(120,160,146,0.85)'; c.stroke();
  void extra;
}
/* 벽 두께 · 입구 테 · 칸막이(구슬 위) */
export function paintJarFront(c, jar, extra) {
  const P = jar.poly, T = 11;
  const O = offsetPoly(P, -T);
  /* 법선 방향 확인: 바깥이 아니면 반대로 */
  const mid = Math.floor(P.length / 4);
  const outward = Math.abs(O[mid][0] - 180) > Math.abs(P[mid][0] - 180);
  const OO = outward ? O : offsetPoly(P, T);
  c.beginPath();
  c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
  for (let i = OO.length - 1; i >= 0; i--) c.lineTo(OO[i][0], OO[i][1]);
  c.closePath();
  const g = c.createLinearGradient(20, 0, 340, 0);
  g.addColorStop(0, '#5b8a7b'); g.addColorStop(0.08, '#9cc6b4'); g.addColorStop(0.16, '#6f9c8c'); g.addColorStop(0.84, '#6a9686'); g.addColorStop(0.92, '#a4cdbb'); g.addColorStop(1, '#507b6e');
  c.fillStyle = g; c.fill();
  c.lineWidth = 1.2; c.strokeStyle = 'rgba(30,55,48,0.55)'; c.stroke();
  /* 유약 윤기 */
  c.strokeStyle = 'rgba(240,252,246,0.45)'; c.lineWidth = 1.6;
  const mid2 = OO.map((p, i) => [(p[0] + P[i][0]) / 2, (p[1] + P[i][1]) / 2]);
  const half = Math.floor(mid2.length / 2);
  c.beginPath(); for (let i = 3; i < half - 4; i++) { const p = mid2[i]; if (i === 3) c.moveTo(p[0] - 2, p[1]); else c.lineTo(p[0] - 2, p[1]); } c.stroke();
  c.strokeStyle = 'rgba(240,252,246,0.25)';
  c.beginPath(); for (let i = half + 4; i < mid2.length - 3; i++) { const p = mid2[i]; if (i === half + 4) c.moveTo(p[0] + 1, p[1]); else c.lineTo(p[0] + 1, p[1]); } c.stroke();
  /* 입구 테 양끝 */
  for (const [x, s] of [[jar.mouthL, -1], [jar.mouthR, 1]]) {
    c.beginPath(); c.ellipse(x + s * T * 0.5, jar.top + 1, T * 0.85, 5, 0, 0, Math.PI * 2);
    const rg = c.createLinearGradient(0, jar.top - 5, 0, jar.top + 6); rg.addColorStop(0, '#c4e2d4'); rg.addColorStop(1, '#5f8d7e');
    c.fillStyle = rg; c.fill();
  }
  /* 칸막이 */
  for (const s of extra || []) {
    c.beginPath(); c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); c.lineCap = 'round';
    c.lineWidth = s.r * 2; c.strokeStyle = '#6e9a8a'; c.stroke();
    c.lineWidth = s.r * 0.7; c.strokeStyle = 'rgba(220,242,232,0.55)'; c.beginPath(); c.moveTo(s.ax - s.r * 0.35, s.ay); c.lineTo(s.bx - s.r * 0.35, s.by + 2); c.stroke();
  }
}

/* 오행 순환 고리(HUD) — 월드 좌표 · cur = 지금 구슬 단계 */
export function drawCycle(c, cx, cy, R, cur, tm) {
  const pos = i => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; };
  c.save();
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,240,220,0.35)'; c.stroke();
  const ce = cur == null ? -1 : el(cur);
  /* 상극 별 선 */
  for (let i = 0; i < 5; i++) {
    const [x1, y1] = pos(i), [x2, y2] = pos((i + 2) % 5);
    const on = i === ce;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.lineWidth = on ? 1.8 : 0.8; c.strokeStyle = on ? 'rgba(255,170,140,0.9)' : 'rgba(255,240,220,0.14)'; c.stroke();
    if (on) { const a = Math.atan2(y2 - y1, x2 - x1), mx = x1 + (x2 - x1) * 0.72, my = y1 + (y2 - y1) * 0.72; c.beginPath(); c.moveTo(mx + Math.cos(a) * 5, my + Math.sin(a) * 5); c.lineTo(mx + Math.cos(a + 2.5) * 5, my + Math.sin(a + 2.5) * 5); c.lineTo(mx + Math.cos(a - 2.5) * 5, my + Math.sin(a - 2.5) * 5); c.closePath(); c.fillStyle = 'rgba(255,170,140,0.9)'; c.fill(); }
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = pos(i), on = i === ce;
    const rr = on ? 9.5 + Math.sin(tm * 4) * 0.6 : 7.5;
    if (on) { const gl = c.createRadialGradient(x, y, 0, x, y, 18); gl.addColorStop(0, 'rgba(255,236,190,0.6)'); gl.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = gl; c.fillRect(x - 18, y - 18, 36, 36); }
    c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fillStyle = EL_COLOR[i]; c.fill();
    c.lineWidth = on ? 1.6 : 1; c.strokeStyle = on ? '#fff3d6' : 'rgba(40,30,30,0.45)'; c.stroke();
    c.fillStyle = i === 3 ? '#3b3a40' : '#fffaf0'; c.font = `800 ${on ? 10 : 8.5}px P, "Apple SD Gothic Neo", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(PAL[i].name, x, y + 0.5);
  }
  c.restore();
}
