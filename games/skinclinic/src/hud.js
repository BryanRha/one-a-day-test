/* 콤보 · 피버가 화면에 붙는 그림(피지 제거와 다른 시술이 함께 씀): 빛살 · 번쩍 · 숫자 · 막대 */
export function drawHud(U, { cb, cbT, ft, fv, white, t, show, dy = 0 }) {
  const { x, cl } = U, d2 = U.dpr(), [W, H] = U.scr(); x.save(); x.setTransform(d2, 0, 0, d2, 0, 0);
  if (ft > 0) { const k = Math.min(1, ft * 2), X = W / 2, Y = H * .5; x.globalAlpha = .34 * k; x.fillStyle = '#ffd63a'; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832 + t * .8, l = H; x.beginPath(); x.moveTo(X + Math.cos(a) * W * .5, Y + Math.sin(a) * H * .33); x.lineTo(X + Math.cos(a - .1) * l, Y + Math.sin(a - .1) * l); x.lineTo(X + Math.cos(a + .1) * l, Y + Math.sin(a + .1) * l); x.fill(); } x.globalAlpha = 1; x.strokeStyle = `hsla(${44 + Math.sin(t * 12) * 9},100%,58%,${.95 * k})`; x.lineWidth = 9; x.strokeRect(4, 4, W - 8, H - 8); }
  if (white > .01) { x.fillStyle = `rgba(255,252,235,${Math.min(.85, white)})`; x.fillRect(0, 0, W, H); }
  if (show) {
    const X = W - 16, Y = U.top() + 26 + dy, w = 104; x.textAlign = 'right'; x.lineJoin = 'round'; if (cb > 2) { const z = 1 + cbT * .28, s = cb > 99 ? 42 : Math.min(54, 36 + cb * .35); x.save(); x.translate(X, Y + 30 + s * .74); x.scale(z, z); x.font = `900 ${s}px P,sans-serif`; x.strokeStyle = '#12245e'; x.lineWidth = 9; x.strokeText(cb, 0, 0); x.fillStyle = ft > 0 ? '#fff' : cb > 40 ? '#ff8b6b' : '#ffd63a'; x.fillText(cb, 0, 0); x.restore(); x.font = '900 15px P,sans-serif'; x.strokeStyle = '#12245e'; x.lineWidth = 5; x.strokeText('콤보', X, Y + 50 + s * .74); x.fillStyle = '#fff7e6'; x.fillText('콤보', X, Y + 50 + s * .74); }
    x.fillStyle = '#12245e'; x.beginPath(); x.roundRect(X - w, Y, w, 17, 9); x.fill(); x.fillStyle = '#3a4a86'; x.beginPath(); x.roundRect(X - w + 3, Y + 3, w - 6, 11, 6); x.fill(); const v = cl(fv, 0, 1); if (v > .02) { x.fillStyle = ft > 0 ? `hsl(${40 + Math.sin(t * 14) * 14},100%,60%)` : '#ffd63a'; x.beginPath(); x.roundRect(X - w + 3, Y + 3, Math.max(11, (w - 6) * v), 11, 6); x.fill(); } x.textAlign = 'center'; x.font = '900 11px P,sans-serif'; x.fillStyle = v > .5 ? '#12245e' : '#fff7e6'; x.fillText('피버', X - w / 2, Y + 12.5);
  }
  x.restore();
}
