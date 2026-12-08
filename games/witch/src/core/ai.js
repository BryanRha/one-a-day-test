// 자동 비행 판단 (봇 밸런싱·브라우저 자동 테스트 공용)
//   2026-12-03: 6칸 · 출현 패턴(V자 · 계단 · 두 무리 · 흐르는 줄 · 행렬) · 마법 구슬에 맞춰 '칸마다 제때 뚫을 수 있나'로 다시 짬
import { LANES, LANE_W, W, HIT } from './run.js?v=0.99.160';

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
    for (let x = 70; x <= W - 70; x += 30) {
      let d = 0;
      // 지나가는 경로도 위험: 현재 위치→후보 사이를 0.1초 단위로 이동한다고 보고 탄과의 거리 확인
      for (const b of s.ebullets) {
        for (let tt = 0.05; tt <= 0.75; tt += 0.05) {
          const bx = b.x + b.vx * tt, by = b.y + b.vy * tt;
          const px = p.x + (x - p.x) * Math.min(1, tt / 0.12);
          const dist = Math.hypot(bx - px, by - p.y);
          const lim = b.r + hitR + 18;
          if (dist < lim) d += 3000 * (1 - tt);
          else if (dist < lim + 60) d += (lim + 60 - dist) * 2;
        }
      }
      for (const m of s.marks) if (Math.hypot(m.x - x, m.y - p.y) < m.r + hitR + 25) d += 2500;
      for (const e of s.enemies) if (e.hp > 0 && e.y > p.y - 350 && e.y < p.y + 60 && Math.abs(e.x - x) < reach + 40) d += 4000;
      if (s.boss && s.boss.state === 'fight') d += Math.abs(s.boss.x - x) * 0.35 + (s.boss.dashing ? Math.max(0, 300 - Math.abs(s.boss.x - x)) * 6 : 0);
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
