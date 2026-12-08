/* 엔진 공통 — 염색(LUT 재채색) 근사기
   원작 데이터(CustomDyeData): 슬롯마다 LUT 구간(LutStart~LutEnd) · 원본 명도 범위(SourceLightnessMin/Max · SourceRefLightness)
   · 결과 명도 범위(ToneLightnessMin/Max) · LightnessOffset · 곡선(DyeCurve: _lightnessStrength · _hueDrift · _chromaMul).
   원작 셰이더 코드는 난독화로 못 봄 → 위 값의 이름 뜻대로 OKLab(L·C·h) 공간에서 재구성한 [근사]다.
   결과 = 염색색의 색상·채도 + 원본 칸의 명암 차이(기준 명도 대비)를 곡선 세기만큼 유지. */

function srgb2lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function lin2srgb(c) { c = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(c * 255))); }
export function rgb2oklch(r, g, b) {
  r = srgb2lin(r); g = srgb2lin(g); b = srgb2lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
export function oklch2rgb(L, C, h) {
  const A = C * Math.cos(h), B = C * Math.sin(h);
  const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
  const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
  const s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
  return [lin2srgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
          lin2srgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
          lin2srgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)];
}
/* Unity AnimationCurve(에르미트) 평가 */
export function evalCurve(curve, t) {
  const k = curve && curve.m_Curve; if (!k || !k.length) return 1;
  if (t <= k[0].time) return k[0].value;
  if (t >= k[k.length - 1].time) return k[k.length - 1].value;
  for (let i = 0; i < k.length - 1; i++) {
    const a = k[i], b = k[i + 1];
    if (t <= b.time) {
      const dt = b.time - a.time, u = (t - a.time) / dt, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * a.value + (u3 - 2 * u2 + u) * a.outSlope * dt + (-2 * u3 + 3 * u2) * b.value + (u3 - u2) * b.inSlope * dt;
    }
  }
  return 1;
}
export function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }

/* baseLUT(Uint8ClampedArray) + dye(part.json 의 dye) + 색(hex) → 새 LUT */
export function dyeLUT(base, dye, hex) {
  const out = new Uint8ClampedArray(base);
  if (!dye || !hex) return out;
  const [tL, tC, th] = rgb2oklch(...hex2rgb(hex));
  const cv = dye.curve || null;
  for (const s of dye.slots || []) {
    const n = base.length / 4;
    for (let i = s.LutStart; i <= Math.min(s.LutEnd, n - 1); i++) {
      const q = i * 4; if (base[q + 3] === 0) continue;
      if (base[q] === 255 && base[q + 1] === 0 && base[q + 2] === 255) continue;
      const [L] = rgb2oklch(base[q], base[q + 1], base[q + 2]);
      const span = Math.max(1e-4, s.SourceLightnessMax - s.SourceLightnessMin);
      const u = Math.max(0, Math.min(1, (L - s.SourceLightnessMin) / span));
      const ls = cv ? evalCurve(cv._lightnessStrength, u) : 1;
      const hd = cv ? evalCurve(cv._hueDrift, u) : 0;
      const cm = cv ? evalCurve(cv._chromaMul, u) : 1;
      let L2 = tL + (L - s.SourceRefLightness) * ls + (s.LightnessOffset || 0);
      if (s.ToneLightnessMax > s.ToneLightnessMin && !(s.ToneLightnessMin === 0 && s.ToneLightnessMax === 1)) {
        L2 = Math.max(s.ToneLightnessMin * 0.9, Math.min(s.ToneLightnessMax, L2));
      }
      L2 = Math.max(0.02, Math.min(0.98, L2));
      const C2 = tC * cm * (s.OverallDyeStrength == null ? 1 : s.OverallDyeStrength);
      const h2 = th + hd * 0.35;   /* 색상 흐름 세기 [임시] */
      const [r, g, b] = oklch2rgb(L2, C2, h2);
      out[q] = r; out[q + 1] = g; out[q + 2] = b;
    }
  }
  return out;
}
