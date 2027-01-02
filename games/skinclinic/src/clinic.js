/* 의원: 접수 → 세안 → 진찰 → 상담 → 결제 → 마취 → 시술 → 진정 → 처방 → 홈케어 · 예약 이 한 화면에서 동시에 돌아감 */
import { $, R, cl, IM, V, run, stop as opStop, busy as opBusy, compare, ctx2d as x, canvas, size } from './ops.js?v=bdd0091d38';
import * as S from './sfx.js?v=bdd0091d38';
import * as K from './desk.js?v=bdd0091d38';
import { PAT, OP, EQ, CON, COS, TAPE, planOf } from './data.js?v=bdd0091d38';
import { IC, svg } from './icons.js?v=bdd0091d38';
import * as C from './pick.js?v=bdd0091d38';
import { CASE, rollCase, homeOf, cinfo, pips } from './cases.js?v=bdd0091d38';

const busy = () => opBusy() || K.live() || C.live(), stop = () => { C.close(); K.stop(); opStop(); };
/* ── 저장 ── */
const KEY = 'skc_save', NEW = () => ({ v: 2, day: 1, coin: 0, xp: 0, lv: 1, eq: { black: 1 }, nurse: 1, pt: {}, op: {}, ret: [], q: null, last: {}, tot: 0, mana: 1, dl: {} });
export let D = NEW(); try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 2) D = { ...NEW(), ...o }; } catch (e) { /* 저장 못 읽는 환경 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* 저장 못 하는 환경 */ } };
export const wipe = () => { try { localStorage.removeItem(KEY); } catch (e) { /* */ } };
const won = (n) => Math.round(n).toLocaleString('ko-KR'), pat = (id) => PAT.find((p) => p.id === id), need = () => 40 + D.lv * 30, elv = (k) => D.eq[k] || 0;

/* ── 방과 자리(의원 그림 좌표) ── */
const FL = [1392, 1101, 813, 513];
const RM = {
  desk: { n: '접수 · 상담', f: 0, r: [62, 1155, 422, 1410], s: [[372, 1394, 0], [346, 1398, 0], [398, 1398, 0]] },
  bench: { n: '대기', f: 0, r: [424, 1155, 803, 1410], s: [[481, 1384, 1], [547, 1384, 1], [613, 1384, 1], [681, 1384, 1], [452, 1400, 0], [580, 1404, 0], [650, 1404, 0]] },
  wash: { n: '세안실', f: 1, r: [62, 862, 422, 1118], s: [[214, 1104, 0], [306, 1104, 0], [130, 1108, 0]] },
  prep: { n: '진찰실', f: 1, r: [442, 862, 803, 1118], s: [[634, 1036, 2], [522, 1106, 1], [474, 1110, 0], [740, 1112, 0]] },
  ext: { n: '처치실', f: 2, r: [62, 560, 422, 826], s: [[236, 738, 3], [309, 812, 1], [165, 814, 1], [370, 820, 0]] },
  las: { n: '레이저실', f: 2, r: [442, 560, 803, 826], s: [[572, 732, 3], [480, 818, 0], [636, 820, 0]] },
  lift: { n: '리프팅실', f: 3, r: [62, 258, 422, 524], s: [[210, 446, 3], [292, 516, 1], [110, 518, 0]] },
  rest: { n: '회복실', f: 3, r: [442, 258, 803, 524], s: [[566, 446, 3], [702, 506, 1], [478, 518, 0]] },
};
const ATL = [[0, 0, 107, 206], [111, 0, 98, 198], [213, 0, 78, 229], [295, 0, 118, 230], [417, 0, 82, 223], [503, 0, 89, 205], [596, 0, 95, 184], [695, 0, 97, 175], [0, 236, 77, 206], [81, 236, 105, 201], [190, 236, 82, 198], [276, 236, 84, 184], [364, 236, 85, 223], [453, 236, 80, 225], [537, 236, 84, 230], [625, 236, 91, 230], [0, 472, 117, 204], [121, 472, 112, 218], [237, 472, 115, 230], [356, 472, 76, 230], [436, 472, 103, 179], [543, 472, 94, 187], [641, 472, 89, 194], [734, 472, 74, 192]];
const DI = { park: 0, gran: 1, mgr: 2, capt: 3, rider: 4, writer: 5, taxi: 16, coach: 17, trot: 18, elder: 19, wres: 40, ghost: 41, diver: 42, statue: 43, punk: 44, astro: 45, spy: 46, bride: 47 };
const SOAK = 13, WORK = 7;

/* ── 움직이는 사람 ── */
const mover = (X, Y, f) => ({ x: X, y: Y, f, tx: X, ty: Y, tf: f, al: 1, wk: 0, pose: 0, tp: 0 });
function goTo(m, room, slot) { const r = RM[room], s = r.s[Math.min(slot, r.s.length - 1)], ex = Math.max(0, slot - r.s.length + 1) * 16; m.tx = s[0] + ex; m.ty = s[1]; m.tf = r.f; m.tp = s[2]; }
function walk(m, dt) {
  const sp = 190 * dt; let mv = false;
  if (m.f !== m.tf) { /* 문(승강기) 앞으로 간 뒤 다른 층에서 나타남 */
    const dx = (m.f === 0 ? 392 : 434) - m.x; m.pose = 0; m.y += (FL[m.f] - m.y) * Math.min(1, dt * 12);
    if (Math.abs(dx) > 5) { m.x += Math.sign(dx) * Math.min(sp, Math.abs(dx)); mv = true; } else { m.al -= dt * 6; if (m.al <= 0) { m.al = 0; m.f = m.tf; m.x = m.f === 0 ? 392 : 434 + (m.tx < 434 ? -24 : 24); m.y = FL[m.f]; } }
  } else {
    /* 나가는 사람은 다시 진해지지 않게(안 그러면 영영 안 사라져 하루가 안 끝남) */
    if (!m.bye) m.al = Math.min(1, m.al + dt * 6); const dx = m.tx - m.x;
    if (Math.abs(dx) > 2) { m.pose = 0; m.y += (FL[m.f] - m.y) * Math.min(1, dt * 12); m.x += Math.sign(dx) * Math.min(sp, Math.abs(dx)); mv = true; } else { m.x = m.tx; m.y += (m.ty - m.y) * Math.min(1, dt * 14); m.pose = m.tp; }
  }
  m.wk = mv ? m.wk + dt * 13 : 0; return !mv && m.f === m.tf && m.al > .9;
}

/* ── 하루 ── */
const vs = []; let queue = [], arr = 0, vid = 0, coins = [], floats = [], dayOn = false, earned = 0, seen = 0, speed = 1, clock = 0; const nurses = []; /* 간호사와 상담실장 · job m 이 실장 */
const owned = () => Object.keys(EQ).filter((k) => elv(k));
function makeDay() {
  const own = owned(), o = D.ret.filter((r) => r.day <= D.day).map((r) => ({ pid: r.pid, cs: r.cs, ret: !r.crs && !r.chk, crs: r.crs, chk: r.chk, ty: r.ty, sp: r.sp, ca: r.ca })), used = new Set(o.map((r) => r.pid)); D.ret = D.ret.filter((r) => r.day > D.day);
  /* 자주 본 손님은 뒤로, 별난 손님은 앞으로 */
  const rk = {}, key = (p) => rk[p.id] ??= Math.random() + Math.min(3, D.pt[p.id]?.n || 0) * .35 - (DI[p.id] >= 40 ? .3 : 0);
  const wait = new Set(D.ret.map((r) => r.pid)), pool = PAT.filter((p) => p.lv <= D.lv && !used.has(p.id) && !wait.has(p.id)).sort((a, b) => (D.day === 1 && !D.tot ? (b.id === 'park') - (a.id === 'park') : 0) || key(a) - key(b)), can = (p, k) => k !== 'hair' || p.hair;
  /* 새로 들인 장비를 찾는 손님은 꼭 한 명 */
  const fresh = own.filter((k) => !D.op[k]), got = []; for (const k of fresh) { const i = pool.findIndex((p) => can(p, k)); if (i >= 0) got.push([pool.splice(i, 1)[0], k]); }
  const n = Math.max(2, 4 + (D.lv > 2) + (D.lv > 4) - o.length); while (got.length < n && pool.length) got.push([pool.shift(), null]);
  for (let [p, c] of got.slice(0, Math.max(n, fresh.length))) {
    if (!c) { const m = own.filter((k) => can(p, k)), a = m.filter((k) => k !== D.last[p.id]), b = a.length ? a : m, w = b.filter((k) => p.ask[k]), l = w.length && Math.random() < .65 ? w : b; c = l[Math.random() * l.length | 0]; }
    const cs = [c]; if (D.lv > 1 && Math.random() < .2 && !['black', 'carbon', 'aqua'].includes(c) && elv('black')) cs.unshift('black'); o.push({ pid: p.id, cs });
  }
  /* 둘째 날부터 마지막 손님은 VIP: 목표가 높고 별로 버는 돈이 두 배 */
  const vp = o[o.length - 1]; if (D.day > 1 && vp && !vp.ret && !vp.chk) vp.vip = 1;
  return D.day === 1 ? o.sort((a, b) => (b.pid === 'park') - (a.pid === 'park')) : o;
}
/* 증상 정하기: 맨 처음 손님은 가장 쉬운 것으로. 지난번과 다른 증상이 나오게 함 */
function caFill(v, k) { if (v.ca[k] && CASE[k][v.ca[k].t]) return; const f = !D.tot && D.day === 1; v.ca[k] = f && v.pid === 'park' ? { t: homeOf(v.pid, k), s: 1 } : rollCase(v.pid, k, D.lv, D.lc?.[v.pid + k]); if (f) v.ca[k].s = Math.min(2, v.ca[k].s); (D.lc = D.lc || {})[v.pid + k] = v.ca[k].t; }
function spawn(q) {
  const v = { ...mover(392, FL[0], 0), id: ++vid, pid: q.pid, cs: q.cs, ret: !!q.ret, sp: q.sp || {}, q, plan: q.ret ? ['untape', 'cream', 'out'] : q.chk ? ['exam', 'cream', 'out'] : planOf(q.cs, { crs: q.crs, led: q.led }).filter((o) => !q.paid || !['exam', 'talk', 'sell'].includes(o)), i: 0, st: 'in', t: 0, hand: 0, crs: q.crs || 0, chk: !!q.chk, sat: 3, bought: [], book: 0, room: 'desk', slot: 0, al: 0, sag: null };
  v.ca = q.ca = q.ca || {}; if (!q.ty) q.ty = ['dry', 'oily', 'sens', 'dull'][Math.random() * 4 | 0]; v.skin = q.ty; if (q.chk) v.sag = 0; if (!v.ret && !v.crs && !v.chk && !q.paid) { v.packs = packsOf(v); const m = v.packs.length - 1; v.want = Math.min(m, D.tot ? [0, 1, 1, 2, 2][Math.random() * 5 | 0] : 1); }
  for (const k of v.cs) { caFill(v, k); if (q.vip && D.lv > 1) v.ca[k].s = Math.max(2, v.ca[k].s); }
  /* 맨 처음 손님: 접수 · 상담 없이 바로 피지부터(재미 먼저). 모든 절차는 두 번째 손님부터 */
  if (!D.tot && D.day === 1 && v.pid === 'park' && v.cs[0] === 'black' && !q.paid && !q.ret) { v.first = 1; v.plan = ['black', 'cream', 'out']; v.ca.black = q.ca.black = { t: 'fine', s: 1 }; }
  vs.push(v); seat(v, 'desk'); S.door(); if (q.vip) note(`VIP ${pat(v.pid).n} 님이 왔어요!`); return v;
}
const seat = (v, room) => { let s = 0; const tk = new Set(vs.filter((o) => o !== v && o.room === room).map((o) => o.slot)); while (tk.has(s)) s++; v.room = room; v.slot = s; goTo(v, room, s); };
/* 실장이 권할 세 가지: 고른 시술만 · 진정 더하기 · 하나 더 */
const fee = (c, v) => Math.round(EQ[c].fee * (1 + .15 * (Math.max(1, elv(c)) - 1)) * (1 + .2 * ((v?.ca?.[c]?.s || 1) - 1)) / 10) * 10;
function packsOf(v) {
  const p = pat(v.pid), b = v.cs.reduce((a, c) => a + fee(c, v), 0) + 120, o = [{ items: v.cs.slice(), cs: v.cs.slice(), price: b }, { items: [...v.cs, 'led'], cs: v.cs.slice(), led: 1, price: b + 160 }];
  const m = owned().filter((k) => !v.cs.includes(k) && (k !== 'hair' || p.hair) && !(TAPE([k]) && TAPE(v.cs)) && !(k === 'black' && v.cs.some((c) => c === 'carbon' || c === 'aqua'))), k = m.sort((a, c) => !!p.ask[c] - !!p.ask[a] || Math.random() - .5)[0];
  if (k) { caFill(v, k); o.push({ items: [k, ...v.cs, 'led'], cs: [k, ...v.cs], led: 1, price: b + 160 + Math.round(fee(k, v) * .09) * 10 }); } return o;
}
/* 결제: 고른 구성으로 길을 다시 짜고 돈을 받음 */
function takeMoney(v, quiet) {
  if (v.q.paid) return; const k = v.packs[v.pk ?? v.want], i = v.i; v.cs = k.cs; v.plan = planOf(k.cs, { led: k.led }); v.i = i; v.fee = k.price; Object.assign(v.q, { cs: k.cs, led: k.led, paid: k.price, sp: v.sp }); D.coin += k.price; earned += k.price; save(); planBar(v);
  if (quiet && !busy()) { S.coin(); coinsAt(v, k.price); } hudTop();
}
function coinsAt(v, n) { for (let k = 0; k < 7; k++) coins.push({ x: v.x, y: v.y - 90, t: -k * .05 }); floats.push({ x: v.x, y: v.y - 130, s: '+' + won(n), t: 0 }); }
const today = () => D.run && D.run.d === D.day ? D.run : (D.run = { d: D.day, c: [], s: 0, st: 0, mx: 0, rr: 1 });
export function openDay() {
  today();
  if (!D.q) { D.q = makeDay(); save(); } queue = D.q.slice(); vs.length = 0; arr = .1; dayOn = true; earned = 0; seen = 0; coins.length = floats.length = 0; hire(); hudTop();
}
function hire() { for (const [job, n] of [['n', D.nurse], ['m', D.mana]]) for (let k = nurses.filter((q) => q.job === job).length; k < n; k++) nurses.push({ ...(job === 'm' ? mover(300 + k * 34, FL[0] + 4, 0) : mover(250 + k * 40, FL[1], 1)), v: null, t: 0, k, job }); }
const mine = (n, o) => !OP[o].doc && !!OP[o].m === (n.job === 'm');
const step = (v) => v.plan[v.i];
const ready = (v) => v.st === 'ready' || v.st === 'bench';
function advance(v) {
  const o = step(v); D.op[o] = (D.op[o] || 0) + 1; v.i++;
  if (o === 'numb') { v.st = 'soak'; v.t = SOAK; return; }
  toNext(v);
}
function toNext(v) { if (v.i >= v.plan.length) { v.st = 'pay'; v.t = 0; seat(v, 'desk'); return; } const rm = OP[step(v)].room, full = vs.filter((o) => o !== v && o.room === rm).length > 1; /* 방이 차면 대기실에서 기다림 */ v.st = full ? 'bench' : 'ready'; seat(v, full ? 'bench' : rm); }
const base = (v) => v.fee || v.q.paid || (v.ret ? 180 : v.chk ? 120 : v.crs ? Math.round(v.cs.reduce((a, c) => a + fee(c, v), 0) * .09) * 10 : v.packs[0].price);
const bonus = (v) => { const b = base(v), r10 = (n) => Math.round(n / 10) * 10, h = r10(b * .02 * v.hand), t = r10(b * .12 * (v.sat - 3)), c = v.bought.reduce((a, k) => a + COS[k].p, 0), r = (D.pt[v.pid]?.n || 0) >= 3 ? r10(b * .1) : 0, pre = !!v.q.paid, z = r10(b * .05 * (v.q.sv || 0)), g = (v.q.gd || 0) * Math.max(20, r10(b * .03)), x = h + t + c + r + z + g; return { b, h, t, c, r, z, g, pre, sum: b + x, now: (pre ? 0 : b) + x }; };
function pay(v) {
  if (v.paid) return; v.paid = true; const m = bonus(v); D.coin += m.now; earned += m.now; seen++; D.tot++; D.xp += 10 + v.hand + Math.round((v.sat - 3) * 5); const p = D.pt[v.pid] = D.pt[v.pid] || { n: 0, h: [] }; p.n++; p.h.unshift([D.day, v.cs.join(','), v.ret ? 1 : v.chk ? 2 : v.crs || 0 ? 3 : 0]); p.s = Math.max(p.s || 0, v.sat); p.h.length = Math.min(p.h.length, 6); D.last[v.pid] = v.cs[v.cs.length - 1];
  const k = v.cs[v.cs.length - 1], e = EQ[k], away = D.ret.filter((q) => q.crs || q.chk).length; D.ret = D.ret.filter((q) => q.pid !== v.pid);
  const ca = v.ca; if (!v.ret && TAPE(v.cs)) D.ret.push({ pid: v.pid, cs: v.cs, day: D.day + 1, sp: v.sp, ty: v.skin, ca });
  else if (!v.ret && !v.chk && v.book && away < 3) { const i = (v.crs || 1); if (i < e.cnt) D.ret.push({ pid: v.pid, cs: [k], day: D.day + (e.gap[0] > 13 ? 2 : 1), crs: i + 1, ty: v.skin, ca: { [k]: { t: ca[k].t, s: Math.max(1, ca[k].s - 1) } } }); else if (e.cnt === 1) D.ret.push({ pid: v.pid, cs: [k], day: D.day + (e.gap[0] > 13 ? 2 : 1), chk: 1, ty: v.skin, ca }); }
  D.q = D.q.filter((q) => q !== v.q); while (D.xp >= need()) { D.xp -= need(); D.lv++; const nw = PAT.filter((q) => q.lv === D.lv); note(`평판 Lv${D.lv}! ${nw.length ? nw.map((q) => q.n).join(', ') + ' 님이 소문 듣고 온대요' : '손님이 늘어나요'}`); S.chime(); }
  save();
}
export function tick(dt) {
  if (!dayOn) return; clock += dt;
  const act = vs.filter((v) => ready(v)), idle = !act.length && !busy(); speed = idle && vs.length ? 3 : 1; dt *= speed;
  if (queue.length && (arr -= dt) <= 0) { spawn(queue.shift()); arr = R(1.4, 2.6); }
  for (let i = vs.length - 1; i >= 0; i--) {
    const v = vs[i], at = walk(v, dt); if (v.st === 'me' && !busy()) v.st = 'ready';
    if (v.st === 'in' && at) { v.t += dt; if (v.t > .9) { v.st = 'bench'; seat(v, 'bench'); if (!busy()) S.tick(); } }
    else if (v.st === 'soak') { v.t -= dt; if (v.t <= 0) { toNext(v); note(`${pat(v.pid).n} 님, 마취 다 됐어요`); } }
    else if (v.st === 'pay' && at) { v.t += dt; if (v.t > .8) { const m = bonus(v); pay(v); if (!busy() && m.now) { S.coin(); coinsAt(v, m.now); } v.st = 'out'; v.tx = 392; v.ty = FL[0]; v.tp = 0; hudTop(); } }
    else if (v.st === 'out') { v.t += dt; if (v.t > 1.4) { v.bye = 1; v.al -= dt * 5; if (v.al <= 0) vs.splice(i, 1); } }
  }
  for (const n of nurses) {
    const at = walk(n, dt);
    if (!n.v) { const first = !D.tot && D.day === 1; const v = vs.find((o) => ready(o) && o !== held && mine(n, step(o)) && !(first && o.pid === 'park') && !vs.some((q) => q.nur === n && q !== o)); if (v) { n.v = v; v.nur = n; v.st = 'nurse'; v.t = 0; seat(v, OP[step(v)].room); n.t = 0; goTo(n, v.room, v.slot); const r = RM[v.room].r; n.tx = cl(n.tx + (n.job === 'm' ? -62 : 58), r[0] + 26, r[2] - 26); n.ty = FL[n.tf] + 4; n.tp = 0; } }
    else { const v = n.v; if (v.st !== 'nurse') { n.v = null; v.nur = null; } else if (at && v.f === v.tf && Math.abs(v.x - v.tx) < 3) { v.t += dt; if (v.t > WORK) { const o = step(v); n.v = null; v.nur = null; if (OP[o].desk) { K.auto(o, v); if (o === 'sell') takeMoney(v, 1); } note(`${pat(v.pid).n} 님 ${OP[o].n} 끝났어요`); advance(v); hudTop(); } } }
  }
  if (!queue.length && !vs.length && !busy() && $('done').hidden) endDay();
  btn();
}
function endDay() {
  const ru = today(), old = D.bd || 0; D.bd = Math.max(old, ru.s); dayOn = false; D.day++; D.q = null; save(); const r = D.ret.filter((q) => q.day <= D.day);
  sheet('오늘 진료 끝', `<div class="sum"><div><small>손님</small><b>${seen}명</b></div><div><small>번 돈</small><b><i class="coin"></i>${won(earned)}</b></div></div>${ru.s ? `<div class="sum"><div class="${old && ru.s > old ? 'nw' : ''}"><small>오늘 점수${old && ru.s > old ? ' · 새 기록!' : ''}</small><b>${won(ru.s)}</b></div><div><small>오늘 별</small><b class="sy">${svg('star5')}${ru.st}</b></div></div>` : ''}<div id="box"></div>${r.length ? `<p class="memo">내일 예약: <b>${r.map((q) => `${pat(q.pid).n} (${why(q)})`).join(', ')}</b></p>` : ''}${shopLine()}<button class="pri wide" id="nd">내일 문 열기</button>`, true); paintBox(); $('nd').onclick = () => { S.tick(); closeSheet(); later('다음 날', openDay); };
  S.chime(); hudTop();
}
/* 별 상자: 별을 모으면 열리고 새 카드가 나옴. 카드를 다 모으면 돈 */
function paintBox() {
  const b = $('box'); if (!b) return; const n = C.boxNeed(D.bx || 0), h = D.sx || 0, ok = h >= n; b.className = ok ? 'bx can' : 'bx';
  b.innerHTML = `<i>${svg('gift')}</i><span><b>별 상자</b><div class="mbar"><i style="transform:scaleX(${Math.min(1, h / n)})"></i></div></span>${ok ? '<button class="pri" id="bo">열기</button>' : `<em>${h}/${n}</em>`}`;
  if (ok) $('bo').onclick = () => { if ((D.sx || 0) < n) return; D.sx -= n; D.bx = (D.bx || 0) + 1; const k = C.nextCard(D.cu || 0), m = k ? 0 : 400 + D.lv * 200; if (k) D.cu = (D.cu || 0) + 1; D.coin += m; save(); S.king(); S.buzz([40, 30, 80]); hudTop(); b.className = 'bx op'; b.innerHTML = k ? `<p>새 카드!</p>${C.face(k, 1, 'disabled')}` : `<p><i class="coin"></i>${won(m)}</p>`; setTimeout(() => { if (b.isConnected && (D.sx || 0) >= C.boxNeed(D.bx)) paintBox(); }, 1900); };
}
const why = (q) => q.crs ? `${OP[q.cs[q.cs.length - 1]].n} ${q.crs}회차` : q.chk ? '경과 확인' : '테이프 떼기';
const shopLine = () => { const k = Object.keys(EQ).find((q) => !elv(q)); if (!k) return ''; const e = EQ[k], ok = D.coin >= e.price; return `<button class="eq ${ok ? 'can' : ''}" data-buy="${k}">${thumb(e)}<span><b>${e.n}</b><small>${ok ? '지금 들일 수 있어요' : `${won(e.price - D.coin)} 더 모으면 돼요`}</small></span><em><i class="coin"></i>${won(e.price)}</em></button>`; };
export function later(s, f) { const l = $('later'); l.firstChild.textContent = s; l.classList.add('on'); S.whoosh(); setTimeout(() => { f(); l.classList.remove('on'); }, 900); }

/* ── 시술 잇기 ── */
/* 결과 화면에 떠 있는 손님. 그동안 직원이 데려가면 '이어서' 단추가 가리킬 단계가 없어짐 */
let held = null;
export function begin(v, chain) {
  if (busy() && !chain && $('done').hidden) return;
  held = null; if (!OP[step(v)]) return back();
  if (v.nur) { v.nur.v = null; v.nur = null; } if (v.st === 'bench') seat(v, OP[step(v)].room); v.st = 'me'; closeSheet(); show(false); planBar(v);
  const o = step(v), ru = today();
  /* 큰 시술 앞에서 카드 한 장(맨 처음 손님은 바로 시술) */
  if (!window.__sim && EQ[o] && !v.first && !v.q.ck?.[o]) return C.pick({ op: o, name: OP[o].n, have: ru.c, open: D.cu || 0, rr: ru.rr, vip: v.q.vip, end: (k, u) => { ru.rr -= u; if (k) ru.c.push(k); (v.q.ck = v.q.ck || {})[o] = 1; save(); begin(v, true); } });
  const c = { v, cards: ru.c.slice(), vip: v.q.vip, p: pat(v.pid), start: chain ? null : () => S.tick(), fail: () => { v.st = 'ready'; back(); note('그림을 못 불러왔어요. 한 번 더 눌러 주세요'); }, end: (msg, cmp, g) => done(v, msg, cmp, g) };
  if (OP[o].desk) { opStop(); const e = EQ[v.cs[v.cs.length - 1]]; planBar(v); K.run(o, { ...c, packs: v.packs, course: v.ret || v.chk || TAPE(v.cs) && v.crs ? null : { i: v.crs || 1, n: (v.crs || 1) >= e.cnt ? 1 : e.cnt }, paid: () => takeMoney(v), end: (m) => { if (o === 'sell') takeMoney(v); c.end(m, false); } }); }
  else run(o, { ...c, lv: elv(o) || Math.min(3, D.nurse), dial: D.dl[v.pid]?.[o], keep: (k, n) => { (D.dl[v.pid] = D.dl[v.pid] || {})[k] = n; save(); } });
}
const planBar = (v) => { $('pl').innerHTML = v.plan.map((o, i) => `<li class="${i < v.i ? 'ok' : i === v.i ? 'on' : ''}" title="${OP[o].n}">${svg(OP[o].ic)}</li>`).join(''); };
const grade = (g) => g ? `<p class="gr"><span>${['', '차근차근', '좋은 손끝', '완벽한 손끝'][g]}</span>${[1, 2, 3].map((i) => `<i class="${i <= g ? 'on' : ''}">${svg('star')}</i>`).join('')}</p>` : '';
/* 피지 제거 기록: 왕피지 길이 · 최대 연쇄. 새 기록이면 표시 */
function record(v, o) {
  const j = v.joy; if (j && j.op === o) { const a = D.rec = D.rec || {}, r = a[o] = a[o] || {}, one = (k, n, t, u) => { const had = !!r[k], nw = n > (r[k] || 0); if (nw) r[k] = n; return `<div class="${nw && had ? 'nw' : ''}"><small>${t}${nw && had ? ' 새 기록!' : ''}</small><b>${n}${u}</b>${!nw ? `<em>최고 ${r[k]}${u}</em>` : ''}</div>`; }, h = `<div class="sum rec">${one('v', j.v, j.n, j.u)}${one('cb', j.cb, '이어서', '콤보')}</div>`; v.joy = null; save(); return h; }
  if (o !== 'black' || !v.king) return ''; const r = D.rec = D.rec || {}, one = (k, n, t) => { const nw = n > (r[k] || 0), had = !!r[k], f = (q) => k === 'mm' ? q.toFixed(1) + 'mm' : q + '연쇄'; if (nw) r[k] = n; return `<div class="${nw && had ? 'nw' : ''}"><small>${t}${nw && had ? ' 새 기록!' : ''}</small><b>${f(n)}</b>${!nw ? `<em>최고 ${f(r[k])}</em>` : ''}</div>`; }; const h = `<div class="sum rec">${one('mm', v.king, '왕피지')}${one('ch', v.ch || 0, '한 번에')}</div>`; save(); return h; }
/* 시술 점수를 오늘 기록에 더하고 별 줄을 만듦 */
function scored(v, o) {
  const r = v.scr; v.scr = null; if (!r || r.op !== o) return ''; const ru = today(), b = D.bs = D.bs || {}, was = b[o] || 0; b[o] = Math.max(was, r.s); ru.s += r.s; ru.st += r.st; D.sx = (D.sx || 0) + r.st; v.q.sv = (v.q.sv || 0) + r.st * (1 + .5 * ru.c.filter((k) => k === 'tip').length) * (v.q.vip ? 2 : 1); v.q.gd = (v.q.gd || 0) + r.gd; return C.starRow(r, was);
}
function done(v, msg, cmp, g) {
  const step0 = step(v), sr = scored(v, step0);
  v.hand++; advance(v); save(); const nx = v.plan[v.i];
  if (v.st === 'soak') { compare(false); return void setTimeout(() => { back(); note(`${pat(v.pid).n} 님은 마취 중. 다른 손님 먼저 볼까요?`); }, 250); }
  if (nx && !cmp && OP[nx].doc) return void begin(v, true);
  compare(cmp); $('cmp').hidden = !cmp; $('dt').textContent = msg; $('rc').innerHTML = (sr || grade(g)) + record(v, step0);
  held = nx ? v : null;
  if (nx) { btns(OP[nx].doc ? '의원 보기' : OP[nx].m ? '실장에게' : '간호사에게', () => { back(); }, '이어서 ' + OP[nx].n, () => begin(v, true)); if (!cmp && nx) { /* 간단한 단계는 바로 고르게 */ } }
  else { const m = bonus(v); $('rc').innerHTML = `<dl><dt>만족도</dt><dd class="hts">${K.hearts(v.sat)}</dd><dt>시술비${m.pre ? ' (결제 완료)' : ''}</dt><dd>${won(m.b)}</dd>${m.c ? `<dt>홈케어</dt><dd>+${won(m.c)}</dd>` : ''}${m.t ? `<dt>만족 보너스</dt><dd>+${won(m.t)}</dd>` : ''}${m.z ? `<dt>별 보너스${v.q.vip ? ' (VIP 2배)' : ''}</dt><dd>+${won(m.z)}</dd>` : ''}${m.g ? `<dt>황금 알 ${v.q.gd}개</dt><dd>+${won(m.g)}</dd>` : ''}${m.h ? `<dt>직접 챙김</dt><dd>+${won(m.h)}</dd>` : ''}${m.r ? `<dt>단골</dt><dd>+${won(m.r)}</dd>` : ''}<dt class="t">모두</dt><dd class="t"><i class="coin"></i>${won(m.sum)}</dd></dl>`; const o = pick(); const p = pat(v.pid); $('dt').textContent = '“' + p.s[3] + '”'; btns('의원 보기', back, o ? '다음 손님 ' + pat(o.pid).n : '의원으로', () => o && ready(o) ? begin(o) : back()); S.coin(); }
  $('done').hidden = false;
}
function btns(a, fa, b, fb) { $('again').textContent = a; $('again').onclick = () => { S.tick(); fa(); }; $('next').textContent = b; $('next').onclick = () => { S.tick(); fb(); }; }
export function back() { held = null; stop(); show(true); hudTop(); btn(true); }
const show = (on) => { for (const k of ['top', 'bot']) $(k).hidden = !on; if (!on) $('nt').classList.remove('on'); };
$('home').onclick = () => { S.tick(); const v = vs.find((q) => q.st === 'me'); if (v) { v.st = 'ready'; if (step(v) === 'sell' && v.q.paid) advance(v); } back(); if (demo) { demo = null; tab('eq'); } };
let demo = null;
const TRY = { therma: 'punk', ult: 'gran', rej: 'ghost', aqua: 'statue', btx: 'elder', pico: 'diver', pot: 'astro', hair: 'taxi', peel: 'punk', inm: 'wres', carbon: 'spy', mole: 'bride' };
/* 체험: 누를 때마다 다른 증상 · 다른 심한 정도 */
const tn = {};
function tryOut(k, ci) { demo = k; const ts = Object.keys(CASE[k]), j = ci ?? (tn[k] = (tn[k] ?? -1) + 1), ca = { [k]: { t: ts[j % ts.length], s: 1 + (j + (j / ts.length | 0)) % 3 } }; closeSheet(); show(false); const v = { pid: TRY[k] || 'park', cs: [k], plan: [k], i: 0, sp: {}, ca }; planBar(v); run(k, { v, p: pat(v.pid), lv: Math.max(1, elv(k)), start: () => S.tick(), fail: back, end: (msg, cmp, g) => { compare(cmp); const r = v.scr; $('cmp').hidden = !cmp; $('dt').textContent = msg; $('rc').innerHTML = r ? C.starRow(r, 0) : grade(g); btns('다른 증상', () => tryOut(k), '장비로 돌아가기', () => { demo = null; back(); tab('eq'); }); $('done').hidden = false; } }); }

/* ── 아래 단추 ── */
const pick = () => vs.find((v) => ready(v) && OP[step(v)].doc) || vs.find((v) => ready(v) && !v.nur);
let bs = ''; function btn(f) {
  const v = pick(), k = !dayOn ? 'off' : v ? v.id + step(v) : 'wait'; if (k === bs && !f) return; bs = k; const b = $('go'), [t, m] = b.children;
  b.disabled = !v; if (v) { t.textContent = (OP[step(v)].doc ? '' : '직접 ') + OP[step(v)].n + ' 시작'; m.textContent = `${v.q.vip ? 'VIP ' : ''}${pat(v.pid).n} · ${v.ret ? '열흘 만에 재진' : v.chk ? '경과 확인' : v.crs ? OP[v.cs[0]].n + ' ' + v.crs + '회차' : v.cs.map((c) => { const q = cinfo(v, c); return q.n + (q.s > 2 ? ' 심함' : ''); }).join(', ')}`; } else { t.textContent = '준비하는 중'; m.textContent = '직원들이 손님을 챙기고 있어요'; }
}
$('go').onclick = () => { S.wake(); S.tick(); const v = pick(); if (v) begin(v); };
let ntT = 0; export function note(s) { if (busy()) return; const n = $('nt'); n.lastElementChild.textContent = s; n.classList.add('on'); clearTimeout(ntT); ntT = setTimeout(() => n.classList.remove('on'), 2600); }
export function hudTop() { $('won').textContent = won(D.coin); $('rl').textContent = '평판 Lv' + D.lv; $('rp').textContent = Math.floor(D.xp / need() * 100) + '%'; $('ri').style.transform = `scaleX(${D.xp / need()})`; $('day').textContent = D.day + '일째'; const up = Object.keys(EQ).some((k) => D.coin >= cost(k)); $('tabs').querySelector('[data-t=eq]')?.classList.toggle('dot', up); }

/* ── 아래 메뉴 ── */
const TABS = [['home', '의원', 'home'], ['pt', '단골', 'user'], ['eq', '장비', 'tool'], ['bk', '도감', 'book']];
$('tabs').innerHTML = TABS.map(([k, n, i]) => `<button data-t="${k}" class="${k === 'home' ? 'on' : ''}">${svg(i)}<span>${n}</span></button>`).join('');
$('tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.wake(); S.tick(); tab(b.dataset.t); };
function tab(t) { for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.t === t); if (t === 'home') return closeSheet(1); ({ pt: shPt, eq: shEq, bk: shBk })[t](); }
let lock = false; function sheet(h, html, lk) { lock = !!lk; $('sh').firstChild.textContent = h; $('sx').hidden = lock; $('sc').innerHTML = html; $('sheet').hidden = false; $('sheet').classList.toggle('lk', lock); }
function closeSheet(k) { if (lock && k) return; lock = false; $('sheet').hidden = true; for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.t === 'home'); }
$('sx').onclick = () => { S.tick(); closeSheet(1); if (!dayOn && !D.q) endAgain(); };
const endAgain = () => { later('다음 날', openDay); };
const thumb = (e) => `<i class="th" style="background-image:url(${e.im}.webp)"></i>`;
const cost = (k) => { const l = elv(k); return !l ? EQ[k].price : l >= 5 ? Infinity : Math.round((400 + EQ[k].price * .45) * l / 100) * 100; };
const mcost = () => [0, 5000][D.mana] || Infinity, ncost = () => [0, 1500, 7000][D.nurse] || Infinity;
function shEq() {
  sheet('장비', Object.keys(EQ).map((k) => { const e = EQ[k], l = elv(k), c = cost(k), ok = D.coin >= c; return `<div class="eq">${thumb(e)}<span><b>${e.n}${l ? ` <u>Lv${l}</u>` : ''}</b><small>${l ? `진료비 ${won(e.fee * (1 + .15 * (l - 1)))}<br>넓이 ${100 + (l - 1) * 12}%` : e.d}</small></span><button data-try="${k}">체험</button><button data-buy="${k}" class="${ok ? 'pri' : ''}" ${ok ? '' : 'disabled'}>${c === Infinity ? '최고' : `<small>${l ? '강화' : '구입'}</small><i class="coin"></i>${won(c)}`}</button></div>`; }).join('') + `<div class="eq"><i class="th nu"></i><span><b>간호사 <u>${D.nurse}명</u></b><small>세안 · 마취 · 팩 · LED 담당</small></span><button data-nurse class="${D.coin >= ncost() ? 'pri' : ''}" ${D.coin >= ncost() ? '' : 'disabled'}>${ncost() === Infinity ? '최고' : `<small>채용</small><i class="coin"></i>${won(ncost())}`}</button></div><div class="eq"><i class="th ma"></i><span><b>상담실장 <u>${D.mana}명</u></b><small>추천 · 결제 · 예약 담당</small></span><button data-mana class="${D.coin >= mcost() ? 'pri' : ''}" ${D.coin >= mcost() ? '' : 'disabled'}>${mcost() === Infinity ? '최고' : `<small>채용</small><i class="coin"></i>${won(mcost())}`}</button></div>`);
}
$('sheet').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.try) { S.wake(); return tryOut(b.dataset.try); }
  if (b.dataset.buy) { const k = b.dataset.buy, c = cost(k), wasDay = lock; if (D.coin < c) return; const nw = !elv(k); D.coin -= c; D.eq[k] = elv(k) + 1; save(); S.chime(); S.buzz([20, 30, 40]); hudTop(); if (wasDay) { b.outerHTML = `<p class="memo"><b>${EQ[k].n}</b> 들어왔어요. 내일 바로 찾는 손님이 와요</p>`; } else { shEq(); note(nw ? `${EQ[k].n} 들어왔어요!` : `${EQ[k].n} Lv${elv(k)}`); } }
  if ('nurse' in b.dataset) { const c = ncost(); if (D.coin < c) return; D.coin -= c; D.nurse++; hire(); save(); S.chime(); hudTop(); shEq(); note('새 간호사가 왔어요!'); }
  if ('mana' in b.dataset) { const c = mcost(); if (D.coin < c) return; D.coin -= c; D.mana++; hire(); save(); S.chime(); hudTop(); shEq(); note('새 상담실장이 왔어요!'); }
};
function shPt() {
  sheet('단골', PAT.map((p) => { const d = D.pt[p.id], n = d ? d.n : 0, r = D.ret.find((q) => q.pid === p.id); return p.lv > D.lv ? `<div class="pt lk"><i class="fc"></i><span><b>평판 Lv${p.lv}에 만나요</b></span></div>` : `<div class="pt"><i class="fc" style="background-image:url(${p.id}.jpg)"></i><span><b>${p.n}</b><small>${p.job}</small><small>${d ? d.h.slice(0, 2).map(([a, c, t]) => `${a}일째 ${t === 1 ? '테이프 뗌' : t === 2 ? '경과 확인' : c.split(',').map((q) => CON[q]).join(' · ')}`).join('<br>') : '아직 안 왔어요'}</small></span><em class="${n >= 3 ? 'reg' : ''}">${svg('heart')}${n}${r ? `<small>${r.crs ? r.crs + '회차' : '재진'} 예약</small>` : n >= 3 ? '<small>단골</small>' : ''}</em></div>`; }).join(''));
}
function shBk() {
  const T = { talk: '원장이 직접 보고 시술과 횟수를 정한다. 궁금한 건 이때 다 물어보는 게 좋다.', sell: '구성과 값을 듣고 동의서에 서명한 뒤 결제한다. 부작용 설명을 꼭 읽는다.', rx: '시술 뒤 증상에 맞춰 연고나 먹는 약을 받는다.', out: '집에서 바를 것과 다음 예약을 챙긴다.', led: '빛의 색에 따라 붉은기나 트러블을 가라앉히는 데 쓴다.', wash: '선크림과 먼지를 먼저 씻어야 약과 빛이 고르게 닿는다.', numb: '크림을 두껍게 바르고 랩으로 덮어 30분쯤 기다린다.', tape: '진물을 머금어 하얗게 부풀면 갈아 준다. 딱지는 손으로 뜯지 않는다.', pack: '고무처럼 굳는 팩이 열을 빼앗아 붉은기를 가라앉힌다.', cream: '시술한 피부는 볕에 약하다. 재생크림 다음엔 꼭 선크림.' };
  const card = (k, n, ic, t) => `<div class="bk ${D.op[k] ? '' : 'lk'}"><i>${svg(ic)}</i><span><b>${n}</b><small>${D.op[k] ? t : '해 보면 열려요'}</small></span>${D.op[k] ? `<em>${D.op[k]}번</em>` : ''}</div>`;
  sheet('도감', `<h3>손기술 카드</h3>${C.album(D.cu || 0)}<h3>시술</h3>` + Object.keys(EQ).map((k) => card(k, EQ[k].n, OP[k].ic, EQ[k].real)).join('') + Object.keys(T).map((k) => card(k, OP[k].n, OP[k].ic, T[k])).join('') + '<p class="memo">게임으로 꾸민 내용이에요. 실제 시술은 의사와 상담하세요.</p>');
}

/* ── 그리기 ── */
let s = .45, bx = 0, by = 0, tags = [], bubs = []; const PT = {}; const p2 = (k) => PT[k] || (PT[k] = new Path2D(IC[k]));
export function lay() { const t = $('top').offsetHeight || 70, b = $('bot').offsetHeight || 190; s = Math.min(V.W / 864 * 1.04, (V.H - t - b - 4) / 1372); bx = (V.W - 864 * s) / 2; by = V.H - b + 6 - 1430 * s; const g = (V.H - b - t - 1372 * s); if (g > 0) by -= g * .35; }
const X = (v) => bx + v * s, Y = (v) => by + v * s;
const AT3 = [[0, 0, 171, 232], [175, 0, 97, 213], [276, 0, 112, 198], [392, 0, 102, 231], [498, 0, 99, 232], [601, 0, 109, 213], [714, 0, 105, 232], [823, 0, 113, 232], [0, 238, 164, 228], [168, 238, 104, 209], [276, 238, 106, 195], [386, 238, 91, 225], [481, 238, 87, 217], [572, 238, 109, 200], [685, 238, 120, 214], [809, 238, 113, 217]];
const MD = [[0, 0, 99, 222], [105, 0, 87, 222]];
function doll(m, i) {
  const nw = i >= 40, ma = i >= 30 && !nw, im = nw ? IM.dolls3 : ma ? IM.dolls2 : IM.dolls, pose = m.pose, staff = ma || (i >= 12 && i < 16), a = nw ? AT3[i - 40 + (pose === 1 ? 8 : 0)] : ma ? MD[i - 30] : ATL[!staff && pose === 1 ? i + (i < 6 ? 6 : 4) : i], k = .52 * s * (staff ? 1 : 1), w = a[2] * k, h = a[3] * k, hop = Math.abs(Math.sin(m.wk)) * 7 * s; x.save(); x.globalAlpha = cl(m.al, 0, 1); x.translate(X(m.x), Y(m.y));
  if (pose < 2) { x.fillStyle = 'rgba(70,40,10,.22)'; x.beginPath(); x.ellipse(0, 0, w * .42, 5 * s, 0, 0, 7); x.fill(); x.translate(0, -hop); x.rotate(Math.sin(m.wk) * .07); x.drawImage(im, ...a, -w / 2, -h, w, h); }
  else { const d = pose === 3 ? -1 : 1; x.rotate(d * (Math.PI / 2 - .36)); /* 덩치 큰 손님은 침대에 맞춰 줄이고, 이불 폭은 모두 비슷하게 */ const br = 1 + Math.sin(clock * 2 + m.x) * .012, z = Math.min(1, 122 / a[2]), bw = Math.min(w * z * 1.12, 108 * k); x.scale(br * z, z); x.drawImage(im, ...a, -w / 2, -h / 2, w, h); x.scale(1 / z, 1 / z); const H = h * z; x.fillStyle = '#fdfaf3'; x.beginPath(); x.roundRect(-bw / 2, H * .02, bw, H * .46, [4 * s, 4 * s, 16 * s, 16 * s]); x.fill(); x.fillStyle = '#1746c9'; x.fillRect(-bw / 2, H * .02, bw, 6 * s); }
  x.restore();
}
function tag(r, t, o = {}) {
  x.font = `900 ${o.z || 13}px P,sans-serif`; const c = o.price, w = x.measureText(t).width + 20 + (c ? x.measureText(c).width + 22 : 0) + (o.up ? 24 : 0), h = 26, X0 = cl(o.mid ? X((r[0] + r[2]) / 2) - w / 2 : X(r[0]) + 5, 4, V.W - w - 4), Y0 = Y(r[1]) + (o.mid ? (r[3] - r[1]) * s * .5 - 13 : 5);
  x.fillStyle = 'rgba(18,36,94,.25)'; x.beginPath(); x.roundRect(X0, Y0 + 3, w, h, 10); x.fill(); x.fillStyle = o.dark ? '#12245e' : '#fff7e6'; x.beginPath(); x.roundRect(X0, Y0, w, h, 10); x.fill(); if (o.up || o.glow) { x.lineWidth = 2.5; x.strokeStyle = '#ffd63a'; x.stroke(); }
  x.fillStyle = o.dark ? '#fff' : '#12245e'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(t, X0 + 10, Y0 + h / 2 + 1); let q = X0 + 10 + x.measureText(t).width;
  if (c) { coin(q + 14, Y0 + h / 2, 7); x.fillStyle = '#ffd63a'; x.fillText(c, q + 24, Y0 + h / 2 + 1); } if (o.up) { x.fillStyle = '#ffd63a'; x.beginPath(); x.roundRect(q + 6, Y0 + 4, 20, 18, 6); x.fill(); x.fillStyle = '#12245e'; x.beginPath(); x.moveTo(q + 16, Y0 + 8); x.lineTo(q + 21, Y0 + 17); x.lineTo(q + 11, Y0 + 17); x.fill(); }
  x.textBaseline = 'alphabetic'; if (o.t) tags.push({ x: X0, y: Y0, w, h, t: o.t });
}
function coin(a, b, r) { x.fillStyle = '#c79200'; x.beginPath(); x.arc(a, b, r + 1.5, 0, 7); x.fill(); x.fillStyle = '#ffd63a'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
function bubble(v) {
  const o = step(v), doc = o && OP[o].doc && ready(v), wt = v.st === 'soak', nw = v.st === 'nurse', h = v.pose === 1 ? 92 : v.pose > 1 ? 62 : 116, a = X(v.x), b = Y(v.y - h) - 20 + (doc ? Math.sin(clock * 5) * 2.5 : 0), r = doc ? 18 : 15; if (!o || v.st === 'in' || v.al < .8) return;
  x.fillStyle = 'rgba(18,36,94,.25)'; x.beginPath(); x.arc(a, b + 3, r, 0, 7); x.fill(); x.fillStyle = doc ? '#1746c9' : '#fff7e6'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.beginPath(); x.moveTo(a - 6, b + r - 3); x.lineTo(a + 6, b + r - 3); x.lineTo(a, b + r + 6); x.fill();
  const pr = wt ? 1 - v.t / SOAK : nw ? v.t / WORK : 0; if (wt || nw) { x.lineWidth = 3.5; x.strokeStyle = '#d8def0'; x.beginPath(); x.arc(a, b, r - 2, 0, 7); x.stroke(); x.strokeStyle = wt ? '#ffb300' : '#1746c9'; x.beginPath(); x.arc(a, b, r - 2, -1.57, -1.57 + cl(pr, 0, 1) * 6.283); x.stroke(); }
  x.save(); const z = (doc ? 21 : 15) / 24; x.translate(a - 12 * z, b - 12 * z); x.scale(z, z); x.lineWidth = 2.6; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = doc ? '#fff' : '#12245e'; x.stroke(p2(wt ? 'jar' : OP[o].ic)); x.restore(); if (v.q.vip) { x.save(); x.translate(a - 13, b - r - 20); x.scale(1.08, 1.08); x.fillStyle = '#ffd63a'; x.strokeStyle = '#12245e'; x.lineWidth = 2.6; x.lineJoin = 'round'; x.fill(p2('crown')); x.stroke(p2('crown')); x.restore(); } bubs.push({ x: a, y: b, r: 26, v });
}
export function draw(dt) {
  const d = V.dpr; x.setTransform(d, 0, 0, d, 0, 0); x.fillStyle = '#f8e08f'; x.fillRect(0, 0, V.W, V.H); const w = 864 * s, h = 1536 * s; x.drawImage(IM.clinic, bx, by, w, h); if (bx > 1) for (const [a, b] of [[bx - 1, bx + 26], [bx + w + 1, bx + w - 26]]) { const g = x.createLinearGradient(a, 0, b, 0); g.addColorStop(0, '#f8e08f'); g.addColorStop(1, 'rgba(248,224,143,0)'); x.fillStyle = g; x.fillRect(Math.min(a, b), by, 27, h); } if (by > 0) { const g = x.createLinearGradient(0, by, 0, by + 30); g.addColorStop(0, '#f8e08f'); g.addColorStop(1, 'rgba(248,224,143,0)'); x.fillStyle = g; x.fillRect(0, by - 1, V.W, 31); }
  tags = []; bubs = []; const lk = (r) => !Object.keys(EQ).some((k) => EQ[k].room === r && elv(k));
  for (const r of ['las', 'lift']) if (lk(r)) { const q = RM[r].r; x.fillStyle = 'rgba(16,20,56,.58)'; x.fillRect(X(q[0]), Y(q[1]), (q[2] - q[0]) * s, (q[3] - q[1]) * s); }
  const all = [...vs.map((v) => [v, DI[v.pid]]), ...nurses.map((n) => [n, n.job === 'm' ? 30 + n.k % 2 : 12 + n.k % 3]), [DOC, 15]]; docMove(dt); all.sort((a, b) => (a[0].pose > 1 ? 0 : a[0].y) - (b[0].pose > 1 ? 0 : b[0].y)); for (const [m, i] of all) if (m.al > 0) doll(m, i);
  for (const r of ['ext', 'las', 'lift']) { const ks = Object.keys(EQ).filter((k) => EQ[k].room === r); if (lk(r)) { const c = EQ[ks[0]].price; tag(RM[r].r, RM[r].n, { dark: 1, mid: 1, price: won(c), t: 'eq', glow: D.coin >= c }); } else tag(RM[r].r, `${RM[r].n} Lv${ks.reduce((a, k) => a + elv(k), 0)}`, { t: 'eq', up: ks.some((k) => D.coin >= cost(k)) }); }
  for (const r of ['desk', 'wash', 'prep', 'rest']) tag(RM[r].r, RM[r].n); tag(RM.bench.r, `대기 ${vs.filter((v) => v.room === 'bench').length + queue.length}명`);
  for (const v of vs) bubble(v);
  for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.t += dt * 1.5; if (c.t >= 1) { coins.splice(i, 1); continue; } if (c.t < 0) continue; const e = c.t * c.t, a = X(c.x) * (1 - e) + 34 * e, b = Y(c.y) * (1 - e) + 34 * e - Math.sin(c.t * 3.14) * 60; coin(a, b, 8); }
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.t += dt * .7; if (f.t >= 1) { floats.splice(i, 1); continue; } x.globalAlpha = Math.min(1, (1 - f.t) * 3); x.font = '900 24px P,sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = '#12245e'; const b = Y(f.y) - f.t * 40; x.strokeText(f.s, X(f.x), b); x.fillStyle = '#ffd63a'; x.fillText(f.s, X(f.x), b); x.globalAlpha = 1; }
}
/* 원장: 다음에 볼 손님 곁에 가 있음 */
const DOC = mover(700, FL[1], 1); function docMove(dt) { const v = vs.find((q) => ready(q) && OP[step(q)].doc); if (v && v.room !== 'bench') { DOC.tf = RM[v.room].f; DOC.tx = cl(v.tx + 96, RM[v.room].r[0] + 30, RM[v.room].r[2] - 30); } DOC.ty = FL[DOC.tf] + 5; walk(DOC, dt); }
canvas.addEventListener('pointerup', (e) => {
  if (busy()) return; const b = canvas.getBoundingClientRect(), a = e.clientX - b.left, c = e.clientY - b.top; S.wake(); const t = tags.find((q) => a > q.x - 6 && a < q.x + q.w + 6 && c > q.y - 8 && c < q.y + q.h + 8);
  const near = vs.filter((v) => Math.min(Math.hypot(X(v.x) - a, Y(v.y - 50) - c), ...bubs.filter((q) => q.v === v).map((q) => Math.hypot(q.x - a, q.y - c))) < 34).sort((p, q) => ready(q) - ready(p))[0];
  if (near) { S.tick(); if (ready(near)) return begin(near); return note(near.st === 'soak' ? `마취가 스며드는 중이에요. ${Math.ceil(near.t)}초` : near.st === 'nurse' ? `${OP[step(near)].n} 중이에요` : `${pat(near.pid).n} 님`); } if (t) { S.tick(); tab(t.t); }
});
export const visits = vs;
export const state = () => ({ D: JSON.parse(JSON.stringify(D)), dayOn, vs: vs.map((v) => ({ id: v.id, pid: v.pid, st: v.st, step: step(v), i: v.i, f: v.f, x: v.x, y: v.y })), q: queue.length, sheet: !$('sheet').hidden && $('sh').firstChild.textContent, done: !$('done').hidden });
export const cheat = (o) => { Object.assign(D, o); save(); hudTop(); };
export { tryOut, tab, lock, EQ };
