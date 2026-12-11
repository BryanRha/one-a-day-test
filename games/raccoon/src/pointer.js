/* kit 에 없는 입력 — 고정 스틱(대표 12-08) · 마우스 끌기 · 키 누름/뗌 · 게임패드 아날로그
   kit 입력(G.input)은 '누름 · 뗌 · 밀기 · 키 누름'만 줘서 스틱 · 달리기 키 유지를 못 함 → 게임 폴더에서 직접(kit 올림 제안은 보고서)
   - 고정 스틱: 하단 바의 스틱 쪽 구역(hud 가 정함)을 누르면 받침 중심 기준으로 손잡이가 움직임 — 손가락이 닿은 곳이 아니라 받침이 기준
   - 마우스 · 펜: 방 위를 끌면 지금처럼 그 자리에서 뜨는 스틱(PC 편의) · 터치는 방 위에서 스틱을 띄우지 않음(고정 받침 하나만)
   - 반경은 화면 CSS px 고정(VIEW.stickR = 68) — 폰 · 폴드 · PC 모두 같은 엄지 거리(논리 px 로는 kit 배율로 나눔)
   - 첫 손가락만 · 두 번째 손가락은 무시 · 손을 떼거나 취소 · 창 숨김 · 포커스 잃음 → 0 */
import { VIEW } from './constants.js?v=28aad55267';

export function createPointer(K, { canStart, onKey }) {
  const P = { id: null, ox: 0, oy: 0, x: 0, y: 0, active: false, mode: null, keys: new Set(), pad: { x: 0, y: 0, prev: {} }, t0: 0 };
  /* 반경은 화면 px 68 → 논리 px 로(kit 배율: 폰 1 · 접힌 폴드 0.88 · 펼친 폴드 1.18) */
  const stickR = () => VIEW.stickR / ((K.view && K.view.scale) || 1);
  const live = () => K.mode === 'play' && !K.paused && !K.hold && !K.ui.modals.length;
  const cv = K.canvas;
  cv.style.touchAction = 'none';
  function begin(e, mode, cx, cy, target) {
    const p = K.toLogical(e.clientX, e.clientY);
    P.id = e.pointerId; P.mode = mode; P.ox = cx == null ? p.x : cx; P.oy = cy == null ? p.y : cy; P.x = p.x; P.y = p.y; P.active = true; P.t0 = performance.now();
    try { target.setPointerCapture(e.pointerId); } catch (err) { /* 캡처 못 해도 window 이동으로 따라감 */ }
  }
  /* 마우스 · 펜만: 방 위 끌기 = 그 자리 스틱 */
  cv.addEventListener('pointerdown', (e) => {
    if (P.id !== null || !live() || e.pointerType === 'touch') return;
    const p = K.toLogical(e.clientX, e.clientY);
    if (!canStart(p.x, p.y)) return;
    begin(e, 'float', null, null, cv);
  });
  /** 고정 스틱 붙이기 — zone: 누르는 구역 요소 · test(e) 가 참이면 시작 · center() → 받침 중심(논리 px) */
  P.attachStick = (zone, test, center) => {
    zone.addEventListener('pointerdown', (e) => {
      if (P.id !== null || !live() || !test(e)) return;
      e.preventDefault();
      const c = center();
      begin(e, 'fixed', c.x, c.y, zone);
    });
  };
  const move = (e) => {
    if (e.pointerId !== P.id) return;
    const p = K.toLogical(e.clientX, e.clientY);
    P.x = p.x; P.y = p.y;
    if (P.mode !== 'float') return;
    /* 마우스 끌기만: 반경 밖으로 끌면 중심이 따라옴 */
    const dx = P.x - P.ox, dy = P.y - P.oy, L = Math.hypot(dx, dy), R = stickR();
    if (L > R * 1.15) { P.ox = P.x - dx / L * R * 1.15; P.oy = P.y - dy / L * R * 1.15; }
  };
  const up = (e) => { if (e.pointerId === P.id) clear(); };
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('blur', () => { clear(); P.keys.clear(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); P.keys.clear(); } });
  function clear() { P.id = null; P.active = false; P.mode = null; }

  /* 키보드 — 누름/뗌 둘 다(kit 은 누름만) */
  const MOVE_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };
  addEventListener('keydown', (e) => {
    if (!live()) return;
    if (MOVE_KEYS[e.key] || e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt') { P.keys.add(e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.repeat) return;
    if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); onKey('roll'); }
    else if (e.key === 'e' || e.key === 'E') onKey('throw');
    else if (e.key === 'q' || e.key === 'Q') onKey('cloak');
  });
  addEventListener('keyup', (e) => { P.keys.delete(e.key); if (e.key.length === 1) { P.keys.delete(e.key.toLowerCase()); P.keys.delete(e.key.toUpperCase()); } });

  /** 지금 입력 → { sx, sy, gear(키보드만 · 1 기어 · 2 걷기 · 3 달리기), src } */
  function read() {
    /* 게임패드(왼쪽 스틱 아날로그 · 버튼은 누른 순간만) */
    const pads = window.__gkpadFake ? [window.__gkpadFake] : (navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []);
    if (pads.length && live()) {
      const p = pads[0], ax = (p.axes && p.axes[0]) || 0, ay = (p.axes && p.axes[1]) || 0;
      const down = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i] === true));
      for (const [i, what] of [[0, 'roll'], [2, 'throw'], [5, 'throw'], [3, 'cloak']]) { const d = down(i); if (d && !P.pad.prev[i]) onKey(what); P.pad.prev[i] = d; }
      if (Math.hypot(ax, ay) > 0.12) return { sx: ax, sy: ay, src: 'pad' };
    }
    if (P.active) {
      const dx = P.x - P.ox, dy = P.y - P.oy, L = Math.hypot(dx, dy), m = Math.min(1, L / stickR());
      if (L < 3) return { sx: 0, sy: 0, src: 'stick', mag: 0 };
      return { sx: dx / L * m, sy: dy / L * m, src: 'stick', mag: m };
    }
    let x = 0, y = 0;
    for (const k of P.keys) { const v = MOVE_KEYS[k]; if (v) { x += v[0]; y += v[1]; } }
    if (x || y) {
      const L = Math.hypot(x, y), gear = P.keys.has('Shift') ? 3 : (P.keys.has('Control') || P.keys.has('Alt')) ? 1 : 2;
      const m = gear === 1 ? 0.3 : gear === 2 ? 0.6 : 1;
      return { sx: x / L * m, sy: y / L * m, gear, src: 'key' };
    }
    return { sx: 0, sy: 0, src: 'none' };
  }
  P.read = read; P.clear = clear;
  return P;
}
