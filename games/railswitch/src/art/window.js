/* 궤도 스위치 — 승강장 창(화면 아래 · 옆에서 본 이 역의 승강장)
   무사 도착하면 같은 열차가 옆모습으로 미끄러져 들어와 → 승차 위치에 맞춰 서고 → 문이 열림(약 0.9초).
   여러 대가 연달아 오면 줄 세워 하나씩(밀리면 빨리 감기). 사고 · 한 칸 차 같은 판단 정보는 창이 아니라 판에서만.
   글(역명판 · 발차 LED · 번선 숫자)은 DOM, 여기는 그림만. 배경: 노베야마 — 야쓰가타케 산줄기 · 낙엽송 · 전파 망원경 접시(먼 곳) */
import { drawSide, DOORS, DOOR_W, KIND_ART } from './sprites.js?v=a67f6ff4ac';
import { drawPerson } from './placeholders.js?v=a67f6ff4ac';
import { BK, tint, PAX_MIX } from './baked.js?v=a67f6ff4ac';   /* PAX_MIX = 역 구성이 없을 때 */
import { buildSideParallax, buildArtParallax, checkSeams } from './side_layers.js?v=a67f6ff4ac';

/* 목적지 색(옆모습 열차 회색 띠에 곱함) — board_art DEST 와 같은 값 */
const COLHEX = { R: '#EE6A3C', B: '#55B8F0', Y: '#F3D93F', G: '#1DB48C', K: '#9BA3AD', W: '#EEF1F5', T: '#C98A4B' };
const IN_MS = 450, DOOR_MS = 220, HOLD_MS = 700, OUT_MS = 420, IDLE_MS = 2400;

/* 그림 맨 아래 줄(아래 4px)의 평균 색 — 그림마다 한 번 셈 · 못 읽으면 예전 풀색 */
const BOTTOM = new WeakMap();
function bottomColor(im) {
  if (BOTTOM.has(im)) return BOTTOM.get(im);
  let col = '#869565';
  try {
    const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas');
    c.width = W; c.height = 4;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, H - 4, W, 4, 0, 0, W, 4);
    const d = x.getImageData(0, 0, W, 4).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
    if (n) col = `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`;
  } catch (e) { /* 그림을 못 읽으면 예전 색 */ }
  BOTTOM.set(im, col);
  return col;
}

export function createWindow() {
  let bg = null, bgKey = '';
  const queue = [];
  let cur = null;          /* { kind, color, track, t0, phase } */
  let onDoor = null, onTrack = null, onOut = null, seq = 0;
  let people = [];         /* 작은 재미: 문 열리면 내리는 승객(0.8초) */
  let peopleOn = true;

  function bake(w, h, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    const railY = Math.round(h * 0.72);
    /* 하늘: 고원의 맑은 낮 */
    const sky = g.createLinearGradient(0, 0, 0, railY);
    sky.addColorStop(0, '#7fb3de'); sky.addColorStop(0.7, '#bcd8ec'); sky.addColorStop(1, '#dde9ef');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    /* 구름 몇 점 */
    /* 먼 산줄기(톱날 봉우리) 두 겹 */
    const ridge = (base, amp, col, seed) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, railY);
      let a = seed;
      for (let x = 0; x <= w + 10; x += 6) {
        a = (a * 9301 + 49297) % 233280;
        const r = a / 233280;
        const peak = Math.max(0, Math.sin(x / w * 5.2 + seed) * 0.6 + Math.sin(x / w * 13 + seed * 2) * 0.3);
        g.lineTo(x, base - amp * peak - r * 4);
      }
      g.lineTo(w, railY); g.closePath(); g.fill();
    };
    ridge(railY - h * 0.30, h * 0.26, '#8fa6bd', 1.3);
    ridge(railY - h * 0.20, h * 0.16, '#6f879a', 2.1);
    /* 먼 전파 망원경 접시(작게 · 흰색) */
    const dx = w * 0.82, dy = railY - h * 0.24;
    g.fillStyle = '#e9eef2'; g.beginPath(); g.ellipse(dx, dy, 9, 7, -0.5, 0, 7); g.fill();
    g.fillStyle = '#c3cbd2'; g.fillRect(dx - 1, dy + 4, 2, 9); g.fillRect(dx - 5, dy + 12, 10, 2);
    /* 낙엽송 줄 */
    for (let x = -10; x < w + 20; x += 13) {
      const th = 22 + ((x * 37) % 17);
      g.fillStyle = x % 26 ? '#3f5a3c' : '#4a6845';
      g.beginPath(); g.moveTo(x, railY - 14 - th); g.lineTo(x + 8, railY - 14); g.lineTo(x - 8, railY - 14); g.closePath(); g.fill();
    }
    g.fillStyle = '#5c7148'; g.fillRect(0, railY - 16, w, 10);
    /* 맞은편 울타리 · 자갈 · 레일 */
    g.fillStyle = '#7f7a70'; g.fillRect(0, railY - 7, w, 8);
    g.fillStyle = '#a19b8f'; g.fillRect(0, railY - 2, w, 8);
    g.fillStyle = '#4c4843'; g.fillRect(0, railY - 1, w, 3);
    g.fillStyle = '#d7dadf'; g.fillRect(0, railY - 1, w, 1);
    /* 이쪽 승강장(앞): 콘크리트 · 흰 선 · 노란 점자 블록 · 승차 위치 ▼ */
    const py = railY + 6;
    g.fillStyle = '#bfbab0'; g.fillRect(0, py, w, h - py);
    g.fillStyle = '#efede6'; g.fillRect(0, py, w, 3);
    g.fillStyle = '#e6be2c'; g.fillRect(0, py + 10, w, 9);
    g.fillStyle = 'rgba(120,90,10,0.4)'; for (let x = 2; x < w; x += 6) g.fillRect(x, py + 11, 3, 1.4);
    g.fillStyle = 'rgba(0,0,0,0.08)'; for (let x = 0; x < w; x += 46) g.fillRect(x, py + 22, 1, h - py);
    return { c, railY, py };
  }

  function stopX(w) { return Math.round(w * 0.5 + 12); }
  function ppm(w) { return Math.max(8.5, Math.min(12, (w - 30) / 21.5)); }

  function push(tr) { queue.push(tr); if (!cur) next(performance.now()); }
  function next(now) {
    cur = queue.length ? { ...queue.shift(), t0: now, doorAt: null, outAt: null, seq: ++seq } : null;
    if (cur && onTrack) onTrack(cur);
  }

  function draw(g, rect, now, dpr) {
    const { x, y, w, h } = rect;
    if (!(w > 4 && h > 4)) return null;
    if (BK.sideReady) return drawLayered(g, rect, now, dpr);
    const key = `${w}x${h}@${dpr}`;
    if (!bg || bgKey !== key) { bg = bake(w, h, dpr); bgKey = key; }
    g.save();
    g.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
    g.drawImage(bg.c, 0, 0, w, h);
    const k = ppm(w);
    let pos = null;
    if (cur) {
      const fast = queue.length >= 2 ? 1.8 : 1;
      const t = (now - cur.t0) * fast;
      const sx = stopX(w);
      const startX = -14 * k;
      let xc;
      if (t < IN_MS) { const q = t / IN_MS; xc = startX + (sx - startX) * (1 - Math.pow(1 - q, 3)); }
      else xc = sx;
      const doorK = t < IN_MS ? 0 : Math.min(1, (t - IN_MS) / DOOR_MS);
      if (doorK > 0 && !cur.doorAt) {
        cur.doorAt = now; if (onDoor) onDoor(cur);
        if (peopleOn) {
          /* 문마다 0~2명 · 옷 색은 차분하게 · 몇 명인지는 열차 번호로 정해 같은 판이면 같게 */
          const doors = DOORS[KIND_ART[cur.kind]], cl = ['#3d4a5c', '#7a5a46', '#5b6b4a', '#8a8f96', '#2f3a33', '#9b6b5e'];
          doors.forEach((d, i) => { const n = (cur.seq * 7 + i * 3) % 3; for (let j = 0; j < n; j++) people.push({ d, j, t0: now + 60 + j * 170 + i * 50, c: cl[(cur.seq + i * 2 + j) % cl.length], dir: (cur.seq + j + i) % 2 ? 1 : -1 }); });
        }
      }
      const waitDone = t > IN_MS + DOOR_MS + HOLD_MS;
      if (!cur.outAt && waitDone && (queue.length || t > IN_MS + IDLE_MS)) { cur.outAt = now; if (onOut) onOut(queue.length > 0); }
      let closing = 1;
      if (cur.outAt) {
        const o = (now - cur.outAt) * fast;
        closing = Math.max(0, 1 - o / 160);
        if (o > 160) { const q = (o - 160) / OUT_MS; xc = sx + (w + 16 * k) * q * q; }
        if (o > 160 + OUT_MS) { next(now); g.restore(); return null; }
      }
      const kind = cur.kind;
      const r = drawSide(g, kind, cur.color, xc, bg.railY, k);
      /* 문 열림: 문 자리에 따뜻한 실내 빛이 벌어짐 */
      const open = doorK * closing;
      if (r && open > 0) {
        for (const d of DOORS[KIND_ART[kind]]) {
          const dx = xc + d * k, dw = DOOR_W[KIND_ART[kind]] * k * open;
          const top = bg.railY - 3.1 * k, bot = bg.railY - 1.15 * k;
          g.fillStyle = '#f3e3b8'; g.fillRect(dx - dw / 2, top, dw, bot - top);
          g.fillStyle = 'rgba(80,60,30,0.35)'; g.fillRect(dx - dw / 2, top, dw, 2);
        }
      }
      /* 전조등 빛(앞 = 오른쪽) */
      if (r) {
        const glow = g.createRadialGradient(r.nose, bg.railY - 1.5 * k, 0, r.nose, bg.railY - 1.5 * k, 18);
        glow.addColorStop(0, 'rgba(255,250,220,0.9)'); glow.addColorStop(1, 'rgba(255,250,220,0)');
        g.fillStyle = glow; g.beginPath(); g.arc(r.nose, bg.railY - 1.5 * k, 18, 0, 7); g.fill();
      }
      /* 내리는 승객: 문 앞에서 앞으로(아래로) 걸어 나오며 옆으로 흩어짐 */
      people = people.filter((p) => now - p.t0 < 900);
      for (const p of people) {
        const e = (now - p.t0) / 900;
        if (e < 0) continue;
        const px = xc + p.d * k + p.dir * e * 26, py = bg.railY - 1.3 * k + e * 22;
        const sz = 0.9 + e * 0.35, a = e > 0.75 ? (1 - e) / 0.25 : 1;
        drawPerson(g, px, py, sz, p.c, a);
      }
      pos = { seq: cur.seq, xc, nose: r ? r.nose : xc, vx: t < IN_MS ? 1 : cur.outAt ? 1 : 0, kind, color: cur.color };
    }
    /* 앞 승강장 가장자리는 열차 아래를 살짝 덮음(바퀴 아래) */
    g.fillStyle = '#efede6'; g.fillRect(0, bg.py, w, 3);
    g.restore();
    return pos;
  }

  /* ---------- 구운 4층 역 띠(gamekit/tools/track side · 12-10 대표 '입혀') ----------
     층: 하늘 · 산(게임) → side_back(먼 선로 · 땅 · 울타리) → side_train(1량 · 회색 띠 = 목적지 색) → 문 열림 빛 → side_front(승강장 · 바퀴를 가림) | side_front_open(승강장 없는 구간) → 승객
     1 m = mpp CSS px · 먼 선로 레일 윗면 = 창 높이 × 0.72 · 열차 멈춤 가운데 = 폭 × 0.5 + 12 (gamekit side_compose 와 같은 수)
     움직임: 들어올 때는 카메라가 열차를 따라가 들판(승강장 없는 층) → 승강장으로 흘러 들어와 섬 · 떠날 때는 카메라가 서 있고 열차만 오른쪽으로 나감
     세계 x(m): 역 가운데 0 · 승강장 [−PL, PL] · 타일 12 m 마다 이음(층이 이음새 없이 감김) */
  const PL = 24, ARR_D = 56, ARR_MS = 1700, OUT2_MS = 1100, HOLD2_MS = 1700, JOLT_MS = 380, OUT_FOLLOW = 0.55;
  let pax = [];             /* { kind, ph: wait|alight|walk|toDoor|board, x, y, vx, t0, tPh, a } */
  let skyC = null, skyKey = '', PX = null;
  let skyFx = null;
  let snowFx = null;             /* 옆 띠 눈발(자연 효과 drawSideSnow) — main 이 눈 오는 역에만 넣음 */
  let floorCol = null;           /* 옆 띠 아래 땅 색(역이 정하면 · 저녁 신주쿠) — 없으면 앞층 맨 아래 줄 평균 */
  let hazeFx = null;             /* 옆 띠 아지랑이(자연 효과 drawSideHaze) — main 이 한여름 역에만 넣음 */
  let birdsFx = null;            /* 옆 띠 하늘 새(자연 효과 · 가끔 한 무리) — main 이 넣음 */              /* 하늘 구름(자연 효과 바람) — main 이 넣음 · 아트 층이 없을 때만 */
  let windFn = null, cloudX = 0, lastT = 0;   /* 아트 구름 층을 같은 바람으로 흘림 */
  const tinted = new Map();
  let rngS = 1;
  const rnd = () => { rngS = (rngS * 16807) % 2147483647; return rngS / 2147483647; };
  const pickKind = () => { const MX = (BK.pax && BK.pax.mix) || PAX_MIX; const ks = Object.keys(MX).filter((k) => BK.pax && BK.pax.kinds[k]); const tot = ks.reduce((a, k) => a + MX[k], 0); let r = rnd() * tot; for (const k of ks) { r -= MX[k]; if (r <= 0) return k; } return ks[0]; };
  /* 갈아타는 줄(오쓰키 — 승강장 오른쪽 끝 · 창에 보이는 자리): 내린 사람 일부가 줄 끝에 서서 앞(오른쪽)을 봄 · 잠시 뒤 앞사람부터 빠짐(갈아탐) */
  const QGAP = 0.78, QMAX = 6;
  let qHead = PL - 4;
  const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
  const paxLog = [];
  let lastNow = 0;
  let roofY = null;
  const paxPer = [];

  function skyBake(w, h, dpr, off, mpp) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const sky = g.createLinearGradient(0, 0, 0, off + 2.2 * mpp);
    sky.addColorStop(0, '#7fb3de'); sky.addColorStop(1, '#dde9ef');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    /* 산 · 들판 · 망원경 · 역사는 시차 층(side_layers.js)으로 — 여기는 하늘만 */
    return c;
  }
  function trainImg(color) {
    if (!tinted.has(color)) tinted.set(color, tint(BK.side.img.train, color));
    return tinted.get(color);
  }
  function paxFrame(kind, clip, dir, ms) {
    const P = BK.pax.kinds[kind]; const sp = P.sp;
    const [st, fl] = sp.dirMap[DIRS.indexOf(dir)];
    const c = sp.clips[clip], list = c.frames[st];
    const n = Math.floor(ms / 1000 * c.fps);
    const fi = list[c.loop ? ((n % list.length) + list.length) % list.length : Math.max(0, Math.min(list.length - 1, n))];
    return { P, f: P.json.frames[fi], flip: !!fl, st };
  }
  function spawnWaiting(n, J) {
    for (let i = 0; i < n; i++) {
      const door = (i % 2 ? -1 : 1) * J.layers.train.doors[1].x;
      pax.push({ kind: pickKind(), ph: 'wait', x: door + (rnd() * 2 - 1) * 2.6 + (i > 1 ? 1.6 : 0), y: J.walk.yFar - 1.1 - rnd() * 1.0, vx: 0, vy: 0, t0: performance.now() - rnd() * 900, tPh: 0, a: 1 });
    }
  }

  function drawLayered(g, rect, now, dpr) {
    const { x, y, w, h } = rect;
    const J = BK.side.json, I = BK.side.img;
    const mpp = ppm(w), k = mpp / J.ppm, kp = mpp / 48;
    const railY = h * 0.72, off = railY - J.railRow * k, sx = w * 0.5 + 12;
    const p = J.pitch * Math.PI / 180, V1 = J.v[1];
    const row = (yy, z) => off + (V1 - (yy * Math.sin(p) + z * Math.cos(p))) * mpp;
    const key = `${w}x${h}@${dpr}`;
    if (!skyC || skyKey !== key) { skyC = skyBake(w, h, dpr, off, mpp); skyKey = key; PX = BK.side.par ? buildArtParallax(BK.side.par, w, h, off, mpp, sx) : buildSideParallax(w, h, dpr, off, mpp); }
    g.save();
    g.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
    /* 창 사각형 밖으로 층 타일이 넘치지 않게(가로 레이아웃에선 창이 화면 일부) */
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    if (!PX || !PX.art) g.drawImage(skyC, 0, 0, w, h);
    /* 아트 층: 하늘 그림(세로 그러데이션 띠)을 창 전체에 먼저 — 시차 층 하늘(stretch)이 지평선 위를 다 못 덮으면 판이 비쳐 보였음(얇은 띠에서 드러남 · 12-11) */
    else if (BK.side.par && BK.side.par.img.sky) g.drawImage(BK.side.par.img.sky, 0, 0, w, Math.max(1, PX.horizon + 4));
    /* 열차 · 카메라 */
    let camX = 0, trX = null, moving = 0, doorK = 0, closing = 1, jolt = 0;
    if (cur) {
      if (!cur.init) { cur.init = true; rngS = cur.seq * 7919 + 13; if (BK.paxReady && peopleOn) { const want = 1 + Math.floor(rnd() * 3); spawnWaiting(Math.max(0, want - pax.filter((q) => q.ph === 'wait').length), J); } }
      const fast = queue.length >= 2 ? 1.8 : 1;
      const t = (now - cur.t0) * fast;
      /* 들어옴: 들판(승강장 없는 층)에서 감속하며 들어와 카메라가 따라가다 함께 멈춤(층마다 다른 빠르기로 흐르다 멈춤) */
      if (t < ARR_MS) { const q = t / ARR_MS; trX = -ARR_D * Math.pow(1 - q, 2.2); camX = trX; moving = 1; }
      else trX = 0;
      /* 서는 순간 살짝 흔들림(차체 앞뒤 · 카메라 1px) */
      if (t >= ARR_MS && t < ARR_MS + JOLT_MS) { const e = (t - ARR_MS) / JOLT_MS; jolt = Math.sin(e * Math.PI * 3) * (1 - e); }
      doorK = t < ARR_MS ? 0 : Math.min(1, (t - ARR_MS) / DOOR_MS);
      if (doorK > 0 && !cur.doorAt) {
        cur.doorAt = now; if (onDoor) onDoor(cur);
        if (peopleOn && BK.paxReady) {
          /* 문마다 0~2명 내림(앞모습으로 걸어 나와 좌우로) · 기다리던 사람은 문으로 걸어가 탐 */
          /* 내리는 사람 2~4명을 두 문에 나눔(한 문 최대 3) */
          const nAll = 2 + Math.floor(rnd() * 3), n0 = Math.min(3, Math.max(nAll - 3, Math.round(nAll * (0.3 + rnd() * 0.4))));
          J.layers.train.doors.forEach((d, i) => { const n = i ? nAll - n0 : n0; for (let j = 0; j < n; j++) pax.push({ kind: pickKind(), ph: 'alight', x: d.x + [-0.1, 0.35, -0.45][j], y: J.walk.yFar + 0.15, vx: 0, vy: -1.1, t0: now + 80 + j * 380 + i * 120, tPh: now + 80 + j * 380 + i * 120, a: 1, out: (d.x > 0 ? 1 : -1) * (rnd() < 0.8 ? 1 : -1) }); });
          paxPer.push({ off: nAll, wait: pax.filter((q) => q.ph === 'wait').length });
          for (const q of pax) if (q.ph === 'wait') { q.ph = 'toDoor'; q.tPh = now + 700 + rnd() * 400; q.t0 = q.tPh; const ds = J.layers.train.doors.map((d) => d.x); q.door = ds.reduce((a, b) => (Math.abs(b - q.x) < Math.abs(a - q.x) ? b : a)); }
        }
      }
      const waitDone = t > ARR_MS + DOOR_MS + HOLD2_MS;
      if (!cur.outAt && waitDone && (queue.length || t > ARR_MS + IDLE_MS)) { cur.outAt = now; if (onOut) onOut(queue.length > 0); }
      if (cur.outAt) {
        const o = (now - cur.outAt) * fast;
        closing = Math.max(0, 1 - o / 160);
        /* 떠남: 반대로 — 카메라가 반쯤 따라가며 층이 다시 흐르고 열차는 오른쪽으로 빠져나감 */
        if (o > 160) { const q = (o - 160) / OUT2_MS; trX = ((w - sx) / mpp + 14) / (1 - OUT_FOLLOW) * q * q; camX = trX * OUT_FOLLOW; moving = 1; }
        if (o > 160 + OUT2_MS) { next(now); trX = null; }
      }
    }
    const X = (wx) => sx + (wx - camX) * mpp + jolt * 0.8;
    /* 먼 층(하늘 구름 → 연봉 → 들판 · 망원경 → 역사 · 육교): 카메라 × 깊이만큼만 움직임 */
    const camPx = { x: camX * mpp, y: 0 };
    const dtS = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0; lastT = now;
    if (PX && PX.cloud >= 0) { const wd = windFn ? windFn() : null; cloudX += (wd ? wd.x * wd.strength * (1 + wd.gust) * 14 : -4) * dtS; PX.layers[PX.cloud].x = cloudX; }
    if (skyFx && !(PX && PX.art)) skyFx(g, w, h, PX ? PX.horizon : off);
    const pd = (gr) => { if (PX && PX.G[gr][1] > PX.G[gr][0]) PX.draw(g, camPx, w, h, now / 1000, { from: PX.G[gr][0], to: PX.G[gr][1] }); };
    pd('far');
    if (hazeFx) hazeFx(g, w, h, PX ? PX.horizon : off);   /* 아지랑이: 먼 층 그린 뒤 지평선 위 띠를 흔듦 */
    if (birdsFx) birdsFx(g, w, h, PX ? PX.horizon : off, kp);   /* 먼 층 바로 앞 · 세워 둔 차량 · 열차 뒤 */
    /* 층: 타일(12 m) 단위로 이음 */
    const tile = J.tile, tw = tile * mpp;
    const n0 = Math.floor((camX - sx / mpp) / tile) - 1, n1 = Math.ceil((camX + (w - sx) / mpp) / tile) + 1;
    /* 타일 이음: 기기 화소에 맞춰 내리고 1화소 겹침(이음새 세로줄 없앰) */
    const lay = (im, n) => { const a = Math.floor(X(n * tile) * dpr) / dpr; g.drawImage(im, a, off, tw + 1 / dpr, im.naturalHeight * k); };
    for (let n = n0; n <= n1; n++) lay(I.back, n);
    pd('stabled');
    let pos = null;
    roofY = off + 21 * k;
    if (trX !== null && cur) {
      const tim = trainImg(COLHEX[cur.color] || '#c8c8c8'), tc = J.layers.train.centerX;
      const tl = X(trX) - tc * k;
      g.drawImage(tim, tl, off, I.train.naturalWidth * k, I.train.naturalHeight * k);
      /* 문 열림: 따뜻한 실내 빛 */
      const open = doorK * closing;
      if (open > 0) {
        const yd = J.walk.yFar + 0.44;
        for (const d of J.layers.train.doors) {
          const dx = tl + d.px * k, hw = d.w / 2 * mpp * open;
          g.fillStyle = '#f3e3b8'; g.fillRect(dx - hw, row(yd, d.topZ), hw * 2, row(yd, d.sillZ) - row(yd, d.topZ));
          g.fillStyle = 'rgba(150,125,80,0.9)'; g.fillRect(dx - hw, row(yd, d.topZ), hw * 2, 2);
        }
      }
      const nose = tl + I.train.naturalWidth * k - 6;
      const gl = g.createRadialGradient(nose, row(J.walk.yFar + 0.4, 1.6), 0, nose, row(J.walk.yFar + 0.4, 1.6), 16);
      gl.addColorStop(0, 'rgba(255,250,220,0.85)'); gl.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = gl; g.beginPath(); g.arc(nose, row(J.walk.yFar + 0.4, 1.6), 16, 0, 7); g.fill();
      pos = { seq: cur.seq, xc: X(trX), nose, vx: moving, kind: cur.kind, color: cur.color };
    }
    pd('bridge');
    for (let n = n0; n <= n1; n++) lay(n * tile >= -PL && (n + 1) * tile <= PL ? I.front : I.front_open, n);
    /* 창 아래 끝까지 앞 땅 색 = 앞층 그림 맨 아래 줄의 평균 색(12-12 총괄: 밤 · 저녁 역에서 낮 풀색 띠가 떠 보이던 것 — 역 시간대를 그림이 그대로 알려 줌) */
    const fb = off + I.front.naturalHeight * k - 1;
    if (floorCol) {   /* 역 땅 색: 앞층 맨 아래 풀 띠를 그 색으로 부드럽게 덮고(12px) 그 아래를 채움(12-12 총괄 신주쿠 '옆 띠 아래 저녁 색') */
      const gr = g.createLinearGradient(0, fb - 12, 0, fb + 1);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, floorCol);
      g.fillStyle = gr; g.fillRect(0, fb - 12, w, 13);
      if (fb < h) { g.fillStyle = floorCol; g.fillRect(0, fb, w, h - fb); }
    } else if (fb < h) { g.fillStyle = bottomColor(I.front); g.fillRect(0, fb, w, h - fb); }
    /* 승객(먼 것부터) */
    if (BK.paxReady) {
      qHead = Math.min(PL - 2, camX + (w - sx) / mpp - 1.8);   /* 줄 맨 앞 = 창 오른쪽 끝 조금 안 */
      const dt = Math.min(0.05, Math.max(0, (now - (lastNow || now)) / 1000)); lastNow = now;
      for (const q of pax) {
        if (now < q.tPh) { if (q.ph !== 'alight') continue; }
        if (q.ph === 'alight') {
          if (now < q.t0) continue;
          const e = (now - q.t0) / 800;
          q.vx = 0; q.vy = -1.1; q.y = J.walk.yFar + 0.15 - 0.9 * Math.min(1, e);
          if (e >= 1) {
            q.ph = 'walk'; q.t0 = now; q.vx = 1.25 * q.out; q.vy = -0.25; q.lane = J.walk.yFar - 1.2 - rnd() * 1.4;
            const inQ = pax.filter((o) => o.ph === 'toQueue' || o.ph === 'queue').length;
            if (BK.pax.transfer && inQ < QMAX && rnd() < BK.pax.transfer) { q.ph = 'toQueue'; q.qi = inQ; q.lane = J.walk.yFar - 1.6; q.vx = 1.25; q.leave = now + 14000 + rnd() * 9000; }
          }
        } else if (q.ph === 'toQueue') {
          const tx = qHead - q.qi * QGAP, dx = tx - q.x;
          if (q.y > q.lane) q.y = Math.max(q.lane, q.y - 0.25 * dt);
          if (Math.abs(dx) < 0.06) { q.ph = 'queue'; q.vx = 0; q.t0 = now; } else { q.vx = Math.sign(dx) * 1.25; q.x += Math.sign(dx) * Math.min(Math.abs(dx), 1.25 * dt); }
        } else if (q.ph === 'queue') {
          /* 앞자리가 비면 한 칸 앞으로 · 맨 앞은 때가 되면 왼쪽으로 빠짐(갈아탐) */
          q.vx = 0;
          if (q.qi === 0 && now > q.leave) { q.ph = 'walk'; q.vx = 1.25; q.vy = 0; q.t0 = now; for (const o of pax) if ((o.ph === 'queue' || o.ph === 'toQueue') && o.qi > 0) { o.qi--; if (o.qi === 0) o.leave = Math.max(o.leave, now + 2500 + rnd() * 2500); if (o.ph === 'queue') o.ph = 'toQueue'; } }
        } else if (q.ph === 'walk') {
          q.x += q.vx * dt; if (q.y > q.lane) q.y = Math.max(q.lane, q.y + q.vy * dt); else q.vy = 0;
          if (Math.abs(q.x) > PL - 1.5) q.a = Math.max(0, q.a - dt * 2.5);
        } else if (q.ph === 'toDoor') {
          const dx = q.door - q.x; q.vy = 0;
          if (Math.abs(dx) < 0.08) { q.ph = 'board'; q.t0 = now; q.vx = 0; q.vy = 1.0; }
          else { q.vx = Math.sign(dx) * 1.1; q.x += Math.sign(dx) * Math.min(Math.abs(dx), 1.1 * dt); }
        } else if (q.ph === 'board') {
          q.vx = 0; q.vy = 1.0; q.y += 1.0 * dt; if (q.y > J.walk.yFar) q.a = Math.max(0, q.a - dt * 4);
        }
      }
      pax = pax.filter((q) => q.a > 0.02 && Math.abs(q.x) < PL + 2);
      const show = pax.filter((q) => !(q.ph === 'alight' && now < q.t0)).sort((a, b) => b.y - a.y);
      for (const q of show) {
        const clip = q.ph === 'alight' ? 'alight' : q.ph === 'wait' || q.ph === 'queue' ? 'idle' : 'walk';
        const dir = q.ph === 'alight' ? 'S' : q.ph === 'wait' || q.ph === 'board' ? 'N' : q.ph === 'queue' ? 'E' : q.vx > 0 ? 'E' : 'W';
        const { P, f, flip } = paxFrame(q.kind, clip, dir, now - q.t0);
        const [fx, fy, fw, fh, ax, ay] = f;
        const X0 = X(q.x), Y0 = row(q.y, J.platformTop);
        if (X0 < -40 || X0 > w + 40) continue;
        g.globalAlpha = q.a;
        g.fillStyle = 'rgba(40,36,30,0.28)'; g.beginPath(); g.ellipse(X0, Y0 + 1, fw * kp * 0.32, 2.2, 0, 0, 7); g.fill();
        g.save(); g.translate(X0, Y0); if (flip) g.scale(-1, 1);
        g.drawImage(P.img, fx, fy, fw, fh, -ax * kp, -ay * kp, fw * kp, fh * kp);
        g.restore();
        g.globalAlpha = 1;
        if (paxLog.length < 4000 && (q.ph === 'walk' || q.ph === 'toDoor' || q.ph === 'toQueue' || q.ph === 'alight' || q.ph === 'board')) paxLog.push({ kind: q.kind, ph: q.ph, vx: q.vx, vy: q.vy, dir, flip, t: now });
      }
    }
    /* 가까운 앞층(전봇대 · 풀 포기) — 승객보다 앞 · 빠르게 지나감 */
    pd('near');
    if (snowFx) snowFx(g, w, h);   /* 눈 오는 역(후지산 초겨울): 맨 앞 두 겹 눈송이 */
    g.restore();
    return pos;
  }

  return {
    get paxLog() { return paxLog; },
    get paxCount() { return pax.length; },
    get paxNow() { return pax.map((q) => ({ kind: q.kind, ph: q.ph, x: +q.x.toFixed(2) })); },
    get roofY() { return roofY; },
    set skyFx(f) { skyFx = f; },
    set birdsFx(f) { birdsFx = f; },
    set hazeFx(f) { hazeFx = f; },
    set floor(c) { floorCol = c || null; },
    set snowFx(f) { snowFx = f; },
    set wind(f) { windFn = f; },
    seams() { return PX ? { order: PX.names, seams: checkSeams(PX) } : null; },
    get paxPer() { return paxPer; },
    push, draw,
    get busy() { return !!cur || queue.length > 0; },
    get queued() { return queue.length; },
    get current() { return cur; },
    set onDoor(f) { onDoor = f; },
    set onOut(f) { onOut = f; },
    set onTrack(f) { onTrack = f; },
    set people(on) { peopleOn = on; },
    get people() { return peopleOn; },
    reset() { queue.length = 0; cur = null; people = []; pax = []; },
  };
}
