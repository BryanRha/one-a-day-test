// 그림 · 버튼 길게 누르기 메뉴 · 우클릭 · 끌기 · 글자 고르기 막기 (2026-12-09 운영 · 테스터 시트 감성커피 21번 셸 의견 · team/dev/inbox/261209-platform-shell-imgmenu.md)
//   증상: 홈의 게임 아이콘 · 커버 · 점방 그림을 길게 누르거나 우클릭하면 브라우저 메뉴(이미지 저장/복사 · 전체 다운로드)가 뜨고, 전체 다운로드는 셸 문서의 그림(다른 게임 아이콘)을 다 모음
//   근본 원인: 셸에 contextmenu · dragstart 막기와 아이폰 -webkit-touch-callout 규칙이 없었음 (글자 고르기만 body 에서 꺼 둠)
//   → 그림마다 막지 않고 문서 하나에 한 번 (나중에 그려지는 홈 · 상점 · 점방 · 시트 그림도 저절로)
//     ① contextmenu(안드로이드 크롬 · 삼성 인터넷 길게 누르기 메뉴 · PC 우클릭) ② dragstart(그림 끌어 저장) ③ selectstart 막기
//     ④ 새로 붙는 img 에 draggable=false (CSS -webkit-user-drag 를 모르는 브라우저용 겹막이)
//     CSS 쪽(아이폰 길게 누르기 · 고르기 · 끌기)은 app.css 맨 위 '길게 누르기 막기' 줄
//     너랑(iframe · app.css 없음)은 installGuard(document, { css: true }) → 같은 규칙을 <style> 로 붙임 (대화 글도 고를 수 없음)
//   예외(COPY_OK)는 입력칸만(붙여 넣기 · 입력 메뉴 필요) — 2026-12-09 대표 "복사가 안되야 되는거 아니냐?" → 운세 결과 · 전체 풀이 · 타로 · 주문번호/복원 코드 등 글 복사 예외는 모두 뺌
//     '복사' 단추(클립보드 API · 옛 execCommand 복사)는 그대로 동작 — 옛 복사의 숨은 textarea · 링크 칸(textarea) · 주소 칸(input)은 입력칸이라 고를 수 있음
//     예외를 바꿀 때는 app.css 의 같은 목록도 함께 (tools/imgmenu_check.mjs 가 둘이 같은지 봄)
export const COPY_OK = ['input', 'textarea', 'select', '[contenteditable]:not([contenteditable="false"])'].join(', ');
const okAt = t => t && t.closest && t.closest(COPY_OK);
const stop = e => { if (!okAt(e.target)) e.preventDefault(); };
const noDrag = el => { if (el.tagName === 'IMG') el.draggable = false; else if (el.querySelectorAll) for (const i of el.querySelectorAll('img')) i.draggable = false; };
const CSS = `*{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-user-drag:none}${COPY_OK}{-webkit-touch-callout:default;-webkit-user-select:text;user-select:text}`;

export function installGuard(root = document, { css = false } = {}) {
  if (root.__oadGuard) return; root.__oadGuard = true;
  for (const ev of ['contextmenu', 'dragstart', 'selectstart']) root.addEventListener(ev, stop, { capture: true });
  const top = root.documentElement || root;
  if (css && root.head) { const s = root.createElement('style'); s.id = 'oad-guard'; s.textContent = CSS; root.head.appendChild(s); }
  noDrag(top);
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) noDrag(n); }).observe(top, { childList: true, subtree: true });
}
