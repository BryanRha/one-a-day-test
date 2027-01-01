/* 판 위 전동차(전철화 역 — 오쓰키 · 후지산 · 12-11 총괄 '판 위 전동차 · 줄여 그린 편성')
   그림: 아트 조각(assets/track/emu · gk-trackbake-emu — 앞차 cab_head · 가운데 mid/midP · 뒤차 cab_tail · 급행 xcab_*) · 지붕 칸(_mask)에 목적지 색을 곱함
   판정 = 그림: 편성 전체 길이는 예전 1량 그림과 같음(보통 72 · 긴 열차 88 · 급행 예전 급행 길이) — 같은 선을 한 칸 뒤 따라오는 차와 겹치지 않게
   → '줄여 그린 편성': 보통 2량 · 긴 열차(후지산 6량) 3량 · 급행 = 쐐기 앞차 + 뒤차. 차 한 칸은 조각을 찌그러뜨리지 않고 앞쪽(머리) · 가운데만 잘라 씀(창 · 냉방기 크기 그대로)
   각 차는 자기 가운데의 선로 방향으로 따로 돎(굽은 선로) · 거꾸로 나갈 땐 지금 가는 쪽이 앞 = 앞차 조각(전조등)이 늘 가는 쪽 */
import { DEST } from './board_art.js?v=58fe8eec83';

export const EMU = { ready: false, json: null, img: {}, mask: {}, tinted: new Map() };
const WID = 28;                      /* 차 폭(가상) — 예전 1량(30)보다 조금 좁게(두 칸이 갈려 보이게) */
const GAP = 2.5;                     /* 차 사이 틈(가상) — 연결부(gang) 그림 자리 */

const load = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });

export async function loadEmu(base = 'assets/track/emu/') {
  try {
    const j = await (await fetch(base + 'emu.json')).json();
    EMU.json = j;
    await Promise.all(Object.keys(j.pieces).map(async (k) => {
      const [a, m] = await Promise.all([load(base + k + '_lit.png'), load(base + k + '_mask.png')]);
      if (a) EMU.img[k] = a; if (m) EMU.mask[k] = m;
    }));
    EMU.ready = ['cab_head', 'cab_tail', 'mid', 'midP', 'xcab_head', 'xcab_tail'].every((k) => EMU.img[k]);
  } catch (e) { EMU.ready = false; }
  return EMU;
}

/* 지붕 칸(_mask 흰 곳)에만 목적지 색을 곱함 · 조각 × 색마다 한 번 */
function piece(k, color) {
  const key = k + ':' + color;
  if (EMU.tinted.has(key)) return EMU.tinted.get(key);
  const im = EMU.img[k], m = EMU.mask[k];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  if (m && color && DEST[color]) {
    const L = document.createElement('canvas'); L.width = im.width; L.height = im.height;
    const lg = L.getContext('2d');
    lg.drawImage(m, 0, 0, im.width, im.height);
    lg.globalCompositeOperation = 'source-in'; lg.fillStyle = DEST[color]; lg.fillRect(0, 0, L.width, L.height);
    g.globalCompositeOperation = 'multiply'; g.drawImage(L, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0);
  }
  EMU.tinted.set(key, c);
  return c;
}

/* 편성: [조각, 자르는 쪽('front' 앞쪽 · 'mid' 가운데), 뒤집기(뒤차 = 180°)] + 전체 길이 */
export function formation(kind, long, xLen) {
  if (kind === 'X') return { len: xLen, cars: [['xcab_head', 'front', false], ['xcab_tail', 'front', true]] };
  if (long) return { len: 88, cars: [['cab_head', 'front', false], ['midP', 'mid', false], ['cab_tail', 'front', true]] };
  return { len: 72, cars: [['cab_head', 'front', false], ['cab_tail', 'front', true]] };
}

/* 차마다 선로 위 자리: at(s) = 편성 가운데에서 s(앞 +)만큼 떨어진 선로 위 점 { x, y, ang } · 앞차부터 */
export function carSpots(F, at) {
  const n = F.cars.length, L = (F.len - GAP * (n - 1)) / n;
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = F.len / 2 - L / 2 - i * (L + GAP);
    out.push({ ...at(s), len: L, piece: F.cars[i] });
  }
  return out;
}

/* 한 편성 그리기(가상 좌표) · o.alpha · o.ring(테두리) · o.headOn(전조등) · o.sh = 그림자 어긋남 */
export function drawEmu(g, color, spots, o = {}) {
  const sh = o.sh || [4, 5], W = o.wid || WID;   /* o.wid = 차 폭(러시 시험판의 큰 열차) · 없으면 기본 */
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  /* 그림자 먼저(차 사이로 겹쳐 보이지 않게 전부) */
  g.fillStyle = 'rgba(20,24,18,0.32)';
  for (const c of spots) { g.save(); g.translate(c.x + sh[0], c.y + sh[1]); g.rotate(c.ang - Math.PI / 2); g.beginPath(); g.roundRect(-W / 2, -c.len / 2, W, c.len, 4); g.fill(); g.restore(); }
  if (o.ring) for (const c of spots) { g.save(); g.translate(c.x, c.y); g.rotate(c.ang - Math.PI / 2); g.strokeStyle = o.ring; g.lineWidth = o.ringW || 5; g.beginPath(); g.roundRect(-W / 2 - 4, -c.len / 2 - 4, W + 8, c.len + 8, 8); g.stroke(); g.restore(); }
  /* 연결부: 이웃 두 차 끝 사이 가운데 */
  for (let i = 1; i < spots.length; i++) {
    const a = spots[i - 1], b = spots[i], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ang = Math.atan2(Math.sin(a.ang) + Math.sin(b.ang), Math.cos(a.ang) + Math.cos(b.ang));
    g.save(); g.translate(mx, my); g.rotate(ang - Math.PI / 2); g.fillStyle = '#2a2d31'; g.fillRect(-W * 0.3, -GAP, W * 0.6, GAP * 2); g.restore();
  }
  for (const c of spots) {
    const [k, cut, flip] = c.piece, im = piece(k, color), P = EMU.json.pieces[k];
    const cw = P.cell[0], ch = P.cell[1], body = P.check && P.check.bodyPx ? P.check.bodyPx[0] : cw - 4;
    const k2 = W / body, src = Math.min(ch, c.len / k2);             /* 잘라 쓸 세로 길이(그림 px) */
    const sy = cut === 'front' ? ch - src : (ch - src) / 2;               /* 앞 = 그림 아래쪽 */
    g.save(); g.translate(c.x, c.y); g.rotate(c.ang - Math.PI / 2 + (flip ? Math.PI : 0));
    g.drawImage(im, 0, sy, cw, src, -cw * k2 / 2, -c.len / 2, cw * k2, c.len);
    g.restore();
  }
  /* 전조등(앞차 앞 끝) */
  if (o.headOn !== false && !o.noLights && spots.length) {
    const h = spots[0], fx = h.x + Math.cos(h.ang) * (h.len / 2 + 2), fy = h.y + Math.sin(h.ang) * (h.len / 2 + 2);
    const gl = g.createRadialGradient(fx, fy, 0, fx, fy, 16);
    gl.addColorStop(0, 'rgba(255,250,220,0.55)'); gl.addColorStop(1, 'rgba(255,250,220,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(fx, fy, 16, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}
