/* 역 설정 한 곳(12-11 B 첫 이정표 · 굽기 자동화 ①) — 역 하나 늘릴 때 게임 코드에서 고칠 곳은 이 표 하나
   전엔 main.js(ART_STA · INTRO · ARTPREV · HT_RULE) · art/baked.js(PAX_ST)에 흩어져 있었음
   판 배선은 realboards.js(tools/real/make_realboards.py 가 만듦) · 노선도 칸은 art/journey.js · 그림은 assets/track/<역>/ (tools/track_sync.sh)
   새 역 순서: tools/station/README.md

   칸 뜻
   - art      : 완성품 판(구운 판 · 옆 띠)이 있음 · false 면 회색 판(?artprev=1 일 때만 완성품 판 규칙으로 펴 봄 — 굽기 준비 측정)
   - road     : 건널목 길 · leafFall 가을 잎 · snowFall 눈발 · petalFall 봄 꽃잎 · rainFall 비(gamekit 0.9.6) · electric 전철(판 위 전동차 · 디젤 배기 없음)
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
    art: true, road: false, leafFall: 0, petalFall: 0.6, electric: true, rule: true,
    rowY: [0, 85, 170, 300, 460, 640, 790, 940, 1090],
    facts: '일본 야마나시현 · 후지큐선 끝역(해발 857m) · 호숫가<br>손님 없는 회송 열차는 인상선에서 방향을 바꿔 유치선에 재움',
    pax: { mix: { tourist: 1, tourist_w0: 2.5, tourist_w1: 2.5, tourist_w2: 2, tourist_w3: 2, parentchild: 2, youth: 2, hiker: 1, office: 0.5 } },
  },
  /* 다카오(12-11 대표 승인 · stations/takao.md): 섬식 2면 4선 + 가운데 통과선 · 지나가는 역(입구 위 · 나가는 곳 아래) · 초여름 장마
     굽기 전 = 회색 판(art: false) · 줄 높이: 접근 선(0~2.7줄) 촘촘 · 분기기 넷(2.7~5.1줄) 넓게 · 승강장(5.4~7.2줄) 길게 · 합류 넷(8.6~10.7줄) · 나가는 곳 11.6줄
     rule: 그림 카드 '통과선'(make_howto.mjs 장면 pass) — 굽기 전엔 회색 판 바탕으로 그림 · 구운 뒤 make_howto 다시 돌리면 구운 판에서 자름 */
  takao: {
    art: true, road: false, leafFall: 0, rainFall: 0.55, electric: true, rule: true,
    rowY: [0, 85, 170, 255, 400, 530, 660, 790, 930, 1030, 1130, 1230, 1320],
    facts: '일본 도쿄도 하치오지시 · 주오선 · 산과 도시 사이의 역<br>서지 않는 통과 열차는 승강장 사이 가운데 통과선으로',
    pax: { mix: { hiker: 5, office: 2, student: 2, youth: 1.5, grandpa: 1, grandma: 1, parentchild: 1 }, transfer: 0.3 },
  },
  /* 하이지마(12-12 총괄 배정 · stations/haijima.md): 3면 5선 + 승강장 사이 측선(화물 기관차 바꿔 달기) · 지나가는 역 · 한여름 오후
     굽기 전 = 회색 판(art: false) · 줄 높이는 다카오와 같은 꼴(접근 선 촘촘 · 분기기 넓게 · 승강장 길게 · 합류 · 나가는 곳 둘)
     새 규칙: 화물(T · 탱크차 · 느림)은 가운데 측선에서 기관차를 바꿔 단 뒤 왼쪽 아래 가선 없는 선(N)으로 · 전동차가 가선 없는 선으로 가면 잘못 도착
     rule: 그림 카드 '기관차 바꿔 달기'(make_howto.mjs 장면 swap · 굽기 전엔 회색 판 바탕) · 여름 아지랑이 · 매미는 gamekit 에 없음(GAPS) — 지금은 자연 효과 없음 */
  haijima: { colW: 175,
    art: true, road: false, leafFall: 0, electric: true, rule: true,
    /* 아지랑이(gamekit 0.9.8 · 아트 12-12): 세기 · 뜨거운 자갈 마당(판 미터 [x0, x1, y0, y1] — gamekit tools/track/examples/switchman/style.json stations.haijima.scenery.gravelFields 와 같게) */
    heatHaze: 0.6, hazeFields: [[-104, 102, -246, -100], [102, 134, -246, -6]],
    rowY: [0, 85, 170, 255, 400, 530, 660, 790, 930, 1030, 1130, 1230, 1320],
    facts: '일본 도쿄도 아키시마시 · 오메선 · 이쓰카이치선 · 하치코선이 모이는 교외 분기역<br>화물은 측선에서 디젤 기관차로 바꿔 달고 가선 없는 선으로',
    pax: { mix: { office: 4, student: 3, youth: 2, parentchild: 1.5, grandma: 1, grandpa: 1, hiker: 1 }, transfer: 0.4 },
  },
  /* 미타카(12-12 총괄 배정 · stations/mitaka.md): 섬식 3면 6선 · 완행선(파랑 1 · 2) + 급행선(빨강 3~6) · 오른쪽 차량기지 · 늦가을 밤 · 막차 무렵
     굽기 전 = 회색 판(art: false) · 줄 높이는 다카오 · 하이지마와 같은 꼴
     새 규칙 '접속': 깃발이 같은 빨강 한 쌍을 같은 섬 양쪽(3|4 · 5|6)에 함께 세우면 갈아탐 +200 · 놓쳐도 실패 아님(별 3 조건) · 막차 무리의 회송(K)은 차량기지로
     rule: 그림 카드 '접속'(make_howto.mjs 장면 connect) · 밤 판 — 색 대비는 회색 판 그대로(굽기 때 밤 조명 대비 검사) · 자연 효과 = 낙엽 몇 장 */
  mitaka: { colW: 135,
    art: true, road: false, leafFall: 0.3, electric: true, rule: true,
    cloudShadow: 0, grassWave: 0.2,   /* 밤 · 저녁 판: 낮 구름 그림자 끔 · 풀 물결 밝은 띠 1/5(12-12 총괄 — 판 위 사선 띠가 비처럼 보임) */
    rowY: [0, 85, 170, 255, 400, 530, 660, 790, 930, 1030, 1130, 1230, 1320],
    facts: '일본 도쿄도 미타카시 · 주오선 쾌속 · 각역 정차 · 지하철 직통이 만나는 섬식 3면 6선<br>쾌속끼리 같은 섬 양쪽에 함께 서서 갈아타게 하는 완급 접속 · 서쪽 차량기지',
    pax: { mix: { office: 5, student: 2, youth: 2.5, parentchild: 0.5, grandma: 0.5, grandpa: 0.5, hiker: 0 }, transfer: 0.6 },
  },
  /* 08 신주쿠(12-12 회색 판 · 겨울 저녁 러시 · 장 1 끝판): 새 규칙 러시(같은 색 승강장 여럿 · 막힘 지연) — 판 그림은 그림 담당 굽기 뒤 art: true */
  shinjuku: { colW: 130, sigBoard: true,   /* 신호 상황판(12-28 대표 '신주쿠에 넣기'): 신호 = 앞이 비었나 · 다가오는 열차 길만 색으로 · ?sigboard=0 이면 예전 화면 */
    art: true, road: false, leafFall: 0, electric: true, rule: true,
    cloudShadow: 0, grassWave: 0.2, sideFloor: '#262d40',   /* 밤 · 저녁 판: 낮 구름 그림자 끔 · 풀 물결 밝은 띠 1/5 · 옆 띠 아래 = 저녁 길 색(앞층 맨 아래 청록 풀 띠를 덮음 · 12-12 총괄) */
    facts: '일본 도쿄도 신주쿠구 · 하루 약 305만 명 · 세계에서 가장 붐비는 역(기네스)<br>섬식 8면 16선 · 주오 쾌속 · 특급이 여섯 선을 함께 쓰는 러시의 끝판',
    pax: { mix: { office: 6, student: 2, youth: 3, parentchild: 0.3, grandma: 0.3, grandpa: 0.3, hiker: 0 }, transfer: 0.7 },
  },
};
