/* 마주 앉아 하는 일: 원장 상담 · 실장 추천과 결제 · 처방 · 홈케어와 예약
   run(단계, 상황) → 다 하면 c.end(문구). 틀려도 벌은 없고 다시 고름, 한 번에 맞히면 만족도가 오름 */
import { $, R, quirkTag } from './ops.js?v=a9151aa07b';
import * as S from './sfx.js?v=a9151aa07b';
import { EQ, OP, MED, HOW, TYPE, COS, WANT, QNA, QUIRK, VIEW, askOf } from './data.js?v=a9151aa07b';
import { svg } from './icons.js?v=a9151aa07b';
import { cinfo, pips, SEV } from './cases.js?v=a9151aa07b';

let cur = null, tk = 0; const Z = (ms) => new Promise((r) => setTimeout(r, ms)), pickN = (a, n) => a.slice().sort(() => Math.random() - .5).slice(0, n), won = (n) => Math.round(n).toLocaleString('ko-KR');
export const live = () => !!cur;
export const prop = (i) => `<i class="pr" style="background-position:${i % 4 / 3 * 100}% ${(i / 4 | 0) / 2 * 100}%"></i>`;
const say = (t) => { const b = $('bb'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }, bar = (v) => { $('bi').style.transform = `scaleX(${v})`; }, head = (t) => { $('st').textContent = t; };
export const hearts = (n) => Array.from({ length: 5 }, (_, i) => `<i class="${i < Math.floor(n) ? 'on' : i < n ? 'hf' : ''}">${svg('heart')}</i>`).join('');
function good(n = .5) { const v = cur.v; v.sat = Math.min(5, (v.sat || 3) + n); $('ht').innerHTML = hearts(v.sat); $('ht').classList.remove('up'); void $('ht').offsetWidth; $('ht').classList.add('up'); S.ding(2 + (v.sat | 0)); S.buzz(12); }
/* 아래 판: 누가 말하는지 · 무엇을 묻는지 · 고르는 칸 */
function board(who, q, html, cls = '') { $('dw').src = who + '.webp'; $('dq').innerHTML = q; const c = $('dc'); c.className = cls; c.innerHTML = html; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); return c; }
/* 고르기: 맞을 때까지. 돌려주는 값은 [고른 번호, 몇 번째 만에] */
const choose = (c, ok, wrong) => new Promise((res) => { let n = 0; const my = tk; for (const b of c.querySelectorAll('button[data-i]')) { if (ok(+b.dataset.i)) b.dataset.b = 'tap'; b.onclick = () => { if (my !== tk || b.disabled) return; n++; const i = +b.dataset.i; if (ok(i)) { b.classList.add('ok'); S.tick(); for (const q of c.querySelectorAll('button')) q.disabled = true; res([i, n]); } else { b.classList.add('no'); b.disabled = true; S.stick(0); wrong(i); } }; } });

export async function run(name, c) {
  const my = ++tk; cur = { name, ...c }; const { v, p } = c; v.sat = v.sat || 3; S.wake(); S.hush(); if (window.__sim) return;
  $('done').hidden = true; $('hud').hidden = false; $('desk').hidden = false; $('df').style.backgroundImage = `url(${p.id}.jpg)`; $('name').textContent = p.n; quirkTag(QUIRK[p.id]?.n); $('ht').innerHTML = hearts(v.sat); bar(0); c.start && c.start();
  await ({ talk, sell, rx, out })[name](v, p, () => my === tk); if (my !== tk) return; const end = cur.end; finish(); end(MSG[name]);
}
const MSG = { talk: '치료 계획이 섰어요', sell: '결제까지 끝났어요', rx: '약을 챙겨 드렸어요', out: '' };
function finish() { cur = null; tk++; $('desk').hidden = true; $('hud').hidden = true; }
export const stop = () => { cur = null; tk++; $('desk').hidden = true; };
/* 직원이 대신할 때 · 시험에서 건너뛸 때: 무난하게 정함 */
export function auto(name, v) {
  if (name === 'sell') { const w = v.want ?? 0; v.pk = Math.random() < .6 ? w : Math.max(0, w - 1); }
  if (name === 'out' && !v.bought) { v.bought = Math.random() < .7 ? [need(v)[0]] : []; v.book = 1; }
}
export const skip = () => { if (!cur) return; auto(cur.name, cur.v); const e = cur.end, n = cur.name; finish(); e(MSG[n]); };
const main = (v) => v.cs[v.cs.length - 1];

/* ── 원장 상담: 진찰 결과에 맞는 시술 → 손님 질문에 답 ── */
async function talk(v, p, on) {
  const k = main(v), others = pickN(Object.keys(EQ).filter((q) => q !== k && !(q === 'inm' && k === 'ult') && !(q === 'ult' && k === 'inm') && !(q === 'therma' && k === 'ult') && !(q === 'ult' && k === 'therma') && !(q === 'spot' && k === 'pico') && !(q === 'pico' && k === 'spot') && !(q === 'black' && k === 'aqua') && !(q === 'aqua' && ['black', 'carbon', 'peel'].includes(k)) && !(q === 'carbon' && ['black', 'aqua'].includes(k)) && !(q === 'black' && k === 'carbon') && !(q === 'peel' && ['aqua', 'rej'].includes(k)) && !(q === 'rej' && k === 'peel')), 2), ops = pickN([k, ...others], 3);
  head('진단하기'); say(askOf(p, k, v)); let c = board('docp', `진찰 결과 <em>${v.cs.map((q) => { const o = cinfo(v, q); return `${o.n}</em>${pips(o.s)}`; }).join(' <em>')} <span class="ty">${TYPE[v.skin || 'dry'].n}</span>`, ops.map((q, i) => `<button class="cd" data-i="${i}"><i class="th" style="background-image:url(${EQ[q].im}.webp)"></i><b>${OP[q].n}</b><small>${EQ[q].d}</small></button>`).join(''), 'c3');
  let [, n] = await choose(c, (i) => ops[i] === k, () => say(['음… 그건 제 고민이랑 다른데요?', '그건 다른 데 하는 거 아니에요?'][Math.random() * 2 | 0])); if (!on()) return; n === 1 ? good() : S.ding(1); bar(.5); say('오, 그거면 될까요?'); await Z(850); if (!on()) return;
  const q = pickN(QNA(k), 1)[0], a = Math.random() < .5 ? [q[1], q[2]] : [q[2], q[1]]; head('질문에 답하기'); say(q[0]); c = board('docp', '뭐라고 답할까요?', a.map((t, i) => `<button class="ln" data-i="${i}">${t}</button>`).join(''), 'c1');
  [, n] = await choose(c, (i) => a[i] === q[1], () => say('에이, 선생님~ 농담도.')); if (!on()) return; n === 1 ? good() : S.ding(1); bar(1); say('마음이 놓이네요.'); await Z(900);
}

/* ── 실장: 세 가지 구성 → 동의서 → 카드 ── */
async function sell(v, p, on) {
  const pk = cur.packs, w = v.want, wl = [1, 2, 3][w]; head('시술 추천하기'); say(WANT[w][v.id % 3]);
  let c = board('mana', `<span class="wl">지갑 ${'<i class="coin"></i>'.repeat(wl)}</span> 손님에게 맞는 구성은?`, pk.map((q, i) => `<button class="pk" data-i="${i}"><b>${['가볍게', '추천', '프리미엄'][i]}</b><span class="ics">${q.items.map((o) => `<i title="${OP[o].n}">${svg(OP[o].ic)}</i>`).join('')}</span><small>${q.items.map((o) => OP[o].n).join(' + ')}</small><strong><i class="coin"></i>${won(q.price)}</strong></button>`).join(''), 'c1');
  const [i, n] = await choose(c, (j) => j <= w, () => say(['음… 오늘은 좀 부담돼요.', '그렇게까지는 괜찮아요.'][Math.random() * 2 | 0])); if (!on()) return; v.pk = i; if (i === w && n === 1) good(); say(i === w ? '딱 제가 찾던 거예요!' : '네, 오늘은 그걸로 할게요.'); bar(.34); await Z(850); if (!on()) return;
  /* 동의서 */
  head('동의서에 서명받기'); say('어디에 쓰면 돼요?'); c = board('mana', '손가락으로 서명해 주세요', `<div class="doc"><p><b>시술 동의서</b><span>${v.cs.map((q) => OP[q].n).join(' · ')}</span></p><ul><li>며칠 붉거나 부을 수 있어요</li><li>볕을 피하고 선크림을 발라요</li></ul><canvas id="sg" data-b="sign"></canvas></div>`, 'c1'); await sign(); if (!on()) return; bar(.67); S.stick(0); S.ding(3); say('이름 예쁘게 써졌죠?'); await Z(650); if (!on()) return;
  /* 결제 */
  const total = pk[v.pk].price; head('카드로 결제하기'); say('일시불이요!'); c = board('mana', '카드를 아래로 쭉 긁어 주세요', `<div class="pos"><div class="slot"></div><div class="tm"><div class="lcd"><small>받을 돈</small><b>${won(total)}</b></div><div class="kp">${'<i></i>'.repeat(9)}</div><div class="rcp"><b>영수증</b>${pk[v.pk].items.map((o) => `<span>${OP[o].n}</span>`).join('')}<strong>${won(total)}</strong></div></div><div id="cdx" data-b="swipe">${prop(10)}</div></div>`, 'c1'); await swipe(); if (!on()) return;
  c.querySelector('.lcd').innerHTML = '<small>승인 완료</small><b>감사합니다</b>'; c.querySelector('.rcp').classList.add('on'); S.coin(); S.buzz([20, 30, 40]); cur.paid && cur.paid(total); bar(1); say('시원하게 긁혔네요.'); await Z(1300);
}
const sign = () => new Promise((res) => {
  const c = $('sg'), r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); c.width = r.width * k; c.height = r.height * k; const g = c.getContext('2d'); g.scale(k, k); g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#12245e'; let a = null, len = 0;
  const at = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }; c.onpointerdown = (e) => { try { c.setPointerCapture(e.pointerId); } catch (_) { /* 흉내 조작 */ } a = at(e); }; c.onpointermove = (e) => { if (!a) return; const b = at(e); len += Math.hypot(b[0] - a[0], b[1] - a[1]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); a = b; if (Math.random() < .3) S.loop('brush', .05, 2400); };
  c.onpointerup = c.onpointercancel = () => { a = null; S.loop('brush', 0); if (len > 110) { c.onpointerdown = c.onpointermove = c.onpointerup = null; res(); } };
});
const swipe = () => new Promise((res) => {
  const e = $('cdx'); let y0 = 0, y = 0, ok = false, id = null; const max = () => e.parentElement.clientHeight - e.offsetHeight * .55; const put = () => { e.style.transform = `translateY(${y}px)`; };
  e.onpointerdown = (q) => { id = q.pointerId; try { e.setPointerCapture(id); } catch (_) { /* 흉내 조작 */ } y0 = q.clientY - y; e.style.transition = 'none'; e.classList.add('go'); }; e.onpointermove = (q) => { if (id === null || ok) return; y = Math.max(0, Math.min(max(), q.clientY - y0)); put(); if (Math.random() < .4) S.tear(.3, .2); if (y >= max() * .82) { ok = true; e.onpointermove = null; e.style.transition = 'transform .25s, opacity .25s'; y = max() + 40; put(); e.style.opacity = 0; delete e.dataset.b; S.snap(); res(); } };
  e.onpointerup = e.onpointercancel = () => { id = null; if (!ok) { e.style.transition = 'transform .25s'; y = 0; put(); e.classList.remove('go'); } };
});

/* ── 처방: 원장이 시술 자리를 살펴보고 → 처방전을 직접 쓰고 → 며칠 쓸지 정하고 → 도장 찍어 건넴 ── */
const DAY = [0, 3, 5, 7];
async function rx(v, p, on) {
  const k = main(v), sy = [...new Set(v.cs.flatMap((q) => EQ[q].sy))].slice(-2), q = cinfo(v, k), found = []; head('시술한 자리 살펴보기'); say('저 괜찮은 거예요?');
  const w = VIEW[p.id], ey = w.eyes[0][1], cy = ey + (w.chin - ey) * .42, at = [[w.eyes[0][0] - 6, cy], [w.eyes[1][0] + 6, cy - 14]];
  let c = board('docp', '돋보기로 하나씩 확인', `<div class="look"><div class="fcx" style="background-image:url(${p.id}.jpg)"></div>${sy.map((s, i) => `<button class="lk2 ${s}" data-b="tap" data-s="${s}" style="left:0;top:0" aria-label="${MED[s].t}"></button>`).join('')}<div class="chart"><b>진료 기록</b>${sy.map(() => '<span></span>').join('')}</div></div>`, 'c1');
  /* 그림이 놓인 크기에 맞춰 실제 볼 자리에 점을 얹음(css: 너비 132% · 세로 46%) */
  { const f = c.querySelector('.fcx'), W = f.offsetWidth, H = f.offsetHeight, iw = W * 1.32, ih = iw * 1536 / 864; c.querySelectorAll('.lk2').forEach((b, i) => { b.style.left = Math.max(34, Math.min(W - 34, at[i][0] / 864 * iw + (W - iw) / 2)) + 'px'; b.style.top = Math.max(34, Math.min(H - 34, at[i][1] / 1536 * ih + (H - ih) * .46)) + 'px'; }); }
  await new Promise((res) => { for (const b of c.querySelectorAll('.lk2')) b.onclick = () => { if (b.disabled) return; b.disabled = true; b.classList.add('ok'); const s = b.dataset.s, r = c.querySelectorAll('.chart span')[found.length]; r.textContent = MED[s].t; r.classList.add('on'); found.push(s); S.ding(found.length); S.buzz(10); say({ swell: '조금 부은 거죠?', red: '빨개진 거 맞죠?', wound: '살짝 따끔해요.', heat: '아직 후끈해요.' }[s]); bar(found.length * .15); if (found.length === sy.length) res(); }; });
  await Z(800); if (!on()) return;
  /* 쓰기: 펜으로 그으면 글씨가 따라 나옴 */
  head('처방전 쓰기'); say('…뭐라고 쓰시는 거예요?'); c = board('docp', '줄 위로 펜을 그어 쓰기', `<div class="doc rxp"><p><b>처방전</b><span>${p.n} 님</span></p>${sy.map((s, i) => `<div class="wr" data-r="${i}"><small>${MED[s].t}</small><span><b>${MED[s].n}</b>${HOW[s]}</span></div>`).join('')}<div class="dy" hidden></div><i class="seal">내 피부과<br>확인</i></div>`, 'c1');
  const rows = c.querySelectorAll('.wr'); for (let i = 0; i < rows.length; i++) { rows[i].classList.add('now'); await write(rows[i]); if (!on()) return; rows[i].classList.remove('now'); S.ding(i + 1); S.buzz(8); bar(.3 + (i + 1) * .15); }
  /* 며칠: 심한 만큼 길게 */
  await Z(250); if (!on()) return; head('며칠 쓸지 정하기'); say('얼마나 써야 해요?'); $('dq').innerHTML = `<em>${q.n}</em> ${SEV[q.s]} ${pips(q.s)}`; const d = c.querySelector('.dy'); d.hidden = false; d.innerHTML = [1, 2, 3].map((i) => `<button data-i="${i}">${DAY[i]}일</button>`).join('');
  const [, n] = await choose(d, (i) => i === q.s, (i) => { $('dq').textContent = i < q.s ? '이 정도면 더 오래 써야겠다' : '그렇게까지 오래는 아니다'; }); if (!on()) return; n === 1 ? good() : S.ding(1); bar(.78); await Z(450); if (!on()) return;
  head('도장 찍기'); $('dq').textContent = '확인하고 도장을 꾹'; const x = c.querySelector('.rxp'); d.outerHTML = `<div class="dy2">${DAY[q.s]}일치</div>`; x.insertAdjacentHTML('beforeend', `<button class="stb" data-i="0" aria-label="도장">${prop(9)}</button>`); await choose(x, () => true, () => {}); if (!on()) return; x.classList.add('hit'); await Z(170); S.thum(0, 0); S.buzz(40); bar(.9); await Z(750); if (!on()) return;
  head('설명하고 건네기'); say('네, 선생님!'); c = board('docp', `“${{ wound: '만지지 말고 얇게만 바르세요', swell: '이틀이면 가라앉아요', red: '뜨거운 물은 피하세요', heat: '오늘은 시원하게 지내세요' }[sy[0]]}”`, `<button class="bye" data-i="0"><span class="bg">${prop(2)}${sy.map((s) => prop(MED[s].i)).join('')}</span><b>약 건네기</b></button>`, 'c1'); await choose(c, () => true, () => {}); if (!on()) return; S.pop(0, 0); bar(1); say('시킨 대로 잘 할게요.'); await Z(850);
}
const write = (r) => new Promise((res) => { let a = null, len = 0; const s = r.querySelector('span'), need = Math.min(230, r.clientWidth * .55); r.dataset.b = 'sign';
  r.onpointerdown = (e) => { try { r.setPointerCapture(e.pointerId); } catch (_) { /* 흉내 조작 */ } a = [e.clientX, e.clientY]; }; r.onpointermove = (e) => { if (!a) return; len += Math.hypot(e.clientX - a[0], e.clientY - a[1]); a = [e.clientX, e.clientY]; S.loop('brush', .05, 2400); s.style.clipPath = `inset(-4px ${Math.max(0, 100 - len / need * 100)}% -4px 0)`; if (len >= need) { r.onpointerdown = r.onpointermove = r.onpointerup = null; delete r.dataset.b; S.loop('brush', 0); s.style.clipPath = 'none'; res(); } };
  r.onpointerup = r.onpointercancel = () => { a = null; S.loop('brush', 0); }; });

/* ── 홈케어 화장품 → 다음 예약 → 배웅 ── */
export const need = (v) => { const a = [TYPE[v.skin || 'dry'].c]; if (!v.cs.includes('black') && !v.cs.includes('aqua')) a.push('sun'); return a; };
async function out(v, p, on) {
  v.bought = [];
  if (!v.ret) {
    const ok = need(v), all = pickN(Object.keys(COS), 5); let miss = 0, tries = 2; head('화장품 권하기'); say(ok.includes('sun') ? '오늘 해가 쨍하던데요.' : '세수하면 얼굴이 당겨요.');
    const c = board('mana', `<em>${TYPE[v.skin || 'dry'].n} 피부</em>${ok.includes('sun') ? ' <em>볕 조심</em>' : ''} 두 개까지`, all.map((k, i) => `<button class="cs" data-i="${i}" ${ok.includes(k) ? 'data-b="tap"' : ''}>${prop(COS[k].i)}<b>${COS[k].n}</b><small>${COS[k].t}</small><strong><i class="coin"></i>${COS[k].p}</strong></button>`).join('') + '<button class="cs none" id="nx"><b>여기까지</b></button>', 'c3');
    await new Promise((res) => { const end = () => { if (tries > 0) { tries = 0; res(); } }; $('nx').onclick = () => { S.tick(); end(); }; for (const b of c.querySelectorAll('[data-i]')) b.onclick = () => { if (b.disabled || !tries) return; const k = all[+b.dataset.i]; b.disabled = true; if (ok.includes(k)) { b.classList.add('ok'); v.bought.push(k); S.coin(); S.buzz(14); say(['마침 똑 떨어졌는데!', '이거 하나 주세요.', '향도 좋네요.'][Math.random() * 3 | 0]); } else { b.classList.add('no'); miss++; S.stick(0); say('그건 집에 있어요.'); } if (!--tries || v.bought.length === ok.length) { tries = 1; setTimeout(end, 650); } bar(.15 + v.bought.length * .15); }; });
    if (!on()) return; if (!miss && v.bought.length) good();
  }
  if (cur.course) {
    const [a, b] = EQ[main(v)].gap, now = new Date(), st = now.getDay(); head('다음 예약 잡기'); say(cur.course.n > 1 ? '다음엔 언제 와요?' : '경과 보러 언제 올까요?'); const dn = (i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const cells = Array.from({ length: 35 }, (_, i) => { const d = i - st, q = dn(d); return d < 0 || d > 34 ? '<span></span>' : `<button data-i="${d}" class="${d === 0 ? 'td' : d >= a && d <= b ? 'gd' : ''} ${q.getDay() === 0 ? 'su' : ''}" ${d < 1 || q.getDay() === 0 ? 'disabled' : ''}>${q.getDate()}</button>`; }).join('');
    const c = board('mana', `<em>${OP[main(v)].n}</em> ${cur.course.n > 1 ? `${cur.course.i + 1} / ${cur.course.n}회차는` : '경과 확인은'} <u>${a}~${b}일 뒤</u>`, '일월화수목금토'.split('').map((t) => `<b>${t}</b>`).join('') + cells, 'cal'); let [d, n] = await choose(c, (i) => i >= a && i <= b, (i) => say(i < a ? '너무 이르지 않아요?' : '그때면 까먹겠는데요.')); if (!on()) return; if (n === 1) good(.5); v.book = d; S.thum(1, 0); bar(.85); say(`${dn(d).getMonth() + 1}월 ${dn(d).getDate()}일, 적어 둘게요!`); await Z(1000); if (!on()) return;
  } else v.book = 0;
  bar(1); head('배웅하기'); const c = board('mana', '문 앞까지 배웅해요', `<button class="bye" data-i="0"><span class="bg">${prop(2)}${v.bought.map((k) => prop(COS[k].i)).join('')}</span><b>안녕히 가세요!</b></button>`, 'c1'); say(p.s[3]); await choose(c, () => true, () => {}); if (!on()) return; S.door(); S.chime(); await Z(500);
}
export const peek = () => (cur ? { op: cur.name, ph: 'desk' } : null);
