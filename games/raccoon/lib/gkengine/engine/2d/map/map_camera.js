// engine/2d/map — 카메라 (시점 3종 + 원근)
// 유니티와 같은 왼손 좌표(x 오른쪽 · y 위 · z 앞). pitch = 내려다보는 각(도, 양수 = 아래를 봄), yaw = y 축 회전(도).
// fov > 0 → 원근(세로 시야각, 유니티 Camera.fieldOfView 와 같음) · fov = 0 → 직교(ppu: 월드 1 단위 = ppu 화면 px, zoom 곱).
// 행렬은 WebGL 열 우선 Float32Array(16). 깊이(depth) = 카메라 앞쪽 거리 → 캐릭터 · 물체 앞뒤 정렬 키로 쓴다.

export function createCamera(opt = {}) {
  const c = {
    target: [0, 0, 0], dist: 20, pitch: 35.2, yaw: 0, fov: 0, ppu: 32, zoom: 1, near: 0.3, far: 2000,
    pos: null,            // 주면 target/dist 대신 이 위치에서(원작 가상 카메라 그대로)
    w: 844, h: 390,
    view: new Float32Array(16), proj: new Float32Array(16), vp: new Float32Array(16),
    r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], eye: [0, 0, 0],
  };
  Object.assign(c, opt);
  c.update = () => update(c);
  c.project = (x, y, z, out) => project(c, x, y, z, out);
  c.unprojectToPlane = (sx, sy, plane, h) => unprojectToPlane(c, sx, sy, plane, h);
  c.depth = (x, y, z) => (x - c.eye[0]) * c.f[0] + (y - c.eye[1]) * c.f[1] + (z - c.eye[2]) * c.f[2];
  c.halfH = () => (c.fov > 0 ? Math.tan(c.fov * Math.PI / 360) * c.dist : c.h / 2 / (c.ppu * c.zoom));
  update(c);
  return c;
}

function update(c) {
  const d = Math.PI / 180, p = c.pitch * d, y = c.yaw * d;
  const f = [Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p)];
  const r = [Math.cos(y), 0, -Math.sin(y)];
  // 왼손: u = f × r
  const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  c.f = f; c.r = r; c.u = u;
  if (c.pos) c.eye = c.pos.slice();
  else c.eye = [c.target[0] - f[0] * c.dist, c.target[1] - f[1] * c.dist, c.target[2] - f[2] * c.dist];
  const e = c.eye, V = c.view;
  V[0] = r[0]; V[4] = r[1]; V[8] = r[2]; V[12] = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]);
  V[1] = u[0]; V[5] = u[1]; V[9] = u[2]; V[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]);
  V[2] = f[0]; V[6] = f[1]; V[10] = f[2]; V[14] = -(f[0] * e[0] + f[1] * e[1] + f[2] * e[2]);
  V[3] = 0; V[7] = 0; V[11] = 0; V[15] = 1;
  const P = c.proj; P.fill(0); const n = c.near, fa = c.far, asp = c.w / c.h;
  if (c.fov > 0) {
    const t = 1 / Math.tan(c.fov * d / 2);
    P[0] = t / asp; P[5] = t; P[10] = (fa + n) / (fa - n); P[14] = -2 * fa * n / (fa - n); P[11] = 1;
  } else {
    const hh = c.h / 2 / (c.ppu * c.zoom), hw = hh * asp;
    P[0] = 1 / hw; P[5] = 1 / hh; P[10] = 2 / (fa - n); P[14] = -(fa + n) / (fa - n); P[15] = 1;
  }
  mul(c.vp, P, V);
  return c;
}

export function mul(o, a, b) {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s;
  }
  return o;
}

// 월드 → 화면 px(왼쪽 위 원점) + 깊이
function project(c, x, y, z, out = [0, 0, 0]) {
  const m = c.vp;
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
  out[0] = (cx / cw * 0.5 + 0.5) * c.w; out[1] = (1 - (cy / cw * 0.5 + 0.5)) * c.h; out[2] = c.depth(x, y, z);
  return out;
}

// 화면 px → 평면 위 점. plane 'xz'(바닥, 높이 h) · 'xy'(옆 보기 벽, z = h)
function unprojectToPlane(c, sx, sy, plane = 'xz', h = 0) {
  const nx = sx / c.w * 2 - 1, ny = 1 - sy / c.h * 2;
  let o, dir;
  if (c.fov > 0) {
    const t = Math.tan(c.fov * Math.PI / 360), asp = c.w / c.h;
    o = c.eye.slice();
    dir = [0, 1, 2].map((i) => c.f[i] + c.r[i] * nx * t * asp + c.u[i] * ny * t);
  } else {
    const hh = c.h / 2 / (c.ppu * c.zoom), hw = hh * c.w / c.h;
    o = [0, 1, 2].map((i) => c.eye[i] + c.r[i] * nx * hw + c.u[i] * ny * hh);
    dir = c.f.slice();
  }
  const ax = plane === 'xy' ? 2 : 1;
  if (Math.abs(dir[ax]) < 1e-6) return null;
  const t = (h - o[ax]) / dir[ax];
  return [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t];
}

// 맵 시점(view) → 카메라 값
export function applyView(cam, view) {
  if (!view) return cam;
  cam.pitch = view.pitch ?? cam.pitch; cam.yaw = view.yaw ?? cam.yaw; cam.fov = view.fov || 0;
  if (view.ppu) cam.ppu = view.ppu;
  return cam.update();
}
