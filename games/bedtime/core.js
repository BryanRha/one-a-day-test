/* 베드타임 디펜스 규칙 — 화면 없이도 돎(봇이 그대로 씀).
   길 다섯(0~4) · y 0(꿈 저쪽) → 100(창턱). 인형은 자기 앞길만 쏘고, 짝이 옆에 앉으면 놀이가 차오른다.
   다 찬 놀이는 두 인형이 앉은 두 길에 악몽이 몰려야 터진다 → 채우는 자리와 터뜨릴 자리가 다르다 */
export const N = 5;
export const DOLL = {
  bear:   { name: '곰', dmg: 2.2, cd: .9, push: 1.2 },
  rabbit: { name: '토끼', dmg: 2.4, cd: .8 },
  robot:  { name: '로봇', dmg: 1.5, cd: .45 },
  dino:   { name: '공룡', dmg: 4.6, cd: 1.5 },
  astro:  { name: '우주인', dmg: 2.6, cd: .85 },
};
export const KEYS = Object.keys(DOLL);
/* 곰 옆자리는 둘뿐인데 토끼 · 로봇 · 공룡이 모두 곰과 놀고 싶어 함 → 네 놀이를 한꺼번에 잇는 순서는 없다 */
export const PLAY = {
  fort:   { pair: ['bear', 'rabbit'], name: '이불 요새', dmg: 11, hold: 2.6 },
  march:  { pair: ['bear', 'robot'], name: '태엽 행진', dmg: 19 },
  stomp:  { pair: ['bear', 'dino'], name: '쿵쿵 발구르기', dmg: 17, push: 16 },
  meteor: { pair: ['dino', 'astro'], name: '별똥별', dmg: 22 },
};
export const FOE = {
  dust:  { hp: 7, v: 10.5, bite: 1 },
  shade: { hp: 40, v: 5.6, bite: 2 },
  moon:  { hp: 15, v: 8, bite: 1, hop: 2.3 },
  boss:  { hp: 520, v: 2.7, bite: 99, wide: 2 },
};
export const RULE = {
  sleep: 12, charge: 7.5, fogLead: 3.6, hopTime: .5, lvMul: [0, 1, 1.45, 2],
  boxAt: [9, 24, 40, 56, 72, 90, 108, 126, 143], bossAt: 150, paradeDmg: 50, crowd: 3, hp: 1.25, late: .0062, boss: .6, big: 1.4, wait: 1, narrow: 1, drain: 0,
};
/* 떼: [시각, 길 폭, 먼지, 그림자, 초승달]. 어느 길로 몰리는지는 씨앗이 정함 */
export const SURGE = [
  [5, 1, 3, 0, 0], [16, 1, 5, 0, 0], [28, 2, 8, 0, 0], [40, 2, 5, 1, 2], [52, 2, 10, 1, 0], [64, 2, 6, 1, 4],
  [76, 2, 12, 2, 0], [88, 2, 8, 2, 4], [99, 2, 14, 2, 2], [110, 2, 10, 3, 4], [121, 2, 16, 3, 2], [132, 2, 14, 4, 5], [143, 2, 18, 3, 4],
];
export const linkOf = (a, b) => a && b ? Object.keys(PLAY).find((k) => PLAY[k].pair.includes(a) && PLAY[k].pair.includes(b) && a !== b) : null;

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function create(seed = 1, opt = {}) {
  const R = rng(seed), RB = rng(seed ^ 0x5bd1e995);
  const S = { t: 0, sleep: RULE.sleep, max: RULE.sleep, line: [null, 'bear', 'rabbit', null, null], lv: { bear: 1, rabbit: 1 }, cd: {}, busy: {},
    foes: [], fog: [], ch: {}, lit: {}, box: null, boxN: 0, sN: 0, over: null, ev: [], id: 1, moves: 0, trick: 4, boss: null, parades: 0, plays: 0, last: -9 };
  if (opt.help && S.lv[opt.help]) S.lv[opt.help] = 2;
  const E = (k, o = {}) => S.ev.push({ k, ...o });
  const spawn = (kind, lane, y = 0) => { const F = FOE[kind]; const late = RULE.hp * (1 + Math.max(0, S.t - 30) * RULE.late);
    const f = { id: S.id++, kind, lane, y, hp: F.hp * (kind === 'boss' ? RULE.boss : late), hop: F.hop || 0, held: 0, hit: 0, w: F.wide || 1 }; f.max = f.hp; S.foes.push(f); return f; };
  const inLane = (f, l) => l >= f.lane && l < f.lane + f.w;
  const hurt = (f, d, why) => { if (f.hp <= 0) return; f.hp -= d; f.hit = .15; if (f.hp <= 0) E('pop', { f, why }); };
  const links = () => { const o = []; for (let i = 0; i < N - 1; i++) { const k = linkOf(S.line[i], S.line[i + 1]); if (k) o.push({ k, i }); } return o; };
  const lvm = (d) => RULE.lvMul[S.lv[d] || 1];

  function openBox() {
    const full = KEYS.every((k) => (S.lv[k] || 0) >= 3); if (full) return;
    const pool = KEYS.filter((k) => (S.lv[k] || 0) < 3), miss = pool.filter((k) => !S.lv[k]), pick = [];
    /* 자리가 비어 있으면 새 친구가 적어도 하나는 나옴 */
    if (miss.length) pick.push(miss.splice(Math.floor(RB() * miss.length), 1)[0]);
    const rest = pool.filter((k) => !pick.includes(k));
    while (pick.length < 3 && rest.length) pick.push(rest.splice(Math.floor(RB() * rest.length), 1)[0]);
    S.box = pick; E('box');
  }
  function choose(k) {
    if (!S.box || !S.box.includes(k)) return false;
    S.box = null;
    if (S.lv[k]) S.lv[k]++;
    else { S.lv[k] = 1; let at = -1;
      for (let i = 0; i < N; i++) if (!S.line[i] && (linkOf(k, S.line[i - 1]) || linkOf(k, S.line[i + 1]))) { at = i; break; }
      if (at < 0) at = S.line.indexOf(null);
      S.line[at] = k; }
    E('join', { d: k, lv: S.lv[k] }); return true;
  }
  /* 끌어서 옮기기: 사이에 있던 친구들이 한 칸씩 비켜 앉음(이웃과 차례로 자리를 바꾼 것과 같음) */
  function move(from, to) {
    if (from === to || !S.line[from] || to < 0 || to >= N) return false;
    const d = S.line.splice(from, 1)[0]; S.line.splice(to, 0, d);
    S.busy[d] = RULE.hopTime; S.moves++; E('move', { d, to }); return true;
  }
  function fire(k, i) {
    const P = PLAY[k], big = S.ch[k], m = big * (lvm(P.pair[0]) + lvm(P.pair[1])) / 2, L = [i, i + 1];
    S.ch[k] = 0; S.lit[k] = 1; S.plays++; S.last = S.t; let n = 0;
    for (const f of S.foes) if (L.some((l) => inLane(f, l)) && f.y > 4) { n++;
      hurt(f, P.dmg * m, k); const b = f.kind === 'boss' ? .25 : 1;
      if (P.hold) f.held = Math.max(f.held, P.hold * b * (.8 + .2 * m)); if (P.push) f.y = Math.max(2, f.y - P.push * b); }
    E('play', { p: k, i, n, big });
  }
  function step(dt) {
    if (S.over || S.box) return;
    S.t += dt; const t = S.t;
    if (S.boxN < RULE.boxAt.length && t >= RULE.boxAt[S.boxN]) { S.boxN++; openBox(); if (S.box) return; }
    /* 다음 떼: 안개가 먼저 짙어진다 */
    while (S.sN < SURGE.length && t >= SURGE[S.sN][0] - RULE.fogLead) {
      const [at, w0, a0, b0, c0] = SURGE[S.sN], [a, b, c] = [a0, b0, c0].map((x) => Math.round(x * (S.sN < 3 ? 1 : RULE.big))); const w = RULE.narrow && S.sN > 2 && S.sN % 3 !== 2 ? 1 : w0; let l, g = 0; do l = Math.floor(R() * (N - w + 1)); while (l === S.pl && g++ < 6); S.pl = l;
      const q = []; for (let i = 0; i < Math.max(a, b, c); i++) { if (i < a) q.push('dust'); if (i < b) q.push('shade'); if (i < c) q.push('moon'); }
      S.fog.push({ l, w, at, q, n: 0, span: Math.min(5, 1.2 + q.length * .24) }); S.sN++; E('fog', { l, w }); }
    for (const g of S.fog) while (g.q.length && t >= g.at + g.n * g.span / 14) { spawn(g.q.shift(), g.l + (g.n % g.w)); g.n++; }
    S.fog = S.fog.filter((g) => g.q.length);
    /* 사이사이 길 잃은 먼지 */
    if (t > S.trick && t < RULE.bossAt) { S.trick = t + 3.4 - Math.min(1.7, t * .012); spawn('dust', Math.floor(R() * N)); }
    if (!S.boss && t >= RULE.bossAt) { S.boss = spawn('boss', Math.floor(R() * 4)); S.boss.turn = 6.5; S.boss.sum = 3; E('boss'); }
    /* 놀이 */
    const on = links(), key = {}; for (const q of on) key[q.k] = q.i;
    for (const k in PLAY) {
      if (key[k] === undefined) { S.ch[k] = Math.max(0, (S.ch[k] || 0) - dt * RULE.drain); continue; }
      /* 1 이면 터질 수 있고, 더 기다리면 1 + wait 까지 세짐 */
      S.ch[k] = Math.min(1 + RULE.wait, (S.ch[k] || 0) + dt / RULE.charge);
      if (S.ch[k] >= 1 && t - S.last > .35) { const i = key[k]; let c = 0, near = false;
        for (const f of S.foes) if (f.hp > 0 && f.y > 14 && (inLane(f, i) || inLane(f, i + 1))) { c += f.kind === 'boss' || f.kind === 'shade' ? 3 : 1; if (f.y > 80) near = true; }
        if (c >= RULE.crowd || near) fire(k, i); }
    }
    /* 네 놀이를 모두 한 번씩 하면 다섯이 함께 노는 잔치 → 자리를 바꾸지 않으면 영영 안 온다 */
    if (Object.keys(S.lit).length === 4 && S.foes.length > 3) { S.lit = {}; S.parades++; E('parade');
      for (const f of S.foes) hurt(f, RULE.paradeDmg, 'parade'); }
    /* 인형 */
    S.line.forEach((d, i) => { if (!d) return; if (S.busy[d] > 0) { S.busy[d] -= dt; return; }
      S.cd[d] = (S.cd[d] || 0) - dt; if (S.cd[d] > 0) return;
      let b = null; for (const f of S.foes) if (f.hp > 0 && f.y > 6 && inLane(f, i) && (!b || f.y > b.y)) b = f;
      if (!b) return; const D = DOLL[d]; S.cd[d] = D.cd; E('shot', { d, i, f: b, y: b.y });
      hurt(b, D.dmg * lvm(d), d); if (D.push && b.kind !== 'boss') b.y = Math.max(0, b.y - D.push); });
    /* 악몽 */
    for (const f of S.foes) { if (f.hp <= 0) continue; const F = FOE[f.kind]; f.hit -= dt;
      if (f.held > 0) { f.held -= dt; continue; }
      f.y += F.v * dt;
      if (F.hop && (f.hop -= dt) <= 0 && f.y < 82) { f.hop = F.hop; const s = R() < .5 ? -1 : 1; f.lane = Math.max(0, Math.min(N - 1, f.lane + (f.lane + s < 0 || f.lane + s >= N ? -s : s))); }
      if (f.kind === 'boss') {
        if ((f.turn -= dt) <= 0) { f.turn = 6.5; let l; do l = Math.floor(R() * 4); while (l === f.lane); f.lane = l; E('bossmove', { l }); }
        if ((f.sum -= dt) <= 0) { f.sum = 1.15; spawn('dust', f.lane + (R() < .5 ? 0 : 1), Math.max(0, f.y - 4)); } }
      if (f.y >= 100) { f.hp = 0; S.sleep = Math.max(0, S.sleep - F.bite); E('leak', { f }); } }
    S.foes = S.foes.filter((f) => f.hp > 0);
    if (S.sleep <= 0) { S.over = 'lose'; E('lose'); }
    else if (S.boss && S.boss.hp <= 0) { S.over = 'win'; E('win'); }
  }
  return { S, step, choose, move, links };
}
