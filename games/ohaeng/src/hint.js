/* 왕관석 공방 — 떨어뜨리기 전 '어디에 닿고 무슨 일이 날지' 미리 보기(화면 없음 · 봇이 실제 결과와 맞는지 잼)
   테스터 의견(12-09): 보석이 깨지는 원인과 포인트가 와닿지 않음 → 그림 = 판정: 떨어뜨리기 전에 '쪼개질 돌'에 금이 보여야 함
   · 지금 원석을 x 에서 똑바로 떨어뜨렸을 때 처음 닿는 원석(또는 벽 · 바닥)을 찾음(sim.aimY 와 같은 방식 + 어느 원석인지)
   · 닿는 순간 다가오는 속도 = 떨어진 높이로 낸 속도 × 맞닿는 방향(정통일수록 1) — sim 의 쪼개기 문턱과 같은 식으로 비교
   · 결과 kind: merge(같은 원석 → 세공) · break(지금 원석이 그 원석을 쪼갬) · cracked(그 원석이 지금 원석을 쪼갬) · none(아무 일 없음) · floor(벽/바닥)
     strong = 실제로 쪼개질 만큼 세게 닿음(또렷한 금) · edge = 반반(옅은 금) · 둘 다 아니면 옅은 점선만 */
import { RAD, BREAK_V, el, beats, dropY } from './sim.js?v=7542b25ec3';

const GRAV = 1500, V0 = 60, VMAX = 1000;

export function predictHit(sim, x, t = sim.cur) {
  if (t == null) return null;
  const r = RAD[t], y0 = dropY(t);
  x = sim.clampX(x, t);
  let y = sim.jar.bottom, hit = null, dxHit = 0;
  for (const b of sim.orbs) {
    const dx = Math.abs(b.x - x), rr = r + b.r;
    if (dx < rr) { const yy = b.y - Math.sqrt(rr * rr - dx * dx); if (yy < y && yy > y0) { y = yy; hit = b; dxHit = dx; } }
  }
  for (const s of sim.segs) {
    for (let u = 0; u <= 1.0001; u += 0.25) {
      const px = s.ax + (s.bx - s.ax) * u, py = s.ay + (s.by - s.ay) * u, rr = r + (s.r || 0);
      const dx = Math.abs(px - x);
      if (dx < rr) { const yy = py - Math.sqrt(rr * rr - dx * dx); if (yy < y && yy > y0) { y = yy; hit = null; } }
    }
  }
  if (!hit) return { kind: 'floor', y, x, strong: 0 };
  const v = Math.min(VMAX, Math.sqrt(V0 * V0 + 2 * GRAV * Math.max(0, y - y0)));
  const rr = r + hit.r, ny = Math.sqrt(Math.max(0, rr * rr - dxHit * dxHit)) / rr;
  const vin = v * ny;
  const out = { kind: 'none', b: hit, y, x, v, vin, strong: 0, need: 0 };
  if (hit.stone || hit.t < 0) { out.kind = 'stone'; return out; }
  if (hit.ice) { out.kind = 'ice'; return out; }
  if (hit.t === t && t < 10) { out.kind = 'merge'; out.strong = 1; return out; }
  if (t >= 10 || hit.t >= 10) return out;
  const ea = el(t), eb = el(hit.t);
  if (beats(ea) === eb) { out.kind = 'break'; out.need = BREAK_V * Math.max(0.6, hit.R / r); }
  else if (beats(eb) === ea) { out.kind = 'cracked'; out.need = BREAK_V * Math.max(0.6, r / hit.R); }
  else return out;
  /* 닿을 때쯤 그 원석의 '방금 쪼개짐' 쉬는 시간이 끝났는지(떨어지는 걸음 수로 봄) */
  const fall = (v - V0) / GRAV * 120;
  out.ratio = hit.cool > fall ? 0 : vin / out.need;
  /* 봇 실측(12-09): 비율 1.1 이상이면 거의 늘 쪼개짐 · 0.9~1.1 은 반반(가장자리) · 0.9 아래는 거의 안 쪼개짐 */
  out.strong = out.ratio >= 1.1 ? 1 : 0;
  out.edge = !out.strong && out.ratio >= 0.9 ? 1 : 0;
  return out;
}
