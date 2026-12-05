// 누름 판정 한 곳 (v0.21.1 · 테스터 12-05 「맵을 끌거나 줌할 때 오른쪽 버튼에 손이 걸려 오작동」)
//   원인: Phaser 는 손을 '뗀 자리'에 있는 그림에 pointerup 을 보냄 → 지도를 끌다 버튼 위에서 떼거나,
//         두 손가락 줌에서 한 손가락이 버튼 위에서 떨어지거나, 버튼을 누른 채 끌어도 버튼이 눌렸음
//   대책: 모든 그림의 pointerup 은 '그 그림 위에서 누르고 · 거의 움직이지 않고(TAP_SLOP) · 한 손가락일 때'만 통과
//         (진짜 손가락 입력에만 적용 — 시험 도구가 emit('pointerup') 을 직접 부르는 건 그대로)
export const TAP_SLOP = 36;   /* 게임 px (폰 390 폭에서 약 13px) — 이보다 움직이면 끌기 · 지도 끌기도 버튼 위에서 시작하면 이 값부터 */

export function installTapGuard() {
  const PP = Phaser.Input.Pointer.prototype;
  /* 누를 때: 움직인 거리 · 여러 손가락 기록을 새로 · 이미 다른 손가락이 눌려 있으면 둘 다 '여러 손가락' */
  const onDown = function (a) { this.__max = 0; this.__multi = false;
    /* 브라우저가 아는 '지금 화면에 닿은 손가락 수'가 1이면, 떼는 신호를 놓쳐 눌린 채 남은 손가락 기록은 정리
       (안 하면 다음 탭마다 '두 손가락'으로 보여 버튼이 죽고 지도 끌기도 멈춤) */
    const ev = a && a[1]; if (ev && ev.touches && ev.touches.length <= 1 && this.manager) this.manager.pointers.forEach(q => { if (q !== this && q.isDown && q.wasTouch) { q.isDown = false; q.primaryDown = false; q.active = false; q.buttons = 0; } });
    const others = (this.manager ? this.manager.pointers : []).filter(q => q !== this && q.isDown);
    if (others.length) { this.__multi = true; others.forEach(q => { q.__multi = true; }); } };
  const onMove = function () { if (this.isDown) this.__max = Math.max(this.__max || 0, Math.hypot(this.x - this.downX, this.y - this.downY)); };
  for (const [name, after] of [['down', onDown], ['touchstart', onDown], ['move', onMove], ['touchmove', onMove]]) {
    const f = PP[name]; if (typeof f !== 'function') continue;
    PP[name] = function (...a) { const r = f.apply(this, a); after.call(this, a); return r; };
  }
  const isPointer = p => p instanceof Phaser.Input.Pointer;
  const GO = Phaser.GameObjects.GameObject.prototype, emit = GO.emit;
  GO.emit = function (ev, ...a) {
    const pt = a[0];
    if (ev === 'pointerdown' && isPointer(pt)) this.__downBy = `${pt.id}:${pt.downTime}`;
    else if (ev === 'pointerup' && isPointer(pt)) {
      if (this.__downBy !== `${pt.id}:${pt.downTime}`) return false;   /* 다른 곳에서 누르고 끌어 와 여기서 뗌 */
      if (pt.__multi) return false;   /* 두 손가락(줌) 중이던 손가락 */
      if (Math.max(pt.__max || 0, Math.hypot(pt.upX - pt.downX, pt.upY - pt.downY)) > TAP_SLOP) return false;   /* 누른 채 끌었음 */
    }
    return emit.call(this, ev, ...a);
  };
}

export function multiDown(sc) { return sc.input.manager.pointers.filter(q => q.isDown).length > 1; }
