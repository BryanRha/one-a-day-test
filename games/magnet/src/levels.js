/* 자석 크레인 — 판 정의 · 항만 성장(upgrade.md) · 화면 없음(게임과 봇이 같이 씀)
   판 = { key, id, name, teach, base, cargos, pre, wind, limitSec, assist, order(의뢰), parts(추천) }
   cargos 원소: 'S' 또는 { t, dx(놓을 자리 오프셋), slot(정한 자리 번호) } */

const W = (a, ta, b, tb) => ({ a, ta, b, tb });

/* 훈련 8 — 명세 10.3 (모두 부두 기초 · 잠금 없음) */
export const TRAINING = [
  { id: 1, name: '첫 화물', teach: '매달린 화물은 스스로 멈추지 않아요 — 멎을 때 손을 떼요', cargos: ['S', 'S', 'S'], limitSec: 70, assist: 0.6, easy: 1.8, free: true },
  { id: 2, name: '멈추는 법', teach: '목표 앞에서 미리 줄이면 조용히 도착해요', cargos: ['S', 'S', 'S', 'S', 'S'], limitSec: 70, assist: 0.5, easy: 1.5, free: true },   /* 바람은 4단계부터(난이도 곡선: 새 요소 하나씩) */
  { id: 3, name: '정밀', teach: '흔들림이 멎을 때 놓아요 — 유리는 세게 닿으면 깨져요', cargos: ['S', 'G', 'S', 'G'], limitSec: 70, assist: 0.4, easy: 1.6, free: true },
  { id: 4, name: '바람', teach: '바람이 화물과 탑을 밀어요 — 바람 쪽으로 조금 기다려요', cargos: ['S', 'S', 'S', 'M', 'S', 'S'], wind: W(55, 6.5, 25, 1.2), limitSec: 85 },
  { id: 5, name: '기울어진 탑', teach: '자석 블록을 들고 N(당김) · S(밂)로 탑의 자석 블록을 옮겨요', cargos: ['M', 'S', 'M', 'S', 'S'], pre: [['S', 552], ['S', 566], ['S', 580]], limitSec: 80 },
  { id: 6, name: '무거운 추', teach: '납은 표시된 자리에 — 크게 흔들면 미끄러져요', cargos: ['S', { t: 'L', dx: -36 }, 'S', { t: 'L', dx: 36 }, 'G'], pre: [['S', 540], ['S', 540]], wind: W(45, 7.0, 20, 1.3), limitSec: 90 },
  { id: 7, name: '폭발 드럼', teach: '탑이 높으면 줄이 짧아 더 빨리 흔들려요 — 드럼은 살살', cargos: ['S', 'S', 'S', 'S', 'D', 'D', 'G'], pre: [['S', 540], ['S', 540]], wind: W(55, 5.8, 25, 1.1), limitSec: 100 },
  { id: 8, name: '무게 중심의 법칙', teach: '지금까지 배운 것 전부 — 아래가 버텨야 위가 서요', cargos: ['S', 'M', 'G', { t: 'L', dx: -40 }, 'S', 'D', 'G', 'S'], pre: [['S', 540]], wind: W(60, 6.8, 25, 1.4), limitSec: 120 },
].map((d) => ({ ...d, key: 't' + d.id, mode: 'train', base: 'pad' }));

/* 일감 — 실는 곳마다 4개 · 항만 레벨로 열림 (upgrade.md 3 · 4절) */
const sl = (t, slot) => ({ t, slot });
export const JOBS = [
  /* 트럭 짐칸 — 칸 2 · 높이 제한(위로 쌓을까 옆에 둘까) */
  { key: 'k1', name: '첫 트럭', teach: '짐칸은 두 칸 — 높이 제한선 아래로 나란히 실어요', base: 'truck', cargos: ['S', 'S', 'S', 'S'], limitSec: 70, order: { k: 'noOver', text: '높이 제한 안에 전부' } },
  { key: 'k2', name: '유리 납품', teach: '유리는 아래 칸에 — 위에 무거운 걸 얹으면 위험해요', base: 'truck', cargos: ['S', 'G', 'S', 'G'], limitSec: 75, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'k3', name: '바람 부는 하역장', teach: '바람이 세요 — 짐칸 안쪽으로 겨냥해요', base: 'truck', cargos: ['S', 'M', 'S', 'G'], wind: W(60, 6.4, 25, 1.2), limitSec: 85, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  { key: 'k4', name: '납 두 덩이', teach: '납은 무거워요 — 한 칸에 몰지 말고 나눠요', base: 'truck', cargos: ['L', 'S', 'L', 'G'], limitSec: 90, order: { k: 'noSlip', text: '납을 놓치지 않고' } },
  /* 화차 — 칸이 차면 열차가 덜컹 움직임 */
  { key: 'r1', name: '첫 화차', teach: '한 칸에 두 개 — 칸이 차면 열차가 덜컹 움직여요', base: 'train', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], limitSec: 90, order: { k: 'noCollapse', text: '덜컹에도 안 무너지게' } },
  { key: 'r2', name: '유리 칸', teach: '덜컹일 때 위가 흔들려요 — 유리는 위에, 가운데에', base: 'train', cargos: ['S', 'G', 'S', 'G', 'S', 'S'], limitSec: 95, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'r3', name: '특대 강관', teach: '강관은 넓고 무거워요 — 칸 가운데에 바닥으로', base: 'train', cargos: ['X', 'S', 'X', 'S', 'S', 'G'], wind: W(40, 6.9, 18, 1.3), limitSec: 100, order: { k: 'pins', n: 3, text: '정밀 3개' } },
  { key: 'r4', name: '드럼 열차', teach: '드럼은 살살 — 덜컹 전에 가운데로', base: 'train', cargos: ['S', 'D', 'S', 'D', 'S', 'G'], wind: W(50, 6.1, 22, 1.2), limitSec: 100, order: { k: 'noBreak', text: '아무것도 깨지 않고' } },
  /* 배 갑판 — 기우뚱(흔들림이 멎는 순간과 갑판이 수평인 순간을 겹치기) */
  { key: 'd1', name: '첫 배', teach: '갑판이 천천히 기울어요 — 수평일 때 놓으면 안전해요', base: 'deck', cargos: ['S', 'S', 'S', 'S'], limitSec: 80, order: { k: 'level', n: 2, text: '갑판 수평일 때 정밀 2' } },
  { key: 'd2', name: '유리 선적', teach: '기울 때 놓으면 탑이 같이 기울어요', base: 'deck', cargos: ['S', 'G', 'S', 'S', 'G'], limitSec: 90, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'd3', name: '강관 선적', teach: '강관은 넓어서 기울기에 버텨요 — 바닥으로', base: 'deck', cargos: ['X', 'S', 'S', 'M', 'S'], wind: W(45, 6.6, 20, 1.2), limitSec: 95, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  { key: 'd4', name: '폭풍 전야', teach: '바람과 파도가 같이 와요 — 둘이 멎는 순간을 노려요', base: 'deck', cargos: ['S', 'S', 'L', 'S', 'G'], wind: W(65, 6.3, 28, 1.3), limitSec: 105, order: { k: 'noCollapse', text: '무너지지 않고' } },
  /* 움직이는 트럭 — 지나가는 동안 앞질러 겨냥 */
  { key: 'm1', name: '지나가는 트럭', teach: '트럭이 지나가요 — 떨어지는 동안 갈 거리만큼 앞에 놓아요', base: 'mover', cargos: ['S', 'S', 'S', 'S'], limitSec: 70, order: { k: 'all', text: '전부 실어 보내기' } },
  { key: 'm2', name: '유리 배달', teach: '움직이는 짐칸에도 유리는 살살', base: 'mover', cargos: ['S', 'G', 'S', 'G'], limitSec: 70, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'm3', name: '바람 속 배달', teach: '바람과 트럭이 같은 쪽이면 덜 앞질러요', base: 'mover', cargos: ['S', 'M', 'S', 'S', 'G', 'S'], wind: W(50, 6.4, 22, 1.2), limitSec: 85, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  { key: 'm4', name: '마지막 배달', teach: '지금까지 배운 것 전부', base: 'mover', cargos: ['S', 'L', 'S', 'G', 'S', 'D'], wind: W(40, 7.1, 20, 1.3), limitSec: 95, order: { k: 'all', text: '전부 실어 보내기' } },
].map((d, i) => ({ ...d, mode: 'job', id: 9 + i }));

export const LEVELS = [...TRAINING, ...JOBS];
export const byKey = (k) => LEVELS.find((d) => d.key === k) || TRAINING[0];

/* 항만 넓히기 — 누적 실적(kit xp)으로 열림 · 줄지 않음 */
export const PORT = [
  { lv: 1, xp: 0, name: '빈 부두', adds: [], opens: [], parts: [] },
  { lv: 2, xp: 150, name: '컨테이너 야적장', adds: ['yard'], opens: ['truck'], parts: ['motor.fast'] },
  { lv: 3, xp: 500, name: '붉은 창고', adds: ['yard', 'shed'], opens: ['train'], parts: ['cable.short'] },
  { lv: 4, xp: 1100, name: '큰 배가 드는 부두', adds: ['yard', 'shed', 'ship'], opens: ['deck'], parts: ['mag.strong'] },
  { lv: 5, xp: 2000, name: '등대 항만', adds: ['yard', 'shed', 'ship', 'light'], opens: ['mover'], parts: ['mag.light', 'motor.fine'] },
];
export const portOf = (xp) => { let p = PORT[0]; for (const q of PORT) if (xp >= q.xp) p = q; return p; };
export const nextPort = (xp) => PORT.find((q) => q.xp > xp) || null;
export const baseOpen = (base, xp) => base === 'pad' || PORT.some((q) => xp >= q.xp && q.opens.includes(base));
export const partOpen = (slot, id, xp) => id === 'std' || PORT.some((q) => xp >= q.xp && q.parts.includes(slot + '.' + id));

/* 의뢰 판정 — 결과 요약(sum)으로 */
export function orderMet(def, sum) {
  const o = def.order; if (!o || !sum.clear) return false;
  switch (o.k) {
    case 'noOver': return !sum.overs;
    case 'noBreak': return !sum.breaks && !sum.explodes;
    case 'noSlip': return !sum.slips;
    case 'noCollapse': return !sum.collapsed;
    case 'combo': return sum.maxCombo >= o.n;
    case 'pins': return sum.precision >= o.n;
    case 'level': return sum.levelPins >= o.n;
    case 'all': return sum.delivered === sum.total;
    default: return false;
  }
}
/* 실적 = 점수 ÷ 40 + 의뢰 보너스(훈련 1~3 은 작게) */
export function xpOf(def, sum, met) {
  if (!sum.delivered) return 0;
  return Math.max(1, Math.round(Math.max(0, sum.score) / 40)) + (met ? 15 : 0) + 20 * (sum.rare || 0);
}

/* 특대 화물(가끔 · 희소성 — 대표 12-11): 일감 판 15% 확률로 화물 하나가 특대(점수 2배 · 실적 +20) · 트럭은 높이 제한 때문에 빼고
   어디에 넣어도 참조 봇이 깨는지는 stage_bot '특대' 절이 확인 */
export const RARE = { chance: 0.15, xp: 20 };
export function withRare(def, rnd = Math.random, force = false) {
  if (def.mode !== 'job' || def.base === 'truck' || (!force && rnd() >= RARE.chance)) return def;
  const n = def.cargos.length, at = 2 + Math.floor(rnd() * Math.max(1, n - 3));
  const cargos = def.cargos.slice(); cargos[at] = { t: 'X', rare: true };
  return { ...def, cargos, rareAt: at };
}
