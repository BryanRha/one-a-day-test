// 송출 신호 (v0.8 · 스테이지 실패 판정 — 대표 11-29 「실패를 넣지 않았어」 · 시안 team/dev/tasks/261129-rhythm-fail/README.md 안 1 승인)
//   신호 0~100: MISS 로 줄고 맞히면 참 → 0 이 되면 「송출 지연 3초」(판당 1번 · 설치 뒤 처음 3판은 2번 · 그 사이 GOOD 이상 5번이면 40 으로 복구) → 못 살리면 그 자리에서 스테이지 실패
//   판정 결과만 읽음 → 판정 창 · 점수 · 등급 · 콤보 · 수습은 그대로 (engine.js 안 건드림 · 이번 주의 곡 서버 재계산과 무관)
//   DOM 없음 → tools/test_logic.mjs · 시뮬(team/dev/tasks/261129-rhythm-fail/sim/fail_sim.mjs P1 과 같은 값)이 그대로 씀
/* v0.8.1 값 (시뮬 team/dev/tasks/261130-rhythm-fix/sim/fail_sim2.mjs): MISS 를 키워 손 놓으면 곡 앞쪽에서 반드시 끊기게 · 회복도 같이 키워 자기 난이도 실패율은 그대로
   손 놓음 실패 시각(30곡): 쉬움 9~19초 · 보통 8~16초 · 어려움 6~12초 / 자기 난이도 실패 평균: 처음 · 쉬움 0.9% · 보통 · 보통 0.2% · 잘함 · 어려움 1.2% */
export const SIG = {
  easy: { miss: 10, good: 0, great: 1.3, perfect: 2.4, sc: 6 },
  normal: { miss: 7, good: 0, great: 1.1, perfect: 2, sc: 6 },
  hard: { miss: 7, good: -1, great: 1.1, perfect: 2, sc: 6 },
};
export const MAX = 100, LOW = 30;
export const FEVER_UP = 1.5;                       /* 피버 중 PERFECT · GREAT 회복 배수 (벌보다 보너스) */
export const DELAY = { sec: 3, back: 5, to: 40 };  /* 송출 지연: 초 · 복구에 필요한 맞힘 수 · 복구 값 */
export const EASY_PLAYS = 3, EASY_DELAYS = 2;    /* 설치 뒤 처음 3판: 송출 지연 2번 (v0.8.1) */
export const CONT = 50;                            /* 이어하기 뒤 신호 */
export const SHIELD = 3;                           /* 응원 선물: 처음 MISS 몇 개는 안 깎임 */
export const CONT_MIN = 0.5;                       /* 이어하기 권유 · 함께한 방송 인정: 곡 이만큼 이상 간 판만 */
export const CONT_MAX = 2;                         /* 판당 이어하기 상한 */

/* opt: { off: 신호 없음(연습곡) · delays: 송출 지연 횟수(기본 1 · 설치 뒤 처음 3판은 2 — 너그러움은 여기까지, 손 놓으면 반드시 실패) · shield: 처음 MISS n개 안 깎임 }
   v0.8.1 (대표 11-30 「아무 플레이도 안 하는데 끝까지 가는 건 이상하잖아」): 옛 protect(0 에서 멈추고 실패 없음) 뺌 */
export class Signal {
  constructor(diff, opt = {}) {
    this.k = SIG[diff] || SIG.normal; this.off = !!opt.off; this.shield = opt.shield | 0;
    this.v = MAX; this.delays = opt.delays == null ? 1 : opt.delays | 0; this.delay = null; this.down = false; this.at = 0; this.saved = 0; this.low = false;
  }
  /* 판정 하나 (engine 이 낸 이벤트 · 연습 · 리허설 노트는 부르지 않음) · p = 곡 위치(초) · fever 0~1
     돌려줌: null | 'ok' | 'low'(30 아래로 막 내려감) | 'up'(30 위로 돌아옴) | 'delay'(지연 시작) | 'hit'(지연 중 맞힘) | 'back'(복구) | 'down'(실패) | 'shield' */
  judge(e, p, fever = 0) {
    if (this.off || this.down) return null;
    if (this.delay) {
      if (p > this.delay.end) return this.fail(this.delay.end);
      if (e.j === 'miss') return 'ok';
      this.delay.hit++;
      if (this.delay.hit >= DELAY.back) { this.delay = null; this.v = DELAY.to; this.saved++; this.low = false; return 'back'; }
      return 'hit';
    }
    if (e.j === 'miss') { if (this.shield > 0) { this.shield--; return 'shield'; } this.v -= this.k.miss; }
    else { let d = this.k[e.j] + (e.note && e.note.sp === 'sc' && !e.tail ? this.k.sc : 0); if (d > 0 && fever > 0.5) d *= FEVER_UP; this.v += d; }
    if (this.v > MAX) this.v = MAX;
    if (this.v <= 0) {
      this.v = 0;
      if (this.delays > 0) { this.delays--; this.delay = { end: p + DELAY.sec, hit: 0, t0: p }; return 'delay'; }
      return this.fail(p);
    }
    if (!this.low && this.v < LOW) { this.low = true; return 'low'; }
    if (this.low && this.v >= LOW) { this.low = false; return 'up'; }
    return 'ok';
  }
  /* 매 프레임: 지연 시간이 다 가면 실패 */
  tick(p) { if (this.delay && !this.down && p > this.delay.end) return this.fail(this.delay.end); return null; }
  /* 지연 남은 비율 1 → 0 */
  left(p) { return this.delay ? Math.max(0, Math.min(1, (this.delay.end - p) / DELAY.sec)) : 0; }
  fail(p) { this.down = true; this.at = p; this.delay = null; this.v = 0; return 'down'; }
  /* 이어하기: 신호 50 (송출 지연은 판당 한 번 그대로 — 다시 생기지 않음) */
  revive() { this.down = false; this.delay = null; this.v = CONT; this.low = false; }
  /* 곡이 끝나는 순간 지연 중이면 살아남은 것으로 */
  end() { if (this.delay) { this.delay = null; this.v = DELAY.to; } }
  get cells() { return this.off ? 10 : Math.ceil(this.v / 10); }
}

/* 이어하기 권유 조건 (bm-policy 5장 '아깝다' 순간만): 곡 절반 이상 · 설치 뒤 처음 3판 아님 · 연습곡 아님 · 판당 2번 · 원어데이 안 · 상품 있음 */
export function canContinue({ reach, plays, practice, used, ok, price }) {
  return !!ok && price > 0 && !practice && plays >= 3 && reach >= CONT_MIN && used < CONT_MAX;
}
