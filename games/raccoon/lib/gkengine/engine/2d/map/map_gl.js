// engine/2d/map — 맵 렌더러 (WebGL2)
// 그리는 것: 원작 메시(정적 배칭 묶음 · 인스턴스) · 지형(높이 격자 + 레이어 4장 섞기) · 스프라이트(빌보드) · 타일 층 · 그림 층 · 해 그림자 · 안개 · 충돌 격자 덮개.
// 원작 셰이더(SUPERCAT/Environment/lit · lit_leaf · bg_grass · texture · transparent · PropSpriteLit)를 '종류(kind)'로 받아
// 같은 계산을 한다: 반사광 = 알베도 × (주변광 3색(하늘·적도·땅) + 해 색 × N·L × 그림자). 색은 선형 공간에서 계산 후 감마.
// 캐릭터 · 이펙트와 섞기: R.render(..., { extra }) — 불투명 그리기 뒤 · 반투명 앞에 extra(gl, ctx) 를 부른다(같은 깊이 버퍼).
//   ctx = { vp, cam, project(x,y,z) → [sx, sy, depth], fbo(지금 그리는 타깃), linear(타깃이 선형 HDR 인가), W, H(px), dpr, winDepth(x,y,z) → 0~1 깊이 버퍼 값 }.
//   캐릭터 · 이펙트를 실제로 붙이는 쪽은 map_actors.js(아바타 배치 렌더러를 이 GL 에 끼워 씀).
// 후처리: 기본 'urp'(map_post.js — HDR 장면 → 블룸 · 비네트 · 노출 · 색 등급 LUT · ACES, 원작 Volume 값 그대로). 부동소수 타깃이 안 되면 'inline'(예전 한 셰이더 근사).
// 물(kind 'water' = 원작 bg_water_dungeon): 불투명까지 그린 장면 색 · 깊이 사본을 읽어 깊이 차로 얕은/깊은 색 · 거품 · 반짝임.
// 화면 밖 걸러내기: 물체를 chunk(기본 24m) 칸으로 나눠 묶음마다 경계 상자 → 카메라 · 그림자 시야 밖 묶음은 안 그림.
// 점광원(2026-12-07 HD-2D): map.lights(편집기로 놓는 가로등 · 횃불 · 창문 빛) + 원작 env.lights 의 kind 'point'(원작 lit 셰이더도 추가 광원을 씀 — 셰이더 조각 확인).
//   감쇠 = 원작 URP 와 같음: (1/d²) × (1 − (d²/r²)²)² · N·L. 프레임마다 CPU 에서 시야 밖 광원을 버리고 카메라 초점에 가까운 순서로 상한(R.maxLights, 기본 16 · 셰이더 최대 16)까지.
//   묶음(24m 칸)마다 경계 상자와 닿는 광원만 비트 마스크로 넘김 → 화소마다 실제로 도는 광원은 몇 개뿐. 깜빡임(flicker) · 빛 번짐 판(glow, 블룸이 받음)은 CPU · 별도 패스.
// 피사계 심도: map.env.post.dof(원작 Volume 값 · 또는 'focus' 틸트시프트) → map_post. 초점은 R.render(…, { focus: [x,y,z] }) 또는 extra 가 ctx.focus 로 알려 준 점(주인공)을 부드럽게 따라감.
import { objectMatrix, rleDecode } from './map_format.js';
import { mul } from './map_camera.js';
import { createPostFX, createGradingLut } from './map_post.js';

const KIND = { lit: 0, unlit: 1, leaf: 2, grass: 3, terrain: 4, alpha: 5, sprite: 6, flag: 7, tile: 8, overlay: 9, spriteLut: 10, water: 11 };

const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv; layout(location=3) in vec4 a_col;
layout(location=4) in vec4 a_m0; layout(location=5) in vec4 a_m1; layout(location=6) in vec4 a_m2; layout(location=7) in vec4 a_m3;
uniform mat4 u_vp; uniform mat4 u_light; uniform float u_time; uniform int u_kind; uniform vec2 u_wave;
out vec3 v_wp; out vec3 v_n; out vec2 v_uv; out vec4 v_col; out vec4 v_ls;
void main(){
  mat4 M = mat4(a_m0, a_m1, a_m2, a_m3);
  vec4 wp = M * vec4(a_pos, 1.0);
  if (u_kind == 2 || u_kind == 3 || u_kind == 7) { float h = max(a_pos.y, 0.0); float s = sin(u_time * (u_wave.y * 3.0 + 0.5) + wp.x * 0.7 + wp.z * 0.5); wp.x += s * u_wave.x * h; wp.z += s * u_wave.x * 0.5 * h; }
  v_wp = wp.xyz; v_n = mat3(M) * a_nrm; v_uv = a_uv; v_col = a_col; v_ls = u_light * wp;
  gl_Position = u_vp * wp;
}`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
in vec3 v_wp; in vec3 v_n; in vec2 v_uv; in vec4 v_col; in vec4 v_ls;
uniform int u_kind; uniform sampler2D u_tex; uniform int u_hasTex; uniform vec4 u_color; uniform vec4 u_st; uniform float u_cutoff; uniform vec3 u_tint; uniform vec3 u_emis;
uniform vec3 u_sunDir; uniform vec3 u_sunCol; uniform vec3 u_sky; uniform vec3 u_eq; uniform vec3 u_gr; uniform float u_exposure;
uniform vec4 u_fog; uniform vec3 u_fogCol; uniform vec3 u_eye;
uniform sampler2DShadow u_shadow; uniform int u_useShadow; uniform float u_shadowStr;
uniform sampler2D u_ctl; uniform sampler2D u_l0; uniform sampler2D u_l1; uniform sampler2D u_l2; uniform sampler2D u_l3; uniform vec4 u_ltile; uniform vec2 u_tsize;
uniform vec3 u_leafTop; uniform vec3 u_leafBot; uniform sampler2D u_lut; uniform vec4 u_post; uniform vec4 u_vig; uniform vec4 u_vig2; uniform vec2 u_res;
uniform int u_postPass; uniform highp sampler3D u_glut; uniform float u_glutN; uniform vec3 u_sh0; uniform vec3 u_sh1; uniform vec3 u_sh2; uniform int u_useSH; uniform sampler2D u_opq; uniform highp sampler2D u_odep; uniform vec3 u_camF; uniform vec3 u_zp;
uniform vec4 u_w0; uniform vec4 u_w1; uniform vec4 u_w2; uniform vec4 u_w3; uniform vec3 u_w4; uniform vec3 u_w5; uniform float u_time;
uniform int u_tileN; uniform vec4 u_plA[16]; uniform vec4 u_plB[16]; uniform int u_plN; uniform int u_plMask;   /* 점광원: 위치 + 1/반경² · 선형 색 × 세기 · 개수 · 이 묶음에 닿는 것 */
uniform vec4 u_plC[16]; uniform vec4 u_plS[16]; uniform highp sampler2DShadow u_psm; uniform vec2 u_psmN;   /* (12-08) 스포트: 방향 + cos(바깥) (−2 = 점광원) · 그림자: 칸(−1 = 없음) · 반경 · 세기 · cos(안쪽) · 그림자 지도(면 크기 px · 줄 수) */
out vec4 o;
/* 점광원 그림자(12-08): 빛마다 큐브 6면을 한 장(가로 6면 × 세로 빛 칸)에 그린 깊이 지도. 면 축 = 아래 표(맵 쪽 JS 와 같음) */
const vec3 FF[6] = vec3[6](vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0), vec3(0,0,1), vec3(0,0,-1));
const vec3 FR[6] = vec3[6](vec3(0,0,-1), vec3(0,0,1), vec3(1,0,0), vec3(1,0,0), vec3(1,0,0), vec3(-1,0,0));
const vec3 FU[6] = vec3[6](vec3(0,1,0), vec3(0,1,0), vec3(0,0,-1), vec3(0,0,1), vec3(0,1,0), vec3(0,1,0));
float pshadow(int i, vec3 d, vec3 n){
  float dl = length(d); d += n * (0.02 + dl * 0.015);   /* 법선 쪽으로 조금 밀어 자기 그림자 줄무늬를 막음(먼 곳일수록 한 텍셀이 큼) */
  vec3 a = abs(d); int fc = (a.x >= a.y && a.x >= a.z) ? (d.x > 0.0 ? 0 : 1) : (a.y >= a.z ? (d.y > 0.0 ? 2 : 3) : (d.z > 0.0 ? 4 : 5));
  float ma = dot(d, FF[fc]); vec2 uv = vec2(dot(d, FR[fc]), dot(d, FU[fc])) / ma;
  float fa = u_plS[i].y, nn = 0.05; float z = ((fa + nn) / (fa - nn) - 2.0 * fa * nn / ((fa - nn) * ma)) * 0.5 + 0.5;
  float N = u_psmN.x; vec2 lim = vec2(1.0 - 2.0 / N); uv = clamp(uv, -lim, lim) * 0.5 + 0.5;   /* 옆 면으로 번지지 않게 면 안쪽 2텍셀까지 */
  vec2 cell = vec2(1.0 / 6.0, 1.0 / u_psmN.y); vec2 p = (vec2(float(fc), u_plS[i].x) + uv) * cell; vec2 tx = cell / N;
  float s = texture(u_psm, vec3(p + vec2(-0.5, -0.5) * tx, z - 0.0004)) + texture(u_psm, vec3(p + vec2(0.5, -0.5) * tx, z - 0.0004))
          + texture(u_psm, vec3(p + vec2(-0.5, 0.5) * tx, z - 0.0004)) + texture(u_psm, vec3(p + vec2(0.5, 0.5) * tx, z - 0.0004));
  return mix(1.0, s * 0.25, u_plS[i].z); }
/* 원작 URP 추가 광원 감쇠(셰이더 조각 그대로): 1/max(d², 6.1e-5) × saturate(1 − (d²/r²)²)² × N·L  · (12-08) × 스포트 원뿔 × 그림자 */
vec3 pointLights(vec3 n){
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 16; i++) { if (i >= u_plN) break; if (((u_plMask >> i) & 1) == 0) continue;
    vec3 L = u_plA[i].xyz - v_wp; float d2 = dot(L, L); float f = d2 * u_plA[i].w; if (f >= 1.0) continue;
    float s = 1.0 - f * f; float at = s * s / max(d2, 6.1e-5); vec3 Ln = L * inversesqrt(max(d2, 1e-8));
    float sp = 1.0; if (u_plC[i].w > -1.5) { sp = smoothstep(u_plC[i].w, u_plS[i].w, dot(-Ln, u_plC[i].xyz)); if (sp <= 0.0) continue; }
    float ndl = max(dot(n, Ln), 0.0); if (ndl <= 0.0) continue;
    if (u_plS[i].x >= 0.0) sp *= pshadow(i, -L, n);
    acc += u_plB[i].rgb * at * ndl * sp; }
  return acc; }
vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
float shadowAt(){
  if (u_useShadow == 0) return 1.0;
  vec3 p = v_ls.xyz / v_ls.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float s = 0.0; vec2 ts = 1.0 / vec2(textureSize(u_shadow, 0));
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(u_shadow, vec3(p.xy + vec2(x, y) * ts, p.z - 0.0015));
  return mix(1.0, s / 9.0, u_shadowStr);
}
/* 원작 물 셰이더의 보로노이(격자 9칸 · 칸마다 sin 해시 점 · 가장 가까운 거리) */
float vor(vec2 p, float ang){ vec2 g = floor(p), f = fract(p); float m = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 l = vec2(float(x), float(y)); vec2 c = g + l;
    vec2 r = fract(sin(vec2(dot(c, vec2(47.63, 89.98)), dot(c, vec2(15.27, 99.41))))) * ang; vec2 q = l + vec2(sin(r.x), cos(r.y)) * 0.5 + 0.5 - f; m = min(m, length(q)); }
  return m; }
vec3 water(){
  vec2 suv = gl_FragCoord.xy / u_res;
  float fz = dot(v_wp - u_eye, u_camF);
  float d = texture(u_odep, suv).r * 2.0 - 1.0;
  float sz = u_zp.z > 0.5 ? (d - u_zp.y) / u_zp.x : u_zp.y / (d - u_zp.x);
  float diff = sz - fz;
  vec4 wc = mix(u_w0, u_w1, clamp(diff / u_w2.x, 0.0, 1.0));
  vec3 col = mix(texture(u_opq, suv).rgb, wc.rgb, wc.a);
  float f = min(abs(diff / u_w2.y), 1.0);
  vec2 fu = floor((v_wp.xz * u_w2.z + u_time * u_w2.w) * 32.0 + 0.5) / 32.0;
  vec3 foam = step(vec3(f), texture(u_tex, fu).rgb) * u_w4;
  float a = 1.0 - vor(v_wp.xz * u_w3.z, u_time * u_w3.x); a = clamp((a - u_w3.y) / (1.0 - u_w3.y), 0.0, 1.0); a = a * a * (3.0 - 2.0 * a);
  float b = vor((v_wp.xz * 2.0 + u_w3.w * u_time) * 0.15, 58.0);
  return col + foam + a * b * b * b * b * b * u_w5;
}
void main(){
  vec4 base;
  if (u_kind == 11) { vec3 wc = water(); o = u_postPass == 1 ? vec4(wc, 1.0) : vec4(pow(wc / (1.0 + wc), vec3(1.0 / 2.2)), 1.0); return; }
  if (u_kind == 4) {
    vec2 w = v_uv * u_tsize; vec4 c = texture(u_ctl, v_uv);
    vec3 a = texture(u_l0, w / u_ltile.x).rgb * c.r + texture(u_l1, w / u_ltile.y).rgb * c.g + texture(u_l2, w / u_ltile.z).rgb * c.b + texture(u_l3, w / u_ltile.w).rgb * c.a;
    base = vec4(a / max(c.r + c.g + c.b + c.a, 0.001), 1.0);
  } else {
    base = u_hasTex == 1 ? texture(u_tex, v_uv * u_st.xy + u_st.zw) : vec4(1.0);
    if (u_kind == 10) { float lw = float(textureSize(u_lut, 0).x); vec4 lc = texture(u_lut, vec2((floor(base.r * 255.0 + 0.5) + 0.5) / lw, 0.5)); base = vec4(lc.rgb, base.a * lc.a); }   /* LUT 0번 = 투명(원작 표 값) */
  }
  float alpha = base.a * u_color.a * v_col.a;
  if (u_cutoff >= 0.0 && alpha < u_cutoff) discard;
  vec3 alb = lin(base.rgb) * lin(u_color.rgb) * (u_kind == 10 ? vec3(1.0) : lin(v_col.rgb));   /* 원작 캐릭터 스프라이트 셰이더는 정점 색을 색조가 아닌 값으로 씀(Body 색 = 0,0,0) */
  if (u_kind == 1 || u_kind == 3) alb *= lin(u_tint);
  if (u_kind == 2) alb *= mix(vec3(1.0), lin(u_leafTop) * 3.0, 0.11);
  vec3 col;
  if (u_kind == 8 || u_kind == 9) { col = lin(base.rgb) * lin(u_color.rgb) * lin(v_col.rgb); if (u_kind == 8 && u_plN > 0) col += col * pointLights(normalize(v_n)); }
  else {
    vec3 n = normalize(v_n); if (!gl_FrontFacing && u_tileN == 0) n = -n;   /* 타일 층은 정점 법선 그대로(감기는 방향이 유니티 메시와 반대) */
    if (u_kind == 6 || u_kind == 10 || u_kind == 3) n = vec3(0.0, 1.0, 0.0);   /* 스프라이트 · 풀(원작 bg_grass 는 위 법선) */
    float ndl = max(dot(n, -u_sunDir), 0.0);
    vec3 amb = u_useSH == 1 ? max(u_sh0 + u_sh1 * n.y + u_sh2 * n.y * n.y, 0.0) : (n.y > 0.0 ? mix(u_eq, u_sky, n.y) : mix(u_eq, u_gr, -n.y));   /* 원작 lit = 유니티 SH 주변광(L2) — 3색 기울기를 SH 로 투영한 값 */
    float sh = shadowAt();
    col = (u_kind == 1) ? alb * (u_sky * 0.85) : alb * (amb + u_sunCol * ndl * sh);
    if (u_plN > 0) col += alb * pointLights(n);
    /* 원작 transparent(가짜 그림자 판)는 _EmissionColor 를 쓰지 않음(셰이더 조각 확인) → 검은색 × 알파 = 어둡게만 */
    col *= u_exposure;
  }
  if (u_fog.x > 0.5) { float d = length(v_wp - u_eye); float f = clamp((d - u_fog.y) / (u_fog.z - u_fog.y), 0.0, 1.0); col = mix(col, lin(u_fogCol), f); }
  /* 후처리(원작 URP Volume 값): 노출(EV) → 대비 · 채도 → 톤매핑(ACES) → 비네트 */
  if (u_postPass == 1) { o = vec4(col, (u_kind == 5 || u_kind == 9) ? alpha : 1.0); return; }
  /* 화면에 바로(부동소수 타깃 없음): URP 순서대로 비네트 → 노출 → 색 등급 LUT(map_post.js 가 구운 것, sRGB 값) */
  if (u_kind != 9) {
    if (u_vig.w > 0.0) { vec2 uv = gl_FragCoord.xy / u_res; vec2 d = abs(uv - u_vig2.xy) * u_vig.w * 3.0; d.x *= u_vig2.w; float vf = pow(clamp(1.0 - dot(d, d), 0.0, 1.0), u_vig2.z * 5.0); col *= mix(u_vig.rgb, vec3(1.0), vf); }
    col *= exp2(u_post.x);
    vec3 lc = mix(5.301883 * col + 0.092819, 0.244161 * (log(5.555556 * max(col, 0.0) + 0.047996) / log(10.0)) + 0.386036, step(0.011361, col));
    o = vec4(texture(u_glut, clamp(lc, 0.0, 1.0) * ((u_glutN - 1.0) / u_glutN) + 0.5 / u_glutN).rgb, (u_kind == 5) ? alpha : 1.0); return;
  }
  o = vec4(pow(col, vec3(1.0 / 2.2)), (u_kind == 5 || u_kind == 9) ? alpha : 1.0);
}`;
const VS_D = `#version 300 es
layout(location=0) in vec3 a_pos; layout(location=2) in vec2 a_uv;
layout(location=4) in vec4 a_m0; layout(location=5) in vec4 a_m1; layout(location=6) in vec4 a_m2; layout(location=7) in vec4 a_m3;
uniform mat4 u_light; out vec2 v_uv;
void main(){ v_uv = a_uv; gl_Position = u_light * mat4(a_m0, a_m1, a_m2, a_m3) * vec4(a_pos, 1.0); }`;
const FS_D = `#version 300 es
precision mediump float; in vec2 v_uv; uniform sampler2D u_tex; uniform int u_hasTex; uniform float u_cutoff; uniform vec4 u_st; out vec4 o;
void main(){ if (u_cutoff >= 0.0 && u_hasTex == 1 && texture(u_tex, v_uv * u_st.xy + u_st.zw).a < u_cutoff) discard; o = vec4(1.0); }`;

/* 빛 번짐 판(가로등 알 · 창문 · 횃불): 카메라를 보는 사각형 · 가운데가 밝은 부드러운 원/사각 · 더하기 섞기(HDR 값 → 블룸이 번지게) */
const VS_G = `#version 300 es
layout(location=0) in vec2 a; uniform mat4 u_vp; uniform vec3 u_c; uniform vec3 u_r; uniform vec3 u_u; uniform vec2 u_sz; out vec2 v;
void main(){ v = a; gl_Position = u_vp * vec4(u_c + u_r * a.x * u_sz.x + u_u * a.y * u_sz.y, 1.0); }`;
const FS_G = `#version 300 es
precision highp float; in vec2 v; uniform vec3 u_col; uniform int u_rect; uniform int u_lin; out vec4 o;
void main(){ float k; if (u_rect == 1) { vec2 d = max(abs(v) - 0.55, 0.0) / 0.45; k = 1.0 - clamp(length(d), 0.0, 1.0); k = k * k; }
  else { float r = length(v); if (r > 1.0) discard; k = 1.0 - r; k = k * k * k; }
  vec3 c = u_col * k; o = vec4(u_lin == 1 ? c : c / (1.0 + c), 0.0); }`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('셰이더: ' + gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('링크: ' + gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); const nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, nm); }   /* 배열 유니폼은 이름[0] 으로 옴 */
  return { p, u };
}
const lin3 = (c) => c ? [c[0], c[1], c[2]].map((v) => Math.pow(Math.max(v, 0), 2.2)) : [0, 0, 0];
// 3색 주변광(하늘 · 적도 · 땅, 세로 기울기) → 유니티처럼 L2 구면 조화(SH)로 투영 · 코사인 감싸기 → 법선 y 의 2차식 계수 [상수, y, y²] (색마다)
// 기울기 모양: 위 반구 = 적도→하늘 선형, 아래 반구 = 적도→땅 선형 [추정 — 유니티 Gradient 주변광]
export function ambientSH(sky, eq, gr) {
  const N = 400, out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let c = 0; c < 3; c++) {
    let l0 = 0, l1 = 0, l2 = 0;
    for (let i = 0; i < N; i++) { const y = -1 + (i + 0.5) * 2 / N; const L = y >= 0 ? eq[c] + (sky[c] - eq[c]) * y : eq[c] + (gr[c] - eq[c]) * -y; const w = 2 * Math.PI * 2 / N;
      l0 += L * 0.282095 * w; l1 += L * 0.488603 * y * w; l2 += L * 0.315392 * (3 * y * y - 1) * w; }
    /* E(y)/π = l0·Y00 + (2/3)·l1·Y10(y) + (1/4)·l2·Y20(y) */
    out[0][c] = l0 * 0.282095 - 0.25 * l2 * 0.315392; out[1][c] = (2 / 3) * l1 * 0.488603; out[2][c] = 0.25 * l2 * 0.315392 * 3;
  }
  return out;
}

export function createMapRenderer(canvas, opt = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: !!opt.preserve });
  if (!gl) throw new Error('WebGL2 없음');
  const P = compile(gl, VS, FS), PD = compile(gl, VS_D, FS_D), PG = compile(gl, VS_G, FS_G);
  const R = { gl, canvas, stats: { draws: 0, tris: 0, instances: 0 }, exposure: opt.exposure ?? 1.0, shadow: opt.shadow !== false, shadowSize: opt.shadowSize || 2048, time: 0, base: opt.base || '', ambLinear: opt.ambLinear ?? true, chunk: opt.chunk || 24, cull: opt.cull !== false };
  const LUT = createGradingLut(gl); const PF = opt.post === 'inline' ? { ok: false } : createPostFX(gl, { samples: opt.samples, lut: LUT });   /* 후처리 타깃(부동소수 안 되면 ok=false) */
  R.post = PF; R.postMode = PF.ok ? 'urp' : 'inline';
  /* HD-2D 겹(2026-12-07): 점광원 상한 · 끄기, 피사계 심도 끄기/덮어쓰기(R.dof = false | { … }), 흐림 탭 수(폰은 16 권장) */
  R.maxLights = opt.maxLights ?? 16; R.pointLights = opt.pointLights !== false; R.dof = opt.dof; R.dofTaps = opt.dofTaps || 24; R.dofFollow = opt.dofFollow ?? 4;
  R.lightStats = { total: 0, used: 0, culled: 0 };
  const gvao = gl.createVertexArray(); { gl.bindVertexArray(gvao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
  const texCache = new Map(); let white;
  const ident = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  // 텍스처 — 리스킨: map.skin[원래 경로] = 바꿀 경로(원작 구조 · UV 그대로 두고 그림만 교체)
  R.texture = (src, { repeat = true, nearest = false } = {}) => {
    if (!src) return null;
    const key = src + (nearest ? '#n' : '');
    if (texCache.has(key)) return texCache.get(key);
    const t = { tex: gl.createTexture(), ready: false, w: 1, h: 1, src };
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));
    const img = new Image(); img.crossOrigin = 'anonymous';
    t.promise = new Promise((res) => { img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR);   /* 도트 · LUT 는 가장 가까운 픽셀 */
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
      const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      t.ready = true; t.w = img.width; t.h = img.height; t.img = img; res(t); };
      img.onerror = () => { t.err = true; res(t); }; });
    img.src = src; texCache.set(key, t); return t;
  };
  /* (12-08) 이름 붙인 그림(캔버스 · 이미지 · ImageBitmap)을 텍스처로 — 재질 tex 에 그 이름('canvas:room' 등)을 쓰면 됨. 같은 이름으로 다시 부르면 내용만 바꿈 */
  R.setTexture = (key, src, { repeat = false, nearest = false, mip = true } = {}) => {
    let t = texCache.get(key); if (!t) { t = { tex: gl.createTexture(), ready: false, w: 1, h: 1, src: key }; t.promise = Promise.resolve(t); texCache.set(key, t); }
    gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
    const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    t.ready = true; t.w = src.width; t.h = src.height; return t; };
  white = { tex: gl.createTexture(), ready: true }; gl.bindTexture(gl.TEXTURE_2D, white.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

  // ---------- 장면 준비(맵 → GPU 묶음) ----------
  let S = null;   // { groups:[], sprites, tiles, overlay, bounds }
  const instBuf = gl.createBuffer();
  function meshGPU(map, id, pack) {
    const m = (pack ? pack.palette.meshes : map.palette.meshes)[id]; if (!m) return null;
    if (m._gpu) return m._gpu;
    const bin = pack ? pack._bin : map._bin; const base = m.off;
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bin, base, m.len), gl.STATIC_DRAW);
    const loc = { pos: 0, nrm: 1, uv0: 2, col: 3 };
    for (const [nm, l] of Object.entries(loc)) {
      const a = m.attr[nm];
      if (a) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, 0, a[0]); }
      else { gl.disableVertexAttribArray(l); if (nm === 'col') gl.vertexAttrib4f(3, 1, 1, 1, 1); if (nm === 'nrm') gl.vertexAttrib3f(1, 0, 1, 0); }
    }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    const IA = m.idx === 'u32' ? Uint32Array : Uint16Array;
    const subs = m.sub.map(([o, n]) => new IA(bin, base + o, n));
    gl.bindVertexArray(null);
    m._gpu = { hasCol: !!m.attr.col, hasNrm: !!m.attr.nrm, vao, vb, ib, subs, IA, type: m.idx === 'u32' ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, idxDirty: true };
    return m._gpu;
  }
  function matOf(map, id, pack) { return (pack ? pack.palette.mats : map.palette.mats)[id] || null; }
  const kindNo = (mt) => KIND[mt ? mt.kind : 'lit'] ?? 0;

  // 정적 배칭 조각(o.sub, o.m = null) → (메시, 머티리얼)마다 인덱스를 하나로 합침 → 그리기 수 = 묶음 수
  // 행렬 있는 물체 → (메시, 서브메시, 머티리얼)마다 인스턴스 묶음
  // 서브메시 경계 상자(정적 배칭 조각은 정점이 이미 월드 좌표) — 메시마다 한 번 계산해 둠
  function subBox(map, id, pack, si) {
    const m = (pack ? pack.palette.meshes : map.palette.meshes)[id]; m._sb = m._sb || [];
    if (m._sb[si]) return m._sb[si];
    const bin = pack ? pack._bin : map._bin; const a = m.attr.pos; const P = new Float32Array(bin, m.off + a[0], m.nv * 3); const I = meshGPU(map, id, pack).subs[si];
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < I.length; k++) { const v = I[k] * 3; for (let c = 0; c < 3; c++) { const x = P[v + c]; if (x < b[c]) b[c] = x; if (x > b[c + 3]) b[c + 3] = x; } }
    return (m._sb[si] = b);
  }
  // 로컬 경계 상자 × 행렬 → 월드 경계 상자
  function boxOf(pm, M) {
    const lo = pm.bmin || [-1, -1, -1], hi = pm.bmax || [1, 1, 1]; const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 8; k++) { const x = k & 1 ? hi[0] : lo[0], y = k & 2 ? hi[1] : lo[1], z = k & 4 ? hi[2] : lo[2];
      for (let c = 0; c < 3; c++) { const w = M[c] * x + M[4 + c] * y + M[8 + c] * z + M[12 + c]; if (w < b[c]) b[c] = w; if (w > b[c + 3]) b[c + 3] = w; } }
    return b;
  }
  const grow = (g, b) => { const a = g.box; for (let c = 0; c < 3; c++) { if (b[c] < a[c]) a[c] = b[c]; if (b[c + 3] > a[c + 3]) a[c + 3] = b[c + 3]; } };
  // 정적 배칭 조각(o.sub, o.m = null) → (메시, 머티리얼, 칸)마다 인덱스를 하나로 합침
  // 행렬 있는 물체 → (메시, 서브메시, 머티리얼, 칸)마다 인스턴스 묶음. 칸 = 경계 상자 가운데의 chunk 격자(화면 밖 걸러내기 단위)
  /* 빛을 막는 상자(점광원 그림자의 CPU 판정 · 게임 판정 층(sense)이 같은 상자를 씀) — 반투명 · 물 · 풀 · 그림자 끔은 뺌 */
  const castsBox = (mt, o) => mt.blend !== 'alpha' && mt.kind !== 'water' && mt.kind !== 'grass' && o.shadow !== 'off';
  let buildId = 0;
  R.build = (map, packs = {}) => {
    const groups = new Map(); const CH = R.chunk; const cbox = [];
    const gkey = (a) => a.join('|');
    const cellOf = (b) => R.cull ? Math.floor((b[0] + b[3]) / 2 / CH) + ',' + Math.floor((b[2] + b[5]) / 2 / CH) : '0';
    for (const o of map.objects) {
      if (o.hidden || o.kind !== 'mesh') continue;
      const pack = o.pack ? packs[o.pack] : null; if (o.pack && !pack) continue;
      const mg = meshGPU(map, o.mesh, pack); if (!mg) continue;
      const pm = (pack ? pack.palette.meshes : map.palette.meshes)[o.mesh];
      if (o.sub && !o.m) {
        for (let s = 0; s < o.sub[1]; s++) {
          const si = o.sub[0] + s, mid = o.mats[Math.min(s, o.mats.length - 1)], mt = matOf(map, mid, pack); if (!mt || mt.kind === 'fx' || mt.kind === 'decal' || mt.kind === 'sprite') continue;
          const bx = subBox(map, o.mesh, pack, si);
          const k = gkey(['B', o.pack || '', o.mesh, mid, mt.kind === 'terrain' ? '0' : cellOf(bx), o.shadow || '']); let g = groups.get(k);
          if (!g) { g = { batch: true, mg, mat: mt, pack, parts: [], inst: [ident], box: bx.slice(), shadow: o.shadow }; groups.set(k, g); } else grow(g, bx);
          if (castsBox(mt, o)) cbox.push(bx);
          g.parts.push(mg.subs[si]);
        }
      } else {
        const M = objectMatrix(o); const bx = boxOf(pm, M); const cell = cellOf(bx);
        for (let s = 0; s < mg.subs.length; s++) {
          const mid = o.mats[Math.min(s, o.mats.length - 1)], mt = matOf(map, mid, pack); if (!mt || mt.kind === 'fx' || mt.kind === 'decal') continue;
          const k = gkey(['I', o.pack || '', o.mesh, s, mid, mt.kind === 'terrain' ? '0' : cell, o.shadow || '']); let g = groups.get(k);
          if (!g) { g = { batch: false, mg, sub: s, mat: mt, pack, inst: [], objs: [], box: bx.slice(), shadow: o.shadow }; groups.set(k, g); } else grow(g, bx);
          g.inst.push(M); g.objs.push(o);
          if (s === 0 && castsBox(mt, o)) cbox.push(bx);
        }
      }
    }
    for (const g of groups.values()) {
      if (g.batch) {
        let n = 0; for (const p of g.parts) n += p.length;
        const all = new g.mg.IA(n); let q = 0; for (const p of g.parts) { all.set(p, q); q += p.length; }
        g.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STATIC_DRAW); g.count = n;
      } else {
        g.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.mg.subs[g.sub], gl.STATIC_DRAW); g.count = g.mg.subs[g.sub].length;
      }
      const arr = new Float32Array(g.inst.length * 16); g.inst.forEach((m, i) => arr.set(m, i * 16));
      g.instData = arr; g.ninst = g.inst.length;
      g.ibuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, g.ibuf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      const mt = g.mat; g.kind = kindNo(mt); g.alpha = mt.blend === 'alpha'; g.water = mt.kind === 'water';
      g.ctr = [(g.box[0] + g.box[3]) / 2, (g.box[1] + g.box[4]) / 2, (g.box[2] + g.box[5]) / 2];
      g.tex = mt.kind === 'terrain' ? null : mt.kind === 'water' ? R.texture(R.skin(map, mt.water.foamTex, g.pack)) : R.texture(R.skin(map, mt.tex, g.pack));
      if (mt.kind === 'terrain') g.layers = mt.layers.map((l) => ({ t: R.texture(R.skin(map, l.tex, g.pack)), tile: l.tile[0] })), g.ctl = R.texture(R.skin(map, mt.control[0], g.pack), { repeat: false });
    }
    // 이전 GPU 묶음 정리(인덱스 · 인스턴스 버퍼)
    if (S) for (const g of S.groups) { gl.deleteBuffer(g.ib); gl.deleteBuffer(g.ibuf); }
    S = { groups: [...groups.values()], map, packs, cbox, id: ++buildId };
    S.groups.sort((a, b) => (a.alpha - b.alpha) || (a.water - b.water) || ((a.mat.cutoff != null) - (b.mat.cutoff != null)));
    /* 원작 렌더러 그림자 설정: shadow 'only' = 그림자만 드리움(색 패스에 안 그림) · 'off' = 그림자 안 드리움 */
    S.colorGroups = S.groups.filter((g) => g.shadow !== 'only');
    S.alphaGroups = S.colorGroups.filter((g) => g.alpha); S.waterGroups = S.colorGroups.filter((g) => g.water && !g.alpha);
    R.buildTiles(map, packs); R.buildOverlay(map);
    return S;
  };
  R.skin = (map, src, pack) => { if (!src) return null; const s = (map.skin && map.skin[src]) || src; if (/^(\/|https?:|data:|blob:)/.test(s)) return s; return (pack ? pack._base : (map._base || '')) + s; };   /* 리스킨: map.skin[원래 경로] = 새 경로(절대 경로 허용) */

  // ---------- 타일 · 그림 층 · 스프라이트 (매 빌드 때 정점 생성) ----------
  let tileDraws = [];
  const quadVao = gl.createVertexArray(), quadVb = gl.createBuffer();
  R.buildTiles = (map, packs) => {
    for (const d of tileDraws) { gl.deleteBuffer(d.vb); gl.deleteVertexArray(d.vao); }
    tileDraws = [];
    const g = map.grid; const byTex = new Map();
    const push = (tex, kind, verts) => { const k = tex + '|' + kind; let a = byTex.get(k); if (!a) byTex.set(k, a = { src: tex, kind, v: [] }); for (const x of verts) a.v.push(x); };
    // 정점: pos3 nrm3 uv2 col4 = 12 float
    const quad = (out, p0, p1, p2, p3, uv, col = [1, 1, 1, 1], n = [0, 1, 0]) => {
      const tri = [[p0, uv[0]], [p1, uv[1]], [p2, uv[2]], [p0, uv[0]], [p2, uv[2]], [p3, uv[3]]];
      for (const [p, t] of tri) out.push(p[0], p[1], p[2], n[0], n[1], n[2], t[0], t[1], col[0], col[1], col[2], col[3]);
    };
    for (const l of map.layers) {
      if (l.visible === false) continue;
      if (l.type === 'tile' && g) {
        const side = g.plane === 'xy';
        for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
          const ti = l.data[r * g.cols + c]; if (ti == null || ti < 0) continue;
          const t = map.palette.tiles[ti]; if (!t) continue;
          const x0 = g.x0 + c * g.cell, x1 = x0 + g.cell, a0 = (g.z0 || 0) + r * g.cell, a1 = a0 + g.cell;
          let uv;
          if (t.mode === 'repeat') { const s = t.repeat || 4; uv = [[x0 / s, a0 / s], [x1 / s, a0 / s], [x1 / s, a1 / s], [x0 / s, a1 / s]]; }
          else { const [u0, v0, u1, v1] = t.rect || [0, 0, 1, 1]; uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; }
          const y = l.y || 0, arr = []; const col = t.color || [1, 1, 1, 1];
          if (side) quad(arr, [x0, a0, y], [x1, a0, y], [x1, a1, y], [x0, a1, y], uv, col, [0, 0, -1]);
          else quad(arr, [x0, y + (t.h || 0), a0], [x1, y + (t.h || 0), a0], [x1, y + (t.h || 0), a1], [x0, y + (t.h || 0), a1], uv, col);
          push(R.skin(map, t.src), t.lit ? 'lit' : 'tile', arr);
        }
      } else if (l.type === 'image') {
        const arr = []; const [x0, a0] = l.pos || [0, 0], [w, h] = l.size || [10, 10], y = l.y || 0;
        if ((l.plane || g?.plane) === 'xy') quad(arr, [x0, a0, y], [x0 + w, a0, y], [x0 + w, a0 + h, y], [x0, a0 + h, y], [[0, 0], [1, 0], [1, 1], [0, 1]], l.color || [1, 1, 1, 1], [0, 0, -1]);
        else quad(arr, [x0, y, a0], [x0 + w, y, a0], [x0 + w, y, a0 + h], [x0, y, a0 + h], [[0, 0], [1, 0], [1, 1], [0, 1]], l.color || [1, 1, 1, 1]);
        push(R.skin(map, l.src), 'tile', arr);
      }
    }
    for (const a of byTex.values()) {
      const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a.v), gl.STATIC_DRAW);
      setQuadAttribs(); gl.vertexAttrib4fv(4, [1, 0, 0, 0]); gl.vertexAttrib4fv(5, [0, 1, 0, 0]); gl.vertexAttrib4fv(6, [0, 0, 1, 0]); gl.vertexAttrib4fv(7, [0, 0, 0, 1]);
      gl.bindVertexArray(null);
      tileDraws.push({ vao, vb, n: a.v.length / 12, tex: R.texture(a.src, { nearest: false }), kind: KIND[a.kind] });
    }
  };
  function setQuadAttribs() {
    const st = 48;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, st, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, st, 24);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, st, 32);
    for (let i = 4; i < 8; i++) gl.disableVertexAttribArray(i);
  }
  // 스프라이트(원작 SpriteRenderer · 빌보드) — 매 프레임 카메라를 보게 정점 생성(물체 수 적음)
  function spriteVerts(map, packs, cam) {
    const byTex = new Map();
    for (const o of map.objects) {
      if (o.hidden || o.kind !== 'sprite') continue;
      const pack = o.pack ? packs[o.pack] : null; const sp = (pack ? pack.palette.sprites : map.palette.sprites)[o.sprite]; if (!sp) continue;
      const M = objectMatrix(o); const sx = Math.hypot(M[0], M[1], M[2]), sy = Math.hypot(M[4], M[5], M[6]);
      const w = sp.w / sp.ppu * sx * (o.flip && o.flip[0] ? -1 : 1), h = sp.h / sp.ppu * sy, px = sp.pivot[0], py = sp.pivot[1];
      const c = [M[12], M[13], M[14]];
      let rx, ux;
      if (o.billboard !== false) { rx = cam.r; ux = cam.u; }   // 카메라 평면을 봄(원작 Billboard)
      else { rx = [M[0] / sx, M[1] / sx, M[2] / sx]; ux = [M[4] / sy, M[5] / sy, M[6] / sy]; }
      const P = (a, b) => [c[0] + rx[0] * a + ux[0] * b, c[1] + rx[1] * a + ux[1] * b, c[2] + rx[2] * a + ux[2] * b];
      const l = -px * w, r = (1 - px) * w, d = -py * h, t = (1 - py) * h;
      const col = o.color || [1, 1, 1, 1];
      const src = R.skin(map, sp.src, pack) + (o.lut ? '|' + R.skin(map, o.lut, pack) : ''); let a = byTex.get(src); if (!a) byTex.set(src, a = []);
      const q = [[P(l, d), [0, 0]], [P(r, d), [1, 0]], [P(r, t), [1, 1]], [P(l, d), [0, 0]], [P(r, t), [1, 1]], [P(l, t), [0, 1]]];
      for (const [p, uv] of q) a.push(p[0], p[1], p[2], 0, 1, 0, uv[0], uv[1], col[0], col[1], col[2], col[3]);
    }
    return byTex;
  }
  // ---------- 충돌 격자 덮개(편집 · 확인용) ----------
  let overlay = null;
  R.buildOverlay = (map) => {
    const c = map.collision; if (overlay) { gl.deleteBuffer(overlay.vb); if (overlay.ib) gl.deleteBuffer(overlay.ib); } overlay = null; if (!c || !c.rle) return;
    const n = c.w * c.h, a = rleDecode(c.rle, n);
    if (c.heightRle && c.plane !== 'xy') {
      // 원작 내비 메시 격자: 칸마다 높이가 있음 → 모서리 정점(이웃 칸 평균 높이)으로 땅 위에 깔린 덮개
      const hv = new Int32Array(n); { let p = 0; const r = c.heightRle; for (let i = 0; i < r.length; i += 2) { hv.fill(r[i], p, Math.min(n, p + r[i + 1])); p += r[i + 1]; } }
      const hs = c.heightScale || 0.1, W1 = c.w + 1, H1 = c.h + 1, v = new Float32Array(W1 * H1 * 12);
      for (let j = 0; j < H1; j++) for (let i = 0; i < W1; i++) {
        let s = 0, k = 0, walk = 0;
        for (const [di, dj] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const ci = i + di, cj = j + dj; if (ci < 0 || cj < 0 || ci >= c.w || cj >= c.h) continue; const h = hv[cj * c.w + ci]; if (h === -32768) continue; s += h * hs; k++; walk += a[cj * c.w + ci]; }
        const o = (j * W1 + i) * 12; v[o] = c.x0 + i * c.cell; v[o + 1] = (k ? s / k : 0) + 0.08; v[o + 2] = c.z0 + j * c.cell; v[o + 4] = 1;
        const g = k && walk >= k; v[o + 8] = g ? 0.2 : 0.95; v[o + 9] = g ? 0.9 : 0.2; v[o + 10] = g ? 0.5 : 0.2; v[o + 11] = 0.45;
      }
      const idx = []; for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { if (hv[j * c.w + i] === -32768) continue; const p = j * W1 + i; idx.push(p, p + W1, p + 1, p + 1, p + W1, p + W1 + 1); }
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); setQuadAttribs();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
      gl.vertexAttrib4fv(4, [1, 0, 0, 0]); gl.vertexAttrib4fv(5, [0, 1, 0, 0]); gl.vertexAttrib4fv(6, [0, 0, 1, 0]); gl.vertexAttrib4fv(7, [0, 0, 0, 1]); gl.bindVertexArray(null);
      overlay = { vao, vb, ib, count: idx.length, mesh: true }; return;
    }
    const px = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const v = a[i]; const o = i * 4; if (v === 1) { px[o] = 40; px[o + 1] = 220; px[o + 2] = 120; px[o + 3] = 90; } else if (v === 0) { px[o] = 230; px[o + 1] = 40; px[o + 2] = 40; px[o + 3] = 110; } else { px[o] = 60; px[o + 1] = 120; px[o + 2] = 255; px[o + 3] = 110; } }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, c.w, c.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const x0 = c.x0, z0 = c.z0, x1 = c.x0 + c.w * c.cell, z1 = c.z0 + c.h * c.cell, y = (c.y || 0) + 0.03;
    const v = (c.plane === 'xy')
      ? [x0, z0, -0.05, 0, 0, -1, 0, 0, 1, 1, 1, 1, x1, z0, -0.05, 0, 0, -1, 1, 0, 1, 1, 1, 1, x1, z1, -0.05, 0, 0, -1, 1, 1, 1, 1, 1, 1, x0, z0, -0.05, 0, 0, -1, 0, 0, 1, 1, 1, 1, x1, z1, -0.05, 0, 0, -1, 1, 1, 1, 1, 1, 1, x0, z1, -0.05, 0, 0, -1, 0, 1, 1, 1, 1, 1]
      : [x0, y, z0, 0, 1, 0, 0, 0, 1, 1, 1, 1, x1, y, z0, 0, 1, 0, 1, 0, 1, 1, 1, 1, x1, y, z1, 0, 1, 0, 1, 1, 1, 1, 1, 1, x0, y, z0, 0, 1, 0, 0, 0, 1, 1, 1, 1, x1, y, z1, 0, 1, 0, 1, 1, 1, 1, 1, 1, x0, y, z1, 0, 1, 0, 0, 1, 1, 1, 1, 1];
    const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); setQuadAttribs();
    gl.vertexAttrib4fv(4, [1, 0, 0, 0]); gl.vertexAttrib4fv(5, [0, 1, 0, 0]); gl.vertexAttrib4fv(6, [0, 0, 1, 0]); gl.vertexAttrib4fv(7, [0, 0, 0, 1]); gl.bindVertexArray(null);
    overlay = { vao, vb, tex: t };
  };
  // 격자 한 칸만 바꿀 때(편집기 칠하기) — 텍스처 한 픽셀만 갱신
  R.overlayCell = (map, i, v) => {
    if (!overlay || overlay.mesh) return R.buildOverlay(map); const c = map.collision;
    const px = v === 1 ? [40, 220, 120, 90] : v === 0 ? [230, 40, 40, 110] : [60, 120, 255, 110];
    gl.bindTexture(gl.TEXTURE_2D, overlay.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, i % c.w, (i / c.w) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(px));
  };

  // ---------- 그림자 맵 ----------
  let sm = null;
  function ensureShadow() {
    if (sm) return sm;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, R.shadowSize, R.shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    sm = { t, fb, light: new Float32Array(16), key: '' }; return sm;
  }
  // 해 방향 직교 투영 — 그림자를 받는 범위(카메라가 보는 곳 중심, 반경 rad)
  function lightMatrix(dir, center, rad) {
    const f = dir.slice(); const l = Math.hypot(...f); f[0] /= l; f[1] /= l; f[2] /= l;
    let up = Math.abs(f[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    const r = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]]; const rl = Math.hypot(...r); r[0] /= rl; r[1] /= rl; r[2] /= rl;
    const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    const e = [center[0] - f[0] * rad * 2, center[1] - f[1] * rad * 2, center[2] - f[2] * rad * 2];
    const V = new Float32Array([r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), -(f[0] * e[0] + f[1] * e[1] + f[2] * e[2]), 1]);
    const n = 0.1, fa = rad * 4; const Pm = new Float32Array(16); Pm[0] = 1 / rad; Pm[5] = 1 / rad; Pm[10] = 2 / (fa - n); Pm[14] = -(fa + n) / (fa - n); Pm[15] = 1;
    return mul(new Float32Array(16), Pm, V);
  }

  function bindInst(g) {
    gl.bindBuffer(gl.ARRAY_BUFFER, g.ibuf);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(4 + i, 1); }
  }
  function unbindInst() { for (let i = 0; i < 4; i++) { gl.vertexAttribDivisor(4 + i, 0); gl.disableVertexAttribArray(4 + i); } }
  function setMat(u, mt, tex) {
    gl.uniform1i(u.u_kind, KIND[mt.kind] ?? 0);
    gl.uniform4fv(u.u_color, mt.color || [1, 1, 1, 1]);
    gl.uniform4fv(u.u_st, mt.st || [1, 1, 0, 0]);
    gl.uniform1f(u.u_cutoff, mt.cutoff == null ? -1 : mt.cutoff);
    gl.uniform3fv(u.u_tint, mt.tint || [1, 1, 1]); gl.uniform3fv(u.u_emis, lin3(mt.emission));
    gl.uniform2fv(u.u_wave, mt.wave || (mt.kind === 'leaf' ? [0.04, 0.5] : mt.kind === 'flag' ? [0.05, 1] : [0, 0]));
    if (mt.leaf) { gl.uniform3fv(u.u_leafTop, mt.leaf.top || [1, 1, 1]); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex && tex.ready ? tex.tex : white.tex); gl.uniform1i(u.u_hasTex, tex ? 1 : 0); gl.uniform1i(u.u_tex, 0);
    if (mt.cull === 'none') gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(mt.cull === 'front' ? gl.FRONT : gl.BACK); }
  }

  // ---------- 그리기 ----------
  // 시야 절두체 평면 6개(열 우선 VP) → 경계 상자가 밖이면 거짓
  function planesOf(m, out = []) {
    const r = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]]; const r0 = r(0), r1 = r(1), r2 = r(2), r3 = r(3);
    const P = [[r3, r0, 1], [r3, r0, -1], [r3, r1, 1], [r3, r1, -1], [r3, r2, 1], [r3, r2, -1]];
    P.forEach(([a, b, s], i) => { out[i] = [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2], a[3] + s * b[3]]; });
    return out;
  }
  function boxIn(pl, b) {
    for (const p of pl) { const x = p[0] > 0 ? b[3] : b[0], y = p[1] > 0 ? b[4] : b[1], z = p[2] > 0 ? b[5] : b[2]; if (p[0] * x + p[1] * y + p[2] * z + p[3] < 0) return false; }
    return true;
  }
  const camPl = [], litPl = [];
  // ---------- 점광원 고르기 ----------
  const LT = { A: new Float32Array(64), B: new Float32Array(64), C: new Float32Array(64), S: new Float32Array(64), n: 0, list: [], vis: [], all: 0 };
  /* (12-08) 스포트: l.spot = { dir: [x,y,z], angle: 전체 각도(도), soft: 0~1(가장자리 부드러움) } → [방향(정규화), cos 바깥, cos 안쪽] */
  function spotOf(l) { const sp = l.spot; if (!sp) return null; const d = sp.dir || [0, -1, 0], n = Math.hypot(d[0], d[1], d[2]) || 1, h = (sp.angle ?? 60) * Math.PI / 360;
    return [d[0] / n, d[1] / n, d[2] / n, Math.cos(h), Math.cos(h * (1 - Math.min(0.95, Math.max(0.02, sp.soft ?? 0.25))))]; }
  function sphereIn(pl, p, r) { for (const q of pl) { const l = Math.hypot(q[0], q[1], q[2]) || 1; if ((q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3]) / l < -r) return false; } return true; }
  /* 깜빡임: 사인 둘을 섞은 0~1 잡음 × amount (광원마다 위상이 다름) */
  R.flicker = (l, t, i = 0) => { const f = l.flicker; if (!f || !f.amount) return 1; const sp = f.speed || 8, ph = (l.seed ?? i) * 2.17;
    const n = 0.5 + 0.5 * (Math.sin(t * sp * 1.73 + ph) * 0.55 + Math.sin(t * sp * 3.11 + ph * 1.9) * 0.3 + Math.sin(t * sp * 0.61 + ph * 0.7) * 0.15); return 1 - f.amount * n; };
  /* 이 맵의 점광원 전부(편집 광원 + 원작 광원) */
  R.pointLightList = (map) => { const out = []; if (!R.pointLights) return out;
    for (const l of map.lights || []) if (!l.off && (l.kind || 'point') === 'point' && l.pos) out.push(l);
    if (R.envPointLights !== false) for (const l of (map.env && map.env.lights) || []) if (l.kind === 'point' && !l.off && l.pos) out.push(l);
    return out; };
  function gatherLights(map, cam, cull, fp) {
    const st = R.lightStats; LT.n = 0; LT.list.length = 0; LT.vis.length = 0; st.total = 0; st.used = 0; st.culled = 0;
    const src = R.pointLightList(map); st.total = src.length; if (!src.length) return;
    const c = fp || cam.target || cam.eye; const cand = [];
    for (let i = 0; i < src.length; i++) { const l = src[i], r = l.range || 5, p = l.pos;
      if (cull && !sphereIn(camPl, p, r + (l.glow ? 1 : 0))) { st.culled++; continue; }
      l._f = R.flicker(l, R.time, i); cand.push([Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r * 0.5, l]); }
    cand.sort((a, b) => a[0] - b[0]); for (const x of cand) LT.vis.push(x[1]);
    const N = Math.min(cand.length, R.maxLights, 16);
    for (let k = 0; k < N; k++) { const l = cand[k][1], r = l.range || 5; const cl = lin3(l.color || [1, 1, 1]), it = (l.intensity ?? 1) * l._f;
      LT.A[k * 4] = l.pos[0]; LT.A[k * 4 + 1] = l.pos[1]; LT.A[k * 4 + 2] = l.pos[2]; LT.A[k * 4 + 3] = 1 / (r * r);
      LT.B[k * 4] = cl[0] * it; LT.B[k * 4 + 1] = cl[1] * it; LT.B[k * 4 + 2] = cl[2] * it; LT.B[k * 4 + 3] = r; LT.list.push(l);
      const sp = spotOf(l); LT.C[k * 4] = sp ? sp[0] : 0; LT.C[k * 4 + 1] = sp ? sp[1] : 0; LT.C[k * 4 + 2] = sp ? sp[2] : 0; LT.C[k * 4 + 3] = sp ? sp[3] : -2;
      LT.S[k * 4] = -1; LT.S[k * 4 + 1] = r; LT.S[k * 4 + 2] = l.shadowStrength ?? 0.85; LT.S[k * 4 + 3] = sp ? sp[4] : 0; }
    LT.n = N; st.used = N;
  }
  /* 묶음 경계 상자와 닿는 광원 비트 */
  function lightMask(b) { if (!LT.n) return 0; if (!b) return (1 << LT.n) - 1; let m = 0;
    for (let k = 0; k < LT.n; k++) { const x = LT.A[k * 4], y = LT.A[k * 4 + 1], z = LT.A[k * 4 + 2], r = LT.B[k * 4 + 3];
      const dx = Math.max(b[0] - x, 0, x - b[3]), dy = Math.max(b[1] - y, 0, y - b[4]), dz = Math.max(b[2] - z, 0, z - b[5]); if (dx * dx + dy * dy + dz * dz < r * r) m |= 1 << k; }
    return m; }
  R.activeLights = () => LT.list;   /* 캐릭터 조명(map_actors)이 같은 목록 · 깜빡임 값을 씀 */
  // ---------- 점광원 · 스포트 그림자 (2026-12-08) ----------
  // 빛마다 큐브 6면 깊이 지도를 한 장(가로 6면 × 세로 R.pointShadowMax 칸)에. 그림자를 드리우는 빛은 map.lights 의 shadow: true 인 것만(없으면 예전 그림 그대로)
  // 정적 빛 + 정적 맵은 한 번 그린 지도를 계속 씀(위치 · 반경 · 원뿔 · 장면이 같으면 건너뜀). 움직이는 빛(손전등)은 그 빛만 · 스포트는 원뿔이 닿는 면만 다시 그림
  // 캐릭터: R.render(…, { casters: [{ pos: [x,y,z](발), size: [폭, 키, 깊이] }] }) 대리 상자가 점광원 그림자를 드리움(그 빛만 매 프레임)
  const PSF = [[1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0]];   /* 면마다 앞 · 오른쪽 · 위(셰이더 FF · FR · FU 와 같음) */
  R.pointShadows = opt.pointShadows !== false; R.pointShadowMax = opt.pointShadowMax ?? 4; R.pointShadowSize = opt.pointShadowSize || 512;
  let psm = null, psm0 = null; const psSlot = new Map(); const fpl = [];
  function depthTex(w, h) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, fb, w, h };
  }
  function ensurePsm(N, rows) {
    if (psm && psm.N === N && psm.rows === rows) return psm;
    if (psm) { gl.deleteTexture(psm.t); gl.deleteFramebuffer(psm.fb); } psSlot.clear();
    psm = Object.assign(depthTex(6 * N, rows * N), { N, rows }); return psm;
  }
  const psmBind = () => { const t = psm || psm0 || (psm0 = Object.assign(depthTex(1, 1), { N: 1, rows: 1 })); return t; };
  /* 면 행렬(열 우선): clip = [r·d, u·d, A f·d + B, f·d], d = 점 − 빛 → 깊이 = A + B/(f·d) (가까운 면 0.05m · 먼 면 = 빛 반경) */
  function faceMatrix(L, fc, far) { const F = PSF[fc], n = 0.05, A = (far + n) / (far - n), B = -2 * far * n / (far - n);
    const dt = (i) => F[i] * L[0] + F[i + 1] * L[1] + F[i + 2] * L[2]; const df = dt(0), dr = dt(3), du = dt(6);
    return new Float32Array([F[3], F[6], A * F[0], F[0], F[4], F[7], A * F[1], F[1], F[5], F[8], A * F[2], F[2], -dr, -du, -A * df + B, -df]); }
  const boxNear = (b, p, r) => { const dx = Math.max(b[0] - p[0], 0, p[0] - b[3]), dy = Math.max(b[1] - p[1], 0, p[1] - b[4]), dz = Math.max(b[2] - p[2], 0, p[2] - b[5]); return dx * dx + dy * dy + dz * dz < r * r; };
  const casterBox = (c) => { const sz = c.size || [0.5, 1.2, 0.5]; return [c.pos[0] - sz[0] / 2, c.pos[1], c.pos[2] - sz[2] / 2, c.pos[0] + sz[0] / 2, c.pos[1] + sz[1], c.pos[2] + sz[2] / 2]; };
  let cubeVao = null;
  function cube() { if (cubeVao) return cubeVao; const v = []; const q = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
    const P = (x, y, z) => [x - 0.5, y, z - 0.5]; const c = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]].map((a) => P(...a));
    q(c[0], c[1], c[2], c[3]); q(c[5], c[4], c[7], c[6]); q(c[4], c[0], c[3], c[7]); q(c[1], c[5], c[6], c[2]); q(c[3], c[2], c[6], c[7]); q(c[4], c[5], c[1], c[0]);
    cubeVao = gl.createVertexArray(); gl.bindVertexArray(cubeVao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return cubeVao; }
  function pointShadowPass(casters, cull, st) {
    st.pshadowLights = 0; st.pshadowFaces = 0;
    if (!R.pointShadows || !(R.pointShadowMax > 0) || !LT.n) return false;
    const want = []; for (let k = 0; k < LT.n && want.length < R.pointShadowMax; k++) if (LT.list[k].shadow) want.push(k);
    if (!want.length) return false;
    const N = R.pointShadowSize, rows = R.pointShadowMax; const T = ensurePsm(N, rows);
    /* 칸: 지난 프레임에 그 빛이 쓰던 칸을 그대로(지도 다시 쓰기) */
    const used = new Set(), asg = [];
    for (const k of want) { const e = psSlot.get(LT.list[k]); if (e && e.slot < rows && !used.has(e.slot)) { used.add(e.slot); asg.push([k, e]); } else asg.push([k, null]); }
    for (const a of asg) if (!a[1]) { let sl = 0; while (used.has(sl)) sl++; used.add(sl); a[1] = { slot: sl, key: '' }; psSlot.set(LT.list[a[0]], a[1]); }
    for (const [l, e] of psSlot) if (!asg.some((a) => a[1] === e)) psSlot.delete(l);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
    gl.useProgram(PD.p);
    for (const [k, e] of asg) {
      const l = LT.list[k], r = l.range || 5, p = l.pos; LT.S[k * 4] = e.slot; st.pshadowLights++;
      const cs = (casters || []).filter((c) => boxNear(casterBox(c), p, r));
      const key = p.join() + '|' + r + '|' + (l.spot ? JSON.stringify(l.spot) : '') + '|' + S.id;
      if (!cs.length && !l.dynamic && e.key === key) continue;   /* 같은 빛 · 같은 장면 → 지난 지도 그대로 */
      e.key = cs.length || l.dynamic ? '' : key;
      const sp = spotOf(l); const lim = sp ? Math.cos(Math.min(Math.PI, 0.9553 + Math.acos(sp[3]))) : -2;   /* 면 원뿔(큐브 모서리 54.7°) + 스포트 반각 */
      const near = S.groups.filter((g) => !(g.alpha || g.water || g.kind === KIND.grass || g.shadow === 'off') && boxNear(g.box, p, r));
      for (let fc = 0; fc < 6; fc++) {
        const F = PSF[fc]; if (sp && F[0] * sp[0] + F[1] * sp[1] + F[2] * sp[2] < lim) continue;
        const M = faceMatrix(p, fc, r); planesOf(M, fpl);
        gl.viewport(fc * N, e.slot * N, N, N); gl.scissor(fc * N, e.slot * N, N, N); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(PD.u.u_light, false, M); st.pshadowFaces++;
        for (const g of near) { if (cull && !boxIn(fpl, g.box)) continue;
          gl.bindVertexArray(g.mg.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); bindInst(g);
          const tex = g.tex; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex && tex.ready ? tex.tex : white.tex); gl.uniform1i(PD.u.u_tex, 0);
          gl.uniform1i(PD.u.u_hasTex, tex ? 1 : 0); gl.uniform1f(PD.u.u_cutoff, g.mat.cutoff == null ? -1 : g.mat.cutoff); gl.uniform4fv(PD.u.u_st, g.mat.st || [1, 1, 0, 0]);
          gl.drawElementsInstanced(gl.TRIANGLES, g.count, g.mg.type, 0, g.ninst); unbindInst(); st.shadowDraws++; }
        if (cs.length) { gl.bindVertexArray(cube()); gl.uniform1i(PD.u.u_hasTex, 0); gl.uniform1f(PD.u.u_cutoff, -1);
          for (const c of cs) { const sz = c.size || [0.5, 1.2, 0.5]; gl.vertexAttrib4f(4, sz[0], 0, 0, 0); gl.vertexAttrib4f(5, 0, sz[1], 0, 0); gl.vertexAttrib4f(6, 0, 0, sz[2], 0); gl.vertexAttrib4f(7, c.pos[0], c.pos[1], c.pos[2], 1);
            gl.drawArrays(gl.TRIANGLES, 0, 36); st.shadowDraws++; }
          gl.vertexAttrib4f(4, 1, 0, 0, 0); gl.vertexAttrib4f(5, 0, 1, 0, 0); gl.vertexAttrib4f(6, 0, 0, 1, 0); gl.vertexAttrib4f(7, 0, 0, 0, 1); }   /* 공용 속성값을 단위 행렬로 되돌림(타일 층이 씀) */
      }
    }
    gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null);
    return true;
  }
  /* CPU 판정(캐릭터 조명 · 게임 판정): 빛 l 이 점 p 에 닿는 몫 0~1 = 스포트 원뿔 × (그림자 빛이면 막힘 → 1 − 세기). 감쇠 · 색은 빼고 '가려졌나'만 */
  R.lightVis = (l, p, extra) => {
    let v = 1; const sp = spotOf(l);
    if (sp) { const dx = p[0] - l.pos[0], dy = p[1] - l.pos[1], dz = p[2] - l.pos[2], d = Math.hypot(dx, dy, dz) || 1; const c = (dx * sp[0] + dy * sp[1] + dz * sp[2]) / d;
      const t = Math.min(1, Math.max(0, (c - sp[3]) / Math.max(1e-6, sp[4] - sp[3]))); v *= t * t * (3 - 2 * t); if (!v) return 0; }
    if (l.shadow && R.pointShadows && R.rayBlocked(l.pos, p, extra)) v *= 1 - (l.shadowStrength ?? 0.85);
    return v; };
  /* 선분 a → b 가 빛 막는 상자(맵 물체 + extra)에 걸리나 — 두 끝을 품은 상자는 뺌(빛 · 캐릭터 자기 상자) */
  R.rayBlocked = (a, b, extra) => {
    const lists = [S ? S.cbox : [], extra || []]; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const inside = (x, p) => p[0] >= x[0] && p[0] <= x[3] && p[1] >= x[1] && p[1] <= x[4] && p[2] >= x[2] && p[2] <= x[5];
    for (const L of lists) for (const x of L) { if (inside(x, a) || inside(x, b)) continue; let t0 = 0, t1 = 1, ok = true;
      for (let c = 0; c < 3 && ok; c++) { if (Math.abs(d[c]) < 1e-9) { if (a[c] < x[c] || a[c] > x[c + 3]) ok = false; continue; }
        let u = (x[c] - a[c]) / d[c], w = (x[c + 3] - a[c]) / d[c]; if (u > w) { const q = u; u = w; w = q; } if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) ok = false; }
      if (ok) return true; }
    return false; };
  R.casterBoxes = () => (S ? S.cbox : []);
  // ---------- 피사계 심도 값 정리 ----------
  function dofConfig(map, cam, dt, W, H, urp) {
    if (R.dof === false || !urp) return null;
    const base = (map.env && map.env.post && map.env.post.dof) || null;
    const D0 = R.dof && typeof R.dof === 'object' ? { ...(base || {}), ...R.dof } : base; if (!D0 || D0.on === false) return null;
    const P0 = cam.proj; const zp = [P0[10], P0[14], cam.fov > 0 ? 0 : 1]; const sc = Math.min(W, H) / 1080;
    /* 원작 URP Gaussian: 먼 쪽만 start → end 에서 최대. 반경 = maxRadius × 6px(1080 기준) [근사 — 유니티 커널 폭을 못 맞춤] */
    if (D0.mode === 'gaussian') return { mode: 'gaussian', focus: 0, range: 0, near: 0, far: 1, nearT: D0.start ?? 10, farT: D0.end ?? 30, radHalf: Math.min(16, (D0.maxRadius ?? 1) * 6 * sc), zp, taps: R.dofTaps };
    let target = typeof D0.focus === 'number' ? D0.focus : null;
    if (target == null) { const fp = R._focusPt || cam.target || cam.eye; target = cam.depth(fp[0], fp[1] + (D0.focusUp ?? 0.6), fp[2]); }
    if (R._dofF == null || R._dofMap !== map || D0.snap) { R._dofF = target; R._dofMap = map; }
    else R._dofF += (target - R._dofF) * (1 - Math.exp(-dt * R.dofFollow));
    return { mode: 'focus', focus: R._dofF, range: D0.range ?? 2, near: D0.near ?? 1, far: D0.far ?? 1, nearT: D0.nearT ?? 6, farT: D0.farT ?? 14, radHalf: Math.min(16, (D0.radius ?? 10) * 0.5 * sc), zp, taps: R.dofTaps };
  }

  // ---------- 그리기 ----------
  /* 패스별 GPU 시간 재기(R.prof = true 일 때만 · EXT_disjoint_timer_query_webgl2): R.mark(이름) = 앞 구간을 그 이름으로 닫고 다음 구간 시작.
     결과는 몇 프레임 늦게 옴 → R.profT[이름](ms 합) / R.profC[이름](개수). 확장이 없으면 gl.finish 경계 시간 · R.prof = 'cpu' 는 기다림 없이 CPU 시간만 */
  const TQ = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  R.prof = false; R.profT = {}; R.profC = {}; R.profN = 0; R._pt = 0; R._q = null; const pend = [];
  const pollQ = () => { for (let i = pend.length - 1; i >= 0; i--) { const [q, k] = pend[i]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) continue;
    if (!gl.getParameter(TQ.GPU_DISJOINT_EXT)) { R.profT[k] = (R.profT[k] || 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; R.profC[k] = (R.profC[k] || 0) + 1; }
    gl.deleteQuery(q); pend.splice(i, 1); } };
  R.mark = (k) => { if (!R.prof) { if (R._q) { gl.endQuery(TQ.TIME_ELAPSED_EXT); gl.deleteQuery(R._q); R._q = null; } return; }
    if (R.prof === 'cpu' || !TQ) { if (R.prof !== 'cpu') gl.finish(); const t = performance.now(); if (k) { R.profT[k] = (R.profT[k] || 0) + (t - R._pt); R.profC[k] = (R.profC[k] || 0) + 1; } R._pt = t; return; }
    if (R._q) { gl.endQuery(TQ.TIME_ELAPSED_EXT); if (k) pend.push([R._q, k]); else gl.deleteQuery(R._q); }
    R._q = gl.createQuery(); gl.beginQuery(TQ.TIME_ELAPSED_EXT, R._q); pollQ(); };
  R.profReport = () => { const o = {}; let sum = 0; for (const k in R.profT) { o[k] = +(R.profT[k] / R.profC[k]).toFixed(2); sum += o[k]; } return { ms: o, sum: +sum.toFixed(2) }; };
  R.render = (map, cam, o = {}) => {
    if (!S || S.map !== map) { R.build(map, o.packs || {}); R._buildAt = performance.now(); }
    if (R.prof) { R.profN++; R.mark(null); }
    const dpr0 = o.dpr || window.devicePixelRatio || 1;
    const OW = Math.round(cam.w * dpr0), OH = Math.round(cam.h * dpr0);
    if (canvas.width !== OW || canvas.height !== OH) { canvas.width = OW; canvas.height = OH; }
    autoTick(OW * OH);
    /* 내부 해상도(R.scale · 후처리 경로만): 장면 · 캐릭터 · DOF · 블룸을 W×H 로 그리고 마지막 합성(우버)이 화면 크기로 늘림 */
    const urp0 = R.postMode === 'urp' && PF.ok && o.post !== 'inline'; const rs = urp0 ? Math.min(1, Math.max(0.4, R.scale || 1)) : 1;
    const W = Math.max(1, Math.round(OW * rs)), H = Math.max(1, Math.round(OH * rs)), dpr = dpr0 * W / OW;
    const tPrev = R.time; R.time = o.time ?? performance.now() / 1000; const dtF = Math.min(0.1, Math.max(0, R.time - tPrev));
    const env = map.env || {}; const sun = (env.lights || []).find((l) => l.kind === 'sun' && l.for !== 'actor');   /* 캐릭터 전용 해(렌더링 레이어 8)는 맵에 안 씀 */
    const sunDir = sun ? sun.dir : [0.3, -0.8, 0.5], sunCol = sun ? lin3(sun.color).map((v) => v * sun.intensity) : [0, 0, 0];
    const amb = env.ambient || {}; const st = R.stats; st.draws = 0; st.tris = 0; st.instances = 0; st.culled = 0; st.shadowDraws = 0;
    const urp = R.postMode === 'urp' && PF.ok && o.post !== 'inline'; st.post = urp ? 'urp' : 'inline';
    const cull = R.cull && o.cull !== false; planesOf(cam.vp, camPl);
    const seen = (g) => { if (!cull || boxIn(camPl, g.box)) return true; st.culled++; return false; };
    // 그림자
    const useSh = R.shadow && sun && o.shadow !== false;
    let L = null;
    if (useSh) {
      const s = ensureShadow();
      const tgt = cam.pos ? [cam.eye[0] + cam.f[0] * 20, cam.eye[1] + cam.f[1] * 20, cam.eye[2] + cam.f[2] * 20] : cam.target;
      const rad = Math.max(12, Math.min(80, cam.halfH() * 2.2));
      L = lightMatrix(sunDir, tgt, rad); s.light = L; planesOf(L, litPl);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(0, 0, R.shadowSize, R.shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.useProgram(PD.p); gl.uniformMatrix4fv(PD.u.u_light, false, L);
      for (const g of S.groups) { if (g.alpha || g.water || g.kind === KIND.grass || g.shadow === 'off') continue; if (cull && !boxIn(litPl, g.box)) continue;
        gl.bindVertexArray(g.mg.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); bindInst(g);
        const tex = g.tex; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex && tex.ready ? tex.tex : white.tex); gl.uniform1i(PD.u.u_tex, 0);
        gl.uniform1i(PD.u.u_hasTex, tex ? 1 : 0); gl.uniform1f(PD.u.u_cutoff, g.mat.cutoff == null ? -1 : g.mat.cutoff); gl.uniform4fv(PD.u.u_st, g.mat.st || [1, 1, 0, 0]);
        gl.drawElementsInstanced(gl.TRIANGLES, g.count, g.mg.type, 0, g.ninst); unbindInst(); st.shadowDraws++; }
    }
    R.mark('shadowMap');
    /* 점광원: 이 프레임에 쓸 것 고르기(시야 밖 버림 · 초점 가까운 순 상한) → 그림자 드리우는 빛은 깊이 지도(12-08) */
    if (o.focus) R._focusPt = o.focus.slice();
    gatherLights(map, cam, cull, R._focusPt);
    const usePs = pointShadowPass(o.casters, cull, st); R.mark('pointShadow');
    // 장면 타깃: urp = HDR(선형) 오프스크린 · inline = 화면
    const target = urp ? PF.begin(W, H) : null; gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, W, H);
    const cc = env.clear || [0.1, 0.1, 0.12]; const ccl = urp ? lin3(cc) : cc; gl.clearColor(ccl[0], ccl[1], ccl[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.frontFace(gl.CW);   /* 유니티 메시는 시계 방향이 앞면 */
    gl.useProgram(P.p); const u = P.u;
    gl.uniformMatrix4fv(u.u_vp, false, cam.vp); gl.uniform1f(u.u_time, R.time); gl.uniform1i(u.u_postPass, urp ? 1 : 0);
    gl.uniform3fv(u.u_sunDir, (() => { const l = Math.hypot(...sunDir); return sunDir.map((v) => v / l); })()); gl.uniform3fv(u.u_sunCol, sunCol);
    const al = R.ambLinear ? (c) => c : lin3; const aS = al(amb.sky || [1, 1, 1]), aE = al(amb.equator || [0.8, 0.8, 0.8]), aG = al(amb.ground || [0.4, 0.4, 0.4]);
    gl.uniform3fv(u.u_sky, aS); gl.uniform3fv(u.u_eq, aE); gl.uniform3fv(u.u_gr, aG);
    const useSH = R.ambSH !== false && o.ambSH !== false; gl.uniform1i(u.u_useSH, useSH ? 1 : 0);
    if (useSH) { const k = aS.join() + aE.join() + aG.join(); if (R._shKey !== k) { R._shKey = k; R._sh = ambientSH(aS, aE, aG); } gl.uniform3fv(u.u_sh0, R._sh[0]); gl.uniform3fv(u.u_sh1, R._sh[1]); gl.uniform3fv(u.u_sh2, R._sh[2]); }
    gl.uniform1f(u.u_exposure, R.exposure * (env.exposure || 1));
    const fog = env.fog || {}; gl.uniform4fv(u.u_fog, [fog.on && (cam.fov > 0 || fog.ortho) ? 1 : 0,   /* 직교(위·옆 보기)는 거리 안개 끔 */ fog.start || 0, fog.end || 1, 0]); gl.uniform3fv(u.u_fogCol, fog.color || [0.5, 0.5, 0.5]); gl.uniform3fv(u.u_eye, cam.eye);
    const post = env.post || {}; const vg = post.vignette;
    gl.uniform4fv(u.u_post, [post.exposure || 0, post.contrast || 0, post.saturation || 0, post.tonemap === 'aces' ? 2 : post.tonemap === 'neutral' ? 1 : 0]);
    gl.uniform4fv(u.u_vig, vg ? [...vg.color, vg.intensity] : [0, 0, 0, 0]); gl.uniform4fv(u.u_vig2, vg ? [vg.center[0], vg.center[1], vg.smoothness, vg.rounded ? W / H : 1] : [0.5, 0.5, 1, 1]); gl.uniform2fv(u.u_res, [W, H]);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_3D, LUT.ensure(post)); gl.uniform1i(u.u_glut, 11); gl.uniform1f(u.u_glutN, LUT.N);   /* 3D 샘플러는 늘 다른 단위에(2D 와 같은 단위면 그리기 오류) */
    gl.uniform1i(u.u_useShadow, useSh ? 1 : 0); gl.uniform1f(u.u_shadowStr, env.shadowStrength ?? 0.75);
    gl.uniform1i(u.u_plN, LT.n);
    if (LT.n) { gl.uniform4fv(u.u_plA, LT.A); gl.uniform4fv(u.u_plB, LT.B); gl.uniform4fv(u.u_plC, LT.C); gl.uniform4fv(u.u_plS, LT.S); } gl.uniform1i(u.u_plMask, LT.n ? (1 << LT.n) - 1 : 0);
    const bindPsm = () => { const T = usePs ? psm : psmBind(); gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u.u_psm, 12); gl.uniform2f(u.u_psmN, T.N, T.rows); };
    bindPsm();
    if (useSh) { gl.uniformMatrix4fv(u.u_light, false, L); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sm.t); gl.uniform1i(u.u_shadow, 5); }
    else { gl.uniformMatrix4fv(u.u_light, false, ident); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, ensureShadow().t); gl.uniform1i(u.u_shadow, 5); }
    const allMask = LT.n ? (1 << LT.n) - 1 : 0;
    const drawGroup = (g) => {
      setMat(u, g.mat, g.tex); if (LT.n) gl.uniform1i(u.u_plMask, g.kind === KIND.terrain ? allMask : lightMask(g.box));
      if (g.kind === KIND.terrain) {
        const ls = g.layers; const tiles = [1, 1, 1, 1];
        for (let i = 0; i < 4; i++) { const l = ls[Math.min(i, ls.length - 1)]; gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, l && l.t.ready ? l.t.tex : white.tex); gl.uniform1i(u['u_l' + i], 1 + i); tiles[i] = l ? l.tile : 1; }
        gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, g.ctl && g.ctl.ready ? g.ctl.tex : white.tex); gl.uniform1i(u.u_ctl, 6);
        gl.uniform4fv(u.u_ltile, tiles); gl.uniform2fv(u.u_tsize, [g.mat.size[0], g.mat.size[2]]);
      }
      gl.bindVertexArray(g.mg.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); bindInst(g);
      if (!g.mg.hasCol) gl.vertexAttrib4f(3, 1, 1, 1, 1); if (!g.mg.hasNrm) gl.vertexAttrib3f(1, 0, 1, 0);
      gl.drawElementsInstanced(gl.TRIANGLES, g.count, g.mg.type, 0, g.ninst); unbindInst();
      st.draws++; st.tris += g.count / 3 * g.ninst; st.instances += g.ninst;
    };
    // 1) 타일 · 그림 층(바닥)
    gl.disable(gl.CULL_FACE); if (LT.n) gl.uniform1i(u.u_plMask, allMask); gl.uniform1i(u.u_tileN, 1);
    for (const d of tileDraws) {
      gl.uniform1i(u.u_kind, d.kind); gl.uniform4fv(u.u_color, [1, 1, 1, 1]); gl.uniform4fv(u.u_st, [1, 1, 0, 0]); gl.uniform1f(u.u_cutoff, 0.02); gl.uniform3fv(u.u_emis, [0, 0, 0]);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.tex && d.tex.ready ? d.tex.tex : white.tex); gl.uniform1i(u.u_hasTex, 1); gl.uniform1i(u.u_tex, 0);
      gl.bindVertexArray(d.vao); gl.drawArrays(gl.TRIANGLES, 0, d.n); st.draws++; st.tris += d.n / 3;
    }
    gl.uniform1i(u.u_tileN, 0);
    // 2) 불투명 · 잘라내기 메시
    for (const g of S.colorGroups) if (!g.alpha && !g.water && seen(g)) drawGroup(g);
    // 3) 스프라이트(잘라내기 · 깊이 씀)
    const spr = spriteVerts(map, S.packs, cam);
    if (spr.size) { if (LT.n) gl.uniform1i(u.u_plMask, allMask);
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(quadVao); gl.bindBuffer(gl.ARRAY_BUFFER, quadVb); setQuadAttribs();
      gl.vertexAttrib4fv(4, [1, 0, 0, 0]); gl.vertexAttrib4fv(5, [0, 1, 0, 0]); gl.vertexAttrib4fv(6, [0, 0, 1, 0]); gl.vertexAttrib4fv(7, [0, 0, 0, 1]);
      for (const [src, v] of spr) {
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STREAM_DRAW);
        const [s0, lutSrc] = src.split('|'); const t = R.texture(s0, { repeat: false, nearest: true }); gl.uniform1i(u.u_kind, lutSrc ? KIND.spriteLut : KIND.sprite);
        if (lutSrc) { const lt = R.texture(lutSrc, { repeat: false, nearest: true, mip: false }); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, lt.ready ? lt.tex : white.tex); gl.uniform1i(u.u_lut, 7); } gl.uniform4fv(u.u_color, [1, 1, 1, 1]); gl.uniform4fv(u.u_st, [1, 1, 0, 0]); gl.uniform1f(u.u_cutoff, 0.1); gl.uniform3fv(u.u_emis, [0, 0, 0]);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.ready ? t.tex : white.tex); gl.uniform1i(u.u_hasTex, 1);
        gl.drawArrays(gl.TRIANGLES, 0, v.length / 12); st.draws++;
      }
    }
    R.mark('opaque');
    // 4) 물(원작 큐 2900 = 불투명 뒤 · 반투명 앞): 지금까지 그린 장면 색 · 깊이 사본을 읽음
    const waters = S.waterGroups.filter(seen);
    if (waters.length) {
      const P0 = cam.proj; gl.uniform3fv(u.u_camF, cam.f); gl.uniform3f(u.u_zp, P0[10], P0[14], cam.fov > 0 ? 0 : 1);
      let cp = null;
      if (urp) cp = PF.copyOpaque();
      if (cp) { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, cp.color); gl.uniform1i(u.u_opq, 8); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, cp.depth); gl.uniform1i(u.u_odep, 9); }
      else { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, white.tex); gl.uniform1i(u.u_opq, 8); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, white.tex); gl.uniform1i(u.u_odep, 9); }
      for (const g of waters) {
        const w = g.mat.water; gl.uniform4fv(u.u_w0, w.shallow); gl.uniform4fv(u.u_w1, w.deep); gl.uniform4f(u.u_w2, w.depth, w.foamAmount, w.foamScale, w.foamSpeed);
        gl.uniform4f(u.u_w3, w.twinkle.size, w.twinkle.amount, w.twinkle.cells, w.twinkle.shuffle); gl.uniform3fv(u.u_w4, w.foamColor); gl.uniform3fv(u.u_w5, w.twinkle.color);
        drawGroup(g);
      }
    }
    R.mark('water');
    // 5) 바깥 그리기(캐릭터 · 이펙트) — 같은 깊이 버퍼 · 같은 타깃
    if (o.extra) {
      const vp = cam.vp;
      const winDepth = (x, y, z) => { const cz = vp[2] * x + vp[6] * y + vp[10] * z + vp[14], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return (cz / cw) * 0.5 + 0.5; };
      const ctx = { vp, cam, project: cam.project, fbo: target, linear: urp, W, H, dpr, winDepth, lights: LT.list, map, R };
      o.extra(gl, ctx); if (ctx.focus && !o.focus) R._focusPt = ctx.focus.slice();   /* 캐릭터 쪽이 알려 준 초점(주인공) */
      gl.depthRange(0, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, W, H);
    }
    R.mark('extra');
    // 6) 반투명 — 묶음 가운데 깊이로 뒤 → 앞
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.useProgram(P.p); gl.uniform1i(u.u_postPass, urp ? 1 : 0);
    bindPsm();
    const al2 = S.alphaGroups.filter(seen); for (const g of al2) g._d = cam.depth(g.ctr[0], g.ctr[1], g.ctr[2]); al2.sort((a, b) => b._d - a._d);
    for (const g of al2) drawGroup(g);
    // 6.5) 빛 번짐 판(가로등 알 · 창문 · 횃불 불꽃) — 더하기 섞기 · 깊이 검사(쓰기 없음)
    const glows = LT.vis.filter((l) => l.glow); st.glows = glows.length;
    if (glows.length) {
      gl.useProgram(PG.p); gl.bindVertexArray(gvao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(PG.u.u_vp, false, cam.vp); gl.uniform3fv(PG.u.u_r, cam.r); gl.uniform3fv(PG.u.u_u, cam.u); gl.uniform1i(PG.u.u_lin, urp ? 1 : 0);
      for (const l of glows) { const gw = typeof l.glow === 'number' ? { size: l.glow } : l.glow; const sz = Array.isArray(gw.size) ? gw.size : [gw.size || 0.3, gw.size || 0.3];
        const cl = lin3(gw.color || l.color || [1, 1, 1]); const k = (gw.intensity ?? 3) * (l._f ?? 1); const p = gw.pos || l.pos; const f = cam.f;
        gl.uniform3f(PG.u.u_c, p[0] - f[0] * 0.05, p[1] - f[1] * 0.05, p[2] - f[2] * 0.05); gl.uniform2f(PG.u.u_sz, sz[0], sz[1]); gl.uniform1i(PG.u.u_rect, gw.rect ? 1 : 0);
        gl.uniform3f(PG.u.u_col, cl[0] * k, cl[1] * k, cl[2] * k); gl.drawArrays(gl.TRIANGLES, 0, 6); st.draws++; }
      gl.useProgram(P.p);
    }
    // 7) 충돌 덮개
    if (o.overlay && overlay) {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.uniform1i(u.u_kind, KIND.overlay); gl.uniform4fv(u.u_color, [1, 1, 1, 1]); gl.uniform4fv(u.u_st, [1, 1, 0, 0]); gl.uniform1f(u.u_cutoff, -1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, overlay.mesh ? white.tex : overlay.tex); gl.uniform1i(u.u_hasTex, 1);
      gl.bindVertexArray(overlay.vao);
      if (overlay.mesh) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.drawElements(gl.TRIANGLES, overlay.count, gl.UNSIGNED_INT, 0); }
      else gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    R.mark('alphaGlow');
    // 8) 후처리 → 화면
    const dof = dofConfig(map, cam, dtF, W, H, urp); R.dofState = dof;
    st.lights = R.lightStats.used; st.lightsTotal = R.lightStats.total; st.pshadow = usePs;
    if (urp) { PF.exposure = R.postExposure ?? 1; PF.bloom = R.bloom; PF.mark = R.mark; PF.finish(post, OW, OH, dof); R.mark('uber'); st.bloomMips = PF.stats.bloomMips; st.dof = PF.stats.dof; }
    st.scale = +rs.toFixed(2); st.samples = urp ? PF.samples : 0; st.quality = R.quality;
    return st;
  };
  /* ---------- 품질 단계 · 동적 해상도 (2026-12-07 HD-2D 최적화) ----------
     R.setQuality('high' | 'medium' | 'phone' | 'auto'): 겹마다 무거운 손잡이를 한 번에 — 내부 해상도 · MSAA · DOF 탭 · 점광원 상한.
     'auto' = 화면 픽셀 수로 고르고(작은 화면은 high) + 동적 해상도(목표 fps 를 못 맞추면 내부 해상도를 0.05 씩 내리고, 넉넉하면 천천히 올림 · 시작 · 맵 바꾼 뒤 3초는 안 셈) */
  const QP = {
    high: { scale: 1, samples: 4, dofTaps: 24, maxLights: 16, pointShadowMax: 4, pointShadowSize: 512 },
    medium: { scale: 1, samples: 0, dofTaps: 16, maxLights: 12, pointShadowMax: 3, pointShadowSize: 512 },   /* 기기 픽셀 2배 이상이면 MSAA 없어도 계단이 거의 안 보임 */
    phone: { scale: 1, samples: 0, dofTaps: 12, maxLights: 8, pointShadowMax: 2, pointShadowSize: 256 },   /* 내부 해상도는 동적 해상도가 필요할 때만 내림(도트가 무르지 않게) · 점광원 그림자 2개 × 256²(12-08) */
    low: { scale: 0.8, samples: 0, dofTaps: 8, maxLights: 6, pointShadowMax: 0, pointShadowSize: 256 },   /* (12-08) 그림자 끔 · 내부 해상도 0.8 — 오래된 폰 · 자동 단계가 최소 해상도에서도 못 맞출 때 */
  };
  R.quality = 'high'; R.autoRes = null; R.scale = 1;
  if (opt.quality) R.setQuality_pending = opt.quality;   /* createMapRenderer(cv, { quality: 'auto' }) — 아래 setQuality 정의 뒤 적용 */
  R.setQuality = (q, o2 = {}) => {
    let name = q; if (q === 'auto') { const px = o2.px || (canvas.width || 1) * (canvas.height || 1); name = px > 2.2e6 ? 'medium' : 'high'; if (o2.mobile || /Android|iPhone|iPad/i.test(navigator.userAgent)) name = 'phone'; }
    const p = { ...(QP[name] || QP.high), ...(o2.over || {}) }; R.quality = name;
    R.scale = p.scale; R.dofTaps = p.dofTaps; R.maxLights = Math.min(16, p.maxLights); R.pointShadowMax = p.pointShadowMax; R.pointShadowSize = p.pointShadowSize; if (PF.ok) PF.samples = Math.min(p.samples, PF.maxSamples ?? 4);
    R.autoRes = q === 'auto' || o2.autoRes ? { target: o2.target || 55, min: o2.min ?? 0.6, max: p.scale, ema: 0, last: 0, changed: 0, bad: 9, t0: performance.now() } : null;
    return name;
  };
  if (R.setQuality_pending) { R.setQuality(R.setQuality_pending, { px: (canvas.clientWidth || innerWidth) * (canvas.clientHeight || innerHeight) * (window.devicePixelRatio || 1) ** 2, ...(opt.qualityOpt || {}) }); delete R.setQuality_pending; }
  /* 동적 해상도: 매 렌더 사이 시간(EMA)으로 — 목표보다 8% 느리면 0.5초마다 −0.05, 목표 안이면 4초마다 +0.05(바로 앞에서 느렸던 값은 15초 동안 건너뜀) */
  function autoTick(px) {
    const A = R.autoRes; if (!A) return; const now = performance.now(); const dt = A.last ? now - A.last : 0; A.last = now; if (!dt || dt > 250) return;
    if (now - A.t0 < 3000 || (R._buildAt && now - R._buildAt < 3000)) { A.ema = 0; return; }   /* 시작 · 맵 바꾼 뒤 3초는 불러오기 끊김이라 안 셈 */
    A.ema = A.ema ? A.ema * 0.9 + dt * 0.1 : dt; const budget = 1000 / A.target;
    if (A.ema > budget * 1.08 && now - A.changed > 500 && R.scale > A.min + 1e-3) { A.bad = R.scale; A.badAt = now; R.scale = Math.max(A.min, +(R.scale - 0.05).toFixed(2)); A.changed = now; A.ema = budget; }
    else if (A.ema < budget * 0.97 && now - A.changed > 4000 && R.scale < A.max - 1e-3) { const up = +(R.scale + 0.05).toFixed(2); if (!(up >= A.bad && now - (A.badAt || 0) < 15000)) { R.scale = Math.min(A.max, up); A.changed = now; } }
  }
  R.invalidate = () => { S = null; };
  R.debugTextures = () => [...texCache.entries()].map(([k, t]) => [k, t.ready, !!t.err, t.w, t.h]);
  R.ready = () => Promise.all([...texCache.values()].map((t) => t.promise));
  return R;
}
