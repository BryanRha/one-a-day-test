/* 엔진 공통 — 이펙트(fx_player 사각형 목록) 그리기: WebGL2 프로그램 + Canvas2D 폴백. batch_gl 이 가져다 같은 캔버스 · 같은 프레임에 끼워 그린다.
   셰이더 = 원작 슈퍼캣 이펙트 셰이더(supercat_fx_maincustom · compact) 의 GLES3 조각을 읽고 옮긴 수식
     main UV  = 회전(_Main_Rotate) · 비틀기(_Main_Twist) · 노이즈 밀기(노이즈 텍스처 × 마스크 − 0.5) × 커스텀1.x × _Main_Noise_Multi → × 커스텀2.zw + 커스텀2.xy + 흐름(_Main_Speed × 시간)
     디졸브  = (_Dissolve_Tex × 마스크^pow × multi) × main.a + 커스텀1.y − 경도 → /(1−경도) → smoothstep
     알파    = 디졸브 × main.a × 정점색.a × clamp(커스텀1.y, 1, 100)
     색      = main.rgb × (max(커1.z,0) − max(커1.w,0)) + max(커1.w,0)  × 정점색.rgb  + (main.r × (min(커1.z,0) − min(커1.w,0)) + min(커1.w,0))
     compact = UV 회전 없음 · main = (uv + 노이즈) × _MainTex_ST.xy + _MainTex_ST.wz(원작 그대로 wz) · 디졸브 UV = fract((uv + 노이즈) × _Sprite_Tile) × 커2.zw + 흐름
     섞기    = 머티리얼 _SrcBlend/_DstBlend → 미리 곱한 알파 한 가지 섞기(ONE, ONE_MINUS_SRC_ALPHA)로 표현: 알파 = (rgb·a, a) · 더하기 = (rgb·a, 0) · One/One = (rgb, 0)
   텍스처: 이펙트 그림을 원본 그대로 2048² RGBA 텍스처 배열에 선반식으로 올리고, 반복(흐름)은 셰이더에서 fract 로 사각형 안을 감는다 */

const PAGE = 2048, MAT_W = 16, MAT_H = 4096, FL = 17;
const FAM = { main: 0, compact: 1, trail: 1, decal: 3, plain: 4 };   /* 트레일 셰이더는 compact 와 같은 속성(주 · 노이즈 · 디졸브) → compact 수식 */
const BL = { alpha: 0, add: 1, add1: 2, premul: 3, opaque: 4, screen: 1, mul: 0 };

const VS = `#version 300 es
in vec2 aPos; in vec2 aUV; in vec4 aCol; in vec4 aD1; in vec4 aD2; in float aMat;
uniform vec2 uView;
out vec2 vUV; out vec4 vColG; out vec4 vD1; out vec4 vD2; flat out int vMat;
void main() { vec2 p = aPos / uView * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); vUV = aUV; vColG = aCol; vD1 = aD1; vD2 = aD2; vMat = int(aMat + 0.5); }`;

const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2DArray uAtlas; uniform highp sampler2D uMat; uniform float uTime; uniform float uLinear; uniform float uLinOut;
in vec2 vUV; in vec4 vColG; in vec4 vD1; in vec4 vD2; flat in int vMat; out vec4 o;
vec4 M(int k) { return texelFetch(uMat, ivec2(k, vMat), 0); }
vec4 tex(vec4 r, float page, vec2 uv) {
  /* 감기: 사각형 폭 · 높이가 음수면 그 축은 늘림(Clamp — 원작 Texture2D WrapU/V) · 양수면 반복 */
  vec2 f = vec2(r.z < 0.0 ? clamp(uv.x, 0.0, 1.0) : fract(uv.x), r.w < 0.0 ? clamp(uv.y, 0.0, 1.0) : fract(uv.y)); r.zw = abs(r.zw); vec2 inset = vec2(0.5 / ${PAGE}.0);
  vec2 a = r.xy + vec2(f.x, 1.0 - f.y) * r.zw; a = clamp(a, r.xy + inset, r.xy + r.zw - inset);
  vec4 c = texture(uAtlas, vec3(a, page));
  if (uLinear > 0.5) c.rgb = pow(c.rgb, vec3(2.2));
  return c;
}
vec2 rot(vec2 c, float deg, float tw) { float s = sin(radians(deg)), k = cos(radians(deg)); vec2 r = vec2(dot(c, vec2(k, -s)), dot(c, vec2(s, k))) + 0.5; r.x = r.x + r.y * tw; return r; }
void main() {
  vec4 vCol = uLinear > 0.5 ? vec4(pow(vColG.rgb, vec3(2.2)), vColG.a) : vColG;
  vec4 rMain = M(0), pages = M(1), rNoise = M(2), rDiss = M(3), rDm = M(4), stMain = M(5), toNoise = M(6), toDiss = M(7), toDm = M(8);
  vec4 r9 = M(9), r10 = M(10), r11 = M(11), r12 = M(12), r13 = M(13), tint = M(14), r15 = M(15);
  int fam = int(r12.w + 0.5); int blend = int(r13.w + 0.5);
  vec2 uv = vUV; vec2 c = uv - 0.5;
  if (r13.z > 0.5) { float ang = atan(c.y, c.x) * 0.159155; c = vec2(ang, length(c) * 2.0) - 0.5; uv = c + 0.5; }
  vec4 col;
  float a;
  if (fam <= 1) {
    /* 노이즈 */
    float nv = 0.0;
    if (pages.y >= 0.0) {
      vec2 nu = fam == 0 ? rot(c, r9.z, r9.w) * toNoise.xy + fract(uTime * r10.zw) + toNoise.zw : uv * vD2.xy * toNoise.xy + fract(uTime * r10.zw) + toNoise.zw;
      nv = tex(rNoise, pages.y, nu).r * r15.w - 0.5;
    }
    vec2 mu;
    if (fam == 0) { mu = rot(c, r9.x, r9.y) + nv * vD1.x * r12.y; mu = mu * vD2.zw + vD2.xy + fract(uTime * r10.xy); }
    else { mu = (uv + nv * vD1.x * r12.y) * stMain.xy + stMain.wz; }
    vec4 m = pages.x >= 0.0 ? tex(rMain, pages.x, mu) : vec4(1.0);
    float D = 1.0;
    if (pages.z >= 0.0) {
      vec2 du;
      if (fam == 0) du = (rot(c, r11.z, 0.0) + nv * vD1.x * r12.z) * toDiss.xy + fract(uTime * r11.xy) + toDiss.zw;
      else du = (fract((uv + nv * vD1.x * r12.z) * r15.xy) * vD2.zw + fract(uTime * r11.xy)) * toDiss.xy + toDiss.zw;
      D = tex(rDiss, pages.z, du).r;
    }
    float fm = 1.0;
    if (pages.w >= 0.0) { vec2 dm = rot(c, r11.w, 0.0) * toDm.xy + toDm.zw; float k = pow(max(tex(rDm, pages.w, dm).r, 1e-4), r13.x) * r13.y; if (r15.z > 0.5) fm = k; else D *= k; }
    float h = r12.x; float t = clamp((D * m.a + vD1.y - h) / max(1e-4, 1.0 - h), 0.0, 1.0); t = min(t * t * (3.0 - 2.0 * t), 1.0);
    a = clamp(t * m.a * vCol.a * clamp(vD1.y, 1.0, 100.0) * fm, 0.0, 1.0);   /* _FINAL_MASK_DISSOLVE_MASK = 디졸브 마스크가 마지막 알파에 곱해짐 */
    vec3 rgb = m.rgb * (max(vD1.z, 0.0) - max(vD1.w, 0.0)) + max(vD1.w, 0.0);
    float lo = m.r * (min(vD1.z, 0.0) - min(vD1.w, 0.0)) + min(vD1.w, 0.0);
    col = vec4((rgb * vCol.rgb + lo) * (m.a >= 0.01 ? 1.0 : 0.0), a);
  } else {
    vec4 m = pages.x >= 0.0 ? tex(rMain, pages.x, uv * stMain.xy + stMain.zw + fract(uTime * r10.xy)) : vec4(1.0);
    /* 그 밖 셰이더(프레넬 · 트레일 등) [근사]: 주 텍스처가 없고 디졸브만 있으면 디졸브 R 을 모양(알파)으로 */
    if (pages.z >= 0.0) m.a *= tex(rDiss, pages.z, uv * toDiss.xy + toDiss.zw + fract(uTime * r11.xy)).r;
    col = m * vCol * tint; a = col.a;
  }
  if (a <= 0.002) discard;
  col.rgb = max(col.rgb, 0.0);
  if (uLinear > 0.5 && uLinOut < 0.5) col.rgb = pow(min(col.rgb, vec3(1.0)), vec3(1.0 / 2.2));   /* 선형 버퍼면 선형 그대로 내보냄(섞기는 하드웨어가 선형으로) */
  if (blend == 1) o = vec4(col.rgb * a, 0.0);
  else if (blend == 2) o = vec4(col.rgb, 0.0);
  else if (blend == 3) o = vec4(col.rgb, a);
  else if (blend == 4) o = vec4(col.rgb, 1.0);
  else o = vec4(col.rgb * a, a);
}`;

function compile(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }

export function createFxGL(gl, opt = {}) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  const ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  const st = FL * 4;
  [['aPos', 2, 0], ['aUV', 2, 2], ['aCol', 4, 4], ['aD1', 4, 8], ['aD2', 4, 12], ['aMat', 1, 16]].forEach(([n, k, off]) => { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, off * 4); });
  gl.bindVertexArray(null);
  const uView = gl.getUniformLocation(prog, 'uView'), uTime = gl.getUniformLocation(prog, 'uTime'), uLinear = gl.getUniformLocation(prog, 'uLinear'), uLinOut = gl.getUniformLocation(prog, 'uLinOut'); let linOut = 0;
  let linear = opt.fxLinear == null ? 1 : +opt.fxLinear;   /* 원작 URP 선형 색 공간 근사(텍스처 · 정점색 → 선형 계산 → 감마로) · 섞기는 감마 공간 */
  gl.useProgram(prog); gl.uniform1i(gl.getUniformLocation(prog, 'uAtlas'), 2); gl.uniform1i(gl.getUniformLocation(prog, 'uMat'), 3);
  const maxPages = opt.maxPages || 6;
  const atlas = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, PAGE, PAGE, maxPages);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const matTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, matTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, MAT_W, MAT_H);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.activeTexture(gl.TEXTURE0);
  let page = -1, sx = 0, sy = 0, sh = 0; const slots = new Map(); const stats = { fxImages: 0, fxPages: 0, fxMats: 0, fxQuads: 0, full: false };
  function alloc(w, h) {
    if (page < 0) { page = 0; stats.fxPages = 1; }
    if (sx + w + 2 > PAGE) { sy += sh + 2; sx = 0; sh = 0; }
    if (sy + h + 2 > PAGE) { if (page + 1 >= maxPages) { stats.full = true; return null; } page++; stats.fxPages = page + 1; sx = 0; sy = 0; sh = 0; }
    const r = [sx + 1, sy + 1, page]; sx += w + 2; sh = Math.max(sh, h); return r;
  }
  /* 흰 텍스처(유니티 기본 'white') */
  let white = null;
  function whiteSlot() { if (white) return white; const a = alloc(8, 8); const buf = new Uint8Array(8 * 8 * 4).fill(255); gl.activeTexture(gl.TEXTURE2); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, a[0], a[1], a[2], 8, 8, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf); gl.activeTexture(gl.TEXTURE0); white = [(a[0] + 2) / PAGE, (a[1] + 2) / PAGE, 4 / PAGE, 4 / PAGE, a[2]]; return white; }
  function slot(rec) {
    if (!rec || !rec.img) return null;
    let s = slots.get(rec); if (s !== undefined) return s;
    const im = rec.img; let w = im.naturalWidth || im.width, h = im.naturalHeight || im.height; let src = im;
    if (w > 1024 || h > 1024) { const k = 1024 / Math.max(w, h); const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); src = cv; w = cv.width; h = cv.height; }
    const a = alloc(w, h); if (!a) { slots.set(rec, null); return null; }
    gl.activeTexture(gl.TEXTURE2); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, a[0], a[1], a[2], w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.activeTexture(gl.TEXTURE0);
    s = [a[0] / PAGE, a[1] / PAGE, w / PAGE, h / PAGE, a[2]]; slots.set(rec, s); stats.fxImages++; return s;
  }
  let nMat = 0;
  const keyOf = new Map();
  function matRow(m, lib, fallbackImg) {
    if (!m && !fallbackImg) return -1;
    /* 머티리얼 × 주 텍스처 덮어쓰기(시트 스프라이트 모드 · 스프라이트 렌더러는 그 그림이 _MainTex) 마다 한 줄 */
    let km = keyOf.get(m || fallbackImg); if (!km) { km = new Map(); keyOf.set(m || fallbackImg, km); }
    const key2 = m ? (fallbackImg || null) : null;
    let r = km.get(key2); if (r !== undefined) return r;
    if (nMat >= MAT_H) return 0;
    const T = (n) => (m && m.tex[n] ? lib.img(m.tex[n].t) : null);
    const need = m ? ['main', 'main2', 'noise', 'diss', 'dmask'].map(T).filter(Boolean) : [fallbackImg];
    if (need.some((x) => !x.img)) return -2;        /* 아직 불러오는 중 */
    const mainRec = fallbackImg || (m ? (T('main') || T('main2')) : null);
    if (fallbackImg && !fallbackImg.img) return -2;
    const sM = mainRec ? slot(mainRec) : null, sN = slot(T('noise')), sD = slot(T('diss')), sDm = slot(T('dmask'));
    const p = m ? m.p : {};
    const row = new Float32Array(MAT_W * 4);
    const put = (k, a, b, c, d) => { row[k * 4] = a; row[k * 4 + 1] = b; row[k * 4 + 2] = c; row[k * 4 + 3] = d; };
    /* 감기 방식(원작 WrapU/V = 1 늘림)은 폭 · 높이 부호로 셰이더에 넘김 */
    const R = (s, rec) => { if (!s) return [0, 0, 0, 0]; const w = rec && lib.wrapOf ? lib.wrapOf(rec.name) : null; return [s[0], s[1], w && w[0] === 1 ? -s[2] : s[2], w && w[1] === 1 ? -s[3] : s[3]]; };
    put(0, ...R(sM, mainRec)); put(1, sM ? sM[4] : -1, sN ? sN[4] : -1, sD ? sD[4] : -1, sDm ? sDm[4] : -1);
    put(2, ...R(sN, T('noise'))); put(3, ...R(sD, T('diss'))); put(4, ...R(sDm, T('dmask')));
    const stm = m && (m.tex.main || m.tex.main2) ? (m.tex.main || m.tex.main2).st : [1, 1, 0, 0];
    put(5, stm[0], stm[1], stm[2], stm[3]);
    const to = (x, d) => x || d;
    const dst = m && m.tex.diss ? m.tex.diss.st : [1, 1, 0, 0];
    if (m && m.fam !== 'main') put(7, dst[0], dst[1], dst[2], dst[3]); else put(7, ...to(p.dissTO, [1, 1, 0, 0]));
    const nst = m && m.tex.noise ? m.tex.noise.st : [1, 1, 0, 0];
    if (m && m.fam === 'compact') put(6, nst[0], nst[1], nst[2], nst[3]); else put(6, ...to(p.noiseTO, [1, 1, 0, 0]));
    put(8, ...to(p.dmaskTO, [1, 1, 0, 0]));
    put(9, p.mainRot || 0, p.mainTwist || 0, p.noiseRot || 0, p.noiseTwist || 0);
    put(10, (p.mainSpd || [0, 0])[0], (p.mainSpd || [0, 0])[1], (p.noiseSpd || [0, 0])[0], (p.noiseSpd || [0, 0])[1]);
    put(11, (p.dissSpd || [0, 0])[0], (p.dissSpd || [0, 0])[1], p.dissRot || 0, p.dmaskRot || 0);
    put(12, p.hard == null ? 0.5 : p.hard, p.mainNoise == null ? 1 : p.mainNoise, p.dissNoise || 0, m ? FAM[m.fam] ?? 4 : 4);
    put(13, p.dmaskPow == null ? 1 : p.dmaskPow, p.dmaskMul == null ? 1 : p.dmaskMul, p.polar || 0, m ? BL[m.blend] ?? 0 : 0);
    const tc = p.color || [1, 1, 1, 1]; put(14, tc[0], tc[1], tc[2], tc[3]);
    const spt = p.spriteTile || [1, 1, 0, 0]; put(15, spt[0], spt[1], p.finalMask || 0, p.nmaskMul == null ? 1 : p.nmaskMul);
    if (!sM) row[4] = -1;
    r = nMat++;
    gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r, MAT_W, 1, gl.RGBA, gl.FLOAT, row); gl.activeTexture(gl.TEXTURE0);
    km.set(key2, r); stats.fxMats = nMat; return r;
  }
  let V = new Float32Array(FL * 4 * 4096), I = null, nq = 0;
  function ensure(n) { if (V.length >= n * FL * 4) return; const nv = new Float32Array(Math.max(n * 2, 8192) * FL * 4); nv.set(V); V = nv; }
  function indices(n) {
    if (I && I.length >= n * 6) return;
    I = new Uint32Array(Math.max(n, 8192) * 6); for (let q = 0, k = 0; q < I.length / 6; q++) { const v = q * 4; I[k++] = v; I[k++] = v + 1; I[k++] = v + 2; I[k++] = v; I[k++] = v + 2; I[k++] = v + 3; }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null);
  }
  return {
    stats, prog, setLinear(v) { linear = v ? 1 : 0; }, setLinearOut(v) { linOut = v ? 1 : 0; },
    begin() { nq = 0; stats.fxQuads = 0; },
    /* 목록 추가 → [시작, 개수] */
    add(list, lib, ox = 0, oy = 0, s = 1) {
      ensure(nq + list.length); const st0 = nq;
      whiteSlot();
      for (const q of list) {
        const mr = matRow(q.mat, lib, q.main || (q.mat ? null : q.img));
        if (mr < 0) continue;
        let o = nq * FL * 4;
        const n = q.n === 3 ? 3 : 4;
        for (let k = 0; k < 4; k++) {
          const j = k < n ? k : 2;
          V[o++] = ox + q.p[j * 2] * s; V[o++] = oy + q.p[j * 2 + 1] * s; V[o++] = q.uv[j * 2]; V[o++] = q.uv[j * 2 + 1];
          V[o++] = q.c[0]; V[o++] = q.c[1]; V[o++] = q.c[2]; V[o++] = q.c[3];
          V[o++] = q.d1[0]; V[o++] = q.d1[1]; V[o++] = q.d1[2]; V[o++] = q.d1[3];
          V[o++] = q.d2[0]; V[o++] = q.d2[1]; V[o++] = q.d2[2]; V[o++] = q.d2[3];
          V[o++] = mr;
        }
        nq++;
      }
      stats.fxQuads = nq; return [st0, nq - st0];
    },
    upload() { if (!nq) return; indices(nq); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, nq * FL * 4), gl.STREAM_DRAW); },
    draw(start, count, viewW, viewH, time) {
      if (!count) return;
      gl.useProgram(prog); gl.bindVertexArray(vao);
      gl.uniform2f(uView, viewW, viewH); gl.uniform1f(uTime, time); gl.uniform1f(uLinear, linOut ? 1 : linear); gl.uniform1f(uLinOut, linOut);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, matTex); gl.activeTexture(gl.TEXTURE0);
      gl.drawElements(gl.TRIANGLES, count * 6, gl.UNSIGNED_INT, start * 6 * 4);
      gl.bindVertexArray(null);
    },
  };
}

/* ---------- Canvas2D 폴백: 주 텍스처 × 색(색 단계 캐시) · 더하기 = 'lighter' · 삼각형은 아핀 매핑 + 자르기 [근사: 디졸브 · 노이즈 · 흐름 없음] ---------- */
const tintCache = new Map();
function tinted(img, r, g, b) {
  const q = (v) => Math.max(0, Math.min(15, Math.round(v * 15)));
  const k = q(r) * 256 + q(g) * 16 + q(b);
  let m = tintCache.get(img); if (!m) { m = new Map(); tintCache.set(img, m); }
  let cv = m.get(k); if (cv) return cv;
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const sc = Math.min(1, 256 / Math.max(w, h));
  cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
  const c = cv.getContext('2d'); c.drawImage(img, 0, 0, cv.width, cv.height);
  if (k !== 15 * 256 + 15 * 16 + 15) { c.globalCompositeOperation = 'multiply'; c.fillStyle = `rgb(${q(r) * 17},${q(g) * 17},${q(b) * 17})`; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'destination-in'; c.drawImage(img, 0, 0, cv.width, cv.height); }
  m.set(k, cv); return cv;
}
let whiteCv = null;
export function drawFx2D(g, list, ps = 1, ox = 0, oy = 0, s = 1) {
  if (!whiteCv) { whiteCv = document.createElement('canvas'); whiteCv.width = whiteCv.height = 4; const c = whiteCv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }
  let n = 0;
  for (const q of list) {
    const rec = q.img; const im = rec ? rec.img : whiteCv; if (rec && !rec.img) continue;
    const d1 = q.d1; const wl = Math.max(d1[2], 0) || 1;
    const a = Math.max(0, Math.min(1, q.c[3] * Math.max(1, Math.min(100, d1[1])) * Math.min(1, Math.max(0, d1[1] + 0.5))));
    if (a <= 0.003) continue;
    const cv = tinted(im, q.c[0] * wl, q.c[1] * wl, q.c[2] * wl); const W = cv.width, H = cv.height;
    const P = q.p, U = q.uv; const k = s * ps;
    const X = (i) => (ox + P[i * 2] * s) * ps, Y = (i) => (oy + P[i * 2 + 1] * s) * ps;
    g.save(); g.globalAlpha = a; g.globalCompositeOperation = q.blend === 'add' || q.blend === 'add1' || q.blend === 'screen' ? 'lighter' : 'source-over';
    /* uv(텍스처 px) → 화면 아핀 */
    const aff = (i0, i1, i2) => {
      const x0 = X(i0), y0 = Y(i0), x1 = X(i1), y1 = Y(i1), x2 = X(i2), y2 = Y(i2);
      const u0 = U[i0 * 2] * W, v0 = (1 - U[i0 * 2 + 1]) * H, u1 = U[i1 * 2] * W, v1 = (1 - U[i1 * 2 + 1]) * H, u2 = U[i2 * 2] * W, v2 = (1 - U[i2 * 2 + 1]) * H;
      const det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0); if (Math.abs(det) < 1e-6) return null;
      const aa = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / det, bb = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / det;
      const cc = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / det, dd = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / det;
      return [aa, bb, cc, dd, x0 - aa * u0 - cc * v0, y0 - bb * u0 - dd * v0, [x0, y0, x1, y1, x2, y2]];
    };
    const tri = (i0, i1, i2) => {
      const t = aff(i0, i1, i2); if (!t) return; const p = t[6];
      g.save(); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.closePath(); g.clip();
      g.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]); g.drawImage(cv, 0, 0); g.restore();
    };
    if (q.n === 3) tri(0, 1, 2);
    else {
      /* 평행사변형(빌보드 · 늘림 · 바닥) → 아핀 한 번 + 원본 부분 사각형만 */
      const t = aff(0, 1, 3);
      if (t) {
        const us = [U[0], U[2], U[4], U[6]], vs = [U[1], U[3], U[5], U[7]];
        const sx0 = Math.max(0, Math.min(...us)) * W, sx1 = Math.min(1, Math.max(...us)) * W, sy0 = (1 - Math.min(1, Math.max(...vs))) * H, sy1 = (1 - Math.max(0, Math.min(...vs))) * H;
        if (sx1 - sx0 >= 0.5 && sy1 - sy0 >= 0.5) { g.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]); g.drawImage(cv, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0, sy0, sx1 - sx0, sy1 - sy0); }
      }
    }
    g.restore(); n++;
  }
  return n;
}
