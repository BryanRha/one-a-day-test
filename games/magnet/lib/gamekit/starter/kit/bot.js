/* gamekit starter · 봇 · 테스트 틀 (페이지 안에서 돎 — 헤드리스 크롬 러너는 gamekit/tools/bot_run.mjs)
   게임은 cfg.game.bot 만 채우면 된다:
     bot: {
       actions(K)  → ['left', 'right', 'wait', ...]   지금 할 수 있는 행동(화면에 보이는 정보로 고를 수 있는 것만)
       act(id, K)                                      그 행동을 실제 입력과 같은 길로(game.input 을 부르는 식)
       read(K)     → { progress: 숫자, ... }          진행 지표(늘거나 바뀌면 '진행 중') — 막힘 검사
       hint(K)     → 행동 id | null                   (선택) 안내 · 잘하는 사람 흉내 — 안내 봇
       snapshot(K) → { ... }                          (선택) 판 시작 직후 상태 — 여러 판 연속 '초기화' 검사(Phaser 씬 재사용 함정)
     }
   주소: ?bot=50 (판 수) &seed=1 &speed=8 (게임 시간 배속) &policy=mix|random|hint
   잡는 것: 콘솔 오류 · 예외 · 막힘(진행 지표가 N초 멈춤 → 모든 행동을 시험 → 완전 막힘/특정 행동만) · UI 막힘(누를 버튼이 없음) ·
           화면 밖 UI · 작은 터치(44px 미만) · 글자 넘침 · 원어데이 밖인데 골드/광고 단추가 보임 · 판 시작 상태가 판마다 다름
           경고만(실패 아님 · rep.uiWarn): 글자 대비 부족(WCAG 4.5:1 · 큰 글자 3:1 — 그림/캔버스 위 글자는 건너뜀) · 한 화면에 주 행동(primary) 단추 2개 이상
           플랫폼(0.3.0): 골드가 아닌 플랫폼(모바일 · 스팀 · web)에서 골드 단추가 보임(goldLeak) · 흉내 결제 창 · 시험 광고 · 무료 이어하기도 누름
   결과: window.__gkbot (러너가 읽음)
   스크린샷: ?shot=title|play|result|shop|popup|settings|pause|coach (&xp=N &best=N) → window.__gkshot.ready */
import { visible, sleep } from './dom.js';

const Q = new URLSearchParams(location.search);
function rng(seed) { let s = (seed >>> 0) || 1; const f = () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296); f.pick = (a) => a[Math.floor(f() * a.length)]; f.chance = (p) => f() < p; return f; }

export function attachBot(K) {
  if (Q.get('shot')) return shotMode(K);
  const N = Math.max(1, +Q.get('bot') || 1), speed = +(Q.get('speed') || 8), policy = Q.get('policy') || 'mix';
  const R = rng(+(Q.get('seed') || 1) * 7919);
  const B = K.cfg.game.bot || {};
  let idleSince = Date.now();
  const rep = window.__gkbot = {
    done: false, target: N, runs: 0, policy, speed, errors: [], stuck: [], uiStuck: [], layout: [], clip: [], resetDiff: [], bmLeak: [], goldLeak: [], hintFail: [], uiWarn: [], uiSeen: { contrast: 0, skip: 0 },
    platform: K.platform ? K.platform.name : 'oneaday', currency: K.platform ? K.platform.currency : 'gold', iap: { offer: 0, buy: 0, cancel: 0 }, dlc: 0, restore: 0,
    screens: {}, scores: [], secs: [], stars: [0, 0, 0, 0], cont: { offer: 0, take: 0 }, gift: { offer: 0, take: 0 }, double: 0, buy: 0, equip: 0, back: { sent: 0 }, settings: 0, pauses: 0,
    oadOk: K.oad.ok, inFrame: K.oad.inFrame, t0: Date.now(),
  };
  const err = (m) => { if (rep.errors.length < 50) rep.errors.push(String(m).slice(0, 400)); };
  addEventListener('error', (e) => err(e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', (e) => err('promise: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  const ce = console.error; console.error = (...a) => { err(a.map((x) => (x && x.stack) || x).join(' ')); ce.apply(console, a); };
  K.speed = speed;

  /* 판 시작 상태(초기화) 검사 */
  let first = null;
  K.on('start', () => {
    if (!B.snapshot) return;
    const s = JSON.stringify(B.snapshot(K));
    if (first === null) first = s;
    else if (s !== first && rep.resetDiff.length < 10) rep.resetDiff.push({ run: rep.runs + 1, first: first.slice(0, 300), now: s.slice(0, 300) });
  });
  K.on('screen', (name) => { idleSince = Date.now(); rep.screens[name] = (rep.screens[name] || 0) + 1; setTimeout(() => checkLayout(name), 480 / Math.min(4, speed)); });
  K.on('result', ({ R: res, stats }) => { rep.runs++; rep.scores.push(res.score); rep.secs.push(stats.sec); rep.stars[res.stars || 0]++; });
  const tracks = () => (window.__tracks || []);

  /* ── 화면 검사 ── */
  function checkLayout(where) {
    const sr = K.stage.getBoundingClientRect();
    const tag = (el) => (el.dataset.a ? `[data-a=${el.dataset.a}]` : el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : el.tagName);
    /* 스크롤되는 상자 안(꾸미기 목록 등)은 밀어서 보이므로 '화면 밖'으로 치지 않음 */
    const inScroller = (el) => { for (let p = el.parentElement; p && p !== K.stage; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return true; } return false; };
    const add = (list, o) => { if (list.length < 40 && !list.some((x) => x.where === o.where && x.what === o.what && x.el === o.el)) list.push(o); };
    for (const el of K.stage.querySelectorAll('#gk-ui button, #gk-ui .gk-chip, #gk-ui [role=switch]')) {
      if (!visible(el) || el.closest('.gk-leave, .gk-scrim.gk-enter, .gk-screen.gk-enter')) continue;   /* 들어오고 나가는 중(크기 · 위치가 움직이는 중)은 빼고 */
      const r = el.getBoundingClientRect();
      if ((r.left < sr.left - 1 || r.top < sr.top - 1 || r.right > sr.right + 1 || r.bottom > sr.bottom + 1) && !inScroller(el)) add(rep.layout, { where, what: 'offscreen', el: tag(el), r: [r.left - sr.left, r.top - sr.top, r.width, r.height].map(Math.round) });
      if (el.tagName === 'BUTTON' && Math.min(el.offsetWidth, el.offsetHeight) < 44) add(rep.layout, { where, what: 'small', el: tag(el), r: [el.offsetWidth, el.offsetHeight] });   /* 배치 크기(누름 · 등장 애니메이션의 축소는 빼고) */
      if (!K.oad.ok && el.closest('[data-gk-bm]')) add(rep.bmLeak, { where, el: tag(el) });
      if (K.platform && K.platform.currency !== 'gold' && el.closest('[data-gk-gold]')) add(rep.goldLeak, { where, el: tag(el) });
    }
    /* 주 행동은 한 화면에 하나(맨 위 팝업이 있으면 그 안만) — 경고 */
    const box = (K.ui.modals.length && K.ui.modals[K.ui.modals.length - 1].card) || K.stage.querySelector('#gk-ui');
    const prim = box ? [...box.querySelectorAll('.gk-btn.primary')].filter((b) => visible(b) && !b.closest('.gk-leave, .gk-scrim.gk-enter, .gk-screen.gk-enter')) : [];
    if (prim.length > 1) add(rep.uiWarn, { where, what: 'primary-many', el: prim.map(tag).join(' '), n: prim.length });
    /* 글자: 글 조각이 자기 상자 · 무대를 넘는가 / 말줄임으로 잘렸는가 */
    const walker = document.createTreeWalker(K.stage.querySelector('#gk-ui'), NodeFilter.SHOW_TEXT);
    const rg = document.createRange();
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const el = n.parentElement; if (!el || !visible(el) || el.closest('.gk-leave, .gk-scrim.gk-enter, .gk-screen.gk-enter')) continue;
      rg.selectNodeContents(n); const tr = rg.getBoundingClientRect(), er = el.getBoundingClientRect();
      if (tr.width < 1) continue;
      const cs = getComputedStyle(el);
      if (cs.textOverflow === 'ellipsis' || cs.webkitLineClamp !== 'none' && cs.webkitLineClamp) { if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) add(rep.clip, { where, what: 'clip', el: tag(el), text: n.nodeValue.slice(0, 40) }); continue; }
      if (tr.left < sr.left - 1 || tr.right > sr.right + 1 || tr.top < sr.top - 1 || tr.bottom > sr.bottom + 1) { if (inScroller(el)) continue; add(rep.layout, { where, what: 'text-offscreen', el: tag(el), text: n.nodeValue.slice(0, 40) }); continue; }
      if (!el.closest('button[disabled]')) {   /* 누를 수 없는 단추는 대비 기준에서 뺌(WCAG 와 같음) */
        const ratio = contrastOf(el, cs), big = (parseFloat(cs.fontSize) || 14) >= 24 || ((parseFloat(cs.fontSize) || 14) >= 18.66 && +cs.fontWeight >= 700), need = big ? 3 : 4.5;
        if (ratio == null) rep.uiSeen.skip++; else rep.uiSeen.contrast++;
        if (ratio != null && ratio < need) add(rep.uiWarn, { where, what: 'contrast', el: tag(el), text: n.nodeValue.slice(0, 40), ratio: +ratio.toFixed(2), need });
      }
      const fs = parseFloat(cs.fontSize) || 14;   /* 줄 높이를 글자보다 작게 둔 큰 숫자는 글 상자가 위아래로 조금 나옴 — 글자 크기의 35% 까지 봐줌 */
      if (tr.right > er.right + 2 || tr.left < er.left - 2 || tr.bottom > er.bottom + Math.max(3, fs * 0.35)) add(rep.layout, { where, what: 'text-overflow', el: tag(el), text: n.nodeValue.slice(0, 40), d: [tr.right - er.right, tr.bottom - er.bottom].map(Math.round) });
    }
  }

  /* ── 글자 대비: 글자색 vs 뒤 배경(반투명은 겹쳐 합성 · 그라데이션은 색 중 가장 잘 보이는 쪽으로 너그럽게) ──
     뒤가 그림(url) 이거나 끝까지 투명(= 캔버스 게임 화면 위 맨글자)이면 null — 그건 사람이 사진으로 본다 */
  function col(str) {
    let m = /rgba?\(([^)]+)\)/.exec(str);
    if (m) { const v = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return [v[0], v[1], v[2], v[3] == null ? 1 : v[3]]; }
    m = /color\(srgb ([^)]+)\)/.exec(str);
    if (m) { const v = m[1].split(/[\s/]+/).filter(Boolean).map(parseFloat); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] == null ? 1 : v[3]]; }
    return null;
  }
  const cols = (str) => (str.match(/rgba?\([^)]+\)|color\(srgb [^)]+\)/g) || []).map(col).filter(Boolean);
  const over = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  function contrastOf(el, cs) {
    const layers = [];   /* 위 → 아래 */
    let base = null;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      if (e.id === 'gk-ui') { if (!layers.length) return null; base = [[0, 0, 0, 1], [255, 255, 255, 1]]; break; }   /* UI 겹 바닥 아래는 게임 캔버스(색 모름) → 검정 · 흰색 둘 다 대 보고 나은 쪽(반투명 판이 진하면 둘 다 나쁨 = 경고) · 판이 아예 없으면 모름 */
      const s = e === el ? cs : getComputedStyle(e);
      if (s.backgroundImage && s.backgroundImage !== 'none') {
        if (/url\(/.test(s.backgroundImage)) return null;
        const g = cols(s.backgroundImage);
        if (!g.length) return null;
        if (g.every((c) => c[3] >= 0.99)) { base = g; break; }
        layers.push(g);
      }
      const c = col(s.backgroundColor);
      if (c && c[3] > 0.01) { if (c[3] >= 0.99) { base = [c]; break; } layers.push([c]); }
    }
    if (!base) return null;
    let bgs = base.slice(0, 6);
    for (let i = layers.length - 1; i >= 0; i--) { const nx = []; for (const b of bgs) for (const l of layers[i]) if (nx.length < 12) nx.push(over(l, b)); bgs = nx; }
    const fg = col(cs.color); if (!fg) return null;
    let best = 0;
    for (const b of bgs) { const f = fg[3] < 1 ? over(fg, b) : fg, L1 = lum(f), L2 = lum(b); best = Math.max(best, (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)); }
    return best;
  }

  /* ── 누르기(실제 클릭과 같은 길) ── */
  const SKIP = new Set(['reset', 'reset_do', 'app_quit', 'quit_yes', 'privacy']);   /* 봇이 누르지 않음: 기록 지우기 · 게임 끝내기 · 바깥 링크 */
  const buttonsIn = (box) => [...box.querySelectorAll('button')].filter((b) => visible(b) && !b.closest('.gk-leave') && !b.disabled && !SKIP.has(b.dataset.a));
  const by = (box, a) => buttonsIn(box).find((b) => b.dataset.a === a);
  const click = (b) => { if (b) { b.click(); return true; } return false; };
  const top = () => { const m = K.ui.modals; return m[m.length - 1] || null; };

  /* ── 플레이 정책 ── */
  let sim = 0, lastProg = null, lastAt = 0, probing = false, runPolicy = 'random';
  K.on('start', (run) => { sim = 0; lastProg = null; lastAt = 0; runPolicy = policy === 'mix' ? (run.n % 2 ? 'hint' : 'random') : policy; });
  async function playTick(dt) {
    if (!K.run || K.run.ended || K.paused || K.hold || K.ui.modals.length) return;
    sim += dt * speed;
    const acts = (B.actions && B.actions(K)) || [];
    let a = null;
    if (runPolicy === 'hint' && B.hint && R.chance(0.85)) a = B.hint(K);
    if (a == null && acts.length) a = R.pick(acts);
    if (a != null) B.act(a, K);
    if (R.chance(0.0015)) { rep.pauses++; click(by(K.stage, 'pause')); }
    if (sim > 4 && K.run && K.run.n >= 2 && !backTried.play) { backTest('play'); return; }
    /* 막힘: 진행 지표가 안 바뀜 */
    const p = JSON.stringify(B.read ? B.read(K).progress : sim);
    if (p !== lastProg) { lastProg = p; lastAt = sim; return; }
    const lim = (B.stuckSec || 12);
    if (sim - lastAt > lim && !probing) {
      probing = true;
      const moved = [];
      for (const x of acts) { const p0 = JSON.stringify(B.read(K).progress); B.act(x, K); await sleep(1000 / speed + 60); if (JSON.stringify(B.read(K).progress) !== p0) moved.push(x); }
      rep.stuck.push({ run: rep.runs + 1, sim: Math.round(sim), kind: moved.length ? 'soft' : 'hard', moved, state: B.read(K) });
      if (!moved.length && K.run && !K.run.ended) K.end(K.cfg.game.stats ? K.cfg.game.stats(K) : { score: 0 }, { quit: true });
      lastAt = sim; probing = false;
    }
  }

  /* ── 원어데이 뒤로가기 왕복(흉내 셸 안에서만 · 화면마다 한 번): 첫 화면 = 앱이 닫음(false) · 나머지 = 게임이 처리(true) ── */
  const backTried = {};
  async function backTest(mode) {
    const host = K.oad.inFrame && window.parent.__host;
    if (!host || backTried[mode]) return false;
    backTried[mode] = 1; rep.back.sent++;
    const n0 = host.backs.length; host.back();
    for (let i = 0; i < 30 && host.backs.length === n0; i++) await sleep(50);
    const got = host.backs.length > n0 ? host.backs[host.backs.length - 1] : null, want = mode !== 'title';
    (rep.back.results = rep.back.results || []).push({ mode, handled: got, want });
    if (got !== want) rep.errors.push(`뒤로가기: ${mode} 화면에서 handled=${got} (기대 ${want})`);
    await sleep(400);
    return true;
  }

  /* ── 화면별 선택 ── */
  async function uiTick() {
    const m = top();
    if (m) {
      const bs = buttonsIn(m.card); const pick = (a) => by(m.card, a);
      if (pick('iap_buy')) { rep.iap.offer++; const yes = R.chance(0.6); rep.iap[yes ? 'buy' : 'cancel']++; click(pick(yes ? 'iap_buy' : 'iap_cancel')); await sleep(200); return; }
      if (pick('cont_ad') || pick('cont_gold') || pick('cont_free')) {
        rep.cont.offer++;
        const want = R.chance(0.5); const b = want ? (pick('cont_free') || (pick('cont_ad') && R.chance(0.6) ? pick('cont_ad') : pick('cont_gold') || pick('cont_ad'))) : pick('cont_no');
        if (want && b) rep.cont.take++;
        click(b); await sleep(150); return;
      }
      if (pick('gift_take')) { rep.gift.offer++; if (R.chance(0.6)) { rep.gift.take++; click(pick('gift_take')); } else click(pick('gift_skip')); return; }
      if (pick('resume')) { const r = R(); click(r < 0.75 ? pick('resume') : r < 0.88 ? pick('settings') : pick('quit')); return; }
      if (m.card.classList.contains('gk-set')) {
        rep.settings++;
        const tg = [...m.card.querySelectorAll('.gk-toggle')].filter((x) => visible(x) && x.dataset.a !== 'fullscreen');
        if (tg.length && R.chance(0.6)) { const x = R.pick(tg); x.click(); await sleep(60); x.click(); }   /* 켜고 끄기를 되돌려 놓음 */
        if (R.chance(0.04)) { const l = [...m.card.querySelectorAll('[data-a^="lang:"]')].find((b) => b.getAttribute('aria-pressed') === 'false'); if (l) { l.click(); return; } }
        click(pick('close')); return;
      }
      if (bs.length) { click(R.pick(bs)); return; }
      return;
    }
    const mode = K.mode;
    const box = K.stage.querySelector(`.gk-screen[data-screen="${mode}"]:not(.gk-leave)`) || K.stage;
    const has = buttonsIn(box).length;
    if (mode !== 'play' && mode !== 'loading' && !has) { if (Date.now() - idleSince > 4000) { rep.uiStuck.push({ mode }); idleSince = Date.now(); } return; }
    idleSince = Date.now();
    if (mode === 'title') {
      if (rep.runs >= N) return finish();
      if (await backTest('title')) return;
      const r = R();
      if (r < 0.12) return click(by(box, 'shop'));
      if (r < 0.17) return click(by(box, 'settings'));
      return click(by(box, 'start'));
    }
    if (mode === 'result') {
      await sleep(1400 / Math.min(speed, 4));
      if (K.mode !== 'result') return;
      if (rep.runs >= N) return finish();
      const d = by(box, 'double'); if (d && R.chance(0.35)) { rep.double++; click(d); await sleep(300); }
      if (rep.runs >= 3 && await backTest('result')) return;
      const r = R();
      return click(r < 0.72 ? by(box, 'again') : r < 0.86 ? by(box, 'home') : (by(box, 'shop') || by(box, 'again')));
    }
    if (mode === 'shop') {
      if (await backTest('shop')) return;
      const eq = buttonsIn(box).filter((b) => /^(equip|buy|dlc):/.test(b.dataset.a || ''));
      if (eq.length && R.chance(0.5)) { const b = R.pick(eq); if (b.dataset.a.startsWith('buy')) rep.buy++; else if (b.dataset.a.startsWith('dlc')) rep.dlc++; else rep.equip++; click(b); await sleep(200); }
      const rs = by(box, 'restore'); if (rs && R.chance(0.15)) { rep.restore++; click(rs); await sleep(200); }
      return click(by(box, 'back'));
    }
  }

  let done = false;
  function finish() {
    if (done) return; done = true;
    const avg = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : 0);
    const q = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
    const T = tracks();
    rep.summary = {
      runs: rep.runs, score: { avg: avg(rep.scores), p50: q(rep.scores, 0.5), max: Math.max(0, ...rep.scores) }, sec: { avg: avg(rep.secs), p10: q(rep.secs, 0.1), p50: q(rep.secs, 0.5), p90: q(rep.secs, 0.9) },
      stars: rep.stars, tracks: T.reduce((o, x) => ((o[x.name] = (o[x.name] || 0) + 1), o), {}),
    };
    rep.achievements = K.platform && K.platform.achievements ? K.platform.achievements : [];
    rep.ok = !rep.errors.length && !rep.stuck.some((s) => s.kind === 'hard') && !rep.uiStuck.length && !rep.layout.length && !rep.resetDiff.length && !rep.bmLeak.length && !rep.goldLeak.length;
    rep.ms = Date.now() - rep.t0; rep.done = true;
  }

  let lastT = performance.now();
  (async function main() {
    while (!done) {
      const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
      try { if (K.mode === 'play' && !top()) { idleSince = Date.now(); await playTick(dt); } else await uiTick(); }
      catch (e) { err('bot: ' + (e.stack || e)); }
      await sleep(K.mode === 'play' ? 16 + R() * 40 : 120);
    }
  })();
}

/* ── 스크린샷 장면 ── */
async function shotMode(K) {
  const shot = Q.get('shot'), B = K.cfg.game.bot || {}, D = K.save.data;
  const R = rng(+(Q.get('seed') || 3));
  const ready = (extra = {}) => { window.__gkshot = { ready: true, shot, mode: K.mode, ...extra }; };
  if (Q.get('xp')) D.xp = +Q.get('xp');
  if (Q.get('best')) D.best = +Q.get('best');
  if (Q.get('plays')) D.plays = +Q.get('plays');
  if (shot !== 'coach') D.seen = new Proxy(D.seen, { get: () => 1 });   /* 튜토리얼 건너뜀(coach 장면만 보임) */
  /* pol: 'hint' | 'random' | 숫자(그 게임 초까지 안내 봇 → 그 뒤 무작위 — 이어하기 권유가 뜨는 '아까운 끝'을 만들 때) */
  const play = async (sec, speed = 1, pol = 'hint') => {
    K.speed = speed;
    await K.begin();
    const t0 = performance.now();
    while ((performance.now() - t0) / 1000 * speed < sec && K.run && !K.run.ended) {
      const el = (performance.now() - t0) / 1000 * speed, useHint = pol === 'hint' || (typeof pol === 'number' && el < pol);
      if (!K.ui.modals.length) { const a = useHint && B.hint ? (B.hint(K) ?? R.pick(B.actions(K))) : R.pick(B.actions(K)); if (a != null) B.act(a, K); }
      await sleep(40 + R() * 60);
    }
  };
  await sleep(700);
  if (K.mode === 'title') { K.title(); await sleep(500); }   /* 위에서 바꾼 최고 기록 등을 첫 화면에 반영 */
  if (shot === 'title') return ready();
  if (shot === 'settings') { window.__settings(); await sleep(600); return ready(); }
  if (shot === 'shop') { K.shop(); await sleep(800); return ready(); }
  if (shot === 'coach') { await K.begin(); await sleep(1400); return ready(); }
  if (shot === 'play') { await play(+(Q.get('at') || 9)); K.hold++; await sleep(300); return ready(); }
  if (shot === 'pause') { await play(4); K.pause(true); await sleep(700); return ready(); }
  if (shot === 'result') {
    await play(999, +(Q.get('speed') || 3), +(Q.get('hintsec') || 40));   /* 안내 봇이 너무 잘해 끝나지 않는 게임도 있으니 40초 뒤엔 무작위 */
    for (let i = 0; i < 400 && K.mode !== 'result'; i++) { const m = K.ui.modals[K.ui.modals.length - 1]; if (m) { const no = m.card.querySelector('[data-a="cont_no"],[data-a="gift_skip"]'); if (no) no.click(); } await sleep(50); }
    K.speed = 1; await sleep(3600); K.feel.clear(); await sleep(60); return ready();
  }
  if (shot === 'popup') {
    /* 이어하기 권유 창: 최고 기록 근처에서 끝난 판(가짜 지갑 ?oadtest=1 필요) */
    await play(999, 4, +(Q.get('hintsec') || 26));
    for (let i = 0; i < 200 && !K.ui.modals.length && K.mode === 'play'; i++) await sleep(20);
    K.speed = 1; await sleep(900); return ready({ modal: K.ui.modals.length });
  }
  ready();
}
