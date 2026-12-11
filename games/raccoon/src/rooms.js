/* 방 묶음 — 거실류 · 주방류 · 서재류 각 2개(v0.1). 좌표는 세계 u(960 × 1600, y 아래로) · 각도는 화면 기준(0 = 오른쪽, −90 = 위)
   단일 출처: 이 파일. tools/room_check.mjs 가 매번 검사(가림막 밖 · 줍기 가능 · 우회로 · 엄폐 3초 · 로봇 길 · 시작 칸 안전 …)
   - occ: 가림막(지나갈 수 없고 시선을 막음) · k = 그림 종류
   - hide: 엄폐 칸(0.25초 멈추면 숨음) · creak: 삐걱 칸 · sensors: 센서등 칸 · floors: 바닥 재질이 다른 칸
   - loot: near(입구 근처 간식) · mid(냉장고 간식) · deep(깊은 곳 후보 3 — 씨앗으로 2곳에 놓고 그중 goldenN 개가 황금)
   - lures: 유인 물건 후보(씨앗으로 lureN 개)
   - owners.angles: 시선 목록 · busy: 그 각도는 '하던 일'(가림막을 봄 · 시선 검사 E2 에서 뺌) */
import { ROOM, LOOT } from './constants.js?v=28aad55267';
import { rng } from './geom.js?v=28aad55267';

/* 야식 도감(18 + 전설 3) — 이름은 우리가 지은 것 */
export const FOODS = {
  snack: [
    { id: 'chips', name: '감자칩', c: '#e8b04a' }, { id: 'chocobar', name: '초코바', c: '#7a4a2a' }, { id: 'gummy', name: '곰 젤리', c: '#ff7a8a' },
    { id: 'tangerine', name: '귤', c: '#ff9a2a' }, { id: 'bananamilk', name: '바나나 우유', c: '#f6dc6a' }, { id: 'fishbread', name: '붕어빵', c: '#c98a3e' },
  ],
  fridge: [
    { id: 'sausage', name: '소시지', c: '#d0604a' }, { id: 'icecream', name: '아이스크림', c: '#f4d8e8' }, { id: 'pudding', name: '푸딩', c: '#f2c46a' },
    { id: 'onigiri', name: '삼각김밥', c: '#e9eef2' }, { id: 'yogurt', name: '요구르트', c: '#f7f1e3' }, { id: 'dumpling', name: '만두', c: '#efe3c8' },
  ],
  golden: [
    { id: 'chicken', name: '치킨', c: '#d98a2b' }, { id: 'jokbal', name: '족발', c: '#8a4a2a' }, { id: 'pizza', name: '피자', c: '#e8a23a' },
    { id: 'tteokbokki', name: '떡볶이', c: '#e0452e' }, { id: 'cake', name: '조각 케이크', c: '#f6e0d0' }, { id: 'malatang', name: '마라탕', c: '#c2391f' },
  ],
  legend: [
    { id: 'crownchicken', name: '왕관 치킨 한 마리', c: '#ffd35a' }, { id: 'bossam', name: '보쌈 한 상', c: '#f0c08a' }, { id: 'birthdaycake', name: '생일 케이크 한 판', c: '#ffe6f0' },
  ],
};
export const FOOD_LIST = [...FOODS.snack.map((f) => ({ ...f, kind: 'snack' })), ...FOODS.fridge.map((f) => ({ ...f, kind: 'fridge' })), ...FOODS.golden.map((f) => ({ ...f, kind: 'golden' })), ...FOODS.legend.map((f) => ({ ...f, kind: 'legend' }))];
export const foodById = (id) => FOOD_LIST.find((f) => f.id === id);

const R = (x, y, w, h, k) => ({ x, y, w, h, k });

export const ROOMS = [
  /* ── 거실 1: TV 앞 방석에 앉은 집주인 · 소파 뒤 마루 띠(달리면 들킨다 배우는 장면) ── */
  {
    id: 'L1', kind: 'living', name: '거실', sub: 'TV 소리에 묻혀서', surface: 'carpet', par: 45,
    window: R(90, 1530, 200, 70), start: { x: 190, y: 1466 },
    floors: [{ ...R(170, 860, 620, 120), s: 'wood' }],
    lesson: R(170, 860, 620, 120),
    occ: [
      R(330, 30, 320, 80, 'tv'), R(780, 40, 180, 110, 'cabinet'), R(0, 330, 70, 260, 'shelf_v'),
      R(320, 760, 320, 90, 'sofa'), R(420, 450, 120, 70, 'lowtable'), R(740, 520, 180, 150, 'dining'),
      R(40, 640, 90, 90, 'plant'), R(720, 1240, 160, 130, 'armchair'),
    ],
    hide: [
      R(0, 1290, 110, 150, 'curtain'), R(700, 1160, 200, 75, 'chair'), R(135, 625, 120, 120, 'plant'),
      R(200, 740, 115, 110, 'sofa'), R(730, 675, 200, 80, 'table'), R(80, 150, 130, 110, 'basket'), R(660, 160, 110, 100, 'cabinet'),
    ],
    creak: [], sensors: [],
    loot: [
      { x: 330, y: 1370, tier: 'near' }, { x: 560, y: 1430, tier: 'near' },
      { x: 120, y: 1020, tier: 'mid' }, { x: 840, y: 1060, tier: 'mid' }, { x: 480, y: 920, tier: 'mid' },
      { x: 170, y: 290, tier: 'deep' }, { x: 760, y: 280, tier: 'deep' }, { x: 640, y: 300, tier: 'deep' },
    ],
    midN: 3, goldenN: 1,
    lures: [{ x: 420, y: 1130, k: 'can' }, { x: 600, y: 1180, k: 'can' }, { x: 280, y: 1150, k: 'can' }], lureN: 1,
    owners: [{ x: 480, y: 700, angles: [-85, -150, -95, -30, -110, 180, -70, -15], busy: [-85, -95], tv: true, pose: 'sit' }],
    robots: [], cats: [],
  },
  /* ── 거실 2: 안락의자에서 휴대폰 보는 집주인 · 소파 둘 · 현관 마루 ── */
  {
    id: 'L2', kind: 'living', name: '거실', sub: '소파가 둘', surface: 'carpet', par: 50,
    window: R(670, 1530, 200, 70), start: { x: 770, y: 1466 },
    floors: [{ ...R(0, 0, 290, 250), s: 'wood' }],
    occ: [
      R(520, 0, 300, 70, 'shelf_h'), R(560, 380, 300, 100, 'sofa'), R(560, 720, 100, 300, 'sofa_v'), R(40, 640, 120, 100, 'lowtable'),
      R(260, 680, 140, 100, 'armchair'), R(880, 560, 80, 300, 'tv_v'), R(860, 1110, 80, 80, 'plant'), R(0, 1130, 90, 210, 'cabinet_v'),
    ],
    hide: [
      R(850, 1360, 110, 150, 'curtain'), R(665, 740, 90, 240, 'sofa'), R(95, 1150, 100, 120, 'cabinet'), R(0, 270, 120, 120, 'coat'),
      R(830, 80, 120, 120, 'shelf'), R(750, 1100, 105, 100, 'plant'), R(380, 1180, 140, 100, 'basket'), R(580, 485, 200, 60, 'sofa'), R(330, 330, 110, 90, 'basket'), R(560, 250, 110, 80, 'basket'),
    ],
    creak: [], sensors: [],
    loot: [
      { x: 640, y: 1380, tier: 'near' }, { x: 900, y: 1280, tier: 'near' },
      { x: 150, y: 1420, tier: 'mid' }, { x: 470, y: 1060, tier: 'mid' }, { x: 790, y: 900, tier: 'mid' },
      { x: 150, y: 160, tier: 'deep' }, { x: 620, y: 220, tier: 'deep' }, { x: 440, y: 300, tier: 'deep' },
    ],
    midN: 2, goldenN: 1,
    lures: [{ x: 560, y: 1200, k: 'can' }, { x: 820, y: 1000, k: 'ball' }, { x: 300, y: 1300, k: 'can' }], lureN: 1,
    owners: [{ x: 330, y: 630, angles: [-90, -45, 0, -135, -150, -60, 20, -110], pose: 'chair' }],
    robots: [], cats: [],
  },
  /* ── 주방 1: 가스레인지 앞 집주인 · 가운데 센서등 · 아일랜드를 도는 로봇 ── */
  {
    id: 'K1', kind: 'kitchen', name: '주방', sub: '센서등이 켜지면 끝', surface: 'tile', par: 50,
    window: R(80, 1530, 200, 70), start: { x: 180, y: 1466 },
    floors: [],
    occ: [
      R(0, 0, 620, 110, 'counter'), R(860, 380, 100, 260, 'fridge'), R(330, 700, 300, 150, 'island'),
      R(640, 1150, 220, 150, 'dining'), R(0, 500, 90, 260, 'cabinet_v'), R(880, 1380, 70, 70, 'bin'),
    ],
    hide: [
      R(0, 1380, 110, 130, 'mat'), R(780, 1370, 95, 120, 'bin'), R(330, 855, 300, 60, 'island'),
      R(760, 650, 160, 90, 'fridge'), R(95, 520, 90, 120, 'cabinet'), R(630, 20, 110, 110, 'counter'), R(660, 1305, 200, 70, 'table'), R(700, 330, 130, 80, 'mat'), R(40, 300, 120, 90, 'mat'),
    ],
    creak: [],
    sensors: [{ ...R(240, 560, 480, 440), lamp: { x: 480, y: 780 } }],
    loot: [
      { x: 330, y: 1390, tier: 'near' }, { x: 560, y: 1450, tier: 'near' },
      { x: 130, y: 1100, tier: 'mid' }, { x: 780, y: 1060, tier: 'mid' }, { x: 480, y: 1080, tier: 'mid' },
      { x: 800, y: 300, tier: 'deep' }, { x: 700, y: 190, tier: 'deep' }, { x: 150, y: 250, tier: 'deep' },
    ],
    midN: 3, goldenN: 2,
    lures: [{ x: 300, y: 1200, k: 'can' }, { x: 560, y: 1080, k: 'ball' }, { x: 160, y: 900, k: 'can' }], lureN: 2,
    owners: [{ x: 330, y: 170, angles: [-90, 60, 120, -90, 0, 150, 90], busy: [-90], pose: 'stand', cook: true }],
    robots: [],   /* 로봇은 주방 2 · 서재 1 만(주방 1은 센서등이 주인공) */
    cats: [],
  },
  /* ── 주방 2: 식탁에서 라면 먹는 집주인 · 센서등 두 칸 · 선반 둘레 로봇 ── */
  {
    id: 'K2', kind: 'kitchen', name: '주방', sub: '야식 끓이는 밤', surface: 'tile', par: 55,
    window: R(380, 1530, 200, 70), start: { x: 480, y: 1466 },
    floors: [],
    occ: [
      R(0, 0, 960, 100, 'counter'), R(880, 100, 80, 480, 'counter_v'), R(0, 300, 100, 250, 'fridge'),
      R(360, 600, 240, 160, 'dining'), R(130, 1090, 200, 70, 'shelf_low'), R(630, 1090, 200, 70, 'shelf_low'),
    ],
    hide: [
      R(0, 1380, 120, 130, 'mat'), R(850, 1380, 110, 130, 'mat'), R(130, 1165, 200, 60, 'shelf'), R(630, 1165, 200, 60, 'shelf'),
      R(105, 560, 100, 110, 'fridge'), R(760, 110, 115, 110, 'counter'), R(380, 765, 200, 60, 'table'), R(200, 280, 120, 90, 'mat'),
    ],
    creak: [],
    sensors: [{ ...R(110, 600, 230, 360), lamp: { x: 225, y: 780 } }, { ...R(620, 600, 250, 360), lamp: { x: 745, y: 780 } }],
    loot: [
      { x: 260, y: 1420, tier: 'near' }, { x: 720, y: 1430, tier: 'near' },
      { x: 200, y: 1250, tier: 'mid' }, { x: 760, y: 1040, tier: 'mid' }, { x: 480, y: 1120, tier: 'mid' },
      { x: 170, y: 240, tier: 'deep' }, { x: 790, y: 300, tier: 'deep' }, { x: 200, y: 440, tier: 'deep' },
    ],
    midN: 3, goldenN: 2,
    lures: [{ x: 480, y: 1320, k: 'can' }, { x: 120, y: 980, k: 'ball' }, { x: 840, y: 980, k: 'can' }], lureN: 2,
    owners: [{ x: 480, y: 545, angles: [90, -150, 180, -30, 0, -90, -120, -60, 90], busy: [90], pose: 'sit' }],
    robots: [{ path: [{ x: 80, y: 980 }, { x: 880, y: 980 }, { x: 880, y: 1250 }, { x: 80, y: 1250 }] }],
    cats: [],
  },
  /* ── 서재 1: 책장 두 줄 · 가운데 통로 삐걱 · 방석 위 고양이 · 책상 집주인 · 책장 둘레 로봇 ── */
  {
    id: 'S1', kind: 'study', name: '서재', sub: '고양이가 제일 무섭다', surface: 'wood', par: 55,
    window: R(60, 1530, 200, 70), start: { x: 160, y: 1466 },
    floors: [],
    occ: [
      R(180, 560, 560, 80, 'shelf_h'), R(180, 1000, 560, 80, 'shelf_h'), R(640, 120, 260, 120, 'desk'),
      R(720, 1300, 160, 140, 'armchair'), R(40, 180, 90, 90, 'globe'),
    ],
    hide: [
      R(0, 1350, 110, 130, 'curtain'), R(700, 1225, 200, 70, 'chair'), R(745, 560, 100, 85, 'shelf'),
      R(620, 860, 110, 110, 'books'), R(850, 430, 110, 120, 'curtain'), R(135, 170, 100, 120, 'globe'), R(190, 1085, 130, 70, 'shelf'), R(860, 0, 100, 100, 'plant'), R(380, 400, 120, 90, 'books'),
    ],
    creak: [R(180, 660, 560, 320), R(0, 1160, 420, 110)],
    sensors: [],
    loot: [
      { x: 380, y: 1420, tier: 'near' }, { x: 110, y: 1290, tier: 'near' },
      { x: 920, y: 1250, tier: 'mid' }, { x: 470, y: 1300, tier: 'mid' }, { x: 710, y: 700, tier: 'mid' },
      { x: 280, y: 170, tier: 'deep' }, { x: 470, y: 330, tier: 'deep' }, { x: 900, y: 640, tier: 'deep' },
    ],
    midN: 3, goldenN: 2,
    lures: [{ x: 600, y: 1420, k: 'ball' }, { x: 860, y: 760, k: 'can' }, { x: 90, y: 860, k: 'ball' }], lureN: 2,
    owners: [{ x: 770, y: 300, angles: [-90, 180, 135, 90, -165, 150], busy: [-90], pose: 'chair' }],
    robots: [{ path: [{ x: 110, y: 940 }, { x: 810, y: 940 }, { x: 810, y: 1140 }, { x: 110, y: 1140 }] }],
    cats: [{ x: 460, y: 790, face: 90 }],
  },
  /* ── 서재 2: 책 더미 미로 · 독서 의자 집주인 · 창틀 고양이 · 삐걱 세 칸 ── */
  {
    id: 'S2', kind: 'study', name: '서재', sub: '책 더미 미로', surface: 'wood', par: 55,
    window: R(700, 1530, 200, 70), start: { x: 800, y: 1466 },
    floors: [],
    occ: [
      R(300, 0, 500, 80, 'shelf_h'), R(150, 1150, 120, 120, 'books'), R(450, 1040, 100, 160, 'books'), R(700, 900, 160, 100, 'books'),
      R(250, 700, 180, 90, 'books'), R(620, 470, 100, 140, 'books'), R(110, 300, 140, 100, 'books'), R(420, 170, 120, 90, 'readchair'),
    ],
    hide: [
      R(850, 1380, 110, 130, 'curtain'), R(275, 1160, 95, 110, 'books'), R(555, 1060, 95, 120, 'books'), R(435, 700, 100, 90, 'books'),
      R(20, 410, 110, 110, 'books'), R(725, 480, 100, 120, 'books'), R(820, 90, 120, 110, 'curtain'), R(20, 160, 110, 100, 'curtain'), R(400, 520, 100, 90, 'books'),
    ],
    creak: [R(0, 860, 420, 150), R(560, 640, 400, 120), R(290, 380, 380, 110)],
    sensors: [],
    loot: [
      { x: 640, y: 1400, tier: 'near' }, { x: 890, y: 1260, tier: 'near' },
      { x: 310, y: 1040, tier: 'mid' }, { x: 600, y: 860, tier: 'mid' }, { x: 120, y: 620, tier: 'mid' },
      { x: 110, y: 110, tier: 'deep' }, { x: 860, y: 260, tier: 'deep' }, { x: 520, y: 500, tier: 'deep' },
    ],
    midN: 3, goldenN: 2,
    lures: [{ x: 760, y: 1200, k: 'ball' }, { x: 300, y: 920, k: 'can' }, { x: 900, y: 760, k: 'can' }], lureN: 2,
    owners: [{ x: 480, y: 310, angles: [90, 45, 135, 180, 0, 70, 110], pose: 'chair' }],
    robots: [],
    cats: [{ x: 900, y: 690, face: 180 }],
  },
];
export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
export const KINDS = ['living', 'kitchen', 'study'];
export const KIND_NAME = { living: '거실', kitchen: '주방', study: '서재' };

/** 판 하나의 방 3개 고르기(거실류 → 주방류 → 서재류) */
export function pickRooms(seed, only = null) {
  const r = rng(seed ^ 0x5bd1e995);
  if (only) return only.map((id) => ROOM_BY_ID[id]).filter(Boolean);
  return KINDS.map((k) => r.pick(ROOMS.filter((x) => x.kind === k)));
}

/** 방 정의 + 씨앗 → 판에서 쓰는 방(야식 종류 · 황금 자리 · 유인 자리 · 적 위상) */
export function buildRoom(def, seed, opt = {}) {
  const r = rng((seed * 2654435761) ^ hash(def.id));
  const room = {
    def, id: def.id, kind: def.kind, name: def.name, sub: def.sub, W: ROOM.W, H: ROOM.H, surface: def.surface, par: def.par,
    window: def.window, start: def.start, occ: def.occ, hide: def.hide, creak: def.creak, sensors: def.sensors, floors: def.floors || [], lesson: def.lesson || null,
    loot: [], lures: [], owners: [], robots: [], cats: [], seed,
  };
  const used = new Set();
  const food = (kind) => {
    const pool = FOODS[kind].filter((f) => !used.has(f.id));
    const f = r.pick(pool.length ? pool : FOODS[kind]); used.add(f.id); return f;
  };
  const mk = (p, kind) => { const f = food(kind); room.loot.push({ x: p.x, y: p.y, kind, id: f.id, name: f.name, value: LOOT.value[kind], taken: false, tier: p.tier }); };
  for (const p of def.loot.filter((l) => l.tier === 'near')) mk(p, 'snack');
  for (const p of r.shuffle(def.loot.filter((l) => l.tier === 'mid')).slice(0, def.midN ?? 2)) mk(p, 'fridge');
  /* 깊은 곳: 후보 3곳 중 2곳 · 그중 goldenN 개가 황금(켤 자리: 운세 버프 — 일반 자리 1~2곳을 황금으로 바꾸기) */
  const deep = r.shuffle(def.loot.filter((l) => l.tier === 'deep')).slice(0, 2);
  deep.forEach((p, i) => mk(p, i < (def.goldenN || 1) ? 'golden' : 'fridge'));
  /* 전설: 방마다 3% — 황금 하나를 전설로(확률 공개 · 올리지 않음) */
  const legendRoll = opt.forceLegend ? 0 : r();
  if (legendRoll < LOOT.legendChance) {
    const g = room.loot.find((l) => l.kind === 'golden');
    if (g) { const f = r.pick(FOODS.legend); Object.assign(g, { kind: 'legend', id: f.id, name: f.name, value: LOOT.value.legend }); }
  }
  for (const p of r.shuffle(def.lures.slice()).slice(0, def.lureN || 1)) room.lures.push({ x: p.x, y: p.y, k: p.k, taken: false });
  for (const o of def.owners) {
    const n = o.angles.length, start = r.int(n);
    room.owners.push({ ...o, startIndex: start, idlePhase: r.range(0, 0.6) });
  }
  for (const b of def.robots) {
    /* 경로 위 아무 점에서 출발 — 시작 칸 가까이(감지 원 + 여유) 오는 점은 피함 */
    const segs = b.path.length; let seg = r.int(segs), f = r();
    room.robots.push({ ...b, startSeg: seg, startF: f });
  }
  for (const c of def.cats) room.cats.push({ ...c, firstDoze: r.range(3.5, 8) });
  return room;
}

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
