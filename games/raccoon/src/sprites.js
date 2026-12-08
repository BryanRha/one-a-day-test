/* 캐릭터 — 위에서 본 부위별 벡터(몸통 · 머리 · 눈 가면 · 귀 · 다리 4 · 줄무늬 꼬리 …)를 동작 프레임마다 그려 시트로 굽는다(init · 꾸미기 바꿀 때 한 번)
   프레임마다는 시트에서 한 칸을 바라보는 방향으로 돌려 찍기만(drawImage 1번). 모든 캐릭터는 +x(오른쪽)를 바라보게 그림
   크기는 세계 u — 시트 한 칸 CELL u × CELL u, 굽는 배율 PX(픽셀/u) */
const CELL0 = 150, PX = 1.15;

/* 꾸미기(그림만 · 능력치 없음) */
export const LOOKS = {
  burlap: { fur: '#8b8f98', fur2: '#6c707a', belly: '#b7b3aa', mask: '#22252c', sack: '#a8845a', sack2: '#8a6a44', pattern: null, hood: null },
  stripe: { fur: '#8b8f98', fur2: '#6c707a', belly: '#b7b3aa', mask: '#22252c', sack: '#c9b48a', sack2: '#3f5a8a', pattern: 'stripe', hood: null },
  silver: { fur: '#c4ccd6', fur2: '#9aa4b2', belly: '#e4e8ee', mask: '#2a3140', sack: '#a8845a', sack2: '#8a6a44', pattern: null, hood: null },
  hood: { fur: '#8b8f98', fur2: '#6c707a', belly: '#b7b3aa', mask: '#22252c', sack: '#5a4a6a', sack2: '#3e3250', pattern: null, hood: '#2b2f3e' },
  gilt: { fur: '#8b8f98', fur2: '#6c707a', belly: '#b7b3aa', mask: '#22252c', sack: '#c89a3a', sack2: '#f2d27a', pattern: 'gilt', hood: null },
};

function sheet(poses, draw, CELL = CELL0, zoom = 1) {
  const names = Object.keys(poses), cols = Math.max(...names.map((n) => poses[n])), rows = names.length;
  const cs = Math.round(CELL * PX);
  const cv = document.createElement('canvas'); cv.width = cols * cs; cv.height = rows * cs;
  const g = cv.getContext('2d');
  const idx = {};
  names.forEach((n, j) => {
    idx[n] = { row: j, n: poses[n] };
    for (let i = 0; i < poses[n]; i++) {
      g.save(); g.translate(i * cs + cs / 2, j * cs + cs / 2); g.scale(PX * zoom, PX * zoom);
      draw(g, n, i / poses[n], i);
      g.restore();
    }
  });
  return {
    cv, idx, cs,
    /** 한 칸을 (x, y) 에 각도 a 로 찍음 — size 는 화면에서의 u→px 배율 */
    put(G, pose, k, x, y, a, s, alpha = 1, flipY = false) {
      const p = idx[pose] || idx[names[0]], i = ((Math.floor(k * p.n) % p.n) + p.n) % p.n;
      G.save(); G.translate(x, y); G.rotate(a); if (flipY) G.scale(1, -1);
      if (alpha < 1) G.globalAlpha *= alpha;
      const d = CELL * s; G.drawImage(this.cv || cv, i * cs, p.row * cs, cs, cs, -d / 2, -d / 2, d, d);
      G.restore();
    },
  };
}
const E = (g, x, y, a, b, c, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, a), Math.max(0.1, b), r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); };
const shade = (g, x, y, r, a = 0.35) => { const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const lit = (g, x, y, a, b, base, rot = 0) => { const gr = g.createRadialGradient(x - a * 0.35, y - b * 0.45, 1, x, y, Math.max(a, b)); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(0.6, 'rgba(255,255,255,0)'); E(g, x, y, a, b, base, rot); E(g, x, y, a, b, gr, rot); };

/* ── 너구리 ── 몸 반지름 40u 기준(그림 ≥ 판정 26u) */
export function bakeRaccoon(look = LOOKS.burlap) {
  const L = look;
  return sheet({ idle: 8, crawl: 8, walk: 8, run: 8, roll: 8, hide: 6, pick: 6, caught: 6 }, (g, pose, t) => {
    const T = t * Math.PI * 2;
    let body = 1, legA = 0, legLift = 0, tailSw = Math.sin(T) * 0.25, headX = 26, low = 0, stretch = 1, eyes = 'open';
    if (pose === 'idle') { body = 1 + Math.sin(T) * 0.03; tailSw = Math.sin(T) * 0.18; if (t > 0.84) eyes = 'blink'; }
    if (pose === 'crawl') { legA = Math.sin(T) * 6; low = 4; stretch = 1.08; tailSw = Math.sin(T) * 0.1; headX = 28; }
    if (pose === 'walk') { legA = Math.sin(T) * 9; tailSw = Math.sin(T * 1) * 0.3; body = 1 + Math.abs(Math.sin(T)) * 0.02; }
    if (pose === 'run') { legA = Math.sin(T) * 14; stretch = 1.12; tailSw = Math.sin(T) * 0.15; headX = 29; legLift = Math.abs(Math.cos(T)); }
    if (pose === 'caught') { body = 1.08 + Math.sin(T * 2) * 0.03; eyes = 'wide'; tailSw = Math.sin(T * 3) * 0.5; }
    if (pose === 'pick') { headX = 26 + Math.sin(t * Math.PI) * 7; }
    if (pose === 'roll') {
      /* 공처럼 말려 구름 — 줄무늬가 돌며 흐름 */
      shade(g, 4, 6, 40, 0.4);
      lit(g, 0, 0, 30, 30, L.fur);
      g.save(); g.beginPath(); g.arc(0, 0, 30, 0, 7); g.clip();
      for (let i = -2; i < 4; i++) { const xx = ((i * 20 + t * 40) % 80) - 30; g.fillStyle = L.mask; g.fillRect(xx, -32, 8, 64); }
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 24, T, T + 1.4); g.stroke();
      return;
    }
    if (pose === 'hide') {
      /* 웅크림: 몸을 둥글게 말고 꼬리로 감쌈 · 숨쉬기 */
      const b = 1 + Math.sin(T) * 0.04;
      shade(g, 3, 5, 38, 0.35);
      lit(g, -2, 0, 27 * b, 24 * b, L.fur2);
      for (let i = 0; i < 9; i++) { const a = -2.4 + i * 0.5, rr = 26; E(g, Math.cos(a) * rr - 2, Math.sin(a) * rr, 9, 8, i % 2 ? L.mask : L.fur); }
      lit(g, 12, -2, 14, 13, L.fur);
      E(g, 17, -2, 10, 5, L.mask);
      E(g, 6, -12, 5, 4, L.mask); E(g, 6, 8, 5, 4, L.mask);
      if (L.hood) E(g, 10, -2, 15, 14, L.hood);
      return;
    }
    shade(g, 4, 6, 46, 0.38);
    /* 꼬리(뒤) — 고리 줄무늬 */
    g.save(); g.translate(-28 * stretch, 0); g.rotate(Math.PI + tailSw);
    for (let i = 0; i < 6; i++) { const w = 11 - i * 0.6; E(g, 8 + i * 7.5, Math.sin(T + i * 0.6) * i * 0.8, w * 0.9, w, i % 2 ? L.mask : L.fur); }
    g.restore();
    /* 다리 4 */
    const legs = [[14, -19, 1], [14, 19, -1], [-14, -19, -1], [-14, 19, 1]];
    for (const [lx, ly, ph] of legs) E(g, (lx + legA * ph) * stretch, ly * (1 - low * 0.03), 8, 6 - legLift * 1.5, L.mask);
    /* 몸통 */
    lit(g, -4 * stretch, 0, 30 * stretch * body, 23 * body, L.fur);
    E(g, -8 * stretch, 0, 20 * stretch, 9 * body, L.fur2);
    /* 머리 */
    lit(g, headX, 0, 16, 16, L.fur);
    /* 귀 */
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(headX - 8, s * 9); g.lineTo(headX - 13, s * 19); g.lineTo(headX - 1, s * 14); g.closePath(); g.fillStyle = L.mask; g.fill(); E(g, headX - 7, s * 13, 2.5, 2, '#d8c8c0'); }
    if (L.hood) { g.beginPath(); g.arc(headX - 2, 0, 17, Math.PI * 0.45, Math.PI * 1.55); g.lineTo(headX - 2, 0); g.fillStyle = L.hood; g.fill(); E(g, headX - 18, 0, 5, 8, L.hood); }
    /* 눈 가면 + 주둥이 */
    E(g, headX + 3, 0, 8, 14, L.mask);
    E(g, headX + 10, 0, 9, 7, L.belly);
    E(g, headX + 18, 0, 3.4, 3, '#121318');
    if (eyes === 'blink') { g.fillStyle = 'rgba(230,230,235,.8)'; g.fillRect(headX + 4, -8, 2, 5); g.fillRect(headX + 4, 3, 2, 5); }
    else { const er = eyes === 'wide' ? 3.6 : 2.8; for (const s of [-1, 1]) { E(g, headX + 5, s * 6, er, er, '#f6f3ec'); E(g, headX + 6, s * 6, er * 0.55, er * 0.55, '#121318'); } }
    if (pose === 'pick') E(g, headX + 22, 0, 4, 4, 'rgba(242,178,76,.9)');
  }, 200, 1.25);
}

/* 자루(살아 있는 크기 — 개수로 커짐 · 시트 밖에서 그림) */
export function drawSack(g, n, look, s, wob = 0) {
  if (n <= 0) return;
  const r = (12 + Math.min(7, n) * 2.2) * s;
  g.save();
  E(g, 2 * s, 3 * s, r, r * 0.9, 'rgba(0,0,0,.25)');
  E(g, 0, 0, r * (1 + wob), r * 0.9 * (1 - wob), look.sack);
  if (look.pattern === 'stripe') { g.save(); g.beginPath(); g.ellipse(0, 0, r, r * 0.9, 0, 0, 7); g.clip(); g.fillStyle = look.sack2; for (let i = -3; i <= 3; i++) g.fillRect(i * r * 0.36 - r * 0.08, -r, r * 0.16, r * 2); g.restore(); }
  else if (look.pattern === 'gilt') { g.strokeStyle = look.sack2; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(0, 0, r * 0.7, r * 0.6, 0, 0, 7); g.stroke(); }
  else { g.strokeStyle = look.sack2; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(-r * 0.6, -r * 0.2); g.lineTo(r * 0.5, r * 0.3); g.stroke(); }
  E(g, -r * 0.3, -r * 0.35, r * 0.3, r * 0.2, 'rgba(255,255,255,.14)');
  E(g, r * 0.85, 0, r * 0.22, r * 0.3, look.sack2);
  g.restore();
}

/* ── 집주인(잠옷 · 머리 · 어깨 · 팔 · 휴대폰 빛) ── 어깨 폭 ≈ 76u */
export function bakeOwner() {
  return sheet({ sit: 6, stand: 6, walk: 8, look: 6 }, (g, pose, t) => {
    const T = t * Math.PI * 2;
    shade(g, 5, 8, 58, 0.42);
    const step = pose === 'walk' ? Math.sin(T) : 0;
    if (pose === 'walk' || pose === 'stand' || pose === 'look') { E(g, -4 + step * 12, -13, 13, 8, '#2a2e3a'); E(g, -4 - step * 12, 13, 13, 8, '#2a2e3a'); }
    if (pose === 'sit') { E(g, 22, -12, 18, 9, '#384056'); E(g, 22, 12, 18, 9, '#384056'); }
    /* 어깨 · 몸(잠옷) */
    const br = pose === 'sit' ? 1 + Math.sin(T) * 0.02 : 1;
    lit(g, 0, 0, 22 * br, 38 * br, '#4f6a78');
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-14, i * 13); g.lineTo(14, i * 13); g.stroke(); }
    /* 팔 */
    const armF = pose === 'walk' ? step * 8 : 0;
    if (pose === 'sit' || pose === 'look') {
      E(g, 18, -22, 16, 7, '#5a7686', 0.5); E(g, 18, 22, 16, 7, '#5a7686', -0.5);
      E(g, 31, -10, 6, 5, '#e0b89a'); E(g, 31, 10, 6, 5, '#e0b89a');
      if (pose === 'sit') { g.fillStyle = '#16181e'; g.fillRect(30, -9, 9, 18); g.fillStyle = 'rgba(160,210,255,.85)'; g.fillRect(31.5, -7, 6, 14); }
    } else {
      E(g, 6 + armF, -36, 14, 7, '#5a7686', 0.2); E(g, 6 - armF, 36, 14, 7, '#5a7686', -0.2);
      E(g, 18 + armF, -38, 6, 5, '#e0b89a'); E(g, 18 - armF, 38, 6, 5, '#e0b89a');
    }
    /* 머리 */
    lit(g, 4, 0, 17, 16, '#e0b89a');
    g.beginPath(); g.arc(1, 0, 17, Math.PI * 0.42, Math.PI * 1.58); g.closePath(); g.fillStyle = '#2b221e'; g.fill();
    E(g, -6, 0, 12, 15, '#2b221e');
    E(g, 19, 0, 3, 4, '#c99a7c');
  });
}

/* ── 고양이 ── 몸 길이 ≈ 70u */
export function bakeCat() {
  return sheet({ doze: 6, sit: 6, run: 8, sniff: 6 }, (g, pose, t) => {
    const T = t * Math.PI * 2, C = '#3a3430', C2 = '#57504a', EYE = '#e8d27a';
    shade(g, 3, 5, 40, 0.38);
    if (pose === 'doze') {
      const b = 1 + Math.sin(T) * 0.05;
      lit(g, 0, 0, 24 * b, 22 * b, C);
      for (let i = 0; i < 7; i++) { const a = 0.6 + i * 0.42; E(g, Math.cos(a) * 22, Math.sin(a) * 22, 6, 5, i % 2 ? C2 : C); }
      lit(g, 12, -6, 12, 11, C);
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(8, -6 + s * 7); g.lineTo(5, -6 + s * 16); g.lineTo(14, -6 + s * 10); g.fillStyle = C; g.fill(); }
      g.strokeStyle = '#1a1614'; g.lineWidth = 1.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(16, -6 + s * 4); g.lineTo(19, -6 + s * 4); g.stroke(); }
      return;
    }
    const run = pose === 'run', leg = run ? Math.sin(T) * 12 : 0;
    /* 꼬리 */
    g.strokeStyle = C; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, 0);
    const sw = pose === 'sit' ? Math.sin(T) * 10 : run ? Math.sin(T) * 5 : Math.sin(T * 2) * 6;
    g.quadraticCurveTo(-36, sw, -46, sw * 1.8 + (pose === 'sit' ? 14 : 0)); g.stroke();
    for (const [lx, ly, ph] of [[13, -11, 1], [13, 11, -1], [-13, -11, -1], [-13, 11, 1]]) E(g, lx + leg * ph, ly, 7, 4.5, C2);
    lit(g, -2, 0, run ? 26 : 22, run ? 13 : 15, C);
    const hx = run ? 26 : pose === 'sniff' ? 24 + Math.sin(T * 2) * 2 : 22;
    lit(g, hx, 0, 12, 11, C);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(hx - 4, s * 6); g.lineTo(hx - 6, s * 16); g.lineTo(hx + 3, s * 9); g.fillStyle = C; g.fill(); E(g, hx - 3, s * 10, 1.6, 2.4, '#8a6a68'); }
    if (pose === 'sit' || pose === 'sniff') for (const s of [-1, 1]) { E(g, hx + 5, s * 4.5, 2.8, 2.4, EYE); E(g, hx + 5.6, s * 4.5, 0.8, 2, '#111'); }
    E(g, hx + 10, 0, 1.8, 1.6, '#b47a78');
  });
}

/* ── 로봇청소기 ── 몸 반지름 44u · LED 색은 위에서 따로 */
export function bakeRobot() {
  return sheet({ go: 8 }, (g, pose, t) => {
    const T = t * Math.PI * 2;
    shade(g, 3, 5, 50, 0.4);
    lit(g, 0, 0, 42, 42, '#2a2e36');
    g.strokeStyle = '#3e444f'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 40, -1.1, 1.1); g.stroke();
    E(g, 0, 0, 30, 30, '#353a44');
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.stroke();
    /* 옆 솔(돎) */
    for (const s of [-1, 1]) { g.save(); g.translate(30, s * 28); g.rotate(T * s * 2); g.strokeStyle = 'rgba(200,205,215,.55)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(13, 0); g.stroke(); } g.restore(); }
    g.fillStyle = '#1b1e24'; g.fillRect(24, -10, 8, 20);
  });
}
