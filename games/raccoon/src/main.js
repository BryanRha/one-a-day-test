/* 너구리 몰래 야식 털기 — 게임 설정. 화면 흐름 · UI · 저장 · 원어데이 연결 · 소리 · 봇은 kit 이 함 · 게임은 play.js(규칙 · 그림 · 봇 훅)
   kit 설명: lib/gamekit/starter/kit/game.js 머리말 · gamekit/starter/README.md · 기획: team/dev/tasks/261208-raccoon/spec_v2.1.md
   이 파일은 어디(원어데이 · 구글/애플 · 스팀)에 나가는지 모른다 — 플랫폼은 kit 이 고르고, 플랫폼마다 다른 표만 아래 platforms 에 적음
   원어데이 BM 파일(src/oad_bm.js)은 kit 이 찾아 씀(import 하지 않음) */
import { createGame } from '../lib/gamekit/starter/kit/game.js?v=28aad55267';
import { createPlay, previewLook } from './play.js?v=28aad55267';

createGame({
  id: 'raccoon',                       /* 원어데이 catalog 의 게임 id · 저장 키 'raccoon.v1' 과 같아야 함 */
  name: '너구리 몰래 야식 털기',
  eyebrow: '발소리가 보이는 잠행',
  tagline: '살살 밀면 조용히, 자루가 무거울수록 크게. 들어온 창문으로 돌아 나와야 내 야식.',
  version: '0.2.0',
  theme: { base: 'noir', bg: '#0b0e15', bg2: '#141824', accent: '#f2b24c', accentInk: '#1d1406', accent2: '#8fb7c9', good: '#6ee7b7', bad: '#ff6b6b' },
  save: { key: 'raccoon.v1', game: { dex: {}, ch: {}, stock: { cloak: 0, lure: 0 }, opened: { roll: 0, throw: 0 }, mile: 0, bestRoom: {}, lefty: 0 } },
  /* ?oadtest=1 가짜 지갑에 없는 이 게임 상품 시험값(실제 가격은 원어데이 서버 gold.js SHOP.raccoon — 운영에 요청) */
  testPrices: { continue: 20, continue2: 40, cloak: 20, lure: 10, raccoon_sack_stripe: 250, raccoon_fur_silver: 300, raccoon_hood_night: 300 },
  progress: { label: '누적 수확', icon: 'spark' },   /* 판 수확이 쌓임 — 쓰는 재화가 아니라 꾸미기 · 창고 물건을 여는 기준 */
  shop: {
    slot: 'look', title: '꾸미기', preview: previewLook, ownerText: '원어데이 소장자에게 열려요',
    items: [
      { id: 'burlap', name: '삼베 자루', desc: '처음 들고 나온 자루' },
      { id: 'stripe', name: '줄무늬 자루', desc: '밤에도 눈에 띄는 줄무늬', free: 400, sku: 'raccoon_sack_stripe' },
      { id: 'silver', name: '은빛 털', desc: '달빛에 반짝이는 털', free: 1200, sku: 'raccoon_fur_silver' },
      { id: 'hood', name: '밤도둑 두건', desc: '조용한 밤의 두건', free: 2500, sku: 'raccoon_hood_night' },
      { id: 'gilt', name: '금실 자루', desc: '소장자 전용 · 그림만', owner: true },
    ],
  },
  /* 이어하기(bm-policy 5장 · 기획서 9.4): 처음 3판 X · 판 30초 이상 · 자루 3개 이상 또는 두 번째 방부터 · 다 나온 판은 X */
  cont: {
    skus: ['continue', 'continue2'], max: 2, minPlays: 3, seconds: 8, placement: 'continue',
    eligible: (s) => s.why === 'caught' && s.sec >= 30 && (s.n >= 3 || s.roomI >= 1),
    praise: (s) => (s.n ? `자루 ${s.n}개, ${s.where}까지 왔어요.` : `${s.where}까지 왔어요.`),
    hope: () => '창문에서 다시 · 자루는 그대로예요.',
  },
  /* 응원 선물(bm-policy 6장): 20초 넘게 애쓴 판이 첫 방에서 끝나기를 3판 연속 → 다음 판 시작 때 망토 1(이어하기 1회의 ½ 이하) */
  help: {
    need: 3, perDay: 2, isShort: (s) => s.sec >= 20 && (s.roomI || 0) === 0 && s.why !== 'clear',
    body: '세 판 연속 애쓰셨어요. 이번 판엔 투명 망토 하나를 챙겨 드릴게요.',
    gift: { cloak: 1 },
  },
  double: { placement: 'double' },
  achievements: [
    { id: 'first_room', name: '첫 탈출', test: ({ R }) => R.stars >= 1 },
    { id: 'full_night', name: '세 방 모두', test: ({ R }) => R.stars >= 3 },
  ],
  controls: { keys: '이동  WASD · 방향키\n살살  Ctrl/Alt + 이동\n달리기  Shift + 이동\n구르기  Space\n던지기  E\n망토  Q\n멈춤  Esc', pad: '이동  왼쪽 스틱(기울기 = 빠르기)\n구르기  Ⓐ\n던지기  Ⓧ · RB\n망토  Ⓨ\n멈춤  ☰' },
  platforms: {
    mobile: { products: { premium: { price: '₩3,900', title: '프리미엄 · 광고 없이 보상' } }, premium: 'premium', ads: { rewardPerDay: 5, interEvery: 3, interAfterPlays: 3 } },
    steam: { appId: 480, dlc: {}, achievements: {}, cont: { free: 1 } },
  },
  perf: { fps: 55, draws: 160, sprites: 400, polys: 150000 },   /* 실측 방마다 draw 113~145 · ART_BIBLE 6절 */
  game: createPlay(),
});
