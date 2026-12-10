// engine/2d/parallax — 겹친 판 시차(패럴랙스) 배경 + 끝없는 반복 (캔버스 2D · 옆 스크롤 · 2026-12-08)
// 그림을 먼 것 → 가까운 것 순서의 층으로 쌓고, 카메라가 움직이면 층마다 depth 만큼만 따라 움직인다(0 = 하늘처럼 고정 · 1 = 땅과 같이 · 1 보다 크면 앞 가림막).
// wrap 'x' | 'y' | 'xy' 면 카메라 따라 감싸 그려 끝이 없다(그림은 이음새 없게 — tools/asset/layer.py). 3D 맵의 먼 하늘 판(map_backdrop)과 같은 층 정의를 쓴다.
//
//   const P = createParallax({ layers: [
//     { src: 'sky.png', depth: 0, stretch: true },                          하늘(화면 높이에 맞춰 늘림)
//     { src: 'clouds.png', depth: 0.05, y: 0.45, scroll: [6, 0] },          구름(스스로 흐름 px/초)
//     { src: 'mountains.png', depth: 0.15, y: 0.72, haze: 0.35 },           먼 산(안개 색으로 흐리게)
//     { src: 'trees.png', depth: 0.6, y: 0.86 },
//     { src: 'grass_front.png', depth: 1.35, y: 1, alpha: 0.95 },          앞 가림막
//   ], haze: '#9fb6d0', pixel: true }, { base: 'assets/parallax/' });
//   await P.ready;
//   매 프레임: P.draw(ctx, { x: 카메라 x(px), y: 카메라 y(px) }, 화면 너비, 화면 높이, 시간(초)) — 층 사이에 게임 그림을 끼우려면 P.draw(…, { from, to }) 로 나눠 그림
//
// 층 칸: src | img(이미지 · 캔버스) · depth · y(층 아래 끝 — 화면 높이 비율 0 위 ~ 1 아래 · 기본 1) · x(가로 시작 px) · scale(그림 배율 · 기본 1 — pixel 이면 정수 권장)
//        h(층 높이를 화면 비율로 — scale 대신) · wrap('x' 기본 | 'y' | 'xy' | 'none') · stretch(하늘: 화면 높이를 꽉 채움) · scroll([px/초, px/초])
//        dy(세로 시차 비율 — 기본 depth · 0 이면 세로로 안 움직임) · alpha · blend('lighter' 등 캔버스 합성) · haze(0~1 — def.haze 색으로 미리 섞음) · fill(층 아래를 이 색으로 채움)
// 화면 좌표는 정수로 잘라 그린다(pixel: true 기본 — 도트가 흔들리지 않게). 층마다 그리기 = 화면을 덮는 반복 수(보통 2~4번)만.

const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('그림 못 불러옴 ' + src)); im.src = src; });

/* 안개 색 섞은 사본(한 번만 굽기) */
function hazed(img, color, amt) {
  if (!amt || !color) return img;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d');
  x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = amt; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

export function createParallax(def, { base = '' } = {}) {
  const P = { def, layers: [], ready: null, stats: { draws: 0 } };
  const pixel = def.pixel !== false;
  P.ready = Promise.all((def.layers || []).map(async (L, i) => {
    const img = L.img || (L.src ? await loadImg(/^(\/|https?:|data:|blob:)/.test(L.src) ? L.src : base + L.src) : null);
    P.layers[i] = { ...L, img: img ? hazed(img, def.haze, L.haze) : null };
  })).then(() => P);

  /** 층 그리기. cam = { x, y }(화면 왼쪽 위의 월드 px — 세로는 def.y0 기준) · W, H 화면 px · t 초 · o.from/o.to 층 번호 범위(끝 제외) */
  P.draw = (ctx, cam, W, H, t = 0, o = {}) => {
    const from = o.from ?? 0, to = o.to ?? P.layers.length; let draws = 0;
    const r = pixel ? Math.round : (v) => v;
    for (let i = from; i < to; i++) {
      const L = P.layers[i]; if (!L || !L.img) continue;
      const im = L.img; const d = L.depth ?? 1;
      const sc = L.stretch ? H / im.height : L.h ? (L.h * H) / im.height : (L.scale ?? 1);
      const tw = im.width * sc, th = im.height * sc; if (tw < 1 || th < 1) continue;
      const sx = L.scroll ? L.scroll[0] * t : 0, sy = L.scroll ? L.scroll[1] * t : 0;
      const ox = (L.x ?? 0) - cam.x * d + sx;
      const oy = L.stretch ? 0 : (L.y ?? 1) * H - th - (cam.y - (def.y0 ?? 0)) * (L.dy ?? d) + sy;
      const wrap = L.wrap || 'x', wx = wrap === 'x' || wrap === 'xy', wy = wrap === 'y' || wrap === 'xy';
      ctx.save(); if (L.alpha != null) ctx.globalAlpha = L.alpha; if (L.blend) ctx.globalCompositeOperation = L.blend;
      const xs = wx ? ox - Math.ceil(ox / tw) * tw : ox, ys = wy ? oy - Math.ceil(oy / th) * th : oy;
      const xe = wx ? W : xs + 1, ye = wy ? H : ys + 1;
      for (let y = ys; y < ye; y += th) for (let x = xs; x < xe; x += tw) {
        if (x + tw <= 0 || x >= W || y + th <= 0 || y >= H) continue;
        /* 정수 끝점으로 잘라 그림 → 이웃 장 사이 틈(반 픽셀) 없음 */
        const x0 = r(x), y0 = r(y); ctx.drawImage(im, x0, y0, r(x + tw) - x0, r(y + th) - y0); draws++;
      }
      if (L.fill && !wy) { const yb = r(oy + th); if (yb < H) { ctx.fillStyle = L.fill; ctx.fillRect(0, yb, W, H - yb); draws++; } }
      ctx.restore();
    }
    P.stats.draws = draws; return draws;
  };
  /** 층의 지금 화면 위치(게임 판정 · 디버그용) */
  P.layerOffset = (i, cam, t = 0) => { const L = P.layers[i]; const d = L.depth ?? 1; return { x: (L.x ?? 0) - cam.x * d + (L.scroll ? L.scroll[0] * t : 0), y: -(cam.y - (def.y0 ?? 0)) * (L.dy ?? d) }; };
  return P;
}
