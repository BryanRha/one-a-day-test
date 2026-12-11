// 의상 (겉모습만 · 능력치 없음) — 원어데이 안에서만 보임
//   moon  달빛 예복: 소장자 전용 (hello().owned 이면 무료로 열림)
//   gold  황금 별자리: 원어데이 골드 상품 'outfit' (bm.spend 성공 · 다음 실행부터 hello().items 에 'outfit')
//   aurora 오로라 망토: 광고 5번 모으면 열림 (하루 2번 · 소장자는 광고 없이 같은 횟수 · 테스터 시트 6 · 2026-12-03)
//   지금 있는 원화를 다시 칠하고(옷 · 머리색) + 따라다니는 빛 장식(후광 · 입자)을 더함
import { load, save } from './save.js?v=14ab9b486e';
import { bm } from './oad_bm.js?v=14ab9b486e';

export const OUTFITS = {
  moon: { name: '달빛 예복', desc: '은빛 남색 예복 · 초승달 가루', hue: 224, hueDark: 236, sat: 0.5, lift: 0.1, tints: [0xE8F0FF, 0xB8C8FF, 0xFFFFFF], halo: 0xC8D8FF, how: 'owner' },
  gold: { name: '황금 별자리', desc: '금빛 드레스 · 별자리 후광', hue: 46, hueDark: 28, sat: 0.9, lift: 0.22, tints: [0xFFE14D, 0xFFF3B0, 0xFFB86A], halo: 0xFFD95A, how: 'gold', sku: 'outfit' },
  /* 위(청록) → 아래(보라)로 색이 흐르는 다시 칠하기 + 오로라 띠 */
  aurora: { name: '오로라 망토', desc: '흐르는 오로라 빛 · 빛의 띠', hueTop: 168, hueBottom: 284, sat: 0.75, lift: 0.14, tints: [0x7AFFD8, 0xB89AFF, 0xFFFFFF], halo: 0x7AFFD8, how: 'ad', need: 5 },
};
export const OUTFIT_ORDER = ['moon', 'gold', 'aurora'];
export const AURORA_NEED = OUTFITS.aurora.need;
let bought = false;   /* 이번 실행에서 골드로 산 것 (다음 실행부터는 hello().items 로) */

export const outfitShown = () => bm.info.ok;
export function outfitUnlocked(id) {
  const info = bm.info;
  if (!info.ok) return false;
  if (id === 'moon') return !!info.owned;
  if (id === 'gold') return bought || (info.items || []).includes('outfit');
  if (id === 'aurora') return (load().outfitAds || 0) >= AURORA_NEED;
  return false;
}
// 지금 입은 의상 (원어데이 밖이거나 잠겨 있으면 null → 기본 모습)
export function activeOutfit() { const o = load().outfit; return o && OUTFITS[o] && outfitUnlocked(o) ? o : null; }
export function wear(id) { const d = load(); d.outfit = id && outfitUnlocked(id) ? id : null; save(); }
/* 오로라 망토: 광고(소장자는 광고 없이) 1회 모음 → 다 모으면 바로 입음 · 반환 { ok, n, done } */
export function addAuroraAd() {
  const d = load(); d.outfitAds = Math.min(AURORA_NEED, (d.outfitAds || 0) + 1);
  const done = d.outfitAds >= AURORA_NEED;
  if (done) d.outfit = 'aurora';
  save(); return { ok: true, n: d.outfitAds, done };
}
export async function buyGold() {
  const r = await bm.spend('outfit');
  if (r.ok) { bought = true; wear('gold'); }
  return r;
}

// 원화 다시 칠하기: 피부(밝은 살구색)는 그대로, 채도 있는 옷 · 머리 · 장식만 의상 색으로
const rgb2hsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const hue2 = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
const hsl2rgb = (h, s, l) => {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, k = h / 360;
  return [hue2(p, q, k + 1 / 3) * 255, hue2(p, q, k) * 255, hue2(p, q, k - 1 / 3) * 255];
};
export function outfitKey(scene, key, id = activeOutfit()) {
  if (!id) return key;
  const out = `${key}__${id}`;
  if (scene.textures.exists(out)) return out;
  const o = OUTFITS[id], src = scene.textures.get(key).getSourceImage();
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height), px = img.data;
  const grad = o.hueTop != null, w4 = c.width * 4;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const [h, s, l] = rgb2hsl(px[i], px[i + 1], px[i + 2]);
    if (s < 0.18 || l > 0.93 || l < 0.06) continue;                 /* 흰 · 검은 테두리 · 회색은 그대로 */
    if (h >= 8 && h <= 48 && l >= 0.55 && s <= 0.85) continue;     /* 피부 */
    const k = Math.min(1, (s - 0.18) / 0.2);                         /* 경계는 부드럽게 섞음 */
    /* 어두운 곳은 깊은 색(hueDark) · 밝은 곳은 맑은 색(hue), 그림자를 lift 만큼 들어 올려 금 · 은처럼 빛나게 */
    const L = Math.min(0.92, o.lift + l * (1 - o.lift * 0.6));
    /* 오로라: 그림 높이에 따라 색이 흐름 (위 청록 → 아래 보라) + 밝은 곳은 살짝 하얗게 */
    const hh = grad ? o.hueTop + (o.hueBottom - o.hueTop) * (Math.floor(i / w4) / c.height) : o.hueDark + (o.hue - o.hueDark) * Math.min(1, L / 0.7);
    const [r, gg, b] = hsl2rgb(hh, Math.min(1, Math.max(0.55, s) * o.sat), L);
    px[i] = px[i] + (r - px[i]) * k; px[i + 1] = px[i + 1] + (gg - px[i + 1]) * k; px[i + 2] = px[i + 2] + (b - px[i + 2]) * k;
  }
  g.putImageData(img, 0, 0);
  scene.textures.addCanvas(out, c);
  return out;
}

// 따라다니는 빛 장식: 천천히 도는 별자리 후광 + 반짝이 가루 (+ 오로라는 위로 흐르는 빛의 띠)
//   반환: { halo, dust, parts(장면에 넣을 것 전부), setPos, setVisible, destroy }
export function outfitFx(scene, id, scale = 1) {
  const o = OUTFITS[id];
  const halo = scene.add.image(0, 0, 'circle').setTint(o.halo).setAlpha(0.34).setScale(2.1 * scale).setBlendMode('ADD');
  scene.tweens.add({ targets: halo, angle: 360, duration: 14000, repeat: -1 });
  scene.tweens.add({ targets: halo, alpha: 0.16, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const dust = scene.add.particles(0, 0, id === 'moon' ? 'flake' : 'spark', {
    x: { min: -150 * scale, max: 150 * scale }, y: { min: -200 * scale, max: 200 * scale }, speedY: { min: -30, max: 60 }, lifespan: 1300,
    scale: { start: 0.55 * scale, end: 0 }, alpha: { start: 0.95, end: 0 }, rotate: { min: 0, max: 360 }, frequency: 60, tint: o.tints, blendMode: 'ADD',
  });
  const band = id === 'aurora' ? scene.add.particles(0, 0, 'glow', {
    x: { min: -170 * scale, max: 170 * scale }, y: { min: -40 * scale, max: 220 * scale }, speedY: { min: -90, max: -40 }, lifespan: 1800,
    scaleX: { start: 0.16 * scale, end: 0.05 * scale }, scaleY: { start: 1.8 * scale, end: 2.6 * scale }, alpha: { start: 0.42, end: 0 }, frequency: 110, tint: [0x7AFFD8, 0xB89AFF, 0x9AE8FF], blendMode: 'ADD',
  }) : null;
  const parts = band ? [band, halo, dust] : [halo, dust];
  return { halo, dust, parts, setPos(x, y) { for (const p of parts) p.setPosition(x, y); }, setVisible(v) { halo.setVisible(v); dust.emitting = v; if (band) band.emitting = v; }, destroy() { for (const p of parts) p.destroy(); } };
}
