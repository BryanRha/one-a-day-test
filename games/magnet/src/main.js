/* 자석 크레인 — 게임 설정. 화면 흐름 · UI · 저장 · 원어데이 연결 · 소리 · 봇은 kit 이 함 · 게임은 play.js(규칙 · 그림 · 봇 훅)를 채움
   kit 설명: lib/gamekit/starter/kit/game.js 머리말 · gamekit/starter/README.md
   이 파일은 어디(원어데이 · 구글/애플 · 스팀)에 나가는지 모른다 — 플랫폼은 kit 이 고르고, 플랫폼마다 다른 표만 아래 platforms 에 적음
   원어데이 BM 파일(src/oad_bm.js)은 kit 이 찾아 씀(import 하지 않음) */
import { createGame } from '../lib/gamekit/starter/kit/game.js?v=0da858f600';
import { createPlay } from './play.js?v=0da858f600';

createGame({
  id: 'magnet',                       /* 원어데이 catalog 의 게임 id · 저장 키 'magnet.v1' 과 같아야 함 */
  name: '자석 크레인',
  eyebrow: '',                        /* 제목 위 작은 글(영문 이름 등 · 비우면 안 보임) */
  tagline: '흔들림이 멎는 순간, 놓는다.',
  version: '0.1.0',
  theme: 'noir',                 /* 'noir' · 'paper' · 'mint' 또는 { base: 'noir', bg, accent, ... } */
  save: { key: 'magnet.v1', game: {} },
  /* ?oadtest=1 가짜 지갑에 없는 이 게임 상품 시험값(실제 가격은 원어데이 서버 gold.js SHOP.magnet — 운영에 요청) */
  testPrices: { continue: 20, continue2: 40 },
  progress: { label: '경험', icon: 'spark' },   /* 판마다 쌓이는 누적 진행(꾸미기를 무료로 여는 기준) */
  /* 꾸미기(선택): shop: { slot, title, preview(cv, item, own), items: [{ id, name, desc, free, sku, owner }] } */
  /* 이어하기(bm-policy 5장): 처음 3판 X · '아깝다' 순간만 */
  cont: {
    skus: ['continue', 'continue2'], max: 2, minPlays: 3, seconds: 8,
    eligible: (s) => s.collapsed && s.delivered >= 2,   /* 붕괴했을 때만 — 3초 전으로 되감기(명세 11.2) */
    praise: (s) => `${s.delivered}단까지 쌓았어요.`,
    hope: () => '무너지기 3초 전으로 되감아 다시 놓아 볼까요?',
  },
  /* 응원 선물(bm-policy 6장): 짧은 판 3연속 → 다음 판 시작 때 */
  help: {
    need: 3, perDay: 2, isShort: (s) => s.collapsed,
    body: '세 판 연속 애쓰셨어요. 이번 판은 흔들림 잡는 장치가 조금 세요.',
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
