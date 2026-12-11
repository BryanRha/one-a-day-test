// 자동 비행 판단 (봇 밸런싱·브라우저 자동 테스트 공용)
//   2026-12-03: 6칸 · 출현 패턴(V자 · 계단 · 두 무리 · 흐르는 줄 · 행렬) · 마법 구슬에 맞춰 '칸마다 제때 뚫을 수 있나'로 다시 짬
import { LANES, LANE_W, W, HIT } from './run.js?v=14ab9b486e';

// 한 칸에 쏟는 초당 피해 (특수 마법탄은 한 칸 기준으로 어림)
function laneDps(s) {
  const sh = s.shot, base = s.dmg / s.fireGap * (s.items.twin > 0 ? 2 : 1);
  if (!sh) return base;
  return base * { fan: 0.7, lance: 1.3 + 0.2 * sh.lv, moth: 0.4 * (sh.lv + 1), bloom: 1.3 }[sh.kind];
}

export function decideX(run, skill) { return decide(run, skill); }
function decide(run, skill) {
  const s = run.s, p = s.player;
  const reach = HIT.ex + p.r * 0.4;
  // 위험한 칸: 경고 중이거나 떨어지는 별똥별
  const danger = new Array(LANES).fill(0);
  for (const m of s.meteors) if (m.warn > 0 || m.y < p.y + 100) danger[m.lane] += 1000;
  // 보스전: 탄을 피해 x 후보 중 가장 안전한 곳 (보스 밑을 약간 선호, 남아 있는 적 줄도 위험으로 계산)
  if (s.boss || s.ebullets.length || s.marks.length) {
    let best = p.x, bestScore = 1e9;
    const hitR = p.r * 0.55;
    const near = s.ebullets.some(b => b.y > p.y - 700 && b.y < p.y + 40);
    for (let x = 70; x <= W - 70; x += 30) {
      let d = 0;
      // 지나가는 경로도 위험: 현재 위치→후보 사이를 0.1초 단위로 이동한다고 보고 탄과의 거리 확인
      for (const b of s.ebullets) {
        for (let tt = 1 / 60; tt <= 0.75; tt += tt < 0.25 ? 1 / 60 : 0.05) {   /* 처음 0.25초는 한 프레임씩 (멀리 건너뛸 때 탄을 지나치지 않게) */
          const bx = b.x + b.vx * tt, by = b.y + b.vy * tt;
          const px = p.x + (x - p.x) * (1 - Math.exp(-22 * tt));   /* run.step 과 같은 따라가기 (예전 '0.12초 직선' 어림은 옆구리 충돌을 놓침) */
          const dist = Math.hypot(bx - px, by - p.y);
          const lim = b.r + hitR + 18;
          if (dist < lim) d += 3000 * (1 - tt);
          else if (dist < lim + 60) d += (lim + 60 - dist) * 2;
        }
      }
      for (const m of s.marks) if (Math.hypot(m.x - x, m.y - p.y) < m.r + hitR + 25) d += 2500;
      for (const e of s.enemies) if (e.hp > 0 && e.y > p.y - 350 && e.y < p.y + 60 && Math.abs(e.x - x) < reach + 40) d += 4000;
      /* 보스 밑 선호는 탄이 가까이 있으면 약하게 (2026-12-08: 안전한 구석에서 보스를 쫓다 해골 부채로 뛰어드는 실수) */
      if (s.boss && s.boss.state === 'fight') d += Math.abs(s.boss.x - x) * (near ? 0.08 : 0.35) + (s.boss.dashing ? Math.max(0, 300 - Math.abs(s.boss.x - x)) * 6 : 0);
      d += danger[Math.min(LANES - 1, Math.floor(x / LANE_W))];
      d += Math.abs(x - p.x) * 0.04;
      if (d < bestScore) { bestScore = d; best = x; }
    }
    if (s.boss && s.boss.state === 'fight' || s.ebullets.length) return best;
  }
  // 칸마다: 다가오는 몬스터를 가까운 순서로 쌓아 '닿기 전에 다 뚫을 수 있나' (흐르는 줄은 도착 때 자리로 어림)
  const dps = laneDps(s), speed = Math.max(200, s.speed);
  const L = Array.from({ length: LANES }, () => ({ need: 0, ok: true, slack: 9 }));
  const ahead = s.enemies.filter(e => e.hp > 0 && e.y < p.y + HIT.ey && e.y > p.y - 1500).sort((a, b) => b.y - a.y);
  for (const e of ahead) {
    const arrive = Math.max(0, p.y - HIT.ey - e.y) / speed;
    const ex = e.x + (e.vx || 0) * Math.min(arrive, 0.8);
    for (let l = 0; l < LANES; l++) {
      if (Math.abs(ex - run.laneX(l)) > reach + 36) continue;
      const c = L[l], travel = Math.abs(run.laneX(l) - p.x) / 2200;
      c.need += e.hp;
      const left = arrive * 0.88 - travel - c.need / dps;
      c.slack = Math.min(c.slack, left);
      if (left < 0) c.ok = false;
    }
  }
  // 줄 바꿔 타기 (2026-12-08): 위 계산은 '한 칸에 계속 머물 때'만 봄 → 빨라진 판에서 이미 뚫은 칸을 버리고 다음 줄 약한 칸으로 미리 갔다가
  //   앞 줄에 부딪히는 실수가 많았음. 사람처럼 '이 칸으로 앞 줄을 넘기고 → 앞 줄이 지나간 뒤 다음 줄 약한 칸으로 옮기기'도 봄
  const rows = new Map();
  for (const e of ahead) { const k = e.row > 0 ? e.row : -e.id; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(e); }
  const RW = [...rows.values()].map(list => {
    const lane = Array.from({ length: LANES }, () => ({ need: 0, arrive: 99 }));
    let first = 99, pass = 0;
    for (const e of list) {
      const arrive = Math.max(0, p.y - HIT.ey - e.y) / speed, ex = e.x + (e.vx || 0) * Math.min(arrive, 0.8);
      first = Math.min(first, arrive); pass = Math.max(pass, (p.y + HIT.ey + 20 - e.y) / speed);
      for (let l = 0; l < LANES; l++) if (Math.abs(ex - run.laneX(l)) <= reach + 36) { lane[l].need += e.hp; lane[l].arrive = Math.min(lane[l].arrive, arrive); }
    }
    return { lane, first, pass };
  }).sort((a, b) => a.first - b.first);
  if (RW.length >= 2) {
    const [r1, r2] = RW;
    for (let l1 = 0; l1 < LANES; l1++) {
      const t1 = Math.abs(run.laneX(l1) - p.x) / 2200, a = r1.lane[l1];
      const s1 = a.need ? a.arrive * 0.88 - t1 - a.need / dps : 9;
      let s2 = -9;
      for (let l2 = 0; l2 < LANES; l2++) {
        if (l2 === l1) continue;
        const b = r2.lane[l2], start = r1.pass + Math.abs(l2 - l1) * LANE_W / 2200 + 0.05;
        s2 = Math.max(s2, b.need ? b.arrive * 0.88 - start - b.need / dps : (b.arrive > start ? 9 : -1));
      }
      const sw = Math.min(s1, s2), c = L[l1];
      if (sw > c.slack) { c.slack = sw; c.ok = sw >= 0; c.need = a.need; }
    }
  }
  // 마법 구슬: 가까이 있으면 그 칸을 조금 더 선호
  const orb = s.drops.find(d => d.kind === 'orb' && d.y > p.y - 900 && d.y < p.y + 40);
  const orbLane = orb ? run.laneOf(orb.x) : -1;
  // 옆으로 가는 길목: 지금 마녀 높이를 지나가는 몬스터가 있는 칸은 건너갈 수 없음 (행렬 · 계단 옆구리에 부딪히지 않게)
  const busy = new Array(LANES).fill(false);
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.y < p.y - HIT.ey - 160 || e.y > p.y + HIT.ey + 10) continue;
    for (let l = 0; l < LANES; l++) if (Math.abs(e.x - run.laneX(l)) < reach + 20) busy[l] = true;
  }
  const here = run.laneOf(p.x);
  const blocked = l => { for (let k = Math.min(here, l); k <= Math.max(here, l); k++) if (busy[k] && k !== here) return true; return false; };
  const prev = run._lane;
  let best = run.laneOf(p.x), bestScore = 1e9;
  for (let l = 0; l < LANES; l++) {
    const c = L[l], travel = Math.abs(run.laneX(l) - p.x) / 2200;
    if (blocked(l)) continue;
    // 실력이 낮으면 체력 판단을 덜 정확하게
    const score = (c.ok ? 0 : 500 - Math.max(-400, c.slack) * 100) + c.need / dps * (0.6 + (1 - skill) * Math.random()) * 100 + travel * 60 + danger[l]
      - (l === prev && c.ok ? 25 : 0) - (l === orbLane && c.ok ? 80 : 0);
    if (score < bestScore) { bestScore = score; best = l; }
  }
  run._lane = best;
  if (best === orbLane && orb && orb.y > p.y - 500) return Math.max(60, Math.min(W - 60, orb.x));
  return run.laneX(best);
}
