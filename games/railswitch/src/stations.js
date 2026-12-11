/* 역 설정 한 곳(12-11 B 첫 이정표 · 굽기 자동화 ①) — 역 하나 늘릴 때 게임 코드에서 고칠 곳은 이 표 하나
   전엔 main.js(ART_STA · INTRO · ARTPREV · HT_RULE) · art/baked.js(PAX_ST)에 흩어져 있었음
   판 배선은 realboards.js(tools/real/make_realboards.py 가 만듦) · 노선도 칸은 art/journey.js · 그림은 assets/track/<역>/ (tools/track_sync.sh)
   새 역 순서: tools/station/README.md

   칸 뜻
   - art      : 완성품 판(구운 판 · 옆 띠)이 있음 · false 면 회색 판(?artprev=1 일 때만 완성품 판 규칙으로 펴 봄 — 굽기 준비 측정)
   - road     : 건널목 길 · leafFall 가을 잎 · snowFall 눈발 · petalFall 봄 꽃잎(gamekit 0.9.6) · electric 전철(판 위 전동차 · 디젤 배기 없음)
   - rowY     : 그 역만의 줄 높이(없으면 기본) — 가장 작은 가로(882×344)에서도 누름 자리 44px 띄우게
   - facts    : 역 소개 한 줄(HTML · null = index.html 글 그대로)
   - rule     : 그 역 새 규칙 설명 카드가 있음(assets/howto/howto.json 의 rule 칸)
   - pax      : 승객 구성(공용 그림 8종 + 색 변형 tourist_w0~3) · transfer = 갈아타는 줄 비율 */
export const PAX_MIX = { hiker: 3, grandma: 3, student: 3, grandpa: 2, parentchild: 1, tourist: 1, office: 1, youth: 1 };

export const STATIONS = {
  nobeyama: {
    art: true, road: true, leafFall: 0, facts: null, rule: true,
    pax: { mix: PAX_MIX },
  },
  /* 오쓰키: 7 → 8줄(분기기 8 · 11)을 210u 로 넓힘(tools/track/otsuki_map.json 과 같은 수) */
  otsuki: {
    art: true, road: false, leafFall: 0.6, electric: true, rule: true,
    rowY: [0, 85, 170, 255, 340, 425, 540, 690, 900, 1020, 1140, 1260],
    facts: '일본 야마나시현 · 주오선에서 후지큐선이 갈라지는 역<br>산 사이 골짜기 · 가을',
    pax: { mix: { office: 4, student: 3, hiker: 3, youth: 2, tourist: 1, grandma: 1, grandpa: 1 }, transfer: 0.4 },
  },
  /* 후지산: 접근 선(0~2줄) 촘촘히 · 목(3~5줄 · 분기기 6 · 7)은 넓게 · 승강장(6.5 → 8줄)은 길게(막다른 선 · 6칸이 서는 3번선) */
  fujisan: {
    art: true, road: false, leafFall: 0, snowFall: 0.55, electric: true, rule: true,
    rowY: [0, 85, 170, 300, 460, 640, 790, 940, 1090],
    facts: '일본 야마나시현 · 후지산 기슭의 막다른 종착역(해발 809m)<br>들어온 열차가 방향을 바꿔 같은 길로 다시 나감',
    pax: { mix: { tourist: 1, tourist_w0: 2, tourist_w1: 2, tourist_w2: 1.5, tourist_w3: 1.5, parentchild: 2, youth: 2, office: 1, grandma: 1, hiker: 0.5 } },
  },
  /* 가와구치코(12-11 대표 승인 · stations/kawaguchiko.md): 후지산 판을 이어받은 끝역 + 인상선(오른쪽 아래) + 유치선 2(오른쪽 위)
     굽기 전 = 회색 판(art: false) · 줄 높이는 후지산과 같은 꼴(위 접근 선 촘촘 · 목 넓게 · 승강장 길게) */
  kawaguchiko: {
    art: true, road: false, leafFall: 0, petalFall: 0.6, electric: true, rule: false,   /* rule: 굽기 뒤 설명 카드(구운 판 자르기) 만들고 true */
    rowY: [0, 85, 170, 300, 460, 640, 790, 940, 1090],
    facts: '일본 야마나시현 · 후지큐선 끝역(해발 857m) · 호숫가<br>손님 없는 회송 열차는 인상선에서 방향을 바꿔 유치선에 재움',
    pax: { mix: { tourist: 1, tourist_w0: 2.5, tourist_w1: 2.5, tourist_w2: 2, tourist_w3: 2, parentchild: 2, youth: 2, hiker: 1, office: 0.5 } },
  },
};
