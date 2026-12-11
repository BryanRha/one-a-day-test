/* 궤도 스위치 — 스폰 스크립트 (sim/rs_script.py gen_v11 + measure_v11.py DAILY_CFG 를 그대로)
   바탕 무작위 + '만남' 심기. 같은 씨앗이면 파이썬과 같은 스크립트가 나온다(봇이 대조함). */
import { Mulberry32 } from './rng.js?v=e765309b3e';
import { mergeRoutes } from './board.js?v=e765309b3e';

export const DAILY_CFG = {
  end: 660,
  phases: [[0, 180, [64, 50]], [180, 450, [56, 42]], [450, 660, [48, 36]]],
  plant: [[90, 180, 'near', 1], [180, 450, 'conflict', 2], [180, 450, 'near', 2],
    [450, 640, 'conflict', 1], [450, 640, 'near', 2]],
  sameGate: 0.40,
  minSameGateGap: 12,
};

/* ① 회색 시제품용 고정 3판: 날짜 시드(OD-RS-v11-2027-01-01~03)의 '검증 통과 번호' (sim/out/v11_daily_table.json) */
export const FIXED = [
  { name: '판 1', seed: 1186185332 },
  { name: '판 2', seed: 1454627232 },
  { name: '판 3', seed: 1723069142 },
];

export function genV11(seed, board, cfg = DAILY_CFG) {
  const rng = new Mulberry32(seed);
  const spawns = [];
  /* 1) 바탕 무작위 */
  let t = 6;
  const gates = board.gateIds;          /* 핵심 판 = [1, 3, 5, 7] · 실제 역 판 = 그 판의 입구 (같은 난수 순서) */
  let prev = rng.choice(gates);
  while (t < cfg.end) {
    const ph = cfg.phases.find((p) => p[0] <= t && t < p[1]);
    let g;
    if (rng.next() < cfg.sameGate) g = prev;
    else { const others = gates.filter((x) => x !== prev); g = others.length ? rng.choice(others) : prev; }   /* 입구 하나(후지산역) */
    const col = rng.choice(board.colorsOf(g));   /* 실제 역 판: 그 입구에서 갈 수 있는 색만 */
    spawns.push({ tick: t, gate: g, color: col, kind: 'F', tag: 'base' });
    prev = g;
    const [hi, lo] = ph[2];
    t += rng.randint(Math.min(lo, hi), Math.max(lo, hi));
  }
  /* 2) 만남 심기 */
  const mr = mergeRoutes(board);
  const merges = [...mr.keys()].sort((a, b) => a - b);
  for (const [a, b, typ, cnt] of merges.length ? cfg.plant : []) {   /* 합류가 없는 판(후지산역 — 들어오는 길은 나무 모양)은 심지 않음 */
    for (let i = 0; i < cnt; i++) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const M = rng.choice(merges);
        const lst = mr.get(M);
        const ins = [...new Set(lst.map((x) => x[3]))].sort((p, q) => p - q);
        if (ins.length < 2) continue;
        const side = rng.next() < 0.5;
        const [ia, ib] = side ? [ins[0], ins[1]] : [ins[1], ins[0]];
        const la = lst.filter((x) => x[3] === ia);
        const lb = lst.filter((x) => x[3] === ib);
        if (!la.length || !lb.length) continue;
        const A = rng.choice(la);
        const B = rng.choice(lb);
        if (A[0] === B[0]) continue;
        const tm = rng.randint(a, b);
        const gap = typ === 'conflict' ? 0 : rng.randint(2, 6);
        const sa = tm - A[2];
        const sb = tm + gap - B[2];
        if (sa < 4 || sb < 4 || sa > cfg.end || sb > cfg.end) continue;
        spawns.push({ tick: sa, gate: A[0], color: A[1], kind: 'F', tag: typ, M });
        spawns.push({ tick: sb, gate: B[0], color: B[1], kind: 'F', tag: typ, M });
        break;
      }
    }
  }
  /* 3) 같은 게이트 너무 붙은 바탕 스폰은 뺀다(심은 것 우선) */
  spawns.sort((p, q) => p.tick - q.tick || (p.tag !== 'base' ? 0 : 1) - (q.tag !== 'base' ? 0 : 1));
  const order = [...spawns].sort((p, q) => (p.tag !== 'base' ? 0 : 1) - (q.tag !== 'base' ? 0 : 1) || p.tick - q.tick);
  const kept = [];
  for (const s of order) {
    const ok = kept.every((k) => k.gate !== s.gate || Math.abs(s.tick - k.tick) >= cfg.minSameGateGap);
    if (ok || s.tag !== 'base') kept.push(s);
  }
  kept.sort((p, q) => p.tick - q.tick || p.gate - q.gate);
  return kept;
}
