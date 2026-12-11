// 「그 남자의 비밀」 시즌 1 — 화마다: 이야기 → 숨은 물건 맵 → 증거 대조 → 웹툰 결말
import { MORE } from './episodes_s1.js?v=43084f34e1';
import { S2 } from './episodes_s2.js?v=43084f34e1';
import { S3 } from './episodes_s3.js?v=43084f34e1';
export const SERIES = { title: "그 남자의 비밀", en: "HIS SECRET", season: 1, total: 10 };
export const EPISODES = [
 {
  "id": "ep1",
  "no": 1,
  "title": "야근이라는 거짓말",
  "teaser": "3주년 전날, 그가 연락을 끊었다",
  "intro": [
   {
    "bg": "bg_flower",
    "who": "서윤",
    "face": "c_seoyun_smile",
    "t": "내일이면 우리 3주년. 꽃다발은 내가 직접 만들어야지."
   },
   {
    "sfx": "buzz",
    "who": "서윤",
    "face": "c_seoyun_doubt",
    "t": "도현 씨 문자…? '미안, 오늘도 야근이라 연락 못 해.'"
   },
   {
    "who": "서윤",
    "face": "c_seoyun_doubt",
    "t": "어제도, 그제도 야근. 요즘 왜 이러지…"
   },
   {
    "choice": [
     {
      "t": "회사로 직접 찾아간다",
      "r": "그래, 직접 가서 확인하자.",
      "tag": "brave"
     },
     {
      "t": "전화를 걸어 본다",
      "r": "…안 받아. 역시 가 봐야겠어.",
      "tag": "careful"
     }
    ]
   },
   {
    "bg": "bg_office",
    "who": "서윤",
    "face": "c_seoyun_doubt",
    "t": "불 켜진 층이 이렇게 많은데, 도현 씨는 어디 있을까?"
   },
   {
    "who": "서윤",
    "face": "c_seoyun_doubt",
    "t": "건물 안을 샅샅이 살펴보자. 수상한 건 하나도 놓치지 않을 거야."
   },
   {
    "go": "hunt"
   }
  ],
  "hunt": {
   "map": "map1",
   "w": 960,
   "h": 1280,
   "items": [
    {
     "n": "사원증",
     "x": 468,
     "y": 372,
     "r": 24,
     "clue": "k_idcard",
     "line": "도현 씨 사원증…? 책상에 두고 어디 간 거야?"
    },
    {
     "n": "꽃집 주문서",
     "x": 612,
     "y": 590,
     "r": 22,
     "clue": "k_order",
     "line": "우리 가게 주문서잖아. 주문자… 이도현? 장미 100송이?"
    },
    {
     "n": "반지 상자",
     "x": 690,
     "y": 148,
     "r": 22,
     "clue": "k_ring",
     "last": true,
     "line": "옥상 테이블 위에… 반지 상자?!"
    },
    {
     "n": "립스틱 명함",
     "x": 200,
     "y": 506,
     "r": 22,
     "clue": "k_card",
     "line": "립스틱 자국이 찍힌 명함. '한지아'… 이 여자는 누구야?"
    },
    {
     "n": "옥상 열쇠",
     "x": 452,
     "y": 852,
     "r": 22,
     "clue": "k_key",
     "line": "옥상 출입 열쇠가 빠져 있어. 지금 옥상에 누가 있는 거지?"
    },
    {
     "n": "분홍 풍선",
     "x": 232,
     "y": 110,
     "r": 28
    },
    {
     "n": "망원경",
     "x": 845,
     "y": 125,
     "r": 30
    },
    {
     "n": "하얀 풍선",
     "x": 600,
     "y": 105,
     "r": 24
    },
    {
     "n": "골든 리트리버",
     "x": 275,
     "y": 520,
     "r": 28
    },
    {
     "n": "노래방 화면",
     "x": 478,
     "y": 640,
     "r": 28
    },
    {
     "n": "세탁기",
     "x": 862,
     "y": 700,
     "r": 32
    },
    {
     "n": "벚꽃 화병",
     "x": 608,
     "y": 880,
     "r": 38
    },
    {
     "n": "분홍 스쿠터",
     "x": 110,
     "y": 1228,
     "r": 42
    },
    {
     "n": "자전거",
     "x": 480,
     "y": 1225,
     "r": 45
    },
    {
     "n": "산책하는 시바",
     "x": 290,
     "y": 1212,
     "r": 24
    },
    {
     "n": "분홍 푸드트럭",
     "x": 880,
     "y": 1140,
     "r": 58
    },
    {
     "n": "가로등",
     "x": 80,
     "y": 938,
     "r": 24
    },
    {
     "n": "여행 가방",
     "x": 250,
     "y": 893,
     "r": 20
    },
    {
     "n": "회의실 화면",
     "x": 820,
     "y": 290,
     "r": 32
    },
    {
     "n": "미용실 거울",
     "x": 868,
     "y": 468,
     "r": 28
    },
    {
     "n": "흰 강아지",
     "x": 640,
     "y": 1012,
     "r": 20
    },
    {
     "n": "은색 자동차",
     "x": 575,
     "y": 1108,
     "r": 52
    },
    {
     "n": "편의점 진열대",
     "x": 140,
     "y": 620,
     "r": 34
    },
    {
     "n": "보라 소파",
     "x": 600,
     "y": 745,
     "r": 26
    }
   ],
   "order": "clues-late"
  },
  "mid": [
   {
    "bg": "bg_office",
    "who": "서윤",
    "face": "c_seoyun_doubt",
    "t": "방금 도현 씨가 사진을 보냈어. '봐, 진짜 야근 중이야 ㅠㅠ'"
   },
   {
    "who": "서윤",
    "face": "c_seoyun_doubt",
    "t": "잠깐… 이 책상, 지난주에 내가 찍은 사진이랑 뭔가 달라."
   },
   {
    "go": "evidence"
   }
  ],
  "evidence": {
   "a": "ev1_a",
   "b": "ev1_b",
   "w": 1280,
   "h": 960,
   "la": "지난주 내가 찍은 사진",
   "lb": "오늘 도현 씨가 보낸 '야근' 사진",
   "spots": [
    {
     "x": 920,
     "y": 110,
     "r": 102,
     "cap": "시계가 3시를 가리켜… 밤 9시가 아니야"
    },
    {
     "x": 621,
     "y": 138,
     "r": 59,
     "cap": "남산타워 불빛이 없어. 오늘은 맑았는데"
    },
    {
     "x": 1220,
     "y": 390,
     "r": 95,
     "cap": "빨간 우산은 내가 지난달에 사준 건데…"
    },
    {
     "x": 645,
     "y": 726,
     "r": 62,
     "cap": "포스트잇 색이 달라"
    },
    {
     "x": 833,
     "y": 613,
     "r": 57,
     "cap": "머그잔도 달라"
    },
    {
     "x": 265,
     "y": 592,
     "r": 83,
     "cap": "우리 사진이 뒤집혀 있어… 오래된 사진이야"
    }
   ],
   "hearts": 3
  },
  "after": [
   {
    "bg": "bg_office",
    "who": "서윤",
    "face": "c_seoyun_shock",
    "t": "이 사진, 오늘 찍은 게 아니야. 그럼 도현 씨는 지금 어디에…?"
   },
   {
    "who": "서윤",
    "face": "c_seoyun_doubt",
    "t": "옥상 열쇠… 반지 상자… 옥상이야."
   },
   {
    "go": "toon"
   }
  ],
  "toon": [
   {
    "img": "t1_1",
    "b": [
     {
      "x": 0.62,
      "y": 0.82,
      "who": "서윤",
      "t": "…이게 다 뭐야?"
     }
    ]
   },
   {
    "img": "t1_2",
    "b": [
     {
      "x": 0.3,
      "y": 0.2,
      "who": "도현",
      "t": "서윤아…! 아직 준비가 덜 됐는데…"
     }
    ]
   },
   {
    "img": "t1_3",
    "b": [
     {
      "x": 0.72,
      "y": 0.16,
      "who": "서윤",
      "t": "설마… 나한테…?"
     },
     {
      "x": 0.5,
      "y": 0.86,
      "who": "도현",
      "t": "3년 동안 고마웠어. 나랑 결혼해 줄래?"
     }
    ]
   },
   {
    "img": "t1_4",
    "engrave": "J ♥ D",
    "b": [
     {
      "x": 0.5,
      "y": 0.14,
      "who": "",
      "t": "그런데, 반지 안쪽에 새겨진 이니셜은…"
     }
    ]
   }
  ],
  "next": {
   "title": "2화 · J는 누구인가",
   "t": "립스틱 명함의 주인, 한지아가 서윤의 꽃집에 찾아온다."
  }
 }
];
/* 시즌 3 공개 여부 (2026-12-01 대표 「시즌 3를 미리 제작좀 해놔」 — 공개는 대표가 정함)
   실서버(빌드가 심는 window.OAD_ENV 'prod' · 또는 oneaday.kr 계열 주소 중 test. 이 아닌 곳)에서는 닫힘 → 서재 시즌 3 탭은 '곧 공개' 카드만
   테스트 서버(OAD_ENV 'test') · 개발(OAD_ENV 'dev' · 로컬) 에서만 열림 · 공개할 때는 이 한 줄만 바꾸면 됨 */
export const S3_OPEN = (() => { try { if (window.OAD_ENV === 'prod') return false; const h = location.hostname || ''; if (/(^|\.)oneaday\.kr$/i.test(h) && !/^test\./i.test(h)) return false; return true; } catch { return false; } })();
EPISODES.push(...MORE, ...S2, ...(S3_OPEN ? S3 : []));
// 시즌 정보 (서재 탭 · 완결 문구) · pal: 시즌 색 (없으면 시즌 1·2 로즈 톤)
//   시즌 3 「그녀의 특종」 = 잉크 차콜 · 신문지 아이보리 · 암실 앰버 + 교정용 빨간 색연필 한 줄
export const SEASONS = [{ n: 1, title: '그 남자의 비밀', en: 'HIS SECRET', tag: '3주년 전날, 그가 거짓말을 시작했다', cover: 't1_2' }, { n: 2, title: '그 여자의 비밀', en: 'HER SECRET', tag: '12년 전 사라진 아버지, 그리고 한 통의 메시지', cover: 't11_2' },
  { n: 3, title: '그녀의 특종', en: 'HER SCOOP', tag: '특종 기자가 기사의 주인공이 됐다', cover: 't21_2', open: S3_OPEN, soon: '하나에게 온 검은 봉투. 7년 전 첫 특종의 진실이 곧 시작돼요.',
    pal: { bg: 0x1E1C1A, card: 0x2E2A25, cardOff: 0x26231F, line: 0xE0A042, lineOff: 0x4A4238, tab: 0xC8312B, tabOff: 0x2E2A25, sub: '#E8C98A', accent: '#E0A042', tag: 0xB8862E } }];
export const PAL0 = { bg: 0x2E1A2A, card: 0x4A2A44, cardOff: 0x3A2236, line: 0xE86A8E, lineOff: 0x5A3A52, tab: 0xE8628A, tabOff: 0x3A2236, sub: '#FFB6CB', accent: '#FFB6CB', tag: 0xE8628A };
export const palOf = n => (SEASONS[n - 1] && SEASONS[n - 1].pal) || PAL0;
export const seasonOf = ep => ep.season || 1;
export const epNo = ep => ep.sn || ep.no;
export const hero = ep => ep.hero || { n: '서윤', face: 'c_seoyun_doubt' };
