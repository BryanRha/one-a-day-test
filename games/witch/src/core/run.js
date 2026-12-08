// 한 판 시뮬레이션 — 화면과 무관한 순수 로직 (브라우저·Node 공용, 봇 밸런싱에 사용)
// 좌표: 가로 1080, 세로 H(기본 1920). 마녀는 아래쪽 고정 높이에서 좌우로만 움직인다.
// 화면 쪽은 매 프레임 sim.step(dt) 후 sim.s(상태)와 sim.events(사건)를 읽어 그린다.

export const W = 1080;
export const LANES = 6;                // 한 줄 6칸 (2026-12-03 테스터 시트 4 — 예전 5칸)
export const LANE_W = W / LANES;
// 판정 상자 (그림 = 판정 · 그림을 줄인 만큼 같이 줄임 — 마녀 420→340px · 몬스터 245→200px)
//   pr 마녀 반지름 · ex/ey 몬스터 → 마녀 · bx/by 내 탄 → 몬스터 · mx/my 별똥별 → 마녀
export const HIT = { pr: 30, ex: 52, ey: 56, bx: 80, by: 64, mx: 52, my: 82 };
// 판 중 마법탄 (테스터 시트 2): 마법 구슬을 먹으면 15초 동안 바뀜 · 같은 종류 = Lv 업(최대 3) · 다른 종류로 바꿔도 Lv 유지
export const SHOTS = ['fan', 'lance', 'moth', 'bloom'];
export const SHOT_TIME = 15;
export const SHOT_MAX = 3;
export const ORB_CYCLE = 1.4;          // 구슬 색(종류)이 바뀌는 간격 — 먹는 순간의 종류가 됨
export const orbKind = (d, t) => SHOTS[(d.k0 + Math.floor((t - d.born) / ORB_CYCLE)) % SHOTS.length];
// 출현 패턴: [이름, 나오기 시작하는 거리(m), 비중] — 처음 250m 는 기본 벽만 (뚫는 법 익히기)
export const PATTERNS = [['wall', 0, 4], ['column', 250, 1.2], ['v', 350, 1.4], ['stair', 550, 1.3], ['split', 750, 1.1], ['hole', 950, 1], ['sweep', 1150, 1]];
export const PX_PER_M = 20;            // 스크롤 20px = 1m
export const BOSS_EVERY = 1500;        // m
export const ZONE_EVERY = 2000;        // m (배경 구간)

// ── 거리별 난이도 곡선 (2026-12-08 테스터 '5,000m 벽' — team/dev/inbox/261208-platform-witch-5000m.md) ──
//   HARD_FROM 까지는 예전 곡선 그대로(초반 느낌 유지). 그 뒤로는 체력이 천천히 멈추고, 대신 빨라지고 줄이 빽빽해짐
//   → 끝없는 비행의 끝은 '못 뚫는 벽'이 아니라 '빨라진 판에서 내 실수'
export const HARD_FROM = 3000;
export const WEAK1_FROM = 7000;        // 3,000 ~ 7,000m 약한 칸 2개 → 그 뒤 다시 1개 (옮겨 갈 거리가 늘어 후반 경사)
export const REVIVE_INV = 3;            // 이어하기 무적 (초) — tools/endless_bot.js 가 '무적 끝난 뒤 3초 생존률'을 잼
const after = (d, k) => (d <= HARD_FROM ? 0 : 1 - Math.exp(-(d - HARD_FROM) / k));
/* 기준 속도 (px/초): 예전 380 → 940 에 3,000m 뒤로 최대 +240 */
export const speedAt = d => 380 + 560 * (1 - Math.exp(-d / 4200)) + 240 * after(d, 3500);
/* 적 기본 체력: 3,000m 까지 1 + 거리/380 · 그 뒤로는 +4 에서 멈춤 (예전엔 끝없이 커져 상한 마녀도 벽에 막힘) */
export const hpBase = d => (d <= HARD_FROM ? 1 + d / 380 : 1 + HARD_FROM / 380 + 4 * after(d, 4000));
/* 줄 사이 간격 배율: 3,000m 뒤로 1 → 0.82 (줄이 빽빽해짐) — 속도 · 간격 · 체력 상한은 '끝까지 박쥐가 Lv30 예산 안'이 되게 맞춤 */
export const density = d => 1 - 0.18 * after(d, 4000);
export const rowGapPx = (d, speed) => (560 + speed * 0.55) * density(d);
// 마녀 힘 (레벨당 +12% · 발사 간격 0.125s → 레벨 30에서 0.09s) — 강화 상한은 meta.WITCH_MAX
export const witchPower = lv => ({ dmg: 1 + 0.12 * (lv - 1), fireGap: Math.max(0.09, 0.125 - 0.0012 * (lv - 1)) });
/* 약한 칸 보장 (3,000m 뒤): 그 거리에 보통 오는 성장 단계(3,000m Lv25 → 4,000m Lv30)의 마녀 한 칸 화력만으로
   (고양이 · 구슬 · 아이템 없이) 줄 사이 시간에서 앞 줄이 지나가고 옆 칸으로 옮기는 0.5초를 뺀 동안 뚫을 수 있는 몬스터까지만 약한 칸에 둠
   → tools/pattern_check.js 가 따로 검사 · 3,000 ~ 7,000m 약한 칸은 다시 2개 (빨라진 판에서 옮겨 갈 거리를 줄임) */
/* 보스 세기: hard 탄 속도 · 간격 배율 · more 탄 수 추가 — 첫 보스는 느리게, 반복될수록 빨라짐
   1~3번째는 예전 그대로 · 4번째부터 천천히 오르다 1.3 · +3 에서 멈춤 (예전엔 끝없이 커져 4번째에 봇 생존 20% 절벽) */
export const bossHard = lvl => lvl <= 3 ? { hard: 0.78 + 0.11 * (lvl - 1), more: lvl - 1 }
  : { hard: Math.min(1.3, 1 + 0.05 * (lvl - 3)), more: Math.min(3, 2 + Math.floor((lvl - 3) / 3)) };
export const refLevel = d => Math.min(30, Math.round(25 + 5 * Math.max(0, d - HARD_FROM) / 1000));
export function weakCap(d) {
  const v = speedAt(d), w = witchPower(refLevel(d));
  return w.dmg / w.fireGap * (rowGapPx(d, v) / v - 0.5) * 0.8;
}

// 적 종류: 체력 배수(기본 체력 b(거리) 대비) · 점수 배수
export const ENEMY = {
  bat: { hp: 1, tier: 0 }, ghost: { hp: 2, tier: 1 }, pumpkin: { hp: 4, tier: 2 }, crow: { hp: 7, tier: 3 }, golem: { hp: 12, tier: 4 },
  firebat: { hp: 1, tier: 0, special: 'explode' }, chest: { hp: 3, tier: 1, special: 'chest' },
  eliteFire: { hp: 5, tier: 2, special: 'elite' }, eliteIce: { hp: 5, tier: 2, special: 'elite' }, eliteSteel: { hp: 6, tier: 3, special: 'elite' },
  skull: { hp: 2, tier: 1 },   // 보스 졸개
};
const TIERS = ['bat', 'ghost', 'pumpkin', 'crow', 'golem'];
export const ITEMS = ['twin', 'magnet', 'star', 'dash'];
export const ITEM_TIME = { twin: 8, magnet: 8, star: 8, dash: 3.5 };
export const BOSSES = ['ghostship', 'moonrabbit', 'rival'];

// 마녀: 마법 속성 · 고유 능력
export const WITCHES = {
  luna: { element: 'star', passive: 'coin10' },
  pia: { element: 'fire', passive: 'splash' },
  ciel: { element: 'ice', passive: 'freeze' },
  volt: { element: 'bolt', passive: 'chain' },
};
// 고양이 능력 (역할별)
export const CATS = {
  cheese: { role: 'attack', shot: 'furball' }, tuxedo: { role: 'attack', shot: 'furball' }, tabby: { role: 'attack', shot: 'furball' }, calico: { role: 'attack', shot: 'furball' },
  russian: { role: 'support', ability: 'magnet' }, persian: { role: 'support', ability: 'shield' }, munchkin: { role: 'support', ability: 'coin' }, ragdoll: { role: 'support', ability: 'shield' },
  mainecoon: { role: 'explore', ability: 'treat' }, siamese: { role: 'explore', ability: 'treat' }, scottish: { role: 'explore', ability: 'treat' }, sphynx: { role: 'explore', ability: 'treat' },
};

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Run {
  // opts: { seed, H, witch, witchLevel, cats: [{id, level}], boosters: {dash, shield}, adoptTarget, giftShield, startShot }
  //   giftShield: 응원 선물 보호막 — 이 거리(m)까지만 유지 (못 쓰고 지나가면 조용히 사라짐)
  //   startShot: 출발 마법 구슬로 고른 마법탄 종류 (Lv1 · 20초)
  constructor(opts = {}) {
    this.R = rng(opts.seed ?? 1);
    const H = opts.H || 1920;
    const wl = opts.witchLevel || 1;
    const witch = WITCHES[opts.witch || 'luna'];
    this.s = {
      H, t: 0, dist: 0, speed: 380, score: 0, coins: 0, gems: 0, treats: 0, paws: 0, crystals: 0, kills: 0,
      status: 'play', revived: 0, nextId: 1, zone: 0,
      witch: opts.witch || 'luna', element: witch.element, passive: witch.passive,
      // 공격력: 레벨당 +12%, 발사 간격 0.125s → 레벨 30에서 0.09s (witchPower)
      level: wl, ...witchPower(wl), fireT: 0, shotCount: 0,
      player: { x: W / 2, y: H - 470, tx: W / 2, r: HIT.pr, shield: (opts.boosters && opts.boosters.shield) || opts.giftShield ? 1 : 0, inv: 0 },
      items: { twin: 0, magnet: 0, star: 0, dash: (opts.boosters && opts.boosters.dash) ? 4 : 0 },
      cats: (opts.cats || []).filter(Boolean).map((c, i) => ({ ...c, ...CATS[c.id], side: i ? 1 : -1, t: 0, lv: c.level || 1 })),
      bullets: [], enemies: [], drops: [], meteors: [], ebullets: [], marks: [],
      giftUntil: opts.giftShield || 0,
      shot: SHOTS.includes(opts.startShot) ? { kind: opts.startShot, lv: 1, t: SHOT_TIME + 5 } : null, orbs: 0, nextOrb: 350, lastPat: '', pats: {},
      boss: null, bossCount: 0, nextBoss: BOSS_EVERY, rowY: -9999, nextRowAt: 0, nextMeteor: 500,
      adoptTarget: opts.adoptTarget || null,
    };
    this.events = [];
    this.s.rowY = 0;
  }

  ev(type, data) { this.events.push({ type, ...data }); }
  id() { return this.s.nextId++; }
  base() { return hpBase(this.s.dist); }                        // 적 기본 체력
  laneX(l) { return LANE_W * (l + 0.5); }

  // 손가락으로 지정한 목표 x (화면 쪽에서 매 프레임 갱신)
  setTarget(x) { this.s.player.tx = Math.max(60, Math.min(W - 60, x)); }

  step(dt) {
    const s = this.s;
    if (s.status !== 'play') return;
    this.events.length = 0;
    s.t += dt;
    const p = s.player;
    // 이동: 목표를 빠르게 따라감 (손가락보다 살짝 늦게 — 손맛)
    const k = 1 - Math.exp(-dt * 22);
    p.x += (p.tx - p.x) * k;

    // 속도·거리 (보스전엔 절반, 혜성 대시엔 2.5배)
    const target = speedAt(s.dist);
    const mult = s.items.dash > 0 ? 2.5 : s.boss ? 0.45 : 1;
    s.speed = target * mult;
    const dy = s.speed * dt;
    s.dist += dy / PX_PER_M;
    const zone = Math.floor(s.dist / ZONE_EVERY);
    if (zone !== s.zone) { s.zone = zone; this.ev('zone', { zone }); }

    for (const k2 of ITEMS) if (s.items[k2] > 0) { s.items[k2] -= dt; if (s.items[k2] <= 0) { s.items[k2] = 0; this.ev('itemEnd', { item: k2 }); } }
    if (s.giftUntil && s.dist >= s.giftUntil) { s.giftUntil = 0; if (p.shield) { p.shield = 0; this.ev('giftEnd', {}); } }
    if (s.giftUntil && !p.shield) s.giftUntil = 0;   /* 이미 한 번 막았으면 선물 끝 */
    if (p.inv > 0) p.inv -= dt;
    if (s.shot) { s.shot.t -= dt; if (s.shot.t <= 0) { this.ev('shotEnd', { kind: s.shot.kind }); s.shot = null; } }

    this.fire(dt);
    this.catsAct(dt);
    this.spawn(dy);
    this.moveAll(dt, dy);
    this.collide();
    if (s.boss) this.bossAct(dt);
    this.collect(dt);
  }

  // ── 발사 ──────────────────────────────────────────────────
  fire(dt) {
    const s = this.s, p = s.player;
    s.fireT -= dt;
    while (s.fireT <= 0) {
      const sh = s.shot;
      s.fireT += sh && sh.kind === 'bloom' ? s.fireGap * 1.5 : s.fireGap;
      s.shotCount++;
      const twin = s.items.twin > 0;
      const xs = twin ? [p.x - 30, p.x + 30] : [p.x];
      for (const x of xs) this.shootMine(x, sh);
      this.ev('shot', { sp: sh ? sh.kind : null });
    }
  }
  // 마법탄 한 발 (마녀 속성 kind 는 그대로 — 얼음 빙결 · 번개 연쇄 · 불꽃 불똥이 특수탄에도 붙음)
  //   fan 별 부채: 2+Lv 갈래로 퍼짐 · lance 달빛 창: Lv+1 마리 꿰뚫음 · moth 반딧불 나비: Lv+1 마리가 쫓아감 · bloom 꽃불 폭탄: 느리지만 맞으면 둘레가 터짐
  shootMine(x, sh) {
    const s = this.s, p = s.player;
    const B = o => s.bullets.push({ id: this.id(), x, y: p.y - 70, vx: 0, vy: -1900, dmg: s.dmg, kind: s.element, n: s.shotCount, ...o });
    if (!sh) return B({});
    const lv = sh.lv;
    if (sh.kind === 'fan') {
      const n = 2 + lv;
      for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.2; B({ vx: Math.sin(a) * 1900, vy: -Math.cos(a) * 1900, dmg: s.dmg * 0.62, sp: 'fan' }); }
    } else if (sh.kind === 'lance') B({ vy: -2300, dmg: s.dmg * (1.3 + 0.2 * lv), sp: 'lance', pierce: 1 + lv, hits: [] });
    else if (sh.kind === 'moth') {
      const n = 1 + lv;
      for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.5; B({ x: x + (i - (n - 1) / 2) * 24, vx: Math.sin(a) * 1500, vy: -Math.cos(a) * 1500, dmg: s.dmg * 0.45, sp: 'moth', home: 1 }); }
    } else B({ vy: -1500, dmg: s.dmg * 2.1, sp: 'bloom', splash: 0.55 + 0.1 * lv, rad: 160 + 30 * lv });
  }
  // 마법 구슬 먹기: 같은 종류 = Lv 업 · 다른 종류 = 바꿔 끼움(Lv 유지) · 시간은 처음부터
  pickShot(kind) {
    const s = this.s, sh = s.shot;
    if (sh && sh.kind === kind) sh.lv = Math.min(SHOT_MAX, sh.lv + 1);
    else s.shot = { kind, lv: sh ? sh.lv : 1 };
    s.shot.t = SHOT_TIME; s.orbs++;
    this.ev('shotUp', { kind, lv: s.shot.lv, swap: !!sh && sh.kind !== kind });
  }
  dropOrb(x, y) { const R = this.R; this.s.drops.push({ id: this.id(), kind: 'orb', x, x0: x, y, vx: 0, vy: 0, k0: Math.floor(R() * SHOTS.length), born: this.s.t, ph: R() * 6.28 }); }
  // 몬스터가 마녀 몸에 닿았나 (그림 = 판정 · hit_check · hit_e2e 도 이 함수를 씀)
  touches(e) { const p = this.s.player; return Math.abs(e.x - p.x) < HIT.ex + p.r * 0.4 && Math.abs(e.y - p.y) < HIT.ey; }

  catsAct(dt) {
    const s = this.s, p = s.player;
    for (const c of s.cats) {
      c.t -= dt;
      if (c.role === 'attack' && c.t <= 0) {
        c.t = Math.max(0.55, 1.0 - c.lv * 0.02);
        s.bullets.push({ id: this.id(), x: p.x + c.side * 105, y: p.y - 20, vx: 0, vy: -1500, dmg: s.dmg * (1.6 + c.lv * 0.12), kind: 'furball' });
        this.ev('catShot', { side: c.side });
      }
      if (c.ability === 'shield' && c.t <= 0) {
        c.t = Math.max(12, 22 - c.lv * 0.4);
        if (!p.shield) { p.shield = 1; this.ev('shield', {}); }
      }
    }
  }

  // ── 생성: 적 줄 · 별똥별 · 보스 ─────────────────────────────
  spawn(dy) {
    const s = this.s;
    // 보스 등장 (거리 도달 → 경고 → 3초 뒤 등장)
    if (!s.boss && s.dist >= s.nextBoss) {
      const type = BOSSES[s.bossCount % BOSSES.length];
      const lvl = 1 + s.bossCount;
      const hp = Math.round(24 * this.base() * (1 + 0.3 * s.bossCount));   // 첫 보스: 레벨 1 기준 약 25~35초
      s.boss = { id: this.id(), type, lvl, hp, maxHp: hp, x: W / 2, y: -320, state: 'warn', t: 3, age: 0, phase: 1, pt: 1.5, pt2: 3, pt3: 6, ang: 0, dashing: 0 };
      s.bossCount++;
      this.ev('bossWarn', { boss: type });
    }
    // 줄은 보스 경고~전투 중엔 안 나옴
    if (!s.boss) {
      s.rowY += dy;
      const gap = rowGapPx(s.dist, s.speed);
      if (s.rowY >= gap) { s.rowY = 0; this.spawnWave(); }
      // 마법 구슬: 350m 에 첫 구슬 · 그 뒤 750~1,200m 마다 하늘에서 내려옴 (보스전 중엔 쉼 — 보스를 잡으면 하나 떨굼)
      if (s.dist >= s.nextOrb) { s.nextOrb = s.dist + 750 + this.R() * 450; this.dropOrb(this.laneX(1 + Math.floor(this.R() * (LANES - 2))), -120); this.ev('orbCome', {}); }
      // 별똥별
      // 줄이 마녀 가까이 내려오는 동안엔 미룸 (뚫는 칸과 겹쳐 피할 수 없는 상황 방지)
      const rowNear = s.enemies.some(e => e.y > s.player.y - 1150 && e.y < s.player.y + 60);
      if (s.dist >= s.nextMeteor && !rowNear) {
        /* 3,000m 뒤로 별똥별도 조금씩 잦아짐 (간격 × 줄 간격 배율 · 두 칸 확률 0.4 → 0.6) */
        s.nextMeteor = s.dist + (420 + this.R() * 300) * density(s.dist);
        const lanes = [this.laneOf(s.player.x)];
        if (s.dist > 1200 && this.R() < 0.4 + (1 - density(s.dist))) lanes.push((lanes[0] + 1 + Math.floor(this.R() * (LANES - 1))) % LANES);
        for (const l of lanes) s.meteors.push({ id: this.id(), lane: l, x: this.laneX(l), warn: 1.0, y: -200, big: this.R() < 0.25 });
        this.ev('meteorWarn', { lanes });
      }
    }
  }
  laneOf(x) { return Math.max(0, Math.min(LANES - 1, Math.floor(x / LANE_W))); }

  // 출현 패턴 고르기: 거리에 따라 열리는 패턴을 비중대로 · 기본 벽이 아닌 패턴은 두 번 연달아 나오지 않음
  pickPattern(d) {
    const s = this.s, open = PATTERNS.filter(([n, at]) => d >= at && (n === 'wall' || n !== s.lastPat));
    let r = this.R() * open.reduce((a, p) => a + p[2], 0);
    for (const [n, , w] of open) { r -= w; if (r <= 0) return n; }
    return 'wall';
  }

  // 한 무리 내보내기 (테스터 시트 5 — 예전엔 가로 한 줄만): 모든 패턴에 지나갈 길(약한 칸 · 빈 칸)이 반드시 있음 → tools/pattern_check.js
  //   wall 벽 · v V자 · stair 계단 · split 엇갈린 두 무리 · hole 구멍 벽 · sweep 좌우로 흐르는 줄 · column 두 줄 행렬
  spawnWave() {
    const s = this.s, R = this.R, d = s.dist;
    const T = Math.min(4, d / 750);                    // 기준 등급 (거리에 따라 연속)
    const b = this.base();
    let weakT = Math.max(0, Math.floor(T) - 1 - (d < 600 ? 1 : 0));
    /* 3,000m 뒤: 약한 칸 몬스터는 weakCap(그 거리 기준 성장 단계로 줄 사이에 뚫리는 체력) 안으로 한 등급씩 낮춤 */
    if (d > HARD_FROM) { const cap = weakCap(d); while (weakT > 0 && Math.ceil(ENEMY[TIERS[weakT]].hp * b) > cap) weakT--; }
    const tier = (up = 0) => Math.max(0, Math.min(4, Math.round(T + up + (R() - 0.5) * 1.6)));
    const pat = this.pickPattern(d);
    s.lastPat = pat; s.pats[pat] = (s.pats[pat] || 0) + 1;
    const rowId = this.id();
    const add = (l, kind, dy = 0, more) => {
      const hp = Math.ceil(ENEMY[kind].hp * b);
      s.enemies.push({ id: this.id(), row: rowId, kind, lane: l, x: this.laneX(l), y: -110 - dy, hp, maxHp: hp, frozen: 0, wob: R() * 6.28, ...more });
    };
    // 벽: lanes 칸에 등급을 깔고 약한 칸(뚫을 곳)을 정한 뒤 특수 칸은 약한 칸이 아닌 곳에만 (뚫을 곳을 엘리트가 막지 않게)
    const wall = (lanes, offs, opt = {}) => {
      const row = lanes.map(() => tier(opt.up || 0));
      const weak = new Set();
      const nWeak = opt.weak ?? (d < 2500 || (d > HARD_FROM && d < WEAK1_FROM) ? 2 : 1);
      while (weak.size < Math.min(nWeak, lanes.length)) weak.add(Math.floor(R() * lanes.length));
      for (const i of weak) row[i] = weakT;
      const kinds = row.map(t => TIERS[t]);
      const strong = lanes.map((_, i) => i).filter(i => !weak.has(i));
      const somewhere = () => strong[Math.floor(R() * strong.length)];
      if (d > 150 && R() < 0.09) kinds[Math.floor(R() * lanes.length)] = 'firebat';
      if (strong.length && d > 250 && R() < 0.06) kinds[somewhere()] = 'chest';
      if (strong.length && d > 800 && R() < 0.035) kinds[somewhere()] = ['eliteFire', 'eliteIce', 'eliteSteel'][Math.floor(R() * 3)];
      lanes.forEach((l, i) => { if (!(opt.hole != null && l === opt.hole)) add(l, kinds[i], offs[i] || 0); });
    };
    const all = [...Array(LANES).keys()];
    let extent = 0;
    if (pat === 'v') {                                  // V자(가운데 먼저) · ^자(양 끝 먼저)
      const inv = R() < 0.5, mid = (LANES - 1) / 2;
      wall(all, all.map(l => (inv ? mid - Math.abs(l - mid) : Math.abs(l - mid)) * 80));
      extent = mid * 80;
    } else if (pat === 'stair') {                       // 계단: 한쪽 끝부터 차례로
      const rev = R() < 0.5;
      wall(all, all.map(l => (rev ? LANES - 1 - l : l) * 85));
      extent = (LANES - 1) * 85;
    } else if (pat === 'split') {                       // 엇갈린 두 무리: 반쪽 벽 두 개가 시간차로 (반쪽마다 약한 칸 1개)
      const left = [0, 1, 2], right = [3, 4, 5], first = R() < 0.5 ? left : right;
      wall(first, [], { weak: 1 }); wall(first === left ? right : left, [440, 440, 440], { weak: 1 });
      extent = 440;
    } else if (pat === 'hole') {                        // 구멍 벽: 한 칸이 비었지만 나머지는 한 등급 단단함
      wall(all, [], { up: 0.8, hole: Math.floor(R() * LANES), weak: 0 });
    } else if (pat === 'sweep') {                       // 흐르는 줄: 약한 몬스터 3마리가 붙어서 좌우로 오감 (벽에 닿으면 함께 돌아섬)
      const fromLeft = R() < 0.5, v = Math.min(380, 220 + d * 0.03) * (fromLeft ? 1 : -1);
      const k = TIERS[Math.max(0, weakT - 1)];
      for (let i = 0; i < 3; i++) { const l = fromLeft ? i : LANES - 1 - i; add(l, k, 0, { vx: v }); }
    } else if (pat === 'column') {                      // 두 줄 행렬: 약한 몬스터가 두 칸에 4마리씩 줄줄이 (쏘는 맛 · 코인)
      const a = Math.floor(R() * LANES), far = all.filter(l => Math.abs(l - a) >= 2), c = far[Math.floor(R() * far.length)];
      const k = TIERS[weakT];
      for (const l of [a, c]) for (let i = 0; i < 4; i++) add(l, k, i * 150);
      extent = 450;
    } else wall(all, []);
    s.rowY = -extent;                                   // 긴 무리는 그만큼 다음 무리를 늦춤
  }

  // ── 이동 ──────────────────────────────────────────────────
  moveAll(dt, dy) {
    const s = this.s, H = s.H;
    for (const b of s.bullets) { if (b.home) this.homing(b, dt); b.x += b.vx * dt; b.y += b.vy * dt; }
    s.bullets = s.bullets.filter(b => b.y > -120 && b.x > -100 && b.x < W + 100 && !b.dead);
    for (const e of s.enemies) {
      e.y += dy * (e.kind === 'skull' ? 1.3 : 1) + (e.vy || 0) * dt;
      if (e.vx && !(e.frozen > 0)) e.x += e.vx * dt;    /* 흐르는 줄 (얼리면 멈춤) */
      if (e.frozen > 0) e.frozen -= dt;
    }
    // 흐르는 줄: 무리 중 하나가 벽에 닿으면 무리 전체가 함께 돌아섬 (간격 유지)
    for (const e of s.enemies) {
      if (!e.vx || e.hp <= 0) continue;
      if ((e.x < LANE_W / 2 && e.vx < 0) || (e.x > W - LANE_W / 2 && e.vx > 0)) { const v = -e.vx; for (const o of s.enemies) if (o.row === e.row && o.vx) o.vx = v; }
      e.lane = this.laneOf(e.x);
    }
    const gone = s.enemies.filter(e => e.y > H + 120);
    if (gone.length) s.enemies = s.enemies.filter(e => e.y <= H + 120);
    for (const d of s.drops) {
      /* 마법 구슬: 천천히 내려오며 좌우로 살랑 (자석에 끌려오는 중이면 collect 가 옮김) */
      if (d.kind === 'orb') { d.y += dy * 0.3 + 70 * dt; if (!d.pulled) d.x = Math.max(90, Math.min(W - 90, d.x0 + Math.sin(s.t * 1.8 + d.ph) * 110)); continue; }
      d.y += (dy * 0.55 + d.vy * dt); d.vy = Math.min(d.vy + 900 * dt, 400); d.x += d.vx * dt; d.vx *= 0.96;
    }
    s.drops = s.drops.filter(d => d.y < H + 80 && !d.got);
    for (const m of s.meteors) {
      if (m.warn > 0) { m.warn -= dt; if (m.warn <= 0) this.ev('meteorFall', { lane: m.lane }); continue; }
      m.y += 2600 * dt;
    }
    s.meteors = s.meteors.filter(m => m.y < H + 300 && !m.dead);
    for (const b of s.ebullets) { b.x += b.vx * dt; b.y += b.vy * dt; }
    s.ebullets = s.ebullets.filter(b => b.y < H + 60 && b.y > -200 && b.x > -60 && b.x < W + 60);
    for (const m of s.marks) m.t -= dt;
    const boom = s.marks.filter(m => m.t <= 0);
    for (const m of boom) {
      this.ev('markBoom', { x: m.x, y: m.y, r: m.r });
      if (Math.hypot(s.player.x - m.x, s.player.y - m.y) < m.r + s.player.r * 0.6) this.hurt('mark');
    }
    s.marks = s.marks.filter(m => m.t > 0);
  }

  // 반딧불 나비: 가장 가까운 위쪽 몬스터(없으면 보스)를 향해 조금씩 꺾임 (초당 7라디안)
  homing(b, dt) {
    const s = this.s;
    let t = b.tid && s.enemies.find(e => e.id === b.tid && e.hp > 0);
    if (!t) {
      let bd = 1e9; t = null;
      for (const e of s.enemies) { if (e.hp <= 0 || e.y > b.y - 40 || e.y < -60) continue; const dd = Math.hypot(e.x - b.x, e.y - b.y); if (dd < bd) { bd = dd; t = e; } }
      if (!t && s.boss && s.boss.state === 'fight') t = s.boss;
      b.tid = t && t !== s.boss ? t.id : 0;
    }
    if (!t) return;
    const want = Math.atan2(t.y - b.y, t.x - b.x), cur = Math.atan2(b.vy, b.vx), sp = Math.hypot(b.vx, b.vy);
    let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const a = cur + Math.max(-7 * dt, Math.min(7 * dt, da));
    b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
  }

  // ── 충돌 ──────────────────────────────────────────────────
  collide() {
    const s = this.s, p = s.player;
    // 내 탄 → 적
    for (const b of s.bullets) {
      if (b.dead) continue;
      const bx = HIT.bx + (b.sp === 'lance' ? 14 : 0);
      for (const e of s.enemies) {
        if (e.hp <= 0 || Math.abs(b.x - e.x) > bx || Math.abs(b.y - e.y) > HIT.by) continue;
        if (b.pierce) {                                  /* 달빛 창: 한 마리에 한 번씩 · Lv+1 마리까지 꿰뚫음 */
          if (b.hits.includes(e.id)) continue;
          b.hits.push(e.id); this.damage(e, b.dmg, b);
          if (b.hits.length >= b.pierce) { b.dead = true; break; }
          continue;
        }
        b.dead = true;
        this.damage(e, b.dmg, b);
        break;
      }
      if (!b.dead && s.boss && s.boss.state === 'fight' && Math.abs(b.x - s.boss.x) < 195 && Math.abs(b.y - s.boss.y) < 160) {
        b.dead = true; this.hitBoss(b.dmg, b);
      }
      if (!b.dead) for (const m of s.meteors) {
        if (m.warn > 0 || !m.big || Math.abs(b.x - m.x) > 62 || Math.abs(b.y - m.y) > 80) continue;
        b.dead = true; m.hp = (m.hp ?? 6 * this.base()) - b.dmg;
        if (m.hp <= 0) { m.dead = true; this.ev('meteorBreak', { x: m.x, y: m.y }); this.drop('gem', m.x, m.y, 2); s.score += 500; }
        break;
      }
    }
    // 적 → 나
    for (const e of s.enemies) {
      if (e.hp <= 0) continue;
      // 충돌 판정은 그림보다 작게 (뚫린 칸 안에서 손가락이 조금 흔들려도 괜찮게)
      if (this.touches(e)) {
        if (s.items.dash > 0) { e.hp = 0; this.kill(e, true); continue; }
        if (this.hurt('enemy', e)) { e.hp = 0; this.kill(e, false); }
      }
    }
    for (const m of s.meteors) {
      if (m.warn > 0 || m.dead) continue;
      if (Math.abs(m.x - p.x) < HIT.mx + p.r * 0.5 && Math.abs(m.y - p.y) < HIT.my) { if (s.items.dash > 0) { m.dead = true; continue; } this.hurt('meteor'); m.dead = true; }
    }
    for (const b of s.ebullets) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r * 0.55) { b.y = 99999; this.hurt('bullet'); }
    }
    if (s.boss && s.boss.state === 'fight' && Math.abs(s.boss.x - p.x) < 140 && Math.abs(s.boss.y - p.y) < 120) this.hurt('boss');
    s.enemies = s.enemies.filter(e => e.hp > 0);
  }

  // 피격: 대시·무적·보호막 순서로 막음. 실패하면 판 종료
  hurt(src) {
    const s = this.s, p = s.player;
    if (s.items.dash > 0 || p.inv > 0) return false;
    if (p.shield) { p.shield = 0; p.inv = 1.2; this.ev('shieldBreak', {}); return true; }
    s.status = 'dead';
    this.ev('dead', { src });
    return true;
  }

  // 이어하기: 화면의 몬스터 · 탄 · 별똥별을 모두 치우고 3초 무적 + 다음 줄은 한 칸 쉬었다가
  //   예전엔 마녀 위 700px 안만 치워서, 살아나자마자 남은 줄에 다시 막혀 떨어졌음 (테스터 12-08 · 광고/골드를 쓴 사람에게 특히 나쁨)
  revive() {
    const s = this.s;
    s.status = 'play'; s.revived++;
    s.player.inv = REVIVE_INV;
    const cleared = s.enemies.filter(e => e.hp > 0 && e.y > -150).map(e => ({ x: e.x, y: e.y }));
    s.enemies = [];
    s.ebullets = []; s.meteors = []; s.marks = [];
    s.rowY = -rowGapPx(s.dist, s.speed) * 0.5;
    s.nextMeteor = Math.max(s.nextMeteor, s.dist + 250);
    this.ev('revive', { cleared });
  }

  damage(e, dmg, b) {
    const s = this.s;
    let d = dmg;
    if (e.frozen > 0) d *= 1.5;
    e.hp -= d;
    this.ev('hit', { id: e.id, x: e.x, y: e.y, kind: b.kind });
    // 마녀 고유 능력
    if (b.kind === 'ice' && b.n % 5 === 0) e.frozen = 1.5;
    if (b.kind === 'bolt' && b.n % 3 === 0) {
      const nb = s.enemies.filter(o => this.nextTo(o, e));
      for (const o of nb) { o.hp -= dmg * 0.5; this.ev('chain', { from: [e.x, e.y], to: [o.x, o.y] }); if (o.hp <= 0) this.kill(o, true); }
    }
    // 꽃불 폭탄: 맞은 자리 둘레(rad)의 다른 몬스터도 같이 터짐
    if (b.sp === 'bloom') {
      this.ev('bloom', { x: e.x, y: e.y, r: b.rad });
      for (const o of s.enemies) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < b.rad) { o.hp -= dmg * b.splash; if (o.hp <= 0) this.kill(o, true); }
    }
    if (e.hp <= 0) {
      this.kill(e, true);
      if (b.kind === 'fire') {
        for (const o of s.enemies) if (this.nextTo(o, e)) { o.hp -= dmg * 0.3 * 4; this.ev('splash', { x: o.x, y: o.y }); if (o.hp <= 0) this.kill(o, true); }
      }
    }
  }

  // 같은 무리의 바로 옆 칸 (V자 · 계단처럼 높이가 조금 달라도 옆 칸으로 봄)
  nextTo(o, e) { return o !== e && o.hp > 0 && o.row === e.row && Math.abs(Math.abs(o.x - e.x) - LANE_W) < LANE_W * 0.5 && Math.abs(o.y - e.y) < 200; }

  kill(e, byPlayer) {
    const s = this.s, p = s.player;
    if (e.dead) return; e.dead = true; e.hp = 0;
    s.kills++;
    const close = e.y > p.y - 450;
    const mult = (close ? 2 : 1) * (s.items.star > 0 ? 2 : 1);
    const pts = Math.round(e.maxHp * 10 * mult);
    s.score += pts;
    this.ev('kill', { id: e.id, x: e.x, y: e.y, kind: e.kind, pts, close });
    const sp = ENEMY[e.kind].special;
    if (sp === 'explode') {
      this.ev('explode', { x: e.x, y: e.y });
      for (const o of s.enemies) if (o.row === e.row && o.hp > 0 && o !== e) { o.hp = 0; this.kill(o, true); }
    }
    // 드롭
    const R = this.R;
    if (sp === 'chest') { this.drop('coin', e.x, e.y, 10); this.drop('gem', e.x, e.y, 1 + (R() < 0.3 ? 1 : 0)); if (R() < 0.35) this.drop('item', e.x, e.y, 1); else if (R() < 0.5) this.dropOrb(e.x, e.y); }
    else if (sp === 'elite') { this.drop('crystal', e.x, e.y, 1); this.drop('coin', e.x, e.y, 5); }
    else {
      this.drop('coin', e.x, e.y, 1 + (ENEMY[e.kind].tier >= 2 ? 1 : 0));
      if (R() < 0.018) this.drop('item', e.x, e.y, 1);
      else if (R() < 0.005) this.dropOrb(e.x, e.y);
      if (s.adoptTarget && R() < 0.02) this.drop('paw', e.x, e.y, 1);
      if (R() < 0.008 + (s.cats.some(c => c.ability === 'treat') ? 0.006 : 0)) this.drop('treat', e.x, e.y, 1);
    }
  }

  drop(kind, x, y, n) {
    const s = this.s, R = this.R;
    for (let i = 0; i < n; i++) {
      const d = { id: this.id(), kind, x, y, vx: (R() - 0.5) * 520, vy: -420 - R() * 300 };
      if (kind === 'item') { d.item = ITEMS[Math.floor(R() * ITEMS.length)]; d.vx *= 0.3; d.vy = -200; }
      s.drops.push(d);
    }
  }

  // ── 줍기 (자석 범위 안이면 끌려옴) ──────────────────────────
  collect(dt) {
    const s = this.s, p = s.player;
    let mag = 120;
    if (s.items.magnet > 0 || s.items.dash > 0) mag = 2000;
    for (const c of s.cats) if (c.ability === 'magnet') mag = Math.max(mag, 240 + c.lv * 8);
    for (const d of s.drops) {
      const dx = p.x - d.x, dy2 = p.y - d.y, dist = Math.hypot(dx, dy2), orb = d.kind === 'orb';
      /* 마법 구슬은 자석에 멀리서 끌려오지 않음 (색을 보고 먹는 때를 고르는 재미) — 가까이(200)만 */
      if (dist < (orb ? 200 : mag) && d.vy > -100) { const sp = 1600 * dt; d.x += dx / dist * Math.min(sp, dist); d.y += dy2 / dist * Math.min(sp, dist); d.vy = 0; d.vx = 0; d.pulled = 1; }
      if (dist < (orb ? 95 : 70)) {
        if (orb) { d.got = true; const k = orbKind(d, s.t); this.pickShot(k); this.ev('pick', { kind: 'orb', item: k, x: d.x, y: d.y }); continue; }
        d.got = true;
        const coinBonus = 1 + (s.passive === 'coin10' ? 0.1 : 0) + s.cats.filter(c => c.ability === 'coin').reduce((a, c) => a + 0.1 + c.lv * 0.01, 0);
        if (d.kind === 'coin') { s.coins += coinBonus; s.score += 20; }
        else if (d.kind === 'gem') s.gems++;
        else if (d.kind === 'paw') s.paws++;
        else if (d.kind === 'treat') s.treats++;
        else if (d.kind === 'crystal') s.crystals++;
        else if (d.kind === 'item') { s.items[d.item] = ITEM_TIME[d.item]; }
        this.ev('pick', { kind: d.kind, item: d.item, x: d.x, y: d.y });
      }
    }
  }

  // ── 보스 ──────────────────────────────────────────────────
  hitBoss(dmg, b) {
    const s = this.s, B = s.boss;
    B.hp -= dmg;
    this.ev('bossHit', { x: b.x, y: b.y, kind: b.kind });
    if (B.phase === 1 && B.hp < B.maxHp * 0.5) { B.phase = 2; this.ev('bossPhase', { phase: 2 }); }
    if (B.hp <= 0) this.bossEnd(true);
  }

  bossEnd(killed) {
    const s = this.s, B = s.boss;
    const t = B.age;
    const rank = !killed ? 'X' : t < 14 ? 'S' : t < 22 ? 'A' : t < 32 ? 'B' : 'C';
    const mult = { S: 3, A: 2, B: 1.5, C: 1, X: 0.5 }[rank];
    s.score += Math.round(3000 * B.lvl * mult);
    // 보스 보상은 자석으로 모두 끌려옴
    if (killed) { s.items.magnet = Math.max(s.items.magnet, 3); this.drop('coin', B.x, B.y, 25 + B.lvl * 5); this.drop('gem', B.x, B.y, rank === 'S' ? 3 : rank === 'A' ? 2 : 1); this.drop('item', B.x, B.y, 1); this.dropOrb(B.x, B.y + 120); }
    this.ev('bossEnd', { killed, rank, x: B.x, y: B.y, boss: B.type });
    s.ebullets = []; s.marks = [];
    s.boss = null;
    s.nextBoss = s.dist + BOSS_EVERY;
    s.rowY = 0;
  }

  shoot(x, y, ang, sp, r = 18, kind = 'orb') { this.s.ebullets.push({ id: this.id(), x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r, kind }); }
  aim(x, y) { const p = this.s.player; return Math.atan2(p.y - y, p.x - x); }

  bossAct(dt) {
    const s = this.s, B = s.boss, p = s.player, R = this.R;
    if (B.state === 'warn') { B.t -= dt; if (B.t <= 0) { B.state = 'enter'; this.ev('bossEnter', { boss: B.type }); } return; }
    if (B.state === 'enter') { B.y += 520 * dt; if (B.y >= 430) { B.y = 430; B.state = 'fight'; } return; }
    B.age += dt;
    if (B.age > 40) { this.bossEnd(false); return; }
    const { hard, more } = bossHard(B.lvl);
    const ph2 = B.phase === 2;
    // 좌우 흔들림
    if (!B.dashing) B.x = W / 2 + Math.sin(B.age * 0.8) * 300;
    B.pt -= dt; B.pt2 -= dt; B.pt3 -= dt;
    if (B.type === 'ghostship') {
      if (B.pt <= 0) { B.pt = (ph2 ? 1.5 : 2.0) / hard; const n = (ph2 ? 6 : 5) + more; for (let i = 0; i < n; i++) this.shoot(B.x, B.y + 100, Math.PI / 2 + (i - (n - 1) / 2) * 0.2, 420 * hard, 20, 'skull'); this.ev('bossShot', {}); }
      /* 조준 대포: 여러 발은 나란히(가운데가 나를 겨누는 3칸 벽 — 구석에서 빠져나갈 길이 없던 함정) 대신 0.28초 간격으로 매번 다시 겨눠 쏨 → 계속 움직이면 피함 */
      if (B.pt2 <= 0) { B.pt2 = 3.0 / hard; B.burst = 1 + Math.min(2, more); B.bt = 0; }
      if (B.burst > 0 && (B.bt -= dt) <= 0) { B.burst--; B.bt = 0.28; const a = this.aim(B.x, B.y); this.s.ebullets.push({ id: this.id(), x: B.x, y: B.y + 60, vx: Math.cos(a) * 540 * hard, vy: Math.sin(a) * 540 * hard, r: 26, kind: 'cannon' }); this.ev('cannon', {}); }
      if (B.pt3 <= 0) { B.pt3 = 6; const l = Math.floor(R() * LANES); const hp = Math.ceil(2 * this.base()); s.enemies.push({ id: this.id(), row: -1, kind: 'skull', lane: l, x: this.laneX(l), y: B.y + 80, hp, maxHp: hp, frozen: 0, wob: 0, vy: 160 }); }
    } else if (B.type === 'moonrabbit') {
      if (B.pt <= 0) { B.pt = (ph2 ? 1.8 : 2.5) / hard; for (let i = 0; i < (ph2 ? 3 : 2) + Math.min(1, more); i++) s.marks.push({ id: this.id(), x: i === 0 ? p.x : 120 + R() * (W - 240), y: p.y - R() * 260, r: 115, t: 1.0 }); this.ev('mochi', {}); }
      if (B.pt2 <= 0) { B.pt2 = 3.4 / hard; const n = 10 + more * 2; for (let i = 0; i < n; i++) this.shoot(B.x, B.y, (i / n) * Math.PI * 2 + B.age, 360 * hard, 18, 'moon'); this.ev('bossShot', {}); }
      if (B.pt3 <= 0 && !B.dashing) { B.pt3 = 7; B.dashing = 1; B.dx = p.x; this.ev('bossDash', {}); }
      if (B.dashing) {
        B.x += (B.dx - B.x) * Math.min(1, dt * 4);
        B.y += (B.dashing === 1 ? 1400 : -900) * dt;
        if (B.dashing === 1 && B.y > p.y - 200) B.dashing = 2;
        if (B.dashing === 2 && B.y <= 430) { B.y = 430; B.dashing = 0; }
      }
    } else {   // rival witch
      if (B.pt <= 0) { B.pt = 0.11 / hard; B.ang += 0.41; const arms = (ph2 ? 2 : 1) + (more >= 2 ? 1 : 0); for (let i = 0; i < arms; i++) this.shoot(B.x, B.y, B.ang + i * Math.PI * 2 / arms, 360 * hard, 16, 'spark'); }
      if (B.pt2 <= 0) { B.pt2 = 2.3 / hard; const a = this.aim(B.x, B.y); for (let i = -1; i <= 1; i++) this.shoot(B.x, B.y, a + i * 0.16, 560 * hard, 20, 'star'); this.ev('bossShot', {}); }
      if (ph2 && B.pt3 <= 0) { B.pt3 = 2.4; for (const cx of [180, W - 180]) { const a = this.aim(cx, 300); this.shoot(cx, 300, a, 560 * hard, 18, 'spark'); } this.ev('clone', {}); }
      // 나선이 너무 촘촘해지지 않게 2초 쏘고 1초 쉼
      if ((B.age % 3) > 2) B.pt = Math.max(B.pt, 0.2);
    }
  }
}
