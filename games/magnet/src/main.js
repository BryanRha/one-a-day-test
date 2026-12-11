/* 자석 크레인 — 게임 설정. 화면 흐름 · UI · 저장 · 원어데이 연결 · 소리 · 봇은 kit 이 함 · 게임은 play.js(규칙 · 그림 · 봇 훅)를 채움
   kit 설명: lib/gamekit/starter/kit/game.js 머리말 · gamekit/starter/README.md
   이 파일은 어디(원어데이 · 구글/애플 · 스팀)에 나가는지 모른다 — 플랫폼은 kit 이 고르고, 플랫폼마다 다른 표만 아래 platforms 에 적음
   원어데이 BM 파일(src/oad_bm.js)은 kit 이 찾아 씀(import 하지 않음) */
import { createGame } from '../lib/gamekit/starter/kit/game.js?v=2fd1a3c10f';
import { createPlay } from './play.js?v=2fd1a3c10f';
import { createHarborMusic } from './music.js?v=2fd1a3c10f';

createGame({
  id: 'magnet',                       /* 원어데이 catalog 의 게임 id · 저장 키 'magnet.v1' 과 같아야 함 */
  name: '자석 크레인',
  eyebrow: '',                        /* 제목 위 작은 글(영문 이름 등 · 비우면 안 보임) */
  tagline: '흔들림이 멎는 순간, 놓는다.',
  version: '0.8.0',
  /* 낮 항만(승인 시안): 흰 알약 HUD · 짙은 남색 글 · 바다 파랑 강조 */
  theme: {
    base: 'paper', name: 'harbor', scheme: 'light',
    bg: '#3F86CF', bg2: '#DCEBF6', surface: 'rgba(255,255,255,.86)', surface2: 'rgba(20,40,70,.06)', line: 'rgba(20,40,70,.12)',
    text: '#1B2430', dim: '#5A6778', accent: '#1C6FA8', accentInk: '#ffffff', accent2: '#2FBF6E',
    good: '#1F9D5A', bad: '#E5484D', gold: '#E0A21B', scrim: 'rgba(16,28,44,.45)',
    shadow: '0 14px 36px rgba(20,40,70,.18)', shadowSm: '0 2px 10px rgba(20,40,70,.10)',
    fxPalette: 'leaf', sfx: { tap: 'clickSoft', start: 'roundStart' },
  },
  save: { key: 'magnet.v1', game: {} },
  /* 배경음: 게임 고유 곡(src/music.js · 낮 항만 그루브) — 소리 문맥은 kit 의 것을 빌림 */
  music: createHarborMusic(() => window.__gk.feel.SFX.context()),
  /* ?oadtest=1 가짜 지갑에 없는 이 게임 상품 시험값(실제 가격은 원어데이 서버 gold.js SHOP.magnet — 운영에 요청) */
  testPrices: { continue: 20, continue2: 40, stabilize: 20, balance: 10, paint_red: 30, paint_teal: 30, paint_white: 30 },
  progress: { label: '하역 실적', icon: 'spark' },   /* 판마다 쌓이는 누적 실적 — 항만 Lv · 부품 · 실는 곳 · 꾸미기가 열리는 기준(줄지 않음 · levels.js PORT) */
  /* 꾸미기(겉모습만 · upgrade.md 5절): 트롤리 도색 — 실적으로 무료로 열리고, 급하면 골드 30(bm_review.md 3절) */
  shop: {
    slot: 'paint', title: '크레인 도색',
    items: [
      { id: 'yellow', name: '항만 노랑', desc: '기본 색' },
      { id: 'red', name: '신호 빨강', desc: '트롤리 덮개', free: 300, sku: 'paint_red' },
      { id: 'teal', name: '바다 청록', desc: '트롤리 덮개', free: 800, sku: 'paint_teal' },
      { id: 'white', name: '선박 흰색', desc: '트롤리 덮개', free: 1500, sku: 'paint_white' },
    ],
    preview(cv, it) {
      const g = cv.getContext('2d'), im = new Image();
      g.fillStyle = '#CFE3F2'; g.fillRect(0, 0, cv.width, cv.height);
      im.onload = () => { const k = Math.min(cv.width / im.width, cv.height / im.height) * 0.8; g.drawImage(im, (cv.width - im.width * k) / 2, (cv.height - im.height * k) / 2, im.width * k, im.height * k); };
      im.src = 'assets/' + (it.id === 'yellow' ? 'trolley' : 'trolley_' + it.id) + '.png';
    },
  },
  /* 이어하기(bm-policy 5장): 처음 3판 X · '아깝다' 순간만 */
  cont: {
    skus: ['continue', 'continue2'], max: 2, minPlays: 3, seconds: 8,
    eligible: (s) => s.collapsed && s.delivered >= 2 && !s.shift,   /* 교대 근무는 '한 번 무너지면 끝'이 규칙이라 이어하기 없음 */   /* 붕괴했을 때만 — 3초 전으로 되감기(명세 11.2) · 훈련 1~3 X · 절반 넘었을 때만 · 광고 하루 2번은 play.js hookAds 가 덧붙임 */
    praise: (s) => `${s.delivered}단까지 쌓았어요.`,
    hope: () => '무너지기 3초 전으로 되감아 다시 놓아 볼까요?',
  },
  /* 응원 선물(bm-policy 6장): 짧은 판 3연속 → 다음 판 시작 때 */
  help: {
    need: 3, perDay: 2, isShort: (s) => s.collapsed,
    body: '세 판 연속 애쓰셨어요. 이번 판 첫 화물은 흔들림 잡는 장치가 3초 켜져요.',
    gift: { wide: 1 },
  },
  double: { placement: 'double' },
  /* 업적(스팀 · 모바일 · 원어데이는 안 씀): 결과 때 test 가 참이면 한 번 */
  achievements: [
    { id: 'first_run', name: '첫 판', test: ({ D }) => D.plays >= 1 },
    { id: 'three_stars', name: '별 셋', test: ({ R }) => R.stars >= 3 },
  ],
  /* 플랫폼별 표 — 원어데이 가격은 원어데이 서버(gold.js)가 정함 */
  platforms: {
    mobile: { products: { premium: { price: '₩3,900', title: '프리미엄 · 광고 없이 보상' } }, premium: 'premium', ads: { rewardPerDay: 5, interEvery: 3, interAfterPlays: 3 } },
    steam: { appId: 480, dlc: {}, achievements: {}, cont: { free: 1 } },   /* 480 = 스팀 시험 앱 · 우리 앱 ID 는 대표가 등록 뒤 */
  },
  /* links: { privacy: 'https://…' },   스토어 제출 때 필수(설정 창에 단추가 생김) */
  /* 성능 예산(ART_BIBLE.md 6절) — ?perf=1 · 백틱 키 표시에서 넘으면 빨강 */
  perf: { fps: 55, draws: 100, sprites: 400, polys: 150000 },
  game: createPlay(),
});
