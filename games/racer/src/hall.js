// '이번 주 명예의 전당' (원어데이 공통 랭킹 · 원어데이 안에서만 — 밖에서는 버튼 자체를 숨김)
//   2026-11-27 대표 결정: 로그인한 누구나 · 이어하기 · 응원 선물 · 골드를 쓴 판도 그대로 순위에 오름 (소장 조건 없음)
//   판 끝: bm.submitScore(점수, { assisted }) — assisted 는 기록용으로만 보냄(서버가 순위에 쓰지 않음)
//   보기: bm.board() 상위 20 (이름은 닉네임 · 최대 10자) · 내 순위는 금색 강조, 20위 밖이면 맨 아래 따로
import { W, H } from './config.js?v=798bf6d9f2';
import { txt, fmt, button, popup } from './ui.js?v=798bf6d9f2';
import { bm } from './oad_bm.js?v=798bf6d9f2';

export const hallShown = () => !!bm.info.ok;

// 판 끝 기록 결과 → 한 줄 안내 (null = 표시 없음)
export function submitLine(r) {
  if (!r) return null;
  if (r.ok) return { text: r.rank ? `이번 주 명예의 전당 ${r.rank}위!` : r.tier ? `이번 주 명예의 전당 상위 ${r.tier}%!` : '명예의 전당에 기록했어요', color: '#FFE14D' };
  if (r.reason === 'login') return { text: '로그인하면 내 기록이 명예의 전당에 올라가요', color: '#E8F0FF' };
  if (r.reason === 'offline') return { text: '연결되면 기록을 다시 올려요', color: '#C8D4F0' };
  return null;
}

export function hallPopup(scene) {
  const PH = Math.min(H - 160, 1640);
  const pop = popup(scene, '이번 주 명예의 전당', PH, { depth: 2500 });
  const c = pop.content, top = -PH / 2 + 170;
  const wait = txt(scene, 0, 0, '불러오는 중…', 40, '#FFFFFF'); c.add(wait);
  bm.board().then(b => {
    if (!pop.scene || pop.closing) return;
    wait.destroy();
    const info = bm.info;
    if (!b || !b.ok) {
      const why = (b && b.reason === 'login') || !info.login ? '로그인하면 볼 수 있어요' : '지금은 불러올 수 없어요';
      c.add(txt(scene, 0, 0, why, 40, '#FFFFFF')); return;
    }
    if (b.week) c.add(txt(scene, 0, top - 30, `${b.week} · 매주 월요일 새로 시작`, 28, '#C8D4F0'));
    const rows = (b.top || []).slice(0, 20), RH = Math.min(58, (PH - 470) / 21);
    if (!rows.length) c.add(txt(scene, 0, 0, '아직 기록이 없어요\n첫 주인공이 되어 보세요!', 38, '#FFFFFF'));
    rows.forEach((e, i) => {
      const y = top + 40 + i * RH, me = !!e.me;
      if (me) c.add(scene.add.rectangle(0, y, 860, RH - 6, 0xFFE14D, 0.22).setStrokeStyle(3, 0xFFE14D));
      const col = me ? '#FFE14D' : i < 3 ? '#FFFFFF' : '#D8E0F5';
      /* 1~3위: 이 게임 메달(체크무늬 리본 · 코드 아트) · 그 아래는 숫자 */
      if (i < 3) { const m = scene.add.image(-362, y, `ic_medal${i + 1}`).setDisplaySize(RH + 4, RH + 4); m.rankMedal = i + 1; c.add(m); }
      else c.add(txt(scene, -362, y, String(i + 1), 32, col));
      c.add(txt(scene, -290, y, me ? `${e.name || '나'} (나)` : (e.name || '익명'), 34, col, { ox: 0 }));
      c.add(txt(scene, 400, y, fmt(e.score || 0), 36, col, { ox: 1 }));
    });
    const inTop = rows.some(e => e.me), meY = top + 40 + 20 * RH + 20;
    if (b.me && !inTop) c.add(txt(scene, 0, meY, `내 순위 ${b.me.rank}위 · ${fmt(b.me.score)}`, 38, '#FFE14D'));
    else if (!b.me) c.add(txt(scene, 0, meY, !info.login ? '로그인하면 내 기록이 이곳에 올라가요' : '이번 주 첫 기록을 올려 보세요!', 32, '#E8F0FF'));
    c.add(button(scene, 0, PH / 2 - 100, '닫기', () => pop.close(), { key: 'btn_purple', w: 420, h: 110, size: 40 }));
  });
  window.__hall = pop;
  return pop;
}
