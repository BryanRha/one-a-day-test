// engine/2d/parallax — 움직이는 타일(캔버스 2D · 물 · 용암 · 폭포) (2026-12-08 · 기법 3)
// 세 가지를 섞어 쓴다 — 3D 맵 엔진(map_terrain 바닥 그림 anim)과 같은 이름:
//   frames: 타일 여러 장을 fps 로 번갈기(거품 · 끓는 용암) · flow: 그림을 흘림(px/초 — 강 · 폭포) · wobble: 줄마다 가로로 일렁임(물결 — 타일 안에서 주기가 맞아 이음새 없음)
//   glow: 스스로 빛남(같은 그림을 '더하기'로 한 번 더 · pulse 로 숨쉬기) + halo(칸 위로 번지는 빛 띠)
//
//   const lava = await createTileAnim({ frames: ['lava_0.png', 'lava_1.png', 'lava_2.png'], fps: 4, flow: [6, 0], wobble: [1, 2, 1.5],
//                                      glow: { alpha: 0.35, pulse: [0.3, 0.5], halo: 18, color: '#ff7a2a' } }, { base: 'assets/parallax/' });
//   매 프레임: lava.draw(ctx, x, y, w, h, t, { ox, oy })   — 칸 x, y, w, h(화면 px)를 타일로 채움 · ox/oy = 월드 기준점(카메라 따라 무늬가 같이 움직이게: -camX 등)
// sheet: { src, cols, rows, n } 로 한 장 시트도 됨. 타일 한 장은 이음새 없게(tools/asset/prop.py --tile --seamless).
// 한 프레임에 타일 하나당 작은 캔버스 1장 갱신 + 패턴 채우기 1번 — 칸이 많아도 무늬 계산은 한 번.

const loadImg = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('그림 못 불러옴 ' + src)); im.src = src; });

export async function createTileAnim(def, { base = '' } = {}) {
  const url = (s) => (/^(\/|https?:|data:|blob:)/.test(s) ? s : base + s);
  let frames = [];
  if (def.frames) frames = await Promise.all(def.frames.map((f) => (typeof f === 'string' ? loadImg(url(f)) : f)));
  else if (def.sheet) {
    const sh = typeof def.sheet.src === 'string' ? await loadImg(url(def.sheet.src)) : def.sheet.src; const cols = def.sheet.cols || 1, rows = def.sheet.rows || 1, n = def.sheet.n || cols * rows;
    const fw = sh.width / cols, fh = sh.height / rows;
    for (let k = 0; k < n; k++) { const c = document.createElement('canvas'); c.width = fw; c.height = fh; c.getContext('2d').drawImage(sh, (k % cols) * fw, Math.floor(k / cols) * fh, fw, fh, 0, 0, fw, fh); frames.push(c); }
  } else if (def.img || def.src) frames = [def.img || await loadImg(url(def.src))];
  const tw = frames[0].width, th = frames[0].height;
  const buf = document.createElement('canvas'); buf.width = tw; buf.height = th; const bx = buf.getContext('2d');
  const A = { def, frames, w: tw, h: th, buf, frameAt: null };
  const fps = def.fps || 6, n = frames.length, ping = def.mode === 'pingpong';
  A.frameAt = (t) => { if (n < 2) return 0; const k = Math.floor(t * fps), m = ping ? 2 * n - 2 : n; const p = ((k % m) + m) % m; return p < n ? p : m - p; };   /* 음수 시각도(감싸 나눔) */
  let lastKey = null, pat = null, patCtx = null;
  /* 이 시각의 타일 한 장(일렁임 적용) → buf. wobble = [세기 px, 타일 높이당 물결 수(정수), 빠르기] — 줄 단위로 가로로 밀고 넘친 쪽은 반대편으로 감쌈 */
  A.tile = (t) => {
    const k = A.frameAt(t), wb = def.wobble; const ph = wb ? Math.round(t * (wb[2] || 1) * 12) : 0;   /* 일렁임은 1/12 초 단위로만 바꿈(도트 깜빡임 방지 · 캐시) */
    const key = k + ':' + ph; if (key === lastKey) return buf; lastKey = key; pat = null;
    const im = frames[k];
    if (!wb) { bx.clearRect(0, 0, tw, th); bx.drawImage(im, 0, 0); return buf; }
    bx.clearRect(0, 0, tw, th); const amp = wb[0], waves = Math.max(1, Math.round(wb[1] || 1)), ts = ph / 12;
    for (let y = 0; y < th; y++) {
      const s = Math.round(amp * Math.sin((y / th) * waves * Math.PI * 2 + ts * Math.PI * 2)); const m = ((s % tw) + tw) % tw;
      if (m === 0) bx.drawImage(im, 0, y, tw, 1, 0, y, tw, 1); else { bx.drawImage(im, 0, y, tw - m, 1, m, y, tw - m, 1); bx.drawImage(im, tw - m, y, m, 1, 0, y, m, 1); }
    }
    return buf;
  };
  /** 칸 채우기. o.ox/o.oy = 무늬 기준점(화면 px — 보통 -카메라 x, -카메라 y) · o.scale(타일 배율 · 도트면 정수) · o.glow(false 면 빛 안 냄) */
  A.draw = (ctx, x, y, w, h, t = 0, o = {}) => {
    const sc = o.scale ?? def.scale ?? 1; A.tile(t);
    if (!pat || patCtx !== ctx) { pat = ctx.createPattern(buf, 'repeat'); patCtx = ctx; }
    const fl = def.flow || [0, 0]; const px = Math.round((o.ox ?? 0) + fl[0] * t * sc), py = Math.round((o.oy ?? 0) + fl[1] * t * sc);
    pat.setTransform(new DOMMatrix([sc, 0, 0, sc, px, py]));
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.fillStyle = pat; ctx.fillRect(x, y, w, h);
    const g = def.glow; if (g && o.glow !== false) {
      const pu = g.pulse ? 1 + g.pulse[0] * Math.sin(t * (g.pulse[1] || 1) * Math.PI * 2) : 1;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, Math.min(1, (g.alpha ?? 0.3) * pu)); ctx.fillRect(x, y, w, h);   /* 밝은 곳이 더 밝게(= emit × 그림) */
      if (g.halo) {   /* 칸 위(또는 아래)로 번지는 빛: 납작한 타원 그러데이션(모서리가 각지지 않게) */
        const r = w / 2 + g.halo, cx = x + w / 2, cy = o.haloDown ? y + h : y; const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, g.color || '#ff8a3a'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = Math.max(0, Math.min(1, (g.haloAlpha ?? 0.35) * pu)); ctx.translate(cx, cy); ctx.scale(1, g.halo / r); ctx.fillStyle = gr; ctx.fillRect(-r, o.haloDown ? 0 : -r, 2 * r, r); }
    }
    ctx.restore();
  };
  return A;
}
