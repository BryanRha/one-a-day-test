/* 자석 크레인 — 판 정의 · 항만 성장(upgrade.md) · 화면 없음(게임과 봇이 같이 씀)
   판 = { key, id, name, teach, base, cargos, pre, wind, limitSec, assist, order(의뢰), parts(추천) }
   cargos 원소: 'S' 또는 { t, dx(놓을 자리 오프셋), slot(정한 자리 번호) } */

const W = (a, ta, b, tb) => ({ a, ta, b, tb });

/* 훈련 8 — 명세 10.3 (모두 부두 기초 · 잠금 없음) */
export const TRAINING = [
  { id: 1, name: '첫 화물', teach: '매달린 화물은 스스로 멈추지 않아요 — 멎을 때 손을 떼요', cargos: ['S', 'S', 'S'], limitSec: 70, assist: 0.6, easy: 1.8, free: true },
  { id: 2, name: '멈추는 법', teach: '목표 앞에서 미리 줄이면 조용히 도착해요', cargos: ['S', 'S', 'S', 'S', 'S'], limitSec: 70, assist: 0.5, easy: 1.5, free: true },   /* 바람은 4단계부터(난이도 곡선: 새 요소 하나씩) */
  { id: 3, name: '정밀', teach: '흔들림이 멎을 때 놓아요 — 유리는 세게 닿으면 깨져요', cargos: ['S', 'G', 'S', 'G'], limitSec: 70, assist: 0.4, easy: 1.6, free: true },
  { id: 4, name: '바람', teach: '바람이 화물과 탑을 밀어요 — 바람 쪽으로 조금 기다려요', cargos: ['S', 'S', 'S', 'M', 'S', 'S'], wind: W(55, 6.5, 25, 1.2), limitSec: 85 },
  { id: 5, name: '기울어진 탑', teach: '자석 블록을 들고 N(당김) · S(밂)로 탑의 자석 블록을 옮겨요', cargos: ['M', 'S', 'M', 'S', 'S'], pre: [['S', 552], ['S', 566], ['S', 580]], limitSec: 80 },
  { id: 6, name: '무거운 추', teach: '납은 표시된 자리에 — 크게 흔들면 미끄러져요', cargos: ['S', { t: 'L', dx: -36 }, 'S', { t: 'L', dx: 36 }, 'G'], pre: [['S', 540], ['S', 540]], wind: W(45, 7.0, 20, 1.3), limitSec: 90 },
  { id: 7, name: '폭발 드럼', teach: '탑이 높으면 줄이 짧아 더 빨리 흔들려요 — 드럼은 살살', cargos: ['S', 'S', 'S', 'S', 'D', 'D', 'G'], pre: [['S', 540], ['S', 540]], wind: W(55, 5.8, 25, 1.1), limitSec: 100 },
  { id: 8, name: '무게 중심의 법칙', teach: '지금까지 배운 것 전부 — 아래가 버텨야 위가 서요', cargos: ['S', 'M', 'G', { t: 'L', dx: -40 }, 'S', 'D', 'G', 'S'], pre: [['S', 540]], wind: W(60, 6.8, 25, 1.4), limitSec: 120 },
].map((d) => ({ ...d, key: 't' + d.id, mode: 'train', base: 'pad' }));

/* 일감 — 실는 곳마다 4개 · 항만 레벨로 열림 (upgrade.md 3 · 4절) */
const sl = (t, slot) => ({ t, slot });
export const JOBS = [
  /* 트럭 짐칸 — 칸 2 · 높이 제한(위로 쌓을까 옆에 둘까) */
  /* ── 감아올리기(항만 Lv5에 열림 · variation.md 6절) — 줄 줄 '행'은 따로(row) · 판의 바닥은 아무 차종 ── */
  { key: 'h1', row: 'hoist', name: '줄 잡기', teach: '자석 단추를 누른 채 위아래로 — 가장 아래에서 풀고 양 끝에서 감으면 흔들림이 줄어요', base: 'pad', hoist: true, cargos: ['S', 'S', 'S', 'S'], wind: W(40, 6.5, 18, 1.2), limitSec: 90, order: { k: 'combo', n: 2, text: '정밀 연속 2' } },
  { key: 'h2', row: 'hoist', name: '짧은 줄 · 긴 줄', teach: '짧게 감으면 빨리 흔들려 멎는 순간이 잦고, 길게 풀면 낮게 내려 유리가 덜 깨져요', base: 'pad', hoist: true, cargos: ['S', 'G', 'S', 'G', 'S'], wind: W(30, 6.8, 15, 1.2), limitSec: 100, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'h3', row: 'hoist', name: '출렁이는 배에서 감기', teach: '배 출렁임과 흔들림이 겹칠 때 — 감아서 박자를 맞춰요', base: 'deck', hoist: true, cargos: ['S', 'S', 'G', 'S', 'S'], limitSec: 110, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  /* ── 크레인 종류(variation.md 7절) — 이 줄의 일감은 그 크레인으로 고정 · 열린 뒤엔 정비에서 아무 일감에나 바꿔 들고 감 ── */
  { key: 'tw1', row: 'craneTower', name: '높은 지브', teach: '지브가 높아 줄이 길어요 — 느리고 크게 흔들려요 · 미리 천천히 몰아요', base: 'pad', crane: 'tower', cargos: ['S', 'S', 'S', 'S', 'S'], wind: W(25, 7, 12, 1.2), limitSec: 110, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  { key: 'tw2', row: 'craneTower', name: '하중표', teach: '기둥에서 멀수록 가벼운 것만 — 납은 왼쪽 칸에', base: 'flatbed', crane: 'tower', fleet: 2, cargos: ['S', 'L', 'S', 'L', 'S'], limitSec: 130, order: { k: 'noOverload', text: '과적 없이' } },
  { key: 'tw3', row: 'craneTower', name: '높이 쌓기', teach: '갠트리로는 못 닿는 높이 — 긴 줄로 끝까지', base: 'pad', crane: 'tower', pre: [['S', 540], ['S', 540], ['S', 540], ['S', 540], ['S', 540]], cargos: ['S', 'S', 'S', 'S'], limitSec: 120, order: { k: 'noCollapse', text: '무너지지 않게' } },
  { key: 'sh1', row: 'craneShip', name: '선박 크레인', teach: '크레인이 배와 같이 출렁여요 — 출렁임과 흔들림이 같이 멎을 때', base: 'pad', crane: 'ship', cargos: ['S', 'S', 'S', 'S'], limitSec: 100, order: { k: 'combo', n: 2, text: '정밀 연속 2' } },
  { key: 'sh2', row: 'craneShip', name: '배에서 트럭으로', teach: '출렁이는 크레인 · 들어오는 트럭 — 트럭이 서면 박자를 봐요', base: 'truck', crane: 'ship', fleet: 2, cargos: ['S', 'S', 'G', 'S'], limitSec: 110, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'sh3', row: 'craneShip', name: '배에서 배로', teach: '크레인도 갑판도 출렁 — 둘이 같은 쪽으로 기울 때', base: 'deck', crane: 'ship', cargos: ['S', 'S', 'S', 'S'], limitSec: 120, order: { k: 'combo', n: 2, text: '정밀 연속 2' } },
  { key: 'k1', name: '첫 트럭', teach: '짐칸은 두 칸 — 높이 제한선 아래로 · 트럭은 40톤까지', base: 'truck', cargos: ['S', 'S', 'S'], limitSec: 70, order: { k: 'noOver', text: '높이 제한 안에 전부' } },
  { key: 'k2', name: '유리 납품', teach: '유리는 아래 칸에 — 위에 무거운 걸 얹으면 위험해요', base: 'truck', cargos: ['S', 'G', 'S', 'G'], limitSec: 75, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'k3', name: '강풍 하역장', teach: '강풍 — 돌풍 예보가 뜨면 기다렸다가 잔잔할 때 놓아요', base: 'truck', cargos: ['S', 'M', 'S', 'G'], weather: 'gale', galeDir: 1, limitSec: 85, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  { key: 'k4', name: '납 두 덩이', teach: '납은 26톤 — 두 덩이는 한 트럭(40톤)에 못 실어요 · 출발로 다음 트럭에', base: 'truck', fleet: 2, cargos: ['L', 'S', 'L', 'G'], limitSec: 100, order: { k: 'noOverload', text: '과적 없이' } },
  /* 화차 — 칸이 차면 열차가 덜컹 움직임 */
  { key: 'r1', name: '첫 화차', teach: '한 칸에 두 개 — 칸이 차면 열차가 덜컹 움직여요', base: 'train', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], limitSec: 90, order: { k: 'noCollapse', text: '덜컹에도 안 무너지게' } },
  { key: 'r2', name: '유리 칸', teach: '덜컹일 때 위가 흔들려요 — 유리는 위에, 가운데에', base: 'train', cargos: ['S', 'G', 'S', 'G', 'S', 'S'], limitSec: 95, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'r3', name: '특대 강관', teach: '강관은 넓고 무거워요 — 칸 가운데에 바닥으로', base: 'train', cargos: ['X', 'S', 'X', 'S', 'S', 'G'], wind: W(40, 6.9, 18, 1.3), limitSec: 100, order: { k: 'pins', n: 3, text: '정밀 3개' } },
  { key: 'r4', name: '비 오는 드럼 열차', teach: '비 — 닿을 때 옆으로 흐르면 미끄러져요 · 드럼은 살살', base: 'train', cargos: ['S', 'D', 'S', 'D', 'S', 'G'], weather: 'rain', limitSec: 100, order: { k: 'noBreak', text: '아무것도 깨지 않고' } },
  /* 배 갑판 — 기우뚱(흔들림이 멎는 순간과 갑판이 수평인 순간을 겹치기) */
  { key: 'd1', name: '첫 배', teach: '갑판이 천천히 기울어요 — 수평일 때 놓으면 안전해요', base: 'deck', cargos: ['S', 'S', 'S', 'S'], limitSec: 80, order: { k: 'level', n: 2, text: '갑판 수평일 때 정밀 2' } },
  { key: 'd2', name: '유리 선적', teach: '기울 때 놓으면 탑이 같이 기울어요', base: 'deck', cargos: ['S', 'G', 'S', 'S', 'G'], limitSec: 90, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'd3', name: '강관 선적', teach: '강관은 넓어서 기울기에 버텨요 — 바닥으로', base: 'deck', cargos: ['X', 'S', 'S', 'M', 'S'], wind: W(45, 6.6, 20, 1.2), limitSec: 95, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  { key: 'd4', name: '폭풍 전야', teach: '바람과 파도가 같이 와요 — 둘이 멎는 순간을 노려요', base: 'deck', cargos: ['S', 'S', 'L', 'S', 'G'], wind: W(65, 6.3, 28, 1.3), limitSec: 105, order: { k: 'noCollapse', text: '무너지지 않고' } },
  /* 컨테이너 운반차 — 홈에 딱(고정) · 한 대에 하나 · 고정 안 되면 출발 때 밀림 */
  { key: 'c1', name: '첫 운반차', teach: '운반차는 컨테이너 하나 — 홈에 딱 맞으면 고정돼요', base: 'chassis', fleet: 4, cargos: ['S', 'S', 'S', 'S'], limitSec: 80, order: { k: 'locks', n: 3, text: '고정 3번' } },
  { key: 'c2', name: '비 오는 부두', teach: '비 — 닿을 때 옆으로 흐르면 홈을 지나쳐요 · 완전히 멈춰서', base: 'chassis', fleet: 5, cargos: ['S', 'S', 'S', 'S', 'S'], weather: 'rain', limitSec: 95, order: { k: 'locks', n: 4, text: '고정 4번' } },
  { key: 'c3', name: '강풍 부두', teach: '돌풍 사이 잔잔할 때 — 고정 안 된 컨테이너는 출발 때 밀려요', base: 'chassis', fleet: 5, cargos: ['S', 'S', 'S', 'S', 'S'], weather: 'gale', galeDir: -1, limitSec: 100, order: { k: 'noLoose', text: '밀린 컨테이너 없이' } },
  { key: 'c4', name: '줄지어 오는 운반차', teach: '연달아 와요 — 고정과 정밀을 이어서', base: 'chassis', fleet: 6, cargos: ['S', 'S', 'S', 'S', 'S', 'S'], wind: W(40, 6.7, 18, 1.3), limitSec: 110, order: { k: 'combo', n: 4, text: '정밀 연속 4' } },
  /* 무개차 — 옆벽 안으로 · 벽에 걸리면 튕김 · 칸마다 36톤 */
  { key: 'o1', name: '첫 무개차', teach: '옆벽 안으로 떨어뜨려요 — 벽에 걸리면 튕겨요', base: 'gondola', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], limitSec: 90, order: { k: 'noWall', text: '벽에 안 닿게' } },
  { key: 'o2', name: '유리 무개차', teach: '유리 · 드럼은 벽에 닿으면 깨져요 — 가운데로', base: 'gondola', cargos: ['S', 'G', 'S', 'D', 'S', 'G'], limitSec: 95, order: { k: 'noBreak', text: '아무것도 깨지 않고' } },
  { key: 'o3', name: '납 화차', teach: '칸마다 36톤 — 납(26)과 컨테이너(12)는 넘어요 · 출발로 다음 칸', base: 'gondola', cars: 5, cargos: ['S', 'L', 'S', 'S', 'L', 'S'], limitSec: 110, order: { k: 'noOverload', text: '과적 없이' } },
  { key: 'o4', name: '비 오는 무개차', teach: '비 — 벽 안에서도 미끄러져 벽에 닿아요', base: 'gondola', cargos: ['S', 'G', 'S', 'S', 'D', 'S'], weather: 'rain', limitSec: 100, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  /* 작은 연안선 — 앞 · 뒤 두 칸 · 짐이 한쪽이면 기욺 */
  { key: 'n1', name: '첫 연안선', teach: '한쪽에만 실으면 배가 기울어요 — 앞 · 뒤 번갈아', base: 'coaster', cargos: ['S', 'S', 'S', 'S'], limitSec: 85, order: { k: 'heel', max: 1.5, text: '배를 수평으로(1.5° 안)' } },
  { key: 'n2', name: '납 싣는 배', teach: '납은 무거워요 — 반대쪽에 컨테이너 둘로 맞춰요', base: 'coaster', cargos: ['S', 'L', 'S', 'G'], limitSec: 90, order: { k: 'heel', max: 2.5, text: '배를 수평으로(2.5° 안)' } },
  { key: 'n3', name: '비 오는 연안', teach: '비와 기울기 — 기운 쪽으로 미끄러져요', base: 'coaster', cargos: ['S', 'S', 'G', 'S', 'S'], weather: 'rain', limitSec: 95, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'n4', name: '강풍 연안', teach: '돌풍에 배까지 기울면 탑이 버티기 어려워요', base: 'coaster', cargos: ['S', 'L', 'S', 'M'], weather: 'gale', galeDir: 1, limitSec: 100, order: { k: 'noCollapse', text: '무너지지 않게' } },
  /* ── 그다음 차종(항만 Lv9~14 · variation.md 3절) ── */
  /* 평판 트레일러 — 앞뒤 축(한쪽 32톤) · 칸 셋 */
  { key: 'f1', name: '긴 트레일러', teach: '무거운 건 가운데 — 한쪽 끝에 몰면 그쪽 축이 내려앉아요', base: 'flatbed', cargos: ['S', 'L', 'S', 'G'], limitSec: 90, order: { k: 'noOverload', text: '축 과적 없이' } },
  { key: 'f2', name: '강관 두 대분', teach: '60톤이 넘으면 출발로 다음 트레일러에', base: 'flatbed', fleet: 2, cargos: ['X', 'S', 'L', 'S', 'X', 'S'], limitSec: 120, order: { k: 'noOverload', text: '과적 없이' } },
  { key: 'f3', name: '빗속 트레일러', teach: '비 — 긴 짐칸에서도 미끄러지면 끝 칸으로 흘러요', base: 'flatbed', cargos: ['S', 'L', 'S', 'G'], weather: 'rain', limitSec: 100, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  /* 2단 화차 — 낮은 우물 · 두 층 모두 홈 */
  { key: 'w1', name: '2단 화차', teach: '우물은 컨테이너가 겨우 들어가요 — 아래도 위도 홈에 딱', base: 'well', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], limitSec: 100, order: { k: 'locks', n: 4, text: '고정 4번' } },
  { key: 'w2', name: '바람 부는 2단', teach: '위층이 고정 안 되면 덜컹 때 밀려요', base: 'well', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], wind: W(50, 6.5, 22, 1.2), limitSec: 110, order: { k: 'noLoose', text: '밀린 컨테이너 없이' } },
  { key: 'w3', name: '눈 오는 2단', teach: '눈 — 줄이 무거워 흔들림이 덜 잦아들어요 · 미리 줄이고 오래 기다려요', base: 'well', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], weather: 'snow', limitSec: 120, order: { k: 'locks', n: 4, text: '고정 4번' } },
  /* 탱크차 섞인 열차 — 못 싣는 차를 보내기 */
  { key: 'q1', name: '탱크차 섞인 열차', teach: '탱크차엔 못 실어요 — 기다리면 지나가고, 출발로 바로 넘겨요', base: 'mixed', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], limitSec: 100, order: { k: 'noSpill', text: '탱크차에 안 떨어뜨리고' } },
  { key: 'q2', name: '유리 열차', teach: '탱크차가 지나가는 덜컹 — 유리는 멈춘 뒤에', base: 'mixed', cargos: ['S', 'G', 'S', 'S', 'G', 'S'], limitSec: 105, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'q3', name: '안개 열차', teach: '안개 — 가까이 가야 칸이 보여요', base: 'mixed', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], weather: 'fog', limitSec: 110, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  /* 바지선 — 넓고 크게 출렁임 · 셋에 나눠 */
  { key: 'b1', name: '첫 바지선', teach: '넓지만 크게 기울어요 — 셋에 나눠 수평으로', base: 'barge', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], limitSec: 110, order: { k: 'heel', max: 1.5, text: '배를 수평으로(1.5° 안)' } },
  { key: 'b2', name: '납 바지선', teach: '납은 가운데 칸에', base: 'barge', cargos: ['S', 'L', 'S', 'S', 'L', 'S'], limitSec: 120, order: { k: 'heel', max: 2, text: '배를 수평으로(2° 안)' } },
  { key: 'b3', name: '강풍 바지선', teach: '돌풍과 출렁임이 겹치지 않을 때', base: 'barge', cargos: ['S', 'S', 'G', 'S', 'S', 'S'], weather: 'gale', galeDir: -1, limitSec: 130, order: { k: 'noCollapse', text: '무너지지 않게' } },
  /* 컨테이너선 — 출렁이는 홈에 정확히 */
  { key: 'x1', name: '컨테이너선', teach: '칸마다 노란 셀 기둥 — 출렁이는 홈에 딱', base: 'boxship', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], limitSec: 110, order: { k: 'locks', n: 4, text: '고정 4번' } },
  { key: 'x2', name: '빗속 선적', teach: '비 — 옆으로 흐르면 홈을 지나쳐요', base: 'boxship', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], weather: 'rain', limitSec: 120, order: { k: 'locks', n: 4, text: '고정 4번' } },
  { key: 'x3', name: '눈 오는 선적', teach: '눈 — 흔들림이 오래가요 · 출렁임과 같이 기다려요', base: 'boxship', cargos: ['S', 'S', 'S', 'S', 'S', 'S'], weather: 'snow', limitSec: 130, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  /* 끌려가는 바지선 — 지나감 + 출렁임 */
  { key: 'y1', name: '끌려가는 바지선', teach: '예인선이 끌고 가요 — 앞질러 놓되 출렁임도 보며', base: 'tow', cargos: ['S', 'S', 'S', 'S', 'S'], limitSec: 90, order: { k: 'all', text: '전부 실어 보내기' } },
  { key: 'y2', name: '안개 속 바지선', teach: '안개 — 바지선이 가까이 와야 보여요', base: 'tow', cargos: ['S', 'S', 'S', 'S', 'S'], weather: 'fog', limitSec: 95, order: { k: 'all', text: '전부 실어 보내기' } },
  { key: 'y3', name: '유리 바지선', teach: '움직이며 기우는 바닥 — 유리는 수평일 때', base: 'tow', cargos: ['S', 'G', 'S', 'S', 'G'], limitSec: 95, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  /* 움직이는 트럭 — 지나가는 동안 앞질러 겨냥 */
  { key: 'm1', name: '지나가는 트럭', teach: '트럭이 지나가요 — 떨어지는 동안 갈 거리만큼 앞에 놓아요', base: 'mover', cargos: ['S', 'S', 'S', 'S'], limitSec: 70, order: { k: 'all', text: '전부 실어 보내기' } },
  { key: 'm2', name: '유리 배달', teach: '움직이는 짐칸에도 유리는 살살', base: 'mover', cargos: ['S', 'G', 'S', 'G'], limitSec: 70, order: { k: 'noBreak', text: '유리를 깨지 않고' } },
  { key: 'm3', name: '바람 속 배달', teach: '바람과 트럭이 같은 쪽이면 덜 앞질러요', base: 'mover', cargos: ['S', 'M', 'S', 'S', 'G', 'S'], wind: W(50, 6.4, 22, 1.2), limitSec: 85, order: { k: 'combo', n: 3, text: '정밀 연속 3' } },
  { key: 'm4', name: '마지막 배달', teach: '지금까지 배운 것 전부', base: 'mover', cargos: ['S', 'L', 'S', 'G', 'S', 'D'], wind: W(40, 7.1, 20, 1.3), limitSec: 95, order: { k: 'all', text: '전부 실어 보내기' } },
].map((d, i) => ({ ...d, mode: 'job', id: 9 + i }));

export const LEVELS = [...TRAINING, ...JOBS];
export const byKey = (k) => LEVELS.find((d) => d.key === k) || TRAINING[0];

/* 항만 넓히기 — 누적 실적(kit xp)으로 열림 · 줄지 않음 */
export const PORT = [
  { lv: 1, xp: 0, name: '빈 부두', adds: [], opens: [], parts: [] },
  { lv: 2, xp: 150, name: '컨테이너 야적장', adds: ['yard'], opens: ['truck'], parts: ['motor.fast'] },
  { lv: 3, xp: 350, name: '운반차 대기선', adds: ['yard'], opens: ['chassis'], parts: [] },
  { lv: 4, xp: 600, name: '붉은 창고', adds: ['yard', 'shed'], opens: ['train'], parts: ['cable.short'] },
  { lv: 5, xp: 900, name: '화물 선로', adds: ['yard', 'shed'], opens: ['gondola', 'hoist'], parts: [] },
  { lv: 6, xp: 1250, name: '큰 배가 드는 부두', adds: ['yard', 'shed', 'ship'], opens: ['deck'], parts: ['mag.strong'] },
  { lv: 7, xp: 1650, name: '연안 부두', adds: ['yard', 'shed', 'ship'], opens: ['coaster', 'craneTower'], parts: ['crane.tower'] },
  { lv: 8, xp: 2100, name: '등대 항만', adds: ['yard', 'shed', 'ship', 'light'], opens: ['mover'], parts: ['mag.light', 'motor.fine'] },
  { lv: 9, xp: 2450, name: '긴 짐 부두', adds: ['yard', 'shed', 'ship', 'light'], opens: ['flatbed'], parts: [] },
  { lv: 10, xp: 2800, name: '복선 화물역', adds: ['yard', 'shed', 'ship', 'light'], opens: ['well', 'craneShip'], parts: ['crane.ship'] },
  { lv: 11, xp: 3150, name: '유류 부두', adds: ['yard', 'shed', 'ship', 'light'], opens: ['mixed'], parts: [] },
  { lv: 12, xp: 3500, name: '바지선 정박지', adds: ['yard', 'shed', 'ship', 'light'], opens: ['barge'], parts: [] },
  { lv: 13, xp: 3900, name: '컨테이너 터미널', adds: ['yard', 'shed', 'ship', 'light'], opens: ['boxship'], parts: [] },
  { lv: 14, xp: 4300, name: '큰 항구', adds: ['yard', 'shed', 'ship', 'light'], opens: ['tow'], parts: [] },
];
export const portOf = (xp) => { let p = PORT[0]; for (const q of PORT) if (xp >= q.xp) p = q; return p; };
export const nextPort = (xp) => PORT.find((q) => q.xp > xp) || null;
/* 일감이 놓이는 줄(감아올리기 일감은 바닥이 부두라도 '감아올리기' 줄) */
export const jobRow = (d) => d.row || d.base;
export const baseOpen = (base, xp) => base === 'pad' || PORT.some((q) => xp >= q.xp && q.opens.includes(base));
export const partOpen = (slot, id, xp) => id === 'std' || PORT.some((q) => xp >= q.xp && q.parts.includes(slot + '.' + id));

/* 의뢰 판정 — 결과 요약(sum)으로 */
export function orderMet(def, sum) {
  const o = def.order; if (!o || !sum.clear) return false;
  switch (o.k) {
    case 'noOver': return !sum.overs;
    case 'noBreak': return !sum.breaks && !sum.explodes;
    case 'noSlip': return !sum.slips;
    case 'noCollapse': return !sum.collapsed;
    case 'combo': return sum.maxCombo >= o.n;
    case 'pins': return sum.precision >= o.n;
    case 'level': return sum.levelPins >= o.n;
    case 'all': return sum.delivered === sum.total;
    case 'noOverload': return !sum.overloads;
    case 'locks': return sum.locks >= o.n;
    case 'noLoose': return !sum.looses;
    case 'noWall': return !sum.walls;
    case 'noSpill': return !sum.spills;
    case 'heel': return sum.heel <= o.max;
    default: return false;
  }
}
/* 실적 = 점수 ÷ 40 + 의뢰 보너스(훈련 1~3 은 작게) */
export function xpOf(def, sum, met) {
  if (!sum.delivered) return 0;
  return Math.max(1, Math.round(Math.max(0, sum.score) / 40)) + (met ? 15 : 0) + 20 * (sum.rare || 0);
}

/* 특대 화물(가끔 · 희소성 — 대표 12-11): 일감 판 15% 확률로 화물 하나가 특대(점수 2배 · 실적 +20) · 트럭은 높이 제한 때문에 빼고
   어디에 넣어도 참조 봇이 깨는지는 stage_bot '특대' 절이 확인 */
export const RARE = { chance: 0.15, xp: 20 };
export function withRare(def, rnd = Math.random, force = false) {
  if (def.mode !== 'job' || def.base === 'truck' || def.base === 'chassis' || def.base === 'well' || def.base === 'boxship' || (!force && rnd() >= RARE.chance)) return def;
  const n = def.cargos.length, at = 2 + Math.floor(rnd() * Math.max(1, n - 3));
  const cargos = def.cargos.slice(); cargos[at] = { t: 'X', rare: true };
  return { ...def, cargos, rareAt: at };
}
