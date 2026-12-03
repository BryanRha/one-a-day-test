// 숲속 힐링 캠프 (가제) — 데이터 · 곡선 (2026-10-29 · 개발 · 클린룸)
// 근거: team/dev/tasks/261028-catsoup-spec/spec.md + evidence/*.csv (분석팀 명세서 — 곡선 '모양 · 범위'만 따름, 수치는 우리 것)
// 브라우저 없이도 읽힘 (sim.js · tools/bot.mjs 가 같이 씀)

export const GAME = { id: 'camp', save: 'camp_v1', version: '0.4.0' };

/* ── 판 좌표: 배경 그림(864×1536) → 판(720×1560) ── */
export const BG_S = 1560 / 1536, BG_X = (864 * BG_S - 720) / 2;   /* 배경은 판 높이에 꽉 차게 · 좌우를 조금 잘라 냄 */
export const P = (x, y) => [Math.round(x * BG_S - BG_X), Math.round(y * BG_S)];

/* ── 구역 (실제 캠핑장 구성을 따른 해금 순서) ──
   명세서 4-4 마당 확장: 9단계 · 조건 = 누적으로 지은 시설 수(7 → ~200, 간격이 점점 커짐) · 보상 유료 재화 100 → 450(+50)
   우리: 5구역 · 조건 = 레벨 + 누적 지은/강화 단계 수(간격이 커짐) · 보상 솔방울 100 → 300(+50) · 공사 시간 있음(즉시 완성 자리) */
export const ZONES = [
  { id: 'lawn', name: '잔디 광장 · 웰컴센터', need: { lv: 1, built: 0 }, reward: 0, build: 0 },
  { id: 'forest', name: '숲속 존', need: { lv: 3, built: 3 }, reward: 50, build: 300 },
  { id: 'pine', name: '애견 동반 존 · 조용한 솔숲', need: { lv: 6, built: 6 }, reward: 80, build: 900 },
  { id: 'valley', name: '계곡 · 놀이터와 폭포', need: { lv: 10, built: 10 }, reward: 100, build: 3600 },
  { id: "stay", name: "스테이 · 루프탑", need: { lv: 15, built: 12 }, reward: 150, build: 7200 },
  /* 레벨 문으로 여는 새 존 (대표 10-30 '끌어서 둘러볼 수 있는 만큼 열리는 공간을 더') — 캠프 양옆 한 장 그림(서쪽 호숫가 · 별 관측대 / 동쪽 오두막 마을 · 계곡 데크) */
  { id: 'lake', name: '호숫가 · 나무 부두', need: { lv: 12, built: 12 }, reward: 150, build: 5400, side: 'w' },
  { id: 'star', name: '별 관측대', need: { lv: 14, built: 13 }, reward: 180, build: 7200, side: 'w' },
  { id: 'cabin', name: '숲속 오두막 마을', need: { lv: 16, built: 14 }, reward: 200, build: 10800, side: 'e' },
  { id: 'deck', name: '계곡 데크', need: { lv: 18, built: 15 }, reward: 250, build: 14400, side: 'e' },
];
/* 잠긴 구역을 가리는 안개 영역 (판 좌표 · 위쪽 y 부터) */
const FOG = (a, b, c, d) => [...P(a, b), ...P(c, d)];
export const ZONE_FOG = { forest: FOG(40, 380, 455, 705), pine: FOG(505, 450, 864, 775), valley: FOG(430, 40, 864, 440), stay: FOG(0, 40, 430, 330), lake: [-740, 880, -20, 1320], star: [-740, 40, -40, 870], cabin: [800, 40, 1620, 760], deck: [810, 880, 1620, 1360] };   /* 옆 존은 판 좌표 */

/* ── 고정 건물 ── */
export const WELCOME = { pos: P(340, 820), door: P(300, 905), deck: P(372, 914) };   /* 데크 벤치는 고양이 자리(왼쪽 끝)와 떨어뜨림 */   /* 웰컴센터: 체크인 · 매점 · 꾸미기 */
export const KITCHEN = { pos: P(640, 860), oven: P(700, 880), stand: P(676, 934), pick: P(560, 952) };   /* 공용 키친 (빵 오븐) */
export const ENTRY = [P(445, 1180), P(445, 1640)];   /* 오솔길 입구 → 화면 아래 */
export const CAT_SPOT = P(195, 905);
/* ── 원근 · 크기 (대표 피드백: 건물과 캐릭터 비율) ──
   기준: 웰컴센터 유리문 높이 ≈ 배경 73px(바닥 y 880) → 판 74px · 어른 키 = 문 높이 × 0.8 ≈ 60px
   화면 위(먼 곳)는 작게, 아래(가까운 곳)는 크게: y 에 따라 선형 (사람 · 고양이 · 강아지 · 시설 · 장식 · 앉는 자리 모두 같은 규칙) */
export const DOOR_Y = Math.round(880 * BG_S), ADULT_H = 60;
export const PERSP = y => Math.max(0.7, Math.min(1.3, 1 + (y - DOOR_Y) * 0.00048));
export const FAC_K = 0.5, DECO_K = 0.42;
/* 시설 단계 외형 (대표 10-30: 강화하면 룩이 바뀌어야) — Lv1 · Lv5 · Lv10 · Lv20 4단계, 같은 실루엣이 자라는 그림 (art/fac/st/<종류>_0~3)
   폭(판 px · × PERSP) = 처음 폭 × 자람 배율 — 자람은 1.26배까지만 (자라도 길을 막지 않게 · 바닥 차지는 그대로, 위로 · 뒤로 자람)
   단계 사이 짝수 레벨마다 작은 소품 하나 (화분 · 등불 · 상자 …) · 높은 단계일수록 휘게포레스트 톤 (세련된 마감 · 조명) */
export const STAGE = {
  at: [1, 5, 10, 20], label: ['Lv1', 'Lv5', 'Lv10', 'Lv20'], grow: [0.92, 1, 1.12, 1.26],
  k: { pot: 70, drink: 66, table: 79, bbq: 80, tent: 92, firepit: 75, hammock: 72, footwash: 82, playpool: 88, oven: 104, oven2: 84, oven3: 84, pot2: 70, pot3: 70, drink2: 66, drink3: 66 },
  ovenW: [118, 122, 128, 136],   /* 오븐은 배경 속 화덕을 다 덮어야 해서 처음부터 크게 · 덜 자람 */
  w: (kind, s) => kind === 'oven' ? STAGE.ovenW[s] : STAGE.k[kind] * STAGE.grow[s],
  props: ['p_tulip', 'p_lamp', 'p_crate', 'p_mush', 'p_shrub', 'p_flower', 'p_logs', 'p_fern'],
  propM: { p_tulip: 0.42, p_lamp: 0.3, p_crate: 0.62, p_mush: 0.42, p_shrub: 0.8, p_flower: 0.7, p_logs: 0.78, p_fern: 0.55 },   /* 소품 실제 폭(m) */
};
/* v0.3 (대표 10-30 '업그레이드 외형 변화를 더 촘촘하게'): 10단계 — 그림 4장 사이마다 소품 · 등불 · 나무 간판 · 반짝이 조명 · 금빛 마감 · 크기가 붙음
   단계 레벨 1 · 3 · 5 · 8 · 10 · 14 · 20 · 25 · 30 · 40 · 그림이 바뀌는 단계(5 · 10 · 20)는 큰 연출, 나머지는 작은 연출 */
STAGE.steps = [1, 3, 5, 8, 10, 14, 20, 25, 30, 40]; STAGE.art = [0, 0, 1, 1, 2, 2, 3, 3, 3, 3]; STAGE.grow10 = [0.9, 0.95, 1, 1.05, 1.12, 1.16, 1.26, 1.29, 1.32, 1.36];
STAGE.look = ['처음 모습', '화분이 놓였어요', '새 모습!', '등불이 켜졌어요', '새 모습!', '나무 간판이 달렸어요', '새 모습!', '반짝이 조명이 걸렸어요', '꽃 장식이 늘었어요', '금빛 마감 · 최고 단계'];
STAGE.props10 = [0, 1, 0, 1, 1, 2, 1, 2, 3, 3];
STAGE.ws = (kind, step) => (kind === 'oven' ? STAGE.ovenW[STAGE.art[step]] : STAGE.k[kind] * STAGE.grow10[step] / STAGE.grow[STAGE.art[step]] * STAGE.grow[STAGE.art[step]]);
export const stepOf = lv => Math.max(0, STAGE.steps.filter(x => lv >= x).length - 1);
export const stageOf = lv => STAGE.art[stepOf(lv)];
/* 짝수 레벨 소품: 이 단계 안에서 늘어난 짝수 레벨 수 (단계가 바뀌면 새 그림이 소품을 품으니 다시 0부터 · 최대 3개) */
export const propsOf = lv => STAGE.props10[stepOf(lv)];

/* ── 걷는 곳 (배경 '봄' 기준 · 배경 그림 좌표 → 판) · 가을 배경을 새로 그리면 같은 꼴로 WALKMAP.autumn 을 만든다 ──
   walk: 길 · 잔디 · 마당 · 데크 다각형 + 길 띠(line · r) · zone 이 열려야 걸을 수 있음
   block: 건물 · 조리대 · 식탁 · 호수 (지은 시설은 sim 이 따로 붙임) */
const PP = pts => pts.map(([x, y]) => P(x, y)), LN = (pts, r, zone) => ({ zone, line: PP(pts), r: Math.round(r * BG_S) });
export const WALKMAP = { spring: {
  walk: [
    { zone: 'lawn', poly: PP([[0, 1050], [380, 1040], [400, 1030], [470, 1030], [520, 1045], [864, 1060], [864, 1400], [660, 1450], [240, 1450], [0, 1400]]) },   /* 잔디 광장 */
    { zone: 'lawn', poly: PP([[385, 1380], [505, 1380], [505, 1652], [385, 1652]]) },                                                    /* 아래 입구 길 */
    { zone: 'lawn', poly: PP([[60, 925], [470, 925], [560, 945], [560, 1000], [470, 965], [60, 965]]) },                                  /* 웰컴센터 앞 흙마당 */
    { zone: 'lawn', poly: PP([[350, 955], [475, 955], [475, 1050], [350, 1050]]) },                                                       /* 가운데 계단 */
    { zone: 'lawn', poly: PP([[40, 760], [155, 750], [155, 965], [140, 1060], [0, 1060], [0, 800]]) },                                    /* 왼쪽 흙길 */
    { zone: 'lawn', poly: PP([[150, 868], [462, 868], [482, 935], [150, 935]]) },                                                         /* 웰컴센터 데크 */
    { zone: 'lawn', poly: PP([[478, 935], [500, 893], [782, 893], [792, 968], [560, 1005], [478, 1005]]) },                               /* 공용 키친 바닥 */
    { zone: 'lawn', poly: PP([[560, 955], [795, 950], [805, 1000], [560, 1012]]) },                                                       /* 키친 앞 */
    LN([[120, 748], [250, 706], [330, 680], [420, 650], [470, 610], [550, 560]], 26, 'forest'),                                          /* 숲으로 가는 왼쪽 오솔길 */
    { zone: 'forest', poly: PP([[80, 480], [410, 470], [440, 600], [400, 690], [130, 738], [70, 620]]) },                                 /* 숲속 존 빈터 */
    { zone: 'pine', poly: PP([[540, 520], [864, 510], [864, 780], [560, 780], [540, 640]]) },                                            /* 솔숲 · 애견 존 */
    LN([[400, 645], [430, 590], [470, 530], [520, 470], [590, 428]], 24, 'valley'),                                                      /* 계곡으로 가는 길 */
    LN([[335, 328], [450, 380], [520, 420], [600, 432], [645, 418]], 24, 'valley'),                                                      /* 호숫가 길 */
    { zone: 'stay', poly: PP([[100, 228], [410, 232], [410, 300], [342, 300], [342, 340], [290, 340], [290, 300], [100, 292]]) },        /* 스테이 데크 · 계단 */
  ],
  block: [
    { poly: PP([[150, 762], [200, 722], [500, 718], [505, 796], [474, 802], [470, 868], [150, 868]]) },   /* 웰컴센터 건물 */
    { poly: PP([[495, 772], [800, 778], [796, 893], [495, 893]]) },                                        /* 키친 조리대 · 화덕 */
    { poly: PP([[535, 880], [652, 880], [652, 930], [535, 930]]) },                                        /* 키친 식탁 */
    { poly: PP([[0, 90], [292, 95], [292, 228], [0, 228]]) },                                              /* 스테이 건물 */
    { poly: PP([[530, 210], [864, 190], [864, 420], [700, 420], [650, 404], [560, 350]]) },                /* 호수 */
  ],
} };
/* ── 길 그래프 (대표 지시: "캐릭터가 길을 따라 다니게") · 배경에 그려진 오솔길 · 돌길 · 데크 위 점을 이음 · 잔디를 가로지르는 지름길 X
   노드: [x, y, zone] (배경 그림 좌표) · 시설 · 식탁 앞 '서는 자리'는 가장 가까운 길에서 짧은 가지로 이어짐(walk.js) · 봄 · 가을 배경마다 따로 */
const GN = (o) => Object.fromEntries(Object.entries(o).map(([k, [x, y, z]]) => [k, [...P(x, y), z]]));
export const WALKGRAPH = { spring: {
  nodes: GN({
    E0: [445, 1645, 'lawn'], E1: [445, 1455, 'lawn'], LF: [445, 1392, 'lawn'], LSW: [320, 1405, 'lawn'], LSE: [570, 1405, 'lawn'], LW: [245, 1222, 'lawn'], LE: [650, 1222, 'lawn'],
    LC: [445, 1196, 'lawn'], LT: [445, 1268, 'lawn'], TOP: [440, 1105, 'lawn'], LV: [322, 1112, 'lawn'], LWp: [195, 1248, 'lawn'], LEp: [698, 1252, 'lawn'], ST: [425, 1040, 'lawn'], PC: [420, 962, 'lawn'],
    PW: [205, 952, 'lawn'], PLW: [95, 945, 'lawn'], PLN: [92, 800, 'lawn'], D0: [352, 926, 'lawn'], DK: [292, 908, 'lawn'], PE: [505, 945, 'lawn'], KF: [604, 970, 'lawn'], KS: [676, 942, 'lawn'], KE: [745, 970, 'lawn'],
    T1: [114, 754, 'forest'], T2: [252, 694, 'forest'], T3: [330, 680, 'forest'], T4: [418, 650, 'forest'], FC: [300, 622, 'forest'], F1n: [200, 584, 'forest'], F2n: [318, 552, 'forest'], F2w: [262, 505, 'forest'], F2b: [325, 476, 'forest'],
    T5: [470, 610, 'pine'], T6: [540, 570, 'pine'], PN1: [612, 590, 'pine'], PN1b: [700, 560, 'pine'], PG: [720, 634, 'pine'], PN2: [720, 672, 'pine'], PN3w: [622, 702, 'pine'], PN3: [655, 746, 'pine'], PS: [722, 750, 'pine'],
    V1: [430, 590, 'valley'], V2: [470, 530, 'valley'], V3: [520, 470, 'valley'], LKa: [600, 432, 'valley'], LKe: [645, 418, 'valley'], LKb: [520, 420, 'valley'], LKc: [450, 380, 'valley'], LKd: [335, 330, 'valley'],
    STa: [315, 302, 'stay'], STb: [250, 292, 'stay'], STn: [300, 252, 'stay'], STw: [150, 250, 'stay'],
  }),
  edges: [['E0', 'E1'], ['E1', 'LF'], ['E1', 'LSW'], ['E1', 'LSE'], ['LSW', 'LW'], ['LSE', 'LE'], ['LW', 'LC'], ['LE', 'LC'], ['LC', 'LT'], ['LW', 'LWp'], ['LE', 'LEp'], ['LC', 'TOP'], ['TOP', 'LV'], ['TOP', 'ST'], ['ST', 'PC'],
    ['PC', 'PW'], ['PW', 'PLW'], ['PLW', 'PLN'], ['PC', 'D0'], ['D0', 'DK'], ['PC', 'PE'], ['PE', 'KF'], ['KF', 'KS'], ['KF', 'KE'],
    ['PLN', 'T1'], ['T1', 'T2'], ['T2', 'T3'], ['T3', 'T4'], ['T3', 'FC'], ['FC', 'F1n'], ['FC', 'F2n'], ['F1n', 'F2w'], ['F2w', 'F2b'],
    ['T4', 'T5'], ['T5', 'T6'], ['T6', 'PN1'], ['PN1', 'PN1b'], ['PN1', 'PG'], ['PG', 'PN2'], ['PN2', 'PN3w'], ['PN3w', 'PN3'], ['PN3', 'PS'],
    ['T4', 'V1'], ['V1', 'V2'], ['V2', 'V3'], ['V3', 'LKa'], ['LKa', 'LKe'], ['LKa', 'LKb'], ['LKb', 'LKc'], ['LKc', 'LKd'], ['LKd', 'STa'], ['STa', 'STb'], ['STa', 'STn'], ['STn', 'STw']],
} };
/* 옆 존 걷는 길 (판 좌표 · 그림 속 오솔길 · 부두 잔디 · 데크 위) */
const SIDE_NODES = {
  WL0: [40, 1182, 'lake'], WL1: [-62, 1046, 'lake'], WL2: [-300, 1012, 'lake'], WL3: [-460, 1004, 'lake'], WL4: [-140, 1146, 'lake'],
  WS0: [-98, 894, 'star'], WS1: [-87, 782, 'star'], WS2: [-189, 711, 'star'], WS3: [-270, 650, 'star'], WS4: [-331, 569, 'star'], WS5: [-372, 508, 'star'], WS6: [-443, 406, 'star'], WS7: [-352, 325, 'star'], WS8: [-330, 284, 'star'],
  EA1: [761, 975, 'cabin'], EA2: [954, 894, 'cabin'], EA3: [1127, 812, 'cabin'], EA4: [1177, 691, 'cabin'], EA5: [1147, 569, 'cabin'], EA6: [1137, 447, 'cabin'], EA7: [1210, 380, 'cabin'], EA8: [1238, 352, 'cabin'],
  ED0: [802, 1016, 'deck'], ED1: [1005, 1056, 'deck'], ED2: [1150, 1150, 'deck'], ED3: [1330, 1229, 'deck'], ED4: [1560, 1262, 'deck'], ED5: [1262, 1074, 'deck'], ED6: [1572, 1166, 'deck'],
};
const SIDE_EDGES = [['LWp', 'WL0'], ['WL0', 'WL1'], ['WL1', 'WL2'], ['WL2', 'WL3'], ['WL0', 'WL4'], ['WL1', 'WS0'], ['WS0', 'WS1'], ['WS1', 'WS2'], ['WS2', 'WS3'], ['WS3', 'WS4'], ['WS4', 'WS5'], ['WS5', 'WS6'], ['WS6', 'WS7'], ['WS7', 'WS8'],
  ['KE', 'EA1'], ['EA1', 'EA2'], ['EA2', 'EA3'], ['EA3', 'EA4'], ['EA4', 'EA5'], ['EA5', 'EA6'], ['EA6', 'EA7'], ['EA7', 'EA8'], ['EA1', 'ED0'], ['ED0', 'ED1'], ['ED1', 'ED2'], ['ED2', 'ED3'], ['ED3', 'ED4'], ['ED1', 'ED5'], ['ED3', 'ED6']];
Object.assign(WALKGRAPH.spring.nodes, SIDE_NODES); WALKGRAPH.spring.edges.push(...SIDE_EDGES);
for (const [a, b] of SIDE_EDGES) { const A = WALKGRAPH.spring.nodes[a], B = WALKGRAPH.spring.nodes[b], z = SIDE_NODES[b] ? SIDE_NODES[b][2] : SIDE_NODES[a][2]; WALKMAP.spring.walk.push({ zone: z, line: [[A[0], A[1]], [B[0], B[1]]], r: 30 }); }   /* 길 띠 (반지름 30) */
WALKMAP.spring.walk.push({ zone: 'lake', poly: [[-560, 940], [-20, 990], [60, 1140], [80, 1240], [-120, 1150], [-560, 1060]] }, { zone: 'deck', poly: [[790, 980], [1340, 1060], [1360, 1170], [1500, 1140], [1640, 1140], [1620, 1280], [1300, 1270], [1000, 1110], [790, 1060]] }, { zone: 'cabin', poly: [[1150, 270], [1380, 270], [1380, 380], [1150, 400]] });   /* 부두 잔디 · 데크 · 오두막 마당 */
/* 가을: 가을 배경은 봄 배경과 같은 배치를 계절색으로 다시 칠한 그림(tools/autumnize.py · 길 · 건물 자리가 같음)
   → 걷는 곳 · 길 그래프는 봄 꼴을 복사한 뒤 가을에만 놓이는 것(수확 축제 장식 · 볏짚 · 호박)을 막힘으로 더함 · 모든 길 토막이 막힘을 비켜 가는지 봇 · 화면 걷기 검사로 확인 */
const clone = o => JSON.parse(JSON.stringify(o));
export const HARVEST_POS = P(700, 1108);   /* 가을 수확 축제 장식 세트 자리 (잔디 오른쪽 위 · 길에서 120px 넘게 떨어짐) */
export const AUTUMN_DECO = [['a_hay', P(40, 1330), 0.9], ['a_pumpkin', P(190, 1436), 0.75], ['a_leaves', P(700, 1436), 0.8], ['a_lantern', P(812, 1080), 0.35], ['a_mum', P(84, 1076), 0.45]];   /* 가을 내내 놓이는 작은 장식 [그림, 자리, 폭 m] — 길 밖 */
WALKMAP.autumn = clone(WALKMAP.spring);
WALKMAP.autumn.block.push({ ell: [HARVEST_POS[0], HARVEST_POS[1] + 4, 52, 22] }, ...AUTUMN_DECO.map(([, [x, y], m]) => ({ ell: [x, y + 2, Math.max(8, m * 22), Math.max(5, m * 9)] })));
WALKGRAPH.autumn = clone(WALKGRAPH.spring);
/* 겨울 (v0.4 · 테스터 시트 8): 봄 배경을 같은 배치 그대로 겨울색 + 눈으로 다시 칠함(tools/winterize.py) → 걷는 곳 · 길 그래프는 봄 꼴 + 겨울에만 놓이는 장식(눈꽃 축제 장식 · 트리 · 눈사람 · 썰매 · 등불 · 선물)을 막힘으로 */
export const SNOWFEST_POS = HARVEST_POS;   /* 겨울 7일 미션 보상 '눈꽃 축제 장식' 자리 (가을 수확 장식과 같은 자리) */
export const WINTER_DECO = [['w_tree', P(40, 1318), 1.3], ['w_snowman', P(190, 1430), 0.95], ['w_sled', P(700, 1436), 1.15], ['w_lantern', P(812, 1080), 0.36], ['w_gifts', P(84, 1076), 0.75]];   /* 겨울 내내 놓이는 작은 장식 [그림, 자리, 폭 m] — 가을 장식과 같은 자리(길 밖) */
WALKMAP.winter = clone(WALKMAP.spring);
WALKMAP.winter.block.push({ ell: [SNOWFEST_POS[0], SNOWFEST_POS[1] + 4, 52, 22] }, ...WINTER_DECO.map(([, [x, y], m]) => ({ ell: [x, y + 2, Math.max(8, m * 22), Math.max(5, m * 9)] })));
WALKGRAPH.winter = clone(WALKGRAPH.spring);
/* 건물이 사람을 가리는 부분 (배경을 그 모양대로 잘라 사람 위에 그림 · base = 바닥선: 그보다 위(뒤)에 선 사람만 가림) */
/* 오븐 단계 그림 위로 다시 덮는 배경 조각 (키친 지붕 · 오븐 앞 기둥) — 단계 그림이 배경 속 화덕을 가리고, 지붕 · 기둥은 그 앞에 */
export const OVEN_ROOF = PP([[600, 770], [804, 770], [800, 800], [796, 812], [734, 857], [733, 952], [719, 952], [719, 858], [712, 851], [640, 834], [600, 826]]);
export const OVEN_AT = P(712, 922);   /* 단계 그림 바닥 가운데 (배경 화덕 자리) */
/* 편의 설비 그림 자리 (배경 좌표 → 판) · w = 폭(판 px) — 키친 조리대 위 · 끝, 웰컴센터 데크 옆 · 길(걷는 선) 밖 */
/* 크기 규칙 (원근): 문 앞 어른 키 ADULT_H = 1.65m → 1m = PX_M 판 px · 그 자리의 PERSP 를 곱함 (편의 설비 · 소품은 실제 크기(m)로 정함 · 대표 10-30 "조리대 위에서 커 보임") */
export const PX_M = ADULT_H / 1.65;
/* v0.3.3 (QA 시트 2 '냉장고를 설치했지만 보이지 않음' · 대표 10-30 '공용 냉장고는 어디에?' 에 이어 두 번째): 그림이 거의 정사각형이라 폭 0.72m 면 키도 0.7m(무릎 높이) · 폰에서 15px 이라 못 찾았음
   → 폭이 아니라 '키'를 실제 크기에 맞춤(냉장고 키 1.1m · 샤워장 1.3m …) · 폰 화면에서 가장 작은 것도 20px 이상 (검사: tools/qacheck.mjs) */
export const AMEN_AT = { sink: [P(548, 886), 1.25], fridge: [P(522, 916), 1.15], micro: [P(756, 906), 0.85], toaster: [P(642, 874), 0.55], shower: [P(472, 876), 1.3], laundry: [P(176, 886), 1.5] };   /* [자리(배경 좌표), 폭 m] — 토스터만 조리대 위, 나머지는 바닥 */
export const OCCLUDE_OF = s => OCCLUDE;   /* 가림판: 배치가 같아 다각형은 같고, 잘라 쓰는 그림이 그 계절 배경(#bg)이라 색이 따라감 */
export const OCCLUDE = [
  { id: 'welcome', poly: PP([[146, 758], [186, 712], [502, 712], [508, 800], [476, 806], [472, 870], [146, 870]]), base: P(0, 868)[1] },
  { id: 'kitchen', poly: PP([[492, 762], [802, 768], [798, 802], [788, 950], [756, 950], [758, 816], [522, 812], [520, 902], [492, 902]]), base: P(0, 893)[1] },
  { id: 'stay', poly: PP([[0, 86], [294, 92], [294, 232], [0, 232]]), base: P(0, 228)[1] },
];
/* 서는 자리 (앵커): 셰프는 화덕 옆 · 도우미는 키친 식탁 앞에서 음식을 받음 */
export const OVEN_PICK = P(612, 950);
export const VISIT_SPOT = P(300, 1105), GIFT_SPOT = P(390, 985);   /* 떠돌이 음악가가 서는 곳 (잔디 광장 위쪽 · 길 옆) */                 /* 캠핑장 고양이가 볕을 쬐는 웰컴센터 데크 */

/* ── 시설 ──
   명세서 2장 생산 축 3개: 조리(라인 3 · 15/17/19초) · 재료 손질(레시피 해금 · 판매가↑) · 휴식(60초마다 연구 포인트) + 특수(하루 횟수 · 충전)
   우리: 조리 = 빵 오븐(공용 키친) · 무쇠 솥 · 음료 바 / 손질 = 공용 키친 설비 4 (냉장고 · 개수대 · 토스터 · 전자레인지) / 휴식 = 텐트 · 불멍 화로 · 해먹 · 발 씻는 곳 · 샤워장 · 세탁실 / 자리 = 피크닉 식탁 · 바비큐 데크 / 특수 = 계곡 놀이터(2시간 충전 선물) */
export const LINES = [
  { id: 'bread', name: '빵', st: 'oven', cycle: 17 },
  { id: 'soup', name: '수프', st: 'pot', cycle: 15 },
  { id: 'drink', name: '음료', st: 'drink', cycle: 19 },
];
export const FAC = {
  oven: { name: '빵 오븐', kind: 'cook', line: 'bread', img: null, fixed: true, desc: '공용 키친의 빵 오븐 · 베이글을 구워요' },
  pot: { name: '무쇠 솥', kind: 'cook', line: 'soup', img: 'fac/pot', desc: '따끈한 수프를 끓여요' },
  drink: { name: '음료 바', kind: 'cook', line: 'drink', img: 'fac/drink', desc: '코코아와 레모네이드를 만들어요' },
  table: { name: '피크닉 식탁', kind: 'seat', seats: 4, img: 'fac/table', desc: '손님이 앉아서 먹어요 · 자리 4' },
  bbq: { name: '바비큐 데크', kind: 'seat', seats: 4, vip: 3, img: 'fac/bbq', desc: '스테이 손님 자리 · 값 3배' },
  tent: { name: '캠핑 텐트', kind: 'rest', rp: 1, img: 'fac/tent', desc: '직원이 쉬면 쉼 포인트가 모여요' },
  firepit: { name: '불멍 화로', kind: 'rest', rp: 1.3, seats: 2, img: 'fac/firepit', desc: '불멍 · 쉼 포인트 · 자리 2' },
  hammock: { name: '해먹 쉼터', kind: 'rest', rp: 1.6, img: 'fac/hammock', desc: '조용한 솔숲의 해먹 · 커플 손님이 좋아해요' },
  footwash: { name: '발 씻는 곳', kind: 'rest', rp: 2.2, img: 'fac/footwash', desc: '계곡에서 놀고 온 손님이 쉬어요' },
  playpool: { name: '계곡 놀이터', kind: 'special', charge: 7200, img: 'fac/playpool', desc: '2시간마다 물놀이 선물이 차요' },
  /* v0.4 (테스터 시트 14 '손님 자리는 많은데 조리 시설이 3개뿐'): 존마다 조리대 하나 더 — 같은 줄의 조리대는 주문을 나눠 구움 · 그림은 같은 종류 시설의 단계 그림(art) 그대로 */
  oven2: { name: '숲속 빵 화덕', kind: 'cook', line: 'bread', art: 'oven', img: 'fac/st/oven_1', desc: '두 번째 빵 조리대 · 요리사가 맡아 베이글을 같이 구워요' },
  drink2: { name: '솔숲 음료 수레', kind: 'cook', line: 'drink', art: 'drink', img: 'fac/drink', desc: '두 번째 음료 조리대 · 요리사가 맡아요' },
  pot2: { name: '계곡 무쇠 솥', kind: 'cook', line: 'soup', art: 'pot', img: 'fac/pot', desc: '두 번째 수프 조리대 · 요리사가 맡아요' },
  pot3: { name: '호숫가 수프 솥', kind: 'cook', line: 'soup', art: 'pot', img: 'fac/pot', desc: '세 번째 수프 조리대 · 요리사가 맡아요' },
  oven3: { name: '오두막 빵 화덕', kind: 'cook', line: 'bread', art: 'oven', img: 'fac/st/oven_1', desc: '세 번째 빵 조리대 · 요리사가 맡아요' },
  drink3: { name: '데크 음료 바', kind: 'cook', line: 'drink', art: 'drink', img: 'fac/drink', desc: '세 번째 음료 조리대 · 요리사가 맡아요' },
};
/* 조리대 순서 (요리사 배치 순서와 같음) · 그림 이름 · 줄 */
export const COOK_ST = ['oven', 'pot', 'drink', 'oven2', 'drink2', 'pot2', 'pot3', 'oven3', 'drink3'];
export const artOf = k => (FAC[k] && FAC[k].art) || k;
export const lineOfSt = st => st === 'oven' ? 'bread' : FAC[st].line;
export const isExtraCook = fac => !!(FAC[fac] && FAC[fac].kind === 'cook' && FAC[fac].art);
/* 자리(패드)마다 지을 수 있는 시설 — 명세서 2장 '손질과 휴식을 번갈아 · 사이사이 특수' 순서를 자리 배치로 */
export const PADS = [
  { id: 'L1', zone: 'lawn', pos: P(140, 1255), fac: 'pot' },
  { id: 'L2', zone: 'lawn', pos: P(445, 1325), fac: 'table' },
  { id: 'L3', zone: 'lawn', pos: P(740, 1272), fac: 'drink' },
  { id: 'F1', zone: 'forest', pos: P(155, 543), fac: 'tent' },
  { id: 'F2', zone: 'forest', pos: P(325, 512), fac: 'table' },
  { id: 'F3', zone: 'forest', pos: P(245, 636), fac: 'firepit' },
  { id: 'D1', zone: 'pine', pos: P(720, 715), fac: 'table', dog: true },
  { id: 'N1', zone: 'pine', pos: P(740, 578), fac: 'hammock' },
  { id: 'V1', zone: 'valley', pos: P(650, 335), fac: 'playpool' },
  { id: 'V2', zone: 'valley', pos: P(530, 420), fac: 'footwash' },
  { id: 'S1', zone: 'stay', pos: P(236, 272), fac: 'bbq' },
  /* 옆 존 (판 좌표 · 그림 src_art/zones/side_*.png 의 빈 자리) */
  { id: 'W1', zone: 'lake', pos: [-122, 1080], fac: 'table' }, { id: 'W2', zone: 'lake', pos: [-514, 990], fac: 'hammock' },
  { id: 'W3', zone: 'star', pos: [-311, 236], fac: 'tent' },
  { id: 'E1', zone: 'cabin', pos: [1269, 310], fac: 'tent' },
  { id: 'E2', zone: 'deck', pos: [1220, 1124], fac: 'bbq' }, { id: 'E3', zone: 'deck', pos: [1572, 1222], fac: 'table' },
  /* v0.4 존마다 조리대 하나 더 (판 좌표 · 길에서 34px 넘게 떨어져 길을 막지 않고 · 요리사가 서는 쪽은 걷는 곳) · 값은 자리마다 고정(다른 짓기 값을 밀어 올리지 않음) = 그 존이 열릴 무렵 수입 10~25분치 (처음 것은 싸게 · 손님 흐름이 작은 초반엔 효과도 작아서) */
  { id: 'K1', zone: 'forest', pos: [290, 636], fac: 'oven2', cost: 6e3 },
  { id: 'K2', zone: 'pine', pos: [552, 675], fac: 'drink2', cost: 1.5e4 },
  { id: 'K3', zone: 'valley', pos: [380, 348], fac: 'pot2', cost: 8e4 },
  { id: 'K4', zone: 'lake', pos: [-410, 1050], fac: 'pot3', cost: 5e5 },
  { id: 'K5', zone: 'cabin', pos: [1096, 734], fac: 'oven3', cost: 5e6 },
  { id: 'K6', zone: 'deck', pos: [1318, 1048], fac: 'drink3', cost: 1.5e7 },
];
/* 공용 키친 설비 = 재료 손질 (명세서: 레시피마다 대응하는 손질 시설이 있어야 열림) · 웰컴센터 설비 = 휴식 · 방치 상한 */
export const AMEN = {
  fridge: { name: '공용 냉장고', at: 'kitchen', unlock: 2, desc: '바구니 칸마다 재료 · 2단계 메뉴가 열려요' },
  sink: { name: '넓은 개수대', at: 'kitchen', unlock: 3, desc: '깨끗하게 · 3단계 메뉴가 열려요' },
  toaster: { name: '토스터', at: 'kitchen', unlock: 4, desc: '바삭하게 · 4단계 메뉴가 열려요' },
  micro: { name: '전자레인지', at: 'kitchen', unlock: 5, desc: '따끈하게 · 5 · 6단계 메뉴가 열려요' },
  shower: { name: '따뜻한 샤워장', at: 'welcome', rest: 1.5, desc: '쉼 포인트 +, 쉬는 동안 모이는 시간 +1시간' },
  laundry: { name: '세탁실', at: 'welcome', rest: 1.5, desc: '쉼 포인트 +, 쉬는 동안 모이는 시간 +1시간' },
};
/* 짓는 순서 = 비용 자릿수 증가 Δ (명세서 4-1: 처음 12개 +0~2 → Δ가 1 · 2 · 3씩 커지는 2차 가속 → 고정 폭)
   v0.1 은 시설 11 + 설비 6 = 17번째까지: 처음 6개 Δ 0~1 → 이후 Δ 1 고정 (v0.1 길이에 맞춰 2차 가속 구간은 줄임 · 계수 1~6) */
const DIG = [1, 2, 2, 3, 3, 4, 5, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const COEF = [1, 2, 6, 1, 4, 1, 1, 5, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1];
export const buildCost = k => COEF[Math.min(k, 17)] * 10 ** DIG[Math.min(k, 17)] * 5;   /* k = 지금까지 지은 시설 · 설비 수 */
/* 강화: 레벨당 비용 ×1.16 (명세서는 코드 상수라 미확정 · 질문 1 — 우리 가정) · 효과 ×1.11 · 10/20/30 마다 '단계' (공사 시간 · 그림이 바뀜) */
export const UP = { max: 40, costK: 1.09, effK: 1.05, stageK: 0.3, tiers: [10, 20, 30], tierBuild: [300, 1800, 7200] }   /* 단계 공사 5분 · 30분 · 2시간 (11-03 '소비가 빠름' · 예전 1 · 4 · 15분) */;
/* ── 가격 곡선 v0.3 (대표 10-30: '레벨 16 에 토스터 500억') ──
   예전: 짓기 · 설비가 '지금까지 지은 수'로 자릿수가 하나씩 커져(×10/개) 수입보다 훨씬 빨리 커짐 → 설비(새 메뉴 단계의 문)를 못 사면 수입도 멈추는 막힘
   지금: 값 = 그 무렵 '기대 수입 × 목표 분' · 기대 수입 = 그 무렵 열려 있을 메뉴 단계의 한 접시 값 × 기대 배율(시설 · 메뉴 강화) × 분당 접시
   짓기는 '시설을 몇 개 지었나', 설비는 '어느 단계의 문인가'로 정함 (서로 값을 밀어 올리지 않음) · tools/bot.mjs ECON=1 로 레벨별 표 */
const incAt = (step, mult, dpm) => (10 + 10 * step) * 10 ** (step - 1) * 0.6 * 1.6 * mult * dpm;
const PAD_COST = [[1, 1, 4, 0.5], [1, 1.5, 5, 1], [1, 2, 6, 2], [2, 3, 8, 3], [2, 5, 9, 4], [3, 8, 11, 5], [3, 15, 12, 7], [4, 25, 14, 10], [4, 40, 16, 12], [5, 60, 18, 15], [5, 90, 20, 18], [5, 130, 22, 20], [6, 180, 24, 22], [6, 250, 26, 25], [6, 350, 28, 28], [6, 450, 30, 30]];   /* [메뉴 단계, 기대 배율, 분당 접시, 목표 분] · p = 지은 자리 수 */
export const AMEN_COST = { fridge: [1, 3, 8, 6], shower: [2, 6, 10, 8], sink: [2, 10, 12, 10], laundry: [3, 12, 12, 10], toaster: [3, 30, 16, 15], micro: [4, 50, 18, 18] };
const nice = v => { const d = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.max(10, Math.round(v / d) * d); };   /* 앞 두 자리로 반올림 */
/* 봇(보통 플레이 · 누르지 않음)의 '그 무렵 수입'에 목표 분(2~25분)을 곱해 맞춘 값 — tools/bot.mjs ECON=1 표로 확인 (PROJECT_STATUS 24장) */
const PAD_ABS = [40, 150, 400, 1200, 3000, 7000, 1.5e4, 3.2e4, 6.5e4, 1.4e5, 2.8e5, 5.5e5, 1e6, 1.8e6, 3.2e6, 5.5e6];
export const padCostOf = p => PAD_ABS[Math.min(p, PAD_ABS.length - 1)];
export const AMEN_ABS = { fridge: 2000, shower: 1e4, sink: 3.5e4, laundry: 3.5e5, toaster: 1.2e5, micro: 6.5e5 };
export const amenCostOf = id => AMEN_ABS[id];
export const upCost = (base, lv) => Math.ceil(base * 0.3 * UP.costK ** lv);
export const tierOf = lv => UP.tiers.filter(t => lv >= t).length;

/* ── 메뉴 (명세서 4-2: 라인 3 × 65단계 · 판매가 선형 = 시작값 + 10 × 단계 · 연구 비용 자릿수 d(n) = 1 + n(n−1)/2 삼각수)
   우리: 라인 3 × 6단계(음료 5) = 17종 · 판매가 선형 · 메뉴 강화 비용(쉼 포인트) 자릿수 = 1 + n(n−1)/2 의 1/4 (v0.1 범위) */
export const MENU = [
  ['bread', 1, '크림치즈 베이글', 'bagel'], ['bread', 2, '블루베리 베이글', 'blueberry'], ['bread', 3, '숲속 샌드위치', 'sandwich'], ['bread', 4, '시나몬 롤', 'cinnamon'], ['bread', 5, '딸기잼 스콘', 'scone'], ['bread', 6, '시골빵 한 덩이', 'loaf'],
  ['soup', 1, '채소 크림 스튜', 'stew'], ['soup', 2, '버섯 수프', 'mushroom'], ['soup', 3, '옥수수 수프', 'corn'], ['soup', 4, '단호박 수프', 'pumpkin'], ['soup', 5, '토마토 콩 스튜', 'bean'], ['soup', 6, '숲속 나물 전골', 'hotpot'],
  ['drink', 1, '마시멜로 코코아', 'cocoa'], ['drink', 2, '레모네이드', 'lemonade'], ['drink', 3, '딸기 우유', 'strawmilk'], ['drink', 4, '허브차', 'herbtea'], ['drink', 5, '아이스 커피', 'icedcoffee'],
  ['soup', 3, '호박씨 포타주', 'kabocha', 'autumn'], ['bread', 3, '군밤 베이글', 'chestnut_bagel', 'autumn'], ['drink', 3, '시나몬 사과 사이다', 'cider', 'autumn'],   /* 가을 시즌 한정 (시즌이 끝나면 숨김 · 맛 레벨은 남아 내년에 이어짐) */
  ['soup', 3, '동지 팥죽', 'patjuk', 'winter'], ['bread', 3, '눈꽃 슈톨렌', 'stollen', 'winter'], ['drink', 3, '따끈한 유자차', 'yuzutea', 'winter'],   /* v0.4 겨울 시즌 한정 (같은 규칙 · 그림 tools/food_winter.py) */
].map(([line, step, name, img, season]) => ({ id: img, line, step, name, img: 'food/' + img, start: { bread: 10, soup: 14, drink: 8 }[line], ...(season ? { season } : {}) }));
export const price0 = m => (m.start + 10 * m.step) * ECO.stepK ** (m.step - 1) * 0.6;   /* 판매가: 단계 안에서 선형 + 단계마다 자릿수 (v0.1 이 12시간 안에 끝나도록) */
export const MENU_MAX = 10;
export const menuMult = lv => ECO.menuK ** Math.max(0, lv - 1);
export const menuCost = (m, lv) => Math.ceil((2 + m.step) * 20 * ECO.menuCostK ** lv * (1 + 0.25 * lv));   /* 쉼 포인트 · 자릿수 = 삼각수 n(n−1)/2 의 1/9 */
export const restRate = (fac, lv) => 5 * ECO.restK ** (lv - 1) * fac.rp;
/* 경제 v2 (대표 11-03 '천억 단위는 위화감'): 성장 배율을 낮춰 레벨 1~20 동안 숫자가 수천 ~ 수천만에 머묾 (원작 비교 · PROJECT_STATUS 26장) — 예전: 메뉴 단계 ×10 · 맛 ×1.22 · 강화 효과 ×1.11 · 쉼 ×1.25 */
export const ECO = { v: 2, stepK: 1.75, menuK: 1.08, menuCostK: 1.55, restK: 1.08 };   /* 1분마다 쉼 포인트 (명세서 휴식 60초 주기) */

/* ── 치명 요리 (명세서 4-6): 판매가 3배 · 기본 확률 + 상품/패스 +5~10%p · 광고 10분 30% ── */
export const FIRST_FAST = { sec: 600, k: 0.5 };   /* 처음 10분 굽기 시간 배율 */
export const TAP = { autoWait: 5, autoK: 0.5, priceK: 1.6, shelf: 8, cheerSec: 0.4, cheerMax: 10, cheerRegen: 0.6, tipP: 0.25, tipSec: 6, tipLife: 6, comboGap: 1.5, comboK: 0.03 };
/* 누르기 크기 사다리 (보상 = 현재 수입 N초치 · 명세서 13-1): 요리 = 한 접시 정가 · 팁 6초치 · 구름 양 1번 12초치(최대 12번 = 2분 24초치) · 선물 바구니 30/60/120초치 · 떠돌이 손님 1시간치
   틀: 직접 누르면 정가, 두면 5초 뒤 도우미가 반값으로 자동 판매 → 화면에는 "직접 팔면 2배!" (보너스 말투) · 진열은 처음 8칸 (꽉 차면 더 굽지 않음) */
export const CLOUD = { every: [100, 170], life: 15, taps: 12, sec: 8, autoDelay: 4, autoTaps: 8, autoK: 1 }   /* 2026-10-29 대표: 자동은 직접 누를 때 이하만 (능력치 판매 금지) */;
export const GIFTBOX = { every: [160, 280], life: 25, boxes: 3, table: [['coin', 39], ['rp', 33], ['stamp', 12], ['gem', 8], ['treat', 6], ['big', 2]], tiers: [30, 60, 120] };
export const VISITOR = { every: [420, 720], life: 40, perDay: 1, sec: 600, needLv: 4 };   /* 수입 10분치 (예전 1시간) */
export const CRIT = { base: 0.05, mult: 3, adP: 0.30, adSec: 600 };

/* ── 직원 (명세서 5장 · 4-3 호감도) ── 외형 · 메인 스킬 1 · 보조 0~1 · 호감도 1~10 (경험치 1·2·5×10^k)
   우리: 확정 고용(뽑기 X) 4명 · 스킬 = 특정 라인 판매가 +% · 호감도는 간식으로 · 최대 레벨 보너스 = 판매가 +200% · 치명 +30%p (명세서 최대치와 같은 꼴) */
export const STAFF = [
  { id: 'haru', name: '하루', role: 'serve', look: 'helper', cost: 0, skill: { line: 'bread', k: 0.1 }, line: '오늘도 반짝이는 캠프로!' },
  { id: 'sol', name: '솔', role: 'cook', look: 'cook1', cost: 300, skill: { line: 'soup', k: 0.15 }, line: '수프는 천천히 끓여야 맛있어요.' },
  { id: 'bada', name: '바다', role: 'cook', look: 'cook2', cost: 4e3, skill: { line: 'drink', k: 0.15 }, line: '오늘의 음료는 뭐로 할까요?' },
  { id: 'byeol', name: '별', role: 'serve', look: 'helper2', cost: 5e4, skill: { line: 'all', k: 0.05 }, line: '손님 자리까지 쏜살같이!' },
  /* v0.4 (테스터 시트 13 '맵에 비해 서빙 직원이 너무 적음 · 계속 고용'): 요리사 6 · 서빙 4 더 — 한 명씩 차례로
     요리사 = 요리사가 없는 조리대가 있을 때(조리대를 지으면 자리가 생김) · 서빙 = 레벨 · 값 = 그 무렵 수입 10~25분치 · 친밀 보너스는 처음 넷의 0.4배(간식이 여러 명에게 나뉘어도 값이 튀지 않게) */
  { id: 'nuri', name: '누리', role: 'cook', look: 'cook3', cost: 3e3, extra: true, skill: { line: 'bread', k: 0.05 }, line: '반죽은 제가 맡을게요!' },
  { id: 'daon', name: '다온', role: 'cook', look: 'cook4', cost: 1e4, extra: true, skill: { line: 'drink', k: 0.05 }, line: '시원한 거, 따뜻한 거 다 돼요.' },
  { id: 'harang', name: '하랑', role: 'cook', look: 'cook5', cost: 5e4, extra: true, skill: { line: 'soup', k: 0.05 }, line: '국물은 오래, 불은 약하게.' },
  { id: 'roa', name: '로아', role: 'cook', look: 'cook6', cost: 3e5, extra: true, skill: { line: 'soup', k: 0.05 }, line: '호숫가 바람 맞으며 끓이면 더 맛있어요.' },
  { id: 'miru', name: '미루', role: 'cook', look: 'cook7', cost: 3e6, extra: true, skill: { line: 'bread', k: 0.05 }, line: '장작 향이 배게 구워 볼게요.' },
  { id: 'gaon', name: '가온', role: 'cook', look: 'cook8', cost: 8e6, extra: true, skill: { line: 'drink', k: 0.05 }, line: '데크에서 노을 보며 한 잔 어때요?' },
  { id: 'saebom', name: '새봄', role: 'serve', look: 'helper3', cost: 2e4, needLv: 7, extra: true, skill: { line: 'all', k: 0.03 }, line: '숲속 자리까지 제가 갈게요!' },
  { id: 'iden', name: '이든', role: 'serve', look: 'helper4', cost: 1e5, needLv: 11, extra: true, skill: { line: 'all', k: 0.03 }, line: '계곡 쪽 손님은 저한테 맡기세요.' },
  { id: 'raon', name: '라온', role: 'serve', look: 'helper5', cost: 1.5e6, needLv: 14, extra: true, skill: { line: 'all', k: 0.03 }, line: '호숫가 부두까지 한달음에!' },
  { id: 'yerin', name: '예린', role: 'serve', look: 'helper6', cost: 6e6, needLv: 17, extra: true, skill: { line: 'all', k: 0.03 }, line: '오두막 마을 손님도 따끈하게.' },
];
export const FAV_W = { base: 0.25, extra: 0.1 };   /* 친밀 보너스(값 · 대박) 비중 — 처음 넷 0.25 · 새 직원 0.1 */
export const FAV_EXP = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];             /* 다음 레벨까지 (명세서 1·2·5×10^k · 10 → 5000) */
export const FAV_BONUS = [0, 0.1, 0.3, 0.6, 1.0, 1.6, 2.5, 4.0, 6.0, 10.0];       /* 판매가 +배 (명세서 재료 계열 10·30·60·100·160·250·400·600·1000%) */
export const FAV_CRIT = [0, 0, 0.02, 0.04, 0.06, 0.09, 0.12, 0.16, 0.2, 0.3];     /* 치명 +%p (최대 +30%p) */
export const TREATS = { small: { name: '캠핑 쿠키', exp: 5 }, big: { name: '특별 도시락', exp: 50 } };   /* 명세서: 대부분 1~10 · 희귀 20~100 */

/* ── 손님 · 단골 이야기 ── */
export const GUESTS = ['hiker', 'grandma', 'kid', 'couple', 'family'];
export const SPAWN = { base: 11, min: 3.5, cookK: 0.6 };   /* 초 · 자리 · 매력이 늘수록 빨리 옴 · v0.4 조리대가 늘면 (조리대/3)^cookK 배 더 자주 */
export const SERVE_SEC = 6;   /* v0.4 서빙 직원 한 명이 한 접시를 나르는 데 드는 평균 초 (쉬는 동안 수입 상한 = (직원 수 + 1) ÷ 6초 · 조리대 3개일 때는 직원 1명이어도 예전과 같음) */
export const REGULARS = [
  { id: 'yunseul', name: '윤슬', who: '혼자 캠핑 오는 숲 사진가', look: 'hiker', needLv: 2, likes: 'herbtea',
    story: ['아침 안개가 걷히는 순간을 찍으러 왔어요. 여기 커피 향이 좋네요.', '어제 찍은 폭포 사진, 보여 드릴까요? 물소리까지 담긴 것 같죠.', '사실 회사를 그만두고 사진을 시작했어요. 무서웠는데… 여기 오면 괜찮아져요.', '다음 달에 작은 사진전을 해요. 첫 장은 이 캠프 아침으로 정했어요.', '사진전 첫날, 이 캠프 사진 앞에서 제일 오래 머문 사람이 있었대요. 고마워요, 셰프님.'] },
  { id: 'bomi', name: '봄이 할머니', who: '손녀와 오는 단골 할머니', look: 'grandma', needLv: 4, likes: 'stew',
    story: ['손녀가 여기 수프를 또 먹고 싶다고 졸라서 왔지 뭐유.', '우리 영감이랑 처음 캠핑 간 게 이런 숲이었어. 별이 참 많았지.', '요즘 무릎이 시원찮아서… 그래도 여기는 길이 편해서 좋아.', '손녀가 셰프님처럼 요리사가 되고 싶대. 앞치마를 사 달라네.', '이 수프 맛, 우리 영감이 끓여 주던 맛이랑 똑같아. 고마워요.'] },
  { id: 'dodam', name: '도담', who: '비숑 몽실이와 오는 청년', look: 'kid', needLv: 7, likes: 'bagel', dog: true,
    story: ['몽실이가 애견 존을 제일 좋아해요. 냄새부터 다르대요.', '몽실이가 고양이 노을이를 쫓아가다가 혼났어요. 노을이가 더 셌어요.', '몽실이가 나이가 꽤 들었어요. 그래서 좋은 데를 많이 데려가려고요.', '몽실이 생일이라 케이크 대신 베이글에 초를 꽂았어요. 좋아하더라고요.', '몽실이가 여기만 오면 꼬리를 제일 세게 흔들어요. 우리 둘 다 여기가 좋아요.'] },
];
export const FAVOR_MAX = 5;

/* ── 재화 (명세서 3장) · 보상 = 현재 수입 × N초 ── */
export const CUR = { coin: '숲 코인', gem: '솔방울', rp: '쉼 포인트', treat: '간식', stamp: '스탬프' };
/* 방치 (명세서 6장: 떠나 있던 시간만큼 · 상한 시간 · 광고 2배 · 기본값 미확정 — 질문 2) 우리: 기본 2시간 + 샤워장/세탁실 1시간씩 · 효율 70% */
export const OFFLINE = { capH: 2, eff: 0.7, min: 60 };

/* ── 레벨 1~20 ── 경험치: 손님 1명 +1 · 짓기 +10 · 강화 +2 · 메뉴 강화 +4 · 미션 +6 · 단골 이야기 +10 */
export const LV_MAX = 20;
export const LV_LATE = 0.05;   /* v0.4: 레벨 12부터 조금 더 (조리대 · 직원이 늘어 후반 수입 · 강화가 빨라진 만큼 · 봇 레벨 20 시간을 예전과 맞춤) */
export const lvNeed = lv => Math.round(40 * 1.25 ** (lv - 1) * (1 + 0.17 * Math.max(0, lv - 6)) * (1 + LV_LATE * Math.max(0, lv - 11)));   /* 진행 v2 (11-03 '소비가 빠름'): 레벨 6 까지는 그대로 빠르게(첫 30분 유능감) · 그 뒤로 점점 더 길게 → 사람 템포 레벨 20 ≈ 2~3주 */

/* ── 미션 · 출석 · 플레이 시간 (명세서 7장 · retention_numbers.csv) ──
   오늘의 할 일 약 10개(1~50회 · 보상 = 티켓 또는 수입 20~40분치) + 전부 하면 보너스 / 반복 퀘스트 단계형 / 플레이 시간 5·10·20·40·60분 (우리는 하루 5~15분 → 5·10·15) / 28일 출석 */
export const DAILY = [   /* 절반(4)은 직접 누르기 (명세서 13 · 사업 의견 5) */
  { id: 'tapsell', name: '다 된 요리 {n}번 직접 팔기', n: 20, r: { min: 10 } },
  { id: 'cloud', name: '구름 양 {n}번 쓰다듬기', n: 10, r: { gem: 10 } },
  { id: 'giftpick', name: '선물 바구니 {n}번 열기', n: 1, r: { treat: 2 } },
  { id: 'cat', name: '고양이 노을이 쓰다듬기', n: 1, r: { treat: 2 } },
  { id: 'upgrade', name: '시설 {n}번 강화하기', n: 5, r: { min: 10 } },
  { id: 'crit', name: '대박 요리 {n}번 만들기', n: 3, r: { gem: 10 } },
  { id: 'menu', name: '메뉴 {n}번 맛 올리기', n: 1, r: { min: 15 } },
  { id: 'box', name: '숲 선물 상자 열기', n: 1, r: { gem: 5 } },
];
export const DAILY_BONUS = { gem: 30, treat: 3 };
export const REPEAT = [
  { id: 'rserve', name: '손님 대접', key: 'served', steps: [10, 30, 60, 100, 200, 400, 800, 1500, 3000, 6000], r: s => ({ gem: 5 + 3 * s }) },
  { id: 'rup', name: '시설 강화', key: 'ups', steps: [5, 15, 30, 60, 100, 160, 250, 400, 600, 900], r: s => ({ gem: 5 + 3 * s }) },
  { id: 'rcrit', name: '대박 요리', key: 'crits', steps: [3, 10, 25, 50, 100, 200, 400, 800], r: s => ({ treat: 1 + s }) },
];
export const PLAYTIME = [[5, { gem: 5 }], [10, { gem: 10 }], [15, { gem: 15, treat: 1 }]];
export const ATTEND = Array.from({ length: 28 }, (_, i) => (i % 7 === 6 ? { gem: 50 } : i % 7 === 3 ? { treat: 3 } : i % 2 ? { gem: 10 } : { min: 20 }));   /* 보상 v2 (11-03): 수입 20분치 · 솔방울 10 · 7일째 50 */

/* ── 손님 선물 (명세서: 골드 38 · 연구 32 · 가구 코인 11 · 유료 8 · 특수 먹이 6 · 변경 티켓 2 · 한정 2 %) — 확률 공개 ── */
export const GIFT = [['coin', 40, '숲 코인 (수입 1분치)'], ['rp', 32, '쉼 포인트'], ['treat', 15, '간식'], ['gem', 9, '솔방울 5개'], ['stamp', 2, '스탬프 1'], ['rare', 2, '특별 장식 조각']];
export const GIFT_P = { every: 45, chance: 0.1, max: 4 };   /* 보상 v2 (11-03): 18% · 6개 → 10% · 4개 (파는 게 주된 수입) */   /* 손님이 떠날 때 18% · 바닥에 최대 6개 */
/* 하루 첫 접속 무작위 보상 (명세서: 먹이 41 · 골드 17 · 연구 17 · 가구 8 · 유료 7 · 채집 7 · 특수 먹이 4 %) */
export const LOGIN_BOX = [['treat', 41, '간식 2'], ['coin', 17, '수입 15분치'], ['rp', 17, '쉼 포인트'], ['stamp', 8, '스탬프 2'], ['gem', 7, '솔방울 20'], ['big', 10, '특별 도시락 1']];

/* ── 숲 선물 상자 = 뽑기 (명세서 9-3: 장비 상자 1회 = 유료 재화 300 또는 광고 1회 · 확률 공개 · 천장 없음)
   대표 방침: 게임 재화(솔방울)로만 · 확률 공개 · 천장 30회 · 중복 = 솔방울 돌려받기 */
export const BOX = { cost: 300, pity: 30, dupGem: { n: 40, r: 120, s: 300 } };
export const RARITY = { n: { name: '보통', p: 0.70 }, r: { name: '희귀', p: 0.25 }, s: { name: '특별', p: 0.05 } };
export const DECO = [
  { id: 'tulip', name: '튤립 화단', rar: 'n', img: 'deco/tulip', appeal: 2, pos: P(70, 1110) },
  { id: 'bench', name: '쿠션 벤치', rar: 'n', img: 'deco/bench', appeal: 2, pos: P(260, 1150) },
  { id: 'cushion', name: '줄무늬 방석', rar: 'n', img: 'deco/cushion', appeal: 1, pos: P(560, 1150) },
  { id: 'bookbox', name: '책 나눔 상자', rar: 'n', img: 'deco/bookbox', appeal: 2, pos: P(820, 1150) },
  { id: 'lanterns', name: '종이 등불 줄', rar: 'r', img: 'deco/lanterns', appeal: 5, pos: P(445, 1060) },
  { id: 'swing', name: '나무 그네', rar: 'r', img: 'deco/swing', appeal: 5, pos: P(800, 1420) },
  { id: 'rabbit', name: '토끼 석상', rar: 'r', img: 'deco/rabbit', appeal: 5, pos: P(90, 1420) },
  { id: 'treats', name: '강아지 간식 바구니', rar: 's', img: 'deco/treats', appeal: 12, pos: P(640, 760) },
  { id: 'lanternpost', name: '꽃바구니 가로등', rar: 's', img: 'fac/lantern', appeal: 12, pos: P(560, 1180) },
  /* v0.3 (대표 10-30 '가짓수가 너무 적다'): 9 → 33종 · 존마다 · 계절 한정 · 희귀도별 — 그 존이 열려 있어야 상자에서 나옴 · 자리는 길에서 45~110px 떨어진 빈 곳(tools 계산) */
  { id: 'picnic', name: '피크닉 담요 세트', rar: 'n', img: 'deco/picnic', appeal: 2, pos: [278, 1300] },
  { id: 'signpost', name: '길 안내 표지판', rar: 'n', img: 'deco/signpost', appeal: 2, pos: [470, 1300] },
  { id: 'flowercart', name: '꽃 수레', rar: 'r', img: 'deco/flowercart', appeal: 5, pos: [134, 1336] },
  { id: 'mushstool', name: '버섯 의자', rar: 'n', img: 'deco/mushstool', appeal: 2, pos: [602, 1372] },
  { id: 'birdhouse', name: '새집 기둥', rar: 'n', img: 'deco/birdhouse', appeal: 2, pos: [184, 438], zone: 'forest' },
  { id: 'beehive', name: '꿀벌 상자', rar: 'r', img: 'deco/beehive', appeal: 5, pos: [292, 426], zone: 'forest' },
  { id: 'lanterntree', name: '등불 나무', rar: 's', img: 'deco/lanterntree', appeal: 12, pos: [16, 690], zone: 'forest' },
  { id: 'readnook', name: '숲속 책 읽는 자리', rar: 'r', img: 'deco/readnook', appeal: 5, pos: [352, 498], zone: 'forest' },
  { id: 'eggswing', name: '달걀 그네 의자', rar: 'r', img: 'deco/eggswing', appeal: 5, pos: [668, 509], zone: 'pine' },
  { id: 'arch', name: '장미 아치', rar: 's', img: 'deco/arch', appeal: 12, pos: [548, 509], zone: 'pine' },
  { id: 'mailbox', name: '나무 우체통', rar: 'n', img: 'deco/mailbox', appeal: 2, pos: [464, 665], zone: 'pine' },
  { id: 'duckpond', name: '오리 연못', rar: 'r', img: 'deco/duckpond', appeal: 5, pos: [640, 405], zone: 'valley' },
  { id: 'well', name: '소원 우물', rar: 'r', img: 'deco/well', appeal: 5, pos: [448, 345], zone: 'valley' },
  { id: 'sofa', name: '담요 소파', rar: 's', img: 'deco/sofa', appeal: 12, pos: [40, 300], zone: 'stay' },
  { id: 'canoe', name: '카누 거치대', rar: 'r', img: 'deco/canoe', appeal: 5, pos: [-278, 944], zone: 'lake' },
  { id: 'fishing', name: '낚시 의자', rar: 'n', img: 'deco/fishing', appeal: 2, pos: [-386, 932], zone: 'lake' },
  { id: 'telescope', name: '놋쇠 망원경', rar: 's', img: 'deco/telescope', appeal: 12, pos: [-398, 596], zone: 'star' },
  { id: 'starlights', name: '별 등불 기둥', rar: 'r', img: 'deco/starlights', appeal: 5, pos: [-410, 284], zone: 'star' },
  { id: 'woodshed', name: '장작 헛간', rar: 'n', img: 'deco/woodshed', appeal: 2, pos: [1214, 524], zone: 'cabin' },
  { id: 'bear', name: '나무 곰 조각', rar: 'r', img: 'deco/bear', appeal: 5, pos: [1238, 644], zone: 'cabin' },
  { id: 'applebarrel', name: '사과 통', rar: 'n', img: 'deco/applebarrel', appeal: 2, pos: [1250, 440], zone: 'cabin' },
  { id: 'rocker', name: '흔들의자', rar: 'n', img: 'deco/rocker', appeal: 2, pos: [1188, 1244], zone: 'deck' },
  { id: 'scarecrow', name: '허수아비 (가을 한정)', rar: 's', img: 'deco/scarecrow', appeal: 12, pos: [662, 1216], season: 'autumn' },
  { id: 'leafpile', name: '낙엽 더미 (가을 한정)', rar: 'n', img: 'deco/leafpile', appeal: 2, pos: [330, 1420], season: 'autumn' },
  { id: 'w_snowman2', name: '목도리 눈사람 (겨울 한정)', rar: 's', img: 'deco/w_snowman', appeal: 12, pos: [662, 1216], season: 'winter' },
  { id: 'w_sled2', name: '나무 썰매 (겨울 한정)', rar: 'n', img: 'deco/w_sled', appeal: 2, pos: [330, 1420], season: 'winter' },
];
export const decoZone = d => d.zone || (d.id === 'treats' ? 'pine' : 'lawn');
/* 꾸미기 상품 (골드 item) · 소장자 전용 */
/* ── 시즌 (명세서 8장 재해석 · 원작은 중앙값 27일 · 시즌 재화 · 미션 · 상점 · 패스 · 한정 시설/코스튬) ──
   v0.1: 원어데이 서버 달력이 생기기 전 → 기기 날짜(한국) + 시험 옵션 ?season=autumn|spring · index.html 머리 스크립트와 같은 날짜를 씀
   기본은 봄 파스텔(대표 방향) · 가을은 행사 기간에만 (from ~ to · 날짜는 대표 확인 전 임시) */
export const SEASONS = {
  spring: { id: 'spring', name: '봄 캠프', bg: 'bg_spring', st: 'st', petals: ['#FAD4DE', '#F7C0CF', '#FFE6EC', '#FFF3B8'] },
  autumn: { id: 'autumn', name: '가을 캠프', from: '2026-11-09', to: '2026-12-07', bg: 'bg_autumn', st: 'sta', petals: ['#E8743B', '#D9472B', '#F2A93B', '#C9682E'],
    props: ['a_pumpkin', 'a_leaves', 'a_hay', 'a_blanket', 'a_apples', 'a_mum', 'a_lantern', 'a_chestnut'], propM: { a_pumpkin: 0.6, a_leaves: 0.7, a_hay: 0.8, a_blanket: 0.5, a_apples: 0.6, a_mum: 0.45, a_lantern: 0.32, a_chestnut: 0.42 }, icon: 'ui/leaf' },
  /* v0.4 겨울 캠프 (테스터 시트 8 · 가을이 끝난 다음 날부터 · 날짜는 대표 확인 전 임시) — 그림 tools/make_winter.sh · 소품 tools/winter_props.py */
  winter: { id: 'winter', name: '겨울 캠프', from: '2026-12-07', to: '2027-03-01', bg: 'bg_winter', st: 'stw', petals: ['#FFFFFF', '#F4F8FF', '#E8F0FB', '#FFFFFF'], snow: true,
    props: ['w_snowman', 'w_sled', 'w_gifts', 'w_tree', 'w_lantern', 'p_logs', 'p_lamp', 'p_crate'], propM: { w_snowman: 0.55, w_sled: 0.75, w_gifts: 0.5, w_tree: 0.55, w_lantern: 0.22, p_logs: 0.78, p_lamp: 0.3, p_crate: 0.62 }, icon: 'ui/snowflake' },
};
SEASONS.spring.icon = 'ui/leaf';
export const LOOK_DIR = { spring: 'st', autumn: 'sta', winter: 'stw' };
export const kstDate = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const seasonOf = (ms, force) => SEASONS[force] ? force : Object.values(SEASONS).find(z => z.from && kstDate(ms) >= z.from && kstDate(ms) < z.to)?.id || 'spring';
/* 시즌 행사: 한정 메뉴 3 · 한정 손님 1 (떠돌이 손님이 그 시즌 손님으로 · 보상 1.5배) · 시즌 미션 7일 (하루에 하나씩 열림 · 놓친 날은 나중에 해도 됨 · 7개 다 하면 수확 축제 장식 세트) */
export const SEASON_PREM = 1.2;   /* 시즌 메뉴 값 = 그 라인 최고 메뉴 × 1.2 × 시즌 메뉴 맛 레벨 배율 */
export const SEASON_EV = { autumn: {
  guest: { name: '단풍 여행자 가을', look: { top: 0xD9733A, scarf: 0xF2D27A, hair: 0x6A3E26, pants: 0x8A6A4A, shoe: 0x5E3A22, bucket: 0xC9682E }, mult: 1.5, line: '단풍 따라 걷다 보니 여기까지 왔어요!' },
  missions: [
    { id: 'a1', key: 'smenu', n: 5, name: '가을 한정 메뉴 {n}그릇 팔기', r: { gem: 20 } },
    { id: 'a2', key: 'cloud', n: 15, name: '구름 양 {n}번 쓰다듬기', r: { gem: 20 } },
    { id: 'a3', key: 'visit', n: 1, name: '단풍 여행자 맞이하기', r: { treat: 3 } },
    { id: 'a4', key: 'upgrade', n: 10, name: '시설 {n}번 강화하기', r: { gem: 20 } },
    { id: 'a5', key: 'tapsell', n: 40, name: '다 된 요리 {n}번 직접 팔기', r: { gem: 25 } },
    { id: 'a6', key: 'giftpick', n: 2, name: '선물 바구니 {n}번 열기', r: { treat: 3 } },
    { id: 'a7', key: 'crit', n: 5, name: '대박 요리 {n}번 만들기', r: { gem: 30 } },
  ],
  final: { id: 'harvest', name: '수확 축제 장식', appeal: 10, img: 'deco/set_harvest' },
}, winter: {
  guest: { name: '눈꽃 여행자 겨울', look: { top: 0x3E5A86, scarf: 0xD9483E, hair: 0x4A3226, pants: 0x5A5048, shoe: 0x6A4A32, beanie: 0xF4EEE2 }, mult: 1.5, line: '첫눈 따라 걷다 보니 여기까지 왔어요!' },
  missions: [
    { id: 'w1', key: 'smenu', n: 5, name: '겨울 한정 메뉴 {n}그릇 팔기', r: { gem: 20 } },
    { id: 'w2', key: 'tapsell', n: 30, name: '다 된 요리 {n}번 직접 팔기', r: { gem: 20 } },
    { id: 'w3', key: 'visit', n: 1, name: '눈꽃 여행자 맞이하기', r: { treat: 3 } },
    { id: 'w4', key: 'cloud', n: 15, name: '구름 양 {n}번 쓰다듬기', r: { gem: 20 } },
    { id: 'w5', key: 'upgrade', n: 10, name: '시설 {n}번 강화하기', r: { gem: 25 } },
    { id: 'w6', key: 'giftpick', n: 2, name: '선물 바구니 {n}번 열기', r: { treat: 3 } },
    { id: 'w7', key: 'smenu', n: 30, name: '겨울 한정 메뉴 {n}그릇 팔기', r: { gem: 30 } },
  ],
  final: { id: 'snowfest', name: '눈꽃 축제 장식', appeal: 10, img: 'deco/set_snowfest' },
} };
export const SET_POS = P(250, 1105);   /* 벚꽃 정원 세트를 놓는 자리 (잔디 왼쪽) */
export const DECO_SHOP = { deco: { name: '벚꽃 정원 세트', appeal: 0, items: ['tulip', 'lanterns', 'bench'] }, skin: { name: '셰프 봄 의상 · 연노랑 앞치마', appeal: 0 } };   /* 2026-10-30 대표: 파는 꾸미기는 외형만 · 능력치(매력) 0 */
/* ── 옷장 · 동행 펫 · 시설 외형 (v0.2 BM · 대표 지시 10-30 · bm-policy: 꾸미기 = 판다 · 능력치 = 안 판다) ──
   능력치 0 (매력도 없음 · 외형과 작은 반응만) · 모두 '입어 보기 15초' · 무료 길 = 스탬프(광고 혜택마다 1개) 교환 · 계정에 남음(item SKU)
   가격: 의상 250~400 · 펫 400~600 골드 (bm-policy) */
export const WARDROBE = [
  { id: 'base', name: '기본 셰프복', desc: '분홍 앞치마 · 캠프의 기본 옷' },
  { id: 'skin', name: '봄 의상 · 연노랑 앞치마', sku: 'skin', desc: '셰프의 첫 꾸미기 옷' },
  { id: 'out_walk', name: '봄 산책', sku: 'out_walk', gold: 250, stamp: 40, desc: '민트 니트 가디건 + 챙 넓은 크림 모자 · 걸을 때 모자 끈이 살랑' },
  { id: 'out_knit', name: '가을 니트', sku: 'out_knit', gold: 300, stamp: 50, desc: '벽돌색 꽈배기 니트 + 머스터드 비니 · 단풍 철에 딱' },
  { id: 'out_fire', name: '밤 캠프파이어', sku: 'out_fire', gold: 350, stamp: 60, desc: '빨강 체크 플란넬 + 숲빛 앞치마 + 크림 목도리 · 불멍 감성' },
];
export const PET = { id: 'pet_bichon', name: '비숑 동행 펫 · 몽이', sku: 'pet_bichon', gold: 500, stamp: 90, desc: '셰프 옆을 졸졸 따라다니고, 손님이 오면 꼬리를 세차게 흔들어요 · 가만히 있으면 앉아서 쉬어요' };
export const FAC_SKIN = { id: 'skin_autumn', name: '가을 캠프 외형', sku: 'skin_autumn', gold: 350, desc: '캠프 전체(배경 · 옆 존 · 시설 · 떨어지는 잎)가 1년 내내 가을 모습(단풍 · 호박 · 담요 · 따뜻한 등불)으로 · 사면 바로 바뀌고 켜고 끌 수 있어요', free: '가을 캠프 미션 7개를 다 하면 무료' };
export const OWNER_DECO = { name: '금빛 꽃바구니 가로등', appeal: 0 };   /* 소장자 장식도 외형만 (2026-10-30 대표) */

/* ── 광고 자리 (명세서 9-1 의 10곳을 같은 비중으로) · 하루 한도는 원어데이(게임당 5)와 게임 쪽 둘 다 ── */
export const ADS = {
  speed: { name: '바쁜 시간 · 5분 동안 요리 2배 빠르게', sec: 300, limit: 3 },
  crit: { name: '대박 요리 · 10분 동안 30%', sec: 600, limit: 2 },
  rest: { name: '쉼 포인트 · 10분 동안 +30%', sec: 600, limit: 2 },
  double: { name: '받는 보상 2배 (쉬는 동안 · 선물 · 미션)', limit: 5 },
  box: { name: '숲 선물 상자 1회', limit: 1 },
  again: { name: '상자 한 번 더', limit: 1 },
  charge: { name: '계곡 놀이터 바로 채우기', limit: 2 },
  gifts: { name: '바닥 선물 한꺼번에 받기', limit: 2 },
  restock: { name: '매점 진열 새로', limit: 2 },
  inst: { name: '즉시 완성', limit: 5 },
  giftrest: { name: '선물 바구니 나머지 전부', limit: 3 },
};
export const STAMP_SHOP = [{ id: 'rabbit', cost: 15 }, { id: 'swing', cost: 15 }, { id: 'lanterns', cost: 12 }, { id: 'cushion', cost: 6 }];

/* ── 매점 진열 (웰컴센터 · 숲 코인으로 · 명세서 '가중치 랜덤 진열 상점') ── */
export const STALL = [['treat', '캠핑 쿠키 3', { min: 15 }], ['big', '특별 도시락 1', { min: 60 }], ['rp', '쉼 포인트 묶음', { min: 30 }], ['speed', '바쁜 시간 5분', { min: 25 }]];

/* ── 즉시 완성 (docs/bm-policy.md 2-1 · farm/inst.js 와 같은 계산) ── */
/* 즉시 완성 값 v2 (대표 11-03 '솔방울이 너무 싸다'): 남은 시간이 길수록 더 비싸지는 곡선 — 솔방울 = (남은 분 ÷ 5)^1.3 · 1분 이하는 무료
   2분 1 · 10분 3 · 30분 12 · 1시간 30 · 2시간 70 · 4시간 150(최대) (예전: 5분마다 1 · 최대 25) · 솔방울 · 원어데이 골드 같은 값 (PROJECT_STATUS 29 · 30장) */
export const INST = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120, 150];   /* 서버 등급과 같은 표 (oneaday/server/api/_lib/gold.js INST · SHOP.camp inst1~150 · 대표 승인 11-03) */
export const INST_MIN = 10, INST_FREE = 60, GOLD_MAX = 150;
const down = g => INST.find(v => v >= g) || INST[INST.length - 1];   /* 가장 가까운 위 등급으로 올림 (이름은 예전 그대로) */
export const speedCost = sec => sec <= INST_FREE ? 0 : down(Math.max(1, Math.round((sec / 300) ** 1.3)));
export const instBase = T => speedCost(T);
export function instGold(baseT, durS, leftS) { if (!(leftS >= INST_MIN)) return 0; if (leftS <= INST_FREE) return 0; const p = Math.max(1, Math.ceil(instBase(durS) * Math.min(1, leftS / Math.max(1, durS)))); return down(Math.min(p, speedCost(leftS))); }   /* 전체 값 × 남은 비율 · 남은 시간 곡선 중 싼 쪽 (bm-policy 2-1 ②) */

/* ── 모자란 숲 코인을 솔방울로 채우기 (대표 승인 10-30 · 매출) — 모자란 양을 지금 '쉬는 동안 수입' 속도로 버는 시간 → 즉시 완성과 같은 비율(약 5분 = 솔방울 1, 최소 1) · 등급은 INST 로 내림(원어데이 골드 경로는 inst1~25 SKU 재사용)
   숨김: 모자란 양이 지금 코인의 10% 미만 · 1분치 미만(조금만 기다리면 됨) · 한 번 상한 2시간치(inst 최고 등급 25 안 · 진행 보호) */
export const FILL = { minFrac: 0.1, minSec: 60, capSec: 7200 };
export const fillGem = sec => Math.max(1, speedCost(sec));   /* 즉시 완성과 같은 곡선 (최소 1) */
/* ── 큰 수 (한국식 단위) ── */
const UNITS = ['', '만', '억', '조', '경', '해', '자', '양', '구', '간', '정', '재', '극'];
export function fmt(n) {
  if (!isFinite(n)) return '∞'; n = Math.floor(n); if (n < 10000) return n.toLocaleString('ko-KR');
  const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 4)), v = n / 10 ** (e * 4);
  return (v >= 100 ? Math.floor(v) : v >= 10 ? Math.floor(v * 10) / 10 : Math.floor(v * 100) / 100) + UNITS[e];
}
export const josa = (w, p) => { const c = w.charCodeAt(w.length - 1) - 0xAC00, has = c >= 0 && c % 28 > 0; const [a, b] = p.split('/'); return w + (has ? a : b); };
