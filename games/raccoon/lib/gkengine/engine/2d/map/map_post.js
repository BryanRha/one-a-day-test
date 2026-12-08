// engine/2d/map — 후처리 (원작 URP Volume 값 그대로 · WebGL2)
// 순서(URP UberPost 와 같음): HDR 장면(선형) + 블룸 × 세기 × 색 → 비네트 → × 2^노출 → 색 등급 LUT(LogC 32³) → sRGB
// 색 등급 LUT 는 CPU 에서 굽는다(URP LutBuilderHdr 와 같은 순서):
//   대비(ACES 면 ACEScc 로그 · 아니면 LogC) → 색 필터 → SplitToning(감마 공간 소프트 라이트) → 그림자/중간/밝은 톤 → 채도 → 톤매핑(ACES RRT+ODT 근사 · Neutral)
// 블룸(URP Bloom): 절반 해상도 문턱(무릎 = 문턱 × 0.5, 문턱은 감마 → 선형) → 가우스 피라미드(가로 9탭 · 세로 5탭) → 위로 합치며 산란(0.05~0.95 보간)
// 맵 렌더러(map_gl.js)가 HDR 장면을 이 모듈의 타깃(RGBA16F · MSAA)에 그리고 finish() 가 화면에 합성한다. EXT_color_buffer_float 가 없으면 ok = false(예전 한 셰이더 경로).
// 피사계 심도(DOF · 2026-12-07 HD-2D): URP 처럼 블룸보다 먼저. 깊이 버퍼 → 시선 거리 → 흐림 반경(CoC, 앞 = 음수 · 뒤 = 양수)
//   ① 절반 해상도로 줄이며 CoC 를 알파에 ② 절반 해상도 원판 흐림(황금각 나선 · 뒤 것이 앞 것 위로 번지지 않게 — 한 패스 '모아 그리기')
//   ③ 블룸 문턱 · 마지막 합성에서 제 픽셀 CoC(전체 해상도 깊이)로 또렷한 장면 ↔ 흐린 장면을 섞음 → 초점 안(캐릭터 도트)은 원래 픽셀 그대로
//   종류: 'gaussian'(원작 URP Gaussian — 먼 쪽만, start~end m) · 'focus'(틸트시프트 — 초점 거리 ± range 또렷, 앞 · 뒤 흐림 세기 · 전이 길이). 값은 map.env.post.dof

/* ---------- 색 공간 행렬(ACES 표준 값) ---------- */
const sRGB_2_AP0 = [0.4397010, 0.3829780, 0.1773350, 0.0897923, 0.8134230, 0.0967616, 0.0175440, 0.1115440, 0.8707040];
const AP0_2_AP1 = [1.4514393161, -0.2365107469, -0.2149285693, -0.0765537734, 1.1762296998, -0.0996759264, 0.0083161484, -0.0060324498, 0.9977163014];
const AP1_2_AP0 = [0.6954522414, 0.1406786965, 0.1638690622, 0.0447945634, 0.8596711185, 0.0955343182, -0.0055258826, 0.0040252103, 1.0015006723];
const AP1_2_XYZ = [0.6624541811, 0.1340042065, 0.1561876870, 0.2722287168, 0.6740817658, 0.0536895174, -0.0055746495, 0.0040607335, 1.0103391003];
const XYZ_2_AP1 = [1.6410233797, -0.3248032942, -0.2364246952, -0.6636628587, 1.6153315917, 0.0167563477, 0.0117218943, -0.0082844420, 0.9883948585];
const D60_2_D65 = [0.98722400, -0.00611327, 0.0159533, -0.00759836, 1.00186000, 0.0053302, 0.00307257, -0.00509595, 1.0816800];
const XYZ_2_709 = [3.2409699419, -1.5373831776, -0.4986107603, -0.9692436363, 1.8759675015, 0.0415550574, 0.0556300797, -0.2039769589, 1.0569715142];
const RRT_SAT = [0.9708890, 0.0269633, 0.00214758, 0.0108892, 0.9869630, 0.00214758, 0.0108892, 0.0269633, 0.96214800];
const ODT_SAT = [0.949056, 0.0471857, 0.00375827, 0.019056, 0.9771860, 0.00375827, 0.019056, 0.0471857, 0.93375827];
const AP1_Y = [0.2722287168, 0.6740817658, 0.0536895174], REC709_Y = [0.2126729, 0.7151522, 0.0721750];
const HALF_MAX = 65504;
const mul3 = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sat = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const g2l = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const l2g = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
/* LogC(ALEXA EI1000 — URP LUT 입력 공간) */
const LC = { cut: 0.011361, a: 5.555556, b: 0.047996, c: 0.244161, d: 0.386036, e: 5.301883, f: 0.092819 };
const logCToLin = (x) => (x > LC.e * LC.cut + LC.f ? (Math.pow(10, (x - LC.d) / LC.c) - LC.b) / LC.a : (x - LC.f) / LC.e);
const linToLogC = (x) => (x > LC.cut ? LC.c * Math.log10(LC.a * x + LC.b) + LC.d : LC.e * x + LC.f);
const toCC = (x) => { x = Math.min(Math.max(x, 0), HALF_MAX); return x < 0.00003051757 ? (Math.log2(0.00001525878 + x * 0.5) + 9.72) / 17.52 : (Math.log2(x) + 9.72) / 17.52; };
const fromCC = (x) => (x < -0.3013698630 ? (Math.pow(2, x * 17.52 - 9.72) - Math.pow(2, -16)) * 2 : x < (Math.log2(HALF_MAX) + 9.72) / 17.52 ? Math.pow(2, x * 17.52 - 9.72) : HALF_MAX);
const softLight = (b, s) => (s < 0.5 ? 2 * b * s + b * b * (1 - 2 * s) : Math.sqrt(b) * (2 * s - 1) + 2 * b * (1 - s));

/* ACES RRT + ODT(sRGB · 어두운→흐린 주변) — 유니티 AcesTonemap 과 같은 순서(빛 번짐 · 빨강 보정 · 채도 · 톤 곡선 맞춤식 · 감마 · 원색 변환) */
function acesTonemap(aces) {
  const mn = Math.min(...aces), mx = Math.max(...aces);
  const satu = (Math.max(mx, 1e-4) - Math.max(mn, 1e-4)) / Math.max(mx, 1e-2);
  const [r, g, b] = aces; const ch = Math.sqrt(Math.max(b * (b - g) + g * (g - r) + r * (r - b), 0)); const yc = (b + g + r + 1.75 * ch) / 3;
  const xs = (satu - 0.4) / 0.2; const t = Math.max(1 - Math.abs(xs / 2), 0); const s = (1 + Math.sign(xs) * (1 - t * t)) / 2;
  const gg = 0.05 * s, gm = 0.08; const glow = yc <= 2 / 3 * gm ? gg : yc >= 2 * gm ? 0 : gg * (gm / yc - 0.5);
  let a = aces.map((v) => v * (1 + glow));
  let hue = a[0] === a[1] && a[1] === a[2] ? 0 : Math.atan2(Math.sqrt(3) * (a[1] - a[2]), 2 * a[0] - a[1] - a[2]) * 180 / Math.PI; if (hue < 0) hue += 360;
  let hc = hue; if (hc < -180) hc += 360; else if (hc > 180) hc -= 360;
  let hw = smooth(0, 1, 1 - Math.abs(2 * hc / 135)); hw *= hw;
  a[0] += hw * satu * (0.03 - a[0]) * (1 - 0.82);
  let c = mul3(AP0_2_AP1, a).map((v) => Math.max(0, v));
  c = mul3(RRT_SAT, c);
  c = c.map((x) => (x * (2.785085 * x + 0.107772)) / (x * (2.936045 * x + 0.887122) + 0.806889));
  /* 어두운 → 흐린 주변 감마(0.9811, xyY 의 Y) */
  let X = mul3(AP1_2_XYZ, c); const sum = Math.max(X[0] + X[1] + X[2], 1e-10); const cx = X[0] / sum, cy = X[1] / sum; const Y = Math.pow(Math.min(Math.max(X[1], 0), HALF_MAX), 0.9811);
  X = [Y * cx / Math.max(cy, 1e-10), Y, Y * (1 - cx - cy) / Math.max(cy, 1e-10)];
  c = mul3(XYZ_2_AP1, X); c = mul3(ODT_SAT, c);
  return mul3(XYZ_2_709, mul3(D60_2_D65, mul3(AP1_2_XYZ, c)));
}
function neutralTonemap(x) {
  const A = 0.2, B = 0.29, C = 0.24, D = 0.272, E = 0.02, F = 0.3;
  const curve = (v) => ((v * (A * v + C * B) + D * E) / (v * (A * v + B) + D * F)) - E / F;
  const ws = 1 / curve(5.3); return x.map((v) => curve(v * ws) * ws);
}

/* 한 색(선형 sRGB 원색) → 등급 + 톤매핑 → 화면 선형 */
export function gradeColor(lin, P) {
  const aces = P.tonemap === 'aces'; const lum = aces ? AP1_Y : REC709_Y;
  const k = 1 + (P.contrast || 0) / 100; const MID = 0.4135884;
  let c;
  if (aces) { const a = mul3(sRGB_2_AP0, lin).map((v) => (toCC(v) - MID) * k + MID).map(fromCC); c = mul3(AP0_2_AP1, a); }
  else c = lin.map((v) => logCToLin((linToLogC(v) - MID) * k + MID));
  const cf = (P.colorFilter || [1, 1, 1]).map(g2l); c = c.map((v, i) => Math.max(0, v * cf[i]));
  const st = P.splitToning;
  if (st) {
    let g = c.map((v) => Math.pow(v, 1 / 2.2)); const l = sat(dot(g.map(sat), lum) + (st.balance || 0) / 100);
    const sS = st.shadows.map((v) => 0.5 + (v - 0.5) * (1 - l)), sH = st.highlights.map((v) => 0.5 + (v - 0.5) * l);
    g = g.map((v, i) => softLight(v, sS[i])).map((v, i) => softLight(v, sH[i]));
    c = g.map((v) => Math.pow(Math.max(v, 0), 2.2));
  }
  const smh = P.smh;
  if (smh) {
    const prep = (v) => { const w = v[3] * (v[3] < 0 ? 1 : 4); return [0, 1, 2].map((i) => Math.max(g2l(v[i]) + w, 0)); };
    const S = prep(smh.shadows), M = prep(smh.midtones), H = prep(smh.highlights), Lm = smh.limits || [0, 0.3, 0.55, 1];
    const l = dot(c, lum); const sf = 1 - smooth(Lm[0], Lm[1], l), hf = smooth(Lm[2], Lm[3], l), mf = 1 - sf - hf;
    c = c.map((v, i) => v * S[i] * sf + v * M[i] * mf + v * H[i] * hf);
  }
  const sa = 1 + (P.saturation || 0) / 100; if (sa !== 1) { const l = dot(c, lum); c = c.map((v) => l + sa * (v - l)); }
  if (aces) return acesTonemap(mul3(AP1_2_AP0, c));
  if (P.tonemap === 'neutral') return neutralTonemap(c);
  return c;
}
/* LUT 굽기: 칸 (i, j, k) = LogC 입력 → 등급 결과를 sRGB 8비트로(화면에 바로 씀) */
export function bakeGradingLut(P, N = 32) {
  const out = new Uint8Array(N * N * N * 4); const v = new Float32Array(N);
  for (let i = 0; i < N; i++) v[i] = logCToLin(i / (N - 1));
  let o = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    const c = gradeColor([v[r], v[g], v[b]], P);
    out[o++] = Math.round(sat(l2g(sat(c[0]))) * 255); out[o++] = Math.round(sat(l2g(sat(c[1]))) * 255); out[o++] = Math.round(sat(l2g(sat(c[2]))) * 255); out[o++] = 255;
  }
  return out;
}

/* ---------- GPU ---------- */
const VS = `#version 300 es
out vec2 v; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); v = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const HEAD = `#version 300 es
precision highp float; uniform sampler2D u_src; uniform vec2 u_texel; in vec2 v; out vec4 o;
`;
/* DOF 공용: 깊이 → 시선 거리 → CoC(−1 앞 ~ +1 뒤) · 합성 */
const DOF_GLSL = `uniform sampler2D u_dofTex; uniform highp sampler2D u_depth; uniform int u_dofOn; uniform vec4 u_dofA; uniform vec4 u_dofB; uniform vec3 u_dofZ;
/* u_dofA = 종류(1 가우스 · 2 초점), 초점 거리 m, 초점 반폭 m, 최대 반경(절반 해상도 px) · u_dofB = 앞 세기, 뒤 세기, 앞 전이 m(가우스: 시작), 뒤 전이 m(가우스: 끝) · u_dofZ = 투영 P10, P14, 직교(1) */
float dofLinZ(float d){ d = d * 2.0 - 1.0; return u_dofZ.z > 0.5 ? (d - u_dofZ.y) / u_dofZ.x : u_dofZ.y / (d - u_dofZ.x); }
float dofCoc(float z){
  if (u_dofA.x < 1.5) return clamp((z - u_dofB.z) / max(u_dofB.w - u_dofB.z, 1e-3), 0.0, 1.0) * u_dofB.y;
  float n = (u_dofA.y - u_dofA.z) - z, f = z - (u_dofA.y + u_dofA.z);
  if (n > 0.0) return -clamp(n / max(u_dofB.z, 1e-3), 0.0, 1.0) * u_dofB.x;
  if (f > 0.0) return clamp(f / max(u_dofB.w, 1e-3), 0.0, 1.0) * u_dofB.y;
  return 0.0; }
vec3 dofMix(vec2 uv, vec3 sharp){
  if (u_dofOn == 0) return sharp;
  vec4 b = texture(u_dofTex, uv); float k = abs(dofCoc(dofLinZ(texture(u_depth, uv).r))) * u_dofA.w;
  float t = max(smoothstep(0.35, 1.35, k), smoothstep(0.35, 1.35, b.a * u_dofA.w));   /* 제 CoC 또는 앞 흐림이 번져 온 양 */
  return mix(sharp, b.rgb, t); }
`;
const FS_DOFDOWN = HEAD + DOF_GLSL + `void main(){
  vec3 c = texture(u_src, v).rgb;   /* 절반 해상도 칸 가운데 = 전체 해상도 2×2 의 꼭짓점 → 쌍선형 한 번 = 4픽셀 평균 */
  ivec2 p = ivec2(gl_FragCoord.xy) * 2; ivec2 mx = textureSize(u_depth, 0) - 1; float cn = 0.0, cs = 0.0;
  for (int k = 0; k < 4; k++) { float cc = dofCoc(dofLinZ(texelFetch(u_depth, min(p + ivec2(k & 1, k >> 1), mx), 0).r)); cn = min(cn, cc); cs += cc; }
  o = vec4(min(c, vec3(65000.0)), cn < 0.0 ? cn : cs * 0.25); }`;
const FS_DOFBLUR = HEAD + `uniform int u_taps; uniform float u_rad;
void main(){
  vec4 c = texture(u_src, v); float cc = c.a; vec3 acc = c.rgb; float tot = 1.0; float near = max(-cc, 0.0);
  for (int i = 0; i < 64; i++) { if (i >= u_taps) break;
    float fi = float(i) + 0.5; float r = sqrt(fi / float(u_taps)) * u_rad; float an = fi * 2.39996323;
    vec4 s = texture(u_src, v + vec2(cos(an), sin(an)) * r * u_texel); float sc = abs(s.a) * u_rad;
    if (s.a > cc) sc = min(sc, abs(cc) * u_rad * 2.0);   /* 더 먼 픽셀은 가운데 흐림 반경까지만 — 또렷한 앞 물체 위로 배경이 번지지 않음 */
    float m = smoothstep(r - 0.5, r + 0.5, sc);
    acc += mix(acc / tot, s.rgb, m); tot += 1.0;
    if (s.a < 0.0) near = max(near, -s.a * m); }
  o = vec4(acc / tot, near); }`;
const FS_PRE = HEAD + DOF_GLSL + `uniform vec3 u_th; /* 문턱 · 무릎 · 최대 */
void main(){ vec3 c = min(dofMix(v, texture(u_src, v).rgb), vec3(u_th.z)); float br = max(c.r, max(c.g, c.b));
  float sf = clamp(br - u_th.x + u_th.y, 0.0, 2.0 * u_th.y); sf = sf * sf / (4.0 * u_th.y + 1e-4);
  c *= max(br - u_th.x, sf) / max(br, 1e-4); o = vec4(max(c, 0.0), 1.0); }`;
const FS_BH = HEAD + `void main(){ float t = u_texel.x * 2.0; vec3 c =
  texture(u_src, v - vec2(t * 4.0, 0.0)).rgb * 0.01621622 + texture(u_src, v - vec2(t * 3.0, 0.0)).rgb * 0.05405405 + texture(u_src, v - vec2(t * 2.0, 0.0)).rgb * 0.12162162 +
  texture(u_src, v - vec2(t, 0.0)).rgb * 0.19459459 + texture(u_src, v).rgb * 0.22702703 + texture(u_src, v + vec2(t, 0.0)).rgb * 0.19459459 +
  texture(u_src, v + vec2(t * 2.0, 0.0)).rgb * 0.12162162 + texture(u_src, v + vec2(t * 3.0, 0.0)).rgb * 0.05405405 + texture(u_src, v + vec2(t * 4.0, 0.0)).rgb * 0.01621622;
  o = vec4(c, 1.0); }`;
const FS_BV = HEAD + `void main(){ float t = u_texel.y; vec3 c =
  texture(u_src, v - vec2(0.0, t * 3.23076923)).rgb * 0.07027027 + texture(u_src, v - vec2(0.0, t * 1.38461538)).rgb * 0.31621622 + texture(u_src, v).rgb * 0.22702703 +
  texture(u_src, v + vec2(0.0, t * 1.38461538)).rgb * 0.31621622 + texture(u_src, v + vec2(0.0, t * 3.23076923)).rgb * 0.07027027; o = vec4(c, 1.0); }`;
const FS_UP = HEAD + `uniform sampler2D u_low; uniform float u_scatter;
void main(){ o = vec4(mix(texture(u_src, v).rgb, texture(u_low, v).rgb, u_scatter), 1.0); }`;
const FS_UBER = HEAD + DOF_GLSL + `uniform sampler2D u_bloom; uniform highp sampler3D u_lut; uniform vec4 u_bl; uniform vec4 u_vig1; uniform vec4 u_vig2; uniform float u_exp; uniform float u_lutN; uniform int u_hasBloom; uniform float u_max;
vec3 logC(vec3 x){ return mix(5.301883 * x + 0.092819, 0.244161 * (log(5.555556 * x + 0.047996) / log(10.0)) + 0.386036, step(0.011361, x)); }
void main(){
  vec3 c = min(dofMix(v, texture(u_src, v).rgb), vec3(u_max));
  if (u_hasBloom == 1) c += texture(u_bloom, v).rgb * u_bl.x * u_bl.yzw;
  if (u_vig2.z > 0.0) { vec2 d = abs(v - u_vig2.xy) * u_vig2.z; d.x *= u_vig1.w; float vf = pow(clamp(1.0 - dot(d, d), 0.0, 1.0), u_vig2.w); c *= mix(u_vig1.rgb, vec3(1.0), vf); }
  c *= u_exp;
  vec3 uvw = clamp(logC(max(c, 0.0)), 0.0, 1.0) * ((u_lutN - 1.0) / u_lutN) + 0.5 / u_lutN;
  o = vec4(texture(u_lut, uvw).rgb, 1.0);
}`;

function compile(gl, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('후처리 셰이더: ' + gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}

/* 색 등급 LUT 텍스처(3D RGBA8 · sRGB 값) — 부동소수 타깃이 없어도 씀(예전 한 셰이더 경로도 같은 LUT) */
export function createGradingLut(gl, N = 32) {
  let tex = null, key = '';
  return { N, get tex() { return tex; }, ensure(post) {
    const k = JSON.stringify(post || {}); if (tex && k === key) return tex; key = k;
    const data = bakeGradingLut(post || {}, N);
    if (!tex) { tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, tex); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, N, N, N);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, p, gl.LINEAR);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.CLAMP_TO_EDGE); }
    gl.bindTexture(gl.TEXTURE_3D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return tex; } };
}

export function createPostFX(gl, opt = {}) {
  const ext = gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  const api = { ok: !!ext, samples: 0, W: 0, H: 0, stats: { bloomMips: 0 } };
  if (!ext) return api;
  const maxS = gl.getParameter(gl.MAX_SAMPLES) || 0; api.samples = Math.min(opt.samples ?? 4, maxS); api.maxSamples = maxS;
  const P = { pre: compile(gl, FS_PRE), bh: compile(gl, FS_BH), bv: compile(gl, FS_BV), up: compile(gl, FS_UP), uber: compile(gl, FS_UBER), dd: compile(gl, FS_DOFDOWN), db: compile(gl, FS_DOFBLUR) };
  api.stats.dof = 0;
  const vao = gl.createVertexArray();
  const tex2 = (w, h, fmt = gl.RGBA16F, filter = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const fbOf = (color, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); return f; };
  let T = null;   /* 크기마다 만드는 타깃 묶음 */
  function free() { if (!T) return; for (const t of T.texs) gl.deleteTexture(t); for (const f of T.fbs) gl.deleteFramebuffer(f); for (const r of T.rbs) gl.deleteRenderbuffer(r); T = null; }
  /* 장면 타깃 준비 → 그릴 FBO 를 돌려줌(MSAA 면 렌더버퍼, 아니면 텍스처) */
  api.begin = (W, H) => {
    if (!T || T.W !== W || T.H !== H || T.S !== api.samples) {   /* 크기나 MSAA 수가 바뀌면 다시 만듦(품질 단계 · 동적 해상도) */
      free(); T = { W, H, S: api.samples, texs: [], fbs: [], rbs: [], mips: [] };
      T.color = tex2(W, H); T.depth = tex2(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST); T.texs.push(T.color, T.depth);
      T.resolve = fbOf(T.color, T.depth); T.fbs.push(T.resolve);
      T.opaque = tex2(W, H); T.opDepth = tex2(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST); T.texs.push(T.opaque, T.opDepth); T.opFb = fbOf(T.opaque, T.opDepth); T.fbs.push(T.opFb);
      if (api.samples > 1) {
        const rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, api.samples, gl.RGBA16F, W, H);
        const rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, api.samples, gl.DEPTH_COMPONENT24, W, H);
        T.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
        T.rbs.push(rc, rd); T.fbs.push(T.ms);
      }
      /* 블룸 피라미드(절반 해상도부터) */
      let w = W >> 1, h = H >> 1; const it = Math.floor(Math.log2(Math.max(w, h)) - 1);
      T.mipCount = Math.max(1, Math.min(it, 16));
      for (let i = 0; i < T.mipCount; i++) { const d = tex2(Math.max(1, w), Math.max(1, h)), u = tex2(Math.max(1, w), Math.max(1, h)); T.texs.push(d, u); const m = { w: Math.max(1, w), h: Math.max(1, h), down: d, up: u, fbDown: fbOf(d), fbUp: fbOf(u) }; T.fbs.push(m.fbDown, m.fbUp); T.mips.push(m); w >>= 1; h >>= 1; }
      /* DOF: 절반 해상도 두 장(줄이기 · 흐림) */
      const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1); T.dofA = tex2(hw, hh); T.dofB = tex2(hw, hh); T.texs.push(T.dofA, T.dofB);
      T.dofFbA = fbOf(T.dofA); T.dofFbB = fbOf(T.dofB); T.fbs.push(T.dofFbA, T.dofFbB); T.hw = hw; T.hh = hh;
      api.W = W; api.H = H;
    }
    api.target = T.ms || T.resolve;
    gl.bindFramebuffer(gl.FRAMEBUFFER, api.target);
    return api.target;
  };
  /* 불투명까지 그린 장면 → 색 · 깊이 사본(물 셰이더가 읽음 = URP _CameraOpaqueTexture · _CameraDepthTexture) */
  api.copyOpaque = () => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, api.target); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.opFb);
    gl.blitFramebuffer(0, 0, T.W, T.H, 0, 0, T.W, T.H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, api.target);
    return { color: T.opaque, depth: T.opDepth };
  };
  const draw = (prog, fb, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.useProgram(prog.p); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const bind = (unit, t, prog, name, target = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); gl.uniform1i(prog.u[name], unit); };
  const LUT = opt.lut || createGradingLut(gl); api.lut = LUT;
  /* DOF 유니폼(합성 셰이더 둘이 같이 씀) — D = { mode, focus, range, near, far, nearT, farT, radHalf } */
  function dofUniforms(prog, D) {
    const u = prog.u; gl.uniform1i(u.u_dofOn, D ? 1 : 0); if (!D) return;
    bind(3, T.dofB, prog, 'u_dofTex'); bind(4, T.depth, prog, 'u_depth');
    gl.uniform4f(u.u_dofA, D.mode === 'gaussian' ? 1 : 2, D.focus, D.range, D.radHalf); gl.uniform4f(u.u_dofB, D.near, D.far, D.nearT, D.farT); gl.uniform3f(u.u_dofZ, D.zp[0], D.zp[1], D.zp[2]);
  }
  /* 장면 → 화면(기본 프레임버퍼). post = map.env.post · dof = map_gl 이 정리한 피사계 심도 값(없으면 끔) */
  api.finish = (post = {}, outW, outH, dof = null) => {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    const D = dof && api.dof !== false && dof.radHalf > 0.25 ? dof : null;
    if (T.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.resolve); gl.blitFramebuffer(0, 0, T.W, T.H, 0, 0, T.W, T.H, gl.COLOR_BUFFER_BIT | (D ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); }
    api.stats.dof = 0;
    if (D) {
      /* ① 절반으로 줄이며 CoC ② 원판 흐림 */
      gl.useProgram(P.dd.p); bind(0, T.color, P.dd, 'u_src'); gl.uniform2f(P.dd.u.u_texel, 1 / T.W, 1 / T.H); dofUniforms(P.dd, D); gl.uniform1i(P.dd.u.u_dofOn, 1);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null);   /* 줄이기 패스는 흐림 결과를 안 읽음(되먹임 방지) */
      draw(P.dd, T.dofFbA, T.hw, T.hh);
      gl.useProgram(P.db.p); bind(0, T.dofA, P.db, 'u_src'); gl.uniform2f(P.db.u.u_texel, 1 / T.hw, 1 / T.hh); gl.uniform1i(P.db.u.u_taps, D.taps || 24); gl.uniform1f(P.db.u.u_rad, D.radHalf);
      draw(P.db, T.dofFbB, T.hw, T.hh); api.stats.dof = D.taps || 24;
    }
    if (api.mark) api.mark('resolveDof');
    const bl = post.bloom; const useBloom = bl && bl.intensity > 0 && api.bloom !== false;
    if (useBloom) {
      const mc = Math.max(1, Math.min(T.mipCount, bl.maxIterations || 6)); api.stats.bloomMips = mc;
      const th = g2l(bl.threshold ?? 0.9);
      gl.useProgram(P.pre.p); gl.uniform3f(P.pre.u.u_th, th, th * 0.5, api.ldr ? 1 : (bl.clamp || 65472)); bind(0, T.color, P.pre, 'u_src'); gl.uniform2f(P.pre.u.u_texel, 1 / T.W, 1 / T.H); dofUniforms(P.pre, D);
      draw(P.pre, T.mips[0].fbDown, T.mips[0].w, T.mips[0].h);
      for (let i = 1; i < mc; i++) {
        const a = T.mips[i - 1], b = T.mips[i];
        gl.useProgram(P.bh.p); bind(0, a.down, P.bh, 'u_src'); gl.uniform2f(P.bh.u.u_texel, 1 / a.w, 1 / a.h); draw(P.bh, b.fbUp, b.w, b.h);
        gl.useProgram(P.bv.p); bind(0, b.up, P.bv, 'u_src'); gl.uniform2f(P.bv.u.u_texel, 1 / b.w, 1 / b.h); draw(P.bv, b.fbDown, b.w, b.h);
      }
      const scatter = 0.05 + 0.9 * (bl.scatter ?? 0.7);
      for (let i = mc - 2; i >= 0; i--) {
        const low = i === mc - 2 ? T.mips[i + 1].down : T.mips[i + 1].up, m = T.mips[i];
        gl.useProgram(P.up.p); bind(0, m.down, P.up, 'u_src'); bind(1, low, P.up, 'u_low'); gl.uniform1f(P.up.u.u_scatter, scatter); draw(P.up, m.fbUp, m.w, m.h);
      }
      api.bloomTex = mc > 1 ? T.mips[0].up : T.mips[0].down;
    }
    if (api.mark) api.mark('bloom');
    const lut = LUT.ensure(post);
    const U = P.uber; gl.useProgram(U.p);
    bind(0, T.color, U, 'u_src'); if (useBloom) bind(1, api.bloomTex, U, 'u_bloom'); bind(2, lut, U, 'u_lut', gl.TEXTURE_3D);
    dofUniforms(U, D);
    gl.uniform1i(U.u.u_hasBloom, useBloom ? 1 : 0); gl.uniform1f(U.u.u_max, api.ldr ? 1 : 65504);   /* ldr = 원작 카메라 HDR 꺼짐 가정 시험용(장면 값을 1 로 자름) */
    const tint = (bl && bl.tint) || [1, 1, 1]; const tl = tint.map(g2l); const ty = dot(tl, REC709_Y) || 1;
    gl.uniform4f(U.u.u_bl, useBloom ? bl.intensity : 0, tl[0] / ty, tl[1] / ty, tl[2] / ty);
    const vg = post.vignette;
    if (vg && vg.intensity > 0) { gl.uniform4f(U.u.u_vig1, vg.color[0], vg.color[1], vg.color[2], vg.rounded ? outW / outH : 1); gl.uniform4f(U.u.u_vig2, vg.center[0], vg.center[1], vg.intensity * 3, vg.smoothness * 5); }
    else gl.uniform4f(U.u.u_vig2, 0.5, 0.5, 0, 1);
    gl.uniform1f(U.u.u_exp, Math.pow(2, post.exposure || 0) * (api.exposure ?? 1)); gl.uniform1f(U.u.u_lutN, LUT.N);
    draw(U, null, outW, outH);
    gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
  };
  api.free = free;
  return api;
}
