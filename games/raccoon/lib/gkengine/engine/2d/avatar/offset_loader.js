/* 엔진 공통 — 아바타 데이터/에셋 로더 + 룩(look) 렌더 묶음
   게임별 수치·경로는 전부 config(JSON)로 받는다(엔진에 박지 않음).

   config 형식(게임 쪽 data/avatar_data.json):
   {
     "base": "assets/",
     "parts":  { "body_a": {"file":"base/body_a.png"}, "eye_1": {...}, ... },
     "luts":   { "body": "lut/character_0000_a_body_lut.png", ... },
     "regions":{ "skin":[25,26,27,28], "hair":[24], "robe":[...], ... },
     "baseLUT": "body",                 // 바디 베이스 LUT 이름
     "layerOrder": ["body","eye","mouth","hair"],   // 뒤→앞
     "offsets": { "body_a":{"dx":0,"dy":0}, "eye_1":{"dx":8,"dy":12}, ... },
     "canvas": { "w":48, "h":80, "bodyAnchor":{"x":9,"y":5} }
   } */

import { readIndexImage, readLUTImage } from './lut_render.js';
import { buildRegionLUT } from './palette.js';
import { drawAvatar } from './compositor.js';

function loadImg(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('이미지 로드 실패: ' + src));
    im.src = src;
  });
}

/* config 의 모든 파츠 PNG + LUT PNG 를 읽어 인덱스/팔레트 데이터로 변환 */
export async function loadAvatarAssets(config) {
  const base = config.base || '';
  const parts = {}, luts = {}, colorImgs = {};
  const jobs = [];
  for (const id in config.parts) {
    jobs.push(loadImg(base + config.parts[id].file).then(im => { parts[id] = readIndexImage(im); }));
  }
  for (const name in config.luts) {
    jobs.push(loadImg(base + config.luts[name]).then(im => { luts[name] = readLUTImage(im); }));
  }
  /* 색상 파츠(모자·의상 등 이미 렌더된 RGBA)는 Image 그대로 보관 → 합성 때 스케일만 */
  for (const id in (config.colorParts || {})) {
    jobs.push(loadImg(base + config.colorParts[id].file).then(im => { colorImgs[id] = im; }));
  }
  await Promise.all(jobs);
  return { parts, luts, colorImgs, colorMeta: config.colorParts || {} };
}

/* look → 합성 spec → 논리 캔버스
   look = {
     body: "body_a",
     regionColors: { skin:{h,s,lShift}, hair:{...}, robe:{...}, sash:{...}, boots:{...} },
     eye: "eye_1"|null, mouth: "mouth_1"|null, hair: "..."|null
     // 각 슬롯 id 는 config.parts 의 키
   } */
export function renderLook(look, assets, config) {
  const off = config.offsets || {};
  const cv = config.canvas || { w: 48, h: 80 };
  const anchor = cv.bodyAnchor || { x: 0, y: 0 };
  const layers = [];

  /* 바디(부위별 색 LUT) */
  const bodyId = look.body || config.defaultBody;
  if (bodyId && assets.parts[bodyId]) {
    const baseLUT = assets.luts[config.baseLUT];
    const lut = buildRegionLUT(baseLUT, config.regions, look.regionColors || {});
    const o = off[bodyId] || { dx: 0, dy: 0 };
    layers.push({ part: assets.parts[bodyId], lut, dx: anchor.x + (o.dx || 0), dy: anchor.y + (o.dy || 0), flip: o.flip });
  }

  const slotRender = config.slotRender || {};

  /* 겹침 순서대로 추가 슬롯. look[slot] = 파츠 id (인덱스 파츠 또는 색상 파츠) */
  for (const slot of (config.layerOrder || [])) {
    if (slot === 'body') continue;
    const pid = look[slot];
    if (!pid) continue;

    /* (가) 색상 파츠(모자·의상): 스케일 + 앵커로 얹음 */
    if (assets.colorImgs && assets.colorImgs[pid]) {
      const meta = assets.colorMeta[pid] || {};
      const sr = slotRender[slot] || { scaleW: meta.w || 24, cx: 14, top: 0 };
      const w = sr.scaleW;
      const h = Math.round((meta.h || 1) * (w / (meta.w || w)));
      layers.push({
        img: assets.colorImgs[pid], w, h,
        dx: anchor.x + (sr.cx != null ? sr.cx : 14) - Math.round(w / 2),
        dy: anchor.y + (sr.top || 0),
        flip: sr.flip,
      });
      continue;
    }

    /* (나) 인덱스 파츠(눈·입): LUT 또는 회색 램프 */
    if (!assets.parts[pid]) continue;
    const o = off[pid] || { dx: 0, dy: 0 };
    const lutName = (config.slotLUT && config.slotLUT[slot]) || null;
    let lut;
    if (lutName && assets.luts[lutName]) {
      const col = (look.slotColors && look.slotColors[slot]) ? { all: look.slotColors[slot] } : null;
      lut = col ? buildRegionLUT(assets.luts[lutName], { all: rangeAll(assets.luts[lutName].len) }, col)
                : assets.luts[lutName];
    } else {
      lut = grayLUT(assets.parts[pid]);
    }
    layers.push({ part: assets.parts[pid], lut, dx: anchor.x + (o.dx || 0), dy: anchor.y + (o.dy || 0), flip: o.flip });
  }

  return drawAvatar({ layers }, cv);
}

function rangeAll(n) { const a = []; for (let i = 1; i < n; i++) a.push(i); return a; }

/* LUT 가 없는 파츠(눈 등)용 기본 회색 램프: 인덱스 R 을 밝기로, 알파는 불투명 */
function grayLUT(part) {
  let mx = 1;
  for (let i = 0; i < part.idx.length; i++) if (part.mask[i] && part.idx[i] > mx) mx = part.idx[i];
  const len = mx + 1;
  const rgba = new Uint8ClampedArray(len * 4);
  for (let i = 0; i < len; i++) {
    const v = i === 0 ? 0 : 30 + Math.round((i / mx) * 40); /* 어두운 눈/입 톤 */
    rgba[i * 4] = v; rgba[i * 4 + 1] = v; rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = i === 0 ? 0 : 255;
  }
  return { len, rgba };
}

export { loadImg };
