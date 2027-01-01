/* 궤도 스위치 — 완성품 판 그림 (노베야마 · 낮 · 고원 채소밭)
   위계(아트 방향 2장): 1 열차(목적지 색 · 그림자 · 등) → 2 진로 표시등 · 승강장 목적지 띠 → 3 선로(자갈 · 침목 · 레일) → 4 땅 · 소품
   땅 · 소품은 채도 · 명도를 눌러 둔다(열차가 흑백에서도 갈리게). 캔버스에 글자는 그리지 않는다(번선 숫자는 DOM).
   정적인 것은 한 번 굽고(bakeStatic) · 움직이는 것(텅레일 · 진로등 · 건널목 · 열차)은 매 프레임 */
import { along } from './geom.js?v=58fe8eec83';
import { drawTop, topSize } from './sprites.js?v=58fe8eec83';
import { formation, carSpots, drawEmu } from './emu.js?v=58fe8eec83';
import { BK, drawBoardStatic, drawSwitchPiece, drawCrossingPiece, drawTrainTop, roofSpot } from './baked.js?v=58fe8eec83';

export const DEST = { R: '#EE6A3C', B: '#55B8F0', Y: '#F3D93F', G: '#1DB48C', K: '#9BA3AD', W: '#EEF1F5', T: '#C98A4B' };   /* K = 회송(불 꺼진 회색) · W = 통과 열차(다카오) */
export const SHAPE = { B: 'circle', Y: 'tri', R: 'square', G: 'diamond', K: 'bar', W: 'chev', T: 'hex' };   /* T = 화물(하이지마 · 눕힌 육각) */
const GAUGE = 8.5;            /* 레일 반 간격(가상) */
const RING = 50;              /* 분기기 누름 고리 반지름(가상) */

/* 결정론 난수(그림 배치가 매번 같게) */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function shapePath(g, kind, x, y, r) {
  g.beginPath();
  if (kind === 'circle') g.arc(x, y, r, 0, Math.PI * 2);
  else if (kind === 'square') g.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
  else if (kind === 'tri') { g.moveTo(x, y - r * 1.05); g.lineTo(x + r * 1.05, y + r * 0.8); g.lineTo(x - r * 1.05, y + r * 0.8); g.closePath(); }
  else if (kind === 'bar') g.rect(x - r * 1.2, y - r * 0.42, r * 2.4, r * 0.84);   /* 회송: 가로 막대 */
  else if (kind === 'chev') for (const dx of [-0.55, 0.45]) {   /* 통과: 겹 갈매기(») — main.js chevPath 와 같은 꼴 */
    const cx = x + dx * r;
    g.moveTo(cx - r * 0.55, y - r); g.lineTo(cx - r * 0.05, y - r); g.lineTo(cx + r * 0.6, y); g.lineTo(cx - r * 0.05, y + r); g.lineTo(cx - r * 0.55, y + r); g.lineTo(cx + r * 0.1, y); g.closePath();
  }
  else if (kind === 'hex') for (let i = 0; i < 6; i++) {   /* 화물: 눕힌 육각 — main.js hexPath 와 같은 꼴 */
    const a = Math.PI / 6 + (i * Math.PI) / 3, px = x + Math.cos(a) * r * 1.1, py = y + Math.sin(a) * r * 1.1;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
    if (i === 5) g.closePath();
  }
  else { g.moveTo(x, y - r * 1.15); g.lineTo(x + r * 1.15, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r * 1.15, y); g.closePath(); }
}

function offsetLine(g, pts, off, i0 = 0, i1 = pts.length - 1) {
  g.beginPath();
  for (let i = i0; i <= i1; i++) {
    const [x, y, a] = pts[i];
    const nx = -Math.sin(a), ny = Math.cos(a);
    if (i === i0) g.moveTo(x + nx * off, y + ny * off); else g.lineTo(x + nx * off, y + ny * off);
  }
}
function centerLine(g, pts, i0 = 0, i1 = pts.length - 1) {
  g.beginPath();
  for (let i = i0; i <= i1; i++) { if (i === i0) g.moveTo(pts[i][0], pts[i][1]); else g.lineTo(pts[i][0], pts[i][1]); }
}
/* 곡선을 고른 간격 점으로(침목용) */
function stepsAlong(c, step) { const out = []; for (let d = step / 2; d < c.len; d += step) out.push(along(c, d / c.len)); return out; }

export function createBoardArt({ board, P, geom, bounds, road: hasRoad = true, emu = () => false }) {
  const R = board.real;
  const docks = [...board.docks.entries()];
  const gates = [...board.gates.entries()];
  const xs = [...board.kind.keys()].map((n) => P(n)[0]);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const dockY = Math.max(...docks.map(([n]) => P(n)[1]));
  const gateY = Math.min(...gates.map(([, n]) => P(n)[1]));
  /* 건널목 길: 입구 아래 두 칸 반 · 길 없는 역(오쓰키)은 판 밖 먼 곳(-1e6)으로 보내 모든 길 셈이 비게 — 밖으로는 undefined */
  const ROAD_Y = hasRoad ? gateY + 205 : -1e6;
  const PLAT_TOP = dockY - 108, PLAT_BOT = dockY + 22;
  /* 승강장: 번선 선로의 바깥쪽(가운데에서 먼 쪽)에 하나씩 */
  const mid = (xMin + xMax) / 2;
  const platforms = docks.map(([n, col], i) => {
    const [x] = P(n);
    const side = x <= mid ? -1 : 1;
    const x0 = side < 0 ? x - 22 - 48 : x + 22, x1 = x0 + 48;
    /* yard = 유치선(가와구치코 · 회송): 승강장 없음 — 표지 · 목적지 판은 그 선 끝(판 위쪽) 옆에 */
    return { n, col, x, side, x0, x1, track: i + 1, yard: !!(board.stable && board.stable.has(n)), y: P(n)[1] };
  }).sort((a, b) => a.x - b.x).map((p, i) => ({ ...p, track: i + 1, label: String((R && R.tracks && R.tracks[p.n]) || i + 1) }));   /* label = 실제 역 번선 이름(오쓰키 '후지 쪽' · 3 · 4 · 5) · 없으면 왼쪽부터 순번 */
  /* 건널목이 걸치는 선로(길 높이에서 선로 위 점) */
  const roadCross = [];
  for (const c of geom.curves.values()) {
    for (let i = 1; i < c.pts.length; i++) {
      const a = c.pts[i - 1], b = c.pts[i];
      if ((a[1] - ROAD_Y) * (b[1] - ROAD_Y) <= 0 && a[1] !== b[1]) {
        const k = (ROAD_Y - a[1]) / (b[1] - a[1]);
        roadCross.push({ x: a[0] + (b[0] - a[0]) * k, key: c.a + '>' + c.b });
      }
    }
  }

  /* ---------- 정적 그림 ---------- */
  function ground(g) {
    const W0 = bounds.x0 - 900, W1 = bounds.x1 + 900, H0 = bounds.y0 - 700, H1 = bounds.y1 + 700;
    g.fillStyle = '#6f7d4d'; g.fillRect(W0, H0, W1 - W0, H1 - H0);
    const r = rng(7);
    /* 풀 결 */
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,52,26,0.16)' : 'rgba(150,165,100,0.13)'; g.fillRect(W0 + r() * (W1 - W0), H0 + r() * (H1 - H0), 3 + r() * 5, 2); }
    /* 밭: 선로 둘레(철도 땅)를 비우고 격자로. 고원 양상추 · 비닐 덮은 두둑 · 양배추 · 쉬는 밭 */
    const corridor = (x0, y0, x1, y1) => x1 > xMin - 92 && x0 < xMax + 92 && y1 > gateY - 400 && y0 < PLAT_BOT + 60;
    const stationLot = (x0, y0, x1, y1) => x1 > xMin - 400 && x0 < xMin - 60 && y1 > PLAT_TOP - 60 && y0 < PLAT_BOT + 90;
    const PW = 230, PH = 170, GAP = 16;
    for (let gx = Math.floor((W0 - 40) / (PW + GAP)); gx * (PW + GAP) < W1; gx++) {
      for (let gy = Math.floor((H0 - 40) / (PH + GAP)); gy * (PH + GAP) < H1; gy++) {
        const x0 = gx * (PW + GAP) + 24, y0 = gy * (PH + GAP) + 10, x1 = x0 + PW, y1 = y0 + PH;
        if (corridor(x0, y0, x1, y1) || stationLot(x0, y0, x1, y1)) continue;
        if (y0 < ROAD_Y + 40 && y1 > ROAD_Y - 40) continue;
        const kind = Math.floor(rng(gx * 131 + gy * 977)() * 5);
        field(g, x0, y0, x1, y1, kind, gx * 31 + gy);
      }
    }
    /* 밭 사이 흙길 */
    g.fillStyle = 'rgba(190,172,128,0.55)';
    for (let gx = Math.floor(W0 / (PW + GAP)); gx * (PW + GAP) < W1; gx++) g.fillRect(gx * (PW + GAP) + 24 - GAP + 2, H0, GAP - 4, H1 - H0);
  }

  function field(g, x0, y0, x1, y1, kind, seed) {
    const r = rng(seed + 11);
    g.fillStyle = '#7a6347'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x0, y1 - 4, x1 - x0, 4);
    const rowH = 15;
    for (let y = y0 + 9; y < y1 - 6; y += rowH) {
      if (kind === 0 || kind === 1) {
        /* 비닐 덮은 두둑(검정 · 흰 줄) + 양상추 포기 */
        g.fillStyle = kind === 0 ? '#2f3130' : '#c9c8c0'; g.fillRect(x0 + 6, y - 5, x1 - x0 - 12, 10);
        for (let x = x0 + 12; x < x1 - 8; x += 11) {
          const s = 3.8 + r() * 1.4;
          g.fillStyle = '#5f8a3b'; g.beginPath(); g.arc(x, y, s + 0.8, 0, 7); g.fill();
          g.fillStyle = '#a6c46a'; g.beginPath(); g.arc(x - 0.8, y - 0.8, s * 0.7, 0, 7); g.fill();
        }
      } else if (kind === 2) {
        for (let x = x0 + 12; x < x1 - 8; x += 13) {
          g.fillStyle = '#56785a'; g.beginPath(); g.arc(x, y, 5.2, 0, 7); g.fill();
          g.fillStyle = '#8fb09a'; g.beginPath(); g.arc(x - 1, y - 1, 3.2, 0, 7); g.fill();
        }
      } else if (kind === 3) {
        g.fillStyle = 'rgba(60,44,28,0.35)'; g.fillRect(x0 + 4, y - 1.5, x1 - x0 - 8, 3);
      } else {
        g.fillStyle = 'rgba(110,140,70,0.75)'; g.fillRect(x0 + 6, y - 3, x1 - x0 - 12, 6);
      }
    }
  }

  function trees(g) {
    const r = rng(23);
    const spots = [];
    /* 바람막이 낙엽송 줄(밭 사이) + 역 둘레 */
    for (let y = bounds.y0 - 300; y < bounds.y1 + 400; y += 46) {
      spots.push([xMin - 175 + r() * 20, y + r() * 14]);
      spots.push([xMax + 178 + r() * 20, y + r() * 14]);
    }
    for (let i = 0; i < 26; i++) spots.push([bounds.x0 - 420 + r() * 380, bounds.y0 + r() * (bounds.y1 - bounds.y0)]);
    for (let i = 0; i < 26; i++) spots.push([bounds.x1 + 40 + r() * 380, bounds.y0 + r() * (bounds.y1 - bounds.y0)]);
    for (const [x, y] of spots) {
      if (y > ROAD_Y - 40 && y < ROAD_Y + 40) continue;
      if (x > xMin - 260 && x < xMin - 70 && y > PLAT_TOP - 80 && y < PLAT_BOT + 120) continue;
      tree(g, x, y, 15 + r() * 7);
    }
  }
  function tree(g, x, y, s) {
    g.fillStyle = 'rgba(25,32,18,0.35)'; g.beginPath(); g.ellipse(x + s * 0.55, y + s * 0.7, s * 1.05, s * 0.8, 0.5, 0, 7); g.fill();
    g.fillStyle = '#33492b'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    for (let i = 0; i < 6; i++) { const a = i * 1.05; g.fillStyle = '#41603a'; g.beginPath(); g.arc(x + Math.cos(a) * s * 0.45, y + Math.sin(a) * s * 0.45, s * 0.55, 0, 7); g.fill(); }
    g.fillStyle = '#5f7f4a'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.32, s * 0.42, 0, 7); g.fill();
  }

  function road(g) {
    const W0 = bounds.x0 - 900, W1 = bounds.x1 + 900;
    g.fillStyle = '#9d988a'; g.fillRect(W0, ROAD_Y - 27, W1 - W0, 54);
    g.fillStyle = '#5b5d60'; g.fillRect(W0, ROAD_Y - 22, W1 - W0, 44);
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = W0; x < W1; x += 9) g.fillRect(x, ROAD_Y - 22 + ((x * 7) % 40), 3, 1.5);
    g.fillStyle = '#e8e6df'; g.fillRect(W0, ROAD_Y - 19, W1 - W0, 2); g.fillRect(W0, ROAD_Y + 17, W1 - W0, 2);
    g.fillStyle = '#e8e6df'; for (let x = W0; x < W1; x += 46) if (!roadCross.some((c) => Math.abs(c.x - x) < 60)) g.fillRect(x, ROAD_Y - 1, 24, 2);
    /* 전봇대 */
    for (let x = W0 + 80; x < W1; x += 210) {
      if (x > xMin - 120 && x < xMax + 120) continue;
      g.fillStyle = 'rgba(20,20,20,0.35)'; g.fillRect(x + 3, ROAD_Y - 36, 16, 4);
      g.fillStyle = '#8b8780'; g.beginPath(); g.arc(x, ROAD_Y - 32, 4.5, 0, 7); g.fill();
    }
    /* 경트럭 한 대(흙길 위) */
    const tx = xMax + 260, ty = ROAD_Y + 150;
    g.fillStyle = 'rgba(20,20,20,0.3)'; g.fillRect(tx + 4, ty + 4, 22, 46);
    g.fillStyle = '#eceae3'; g.beginPath(); g.roundRect(tx, ty, 22, 46, 4); g.fill();
    g.fillStyle = '#2e3a46'; g.fillRect(tx + 3, ty + 4, 16, 7);
    g.fillStyle = '#a49a85'; g.fillRect(tx + 3, ty + 19, 16, 24);
  }

  function trackBed(g) {
    const cs = [...geom.curves.values()];
    /* 노반 어깨 → 자갈 → 침목 → 레일 (곡선마다 같은 순서 · 층을 나눠 겹침이 자연스럽게) */
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const c of cs) { g.strokeStyle = '#8f8a7f'; g.lineWidth = 46; centerLine(g, c.pts); g.stroke(); }
    for (const c of cs) { g.strokeStyle = '#a39d91'; g.lineWidth = 36; centerLine(g, c.pts); g.stroke(); }
    /* 접근 선로: 입구에서 화면 위로 */
    for (const [, n] of gates) {
      const [x, y] = P(n);
      g.fillStyle = '#8f8a7f'; g.fillRect(x - 23, bounds.y0 - 700, 46, y - bounds.y0 + 700);
      g.fillStyle = '#a39d91'; g.fillRect(x - 18, bounds.y0 - 700, 36, y - bounds.y0 + 700);
    }
    const r = rng(5);
    const grit = (x, y) => { for (let i = 0; i < 3; i++) { g.fillStyle = r() < 0.5 ? 'rgba(70,64,56,0.35)' : 'rgba(220,214,200,0.3)'; g.fillRect(x + (r() - 0.5) * 34, y + (r() - 0.5) * 8, 2, 2); } };
    const sleepers = (pts) => {
      for (const q of pts) {
        g.save(); g.translate(q.x, q.y); g.rotate(q.ang);
        g.fillStyle = 'rgba(40,36,30,0.35)'; g.fillRect(-2.2, -15, 6, 31);
        g.fillStyle = '#b3afa6'; g.fillRect(-3, -15.5, 5.5, 31);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(-3, -15.5, 1.5, 31);
        g.restore();
        grit(q.x, q.y);
      }
    };
    for (const c of cs) sleepers(stepsAlong(c, 11));
    for (const [, n] of gates) {
      const [x, y] = P(n);
      const pts = []; for (let yy = y - 5.5; yy > bounds.y0 - 700; yy -= 11) pts.push({ x, y: yy, ang: Math.PI / 2 });
      sleepers(pts);
    }
    rails(g, cs);
    for (const [, n] of gates) {
      const [x, y] = P(n);
      const pts = [[x, bounds.y0 - 700, Math.PI / 2], [x, y + 2, Math.PI / 2]];
      for (const s of [-1, 1]) railStroke(g, pts, s * GAUGE);
    }
  }
  function railStroke(g, pts, off, i0, i1) {
    g.lineCap = 'butt';
    g.strokeStyle = 'rgba(30,28,24,0.5)'; g.lineWidth = 4.4; offsetLine(g, pts, off + 0.8, i0, i1); g.stroke();
    g.strokeStyle = '#5a5650'; g.lineWidth = 3.4; offsetLine(g, pts, off, i0, i1); g.stroke();
    g.strokeStyle = '#d4d7db'; g.lineWidth = 1.2; offsetLine(g, pts, off - 0.5, i0, i1); g.stroke();
  }
  function rails(g, cs) { for (const c of cs) for (const s of [-1, 1]) railStroke(g, c.pts, s * GAUGE); }

  function bridges(g) {
    for (const X of geom.crossings) {
      const c = X.top;
      if (board.xingEdge && board.xingEdge.has(c.a + '>' + c.b)) continue;   /* 평면 교차(시골역)는 다리 없이 — 판 위 그림은 main.js drawXings */
      const near = c.pts.map((p, i) => [i, Math.hypot(p[0] - X.x, p[1] - X.y)]).filter(([, d]) => d < 58).map(([i]) => i);
      if (!near.length) continue;
      const i0 = Math.max(0, near[0] - 1), i1 = Math.min(c.pts.length - 1, near[near.length - 1] + 1);
      /* 그림자(아래 선로 위로) → 다리 바닥 → 양옆 거더 → 침목 · 레일 */
      g.save(); g.translate(7, 10);
      g.strokeStyle = 'rgba(20,22,18,0.45)'; g.lineWidth = 40; g.lineCap = 'butt'; centerLine(g, c.pts, i0, i1); g.stroke();
      g.restore();
      g.strokeStyle = '#5b6068'; g.lineWidth = 40; g.lineCap = 'butt'; centerLine(g, c.pts, i0, i1); g.stroke();
      g.strokeStyle = '#7c838d'; g.lineWidth = 32; centerLine(g, c.pts, i0, i1); g.stroke();
      for (const s of [-1, 1]) { g.strokeStyle = '#3d4249'; g.lineWidth = 5; offsetLine(g, c.pts, s * 19, i0, i1); g.stroke(); g.strokeStyle = '#a3aab3'; g.lineWidth = 1.4; offsetLine(g, c.pts, s * 18, i0, i1); g.stroke(); }
      for (let i = i0; i <= i1; i++) {
        const [x, y, a] = c.pts[i];
        g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#4b4136'; g.fillRect(-2.5, -14, 5, 28); g.restore();
      }
      for (const s of [-1, 1]) railStroke(g, c.pts, s * GAUGE, i0, i1);
    }
  }

  function crossingDeck(g) {
    for (const rc of roadCross) {
      g.fillStyle = '#3f3f41'; g.fillRect(rc.x - 16, ROAD_Y - 22, 32, 44);
      g.fillStyle = '#5a5a5c'; for (let k = -1; k <= 1; k += 2) g.fillRect(rc.x + k * GAUGE - 1.5, ROAD_Y - 22, 3, 44);
      g.fillStyle = '#d4d7db'; for (let k = -1; k <= 1; k += 2) g.fillRect(rc.x + k * GAUGE - 0.5, ROAD_Y - 22, 1.2, 44);
    }
  }

  function platformsArt(g) {
    for (const p of platforms) {
      if (p.yard) { yardMarks(g, p); continue; }
      const { x0, x1, side } = p;
      const edge = side < 0 ? x1 : x0;        /* 선로 쪽 가장자리 */
      g.fillStyle = 'rgba(20,20,20,0.35)'; g.fillRect(x0 + 5, PLAT_TOP + 6, x1 - x0, PLAT_BOT - PLAT_TOP);
      g.fillStyle = '#c3bfb5'; g.fillRect(x0, PLAT_TOP, x1 - x0, PLAT_BOT - PLAT_TOP);
      g.fillStyle = 'rgba(0,0,0,0.06)'; for (let y = PLAT_TOP + 12; y < PLAT_BOT; y += 12) g.fillRect(x0, y, x1 - x0, 1);
      /* 끝 비탈 */
      g.fillStyle = '#aaa69c'; g.beginPath(); g.moveTo(x0, PLAT_TOP); g.lineTo(x1, PLAT_TOP); g.lineTo(side < 0 ? x1 : x0, PLAT_TOP - 16); g.closePath(); g.fill();
      /* 선로 쪽: 흰 선 · 노란 점자 블록 · 목적지 색 안전 띠 */
      const dir = side < 0 ? -1 : 1;
      g.fillStyle = '#f4f2ec'; g.fillRect(edge - (side < 0 ? 3 : 0), PLAT_TOP, 3, PLAT_BOT - PLAT_TOP);
      g.fillStyle = '#e6be2c'; g.fillRect(side < 0 ? edge - 13 : edge + 7, PLAT_TOP, 6, PLAT_BOT - PLAT_TOP);
      g.fillStyle = 'rgba(120,90,10,0.35)'; for (let y = PLAT_TOP + 2; y < PLAT_BOT; y += 4) g.fillRect(side < 0 ? edge - 12 : edge + 8, y, 4, 1);
      g.fillStyle = DEST[p.col]; g.fillRect(side < 0 ? edge + 1 : edge - 5, PLAT_TOP - 4, 4, PLAT_BOT - PLAT_TOP + 8);
      /* 바깥 울타리 · 의자 · 작은 지붕(승강장만 덮음) */
      g.fillStyle = '#6c6f73'; g.fillRect(side < 0 ? x0 : x1 - 2, PLAT_TOP, 2, PLAT_BOT - PLAT_TOP);
      const cx = (x0 + x1) / 2 - dir * 6;
      g.fillStyle = 'rgba(15,20,25,0.3)'; g.fillRect(x0 - 2 + 5, PLAT_TOP + 34 + 6, x1 - x0 - 10, 46);
      g.fillStyle = '#56616d'; g.fillRect(x0 + 2 - (side < 0 ? 4 : -2), PLAT_TOP + 34, x1 - x0 - 12, 46);
      g.fillStyle = '#6d7a87'; g.fillRect(x0 + 2 - (side < 0 ? 4 : -2), PLAT_TOP + 34, x1 - x0 - 12, 4);
      g.fillStyle = '#8b5e34'; g.fillRect(cx - 4, PLAT_TOP + 88, 8, 16);
      /* 차막이(붉은 칠 · 등) */
      const [tx] = P(p.n);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(tx - 15, dockY + 44, 34, 12);
      g.fillStyle = '#b8402f'; g.fillRect(tx - 17, dockY + 40, 34, 10);
      g.fillStyle = '#f2e9d8'; g.fillRect(tx - 17, dockY + 43, 34, 2);
      /* 번선 표지 자리(숫자는 DOM): 남색 판 + 목적지 도형 */
      const sx = side < 0 ? x0 + 8 : x1 - 8, sy = PLAT_BOT - 4;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(sx - 13 + 2, sy - 13 + 3, 26, 26, 5); g.fill();
      g.fillStyle = '#1f2f55'; g.beginPath(); g.roundRect(sx - 13, sy - 13, 26, 26, 5); g.fill();
      p.signAt = [sx, sy];
      /* 목적지 판: 차막이 너머 선로 끝에 큰 색 판 + 도형(회색 판의 목적지 칸만큼 크게 — 어디로 보낼지 먼저 읽힘) */
      const my = dockY + 84;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(tx - 27 + 3, my - 27 + 4, 54, 54, 9); g.fill();
      g.fillStyle = DEST[p.col]; g.beginPath(); g.roundRect(tx - 27, my - 27, 54, 54, 9); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.stroke();
      g.fillStyle = '#ffffff'; shapePath(g, SHAPE[p.col], tx, my, 15); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; g.stroke();
    }
    /* 구내 건널길: 승강장 끝 아래로 돌아 두 승강장을 잇는 길 */
    const pp = platforms.filter((q) => !q.yard), pl = pp[0], pr = pp[pp.length - 1];
    g.fillStyle = '#cbc4b2'; g.fillRect(pl.x0 - 120, PLAT_BOT + 28, pr.x1 - pl.x0 + 120, 16);
    g.fillRect(pl.x0 + 10, PLAT_BOT - 2, 18, 32); g.fillRect(pr.x1 - 28, PLAT_BOT - 2, 18, 32);
  }

  function stationHouse(g) {
    const p = platforms[0];
    const x1 = p.x0 - 16, x0 = x1 - 110, y0 = PLAT_TOP + 6, y1 = y0 + 92;
    g.fillStyle = '#b1aa99'; g.fillRect(x0 - 40, y0 - 30, x1 - x0 + 56, y1 - y0 + 150);   /* 역 앞 마당 */
    g.fillStyle = 'rgba(0,0,0,0.06)'; for (let y = y0 - 26; y < y1 + 118; y += 14) g.fillRect(x0 - 40, y, x1 - x0 + 56, 1);
    g.fillStyle = 'rgba(20,22,20,0.4)'; g.fillRect(x0 + 8, y0 + 10, x1 - x0, y1 - y0);
    /* 박공 지붕 두 쪽 + 용마루 */
    g.fillStyle = '#4b5866'; g.fillRect(x0, y0, x1 - x0, (y1 - y0) / 2);
    g.fillStyle = '#5f6e7e'; g.fillRect(x0, y0 + (y1 - y0) / 2, x1 - x0, (y1 - y0) / 2);
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = x0 + 4; x < x1; x += 7) g.fillRect(x, y0, 1.5, y1 - y0);
    g.fillStyle = '#3a4550'; g.fillRect(x0, y0 + (y1 - y0) / 2 - 2, x1 - x0, 4);
    /* 처마 · 출입 · 자판기 두 대 · 자전거 · 화단 */
    g.fillStyle = '#7a5b3c'; g.fillRect(x1 - 4, y0 + 30, 16, 30);
    g.fillStyle = '#c8342c'; g.fillRect(x0 + 14, y1 + 6, 14, 10); g.fillStyle = '#e9e6de'; g.fillRect(x0 + 32, y1 + 6, 14, 10);
    g.fillStyle = '#2b2f35'; for (let i = 0; i < 4; i++) g.fillRect(x0 + 60 + i * 9, y1 + 10, 2, 14);
    tree(g, x0 - 22, y1 + 70, 13); tree(g, x0 + 30, y1 + 88, 11);
  }

  function smallSignals(g) {
    /* 분기기 옆 전철기 상자 · 합류점 입환 신호기(흰 등 둘) · 입구 장내 신호기 기둥 */
    for (const S of board.switches) {
      const [x, y] = P(S);
      const side = x < mid ? -1 : 1;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + side * 30 - 7 + 3, y - 12 + 3, 14, 22);
      g.fillStyle = '#7d848c'; g.fillRect(x + side * 30 - 7, y - 12, 14, 22);
      g.fillStyle = '#5a6068'; g.fillRect(x + side * 30 - 7, y - 12, 14, 4);
      g.strokeStyle = '#9aa1a9'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + side * 23, y); g.lineTo(x + side * 10, y); g.stroke();
    }
    for (const M of board.merges) {
      const [x, y] = P(M);
      const side = x < mid ? -1 : 1;
      g.fillStyle = '#3b3f45'; g.beginPath(); g.roundRect(x + side * 26 - 6, y - 26, 12, 16, 3); g.fill();
      g.fillStyle = '#dfe3e8'; g.beginPath(); g.arc(x + side * 26 - 2, y - 18, 2, 0, 7); g.arc(x + side * 26 + 2.5, y - 18, 2, 0, 7); g.fill();
    }
    for (const [, n] of gates) {
      const [x, y] = P(n);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x + 30 + 3, y + 3, 6, 0, 7); g.fill();
      g.fillStyle = '#6b7078'; g.beginPath(); g.arc(x + 30, y, 6, 0, 7); g.fill();
      g.fillStyle = '#2a2d31'; g.fillRect(x + 22, y - 4, 16, 8);
    }
    /* 건널목 기둥 */
    /* 건널목 판(bar 를 줌)이면 차단기 · 경보등은 게임이 그림(placeholders drawGateArms) */
    if (bar === undefined) for (const rc of roadCross) for (const s of [-1, 1]) {
      const px = rc.x - 30, py = ROAD_Y + s * 32;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(px + 3, py + 3, 5, 0, 7); g.fill();
      g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill();
      g.fillStyle = '#e9c12e'; g.beginPath(); g.arc(px, py, 2.4, 0, 7); g.fill();
    }
  }

  /* 구운 판(gamekit/tools/track · 12-10 '입혀'): 바닥 그림 위에 실행 중 정보만 — 목적지 색 띠 · 목적지 판(도형) · 번선 표지 자리 */
  /* 유치선 끝(선이 위에서 끝남): 표지는 선 끝 오른쪽 · 목적지 판은 선 끝 너머(위) — 승강장 줄이 아니라 실제 유치선 자리 */
  const yardSign = (p) => [p.x + 30, p.y + 34];
  const yardBoard = (p) => [p.x, p.y - 46];
  function yardMarks(g, p) {
    const [sx, sy] = yardSign(p), [tx, my] = yardBoard(p);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(sx - 13 + 2, sy - 13 + 3, 26, 26, 5); g.fill();
    g.fillStyle = '#1f2f55'; g.beginPath(); g.roundRect(sx - 13, sy - 13, 26, 26, 5); g.fill();
    p.signAt = [sx, sy];
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(tx - 22 + 3, my - 22 + 4, 44, 44, 8); g.fill();
    g.fillStyle = DEST[p.col]; g.beginPath(); g.roundRect(tx - 22, my - 22, 44, 44, 8); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#ffffff'; shapePath(g, SHAPE[p.col], tx, my, 12); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; g.stroke();
  }
  function destOverlay(g) {
    for (const p of platforms) {
      if (p.yard) { yardMarks(g, p); continue; }
      const { x0, x1, side } = p;
      const edge = side < 0 ? x1 : x0;
      g.fillStyle = DEST[p.col]; g.fillRect(side < 0 ? edge + 1 : edge - 5, PLAT_TOP - 4, 4, PLAT_BOT - PLAT_TOP + 8);
      const [tx] = P(p.n);
      const sx = side < 0 ? x0 + 8 : x1 - 8, sy = PLAT_BOT - 4;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(sx - 13 + 2, sy - 13 + 3, 26, 26, 5); g.fill();
      g.fillStyle = '#1f2f55'; g.beginPath(); g.roundRect(sx - 13, sy - 13, 26, 26, 5); g.fill();
      p.signAt = [sx, sy];
      const my = dockY + 84;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(tx - 27 + 3, my - 27 + 4, 54, 54, 9); g.fill();
      g.fillStyle = DEST[p.col]; g.beginPath(); g.roundRect(tx - 27, my - 27, 54, 54, 9); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.stroke();
      g.fillStyle = '#ffffff'; shapePath(g, SHAPE[p.col], tx, my, 15); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; g.stroke();
    }
  }
  /* 바닥에 구운 판정 그림 자리(자연 효과가 비울 곳): 목적지 색 띠 · 목적지 판 · 번선 표지 */
  function keepRects() {
    const out = [];
    for (const p of platforms) {
      if (p.yard) { const [sx, sy] = yardSign(p), [tx, my] = yardBoard(p); out.push([sx - 16, sy - 16, 32, 32], [tx - 26, my - 26, 52, 52]); continue; }
      const { x0, x1, side } = p;
      const edge = side < 0 ? x1 : x0;
      out.push([(side < 0 ? edge + 1 : edge - 5) - 3, PLAT_TOP - 7, 10, PLAT_BOT - PLAT_TOP + 14]);
      const [tx] = P(p.n);
      out.push([tx - 31, dockY + 84 - 31, 62, 62]);
      const sx = side < 0 ? x0 + 8 : x1 - 8;
      out.push([sx - 16, PLAT_BOT - 4 - 16, 32, 32]);
    }
    return out;
  }
  function bakeStatic(g) {
    if (BK.ready) {
      g.fillStyle = '#768657'; g.fillRect(bounds.x0 - 2000, bounds.y0 - 2000, bounds.x1 - bounds.x0 + 4000, bounds.y1 - bounds.y0 + 4000);
      drawBoardStatic(g);
      destOverlay(g);
      return;
    }
    ground(g);
    if (hasRoad) road(g);
    trees(g);
    stationHouse(g);
    trackBed(g);
    crossingDeck(g);
    bridges(g);
    platformsArt(g);
    smallSignals(g);
  }

  /* ---------- 움직이는 그림 ---------- */
  /* 다가오는 열차가 갈 길(12-28 신호 상황판): 열차 앞에서 끝까지 그 열차 색 띠 — keys = 지날 간선들 · p0 = 첫 간선에서 이미 지난 비율 */
  function drawTrainWay(g, keys, p0, color, a) {
    const pts = [];
    keys.forEach((k, i) => {
      const c = geom.curves.get(k);
      if (!c) return;
      const n = c.pts.length, i0 = i === 0 && p0 > 0 ? Math.min(n - 1, Math.floor(p0 * (n - 1))) : 0;
      if (i === 0 && p0 > 0) { const q = along(c, Math.min(1, p0)); pts.push([q.x, q.y]); }
      for (let j = i0 + (p0 > 0 && i === 0 ? 1 : 0); j < n; j++) pts.push(c.pts[j]);
    });
    if (pts.length < 2) return;
    const line = () => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); };
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.globalAlpha = 0.34 * a; g.strokeStyle = '#0c1016'; g.lineWidth = 25; line();
    g.globalAlpha = 0.62 * a; g.strokeStyle = color; g.lineWidth = 17; line();
    g.restore();
  }
  const flip = new Map();            /* 분기기 -> 바뀐 시각(텅레일 미끄러짐 120ms) */
  const prevSw = new Map();
  function noteSwitch(S, v, now) { if (prevSw.has(S) && prevSw.get(S) !== v) flip.set(S, now); prevSw.set(S, v); }

  function drawSwitches(g, sim, now, ptrs, holdS, u = 1, hotOf = null, quiet = false) {
    for (const S of board.switches) {
      const [x, y] = P(S);
      const outs = board.out.get(S);
      const sel = sim.sw.get(S);
      noteSwitch(S, sel, now);
      const cs = geom.curves.get(S + '>' + outs[sel]), co = geom.curves.get(S + '>' + outs[1 - sel]);
      const ft = flip.has(S) ? Math.min(1, (now - flip.get(S)) / 120) : 1;
      const held = sim.holds.has(S);
      /* 열린 진로 전체에 불(신호 취급 판처럼): 분기기 → 합류 → 승강장 끝까지 이어 비춤 — 길이 어디로 가는지 한눈에 */
      let a = S, b = outs[sel];
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (let k = 0; k < 6 && b !== undefined; k++) {
        const c = geom.curves.get(a + '>' + b);
        if (!c) break;
        g.strokeStyle = held ? 'rgba(255,96,76,0.5)' : quiet ? 'rgba(255,240,200,0.13)' : 'rgba(255,236,160,0.5)'; g.lineWidth = 19;   /* quiet = 상황판 역: 열린 길은 옅게 · 진한 건 다가오는 열차 길(drawTrainWay) */
        g.beginPath(); c.pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
        if (board.isSwitch(b) || !board.out.get(b) || !board.out.get(b).length) break;
        a = b; b = board.out.get(b)[0];
      }
      /* 구운 분기기 조각(A 기본 길 · B · 바뀌는 중 M) — 없으면 코드 텅레일 */
      const n0 = Math.max(2, Math.round(co.pts.length * 0.3)), n1 = Math.max(2, Math.round(cs.pts.length * 0.3));
      if (BK.ready && drawSwitchPiece(g, S, sel, ft < 1)) { /* 조각이 텅레일을 그림 */ } else {
      g.globalAlpha = 0.75 * ft;
      g.lineCap = 'round';
      for (const s of [-1, 1]) { g.strokeStyle = '#3c3a36'; g.lineWidth = 3.6; offsetLine(g, co.pts, s * GAUGE, 1, n0); g.stroke(); }
      g.globalAlpha = 1;
      const slide = (1 - ft) * 3;
      for (const s of [-1, 1]) { g.strokeStyle = '#f2f4f7'; g.lineWidth = 2.6; offsetLine(g, cs.pts, s * GAUGE + slide * s, 0, n1); g.stroke(); }
      }
      /* 진로 표시등: 열린 길 위 세 점(꾹 = 붉게) */
      for (const [i, p] of [0.36, 0.52, 0.68].entries()) {
        const q = along(cs, p);
        const on = held ? '#ff5a48' : '#fff3c4';
        const glow = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, 13);
        glow.addColorStop(0, held ? 'rgba(255,90,72,0.75)' : 'rgba(255,246,200,0.85)'); glow.addColorStop(1, 'rgba(255,246,200,0)');
        g.globalAlpha = ft * (1 - i * 0.18);
        g.fillStyle = glow; g.beginPath(); g.arc(q.x, q.y, 13, 0, 7); g.fill();
        g.fillStyle = on; g.beginPath(); g.arc(q.x, q.y, 4.6, 0, 7); g.fill();
        g.strokeStyle = 'rgba(30,30,30,0.6)'; g.lineWidth = 1.2; g.stroke();
      }
      g.globalAlpha = 1;
      /* 누름 고리 + 열린 쪽 화살 */
      const p = [...ptrs.values()].find((q) => q.S === S && q.first);
      const press = p && !p.engaged ? 0.9 : 1;
      const Rr = Math.max(RING, 22 * u) * press;   /* 보이는 고리 지름 최소 화면 44px(퀄리티 12-11 A-1) */
      if (held) { g.fillStyle = 'rgba(220,60,48,0.28)'; g.beginPath(); g.arc(x, y, Rr, 0, 7); g.fill(); }
      /* 고리 세기 k(12-12 총괄): 평소 얇고 옅게(0) · 열차가 다가오면 · 꾹 · 누르는 중이면 진하게(1) — 진로 불 · 화살은 그대로 */
      const k = held || p ? 1 : hotOf ? hotOf(S) : 1;
      if (!held) { g.fillStyle = `rgba(16,20,24,${0.05 + 0.11 * k})`; g.beginPath(); g.arc(x, y, Rr, 0, 7); g.fill(); }   /* 반투명 바닥 — 누르는 곳이 '판' 으로 보이게 */
      g.strokeStyle = `rgba(20,24,20,${0.14 + 0.31 * k})`; g.lineWidth = Math.max(6, 4.5 * u) * (0.5 + 0.5 * k); g.beginPath(); g.arc(x, y, Rr, 0, 7); g.stroke();
      g.strokeStyle = held ? '#ff8a7a' : `rgba(255,255,255,${0.34 + 0.58 * k})`; g.lineWidth = Math.max(3.2, 2.4 * u) * (0.5 + 0.5 * k); g.beginPath(); g.arc(x, y, Rr, 0, 7); g.stroke();
      const qa = along(cs, Math.min(0.95, (Rr + 2) / cs.len));
      g.save(); g.translate(qa.x, qa.y); g.rotate(qa.ang);
      g.fillStyle = held ? '#ff8a7a' : '#ffffff'; g.strokeStyle = 'rgba(20,24,20,0.6)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -9); g.lineTo(-6, 9); g.closePath(); g.stroke(); g.fill();
      g.restore();
      if (p && !p.engaged && !p.done && p.charge !== undefined) {
        g.strokeStyle = '#ff8a7a'; g.lineWidth = 5;
        g.beginPath(); g.arc(x, y, Rr + 9, -Math.PI / 2, -Math.PI / 2 + p.charge * Math.PI * 2); g.stroke();
      }
      if (holdS === S) { /* 꾹 중: 전철기 상자 등 */ }
    }
  }

  /* 건널목: 선로 위 열차가 길에서 1.6칸 안이면 경보(붉은 등 번갈아) + 차단기 내림 */
  let bellOn = false;
  /* bar: 건널목 판이면 플레이어 차단기(true 내림 · false 올림) — 없으면 열차가 가까우면 저절로 */
  function drawCrossing(g, sim, now, pos, bar, o = {}) {
    let near = false;
    if (bar !== undefined) near = bar;
    else for (const [, xy] of pos) if (Math.abs(xy[1] - ROAD_Y) < 160 && xy[0] > xMin - 40 && xy[0] < xMax + 40) near = true;
    const blink = Math.floor(now / 380) % 2;
    const baked = BK.ready && drawCrossingPiece(g, bar !== undefined ? (o.barK ?? (bar ? 1 : 0)) > 0.5 : near);
    for (const rc of roadCross) for (const s of [-1, 1]) {
      const px = rc.x - 30, py = ROAD_Y + s * 32;
      if (baked) {
        /* 차단기는 구운 조각 · 경보등 빛만 얹음 */
        if (near) { const on = (blink + (s > 0 ? 1 : 0)) % 2 === 0; const glow = g.createRadialGradient(px, py, 0, px, py, 16); glow.addColorStop(0, on ? 'rgba(255,60,40,0.9)' : 'rgba(255,60,40,0.15)'); glow.addColorStop(1, 'rgba(255,60,40,0)'); g.fillStyle = glow; g.beginPath(); g.arc(px, py, 16, 0, 7); g.fill(); }
        continue;
      }
      /* 차단기 막대(노랑 · 검정 줄): 내리면 제 차로를 가로막고(세로) · 올리면 위에서 보면 짧은 토막 */
      const len = near ? 24 : 7;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px - 2 + 3, s < 0 ? py + 3 : py - len + 3, 5, len);
      for (let i = 0; i * 6 < len; i++) { g.fillStyle = i % 2 ? '#1e1e1e' : '#f0c419'; const yy = s < 0 ? py + i * 6 : py - (i + 1) * 6; g.fillRect(px - 2.5, yy, 5, Math.min(6, len - i * 6)); }
      if (near) {
        const on = (blink + (s > 0 ? 1 : 0)) % 2 === 0;
        const glow = g.createRadialGradient(px, py, 0, px, py, 16);
        glow.addColorStop(0, on ? 'rgba(255,60,40,0.9)' : 'rgba(255,60,40,0.15)'); glow.addColorStop(1, 'rgba(255,60,40,0)');
        g.fillStyle = glow; g.beginPath(); g.arc(px, py, 16, 0, 7); g.fill();
      }
    }
    const ring = near && !bellOn;
    bellOn = near;
    return { near, ring, blinkEdge: near && Math.floor(now / 380) !== Math.floor((now - 17) / 380) };
  }

  /* 입구 신호기: 곧 들어올 열차가 있으면 초록 · 아니면 빨강 */
  function drawGateSignals(g, ups) {
    for (const [gid, n] of gates) {
      const [x, y] = P(n);
      const go = ups.some((u) => u.gate === gid && !u.next && u.eta <= 20);
      g.fillStyle = go ? '#3fe08a' : '#e8483a';
      g.beginPath(); g.arc(go ? x + 33 : x + 27, y, 2.6, 0, 7); g.fill();
      const glow = g.createRadialGradient(go ? x + 33 : x + 27, y, 0, go ? x + 33 : x + 27, y, 9);
      glow.addColorStop(0, go ? 'rgba(63,224,138,0.6)' : 'rgba(232,72,58,0.5)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(go ? x + 33 : x + 27, y, 9, 0, 7); g.fill();
    }
  }

  /* 판 위 열차 자리 · 방향 */
  function trainPose(t, p, motionP) {
    if (t.state === 'node') {
      const [x, y] = P(t.node);
      /* 되돌아 나가는 열차: 닿는 순간 머리 · 꼬리가 바뀜 → 서 있을 때도 나갈 길(같은 곡선 거꾸로)의 첫 방향을 봄 */
      if (t.rev) { const nx = board.out.get(t.node)[0], c = nx !== undefined && geom.curves.get(t.node + '>' + nx); if (c) return { x, y, ang: c.pts[0][2] }; }
      const tg = geom.tan.get(t.node);
      return { x, y, ang: Math.atan2(tg[1], tg[0]) };
    }
    const c = geom.curves.get(t.from + '>' + t.to);
    return along(c, t.state === 'blocked' ? 0.72 : motionP);
  }

  function drawTrain(g, t, pose, o = {}) {
    /* 전철화 역: 판 위 전동차 편성(emu.js) — o.at = 편성 가운데에서 s 떨어진 선로 위 점(살아 있는 열차) · 없으면 곧은 줄(예고 · 막 닿은 열차) */
    if (BK.ready && emu()) {
      const S0 = topSize('X'), F = formation(t.kind, !!(board.real && board.real.longColor && board.real.longColor === t.color), Math.round(S0.half + (S0.back || S0.half)));
      const at = o.at || ((s) => ({ x: pose.x + Math.cos(pose.ang) * s, y: pose.y + Math.sin(pose.ang) * s, ang: pose.ang }));
      const sp = carSpots(F, at);
      drawEmu(g, t.color, sp, { ...o, sh: BK.train.sh });
      g.globalAlpha = o.alpha ?? 1;
      shapePath(g, SHAPE[t.color], sp[0].x, sp[0].y, 9);
      g.fillStyle = '#101214'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2; g.stroke();
      g.globalAlpha = 1;
      return sp;
    }
    /* 보통 열차 = 구운 회색 1량(목적지 색 곱함) · 급행은 쐐기 코 그림 그대로(빨강 신호를 안 듣는 차 — 모양으로 갈려야 함) */
    if (BK.ready && t.kind !== 'X') {
      drawTrainTop(g, t.color, pose.x, pose.y, pose.ang, o);
      const [cx, cy] = roofSpot(pose.x, pose.y, pose.ang);
      g.globalAlpha = o.alpha ?? 1;
      shapePath(g, SHAPE[t.color], cx, cy, 10);
      g.fillStyle = '#101214'; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2.2; g.stroke();
      g.globalAlpha = 1;
      return;
    }
    drawTop(g, t.kind, t.color, pose.x, pose.y, pose.ang, o);
    /* 지붕 위 목적지 도형: 검정 + 흰 테(색약 보조 · 판정 2단서) */
    const S = topSize(t.kind);
    const cx = pose.x + Math.cos(pose.ang) * (S.half - S.back) * 0.5 - Math.cos(pose.ang) * (t.kind === 'X' ? 8 : 0);
    const cy = pose.y + Math.sin(pose.ang) * (S.half - S.back) * 0.5 - Math.sin(pose.ang) * (t.kind === 'X' ? 8 : 0);
    g.globalAlpha = o.alpha ?? 1;
    shapePath(g, SHAPE[t.color], cx, cy, 9);
    g.fillStyle = '#101214'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.8; g.stroke();
    g.globalAlpha = 1;
  }

  /* 입구 위: 곧 들어올 열차(접근 선로 위에 옅게) */
  function drawUpcoming(g, ups, now) {
    const per = new Map();
    for (const u of ups) { if (!per.has(u.gate)) per.set(u.gate, []); per.get(u.gate).push(u); }
    for (const [gid, list] of per) {
      const gn = board.gates.get(gid);
      if (gn === undefined) continue;
      const [x, y] = P(gn);
      list.slice(0, 2).forEach((u, i) => {
        const yy = y - 92 - i * 84;
        const a = u.next ? 0.28 : Math.max(0.4, 1 - u.eta / 60);
        drawTrain(g, { kind: u.kind || 'F', color: u.color }, { x, y: yy, ang: Math.PI / 2 }, { alpha: a, noLights: u.next, headOn: true });
        if (!u.next && u.eta < 60) {
          g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3;
          g.beginPath(); g.arc(x + 30, yy, 9, -Math.PI / 2, -Math.PI / 2 + (1 - u.eta / 60) * Math.PI * 2); g.stroke();
          g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.arc(x + 30, yy, 9, 0, 7); g.stroke();
        }
      });
    }
  }

  return { keepRects, bakeStatic, drawTrainWay, drawSwitches, drawCrossing, drawGateSignals, trainPose, drawTrain, drawUpcoming, platforms, ROAD_Y: hasRoad ? ROAD_Y : undefined, dockY, RING, roadCross };
}
