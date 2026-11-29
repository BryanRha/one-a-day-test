// 스트레스 차차차 전용 아이콘 (코드 아트 · QA 시트 11-29 차차차 4 '게임과 안 맞는 아이콘')
//   이모지 · 마녀 게임에서 빌린 범용 아이콘 대신 '도로 · 차고 · 레이스' 그림으로 다시 그림
//   화풍: 게임 UI 와 같은 남색 굵은 테두리(#1E2A52) + 밝은 단색 + 위쪽 하이라이트 · 둥근 끝
//   만들어지는 텍스처 (192×192, 둥근 단추 배경만 220×220)
//     ic_help 게임 방법(노란 마름모 도로 표지판 '?') · ic_trophy 명예의 전당(체크무늬 띠 우승컵) · ic_spray 스킨(스프레이 페인트)
//     ic_wrench 설정(차고 렌치) · ic_garage 차고로(셔터 차고) · ic_uturn 다시 달리기(U턴 표지판) · ic_pause 잠시 멈춤
//     ic_road 최고 거리(뻗은 도로) · ic_fever 피버(불꽃) · ic_light 오늘의 팁(초록 신호등) · ic_ad 광고(작은 TV 화면)
//     ic_medal1~3 순위 메달(금 · 은 · 동 + 체크무늬 리본) · rbtn / rbtn_pressed 둥근 단추 바탕(남색 + 노란 테)
const INK = '#1E2A52', S = 192;
export const ICONS = ['ic_help', 'ic_trophy', 'ic_spray', 'ic_wrench', 'ic_garage', 'ic_uturn', 'ic_pause', 'ic_road', 'ic_fever', 'ic_light', 'ic_ad', 'ic_medal1', 'ic_medal2', 'ic_medal3'];

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
/* 칠하고 굵은 테두리 */
function ink(g, fill, lw = 10) { g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
/* 위쪽 하이라이트 (반투명 흰 띠) */
function shine(g, x, y, w, h, a = 0.45) { g.save(); g.globalAlpha = a; g.fillStyle = '#FFFFFF'; rr(g, x, y, w, h, h / 2); g.fill(); g.restore(); }

const DRAW = {
  ic_help(g) {
    g.save(); g.translate(96, 96); g.rotate(Math.PI / 4); rr(g, -60, -60, 120, 120, 18); ink(g, '#FFC93C', 11);
    rr(g, -48, -48, 96, 96, 10); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.restore();
    g.fillStyle = INK; g.font = '96px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 96, 102);
  },
  ic_trophy(g) {
    /* 손잡이 */
    g.lineWidth = 22; g.strokeStyle = INK; g.beginPath(); g.arc(46, 70, 26, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(146, 70, 26, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
    g.lineWidth = 10; g.strokeStyle = '#FFD23F'; g.beginPath(); g.arc(46, 70, 26, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(146, 70, 26, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
    /* 받침 · 기둥 */
    rr(g, 52, 150, 88, 28, 8); ink(g, '#FF8A1F'); rr(g, 82, 118, 28, 36, 6); ink(g, '#FFD23F');
    /* 잔 */
    const cup = () => { g.beginPath(); g.moveTo(40, 32); g.lineTo(152, 32); g.bezierCurveTo(152, 96, 132, 128, 96, 128); g.bezierCurveTo(60, 128, 40, 96, 40, 32); g.closePath(); };
    cup(); g.fillStyle = '#FFD23F'; g.fill();
    /* 체크무늬 띠 (레이스 깃발) */
    g.save(); cup(); g.clip(); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#FFFFFF' : INK; g.fillRect(40 + i * 14, 62 + j * 14, 14, 14); } g.restore();
    cup(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke();
    shine(g, 54, 40, 22, 16, 0.6);
  },
  ic_spray(g) {
    /* 뿌린 물감 방울 */
    [['#3FD0FF', 28, 46, 12], ['#FFE14D', 18, 78, 9], ['#FF6FB5', 44, 22, 8], ['#3FD0FF', 12, 34, 6], ['#FFE14D', 50, 64, 6]].forEach(([c, x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); ink(g, c, 5); });
    g.save(); g.translate(112, 104); g.rotate(0.22);
    rr(g, -40, -46, 80, 116, 18); ink(g, '#FF6FB5');                       /* 통 */
    rr(g, -40, -4, 80, 28, 0); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();   /* 띠 */
    rr(g, -26, -76, 52, 34, 10); ink(g, '#D8DEEA');                       /* 뚜껑 */
    rr(g, -52, -72, 30, 18, 6); ink(g, '#D8DEEA', 8);                     /* 분사구 */
    shine(g, -30, -38, 14, 36, 0.5);
    g.restore();
  },
  ic_wrench(g) {
    /* 차고 렌치: 굵은 테두리를 먼저 그리고 같은 모양을 칠해 한 덩어리로 · 입은 남색 홈 + 안쪽을 비움 */
    g.save(); g.translate(96, 96); g.rotate(-Math.PI / 4);
    const shape = () => { rr(g, -21, -34, 42, 124, 21); g.moveTo(48, -54); g.arc(0, -54, 48, 0, Math.PI * 2); };
    g.beginPath(); shape(); g.lineWidth = 20; g.strokeStyle = INK; g.stroke();
    g.beginPath(); shape(); g.fillStyle = '#FFD23F'; g.fill();
    g.fillStyle = INK; rr(g, -24, -112, 48, 66, 8); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.fillRect(-14, -120, 28, 66); g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.arc(0, 66, 9, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
    shine(g, -11, -20, 9, 70, 0.6);
    g.restore();
  },
  ic_garage(g) {
    g.beginPath(); g.moveTo(16, 84); g.lineTo(96, 24); g.lineTo(176, 84); g.lineTo(176, 172); g.lineTo(16, 172); g.closePath(); ink(g, '#FFF3C2');
    g.beginPath(); g.moveTo(8, 88); g.lineTo(96, 20); g.lineTo(184, 88); g.lineWidth = 22; g.strokeStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.lineWidth = 10; g.strokeStyle = '#E84A5F'; g.stroke();
    rr(g, 44, 92, 104, 80, 6); ink(g, '#8FA2C8', 8);                        /* 셔터 */
    g.lineWidth = 5; g.strokeStyle = INK; for (let y = 110; y < 170; y += 16) { g.beginPath(); g.moveTo(48, y); g.lineTo(144, y); g.stroke(); }
    g.fillStyle = '#FFE14D'; rr(g, 84, 56, 24, 22, 4); g.fill(); g.lineWidth = 5; g.stroke();   /* 창 */
  },
  ic_uturn(g) {
    g.beginPath(); g.arc(96, 96, 84, 0, Math.PI * 2); ink(g, '#2F6FE0');
    g.beginPath(); g.arc(96, 96, 70, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = '#FFFFFF'; g.stroke();
    /* U턴 화살표: 오른쪽 위로 → 둥글게 → 왼쪽 아래로 */
    const path = () => { g.beginPath(); g.moveTo(120, 140); g.lineTo(120, 86); g.arc(96, 86, 24, 0, Math.PI, true); g.lineTo(72, 120); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    path(); g.lineWidth = 30; g.strokeStyle = INK; g.stroke(); path(); g.lineWidth = 18; g.strokeStyle = '#FFFFFF'; g.stroke();
    g.beginPath(); g.moveTo(46, 112); g.lineTo(98, 112); g.lineTo(72, 150); g.closePath(); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
  },
  ic_pause(g) {
    rr(g, 50, 40, 34, 112, 12); ink(g, '#FFFFFF', 9); rr(g, 108, 40, 34, 112, 12); ink(g, '#FFFFFF', 9);
  },
  ic_road(g) {
    g.beginPath(); g.arc(96, 96, 84, 0, Math.PI * 2); ink(g, '#7CD36A');
    g.save(); g.beginPath(); g.arc(96, 96, 79, 0, Math.PI * 2); g.clip();
    g.beginPath(); g.moveTo(78, 14); g.lineTo(114, 14); g.lineTo(170, 186); g.lineTo(22, 186); g.closePath(); g.fillStyle = '#4A5068'; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke();
    g.fillStyle = '#FFE14D'; [[30, 6, 14], [70, 9, 22], [124, 12, 34]].forEach(([y, w, h]) => g.fillRect(96 - w / 2, y, w, h));
    g.restore();
    g.beginPath(); g.arc(96, 96, 84, 0, Math.PI * 2); g.lineWidth = 10; g.strokeStyle = INK; g.stroke();
  },
  ic_fever(g) {
    const flame = (s, c) => { g.save(); g.translate(96, 176); g.scale(s, s); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-74, -6, -74, -84, -26, -120); g.bezierCurveTo(-30, -84, -6, -76, -2, -96); g.bezierCurveTo(8, -128, 30, -150, 26, -170); g.bezierCurveTo(80, -128, 82, -40, 58, -18); g.bezierCurveTo(46, -4, 24, 0, 0, 0); g.closePath(); g.restore(); ink(g, c, 10 / s * s); };
    flame(1, '#FF6B3D'); flame(0.6, '#FFE14D');
  },
  ic_light(g) {
    rr(g, 58, 14, 76, 164, 30); ink(g, '#2E3A66');
    [['#5A2630', 52], ['#5A4A20', 96], ['#4CE08A', 140]].forEach(([c, y], i) => { g.beginPath(); g.arc(96, y, 22, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); if (i === 2) shine(g, 84, y - 14, 16, 8, 0.8); });
  },
  ic_ad(g) {
    g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = INK; g.beginPath(); g.moveTo(70, 18); g.lineTo(94, 46); g.moveTo(126, 14); g.lineTo(100, 46); g.stroke();
    rr(g, 18, 44, 156, 120, 24); ink(g, '#FFFFFF');
    rr(g, 34, 60, 124, 88, 14); ink(g, '#3FA9F5', 7);
    g.beginPath(); g.moveTo(82, 78); g.lineTo(82, 130); g.lineTo(124, 104); g.closePath(); ink(g, '#FFFFFF', 7);
  },
};
function medal(n) {
  const col = ['#FFD23F', '#D8DEEA', '#E89A5A'][n - 1];
  return g => {
    /* 체크무늬 리본 */
    g.save(); g.beginPath(); g.moveTo(54, 6); g.lineTo(92, 6); g.lineTo(108, 92); g.lineTo(70, 92); g.closePath(); g.moveTo(100, 6); g.lineTo(138, 6); g.lineTo(122, 92); g.lineTo(84, 92); g.closePath(); g.clip();
    for (let i = 0; i < 10; i++) for (let j = 0; j < 7; j++) { g.fillStyle = (i + j) % 2 ? '#FFFFFF' : INK; g.fillRect(50 + i * 10, 6 + j * 14, 10, 14); }
    g.restore();
    g.beginPath(); g.moveTo(54, 6); g.lineTo(92, 6); g.lineTo(108, 92); g.lineTo(70, 92); g.closePath(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(100, 6); g.lineTo(138, 6); g.lineTo(122, 92); g.lineTo(84, 92); g.closePath(); g.stroke();
    g.beginPath(); g.arc(96, 122, 62, 0, Math.PI * 2); ink(g, col);
    g.beginPath(); g.arc(96, 122, 46, 0, Math.PI * 2); g.lineWidth = 5; g.strokeStyle = INK; g.globalAlpha = 0.35; g.stroke(); g.globalAlpha = 1;
    g.fillStyle = INK; g.font = '80px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 96, 128);
  };
}
for (let n = 1; n <= 3; n++) DRAW[`ic_medal${n}`] = medal(n);

/* 둥근 단추 바탕: 남색 원 + 노란 테 (차고 위 '게임 방법 · 명예의 전당' 알약 단추와 같은 색) */
function roundBtn(g, pressed) {
  const c = 110;
  g.beginPath(); g.arc(c, c + 6, 100, 0, Math.PI * 2); g.fillStyle = 'rgba(11,22,48,0.35)'; g.fill();
  g.beginPath(); g.arc(c, c, 100, 0, Math.PI * 2); g.fillStyle = pressed ? '#14204A' : '#24346A'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#FFE14D'; g.stroke();
  g.beginPath(); g.arc(c, c, 106, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = INK; g.stroke();
  if (!pressed) { g.save(); g.globalAlpha = 0.1; g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(c, c - 58, 56, 22, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
}

export function makeIcons(scene) {
  for (const [key, fn] of Object.entries(DRAW)) {
    if (scene.textures.exists(key)) continue;
    const t = scene.textures.createCanvas(key, S, S), g = t.getContext();
    g.lineJoin = 'round'; g.lineCap = 'round'; fn(g); t.refresh();
  }
  for (const [key, p] of [['rbtn', false], ['rbtn_pressed', true]]) {
    if (scene.textures.exists(key)) continue;
    const t = scene.textures.createCanvas(key, 220, 220); roundBtn(t.getContext(), p); t.refresh();
  }
}
