/* 궤도 스위치 — 자연 효과 연결(gamekit fx/nature 사본 · 버전 고정 lib/gamekit/GAMEKIT.json)
   대표 12-10 "자연에 줄 수 있는 효과" · 핵심 = 열차가 지나갈 때 반응(눌린 풀 · 먼지 · 마른 잎 · 새 떼)
   그리는 자리: 판 바닥(구운 그림) 바로 위 · 진로 띠 · 분기기 · 열차 · 신호기 · 누름 고리보다 아래(그림 = 판정)
   바닥에 구운 판정 그림(목적지 색 띠 · 목적지 판 · 번선 표지)은 keepOut 으로 잘라냄
   식생 가림 그림: 아트 채널 board_veg.png(tools/track · 12-10) · 없으면 구운 판 색에서 풀색만 골라 임시로
   끄기 ?nature=0 · 품질 ?nature=1(가볍게) · 기본은 auto(느리면 저절로 줄임) */
import { createNature } from '../../lib/gamekit/fx/nature/nature.js?v=63fb23bf49';
import { BK } from './baked.js?v=63fb23bf49';

const K = 5.5;
let N = null, smokeAt = new Map(), lastNow = 0, frameMs = 16;

/* 구운 판에서 풀 · 작물(초록) 화소만 흰색으로 — 반 크기 */
function vegFromBoard(img) {
  const w = Math.round((img.naturalWidth || img.width) / 2), h = Math.round((img.naturalHeight || img.height) / 2);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], gg = a[i + 1], b = a[i + 2];
    const green = gg > r + 6 && gg > b + 14 && gg > 70;
    a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = green ? 255 : 0;
  }
  g.putImageData(d, 0, 0);
  return c;
}

/* 아트 채널(board_veg.png 회색: 풀 1 · 작물 0.7 · 나무 꼭대기 0.5) → 흰색 + 알파 = 값 */
function vegFromChannel(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const v = a[i]; a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = v; }
  g.putImageData(d, 0, 0);
  return c;
}

export function natureMode(qs) {
  const v = qs.get('nature');
  if (v === '0') return 'off';
  return v === '1' ? 1 : v === '2' ? 2 : 'auto';
}

/* 판이 읽힌 뒤 한 번: 경계 · 지킬 자리 · 식생 · 새 앉을 자리 */
/* 전 구간 전화된 역(후지산): 디젤 배기 없음 */
let ELECTRIC = false;
export const setElectric = (v) => { ELECTRIC = !!v; };

export function initNature({ mode, keepRects, trackPts, sound, leafFall = 0, snowFall = 0, petalFall = 0, rainFall = 0, heatHaze = 0, cloudShadow = 0.3, grassWave = 1, avoid = [], px = 1 }) {
  if (mode === 'off' || !BK.ready) { N = null; return null; }
  const [bx, by, bw, bh] = BK.board.rect;
  const veg = BK.veg ? vegFromChannel(BK.veg) : vegFromBoard(BK.board.img);
  const vg = veg.getContext('2d').getImageData(0, 0, veg.width, veg.height).data;
  const isGrass = (x, y) => { const qx = Math.floor((x - bx) / bw * veg.width), qy = Math.floor((y - by) / bh * veg.height); if (qx < 0 || qy < 0 || qx >= veg.width || qy >= veg.height) return false; return vg[(qy * veg.width + qx) * 4 + 3] > 170; };   /* 풀(1) · 밭(0.7)에만 앉음 — 나무 꼭대기(0.5) · 길 · 자갈 X */
  /* 판정 자리(분기기 · 신호기 등 · 기둥 · 차단기 누름 자리) 둘레 비움 — avoid = [[x, y, 반지름]] */
  const offJudge = (x, y) => avoid.every(([ax, ay, ar]) => (x - ax) ** 2 + (y - ay) ** 2 > ar * ar);
  const nearTrack = (x, y) => { let m = 1e9; for (const [tx, ty] of trackPts) { const d = (tx - x) ** 2 + (ty - y) ** 2; if (d < m) m = d; } return Math.sqrt(m) / K; };
  N = createNature({
    bounds: { x0: bx, y0: by, x1: bx + bw, y1: by + bh }, unit: K, windDir: -0.35, quality: mode, seed: 11, flocks: 4, leafFall, snowFall, petalFall, rainFall, heatHaze, cloudShadow, grassWave,   /* 풀 물결 세기(gamekit 0.9.10 · 밤 · 저녁 판 0.2) */   /* 가을 역: 나무 꼭대기 잎 날림(gamekit 0.9.1) · 초겨울 역: 가벼운 눈발(0.9.4) · 봄 꽃잎 · 장마 비(0.9.6) */
    perch: (x, y) => { if (!isGrass(x, y) || !offJudge(x, y)) return false; const d = nearTrack(x, y); return d > 6 && d < 30; },
  });
  N.keepOut(keepRects);
  N.setVegMask(veg, [bx, by, bw, bh], 1);
  /* 그림자 방향: 판 그림에서 잰 값(화면 오른쪽 아래 · 길이 = 키 × 1.11 · 해 높이 42°) — 가로판은 화면 기준 같으므로 세상에선 90° 돈 방향 */
  const land = BK.set === 'land', SD = land ? [-0.423, 0.906] : [0.906, 0.423];
  N.setShadow(SD);
  /* 나무 끝 흔들림: 줄기 점(trees.json) 둘레 잎 덩어리 + 그 그림자를 판 그림에서 잘라 바람 쪽으로 살짝 밂 */
  if (BK.trees && BK.board.img) {
    /* 나무가 많은 판(오쓰키 1032그루)은 큰 나무 320그루만 흔듦 — 한 그루 = 그림 조각 2장(잎 · 그림자)이라 프레임 일이 그루 수에 비례
       (12-11: 판 맞춤을 키워 화면 배율이 30~35% 커지자 480그루로는 95% 프레임이 8ms 언저리 → 320) */
    const TT = BK.trees.length > 320 ? BK.trees.slice().sort((a, b) => b.h - a.h).slice(0, 320) : BK.trees;
    N.setTrees(BK.board.img, [bx, by, bw, bh], TT.map((q) => {
      const r = Math.max(1.2, 0.17 * q.h) * K, L = 1.11 * q.h * K;
      return { x: q.v[0], y: q.v[1], r, sh: [SD[0] * L, SD[1] * L], sw: r * 0.75 };
    }), { sway: 0.7 * K });   /* 잔잔할 때 약 0.2 m · 돌풍 때 0.7 m(판 위 화면 1~2 px) */
  }
  /* 새 시트(gk-birds) — 크기는 화면 기준 · 가로로 돌린 판은 화면 위 = 세상 +x */
  N.setBirdScale(px); N.setLift(land ? [1, 0] : [0, -1]);
  if (BK.birds) N.setBirds({ kinds: BK.birds.kinds, side: BK.birds.side, crow: 0.25 });
  if (sound) { N.on('birds', sound.birds); N.on('gust', sound.gust); }
  return N;
}

export const nature = () => N;

/* 매 프레임: 갱신 + 바닥 · 공중(세상 행렬이 걸린 캔버스) */
export function drawNature(g, now) {
  if (!N) return;
  const dt = lastNow ? (now - lastNow) / 1000 : 0;
  if (lastNow) frameMs = frameMs * 0.9 + (now - lastNow) * 0.1;
  lastNow = now;
  N.update(dt, frameMs);
  N.drawGround(g);
  N.drawAir(g);
}

/* 열차 위치(움직이는 것만 반응) + 디젤 배기(0.3초마다 · 지붕 뒤쪽) */
export function feedTrains(trains, poses, now) {
  if (!N) return;
  const hw = (BK.train ? BK.train.wid : 30) / 2 / K, hl = (BK.train ? BK.train.len : 72) / 2 / K;
  for (const t of trains) {
    if (t.state === 'gone') continue;
    const q = poses.get(t.id);
    if (!q) continue;
    const moving = t.state === 'moving';
    N.trainAt(t.id, q.x, q.y, q.ang, moving ? 1 : 0, { halfWidth: hw, halfLength: hl });
    if (moving && !ELECTRIC && now - (smokeAt.get(t.id) || 0) > 300) { smokeAt.set(t.id, now); N.exhaust(q.x - Math.cos(q.ang) * hl * K * 0.35, q.y - Math.sin(q.ang) * hl * K * 0.35, t.kind === 'X' ? 1.2 : 1); }
  }
}
