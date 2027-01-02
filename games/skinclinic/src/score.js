/* 점수 · 별 · 손기술 카드 · 황금 알
   ① 점수 = 한 일의 양 × 콤보 배수 × 피버. 한 시술의 일 양은 1 안팎으로 맞춰져 있어(게이지와 같은 값) 시술이 달라도 견줄 수 있음
   ② 별 3개: 목표 점수의 40% · 70% · 100%. 못 받아도 시술은 끝까지 감(벌 없음)
   ③ 카드: 큰 시술 앞에서 세 장 중 하나. 그날 내내 쌓이고 다음 날 비워짐
   ④ 황금 알: 가끔 나타나 도망 다님. 쫓으면 돈과 피버, 그 사이 콤보가 식을 수 있음 */
import * as S from './sfx.js?v=bdd0091d38';
import { IC } from './icons.js?v=bdd0091d38';
const ZONE = ['mole', 'rej', 'btx', 'pot', 'inm'], LINK = ['black', 'spot', 'carbon', 'pico', 'hair', 'aqua', 'peel', 'rej', 'pot', 'inm', 'therma'];
/* n 이름 · v 단계마다 보이는 값 · r 1 이면 희귀 · on 이 시술에서 쓸모 있나 · mx 몇 장까지 */
export const CARDS = {
  fevt: { n: '긴 피버', ic: 'sun', v: (l) => `피버 +${(l * 1.5).toFixed(1)}초`, mx: 3 },
  fevg: { n: '빠른 예열', ic: 'coal', v: (l) => `피버가 ${l * 35}% 빨리`, mx: 3 },
  link: { n: '큰 폭발', ic: 'pins', v: (l) => `연쇄가 ${l * 30}% 멀리`, mx: 3, on: LINK },
  crit: { n: '번뜩이는 손', ic: 'star', v: (l) => `${l * 9}% 확률로 점수 5배`, mx: 3 },
  win: { n: '느긋한 콤보', ic: 'lens', v: (l) => `콤보가 ${(l * 1.5).toFixed(1)}초 더 버팀`, mx: 2 },
  king: { n: '마무리 장인', ic: 'tool', v: (l) => `마지막 한 방 점수 +${l * 60}%`, mx: 3 },
  gold: { n: '황금 눈', ic: 'drop', v: (l) => `황금 알이 ${l + 1}배 자주`, mx: 2 },
  perf: { n: '정확한 손', ic: 'syr', v: (l) => `딱 맞추면 콤보 +${l * 5}`, mx: 3, on: ZONE },
  tip: { n: '두둑한 별', ic: 'card', v: (l) => `별로 버는 돈 +${l * 50}%`, mx: 2 },
  guard: { n: '콤보 방패', ic: 'mask', v: (l) => `끊겨도 ${l}번 지켜 줌`, mx: 2 },
  fevx: { n: '불붙은 손', ic: 'laser', v: (l) => `피버 점수 ${l + 2}배`, mx: 2, r: 1 },
  start: { n: '예열된 손', ic: 'hair', v: (l) => `콤보 ${l * 25}에서 시작`, mx: 2 },
  ready: { n: '바로 피버', ic: 'led', v: () => '시작하자마자 피버', mx: 1, r: 1 },
  auto: { n: '멈추지 않는 손', ic: 'wave', v: () => '60콤보마다 피버', mx: 1, r: 1 },
};
export const BASIC = 7, ORDER = Object.keys(CARDS);
/* 지금 시술에 걸린 카드 단계 */
export const M = {}; export function setCards(l) { for (const k of ORDER) M[k] = 0; for (const k of l) if (k in M) M[k]++; M.all = l.slice(); } setCards([]);
/* 세 장 뽑기: 이 시술에 쓸모 있고 아직 덜 쌓인 것. 희귀는 드물게 */
export function deal(op, have, open, not = []) {
  const lv = (k) => have.filter((q) => q === k).length, ok = ORDER.slice(0, BASIC + open).filter((k) => { const c = CARDS[k]; return lv(k) < c.mx && (!c.on || c.on.includes(op)); }), w = (k) => (CARDS[k].r ? .35 : 1) * (lv(k) ? 1.25 : 1) * (not.includes(k) ? .15 : 1), o = [];
  while (o.length < 3 && ok.length) { let s = ok.reduce((a, k) => a + w(k), 0) * Math.random(), i = 0; while (i < ok.length - 1 && (s -= w(ok[i])) > 0) i++; o.push(ok.splice(i, 1)[0]); } return o;
}
/* 증상마다 봇이 카드 없이 낸 점수(천). 이 값으로 나눠 어느 시술이든 숫자 크기가 비슷하게 나오게 함. 시술 규칙을 바꾸면 bot.mjs 로 다시 잴 것 */
const RAW = { spot: { lent: 8.5, freck: 4.5, kera: 7.4 }, mole: { raise: 2.7, flat: 3.4, root: 2.7 }, rej: { dry: 6.5, fine: 9.2, loose: 6 }, aqua: { flake: 30.3, oil: 16.2, thirst: 38.5 }, black: { fine: 11.2, clog: 8.7, deep: 11.1, shut: 10, mat: 5.5 }, peel: { rough: 5.8, thin: 6.1, thick: 7.1 }, pico: { isle: 6.5, root: 6.1, mist: 7.8 }, btx: { fore: 4.4, glab: 4, crow: 4.6 }, carbon: { oil: 17.5, pore: 7.6, hot: 11.3 }, hair: { fine: 5.7, thick: 5.5, curl: 6.6 }, pot: { box: 5.6, ice: 3.1, roll: 7.2 }, therma: { eye: 5.7, jaw: 7, cheek: 6.7 }, inm: { fat: 3.8, skin: 2.2, both: 4.8 }, ult: { jaw: 7.9, thin: 6.3, brow: 4.6 } }, GOAL = 3800;
export const STEP3 = [.4, .7, 1];
const PT = {}; const p2 = (k) => PT[k] || (PT[k] = new Path2D(IC[k]));
export function makeScore(U) {
  const { x, R, cl, txt } = U; let on = false, shown = false, sc = 0, vis = 0, goal = 1, st = 0, pop = 0, sp = [0, 0, 0], pk = 0, mu = 1, gd = 0, E = null, et = 0, t = 0, op = '', told = 0, un = 500; const F = [];
  const reset = () => { on = shown = false; sc = vis = st = pop = pk = gd = 0; mu = 1; sp = [0, 0, 0]; E = null; F.length = 0; };
  const init = (o, ty, rounds, hard) => { reset(); on = true; op = o; told = 0; un = 3600 / (RAW[o]?.[ty] || 9); goal = Math.round(GOAL * (1 + (rounds - 1) * .95) * (1 + M.all.length * .08) * hard / 50) * 50; et = R(5, 8) / (1 + M.gold); };
  const give = (v) => { sc += v; pop = Math.min(1, pop + .35); while (st < 3 && sc >= goal * STEP3[st]) { sp[st] = 1; st++; S.ding(st * 2 + 1); S.buzz([16, 20, 16]); } };
  /* w 한 일의 양 · cb 지금 콤보 */
  function add(X, Y, w, cb, fev) { if (!on) return; mu = 1 + Math.min(2, cb / 50); let v = w * un * mu * (fev ? 2 + M.fevx : 1); if (pk) { v *= 1.5; pk = 0; } if (w > .004 && Math.random() < .03 + M.crit * .09) { v *= 5; F.push({ x: X, y: Y - 50, s: Math.round(v), l: 1 }); if (F.length > 5) F.shift(); S.ding(5); U.sparks(X, Y, 8, '#ffd63a'); } give(v); }
  const raw = (w) => { if (on) give(w * un * mu); };
  const perf = () => { pk = 1; };
  const boss = (q, X, Y) => { if (on) { const v = goal * .2 * q * (1 + M.king * .6); give(v); F.push({ x: X, y: Y - 130, s: Math.round(v), l: 1.3 }); } };
  /* ── 황금 알 ── */
  function spawn() { for (let i = 0; i < 300; i++) { const X = R(150, 710), Y = R(300, 1050), [a, b] = U.toScr(X, Y), [W, H] = U.scr(); if (a < 50 || a > W - 50 || b < U.top() + 110 || b > H - 190 || U.skin(X, Y) < .9) continue; const q = R(0, 6.28); E = { x: X, y: Y, a: q, l: 5, in: 0, s: R(0, 9) }; S.ripe(0); S.ding(4); if (!told) { told = 1; txt('잡아라!', X, Y - 62, 34); } return; } }
  function eggTick(dt, act, p, a) {
    if (!E) { if (act && (et -= dt) <= 0) { et = R(9, 14) / (1 + M.gold); spawn(); } return; }
    E.in = Math.min(1, E.in + dt * 5); E.l -= dt; if (E.l <= 0) { E = null; return; } if (E.l < 4.6) { E.a += R(-4, 4) * dt; const v = 125 * dt, X = E.x + Math.cos(E.a) * v, Y = E.y + Math.sin(E.a) * v, [u, w] = U.toScr(X, Y), [W, H] = U.scr(); if (U.skin(X, Y) < .6 || u < 40 || u > W - 40 || w < U.top() + 90 || w > H - 150) E.a += 2.1; else { E.x = X; E.y = Y; } }
    if (p && E.in > .6 && Math.min(Math.hypot(p.x - E.x, p.y - E.y), a ? Math.hypot(a[0] - E.x, a[1] - E.y) : 1e9) < 66) { const e = E; E = null; gd++; S.coin(); S.chain(6); S.buzz([20, 20, 40]); U.sparks(e.x, e.y, 20, '#ffd63a'); U.flash(e.x, e.y, 110); U.part({ t: 'ring', x: e.x, y: e.y, r: 90, k: 2.4, vx: 0, vy: 0 }); txt('황금 알!', e.x, e.y - 60, 36); give(goal * .05); U.warm(.3); }
  }
  function tick(dt, act, p, a) { if (!on) return; t += dt; if (act) shown = true; pop = Math.max(0, pop - dt * 4); vis += (sc - vis) * Math.min(1, dt * 9); for (let i = 0; i < 3; i++) sp[i] = Math.max(0, sp[i] - dt * 1.6); for (let i = F.length - 1; i >= 0; i--) if ((F[i].l -= dt * 1.1) <= 0) F.splice(i, 1); eggTick(dt, act, p, a); }
  /* ── 그리기 ── */
  const star = (X, Y, r, a = -1.571) => { x.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * .6283, z = i % 2 ? r * .48 : r; x.lineTo(X + Math.cos(q) * z, Y + Math.sin(q) * z); } x.closePath(); };
  function over(hide) {
    if (!on) return;
    if (E) { const z = E.in * (1 + Math.sin(t * 12) * .06), al = E.l < 1.2 ? .45 + .55 * Math.abs(Math.sin(E.l * 12)) : 1, hop = Math.abs(Math.sin(t * 9 + E.s)) * 10; x.save(); x.globalAlpha = al; x.fillStyle = 'rgba(90,40,10,.35)'; x.beginPath(); x.ellipse(E.x + 3, E.y + 26, 26 * z, 10 * z, 0, 0, 7); x.fill(); const g0 = x.createRadialGradient(E.x, E.y, 8, E.x, E.y, 78); g0.addColorStop(0, 'rgba(255,224,90,.75)'); g0.addColorStop(1, 'rgba(255,224,90,0)'); x.fillStyle = g0; x.beginPath(); x.arc(E.x, E.y, 78, 0, 7); x.fill(); x.translate(E.x, E.y - hop); x.rotate(Math.cos(E.a) * .22 + Math.sin(t * 9) * .1); x.scale(z, z); const g = x.createRadialGradient(-10, -14, 3, 0, 0, 36); g.addColorStop(0, '#fffbe0'); g.addColorStop(.35, '#ffe14f'); g.addColorStop(.8, '#eba300'); g.addColorStop(1, '#a86a00'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 25, 31, 0, 0, 7); x.fill(); x.strokeStyle = '#7d4c00'; x.lineWidth = 3.5; x.stroke(); x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.ellipse(-9, -13, 6, 9, .5, 0, 7); x.fill(); x.fillStyle = '#fff'; const q = (t * 1.4) % 1; x.globalAlpha = al * (1 - q); for (const [u, v] of [[26, -22], [-28, 8], [18, 24]]) { star(u, v, 9 * (1 - q * .5), t); x.fill(); } x.restore(); }
    for (const f of F) { const z = 44 * (1 + Math.max(0, f.l - .8) * 1.6) * U.ks(); x.globalAlpha = Math.min(1, f.l * 2.5); x.font = `900 ${z}px P,sans-serif`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = z * .26; x.strokeStyle = '#7a2b00'; const y = f.y - (1 - f.l) * 60; x.strokeText('+' + f.s, f.x, y); x.fillStyle = '#ffe14f'; x.fillText('+' + f.s, f.x, y); } x.globalAlpha = 1;
    if (!shown || hide) return; const d = U.dpr(); x.save(); x.setTransform(d, 0, 0, d, 0, 0);
    /* 점수 · 별 막대 · 오늘 카드 */
    const X = 14, Y = U.top() + 22, w = 138, v = cl(vis / goal, 0, 1); x.textAlign = 'left'; x.lineJoin = 'round'; const z = 1 + pop * .1, n = Math.round(vis).toLocaleString('ko-KR'); x.save(); x.translate(X, Y + 22); x.scale(z, z); x.font = '900 28px P,sans-serif'; x.strokeStyle = '#12245e'; x.lineWidth = 8; x.strokeText(n, 0, 0); x.fillStyle = '#fff'; x.fillText(n, 0, 0); const nw = x.measureText(n).width; if (mu > 1.05) { x.font = '900 16px P,sans-serif'; x.lineWidth = 6; x.strokeText('×' + mu.toFixed(1), nw + 8, 0); x.fillStyle = '#ffd63a'; x.fillText('×' + mu.toFixed(1), nw + 8, 0); } x.restore();
    const by = Y + 42; x.fillStyle = '#12245e'; x.beginPath(); x.roundRect(X, by, w, 15, 8); x.fill(); x.fillStyle = '#3a4a86'; x.beginPath(); x.roundRect(X + 3, by + 3, w - 6, 9, 5); x.fill(); if (v > .01) { x.fillStyle = v >= 1 ? `hsl(${42 + Math.sin(t * 8) * 8},100%,60%)` : '#7be08a'; x.beginPath(); x.roundRect(X + 3, by + 3, Math.max(9, (w - 6) * v), 9, 5); x.fill(); }
    for (let i = 0; i < 3; i++) { const on2 = st > i, r = 11 * (1 + sp[i] * 1.1), q = X + 3 + (w - 6) * STEP3[i] - (i === 2 ? 3 : 0); if (sp[i]) { x.strokeStyle = `rgba(255,214,58,${sp[i]})`; x.lineWidth = 4; x.beginPath(); x.arc(q, by + 7, 12 + (1 - sp[i]) * 34, 0, 7); x.stroke(); } star(q, by + 7, r, -1.571 + sp[i] * 6.28); x.strokeStyle = '#12245e'; x.lineWidth = 5; x.stroke(); x.fillStyle = on2 ? '#ffd63a' : '#aab4d6'; x.fill(); }
    const u = [...new Set(M.all)]; u.slice(0, 7).forEach((k, i) => { const a = X + i * 27, b = by + 27; x.fillStyle = CARDS[k].r ? '#7a3fd0' : '#1746c9'; x.beginPath(); x.roundRect(a, b, 24, 24, 7); x.fill(); x.save(); x.translate(a + 4, b + 4); x.scale(.667, .667); x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.lineCap = 'round'; x.stroke(p2(CARDS[k].ic)); x.restore(); if (M[k] > 1) { x.fillStyle = '#ffd63a'; x.beginPath(); x.arc(a + 22, b + 3, 7.5, 0, 7); x.fill(); x.fillStyle = '#12245e'; x.font = '900 11px P,sans-serif'; x.textAlign = 'center'; x.fillText(M[k], a + 22, b + 7); } });
    x.restore();
  }
  const end = () => { if (!on) return null; const o = { op, s: Math.round(sc), st, goal, gd }; on = false; E = null; return o; };
  return { init, reset, add, raw, perf, boss, tick, over, end, live: () => on, peek: () => on ? { s: Math.round(sc), goal, st, gd, e: E ? [E.x, E.y, E.in] : null } : null };
}
