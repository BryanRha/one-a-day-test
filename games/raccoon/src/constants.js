/* 너구리 몰래 야식 털기 — 모든 수치 (기획서 v2.1 · team/dev/tasks/261208-raccoon/spec_v2.1.md)
   세계 좌표: 방 하나 = 960 × 1600u, y 는 아래로. 각도는 화면 기준(0 = 오른쪽, −90 = 위) · 라디안으로 바꿔 씀
   화면 px 로 정하는 것(스틱 반경 등)은 VIEW 에만 */

export const ROOM = { W: 960, H: 1600 };
export const DT = 1 / 60;

export const PLAYER = {
  radius: 26,              /* 판정 원 */
  drawRadius: 40,          /* 보이는 몸(그림 ≥ 판정) */
  pickupRadius: 62,
  hideStillSec: 0.25,      /* 엄폐 칸에서 이만큼 멈추면 자동 숨기 */
  coverPad: 6,
  reviveIframes: 2.0,
  exitArmSec: 1.0,         /* 들어온 직후 나가기 판정 끔 */
  exitHold: 0.3, exitHoldEmpty: 1.0,   /* 창문 칸에 이만큼 머물면 나감(빈손은 길게) */
};

export const MOVE = {
  crawl: 95, walk: 215, sprint: 335,
  crawlMax: 0.38, walkMax: 0.78, hyst: 0.05,
  accel: 1200, friction: 1600,
  staminaMax: 100, sprintDrain: 26, regen: 20, walkRegen: 10, regenDelayStop: 0.6, regenDelayCrawl: 0.4, unlockAt: 25,
  carrySlow: 4, carrySlowMax: 20,
  roll: { speed: 560, sec: 0.42, cost: 30, cooldown: 1.2, noise: 430 },
};

export const NOISE = {
  base: { crawl: 50, walk: 175, sprint: 300 },   /* v0.1 봇 조정: 카펫 걷기도 들릴 만큼(발소리가 규칙이 되게) */
  perItem: 10,                                   /* 자루 1개마다 +10u — 6개면 +60(무거운 자루 = 시끄러움) */
  surface: { carpet: 0.75, wood: 1.0, tile: 1.25 },
  creak: { crawl: 120, walk: 320, sprint: 420 },
  throwSelf: 90,
  movingSpeed: 5,
};

export const HEAR = { owner: 1.0, robot: 1.2, cat: 1.45, catCreak: 2.0, edgeCooldown: 1.0, jitter: 40 };

export const SEE = {
  tNear: 0.45, tFar: 0.75,       /* 차는 시간 = tNear + tFar × (거리/사거리) — v0.1 봇 조정(0.3~0.9 → 0.45~1.2: 사람 반응 0.25초 + 비킬 틈) */
  decay: 0.6, decayDelay: 0.3,
  suspicious: 0.35,              /* 이 위로 차면 그 적은 고개 돌리기를 멈추고 그쪽을 봄 */
  litTimeMul: 0.7, litRangeMul: 1.35,
};

export const OWNER = {
  fovDeg: 60, range: 530,   /* v0.1 봇 조정(62° · 560 → 60° · 530) */
  idleMin: 2.0, idleMax: 2.6, tvIdleMul: 1.3, warnSec: 0.6, turnSec: 0.4,
  walk: 150, lookSec: 2.5, lookSweepDeg: 44,
  alertDecaySec: 8, alertIdleMul: 0.75, radius: 34,
};

export const ROBOT = {
  speed: 135, chase: 205, body: 44, detect: 140, detectT: 0.5, coneDeg: 150,   /* 감지는 앞쪽 부채꼴(뒤로 따라가면 안 들킴) · 몸이 닿으면 어느 쪽이든 */
   pauseAtCorner: 0.5, chaseMax: 2.5, turnDegPerSec: 300,
};

export const CAT = {
  fovDeg: 52, range: 440, dozeMin: 5.5, dozeMax: 10.5, meowSec: 1.0, lookSec: 1.4, lookSweepDeg: 120,
  pounceWindup: 0.25, pounceSpeed: 240, sniffSec: 3.0, returnSpeed: 150, body: 30, touchT: 0.2,
};

export const SENSOR = { triggerSpeed: 130, warnSec: 0.4, onSec: 3.5, cooldownSec: 2.0 };

export const LURE = {
  maxRange: 560, tapRange: 320, flight: 900, maxCarry: 2, cooldown: 6, bounceMul: 0.7, perRunBuy: 2,
  can: { radius: 380, dur: 3.2, owner: 2.5, robot: 2.0, cat: 3.0 },
  ball: { radius: 260, dur: 4.5, owner: 2.0, robot: 1.5, cat: 4.5 },
};

export const CLOAK = { sec: 3, perRun: 2 };

export const LOOT = {
  value: { snack: 10, fridge: 15, golden: 30, legend: 60 },
  combo: [1, 1, 1.15, 1.35, 1.55, 1.8, 2.0],   /* 개수 → 배수(6+ = 2.0) */
  perItem: 4, cleanRoom: 10, cleanMin: 3, allRooms: 20, noCatch: 20, noCatchMin: 9,
  legendChance: 0.03,
  nearDist: 450,
};

export const ROOMS_PER_RUN = 3;

/* 화면(논리 px — kit 390 폭 기준). 세계 좌표와 섞지 않음 */
export const VIEW = {
  stickR: 68,               /* 스틱 반경은 화면 px 고정 · 받침 지름 136 */
  barH: 196,                /* 아래 행동 줄(위: 자루 · 다음 한 줄 / 아래: 고정 스틱 · 망토 · 단추 2) — 대표 12-08 고정 스틱 */
  stickPad: 14,             /* 스틱 받침과 화면 옆 가장자리 사이 */
  hudH: 58,                 /* 위 kit HUD */
  pad: 8,
  btn: 64,
};

/* 누적 수확(kit xp) 해금 — 창고 소모품(무료 길) */
export const MILESTONES = [
  { at: 300, give: 'lure' }, { at: 800, give: 'cloak' },
];
export const MILESTONE_EVERY = 1500;   /* 1,500 마다 캔 · 망토 번갈아 */

export const comboMul = (n) => LOOT.combo[Math.max(0, Math.min(6, n))];
