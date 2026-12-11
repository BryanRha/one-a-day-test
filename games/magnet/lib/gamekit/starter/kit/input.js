/* gamekit starter · 키보드 · 게임패드로 UI 다루기 (스팀 · PC · 스팀 덱 · 블루투스 패드)
   - 게임패드(표준 배치): 십자키/왼쪽 스틱 · A(0) 누름 · B(1) 뒤로 · Start(9) 멈춤/시작
     플레이 중: 십자키 → 게임에 'key' 입력(ArrowLeft/Right/Up/Down) · A → ' '(Space) · B/Start → 멈춤
     그 밖(타이틀 · 결과 · 창): 십자키로 단추 사이 초점 옮기기 · A = 그 단추 · B = 뒤로(첫 화면이면 플랫폼 rootBack)
   - 키보드: 화살표로 단추 초점 옮기기(플레이 밖) · Enter/Space = 누름(브라우저 기본) · Esc = 뒤로(kit)
   - 시험: window.__gkpadFake = { buttons: [...], axes: [...] } 를 두면 진짜 패드 대신 읽음(봇 · 자체 시험) */
import { visible } from './dom.js';

const BTN = { A: 0, B: 1, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

export function attachInput(K, { back, rootBack }) {
  /** 지금 누를 수 있는 단추들(맨 위 창 → 없으면 지금 화면) */
  function focusables() {
    const m = K.ui.modals[K.ui.modals.length - 1];
    const box = m ? m.card : K.stage.querySelector(`.gk-screen[data-screen="${K.mode}"]:not(.gk-leave)`);
    if (!box) return [];
    return [...box.querySelectorAll('button')].filter((b) => !b.disabled && visible(b) && !b.closest('.gk-leave'));
  }
  /** 초점 옮기기: dir = +1 다음 · -1 앞 */
  function move(dir) {
    const L = focusables(); if (!L.length) return false;
    const i = L.indexOf(document.activeElement);
    const next = i < 0 ? (L.find((b) => b.classList.contains('primary')) || L[0]) : L[(i + dir + L.length) % L.length];
    next.focus({ focusVisible: true });
    K.feel.sfx('tap', { volume: 0.35 });
    return true;
  }
  function press() {
    const L = focusables(); if (!L.length) return false;
    const b = L.includes(document.activeElement) ? document.activeElement : (L.find((x) => x.classList.contains('primary')) || null);
    if (b) { b.click(); return true; }
    return false;
  }
  const backOrRoot = () => { if (!back()) rootBack(); };
  const inPlay = () => K.mode === 'play' && !K.paused && !K.hold && !K.ui.modals.length;

  /* 키보드 화살표로 UI 초점(플레이 밖) */
  addEventListener('keydown', (e) => {
    if (inPlay() || e.repeat) return;
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d && move(d)) e.preventDefault();
  });

  /* 게임패드 */
  const prev = {}; let axisX = 0, axisY = 0;
  const pads = () => (window.__gkpadFake ? [window.__gkpadFake] : (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []));
  K.pad = { connected: false, presses: 0 };
  function tick() {
    const list = pads();
    K.pad.connected = !!list.length;
    if (!list.length) return;
    const p = list[0];
    const down = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i] === true || p.buttons[i].value > 0.5));
    const ax = (p.axes && p.axes[0]) || 0, ay = (p.axes && p.axes[1]) || 0;
    const sx = ax < -0.5 ? -1 : ax > 0.5 ? 1 : 0, sy = ay < -0.5 ? -1 : ay > 0.5 ? 1 : 0;
    const edge = (i, extra = false) => { const now = down(i) || extra; const was = prev[i]; prev[i] = now; return now && !was; };
    const L = edge(BTN.LEFT, sx < 0 && axisX >= 0), R = edge(BTN.RIGHT, sx > 0 && axisX <= 0), U = edge(BTN.UP, sy < 0 && axisY >= 0), Dn = edge(BTN.DOWN, sy > 0 && axisY <= 0);
    axisX = sx; axisY = sy;
    const A = edge(BTN.A), Bk = edge(BTN.B), St = edge(BTN.START);
    if (L || R || U || Dn || A || Bk || St) K.pad.presses++;
    const G = K.cfg.game;
    if (inPlay()) {
      const key = (k) => G.input && G.input({ type: 'key', key: k, code: k, pad: true }, K);
      if (L) key('ArrowLeft'); if (R) key('ArrowRight'); if (U) key('ArrowUp'); if (Dn) key('ArrowDown'); if (A) key(' ');
      if (Bk || St) K.pause(true);
      return;
    }
    if (L || U) move(-1);
    if (R || Dn) move(1);
    if (A) press();
    if (Bk) backOrRoot();
    if (St) { if (K.mode === 'title' && !K.ui.modals.length) K.begin(); else if (K.paused) K.pause(false); }
  }
  return { tick, move, press, focusables };
}
