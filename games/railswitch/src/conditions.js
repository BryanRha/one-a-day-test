/* 조건 카드(12-11 B 첫 이정표 ② · volume.md 3-1) — 역 규칙과 따로, 아무 판에나 붙는 '오늘의 조건'
   역을 새로 그리지 않고도 같은 역을 다르게 하는 볼륨 층(데일리 · 주간 도전 · 무한 모드의 바탕)
   ?cond=sig5,fast 처럼 붙임 · 없으면 예전 판 그대로(시뮬 골든 · 판정 그대로)
   칸: name 카드 제목 · desc 한 줄 · sigMax 신호기 바꾸기 횟수 · swMax 분기기 바꾸기 횟수 · maxFails 남은 기회 · speed 운행 빠르기(1 = 보통) */
export const CONDS = {
  sig5:  { name: '신호기 5번만', desc: '신호기는 5번까지만 바꿀 수 있어요', sigMax: 5 },
  sig3:  { name: '신호기 3번만', desc: '신호기는 3번까지만 바꿀 수 있어요', sigMax: 3 },
  sw12:  { name: '분기기 12번만', desc: '분기기는 12번까지만 바꿀 수 있어요', swMax: 12 },
  sw8:   { name: '분기기 8번만', desc: '분기기는 8번까지만 바꿀 수 있어요', swMax: 8 },
  one:   { name: '기회 한 번', desc: '충돌 한 번이면 끝', maxFails: 1 },
  fast:  { name: '빠른 운행', desc: '열차가 1.25배 빨리 달려요', speed: 1.25 },
  rush:  { name: '러시아워', desc: '열차가 1.5배 빨리 달려요', speed: 1.5 },
};

/* 주소의 ?cond= → 합친 조건(같은 칸이 둘이면 더 어려운 쪽) */
export function parseConds(qs) {
  const keys = (qs.get('cond') || '').split(',').map((k) => k.trim()).filter((k) => CONDS[k]);
  const c = { keys, sigMax: Infinity, swMax: Infinity, maxFails: null, speed: 1 };
  for (const k of keys) {
    const d = CONDS[k];
    if (d.sigMax) c.sigMax = Math.min(c.sigMax, d.sigMax);
    if (d.swMax) c.swMax = Math.min(c.swMax, d.swMax);
    if (d.maxFails) c.maxFails = c.maxFails === null ? d.maxFails : Math.min(c.maxFails, d.maxFails);
    if (d.speed) c.speed = Math.max(c.speed, d.speed);
  }
  return c;
}
