/* 증상: 같은 시술이라도 손님마다 종류(t)와 심한 정도(s 1~3)가 다르고, 그에 따라 쓰는 장비와 손동작이 바뀜
   w 넓이 · d 깊이 · m 여러 개 — 진찰 단면 그림과 장비 팁 그림이 이 값으로 그려짐
   ask 손님 말 · tip 맞는 팁 이름 · why 왜 이 팁인지 */
export const CASE = {
  black: {
    fine: { n: '자잘한 블랙헤드', w: 1, d: 1, m: 1, tip: '흡입기', ask: '코에 깨를 뿌린 것 같아요.' },
    clog: { n: '굳은 피지', w: 2, d: 1, m: 1, tip: '긁개', ask: '만지면 오돌토돌해요.' },
    deep: { n: '깊은 왕피지', w: 2, d: 3, tip: '핀셋', ask: '안에 뭔가 큰 게 있어요.' },
    shut: { n: '막힌 좁쌀', w: 2, d: 2, tip: '압출기', ask: '하얗게 올라왔는데 안 나와요.' },
    mat: { n: '들뜬 피지막', w: 3, d: 1, m: 1, tip: '코팩', ask: '코 전체가 까슬까슬해요.' },
  },
  spot: {
    lent: { n: '짙은 잡티', w: 2, d: 2, tip: '중간 팁', ask: '이 얼룩만 자꾸 보여요.', why: '짙은 색은 한 번에 안 떠서 두 번 쏴요' },
    freck: { n: '주근깨', w: 1, d: 1, m: 1, tip: '작은 팁', ask: '점이 별처럼 많아요.', why: '작고 많으니 좁게 콕콕 쏴요' },
    kera: { n: '도톰한 검버섯', w: 3, d: 1, tip: '깎는 팁', ask: '만지면 볼록해요.', why: '볼록한 건 한 겹씩 깎아 내요' },
  },
  mole: {
    raise: { n: '볼록한 점', w: 2, d: 2, tip: '중간 팁', ask: '세수할 때 걸려요.', why: '볼록한 만큼 두세 겹 태워요' },
    flat: { n: '납작한 점', w: 1, d: 1, m: 1, tip: '가는 팁', ask: '점이 자꾸 늘어요.', why: '얕으니 한 겹이면 돼요' },
    root: { n: '뿌리 깊은 점', w: 2, d: 3, tip: '깊은 팁', ask: '뺐는데 또 났어요.', why: '뿌리까지 여러 겹 내려가요' },
  },
  rej: {
    dry: { n: '푸석한 볼', w: 2, d: 2, m: 1, tip: '기본 바늘', ask: '볼이 푸석해요.', why: '볼 전체에 고르게 놓아요' },
    fine: { n: '눈가 잔주름', w: 1, d: 1, m: 1, tip: '가는 바늘', ask: '웃으면 눈가가 자글자글해요.', why: '눈가는 얇아서 얕고 조금씩 넣어요' },
    loose: { n: '탄력 빠진 볼', w: 3, d: 2, m: 1, tip: '다섯 바늘', ask: '볼이 종잇장 같아요.', why: '넓은 곳은 다섯 바늘로 한 번에 채워요' },
  },
  aqua: {
    flake: { n: '묵은 각질', w: 3, d: 1, m: 1, tip: '넓은 팁', ask: '각질이 자꾸 일어나요.', why: '1번 용액을 오래 써서 각질부터 녹여요' },
    oil: { n: '번들거리는 피지', w: 1, d: 2, m: 1, tip: '좁은 팁', ask: '오후만 되면 번들거려요.', why: '2번 용액으로 모공 속을 빨아내요' },
    thirst: { n: '속당김', w: 3, d: 2, tip: '스며드는 팁', ask: '겉은 번들, 속은 당겨요.', why: '3번 용액을 두 번 채워요' },
  },
  peel: {
    rough: { n: '거친 피부결', w: 3, d: 2, tip: '중간 산', ask: '피부결이 거칠어요.', why: '알맞은 세기로 고르게 벗겨요' },
    thin: { n: '얇고 예민한 결', w: 3, d: 1, tip: '순한 산', ask: '조금만 발라도 빨개져요.', why: '천천히 스미는 순한 산을 써요' },
    thick: { n: '두꺼운 각질', w: 3, d: 3, tip: '센 산', ask: '볼이 손등보다 두꺼워요.', why: '빨리 스미니 때를 놓치지 않아야 해요' },
  },
  pico: {
    mist: { n: '번진 기미', w: 3, d: 1, tip: '넓은 빛', ask: '기미가 번졌어요.', why: '넓고 약하게 고르게 훑어요' },
    isle: { n: '짙은 섬 기미', w: 2, d: 2, tip: '모은 빛', ask: '여기만 유독 새까매요.', why: '한곳에 오래 쏘면 뜨거우니 옮겨 다녀요' },
    root: { n: '깊은 기미', w: 1, d: 3, m: 1, tip: '점 빛', ask: '흐려졌다가 또 올라와요.', why: '깊은 색은 점점이 찍어 속부터 깨요' },
  },
  btx: {
    fore: { n: '이마 가로 주름', w: 3, d: 1, tip: '얕게 여섯 점', ask: '이마 주름이 깊어요.', why: '이마는 얇게 펴진 근육이라 얕게 놓아요' },
    glab: { n: '미간 주름', w: 1, d: 3, tip: '깊게 다섯 점', ask: '가만있어도 화났냐고 해요.', why: '미간 근육은 깊어서 깊게 놓아요' },
    crow: { n: '눈가 주름', w: 1, d: 1, m: 1, tip: '눈가 세 점씩', ask: '웃으면 눈가가 부채예요.', why: '눈가는 양쪽으로 조금씩 나눠 놓아요' },
  },
  carbon: {
    pore: { n: '넓은 모공', w: 2, d: 1, m: 1, tip: '한 겹', ask: '모공이 넓어졌어요.', why: '숯 한 겹이면 충분해요' },
    oil: { n: '기름진 모공', w: 3, d: 2, m: 1, tip: '두 겹', ask: '기름종이가 모자라요.', why: '두껍게 발라 두 번 터뜨려요' },
    hot: { n: '달아오르는 모공', w: 1, d: 1, m: 1, tip: '약한 빛', ask: '얼굴이 잘 빨개져요.', why: '한곳에 머물면 뜨거우니 옮겨 다녀요' },
  },
  hair: {
    thick: { n: '굵은 수염', w: 2, d: 3, m: 1, tip: '깊은 빛', ask: '아침에 깎아도 저녁이면 까매요.', why: '굵은 뿌리는 두 번 지나가야 빠져요' },
    fine: { n: '가는 잔털', w: 1, d: 1, m: 1, tip: '얕은 빛', ask: '솜털이 자꾸 보여요.', why: '가늘고 많으니 촘촘히 훑어요' },
    curl: { n: '파고든 털', w: 1, d: 2, tip: '핀셋 먼저', ask: '깎으면 자꾸 살을 파고들어요.', why: '파고든 털을 핀셋으로 꺼낸 뒤 쏴요' },
  },
  pot: {
    box: { n: '네모 흉터', w: 3, d: 2, tip: '2.0mm 팁', ask: '여드름 흉터가 남았어요.', why: '넓게 두 번, 깊게 그리고 얕게 눌러요' },
    ice: { n: '송곳 흉터', w: 1, d: 3, tip: '3.5mm 팁', ask: '콕 찍힌 자국이 깊어요.', why: '흉터만 골라 깊게 눌러요' },
    roll: { n: '물결 흉터', w: 3, d: 1, m: 1, tip: '1.0mm 팁', ask: '옆에서 보면 울퉁불퉁해요.', why: '속을 먼저 풀고 얕게 채워요' },
  },
  therma: {
    cheek: { n: '처진 볼', w: 3, d: 3, tip: '얼굴 팁', ask: '볼이 처졌어요.', why: '볼은 넓은 팁으로 깊게 데워요' },
    eye: { n: '처진 눈가', w: 1, d: 1, tip: '눈가 팁', ask: '눈꺼풀이 무거워요.', why: '눈가는 작은 팁으로 얕게 찍어요' },
    jaw: { n: '늘어진 턱', w: 2, d: 3, tip: '턱 팁', ask: '턱이 목이랑 붙었어요.', why: '턱은 좁고 깊은 팁으로 촘촘히 찍어요' },
  },
  inm: {
    fat: { n: '이중턱 지방', w: 2, d: 3, tip: '흡입 팁', ask: '턱이 접혀요.', why: '빨아들여 잡고 지방을 데워요' },
    skin: { n: '늘어진 턱살', w: 3, d: 1, tip: '문지르는 팁', ask: '살은 빠졌는데 가죽이 남았어요.', why: '문질러서 알맞은 온도로 데워요' },
    both: { n: '지방과 늘어짐', w: 3, d: 3, tip: '두 팁 차례로', ask: '접히고 늘어지고 다 해요.', why: '지방을 줄이고 피부를 조여요' },
  },
  ult: {
    jaw: { n: '처진 턱선', w: 2, d: 3, tip: '4.5mm부터', ask: '턱선이 흐려졌어요.', why: '두꺼운 턱은 깊은 층부터 세 층을 당겨요' },
    thin: { n: '얇은 볼살 처짐', w: 2, d: 2, tip: '3.0mm부터', ask: '볼살이 없는데 처져요.', why: '살이 얇으면 깊은 층은 건너뛰어요' },
    brow: { n: '처진 눈썹', w: 1, d: 1, tip: '1.5mm부터', ask: '눈썹이 눈을 덮어요.', why: '이마는 뼈가 가까워 얕게 당겨요' },
  },
};
export const SEV = ['', '가벼움', '보통', '심함'];
/* 손님마다 원래 있던 말이 가리키는 종류. 없으면 첫 번째 */
const HOME = { wres: { black: 'mat', hair: 'thick', pot: 'box', inm: 'fat', aqua: 'oil', btx: 'glab' }, ghost: { rej: 'dry', aqua: 'flake', pico: 'mist', therma: 'cheek', mole: 'raise', btx: 'fore' }, spy: { black: 'clog', btx: 'fore', carbon: 'pore', inm: 'fat', spot: 'lent', peel: 'thick' }, diver: { rej: 'dry', pico: 'mist', spot: 'lent', peel: 'thick', therma: 'cheek', btx: 'crow' }, punk: { btx: 'fore', ult: 'jaw', therma: 'cheek', peel: 'rough', mole: 'flat', rej: 'loose' }, statue: { black: 'shut', aqua: 'flake', hair: 'fine', carbon: 'pore', pico: 'isle', btx: 'glab' }, bride: { black: 'mat', rej: 'dry', mole: 'raise', ult: 'jaw', inm: 'fat', pot: 'ice' }, astro: { aqua: 'flake', black: 'fine', mole: 'raise', rej: 'dry', therma: 'cheek', pot: 'roll' }, park: { black: 'fine', inm: 'fat', btx: 'fore' }, gran: { mole: 'raise', ult: 'jaw' }, rider: { black: 'clog', pot: 'ice', hair: 'curl' }, coach: { black: 'mat', pot: 'box' }, writer: { black: 'deep', pot: 'roll', therma: 'jaw' }, elder: { mole: 'root', pico: 'isle' }, capt: { spot: 'kera', pico: 'isle' }, mgr: { spot: 'lent', mole: 'flat', pico: 'mist' }, taxi: { hair: 'thick', carbon: 'pore' }, trot: { therma: 'cheek', aqua: 'oil' } };
export const homeOf = (pid, k) => (HOME[pid] || {})[k] || Object.keys(CASE[k])[0];
/* 새 손님의 증상 뽑기: 반은 그 손님다운 증상, 반은 다른 증상. 평판이 오를수록 어려운 손님이 섞임 */
export function rollCase(pid, k, lv, last) {
  const ks = Object.keys(CASE[k]), h = homeOf(pid, k), o = ks.filter((t) => t !== last), t = h !== last && Math.random() < .5 ? h : o[Math.random() * o.length | 0], r = Math.random(), hi = Math.min(.5, .08 + lv * .07);
  return { t, s: r < hi ? 3 : r < hi + .45 ? 2 : 1 };
}
export const caseOf = (v, k) => (v.ca && v.ca[k] && CASE[k][v.ca[k].t] ? v.ca[k] : { t: homeOf(v.pid, k), s: 1 });
export const cinfo = (v, k) => { const c = caseOf(v, k); return { ...CASE[k][c.t], t: c.t, s: c.s }; };
export const pips = (s) => `<span class="pp" aria-label="${SEV[s]}">${[1, 2, 3].map((i) => `<i class="${i <= s ? 'on' : ''}"></i>`).join('')}</span>`;
/* 피부 단면: k 0 증상(갈색 덩어리) · 1 장비가 닿는 범위(노란 빛) */
export function cut(c, k) {
  const W = [0, 9, 17, 30][c.w], H = [0, 15, 29, 44][c.d], n = c.m ? 3 : 1, sp = c.m ? 20 : 0, y0 = 18; let s = '<svg class="ct" viewBox="0 0 80 72"><path d="M0 18h80v54H0z" fill="#f6c3a0"/><path d="M0 33h80v39H0z" fill="#eca07c"/><path d="M0 50h80v22H0z" fill="#ffdc8a"/><path d="M0 18h80" stroke="#c97b58" stroke-width="2.500"/>';
  for (let i = 0; i < n; i++) { const X = 40 + (i - (n - 1) / 2) * sp, w = c.m ? Math.min(W, 16) : W; s += k ? `<path d="M${X - w / 2} 3h${w}v${y0 - 3}l${-w * .12} ${H}h${-w * .76}l${-w * .12} ${-H}z" fill="#ffd63a" stroke="#1746c9" stroke-width="2.500" stroke-linejoin="round"/>` : `<ellipse cx="${X}" cy="${y0 + H / 2 - 1}" rx="${w / 2 + 1}" ry="${H / 2 + 1}" fill="#5b3423"/><ellipse cx="${X - w * .14}" cy="${y0 + H * .3}" rx="${w * .16}" ry="${H * .14}" fill="#a3765a"/>`; }
  return s + '</svg>';
}
