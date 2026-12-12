/* 궤도 스위치 — 열차 그림(Blender 로 구운 위 · 옆 그림) 읽기 · 그리기
   그림: assets/trains/<railcar|express>_<top|side>_<R|B|Y|G>.png · trains.json (tools/blender/trains.py)
   앞(진행 방향) = 그림 오른쪽. 위 그림은 판에서 곡선 접선 방향으로 돌려 그린다.
   차종: F = 시골 1량 디젤 동차(양 끝 운전석 — 앞뒤는 등 색으로) · X = 급행(쐐기 코 = 앞) */

export const KIND_ART = { F: 'railcar', X: 'express', H: 'freight' };   /* H = 화물(하이지마 · 디젤 기관차 + 탱크차 · freight_<top|side>_T · 크기는 freight_top_R 로 잼) */
export const TOP_W = 27;                 /* 판 위 열차 폭(가상 단위) — 길이는 그림 비율대로 */
const BODY_W_M = 2.9;                    /* 실제 차폭(m) */

const imgs = new Map();
let meta = null;
let ready = false;

export async function loadTrains(base = 'assets/trains/') {
  meta = await (await fetch(base + 'trains.json')).json();
  const jobs = [];
  for (const [key, it] of Object.entries(meta.items)) {
    const im = new Image();
    im.decoding = 'async';
    im.src = base + it.file;
    imgs.set(key, im);
    jobs.push(im.decode().catch(() => null));
  }
  await Promise.all(jobs);
  ready = true;
  return meta;
}
export const trainsReady = () => ready;
export function trainImg(kind, view, color) { return imgs.get(`${KIND_ART[kind] || 'railcar'}_${view}_${color}`) || imgs.get(`${KIND_ART[kind] || 'railcar'}_${view}_R`); }
function item(kind, view, color) { return meta && (meta.items[`${KIND_ART[kind] || 'railcar'}_${view}_${color}`] || meta.items[`${KIND_ART[kind] || 'railcar'}_${view}_R`]); }

/* 판 위 열차 크기(가상 단위): 길이 · 폭 · 몸 앞끝(가운데에서) */
export function topSize(kind) {
  const it = item(kind, 'top', 'R');
  if (!it) return { w: kind === 'X' ? 92 : 74, h: TOP_W * 1.24, half: kind === 'X' ? 44 : 36, off: 0 };
  const k = TOP_W / BODY_W_M;            /* 가상/m */
  const w = (it.w / meta.topPpm) * k, h = (it.h / meta.topPpm) * k;
  return { w, h, half: (it.span[1] - 0.15) * k, back: (-it.span[0] - 0.15) * k, off: ((it.span[0] + it.span[1]) / 2) * k };
}

/* 위 그림: (x, y) 가운데 · ang = 앞 방향(라디안) */
export function drawTop(g, kind, color, x, y, ang, o = {}) {
  const im = trainImg(kind, 'top', color);
  const S = topSize(kind);
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  /* 그림자: 해는 왼쪽 위 → 오른쪽 아래로 */
  if (!o.noShadow) {
    g.save();
    g.rotate(-ang);
    g.translate(5, 6);
    g.rotate(ang);
    g.fillStyle = 'rgba(20,24,18,0.38)';
    g.beginPath(); g.roundRect(-S.back - 1, -TOP_W / 2 - 1, S.back + S.half + 2, TOP_W + 2, 7); g.fill();
    g.restore();
  }
  if (o.ring) {
    g.strokeStyle = o.ring; g.lineWidth = o.ringW || 5;
    g.beginPath(); g.roundRect(-S.back - 5, -TOP_W / 2 - 5, S.back + S.half + 10, TOP_W + 10, 10); g.stroke();
  }
  if (im && im.complete && im.naturalWidth) {
    if (o.gray) g.filter = 'grayscale(1) brightness(0.8)';
    g.drawImage(im, S.off - S.w / 2, -S.h / 2, S.w, S.h);
    g.filter = 'none';
  } else {
    g.fillStyle = o.fallback || '#888';
    g.beginPath(); g.roundRect(-S.back, -TOP_W / 2, S.back + S.half, TOP_W, 6); g.fill();
  }
  /* 앞 · 뒤 등: 앞은 흰 전조등 두 개 + 앞쪽 옅은 빛, 뒤는 붉은 후미등 두 개 */
  if (!o.noLights) {
    const fx = S.half - 1, bx = -S.back + 1, ly = TOP_W * 0.3;
    if (o.headOn !== false) {
      const grd = g.createRadialGradient(fx + 4, 0, 1, fx + 14, 0, 26);
      grd.addColorStop(0, 'rgba(255,250,215,0.55)'); grd.addColorStop(1, 'rgba(255,250,215,0)');
      g.fillStyle = grd; g.beginPath(); g.moveTo(fx, -ly - 3); g.lineTo(fx + 38, -ly - 14); g.lineTo(fx + 38, ly + 14); g.lineTo(fx, ly + 3); g.closePath(); g.fill();
      g.fillStyle = '#fffbe6';
      for (const s of [-1, 1]) { g.beginPath(); g.arc(fx, s * ly, 2.8, 0, 7); g.fill(); }
    }
    g.fillStyle = '#ff3a2e';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(bx, s * ly, 2.3, 0, 7); g.fill(); }
  }
  g.restore();
  return S;
}

/* 옆 그림(승강장 창): 레일 면 왼쪽 위치 x · 레일 높이 y · 1 m = ppm px(화면) · 앞 = 오른쪽.
   돌려주는 값: 그림의 몸 앞끝 x · 문 자리(x 목록) */
export function drawSide(g, kind, color, xc, railY, ppm, o = {}) {
  const im = trainImg(kind, 'side', color);
  const it = item(kind, 'side', color);
  if (!it) return null;
  const k = ppm / meta.sidePpm;
  const w = it.w * k, h = it.h * k;
  const left = xc + it.span[0] * ppm;
  const top = railY + meta.railUp * ppm - h;
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  if (im && im.complete && im.naturalWidth) g.drawImage(im, left, top, w, h);
  g.globalAlpha = 1;
  return { left, right: left + w, top, nose: xc + (it.span[1] - 0.3) * ppm };
}

/* 문 자리(옆 그림의 실제 m · 열차 가운데 기준) — 문 열림 연출용 */
export const DOORS = { railcar: [-7.8, 7.8], express: [-9.5, 5.75] };
export const DOOR_W = { railcar: 1.1, express: 1.0 };
