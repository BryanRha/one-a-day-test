/* 너구리 몰래 야식 털기 — kit 게임 훅(hud · start · update · render · revive · result · bot)
   규칙은 순수 로직(sim.js · run.js)에 있고, 이 파일은 그것을 화면 · 입력 · 소리 · 연출 · 저장 · 원어데이 연결에 잇는다
   그림(v0.2): Figma 생성 원화 → gamekit 변환기 리소스(art_assets.js) — GL 이면 맵 엔진 빛 · 노멀맵으로(stage.js), ?gl=0 이면 캔버스 2D
   리소스를 못 불러오면 예전 코드 그림(art.js 바닥 · sprites.js 시트)이 그대로 그림 */
import { ROOM, PLAYER, MOVE, NOISE, HEAR, SEE, OWNER, ROBOT, CAT, LURE, LOOT, VIEW, MILESTONES, MILESTONE_EVERY, comboMul } from './constants.js?v=28aad55267';
import { rad, clamp, inRect } from './geom.js?v=28aad55267';
import { ROOMS, KIND_NAME, foodById, FOOD_LIST } from './rooms.js?v=28aad55267';
import { createRun } from './run.js?v=28aad55267';
import { createPlanner } from './planner.js?v=28aad55267';
import { bakeRoom, drawFood, drawLure, PAL, rr } from './art.js?v=28aad55267';
import { bakeRaccoon, bakeOwner, bakeCat, bakeRobot, drawSack, LOOKS } from './sprites.js?v=28aad55267';
import { createPointer } from './pointer.js?v=28aad55267';
import { createHud, openDex } from './hud.js?v=28aad55267';
import { createSfx } from './sfx.js?v=28aad55267';
import { createStage, darkSheet } from './stage.js?v=28aad55267';
import { ART, loadArt, roomProps, foodItem, lureItem, raccoonItems, sackItem, ownerItem, catItem, robotItem, sortItems, drawItems2D, drawTinted2D, LOOK_TINT } from './art_assets.js?v=28aad55267';
import { visionPolygon } from '../lib/gkengine/engine/2d/sense/sense.js?v=28aad55267';

const TAU = Math.PI * 2;
const GAME0 = () => ({ dex: {}, ch: {}, stock: { cloak: 0, lure: 0 }, opened: { roll: 0, throw: 0 }, mile: 0, bestRoom: {} });

export function createPlay() {
  let K = null, W = 390, H = 844;
  const cam = { s: 0.4, ox: 0, oy: 60 };
  let bg = null, titleBg = null, sheets = null, look = LOOKS.burlap, ptr = null, hud = null, snd = null;
  let S = null;   /* 판 상태(start 마다 새로) */
  let stage = null, racDark = null;   /* 밤 무대(GL 빛 · 그림자 · stage.js) — 없으면 예전 2D 바닥 */
  let titleT = 0;

  /* ── 저장(게임 칸) ── */
  const SG = () => { const d = K.save.data; if (!d.game || !d.game.dex) d.game = { ...GAME0(), ...(d.game || {}) }; for (const [k, v] of Object.entries(GAME0())) if (d.game[k] == null) d.game[k] = v; return d.game; };

  /* ── 카메라: 방 한 장을 HUD 와 행동 줄 사이에 ── */
  function layoutCam() {
    /* HUD · 행동 줄은 DOM(화면 CSS px) — 논리 px 로 바꿔 뺌(폴드 · PC 는 배율이 1 이 아님) */
    const sc = (K && K.view.scale) || 1, top = VIEW.hudH / sc, bot = H - VIEW.barH / sc, ah = bot - top;
    cam.s = Math.min(W / ROOM.W, ah / ROOM.H);
    cam.ox = (W - ROOM.W * cam.s) / 2; cam.oy = top + (ah - ROOM.H * cam.s) / 2;
  }
  const toScreen = (x, y) => ({ x: cam.ox + x * cam.s, y: cam.oy + y * cam.s });
  const toWorld = (x, y) => ({ x: (x - cam.ox) / cam.s, y: (y - cam.oy) / cam.s });

  function ensureBg(room) {
    const px = cam.s * (K.view.dpr || 1);
    const av = ART.ready ? ART.ver : 0;
    if (!bg || bg.id !== room.id || Math.abs(bg.px - px) > 0.01 || bg.av !== av) bg = { id: room.id, px, av, cv: bakeRoom(room, px, { sprites: !!av }), props: av ? roomProps(room) : [] };
  }

  /* ── 판 시작 ── */
  function newState(run) {
    const G = SG(), D = K.save.data;
    grantMilestones(D.xp);
    const R = createRun({ seed: run.seed, roll: !!G.opened.roll, throw: !!G.opened.throw, dexSeen: G.dex });
    return {
      run, R, phase: 'play', t: 0, cardT: 0, card: null, caughtT: 0, slow: 1, slowT: 0,
      inp: { roll: false, throwAt: null, cloak: false }, aim: null, bot: null, botInp: {}, planner: createPlanner(R.flags.throw ? 'careful' : 'careful', run.seed),
      parts: [], floats: [], shake: 0, flash: 0, banner: 1.8, giftCloak: run.gift && run.gift.cloak ? run.gift.cloak : 0,
      coach: null, coachKind: null, moved: 0, lessonDone: K.seen('rc_lesson'), firstRoom: true, newDex: [], roomLog: [], stepAcc: 0,
      lureBuys: 0, cloakBuys: 0, stepT: 0, heartT: 0, lastGear: 0, doneRooms: 0, catchesRoom: 0, gearT: { crawl: 0, walk: 0, sprint: 0, hide: 0 },
    };
  }

  function grantMilestones(xp) {
    const G = SG(); let got = [];
    const list = MILESTONES.slice();
    for (let a = MILESTONE_EVERY, i = 0; a <= xp + MILESTONE_EVERY; a += MILESTONE_EVERY, i++) list.push({ at: a, give: i % 2 ? 'cloak' : 'lure' });
    list.sort((a, b) => a.at - b.at);
    for (let i = G.mile; i < list.length && list[i].at <= xp; i++) { G.stock[list[i].give]++; got.push(list[i]); G.mile = i + 1; }
    if (got.length) { K.save.save(); for (const m of got) K.ui.toast(`누적 수확 ${m.at.toLocaleString('ko-KR')} · ${m.give === 'cloak' ? '투명 망토' : '빈 캔'} 1개를 창고에 넣었어요`, { kind: 'good', ms: 2800 }); }
  }

  function enterRoom() {
    const R = S.R, room = R.room;
    S.banner = 1.8; S.firstRoom = R.i === 0;
    if (!useStage()) ensureBg(room);   /* GL 이면 바닥은 stage 가 구움 */
    K.hud.set('room', `${room.name} ${R.i + 1}/3`);
    snd.ambience(room.kind);
    K.oad.track('rc_room_in', { room: room.id, kind: room.kind });
    S.catchesRoom = 0;
    /* 두 번째 방에서 처음 구르기 단추가 열림 */
    const G = SG();
    if (R.i === 1 && !G.opened.roll) { G.opened.roll = 1; K.save.save(); setTimeout(() => { if (!S || S.R !== R) return; hud.pop('roll'); showCoach('roll', { el: hud.btn('roll'), text: '구르는 동안은 안 보여요', sub: '대신 시끄러워요 · 숨이 들어요' }, 4.5); }, 600); }
  }

  /* ── 왼손 설정: 스틱을 오른쪽에 · 단추를 왼쪽에 — kit 설정 창에 확장 고리가 없어 창이 뜰 때 한 줄 덧붙임(kit 올림 제안) ── */
  function addLeftySetting() {
    const put = () => {
      const first = K.stage.querySelector('.gk-set > .gk-toggle');
      const set = first && first.parentNode;
      if (!set || set.dataset.rc) return;
      set.dataset.rc = '1';
      const G = SG();
      const ic = document.createElement('span'); ic.className = 'rc-ic';
      ic.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>';
      const b = K.h('button.gk-toggle', { type: 'button', role: 'switch', 'data-a': 'rc_lefty', 'aria-checked': String(!!G.lefty) }, K.h('span.gk-l', ic, '스틱을 오른쪽에(왼손)'), K.h('span.gk-sw'));
      b.addEventListener('click', () => { G.lefty = G.lefty ? 0 : 1; K.save.save(); b.setAttribute('aria-checked', String(!!G.lefty)); hud.setLefty(!!G.lefty); ptr.clear(); });
      set.insertBefore(b, first.nextSibling);
    };
    new MutationObserver(put).observe(K.stage, { childList: true, subtree: true });
  }

  /* ── 코치(처음 한 번) ── */
  function showCoach(kind, o, sec = 0) {
    closeCoach();
    if (K.seen('rc_c_' + kind) && kind !== 'move') return;
    S.coach = K.ui.coach(o); S.coachKind = kind; S.coachT = sec;
  }
  function closeCoach(kind) {
    if (!S || !S.coach) return;
    if (kind && S.coachKind !== kind) return;
    S.coach.close(); K.markSeen('rc_c_' + S.coachKind); S.coach = null; S.coachKind = null; S.coachGap = 2;   /* 다음 안내까지 2초 쉼 — 안내가 줄줄이 붙지 않게 */
  }

  /* ── 입력 → sim 입력 ── */
  function onKey(what) {
    if (!S || S.phase !== 'play') return;
    if (what === 'roll') doRoll();
    else if (what === 'throw') { if (!S.R.flags.throw && !SG().stock.lure) { K.ui.toast('바닥의 캔을 주워요'); return; } if (takeLure()) S.inp.throwAt = 'tap'; }
    else if (what === 'cloak') doCloak();
  }
  function doRoll() {
    const P = S.R.sim.P;
    if (!S.R.flags.roll) return;
    if (P.lock || P.stamina < MOVE.roll.cost) { K.ui.toast('숨이 차요 · 잠깐 멈추면 돌아와요', { ms: 1400 }); return; }
    if (P.rollCd > 0) return;
    S.inp.roll = true; closeCoach('roll');
  }
  /** 손에 캔이 없으면 창고에서 꺼냄 → 없으면 사기(원어데이 · 4판째부터 · 판당 2번) 또는 안내 */
  function takeLure() {
    const P = S.R.sim.P, G = SG();
    if (P.lureCd > 0) { K.ui.toast(`${Math.ceil(P.lureCd)}초 뒤에 또 던질 수 있어요`, { ms: 1200 }); return false; }
    if (P.lures.length) return true;
    if (G.stock.lure > 0) { G.stock.lure--; K.save.save(); P.lures.push('can'); S.R.sim.flags.throw = true; K.ui.toast('창고에서 캔을 꺼냈어요', { ms: 1300 }); return true; }
    if (K.oad.ok && K.save.data.plays >= 4 && S.lureBuys < LURE.perRunBuy && K.platform.price('lure') > 0) { buyLure(); return false; }
    K.ui.toast('바닥의 캔을 주워요', { ms: 1400 });
    return false;
  }
  function buyLure() {
    const price = K.platform.price('lure');
    holdModal({ title: '캔 하나 더', body: '던질 캔이 없어요. 하나 챙길까요?', actions: [
      { label: `캔 +1 · ${price}골드`, icon: 'coin', iconCls: 'gk-coin', kind: 'gold', a: 'rc_buy_lure', bm: true, gold: true, onClick: async () => { const r = await K.platform.buy('lure'); if (r.ok) { S.lureBuys++; S.R.sim.P.lures.push('can'); S.R.sim.flags.throw = true; K.feel.sfx('coin'); K.oad.track('rc_lure', { via: 'gold' }); } else if (r.reason !== 'cancel') K.ui.toast(r.reason === 'short' ? '골드가 모자라요' : '지금은 살 수 없어요'); } },
      { label: '바닥에서 찾아볼게요', kind: 'quiet', a: 'rc_buy_no' }] });
  }
  function cloakHave() { return SG().stock.cloak + S.giftCloak; }
  function cloakBuyable() { return K.oad.ok && K.save.data.plays >= 4 && K.platform.price('cloak') > 0 && S.R.canCloak(); }
  function doCloak() {
    const R = S.R, P = R.sim.P;
    if (P.cloakT > 0) return;
    if (!R.canCloak()) { K.ui.toast('망토는 한 판에 두 번까지예요', { ms: 1400 }); return; }
    if (S.giftCloak > 0) { S.giftCloak--; R.useCloak(); S.inp.cloak = true; K.oad.track('rc_cloak', { via: 'gift' }); return; }
    if (SG().stock.cloak > 0) { SG().stock.cloak--; K.save.save(); R.useCloak(); S.inp.cloak = true; K.oad.track('rc_cloak', { via: 'stock' }); return; }
    if (cloakBuyable()) {
      const price = K.platform.price('cloak');
      holdModal({ title: '투명 망토', body: '3초 동안 안 보이고 발소리도 안 나요.', actions: [
        { label: `망토 쓰기 · ${price}골드`, icon: 'coin', iconCls: 'gk-coin', kind: 'gold', a: 'rc_buy_cloak', bm: true, gold: true, onClick: async () => { const r = await K.platform.buy('cloak'); if (r.ok && S.R.canCloak()) { S.cloakBuys++; S.R.useCloak(); S.inp.cloak = true; K.feel.sfx('coin'); K.oad.track('rc_cloak', { via: 'gold' }); } else if (!r.ok && r.reason !== 'cancel') K.ui.toast(r.reason === 'short' ? '골드가 모자라요' : '지금은 살 수 없어요'); } },
        { label: '그냥 할게요', kind: 'quiet', a: 'rc_buy_no' }] });
    }
  }
  /** 판 안에서 여는 창 — 여는 동안 게임 멈춤 */
  function holdModal(o) { K.hold++; ptr.clear(); return K.ui.modal({ ...o, onClose: () => { K.hold = Math.max(0, K.hold - 1); } }); }

  /* 던지기 조준(단추를 누르고 끌기) */
  const AIM_K = LURE.maxRange / 110;
  function throwStart() {
    if (!S || S.phase !== 'play') return;
    if (!S.R.flags.throw && !SG().stock.lure) { K.ui.toast('바닥의 캔을 주워요'); return; }
    if (!takeLure()) return;
    S.aim = { dx: 0, dy: 0 };
  }
  function throwMove(dx, dy) { if (S && S.aim) { S.aim.dx = dx; S.aim.dy = dy; } }
  function throwEnd(dx, dy, cancel) {
    if (!S || !S.aim) return; S.aim = null;
    if (cancel || S.phase !== 'play') return;
    const P = S.R.sim.P, L = Math.hypot(dx, dy);
    if (L < 14) S.inp.throwAt = 'tap';
    else { const d = Math.min(LURE.maxRange, L * AIM_K); S.inp.throwAt = { x: P.x + dx / L * d, y: P.y + dy / L * d }; }
    closeCoach('throw');
  }
  function aimTarget() {
    const P = S.R.sim.P, a = S.aim; const L = Math.hypot(a.dx, a.dy);
    if (L < 14) return { x: P.x + Math.cos(P.face) * LURE.tapRange, y: P.y + Math.sin(P.face) * LURE.tapRange };
    const d = Math.min(LURE.maxRange, L * AIM_K); return { x: P.x + a.dx / L * d, y: P.y + a.dy / L * d };
  }

  /* ── 한 프레임 ── */
  function update(dt) {
    if (!S) return;
    S.t += dt;
    for (const p of S.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt; }
    S.parts = S.parts.filter((p) => p.life > 0);
    for (const f of S.floats) { f.y -= 50 * dt; f.life -= dt; }
    S.floats = S.floats.filter((f) => f.life > 0);
    S.shake = Math.max(0, S.shake - dt * 3); S.flash = Math.max(0, S.flash - dt * 4); S.banner = Math.max(0, S.banner - dt);
    if (S.coach && S.coachT > 0) { S.coachT -= dt; if (S.coachT <= 0) closeCoach(); }
    if (S.coachGap > 0) S.coachGap -= dt;
    if (S.phase === 'card') {
      S.cardT -= dt;
      if (S.cardT <= 0) { if (S.R.next()) { S.phase = 'play'; enterRoom(); } else finishClear(); }
      return;
    }
    if (S.phase === 'caught') { S.caughtT -= dt; if (S.caughtT <= 0) { S.phase = 'ending'; K.end(stats()); } return; }
    if (S.phase !== 'play') return;
    /* 배우는 장면: 시간이 느려짐 */
    if (S.slowT > 0) { S.slowT -= dt; S.slow = S.slowT > 0 ? 0.35 : 1; }
    const R = S.R, sim = R.sim, P = sim.P;
    let i = S.bot ? S.botInp : ptr.read();
    const inp = { sx: i.sx || 0, sy: i.sy || 0, gear: i.gear || 0, roll: S.inp.roll || !!i.roll, throwAt: S.inp.throwAt || i.throwAt || null, cloak: S.inp.cloak };
    S.inp.roll = false; S.inp.throwAt = null; S.inp.cloak = false;
    if (S.bot) { S.botInp.roll = false; S.botInp.throwAt = null; }
    if (Math.hypot(inp.sx, inp.sy) > 0.05) S.moved += dt;
    if (S.coachKind === 'move' && S.moved > 0.6) closeCoach('move');
    const evs = R.step(dt * S.slow, inp);
    for (const e of evs) onEvent(e);
    /* 발소리 · 심장 소리 */
    if (P.speed > 20 && !P.hidden && P.rollT <= 0) {
      S.stepT -= dt * (P.gear === 'sprint' ? 3.2 : P.gear === 'walk' ? 2.2 : 1.3);
      if (S.stepT <= 0) { S.stepT = 1; const surf = sim.surface; K.feel.sfx(surf === 'tile' ? 'step-stone' : surf === 'wood' ? 'step-wood' : 'step-carpet', { volume: P.gear === 'sprint' ? 0.5 : P.gear === 'walk' ? 0.28 : 0.1 }); }
    }
    if (sim.gaugeMax > 0.35) { S.heartT -= dt; if (S.heartT <= 0) { S.heartT = 0.9 - sim.gaugeMax * 0.45; K.feel.sfx('heartbeat', { volume: 0.25 + sim.gaugeMax * 0.4 }); } }
    /* 단 바뀜 진동 틱 */
    if (P.gi !== S.lastGear && P.gi > 0 && S.lastGear > 0) K.feel.vibe(8);
    S.lastGear = P.gi;
    /* 배우는 장면(거실 마루 띠 · 처음 한 번) */
    if (!S.lessonDone && R.room.lesson && !S.bot) {
      const L = R.room.lesson;
      if (P.y < L.y + L.h + 150 && P.y > L.y - 40 && P.x > L.x - 40 && P.x < L.x + L.w + 40 && !S.lessonOn) {
        S.lessonOn = true; S.slowT = 1.5; S.slow = 0.35;
        const c = toScreen(P.x, P.y - 120); showCoach('lesson', { ...K.toCss(c.x, c.y), text: '여긴 마룻바닥 · 소리가 커요', sub: '스틱을 안쪽 초록 칸까지만 밀면 조용해요' }, 3.2);
        K.oad.track('rc_lesson', { step: 1 });
      }
    }
    /* 숨기 안내(처음 한 번): 첫 화면엔 '스틱' 하나만 · 처음 초록 점선 근처에 왔을 때 따로 — 한 번에 한 행동 */
    if (!S.bot && !S.coach && !(S.coachGap > 0) && S.moved > 0.6 && !K.seen('rc_c_hide') && !P.hidden) {
      const hr = R.room.hide || [];
      const near = hr.findIndex((r) => P.x > r.x - 90 && P.x < r.x + r.w + 90 && P.y > r.y - 90 && P.y < r.y + r.h + 90);
      if (near >= 0) { const r = hr[near], c = toScreen(r.x + r.w / 2, r.y - 40); showCoach('hide', { ...K.toCss(c.x, c.y), text: '초록 점선 안에서 멈추면 숨어요' }, 3.5); }
    }
    if (S.coachKind === 'hide' && P.hidden) closeCoach('hide');
    hudTick();
    if (R.state === 'clear') onClear();
    else if (R.state === 'caught') onCaught();
  }

  function onEvent(e) {
    const P = S.R.sim.P;
    switch (e.type) {
      case 'loot': {
        const big = e.kind === 'golden' || e.kind === 'legend';
        K.feel.sfx(e.kind === 'legend' ? 'secret-found' : big ? 'loot-rare' : e.n >= 3 ? 'combo-chain' : 'pickup-soft', { volume: big ? 0.8 : 0.55 });
        K.feel.vibe(big ? 30 : 10);
        burst(e.x, e.y, e.kind === 'legend' ? '#ffd35a' : big ? PAL.amber : '#f6e6c0', big ? 22 : 10);
        S.floats.push({ x: e.x, y: e.y - 40, text: `${e.name} +${e.value}`, life: 1.3, col: big ? '#ffd35a' : '#f3f1ec', big });
        if (e.n >= 2) S.floats.push({ x: e.x, y: e.y - 80, text: `×${e.mul.toFixed(2)}`, life: 1.1, col: PAL.amber, big: e.n >= 6 });
        if (e.kind === 'legend') { K.ui.toast(`전설 야식! ${e.name}`, { kind: 'good', ms: 2600 }); S.shake = 0.6; }
        if (!SG().dex[e.id] && !S.newDex.includes(e.id)) S.newDex.push(e.id);
        break;
      }
      case 'lurePick': {
        K.feel.sfx('pickup-item', { volume: 0.5 });
        const G = SG();
        if (!G.opened.throw) { G.opened.throw = 1; K.save.save(); hud.pop('throw'); setTimeout(() => { if (S && S.phase === 'play') showCoach('throw', { el: hud.btn('throw'), text: '누르고 끌어서 던져요', sub: '소리 나는 쪽으로 집주인이 가요' }, 6); }, 250); }
        break;
      }
      case 'throw': K.feel.sfx('toss', { volume: 0.5 }); K.oad.track('rc_lure', { kind: e.k }); break;
      case 'bounce': K.feel.sfx(e.k === 'can' ? 'metal-clang' : 'bonk', { volume: 0.35 }); break;
      case 'land': K.feel.sfx(e.k === 'can' ? 'metal-clang' : 'bonk', { volume: 0.7 }); ring(e.x, e.y, e.r, PAL.amber); break;
      case 'roll': K.feel.sfx('dash', { volume: 0.5 }); break;
      case 'noStamina': break;
      case 'lock': K.feel.sfx('power-down', { volume: 0.25 }); break;
      case 'hide': K.feel.sfx('select-soft', { volume: 0.3 }); K.feel.vibe(6); break;
      case 'heard': {
        K.feel.sfx('question', { volume: 0.55 });
        if (e.why === 'noise' && !S.heardTip && !S.bot) {
          S.heardTip = true;
          if (S.lessonOn && !S.lessonDone) { S.lessonDone = true; K.markSeen('rc_lesson'); K.ui.toast('들렸어요! 소리 고리가 닿으면 보러 와요', { ms: 2400 }); K.oad.track('rc_lesson', { step: 2 }); }
          else if (!K.seen('rc_heard')) { K.markSeen('rc_heard'); K.ui.toast('들렸어요 · 스틱을 조금만 밀면 고리가 작아져요', { ms: 2200 }); }
        }
        break;
      }
      case 'meow': K.feel.sfx('cat-meow', { volume: 0.5 }); break;
      case 'creak': snd.creak(e.gear === 'sprint' ? 1 : e.gear === 'walk' ? 0.7 : 0.35); break;
      case 'sensorWarn': snd.sensor(); break;
      case 'sensorOn': K.feel.sfx('alarm', { volume: 0.18 }); K.oad.track('rc_sensor', {}); break;
      case 'cloak': K.feel.sfx('shield-on', { volume: 0.5 }); break;
      case 'exit': break;
      case 'caught': break;
    }
    if (e.type === 'heard' && e.who === 'robot') K.feel.sfx('robot-chatter', { volume: 0.4 });
    void P;
  }
  function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 80 + Math.random() * 220; S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, col, size: 5 + Math.random() * 6 }); } }
  function ring(x, y, r, col) { S.parts.push({ x, y, vx: 0, vy: 0, life: 0.8, col, ring: r, size: 0 }); }

  /* 방 나옴 → 1.5초 카드 */
  function onClear() {
    const R = S.R, last = R.rooms[R.rooms.length - 1], G = SG();
    const ch = G.ch[last.id] = G.ch[last.id] || {};
    const got = [];
    if (last.clean && !ch.clean) { ch.clean = 1; got.push('안 들킴'); }
    if (last.sec <= last.par && last.n >= 3 && !ch.par) { ch.par = 1; got.push(`${last.par}초 안`); }
    if (last.n >= 6 && !ch.six) { ch.six = 1; got.push('자루 6개'); }
    K.save.save();
    S.card = { name: R.room.name, n: last.n, mul: last.mul, pts: last.pts, clean: last.clean, got };
    S.phase = 'card'; S.cardT = 1.5; S.doneRooms++;
    K.feel.sfx(R.i >= 2 ? 'victory' : 'level-complete', { volume: 0.6 });
    K.hud.set('score', R.rooms.reduce((a, r) => a + r.pts, 0));
    const st = R.sim.stats;
    K.oad.track('rc_room_out', { room: last.id, n: last.n, mul: last.mul, pts: last.pts, sec: Math.round(last.sec), clean: last.clean ? 1 : 0 });
    K.oad.track('rc_gear', { crawl: Math.round(st.crawl), walk: Math.round(st.walk), run: Math.round(st.sprint), hide: Math.round(st.hide) });
    snd.stopAmb(); closeCoach();
  }
  function onCaught() {
    const R = S.R, c = R.sim.caught;
    S.phase = 'caught'; S.caughtT = 0.95; S.flash = 1; S.shake = 1; S.endWhy = 'caught';
    K.feel.sfx('alarm', { volume: 0.6 }); K.feel.vibe(60);
    for (const p of c.pts) burst(p.x, p.y, PAL.amber, 6);
    burst(c.x, c.y, '#f6e6c0', 14);
    K.oad.track('rc_caught', { room: R.room.id, by: c.by === 'owner' ? 'sight' : c.by, n: c.kept + c.lost, sec: Math.round(R.roomT) });
    ptr.clear(); S.aim = null; closeCoach();
  }
  function finishClear() {
    S.endWhy = 'clear';
    const st = stats();
    S.phase = 'ending'; snd.stopAmb();
    /* 다 나온 판은 이어하기가 필요 없으므로 kit 결과로 바로(끝 소리 대신 완주 소리를 이미 냄) */
    K.run.ended = true; K.run.sec = (performance.now() - K.run.t0) / 1000 * (K.speed || 1);
    K.result({ ...st, sec: st.sec ?? Math.round(K.run.sec) });
  }

  /* ── 기록 · 결과 ── */
  function stats() {
    if (!S) return { score: 0, why: 'quit', sec: 0 };
    const R = S.R;
    const why = R.ended ? R.ended.why : S.endWhy || 'quit';
    const done = R.rooms.reduce((a, r) => a + r.pts, 0);
    const n = R.sim ? R.sim.P.sack.length : 0;
    const keep = why === 'caught' && R.sim ? R.sim.sackValue() : 0;
    return { why, score: done + keep, sec: Math.round(R.t), n, roomI: R.i, rooms: R.rooms.length, where: R.room ? R.room.name : '', catches: R.catches };
  }
  function result(st) {
    if (!S) return { score: 0, stars: 0, xp: 0 };
    const R = S.R, G = SG();
    if (!R.ended) R.finish(st.why === 'clear' ? 'clear' : st.why === 'caught' ? 'caught' : 'quit');
    const E = R.ended;
    for (const id of S.newDex) G.dex[id] = 1;
    const newN = S.newDex.length;
    for (const r of E.rooms) { const b = G.bestRoom[r.id] || 0; if (r.pts > b) G.bestRoom[r.id] = r.pts; }
    K.save.save();
    if (newN) K.oad.track('rc_dex_new', { n: newN });
    const daily = isDaily() ? 2 : 1;
    const xp = E.score * daily;
    grantMilestones(K.save.data.xp + xp);
    const stars = E.roomsCleared;
    const praise = E.all && E.catches === 0 ? '한 번도 안 들켰어요' : ['다음엔 창문까지 꼭', '첫 방 털기 성공', '두 방이나 털었어요', '완벽한 밤이에요'][stars];
    const lines = E.rooms.map((r) => `${KIND_NAME[r.kind]} ${r.n}개 ×${r.mul.toFixed(2)}`);
    if (E.kept) lines.push(`챙긴 자루 +${E.kept}`);
    const tail = [newN ? `새 도감 +${newN}` : '', daily > 1 ? '오늘의 게임 ×2' : ''].filter(Boolean).join(' · ');
    /* 켤 자리: 다른 서비스 카드 */
    snd.stopAmb();
    return { score: E.score, stars, xp, praise, sub: [lines.join(' · ') || '창문 근처 간식부터 노려 봐요', tail].filter(Boolean).join(' · ') };
  }
  function isDaily() { try { const i = K.oad.bm && K.oad.bm.info; return !!(i && (i.double || i.today === 'raccoon' || i.daily === 'raccoon')); } catch (e) { return false; } }

  function revive() {
    S.R.revive(); S.phase = 'play'; S.flash = 0; S.endWhy = null; S.inp = { roll: false, throwAt: null, cloak: false };
    K.ui.toast('창문에서 다시 · 자루는 그대로예요', { kind: 'good', ms: 2000 });
    K.feel.sfx('shield-on', { volume: 0.4 });
  }

  /* ── HUD ── */
  function hudTick() {
    const R = S.R, P = R.sim.P, G = SG();
    const val = Math.round(P.sack.reduce((a, b) => a + b.value, 0) * comboMul(P.sack.length));
    hud.set({
      n: P.sack.length, val, first: S.firstRoom && S.moved < 1 && !K.seen('rc_c_move'), exitK: P.exitK || 0,
      rollOn: R.flags.roll, rollOff: P.lock || P.stamina < MOVE.roll.cost, rollCd: P.rollCd > 0 ? P.rollCd / (MOVE.roll.sec + MOVE.roll.cooldown) : 0,
      throwOn: R.flags.throw || G.stock.lure > 0, lures: P.lures.length + G.stock.lure, lureCd: P.lureCd > 0 ? P.lureCd / LURE.cooldown : 0,
      cloakShow: (cloakHave() > 0 && R.canCloak()) || cloakBuyable() || P.cloakT > 0, cloaks: cloakHave(), cloakOn: P.cloakT > 0,
    });
    const ksc = K.view.scale || 1;
    hud.knob(ptr.active && ptr.mode === 'fixed' && !S.bot, (ptr.x - ptr.ox) * ksc, (ptr.y - ptr.oy) * ksc, P.gear, !!P.lock);
  }

  /* ── 그리기 ── */
  function render(g, mode) {
    g.fillStyle = PAL.night; g.fillRect(0, 0, W, H);
    if (!K) return;
    if (mode === 'title' || mode === 'loading') { drawTitle(g); return; }
    if (mode !== 'play' || !S || !S.R.room) { drawBackdrop(g, 0.55); return; }
    drawBackdrop(g, 0);
    const R = S.R, sim = R.sim, room = R.room, P = sim.P;
    const gl = useStage();
    if (!gl) ensureBg(room);
    const dyn = ART.ready ? dynItems(sim, room, P) : null;
    g.save();
    if (S.shake > 0) g.translate((Math.random() - 0.5) * 8 * S.shake, (Math.random() - 0.5) * 8 * S.shake);
    /* 방 그림자 + 바탕 */
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(cam.ox + 6, cam.oy + 10, ROOM.W * cam.s, ROOM.H * cam.s);
    g.drawImage(gl ? stage.frame({ room, sim, s: cam.s, dpr: K.view.dpr || 1, t: S.t, items: dyn ? dyn.items : [], ghosts: dyn ? dyn.ghosts : [] }) : bg.cv, cam.ox, cam.oy, ROOM.W * cam.s, ROOM.H * cam.s);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    g.beginPath(); g.rect(0, 0, ROOM.W, ROOM.H); g.clip();
    /* 스프라이트를 누가 그렸나: GL 무대(빛) · 2D(빛 없음) · 없음(예전 코드 그림) */
    S.spr = gl && stage.items ? 'gl' : dyn ? '2d' : '';
    S.dyn2d = S.spr === '2d' ? sortItems([...bg.props, ...dyn.items]) : null; S.ghost2d = S.spr === '2d' ? dyn.ghosts : null;
    drawWorld(g, R, sim, room, P);
    g.restore();
    g.restore();
    drawScreenFx(g, R, sim, P);
  }

  /* 밤 무대 준비(처음 한 번) — ?gl=0 이면 끔 · WebGL2 가 없으면 예전 2D */
  function useStage() {
    if (!stage) {
      const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams('');
      stage = createStage({ off: q.get('gl') === '0', quality: q.get('q') || 'auto' });
      if (stage.ok && q.has('perfhook')) window.__demo = { perfHook: { R: stage.R, render: () => stage.redraw() }, stage };
    }
    return stage.ok;
  }

  function drawBackdrop(g, dim) {
    /* 방 둘레: 집 벽(어두운 결) */
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0d1119'); gr.addColorStop(1, '#090b11'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.018)'; for (let y = 0; y < H; y += 14) g.fillRect(0, y, W, 1);
    if (dim) { g.fillStyle = `rgba(0,0,0,${dim})`; g.fillRect(0, 0, W, H); }
  }

  function drawWorld(g, R, sim, room, P) {
    const t = S.t;
    /* 센서등 빛 */
    for (const z of sim.sensors) {
      if ((z.state === 'on' || z.state === 'warn') && !(stage && stage.ok)) {   /* GL 이면 센서등이 진짜 빛 */
        const k = z.state === 'on' ? Math.min(1, (3.5 - z.t) * 4 + 0.3) : (Math.sin(t * 40) > 0 ? 0.25 : 0.05);
        const L = z.z.lamp, gr = g.createRadialGradient(L.x, L.y, 20, L.x, L.y, Math.max(z.z.w, z.z.h) * 0.75);
        gr.addColorStop(0, `rgba(255,236,190,${0.42 * k})`); gr.addColorStop(1, 'rgba(255,236,190,0)');
        g.fillStyle = gr; g.fillRect(z.z.x - 60, z.z.y - 60, z.z.w + 120, z.z.h + 120);
      }
      const L = z.z.lamp; g.beginPath(); g.arc(L.x, L.y, 16, 0, TAU); g.fillStyle = z.state === 'on' ? '#fff3cf' : '#3a3f4a'; g.fill(); g.strokeStyle = 'rgba(242,178,76,.5)'; g.lineWidth = 3; g.stroke();
    }
    /* 숨은 칸 강조 */
    if (P.inCover) for (const h of room.hide) if (inRect(P.x, P.y, h, PLAYER.coverPad)) {
      rr(g, h.x + 4, h.y + 4, h.w - 8, h.h - 8, 16); g.lineWidth = P.hidden ? 6 : 4; g.strokeStyle = P.hidden ? 'rgba(110,231,183,.95)' : `rgba(110,231,183,${0.45 + Math.min(1, P.still / PLAYER.hideStillSec) * 0.4})`; g.stroke();
      if (P.hidden) { g.fillStyle = 'rgba(110,231,183,.10)'; g.fill(); }
    }
    /* 시선(그림 = 판정: 가림막에서 끊긴 다각형) */
    for (const e of sim.owners) {
      const fov = rad(OWNER.fovDeg), range = OWNER.range * (sim.lit ? SEE.litRangeMul : 1);
      if (e.state === 'warn' || (e.state === 'turn' && e.t > OWNER.turnSec * 0.5)) cone(g, e.x, e.y, e.to, fov, range, room.occ, 'ghost');
      cone(g, e.x, e.y, e.ang, fov, range, room.occ, e.gauge > SEE.suspicious ? 'hot' : 'on');
    }
    for (const e of sim.cats) if (e.state === 'look') cone(g, e.x, e.y, e.ang, rad(CAT.fovDeg), CAT.range * (sim.lit ? SEE.litRangeMul : 1), room.occ, 'on');
    else if (e.state === 'meow') cone(g, e.x, e.y, e.base - rad(CAT.lookSweepDeg / 2), rad(CAT.fovDeg), CAT.range, room.occ, 'ghost');
    for (const e of sim.robots) {
      g.beginPath(); g.moveTo(e.x, e.y); g.arc(e.x, e.y, ROBOT.detect, e.ang - rad(ROBOT.coneDeg / 2), e.ang + rad(ROBOT.coneDeg / 2)); g.closePath();
      g.fillStyle = e.state === 'chase' ? 'rgba(255,107,107,.18)' : 'rgba(255,107,107,.08)'; g.fill(); g.strokeStyle = 'rgba(255,107,107,.35)'; g.lineWidth = 2; g.stroke();
      if (e.state === 'patrol') { g.save(); g.setLineDash([6, 14]); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 3; g.beginPath(); e.b.path.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.stroke(); g.restore(); }
    }
    /* 유인 소리 */
    for (const n of sim.noises) { const k = 1 - n.t / n.max; g.beginPath(); g.arc(n.x, n.y, n.r * Math.min(1, k * 3), 0, TAU); g.strokeStyle = `rgba(242,178,76,${0.5 * (1 - k)})`; g.lineWidth = 5; g.stroke(); }
    /* 창문 안내(자루가 있으면 반짝) */
    const w = room.window, pulse = 0.5 + Math.sin(t * 4) * 0.5;
    if (P.sack.length || P.exitK > 0) { g.fillStyle = `rgba(150,190,240,${0.10 + pulse * 0.12})`; rr(g, w.x, w.y - 30, w.w, w.h + 30, 18); g.fill(); g.font = '800 34px sans-serif'; g.textAlign = 'center'; const tw = g.measureText('창문 ↓').width + 36; g.fillStyle = 'rgba(11,14,21,.82)'; rr(g, w.x + w.w / 2 - tw / 2, w.y - 44, tw, 50, 25); g.fill(); g.strokeStyle = `rgba(150,190,240,${0.45 + pulse * 0.4})`; g.lineWidth = 2; g.stroke(); g.fillStyle = '#eef4ff'; g.fillText('창문 ↓', w.x + w.w / 2, w.y - 7); }   /* 어두운 알약 위 흰 글자 — 달빛 바닥 위에서도 대비 4.5:1 이상 */
    /* 야식 · 유인 물건 */
    const spr = S.spr;
    if (!spr) {
    for (const l of room.loot) if (!l.taken) { const f = { ...(foodById(l.id) || {}), kind: l.kind, id: l.id }; g.save(); g.translate(l.x, l.y + Math.sin(t * 3 + l.x) * 3); drawFood(g, f, l.kind === 'snack' ? 50 : 58); g.restore(); }
    for (const u of room.lures) if (!u.taken) { g.save(); g.translate(u.x, u.y); g.globalAlpha = u.wait > 0 ? 0.5 : 1; drawLure(g, u.k, 42); g.restore(); }
    }
    /* 야식 빛 고리(얻을 것 = 호박색 · 스프라이트 아래 바닥에) */
    if (spr) for (const l of room.loot) if (!l.taken) { const r = l.kind === 'snack' ? 34 : l.kind === 'legend' ? 60 : 46, gg = g.createRadialGradient(l.x, l.y, 4, l.x, l.y, r * 1.6); gg.addColorStop(0, `rgba(242,178,76,${l.kind === 'snack' ? 0.22 : 0.4})`); gg.addColorStop(1, 'rgba(242,178,76,0)'); g.fillStyle = gg; g.beginPath(); g.arc(l.x, l.y, r * 1.6, 0, TAU); g.fill(); }
    for (const l of room.loot) if (!l.taken && l.kind === 'legend') sparkle(g, l.x, l.y - (spr ? 30 : 0), t);
    /* 적 */
    if (!spr) {
    for (const e of sim.robots) sheets.robot.put(g, 'go', (S.t * 1.6) % 1, e.x, e.y, e.ang, 1);
    for (const e of sim.cats) { const pose = catPose(e); sheets.cat.put(g, pose, (S.t * (pose === 'run' ? 2.4 : 0.5)) % 1, e.x, e.y, e.state === 'doze' ? e.base : e.ang, 1); }
    for (const e of sim.owners) { const pose = ownerPose(e); sheets.owner.put(g, pose, pose === 'walk' ? (e.walkT * 1.4) % 1 : (S.t * 0.4) % 1, e.x, e.y, e.ang, 1); }
    } else if (spr === '2d') drawItems2D(g, S.dyn2d);
    for (const e of sim.robots) { const lx = e.x + Math.cos(e.ang) * 18, ly = e.y + Math.sin(e.ang) * 18 - (spr ? 30 : 0); g.beginPath(); g.arc(lx, ly, 6, 0, TAU); g.fillStyle = e.state === 'chase' ? '#ff5a5a' : e.state === 'stay' ? '#f2b24c' : '#6ee7b7'; g.fill(); }
    for (const e of sim.cats) { if (e.state === 'meow') bubble(g, e.x, e.y - (spr ? 110 : 60), '야옹'); if (e.state === 'doze') zzz(g, e.x + 20, e.y - (spr ? 70 : 30), t); }
    for (const e of sim.owners) if (ownerPose(e) === 'sit' && e.o.pose !== 'stand') phoneGlow(g, e);
    for (const e of [...sim.owners, ...sim.cats, ...sim.robots]) marks(g, e);
    /* 던지는 중인 물건 */
    if (!spr) for (const f of sim.flying) { g.beginPath(); g.ellipse(f.x, f.y + 8, 14, 7, 0, 0, TAU); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill(); g.save(); g.translate(f.x, f.y - f.h); g.rotate(S.t * 14); drawLure(g, f.k, 38); g.restore(); }
    else for (const f of sim.flying) { g.beginPath(); g.ellipse(f.x, f.y + 8, 14, 7, 0, 0, TAU); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill(); }
    /* 쏟아진 자루 · 효과 */
    for (const p of S.parts) { if (p.ring) { const k = 1 - p.life / 0.8; g.beginPath(); g.arc(p.x, p.y, p.ring * k, 0, TAU); g.strokeStyle = `rgba(242,178,76,${0.6 * (1 - k)})`; g.lineWidth = 6; g.stroke(); continue; } g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.size, 0, TAU); g.fill(); g.globalAlpha = 1; }
    /* 소리 고리(내 발소리) */
    drawNoise(g, sim, P);
    /* 너구리 */
    drawRaccoon(g, sim, P);
    /* 조준 */
    if (S.aim) { const tg = aimTarget(); g.save(); g.setLineDash([12, 12]); g.strokeStyle = 'rgba(242,178,76,.8)'; g.lineWidth = 5; g.beginPath(); g.moveTo(P.x, P.y); g.lineTo(tg.x, tg.y); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(tg.x, tg.y, LURE.can.radius, 0, TAU); g.strokeStyle = 'rgba(242,178,76,.35)'; g.lineWidth = 4; g.stroke(); g.beginPath(); g.arc(tg.x, tg.y, 18, 0, TAU); g.fillStyle = 'rgba(242,178,76,.8)'; g.fill(); g.restore(); }
    /* 떠오르는 글 */
    g.textAlign = 'center';
    for (const f of S.floats) { g.globalAlpha = Math.min(1, f.life * 2); g.font = `800 ${f.big ? 44 : 34}px sans-serif`; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(f.text, f.x, f.y); g.fillStyle = f.col; g.fillText(f.text, f.x, f.y); g.globalAlpha = 1; }
  }

  function drawNoise(g, sim, P) {
    const n = sim.noise;
    let heard = false;
    for (const e of [...sim.owners, ...sim.robots, ...sim.cats]) { const mul = e.kind === 'owner' ? HEAR.owner : e.kind === 'robot' ? HEAR.robot : (sim.inCreak ? HEAR.catCreak : HEAR.cat); if (n > 0 && Math.hypot(e.x - P.x, e.y - P.y) < n * mul) heard = true; }
    if (n > 0) {
      g.beginPath(); g.arc(P.x, P.y, n, 0, TAU);
      const col = heard ? '255,150,70' : P.gear === 'crawl' ? '110,231,183' : P.gear === 'sprint' ? '255,190,120' : '240,240,250';
      g.fillStyle = `rgba(${col},${heard ? 0.12 : 0.05})`; g.fill();
      g.strokeStyle = `rgba(${col},${heard ? 0.85 : 0.5})`; g.lineWidth = heard ? 5 : 3.5; g.stroke();
      /* 걸음마다 퍼지는 물결 */
      const k = (P.walkPhase * 0.8) % 1; g.beginPath(); g.arc(P.x, P.y, n * (0.55 + k * 0.45), 0, TAU); g.strokeStyle = `rgba(${col},${0.25 * (1 - k)})`; g.lineWidth = 3; g.stroke();
    } else if (!P.hidden) {
      g.save(); g.setLineDash([4, 10]); g.beginPath(); g.arc(P.x, P.y, NOISE.base.crawl * NOISE.surface[sim.surface] + NOISE.perItem * P.sack.length, 0, TAU); g.strokeStyle = 'rgba(240,240,250,.18)'; g.lineWidth = 3; g.stroke(); g.restore();
    }
  }
  function drawRaccoon(g, sim, P) {
    const caught = S.phase === 'caught';
    const moving = P.speed > 12;
    const pose = caught ? 'caught' : P.hidden ? 'hide' : P.rollT > 0 ? 'roll' : P.pick > 0 ? 'pick' : !moving ? 'idle' : P.gear === 'sprint' ? 'run' : P.gear === 'walk' ? 'walk' : 'crawl';
    const k = pose === 'idle' || pose === 'hide' || pose === 'caught' ? (S.t * 0.45) % 1 : pose === 'roll' ? (S.t * 3) % 1 : pose === 'pick' ? 1 - P.pick / 0.25 : (P.walkPhase * 0.55) % 1;
    let alpha = 1;
    if (P.cloakT > 0) alpha = 0.32 + Math.sin(S.t * 18) * 0.08;
    else if (P.iframes > 0) alpha = Math.sin(S.t * 30) > 0 ? 0.45 : 0.9;
    if (P.exitK > 0) { g.beginPath(); g.arc(P.x, P.y, 56, -Math.PI / 2, -Math.PI / 2 + TAU * P.exitK); g.strokeStyle = 'rgba(160,200,255,.9)'; g.lineWidth = 7; g.stroke(); }
    if (S.spr) { if (S.spr === '2d' && S.ghost2d) drawItems2D(g, S.ghost2d); drawRaccoonMarks(g, P); return; }
    sheets.rac.put(g, pose, k, P.x, P.y, P.face, 1, alpha, Math.cos(P.face) < -0.2 && pose !== 'roll');
    /* 그림자 속이면 몸이 어두워짐(밤 무대의 빛 몫 · 숨으면 더) — 그림만, 판정은 sim 그대로 */
    if (stage && stage.ok && !caught) {
      if (!racDark) racDark = darkSheet(sheets.rac);
      const lum = stage.lumAt(P.x, P.y), d = Math.min(0.7, Math.max(0, 0.58 - lum * 0.35) + (P.hidden ? 0.18 : 0));
      S.racLum = lum; if (d > 0.02) racDark.put(g, pose, k, P.x, P.y, P.face, 1, alpha * d, Math.cos(P.face) < -0.2 && pose !== 'roll');
    }
    if (pose !== 'roll' && pose !== 'hide' && P.sack.length) {
      g.save(); g.globalAlpha *= alpha; g.translate(P.x - Math.cos(P.face) * 18, P.y - Math.sin(P.face) * 18); drawSack(g, P.sack.length, look, 1, moving ? Math.sin(P.walkPhase * 4) * 0.05 : 0); g.restore();
    }
    drawRaccoonMarks(g, P);
  }
  function drawRaccoonMarks(g, P) {
    if (P.cloakT > 0) { g.beginPath(); g.arc(P.x, P.y, 50, 0, TAU); g.strokeStyle = `rgba(170,210,255,${0.35 + Math.sin(S.t * 10) * 0.15})`; g.lineWidth = 3; g.stroke(); }
    /* 숨 고르기(잠김) */
    if (P.lock) { g.fillStyle = 'rgba(200,210,230,.8)'; g.font = '700 26px sans-serif'; g.textAlign = 'center'; g.fillText('헉헉', P.x, P.y - (S.spr ? 84 : 54)); }
  }
  /* ── v0.2 스프라이트 목록(움직이는 것) — 정지 가구는 roomProps(방마다 한 번) ── */
  function catPose(e) { return e.state === 'doze' ? 'doze' : e.state === 'pounce' || e.state === 'home' ? 'run' : e.state === 'sniff' ? 'sniff' : 'sit'; }
  function ownerPose(e) { return e.state === 'go' || e.state === 'back' ? 'walk' : e.state === 'look' ? 'look' : e.o.pose === 'stand' ? 'stand' : 'sit'; }
  function racPose(P) {
    const caught = S.phase === 'caught', moving = P.speed > 12;
    const pose = caught ? 'caught' : P.hidden ? 'hide' : P.rollT > 0 ? 'roll' : P.pick > 0 ? 'pick' : !moving ? 'idle' : P.gear === 'sprint' ? 'run' : P.gear === 'walk' ? 'walk' : 'crawl';
    const k = pose === 'caught' ? Math.min(1, S.caughtT / 0.6) : pose === 'idle' || pose === 'hide' ? (S.t * 0.45) % 1 : pose === 'roll' ? (S.t * 3) % 1 : pose === 'pick' ? 1 - P.pick / 0.25 : (P.walkPhase * 0.55) % 1;
    let alpha = 1;
    if (P.cloakT > 0) alpha = 0.32 + Math.sin(S.t * 18) * 0.08;
    else if (P.iframes > 0) alpha = Math.sin(S.t * 30) > 0 ? 0.45 : 0.9;
    return { pose, k, alpha, moving };
  }
  const ghostOf = (it) => it && { ...it, alpha: it.alpha * 0.3, emissive: 0.5, top: true };
  function dynItems(sim, room, P) {
    const t = S.t, items = [], ghosts = [];
    for (const l of room.loot) if (!l.taken) items.push(foodItem(l.id, l.kind, l.x, l.y, t));
    for (const u of room.lures) if (!u.taken) items.push(lureItem(u.k, u.x, u.y, u.wait > 0 ? 0.5 : 1));
    for (const f of sim.flying) items.push(lureItem(f.k, f.x, f.y, 1, f.h || 0));
    for (const e of sim.robots) items.push(robotItem(e, t));
    for (const e of sim.cats) { const it = catItem(e, catPose(e), t); items.push(it); ghosts.push(ghostOf(it)); }
    for (const e of sim.owners) { const it = ownerItem(e, ownerPose(e), t); items.push(it); ghosts.push(ghostOf(it)); }
    const rs = racPose(P), lookId = lookIdOf(look);
    const rac = raccoonItems(P, { ...rs, t, lookId, dark: P.hidden ? 0.35 : 0 });
    if (rs.pose !== 'roll' && rs.pose !== 'hide') rac.push(sackItem(P, P.sack.length, lookId, rs.alpha, t, rs.moving));
    items.push(...rac);
    if (rs.pose !== 'hide') for (const it of rac) ghosts.push(it && { ...ghostOf(it), alpha: it.alpha * 0.42 });
    return { items: items.filter(Boolean), ghosts: ghosts.filter(Boolean) };
  }
  function lookIdOf(L) { for (const [k, v] of Object.entries(LOOKS)) if (v === L) return k; return 'burlap'; }
  /** 시야 부채꼴 — 판정(seeDist)과 같은 가림으로 만든 정확한 다각형(gamekit sense.visionPolygon · 그림 = 판정, tools/sense_check.mjs 가 검사) */
  function cone(g, x, y, ang, fov, range, occ, kind) {
    const P = visionPolygon(x, y, ang, fov, range, occ, { bounds: { x: 0, y: 0, w: ROOM.W, h: ROOM.H } });
    g.beginPath(); g.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]); g.closePath();
    if (kind === 'ghost') { g.save(); g.setLineDash([10, 10]); g.fillStyle = 'rgba(255,107,107,.05)'; g.fill(); g.strokeStyle = 'rgba(255,140,140,.32)'; g.lineWidth = 3; g.stroke(); g.restore(); return; }
    const gr = g.createRadialGradient(x, y, 10, x, y, range);
    const a0 = kind === 'hot' ? 0.36 : 0.22;
    gr.addColorStop(0, `rgba(255,${kind === 'hot' ? 90 : 120},${kind === 'hot' ? 90 : 110},${a0})`); gr.addColorStop(1, 'rgba(255,107,107,.04)');
    g.fillStyle = gr; g.fill(); g.strokeStyle = `rgba(255,120,120,${kind === 'hot' ? 0.8 : 0.45})`; g.lineWidth = 3; g.stroke();
  }
  function marks(g, e) {
    /* 머리 위: v0.2 서 있는 그림은 키만큼 더 위(집주인 서기 ≈ 160u · 앉기 ≈ 100u · 고양이 · 로봇은 낮음) */
    const tall = !S.spr ? 66 : e.kind === 'owner' ? (ownerPose(e) === 'sit' ? 118 : 182) : e.kind === 'cat' ? 92 : 78;
    const hx = e.x, hy = e.y - tall;
    if (e.gauge > 0.02) {
      g.beginPath(); g.arc(hx, hy, 22, 0, TAU); g.fillStyle = 'rgba(10,12,18,.75)'; g.fill();
      g.beginPath(); g.arc(hx, hy, 22, -Math.PI / 2, -Math.PI / 2 + TAU * e.gauge); g.strokeStyle = e.gauge > 0.7 ? '#ff5a5a' : e.gauge > SEE.suspicious ? '#ff9a5a' : '#f2c55c'; g.lineWidth = 7; g.stroke();
    }
    const caught = S.phase === 'caught' && S.R.sim.caught && e.gauge >= 1;
    const q = caught ? '!' : e.gauge > SEE.suspicious || e.q > 0 ? '?' : e.lure > 0 && e.kind !== 'robot' ? '♪' : '';
    if (q) { g.font = `900 ${caught ? 52 : 38}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(q, hx, hy + 1); g.fillStyle = caught ? '#ff5a5a' : q === '♪' ? '#f2b24c' : '#fff1c4'; g.fillText(q, hx, hy + 1); g.textBaseline = 'alphabetic'; }
  }
  function phoneGlow(g, e) { const x = e.x + Math.cos(e.ang) * 36, y = e.y + Math.sin(e.ang) * 36; const gr = g.createRadialGradient(x, y, 2, x, y, 70); gr.addColorStop(0, 'rgba(150,200,255,.30)'); gr.addColorStop(1, 'rgba(150,200,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 70, 0, TAU); g.fill(); }
  function bubble(g, x, y, text) { g.font = '800 28px sans-serif'; const w = g.measureText(text).width + 28; rr(g, x - w / 2, y - 24, w, 44, 18); g.fillStyle = 'rgba(243,241,236,.95)'; g.fill(); g.fillStyle = '#1a1614'; g.textAlign = 'center'; g.fillText(text, x, y + 8); }
  function zzz(g, x, y, t) { g.font = '700 24px sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 2; i++) { const k = (t * 0.5 + i * 0.5) % 1; g.fillStyle = `rgba(200,210,230,${0.6 * (1 - k)})`; g.fillText('z', x + k * 20, y - k * 40); } }
  function sparkle(g, x, y, t) { for (let i = 0; i < 4; i++) { const a = t * 1.5 + i * 1.57, r = 40 + Math.sin(t * 3 + i) * 8; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; g.fillStyle = 'rgba(255,230,140,.9)'; g.beginPath(); g.moveTo(px, py - 8); g.lineTo(px + 3, py); g.lineTo(px, py + 8); g.lineTo(px - 3, py); g.fill(); } }

  function drawScreenFx(g, R, sim, P) {
    /* 화면 가장자리 붉게(게이지 최댓값) */
    const gm = sim.gaugeMax;
    if (gm > 0.05) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7); gr.addColorStop(0, 'rgba(255,60,60,0)'); gr.addColorStop(1, `rgba(255,60,60,${gm * 0.45})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    if (S.flash > 0.75) { g.fillStyle = 'rgba(255,60,60,.35)'; g.fillRect(0, 0, W, H); }
    /* 방 이름 띠 */
    if (S.banner > 0 && S.phase === 'play') {
      const a = Math.min(1, S.banner * 2); g.globalAlpha = a;
      const y = cam.oy + 22; rr(g, W / 2 - 130, y, 260, 58, 16); g.fillStyle = 'rgba(11,14,21,.82)'; g.fill();
      g.textAlign = 'center'; g.fillStyle = '#f3f1ec'; g.font = '800 19px system-ui, sans-serif'; g.fillText(`${R.room.name} ${R.i + 1}/3`, W / 2, y + 25);
      g.fillStyle = '#9aa0ab'; g.font = '600 13px system-ui, sans-serif'; g.fillText(R.room.sub, W / 2, y + 45); g.globalAlpha = 1;
    }
    /* 방 탈출 카드 */
    if (S.phase === 'card' && S.card) {
      const c = S.card, k = Math.min(1, (1.5 - S.cardT) * 5), y = H * 0.36;
      g.globalAlpha = k; g.fillStyle = 'rgba(6,8,12,.55)'; g.fillRect(0, 0, W, H);
      rr(g, 30, y - 70, W - 60, c.got.length ? 168 : 140, 22); g.fillStyle = 'rgba(23,26,33,.95)'; g.fill(); g.strokeStyle = 'rgba(242,178,76,.5)'; g.lineWidth = 1.5; g.stroke();
      g.textAlign = 'center'; g.fillStyle = '#f2b24c'; g.font = '900 30px system-ui, sans-serif'; g.fillText(`${c.name} 탈출!`, W / 2, y - 24);
      g.fillStyle = '#f3f1ec'; g.font = '750 18px system-ui, sans-serif'; g.fillText(`${c.n}개 · ×${c.mul.toFixed(2)} · +${c.pts}`, W / 2, y + 12);
      g.fillStyle = '#9aa0ab'; g.font = '600 14px system-ui, sans-serif'; g.fillText(c.clean ? '안 들키고 나왔어요 · +10' : '자루를 지켜 냈어요', W / 2, y + 40);
      if (c.got.length) { g.fillStyle = '#f2c55c'; g.font = '750 14px system-ui, sans-serif'; g.fillText('★ 도전 달성 · ' + c.got.join(' · '), W / 2, y + 72); }
      g.globalAlpha = 1;
    }
    /* 스틱 */
    if (ptr.active && ptr.mode === 'float' && !S.bot) {
      const R0 = VIEW.stickR / (K.view.scale || 1), P0 = sim.P, col = P0.lock ? '160,165,175' : P0.gear === 'crawl' ? '110,231,183' : P0.gear === 'sprint' ? '255,170,90' : '240,240,250';
      g.beginPath(); g.arc(ptr.ox, ptr.oy, R0, 0, TAU); g.fillStyle = 'rgba(10,12,18,.32)'; g.fill(); g.strokeStyle = `rgba(${col},.55)`; g.lineWidth = 2.5; g.stroke();
      for (const m of [MOVE.crawlMax, MOVE.walkMax]) { g.beginPath(); g.arc(ptr.ox, ptr.oy, R0 * m, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5; g.stroke(); }
      const dx = ptr.x - ptr.ox, dy = ptr.y - ptr.oy, L = Math.hypot(dx, dy), m = Math.min(L, R0), kx = L > 0 ? ptr.ox + dx / L * m : ptr.ox, ky = L > 0 ? ptr.oy + dy / L * m : ptr.oy;
      g.beginPath(); g.arc(kx, ky, 22, 0, TAU); g.fillStyle = `rgba(${col},.85)`; g.fill();
      g.fillStyle = 'rgba(10,12,18,.8)'; g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(P0.gear === 'crawl' ? '살살' : P0.gear === 'walk' ? '걷기' : P0.gear === 'sprint' ? '달리기' : '', kx, ky + 4);
    }
  }

  /* ── 타이틀 배경: 거실 한 장 + 창문 앞 너구리 ── */
  function drawTitle(g) {
    const room = ROOMS[0];
    const s = Math.max(W / ROOM.W, H / ROOM.H) * 1.02, px = s * (K.view.dpr || 1);
    if (!titleBg || Math.abs(titleBg.px - px) > 0.01) {
      const cv = bakeRoom({ ...room, surface: room.surface, floors: room.floors || [] }, px, { sprites: ART.ready });
      if (ART.ready) { const tg = cv.getContext('2d'); tg.save(); tg.scale(px, px); drawItems2D(tg, sortItems(roomProps(room))); tg.fillStyle = 'rgba(8,10,22,.38)'; tg.fillRect(0, 0, ROOM.W, ROOM.H); tg.restore(); }
      titleBg = { px, cv };
    }
    const ox = (W - ROOM.W * s) / 2, oy = H - ROOM.H * s;
    g.drawImage(titleBg.cv, ox, oy, ROOM.W * s, ROOM.H * s);
    g.save(); g.translate(ox, oy); g.scale(s, s);
    /* 집주인은 TV 쪽을 봄(시선은 옅게) · 너구리는 마루 띠를 살금살금 */
    const e = room.owners[0], a = rad(-90) + Math.sin(titleT * 0.35) * 0.35;
    cone(g, e.x, e.y, a, rad(OWNER.fovDeg), OWNER.range, room.occ, 'ghost');
    const oi = ART.ready && ownerItem({ x: e.x, y: e.y, ang: a }, 'sit', titleT);
    if (oi) drawItems2D(g, [oi]); else sheets.owner.put(g, 'sit', (titleT * 0.4) % 1, e.x, e.y, a, 1);
    phoneGlow(g, { x: e.x, y: e.y, ang: a });
    for (const [x, y, id] of [[660, 1060, 'chicken'], [250, 1120, 'tangerine'], [130, 1380, 'chips']]) { const f = FOOD_LIST.find((q) => q.id === id); g.save(); g.translate(x, y + Math.sin(titleT * 2 + x) * 4); drawFood(g, f, 64); g.restore(); }
    const ph = (titleT * 0.12) % 1, rx = 260 + ph * 360, ry = 1050 + Math.sin(ph * TAU) * 30;
    g.beginPath(); g.arc(rx, ry, 70, 0, TAU); g.strokeStyle = 'rgba(110,231,183,.55)'; g.lineWidth = 4; g.stroke();
    g.fillStyle = 'rgba(110,231,183,.06)'; g.fill();
    const fa = Math.atan2(Math.cos(ph * TAU) * 30 * TAU, 360);
    if (ART.ready) { const P0 = { x: rx, y: ry, face: fa }, lid = lookIdOf(look); g.save(); g.translate(rx, ry); g.scale(1.3, 1.3); g.translate(-rx, -ry); drawItems2D(g, [...raccoonItems(P0, { pose: 'crawl', k: (titleT * 0.9) % 1, t: titleT, lookId: lid }), sackItem(P0, 3, lid, 1, titleT, true)].filter(Boolean)); g.restore(); }
    else { sheets.rac.put(g, 'crawl', (titleT * 0.9) % 1, rx, ry, fa, 1.4); g.save(); g.translate(rx - 22, ry); drawSack(g, 3, look, 1.3, 0); g.restore(); }
    g.restore();
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(11,14,21,.9)'); gr.addColorStop(0.3, 'rgba(11,14,21,.78)'); gr.addColorStop(0.47, 'rgba(11,14,21,.74)'); gr.addColorStop(0.6, 'rgba(11,14,21,.1)'); gr.addColorStop(0.72, 'rgba(11,14,21,.35)'); gr.addColorStop(1, 'rgba(11,14,21,.92)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }

  /* ── 봇 훅 ── */
  const bot = {
    stuckSec: 22,
    actions: () => (S && S.phase === 'play' ? ['hint', 'hint', 'rand', 'stop', 'roll', 'throw'] : ['wait']),
    act(a) {
      if (!S || S.phase !== 'play') return;
      S.bot = true;
      if (a === 'hint') { const o = S.planner.decide(S.R, 0.1) || {}; S.botInp = { sx: o.sx || 0, sy: o.sy || 0, roll: !!o.roll, throwAt: o.throwAt || null }; }
      else if (a === 'rand') { const ang = Math.random() * TAU, m = 0.2 + Math.random() * 0.8; S.botInp = { sx: Math.cos(ang) * m, sy: Math.sin(ang) * m }; }
      else if (a === 'stop') S.botInp = { sx: 0, sy: 0 };
      else if (a === 'roll') { S.botInp.roll = true; }
      else if (a === 'throw') { if (S.R.sim.P.lures.length) S.botInp.throwAt = 'tap'; }
    },
    read: () => { if (!S) return { progress: 0, score: 0 }; const P = S.R.sim ? S.R.sim.P : null; return { progress: S.phase !== 'play' ? S.phase + S.t.toFixed(1) : `${S.R.i}:${P ? P.sack.length : 0}:${P ? Math.floor(P.x / 70) + ',' + Math.floor(P.y / 70) : ''}:${S.R.catches}`, score: stats().score }; },
    hint: () => 'hint',
    snapshot: () => S && { i: S.R.i, phase: S.phase, sack: S.R.sim.P.sack.length, catches: S.R.catches, rooms: S.R.rooms.length, t: Math.round(S.R.t), flash: S.flash, parts: S.parts.length },
  };

  return {
    hud: { left: [{ id: 'room', icon: 'home', value: '거실 1/3' }, { id: 'score', icon: 'star', value: 0, big: true }], right: [] },
    init(k) {
      K = k; W = K.view.W; H = K.view.H; layoutCam();
      sheets = { rac: bakeRaccoon(look), owner: bakeOwner(), cat: bakeCat(), robot: bakeRobot() }; racDark = null;
      loadArt().then((ok) => { titleBg = null; bg = null; if (!ok) console.warn('[raccoon] 그림 리소스 없음 → 코드 그림', ART.err); });
      snd = createSfx(K);
      ptr = createPointer(K, { canStart: (x, y) => { const sc = K.view.scale || 1; return y > VIEW.hudH / sc && y < H - VIEW.barH / sc; }, onKey });
      hud = createHud(K, { onRoll: () => S && S.phase === 'play' && doRoll(), onThrowStart: throwStart, onThrowMove: throwMove, onThrowEnd: throwEnd, onCloak: () => S && S.phase === 'play' && doCloak() });
      ptr.attachStick(hud.el, (e) => hud.stickZone(e), () => hud.stickCenter());
      hud.setLefty(!!SG().lefty);
      addLeftySetting();
      /* 타이틀에 '도감' 단추 */
      K.on('screen', (name) => {
        if (name !== 'title') return;
        setTimeout(() => {
          const box = K.stage.querySelector('.gk-screen[data-screen="title"]:not(.gk-leave) .gk-cta');
          if (!box || box.querySelector('[data-a="dex"]')) return;
          const G = SG(), n = Object.keys(G.dex).length;
          const b = K.ui.button({ label: `야식 도감 ${n}/${FOOD_LIST.length}`, icon: 'star', kind: 'quiet', a: 'dex', onClick: () => openDex(K, G) });
          box.append(b);
        }, 0);
      });
      K.on('pause', (on) => { if (on) { ptr.clear(); if (S) S.aim = null; } });
    },
    resize(v) { W = v.W; H = v.H; layoutCam(); bg = null; },
    start(run, k) {
      K = k; S = newState(run);
      const el = K.stage.querySelector('.gk-screen[data-screen="play"]:not(.gk-leave)');
      if (el) hud.mount(el);
      K.hud.set('score', 0);
      enterRoom();
      if (run.gift && run.gift.cloak) K.ui.toast('응원 선물 · 망토 1개를 챙겼어요(칩을 누르면 3초)', { kind: 'good', ms: 2600 });
      if (!K.seen('rc_c_move')) setTimeout(() => { if (S && S.phase === 'play' && S.moved < 0.6) showCoach('move', { el: hud.stick, text: `${SG().lefty ? '오른쪽' : '왼쪽'} 아래 스틱을 밀어요`, gesture: 'swipe-right' }); }, 500);
      hudTick();
    },
    update,
    idle(dt) { titleT += dt; },
    render,
    input() { /* 입력은 pointer.js 가 직접 받음(kit 입력은 누름 · 키 누름만이라) */ },
    revive,
    stats,
    result,
    equip(slot, id) { look = LOOKS[id] || LOOKS.burlap; if (sheets) sheets.rac = bakeRaccoon(look); },
    perf: () => ({ sprites: S && S.R.sim ? 1 + S.R.sim.owners.length + S.R.sim.cats.length + S.R.sim.robots.length + S.R.room.loot.length + S.parts.length : 0 }),
    bot,
    /* 시험 · 사진용(tools/shots.mjs · input_e2e.mjs) — 게임 흐름에서는 부르지 않음 */
    _dbg: () => S,
    _test: {
      /** 판을 정한 방들로 다시(사진 장면) */
      rooms(ids, seed = 11) { if (!S) return false; S.R = createRun({ seed, only: ids, roll: true, throw: true, dexSeen: SG().dex }); S.phase = 'play'; S.banner = 0; enterRoom(); S.banner = 0; return true; },
      dex: () => openDex(K, SG()),
    },
  };
}

/** 꾸미기 미리보기(상점 카드) */
const previewCache = {};
export function previewLook(cv, item) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height;
  const L = LOOKS[item.id] || LOOKS.burlap;
  if (ART.ready) {   /* v0.2: 생성 그림 정면 + 꾸미기 빛깔 */
    const gr = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.6); gr.addColorStop(0, '#2a2836'); gr.addColorStop(1, '#0d1018'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const P0 = { x: 0, y: 0, face: Math.PI / 2 }, its = raccoonItems(P0, { pose: 'idle', k: 0, t: 0, lookId: item.id }); const sk = sackItem(P0, 5, item.id, 1, 0, false);
    const k = Math.min(h / 120, w / 110); g.save(); g.translate(w / 2, h * 0.82); g.scale(k, k);
    for (const it of its) drawTinted2D(g, it); if (sk) drawTinted2D(g, sk);
    g.restore(); return;
  }
  const sh = previewCache[item.id] || (previewCache[item.id] = bakeRaccoon(L));
  const gr = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.6); gr.addColorStop(0, '#2a2836'); gr.addColorStop(1, '#0d1018'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const k = Math.min(1.25, h / 210, w / 150); g.save(); g.translate(w / 2, h * 0.53); g.scale(k, k);   /* 꼬리까지 칸 안에 */
  sh.put(g, 'idle', 0.2, 0, 0, -Math.PI / 2, 1);
  g.translate(0, 22); drawSack(g, 5, L, 1, 0);
  g.restore();
}
