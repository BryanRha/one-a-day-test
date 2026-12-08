// gamekit · gkasset v1 불러오기 + 프레임 고르기 (엔진 없이 순수 JS — 맵 엔진 · 캔버스 2D · Phaser 어디서나)
// 쓰는 법
//   import { loadAsset, frameOf, dirFromScreen } from './runtime/gkasset.js';
//   const A = await loadAsset('assets/animal.json');               // { meta, image, normal, sprites, frames, ppu }
//   const f = frameOf(A, 'animal', 'walk', dir, t);                // { f:[x,y,w,h,ax,ay], flip, index }
//   dir = dirFromScreen(dx, dy)                                    // 화면에서 가는 쪽(아래 + y) → 0~7 (0 아래 · 2 오른쪽 · 4 위 · 6 왼쪽)
// 8방향 순서: 0 S(아래 · 카메라 쪽) · 1 SE · 2 E · 3 NE · 4 N(뒤) · 5 NW · 6 W · 7 SW — 저장 안 한 방향은 dirMap 의 [저장 번호, 좌우 반전]
export const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];

function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error('그림 없음 ' + src)); im.src = src; });
}

export async function loadAsset(url, { normal = true } = {}) {
  const r = await fetch(url); if (!r.ok) throw new Error('gkasset 없음 ' + url);
  const meta = await r.json();
  if (meta.format !== 'gkasset') throw new Error('gkasset 형식이 아님 ' + url);
  if ((meta.v | 0) > 1) throw new Error('더 새 gkasset 판 v' + meta.v);
  const base = url.slice(0, url.lastIndexOf('/') + 1);
  const [image, nimg] = await Promise.all([loadImage(base + meta.image), normal && meta.normal ? loadImage(base + meta.normal) : null]);
  return { meta, base, url, image, normal: nimg, sprites: meta.sprites, frames: meta.frames, ppu: meta.ppu, tiles: meta.tiles || {}, name: meta.name };
}

/* 동작 길이(초) — 멈춘 그림(fps 0)은 0 */
export function clipLength(A, sprite, clip) {
  const c = A.sprites[sprite].clips[clip]; if (!c || !c.fps) return 0;
  return c.frames[0].length / c.fps;
}

/* 동작 · 방향 · 시간 → 프레임. once 동작은 마지막 장에서 멈춤 */
export function frameOf(A, sprite, clip, dir = 0, t = 0) {
  const s = A.sprites[sprite]; if (!s) throw new Error('스프라이트 없음 ' + sprite);
  const c = s.clips[clip] || s.clips[Object.keys(s.clips)[0]];
  const [si, flip] = s.dirMap[((dir % s.dirMap.length) + s.dirMap.length) % s.dirMap.length] || [0, 0];
  const list = c.frames[Math.min(si, c.frames.length - 1)];
  let k = 0;
  if (c.fps > 0 && list.length > 1) { k = Math.floor(Math.max(0, t) * c.fps); k = c.loop === false ? Math.min(k, list.length - 1) : k % list.length; }
  const index = list[k];
  return { f: A.frames[index], flip: !!flip, index };
}

/* 화면 방향(dx 오른쪽 + · dy 아래 +) → 8방향 번호 */
export function dirFromScreen(dx, dy) {
  if (!dx && !dy) return 0;
  const a = Math.atan2(dx, dy);   /* 아래 = 0 · 오른쪽 = +90° */
  return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
}
/* 맵(월드 x 오른쪽 · z 화면 안쪽)에서 가는 쪽 → 8방향 (카메라 yaw 0 기준: z+ = 화면 위) */
export function dirFromWorld(dx, dz) { return dirFromScreen(dx, -dz); }

/* 그림 한 장의 월드 크기(m)와 기준점 비율 */
export function frameMetrics(A, f) {
  const [, , w, h, ax, ay] = f; return { w: w / A.ppu, h: h / A.ppu, ax: ax / w, ay: ay / h };
}
