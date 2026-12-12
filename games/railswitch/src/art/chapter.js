/* 궤도 스위치 — 장 완주 장면(12-12 총괄: 1장 끝판 신주쿠 별 3 → 지나온 역이 차례로 불 켜짐 · 2장 예고 한 줄 · 짧고 품격 있게)
   한 번만 저절로 뜸(store.chapterSeen) · 노선도에서 다시 볼 수 있게 열어 둠 · 미리 보기 ?dev=1&chapter=1
   그림은 노선도와 같은 말(노선 색 세로줄 · 역 번호 표) — 화면 한 장 · 약 4초 · 소리는 부르는 쪽이 onLight 로 */
import { LINE, STOPS } from './journey.js?v=a67f6ff4ac';
import { load } from './store.js?v=a67f6ff4ac';

export const CHAPTER1 = { no: 1, title: LINE.name, last: 'shinjuku', next: '2장 · 새 노선이 곧 열립니다' };

export function showChapter(el, { onLight, onDone, onMap } = {}) {
  const d = load();
  const stops = STOPS.filter((S) => !S.pass);
  const total = stops.reduce((a, S) => a + ((d.stations[S.key] || {}).stars || 0), 0);
  const rows = stops.map((S, i) => `<li class="cp" style="--i:${i}"><span class="ek-no sm" style="--lc:${LINE.color}"><i>${LINE.code}</i><b>${S.no}</b></span>`
    + `<span class="cn"><b>${S.name}</b><small>${S.local}</small></span>`
    + `<span class="cs">${[0, 1, 2].map((k) => `<i class="${k < ((d.stations[S.key] || {}).stars || 0) ? 'on' : ''}">★</i>`).join('')}</span></li>`).join('');
  el.innerHTML = `<div class="card chapter" style="--lc:${LINE.color}">`
    + `<div class="ch-k">${CHAPTER1.no}장 완주</div><h2>${CHAPTER1.title}</h2>`
    + `<ol class="clist"><span class="cline"></span>${rows}</ol>`
    + `<div class="ch-sum">산골 역에서 세계에서 가장 붐비는 역까지 · 별 <b>${total}</b> / ${stops.length * 3}</div>`
    + `<div class="ch-next">${CHAPTER1.next}</div>`
    + `<div class="ch-btn"><button class="big" data-map>노선도</button><button class="ghost" data-close>닫기</button></div></div>`;
  el.classList.remove('hidden');
  const card = el.querySelector('.chapter'), items = [...el.querySelectorAll('.cp')];
  /* 역마다 0.36초씩 불 켜짐 → 줄이 그만큼 차오름 → 끝나면 합계 · 예고 */
  const STEP = 360, t0 = 450;
  const timers = items.map((li, i) => setTimeout(() => {
    li.classList.add('lit');
    card.style.setProperty('--fill', ((i + 1) / items.length).toFixed(3));
    if (onLight) onLight(i, items.length);
  }, t0 + i * STEP));
  timers.push(setTimeout(() => card.classList.add('done'), t0 + items.length * STEP + 250));
  const close = () => { timers.forEach(clearTimeout); el.classList.add('hidden'); if (onDone) onDone(); };
  el.querySelector('[data-close]').onclick = close;
  el.querySelector('[data-map]').onclick = () => { close(); if (onMap) onMap(); };
}
