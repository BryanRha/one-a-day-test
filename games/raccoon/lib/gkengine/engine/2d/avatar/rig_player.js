/* 엔진 공통 — 2D 리그 재생기 (도깨비 REA 로 배운 '파츠 프리팹 + 스프라이트 교체 클립' 방식)
   원작 구조: 아바타 루트 Null 아래 파츠 렌더러(Body · Arm_A · Arm_B · Hair · Head · Mouth · Weapon …)가 있고,
   각 파츠 프리팹이 같은 이름의 동작 클립(AnimatorOverride)을 가져 클립마다 '위치 · 켜짐 · 스프라이트'를 키로 바꾼다.
   데이터: export_part.py 가 만든 part.json (parts · clips · sprites) + tex_*.png(R 인덱스) + lut_*.png
   채색: idx < LUT 길이 → LUT[idx] · idx ≥ 길이 → 피부 LUT[idx-길이] · 마젠타(255,0,255) → 투명
   좌표: Unity 월드(위가 +y) · ppu(보통 50) 로 픽셀 변환 · 스프라이트 피벗을 위치에 맞춤. 프레임워크 무관(순수 Canvas). */

const _img = (url, n = 2) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => (n > 0 ? setTimeout(() => _img(url, n - 1).then(ok, no), 300) : no(new Error(url))); i.src = url; });
/* 로컬 서버가 동시 요청을 끊는 경우가 있어 한 번 더 시도 */
async function _json(url, n = 2) { try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (n > 0) { await new Promise((r) => setTimeout(r, 300)); return _json(url, n - 1); } throw e; } }

function readPixels(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}

/* 인덱스 텍스처 → {w,h,idx} */
async function loadIndexTex(url) {
  const im = await _img(url); const d = readPixels(im); const n = im.naturalWidth * im.naturalHeight;
  const idx = new Uint8Array(n); for (let i = 0; i < n; i++) idx[i] = d[i * 4];
  return { w: im.naturalWidth, h: im.naturalHeight, idx };
}
/* LUT(N×1) → Uint8ClampedArray(N*4) */
export async function loadLUT(url) {
  const im = await _img(url); const d = readPixels(im); return new Uint8ClampedArray(d.slice(0, im.naturalWidth * 4));
}

/* 파츠 하나(프리팹 하나) 불러오기 */
export async function loadRigPart(base) {
  if (!base.endsWith('/')) base += '/';
  const j = await _json(base + 'part.json');
  const renderers = {};
  const sprites = Object.assign({}, j.sprites || {});
  const texNames = new Set(), lutNames = new Set();
  for (const p of j.parts) {
    if (p.zOrder == null) continue;
    renderers[p.rel] = p;
    if (p.baseLUT) lutNames.add(p.baseLUT);
    if (p.skinLUT) lutNames.add(p.skinLUT);
    for (const s of p.sprites || []) if (s && !sprites[s.name]) sprites[s.name] = Object.assign({ tex: p.texture }, s);
  }
  for (const s of Object.values(sprites)) if (s.tex) texNames.add(s.tex);
  const tex = {}, lut = {};
  await Promise.all([...texNames].map(async (n) => { try { tex[n] = await loadIndexTex(base + n); } catch (e) { console.warn('rig tex', n); } }));
  await Promise.all([...lutNames].map(async (n) => { lut[n] = await loadLUT(base + n); }));
  return { base, addr: j.addr, renderers, clips: j.clips, sprites, tex, lut, cache: new Map(), id: base };
}

/* 계단 키 샘플(원작 도트 클립은 값이 계단식) */
export function sampleStep(track, t) {
  if (!track || !track.length) return undefined;
  let v = track[0][1];
  for (const [kt, kv] of track) { if (kt <= t + 1e-6) v = kv; else break; }
  return v;
}

/* 파츠의 렌더러 rel 이 클립 시간 t 에서 보이는 상태 */
export function poseOf(part, clipName, rel, t) {
  const c = part.clips[clipName]; if (!c) return null;
  const tr = c.tracks[rel]; if (!tr) return null;
  if (sampleStep(tr.active, t) === 0) return null;
  const sprite = sampleStep(tr.sprite, t);
  if (!sprite) return null;
  return { sprite, x: sampleStep(tr.posx, t) || 0, y: sampleStep(tr.posy, t) || 0 };
}

/* 스프라이트 한 장을 LUT 로 칠한 캔버스 (캐시) */
export function spriteCanvas(part, name, lutArr, skinArr, key) {
  const ck = name + '|' + key;
  const hit = part.cache.get(ck); if (hit) return hit;
  const s = part.sprites[name]; if (!s) return null;
  const t = part.tex[s.tex]; if (!t) return null;
  const [rx, ry, rw, rh] = s.rect; const w = Math.round(rw), h = Math.round(rh);
  const x0 = Math.round(rx), y0 = t.h - Math.round(ry) - h;   /* Unity 사각형은 아래 기준 */
  const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h);
  const g = c.getContext('2d'); const out = g.createImageData(c.width, c.height); const o = out.data;
  const L = lutArr, n = L.length / 4, S = skinArr, sn = S ? S.length / 4 : 0;
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const sx = x0 + xx, sy = y0 + yy; if (sx < 0 || sy < 0 || sx >= t.w || sy >= t.h) continue;
      const i = t.idx[sy * t.w + sx]; let src, q;
      if (i < n) { src = L; q = i * 4; } else if (S) { src = S; q = Math.min(i - n, sn - 1) * 4; } else continue;
      const r = src[q], gg = src[q + 1], b = src[q + 2], a = src[q + 3];
      if (r === 255 && gg === 0 && b === 255) continue;   /* 마젠타 = 비움 */
      const p = (yy * w + xx) * 4; o[p] = r; o[p + 1] = gg; o[p + 2] = b; o[p + 3] = a;
    }
  }
  g.putImageData(out, 0, 0);
  part.cache.set(ck, c);
  return c;
}

/* 레이어 목록을 한 캔버스에 그린다.
   layers = [{part, rel, lut?, skin?, key?, spriteMap?(name→name)}]  뒤→앞
   opt = { clip, t, ox, oy (발 위치 픽셀), flip } */
export function drawRig(g, layers, opt) {
  for (const L of layers) {
    if (!L || !L.part) continue;
    const ps = poseOf(L.part, opt.clip, L.rel, opt.t); if (!ps) continue;
    let name = ps.sprite; if (L.spriteMap) name = L.spriteMap(name) || name;
    const r = L.part.renderers[L.rel]; if (!r) continue;
    const lut = L.lut || L.part.lut[r.baseLUT]; const skin = L.skin || (r.skinLUT ? L.part.lut[r.skinLUT] : null);
    const cv = spriteCanvas(L.part, name, lut, skin, L.key || 'base'); if (!cv) continue;
    const s = L.part.sprites[name]; const ppu = s.ppu || 50;
    const left = ps.x * ppu - s.pivot[0] * s.rect[2];
    const top = -(ps.y * ppu + (1 - s.pivot[1]) * s.rect[3]);
    const dx = opt.flip ? Math.round(opt.ox - left - s.rect[2]) : Math.round(opt.ox + left);
    const dy = Math.round(opt.oy + top);
    if (opt.flip) { g.save(); g.translate(dx + cv.width, dy); g.scale(-1, 1); g.drawImage(cv, 0, 0); g.restore(); }
    else g.drawImage(cv, dx, dy);
  }
}

/* 그리지 않고 '그릴 목록'만 만든다(배치 렌더러용) — drawRig 와 같은 계산(같은 반올림 · 같은 뒤집기 기준)
   out 항목 = { part, rel, name(스프라이트), lut, skin, key, x, y(왼쪽 위 · 논리 px), w, h, flip } */
export function rigQuads(layers, opt, out = []) {
  for (const L of layers) {
    if (!L || !L.part) continue;
    const ps = poseOf(L.part, opt.clip, L.rel, opt.t); if (!ps) continue;
    let name = ps.sprite; if (L.spriteMap) name = L.spriteMap(name) || name;
    const r = L.part.renderers[L.rel]; if (!r) continue;
    const s = L.part.sprites[name]; if (!s) continue;
    if (!L.part.tex[s.tex]) continue;
    const lut = L.lut || L.part.lut[r.baseLUT]; const skin = L.skin || (r.skinLUT ? L.part.lut[r.skinLUT] : null);
    const ppu = s.ppu || 50; const w = Math.max(1, Math.round(s.rect[2])), h = Math.max(1, Math.round(s.rect[3]));
    const left = ps.x * ppu - s.pivot[0] * s.rect[2];
    const top = -(ps.y * ppu + (1 - s.pivot[1]) * s.rect[3]);
    const x = opt.flip ? Math.round(opt.ox - left - s.rect[2]) : Math.round(opt.ox + left);
    const y = Math.round(opt.oy + top);
    out.push({ part: L.part, rel: L.rel, name, lut, skin, key: L.key || 'base', x, y, w, h, flip: !!opt.flip });
  }
  return out;
}

export function clipLength(part, clipName) { const c = part && part.clips[clipName]; return c ? c.len : 0; }

/* 동작 묶음을 나중에 붙이기(도깨비 확장 모드: 동작이 900개 가까이라 파츠마다 묶음 파일로 나눠 필요할 때만 받음)
   j = { clips:{이름:클립}, sprites:{이름:{tex,rect,pivot,ppu}} } · 새 텍스처는 part.base 기준으로 받는다 */
export async function mergeRigClips(part, j) {
  Object.assign(part.clips, j.clips || {});
  const need = new Set();
  for (const [n, s] of Object.entries(j.sprites || {})) { if (!part.sprites[n]) part.sprites[n] = s; if (s.tex && !part.tex[s.tex]) need.add(s.tex); }
  await Promise.all([...need].map(async (n) => { try { part.tex[n] = await loadIndexTex(part.base + n); } catch (e) { console.warn('rig tex', n); } }));
  return part;
}
