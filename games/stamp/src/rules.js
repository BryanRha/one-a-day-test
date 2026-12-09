/* 결재 쾅 — 판 규칙 (화면 없이 도는 순수 로직 · 브라우저와 봇이 같은 파일을 씀)
   · 서류 한 장 = 화면에 보이는 판정 요소(머리 띠 색 · 서명 · 기존 도장 · 기한 모래시계 · 긴급 클립)
   · 규칙 6단계 순차 도입(report 2-2) · 게이지 곡선(2-3) · 결재 폭주(2-5) · 층 · 직급(2-4)
   · 판정 = 규정 메모에 보이는 그대로: 긴급 → 승인 / 반려 표시(서명 없음 · 중복 · 기한 지남) 하나라도 → 반려 / 그 밖엔 색의 뜻
   · 규정이 바뀌는 순간(테스터 의견 261209): 처음 보는 규칙 = 가운데 큰 안내(멈춤) → 연습 서류 / 아는 규칙 · 색 뒤집기 = 처음 GUIDE_N 번은 멈추고 크게(눌러서 계속),
     그 뒤엔 멈춤 없이 가운데 띠로 강조(게이지만 잠깐 멈춤) — 어느 경우든 말없이 바뀌는 규정 0 (봇이 검사)
   · 시간은 update(dt) 로만 흐름 · 무작위는 씨앗 고정(같은 씨앗 = 같은 서류 순서 → 주간 랭킹 v0.2 대비) */

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* 직급 (처리 장수 기준) */
export const RANKS = [
  { n: 0, name: '사원' }, { n: 30, name: '대리' }, { n: 80, name: '과장' },
  { n: 150, name: '부장' }, { n: 250, name: '이사' }, { n: 400, name: '사장' },
];
export const rankAt = n => { let r = 0; for (let i = 0; i < RANKS.length; i++) if (n >= RANKS[i].n) r = i; return r; };

/* 층 구역 (배경이 바뀜) · 10장 = 1층 */
export const ZONES = [
  { f: 1, key: 'lobby', name: '로비 층' }, { f: 10, key: 'office', name: '사무실 층' },
  { f: 30, key: 'exec', name: '임원 층' }, { f: 60, key: 'ceo', name: '사장실 층' }, { f: 100, key: 'sky', name: '하늘 층' },
];
export const floorAt = n => 1 + Math.floor(n / 10);
export const zoneAt = n => { const f = floorAt(n); let z = 0; for (let i = 0; i < ZONES.length; i++) if (f >= ZONES[i].f) z = i; return z; };

/* 규칙 단계 · 시작 장수 (2회차부터 1단계는 10장) */
export const STAGE_AT = [0, 15, 35, 60, 90, 130];
export const STAGE_AT_SHORT = [0, 10, 35, 60, 90, 130];
/* 규정이 붙는 장수 — 판(Run) · 시작 전 안내 표 · 가운데 카드가 모두 여기서 읽음(숫자 한 곳) */
export const stageAt = short => (short ? STAGE_AT_SHORT : STAGE_AT);
export const RULES = ['color', 'sign', 'dup', 'flip', 'late', 'urgent'];
export const RULE_TEXT = {
  color: { title: '색으로 결재', body: '파란 띠는 승인, 빨간 띠는 반려' },
  sign: { title: '새 규정 · 서명', body: '서명 칸이 비어 있으면 반려' },
  dup: { title: '새 규정 · 중복', body: '이미 도장이 찍힌 서류는 반려' },
  flip: { title: '새 규정 · 색 뒤집기', body: '가끔 규정 메모가 바뀌어요. 메모에 적힌 색이 승인' },
  late: { title: '새 규정 · 기한', body: '빨간 모래시계(기한 지남)는 반려' },
  urgent: { title: '새 규정 · 긴급', body: '금색 클립 긴급 서류는 무조건 승인' },
};
export const DOC_TITLES = ['기안서', '품의서', '지출결의서', '출장보고서', '구매요청서', '휴가신청서', '회의록', '업무협조전', '시말서', '계약검토서'];

export const GAUGE = { start: 100, max: 100, gain: 12, miss: 30, flipWarn: 1.5, notice: 1.2, feverNeed: 25, feverTime: 5, annLock: 1.0, annEye: 0.6 };
/* 멈추고 크게 알려 주는 규정 변경 횟수(처음 보는 규칙의 연습은 따로 · 저장 guide 로 여러 판에 걸쳐 셈) */
export const GUIDE_N = 4;
/* 응원 선물 '출근 커피': 처음 N장 게이지 안 줄어듦 (bm_sketch 3장 · 봇: 이어하기 1회 효과의 ½ 이하) */
export const COFFEE = 15;
export const drain = n => 8 + 22 * (1 - Math.exp(-n / 200));
export const comboMult = c => 1 + Math.min(10, Math.floor(c / 10)) * 0.1;

/* 판정: 메모 상태 + 서류 → 'A'(승인) | 'R'(반려) */
export function judge(doc, approveColor) {
  if (doc.clip) return 'A';
  if (!doc.signed || doc.dup || doc.glass === 2) return 'R';
  return doc.band === approveColor ? 'A' : 'R';
}
/* 틀렸을 때 보여 줄 짧은 이유 (막힘 금지 7: 말없이 거절하지 않음 · 다음에 맞히는 법) */
export function reason(doc, approveColor) {
  if (doc.clip) return '긴급 서류는 무조건 승인';
  if (!doc.signed) return '서명이 비어 있으면 반려';
  if (doc.dup) return '이미 찍힌 서류는 반려';
  if (doc.glass === 2) return '기한 지난 서류는 반려';
  return (doc.band === 'blue' ? '파란 띠' : '빨간 띠') + (doc.band === approveColor ? '는 지금 승인' : '는 지금 반려');
}

export class Run {
  /* opt: { seed, short(2회차부터), seen({규칙:1}), coffee(응원 선물 장수), best } */
  constructor(opt = {}) {
    this.seed = opt.seed || 1;
    this.r = rng(this.seed);
    this.at = stageAt(opt.short);
    this.seen = Object.assign({}, opt.seen || {});
    this.coffee = opt.coffee || 0;
    this.best = opt.best || 0;
    this.gauge = GAUGE.start;
    this.n = 0; this.served = 0; this.score = 0; this.combo = 0; this.maxCombo = 0; this.wrong = 0; this.t = 0;
    this.stage = 0; this.approve = 'blue'; this.flips = 0; this.nextFlip = Infinity; this.soft = 0;
    this.fever = 0; this.feverStreak = 0; this.fevers = 0; this.pendingStage = -1;
    this.mode = 'play'; this.modeT = 0; this.pauseT = 0; this.revives = 0;
    this.practice = null; this.events = [];
    this.guideLeft = opt.guide || 0; this.announce = null; this.guided = 0;
    this.rank = 0; this.zone = 0; this.newBestFired = false;
    this.doc = null;
    /* 첫 판 · 첫 규칙: 연습 서류부터 */
    this.enterStage(0);
    if (!this.doc) this.doc = this.makeDoc();
    if (this.mode === 'play') this.pauseT = Math.max(this.pauseT, 1.0);   /* 첫 장 눈에 익힐 1초 */
  }
  emit(type, p = {}) { this.events.push(Object.assign({ type }, p)); }
  takeEvents() { const e = this.events; this.events = []; return e; }
  get rule() { return RULES[this.stage]; }
  activeRules() { return RULES.slice(0, this.stage + 1); }

  /* 규정 메모에 실제로 보이는 줄 (봇과 화면이 같은 것을 씀) */
  memo() {
    const lines = [{ k: 'color', approve: this.approve }];
    if (this.fever > 0) return lines;
    const rej = [];
    if (this.stage >= 1) rej.push('sign');
    if (this.stage >= 2) rej.push('dup');
    if (this.stage >= 4) rej.push('late');
    if (rej.length) lines.push({ k: 'reject', icons: rej });
    if (this.stage >= 5) lines.push({ k: 'urgent' });
    return lines;
  }

  /* 화면에 보이는 것 (봇 판정용 · 그림과 같은 자리) */
  view() {
    const d = this.doc;
    return { mode: this.mode, memo: this.memo(), doc: d ? { band: d.band, signed: d.signed, dup: d.dup, glass: d.glass, clip: d.clip } : null, fever: this.fever > 0, gauge: this.gauge, n: this.n,
      announce: this.announce ? { rule: this.announce.rule, practice: this.announce.practice, t: this.announce.t } : null };
  }

  enterStage(s) {
    this.stage = s;
    const rule = RULES[s];
    if (rule === 'flip') this.nextFlip = this.n + 15 + Math.floor(this.r() * 11);
    this.emit('stage', { s, rule });
    if (!this.seen[rule]) {
      /* 처음 보는 규칙: 연습 서류(시간 정지) — 첫 규칙은 두 장(승인 · 반려) */
      if (rule === 'flip') { this.approve = this.approve === 'blue' ? 'red' : 'blue'; this.flips++; this.emit('flip', { approve: this.approve, practice: true }); }
      const q = this.practiceDocs(rule);
      this.practice = { rule, q, i: 0, tries: 0 };
      this.doc = q[0];
      /* 첫 규칙(색)은 시작 전 안내 창이 맡음 → 바로 연습 · 그 뒤 새 규칙은 가운데 큰 안내부터 */
      if (s > 0) this.startAnnounce(rule, true);
      else { this.mode = 'practice'; this.emit('practice', { rule }); }
    } else {
      /* 아는 규칙: 첫 장은 그 규칙이 보이게 · 색 뒤집기는 다음 장에서 뒤집기 자체가 알림 */
      this.forceRule = rule;
      if (rule === 'flip') { this.nextFlip = this.n; return; }
      if (s > 0) {
        if (this.guideLeft > 0) { this.guideLeft--; this.startAnnounce(rule, false); }
        else { this.pauseT = GAUGE.notice; this.emit('notice', { rule }); }
      }
    }
  }

  /* 가운데 큰 안내: 판 멈춤(시간 · 게이지) → annLock 초 뒤 누르면 계속 */
  startAnnounce(rule, practice) {
    this.mode = 'announce'; this.announce = { rule, practice, t: 0 };
    if (!practice) this.guided++;
    this.emit('announce', { rule, practice, approve: this.approve, at: this.at[this.stage], n: this.n });
  }
  ack() {
    const a = this.announce;
    if (this.mode !== 'announce' || !a || a.t < GAUGE.annLock) return false;
    this.announce = null;
    if (a.practice) { this.mode = 'practice'; this.emit('practice', { rule: a.rule }); }
    else { this.mode = 'play'; this.pauseT = Math.max(this.pauseT, GAUGE.annEye); }
    this.emit('announce_done', { rule: a.rule, practice: a.practice });
    return true;
  }
  /* 색 뒤집기 실행(예고 끝 · 또는 멈춤 안내와 함께) */
  doFlip(guided) {
    this.approve = this.approve === 'blue' ? 'red' : 'blue'; this.flips++; this.soft = 2;
    this.mode = 'play'; this.nextFlip = this.n + 15 + Math.floor(this.r() * 11);
    this.doc = this.makeDoc();
    this.emit('flip', { approve: this.approve, guided: !!guided });
  }

  practiceDocs(rule) {
    const base = { title: this.title(), signed: true, dup: false, glass: this.stage >= 4 ? 1 : 0, clip: false, seed: Math.floor(this.r() * 1e9), practice: true };
    const A = this.approve, R = A === 'blue' ? 'red' : 'blue';
    if (rule === 'color') return [Object.assign({}, base, { band: 'blue', hint: 'band' }), Object.assign({}, base, { band: 'red', hint: 'band', seed: base.seed + 1, title: this.title() })];
    if (rule === 'sign') return [Object.assign({}, base, { band: A, signed: false, hint: 'sign' })];
    if (rule === 'dup') return [Object.assign({}, base, { band: A, dup: true, hint: 'dup' })];
    if (rule === 'flip') return [Object.assign({}, base, { band: A, hint: 'memo' })];
    if (rule === 'late') return [Object.assign({}, base, { band: A, glass: 2, hint: 'glass' })];
    if (rule === 'urgent') return [Object.assign({}, base, { band: R, signed: false, clip: true, hint: 'clip' })];
    return [Object.assign({}, base, { band: A })];
  }

  title() { return DOC_TITLES[Math.floor(this.r() * DOC_TITLES.length)]; }

  makeDoc() {
    const r = this.r, s = this.stage;
    const d = { title: this.title(), band: 'blue', signed: true, dup: false, glass: s >= 4 ? 1 : 0, clip: false, seed: Math.floor(r() * 1e9) };
    this.served++;
    const A = this.approve, R = A === 'blue' ? 'red' : 'blue';
    if (this.fever > 0) { d.band = r() < 0.5 ? A : R; d.glass = 0; return d; }
    const negs = [];
    if (s >= 1) negs.push('sign');
    if (s >= 2) negs.push('dup');
    if (s >= 4) negs.push('late');
    const mix = s >= 5 ? Math.min(0.35, 0.08 + (this.n - this.at[5]) / 600) : s >= 3 ? 0.05 : 0;
    const setNeg = k => { if (k === 'sign') d.signed = false; else if (k === 'dup') d.dup = true; else if (k === 'late') d.glass = 2; };
    const pickNeg = () => {
      /* 새 규칙일수록 자주(가중치 2) */
      const w = negs.map(k => (k === this.newestNeg() ? 2 : 1)); let t = w.reduce((a, b) => a + b, 0) * r();
      for (let i = 0; i < negs.length; i++) { t -= w[i]; if (t <= 0) return negs[i]; } return negs[negs.length - 1];
    };
    const force = this.forceRule; this.forceRule = null;
    if (force === 'urgent' || (s >= 5 && r() < 0.15)) {
      d.clip = true; d.band = r() < 0.5 ? A : R;
      if (r() < 0.55 && negs.length) setNeg(pickNeg());
      return d;
    }
    if (force && force !== 'flip' && force !== 'color') { d.band = A; setNeg(force); return d; }
    if (r() < 0.5) { d.band = A; return d; }
    /* 반려 서류: 색 때문이거나 반려 표시 때문 */
    const reasons = ['color'].concat(negs);
    const k = reasons.length === 1 || r() < 1 / (reasons.length + 0.5) ? 'color' : pickNeg();
    if (k === 'color') { d.band = R; if (negs.length && r() < mix) setNeg(pickNeg()); }
    else { d.band = r() < 0.6 ? A : R; setNeg(k); if (r() < mix) setNeg(pickNeg()); }
    return d;
  }
  newestNeg() { return this.stage >= 4 ? 'late' : this.stage >= 2 ? 'dup' : 'sign'; }

  update(dt) {
    if (this.mode === 'over') return;
    if (this.mode === 'practice') return;   /* 연습 서류: 시간 정지 */
    if (this.mode === 'announce') { this.announce.t += dt; return; }   /* 가운데 큰 안내: 시간 정지 */
    this.t += dt;
    if (this.mode === 'flipwarn') {
      this.modeT -= dt;
      if (this.modeT <= 0) this.doFlip(false);
      return;
    }
    if (this.fever > 0) {
      this.fever -= dt;
      if (this.fever <= 0) { this.fever = 0; this.endFever(); }
      return;   /* 폭주 중 게이지 정지 */
    }
    if (this.pauseT > 0) { this.pauseT -= dt; return; }
    if (this.coffee > 0 && this.n < this.coffee) return;   /* 응원 선물 '출근 커피': 첫 N장 게이지 안 줄어듦 */
    this.gauge -= drain(this.n) * dt;
    if (this.gauge <= 0) { this.gauge = 0; this.mode = 'over'; this.emit('over'); }
  }

  endFever() {
    this.feverStreak = 0;
    this.emit('fever_off');
    this.doc = this.makeDoc();
    this.checkStage();
  }

  checkStage() {
    if (this.fever > 0) return;
    let want = 0; for (let i = 0; i < this.at.length; i++) if (this.n >= this.at[i]) want = i;
    if (want > this.stage) { this.enterStage(this.stage + 1); return true; }
    return false;
  }

  /* side: 'A' 승인 | 'R' 반려 → 결과 */
  answer(side) {
    if (this.mode === 'over') return { blocked: 'over' };
    if (this.mode === 'flipwarn') return { blocked: 'flip' };
    if (this.mode === 'announce') { const acked = this.ack(); return { blocked: 'announce', acked }; }   /* 안내 중 누름 = 계속(도장 아님) */
    const doc = this.doc, want = judge(doc, this.approve), ok = side === want;
    if (this.mode === 'practice') {
      const P = this.practice;
      if (!ok) { P.tries++; this.emit('practice_retry', { rule: P.rule }); return { ok: false, practice: true, doc, why: reason(doc, this.approve), want }; }
      P.i++;
      if (P.i < P.q.length) { this.doc = P.q[P.i]; return { ok: true, practice: true, doc, want, more: true }; }
      this.seen[P.rule] = 1; this.practice = null; this.mode = 'play';
      this.emit('practice_done', { rule: P.rule });
      this.doc = this.makeDoc();
      return { ok: true, practice: true, doc, want, done: true };
    }
    let res;
    if (ok) {
      this.n++; this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
      const pts = Math.round(10 * comboMult(this.combo) * (this.fever > 0 ? 2 : 1));
      this.score += pts;
      this.gauge = Math.min(GAUGE.max, this.gauge + GAUGE.gain);
      if (this.fever <= 0) this.feverStreak++;
      res = { ok: true, doc, want, pts };
      const rk = rankAt(this.n); if (rk > this.rank) { this.rank = rk; this.emit('promote', { rank: rk }); }
      const z = zoneAt(this.n); if (z > this.zone) { this.zone = z; this.emit('zone', { zone: z }); }
      if (this.n % 10 === 0) this.emit('floor', { floor: floorAt(this.n) });
      if (this.best > 0 && this.n === this.best + 1 && !this.newBestFired) { this.newBestFired = true; this.emit('best', { n: this.n }); }
    } else {
      this.wrong++; this.combo = 0; this.feverStreak = 0;
      const cut = this.soft > 0 ? GAUGE.miss / 2 : GAUGE.miss;
      this.gauge = Math.max(0, this.gauge - cut);
      if (this.fever > 0) { this.fever = 0; this.emit('fever_off', { broke: true }); }
      res = { ok: false, doc, want, why: reason(doc, this.approve), cut };
      if (this.gauge <= 0) { this.mode = 'over'; this.emit('over'); return res; }
    }
    if (this.soft > 0) this.soft--;
    /* 다음 서류 · 단계 · 폭주 · 뒤집기 */
    if (ok && this.fever <= 0 && this.feverStreak >= GAUGE.feverNeed) {
      this.fever = GAUGE.feverTime; this.fevers++; this.emit('fever_on');
      this.doc = this.makeDoc(); return res;
    }
    if (this.fever <= 0 && this.checkStage()) { if (!this.practice) this.doc = this.makeDoc(); return res; }
    if (this.fever <= 0 && this.stage >= 3 && this.n >= this.nextFlip && this.mode === 'play') {
      /* 처음 몇 번: 바로 뒤집고 멈춤 안내 · 익숙해진 뒤: 1.5초 예고 카드 */
      if (this.guideLeft > 0) { this.guideLeft--; this.doFlip(true); this.startAnnounce('flip', false); return res; }
      this.mode = 'flipwarn'; this.modeT = GAUGE.flipWarn; this.emit('flipwarn'); this.doc = null; return res;
    }
    this.doc = this.makeDoc();
    return res;
  }

  /* 이어하기: 서류 다시 받기 · 게이지 반 · 탑 그대로 */
  revive() { this.revives++; this.gauge = 50; this.mode = 'play'; this.pauseT = 1.0; this.combo = 0; this.feverStreak = 0; if (!this.doc) this.doc = this.makeDoc(); this.emit('revive'); }
}
