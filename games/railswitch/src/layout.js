/* 궤도 스위치 — 보기 틀(레이아웃) 한 곳 (대표 12-10 "플랫폼에 따라 플렉서블 · 가로도 대비")
   판은 세상 좌표(가상 단위 · 1 m = 5.5)로만 두고, 화면에 맞추는 배율 · 위치 · 회전은 여기서만 정한다.
   레이아웃 3종(가로세로 비율 + 짧은 변):
     port  세로 폰 · 세로 태블릿 — 판 위 · 역 띠 아래(기준 390×844)
     land  가로 폰(짧은 변 < 600) — 판을 90° 돌려 열차가 왼 → 오른쪽 · 역 띠 · 버튼은 오른쪽 판
     wide  큰 가로 화면(태블릿 가로 · PC) — 판은 세로 그대로 크게 · 오른쪽에 정보판(역명판 · 발차 안내 · 역 띠)
   회전(rot 1): 화면 x = ox + s · y · 화면 y = oy − s · x  (세상 +y(아래로 가는 진행) → 화면 오른쪽 · 세상 +x → 화면 위)
   시뮬 · 판정은 세상 좌표만 쓰므로 레이아웃 · 회전과 무관(골든 그대로) */

export function pickLayout(w, h) {
  const land = w > h * 1.15, big = Math.min(w, h) >= 600;
  if (!land) return 'port';
  return big ? 'wide' : 'land';
}

/* 안전 영역(노치 · 홈 막대): CSS env() 를 읽는 보이지 않는 칸 */
let probe = null;
export function safeInsets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
}

/* 오른쪽 정보판 폭(land · wide) */
export function panelWidth(kind, w) {
  if (kind === 'land') return Math.round(Math.max(240, Math.min(340, w * 0.36)));
  if (kind === 'wide') return Math.round(Math.max(300, Math.min(440, w * 0.32)));
  return 0;
}

/* 판(세상 사각형 BX0..BX1 × BY0..BY1)을 화면 사각형 area 에 가운데로 맞춤 */
export function fitBoard(area, B, rot) {
  const W = B.x1 - B.x0, H = B.y1 - B.y0;
  if (!rot) {
    const s = Math.min(area.w / W, area.h / H);
    return { s, rot: 0, ox: area.x + (area.w - W * s) / 2 - B.x0 * s, oy: area.y + (area.h - H * s) / 2 - B.y0 * s };
  }
  const s = Math.min(area.w / H, area.h / W);
  return { s, rot: 1, ox: area.x + (area.w - H * s) / 2 - B.y0 * s, oy: area.y + (area.h - W * s) / 2 + B.x1 * s };
}

/* 세상 → 화면 · 화면 → 세상 · 캔버스 행렬 */
export const toScreenV = (v, x, y) => (v.rot ? [v.ox + y * v.s, v.oy - x * v.s] : [v.ox + x * v.s, v.oy + y * v.s]);
export const toVirtV = (v, sx, sy) => (v.rot ? [(v.oy - sy) / v.s, (sx - v.ox) / v.s] : [(sx - v.ox) / v.s, (sy - v.oy) / v.s]);
export function worldMatrix(g, v, dx = 0, dy = 0) {
  const k = v.s * v.dpr;
  if (v.rot) g.setTransform(0, -k, k, 0, v.ox * v.dpr + dx, v.oy * v.dpr + dy);
  else g.setTransform(k, 0, 0, k, v.ox * v.dpr + dx, v.oy * v.dpr + dy);
}
