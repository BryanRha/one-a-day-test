// 한 판 진행: 오디오 시계 → 엔진(판정) → 그리기 · 손맛(빛 · 소리 · 한마디) — 연출 기준서 docs/FEEL.md
//   곡 위치 p = A.heard() − t0 − 싱크(초) · 입력은 이벤트가 일어난 순간의 시각으로 판정 (프레임 지연 없음)
//   순서: 판정(engine) → 타격음(오디오 시계로 바로) → 캔버스 이펙트 등록(fx.js 풀) → 판정 글자 · 콤보 DOM 은 다음 프레임에 한 번에
import { A } from './audio.js?v=396965aff1';
import { Session, parseChart, clock, WIN } from './engine.js?v=396965aff1';
import { makeRenderer, laneAt, laneU, wrongWay } from './render.js?v=396965aff1';
import { makeFx } from './fx.js?v=396965aff1';
import { Live } from './live.js?v=396965aff1';
import { Signal } from './signal.js?v=396965aff1';

const $ = s => document.querySelector(s);
const fmt = t => { t = Math.max(0, t); return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; };
const KEYS = { d: 0, f: 1, j: 2, k: 3, D: 0, F: 1, J: 2, K: 3 };
const LEAD = 3.4;   /* 첫 노트 전 여유 (곡이 이만큼 뒤에 시작) · 제목 카드 → READY(−1.6초) → GO(−0.35초) */
/* 안내 카드 (v0.5.3 대표: 확인 단추) — 제목 카드 1.8초 → 곡 시계를 멈추고 안내 카드(「확인」을 누를 때까지 기다림, 두 장이면 한 장씩)
   → 확인 시점부터 다시 예약: POST 초 뒤 (연습 페이더) → READY → GO → 곡. 안내가 없는 판은 그대로 LEAD */
const POST = 0.6;
const READY_AT = -1.6, GO_AT = -0.35;
const GUIDE_AT = 1.8;   /* 안내 카드가 뜨는(시계가 멈추는) 자리: 시작 1.8초 뒤 */
/* 페이더 첫 만남 (v0.5.1 · 검수 B-1): 안내 카드 → 판정 없는 느린 연습 페이더 1개(곡 앞 소리 없는 구간) → READY
   PRACTICE_LEN = 연습 페이더 길이(초, 곡의 페이더 0.6~1.8초보다 느긋하게) · 연습이 끝나고 READY 까지 0.8초 */
const PRACTICE_LEN = 2.2, PRACTICE_GAP = 0.8;
/* 슈퍼챗 띠 (미리 쓴 문구 · 점수 영향 없음) */
const SC_NICK = ['새벽세시', '701호', '하루팬1호', '페이더요정', '옥상구경꾼', '첫방부터봄', '막차탑승객', '야간근무중'];
const SC_AMT = [1000, 2000, 3000, 5000, 10000];
const SC_MSG = ['응원해요!', 'PD님 커피값', '오늘 방송 최고', '끝까지 가자', '목소리 좋다', '오늘도 출석'];   /* 「첫 슈퍼챗」 문구는 두 번째에도 나와서 뺌 (검수 C-3) */
/* 새 노트 안내 한 줄씩 (ONAIR_PLAN 10장 · 첫 등장 화) */
const GUIDE_ROW = {
  sc: '<div class="row"><i class="g-sc">₩</i><p><b>슈퍼챗</b>금빛 노트도 톡 · 후원이 들어와요</p></div>',
  fader: '<div class="row"><i class="g-fader"><u></u></i><p><b>페이더</b>누른 채 화살표 쪽 끝까지 밀어요 · 곧 연습 한 번</p></div>',
  cue: '<div class="row"><i class="g-cue"><s>3</s><s>2</s><s>1</s></i><p><b>큐</b>판정선 위 3 · 2 · 1 다음 박에 톡</p></div>',
};
/* 판정 글자 애니메이션 (등장 · 튐 · 머묾 · 사라짐) — Web Animations: 강제 레이아웃 없음 */
/* v0.3.1 검수 A1: 첫 프레임부터 불투명(바로 읽힘) · 크기만 1.4 → 1 로 튐 */
const JUDGE_K = [{ opacity: 1, transform: 'scale(1.4)' }, { opacity: 1, transform: 'scale(.97)', offset: 0.14 }, { opacity: 1, transform: 'scale(1)', offset: 0.26 }, { opacity: 1, transform: 'translateY(0)', offset: 0.7 }, { opacity: 0, transform: 'translateY(-6px)' }];
const MISS_K = [{ opacity: 0, transform: 'translateY(-2px)' }, { opacity: 0.75, offset: 0.2 }, { opacity: 0.75, offset: 0.6 }, { opacity: 0, transform: 'translateY(4px)' }];

/* 피버용 밀도: 0.25초 칸마다 앞뒤 1초 안 노트 수(초당) · 문턱 = 상위 25%, 최소 초당 4개 */
function density(ns) {
  const end = ns.length ? ns[ns.length - 1].end + 2 : 1, d = new Float32Array(Math.ceil(end * 4) + 1);
  let a = 0, b = 0;
  for (let i = 0; i < d.length; i++) { const t = i / 4; while (b < ns.length && ns[b].t < t + 1) b++; while (a < b && ns[a].t < t - 1) a++; d[i] = (b - a) / 2; }
  const nz = Array.from(d).filter(x => x > 0).sort((x, y) => x - y);
  return { d, th: Math.max(4, nz.length ? nz[Math.floor(nz.length * 0.75)] : 99) };
}

export const Play = {
  on: false, paused: false, sess: null, auto: null,
  /* opt: { song, chart, diff, entry(오디오), offset(ms), speed, shake, sfx, cover, diva:{name,en,face}, chapter, cheer:{n:문장}, onEnd(result) } */
  start(opt) {
    this.opt = opt; this.on = true; this.paused = false; this.ended = false; this.introOff = false;
    /* 페이더 첫 만남이면 연습 페이더 시각을 노트 속도로 정함 (안내 카드가 사라진 뒤 떨어지기 시작) */
    const spd = 12 + opt.speed * 5, fall = 48 / spd, guided = !!(opt.guides && opt.guides.length), prac = guided && opt.guides.includes('fader');
    /* 첫 실행 리허설 (v0.7.1 · tutorial.md): 안내 카드 대신 곡 앞 소리 없는 구간에서 노트 종류를 하나씩 직접 쳐 봄 (점수 · 콤보 · 판정 개수에 안 셈 · 틀려도 감점 없음) */
    const drill = !guided && opt.drill ? this.drillPlan(opt, fall) : null;
    this.lead = drill ? drill.lead : prac ? GUIDE_AT + POST + fall + PRACTICE_LEN + PRACTICE_GAP - READY_AT : guided ? GUIDE_AT + POST + 0.3 - READY_AT : LEAD;
    this.pHold = -this.lead + GUIDE_AT; this.guideEnd = this.pHold;   /* 확인 전엔 곡 위치가 여기서 멈춤 */
    this.waiting = guided; this.frozen = false;
    const f0 = prac && opt.chart.diffs[opt.diff].notes.find(n => n[3] === 'fader'), fdir = f0 && f0[4] < f0[1] ? -1 : 1; this.fdir = fdir;   /* 연습 페이더는 그 곡 첫 페이더와 같은 쪽으로 (v0.7.4 · 왼쪽 · 오른쪽 모두 나옴) */
    const notes = parseChart(opt.chart, opt.diff, opt.entry.shift, prac ? { fader: { at: READY_AT - PRACTICE_GAP - PRACTICE_LEN, len: PRACTICE_LEN, calm: 15, l: fdir > 0 ? 1 : 2, to: fdir > 0 ? 2 : 1 } } : drill ? { drill: drill.notes } : null);
    this.drill = drill ? { notes: notes.filter(n => n.drill), say: '', done: false, end: drill.end } : null;
    this.prac = prac ? notes.find(n => n.practice) : null; this.pracState = '';
    this.sess = new Session(notes); this.notes = notes;
    this.lastT = notes.length ? Math.max(...notes.map(n => n.end)) : 1;
    this.endAt = Math.min(opt.entry.dur, this.lastT + 2.2);
    if (!this.fxs) this.fxs = makeFx(opt.theme);
    this.fxs.setTheme(opt.theme); this.fxs.reset(); this.fxs.lite = !!opt.lite;
    this.guideState = ''; this.readyFired = false; this.fevOn = false; this.bandAt = -99; clearTimeout(this.drillT);
    this.st = { slideU: [null, null, null, null], slideU0: [null, null, null, null], wrong: [false, false, false, false], hint: [0, 0, 0, 0], p: -this.lead, notes, spd, clk: clock(opt.chart, opt.entry.shift), missAt: WIN.good, pressed: [false, false, false, false], flash: [0, 0, 0, 0], drawFrom: 0, now: performance.now() / 1000, dt: 0.016, pulse: 0, fever: 0, held: [false, false, false, false], fx: this.fxs, theme: this.fxs.theme };
    this.down = [0, 0, 0, 0]; this.ptr = new Map(); this.shown = 0; this.lastCheer = 0;
    this.pend = []; this.prevCombo = 0; this.fcShown = false; this.readyState = ''; this.chordSeen = new Set(); this.work = 0; this.iv = []; this.refresh = 0; this.offRate = false; this.slowT = 0; this.autoLite = false; this.txt = {};
    this.dens = density(notes);
    if (!this.R) this.R = makeRenderer($('#p_cv'));
    this.fit();
    $('#play').className = 'scr on ' + this.fxs.theme.judge;
    Live.start({ live: opt.live, subs: opt.subs || [300, 300], lite: !!opt.lite, fan: opt.fan || [], burst: !!opt.burst });   /* fan · burst = v0.6 캐스트 채널 단계 1 · 2 (채팅 · 하트 안에서만) */ this.fixAt = 0; this.scAt = 0; this.scGot = 0; this.scSum = 0; this.scTotal = notes.filter(n => n.sp === 'sc').length;
    if (opt.guestHello) Live.queue.push({ cast: true, who: opt.guestHello.name, text: opt.guestHello.text });   /* 게스트 인사는 생방송 채팅으로 (오늘 화면 캐스트 카드에 섞지 않음 · 검수 C-6) */
    /* 사고 수습 (ONAIR_PLAN 6장 · v0.5): 한 판 opt.guards 회 — 머리 MISS 를 콤보만 이어 줌 (점수 · 판정 개수 그대로 · engine 이 보장) */
    this.guardsLeft = opt.guards || 0;
    this.sess.hooks.miss = (n, lane, tail) => { if (!tail && this.guardsLeft > 0) { this.guardsLeft--; return 'guard'; } return null; };
    /* 송출 신호 (v0.8 · 스테이지 실패): opt.signal = { off · delays · shield } — 판정만 읽음(점수 · 등급 · 수습 그대로) */
    this.sig = new Signal(opt.diff, opt.signal || {}); this.failed = false; this.conts = 0; this.sigUI(true);
    this.ctLast = -1; this.ctAt = performance.now(); this.replay = false; this.stalls = 0;   /* 오디오 시계 감시 (v0.8.2 · 아래 frame) */
    this.buildGuide(opt.guides || []);
    /* 화면 채우기 */
    $('#p_cov').style.backgroundImage = `url(${opt.cover})`; $('#p_thumb').style.backgroundImage = `url(${opt.cover})`;
    $('#p_title').textContent = opt.song.title; $('#p_sub').textContent = opt.subLine || `${opt.song.artist} · 노래 ${opt.diva.name}`;
    $('#p_len').textContent = fmt(opt.entry.dur); $('#p_t').textContent = '0:00'; $('#p_bar').style.width = '0';
    $('#p_score').textContent = '0'; $('#p_acc').textContent = '100.00%'; $('#p_fc').className = 'fcm'; $('#p_shake').classList.remove('fcing');
    $('#p_chap').innerHTML = `<b>${opt.chapter}</b>${opt.chapNote ?? ' · 끝까지 방송하면 개인 채널이 열려요'}`; $('#p_chap').style.opacity = 1;
    const cb = $('#p_combo'); cb.classList.remove('on', 'gold'); cb.querySelector('b').textContent = '0'; cb.style.transform = '';
    $('#p_judge').className = 'judge'; $('#p_judge b').textContent = ''; $('#p_judge small').textContent = ''; $('#p_ready').className = 'ready'; $('#p_mile').className = 'mile'; $('#p_cut').classList.remove('on'); $('#p_banner').className = 'banner';
    const it = $('#p_intro'); it.querySelector('em').textContent = `${opt.diff === 'easy' ? 'EASY' : opt.diff === 'hard' ? 'HARD' : 'NORMAL'} · LV.${opt.chart.diffs[opt.diff].lv}`;
    it.querySelector('b').textContent = opt.song.title; it.querySelector('span').textContent = opt.subLine || `${opt.song.artist} · 노래 ${opt.diva.name}`;
    it.querySelector('i').textContent = opt.themeLine || '';   /* 게스트를 앉힌 판: 「연출 · 벨라 태엽 톱니」 (검수 B-5) */
    it.classList.remove('on'); void it.offsetWidth; it.classList.add('on');
    $('#p_cut .face').style.backgroundImage = `url(${opt.diva.face})`; $('#p_cut small').textContent = opt.diva.en;
    const t0 = A.play(opt.entry, -this.lead, 0.08);
    this.drillTicks(t0);
    $('#p_guide').className = 'guide'; $('#p_sc').className = 'scb'; $('#p_prac').className = 'prac';
    A.fxPlay('whoosh', 0.5);
    /* READY · GO 소리: 곡 위치에 맞춰 오디오 시계로 예약 (화면 글자와 같은 순간) */
    this.schedCues(t0); this.pracRetry = 0;
    this.bind();
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.frame);
  },
  /* 캔버스 해상도: 최대 2배 (연출 줄이기 1.5배) — 폰에서 60fps */
  fit() { const dpr = Math.min(this.opt && this.opt.lite ? 1.5 : 2, (window.devicePixelRatio || 1) * (window.__scale || 1)); this.R.resize(390, 844, dpr); },
  pos(perfMs) { return A.pos(perfMs) - (this.opt.offset || 0) / 1000; },
  evMs(e) { const t = e && e.timeStamp; const n = performance.now(); return (t && Math.abs(t - n) < 1000) ? t : n; },

  /* ---------- 입력 ---------- */
  press(lane, ms) {
    if (!this.on || this.paused || this.ended || this.waiting) return;   /* 안내 카드를 확인하기 전엔 누름 없음 */
    this.down[lane]++; this.st.pressed[lane] = true; this.st.flash[lane] = 1;
    const t = this.pos(ms);
    /* 페이더를 잡은 채 목표 레인을 누름(키보드 · 두 번째 손가락) = 밀기 (지나가는 레인은 채보 규칙상 비어 있음) */
    const sl = this.sess.slide(lane, t, true); if (sl) { const o = this.sess.held.findIndex(h => h === sl); if (o >= 0) this.st.slideU[o] = sl.to + 0.5; return this.onReach(sl); }
    for (const m of this.sess.settle(t)) this.fx(m);   /* 앞 노트 MISS 를 먼저 (이벤트 시각 순서) */
    const e = this.sess.press(lane, t);
    if (e) { this.fx(e); this.flush(performance.now() / 1000); }   /* 판정 글자는 누른 그 자리에서 (다음 프레임 기다리지 않음 · 검수 A1) */ else if (this.opt.hitsnd !== false) A.fxPlay('soft', this.opt.sfx * 0.45);
  },
  release(lane, ms) {
    if (!this.on) return;
    this.down[lane] = Math.max(0, this.down[lane] - 1);
    if (this.down[lane]) return;
    this.st.pressed[lane] = false;
    if (this.paused || this.ended) return;
    const e = this.sess.release(lane, this.pos(ms)); if (e) this.fx(e);
  },
  bind() {
    if (this.bound) return; this.bound = true;
    const tz = $('#p_touch'), toLane = e => { const r = $('#box').getBoundingClientRect(), s = r.width / 390; return laneAt((e.clientX - r.left) / s); };
    const toU = e => { const r = $('#box').getBoundingClientRect(), s = r.width / 390; return laneU((e.clientX - r.left) / s); };
    tz.addEventListener('pointerdown', e => { e.preventDefault(); const l = toLane(e); this.ptr.set(e.pointerId, l); this.st.slideU[l] = null; this.st.slideU0[l] = toU(e); this.st.wrong[l] = false; try { tz.setPointerCapture(e.pointerId); } catch { /* */ } this.press(l, this.evMs(e)); });
    /* 손가락이 옆 레인으로 미끄러지면: 원래 레인은 떼고 새 레인 누름 (롱노트 잡는 중이면 그대로) */
    tz.addEventListener('pointermove', e => {
      if (!this.ptr.has(e.pointerId)) return; const l = toLane(e), o = this.ptr.get(e.pointerId);
      /* 페이더를 잡은 손가락: 손잡이 · 키 패드가 손가락 자리를 따라감 (레인 안 움직임도) */
      if (this.sess && this.sess.held[o] && this.sess.held[o].sp === 'fader') { const h = this.sess.held[o], u = toU(e), u0 = this.st.slideU0[o] ?? h.l + 0.5; this.st.slideU[o] = u; this.st.wrong[o] = !h.reached && wrongWay(this.st.wrong[o], (u - u0) * Math.sign(h.to - h.l)); }   /* 반대로 미는가 (FEEL.md 10-7) */
      if (l === o) return;
      const h = this.sess && this.sess.held[o];
      /* 페이더 잡은 손가락이 옆으로: 원래 레인은 그대로 잡고(뗄 때 꼬리 판정) 목표 쪽 도달만 확인 */
      if (h) { if (h.sp === 'fader' && this.on && !this.paused) { this.st.flash[l] = 1; const r = this.sess.slide(l, this.pos(this.evMs(e))); if (r) this.onReach(r); } return; }
      this.ptr.set(e.pointerId, l); this.release(o, this.evMs(e)); this.press(l, this.evMs(e));
    });
    const up = e => { if (!this.ptr.has(e.pointerId)) return; const l = this.ptr.get(e.pointerId); this.ptr.delete(e.pointerId); this.st.slideU[l] = null; this.release(l, this.evMs(e)); };
    tz.addEventListener('pointerup', up); tz.addEventListener('pointercancel', up); tz.addEventListener('lostpointercapture', up);
    $('#p_guide').addEventListener('click', e => { if (e.target.closest('[data-g=ok]')) this.confirm(); });
    $('#p_prac').addEventListener('click', e => { if (e.target.closest('[data-d=skip]')) this.drillSkip(); });
    addEventListener('keydown', e => { if (!this.on || e.repeat) return; if (this.waiting && this.frozen && !this.paused && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return this.confirm(); } if (e.key in KEYS) { e.preventDefault(); this.press(KEYS[e.key], this.evMs(e)); } });
    addEventListener('keyup', e => { if (!this.on) return; if (e.key in KEYS) this.release(KEYS[e.key], this.evMs(e)); });
    $('#p_pause').addEventListener('click', () => this.opt.onPause && this.opt.onPause());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.on && !this.paused && !this.ended) this.opt.onPause && this.opt.onPause(); });
    addEventListener('resize', () => this.R && this.fit());
  },

  /* ---------- 손맛 ---------- */
  /* 판정 하나: 소리는 바로, 캔버스 이펙트는 풀에 등록, DOM(글자 · 콤보)은 다음 프레임에 */
  fx(e) {
    const o = this.opt, F = this.fxs, now = performance.now() / 1000;
    if (e.practice && e.note.drill) { this.drillFx(e, now); return; }   /* 리허설: 터짐 · 소리 · 칭찬 글만 */
    if (e.practice) { this.practiceFx(e, now); return; }   /* 연습 페이더: 판정 글자 · 콤보 · 채팅 없이 보여 주기만 */
    if (this.sig && !this.sig.down) { const k = this.sig.judge(e, this.st.p, this.st.fever); if (this.sig.v >= 60) this.sigHi = this.st.p; if (k && k !== 'ok') this.sigEv(k, now); else this.sigUI(); }
    if (e.j !== 'miss') {
      if (e.tail) { if (e.j === 'perfect') { F.tail(e.lane, now); if (o.hitsnd !== false) A.hit('tail', o.sfx); } }
      else {
        F.hit(e.lane, e.j, now); e.note.hitAt = now;
        let chord = false;
        if (e.note.chord) { const m = this.notes[e.note.pair], key = Math.min(e.note.id, e.note.pair); if (m && m.head && m.head !== 'miss' && !this.chordSeen.has(key)) { this.chordSeen.add(key); F.chord(e.lane, m.l, now); chord = true; } }
        if (o.hitsnd !== false) A.hit(chord ? 'chord' : e.j, o.sfx);
        const sp = e.note.sp;
        if (sp === 'sc' && e.j !== 'good') this.superchat(now, e.lane);
        if (sp === 'cue') { F.cue(e.lane, now); if (o.hitsnd !== false) A.fxPlay('cue', o.sfx * 0.8); this.vib(18); }
      }
    } else { F.miss(e.lane); this.missFx(e); }
    this.pend.push(e);
  },
  /* 슈퍼챗 받음: 금화 + 위쪽 띠(시청자 · 금액) + 캐스트 감사 한마디 · 결과에 「받은 슈퍼챗 n/3」 (점수 영향 없음) */
  superchat(now, lane) {
    const o = this.opt; this.scGot++;
    this.fxs.superchat(lane, now);
    if (o.hitsnd !== false) A.fxPlay('coin', o.sfx * 0.85);
    this.vib(12);
    const nick = SC_NICK[Math.floor(Math.random() * SC_NICK.length)], amt = SC_AMT[Math.floor(Math.random() * SC_AMT.length)]; this.scSum += amt;
    const b = $('#p_sc'); b.innerHTML = `<i>₩</i><b>${amt.toLocaleString('en-US')}</b><span>${nick}</span><em>${SC_MSG[Math.floor(Math.random() * SC_MSG.length)]}</em>`;
    b.className = 'scb'; void b.offsetWidth; b.className = 'scb on';
    Live.heart(3);
    const first = o.firstSc && this.scGot === 1;
    if (now > this.scAt) { this.scAt = now + 4; this.cutin(first ? '어, 첫 슈퍼챗이에요! 고마워요!' : o.scThanks || `${nick}님, 고마워요!`); }   /* 캐스트 말투 (v0.7) */
  },
  /* 팬 일동 후원 띠 (v0.7 · 3단계 캐스트 · 피버가 켜질 때 한 번): 슈퍼챗 띠와 같은 자리(y 178~208 · 레인 맨 위 먼 곳) · 누를 수 없음 · 금액은 극 중 표기 · 점수 · 슈퍼챗 집계와 무관 */
  fanBand() {
    const o = this.opt; if (!o.fanBand) return;
    const b = $('#p_sc'); if (b.classList.contains('on') && b.getAnimations().some(a => a.playState === 'running')) return;   /* 진짜 슈퍼챗 띠가 떠 있으면 양보 */
    b.innerHTML = `<i>♥</i><b>10,000</b><span>${o.fanBand.name} 팬 일동</span><em>오늘 방송 최고</em>`;
    b.className = 'scb fan'; void b.offsetWidth; b.className = 'scb fan on';
    if (o.hitsnd !== false) A.fxPlay('coin', o.sfx * 0.45);
  },
  /* READY · GO 소리를 오디오 시계로 예약 (연습을 다시 내리면 취소하고 새 시각으로) */
  schedCues(t0) {
    for (const c of this.cueSrc || []) { try { c.stop(); } catch { /* */ } }
    this.cueSrc = [];
    if (t0 != null && this.opt.hitsnd !== false) this.cueSrc = [A.fxPlay('ready', this.opt.sfx * 0.7, t0 + READY_AT), A.fxPlay('go', this.opt.sfx * 0.8, t0 + GO_AT)].filter(Boolean);
  },
  /* 연습을 못 했으면 한 번만 다시 내림 (재검수 B-1): 곡은 아직 소리 없는 구간이라 시계만 연습 앞으로 되감음 → 노트가 다시 위에서 내려옴
     두 번째도 못 하면 그대로 곡으로 (막힘 없음) */
  pracAgain() {
    const n = this.prac, s = this.sess, fall = 48 / this.st.spd;
    n.head = n.tail = null; n.holding = false; n.reached = false; n.hitAt = 0; n._at = null; n._skip = false;
    for (let l = 0; l < 4; l++) if (s.held[l] === n) s.held[l] = null;
    s.cursor = 0; this.st.drawFrom = 0; this.st.slideU.fill(null); if (this.auto) this.auto.i = 0;
    const from = Math.max(this.guideEnd + 0.1, n.t - fall - 0.5);
    const t0 = A.play(this.opt.entry, from, 0.05); this.schedCues(t0);
  },
  /* ---------- 리허설 (첫 실행 한 번 · v0.7.1) ----------
     곡의 박자(대표 BPM)로 2박마다: 톡 셋 → 길게 하나 → 둘 함께 → (그 곡에 슈퍼챗이 있으면) 금빛 하나 · 박마다 작은 틱 소리
     판정 창은 보통 노트와 같고, 칭찬 글이 바로 뜸 · 틀려도 「괜찮아요」 뒤 그대로 진행(막힘 · 다시 하기 없음) · 「건너뛰기」 하면 바로 READY */
  drillPlan(opt, fall) {
    const spb = 60 / Math.max(80, Math.min(180, opt.chart.bpm || 120)), gap = Math.max(0.75, spb * 2), hasSc = opt.drillSc;
    const steps = [{ l: 1, step: 'tap' }, { l: 2, step: 'tap' }, { l: 1, step: 'tap' }, { l: 2, step: 'long', len: Math.max(1.1, spb * 3) }, { l: 1, step: 'chord', pair: 2 }, ...(hasSc ? [{ l: 2, step: 'sc', sp: 'sc' }] : [])];
    const start = GUIDE_AT - 0.2 + fall, out = []; let t = 0;
    for (const s of steps) { out.push({ t, l: s.l, len: s.len, sp: s.sp, step: s.step }); if (s.pair != null) out.push({ t, l: s.pair, step: s.step }); t += (s.len || 0) + gap; }
    const len = t - gap, lead = start + len + 0.9 - READY_AT;
    for (const n of out) n.t += -lead + start;
    return { notes: out, lead, end: -lead + start + len };
  },
  drillSay(k, hit) {
    const T = { tap: ['리허설 · 점수 없음', '노트가 선에 닿을 때 그 레인을 톡'], long: ['길게', '닿으면 누르고, 끝까지 그대로'], chord: ['둘 함께', '두 레인을 같이 톡'], sc: ['슈퍼챗', '금빛 노트도 톡 · 후원이 들어와요'], end: ['좋아요, 준비 끝!', '이제 진짜 방송이에요'] };
    const P = { perfect: 'PERFECT · 딱 맞아요!', great: 'GREAT · 좋아요!', good: 'GOOD · 조금만 더 선 가까이', miss: '괜찮아요, 다음 노트에서' };
    const t = T[k] || T.tap, el = $('#p_prac');
    el.innerHTML = `<b>${hit ? P[hit] : t[0]}</b><span>${t[1]}</span>${k === 'end' ? '' : '<button class="dskip" data-d="skip">건너뛰기</button>'}`; el.className = 'prac drill on' + (hit && hit !== 'miss' ? ' ok' : hit ? ' again' : '');
    this.drill.say = k;
  },
  drillFx(e, now) {
    const F = this.fxs, o = this.opt;
    if (e.j !== 'miss') { if (e.tail) F.tail(e.lane, now); else { F.hit(e.lane, e.j, now); e.note.hitAt = now; if (e.note.sp === 'sc') F.superchat(e.lane, now); } if (o.hitsnd !== false) A.hit(e.tail ? 'tail' : e.j, o.sfx); }
    if (!e.tail || e.j === 'miss') this.drillSay(e.note.drill, e.j);
  },
  drillTick(p) {
    const d = this.drill; if (!d || d.done) return;
    if (p >= d.end + 0.35) { d.done = true; this.drillSay('end'); clearTimeout(this.drillT); this.drillT = setTimeout(() => { $('#p_prac').className = 'prac'; }, 1200); return; }
    if (p < -this.lead + 1.7) return;   /* 제목 카드가 걷힌 뒤부터 */
    const next = d.notes.find(n => !n.head && n.t - p < 1.6); if (next && d.say !== next.drill && !(d.notes.some(n => n.head && n.drill === d.say && p - n.t < 0.6))) this.drillSay(next.drill);
  },
  /* 리허설 노트가 선에 닿는 박마다 작은 틱 (오디오 시계로 예약 · 건너뛰기 · 그만하기 때 취소) */
  drillTicks(t0) {
    for (const c of this.drillSrc || []) { try { c.stop(); } catch { /* */ } }
    this.drillSrc = [];
    if (t0 == null || !this.drill || this.opt.hitsnd === false) return;
    for (const t of [...new Set(this.drill.notes.map(n => n.t))]) { const x = A.fxPlay('tick', (this.opt.sfx || 0.5) * 0.5, t0 + t); if (x) this.drillSrc.push(x); }
  },
  /* 건너뛰기: 남은 리허설 노트를 치운 것으로 하고 곡 시계를 READY 바로 앞으로 (소리 없는 구간이라 되감기 · 앞당기기만) */
  drillSkip() {
    const d = this.drill; if (!d || d.done || !this.on) return;
    for (const n of d.notes) if (!n.head) { n.head = 'perfect'; n.tail = n.kind === 'long' ? 'perfect' : null; n.t = n.end = -99; }
    for (let l = 0; l < 4; l++) if (this.sess.held[l] && this.sess.held[l].drill) this.sess.held[l] = null;
    this.sess.notes.sort((a, b) => a.t - b.t); this.sess.cursor = 0; this.st.drawFrom = 0; if (this.auto) this.auto.i = 0;
    d.done = true; d.skipped = true; $('#p_prac').className = 'prac'; this.drillTicks(null);
    const t0 = A.play(this.opt.entry, Math.max(this.st.p, READY_AT - 0.6), 0.05); this.schedCues(t0);
  },
  /* 연습 페이더 (판정 없음): 머리 = 누름 터짐 · 끝 = 닿았으면 마무리 터짐 + 「좋아요」 / 못 닿았으면 부드럽게 */
  practiceFx(e, now) {
    const F = this.fxs, o = this.opt;
    if (!e.tail) { if (e.j !== 'miss') { F.hit(e.lane, 'perfect', now); if (o.hitsnd !== false) A.hit('perfect', o.sfx); } return; }
    if (e.j === 'perfect') { F.tail(e.note.to, now); if (o.hitsnd !== false) A.hit('tail', o.sfx); this.pracSay('ok'); }
    else if (!this.pracRetry) { this.pracRetry = 1; this.pracSay('retry'); this.pracAgain(); }
    else this.pracSay('again');
  },
  /* 연습 안내 글: 떨어질 때 · 잡았을 때 · 닿았을 때 · 끝 */
  pracSay(k) {
    if (this.pracState === k || this.pracState === 'ok' || (this.pracState === 'retry' && k === 'fall' && Date.now() < this.pracRetryAt)) return; this.pracState = k; if (k === 'retry') this.pracRetryAt = Date.now() + 1300;
    const n = this.prac, dir = n && n.to > n.l ? '오른쪽' : '왼쪽';
    const T = { fall: ['연습 · 점수 없음', `떨어지면 꾹 누르고 ${dir} 레인까지 밀어요`], hold: ['좋아요, 그대로', `${dir}으로 쭉 밀어요`], ok: ['좋아요!', '곡에서도 이렇게 밀면 돼요'], wrong: ['반대쪽이에요', `${dir}으로 밀어요 ${n && n.to > n.l ? '→' : '←'}`], retry: ['괜찮아요', '한 번 더 내려와요 · 언제 잡아도 돼요'], again: ['괜찮아요', '곡에서 몇 번 더 나와요 · 천천히 밀어 봐요'] }[k];
    const el = $('#p_prac'); el.innerHTML = `<b>${T[0]}</b><span>${T[1]}</span>`; el.className = 'prac on ' + k;
    clearTimeout(this.pracT); if (k === 'ok' || k === 'again') this.pracT = setTimeout(() => { el.className = 'prac'; }, 1500);
  },
  /* 페이더가 목표 레인에 닿음 */
  onReach(n) {
    const now = performance.now() / 1000;
    if (n.practice) this.pracSay('ok');
    this.fxs.faderReach(n.l, n.to, now); this.st.flash[n.to] = 1;
    if (this.opt.hitsnd !== false) A.fxPlay('reach', this.opt.sfx * 0.7);
    this.vib(14);
  },
  /* 진동 (안드로이드 · 설정에서 끔) — 전용 노트 · 수습 · 풀콤보에만 짧게 */
  vib(ms) { if (this.opt.vib === false || !navigator.vibrate) return; try { navigator.vibrate(ms); } catch { /* */ } },
  /* 첫 판 · 새 노트 첫 등장 안내 (한 장): keys = ['lane', 'sc', 'fader', 'cue'] 중 처음 보는 것 */
  /* 안내는 한 장에 하나씩 (조작 안내 · 새 노트마다) · 「확인」 단추(44px↑ · 카드 아래 · PC Enter/Space) */
  buildGuide(keys) {
    const g = $('#p_guide'); this.gPages = []; this.gPage = 0; if (!keys.length) { g.innerHTML = ''; return; }
    if (keys.includes('lane')) this.gPages.push(`<div class="card"><em>FIRST ON AIR</em><b>노트가 판정선에 닿는 순간,<br>그 레인을 톡</b><div class="tips"><span><i class="t-tap"></i>톡</span><span><i class="t-long"></i>끝까지 누르기</span><span><i class="t-chord"></i>둘 다 함께</span></div><small>틀려도 괜찮아요 · 판정은 넉넉해요 · PC는 D F J K</small>@OK</div><div class="pads"><i></i><i></i><i></i><i></i></div>`);
    for (const k of keys.filter(x => x !== 'lane')) this.gPages.push(`<div class="card"><em>NEW · 오늘 처음 나오는 노트</em><div class="new only">${k === 'fader' && this.fdir < 0 ? GUIDE_ROW[k].replace('g-fader', 'g-fader l') : GUIDE_ROW[k]}</div><small>판정은 다른 노트와 똑같이 넉넉해요</small>@OK</div>`);
    this.showPage();
  },
  showPage() {
    const n = this.gPages.length, i = this.gPage;
    $('#p_guide').innerHTML = this.gPages[i].replace('@OK', `<button class="gok" data-g="ok">확인${n > 1 ? `<small>${i + 1}/${n}</small>` : ''}</button>`);
  },
  /* 확인: 다음 장 → 마지막 장이면 멈춘 자리부터 곡 시계를 다시 예약 (READY · GO 소리도) */
  confirm() {
    if (!this.waiting || !this.frozen || this.paused || this.ended) return;
    A.fxPlay('tick', (this.opt.sfx || 0.5) * 0.6);
    if (this.gPage < this.gPages.length - 1) { this.gPage++; this.showPage(); return; }
    this.waiting = false; this.frozen = false;
    const t0 = A.play(this.opt.entry, this.pHold, 0.05); this.schedCues(t0);
  },
  /* 프레임마다 한 번: 판정 글자(마지막 것) · 콤보 · 이정표 */
  flush(now) {
    if (!this.pend.length) return;
    const evs = this.pend; this.pend = [];
    const e = evs[evs.length - 1], o = this.opt;
    /* 판정 글자 */
    const jd = $('#p_judge'), b = jd.querySelector('b'), sm = jd.querySelector('small');
    const miss = e.j === 'miss';
    b.textContent = miss ? 'miss' : e.j.toUpperCase();
    jd.className = 'judge j-' + e.j;
    const el = o.el !== false && !e.tail && (e.j === 'great' || e.j === 'good');
    sm.textContent = el ? (e.delta < 0 ? 'EARLY' : 'LATE') : ''; sm.className = e.delta < 0 ? 'fast' : 'slow';
    if (this.jAnim) this.jAnim.cancel(); if (this.sAnim) this.sAnim.cancel();
    this.jAnim = b.animate(miss ? MISS_K : JUDGE_K, { duration: miss ? 560 : 560, easing: 'ease-out', fill: 'forwards' });
    if (el) this.sAnim = sm.animate(MISS_K, { duration: 620, fill: 'forwards' });
    /* 콤보 */
    const cb = $('#p_combo'), nb = cb.querySelector('b'), n = this.sess.combo;
    for (const ev of evs) Live.judge(ev, ev.combo);
    /* 사고 수습: MISS 를 캐스트가 덮음 → 수습 대사 + 「수습!」 표시 + 콤보 유지 (점수는 MISS 그대로) */
    if (evs.some(x => x.guard)) {
      const hp = o.helper || o.diva;   /* 수습한 캐스트 = 옆자리 게스트(없으면 오늘의 캐스트) — 칩 이름 · 얼굴 · 대사가 같은 사람 (검수 B-4) */
      this.cutin(hp.fix || '괜찮아요, 계속!', hp); this.fixAt = now + 6;
      const g = $('#p_guard'); g.querySelector('span').textContent = hp.name; g.className = 'guardc'; void g.offsetWidth; g.className = 'guardc on';
      if (o.hitsnd !== false) A.fxPlay('soft', o.sfx * 0.6); this.vib(25); Live.queue.push({ text: '수습 장인' });
    }
    if (n === 0 && this.prevCombo >= 3) {   /* 끊김: 아래로 흐려짐 (빨강 · 흔들림 없음) */
      if (this.cAnim) this.cAnim.cancel();
      this.cAnim = cb.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 4px' }], { duration: 420, easing: 'ease-out' });
      this.cAnim.onfinish = () => { if (this.sess.combo < 3) cb.classList.remove('on', 'gold'); };
      cb.classList.add('broke');
    } else if (n >= 3) {
      cb.classList.add('on'); cb.classList.remove('broke'); nb.textContent = n;
      /* 지나간 이정표 (한 프레임에 여러 판정이 올 수 있음) */
      let mile = 0; for (let k = this.prevCombo + 1; k <= n; k++) if (k % 10 === 0) mile = k;
      if (this.bAnim) this.bAnim.cancel();
      if (mile) {
        const big = mile % 50 === 0;
        cb.classList.toggle('gold', mile >= 50);
        this.bAnim = nb.animate([{ transform: `scale(${big ? 1.4 : 1.22})`, filter: 'brightness(1.8)' }, { transform: 'scale(.97)', offset: 0.6 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: big ? 520 : 320, easing: 'ease-out' });
        if (big) { this.fxs.milestone(mile, now); if (o.hitsnd !== false) A.fxPlay('chime', o.sfx * 0.45); }
        if (mile % 100 === 0) { const m = $('#p_mile'); m.querySelector('b').textContent = mile; m.className = 'mile'; void m.offsetWidth; m.className = 'mile on'; this.shake(1.5); }
      } else this.bAnim = nb.animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 130, easing: 'ease-out' });
    }
    this.prevCombo = n;
    const line = o.cheer[n];
    if (line && n > this.lastCheer) { this.lastCheer = n; if (n % 100) this.cutin(line); }   /* 100 단위는 '100 COMBO' 띠와 겹치지 않게 말풍선 생략 (재검수 C-4) */
  },
  /* ---------- 송출 신호 (v0.8 · 대표 11-29 시안 v2: 레인 · 노트 · 판정선 위에는 아무것도 올리지 않음) ----------
     신호 칸 = LIVE 알약 옆 · 송출 지연 = 위 HUD 줄 칩(복구 5점 + 남은 3초 막대) · 캐스트 말 = 채팅 자리 · 위기감 = 화면 위쪽 테두리 빛 + 소리 + 진동 */
  sigUI(init = false) {
    const g = this.sig, el = $('#p_sig');
    if (init) {
      el.className = 'sig' + (g.off ? '' : ' on'); $('#p_dly').className = 'dly'; $('#p_edge').className = 'edge';
      this.sigHi = 0; this.txt.sigc = -1;
    }
    const c = g.cells; if (this.txt.sigc === c) return; this.txt.sigc = c;
    el.querySelectorAll('.cells i').forEach((x, i) => x.classList.toggle('off', i >= c));
  },
  sigEv(k, now) {
    const o = this.opt, hp = o.helper || o.diva, T = o.sigTalk || {};
    const say = t => { if (t) Live.push({ cast: true, who: hp.name, text: t }); };
    this.sigUI();
    if (k === 'low') { $('#p_sig').classList.add('low'); $('#p_edge').className = 'edge soft on'; Live.push({ cast: true, who: 'ON AIR', text: '신호가 약해요 · 맞히면 돌아와요' }); }
    else if (k === 'up') { $('#p_sig').classList.remove('low'); $('#p_edge').className = 'edge'; }
    else if (k === 'delay') {
      const d = $('#p_dly'); d.querySelectorAll('.dots i').forEach(x => x.classList.remove('on')); d.className = 'dly on'; $('#p_edge').className = 'edge on';
      say(T.dl || '잠깐, 제가 이어 갈게요. 들어와요!'); if (o.hitsnd !== false) A.fxPlay('soft', o.sfx * 0.8); this.vib(60);
      o.onSig && o.onSig('delay');
    } else if (k === 'hit') {
      const i = this.sig.delay ? this.sig.delay.hit : 0, dots = $('#p_dly').querySelectorAll('.dots i'); if (dots[i - 1]) dots[i - 1].classList.add('on');
      if (o.hitsnd !== false) A.fxPlay('tick', o.sfx * 0.5); this.vib(10);
    } else if (k === 'back') {
      $('#p_dly').querySelectorAll('.dots i').forEach(x => x.classList.add('on'));
      clearTimeout(this.dlyT); this.dlyT = setTimeout(() => { $('#p_dly').className = 'dly'; }, 450);
      $('#p_sig').classList.remove('low'); $('#p_edge').className = 'edge';
      say(T.bk || '돌아왔어요! 계속 가요!'); Live.queue.push({ text: '복구 실화' }, { text: '살았다!!' }); Live.heart(5);
      if (o.hitsnd !== false) A.fxPlay('chime', o.sfx * 0.6); this.vib(30);
      o.onSig && o.onSig('back');
    } else if (k === 'down') this.fail(this.sig.at);
    void now;
  },
  /* MISS 알림 강화 (v0.8 · 대표 11-29): 신호 칩이 살짝 흔들림(칸 하나가 꺼지는 건 CSS) · '지직' 잡음 · 가벼운 진동 · 판정선 산호빛(fx.js) — 노트 · 레인 위는 가리지 않음
     사고 수습 MISS 는 수습 연출(대사 · 소리 · 진동)이 맡고 여기선 칩 흔들림만 · 잡음은 0.09초 안에 한 번만 (몰아서 놓쳐도 시끄럽지 않게) */
  missFx(e) {
    const g = this.sig, o = this.opt, t = performance.now();
    if (!g.off && !g.delay && !g.down) { const el = $('#p_sig'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
    if (e.guard || t - (this.missSnd || 0) < 90) return;
    this.missSnd = t; if (o.hitsnd !== false) A.fxPlay('static', o.sfx * 0.8); this.vib(15);
  },
  /* 스테이지 실패: 노래가 0.6초에 걸쳐 작아지며 멈춤 → 화면이 얼고 흐려짐 → 끊긴 순간 카드는 main.js (opt.onFail) */
  fail(p) {
    if (this.failed) return; this.failed = true; this.ended = true;
    for (let l = 0; l < 4; l++) if (this.sess.held[l]) this.sess.release(l, p);
    this.ptr.clear(); this.down = [0, 0, 0, 0]; this.st.pressed.fill(false);
    $('#p_dly').className = 'dly'; $('#p_edge').className = 'edge'; $('#p_cut').classList.remove('on'); $('#p_sc').className = 'scb';
    $('#play').classList.add('down');
    A.stop(0.6); this.schedCues(null); if (this.opt.hitsnd !== false) A.fxPlay('soft', this.opt.sfx * 0.7); this.vib(80);
    const dur = this.opt.entry.dur, reach = Math.max(0, Math.min(1, p / dur));
    clearTimeout(this.endT); this.endT = setTimeout(() => { this.on = false; cancelAnimationFrame(this.raf); this.opt.onFail && this.opt.onFail({ p, dur, reach, from: Math.max(0, Math.min(this.sigHi || 0, p)), r: this.sess.result(), conts: this.conts }); }, 700);
  },
  /* 이어하기 (광고 · 골드는 main.js 가 받은 뒤): 끊긴 자리 한 마디 앞부터 · 신호 50 · 점수 · 판정 개수는 이어서 · 송출 지연은 다시 생기지 않음 */
  revive() {
    if (!this.failed) return;
    const st = this.st, p = this.sig.at, b = st.clk.beatOf(p), from = Math.max(0, st.clk.at(Math.floor(b / 4) * 4 - 4));
    this.sig.revive(); this.conts++; this.failed = false; this.ended = false; this.paused = false; this.on = true; this.fcShown = this.sess.finished;
    $('#play').classList.remove('down'); this.txt.sigc = -1; $('#p_sig').classList.remove('low'); this.sigUI();
    const t0 = A.play(this.opt.entry, from, 0.05); void t0; this.ctLast = -1; this.ctAt = performance.now();   /* 오디오 시계 감시 새로 (광고 뒤 소리가 안 켜졌으면 「소리가 멈췄어요」 카드) */
    cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.frame);
  },
  cutin(text, who) { const c = $('#p_cut'), w = who || this.opt.diva; c.querySelector('.face').style.backgroundImage = `url(${w.face})`; c.querySelector('small').textContent = w.en; c.querySelector('span').textContent = text; c.classList.add('on'); clearTimeout(this.cutT); this.cutT = setTimeout(() => c.classList.remove('on'), 1700); },
  shake(px) {
    if (!this.opt.shake || this.fxs.lite) return;
    const el = $('#p_shake'), t0 = performance.now();
    const go = () => { const k = (performance.now() - t0) / 160; if (k >= 1) { el.style.transform = ''; return; } const a = px * (1 - k); el.style.transform = `translate(${(Math.random() - 0.5) * 2 * a}px,${(Math.random() - 0.5) * 2 * a}px)`; requestAnimationFrame(go); };
    go();
  },

  /* ---------- 프레임 ---------- */
  frame: () => {
    const P = Play; if (!P.on) return;
    P.raf = requestAnimationFrame(P.frame);
    if (P.paused || P.failed) return;   /* 실패 뒤: 화면은 끊긴 그 장면 그대로 (판정 · 그리기 멈춤) */
    A.sample();
    const ms = performance.now(), st = P.st; let p = P.pos(ms);
    /* 오디오 시계 감시 (v0.8.2 · 대표 11-30 「노트가 안 나온다」): 곡 위치 = 오디오 시계라, 폰 소리 출력이 멈추면(시계가 안 흐름) 판이 제목 카드에서 그대로 멈춤
       → 0.9초 넘게 시계가 그대로면 판을 멈추고 「소리가 멈췄어요」 카드 (누르면 소리를 다시 켜고 그 자리부터) · 멈춤 · 안내 대기 · 끝난 뒤는 안 봄 */
    { const ct = A.ac ? A.ac.currentTime : -1; if (ct !== P.ctLast) { P.ctLast = ct; P.ctAt = ms; } else if (!P.ended && ms - P.ctAt > 900) { P.stall(p); return; } }
    /* 안내 카드 자리에 오면 곡 시계를 멈춤: 노래 정지 · READY/GO 예약 취소 → 확인 때 다시 예약 (자동 연주는 확인을 자동으로 누름 · ?gwait=1 이면 기다림) */
    if (P.waiting) { if (!P.frozen && p >= P.pHold) { P.frozen = true; A.stop(); P.schedCues(null); if (P.auto && !P.auto.wait) P.autoOk = setTimeout(() => { while (P.waiting) { const g = P.gPage; P.confirm(); if (P.gPage === g && P.waiting) break; } }, 400); } if (P.frozen) p = P.pHold; }
    st.dt = Math.min(0.05, Math.max(0.001, ms / 1000 - st.now)); st.p = p; st.now = ms / 1000;
    /* 느린 기기 판단 (검수 A4): 프레임 '간격'이 아니라 화면 주사율 대비 ① 놓친 프레임 비율 ② frame() 안 작업 시간
       주사율 = 처음 1초 간격의 하위 20% 값 (30Hz 저전력 모드면 33ms 가 주사율이라 그대로는 안 줄임) */
    P.iv.push(st.dt * 1000); if (P.iv.length > 120) P.iv.shift();
    /* 주사율은 흔한 값(120 · 90 · 60 · 30Hz)에 맞춤 (재검수 B-1): 잰 간격이 어느 값과도 12% 넘게 멀면(예: 25 · 40ms)
       화면이 아니라 기기가 느린 것 → 처음부터 느린 기기도 줄임 */
    if (!P.refresh && P.iv.length >= 60) {
      const v = P.iv.slice().sort((a, b) => a - b), m = v[Math.floor(v.length * 0.2)], std = [8.33, 11.11, 16.67, 33.33];
      const near = std.reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a);
      P.refresh = near; P.offRate = Math.abs(m - near) / near > 0.12;
    }
    if (P.refresh && !P.fxs.lite && p > 0) {
      const late = P.iv.filter(x => x > P.refresh * 1.5).length / P.iv.length, heavy = P.work > P.refresh * 0.6 || P.offRate;
      P.slowT = late > 0.25 || heavy ? P.slowT + st.dt : 0;
      if (P.slowT > 2) { P.fxs.lite = true; P.autoLite = true; const t = $('#toast'); if (t) { t.textContent = '이 기기에 맞게 연출을 가볍게 바꿨어요'; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 2200); } }
    }
    if (P.auto) P.autoplay(p, ms);
    const evs = P.sess.update(p);
    for (const e of evs) P.fx(e);
    if (P.sig.delay) { const k = P.sig.tick(p); if (k) P.sigEv(k, st.now); else { const w = (P.sig.left(p) * 100).toFixed(1); if (P.txt.dly !== w) { P.txt.dly = w; $('#p_dly .t').style.width = w + '%'; } } }
    for (let l = 0; l < 4; l++) { st.held[l] = !!P.sess.held[l]; const away = st.held[l] && st.slideU[l] != null && Math.floor(st.slideU[l]) !== l; if (!st.pressed[l] || away) st.flash[l] = Math.max(0, st.flash[l] - st.dt * 6.5); if (!st.held[l]) { st.slideU[l] = null; st.wrong[l] = false; } else if (P.sess.held[l].reached) st.wrong[l] = false; }
    /* 박 맥동 (박 지도 기준) · 마디 첫 박은 세게 */
    const bf = st.clk.beatOf(p), fb = Math.floor(bf), ph = bf - fb; st.pulse = p > 0 ? Math.pow(1 - ph, 3) * (((fb % 4) + 4) % 4 === 0 ? 1 : 0.62) : 0;
    /* 피버: 앞뒤 1초 밀도가 곡 상위 25% 이상 + 10콤보 이상 → 0.6초에 걸쳐 켜지고 꺼짐 */
    const fi = Math.max(0, Math.min(P.dens.d.length - 1, Math.round(p * 4))), want = P.dens.d[fi] >= P.dens.th && P.sess.combo >= 10 ? 1 : 0;
    st.fever += (want - st.fever) * Math.min(1, st.dt / 0.25); P.fxs.st.fever = P.fxs.lite ? 0 : st.fever;
    if (P.drill) P.drillTick(p);
    if (!P.fevOn && st.fever > 0.5) { P.fevOn = true; if (!(p < P.bandAt)) { P.bandAt = p + 15; P.fanBand(); } } else if (P.fevOn && st.fever < 0.15) P.fevOn = false;   /* 피버마다 최대 한 번 · 띠끼리 15초 넘게 띄움 (어려움은 피버가 잦아 띠가 몰림) */
    P.R.draw(st);
    P.flush(st.now);
    Live.frame(st.now, p, st.fever);
    { const sc2 = (1 + 0.045 * st.pulse).toFixed(2); if (P.txt.cs !== sc2) { P.txt.cs = sc2; $('#p_combo').style.scale = sc2; } }   /* 콤보가 박마다 살짝 튐 (바뀔 때만) */
    /* 풀콤보 · 올 퍼펙트: 마지막 판정 직후 */
    if (!P.fcShown && P.sess.finished) { P.fcShown = true; const r = P.sess.result(); if (r.fc) { P.fxs.celebrate(r.ap, st.now); P.shake(1.5); if (P.opt.hitsnd !== false) A.fxPlay('fc', P.opt.sfx * 0.8); P.fcMoment(r); } }
    /* READY · GO */
    const rs = p >= GO_AT && p < 0.45 ? 'go' : p >= READY_AT && p < GO_AT ? 'ready' : '';
    if (rs !== P.readyState) { P.readyState = rs; const r = $('#p_ready'); r.querySelector('b').textContent = rs === 'go' ? 'GO!' : rs === 'ready' ? 'READY' : ''; r.className = 'ready'; if (rs) { void r.offsetWidth; r.className = 'ready on ' + rs; } }
    /* 화면 글자 (가볍게) */
    /* 글자는 값이 바뀔 때만 씀 (프레임마다 레이아웃 안 하게 · 검수 C1) */
    const sc = P.sess.score; P.shown += (sc - P.shown) * 0.25; if (Math.abs(sc - P.shown) < 1) P.shown = sc;
    P.put('#p_score', Math.round(P.shown).toLocaleString('en-US')); P.put('#p_acc', (P.sess.acc * 100).toFixed(2) + '%'); P.put('#p_t', fmt(p));
    const bw = Math.min(100, Math.max(0, p / P.opt.entry.dur * 100)).toFixed(1); if (P.txt.bar !== bw) { P.txt.bar = bw; $('#p_bar').style.width = bw + '%'; }
    /* 배경(캐스트 아바타 그림)이 박에 맞춰 살짝 숨쉼 · 피버면 두 배 */
    if (!P.fxs.lite) { const k = st.pulse * (1 + st.fever); $('#p_cov').style.transform = `scale(${(1.02 + 0.01 * k).toFixed(4)})`; $('#p_cov').style.opacity = (0.55 + 0.06 * k).toFixed(3); }
    if ((p > READY_AT - 0.2 || ((P.opt.guides && P.opt.guides.length || P.drill) && p > -P.lead + 1.7)) && P.introOff !== true) { P.introOff = true; $('#p_intro').classList.remove('on'); }
    /* 첫 판 조작 안내: 제목 카드 뒤 ~ READY 전 */
    if (P.opt.guides && P.opt.guides.length) { const gs = P.waiting && P.frozen ? 'on' : ''; if (gs !== P.guideState) { P.guideState = gs; $('#p_guide').className = 'guide' + (gs ? ' on' : ''); } }
    /* 연습 페이더 안내 글 */
    if (P.prac && !P.prac.tail) {
      const n = P.prac, wrong = st.wrong[n.l];   /* 누른 자리에서 반대로 0.25 레인 넘게 (v0.5.3 · 전엔 출발 레인 반대쪽 끝을 넘어야 떴음) */
      if (n.holding) P.pracSay(wrong ? 'wrong' : 'hold'); else if (!n.head && p > n.t - 48 / st.spd) P.pracSay('fall');
    }
    /* 안내 '봤음' 저장은 READY 를 지난 뒤 (안내 중에 나가면 다음 판에 다시 · 검수 C-1) */
    if (!P.readyFired && p >= READY_AT) { P.readyFired = true; P.opt.onReady && P.opt.onReady(); }
    if (p > 12) $('#p_chap').style.opacity = 0;
    P.work = P.work * 0.9 + (performance.now() - ms) * 0.1;   /* frame() 안 작업 시간 (ms, 이동 평균) */
    if (!P.ended && P.sess.finished && p > P.lastT + 0.4) P.finish();
    else if (!P.ended && p > P.endAt + 1.5) { P.sess.update(1e9); P.finish(); }   /* 안전망: 무슨 일이 있어도 끝남 */
  },
  put(sel, v) { if (this.txt[sel] === v) return; this.txt[sel] = v; $(sel).textContent = v; },
  /* 풀콤보 · 올 퍼펙트 한 장면 (검수 B3): 화면이 밝아지고 캐스트 얼굴 + 큰 글자 · 약 3초 */
  fcMoment(r) {
    const who = this.opt.fcWho || this.opt.diva;   /* 얼굴과 이름이 같은 사람 (v0.7 · 지난 검수 C-1) · 각성 원화면 그 그림 */
    const m = $('#p_fc'); m.querySelector('.fc-face').style.backgroundImage = `url(${who.face})`;
    m.querySelector('b').textContent = r.ap ? 'ALL PERFECT' : 'FULL COMBO';
    m.querySelector('span').textContent = r.ap ? `모든 음이 완벽했어요 · ${who.name}` : `한 번도 끊기지 않았어요 · ${who.name}`;
    m.className = 'fcm ' + (r.ap ? 'ap' : 'fc'); void m.offsetWidth; m.className = 'fcm on ' + (r.ap ? 'ap' : 'fc');
    if (this.jAnim) this.jAnim.cancel(); if (this.sAnim) this.sAnim.cancel();   /* 마지막 판정 글자가 첫 프레임에 겹치지 않게 (재검수 C-3) */
    $('#p_shake').classList.add('fcing');   /* 콤보 · 판정 글자는 비켜 줌 */
  },
  finish() {
    this.ended = true; const r = this.sess.result(); Live.end();
    this.sig.end(); $('#p_dly').className = 'dly'; $('#p_edge').className = 'edge';   /* 곡이 끝나는 순간 송출 지연 중이면 살아남음 */
    const bn = $('#p_banner');
    if (r.fc) {   /* 풀콤보 장면이 이미 떠 있음 → 배너 대신 장면을 조금 더 보여 주고 결과로 */
      setTimeout(() => { A.stop(1.4); }, 1400);
      clearTimeout(this.endT); this.endT = setTimeout(() => { this.on = false; cancelAnimationFrame(this.raf); this.opt.onEnd(r); }, 3000);
      return;
    }
    bn.querySelector('b').textContent = r.ap ? 'ALL PERFECT' : r.fc ? 'FULL COMBO' : 'CLEAR';
    bn.querySelector('span').textContent = r.ap ? '모든 음이 완벽했어요' : r.fc ? '한 번도 끊기지 않았어요' : '끝까지 들어 주셨어요';
    bn.className = 'banner'; void bn.offsetWidth; bn.className = 'banner on';
    A.fxPlay('chime', this.opt.sfx * 0.7);
    setTimeout(() => { A.stop(1.2); }, 900);
    clearTimeout(this.endT); this.endT = setTimeout(() => { this.on = false; cancelAnimationFrame(this.raf); this.opt.onEnd(r); }, 2300);
  },
  async pause() { if (!this.on || this.paused || this.ended) return; this.paused = true; for (let l = 0; l < 4; l++) { this.down[l] = 1; this.release(l, performance.now()); } this.ptr.clear(); await A.suspend(); },
  async resume() {
    if (!this.paused) return;
    if (this.replay) {   /* 오디오를 새로 만든 뒤: 멈춘 그 곡 위치부터 다시 틂 (READY · GO 는 아직 안 지났을 때만 · 리허설 똑딱은 곡 앞일 때만) */
      this.replay = false; const p = this.st.p, t0 = A.play(this.opt.entry, p, 0.08);
      this.schedCues(p < READY_AT - 0.1 ? t0 : null); this.drillTicks(p < 0 ? t0 : null);
    } else await A.resume();
    this.ctLast = -1; this.ctAt = performance.now(); this.paused = false;
  },
  /* 소리 멈춤 (v0.8.2): 판을 멈추고 카드(opt.onStall · 없으면 멈춤 메뉴) · 손가락은 모두 뗀 것으로 */
  stall(p) {
    if (this.paused || this.ended) return;
    this.stalls++; this.paused = true; for (let l = 0; l < 4; l++) { this.down[l] = 1; this.release(l, performance.now()); } this.ptr.clear();
    A.stop(); this.schedCues(null); this.drillTicks(null);
    const info = { p: Math.round(p * 10) / 10, state: A.ac ? A.ac.state : 'none', n: this.stalls };
    (this.opt.onStall || this.opt.onPause)(info);
  },
  /* 멈춤 카드의 「이어서」 (누른 순간): 오디오를 새로 만들어 시계가 흐르면 참 → 다음 resume() 이 그 자리부터 곡을 다시 틂 */
  async recover() { const ok = await A.unlock(true); if (ok) this.replay = true; return ok; },
  quit() { clearTimeout(this.autoOk); this.drillTicks(null); this.schedCues(null); this.waiting = false; Live.stop(); $('#p_guide').className = 'guide'; this.on = false; this.ended = true; this.paused = false; cancelAnimationFrame(this.raf); clearTimeout(this.endT); A.stop(0.3); A.resume(); },

  /* 봇 · 자동 연주 (시험용): auto = { jitter: ms, miss: 확률 } — 실제 입력 길(press/release)을 그대로 씀 */
  /* dom: 진짜 화면 터치처럼 PointerEvent 를 보냄 (레인 계산 · 손가락 추적 길까지 시험) */
  autoDown(l, ms) {
    if (!this.auto.dom) return this.press(l, ms);
    const r = $('#box').getBoundingClientRect(), s = r.width / 390, x = r.left + (35 + 80 * l + 40) * s, y = r.top + 700 * s, id = 10 + l;
    $('#p_touch').dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
  },
  autoUp(l, ms) {
    if (!this.auto.dom) return this.release(l, ms);
    const r = $('#box').getBoundingClientRect(), s = r.width / 390, x = r.left + (35 + 80 * l + 40) * s, y = r.top + 700 * s;
    $('#p_touch').dispatchEvent(new PointerEvent('pointerup', { pointerId: 10 + l, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
  },
  /* 페이더 밀기 (시험): dom 이면 진짜 손가락처럼 pointermove */
  autoMove(l, to, ms) {
    if (!this.auto.dom) { const r = this.sess.slide(to, this.pos(ms)); if (r) this.onReach(r); return; }
    const r = $('#box').getBoundingClientRect(), s = r.width / 390, x = r.left + (35 + 80 * to + 40) * s, y = r.top + 700 * s;
    $('#p_touch').dispatchEvent(new PointerEvent('pointermove', { pointerId: 10 + l, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
  },
  autoplay(p, ms) {
    const a = this.auto, ns = this.notes;
    a.i ||= 0; a.hold ||= new Map(); a.slides ||= [];
    for (let k = a.slides.length - 1; k >= 0; k--) { const m = a.slides[k]; if (p >= m.at) { a.slides.splice(k, 1); this.autoMove(m.l, m.to, ms); } }
    for (const [l, end] of a.hold) if (p >= end - 0.02) { a.hold.delete(l); this.autoUp(l, ms); }
    while (a.i < ns.length) {
      const n = ns[a.i]; if (n._at == null) { n._skip = Math.random() < (a.miss || 0); n._at = n.t + ((Math.random() * 2 - 1) * (a.jitter || 0)) / 1000; }
      if (p < n._at) break;
      a.i++; if (n._skip) continue;
      this.autoDown(n.l, ms);
      if (n.kind === 'long') { a.hold.set(n.l, n.end); if (n.sp === 'fader') a.slides.push({ at: n.t + (n.end - n.t) * (0.35 + Math.random() * 0.3), l: n.l, to: n.to }); } else this.autoUp(n.l, ms);
    }
  },
};
