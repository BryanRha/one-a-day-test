/* 엔진 공통 — 아바타 배치 렌더러 (WebGL2 · 한 프레임 한 번 그리기) + Canvas2D 폴백(같은 사용법)
   원리: 파츠 스프라이트는 '회색 인덱스(R) + 256×1 LUT'(lut_render · rig_player 와 같은 규칙).
     - 인덱스: 쓰는 스프라이트 사각형만 잘라 R8 텍스처 배열(2048×2048 × 여러 장)에 선반 방식으로 그때그때 채움 → 장 번호는 꼭짓점 값이라 장이 늘어도 그리기 1번
     - LUT: 256 폭 RGBA 텍스처 한 장에 줄마다 LUT 하나(염색 LUT 도 줄 하나) → 셰이더에서 color = LUT[줄][idx] · idx ≥ LUT 길이 → 피부 LUT[idx-길이] · 마젠타(255,0,255) → 비움
     - 깊이는 그리는 순서(화가 방식) — 캐릭터를 발 y 로 정렬해 차례로 넣으면 겹침이 맞음
   사용: const R = createBatchRenderer(canvas, { prefer: 'webgl2' | '2d', alpha(뒤 배경이 비치게), preserve(읽기용) });  R.begin(cssW, cssH, pxScale, bg); R.quads(list, ox, oy, s); R.end();
   quads 항목 = rig_player.rigQuads 꼴 { part, name, lut, skin, key, x, y, w, h, flip, flash?, alpha? }
   이펙트: R.fx(list, fxLib, ox, oy, s) — fx_player 의 사각형 목록을 같은 프레임 · 같은 순서로 끼워 그림(아바타 묶음과 번갈아 '구간'으로 나눠 그리기 · fx 를 안 쓰면 예전과 똑같이 그리기 1번)
   R.setTime(초) — 이펙트 셰이더 흐름(UV 스크롤) 시간
   (2026-12-07 추가 · 하위 호환 — 부르지 않으면 예전과 같은 셰이더 경로 · 같은 결과)
   R.setClip(m | null) — 4×4 열 우선 행렬: 꼭짓점 (x, y, 0, 1) → 클립 좌표. 맵이 캐릭터 실루엣 그림자를 바닥에 눕힐 때(깊이도 이 행렬로)
   R.setMode(0 | 1 | 2, p) — 0 보통 · 1 그림자(알파만: p = [세기, 흐림 0~1]) · 2 림 라이트(p = [화면 방향 x, y, 세기], R.setRimColor([r,g,b]))
   R.setMode(3, p) + R.setTint([r,g,b]) — 3 보통 그림 × 색(1 넘어도 됨 · 섞기는 ONE, ONE_MINUS_SRC_ALPHA) + 림(p = [x, y, 세기], 세기 0 이면 림 없음) 한 번에 (2026-12-07 맵 최적화: 그리기 3번 → 1번) */
import { spriteCanvas } from './rig_player.js';
import { createFxGL, drawFx2D } from './fx_render.js';

const PAGE = 2048, LUT_W = 256, LUT_H = 2048, FLOATS = 11;

const VS = `#version 300 es
in vec2 aPos; in vec3 aUV; in vec4 aLut; in vec2 aFx;
uniform vec2 uView; uniform int uClipOn; uniform mat4 uClip;
out vec3 vUV; flat out vec4 vLut; flat out vec2 vFx; out float vH;
void main() { if (uClipOn == 1) { gl_Position = uClip * vec4(aPos, 0.0, 1.0); } else { vec2 p = aPos / uView * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); } vUV = aUV; vLut = aLut; vFx = aFx; vH = -aPos.y; }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2DArray uIdx; uniform sampler2D uLut; uniform float uLin; uniform int uMode; uniform vec4 uMP; uniform vec3 uRim; uniform vec3 uTint;
in vec3 vUV; flat in vec4 vLut; flat in vec2 vFx; in float vH; out vec4 o;
/* 한 텍셀의 알파(그림자 · 림 용) — 보통 경로와 같은 LUT 규칙 */
float alphaAt(vec2 uv) {
  int i = int(texelFetch(uIdx, ivec3(int(floor(uv.x)), int(floor(uv.y)), int(vUV.z)), 0).r * 255.0 + 0.5);
  int n = int(vLut.y); vec4 c;
  if (i < n) c = texelFetch(uLut, ivec2(i, int(vLut.x)), 0);
  else if (vLut.w > 0.0) c = texelFetch(uLut, ivec2(min(i - n, int(vLut.w) - 1), int(vLut.z)), 0);
  else return 0.0;
  if (c.r > 0.999 && c.g < 0.001 && c.b > 0.999) return 0.0;
  return c.a * vFx.y; }
void main() {
  if (uMode == 1) {   /* 그림자: 알파만 — 발에서 멀수록(높은 곳) 이웃 텍셀까지 섞어 흐리게 */
    float a = alphaAt(vUV.xy); float b = clamp(uMP.y * vH / 60.0, 0.0, 1.0);
    if (b > 0.0) a = mix(a, (a * 2.0 + alphaAt(vUV.xy + vec2(1.0, 0.0)) + alphaAt(vUV.xy - vec2(1.0, 0.0)) + alphaAt(vUV.xy + vec2(0.0, 1.0)) + alphaAt(vUV.xy - vec2(0.0, 1.0))) / 6.0, b);
    if (a <= 0.003) discard; o = vec4(0.0, 0.0, 0.0, a * uMP.x); return; }
  if (uMode == 2) {   /* 림: 빛 쪽 가장자리 1텍셀 — 화면 방향 → 텍셀 방향(뒤집힌 파츠도 맞게 미분 부호) */
    vec2 d = vec2(uMP.x * sign(dFdx(vUV.x)), uMP.y * sign(dFdy(vUV.y)));
    float a = alphaAt(vUV.xy); float e = a * (1.0 - alphaAt(vUV.xy + d));
    if (e <= 0.003) discard; o = vec4(uRim * e * uMP.z, 0.0); return; }
  int i = int(texelFetch(uIdx, ivec3(int(floor(vUV.x)), int(floor(vUV.y)), int(vUV.z)), 0).r * 255.0 + 0.5);
  int n = int(vLut.y); vec4 c;
  if (i < n) c = texelFetch(uLut, ivec2(i, int(vLut.x)), 0);
  else if (vLut.w > 0.0) c = texelFetch(uLut, ivec2(min(i - n, int(vLut.w) - 1), int(vLut.z)), 0);
  else discard;
  if (c.a <= 0.0) discard;
  if (c.r > 0.999 && c.g < 0.001 && c.b > 0.999) discard;
  vec3 rgb = mix(c.rgb, vec3(1.0), vFx.x * 0.75);
  float a = c.a * vFx.y;
  if (uLin > 0.5) rgb = mix(rgb / 12.92, pow((rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, rgb));   /* 선형 버퍼 모드: sRGB → 선형 */
  o = vec4(rgb * a, a);
  if (uMode == 3) { o.rgb *= uTint;   /* 색 곱(1 넘어도) + 빛 쪽 가장자리 림(모드 2 와 같은 식) */
    if (uMP.z > 0.0) { vec2 d = vec2(uMP.x * sign(dFdx(vUV.x)), uMP.y * sign(dFdy(vUV.y))); o.rgb += uRim * (a * (1.0 - alphaAt(vUV.xy + d))) * uMP.z; } }
}`;

function compile(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }

export function createBatchRenderer(canvas, opt = {}) {
  const prefer = opt.prefer || 'webgl2';
  let gl = null;
  if (prefer === 'webgl2') { try { gl = canvas.getContext('webgl2', { alpha: !!opt.alpha, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: !!opt.preserve }); } catch (e) { gl = null; } }
  return gl ? createGL(canvas, gl, opt) : create2D(canvas, opt);
}

/* ---------- WebGL2 ---------- */
function createGL(canvas, gl, opt) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const loc = (n) => gl.getAttribLocation(prog, n);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  const st = FLOATS * 4;
  [['aPos', 2, 0], ['aUV', 3, 2], ['aLut', 4, 5], ['aFx', 2, 9]].forEach(([n, k, off]) => { const l = loc(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, off * 4); });
  const uView = gl.getUniformLocation(prog, 'uView'), uLin = gl.getUniformLocation(prog, 'uLin');
  const uClipOn = gl.getUniformLocation(prog, 'uClipOn'), uClip = gl.getUniformLocation(prog, 'uClip'), uMode = gl.getUniformLocation(prog, 'uMode'), uMP = gl.getUniformLocation(prog, 'uMP'), uRim = gl.getUniformLocation(prog, 'uRim'), uTint = gl.getUniformLocation(prog, 'uTint');
  const XS = { clip: null, mode: 0, p: [0, 0, 0, 0], rim: [1, 1, 1], tint: [1, 1, 1], used: false };   /* 추가 기능 상태(안 쓰면 used = false → 유니폼도 안 건드림) */
  function applyX() { if (!XS.used) return; gl.uniform1i(uClipOn, XS.clip ? 1 : 0); if (XS.clip) gl.uniformMatrix4fv(uClip, false, XS.clip); gl.uniform1i(uMode, XS.mode); gl.uniform4f(uMP, XS.p[0] || 0, XS.p[1] || 0, XS.p[2] || 0, XS.p[3] || 0); gl.uniform3f(uRim, XS.rim[0], XS.rim[1], XS.rim[2]); gl.uniform3f(uTint, XS.tint[0], XS.tint[1], XS.tint[2]); }
  /* 선형 버퍼 모드(opt.linear): sRGB8_ALPHA8 렌더 타깃에 선형 값으로 그려 하드웨어가 선형 공간에서 섞음(원작 URP 선형 색 공간) → 끝에 감마로 옮겨 그림.
     끄면(기본) 예전과 같은 경로(이펙트 없는 회귀 0) */
  let lin = !!opt.linear, lfbo = null, ltex = null, lw = 0, lh = 0, lprog = null, lvao = null;
  function linTarget(W, H) {
    if (lfbo && lw === W && lh === H) return;
    if (!lfbo) { lfbo = gl.createFramebuffer(); }
    if (ltex) gl.deleteTexture(ltex);
    ltex = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, ltex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, W, H);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lfbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ltex, 0);
    lw = W; lh = H;
    if (!lprog) {
      lprog = gl.createProgram();
      gl.attachShader(lprog, compile(gl, gl.VERTEX_SHADER, `#version 300 es
out vec2 v; void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); v = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`));
      gl.attachShader(lprog, compile(gl, gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform sampler2D t; in vec2 v; out vec4 o;
void main() { vec4 c = texture(t, v); vec3 l = c.a > 0.0 ? c.rgb / c.a : vec3(0.0); l = clamp(l, 0.0, 1.0);
  vec3 g = mix(l * 12.92, 1.055 * pow(l, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, l)); o = vec4(g * c.a, c.a); }`));
      gl.linkProgram(lprog); lvao = gl.createVertexArray();
    }
  }
  gl.uniform1i(gl.getUniformLocation(prog, 'uIdx'), 0); gl.uniform1i(gl.getUniformLocation(prog, 'uLut'), 1);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  /* 인덱스 텍스처 배열 */
  let pages = 0, maxPages = opt.maxPages || 8;
  const idxTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, idxTex);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R8, PAGE, PAGE, maxPages);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.NEAREST);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, gl.CLAMP_TO_EDGE);
  /* LUT 텍스처 */
  const lutTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lutTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, LUT_W, LUT_H);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  /* 선반 채우기 */
  let shelfX = 0, shelfY = 0, shelfH = 0, page = -1;
  const slots = new WeakMap();      /* part → Map(스프라이트 → [x, y, page]) */
  const luts = new WeakMap(); let lutRows = 0;
  const stats = { sprites: 0, pages: 0, luts: 0, uploadsThisFrame: 0, draws: 0, quads: 0, full: false };
  function newPage() { if (page + 1 >= maxPages) { stats.full = true; return false; } page++; pages = page + 1; stats.pages = pages; shelfX = 0; shelfY = 0; shelfH = 0; return true; }
  function alloc(w, h) {
    if (page < 0 && !newPage()) return null;
    if (shelfX + w + 1 > PAGE) { shelfY += shelfH + 1; shelfX = 0; shelfH = 0; }
    if (shelfY + h + 1 > PAGE) { if (!newPage()) return null; }
    const r = [shelfX, shelfY, page]; shelfX += w + 1; shelfH = Math.max(shelfH, h); return r;
  }
  function spriteSlot(part, name) {
    let m = slots.get(part); if (!m) { m = new Map(); slots.set(part, m); }
    let r = m.get(name); if (r !== undefined) return r;
    const s = part.sprites[name]; const t = s && part.tex[s.tex]; if (!t) { m.set(name, null); return null; }
    const [rx, ry, rw, rh] = s.rect; const w = Math.max(1, Math.round(rw)), h = Math.max(1, Math.round(rh));
    const x0 = Math.round(rx), y0 = t.h - Math.round(ry) - h;
    const a = alloc(w, h); if (!a) { m.set(name, null); return null; }
    const buf = new Uint8Array(w * h);
    for (let yy = 0; yy < h; yy++) { const sy = y0 + yy; if (sy < 0 || sy >= t.h) continue; for (let xx = 0; xx < w; xx++) { const sx = x0 + xx; if (sx >= 0 && sx < t.w) buf[yy * w + xx] = t.idx[sy * t.w + sx]; } }
    gl.activeTexture(gl.TEXTURE0); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, a[0], a[1], a[2], w, h, 1, gl.RED, gl.UNSIGNED_BYTE, buf);
    stats.sprites++; stats.uploadsThisFrame++;
    m.set(name, a); return a;
  }
  function lutRow(arr) {
    if (!arr) return -1;
    let r = luts.get(arr); if (r !== undefined) return r;
    if (lutRows >= LUT_H) return 0;
    r = lutRows++; const n = Math.min(LUT_W, arr.length / 4); const row = new Uint8Array(LUT_W * 4); row.set(arr.subarray ? arr.subarray(0, n * 4) : arr.slice(0, n * 4));
    gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r, LUT_W, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
    luts.set(arr, r); stats.luts = lutRows; return r;
  }
  let V = new Float32Array(FLOATS * 4 * 4096), I = null, nq = 0, viewW = 1, viewH = 1, ps = 1;
  let fxg = null, runs = [], fxTime = 0;      /* 구간: ['a', 시작, 개수] 아바타 · ['f', 시작, 개수] 이펙트 */
  function runA() { const r = runs[runs.length - 1]; if (!r || r[0] !== 'a') runs.push(['a', nq, 0]); }
  function ensure(n) {
    if (V.length >= n * FLOATS * 4) return;
    const nv = new Float32Array(Math.max(n, V.length / FLOATS / 2) * FLOATS * 4 * 2); nv.set(V); V = nv;
  }
  function indices(n) {
    if (I && I.length >= n * 6) return;
    I = new Uint32Array(Math.max(n, 8192) * 6); for (let q = 0, k = 0; q < I.length / 6; q++) { const v = q * 4; I[k++] = v; I[k++] = v + 1; I[k++] = v + 2; I[k++] = v; I[k++] = v + 2; I[k++] = v + 3; }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
  }
  const api = {
    kind: 'webgl2', gl, stats,
    info() { const d = gl.getExtension('WEBGL_debug_renderer_info'); return { kind: 'webgl2', renderer: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) }; },
    begin(cssW, cssH, pxScale = 1, bg = [0, 0, 0, 1]) {
      const W = Math.round(cssW * pxScale), H = Math.round(cssH * pxScale);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      viewW = cssW; viewH = cssH; ps = pxScale; nq = 0; stats.uploadsThisFrame = 0; runs = []; if (fxg) fxg.begin();
      if (lin) { linTarget(W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, lfbo); const L = (x) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); gl.viewport(0, 0, W, H); gl.clearColor(L(bg[0]) * bg[3], L(bg[1]) * bg[3], L(bg[2]) * bg[3], bg[3]); gl.clear(gl.COLOR_BUFFER_BIT); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(bg[0], bg[1], bg[2], bg[3]); gl.clear(gl.COLOR_BUFFER_BIT); }
    },
    /* 목록을 (ox, oy) 기준 s 배로 — 항목 좌표는 그 아바타 논리 px */
    quads(list, ox = 0, oy = 0, s = 1) {
      ensure(nq + list.length); runA();
      for (const q of list) {
        const a = spriteSlot(q.part, q.name); if (!a) continue;
        const lr = lutRow(q.lut); const sr = q.skin ? lutRow(q.skin) : -1;
        const n = q.lut.length / 4, sn = q.skin ? q.skin.length / 4 : 0;
        const x0 = ox + q.x * s, y0 = oy + q.y * s, x1 = x0 + q.w * s, y1 = y0 + q.h * s;
        const u0 = q.flip ? a[0] + q.w : a[0], u1 = q.flip ? a[0] : a[0] + q.w, v0 = a[1], v1 = a[1] + q.h;
        const fl = q.flash || 0, al = q.alpha == null ? 1 : q.alpha;
        let o = nq * FLOATS * 4;
        const put = (x, y, u, v) => { V[o++] = x; V[o++] = y; V[o++] = u; V[o++] = v; V[o++] = a[2]; V[o++] = lr; V[o++] = n; V[o++] = sr; V[o++] = sn; V[o++] = fl; V[o++] = al; };
        put(x0, y0, u0, v0); put(x1, y0, u1, v0); put(x1, y1, u1, v1); put(x0, y1, u0, v1);
        nq++;
      }
    },
    setTime(t) { fxTime = t; },
    fx(list, lib, ox = 0, oy = 0, s = 1) {
      if (!list.length) return;
      if (!fxg) fxg = createFxGL(gl, opt);
      const [st0, n] = fxg.add(list, lib, ox, oy, s); if (!n) return;
      const r = runs[runs.length - 1];
      if (r && r[0] === 'f' && r[1] + r[2] === st0) r[2] += n; else runs.push(['f', st0, n]);
    },
    get fxStats() { return fxg ? fxg.stats : null; },
    end() {
      for (const r of runs) if (r[0] === 'a') r[2] = 0;
      for (let k = 0; k < runs.length; k++) if (runs[k][0] === 'a') { let e = nq; for (let j = k + 1; j < runs.length; j++) if (runs[j][0] === 'a') { e = runs[j][1]; break; } runs[k][2] = e - runs[k][1]; }
      stats.quads = nq; stats.draws = 0;
      const hasFx = runs.some((r) => r[0] === 'f');
      if (lin) { gl.useProgram(prog); gl.uniform1f(uLin, 1); if (fxg) fxg.setLinearOut(true); }
      if (XS.used) { gl.useProgram(prog); applyX(); }
      const finish = () => { if (!lin) return; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, lw, lh); gl.disable(gl.BLEND); gl.useProgram(lprog); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, ltex); gl.uniform1i(gl.getUniformLocation(lprog, 't'), 4); gl.bindVertexArray(lvao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND); gl.useProgram(prog); gl.uniform1f(uLin, 0); };
      if (!hasFx) {
        if (!nq) { finish(); return; }
        indices(nq);
        gl.useProgram(prog); gl.bindVertexArray(vao);
        gl.uniform2f(uView, viewW, viewH);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, nq * FLOATS * 4), gl.STREAM_DRAW);
        gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_INT, 0); stats.draws = 1;
        finish(); return;
      }
      if (nq) { indices(nq); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, nq * FLOATS * 4), gl.STREAM_DRAW); }
      fxg.upload();
      for (const r of runs) {
        if (!r[2]) continue;
        if (r[0] === 'a') {
          gl.useProgram(prog); gl.bindVertexArray(vao); gl.uniform2f(uView, viewW, viewH);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, idxTex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lutTex); gl.activeTexture(gl.TEXTURE0);
          gl.drawElements(gl.TRIANGLES, r[2] * 6, gl.UNSIGNED_INT, r[1] * 6 * 4);
        } else fxg.draw(r[1], r[2], viewW, viewH, fxTime);
        stats.draws++;
      }
      gl.bindVertexArray(null);
      finish();
    },
    setLinear(v) { lin = !!v; },
    setClip(m) { XS.used = true; XS.clip = m ? Float32Array.from(m) : null; },
    setMode(m, p = []) { XS.used = true; XS.mode = m | 0; XS.p = p; },
    setRimColor(c) { XS.used = true; XS.rim = c; },
    setTint(c) { XS.used = true; XS.tint = c; },
    get linear() { return lin; },
  };
  return api;
}

/* ---------- Canvas2D 폴백(같은 사용법 · 스프라이트를 LUT 로 칠한 캔버스 캐시 → drawImage) ---------- */
function create2D(canvas, opt) {
  const g = canvas.getContext('2d'); const stats = { quads: 0, draws: 0 };
  let ps = 1, cssW = 1, cssH = 1;
  return {
    kind: '2d', g, stats,
    info() { return { kind: '2d', renderer: 'canvas2d' }; },
    begin(w, h, pxScale = 1, bg = [0, 0, 0, 1]) {
      const W = Math.round(w * pxScale), H = Math.round(h * pxScale); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ps = pxScale; cssW = w; cssH = h; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
      if (bg[3] < 1) g.clearRect(0, 0, W, H);
      g.fillStyle = `rgba(${bg[0] * 255 | 0},${bg[1] * 255 | 0},${bg[2] * 255 | 0},${bg[3]})`; g.fillRect(0, 0, W, H); stats.quads = 0; stats.draws = 0;
    },
    quads(list, ox = 0, oy = 0, s = 1) {
      for (const q of list) {
        const cv = spriteCanvas(q.part, q.name, q.lut, q.skin, q.key); if (!cv) continue;
        const k = s * ps, x = (ox + q.x * s) * ps, y = (oy + q.y * s) * ps;
        const a = q.alpha == null ? 1 : q.alpha; if (a !== 1) g.globalAlpha = a;
        if (q.flip) { g.save(); g.translate(x + cv.width * k, y); g.scale(-k, k); g.drawImage(cv, 0, 0); g.restore(); }
        else if (k === 1) g.drawImage(cv, x, y); else g.drawImage(cv, x, y, cv.width * k, cv.height * k);
        if (q.flash) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * a; if (q.flip) { g.translate(x + cv.width * k, y); g.scale(-k, k); g.drawImage(cv, 0, 0); } else g.drawImage(cv, x, y, cv.width * k, cv.height * k); g.restore(); }
        if (a !== 1) g.globalAlpha = 1;
        stats.quads++; stats.draws++;
      }
    },
    setTime() {},
    fx(list, lib, ox = 0, oy = 0, s = 1) { const n = drawFx2D(g, list, ps, ox, oy, s); stats.quads += n; stats.draws += n; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; },
    end() {},
  };
}
