/* gamekit 자연 효과(nature) — 위에서 본 판 · 옆 띠에 얹는 바람 · 구름 · 풀 · 새 (2026-12-10 · 처음 쓰는 게임: 스위치맨)
   우리가 처음부터 짠 코드(외부 효과 코드 · 자료 없음). 캔버스 2D · 의존 없음.

   바람 하나를 모든 효과가 같이 씀(방향 + 세기 + 돌풍) → 소리(바람 · 새)도 nature.wind 를 읽어 같은 방향으로
   그리는 자리: 게임이 '세상 좌표 행렬'을 걸어 둔 캔버스에 그림(판 바닥 바로 위 · 판정 그림 아래)
     drawGround(g)  구름 그림자 · 풀 물결(식생 가림 그림이 있을 때) · 눌린 풀 자국
     drawAir(g)     바람 줄 · 먼지 · 마른 잎 · 배기 연기 · 새(그림자 포함)
     drawSky(g, rect, horizon)  옆 띠 하늘 구름(화면 px)
   판정 보호: keepOut([[x, y, w, h], …]) 세상 사각형 안에는 아무것도 안 그림(목적지 색 띠 · 판 · 누름 자리 같은 것)
   열차 반응(손맛): trainAt(id, x, y, ang, speed) 를 매 프레임 — 선로 옆 풀이 눌렸다 일어나고 · 먼지 · 마른 잎 · 가까운 새 떼가 날아오름
   나무 끝 흔들림(0.8.1): setTrees(판 그림, 세상 사각형, [{ x, y, r, sh }]) — 판 그림에서 잎 덩어리(원)와 그 그림자(긴 타원)를 잘라
     바람 쪽으로 살짝 밀어 다시 그림(꼭대기만 움직이는 느낌 · 그림자도 같이) · 돌풍이 숲 위를 물결처럼 지나감 · 판정 사각형에 걸리는 나무는 뺌
   잎 날림(0.9.1): opt.leafFall(0~1 · 기본 0) — setTrees 한 나무 꼭대기에서 잎이 떨어져 바람 따라 흩날림(돌풍 때 더) · 색 opt.leafColors · setLeafFall(v) 로 바꿈 · 판정 사각형 안에서는 안 생기고 안 그림
   눈발(0.9.4): opt.snowFall(0~1 · 기본 0) — 가벼운 눈송이가 판 위 높이에서 바람 따라 비스듬히 내려와 땅에 닿으면 사라짐(잎 날림과 같은 꼴 · 판정 사각형 안에서는 안 생기고 안 그림)
     setSnowFall(v) 로 바꿈 · 옆 띠는 drawSideSnow(g, w, h, keep) — 화면 px 에 가까운/먼 눈송이 두 겹(keep = [[x, y, w, h]] 화면 사각형은 비움)
   내리는 것(0.9.6): 눈발과 같은 틀에 꽃잎 · 비 — opt.petalFall · opt.rainFall(0~1) · opt.petalColors · opt.rainColor('r,g,b') · setFall('snow'|'petal'|'rain', v) · setPetalFall · setRainFall
     꽃잎: 나무(setTrees) 꼭대기에서 60% · 크게 나풀거리며 돌고 뒤집힘 · 돌풍 때 더 · 땅에 닿으면 잠깐 앉았다 옅어짐 / 비: 빠른 가는 줄 · 땅에 닿으면 작은 고리
     옆 띠는 drawSideFall(g, w, h, keep) 하나가 세 종류를 다 그림(drawSideSnow 는 같은 함수의 예전 이름)
   구름 그림자(0.9.9): opt.cloudShadow(기본 0.3 · 밤 판 0) · setCloudShadow(v)
   풀 물결 세기(0.9.10): opt.grassWave(0~1 · 기본 1 = 예전 그대로) · setGrassWave(v) — 밤 · 저녁 판은 0.2 쯤(밝은 띠가 판 위로 흐르면 비처럼 보임)
   아지랑이(0.9.8 · 한여름 하이지마): opt.heatHaze(0~1 · 기본 0) · setHeatHaze(v) · setHazeRects([[x, y, w, h], …] 세상 사각형 — 뜨거운 자갈 마당)
     판: 그 사각형 안에 아주 옅은 흔들리는 빛 줄(판정 사각형 안 X · 품질 1 이상) / 옆 띠: drawSideHaze(g, y0, y1, amp) — 이미 그린 띠 그림의 y0 ~ y1(CSS px) 줄을
     좌우로 몇 px 흔들어 다시 그림(아래로 갈수록 셈 · 땅 위 뜨거운 공기) — 띠를 다 그린 뒤 · 열차 · 글자 전에 부름
   새 그림(0.9.2): setBirds({ kinds: { sparrow: { img, shadow, json, drawScale, pivot }, crow: {…} }, crow: 0.25 }) — gk-birds 시트(위에서 본 그림 · 머리 = 아래)
     앉음 = 쪼기(가끔 멈춤) · 날아오름(한 번) → 날갯짓 ⇄ 활공 · 진행 방향 θ 로 rotate(θ − 90°) · 높이 h 만큼 그림자는 해 쪽 반대로 1.11 h · 새는 화면 위로 0.208 h(12° 기울기)
     크기는 화면 기준: setBirdScale(세상 단위 / CSS px) · 화면 위 방향 setLift([x, y]) (가로로 돌린 판은 [1, 0]) · 그림 없으면 예전 V 선
     0.9.3: 참새 6~12마리 무리 · 물결 비행(날갯짓 → 접힘 장 kinds.<종류>.folded(flap 안 번호) 로 살짝 떨어짐) · 날아다니는 시간 4초 · 1.5~4.5초 뒤 다시 내려앉음
     옆 띠 새: drawSideBirds(g, w, h, horizon, kp) — 가끔 한 무리가 하늘을 가로지름(옆 시트 E · W 는 뒤집기) · kp = 띠 CSS px / 옆 그림 1 px(ppm 48 기준) · 참새 0.25 · 까마귀 0.5 배 = 실제 크기
   그림자 방향: opt.shadow = [x, y](세상 좌표 단위 벡터 · 판 그림의 해와 맞춤) · 판을 돌리면 setShadow([x, y])
   성능: quality 2(전부) · 1(풀 물결 끔 · 입자 절반) · 0(구름 그림자만) — 'auto' 면 프레임 시간을 보고 스스로 내림 */

const TAU = Math.PI * 2;

function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
/* 1차원 부드러운 잡음(돌풍) */
function noise1(seed) {
  const r = rng(seed), v = Array.from({ length: 256 }, r);
  return (t) => { const i = Math.floor(t), f = t - i, a = v[i & 255], b = v[(i + 1) & 255], k = f * f * (3 - 2 * f); return a + (b - a) * k; };
}

/* 구름 그림자 무늬(한 번 굽는 타일 · 가장자리가 이어지게 9칸으로 찍음) */
function cloudTile(size, seed, n = 7) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const cx = r() * size, cy = r() * size, R = size * (0.09 + r() * 0.12), parts = 5 + Math.floor(r() * 5);
    for (let j = 0; j < parts; j++) {
      const x = cx + (r() - 0.5) * R * 1.8, y = cy + (r() - 0.5) * R * 0.9, rr = R * (0.45 + r() * 0.55);
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rr);
        gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x + ox, y + oy, rr, 0, TAU); g.fill();
      }
    }
  }
  return c;
}
/* 풀 물결 무늬: 바람에 수직인 띠(밝음) — 이어지는 타일 */
function waveTile(size, seed) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = rng(seed), img = g.createImageData(size, size), d = img.data;
  const ph = [r() * TAU, r() * TAU, r() * TAU];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * TAU, v = y / size * TAU;
    let k = 0.55 * Math.sin(u * 2 + Math.sin(v * 1 + ph[0]) * 0.9) + 0.3 * Math.sin(u * 5 + v * 1 + ph[1]) + 0.15 * Math.sin(u * 9 - v * 2 + ph[2]);
    k = Math.max(0, k);
    const i = (y * size + x) * 4; d[i] = 255; d[i + 1] = 252; d[i + 2] = 225; d[i + 3] = Math.round(255 * Math.pow(k, 1.6));
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function createNature(opt = {}) {
  const seed = opt.seed ?? 7;
  const r = rng(seed * 31 + 5);
  const gustN = noise1(seed * 13 + 1);
  const dir0 = opt.windDir ?? -0.35;                  /* 라디안 · 세상 좌표(0 = +x 동쪽) — 기본: 서북서에서 불어 동남동으로 */
  const base = opt.windBase ?? 0.45, gustAmp = opt.gust ?? 0.45;
  const unit = opt.unit ?? 1;                         /* 세상 1 m 가 몇 단위인가(입자 크기 · 속도 기준) */
  const bounds = opt.bounds || { x0: 0, y0: 0, x1: 1000, y1: 1000 };
  let quality = opt.quality === 'auto' || opt.quality === undefined ? 2 : opt.quality;
  const auto = opt.quality === 'auto' || opt.quality === undefined;
  const W = { dir: dir0, x: Math.cos(dir0), y: Math.sin(dir0), strength: base, gust: 0 };
  let shd = opt.shadow || [0.55, 0.83];             /* 새 · 입자 그림자가 떨어지는 방향(세상) */
  let trees = null;
  let birdArt = null, birdPx = 1, liftDir = [0, -1];   /* 새 시트 · 세상 단위 / CSS px · 화면 위 방향(세상) */
  const sideBirds = []; let sideNext = 4;
  let leafFall = opt.leafFall ?? 0, fallAcc = 0;
  const leafCols = opt.leafColors || ['#c9502c', '#d9822b', '#e0b03a', '#a8402a', '#b8733a'];
  /* 내리는 것(0.9.6): 눈 · 꽃잎 · 비 — 같은 틀(판 위 높이 z 에서 바람 따라 내려와 땅에 닿음 · 옆 띠 두 겹) · 종류마다 양(0~1) · 상한(품질 0/1/2) */
  const FALL = { snow: { cap: [0, 60, 150], side: [0, 36, 90] }, petal: { cap: [0, 40, 90], side: [0, 20, 50] }, rain: { cap: [0, 90, 220], side: [0, 50, 120] } };
  const fall = { snow: opt.snowFall ?? 0, petal: opt.petalFall ?? 0, rain: opt.rainFall ?? 0 };
  const fAccB = { snow: 0, petal: 0, rain: 0 }, fAccS = { snow: 0, petal: 0, rain: 0 };
  const petalCols = opt.petalColors || ['#f6b9cc', '#f0a0ba', '#fbd6e2', '#e98aa9', '#fff4f7'];   /* 하늘 · 흰 눈 산 앞에서도 보이게 분홍을 조금 짙게 */
  const rainCol = opt.rainColor || '205,218,235';
  let cloudA = opt.cloudShadow ?? 0.3, grassA = opt.grassWave ?? 1; let heat = opt.heatHaze ?? 0, hazeRects = [];      /* 아지랑이(0.9.8) */
  const flakes = [], sideFlakes = [], rests = [];   /* rests: 땅에 앉은 꽃잎(잠깐 · 옅어짐) · 빗방울 튐 고리 */
  let t = 0;
  const cloud = cloudTile(512, seed + 3), wave = waveTile(256, seed + 9);
  let cloudPat = null, wavePat = null, patCtx = null;
  let veg = null;                                     /* { img, rect:[x,y,w,h], off, og } */
  let keep = [];
  const dust = [], leaves = [], smoke = [], lines = [], marks = [];
  const flocks = [];
  const trains = new Map();
  const on = { birds: null, gust: null };
  let ft = [], lastAuto = 0;

  function pats(g) {
    if (patCtx !== g) { cloudPat = g.createPattern(cloud, 'repeat'); wavePat = null; patCtx = g; }
  }
  function inKeep(x, y, pad = 0) { for (const [kx, ky, kw, kh] of keep) if (x > kx - pad && x < kx + kw + pad && y > ky - pad && y < ky + kh + pad) return true; return false; }
  /* 판정 보호 잘라내기: 판 전체 − 지킬 사각형(evenodd) */
  function clipKeep(g) {
    const p = new Path2D();
    p.rect(bounds.x0 - 4000, bounds.y0 - 4000, bounds.x1 - bounds.x0 + 8000, bounds.y1 - bounds.y0 + 8000);
    for (const [x, y, w, h] of keep) p.rect(x, y, w, h);
    g.clip(p, 'evenodd');
  }

  /* 새 떼: 판 안 풀밭 자리에 앉아 있다가 열차가 다가오면 날아오름 */
  function seatFlock(f) {
    f.x = undefined;
    for (let k = 0; k < 60; k++) {
      const x = bounds.x0 + r() * (bounds.x1 - bounds.x0), y = bounds.y0 + r() * (bounds.y1 - bounds.y0);
      if (inKeep(x, y, 40 * unit / 5.5)) continue;
      if (opt.perch && !opt.perch(x, y)) continue;
      f.x = x; f.y = y; break;
    }
    if (f.x === undefined || (opt.perch && !opt.perch(f.x, f.y)) || inKeep(f.x, f.y, 40 * unit / 5.5)) { f.state = 'gone'; f.t0 = t; return; }   /* 앉을 자리를 못 찾으면 이번엔 없음(판정 자리 위에 앉지 않게) */
    f.state = 'sit'; f.t0 = t;
    f.kind = birdArt && r() < (birdArt.crow ?? 0.25) && birdArt.kinds.crow ? 'crow' : 'sparrow';
    /* 그림 새(0.9.3): 참새 6~12마리 무리 · 까마귀 1~2 — 무리 크기만큼 넓게(화면 px) 흩어 앉음 */
    if (birdArt) f.n = f.kind === 'crow' ? 1 + Math.floor(r() * 2) : 6 + Math.floor(r() * 7);
    const sp = birdArt ? (f.kind === 'crow' ? 40 : 22 + f.n * 2.2) * birdPx / 22 : 1;
    f.birds = Array.from({ length: f.n }, () => ({ dx: (r() - 0.5) * 22 * sp, dy: (r() - 0.5) * 15 * sp, ph: r() * TAU, vx: 0, vy: 0, z: 0, peck: r() * 3, hd: r() * TAU }));
    if (opt.perch) f.birds = f.birds.filter((b) => opt.perch(f.x + b.dx, f.y + b.dy) && !inKeep(f.x + b.dx, f.y + b.dy, 4 * unit));
    if (!f.birds.length) { f.state = 'gone'; f.t0 = t; }
  }
  for (let i = 0; i < (opt.flocks ?? 3); i++) { const f = { n: 3 + Math.floor(r() * 4) }; seatFlock(f); flocks.push(f); }

  function update(dt, frameMs) {
    dt = Math.max(0, Math.min(0.1, dt));
    t += dt;
    const gst = Math.max(0, gustN(t * 0.35) * 1.4 - 0.45);
    const was = W.gust;
    W.gust = Math.min(1, gst);
    W.strength = base + gustAmp * W.gust;
    W.dir = dir0 + (gustN(t * 0.07 + 50) - 0.5) * 0.35;
    W.x = Math.cos(W.dir); W.y = Math.sin(W.dir);
    if (on.gust && was < 0.55 && W.gust >= 0.55) on.gust(W);
    const wv = 14 * unit * W.strength;              /* 바람 속도(세상 단위/초) */
    /* 바람 줄: 돌풍일 때 더 */
    const wantLines = quality >= 1 ? Math.round((quality === 2 ? 4 : 2) * (0.4 + W.gust)) : 0;
    if (lines.length < wantLines && r() < dt * 3) {
      const x = bounds.x0 + r() * (bounds.x1 - bounds.x0), y = bounds.y0 + r() * (bounds.y1 - bounds.y0);
      lines.push({ x, y, life: 0, max: 1.4 + r() * 1.2, len: (30 + r() * 40) * unit / 5.5 * 5.5, amp: 3 + r() * 4, ph: r() * TAU });
    }
    for (const L of lines) { L.life += dt; L.x += W.x * wv * 2.4 * dt; L.y += W.y * wv * 2.4 * dt; }
    for (let i = lines.length - 1; i >= 0; i--) if (lines[i].life > lines[i].max) lines.splice(i, 1);
    const step = (arr, drag) => { for (let i = arr.length - 1; i >= 0; i--) { const p = arr[i]; p.life += dt; p.x += (p.vx + W.x * wv * p.w) * dt; p.y += (p.vy + W.y * wv * p.w) * dt; p.vx *= drag; p.vy *= drag; if (p.spin !== undefined) p.rot += p.spin * dt; if (p.life > p.max) arr.splice(i, 1); } };
    /* 잎 날림: 나무 꼭대기에서 바람 따라(돌풍 때 더 · 입자 상한) */
    if (leafFall > 0 && trees && trees.items.length && quality >= 1) {
      const cap = quality === 2 ? 70 : 28;
      fallAcc += dt * leafFall * Math.min(40, trees.items.length * 0.05) * (0.25 + 1.6 * W.gust);
      while (fallAcc >= 1) {
        fallAcc -= 1;
        if (leaves.length >= cap) continue;
        const it = trees.items[Math.floor(r() * trees.items.length)], a = r() * TAU, d = Math.sqrt(r()) * (it.r || 2 * unit) * 0.8;
        const px = it.x + Math.cos(a) * d, py = it.y + Math.sin(a) * d;
        if (inKeep(px, py, unit)) continue;
        leaves.push({ x: px, y: py, vx: (r() - 0.5) * 1.2 * unit, vy: (r() - 0.5) * 1.2 * unit, w: 0.55 + r() * 0.45, life: 0, max: 2.4 + r() * 2.6, rot: r() * TAU, spin: (r() - 0.5) * 7, s: (0.4 + r() * 0.35) * unit, c: leafCols[Math.floor(r() * leafCols.length)] });
      }
    }
    step(dust, 0.92); step(leaves, 0.97); step(smoke, 0.96);
    /* 내리는 것 — 판: 눈 6~12 m · 초속 0.9~1.4 m(바람 0.35 배) / 꽃잎 나무 꼭대기(나무가 있으면 60%) 또는 4~8 m · 초속 0.45~0.75 m · 크게 나풀거리며 돌고 · 땅에 닿으면 1.5~3.5초 앉았다 옅어짐
       / 비 10~14 m · 초속 9~12 m(바람 0.12 배) · 땅에 닿으면 작은 고리로 튐 · 모두 판정 사각형(keepOut) 안은 안 생기고 안 그림 */
    if (quality >= 1) for (const kind of ['snow', 'petal', 'rain']) {
      const amt = fall[kind]; if (!(amt > 0)) continue;
      const cap = FALL[kind].cap[quality], scap = FALL[kind].side[quality];
      const nOf = (k) => { let n = 0; for (const p of k) if (p.kind === kind) n++; return n; };
      fAccB[kind] += dt * amt * cap / (kind === 'rain' ? 1.2 : kind === 'petal' ? 9 : 7) * (kind === 'petal' ? 0.5 + 1.2 * W.gust : 1);
      let nb = fAccB[kind] >= 1 ? nOf(flakes) : 0;
      while (fAccB[kind] >= 1) {
        fAccB[kind] -= 1;
        if (nb >= cap) continue;
        let x = bounds.x0 + r() * (bounds.x1 - bounds.x0), y = bounds.y0 + r() * (bounds.y1 - bounds.y0), z;
        if (kind === 'petal' && trees && trees.items.length && r() < 0.6) {
          const it = trees.items[Math.floor(r() * trees.items.length)], a = r() * TAU, d = Math.sqrt(r()) * (it.r || 2 * unit) * 0.8;
          x = it.x + Math.cos(a) * d; y = it.y + Math.sin(a) * d; z = 3 + r() * 3;
        }
        if (inKeep(x, y, unit)) continue;
        if (kind === 'snow') flakes.push({ kind, x, y, z: 6 + r() * 6, vz: 0.9 + r() * 0.5, w: 0.25 + r() * 0.2, ph: r() * TAU, s: (0.16 + r() * 0.14) * unit, life: 0 });
        else if (kind === 'petal') flakes.push({ kind, x, y, z: z ?? 4 + r() * 4, vz: 0.45 + r() * 0.3, w: 0.5 + r() * 0.3, ph: r() * TAU, s: (0.45 + r() * 0.25) * unit, rot: r() * TAU, spin: (r() - 0.5) * 6, c: petalCols[Math.floor(r() * petalCols.length)], life: 0 });
        else flakes.push({ kind, x, y, z: 10 + r() * 4, vz: 9 + r() * 3, w: 0.12, ph: 0, s: 0.11 * unit, life: 0 });
        nb++;
      }
      /* 옆 띠(화면 비율 좌표 0~1): 먼 겹(작고 느림) · 가까운 겹(크고 빠름) */
      fAccS[kind] += dt * amt * scap / (kind === 'rain' ? 0.8 : kind === 'petal' ? 7 : 5);
      let ns = fAccS[kind] >= 1 ? nOf(sideFlakes) : 0;
      while (fAccS[kind] >= 1) {
        fAccS[kind] -= 1;
        if (ns >= scap) continue;
        const near = r() < 0.3;
        if (kind === 'snow') sideFlakes.push({ kind, x: r() * 1.2 - 0.1, y: -0.05, vy: near ? 0.22 + r() * 0.1 : 0.09 + r() * 0.06, vx: near ? 0.05 : 0.02, s: near ? 1.6 + r() * 0.9 : 0.7 + r() * 0.6, ph: r() * TAU, a: near ? 0.9 : 0.65 });
        else if (kind === 'petal') sideFlakes.push({ kind, x: r() * 1.3 - 0.2, y: -0.05 + r() * 0.3, vy: near ? 0.1 + r() * 0.05 : 0.05 + r() * 0.03, vx: near ? 0.1 : 0.05, s: near ? 3.4 + r() * 1.2 : 1.8 + r() * 0.7, ph: r() * TAU, rot: r() * TAU, spin: (r() - 0.5) * 5, c: petalCols[Math.floor(r() * petalCols.length)], a: near ? 0.95 : 0.75 });
        else sideFlakes.push({ kind, x: r() * 1.3 - 0.15, y: -0.1 - r() * 0.2, vy: near ? 1.5 + r() * 0.3 : 1.0 + r() * 0.2, vx: near ? 0.22 : 0.14, s: near ? 1.1 : 0.7, ph: 0, a: near ? 0.5 : 0.32 });
        ns++;
      }
    }
    for (let i = flakes.length - 1; i >= 0; i--) {
      const p = flakes[i]; p.life += dt; p.z -= p.vz * dt;
      if (p.kind === 'petal') {
        p.rot += p.spin * dt;
        p.x += (W.x * wv * p.w + Math.sin(t * 2.1 + p.ph) * 1.4 * unit) * dt; p.y += (W.y * wv * p.w + Math.cos(t * 1.6 + p.ph) * 0.6 * unit) * dt;
      } else { p.x += (W.x * wv * p.w + (p.kind === 'snow' ? Math.sin(t * 1.7 + p.ph) * 0.6 * unit : 0)) * dt; p.y += W.y * wv * p.w * dt; }
      if (p.z <= 0) {
        flakes.splice(i, 1);
        if (p.kind === 'petal' && rests.length < 80 && !inKeep(p.x, p.y, unit)) rests.push({ kind: 'petal', x: p.x, y: p.y, rot: p.rot, s: p.s, c: p.c, life: 0, max: 1.5 + r() * 2 });
        else if (p.kind === 'rain' && quality === 2 && rests.length < 80 && r() < 0.5) rests.push({ kind: 'splash', x: p.x, y: p.y, s: p.s, life: 0, max: 0.35 });
      }
    }
    for (let i = rests.length - 1; i >= 0; i--) { rests[i].life += dt; if (rests[i].life > rests[i].max) rests.splice(i, 1); }
    for (let i = sideFlakes.length - 1; i >= 0; i--) {
      const p = sideFlakes[i], sgn = W.x >= 0 ? 1 : -1;
      p.y += p.vy * dt;
      if (p.kind === 'petal') { p.rot += p.spin * dt; p.x += (p.vx * sgn * (0.5 + W.strength + W.gust) + Math.sin(t * 1.9 + p.ph) * 0.03) * dt; p.y += Math.cos(t * 2.4 + p.ph) * 0.02 * dt; }
      else if (p.kind === 'rain') p.x += p.vx * sgn * (0.5 + W.strength) * dt;
      else p.x += (p.vx * sgn * (0.5 + W.strength) + Math.sin(t * 1.3 + p.ph) * 0.012) * dt;
      if (p.y > 1.05 || p.x < -0.4 || p.x > 1.4) sideFlakes.splice(i, 1);
    }
    for (let i = marks.length - 1; i >= 0; i--) { marks[i].life += dt; if (marks[i].life > marks[i].max) marks.splice(i, 1); }
    /* 새 */
    for (const f of flocks) {
      if (f.state === 'sit') {
        for (const b of f.birds) { b.peck += dt; }
        for (const [, q] of trains) {
          const d = Math.hypot(q.x - f.x, q.y - f.y);
          if (q.speed > 0.2 && d < 26 * unit) {
            f.state = 'fly'; f.t0 = t;
            const ax = f.x - q.x, ay = f.y - q.y, al = Math.hypot(ax, ay) || 1;
            for (const b of f.birds) { const s = (8 + r() * 6) * unit; b.vx = (ax / al) * s + (r() - 0.5) * 3 * unit; b.vy = (ay / al) * s + (r() - 0.5) * 3 * unit; b.z = 0; }
            if (on.birds) on.birds({ x: f.x, y: f.y, n: f.n, wind: W });
            break;
          }
        }
      } else if (f.state === 'fly') {
        let out = true;
        for (const b of f.birds) {
          b.vx += W.x * wv * 0.25 * dt; b.vy += W.y * wv * 0.25 * dt;
          b.dx += b.vx * dt; b.dy += b.vy * dt; b.z = Math.min(1, b.z + dt * 0.9); b.ph += dt * 16;
          const x = f.x + b.dx, y = f.y + b.dy;
          if (x > bounds.x0 - 80 && x < bounds.x1 + 80 && y > bounds.y0 - 80 && y < bounds.y1 + 80) out = false;
        }
        if (out || t - f.t0 > (birdArt ? 4 : 9)) { f.state = 'gone'; f.t0 = t; }
      } else if (t - f.t0 > (birdArt ? 1.5 + r() * 3 : 6 + r() * 6)) seatFlock(f);   /* 그림 새: 날아다니는 시간 짧게 · 금방 다시 내려앉음(앉아 쪼는 시간이 대부분) */
    }
    /* 옆 띠 새: 가끔 한 무리(바람 쪽으로 조금 빠르게) */
    sideNext -= dt;
    if (birdArt && sideNext <= 0 && quality >= 1) {
      sideNext = 10 + r() * 16;
      const crow = birdArt.kinds.crow && r() < 0.35, n = crow ? 1 + Math.floor(r() * 2) : 2 + Math.floor(r() * 4), dir = r() < 0.5 ? 1 : -1, y = 0.25 + r() * 0.45, sp = 0.09 + r() * 0.05;
      for (let i = 0; i < n; i++) sideBirds.push({ kind: crow ? 'crow' : 'sparrow', dir, x: dir > 0 ? -0.08 - i * 0.03 - r() * 0.03 : 1.08 + i * 0.03 + r() * 0.03, y: y + (r() - 0.5) * 0.12, sp: sp * (0.9 + r() * 0.2), ph: r() * TAU, life: 0 });
    }
    for (let i = sideBirds.length - 1; i >= 0; i--) { const b = sideBirds[i]; b.life += dt; b.x += b.dir * b.sp * dt * (1 + 0.3 * W.x * b.dir * W.strength); if (b.x < -0.3 || b.x > 1.3 || b.life > 30) sideBirds.splice(i, 1); }
    /* 열차: 움직인 거리만큼 반응을 뿌림 */
    for (const [id, q] of trains) {
      if (t - q.seen > 0.5) { trains.delete(id); continue; }
    }
    /* 저절로 줄이기: 프레임 시간 평균이 길면 한 단계씩(되돌리지는 않음 — 깜빡임 방지) */
    if (auto && frameMs !== undefined) {
      ft.push(frameMs); if (ft.length > 90) ft.shift();
      if (ft.length >= 90 && t - lastAuto > 3) {
        const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
        if (avg > 22 && quality > 0) { quality--; lastAuto = t; ft = []; }
      }
    }
  }

  function trainAt(id, x, y, ang, speed, o = {}) {
    let q = trains.get(id);
    if (!q) { q = { x, y, acc: 0, seen: t, speed: 0 }; trains.set(id, q); }
    const d = Math.hypot(x - q.x, y - q.y);
    q.x = x; q.y = y; q.seen = t; q.speed = speed;
    if (speed <= 0.05 || quality === 0) return;
    q.acc += d;
    const every = (quality === 2 ? 9 : 16) * unit;
    const halfW = (o.halfWidth ?? 2.2) * unit, back = (o.halfLength ?? 9) * unit;
    const cx = Math.cos(ang), cy = Math.sin(ang), nx = -cy, ny = cx;
    while (q.acc > every) {
      q.acc -= every;
      for (const s of [-1, 1]) {
        /* 눌린 풀: 열차 옆 띠가 잠깐 어둡게 눌렸다 일어남 */
        const mx = x + nx * s * (halfW + 1.6 * unit) - cx * back * 0.3, my = y + ny * s * (halfW + 1.6 * unit) - cy * back * 0.3;
        if (!inKeep(mx, my)) marks.push({ x: mx, y: my, ang, life: 0, max: 1.3, len: every * 1.3, w: 2.2 * unit });
        if (r() < 0.55) {
          const px = x - cx * back + nx * s * halfW, py = y - cy * back + ny * s * halfW;
          dust.push({ x: px, y: py, vx: (nx * s * 2.5 - cx * 1.5) * unit, vy: (ny * s * 2.5 - cy * 1.5) * unit, w: 0.5, life: 0, max: 0.9 + r() * 0.5, r0: 1.4 * unit, r1: 4.5 * unit, c: o.dust || '204,186,150' });
        }
        if (quality === 2 && r() < 0.18) {
          const px = x - cx * back * (0.2 + r() * 0.8) + nx * s * (halfW + r() * 2 * unit), py = y - cy * back * (0.2 + r() * 0.8) + ny * s * (halfW + r() * 2 * unit);
          leaves.push({ x: px, y: py, vx: (nx * s * 4 + (r() - 0.5) * 3) * unit, vy: (ny * s * 4 + (r() - 0.5) * 3) * unit, w: 0.9, life: 0, max: 1.6 + r(), rot: r() * TAU, spin: (r() - 0.5) * 12, s: (0.5 + r() * 0.4) * unit, c: ['#c9a24a', '#b8733a', '#d8c07a', '#8d6a3a'][Math.floor(r() * 4)] });
        }
      }
    }
  }
  /* 배기 연기(디젤 동차): 지붕 배기구 자리에서 한 줌 */
  function exhaust(x, y, k = 1) {
    if (quality === 0) return;
    smoke.push({ x, y, vx: 0, vy: 0, w: 1.1, life: 0, max: 1.6 + r() * 0.8, r0: 1.0 * unit * k, r1: 5.5 * unit * k, c: '214,214,210' });
  }

  function setVegMask(img, rect, scale = 0.5) {
    /* 식생 가림 그림(흰 = 풀 · 밭 작물): 물결 밝음을 여기에만 · 작은 캔버스에서 합성(싸게) */
    const w = Math.max(16, Math.round((img.naturalWidth || img.width) * scale)), h = Math.max(16, Math.round((img.naturalHeight || img.height) * scale));
    const m = document.createElement('canvas'); m.width = w; m.height = h; m.getContext('2d').drawImage(img, 0, 0, w, h);
    const off = document.createElement('canvas'); off.width = w; off.height = h;
    veg = { mask: m, rect, off, og: off.getContext('2d'), wp: null };
  }

  /* 나무: 판 그림(src · 세상 rect 에 깔린 것)에서 잎 덩어리 · 그림자를 잘라 부드러운 가장자리로 */
  function cutPatch(src, rect, cx, cy, a, b, ang) {
    const iw = src.naturalWidth || src.width, ih = src.naturalHeight || src.height, kx = iw / rect[2], ky = ih / rect[3];
    const R = Math.max(a, b) * 1.15;
    const cw = Math.max(2, Math.ceil(2 * R * kx)), ch = Math.max(2, Math.ceil(2 * R * ky));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    g.drawImage(src, (cx - R - rect[0]) * kx, (cy - R - rect[1]) * ky, 2 * R * kx, 2 * R * ky, 0, 0, cw, ch);
    g.globalCompositeOperation = 'destination-in';
    g.translate(cw / 2, ch / 2); g.rotate(ang); g.scale(a * kx, b * ky);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.62, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
    return { c, x: cx - R, y: cy - R, w: 2 * R, h: 2 * R };
  }
  function setTrees(src, rect, list, o = {}) {
    if (!src || !list) { trees = null; return; }
    const amp = o.sway ?? 0.45 * unit;
    const items = [];
    for (const q of list) {
      if (inKeep(q.x, q.y, q.r * 1.3)) continue;
      const it = { x: q.x, y: q.y, r: q.r, ph: r() * TAU, p: [cutPatch(src, rect, q.x, q.y, q.r, q.r, 0)] };
      if (q.sh) {
        const L = Math.hypot(q.sh[0], q.sh[1]);
        const sx = q.x + q.sh[0] * 0.62, sy = q.y + q.sh[1] * 0.62;
        if (L > q.r && !inKeep(sx, sy, L * 0.4)) it.p.push(cutPatch(src, rect, sx, sy, L * 0.42, q.sw ?? q.r * 0.7, Math.atan2(q.sh[1], q.sh[0])));
      }
      items.push(it);
    }
    trees = { amp, items, maxD: 0 };
  }
  function drawTrees(g) {
    if (!trees || quality === 0) return;
    const step = quality === 2 ? 1 : 2, wl = 9 * unit;
    let md = 0;
    for (let i = 0; i < trees.items.length; i += step) {
      const it = trees.items[i];
      /* 돌풍이 숲 위를 물결처럼: 바람 방향으로 늦게 닿음 */
      const s = Math.sin(t * 1.9 - (it.x * W.x + it.y * W.y) / wl + it.ph * 0.5);
      const d = trees.amp * (0.25 + 0.75 * W.gust + 0.2 * W.strength) * (0.55 + 0.45 * s);
      const dx = W.x * d, dy = W.y * d;
      if (d > md) md = d;
      for (const p of it.p) g.drawImage(p.c, p.x + dx, p.y + dy, p.w, p.h);
    }
    trees.maxD = md;
  }

  function drawGround(g) {
    pats(g);
    g.save();
    clipKeep(g);
    const [bx, by, bw, bh] = [bounds.x0, bounds.y0, bounds.x1 - bounds.x0, bounds.y1 - bounds.y0];
    drawTrees(g);
    /* 풀 물결(밝은 띠가 바람 따라 흐름) */
    if (veg && quality === 2 && grassA > 0) {
      const { og, off, mask, rect } = veg;
      const sx = off.width / rect[2], sy = off.height / rect[3];
      if (!veg.wp) veg.wp = og.createPattern(wave, 'repeat');
      og.globalCompositeOperation = 'copy';
      const sc = 0.9 * sx * 5.5 / (unit || 1) * (unit / 5.5);
      const m = new DOMMatrix().rotate(W.dir * 180 / Math.PI).scale(sc * 2.2, sc * 2.2).translate(-t * 18 * W.strength * 1.6, 0);
      veg.wp.setTransform(m);
      og.fillStyle = veg.wp; og.globalAlpha = 1; og.fillRect(0, 0, off.width, off.height);
      og.globalCompositeOperation = 'destination-in'; og.drawImage(mask, 0, 0);
      og.globalCompositeOperation = 'source-over';
      g.globalAlpha = (0.16 + 0.22 * W.gust) * Math.min(1, grassA);
      g.drawImage(off, rect[0], rect[1], rect[2], rect[3]);
      g.globalAlpha = 1;
    }
    /* 눌린 풀 자국 */
    for (const k of marks) {
      const e = k.life / k.max, a = (e < 0.15 ? e / 0.15 : 1 - (e - 0.15) / 0.85) * 0.28;
      g.save(); g.translate(k.x, k.y); g.rotate(k.ang);
      g.fillStyle = `rgba(28,44,20,${a})`; g.beginPath(); g.ellipse(0, 0, k.len * 0.6, k.w * (1 - e * 0.5), 0, 0, TAU); g.fill();
      g.restore();
    }
    /* 아지랑이(판): 뜨거운 자갈 위 아주 옅은 흔들리는 빛 줄 — 가로 물결선이 천천히 위로 흐르고 깜빡임 */
    if (heat > 0 && quality >= 1 && hazeRects.length) {
      g.lineWidth = 0.5 * unit; g.lineCap = 'round';
      for (const [hx, hy, hw, hh] of hazeRects) {
        const gap = 9 * unit, n = Math.ceil(hh / gap);
        for (let i = 0; i < n; i++) {
          const y = hy + ((i * gap - t * 2.2 * unit) % hh + hh) % hh, a = (0.03 + 0.03 * Math.sin(t * 2.1 + i * 1.7)) * heat;
          if (a <= 0.004) continue;
          g.strokeStyle = `rgba(255,250,236,${a.toFixed(3)})`; g.beginPath();
          for (let x = hx; x <= hx + hw; x += 6 * unit) { const yy = y + Math.sin(x / (7 * unit) + t * 3.1 + i) * 0.9 * unit; if (x === hx) g.moveTo(x, yy); else g.lineTo(x, yy); }
          g.stroke();
        }
      }
    }
    /* 구름 그림자: 바람 따라 천천히 */
    const cs = 0.85 * unit;                         /* 타일 512 → 판 위 구름 하나 약 40~100 m */
    const m = new DOMMatrix().translate(W.x * t * 6 * unit, W.y * t * 6 * unit).scale(cs, cs);
    cloudPat.setTransform(m);
    g.globalAlpha = cloudA;                         /* 밤 판(미타카)은 0 — 달빛엔 구름 그림자 없음 */
    if (cloudA > 0) { g.fillStyle = cloudPat; g.fillRect(bx - 200, by - 200, bw + 400, bh + 400); }
    g.globalAlpha = 1;
    g.restore();
  }

  function drawAir(g) {
    g.save();
    clipKeep(g);
    /* 바람 줄(가는 흰 선) */
    g.lineCap = 'round';
    for (const L of lines) {
      const e = L.life / L.max, a = Math.sin(Math.PI * e) * 0.45;
      g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 0.35 * unit;
      g.beginPath();
      for (let i = 0; i <= 10; i++) {
        const s = i / 10, along = (s - 0.5) * L.len, off = Math.sin(s * 5 + L.ph + L.life * 3) * L.amp * (0.4 + e);
        const x = L.x + W.x * along - W.y * off, y = L.y + W.y * along + W.x * off;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
    for (const p of smoke) { const e = p.life / p.max, rr = p.r0 + (p.r1 - p.r0) * Math.sqrt(e); g.fillStyle = `rgba(${p.c},${0.4 * (1 - e)})`; g.beginPath(); g.arc(p.x, p.y, rr, 0, TAU); g.fill(); }
    for (const p of dust) { const e = p.life / p.max, rr = p.r0 + (p.r1 - p.r0) * e; g.fillStyle = `rgba(${p.c},${0.42 * (1 - e)})`; g.beginPath(); g.arc(p.x, p.y, rr, 0, TAU); g.fill(); }
    for (const p of leaves) {
      const e = p.life / p.max;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, (1 - e) * 2);
      g.fillStyle = p.c; g.fillRect(-p.s, -p.s * 0.45 * Math.abs(Math.cos(p.rot * 1.7)) - 0.1, p.s * 2, p.s * 0.9 * Math.abs(Math.cos(p.rot * 1.7)) + 0.2);
      g.restore();
    }
    g.globalAlpha = 1;
    /* 땅에 앉은 꽃잎(옅어짐) · 빗방울 튐 고리 */
    for (const q of rests) {
      const e = q.life / q.max;
      if (q.kind === 'petal') { g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.globalAlpha = 0.85 * (1 - e * e); g.fillStyle = q.c; g.beginPath(); g.ellipse(0, 0, q.s, q.s * 0.6, 0, 0, TAU); g.fill(); g.restore(); }
      else { g.strokeStyle = `rgba(${rainCol},${0.5 * (1 - e)})`; g.lineWidth = 0.08 * unit; g.beginPath(); g.ellipse(q.x, q.y, (0.2 + e * 0.6) * unit, (0.1 + e * 0.3) * unit, 0, 0, TAU); g.stroke(); }
    }
    g.globalAlpha = 1;
    /* 내리는 것: 높이만큼 화면 위로(새와 같은 0.208) · 땅에 가까우면 옅어짐 · 눈 · 꽃잎은 아주 옅은 그림자 · 비는 떨어지는 방향으로 가는 줄 */
    if (flakes.length) {
      for (const p of flakes) {
        if (p.kind === 'rain') continue;
        const fade = Math.min(1, p.z / 1.2, p.life / 0.4), sh = p.z * unit * 1.11;
        g.fillStyle = `rgba(60,70,90,${0.1 * fade})`; g.beginPath(); g.arc(p.x + shd[0] * sh, p.y + shd[1] * sh, p.s * 0.9, 0, TAU); g.fill();
      }
      g.lineCap = 'round';
      for (const p of flakes) {
        const fade = Math.min(1, p.z / 1.2, p.life / 0.4), lf = p.z * unit * 0.208, x = p.x + liftDir[0] * lf, y = p.y + liftDir[1] * lf;
        if (p.kind === 'snow') { g.fillStyle = `rgba(250,252,255,${0.88 * fade})`; g.beginPath(); g.arc(x, y, p.s, 0, TAU); g.fill(); }
        else if (p.kind === 'petal') {
          const f = Math.abs(Math.cos(p.rot * 1.3));                     /* 뒤집히며 얇아졌다 넓어짐 */
          g.save(); g.translate(x, y); g.rotate(p.rot); g.globalAlpha = 0.95 * fade; g.fillStyle = p.c;
          g.beginPath(); g.ellipse(0, 0, p.s, p.s * (0.18 + 0.45 * f), 0, 0, TAU); g.fill(); g.restore();
        } else {
          const L = p.vz * 0.045 * unit * 0.208 * 4, dx = W.x * 0.12 * 14 * W.strength * 0.045 * unit;
          g.strokeStyle = `rgba(${rainCol},${0.55 * fade})`; g.lineWidth = p.s;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - liftDir[0] * L * 3 - dx, y - liftDir[1] * L * 3); g.stroke();
        }
      }
      g.globalAlpha = 1;
    }
    /* 새: 시트가 있으면 그림(쪼기 · 날아오름 · 날갯짓 ⇄ 활공 · 그림자 높이) · 없으면 점 · V 선 */
    if (birdArt) for (const f of flocks) {
      if (f.state === 'gone') continue;
      const K = birdArt.kinds[f.kind] || birdArt.kinds.sparrow;
      for (const b of f.birds) {
        let clip, fi, th, hgt = 0;
        if (f.state === 'sit') {
          clip = 'peck'; th = b.hd;
          const busy = Math.sin(t * 0.8 + b.ph) > -0.2;     /* 쪼다가 가끔 멈춤 */
          fi = busy ? Math.floor((t + b.peck) * K.clips.peck.fps) : 0;
        } else {
          const age = t - f.t0; th = Math.atan2(b.vy, b.vx); hgt = b.z * 6;
          if (age < 0.4) { clip = 'takeoff'; fi = Math.min(K.clips.takeoff.frames[0].length - 1, Math.floor(age * K.clips.takeoff.fps)); }
          else if (f.kind !== 'crow' && K.folded !== undefined) {
            /* 물결 비행(참새): 날갯짓 0.5초(두 번 남짓 · 오르며) → 날개 접고 0.3초(살짝 떨어짐) 되풀이 */
            const c = ((age - 0.4) / 0.8 + b.ph / TAU) % 1;
            if (c < 0.62) { clip = 'flap'; fi = Math.floor((age + b.ph) * K.clips.flap.fps * 1.3); hgt += 0.7 * (c / 0.62); }
            else { clip = 'flap'; fi = K.folded; hgt += 0.7 * (1 - (c - 0.62) / 0.38); }
          }
          else if (((t * 0.45 + b.ph) % 2) < (f.kind === 'crow' ? 1.1 : 1.5)) { clip = 'flap'; fi = Math.floor(t * K.clips.flap.fps * (f.kind === 'crow' ? 0.7 : 1) + b.ph * 3); }
          else { clip = 'glide'; fi = 0; }
        }
        const fr = K.clips[clip].frames[0], id = fr[((fi % fr.length) + fr.length) % fr.length], F = K.frames[id];
        const sc = K.drawScale * birdPx, x = f.x + b.dx, y = f.y + b.dy;
        const draw = (im, gx, gy, a) => {
          g.save(); g.translate(gx, gy); g.rotate(th - Math.PI / 2); if (a !== undefined) g.globalAlpha = a;
          g.drawImage(im, F[0], F[1], F[2], F[3], -F[4] * sc, -F[5] * sc, F[2] * sc, F[3] * sc); g.restore();
        };
        const sh = hgt * unit * 1.11, lf = hgt * unit * 0.208;
        if (K.shadow) draw(K.shadow, x + shd[0] * sh, y + shd[1] * sh, Math.max(0.25, 0.75 - hgt * 0.06));
        draw(K.img, x + liftDir[0] * lf, y + liftDir[1] * lf);
      }
    }
    else for (const f of flocks) {
      if (f.state === 'gone') continue;
      for (const b of f.birds) {
        const x = f.x + b.dx, y = f.y + b.dy;
        if (f.state === 'sit') {
          g.fillStyle = 'rgba(40,36,30,0.85)'; g.beginPath(); g.ellipse(x, y, 0.95 * unit, 0.6 * unit, f.x % 3, 0, TAU); g.fill();
          continue;
        }
        const lift = b.z * 7 * unit * 1.08, sx = x + lift * shd[0], sy = y + lift * shd[1];
        g.fillStyle = `rgba(20,24,18,${0.22 * (1 - b.z * 0.5)})`; g.beginPath(); g.ellipse(sx, sy, 1.2 * unit, 0.5 * unit, 0, 0, TAU); g.fill();
        const a = Math.atan2(b.vy, b.vx), flap = Math.sin(b.ph) * 0.8, span = 2.3 * unit * (1 + b.z * 0.5);
        g.save(); g.translate(x, y); g.rotate(a);
        g.strokeStyle = 'rgba(32,30,28,0.92)'; g.lineWidth = 0.55 * unit; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(-span * 0.5, -span * (0.9 + flap * 0.4)); g.lineTo(0.2 * unit, 0); g.lineTo(-span * 0.5, span * (0.9 + flap * 0.4)); g.stroke();
        g.restore();
      }
    }
    g.restore();
  }

  /* 옆 띠 새(화면 px): 하늘을 가로지르는 무리 · horizon = 먼 땅 높이(px) · kp = 띠 CSS px / 옆 그림 1 px(ppm 48) */
  function drawSideBirds(g, w, h, horizon, kp) {
    if (!birdArt || !sideBirds.length) return;
    for (const b of sideBirds) {
      const K = birdArt.side && birdArt.side[b.kind]; if (!K) continue;
      const ks = (b.kind === 'crow' ? 0.5 : 0.25) * kp;     /* 실제 크기(옆 그림 ppu 96 · 192 → ppm 48) */
      const glide = ((t * 0.5 + b.ph) % 2) > 1.4, clip = glide ? 'glide' : 'flap';
      const fr = K.clips[clip].frames[1], fi = glide ? 0 : Math.floor(t * K.clips.flap.fps * (b.kind === 'crow' ? 0.7 : 1) + b.ph * 3) % fr.length, F = K.frames[fr[fi]];
      const x = b.x * w, y = b.y * horizon + Math.sin(t * 2 + b.ph) * 2;
      g.save(); g.translate(x, y); if (b.dir < 0) g.scale(-1, 1);
      g.drawImage(K.img, F[0], F[1], F[2], F[3], -F[4] * ks, -F[5] * ks, F[2] * ks, F[3] * ks); g.restore();
    }
  }

  /* 옆 띠 내리는 것(화면 px · 눈 · 꽃잎 · 비 모두) · keep = 비울 화면 사각형 — 예전 이름 drawSideSnow 도 같은 함수 */
  function drawSideFall(g, w, h, kp = []) {
    if (!sideFlakes.length) return;
    g.save();
    if (kp.length) { const p = new Path2D(); p.rect(-w, -h, w * 3, h * 3); for (const [x, y, ww, hh] of kp) p.rect(x, y, ww, hh); g.clip(p, 'evenodd'); }
    g.lineCap = 'round';
    for (const p of sideFlakes) {
      const fade = Math.max(0, Math.min(1, (1.05 - p.y) / 0.15, (p.y + 0.05) / 0.1));
      if (p.kind === 'petal') {
        const f = Math.abs(Math.cos(p.rot * 1.3));
        g.save(); g.translate(p.x * w, p.y * h); g.rotate(p.rot); g.globalAlpha = p.a * fade; g.fillStyle = p.c;
        g.beginPath(); g.ellipse(0, 0, p.s, p.s * (0.2 + 0.45 * f), 0, 0, TAU); g.fill(); g.restore();
      } else if (p.kind === 'rain') {
        const L = h * 0.09 * (p.s > 1 ? 1.3 : 1), sgn = W.x >= 0 ? 1 : -1;
        g.strokeStyle = `rgba(${rainCol},${p.a * fade})`; g.lineWidth = p.s;
        g.beginPath(); g.moveTo(p.x * w, p.y * h); g.lineTo(p.x * w - sgn * L * p.vx / p.vy * (w / h) * 0.5, p.y * h - L); g.stroke();
      } else { g.fillStyle = `rgba(252,253,255,${p.a * fade})`; g.beginPath(); g.arc(p.x * w, p.y * h, p.s, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
    g.restore();
  }

  /* 옆 띠 아지랑이: 이미 그린 그림의 y0 ~ y1(CSS px) 줄을 좌우로 살짝 흔들어 다시 그림(기기 px 줄 단위 · 아래로 갈수록 셈) */
  function drawSideHaze(g, y0, y1, amp = 1.2) {
    if (!(heat > 0) || quality < 1) return;
    const cv = g.canvas, m = g.getTransform(), sy = m.d || 1, ty = m.f;
    const Y0 = Math.max(0, Math.floor(y0 * sy + ty)), Y1 = Math.min(cv.height, Math.ceil(y1 * sy + ty));
    if (Y1 - Y0 < 2) return;
    const step = Math.max(2, Math.round(2 * sy));
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    for (let y = Y0; y < Y1; y += step) {
      const e = (y - Y0) / (Y1 - Y0), dx = Math.sin(t * 5.3 + y * 0.21) * Math.sin(t * 1.7 + y * 0.05) * amp * heat * sy * (0.3 + 0.7 * e);
      if (Math.abs(dx) < 0.2) continue;
      const hh = Math.min(step, Y1 - y);
      g.drawImage(cv, 0, y, cv.width, hh, dx, y, cv.width, hh);
    }
    g.restore();
  }

  /* 옆 띠 하늘: 먼 산 위 구름 흐름(화면 px · 바람의 좌우 성분으로) */
  const sky = Array.from({ length: 6 }, (_, i) => ({ x: r(), y: 0.08 + r() * 0.3, s: 0.6 + r() * 0.8, k: 0.4 + r() * 0.6, i }));
  function drawSky(g, w, h, horizon) {
    const vx = (W.x >= 0 ? 1 : -1) * (0.004 + 0.006 * W.strength);
    g.save();
    for (const c of sky) {
      const x = (((c.x + t * vx * c.k) % 1.4) + 1.4) % 1.4 * w - 0.2 * w, y = c.y * horizon, s = c.s * Math.max(10, w * 0.05);
      g.fillStyle = `rgba(255,255,255,${0.55 + 0.25 * c.k})`;
      g.beginPath(); g.ellipse(x, y, s * 2.1, s * 0.55, 0, 0, TAU); g.ellipse(x + s * 0.9, y - s * 0.25, s * 1.1, s * 0.5, 0, 0, TAU); g.ellipse(x - s * 0.9, y - s * 0.1, s * 0.9, s * 0.4, 0, 0, TAU); g.fill();
    }
    g.restore();
  }

  return {
    wind: W, update, trainAt, exhaust, setVegMask, setTrees, drawGround, drawAir, drawSky,
    setShadow(v) { shd = v; },
    /* 새 시트: kinds.<종류> = { img(위 _lit), shadow, json(gkasset), drawScale } · side.<종류> = { img(옆 _lit), json } · crow = 까마귀 무리 비율 */
    setBirds(o) {
      const mk = (q) => { if (!q || !q.img || !q.json) return null; const sp = Object.values(q.json.sprites)[0]; return { img: q.img, shadow: q.shadow || null, frames: q.json.frames, clips: sp.clips, drawScale: q.drawScale ?? 1 / 3, folded: q.folded }; };
      if (!o) { birdArt = null; return; }
      const kinds = {}, side = {};
      for (const [k, q] of Object.entries(o.kinds || {})) { const m = mk(q); if (m) kinds[k] = m; }
      for (const [k, q] of Object.entries(o.side || {})) { const m = mk(q); if (m) side[k] = m; }
      birdArt = kinds.sparrow ? { kinds, side, crow: o.crow ?? 0.25 } : null;
      for (const f of flocks) if (f.state !== 'fly') seatFlock(f);   /* 그림이 바뀌면 다시 앉힘(빈 무리도) */
    },
    setBirdScale(k) { birdPx = k; },
    setLift(v) { liftDir = v; },
    drawSideBirds, drawSideFall, drawSideSnow: drawSideFall, drawSideHaze,
    setCloudShadow(v) { cloudA = Math.max(0, Math.min(1, +v || 0)); },   /* 구름 그림자 세기(기본 0.3 · 밤 0) */
    setGrassWave(v) { grassA = Math.max(0, Math.min(1, +v || 0)); },   /* 풀 물결 밝은 띠 세기(기본 1 · 밤 · 저녁 0.2) */
    setHeatHaze(v) { heat = Math.max(0, Math.min(1, +v || 0)); },
    setHazeRects(list) { hazeRects = list || []; },
    /* 내리는 것 양(0~1) — 0 이면 그 종류를 바로 지움 */
    setFall(kind, v) {
      if (!(kind in fall)) return;
      fall[kind] = Math.max(0, Math.min(1, +v || 0));
      if (!fall[kind]) for (const a of [flakes, sideFlakes, rests]) for (let i = a.length - 1; i >= 0; i--) if (a[i].kind === kind || (kind === 'rain' && a[i].kind === 'splash')) a.splice(i, 1);
    },
    setSnowFall(v) { this.setFall('snow', v); },
    setPetalFall(v) { this.setFall('petal', v); },
    setRainFall(v) { this.setFall('rain', v); },
    birdSpots() { return flocks.filter((f) => f.state === 'sit').flatMap((f) => f.birds.map((b) => ({ x: f.x + b.dx, y: f.y + b.dy, kind: f.kind }))); },
    setLeafFall(v) { leafFall = Math.max(0, Math.min(1, +v || 0)); },
    keepOut(list) { keep = list || []; for (const f of flocks) if (f.state === 'sit' && inKeep(f.x, f.y, 6 * unit)) seatFlock(f); },
    on(ev, fn) { on[ev] = fn; },
    get quality() { return quality; }, set quality(v) { quality = v; },
    stats() { return { quality, dust: dust.length, leaves: leaves.length, snow: flakes.filter((p) => p.kind === 'snow').length, sideSnow: sideFlakes.filter((p) => p.kind === 'snow').length, petals: flakes.filter((p) => p.kind === 'petal').length, sidePetals: sideFlakes.filter((p) => p.kind === 'petal').length, petalsLanded: rests.filter((q) => q.kind === 'petal').length, rain: flakes.filter((p) => p.kind === 'rain').length, sideRain: sideFlakes.filter((p) => p.kind === 'rain').length, smoke: smoke.length, lines: lines.length, marks: marks.length, flying: flocks.filter((f) => f.state === 'fly').length, sitting: flocks.filter((f) => f.state === 'sit').length, gust: +W.gust.toFixed(2), dir: +W.dir.toFixed(2), birdArt: !!birdArt, sideBirds: sideBirds.length, heat, hazeRects: hazeRects.length, cloud: cloudA, grassWave: grassA, trees: trees ? trees.items.length : 0, treeSway: trees ? +(trees.maxD / unit).toFixed(2) : 0 }; },
  };
}
