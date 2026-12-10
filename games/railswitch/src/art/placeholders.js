/* 궤도 스위치 — 자리표시 그림 한 곳(12-10 대표: 아트 컨셉 다시 잡는 중)
   새 화풍이 정해지면 이 파일만 갈아 끼운다. 여기 그림은 '무엇이 어디서 언제'만 보여 주는 단순한 모양 — 다듬지 않음.
   쓰는 곳: 건널목 경트럭(main drawXing) · 꾹 바퀴 불꽃(main renderArt) · 내리는 승객(window.js) · 다음 역 이동 풍경(main travel) */

/* 건널목을 건너는 경트럭(위에서 본 상자 둘) */
export function drawTruck(g, cx, cy, k = 1) {
  g.save(); g.translate(cx, cy); g.scale(k, k);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-17 + 3, -9 + 3, 34, 18);
  g.fillStyle = '#f4f4f0'; g.fillRect(-17, -9, 34, 18);
  g.fillStyle = '#c9ccd0'; g.fillRect(-17, -9, 20, 18);
  g.fillStyle = '#2b3138'; g.fillRect(7, -7, 5, 14);
  g.restore();
}

/* 꾹에 걸려 서는 열차 바퀴 불꽃: e = 0..1 진행 · q = 열차 자세 {x, y, ang} */
export function drawSparks(g, q, e) {
  const ca = Math.cos(q.ang), sa = Math.sin(q.ang);
  g.strokeStyle = `rgba(255,190,80,${1 - e})`; g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const al = i % 2 ? 11 : -11, side = (i < 3 ? -1 : 1) * 7;
    const bx = q.x + ca * al - sa * side, by = q.y + sa * al + ca * side;
    const a = q.ang + Math.PI + (i - 2.5) * 0.35 * (i < 3 ? -1 : 1);
    const L = 4 + 12 * e;
    g.beginPath(); g.moveTo(bx + Math.cos(a) * L * 0.4, by + Math.sin(a) * L * 0.4); g.lineTo(bx + Math.cos(a) * L, by + Math.sin(a) * L); g.stroke();
  }
}

/* 승객 한 명(옆에서 · 몸 + 머리) */
export function drawPerson(g, px, py, sz, color, alpha) {
  g.globalAlpha = alpha;
  g.fillStyle = color; g.beginPath(); g.roundRect(px - 4 * sz, py - 13 * sz, 8 * sz, 12 * sz, 3 * sz); g.fill();
  g.fillStyle = '#d9d2c8'; g.beginPath(); g.arc(px, py - 16 * sz, 3.2 * sz, 0, 7); g.fill();
  g.globalAlpha = 1;
}

/* 다음 역 이동: 창밖 풍경이 흐름(하늘 · 먼 산 · 가까운 전봇대) · t = 초 */
export function drawTravel(g, w, h, t) {
  g.fillStyle = '#9cc3e0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7d93a8';
  const o1 = (t * 30) % 240;
  for (let x = -o1; x < w + 240; x += 240) { g.beginPath(); g.moveTo(x, h * 0.62); g.lineTo(x + 120, h * 0.38); g.lineTo(x + 240, h * 0.62); g.fill(); }
  g.fillStyle = '#5f7a55'; g.fillRect(0, h * 0.62, w, h * 0.38);
  g.fillStyle = '#4a4a46';
  const o2 = (t * 420) % 160;
  for (let x = -o2; x < w + 160; x += 160) g.fillRect(x, h * 0.25, 5, h * 0.5);
  g.fillStyle = 'rgba(20,24,28,0.85)'; g.fillRect(0, h * 0.86, w, h * 0.14);
}

/* 신호기(대표 12-10 · 폰 확인 뒤 다시): 선로 바로 옆 작은 신호기(기둥 + 등 하나) + 정지점의 정지선
   hx, hy 신호기 머리(= 누름 자리 가운데 · 누름 영역 자체는 그리지 않음) · bx, by 기둥 밑(선로 옆) · sx, sy 정지점 · ang 선로 방향(라디안)
   u = 화면 1px 의 가상 길이 · o = { red, wait 0..1(빨강 앞 대기 → 지연까지), flash 0..1 } */
export function drawSignal(g, hx, hy, bx, by, sx, sy, ang, u, o) {
  /* 정지선: 선로를 가로지르는 띠(빨강일 때 진하고 굵게) */
  const nx = -Math.sin(ang), ny = Math.cos(ang), L = 20 * u;
  g.lineCap = 'round';
  g.strokeStyle = o.red ? '#ff3b30' : 'rgba(255,255,255,0.55)'; g.lineWidth = (o.red ? 5 : 2.5) * u;
  g.beginPath(); g.moveTo(sx - nx * L, sy - ny * L); g.lineTo(sx + nx * L, sy + ny * L); g.stroke();
  /* 기둥(선로 옆 밑동 → 머리) */
  g.strokeStyle = '#2a2d33'; g.lineWidth = 3 * u;
  g.beginPath(); g.moveTo(bx, by); g.lineTo(hx, hy); g.stroke();
  g.fillStyle = '#2a2d33'; g.beginPath(); g.arc(bx, by, 3 * u, 0, 7); g.fill();
  /* 머리: 작은 검은 판 + 등 하나 */
  const R = 7 * u;
  g.fillStyle = '#121418'; g.strokeStyle = 'rgba(235,238,242,0.9)'; g.lineWidth = 1.5 * u;
  g.beginPath(); g.roundRect(hx - R, hy - R, R * 2, R * 2, 3 * u); g.fill(); g.stroke();
  const col = o.red ? '#ff3b30' : '#3d8bff';
  const glow = g.createRadialGradient(hx, hy, 0, hx, hy, R * 2.4);
  glow.addColorStop(0, o.red ? 'rgba(255,59,48,0.55)' : 'rgba(61,139,255,0.35)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(hx, hy, R * 2.4, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(hx, hy, R * 0.62, 0, 7); g.fill();
  if (o.flash > 0) { g.strokeStyle = `rgba(255,255,255,${o.flash})`; g.lineWidth = 2 * u; g.beginPath(); g.arc(hx, hy, R * (1.6 + 0.8 * (1 - o.flash)), 0, 7); g.stroke(); }
  /* 빨강 앞에 열차가 서 있으면: 지연까지 차오르는 호 */
  if (o.red && o.wait > 0) {
    const blink = o.wait > 0.7 && Math.floor(performance.now() / 200) % 2 === 0;
    g.strokeStyle = blink ? '#ffffff' : '#ffcc33'; g.lineWidth = 2.5 * u;
    g.beginPath(); g.arc(hx, hy, R * 1.9, -Math.PI / 2, -Math.PI / 2 + Math.min(1, o.wait) * Math.PI * 2); g.stroke();
  }
}

/* '여기서 섬' 꼬리표(빨강 신호로 다가오는 열차 머리 위) */
export function drawStopTag(g, x, y, u) {
  g.font = `800 ${11 * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText('여기서 섬').width + 12 * u, h = 17 * u;
  g.fillStyle = 'rgba(200,30,24,0.92)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 8 * u); g.fill();
  g.beginPath(); g.moveTo(x - 4 * u, y + h / 2); g.lineTo(x + 4 * u, y + h / 2); g.lineTo(x, y + h / 2 + 5 * u); g.fill();
  g.fillStyle = '#fff'; g.fillText('여기서 섬', x, y + 0.5 * u);
}

/* 처음 안내: 손가락이 그 자리를 톡(동그라미 퍼짐 + 손끝) · t = 초 */
export function drawFinger(g, x, y, u, t) {
  const k = (t % 1.1) / 1.1, press = k < 0.25 ? k / 0.25 : k < 0.45 ? 1 - (k - 0.25) / 0.2 : 0;
  g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`; g.lineWidth = 3 * u;
  g.beginPath(); g.arc(x, y, (10 + 26 * k) * u, 0, 7); g.stroke();
  const fx = x + 14 * u, fy = y + (16 - 6 * press) * u;
  g.fillStyle = 'rgba(255,255,255,0.95)'; g.strokeStyle = 'rgba(20,20,20,0.6)'; g.lineWidth = 1.5 * u;
  g.beginPath(); g.roundRect(fx - 7 * u, fy - 4 * u, 14 * u, 30 * u, 7 * u); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(fx - 9 * u, fy + 16 * u, 26 * u, 22 * u, 9 * u); g.fill(); g.stroke();
}

/* 건널목 차단기(12-10 폰 확인 뒤 다시 · 건널목 그 자리에서 톡): 선로 양옆에 도로를 가로지르는 막대 + 경보등
   x 선로가 길을 건너는 자리 · ry 길 가운데 · k 내려온 정도 0..1(움직임) · blink 경보등 · u = 화면 1px 의 가상 길이 */
export function drawGateArms(g, x, ry, k, blink) {
  /* 가상 좌표(길 폭 44) 그대로: 선로 왼쪽 위 · 오른쪽 아래에 기둥, 막대는 길을 가로질러 내려옴 */
  for (const s of [-1, 1]) {
    const px = x + s * 30, py = ry + s * 30, dir = -s;
    const len = 10 + 50 * k, seg = 10;
    g.lineCap = 'butt';
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(px + 3, py + 3); g.lineTo(px + 3, py + dir * len + 3); g.stroke();
    for (let i = 0; i * seg < len; i++) {
      g.strokeStyle = i % 2 ? '#1e1e1e' : '#f5c518'; g.lineWidth = 9;
      const a0 = i * seg, a1 = Math.min(len, a0 + seg);
      g.beginPath(); g.moveTo(px, py + dir * a0); g.lineTo(px, py + dir * a1); g.stroke();
    }
    g.fillStyle = '#2a2d33'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill();
    /* 경보등 두 개(번갈아 깜빡) */
    for (const j of [-1, 1]) {
      const on = k > 0.05 && (blink ? j < 0 : j > 0);
      const lx = px + j * 13, ly = py + s * 12;
      if (on) { const gl = g.createRadialGradient(lx, ly, 0, lx, ly, 24); gl.addColorStop(0, 'rgba(255,50,30,0.85)'); gl.addColorStop(1, 'rgba(255,50,30,0)'); g.fillStyle = gl; g.beginPath(); g.arc(lx, ly, 24, 0, 7); g.fill(); }
      g.fillStyle = on ? '#ff3a22' : '#4a1410'; g.beginPath(); g.arc(lx, ly, 7, 0, 7); g.fill();
    }
  }
}

/* 건널목 위 작은 알림(열차 접근 남은 초 · 줄 선 차) — 차단기 자리 위아래 */
export function drawXingInfo(g, x, ry, u, o) {
  g.textAlign = 'center';
  if (o.eta !== null && o.eta <= 33) {
    const hot = o.eta <= 8;
    g.font = `800 ${13 * u}px system-ui, sans-serif`; g.textBaseline = 'bottom';
    const txt = `열차 ${(o.eta * 0.12).toFixed(1)}초`, w = g.measureText(txt).width + 12 * u;
    g.fillStyle = hot ? 'rgba(200,30,24,0.92)' : 'rgba(20,22,26,0.8)'; g.beginPath(); g.roundRect(x - w / 2, ry - 62 * u, w, 18 * u, 8 * u); g.fill();
    g.fillStyle = hot ? '#fff' : '#ffe08a'; g.fillText(txt, x, ry - 46 * u);
  }
  if (o.queue > 0) {
    g.font = `700 ${11 * u}px system-ui, sans-serif`; g.textBaseline = 'top';
    g.fillStyle = o.queue >= 3 ? '#ffb0a6' : 'rgba(255,255,255,0.9)';
    g.fillText(`차 ${o.queue}대 대기`, x, ry + 44 * u);
  }
}
