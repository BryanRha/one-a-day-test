/* 엔진 공통 — LUT 팔레트 조작 (영역별 색 바꾸기)
   도깨비는 파츠 하나의 색을 LUT(256×1)로 입힌다. 같은 베이스라도 LUT 만 바꾸면 스킨/색 변주.
   한 파츠 안의 '부위'(피부·머리·의상·신발)는 베이스 R 인덱스 묶음으로 구분된다 →
   그 인덱스들의 LUT 색만 목표 색으로 갈아끼워 '부위별 색 선택'을 만든다(명암은 유지). */

export function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0; const l = (mx + mn) / 2;
  const d = mx - mn;
  if (d > 1e-6) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

export function hsl2rgb(h, s, l) {
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const hue = (p, q, t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue(p, q, h + 1 / 3); g = hue(p, q, h); b = hue(p, q, h - 1 / 3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/* LUT 복제 */
export function cloneLUT(lut) {
  return { len: lut.len, rgba: new Uint8ClampedArray(lut.rgba) };
}

/* 한 LUT 의 인덱스 묶음(indices)을 목표 색으로 다시 칠함.
   target = { h, s, lShift } (HSL 색상·채도로 치환, 밝기는 원래 명암 유지 + lShift 보정)
   명암(l)은 베이스 LUT 의 상대 밝기를 그대로 써서 입체감 유지. */
export function recolorRegion(lut, indices, target) {
  const out = cloneLUT(lut);
  const h = ((target.h || 0) / 360), s = (target.s == null ? 0.6 : target.s), lShift = target.lShift || 0;
  for (const i of indices) {
    if (i < 0 || i >= out.len) continue;
    const q = i * 4;
    if (out.rgba[q + 3] === 0) continue; /* 투명 인덱스는 건드리지 않음 */
    const [, , l0] = rgb2hsl(lut.rgba[q], lut.rgba[q + 1], lut.rgba[q + 2]);
    const l = Math.min(1, Math.max(0, l0 + lShift));
    const [r, g, b] = hsl2rgb(h, s, l);
    out.rgba[q] = r; out.rgba[q + 1] = g; out.rgba[q + 2] = b;
  }
  return out;
}

/* 여러 부위를 한 번에 적용. regionColors = { regionName: target }, regions = { regionName: [indices] } */
export function buildRegionLUT(baseLUT, regions, regionColors) {
  let lut = cloneLUT(baseLUT);
  for (const name in regionColors) {
    const idxs = regions[name];
    if (!idxs) continue;
    lut = recolorRegion(lut, idxs, regionColors[name]);
  }
  return lut;
}

/* 스와치 미리보기용 대표 색(HSL target → CSS rgb). 중간 밝기로 보여줌. */
export function swatchCSS(target) {
  const [r, g, b] = hsl2rgb((target.h || 0) / 360, target.s == null ? 0.6 : target.s,
    Math.min(0.72, Math.max(0.3, 0.55 + (target.lShift || 0))));
  return `rgb(${r},${g},${b})`;
}
