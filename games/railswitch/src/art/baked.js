/* 궤도 스위치 — 구운 판 그림(gamekit/tools/track 결과 · assets/track/ 에 복사해 버전 고정 · tools/track_sync.sh)
   게임은 gamekit 을 import 하지 않고 결과 그림 · json 만 읽는다.
   좌표: 판 json 미터(x 동 · y 북) ↔ 가상 좌표 — tools/track/map.json 과 같은 수(cx 540 · y0 330 · 1 m = 5.5u)
     vx = 540 + x · 5.5 · vy = 330 − y · 5.5 · 판 그림 px = (x − view.x0) · ppm · py = (view.y1 − y) · ppm
   여기서 그리는 것: 판 바닥(움직이는 부품 뺀 것) · 분기기 A/M/B 조각 · 건널목 차단기 조각 · 회색 열차 위 그림(목적지 색 곱함) · 신호기 시안 A~D
   실행 중에 얹는 것(그림 = 판정): 목적지 색 · 도형 · 열린 진로 띠 · 누름 고리 — board_art.js · main.js */
import { STATIONS, PAX_MIX } from '../stations.js?v=c13fcdcab5';

const K = 5.5, CX = 540, Y0 = 330;
export const TRAIN_LEN = 72, TRAIN_WID = 30;
export const BK = { ready: false, sideReady: false, paxReady: false, bytes: 0, ms: 0 };

const m2v = (x, y) => [CX + x * K, Y0 - y * K];
/* 판 미터 사각형 [x0, x1, y0, y1](굽기 style.json 좌표 · y 위로) → 세상 사각형 [x, y, w, h] — 아지랑이 자갈 마당(12-12 하이지마) */
export const m2vRect = ([x0, x1, y0, y1]) => [...m2v(x0, y1), (x1 - x0) * K, (y1 - y0) * K];

function img(src) {
  const im = new Image();
  im.decoding = 'async';
  im.src = src;
  return im.decode().then(() => im).catch(() => null);
}
async function json(src) { return (await fetch(src)).json(); }

/* 회색(#C8C8C8) 칠 자리만 목적지 색을 곱함 — 채도 낮고 너무 밝지 않은 화소(흰 차체 · 검은 유리는 그대로) */
function tint(im, hex, gray = false, roof = false) {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  const cr = parseInt(hex.slice(1, 3), 16), cg = parseInt(hex.slice(3, 5), 16), cb = parseInt(hex.slice(5, 7), 16);
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 8) continue;
    const r = a[i], gg = a[i + 1], b = a[i + 2], v = Math.max(r, gg, b), s = v - Math.min(r, gg, b);
    if (gray) { const l = (r + gg + b) / 3; a[i] = a[i + 1] = a[i + 2] = l * 0.85; continue; }
    /* roof(위에서 본 판): 지붕 전체(양옆 흰 테두리 2화소 · 앞 유리 · 검은 테 빼고)를 목적지 색으로 · 아니면(옆모습) 회색 띠(#C8C8C8)만 — 밝기는 원래 명암을 따름(에어컨 · 창은 어둡게 남음) */
    const px = (i / 4) % c.width;
    if (roof ? (px >= 2 && px < c.width - 2 && s < 24 && v > 100) : (s < 16 && v > 120 && v < 226)) { const k = Math.min(1.08, v / 236); a[i] = Math.min(255, cr * k); a[i + 1] = Math.min(255, cg * k); a[i + 2] = Math.min(255, cb * k); }
  }
  g.putImageData(d, 0, 0);
  return c;
}

/* 가로판 그림을 세로 방향 캔버스로(가로 px → 세상 +y(아래) · 가로 py → 세상 −x) — 손실 없는 90° 돌림 */
function rotPort(im) {
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
  const c = document.createElement('canvas'); c.width = h; c.height = w;
  const g = c.getContext('2d'); g.setTransform(0, 1, -1, 0, h, 0); g.drawImage(im, 0, 0);
  return c;
}
async function loadSet(DEST, base, land) {
  const S = { land };
  const [board, states, train, sig] = await Promise.all(['board.json', 'states.json', 'train.json', 'signals.json'].map((f) => json(base + f)));
  const v = board.view, ppm = board.ppm;
  /* 세로판: px = (x − x0)·ppm · py = (y1 − y)·ppm  |  가로판(rot 90): px = (y1 − y)·ppm · py = (x1 − x)·ppm → 그림은 세로 방향으로 90° 돌린 캔버스로 바꿔 같은 그리기 코드를 씀 */
  const px2v = land ? (px, py) => m2v(v.x1 - py / ppm, v.y1 - px / ppm) : (px, py) => m2v(v.x0 + px / ppm, v.y1 - py / ppm);
  const rectOf = land
    ? (box) => { const [a, b] = px2v(box[0], box[1] + box[3]); return [a, b, box[3] / ppm * K, box[2] / ppm * K]; }
    : (box) => { const [a, b] = px2v(box[0], box[1]); return [a, b, box[2] / ppm * K, box[3] / ppm * K]; };
  const fix = land ? rotPort : (im) => im;
  const jobs = [];
  const want = (src, put, keep = false) => jobs.push(img(base + src).then((im) => { if (im) put(keep ? im : fix(im)); }));
  S.board = { json: board, rect: [...m2v(v.x0, v.y1), (v.x1 - v.x0) * K, (v.y1 - v.y0) * K] };
  want('board_static.jpg', (im) => { S.board.img = im; });
  /* 열차 위 층(육교 통로 등 · board.json over[]) — 열차 다음에 반투명으로(밑 열차 지붕 = 목적지 색이 비치게) */
  S.over = (board.over || []).map((o) => { const r = { rect: rectOf(o.box), alpha: OVER_ALPHA, img: null }; want(o.image, (im) => { r.img = im; }); return r; });
  /* 자연 효과 채널(풀 1 · 작물 0.7 · 나무 꼭대기 0.5 · 나머지 0) · 나무 자리 */
  S.veg = null; want('board_veg.png', (im) => { S.veg = im; });
  S.trees = null; jobs.push(json(base + 'trees.json').then((tj) => { S.trees = tj.trees.map((q) => ({ ...q, v: px2v(...q.px) })); }, () => {}));
  S.sw = new Map();
  S.xing = [];
  for (const [, it] of Object.entries(states.moving)) {
    if (it.kind === 'switch') {
      const o = { routes: it.routes, rect: rectOf(it.states.A.box), img: {} };
      for (const s of ['A', 'M', 'B']) want(it.states[s].image, (im) => { o.img[s] = im; });
      S.sw.set(it.node, o);
    } else if (it.kind === 'crossing') {
      const o = { rect: rectOf(it.states.up.box), img: {} };
      for (const s of ['up', 'down']) want(it.states[s].image, (im) => { o.img[s] = im; });
      S.xing.push(o);
    }
  }
  const sp = train.sprites.train_top12;
  /* 판 위 크기(가상): 길이는 같은 선을 한 칸 뒤에 따라오는 차와 띄움(앞뒤 가운데 거리 1% 76 · 보통 85) · 폭은 읽히게 키움(나란한 선 가운데 거리 1% 120) — 실제 비율(20 × 3.7 m)보다 뚱뚱함 */
  S.train = { len: TRAIN_LEN, wid: TRAIN_WID, tinted: new Map(), sh: land ? [-5, 4] : [4, 5] };   /* 그림자: 화면 오른쪽 아래(판 해와 같게) */
  want(sp.image, (im) => { S.train.img = im; });
  const sf = K / sig.ppm;
  S.sig = { json: sig, f: sf, img: {}, places: new Map() };
  for (const [k, vv] of Object.entries(sig.variants)) for (const s of ['red', 'green']) want(vv[s].image, (im) => { S.sig.img[k + '_' + s] = im; }, true);
  want('stopmark.png', (im) => { S.sig.stop = im; }, true);
  for (const p of sig.places) S.sig.places.set(p.switch, { foot: px2v(...p.signal.px), stop: px2v(...p.stop.px) });
  await Promise.all(jobs);
  for (const [c, hex] of Object.entries(DEST)) S.train.tinted.set(c, tint(S.train.img, hex, false, true));
  S.train.tinted.set('gray', tint(S.train.img, '#888888', true));
  S.ready = !!(S.board.img && S.train.img);
  return S;
}
const SET_KEYS = ['board', 'sw', 'xing', 'train', 'sig', 'over', 'veg', 'trees'];
/* 지금 쓸 묶음: 세로 화면 = 세로판 · 가로 화면(판을 돌림) = 가로판(해 · 그림자 · 기울기가 화면 기준으로 맞음) — 없으면 세로판 */
export function useSet(land) {
  const S = (land && BK.sets.land && BK.sets.land.ready) ? BK.sets.land : BK.sets.port;
  if (!S) return false;
  const was = BK.set;
  for (const k of SET_KEYS) BK[k] = S[k];
  BK.set = S.land ? 'land' : 'port';
  return was !== BK.set;
}

/* 판 · 조각 · 열차 · 신호기 — 세로판 먼저(바로 그림) · 가로판은 뒤이어 받음 */
export async function loadBaked(DEST, base = 'assets/track/nobeyama/', landNow = false) {
  const t0 = performance.now();
  BK.sets = { port: null, land: null };
  BK.sets.port = await loadSet(DEST, base, false);
  BK.ms = Math.round(performance.now() - t0);
  BK.ready = BK.sets.port.ready;
  useSet(false);
  BK.landP = loadSet(DEST, base + 'land/', true).then((S) => { BK.sets.land = S; BK.landMs = Math.round(performance.now() - t0); return S; }, (e) => { console.warn('가로판 읽기 실패', e); return null; });
  if (landNow) await BK.landP;
  return BK;
}

const OVER_ALPHA = 0.62;   /* 아트 권장 0.55~0.7 */
export function drawOver(g) {
  for (const o of BK.over || []) { if (!o.img) continue; g.globalAlpha = o.alpha; g.drawImage(o.img, ...o.rect); }
  g.globalAlpha = 1;
}

export function drawBoardStatic(g) {
  const [x, y, w, h] = BK.board.rect;
  g.drawImage(BK.board.img, x, y, w, h);
}

/* 분기기 조각: 지금 방향(0 = 기본 길 A · 1 = B) · 바뀌는 120ms 동안 M */
export function drawSwitchPiece(g, S, sel, moving) {
  const o = BK.sw.get(S);
  if (!o) return false;
  const im = o.img[moving ? 'M' : sel ? 'B' : 'A'];
  if (im) g.drawImage(im, ...o.rect);
  return true;
}
export function drawCrossingPiece(g, down) {
  for (const o of BK.xing) { const im = o.img[down ? 'down' : 'up']; if (im) g.drawImage(im, ...o.rect); }
  return BK.xing.length > 0;
}

/* 위에서 본 열차: (x, y) 가운데 · ang = 앞 방향 · 그림의 앞 = 아래 */
export function drawTrainTop(g, color, x, y, ang, o = {}) {
  const T = BK.train, c = T.tinted.get(o.gray ? 'gray' : color) || T.img;
  g.save();
  g.translate(x, y);
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  /* 그림자(해: 왼쪽 위) */
  g.save(); g.translate(T.sh[0], T.sh[1]); g.rotate(ang - Math.PI / 2);
  g.fillStyle = 'rgba(20,24,18,0.32)'; g.beginPath(); g.roundRect(-T.wid / 2, -T.len / 2, T.wid, T.len, 5); g.fill();
  g.restore();
  g.rotate(ang - Math.PI / 2);
  if (o.ring) { g.strokeStyle = o.ring; g.lineWidth = o.ringW || 5; g.beginPath(); g.roundRect(-T.wid / 2 - 5, -T.len / 2 - 5, T.wid + 10, T.len + 10, 9); g.stroke(); }
  g.drawImage(c, -T.wid / 2, -T.len / 2, T.wid, T.len);
  /* 어두운 외곽선(밝은 자갈 위에서 몸이 갈리게) */
  g.strokeStyle = 'rgba(16,20,24,0.7)'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-T.wid / 2, -T.len / 2, T.wid, T.len, 4); g.stroke();
  /* 전조등(앞 = 아래 끝) */
  if (o.headOn !== false && !o.noLights) {
    const gl = g.createRadialGradient(0, T.len / 2 + 2, 0, 0, T.len / 2 + 2, 16);
    gl.addColorStop(0, 'rgba(255,250,220,0.55)'); gl.addColorStop(1, 'rgba(255,250,220,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(0, T.len / 2 + 2, 16, 0, 7); g.fill();
  }
  g.restore();
}
/* 지붕 위 도형 자리(가운데에서 앞쪽으로 조금) */
export function roofSpot(x, y, ang) { const d = 0; return [x + Math.cos(ang) * d, y + Math.sin(ang) * d]; }

/* 신호기 시안: 발 자리에 그림의 foot 을 맞춤 · 등 자리(누름 자리 후보) 돌려줌 */
export function sigVariant(qs) { const v = (qs.get('sig') || 'D').toUpperCase(); return BK.sig && BK.sig.json.variants[v] ? v : 'D'; }
export function sigHead(S, V) {
  const p = BK.sig.places.get(S);
  if (!p) return null;
  const vv = BK.sig.json.variants[V], f = BK.sig.f;
  const la = [...vv.red.lamps, ...vv.green.lamps].map((l) => l.at);
  const ax = la.reduce((s, q) => s + q[0], 0) / la.length, ay = la.reduce((s, q) => s + q[1], 0) / la.length;
  return [p.foot[0] + (ax - vv.red.foot[0]) * f, p.foot[1] + (ay - vv.red.foot[1]) * f];
}
/* 신호기 그림 치수(가상): 발 → 등 가운데 · 발 위로 높이 · 발 아래 */
export function sigGeom(V) {
  const vv = BK.sig.json.variants[V], f = BK.sig.f;
  const la = [...vv.red.lamps, ...vv.green.lamps].map((l) => l.at);
  const ax = la.reduce((s, q) => s + q[0], 0) / la.length, ay = la.reduce((s, q) => s + q[1], 0) / la.length;
  return { hdx: (ax - vv.red.foot[0]) * f, hdy: (ay - vv.red.foot[1]) * f, up: vv.red.foot[1] * f, down: (vv.red.size[1] - vv.red.foot[1]) * f, half: vv.red.size[0] / 2 * f };
}
export function sigPlace(S) { return BK.sig.places.get(S) || null; }
export function drawSignalPiece(g, S, V, red, footAt, upright = false) {
  const p0 = BK.sig.places.get(S);
  if (!p0) return false;
  const p = footAt ? { foot: footAt, stop: p0.stop } : p0;
  const vv = BK.sig.json.variants[V][red ? 'red' : 'green'], im = BK.sig.img[V + '_' + (red ? 'red' : 'green')], f = BK.sig.f;
  if (BK.sig.stop) { const w = BK.sig.stop.naturalWidth * f, h = BK.sig.stop.naturalHeight * f; g.drawImage(BK.sig.stop, p.stop[0] - w / 2, p.stop[1] - h, w, h); }
  /* 판을 돌린 화면(가로 폰)에서도 신호기는 화면에 서 있게: 발을 축으로 판 회전만큼 되돌림 */
  g.save(); g.translate(p.foot[0], p.foot[1]); if (upright) g.rotate(Math.PI / 2);
  if (im) g.drawImage(im, -vv.foot[0] * f, -vv.foot[1] * f, vv.size[0] * f, vv.size[1] * f);
  g.restore();
  return true;
}

/* 신호기 잘 보이게(대표 폰 12-10 '정지 신호등이 잘 안 보인다' · 그림 = 판정) — 구운 그림 위에 코드로 덧그림
   ① 둘레 바닥을 살짝 어둡게(반투명 원) ② 머리를 1.6배 크게(화면 14px 아래로는 안 줄임 · 어두운 판 + 밝은 테 · 기둥은 구운 그대로 가늘게) · 등 배치는 시안(?sig=)의 등 자리를 그대로 키움
   ③ 빨강: 빨간 빛 번짐 + 처음 1초만 은은한 깜빡임 · 바닥 정지 막대(열차가 서는 자리 · 선로 가로)는 drawStopBar */
export const SIG_HEAD_K = 1.6;
export function drawSignalBoost(g, S, V, red, footAt, upright, o) {
  const p0 = BK.sig.places.get(S);
  if (!p0) return null;
  const vr = BK.sig.json.variants[V], f = BK.sig.f, u = o.u, K2 = SIG_HEAD_K;
  const foot = footAt || p0.foot;
  const lamps = [...vr.red.lamps.map((l) => ({ ...l, red: true })), ...vr.green.lamps.map((l) => ({ ...l, red: false }))];
  const ax = lamps.reduce((s, q) => s + q.at[0], 0) / lamps.length, ay = lamps.reduce((s, q) => s + q.at[1], 0) / lamps.length;
  const hx = (ax - vr.red.foot[0]) * f, hy = (ay - vr.red.foot[1]) * f;      /* 발 → 머리 가운데(발 기준 · 돌리기 전) */
  /* 머리 폭 = 그림 폭 × 1.6 · 단 화면 14px 아래로는 안 줄임(큰 판 · 작은 배율 — 오쓰키 390 에서 구운 그림 폭이 7px 라 1.6배로도 11px) · 등 사이 간격도 같은 비로 */
  const W = Math.max(vr.red.size[0] * f * K2, 18 * u), sc = W / vr.red.size[0], lr = W * 0.2;   /* 12-11 퀄리티: 최소 14 → 18px */
  const ex = Math.max(...lamps.map((l) => Math.abs(l.at[0] - ax))) * sc + lr * 1.9, ey = Math.max(...lamps.map((l) => Math.abs(l.at[1] - ay))) * sc + lr * 1.9;
  g.save(); g.translate(foot[0], foot[1]); if (upright) g.rotate(Math.PI / 2);
  /* 누름 바닥 원(퀄리티 12-11 A-1): 머리 둘레 화면 지름 44px — 그림은 작아도 누르는 곳이 보이게 */
  { const k = o.hot ?? 1, R = Math.max(ex, ey, 22 * u); g.beginPath(); g.arc(hx, hy, R, 0, Math.PI * 2); g.fillStyle = red ? 'rgba(120,20,14,0.22)' : `rgba(16,20,24,${0.07 + 0.13 * k})`; g.fill(); g.lineWidth = (0.9 + 0.7 * k) * u; g.strokeStyle = `rgba(255,255,255,${0.18 + 0.37 * k})`; g.stroke(); }   /* 고리 세기 o.hot(12-12 · 평소 옅게 · 열차가 다가오면 진하게) */
  /* 머리 판: 어두운 판 + 바깥 검은 테 + 안쪽 밝은 가는 테(어떤 바닥에서도 떨어져 보이게) */
  /* 신호 상황판(12-28): o.st 'busy' 앞이 막힘 = 노랑 · 'idle' 올 열차 없음 = 옅은 초록 · o.open 세운 열차를 놓아도 됨 = 빨강 옆 초록이 숨 쉼 */
  const busy = !red && o.st === 'busy', idle = !red && o.st === 'idle';
  g.beginPath(); g.roundRect(hx - ex, hy - ey, ex * 2, ey * 2, Math.min(ex, ey));
  g.fillStyle = '#16191e'; g.fill();
  g.lineWidth = 3 * u; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.stroke();
  g.lineWidth = (busy ? 1.8 : 1.2) * u; g.strokeStyle = busy ? '#ffb629' : 'rgba(235,240,246,0.85)'; g.stroke();
  const blink = red && o.redFor < 1000 ? 0.7 + 0.3 * Math.cos(o.redFor / 1000 * Math.PI * 2 * 3) : 1;
  for (const l of lamps) {
    const lx = hx + (l.at[0] - ax) * sc, ly = hy + (l.at[1] - ay) * sc, open = red && o.open && !l.red, on = l.red === red || open;
    if (on && (busy || open || o.st === 'clear')) {
      /* 불빛 번짐: 노랑 = 막힘 · 초록 = 비었음(놓아도 됨이면 숨 쉬듯) */
      const k = open ? 0.55 + 0.35 * Math.sin((o.now || 0) / 130) : busy ? 0.6 : 0.4, R = lr * (open ? 5 : 3.6), c = busy ? '255,182,41' : '40,232,180';
      const gr = g.createRadialGradient(lx, ly, lr * 0.6, lx, ly, R);
      gr.addColorStop(0, `rgba(${c},${k})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, R, 0, Math.PI * 2); g.fill();
    }
    if (on && red && l.red) {
      /* 빨간 빛 번짐 */
      const gr = g.createRadialGradient(lx, ly, lr * 0.6, lx, ly, lr * 4.2);
      gr.addColorStop(0, `rgba(255,70,50,${0.6 * blink})`); gr.addColorStop(1, 'rgba(255,70,50,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, lr * 4.2, 0, Math.PI * 2); g.fill();
    }
    g.beginPath(); g.arc(lx, ly, lr, 0, Math.PI * 2);
    g.fillStyle = on ? (l.red ? `rgba(255,${Math.round(60 + 40 * (1 - blink))},45,1)` : busy ? '#ffb629' : idle ? '#12836f' : '#19d3b0') : (l.red ? '#4a1d1a' : '#173a35');
    g.fill();
    if (on) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(lx - lr * 0.3, ly - lr * 0.3, lr * 0.35, 0, Math.PI * 2); g.fill(); }
  }
  g.restore();
  return { lr, ex, ey };
}
/* 둘레 바닥 어둡게(신호기 그림 · 머리보다 먼저) — 발과 머리 사이 가운데 · 반지름은 화면 px 기준 */
export function drawSignalShade(g, S, V, footAt, upright, u) {
  const p0 = BK.sig.places.get(S);
  if (!p0) return;
  const G = sigGeom(V), foot = footAt || p0.foot;
  const hdx = upright ? -G.hdy : G.hdx, hdy = upright ? G.hdx : G.hdy;
  const cx = foot[0] + hdx * 0.8, cy = foot[1] + hdy * 0.8, R = 24 * u;   /* 머리 둘레 화면 약 24px */
  const gr = g.createRadialGradient(cx, cy, R * 0.3, cx, cy, R);
  gr.addColorStop(0, 'rgba(10,14,20,0.34)'); gr.addColorStop(1, 'rgba(10,14,20,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
}
/* 빨강일 때 바닥 정지 막대: 열차가 서는 자리(signals.json stop 에 가장 가까운 게임 곡선 점 · at = [x, y, 선로 방향]) · 선로에 가로 */
export function drawStopBar(g, at, u) {
  if (!at) return;
  const [x, y, ang] = at, nx = -Math.sin(ang), ny = Math.cos(ang), L = Math.max(15, 7 * u), w = 3.2 * u;   /* 선로 폭(레일 ±8.5)을 넘게 · 화면 약 14px × 3px */
  g.save(); g.lineCap = 'round';
  g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = w + 2.4 * u; g.beginPath(); g.moveTo(x - nx * L, y - ny * L); g.lineTo(x + nx * L, y + ny * L); g.stroke();
  g.strokeStyle = '#ff3b2f'; g.lineWidth = w; g.beginPath(); g.moveTo(x - nx * L, y - ny * L); g.lineTo(x + nx * L, y + ny * L); g.stroke();
  g.restore();
}

/* ---------- 새 시트(gk-birds · 위 · 옆) — 자연 효과 새 떼 · 옆 띠 새 ---------- */
export async function loadBirds(base = 'assets/track/birds/') {
  const B = { kinds: {}, side: {} };
  const J = await json(base + 'birds.json');
  await Promise.all(Object.entries(J.kinds).map(async ([k, kd]) => {
    const t = kd.views.top, s = kd.views.side;
    const [tj, ti, ts, sj, si] = await Promise.all([json(base + t.json), img(base + t.lit), t.shadow ? img(base + t.shadow) : null, json(base + s.json), img(base + s.lit)]);
    const fold = t.check && t.check.shape ? t.check.shape.folded : undefined;   /* 접힘 장(flap 안 번호) — 물결 비행 */
    if (tj && ti) B.kinds[k] = { json: tj, img: ti, shadow: ts, drawScale: t.drawScale, folded: fold };
    if (sj && si) B.side[k] = { json: sj, img: si };
  }));
  BK.birds = B;
  return B;
}

/* ---------- 옆모습 역 띠 4층 + 승객(window.js 가 그림) ---------- */
export { tint };
/* 역마다 승객 구성(12-11 총괄) — 그림은 공용 8종 그대로 · 색만 바꾼 변형(겨울 외투)
   노베야마 = 시골역(등산객 · 할머니 · 통학생 많이) / 오쓰키 = 출퇴근 · 등산객(배낭 · 지팡이) · 갈아타는 줄 / 후지산 = 초겨울 관광객(긴 겨울 외투 · 캐리어) · 등산 차림은 적게(비시즌) */
/* 구성 표는 역 설정 한 곳(stations.js · pax 칸) */
export const PAX_ST = Object.fromEntries(Object.entries(STATIONS).map(([k, v]) => [k, v.pax || { mix: PAX_MIX }]));
export { PAX_MIX };
/* 겨울 외투(관광객 그림 색 바꿈): 몸통 띠(키의 18~56%)의 밝은 베이지 겉옷 → 짙은 외투색(명암 그대로) · 허벅지까지 내려 긴 외투로(같은 띠 아래 청바지 위쪽) */
const COATS = { tourist_w0: [46, 58, 85], tourist_w1: [107, 42, 51], tourist_w2: [150, 112, 72], tourist_w3: [52, 54, 60] };
function winterCoat(im, frames, rgb) {
  const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const D = g.getImageData(0, 0, c.width, c.height), a = D.data, W = c.width;
  for (const [fx, fy, fw, fh] of frames) {
    for (let y = Math.floor(fy + fh * 0.18); y < fy + fh * 0.68; y++) for (let x = fx; x < fx + fw; x++) {
      const i = (y * W + x) * 4; if (a[i + 3] < 100) continue;
      const r = a[i] / 255, gg = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), s = mx ? (mx - mn) / mx : 0;
      let h = 0; if (mx > mn) h = mx === r ? ((gg - b) / (mx - mn)) / 6 : mx === gg ? (2 + (b - r) / (mx - mn)) / 6 : (4 + (r - gg) / (mx - mn)) / 6; if (h < 0) h += 1;
      const coat = y < fy + fh * 0.56 ? (h > 0.04 && h < 0.17 && s < 0.32 && mx > 0.55) : (h > 0.52 && h < 0.7 && s > 0.2 && mx > 0.25 && mx < 0.8);   /* 위: 베이지 겉옷 · 아래: 청바지 위쪽 → 긴 외투 */
      if (!coat) continue;
      const k = Math.min(1.25, mx / (y < fy + fh * 0.56 ? 0.82 : 0.55));
      a[i] = Math.min(255, rgb[0] * k); a[i + 1] = Math.min(255, rgb[1] * k); a[i + 2] = Math.min(255, rgb[2] * k);
    }
  }
  g.putImageData(D, 0, 0);
  return c;
}
/* 옆 띠는 역별 폴더(side/<역>/ · track_sync.sh) · 승객은 역 공용 */
export async function loadSide(base = 'assets/track/', st = 'nobeyama') {
  const t0 = performance.now();
  const SB = base + 'side/' + st + '/';
  const side = await json(SB + 'side.json');
  const S = { json: side, img: {} };
  await Promise.all(['back', 'train', 'front', 'front_open'].map((k) => img(SB + side.layers[k].image).then((im) => { S.img[k] = im; })));
  /* 시차 층(아트 side_parallax.py · 없으면 코드 임시 층) */
  try {
    const pj = await json(SB + 'parallax/parallax.json');
    const ims = await Promise.all(pj.layers.map((L) => img(SB + 'parallax/' + L.src)));
    S.par = { json: pj, img: Object.fromEntries(pj.layers.map((L, i) => [L.name, ims[i]])) };
  } catch (e) { S.par = null; }
  BK.side = S;
  BK.sideReady = !!(S.img.back && S.img.train && S.img.front && S.img.front_open);
  BK.sideMs = Math.round(performance.now() - t0);
  /* 승객은 첫 도착 전에만 있으면 됨 — 판이 뜬 뒤에 이어서 받음 · 역마다 구성(PAX_ST) */
  const cfg = PAX_ST[st] || PAX_ST.nobeyama;
  const P = { kinds: {}, mix: cfg.mix, transfer: cfg.transfer || 0 };
  const baseKinds = [...new Set(Object.keys(cfg.mix).map((k) => k.replace(/_w\d$/, '')))];
  await Promise.all(baseKinds.map(async (k) => {
    const [j, im] = await Promise.all([json(base + 'passengers/' + k + '.json'), img(base + 'passengers/' + k + '_lit.png')]);
    if (im) P.kinds[k] = { json: j, sp: j.sprites[k], img: im };
  }));
  for (const k of Object.keys(cfg.mix)) {
    const m = k.match(/^(\w+)_w\d$/);
    if (m && P.kinds[m[1]] && COATS[k]) { const B = P.kinds[m[1]]; P.kinds[k] = { ...B, img: winterCoat(B.img, B.json.frames, COATS[k]) }; }
  }
  BK.pax = P;
  BK.paxReady = Object.keys(P.kinds).length > 0;
  BK.paxMs = Math.round(performance.now() - t0);
  return S;
}
