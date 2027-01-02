/* 시술 엔진: 피부 화면 하나에서 열세 가지 손동작을 돌림. run(시술, 상황) 으로 시작하고 끝나면 ctx.end() 를 부름 */
import { makeGL, WW, WH, C, MW, MH } from './gl.js?v=bdd0091d38';
import * as S from './sfx.js?v=bdd0091d38';
import { VIEW, PAT, QUIRK, askOf } from './data.js?v=bdd0091d38';
import { CASE, caseOf, cinfo, cut, pips } from './cases.js?v=bdd0091d38';
import { makeSebum } from './sebum.js?v=bdd0091d38';
import { makeJoy } from './joy.js?v=bdd0091d38';
import { makeScore, setCards, M } from './score.js?v=bdd0091d38';

export const $ = (i) => document.getElementById(i), R = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => v < a ? a : v > b ? b : v;
const app = $('app'), cg = $('gl'), cf = $('fx'), x = cf.getContext('2d');
let G; try { G = makeGL(cg); } catch (e) { console.error(e); }
if (!G) { $('load').innerHTML = '<b>이 기기에서는 화면을 그릴 수 없어요</b>'; throw new Error('webgl 없음'); }

const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('그림을 못 불러옴 ' + u)); i.src = u; });
export const IM = {}; const wait4 = {};
export const need = (k, u) => wait4[k] || (wait4[k] = load(u || (k + (VIEW[k] ? '.jpg' : '.webp'))).then((i) => (IM[k] = i), (e) => { delete wait4[k]; throw e; }));

/* ── 화면 크기 ── */
export const V = { W: 390, H: 844, dpr: 1, cap: 1.5 };
let sc = 1, ox = 0, oy = 0, view = 'park';
/* 카메라: z 배 다가감 · p 는 순간 쿵. 바탕값(bs · bx · by)에서 매 순간 다시 셈 */
const cam = { z: 1, to: 1, p: 0, x: 430, y: 760, m: 1.55 }; let bs = 1, bx = 0, by = 0;
function camTick(dt) { if (cam.to === 1 && cam.z === 1 && !cam.p) return; cam.z += (cam.to - cam.z) * Math.min(1, dt * 7); if (Math.abs(cam.to - cam.z) < .002) cam.z = cam.to; cam.p *= Math.exp(-dt * 9); if (cam.p < .0008) cam.p = 0; const z = cam.z + cam.p, u = cl((cam.z - 1) / (cam.m - 1), 0, 1), X = bx + cam.x * bs, Y = by + cam.y * bs; sc = bs * z; ox = cl(X + (V.W * .5 - X) * u - cam.x * sc, V.W - WW * sc, 0); oy = cl(Y + (V.H * .62 - Y) * u - cam.y * sc, V.H - WH * sc, 0); }
const camOff = () => { cam.z = cam.to = 1; cam.p = 0; sc = bs; ox = bx; oy = by; };
export function size() {
  const vw = innerWidth, vh = innerHeight, pc = matchMedia('(hover:hover) and (pointer:fine)').matches && vw > vh;
  const W = V.W = pc ? Math.min(vw, Math.round(vh * .5625)) : vw, H = V.H = vh;
  app.style.width = W + 'px'; app.style.height = H + 'px';
  V.dpr = Math.min(devicePixelRatio || 1, op ? V.cap : Math.max(V.cap, 1.5));
  for (const c of [cg, cf]) { const a = Math.round(W * V.dpr), b = Math.round(H * V.dpr); if (c.width !== a) c.width = a; if (c.height !== b) c.height = b; }
  sc = Math.max(W / WW, H / WH); ox = cl(W / 2 - (WW / 2 + (VIEW[view].dx || 0)) * sc, W - WW * sc, 0);
  oy = cl(H * .5 - WH * .5 * sc, H - WH * sc, 0);
  if (W / H > .62) oy = cl(H * .54 - 700 * sc, H - WH * sc, 0);
  bs = sc; bx = ox; by = oy; if (cam.to > 1) camTick(0);
}
const tw = (e) => { const b = app.getBoundingClientRect(); return [(e.clientX - b.left - ox) / sc, (e.clientY - b.top - oy) / sc]; };

/* ── 칸 자료 ── */
const N = MW * MH, A = new Float32Array(N), F = new Float32Array(N), D = new Float32Array(N), L = new Float32Array(N), px = new Uint8Array(N * 4), RG = new Uint8Array(N), NZ = new Float32Array(N);
let dirty = true;
{
  const g = 18, v = Array.from({ length: 4000 }, Math.random), at = (a, b) => v[(a * 71 + b * 131) % 4000];
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const u = i / g, w = j / g, a = u | 0, b = w | 0, p = u - a, q = w - b; NZ[j * MW + i] = (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q; }
}
/* 처짐(지금 · 처음) · 색소 · 점 — 시술이 바뀌어도 피부에 남는 것 */
const SG = new Float32Array(N), SG0 = new Float32Array(N), PG = new Float32Array(N), PD = new Uint8Array(N), sx8 = new Uint8Array(N * 4); let dirtyS = true;
/* 꼭짓점을 부드러운 곡선으로 이음 */
const curve = (P) => P.flatMap((b, i) => { const n = P.length, a = P[(i + n - 1) % n], c = P[(i + 1) % n], d = P[(i + 2) % n]; return [0, .2, .4, .6, .8].map((t) => [0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); });
const SN = new Float32Array(N), SW = new Float32Array(N);
const inPoly = (P, X, Y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, d] = P[j]; if ((b > Y) !== (d > Y) && X < (c - a) * (Y - b) / (d - b) + a) r = !r; } return r; };
function region(Q, holes) {
  const P = curve(Q);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
    const X = (i + .5) * C, Y = (j + .5) * C; let ok = inPoly(P, X, Y);
    if (ok && holes) for (const [a, b, p, q] of holes) if (((X - a) / p) ** 2 + ((Y - b) / q) ** 2 < 1) { ok = false; break; }
    const k = j * MW + i; SN[k] = SW[k] = ok ? 1 : 0;
  }
  for (let n = 0; n < 4; n++) blur(SN); for (let n = 0; n < 60; n++) blur(SW);
  for (let k = 0; k < N; k++) { RG[k] = SN[k] > .05 ? 1 : 0; }
}
/* 칙칙함은 가장자리가 티 나지 않게 넓게 번지게 함 */
function dullAll(v) { for (let k = 0; k < N; k++) L[k] = .5 + (v - .5) * cl(SW[k] * 1.25 - .1, 0, 1); }
const tmp = new Float32Array(N);
function blur(a) { for (let j = 1; j < MH - 1; j++) for (let i = 1; i < MW - 1; i++) { const k = j * MW + i; tmp[k] = (a[k] * 2 + a[k - 1] + a[k + 1] + a[k - MW] + a[k + MW]) / 6; } for (let j = 1; j < MH - 1; j++) for (let i = 1; i < MW - 1; i++) { const k = j * MW + i; a[k] = tmp[k]; } }
function pack() { for (let k = 0, o = 0; k < N; k++, o += 4) { px[o] = cl(A[k], 0, 1) * 255; px[o + 1] = cl(F[k], 0, 1) * 255; px[o + 2] = cl(D[k], 0, 1) * 255; px[o + 3] = cl(L[k], 0, 1) * 255; } }
function disc(X, Y, r, fn) { const a = Math.max(0, (X - r) / C | 0), b = Math.min(MW - 1, (X + r) / C | 0), c = Math.max(0, (Y - r) / C | 0), d = Math.min(MH - 1, (Y + r) / C | 0); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const u = (i + .5) * C - X, v = (j + .5) * C - Y, q = Math.sqrt(u * u + v * v); if (q < r) fn(j * MW + i, q / r, u, v); } }
function packS() { for (let k = 0, o = 0; k < N; k++, o += 4) { sx8[o] = cl(SG[k], 0, 1) * 255; sx8[o + 1] = cl(SG0[k], 0, 1) * 255; sx8[o + 2] = cl(PG[k], 0, 1) * 255; sx8[o + 3] = PD[k]; } G.mask(sx8, 3); dirtyS = false; }
/* ── 알갱이 ── */
const P = []; const MAXP = 260;
const part = (o) => { if (P.length < MAXP) P.push({ life: 1, vr: 0, rot: 0, gr: 0, dr: .98, ...o }); };
function flash(X, Y, r) { part({ t: 'flash', x: X, y: Y, r, k: 9, vx: 0, vy: 0 }); }
function sparks(X, Y, n, c) { for (let i = 0; i < n; i++) { const a = R(0, 6.28), v = R(160, 620); part({ t: 'spark', x: X, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: R(3, 7), k: R(3, 6), c, dr: .9 }); } }
function smoke(X, Y, n, c) { for (let i = 0; i < n; i++) part({ t: 'smoke', x: X + R(-14, 14), y: Y + R(-14, 14), vx: R(-20, 20), vy: R(-110, -50), r: R(10, 22), k: R(1.1, 1.9), c }); }
const T = []; const txt = (s, X, Y, z = 34) => { if (T.length < 6 && !T.some((q) => q.s === s)) T.push({ s, x: X, y: Y, z, life: 1 }); };
let poke = { x: 0, y: 0, r: 60, a: 0 };
const jolt = (X, Y, r, a) => { poke = { x: X, y: Y, r, a }; };
const pan = (X) => cl((X * sc + ox) / V.W * 2 - 1, -1, 1) * .5;
function big(s) { const b = $('big'); b.textContent = s; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
let sayT = 0; const say = (s) => { const b = $('say'); if (b.textContent === s) return; clearTimeout(sayT); b.textContent = s; b.classList.remove('on'); if (s) { void b.offsetWidth; b.classList.add('on'); sayT = setTimeout(() => b.classList.remove('on'), 2800); } };
const step = (s) => { $('st').textContent = s; }, bar = (v) => { $('bi').style.transform = `scaleX(${cl(v, 0, 1)})`; };

/* ── 상태 ── */
/* ty 증상 종류 · sv 심한 정도 · sk 손기술 셈 */
/* more 남은 증상(심할수록 한 얼굴에 여러 증상) · rn 몇 번째 판 · rt 모두 몇 판 */
const NEXT = { spot: ['lent', 'freck', 'kera'], mole: ['raise', 'flat', 'root'], rej: ['dry', 'fine', 'loose'], btx: ['fore', 'glab', 'crow'], pico: ['mist', 'isle', 'root'], pot: ['ice', 'box', 'roll'], therma: ['cheek', 'eye', 'jaw'], ult: ['jaw', 'brow'], inm: ['fat', 'skin'] };
let more = [], rn = 0, rt = 1, thr = [];
let ty = '', sv = 1, sk = { n: 0, ok: 0 }, wn = { t: 0, s: 0, k: 0, at: 4 }, gz = null, oxS = 0, nagT = 0, rd = 0, pq = 1, hotN = 0;
let op = null, ctx = null, ph = '', ptr = null, split = -1, dry = 0, tm = 0, combo = 0, comboT = 0, before = null, lv = 1, sagK = 0, rm = 0, kind = 1, wrap = 0, col = [1, 1, 1], tint = [1, 1, 1], left = [], after = null, vw = null;
const fold = { nx: 0, ny: -1, f: -9999, f0: 0, f1: 0, want: 0, tens: 0, fly: 0, on: false, slip: false, thr: 20 };
const FLAP = .36, FOAM = [1, 1, 1], NUMB = [.97, .97, .95], GEL = [.99, .96, .92], PEEL = [.95, .88, .99], SAG = 58;
/* jmp 빛이 더 튕길 수 · okn 직접 지운 잡티 수 · pfk 방금 딱 맞음 · auz 저절로 번지는 중 · puL 직전 기미 맑기 · ctot 바른 숯 칸 수 */
let jmp = 0, okn = 0, pfk = 0, auz = false, puL = 0, ctot = 1;
const line = (i) => { const p = ctx.p; if (p) say(p.s[i]); };
const reset = () => { camOff(); P.length = 0; T.length = 0; flakes.length = 0; patches.length = 0; moles.length = 0; finds.length = 0; pits.length = 0; cells.length = 0; dots.length = 0; chips.length = 0; bumps.length = wrk.length = btp.length = bits.length = scars.length = hairs.length = uvs.length = marks.length = 0; dl = null; cq = null; done6 = {}; sk = { n: 0, ok: 0 }; wn = { t: 0, s: 0, k: 0, at: R(3, 5) }; gz = null; swx = swy = swT = 0; oxS = nagT = rd = hotN = gt = gp = rn = 0; more = []; thr = []; pq = 1; CS = 84; $('kit').hidden = true; SB.reset(); J.reset(); SC.reset(); jmp = okn = pfk = puL = 0; auz = false; pan0 = -1150; uvA = 0; wr = 0; $('dial').hidden = true; ptr = null; split = -1; dry = 0; combo = 0; tm = 0; wrap = 0; poke.a = 0; after = null; Object.assign(fold, { nx: 0, ny: -1, f: -9999, want: 0, tens: 0, fly: 0, on: false, slip: false, pull: 0, lock: false }); };

/* 같은 손님은 같은 자리에 같은 잡티 · 점 */
const SPN = { spot: { lent: [[6, 8, 10], 24, 40, 92], freck: [[14, 18, 24], 11, 16, 50], kera: [[2, 3, 4], 30, 40, 170] }, mole: { raise: [[3, 4, 5], 17, 25, 140], flat: [[5, 6, 8], 9, 13, 90], root: [[2, 3, 3], 20, 27, 170] } };
export function spotsFor(v, vname, kd, t2, off = []) {
  const key = vname + kd + (t2 || ''); if (v.sp[key]) return v.sp[key]; const o = [], ca = t2 ? { t: t2, s: 1 } : caseOf(v, kd), [ns, r0, r1, gap] = SPN[kd][ca.t], n = ns[ca.s - 1];
  if (vname === 'cheek' && ca.t === 'lent') for (const q of SPOT.slice(0, n + 1)) o.push(q.slice());
  else for (let i = 0; i < 1600 && o.length < n; i++) { const X = R(190, 670), Y = R(290, 1040), k = (Y / C | 0) * MW + (X / C | 0), r = R(r0, r1); if (SN[k] < .97 || SW[k] < .62 || o.some((q) => Math.hypot(q[0] - X, q[1] - Y) < gap - i * .04) || off.some((q) => Math.hypot(q[0] - X, q[1] - Y) < q[2] + r + 16)) continue; let inn = true; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (!(SN[((Y + b) / C | 0) * MW + ((X + a) / C | 0)] >= .8)) inn = false; if (inn) o.push([X, Y, r]); }
  return (v.sp[key] = o);
}
const drawPig = (list, dk) => { for (const [X, Y, r] of list) { const q = Array.from({ length: 7 }, () => R(.8, 1.1)); disc(X, Y, r * 1.35, (k, d, u, w) => { const a = (Math.atan2(w, u) / 6.283 + .5) * 7, i = a | 0, e = a - i, rr = r * (dk ? 1 : q[i % 7] * (1 - e) + q[(i + 1) % 7] * e), z = cl((1.16 - Math.hypot(u, w) / rr) / .55, 0, 1); if (z > PG[k]) PG[k] = z; if (dk) PD[k] = 255; }); } };

export const viewOf = (o, v) => o === 'black' ? PAT.find((p) => p.id === v.pid).nose : v.pid === 'park' && (o === 'spot' || o === 'carbon' || o === 'mole' || ((o === 'tape' || o === 'untape') && !v.cs.includes('black'))) ? 'cheek' : v.pid;
let token = 0, ROUND = {};
/* c = { v 진료 한 건, p 손님, lv 장비 단계, end 끝났을 때, demo } */
let loading = false; export async function run(name, c) {
  /* 이어 하기 시험: 그림 없이 흐름만 */
  if (window.__sim) { op = name; ctx = c; ph = 'sim'; c.v.sp = c.v.sp || {}; $('done').hidden = true; return; }
  const my = ++token; loading = true; const vn = viewOf(name, c.v); $('load').hidden = false; c.v.sp = c.v.sp || {};
  try { await Promise.all([need(vn), ...['laser', 'brush', 'spatula', ...({ black: ['loop', 'aqua'], carbon: ['aqua'], therma: ['therma'], ult: ['ulthera'], rej: ['syr'], btx: ['syr'], aqua: ['aqua', 'loop'], pot: ['ndl'], hair: ['hair'], inm: ['inm', 'therma'] }[name] || [])].map((k) => need(k))]); } catch (e) { if (my === token) { loading = false; $('load').hidden = true; c.fail && c.fail(e); } return; }
  if (my !== token) return; loading = false; $('load').hidden = true;
  S.wake(); S.hush(); reset(); op = name; ctx = c; { const o = CASE[name] ? caseOf(c.v, name) : { t: '', s: 1 }; ty = o.t; sv = o.s; more = NEXT[name] && ty !== 'both' ? NEXT[name].filter((t) => t !== ty && !(ty === 'thin' && t === 'jaw')).slice(0, sv - 1) : []; rt = more.length + 1; } view = vn; vw = VIEW[vn]; lv = c.lv || 1; tint = vn[0] === 'n' ? c.p.tint : [1, 1, 1];
  A.fill(0); F.fill(0); D.fill(0); L.fill(.5); PG.fill(0); PD.fill(0); G.img(IM[vn]); region(vw.poly, vw.holes); size();
  const wide = ['wash', 'numb', 'spot', 'mole', 'therma', 'ult', 'cream', 'rej', 'pot', 'peel'].includes(name) && vw.holes ? vw.holes.map((h, i) => i < 2 ? [h[0], h[1], h[2] * .94, h[3] * .8] : h).filter((_, i) => i !== 2 && i < 4) : null;
  const cs = c.v.cs, tired = cs.some((k) => k === 'therma' || k === 'ult' || k === 'inm');
  /* 처진 볼 · 턱: 아래로 갈수록 많이 */
  sagK = tired && VIEW[vn].eyes ? SAG : 0; if (sagK) { if (c.v.sag == null) c.v.sag = 1; const ey = vw.eyes[0][1] + 40; region(vw.poly, null); for (let k = 0; k < N; k++) { const u = cl(((k / MW | 0) * C - ey) / (vw.chin - ey - 60), 0, 1); SG0[k] = SW[k] * u * u * (3 - 2 * u); SG[k] = SG0[k] * c.v.sag; } region(vw.poly, vw.holes); } else { SG.fill(0); SG0.fill(0); }
  const sk = cs.includes('spot') ? 'spot' : cs.includes('mole') ? 'mole' : null, list = sk && vn[0] !== 'n' ? spotsFor(c.v, vn, sk) : [];
  ROUND = { spot: list }; const rest = () => { const off = list.slice(); for (const t of more) { const l = ROUND[t] = spotsFor(c.v, vn, name, t, off); off.push(...l); } }; if (name === 'spot' || name === 'mole') rest(); const pigs = () => { PG.fill(0); PD.fill(0); for (const t of more) drawPig(ROUND[t], name === 'mole'); dirtyS = true; };
  if (sk && !c.v.ret && !['spot', 'mole', 'tape'].includes(name)) drawPig(list, sk === 'mole');
  /* 바르고 닦는 단계는 코 · 눈썹까지 덮음 */
  if (wide) region(vw.poly, wide);
  rm = 0; tm = 0; bar(0); say(''); $('done').hidden = true; $('hud').hidden = false; cg.hidden = false; $('name').textContent = c.p.n + (rt > 1 ? ` 1/${rt}` : ''); quirkTag(CASE[name] ? qk().n : '');
  const oily = () => dullAll(cs.some((k) => ['carbon', 'black', 'aqua'].includes(k)) ? .08 : .2);
  if (name === 'wash') { oily(); rm = 5; kind = 0; col = FOAM; ph = 'foam'; step('거품으로 문지르기'); say(askOf(c.p, cs[0], c.v)); }
  if (name === 'exam') { if (cs.includes('carbon')) dullAll(.05); if (cs.includes('black')) { const [a, b] = vw.nose, bc = caseOf(c.v, 'black'); for (let i = 0; i < 16 + bc.s * 12; i++) pits.push([a + R(-74, 74), b + R(-50, 40), R(1.6, 3.2)]); } findInit(list); ph = 'exam'; step('돋보기로 찾기'); say(askOf(c.p, cs[0], c.v)); }
  if (name === 'numb') { rm = 5; kind = 1; col = NUMB; ph = 'numb'; step('마취크림 두껍게 바르기'); say('이거 바르면 안 아픈 거죠?'); }
  if (name === 'black') { dullAll(.2); SB.init(ty, sv, lv); line(0); if (c.v.first) { ph = 'dig'; SB.start(digEnd); SB.set('vac'); step('꾹 대고 문지르기'); } else { ph = 'steam'; step('스팀으로 모공 열기'); } }
  if (['spot', 'mole', 'therma', 'ult', 'rej', 'pot'].includes(name)) { drawPig(sk && !tired ? list : [], sk === 'mole'); rm = 5; kind = 1; col = NUMB; for (let k = 0; k < N; k++) A[k] = (.42 + NZ[k] * .3) * SN[k]; ph = 'wipe'; step('마취크림 닦기'); say('어… 얼굴이 없어진 것 같아요.');
    if (more.length && (name === 'spot' || name === 'mole')) for (const t of more) drawPig(ROUND[t], name === 'mole');
    after = { spot() { pigs(); goSpot(list, dial); }, mole() { pigs(); goMole(list, dial); }, therma() { dial(goGrid); }, ult() { dial(goUlt); }, rej() { dullAll(.24); pack(); before = px.slice(); G.mask(before, 2); rejInit(); }, pot() { potScars(); ph = 'x'; dial(potInit); } }[name]; }
  if (name === 'aqua') { dullAll(.1); aquaInit(0); say(askOf(c.p, 'aqua', c.v)); }
  if (name === 'pico') { picoInit(); dial(goPico); }
  if (name === 'btx') { btxInit(); }
  if (name === 'inm') { dial(ty === 'skin' ? glideInit : inmInit); }
  if (name === 'hair') { hairInit(); fx0 = hairs.length; lower(); rm = 5; kind = 2; col = [.72, .89, .98]; const gel = () => { ph = 'gel'; step('차가운 젤 펴 바르기'); bar(0); }; say(askOf(c.p, 'hair', c.v)); if (ty === 'curl' || sv > 1) { rm = 0; SB.hairs(ty === 'curl' ? [5, 7, 9][sv - 1] : 1 + sv, sv, lv); ph = 'dig'; SB.start(() => { rm = 5; big('다 꺼냈다!'); gel(); }, ['pin']); step('파고든 털 살살 꺼내기'); } else gel(); }
  if (name === 'peel') { dullAll(.12); rm = 5; kind = 1; col = PEEL; ph = 'pbrush'; step('필링액 바르기'); say(askOf(c.p, 'peel', c.v)); }
  if (name === 'led') { dullAll(.44); for (let k = 0; k < N; k++) D[k] = SW[k] * (.3 + NZ[k] * .4); ph = 'led'; step('LED 판 끌어내리기'); say('와, 우주선 같아요.'); }
  if (name === 'carbon') { dullAll(.02); rm = 2; ph = 'paint'; say('숯이요? 고기 굽는 그 숯?'); step('숯 크림 바르기'); }
  if (name === 'pack') { dullAll(.34); for (let k = 0; k < N; k++) D[k] = SW[k] * (.35 + NZ[k] * .65); rm = 3; ph = 'spread'; say('얼굴이 난로예요, 난로.'); step('차가운 팩 펴 바르기'); }
  if (name === 'tape') { for (const [X, Y, r] of list) disc(X, Y, r * 1.6, (k, d) => { D[k] = Math.max(D[k], (1 - d) * .8); if (sk === 'spot' && d < .62) { L[k] = .5; F[k] = 1; A[k] = .7; } }); if (sk === 'spot') rm = 1; patchInit(list, false); ph = 'tape'; step('재생 테이프 붙이기'); say('이거 붙이면 며칠이에요?'); }
  let was = null; if (name === 'untape') { rm = 1; drawPig(list, sk === 'mole'); A.set(PG); PG.fill(0); PD.fill(0); pack(); was = px.slice(); A.fill(0); if (sk === 'spot') { spots = list.map(([X, Y, r]) => ({ x: X, y: Y, r })); crusts(); } else for (const [X, Y, r] of list) disc(X, Y, r * 1.5, (k, d) => { D[k] = .35 * (1 - d); L[k] = Math.max(L[k], .5 + .4 * (1 - d)); }); patchInit(list, true); ph = 'untape'; step('부푼 테이프 떼기'); say('열흘 동안 안 뜯었어요. 칭찬해 주세요.'); }
  if (name === 'cream') { dullAll(.42); rm = 5; kind = 2; col = GEL; const [e0, e1] = vw.eyes || [[250, 560], [560, 560]], cy = (e0[1] + vw.chin) / 2; for (const [a, b] of [[430, e0[1] - 130], [e0[0] - 40, cy - 40], [e1[0] + 40, cy - 40], [430, vw.chin - 60]]) disc(a + R(-8, 8), b, 46, (k, d) => { if (RG[k]) A[k] = Math.max(A[k], Math.sqrt(1 - d * d)); }); ph = 'absorb'; step('재생크림 펴 바르기'); say('마무리도 있어요?'); }
  pack(); before = was || px.slice(); G.mask(before, 2); if (c.v.sag0 == null) c.v.sag0 = 1; dirty = true; dirtyS = true;
  setCards(c.cards || []); if (CASE[name]) { SC.init(name, ty, rt, c.v.first ? .8 : c.vip ? 1.2 : 1); if (name === 'black') SB.recard(); else { J.init(name, sv); kit(); } }
  c.start && c.start();
}
export const stop = () => { token++; loading = false; $('load').hidden = true; S.hush(); say(''); op = null; ctx = null; ph = ''; reset(); $('hud').hidden = true; $('done').hidden = true; $('later').classList.remove('on'); cg.hidden = true; size(); };
export const busy = () => !!op || loading, live = () => !!op;
/* 전후 비교 화면으로 */
export function compare() { ph = 'done'; ptr = null; split = -1; tm = 0; $('hud').hidden = true; }
const END = { spot: '잡티를 말끔히 정리했어요', mole: '점이 사라졌어요', black: '코가 뻥 뚫렸어요', carbon: '모공까지 시원해졌어요', pack: '붉은기가 쏙 가라앉았어요', therma: '볼이 탱탱해졌어요', ult: '턱선이 올라붙었어요', rej: '속부터 물광이 차올랐어요', aqua: '모공까지 개운해요', pico: '기미가 옅어졌어요', btx: '주름이 쫙 펴졌어요', pot: '흉터가 차올랐어요', hair: '턱이 매끈해요', peel: '피부결이 보들보들해요', inm: '이중턱이 쏙 들어갔어요', led: '붉은기가 가라앉았어요', untape: '새살이 매끈하게 올라왔어요', wash: '뽀득뽀득 깨끗해요', exam: '진찰 끝', numb: '마취크림을 발랐어요', tape: '상처를 덮었어요', cream: '촉촉하게 마무리했어요' };
export const CMP = ['spot', 'black', 'carbon', 'pack', 'therma', 'ult', 'untape', 'rej', 'aqua', 'pico', 'btx', 'pot', 'hair', 'peel', 'inm'];
function finish() { if (more.length) return nextRound(); if (J.wants()) return J.finale(finish); const c = ctx, n = op; ph = 'over'; say(''); S.hush(); ptr = null; bar(1); if (n === 'therma' || n === 'ult' || n === 'inm') c.v.sag = 0; if (CMP.includes(n) || n === 'mole') { S.chime(); S.buzz([20, 40, 30]); } else S.ding(3); const g = sk.n > 2 ? sk.ok / sk.n : 0; if (sk.n > 2) c.v.sat = Math.min(5, (c.v.sat || 3) + (g > .85 ? .5 : g > .6 ? .25 : 0)); c.v.king = n === 'black' ? c.king : c.v.king; c.v.ch = n === 'black' ? c.ch : c.v.ch; c.v.scr = SC.end(); c.end(END[n], CMP.includes(n), sk.n > 2 ? g > .85 ? 3 : g > .6 ? 2 : 1 : 0); }

/* ── 잡티 레이저 ── */
const SPOT = [[276, 462, 42], [420, 430, 30], [556, 492, 40], [206, 628, 34], [372, 600, 62], [536, 650, 32], [262, 792, 36], [430, 812, 46], [574, 862, 28], [168, 772, 26], [452, 986, 36]];
const flakes = []; let spots = [], fx0 = 0;
function spotInit(list) {
  spots = list.map(([X, Y, r], n) => { const s = { x: X, y: Y, r, n: 0, hit: 0, ok: false }; const q = Array.from({ length: 7 }, () => R(.78, 1.12)); disc(X, Y, r * 1.35, (k, d, u, v) => { const a = (Math.atan2(v, u) / 6.283 + .5) * 7, i = a | 0, e = a - i, rr = r * (q[i % 7] * (1 - e) + q[(i + 1) % 7] * e), dd = Math.hypot(u, v) / rr; const z = cl((1.16 - dd) / .55, 0, 1); if (z > A[k]) A[k] = z; }); disc(X, Y, r * 1.35, (k) => { if (A[k] > .55) s.n++; }); return s; });
  fx0 = 0; rd = 0; RB = (ty === 'freck' ? 22 : 34) + lv * 3; if (!rn) { pack(); before = px.slice(); G.mask(before, 2); }
}
let RB = 37;
function shoot(X, Y) {
  const rb = rbf(); let hit = 0, n = 0, gx = 0, gy = 0;
  /* 남은 잡티 쪽으로 살짝 끌려가 맞음 */
  disc(X, Y, rb * 1.6, (k, d, u, v) => { if (A[k] > .3 && F[k] < .5) { n++; gx += u; gy += v; } });
  if (n) { gx /= n; gy /= n; const q = Math.hypot(gx, gy), m = Math.min(1, 30 / (q || 1)); X += gx * m; Y += gy * m; }
  disc(X, Y, rb, (k, d) => { if (A[k] > .3 && F[k] < .5) { hit++; F[k] = 1; } });
  if (hit) {
    disc(X, Y, rb * 1.9, (k, d) => { if (RG[k]) D[k] = Math.max(D[k], (1 - d) * .75); });
    fx0++; combo++; comboT = 1.1; J.hit(X, Y, .02, 1, true); flash(X, Y, rb * 2.3); sparks(X, Y, 9, '#fff6c8'); smoke(X, Y, 3, '#fff'); jolt(X, Y, 95, 13); S.zap(combo - 1, pan(X), true); S.buzz(14); dirty = true;
    for (const s of spots) if (!s.ok && Math.hypot(s.x - X, s.y - Y) < s.r * 1.35 + rb) {
      let left = 0; disc(s.x, s.y, s.r * 1.35, (k) => { if (A[k] > .55 && F[k] < .5) left++; });
      if (left < s.n * .2) { disc(s.x, s.y, s.r * 1.4, (k) => { if (A[k] > .1) F[k] = 1; }); spotDone(s); }
    }
    spotEnd();
  } else { S.zap(0, pan(X), false); flash(X, Y, rb); }
  return hit;
}
/* 잡티 하나가 지워지면 빛이 가까운 잡티로 튕김(세 번째마다 세 번) */
function spotDone(s) { s.ok = true; const c = spots.filter((q) => q.ok).length; txt(['톡!', '좋아요', '하얗게!', '깔끔!'][c % 4], s.x, s.y - s.r - 18); S.ding(c - 1); part({ t: 'ring', x: s.x, y: s.y, r: s.r * 1.5, k: 2.2, vx: 0, vy: 0 }); J.hit(s.x, s.y, 1.5 / spots.length); if (!auz) { jmp = (++okn % 3 ? 1 : 3) + M.link; bounce(s); } else if (--jmp > 0) bounce(s); }
function bounce(s) { const n = spots.filter((q) => !q.ok && !q.qd).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (!n) return; n.qd = 1; J.later(.15, () => { n.qd = 0; if (ph !== 'shoot' || n.ok) return false; disc(n.x, n.y, n.r * 1.4, (k) => { if (A[k] > .1) F[k] = 1; if (RG[k]) D[k] = Math.max(D[k], .5); }); flash(n.x, n.y, n.r * 2.6); sparks(n.x, n.y, 9, '#fff6c8'); S.zap(jmp + 2, pan(n.x), true); S.buzz(14); dirty = true; auz = true; spotDone(n); auz = false; spotEnd(); return true; }, [s.x, s.y], [n.x, n.y]); }
function spotEnd() {
    const c = spots.filter((q) => q.ok).length; bar(c / spots.length); if (c === 2) say('어, 따끔.'); if (c === 5) line(2);
    if (c === spots.length && ph === 'shoot' && ty === 'lent' && !rd) { rd = 1; ptr = null; big('한 번 더!'); say('아직 밑색이 남았어요.'); for (let k = 0; k < N; k++) if (F[k] > .5) { F[k] = .42; D[k] *= .5; } for (const s of spots) { s.ok = false; s.n = 0; disc(s.x, s.y, s.r * 1.35, (k) => { if (A[k] > .55) s.n++; }); } dirty = true; step('같은 자리 한 번 더 쏘기'); bar(0); }
    else if (c === spots.length && ph === 'shoot') { ph = 'over1'; tm = 0; ptr = null; big('보이는 건 싹!'); }
}
function crusts() {
  A.fill(0); F.fill(0); D.fill(0);
  for (const s of spots) { disc(s.x, s.y, s.r * 1.3, (k, d) => { L[k] = Math.max(L[k], .5 + .5 * cl((1 - d) * 3, 0, 1)); D[k] = Math.max(D[k], .30 * cl((1 - d) * 2, 0, 1)); }); makeFlakes(s); }
  dirty = true; fx0 = flakes.length;
}
function makeFlakes(s) {
  const n = Math.round(4 + s.r * s.r / 210), q = Array.from({ length: 9 }, () => R(.82, 1.12)), sd = Array.from({ length: n }, () => { const a = R(0, 6.28), d = Math.sqrt(Math.random()) * s.r; return [Math.cos(a) * d, Math.sin(a) * d]; });
  const m = Math.ceil(s.r * 1.2) + 3, z = m * 2, own = new Int8Array(z * z).fill(-1), box = sd.map(() => [z, z, 0, 0]);
  for (let j = 0; j < z; j++) for (let i = 0; i < z; i++) { const u = i - m, v = j - m, a = (Math.atan2(v, u) / 6.283 + .5) * 9, w = a | 0, e = a - w, rr = s.r * (q[w % 9] * (1 - e) + q[(w + 1) % 9] * e) + R(-.8, .8); if (u * u + v * v > rr * rr) continue; let b = 0, bd = 1e9; for (let h = 0; h < n; h++) { const p = (sd[h][0] - u) ** 2 + (sd[h][1] - v) ** 2; if (p < bd) { bd = p; b = h; } } own[j * z + i] = b; const o = box[b]; o[0] = Math.min(o[0], i); o[1] = Math.min(o[1], j); o[2] = Math.max(o[2], i); o[3] = Math.max(o[3], j); }
  box.forEach((o, h) => {
    const w = o[2] - o[0] + 1, g = o[3] - o[1] + 1; if (w < 4 || g < 4) return;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = g; const c = cv.getContext('2d'), d = c.createImageData(w, g), t = R(-7, 7), is = (i, j) => i >= 0 && j >= 0 && i < z && j < z && own[j * z + i] === h;
    for (let j = 0; j < g; j++) for (let i = 0; i < w; i++) { const a = i + o[0], b = j + o[1]; if (!is(a, b)) continue; const p = (j * w + i) * 4, lt = !is(a - 2, b - 2) ? 58 : 0, dk = !is(a + 2, b + 2) ? -26 : 0, nz = (NZ[((b * 3 + s.y | 0) % MH) * MW + ((a * 3 + s.x | 0) % MW)] - .5) * 52 + R(-9, 9) + t + lt + dk; d.data[p] = cl(100 + nz, 0, 255); d.data[p + 1] = cl(62 + nz * .85, 0, 255); d.data[p + 2] = cl(42 + nz * .7, 0, 255); d.data[p + 3] = 255; }
    c.putImageData(d, 0, 0);
    flakes.push({ cv, x: s.x - m + o[0] + w / 2, y: s.y - m + o[1] + g / 2, w, h: g, sz: Math.max(w, g), st: 0, lift: 0, ang: 0, vx: 0, vy: 0, vr: 0, life: 1, dir: R(-1, 1) });
  });
}
function sweep(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy); if (q < .5) return;
  let n = 0, sx = b[0];
  for (const f of flakes) { if (f.st > 1) continue; const t = cl(((f.x - a[0]) * dx + (f.y - a[1]) * dy) / (q * q), 0, 1), d = Math.hypot(a[0] + dx * t - f.x, a[1] + dy * t - f.y); if (d > 25 + f.sz * .35) continue; f.lift += q / 34 + .22; f.ang = Math.atan2(dy, dx); if (f.lift >= 1) { f.st = 2; const v = Math.min(900, q * 34); f.vx = dx / q * v * R(.35, .8) + R(-70, 70); f.vy = dy / q * v * R(.3, .7) - R(120, 330); f.vr = R(-13, 13); n++; sx = f.x; if (fx0 && flakes.filter((q) => q.st < 2).length === fx0 >> 1) say('어우, 거기 거기.'); S.flake(f.sz, pan(f.x)); } }
  if (n) { S.buzz(6); combo += n; comboT = .9; let l = flakes.filter((f) => f.st < 2).length; if (l && l <= fx0 * .08) { /* 마지막 몇 조각은 저절로 */ for (const f of flakes) if (f.st < 2) { f.st = 2; f.vx = R(-120, 120); f.vy = R(-420, -200); f.vr = R(-9, 9); S.flake(f.sz, pan(f.x)); } l = 0; } bar(1 - l / fx0); if (combo > 0 && combo % 12 < n) txt('우수수!', sx, b[1] - 60); if (!l && ph === 'flake') { if (op === 'black') { big('뻥!'); cool(() => { ph = 'end'; tm = 0; }, '차갑게 모공 조이기'); } else { ph = 'end'; tm = 0; } } }
}
/* ── 2. 탄소 레이저: 바르고 → 마르고 → 훑으면 타닥타닥 ── */
let cov = 0, covT = 0;
const topOf = (k) => (rm === 2 ? .62 + NZ[k] * .38 : rm === 5 ? (kind === 0 ? .45 + NZ[k] * .5 : .42 + NZ[k] * .3) : .55 + NZ[k] * .42) * SN[k];
/* 손이 닿는 화면 안쪽만 셈: 좁은 화면에서 얼굴 옆이 잘려도 끝낼 수 있게 */
const cover = (th) => { let n = 0, all = 0; const a = Math.max(0, Math.ceil((18 - ox) / sc / C)), b = Math.min(MW, Math.floor((V.W - 18 - ox) / sc / C)); for (let j = 0; j < MH; j++) for (let i = a; i < b; i++) { const k = j * MW + i; if (SN[k] > .75) { all++; if (A[k] > th) n++; } } return all ? n / all : 1; };
function stroke(a, b, r, gain, rough) {
  const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(q / 12));
  for (let i = 1; i <= n; i++) disc(a[0] + dx * i / n, a[1] + dy * i / n, r, (k, d) => { if (!RG[k]) return; const s = (1 - d * d) * gain * (rough + (1 - rough) * NZ[k] * 1.6), top = topOf(k); if (A[k] < top) A[k] = Math.min(top, A[k] + s); });
  dirty = true;
}
/* 다 끝난 자리의 맑기: 가장자리로 갈수록 원래 피부와 이어짐 */
const clear = (k) => .5 + .5 * cl((SW[k] - .5) * 2.4, 0, 1);
function burn(X, Y, fo) {
  if (ph === 'laser' && !fo && !FV() && hot(X, Y)) return 0; let n = 0; const rr = (39 + lv * 6) * (FV() ? 1.7 : 1), lo = ty === 'oil' && !rd ? .36 : 0;
  disc(X, Y, rr, (k, d) => { if (A[k] > lo + .12 && d < .62 + NZ[k] * .5) { n++; A[k] = lo; D[k] = Math.min(.85, D[k] + (ty === 'hot' ? .3 : .22) * SW[k]); } else if (ph === 'laser' && d < .6) D[k] = Math.min(.85, D[k] + .035); if (d < .8 && A[k] < .12) L[k] = Math.max(L[k], clear(k)); });
  if (!n) return 0;
  if (ph === 'laser') J.hit(X, Y, n / (.55 * ctot), 1, true); combo += n; comboT = .7; flash(X, Y, R(34, 62)); jolt(X, Y, 80, R(3, 7)); S.crackle(n, pan(X)); if (Math.random() < .5) S.buzz(5);
  for (let i = 0, m = Math.min(9, 2 + n / 9); i < m; i++) { const a = R(0, 6.28), v = R(80, 520); part({ t: 'ash', x: X + Math.cos(a) * R(4, 34), y: Y + Math.sin(a) * R(4, 34), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 180, r: R(2, 7), k: R(1.1, 2.2), gr: 1500, vr: R(-14, 14), rot: R(0, 6) }); }
  if (Math.random() < .55) sparks(X, Y, 3, '#ffd63a'); if (Math.random() < .35) smoke(X, Y, 1, '#dfe4f2'); dirty = true; return n;
}

/* ── 3. 모델링팩: 펴 바르고 → 굳고 → 끝을 잡아 뗀다 ── */
function foldSpan() { let a = 1e9, b = -1e9; for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) if (A[j * MW + i] > .2) { const p = (i + .5) * C * fold.nx + (j + .5) * C * fold.ny; if (p < a) a = p; if (p > b) b = p; } fold.f0 = a; fold.f1 = b; }
let peelN = null, peelDone = 0;
function peelTo(f) {
  const o = fold.f; fold.f = f; let c = 0, sx = 0, sy = 0;
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const k = j * MW + i; const p = (i + .5) * C * fold.nx + (j + .5) * C * fold.ny; if (p < f && p >= o) { if (op !== 'black') { D[k] = 0; L[k] = clear(k); } if (A[k] < .2) continue; c++; sx += i; sy += j; } }
  if (c) { dirty = true; peelDone += c; }
  return c ? [sx / c * C, sy / c * C, c] : null;
}

/* ── 닦기: 세안 헹굼 · 마취크림 닦기 ── */
function erase(a, b, r, lo) {
  const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(q / 22)); let c = 0;
  for (let i = 1; i <= n; i++) disc(a[0] + dx * i / n, a[1] + dy * i / n, r, (k, d) => { if (d < .72 + NZ[k] * .28) { if (A[k] > .05) c++; A[k] = 0; if (lo && L[k] < lo) L[k] = lo; } });
  if (c) { dirty = true; if (Math.random() < .5) part({ t: 'drop', x: b[0] + R(-50, 50), y: b[1] + R(-20, 40), vx: R(-60, 60) + dx * 4, vy: R(-120, 20), r: R(3, 7), k: 1.8, gr: 1100 }); }
}
const flood = (dt, sp = 6) => { for (let k = 0; k < N; k++) if (RG[k]) { const t = topOf(k); if (A[k] < t) A[k] += (t - A[k]) * Math.min(1, dt * sp); } dirty = true; };
const covF = () => { let n = 0, all = 0; const a = Math.max(0, Math.ceil((18 - ox) / sc / C)), b = Math.min(MW, Math.floor((V.W - 18 - ox) / sc / C)); for (let j = 0; j < MH; j += 2) for (let i = a; i < b; i += 2) { const k = j * MW + i; if (SN[k] > .75) { all++; if (F[k] > .3) n++; } } return all ? n / all : 1; };

/* ── 진찰: 돋보기로 세 군데 ── */
const finds = [], chips = [], pits = [];
function findInit(list) {
  const nm = (k) => cinfo(ctx.v, k).n, ct = (k) => caseOf(ctx.v, k).t, cs = ctx.v.chk ? [] : ctx.v.cs, o = [], put = (X, Y, n) => o.push({ x: X, y: Y, n, t: 0, ok: false }), e = vw.eyes, cy = (e[0][1] + vw.chin) / 2;
  if (cs.includes('black')) put(vw.nose[0], vw.nose[1], nm('black')); if (list.length) { const s = list.slice().sort((a, b) => b[2] - a[2])[0]; put(s[0], s[1], nm(cs.includes('spot') ? 'spot' : 'mole')); }
  if (cs.includes('carbon')) put(e[0][0] - 20, cy - 60, nm('carbon')); if (cs.includes('therma')) put(...(ct('therma') === 'eye' ? [e[1][0] + 60, e[1][1] + 60] : ct('therma') === 'jaw' ? [430, vw.chin - 90] : [e[1][0] + 40, cy]), nm('therma')); if (cs.includes('ult')) put(...(ct('ult') === 'brow' ? [e[1][0], e[1][1] - 130] : [e[1][0], vw.chin - 120]), nm('ult')); for (const [k, X, Y] of [['rej', e[0][0] - 10, cy, '푸석한 볼'], ['aqua', vw.nose[0], vw.nose[1], '묵은 각질'], ['pico', e[1][0] + 10, cy - 40, '기미'], ['peel', e[0][0] - 10, cy + 40, '거친 피부결'], ['hair', 430, vw.chin - 80, '수염 자국'], ['btx', ...(ct('btx') === 'glab' ? [430, e[0][1] - 80] : ct('btx') === 'crow' ? [e[1][0] + 90, e[1][1]] : [430, vw.holes[4][1] - vw.holes[4][3] - 30])], ['pot', e[1][0] + 10, cy + 20, '여드름 흉터'], ['inm', 430, vw.chin - 70, '이중턱']]) if (cs.includes(k)) put(X, Y, nm(k));
  const ty = { dry: '건조', oily: '유분', sens: '민감', dull: '칙칙함' }[ctx.v.skin || 'dry'], sp0 = [[e[0][0] - 30, cy], [430, vw.chin - 90], [e[1][0] + 30, cy - 50], [430, e[0][1] - 150]].sort(() => Math.random() - .5), ex = [...sp0.map((q) => [...q, ty]), ...sp0.map((q) => [...q, '볕 자국'])]; if (ctx.v.chk) ex.splice(0, 9, ...sp0.map((q, i) => [...q, ['탄탄함', '촉촉함', '맑은 톤', '좋아짐'][i]]));
  for (const q of ex) if (o.length < 3 && !o.some((p) => p.n === q[2]) && !o.some((p) => Math.hypot(p.x - q[0], p.y - q[1]) < 170)) put(...q);
  finds.push(...o);
}
/* ── 피지 제거: 도구 다섯 가지 게임은 sebum.js ── */
const SC = makeScore({ x, R, cl, txt, sparks, flash, part, scr: () => [V.W, V.H], dpr: () => V.dpr, top: () => $('hud').offsetHeight + 10, toScr: (X, Y) => [X * sc + ox, Y * sc + oy], skin: (X, Y) => SN[(Y / C | 0) * MW + (X / C | 0)] || 0, ks: () => .55 / sc * 1.1, warm: (w) => { J.warm(w, 1); SB.rush.warm(w); } });
const SB = makeSebum({ sc: SC,  $, x, R, cl, disc, jolt, part, txt, big, say, step, bar, pan, D, L, SN, SW, MW, C, line: (i) => line(i), dirty: () => { dirty = true; }, combo: () => { combo++; comboT = 1; }, skill: (n) => skill(n), busy: () => ph !== 'dig', flash, sparks, scr: () => [V.W, V.H], cam: (z, X, Y) => { cam.to = z; cam.x = X; cam.y = Y; }, punch: (n, X, Y) => { if (cam.to === 1) { cam.x = X; cam.y = Y; } cam.p = Math.min(.14, cam.p + n); }, king: (mm, ch) => { ctx.king = mm; ctx.ch = ch; }, tm: () => tm, dpr: () => V.dpr, top: () => $('hud').offsetHeight + 10, pack: () => packOn(),
  box: () => { const a = Math.max(110, (34 - ox) / sc), b = Math.min(750, (V.W - 34 - ox) / sc); return op === 'hair' ? [a, vw.nose[1] + 90, b, Math.min(vw.chin - 20, (V.H - 130 - oy) / sc)] : op !== 'black' ? [170, vw.eyes ? vw.eyes[0][1] + 110 : 420, 690, vw.chin ? vw.chin - 70 : 1000] : [a, 470, b, Math.min(1230, (V.H - 118 - oy) / sc)]; },
  fly: (q) => { if (q.k === 'h' || q.k === 'm') return; const h = q.len * 1.05 | 0, w = 40, c = document.createElement('canvas'); c.width = w; c.height = h + 8; plug(c.getContext('2d'), w / 2, h + 2, q, 1); flakes.push({ cv: c, x: q.x + Math.sin(q.a) * h * .5 + R(-14, 14), y: q.y - h * .3 + R(-10, 10), w, h: h + 8, sz: 26, st: 0, lift: 0, ang: 0, rot: q.a + R(-1.1, 1.1), vx: 0, vy: 0, vr: 0, life: 1, dir: R(-1, 1) }); } });
/* 얼굴에 남은 피지 · 털을 털어 냄(a 가 있으면 흡입기 둘레만) */
const shed = (a) => { for (const f of flakes) if (f.st < 2 && (!a || Math.hypot(f.x - a[0], f.y - a[1]) < 84)) { f.st = 2; f.vx = R(-160, 160); f.vy = R(-460, -220); f.vr = R(-9, 9); S.flake(f.sz, pan(f.x)); } };
function digEnd() { if (flakes.length) { ph = 'flake'; fx0 = flakes.length; ptr = null; S.hush(); step('거즈로 닦아 내기'); bar(0); } else { big('뻥!'); cool(() => { ph = 'end'; tm = 0; }, '차갑게 모공 조이기'); } }
/* 코팩: 바르고 → 굳는 눈금을 보다가 → 떼기 */
function packOn() { $('dock').hidden = true; A.fill(0); rm = 3; dry = 0; ptr = null; Object.assign(fold, { nx: 0, ny: -1, f: -9999, want: 0, tens: 0, fly: 0, on: false, slip: false, pull: 0, lock: false }); ph = 'spread'; step('코팩 펴 바르기'); }
/* ── 다음 판: 한 증상을 끝내면 남은 증상으로. 장비를 다시 고름 ── */
const now = (f) => f();
const goSpot = (l, go) => { if (ty === 'kera') { A.fill(0); rm = 0; spots = l.map(([X, Y, r]) => ({ x: X, y: Y, r, ok: true })); moleInit(l, 1); return go(() => { ph = 'mole'; step('볼록한 걸 한 겹씩 깎기'); line(1); }); } rm = 1; spotInit(l); go(() => { ph = 'shoot'; step(ty === 'freck' ? '주근깨를 하나씩 콕콕' : '잡티를 꾹 눌러 쏘기'); line(1); }); };
const goMole = (l, go) => { moleInit(l); go(() => { ph = 'mole'; step(BURN()); line(1); }); };
const goGrid = () => { gridInit(); ph = 'grid'; step('자리 찍는 중'); line(1); }, goUlt = () => { ultInit(); ph = 'lines'; line(1); };
const goPico = () => { if (ty === 'root') return picoDots(); ph = 'tone'; puL = 0; J.place('tone', scatter(3 + sv, PT5, 90)); step(ty === 'isle' ? '섬마다 옮겨 다니며 쏘기' : '기미 위를 고르게 훑기'); line(1); };
function nextRound() {
  ty = more.shift(); rn++; sv = Math.max(1, sv - 1); ptr = null; S.hush(); $('name').textContent = `${ctx.p.n} ${rn + 1}/${rt}`; cells.length = dots.length = bumps.length = wrk.length = btp.length = moles.length = uvs.length = marks.length = chips.length = 0; spots = []; thr = []; done6 = {}; J.round(); puL = jmp = 0; cq = null; rd = hotN = gt = gp = dep = wr = uvA = combo = 0; pin = 0; A.fill(0); F.fill(0); for (let k = 0; k < N; k++) D[k] *= .3; rm = 0; tm = 0; bar(0); dirty = true;
  const pg = () => { PG.fill(0); PD.fill(0); for (const t of more) drawPig(ROUND[t], op === 'mole'); dirtyS = true; };
  ({ spot() { pg(); goSpot(ROUND[ty], now); }, mole() { pg(); goMole(ROUND[ty], now); }, rej: rejInit, btx: btxInit, pico() { picoInit(); goPico(); }, pot: potInit, therma: goGrid, ult: goUlt, inm() { ty === 'skin' ? glideInit() : inmInit(); } })[op]();
  S.chime(); kit(); say(op === 'pico' ? '속에서 더 올라왔네요?' : CASE[op][ty].ask);
}
/* 다른 시술 열세 가지의 콤보 · 피버 · 연쇄 · 마지막 한 방 */
const TL = { rej: () => [IM.syr, 24, 20, .72, 198, -1, 900, 0, 0], pot: () => [IM.ndl, 91, 104, .62, 110, 12, 1080, 0, 0], therma: () => [IM.therma, 88, 98, .60, 176, 14, 826, 0, 0], inm: () => [IM.inm, 125, 138, .72, 167, 11, 780, 0, 0], aqua: () => [IM.aqua, 66, 66, .66, 208, 22, 780, 0, 0] }, LZ = () => [IM.laser, 40, 62, .62, 168, 22, 1118, 26, 30];
const J = makeJoy({ sc: SC, x, R, cl, jolt, part, txt, big, say, step, bar, pan, flash, sparks, skill: (n) => skill(n), scr: () => [V.W, V.H], dpr: () => V.dpr, top: () => $('hud').offsetHeight + 10, tweezer: (...o) => SB.tweezer(...o), phase: (p) => { ph = p; ptr = null; tm = 0; shed(); }, fever: () => {}, clear: () => { T.length = 0; },
  cam: (z, X, Y) => { cam.to = z; cam.x = X; cam.y = Y; }, punch: (n, X, Y) => { if (cam.to === 1) { cam.x = X; cam.y = Y; } cam.p = Math.min(.14, cam.p + n); }, king: (o) => { ctx.v.joy = o; },
  jaw: () => (vw.poly.reduce((m, q) => Math.max(m, q[0]), 0) - 430) * .78, tool: (o, X, Y, d) => { const [im, a, b, z, th, off, c, u, w] = (TL[o] || LZ)(), g = d ? 0 : 34; tool(im, a, b, X + u + g, Y + w + g, z, 0, th, off, c); },
  spot: (o) => { const e = vw.eyes; if (o === 'btx') { const w = ty === 'crow' ? wrk[5] : null; return w ? [(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2 + 30] : [wkx, wky]; } if (o === 'hair' || o === 'inm' || o === 'ult') return [430, vw.chin - 105]; const r = o === 'therma' || o === 'pot' ? 84 : 76, tx = e ? e[1][0] + 14 : 450, ty2 = e ? e[1][1] + 186 : 720; let b = [tx, ty2], bs = 1e9; for (let Y = ty2 - 130; Y <= ty2 + 190; Y += 14) for (let X = tx - 130; X <= tx + 110; X += 14) { let bad = 0; for (let i = 0; i < 10; i++) if (!(SN[((Y + Math.sin(i * .628) * r) / C | 0) * MW + ((X + Math.cos(i * .628) * r) / C | 0)] > .6)) bad++; const q = bad * 90 + Math.hypot(X - tx, Y - ty2) + (e && Math.abs(X - 430) < 130 ? 160 : 0); if (q < bs) { bs = q; b = [X, Y]; } } return b; },
  prog: (e) => { if (op !== 'ult') return; for (let k = 0; k < N; k++) SG[k] = Math.min(SG[k], SG0[k] * (1 - e)); dirtyS = true; },
  glow: (X, Y) => { disc(X, Y, 130, (k, d) => { if (RG[k]) D[k] = Math.max(D[k], (1 - d * d) * .5); }); for (let k = 0; k < N; k++) if (RG[k]) L[k] = Math.max(L[k], .5 + .34 * SW[k]); if (op === 'ult') { SG.fill(0); dirtyS = true; } dirty = true; }, blast: (X, Y) => blast(X, Y) });
const JACT = ['shoot', 'mole', 'laser', 'tone', 'zaps', 'aqua', 'inj', 'thread', 'btx', 'ndl', 'stamp', 'lines', 'vec', 'suck', 'glide', 'spray'], FV = () => J.fever(), rbf = () => RB * (FV() ? 1.6 : 1); const jl = [0, 0];
const around = (X, Y, r, f) => { f(X, Y); for (let i = 0; i < 6; i++) f(X + Math.cos(i * 1.047) * r, Y + Math.sin(i * 1.047) * r); };
/* 덩어리가 펑 터지며 둘레를 한꺼번에 치움 */
function blast(X, Y) {
  const p0 = ph; if (ph === 'laser') around(X, Y, 84, (u, v) => burn(u, v, 1)); else if (ph === 'tone') for (let i = 0; i < 2; i++) around(X, Y, 66, (u, v) => { if (ph === p0) picoHit(u, v, 1); }); else if (ph === 'zaps') around(X, Y, 74, (u, v) => { if (ph === p0) hairHit(u, v, 1); });
  else if (ph === 'aqua') { for (const b of bits) if (!b.s && Math.hypot(b.x - X, b.y - Y) < 165) { b.s = 1; b.t = 0; J.warm(1 / (.55 * fx0)); } disc(X, Y, 165, (k) => { if (RG[k]) F[k] = 1; }); } else if (ph === 'spray') erase([X, Y], [X + 1, Y], 175, .5); dirty = true;
}
const scatter = (n, l, gap) => { const o = [], q = l.slice().sort(() => Math.random() - .5); for (const [X, Y] of q) { if (o.length >= n) break; const S1 = X * sc + ox, S2 = Y * sc + oy; if (S1 < 34 || S1 > V.W - 34 || S2 < 150 || S2 > V.H - 90 || o.some((p) => Math.hypot(p[0] - X, p[1] - Y) < gap)) continue; o.push([X, Y]); } return o; };
/* 딱 맞춤이 이어지면 가까운 곳으로 저절로 번짐 */
function spill(list, q, done) { if (auz || FV() || J.st() < 2) return; const p0 = ph, l = list.filter((o) => !o.ok && !o.qd).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y)).slice(0, Math.min(3, J.st() - 1) + M.link); l.forEach((o, i) => { o.qd = 1; J.later(.12 + i * .11, () => { o.qd = 0; if (ph !== p0 || o.ok || !list.includes(o)) return false; if (ptr && ptr.q === o) ptr.q = null; auz = true; o.h = 1; o.zi = 0; done(o); auz = false; return true; }, [q.x, q.y], [o.x, o.y]); }); }
/* 도구 줄에서 한 가지만 쓰는 짧은 판 */
const extra = (tool, msg, f) => { ph = 'dig'; rm = 0; A.fill(0); dirty = true; ptr = null; S.hush(); SB.start(() => { ptr = null; f(); }, [tool]); step(msg); };
/* ── 공통 난이도 1: 손 떼는 순간. 눈금이 노란 칸에 들 때 떼면 딱 맞음 ── */
const skill = (ok) => { sk.n++; sk.ok += ok; }, nag = (s, X, Y) => { if (nagT > 0) return; nagT = 1.5; txt(s, X, Y, 30); };
const zoneOf = (q) => { const a = .5 + ((q.x * 7 + q.y * 3) % 10) * .015; return [a, a + [0, .34, .26, .19][sv] + lv * .02]; };
function ring(X, Y, v, a, b, r = 56) { x.lineCap = 'butt'; const t = (u) => -1.571 + 6.283 * cl(u, 0, 1), arc = (u, w, c, z) => { x.strokeStyle = c; x.lineWidth = z; x.beginPath(); x.arc(X, Y, r, t(u), t(w)); x.stroke(); }; arc(0, 1, 'rgba(18,36,94,.55)', 15); arc(a, b, '#ffd63a', 15); arc(0, v, v > b ? '#ff6b4a' : '#fff7e6', 7); x.save(); x.translate(X, Y); x.rotate(t(v) + 1.571); x.fillStyle = '#fff'; x.strokeStyle = '#12245e'; x.lineWidth = 3; x.beginPath(); x.roundRect(-5, -r - 13, 10, 26, 5); x.fill(); x.stroke(); x.restore(); }
function zTick(q, dt, rate, done) {
  if (FV()) { q.h += dt * 7; jolt(q.x, q.y, 70, -14); if (q.h >= 1) { q.h = 1; q.zi = 0; skill(1); done(q); } return; }
  const [a, b] = zoneOf(q); if (!q.h) { S.tick(); S.buzz(5); jolt(q.x, q.y, 50, -6); } q.h += dt * rate; if (!q.zi && q.h >= a) { q.zi = 1; S.ding(1); S.buzz(8); }
  if (q.h > b + .1) { skill(0); J.perf(false); q.zi = 0; q.h = 1; disc(q.x, q.y, 74, (k, d) => { if (RG[k]) D[k] = Math.max(D[k], (1 - d) * .9); }); dirty = true; txt('조금 셌어요', q.x, q.y - 76, 30); if (ptr) ptr.dead = 1; S.hush(); done(q); }
}
function zUp(q, done) { if (!q || q.ok || !q.h) return; const [a, b] = zoneOf(q); if (q.h >= a) { pfk = q.h <= b ? 1 : 0; skill(pfk ? 1 : .5); J.perf(!!pfk, q.x, q.y); q.zi = 0; q.h = 1; if (J.st() < 2) txt('딱!', q.x, q.y - 76, 30); S.hush(); done(q); } else { if (q.h > .1) txt('조금만 더', q.x, q.y - 76, 30); q.h *= .4; q.zi = 0; } }
const ZP = { inj: () => rejDone, btx: () => btxDone, ndl: () => ndlDone, suck: () => suckDone, mole: () => moleBurn };
/* ── 공통 난이도 2: 움찔. 참다가 움직이니 잠깐 손을 떼고 기다림 ── */
const WIN = ['shoot', 'mole', 'inj', 'btx', 'ndl', 'stamp', 'lines', 'suck'];
/* 손님 버릇: 얼굴이 진짜로 움직임(손끝 자리도 같이 옮겨 감). 심할수록 조금 더 큼 */
const SWAY = ['shoot', 'mole', 'inj', 'btx', 'ndl', 'stamp', 'lines', 'suck', 'tone', 'zaps', 'laser', 'thread', 'dig', 'glide', 'vec', 'aqua'], bump = (u, w) => u < w ? Math.sin(u / w * Math.PI) : 0;
/* 버릇 이름표: 잠깐 보였다 사라짐 */
export const quirkTag = (n) => { const e = $('qk'); e.textContent = n || ''; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; };
let swx = 0, swy = 0, swT = 0;
const qk = () => (ctx && ctx.p && QUIRK[ctx.p.id]) || {};
function sway(dt) {
  let X = 0, Y = 0; const k = qk().k; if (SWAY.includes(ph) && CASE[op]) { swT += dt; const t = swT;
    if (k === 'wave') { X = Math.sin(t * 1.15) * 17; Y = Math.sin(t * 2.3) * 5; } else if (k === 'dance') { X = Math.sin(t * 2.1) * 9; Y = -Math.abs(Math.sin(t * 2.1)) * 7; } else if (k === 'beat') Y = -bump(t % .72, .2) * 9;
    else if (k === 'breath') { const u = t % 5.4; Y = u < 3.6 ? -14 * Math.min(1, u / 1.1) : u < 4 ? -14 + (u - 3.6) * 55 : 8 * (1 - (u - 4) / 1.4); } else if (k === 'laugh') { const u = t % 4.6; if (u > 3.3) { const e = bump(u - 3.3, 1.3); X = Math.sin(t * 31) * 5 * e; Y = Math.sin(t * 24) * 7 * e; } }
    else if (k === 'peek') X = [0, 17, 17, -17, 0, -17][(t / 1.7 | 0) % 6]; else if (k === 'doze') { const u = t % 6; X = u < 5.2 ? u * u * .85 : 0; Y = u < 5.2 ? u * u * .5 : -4; } }
  const g = .7 + sv * .2, e = 1 - Math.exp(-dt * (k === 'peek' ? 7 : 16)); swx += (X * g - swx) * e; swy += (Y * g - swy) * e;
}
function wince(dt) {
  if (nagT > 0) nagT -= dt; if (wn.s === 0) { oxS = 0; const q = qk(); if (q.k === 'still' || (sv < 2 && q.k !== 'scare') || !WIN.includes(ph)) return; if (ptr) wn.t += dt; if (wn.t > wn.at) { wn.s = 1; wn.t = 0; say((q.w || ['으으, 잠깐만요…', '어, 어, 재채기가…', '간지러워서…'])[wn.k++ % 3]); S.stick(0); S.buzz([12, 40, 12]); } return; }
  wn.t += dt; if (wn.s === 1) { oxS = Math.sin(wn.t * 46) * 2.2; if (wn.t > .95) { wn.s = 2; wn.t = 0; if (ptr && !ptr.dead) { skill(0); const a = aim(ptr); disc(a[0], a[1], 90, (k, d) => { if (RG[k]) D[k] = Math.max(D[k], (1 - d) * .85); }); dirty = true; if (ptr.q && ptr.q.h) ptr.q.h *= .3; ptr.dead = 1; combo = 0; S.hush(); big('움찔!'); } else { skill(1); txt('잘 기다렸어요', 430, 640, 34); } } } else { oxS = Math.sin(wn.t * 34) * 13 * Math.max(0, 1 - wn.t / .55); if (wn.t > .55) { wn.s = 0; wn.t = 0; wn.at = (sv > 2 ? R(3, 5) : R(4.5, 7.5)) * (qk().k === 'scare' ? .75 : 1); say(''); } }
}
/* ── 공통 난이도 3: 열. 한곳에 오래 있으면 뜨거워 안 들음 ── */
const hotLim = () => [0, .74, .62, .52][sv] - (ty === 'hot' ? .1 : 0) + (qk().k === 'cold' ? .14 : 0);
function hot(X, Y) { const k = (Y / C | 0) * MW + (X / C | 0); if (!(D[k] > hotLim())) { if (++hotN % 14 === 0) skill(1); return false; } if (nagT <= 0) skill(0); nag('뜨거워요, 옮겨요', X, Y - 90); S.loop('sizzle', .05); return true; }
const cooling = (dt, r = .45) => { const e = Math.exp(-dt * r); for (let k = 0; k < N; k++) if (D[k] > .02) D[k] *= e; dirty = true; };
/* ── 공통 난이도 4: 기다렸다가 알맞을 때 누르기 ── */
function wait(name, T, f) { const w = [0, .30, .22, .15][sv] + lv * .015, a = R(.52, .66); gz = { v: 0, T, a, b: a + w, f, in: 0 }; ph = name; tm = 0; ptr = null; bar(0); }
function gauge() { const D2 = V.dpr, w = Math.min(420, V.W - 48); x.save(); x.setTransform(D2, 0, 0, D2, (V.W / 2 - w / 2) * D2, (V.H * .80) * D2); x.fillStyle = 'rgba(255,247,230,.97)'; x.beginPath(); x.roundRect(-12, -16, w + 24, 62, 22); x.fill(); x.fillStyle = '#d8def0'; x.beginPath(); x.roundRect(0, 0, w, 30, 12); x.fill(); x.fillStyle = '#ff9b7d'; x.beginPath(); x.roundRect(gz.b * w - 14, 0, w - gz.b * w + 14, 30, 12); x.fill(); x.fillStyle = '#ffd63a'; x.fillRect(gz.a * w, 0, (gz.b - gz.a) * w, 30); x.fillStyle = '#1746c9'; x.beginPath(); x.roundRect(gz.v * w - 6, -9, 12, 48, 6); x.fill(); x.restore(); }
function waitTick(dt) { gz.v = Math.min(1, gz.v + dt / gz.T); bar(gz.v); if (!gz.in && gz.v >= gz.a) { gz.in = 1; S.ding(2); S.buzz(12); big('지금!'); } if (gz.v >= 1) waitTap(); }
function waitTap() { const { v, a, b, f } = gz; if (v < a) { if (a - v < .5) nag('아직이에요', 430, 660); return; } gz = null; const g = v <= b ? 1 : 0; skill(g); if (g) { skill(1); big('딱 맞췄다!'); S.chime(); } else txt('조금 늦었어요', 430, 640, 34); f(g); }
/* ── 장비 고르기: 증상 단면을 보고 닿는 범위가 맞는 팁을 고름 ── */
function kit() {
  if (ctx.v.crs) { say('지난번 장비 그대로 할게요.'); return; } const p0 = ph, s0 = $('st').textContent, dh = $('dial').hidden, c = { ...CASE[op][ty], s: sv }, ks = Object.keys(CASE[op]).sort(() => Math.random() - .5), my = token; ph = 'kit'; $('dial').hidden = true; step('장비 고르기'); let n = 0;
  $('kit').innerHTML = `<div class="kh">${cut(c, 0)}<span><b>${c.n}</b>${pips(c.s)}</span></div><div class="kc">${ks.map((t) => `<button data-t="${t}" ${t === ty ? 'data-b="tap"' : ''}>${cut(CASE[op][t], 1)}<b>${CASE[op][t].tip}</b></button>`).join('')}</div>`; $('kit').hidden = false;
  for (const b of $('kit').querySelectorAll('button')) b.onclick = () => { if (my !== token || ph !== 'kit' || b.disabled) return; S.wake(); const q = CASE[op][b.dataset.t]; if (b.dataset.t !== ty) { n++; b.disabled = true; b.classList.add('no'); S.stick(0); say(q.d < c.d ? '그건 깊이가 모자라요.' : q.d > c.d ? '그건 너무 깊어요.' : q.w > c.w ? '그건 너무 넓어요.' : '그건 너무 좁아요.'); return; }
    skill(n ? 0 : 1); b.classList.add('ok'); S.ding(3); S.buzz(12); say(c.why); setTimeout(() => { if (my !== token) return; $('kit').hidden = true; ph = p0; tm = 0; step(s0); $('dial').hidden = dh; }, 1100); };
}
/* 피지 기둥: 뿌리는 뽀얗고 끝은 거뭇함 */
function plug(g, X, Y, q, o) {
  const h = q.len * o, n = 14; g.lineCap = 'round'; const at = (u) => [X + Math.sin(u * 2.6 + q.cv) * 7 * u, Y - h * u];
  for (const [d, c, e] of [[0, '#c9a878', 1], [-1.4, '#f6e7bf', .72], [-2.6, '#fffbe9', .26]]) { g.strokeStyle = c; for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n); g.lineWidth = q.r * 2 * e * (1.05 - .35 * (i / n)); g.beginPath(); g.moveTo(a[0] + d, a[1]); g.lineTo(b[0] + d, b[1]); g.stroke(); } }
  const t = at(1); g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(t[0], t[1], q.r * .72, 0, 7); g.fill();
}
/* ── 점 빼기: 태우고 → 거즈로 닦고 → 한 겹 더 ── */
const moles = [];
function moleInit(list, ke) { const l = ke ? [1, 2, 3][sv - 1] : { flat: 1, raise: 2, root: 3 }[ty] || 2; for (const [X, Y, r] of list) moles.push({ x: X, y: Y, r, r0: r, ke, lay: ty === 'flat' ? 1 : Math.max(1, l + (Math.random() * 2 | 0) - (sv < 2 ? 1 : 0)), h: 0, wp: 0, st: 0 }); fx0 = moles.reduce((a, m) => a + m.lay, 0); }
const BURN = () => ty === 'kera' ? '볼록한 걸 한 겹씩 깎기' : '꾹 태우다 노란 칸에서 떼기';
function moleBurn(q) { q.st = 1; q.wp = 1; S.tick(); S.buzz(12); S.hush(); J.hit(q.x, q.y, 1 / (.6 * fx0)); if (pfk && q.lay > 1) { q.lay--; txt('두 겹 한 번에!', q.x, q.y + 84, 36); sparks(q.x, q.y, 12, '#ffb24a'); S.crack(1); } pfk = 0; if (FV()) { q.wp = 0; smoke(q.x, q.y, 2, '#dcd6d0'); return moleLayer(q); } step('젖은 거즈로 닦기'); }
/* 한 겹 걷어 냄 */
function moleLayer(q) { q.lay--; q.h = 0; const n = moles.reduce((s, m) => s + (m.st < 2 ? m.lay : 0), 0); bar(1 - n / fx0); S.ding(fx0 - n); S.loop('brush', 0); if (q.lay <= 0) { q.st = 2; disc(q.x, q.y, q.r0 * 1.7, (k, d) => { D[k] = Math.max(D[k], (1 - d) * .9); }); dirty = true; txt('깨끗!', q.x, q.y - 52); part({ t: 'ring', x: q.x, y: q.y, r: q.r0 * 2, k: 2.2, vx: 0, vy: 0 }); if (moles.filter((m) => m.st === 2).length === 2) line(2); } else { q.st = 0; q.r *= .8; txt('한 겹 더', q.x, q.y - 52); } step(BURN()); if (!n) { ptr = null; S.hush(); big('말끔!'); if (op === 'spot') { ph = 'over1'; tm = 0; } else if (ty === 'root') { SB.roots(moles.map((m) => [m.x, m.y]), sv, lv); moles.length = 0; extra('pin', '남은 뿌리 살살 뽑기', () => { big('뿌리까지!'); ph = 'end'; tm = 0; }); } else { ph = 'end'; tm = 0; } } }
function moleTick(a, dt, mv) {
  let q = null, bd = FV() ? 110 : 62; for (const m of moles) if (m.st < 2) { const d = Math.hypot(m.x - a[0], m.y - a[1]) - (m.st ? 14 : 0); if (d < bd) { bd = d; q = m; } }
  if (ptr.q && ptr.q !== q && !ptr.q.st) zUp(ptr.q, moleBurn); if (!ptr) return; ptr.q = q; if (!q) { S.loop('sizzle', 0); S.loop('hum', 0); return; }
  if (q.st === 0) { if (ptr.wipe && !FV()) return; S.loop('sizzle', .10); S.loop('hum', .03, 300 + q.h * 500); if (Math.random() < .5) smoke(q.x, q.y, 1, '#dcd6d0'); if (Math.random() < .3) { sparks(q.x, q.y, 2, '#ffb24a'); jolt(q.x, q.y, 60, R(2, 5)); } zTick(q, dt, (ty === 'root' ? .75 : .95) + sv * .1, moleBurn); }
  else if (mv > 0) { ptr.wipe = 1; q.wp -= mv / (FV() ? 60 : 230); S.loop('brush', .12, 900); if (q.wp <= 0) moleLayer(q); }
}
/* ── 재생 테이프 ── */
const patches = [];
function patchInit(list, on) {
  let o = list.map(([X, Y, r]) => ({ x: X, y: Y, r: r * 1.15 + 22 })); for (let g = 1; g;) { g = 0; for (let i = 0; i < o.length && !g; i++) for (let j = i + 1; j < o.length; j++) { const a = o[i], b = o[j], d = Math.hypot(a.x - b.x, a.y - b.y), r = (d + a.r + b.r) / 2; if (d < (a.r + b.r) * .92 && r < 112) { o[i] = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r }; o.splice(j, 1); g = 1; break; } } }
  for (const p of o) patches.push({ ...p, on, old: on, z: 0, pull: 0, dx: 0, dy: 0, fly: 0, vx: 0, vy: 0, rot: R(-.3, .3) }); fx0 = patches.length;
}
function drawPatch(p, dt) {
  if (!p.on) { x.save(); x.translate(p.x, p.y); x.setLineDash([12, 12]); x.lineWidth = 5; x.strokeStyle = 'rgba(255,247,230,.95)'; x.beginPath(); x.arc(0, 0, p.r, 0, 7); x.stroke(); x.restore(); return; }
  p.z += (1 - p.z) * Math.min(1, dt * 16); const e = p.fly ? 1 : cl(p.pull / 110, 0, 1), an = Math.atan2(p.dy, p.dx);
  if (p.fly) { p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += 5 * dt; }
  x.save(); x.translate(p.x, p.y);
  if (e > 0) { x.save(); x.translate(8 + e * 10, 12 + e * 16); x.globalAlpha = .22; x.fillStyle = '#5a1c10'; x.beginPath(); x.arc(0, 0, p.r, 0, 7); x.fill(); x.restore(); x.rotate(an); x.translate(e * 34, 0); x.scale(1 + e * .22 - (p.fly ? .5 * Math.abs(Math.sin(p.rot)) : 0), 1 - e * .16); x.rotate(-an); }
  x.scale(1.22 - .22 * p.z, 1.22 - .22 * p.z); x.rotate(p.rot);
  const g = x.createRadialGradient(-p.r * .3, -p.r * .4, p.r * .1, 0, 0, p.r); g.addColorStop(0, 'rgba(255,240,214,.86)'); g.addColorStop(.8, 'rgba(238,206,164,.80)'); g.addColorStop(1, 'rgba(214,172,126,.92)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, p.r, 0, 7); x.fill();
  if (p.old) { const w = x.createRadialGradient(-6, -8, 2, 0, 0, p.r * .66); w.addColorStop(0, 'rgba(255,255,255,.98)'); w.addColorStop(.75, 'rgba(255,252,244,.9)'); w.addColorStop(1, 'rgba(255,250,238,0)'); x.fillStyle = w; x.beginPath(); x.ellipse(0, 0, p.r * .66, p.r * .58, .4, 0, 7); x.fill(); }
  x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(0, 0, p.r - 5, 3.5, 5.1); x.stroke(); x.restore();
}
/* ── 써마지: 칸마다 퉁 ── */
const cells = []; let CS = 84;
function gridInit() {
  CS = { cheek: 84, eye: 50, jaw: 66 }[ty] || 84; const e = vw.eyes, y0 = ty === 'jaw' ? vw.chin - 300 : ty === 'eye' ? e[0][1] - 96 : e[0][1] + 78; let r = 0; for (let Y = y0; Y < vw.chin - 34; Y += CS, r++) for (let X = 430 - CS * 6; X <= 430 + CS * 6; X += CS) { const k = (Y / C | 0) * MW + (X / C | 0), q = X * sc + ox; if (q < 30 || q > V.W - 30 || !(SN[k] > .9) || SW[k] < (ty === 'eye' ? .2 : .5)) continue; if (ty !== 'eye' && (X < 170 || X > 690)) continue; if (ty === 'eye' && !e.some(([a, b], i) => { const u = (X - a) / 172, w = (Y - b) / 112; return u * u + w * w < 1 && (Math.abs(X - a) > 104 || Math.abs(Y - b) > 60) && (i ? X > a - 70 : X < a + 70); })) continue; cells.push({ x: X, y: Y, r, ok: false, t: 0 }); }
  fx0 = cells.length; tm = 0;
}
function stamp(X, Y) {
  let q = null, bd = (CS * .72 + lv * 4) * (FV() ? 1.5 : 1); for (const c of cells) if (!c.ok) { const d = Math.hypot(c.x - X, c.y - Y); if (d < bd) { bd = d; q = c; } } if (!q) return 0;
  const hit = [q]; if (lv > 2) { const m = cells.find((c) => !c.ok && c !== q && c.r === q.r && Math.abs(c.x - q.x) < CS * 1.2); if (m) hit.push(m); }
  for (const c of hit) { c.ok = true; c.t = 1; disc(c.x, c.y, 150, (k, d) => { const w = 1 - d * d; SG[k] = Math.max(0, SG[k] - SG0[k] * w * .24); if (RG[k]) { D[k] = Math.max(D[k], w * w * .34); L[k] = Math.max(L[k], .5 + .34 * w * SW[k]); } }); part({ t: 'ring', x: c.x, y: c.y, r: 60, k: 3, vx: 0, vy: 0 }); smoke(c.x, c.y, 2, '#eaf6ff'); }
  J.hit(q.x, q.y, hit.length / (.55 * fx0), hit.length); if (!auz && !FV() && cells.every((c) => c.r !== q.r || c.ok)) cells.filter((c) => !c.ok).sort((a, b) => Math.abs(a.r - q.r) - Math.abs(b.r - q.r) || Math.abs(a.x - q.x) - Math.abs(b.x - q.x)).slice(0, 3 + M.link).forEach((c, i) => J.later(.14 + i * .1, () => { if (ph !== 'stamp' || c.ok) return false; auz = true; stamp(c.x, c.y); auz = false; return true; }, [q.x, q.y], [c.x, c.y]));
  dirty = dirtyS = true; combo++; comboT = 1.2; jolt(q.x, q.y, 105, -24); S.thum(combo - 1, pan(q.x)); S.buzz(22);
  const n = cells.filter((c) => c.ok).length; bar(n / fx0); if (cells.every((c) => c.r !== q.r || c.ok)) { txt(['쫙!', '탱글!', '착!'][q.r % 3], 430, q.y - 40); S.ding(q.r); jolt(430, q.y, 260, -16); } if (n === fx0 >> 1) line(2);
  if (n === fx0) { ptr = null; big('한 바퀴 끝!'); S.chime(); cool(ty === 'eye' || rn ? () => { ph = 'lift'; tm = 0; big(ty === 'eye' ? '눈이 번쩍!' : '쫀쫀!'); S.chime(); } : vecInit, '한 바퀴 돌았으니 식히기'); } return 1;
}
/* ── 울쎄라: 속 화면을 보며 선을 긋는다 ── */
const dots = []; let dep = 0; const DPS = [['4.5mm', '근막층', 0], ['3.0mm', '깊은 진피', 1], ['1.5mm', '얕은 진피', 2]]; let DEP = DPS;
function ultInit() { dep = 0; DEP = ty === 'jaw' ? DPS : DPS.slice(1); ultLines(); }
function ultLines() {
  dots.length = 0; const ch = vw.chin, w = Math.min(255, (vw.poly.reduce((m, q) => Math.max(m, q[0]), 0) - 430) * .74); let l = 0;
  const ey = vw.eyes, up = ty === 'thin' ? 130 : 0; for (const s of [-1, 1]) for (let i = 0; i < 2; i++, l++) { const ex = ey[s < 0 ? 0 : 1], a = ty === 'brow' ? [ex[0] - s * 60 + i * s * 95, ex[1] - 92 - dep * 8] : [430 + s * w * (.42 + dep * .05), ch - 60 - up - i * 118 - dep * 26], b = ty === 'brow' ? [ex[0] - s * 40 + i * s * 88, ex[1] - 212 - dep * 14] : [430 + s * w * (1 - (i ? 0 : .06)), ch - 200 - up - i * 128 - dep * 30]; for (let j = 0; j < 12; j++) dots.push({ x: a[0] + (b[0] - a[0]) * j / 11, y: a[1] + (b[1] - a[1]) * j / 11 - Math.sin(j / 11 * 3.14) * -14, l, j, ok: false }); }
  step(DEP[dep][0] + ' ' + DEP[dep][1] + ' 끌어올리기'); bar(dep / DEP.length); tm = 0;
}
/* 한 줄을 이으면 다음 줄이 도미노처럼 반쯤 따라옴 */
const U2 = (e, g) => { if (!g || auz) return; g.slice(0, 6).forEach((d, i) => J.later(.1 + i * .06, () => { if (ph !== 'lines' || d.ok || !dots.includes(d)) return false; auz = true; ultHit(d.x, d.y, 1); auz = false; return i % 5 === 0; }, i ? [d.x, d.y] : [e.x, e.y], [d.x, d.y])); };
function ultHit(X, Y, au) {
  if (au !== 1 && !FV() && ptr && ptr.sp > [0, 5200, 3200, 2300][sv]) { if (nagT <= 0) skill(0); nag('선이 끊겨요, 천천히', X, Y - 90); return; }
  let n = 0; const rr = (40 + lv * 5) * (FV() ? 2 : 1); for (const d of dots) if (!d.ok && Math.hypot(d.x - X, d.y - Y) < rr) { d.ok = true; n++; S.ult(d.j, pan(d.x)); disc(d.x, d.y, 120, (k, q) => { const w = 1 - q * q; SG[k] = Math.max(0, SG[k] - SG0[k] * w * .05); if (RG[k]) L[k] = Math.max(L[k], .5 + .26 * w * SW[k]); }); jolt(d.x, d.y, 70, -7); part({ t: 'flash', x: d.x, y: d.y, r: 30, k: 5, vx: 0, vy: 0 }); }
  if (!n) return; J.hit(X, Y, n / 46, 1, true); dirty = dirtyS = true; S.buzz(6); const l = [0, 1, 2, 3].filter((i) => dots.filter((d) => d.l === i && !d.ok).length < 3); for (const i of l) { for (const d of dots) if (d.l === i && !d.ok) d.ok = true; if (!done6['u' + dep + i]) { done6['u' + dep + i] = 1; skill(1); const e = dots.filter((d) => d.l === i)[11], g = [0, 1, 2, 3].map((k) => dots.filter((d) => d.l === k)).find((w) => w.every((d) => !d.ok)); txt('쭉!', e.x, e.y - 34); S.chain(4); U2(e, g); } }
  const c = dots.filter((d) => d.ok).length; bar((dep + c / dots.length) / DEP.length); if (c === dots.length) { S.ding(dep * 2); if (dep === 0) line(2); if (dep < DEP.length - 1) { big(['한 층 올라붙고', '또 한 층!'][dep]); dep++; ultLines(); if (dep === DEP.length - 1) cool(() => { ph = 'lines'; step(DEP[dep][0] + ' ' + DEP[dep][1] + ' 끌어올리기'); }); } else { ph = 'lift'; tm = 0; ptr = null; big('쫙 올라갔다!'); S.chime(); } }
}

/* ── 공통: 세기 맞추기 → 시험 한 발 ── */
const DIALS = ['spot', 'mole', 'carbon', 'pico', 'hair', 'pot', 'therma', 'inm', 'ult']; let dl = null, marks = [];
/* 살빛이 짙을수록 약하게, 나머지는 손님마다 조금씩 다름 */
function goalOf() { const t = ctx.p.tint, dark = 1 - (t[0] + t[1] + t[2]) / 3; let h = 0; for (const c of ctx.p.id + op) h = (h * 31 + c.charCodeAt(0)) % 97; const las = !['pot', 'therma', 'inm', 'ult'].includes(op); return cl(Math.round(6 + (h % 4 - 1) - (las ? dark * 11 : 0)), 3, 9); }
function dial(next, w = 0) {
  if (!DIALS.includes(op)) return next(); const g = goalOf(), kp = ctx.dial; if (kp) { say(`지난 기록대로 세기 ${kp}`); S.tick(); return next(); }
  let k = 0, bd = 1e9; for (let j = 4; j < MH - 4; j++) for (let i = 4; i < MW - 4; i++) { const q = j * MW + i; if (SN[q] < .97 || SW[q] < .6) continue; const X = (i + .5) * C, Y = (j + .5) * C, d = Math.hypot(X - 590, Y - (vw.chin - 330)); if (d < bd) { bd = d; k = q; } }
  dl = { x: (k % MW + .5) * C, y: ((k / MW | 0) + .5) * C, g, n: 0, next, busy: false, lo: 1, hi: 10 }; ph = 'dial'; step('세기 맞추기'); $('dial').hidden = false; $('di').value = 5; $('dv').textContent = 5; $('dz').className = ''; $('dx').textContent = '시험 한 발'; if (lv > 2) zone(g - 1, g + 1);
}
const zone = (a, b) => { const z = $('dz'); a = cl(a, 1, 10); b = cl(b, 1, 10); z.style.left = `calc(19px + (100% - 38px) * ${(a - 1) / 9} - 14px)`; z.style.width = `calc((100% - 38px) * ${(b - a) / 9} + 28px)`; z.className = 'on'; };
const setD = (v) => { $('di').value = v; $('dv').textContent = $('di').value; S.tick(); };
$('di').oninput = () => { $('dv').textContent = $('di').value; S.tick(); }; $('dm').onclick = () => setD(+$('di').value - 1); $('du').onclick = () => setD(+$('di').value + 1);
$('dx').onclick = () => {
  if (!dl || dl.busy || ph !== 'dial') return; S.wake(); const v = +$('di').value, d = v - dl.g; dl.n++; dl.busy = true; const my = token; flash(dl.x, dl.y, 40 + v * 7); jolt(dl.x, dl.y, 80, 3 + v); S.zap(v % 6, pan(dl.x), true); marks.push({ x: dl.x, y: dl.y, t: 0, k: Math.abs(d) < 2 ? 1 : d < 0 ? 0 : 2 });
  if (Math.abs(d) < 2) { disc(dl.x, dl.y, 60, (k, q) => { if (RG[k]) D[k] = Math.max(D[k], (1 - q) * .5); }); dirty = true; big('딱 좋아요'); S.chime(); if (dl.n < 3) ctx.v.sat = Math.min(5, (ctx.v.sat || 3) + .5); ctx.keep && ctx.keep(op, v); $('dx').textContent = '이 세기로 시작'; zone(dl.g - 1, dl.g + 1); setTimeout(() => { if (my !== token || !dl) return; const n = dl.next; dl = null; marks.length = 0; $('dial').hidden = true; n(); }, 900); return; }
  if (d < 0) { dl.lo = Math.max(dl.lo, v + 1); say(['간지러운데요?', '쏘신 거 맞아요?'][dl.n % 2]); txt('조금 약해요', dl.x, dl.y - 80); } else { dl.hi = Math.min(dl.hi, v - 1); disc(dl.x, dl.y, 90, (k, q) => { if (RG[k]) D[k] = Math.max(D[k], (1 - q * q)); }); dirty = true; say(['앗, 뜨거!', '어이쿠!'][dl.n % 2]); txt('조금 세요', dl.x, dl.y - 80); S.buzz([20, 20, 20]); }
  zone(dl.lo, dl.hi); setTimeout(() => { if (dl) dl.busy = false; }, 380);
};
/* ── 공통: 달아오른 피부를 아이스 롤러로 식히기 ── */
let cq = null, bk1 = 0; const lapC = (rate) => { let n = 0, all = 0; const a = Math.max(0, Math.ceil((18 - ox) / sc / C)), b = Math.min(MW, Math.floor((V.W - 18 - ox) / sc / C)); for (let j = 0; j < MH; j += 2) for (let i = a; i < b; i += 2) { const k = j * MW + i; if (SN[k] > .75) { all++; if (D[k] < rate) n++; } } return all ? n / all : 1; };
function cool(next, s) { cq = { next, s: $('st').textContent, b: $('bi').style.transform }; ptr = null; S.hush(); for (let k = 0; k < N; k++) if (RG[k]) D[k] = Math.max(D[k], SW[k] * (.5 + NZ[k] * .4)); dirty = true; ph = 'cool'; covT = 0; step(s || '아이스 롤러로 식히기'); bar(0); say(['얼굴에서 김 나요.', '후끈후끈해요!', '계란도 익겠어요.'][Math.random() * 3 | 0]); }
function chill(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(q / 40)); for (let i = 1; i <= n; i++) disc(a[0] + dx * i / n, a[1] + dy * i / n, 104, (k, d) => { D[k] *= .30 + d * .3; }); for (const u of bumps) if (Math.hypot(u.x - b[0], u.y - b[1]) < 120) u.h = Math.max(.32, u.h * .8); dirty = true; if (Math.random() < .3) part({ t: 'smoke', x: b[0] + R(-40, 40), y: b[1] + R(-20, 20), vx: R(-30, 30), vy: R(-60, -20), r: R(12, 26), k: 1.2, c: '#e8f7ff' }); }
/* ── 숨은 색소: 불을 끄고 보랏빛 등으로 한 번 더 ── */
const uvs = []; let uvA = 0;
function uvInit() { uvs.length = 0; for (let i = 0; i < 1400 && uvs.length < 4; i++) { const X = R(170, 690), Y = R(300, vw.chin - 90), k = (Y / C | 0) * MW + (X / C | 0); if (SN[k] < .97 || SW[k] < .6 || spots.some((s) => Math.hypot(s.x - X, s.y - Y) < s.r + 40) || uvs.some((s) => Math.hypot(s.x - X, s.y - Y) < 130)) continue; uvs.push({ x: X, y: Y, r: R(20, 30), t: 0, ok: false }); } if (!uvs.length) { ph = 'end'; tm = 0; return; } uvA = 0; ph = 'uv'; step('숨은 잡티 찾기'); bar(0); S.whoosh(); say('아직 남았어요?'); }
/* ── 고르게 자리 잡기 ── */
function spread(n, gap, ok) { const o = []; for (let g = gap; g > gap * .6 && o.length < n; g -= 6) { o.length = 0; let r = 0; for (let Y = vw.poly.reduce((m, q) => Math.min(m, q[1]), 1e4) + 40; Y < vw.chin - 20; Y += g * .87, r++) for (let X = 430 - g * 5 + (r % 2) * g / 2; X < 430 + g * 5; X += g) { const k = (Y / C | 0) * MW + (X / C | 0); if (X < 40 || X > 824 || SN[k] < .95 || SW[k] < .55 || !ok(X, Y)) continue; const S1 = X * sc + ox; if (S1 < 30 || S1 > V.W - 30) continue; o.push([X, Y]); } } while (o.length > n) o.splice(Math.random() * o.length | 0, 1); return o; }
const cheeks = (X, Y) => Y > vw.eyes[0][1] + 66 && Math.abs(X - 430) > 86;
/* ── 리쥬란: 콕콕 넣으면 볼록 ── */
const bumps = [];
/* 눈가: 바늘을 눕혀 선을 따라 천천히 끌며 넣음. 빠르면 끊기고 멈추면 뭉침 */
function thrInit() { thr = []; const n = [2, 2, 3][sv - 1]; for (const s of [0, 1]) for (let i = 0; i < n; i++) { const [ex, ey] = vw.eyes[s], d = s ? 1 : -1, l = []; for (let j = 0; j <= 14; j++) { const u = j / 14, X = cl(ex - d * 70 + d * u * (175 - i * 14), (34 - ox) / sc, (V.W - 34 - ox) / sc); l.push([X, ey + 60 + i * 30 + Math.sin(u * 2.6) * 20 - u * u * (52 + i * 6)]); } thr.push({ l, u: 0, z: Array(15).fill(0), ok: false }); } ph = 'thread'; step('선을 따라 천천히 끌기'); bar(0); line(1); }
function thrTick(p, a, dt) {
  const t = thr.find((q) => !q.ok); if (!t) return; const i = Math.min(14, Math.floor(t.u)), [X, Y] = t.l[i], d = Math.hypot(a[0] - X, a[1] - Y); if (!p.th) { if (d > 66) { S.loop('hum', 0); return; } p.th = 1; S.tick(); }
  const nx = t.l[Math.min(14, i + 1)], lim = 520 - sv * 70; if (!FV() && p.sp > lim && d > 40) { if (nagT <= 0) skill(0); nag('끊겨요, 천천히', a[0], a[1] - 90); S.loop('hum', 0); if (d > 110) p.th = 0; return; }
  S.loop('hum', .05, 300 + t.u * 26); t.z[i] = Math.min(1.7, t.z[i] + dt * (FV() ? 12 : 3.2)); jolt(X, Y, 44, -5); if (t.z[i] > 1.65) nag('뭉쳐요, 옮겨요', a[0], a[1] - 90);
  const vx = nx[0] - X, vy = nx[1] - Y, q = ((a[0] - X) * vx + (a[1] - Y) * vy) / (vx * vx + vy * vy || 1); if ((q > .55 || i === 14) && t.z[i] > .55 && d < 80) { t.u = i + 1; J.hit(X, Y, 1 / (7.5 * thr.length), 1, true); S.buzz(4); S.pop(0, pan(X)); disc(X, Y, 46, (k, e) => { if (RG[k]) { D[k] = Math.max(D[k], (1 - e) * .25); L[k] = Math.max(L[k], .5 + .4 * (1 - e) * SW[k]); } }); dirty = true; bar((thr.filter((o) => o.ok).length + t.u / 15) / thr.length); }
  if (t.u >= 15) { t.ok = true; const big2 = t.z.filter((z) => z > 1.5).length; skill(big2 < 3 ? 1 : 0); txt(big2 < 3 ? '곱게!' : '조금 뭉쳤어요', X, Y - 70, 34); S.ding(thr.filter((o) => o.ok).length); p.dead = 1; S.hush(); if (thr.every((o) => o.ok)) { ptr = null; big('눈가 촉촉!'); line(2); ph = 'over1'; tm = 0; } }
}
function drawThr() { for (const t of thr) { const on = t === thr.find((q) => !q.ok); if (!t.ok) { x.strokeStyle = on ? 'rgba(255,214,58,.95)' : 'rgba(255,255,255,.4)'; x.lineWidth = on ? 6 : 4; x.lineCap = 'round'; x.setLineDash([2, 13]); x.beginPath(); t.l.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); x.setLineDash([]); } t.l.forEach(([X, Y], i) => { if (t.z[i] > .1) drawBump({ x: X, y: Y, r: 6 + t.z[i] * 4, ok: i < t.u }, Math.min(1, t.z[i])); }); } }
function rejInit() {
  if (ty === 'fine') return thrInit();
  const [a, b] = vw.eyes, n = { dry: [16, 20, 24], fine: [14, 18, 22], loose: [8, 10, 12] }[ty][sv - 1], l = ty === 'fine' ? spread(n, 50, (X, Y) => [a, b].some(([p, q], i) => { const u = (X - p) / 168, w = (Y - q) / 118; return u * u + w * w < 1 && (Y > q + 58 || (i ? X > p + 100 : X < p - 100)) && Math.abs(X - 430) > 70; })) : spread(n, ty === 'loose' ? 128 : 96, cheeks);
  for (const [X, Y] of l) bumps.push({ x: X + R(-4, 4), y: Y + R(-4, 4), r: ty === 'fine' ? R(10, 13) : ty === 'loose' ? 15 : R(19, 23), five: ty === 'loose', h: 0, ok: false }); bumps.sort((p, q) => (p.x > 430) - (q.x > 430) || p.y - q.y); fx0 = bumps.length; ph = 'inj'; step('꾹 넣다가 노란 칸에서 떼기'); bar(0); line(1);
}
function injTick(a, dt, list, done, rate) { let q = null, bd = (ty === 'fine' ? 30 : ty === 'loose' ? 60 : 44) * (FV() ? 1.7 : 1); for (const b of list) if (!b.ok) { const d = Math.hypot(b.x - a[0], b.y - a[1]); if (d < bd) { bd = d; q = b; } } if (ptr.q && ptr.q !== q) zUp(ptr.q, done); if (!ptr) return; ptr.q = q; if (!q) { S.loop('hum', 0); return; } S.loop('hum', .04, 260 + q.h * 380); zTick(q, dt, rate, done); if (q.h === 1 && ptr) ptr.cool = .06; }
function rejDone(q) { q.ok = true; J.hit(q.x, q.y, 1 / (.55 * fx0)); spill(bumps, q, rejDone); if (ptr) ptr.q = null; const n = bumps.filter((b) => b.ok).length; combo++; comboT = 1.3; S.pop(0, pan(q.x)); S.buzz(12); jolt(q.x, q.y, 60, 11); disc(q.x, q.y, 74, (k, d) => { if (RG[k]) { D[k] = Math.max(D[k], (1 - d) * .34); L[k] = Math.max(L[k], .5 + .42 * (1 - d * d) * SW[k]); } }); dirty = true; part({ t: 'ring', x: q.x, y: q.y, r: 34, k: 3.4, vx: 0, vy: 0 }); bar(n / fx0); if (combo % 5 === 0) txt(['콕콕!', '볼록!', '물광!'][combo / 5 % 3 | 0], q.x, q.y - 54); if (n === fx0 >> 1) { say('볼에 별이 뜨는 것 같아요.'); S.ding(3); } if (n === fx0) { for (let k = 0; k < N; k++) L[k] = Math.max(L[k], .5 + .36 * SW[k]); dirty = true; ph = 'over1'; tm = 0; ptr = null; big('꽉 찼다!'); S.chime(); } }
function drawBump(b, h) { if (h <= 0) return; h = Math.min(1, h); if (b.five) { for (const [u, w] of [[0, 0], [-34, -26], [34, -26], [-34, 28], [34, 28]]) drawBump({ x: b.x + u, y: b.y + w, r: b.r, ok: b.ok }, h); return; } const r = b.r * (.5 + .5 * h); let g = x.createRadialGradient(b.x + r * .3, b.y + r * .38, r * .5, b.x + r * .16, b.y + r * .2, r * 1.28); g.addColorStop(0, `rgba(120,44,26,${.36 * h})`); g.addColorStop(1, 'rgba(120,44,26,0)'); x.fillStyle = g; x.beginPath(); x.arc(b.x + r * .16, b.y + r * .2, r * 1.3, 0, 7); x.fill(); g = x.createRadialGradient(b.x - r * .34, b.y - r * .4, r * .05, b.x, b.y, r); g.addColorStop(0, `rgba(255,250,240,${.88 * h})`); g.addColorStop(.42, `rgba(255,226,204,${.42 * h})`); g.addColorStop(1, 'rgba(255,214,190,0)'); x.fillStyle = g; x.beginPath(); x.arc(b.x, b.y, r, 0, 7); x.fill(); if (b.ok) { x.fillStyle = `rgba(190,50,40,${.5 * h})`; x.beginPath(); x.arc(b.x, b.y, 2.6, 0, 7); x.fill(); } }
const target = (X, Y, r = 13) => { x.strokeStyle = 'rgba(255,247,230,.95)'; x.lineWidth = 4; x.beginPath(); x.arc(X, Y, r, 0, 7); x.stroke(); x.fillStyle = '#1746c9'; x.beginPath(); x.arc(X, Y, 5.5, 0, 7); x.fill(); };
/* ── 이마 보톡스: 주름 찾기 → 점 찍기 → 콕 → 다시 확인 ── */
const wrk = [], btp = []; let wr = 0, wrM = 1;
function btxInit() {
  const e = vw.eyes, sd = [0, 1]; wr = 0; wrM = 1;
  if (ty === 'glab') { const mx = (e[0][0] + e[1][0]) / 2, y = Math.min(e[0][1], e[1][1]) - 66; for (const u of [-30, -9, 13, 33]) wrk.push({ x0: mx + u * .8, y0: y + 34, x1: mx + u * 1.35, y1: y - 58, c: u * .22, z: Math.abs(u) > 20 ? .8 : 1 }); for (const [a, b] of [[0, 14], [-46, -14], [46, -14], [-92, -40], [92, -40]]) btp.push({ x: mx + a, y: y + b }); }
  else if (ty === 'crow') for (const i of sd) { const s = i ? 1 : -1, cx = cl(e[i][0] + s * 104, (54 - ox) / sc, (V.W - 54 - ox) / sc), cy = e[i][1]; for (const [u, w] of [[-.62, 0], [-.2, 4], [.22, 4], [.66, 0]]) wrk.push({ x0: cx - s * 8, y0: cy + u * 34, x1: cx + s * 62, y1: cy + u * 96, c: s * w, z: .8 }); for (const [a, b] of [[12, -46], [24, 2], [12, 50]]) btp.push({ x: cx + s * a, y: cy + b }); }
  else { const hb = vw.holes[4], y1 = hb[1] - hb[3] - 10; let y0 = 1e4; for (let j = 0; j < MH; j++) if (SN[j * MW + (430 / C | 0)] > .6) { y0 = (j + 1) * C + 16; break; } const g = cl((y1 - y0) / 2, 18, 38), a = e[0][0] - 40, b = e[1][0] + 40; for (let i = 0; i < 3; i++) { const y = y1 - g * (2 - i), d = i === 0 ? 34 : 0; wrk.push({ x0: a + d, x1: b - d, y0: y, y1: y, c: 9 + i * 2 }); } for (let i = 0; i < 6; i++) { const u = (i + .5) / 6, w = wrk[i % 2 ? 0 : 2]; btp.push({ x: w.x0 + (w.x1 - w.x0) * u, y: w.y0 - Math.sin(u * 3.14) * w.c }); } }
  for (const q of btp) Object.assign(q, { r: 13, h: 0, ok: false, mk: false }); wkx = wrk.reduce((q, w) => q + w.x0 + w.x1, 0) / wrk.length / 2; wky = wrk.reduce((q, w) => q + w.y0 + w.y1, 0) / wrk.length / 2;
  ph = 'brow'; step({ fore: '이마를 위로 밀어 주름 찾기', glab: '미간을 위로 밀어 주름 찾기', crow: '눈가를 위로 밀어 주름 찾기' }[ty]); say({ fore: '이렇게 놀란 표정이요?', glab: '화난 거 아니에요.', crow: '이렇게 웃어요?' }[ty]);
}
let wkx = 430, wky = 400;
function drawWrk(al) {
  if (al <= .01) return; const n = 22, f = (w, t, o) => { const dx = w.x1 - w.x0, dy = w.y1 - w.y0, q = Math.hypot(dx, dy) || 1, k = -Math.sin(t * 3.14) * w.c + Math.sin(t * 11 + w.y0) * (q > 200 ? 2.4 : 1.2) + o * (w.z || 1); return [w.x0 + dx * t - dy / q * k, w.y0 + dy * t + dx / q * k]; };
  /* 가운데가 굵고 끝이 사라지는 접힌 자국: 넓은 그늘 · 골 · 아래 빛 */
  for (const w of wrk) for (const [o, h, c] of [[-3, 9, `rgba(150,70,40,${.20 * al})`], [6, 4.5, `rgba(255,232,206,${.50 * al})`], [0, 3.1, `rgba(112,46,26,${.66 * al})`]]) { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n, q = f(w, t, o - h * Math.sin(t * 3.14) ** .8); i ? x.lineTo(...q) : x.moveTo(...q); } for (let i = n; i >= 0; i--) { const t = i / n; x.lineTo(...f(w, t, o + h * Math.sin(t * 3.14) ** .8)); } x.fill(); }
}
function browMove(dy) { wr = cl(wr + Math.max(0, -dy) / 150, 0, 1); jolt(wkx, wky + 40, 220, -wr * 16); bar(wr); if (Math.random() < .3) S.tear(.15, 0); if (wr >= 1) { ptr = null; S.ding(2); if (wrM === 1) { ph = 'mark'; step('주름 지는 자리에 점 찍기'); bar(0); say('여기가 말썽이에요.'); } else { ph = 'end'; tm = -.35; big('쫙 폈다!'); line(2); } } }
const markAt = (X, Y) => { for (const b of btp) if (!b.mk && Math.hypot(b.x - X, b.y - Y) < 36) { b.mk = true; S.stick(pan(b.x)); S.buzz(8); const n = btp.filter((q) => q.mk).length; bar(n / btp.length); if (n === btp.length) { ptr = null; S.ding(3); ph = 'btx'; step('콕, 노란 칸에서 떼기'); bar(0); } } };
/* 맞을 때마다 주름이 팽 하고 펴지는 물결 */
const U3 = (q) => { for (let i = 0; i < 2; i++) part({ t: 'ring', x: q.x, y: q.y, r: 70 + i * 60, k: 2.4 - i * .5, vx: 0, vy: 0 }); cam.p = Math.min(.1, cam.p + .02); };
function btxDone(q) { q.ok = true; J.hit(q.x, q.y, 1 / (.6 * btp.length)); U3(q); if (ptr) ptr.q = null; S.pop(0, pan(q.x)); S.buzz(12); jolt(q.x, q.y, 60, 10); const n = btp.filter((b) => b.ok).length; wr = 1 - .9 * n / btp.length; S.ding(n); bar(n / btp.length); txt('콕!', q.x, q.y + 66); if (n === btp.length) { ptr = null; S.hush(); wrM = .10; wr = 0; ph = 'brow'; step('다시 밀어서 확인'); bar(0); say({ fore: '어, 이마가 말을 안 들어요!', glab: '화를 내 봐도 안 접혀요!', crow: '웃어도 눈가가 그대로예요!' }[ty]); for (let k = 0; k < N; k++) L[k] = Math.max(L[k], .5 + .16 * SW[k]); dirty = true; } }
/* ── 아쿠아필: 1 각질 · 2 피지 · 3 물기 ── */
const bits = []; let aq = 0, gunk = 0; const AQ = [['1번 용액으로 각질 녹이기', '#dcc89a'], ['2번 용액으로 피지 빼기', '#8d7448'], ['3번 용액으로 물기 채우기', '#a9ddf5']];
function aquaInit(n) { aq = n; gunk = 0; bits.length = 0; F.fill(0); dirty = true; ph = 'aqua'; step(AQ[n][0]); bar(0); const nn = { flake: [230, 40], oil: [60, 150], thirst: [90, 50] }[ty][n] * (.7 + sv * .15), hd = [0, .04, .10, .16][sv]; if (n < 2) for (let i = 0; i < 6000 && bits.length < nn; i++) { const X = R(60, 800), Y = R(250, vw.chin), k = (Y / C | 0) * MW + (X / C | 0), q = X * sc + ox; if (SN[k] < .9 || q < 22 || q > V.W - 22 || (n && Math.hypot((X - vw.nose[0]) / 1.5, (Y - vw.nose[1]) / 1.35) > 150 && Math.hypot(X - 430, Y - (vw.chin - 70)) > 110)) continue; const st = Math.random() < hd; bits.push({ x: X, y: Y, r: (n ? R(2.4, 4.4) : R(4, 9)) * (st ? 1.7 : 1), a: R(0, 6.28), k: n, s: 0, st, hp: st ? .55 : n ? .10 : .03 }); } fx0 = bits.length || 1; J.place('aqua', n < 2 ? scatter(4 + sv, bits.map((b) => [b.x, b.y]), 120) : []); if (n) big(n + 1 + '번 용액'); }
function aquaTick(a, dt) { shed(a); S.loop('cream', .12, 1500 + Math.sin(tm * 30) * 300); S.loop('hum', .03, 120); if (aq === 2) J.warm(dt / 2.2); disc(a[0], a[1], FV() ? 112 : 66, (k) => { if (RG[k]) { F[k] = 1; const t = .5 + (aq === 2 ? .42 : .1 * (aq + 1)) * SW[k]; if (L[k] < t) L[k] += (t - L[k]) * Math.min(1, dt * 14); if (D[k] < .1) D[k] += dt * .3; } }); dirty = true; for (const b of bits) if (b.s < 1) { const d = Math.hypot(b.x - a[0], b.y - a[1]); if (d < (FV() ? 110 : 60)) { b.hp -= dt * (FV() ? 5 : 1); if (b.hp <= 0) { b.s = 1; b.t = 0; S.flake(b.r * 3, pan(b.x)); J.hit(b.x, b.y, 1 / (.55 * fx0), 1, true); combo++; comboT = .8; if (combo % 30 === 0) { txt(['쏙쏙!', '뽀득!', '시원!'][combo / 30 % 3 | 0], a[0], a[1] - 90); S.buzz(8); } } } } if (Math.random() < .35) part({ t: 'drop', x: a[0] + R(-34, 34), y: a[1] + R(-20, 34), vx: R(-40, 40), vy: R(10, 90), r: R(2, 5), k: 2.4, gr: 500 }); }
function drawBits(old) { for (const b of bits) { if (b.s >= 2 && !old) continue; let X = b.x, Y = b.y, s = 1; if (b.s === 1 && !old) { b.t += .09; if (b.t >= 1 || !ptr) { b.s = 2; gunk++; continue; } const a = aim(ptr); X += (a[0] - X) * b.t; Y += (a[1] - Y) * b.t; s = 1 - b.t * .6; } if (b.k) { x.fillStyle = 'rgba(96,52,30,.35)'; x.beginPath(); x.arc(X, Y, b.r * 1.7 * s, 0, 7); x.fill(); x.fillStyle = '#4a2f20'; x.beginPath(); x.arc(X, Y, b.r * s, 0, 7); x.fill(); } else { x.save(); x.translate(X, Y); x.rotate(b.a); x.fillStyle = 'rgba(120,60,36,.28)'; x.beginPath(); x.ellipse(1.5, 2.5, b.r * s, b.r * .55 * s, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,246,228,.92)'; x.beginPath(); x.ellipse(0, 0, b.r * s, b.r * .55 * s, 0, 0, 7); x.fill(); x.restore(); } } }
/* 빨아들인 물이 모이는 통 */
function jar() { const D2 = V.dpr, u = ph === 'aqua' ? (aq < 2 ? gunk / fx0 : cov) : 1; x.save(); x.setTransform(D2, 0, 0, D2, 14 * D2, ($('hud').offsetHeight + 10) * D2); x.fillStyle = 'rgba(255,247,230,.95)'; x.beginPath(); x.roundRect(0, 0, 66, 98, 16); x.fill(); x.save(); x.beginPath(); x.roundRect(7, 18, 52, 73, 11); x.fillStyle = '#e4eefb'; x.fill(); x.clip(); const h = 10 + 58 * cl(u, 0, 1), y = 91 - h; x.fillStyle = AQ[aq][1]; x.beginPath(); x.moveTo(0, 98); for (let i = 0; i <= 10; i++) x.lineTo(i * 6.6, y + Math.sin(tm * 6 + i) * 2); x.lineTo(66, 98); x.fill(); if (aq < 2) { x.fillStyle = aq ? '#4a2f20' : '#fff6e0'; for (let i = 0; i < Math.min(34, gunk); i++) { x.beginPath(); x.arc(10 + i * 37 % 46, 88 - (i * 23 % Math.max(6, h - 6)), aq ? 1.8 : 2.4, 0, 7); x.fill(); } } x.restore(); x.fillStyle = '#1746c9'; x.beginPath(); x.roundRect(11, 5, 44, 11, 5); x.fill(); x.restore(); }
/* ── 피코토닝: 번진 기미를 고르게 훑음 ── */
let pi0 = 1, pin = 0, PT5 = []; const piSum = () => { let s = 0; for (let k = 0; k < N; k += 2) if (SN[k] > .5) s += Math.max(0, A[k] - .2); return s; };
function picoInit() { rm = 1; A.fill(0); const [a, b] = vw.eyes; PT5 = ty === 'mist' ? [[a[0] - 10, a[1] + 160, 150], [b[0] + 10, b[1] + 160, 150], [a[0] + 40, a[1] + 230, 100], [b[0] - 40, b[1] + 230, 100], [430, a[1] - 160, 110]] : [[a[0] - 30, a[1] + 130, 74], [b[0] + 26, b[1] + 136, 78], [a[0] + 46, a[1] + 226, 60], [b[0] - 50, b[1] + 236, 62], [420, a[1] - 160, 66], [a[0] - 6, a[1] + 300, 56], [b[0] + 8, b[1] + 312, 56]].slice(0, 3 + sv); const dk = ty === 'isle' ? 1.75 : ty === 'root' ? 1.3 : 1; for (const [X, Y, r] of PT5) disc(X, Y, r, (k, d) => { const i = k % MW, j = k / MW | 0, w = .5 + .2 * Math.sin(i * .21 + j * .13) + .18 * Math.sin(i * .09 - j * .24 + 1.7) + .12 * Math.sin(i * .47 + j * .39); A[k] = Math.max(A[k], SN[k] * cl((1 - d) * 1.9, 0, 1) * (.26 + w * .34) * dk); }); if (!rn) { pack(); before = px.slice(); G.mask(before, 2); } pi0 = Math.max(1, piSum()); pin = 0; dirty = true; }
function picoDots() { cells.length = 0; for (const [X, Y, r] of PT5) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if ((i + j) & 1) continue; const u = X + i * r * .56, w = Y + j * r * .56, k = (w / C | 0) * MW + (u / C | 0); if (SN[k] > .8 && RG[k]) cells.push({ x: u, y: w, h: 0, ok: false, t: 0, r: 0 }); } fx0 = cells.length; ph = 'ndl'; step('점마다 모았다가 노란 칸에서 떼기'); bar(0); line(1); }
function picoHit(X, Y, fo) { if (!fo && !FV() && hot(X, Y)) return; let n = 0; const pw = fo ? .2 : FV() ? .16 : .085; disc(X, Y, (62 + lv * 5) * (FV() ? 1.5 : 1), (k, d) => { if (!RG[k]) return; if (A[k] > .2) n++; A[k] -= pw * (1 - d * d * .6); if (A[k] < 0) A[k] = 0; D[k] = Math.min(.85, D[k] + (ty === 'isle' ? .10 : .06) * (1 - d * .7)); L[k] = Math.max(L[k], .5 + .12 * SW[k]); }); dirty = true; flash(X, Y, n ? 52 : 30); jolt(X, Y, 60, 4); S.crackle(n ? 16 : 2, pan(X)); if (n > 20) { J.hit(X, Y, 0, 1, true); combo++; comboT = .8; if (Math.random() < .4) sparks(X, Y, 2, '#fff3a8'); if (combo % 26 === 0) txt(['옅어져요', '고르게!', '맑게!'][combo / 26 % 3 | 0], X, Y - 90); } const u = 1 - piSum() / pi0; J.warm(Math.max(0, u - puL) / .36); puL = u; bar(u / .97); if (!pin && u > .5 && u < .9 && !FV()) { pin = 1; cool(() => { ph = 'tone'; step('한 번 더 고르게 훑기'); }, '붉어졌으니 한 김 식히기'); } else if (u > .97) { A.fill(0); dirty = true; ph = 'end'; tm = 0; ptr = null; big('기미가 스르륵!'); S.hush(); } }
/* ── 포텐자: 꾹 누르면 바늘이 들어가 열을 냄 ── */
const scars = []; let pp = 0;
function potScars() { for (const [i, t] of [ty, ...more].entries()) { const q = i ? 1 : sv, [n, g, r0, r1] = { ice: [4 + q * 2, 104, 7, 9], box: [9 + q * 3, 88, 11, 16], roll: [5 + q, 118, 30, 40] }[t]; for (const [X, Y] of spread(n, g, cheeks)) { if (scars.some((s) => Math.hypot(s.x - X, s.y - Y) < s.rx + r1 + 8)) continue; const rx = R(r0, r1); scars.push({ x: X, y: Y, rx, ry: rx * (t === 'roll' ? .62 : R(.8, .98)), a: R(-.3, .3), v: t === 'roll' ? .7 : 1, dp: t === 'ice', g: t }); } } }
const mySc = () => scars.filter((q) => q.g === ty);
function potInit() { pp = ty === 'box' && !rn ? 0 : 1; if (!mySc().length) { ph = 'end'; tm = 0; return; } ty === 'roll' ? vecInit() : potGrid(); }
function potGrid() { cells.length = 0; if (ty === 'ice') { for (const s of mySc()) cells.push({ x: s.x, y: s.y, h: 0, ok: false, t: 0, r: 0 }); fx0 = cells.length; ph = 'ndl'; step('송곳 자국마다 깊게 3.5mm'); bar(0); return; } const [e0] = vw.eyes, g = 112; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const X = 430 + s * (128 + i * g), Y = e0[1] + 118 + j * g, k = (Y / C | 0) * MW + (X / C | 0), q = X * sc + ox; if (Y > vw.chin - 30 || SN[k] < .85 || SW[k] < .45 || q < 26 || q > V.W - 26) continue; cells.push({ x: X, y: Y, h: 0, ok: false, t: 0, r: j }); } fx0 = cells.length; ph = 'ndl'; step(pp ? '얕게 1.0mm 고르게' : '깊게 2.0mm 꾹 누르기'); bar(pp / 2); }
function ndlTick(a, dt) { let q = null, bd = (ty === 'ice' || op === 'pico' ? 46 : 68) * (FV() ? 1.6 : 1); for (const c of cells) if (!c.ok) { const d = Math.hypot(c.x - a[0], c.y - a[1]); if (d < bd) { bd = d; q = c; } } if (ptr.q && ptr.q !== q) zUp(ptr.q, ndlDone); if (!ptr) return; ptr.q = q; if (!q) return S.loop('hum', 0); if (!q.h) jolt(q.x, q.y, 90, 9); S.loop('hum', .05, 200 + q.h * 620); zTick(q, dt, (ty === 'ice' ? 1.1 : op === 'pico' ? 1.7 : 2 + pp * .3) + sv * .12, ndlDone); }
function ndlDone(q) {
  q.ok = true; q.t = 1; q.h = 1; if (ptr) ptr.q = null; S.loop('hum', 0); S.buzz(18); comboT = 1.2; J.hit(q.x, q.y, 1 / (.55 * fx0)); spill(cells, q, ndlDone); const n = cells.filter((c) => c.ok).length;
  if (op === 'pico') { S.zap(combo++ % 6, pan(q.x), true); flash(q.x, q.y, 90); jolt(q.x, q.y, 80, 12); disc(q.x, q.y, 62, (k, d) => { if (!RG[k]) return; A[k] *= .18 + d * .5; D[k] = Math.max(D[k], (1 - d) * .4); L[k] = Math.max(L[k], .5 + .12 * SW[k]); }); dirty = true; bar(n / fx0); if (n === fx0) { ptr = null; cells.length = 0; A.fill(0); S.hush(); big('속부터 깼다!'); line(2); cool(() => { ph = 'end'; tm = 0; }, '점점이 달아오른 곳 식히기'); } return; }
  S.thum(combo++, pan(q.x)); jolt(q.x, q.y, 110, -20); sparks(q.x, q.y, 5, '#ffd63a'); for (const s of mySc()) if (Math.hypot(s.x - q.x, s.y - q.y) < 86) s.v = Math.max(0, s.v - (ty === 'ice' ? 1 : pp ? .6 : .52)); disc(q.x, q.y, 84, (k, d) => { if (RG[k]) { D[k] = Math.max(D[k], (1 - d) * .55); L[k] = Math.max(L[k], .5 + (pp ? .3 : .12) * (1 - d) * SW[k]); } }); dirty = true; bar(ty === 'box' ? (pp + n / fx0) / 2 : n / fx0);
  if (n === fx0) { ptr = null; S.hush(); if (!pp) { big('속까지 콕!'); cool(() => { pp = 1; potGrid(); }, '중간에 한 번 식히기'); } else { for (const s of mySc()) s.v = 0; big('차오른다!'); line(2); cells.length = 0; cool(() => { ph = 'end'; tm = 0; }, '마지막으로 식히기'); } }
}
const drawScar = (s, v) => { if (v <= .02) return; x.save(); x.translate(s.x, s.y); x.rotate(s.a); let g = x.createRadialGradient(-s.rx * .25, -s.ry * .3, 1, 0, 0, s.rx); g.addColorStop(0, `rgba(98,36,20,${(s.dp ? .9 : s.rx > 25 ? .4 : .62) * v})`); g.addColorStop(.7, `rgba(120,50,30,${.34 * v})`); g.addColorStop(1, 'rgba(120,50,30,0)'); x.scale(1, s.ry / s.rx); x.fillStyle = g; x.beginPath(); x.arc(0, 0, s.rx, 0, 7); x.fill(); x.rotate(-s.a); x.strokeStyle = `rgba(255,234,212,${.6 * v})`; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, s.rx * .92, .3, 1.9); x.stroke(); x.restore(); };
/* ── 제모: 젤 바르고 훑으면 톡톡 ── */
const hairs = [];
/* 아래 얼굴만 남김 */
function lower() { const y0 = vw.nose[1] + vw.holes[2][3] * .5; for (let k = 0; k < N; k++) { const y = (k / MW | 0) * C, m = cl((y - y0) / 36, 0, 1); SN[k] *= m; SW[k] *= m; RG[k] = SN[k] > .05 ? 1 : 0; } }
function hairInit() { const l = vw.holes[3]; for (let i = 0; i < 9000 && hairs.length < { thick: 230, fine: 420, curl: 150 }[ty]; i++) { const X = R(60, 800), Y = R(vw.nose[1] + 40, vw.chin + 10), k = (Y / C | 0) * MW + (X / C | 0), u = Math.hypot((X - l[0]) / (l[2] + 150), (Y - l[1]) / 230), q = X * sc + ox; if (SN[k] < .8 || q < 14 || q > V.W - 14 || Math.random() < cl(u - .55, 0, .92)) continue; hairs.push({ x: X, y: Y, hp: ty === 'thick' ? 2 : 1, l: ty === 'fine' ? R(7, 12) : R(10, 18), a: R(-.35, .35) + (X - l[0]) * .0012, s: 0, t: 0 }); } }
function hairHit(X, Y, fo) { const big2 = fo || FV(); if (!big2 && hot(X, Y)) return; let n = 0; const wx = ((ty === 'fine' ? 48 : 60) + lv * 4) * (big2 ? 1.5 : 1), hy = big2 ? 76 : 46; for (const h of hairs) if (!h.s && Math.abs(h.x - X) < wx && Math.abs(h.y - Y) < hy) { if (h.hp > 1 && !big2) { if (!h.w) { h.w = .5; h.hp--; h.a += R(-.5, .5); } continue; } if (h.w > 0 && !big2) continue; h.s = 1; h.vx = R(-140, 140); h.vy = R(-360, -120); h.vr = R(-12, 12); n++; } flash(X, Y, 74); jolt(X, Y, 80, 6); S.zap(combo % 6, pan(X), n > 0); disc(X, Y, 70, (k, d) => { if (RG[k]) D[k] = Math.min(.85, D[k] + .13 * (1 - d * .6)); }); dirty = true; if (!n) return; J.hit(X, Y, n / (.55 * fx0), 1, true); combo++; comboT = 1; S.flake(20, pan(X)); S.buzz(9); smoke(X, Y, 1, '#eee'); if (combo % 9 === 0) txt(['톡톡!', '매끈!', '우수수!'][combo / 9 % 3 | 0], X, Y - 80); const c = hairs.filter((h) => !h.s).length, u = 1 - c / fx0; bar(u / .97); if (u > .97) { for (const h of hairs) if (!h.s) { h.s = 1; h.vx = 0; h.vy = -200; h.vr = 3; } ptr = null; S.hush(); ph = 'wipe2'; step('젤 닦아 내기'); bar(0); big('매끈!'); line(2); } }
function drawHair(dt, old) { x.lineCap = 'round'; x.lineWidth = { thick: 4, fine: 1.8, curl: 2.7 }[ty] || 2.7; x.strokeStyle = 'rgba(38,30,34,.82)'; x.beginPath(); for (const h of hairs) { if (h.w > 0) h.w -= dt; if (h.s && !old) { if (h.s > 1) continue; h.t += dt; h.vy += 1300 * dt; const X = h.x + h.vx * h.t, Y = h.y + h.vy * h.t * .5, a = h.a + h.vr * h.t; if (h.t > .8) h.s = 2; x.moveTo(X, Y); x.lineTo(X + Math.sin(a) * h.l, Y + Math.cos(a) * h.l); continue; } x.moveTo(h.x, h.y); x.lineTo(h.x + Math.sin(h.a) * h.l, h.y + Math.cos(h.a) * h.l); } x.stroke(); }
/* ── 필링: 바르고 → 기다렸다 → 중화 ── */
function sprayAt(a, b) { if (Math.random() < .3) J.hit(b[0], b[1], .018, 1, true); erase(a, b, FV() ? 160 : 96, FV() ? .6 : .84); for (let i = 0; i < 3; i++) part({ t: 'bub', x: b[0] + R(-80, 80), y: b[1] + R(-60, 60), vx: R(-40, 40), vy: R(-110, -10), r: R(5, 16), k: 1.6 }); }
/* ── 인모드: 쏙 빨아들였다 뽁 ── */
function inmInit() { cells.length = 0; const w = (vw.poly.reduce((m, q) => Math.max(m, q[0]), 0) - 430) * .8; for (const [u, d] of [[.12, 66], [.42, 96], [.68, 168], [.84, 280]]) for (const s of [-1, 1]) { let X = 430 + s * w * u, Y = vw.chin - d; for (let i = 0; i < 40 && SN[(Y / C | 0) * MW + (X / C | 0)] < .9; i++) { X += (430 - X) * .04; Y -= 3; } const q = cl(X * sc + ox, 40, V.W - 40); cells.push({ x: (q - ox) / sc, y: Y, h: 0, ok: false, t: 0, r: 0 }); } fx0 = cells.length; ph = 'suck'; step('빨아들이다 노란 칸에서 떼기'); bar(0); line(1); }
function suckTick(a, dt) { let q = null, bd = FV() ? 130 : 78; for (const c of cells) if (!c.ok) { const d = Math.hypot(c.x - a[0], c.y - a[1]); if (d < bd) { bd = d; q = c; } } if (ptr.q && ptr.q !== q) zUp(ptr.q, suckDone); if (!ptr) return; ptr.q = q; if (!q) return S.loop('cream', 0); if (!q.h) S.stick(pan(q.x)); jolt(q.x, q.y, 108, -34 * Math.min(1, q.h * 2.2) + Math.sin(tm * 40) * 2); S.loop('cream', .12, 300 + q.h * 700); S.loop('hum', .04, 90 + q.h * 160); zTick(q, dt, .72 + sv * .1, suckDone); }
function suckDone(q) { q.ok = true; q.t = 1; J.hit(q.x, q.y, 1 / (.6 * fx0), 2); spill(cells, q, suckDone); if (ptr) ptr.q = null; S.hush(); S.pop(1, pan(q.x)); S.buzz([14, 20, 24]); jolt(q.x, q.y, 130, 26); part({ t: 'ring', x: q.x, y: q.y, r: 80, k: 2.6, vx: 0, vy: 0 }); disc(q.x, q.y, 210, (k, d) => { const w = 1 - d * d; SG[k] = Math.max(0, SG[k] - SG0[k] * w * .36); if (RG[k]) { D[k] = Math.max(D[k], w * w * .45); L[k] = Math.max(L[k], .5 + .2 * w * SW[k]); } }); dirty = dirtyS = true; const n = cells.filter((c) => c.ok).length; bar(n / fx0); txt(['뽁!', '쏙!', '홀쭉!'][n % 3], q.x, q.y - 100); if (n === fx0 >> 1) line(2); if (n === fx0) { ptr = null; cells.length = 0; big(ty === 'both' ? '지방 끝, 이제 피부!' : '턱이 하나!'); S.chime(); cool(ty === 'both' ? glideInit : () => { ph = 'lift'; tm = 0; }, '턱선 식히기'); } }
/* 문지르는 팁: 너무 느리면 뜨겁고 너무 빠르면 식음. 40~43도를 지키면 조여듦 */
let gt = 0, gp = 0;
function glideInit() { gt = .15; gp = 0; F.fill(0); ph = 'glide'; step('40~43도로 데우며 문지르기'); bar(0); say('따끈따끈해요.'); }
function glideTick(p, a, dt) {
  const [lo, hi] = [.5, .5 + [0, .36, .30, .24][sv]], low = a && a[1] > vw.eyes[0][1] + 90 && inPoly(vw.poly, a[0], a[1]), v = p ? p.sp || 0 : 0; gt = cl(gt + dt * (low ? .62 - Math.min(1.3, v / 1500) : -.35), 0, 1); if (FV()) gt = (lo + hi) / 2; const inn = gt >= lo && gt <= hi;
  if (low) { jolt(a[0], a[1], 110, -10); S.loop('cream', .10, 500 + v * .3); S.loop('hum', .04, 140 + gt * 260); const w = inn ? 1 : gt > hi ? .35 : .15; gp = Math.min(1, gp + dt * w * (FV() ? 2 : 1) / (5 + sv)); if (inn) J.warm(dt / 2.6); disc(a[0], a[1], 150, (k, d) => { const u = (1 - d * d) * w; SG[k] = Math.max(0, SG[k] - SG0[k] * u * dt * .9); if (RG[k]) { D[k] = Math.min(.6, D[k] + u * dt * .3); L[k] = Math.max(L[k], .5 + .22 * gp * SW[k]); } }); dirty = dirtyS = true; if (gt > hi) { if (nagT <= 0) skill(0); nag('뜨거워요, 빠르게', a[0], a[1] - 120); } else if (gt < lo && v > 1500) nag('식어요, 천천히', a[0], a[1] - 120); else if (inn && (hotN += dt) > 1) { hotN = 0; skill(1); J.hit(a[0], a[1], 0, 3); J.perf(true, a[0], a[1]); } }
  bar(gp); if (gp >= 1) { ptr = null; S.hush(); big('쫀쫀하게!'); S.chime(); cool(() => { ph = 'lift'; tm = 0; }, '턱선 식히기'); }
}
function thermo() { const D2 = V.dpr, hi = .5 + [0, .36, .30, .24][sv], w = 210; x.save(); x.setTransform(D2, 0, 0, D2, (V.W / 2 - w / 2) * D2, ($('hud').offsetHeight + 12) * D2); x.fillStyle = 'rgba(255,247,230,.96)'; x.beginPath(); x.roundRect(0, 0, w, 58, 18); x.fill(); x.fillStyle = '#12245e'; x.font = '900 24px P,sans-serif'; x.textAlign = 'left'; x.fillText((36 + gt * 9).toFixed(1) + '도', 14, 30); const X = 14, W = w - 28; x.fillStyle = '#d8def0'; x.beginPath(); x.roundRect(X, 38, W, 11, 6); x.fill(); x.fillStyle = '#ffd63a'; x.fillRect(X + W * .5, 38, W * (hi - .5), 11); x.fillStyle = gt > hi ? '#ff6b4a' : '#1746c9'; x.beginPath(); x.roundRect(X + W * gt - 4, 34, 8, 19, 4); x.fill(); x.restore(); }
/* ── 써마지 두 번째: 위로 쓸어 올리기 ── */
function vecInit() { dots.length = 0; const w = (vw.poly.reduce((m, q) => Math.max(m, q[0]), 0) - 430), ey = vw.eyes[0][1] + 110; let l = 0; for (const s of [-1, 1]) for (let i = 0; i < 3; i++, l++) for (let j = 0; j < 9; j++) { const u = j / 8, X = 430 + s * w * (.24 + i * .2 + u * .14), Y = vw.chin - 70 - i * 46 - (vw.chin - 70 - i * 46 - ey) * u; dots.push({ x: cl(X, (30 - ox) / sc, (V.W - 30 - ox) / sc), y: Y, l, j, ok: false }); } ph = 'vec'; step(op === 'pot' ? '들러붙은 속 풀어 주기' : '위로 쓸어 올리기'); bar(.5); }
function vecHit(X, Y) { let n = 0; for (const d of dots) if (!d.ok && Math.hypot(d.x - X, d.y - Y) < (FV() ? 96 : 50)) { d.ok = true; n++; S.ult(d.j * 1.4 | 0, pan(d.x)); disc(d.x, d.y, 130, (k, q) => { const w = 1 - q * q; SG[k] = Math.max(0, SG[k] - SG0[k] * w * .10); if (RG[k]) D[k] = Math.max(D[k], w * .22); }); jolt(d.x, d.y - 20, 90, -11); } if (!n) return; J.hit(X, Y, n / 32, 1, true); dirty = dirtyS = true; S.buzz(6); for (let i = 0; i < 6; i++) { const l = dots.filter((d) => d.l === i); if (l.some((d) => !d.ok) && l.filter((d) => !d.ok).length < 3) for (const d of l) d.ok = true; if (!l.dn && l.every((d) => d.ok) && !done6[i]) { done6[i] = 1; S.ding(i); txt('쭉!', l[8].x, l[8].y - 30); } } const c = dots.filter((d) => d.ok).length; bar(.5 + c / dots.length / 2); if (c === dots.length) { if (op === 'pot') { ptr = null; for (const s of mySc()) s.v = rn ? 0 : .45; big('속이 풀렸다!'); S.ding(3); if (rn) { dots.length = 0; ph = 'end'; tm = 0; } else potGrid(); return; } ph = 'lift'; tm = 0; ptr = null; big('탱글탱글!'); S.chime(); } }
let done6 = {};
/* ── LED: 판을 끌어내려 덮음 ── */
let pan0 = -1150, ledOn = 0; const LED = ['255,70,60', '255,214,58', '60,130,255'];
function drawLed(dt) { const Y = pan0, on = ph === 'glow', c = LED[Math.min(2, Math.max(0, tm / 1.1 | 0))]; if (on) { x.globalCompositeOperation = 'screen'; const g = x.createRadialGradient(430, 690, 60, 430, 690, 620); g.addColorStop(0, `rgba(${c},.62)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, WW, WH); x.globalCompositeOperation = 'source-over'; } x.save(); x.translate(0, Y); x.fillStyle = 'rgba(18,36,94,.25)'; x.beginPath(); x.roundRect(78, 262, 720, 850, 250); x.fill(); x.beginPath(); x.roundRect(70, 240, 720, 850, 250); x.roundRect(122, 292, 616, 746, 208); x.fillStyle = '#fff7e6'; x.fill('evenodd'); x.fillStyle = '#1746c9'; x.beginPath(); x.roundRect(330, 196, 200, 66, 24); x.fill(); x.fillStyle = on ? `rgba(${c},.16)` : 'rgba(220,234,255,.34)'; x.beginPath(); x.roundRect(122, 292, 616, 746, 208); x.fill(); for (let j = 0; j < 11; j++) for (let i = 0; i < 9; i++) { const X = 172 + i * 65, V2 = 346 + j * 64; if (((X - 430) / 300) ** 2 + ((V2 - 665) / 366) ** 2 > 1) continue; const p = on ? .65 + .35 * Math.sin(tm * 9 + i + j) : .5; x.fillStyle = on ? `rgba(${c},${.35 * p})` : 'rgba(255,255,255,.3)'; x.beginPath(); x.arc(X, V2, 15, 0, 7); x.fill(); x.fillStyle = on ? `rgba(255,255,255,${p})` : 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(X, V2, 5.5, 0, 7); x.fill(); } x.restore(); }

/* ── 손가락 ── */
const REACH = 58, NOAIM = ['frost', 'ripe', 'brow', 'led', 'flake', 'peel', 'done', 'untape', 'tape'];
const aim = (p) => [p.x - swx / sc, p.y - swy / sc - (p.touch && !NOAIM.includes(ph) ? REACH / sc : 0)];
const CAN = ['king', 'thread', 'dig', 'frost', 'ripe', 'glide', 'cool', 'uv', 'inj', 'brow', 'mark', 'btx', 'aqua', 'tone', 'ndl', 'gel', 'zaps', 'wipe2', 'pbrush', 'spray', 'suck', 'vec', 'led', 'foam', 'rinse', 'exam', 'numb', 'steam', 'squeeze', 'wipe', 'shoot', 'mole', 'stamp', 'lines', 'paint', 'laser', 'spread', 'peel', 'flake', 'tape', 'untape', 'absorb', 'done'];
cf.addEventListener('pointerdown', (e) => {
  if (!op || ptr || !CAN.includes(ph)) return; S.wake(); try { cf.setPointerCapture(e.pointerId); } catch (_) { /* 흉내 조작 */ }
  const [X, Y] = tw(e); ptr = { id: e.pointerId, x: X, y: Y, lx: X, ly: Y, sx: X, sy: Y, touch: e.pointerType !== 'mouse', t: 0, cd: .1, trav: 0, mv: 0, fired: false };
  if (ph === 'frost' || ph === 'ripe') { waitTap(); ptr = null; return; } if (ph === 'dig') SB.down(aim(ptr), [X, Y]); if (ph === 'king') J.down(aim(ptr), [X, Y]);
  if (ph === 'done') split = X; if (ph === 'peel') ptr.base = fold.pull || 0; if (ph === 'tape') stickAt(X, Y); if (ph === 'untape') grab(X, Y); if (ph === 'lines' || ph === 'vec') { const a = aim(ptr); (ph === 'vec' ? vecHit : ultHit)(a[0], a[1]); } if (ph === 'mark') { const a = aim(ptr); markAt(a[0], a[1]); }
});
const stickAt = (X, Y) => { for (const p of patches) if (!p.on && Math.hypot(p.x - X, p.y - Y) < p.r + 26) { p.on = true; p.z = 0; S.stick(pan(p.x)); S.buzz(12); jolt(p.x, p.y, p.r * 1.3, -12); const n = patches.filter((q) => q.on).length; bar(n / patches.length); if (n === patches.length) { ph = 'end'; tm = 0; ptr = null; big('착!'); } } };
const grab = (X, Y) => { if (!ptr || ptr.q) return; const p = patches.find((q) => !q.fly && Math.hypot(q.x - X, q.y - Y) < q.r + 22); if (p) { ptr.q = p; ptr.gx = X; ptr.gy = Y; } };
cf.addEventListener('pointermove', (e) => {
  if (!ptr || e.pointerId !== ptr.id) return; const a = aim(ptr), [X, Y] = tw(e); ptr.x = X; ptr.y = Y; const b = aim(ptr), q = Math.hypot(b[0] - a[0], b[1] - a[1]); ptr.trav += q; ptr.mv += q; ptr.v = (ptr.v || 0) * .6 + q * .4; ptr.ds = (ptr.ds || 0) + q; if (ptr.dead) return;
  const along = (st, f) => { const n = Math.max(1, Math.ceil(q / st)); for (let i = 1; i <= n && ptr; i++) f(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); };
  if (ph === 'shoot') along(14, (u, v) => { if (ptr.t >= ptr.cd && near(u, v)) { ptr.t = 0; ptr.cd = (FV() ? .06 : .13) * (ty === 'lent' ? 1.6 + sv * .25 : 1); ptr.fired = true; shoot(u, v); } });
  else if (ph === 'paint') stroke(a, b, 66, .34, .35);
  else if (ph === 'spread') stroke(a, b, 74, .24, .55);
  else if (ph === 'foam') { stroke(a, b, 82, .30, .5); if (Math.random() < .4) part({ t: 'bub', x: b[0] + R(-60, 60), y: b[1] + R(-40, 40), vx: R(-30, 30), vy: R(-90, -20), r: R(6, 17), k: 1.1 }); }
  else if (ph === 'numb') stroke(a, b, 78, .26, .6);
  else if (ph === 'rinse') erase(a, b, 88, .56);
  else if (ph === 'wipe') erase(a, b, 90, 0);
  else if (ph === 'absorb') { disc(b[0], b[1], 86, (k, d) => { if (RG[k]) { F[k] = 1; const w = (1 - d) * .5 * SN[k]; if (A[k] < w) A[k] = w; } }); dirty = true; }
  else if (ph === 'steam') along(30, (u, v) => disc(u, v, 92, (k) => { if (RG[k]) F[k] = 1; }));
  else if (ph === 'flake') { sweep(a, b); if (op === 'black') { disc(b[0], b[1], 120, (k, d) => { if (RG[k]) { const w = (1 - d * d) * .5; L[k] += (clear(k) - L[k]) * w * (L[k] < clear(k)); D[k] *= 1 - w * .3; } }); dirty = true; } }
  else if (ph === 'laser') { if (ptr.trav > 20 || q > 26) { ptr.trav = 0; along(26, burn); } }
  else if (ph === 'stamp') along(24, (u, v) => { if (ptr.t >= [0, .11, .16, .22][sv] * (FV() ? .4 : 1) && stamp(u, v) && ptr) ptr.t = 0; });
  else if (ph === 'lines') along(20, ultHit);
  else if (ph === 'cool') chill(a, b);
  else if (ph === 'gel') stroke(a, b, 78, .26, .5);
  else if (ph === 'pbrush') stroke(a, b, 74, .30, .5);
  else if (ph === 'spray') sprayAt(a, b);
  else if (ph === 'wipe2') erase(a, b, 90, .72);
  else if (ph === 'brow') browMove(b[1] - a[1]);
  else if (ph === 'mark') along(16, markAt);
  else if (ph === 'vec') along(18, vecHit);
  else if (ph === 'led') { pan0 = Math.min(0, pan0 + Math.max(0, b[1] - a[1]) * 2.1); bar(1 + pan0 / 1150); if (pan0 > -60) { pan0 = 0; ptr = null; ph = 'glow'; tm = 0; S.snap(); S.chime(); step('빛으로 가라앉히는 중'); } }
  else if (ph === 'tone') { if (ptr.trav > 34) { ptr.trav = 0; along(34, (u, v) => { if (ph === 'tone') picoHit(u, v); }); } }
  else if (ph === 'zaps') { if (ptr.trav > 46) { ptr.trav = 0; ptr.t = 0; hairHit(b[0], b[1]); } }
  else if (ph === 'tape') along(20, stickAt);
  else if (ph === 'untape') { grab(X, Y); const p = ptr.q; if (p) { p.dx = X - ptr.gx; p.dy = Y - ptr.gy; p.pull = Math.hypot(p.dx, p.dy); if (q > 2) S.tear(cl(p.pull / 130, 0, 1), pan(p.x)); jolt(p.x + p.dx * .3, p.y + p.dy * .3, p.r * 1.4, -cl(p.pull / 6, 0, 16)); if (p.pull > 105) { p.fly = 1; p.vx = p.dx * 5; p.vy = p.dy * 4 - 260; ptr.q = null; S.snap(); S.buzz([14, 14, 24]); jolt(p.x, p.y, p.r * 1.6, 15); const n = patches.filter((z) => z.fly).length; bar(n / fx0); if (n === 1) say('쩍 소리 났는데요!'); if (n === fx0) { ptr = null; if (flakes.length) { ph = 'flake'; fx0 = flakes.length; combo = 0; step('떨어진 딱지 쓸어 내기'); bar(0); } else { ph = 'end'; tm = 0; big('말끔!'); } } } } }
  else if (ph === 'peel') {
    const dx = X - ptr.sx, dy = Y - ptr.sy, d = Math.hypot(dx, dy);
    if (!fold.lock && d > 16) { fold.nx = dx / d; fold.ny = dy / d; fold.lock = true; foldSpan(); fold.f = fold.f0 - 1; fold.pull = 0; ptr.base = 0; peelN = nPack(); peelDone = 0; }
    if (fold.lock) { const g = ptr.base + Math.max(dx * fold.nx + dy * fold.ny, d * .75) * 1.12; if (g > fold.pull) fold.pull = g; fold.want = fold.f0 + fold.pull; }
  } else if (ph === 'done') split = X;
});
const nPack = () => { let n = 0; for (let k = 0; k < N; k++) if (A[k] > .2) n++; return n; };
const up = (e) => {
  if (!ptr || (e && e.pointerId !== ptr.id)) return;
  if (ph === 'dig') { SB.up(); if (ptr) ptr = null; return; } if (ph === 'king') { J.up(); ptr = null; return; } if (!ptr.dead && ptr.q && ZP[ph] && !(ph === 'mole' && ptr.q.st)) { zUp(ptr.q, ZP[ph]()); if (!ptr) return; }
  if (ph === 'shoot' && !ptr.fired && !ptr.dead) { const a = aim(ptr); shoot(a[0], a[1]); }
  if (['paint', 'spread', 'foam', 'numb', 'gel', 'pbrush'].includes(ph) && ptr.trav < 4) { const a = aim(ptr); stroke(a, [a[0] + 1, a[1]], 66, .5, .4); }
  if (ptr && ptr.q && ph === 'untape') ptr.q.back = 1;
  ptr = null; for (const k of ['brush', 'cream', 'peel', 'hum', 'sizzle']) S.loop(k, 0);
};
cf.addEventListener('pointerup', up); cf.addEventListener('pointercancel', up); addEventListener('blur', () => up());
cf.addEventListener('contextmenu', (e) => e.preventDefault());

/* ── 매 순간 ── */
function tickPh(dt) {
  tm += dt; if (comboT > 0 && (comboT -= dt) <= 0) combo = 0;
  if (Math.abs(poke.a) > .05) { poke.a *= Math.exp(-dt * 13); if (Math.random() < .5) poke.a *= .96; } else poke.a = 0;
  sway(dt); wince(dt); const p = ptr && !ptr.dead ? ptr : null, a = p && aim(p); if (p) { p.v = (p.v || 0) * Math.exp(-dt * 9); p.sp = (p.sp || 0) * .8 + (p.ds || 0) / Math.max(.008, dt) * .2; p.ds = 0; } if (ph === 'tone' || ph === 'laser' || ph === 'zaps') cooling(dt);
  J.tick(dt, ph, JACT.includes(ph), p, a, p && p.jl || a || jl); SC.tick(dt, JACT.includes(ph) || (ph === 'dig' && SB.rush.live() && !SB.rush.boss()), p, a); if (p && ptr) p.jl = a; if (ph === 'king') return J.kingTick(dt, p, a, p && [p.x, p.y]);
  if (ph === 'dig') { SB.tick(dt, p, a); if (ph !== 'dig') return; }
  if (ph === 'shoot' && p) {
    p.t += dt; const over = near(a[0], a[1]), slow = ty === 'lent' ? 2 + sv * .35 : 1; S.loop('hum', .05 * cl(p.t / p.cd, 0, 1), 240 + 520 * cl(p.t / p.cd, 0, 1));
    if (p.t >= p.cd * (p.fired ? 1 : slow) && over) { p.t = 0; p.cd = (FV() ? .07 : .15) * slow; p.fired = true; shoot(a[0], a[1]); }
  } else if (ph === 'over1') { if (tm > .7) { if (op === 'spot') cool(uvInit, '한 바퀴 돌았으니 식히기'); else cool(() => { ph = 'end'; tm = 0; }, '볼록한 자국 눌러 식히기'); } }
  else if (ph === 'cool') { if (p) S.loop('cream', cl(p.v / 26, 0, 1) * .16, 2200); if ((covT += dt) > .1) { covT = 0; const c = lapC(.17); bar(c / .93); if (c > .93) { ptr = null; S.hush(); S.ding(4); txt('시원해!', 430, 700, 44); const q = cq; cq = null; for (let k = 0; k < N; k++) D[k] *= .5; dirty = true; $('bi').style.transform = q.b; step(q.s); q.next(); } } }
  else if (ph === 'uv') { uvA = Math.min(1, uvA + dt * 2.4); if (p) for (const u of uvs) if (!u.ok && Math.hypot(u.x - a[0], u.y - a[1]) < 56) { u.t += dt; S.loop('hum', .05, 300 + u.t * 900); if (u.t > .34) { u.ok = true; S.hush(); flash(u.x, u.y, 90); sparks(u.x, u.y, 9, '#c9b8ff'); S.zap(uvs.filter((q) => q.ok).length, pan(u.x), true); S.buzz(16); disc(u.x, u.y, 60, (k, d) => { D[k] = Math.max(D[k], .4 * (1 - d)); }); dirty = true; const n = uvs.filter((q) => q.ok).length; bar(n / uvs.length); if (n === uvs.length) { ph = 'end'; tm = -.3; ptr = null; big('숨은 것까지 싹!'); } } } else if (!u.ok) u.t = 0; }
  else if (ph === 'inj') { if (p) { if (p.cool > 0) p.cool -= dt; else injTick(a, dt, bumps, rejDone, (ty === 'loose' ? 1.2 : ty === 'fine' ? 1.7 : 1.9) + sv * .12); } }
  else if (ph === 'btx') { if (p) { if (p.cool > 0) p.cool -= dt; else injTick(a, dt, btp, btxDone, (ty === 'glab' ? 1.05 : 1.35) + sv * .1); } }
  else if (ph === 'aqua') { if (p) { aquaTick(a, dt); } if ((covT += dt) > .1) { covT = 0; const lf = bits.filter((b) => !b.s).length; cov = aq < 2 ? 1 - lf / fx0 : covF(); bar((aq + (aq === 2 && ty === 'thirst' ? (rd + cov / .92) / 2 : cov / .92)) / 3); if (cov > .92) { ptr = null; S.hush(); S.ding(aq * 2); if (aq === 0 && ty === 'oil') { const f = () => aquaInit(1); SB.shuts(3 + sv * 2, sv, lv); extra('loop', '막힌 곳 눌러 뚫기', f); } else if (aq < 2) aquaInit(aq + 1); else if (ty === 'thirst' && !rd) { rd = 1; F.fill(0); dirty = true; big('한 번 더 채우기'); step('3번 용액 두 번째'); say('쭉쭉 들어가요!'); } else { for (let k = 0; k < N; k++) L[k] = Math.max(L[k], .5 + .42 * SW[k]); dirty = true; ph = 'end'; tm = 0; big('물광!'); } } else if (aq === 1 && cov > .5) say('통에 저게 다 저예요?'); } }
  else if (ph === 'tone') { if (p) { p.t += dt; if (p.t > .16) { p.t = 0; picoHit(a[0], a[1]); } } }
  else if (ph === 'ndl') { if (p) ndlTick(a, dt); }
  else if (ph === 'suck') { if (p) suckTick(a, dt); }
  else if (ph === 'zaps') { if (p) { p.t += dt; if (p.t > .2) { p.t = 0; hairHit(a[0], a[1]); } } }
  else if (ph === 'gel' || ph === 'pbrush') {
    if (p) S.loop('cream', cl(p.v / 26, 0, 1) * .26, 600 + p.v * 12);
    if ((covT += dt) > .12) { covT = 0; cov = cover(.2); bar(cov / .92); if (cov > .92) { ptr = null; S.hush(); S.ding(1); if (ph === 'gel') dial(() => { ph = 'zaps'; J.place('zaps', scatter(4 + sv, hairs.map((h) => [h.x, h.y]), 112)); step('수염 위를 훑기'); bar(0); line(1); }); else { wait('frost', { thin: 6, rough: 4.4, thick: 3 }[ty], (g) => { if (ty === 'thin' && sv > 1 && !rd) { rd = 1; A.fill(0); ph = 'pbrush'; tm = 0; step('얇게 한 번 더 바르기'); bar(0); big('한 겹 더!'); return; } ph = 'spray'; tm = 0; J.place('spray', scatter(5 + sv, spread(40, 96, () => true), 130)); step('중화액 뿌리기'); bar(0); if (!g) { for (let k = 0; k < N; k++) if (RG[k]) D[k] = Math.max(D[k], SW[k] * .8); dirty = true; say('앗, 화끈해요!'); } }); step('노란 칸에서 눌러 멈추기'); } } }
  } else if (ph === 'frost') { for (let k = 0; k < N; k++) if (RG[k]) { const t = topOf(k) * (1 - .45 * cl(tm / 2, 0, 1)); A[k] += (t - A[k]) * Math.min(1, dt * 5); D[k] = Math.max(D[k], SW[k] * cl(tm / 2, 0, 1) * (.35 + NZ[k] * .4)); } dirty = true; waitTick(dt); if (tm > .8) say('찌릿찌릿해요!'); if (Math.random() < .25) part({ t: 'bub', x: R(180, 680), y: R(400, 950), vx: 0, vy: -20, r: R(3, 8), k: 2 }); }
  else if (ph === 'spray' || ph === 'wipe2') { if (p) S.loop('cream', cl(p.v / 26, 0, 1) * .3, ph === 'spray' ? 2600 : 900); if ((covT += dt) > .1) { covT = 0; cov = cover(.12); bar((1 - cov) / .92); if (cov < .08) { A.fill(0); rm = 0; for (let k = 0; k < N; k++) L[k] = Math.max(L[k], .5 + (op === 'peel' ? .36 : .2) * SW[k]); dirty = true; ptr = null; S.hush(); region(vw.poly, vw.holes); big(op === 'peel' ? '보들보들!' : '턱선 보소!'); const fin = () => cool(() => { ph = 'end'; tm = 0; }, '마지막으로 식히기'); if (op === 'peel' && (ty === 'thick' || sv > 2)) { SB.flakes([10, 14, 18][sv - 1], sv, lv); extra('scr', '들뜬 각질 밀어 내기', () => { big('때가 쏙!'); fin(); }); } else fin(); } } }
  else if (ph === 'glow') { S.loop('hum', .03, 180 + Math.sin(tm * 3) * 40); for (let k = 0; k < N; k++) { D[k] *= Math.exp(-dt * 1.1); const t = .5 + .22 * SW[k]; if (L[k] < t) L[k] += (t - L[k]) * dt * 1.2; } dirty = true; bar(tm / 3.3); if (tm > 3.3) { ph = 'off'; S.hush(); S.whoosh(); tm = 0; } }
  else if (ph === 'off') { pan0 -= dt * 2600; if (pan0 < -1200) { ph = 'end'; tm = .4; } }
  else if (ph === 'end') { if (op === 'black') { for (let k = 0; k < N; k++) { const t = clear(k); if (L[k] < t) L[k] += (t - L[k]) * Math.min(1, dt * 5); D[k] *= Math.exp(-dt * 2); } dirty = true; } if (tm > .75) finish(); }
  else if (ph === 'foam' || ph === 'numb') {
    if (p) S.loop(ph === 'foam' ? 'brush' : 'cream', cl(p.v / 26, 0, 1) * .3, ph === 'foam' ? 1500 + p.v * 20 : 400 + p.v * 12);
    if ((covT += dt) > .12) { covT = 0; cov = cover(.22); bar(cov / .92 * (ph === 'foam' ? .5 : 1)); if (ph === 'foam' && cov > .35) line(0); if (cov > .92) { ptr = null; S.hush(); S.ding(1); tm = 0; if (ph === 'foam') { ph = 'foam2'; } else { ph = 'wrap'; step('랩으로 덮는 중'); S.whoosh(); } } }
  } else if (ph === 'foam2') { flood(dt); if (tm > .35) { ph = 'rinse'; step('물수건으로 닦기'); } }
  else if (ph === 'wrap') { flood(dt); wrap = cl(tm / .5, 0, 1); if (tm > .9) finish(); }
  else if (ph === 'rinse' || ph === 'wipe') {
    if (p) S.loop('cream', cl(p.v / 26, 0, 1) * .26, 900 + p.v * 16);
    if ((covT += dt) > .1) { covT = 0; cov = cover(.12); bar(ph === 'rinse' ? .5 + (1 - cov) / 1.84 : (1 - cov) / .92); if (cov < .08) { A.fill(0); if (ph === 'rinse') for (let k = 0; k < N; k++) L[k] = Math.max(L[k], .5 + .06 * SW[k]); dirty = true; ptr = null; S.hush(); if (ph === 'rinse') { ph = 'end'; tm = 0; big('뽀득!'); for (let i = 0; i < 16; i++) part({ t: 'drop', x: R(200, 660), y: R(400, 900), vx: R(-160, 160), vy: R(-420, -100), r: R(3, 7), k: 1.4, gr: 1300 }); } else { S.ding(1); bar(0); rm = 0; before = null; region(vw.poly, vw.holes); pack(); G.mask(px, 2); after(); } } }
  } else if (ph === 'exam') {
    if (p) for (const f of finds) if (!f.ok) { if (Math.hypot(f.x - a[0], f.y - a[1]) < 74) { f.t += dt; if (f.t > .32) { f.ok = true; S.ding(finds.filter((q) => q.ok).length); S.buzz(14); chips.push({ x: f.x, y: f.y, n: f.n, t: 0 }); part({ t: 'ring', x: f.x, y: f.y, r: 90, k: 2, vx: 0, vy: 0 }); bar(chips.length / finds.length); if (chips.length === finds.length) { ph = 'end'; tm = -.7; ptr = null; big('찾았다!'); } } } else f.t = 0; }
  } else if (ph === 'steam') {
    if (p) { S.loop('sizzle', .05); disc(a[0], a[1], 92, (k) => { if (RG[k]) F[k] = 1; }); if (Math.random() < .7) part({ t: 'smoke', x: a[0] + R(-50, 50), y: a[1] + R(-30, 50), vx: R(-20, 20), vy: R(-90, -30), r: R(18, 40), k: .9, c: '#ffffff' }); }
    let ch = 0; for (let k = 0; k < N; k++) if (F[k] > 0 && D[k] < .34 * SW[k]) { D[k] += dt * .5; ch = 1; } if (ch) dirty = true;
    if ((covT += dt) > .12) { covT = 0; const c = covF(); bar(c / .9); if (c > .9) { ph = 'dig'; F.fill(0); dirty = true; ptr = null; S.hush(); S.ding(1); big('모공 활짝!'); SB.start(digEnd); } }
  } else if (ph === 'ripe') { dry = cl(.4 + gz.v * .6, 0, 1); waitTick(dt); }
  else if (ph === 'glide') glideTick(p, a, dt);
  else if (ph === 'thread') { if (p) thrTick(p, a, dt); }
  else if (ph === 'mole') { if (p) { moleTick(a, dt, p.mv); if (ptr) ptr.mv = 0; } }
  else if (ph === 'grid') { if (tm > .7) { ph = 'stamp'; step('칸마다 꾹 찍기'); S.tick(); } }
  else if (ph === 'stamp') { if (p) { if (!p.f1) { p.f1 = 1; p.t = 1; } p.t += dt; if (p.t > [0, .13, .19, .25][sv] * (FV() ? .4 : 1) && stamp(a[0], a[1])) p.t = 0; } }
  else if (ph === 'lift') { if (more.length || (op === 'ult' && J.wants())) { if (tm > .9) finish(); } else { for (let k = 0; k < N; k++) SG[k] *= Math.exp(-dt * 5); dirtyS = true; if (tm > 1.1) { SG.fill(0); finish(); } } }
  else if (ph === 'untape') { for (const q of patches) if (q.back) { q.pull *= Math.exp(-dt * 18); if (q.pull < 2) { q.pull = 0; q.back = 0; } } }
  else if (ph === 'absorb') {
    let ch = 0; for (let k = 0; k < N; k++) if (F[k] > 0) { const t = .5 + .34 * SW[k]; if (A[k] > 0) { A[k] = Math.max(0, A[k] - dt * .62); ch = 1; } if (L[k] < t) { L[k] = Math.min(t, L[k] + dt * .4); ch = 1; } } if (ch) dirty = true; if (p) S.loop('cream', cl(p.v / 26, 0, 1) * .2, 700 + p.v * 14);
    if ((covT += dt) > .12) { covT = 0; const c = covF(); bar(c / .9); if (c > .5) line(3); if (c > .9) { for (let k = 0; k < N; k++) if (RG[k]) F[k] = 1; if (!ptr || c > .97) { ph = 'soak'; tm = 0; ptr = null; S.hush(); big('촉촉!'); } } }
  } else if (ph === 'soak') { for (let k = 0; k < N; k++) { if (A[k] > 0) A[k] = Math.max(0, A[k] - dt * 1.4); if (L[k] < .5 + .4 * SW[k]) L[k] += dt * .5 * SW[k]; } dirty = true; if (tm > .9) finish(); }
  else if (ph === 'paint' || ph === 'spread') {
    if (p) S.loop(ph === 'paint' ? 'brush' : 'cream', cl(p.v / 26, 0, 1) * (ph === 'paint' ? .20 : .34), ph === 'paint' ? 650 + p.v * 18 : 380 + p.v * 12);
    if ((covT += dt) > .12) { covT = 0; cov = cover(.28); bar(cov / .93); if (cov > .93) { ph = ph === 'paint' ? 'dry' : 'set'; tm = 0; ptr = null; S.loop('brush', 0); S.loop('cream', 0); S.ding(2); step(rm === 2 ? '마르는 중' : '굳는 중'); } }
  } else if (ph === 'dry') {
    for (let k = 0; k < N; k++) if (RG[k]) { const top = (.62 + NZ[k] * .38) * SN[k]; if (A[k] < top) A[k] += (top - A[k]) * Math.min(1, dt * 7); F[k] = cl((tm - NZ[k] * .5) / .7, 0, 1); } dirty = true; bar(tm / 1.25);
    if (tm > 1.25) { ph = 'laser'; ctot = 1; { const l = []; for (let k = 0; k < N; k++) if (A[k] > .12) { ctot++; if (k % 7 === 0 && SW[k] > .6) l.push([(k % MW + .5) * C, ((k / MW | 0) + .5) * C]); } J.place('laser', scatter(5 + sv * 2, l, 118)); } step('문질러 숯 터뜨리기'); say('거울은 안 볼게요.'); bar(0); }
  } else if (ph === 'laser') {
    if (p) { p.t += dt; if (p.t > .09) { p.t = 0; burn(a[0], a[1]); } S.loop('hum', .035, 180 + Math.min(300, p.v * 6)); S.loop('sizzle', combo ? .05 : 0); }
    if ((covT += dt) > .1) { covT = 0; const o2 = ty === 'oil'; cov = cover(o2 && !rd ? .48 : .12); bar(((1 - cov) / .92 + (o2 ? rd : 0)) / (o2 ? 2 : 1)); if (o2 && !rd && cov < .08) { rd = 1; cov = 1; for (let k = 0; k < N; k++) { if (A[k] > .36) A[k] = .36; D[k] *= .4; } dirty = true; ptr = null; S.hush(); big('밑에 한 겹 더!'); step('남은 숯 한 번 더 터뜨리기'); } if (cov < .8) say('귀에서 팝콘 튀겨요!'); if (cov < .4) line(2);  if (cov < .08) { ph = 'burst'; tm = 0; ptr = null; S.hush(); left = []; for (let k = 0; k < N; k++) if (A[k] > .12) left.push(k); left.sort(() => Math.random() - .5); } }
  } else if (ph === 'burst') { let g = 0; while (left.length && g < 5) { const k = left.pop(); if (A[k] > .12) { burn((k % MW + .5) * C, ((k / MW | 0) + .5) * C); g++; } } if (!left.length) { A.fill(0); for (let k = 0; k < N; k++) L[k] = Math.max(L[k], clear(k)); dirty = true; big('숯이 싹!'); const fin = () => cool(() => { ph = 'end'; tm = 0; }, '열 식히기'); if (sv > 1) { SB.juice(8 + sv * 6, sv, lv); extra('vac', '떠오른 피지 빨아들이기', fin); } else fin(); } }
  else if (ph === 'set') {
    for (let k = 0; k < N; k++) if (RG[k]) { const top = (.60 + NZ[k] * .34) * SN[k]; if (A[k] < top) A[k] += (top - A[k]) * Math.min(1, dt * 6); } if (tm < .8) { blur(A); for (let k = 0; k < N; k++) A[k] = Math.min(A[k], SN[k]); } dry = cl(tm / 1.5, 0, .5); dirty = true; if (tm > .8) { wait('ripe', { black: 5.2 - sv * .5 }[op] || 4.2, (g) => { pq = g ? 1 : .9; ph = 'peel'; step('끝을 잡고 떼어 내기'); say('살살, 살살요!'); bar(0); S.tick(); jolt(430, 900, 260, -9); fold.pull = 0; }); step(op === 'black' ? '굳는 중, 쫀득할 때 누르기' : '굳는 중, 알맞을 때 누르기'); }
  } else if (ph === 'peel' && fold.lock) {
    const gap = Math.max(0, fold.want - fold.f); fold.tens += (Math.min(64, gap) - fold.tens) * Math.min(1, dt * 26);
    if (!fold.slip && gap > fold.thr) fold.slip = true;
    if (fold.slip) {
      const v = Math.min(gap, dt * (500 + gap * 15)), r = peelTo(fold.f + v);
      if (r) { S.tear(cl(gap / 90, 0, 1), pan(r[0])); if (Math.random() < .3) S.buzz(7); if (Math.random() < .35) part({ t: 'drop', x: r[0] + R(-120, 120), y: r[1], vx: R(-60, 60), vy: R(-160, -40), r: R(3, 6), k: 2, gr: 900 }); }
      if (gap > 260 && nagT <= 0) { pq -= .06; skill(0); nag('너무 빨라요, 살살', 430, 620); } if (gap - v < 5) { fold.slip = false; fold.thr = R(14, 40); }
    }
    S.loop('peel', p ? cl(fold.tens / 64, 0, 1) * .16 : 0, 420 + fold.tens * 9);
    bar(peelDone / peelN / .8); if (peelDone > peelN * .3) say('어어, 볼 따라가요!');
    if (peelDone > peelN * .8) { ph = 'snap'; tm = 0; fold.v = 900; ptr = null; S.loop('peel', 0); }
  } else if (ph === 'snap') {
    if (fold.f < fold.f1 + 4) { fold.v += dt * 9000; const r = peelTo(fold.f + fold.v * dt); if (r) S.tear(1, 0); fold.tens = Math.min(80, fold.tens + dt * 500); if (fold.f >= fold.f1 + 4) { S.snap(); S.buzz([30, 20, 45]); big('쩍!'); jolt(430, 560, 330, 26); for (let i = 0; i < 22; i++) part({ t: 'drop', x: R(170, 690), y: R(330, 960), vx: R(-240, 240), vy: R(-520, -120), r: R(3, 8), k: 1.3, gr: 1500 }); fold.v = 500; } }
    else { fold.tens *= Math.exp(-dt * 16); fold.v += dt * 5200; fold.fly += fold.v * dt; if (fold.fly > 1700 && op === 'black') { A.fill(0); fold.f = -9999; fold.fly = 0; fold.tens = 0; rm = 0; dry = 0; dirty = true; ph = 'dig'; skill(pq > .92 ? 1 : 0); $('dock').hidden = false; SB.packOut(cl(pq, .72, 1)); } else if (fold.fly > 1700) { A.fill(0); D.fill(0); for (let k = 0; k < N; k++) L[k] = Math.max(L[k], clear(k)); fold.f = -9999; fold.fly = 0; fold.tens = 0; dirty = true; ph = 'end'; tm = .3; } }
  }
  if (ph === 'done' && tm < 6) { let c = 0; for (let k = 0; k < N; k++) if (D[k] > .01) { D[k] *= Math.exp(-dt * .7); c = 1; } if (c) dirty = true; }
  if (ph === 'done' && !ptr && tm < 2.2 && tm > .5) split = WW * (.5 - .5 * Math.cos(cl((tm - .5) / 1.5, 0, 1) * 6.283)) * .62;
  else if (ph === 'done' && !ptr && tm >= 2.2 && tm < 2.4) split = 0;
}
const near = (X, Y) => { let n = 0; disc(X, Y, rbf() * 1.1, (k) => { if (A[k] > .3 && F[k] < .5) n++; }); return n > 3; };
/* 손잡이는 같은 굵기의 막대로 화면 밖까지 이어 그림 */
/* 그림은 파란 부분 끝(cut = x+y)까지만 쓰고, 그 뒤는 막대로 이음 */
function tool(im, tx, ty, X, Y, z, rot, th, off, cut) {
  x.save(); x.translate(X, Y); x.rotate(rot); x.scale(z, z); x.translate(-tx, -ty);
  x.save(); x.translate(cut / 2 - 5 + off, cut / 2 - 5 - off); x.rotate(Math.PI / 4); const g = x.createLinearGradient(0, -th / 2, 0, th / 2); g.addColorStop(0, '#dfe0e6'); g.addColorStop(.3, '#fff'); g.addColorStop(.62, '#f1f0f2'); g.addColorStop(1, '#b9bcc9'); x.fillStyle = g; x.fillRect(0, -th / 2, 2400, th); x.restore();
  x.beginPath(); x.moveTo(0, 0); x.lineTo(cut, 0); x.lineTo(0, cut); x.clip(); x.drawImage(im, 0, 0, 640, 640); x.restore();
}
/* 아이스 롤러 · 중화액 병 */
function roller(X, Y) { x.save(); x.translate(X, Y); x.rotate(-.12); x.fillStyle = 'rgba(90,28,16,.22)'; x.beginPath(); x.roundRect(-84, -26, 180, 76, 34); x.fill(); x.strokeStyle = '#dfe3ee'; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath(); x.moveTo(98, 0); x.quadraticCurveTo(132, 6, 120, 60); x.lineTo(150, 150); x.stroke(); x.save(); x.translate(150, 150); x.rotate(-.28); x.fillStyle = '#1746c9'; x.beginPath(); x.roundRect(-32, -10, 64, 720, 30); x.fill(); x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.roundRect(-20, 10, 12, 640, 6); x.fill(); x.restore(); const g = x.createLinearGradient(0, -38, 0, 38); g.addColorStop(0, '#f3fcff'); g.addColorStop(.35, '#c3ebfa'); g.addColorStop(1, '#6db9dd'); x.fillStyle = g; x.beginPath(); x.roundRect(-92, -38, 184, 76, 36); x.fill(); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5; for (let i = -3; i <= 3; i++) { const u = i * 25 + (X + Y) * .5 % 25; if (Math.abs(u) > 74) continue; x.beginPath(); x.moveTo(u - 6, -28); x.lineTo(u + 6, 28); x.stroke(); } x.restore(); }
function bottle(X, Y) { x.save(); x.translate(X + 46, Y + 40); x.rotate(-.5); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-20, -40, 62, 42, 10); x.fill(); x.beginPath(); x.roundRect(-34, -30, 22, 16, 5); x.fillStyle = '#1746c9'; x.fill(); x.fillStyle = '#dcecff'; x.beginPath(); x.roundRect(-44, 4, 108, 210, 26); x.fill(); x.fillStyle = '#8fd0f0'; x.beginPath(); x.roundRect(-36, 70, 92, 136, 20); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.roundRect(-30, 20, 14, 160, 7); x.fill(); x.restore(); }
/* 거즈 · 스펀지 */
function pad(X, Y, c, d, sp, z = 1) { x.save(); x.translate(X, Y); x.rotate(-.18 + Math.sin(X * .02) * .08); x.scale(z, z); const w = 78, h = 62; x.fillStyle = 'rgba(90,28,16,.22)'; x.beginPath(); x.roundRect(-w + 8, -h + 14, w * 2, h * 2, 26); x.fill(); x.fillStyle = d; x.beginPath(); x.roundRect(-w, -h + 7, w * 2, h * 2, 26); x.fill(); x.fillStyle = c; x.beginPath(); x.roundRect(-w, -h, w * 2, h * 2 - 6, 26); x.fill(); x.strokeStyle = d; x.fillStyle = d; if (sp) for (let i = 0; i < 16; i++) { x.beginPath(); x.ellipse(Math.sin(i * 7.3) * 58, Math.cos(i * 4.1) * 42, 5 + i % 4 * 2, 4 + i % 3, 0, 0, 7); x.fill(); } else { x.lineWidth = 2.5; x.globalAlpha = .55; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(i * 20, -h + 14); x.lineTo(i * 20, h - 20); x.moveTo(-w + 14, i * 15); x.lineTo(w - 14, i * 15); x.stroke(); } } x.restore(); }
const pill = (X, Y, s, ck, z = 1) => { x.save(); x.translate(X, Y); x.scale(z, z); x.font = '900 25px P,sans-serif'; const w = x.measureText(s).width + (ck ? 74 : 40); x.fillStyle = 'rgba(18,36,94,.28)'; x.beginPath(); x.roundRect(-w / 2, -21, w, 52, 24); x.fill(); x.fillStyle = '#fff7e6'; x.beginPath(); x.roundRect(-w / 2, -26, w, 52, 24); x.fill(); if (ck) { x.fillStyle = '#1746c9'; x.beginPath(); x.arc(-w / 2 + 28, 0, 16, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(-w / 2 + 21, 0); x.lineTo(-w / 2 + 26, 6); x.lineTo(-w / 2 + 35, -6); x.stroke(); } x.fillStyle = '#12245e'; x.textAlign = ck ? 'left' : 'center'; x.textBaseline = 'middle'; x.fillText(s, ck ? -w / 2 + 52 : 0, 1); x.restore(); x.textBaseline = 'alphabetic'; };
function lens(p, a, dt) {
  for (const c of chips) { c.t = Math.min(1, c.t + dt * 5); const o = Math.sin(c.t * 2.2) / Math.sin(2.2); pill(cl(c.x, (90 - ox) / sc, (V.W - 90 - ox) / sc), c.y - 46, c.n, 1, o * .55 / sc * 1.05); }
  if (ph === 'exam') for (const [X, Y, q] of pits) { x.fillStyle = 'rgba(74,38,26,.75)'; x.beginPath(); x.arc(X, Y, q, 0, 7); x.fill(); }
  if (!p || ph !== 'exam') return; const r = 118, z = 2.05, D2 = V.dpr, w = r / z * sc * D2; x.save(); x.strokeStyle = '#12245e'; x.lineCap = 'round'; x.lineWidth = 34; x.beginPath(); x.moveTo(a[0] + r * .74, a[1] + r * .74); x.lineTo(a[0] + r * 1.9, a[1] + r * 1.9); x.stroke(); x.strokeStyle = '#1746c9'; x.lineWidth = 26; x.stroke();
  x.beginPath(); x.arc(a[0], a[1], r, 0, 7); x.fillStyle = '#e9a982'; x.fill(); x.save(); x.clip(); x.drawImage(cg, (a[0] * sc + ox) * D2 - w, (a[1] * sc + oy) * D2 - w, w * 2, w * 2, a[0] - r, a[1] - r, r * 2, r * 2); for (const [X, Y, q] of pits) { const u = a[0] + (X - a[0]) * z, w2 = a[1] + (Y - a[1]) * z; x.fillStyle = 'rgba(120,58,34,.35)'; x.beginPath(); x.arc(u, w2, q * z * 1.7, 0, 7); x.fill(); x.fillStyle = '#4a261a'; x.beginPath(); x.arc(u, w2, q * z, 0, 7); x.fill(); } const g = x.createLinearGradient(a[0] - r, a[1] - r, a[0] + r, a[1] + r); g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.35, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(a[0] - r, a[1] - r, r * 2, r * 2); x.restore();
  x.strokeStyle = '#fff7e6'; x.lineWidth = 8; x.beginPath(); x.arc(a[0], a[1], r, 0, 7); x.stroke(); x.strokeStyle = '#1746c9'; x.lineWidth = 15; x.beginPath(); x.arc(a[0], a[1], r + 10, 0, 7); x.stroke(); const f = finds.find((q) => !q.ok && q.t > 0); if (f) { x.strokeStyle = '#ffd63a'; x.beginPath(); x.arc(a[0], a[1], r + 10, -1.57, -1.57 + f.t / .32 * 6.28); x.stroke(); } x.restore();
}
/* 초음파 화면: 층이 깊은 곳부터 올라붙음 */
function monitor() {
  const D2 = V.dpr, w = V.W - 24, h = 118; x.save(); x.setTransform(D2, 0, 0, D2, 12 * D2, ($('hud').offsetHeight + 8) * D2); x.fillStyle = '#0b1536'; x.beginPath(); x.roundRect(0, 0, w, h, 18); x.fill(); x.save(); x.clip();
  let on = 0; for (const d of dots) if (d.ok) on++; const pr = ph === 'lift' ? 1 : (dep + on / Math.max(1, dots.length)) / DEP.length, sg = (1 - pr) * 15, ys = [20, 44, 66, 88], cv = (y, u) => y + Math.sin(u * 3.14) * sg + Math.sin(u * 21 + y) * 1.2;
  ys.forEach((y, i) => { x.beginPath(); x.moveTo(0, h); for (let u = 0; u <= 1.001; u += .05) x.lineTo(u * w, cv(y, u)); x.lineTo(w, h); x.fillStyle = ['#33457f', '#26356a', '#1a2752', '#46599a'][i]; x.fill(); });
  x.fillStyle = 'rgba(200,220,255,.16)'; for (let i = 0; i < 70; i++) x.fillRect((i * 97.3 % 1 + i * 53 % w), 22 + i * 31 % 90, 7, 1.5);
  for (let d = 0; d <= dep; d++) for (let i = 0; i < 24; i++) { const ok = d < dep || ph === 'lift' || dots.filter((q) => q.ok).length / 2 > i; if (!ok) continue; const u = (i + .5) / 24, y = cv([88, 66, 44][DEP[d][2]], u) + 4; x.fillStyle = '#ffd63a'; x.beginPath(); x.ellipse(u * w, y, 2.6, 4.4, 0, 0, 7); x.fill(); }
  x.restore(); x.font = '900 14px P,sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText('초음파 화면', 12, 17); x.textAlign = 'right'; x.fillStyle = '#ffd63a'; x.fillText(DEP[dep][0], w - 12, 17); x.restore();
}
/* 도구 아래에 깔리는 것: 눈가리개 · 모공 · 점 · 격자 · 선 */
function under(dt) {
  if (vw.eyes && ['spot', 'mole', 'carbon', 'therma', 'ult', 'pico', 'pot', 'inm', 'hair'].includes(op) && ph !== 'done') { x.lineWidth = 9; x.strokeStyle = '#1238a8'; const [a, b] = vw.eyes, rx = 92, ry = 50; x.beginPath(); x.moveTo(a[0] + rx, a[1]); x.quadraticCurveTo(430, a[1] - 24, b[0] - rx, b[1]); x.stroke(); for (const [X, Y] of [a, b]) { x.fillStyle = 'rgba(90,28,16,.25)'; x.beginPath(); x.ellipse(X + 4, Y + 9, rx, ry, 0, 0, 7); x.fill(); const g = x.createRadialGradient(X - 30, Y - 24, 6, X, Y, rx); g.addColorStop(0, '#5c86ff'); g.addColorStop(.35, '#1b4fe0'); g.addColorStop(1, '#0c2b96'); x.fillStyle = g; x.beginPath(); x.ellipse(X, Y, rx, ry, 0, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#2c62f2'; x.stroke(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(X - 38, Y - 22, 15, 7, -.5, 0, 7); x.fill(); } }
  SB.under(ph); J.under(ph); if (ph === 'thread' || (ph === 'over1' && thr.length)) drawThr();
  for (const m of moles) { if (m.st === 2) { x.fillStyle = 'rgba(205,92,78,.55)'; x.beginPath(); x.arc(m.x, m.y, m.r0 * .55, 0, 7); x.fill(); continue; } const r = m.r, g = x.createRadialGradient(m.x - r * .35, m.y - r * .4, r * .1, m.x, m.y, r); x.fillStyle = 'rgba(90,28,16,.3)'; x.beginPath(); x.arc(m.x + 3, m.y + 5, r * 1.06, 0, 7); x.fill(); g.addColorStop(0, m.ke ? '#c9986f' : '#a5775c'); g.addColorStop(.45, m.ke ? '#9a6844' : '#6b4431'); g.addColorStop(1, m.ke ? '#744a30' : '#4a2c20'); x.fillStyle = g; x.beginPath(); x.arc(m.x, m.y, r, 0, 7); x.fill(); const c = m.st ? m.wp : m.h; if (c > 0) { x.globalAlpha = cl(c, 0, 1); x.fillStyle = '#1d1917'; x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, q = r * (1.12 + .13 * Math.sin(i * 5.1 + m.x)); x.lineTo(m.x + Math.cos(a) * q, m.y + Math.sin(a) * q); } x.fill(); x.fillStyle = m.st ? '#5b544f' : '#ff8a3a'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(m.x + Math.sin(i * 2.7) * r * .6, m.y + Math.cos(i * 3.9) * r * .6, r * .12, 0, 7); x.fill(); } x.globalAlpha = 1; } }
  if (ph === 'done' && split > 0) { x.save(); x.beginPath(); x.rect(0, 0, split, WH); x.clip(); drawWrk(1); for (const q of scars) drawScar(q, 1); if (hairs.length) drawHair(0, true); x.restore(); }
  else { drawWrk(wr * wrM); if (hairs.length) drawHair(dt); if (bits.length) drawBits(); } for (const q of scars) drawScar(q, q.v);
  for (const q of bumps) { if (ph === 'inj' && !q.ok && !q.h) target(q.x, q.y); drawBump(q, ph === 'done' || ph === 'over' ? q.h * .8 : q.h); }
  if (ph === 'mark' || ph === 'btx') for (const q of btp) { if (!q.mk) { x.setLineDash([9, 8]); x.strokeStyle = '#fff7e6'; x.lineWidth = 4; x.beginPath(); x.arc(q.x, q.y, 17, 0, 7); x.stroke(); x.setLineDash([]); } else { x.strokeStyle = '#1238a8'; x.lineWidth = 5; x.beginPath(); for (const w of [-8, 8]) { x.moveTo(q.x - 8, q.y - w); x.lineTo(q.x + 8, q.y + w); } x.stroke(); } if (ph === 'btx') drawBump(q, q.h); }
  if (ph === 'dial' && dl) { const r1 = 40 + Math.sin(tm * 5) * 5; x.strokeStyle = '#ffd63a'; x.lineWidth = 6; x.setLineDash([14, 10]); x.beginPath(); x.arc(dl.x, dl.y, r1, 0, 7); x.stroke(); x.setLineDash([]); } for (const m of marks) { m.t = Math.min(1, m.t + dt * 4); if (m.k === 1) { x.fillStyle = `rgba(255,252,240,${.75 * m.t})`; x.beginPath(); x.arc(m.x, m.y, 22, 0, 7); x.fill(); } }
  if (cells.length && (ph === 'ndl' || ph === 'suck')) for (const c of cells) { c.t = Math.max(0, c.t - dt * 3); const h = ph === 'ndl' ? op === 'pico' ? 20 : ty === 'ice' ? 30 : 45 : 50; x.globalAlpha = c.ok ? .85 : 1; if (ph === 'ndl') { x.strokeStyle = c.ok ? 'rgba(255,247,230,.55)' : '#2a57dd'; x.lineWidth = 4; x.beginPath(); x.roundRect(c.x - h, c.y - h, h * 2, h * 2, 14); x.stroke(); if (c.h > 0) { x.fillStyle = c.ok ? `rgba(176,48,36,${.34 + c.t * .5})` : '#ffd63a'; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { x.beginPath(); x.arc(c.x + i * h * .36, c.y + j * h * .36, c.ok ? 2.6 : 2 + 2.6 * c.h, 0, 7); x.fill(); } } } else if (!c.ok) { x.strokeStyle = '#2a57dd'; x.lineWidth = 5; x.setLineDash([15, 11]); x.beginPath(); x.ellipse(c.x, c.y, h, h * .82, 0, 0, 7); x.stroke(); x.setLineDash([]); }  x.globalAlpha = 1; }
  if (cells.length && (ph === 'grid' || ph === 'stamp')) { const e = ph === 'grid' ? cl(tm / .5, 0, 1) : 1; for (const c of cells) { c.t = Math.max(0, c.t - dt * 3); x.globalAlpha = e * (c.ok ? .25 : .95); const h = CS / 2 - 5 - (c.ok ? 7 * (1 - c.t) + 9 * c.t : 0); if (c.t > 0) { x.fillStyle = `rgba(255,236,150,${c.t * .7})`; x.beginPath(); x.roundRect(c.x - h, c.y - h, h * 2, h * 2, 12); x.fill(); } x.strokeStyle = c.ok ? '#fff7e6' : '#2a57dd'; x.lineWidth = 4; x.beginPath(); x.roundRect(c.x - h, c.y - h, h * 2, h * 2, 12); x.stroke(); if (!c.ok) { x.fillStyle = '#2a57dd'; x.beginPath(); x.arc(c.x, c.y, 4.5, 0, 7); x.fill(); } } x.globalAlpha = 1; }
  if (ph === 'lines' || ph === 'vec') for (const d of dots) { x.fillStyle = d.ok ? '#ffd63a' : 'rgba(42,87,221,.9)'; x.beginPath(); x.arc(d.x, d.y, d.ok ? 5 : 7, 0, 7); x.fill(); if (d.j === (ph === 'vec' ? 8 : 11) && !d.ok) { const b = dots.find((q) => q.l === d.l && q.j === d.j - 2); x.save(); x.translate(d.x, d.y); x.rotate(Math.atan2(d.y - b.y, d.x - b.x)); x.strokeStyle = '#2a57dd'; x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(-6, -15); x.lineTo(11, 0); x.lineTo(-6, 15); x.stroke(); x.restore(); } }
}
function drawFx(dt) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cf.width, cf.height); x.setTransform(sc * V.dpr, 0, 0, sc * V.dpr, ox * V.dpr, oy * V.dpr); if (oxS || swx || swy) x.translate((oxS + swx) / sc, swy / sc);
  under(dt);
  for (let i = flakes.length - 1; i >= 0; i--) {
    const f = flakes[i]; if (f.st > 1) { f.vy += 1700 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.ang += f.vr * dt; f.lift = 1; if (f.y > WH + 60 || f.y < -300) { flakes.splice(i, 1); continue; } }
    const l = Math.min(1, f.lift); x.save(); x.translate(f.x, f.y); if (f.rot) x.rotate(f.rot);
    x.save(); x.translate(2 + l * 6, 3 + l * 9); x.globalAlpha = .28 - .12 * l; x.fillStyle = '#5a1c10'; x.beginPath(); x.ellipse(0, 0, f.w * .46, f.h * .46, 0, 0, 7); x.fill(); x.restore();
    if (f.st > 1) { x.rotate(f.ang); x.scale(1, .35 + .65 * Math.abs(Math.cos(f.ang * 1.7))); } else if (l > 0) { x.translate(Math.cos(f.ang) * l * 5, Math.sin(f.ang) * l * 5 - l * 3); x.rotate(f.dir * l * .35); }
    x.drawImage(f.cv, -f.w / 2, -f.h / 2); x.restore();
  }
  for (const p of patches) drawPatch(p, dt);
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.life -= dt * p.k; if (p.life <= 0) { P.splice(i, 1); continue; } const e = Math.pow(p.dr, dt * 60); p.vx *= e; p.vy = p.vy * e + p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    const l = p.life;
    if (p.t === 'flash') { const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, `rgba(255,255,255,${l})`); g.addColorStop(.35, `rgba(255,236,130,${l * .75})`); g.addColorStop(1, 'rgba(255,214,58,0)'); x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }
    else if (p.t === 'spark') { x.strokeStyle = p.c; x.globalAlpha = l; x.lineWidth = p.r * .7; x.lineCap = 'round'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * .04, p.y - p.vy * .04); x.stroke(); }
    else if (p.t === 'smoke') { x.globalAlpha = l * .28; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r * (1.9 - l), 0, 7); x.fill(); }
    else if (p.t === 'ash') { x.globalAlpha = Math.min(1, l * 3); x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.fillStyle = '#25252d'; x.fillRect(-p.r, -p.r * .55, p.r * 2, p.r * 1.1); x.fillStyle = '#5a5b68'; x.fillRect(-p.r, -p.r * .55, p.r * 1.4, p.r * .35); x.restore(); }
    else if (p.t === 'bub') { x.globalAlpha = Math.min(1, l * 2) * .8; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.fillStyle = 'rgba(214,236,255,.28)'; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .2, 0, 7); x.fill(); }
    else if (p.t === 'ring') { x.globalAlpha = l; x.strokeStyle = '#ffd63a'; x.lineWidth = 9 * l; x.beginPath(); x.arc(p.x, p.y, p.r * (1.5 - l * .5), 0, 7); x.stroke(); }
    else if (p.t === 'drop') { x.globalAlpha = Math.min(1, l * 2); x.fillStyle = '#c9ecf8'; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x - p.r * .3, p.y - p.r * .3, p.r * .35, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
  const p = ptr, a = p && aim(p), fs = 1 / sc; if (wn.s) { x.font = '900 84px P,sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 20; x.strokeStyle = '#12245e'; const Y = vw.eyes ? vw.eyes[0][1] - 150 : 420, X = 430; x.strokeText(wn.s === 1 ? '손 떼기!' : '움찔!', X, Y); x.fillStyle = '#ffd63a'; x.fillText(wn.s === 1 ? '손 떼기!' : '움찔!', X, Y); }
  if (p && ph === 'shoot') { const c = cl(p.t / p.cd, 0, 1); x.strokeStyle = '#fff3a8'; x.lineWidth = 5; x.beginPath(); x.arc(a[0], a[1], rbf() + (1 - c) * 42, 0, 7); x.stroke(); x.fillStyle = `rgba(255,236,120,${.12 + .3 * c})`; x.beginPath(); x.arc(a[0], a[1], rbf(), 0, 7); x.fill(); tool(IM.laser, 40, 62, a[0] + 26, a[1] + 30, .62, 0, 168, 22, 1118); }
  if (p && ph === 'laser') { x.strokeStyle = '#ffd63a'; x.lineWidth = 4; x.beginPath(); x.arc(a[0], a[1], 41 + R(-2, 2), 0, 7); x.stroke(); tool(IM.laser, 40, 62, a[0] + 26, a[1] + 30, .62, 0, 168, 22, 1118); }
  if (p && ph === 'paint') tool(IM.brush, 50, 50, a[0], a[1], .66, Math.sin(p.x * .03) * .06, 106, 5, 806);
  if (p && ph === 'spread') tool(IM.spatula, 60, 80, a[0] - 20, a[1] - 20, .66, Math.sin(p.x * .025) * .07, 130, 21, 1070);
  if (p && (ph === 'foam' || ph === 'numb')) ph === 'foam' ? pad(a[0], a[1], '#ffe07a', '#e9b93a', 1) : tool(IM.spatula, 60, 80, a[0] - 20, a[1] - 20, .66, Math.sin(p.x * .025) * .07, 130, 21, 1070);
  if (p && (ph === 'rinse' || ph === 'wipe')) pad(a[0], a[1], '#ffffff', '#cfd6ea', 0);
  if (p && ph === 'flake' && op === 'black') pad(a[0], a[1] - 20, '#ffffff', '#cfd6ea', 0);
  if (ph === 'dig') SB.over(p, a, { tool: (k, ...o) => tool(IM[k], ...o), ring }); if (ph === 'glide') { if (p) tool(IM.therma, 88, 98, a[0], a[1], .60, 0, 176, 14, 826); thermo(); }
  if (p && ph === 'mole') { const q = p.q; if (q && q.st === 1) pad(a[0], a[1], '#ffffff', '#cfd6ea', 0, .62); else { x.strokeStyle = '#ffd63a'; x.lineWidth = 4; x.beginPath(); x.arc(a[0], a[1], 34, 0, 7); x.stroke(); tool(IM.laser, 40, 62, a[0] + 20, a[1] + 24, .56, 0, 168, 22, 1118); } }
  if (p && ph === 'stamp') tool(IM.therma, 88, 98, a[0], a[1], .60, 0, 176, 14, 826);
  if (uvA > 0 && (ph === 'uv' || (uvs.length && ph === 'end'))) { if (ph === 'end') uvA = Math.max(.001, uvA - dt * 3); x.fillStyle = `rgba(30,8,92,${.66 * uvA})`; x.fillRect(0, 0, WW, WH); if (p && ph === 'uv') { x.globalCompositeOperation = 'screen'; const g = x.createRadialGradient(a[0], a[1], 10, a[0], a[1], 250); g.addColorStop(0, 'rgba(150,120,255,.55)'); g.addColorStop(1, 'rgba(90,60,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(a[0], a[1], 250, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; } for (const u of uvs) if (!u.ok) { const q = .75 + .25 * Math.sin(tm * 7 + u.x), g = x.createRadialGradient(u.x, u.y, 2, u.x, u.y, u.r * 1.7); g.addColorStop(0, `rgba(196,255,240,${.95 * uvA * q})`); g.addColorStop(.5, `rgba(90,220,230,${.6 * uvA * q})`); g.addColorStop(1, 'rgba(60,160,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(u.x, u.y, u.r * 1.7, 0, 7); x.fill(); if (u.t > 0) { x.strokeStyle = '#ffd63a'; x.lineWidth = 8; x.beginPath(); x.arc(u.x, u.y, 44, -1.57, -1.57 + u.t / .34 * 6.283); x.stroke(); } } }
  if (p && (ph === 'uv' || ph === 'tone')) { x.strokeStyle = '#ffd63a'; x.lineWidth = 4; x.beginPath(); x.arc(a[0], a[1], ph === 'uv' ? 36 : 56, 0, 7); x.stroke(); tool(IM.laser, 40, 62, a[0] + 26, a[1] + 30, .62, 0, 168, 22, 1118); }
  if (p && ph === 'cool') roller(a[0], a[1]);
  if (p && (ph === 'inj' || ph === 'btx')) { const q = p.q; tool(IM.syr, 24, 20, q ? q.x : a[0], q ? q.y : a[1], .72, 0, 198, -1, 900); }
  if (p && ph === 'mark') { x.save(); x.translate(a[0], a[1]); x.rotate(.78); x.fillStyle = '#1238a8'; x.beginPath(); x.moveTo(0, 0); x.lineTo(30, -13); x.lineTo(30, 13); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(28, -20, 900, 40, 8); x.fill(); x.fillStyle = '#1746c9'; x.fillRect(70, -20, 60, 40); x.restore(); }
  if (p && ph === 'aqua') tool(IM.aqua, 66, 66, a[0], a[1], .66, 0, 208, 22, 780); if (op === 'aqua' && ph === 'aqua') jar();
  if (p && ph === 'ndl') op === 'pico' ? tool(IM.laser, 40, 62, a[0] + 26, a[1] + 30, .62, 0, 168, 22, 1118) : tool(IM.ndl, 91, 104, a[0], a[1], .62, 0, 110, 12, 1080);
  if (p && ph === 'zaps') tool(IM.hair, 113, 115, a[0], a[1], .66, 0, 167, 7, 1140);
  if (p && ph === 'suck') tool(IM.inm, 125, 138, p.q ? p.q.x : a[0], p.q ? p.q.y : a[1], .72, 0, 167, 11, 780);
  if (p && (ph === 'gel' || ph === 'pbrush')) tool(ph === 'gel' ? IM.spatula : IM.brush, ph === 'gel' ? 60 : 50, ph === 'gel' ? 80 : 50, a[0] - 10, a[1] - 10, .66, Math.sin(p.x * .025) * .07, ph === 'gel' ? 130 : 106, ph === 'gel' ? 21 : 5, ph === 'gel' ? 1070 : 806);
  if (p && ph === 'wipe2') pad(a[0], a[1], '#ffffff', '#cfd6ea', 0); if (p && ph === 'spray') bottle(a[0], a[1]);
  if (p && ph === 'vec' && op === 'pot') tool(IM.ndl, 91, 104, a[0], a[1], .62, 0, 110, 12, 1080); else if (p && ph === 'vec') tool(IM.therma, 88, 98, a[0], a[1], .60, 0, 176, 14, 826);
  if (ph === 'led' || ph === 'glow' || ph === 'off') drawLed(dt);
  if (p && ph === 'lines') tool(IM.ulthera, 128, 118, a[0], a[1], .60, 0, 182, 33, 930);
  if (ph === 'exam' || chips.length) lens(p, a, dt);
  if (ph === 'lines' || (ph === 'lift' && op === 'ult')) monitor();
  if (p && p.q && !p.dead && p.q.h > 0 && ZP[ph] && !p.q.st) ring(p.q.x, p.q.y, p.q.h, ...zoneOf(p.q), ph === 'suck' || (ph === 'ndl' && op !== 'pico') ? 76 : 56);
  if (ph === 'thread') { if (p) tool(IM.syr, 24, 20, a[0], a[1], .66, .5, 198, -1, 900); }
  if (gz) gauge();
  J.over(ph, JACT.includes(ph), ph === 'lines' ? 122 : ph === 'glide' ? 62 : 0);
  SC.over(['kit', 'dial', 'done', 'over', 'over1x'].includes(ph));
  hint(fs);
  for (let i = T.length - 1; i >= 0; i--) { const t = T[i]; t.life -= dt * 1.25; if (t.life <= 0) { T.splice(i, 1); continue; } x.globalAlpha = Math.min(1, t.life * 3); const z = t.z * (1 + Math.max(0, t.life - .85) * 2.4) * (.55 / sc) * 1.25; x.font = `900 ${z}px P,sans-serif`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = z * .26; x.strokeStyle = '#12245e'; const y = t.y - (1 - t.life) * 40; x.strokeText(t.s, t.x, y); x.fillStyle = '#ffd63a'; x.fillText(t.s, t.x, y); x.globalAlpha = 1; }
  if (ph === 'done' && split > 4) { x.fillStyle = '#fff7e6'; x.fillRect(split - 3, 0, 6, WH); x.beginPath(); x.arc(split, 760, 30, 0, 7); x.fill(); x.strokeStyle = '#12245e'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(split - 8, 750); x.lineTo(split - 17, 760); x.lineTo(split - 8, 770); x.moveTo(split + 8, 750); x.lineTo(split + 17, 760); x.lineTo(split + 8, 770); x.stroke(); }
}
/* 처음 한 번만 손 모양 길잡이: 아직 손대지 않았을 때 */
let idle = 0;
function hint() {
  if (ptr || !CAN.includes(ph) || ['done', 'dig', 'frost', 'ripe', 'king'].includes(ph)) { idle = 0; return; }
  idle += 1 / 60; if (idle < .5) return; const t = (idle * .62) % 1, e = t < .8 ? t / .8 : 1; let X, Y;
  if (ph === 'shoot') { const s = spots.find((q) => !q.ok); if (!s) return; X = s.x; Y = s.y; x.strokeStyle = '#fff3a8'; x.lineWidth = 6; x.beginPath(); x.arc(X, Y, s.r + 14 + (1 - e) * 34, 0, 7); x.stroke(); }
  else if (ph === 'peel') { X = 430; Y = 1040 - e * 330; x.globalAlpha = .9 * (1 - Math.max(0, t - .7) / .3); x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(430, 1040); x.lineTo(430, Y); x.stroke(); }
  else if (ph === 'brow') { X = 430; X = ty === 'crow' ? wrk[5].x0 : wkx; Y = wky + 120 - e * 160; }
  else if (ph === 'led') { X = 430; Y = 330 + e * 420; }
  else if (ph === 'lines' || ph === 'vec') { const l = dots.find((q) => !q.ok); if (!l) return; const s = dots.filter((q) => q.l === l.l), q = s[Math.min(s.length - 1, e * 11 | 0)]; X = q.x; Y = q.y; }
  else if (ph === 'untape') { const q = patches.find((z) => !z.fly); if (!q) return; X = q.x + e * 130; Y = q.y - e * 90; }
  else if (['exam', 'mole', 'tape', 'stamp', 'inj', 'mark', 'btx', 'ndl', 'suck', 'uv'].includes(ph)) { const q = ph === 'inj' ? bumps.find((z) => !z.ok) : ph === 'mark' ? btp.find((z) => !z.mk) : ph === 'btx' ? btp.find((z) => !z.ok) : ph === 'uv' ? uvs.find((z) => !z.ok) : ph === 'ndl' || ph === 'suck' ? cells.find((z) => !z.ok) : ph === 'exam' ? finds.find((z) => !z.ok) : ph === 'mole' ? moles.find((z) => z.st < 2) : ph === 'tape' ? patches.find((z) => !z.on) : cells.find((z) => !z.ok); if (!q) return; X = q.x; Y = q.y; x.strokeStyle = '#fff3a8'; x.lineWidth = 6; x.beginPath(); x.arc(X, Y, 34 + (1 - e) * 40, 0, 7); x.stroke(); }
  else { let c = [430, view[0] === 'n' ? 900 : ph === 'gel' || ph === 'zaps' || ph === 'wipe2' ? vw.chin - 90 : 700]; if (ph === 'flake') { const f = flakes.find((q) => q.st < 2); if (f) c = [f.x, f.y]; } X = c[0] - 110 + e * 220; Y = c[1] + Math.sin(e * 6.28) * 34; }
  x.globalAlpha = 1 - Math.max(0, t - .8) / .2; x.fillStyle = 'rgba(18,36,94,.28)'; x.beginPath(); x.arc(X + 3, Y + 6, 30, 0, 7); x.fill(); x.fillStyle = 'rgba(255,247,230,.94)'; x.beginPath(); x.arc(X, Y, 28, 0, 7); x.fill(); x.strokeStyle = '#1746c9'; x.lineWidth = 6; x.stroke(); x.globalAlpha = 1;
}

let slow = 0, seen = 0; export const ST = { ms: [] };
export function frame(dt, raw) {
  if (raw < 200) { ST.ms.push(raw); if (ST.ms.length > 600) ST.ms.shift(); seen++; if (raw > 24) slow++; if (seen >= 90) { if (slow > 40 && V.cap > .8) { V.cap = V.cap > 1.2 ? 1.1 : .8; size(); } seen = slow = 0; } }
  camTick(dt); dt = J.time(SB.time(dt)); tickPh(dt); if (!op) return;
  if (dirty) { pack(); G.mask(px); dirty = false; } if (dirtyS) packS();
  G.draw({ w: V.W, h: V.H, ox: ox + oxS + swx, oy: oy + swy, sc, mode: rm === 3 && (ph === 'peel' || ph === 'snap') && fold.lock ? 4 : rm, dry, split, tens: fold.tens, fly: fold.fly, flap: FLAP, poke: [poke.x, poke.y, poke.r, poke.a], fold: [fold.nx, fold.ny, fold.f], tint, col, sag: sagK, kind, wrap });
  drawFx(dt);
}
export const ctx2d = x, canvas = cf;
/* 자동 시험이 읽는 창 */
const jz = () => { const j = J.peek(); return j && j.k && j.k.g === 'charge' ? j.k.p - j.k.a : null; };
export const peek = () => ({ jy: J.peek(), sco: SC.peek(), goal: dl ? dl.g : 0, dbusy: dl ? dl.busy : false, pts: ph === 'inj' ? bumps.filter((q) => !q.ok).map((q) => [q.x, q.y]) : ph === 'mark' ? btp.filter((q) => !q.mk).map((q) => [q.x, q.y]) : ph === 'btx' ? btp.filter((q) => !q.ok).map((q) => [q.x, q.y]) : ph === 'uv' ? uvs.filter((q) => !q.ok).map((q) => [q.x, q.y]) : ph === 'ndl' || ph === 'suck' ? cells.filter((q) => !q.ok).map((q) => [q.x, q.y]) : ph === 'zaps' ? hairs.filter((q) => !q.s).map((q) => [q.x, q.y]) : ph === 'aqua' ? bits.filter((q) => !q.s).map((q) => [q.x, q.y]) : [], aq, op, ph, cov, view, left: flakes.filter((f) => f.st < 2).length, spots: spots.filter((s) => !s.ok).map((s) => [s.x, s.y, s.r]), finds: finds.filter((f) => !f.ok), dig: ph === 'dig' ? SB.peek() : null, th: ph === 'thread' ? (thr.find((q) => !q.ok) || { l: [], u: 0 }).l.slice((thr.find((q) => !q.ok) || { u: 0 }).u) : null, rn, rt, wc: wn.s, ty, sv, gt, zq: ph === 'king' ? jz() ?? -1 : ptr && ptr.q && ptr.q.h ? ptr.q.h - zoneOf(ptr.q)[0] : -1, wz: gz ? gz.v - gz.a : -1, skl: sk, isl: PT5, moles: moles.filter((m) => m.st < 2).map((m) => [m.x, m.y, m.st]), patches: patches.filter((p) => ph === 'tape' ? !p.on : !p.fly).map((p) => [p.x, p.y, p.r]), cells: cells.filter((c) => !c.ok).map((c) => [c.x, c.y]), dots: dots.filter((d) => !d.ok).map((d) => [d.x, d.y, d.l]), sc, ox: ox + swx, oy: oy + swy, sv, reach: REACH, noaim: NOAIM.includes(ph), chin: vw && vw.chin, top: vw && Math.min(...vw.poly.map((q) => q[1])), peel: peelN ? peelDone / peelN : 0, cap: V.cap, ms: ST.ms.slice(), P: P.length });
/* 시험용: 지금 단계를 끝까지 간 걸로 침 */
export const skip = () => { if (ctx && op && ph !== 'over' && ph !== 'done') { J.kill(); finish(); } };
/* 시험용: 일 양 w 만큼 점수를 넣음 */
export const scoreTest = (w) => { for (let i = 0; i < 20; i++) SC.add(430, 700, w / 20, i * 3, false); SC.tick(.01, true, null, null); };
