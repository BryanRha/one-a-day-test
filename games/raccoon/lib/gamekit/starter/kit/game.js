/* gamekit starter · 게임 시작 틀 — createGame(cfg) 하나로 화면 흐름 · UI · 저장 · 원어데이 연결 · 소리/이펙트 · 봇이 붙는다
   게임은 '규칙'만 채운다(cfg.game). 엔진 무관: 순수 JS 캔버스(기본 · kit 루프) / Phaser(adapters/phaser.js) / Three.js(render 에서 그리기)

   흐름: 로딩 → 타이틀 → (응원 선물?) → 플레이 ⇄ 일시정지 → 끝 → (이어하기?) → 결과(별 · 점수 · 보상 · 광고 2배) → 다시/처음으로/꾸미기
   원어데이 규칙(~/dev/oneaday/docs/bm-policy.md · game-quality.md)을 기본값으로:
   - 재화는 원어데이 골드 하나. 판에서 얻는 것은 '누적 진행(xp)' — 쓰는 재화가 아니라 꾸미기를 무료로 여는 기준(모든 골드 상품에 무료 길)
   - 이어하기: 판당 2번(20 → 40골드 또는 광고) · 처음 3판 X · '아깝다' 순간만(게임이 eligible 로 정함) · 칭찬 → 희망 → 8초 → 조용히 결과
   - 광고 2배: 결과 보상형 1회 · 소장자는 광고 없이 · 남은 횟수 표시 · 전면은 결과를 본 뒤 다음 판으로 갈 때만(실패 직후 X)
   - 응원 선물: 다음 판 시작 때 · 짧은 판 N연속 · 하루 한도 · 노력 인정 → 「받을게요 / 혼자 해 볼게요」 · help 실험 · 기록
   - 원어데이 밖이면 골드 · 광고 단추를 숨기고 게임은 그대로 · 저장 키 '<id>.v1' · 뒤로가기 · 기록(oad:track) · 오류(oad:error)
   - 막힘 금지: 입력을 말없이 거절하지 않음(코치 nudge · 토스트 이유) · 모든 대기 화면에 나가는 길
   - 플랫폼(0.3.0): 원어데이 · 모바일(구글/애플) · 스팀 · web 흉내 — 다른 것(저장 · 결제 · 광고 · 업적 · 뒤로 · 일시정지 · 입력)은 kit/platform/ 어댑터가 맡고
     게임 코드는 모름. 원어데이 밖에서는 골드 단추 대신 그 플랫폼 BM(모바일 = 인앱 · 광고 · 프리미엄 / 스팀 = 유료 판매 · DLC · 무료 이어하기) */
import { h, $, sleep, num } from './dom.js';
import { resolveTheme, applyTheme } from './theme.js';
import { createText } from './i18n.js';
import { createSave, dayKey } from './save.js';
import { loadPlatform } from './platform/index.js';
import { attachInput } from './input.js';
import { createFeel } from './feel.js';
import { createUI, icon } from './ui.js';
import { createMusic } from './music.js';
import { attachBot } from './bot.js';

export const STARTER_VERSION = '0.3.0';
const Q = new URLSearchParams(location.search);

export async function createGame(cfg) {
  const G = cfg.game;
  if (!G) throw new Error('createGame: cfg.game(게임 규칙)이 없음');
  const id = cfg.id;
  const theme = resolveTheme(Q.get('theme') || cfg.theme);
  /* 플랫폼 먼저(저장을 기기 · 클라우드에서 되살린 뒤 저장을 엶) */
  const plat = await loadPlatform(cfg);
  const saveKey = cfg.save?.key || `${id}.v1`;
  try { await plat.restore(saveKey); } catch (e) { console.warn('[gamekit] 저장 되살리기 실패', e && e.message); }

  /* ── 무대 ── */
  const root = h('div#gk-root'), stage = h('div#gk-stage'), cv = h('canvas#gk-cv'), ui = h('div#gk-ui'), fxc = h('canvas#gk-fx'), wipe = h('div.gk-wipe');
  stage.append(cv, ui, wipe, fxc); root.append(stage);
  (cfg.mount || document.body).append(root);
  applyTheme(root, theme);
  const g = cv.getContext('2d', { alpha: false });
  const W = cfg.stage?.width || 390, MINH = cfg.stage?.minHeight || 600, MAXW = cfg.stage?.maxCss || 460;
  const view = { W, H: 844, scale: 1, cssW: W, cssH: 844, dpr: 1 };

  /* ── 저장 · 글 · 원어데이 · 손맛 ── */
  const save = createSave({ key: saveKey, game: cfg.save?.game || {}, version: cfg.save?.version || 1, migrate: cfg.save?.migrate, mirror: plat.mirror });
  const D = save.data;
  /* 언어: 고른 것 → 게임 기본 → 기기/스팀 언어(게임이 그 말을 갖고 있을 때만 — cfg.langs, 기본 ['ko']) → 한국어 */
  const pl = plat.lang();
  const lang0 = D.set.lang || cfg.lang || ((cfg.langs || ['ko']).includes(pl) ? pl : null) || 'ko';
  const t = createText(cfg.text, lang0);
  t.set(lang0);
  const oad = plat;   /* 0.2.0 이름(K.oad)도 그대로 — 원어데이면 oad.js 를 감싼 것 */
  const feelCfg = cfg.feel || {};
  const feel = createFeel({ theme, sfx: feelCfg.sfx !== false && Q.get('sfx') !== '0', fx: feelCfg.fx !== false, effects: feelCfg.effects, preload: feelCfg.preload, canvas: fxc, pixel: feelCfg.pixel || 1, haptic: plat.haptic });
  feel.setSfx(!!D.set.sfx); feel.setVibe(!!D.set.vibe);
  const music = cfg.music === false ? null : (cfg.music && cfg.music.play ? cfg.music : (feelCfg.sfx !== false ? createMusic(feel.SFX.context(), cfg.music || {}) : null));
  const U = createUI({ root: ui, feel, t });
  const XP = { label: cfg.progress?.label || 'XP', icon: cfg.progress?.icon || 'spark' };

  /* ── 상태 ── */
  const K = {
    id, cfg, t, save, oad, platform: plat, feel, ui: U, theme, music, view, canvas: cv, ctx: g, stage, h, icon, num,
    mode: 'loading', run: null, speed: 1, paused: false, hold: 0, bot: null, version: cfg.version || '0.0.0',
    hud: null, screens: {}, prev: 'title', listeners: {},
  };
  window.__gk = K;
  plat.attach(K);
  root.classList.add('gk-plat-' + plat.name);
  const emit = (ev, d) => { for (const f of K.listeners[ev] || []) try { f(d); } catch (e) { console.error(e); } };
  K.on = (ev, f) => { (K.listeners[ev] = K.listeners[ev] || []).push(f); };

  /* ── 크기: 폰은 가득 · 넓은 화면은 가운데 판(세로 비율) ── */
  function layout() {
    const vw = innerWidth, vh = innerHeight;
    if (!vw || !vh) return false;   /* 숨긴 iframe(크기 0)에서는 미룸 — 결재 쾅 12-07 NaN 사고 */
    const wide = vw > 620;
    root.classList.toggle('gk-wide', wide);
    let cw, ch;
    if (wide) { const m = Math.min(28, vh * 0.035); ch = vh - m * 2; cw = Math.min(MAXW, Math.round(ch * 0.5)); }
    else { cw = vw; ch = vh; }
    stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
    const dpr = Math.min(2, devicePixelRatio || 1);
    view.cssW = cw; view.cssH = ch; view.dpr = dpr; view.scale = cw / W; view.H = Math.max(MINH, ch / view.scale);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    feel.resize(cw, ch);
    if (G.resize) G.resize(view);
    return true;
  }
  /* 가로 화면(스팀 · PC 창): 판 옆에 조작 안내 — 키보드 · 게임패드(연결되면) */
  const side = plat.caps.orientation === 'landscape' ? h('div.gk-side') : null;
  if (side) root.append(side);
  const sideDraw = () => {
    if (!side) return;
    const C = cfg.controls || {};
    const rows = (K.pad && K.pad.connected ? (C.pad || t('ctlPad')) : (C.keys || t('ctlKeys'))).split('\n');
    side.replaceChildren(h('div.gk-eyebrow', K.pad && K.pad.connected ? t('ctlPadTitle') : t('ctlKeysTitle')), ...rows.map((r) => h('div', r)));
  };
  addEventListener('resize', layout);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => layout()).observe(document.documentElement);
  layout();
  /** 화면 좌표(client) → 게임 좌표(논리) */
  K.toLogical = (cx, cy) => { const r = stage.getBoundingClientRect(); return { x: (cx - r.left) / view.scale, y: (cy - r.top) / view.scale }; };
  /** 게임 좌표 → 무대 CSS px (UI · 이펙트 위치) */
  K.toCss = (x, y) => ({ x: x * view.scale, y: y * view.scale });

  /* ── 화면 전환 ── */
  let screenEl = null;
  function show(name, build) {
    const el = build();
    el.classList.add('gk-screen', 'gk-enter'); el.dataset.screen = name;
    const old = screenEl; screenEl = el;
    ui.prepend(el);
    if (old) { old.classList.add('gk-leave'); setTimeout(() => old.remove(), 380); }
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('gk-enter')));
    K.prev = K.mode === 'shop' ? K.prev : K.mode; K.mode = name; emit('screen', name);
    return el;
  }
  async function wipeTo(fn) { wipe.classList.add('on'); await sleep(200); await fn(); await sleep(40); wipe.classList.remove('on'); }

  /* ── 로딩 ── */
  const loadEl = h('div.gk-loading', h('div.gk-display.gk-h2', cfg.name || id), h('div.gk-bar', h('i')), h('div.gk-dim', t('loading')));
  show('loading', () => loadEl);
  K.loading = (p) => { const i = loadEl.querySelector('.gk-bar>i'); if (i) i.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%'; };
  K.loading(0.1);

  /* ── 타이틀 ── */
  function title() {
    if (music && D.set.bgm) music.play(true);
    show('title', () => {
      const best = D.best > 0 ? h('div.gk-bestline', icon('star', 'sm'), t('best'), h('b.gk-num', num(D.best))) : h('div.gk-bestline');
      return h('div.gk-title',
        h('div.gk-top', U.button({ icon: 'gear', kind: 'icon', a: 'settings', aria: t('settings'), onClick: settings })),
        h('div.gk-grow'),
        h('div.gk-brand', cfg.eyebrow ? h('div.gk-eyebrow', cfg.eyebrow) : null, h('h1.gk-display', cfg.name || id), cfg.tagline ? h('p', cfg.tagline) : null),
        h('div.gk-grow', { style: { flexGrow: 1.4 } }),
        h('div.gk-cta',
          best,
          U.button({ label: t('start'), icon: 'play', kind: 'primary', a: 'start', sfx: 'start', onClick: () => begin() }),
          cfg.shop ? h('div.gk-row', U.button({ label: t('shop'), icon: 'bag', a: 'shop', onClick: () => shop() }), U.button({ label: t('settings'), icon: 'gear', a: 'settings2', onClick: settings })) : null,
          plat.caps.quit ? U.button({ label: t('quitGame'), kind: 'quiet', a: 'app_quit', onClick: () => plat.rootBack() }) : null));
    });
  }

  /* ── 플레이 ── */
  function playScreen() {
    show('play', () => {
      const el = h('div.gk-pass');
      K.hud = U.hud({ left: G.hud?.left || [], right: G.hud?.right || [], pause: () => pause(true) });
      el.append(K.hud.el);
      return el;
    });
  }

  /** 새 판 — 응원 선물 확인 → game.start → 플레이 */
  let starting = false;
  async function begin() {
    if (K.mode === 'play' || starting) return;   /* 두 번 눌러도 한 판만 */
    starting = true;
    try {
      await afterRound();
      const gift = await maybeGift();
      D.plays++; save.save();
      const run = K.run = { n: D.plays, seed: Q.get('seed') ? +Q.get('seed') * 1000 + D.plays : (Date.now() ^ (Math.random() * 1e9)) >>> 0, gift, cont: 0, contAd: false, t0: performance.now(), sec: 0, ended: false, assisted: !!gift };
      await wipeTo(async () => { playScreen(); K.paused = false; await G.start(run, K); emit('start', run); });   /* start 가 약속(Promise)을 돌려주면 끝까지 기다림(Phaser 씬 다시 시작은 다음 프레임) */
      oad.track('run_start', { n: run.n, gift: gift ? 1 : 0 });
      if (G.afterStart) G.afterStart(run, K);
    } finally { starting = false; }
  }

  /* ── 일시정지 ── */
  let pauseModal = null;
  function pause(on) {
    if (K.mode !== 'play' || !K.run || K.run.ended) return;
    if (on && !K.paused) {
      K.paused = true; emit('pause', true);
      pauseModal = U.modal({
        title: t('pause'), sfx: 'open',
        actions: [
          { label: t('resume'), icon: 'play', kind: 'primary', a: 'resume' },
          { label: t('settings'), icon: 'gear', a: 'settings', keep: true, onClick: () => settings() },
          { label: t('quit'), kind: 'quiet', a: 'quit', onClick: () => { K.paused = false; end(G.stats ? G.stats() : { score: 0 }, { quit: true }); } },
        ],
        onClose: () => { pauseModal = null; if (K.paused) { K.paused = false; emit('pause', false); } },
      });
    } else if (!on && pauseModal) pauseModal.close();
  }
  K.pause = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden && K.mode === 'play') pause(true); });
  /* 앱 전환(모바일) · 창 포커스 잃음 · 스팀 오버레이 → 판 멈춤 + 저장 바로 */
  plat.onAppPause((hidden) => { if (!hidden) return; K.lastAppPause = Date.now(); if (K.mode === 'play') pause(true); save.flush(); });
  /* 광고 · 확인 창 동안 멈춤(소리는 앱 · plinkfx 가 처리) */
  oad.onPause((on) => { K.hold = Math.max(0, K.hold + (on ? 1 : -1)); });

  /* ── 끝 → 이어하기? → 결과 ── */
  async function end(stats, o = {}) {
    const run = K.run;
    if (!run || run.ended) return;
    run.ended = true; run.sec = (performance.now() - run.t0) / 1000 * (K.speed || 1);
    stats = { ...stats, sec: stats.sec ?? Math.round(run.sec) };
    emit('over', stats);
    if (!o.quit) {
      feel.sfx('over'); feel.vibe(30);
      await sleep(o.delay ?? 650 / Math.max(1, K.speed));
      if (await offerContinue(stats)) { run.ended = false; return; }
    }
    result(stats, o);
  }
  K.end = end;

  async function offerContinue(stats) {
    const C = cfg.cont; const run = K.run;
    if (!C || !oad.ok) return false;
    const skus = C.skus || ['continue', 'continue2'];
    if (run.cont >= (C.max ?? 2)) return false;
    if (D.plays <= (C.minPlays ?? 3)) return false;
    if (C.eligible && !C.eligible(stats, D.best, run)) return false;
    const sku = skus[Math.min(run.cont, skus.length - 1)], price = plat.currency === 'gold' ? plat.contGold(sku) : 0;   /* 골드는 원어데이만 */
    const adOk = oad.adReady() && (run.cont === 0 || run.contAd);   /* 두 번째 광고 이어하기는 첫 번째도 광고였을 때만(결재 쾅 규칙) */
    const free = run.cont < (plat.freeContinues || 0);   /* 스팀: 산 게임이라 판당 무료 N번 */
    if (!price && !adOk && !free) return false;
    oad.track('cont_offer', { n: run.cont + 1, score: stats.score });
    return new Promise((resolve) => {
      let left = C.seconds || 8, done = false, timer = 0;
      const ring = h('div.gk-ring', h('b.gk-num', left));
      ring.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 76 76"><circle class="bg" cx="38" cy="38" r="33"/><circle class="fg" cx="38" cy="38" r="33" stroke-dasharray="207.3" stroke-dashoffset="0"/></svg>');
      const finish = (v) => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
      const take = async (via) => {
        clearTimeout(timer);
        const r = via === 'ad' ? await oad.rewarded(C.placement || 'continue') : via === 'free' ? { ok: true } : await plat.buy(sku);
        if (!r.ok) { if (r.reason === 'short') U.toast(t('short'), { kind: 'bad' }); else if (r.reason === 'login') U.toast(t('login')); else if (r.reason !== 'cancel') U.toast(t('failed')); tick(); return false; }
        run.cont++; if (via === 'ad') run.contAd = true; run.assisted = true;
        oad.track('cont_take', { n: run.cont, via });
        m.close('take'); feel.sfx('reward'); feel.fxAt('star', ui, {});
        G.revive(run, K); finish(true);
        return false;
      };
      const acts = [];
      if (free) acts.push({ label: t('contFree'), icon: 'play', kind: 'primary', a: 'cont_free', keep: true, onClick: () => take('free') });
      if (adOk) acts.push({ label: t('contAd'), icon: 'ad', kind: 'ad', a: 'cont_ad', bm: true, keep: true, onClick: () => take('ad') });
      if (price) acts.push({ label: t('contGold'), icon: 'coin', iconCls: 'gk-coin', kind: 'gold', a: 'cont_gold', bm: true, gold: true, keep: true, onClick: () => take('gold') });
      acts.push({ label: t('contNo'), kind: 'quiet', a: 'cont_no', onClick: () => { oad.track('cont_skip', { n: run.cont + 1 }); finish(false); } });
      const body = h('div', h('p', C.praise ? C.praise(stats, D.best) : ''), h('p', { style: { marginTop: '-10px', color: 'var(--gk-text)', fontWeight: 650 } }, C.hope ? C.hope(stats, D.best) : ''), ring);
      const m = U.modal({ title: t('contTitle'), body, actions: acts, dismissible: false, x: false });
      /* 금액을 버튼 옆에 */
      const gb = m.card.querySelector('[data-a="cont_gold"]'); if (gb) gb.append(h('b.gk-num', num(price)));
      const fg = ring.querySelector('.fg');
      /* 1초씩(봇 배속이면 그만큼 빨리) — 광고 · 확인 창을 보는 동안은 멈춤 */
      const step = () => { if (done) return; left--; ring.querySelector('b').textContent = Math.max(0, left); fg.style.strokeDashoffset = String(207.3 * (1 - left / (C.seconds || 8))); if (left <= 0) { m.close('timeout'); oad.track('cont_skip', { n: run.cont + 1, why: 'time' }); finish(false); } else timer = setTimeout(step, 1000 / Math.max(1, K.speed)); };
      const tick = () => { clearTimeout(timer); timer = setTimeout(step, 1000 / Math.max(1, K.speed)); };
      tick();
      K.contModal = m;
    });
  }

  /* ── 결과 ── */
  async function result(stats, o = {}) {
    const run = K.run;
    const R = G.result(stats, run, K) || { score: stats.score || 0, stars: 0, xp: 0 };
    const prevBest = D.best, newBest = R.score > prevBest && R.score > 0;
    if (newBest) D.best = R.score;
    D.xp += R.xp || 0;
    /* 응원 선물 조건: 짧게 끝난 판 연속 */
    if (cfg.help) D.short = cfg.help.isShort && cfg.help.isShort(stats, run) ? D.short + 1 : 0;
    save.flush();
    oad.track('run_end', { n: run.n, score: R.score, stars: R.stars, sec: stats.sec, cont: run.cont, gift: run.gift ? 1 : 0, quit: o.quit ? 1 : 0 });
    if (cfg.rank !== false) oad.submitScore(R.score, run.assisted);
    /* 업적(스팀 · 모바일 게임 서비스 자리 · 원어데이는 없음): cfg.achievements = [{ id, name, test({ R, stats, D, run, newBest }) }] */
    for (const a of cfg.achievements || []) { try { if (a.test && a.test({ R, stats, D, run, newBest })) plat.achieve(a.id); } catch (e) { console.warn(e); } }
    pendingInter = true;
    emit('result', { stats, R, newBest });
    const stars = h('div.gk-stars', [0, 1, 2].map(() => icon('star')));
    const scoreEl = h('div.gk-display.gk-score.gk-num', '0');
    const line = h('div.gk-scoreline', newBest ? null : [t('best'), ' ', h('b.gk-num', num(D.best))]);
    const amt = h('span.gk-num', '+' + num(R.xp || 0));
    const reward = h('div.gk-panel',
      h('div.gk-reward', h('div.gk-lbl', t('reward')), h('div.gk-amt', icon(XP.icon), amt)));
    let gotXp = R.xp || 0;
    /* 광고 2배(보상형 · 골드 아님) */
    if (cfg.double !== false && (R.xp || 0) > 0 && oad.adReady()) {
      const left = oad.adLeft();
      const b = U.button({
        label: oad.owned() ? t(plat.name === 'oneaday' ? 'doubleOwner' : 'doublePremium') : t('double'), icon: 'ad', kind: 'ad', wide: true, a: 'double', bm: true, sub: oad.owned() ? '' : t('adLeft', { n: left }),
        onClick: async () => {
          const r = await oad.rewarded((cfg.double && cfg.double.placement) || 'double');
          if (!r.ok) { U.toast(r.reason === 'limit' ? t('adNone') : t('adOff')); return; }
          D.xp += R.xp; gotXp += R.xp; save.flush(); oad.track('double_take', { xp: R.xp, via: r.via });
          amt.textContent = '+' + num(gotXp); b.replaceWith(h('div.gk-dim', { style: { marginTop: '12px', fontSize: '13px', textAlign: 'center' } }, t('doubled')));
          feel.sfx('reward'); feel.fxAt('reward', amt); meterUpdate();
          unlockCheck();
        },
      });
      reward.append(b);
    }
    /* 다음 꾸미기까지(재방문 장치) — 이번 판으로 열린 것을 먼저 열고 다음 목표를 보여 줌 */
    unlockCheck();
    const nextBox = h('div.gk-next');
    reward.append(nextBox);
    const meterUpdate = () => {
      const nx = nextUnlock();
      if (!nx) { nextBox.replaceChildren(); return; }
      const base = nx.prevAt || 0, k = Math.max(0, Math.min(1, (D.xp - base) / Math.max(1, nx.free - base)));
      nextBox.replaceChildren(h('div.gk-nextline', h('b', nx.name), h('span.gk-num', `${num(Math.max(0, nx.free - D.xp))} ${XP.label}`)), h('div.gk-meter', h('i', { style: { width: (k * 100).toFixed(1) + '%' } })));
    };
    meterUpdate();
    const cta = h('div.gk-cta',
      U.button({ label: t('again'), icon: 'retry', kind: 'primary', a: 'again', onClick: async () => { await afterRound(); begin(); } }),
      h('div.gk-row',
        U.button({ label: t('home'), icon: 'home', a: 'home', onClick: async () => { await afterRound(); await wipeTo(title); } }),
        cfg.shop ? U.button({ label: t('shop'), icon: 'bag', a: 'shop', onClick: () => shop() }) : null));
    const praise = R.praise || (cfg.praise || DEFAULT_PRAISE)[Math.max(0, Math.min(3, R.stars || 0))];
    show('result', () => h('div.gk-result',
      h('div.gk-grow'),
      h('h1.gk-display.gk-praise', praise),
      h('p.gk-praise-sub', R.sub || ''),
      stars, scoreEl, line, reward,
      h('div.gk-grow'), cta));
    /* 연출: 별 → 점수 → 신기록 → 보상 */
    const sp = Math.max(1, K.speed);
    await sleep(260 / sp);
    for (let i = 0; i < (R.stars || 0); i++) { const s = stars.children[i]; s.classList.add('on'); feel.sfx('star', { volume: 0.7 + i * 0.1 }); feel.fxAt('star', s); await sleep(240 / sp); }
    await U.countUp(scoreEl, R.score, 650 / sp);
    if (newBest) { line.replaceChildren(h('span.gk-ribbon', icon('star', 'sm'), t('newBest'))); feel.sfx('best'); feel.fxAt('reward', scoreEl); }
    else if ((R.xp || 0) > 0) { feel.sfx('coin'); feel.fxAt('pop', amt); }
  }
  const DEFAULT_PRAISE = ['감 잡았어요', '좋은 출발이에요', '아주 좋아요', '완벽해요'];
  let pendingInter = false;
  async function afterRound() { if (!pendingInter) return; pendingInter = false; await oad.interstitial('round_end'); }

  /* ── 꾸미기(상점) ── */
  const items = () => (cfg.shop?.items || []).filter((it) => !it.owner || oad.ok);
  const has = (it) => (!it.sku && it.free == null && !it.owner) || !!D.unlocked[it.id] || (it.free != null && D.xp >= it.free) || !!(it.sku && (D.bought[it.sku] || oad.hasItem(it.sku))) || (it.owner && oad.owned());
  K.has = has;
  function nextUnlock() {
    const L = items().filter((it) => it.free != null && !has(it)).sort((a, b) => a.free - b.free);
    if (!L.length) return null;
    const below = items().filter((it) => it.free != null && it.free <= D.xp && it.free < L[0].free).map((it) => it.free);
    return { ...L[0], prevAt: below.length ? Math.max(...below) : 0 };
  }
  function unlockCheck() {
    for (const it of items()) if (it.free != null && !D.unlocked[it.id] && D.xp >= it.free && !(it.sku && D.bought[it.sku])) {
      D.unlocked[it.id] = 1; save.flush();
      U.toast(`${t('unlocked')} · ${it.name}`, { kind: 'good', ms: 2600 }); feel.sfx('unlock');
      oad.track('unlock', { item: it.id, via: 'free' });
    }
  }
  K.equipped = (slot) => { const s = slot || cfg.shop?.slot || 'look'; const e = D.equip[s]; const it = items().find((x) => x.id === e); return it && has(it) ? it.id : (items().find(has) || {}).id; };
  function shop() {
    const slot = cfg.shop.slot || 'look';
    const from = K.mode;
    const back = () => { feel.sfx('page'); goBackFromShop(from); };
    show('shop', () => {
      const grid = h('div.gk-grid');
      const head = h('div.gk-bar-top', U.button({ icon: 'back', kind: 'icon', a: 'back', aria: t('back'), onClick: back }), h('h2.gk-display', cfg.shop.title || t('shop')),
        oad.ok && plat.currency === 'gold' && oad.gold != null ? h('div.gk-chip', { 'data-gk-bm': '1', 'data-gk-gold': '1' }, icon('coin', 'gk-coin'), h('span.gk-num', num(oad.gold))) : null);
      const prog = h('div.gk-progress', icon(XP.icon, 'sm'), h('span', `${XP.label}`), h('b.gk-num', num(D.xp)));
      const draw = () => grid.replaceChildren(...items().map(card));
      function card(it) {
        const own = has(it), on = K.equipped(slot) === it.id;
        const pv = h('canvas', { width: 320, height: 250 });
        const prev = h('div.gk-prev', pv);
        try { if (cfg.shop.preview) cfg.shop.preview(pv, it, own); } catch (e) { console.warn(e); }
        if (!own) prev.append(h('div.gk-lock', icon('lock', 'lg')));
        const info = h('div.gk-info', h('div.gk-name', it.name), h('div.gk-desc', it.desc || ''));
        if (own) info.append(U.button({ label: on ? t('equipped') : t('equip'), icon: on ? 'check' : null, kind: on ? 'selected' : '', disabled: on, a: 'equip:' + it.id,
          onClick: () => { D.equip[slot] = it.id; save.flush(); if (G.equip) G.equip(slot, it.id, K); feel.sfx('ok'); oad.track('equip', { item: it.id }); draw(); } }));
        else {
          if (it.free != null) { const k = Math.min(1, D.xp / it.free); info.append(h('div.gk-free', h('span', t('unlockAt', { n: num(it.free), label: XP.label })), h('div.gk-meter', h('i', { style: { width: (k * 100).toFixed(1) + '%' } })))); }
          if (it.owner) info.append(h('div.gk-free', h('span', plat.name === 'oneaday' ? (cfg.shop.ownerText || '소장하면 열려요') : t('premiumText'))));
          /* 사는 길: 원어데이 = 골드 · 모바일 = 인앱(현지 가격 · 소장자 꾸미기는 프리미엄 상품) · 스팀 = DLC 상점 */
          const sku = it.owner ? plat.premiumSku : it.sku;
          const offer = sku ? plat.offer(sku) : null, link = it.sku ? plat.storeLink(it.sku) : null;
          if (offer) info.append(U.button({ label: offer.label, icon: offer.gold ? 'coin' : 'bag', iconCls: offer.gold ? 'gk-coin' : '', kind: offer.gold ? 'gold' : 'buy', a: 'buy:' + it.id, bm: true, gold: offer.gold,
            onClick: async () => {
              const r = await plat.buy(sku);
              if (r.ok) { if (!it.owner) D.bought[sku] = 1; D.equip[slot] = it.id; save.flush(); if (G.equip) G.equip(slot, it.id, K); feel.sfx('reward'); U.toast(t('bought'), { kind: 'good' }); oad.track('buy', offer.gold ? { item: it.id, gold: offer.amount } : { item: it.id, sku }); draw(); refreshGold(); }
              else U.toast(r.reason === 'short' ? t('short') : r.reason === 'login' ? t('login') : r.reason === 'cancel' ? t('cancelled') : t('failed'), { kind: r.reason === 'cancel' ? '' : 'bad' });
            } }));
          else if (link) info.append(U.button({ label: `${t('dlc')} · ${link.label}`, icon: 'bag', kind: 'buy', a: 'dlc:' + it.id, bm: true, onClick: () => link.run() }));
        }
        const c = h('div.gk-card', prev, info); if (on) c.classList.add('on');
        return c;
      }
      const refreshGold = () => { const v = head.querySelector('.gk-chip .gk-num'); if (v && oad.gold != null) v.textContent = num(oad.gold); };
      draw();
      /* 구매 복원(앱스토어 필수 · 구글도 권장) — 인앱이 있는 플랫폼만 */
      const foot = plat.caps.restore ? h('div.gk-shopfoot', U.button({ label: t('restore'), kind: 'quiet', a: 'restore', onClick: async () => { const r = await plat.restorePurchases(); U.toast(r.ok ? (r.items && r.items.length ? t('restored', { n: r.items.length }) : t('restoreNone')) : t('failed')); draw(); } })) : null;
      return h('div.gk-shop', head, prog, grid, foot);
    });
    oad.track('shop_open', {});
  }
  function goBackFromShop(from) {
    if (from === 'result') { wipeTo(title); return; }   /* 결과는 한 번만 보여 줌 — 상점에서 돌아오면 첫 화면 */
    title();
  }

  /* ── 설정(효과음 · 배경음 · 진동 · 언어 · 기록 지우기) — 원어데이 sound_check 'diary' 연결: window.__settings · data-a sfx/bgm/close ── */
  function settings() {
    const tg = (a, ic, label, get, set) => {
      const b = h('button.gk-toggle', { type: 'button', role: 'switch', 'data-a': a, 'aria-checked': String(!!get()) }, h('span.gk-l', icon(ic), label), h('span.gk-sw'));
      b.addEventListener('click', () => { set(!get()); b.setAttribute('aria-checked', String(!!get())); feel.sfx(get() ? 'toggle' : 'toggleOff'); feel.vibe(8); save.flush(); });
      return b;
    };
    const rows = [
      tg('sfx', 'sound', t('sfx'), () => !!D.set.sfx, (v) => { D.set.sfx = v ? 1 : 0; feel.setSfx(v); }),
      music ? tg('bgm', 'music', t('bgm'), () => !!D.set.bgm, (v) => { D.set.bgm = v ? 1 : 0; music.play(v); }) : null,
      'vibrate' in navigator || plat.caps.haptics ? tg('vibe', 'vibe', t('vibe'), () => !!D.set.vibe, (v) => { D.set.vibe = v ? 1 : 0; feel.setVibe(v); if (v) feel.vibe(20); }) : null,
      plat.caps.fullscreen ? tg('fullscreen', 'expand', t('fullscreen'), () => !!K.fullscreen, (v) => { K.fullscreen = v; D.set.full = v ? 1 : 0; plat.setFullscreen(v); }) : null,
    ];
    const seg = h('div.gk-seg', [['ko', '한국어'], ['en', 'English']].map(([l, name]) => {
      const b = h('button', { type: 'button', 'data-a': 'lang:' + l, 'aria-pressed': String(t.lang() === l) }, name);
      b.addEventListener('click', () => { if (t.lang() === l) return; D.set.lang = l; t.set(l); save.flush(); feel.sfx('tap'); m.close('lang'); refresh(); settings(); });
      return b;
    }));
    const body = h('div.gk-set', ...rows, h('div.gk-setrow', h('span.gk-l', icon('globe'), t('lang')), seg),
      plat.caps.restore || cfg.links?.privacy ? h('div.gk-row.gk-setlinks', plat.caps.restore ? U.button({ label: t('restore'), kind: 'quiet', a: 'restore2', onClick: async () => { const r = await plat.restorePurchases(); U.toast(r.ok ? (r.items && r.items.length ? t('restored', { n: r.items.length }) : t('restoreNone')) : t('failed')); } }) : null,
        cfg.links?.privacy ? U.button({ label: t('privacy'), kind: 'quiet', a: 'privacy', onClick: () => plat.openUrl(cfg.links.privacy) }) : null) : null,
      h('div.gk-foot', h('span.gk-ver', `${cfg.name || id} ${K.version}${plat.name === 'oneaday' ? '' : ' · ' + plat.name}`), U.button({ label: t('reset'), kind: 'quiet danger', a: 'reset', onClick: () => confirmReset() })));
    const m = U.modal({ title: t('settings'), body, cls: 'gk-set' });
    m.card.classList.add('gk-set');
    K.settingsModal = m;
    return m;
  }
  window.__settings = settings;
  function confirmReset() {
    U.modal({ title: t('reset'), body: t('resetAsk'), actions: [
      { label: t('resetDo'), kind: 'danger', a: 'reset_do', onClick: () => { save.reset(); Object.assign(D, save.data); location.reload(); } },
      { label: t('cancel'), kind: 'quiet', a: 'reset_no' }] });
  }
  /** 언어 등 바뀌면 지금 화면을 다시 그림 */
  function refresh() { if (K.mode === 'title') title(); else if (K.mode === 'shop') shop(); }
  K.refresh = refresh;

  /* ── 응원 선물(다음 판 시작 때) ── */
  async function maybeGift() {
    const Hc = cfg.help; if (!Hc) return null;
    const day = save.daily('help');
    if (D.short < (Hc.need || 3) || day.n >= (Hc.perDay || 2)) return null;
    const on = oad.helpOn();
    oad.track('help_eligible', { on: on ? 1 : 0 });
    D.short = 0; save.flush();
    if (!on) return null;
    oad.track('help_offer', {});
    return new Promise((resolve) => {
      const take = () => { day.n++; save.flush(); oad.track('help_take', {}); feel.sfx('reward'); resolve(Hc.gift || { help: true }); };
      U.modal({ title: Hc.title || t('giftTitle'), body: h('div', h('div', { style: { color: 'var(--gk-accent)', margin: '2px 0 12px' } }, icon('gift', 'lg')), h('p', Hc.body || '')), dismissible: false, x: false,
        actions: [{ label: Hc.take || t('giftTake'), kind: 'primary', a: 'gift_take', onClick: take },
          { label: Hc.skip || t('giftSkip'), kind: 'quiet', a: 'gift_skip', onClick: () => { oad.track('help_decline', {}); resolve(null); } }] });
    });
  }

  /* ── 입력: 캔버스 위 누르기 · 밀기 · 키 → game.input ── */
  let down = null;
  cv.addEventListener('pointerdown', (e) => {
    const p = K.toLogical(e.clientX, e.clientY); down = { ...p, t: performance.now(), id: e.pointerId };
    if (K.mode === 'play' && !K.paused && !K.hold) G.input && G.input({ type: 'down', ...p }, K);
    else if (K.mode === 'title' && G.input) G.input({ type: 'title', ...p }, K);
  });
  addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return;
    const p = K.toLogical(e.clientX, e.clientY), dx = p.x - down.x, dy = p.y - down.y; down = null;
    if (K.mode !== 'play' || K.paused || K.hold || !G.input) return;
    if (Math.hypot(dx, dy) > 28) G.input({ type: 'swipe', dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), dx, dy, ...p }, K);
    else G.input({ type: 'up', ...p }, K);
  });
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'Escape') { if (!back()) plat.rootBack(); return; }
    if (plat.caps.fullscreen && (e.key === 'F11' || (e.key === 'Enter' && e.altKey))) { e.preventDefault(); K.fullscreen = !K.fullscreen; D.set.full = K.fullscreen ? 1 : 0; save.flush(); plat.setFullscreen(K.fullscreen); return; }
    if (e.code === 'Backquote') { K.perf(); return; }   /* 개발용 성능 표시 켜고 끄기 */
    if (K.mode === 'play' && !K.paused && !K.hold && !U.modals.length) { G.input && G.input({ type: 'key', key: e.key, code: e.code }, K); return; }
    if (K.mode === 'title' && (e.key === 'Enter' || e.key === ' ') && !U.modals.length) { e.preventDefault(); feel.sfx('start'); begin(); }
  });

  /* ── 뒤로가기(원어데이 · 안드로이드 · Esc) ── */
  function back() {
    if (U.closeTop()) return true;
    if (K.mode === 'play') { pause(true); return true; }
    if (K.mode === 'shop') { goBackFromShop(K.prev); return true; }
    if (K.mode === 'result') { afterRound().then(() => wipeTo(title)); return true; }
    if (K.mode === 'loading') return true;
    return false;   /* 첫 화면 → 앱이 게임을 닫음 */
  }
  K.back = back;
  plat.installBack(back);
  /* 키보드 화살표 · 게임패드로 UI(스팀 덱 · PC) */
  const inp = attachInput(K, { back, rootBack: () => plat.rootBack() });
  K.input = inp;

  /* ── 루프(kit 이 돌림 · Phaser 처럼 자기 루프가 있으면 cfg.loop = 'external') ── */
  let last = performance.now(), sidePad = null;
  K.step = (dt) => {
    if (K.mode === 'play' && K.run && !K.run.ended && !K.paused && !K.hold) {
      let left = dt * (K.speed || 1); const st = 1 / 60;
      while (left > 1e-6) { const d = Math.min(st, left); left -= d; G.update(d, K); if (!K.run || K.run.ended) break; }
    } else if (G.idle) G.idle(dt, K);
  };
  /* ── 개발용 성능 표시(구석 FPS · draw call · 스프라이트/폴리곤 · 예산 넘으면 빨강) ──
     켜기: 주소 ?perf=1 · 키 ` (백틱) · K.perf(true) — localStorage 'gk.perf' 로 기억 · 배포 화면엔 꺼 둠
     2D 캔버스는 kit 이 그리기 호출을 셈 · Phaser 어댑터는 WebGL draw 를 셈 · 그 밖(Three.js 등)은 G.perf() → { draws, sprites, polys } */
  const BUDGET = { fps: 55, draws: 100, sprites: 400, polys: 150000, ...(cfg.perf || {}) };
  const P = { on: false, el: null, frames: 0, t0: 0, worst: 0, draws: 0, lastDraws: 0, hooked: false };
  function hookDraws() {
    if (P.hooked) return; P.hooked = true;
    for (const m of ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText', 'strokeText', 'putImageData']) { const f = g[m]; if (typeof f === 'function') g[m] = function (...a) { P.draws++; return f.apply(this, a); }; }
  }
  K.perf = (on = !P.on) => {
    P.on = !!on; try { localStorage.setItem('gk.perf', P.on ? '1' : '0'); } catch (e) { /* 저장 못 해도 됨 */ }
    if (P.on) {
      hookDraws();
      if (!P.el) { P.el = h('div.gk-perf'); stage.append(P.el); }   /* #gk-ui 밖(봇 글자 검사 대상 아님) */
      P.el.hidden = false; P.frames = 0; P.t0 = performance.now(); P.worst = 0;
    } else if (P.el) P.el.hidden = true;
    return P.on;
  };
  function perfTick(now, dtMs) {
    P.lastDraws = P.draws; P.draws = 0;
    if (!P.on) return;
    P.frames++; P.worst = Math.max(P.worst, dtMs);
    if (now - P.t0 < 500) return;
    const fps = P.frames * 1000 / (now - P.t0);
    const ex = (G.perf && G.perf(K)) || {};
    const draws = ex.draws ?? P.lastDraws, rows = [['FPS', Math.round(fps), fps < BUDGET.fps], ['최악 ms', Math.round(P.worst), P.worst > 1000 / 30], ['draw', draws, draws > BUDGET.draws]];
    if (ex.sprites != null) rows.push(['스프라이트', ex.sprites, ex.sprites > BUDGET.sprites]);
    if (ex.polys != null) rows.push(['폴리곤', ex.polys, ex.polys > BUDGET.polys]);
    P.el.replaceChildren(...rows.map(([k, v, bad]) => h('div' + (bad ? '.bad' : ''), h('span', k), h('b', String(v)))));
    P.frames = 0; P.t0 = now; P.worst = 0;
  }
  if (Q.get('perf') === '1' || (Q.get('perf') !== '0' && !Q.get('bot') && !Q.get('shot') && (() => { try { return localStorage.getItem('gk.perf') === '1'; } catch (e) { return false; } })())) K.perf(true);

  function frame(now) {
    requestAnimationFrame(frame);
    const dtMs = now - last, dt = Math.max(0, Math.min(0.1, dtMs / 1000)); last = now;
    if (!view.cssW || cv.width < 2) { layout(); return; }
    try {
      if (cfg.loop !== 'external') {
        K.step(dt);
        g.setTransform(view.scale * view.dpr, 0, 0, view.scale * view.dpr, 0, 0);
        if (G.render) G.render(g, K.mode, K);
      }
      feel.frame(dt);
      inp.tick();
      if (side && (K.pad.connected !== sidePad)) { sidePad = K.pad.connected; sideDraw(); }
      perfTick(now, dtMs);
    } catch (e) { console.error(e); }
  }

  K.begin = begin; K.shop = () => cfg.shop && shop(); K.title = title; K.settings = settings; K.result = result;
  /** 튜토리얼 · 안내를 봤는가 (저장 seen) */
  K.seen = (k) => !!D.seen[k];
  K.markSeen = (k) => { D.seen[k] = 1; save.save(); };

  /* ── 시작 ── */
  if (Q.get('shot') === 'loading') { K.loading(0.62); requestAnimationFrame(frame); window.__gkshot = { ready: true, shot: 'loading' }; return K; }
  K.loading(0.3);
  await oad.hello();
  K.loading(0.5);
  if (G.init) await G.init(K);
  K.loading(1);
  if (G.equip && cfg.shop) G.equip(cfg.shop.slot || 'look', K.equipped(), K);
  if (plat.caps.fullscreen && D.set.full) { K.fullscreen = true; plat.setFullscreen(true); }
  requestAnimationFrame(frame);
  await sleep(Q.get('bot') ? 0 : 260);
  title();
  if (Q.get('bot') || Q.get('shot')) attachBot(K);
  return K;
}
