// 화이트라벨 데모 — 파트너 꾸미기 설정 (2026-12-02 · team/strategy/whitelabel-page-brief.md 6장)
//   다음 파트너 미팅 때 '귀사 버전 데모'는 여기에 한 벌을 더 넣고 주소에 ?pt=<키> 를 붙이면 됨 (코드는 손대지 않음)
//   규칙: 지어낸 이름만 · 실제 회사 이름 · 로고 · 색을 따라 하지 않음 · 화면에 '데모' 표시는 늘 나옴
//   실제 포인트 · 결제 · 로그인 연동은 없음(W3-A — 첫 계약 뒤) · 숫자는 모두 예시
export const PARTNERS = {
  /* 기본: 가상 멤버십 · 커머스 「모레마켓」 (12-02 이름 검색으로 겹치는 서비스 못 찾음 — 쓰기 전 상표 검색 한 번 더) */
  moremarket: {
    name: '모레마켓', kind: '멤버십 · 커머스',
    color: '#0F7B6C', colorDark: '#3CC2AE', ink: '#FFFFFF', soft: 'rgba(15,123,108,.1)',
    /* 로고: 직접 그린 단순한 도형(두 개의 언덕 = 'ㅁ' 느낌) */
    logo: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M8 22v-7.5a3.5 3.5 0 0 1 7 0V22M15 22v-7.5a3.5 3.5 0 0 1 7 0V22" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="24.5" cy="9.5" r="2" fill="#fff"/></svg>',
    unit: 'P', pointName: '모레포인트', points: 12000,
    greet: '오늘도 한 판, 포인트로 즐겨요',
    /* 보일 게임 (원어데이 실제 게임 id · 6~8종) — 오늘의 무료 게임은 이 목록을 날짜로 돌림 */
    games: ['blocks', 'ocean', 'racer', 'witch', 'rhythm', 'seek', 'war', 'farm'],
    /* 포인트 → 골드 바꾸기 (예시 비율) */
    swaps: [[1000, 100, ''], [3000, 320, '+7%'], [5000, 550, '+10%']],
    dayCost: 30, attend: 10,
    nav: ['홈', '혜택', '게임', '마이'],
    credit: true,   /* 맨 아래 작은 '게임관 운영 One a Day' 표시 (계약 때 정함) */
  },
};
export const pick = key => PARTNERS[key] || PARTNERS.moremarket;
