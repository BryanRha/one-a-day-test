// gamekit · 노멀맵으로 빛 받는 스프라이트 렌더러 (WebGL2 · 인스턴스 한 번 그리기)
// 두 곳에서 같은 셰이더로 그림
//   ① 맵 엔진(h5port engine/2d/map — HD-2D 밤 · 점광원 · 후처리) 안: R.render(map, cam, { extra: (gl, ctx) => L.drawMap(ctx, items, map) })
//      같은 GL · 같은 깊이 버퍼 · 같은 HDR 타깃 → 맵 물체에 가려지고 · 맵 점광원(깜빡임 포함) · 달/해 · 주변광을 받고 · 블룸 · 색 보정까지 같이
//   ② 캔버스 2D 게임(시작 틀): 보이지 않는 WebGL2 캔버스 한 장에 그린 뒤 ctx.drawImage(L.canvas) — 게임 코드는 캔버스 2D 그대로
// items = [{ asset, frame: {f, flip}, pos: [x, y, z](맵: m · 2D: px), scale?, sy?(세로만 배율), layer?(2D 정렬 층), tint?: [r,g,b], alpha?, emissive?, shadow?: [rx, rz(m), cx] }]
// 빛 계산(선형): 색 = 알베도 × (주변광(위/아래 섞음) + 해 × max(N·L, 0) + Σ 점광원 × URP 감쇠 × N·L) (+ 발광)
//   N = 노멀맵(카메라 공간) → 월드: r·nx + u·ny − f·nz (좌우 반전이면 nx 뒤집음)
//   점광원 감쇠 = 맵 엔진과 같은 식: (1 − (d²/r²)²)² / max(d², 1) · 색은 감마 → 선형 × 세기 × 깜빡임
//   빛을 받는 위치 = 발 기준 수직 판(바닥 위 높이 그대로) — 빌보드가 기울어 있어도 키 만큼 위에서 받음
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_c;
layout(location=1) in vec3 i_pos; layout(location=2) in vec4 i_size; layout(location=3) in vec4 i_uv; layout(location=4) in vec4 i_flag; layout(location=5) in vec3 i_tint;
uniform mat4 u_vp; uniform vec3 u_r; uniform vec3 u_u; uniform vec3 u_f; uniform float u_bias; uniform int u_mode;
out vec2 v_uv; out vec3 v_wp; out float v_flip; out vec4 v_flag; out vec3 v_tint;
void main(){
  float flip = i_flag.x;
  float ax = flip > 0.5 ? 1.0 - i_size.z : i_size.z;
  float lx = (a_c.x - ax) * i_size.x;
  float ly = (i_size.w - a_c.y) * i_size.y;
  vec3 wp = i_pos + u_r * lx + u_u * ly;
  vec4 clip = u_vp * vec4(wp, 1.0);
  if (u_mode == 0) { vec4 fc = u_vp * vec4(i_pos - u_f * u_bias, 1.0); clip.z = fc.z / fc.w * clip.w; }
  gl_Position = clip;
  float ux = flip > 0.5 ? 1.0 - a_c.x : a_c.x;
  v_uv = mix(i_uv.xy, i_uv.zw, vec2(ux, a_c.y));
  v_wp = u_mode == 0 ? i_pos + u_r * lx + vec3(0.0, ly, 0.0) : wp;
  v_flip = flip; v_flag = i_flag; v_tint = i_tint;
}`;
const FS = `#version 300 es
precision highp float;
in vec2 v_uv; in vec3 v_wp; in float v_flip; in vec4 v_flag; in vec3 v_tint;
uniform sampler2D u_col; uniform sampler2D u_nrm; uniform int u_lit; uniform int u_linear;
uniform vec3 u_r; uniform vec3 u_u; uniform vec3 u_f; uniform vec3 u_up;
uniform vec3 u_ambS; uniform vec3 u_ambG; uniform vec3 u_sunDir; uniform vec3 u_sunCol; uniform float u_wrap;
uniform int u_n; uniform vec4 u_lp[16]; uniform vec4 u_lc[16]; uniform float u_exposure;
out vec4 o;
vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
void main(){
  vec4 c = texture(u_col, v_uv);
  if (c.a < 0.02) discard;
  vec3 alb = lin(c.rgb) * v_tint;
  vec3 col;
  if (u_lit == 1) {
    vec3 n = texture(u_nrm, v_uv).xyz * 2.0 - 1.0;
    if (v_flip > 0.5) n.x = -n.x;
    vec3 N = normalize(u_r * n.x + u_u * n.y - u_f * n.z);
    float up = dot(N, u_up) * 0.5 + 0.5;
    vec3 light = mix(u_ambG, u_ambS, up);
    vec3 pl = vec3(0.0);
    float s = dot(N, -u_sunDir);
    light += u_sunCol * max((s + u_wrap) / (1.0 + u_wrap), 0.0);
    for (int i = 0; i < 16; i++) {
      if (i >= u_n) break;
      vec3 L = u_lp[i].xyz - v_wp; float d2 = dot(L, L); float r2 = u_lp[i].w * u_lp[i].w;
      float f = d2 / r2; if (f >= 1.0) continue;
      float w = 1.0 - f * f; float att = w * w / max(d2, 1.0);
      float ndl = max((dot(N, L * inversesqrt(max(d2, 1e-6))) + 0.25) / 1.25, 0.0);
      pl += u_lc[i].rgb * att * ndl;
    }
    light += pl / (1.0 + pl * 0.35);   /* 부드러운 무릎: 빛 바로 옆 소품이 하얗게 타지 않게(맵 캐릭터 조명과 같은 값) */
    col = alb * light * u_exposure + alb * v_flag.w;
  } else {
    col = alb;
  }
  if (u_linear == 0) col = pow(col / (1.0 + max(col - 1.0, 0.0)), vec3(1.0 / 2.2));
  float a = c.a * v_flag.y;
  o = vec4(col * a, a);
}`;
/* 발밑 그림자(바닥에 눕힌 타원 · 맵 모드는 깊이 검사) */
const SVS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_c; layout(location=1) in vec3 i_pos; layout(location=2) in vec4 i_sh;
uniform mat4 u_vp; uniform int u_mode; out vec2 v;
void main(){ v = a_c * 2.0 - 1.0; vec3 p = u_mode == 0 ? i_pos + vec3(i_sh.z + v.x * i_sh.x, 0.02, v.y * i_sh.y * 1.7) : i_pos + vec3(i_sh.z + v.x * i_sh.x, v.y * i_sh.y, 0.0);
  gl_Position = u_vp * vec4(p, 1.0); }`;
const SFS = `#version 300 es
precision mediump float; in vec2 v; uniform float u_a; out vec4 o;
void main(){ float r = dot(v, v); if (r > 1.0) discard; float k = 1.0 - r; o = vec4(0.0, 0.0, 0.0, k * k * u_a); }`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('셰이더: ' + gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('링크: ' + gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); const nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
const g22 = (c) => [Math.pow(Math.max(c[0], 0), 2.2), Math.pow(Math.max(c[1], 0), 2.2), Math.pow(Math.max(c[2], 0), 2.2)];
const STRIDE = 18;   /* pos3 size4(w,h,ax,ay) uv4 flag4(flip,alpha,-,emissive) tint3 */

export function createLitRenderer(gl, opt = {}) {
  const P = compile(gl, VS, FS), PS = compile(gl, SVS, SFS);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const inst = gl.createBuffer(); const sinst = gl.createBuffer();
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  const lay = [[1, 3, 0], [2, 4, 3], [3, 4, 7], [4, 4, 11], [5, 3, 15]];
  for (const [loc, n, off] of lay) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4); gl.vertexAttribDivisor(loc, 1); }
  const svao = gl.createVertexArray(); gl.bindVertexArray(svao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, sinst);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12); gl.vertexAttribDivisor(2, 1);
  gl.bindVertexArray(null);
  const tex = new Map();
  function upload(img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);   /* 아틀라스라 밉맵 안 씀(옆 그림 번짐) */
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function texOf(A) { let t = tex.get(A); if (!t) { t = { c: upload(A.image), n: A.normal ? upload(A.normal) : null }; tex.set(A, t); } return t; }
  let buf = new Float32Array(STRIDE * 256), sbuf = new Float32Array(7 * 256);
  const api = { stats: { draws: 0, sprites: 0, lights: 0 }, lit: opt.lit !== false, bias: opt.bias ?? 0.35, shadow: opt.shadow !== false, shadowAlpha: opt.shadowAlpha ?? 0.45, wrap: opt.wrap ?? 0.25, exposure: opt.exposure ?? 1 };

  /* 한 장면 그리기 — view = { mode: 0 맵 | 1 2D, vp, r, u, f, up, linear, lights: [{pos, color(선형 × 세기), range}], sun: {dir, color(선형)}, amb: {sky, ground}(선형), depth } */
  function draw(view, items) {
    const st = api.stats; st.draws = 0; st.sprites = 0;
    if (!items.length) return;
    /* 정렬: 맵 = 카메라에서 먼 것부터 · 2D = 위(y 작은)부터 */
    const key = view.mode === 0 ? (it) => -((it.pos[0] - view.eye[0]) * view.f[0] + (it.pos[1] - view.eye[1]) * view.f[1] + (it.pos[2] - view.eye[2]) * view.f[2]) : (it) => (it.layer || 0) * 1e6 - it.pos[1];   /* 2D: 층 → 위(먼 쪽)부터 */
    for (const it of items) it._k = key(it);
    items.sort((a, b) => a._k - b._k);
    /* 그림자 */
    if (api.shadow) {
      const sh = items.filter((it) => it.shadow);
      if (sh.length) {
        if (sbuf.length < sh.length * 7) sbuf = new Float32Array(sh.length * 14);
        let k = 0;
        for (const it of sh) { const s = it.shadow, sc = it.scale || 1; sbuf[k++] = it.pos[0]; sbuf[k++] = it.pos[1]; sbuf[k++] = it.pos[2]; sbuf[k++] = s[0] * sc; sbuf[k++] = s[1] * sc; sbuf[k++] = (s[2] || 0) * sc * (it.frame.flip ? -1 : 1); sbuf[k++] = 0; }
        gl.useProgram(PS.p); gl.bindVertexArray(svao); gl.bindBuffer(gl.ARRAY_BUFFER, sinst); gl.bufferData(gl.ARRAY_BUFFER, sbuf.subarray(0, k), gl.STREAM_DRAW);
        gl.uniformMatrix4fv(PS.u.u_vp, false, view.vp); gl.uniform1i(PS.u.u_mode, view.mode); gl.uniform1f(PS.u.u_a, api.shadowAlpha * (view.shadowK ?? 1));
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        if (view.mode === 0) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); } else gl.disable(gl.DEPTH_TEST);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sh.length); st.draws++;
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
    }
    /* 몸: 같은 아틀라스끼리 이어진 묶음마다 한 번(정렬 순서 유지) */
    gl.useProgram(P.p); gl.bindVertexArray(vao);
    const u = P.u;
    gl.uniformMatrix4fv(u.u_vp, false, view.vp); gl.uniform3fv(u.u_r, view.r); gl.uniform3fv(u.u_u, view.u); gl.uniform3fv(u.u_f, view.f); gl.uniform3fv(u.u_up, view.up || [0, 1, 0]);
    gl.uniform1f(u.u_bias, api.bias); gl.uniform1i(u.u_mode, view.mode); gl.uniform1i(u.u_linear, view.linear ? 1 : 0); gl.uniform1i(u.u_lit, api.lit && view.lit !== false ? 1 : 0);
    gl.uniform3fv(u.u_ambS, view.amb.sky); gl.uniform3fv(u.u_ambG, view.amb.ground); gl.uniform1f(u.u_wrap, api.wrap); gl.uniform1f(u.u_exposure, api.exposure);
    const sun = view.sun || { dir: [0, -1, 0], color: [0, 0, 0] }; const sl = Math.hypot(...sun.dir) || 1;
    gl.uniform3fv(u.u_sunDir, sun.dir.map((v) => v / sl)); gl.uniform3fv(u.u_sunCol, sun.color);
    const L = (view.lights || []).slice(0, 16); const lp = new Float32Array(64), lc = new Float32Array(64);
    L.forEach((l, i) => { lp.set([l.pos[0], l.pos[1], l.pos[2], l.range], i * 4); lc.set([l.color[0], l.color[1], l.color[2], 0], i * 4); });
    gl.uniform1i(u.u_n, L.length); if (L.length) { gl.uniform4fv(u.u_lp, lp); gl.uniform4fv(u.u_lc, lc); } st.lights = L.length;
    gl.uniform1i(u.u_col, 0); gl.uniform1i(u.u_nrm, 1);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (view.mode === 0) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); } else gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    if (buf.length < items.length * STRIDE) buf = new Float32Array(items.length * STRIDE * 2);
    let i0 = 0;
    while (i0 < items.length) {
      const A = items[i0].asset; let i1 = i0; while (i1 < items.length && items[i1].asset === A) i1++;
      const t = texOf(A); const W = A.image.width, H = A.image.height; let k = 0;
      for (let i = i0; i < i1; i++) {
        const it = items[i]; const [x, y, w, h, ax, ay] = it.frame.f; const sc = (it.scale || 1) / A.ppu;   /* 그림 px → m */
        buf[k++] = it.pos[0]; buf[k++] = it.pos[1]; buf[k++] = it.pos[2];
        buf[k++] = w * sc; buf[k++] = h * sc * (it.sy || 1); buf[k++] = ax / w; buf[k++] = ay / h;
        buf[k++] = (x + 0.5) / W; buf[k++] = (y + 0.5) / H; buf[k++] = (x + w - 0.5) / W; buf[k++] = (y + h - 0.5) / H;   /* 반 텍셀 안쪽(옆 그림 · 여백 번짐 막기) */
        buf[k++] = it.frame.flip ? 1 : 0; buf[k++] = it.alpha ?? 1; buf[k++] = 0; buf[k++] = it.emissive || 0;
        const tn = it.tint || [1, 1, 1]; buf[k++] = tn[0]; buf[k++] = tn[1]; buf[k++] = tn[2];
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.c); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.n || t.c); gl.activeTexture(gl.TEXTURE0);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, k), gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, i1 - i0); st.draws++; st.sprites += i1 - i0;
      i0 = i1;
    }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true);
  }
  api.draw = draw;

  /* ① 맵 엔진 extra 에서: ctx = map_gl 이 넘기는 것(vp · cam · lights · fbo · linear · W · H) */
  api.drawMap = (ctx, items, map) => {
    const env = (map && map.env) || {}; const cam = ctx.cam;
    const sunL = (env.lights || []).find((l) => l.kind === 'sun' && l.for !== 'actor');
    const amb = env.ambient || {}; const ambLin = !ctx.R || ctx.R.ambLinear !== false;
    const a3 = (c, d) => (c ? (ambLin ? c.slice(0, 3) : g22(c)) : d);
    const lights = (ctx.lights || []).map((l) => { const it = (l.intensity ?? 1) * (l._f ?? 1); const c = g22(l.color || [1, 1, 1]); return { pos: l.pos, range: l.range || 5, color: [c[0] * it, c[1] * it, c[2] * it] }; });
    gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.fbo); gl.viewport(0, 0, ctx.W, ctx.H);
    draw({ mode: 0, vp: ctx.vp, r: cam.r, u: cam.u, f: cam.f, eye: cam.eye, up: [0, 1, 0], linear: !!ctx.linear, lights,
      sun: sunL ? { dir: sunL.dir, color: g22(sunL.color).map((v) => v * (sunL.intensity ?? 1)) } : null,
      amb: { sky: a3(amb.sky, [0.5, 0.5, 0.5]), ground: a3(amb.ground, [0.2, 0.2, 0.2]) }, shadowK: env.shadowStrength ?? 0.75 }, items);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.fbo);
  };
  return api;
}

/* ② 캔버스 2D 게임용: 보이지 않는 WebGL2 캔버스 + 2D 픽셀 좌표(x 오른쪽 · y 아래) → layer.canvas 를 drawImage
   const layer = createLitLayer({ width: 390, height: 844, dpr: devicePixelRatio, pxPerM: 96 });
   layer.render(items, { lights: [{ x, y, z(바닥 위 높이 px), color: [r,g,b](감마), intensity, range(px) }], sun: { dir: [x,y,z], color, intensity }, ambient: { sky, ground }(감마) })
   ctx.drawImage(layer.canvas, 0, 0, 390, 844)
   items: { asset, frame, x, y(발 · 화면 px), scale?, shadow?, tint?, alpha? } — 그림 크기 = 원화 m × pxPerM × scale
   빛 계산은 m 단위(px ÷ pxPerM)로 해서 맵 엔진과 같은 세기 · 감쇠 값을 그대로 쓸 수 있음 */
export function createLitLayer(opt = {}) {
  const cv = opt.canvas || (typeof OffscreenCanvas !== 'undefined' && opt.offscreen !== false ? new OffscreenCanvas(1, 1) : document.createElement('canvas'));
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: !!opt.preserve });
  if (!gl) return null;
  const R = createLitRenderer(gl, opt);
  const L = { canvas: cv, gl, R, width: opt.width || 390, height: opt.height || 844, dpr: opt.dpr || 1, pxPerM: opt.pxPerM || 96 };
  const vp = new Float32Array(16);
  L.resize = (w, h, dpr) => { L.width = w; L.height = h; L.dpr = dpr || L.dpr; };
  /* 2D 월드: x 오른쪽 · y 위(= −화면 y) · z 보는 쪽, 단위 = m */
  L.render = (items, scene = {}) => {
    const W = Math.round(L.width * L.dpr), H = Math.round(L.height * L.dpr), k = 1 / L.pxPerM;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    vp.fill(0); vp[0] = 2 / (L.width * k); vp[5] = 2 / (L.height * k); vp[10] = -0.001; vp[12] = -1; vp[13] = 1; vp[15] = 1;
    for (const it of items) it.pos = [it.x * k, -it.y * k, 0];
    const lin = (c) => g22(c || [1, 1, 1]);
    const lights = (scene.lights || []).map((l) => { const c = lin(l.color); const m = (l.intensity ?? 1) * (l._f ?? 1); return { pos: [l.x * k, -l.y * k, (l.z ?? 60) * k], range: (l.range || 300) * k, color: c.map((v) => v * m) }; });
    const s = scene.sun; const amb = scene.ambient || { sky: [0.8, 0.8, 0.85], ground: [0.45, 0.42, 0.4] };
    R.draw({ mode: 1, vp, r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1], up: [0, 1, 0], linear: false, lights,
      sun: s ? { dir: s.dir, color: lin(s.color).map((v) => v * (s.intensity ?? 1)) } : null, amb: { sky: lin(amb.sky), ground: lin(amb.ground) }, lit: scene.lit, shadowK: scene.shadow ?? 1 }, items);
    return cv;
  };
  return L;
}

/* ③ 빛 없이 캔버스 2D 만으로(웹GL 없는 기기 · 아주 가벼운 화면): drawImage + 좌우 반전 — 노멀맵은 안 씀
   drawSprite2D(ctx, A, frame, x, y(발 px), pxPerM = 96, scale = 1, alpha = 1) */
export function drawSprite2D(ctx, A, fr, x, y, pxPerM = 96, scale = 1, alpha = 1) {
  const [sx, sy, w, h, ax, ay] = fr.f; const k = pxPerM / A.ppu * scale;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
  if (fr.flip) ctx.scale(-1, 1);
  ctx.drawImage(A.image, sx, sy, w, h, -ax * k, -ay * k, w * k, h * k);
  ctx.restore();
}
/* 발밑 그림자(캔버스 2D) — shadow = 스프라이트 json 의 [rx, ry, cx](m) */
export function drawShadow2D(ctx, shadow, x, y, pxPerM = 96, scale = 1, alpha = 0.35, flip = false) {
  if (!shadow) return; const k = pxPerM * scale;
  ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#000'; ctx.beginPath();
  ctx.ellipse(x + (shadow[2] || 0) * k * (flip ? -1 : 1), y, shadow[0] * k, shadow[1] * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
