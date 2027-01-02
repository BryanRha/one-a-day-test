/* 피지 제거: 피지마다 맞는 도구가 다르고 손동작도 다름
   f 자잘함 → 흡입기(대고 옮겨 다니기) · c 굳음 → 긁개(버티는 걸 천천히 밀기) · d 깊음 → 핀셋(끊기지 않게 뽑기)
   s 막힘 → 압출기(누르다 알맞을 때 떼기) · m 피지막 → 코팩(바르고 굳었을 때 떼기) · h 파고든 털 → 핀셋 */
import * as S from './sfx.js?v=bdd0091d38';
import { makeRush } from './rush.js?v=bdd0091d38';
export const TOOLS = { vac: ['흡입기', 'f'], scr: ['긁개', 'c'], pin: ['핀셋', 'dhr'], loop: ['압출기', 's'], pack: ['코팩', 'm'] };
const TI = {
  vac: '<path d="M4 4l6 2 1 5-5-1z" fill="#8fd0f0"/><path d="M9.500 9.500L20 20" stroke-width="5.500" stroke="#1746c9"/>', scr: '<path d="M4 6h16l-3 6H7z" fill="#dfe3ee"/><path d="M12 12v9" stroke-width="4.500" stroke="#1746c9"/>',
  pin: '<path d="M4 4c7 3 11 8 14 15M4 4c3 7 8 11 15 14" /><path d="M17 17l4 4" stroke-width="5" stroke="#1746c9"/>', loop: '<circle cx="7.500" cy="7.500" r="4.500"/><path d="M11 11l9 9" stroke-width="4" stroke="#1746c9"/>', pack: '<path d="M4 10c3-5 13-5 16 0l-2 5c-3-2-9-2-12 0z" fill="#fff"/><path d="M9 11h0M12 10h0M15 11h0"/>',
};
/* 종류별 개수: [가벼움, 보통, 심함] */
const NUM = { f: [64, 78, 92], c: [26, 32, 38], d: [4, 5, 6], s: [10, 12, 14], m: [70, 90, 110] }, GAP = { f: 27, c: 34, d: 112, s: 78, m: 21, h: 70 }, KIND = { fine: 'f', clog: 'c', deep: 'd', shut: 's', mat: 'm' };
/* 심하면 다른 피지가 섞여 도구를 바꿔 써야 함 */
const MIX = { fine: ['d', 's'], clog: ['s', 'd'], deep: ['f', 'c'], shut: ['f', 'd'], mat: ['d', 's'] };

export function makeSebum(U) {
  const { $, x, R, cl, disc, jolt, part, txt, big, say, step, bar, pan, D, L, SN, SW, MW, C } = U;
  let P = [], tl = '', kit = {}, on = false, next = null, fx0 = 1, sv = 1, lv = 1, wrong = 0, hold = 0, last = [0, 0], jar = 0, long = 0, nag = 0, pile = 0, idle = 0;
  const bl = { x: 0, y: 0, ux: 1, uy: 0, load: 0, slip: 0, on: 0 }; let q0 = null;
  const left = (k) => P.filter((q) => q.st < 2 && (!k || k.includes(q.k)));
  const toolFor = (k) => Object.keys(TOOLS).find((t) => TOOLS[t][1].includes(k));
  function put(k, n) { const box = U.box(); for (let i = 0, c = 0; i < 2600 && c < n; i++) { const X = R(box[0], box[2]), Y = R(box[1], box[3]), j = (Y / C | 0) * MW + (X / C | 0); if (!(SN[j] > .97) || SW[j] < (k === 'd' ? .75 : .55) || P.some((q) => Math.hypot(q.x - X, q.y - Y) < (q.k === k ? GAP[k] : Math.max(18, Math.min(GAP[k], GAP[q.k]) * .55 + 12)) * (i > 1400 ? .8 : 1))) continue; c++;
    P.push({ k, x: X, y: Y, r: { f: R(3.4, 4.9), c: R(6, 8), d: R(9.5, 12.5), s: R(9, 12), m: R(2, 3), h: 5 }[k], len: { f: R(18, 34), c: R(36, 62), d: R(150, 190) + sv * 18, s: R(26, 44), m: R(9, 16), h: R(80, 120) }[k], e: 0, z: 0, st: 0, hp: k === 'f' ? R(.09, .16) + sv * .03 : 0, cv: R(-1, 1), a: R(-.5, .5), br: 0 }); } }
  const RU = makeRush({ ...U, hide: () => hide(), tweezer: (X, Y, o) => tweezer(X, Y, o) }, { left: () => left(), total: () => fx0, more: (n) => more(n), resume: () => { fin = 0; }, out: (q, how) => out(q, how), help: () => { if (tl && left(TOOLS[tl][1]).length) step(HELP[tl]); else count(); } });
  function init(t, s, l) { RU.init(s); P = []; sv = s; lv = l; jar = long = pile = nag = 0; wrong = {}; const main = KIND[t]; if (s > 1) put(MIX[t][0], Math.max(2, Math.round(NUM[MIX[t][0]][0] * .5))); if (s > 2) put(MIX[t][1], Math.max(2, Math.round(NUM[MIX[t][1]][0] * .55))); put(main, NUM[main][s - 1]); fx0 = P.length || 1; }
  /* 피버: 속에 있던 것이 새로 올라옴 */
  function more(n) { const box = U.box(); for (let i = 0, c = 0; i < 700 && c < n; i++) { const X = R(box[0], box[2]), Y = R(box[1], box[3]), j = (Y / C | 0) * MW + (X / C | 0); if (!(SN[j] > .97) || SW[j] < .55 || P.some((q) => q.st < 2 && Math.hypot(q.x - X, q.y - Y) < 34)) continue; c++; fx0++; P.push({ k: 'f', x: X, y: Y, r: R(4, 6), len: R(22, 40), e: 0, z: 0, st: 0, hp: .1, cv: R(-1, 1), a: R(-.5, .5), br: 0, pr: R(.55, .95), x2: 1 }); } count(); }
  function hairs(n, s, l) { RU.reset(); P = []; sv = s; lv = l; jar = long = pile = nag = 0; wrong = {}; put('h', n); fx0 = P.length || 1; }
  const only = (k, n, s, l) => { RU.reset(); P = []; sv = s; lv = l; jar = long = pile = nag = 0; wrong = {}; put(k, n); fx0 = P.length || 1; };
  /* 점 뿌리: 점 있던 자리에서 갈색 뿌리를 뽑음 */
  function roots(li, s, l) { only('d', 0, s, l); for (const [X, Y] of li) P.push({ k: 'r', x: X, y: Y, r: 6, len: R(80, 115), e: 0, z: 0, st: 0, hp: 0, cv: R(-1, 1), a: R(-.3, .3), br: 0 }); fx0 = P.length; }
  /* 시작: 처음 도구는 손님이 직접 고르게 비워 두지 않고, 가장 많은 피지에 맞는 것이 반짝임 */
  function start(f, ts) { next = f; on = true; idle = 0; q0 = null; const d = $('dock'); d.innerHTML = (ts || Object.keys(TOOLS)).map((k) => `<button data-k="${k}"><svg viewBox="0 0 24 24">${TI[k]}</svg><b>${TOOLS[k][0]}</b><em></em></button>`).join(''); for (const b of d.children) b.onclick = () => { S.wake(); S.tick(); set(b.dataset.k); }; d.hidden = false; $('app').classList.add('dk'); tl = ''; count(); if (ts) set(ts[0]); else step('피지에 맞는 도구 고르기'); }
  const HELP = { vac: '대고 옮겨 다니기', scr: '천천히 꾹 밀기', pin: '잡고 끝까지 살살', loop: '누르다 노란 칸에서 떼기', pack: '코에 바르기' };
  function set(k) { if (!on || U.busy()) return; if (k === 'pack') { if (!left('m').length) { say('까슬한 피지막이 없어요.'); return; } tl = k; mark(); return U.pack(); } tl = k; mark(); step(HELP[k]); idle = 0; }
  const mark = () => { for (const b of $('dock').children) b.classList.toggle('on', b.dataset.k === tl); };
  function count() { let best = '', bn = 0; for (const b of $('dock').children) { const k = b.dataset.k, n = left(TOOLS[k][1]).length; b.lastChild.textContent = n || ''; b.classList.toggle('no', !n); if (n > bn && k !== tl) { bn = n; best = k; } } const cur = tl && left(TOOLS[tl][1]).length; for (const b of $('dock').children) b.classList.toggle('hl', !cur && b.dataset.k === best); const n = left().length; bar(1 - n / fx0); if (!n && on) end(); else if (RU.live() && n && left().every(RU.ripe)) step('부푼 곳 톡 터뜨리기'); else if (tl && !cur && n) { step('다음 도구로 바꾸기'); } }
  function end() { if (RU.live()) { if (fin) return; fin = 1; S.hush(); q0 = null; return RU.finish(close); } close(); }
  let fin = 0; function close() { on = false; fin = 0; hide(); S.hush(); next && next(); }
  const hide = () => { $('dock').hidden = true; $('app').classList.remove('dk'); };
  function out(q, how) {
    q.st = 2; const b = q.k === 'd', bm = how === 'boom'; if (!RU.live()) S.pop(b, pan(q.x)); S.buzz(b ? [20, 20, 40] : q.r > 5 ? 9 : 5); jolt(q.x, q.y, 70, b ? 20 : q.r); disc(q.x, q.y, q.k === 'f' || q.k === 'm' ? 46 : 100, (k, d) => { const w = (1 - d * d) ** 2; D[k] = Math.max(D[k], w * (b ? .5 : .28) * SN[k]); L[k] += (.6 - L[k]) * w * .8 * (L[k] < .6); }); U.dirty(); U.combo();
    if (RU.live()) RU.hit(q, bm); if (bm) { /* 터져서 날아감 */ } else if (how === 'jar') jar++; else if (how === 'blade') pile++; else U.fly(q);
    const n = fx0 - left().length; if (n && n % 14 === 0 && !RU.live()) txt(['쏙!', '시원해!', '술술!'][n / 14 % 3 | 0], q.x, q.y - 60); if (n === Math.ceil(fx0 * .3)) U.line(1); if (n === Math.ceil(fx0 * .7)) U.line(2); count();
  }
  /* 안 맞는 도구를 대면 벌 없이 알려 줌 */
  function no(q) { if (nag > 0) return; nag = 1.6; wrong[q.k] = (wrong[q.k] || 0) + 1; txt({ f: '너무 작아요', c: '굳어서 안 빠져요', d: '너무 깊어요', s: '구멍이 막혔어요', m: '얇게 덮였어요', h: '털이에요', r: '뿌리예요' }[q.k], q.x, q.y - 46, 30); jolt(q.x, q.y, 60, -8); const t = toolFor(q.k); for (const b of $('dock').children) if (b.dataset.k === t) { b.classList.remove('sh'); void b.offsetWidth; b.classList.add('sh'); } }
  const nearest = (a, r, ks) => { let q = null, bd = 1e9; for (const p of P) if (p.st < 2 && (!ks || ks.includes(p.k))) { const d = Math.hypot(p.x - a[0], p.y - a[1]) - p.r * .4; if (d < r && d < bd) { bd = d; q = p; } } return q; };
  function down(a, raw) { if (RU.boss()) return RU.grab(a, raw); if (RU.tap(a, raw)) S.wake(); last = a; if (RU.fever() || fin) return; bl.x = a[0]; bl.y = a[1]; bl.on = 0; hold = 0; last = a; idle = 0; if (!tl) { step('도구부터 고르기'); const h = $('dock').querySelector('.hl'); if (h) { h.classList.remove('sh'); void h.offsetWidth; h.classList.add('sh'); } return; }
    if (tl === 'pin') { q0 = nearest(a, 62, 'dhr'); if (q0) { S.stick(pan(q0.x)); S.buzz(8); q0.g0 = [a[0], a[1]]; q0.e0 = q0.e; jolt(q0.x, q0.y, 70, -8); } else { const w = nearest(a, 34); if (w) no(w); } }
    if (tl === 'loop') { q0 = nearest(a, 56, 's'); if (q0) S.tick(); else { const w = nearest(a, 34); if (w) no(w); } } }
  const zone = (q) => { const w = [0, .30, .24, .18][sv] + lv * .02, a = .52 + ((q.x * 7 + q.y * 3) % 10) * .018; return [a, a + w]; };
  function up() { if (RU.boss()) return RU.drop(); S.loop('hum', 0); S.loop('cream', 0); S.loop('peel', 0); if (q0 && tl === 'loop' && q0.st < 2) { const [a, b] = zone(q0); if (q0.z >= a && q0.z <= b) { U.skill(1); txt('딱!', q0.x, q0.y - 60); S.ding(3); out(q0); } else if (q0.z > .12) { if (q0.z < a) { txt('조금만 더', q0.x, q0.y - 60); q0.z *= .35; } } } if (q0 && tl === 'pin') q0.rel = 1; q0 = null; bl.on = 0; }
  function tick(dt, p, a) {
    if (nag > 0) nag -= dt; if (!on) return; if (RU.tick(dt, p, a, last)) { if (p) last = a; return; } idle = p ? 0 : idle + dt; for (const q of P) { if (q.rel && q !== q0) { q.e = Math.max(0, q.e - dt * 26); } if (q !== q0 && q.z) q.z = Math.max(0, q.z - dt * .8); }
    if (!p || !tl) return;
    if (tl === 'vac') {
      const l = Math.hypot(a[0] - last[0], a[1] - last[1]), n = Math.max(1, Math.min(14, Math.ceil(l / 18))), rr = 40 + lv * 4; let busy = 0; hold = l > 2.2 ? Math.max(0, hold - dt * 5) : hold + dt; const slow = hold > 1.1 ? .35 : 1;
      for (let i = 1; i <= n; i++) { const X = last[0] + (a[0] - last[0]) * i / n, Y = last[1] + (a[1] - last[1]) * i / n; for (const q of P) if (q.st < 2) { const d = Math.hypot(q.x - X, q.y - Y); if (d > rr || RU.ripe(q)) continue; if (q.k === 'f') { busy++; q.hp -= dt / n * slow; q.st = 1; q.e = cl(1 - q.hp / .2, .1, 1); if (q.hp <= 0) out(q, 'jar'); } else if (q.k === 'm' && i === n && Math.random() < .02) no(q); else if ((q.k === 'd' || q.k === 's' || q.k === 'c') && d < 26 && i === n && l < 6 && hold > .25) no(q); } }
      last = a; jolt(a[0], a[1], 74, -12 - busy * 2 + Math.sin(U.tm() * 50) * 2); S.loop('cream', .13, busy ? 620 : 1300); S.loop('hum', .04, busy ? 80 : 130);
      if (hold > 1.1) { disc(a[0], a[1], 50, (k, d) => { D[k] = Math.min(.8, D[k] + dt * .5 * (1 - d)); }); U.dirty(); if (nag <= 0) { nag = 1.8; txt('자국 나요, 옮겨요', a[0], a[1] - 90, 30); U.skill(0); } }
    } else if (tl === 'scr') {
      const dx = a[0] - bl.x, dy = a[1] - bl.y, lag = Math.hypot(dx, dy); if (lag < 3) { bl.load *= .9; S.loop('peel', 0); return; } const ux = dx / lag, uy = dy / lag, k = Math.min(1, dt * 14); bl.ux += (ux - bl.ux) * k; bl.uy += (uy - bl.uy) * k; const m = Math.hypot(bl.ux, bl.uy) || 1; bl.ux /= m; bl.uy /= m;
      const hit = P.filter((q) => { if (q.st > 1 || RU.ripe(q)) return false; const rx = q.x - bl.x, ry = q.y - bl.y, al = rx * ux + ry * uy, pe = Math.abs(rx * uy - ry * ux); return al > -10 && al < 30 && pe < 52 + lv * 3; }), hc = hit.filter((q) => q.k === 'c'); bl.load += (hc.length - bl.load) * Math.min(1, dt * 16);
      /* 손가락이 날보다 너무 앞서면 미끄러짐 */
      const lim = 150 - sv * 12; if (lag > lim) { bl.slip = .35; if (hc.length && nag <= 0) { nag = 1.4; txt('미끄러졌어요, 천천히', bl.x, bl.y - 80, 30); U.skill(0); } } else if (hc.length && nag <= 0 && Math.random() < dt) U.skill(1); bl.slip = Math.max(0, bl.slip - dt);
      const f = cl(.28 + lag / 110, 0, 1), stop = hc.some((q) => (q.x - bl.x) * ux + (q.y - bl.y) * uy < 12), v = bl.slip ? 1500 : (90 + 620 * f) / (1 + bl.load * (.75 + sv * .22)) * (stop ? .12 : 1), mv = Math.min(lag, v * dt); bl.x += ux * mv; bl.y += uy * mv; bl.on = 1;
      for (const q of hc) { q.st = 1; q.a = Math.atan2(uy, ux) * .3 + q.cv * .4; const w = q.e; q.e = Math.min(1, q.e + dt * (bl.slip ? .1 : 1) * f * (4 - sv * .5) / Math.sqrt(hc.length)); if ((w * 5 | 0) < (q.e * 5 | 0)) { S.tear(.25, pan(q.x)); S.buzz(5); } if (q.e >= 1) out(q, 'blade'); }
      const w = hit.find((q) => q.k !== 'c' && q.k !== 'f' && q.k !== 'm'); if (w && !hc.length && Math.random() < .03) no(w); jolt(bl.x + ux * 20, bl.y + uy * 20, 100, -8 - f * 14 - bl.load * 2); S.loop('peel', .05 + .14 * f * (bl.load > .3 ? 1 : .3), 320 + mv / dt * .5);
    } else if (tl === 'pin' && q0 && q0.st < 2) {
      const q = q0; if (!q.g0) q.g0 = a; const pull = Math.hypot(a[0] - q.g0[0], a[1] - q.g0[1]); if (pull > 4) q.a = Math.atan2(a[0] - q.g0[0], -(a[1] - q.g0[1])); const want = q.e0 + pull, gap = want - q.e, sp = (q.k === 'h' || q.k === 'r' ? 200 : 165 - sv * 20) + lv * 8; q.st = 1; q.e = Math.min(want, q.e + dt * sp); q.tn = cl(gap / (96 - sv * 10), 0, 1.01);
      if ((q.e / 16 | 0) > ((q.e - dt * sp) / 16 | 0) && gap > 1) { S.tear(.2 + q.tn * .5, pan(q.x)); S.buzz(5); } jolt(q.x, q.y, 84, 6 + q.tn * 16); S.loop('peel', .04 + q.tn * .16, 300 + q.tn * 700); S.loop('hum', q.tn > .6 ? .05 : 0, 300 + q.tn * 500);
      if (q.tn > 1) { S.snap(); S.buzz([30, 20]); U.skill(0); q0 = null; p.dead = 1; S.hush(); if (q.e > 34 && q.k === 'd') { U.fly({ ...q, len: q.e }); q.len = Math.max(54, q.len - q.e * .8); q.br++; } q.e = 0; q.tn = 0; txt(q.k === 'h' || q.k === 'r' ? '놓쳤어요, 살살' : '끊겼어요, 살살', q.x, q.y - 70, 32); return; }
      if (q.e >= q.len) { q0 = null; p.dead = 1; S.hush(); if (q.k === 'd') { const mm = (q.len / 26).toFixed(1); if (!q.br) { U.skill(1); big(`${mm}mm!`); if (+mm > long) long = +mm; say(['헉, 그게 제 거예요?', '뿌리까지 나왔어요!', '속이 뻥 뚫려요!'][Math.random() * 3 | 0]); } else txt('나왔다!', q.x, q.y - 70); } else U.skill(1); out(q); }
    } else if (tl === 'loop' && q0 && q0.st < 2) {
      const q = q0; if (Math.hypot(a[0] - q.x, a[1] - q.y) > 84) { q0 = null; S.hush(); return; } q.z += dt * (.55 + sv * .13); q.st = 1; const [za, zb] = zone(q); if (!q.in && q.z > za) { q.in = 1; S.ding(1); S.buzz(10); } if (q.z < za) q.in = 0; q.e = cl(q.z / za, 0, 1) * .4; jolt(q.x, q.y, 90, -8 - q.z * 18); S.loop('hum', .05, 160 + q.z * 460);
      if (q.z > Math.min(1, zb + .12)) { U.skill(0); disc(q.x, q.y, 90, (k, d) => { D[k] = Math.max(D[k], (1 - d) * .85); }); U.dirty(); txt('조금 셌어요', q.x, q.y - 70, 30); q0 = null; p.dead = 1; S.hush(); out(q); }
    }
  }
  /* 코팩이 떨어질 때: 잘 굳혔을수록 많이 붙어 나옴. 남은 건 흡입기 몫 */
  function packOut(ql) { const m = left('m'), keep = Math.round(m.length * (1 - ql)); m.forEach((q, i) => { if (i < keep) { q.k = 'f'; q.r = R(3.2, 4.2); q.hp = .1; } else { q.st = 2; disc(q.x, q.y, 40, (k, d) => { L[k] += (.6 - L[k]) * (1 - d) * .7 * (L[k] < .6); D[k] = Math.max(D[k], .16 * (1 - d)); }); } }); U.dirty(); big(`${m.length - keep}개 쏙!`); S.chime(); tl = ''; mark(); step('피지에 맞는 도구 고르기'); count(); }
  /* ── 그리기 ── */
  const plug = (q, o) => { const h = q.len * o, n = Math.max(5, h / 9 | 0), at = (u) => [Math.sin(u * 2.6 + q.cv) * 7 * u, -h * u]; x.lineCap = 'round'; for (const [d, c, e] of q.k === 'h' ? [[0, '#231c1e', .55]] : q.k === 'r' ? [[0, '#4a2c20', 1], [-1.2, '#7d523c', .6], [-2, '#b08468', .22]] : [[0, '#c9a878', 1], [-1.2, '#f6e7bf', .72], [-2.2, '#fffbe9', .26]]) { x.strokeStyle = c; for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n); x.lineWidth = q.r * 2 * e * (q.k === 'h' ? .6 : (.82 + .22 * Math.sin(i * 1.7 + q.cv * 5)) * (1.05 - .35 * (i / n))); x.beginPath(); x.moveTo(a[0] + d, a[1]); x.lineTo(b[0] + d, b[1]); x.stroke(); } } if (q.k !== 'h') { const t = at(1); x.fillStyle = '#3a2a20'; x.beginPath(); x.arc(t[0], t[1], q.r * .7, 0, 7); x.fill(); } return at(1); };
  const ell = (X, Y, a, b, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, 7); x.fill(); };
  function under(ph) {
    if (ph === 'spread' || ph === 'ripe' || ph === 'peel') return;
    for (const q of P) {
      if (q.st === 2) { if (q.k !== 'm') ell(q.x, q.y, q.r * .75, q.r * .55, 'rgba(150,60,40,.38)'); continue; }
      if (q.k === 'm') { ell(q.x, q.y, q.r * 1.7, q.r * 1.4, 'rgba(255,240,210,.55)'); ell(q.x, q.y, q.r, q.r * .8, 'rgba(96,62,40,.8)'); }
      else if (q.k === 's') { ell(q.x + 3, q.y + 6, q.r * 1.7, q.r * 1.4, 'rgba(130,44,26,.34)'); const g = x.createRadialGradient(q.x - q.r * .5, q.y - q.r * .6, 1, q.x, q.y, q.r * 1.55); g.addColorStop(0, '#fffdf2'); g.addColorStop(.4, '#ffeccb'); g.addColorStop(.8, 'rgba(238,150,118,.9)'); g.addColorStop(1, 'rgba(226,120,92,0)'); x.fillStyle = g; x.beginPath(); x.arc(q.x, q.y, q.r * (1.55 + q.e * .5), 0, 7); x.fill(); }
      else if (q.k === 'h') { ell(q.x + 1, q.y + 2, 13, 11, 'rgba(190,70,54,.42)'); x.strokeStyle = '#231c1e'; x.lineWidth = 3; x.lineCap = 'round'; if (!q.e) { x.beginPath(); x.arc(q.x, q.y, 7, .4, 4.6); x.stroke(); } }
      else { const c = q.k === 'c'; ell(q.x + 1, q.y + 2, q.r * 1.7, q.r * 1.4, 'rgba(120,50,30,.35)'); ell(q.x, q.y, q.r * (c ? 1.3 : 1.2), q.r * (c ? 1.1 : 1.05), c ? '#d9b27a' : '#4a3226'); ell(q.x, q.y, q.r * (c ? .8 : .9), q.r * .7, c ? '#7a5638' : '#2f1f18'); ell(q.x - q.r * .3, q.y - q.r * .3, q.r * .4, q.r * .28, c ? '#f4dcae' : '#8a674c'); }
    }
    RU.under(P);
    for (const q of P) if (q.st === 1 && !RU.ripe(q) && q.e > 0 && q.k !== 's' && q.k !== 'm') { const o = q.k === 'd' || q.k === 'h' || q.k === 'r' ? cl(q.e / q.len, 0, 1) : q.e; x.save(); x.translate(q.x, q.y); x.rotate(q.a); const t = plug(q, Math.max(.06, o)); q.tip = [q.x + t[0] * Math.cos(q.a) - t[1] * Math.sin(q.a), q.y + t[0] * Math.sin(q.a) + t[1] * Math.cos(q.a)]; x.restore(); }
  }
  const metal = (a, b) => { const g = x.createLinearGradient(0, a, 0, b); g.addColorStop(0, '#fbfcff'); g.addColorStop(.45, '#cfd5e4'); g.addColorStop(.6, '#eef1f8'); g.addColorStop(1, '#98a1ba'); return g; };
  const grip = (w, l) => { x.fillStyle = '#1746c9'; x.beginPath(); x.roundRect(-w / 2, 0, w, l, w * .45); x.fill(); x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(-w * .3, 16, w * .2, l - 40, 5); x.fill(); };
  function tweezer(X, Y, open) { x.save(); x.translate(X, Y); x.rotate(-.72); for (const s of [-1, 1]) { x.save(); x.rotate(s * (.018 + open * .07)); x.fillStyle = metal(-30, 30); x.strokeStyle = '#7b86a4'; x.lineWidth = 2; x.beginPath(); x.moveTo(s * 1.5, 0); x.lineTo(s * 9, 10); x.quadraticCurveTo(s * 30, 200, s * 26, 330); x.lineTo(s * 4, 330); x.quadraticCurveTo(s * 8, 160, s * 1.5, 0); x.fill(); x.stroke(); x.restore(); } x.translate(0, 300); grip(64, 720); x.restore(); }
  function scraper() { const an = Math.atan2(bl.uy, bl.ux) - Math.PI / 2; x.save(); x.translate(bl.x, bl.y); x.save(); x.rotate(an); x.fillStyle = 'rgba(90,28,16,.24)'; x.beginPath(); x.roundRect(-60, -16, 128, 40, 12); x.fill(); x.fillStyle = metal(-34, 10); x.strokeStyle = '#7b86a4'; x.lineWidth = 2; x.beginPath(); x.moveTo(-58, 6); x.quadraticCurveTo(0, 15, 58, 6); x.lineTo(44, -34); x.lineTo(-44, -34); x.closePath(); x.fill(); x.stroke(); for (let i = 0; i < Math.min(26, pile); i++) { const u = (i * 37 % 92) - 46, v = 10 - (i * 13 % 17); x.save(); x.translate(u, v); x.rotate(i * 2.1); x.fillStyle = i % 4 ? '#f3dfae' : '#d8b57c'; x.beginPath(); x.roundRect(-9, -3.4, 18, 6.8, 3.4); x.fill(); x.fillStyle = '#5a3c28'; x.beginPath(); x.arc(8, 0, 2.7, 0, 7); x.fill(); x.restore(); } x.restore(); x.rotate(-.5); x.translate(0, 30); x.fillStyle = metal(0, 100); x.fillRect(-10, -24, 20, 130); x.translate(0, 90); grip(54, 700); x.restore(); }
  function over(p, a, U2) {
    if (!on) return; const t = U.tm(); if (RU.boss() || fin) return RU.over(p); over1(p, a, U2); RU.over(p);
  }
  function over1(p, a, U2) {
    const t = U.tm();
    if (tl === 'vac') { const D2 = U.dpr(); x.save(); x.setTransform(D2, 0, 0, D2, 14 * D2, (U.top() + 122) * D2); x.fillStyle = 'rgba(255,247,230,.95)'; x.beginPath(); x.roundRect(0, 0, 58, 92, 16); x.fill(); x.beginPath(); x.roundRect(7, 18, 44, 67, 11); x.fillStyle = '#e4eefb'; x.fill(); x.save(); x.clip(); const n = Math.min(70, jar); for (let i = 0; i < n; i++) { x.save(); x.translate(12 + i * 29 % 34, 80 - (i / 8 | 0) * 6.5 + (i * 7 % 5)); x.rotate(i * 1.9); x.fillStyle = i % 3 ? '#f0dba8' : '#c79e68'; x.beginPath(); x.roundRect(-4.5, -2, 9, 4, 2); x.fill(); x.restore(); } x.restore(); x.fillStyle = '#1746c9'; x.beginPath(); x.roundRect(11, 5, 36, 11, 5); x.fill(); x.restore(); }
    if (!p) { if (tl === 'pin' || tl === 'loop') { const q = nearest([430, 850], 900, tl === 'pin' ? 'dhr' : 's'); if (q) { const e = (t * .9) % 1; x.strokeStyle = '#fff3a8'; x.lineWidth = 6; x.globalAlpha = 1 - e * .6; x.beginPath(); x.arc(q.x, q.y, 24 + (1 - e) * 40, 0, 7); x.stroke(); x.globalAlpha = 1; } } return; }
    if (p.dead) return; if (RU.fever()) { x.strokeStyle = '#ffd63a'; x.lineWidth = 9; x.beginPath(); x.arc(a[0], a[1], 92 + Math.sin(t * 30) * 5, 0, 7); x.stroke(); U2.tool('aqua', 66, 66, a[0], a[1], .8, 0, 208, 22, 780); return; }
    if (tl === 'vac') { x.strokeStyle = hold > .8 ? '#ff8b6b' : '#ffd63a'; x.lineWidth = 5; x.beginPath(); x.arc(a[0], a[1], 42 + lv * 4 + Math.sin(t * 40) * 1.5, 0, 7); x.stroke(); U2.tool('aqua', 66, 66, a[0], a[1], .5, 0, 208, 22, 780); }
    if (tl === 'scr') { if (bl.load > .3 || bl.slip) { x.strokeStyle = bl.slip ? '#ff8b6b' : '#ffd63a'; x.lineWidth = 6; x.beginPath(); x.moveTo(bl.x, bl.y); x.lineTo(a[0], a[1]); x.stroke(); } scraper(); }
    if (tl === 'pin') { const q = q0, tp = q ? (q.e > 6 && q.tip ? q.tip : [q.x, q.y - 4]) : a; if (q) { const c = q.tn > .72 ? '#ff6b4a' : q.tn > .42 ? '#ffd63a' : '#7be08a'; x.strokeStyle = 'rgba(18,36,94,.35)'; x.lineWidth = 13; x.beginPath(); x.arc(q.x, q.y, 42, -1.57, 4.71); x.stroke(); x.strokeStyle = c; x.lineWidth = 9; x.beginPath(); x.arc(q.x, q.y, 42, -1.57, -1.57 + 6.283 * cl(q.e / q.len, 0, 1)); x.stroke(); if (q.tn > .72) { x.fillStyle = 'rgba(255,107,74,.22)'; x.beginPath(); x.arc(q.x, q.y, 58, 0, 7); x.fill(); } } tweezer(tp[0], tp[1], q ? 0 : 1); }
    if (tl === 'loop') { if (q0) U2.ring(q0.x, q0.y, q0.z, ...zone(q0)); U2.tool('loop', 70, 54, q0 ? q0.x : a[0], q0 ? q0.y : a[1], .92, 0, 134, 6, 764); }
  }
  /* 봇: 지금 할 일 */
  const peek = () => { if (!on) return null; const ru = RU.live() ? RU.peek() : {}; if (ru.boss || ru.wait || !left().length) return { ...ru, need: 'vac', tl, pts: [[0, 0, 0, 'f']], n: 0 }; const k = tl && left(TOOLS[tl][1]).length ? tl : toolFor((left()[0] || { k: 'f' }).k); return { ...ru, need: k, tl, inz: !!(q0 && tl === 'loop' && q0.z > zone(q0)[0] + .04), n: left().length, pts: left(TOOLS[k][1]).filter((q) => !RU.ripe(q)).map((q) => [q.x, q.y, q.len - q.e, q.k]) }; };
  return { init, tweezer, hairs, roots, flakes: (n, s, l) => only('c', n, s, l), shuts: (n, s, l) => only('s', n, s, l), juice: (n, s, l) => only('f', n, s, l), start, set, down, up, tick, under, over, packOut, peek, hide, count, time: (dt) => RU.time(dt), rush: RU, recard: () => RU.init(sv), reset() { RU.reset(); fin = 0; on = false; P = []; q0 = null; hide(); }, live: () => on, tl: () => tl, long: () => long, any: () => P.length };
}
