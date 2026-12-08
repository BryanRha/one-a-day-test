/* 엔진 공통 — 파츠 합성기 (겹침 순서 + 파츠별 오프셋/뒤집기)
   도깨비 관찰 순서(뒤→앞): 꼬리/날개 → 몸 → 뒷팔 → 얼굴(face→eye→mouth→hair) → 모자 → 앞팔+무기.
   앵커는 데이터(오프셋 JSON)로 빼서 손으로 맞춘다. 좌표는 '논리 캔버스' 픽셀(native 비율). */

import { partToCanvas } from './lut_render.js';

/* 아바타 한 장을 논리 캔버스에 그린다.
   spec.layers = [{ part, lut, dx, dy, flip }]  (뒤→앞 순서)
     part = readIndexImage 결과(또는 이미 만든 canvas 를 넘기려면 raw:canvas)
     lut  = {len,rgba}  (part 가 raw canvas 면 무시)
   base = { w, h }  논리 캔버스 크기
   반환: 논리 캔버스(HTMLCanvasElement) */
export function drawAvatar(spec, base) {
  const c = document.createElement('canvas');
  c.width = base.w; c.height = base.h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (const ly of spec.layers) {
    if (!ly) continue;
    /* 세 종류: 색상 이미지(img, 스케일) · 완성 캔버스(raw) · 인덱스+LUT(part,lut) */
    let src, w, h;
    if (ly.img) {
      src = ly.img;
      w = ly.w || src.naturalWidth || src.width;
      h = ly.h || src.naturalHeight || src.height;
    } else {
      src = ly.raw ? ly.raw : partToCanvas(ly.part, ly.lut);
      w = src.width; h = src.height;
    }
    const dx = Math.round(ly.dx || 0), dy = Math.round(ly.dy || 0);
    if (ly.flip) {
      g.save();
      g.translate(dx + w, dy);
      g.scale(-1, 1);
      g.drawImage(src, 0, 0, w, h);
      g.restore();
    } else {
      g.drawImage(src, dx, dy, w, h);
    }
  }
  return c;
}

/* 논리 캔버스를 화면 캔버스에 nearest 로 확대해 그린다(도트 유지).
   fit = 'contain' 중앙 정렬, 정수 배율 우선. */
export function blitScaled(logical, displayCanvas, opts = {}) {
  const g = displayCanvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const dw = displayCanvas.width, dh = displayCanvas.height;
  g.clearRect(0, 0, dw, dh);
  let scale = Math.min(dw / logical.width, dh / logical.height);
  if (opts.integer !== false) scale = Math.max(1, Math.floor(scale));
  const w = Math.round(logical.width * scale), h = Math.round(logical.height * scale);
  const x = Math.round((dw - w) / 2), y = opts.top != null ? opts.top : Math.round((dh - h) / 2);
  g.drawImage(logical, 0, 0, logical.width, logical.height, x, y, w, h);
  return { scale, x, y, w, h };
}
