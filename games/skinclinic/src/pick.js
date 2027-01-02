/* 손기술 카드 고르기 · 별 상자 · 별 결과 화면 */
import { $ } from './ops.js?v=bdd0091d38';
import * as S from './sfx.js?v=bdd0091d38';
import { CARDS, ORDER, BASIC, deal, STEP3 } from './score.js?v=bdd0091d38';
import { svg } from './icons.js?v=bdd0091d38';
let cur = null; export const live = () => !!cur; export const close = () => { cur = null; $('pick').hidden = true; };
export const face = (k, l, o = '') => { const c = CARDS[k]; return `<button class="cc ${c.r ? 'r' : ''}" data-c="${k}" ${o}><i>${svg(c.ic)}</i><b>${c.n}</b><small>${c.v(l)}</small><em>${Array.from({ length: c.mx }, (_, i) => `<u class="${i < l ? 'on' : ''}"></u>`).join('')}</em></button>`; };
const count = (l, k) => l.filter((q) => q === k).length;
/* op 시술 · have 오늘 카드 · open 열린 특별 카드 수 · rr 다시 뽑기 남은 수 · end(카드, 다시 뽑기 쓴 수) */
export function pick({ op, name, have, open, rr, vip, end }) {
  let l = deal(op, have, open), used = 0; if (!l.length) return end(null, 0); const me = cur = {};
  const paint = () => {
    $('pick').innerHTML = `<div class="ph">${vip ? `<em class="vp">${svg('crown')}VIP</em>` : ''}<b>${name}</b><small>오늘 쓸 카드 고르기</small></div><div class="cs3">${l.map((k) => face(k, count(have, k) + 1)).join('')}</div><div class="pf"><span>${[...new Set(have)].map((k) => `<i class="${CARDS[k].r ? 'r' : ''}">${svg(CARDS[k].ic)}${count(have, k) > 1 ? `<u>${count(have, k)}</u>` : ''}</i>`).join('')}</span><button id="rr" ${rr - used > 0 ? '' : 'disabled'}>${svg('redo')}다시 뽑기 ${Math.max(0, rr - used)}</button></div>`;
    $('rr').onclick = () => { if (cur !== me || rr - used < 1) return; used++; S.wake(); S.whoosh(); l = deal(op, have, open, l); paint(); };
    for (const b of $('pick').querySelectorAll('.cc')) b.onclick = () => { if (cur !== me || me.ok) return; me.ok = 1; const k = b.dataset.c; S.wake(); S.ding(4); S.buzz([14, 20, 30]); CARDS[k].r ? S.fever() : S.chime(); b.parentNode.classList.add('go'); b.classList.add('ok'); $('rr').disabled = true; setTimeout(() => { if (cur !== me) return; close(); end(k, used); }, 620); };
  };
  paint(); $('pick').hidden = false; S.whoosh(); if (l.some((k) => CARDS[k].r)) setTimeout(() => cur === me && S.ding(5), 380);
}
/* 결과 별: 하나씩 꽂히고 점수가 올라감 */
let tk = 0; export function starRow(r, best) {
  const my = ++tk, nw = best && r.s > best, left = r.st < 3 ? Math.max(0, Math.round(r.goal * STEP3[r.st]) - r.s) : 0;
  r.st && Array.from({ length: r.st }, (_, i) => setTimeout(() => { if (my === tk && !$('done').hidden) { S.ding(i * 2 + 1); S.buzz(18); } }, 260 + i * 260)); const t0 = performance.now(); const up = () => { const e = $('scn'); if (my !== tk || !e) return; const u = Math.min(1, (performance.now() - t0) / 900); e.textContent = Math.round(r.s * (1 - (1 - u) ** 3)).toLocaleString('ko-KR'); if (u < 1) requestAnimationFrame(up); }; setTimeout(up, 30);
  return `<div class="st3"><span>${[0, 1, 2].map((i) => `<i class="${i < r.st ? 'on' : ''}" style="--d:${.26 + i * .26}s">${svg('star5')}</i>`).join('')}</span><div><b id="scn">0</b><small>${nw ? '<u>새 기록!</u>' : left ? `별 하나 더까지 ${left.toLocaleString('ko-KR')}` : best ? `최고 ${Math.max(best, r.s).toLocaleString('ko-KR')}` : '별 셋!'}</small></div></div>`;
}
/* 별 상자 */
export const boxNeed = (n) => 8 + Math.min(10, n) * 2;
export const nextCard = (open) => ORDER[BASIC + open];
export const album = (open, seen) => `<div class="alb">${ORDER.map((k, i) => i < BASIC + open ? face(k, 1, 'disabled') : `<button class="cc lk" disabled><i>${svg('star5')}</i><b>별 상자</b><small>${i - BASIC - open ? `${i - BASIC - open + 1}번째 상자` : '다음 상자'}</small></button>`).join('')}</div>`;
