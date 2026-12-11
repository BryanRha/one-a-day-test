/* 왕관석 공방 — 코드 아트 (Canvas 2D · 그림 파일 없음) · 승인 시안 GA2(두꺼운 외곽선 카툰 광산) 톤
   · 보석: 원 + 굵은 어두운 외곽선(원 안쪽에 그림) + 다각형 컷 면 + 흰 하이라이트 · 작은 단계 = 매끈한 카보숑 · 큰 단계 = 면 많은 브릴리언트 컷
   · 그림이 판정 원을 꽉 채우고 밖으로 안 나감(그림 = 판정) · 왕관석 위 금관만 판정 밖 연출(원 위로 0.12r 이하)
   · 바탕: 갱도(판마다 지층 색) · 판 고르기: 광산 단면 지도 · 병: 기존 병 모양 점 그대로 + 카툰 진열함/도가니 화풍
   · 그림은 기기 픽셀 크기로 한 번 굽고(캐시) 매 장면엔 붙이기만 함 */
import { W, H, el, isBig, beats } from './sim.js?v=7542b25ec3';

/* 단계별 색(0~9) + 왕관석(10) */
export const GEM = [
  { hi: '#e2f5e4', base: '#7fb58a', dk: '#3c7350' },
  { hi: '#8df0b6', base: '#1f8a5b', dk: '#0a432c' },
  { hi: '#ffb0b0', base: '#d8434a', dk: '#7a0f1c' },
  { hi: '#ff97a6', base: '#c0223e', dk: '#560a1a' },
  { hi: '#fff3a8', base: '#e9bd2e', dk: '#8c5c06' },
  { hi: '#fff4a8', base: '#e8b923', dk: '#8f5e04' },
  { hi: '#ffffff', base: '#e6e4ee', dk: '#a6a2bd' },
  { hi: '#ffffff', base: '#e9eef6', dk: '#8d9ab0' },
  { hi: '#d4e8ff', base: '#4f8fe6', dk: '#183f8c' },
  { hi: '#86a4ff', base: '#1e3fa8', dk: '#081650' },
  { hi: '#5a6080', base: '#1a1d2c', dk: '#07080e' },
];
export const GEM_NAME = ['비취', '에메랄드', '홍옥수', '루비', '호박', '황옥', '월장석', '금강석', '아쿠아마린', '사파이어', '왕관석'];
/* 다섯 색 무리(작/큰 같은 무리) — 상극 '어긋난 결' 안내 · 시세 오른 원석 이름 */
export const GROUP_NAME = ['초록 돌', '붉은 돌', '노란 돌', '흰 돌', '푸른 돌', '왕관석'];
export const EL_COLOR = ['#2fa36a', '#d6334a', '#e8b923', '#eef1f6', '#3f72dc', '#b48cff'];
export const FIRE = ['#3ce882', '#ff4058', '#ffd23a', '#f4f7ff', '#4290ff'];
const INK = '#1b1520';

const cache = new Map();
export function clearArtCache() { cache.clear(); }

/* 색 섞기 */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function mix(a, b, t) { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }
function tone(P, b) { b = Math.max(0, Math.min(1, b)); return b < 0.2 ? mix('#0a0610', P.dk, b / 0.2) : b < 0.5 ? mix(P.dk, P.base, (b - 0.2) / 0.3) : mix(P.base, P.hi, (b - 0.5) / 0.5); }
const hsh = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* 보석 그림 하나(가운데 기준 · 반지름 R 기기 픽셀) — 둘레 여백 PAD */
const PAD = 1.04;
export function orbSprite(t, R) {
  R = Math.max(4, Math.round(R * 2) / 2);
  const key = t + '|' + R;
  let c = cache.get(key);
  if (c) return c;
  const S = Math.ceil(R * 2 * PAD) + 2;
  c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2);
  if (t === -1) paintRock(g, R);
  else if (t === 10) paintCrown(g, R);
  else if (isBig(t)) paintCut(g, R, GEM[t], t);
  else paintCab(g, R, GEM[t], t);
  cache.set(key, c);
  return c;
}
export function drawSprite(ctx, spr, x, y, r, sx = 1, sy = 1) {
  const s = spr.width, R = (s - 2) / (2 * PAD);
  const k = r / R;
  ctx.drawImage(spr, x - s * k * sx / 2, y - s * k * sy / 2 + (1 - sy) * r * 0.9, s * k * sx, s * k * sy);
}
/* 보석 + (왕관석이면) 금관 — K = 월드 1 → 기기 픽셀 */
export function gem(ctx, t, x, y, r, K, sx = 1, sy = 1) {
  drawSprite(ctx, orbSprite(t, r * K), x, y, r, sx, sy);
  if (t === 10) drawCrownTop(ctx, x, y - (sy - 1) * r * 0.2, r);
}

function circle(g, r) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); }
const lwOf = R => Math.max(1.3, R * 0.075);

/* 작은 단계: 카보숑(면 없음 · 매끈 · 큰 하이라이트) */
function paintCab(g, R, P, t) {
  const lw = lwOf(R), Ri = R - lw;
  circle(g, R); g.fillStyle = INK; g.fill();
  const gr = g.createRadialGradient(-0.28 * Ri, -0.34 * Ri, 0.02 * Ri, 0.05 * Ri, 0.08 * Ri, Ri * 1.08);
  gr.addColorStop(0, P.hi); gr.addColorStop(0.42, P.base); gr.addColorStop(1, P.dk);
  circle(g, Ri); g.fillStyle = gr; g.fill();
  g.save(); circle(g, Ri); g.clip();
  if (t === 0) {
    /* 비취: 옅은 구름 결 */
    g.fillStyle = 'rgba(240,255,240,0.18)';
    for (const [x, y, s] of [[-0.3, 0.3, 0.3], [0.35, -0.1, 0.22], [0.1, 0.55, 0.2]]) { g.beginPath(); g.ellipse(x * Ri, y * Ri, s * Ri, s * 0.6 * Ri, 0.5, 0, Math.PI * 2); g.fill(); }
  } else if (t === 2) {
    /* 홍옥수: 띠 무늬 */
    g.strokeStyle = 'rgba(255,220,180,0.22)'; g.lineWidth = Ri * 0.08;
    for (const o of [0.2, 0.5]) { g.beginPath(); g.arc(0.5 * Ri, 0.7 * Ri, Ri * (0.6 + o), Math.PI * 1.0, Math.PI * 1.55); g.stroke(); }
  } else if (t === 4) {
    /* 호박: 안에 기포 고리 */
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + 0.3, rr = Ri * (0.5 + (i % 3) * 0.05), s = Ri * (0.07 + (i % 2) * 0.03);
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr + Ri * 0.05;
      g.beginPath(); g.arc(x, y, s * 1.15, 0, Math.PI * 2); g.fillStyle = 'rgba(110,50,0,0.8)'; g.fill(); g.lineWidth = Math.max(0.5, Ri * 0.02); g.strokeStyle = 'rgba(40,16,0,0.6)'; g.stroke();
      g.beginPath(); g.arc(x - s * 0.35, y - s * 0.35, s * 0.45, 0, Math.PI * 2); g.fillStyle = 'rgba(255,236,180,0.95)'; g.fill();
    }
  } else if (t === 6) {
    /* 월장석: 푸른 빛 띠(물빛 일렁임) */
    g.save(); g.rotate(-0.45);
    const b = g.createLinearGradient(0, -0.35 * Ri, 0, 0.35 * Ri);
    b.addColorStop(0, 'rgba(130,170,255,0)'); b.addColorStop(0.35, 'rgba(170,190,240,0.4)'); b.addColorStop(0.55, 'rgba(200,180,240,0.3)'); b.addColorStop(0.7, 'rgba(190,230,250,0.25)'); b.addColorStop(1, 'rgba(130,170,255,0)');
    g.fillStyle = b; g.beginPath(); g.ellipse(0, 0.05 * Ri, Ri * 1.0, Ri * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = Ri * 0.05; g.beginPath(); g.ellipse(0, -0.06 * Ri, Ri * 0.7, Ri * 0.12, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.restore();
  } else if (t === 8) {
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.ellipse(0.1 * Ri, 0.25 * Ri, Ri * 0.7, Ri * 0.4, 0, 0, Math.PI * 2); g.fill();
  }
  /* 아래 반사광(초승달) */
  g.beginPath(); g.arc(0, 0, Ri * 0.8, Math.PI * 0.12, Math.PI * 0.78); g.lineWidth = Ri * 0.1; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.28)'; g.stroke();
  g.restore();
  /* 큰 흰 하이라이트(카툰) */
  g.save(); g.translate(-0.33 * Ri, -0.42 * Ri); g.rotate(-0.6);
  g.beginPath(); g.ellipse(0, 0, Ri * 0.3, Ri * 0.15, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.92)'; g.fill();
  g.restore();
  g.beginPath(); g.arc(0.08 * Ri, -0.62 * Ri, Ri * 0.06, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill();
}

/* 브릴리언트 컷(위에서 본 모습): 테이블 · 별 면 · 연 면 · 위 거들 면 — 빛은 왼쪽 위 */
function cutFacets(g, Ri, N, rot, fillOf, lineA) {
  const L = [-0.55, -0.83];
  const T = [], S = [], Gp = [];
  for (let i = 0; i < N; i++) {
    const a = rot + i / N * Math.PI * 2, b = a + Math.PI / N;
    T.push([Math.cos(a) * Ri * 0.47, Math.sin(a) * Ri * 0.47]);
    S.push([Math.cos(b) * Ri * 0.72, Math.sin(b) * Ri * 0.72]);
    Gp.push([Math.cos(a) * Ri * 1.02, Math.sin(a) * Ri * 1.02], [Math.cos(b) * Ri * 1.02, Math.sin(b) * Ri * 1.02]);
  }
  const facets = [];
  const dir = pts => { let x = 0, y = 0; for (const p of pts) { x += p[0]; y += p[1]; } const l = Math.hypot(x, y) || 1; return (x / l) * L[0] + (y / l) * L[1]; };
  for (let i = 0; i < N; i++) {
    const g0 = Gp[2 * i], g1 = Gp[2 * i + 1], g2 = Gp[(2 * i + 2) % (2 * N)];
    facets.push({ pts: [S[i], g0, g1], kind: 'girdle', i: i * 2 });
    facets.push({ pts: [S[i], g1, g2], kind: 'girdle', i: i * 2 + 1 });
  }
  for (let i = 0; i < N; i++) {
    facets.push({ pts: [T[i], S[(i - 1 + N) % N], Gp[2 * i]], kind: 'kite', i: i * 2 });
    facets.push({ pts: [T[i], Gp[2 * i], S[i]], kind: 'kite', i: i * 2 + 1 });
  }
  for (let i = 0; i < N; i++) facets.push({ pts: [T[i], T[(i + 1) % N], S[i]], kind: 'star', i });
  facets.push({ pts: T, kind: 'table', i: 0 });
  for (const f of facets) {
    const d = f.kind === 'table' ? 0.25 : dir(f.pts);
    g.beginPath(); g.moveTo(f.pts[0][0], f.pts[0][1]); for (let j = 1; j < f.pts.length; j++) g.lineTo(f.pts[j][0], f.pts[j][1]); g.closePath();
    g.fillStyle = fillOf(f, d); g.fill();
    g.lineWidth = Math.max(0.5, Ri * 0.022); g.strokeStyle = `rgba(14,8,24,${lineA})`; g.stroke();
  }
  return { T, S };
}
function paintCut(g, R, P, t) {
  const lw = lwOf(R), Ri = R - lw, e = el(t);
  const N = [8, 8, 9, 10, 10][e];
  circle(g, R); g.fillStyle = INK; g.fill();
  g.save(); circle(g, Ri); g.clip();
  circle(g, Ri); g.fillStyle = P.base; g.fill();
  /* 면 대비(GA_T1): 같은 연 면도 반쪽씩 밝고 어둡게 · 빛 쪽 면 두세 개는 거의 흰색 · 반대쪽은 아주 어둡게 */
  cutFacets(g, Ri, N, -Math.PI / 2 + 0.2, (f, d) => {
    let b;
    if (f.kind === 'table') b = 0.58;
    else if (f.kind === 'star') b = 0.55 + d * 0.42 + (f.i % 2 ? 0.12 : -0.1);
    else if (f.kind === 'kite') b = 0.45 + d * 0.55 + (f.i % 2 ? 0.16 : -0.16);
    else b = 0.3 + d * 0.5 + (f.i % 2 ? 0.16 : -0.14);
    if (d > 0.72 && f.kind !== 'table' && f.i % 2) return 'rgba(255,255,255,0.92)';
    return tone(P, b * 1.08 - 0.06);
  }, 0.5);
  /* 테이블 안 은은한 빛 */
  const tg = g.createRadialGradient(-0.12 * Ri, -0.15 * Ri, 0, 0, 0, Ri * 0.5);
  tg.addColorStop(0, 'rgba(255,255,255,0.28)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = tg; g.fillRect(-Ri, -Ri, 2 * Ri, 2 * Ri);
  if (t === 7) {
    /* 금강석: 무지개 불꽃 */
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + 0.2, rr = Ri * (0.55 + hsh(i) * 0.35), s = Ri * (0.1 + hsh(i + 9) * 0.08);
      g.beginPath(); g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr - s); g.lineTo(Math.cos(a) * rr + s * 0.8, Math.sin(a) * rr); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + s); g.lineTo(Math.cos(a) * rr - s * 0.8, Math.sin(a) * rr); g.closePath();
      g.fillStyle = `hsla(${(i * 67) % 360},95%,62%,0.32)`; g.fill();
    }
  }
  /* 아래쪽 어두운 그늘 → 입체감 */
  const sh = g.createLinearGradient(0, -Ri, 0, Ri); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,0,20,0.28)');
  g.fillStyle = sh; g.fillRect(-Ri, -Ri, 2 * Ri, 2 * Ri);
  /* 왼쪽 위 가장자리 흰 띠 */
  g.beginPath(); g.arc(0, 0, Ri * 0.9, Math.PI * 1.02, Math.PI * 1.42); g.lineWidth = Ri * 0.07; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.stroke();
  g.restore();
  /* 흰 반짝(면 하나 크게 + 작은 별) */
  g.save(); g.translate(-0.36 * Ri, -0.4 * Ri); g.rotate(-0.7);
  g.beginPath(); g.moveTo(-Ri * 0.2, 0); g.lineTo(0, -Ri * 0.07); g.lineTo(Ri * 0.2, 0); g.lineTo(0, Ri * 0.07); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.92)'; g.fill();
  g.restore();
  star4(g, 0.3 * Ri, -0.5 * Ri, Ri * 0.13, 'rgba(255,255,255,0.95)');
}
export function star4(g, x, y, s, col) {
  g.beginPath();
  g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s);
  g.fillStyle = col; g.fill();
}

/* 왕관석: 검은 오팔 바탕에 다섯 빛 불꽃 + 원 안쪽 금 테 */
function paintCrown(g, R) {
  const lw = lwOf(R), Rg = R - lw, Ri = Rg - R * 0.08;
  circle(g, R); g.fillStyle = INK; g.fill();
  const gg = g.createLinearGradient(-R, -R, R, R); gg.addColorStop(0, '#fff0a8'); gg.addColorStop(0.35, '#e0a93a'); gg.addColorStop(0.7, '#a36a12'); gg.addColorStop(1, '#f6d26a');
  circle(g, Rg); g.fillStyle = gg; g.fill();
  circle(g, Ri + Math.max(0.6, R * 0.012)); g.fillStyle = INK; g.fill();
  g.save(); circle(g, Ri); g.clip();
  circle(g, Ri); g.fillStyle = '#10121c'; g.fill();
  const P = GEM[10];
  cutFacets(g, Ri, 12, -Math.PI / 2, (f, d) => {
    const n = f.i + (f.kind === 'girdle' ? 0 : f.kind === 'kite' ? 40 : f.kind === 'star' ? 80 : 120);
    if (hsh(n) < 0.55) return tone(P, 0.3 + d * 0.3);
    const c = hex(FIRE[Math.floor(hsh(n + 7) * 5)]), a = 0.55 + hsh(n + 3) * 0.4;
    return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  }, 0.5);
  /* 불꽃 점(오팔 빛) */
  for (let i = 0; i < 22; i++) {
    const a = hsh(i + 200) * Math.PI * 2, rr = Ri * Math.sqrt(hsh(i + 300)) * 0.9, s = Ri * (0.05 + hsh(i + 400) * 0.07);
    g.globalCompositeOperation = 'lighter';
    const c = hex(FIRE[i % 5]);
    const fg = g.createRadialGradient(Math.cos(a) * rr, Math.sin(a) * rr, 0, Math.cos(a) * rr, Math.sin(a) * rr, s * 2);
    fg.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0.75)`); fg.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
    g.fillStyle = fg; g.fillRect(Math.cos(a) * rr - s * 2, Math.sin(a) * rr - s * 2, s * 4, s * 4);
    g.globalCompositeOperation = 'source-over';
  }
  g.beginPath(); g.arc(0, 0, Ri * 0.9, Math.PI * 1.05, Math.PI * 1.4); g.lineWidth = Ri * 0.06; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.stroke();
  g.restore();
  star4(g, -0.34 * Ri, -0.44 * Ri, Ri * 0.18, 'rgba(255,255,255,0.95)');
  star4(g, 0.38 * Ri, 0.3 * Ri, Ri * 0.1, 'rgba(255,255,255,0.8)');
}
/* 지도 보스 배지: 밀랍 봉인 편지(가운데 기준 · s = 반지름) */
export function drawLetter(c, x, y, s) {
  const w = s * 1.4, h = s * 0.95;
  c.save(); c.translate(x, y); c.rotate(-0.12);
  c.lineJoin = 'round'; c.lineWidth = Math.max(1, s * 0.07); c.strokeStyle = INK;
  c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.fillStyle = '#f6ead0'; c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(0, h * 0.12); c.lineTo(w / 2, -h / 2); c.fillStyle = '#e6d2a8'; c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-w / 2, h / 2); c.lineTo(-w * 0.12, 0); c.moveTo(w / 2, h / 2); c.lineTo(w * 0.12, 0); c.lineWidth = Math.max(0.6, s * 0.04); c.stroke();
  c.beginPath(); c.arc(0, h * 0.1, s * 0.24, 0, Math.PI * 2); const sg = c.createRadialGradient(-s * 0.06, 0, 0, 0, h * 0.1, s * 0.24); sg.addColorStop(0, '#f06a5a'); sg.addColorStop(1, '#9a1a16'); c.fillStyle = sg; c.fill(); c.lineWidth = Math.max(1, s * 0.06); c.stroke();
  c.beginPath(); c.arc(0, h * 0.1, s * 0.13, 0, Math.PI * 2); c.lineWidth = Math.max(0.5, s * 0.03); c.strokeStyle = 'rgba(80,0,0,0.6)'; c.stroke();
  c.restore();
}
/* 왕관석 위 금관 — 판정 밖 연출(원 위로 0.12r 만 나감 · 대부분 원 안에 걸침) */
export function drawCrownTop(c, x, y, r) {
  const w = r * 0.62, by = y - r * 0.8, h = r * 0.32;
  c.save();
  c.beginPath();
  c.moveTo(x - w / 2, by);
  c.lineTo(x - w / 2 - w * 0.04, by - h * 0.78);
  c.lineTo(x - w * 0.24, by - h * 0.4);
  c.lineTo(x, by - h);
  c.lineTo(x + w * 0.24, by - h * 0.4);
  c.lineTo(x + w / 2 + w * 0.04, by - h * 0.78);
  c.lineTo(x + w / 2, by);
  c.closePath();
  const gg = c.createLinearGradient(0, by - h, 0, by); gg.addColorStop(0, '#fff2a8'); gg.addColorStop(0.6, '#e8b23a'); gg.addColorStop(1, '#b07818');
  c.fillStyle = gg; c.fill();
  c.lineJoin = 'round'; c.lineWidth = Math.max(0.8, r * 0.035); c.strokeStyle = INK; c.stroke();
  for (const [px, py] of [[x - w / 2 - w * 0.04, by - h * 0.78], [x, by - h], [x + w / 2 + w * 0.04, by - h * 0.78]]) {
    c.beginPath(); c.arc(px, py, r * 0.045, 0, Math.PI * 2); c.fillStyle = '#fff4c0'; c.fill(); c.stroke();
  }
  c.beginPath(); c.arc(x, by - h * 0.36, r * 0.05, 0, Math.PI * 2); c.fillStyle = '#e8364e'; c.fill(); c.stroke();
  c.restore();
}

/* 바위(움직이지 않는 갱도 바위) — 각진 카툰 돌 · 원 안 */
function paintRock(g, R) {
  const n = 11, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.2, rr = R * (0.9 + hsh(i + 5) * 0.1); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const lw = lwOf(R);
  const path = (s) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)); g.closePath(); };
  path(1); g.fillStyle = INK; g.fill();
  const s = 1 - lw / R;
  path(s); const gr = g.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, '#a49c92'); gr.addColorStop(0.55, '#7a726a'); gr.addColorStop(1, '#4e4842'); g.fillStyle = gr; g.fill();
  g.save(); path(s); g.clip();
  /* 평평한 면 두 개(밝은 위 · 어두운 아래) */
  g.beginPath(); g.moveTo(-R, -0.1 * R); g.lineTo(-0.3 * R, -R); g.lineTo(0.5 * R, -R); g.lineTo(0.15 * R, -0.25 * R); g.lineTo(-0.55 * R, 0.1 * R); g.closePath(); g.fillStyle = 'rgba(255,250,240,0.22)'; g.fill();
  g.beginPath(); g.moveTo(0.15 * R, -0.25 * R); g.lineTo(R, 0); g.lineTo(R, R); g.lineTo(-0.2 * R, R); g.lineTo(0.05 * R, 0.35 * R); g.closePath(); g.fillStyle = 'rgba(20,14,10,0.22)'; g.fill();
  g.strokeStyle = 'rgba(27,21,32,0.55)'; g.lineWidth = Math.max(0.8, R * 0.04); g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-0.55 * R, 0.1 * R); g.lineTo(0.15 * R, -0.25 * R); g.lineTo(0.05 * R, 0.35 * R); g.moveTo(0.15 * R, -0.25 * R); g.lineTo(0.5 * R, -R); g.stroke();
  g.beginPath(); g.moveTo(-0.3 * R, 0.5 * R); g.lineTo(-0.1 * R, 0.62 * R); g.lineTo(-0.15 * R, 0.8 * R); g.stroke();
  g.restore();
}

/* 겉돌(원석을 감싼 거친 돌 껍질) — 보석 위에 덧그림 · 가운데 갈라진 틈으로 속 보석 색이 보임 */
export function drawCrust(ctx, x, y, r, tm) {
  ctx.save(); ctx.translate(x, y);
  const n = 14, out = [], win = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = r * (0.94 + hsh(i + 31) * 0.06); out.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.3, rr = r * (0.3 + hsh(i + 61) * 0.16); win.push([-0.1 * r + Math.cos(a) * rr, 0.04 * r + Math.sin(a) * rr * 0.85]); }
  const poly = P => { ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); };
  ctx.beginPath(); poly(out); poly(win.slice().reverse());
  const g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#a08c74'); g.addColorStop(0.5, '#7a6652'); g.addColorStop(1, '#4e4034');
  ctx.fillStyle = g; ctx.fill('evenodd');
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, r * 0.07); ctx.strokeStyle = INK; ctx.stroke();
  /* 돌 껍질 결 · 점 */
  ctx.save(); ctx.beginPath(); poly(out); ctx.clip();
  ctx.fillStyle = 'rgba(40,28,20,0.35)';
  for (let i = 0; i < 9; i++) { const a = hsh(i + 90) * Math.PI * 2, rr = r * (0.55 + hsh(i + 91) * 0.35); ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, r * (0.04 + hsh(i + 92) * 0.04), 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(27,21,32,0.5)'; ctx.lineWidth = Math.max(0.6, r * 0.035);
  ctx.beginPath(); ctx.moveTo(0.2 * r, -0.15 * r); ctx.lineTo(0.55 * r, -0.5 * r); ctx.lineTo(0.62 * r, -0.72 * r); ctx.moveTo(0.18 * r, 0.25 * r); ctx.lineTo(0.5 * r, 0.55 * r); ctx.stroke();
  ctx.fillStyle = 'rgba(255,245,225,0.18)'; ctx.beginPath(); ctx.ellipse(-0.35 * r, -0.55 * r, 0.38 * r, 0.16 * r, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  /* 틈 가장자리 밝은 선 + 반짝 */
  ctx.beginPath(); poly(win); ctx.lineWidth = Math.max(0.6, r * 0.035); ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.stroke();
  const sh = (Math.sin(tm * 2.1 + x * 0.05) + 1) / 2;
  star4(ctx, -0.18 * r, -0.02 * r, r * (0.08 + sh * 0.08), `rgba(255,255,255,${0.5 + sh * 0.45})`);
  ctx.restore();
}
export const drawIce = drawCrust;

/* ---------- 바탕: 갱도 (판마다 지층 색) ---------- */
export const THEMES = {
  1: { wall: ['#4a5a44', '#1e261e'], rock: ['#73885f', '#4b5b3f'], cry: ['#a8f0c4', '#2fa36a'], label: '지하 1층' },
  2: { wall: ['#6a3c34', '#261414'], rock: ['#9a5240', '#6a3428'], cry: ['#ffb0ba', '#d6334a'], label: '지하 2층' },
  3: { wall: ['#6c5630', '#261e10'], rock: ['#b08a44', '#7a5e2c'], cry: ['#fff0a0', '#e0a820'], label: '지하 3층' },
  4: { wall: ['#545a66', '#1c2028'], rock: ['#8a909c', '#5a606c'], cry: ['#ffffff', '#a8bad6'], label: '지하 4층' },
  5: { wall: ['#2c426a', '#0c1426'], rock: ['#3e5c8e', '#24385e'], cry: ['#a8e4ff', '#3a86ff'], label: '지하 5층', water: 1 },
  0: { wall: ['#5a4030', '#1e140c'], rock: ['#8a6444', '#5e422c'], cry: ['#ffe8a0', '#e8a830'], label: '공방 경매장', warm: 1 },
};

function outlinePoly(c, pts, fill, lw) {
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
  c.fillStyle = fill; c.fill(); c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
}
/* 카툰 바위 덩이(월드 단위 x, y, s) */
function rockBlob(c, X, Y, k, x, y, s, T, seed) {
  const n = 7, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + hsh(seed) * 3, rr = s * (0.75 + hsh(seed + i) * 0.3); pts.push([X(x + Math.cos(a) * rr), Y(y + Math.sin(a) * rr * 0.8)]); }
  outlinePoly(c, pts, T.rock[1], 2 * k);
  const top = pts.slice(0).map(p => [p[0], p[1]]);
  c.save(); c.beginPath(); top.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.clip();
  c.beginPath(); c.ellipse(X(x - s * 0.25), Y(y - s * 0.3), s * 0.75 * k, s * 0.45 * k, -0.3, 0, Math.PI * 2); c.fillStyle = T.rock[0]; c.fill();
  c.restore();
  c.beginPath(); top.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.lineWidth = 2 * k; c.strokeStyle = INK; c.stroke();
}
/* 수정 무리 */
function crystals(c, X, Y, k, x, y, s, T, seed, glow = true) {
  if (glow) { const gl = c.createRadialGradient(X(x), Y(y - s), 0, X(x), Y(y - s), s * 2.4 * k); gl.addColorStop(0, T.cry[1] + '66'); gl.addColorStop(1, T.cry[1] + '00'); c.fillStyle = gl; c.fillRect(X(x - s * 2.4), Y(y - s * 3.4), s * 4.8 * k, s * 4.8 * k); }
  const n = 3 + Math.floor(hsh(seed) * 2);
  for (let i = 0; i < n; i++) {
    const ang = (i - (n - 1) / 2) * 0.38 + (hsh(seed + i) - 0.5) * 0.2, h = s * (1.1 + hsh(seed + i * 3) * 1.1), w = s * 0.34;
    c.save(); c.translate(X(x + (i - (n - 1) / 2) * w * 0.9), Y(y)); c.rotate(ang);
    const pts = [[-w / 2, 0], [-w / 2, -h * 0.78], [0, -h], [w / 2, -h * 0.78], [w / 2, 0]].map(p => [p[0] * k, p[1] * k]);
    outlinePoly(c, pts, T.cry[1], 1.6 * k);
    c.beginPath(); c.moveTo(-w / 2 * k, 0); c.lineTo(-w / 2 * k, -h * 0.78 * k); c.lineTo(0, -h * k); c.lineTo(0, 0); c.closePath(); c.fillStyle = T.cry[0]; c.globalAlpha = 0.75; c.fill(); c.globalAlpha = 1;
    c.restore();
  }
}
function lantern(c, X, Y, k, x, y, chainTop) {
  c.strokeStyle = INK; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(X(x), Y(chainTop)); c.lineTo(X(x), Y(y - 12)); c.stroke();
  const gl = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), 90 * k); gl.addColorStop(0, 'rgba(255,200,110,0.55)'); gl.addColorStop(1, 'rgba(255,200,110,0)');
  c.fillStyle = gl; c.fillRect(X(x - 90), Y(y - 90), 180 * k, 180 * k);
  outlinePoly(c, [[X(x - 9), Y(y - 10)], [X(x + 9), Y(y - 10)], [X(x + 6), Y(y - 15)], [X(x - 6), Y(y - 15)]], '#3a2c22', 1.6 * k);
  outlinePoly(c, [[X(x - 8), Y(y - 10)], [X(x + 8), Y(y - 10)], [X(x + 7), Y(y + 10)], [X(x - 7), Y(y + 10)]], '#ffd27a', 1.8 * k);
  c.fillStyle = '#fff4c8'; c.beginPath(); c.ellipse(X(x), Y(y + 1), 3.2 * k, 5 * k, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.4 * k; c.beginPath(); c.moveTo(X(x), Y(y - 10)); c.lineTo(X(x), Y(y + 10)); c.stroke();
  outlinePoly(c, [[X(x - 9), Y(y + 10)], [X(x + 9), Y(y + 10)], [X(x + 7), Y(y + 14)], [X(x - 7), Y(y + 14)]], '#3a2c22', 1.6 * k);
}
function beamV(c, X, Y, k, x, y0, y1, w = 16) {
  outlinePoly(c, [[X(x - w / 2), Y(y0)], [X(x + w / 2), Y(y0)], [X(x + w / 2), Y(y1)], [X(x - w / 2), Y(y1)]], '#7a5232', 2.2 * k);
  c.fillStyle = 'rgba(255,220,170,0.18)'; c.fillRect(X(x - w / 2 + 2), Y(y0), 3 * k, (y1 - y0) * k);
  c.strokeStyle = 'rgba(40,24,12,0.5)'; c.lineWidth = 1 * k;
  for (let yy = y0 + 30; yy < y1; yy += 46) { c.beginPath(); c.moveTo(X(x - w / 2 + 4), Y(yy)); c.quadraticCurveTo(X(x), Y(yy + 6), X(x + w / 2 - 3), Y(yy + 2)); c.stroke(); }
}
function beamH(c, X, Y, k, x0, x1, y, h = 14) {
  outlinePoly(c, [[X(x0), Y(y - h / 2)], [X(x1), Y(y - h / 2)], [X(x1), Y(y + h / 2)], [X(x0), Y(y + h / 2)]], '#83593a', 2.2 * k);
  c.fillStyle = 'rgba(255,220,170,0.2)'; c.fillRect(X(x0), Y(y - h / 2 + 2), (x1 - x0) * k, 2.5 * k);
}

/* 씨앗 난수(바탕 배치용 · 매번 같은 그림) */
function srng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* 바위를 겹치지 않게 흩뿌림(격자 반복 없음) — skip(x, y) 가 참인 곳은 비움 */
function scatterRocks(c, X, Y, k, T, x0, x1, y0, y1, density, seed, skip) {
  const r = srng(seed), placed = [];
  const n = Math.round((x1 - x0) * (y1 - y0) / density);
  for (let i = 0; i < n * 3 && placed.length < n; i++) {
    const s = 12 + Math.pow(r(), 1.6) * 34, x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
    if (skip && skip(x, y, s)) continue;
    if (placed.some(p => Math.hypot(p[0] - x, p[1] - y) < (p[2] + s) * 0.85)) continue;
    placed.push([x, y, s]);
  }
  placed.sort((a, b) => b[2] - a[2]);
  for (const [x, y, s] of placed) rockBlob(c, X, Y, k, x, y, s, T, Math.floor(x * 7 + y * 13));
}
function crate(c, X, Y, k, x, y, w, h) {
  outlinePoly(c, [[X(x), Y(y)], [X(x + w), Y(y)], [X(x + w), Y(y + h)], [X(x), Y(y + h)]], '#9a6a3e', 2.2 * k);
  c.fillStyle = 'rgba(255,220,170,0.18)'; c.fillRect(X(x + 2), Y(y + 2), (w - 4) * k, 3 * k);
  c.strokeStyle = INK; c.lineWidth = 1.8 * k;
  c.beginPath(); c.moveTo(X(x), Y(y + h * 0.33)); c.lineTo(X(x + w), Y(y + h * 0.33)); c.moveTo(X(x), Y(y + h * 0.66)); c.lineTo(X(x + w), Y(y + h * 0.66)); c.stroke();
  c.lineWidth = 1.2 * k; c.strokeStyle = 'rgba(27,21,32,0.5)';
  c.beginPath(); c.moveTo(X(x + 4), Y(y + 4)); c.lineTo(X(x + w - 4), Y(y + h - 4)); c.stroke();
}
function pickaxe(c, X, Y, k, x, y, ang) {
  c.save(); c.translate(X(x), Y(y)); c.rotate(ang);
  outlinePoly(c, [[-2 * k, 0], [2 * k, 0], [2 * k, -38 * k], [-2 * k, -38 * k]], '#8a5e3a', 1.6 * k);
  c.beginPath(); c.moveTo(-16 * k, -32 * k); c.quadraticCurveTo(0, -44 * k, 16 * k, -32 * k); c.quadraticCurveTo(0, -38 * k, -16 * k, -32 * k); c.closePath();
  c.fillStyle = '#9aa0ac'; c.fill(); c.lineWidth = 1.6 * k; c.strokeStyle = INK; c.stroke();
  c.restore();
}
function glow(c, x, y, r, col) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalCompositeOperation = 'source-over'; }

/* 바탕 전체(화면 크기 · 기기 픽셀) — k = 월드 1 → 기기 픽셀 · (ox, oy) = 월드 원점 · 시안 GA2: 어두운 동굴 + 등불 빛 + 갱도 깊이 */
export function paintBackground(c, cw, ch, k, ox, oy, theme) {
  if (theme === 'map') return paintMap(c, cw, ch, k, ox, oy);
  const T = THEMES[theme] || THEMES[1];
  const X = x => ox + x * k, Y = y => oy + y * k;
  const wx0 = -ox / k, wx1 = (cw - ox) / k, wy0 = -oy / k, wy1 = (ch - oy) / k;
  /* 벽 */
  const wg = c.createRadialGradient(X(180), Y(240), 30 * k, X(180), Y(300), 560 * k);
  wg.addColorStop(0, T.wall[0]); wg.addColorStop(0.55, mix(T.wall[0], T.wall[1], 0.6)); wg.addColorStop(1, T.wall[1]);
  c.fillStyle = wg; c.fillRect(0, 0, cw, ch);
  /* 벽 바위(흩뿌림 · 판 자리 · 갱도 입구는 비움) */
  const dark = { rock: [mix(T.rock[0], T.wall[1], 0.25), mix(T.rock[1], T.wall[1], 0.35)] };
  scatterRocks(c, X, Y, k, dark, wx0 - 30, wx1 + 30, wy0 - 30, 610, 2300, 7 + theme * 31,
    (x, y, s) => (x > 30 && x < 330 && y > 196 && y < 600) || (x > 96 - s && x < 264 + s && y > 104 - s && y < 340));
  /* 먼 갱도: 세 겹 틀이 안으로 작아지며 깊이 · 안쪽 등불 */
  c.beginPath(); c.moveTo(X(112), Y(340)); c.lineTo(X(112), Y(140)); c.quadraticCurveTo(X(180), Y(96), X(248), Y(140)); c.lineTo(X(248), Y(340)); c.closePath();
  const tg = c.createRadialGradient(X(184), Y(196), 4 * k, X(184), Y(220), 120 * k); tg.addColorStop(0, '#5a4030'); tg.addColorStop(0.35, '#241a16'); tg.addColorStop(1, '#0c0808');
  c.fillStyle = tg; c.fill(); c.lineWidth = 2.4 * k; c.strokeStyle = INK; c.stroke();
  for (const [ax, bx, ty, w] of [[160, 208, 178, 5], [146, 222, 162, 7], [128, 232, 144, 10]]) {
    beamV(c, X, Y, k, ax, ty, 340, w); beamV(c, X, Y, k, bx, ty, 340, w); beamH(c, X, Y, k, ax - w, bx + w, ty, w * 0.9);
  }
  glow(c, X(184), Y(192), 46 * k, 'rgba(255,190,110,0.55)');
  lantern(c, X, Y, k, 172, 190, 172);
  /* 레일(안으로 모임) + 광차 */
  c.strokeStyle = INK; c.lineWidth = 3 * k;
  c.beginPath(); c.moveTo(X(140), Y(340)); c.lineTo(X(176), Y(206)); c.moveTo(X(222), Y(340)); c.lineTo(X(192), Y(206)); c.stroke();
  c.strokeStyle = '#9aa0ac'; c.lineWidth = 1.2 * k; c.stroke();
  for (let i = 0; i < 7; i++) { const t = i / 6, y = 206 + (340 - 206) * t * t, hw = 10 + 32 * t * t; outlinePoly(c, [[X(184 - hw), Y(y)], [X(184 + hw), Y(y)], [X(184 + hw), Y(y + 2 + 3 * t)], [X(184 - hw), Y(y + 2 + 3 * t)]], '#6a4426', 1.2 * k); }
  outlinePoly(c, [[X(196), Y(212)], [X(232), Y(212)], [X(228), Y(232)], [X(200), Y(232)]], '#5a5058', 2 * k);
  for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(X(202 + i * 5), Y(211 - (i % 2) * 3), 3.4 * k, 0, Math.PI * 2); c.fillStyle = [T.cry[1], '#8a7a6a', T.cry[0]][i % 3]; c.fill(); c.lineWidth = 1 * k; c.strokeStyle = INK; c.stroke(); }
  c.fillStyle = INK; for (const xx of [205, 223]) { c.beginPath(); c.arc(X(xx), Y(234), 3.6 * k, 0, Math.PI * 2); c.fill(); }
  /* 기둥 · 들보(화면 양옆 · PC 는 간격을 다르게) */
  for (const bx of [6, 354, -150, 520, -330, 700, -520, 880]) { if (bx < wx0 - 30 || bx > wx1 + 30) continue; beamV(c, X, Y, k, bx, wy0, 600, 20); }
  beamH(c, X, Y, k, wx0 - 10, wx1 + 10, wy0 + Math.max(8, -wy0 * 0.5 + 6), 18);
  /* 오른쪽 위: 상자 + 곡괭이 · 왼쪽: 상자 */
  crate(c, X, Y, k, 286, 168, 46, 36); pickaxe(c, X, Y, k, 330, 202, 0.35);
  crate(c, X, Y, k, -4, 196, 44, 32);
  /* 빛나는 수정 무리 */
  const cry = [[22, 300, 18], [344, 262, 16], [10, 440, 14], [352, 470, 15], [30, 560, 12], [336, 560, 12]];
  const r = srng(91 + theme);
  for (let x = wx0; x < wx1; x += 110 + r() * 80) { if (x > -30 && x < 390) continue; cry.push([x, 180 + r() * 380, 12 + r() * 8]); }
  cry.forEach(([x, y, s], i) => { glow(c, X(x), Y(y - s), s * 3.4 * k, T.cry[1] + '88'); crystals(c, X, Y, k, x, y, s, T, i * 7 + 3, false); });
  /* 등불(오른쪽 기둥 · PC 기둥) */
  lantern(c, X, Y, k, 348, 150, 124);
  for (const bx of [-150, 520, -330, 700]) if (bx > wx0 && bx < wx1) lantern(c, X, Y, k, bx + 16, 170, wy0);
  /* 바닥 */
  const fy = 598;
  if (T.water) {
    const wa = c.createLinearGradient(0, Y(fy), 0, ch); wa.addColorStop(0, '#2a6ab0'); wa.addColorStop(1, '#0c2240');
    c.fillStyle = wa; c.fillRect(0, Y(fy), cw, ch - Y(fy));
    c.strokeStyle = 'rgba(180,230,255,0.35)'; c.lineWidth = 1.4 * k;
    for (let i = 0; i < 18; i++) { const y = fy + 8 + i * 9, x = (i * 71) % 420 - 40, w = 24 + (i * 23) % 40; c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(x + w), Y(y)); c.stroke(); }
  } else {
    const fl = c.createLinearGradient(0, Y(fy), 0, ch); fl.addColorStop(0, '#6e5038'); fl.addColorStop(1, '#2a1c12');
    c.fillStyle = fl; c.fillRect(0, Y(fy), cw, ch - Y(fy));
    const pr = srng(55 + theme);
    for (let i = 0; i < 60; i++) { const x = wx0 + pr() * (wx1 - wx0), y = fy + 6 + pr() * Math.max(20, wy1 - fy); c.beginPath(); c.ellipse(X(x), Y(y), (2 + pr() * 4) * k, (1.4 + pr() * 2) * k, 0, 0, Math.PI * 2); c.fillStyle = pr() < 0.5 ? '#4a3626' : '#8a6a4a'; c.fill(); }
  }
  c.strokeStyle = INK; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(0, Y(fy)); c.lineTo(cw, Y(fy)); c.stroke();
  /* 앞쪽 상자 · 바위 · 수정 */
  if (!T.water) { crate(c, X, Y, k, 300, 616, 54, 42); crate(c, X, Y, k, -34, 632, 50, 38); }
  scatterRocks(c, X, Y, k, T, wx0 - 20, wx1 + 20, 612, Math.max(660, wy1 + 20), 1600, 300 + theme, (x, y) => x > 70 && x < 290 && y < 650);
  crystals(c, X, Y, k, 344, 616, 13, T, 31); crystals(c, X, Y, k, 12, 664, 11, T, 37);
  /* 등불 빛 · 가장자리 어둡게 */
  glow(c, X(342), Y(160), 120 * k, 'rgba(255,190,100,0.22)');
  const vg = c.createRadialGradient(cw / 2, ch * 0.45, Math.min(cw, ch) * 0.34, cw / 2, ch * 0.5, Math.max(cw, ch) * 0.78);
  vg.addColorStop(0, 'rgba(6,4,10,0)'); vg.addColorStop(1, 'rgba(6,4,10,0.6)');
  c.fillStyle = vg; c.fillRect(0, 0, cw, ch);
}

/* ---------- 판 고르기: 광산 단면 지도 (지상 공방 → 지하 1~5층) ---------- */
export const MAP = {
  ground: 150,
  band: [[150, 248], [248, 346], [346, 444], [444, 542], [542, 760]],
  node: [[118, 202], [244, 298], [118, 394], [244, 490], [180, 590]],
  door: [278, 146],
};
const STRATA = [THEMES[1], THEMES[2], THEMES[3], THEMES[4], THEMES[5]];
function paintMap(c, cw, ch, k, ox, oy) {
  const X = x => ox + x * k, Y = y => oy + y * k;
  const wx0 = -ox / k, wx1 = (cw - ox) / k, wy0 = -oy / k;
  /* 하늘 */
  const sky = c.createLinearGradient(0, 0, 0, Y(MAP.ground));
  sky.addColorStop(0, '#2b4a86'); sky.addColorStop(0.6, '#5b8ed0'); sky.addColorStop(1, '#a8d4f0');
  c.fillStyle = sky; c.fillRect(0, 0, cw, Y(MAP.ground) + 2);
  c.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y, w] of [[40, 30, 46], [300, 20, 56], [-140, 50, 60], [520, 40, 60], [170, 8, 40]]) { c.beginPath(); c.ellipse(X(x), Y(y), w * k / 2, 8 * k, 0, 0, Math.PI * 2); c.ellipse(X(x + w * 0.15), Y(y - 6), w * k / 3.4, 8 * k, 0, 0, Math.PI * 2); c.fill(); }
  /* 먼 숲 */
  for (let x = Math.floor(wx0 / 22) * 22 - 22; x < wx1 + 22; x += 22) {
    const h = 30 + hsh(x) * 26, bx = x + hsh(x + 1) * 8, by = MAP.ground - 4;
    outlinePoly(c, [[X(bx - 12), Y(by)], [X(bx), Y(by - h)], [X(bx + 12), Y(by)]], hsh(x + 2) < 0.5 ? '#2e6a48' : '#3a7a52', 1.6 * k);
  }
  /* 지상 공방(오른쪽) */
  const wk = (x0, y0) => {
    outlinePoly(c, [[X(x0), Y(y0)], [X(x0 + 92), Y(y0)], [X(x0 + 92), Y(y0 - 44)], [X(x0), Y(y0 - 44)]], '#8a5e3a', 2.2 * k);
    c.strokeStyle = 'rgba(40,20,8,0.5)'; c.lineWidth = 1 * k;
    for (let yy = y0 - 36; yy < y0; yy += 8) { c.beginPath(); c.moveTo(X(x0 + 2), Y(yy)); c.lineTo(X(x0 + 90), Y(yy)); c.stroke(); }
    outlinePoly(c, [[X(x0 - 10), Y(y0 - 42)], [X(x0 + 46), Y(y0 - 74)], [X(x0 + 102), Y(y0 - 42)]], '#b04a32', 2.4 * k);
    outlinePoly(c, [[X(x0 + 60), Y(y0 - 64)], [X(x0 + 72), Y(y0 - 64)], [X(x0 + 72), Y(y0 - 86)], [X(x0 + 60), Y(y0 - 86)]], '#6a6a72', 2 * k);
    for (const wx of [x0 + 10, x0 + 58]) { outlinePoly(c, [[X(wx), Y(y0 - 32)], [X(wx + 18), Y(y0 - 32)], [X(wx + 18), Y(y0 - 16)], [X(wx), Y(y0 - 16)]], '#ffd27a', 1.8 * k); }
    outlinePoly(c, [[X(x0 + 34), Y(y0)], [X(x0 + 52), Y(y0)], [X(x0 + 52), Y(y0 - 24)], [X(x0 + 34), Y(y0 - 24)]], '#2a1a12', 1.8 * k);
    /* 도르래 기중기 */
    beamV(c, X, Y, k, x0 - 18, y0 - 70, y0, 6); beamH(c, X, Y, k, x0 - 24, x0 + 6, y0 - 70, 6);
  };
  wk(232, MAP.ground);
  /* 지층 */
  const bandY = i => MAP.band[i][0];
  const edge = (y, seed) => { const pts = []; for (let px = -20; px <= cw + 20; px += 10 * k) { const x = (px - ox) / k; pts.push([px, Y(y + 4 * Math.sin(x * 0.05 + seed) + 3 * Math.sin(x * 0.13 + seed * 2))]); } return pts; };
  for (let i = 0; i < 5; i++) {
    const T = STRATA[i], y0 = bandY(i), y1 = i < 4 ? bandY(i + 1) : Math.max(760, (ch - oy) / k + 10);
    const top = edge(y0, i * 1.7);
    c.beginPath(); c.moveTo(top[0][0], top[0][1]); for (const p of top) c.lineTo(p[0], p[1]); c.lineTo(cw + 20, Y(y1 + 6)); c.lineTo(-20, Y(y1 + 6)); c.closePath();
    const bg = c.createLinearGradient(0, Y(y0), 0, Y(Math.min(y1, y0 + 120)));
    bg.addColorStop(0, T.rock[0]); bg.addColorStop(1, T.rock[1]);
    c.fillStyle = bg; c.fill();
    /* 지층 결(가로 물결 줄) · 자갈 점 */
    c.save(); c.beginPath(); c.moveTo(top[0][0], top[0][1]); for (const p of top) c.lineTo(p[0], p[1]); c.lineTo(cw + 20, Y(y1 + 6)); c.lineTo(-20, Y(y1 + 6)); c.closePath(); c.clip();
    c.strokeStyle = 'rgba(20,10,6,0.22)'; c.lineWidth = 1.6 * k;
    for (let yy = y0 + 22; yy < Math.min(y1, y0 + 110); yy += 24) { c.beginPath(); for (let px = -20; px <= cw + 20; px += 12 * k) { const x = (px - ox) / k; const py = Y(yy + 3 * Math.sin(x * 0.04 + yy) + 2 * Math.sin(x * 0.11 + i)); if (px === -20) c.moveTo(px, py); else c.lineTo(px, py); } c.stroke(); }
    c.fillStyle = 'rgba(255,240,210,0.14)';
    for (let j = 0; j < 40; j++) { const x = wx0 + hsh(i * 100 + j) * (wx1 - wx0), y = y0 + 8 + hsh(i * 200 + j) * Math.min(88, y1 - y0 - 10); c.beginPath(); c.ellipse(X(x), Y(y), (1.5 + hsh(j) * 2.5) * k, (1 + hsh(j + 1) * 1.5) * k, 0, 0, Math.PI * 2); c.fill(); }
    c.restore();
    /* 지층 안 바위 · 수정 */
    for (let j = 0; j < 14; j++) {
      const x = wx0 + (j + hsh(i * 10 + j) * 0.8) * (wx1 - wx0) / 14, y = y0 + 18 + hsh(i * 20 + j) * Math.min(72, y1 - y0 - 30);
      if (x > 60 && x < 320 && Math.abs(y - MAP.node[i][1]) < 44) continue;
      if (hsh(i * 30 + j) < 0.45) rockBlob(c, X, Y, k, x, y, 11 + hsh(j + i) * 12, { rock: [T.rock[0], T.wall[0]] }, i * 50 + j);
      else crystals(c, X, Y, k, x, y + 16, 10 + hsh(j) * 6, T, i * 70 + j, i === 4);
    }
    /* 사다리 · 비계 · 큰 수정(시안 GA_M1 디테일) */
    if (i < 4) {
      const lx = i % 2 ? 334 : 34, ly0 = y0 + 34, ly1 = Math.min(y1, y0 + 98);
      for (const sx of [-7, 7]) { c.beginPath(); c.moveTo(X(lx + sx), Y(ly0)); c.lineTo(X(lx + sx), Y(ly1)); c.lineWidth = 4.4 * k; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.4 * k; c.strokeStyle = '#a07040'; c.stroke(); }
      for (let yy = ly0 + 8; yy < ly1; yy += 10) { c.beginPath(); c.moveTo(X(lx - 7), Y(yy)); c.lineTo(X(lx + 7), Y(yy)); c.lineWidth = 3.6 * k; c.strokeStyle = INK; c.stroke(); c.lineWidth = 1.8 * k; c.strokeStyle = '#a07040'; c.stroke(); }
      const bx = i % 2 ? 40 : 318, by = y0 + 92;
      glow(c, X(bx), Y(by - 16), 46 * k, T.cry[1] + '77');
      crystals(c, X, Y, k, bx, by, 20, T, i * 13 + 5, false);
    }
    /* 굴 입구 */
    const cx = i % 2 ? 292 : 74, cy = y0 + 70;
    c.fillStyle = 'rgba(10,6,4,0.55)'; c.beginPath(); c.moveTo(X(cx - 18), Y(cy + 22)); c.lineTo(X(cx - 18), Y(cy)); c.quadraticCurveTo(X(cx), Y(cy - 20), X(cx + 18), Y(cy)); c.lineTo(X(cx + 18), Y(cy + 22)); c.closePath(); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2 * k; c.stroke();
    c.beginPath(); c.moveTo(top[0][0], top[0][1]); for (const p of top) c.lineTo(p[0], p[1]); c.lineWidth = 2.4 * k; c.strokeStyle = INK; c.stroke();
  }
  /* 풀 띠(물결 끝 + 먹 선) */
  const gl = []; for (let px = -20; px <= cw + 20; px += 6 * k) { const x = (px - ox) / k; gl.push([px, Y(MAP.ground + 6 + 3 * Math.sin(x * 0.3) + 2 * Math.sin(x * 0.07))]); }
  c.beginPath(); c.moveTo(-20, Y(MAP.ground - 8)); c.lineTo(cw + 20, Y(MAP.ground - 8)); for (let i = gl.length - 1; i >= 0; i--) c.lineTo(gl[i][0], gl[i][1]); c.closePath();
  c.fillStyle = '#5aa03a'; c.fill(); c.lineWidth = 2.2 * k; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#8ad05a'; c.fillRect(0, Y(MAP.ground - 8), cw, 3 * k);
  /* 지하 5층: 물 웅덩이 · 폭포 */
  const wy = MAP.band[4][0] + 92;
  const wa = c.createLinearGradient(0, Y(wy), 0, ch); wa.addColorStop(0, '#3a8ad8'); wa.addColorStop(1, '#0c2a52');
  c.fillStyle = wa; c.fillRect(0, Y(wy), cw, ch - Y(wy));
  c.strokeStyle = 'rgba(200,240,255,0.45)'; c.lineWidth = 1.4 * k;
  for (let i = 0; i < 16; i++) { const y = wy + 8 + i * 9, x = (i * 67) % 420 - 40, w = 20 + (i * 19) % 40; c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(x + w), Y(y)); c.stroke(); }
  for (const fx of [40, 330]) { const fg = c.createLinearGradient(0, Y(MAP.band[4][0] + 10), 0, Y(wy)); fg.addColorStop(0, 'rgba(160,220,255,0.2)'); fg.addColorStop(1, 'rgba(200,240,255,0.75)'); c.fillStyle = fg; c.fillRect(X(fx - 8), Y(MAP.band[4][0] + 10), 16 * k, (wy - MAP.band[4][0] - 10) * k); }
  c.strokeStyle = INK; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(0, Y(wy)); c.lineTo(cw, Y(wy)); c.stroke();
  /* 보스 받침 돌 */
  const [bx, by] = MAP.node[4];
  outlinePoly(c, [[X(bx - 50), Y(by + 26)], [X(bx - 40), Y(by + 14)], [X(bx + 40), Y(by + 14)], [X(bx + 50), Y(by + 26)], [X(bx + 40), Y(by + 34)], [X(bx - 40), Y(by + 34)]], '#3a4a64', 2.2 * k);
  /* 레일(공방 문 → 판 1 → … → 보스) */
  const pts = [MAP.door, ...MAP.node];
  const path = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    for (let s = 0; s <= 20; s++) { const t = s / 20, e = t * t * (3 - 2 * t); path.push([x1 + (x2 - x1) * e, y1 + (y2 - y1) * t]); }
  }
  const stroke = (off, col, w) => { c.beginPath(); path.forEach((p, i) => i ? c.lineTo(X(p[0] + off), Y(p[1])) : c.moveTo(X(p[0] + off), Y(p[1]))); c.strokeStyle = col; c.lineWidth = w * k; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  /* 침목 */
  for (let i = 0; i < path.length - 1; i += 2) {
    const [x1, y1] = path[i], [x2, y2] = path[i + 1]; const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, l = 9;
    c.beginPath(); c.moveTo(X(mx - Math.cos(a) * l), Y(my - Math.sin(a) * l)); c.lineTo(X(mx + Math.cos(a) * l), Y(my + Math.sin(a) * l)); c.strokeStyle = INK; c.lineWidth = 5 * k; c.stroke();
    c.strokeStyle = '#8a5e3a'; c.lineWidth = 3 * k; c.stroke();
  }
  stroke(-5, INK, 3.6); stroke(5, INK, 3.6); stroke(-5, '#b8bcc6', 1.6); stroke(5, '#b8bcc6', 1.6);
  /* 판 옆 등불 */
  for (let i = 0; i < 4; i++) { const [x, y] = MAP.node[i]; lantern(c, X, Y, k, i % 2 ? x + 44 : x - 44, y - 14, y - 40); }
  void W; void H; void wy0;
}

/* ---------- 병: 카툰 진열함 · 도가니 (병 모양 점 그대로 · 안쪽 경계 = 판정) ---------- */
const JAR_STYLE = {
  brass: { wall: ['#7a5418', '#f2c86a', '#c08a34', '#b07c2a', '#f6d27a', '#6a4612'], foot: '#8a5e1e', inside: ['#2c2832', '#1a1820'] },
  iron: { wall: ['#2a2c32', '#7a7e8a', '#4a4d56', '#454850', '#868a96', '#26282e'], foot: '#34363c', inside: ['#2a2a30', '#18181d'] },
  copper: { wall: ['#6a3016', '#f0a070', '#b8603a', '#a85630', '#f4b080', '#5a2810'], foot: '#7a3a1c', inside: ['#2c2630', '#1a161e'] },
};
const STYLE_OF = { wide: 'brass', bowl: 'iron', funnel: 'copper', ledge: 'brass', divider: 'brass' };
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

/* 뒷벽 · 받침(보석 뒤) — 월드 좌표로 그림 */
export function paintJarBack(c, jar, extra) {
  const P = jar.poly, S = JAR_STYLE[STYLE_OF[jar.id] || 'brass'];
  c.beginPath(); c.ellipse(180, jar.bottom + 22, 150, 13, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(8,4,8,0.45)'; c.fill();
  /* 받침 */
  let minx = 999, maxx = 0; for (const p of P) if (p[1] > jar.bottom - 12) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); }
  const fx0 = Math.max(60, minx - 4), fx1 = Math.min(300, maxx + 4), fy = jar.bottom + 6;
  c.beginPath(); c.moveTo(fx0 - 6, fy); c.lineTo(fx1 + 6, fy); c.lineTo(fx1 - 4, fy + 18); c.lineTo(fx0 + 4, fy + 18); c.closePath();
  c.fillStyle = S.foot; c.fill(); c.lineWidth = 2.4; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
  c.fillStyle = 'rgba(255,240,200,0.22)'; c.fillRect(fx0, fy + 3, fx1 - fx0, 2.5);
  /* 안쪽 */
  pathPoly(c, P, true);
  const bg = c.createRadialGradient(180, jar.top + 60, 20, 180, (jar.top + jar.bottom) / 2, (jar.bottom - jar.top) * 0.75);
  bg.addColorStop(0, mix(S.inside[0], '#ffffff', 0.08)); bg.addColorStop(0.6, S.inside[0]); bg.addColorStop(1, S.inside[1]);
  c.fillStyle = bg; c.fill();
  c.save(); pathPoly(c, P, true); c.clip();
  pathPoly(c, P, true); c.lineWidth = 30; c.strokeStyle = 'rgba(0,0,0,0.3)'; c.stroke();
  /* 유리/쇠 윤기 세로 띠 */
  const hl = c.createLinearGradient(40, 0, 320, 0);
  hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.12, 'rgba(255,255,255,0.07)'); hl.addColorStop(0.2, 'rgba(255,255,255,0)'); hl.addColorStop(0.85, 'rgba(255,255,255,0)'); hl.addColorStop(0.9, 'rgba(255,255,255,0.05)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hl; c.fillRect(0, 0, W, H);
  c.restore();
  /* 입구 뒤 테 */
  c.beginPath(); c.ellipse(180, jar.top + 1, (jar.mouthR - jar.mouthL) / 2 + 5, 8, 0, Math.PI, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 2.6; c.strokeStyle = S.wall[2]; c.stroke();
  void extra;
}
/* 벽 두께 · 입구 테 · 손잡이 · 칸막이(보석 위) */
export function paintJarFront(c, jar, extra) {
  const P = jar.poly, T = 12, S = JAR_STYLE[STYLE_OF[jar.id] || 'brass'];
  const O = offsetPoly(P, -T);
  const mid = Math.floor(P.length / 4);
  const outward = Math.abs(O[mid][0] - 180) > Math.abs(P[mid][0] - 180);
  const OO = outward ? O : offsetPoly(P, T);
  /* 도가니 손잡이(벽 뒤로 먼저) */
  if (STYLE_OF[jar.id] === 'iron') {
    for (const s of [-1, 1]) {
      const x = s < 0 ? jar.mouthL - 6 : jar.mouthR + 6, y = jar.top + 34;
      c.beginPath(); c.arc(x + s * 6, y, 13, -Math.PI / 2, Math.PI / 2, s < 0); c.lineWidth = 10; c.strokeStyle = INK; c.stroke();
      c.lineWidth = 5; c.strokeStyle = S.wall[2]; c.stroke();
    }
  }
  c.beginPath();
  c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
  for (let i = OO.length - 1; i >= 0; i--) c.lineTo(OO[i][0], OO[i][1]);
  c.closePath();
  const g = c.createLinearGradient(14, 0, 346, 0);
  g.addColorStop(0, S.wall[0]); g.addColorStop(0.07, S.wall[1]); g.addColorStop(0.15, S.wall[2]); g.addColorStop(0.85, S.wall[3]); g.addColorStop(0.93, S.wall[4]); g.addColorStop(1, S.wall[5]);
  c.fillStyle = g; c.fill();
  /* 벽 질감: 바깥쪽 그늘 띠 · 안쪽 밝은 띠 · 두드린 자국 */
  c.save(); c.clip();
  pathPoly(c, OO, false); c.lineWidth = 8; c.strokeStyle = 'rgba(20,10,0,0.35)'; c.stroke();
  pathPoly(c, P, false); c.lineWidth = 5; c.strokeStyle = 'rgba(255,245,210,0.18)'; c.stroke();
  for (let i = 2; i < P.length - 2; i += 2) { const q = OO[i], p = P[i], t = 0.3 + hsh(i) * 0.4; c.beginPath(); c.ellipse(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 1.6, 1.1, 0, 0, Math.PI * 2); c.fillStyle = hsh(i + 3) < 0.5 ? 'rgba(30,16,0,0.3)' : 'rgba(255,240,200,0.22)'; c.fill(); }
  c.restore();
  c.lineJoin = 'round';
  pathPoly(c, OO, false); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  pathPoly(c, P, false); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
  /* 윤기 */
  const mid2 = OO.map((p, i) => [(p[0] * 0.6 + P[i][0] * 0.4), (p[1] * 0.6 + P[i][1] * 0.4)]);
  const half = Math.floor(mid2.length / 2);
  c.strokeStyle = 'rgba(255,250,230,0.6)'; c.lineWidth = 2.2; c.lineCap = 'round';
  c.beginPath(); for (let i = 4; i < half * 0.7; i++) { const p = mid2[i]; if (i === 4) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); } c.stroke();
  /* 리벳 */
  c.fillStyle = 'rgba(255,240,200,0.55)';
  for (let i = 6; i < P.length - 6; i += 7) { const p = mid2[i]; c.beginPath(); c.arc(p[0], p[1], 1.3, 0, Math.PI * 2); c.fill(); }
  /* 입구 테 양끝 */
  for (const [x, s] of [[jar.mouthL, -1], [jar.mouthR, 1]]) {
    c.beginPath(); c.ellipse(x + s * T * 0.5, jar.top + 1, T * 0.95, 5.5, 0, 0, Math.PI * 2);
    const rg = c.createLinearGradient(0, jar.top - 5, 0, jar.top + 6); rg.addColorStop(0, S.wall[4]); rg.addColorStop(1, S.wall[0]);
    c.fillStyle = rg; c.fill(); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
  }
  /* 칸막이 */
  for (const s of extra || []) {
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(s.ax, s.ay); c.lineTo(s.bx, s.by); c.lineWidth = s.r * 2 + 4; c.strokeStyle = INK; c.stroke();
    c.lineWidth = s.r * 2; c.strokeStyle = S.wall[2]; c.stroke();
    c.lineWidth = s.r * 0.6; c.strokeStyle = 'rgba(255,245,220,0.55)'; c.beginPath(); c.moveTo(s.ax - s.r * 0.35, s.ay); c.lineTo(s.bx - s.r * 0.35, s.by + 2); c.stroke();
  }
}

/* 어긋난 결 고리(HUD) — 다섯 색 원석이 고리 · 화살표 = 세게 부딪히면 쪼개는 방향 · 글자 없음 · cur = 지금 원석 단계
   hi = 방금 쪼갠 색(그 화살표를 하얗게 굵게 · 고리 전체가 잠깐 커짐 — 쪼개짐 원인이 고리에서도 보이게) */
export function drawCycle(c, cx, cy, R, cur, tm, K, hi = -1) {
  const pos = i => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; };
  c.save();
  if (hi >= 0) { const z = 1.08 + Math.sin(tm * 14) * 0.02; c.translate(cx, cy); c.scale(z, z); c.translate(-cx, -cy); }
  c.beginPath(); c.arc(cx, cy, R + Math.min(12, R * 0.55), 0, Math.PI * 2); c.fillStyle = hi >= 0 ? 'rgba(60,30,20,0.8)' : 'rgba(20,14,22,0.55)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.stroke();
  const ce = cur == null || cur >= 10 ? -1 : el(cur);
  for (let i = 0; i < 5; i++) {
    const j = beats(i);
    const [x1, y1] = pos(i), [x2, y2] = pos(j);
    const flash = i === hi, on = i === ce || flash;
    const ax = x1 + (x2 - x1) * 0.24, ay = y1 + (y2 - y1) * 0.24, bx = x1 + (x2 - x1) * 0.7, by = y1 + (y2 - y1) * 0.7;
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by);
    const col = flash ? '#ffffff' : on ? '#ffd27a' : 'rgba(255,240,220,0.6)';
    const lk = Math.max(1, R / 15);
    c.lineWidth = (flash ? 3 : on ? 2.4 : 1.5) * lk; c.strokeStyle = col; c.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1), s = (flash ? 5.5 : on ? 4.8 : 3.8) * lk;
    c.beginPath(); c.moveTo(bx + Math.cos(a) * s, by + Math.sin(a) * s); c.lineTo(bx + Math.cos(a + 2.5) * s, by + Math.sin(a + 2.5) * s); c.lineTo(bx + Math.cos(a - 2.5) * s, by + Math.sin(a - 2.5) * s); c.closePath(); c.fillStyle = flash ? '#ffffff' : on ? '#ffd27a' : 'rgba(255,240,220,0.7)'; c.fill();
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = pos(i), on = hi >= 0 ? i === hi : i === ce, tgt = hi >= 0 ? i === beats(hi) : ce >= 0 && i === beats(ce);
    const rr = R * (on ? 0.46 + Math.sin(tm * 4) * 0.02 : 0.38);
    if (on || tgt) { c.beginPath(); c.arc(x, y, rr + 2.4, 0, Math.PI * 2); c.lineWidth = 1.6; c.strokeStyle = on ? '#fff3d0' : `rgba(255,190,120,${0.6 + 0.4 * Math.sin(tm * 6)})`; c.stroke(); }
    /* 판에 떨어지는 작은 돌 + 큰 돌을 묶어(표 그림 = 판 그림) */
    const q = rr * 0.8; drawSprite(c, orbSprite(i * 2 + 1, q * K), x + q * 0.6, y, q); drawSprite(c, orbSprite(i * 2, q * K), x - q * 0.6, y, q);
  }
  c.restore();
}

/* 금(쪼개질 돌 표시 · 쪼개진 순간) — 위쪽 한 점에서 갈라져 나가는 들쭉날쭉한 금 세 줄 · 원 안에만 그림(그림 = 판정) · seed 로 모양 고정 */
export function drawCracks(c, x, y, r, a, seed = 1) {
  if (a <= 0 || r < 3) return;
  c.save(); c.globalAlpha = Math.min(1, a); c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, r * 0.96, 0, Math.PI * 2); c.clip();
  const sx = x + (hsh(seed) - 0.5) * r * 0.3, sy = y - r * 0.45;
  const path = new Path2D();
  for (let i = 0; i < 3; i++) {
    let ang = Math.PI / 2 + (i - 1) * 0.85 + (hsh(seed * 3 + i) - 0.5) * 0.4, px = sx, py = sy;
    path.moveTo(px, py);
    for (let j = 1; j <= 4; j++) {
      ang += (hsh(seed * 7 + i * 5 + j) - 0.5) * 0.9;
      const st = r * (0.22 + hsh(seed * 11 + i * 3 + j) * 0.1);
      px += Math.cos(ang) * st; py += Math.sin(ang) * st;
      path.lineTo(px, py);
      if (j === 2 && i !== 1) { const bx = px + Math.cos(ang + (i ? 1 : -1) * 0.9) * r * 0.22, by = py + Math.sin(ang + (i ? 1 : -1) * 0.9) * r * 0.22; path.lineTo(bx, by); path.moveTo(px, py); }
    }
  }
  c.lineWidth = Math.max(1.6, r * 0.11); c.strokeStyle = INK; c.stroke(path);
  c.lineWidth = Math.max(0.7, r * 0.045); c.strokeStyle = '#fff4e2'; c.stroke(path);
  c.restore();
}

/* 지도 판 단추 · HUD 바깥에서 쓰는 작은 그림: 4각 반짝 별(월드 단위) */
export function sparkle(c, x, y, s, a) {
  c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter';
  const gl = c.createRadialGradient(x, y, 0, x, y, s * 1.6); gl.addColorStop(0, 'rgba(255,255,255,0.6)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gl; c.fillRect(x - s * 1.6, y - s * 1.6, s * 3.2, s * 3.2);
  c.globalCompositeOperation = 'source-over';
  star4(c, x, y, s, '#ffffff');
  c.restore();
}

/* 쪼개기표 가로 줄(12-09 대표 '쪼개기표가 넘 작다' · '표 색이랑 실제 원석 색이 다른데?'):
   기운마다 판에 실제로 떨어지는 작은 돌(2e) + 큰 돌(2e+1)을 한 묶음으로 · 다섯 묶음을 쪼개는 차례대로 · 맨 끝 → 맨 앞은 아래 선으로 돌아옴
   cur = 손에 든 원석(그 화살표 · 상대 강조) · hiE = 방금 쪼갠 기운(흰 화살표) · pair = 이번 판 의뢰 쌍 { e, tag }
   chainLog: 마지막으로 그린 원석 그림 자리(화면 검사 '표 그림 = 판 그림'용) */
export const CHAIN = [0, 2, 4, 1, 3];
export const chainLog = [];
export function drawChain(c, x, y, w, h, o = {}) {
  const { cur = null, hiE = -1, pair = null, tm = 0, K = 1, label = true, ir = 13.5 } = o;
  const ce = cur == null || cur >= 10 ? -1 : el(cur);
  const fe = hiE >= 0 ? hiE : ce;
  chainLog.length = 0;
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, 10); c.fillStyle = 'rgba(22,15,24,0.78)'; c.fill();
  c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,214,150,0.6)'; c.stroke();
  const iy = label ? y + h * 0.53 : y + h * 0.45, d = ir * 0.66, half = d + ir;
  if (label) {
    c.font = `800 ${Math.max(8.5, h * 0.15)}px P, "Apple SD Gothic Neo", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffe08a'; c.fillText('쪼개기표 · 화살표 쪽 돌을 쪼개요', x + w / 2, y + h * 0.12);
  }
  const pad = half + 8, xs = CHAIN.map((_, i) => x + pad + i * (w - 2 * pad) / 4);
  const arrowCol = e => (e === hiE ? '#ffffff' : e === ce ? '#ffd27a' : pair && e === pair.e ? '#ff9a6a' : 'rgba(255,240,220,0.78)');
  const head = (bx, by, dir, s, col) => { c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - dir * s * 1.3, by - s); c.lineTo(bx - dir * s * 1.3, by + s); c.closePath(); c.fillStyle = col; c.fill(); };
  for (let i = 0; i < 5; i++) {
    const e = CHAIN[i], strong = e === hiE || e === ce || (pair && e === pair.e), col = arrowCol(e), s = strong ? 6 : 5;
    c.lineWidth = e === hiE ? 3.4 : strong ? 2.8 : 2; c.strokeStyle = col;
    if (i < 4) {
      const ax = xs[i] + half + 3, bx = xs[i + 1] - half - 3;
      c.beginPath(); c.moveTo(ax, iy); c.lineTo(bx - s, iy); c.stroke(); head(bx, iy, 1, s, col);
      if (pair && e === pair.e && label && pair.tag) {
        const mx = (ax + bx) / 2, ty = iy + 12;
        c.font = '800 8px P, "Apple SD Gothic Neo", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const tw = c.measureText(pair.tag).width + 8;
        c.beginPath(); c.roundRect(mx - tw / 2, ty - 5.5, tw, 11, 5.5); c.fillStyle = '#ff9a6a'; c.fill();
        c.fillStyle = '#2a1408'; c.fillText(pair.tag, mx, ty + 0.5);
      }
    } else {
      /* 맨 끝 → 맨 앞: 아래로 돌아오는 선 */
      const ry = Math.min(y + h - 5, iy + ir + 9), x0 = xs[4], x1 = xs[0];
      c.beginPath(); c.moveTo(x0, iy + ir + 2); c.lineTo(x0, ry); c.lineTo(x1, ry); c.lineTo(x1, iy + ir + 2 + s * 1.3); c.stroke();
      c.beginPath(); c.moveTo(x1, iy + ir + 2); c.lineTo(x1 - s, iy + ir + 2 + s * 1.3); c.lineTo(x1 + s, iy + ir + 2 + s * 1.3); c.closePath(); c.fillStyle = col; c.fill();
    }
  }
  for (let i = 0; i < 5; i++) {
    const e = CHAIN[i], on = e === fe, tgt = fe >= 0 && e === beats(fe);
    if (on || tgt) { c.beginPath(); c.roundRect(xs[i] - half - 3, iy - ir - 3, (half + 3) * 2, (ir + 3) * 2, ir + 3); c.lineWidth = 2; c.strokeStyle = on ? '#fff3d0' : `rgba(255,170,100,${0.6 + 0.4 * Math.sin(tm * 6)})`; c.stroke(); }
    /* 판과 같은 그림 함수(orbSprite) · 같은 단계 번호 */
    for (const [t, dx] of [[e * 2 + 1, d], [e * 2, -d]]) {
      drawSprite(c, orbSprite(t, ir * K), xs[i] + dx, iy, ir);
      chainLog.push({ t, x: xs[i] + dx, y: iy, r: ir });
    }
  }
  c.restore();
}
