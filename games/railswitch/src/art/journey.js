/* 궤도 스위치 — 여정(다음 역으로) · 노선도 화면 · 역명판 글(DOM)
   첫 노선 '고원에서 도쿄로': 노베야마 → 고부치자와(갈아탐 · 판 없음) → 오쓰키 → 후지산(후지큐선 들렀다 감 · 막다른 역) → 신주쿠(준비 중)
   실제 노선 순서(고우미선 → 고부치자와 → 주오선 → 신주쿠)를 따름. 진행은 store.js(railswitch_v1) */
import { load } from './store.js?v=a67f6ff4ac';

export const LINE = { name: '고원에서 도쿄로', code: 'I', color: '#1DB48C' };
export const STOPS = [
  { key: 'nobeyama', no: '01', name: '노베야마', local: '野辺山', roman: 'Nobeyama', prev: '기요사토', next: '시나노카와카미', alt: '해발 1,345m', note: '시골 · 열차가 비켜 가는 역 · 승강장 2' },
  { pass: true, name: '고부치자와', note: '환승 — 주오선으로' },
  { key: 'otsuki', no: '02', name: '오쓰키', local: '大月', roman: 'Ōtsuki', prev: '하쓰카리', next: '사루하시', alt: '해발 약 360m', note: '두 노선이 갈라지는 역 · 승강장 3' },
  { key: 'fujisan', no: '03', name: '후지산', local: '富士山', roman: 'Fujisan', prev: '겟코지', next: '후지큐하이랜드', alt: '해발 809m', note: '후지큐선 막다른 종착역 · 되돌아 나가기 · 초겨울' },
  /* 12-11 대표 승인: 04 가와구치코 → 05 다카오 → 06 하이지마 → 07 미타카 → 08 신주쿠(04 에서 08 로) · 조사표 team/dev/tasks/261210-rail-switch/stations/<역>.md
     ready: false = 판 · 그림이 아직(결과 화면 '다음 역' 단추 숨김) — 한 역씩 완성 품질로 통과하면 지움 */
  { pass: true, name: '후지큐하이랜드', note: '놀이공원 앞' },
  { key: 'kawaguchiko', no: '04', name: '가와구치코', local: '河口湖', roman: 'Kawaguchiko', prev: '후지큐하이랜드', next: '(끝역)', alt: '해발 857m', ready: false, note: '후지큐선 끝역 · 회송은 유치선으로 · 봄' },
  { key: 'takao', no: '05', name: '다카오', local: '高尾', roman: 'Takao', prev: '사가미코', next: '니시하치오지', alt: '도쿄도 하치오지시', ready: false, note: '산과 도시 사이 · 통과선 · 초여름 장마' },
  { key: 'haijima', no: '06', name: '하이지마', local: '拝島', roman: 'Haijima', prev: '히가시나카가미', next: '우시하마', alt: '도쿄도 아키시마시', ready: false, note: '기관차 바꿔 달기 · 한여름' },
  { key: 'mitaka', no: '07', name: '미타카', local: '三鷹', roman: 'Mitaka', prev: '기치조지', next: '무사시사카이', alt: '도쿄도 미타카시', ready: false, note: '쾌속 · 각역 · 막차 뒤 기지 · 늦가을 밤' },
  { key: 'shinjuku', no: '08', name: '신주쿠', local: '新宿', roman: 'Shinjuku', ready: false, note: '거대 터미널 · 겨울 저녁 러시' },
];
export const stopOf = (key) => STOPS.find((s) => s.key === key) || null;
export function nextOf(key) {
  const i = STOPS.findIndex((s) => s.key === key);
  for (let j = i + 1; j < STOPS.length; j++) if (!STOPS[j].pass) return STOPS[j];
  return null;
}

/* 역명판(우리 디자인: 흰 판 · 노선 색 띠 · 이전/다음 역) */
export function signHTML(S, big) {
  return `<div class="ek ${big ? 'big' : ''}"><div class="ek-top"><span class="ek-no" style="--lc:${LINE.color}"><i>${LINE.code}</i><b>${S.no}</b></span>`
    + `<span class="ek-name"><b>${S.name}</b><small>${S.local} · ${S.roman}</small></span></div>`
    + `<div class="ek-band" style="--lc:${LINE.color}"><span>◀ ${S.prev || ''}</span><span>${S.next || ''} ▶</span></div>`
    + `${big && S.alt ? `<div class="ek-alt">${S.alt}</div>` : ''}</div>`;
}

/* 노선도: 깬 역은 불 켜짐 + 별 · 다음 역은 '출발' · 앞 역 별이 없으면 잠김 · 판 없는 역은 '준비 중' */
export function renderJourney(el, here, go, onChapter) {
  const d = load();
  let open = true;
  const rows = STOPS.map((S) => {
    if (S.pass) return `<li class="jp pass"><i></i><span>${S.name}<small>${S.note}</small></span></li>`;
    const st = d.stations[S.key];
    const stars = st ? st.stars : 0;
    const ready = S.ready !== false;
    const can = ready && open;
    const cls = [stars ? 'lit' : '', S.key === here ? 'here' : '', can ? '' : 'lock'].join(' ');
    const right = !ready ? '<em>준비 중</em>' : !open ? '<em>앞 역 별 1개부터</em>'
      : `<button data-go="${S.key}">${S.key === here ? '다시' : stars ? '다시' : '출발'}</button>`;
    open = open && stars > 0;
    return `<li class="jp ${cls}"><span class="ek-no sm" style="--lc:${LINE.color}"><i>${LINE.code}</i><b>${S.no}</b></span>`
      + `<span class="jn"><b>${S.name}</b> <small>${S.local}</small><small class="jnote">${S.note}</small></span>`
      + `<span class="js">${[0, 1, 2].map((k) => `<i class="${k < stars ? 'on' : ''}">★</i>`).join('')}</span>${right}</li>`;
  }).join('');
  el.innerHTML = `<div class="card journey"><div class="jh"><span class="jl" style="background:${LINE.color}"></span><b>${LINE.name}</b><small>노선도</small></div>`
    + `<ol class="jlist" style="--lc:${LINE.color}">${rows}</ol>`
    + `${onChapter && (d.chapters || {})[1] ? '<button class="ghost" data-chapter>1장 완주 다시 보기</button>' : ''}<button class="ghost" data-close>닫기</button></div>`;
  el.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => go(b.dataset.go)));
  el.querySelector('[data-close]').onclick = () => el.classList.add('hidden');
  const ch = el.querySelector('[data-chapter]'); if (ch) ch.onclick = onChapter;   /* 1장 완주 장면 다시(12-12) */
  el.classList.remove('hidden');
}

/* 가로 화면 노선도 띠(정보판 빈 칸): 역 점 · 지금 역 · 별 — 누르면 노선도 화면 */
export function miniMapHTML(here) {
  const d = load();
  const li = STOPS.map((S) => {
    if (S.pass) return `<li class="pass"><i></i><b>${S.name}</b></li>`;
    const st = d.stations[S.key], stars = st ? st.stars : 0;
    const cls = [S.key === here ? 'here' : '', S.ready === false ? 'lock' : ''].join(' ');
    return `<li class="${cls}"><i></i><b>${S.name}</b><em>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</em></li>`;
  }).join('');
  return `<div class="mm-h"><span class="jl" style="background:${LINE.color}"></span><b>${LINE.name}</b><small>노선도 ›</small></div><ol style="--lc:${LINE.color}">${li}</ol>`;
}
