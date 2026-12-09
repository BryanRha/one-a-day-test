// 그림 길게 누르기 · 우클릭 · 끌기 막기 (2026-12-09 테스터 시트 21: 추출 창 그림을 꾹 누르면 「이미지 복사 · 전체 다운로드」 브라우저 메뉴가 뜸)
//   근본 원인: 게임이 「꾹 누르기」(추출 · 꾸미기 · 화면 끌기)를 쓰는데, 그림(img · 캔버스 · 배경 그림) 위에서 길게 누르면 브라우저가 제 메뉴를 띄움
//   → 그림마다 막지 않고 문서 하나에 한 번 걸어 둠 → 나중에 생기는 그림(아이콘 · 썸네일 · 창 안 그림)도 저절로 막힘
//   ① contextmenu(안드로이드 크롬 · 삼성 인터넷의 길게 누르기 메뉴 · PC 우클릭) 막기 ② dragstart(그림 끌어서 저장) 막기
//   ③ CSS(style.css 맨 위): -webkit-touch-callout none(아이폰 길게 누르기) · user-select none · -webkit-user-drag none
//   ④ 새로 붙는 img 에 draggable=false (파이어폭스 등 CSS 를 모르는 브라우저용 겹막이)
//   입력칸(input · textarea · 글 고치기 칸)은 붙여 넣기 메뉴가 필요해서 그대로 둠
const typing = t => t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]');
const stop = e => { if (!typing(e.target)) e.preventDefault(); };
const noDrag = el => { if (el.tagName === 'IMG') el.draggable = false; else if (el.querySelectorAll) for (const i of el.querySelectorAll('img')) i.draggable = false; };

export function installGuard(root = document) {
  if (root.__guard) return; root.__guard = true;
  root.addEventListener('contextmenu', stop, { capture: true });
  root.addEventListener('dragstart', stop, { capture: true });
  root.addEventListener('selectstart', stop, { capture: true });
  noDrag(root.documentElement || root);
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) noDrag(n); }).observe(root.documentElement || root, { childList: true, subtree: true });
}
