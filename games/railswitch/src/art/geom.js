/* 궤도 스위치 — 완성품 판의 선로 곡선(그림 전용 · 판정과 무관)
   간선마다 3차 베지에: 분기기는 들어오는 방향, 합류점은 나가는 방향, 선로 점은 앞뒤 평균을 접선으로 →
   분기기에서 갈라지는 길이 진짜 분기기처럼 부드럽게 휜다(직각 · 꺾인 선 없음). 열차도 같은 곡선을 따라 그린다. */

const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

export function buildGeom(board, P) {
  const tan = new Map();
  for (const n of board.kind.keys()) {
    const [x, y] = P(n);
    const ins = board.inn.get(n), outs = board.out.get(n);
    const dIn = ins.length ? norm(x - P(ins[0])[0], y - P(ins[0])[1]) : null;
    const dOut = outs.length ? norm(P(outs[0])[0] - x, P(outs[0])[1] - y) : null;
    let t;
    if (board.isSwitch(n)) t = dIn;
    else if (board.isMerge(n)) t = dOut;
    else if (!dIn) t = dOut;
    else if (!dOut) t = dIn;
    else t = norm(dIn[0] + dOut[0], dIn[1] + dOut[1]);
    tan.set(n, t || [0, 1]);
  }
  const curves = new Map();
  for (const key of board.edges.keys()) {
    const [a, b] = key.split('>').map(Number);
    const p0 = P(a), p3 = P(b);
    const L = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
    const ta = tan.get(a), tb = tan.get(b);
    const k = L * 0.4;
    const c = { a, b, p0, p1: [p0[0] + ta[0] * k, p0[1] + ta[1] * k], p2: [p3[0] - tb[0] * k, p3[1] - tb[1] * k], p3 };
    c.pts = sample(c, Math.max(8, Math.ceil(L / 6)));
    c.len = c.pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - c.pts[i - 1][0], p[1] - c.pts[i - 1][1]) : 0), 0);
    curves.set(key, c);
  }
  /* 되돌아 나가는 길(쌍둥이 마디 · 후지산역): 따로 휘게 두면 들어오는 곡선과 가운데서 최대 4.9 m 벌어짐(12-11 아트 지적)
     → 같은 선로의 들어오는 곡선을 거꾸로 그대로(그림 = 판정 · 구운 판에는 곡선 하나) */
  if (board.twinSet && board.twinSet.size) {
    for (const key of board.edges.keys()) {
      const [a, b] = key.split('>').map(Number);
      if (!board.twinSet.has(a) && !board.twinSet.has(b)) continue;
      const o = curves.get(board._twOr(b) + '>' + board._twOr(a));
      if (!o || o === curves.get(key)) continue;
      const pts = o.pts.slice().reverse().map(([x, y, g]) => [x, y, g + Math.PI]);
      curves.set(key, { a, b, p0: o.p3, p1: o.p2, p2: o.p1, p3: o.p0, pts, len: o.len, rev: true });
    }
  }
  return { tan, curves, crossings: findCrossings(curves) };
}

export function bez(c, t) {
  const u = 1 - t;
  const x = u * u * u * c.p0[0] + 3 * u * u * t * c.p1[0] + 3 * u * t * t * c.p2[0] + t * t * t * c.p3[0];
  const y = u * u * u * c.p0[1] + 3 * u * u * t * c.p1[1] + 3 * u * t * t * c.p2[1] + t * t * t * c.p3[1];
  const dx = 3 * u * u * (c.p1[0] - c.p0[0]) + 6 * u * t * (c.p2[0] - c.p1[0]) + 3 * t * t * (c.p3[0] - c.p2[0]);
  const dy = 3 * u * u * (c.p1[1] - c.p0[1]) + 6 * u * t * (c.p2[1] - c.p1[1]) + 3 * t * t * (c.p3[1] - c.p2[1]);
  return { x, y, ang: Math.atan2(dy, dx) };
}

function sample(c, n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const q = bez(c, i / n); out.push([q.x, q.y, q.ang]); }
  return out;
}

/* 길이 비율 p(0~1) → 곡선 위 점(호 길이 기준이라 열차가 고른 속도로 감) */
export function along(c, p) {
  const want = Math.max(0, Math.min(1, p)) * c.len;
  let acc = 0;
  for (let i = 1; i < c.pts.length; i++) {
    const a = c.pts[i - 1], b = c.pts[i];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + d >= want || i === c.pts.length - 1) {
      const k = d ? Math.min(1, (want - acc) / d) : 0;
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }
    acc += d;
  }
  const z = c.pts[c.pts.length - 1];
  return { x: z[0], y: z[1], ang: z[2] };
}

/* 엇갈리는 두 곡선(공통 마디 없음) → 고가로 그릴 자리 */
function findCrossings(curves) {
  const list = [...curves.values()];
  const out = [];
  const cross = (p1, p2, p3, p4) => {
    const d = (A, B, C) => (C[1] - A[1]) * (B[0] - A[0]) - (B[1] - A[1]) * (C[0] - A[0]);
    const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
    if (!(d1 * d2 < 0 && d3 * d4 < 0)) return null;
    const t = d1 / (d1 - d2);
    return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
  };
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const A = list[i], B = list[j];
      if (new Set([A.a, A.b, B.a, B.b]).size < 4) continue;
      let hit = null;
      for (let s = 1; s < A.pts.length && !hit; s++) {
        for (let r = 1; r < B.pts.length && !hit; r++) {
          const X = cross(A.pts[s - 1], A.pts[s], B.pts[r - 1], B.pts[r]);
          if (X) hit = X;
        }
      }
      if (hit) {
        /* 위로 지나는 쪽 = 더 긴 곡선(건넘선) */
        const [top, under] = A.len >= B.len ? [A, B] : [B, A];
        out.push({ x: hit[0], y: hit[1], top, under });
      }
    }
  }
  return out;
}
