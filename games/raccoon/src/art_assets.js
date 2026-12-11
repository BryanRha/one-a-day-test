/* v0.2 그림 리소스 — Figma 생성 원화를 gamekit 변환기(gkasset v1)로 바꾼 아틀라스 + 노멀맵 (tools/art/build_assets.py)
   화면: 바닥은 위에서 똑바로 본 평면(판정 좌표 그대로) · 가구 · 사람 · 동물 · 야식은 35° 로 서 있는 그림을 발자리에 세움(앞면이 보이는 비스듬한 평면 화법)
   - 가구는 가림막 칸(rooms.js occ) 너비에 맞추고 발(아래 변)을 칸 아래 변에 붙임 → 칸 전체를 그림이 덮음(그림 ≥ 판정)
   - 그리는 순서: 발 y 가 작은(위쪽) 것부터. 야식 · 유인 물건은 맨 위 층(가구 뒤에 숨지 않게) · 캐릭터는 가구에 가려도 옅은 몸이 보임(ghost)
   - 빛: GL 이면 stage.js 가 맵 엔진 extra 로 노멀맵 빛을 받게 그림 · ?gl=0 이면 같은 목록을 캔버스 2D 로(빛 없이)
   좌표는 세계 u(1m = 100u). 리소스가 없거나 아직 안 왔으면 ART.ready = false → 예전 코드 그림(sprites.js · art.js)이 그대로 그림 */
import { loadAsset, frameOf, dirFromScreen } from '../lib/gkasset/gkasset.js?v=28aad55267';

export const ART = { ready: false, err: '', A: {}, floor: {}, look: null };
const NAMES = ['furn', 'items', 'chars1', 'owner_stand', 'owner_sit', 'cat', 'raccoon', 'rac_side'];
const FLOORS = { carpet: 'floor_carpet.webp', wood: 'floor_wood.webp', tile: 'floor_tile.webp' };

function img(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('그림 없음 ' + src)); i.src = src; }); }

/** 한 번만 불러옴(실패하면 예전 그림 그대로) */
let loading = null;
export function loadArt(base = 'assets/art/') {
  if (loading) return loading;
  if (typeof document === 'undefined' || typeof fetch === 'undefined') return (loading = Promise.resolve(false));
  loading = Promise.all([
    ...NAMES.map((n) => loadAsset(base + n + '.json').then((a) => { ART.A[n] = a; })),
    ...Object.entries(FLOORS).map(([k, f]) => img(base + f).then((i) => { ART.floor[k] = i; })),
  ]).then(() => { ART.ready = true; ART.ver = (ART.ver || 0) + 1; return true; }).catch((e) => { ART.err = String(e && e.message || e); ART.ready = false; return false; });
  return loading;
}

/* ── 한 장 고르기 ── */
const fr0 = (A, name, clip = 'idle', dir = 0, t = 0) => frameOf(A, name, clip, dir, t);
/** 그림 한 장 + 세계 크기(u) → 그리기 항목. w · h 는 그릴 크기(u), x · y 는 발(u), lift 는 화면 위로 띄움(u) */
function mk(A, fr, x, y, w, h, o = {}) { return { A, fr, x, y, w, h, lift: o.lift || 0, alpha: o.alpha ?? 1, tint: o.tint || null, emissive: o.emissive || 0, top: !!o.top, ghost: !!o.ghost, sort: o.sort ?? y }; }
/** 원래 비율로 k(u/m) 배 */
function natural(A, fr, k) { const [, , w, h] = fr.f; return [w / A.ppu * k, h / A.ppu * k]; }

/* ── 가구 · 엄폐 소품 배치(방마다 한 번) ── */
/* 그림 종류 k → 쓸 조각 · 높이(m, 앞면 몫) */
const FURN_OF = {
  tv: ['tv', 0.55], tv_v: ['tv_v', 0.55], cabinet: ['cabinet', 0.9], cabinet_v: ['cabinet_v', 0.9], shelf_low: ['cabinet', 0.8],
  shelf: ['shelf', 1.6, 130], shelf_h: ['shelf', 1.6, 140], shelf_v: ['shelf_v', 1.6], books: ['books', 0.5, 110],
  armchair: ['armchair', 0.8], readchair: ['readchair', 0.8], lowtable: ['lowtable', 0.4], dining: ['dining', 0.7], desk: ['desk', 0.75],
  island: ['island', 0.85], bin: ['bin', 0.5], globe: ['globe', 0.9], counter_v: ['counter_v', 0.85, 0, 260], cabinet_vv: ['cabinet_v', 0.9],
};
const COVER_OF = { curtain: ['curtain', 0.75, 2.0], coat: ['coat', 0.7, 1.4], basket: ['basket', 0.7, 0.5], chair: ['chair', 0.45, 0.8, 100], mat: ['mat', 0.6, 0.2], books: ['books', 0.6, 0.5], plant: ['plant2', 0.6, 1.0] };
function hashS(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h >>> 0; }

function pick(r) {
  const k = r.k, wide = r.w >= r.h;
  if (k === 'sofa' || k === 'sofa_v') { if (k === 'sofa_v' || r.h > r.w * 1.3) return ['sofa_v', 0.8]; if (r.w < r.h * 1.4) return ['armchair', 0.8]; return ['sofa', 0.8]; }
  if (k === 'fridge') return wide ? ['fridge', 1.8] : ['fridge_v', 1.8];
  if (k === 'counter') return [null, 0.9];
  if (k === 'plant') return [(hashS(r.x + ',' + r.y) & 1) ? 'plant' : 'plant2', 1.2];
  return FURN_OF[k] || ['cabinet', 0.8];
}
/** 칸 r(u) 에 조각 name 을 너비 맞춤으로 세움. hM = 앞면 높이(m) — 그림 키 = 칸 깊이 + 앞면 × 0.75 (위 벽 쪽은 방 밖으로 너무 나가지 않게) */
function fitIn(out, A, name, x, y, w, h, hM, o = {}) {
  const fr = fr0(A, name); const [nw, nh] = natural(A, fr, 100);
  const sx = w / nw; let T = h + hM * 100 * 0.75;
  T = Math.min(T, y + h + 14);   /* 위 벽 바깥으로 14u 넘게 나가지 않음 */
  T = Math.max(T, h + 10);
  let sy = T / (nh * sx); sy = Math.max(0.62, Math.min(1.55, sy));
  out.push(mk(A, fr, x + w / 2, y + h, w, nh * sx * sy, o));
}
export function roomProps(room) {
  if (!ART.ready) return [];
  const A = ART.A.furn, out = [];
  for (const r of room.occ) {
    if (r.k === 'counter') {   /* 긴 조리대: 개수대 · 가스레인지 칸을 번갈아 */
      const n = Math.max(1, Math.round(r.w / 120)), cw = r.w / n;
      for (let i = 0; i < n; i++) fitIn(out, A, i % 3 === 1 ? 'stove' : 'sink', r.x + i * cw, r.y, cw, r.h, 0.9);
      continue;
    }
    const [name, hM, mod, modV] = pick(r);
    if (mod && r.w > mod * 1.4) {   /* 긴 책장 · 책 더미: 같은 칸을 이어 붙임 */
      const n = Math.round(r.w / mod), cw = r.w / n;
      for (let i = 0; i < n; i++) fitIn(out, A, name, r.x + i * cw, r.y, cw, r.h, hM);
    } else if (modV && r.h > modV * 1.4) {
      const n = Math.round(r.h / modV), ch = r.h / n;
      for (let i = 0; i < n; i++) fitIn(out, A, name, r.x, r.y + i * ch, r.w, ch, hM, { sort: r.y + (i + 1) * ch });
    } else fitIn(out, A, name, r.x, r.y, r.w, r.h, hM);
  }
  /* 엄폐 소품: 칸보다 작게 · 칸 아래 변에 발 → 숨은 너구리를 반쯤 가림 */
  for (const r of room.hide) {
    const c = COVER_OF[r.k]; if (!c) continue;
    const [name, wk, hM, mod] = c;
    if (mod && r.w > mod * 1.4) { const n = Math.round(r.w / mod), cw = r.w / n; for (let i = 0; i < n; i++) { const w = cw * wk; out.push(sized(A, name, r.x + i * cw + cw / 2, r.y + r.h - 6, w)); } continue; }
    const w = Math.min(r.w * wk, r.k === 'curtain' ? 90 : 999);
    const x = r.k === 'curtain' ? (r.x < 40 ? r.x + w / 2 + 2 : r.x + r.w > 920 ? r.x + r.w - w / 2 - 2 : r.x + r.w / 2) : r.x + r.w / 2;
    out.push(sized(A, name, x, r.y + r.h - 6, w, r.k === 'curtain' ? Math.min(r.h + 70, r.y + r.h + 10) : 0));
  }
  return out;
}
function sized(A, name, x, y, w, hFix = 0) { const fr = fr0(A, name); const [nw, nh] = natural(A, fr, 100); const k = w / nw; return mk(A, fr, x, y, w, hFix || nh * k); }

/* ── 야식 · 유인 물건 · 자루 ── */
export function foodItem(id, kind, x, y, t = 0, size = 1) {
  if (!ART.ready) return null;
  const A = ART.A.items, fr = fr0(A, A.sprites[id] ? id : 'plate');
  const base = kind === 'snack' ? 50 : kind === 'legend' ? 70 : 60;
  const [nw, nh] = natural(A, fr, 100), k = base * size / Math.max(nw, nh * 0.85);
  return mk(A, fr, x, y + nh * k * 0.42, nw * k, nh * k, { lift: Math.sin(t * 3 + x) * 3, emissive: kind === 'snack' ? 0.35 : kind === 'legend' ? 0.75 : 0.55, top: true });
}
export function lureItem(k, x, y, alpha = 1, lift = 0) {
  if (!ART.ready) return null;
  const A = ART.A.items, fr = fr0(A, k === 'can' ? 'can' : 'ball'); const [nw, nh] = natural(A, fr, 100), s = (k === 'can' ? 44 : 34) / nw;
  return mk(A, fr, x, y + nh * s * 0.4, nw * s, nh * s, { alpha, lift, emissive: 0.2, top: true });
}

/* ── 캐릭터 ── 방향: 게임 각도(0 = 오른쪽 · y 아래) → 8방향 */
const dirOf = (a) => dirFromScreen(Math.cos(a), Math.sin(a));
/* 꾸미기(그림만): 털 · 자루 색을 곱셈 빛깔로 */
export const LOOK_TINT = { burlap: null, stripe: { sack: [0.75, 0.85, 1.25] }, silver: { body: [1.3, 1.32, 1.42] }, hood: { body: [0.78, 0.74, 0.95], sack: [0.7, 0.6, 0.95] }, gilt: { sack: [1.35, 1.1, 0.55] } };
const RAC_K = 118, OWN_K = 86, CAT_K = 135;

/** 너구리: 옆(동작 파츠 · E/W 와 대각선) · 앞뒤(방향 시트 + 걸음 들썩) · 숨음/구르기(웅크린 그림) · 들킴(놀람 동작) */
export function raccoonItems(P, o) {
  if (!ART.ready) return [];
  const { pose, k, t, alpha = 1, lookId = 'burlap', dark = 0 } = o;
  const LT = LOOK_TINT[lookId] || {}, out = [];
  const tint = mulTint(LT.body, dark);
  const d = dirOf(P.face);
  if (pose === 'hide' || pose === 'roll') {
    const A = ART.A.chars1, fr = fr0(A, 'rac_hide'); const [nw, nh] = natural(A, fr, RAC_K * 0.95);
    const sq = pose === 'roll' ? 1 + Math.sin(t * 40) * 0.06 : 1 + Math.sin(t * 3) * 0.02;
    const it = mk(A, { ...fr, flip: pose === 'roll' ? Math.sin(t * 20) > 0 : Math.cos(P.face) < 0 }, P.x, P.y + nh * 0.12, nw, nh * sq, { alpha, tint, lift: pose === 'roll' ? Math.abs(Math.sin(t * 20)) * 6 : 0 });
    out.push(it); return out;
  }
  const side = d !== 0 && d !== 4;
  if (side || pose === 'caught') {
    const A = ART.A.rac_side;
    const clip = pose === 'caught' ? 'surprise' : pose === 'run' ? 'run' : pose === 'walk' ? 'walk' : pose === 'crawl' ? 'sneak' : 'idle';
    const fps = A.sprites.rac_side.clips[clip].fps, n = A.sprites.rac_side.clips[clip].frames[0].length;
    const tt = pose === 'caught' ? k * (n / fps) : clip === 'idle' ? t : k * (n / fps);
    const fr = frameOf(A, 'rac_side', clip, Math.cos(P.face) >= 0 ? 2 : 6, tt);
    const [nw, nh] = natural(A, fr, RAC_K);
    out.push(mk(A, fr, P.x, P.y + nh * 0.1, nw, nh, { alpha, tint, lift: pose === 'pick' ? -4 : 0 }));
  } else {
    const A = ART.A.raccoon, fr = frameOf(A, 'raccoon', 'idle', d, 0); const [nw, nh] = natural(A, fr, RAC_K);
    const moving = pose === 'walk' || pose === 'run' || pose === 'crawl';
    const ph = k * Math.PI * 2, amp = pose === 'run' ? 7 : pose === 'walk' ? 4 : 2;
    const lift = moving ? Math.abs(Math.sin(ph)) * amp : 0, sq = pose === 'crawl' ? 0.86 : moving ? 1 - Math.abs(Math.cos(ph)) * 0.04 : 1 + Math.sin(t * 3) * 0.015;
    out.push(mk(A, fr, P.x + (moving ? Math.sin(ph) * 2 : 0), P.y + nh * 0.1, nw * (2 - sq) ** 0.3, nh * sq, { alpha, tint, lift }));
  }
  return out;
}
/** 자루 덧그림(개수로 커짐) — 너구리 등 자리 */
export function sackItem(P, n, lookId, alpha, t, moving) {
  if (!ART.ready || n <= 0) return null;
  const A = ART.A.items, fr = fr0(A, 'sack'); const [nw, nh] = natural(A, fr, 100);
  const s = (24 + Math.min(7, n) * 4.2) / nw, w = nw * s * (1 + (moving ? Math.sin(t * 14) * 0.04 : 0));
  const LT = LOOK_TINT[lookId] || {};
  const back = Math.cos(P.face), d = dirOf(P.face), side = d !== 0 && d !== 4;
  const x = P.x - (side ? Math.sign(back || 1) * 14 : 0), y = P.y + 2;
  return mk(A, fr, x, y, w, nh * s, { alpha, tint: LT.sack || null, lift: side ? 34 : d === 4 ? 26 : 30, sort: P.y + 3 });
}
function mulTint(t, dark) { const k = 1 - dark; const b = t || [1, 1, 1]; return dark > 0 || t ? [b[0] * k, b[1] * k, b[2] * k * (1 + dark * 0.4)] : null; }

export function ownerItem(e, pose, t) {
  if (!ART.ready) return null;
  const sit = pose === 'sit';
  const A = sit ? ART.A.owner_sit : ART.A.owner_stand, name = sit ? 'owner_sit' : 'owner_stand';
  const fr = frameOf(A, name, 'idle', dirOf(e.ang), 0); const [nw, nh] = natural(A, fr, OWN_K);
  const walk = pose === 'walk', ph = (e.walkT || t) * 1.4 * Math.PI * 2;
  const lift = walk ? Math.abs(Math.sin(ph)) * 4 : 0, sq = sit ? 1 + Math.sin(t * 2.5) * 0.012 : walk ? 1 - Math.abs(Math.cos(ph)) * 0.025 : 1;
  return mk(A, fr, e.x + (walk ? Math.sin(ph) * 1.5 : 0), e.y + (sit ? 26 : 12), nw, nh * sq, { lift, emissive: 0.05 });
}
export function catItem(e, pose, t) {
  if (!ART.ready) return null;
  if (pose === 'doze') { const A = ART.A.chars1, fr = fr0(A, 'cat_doze'); const [nw, nh] = natural(A, fr, 100); return mk(A, fr, e.x, e.y + nh * 0.2, nw, nh * (1 + Math.sin(t * 2) * 0.03)); }
  const d = dirOf(e.ang);
  if ((pose === 'sit' || pose === 'sniff') && d === 0) { const A = ART.A.chars1, fr = fr0(A, 'cat_sit'); const [nw, nh] = natural(A, fr, 100); return mk(A, fr, e.x, e.y + 8, nw, nh); }
  const A = ART.A.cat, fr = frameOf(A, 'cat', 'idle', d, 0); const [nw, nh] = natural(A, fr, CAT_K);
  const run = pose === 'run', ph = t * (run ? 14 : 4);
  return mk(A, fr, e.x, e.y + nh * 0.08, nw, nh * (run ? 1 - Math.abs(Math.cos(ph)) * 0.05 : 1), { lift: run ? Math.abs(Math.sin(ph)) * 6 : 0 });
}
export function robotItem(e, t) {
  if (!ART.ready) return null;
  const A = ART.A.chars1, fr = fr0(A, 'robot'); const [nw, nh] = natural(A, fr, 100);
  return mk(A, { ...fr, flip: Math.cos(e.ang) < 0 }, e.x, e.y + nh * 0.35, nw, nh, { lift: Math.sin(t * 30) * 0.4 });
}

/* ── 그리기 순서 · 2D 그리기 ── */
export function sortItems(items) {
  const a = items.filter(Boolean);
  a.sort((p, q) => (p.top - q.top) || (p.sort - q.sort));
  return a;
}
/** 캔버스 2D(빛 없음 · ?gl=0 · 타이틀 · 상점 미리보기) — g 는 세계 u 좌표로 맞춰 둔 것 */
export function drawItems2D(g, items, dim = 0) {
  for (const it of items) {
    const [sx, sy, fw, fh, ax, ay] = it.fr.f, kx = it.w / fw, ky = it.h / fh;
    g.save(); g.globalAlpha *= it.alpha; g.translate(it.x, it.y - it.lift);
    if (it.fr.flip) g.scale(-1, 1);
    g.drawImage(it.A.image, sx, sy, fw, fh, -ax * kx, -ay * ky, fw * kx, fh * ky);
    g.restore();
  }
  if (dim > 0) { /* 밤: 위에서 어둡게 덮는 건 부르는 쪽(배경과 같이) */ }
}
/** 빛깔 입힌 2D 한 장(상점 미리보기) */
export function drawTinted2D(g, it) {
  if (!it.tint) { drawItems2D(g, [it]); return; }
  const [sx, sy, fw, fh] = it.fr.f; const c = document.createElement('canvas'); c.width = fw; c.height = fh; const x = c.getContext('2d');
  x.drawImage(it.A.image, sx, sy, fw, fh, 0, 0, fw, fh); x.globalCompositeOperation = 'multiply';
  const tc = it.tint.map((v) => Math.max(0, Math.min(255, Math.round(v * 200))));
  x.fillStyle = `rgb(${tc[0]},${tc[1]},${tc[2]})`; x.fillRect(0, 0, fw, fh); x.globalCompositeOperation = 'destination-in'; x.drawImage(it.A.image, sx, sy, fw, fh, 0, 0, fw, fh);
  drawItems2D(g, [{ ...it, A: { image: c }, fr: { ...it.fr, f: [0, 0, fw, fh, it.fr.f[4], it.fr.f[5]] } }]);
}

/** GL(맵 엔진 extra) 항목: u → m · 발 y 순서는 높이 0.0001 씩으로 묶어 둠(위에서 똑바로 보는 카메라라 높이가 화면에 안 보임) */
export function toLitItems(items, H) {
  const out = []; let i = 0;
  for (const it of items) {
    const [, , fw, fh] = it.fr.f, A = it.A;
    const scale = (it.w / 100) * A.ppu / fw, sy = (it.h / 100) / (fh * scale / A.ppu);
    out.push({ asset: A, frame: it.fr, pos: [it.x / 100, 0.001 + (i++) * 0.0004, (H - it.y + it.lift) / 100], scale, sy, alpha: it.alpha, tint: it.tint || undefined, emissive: it.emissive });
  }
  return out;
}
