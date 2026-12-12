/* 궤도 스위치 — 첫 화면 그림 카드(대표 12-11 '첫 페이지가 너무 글 위주 — 다른 게임처럼 그림 위주로')
   카드 4장(+ 역 규칙 1장) · 넘기기(밀기 · 점) · 카드마다 움직이는 작은 장면(2~6초 반복) + 글 한 줄
   그림은 새로 만들지 않음: 게임의 구운 판(board_static) · 열차(train_top12 · 목적지 색 곱함) · 분기기 조각 · 신호기 그림을 잘라 씀
   장면 자료(경로 · 자리) = assets/howto/howto.json (tools/howto/make_howto.mjs 가 게임 곡선에서 뽑음 — 그림 = 판정과 같은 길)
   한 번 본 사람은 1장 요약만(+ '설명 다시 보기') — 본 기록은 main 이 localStorage 에 둠 */
import { DEST, SHAPE, shapePath } from './board_art.js?v=63fb23bf49';
import { tint } from './baked.js?v=63fb23bf49';
import { drawTop, trainsReady } from './sprites.js?v=63fb23bf49';

const SIGV = 'D';
let DATA = null, dataP = null;
const imgs = new Map();
function img(src) {
  if (!imgs.has(src)) imgs.set(src, new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }));
  return imgs.get(src);
}
const loadData = () => (dataP ||= fetch('assets/howto/howto.json').then((r) => r.json()).then((d) => (DATA = d)).catch(() => null));

/* 경로: 점 목록 → 길이 d 의 자리 · 방향(처음 · 끝 밖은 첫 · 끝 선분을 늘림 — 화면 밖에서 들어오고 나감) */
function path(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = (d) => {
    let i = 1;
    if (d <= 0) i = 1; else if (d >= len) i = pts.length - 1; else while (i < pts.length - 1 && cum[i] < d) i++;
    const a = pts[i - 1], b = pts[i], L = cum[i] - cum[i - 1] || 1, u = (d - cum[i - 1]) / L;
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };
  const near = ([x, y]) => { let best = 0, bd = 1e9; for (let i = 0; i < pts.length; i++) { const dd = Math.hypot(pts[i][0] - x, pts[i][1] - y); if (dd < bd) { bd = dd; best = i; } } return cum[best]; };
  return { pts, len, at, near };
}
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = (u) => 1 - (1 - clamp(u)) ** 2;
const easeIn = (u) => clamp(u) ** 2;

/* 한 역의 그림 묶음(판 · 열차 · 신호기 · 분기기 조각) */
const kits = new Map();
function kit(st, scenes) {
  if (kits.has(st)) return kits.get(st);
  const base = `assets/track/${st}/`;
  const K = { ready: false, sw: {}, sig: {}, trains: {} };
  /* 굽기 전 역(회색 판 · 12-11 다카오): 그림을 받지 않고 회색 판처럼 선 · 승강장만 그림(make_howto 가 판 선을 같이 적음) */
  const GR = DATA && DATA.stations[st] && DATA.stations[st].gray;
  if (GR) { K.gray = GR; K.ready = true; K.p = Promise.resolve(); kits.set(st, K); return K; }
  const jobs = [img(base + 'board_static.jpg').then((im) => { K.board = im; }), img(base + 'train_top12.png').then((im) => { K.train = im; })];
  for (const c of ['red', 'green']) jobs.push(img(base + `sig_${SIGV}_${c}.png`).then((im) => { K.sig[c] = im; }));
  jobs.push(fetch(base + 'signals.json').then((r) => r.json()).then((j) => { K.sigJ = j; }).catch(() => {}));
  for (const s of scenes) if (s.station === st && s.sw && s.sw.img) for (const [k, f] of Object.entries(s.sw.img)) jobs.push(img(base + f).then((im) => { K.sw[s.sw.node + k] = im; }));
  K.p = Promise.all(jobs).then(() => {
    if (K.train) for (const [c, hex] of Object.entries(DEST)) K.trains[c] = tint(K.train, hex, false, true);
    K.ready = !!(K.board && K.train);
  });
  kits.set(st, K);
  return K;
}

/* ---------- 그리기 조각(판 그림 px 좌표 · k = 판 px / 게임 가상 단위) ---------- */
function train(g, K, k, col, q, o = {}) {
  const L = 72 * k, W = 30 * k, im = K.trains[col];
  g.save(); g.globalAlpha = o.alpha ?? 1;
  g.translate(q.x, q.y); g.rotate(q.ang - Math.PI / 2);
  if (im) {
    g.save(); g.rotate(-(q.ang - Math.PI / 2)); g.translate(3 * k, 4 * k); g.rotate(q.ang - Math.PI / 2);
    g.fillStyle = 'rgba(20,24,18,0.3)'; g.beginPath(); g.roundRect(-W / 2, -L / 2, W, L, 5 * k); g.fill(); g.restore();
    g.drawImage(im, -W / 2, -L / 2, W, L);
  } else if (K.gray) {
    /* 회색 판: 게임 회색 판 열차와 같은 꼴(색 몸 · 앞등) */
    g.fillStyle = DEST[col]; g.beginPath(); g.roundRect(-W * 0.8, -L / 2, W * 1.6, L, 12 * k); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-12 * k, L / 2 - 10 * k, 24 * k, 6 * k);
  }
  g.rotate(-(q.ang - Math.PI / 2));
  shapePath(g, SHAPE[col], 0, 0, 9 * k); g.fillStyle = '#101214'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2 * k; g.stroke();
  g.restore();
}
function express(g, K, k, col, q, alpha = 1) {
  if (!trainsReady()) { train(g, K, k, col, q, { alpha }); return; }
  g.save(); g.translate(q.x, q.y); g.scale(k, k); drawTop(g, 'X', col, 0, 0, q.ang, { alpha }); g.restore();
}
function band(g, P, a, w) {
  if (a <= 0) return;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = `rgba(255,206,64,${0.75 * a})`; g.lineWidth = w;
  g.beginPath(); P.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.restore();
}
/* 손가락 톡: 하얀 점 + 퍼지는 고리 */
function tap(g, x, y, u, r) {
  if (u < 0 || u > 1) return;
  g.save();
  g.strokeStyle = `rgba(255,255,255,${0.95 * (1 - u)})`; g.lineWidth = r * 0.16;
  g.beginPath(); g.arc(x, y, r * (0.45 + 0.75 * u), 0, 7); g.stroke();
  g.fillStyle = `rgba(255,255,255,${0.75 * (1 - u * 0.6)})`; g.beginPath(); g.arc(x, y, r * 0.26, 0, 7); g.fill();
  g.restore();
}
function signal(g, K, foot, red, k) {
  const J = K.sigJ && K.sigJ.variants[SIGV], im = K.sig[red ? 'red' : 'green'];
  if (!J || !im) return null;
  const v = J[red ? 'red' : 'green'], f = K.sigJ.boardPpm / K.sigJ.ppm * 1.25;
  g.drawImage(im, foot[0] - v.foot[0] * f, foot[1] - v.foot[1] * f, v.size[0] * f, v.size[1] * f);
  const lamp = v.lamps[0], hx = foot[0] + (lamp.at[0] - v.foot[0]) * f, hy = foot[1] + (lamp.at[1] - v.foot[1]) * f;
  const gl = g.createRadialGradient(hx, hy, 0, hx, hy, 12 * k);
  gl.addColorStop(0, red ? 'rgba(255,70,50,0.85)' : 'rgba(40,230,170,0.7)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(hx, hy, 12 * k, 0, 7); g.fill();
  return [hx, hy];
}
function badge(g, x, y, col, k, glow) {
  const s = 24 * k;
  g.save();
  if (glow > 0) { g.fillStyle = `rgba(120,255,170,${0.5 * glow})`; g.beginPath(); g.arc(x, y, s * 1.3, 0, 7); g.fill(); }
  g.fillStyle = DEST[col]; g.strokeStyle = '#fff'; g.lineWidth = 2 * k;
  g.beginPath(); g.roundRect(x - s / 2, y - s / 2, s, s, 4 * k); g.fill(); g.stroke();
  shapePath(g, SHAPE[col], x, y, 7 * k); g.fillStyle = '#fff'; g.fill();
  g.restore();
}

/* 회색 판 바탕(굽기 전 역): 게임 회색 판(main.js buildStatic)과 같은 색 · 선 굵기 */
function grayBoard(g, K, crop) {
  const G = K.gray, [cx, cy, cw, ch] = crop;
  g.fillStyle = '#16181c'; g.fillRect(cx, cy, cw, ch);
  g.lineCap = 'round'; g.strokeStyle = '#3b4048'; g.lineWidth = 7;
  for (const pts of G.rails) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  /* 가선 없는 선(하이지마): 화물색 점선 — 게임 회색 판과 같음 */
  g.strokeStyle = DEST.T; g.lineWidth = 3; g.setLineDash([12, 10]);
  for (const pts of G.nowire || []) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  g.setLineDash([]);
  for (const [x, y, col, pass] of G.docks) {
    if (pass) { g.strokeStyle = DEST[col] + '88'; g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(x - 20, y - 46, 40, 92); g.setLineDash([]); }
    else { g.fillStyle = DEST[col] + '33'; g.fillRect(x - 30, y - 46, 60, 92); g.fillStyle = DEST[col]; g.fillRect(x - 30, y + 42, 60, 7); }
    shapePath(g, SHAPE[col], x, y - 66, 13); g.fillStyle = DEST[col]; g.fill();
  }
}
/* 출발 신호기(회색 판 카드): 등 하나 — 빨강/파랑 */
function lamp(g, x, y, red, k) {
  g.save(); g.fillStyle = '#20242b'; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2.5 * k;
  g.beginPath(); g.roundRect(x - 15 * k, y - 15 * k, 30 * k, 30 * k, 7 * k); g.fill(); g.stroke();
  g.fillStyle = red ? '#ff4b3a' : '#3d8bff'; g.beginPath(); g.arc(x, y, 9 * k, 0, 7); g.fill(); g.restore();
}

/* 장면마다 한 프레임: t = 이 카드를 본 지 초 · 반환 = 화면에 띄울 글(판 px 자리 · 글 · 색) */
const SCRIPTS = {
  /* 접속(미타카): 깃발 짝 — 첫째가 3번선에 섬(흰 고리) → 출발 신호기 빨강 → 짝이 같은 섬 건너편(4번선)에 닿음 '접속! 갈아탐' → 파랑 · 첫째 출발 → 짝도 차례로 */
  connect(g, s, K, k, t) {
    const T = 7.6; t %= T;
    const A = s._p.P, B = s._p.Q, u = k / 0.76, dA0 = A.near(s.dock), dB0 = B.near(s.dockQ);
    const tInA = 1.2, tRed = 1.6, tInB = 3.4, tGo = 4.6, tGoB = 5.6;
    const dA = t < tInA ? dA0 - 200 * u * (1 - easeOut(t / tInA)) : t < tGo ? dA0 : dA0 + 180 * u * easeIn((t - tGo) / 1.4) * 1.4;
    const dB = t < 2.0 ? null : t < tInB ? dB0 - 200 * u * (1 - easeOut((t - 2.0) / (tInB - 2.0))) : t < tGoB ? dB0 : dB0 + 180 * u * easeIn((t - tGoB) / 1.4) * 1.4;
    const fade = (t0) => clamp(Math.min((t - t0) / 0.2, (T - t) / 0.3));
    const out = [];
    /* 섬 승강장 판(두 선 사이) */
    const [ax, ay] = s.dock, [bx] = s.dockQ;
    g.save(); g.fillStyle = 'rgba(214,218,224,0.16)'; g.fillRect(Math.min(ax, bx) + 32, ay - 52, Math.abs(bx - ax) - 64, 104); g.restore();
    const flag = (q, a) => { g.save(); g.globalAlpha = a; g.translate(q.x + 22 * k, q.y - 40 * k); g.fillStyle = '#f4f1e8'; g.strokeStyle = 'rgba(16,18,21,0.9)'; g.lineWidth = 2 * k;
      g.scale(1.5, 1.5); g.beginPath(); g.moveTo(0, 12 * k); g.lineTo(0, -12 * k); g.lineTo(18 * k, -6 * k); g.lineTo(0, 0); g.closePath(); g.stroke(); g.fill(); g.restore(); };
    const qA = A.at(dA);
    train(g, K, k, s.color, qA, { alpha: fade(0) }); flag(qA, fade(0));
    if (dB !== null) { const qB = B.at(dB); train(g, K, k, s.color, qB, { alpha: fade(2.0) }); flag(qB, fade(2.0)); }
    if (t >= tInA && t < tGo) {
      const w = clamp((t - tInA) / (tGo - tInA));
      g.save(); g.lineWidth = 4 * k; g.strokeStyle = 'rgba(240,241,244,0.95)'; g.beginPath(); g.arc(qA.x, qA.y, 36 * k, -Math.PI / 2, -Math.PI / 2 + w * Math.PI * 2); g.stroke(); g.restore();
    }
    const red = t > tRed && t < tGo;
    lamp(g, s.sig[0], s.sig[1], red, k);
    tap(g, s.sig[0], s.sig[1], (t - tRed + 0.3) / 0.6, 30 * k); tap(g, s.sig[0], s.sig[1], (t - tGo + 0.3) / 0.6, 30 * k);
    if (t > tInB && t < tGoB) out.push({ x: (ax + bx) / 2, y: ay - 80 * k, txt: '접속! 갈아탐', col: '#ffd257' });
    else if (t > tRed && t < tInB) out.push({ x: qA.x, y: qA.y - 70 * k, txt: '짝 기다림', col: '#e8e9ec' });
    return out;
  },
  /* 러시(신주쿠): 첫째 빨강이 4번선에 서 있음(흰 고리 차오름) → 둘째 빨강이 내려옴 → 분기기 톡(띠가 5번선 쪽으로) → 둘째가 빈 5번선에 섬 '빈 승강장 — 착착!' */
  rush(g, s, K, k, t) {
    const T = 7.0; t %= T;
    const A = s._p.P, B = s._p.Q, u = k / 0.76, dA = A.near(s.dock), dB0 = B.near(s.dockQ), swAt = 2.4, tIn = 1.2, tB0 = 0.9, tB1 = 4.0;
    const dB = t < tB0 ? null : t < tB1 ? dB0 - 260 * u * (1 - easeOut((t - tB0) / (tB1 - tB0))) : dB0;
    const fade = (t0) => clamp(Math.min((t - t0) / 0.2, (T - t) / 0.3)), out = [];
    const qA = A.at(t < tIn ? dA - 160 * u * (1 - easeOut(t / tIn)) : dA);
    train(g, K, k, s.color, qA, { alpha: fade(0) });
    if (t >= tIn) {
      const w = clamp((t - tIn) / (T - tIn));
      g.save(); g.lineWidth = 4 * k; g.strokeStyle = 'rgba(240,241,244,0.95)'; g.beginPath(); g.arc(qA.x, qA.y, 36 * k, -Math.PI / 2, -Math.PI / 2 + w * Math.PI * 2); g.stroke(); g.restore();
      if (t < tB1) out.push({ x: qA.x, y: qA.y - 66 * k, txt: '서 있는 중', col: '#e8e9ec' });   /* 둘째가 닿으면 둘째 글만(겹침 막음) */
    }
    if (dB !== null) train(g, K, k, s.color, B.at(dB), { alpha: fade(tB0) });
    /* 분기기: 톡 전 = 4번선(왼쪽) · 톡 뒤 = 5번선(오른쪽) */
    const [sx, sy] = s.sw, on = t > swAt;
    g.save(); g.lineCap = 'round'; g.lineWidth = 7 * k; g.strokeStyle = on ? DEST[s.color] : '#e8e9ec';
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (on ? 30 : -30) * k, sy + 34 * k); g.stroke();
    g.fillStyle = '#20242b'; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.5 * k; g.beginPath(); g.arc(sx, sy, 16 * k, 0, 7); g.fill(); g.stroke(); g.restore();
    tap(g, sx, sy, (t - swAt + 0.3) / 0.6, 30 * k);
    if (t > tB1 + 0.1) out.push({ x: s.dockQ[0], y: s.dockQ[1] - 70 * k, txt: '빈 승강장 — 착착!', col: '#ffd257' });
    return out;
  },
  /* 화물 기관차 바꿔 달기(하이지마): 탱크차가 측선에 섬(흰 고리 · '기관차 바꿔 달기') → 가선 없는 선 분기기 톡 → 왼쪽 아래 가선 없는 화물선으로 */
  swap(g, s, K, k, t) {
    const T = 7.2; t %= T;
    const A = s._p.frt, u = k / 0.76, stopD = A.near(s.dock), tIn = 1.4, tGo = 4.3, swAt = 3.5;
    let d;
    if (t < tIn) d = stopD - 200 * u * (1 - easeOut(t / tIn));
    else if (t < tGo) d = stopD;
    else d = stopD + 200 * u * easeIn(Math.min(1, (t - tGo) / 2.2)) * 2.1;
    const a = clamp(Math.min(t / 0.2, (T - t) / 0.3)), q = A.at(d), out = [];
    train(g, K, k, s.color, q, { alpha: a });
    if (t >= tIn && t < tGo) {
      const w = clamp((t - tIn) / (tGo - tIn));
      g.save(); g.lineWidth = 4 * k; g.strokeStyle = 'rgba(240,241,244,0.95)'; g.beginPath(); g.arc(q.x, q.y, 40 * k, -Math.PI / 2, -Math.PI / 2 + w * Math.PI * 2); g.stroke(); g.restore();
      out.push({ x: q.x, y: q.y - 66 * k, txt: '기관차 바꿔 달기', col: '#e8e9ec' });
    }
    /* 가선 없는 선 분기기: 톡 → 왼쪽(가선 없음)으로 */
    const [sx, sy] = s.sw, on = t > swAt;
    g.save(); g.lineCap = 'round'; g.lineWidth = 7 * k; g.strokeStyle = on ? DEST.T : '#e8e9ec';
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (on ? -34 : 30) * k, sy + 34 * k); g.stroke();
    g.fillStyle = '#20242b'; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.5 * k; g.beginPath(); g.arc(sx, sy, 16 * k, 0, 7); g.fill(); g.stroke(); g.restore();
    tap(g, sx, sy, (t - swAt + 0.3) / 0.6, 30 * k);
    if (t > tGo + 0.6) out.push({ x: s.exitN[0] + 190 * k, y: s.exitN[1] - 10 * k, txt: '가선 없는 선 — 디젤만', col: '#ffd257' });
    return out;
  },
  /* 지나가는 역(다카오): 서는 열차는 승강장에 서 있고(흰 고리) · 통과 열차는 가운데 통과선을 서지 않고 빠르게 → 출발 신호기 빨강으로 통과 열차를 먼저 보낸 뒤 출발 */
  pass(g, s, K, k, t) {
    const T = 6.8; t %= T;
    const A = s._p.local, B = s._p.thru, L = 72 * k, u = k / 0.76;
    const stopD = A.near(s.dock), tIn = 1.3;
    /* 통과 열차: 서는 열차가 승강장에 선 동안(약 2.5~3.8초) 카드 가운데를 지나가게 */
    const vB = 220 * u, t0B = 0.6, dB = (tt) => B.near(s.dockP) - 260 * u + vB * (tt - t0B - 1.6);
    const tPass = t0B + (B.near(s.merge) + L + 60 * u) / vB;   /* 통과 열차 꼬리가 합류 지점을 지난 때 */
    const tGo = Math.max(tIn + 1.6, tPass + 0.25);
    let dA;
    if (t < tIn) dA = stopD - 190 * u * (1 - easeOut(t / tIn));
    else if (t < tGo) dA = stopD;
    else dA = stopD + 190 * u * easeIn((t - tGo) / 1.6) * 1.3;
    const aA = clamp(Math.min(t / 0.2, (T - t) / 0.3));
    const out = [];
    const qA = A.at(dA);
    train(g, K, k, s.color, qA, { alpha: aA });
    if (t >= tIn && t < tGo) {
      const w = clamp((t - tIn) / (tGo - tIn));
      g.save(); g.lineWidth = 4 * k; g.strokeStyle = 'rgba(240,241,244,0.95)'; g.beginPath(); g.arc(qA.x, qA.y, 34 * k, -Math.PI / 2, -Math.PI / 2 + w * Math.PI * 2); g.stroke(); g.restore();
      out.push({ x: qA.x, y: qA.y - 58 * k, txt: '정차', col: '#e8e9ec' });
    }
    if (s.sig) {
      const red = t > tIn + 0.2 && t < tGo;
      lamp(g, s.sig[0], s.sig[1], red, k);
      tap(g, s.sig[0], s.sig[1], (t - tIn - 0.05) / 0.6, 30 * k); tap(g, s.sig[0], s.sig[1], (t - tGo + 0.35) / 0.6, 30 * k);
    }
    if (t > t0B - 0.1) {
      const qB = B.at(dB(t));
      const aB = clamp(Math.min((t - t0B + 0.1) / 0.2, (T - t) / 0.3));
      if (K.gray) {
        /* 회색 판: 게임처럼 흰 몸 + 앞쪽 갈매기 두 줄 */
        train(g, K, k, s.thruColor, qB, { alpha: aB });
        g.save(); g.globalAlpha = aB; g.translate(qB.x, qB.y); g.rotate(qB.ang - Math.PI / 2); g.strokeStyle = '#5d6470'; g.lineWidth = 4 * k;
        for (const y of [16, 6]) { g.beginPath(); g.moveTo(-14 * k, (y - 8) * k); g.lineTo(0, (y + 2) * k); g.lineTo(14 * k, (y - 8) * k); g.stroke(); }
        g.restore();
      } else express(g, K, k, s.thruColor, qB, aB);
      if (qB.y > B.at(B.near(s.dockP) - 200 * u).y && qB.y < B.at(B.near(s.dockP) + 140 * u).y) out.push({ x: qB.x + 70 * k, y: qB.y, txt: '통과 — 서지 않음', col: '#ffd257' });
    }
    return out;
  },
  switch(g, s, K, k, t, o) {
    const T = 3.4; t %= T;
    const tr = s._p.train, A = s._p.bandA, B = s._p.bandB;
    const flip = 1.0, st = t < flip ? 'A' : t < flip + 0.14 ? 'M' : 'B';
    band(g, A, t < flip ? 1 : 1 - clamp((t - flip) / 0.25), 8 * k);
    band(g, B, clamp((t - flip) / 0.25), 8 * k);
    const im = K.sw[s.sw.node + st], [bx, by, bw, bh] = s.sw.box;
    if (im) g.drawImage(im, bx, by, bw, bh);
    tap(g, bx + bw / 2, by + bh / 2, (t - flip + 0.25) / 0.6, 30 * k);
    const d = 112 * (t - 0.3) - 40;
    train(g, K, k, s.color, tr.at(d), { alpha: clamp(Math.min((T - t) / 0.3, 1)) });
  },
  docks(g, s, K, k, t) {
    const T = 3.8; t %= T;
    const out = [];
    for (const [i, dk] of s.docks.entries()) {
      const P = s._p[dk.col], stop = P.len - 36 * k, t0 = i * 0.55;
      const u = (t - t0) / 1.8, d = stop - 210 * (1 - easeOut(u));
      const arrived = u >= 1;
      badge(g, dk.at[0], dk.at[1] + 32 * k, dk.col, k, arrived ? clamp(1 - (t - t0 - 1.8) / 1.2) : 0);
      if (u > -0.2) train(g, K, k, dk.col, P.at(d), { alpha: clamp(Math.min((u + 0.2) / 0.25, (T - t) / 0.3)) });
      if (arrived && t - t0 - 1.8 < 1.1) out.push({ x: dk.at[0], y: dk.at[1] - 52 * k - 14 * clamp((t - t0 - 1.8) / 1.1), txt: '+100', col: '#8dffb6' });
    }
    return out;
  },
  signal(g, s, K, k, t, o) {
    const T = 4.4; t %= T;
    const P = s._p.train, stopD = P.near(s.sig.stop) - 36 * k;
    const red = t > 0.55 && t < 2.75;
    let d;
    if (t < 1.9) d = stopD - 150 * (1 - easeOut(t / 1.9));
    else if (t < 2.85) d = stopD;
    else d = stopD + 170 * easeIn((t - 2.85) / 1.3) * 1.3;
    if (o.hold) {
      /* ?stop=hold(예전 꾹): 신호기 대신 누르고 있는 손 */
      const q = P.at(stopD + 36 * k + 14 * k);
      if (red) { g.save(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3 * k; g.beginPath(); g.arc(q.x, q.y, 18 * k, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(q.x, q.y, 8 * k, 0, 7); g.fill(); g.restore(); }
    } else {
      const head = signal(g, K, s.sig.foot, red, k);
      if (head) { tap(g, head[0], head[1], (t - 0.3) / 0.6, 30 * k); tap(g, head[0], head[1], (t - 2.5) / 0.6, 30 * k); }
    }
    train(g, K, k, s.color, P.at(d), { alpha: clamp(Math.min((T - t) / 0.3, t / 0.2)) });
  },
  merge(g, s, K, k, t) {
    const T = 6.6, crash = t % T >= T / 2; t %= T / 2;
    const P = s._p.P, Q = s._p.Q, L = 72 * k, v = 95;
    const dP = P.near(s.merge), dQ = Q.near(s.merge), tA = 1.35;
    const tP = crash ? tA : tA + L * 1.3 / v;
    const stopT = crash ? tA - 0.08 : 99;
    const tt = Math.min(t, stopT);
    const a = clamp(Math.min(t / 0.25, (T / 2 - t) / 0.3));
    const shake = crash && t > stopT && t < stopT + 0.35 ? Math.sin(t * 90) * 2.5 * k : 0;
    g.save(); g.translate(shake, 0);
    train(g, K, k, 'R', Q.at(dQ - L / 2 + v * (tt - tA)), { alpha: a });
    train(g, K, k, 'R', P.at(dP - L / 2 + v * (tt - tP)), { alpha: a });
    g.restore();
    const out = [];
    const [mx, my] = s.merge;
    if (crash && t > stopT) {
      const u = clamp((t - stopT) / 0.4);
      g.save(); g.fillStyle = `rgba(255,70,50,${0.45 * (1 - u * 0.5)})`; g.beginPath(); g.arc(mx, my, (16 + 20 * u) * k, 0, 7); g.fill(); g.restore();
      out.push({ x: mx, y: my, txt: '✕ 충돌', col: '#ff6b57', big: true });
    }
    if (!crash && t > tP && t < tP + 1.3) out.push({ x: mx + 70 * k, y: my - 10 * k - 18 * k * clamp((t - tP) / 1.3), txt: '★ 아슬아슬 +300', col: '#ffd257' });
    return out;
  },
  express(g, s, K, k, t) {
    const T = 3.2; t %= T;
    const P = s._p.train;
    signal(g, K, s.sig.foot, true, k);
    const d = -60 + 175 * t;
    express(g, K, k, s.color, P.at(d), clamp(Math.min(t / 0.2, (T - t) / 0.3)));
  },
  xing(g, s, K, k, t) {
    const T = 6.6, crash = t % T >= T / 2; t %= T / 2;
    const P = s._p.P, Q = s._p.Q, L = 72 * k, v = 95;
    const dP = P.near(s.crossAt), dQ = Q.near(s.crossAt), tA = 1.4;
    const tQ = crash ? tA : tA + L * 1.4 / v;
    const stopT = crash ? tA - 0.25 : 99, tt = Math.min(t, stopT);
    const a = clamp(Math.min(t / 0.25, (T / 2 - t) / 0.3));
    train(g, K, k, 'R', P.at(dP + v * (tt - tA)), { alpha: a });
    train(g, K, k, 'B', Q.at(dQ + v * (tt - tQ)), { alpha: a });
    const [cx, cy] = s.crossAt, out = [];
    if (crash && t > stopT) {
      const u = clamp((t - stopT) / 0.4);
      g.save(); g.fillStyle = `rgba(255,70,50,${0.45 * (1 - u * 0.5)})`; g.beginPath(); g.arc(cx, cy, (16 + 20 * u) * k, 0, 7); g.fill(); g.restore();
      out.push({ x: cx, y: cy, txt: '✕ 충돌', col: '#ff6b57', big: true });
    }
    if (!crash && t > tQ + 0.3 && t < tQ + 1.4) out.push({ x: cx, y: cy - 40 * k, txt: '✓ 한 대씩', col: '#8dffb6' });
    return out;
  },
  reverse(g, s, K, k, t) {
    const T = 5.4; t %= T;
    const I = s._p.in, O = s._p.out, L = 72 * k;
    const stop = I.len - L / 2;
    if (t < 3.0) {
      const d = stop - 230 * (1 - easeOut(t / 1.7));
      const q = I.at(d);
      train(g, K, k, s.color, q, { alpha: clamp(t / 0.25) });
      if (t > 1.7) {
        /* 서 있는 시간 고리(게임과 같은 흰 고리) */
        const u = clamp((t - 1.7) / 1.2);
        g.save(); g.lineWidth = 4 * k; g.strokeStyle = 'rgba(20,22,26,0.45)'; g.beginPath(); g.arc(q.x, q.y, 34 * k, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(240,241,244,0.95)'; g.beginPath(); g.arc(q.x, q.y, 34 * k, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.stroke(); g.restore();
      }
      return t > 1.9 ? [{ x: q.x + 58 * k, y: q.y - 40 * k, txt: '방향 바꿈', col: '#e8e9ec' }] : [];
    }
    const d = L / 2 + 240 * easeIn((t - 3.0) / 2.0) * 1.2;
    train(g, K, k, s.color, O.at(d), { alpha: clamp((T - t) / 0.35) });
    return [];
  },
};

/* ---------- 카드 묶음 ---------- */
/* opt: { station: 기본 4장을 자를 역, rule: 역 키(그 역 규칙 카드) | null, summary: null | 'base' | 'rule', hold: 예전 꾹 방식 } */
export function mountHowto(el, opt = {}) {
  el.innerHTML = '<div class="ht-view"><div class="ht-track"></div></div><div class="ht-dots"></div>';
  el.classList.add('ht');
  const view = el.querySelector('.ht-view'), track = el.querySelector('.ht-track'), dots = el.querySelector('.ht-dots');
  let cards = [], cur = 0, t0 = performance.now(), raf = 0, dragX = null, dx = 0, full = !opt.summary;
  const S = { cards: () => cards.length, get cur() { return cur; }, go, el, ready: false };

  async function build() {
    await loadData();
    if (!DATA) { el.classList.add('hidden'); return; }
    const all = DATA.scenes.map((s) => ({ ...s, _p: Object.fromEntries(Object.entries(s.paths).map(([k, v]) => [k, path(v)])) }));
    /* 기본 4장은 이 역 구운 판에서(역 장면이 없으면 노베야마) */
    const st = all.some((s) => !s.rule && s.station === opt.station) ? opt.station : 'nobeyama';
    const base = all.filter((s) => !s.rule && s.station === st);
    if (opt.hold) { const sc = base.find((s) => s.id === 'signal'); sc.text = '꾹 누르면 그 자리에 서요'; sc.sub = '손을 떼면 출발'; }
    const rule = all.find((s) => s.rule && s.rule === opt.rule);
    let list = [...base, ...(rule ? [rule] : [])];
    if (!full) list = opt.summary === 'rule' && rule ? [rule] : [{ ...base[0], text: '분기기 톡 · 신호기 톡 · 같은 색으로', sub: '' }];
    cards = list.map((s) => ({ s, K: kit(s.station, DATA.scenes) }));
    track.innerHTML = cards.map(({ s }) => `<div class="ht-card"><canvas></canvas>${s.rule ? '<i class="ht-tag">이 역 새 규칙</i>' : ''}<div class="ht-cap"><b>${s.text}</b>${s.sub ? `<small>${s.sub}</small>` : ''}</div></div>`).join('');
    dots.innerHTML = cards.length > 1 ? cards.map((_, i) => `<button type="button" aria-label="${i + 1}번째 설명"></button>`).join('') : '';
    if (!full) { const m = document.createElement('button'); m.type = 'button'; m.className = 'ht-more'; m.textContent = '설명 다시 보기'; m.onclick = () => { full = true; m.remove(); build(); }; dots.appendChild(m); }
    dots.querySelectorAll('button:not(.ht-more)').forEach((b, i) => (b.onclick = () => go(i)));
    cards.forEach((c, i) => { c.cv = track.children[i].querySelector('canvas'); });
    await Promise.all(cards.map((c) => c.K.p));
    S.ready = true;
    go(Math.min(cur, cards.length - 1));
    size();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function go(i) {
    cur = Math.max(0, Math.min(cards.length - 1, i)); t0 = performance.now(); dx = 0;
    track.style.transition = 'transform .28s ease'; track.style.transform = `translateX(${-cur * 100}%)`;
    dots.querySelectorAll('button:not(.ht-more)').forEach((b, j) => b.classList.toggle('on', j === cur));
  }
  function size() {
    const w = view.clientWidth || 300, h = Math.round(w * 212 / 330), dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of cards) { c.cv.style.height = h + 'px'; c.cv.width = Math.round(w * dpr); c.cv.height = Math.round(h * dpr); c.w = w; c.h = h; c.dpr = dpr; }
  }
  function draw(c, t) {
    const { s, K } = c, g = c.cv.getContext('2d');
    if (!K.ready || !c.w) return;
    const [cx, cy, cw] = s.crop, sc = c.w / cw, k = DATA.stations[s.station].k;
    g.setTransform(c.dpr * sc, 0, 0, c.dpr * sc, -cx * c.dpr * sc, -cy * c.dpr * sc);
    if (K.gray) grayBoard(g, K, s.crop); else g.drawImage(K.board, 0, 0);
    const pops = SCRIPTS[s.id](g, s, K, k, t, opt) || [];
    /* 글(화면 px) */
    g.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
    for (const p of pops) {
      const x = (p.x - cx) * sc, y = (p.y - cy) * sc;
      g.font = `800 ${p.big ? 17 : 14}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(p.txt).width + 14;
      const bx = Math.max(4, Math.min(c.w - w - 4, x - w / 2));
      g.fillStyle = 'rgba(12,14,17,0.78)'; g.beginPath(); g.roundRect(bx, y - 12, w, 24, 12); g.fill();
      g.fillStyle = p.col; g.fillText(p.txt, bx + w / 2, y + 1);
    }
  }
  function frame(now) {
    raf = 0;
    if (!el.isConnected) return;
    if (el.offsetParent !== null) {
      const t = (now - t0) / 1000;
      draw(cards[cur], t);
      if (dragX !== null) { if (cards[cur - 1]) draw(cards[cur - 1], 0.6); if (cards[cur + 1]) draw(cards[cur + 1], 0.6); }
    }
    raf = requestAnimationFrame(frame);
  }
  /* 밀어서 넘기기(가로) — 세로 스크롤은 그대로 */
  view.addEventListener('pointerdown', (e) => { if (cards.length < 2) return; dragX = e.clientX; dx = 0; track.style.transition = 'none'; view.setPointerCapture(e.pointerId); });
  view.addEventListener('pointermove', (e) => { if (dragX === null) return; dx = e.clientX - dragX; track.style.transform = `translateX(calc(${-cur * 100}% + ${dx}px))`; });
  const end = () => { if (dragX === null) return; const w = view.clientWidth; dragX = null; if (dx < -w * 0.18) go(cur + 1); else if (dx > w * 0.18) go(cur - 1); else if (Math.abs(dx) < 6) go(cur + 1 < cards.length ? cur + 1 : 0); else go(cur); };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => size()).observe(view);
  build();
  return S;
}
