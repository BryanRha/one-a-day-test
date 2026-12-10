/* gamekit · pixelfx 안전 감싸기 + 도트 이펙트 층
   - 원본(src/)은 고치지 않는다. 여기서 감싸서 쓴다.
   - 왜: 프레임 시간(dt)이 0 아래로 들어가면 원본 impacts/impact-frame 이 예외를 낸다
     (시간이 음수가 되어 없는 프레임을 읽음). 탭 복귀 · 시계 되돌림 · 계산 실수로 음수/NaN dt 가 올 수 있으므로
     모든 이펙트의 update 앞에서 dt 를 [0, maxDt] 로 자르고 NaN · Infinity 는 0 으로 바꾼다.
   - 쓰는 법은 gamekit/README.md '최소 예 1' */
import { createFx, createAct, createFrame, clearFrame, composite } from './src/core/index.js';

/** 프레임 시간 다듬기: 숫자가 아니거나 0 아래면 0, 너무 크면 maxDt(기본 0.1초 — 탭 복귀 때 한 번에 튀지 않게) */
export function safeDt(dt, maxDt = 0.1) {
  if (typeof dt !== 'number' || !Number.isFinite(dt) || dt <= 0) return 0;
  return dt > maxDt ? maxDt : dt;
}

/** 이미 만든 인스턴스(createFx · createAct 결과)를 감싼다 — update 만 바꾸고 나머지(t · shake · frozen 등)는 그대로 */
export function guard(inst, maxDt = 0.1) {
  const g = Object.create(inst);
  g.update = (dt) => inst.update(safeDt(dt, maxDt));
  g.raw = inst;
  return g;
}

/** createFx 와 같은데 dt 가 안전한 판 */
export const createSafeFx = (mod, o, maxDt) => guard(createFx(mod, o), maxDt);
/** createAct(기본 인형이 같이 움직이는 효과)의 안전한 판 — 우리 캐릭터에 쓸 땐 draw(frame, { body:false, target:false }) */
export const createSafeAct = (mod, o, maxDt) => guard(createAct(mod, o), maxDt);

/* 작은 캔버스: OffscreenCanvas 가 없는 옛 사파리(16.3 이하)는 일반 canvas 로 */
function smallCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    try { const c = new OffscreenCanvas(w, h); if (c.getContext('2d')) return c; } catch (e) { /* 아래로 */ }
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

/**
 * 도트 이펙트 층 하나: 화면(논리 px) ÷ pixel 크기의 작은 버퍼에 이펙트들을 그리고, 게임 캔버스에 정수 배율로 올린다.
 *   const layer = createFxLayer({ width: 390, height: 844, pixel: 2 });
 *   layer.spawn(hitSpark, x, y, { palette: PAL.ice, flip: true });   x, y 는 게임 화면 좌표(논리 px)
 *   매 프레임: layer.update(dt); layer.draw(ctx);                     ctx 는 게임의 2D 컨텍스트(배율 · dpr 은 ctx 변환을 따름)
 * pixel: 이펙트 도트 1개가 화면 몇 px 인지(정수). 캐릭터 도트와 맞추면 자연스럽다.
 * max: 동시에 살아 있는 이펙트 수 상한(넘으면 가장 오래된 것부터 지움 — 약한 폰 보호)
 */
export function createFxLayer({ width, height, pixel = 2, max = 24, maxDt = 0.1 } = {}) {
  let ps = 1, fr = null, cv = null, g = null, img = null;
  const live = [];
  function resize(w, h, p = ps) {
    ps = Math.max(1, Math.round(p)); width = w; height = h;
    const bw = Math.ceil(w / ps), bh = Math.ceil(h / ps);
    fr = createFrame(bw, bh); cv = smallCanvas(bw, bh); g = cv.getContext('2d'); img = g.createImageData(bw, bh);
  }
  resize(width, height, pixel);
  return {
    get pixel() { return ps; },
    get count() { return live.length; },
    get frame() { return fr; },
    resize,
    /** 이펙트 하나 띄우기 — 돌려준 인스턴스로 stop()(반복 효과 끄기) · done() 확인 */
    spawn(mod, x, y, opts = {}) {
      const f = createSafeFx(mod, { ...opts, x: Math.round(x / ps), y: Math.round(y / ps) }, maxDt);
      live.push(f);
      while (live.length > max) live.shift();
      return f;
    },
    update(dt) {
      for (const f of live) f.update(dt);
      for (let i = live.length - 1; i >= 0; i--) if (live[i].done()) live.splice(i, 1);
    },
    /** ctx 의 (dx, dy) 에 화면 크기(width × height)로 그린다. 이펙트가 없으면 아무것도 안 함 */
    draw(ctx, dx = 0, dy = 0) {
      if (!live.length) return;
      clearFrame(fr);
      for (const f of live) f.draw(fr);
      composite(fr, img.data, null);
      g.putImageData(img, 0, 0);
      const s = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cv, dx, dy, fr.w * ps, fr.h * ps);
      ctx.imageSmoothingEnabled = s;
    },
    clear() { live.length = 0; },
  };
}
