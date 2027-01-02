/* 피지 말고 다른 시술 열세 가지의 놀이 규칙
   ① 이어서 잘하면 콤보 → 게이지가 차면 피버(넓게 · 빠르게 · 저절로 딱)
   ② 이어 터지는 방식은 시술마다 다름: 건드리면 펑 터지는 덩어리(숯 · 기미 · 털 · 각질 · 거품) / 옆으로 튕기고 번지기(ops.js 에서 later 로 부름)
   ③ 마지막 한 방: 모았다 쏘기(charge) · 연타(mash) · 쭉 당기기(pull) */
import * as S from './sfx.js?v=bdd0091d38';
import { drawHud } from './hud.js?v=bdd0091d38';
import { M } from './score.js?v=bdd0091d38';
const K = {
  spot: { g: 'charge', n: '왕잡티', u: 'mm', v: [14, 24], say: '어? 밑에 큰 게 숨어 있었네?', go: '꾹 모아서 쏘기', r: 74 },
  mole: { g: 'charge', n: '왕점', u: 'mm', v: [8, 15], say: '이 점은 언제부터 있었지?', go: '꾹 모아서 태우기', r: 58 },
  carbon: { g: 'charge', n: '숯 덩어리', u: '조각', v: [300, 900], i: 1, say: '숯이 뭉쳐 있어요!', go: '꾹 달궈서 터뜨리기', r: 78 },
  therma: { g: 'charge', n: '마지막 한 방', u: '도', v: [52, 65], say: '턱까지 뜨끈해요.', go: '꾹 열 모으기', r: 84 },
  inm: { g: 'charge', n: '왕지방', u: 'ml', v: [30, 80], i: 1, say: '아직 한 덩이 남았어요?', go: '꾹 빨아들이기', r: 92 },
  pico: { g: 'mash', n: '기미 덩이', u: 'mm', v: [16, 28], say: '이건 돌처럼 단단한데요?', go: '마구 두드려 깨기', r: 74 },
  rej: { g: 'mash', n: '왕물방울', u: 'ml', v: [2, 5], say: '볼이 물풍선 같아요!', go: '콕콕콕 부풀리기', r: 60 },
  pot: { g: 'mash', n: '왕흉터', u: 'mm', v: [9, 16], say: '이게 제일 오래된 흉터예요.', go: '마구 눌러 채우기', r: 76 },
  aqua: { g: 'mash', n: '왕마개', u: 'mm', v: [6, 13], say: '뭐가 꽉 막혔어요!', go: '마구 두드려 뚫기', r: 56 },
  hair: { g: 'pull', n: '왕털', u: 'cm', v: [8, 21], say: '한 가닥이 이상해요!', go: '잡고 쭈욱 당기기', r: 40 },
  peel: { g: 'pull', n: '왕각질', u: 'cm', v: [5, 12], say: '끝이 들떴어요!', go: '잡고 쭈욱 벗기기', r: 70 },
  btx: { g: 'pull', n: '왕주름', u: '겹', v: [5, 12], i: 1, say: '마지막 한 줄만요!', go: '위로 쭈욱 펴기', r: 80 },
  ult: { g: 'pull', n: '턱선', u: 'mm', v: [11, 24], say: '올라간다, 올라간다!', go: '위로 쭈욱 끌어올리기', r: 90 },
};
export function makeJoy(U) {
  const { x, R, cl, jolt, big, say, step, pan, txt, sc } = U, FEV = () => 4.6 + M.fevt * 1.5, WIN = () => 3.4 + M.win * 1.5, GATE = [.36, .72];
  let op = '', on = false, sv = 1, cb = 0, ct = 0, cbT = 0, fv = 0, ft = 0, fn = 0, t = 0, stop = 0, slow = 0, white = 0, sk = 0, best = 0, chN = 0, chT = 0, boms = [], bph = '', lat = [], beams = [], B = null, done = false, after = null, told = 0, hid = 0, gu = 0, au = 0, go = 0; const G = [];
  const reset = () => { on = done = false; op = bph = ''; cb = ct = cbT = fv = ft = fn = stop = slow = white = sk = best = chN = chT = told = hid = 0; boms = []; lat = []; beams = []; B = after = null; G.length = 0; };
  const init = (o, s) => { reset(); if (!K[o]) return; op = o; sv = s; on = true; cb = M.start * 25; gu = M.guard; au = cb / 60 | 0; go = 0; };
  const round = () => { fn = 0; fv = ft = 0; boms = []; };
  const bits = (X, Y, n, v, cs, z = 1) => { for (let i = 0; i < n && G.length < 150; i++) { const a = R(0, 6.28), s = R(.3, 1) * v; G.push({ x: X + Math.cos(a) * 20 * z, y: Y + Math.sin(a) * 20 * z, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .35, r: R(5, 13) * z, a: R(0, 6), w: R(-9, 9), life: 1, c: cs[Math.random() * cs.length | 0], k: R(.55, 1), s: R(0, 9) }); } };
  /* w = 게이지에 보태는 양(1 이면 꽉 참) · n = 콤보 수 */
  function hit(X, Y, w, n = 1, quiet) { if (!on || B) return; cb += n; ct = WIN(); sc.add(X, Y, w, cb, ft > 0); if (M.auto && (cb / 60 | 0) > au) { au = cb / 60 | 0; if (!ft) { fn = Math.max(0, fn - 1); fv = 1; } } if (!quiet || cb % 4 === 0) { cbT = 1; S.burst(cb >> (quiet ? 2 : 0), pan(X), ft > 0); } if (cb > best) best = cb; if (!ft) fv = Math.min(1, fv + w * (1 + M.fevg * .35) / (1 + fn * .7)); }
  const warm = (w, q) => { if (!on || B) return; if (!q) sc.raw(w); if (!ft) fv = Math.min(1, fv + w * (1 + M.fevg * .35) / (1 + fn * .7)); };
  /* 딱 맞춘 수. 이어질수록 옆으로 더 번짐 */
  function perf(ok, X, Y) { if (!on) return; if (!ok) { sk = 0; return; } sk++; sc.perf(); cb += M.perf * 5; if (sk > 1 && !ft) { txt(`딱딱 ${sk}연속!`, X, Y - 138, 34); S.ding(sk); U.punch(.012 + Math.min(.03, sk * .004), X, Y); } }
  function fever() { ft = FEV(); fn++; fv = 1; big('피버!'); S.fever(); S.buzz([30, 30, 60]); white = .5; say(['으아, 다 나온다!', '오오, 손이 안 보여요!', '원장님 날아다녀요!'][Math.random() * 3 | 0]); U.fever(); }
  const later = (d, f, a, b) => { lat.push({ t: d, f, a, b }); };
  const beam = (a, b, c = '#fff3a8') => { beams.push({ a, b, c, l: 1 }); };
  /* 이어 터진 수: 잠깐 끊기면 몇 연쇄인지 크게 알림 */
  const link = (X, Y) => { chN++; chT = .34; hid = [X, Y]; };
  const linkEnd = () => { const n = chN; chN = 0; if (n < 2) return; big(`${n}연쇄!`); S.chain(n * 2); S.buzz([24, 16, 40]); if (n > 2) { stop = .06; white = Math.min(.5, n / 14); U.punch(.03 + n * .006, hid[0], hid[1]); } };
  /* ── 펑 덩어리 ── */
  function place(ph, l) { boms = on ? l.map(([X, Y]) => ({ x: X, y: Y, r: R(25, 32), s: R(0, 9), st: 0, t: 0 })) : []; bph = ph; }
  function light(b, d) { if (b.st) return; b.st = 1; b.t = d; if (!d) S.stick(pan(b.x)); told = 2; }
  function touch(ph, a, b) { if (bph !== ph) return; for (const q of boms) if (!q.st) { const dx = b[0] - a[0], dy = b[1] - a[1], u = cl(((q.x - a[0]) * dx + (q.y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(a[0] + dx * u - q.x, a[1] + dy * u - q.y) < 56) light(q, .1); } }
  const CS = { carbon: ['#25252d', '#3b3b46', '#ff9a3a', '#ffd63a'], pico: ['#7a4a2c', '#9a6440', '#c58e5f', '#ffe3a8'], hair: ['#2a2226', '#40343a', '#5a4a50'], aqua: ['#fff6e0', '#e9d6a4', '#c9ecf8', '#8d7448'], peel: ['#ffffff', '#dff1ff', '#f6e8ff'], spot: ['#6b4026', '#8c5a38', '#b07a4e', '#ffe08a'], mole: ['#3a221a', '#5b3a2c', '#1d1917', '#ff9a3a'], rej: ['#c9ecf8', '#eafaff', '#8fd8f2'], pot: ['#ffd9c0', '#ffb59a', '#fff3a8'], therma: ['#ffd63a', '#ff9a3a', '#fff3c8'], inm: ['#ffe9a8', '#ffd977', '#fff6d6'], btx: ['#fff3a8', '#ffffff', '#bfe3ff'], ult: ['#ffd63a', '#fff3a8', '#8fb4ff'] };
  function pop(b) { b.st = 2; link(b.x, b.y); hit(b.x, b.y, .09, 3); bits(b.x, b.y, 16, 760, CS[op]); U.flash(b.x, b.y, 170); U.part({ t: 'ring', x: b.x, y: b.y, r: 130, k: 2.6, vx: 0, vy: 0 }); jolt(b.x, b.y, 170, 34); S.crack(chN); S.buzz(24); U.punch(.02 + chN * .008, b.x, b.y); U.blast(b.x, b.y); for (const q of boms) if (!q.st && Math.hypot(q.x - b.x, q.y - b.y) < 235 * (1 + M.link * .3)) { light(q, .13); beam([b.x, b.y], [q.x, q.y], '#ffb24a'); } }
  /* ── 마지막 한 방 ── */
  const wants = () => on && !done;
  function finale(f) {
    done = true; after = f; boms = []; lat = []; ft = fv = 0; if (chN) linkEnd(); const k = K[op], [X, Y] = U.spot(op); U.phase('king');
    B = { k, x: X, y: Y, r: k.r, in: 0, p: 0, hp: 0, n: 0, need: k.g === 'charge' ? 1 + Math.min(2, sv) : 1, q: 1, seed: R(0, 9), down: 0, end: 0, e: 0, g: 0, hold: 0, grab: null, tn: 0, rec: 0, ok: 0, mm: 0 };
    S.hush(); S.boss(); S.buzz([60, 40, 90]); big(k.n + '!'); say(k.say); step(k.go); U.bar(0); U.cam(op === 'ult' ? 1.12 : 1.45, X, Y); jolt(X, Y, 150, 30); stop = .05;
  }
  const zone = () => [.66 + B.n * .03, .90];
  function down(a, raw) { if (!B || B.end || B.in < .6) return; const k = B.k.g; if (k === 'mash') return tap(); B.down = 1; if (k === 'pull') { B.grab = [raw[0], raw[1]]; B.e0 = B.e; S.stick(0); S.buzz(12); } else S.tick(); }
  function up() { if (!B) return; B.down = 0; B.tn = 0; S.hush(); if (B.end || B.k.g !== 'charge' || !B.p) { B.grab = null; return; } const [a, b] = zone(); if (B.p < a) { if (B.p > .15) txt('조금 더 모아요', B.x, B.y - B.r - 60, 30); B.p *= .35; return; } strike(B.p <= b); }
  /* 모은 것을 쏨: 칸에 맞으면 크게 갈라짐 */
  function strike(ok) { U.clear(); B.p = 0; B.n++; B.ok += ok; U.skill(ok ? 1 : 0); B.rec = 1; const w = B.n / B.need; U.bar(w); S.crack(B.n + 1); S.zap(B.n, 0, true); S.buzz([40, 20, 30]); U.flash(B.x, B.y, 210); jolt(B.x, B.y, 200, 40); bits(B.x, B.y, ok ? 18 : 8, 820, CS[op]); U.punch(.06, B.x, B.y); stop = .07; white = Math.max(white, .25); if (B.n >= B.need) return boom(); big(ok ? ['쩍!', '쩌적!'][B.n - 1] || '쩍!' : '살짝 넘쳤다!'); }
  function tap() { B.n++; B.hp = Math.min(1, B.hp + 1 / (9 + sv * 3)); B.rec = 1; U.bar(B.hp); S.burst(B.n, 0, true); if (B.n % 3 === 0) S.crackle(30, 0); S.buzz(14); jolt(B.x, B.y, 150, op === 'rej' ? 24 : 30); U.punch(.014 + B.hp * .012, B.x, B.y); U.flash(B.x + R(-30, 30), B.y + R(-30, 30), 70); bits(B.x, B.y, 3, 520, CS[op], .7); if (B.hp >= 1) { B.ok = 1; boom(); } else if (B.n === 5) say({ rej: '터질 것 같아요!', pot: '차오른다, 차오른다!', aqua: '나온다, 나온다!' }[op] || '금 간다, 금 간다!'); }
  function boom() {
    U.clear();
    const k = B.k, q = k.g === 'pull' ? 1 : k.g === 'mash' ? cl(1.5 - B.t0 / 6, .3, 1) : B.ok / B.need, v = k.v[0] + (k.v[1] - k.v[0]) * (q * .55 + (sv - 1) * .12 + R(0, .2)); B.mm = k.i ? Math.round(v) : +v.toFixed(1); B.end = .0001; B.grab = null; B.down = 0; S.hush(); S.king(); S.buzz([80, 30, 40, 30, 120]); stop = .13; slow = 1.0; white = .95; U.bar(1);
    U.flash(B.x, B.y, 280); bits(B.x, B.y, 60, 1250, CS[op], 1.5); U.sparks(B.x, B.y, 28, '#fff3a8'); jolt(B.x, B.y, 240, 44); U.punch(.12, B.x, B.y); for (let i = 0; i < 3; i++) U.part({ t: 'ring', x: B.x, y: B.y, r: 90 + i * 80, k: 1.8 - i * .3, vx: 0, vy: 0 }); U.glow(B.x, B.y); sc.boss(.55 + .45 * q, B.x, B.y); U.king({ op, n: k.n, v: B.mm, u: k.u, cb: best });
  }
  function kingTick(dt, p, a, raw) {
    if (!B) return; B.in = Math.min(1, B.in + dt * 1.8); B.rec = Math.max(0, B.rec - dt * 6);
    if (B.end) { const o = B.end; B.end += dt; if (o < .3 && B.end >= .3) { big(`${B.mm}${B.k.u}!`); S.chain(18); say({ hair: '그게 제 턱에 있었다고요?!', peel: '허물 벗은 것 같아요!', rej: '볼에서 광이 나요!', ult: '턱선이 생겼어요!', btx: '이마가 거울 같아요!', inm: '턱이 사라졌어요!' }[op] || '와, 속이 다 시원해요!'); } if (o < .8 && B.end >= .8) U.cam(1, B.x, B.y); if (B.end > 1.55) { const f = after; B = after = null; on = false; f(); } return; }
    B.t0 = (B.t0 || 0) + dt; const k = B.k.g;
    if (k === 'charge') { if (B.down && p) { const z = zone(), o = B.p; B.p += dt * (.62 + sv * .08 + B.n * .1); jolt(B.x, B.y, 140, -10 - B.p * 22 + Math.sin(t * 60) * 3 * B.p); S.loop('hum', .05 + B.p * .09, 120 + B.p * 620); S.loop('sizzle', B.p * .06); if (o < z[0] && B.p >= z[0]) { S.ding(3); S.buzz(14); txt('지금 떼기!', B.x, B.y - B.r - 66, 36); } if (B.p > 1.08) { B.down = 0; p.dead = 1; S.hush(); strike(false); } } else B.p = Math.max(0, B.p - dt * .5); return; }
    if (k === 'mash') { /* 6초가 지나면 안 줄어듦: 천천히 두드려도 꼭 끝남 */ if (B.t0 < 6) B.hp = Math.max(0, B.hp - dt * .05); return; }
    if (!B.grab || !p || p.dead) { B.tn *= Math.exp(-dt * 9); return; }
    /* 쭉 당기기: 두 번 걸렸다가 버티면 뚝 풀림 */
    const len = 230, pl = Math.max(0, B.grab[1] - raw[1], Math.hypot(raw[0] - B.grab[0], raw[1] - B.grab[1]) * (op === 'hair' || op === 'peel' ? 1 : 0)), w = (B.e0 || 0) + pl * 1.25 / len, at = B.g < 2 ? GATE[B.g] : 1, o = B.e; B.tn = cl((w - B.e) * 1.6, 0, 1);
    if (B.e < at) { B.e = Math.min(at, Math.max(B.e, Math.min(w, B.e + dt * 1.9))); if ((B.e * 20 | 0) > (o * 20 | 0)) { S.tear(.4 + B.g * .25, 0); S.buzz(7); } S.loop('peel', B.e > o ? .16 : .02, 380 + B.e * 420); U.prog(B.e, dt); U.bar(B.e); jolt(B.x, B.y, 170, -14 - B.e * 16); if (B.e >= 1) return boom(); if (B.e < at) return; S.stick(0); S.buzz(20); B.hold = 0; if (!B.g) txt('걸렸다! 더 당겨요', B.x, B.y + 120, 32); }
    if (w > at + .04) { B.hold += dt * (.7 + B.tn); jolt(B.x, B.y, 170, -18 - B.tn * 20 + Math.sin(t * 60) * 4); S.loop('hum', .06 + B.tn * .06, 140 + B.hold * 420); S.loop('peel', .06, 500 + B.hold * 500); if (Math.random() < .3) S.crackle(10, 0); if (B.hold > .42 + sv * .1) { B.g++; B.hold = 0; B.e0 = B.e; B.grab = [raw[0], raw[1]]; B.rec = 1; stop = .07; U.skill(1); S.crack(B.g + 1); S.buzz([40, 20, 30]); U.punch(.05, B.x, B.y); U.flash(B.x, B.y, 140); bits(B.x, B.y, 12, 640, CS[op]); big(['', '뚝!', '거의 다!'][B.g]); } }
  }
  /* 한 걸음. act 는 지금이 손기술 단계인지 */
  function tick(dt, ph, act, p, a, last) {
    if (!on && !G.length) return; t += dt; cbT = Math.max(0, cbT - dt * 5); white = Math.max(0, white - dt * 2.6);
    for (let i = G.length - 1; i >= 0; i--) { const g = G[i]; g.vy += 1700 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.a += g.w * dt; g.life -= dt * g.k; if (g.life <= 0) G.splice(i, 1); }
    for (let i = beams.length - 1; i >= 0; i--) if ((beams[i].l -= dt * 4) <= 0) beams.splice(i, 1);
    if (!on || B) return; if (chT > 0 && (chT -= dt) <= 0) linkEnd();
    const r = lat.filter((o) => (o.t -= dt) <= 0); if (r.length) { lat = lat.filter((o) => o.t > 0); for (const o of r) if (o.f() !== false && o.a) { beam(o.a, o.b); link(o.b[0], o.b[1]); } }
    if (boms.length && bph === ph) { if (p) touch(ph, last, a); for (const b of boms) if (b.st === 1 && (b.t -= dt) <= 0) pop(b); boms = boms.filter((b) => b.st < 2); if (!told && boms[0]) { told = 1; txt('건드리면 펑!', boms[0].x, boms[0].y - 60, 34); } }
    if (!act) { if (ft) ft = fv = 0; return; } if (!go) { go = 1; if (M.ready) fv = 1; }
    if (ft > 0) { ft -= dt; fv = Math.max(0, ft / FEV()); ct = WIN(); if (p) { jolt(a[0], a[1], 120, -12 + Math.sin(t * 50) * 4); S.loop('hum', .05, 220 + (cb % 60) * 4); } if (ft <= 0) { ft = fv = 0; S.hush(); } }
    else { if (ct > 0 && (ct -= dt * (p ? .5 : 1)) <= 0) { if (gu > 0 && cb > 5) { gu--; ct = WIN(); txt('콤보 지킴!', 430, 560, 34); S.ding(2); } else cb = au = 0; } if (fv >= 1) fever(); }
  }
  const time = (dt) => { if (stop > 0) { stop -= dt; return dt * .04; } if (slow > 0) { slow -= dt; return dt * (slow > .35 ? .3 : .3 + .7 * (1 - slow / .35)); } return dt; };
  /* ── 그리기 ── */
  const ell = (X, Y, a, b, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, 7); x.fill(); };
  const rad = (X, Y, r, ...s) => { const g = x.createRadialGradient(X - r * .35, Y - r * .42, r * .06, X, Y, r); s.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const rock = (X, Y, r, s, w = .12, n = 22) => { x.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = r * (1 + w * Math.sin(a * 3 + s) + w * .6 * Math.sin(a * 5 + s * 2.3) + w * .4 * Math.sin(a * 8 + s)); i ? x.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q * .9) : x.moveTo(X + Math.cos(a) * q, Y + Math.sin(a) * q * .9); } x.closePath(); };
  const cracks = (X, Y, r, s, v, c, w = 5) => { if (v <= 0) return; x.strokeStyle = c; x.lineCap = 'round'; x.lineJoin = 'round'; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832 + s, l = r * cl(v * 1.25 - (i % 3) * .1, .12, .96); x.lineWidth = w * (1 - (i % 3) * .2); x.beginPath(); x.moveTo(X, Y); for (let j = 1; j <= 4; j++) { const u = j / 4 * l, b = a + Math.sin(i * 5 + j * 2.4) * .26; x.lineTo(X + Math.cos(b) * u, Y + Math.sin(b) * u * .9); } x.stroke(); } };
  function bomb(b) {
    const pu = 1 + Math.sin(t * 6 + b.s) * .06 + (b.st ? .28 : 0), r = b.r * pu, X = b.x, Y = b.y; ell(X + 4, Y + 8, r * 1.1, r * .9, 'rgba(90,28,16,.30)');
    if (op === 'carbon') { x.fillStyle = `rgba(255,140,50,${.30 + .18 * Math.sin(t * 8 + b.s)})`; x.beginPath(); x.arc(X, Y, r * 1.5, 0, 7); x.fill(); rock(X, Y, r, b.s); x.fillStyle = rad(X, Y, r * 1.2, [0, '#6a6a78'], [.5, '#33333e'], [1, '#15151b']); x.fill(); cracks(X, Y, r, b.s, .8, '#ffb24a', 4); ell(X, Y, 6, 5, '#fff3a8'); }
    else if (op === 'pico') { rock(X, Y, r, b.s, .08, 8); x.fillStyle = rad(X, Y, r * 1.15, [0, '#d8a274'], [.45, '#94603c'], [1, '#56331f']); x.fill(); x.strokeStyle = '#3d2416'; x.lineWidth = 3; x.stroke(); cracks(X, Y, r, b.s, .55, 'rgba(255,232,180,.95)', 3); }
    else if (op === 'hair') { x.strokeStyle = '#2b2328'; x.lineCap = 'round'; for (let i = 0; i < 17; i++) { const a = i * 2.4 + b.s, q = r * (.35 + (i % 5) * .16); x.lineWidth = 3.4; x.beginPath(); x.arc(X + Math.cos(a) * r * .22, Y + Math.sin(a) * r * .2, q, a, a + 2.5); x.stroke(); } x.strokeStyle = 'rgba(150,130,140,.7)'; x.lineWidth = 2; x.beginPath(); x.arc(X - 3, Y - 4, r * .7, 3.6, 4.9); x.stroke(); }
    else if (op === 'peel' || op === 'rej') { x.fillStyle = rad(X, Y, r * 1.1, [0, 'rgba(255,255,255,.95)'], [.5, 'rgba(222,240,255,.55)'], [1, 'rgba(190,214,255,.85)']); x.beginPath(); x.arc(X, Y, r * 1.08, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); ell(X - r * .4, Y - r * .45, r * .2, r * .13, '#fff'); }
    else { rock(X, Y, r, b.s, .1); x.fillStyle = rad(X, Y, r * 1.15, [0, '#fffdf2'], [.5, '#f1dfb0'], [1, '#c39a5c']); x.fill(); x.strokeStyle = 'rgba(130,80,40,.6)'; x.lineWidth = 3; x.stroke(); ell(X - r * .3, Y - r * .35, r * .22, r * .13, 'rgba(255,255,255,.9)'); }
    const e = (t * 1.1 + b.s) % 1; x.strokeStyle = `rgba(255,214,58,${.8 * (1 - e)})`; x.lineWidth = 4; x.beginPath(); x.arc(X, Y, b.r * 1.15 + e * 18, 0, 7); x.stroke();
  }
  /* 머리카락처럼 가늘어지는 굵은 털 · 벗겨지는 각질 · 펴지는 주름 · 올라가는 턱선 */
  function pullArt(X, Y) {
    const e = B.e;
    if (op === 'hair') { const h = 54 + e * 250, n = 26, at = (u) => [X + Math.sin(u * 5 + B.seed) * (34 - B.tn * 16) * u * (1 - e * .4), Y - h * u]; ell(X + 2, Y + 5, 32, 22, 'rgba(190,60,44,.4)'); ell(X, Y, 15, 11, 'rgba(84,26,18,.9)'); x.lineCap = 'round'; for (const [d, c, w] of [[2.5, 'rgba(70,24,14,.35)', 17], [0, '#1d171b', 15], [-2.6, '#5d4d55', 5], [-3.6, 'rgba(255,255,255,.5)', 1.8]]) { x.strokeStyle = c; for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n); x.lineWidth = w * (1.05 - .7 * i / n); x.beginPath(); x.moveTo(a[0] + d, a[1]); x.lineTo(b[0] + d, b[1]); x.stroke(); } } return at(1); }
    if (op === 'peel') { const w = 92, h = 34 + e * 230, yb = Y + 110 - e * 150; rock(X, Y + 20, 118, B.seed, .08); x.fillStyle = `rgba(255,236,220,${.72 * (1 - e)})`; x.fill(); x.strokeStyle = `rgba(150,90,60,${.5 * (1 - e)})`; x.lineWidth = 3; x.stroke(); x.fillStyle = 'rgba(90,28,16,.22)'; x.beginPath(); x.ellipse(X + 8, yb + 10, w, 20, 0, 0, 7); x.fill(); const g = x.createLinearGradient(0, yb, 0, yb - h); g.addColorStop(0, '#d9b494'); g.addColorStop(.18, '#fff6ea'); g.addColorStop(.55, '#f3dcc4'); g.addColorStop(1, '#fffaf2'); x.fillStyle = g; x.beginPath(); x.moveTo(X - w, yb); for (let i = 0; i <= 12; i++) { const u = i / 12; x.lineTo(X - w * (1 - u * .72) + Math.sin(u * 11 + B.seed) * 5, yb - h * u); } for (let i = 12; i >= 0; i--) { const u = i / 12; x.lineTo(X + w * (1 - u * .72) + Math.sin(u * 9 + B.seed * 2) * 5, yb - h * u); } x.closePath(); x.fill(); x.strokeStyle = 'rgba(160,104,70,.55)'; x.lineWidth = 2.5; x.stroke(); for (let i = 0; i < 22; i++) { const u = (i * .618) % 1; ell(X + Math.sin(i * 7) * w * .6 * (1 - u * .7), yb - h * u, 2.4, 1.8, 'rgba(170,110,74,.5)'); } return [X, yb - h + 6]; }
    if (op === 'btx') { const w = 190 + e * 40, d = 1 - e; for (let j = 0; j < 3; j++) { const y = Y + 34 - j * 34 - e * 20, c = (26 + B.tn * 10) * (1 + e * .5); for (const [o, q, s] of [[-5, 17, `rgba(150,70,40,${.28 * d})`], [9, 8, `rgba(255,236,214,${.75 * d})`], [0, 8.5, `rgba(96,36,20,${.82 * d})`]]) { x.fillStyle = s; x.beginPath(); for (let i = 0; i <= 20; i++) { const u = i / 20; x.lineTo(X - w + w * 2 * u, y + o - Math.sin(u * 3.14) * c - q * d * Math.sin(u * 3.14) ** .8); } for (let i = 20; i >= 0; i--) { const u = i / 20; x.lineTo(X - w + w * 2 * u, y + o - Math.sin(u * 3.14) * c + q * d * Math.sin(u * 3.14) ** .8); } x.fill(); } } return [X, Y - 70 - e * 120]; }
    const w = U.jaw(), lift = e * 78; x.lineCap = 'round'; for (const [c, z] of [['rgba(18,36,94,.28)', 30], ['rgba(255,214,58,.9)', 20], ['#fff7d0', 7]]) { x.strokeStyle = c; x.lineWidth = z; x.beginPath(); x.moveTo(X - w, Y - 190 - lift); x.quadraticCurveTo(X - w * .74, Y + 24 - lift * .6, X, Y + 46 - lift); x.quadraticCurveTo(X + w * .74, Y + 24 - lift * .6, X + w, Y - 190 - lift); x.stroke(); } for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, X1 = X + s * w * (.3 + (i >> 1) * .24), v = (t * 1.3 + i * .17) % 1, Y1 = Y - 30 - (i >> 1) * 44 - v * 70 - lift; x.globalAlpha = 1 - v; x.strokeStyle = '#1746c9'; x.lineWidth = 8; x.beginPath(); x.moveTo(X1 - 15, Y1 + 12); x.lineTo(X1, Y1 - 4); x.lineTo(X1 + 15, Y1 + 12); x.stroke(); } x.globalAlpha = 1; return [X, Y + 46 - lift];
  }
  function king() {
    const z = B.in < 1 ? B.in * (1 + Math.sin(B.in * 9) * (1 - B.in) * .5) : 1, sh = (B.rec + (B.down ? B.p * .7 : 0)) * 6, X = B.x + Math.sin(t * 71) * sh, Y = B.y + Math.cos(t * 63) * sh, k = B.k.g;
    if (B.end) { const u = cl(1 - B.end * 1.2, 0, 1); if (u > 0) { x.globalAlpha = u * .55; x.fillStyle = rad(X, Y, B.r * 2.4, [0, '#fff'], [.4, '#ffe9a0'], [1, 'rgba(255,214,58,0)']); x.beginPath(); x.arc(B.x, B.y, B.r * 2.4, 0, 7); x.fill(); x.globalAlpha = 1; } return; }
    if (k === 'pull') { const h = pullArt(X, Y); B.h = h; if (op === 'ult') { ell(h[0], h[1], 30, 30, '#fff7e6'); x.strokeStyle = '#1746c9'; x.lineWidth = 8; x.stroke(); } return; }
    const v = k === 'mash' ? B.hp : B.n / B.need, r = B.r * z * (1 + Math.sin(t * 5) * .02 + B.p * .10 + B.rec * .07);
    x.fillStyle = rad(X, Y, r * 1.9, [0, 'rgba(226,80,54,.55)'], [.55, 'rgba(226,80,54,.34)'], [1, 'rgba(226,80,54,0)']); x.beginPath(); x.arc(X, Y, r * 1.9, 0, 7); x.fill(); ell(X + 5, Y + 12, r * 1.12, r * .98, 'rgba(90,28,16,.38)'); ell(X, Y + 2, r * 1.14, r * 1.04, op === 'therma' ? 'rgba(0,0,0,0)' : 'rgba(255,196,160,.55)');
    if (op === 'rej') { const q = r * (1 + v * .85), w = 1 + B.rec * .09 * Math.sin(t * 40); x.fillStyle = rad(X, Y, q * 1.1, [0, '#ffffff'], [.3, '#e4f8ff'], [.72, '#9edcf3'], [1, 'rgba(90,178,222,.85)']); x.beginPath(); x.ellipse(X, Y, q * w, q / w, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 4; x.beginPath(); x.arc(X, Y, q * .82, .5, 1.5); x.stroke(); ell(X - q * .36, Y - q * .42, q * .24, q * .14, '#fff'); return; }
    if (op === 'pot') { const d = 1 - v; rock(X, Y, r * (1.05 - v * .15), B.seed, .06); x.fillStyle = rad(X, Y, r * 1.15, [0, `rgba(70,20,10,${.92 * d})`], [.6, `rgba(120,46,28,${.75 * d})`], [1, `rgba(180,90,64,${.4 * d})`]); x.fill(); if (v > .02) { rock(X, Y, r * cl(v * 1.05, .1, 1), B.seed + 2, .07); x.fillStyle = rad(X, Y, r, [0, '#ffe9d6'], [.5, '#ffc3a4'], [1, '#ef9878']); x.fill(); ell(X - r * .25 * v, Y - r * .3 * v, r * .22 * v, r * .12 * v, 'rgba(255,255,255,.85)'); } x.strokeStyle = `rgba(255,234,212,${.7 * d + .1})`; x.lineWidth = 6; x.beginPath(); x.arc(X, Y, r * .98, .3, 2.3); x.stroke(); return; }
    if (op === 'therma') { for (let i = 3; i >= 0; i--) { x.fillStyle = `rgba(${[255, 255, 255, 255][i]},${[246, 214, 150, 96][i]},${[200, 58, 50, 50][i]},${(.25 + .6 * B.p + v * .15) * (1 - i * .17)})`; x.beginPath(); x.roundRect(X - r * (.35 + i * .25), Y - r * (.35 + i * .25), r * (.7 + i * .5), r * (.7 + i * .5), 24); x.fill(); } x.strokeStyle = '#1746c9'; x.lineWidth = 7; x.beginPath(); x.roundRect(X - r, Y - r, r * 2, r * 2, 26); x.stroke(); x.fillStyle = '#12245e'; x.font = `900 ${Math.max(4, 42 * z)}px P,sans-serif`; x.textAlign = 'center'; x.fillText(Math.round(38 + B.p * 27) + '도', X, Y + 15); return; }
    const C2 = { spot: [['#b98559', '#7d4c2c', '#4c2b18'], '#ffe08a'], mole: [['#a5775c', '#5b3828', '#2c1812'], '#ff9a3a'], carbon: [['#70707f', '#33333e', '#131319'], '#ffab42'], inm: [['#fff9df', '#ffe08c', '#eab04e'], '#fff'], pico: [['#dba577', '#8f5b38', '#4f2e1b'], '#ffe9b8'], aqua: [['#fffdf0', '#ecd9a6', '#b88d4f'], '#9fe2fa'] }[op], [c0, c1, c2] = C2[0];
    if (op === 'carbon' || op === 'mole') { x.fillStyle = rad(X, Y, r * 1.8, [0, `rgba(255,140,50,${.35 + .5 * B.p})`], [1, 'rgba(255,120,40,0)']); x.beginPath(); x.arc(X, Y, r * 1.8, 0, 7); x.fill(); }
    const jg = op === 'inm' ? .05 + Math.sin(t * 14) * .025 * (1 + B.p * 3) : op === 'pico' ? .07 : op === 'mole' ? .03 : .11; rock(X, Y - (op === 'inm' ? B.p * 26 : 0), r * (op === 'inm' ? 1 + B.p * .2 - v * .28 : 1), B.seed, jg, op === 'pico' ? 9 : 26); x.fillStyle = rad(X, Y, r * 1.15, [0, c0], [.5, c1], [1, c2]); x.fill(); x.strokeStyle = 'rgba(40,18,10,.4)'; x.lineWidth = 4; x.stroke();
    for (let i = 0; i < 9; i++) ell(X + Math.cos(i * 2.4 + B.seed) * r * (.25 + i % 4 * .16), Y + Math.sin(i * 2.4 + B.seed) * r * (.22 + i % 4 * .14), r * .05, r * .035, op === 'inm' ? 'rgba(255,255,255,.75)' : 'rgba(30,12,6,.28)');
    ell(X - r * .32, Y - r * .4, r * .25, r * .13, 'rgba(255,255,255,.5)'); if (op !== 'inm') cracks(X, Y, r, B.seed, v + B.p * .18, C2[1], 4 + v * 7 + B.p * 3); if (B.p > .05) { x.fillStyle = op === 'inm' ? `rgba(255,255,240,${B.p * .3})` : `rgba(255,128,32,${B.p * .42})`; rock(X, Y, r, B.seed, jg); x.fill(); }
  }
  function under(ph) { if (!on) return; if (bph === ph) for (const b of boms) bomb(b); if (B) king(); }
  function over(ph, act, dy) {
    for (const b of beams) { const n = 7; for (const [c, w] of [[b.c, 15], ['#fff', 6]]) { x.globalAlpha = b.l * (w > 9 ? .55 : 1); x.strokeStyle = c; x.lineWidth = w * b.l; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i <= n; i++) { const u = i / n, j = Math.sin(u * 3.14) * Math.sin(i * 4.7 + t * 50) * 15; x.lineTo(b.a[0] + (b.b[0] - b.a[0]) * u + j, b.a[1] + (b.b[1] - b.a[1]) * u - j); } x.stroke(); } x.globalAlpha = 1; }
    const wet = op === 'rej', hr = op === 'hair'; for (const g of G) { x.save(); x.translate(g.x, g.y); x.rotate(g.a); x.globalAlpha = Math.min(1, g.life * 2.5); if (hr) { x.strokeStyle = g.c; x.lineWidth = 3.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(-g.r, 0); x.quadraticCurveTo(0, g.r * .8, g.r * 1.3, 0); x.stroke(); } else if (wet) { ell(0, 0, g.r * .7, g.r * .7, g.c); ell(-g.r * .2, -g.r * .25, g.r * .2, g.r * .15, '#fff'); } else { x.fillStyle = 'rgba(70,30,14,.3)'; x.beginPath(); x.moveTo(-g.r + 2, 3); x.lineTo(g.r * .3 + 2, -g.r * .8 + 3); x.lineTo(g.r + 2, g.r * .5 + 3); x.lineTo(-g.r * .2 + 2, g.r * .9 + 3); x.fill(); x.fillStyle = g.c; x.beginPath(); x.moveTo(-g.r, 0); x.lineTo(g.r * .3, -g.r * .8); x.lineTo(g.r, g.r * .5); x.lineTo(-g.r * .2, g.r * .9); x.fill(); } x.restore(); } x.globalAlpha = 1;
    if (!on) return;
    if (B && !B.end && B.in >= .6) {
      const k = B.k.g, R0 = B.r * (op === 'rej' ? 1 + B.hp * .85 : 1) + 42; if (k === 'pull') { const [hx, hy] = B.h || [B.x, B.y]; if (op === 'hair' || op === 'peel') U.tweezer(hx, hy, B.grab ? 0 : 1); }
      else { if (k === 'charge' || op !== 'rej') U.tool(op, B.x + B.r * .62 + (k === 'mash' ? 26 * B.rec : 0), B.y + B.r * .62 + (k === 'mash' ? 34 * B.rec : 0), k === 'mash' || B.down); else U.tool(op, B.x + 34 + B.hp * 30 + 40 * B.rec, B.y + 34 + B.hp * 30 + 50 * B.rec, 1); }
      x.lineCap = 'butt'; const arc = (a, b, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(B.x, B.y, R0, a * 6.2832 - 1.5708, b * 6.2832 - 1.5708); x.stroke(); };
      if (k === 'charge') { const [a, b] = zone(); arc(0, 1, 'rgba(18,36,94,.5)', 20); arc(a, b, '#ffd63a', 20); arc(0, cl(B.p, .002, 1), B.p > b ? '#ff6b4a' : B.p >= a ? '#7be08a' : '#fff7e6', 11); } else if (k === 'mash') { arc(0, 1, 'rgba(18,36,94,.5)', 18); arc(0, cl(B.hp, .002, 1), '#ffd63a', 12); } else { const [hx, hy] = B.h || [B.x, B.y]; if (B.tn > .02 && B.g < 2 && B.e >= GATE[B.g] - .001) { const m = cl(B.hold / (.42 + sv * .1), .02, 1); x.lineCap = 'round'; x.strokeStyle = 'rgba(18,36,94,.5)'; x.lineWidth = 16; x.beginPath(); x.arc(hx, hy, 54, 0, 7); x.stroke(); x.strokeStyle = '#7be08a'; x.lineWidth = 10; x.beginPath(); x.arc(hx, hy, 54, -1.571, -1.571 + 6.283 * m); x.stroke(); } }
      /* 손대기 전 길잡이 */
      if (k === 'pull' ? !B.grab : k === 'mash' ? B.n < 3 : !B.down) { const e = (t * (k === 'mash' ? 2.6 : .9)) % 1; x.lineCap = 'round'; if (k === 'pull') { const [hx, hy] = B.h || [B.x, B.y]; x.globalAlpha = 1 - e; x.strokeStyle = '#fff3a8'; x.lineWidth = 9; x.beginPath(); x.moveTo(hx, hy - 30 - e * 90); x.lineTo(hx, hy - 90 - e * 90); x.moveTo(hx - 22, hy - 68 - e * 90); x.lineTo(hx, hy - 92 - e * 90); x.lineTo(hx + 22, hy - 68 - e * 90); x.stroke(); } else { x.globalAlpha = 1 - e; x.strokeStyle = '#fff3a8'; x.lineWidth = 7; x.beginPath(); x.arc(B.x, B.y, R0 + 10 + (k === 'mash' ? e : 1 - e) * 46, 0, 7); x.stroke(); } x.globalAlpha = 1; }
    }
    drawHud(U, { cb, cbT, ft, fv, white, t, show: act && !B, dy });
  }
  return { init, reset, round, hit, warm, perf, later, beam, link, place, wants, finale, down, up, kingTick, tick, time, under, over, kill: () => { done = true; }, live: () => on, fever: () => on && ft > 0, st: () => sk, bombs: () => boms.length, peek: () => on ? { cb, best, fev: ft > 0, fv, bm: boms.filter((b) => !b.st).map((b) => [b.x, b.y]), fn, k: B ? { g: B.k.g, x: B.h ? B.h[0] : B.x, y: B.h ? B.h[1] : B.y, go: B.in >= .6 && !B.end ? 1 : 0, p: B.p, a: zone()[0], n: B.n, e: B.e } : null } : null };
}
