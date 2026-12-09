/* 왕관석 공방 — 조준 입력(화면 없음 · 브라우저와 봇이 같은 파일을 씀)
   테스터 의견(12-09): 누른 곳으로 겨냥선이 순간이동하면 어색 → '누른 채 끈 거리만큼만 움직이고, 손을 떼면 떨어뜨림'
   · down: 겨냥 위치를 바꾸지 않음(어디를 눌러도 됨) · 손가락 하나만 받음(두 번째 손가락은 무시)
   · move: 누를 때부터 끈 거리(월드 단위) × GAIN 만큼 · 벽에 닿으면 그 자리를 새 기준으로 → 반대로 끌면 바로 움직임(죽은 구간 없음)
   · up: 떨어뜨림 예약 → tick 에서 떨어뜨릴 수 있게 되는 순간 떨어뜨림(앞 원석이 떨어지는 중에 떼도 잃지 않음 · QUEUE 걸음 안)
   · cancel: 예약 없이 놓음(전화 · 알림 등으로 터치가 끊김)
   · 키보드도 같은 감각: ←→ 로 옮기고, 스페이스/엔터를 누르는 동안 '잡음', 떼면 떨어뜨림 */
export const GAIN = 1;
export const QUEUE = 64;           /* 떨어뜨림 예약 유지 걸음(1/120초) — 원석 사이 쉬는 시간(50걸음)보다 길게 */

export class Aim {
  constructor(x = 180) {
    this.x = x; this.min = 0; this.max = 360;
    this.ptr = null; this.sx = 0; this.ax = 0; this.lx = 0;
    this.key = 0;                   /* 스페이스/엔터 누르는 중 */
    this.want = 0;                  /* 떨어뜨림 예약 남은 걸음 */
    this.downs = 0; this.drops = 0; /* 봇 확인용 */
  }
  get holding() { return this.ptr != null || this.key === 1; }
  clamp(x) { return Math.max(this.min, Math.min(this.max, x)); }
  /* 지금 원석 크기에 맞는 입구 범위 — 범위가 줄면 그 자리를 새 기준으로 */
  setRange(a, b) {
    this.min = a; this.max = b;
    const c = this.clamp(this.x);
    if (c !== this.x) { this.x = c; this.rebase(); }
  }
  rebase() { this.ax = this.x; this.sx = this.lx; }
  down(id, x) {
    if (this.ptr != null) return false;
    this.ptr = id; this.sx = this.lx = x; this.ax = this.x; this.downs++;
    return true;
  }
  move(id, x) {
    if (id !== this.ptr) return;
    this.lx = x;
    const nx = this.ax + (x - this.sx) * GAIN;
    if (nx < this.min) { this.x = this.min; this.rebase(); }
    else if (nx > this.max) { this.x = this.max; this.rebase(); }
    else this.x = nx;
  }
  up(id) {
    if (id !== this.ptr) return false;
    this.ptr = null; this.want = QUEUE;
    return true;
  }
  cancel(id) { if (id === this.ptr) this.ptr = null; }
  /* 창이 뜨거나 판이 끝나면 잡은 것 · 예약을 모두 놓음 */
  reset() { this.ptr = null; this.key = 0; this.want = 0; }
  nudge(dx) { this.x = this.clamp(this.x + dx); if (this.ptr != null) this.rebase(); }
  keyDown() { if (this.key) return; this.key = 1; }
  keyUp() { if (!this.key) return false; this.key = 0; this.want = QUEUE; return true; }
  /* 물리 한 걸음마다 — 예약이 있고 떨어뜨릴 수 있으면 지금 겨냥 위치로 떨어뜨림 · 떨어뜨렸으면 그 원석을 돌려줌 */
  tick(sim) {
    if (this.want <= 0) return null;
    if (sim.canDrop()) { this.want = 0; const b = sim.drop(this.x); if (b) this.drops++; return b; }
    if (sim.state !== 'play' || sim.dropsLeft <= 0) { this.want = 0; return null; }
    this.want--;
    return null;
  }
}
