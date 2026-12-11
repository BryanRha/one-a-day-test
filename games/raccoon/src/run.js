/* 판 하나(방 3개)의 순수 로직 — 수확 계산 · 방 넘기기 · 들킴 · 이어하기 · 끝. 화면 없음(노드 봇도 그대로 씀)
   수확(게임 안 점수 · 원어데이 골드 아님): 방 = round(Σ값 × 콤보) + 4 × 개수 + (그 방에서 안 들킴 · 자루 3개 이상 ? 10)
                                           판 = Σ방 + (3방 다 나옴 ? 20) + (판 내내 안 들킴 · 모두 9개 이상 ? 20) (+ 들킨 뒤 끝: 남은 자루 값) */
import { LOOT, ROOMS_PER_RUN, comboMul } from './constants.js?v=28aad55267';
import { pickRooms, buildRoom } from './rooms.js?v=28aad55267';
import { createSim } from './sim.js?v=28aad55267';

export function roomScore(sack, clean) {
  const sum = sack.reduce((a, b) => a + b.value, 0);
  return Math.round(sum * comboMul(sack.length)) + LOOT.perItem * sack.length + (clean && sack.length >= LOOT.cleanMin ? LOOT.cleanRoom : 0);
}

/** opt: { seed, only(방 id 목록 · 시험), roll, throw(단추 열림), stock: { cloak, lure }, gift } */
export function createRun(opt) {
  const defs = pickRooms(opt.seed, opt.only);
  const R = {
    seed: opt.seed, defs, i: -1, sim: null, room: null, rooms: [], catches: 0, state: 'play', t: 0, roomT: 0,
    flags: { roll: !!opt.roll, throw: !!opt.throw }, cloakUsed: 0, cloakStock: (opt.stock && opt.stock.cloak) || 0, lureStock: (opt.stock && opt.stock.lure) || 0,
    lureBought: 0, cloakBought: 0, gift: opt.gift || null, newDex: [], ended: null, dexSeen: opt.dexSeen || {},
  };
  /** 다음 방 */
  R.next = () => {
    R.i++;
    if (R.i >= Math.min(ROOMS_PER_RUN, defs.length)) { R.finish('clear'); return false; }
    const def = defs[R.i];
    if (R.i === 1) R.flags.roll = true;   /* 두 번째 방부터 구르기(처음 한 번 연 뒤엔 바깥이 처음부터 켬) */
    R.room = buildRoom(def, (opt.seed * 31 + R.i * 977) >>> 0, { forceLegend: opt.forceLegend });
    const startLures = [];
    R.sim = createSim(R.room, { roll: R.flags.roll, throw: R.flags.throw, lures: startLures });
    R.roomT = 0; R.state = 'play';
    return true;
  };
  R.step = (dt, input) => {
    if (R.state !== 'play' || !R.sim) return [];
    R.t += dt; R.roomT += dt;
    const evs = R.sim.step(dt, input);
    R.flags.throw = R.sim.flags.throw;
    for (const e of evs) if (e.type === 'loot' && !R.dexSeen[e.id] && !R.newDex.includes(e.id)) R.newDex.push(e.id);
    if (R.sim.exited) {
      const S = R.sim, sack = S.P.sack;
      const pts = roomScore(sack, S.clean);
      R.rooms.push({ id: R.room.id, kind: R.room.kind, n: sack.length, sum: sack.reduce((a, b) => a + b.value, 0), mul: comboMul(sack.length), pts, sec: R.roomT, clean: S.clean, par: R.room.par, golden: sack.filter((x) => x.kind === 'golden' || x.kind === 'legend').length, stats: S.stats });
      R.state = 'clear';
    } else if (R.sim.caught) { R.catches++; R.state = 'caught'; }
    return evs;
  };
  /** 이어하기 */
  R.revive = () => { if (R.state !== 'caught') return; R.sim.revive(); R.state = 'play'; };
  /** 망토 쓰기(창고 · 골드 · 선물 — 판당 2번) */
  R.canCloak = () => R.cloakUsed < 2;
  R.useCloak = () => { if (!R.canCloak()) return false; R.cloakUsed++; return true; };
  /** 끝: clear(3방) · caught(들킨 뒤 이어하지 않음) · quit(그만하기) */
  R.finish = (why) => {
    if (R.ended) return R.ended;
    let total = R.rooms.reduce((a, r) => a + r.pts, 0), kept = 0;
    if (why === 'caught' && R.sim) { kept = R.sim.sackValue(); total += kept; }
    const all = why === 'clear' && R.rooms.length >= Math.min(ROOMS_PER_RUN, defs.length);
    if (all) total += LOOT.allRooms;
    const items = R.rooms.reduce((a, r) => a + r.n, 0);
    if (all && R.catches === 0 && items >= LOOT.noCatchMin) total += LOOT.noCatch;
    R.state = 'over';
    R.ended = { why, score: total, rooms: R.rooms.slice(), kept, catches: R.catches, sec: Math.round(R.t), all, newDex: R.newDex.slice(), roomsCleared: R.rooms.length };
    return R.ended;
  };
  R.next();
  return R;
}
