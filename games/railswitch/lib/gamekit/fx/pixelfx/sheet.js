/* gamekit · 구운 스프라이트 시트 재생기 (bake.mjs 로 만든 PNG + json)
   무거운 이펙트(화면 전체 · 입자 많은 것)는 미리 구워 그림 한 장으로 재생하면 매 프레임 계산이 없다.
   json 은 Aseprite 식(frames 배열 + meta.pixelfx: fps · loop · frameSize · pivot) — Phaser atlas 로더도 그대로 읽음.
     const boom = await loadSheet('fx/big-explosion.json');
     const s = playSheet(boom, { x, y, scale: 2 });      x, y = 효과의 기준점(pivot)이 올 화면 좌표
     매 프레임: s.update(dt); s.draw(ctx); if (s.done()) 지우기 */
import { safeDt } from './safe.js';

/** json 주소를 받아 그림까지 불러온다(그림 주소는 json 옆의 meta.image) */
export async function loadSheet(jsonUrl) {
  const url = new URL(jsonUrl, location.href);
  const j = await (await fetch(url)).json();
  const img = new Image();
  img.src = new URL(j.meta.image, url).href;
  await img.decode();
  const px = j.meta.pixelfx || {};
  const first = j.frames[0];
  return {
    img,
    frames: j.frames.map((f) => [f.frame.x, f.frame.y, f.frame.w, f.frame.h]),
    fps: px.fps || Math.round(1000 / (first.duration || 33)),
    loop: !!px.loop,
    size: px.frameSize || [first.frame.w, first.frame.h],
    pivot: px.pivot || [0, 0],
    /* 이미 배율을 넣어 구웠으면(bake --scale k) 기준점도 그만큼 */
    baked: px.bakedScale || 1,
  };
}

/** 한 번 재생(반복 시트는 stop() 전까지 반복). scale 은 정수 권장(도트 유지) */
export function playSheet(sheet, { x = 0, y = 0, scale = 1, flip = false, alpha = 1 } = {}) {
  let t = 0, stopped = false;
  const n = sheet.frames.length, dur = n / sheet.fps;
  return {
    get t() { return t; },
    update(dt) { t += safeDt(dt); },
    stop() { stopped = true; },
    done() { return stopped || (!sheet.loop && t >= dur); },
    draw(ctx) {
      if (this.done()) return;
      const i = sheet.loop ? Math.floor(t * sheet.fps) % n : Math.min(n - 1, Math.floor(t * sheet.fps));
      const [sx, sy, sw, sh] = sheet.frames[i];
      const k = scale, px = sheet.pivot[0] * sheet.baked * k, py = sheet.pivot[1] * sheet.baked * k;
      const s = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
      ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
      ctx.drawImage(sheet.img, sx, sy, sw, sh, -px, -py, sw * k, sh * k);
      ctx.restore(); ctx.imageSmoothingEnabled = s;
    },
  };
}
