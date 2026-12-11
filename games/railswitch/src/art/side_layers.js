/* 궤도 스위치 — 옆 띠 시차 층(gamekit engine/2d/parallax 사본 · 대표 12-10 "다중 레이어로 입체감")
   먼 → 가까운: 하늘(0) · [구름: 자연 효과 바람] · 연봉(0.04) · 고원 들판 + 전파망원경(0.14) · 역사 + 육교(0.55 · 역에 하나)
               → [깊이 1 — window.js 가 직접: 뒤 선로 · 열차 · 승강장/들판 앞층 · 승객] → 가까운 앞층(1.4 · 전봇대 · 풀 포기 · 울타리 기둥)
   그림: 아트가 층별로 굽는 중(side_* + 역사 · 육교 · 산 · 망원경) — 오기 전까지 여기서 코드로 그린 임시 층(구조 먼저)
   감싸는 층은 폭 = 정수 주기(sin 의 정수 배)로 그려 이음새가 없음 · checkSeams() 로 확인 */
import { createParallax } from '../../lib/gamekit/engine/2d/parallax/parallax.js?v=70a37dbfd3';

const TAU = Math.PI * 2;
function cvs(w, h, dpr) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr)); const g = c.getContext('2d'); g.scale(dpr, dpr); return [c, g]; }
/* 주기 함수(폭 W 에서 정수 번 → 이음새 없음) */
const per = (x, W, k, ph) => Math.sin((x / W) * TAU * k + ph);

/* 연봉(야쓰가타케 느낌 — 뾰족한 봉우리 · 눈 끝 · 푸른 안개) */
function ridgeFar(W, h, base, dpr) {
  const [c, g] = cvs(W, h, dpr);
  const y = (x) => base - (Math.max(0, per(x, W, 2, 0.3)) * 0.55 + Math.max(0, per(x, W, 5, 1.7)) * 0.3 + Math.abs(per(x, W, 11, 0.9)) * 0.12) * h * 0.42;
  g.fillStyle = '#93a8bb'; g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x < W; x += 2) g.lineTo(x, y(x)); g.lineTo(W, y(W));
  g.lineTo(W, h); g.closePath(); g.fill();
  /* 눈 끝: 봉우리 위쪽만 */
  g.save(); g.clip(); g.fillStyle = 'rgba(244,247,250,0.85)';
  g.beginPath(); for (let x = 0; x < W; x += 2) { const yy = y(x); g.rect(x, yy, 2, Math.max(0, (base - h * 0.3 - yy) * 0.5)); } g.fill();
  g.restore();
  return c;
}
/* 고원 들판(가까운 언덕 · 낙엽송 띠 · 밭 줄) */
function fields(W, h, base, dpr) {
  const [c, g] = cvs(W, h, dpr);
  const y = (x) => base - (0.5 + 0.5 * per(x, W, 3, 2.1)) * h * 0.08 - (0.5 + 0.5 * per(x, W, 7, 0.4)) * h * 0.03;
  g.fillStyle = '#6f8a5a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x < W; x += 2) g.lineTo(x, y(x)); g.lineTo(W, y(W)); g.lineTo(W, h); g.closePath(); g.fill();
  /* 낙엽송 띠(가는 원뿔) */
  for (let i = 0; i < 46; i++) {
    const x = (i + 0.5) / 46 * W, by = y(x) + 2, th = h * (0.05 + 0.04 * (0.5 + 0.5 * per(x, W, 9, 1.1)));
    if (per(x, W, 4, 0.2) < -0.3) continue;
    g.fillStyle = '#4f6a4a';
    for (const o of [-W, 0, W]) { g.beginPath(); g.moveTo(x + o, by - th); g.lineTo(x + o + th * 0.22, by); g.lineTo(x + o - th * 0.22, by); g.closePath(); g.fill(); }
  }
  /* 밭 줄(가로로 얕게) */
  g.fillStyle = 'rgba(120,96,60,0.25)';
  for (let r = 0; r < 3; r++) for (let x = 0; x < W; x += 3) { const yy = y(x) + 6 + r * 4; if (per(x, W, 5, r) > 0.2) g.fillRect(x, yy, 3, 1.2); }
  return c;
}
/* 전파망원경 접시(큰 특징물 — 반복하지 않음) */
function dish(s, dpr) {
  const [c, g] = cvs(s * 1.4, s * 1.3, dpr);
  const cx = s * 0.7, cy = s * 0.55;
  g.fillStyle = '#c9d1d8'; g.fillRect(cx - s * 0.05, cy, s * 0.1, s * 0.7);
  g.fillStyle = '#b6bfc7'; g.beginPath(); g.moveTo(cx - s * 0.3, s * 1.28); g.lineTo(cx + s * 0.3, s * 1.28); g.lineTo(cx + s * 0.06, cy + s * 0.2); g.lineTo(cx - s * 0.06, cy + s * 0.2); g.closePath(); g.fill();
  g.save(); g.translate(cx, cy); g.rotate(-0.55);
  g.fillStyle = '#eef2f5'; g.beginPath(); g.ellipse(0, 0, s * 0.55, s * 0.22, 0, Math.PI, TAU); g.fill();
  g.fillStyle = '#dfe5ea'; g.beginPath(); g.ellipse(0, 0, s * 0.55, s * 0.1, 0, 0, TAU); g.fill();
  g.strokeStyle = '#aab4bd'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.32); g.stroke();
  g.restore();
  return c;
}
/* 역사(아치 입구 · 작은 종탑) + 육교(계단 · 난간) — 역 자리에 하나 */
function station(s, dpr) {
  const W = s * 5.2, H = s * 1.6;
  const [c, g] = cvs(W, H, dpr);
  const gx = s * 0.2, gy = H - s * 0.9, bw = s * 1.9, bh = s * 0.72;
  /* 역사 */
  g.fillStyle = '#e7dcc6'; g.fillRect(gx, gy, bw, bh);
  g.fillStyle = '#7b4a35'; g.beginPath(); g.moveTo(gx - s * 0.1, gy + 2); g.lineTo(gx + bw / 2, gy - s * 0.38); g.lineTo(gx + bw + s * 0.1, gy + 2); g.closePath(); g.fill();
  g.fillStyle = '#6b6f73'; g.beginPath(); g.moveTo(gx + bw * 0.38, gy + bh); g.lineTo(gx + bw * 0.38, gy + bh * 0.45); g.arc(gx + bw / 2, gy + bh * 0.45, bw * 0.12, Math.PI, 0); g.lineTo(gx + bw * 0.62, gy + bh); g.closePath(); g.fill();
  g.fillStyle = '#8fb3c9'; for (const k of [0.12, 0.76]) g.fillRect(gx + bw * k, gy + bh * 0.3, bw * 0.12, bh * 0.3);
  /* 종탑 */
  const tx = gx + bw * 0.82, ty = gy - s * 0.32;
  g.fillStyle = '#e7dcc6'; g.fillRect(tx - s * 0.1, ty - s * 0.35, s * 0.2, s * 0.4);
  g.fillStyle = '#7b4a35'; g.beginPath(); g.moveTo(tx - s * 0.15, ty - s * 0.34); g.lineTo(tx, ty - s * 0.58); g.lineTo(tx + s * 0.15, ty - s * 0.34); g.closePath(); g.fill();
  g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(tx, ty - s * 0.2, s * 0.05, 0, TAU); g.fill();
  /* 육교: 계단 둘 + 위 다리(트러스) */
  const fx0 = gx + bw + s * 0.6, fx1 = W - s * 0.25, fy = H - s * 1.25, ft = s * 0.16;
  g.fillStyle = '#8d9aa5';
  for (const sx of [fx0, fx1 - s * 0.35]) { g.fillRect(sx, fy, s * 0.35, H - fy); }
  g.fillStyle = '#a8b4be'; g.fillRect(fx0, fy, fx1 - fx0, ft);
  g.strokeStyle = '#7c8893'; g.lineWidth = 1.2; g.beginPath();
  for (let x = fx0; x < fx1; x += s * 0.22) { g.moveTo(x, fy); g.lineTo(x + s * 0.11, fy + ft); g.lineTo(x + s * 0.22, fy); }
  g.stroke();
  g.fillStyle = '#5f6b75'; g.fillRect(fx0, fy - 3, fx1 - fx0, 2);
  return c;
}
/* 가까운 앞층: 전봇대 · 풀 포기 · 울타리 기둥(실루엣에 가깝게 · 빠르게 지나감) */
function nearFront(W, h, dpr) {
  const [c, g] = cvs(W, h, dpr);
  const pole = W * 0.18;
  g.fillStyle = '#2f3a2c';
  g.fillRect(pole, h * 0.05, Math.max(3, h * 0.03), h * 0.95);
  g.fillRect(pole - h * 0.08, h * 0.12, h * 0.19, Math.max(2, h * 0.018));
  g.fillStyle = 'rgba(40,52,36,0.92)';
  for (let i = 0; i < 26; i++) {
    const x = (i + 0.5) / 26 * W + per(i, 26, 3, 0.7) * 8, th = h * (0.07 + 0.05 * (0.5 + 0.5 * per(i, 26, 5, 1.3)));
    for (const o of [-W, 0, W]) {
      g.beginPath();
      for (let b = -2; b <= 2; b++) { g.moveTo(x + o + b * 3, h); g.quadraticCurveTo(x + o + b * 4, h - th * 0.6, x + o + b * 6 + 2, h - th); g.lineTo(x + o + b * 3 + 2, h); }
      g.fill();
    }
  }
  return c;
}

/* 아트 층(side/parallax · 띠 px = 48 px/m) → gamekit parallax 층 정의
   깊이 1 층(뒤 선로 back · 열차 train · 승강장 앞층 front)은 window.js 가 구간 따라 직접 그림 — 여기는 그 사이에 끼우는 층만
   묶음 G: far(하늘 · 구름 · 연봉 · 들판 · 역사) → [back] → stabled(세워 둔 차량) → [열차] → bridge(뒤 선로 가선 wires → 육교) → [front · 승객] → near(전차선 catenary → 가까운 앞층)
   전철화 역(오쓰키)만 wires · catenary 가 있음 — 없으면 예전 그대로 */
export function buildArtParallax(par, w, h, off, mpp, sx) {
  const J = par.json, k = mpp / J.ppm;
  const pick = (names) => J.layers.filter((L) => names.includes(L.name));
  const far = pick(['sky', 'clouds', 'mountains', 'fields', 'station']), stb = pick(['stabled']), brg = pick(['wires', 'bridge']), nr = pick(['catenary', 'near']);
  const all = [...far, ...stb, ...brg, ...nr];
  const def = (L) => {
    const im = par.img[L.name], r = L.res || 1;   /* res: side_pack.py 가 먼 층을 낮은 해상도로 줄인 비율(그림 px/m = ppm × res) */
    const o = { img: im, depth: L.depth, wrap: L.wrap || 'x', scale: k / r, haze: L.haze || 0 };
    if (L.stretch) o.stretch = true;
    else o.y = (off + (L.top + im.height / r) * k) / h;
    if (L.x0m != null) o.x = sx + L.x0m * mpp;
    if (L.name === 'clouds') o.scroll = null;   /* 구름은 바람으로 따로 흘림(window.js) */
    return o;
  };
  const P = createParallax({ pixel: false, haze: '#cfdbe4', layers: all.map(def) });
  P.names = all.map((L) => L.name);
  P.cloud = P.names.indexOf('clouds');
  const a = far.length, b = a + stb.length, c = b + brg.length;
  P.G = { far: [0, a], stabled: [a, b], bridge: [b, c], near: [c, all.length] };
  P.art = true;
  P.horizon = off + J.horizonRow * k;
  return P;
}

/* 층 묶음: 창 크기마다 한 번 만듦 · base = 먼 선로 땅 높이(px) · s = 1 m 의 px */
export function buildSideParallax(w, h, dpr, off, mpp) {
  const horizon = off + 2.2 * mpp;
  const far = ridgeFar(Math.round(w * 2.2), h, horizon + 0.2 * mpp, dpr);
  const fld = fields(Math.round(w * 1.7), h, horizon + 1.4 * mpp, dpr);
  const nf = nearFront(Math.round(w * 1.3), h * 0.42, dpr);
  const sc = 1 / dpr;
  const P = createParallax({ pixel: false, haze: '#cfdbe4', layers: [
    { img: far, depth: 0.04, y: 1, scale: sc, haze: 0.25 },
    { img: fld, depth: 0.14, y: 1, scale: sc },
    { img: dish(mpp * 2.6, dpr), depth: 0.14, wrap: 'none', x: w * 0.68, y: (horizon + 1.4 * mpp) / h, scale: sc },
    { img: station(mpp * 1.6, dpr), depth: 0.55, wrap: 'none', x: w * 0.4, y: (off + 1.2 * mpp) / h, scale: sc },
    { img: nf, depth: 1.4, y: 1.04, scale: sc, alpha: 0.95 },
  ] });
  P.horizon = horizon;
  P.names = ['연봉', '고원 들판', '전파망원경', '역사 · 육교', '가까운 앞층'];
  P.G = { far: [0, 4], stabled: [4, 4], bridge: [4, 4], near: [4, 5] };
  P.cloud = -1;
  return P;
}

/* 이음새 검사: 감싸는 층의 오른쪽 끝 열 → 왼쪽 끝 열(이어 붙는 두 열) 차이를, 그림 안쪽 이웃 열끼리의 평균 차이(무늬 자체의 거칠기)와 견줌
   ok = 이음새 ≤ 안쪽 기준 × 2 + 2 (0~255 평균) */
export function checkSeams(P) {
  const out = [];
  const colDiff = (d, w, h, x0, x1) => { let s = 0, n = 0; for (let y = 0; y < h; y++) { const a = (y * w + x0) * 4, b = (y * w + x1) * 4; if (d[a + 3] < 8 && d[b + 3] < 8) continue; s += Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]) + Math.abs(d[a + 3] - d[b + 3]); n++; } return n ? s / n / 4 : 0; };
  P.layers.forEach((L, i) => {
    if (!L || !L.img || L.wrap === 'none') return;
    const w = L.img.width, h = L.img.height, cc = document.createElement('canvas'); cc.width = w; cc.height = h;
    const cg = cc.getContext('2d'); cg.drawImage(L.img, 0, 0); const d = cg.getImageData(0, 0, w, h).data;
    const seam = colDiff(d, w, h, w - 1, 0);
    let base = 0; const xs = [0.2, 0.35, 0.5, 0.65, 0.8].map((f) => Math.floor(w * f));
    for (const x of xs) base += colDiff(d, w, h, x, x + 1);
    base /= xs.length;
    out.push({ i, name: P.names[i], depth: L.depth, seam: +seam.toFixed(1), base: +base.toFixed(1), ok: seam <= base * 2 + 2 });
  });
  return out;
}
