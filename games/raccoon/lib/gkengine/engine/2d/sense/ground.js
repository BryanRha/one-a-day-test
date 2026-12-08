// engine/2d/sense — 바닥 위 판정 그림 (2026-12-08): 시야 다각형 · 소리 고리 · 범위 원을 맵과 같은 GL · 같은 깊이 버퍼에(extra 단계)
// 판정 층(sense.js)이 낸 같은 기하를 바닥 높이 y 에 깔아 그림 → 가구 뒤면 가려지고, 후처리(노출 · 블룸)를 같이 받음.
//   const G = createGround(R);  R.render(map, cam, { extra: (gl, ctx) => G.draw(ctx, [{ poly, toMap, color: [1, .4, .4, .25] }, { ring: [x, z, r], width: .06, color: [1, .7, .3, .8] }]) })
// toMap(gx, gy) → [x, z] 판정 평면 → 맵 바닥(위에서 본 게임 · y 아래로인 게임은 z 를 뒤집음)
const VS = `#version 300 es
layout(location=0) in vec3 a_p; layout(location=1) in vec4 a_c; uniform mat4 u_vp; out vec4 v_c;
void main(){ v_c = a_c; gl_Position = u_vp * vec4(a_p, 1.0); }`;
const FS = `#version 300 es
precision highp float; in vec4 v_c; uniform int u_lin; out vec4 o;
void main(){ vec3 c = u_lin == 1 ? pow(v_c.rgb, vec3(2.2)) : v_c.rgb; o = vec4(c * v_c.a, v_c.a); }`;

export function createGround(R) {
  const gl = R.gl; const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
  gl.linkProgram(p); const uvp = gl.getUniformLocation(p, 'u_vp'), ulin = gl.getUniformLocation(p, 'u_lin');
  const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
  let buf = new Float32Array(4096);
  const api = { y: 0.015, stats: { tris: 0 } };
  /* 항목: { poly(Float64Array · 첫 점 = 눈이면 fan), color } · { ring: [x, z, r], width, color, seg } · { disc: [x, z, r], color } */
  api.draw = (ctx, items, toMap = (x, y) => [x, y]) => {
    let n = 0; const y = api.y;
    const put = (x, z, c) => { if (n + 7 > buf.length) { const b = new Float32Array(buf.length * 2); b.set(buf); buf = b; } buf[n++] = x; buf[n++] = y; buf[n++] = z; buf[n++] = c[0]; buf[n++] = c[1]; buf[n++] = c[2]; buf[n++] = c[3]; };
    for (const it of items) {
      const c = it.color || [1, 1, 1, 0.3];
      if (it.poly) { const P = it.poly, m = P.length / 2; const [ox, oz] = toMap(P[0], P[1]);
        for (let i = 1; i < m - 1; i++) { const [ax, az] = toMap(P[i * 2], P[i * 2 + 1]), [bx, bz] = toMap(P[i * 2 + 2], P[i * 2 + 3]); put(ox, oz, it.inner || c); put(ax, az, c); put(bx, bz, c); } }
      if (it.ring || it.disc) { const [gx, gy, r] = it.ring || it.disc, [cx, cz] = toMap(gx, gy); const seg = it.seg || 64, w = it.width || 0.05, k = r > 0 ? 1 : 0; if (!k) continue;
        const sx = toMap(gx + r, gy)[0] - cx, sz = toMap(gx, gy + r)[1] - cz;   /* 판정 반지름 → 맵 반지름(축마다 · 뒤집힘 포함) */
        for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          if (it.disc) { put(cx, cz, it.inner || c); put(cx + ca * sx, cz + sa * sz, c); put(cx + cb * sx, cz + sb * sz, c); continue; }
          const ri = Math.max(0, 1 - w / r); put(cx + ca * sx * ri, cz + sa * sz * ri, c); put(cx + ca * sx, cz + sa * sz, c); put(cx + cb * sx, cz + sb * sz, c);
          put(cx + ca * sx * ri, cz + sa * sz * ri, c); put(cx + cb * sx, cz + sb * sz, c); put(cx + cb * sx * ri, cz + sb * sz * ri, c); } }
    }
    api.stats.tris = n / 21; if (!n) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, ctx.fbo); gl.viewport(0, 0, ctx.W, ctx.H); gl.depthRange(0, 1);
    gl.useProgram(p); gl.uniformMatrix4fv(uvp, false, ctx.vp); gl.uniform1i(ulin, ctx.linear ? 1 : 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, n), gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, n / 7);
    gl.bindVertexArray(null); gl.depthMask(true); gl.disable(gl.BLEND);
  };
  return api;
}
