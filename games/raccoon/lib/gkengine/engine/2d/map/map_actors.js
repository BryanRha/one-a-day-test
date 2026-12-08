// engine/2d/map — 맵 위 캐릭터 · 이펙트 (맵 렌더러와 같은 GL · 같은 깊이 버퍼)
// 아바타 배치 렌더러(engine/2d/avatar/batch_gl.js)와 이펙트(fx_player · fx_render)를 고치지 않고 그대로 가져다 쓴다.
//   - 같은 캔버스의 WebGL2 문맥을 'GL 감싸기(Proxy)'로 넘김 → 배치 렌더러가 화면(null) · 자기 선형 버퍼에 그리려 하면 지금 맵 타깃으로 돌리고,
//     화면 지우기 · 마지막 감마 옮겨 그리기(전체 화면 삼각형)는 건너뜀. 배치 쪽 텍스처 단위 묶음은 기억했다가 그리기 전에 되살림(맵이 같은 단위를 씀).
//   - 앞뒤 가림: 배치 셰이더는 z = 0 으로 그림 → 캐릭터마다 gl.depthRange(d, d) 로 깊이 버퍼 값을 '발 위치 깊이'로 고정해 따로 그림.
//     원작처럼 카메라를 보는 빌보드(발 기준) — 서 있는 몸 전체가 발과 같은 시선 깊이. 발이 땅에 묻히지 않게 카메라 쪽으로 bias 만큼 당김.
//   - 크기: 화면에서 월드 1m 가 몇 px 인지(발 위치에서 카메라 위 방향 1m 투영) × UpSize(원작 PC 1.4) ÷ 아바타 ppu(50).
//   - 조명: 원작 SpriteCharacterLit = 그림 × 해 색 × 반사 램버트(N·L × 0.5 + 0.5), 주변광 없음 → 섞기 상수 색(CONSTANT_COLOR)으로 곱함(1 넘으면 더하기로 한 번 더).
//   - 발밑 그림자: 바닥에 붙은 사각형(월드 정점 → 깊이 정확) · 가운데 진한 원형. (shadowMode 'blob' — 원작 · 기본)
//   - 실루엣 그림자(2026-12-07 HD-2D · shadowMode 'silhouette' 또는 map.env.actorShadow.mode): 스프라이트 알파를 해/달 방향으로 바닥에 눕힘.
//     배치 렌더러 setClip 으로 '스프라이트 px → 바닥 위 월드 점 → 클립' 행렬 하나(깊이까지 정확) · 섞기 MAX 로 장면 알파 칸에 그림자 양을 모음(겹쳐도 두 번 어두워지지 않음)
//     → 전체 화면 한 번 dst × (1 − 알파). 세기 = 맵 그림자 세기 × 해가 차지하는 몫(주변광 대비) · 높을수록 흐림. 가까운 점광원이 세면 반대쪽으로 짧은 그림자 하나 더.
//   - 점광원: 맵이 고른 점광원(ctx.lights · 깜빡임 포함)을 가슴 높이에서 받아 캐릭터 색에 더함(원작 URP 감쇠) · 가장 센 빛 쪽 가장자리 1도트 림 라이트(선택)
//   - 초점: 주인공(item.player) 위치를 ctx.focus 로 알려 맵 DOF 가 따라가게
// 사용:
//   const AR = createActorRenderer(mapR, { fxLib });   AR.add(actorItem) …
//   mapR.render(map, cam, { packs, extra: (gl, ctx) => AR.draw(ctx, items, dt) });
//   item = { kind: 'avatar', avatar, pos:[x,y,z], up: 1.4, tint?: [r,g,b] } | { kind: 'fx', world, inst, pos:[x,y,z] | follow: () => [x,y,z], up?: 1.4, ground? }
import { createBatchRenderer } from '../avatar/batch_gl.js';

const SH_VS = `#version 300 es
in vec3 a; uniform mat4 u_vp; uniform vec4 u_c; out vec2 v;
void main(){ v = a.xz; gl_Position = u_vp * vec4(u_c.x + a.x * u_c.w, u_c.y + 0.03, u_c.z + a.z * u_c.w * 0.75, 1.0); }`;
const SH_FS = `#version 300 es
precision mediump float; in vec2 v; uniform float u_a; out vec4 o;
void main(){ float r = dot(v, v); if (r > 1.0) discard; float k = (1.0 - r); o = vec4(0.0, 0.0, 0.0, k * k * u_a); }`;

export function createActorRenderer(mapR, opt = {}) {
  const real = mapR.gl;
  /* ---------- GL 감싸기 ---------- */
  const ST = { embed: false, target: null, ours: new Set(), want: null, prog: null, finProg: null, binds: new Map(), active: real.TEXTURE0 };
  const memo = new Map();
  const H = {
    createFramebuffer: () => { const f = real.createFramebuffer(); ST.ours.add(f); return f; },
    bindFramebuffer: (t, fb) => { ST.want = fb; real.bindFramebuffer(t, ST.embed && (fb === null || ST.ours.has(fb)) ? ST.target : fb); },
    framebufferTexture2D: (...a) => { if (ST.embed && ST.want && ST.ours.has(ST.want)) { real.bindFramebuffer(a[0], ST.want); real.framebufferTexture2D(...a); real.bindFramebuffer(a[0], ST.target); } else real.framebufferTexture2D(...a); },
    clear: (m) => { if (!ST.embed) real.clear(m); },
    useProgram: (p) => { ST.prog = p; real.useProgram(p); },
    getUniformLocation: (p, n) => { if (n === 't') ST.finProg = p; return real.getUniformLocation(p, n); },   /* 배치 렌더러의 '감마 옮겨 그리기' 프로그램만 이 이름을 씀 */
    drawArrays: (m, f, c) => { if (ST.embed && ST.prog === ST.finProg && c === 3) return; real.drawArrays(m, f, c); },
    activeTexture: (u) => { ST.active = u; real.activeTexture(u); },
    bindTexture: (t, tex) => { ST.binds.set(ST.active + ':' + t, [ST.active, t, tex]); real.bindTexture(t, tex); },
    blendFunc: (s, d) => { if (!ST.embed) real.blendFunc(s, d); },   /* 섞기는 이 모듈이 정함(캐릭터 조명 곱) */
  };
  const proxy = new Proxy(real, { get(t, k) {
    if (H[k]) return H[k];
    const v = t[k]; if (typeof v !== 'function') return v;
    let f = memo.get(k); if (!f) { f = v.bind(t); memo.set(k, f); } return f;
  } });
  const fakeCanvas = { get width() { return real.canvas.width; }, set width(v) {}, get height() { return real.canvas.height; }, set height(v) {}, getContext: () => proxy };
  const B = createBatchRenderer(fakeCanvas, { prefer: 'webgl2', linear: true });
  function restoreBinds() { for (const [u, t, tex] of ST.binds.values()) { real.activeTexture(u); real.bindTexture(t, tex); } real.activeTexture(real.TEXTURE0); }

  /* 발밑 그림자 프로그램 */
  const sp = real.createProgram();
  for (const [t, s] of [[real.VERTEX_SHADER, SH_VS], [real.FRAGMENT_SHADER, SH_FS]]) { const sh = real.createShader(t); real.shaderSource(sh, s); real.compileShader(sh); real.attachShader(sp, sh); }
  real.bindAttribLocation(sp, 0, 'a'); real.linkProgram(sp);
  const su = { vp: real.getUniformLocation(sp, 'u_vp'), c: real.getUniformLocation(sp, 'u_c'), a: real.getUniformLocation(sp, 'u_a') };
  const svao = real.createVertexArray(); real.bindVertexArray(svao); const svb = real.createBuffer(); real.bindBuffer(real.ARRAY_BUFFER, svb);
  real.bufferData(real.ARRAY_BUFFER, new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, -1, 1, 0, 1, -1, 0, 1]), real.STATIC_DRAW);
  real.enableVertexAttribArray(0); real.vertexAttribPointer(0, 3, real.FLOAT, false, 0, 0); real.bindVertexArray(null);

  /* 실루엣 그림자 합성(전체 화면 삼각형: dst × (1 − dst 알파)) */
  const dp = real.createProgram();
  for (const [t, s] of [[real.VERTEX_SHADER, `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`], [real.FRAGMENT_SHADER, `#version 300 es
precision mediump float; out vec4 o; void main(){ o = vec4(0.0); }`]]) { const sh = real.createShader(t); real.shaderSource(sh, s); real.compileShader(sh); real.attachShader(dp, sh); }
  real.linkProgram(dp); const dvao = real.createVertexArray();

  const api = { batch: B, stats: { actors: 0, fx: 0, draws: 0, quads: 0, shadows: 0, rims: 0 }, ppu: opt.ppu || 50, bias: opt.bias ?? 0.6, fxBias: opt.fxBias ?? 1.0, groundBias: opt.groundBias ?? 2.5, shadow: opt.shadow !== false, light: opt.light !== false,
    shadowMode: opt.shadowMode || null, pointLights: opt.pointLights !== false, rim: opt.rim ?? null, pointGain: opt.pointGain ?? 1 };
  const back = [], front = [];
  const tmp = [0, 0, 0], tmp2 = [0, 0, 0];
  /* 월드 점 → [화면 px(기기), 1m 당 px] */
  function screen(ctx, p) {
    const c = ctx.cam; c.project(p[0], p[1], p[2], tmp); c.project(p[0] + c.u[0], p[1] + c.u[1], p[2] + c.u[2], tmp2);
    return [tmp[0] * ctx.dpr, tmp[1] * ctx.dpr, Math.hypot(tmp2[0] - tmp[0], tmp2[1] - tmp[1]) * ctx.dpr];
  }
  /* 시선 쪽으로 b 만큼 당긴 점의 깊이 버퍼 값 */
  function depthAt(ctx, p, b) { const f = ctx.cam.f; return Math.min(1, Math.max(0, ctx.winDepth(p[0] - f[0] * b, p[1] - f[1] * b, p[2] - f[2] * b))); }
  /* 원작 SpriteCharacterLit: 해 색 × 반사 램버트 — 법선 = 카메라 쪽 */
  function lightTint(ctx, map) {
    const env = map && map.env || {}; const L = (env.lights || []).filter((l) => l.kind === 'sun');
    const sun = L.find((l) => l.for === 'actor') || L[0]; if (!sun || !api.light) return [1, 1, 1];
    const d = sun.dir, n = ctx.cam.f; const ndl = -(d[0] * -n[0] + d[1] * -n[1] + d[2] * -n[2]) / Math.hypot(...d);
    const hl = Math.min(1, Math.max(0, ndl * 0.5 + 0.5)); const g = (v) => Math.pow(v, 2.2);
    /* 세기(intensity)는 뺌 [근사]: 원작 그대로(1.5) 곱하면 노출 +0.5EV · ACES 뒤 녹화보다 하얗게 뜸 — 원작 캐릭터 레이어 · 정점색2 보정 값을 못 찾음. lightGain 으로 조절 */
    return sun.color.slice(0, 3).map((v) => g(v) * (api.lightGain ?? 1) * hl);
  }
  function blend(gl, t, add) {
    gl.enable(gl.BLEND); gl.blendColor(Math.min(1, t[0]), Math.min(1, t[1]), Math.min(1, t[2]), 1);
    if (add) gl.blendFuncSeparate(gl.CONSTANT_COLOR, gl.ONE, gl.ZERO, gl.ONE);
    else gl.blendFuncSeparate(gl.CONSTANT_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  /* 점광원 받기: 가슴 높이 점 · 원작 URP 감쇠 × 반사 램버트(법선 = 카메라 쪽) → [색 합, 가장 센 광원, 그 몫] */
  function pointTint(ctx, it) {
    const Ls = api.pointLights && api.light ? ctx.lights || [] : []; const out = [0, 0, 0]; let best = null, bestL = 0; if (!Ls.length) return [out, null, 0];
    const k = (it.up || 1.4) / 1.4; const c = [it.pos[0], it.pos[1] + 0.75 * k, it.pos[2]]; const n = ctx.cam.f; const g = (v) => Math.pow(Math.max(v, 0), 2.2);
    for (const l of Ls) { const r = l.range || 5, dx = l.pos[0] - c[0], dy = l.pos[1] - c[1], dz = l.pos[2] - c[2], d2 = dx * dx + dy * dy + dz * dz; const f = d2 / (r * r); if (f >= 1) continue;
      const s = 1 - f * f, at = s * s / Math.max(d2, 1), d = Math.sqrt(d2) || 1;   /* 캐릭터는 점보다 큼 — 1m 안쪽은 1m 로(바로 옆에서 하얗게 타지 않게) */ const hl = Math.min(1, Math.max(0, -(dx * n[0] + dy * n[1] + dz * n[2]) / d * 0.5 + 0.5));
      const vis = (l.spot || l.shadow) && ctx.R && ctx.R.lightVis ? ctx.R.lightVis(l, c) : 1; if (vis <= 0) continue;   /* (12-08) 스포트 원뿔 · 점광원 그림자 속이면 덜 받음 */
      const it2 = (l.intensity ?? 1) * (l._f ?? 1) * at * hl * api.pointGain * vis; const col = (l.color || [1, 1, 1]);
      out[0] += g(col[0]) * it2; out[1] += g(col[1]) * it2; out[2] += g(col[2]) * it2; const lum = it2 * (0.3 * g(col[0]) + 0.6 * g(col[1]) + 0.1 * g(col[2])); if (lum > bestL) { bestL = lum; best = l; } }
    for (let i = 0; i < 3; i++) out[i] = out[i] / (1 + out[i] * 0.35);   /* 부드러운 무릎(여러 빛이 겹쳐도 도트 색이 남게) */
    return [out, best, bestL];
  }
  function drawAvatar(ctx, it, tint) {
    const gl = real; const [sx, sy, ppm] = screen(ctx, it.pos); const s = ppm * (it.up || 1.4) / api.ppu;
    const list = it._ql; if (!list || !list.length) return;
    gl.depthRange(...Array(2).fill(depthAt(ctx, it.pos, api.bias))); gl.depthMask(true);
    const pt = it._pt; const lit = pt && pt[2] > 0; if (lit) tint = tint.map((v, i) => v + pt[0][i]);
    const t = it.tint ? tint.map((v, i) => v * it.tint[i]) : tint;
    /* 림 라이트: 가장 센 점광원이 화면에서 있는 쪽 가장자리 1도트를 그 빛 색으로 더함 */
    const rimOn = api.rim ?? !!(ctx.map && ctx.map.env && ctx.map.env.actorRim); let rim = null;
    if (rimOn && pt && pt[1] && pt[2] > 0.04 && pt[1].rim !== false) {
      const l = pt[1]; const a = ctx.cam.project(it.pos[0], it.pos[1] + 0.75 * (it.up || 1.4) / 1.4, it.pos[2], [0, 0, 0]); const b = ctx.cam.project(l.pos[0], l.pos[1], l.pos[2], [0, 0, 0]);
      let dx = b[0] - a[0], dy = b[1] - a[1]; const dl = Math.hypot(dx, dy);
      if (dl > 2) { dx /= dl; dy /= dl; const g = (v) => Math.pow(Math.max(v, 0), 2.2); const k = Math.min(1.6, pt[2] * 1.5) * (ctx.map.env.actorRim?.strength ?? 1);
        rim = { p: [Math.round(dx * 1.4), Math.round(dy * 1.4), k], col: (l.color || [1, 1, 1]).map(g) }; }
    }
    if (lit && api.oneDraw !== false) {   /* 점광원을 받는 캐릭터: 색 곱(1 넘어도) + 림을 한 번에(배치 모드 3). 예전 '1 넘는 몫 더하기' 두 번째 그리기는 파츠가 겹친 곳(머리 밑 얼굴)이 더해져 비쳐 보였음 → 이 길은 그 버그도 없음 */
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      B.setTint(t); B.setMode(3, rim ? rim.p : [0, 0, 0]); if (rim) B.setRimColor(rim.col);
      restoreBinds(); B.begin(ctx.W, ctx.H, 1, [0, 0, 0, 0]); B.quads(list, sx, sy, s); B.end(); B.setMode(0);
      api.stats.draws++; api.stats.quads += list.length; if (rim) api.stats.rims++; return;
    }
    blend(gl, t, false); B.begin(ctx.W, ctx.H, 1, [0, 0, 0, 0]); B.quads(list, sx, sy, s); B.end(); api.stats.draws++; api.stats.quads += list.length;
    const over = t.map((v) => Math.max(0, v - 1));
    if (over[0] + over[1] + over[2] > 0.01) { real.depthMask(false); blend(gl, over, true); restoreBinds(); B.begin(ctx.W, ctx.H, 1, [0, 0, 0, 0]); B.quads(list, sx, sy, s); B.end(); api.stats.draws++; }
    if (rim) {
      real.depthMask(false); real.enable(real.BLEND); real.blendFuncSeparate(real.ONE, real.ONE, real.ZERO, real.ONE);
      B.setMode(2, rim.p); B.setRimColor(rim.col); restoreBinds(); B.begin(ctx.W, ctx.H, 1, [0, 0, 0, 0]); B.quads(list, sx, sy, s); B.end(); B.setMode(0);
      api.stats.draws++; api.stats.rims++;
    }
  }
  /* ---------- 실루엣 그림자 ---------- */
  const lin3 = (c) => c.slice(0, 3).map((v) => Math.pow(Math.max(v, 0), 2.2)); const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  function shadowCfg(map) {
    const env = (map && map.env) || {}; const as = env.actorShadow || {};
    const mode = api.shadowMode || as.mode || 'blob';
    const sun = (env.lights || []).find((l) => l.kind === 'sun' && l.for !== 'actor');
    let strength = as.strength;
    if (strength == null && sun) { /* 맵 그림자처럼: 그림자 = 해 몫이 빠진 밝기 → 세기 × 해 / (해 + 주변광) */
      const d = sun.dir, dl = Math.hypot(...d); const ndl = Math.max(0, -d[1] / dl); const sl = lum(lin3(sun.color)) * (sun.intensity ?? 1) * ndl;
      const am = env.ambient ? lum(env.ambient.sky || [1, 1, 1]) : 0.6; strength = Math.min(0.85, Math.max(0.15, (env.shadowStrength ?? 0.75) * sl / (sl + am + 1e-4))); }
    return { mode, sun, strength: strength ?? 0.45, length: as.length ?? 1, maxLength: as.maxLength ?? 2.2, soft: as.soft ?? 1, point: as.point !== false, pointStrength: as.pointStrength ?? 0.5 };
  }
  const M = new Float32Array(16);
  /* 스프라이트 px(x 오른쪽 · y 아래, 발 = 0) → 바닥 그림자 → 클립. D = 빛 방향(아래로), 실루엣 판은 그림자 방향에 수직 */
  function shadowClip(ctx, it, D, len) {
    const vp = ctx.vp, cam = ctx.cam, mpp = (it.up || 1.4) / api.ppu;
    let hx = D[0], hz = D[2]; const hl = Math.hypot(hx, hz); const dy = Math.min(-0.05, D[1] / (Math.hypot(...D) || 1));
    let ratio = hl > 1e-4 ? (hl / (Math.hypot(...D) || 1)) / -dy : 0; ratio = Math.min(len.maxLength, Math.max(0.3, ratio * len.length));
    if (hl > 1e-4) { hx /= hl; hz /= hl; } else { const fl = Math.hypot(cam.f[0], cam.f[2]) || 1; hx = cam.f[0] / fl; hz = cam.f[2] / fl; }
    let ax = hz, az = -hx; if (ax * cam.r[0] + az * cam.r[2] < 0) { ax = -ax; az = -az; }
    const col = (x, y, z, w, o) => { for (let i = 0; i < 4; i++) M[o + i] = vp[i] * x + vp[4 + i] * y + vp[8 + i] * z + vp[12 + i] * w; };
    col(ax * mpp, 0, az * mpp, 0, 0); col(-hx * ratio * mpp, 0, -hz * ratio * mpp, 0, 4); M[8] = M[9] = M[10] = M[11] = 0; col(it.pos[0], it.pos[1] + 0.03, it.pos[2], 1, 12);
    return M;
  }
  /* 그림자가 닿는 화면 칸(TILE px) 표시 → 가로로 이은 구간들. 알파 지우기 · 어둡게 하기를 이 구간에만(전체 화면 MSAA HDR 두 번 → 그림자 둘레만) */
  const TILE = 64; let tiles = null, tW = 0, tH = 0;
  function markTiles(ctx, M, list) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of list) { if (q.x < x0) x0 = q.x; if (q.y < y0) y0 = q.y; if (q.x + q.w > x1) x1 = q.x + q.w; if (q.y + q.h > y1) y1 = q.y + q.h; }
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const w = M[3] * x + M[7] * y + M[15]; if (w <= 1e-6) { a = b = -1e9; c = d = 1e9; break; }
      const px = ((M[0] * x + M[4] * y + M[12]) / w * 0.5 + 0.5) * ctx.W, py = ((M[1] * x + M[5] * y + M[13]) / w * 0.5 + 0.5) * ctx.H;
      if (px < a) a = px; if (px > c) c = px; if (py < b) b = py; if (py > d) d = py; }
    const tx0 = Math.max(0, Math.floor((a - 2) / TILE)), tx1 = Math.min(tW - 1, Math.floor((c + 2) / TILE)), ty0 = Math.max(0, Math.floor((b - 2) / TILE)), ty1 = Math.min(tH - 1, Math.floor((d + 2) / TILE));
    if (tx0 > tx1 || ty0 > ty1) return false;
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) tiles[y * tW + x] = 1; return true;
  }
  function tileRuns(ctx) { const out = []; for (let y = 0; y < tH; y++) { let x = 0; while (x < tW) { if (!tiles[y * tW + x]) { x++; continue; } let e = x; while (e + 1 < tW && tiles[y * tW + e + 1]) e++;
    const last = out[out.length - 1];   /* 위 줄과 같은 가로 구간이면 세로로 이어 붙임 */
    if (last && last[0] === x * TILE && last[2] === (e + 1) * TILE - x * TILE && last[1] + last[3] === y * TILE) last[3] += TILE; else out.push([x * TILE, y * TILE, (e + 1) * TILE - x * TILE, TILE]); x = e + 1; } }
    return out; }
  function drawSilhouettes(ctx, items, cfg) {
    const gl = real; const lin = !!ctx.linear && !api.silDirect; let n = 0;
    const ptCfg = { ...cfg, maxLength: Math.min(cfg.maxLength, 1.2) };   /* 점광원 그림자는 짧게 */
    /* 1) 그릴 그림자 목록 + 화면 칸 */
    tW = Math.ceil(ctx.W / TILE); tH = Math.ceil(ctx.H / TILE); if (!tiles || tiles.length < tW * tH) tiles = new Uint8Array(tW * tH); else tiles.fill(0, 0, tW * tH);
    const jobs = [];
    const add = (it, D, a, c = cfg) => { const M = shadowClip(ctx, it, D, c).slice(); if (markTiles(ctx, M, it._ql)) jobs.push([it, M, a]); };
    for (const it of items) {
      if (it.kind !== 'avatar' || it.shadow === false || !it._ql || !it._ql.length) continue;
      if (cfg.sun) add(it, cfg.sun.dir, cfg.strength);
      const pt = it._pt; if (cfg.point && pt && pt[1] && pt[2] > 0.08) {   /* 가까운 점광원: 빛 → 가슴 방향으로 짧게(빛이 낮으면 길어짐 → 최대 길이로 자름) */
        const l = pt[1], k = (it.up || 1.4) / 1.4; const D = [it.pos[0] - l.pos[0], Math.min(it.pos[1] + 1.1 * k - l.pos[1], -0.3), it.pos[2] - l.pos[2]];
        add(it, D, Math.min(0.75, pt[2] * cfg.pointStrength) * (cfg.sun ? 1 : 1.2), ptCfg); }
    }
    api.stats.shadows = 0; if (!jobs.length) return;
    const runs = api.silTiles === false ? [[0, 0, ctx.W, ctx.H]] : tileRuns(ctx); api.stats.silRuns = runs.length;
    let area = 0; for (const r of runs) area += r[2] * r[3]; api.stats.silArea = +(area / (ctx.W * ctx.H)).toFixed(3);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.depthRange(0, 1); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); gl.enable(gl.BLEND);
    if (lin) { gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 0); gl.enable(gl.SCISSOR_TEST); for (const r of runs) { gl.scissor(r[0], r[1], r[2], r[3]); gl.clear(gl.COLOR_BUFFER_BIT); } gl.disable(gl.SCISSOR_TEST);
      gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
    else gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);   /* 부동소수 타깃이 없으면 바로 곱(겹친 곳은 조금 더 어두움) */
    for (const [it, M, a] of jobs) { B.setClip(M); B.setMode(1, [a, cfg.soft]); restoreBinds(); B.begin(ctx.W, ctx.H, 1, [0, 0, 0, 0]); B.quads(it._ql, 0, 0, 1); B.end(); n++; }
    B.setClip(null); B.setMode(0);
    if (lin) {   /* 모은 알파만큼 어둡게(그림자 구간만) */
      gl.colorMask(true, true, true, false); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_DST_ALPHA); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(dp); gl.bindVertexArray(dvao); gl.enable(gl.SCISSOR_TEST); for (const r of runs) { gl.scissor(r[0], r[1], r[2], r[3]); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.SCISSOR_TEST);
      gl.bindVertexArray(null); gl.colorMask(true, true, true, true); gl.enable(gl.DEPTH_TEST);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.blendEquation(gl.FUNC_ADD); api.stats.shadows = n;
  }
  function drawFx(ctx, it, ground) {
    const gl = real; const p = it.follow ? it.follow() : it.pos; const [sx, sy, ppm] = screen(ctx, p); const s = ppm * (it.up || 1.4) / api.ppu;
    const W = it.world, keep = W.insts.slice(); W.insts.length = 0; W.insts.push(it.inst);
    back.length = 0; front.length = 0; W.quads(back, front); W.insts.length = 0; for (const x of keep) W.insts.push(x);
    const L = ground ? back : front; if (!L.length) return;
    gl.depthRange(...Array(2).fill(depthAt(ctx, p, ground ? api.groundBias : api.fxBias))); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    restoreBinds(); B.begin(ctx.W, ctx.H, 1, [0, 0, 0, 0]); B.setTime(W.time); B.fx(L, W.lib, sx, sy, s); B.end(); api.stats.draws++; api.stats.quads += L.length;
  }
  function cullOn() { return api.cull !== false; }
  /* 이펙트 화면 밖(기준점 둘레 8m 폭) — 걸러내기 끄면 늘 그림 */
  function fxOff(ctx, it) { if (!cullOn()) return false; const p = it.follow ? it.follow() : it.pos; const [sx, sy, ppm] = screen(ctx, p); const k = ppm * 8; return sx < -k || sx > ctx.W + k || sy < -k || sy > ctx.H + k; }
  function drawShadows(ctx, items) {
    const gl = real; gl.useProgram(sp); gl.bindVertexArray(svao); gl.uniformMatrix4fv(su.vp, false, ctx.vp); gl.uniform1f(su.a, 0.42);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.depthRange(0, 1);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
    for (const it of items) if (it.kind === 'avatar' && it.shadow !== false && !it._cull) { gl.uniform4f(su.c, it.pos[0], it.pos[1], it.pos[2], (it.shadowSize || 0.45) * (it.up || 1.4) / 1.4); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindVertexArray(null);
  }
  /* 맵 렌더러 extra 에서 부름 — ctx = map_gl 이 넘기는 것 */
  api.draw = (ctx, items, map) => {
    const gl = real; const st = api.stats; st.actors = 0; st.fx = 0; st.draws = 0; st.quads = 0;
    gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(api.depthTest === false ? gl.ALWAYS : gl.LEQUAL);   /* depthTest=false 는 가림 검사용(맵에 안 가려진 모양) */
    const pl = items.find((it) => it.player && it.kind === 'avatar'); if (pl) ctx.focus = pl.pos;   /* 맵 DOF 초점 */
    st.shadows = 0; st.rims = 0;
    /* 화면 밖 걸러내기(api.cull · 기본 켬 · 같은 장면에서 켬/끔 픽셀 같음 확인): 발 위치 화면 점 둘레(키 3m · 그림자 길이 여유) 밖이면 몸 · 그림자 · 빛 계산 건너뜀 */
    const mW = ctx.W, mH = ctx.H; let culled = 0;
    for (const it of items) if (it.kind === 'avatar') { const q = it._ql || (it._ql = []); q.length = 0; it._cull = false;
      if (cullOn()) { const [sx, sy, ppm] = screen(ctx, it.pos); const k = ppm * 3.2 * (it.up || 1.4) / 1.4; if (sx < -k || sx > mW + k || sy < -k * 0.6 || sy > mH + k * 1.2) { it._cull = true; it._pt = null; culled++; continue; } }
      it.avatar.quads(0, 0, q); it._pt = pointTint(ctx, it); }
    st.culled = culled;
    const sc = api.shadow ? shadowCfg(map) : null;
    if (sc && sc.mode !== 'silhouette') drawShadows(ctx, items);
    ST.embed = true; ST.target = ctx.fbo;
    B.setLinear(!!ctx.linear);
    restoreBinds();
    mapR.mark && mapR.mark('actorPrep');
    if (sc && sc.mode === 'silhouette') { drawSilhouettes(ctx, items, sc); mapR.mark && mapR.mark('silhouette'); }
    gl.depthFunc(api.depthTest === false ? gl.ALWAYS : gl.LEQUAL);
    const tint = lightTint(ctx, map);
    /* 바닥 이펙트(바닥 빌보드 · 데칼) 먼저 */
    for (const it of items) if (it.kind === 'fx' && it.inst.alive && !fxOff(ctx, it)) { drawFx(ctx, it, true); }
    /* 깊이 먼 것부터(같은 깊이 테스트라도 반투명 가장자리가 맞게) */
    const c = ctx.cam;
    for (const it of items) { const p = it.follow ? it.follow() : it.pos; it._d = c.depth(p[0], p[1], p[2]) - (it.kind === 'fx' ? api.fxBias : 0); }
    const order = items.filter((it) => (it.kind === 'avatar' ? !it._cull : it.inst.alive && !fxOff(ctx, it))).sort((a, b) => b._d - a._d);
    for (const it of order) { restoreBinds(); if (it.kind === 'avatar') { drawAvatar(ctx, it, tint); st.actors++; } else { drawFx(ctx, it, false); st.fx++; } }
    ST.embed = false; gl.depthRange(0, 1); gl.depthMask(true); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.fbo);
  };
  return api;
}
