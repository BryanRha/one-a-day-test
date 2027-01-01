/* 러시 시험판 — 고르기 카드의 그림 · 이름 · 한 줄 */
const C = { B: '#55B8F0', R: '#EE6A3C', G: '#1DB48C' }, L = '#eef1f8', Y = '#ffd24a';
const svg = (s) => `<svg viewBox="0 0 48 48" fill="none" stroke="${L}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
const plat = (n, c, sh) => svg(`<path d="M15 5v38M33 5v38" stroke-width="3"/><path d="M11 11h26M11 20h26M11 29h26M11 38h26" stroke-width="2" opacity=".45"/><rect x="13" y="13" width="22" height="22" rx="6" fill="${c}" stroke="none"/><text x="24" y="30" text-anchor="middle" font-size="17" font-weight="900" fill="#10131f" stroke="none">${n}</text>`);
export const INFO = {
  p12: { name: '2번선 열기', line: '파랑 승강장이 둘', icon: plat(2, C.B) },
  p15: { name: '5번선 열기', line: '빨강 승강장이 셋', icon: plat(5, C.R) },
  p18: { name: '8번선 열기', line: '초록 승강장이 둘', icon: plat(8, C.G) },
  quick: { name: '빠른 탑승', line: '금방 떠날 준비 끝', icon: svg(`<circle cx="24" cy="27" r="15"/><path d="M24 27l6-7M20 5h8M24 5v6"/>`) },
  express: { name: '특급 더 받기', line: '안 서고 지나감 · 점수 3배', icon: svg(`<path d="M16 42V20C16 11 20 5 24 5s8 6 8 15v22z" fill="${Y}" stroke="none"/><path d="M19 17h10" stroke="#1a1400"/><path d="M8 16v12M8 35v6M40 16v12M40 35v6"/>`) },
  auto: { name: '자동 선로', line: '빈 승강장으로 알아서', icon: svg(`<path d="M24 44V29M24 29C24 19 12 19 12 6M24 29c0-10 12-10 12-23"/><circle cx="24" cy="29" r="6" fill="${Y}" stroke="none"/>`) },
  short: { name: '지름길', line: '초록만 쓰는 출구', icon: svg(`<path d="M12 5v14c0 11 18 8 18 24" opacity=".4"/><path d="M34 5v36" stroke="${C.G}" stroke-width="4.5"/><path d="M27 35l7 8 7-8" stroke="${C.G}" stroke-width="4.5"/>`) },
  crowd: { name: '승객 몰림', line: '열차가 쏟아짐 · 도착 1.5배', icon: svg(`<circle cx="24" cy="15" r="6" fill="${Y}" stroke="none"/><path d="M13 41c0-10 5-15 11-15s11 5 11 15" stroke="${Y}"/><circle cx="9" cy="19" r="4"/><path d="M3 37c0-6 2-9 6-9M45 37c0-6-2-9-6-9"/><circle cx="39" cy="19" r="4"/>`) },
  brave: { name: '넓은 금색', line: '스침을 더 쉽게', icon: svg(`<circle cx="24" cy="25" r="16" opacity=".4"/><path d="M12.7 13.7a16 16 0 0 1 22.6 0" stroke="${Y}" stroke-width="7"/><path d="M24 2v9"/>`) },
  long: { name: '긴 여운', line: '이어 가기가 천천히 줄어듦', icon: svg(`<path d="M14 5h20M14 43h20M17 5c0 11 14 11 14 19S17 32 17 43M31 5c0 11-14 11-14 19s14 8 14 19"/><path d="M20 38h8" stroke="${Y}" stroke-width="5"/>`) },
  cap: { name: '배수 한도 8', line: '×8 까지 커짐', icon: svg(`<path d="M7 41h9V30H7zM20 41h9V20h-9z" opacity=".5"/><path d="M33 41h9V8h-9z" fill="${Y}" stroke="${Y}"/>`) },
  life: { name: '다시 한 번', line: '기회 하나 되찾기', icon: svg(`<path d="M38 15A16 16 0 1 0 40 28"/><path d="M39 5v11H28"/><path d="M24 18v12M18 24h12" stroke="${Y}" stroke-width="4"/>`) },
};

/* 웨이브 목표 그림(글 없이) */
export const GOAL = {
  near: { icon: svg(`<rect x="11" y="4" width="11" height="25" rx="4.5" fill="${C.R}" stroke="none"/><rect x="26" y="19" width="11" height="25" rx="4.5" fill="${C.G}" stroke="none"/><path d="M29 5l-3 6M36 7l-5 5M12 43l3-6M5 41l5-5" stroke="${Y}"/>`) },
  chain: { icon: svg(`<rect x="3" y="15" width="22" height="18" rx="9" stroke="${Y}" stroke-width="5"/><rect x="23" y="15" width="22" height="18" rx="9" stroke-width="5"/>`) },
  express: { icon: svg(`<path d="M16 44V20C16 11 20 4 24 4s8 7 8 16v24z" fill="${Y}" stroke="none"/><path d="M19 18h10" stroke="#1a1400"/><path d="M8 14v14M8 35v7M40 14v14M40 35v7"/>`) },
  calm: { icon: svg(`<circle cx="24" cy="27" r="16"/><path d="M24 17v10l7 5" stroke="${Y}" stroke-width="4.5"/><path d="M19 4h10"/>`) },
};
