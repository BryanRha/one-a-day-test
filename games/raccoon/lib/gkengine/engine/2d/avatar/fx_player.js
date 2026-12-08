/* 엔진 공통 — 2D 이펙트 재생기 (원작 유니티 ParticleSystem 설정을 그대로 돌림 · fx v1 · tools/fx_convert.py 가 만듦)
   원리
     - 이펙트 = 노드 나무(Transform: 위치 · 쿼터니언 · 크기) + 노드마다 파티클 시스템 / 스프라이트 / 메시 / 트레일 / 선
     - 파티클은 유니티 규칙대로 3D 로 시뮬레이션(방출 시간 · 버스트 · 모양 · 수명 · 속도 · 중력 · 수명 곡선 · 속도 제한 · 힘 · 노이즈 · 시트 애니 · 하위 방출)
     - 그리기만 2D: 정사영 화면 = (x, -(y·ky + z·kz)) × ppu  (y = 위, z = 화면 안쪽 바닥 깊이 · kz = 바닥 원이 눌린 비율)
       빌보드 · 늘림 · 바닥 빌보드 · 세로 빌보드 · 메시(삼각형 전부 투영) 를 사각형 / 삼각형(꼭짓점 하나 겹친 사각형) 목록으로 낸다
     - 곡선 = 유니티 Hermite 키(접선 그대로) · 그라디언트 = 색 키 · 알파 키(섞기/고정)
   사용
     const lib = createFxLibrary({ base: '…/assets/fx/' }); await lib.init(); await lib.load('fx_basic_hit');
     const W = createFxWorld(lib, { ppu: 50 });   — 카메라 · 액터 크기 기본값 = 원작(아래 설명)
     const fx = W.spawn('fx_basic_hit', { x, y, dir: 0~7, scale: 1, follow: () => [x, y] });  fx.stop();
     매 프레임: W.update(dt); W.quads(listBack, listFront)  → batch_gl R.fx(list)
   fx 사각형 항목 = { img, mat, n(3|4), p:[x0,y0,…], uv:[u0,v0,…], c:[r,g,b,a], d1:[4], d2:[4], ground } (풀에서 재사용 — 다음 quads() 까지만 유효) */

/* ---------------- 곡선 · 그라디언트 ---------------- */
export function evalCurve(keys, t) {
  const n = keys.length; if (!n) return 0;
  if (n === 1 || t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1; while (i < n - 1 && keys[i][0] < t) i++;
  const a = keys[i - 1], b = keys[i], dt = b[0] - a[0];
  if (dt <= 0) return b[1];
  const o = a[3], q = b[2];
  if (!isFinite(o) || !isFinite(q) || Math.abs(o) > 1e30 || Math.abs(q) > 1e30) return a[1];   /* 계단 접선 */
  const s = (t - a[0]) / dt, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * dt * o + (-2 * s3 + 3 * s2) * b[1] + (s3 - s2) * dt * q;
}
/* MinMaxCurve: 숫자 = 상수 · {m:1 곡선 · 2 두 곡선 사이 · 3 두 상수 사이} · r = 입자 고정 난수 */
export function evalMMC(v, t, r) {
  if (v == null) return 0;
  if (typeof v === 'number') return v;
  switch (v.m) {
    case 0: return v.s;
    case 1: return evalCurve(v.c, t) * v.s;
    case 2: { const a = evalCurve(v.c2, t), b = evalCurve(v.c, t); return (a + (b - a) * r) * v.s; }
    case 3: return v.n + (v.s - v.n) * r;
  }
  return v.s || 0;
}
export function evalGradient(g, t, out) {
  out = out || [1, 1, 1, 1];
  const C = g.c, A = g.a, fixed = g.mode === 1;
  const pick = (K, k) => {
    if (!K.length) return null;
    if (t <= K[0][0]) return K[0];
    if (t >= K[K.length - 1][0]) return K[K.length - 1];
    let i = 1; while (i < K.length - 1 && K[i][0] < t) i++;
    if (fixed) return K[i];
    const a = K[i - 1], b = K[i], s = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
    for (let j = 1; j < a.length; j++) k[j] = a[j] + (b[j] - a[j]) * s;
    return k;
  };
  const kc = [0, 0, 0, 0], ka = [0, 0];
  const c = pick(C, kc), a = pick(A, ka);
  out[0] = c ? c[1] : 1; out[1] = c ? c[2] : 1; out[2] = c ? c[3] : 1; out[3] = a ? a[1] : 1;
  return out;
}
/* MinMaxGradient: m 0 색 · 1 그라디언트 · 2 두 색 사이 · 3 두 그라디언트 사이 · 4 그라디언트에서 무작위 */
export function evalMMG(v, t, r, out) {
  out = out || [1, 1, 1, 1];
  if (!v) { out[0] = out[1] = out[2] = out[3] = 1; return out; }
  switch (v.m) {
    case 0: out[0] = v.a[0]; out[1] = v.a[1]; out[2] = v.a[2]; out[3] = v.a[3]; return out;
    case 1: return evalGradient(v.g, t, out);
    case 2: for (let i = 0; i < 4; i++) out[i] = v.b[i] + (v.a[i] - v.b[i]) * r; return out;
    case 3: { const x = evalGradient(v.g2, t, [0, 0, 0, 0]), y = evalGradient(v.g, t, [0, 0, 0, 0]); for (let i = 0; i < 4; i++) out[i] = x[i] + (y[i] - x[i]) * r; return out; }
    case 4: return evalGradient(v.g, r, out);
  }
  out[0] = out[1] = out[2] = out[3] = 1; return out;
}

/* ---------------- 3D 수학(4×4 열 우선 · 유니티 왼손 좌표 그대로) ---------------- */
function quatMat(q, s, p, o) {
  const [x, y, z, w] = q, [sx, sy, sz] = s;
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  o[0] = (1 - 2 * (yy + zz)) * sx; o[1] = 2 * (xy + wz) * sx; o[2] = 2 * (xz - wy) * sx; o[3] = 0;
  o[4] = 2 * (xy - wz) * sy; o[5] = (1 - 2 * (xx + zz)) * sy; o[6] = 2 * (yz + wx) * sy; o[7] = 0;
  o[8] = 2 * (xz + wy) * sz; o[9] = 2 * (yz - wx) * sz; o[10] = (1 - 2 * (xx + yy)) * sz; o[11] = 0;
  o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
}
function mul(a, b, o) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
function xfP(m, x, y, z, o, k = 0) { o[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; return o; }
function xfV(m, x, y, z, o, k = 0) { o[k] = m[0] * x + m[4] * y + m[8] * z; o[k + 1] = m[1] * x + m[5] * y + m[9] * z; o[k + 2] = m[2] * x + m[6] * y + m[10] * z; return o; }
/* 유니티 오일러(도 · ZXY 순서) → 쿼터니언 */
function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
/* 오일러 → 쿼터니언(순서 지정: 'ZXY' = Z 먼저 · 그다음 X · 마지막 Y — 유니티 기본) */
export function eulerQOrder(ex, ey, ez, order) {
  const h = 0.5; const Q = { X: [Math.sin(ex * h), 0, 0, Math.cos(ex * h)], Y: [0, Math.sin(ey * h), 0, Math.cos(ey * h)], Z: [0, 0, Math.sin(ez * h), Math.cos(ez * h)] };
  let q = [0, 0, 0, 1]; for (const c of order) q = qmul(Q[c], q); return q;
}
function eulerQ(ex, ey, ez, rad) {
  const k = rad ? 0.5 : Math.PI / 360;
  const cx = Math.cos(ex * k), sx = Math.sin(ex * k), cy = Math.cos(ey * k), sy = Math.sin(ey * k), cz = Math.cos(ez * k), sz = Math.sin(ez * k);
  /* q = qy * qx * qz */
  return [cy * sx * cz + sy * cx * sz, sy * cx * cz - cy * sx * sz, cy * cx * sz - sy * sx * cz, cy * cx * cz + sy * sx * sz];
}
function rotM(q) { return quatMat(q, [1, 1, 1], [0, 0, 0], new Float32Array(16)); }
const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/* 씨앗 난수 */
function mkRng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 374761393) >>> 0) / 4294967296); }
/* 값 노이즈(원작 3D 컬 노이즈 대신 — 같은 세기 · 주파수 · 스크롤 · 옥타브) */
function hash3(x, y, z) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 * 2 - 1; }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
}

/* ---------------- 라이브러리(불러오기) ---------------- */
export function createFxLibrary(cfg) {
  const base = cfg.base; const defs = new Map(); const meshes = new Map(); const imgs = new Map(); let mats = {}, index = null;
  const fetchJson = cfg.fetchJson || (async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
  const loadImg = cfg.loadImage || ((u) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; }));
  function img(name) {
    if (!name) return null;
    let p = imgs.get(name); if (!p) { p = { name, img: null, ready: loadImg(base + 'tex/' + name).then((i) => { p.img = i; return i; }) }; imgs.set(name, p); }
    return p;
  }
  async function mesh(name) {
    let m = meshes.get(name); if (m) return m.ready;
    m = { ready: fetchJson(base + 'mesh/' + name).then((d) => { m.d = prepMesh(d); return m.d; }) }; meshes.set(name, m); return m.ready;
  }
  function prepMesh(d) {
    const tri = []; for (const sm of d.tri) for (const t of sm) tri.push(t[0], t[1], t[2]);
    return { v: new Float32Array(d.v.flat()), uv: new Float32Array(d.uv.length ? d.uv.flat() : d.v.map(() => [0, 0]).flat()), col: d.col && d.col.length ? new Float32Array(d.col.flat()) : null, tri: new Uint32Array(tri), name: d.name };
  }
  const lib = {
    base, defs,
    async init() { let tw; [mats, index, lib.catalog, tw] = await Promise.all([fetchJson(base + 'mats.json'), fetchJson(base + 'index.json').catch(() => null), fetchJson(base + 'catalog.json').catch(() => null), fetchJson(base + 'tex_wrap.json').catch(() => null)]); lib.mats = mats; lib.index = index; lib.texWrap = (tw && tw.wrap) || {}; return lib; },
    /* 텍스처 감기 방식 [u, v](0 반복 · 1 늘림 · 2 거울) — 원작 Texture2D 설정(tex_wrap.json). 없으면 반복 */
    wrapOf(name) { return (lib.texWrap && name && lib.texWrap[name]) || null; },
    /* 이름 · 분류로 찾기 — find({ use: 'hit', element: 'ice', q: 'spear', dir8, loop, maxDur }) → 카탈로그 항목 목록(게임 스킬 체계와 무관) */
    find(f = {}) {
      const L = (lib.catalog && lib.catalog.list) || [];
      return L.filter((c) => (!f.use || c.use === f.use) && (!f.element || c.element === f.element) && (!f.nameElement || c.nameElement === f.nameElement) && (!f.q || c.name.includes(f.q)) && (f.dir8 == null || c.dir8 === f.dir8) && (f.loop == null || c.loop === f.loop) && (!f.maxDur || c.dur <= f.maxDur));
    },
    /* 코드로 만든 그림(캔버스 · 이미지)을 텍스처 이름으로 등록 — 리스킨용 */
    registerTexture(name, image) { imgs.set(name, { name, img: image, ready: Promise.resolve(image) }); return name; },
    /* 파생 이펙트(리스킨): 원작 구조(곡선 · 입자 수 · 시간 · 모양)는 그대로, 텍스처 · 색만 바꿈
       derive('my_ice_hit', 'fx_basic_hit', { tex: { '원본.png': '등록한 이름' }, tint: [r, g, b], texAll: '등록한 이름' }) */
    async derive(newName, baseName, o = {}) {
      const b = await lib.load(baseName); const d = JSON.parse(JSON.stringify({ ...b, ok: undefined, ready: undefined, nodes: b.nodes.map((n) => ({ ...n, L: undefined, kids: undefined })) }));
      const sw = (t) => (t && (o.tex && o.tex[t] || o.texAll)) || t;
      const mm = new Map();
      const mat = (id) => { if (!id || !mats[id]) return id; if (mm.has(id)) return mm.get(id); const m = JSON.parse(JSON.stringify(mats[id])); for (const k in m.tex) if (m.tex[k]) m.tex[k].t = sw(m.tex[k].t);
        if (o.tint && m.p) { const c = m.p.color || [1, 1, 1, 1]; m.p.color = [c[0] * o.tint[0], c[1] * o.tint[1], c[2] * o.tint[2], c[3]]; }
        const nid = id + '@' + newName; mats[nid] = m; mm.set(id, nid); return nid; };
      for (const n of d.nodes) {
        if (n.rd) { n.rd.mat = mat(n.rd.mat); n.rd.mat2 = mat(n.rd.mat2); }
        if (n.ps && n.ps.uv && n.ps.uv.sprites) for (const sp of n.ps.uv.sprites) sp.t = sw(sp.t);
        if (n.sprite) { n.sprite.t = sw(n.sprite.t); n.sprite.mat = mat(n.sprite.mat); }
        if (n.mesh) n.mesh.mat = mat(n.mesh.mat); if (n.trail) n.trail.mat = mat(n.trail.mat);
        if (o.tint && n.ps) n.ps.tint = o.tint;
        if (o.recolor && n.ps) for (const k of ['color', 'col']) n.ps[k] = grayColor(n.ps[k]);   /* 원작 색을 밝기만 남김 → tint 가 색을 정함 */
      }
      d.name = newName; d.derivedFrom = baseName; Object.assign(d, { ok: true }); d.ready = Promise.resolve(d); prepDef(d); defs.set(newName, d); return d;
    },
    get(name) { const d = defs.get(name); return d && d.ok ? d : null; },
    mat(id) { return id ? mats[id] || null : null; },
    img, meshOf(n) { const m = meshes.get(n); return m && m.d; },
    async load(name) {
      let d = defs.get(name); if (d) return d.ready;
      d = { ok: false }; defs.set(name, d);
      d.ready = (async () => {
        const fx = await fetchJson(base + 'fx/' + name + '.json');
        const waits = [];
        for (const n of fx.nodes) {
          const mm = [];
          if (n.rd) { if (n.rd.mesh) for (const m of n.rd.mesh) waits.push(mesh(m)); mm.push(n.rd.mat); }
          if (n.mesh) { waits.push(mesh(n.mesh.m)); mm.push(n.mesh.mat); }
          if (n.trail) mm.push(n.trail.mat); if (n.line) mm.push(n.line.mat); if (n.sprite) { waits.push(img(n.sprite.t).ready); mm.push(n.sprite.mat); }
          if (n.ps && n.ps.shape && n.ps.shape.mesh) waits.push(mesh(n.ps.shape.mesh));
          if (n.ps && n.ps.uv && n.ps.uv.sprites) for (const s of n.ps.uv.sprites) waits.push(img(s.t).ready);
          for (const id of mm) { const m = mats[id]; if (m) for (const t of Object.values(m.tex)) if (t) waits.push(img(t.t).ready); }
        }
        await Promise.all(waits);
        Object.assign(d, fx, { ok: true }); prepDef(d); return d;
      })();
      return d.ready;
    },
  };
  return lib;
}
/* 노드 부모 · 하위 방출 대상 표시 · 기본 행렬 */
function prepDef(d) {
  const subTargets = new Set();
  for (const n of d.nodes) if (n.ps && n.ps.sub) for (const s of n.ps.sub) subTargets.add(s.n);
  d.nodes.forEach((n, i) => { n.isSub = subTargets.has(i); n.L = quatMat(n.r, n.s, n.p, new Float32Array(16)); n.kids = []; });
  d.nodes.forEach((n, i) => { if (n.parent >= 0) d.nodes[n.parent].kids.push(i); });
}

/* 색 곡선 · 그라디언트를 밝기(무채)로 — 리스킨 recolor 용. 알파 · 시간 · 모양은 그대로 */
function grayColor(v) {
  if (!v || typeof v !== 'object') return v; const L = (r, g, b) => Math.min(1, 0.3 * r + 0.59 * g + 0.11 * b);
  const g1 = (c) => (Array.isArray(c) && c.length >= 3 ? (() => { const l = L(c[0], c[1], c[2]); return [l, l, l, ...c.slice(3)]; })() : c);
  const gg = (G) => (G && G.c ? { ...G, c: G.c.map((k) => { const l = L(k[1], k[2], k[3]); return [k[0], l, l, l]; }) } : G);
  return { ...v, a: g1(v.a), b: g1(v.b), g: gg(v.g), g2: gg(v.g2) };
}
/* ---------------- 세계(재생) ---------------- */
export function createFxWorld(lib, opt = {}) {
  /* 카메라(2026-12-07 2차 고침): 원작 필드 카메라 = 따라가기 오프셋 (0, 24.45, −40) → 카메라는 −Z 쪽에서 +Z 를 내려다봄(유니티 기본) · 내려다보는 각 31.4°.
     근거 ① 카메라 오프셋(맵 데이터 · methodology.md) ② 이펙트의 '카메라 보게 세우는' 빌보드 노드 회전이 전부 +X 40~44°(로컬 −Z → 위 · −Z = 카메라 쪽)
     ③ 녹화: 피격선(로컬 z −2 를 카메라 쪽으로 민 것)이 대상 몸통을 지나감 · 얼음창이 거의 수직.
     → 화면 위 = y·cos p + z·sin p (+Z = 화면 안쪽/위). 바닥 원 세로/가로 = sin p ≈ 0.52 (녹화 선택 원 0.45~0.56).
     예전 값(1차: p 35.2° · 화면 위 = y·cos p − z·sin p)은 opt.camSide = −1, opt.pitch = 35.2 로 그대로 돌릴 수 있음 */
  const camSide = opt.camSide == null ? 1 : opt.camSide;
  const pitch = (opt.pitch == null ? (camSide > 0 ? 31.4 : 35.2) : opt.pitch) * Math.PI / 180;
  const lbPlane = opt.lbPlane || 'xy';   /* 시험용: 로컬 빌보드 평면 */
  /* 액터 크기: 원작 2D 액터는 스프라이트를 UpSize/DownSize 배로 그림(PC convert/avatar_00-o = 1.4) → 아바타 px 기준 이펙트 1유닛 = ppu ÷ actorSize */
  const actorSize = opt.actorSize == null ? 1.4 : opt.actorSize;   /* 원작 PC UpSize — 녹화 비교(소환 회오리 · 베기 호 크기)와 맞음 */
  const ppu = (opt.ppu || 50) / actorSize, ky = opt.ky == null ? Math.cos(pitch) : opt.ky, kz = opt.kz == null ? camSide * Math.sin(pitch) : opt.kz;
  const maxParticles = opt.maxParticles || 20000;
  const insts = []; let alive = 0, total = 0, time = 0;
  const pool = []; let used = 0;
  const stats = { insts: 0, particles: 0, quads: 0, tris: 0 };
  function item() { let q = pool[used]; if (!q) { q = { p: new Float32Array(8), uv: new Float32Array(8), c: [1, 1, 1, 1], d1: [0, 1, 1, 0], d2: [0, 0, 1, 1] }; pool[used] = q; } q.main = null; used++; return q; }

  function spawn(name, o = {}) {
    const d = lib.get(name); if (!d) return null;
    /* attach: 'actor' = 액터에 붙는 이펙트(원작: 액터 Transform 아래 → 액터 크기 UpSize 를 물려받음) → 크기 × actorSize · 'world'(기본) = 대상 위치에 놓는 이펙트 */
    const asz = o.attach === 'actor' ? (o.actorSize == null ? actorSize : o.actorSize) : 1;
    const inst = { d, x: o.x || 0, y: o.y || 0, dir: o.dir || 0, scale: (o.scale || 1) * asz, follow: o.follow || null, speed: o.speed || 1, t: 0, alive: true, stopping: false, loopOverride: o.loop, ground: o.ground,
      life: o.life || 0, z: o.z || 0, tint: o.tint || null, intensity: o.intensity == null ? 1 : o.intensity, rng: mkRng(o.seed || (Math.random() * 1e9) | 0), sys: [], W: d.nodes.map(() => new Float32Array(16)), active: d.nodes.map((n) => n.active),
      stop() { inst.stopping = true; for (const s of inst.sys) s.emitting = false; }, kill() { inst.alive = false; } };
    /* proj: { to: [x, y], dur } = 투사체(원작 그래프 SpawnProjectile — 수명 life_s 동안 시전자 → 대상으로 날아가고 닿으면 멈춤 · 피해 시각 = 생성 + 수명).
       화면 px 로 곧게 옮기고, 뿌리는 날아가는 방향으로 돌림(바닥 벡터 → 요) — 2026-12-08 녹화(파열 · 화염구 +0.08 → +0.25초 대상 도달)로 확인 */
    if (o.proj && o.proj.to) {
      const x0 = inst.x, y0 = inst.y, x1 = o.proj.to[0], y1 = o.proj.to[1], dur = Math.max(0.01, o.proj.dur || 0.2);
      const wx = x1 - x0, wz = -(y1 - y0) / (Math.abs(kz) || 1);
      if (o.yaw !== false && (wx || wz)) { const a = Math.atan2(wx, wz); o = Object.assign({}, o, { yaw: camSide > 0 ? (a - Math.PI) / (Math.PI / 4) : -a / (Math.PI / 4) }); }
      inst.follow = () => { const u = Math.min(1, inst.t / inst.speed / dur); if (u >= 1 && !inst.stopping) inst.stop(); return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u]; };
    }
    /* yaw: true = 이펙트 뿌리를 시전자 방향으로 돌림(원작 CreateEffectObject 회전 모드 3 [추정]) · 8방향 묶음은 자식이 방향을 맡으므로 돌리지 않음 */
    if (o.yaw === true && !d.nodes.some((n) => n.dirSel)) inst.Y = yawMat(inst.dir & 7);
    else if (typeof o.yaw === 'number') inst.Y = yawMat(o.yaw);
    /* 방향 선택기: 해당 방향 자식만 켬 · 방향별 시작 회전 · 방향별 위치 */
    d.nodes.forEach((n, i) => {
      if (n.dirSel) n.dirSel.fx.forEach((k, j) => { if (k != null) inst.active[k] = j === (inst.dir & 7); });
    });
    /* hide: 정규식 · 이름이 맞는 노드(와 그 아래)를 끔 — 노드별로 떼어 보기 · 다른 게임에서 일부만 쓰기 */
    if (o.hide) { const re = o.hide instanceof RegExp ? o.hide : new RegExp(o.hide); d.nodes.forEach((n, i) => { if (re.test(n.name)) inst.active[i] = false; }); }
    inst.dirRot = new Map(); inst.dirOff = new Map();
    d.nodes.forEach((n, i) => {
      if (n.dirRot) { const deg = n.dirRot.deg[0] && n.dirRot.deg[0][inst.dir & 7]; if (deg != null) for (const k of n.dirRot.ps) if (k != null) inst.dirRot.set(k, deg * Math.PI / 180); }
      if (n.dirOff && n.dirOff[0]) inst.dirOff.set(i, n.dirOff[0][inst.dir & 7]);
    });
    updMatrices(inst);
    d.nodes.forEach((n, i) => {
      if (n.ps && !n.isSub && activeChain(inst, i)) inst.sys.push(newSys(inst, i, null));
    });
    inst.static = d.nodes.map((n, i) => (n.sprite || n.mesh || n.line) && activeChain(inst, i) ? i : -1).filter((i) => i >= 0);
    inst.trails = d.nodes.map((n, i) => n.trail && activeChain(inst, i) ? { i, pts: [] } : null).filter(Boolean);
    insts.push(inst); return inst;
  }
  function activeChain(inst, i) { const N = inst.d.nodes; while (i >= 0) { if (!inst.active[i]) return false; i = N[i].parent; } return true; }
  function updMatrices(inst) {
    const N = inst.d.nodes; const T = new Float32Array(16);
    for (let i = 0; i < N.length; i++) {
      const n = N[i]; let L = n.L;
      const off = inst.dirOff.get(i); if (off) { L = quatMat(n.r, n.s, off, T); }
      if (n.parent < 0) { if (inst.Y) mul(inst.Y, L, inst.W[i]); else inst.W[i].set(L); } else mul(inst.W[n.parent], L, inst.W[i]);
    }
  }
  /* 시전자 방향 회전(Y 축): 방향 번호 = 원작 8방향 묶음 순서(d · ld · l · lu · u · ru · r · rd — 화면에서 아래부터 시계 방향).
     카메라가 −Z 쪽이면 아래(방향 0) = −Z · 오른쪽(6) = +X → 앞(+Z)을 그쪽으로 돌리는 요 = 180° + 45°·방향 (예전 카메라 = −45°·방향) */
  function yawMat(dir) { const a = camSide > 0 ? Math.PI + dir * Math.PI / 4 : -dir * Math.PI / 4; return quatMat([0, Math.sin(a / 2), 0, Math.cos(a / 2)], [1, 1, 1], [0, 0, 0], new Float32Array(16)); }
  function newSys(inst, i, parentP) {
    const n = inst.d.nodes[i], P = n.ps; const r = inst.rng;
    const s = { i, n, P, t: 0, emitT: 0, acc: 0, parts: [], emitting: true, delay: evalMMC(P.delay, 0, r()), bursts: (P.bursts || []).map(() => ({ done: 0 })),
      done: false, follow: parentP || null, lastPos: null, distAcc: 0, rng: mkRng((r() * 4294967296) >>> 0) };
    if (parentP) s.delay = 0;
    if (P.prewarm && P.loop && !parentP) { const step = 1 / 30; for (let t = 0; t < P.dur; t += step) stepSys(inst, s, step); }
    return s;
  }
  /* 시스템 행렬(하위 방출이면 부모 입자 위치) */
  function sysMat(inst, s) {
    const W = inst.W[s.i];
    if (!s.follow) return W;
    const M = s._M || (s._M = new Float32Array(16)); M.set(W); M[12] = s.follow.wx; M[13] = s.follow.wy; M[14] = s.follow.wz; return M;
  }
  function emit(inst, s, count, M) {
    const P = s.P, r = s.rng, nt = P.dur > 0 ? Math.min(1, s.emitT / P.dur) : 0;
    for (let k = 0; k < count; k++) {
      if (s.parts.length >= P.maxN || total >= maxParticles) return;
      const p = { age: 0, life: Math.max(0.0001, evalMMC(P.life, nt, r())), r0: r(), r1: r(), r2: r(), r3: r(), r4: r(), r5: r(), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, rx: 0, ry: 0, wx: 0, wy: 0, wz: 0, sub: null };
      /* 모양 */
      const dir = [0, 0, 1], pos = [0, 0, 0];
      shapeSample(P.shape, r, pos, dir, inst);
      const spd = evalMMC(P.speed, nt, r());
      let vx = dir[0] * spd, vy = dir[1] * spd, vz = dir[2] * spd;
      /* 시작 크기 · 회전 · 색 */
      if (Array.isArray(P.size)) { p.sx = evalMMC(P.size[0], nt, r()); p.sy = evalMMC(P.size[1], nt, r()); p.sz = evalMMC(P.size[2], nt, r()); }
      else { p.sx = p.sy = p.sz = evalMMC(P.size, nt, r()); }
      const flipRot = P.rotDir && r() < P.rotDir * 0.5 ? -1 : 1;
      const dr = inst.dirRot.get(s.i);
      if (Array.isArray(P.rot)) { p.rx = evalMMC(P.rot[0], nt, r()) * flipRot; p.ry = evalMMC(P.rot[1], nt, r()) * flipRot; p.rot = evalMMC(P.rot[2], nt, r()) * flipRot; }
      else p.rot = evalMMC(P.rot, nt, r()) * flipRot;
      if (dr != null) p.rot = dr;
      p.flip = flipRot;
      p.c0 = evalMMG(P.color, nt, r(), [1, 1, 1, 1]);
      p.rotSign = flipRot;
      if (P.space === 1 || s.follow) {    /* 월드 공간: 지금 행렬로 옮겨 저장 */
        const o = xfP(M, pos[0], pos[1], pos[2], [0, 0, 0]); p.x = o[0]; p.y = o[1]; p.z = o[2];
        const v = xfV(M, vx, vy, vz, [0, 0, 0]); const sc = vecScale(M); p.vx = v[0] / sc; p.vy = v[1] / sc; p.vz = v[2] / sc;
        p.world = true;
      } else { p.x = pos[0]; p.y = pos[1]; p.z = pos[2]; p.vx = vx; p.vy = vy; p.vz = vz; p.world = false; }
      p.gx = 0; p.gy = 0; p.gz = 0;
      s.parts.push(p); total++;
      fireSub(inst, s, p, 0);
    }
  }
  function vecScale(M) { return Math.hypot(M[0], M[1], M[2]) || 1; }
  function fireSub(inst, s, p, type) {
    const subs = s.P.sub; if (!subs) return;
    for (const e of subs) {
      if (e.type !== type || (e.prob < 1 && s.rng() > e.prob)) continue;
      const W = inst.W[s.i]; const wp = p.world ? [p.x, p.y, p.z] : xfP(W, p.x, p.y, p.z, [0, 0, 0]);
      const anchor = { wx: wp[0], wy: wp[1], wz: wp[2] };
      const ss = newSys(inst, e.n, anchor);
      if (type === 0) { ss.parentPart = p; p.sub = p.sub || []; p.sub.push(ss); }
      inst.sys.push(ss);
    }
  }
  function shapeSample(S, r, pos, dir, inst) {
    if (!S) return;
    const t = S.type; const rad = S.radius == null ? 1 : S.radius, th = S.thick == null ? 1 : S.thick;
    const arc = ((S.arc == null ? 360 : S.arc) * Math.PI) / 180;
    const arcAng = () => { if (S.arcMode === 0 || S.arcMode == null) return r() * arc; const sp = S.arcSpread || 0; let a = r() * arc; if (sp > 0) a = Math.round(a / (arc * sp)) * arc * sp; return a; };
    const radR = () => rad * (1 - th * (1 - Math.sqrt(r())));
    switch (t) {
      case 0: case 1: { /* 구 · 구 껍질 */
        const u = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u); const d = [q * Math.cos(a), q * Math.sin(a), u];
        const rr = t === 1 ? rad : rad * (1 - th * (1 - Math.cbrt(r()))); pos[0] = d[0] * rr; pos[1] = d[1] * rr; pos[2] = d[2] * rr; dir[0] = d[0]; dir[1] = d[1]; dir[2] = d[2]; break; }
      case 2: case 3: { /* 반구 */
        const u = r(), a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u); const d = [q * Math.cos(a), q * Math.sin(a), u];
        const rr = t === 3 ? rad : rad * (1 - th * (1 - Math.cbrt(r()))); pos[0] = d[0] * rr; pos[1] = d[1] * rr; pos[2] = d[2] * rr; dir[0] = d[0]; dir[1] = d[1]; dir[2] = d[2]; break; }
      case 4: case 7: case 8: case 9: { /* 원뿔(바닥에서 · 부피) */
        const a = arcAng(), rr = t === 7 || t === 9 ? rad : radR(); const c = Math.cos(a), sn = Math.sin(a);
        const ang = (S.angle || 0) * Math.PI / 180; const k = rad > 0 ? rr / rad : 0;
        const dx = c * Math.sin(ang) * k, dy = sn * Math.sin(ang) * k, dz = Math.cos(ang * k) ;
        const dl = Math.hypot(dx, dy, dz) || 1; dir[0] = dx / dl; dir[1] = dy / dl; dir[2] = dz / dl;
        pos[0] = c * rr; pos[1] = sn * rr; pos[2] = 0;
        if (t >= 8) { const L = r() * (S.len || 0); pos[0] += dir[0] * L; pos[1] += dir[1] * L; pos[2] += dir[2] * L; }
        break; }
      case 5: case 15: case 16: { /* 상자 · 껍질 · 모서리 */
        const b = [1, 1, 1];
        pos[0] = (r() - 0.5) * b[0]; pos[1] = (r() - 0.5) * b[1]; pos[2] = (r() - 0.5) * b[2];
        if (t !== 5) { const ax = (r() * 3) | 0; pos[ax] = pos[ax] < 0 ? -0.5 : 0.5; }
        dir[0] = 0; dir[1] = 0; dir[2] = 1; break; }
      case 10: case 11: { /* 원 · 원 모서리 */
        const a = arcAng(), rr = t === 11 ? rad : radR(); pos[0] = Math.cos(a) * rr; pos[1] = Math.sin(a) * rr; pos[2] = 0; dir[0] = Math.cos(a); dir[1] = Math.sin(a); dir[2] = 0; break; }
      case 12: { /* 한쪽 모서리(선) */
        const x = (r() * 2 - 1) * rad; pos[0] = x; pos[1] = 0; pos[2] = 0; dir[0] = 0; dir[1] = 1; dir[2] = 0; break; }
      case 17: { /* 도넛 */
        const a = arcAng(), b = r() * Math.PI * 2, dr = (S.donut || 0.2) * (1 - th * (1 - Math.sqrt(r())));
        const cx = Math.cos(a) * rad, cy = Math.sin(a) * rad; const ox = Math.cos(a) * Math.cos(b) * dr, oy = Math.sin(a) * Math.cos(b) * dr, oz = Math.sin(b) * dr;
        pos[0] = cx + ox; pos[1] = cy + oy; pos[2] = oz; const l = Math.hypot(ox, oy, oz) || 1; dir[0] = ox / l; dir[1] = oy / l; dir[2] = oz / l; break; }
      case 18: { pos[0] = r() - 0.5; pos[1] = r() - 0.5; pos[2] = 0; dir[0] = 0; dir[1] = 0; dir[2] = 1; break; }
      case 6: case 13: case 14: { /* 메시 정점 */
        const m = S.mesh && lib.meshOf(S.mesh);
        if (m && m.v.length) { const k = ((r() * m.v.length / 3) | 0) * 3; pos[0] = m.v[k]; pos[1] = m.v[k + 1]; pos[2] = m.v[k + 2]; const l = Math.hypot(pos[0], pos[1], pos[2]) || 1; dir[0] = pos[0] / l; dir[1] = pos[1] / l; dir[2] = pos[2] / l; }
        break; }
      default: break;
    }
    /* 무작위 방향 · 구 방향 섞기 */
    if (S.randDir) { const u = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u); const k = S.randDir; dir[0] += (q * Math.cos(a) - dir[0]) * k; dir[1] += (q * Math.sin(a) - dir[1]) * k; dir[2] += (u - dir[2]) * k; }
    if (S.sphDir) { const l = Math.hypot(pos[0], pos[1], pos[2]) || 1, k = S.sphDir; dir[0] += (pos[0] / l - dir[0]) * k; dir[1] += (pos[1] / l - dir[1]) * k; dir[2] += (pos[2] / l - dir[2]) * k; }
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1; dir[0] /= dl; dir[1] /= dl; dir[2] /= dl;
    /* 모양 위치 · 회전 · 크기 */
    if (S.scale) { pos[0] *= S.scale[0]; pos[1] *= S.scale[1]; pos[2] *= S.scale[2]; if (t === 5 || t === 15 || t === 16 || t === 18) { /* 상자는 크기가 곧 넓이 */ } }
    if (S.rot && (S.rot[0] || S.rot[1] || S.rot[2])) { const m = S._m || (S._m = rotM(eulerQ(S.rot[0], S.rot[1], S.rot[2]))); const a = xfV(m, pos[0], pos[1], pos[2], [0, 0, 0]), b = xfV(m, dir[0], dir[1], dir[2], [0, 0, 0]); pos[0] = a[0]; pos[1] = a[1]; pos[2] = a[2]; dir[0] = b[0]; dir[1] = b[1]; dir[2] = b[2]; }
    if (S.pos) { pos[0] += S.pos[0]; pos[1] += S.pos[1]; pos[2] += S.pos[2]; }
    if (S.randPos) { pos[0] += (r() * 2 - 1) * S.randPos; pos[1] += (r() * 2 - 1) * S.randPos; pos[2] += (r() * 2 - 1) * S.randPos; }
  }

  function stepSys(inst, s, dt) {
    const P = s.P; const M = sysMat(inst, s);
    if (s.delay > 0) { s.delay -= dt; if (s.delay > 0) return; dt = -s.delay; s.delay = 0; }
    s.t += dt;
    /* 방출 */
    if (s.emitting && !s.done) {
      const prevT = s.emitT; s.emitT += dt;
      const dur = Math.max(1e-4, P.dur);
      if (s.emitT >= dur && !P.loop) { s.emitT = dur; }
      const nt = Math.min(1, s.emitT / dur);
      const rate = evalMMC(P.rate, nt, s.rng());
      if (rate > 0) { s.acc += rate * dt; const n = Math.floor(s.acc); s.acc -= n; if (n) emit(inst, s, n, M); }
      if (P.rateDist) {
        const wp = [M[12], M[13], M[14]];
        if (s.lastPos) { const d = Math.hypot(wp[0] - s.lastPos[0], wp[1] - s.lastPos[1], wp[2] - s.lastPos[2]); s.distAcc += d * evalMMC(P.rateDist, nt, s.rng()); const n = Math.floor(s.distAcc); s.distAcc -= n; if (n) emit(inst, s, n, M); }
        s.lastPos = wp;
      }
      (P.bursts || []).forEach((b, k) => {
        const st = s.bursts[k]; const cyc = b[2] || 1;
        while (st.done < cyc) {
          const bt = b[0] + st.done * (b[3] || 0);
          if (s.emitT + 1e-6 < bt || bt < prevT - 1e-6 && st.done > 0 && false) break;
          if (s.emitT + 1e-6 >= bt) { st.done++; if (b[4] >= 1 || s.rng() < b[4]) emit(inst, s, Math.round(evalMMC(b[1], nt, s.rng())), M); } else break;
        }
      });
      if (s.emitT >= dur) {
        if (P.loop && !inst.stopping && inst.loopOverride !== false) { s.emitT -= dur; s.bursts.forEach((b) => (b.done = 0)); }
        else s.emitting = false;
      }
    }
    /* 입자 */
    const g = P.gravity ? evalMMC(P.gravity, Math.min(1, s.emitT / Math.max(1e-4, P.dur)), 0.5) * -9.81 : 0;
    const L = s.parts; let w = 0;
    for (let k = 0; k < L.length; k++) {
      const p = L[k]; p.age += dt;
      if (p.age >= p.life) { fireSub(inst, s, p, 1); if (p.sub) for (const ss of p.sub) { ss.emitting = false; ss.parentPart = null; } total--; continue; }
      const a = p.age / p.life;
      if (g) { if (p.world) p.vy += g * dt; else { const lv = gravityLocal(M, g * dt); p.vx += lv[0]; p.vy += lv[1]; p.vz += lv[2]; } }
      if (P.force) { const F = P.force; p.vx += evalMMC(F.x, a, p.r1) * dt; p.vy += evalMMC(F.y, a, p.r2) * dt; p.vz += evalMMC(F.z, a, p.r3) * dt; }
      if (P.limit) {
        const Lm = P.limit; const sp = Math.hypot(p.vx, p.vy, p.vz);
        if (!Lm.sep) { const lim = evalMMC(Lm.mag, a, p.r4); if (sp > lim && sp > 0) { const ns = sp - (sp - lim) * Lm.damp; const k2 = ns / sp; p.vx *= k2; p.vy *= k2; p.vz *= k2; } }
        if (Lm.drag) { const dg = evalMMC(Lm.drag, a, p.r4); const k2 = Math.max(0, 1 - dg * dt); p.vx *= k2; p.vy *= k2; p.vz *= k2; }
      }
      let ex = 0, ey = 0, ez = 0;
      if (P.vol) {
        const V = P.vol; const sm = V.spdMod == null ? 1 : evalMMC(V.spdMod, a, p.r5);
        ex = evalMMC(V.x, a, p.r1) * sm; ey = evalMMC(V.y, a, p.r2) * sm; ez = evalMMC(V.z, a, p.r3) * sm;
        if (V.world && !p.world) { /* 월드 축 속도를 로컬로 */ const lv = invDir(M, ex, ey, ez); ex = lv[0]; ey = lv[1]; ez = lv[2]; }
        const oz = evalMMC(V.oz, a, p.r1), ox = evalMMC(V.ox, a, p.r2), oy = evalMMC(V.oy, a, p.r3);
        if (oz || ox || oy) { /* 공전: 위치를 원점(오프셋) 둘레로 돌림 */
          const cx = evalMMC(V.offx, a, 0), cy = evalMMC(V.offy, a, 0), cz = evalMMC(V.offz, a, 0);
          let x = p.x - cx, y = p.y - cy, z = p.z - cz;
          if (oz) { const c = Math.cos(oz * dt), sn = Math.sin(oz * dt); const nx = x * c - y * sn; y = x * sn + y * c; x = nx; }
          if (ox) { const c = Math.cos(ox * dt), sn = Math.sin(ox * dt); const ny = y * c - z * sn; z = y * sn + z * c; y = ny; }
          if (oy) { const c = Math.cos(oy * dt), sn = Math.sin(oy * dt); const nz = z * c - x * sn; x = z * sn + x * c; z = nz; }
          p.x = x + cx; p.y = y + cy; p.z = z + cz;
        }
        const rd = evalMMC(V.radial, a, p.r4);
        if (rd) { const l = Math.hypot(p.x, p.y, p.z) || 1; ex += p.x / l * rd; ey += p.y / l * rd; ez += p.z / l * rd; }
      }
      if (P.noise) {
        const N = P.noise; const st = evalMMC(N.str, a, p.r1); const fq = N.freq || 0.5; const sc = (evalMMC(N.scroll, a, 0) || 0) * s.t;
        const amp = N.damp ? st : st;
        ex += vnoise(p.x * fq + sc, p.y * fq, p.z * fq + 17.1) * amp * (N.pos == null ? 1 : evalMMC(N.pos, a, 0));
        ey += vnoise(p.x * fq + 31.7, p.y * fq + sc, p.z * fq) * amp * (N.pos == null ? 1 : evalMMC(N.pos, a, 0));
      }
      const spd = P.simSpeed || 1;
      p.x += (p.vx + ex) * dt * spd; p.y += (p.vy + ey) * dt * spd; p.z += (p.vz + ez) * dt * spd;
      p.ex = ex; p.ey = ey; p.ez = ez;
      if (P.rol) { const R = P.rol; p.rot += evalMMC(R.z, a, p.r2) * dt * p.rotSign; if (R.sep) { p.rx += evalMMC(R.x, a, p.r3) * dt; p.ry += evalMMC(R.y, a, p.r4) * dt; } }
      if (P.collision && P.collision.type === 0) { /* 평면 충돌 → 바닥 y=0 로 근사 */ }
      /* 하위 방출 따라가기용 월드 위치 */
      const wp = p.world ? null : xfP(M, p.x, p.y, p.z, s._wp || (s._wp = [0, 0, 0]));
      p.wx = p.world ? p.x : wp[0]; p.wy = p.world ? p.y : wp[1]; p.wz = p.world ? p.z : wp[2];
      if (p.sub) for (const ss of p.sub) { ss.follow.wx = p.wx; ss.follow.wy = p.wy; ss.follow.wz = p.wz; }
      L[w++] = p;
    }
    L.length = w;
    if (!s.emitting && !L.length) s.done = true;
  }
  function gravityLocal(M, gdt) { return invDir(M, 0, gdt, 0); }
  function invDir(M, x, y, z) {
    /* 회전 · 크기 행렬의 역(직교 가정 + 크기) */
    const sx = Math.hypot(M[0], M[1], M[2]) || 1, sy = Math.hypot(M[4], M[5], M[6]) || 1, sz = Math.hypot(M[8], M[9], M[10]) || 1;
    return [(M[0] * x + M[1] * y + M[2] * z) / (sx * sx), (M[4] * x + M[5] * y + M[6] * z) / (sy * sy), (M[8] * x + M[9] * y + M[10] * z) / (sz * sz)];
  }

  function update(dt) {
    time += dt;
    for (const inst of insts) {
      if (!inst.alive) continue;
      const ddt = dt * inst.speed; inst.t += ddt;
      if (inst.follow) { const f = inst.follow(); if (f) { inst.x = f[0]; inst.y = f[1]; if (f[2] != null && f[2] !== inst.dir) { /* 방향은 처음 값 유지 */ } } }
      updMatrices(inst);
      for (let k = 0; k < inst.sys.length; k++) stepSys(inst, inst.sys[k], ddt);
      inst.sys = inst.sys.filter((s) => !s.done || s.parts.length);
      for (const tr of inst.trails) trailStep(inst, tr, ddt);
      if (inst.life && inst.t >= inst.life) inst.stop();
      const staticOn = inst.static.length && !inst.stopping && (inst.d.loop || inst.t < Math.max(inst.d.dur, 1));
      if (!inst.sys.length && !staticOn && inst.trails.every((t) => !t.pts.length)) inst.alive = false;
    }
    for (let k = insts.length - 1; k >= 0; k--) if (!insts[k].alive) insts.splice(k, 1);
    stats.insts = insts.length; stats.particles = total;
  }
  function trailStep(inst, tr, dt) {
    const n = inst.d.nodes[tr.i], T = n.trail; const W = inst.W[tr.i];
    for (const p of tr.pts) p.age += dt;
    while (tr.pts.length && tr.pts[0].age > T.time) tr.pts.shift();
    if (!inst.stopping && T.emit !== false) {
      const last = tr.pts[tr.pts.length - 1]; const x = W[12], y = W[13], z = W[14];
      if (!last || Math.hypot(x - last.x, y - last.y, z - last.z) >= (T.minDist || 0.1)) tr.pts.push({ x, y, z, age: 0 });
    }
  }

  /* ---------------- 그릴 목록 ---------------- */
  const tmp3 = [0, 0, 0], col = [1, 1, 1, 1], col2 = [1, 1, 1, 1];
  /* 화면 투영: 세계(유니티 단위) → 이펙트 기준점 상대 px */
  function proj(inst, x, y, z, out, k) { const s = ppu * inst.scale; out[k] = inst.x + x * s; out[k + 1] = inst.y - (y * ky + z * kz) * s; }
  function quads(back, front) {
    used = 0; stats.quads = 0; stats.tris = 0;
    for (const inst of insts) {
      const order = [];
      for (const s of inst.sys) if (s.parts.length && s.n.rd) order.push(s);
      order.sort((a, b) => (a.n.rd.order - b.n.rd.order) || (a.i - b.i));
      for (const i of inst.static) staticQuads(inst, i, back, front);
      for (const s of order) sysQuads(inst, s, back, front);
      for (const tr of inst.trails) trailQuads(inst, tr, front);
    }
  }
  function matOf(id) { return lib.mat(id); }
  function texOfMat(m) { if (!m) return null; const t = m.tex.main || m.tex.main2 || m.tex.diss || m.tex.noise; return t ? lib.img(t.t) : null; }
  function isGround(inst, s) { const r = s.n.rd; return inst.ground || r.mode === 2 || /floor|ground|decal|_range|shadow/i.test(s.n.name); }
  function sysQuads(inst, s, back, front) {
    const P = s.P, R = s.n.rd; const m = matOf(R.mat); if (!m && R.mat) return;
    const out = isGround(inst, s) ? back : front;
    const M = sysMat(inst, s); const sc = ppu * inst.scale;
    /* 노드 월드 크기(부호 포함): 크기 모드 0 = 계층 전체 · 1 = 자기만 · 2 = 모양만 */
    const nsx = P.scaling === 2 ? 1 : Math.hypot(M[0], M[1], M[2]) * Math.sign(M[0] || 1), nsy = P.scaling === 2 ? 1 : Math.hypot(M[4], M[5], M[6]);
    const parts = s.parts; const L = parts.length;
    const idx = R.sort === 2 ? null : null;
    for (let k = 0; k < L; k++) {
      const p = parts[R.sort === 3 ? L - 1 - k : k]; const a = p.age / p.life;
      /* 색 */
      col[0] = p.c0[0]; col[1] = p.c0[1]; col[2] = p.c0[2]; col[3] = p.c0[3];
      if (P.col) { evalMMG(P.col, a, p.r0, col2); col[0] *= col2[0]; col[1] *= col2[1]; col[2] *= col2[2]; col[3] *= col2[3]; }
      if (col[3] <= 0.002) continue;
      /* 크기 */
      let sx = p.sx, sy = p.sy, sz = p.sz;
      if (P.sol) { const S = P.sol; if (S.sep) { sx *= evalMMC(S.x, a, p.r3); sy *= evalMMC(S.y, a, p.r3); sz *= evalMMC(S.z, a, p.r3); } else { const f = evalMMC(S.x, a, p.r3); sx *= f; sy *= f; sz *= f; } }
      if (P.sbs) { const v = Math.hypot(p.vx, p.vy, p.vz); const rg = P.sbs.range; const t = rg ? Math.min(1, Math.max(0, (v - rg[0]) / Math.max(1e-4, rg[1] - rg[0]))) : 0; const f = evalMMC(P.sbs.x, t, p.r3); sx *= f; sy *= f; sz *= f; }
      if (Math.abs(sx) < 1e-5 && Math.abs(sy) < 1e-5) continue;
      /* 위치 → 월드 */
      const w = p.world ? (tmp3[0] = p.x, tmp3[1] = p.y, tmp3[2] = p.z, tmp3) : xfP(M, p.x, p.y, p.z, tmp3);
      const q = item(); q.mat = m; q.img = texOfMat(m); q.blend = m ? m.blend : 'alpha';
      q.c[0] = col[0]; q.c[1] = col[1]; q.c[2] = col[2]; q.c[3] = col[3];
      { const T = inst.tint || P.tint; if (T) { q.c[0] *= T[0]; q.c[1] *= T[1]; q.c[2] *= T[2]; if (T[3] != null) q.c[3] *= T[3]; } if (inst.intensity !== 1) q.c[3] *= inst.intensity; }
      customData(P, p, a, q.d1, q.d2);
      const cx = inst.x + w[0] * sc, cy = inst.y - (w[1] * ky + w[2] * kz) * sc;
      /* 텍스처 시트 프레임 → uv 사각형 */
      let u0 = 0, v0 = 0, u1 = 1, v1 = 1, sprite = null;
      if (P.uv) {
        const U = P.uv; const cyc = U.cycles || 1;
        const fr = evalMMC(U.frame, (a * cyc) % 1, p.r4); const st = evalMMC(U.start, 0, p.r5);
        if (U.mode === 1 && U.sprites && U.sprites.length) { const n = U.sprites.length; const f = Math.min(n - 1, Math.floor(fr * n + st) % n); sprite = U.sprites[f]; q.img = q.main = lib.img(sprite.t); }
        else {
          const tx = U.tx || 1, ty = U.ty || 1; const row = U.anim === 1 ? (U.rowMode === 1 ? Math.floor(p.r4 * ty) : U.row) : 0;
          const n = U.anim === 1 ? tx : tx * ty; let f = Math.floor(fr * n + st); f = ((f % n) + n) % n;
          const fx = f % tx, fy = U.anim === 1 ? row : Math.floor(f / tx);
          u0 = fx / tx; u1 = (fx + 1) / tx; v1 = 1 - fy / ty; v0 = 1 - (fy + 1) / ty;
        }
      }
      if (P.uv && P.uv.flipU && p.r5 < P.uv.flipU) { const t = u0; u0 = u1; u1 = t; }
      const mode = R.mode;
      if (mode === 4 && R.mesh && R.mesh.length) { meshParticle(inst, s, p, q, w, sx * nsx, sy * nsy, sz, out, sc); continue; }
      let hw = sx * Math.abs(nsx) * sc * 0.5, hh = sy * Math.abs(nsy) * sc * 0.5;
      if (sprite) { /* 스프라이트 모드: 입자 크기는 그대로 · 그림 비율만(긴 변 = 1) */ const mx = Math.max(sprite.rect[2], sprite.rect[3]) || 1; hw *= sprite.rect[2] / mx; hh *= sprite.rect[3] / mx; }
      const flipX = (nsx < 0) !== (R.flip && R.flip[0] > 0 && p.r1 < R.flip[0]);
      const P0 = q.p, UV = q.uv; q.n = 4;
      /* 유니티 입자 회전: 양수 = 화면 시계 방향(화면 y 아래 좌표계에서 양의 각) */
      let ang = p.rot * (nsx < 0 ? -1 : 1);
      if (mode === 1) { /* 늘림: 화면 속도 방향으로 */
        const vx = (p.vx + (p.ex || 0)), vy = (p.vy + (p.ey || 0)), vz = (p.vz + (p.ez || 0));
        const wv = p.world ? [vx, vy, vz] : xfV(M, vx, vy, vz, [0, 0, 0]);
        const svx = wv[0], svy = -(wv[1] * ky + wv[2] * kz); const sl = Math.hypot(svx, svy);
        const len = (sx * (R.lenScale || 0) + sl * (R.velScale || 0)) * sc; const wid = hh;
        const dx = sl > 1e-6 ? svx / sl : 1, dy = sl > 1e-6 ? svy / sl : 0;
        /* 유니티 늘림 빌보드: 텍스처 위쪽(v1)이 진행 방향 앞, 기준점이 끝 */
        const nx = -dy * wid, ny = dx * wid;
        const fx0 = cx, fy0 = cy, bx = cx - dx * len, by = cy - dy * len;
        P0[0] = fx0 + nx; P0[1] = fy0 + ny; P0[2] = fx0 - nx; P0[3] = fy0 - ny; P0[4] = bx - nx; P0[5] = by - ny; P0[6] = bx + nx; P0[7] = by + ny;
        UV[0] = u1; UV[1] = v1; UV[2] = u1; UV[3] = v0; UV[4] = u0; UV[5] = v0; UV[6] = u0; UV[7] = v1;
        rotUV(UV, 0);
      } else if (mode === 2) { /* 바닥 빌보드: 바닥(XZ)에 누움 → 세로를 kz 로 */
        const c = Math.cos(ang), sn = Math.sin(ang); const kk = Math.abs(kz);
        corner(P0, cx, cy, hw, hh, c, sn, flipX, kk);
        UV[0] = u0; UV[1] = v1; UV[2] = u1; UV[3] = v1; UV[4] = u1; UV[5] = v0; UV[6] = u0; UV[7] = v0;
      } else if (mode === 0 && (R.align === 1 || R.align === 2)) {
        /* 빌보드 정렬 세계(1) · 로컬(2): 사각형이 (노드) XY 평면에 놓임 → 그 평면을 그대로 투영(바닥 링이 눌린 타원으로 보이는 이유) */
        const c = Math.cos(-p.rot), sn = Math.sin(-p.rot); const M2 = sysMat(inst, s);
        const sxn = R.align === 2 ? Math.hypot(M2[0], M2[1], M2[2]) || 1 : 1, syn = R.align === 2 ? Math.hypot(M2[4], M2[5], M2[6]) || 1 : 1;
        const ax = R.align === 2 ? [M2[0] / sxn, M2[1] / sxn, M2[2] / sxn] : [1, 0, 0]; let ay = R.align === 2 ? [M2[4] / syn, M2[5] / syn, M2[6] / syn] : [0, 1, 0];
        if (lbPlane === 'xz') { const szn = Math.hypot(M2[8], M2[9], M2[10]) || 1; ay = R.align === 2 ? [-M2[8] / szn, -M2[9] / szn, -M2[10] / szn] : [0, 0, -1]; }
        const wx = hw / sc, wy = hh / sc; const xs = flipX ? [wx, -wx, -wx, wx] : [-wx, wx, wx, -wx], ys = [-wy, -wy, wy, wy];
        /* 3D 시작 회전(x · y 가 있는 것): 사각형을 메시 입자와 같은 규칙(오일러 ZXY · 부호 meshRotSign)으로 3D 회전 → 바닥에 눕는 고리 · 번쩍임(예: 얼음창 impact_ring rot X −90°)
           2026-12-07 2차: 예전엔 z 회전만 써서 바닥 고리가 세로로 선 흰 타원이 됨 */
        const r3 = Array.isArray(P.rot) && (Math.abs(p.rx) > 1e-4 || Math.abs(p.ry) > 1e-4);
        let az = null, Q = null;
        if (r3) {
          const rs = opt.meshRotSign == null ? -1 : opt.meshRotSign;
          Q = quatMat(opt.meshRotOrder ? eulerQOrder(rs * p.rx, rs * p.ry, rs * p.rot, opt.meshRotOrder) : eulerQ(rs * p.rx, rs * p.ry, rs * p.rot, true), [1, 1, 1], [0, 0, 0], mtmp3);
          const szn = Math.hypot(M2[8], M2[9], M2[10]) || 1; az = R.align === 2 ? [M2[8] / szn, M2[9] / szn, M2[10] / szn] : [0, 0, 1];
        }
        for (let i = 0; i < 4; i++) {
          let lx, ly, lz = 0;
          if (r3) { lx = Q[0] * xs[i] + Q[4] * ys[i]; ly = Q[1] * xs[i] + Q[5] * ys[i]; lz = Q[2] * xs[i] + Q[6] * ys[i]; }
          else { lx = xs[i] * c - ys[i] * sn; ly = xs[i] * sn + ys[i] * c; }
          let X = ax[0] * lx + ay[0] * ly, Y = ax[1] * lx + ay[1] * ly, Z = ax[2] * lx + ay[2] * ly;
          if (r3) { X += az[0] * lz; Y += az[1] * lz; Z += az[2] * lz; }
          P0[i * 2] = cx + X * sc; P0[i * 2 + 1] = cy - (Y * ky + Z * kz) * sc;
        }
        UV[0] = u0; UV[1] = v0; UV[2] = u1; UV[3] = v0; UV[4] = u1; UV[5] = v1; UV[6] = u0; UV[7] = v1;
      } else { /* 빌보드 · 세로 빌보드 */
        const c = Math.cos(ang), sn = Math.sin(ang);
        let pcx = cx, pcy = cy;
        if (R.pivot && (R.pivot[0] || R.pivot[1])) { const px = R.pivot[0] * hw * 2, py = -R.pivot[1] * hh * 2; pcx += px * c - py * sn; pcy += px * sn + py * c; }
        corner(P0, pcx, pcy, hw, hh, c, sn, flipX, 1);
        UV[0] = u0; UV[1] = v1; UV[2] = u1; UV[3] = v1; UV[4] = u1; UV[5] = v0; UV[6] = u0; UV[7] = v0;
      }
      q.ground = out === back; out.push(q); stats.quads++;
    }
  }
  function rotUV() {}
  function corner(P0, cx, cy, hw, hh, c, sn, flipX, kk) {
    const xs = flipX ? [hw, -hw, -hw, hw] : [-hw, hw, hw, -hw], ys = [-hh, -hh, hh, hh];
    for (let i = 0; i < 4; i++) { const x = xs[i], y = ys[i] * kk; P0[i * 2] = cx + x * c - y * sn; P0[i * 2 + 1] = cy + x * sn + y * c; }
  }
  function customData(P, p, a, d1, d2) {
    d1[0] = 0; d1[1] = 1; d1[2] = 1; d1[3] = 0; d2[0] = 0; d2[1] = 0; d2[2] = 1; d2[3] = 1;
    const C = P.custom; if (!C) return;
    for (let i = 0; i < 2; i++) {
      const c = C[i]; if (!c) continue; const d = i === 0 ? d1 : d2;
      if (c.mode === 1) { for (let k = 0; k < 4; k++) d[k] = k < c.n ? evalMMC(c.v[k], a, k === 0 ? p.r1 : k === 1 ? p.r2 : k === 2 ? p.r3 : p.r4) : 0; }
      else if (c.mode === 2) evalMMG(c.g, a, p.r1, d);
    }
  }
  const mtmp = new Float32Array(16), mtmp2 = new Float32Array(16), mtmp3 = new Float32Array(16);
  function meshParticle(inst, s, p, q0, w, sx, sy, sz, out, sc) {
    const R = s.n.rd; const mesh = lib.meshOf(R.mesh[Math.floor(p.r5 * R.mesh.length) % R.mesh.length]); if (!mesh) return;
    /* 메시 방향: 0 화면 · 3 카메라를 봄 → 화면 정렬(축 그대로 화면에) · 1 세계 · 2 로컬(노드 회전) */
    const rot3 = Array.isArray(s.P.rot);
    /* 3D 회전 = 유니티 오일러 그대로(ZXY) · 2D 회전만 있으면 빌보드처럼 시계 방향(유니티 입자 규칙) */
    /* 유니티 입자 회전은 내부에서 각을 뒤집어 씀(빌보드 시계 방향과 같은 규칙) → 메시 3D 회전도 −(x, y, z) · 녹화 소환 회오리와 나란히 비교해 확인 */
    const rs = opt.meshRotSign == null ? -1 : opt.meshRotSign;
    const q = rot3 ? (opt.meshRotOrder ? eulerQOrder(rs * p.rx, rs * p.ry, rs * p.rot, opt.meshRotOrder) : eulerQ(rs * p.rx, rs * p.ry, rs * p.rot, true)) : eulerQ(0, 0, -p.rot, true);
    /* 거울(음수 크기): 'pre' = 회전 전에 메시 축을 뒤집음(예전) · 'post' = 회전한 뒤 화면/세계 x 를 뒤집음 */
    const mmode = opt.meshMirror || 'pre';
    const mpost = mmode === 'post'; const mx = mpost && sx < 0 ? -1 : 1;
    /* 'node' [시험]: 로컬 정렬(2)은 노드 행렬(Rm)이 이미 거울을 품음 → 크기는 양수(거울 한 번) */
    if (mmode === 'node' && R.align === 2 && sx < 0) sx = -sx;
    quatMat(q, [sx * mx, sy, sz], [0, 0, 0], mtmp);
    if (mx < 0) { mtmp[0] = -mtmp[0]; mtmp[4] = -mtmp[4]; mtmp[8] = -mtmp[8]; }
    let A = mtmp;
    if (R.align === 2 || R.align === 1) {
      const M = sysMat(inst, s); const sxn = Math.hypot(M[0], M[1], M[2]) || 1, syn = Math.hypot(M[4], M[5], M[6]) || 1, szn = Math.hypot(M[8], M[9], M[10]) || 1;
      const Rm = mtmp2; for (let i = 0; i < 3; i++) { Rm[i] = M[i] / sxn; Rm[4 + i] = M[4 + i] / syn; Rm[8 + i] = M[8 + i] / szn; } Rm[3] = Rm[7] = Rm[11] = 0; Rm[12] = Rm[13] = Rm[14] = 0; Rm[15] = 1;
      if (R.align === 2) A = mul(Rm, mtmp, new Float32Array(16));
    }
    const view = R.align === 0 || R.align === 3 || R.align === 4;
    const V = mesh.v, UV = mesh.uv, T = mesh.tri, nv = V.length / 3;
    const px = s._px && s._px.length >= nv * 2 ? s._px : (s._px = new Float32Array(nv * 2));
    const cx = inst.x + w[0] * sc, cy = inst.y - (w[1] * ky + w[2] * kz) * sc;
    for (let i = 0; i < nv; i++) {
      const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
      const X = A[0] * x + A[4] * y + A[8] * z, Y = A[1] * x + A[5] * y + A[9] * z, Z = A[2] * x + A[6] * y + A[10] * z;
      px[i * 2] = cx + X * sc; px[i * 2 + 1] = view ? cy - Y * sc : cy - (Y * ky + Z * kz) * sc;
    }
    for (let t = 0; t < T.length; t += 3) {
      const q = t === 0 ? q0 : item(); if (q !== q0) { q.mat = q0.mat; q.img = q0.img; q.main = q0.main; q.blend = q0.blend; for (let k = 0; k < 4; k++) { q.c[k] = q0.c[k]; q.d1[k] = q0.d1[k]; q.d2[k] = q0.d2[k]; } }
      q.n = 3; const a = T[t], b = T[t + 1], c = T[t + 2];
      q.p[0] = px[a * 2]; q.p[1] = px[a * 2 + 1]; q.p[2] = px[b * 2]; q.p[3] = px[b * 2 + 1]; q.p[4] = px[c * 2]; q.p[5] = px[c * 2 + 1]; q.p[6] = q.p[4]; q.p[7] = q.p[5];
      q.uv[0] = UV[a * 2]; q.uv[1] = UV[a * 2 + 1]; q.uv[2] = UV[b * 2]; q.uv[3] = UV[b * 2 + 1]; q.uv[4] = UV[c * 2]; q.uv[5] = UV[c * 2 + 1]; q.uv[6] = q.uv[4]; q.uv[7] = q.uv[5];
      q.ground = out === back_; out.push(q); stats.tris++;
    }
  }
  let back_ = null;
  function staticQuads(inst, i, back, front) {
    const n = inst.d.nodes[i]; const W = inst.W[i]; const sc = ppu * inst.scale;
    const fade = inst.stopping ? 0 : 1; if (!fade) return;
    if (n.sprite) {
      const S = n.sprite; const q = item(); q.mat = matOf(S.mat); q.img = q.main = lib.img(S.t); q.blend = q.mat ? q.mat.blend : 'alpha'; q.n = 4;
      const c = S.color || [1, 1, 1, 1]; q.c[0] = c[0]; q.c[1] = c[1]; q.c[2] = c[2]; q.c[3] = c[3];
      q.d1[0] = 0; q.d1[1] = 1; q.d1[2] = 1; q.d1[3] = 0; q.d2[0] = 0; q.d2[1] = 0; q.d2[2] = 1; q.d2[3] = 1;
      const w = S.rect[2] / S.ppu, h = S.rect[3] / S.ppu; const x0 = -S.pivot[0] * w, y0 = -S.pivot[1] * h;
      const cs = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
      for (let k = 0; k < 4; k++) { const o = xfP(W, cs[k][0] * (S.flipX ? -1 : 1), cs[k][1], 0, tmp3); q.p[k * 2] = inst.x + o[0] * sc; q.p[k * 2 + 1] = inst.y - (o[1] * ky + o[2] * kz) * sc; }
      q.uv.set([0, 0, 1, 0, 1, 1, 0, 1]); front.push(q); stats.quads++;
    }
    if (n.mesh && matOf(n.mesh.mat) && matOf(n.mesh.mat).fam === 'decal') {
      /* 화면 공간 데칼(상자 부피에 투영) → 상자 로컬 XY 면(uv = xy + 0.5)을 그대로 투영한 사각형 · 색 = _Color × _Fade */
      const m = matOf(n.mesh.mat); const q = item(); q.mat = m; q.img = texOfMat(m); q.blend = m.blend; q.n = 4;
      const c = m.p.color || [1, 1, 1, 1], f = m.p.fade == null ? 1 : m.p.fade; q.c[0] = c[0] * f; q.c[1] = c[1] * f; q.c[2] = c[2] * f; q.c[3] = c[3];
      q.d1[0] = 0; q.d1[1] = 1; q.d1[2] = 1; q.d1[3] = 0; q.d2[0] = 0; q.d2[1] = 0; q.d2[2] = 1; q.d2[3] = 1;
      const cs = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
      for (let k = 0; k < 4; k++) { const o = xfP(W, cs[k][0], cs[k][1], 0, tmp3); q.p[k * 2] = inst.x + o[0] * sc; q.p[k * 2 + 1] = inst.y - (o[1] * ky + o[2] * kz) * sc; q.uv[k * 2] = cs[k][0] + 0.5; q.uv[k * 2 + 1] = cs[k][1] + 0.5; }
      back.push(q); stats.quads++;
    } else if (n.mesh) {
      const mesh = lib.meshOf(n.mesh.m); if (!mesh) return; const m = matOf(n.mesh.mat);
      const V = mesh.v, UV = mesh.uv, T = mesh.tri;
      const out = /floor|ground|decal/i.test(n.name) ? back : front;
      for (let t = 0; t < T.length; t += 3) {
        const q = item(); q.mat = m; q.img = texOfMat(m); q.blend = m ? m.blend : 'alpha'; q.n = 3; q.c[0] = q.c[1] = q.c[2] = q.c[3] = 1;
        q.d1[0] = 0; q.d1[1] = 1; q.d1[2] = 1; q.d1[3] = 0; q.d2[0] = 0; q.d2[1] = 0; q.d2[2] = 1; q.d2[3] = 1;
        for (let k = 0; k < 3; k++) { const vi = T[t + k]; const o = xfP(W, V[vi * 3], V[vi * 3 + 1], V[vi * 3 + 2], tmp3); q.p[k * 2] = inst.x + o[0] * sc; q.p[k * 2 + 1] = inst.y - (o[1] * ky + o[2] * kz) * sc; q.uv[k * 2] = UV[vi * 2]; q.uv[k * 2 + 1] = UV[vi * 2 + 1]; }
        q.p[6] = q.p[4]; q.p[7] = q.p[5]; q.uv[6] = q.uv[4]; q.uv[7] = q.uv[5]; out.push(q); stats.tris++;
      }
    }
    if (n.line && n.line.pts && n.line.pts.length > 1) ribbon(inst, n.line.pts.map((p) => (n.line.world ? p : xfP(W, p[0], p[1], p[2], [0, 0, 0]))), n.line, front, null);
  }
  function trailQuads(inst, tr, front) {
    if (tr.pts.length < 2) return; const T = inst.d.nodes[tr.i].trail;
    ribbon(inst, tr.pts.map((p) => [p.x, p.y, p.z]), T, front, tr.pts.map((p) => 1 - p.age / T.time));
  }
  /* 트레일 · 선 → 화면 리본(마디마다 사각형 하나 · 4 꼭짓점 자유) */
  function ribbon(inst, pts, T, out, life) {
    const m = matOf(T.mat); const sc = ppu * inst.scale; const n = pts.length; const S = [];
    for (const p of pts) S.push([inst.x + p[0] * sc, inst.y - (p[1] * ky + p[2] * kz) * sc]);
    for (let i = 0; i < n - 1; i++) {
      const t0 = i / (n - 1), t1 = (i + 1) / (n - 1);
      const w0 = (T.width || 1) * (T.wcurve ? evalCurve(T.wcurve, t0) : 1) * sc * 0.5, w1 = (T.width || 1) * (T.wcurve ? evalCurve(T.wcurve, t1) : 1) * sc * 0.5;
      const a = S[i], b = S[i + 1]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; const nx = -dy / l, ny = dx / l;
      const q = item(); q.mat = m; q.img = texOfMat(m); q.blend = m ? m.blend : 'alpha'; q.n = 4;
      const g = T.grad ? evalGradient(T.grad, life ? 1 - life[i] : t0, col2) : [1, 1, 1, 1]; q.c[0] = g[0]; q.c[1] = g[1]; q.c[2] = g[2]; q.c[3] = g[3];
      q.d1[0] = 0; q.d1[1] = 1; q.d1[2] = 1; q.d1[3] = 0; q.d2[0] = 0; q.d2[1] = 0; q.d2[2] = 1; q.d2[3] = 1;
      q.p[0] = a[0] + nx * w0; q.p[1] = a[1] + ny * w0; q.p[2] = b[0] + nx * w1; q.p[3] = b[1] + ny * w1; q.p[4] = b[0] - nx * w1; q.p[5] = b[1] - ny * w1; q.p[6] = a[0] - nx * w0; q.p[7] = a[1] - ny * w0;
      q.uv[0] = t0; q.uv[1] = 1; q.uv[2] = t1; q.uv[3] = 1; q.uv[4] = t1; q.uv[5] = 0; q.uv[6] = t0; q.uv[7] = 0;
      out.push(q); stats.quads++;
    }
  }
  /* 이름으로 바로 재생(불러오기까지) — 게임 쪽 스킬 체계 없이: await FX.play('fx_basic_hit', { x, y, dir, scale, speed, loop, life, tint, intensity, yaw }) */
  async function play(name, o = {}) { await lib.load(name); return spawn(name, o); }
  return {
    lib, stats, insts, spawn, play, update, actorSize, ppu, pitch, ky, kz, camSide,
    quads(back, front) { back_ = back; quads(back, front || back); },
    get time() { return time; },
    clear() { insts.length = 0; total = 0; },
  };
}
