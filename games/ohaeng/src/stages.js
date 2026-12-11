/* 왕관석 공방(구 오늘의 오행 머지) — 병 모양 · 판 5개 · 오늘의 판 (데이터만 · 브라우저와 봇이 함께 씀)
   판 = { 목표, 병 모양, 처음 배치, 장애물, 구슬 순서(씨앗 · 앞부분 고정 seq · 나머지 pool 가중치), 떨어뜨림 횟수, 별 기준 }
   병은 왼쪽 윤곽 점(위 → 아래)을 좌우로 뒤집어 붙이고 부드럽게 이은 뒤 짧은 선분으로 나눔 → 물리 선분과 그림이 같은 점(그림 = 판정) */
import { W } from './sim.js?v=7542b25ec3';

function catmull(pts, per) {
  const out = [];
  const P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function makeJar(id, left, opt = {}) {
  const full = left.concat(left.slice().reverse().map(([x, y]) => [W - x, y]));
  const poly = catmull(full, opt.per || 5);
  /* 둘레 방향(넓이 부호)으로 안쪽 법선을 정함 */
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length]; area += x1 * y2 - x2 * y1; }
  const sgn = area > 0 ? 1 : -1;
  const segs = [];
  for (let i = 0; i < poly.length - 1; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[i + 1];
    const ex = bx - ax, ey = by - ay, l = Math.hypot(ex, ey);
    if (l < 0.01) continue;
    segs.push({ ax, ay, bx, by, l2: l * l, nx: -ey / l * sgn, ny: ex / l * sgn, r: 0 });
  }
  const top = left[0][1];
  let bottom = 0; for (const p of poly) bottom = Math.max(bottom, p[1]);
  return { id, poly, segs, mouthL: left[0][0], mouthR: W - left[0][0], top, line: top + (opt.line || 16), bottom, name: opt.name || '' };
}

export const JARS = {
  wide: makeJar('wide', [[50, 206], [42, 236], [32, 290], [27, 370], [30, 460], [42, 530], [66, 570], [104, 584], [140, 586]], { name: '놋쇠 진열함' }),
  bowl: makeJar('bowl', [[16, 262], [26, 324], [46, 404], [74, 472], [106, 530], [138, 566], [168, 580]], { name: '무쇠 도가니' }),
  funnel: makeJar('funnel', [[22, 208], [34, 244], [90, 312], [112, 340], [114, 380], [110, 500], [112, 560], [126, 582], [150, 586]], { name: '깔때기 체' }),
  ledge: makeJar('ledge', [[46, 206], [40, 250], [36, 320], [36, 384], [70, 401], [84, 413], [70, 425], [38, 440], [36, 500], [44, 556], [70, 580], [110, 586], [150, 586]], { name: '선반 진열함', per: 4 }),
  divider: makeJar('divider', [[46, 206], [38, 240], [28, 300], [24, 380], [26, 470], [36, 540], [60, 576], [100, 586], [150, 588]], { name: '두 칸 보석함' }),
};

const DIVIDER = [{ ax: 180, ay: 590, bx: 180, by: 478, l2: 112 * 112, nx: 1, ny: 0, r: 6 }];

/* 별: 깼을 때 남은 구슬이 s3 이상이면 ★3 · s2 이상이면 ★2 · 아니면 ★1 (봇 결과로 정함 — docs/bot_v01.json) */
export const STAGES = [
  {
    n: 1, name: '첫 의뢰', floor: 1, client: '남작 부인', quote: '오늘 밤 무도회에 달 루비 하나가 필요해요. 크지 않아도 됩니다.', thanks: '남작 부인이 아주 만족했어요', jar: 'wide', card: 'basic', seed: 1101,
    goals: [{ k: 'make', t: 3, n: 1 }],
    drops: 20, seq: [0, 0, 1, 2, 0, 1, 0], pool: [[0, 5], [1, 3], [2, 2]],
    stars: [14, 11],
    tip: '같은 돌 둘이 닿으면 한 단계 큰 보석이 돼요 {0}+{0}={1}',
  },
  {
    n: 2, name: '붉은 돌 다듬기', floor: 2, client: '상단 회계관', quote: '금고에 붉은 원석이 넘쳐요. 다섯 번만 쪼개 주시오.', thanks: '회계관이 금고 문을 활짝 열었어요', jar: 'bowl', card: 'clash', seed: 2207,
    goals: [{ k: 'break', n: 5 }],
    pair: { e: 4, tag: '의뢰' },
    drops: 24, seq: [8, 0, 8], pool: [[0, 3], [1, 2], [8, 4]],
    place: [[3, 120, 520], [3, 240, 520], [2, 180, 500], [2, 84, 440], [2, 276, 440], [2, 180, 420]],
    stars: [9, 5],
    tip: '위쪽 쪼개기표에서 화살표 쪽 돌 위로 떨어뜨리면 쪼개져요 — 떼기 전에 금이 보이는지 보세요',
  },
  {
    n: 3, name: '좁은 갱도', floor: 3, client: '항구의 상인 조합장', quote: '값만 맞으면 무엇이든 좋소. 감정가 240 이상으로.', thanks: '조합장이 값을 후하게 쳐 줬어요', jar: 'funnel', card: 'funnel', seed: 3313,
    goals: [{ k: 'score', n: 240 }],
    drops: 30, pool: [[0, 4], [1, 3], [2, 3], [3, 2], [4, 1]],
    stars: [5, 3],
    tip: '통 아래쪽은 좁아요 — 큰 보석은 위쪽 넓은 곳에서 만들어요',
  },
  {
    n: 4, name: '껍질 속 원석', floor: 4, client: '늙은 광부', quote: '갱도에서 캐 온 껍질 덮인 돌 셋, 속을 꺼내 봐 주시겠소?', thanks: '늙은 광부가 눈을 반짝였어요', jar: 'ledge', card: 'ice', seed: 4421,
    goals: [{ k: 'free', n: 3 }],
    drops: 22, pool: [[0, 4], [1, 3], [2, 3], [3, 2], [4, 1]],
    stones: [[124, 476, 14], [236, 476, 14]],
    place: [[2, 92, 562, 'ice'], [3, 268, 556, 'ice'], [1, 180, 512, 'ice']],
    stars: [9, 5],
    tip: '껍질에 싸인 돌 {2i} 바로 옆에서 같은 돌 둘을 합치면 껍질이 벗겨져요',
  },
  {
    n: 5, name: '왕관석 의뢰', floor: 5, client: '왕실 시종장', quote: '대관식까지 이레. 왕관 한가운데 놓을 돌을 맡깁니다.', thanks: '대관식 왕관에 우리 돌이 올라가요', seal: 1, jar: 'divider', card: 'divider', seed: 5531, boss: 1,
    goals: [{ k: 'taiji', n: 1 }],
    pair: { e: 2, tag: '조심' },
    drops: 40, pool: [[0, 4], [1, 3], [2, 3], [3, 2], [4, 1]],
    extraSegs: DIVIDER,
    place: [[3, 70, 560], [2, 118, 566], [1, 150, 560], [4, 62, 505], [0, 108, 520], [9, 248, 524], [9, 198, 350, 'ice']],
    stars: [24, 14],
    tip: '껍질에 갇힌 {9i} 바로 옆에서 돌을 합쳐 꺼내 주세요',
  },
];
for (const s of STAGES) s.jarShape = JARS[s.jar];

/* 날짜 → 다섯 색 중 하나(60일 주기 · 10일마다 두 날씩 같은 색). 시세 오른 원석 색을 정하는 데만 씀 */
export function dayElement(d = new Date()) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  const jdn = day + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  const idx = ((jdn + 49) % 60 + 60) % 60;
  return Math.floor((idx % 10) / 2);
}
export function dayKey(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }

/* 오늘의 경매: 놋쇠 진열함 · 끝없는 감정가 · 그날 모두 같은 원석 순서 · 날짜로 정해지는 '시세 오른 원석' 색은 세공 감정가 2배
   (sim 의 luck 필드를 그대로 씀 — 화면에는 운세 · 일진 말을 쓰지 않음) */
export function dailyStage(d = new Date(), luck) {
  const k = dayKey(d);
  return {
    n: 0, daily: 1, name: '오늘의 경매', jar: 'wide', jarShape: JARS.wide, seed: (k * 2654435761) >>> 0,
    goals: [], drops: null, pool: [[0, 4], [1, 3], [2, 3], [3, 2], [4, 1.5]],
    luck: luck == null ? dayElement(d) : luck,
  };
}
