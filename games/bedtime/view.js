/* 베드타임 디펜스 화면 · 조작 · 소리 (재미 시험판 · 임시 그림) */
import { create, DOLL, PLAY, RULE, KEYS, N, linkOf } from './core.js?v=2';
import { startSfx, SFX, setMuted } from './lib/gamekit/sfx/plinkfx/kit.js?v=9a17c14811';
const Q = new URLSearchParams(location.search), cv = document.getElementById('c'), g = cv.getContext('2d');
const FONT = '"Apple SD Gothic Neo","Noto Sans KR",sans-serif', IM = {}, TAU = Math.PI * 2;
const NAMES = [...KEYS, 'dust', 'shade', 'moon'];
const SPEED = +(Q.get('speed') || 1);
let W = 390, H = 844, SC = 1, bg = null, G = null, S = null, mode = 'title', T = 0, mt = 0, fx = [], drag = null, shake = 0, flash = 0, muted = false, help = null, usedHelp = false, seed = +(Q.get('seed') || 0), cards = [], lastTone = 0, pops = 0, say = null, slotX = {}, hug = 'bear', sad = 0, hurtT = 0;
startSfx({ preload: ['pop', 'plink', 'drop', 'sparkle'], volume: .7 });
const snd = (n, o) => { try { SFX.play(n, o); } catch (e) { /* 소리 없이도 돎 */ } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => 1 - (1 - k) ** 3;

/* 자리 */
const FW = () => Math.min(W, 600), sillY = () => H - 226, topY = 74, LW = () => FW() / 5.25;
const py = (y) => topY + (sillY() - topY) * (.18 * y / 100 + .82 * (y / 100) ** 1.25), ps = (y) => .56 + .44 * (py(y) - topY) / (sillY() - topY);
const lx = (l, y) => W / 2 + (l - 2) * LW() * ps(y);
function lane(l, w, a, b) { g.beginPath(); g.moveTo(lx(l - .5, a), py(a)); g.lineTo(lx(l + w - .5, a), py(a)); g.lineTo(lx(l + w - .5, b), py(b)); g.lineTo(lx(l - .5, b), py(b)); g.closePath(); }

function size() {
  const ih = innerHeight, iw = Math.min(innerWidth, Math.round(ih * .86)), d = Math.min(devicePixelRatio || 1, 2); SC = Math.min(iw / 390, ih / 760); W = iw / SC; H = ih / SC;
  cv.style.width = iw + 'px'; cv.style.marginLeft = (innerWidth - iw) / 2 + 'px'; cv.width = Math.round(iw * d); cv.height = Math.round(ih * d); SC *= d; paintBg();
}
function paintBg() {
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d'); b.scale(SC, SC);
  const y0 = sillY(), q = b.createLinearGradient(0, 0, 0, y0); q.addColorStop(0, '#5d529c'); q.addColorStop(.5, '#8479bd'); q.addColorStop(1, '#a294cf'); b.fillStyle = q; b.fillRect(0, 0, W, y0);
  for (let l = 0; l < N; l++) { b.fillStyle = l % 2 ? 'rgba(255,255,255,.05)' : 'rgba(50,34,110,.07)'; b.beginPath(); b.moveTo(lx(l - .5, 0), py(0)); b.lineTo(lx(l + .5, 0), py(0)); b.lineTo(lx(l + .5, 100), y0); b.lineTo(lx(l - .5, 100), y0); b.fill(); }
  b.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 46; i++) { const x = (i * 137.5) % W, y = (i * 71.3) % (y0 * .7); b.beginPath(); b.arc(x, y, .6 + (i % 3) * .5, 0, TAU); b.fill(); }
  if (IM.room) { const h = H - y0 - 40, s = Math.max(h / 254, W / 1024); b.drawImage(IM.room, W / 2 - 497 * s, y0 + 40, 1024 * s, 254 * s); }
  /* 창턱 */
  const w = b.createLinearGradient(0, y0 - 4, 0, y0 + 46); w.addColorStop(0, '#e3a561'); w.addColorStop(.62, '#c98544'); w.addColorStop(.64, '#935524'); w.addColorStop(1, '#7a431b'); b.fillStyle = w; b.fillRect(0, y0 - 4, W, 50);
  b.fillStyle = 'rgba(255,235,190,.6)'; b.fillRect(0, y0 - 4, W, 2); b.fillStyle = 'rgba(20,8,40,.35)'; b.fillRect(0, y0 + 46, W, 7);
}

/* 작은 그리기 도구 */
function star(x, y, r, c, a = -Math.PI / 2) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * TAU / 10, k = i % 2 ? r * .46 : r; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); } g.closePath(); g.fill(); }
function txt(s, x, y, z, c = '#fff', o = 'rgba(48,28,84,.85)', al = 'center') { g.font = `800 ${z}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (o) { g.lineWidth = z * .24; g.strokeStyle = o; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); }
function rr(x, y, w, h, r, c, st, lw = 2) { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } if (st) { g.strokeStyle = st; g.lineWidth = lw; g.stroke(); } }
function pic(n, x, y, h, o = {}) { const im = IM[n]; if (!im) return; const w = im.width / im.height * h; g.save(); g.translate(x, y); if (o.r) g.rotate(o.r); g.scale((o.fx ? -1 : 1) * (o.sx || 1), o.sy || 1); if (o.a !== undefined) g.globalAlpha *= o.a; g.drawImage(o.im || im, -w / 2, -h, w, h); g.restore(); }
const add = (o) => { o.t = o.t || 0; if (fx.length < 260) fx.push(o); };
function puff(x, y, n, big = 1, col = '#fff7ec') { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 30 + Math.random() * 80; add({ k: 'puff', x, y, vx: Math.cos(a) * v * big, vy: Math.sin(a) * v * big - 30, r: (3 + Math.random() * 6) * big, d: .5 + Math.random() * .35, c: col }); } }

function start() {
  const sd = seed || (Math.random() * 1e9 | 0); G = create(sd, { help }); S = G.S; help = null; fx = []; drag = null; mode = 'play'; mt = 0; pops = 0; say = null; slotX = {}; snd('music-box', { volume: .5 });
}
function ended() {
  mode = S.over; mt = 0; drag = null; fx = []; flash = 0;
  if (S.over === 'win') { snd('level-complete'); usedHelp = false; for (const f of S.foes) puff(lx(f.lane, f.y), py(f.y) - 20, 8); }
  else { snd('lose', { volume: .6 }); hug = Math.random() < .5 ? 'bear' : 'rabbit'; if (!usedHelp) { help = hug; usedHelp = true; } else usedHelp = false; }
}
function events() {
  for (const e of S.ev) {
    if (e.k === 'shot') { const x = lx(e.i, 100), y = sillY() - 36; add({ k: 'shot', x, y, tx: lx(e.f.lane + (e.f.w - 1) / 2, e.y), ty: py(e.y) - 18, d: .16, c: { bear: '#ffcf6b', rabbit: '#fff1a0', robot: '#a8f0ff', dino: '#a6f07a', astro: '#ffc4f2' }[e.d], r: e.d === 'dino' ? 7 : 4 }); if (T - lastTone > .14) { lastTone = T; snd('plink', { volume: .16 }); } }
    else if (e.k === 'pop') { const x = lx(e.f.lane + (e.f.w - 1) / 2, e.f.y), y = py(e.f.y) - 16; puff(x, y, e.f.kind === 'boss' ? 40 : e.f.kind === 'shade' ? 12 : 6, e.f.kind === 'boss' ? 2.6 : ps(e.f.y)); pops++; snd(e.f.kind === 'dust' ? 'pop' : 'squish', { volume: .4 }); }
    else if (e.k === 'play') playFx(e);
    else if (e.k === 'parade') { flash = 1; shake = 9; say = { s: '다 같이 놀자!', t: 0, d: 1.5, z: 38, c: '#ffe27a' }; snd('jackpot'); snd('explosion-big', { volume: .5 }); for (let i = 0; i < 70; i++) add({ k: 'conf', x: W / 2 + (Math.random() - .5) * FW(), y: sillY() - 20, vx: (Math.random() - .5) * 200, vy: -350 - Math.random() * 420, d: 1.3 + Math.random() * .6, c: ['#ffd95e', '#ff8fa3', '#8fe3ff', '#b6f28a', '#fff'][i % 5], r: 3 + Math.random() * 4 }); }
    else if (e.k === 'leak') { shake = 10; hurtT = .9; snd('hurt', { volume: .6 }); add({ k: 'dark', x: lx(e.f.lane, 100), y: sillY() + 10, d: .6 }); }
    else if (e.k === 'fog') snd('ghost-moan', { volume: .28 });
    else if (e.k === 'boss') { say = { s: '커다란 어둠이 와요', t: 0, d: 2, z: 27, c: '#ffd0d6' }; shake = 8; snd('boss-intro'); }
    else if (e.k === 'bossmove') snd('whoosh', { volume: .5 });
    else if (e.k === 'box') { mode = 'box'; mt = 0; snd('chest-open'); }
    else if (e.k === 'move') { snd('drop', { volume: .7 }); }
    else if (e.k === 'join') { const i = S.line.indexOf(e.d); snd(e.lv > 1 ? 'level-up' : 'spring'); puff(lx(i, 100), sillY() - 30, 12, 1, '#ffe49a'); }
    else if (e.k === 'win' || e.k === 'lose') { ended(); }
  }
  S.ev.length = 0;
}
function playFx(e) {
  const P = PLAY[e.p], x = lx(e.i + .5, 100), z = e.big; shake = Math.max(shake, 3 + z * 2.5);
  add({ k: 'name', s: P.name, x, y: sillY() - 122, d: 1.1, z: 18 + z * 3 }); add({ k: 'beam', i: e.i, d: .5, c: { fort: '255,236,190', march: '170,238,255', stomp: '190,245,140', meteor: '255,200,245' }[e.p] });
  if (e.p === 'fort') { snd('thud'); for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) add({ k: 'pillow', x: lx(e.i - .35 + j * .57, 62), y: py(66) - r * 17, d: 2.4, w: r * .06 + j * .03, c: ['#fff3da', '#b9d6f2', '#f6c3c9'][(r + j) % 3] }); }
  if (e.p === 'march') { snd('robot-chatter'); for (let j = 0; j < 6; j++) add({ k: 'march', l: e.i + (j % 2), d: 1.15, w: (j >> 1) * .14 }); }
  if (e.p === 'stomp') { snd('stomp'); snd('land-heavy'); shake += 5; for (let j = 0; j < 3; j++) add({ k: 'ring', x, y: sillY() - 8, d: .65, w: j * .12, w2: LW() * 2.2 }); }
  if (e.p === 'meteor') { snd('firework'); for (let j = 0; j < 9; j++) { const y = 12 + Math.random() * 80; add({ k: 'met', x: lx(e.i - .4 + Math.random() * 1.8, y), y: py(y), d: .5, w: Math.random() * .4 }); } }
}

function drawFx(dt) {
  for (const f of fx) { if (f.w > 0) { f.w -= dt; continue; } f.t += dt; const k = clamp(f.t / f.d, 0, 1); g.save();
    if (f.k === 'puff') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= .93; f.vy *= .93; g.globalAlpha = 1 - k; g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, f.r * (1 + k * .6), 0, TAU); g.fill(); }
    else if (f.k === 'shot') { const x = f.x + (f.tx - f.x) * k, y = f.y + (f.ty - f.y) * k; g.globalAlpha = .35; g.strokeStyle = f.c; g.lineWidth = f.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.x + (x - f.x) * .6, f.y + (y - f.y) * .6); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1; star(x, y, f.r + 3, f.c, T * 12); }
    else if (f.k === 'conf') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 620 * dt; g.globalAlpha = 1 - k * k; star(f.x, f.y, f.r + 2, f.c, T * 6 + f.x); }
    else if (f.k === 'name') { const p = Math.min(1, f.t / .14); g.globalAlpha = k > .7 ? (1 - k) / .3 : 1; g.translate(clamp(f.x, 78, W - 78), f.y - k * 24); g.scale(.6 + .4 * ease(p), .6 + .4 * ease(p)); txt(f.s, 0, 0, f.z, '#fff6cf'); }
    else if (f.k === 'beam') { g.globalAlpha = (1 - k) * .6; g.fillStyle = `rgb(${f.c})`; lane(f.i, 2, 0, 100); g.fill(); }
    else if (f.k === 'pillow') { const p = Math.min(1, f.t / .18), a = k > .85 ? (1 - k) / .15 : 1; g.globalAlpha = a; rr(f.x - 23, f.y - 11 - (1 - ease(p)) * 60, 46, 21, 9, f.c, 'rgba(120,80,60,.55)', 1.5); }
    else if (f.k === 'march') { const y = 98 - k * 96; g.globalAlpha = k > .8 ? (1 - k) / .2 : 1; pic('robot', lx(f.l, y), py(y) - Math.abs(Math.sin(f.t * 16)) * 7, 42 * ps(y), { r: Math.sin(f.t * 16) * .12 }); }
    else if (f.k === 'ring') { g.globalAlpha = 1 - k; g.strokeStyle = '#e9ffc4'; g.lineWidth = 9 * (1 - k) + 1; g.beginPath(); g.ellipse(f.x, f.y - k * 190, f.w2 * (.25 + k * .3), 15 + k * 34, 0, 0, TAU); g.stroke(); }
    else if (f.k === 'met') { const q = Math.min(1, k * 1.9); if (q < 1) { const x = f.x + (1 - q) * 90, y = f.y - (1 - q) * 210; g.globalAlpha = .5; g.strokeStyle = '#ffe9a8'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 26, y - 60); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1; star(x, y, 11, '#fff2a8', T * 14); } else { const p = (k * 1.9 - 1) / .9; g.globalAlpha = 1 - p; star(f.x, f.y, 14 + p * 26, '#fff6c9', 1); } }
    else if (f.k === 'dark') { g.globalAlpha = (1 - k) * .7; g.fillStyle = '#1b1035'; g.beginPath(); g.arc(f.x, f.y, 20 + k * 60, 0, TAU); g.fill(); }
    g.restore(); }
  fx = fx.filter((f) => f.t < f.d);
}

function foe(f) {
  const im = f.kind === 'boss' ? 'shade' : f.kind, s = ps(f.y), x0 = lx(f.lane + (f.w - 1) / 2 + (f.kind === 'boss' ? 0 : ((f.id * 7) % 5 - 2) * .13), f.y); f.vx = f.vx === undefined ? x0 : f.vx + (x0 - f.vx) * .16;
  const h = { dust: 46, shade: 74, moon: 66, boss: 190 }[f.kind] * s, y = py(f.y) + 8, w = Math.sin(T * (f.kind === 'dust' ? 13 : 4) + f.id), fly = f.kind === 'moon' ? 9 + w * 5 : f.kind === 'dust' ? Math.abs(w) * 7 : 0;
  g.fillStyle = 'rgba(40,24,80,.28)'; g.beginPath(); g.ellipse(f.vx, y, h * .42, h * .11, 0, 0, TAU); g.fill();
  const c = g.createRadialGradient(f.vx, y - h * .5 - fly, h * .15, f.vx, y - h * .5 - fly, h * .85); c.addColorStop(0, f.kind === 'boss' ? 'rgba(255,170,190,.6)' : 'rgba(255,244,225,.62)'); c.addColorStop(1, 'rgba(255,244,225,0)'); g.fillStyle = c; g.fillRect(f.vx - h, y - h * 1.5 - fly, h * 2, h * 2);
  const kick = f.hit > 0 ? .1 : 0; pic(im, f.vx, y - fly, h, { r: w * .05, sx: 1 + kick - w * .03, sy: 1 - kick + w * .03 });
  if (f.kind === 'boss') { const bw = 150, by = Math.max(62, y - h - 20); rr(f.vx - bw / 2, by, bw, 11, 6, '#33214f'); rr(f.vx - bw / 2 + 2, by + 2, (bw - 4) * clamp(f.hp / f.max, 0, 1), 7, 4, '#ff8296'); }
  else if (f.kind !== 'dust' && f.hp < f.max) { rr(f.vx - 17, y - h - 10 - fly, 34, 5, 3, '#33214f'); rr(f.vx - 16, y - h - 9 - fly, 32 * clamp(f.hp / f.max, 0, 1), 3, 2, '#ffb0a6'); }
}
/* 아이 표정: 잠이 얕아지면 찡그리고, 이기면 웃음 */
function child(n, a = 1) { const y0 = sillY() + 40, s = Math.max((H - y0) / 254, W / 1024); g.save(); g.globalAlpha = a; g.drawImage(IM[n], W / 2 + (430 - 497) * s, y0 + 90 * s, 130 * s, 100 * s); g.restore(); }
/* 짝이 이어진 끈과 차오르는 별 */
function linkStar(k, x, y, big = 1) {
  const c = S.ch[k] || 0, full = c >= 1, r = (12 + (c > 1 ? (c - 1) * 8 : 0)) * big, b = full ? 1 + Math.sin(T * 9) * .1 : 1;
  if (full) { g.fillStyle = 'rgba(255,232,130,.4)'; g.beginPath(); g.arc(x, y, r * 1.75 * b, 0, TAU); g.fill(); }
  star(x, y, r * b + 2.5, '#5a3570'); star(x, y, r * b, '#b8a3cf'); g.save(); g.beginPath(); const h = r * 2.2 * Math.min(1, c); g.rect(x - r * 2, y + r * 1.1 - h, r * 4, h); g.clip(); star(x, y, r * b, full ? '#ffe04d' : '#ffc766'); g.restore();
}
const face = (d, x, y, r, on = true) => { g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = on ? '#fff1d6' : '#7a6a94'; g.fill(); g.clip(); const im = IM[d]; if (im) { g.globalAlpha = on ? 1 : .35; const [fx0, fy0, fs] = { bear: [.5, .24, .62], rabbit: [.5, .38, .6], robot: [.55, .25, .58], dino: [.68, .22, .58], astro: [.45, .25, .6] }[d]; const s = im.height * fs; g.drawImage(im, im.width * fx0 - s / 2, im.height * fy0 - s / 2, s, s, x - r, y - r, r * 2, r * 2); } g.restore(); };

function orderNow() { if (!drag) return S.line; const L = [...S.line], d = L.splice(drag.from, 1)[0]; L.splice(drag.to, 0, d); return L; }
function dolls() {
  const y = sillY(), L = orderNow();
  for (let i = 0; i < N; i++) { star(lx(i, 100), y + 12, 9, 'rgba(110,60,20,.35)'); }
  for (let i = 0; i < N - 1; i++) { const k = linkOf(L[i], L[i + 1]); if (!k) continue; if ((S.ch[k] || 0) >= 1) { g.fillStyle = `rgba(255,236,150,${.1 + .05 * Math.sin(T * 6)})`; lane(i, 2, 20, 100); g.fill(); }
    g.strokeStyle = drag ? '#ffe98a' : 'rgba(255,220,130,.85)'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(lx(i, 100) + 12, y - 20); g.quadraticCurveTo(lx(i + .5, 100), y - 4, lx(i + 1, 100) - 12, y - 20); g.stroke(); }
  L.forEach((d, i) => { if (!d) return; const me = drag && S.line[drag.from] === d, x0 = me ? drag.x : lx(i, 100), v = slotX[d] = slotX[d] === undefined ? x0 : slotX[d] + (x0 - slotX[d]) * (me ? .6 : .26), lv = S.lv[d];
    const hop = Math.abs(v - x0) > 6 && !me ? 16 : 0, party = flash > .1 ? Math.abs(Math.sin(T * 14 + i)) * 26 : 0, h = (LW() > 90 ? 82 : 66) + lv * 5, b = Math.sin(T * 3.2 + i * 1.3) * .025, lift = me ? 30 : 0;
    g.fillStyle = 'rgba(60,25,10,.3)'; g.beginPath(); g.ellipse(v, y + 9, 25, 6, 0, 0, TAU); g.fill();
    pic(d, v, y + 11 - hop - party - lift, h, { sx: 1 - b, sy: 1 + b, r: me ? Math.sin(T * 10) * .06 : 0 });
    for (let s = 0; s < lv; s++) star(v + (s - (lv - 1) / 2) * 13, y + 19, 6, '#ffe27a'); });
  for (let i = 0; i < N - 1; i++) { const k = linkOf(L[i], L[i + 1]); if (k) linkStar(k, lx(i + .5, 100), y - 74); }
}
/* 놀이 넷: 누구와 누구가 짝인지 + 이번에 해 본 놀이 → 넷 다 켜지면 잔치 */
function lamps() {
  const w = Math.min(92, (W - 20) / 4), x0 = W / 2 - w * 2, y = sillY() + 64, n = Object.keys(S.lit).length;
  Object.keys(PLAY).forEach((k, i) => { const x = x0 + w * i + w / 2, lit = S.lit[k], [a, b] = PLAY[k].pair, have = S.lv[a] && S.lv[b], want = !lit && have && n >= 2;
    rr(x - w / 2 + 3, y - 17, w - 6, 34, 17, lit ? '#ffd65c' : 'rgba(52,32,86,.86)', want ? `rgba(255,226,122,${.6 + .4 * Math.sin(T * 7)})` : lit ? '#fff3c0' : 'rgba(255,255,255,.22)', want ? 3 : 2);
    face(a, x - 25, y, 13, !!S.lv[a]); face(b, x + 1, y, 13, !!S.lv[b]); if (lit) star(x + 27, y, 11, '#fff'); else linkStar(k, x + 27, y, .72); });
}
function hud() {
  const bw = 148, x = W - bw - 14, y = 22; rr(x - 26, y - 5, bw + 34, 34, 17, 'rgba(45,28,82,.8)', 'rgba(255,240,200,.5)');
  g.fillStyle = '#ffe9a3'; g.beginPath(); g.arc(x - 8, y + 12, 11, 0, TAU); g.fill(); g.fillStyle = '#463070'; g.beginPath(); g.arc(x - 3, y + 8, 9, 0, TAU); g.fill();
  const cw = (bw - 14) / S.max; for (let i = 0; i < S.max; i++) rr(x + 10 + i * cw, y + 5, cw - 2, 14, 3, i < S.sleep ? (S.sleep < 5 ? '#ff9aa2' : '#9fd0ff') : 'rgba(255,255,255,.14)');
  const p = clamp(S.t / RULE.bossAt, 0, 1), pw = Math.min(118, W - bw - 90); rr(14, y + 5, pw, 13, 7, 'rgba(45,28,82,.8)'); rr(16, y + 7, (pw - 4) * p, 9, 5, '#ffcf7a'); g.fillStyle = '#fff1c4'; g.beginPath(); g.arc(14 + pw, y + 11, 9 + (p >= 1 ? Math.sin(T * 5) : 0), 0, TAU); g.fill(); g.fillStyle = '#392257'; g.beginPath(); g.arc(11 + pw, y + 10, 2, 0, TAU); g.arc(17 + pw, y + 10, 2, 0, TAU); g.fill();
}
function fogs() { for (const f of S.fog) { const left = f.at - S.t, a = clamp((RULE.fogLead - left) / .7, 0, 1); g.save(); g.globalAlpha = a; const q = g.createLinearGradient(0, topY, 0, py(66)); q.addColorStop(0, 'rgba(36,18,72,.92)'); q.addColorStop(1, 'rgba(36,18,72,0)'); g.fillStyle = q; lane(f.l, f.w, 0, 66); g.fill();
  const n = Math.min(8, f.q.length); for (let i = 0; i < n; i++) { const x = lx(f.l - .3 + ((i * .37) % 1) * (f.w - .4), 3) , y = topY + 6 + (i * 17) % 58 + Math.sin(T * 5 + i) * 3; if (Math.sin(T * 2.3 + i * 2) > -.86) { g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(x - 5, y, 3.4, 2.2, .4, 0, TAU); g.ellipse(x + 5, y, 3.4, 2.2, -.4, 0, TAU); g.fill(); } }
  const by = py(24) + Math.sin(T * 8) * 5; g.fillStyle = '#ffdf7e'; for (const o of [0, 14]) { const cx = lx(f.l + (f.w - 1) / 2, 24); g.beginPath(); g.moveTo(cx - 13, by + o); g.lineTo(cx + 13, by + o); g.lineTo(cx, by + o + 11); g.fill(); } g.restore(); } }
function hand() { /* 처음 한 번: 어디로 끌면 되는지 손가락으로 */
  if (S.moves || drag || !S.fog.length && !S.foes.length) return; const f = S.fog[0] || S.foes[0], to = f.l ?? f.lane; if (S.line[to] || S.t > 22) return; let a = 1, best = 9; S.line.forEach((d, i) => { if (d && Math.abs(i - to) < best) { best = Math.abs(i - to); a = i; } });
  const k = (T % 1.5) / 1.5, e = ease(clamp(k * 1.5, 0, 1)), x = lx(a, 100) + (lx(to, 100) - lx(a, 100)) * e, y = sillY() - 4; g.save(); g.globalAlpha = k > .85 ? (1 - k) / .15 : 1; g.strokeStyle = 'rgba(255,240,170,.8)'; g.lineWidth = 6; g.setLineDash([2, 12]); g.lineCap = 'round'; g.beginPath(); g.moveTo(lx(a, 100), y); g.lineTo(lx(to, 100), y); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff'; g.strokeStyle = '#4a2d6e'; g.lineWidth = 3; g.beginPath(); g.roundRect(x - 7, y - 4, 14, 34, 7); g.fill(); g.stroke(); g.beginPath(); g.roundRect(x - 14, y + 16, 31, 27, 11); g.fill(); g.stroke(); g.restore(); }
function boxUI() {
  const k = ease(clamp(mt / .25, 0, 1)); g.fillStyle = `rgba(28,14,58,${.62 * k})`; g.fillRect(0, 0, W, H); cards = [];
  const cw = Math.min(118, (W - 30) / 3), ch = 212, y = H * .4 - ch / 2; txt('누구랑 놀까?', W / 2, y - 34, 25, '#fff3cf');
  S.box.forEach((d, i) => { const x = W / 2 + (i - (S.box.length - 1) / 2) * (cw + 6), lv = S.lv[d] || 0, q = ease(clamp((mt - i * .06) / .28, 0, 1)), yy = y + (1 - q) * 80; g.save(); g.globalAlpha = q;
    rr(x - cw / 2, yy, cw, ch, 16, '#fff1d8', lv ? '#d8a25a' : '#ff9f6e', 4); if (!lv) { rr(x - 33, yy - 12, 66, 24, 12, '#ff8a63'); txt('새 친구', x, yy, 13, '#fff', null); }
    pic(d, x, yy + 102, 78); txt(DOLL[d].name, x, yy + 118, 17, '#5b3a24', null); for (let s = 0; s < 3; s++) star(x + (s - 1) * 19, yy + 141, s === lv ? 9 + Math.sin(T * 7) * 1.5 : 7.5, s < lv ? '#e8a93a' : s === lv ? '#ff8a4a' : '#dcc6a4');
    const ps2 = Object.keys(PLAY).filter((p) => PLAY[p].pair.includes(d)); const n = Math.min(3, ps2.length); if (d !== 'rabbit' || n) ps2.slice(0, 3).forEach((p, j) => { const o = PLAY[p].pair.find((v) => v !== d), xx = x + (j - (n - 1) / 2) * 33; face(o, xx, yy + 180, 14, !!S.lv[o]); }); if (!n) txt('-', x, yy + 180, 14, '#a58a6a', null); else { g.strokeStyle = '#d9b98c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - cw * .36, yy + 158); g.lineTo(x + cw * .36, yy + 158); g.stroke(); }
    g.restore(); cards.push({ d, x: x - cw / 2, y, w: cw, h: ch }); });
}
const btn = { x: 0, y: 0, w: 220, h: 62 };
function button(s, y, k = 1) { btn.x = W / 2 - 110; btn.y = y; const b = 1 + Math.sin(T * 4) * .02; g.save(); g.globalAlpha = k; g.translate(W / 2, y + 31); g.scale(b, b); rr(-110, -31, 220, 62, 31, '#ffb84d', '#fff2cf', 4); txt(s, 0, 1, 24, '#5a3212', null); g.restore(); }
function endUI() {
  const k = ease(clamp(mt / .8, 0, 1)), win = mode === 'win'; child(win ? 'smile' : 'frown', k);
  if (win) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, `rgba(255,214,130,${.85 * k})`); q.addColorStop(.7, `rgba(255,232,180,${.5 * k})`); q.addColorStop(1, `rgba(255,240,200,${.2 * k})`); g.fillStyle = q; g.fillRect(0, 0, W, H); g.save(); g.globalAlpha = .3 * k; g.fillStyle = '#fff8dc'; for (let i = 0; i < 7; i++) { g.beginPath(); const a = -.9 + i * .3 + Math.sin(T * .3) * .05; g.moveTo(W / 2, 90); g.lineTo(W / 2 + Math.sin(a) * 900, 90 + Math.cos(a) * 900); g.lineTo(W / 2 + Math.sin(a + .12) * 900, 90 + Math.cos(a + .12) * 900); g.fill(); } g.restore(); }
  else { g.fillStyle = `rgba(30,18,64,${.72 * k})`; g.fillRect(0, 0, W, sillY() + 40); }
  dolls(); const cy = sillY() + 118; if (!win) { pic(hug, W / 2 + 12, H + 8, 84, { r: -.25 + Math.sin(T * 2) * .04, a: k }); }
  if (win) for (let i = 0; i < 3; i++) { const q = (T * .5 + i / 3) % 1; g.globalAlpha = (1 - q) * k; star(W / 2 + 50 + Math.sin(T * 2 + i * 2) * 14 + i * 9, cy - q * 60, 8, '#ff9fb0'); g.globalAlpha = 1; }
  g.save(); g.globalAlpha = k; txt(win ? '좋은 꿈 꿨어요' : '뒤척뒤척…', W / 2, H * .24, 38, win ? '#7a4316' : '#ffe9c9', win ? '#fff6dc' : undefined);
  if (win) { for (let i = 0; i < 3; i++) star(W / 2 + (i - 1) * 56, H * .335, i < (S.sleep >= 9 ? 3 : S.sleep >= 4 ? 2 : 1) ? 25 : 20, i < (S.sleep >= 9 ? 3 : S.sleep >= 4 ? 2 : 1) ? '#ffa52e' : 'rgba(150,100,50,.3)'); }
  else if (help) txt(`꼭 안긴 ${DOLL[hug].name}${hug === 'bear' ? '이' : '가'} 힘을 내요`, W / 2, H * .32, 20, '#ffe27a');
  txt(`악몽 ${pops} · 놀이 ${S.plays} · 잔치 ${S.parades}`, W / 2, H * .42, 18, win ? '#7a4316' : '#fff', win ? '#fff6dc' : undefined); g.restore(); if (mt > .7) button('한 밤 더', H * .5, clamp((mt - .7) * 4, 0, 1));
}
function title() {
  const k = Math.sin(T * 1.6); g.fillStyle = 'rgba(38,22,78,.35)'; g.fillRect(0, 0, W, sillY() - 4); txt('베드타임 디펜스', W / 2, H * .2, 42, '#fff0c4'); txt('잘 자. 우리가 지켜줄게.', W / 2, H * .2 + 46, 19, '#ffe0ea');
  KEYS.forEach((d, i) => pic(d, lx(i, 100), sillY() + 11, 70, { sy: 1 + k * .015, sx: 1 - k * .015 })); button('잘 자', H * .47);
}

let prev = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = clamp((now - prev) / 1000 || 0, 0, .05); prev = now; T += dt; mt += dt; advance(dt);
}
function advance(dt) {
  if (mode === 'play') { acc += dt * (drag ? .45 : 1) * SPEED; while (acc >= 1 / 60 && mode === 'play') { acc -= 1 / 60; G.step(1 / 60); events(); } }
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0); g.setTransform(SC, 0, 0, SC, 0, 0); shake *= .86; if (shake > .3 && mode === 'play') g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  if (mode === 'title') { title(); mute(); return; }
  if (mode === 'win' || mode === 'lose') { endUI(); drawFx(dt); mute(); return; }
  sad += ((S.sleep < 5 || hurtT > 0 ? 1 : 0) - sad) * .12; hurtT -= dt; if (sad > .02) child('frown', sad); fogs(); for (const f of [...S.foes].sort((a, b) => a.y - b.y)) foe(f); dolls(); drawFx(dt); lamps(); hud(); hand();
  if (flash > 0) { g.fillStyle = `rgba(255,236,160,${flash * .55})`; g.fillRect(0, 0, W, sillY()); flash = Math.max(0, flash - dt * .9); }
  if (say) { say.t += dt; const k = say.t / say.d; if (k >= 1) say = null; else { const p = ease(clamp(say.t / .2, 0, 1)); g.save(); g.globalAlpha = k > .75 ? (1 - k) * 4 : 1; g.translate(W / 2, H * .34); g.scale(.5 + .5 * p, .5 + .5 * p); txt(say.s, 0, 0, say.z, say.c); g.restore(); } }
  if (mode === 'box') boxUI(); mute();
}
function mute() { const x = 26, y = H - 24; g.save(); g.globalAlpha = .75; g.fillStyle = '#3a2560'; g.beginPath(); g.arc(x, y, 16, 0, TAU); g.fill(); g.fillStyle = '#fff1d0'; g.fillRect(x - 8, y - 3, 5, 6); g.beginPath(); g.moveTo(x - 4, y - 3); g.lineTo(x + 2, y - 8); g.lineTo(x + 2, y + 8); g.lineTo(x - 4, y + 3); g.fill(); g.strokeStyle = '#fff1d0'; g.lineWidth = 2; g.beginPath(); if (muted) { g.moveTo(x + 5, y - 4); g.lineTo(x + 11, y + 4); g.moveTo(x + 11, y - 4); g.lineTo(x + 5, y + 4); } else g.arc(x + 3, y, 6, -.9, .9); g.stroke(); g.restore(); }

/* 손가락 */
const P = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
const slotAt = (x) => clamp(Math.round((x - W / 2) / LW() + 2), 0, N - 1), inR = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
cv.addEventListener('pointerdown', (e) => { e.preventDefault(); const [x, y] = P(e);
  if (Math.hypot(x - 26, y - H + 24) < 24) { muted = !muted; setMuted(muted); return; }
  if (mode === 'title') { if (inR(x, y, btn)) start(); return; }
  if (mode === 'win' || mode === 'lose') { if (mt > .8 && inR(x, y, btn)) start(); return; }
  if (mode === 'box') { if (mt < .3) return; const c = cards.find((q) => inR(x, y, q)); if (c && G.choose(c.d)) { mode = 'play'; events(); } return; }
  if (drag || y < sillY() - 95 || y > sillY() + 45) return; let i = slotAt(x); if (!S.line[i]) { const c = [i - 1, i + 1].find((j) => S.line[j] && Math.abs(lx(j, 100) - x) < LW() * .8); if (c === undefined) return; i = c; }
  drag = { id: e.pointerId, from: i, to: i, x }; try { cv.setPointerCapture(e.pointerId); } catch (q) { /* 시험용 가짜 손가락 */ } snd('drag-start', { volume: .5 }); });
cv.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; const [x] = P(e); drag.x = x; const t = slotAt(x); if (t !== drag.to) { drag.to = t; snd('tick', { volume: .4 }); } });
const up = (e) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (mode === 'play' && e.type === 'pointerup') { G.move(d.from, d.to); events(); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
addEventListener('resize', size); document.addEventListener('visibilitychange', () => { prev = performance.now(); });

/* 그림: 끊기면 세 번까지 다시 받음 */
const load = (n, f, left = 3) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IM[n] = i; ok(); }; i.onerror = () => left ? setTimeout(() => load(n, f, left - 1).then(ok, no), 300) : no(new Error(f)); i.src = './img/' + f + (left < 3 ? '?r=' + left : ''); });
await Promise.all([...NAMES.map((n) => load(n, n + '.png')), load('room', 'room.jpg'), load('smile', 'smile.jpg'), load('frown', 'frown.jpg')]);
size(); requestAnimationFrame((t) => { prev = t; frame(t); });
/* 시험 도구용 손잡이 */
window.__bt = { get S() { return S; }, get G() { return G; }, get mode() { return mode; }, get cards() { return cards; }, get btn() { return btn; }, get view() { const r = cv.getBoundingClientRect(); return { W, H, k: r.width / W, ox: r.left }; }, slot: (i) => [lx(i, 100), sillY() - 20] };
