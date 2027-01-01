/* 피지 제거의 놀이 규칙
   ① 하나를 빼면 옆 피지가 밀려 부푼다 → 꽉 부푼 것을 톡 치면 연쇄로 터진다(더 부풀려 놓을수록 크게)
   ② 이어서 빼면 콤보가 쌓이고 소리가 올라간다 → 게이지가 차면 피버: 스치기만 해도 다 터진다
   ③ 마지막은 왕피지: 걸린 곳에서 팽팽하게 버티면 뚝 풀리고, 끝까지 뽑으면 느린 장면 */
import * as S from './sfx.js?v=b7bece93ec';
export function makeRush(U, H) {
  const { x, R, cl, jolt, big, say, step, pan, txt, disc, D, L, SN, SW, MW, C } = U, TAU = 6.2832;
  let on = false, cb = 0, ct = 0, cbT = 0, fv = 0, ft = 0, qu = [], ch = 0, cx = 0, cy = 0, wait = 0, after = null, B = null, stop = 0, slow = 0, t = 0, wv = 0, caught = 0, had = 0, sv = 1, told = 0, best = 0, white = 0; const G = [];
  const WIN = 2.4, FEV = 5;
  const reset = () => { on = false; cb = ct = fv = ft = ch = wait = stop = slow = told = best = white = caught = had = 0; qu = []; G.length = 0; after = B = null; };
  const init = (s) => { reset(); on = true; sv = s; };
  const ripe = (q) => q.pr >= 1 && q.st < 2;
  const swell = (q, n) => { if (q.st > 1 || q.k === 'm' || q.pr >= 1) return; q.pr = (q.pr || 0) + n * (q.k === 'd' ? .6 : 1); if (q.pr >= 1) { q.pr = 1; q.pt = t; S.ripe(pan(q.x)); if (!told) { told = 1; say('어, 옆에가 부풀어요!'); txt('톡 쳐서 터뜨리기!', q.x, q.y - 66, 36); } } };
  const glob = (X, Y, n, v, z = 1) => { for (let i = 0; i < n && G.length < 170; i++) { const a = R(-3, 0), s = R(.35, 1) * v; G.push({ x: X, y: Y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .25, r: R(3, 8) * z, l: R(3, 11) * z, a: R(0, 6), w: R(-9, 9), life: 1, c: Math.random() < .25 ? '#d9b27a' : Math.random() < .5 ? '#fff6d6' : '#f3dfae' }); } };
  /* 피지 하나가 빠질 때마다(어떤 방법이든) */
  function hit(q, boom) {
    cb++; ct = WIN; cbT = 1; if (!ft) { fv += (boom ? 1.5 : 1) / (H.total() * .66); if (fv >= 1 && !qu.length && !ch) fever(); }
    S.burst(cb, pan(q.x), boom || ft > 0); glob(q.x, q.y, boom ? 9 : 3, boom ? 820 : 420, boom ? 1.25 : .8);
    for (const p of H.left()) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 150) swell(p, boom ? .2 * (1 - d / 170) : .42 * (1 - d / 170)); }
  }
  function fever() { if (after) return; had = 1; ft = FEV; wv = .25; H.more(18); fv = 1; S.fever(); S.buzz([20, 30, 20, 30, 60]); big('피버!'); stop = .09; white = .5; U.punch(.05, 430, 760); say('으아, 다 나온다!'); step('마구 문지르기!'); }
  /* 톡: 부푼 것을 치면 이웃까지 */
  function tap(a, raw) {
    if (!on || B) return false; let q = null, bd = 1e9; for (const p of H.left()) if (ripe(p) && !p.qd) for (const [c, r] of [[raw || a, 62], [a, 46]]) { const d = Math.hypot(p.x - c[0], p.y - c[1]); if (d < r && d < bd) { bd = d; q = p; } }
    if (!q) return false; if (!qu.length) ch = 0; q.qd = 1; qu.push({ q, t: 0 }); told = 2; return true;
  }
  function boom(q) {
    if (q.st > 1) return; ch++; cx = q.x; cy = q.y; const k = Math.min(1, ch / 12); H.out(q, 'boom'); U.flash(q.x, q.y, 60 + k * 60); U.part({ t: 'ring', x: q.x, y: q.y, r: 40 + k * 40, k: 3.2, vx: 0, vy: 0 }); jolt(q.x, q.y, 120, 20 + k * 14); S.buzz(10 + k * 16 | 0); U.punch(.012 + k * .012, q.x, q.y);
    let n = 0; for (const p of H.left()) if (!p.qd && ripe(p)) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 175) { p.qd = 1; qu.push({ q: p, t: .045 + d / 2600 + n++ * .012 }); } }
  }
  function chainEnd() {
    const n = ch; ch = 0; if (fv >= 1 && !ft) setTimeout(() => { if (on && !ft && !after) fever(); }, n > 2 ? 420 : 0); if (n > best) best = n; if (n < 3) return; big(`${n}연쇄!`); S.chain(n); if (n >= 6) { stop = .07; white = Math.min(.6, n / 30); U.punch(Math.min(.09, .03 + n / 300), cx, cy); U.sparks(cx, cy, Math.min(26, n), '#fff3a8'); S.buzz([30, 20, 50]); say(n >= 14 ? '속이 다 뚫렸어요!!' : '우와, 한꺼번에!'); }
  }
  function sweep(a, b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 34)); for (const q of H.left()) if (!q.qd) for (let i = 1; i <= n; i++) { const X = a[0] + (b[0] - a[0]) * i / n, Y = a[1] + (b[1] - a[1]) * i / n; if (Math.hypot(q.x - X, q.y - Y) < 92) { q.qd = 1; qu.push({ q, t: qu.length * .018 }); break; } } }
  /* ── 왕피지 ── */
  function finish(f) { if (!had) { H.resume(); fv = 1; if (!qu.length && !ch) fever(); else H.more(6); return; } after = f; wait = .55; }
  function spawn() {
    const bx = U.box(); let b = null, bs = -1e9; for (let i = 0; i < 1500; i++) { const X = R(Math.max(bx[0], 220), Math.min(bx[2], 640)), Y = R(Math.max(bx[1], 620), Math.min(bx[3], 980)), j = (Y / C | 0) * MW + (X / C | 0); if (!(SN[j] > .97)) continue; let ok = 0; for (const [u, v] of [[60, 0], [-60, 0], [0, 60], [0, -60]]) ok += SN[((Y + v) / C | 0) * MW + ((X + u) / C | 0)] > .9; const s = ok * 200 - Math.abs(Y - 800) * .4 - Math.abs(X - 430) * .1 + R(0, 90); if (s > bs) { bs = s; b = [X, Y]; } }
    B = { x: b ? b[0] : 430, y: b ? b[1] : 820, e: 0, len: 250 + sv * 30, mm: [26, 34, 43][sv - 1] + R(0, 7), g: 0, hp: 1, tn: 0, b0: 0, e0: 0, in: 0, ang: 0, st: 0, end: 0, grab: null, cv: R(-1, 1), sh: 0, pu: 0 };
    U.hide(); S.boss(); S.buzz([60, 40, 90]); big('왕피지 등장!'); say('어? 뭔가 큰 게 올라와요…'); step('꽉 잡고 쭈욱 당기기'); U.cam(1.55, B.x, B.y); jolt(B.x, B.y, 150, 30); stop = .05;
  }
  const GATE = [.26, .55, .86];
  function grab(a, raw) { if (!B || B.end || B.in < 1) return; const d = Math.min(Math.hypot(a[0] - B.tx, a[1] - B.ty), raw ? Math.hypot(raw[0] - B.tx, raw[1] - B.ty) : 1e9, Math.hypot(a[0] - B.x, a[1] - B.y)); if (d > 130) return; B.grab = [a[0], a[1]]; B.b0 = 0; B.e0 = B.e; S.stick(0); S.buzz(12); }
  function drop() { if (B) { B.grab = null; B.tn = 0; } S.loop('peel', 0); S.loop('hum', 0); }
  function bossTick(dt, p, a) {
    B.in = Math.min(1, B.in + dt * 1.7); B.sh = Math.max(0, B.sh - dt * 4); if (B.end) return ending(dt);
    if (!B.grab || !p || p.dead) { B.tn *= Math.exp(-dt * 9); return; }
    const pl = Math.hypot(a[0] - B.grab[0], a[1] - B.grab[1]); if (pl > 8) { const q = Math.atan2(a[0] - B.grab[0], -(a[1] - B.grab[1])), d = Math.atan2(Math.sin(q - B.ang), Math.cos(q - B.ang)); B.ang += d * Math.min(1, dt * 9); }
    const gt = GATE[B.g], at = gt ? gt * B.len : B.len; let w = B.e0 + (pl - B.b0) * 1.7;
    if (w < at || !gt) { const o = B.e; B.e = Math.min(at, Math.max(B.e, Math.min(w, B.e + dt * 520))); B.tn = cl((w - B.e) / 120, 0, .5); if ((B.e / 12 | 0) > (o / 12 | 0)) { S.tear(.35 + B.g * .2, pan(B.x)); S.buzz(6); } S.loop('peel', B.e > o ? .16 : .02, 380 + B.g * 130); if (B.e >= B.len - .5) finale(); return; }
    /* 걸린 곳: 팽팽한 칸에서 버티면 풀림. 심한 것은 꿈틀거려 힘을 늦춰야 함 */
    if (B.hp === 1 && B.e < at) { B.e = at; S.stick(0); S.buzz(20); if (!caught) txt('걸렸다! 버텨요', B.x, B.y + 130, 32); caught = 1; } B.pu = sv > 1 && B.g > 0 ? Math.max(0, Math.sin(t * 3.6)) ** 3 * (.16 + sv * .05) : 0;
    B.tn = cl((pl - B.b0 - (at - B.e0) / 1.7) / 125, 0, 1.2) + B.pu; B.sh = Math.max(B.sh, B.tn * .5); jolt(B.x, B.y, 150, 12 + B.tn * 26 + Math.sin(t * 60) * 3); S.loop('hum', .05 + B.tn * .07, 120 + B.tn * 420 + (1 - B.hp) * 160); S.loop('peel', .03 + B.tn * .1, 300 + B.tn * 600);
    if (B.tn > 1.02) { B.e = Math.max(0, B.e - B.len * .06); B.grab = null; B.tn = 0; B.hp = Math.min(1, B.hp + .25); p.dead = 1; S.snap(); S.buzz([30, 20]); S.hush(); U.skill(0); txt('미끌! 살짝 늦춰요', B.x, B.y - 130, 32); return; }
    if (B.tn > .3) { const o = B.hp; B.hp -= dt * (.55 + B.tn) / (.55 + sv * .12); if ((o * 7 | 0) > (B.hp * 7 | 0)) { S.crackle(30, pan(B.x)); S.buzz(8); glob(B.x, B.y, 2, 300, .8); } }
    if (B.hp <= 0) { B.g++; B.hp = 1; B.b0 = pl; B.e = Math.min(B.len * .96, B.e + B.len * .09); B.e0 = B.e; B.sh = 1; stop = .07; U.skill(1); S.crack(B.g); S.buzz([40, 20, 30]); U.punch(.045, B.x, B.y); glob(B.x, B.y, 12, 620); U.flash(B.x, B.y, 110); big(['', '뚝!', '뚜둑!', '거의 다!'][B.g]); if (B.g === 2) say('으… 뿌리가 움직여요!'); }
  }
  function finale() { B.end = .0001; B.grab = null; B.tn = 0; S.hush(); S.king(); S.buzz([80, 30, 40, 30, 120]); stop = .13; slow = 1.15; white = .95; U.flash(B.x, B.y, 260); glob(B.x, B.y, 60, 1250, 1.7); U.sparks(B.x, B.y, 30, '#fff3a8'); jolt(B.x, B.y, 230, 44); U.punch(.12, B.x, B.y); for (let i = 0; i < 3; i++) U.part({ t: 'ring', x: B.x, y: B.y, r: 90 + i * 70, k: 1.8 - i * .3, vx: 0, vy: 0 }); disc(B.x, B.y, 120, (k, d) => { D[k] = Math.max(D[k], (1 - d * d) * .6 * SN[k]); }); U.dirty(); U.skill(1); U.king(+B.mm.toFixed(1), best); }
  function ending(dt) { const o = B.end; B.end += dt; if (o < .34 && B.end >= .34) { big(`${B.mm.toFixed(1)}mm!`); say('헉… 그게 제 얼굴에서 나왔다고요?'); S.chain(20); } if (o < .9 && B.end >= .9) U.cam(1, B.x, B.y); if (B.end > 1.75) { B = null; const f = after; after = null; on = false; f(); } }
  /* 한 걸음. true 면 도구 대신 여기서 처리함 */
  function tick(dt, p, a, last) {
    if (!on) return false; t += dt; cbT = Math.max(0, cbT - dt * 5); white = Math.max(0, white - dt * 2.6); if (ct > 0 && !qu.length && (ct -= dt) <= 0) { cb = 0; }
    for (let i = G.length - 1; i >= 0; i--) { const g = G[i]; g.vy += 1900 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.a += g.w * dt; g.life -= dt * .9; if (g.life <= 0) G.splice(i, 1); }
    if (qu.length) { for (const o of qu) o.t -= dt; const r = qu.filter((o) => o.t <= 0); qu = qu.filter((o) => o.t > 0); for (const o of r) boom(o.q); if (!qu.length && !ft) chainEnd(); }
    if (B) { bossTick(dt, p, a); return true; }
    if (after) { if (!qu.length && (wait -= dt) <= 0) { if (ch) chainEnd(); ft = 0; spawn(); } return true; }
    if (ft > 0) { ft -= dt; if (ft > 1.1 && (wv -= dt) <= 0) { wv = .55; H.more(Math.max(4, 26 - H.left().length)); } fv = Math.max(0, ft / FEV); ct = WIN; if (p) { sweep(last, a); jolt(a[0], a[1], 120, -14 + Math.sin(t * 50) * 4); S.loop('cream', .16, 900 + Math.sin(t * 9) * 300); S.loop('hum', .05, 220 + cb * 4); } if (ft <= 0) { ft = fv = 0; S.hush(); ch = 0; /* 올라온 것 중 남은 건 한꺼번에 */ const r = H.left().filter((q) => q.x2 && !q.qd); r.forEach((q, i) => { q.qd = 1; qu.push({ q, t: i * .03 }); }); H.help(); } return true; }
    return false;
  }
  const time = (dt) => { if (stop > 0) { stop -= dt; return dt * .04; } if (slow > 0) { slow -= dt; return dt * (slow > .35 ? .3 : .3 + .7 * (1 - slow / .35)); } return dt; };
  /* ── 그리기 ── */
  const ell = (X, Y, a, b, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, 7); x.fill(); };
  function under(P) {
    if (!on) return;
    for (const q of P) { if (q.st > 1 || !(q.pr > .25)) continue; const u = cl((q.pr - .25) / .75, 0, 1), rp = q.pr >= 1, w = rp ? 1 + Math.sin(t * 11 + q.x) * .09 + Math.max(0, .35 - (t - q.pt) * 1.6) : 1, r = (8 + 15 * u) * w; ell(q.x + 2, q.y + 5, r * 1.5, r * 1.3, `rgba(190,60,44,${.18 + .22 * u})`); const g = x.createRadialGradient(q.x - r * .35, q.y - r * .45, r * .08, q.x, q.y, r * 1.12); g.addColorStop(0, '#fff'); g.addColorStop(.35, rp ? '#fff4c4' : '#ffe9cf'); g.addColorStop(.72, rp ? '#ffd27a' : '#f6b79a'); g.addColorStop(1, rp ? 'rgba(240,120,84,.9)' : 'rgba(236,140,116,.0)'); x.fillStyle = g; x.beginPath(); x.arc(q.x, q.y, r * 1.12, 0, 7); x.fill(); if (rp) { ell(q.x - r * .36, q.y - r * .44, r * .26, r * .17, 'rgba(255,255,255,.95)'); const e = (t * 1.5 + q.y * .01) % 1; x.strokeStyle = `rgba(255,214,58,${.85 * (1 - e)})`; x.lineWidth = 4; x.beginPath(); x.arc(q.x, q.y, r * 1.2 + e * 20, 0, 7); x.stroke(); } }
    if (B) king();
  }
  /* 왕피지 몸통: 구불한 길을 따라 마디가 있는 굵은 기둥 */
  function body(h, r, al) { const n = Math.max(3, h / 7 | 0), at = (u) => [Math.sin(u * 3.1 + B.cv) * 15 * u, -h * u]; x.lineCap = 'round'; for (const [d, c, e] of [[3, 'rgba(110,60,30,.35)', 1.1], [0, '#c79a5e', 1], [-2.5, '#efd69c', .82], [-5, '#fbeec6', .52], [-7.5, '#fffdf0', .17]]) { x.strokeStyle = c; for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), k = .84 + .13 * Math.sin(i * .9 + B.cv * 4) + .05 * Math.sin(i * 2.3); x.lineWidth = r * 2 * e * k * (1.06 - .3 * i / n) * (1 - (i < 3 ? B.tn * .16 : 0)); x.beginPath(); x.moveTo(a[0] + d, a[1]); x.lineTo(b[0] + d, b[1]); x.stroke(); } } const q = at(1); ell(q[0], q[1], r * .62, r * .55, '#4a3324'); ell(q[0] - r * .2, q[1] - r * .18, r * .2, r * .13, '#a37f58'); return q; }
  function king() {
    const s = B.in < 1 ? 1 + Math.sin(B.in * 9) * (1 - B.in) * .5 : 1, r = 50 * Math.min(1, B.in * 1.8) * s * (1 + Math.sin(t * 5) * .025 + B.tn * .07), jx = B.sh ? Math.sin(t * 70) * 4 * B.sh : 0, X = B.x + jx, Y = B.y;
    if (B.end) { const u = Math.max(0, 1 - B.end * 1.3); ell(X, Y, 16 + 14 * u, 12 + 10 * u, 'rgba(120,36,26,.85)'); ell(X, Y + 3, 9 + 9 * u, 6 + 6 * u, 'rgba(60,14,10,.8)'); return; }
    const g0 = x.createRadialGradient(X, Y, r * .5, X, Y, r * 2.3); g0.addColorStop(0, 'rgba(214,62,44,.62)'); g0.addColorStop(1, 'rgba(214,62,44,0)'); x.fillStyle = g0; x.beginPath(); x.arc(X, Y, r * 2.3, 0, 7); x.fill();
    const g = x.createRadialGradient(X - r * .4, Y - r * .5, r * .05, X, Y, r * 1.15); g.addColorStop(0, '#fff3e2'); g.addColorStop(.3, '#ffd6b0'); g.addColorStop(.72, '#f09a78'); g.addColorStop(1, 'rgba(214,92,66,.25)'); x.fillStyle = g; x.beginPath(); x.ellipse(X, Y, r * 1.12, r, 0, 0, 7); x.fill(); ell(X, Y, 25, 20, 'rgba(120,40,24,.75)');
    x.save(); x.translate(X, Y); x.rotate(B.ang); const q = body(18 + B.e * (1 + B.tn * .07), 19, 1); x.restore(); B.tx = X + q[0] * Math.cos(B.ang) - q[1] * Math.sin(B.ang); B.ty = Y + q[0] * Math.sin(B.ang) + q[1] * Math.cos(B.ang);
    x.strokeStyle = 'rgba(160,54,36,.75)'; x.lineWidth = 7; x.beginPath(); x.ellipse(X, Y + 2, 24, 17, 0, .1, 3.04); x.stroke();
  }
  function over(p) {
    if (!on) return; for (const g of G) { x.save(); x.translate(g.x, g.y); x.rotate(g.a); x.globalAlpha = Math.min(1, g.life * 2.5); x.fillStyle = 'rgba(120,70,30,.35)'; x.beginPath(); x.roundRect(-g.r + 1.5, -g.l / 2 + 2, g.r * 2, g.l + g.r, g.r); x.fill(); x.fillStyle = g.c; x.beginPath(); x.roundRect(-g.r, -g.l / 2, g.r * 2, g.l + g.r, g.r); x.fill(); x.restore(); } x.globalAlpha = 1;
    if (B && B.in >= 1) {
      if (B.end) { /* 빠져나온 왕피지가 천천히 돌며 눈앞으로 */ const u = cl(B.end / 1.5, 0, 1), z = 1 + u * 1.15; x.save(); x.translate(B.x + Math.sin(B.ang) * 130 * u + 20 * u, B.y - 210 * u - 20 + 300 * Math.max(0, u - .6) ** 2 * 4); x.rotate(B.ang + u * 2.4); x.scale(z, z); x.globalAlpha = cl((1 - u) * 5, 0, 1); x.translate(0, B.len * .5); body(B.len, 20, 1); x.restore(); x.globalAlpha = 1; }
      else { U.tweezer(B.tx, B.ty - 2, B.grab ? 0 : 1); const c = B.tn > .85 ? '#ff6b4a' : B.tn > .3 ? '#7be08a' : '#ffd63a', R0 = 92; x.lineCap = 'round'; x.strokeStyle = 'rgba(18,36,94,.35)'; x.lineWidth = 15; x.beginPath(); x.arc(B.x, B.y, R0, 2.36, 7.07); x.stroke(); x.strokeStyle = 'rgba(123,224,138,.55)'; x.beginPath(); x.arc(B.x, B.y, R0, 2.36 + 4.71 * .3, 2.36 + 4.71 * .85); x.stroke(); if (B.tn > .01) { x.strokeStyle = c; x.lineWidth = 11; x.beginPath(); x.arc(B.x, B.y, R0, 2.36, 2.36 + 4.71 * cl(B.tn, .01, 1)); x.stroke(); } if (!B.grab) { const e = (t * .9) % 1; x.globalAlpha = 1 - e; x.strokeStyle = '#fff3a8'; x.lineWidth = 7; x.beginPath(); x.moveTo(B.tx, B.ty - 40 - e * 110); x.lineTo(B.tx, B.ty - 90 - e * 110); x.moveTo(B.tx - 20, B.ty - 70 - e * 110); x.lineTo(B.tx, B.ty - 92 - e * 110); x.lineTo(B.tx + 20, B.ty - 70 - e * 110); x.stroke(); x.globalAlpha = 1; } }
    }
    /* 화면에 붙는 것: 피버 빛살 · 번쩍 · 콤보 */
    const d2 = U.dpr(), [W, Hh] = U.scr(); x.save(); x.setTransform(d2, 0, 0, d2, 0, 0);
    if (ft > 0) { const k = Math.min(1, ft * 2), X = W / 2, Y = Hh * .5; x.globalAlpha = .34 * k; x.fillStyle = '#ffd63a'; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * .8, l = Hh; x.beginPath(); x.moveTo(X + Math.cos(a) * W * .5, Y + Math.sin(a) * Hh * .33); x.lineTo(X + Math.cos(a - .1) * l, Y + Math.sin(a - .1) * l); x.lineTo(X + Math.cos(a + .1) * l, Y + Math.sin(a + .1) * l); x.fill(); } x.globalAlpha = 1; x.strokeStyle = `hsla(${44 + Math.sin(t * 12) * 9},100%,58%,${.95 * k})`; x.lineWidth = 9; x.strokeRect(4, 4, W - 8, Hh - 8); }
    if (white > .01) { x.fillStyle = `rgba(255,252,235,${Math.min(.85, white)})`; x.fillRect(0, 0, W, Hh); }
    if (!B) { const X = W - 16, Y = U.top() + 26, w = 104; x.textAlign = 'right'; x.lineJoin = 'round'; if (cb > 2) { const z = 1 + cbT * .28, s = Math.min(58, 36 + cb * .35); x.save(); x.translate(X, Y + 30 + s * .74); x.scale(z, z); x.font = `900 ${s}px P,sans-serif`; x.strokeStyle = '#12245e'; x.lineWidth = 9; x.strokeText(cb, 0, 0); x.fillStyle = ft ? '#fff' : cb > 40 ? '#ff8b6b' : '#ffd63a'; x.fillText(cb, 0, 0); x.restore(); x.font = '900 15px P,sans-serif'; x.strokeStyle = '#12245e'; x.lineWidth = 5; x.strokeText('콤보', X, Y + 50 + s * .74); x.fillStyle = '#fff7e6'; x.fillText('콤보', X, Y + 50 + s * .74); }
      x.fillStyle = '#12245e'; x.beginPath(); x.roundRect(X - w, Y, w, 17, 9); x.fill(); x.fillStyle = '#3a4a86'; x.beginPath(); x.roundRect(X - w + 3, Y + 3, w - 6, 11, 6); x.fill(); const v = cl(fv, 0, 1); if (v > .02) { x.fillStyle = ft ? `hsl(${40 + Math.sin(t * 14) * 14},100%,60%)` : '#ffd63a'; x.beginPath(); x.roundRect(X - w + 3, Y + 3, Math.max(11, (w - 6) * v), 11, 6); x.fill(); } x.textAlign = 'center'; x.font = '900 11px P,sans-serif'; x.fillStyle = v > .5 ? '#12245e' : '#fff7e6'; x.fillText('피버', X - w / 2, Y + 12.5); }
    x.restore();
  }
  return { init, reset, hit, tap, grab, drop, tick, time, under, over, finish, ripe, live: () => on, fever: () => ft > 0, boss: () => B, best: () => best, chaining: () => qu.length > 0, peek: () => ({ ripe: H.left().filter((q) => ripe(q) && !q.qd).map((q) => [q.x, q.y]), fev: ft > 0, cb, best, boss: B ? [B.tx || B.x, B.ty || B.y, B.in >= 1 && !B.end ? 1 : 0, B.tn, B.g] : null, wait: !!after && !B }) };
}
