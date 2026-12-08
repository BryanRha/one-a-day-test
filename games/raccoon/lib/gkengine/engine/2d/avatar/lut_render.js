/* 엔진 공통 — LUT 채색 렌더러 (도깨비 REA 로 배운 '회색 베이스 + 256×1 LUT' 방식)
   베이스 텍스처의 R 채널이 팔레트 인덱스, 알파가 실루엣.
   출력색 = LUT[ base.R ] · 출력알파 = base.A 가 있을 때만 LUT[base.R].a
   프레임워크 의존 없음(순수 Canvas). 확대는 호출 쪽에서 nearest(imageSmoothing=false). */

/* 인덱스 PNG(HTMLImageElement) → {w,h,idx:Uint8,mask:Uint8}
   idx = R 채널(팔레트 인덱스), mask = 알파>0 (실루엣) */
export function readIndexImage(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const n = c.width * c.height;
  const idx = new Uint8Array(n), mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    idx[i] = d[i * 4];
    mask[i] = d[i * 4 + 3] > 8 ? 1 : 0;
  }
  return { w: c.width, h: c.height, idx, mask };
}

/* LUT PNG(256×1 등 N×1) → {len, rgba:Uint8ClampedArray(len*4)} */
export function readLUTImage(img) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  const rgba = new Uint8ClampedArray(w * 4);
  for (let x = 0; x < w; x++) {
    rgba[x * 4] = d[x * 4];
    rgba[x * 4 + 1] = d[x * 4 + 1];
    rgba[x * 4 + 2] = d[x * 4 + 2];
    rgba[x * 4 + 3] = d[x * 4 + 3];
  }
  return { len: w, rgba };
}

/* 인덱스 파츠 + LUT → ImageData (native 크기, 채색 완료)
   lut 는 {len,rgba}. 인덱스가 LUT 범위를 넘으면 clamp. */
export function renderPart(part, lut) {
  const { w, h, idx, mask } = part;
  const out = new ImageData(w, h);
  const o = out.data, L = lut.rgba, len = lut.len;
  for (let i = 0; i < idx.length; i++) {
    const p = i * 4;
    if (!mask[i]) { o[p + 3] = 0; continue; }
    let r = idx[i]; if (r >= len) r = len - 1;
    const q = r * 4;
    o[p] = L[q]; o[p + 1] = L[q + 1]; o[p + 2] = L[q + 2];
    o[p + 3] = L[q + 3]; /* 팔레트 알파(인덱스0 = 0 = 투명) */
  }
  return out;
}

/* 채색된 ImageData 를 작은 캔버스로(합성기에서 drawImage 로 겹침) */
export function partToCanvas(part, lut) {
  const img = renderPart(part, lut);
  const c = document.createElement('canvas');
  c.width = part.w; c.height = part.h;
  c.getContext('2d').putImageData(img, 0, 0);
  return c;
}
