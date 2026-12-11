/* 자석 크레인 — 판 그림 · 조작 · 손맛 (③ 제작 · 승인 시안 art/mockup_390x844.png 와 나란히)
   규칙 · 물리는 sim.js(봇과 같은 함수) · 판 정의 · 항만 성장은 levels.js · 여기는 그림 · 조작 · 소리 · 이펙트 · kit 연결만
   그림: Blender 로 구운 배경 한 장(assets/bg.jpg) + 움직이는 조각(화물 · 트롤리 · 자석 머리 · 실는 곳 · 항만 층) — art/bake_game.py
   조작: 왼손 ◀ ▶ (누르는 동안 가속) · 오른손 자석(눌러 잡고 떼면 낙하) · N/S(자석 블록을 들었을 때 당김/밂)
         키보드 ← → · 스페이스(누르고 떼기) · N/S 키
   성장(upgrade.md): 누적 하역 실적(kit xp) → 항만 Lv(배경에 층이 늘어남 · 실는 곳 · 부품이 열림) · 의뢰 · 꾸미기(트롤리 도색)
   판 안 지름길(bm_review.md A안): 안정화(잡기 전) · 균형 잡기 — 원어데이 안에서만 보임 · 훈련 1~3 은 안 팖 · 광고 자리별 하루 상한 */
import { WY, SIM, PHYS, PREC, precOf, pinOk, CARGO, TOWER, MAG, BASES, PARTS, newState, step, summary, predict, towerMetrics, targetX, btnAcc, leanOf, itemAvail, useItem } from './sim.js?v=147da908d0';
import { TRAINING, JOBS, PORT, portOf, nextPort, baseOpen, partOpen, orderMet, xpOf, byKey, withRare } from './levels.js?v=147da908d0';
import { createPilot } from './controller.js?v=147da908d0';
import { dailyDef, seoulDay, markAttempt, DAILY_N } from './daily.js?v=147da908d0';
import * as heavyLanding from '../lib/gamekit/fx/pixelfx/src/fx/impacts/heavy-landing.js?v=147da908d0';
import * as iceShatter from '../lib/gamekit/fx/pixelfx/src/fx/ice/ice-shatter.js?v=147da908d0';
import * as barrelBoom from '../lib/gamekit/fx/pixelfx/src/fx/explosions/barrel-explosion.js?v=147da908d0';
import * as zapHit from '../lib/gamekit/fx/pixelfx/src/fx/lightning/zap-hit.js?v=147da908d0';
import * as collectBurst from '../lib/gamekit/fx/pixelfx/src/fx/pickups/collect-burst.js?v=147da908d0';
import * as powerStar from '../lib/gamekit/fx/pixelfx/src/fx/pickups/power-star.js?v=147da908d0';
import { PAL } from '../lib/gamekit/fx/pixelfx/src/core/index.js?v=147da908d0';

/* 화물 색(다음 화물 줄 · 그림이 없을 때) — 구운 그림의 몸통 색 */
const QCOL = { S: '#7088A6', M: '#D9473F', G: '#7FE0EE', D: '#EE8E2B', L: '#767D88', X: '#8FA3B8' };
const GREEN = '#2FBF6E', YELLOW = '#F2B630', RED = '#E5484D';
const PANEL = 176;
const FONT = '-apple-system, "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
const Q = new URLSearchParams(location.search);
const NUDGE_ON = Q.get('nudge') === '1';
const SLOW = +Q.get('slow') || 1;
const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPR_NAMES = ['bg', 'cargo_S', 'cargo_MN', 'cargo_MS', 'cargo_G', 'cargo_D', 'cargo_L', 'cargo_X', 'trolley', 'trolley_red', 'trolley_teal', 'trolley_white', 'mag_on', 'mag_off',
  'base_pad', 'truck', 'flatcar', 'ship_deck', 'port_yard', 'port_shed', 'port_ship', 'port_light'];
const BASE_NAME = { truck: '트럭 짐칸', train: '화차', deck: '배 갑판', mover: '움직이는 트럭' };
const PART_LABEL = { mag: '자석', cable: '케이블', motor: '모터' };
const PART_DESC = {
  'mag.std': '기본', 'mag.strong': '유리 · 납을 덜 놓침 · 자석 장 넓음 — 대신 흔들림이 오래 감', 'mag.light': '빨리 따라감 — 대신 유리 · 납을 잘 놓침',
  'cable.std': '기본', 'cable.short': '낮은 탑에서 덜 흔들림 — 대신 높이 매달려 떨어짐이 셈',
  'motor.std': '기본', 'motor.fast': '빠름 — 대신 급정지에 크게 출렁임', 'motor.fine': '출렁임이 작음 — 대신 느려서 바람 · 움직이는 트럭이 버거움',
};
/* 판 안 지름길 — 원어데이 상품 sku(gold.js SHOP.magnet 등록은 운영 · ?oadtest=1 은 main.js testPrices) */
const ITEM_UI = {
  stab: { name: '안정화', sku: 'stabilize', ad: 'stab', desc: '이 화물 동안 흔들림이 빨리 잦아들어요. 잡기 전에만 써요.' },
  bal: { name: '균형 잡기', sku: 'balance', ad: null, desc: '6초 동안 기운 탑을 세워 줘요.' },
};
const AD_CAP = { cont: 2, stab: 2, dbl: 1 };   /* 광고 자리별 하루 상한(합 5 = 원어데이 게임당 하루 보상형 광고) */

/* 조작 단추 자리(화면 논리 px) — 시안의 판(아래 176px): ◀ ▶ 100×112 · 자석 지름 136 · N/S 칩 · 지름길 칩(위 오른쪽 하늘) */
const btnAt = (W, H) => ({
  left: { x: 64, y: H - 86, w: 100, h: 112 },
  right: { x: 172, y: H - 86, w: 100, h: 112 },
  mag: { x: W - 84, y: H - 84, r: 68 },
  polN: { x: W - 118, y: H - 164, w: 32, h: 22 },
  polS: { x: W - 82, y: H - 164, w: 32, h: 22 },
  stab: { x: W - 66, y: 118, w: 108, h: 40 },   /* 하늘(HUD 아래) — 실는 곳 · 탑을 가리지 않게 */
  bal: { x: W - 66 - 116, y: 118, w: 108, h: 40 },
});

export function createPlay() {
  let K = null, W = 390, H = 844, S = null, sc = W / 1080, oy = 0, BTN = btnAt(390, 844), banner = null, DEF = TRAINING[0];
  /* 판 맞춤: 부두 윗면(1700u)이 조작 판 바로 위에 오게 — 레일 위 하늘은 HUD 아래로 */
  const fit = () => { sc = W / 1080; oy = (H - PANEL) - 1700 * sc; BTN = btnAt(W, H); };
  const ptr = new Map();   /* pointerId → 'left' | 'right' | 'mag' */
  const keys = { left: false, right: false, mag: false };
  const IMG = {}; let META = {}, g0 = null;
  let acc = 0, lastMv = 0, mvT = 0, botAuto = false, pilot = null, snaps = [], floaters = [], shake = 0, flash = 0, tint = 0, endT = -1, freeze = 0, lastHold = false;
  let squash = 0, debris = [], ring = null, coachShown = false, itemOpen = false, xp0 = 0;
  let hitstop = 0, punch = null, stamp = null, pinReady = false, readyT = 0;   /* 정밀 손맛: 짧은 멈춤 · 화면 당김 · 큰 도장 · 초록 신호 */
  const clouds = [], streaks = [];
  let motor = null, windSnd = null, magHum = null;

  const gsave = () => K.save.data.game || (K.save.data.game = {});
  const xpNow = () => K.save.data.xp || 0;
  const today = () => new Date().toISOString().slice(0, 10);
  function adBook() { const g = gsave(); if (!g.ad || g.ad.day !== today()) g.ad = { day: today(), cont: 0, stab: 0, dbl: 0 }; return g.ad; }
  const capLeft = (k) => Math.max(0, AD_CAP[k] - (adBook()[k] || 0));
  const adLeft = (k) => Math.min(capLeft(k), K.oad.adLeft ? K.oad.adLeft() : 0);
  const shopOn = () => !!(K && K.oad && K.oad.ok) && !DEF.free;   /* 원어데이 밖 · 훈련 1~3 은 지름길 단추 자체가 없음 */
  const saveNow = () => { if (K.save.save) K.save.save(); };

  const hitBtn = (p) => {
    const m = BTN.mag; if (Math.hypot(p.x - m.x, p.y - m.y) <= m.r + 10) return 'mag';
    for (const k of ['polN', 'polS']) { const b = BTN[k]; if (Math.abs(p.x - b.x) <= b.w / 2 + 6 && Math.abs(p.y - b.y) <= b.h / 2 + 10) return k; }
    for (const k of ['left', 'right']) { const b = BTN[k]; if (Math.abs(p.x - b.x) <= b.w / 2 + 4 && Math.abs(p.y - b.y) <= b.h / 2 + 8) return k; }
    if (shopOn()) for (const k of ['stab', 'bal']) { const b = BTN[k]; if (Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.y - b.y) <= b.h / 2 + 4) return 'item:' + k; }
    return null;
  };
  const playing = () => K && K.mode === 'play' && !K.paused && !K.hold && S && !S.over;
  const held = (k) => keys[k] || [...ptr.values()].includes(k);
  const toScr = (x, y) => ({ x: x * sc, y: y * sc + oy });

  function setPol(p) {
    if (!S) return;
    if (!(S.cargo && S.cargo.field) || S.phase !== 'CARRY') {
      K.ui.toast('N · S 는 자석 블록(빨강)을 들었을 때 탑의 자석 블록을 당기거나 밀어요', { ms: 2200 });
      return;
    }
    if (S.polarity !== p) { S.polarity = p; K.feel.sfx(p > 0 ? 'toggleOn' : 'toggleOff', { volume: 0.5 }); K.feel.vibe(6); }
  }

  /* 판 안 지름길 — 광고(자리별 하루 상한 · 남은 수 표시) 또는 골드. 창이 떠 있는 동안 판은 멈춤 */
  function openItem(k) {
    const U = ITEM_UI[k];
    if (!itemAvail(S, k)) { K.ui.toast(k === 'stab' ? '안정화는 화물을 잡기 전에만 쓸 수 있어요' : '기운 탑이 있을 때 써요', { ms: 1800 }); return; }
    const offer = K.platform.offer ? K.platform.offer(U.sku) : null;
    const nAd = U.ad ? adLeft(U.ad) : 0;
    const acts = [];
    if (nAd > 0) acts.push({ label: `광고 보고 쓰기 · 오늘 ${nAd}번 남음`, icon: 'play', a: 'item_ad_' + k, onClick: async () => {
      const r = await K.oad.rewarded('magnet_' + k);
      if (r && r.ok) { adBook()[U.ad]++; saveNow(); apply(k, 'ad'); } else K.ui.toast('광고를 불러오지 못했어요', { ms: 1600 });
    } });
    if (offer) acts.push({ label: offer.label, icon: 'coin', iconCls: 'gk-coin', kind: 'gold', bm: true, gold: offer.gold, a: 'item_gold_' + k, onClick: async () => {
      const r = await K.platform.spend(U.sku);
      if (r && r.ok) apply(k, 'gold'); else if (r && r.reason !== 'cancel') K.ui.toast('골드를 쓰지 못했어요', { ms: 1600 });
    } });
    if (!acts.length) { K.ui.toast('오늘은 더 쓸 수 없어요', { ms: 1600 }); return; }
    itemOpen = true;
    K.ui.modal({ title: U.name, body: U.desc, actions: acts, onClose: () => { itemOpen = false; } });
  }
  function apply(k, via) {
    if (useItem(S, k)) {
      K.feel.sfx(k === 'stab' ? 'powerup' : 'shieldOn', { volume: 0.5 }); K.feel.vibe(12);
      K.oad.track('item_use', { item: k, via });
      floaters.push({ x: 540, y: 700, t: 0, text: k === 'stab' ? '흔들림 잡는 중' : '탑을 세우는 중', col: '#1C6FA8', big: 0 });
    }
  }

  function attach() {
    const cv = K.canvas;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => {
      if (!playing() || itemOpen) return;
      const p = K.toLogical(e.clientX, e.clientY), b = hitBtn(p);
      if (!b) return;
      if (b === 'polN' || b === 'polS') { setPol(b === 'polN' ? 1 : -1); return; }
      if (b.startsWith('item:')) { openItem(b.slice(5)); return; }
      ptr.set(e.pointerId, b);
      try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 없어도 됨 */ }
      if (b !== 'mag') K.feel.sfx('clickSoft', { volume: 0.3 });
    });
    cv.addEventListener('pointermove', (e) => {
      if (ptr.get(e.pointerId) !== 'mag') return;
      /* 자석 단추에서 손가락이 미끄러져 나가면 놓은 것으로 (명세 3.5) */
      const p = K.toLogical(e.clientX, e.clientY);
      if (Math.hypot(p.x - BTN.mag.x, p.y - BTN.mag.y) > BTN.mag.r + 18) ptr.delete(e.pointerId);
    });
    const up = (e) => ptr.delete(e.pointerId);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
    const key = (down) => (e) => {
      if (K.mode !== 'play') return;
      if (e.key === 'ArrowLeft') keys.left = down;
      else if (e.key === 'ArrowRight') keys.right = down;
      else if (e.key === ' ' || e.code === 'Space') { keys.mag = down; e.preventDefault(); }
      else if (down && (e.key === 'n' || e.key === 'N')) setPol(1);
      else if (down && (e.key === 's' || e.key === 'S')) setPol(-1);
    };
    addEventListener('keydown', key(true)); addEventListener('keyup', key(false));
    addEventListener('blur', () => { keys.left = keys.right = keys.mag = false; ptr.clear(); });
  }

  /* ── 판 고르기 · 항만 · 정비 — kit 타이틀의 시작 단추 위에 끼워 넣음 ── */
  function curDef() {
    const qs = parseInt(Q.get('stage') || '', 10);
    if (qs >= 1 && qs <= TRAINING.length) return TRAINING[qs - 1];
    if (Q.get('job')) return byKey(Q.get('job'));
    if (Q.get('daily')) return dailyDef(Q.get('daily') === '1' ? seoulDay() : Q.get('daily'));
    const g = gsave();
    if (g.sel === 'daily') return dailyDef();
    let d = byKey(typeof g.sel === 'string' ? g.sel : 't' + ((g.sel ?? g.next ?? 0) + 1));
    if (!baseOpen(d.base, xpNow())) d = TRAINING[0];
    return d;
  }
  function parts() {
    const g = gsave(), p = g.parts || {}, out = {};
    for (const slot of Object.keys(PARTS)) { const id = p[slot] || 'std'; out[slot] = partOpen(slot, id, xpNow()) ? id : 'std'; }
    return out;
  }
  const prevSeoul = (day) => seoulDay(Date.parse(day + 'T00:00:00+09:00') - 3600e3);
  const defTitle = (d) => d.mode === 'job' ? `${BASE_NAME[d.base]} · ${d.name}` : d.mode === 'daily' ? `오늘의 하역 · ${+d.day.slice(5, 7)}월 ${+d.day.slice(8)}일` : `${d.id}. ${d.name}`;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  function picker() {
    const cta = document.querySelector('.gk-title .gk-cta');
    if (!cta || cta.querySelector('.mc-stages')) return;
    const g = gsave(), d = curDef(), stars = g.stars || {}, stamps = g.stamps || {}, xp = xpNow();
    const tab = g.tab || (d.mode === 'job' ? 'job' : d.mode === 'daily' || stars.t3 ? 'today' : 'train');
    const box = el('div', 'mc-stages');
    const redraw = () => { box.remove(); picker(); };
    /* 항만 Lv + 다음까지 */
    const pt = portOf(xp), nx = nextPort(xp);
    const port = el('div', 'mc-port');
    const meter = el('div', 'mc-meter'); const mi = el('i'); meter.append(mi);
    mi.style.width = nx ? Math.round(100 * (xp - pt.xp) / (nx.xp - pt.xp)) + '%' : '100%';
    port.append(el('b', null, `항만 Lv${pt.lv} · ${pt.name}`), meter,
      el('span', null, (nx ? `하역 실적 ${xp} / ${nx.xp} — 다음: ${nx.opens.map((b) => BASE_NAME[b]).join(' · ')}` : `하역 실적 ${xp} · 항만 완성`) + (g.rare ? ` · 특대 ${g.rare}개` : '')));
    /* 탭 */
    const tabs = el('div', 'mc-tabs');
    for (const [k, label] of [['today', '오늘의 하역'], ['train', '훈련'], ['job', '일감']]) {
      const b = el('button', 'mc-tab' + (tab === k ? ' on' : ''), label); b.type = 'button'; b.dataset.a = 'tab_' + k;
      b.addEventListener('click', () => { g.tab = k; if (k === 'today') g.sel = 'daily'; else if (g.sel === 'daily') g.sel = k === 'job' ? (JOBS.find((j) => baseOpen(j.base, xp)) || TRAINING[0]).key : TRAINING[0].key; saveNow(); K.feel.sfx('tap'); redraw(); });
      tabs.append(b);
    }
    /* 고른 판 */
    const head = el('div', 'mc-st-head');
    head.append(el('b', null, defTitle(d)), el('span', null, d.teach));
    if (d.order) head.append(el('em', stamps[d.key] ? 'done' : '', `의뢰 · ${d.order.text}${stamps[d.key] ? ' ✓' : ' (실적 +15)'}`));
    const row = el('div', 'mc-st-row' + (tab === 'job' ? ' jobs' : ''));
    const pick = (def) => { g.sel = def.key; saveNow(); K.feel.sfx('tap'); redraw(); };
    if (tab === 'today') {
      /* 오늘의 하역 — 날짜 · 출근 일수 · 오늘 최고 · 화물 9개 미리보기 */
      const dr = g.dr || {}, today = seoulDay(), tb = dr.todayDay === today ? dr.todayBest : 0;
      const card = el('div', 'mc-daily');
      const qs = el('div', 'mc-dq');
      for (const c of d.cargos || []) { const t = typeof c === 'string' ? c : c.t; const i = el('i'); i.style.background = QCOL[t]; if (t === 'X') i.style.width = '20px'; qs.append(i); }
      const streak = dr.last === today || dr.last === prevSeoul(today) ? dr.streak || 0 : 0;
      card.append(
        el('b', null, `오늘의 화물 ${DAILY_N}개 · ${d.wind ? '바람 있음' : '바람 없음'} · 자정에 바뀜`),
        qs,
        el('span', null, `연속 출근 ${streak}일 · 오늘 최고 ${tb ? tb.toLocaleString() : '—'}${dr.cleared === today ? ' · 완주 ✓' : ''}`));
      row.className = 'mc-st-row daily'; row.append(card);
    } else if (tab === 'train') {
      TRAINING.forEach((s2) => {
        const b = el('button', 'mc-st' + (s2.key === d.key ? ' on' : '')); b.type = 'button'; b.dataset.a = 'stage' + s2.id;
        b.setAttribute('aria-label', `${s2.id}단계 ${s2.name}`);
        const n = stars[s2.key] || stars[s2.id] || 0;
        b.append(el('i', null, s2.id), el('s', null, '★'.repeat(n) + '☆'.repeat(3 - n)));
        b.addEventListener('click', () => pick(s2)); row.append(b);
      });
    } else {
      for (const base of ['truck', 'train', 'deck', 'mover']) {
        const open = baseOpen(base, xp), lv = PORT.find((q) => q.opens.includes(base)).lv;
        row.append(el('div', 'mc-jlab' + (open ? '' : ' lock'), BASE_NAME[base]));
        if (!open) { row.append(el('div', 'mc-jlock', `🔒 항만 Lv${lv}에 열림 · 실적 ${PORT.find((q) => q.lv === lv).xp}`)); continue; }
        JOBS.filter((j) => j.base === base).forEach((j, i) => {
          const b = el('button', 'mc-st' + (j.key === d.key ? ' on' : '')); b.type = 'button'; b.dataset.a = 'job_' + j.key;
          b.setAttribute('aria-label', `${BASE_NAME[base]} ${i + 1} ${j.name}`);
          const n = stars[j.key] || 0;
          b.append(el('i', null, i + 1), el('s', null, (stamps[j.key] ? '✓' : '') + '★'.repeat(n) + '☆'.repeat(3 - n)));
          b.addEventListener('click', () => pick(j)); row.append(b);
        });
      }
    }
    /* 정비 — 칸마다 눌러서 바꿈(열린 것만) */
    const pr = parts();
    const gar = el('div', 'mc-parts');
    gar.append(el('b', null, '정비'));
    for (const slot of Object.keys(PARTS)) {
      const ids = Object.keys(PARTS[slot]).filter((id) => partOpen(slot, id, xp));
      const b = el('button', 'mc-part' + (pr[slot] !== 'std' ? ' on' : '')); b.type = 'button'; b.dataset.a = 'part_' + slot;
      b.append(el('small', null, PART_LABEL[slot]), el('span', null, PARTS[slot][pr[slot]].name.replace(/^표준 .*/, '표준') + (ids.length > 1 ? ' ▸' : '')));
      b.addEventListener('click', () => {
        if (ids.length < 2) { const q = PORT.find((x) => x.parts.some((p) => p.startsWith(slot + '.'))); K.ui.toast(`${PART_LABEL[slot]} 부품은 항만 Lv${q ? q.lv : 5}에서 열려요`, { ms: 1800 }); return; }
        const nid = ids[(ids.indexOf(pr[slot]) + 1) % ids.length];
        g.parts = { ...pr, [slot]: nid }; saveNow(); K.feel.sfx('tap');
        K.ui.toast(`${PARTS[slot][nid].name} — ${PART_DESC[slot + '.' + nid]}`, { ms: 2600 }); redraw();
      });
      gar.append(b);
    }
    box.append(port, tabs, head, row, gar);
    cta.prepend(box);
  }
  function css() {
    if (document.getElementById('mc-css')) return;
    const st = document.createElement('style'); st.id = 'mc-css';
    st.textContent = `.mc-stages{display:flex;flex-direction:column;gap:7px;margin-bottom:4px}
.mc-port{background:var(--gk-surface);border-radius:14px;padding:8px 12px;display:grid;grid-template-columns:auto 1fr;gap:3px 10px;align-items:center;box-shadow:0 4px 12px rgba(20,40,70,.12)}
.mc-port b{font-size:13px}.mc-port span{grid-column:1/3;font-size:11px;color:var(--gk-dim)}
.mc-meter{height:7px;border-radius:4px;background:rgba(20,40,70,.10);overflow:hidden}.mc-meter i{display:block;height:100%;background:#2FBF6E;border-radius:4px}
.mc-tabs{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:6px}
.mc-tab{appearance:none;border:0;border-radius:11px;background:var(--gk-surface);color:var(--gk-text);font:inherit;font-weight:800;font-size:14px;min-height:44px;cursor:pointer}
.mc-tab.on{background:#1B2430;color:#fff}
.mc-st-head{background:var(--gk-surface);border-radius:14px;padding:9px 13px;display:flex;flex-direction:column;gap:2px;box-shadow:0 4px 12px rgba(20,40,70,.12)}
.mc-st-head b{font-size:15px;letter-spacing:-.3px}.mc-st-head span{font-size:12px;color:var(--gk-dim);line-height:1.35}
.mc-st-head em{font-style:normal;font-size:12px;font-weight:700;color:#B5541C}.mc-st-head em.done{color:#1F9D5A}
.mc-st-row{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
.mc-st-row.jobs{grid-template-columns:70px repeat(4,1fr);row-gap:5px;align-items:center}
.mc-jlab{font-size:11px;font-weight:800;color:var(--gk-text);line-height:1.15}.mc-jlab.lock{color:var(--gk-dim);font-weight:600}
.mc-st{appearance:none;border:0;border-radius:11px;background:var(--gk-surface);color:var(--gk-text);padding:6px 0 4px;display:flex;flex-direction:column;align-items:center;gap:1px;font:inherit;min-height:44px;cursor:pointer;box-shadow:0 2px 8px rgba(20,40,70,.10)}
.mc-st i{font-style:normal;font-weight:800;font-size:15px}.mc-st s{text-decoration:none;font-size:8px;color:#E0A21B;letter-spacing:-1px}
.mc-st.on{background:#1C6FA8;color:#fff}.mc-st.on s{color:#FFD76A}
.mc-jlock{grid-column:2/6;min-height:40px;border-radius:11px;background:rgba(255,255,255,.62);border:1.5px dashed rgba(20,40,70,.22);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#3A4656}
.mc-st-row.daily{grid-template-columns:1fr}
.mc-daily{background:var(--gk-surface);border-radius:14px;padding:10px 13px;display:flex;flex-direction:column;gap:6px;box-shadow:0 4px 12px rgba(20,40,70,.12)}
.mc-daily b{font-size:14px}.mc-daily span{font-size:12px;color:#1D6B4C;font-weight:700}
.mc-dq{display:flex;gap:5px}.mc-dq i{display:block;width:16px;height:12px;border-radius:3px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.18)}
.mc-parts{display:grid;grid-template-columns:auto 1fr 1fr 1fr;gap:5px;align-items:center}.mc-parts>b{font-size:12px;padding:0 4px}
.mc-part{appearance:none;border:0;border-radius:10px;background:var(--gk-surface);color:var(--gk-text);font:inherit;min-height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;cursor:pointer}
.mc-part small{font-size:10px;color:var(--gk-dim)}.mc-part span{font-size:12px;font-weight:800}.mc-part.on{box-shadow:inset 0 0 0 2px #1C6FA8}`;
    document.head.append(st);
  }

  /* ── 소리 고리(트롤리 모터 · 바람 · 자석 웅웅) — 효과음 끄기면 아예 안 냄 ── */
  function loops(on) {
    const SFX = K.feel.SFX;
    const ok = on && K.feel.sfxOn && SFX;
    const mk = (name, vol) => { try { return SFX.play(name, { loop: true, volume: vol }); } catch (e) { return null; } };
    if (!ok) { for (const h of [motor, windSnd, magHum]) if (h) try { h.stop(0.15); } catch (e) { /* */ } motor = windSnd = magHum = null; return; }
    if (!motor) motor = mk('engineIdle', 0);
    if (!windSnd && S && S.def.wind) windSnd = mk('windLoop', 0);
    if (!magHum) magHum = mk('forceField', 0);
  }
  function loopLevels() {
    if (!S) return;
    const sp = Math.min(1, Math.abs(S.v) / S.P.vMax);
    try {
      if (motor) { motor.gain(0.03 + sp * 0.22, 0.08); motor.rate(0.75 + sp * 0.6); }
      if (windSnd) windSnd.gain(Math.min(0.16, Math.abs(S.wind) / 900), 0.3);
      const on = S.phase === 'CARRY' && S.grabbed && (held('mag') || botAuto);
      if (magHum) magHum.gain(on ? 0.05 : 0, 0.06);
    } catch (e) { /* */ }
  }

  function newRun(run) {
    DEF = withRare(curDef(), Math.random, Q.get('rare') === '1');   /* ?rare=1 시험: 특대 화물 꼭 넣기 */
    S = newState(DEF, { parts: parts(), giftStab: !!run.gift });
    xp0 = xpNow();
    acc = 0; snaps = []; floaters = []; shake = 0; flash = 0; tint = 0; endT = -1; freeze = 0; lastHold = false;
    squash = 0; debris = []; ring = null; itemOpen = false; hitstop = 0; punch = null; stamp = null; pinReady = false; readyT = 0;
    ptr.clear(); keys.left = keys.right = keys.mag = false; botAuto = false; pilot = createPilot('ref');
    hud();
    if (DEF.mode === 'daily') { const g = gsave(); g.dr = markAttempt(g.dr, DEF.day); saveNow(); }
    banner = { t: 0, title: defTitle(DEF), text: DEF.order ? `의뢰: ${DEF.order.text} · ${DEF.teach}` : DEF.teach };
    if (run.gift) K.ui.toast('응원 선물 · 첫 화물은 흔들림 잡는 장치가 3초 켜져요', { kind: 'good', ms: 2400 });
  }
  function hud() {
    K.hud.set('score', S.score);
    K.hud.set('prec', `${S.precision} · 파손 ${S.breaks + S.explodes}`);
    K.hud.set('cargo', `${Math.min(S.idx + (S.phase === 'SETTLE' || S.over ? 1 : 0), S.queue.length)} / ${S.queue.length}`);
  }

  function input() {
    if (botAuto) return pilot(S);
    const mv = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (mv !== lastMv) { lastMv = mv; mvT = 0; }
    if (mv) mvT += SIM.dt;
    return { acc: mv ? (NUDGE_ON ? btnAcc(mv, mvT, S.P.aMax) : mv * S.P.aMax) : 0, hold: held('mag') };
  }

  /* pixelfx 는 kit 의 이펙트 층(화면 px) — 세계 좌표를 화면으로 바꿔 띄움 */
  const fx = (mod, x, y, o = {}) => { if (CALM) return; const p = toScr(x, y); K.feel.fx(mod, p.x, p.y, o); };

  function onEvents() {
    for (const e of S.events) {
      if (e.k === 'release') {
        K.feel.sfx('shieldOff', { volume: 0.45 }); K.feel.sfx('clickHard', { volume: 0.5 }); K.feel.vibe(10);
      } else if (e.k === 'supply') {
        K.feel.sfx('chainsRattle', { volume: 0.22 });
        if (S.rares[S.idx]) {
          K.feel.sfx('lootRare', { volume: 0.6 }); K.feel.vibe(20);
          stamp = { x: 540, y: 820, t: 0, n: 6, text: '특대 화물!', sub: '점수 2배 · 실적 +20' };
        }
      } else if (e.k === 'land') {
        const c = CARGO[e.type], heavy = e.type === 'L' || e.type === 'X';
        shake = Math.min(1, e.impact / 1400); squash = 0.14;
        K.feel.sfx(heavy ? 'landHeavy' : e.type === 'G' ? 'stoneDrop' : 'metalClang', { volume: heavy ? 0.8 : 0.55, rate: e.type === 'G' ? 1.3 : 1 });
        fx(heavyLanding, e.x, e.y + c.h, { palette: PAL.dust });
        if (e.pin) {
          /* 정밀 — 딱 맞물리는 소리 + 음이 오르는 딩 · 짧은 멈춤(연속일수록 김) · 화면이 살짝 당겨짐 · 큰 도장 · 연속 3/5/8 에 축하 */
          const n = Math.min(e.combo, 8), rate = 1 + (n - 1) * 0.07;
          K.feel.sfx('pieceLock', { volume: 0.7 });
          K.feel.sfx(n >= 3 ? 'comboChain' : 'dingCorrect', { volume: 0.6, rate });
          const mile = e.combo === 3 || e.combo === 5 || e.combo === 8;
          if (mile) K.feel.sfx(e.combo === 8 ? 'highscore' : 'achievement', { volume: 0.55 });
          fx(n >= 3 ? powerStar : collectBurst, e.x, e.y - 10, { palette: n >= 5 ? PAL.gold : PAL.leaf });
          if (mile && n >= 5) fx(powerStar, e.x - 120, e.y - 60, { palette: PAL.gold });
          ring = { x: e.x, y: e.y + c.h / 2, w: c.w, h: c.h, t: 0, n };
          hitstop = CALM ? 0 : 0.055 + 0.012 * Math.min(n, 6);
          punch = CALM ? null : { x: e.x, y: e.y + c.h / 2, t: 0, k: 0.018 + 0.005 * Math.min(n, 6) };
          stamp = { x: e.x, y: e.y - 70, t: 0, n, mile, text: '정밀!', sub: n > 1 ? `연속 ×${e.combo}` : '' };
          K.feel.vibe(n >= 5 ? 32 : n >= 3 ? 24 : 16);
        } else {
          floaters.push({ x: e.x, y: e.y - 30, t: 0, text: Math.abs(e.e) > precOf(S).eMax ? '조금 어긋났어요' : '흔들릴 때 놓았어요', col: '#C98A12', big: 0 });
        }
        floaters.push({ x: e.x + 110, y: e.y, t: 0, text: `+${e.gain}`, col: '#1B2430', big: 0 });
      } else if (e.k === 'break') {
        K.feel.sfx('glassBreak'); flash = CALM ? 0 : 0.5; K.feel.vibe(30);
        fx(iceShatter, e.x, e.y, { palette: PAL.ice });
        floaters.push({ x: e.x, y: e.y - 40, t: 0, text: '쨍 — 너무 세게 닿았어요', col: RED, big: 0 });
      } else if (e.k === 'explode') {
        K.feel.sfx('explosion'); flash = CALM ? 0 : 1; shake = 1; K.feel.vibe(50);
        fx(barrelBoom, e.x, e.y, { palette: PAL.fire });
        for (const b of e.blocks || []) toDebris(b, Math.random() < 0.5 ? -1 : 1, S.stacks[e.stack]);
        floaters.push({ x: e.x, y: e.y - 60, t: 0, text: '펑 — 드럼은 살살!', col: RED, big: 0 });
      } else if (e.k === 'spill') {
        K.feel.sfx('fallWhistle', { volume: 0.4 });
        floaters.push({ x: e.x, y: e.y - 40, t: 0, text: '빗나갔어요 — 다음 걸로', col: RED, big: 0 });
      } else if (e.k === 'over') {
        K.feel.sfx('error', { volume: 0.4 }); K.feel.vibe(15);
        floaters.push({ x: e.x, y: e.y - 40, t: 0, text: '높이 제한을 넘었어요 — 옆 칸에', col: RED, big: 0 });
      } else if (e.k === 'slip') {
        K.feel.sfx('whoosh');
        floaters.push({ x: e.x, y: e.y, t: 0, text: '미끄러졌어요 — 천천히', col: RED, big: 0 });
      } else if (e.k === 'trainGo') {
        K.feel.sfx('chainsRattle', { volume: 0.4, rate: 0.7 }); shake = Math.max(shake, 0.35); K.feel.vibe(20);
        floaters.push({ x: 540, y: 1300, t: 0, text: '덜컹 — 다음 칸', col: '#1B2430', big: 0 });
      } else if (e.k === 'collapse') {
        K.feel.sfx('rockCrumble'); K.feel.sfx('metalClang', { rate: 0.7 }); flash = CALM ? 0 : 0.8; shake = 1; K.feel.vibe(60);
        const st = S.stacks[e.stack];
        if (st) { const lean = leanOf(S, st); for (let i = 1; i < st.tower.length; i++) toDebris(st.tower[i], lean >= 0 ? 1 : -1, st); st.tower.length = 1; }
      } else if (e.k === 'finish') {
        if (e.why === 'done') { K.feel.sfx('levelComplete'); fx(powerStar, 540, 900, { palette: PAL.gold }); }
      }
    }
    S.events.length = 0;
    hud();
  }

  /* 무너짐 · 폭발 조각 — 블록이 돌며 떨어짐(명세 13.4) */
  function toDebris(b, dir, st) {
    const lean = st && S ? leanOf(S, st) : 0, px = st ? st.tower[0].x : WY.baseX;
    const ry = -(b.b + b.h / 2), rx = b.x - px;
    const x = px + rx * Math.cos(lean) - ry * Math.sin(lean), y = WY.plat + rx * Math.sin(lean) + ry * Math.cos(lean);
    debris.push({ type: b.type, x, y, vx: dir * (120 + Math.random() * 260), vy: -120 - Math.random() * 200, a: lean, va: dir * (1.2 + Math.random() * 2.4), t: 0 });
  }

  function stats() { const r = summary(S); return { ...r, sec: Math.round(S.t), key: DEF.key }; }

  /* ── 그림 ── */
  function spr(name, cx, cy) {
    const im = IMG[name], m = META[name];
    if (im && im.complete && im.naturalWidth && m) { g0.drawImage(im, cx - m.w / 2, cy - m.h / 2, m.w, m.h); return true; }
    return false;
  }
  /* 원점(540, 1640) 기준으로 구운 조각을 x 로 옮겨 그림 */
  const sprAt = (name, x, dy = 0) => { const m = META[name]; return m ? spr(name, x + (m.cx - 540), m.cy + dy) : false; };
  const cargoName = (t, pol) => (t === 'M' ? (pol < 0 ? 'cargo_MS' : 'cargo_MN') : 'cargo_' + t);
  function drawCargo(type, x, y, alpha = 1, pol = 1, rare = false) {
    const c = CARGO[type];
    if (rare) {   /* 특대 화물 — 금빛 테두리가 숨 쉬듯 빛남 */
      const t = performance.now() / 1000;
      g0.save(); g0.globalAlpha = alpha * (0.55 + 0.35 * Math.sin(t * 5)); g0.strokeStyle = '#FFC93C'; g0.lineWidth = 10; g0.shadowColor = '#FFB000'; g0.shadowBlur = 24;
      rr(g0, x - c.w / 2 - 6, y - c.h / 2 - 6, c.w + 12, c.h + 12, 10); g0.stroke(); g0.restore();
    }
    g0.globalAlpha = alpha;
    if (!spr(cargoName(type, pol), x, y)) { g0.fillStyle = QCOL[type]; g0.fillRect(x - c.w / 2, y - c.h / 2, c.w, c.h); }
    g0.globalAlpha = 1;
  }

  function sky(g, xp) {
    /* 배경 그림 위쪽 너머(키 큰 화면) — 그림 맨 위 하늘색으로 */
    g.fillStyle = '#3F86CF'; g.fillRect(-20, -1400, 1120, 860);
    if (!spr('bg', 540, 680)) { g.fillStyle = '#9CC8EC'; g.fillRect(0, -560, 1080, 2480); }
    /* 항만 넓히기 — 레벨마다 층이 늘어남 */
    for (const a of portOf(xp).adds) { const m = META['port_' + a]; if (m) spr('port_' + a, m.cx, m.cy); }
    for (const c of clouds) {
      g.globalAlpha = c.a; g.fillStyle = '#FFFFFF';
      for (const [dx, dy, r] of c.puffs) { g.beginPath(); g.ellipse(c.x + dx, c.y + dy, r * 1.6, r, 0, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function pill(g, x, y, w, h, fill) { g.fillStyle = fill; rr(g, x, y, w, h, Math.min(h / 2, 12)); g.fill(); }

  /* 바닥(실는 곳) — 탑보다 먼저 */
  function drawGround(g, s) {
    const B = s.base;
    if (B.kind === 'deck') {
      /* 배를 대는 물(부두 앞을 덮음) — 잔물결 */
      const gr = g.createLinearGradient(0, 1540, 0, 1760); gr.addColorStop(0, '#4A93B5'); gr.addColorStop(1, '#2F6F8F');
      g.fillStyle = gr; g.fillRect(-20, 1545, 1120, 260);
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3;
      for (let i = 0; i < 7; i++) { const x = ((i * 190 + s.t * 30) % 1240) - 80, y = 1590 + (i % 3) * 38; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 8, x + 60, y); g.stroke(); }
    }
    if (B.kind === 'train') { g.fillStyle = '#5A616B'; g.fillRect(-20, 1636, 1120, 6); g.fillStyle = 'rgba(40,30,20,0.35)'; for (let x = 0; x < 1100; x += 40) g.fillRect(x, 1640, 22, 6); }
    const seen = new Set();
    for (const st of s.stacks) {
      if (st.gone) continue;
      const base = st.tower[0]; if (seen.has(base)) continue; seen.add(base);
      const x = base.x;
      if (B.kind === 'pad') { if (!sprAt('base_pad', x)) { g.fillStyle = '#8F8B82'; g.fillRect(x - 110, 1600, 220, 40); } }
      else if (B.kind === 'truck' || B.kind === 'mover') { if (!sprAt('truck', x)) { g.fillStyle = '#5A616B'; g.fillRect(x - B.w / 2, 1600, B.w, 20); } }
      else if (B.kind === 'train') { if (!sprAt('flatcar', x)) { g.fillStyle = '#5A616B'; g.fillRect(x - B.w / 2, 1596, B.w, 20); } }
      else if (B.kind === 'deck') {
        g.save(); g.translate(x, WY.plat); g.rotate(s.psi);
        if (!sprAt('ship_deck', 0, -WY.plat)) { g.fillStyle = '#2F4A66'; g.fillRect(-210, -110, 420, 130); }
        g.restore();
      }
    }
    /* 트럭 높이 제한선 */
    if (B.limit) {
      const bed = s.stacks[0].tower[0], y = WY.plat - (B.h + B.limit);
      g.strokeStyle = 'rgba(229,72,77,0.85)'; g.lineWidth = 4; g.setLineDash([14, 10]);
      g.beginPath(); g.moveTo(bed.x - B.w / 2, y); g.lineTo(bed.x + B.w / 2, y); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(229,72,77,0.92)'; g.font = `800 26px ${FONT}`; g.textAlign = 'right'; g.fillText('높이 제한', bed.x + B.w / 2, y - 10);
    }
  }

  function drawStack(g, s, st, mt) {
    const px = st.tower[0].x, lean = leanOf(s, st);
    g.save(); g.translate(px, WY.plat); g.rotate(lean);
    for (let i = 1; i < st.tower.length; i++) {
      const b = st.tower[i], top = i === st.tower.length - 1;
      const cy = -(b.b + b.h / 2);
      g.fillStyle = 'rgba(20,30,40,0.22)'; g.fillRect(b.x - px - b.w / 2 + 4, cy + b.h / 2 - 3, b.w - 8, 6);
      if (top && squash > 0) {
        const k = 1 - 0.06 * Math.sin(Math.PI * (1 - squash / 0.14));
        g.save(); g.translate(b.x - px, cy + b.h / 2); g.scale(1 + (1 - k) * 0.5, k);
        drawCargo(b.type, 0, -b.h / 2); g.restore();
      } else {
        const jx = b.type === 'M' && b.jit ? (Math.random() - 0.5) * 3 : 0;
        drawCargo(b.type, b.x - px + jx, cy, 1, 1, b.rare);
      }
    }
    /* 관절 여유 막대 — 이음면 오른쪽(초록 → 노랑 → 빨강) */
    for (const j of mt.joints) {
      if (j.i === 0 && s.base.kind !== 'pad') continue;
      const hi = st.tower[j.i + 1], r = Math.max(0, Math.min(1, j.ratio));
      const col = r > 0.55 ? GREEN : r > 0.3 ? YELLOW : RED;
      const hgt = 10 + 28 * r, bx = hi.x - px + hi.w / 2 + 14, by = -j.jh - 6;
      g.fillStyle = 'rgba(255,255,255,0.5)'; rr(g, bx, by - 40, 14, 40, 7); g.fill();
      g.fillStyle = col; rr(g, bx + 2, by - 2 - hgt + 2, 10, hgt - 2, 5); g.fill();
    }
    g.restore();
  }

  function drawCrane(g, s, paint) {
    const carrying = s.phase === 'CARRY' || s.phase === 'SUPPLY';
    const L = carrying ? s.L : Math.max(160, s.L * (s.phase === 'RETURN' ? 0.55 : 0.8));
    const th = carrying ? s.th : 0, asm = PHYS.asm;
    const ex = s.x + L * Math.sin(th), ey = WY.rail + L * Math.cos(th);
    g.strokeStyle = '#2F353D'; g.lineWidth = 4; g.lineCap = 'round';
    for (const o of [-9, 9]) { g.beginPath(); g.moveTo(s.x + o, WY.rail + 30); g.lineTo(ex + o * Math.cos(th), ey - o * Math.sin(th)); g.stroke(); }
    const tn = paint && paint !== 'yellow' ? 'trolley_' + paint : 'trolley';
    if (!spr(tn, s.x, WY.rail + 10) && !spr('trolley', s.x, WY.rail + 10)) { g.fillStyle = '#2B323C'; g.fillRect(s.x - 50, WY.rail - 10, 100, 44); }
    g.save(); g.translate(ex, ey); g.rotate(-th);
    const on = carrying && s.grabbed && (s.demo || held('mag') || botAuto);
    const stab = s.stabT > 0 && carrying;
    if (on || stab) { g.globalAlpha = 0.35 + 0.15 * Math.sin(s.t * 18); g.fillStyle = stab ? '#B6FFCF' : '#9EE8FF'; g.beginPath(); g.ellipse(0, asm, 52, 10, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (!spr(on ? 'mag_on' : 'mag_off', 0, 23)) { g.fillStyle = '#2B323C'; g.fillRect(-42, 10, 84, 36); }
    if (carrying && s.cargo) drawCargo(s.cargo.type, 0, asm + s.cargo.h / 2, 1, s.polarity, s.rares && s.rares[s.idx]);
    g.restore();
    if (s.phase === 'FALL') drawCargo(s.cargo.type, s.fx, s.fy, 1, s.polarity);
  }

  /* 자석 장 — 자석 블록을 들었을 때 범위 원 + 닿는 탑 블록으로 자력선 3가닥 (명세 8.3) */
  function drawField(g, s) {
    for (const st of s.stacks) for (let i = 1; i < st.tower.length; i++) st.tower[i].jit = false;
    if (s.phase !== 'CARRY' || !s.cargo || !s.cargo.field) return;
    const R = MAG.radius * s.P.fieldR;
    const mx = s.x + s.L * Math.sin(s.th), my = WY.rail + s.L * Math.cos(s.th) + PHYS.asm + s.cargo.h / 2;
    const col = s.polarity > 0 ? '217,71,63' : '63,120,214';
    g.strokeStyle = `rgba(${col},0.45)`; g.lineWidth = 4; g.setLineDash([14, 12]);
    g.beginPath(); g.arc(mx, my, R, 0, 7); g.stroke(); g.setLineDash([]);
    if (s.nudge <= 0) return;
    for (const st of s.stacks) for (let i = 1; i < st.tower.length; i++) {
      const b = st.tower[i]; if (b.type !== 'M') continue;
      const lean = leanOf(s, st), px = st.tower[0].x, ry = -(b.b + b.h / 2), rx = b.x - px;
      const bx = px + rx * Math.cos(lean) - ry * Math.sin(lean), by = WY.plat + rx * Math.sin(lean) + ry * Math.cos(lean);
      if (Math.hypot(bx - mx, by - my) > R) continue;
      b.jit = true;
      g.strokeStyle = `rgba(${col},0.75)`; g.lineWidth = 5;
      for (const k of [-1, 0, 1]) {
        const ph = ((s.t * 1.6 + k * 0.33) % 1 + 1) % 1;
        g.globalAlpha = 0.25 + 0.5 * (1 - Math.abs(ph - 0.5) * 2);
        g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo((mx + bx) / 2 + k * 60, (my + by) / 2 - 40, bx, by); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  /* 착지 예측 마커 — 이 게임의 UI 핵심 (명세 13.2 · 시안: 초록 테두리 + 고스트 + 세로 점선 + '정밀' 꼬리표) */
  function drawMarker(g, s) {
    if (s.phase !== 'CARRY' || !s.cargo) return null;
    const p = predict(s), top = p.top, c = s.cargo;
    const pin = pinOk(s, p.e, p.vx, p.thDeg);
    const col = p.over ? RED : pin ? GREEN : Math.abs(p.e) < PREC.eNorm ? YELLOW : RED;
    const gy = top.y - c.h / 2 - 6, tgt = targetX(s);
    g.strokeStyle = 'rgba(30,60,90,0.55)'; g.lineWidth = 4; g.setLineDash([10, 10]);
    g.beginPath(); g.moveTo(tgt, gy - c.h / 2 - 70); g.lineTo(tgt, top.y); g.stroke(); g.setLineDash([]);
    if (s.dxs[s.idx]) { g.fillStyle = 'rgba(30,60,90,0.75)'; g.beginPath(); g.moveTo(tgt, top.y - 4); g.lineTo(tgt - 14, top.y - 24); g.lineTo(tgt + 14, top.y - 24); g.closePath(); g.fill(); }
    g.globalAlpha = 0.18; g.fillStyle = col; rr(g, p.x - c.w / 2, gy - c.h / 2, c.w, c.h, 8); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = col; g.lineWidth = pin ? 7 + 3 * (0.5 + 0.5 * Math.sin(s.t * 14)) : 7; g.setLineDash(p.impact > c.tol || p.over ? [12, 10] : []);
    rr(g, p.x - c.w / 2, gy - c.h / 2, c.w, c.h, 8); g.stroke(); g.setLineDash([]);
    const tag = p.over ? ['높이 넘음', RED, 180] : pin ? ['정밀', GREEN, 120] : p.impact > c.tol ? [c.type === 'D' ? '이대로면 펑' : '이대로면 쨍', RED, 200] : null;
    if (tag) {
      const ty = gy - c.h / 2 - 66;
      pill(g, p.x - tag[2] / 2, ty, tag[2], 52, tag[1]);
      g.fillStyle = '#fff'; g.font = `800 ${pin ? 34 : 30}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tag[0], p.x, ty + 27); g.textBaseline = 'alphabetic';
    }
    return p;
  }

  /* 정밀 도장 — 튀어나왔다 자리 잡음(넘침 1.35 → 1) · 연속일수록 크고 색이 초록 → 금 → 주황 */
  function drawStamp(g, st) {
    const t = st.t, n = st.n, ease = t < 0.16 ? 0.4 + 0.95 * (t / 0.16) : 1.35 - 0.35 * Math.min(1, (t - 0.16) / 0.14);
    const a = t > 0.75 ? Math.max(0, 1 - (t - 0.75) / 0.3) : 1, size = 70 + 9 * Math.min(n, 6), rise = t > 0.45 ? (t - 0.45) * 60 : 0;
    const col = n >= 6 ? '#F07A28' : n >= 3 ? '#E8A916' : GREEN;
    g.save(); g.translate(st.x, st.y - rise); g.scale(ease, ease); g.rotate(-0.06);
    g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = `900 ${size}px ${FONT}`;
    g.lineWidth = 16; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.strokeText(st.text, 0, 0);
    g.fillStyle = col; g.fillText(st.text, 0, 0);
    if (st.sub) {
      g.font = `800 ${34 + 3 * Math.min(n, 6)}px ${FONT}`; g.lineWidth = 10; g.strokeText(st.sub, 0, size * 0.72);
      g.fillStyle = '#1B2430'; g.fillText(st.sub, 0, size * 0.72);
    }
    g.restore(); g.globalAlpha = 1; g.textBaseline = 'alphabetic';
  }

  function render(g, mode) {
    if (!K) return;
    g0 = g;
    g.fillStyle = '#3F86CF'; g.fillRect(0, 0, W, H);
    const s = S && mode !== 'title' && mode !== 'loading' ? S : null;
    const paint = K.equipped ? K.equipped('paint') : 'yellow';
    g.save();
    const sx = !CALM && shake > 0 ? (Math.random() - 0.5) * 10 * shake : 0;
    g.translate(sx, oy); g.scale(sc, sc);
    if (punch) { const k = 1 + punch.k * Math.sin(Math.PI * Math.min(1, punch.t / 0.28)); g.translate(punch.x, punch.y); g.scale(k, k); g.translate(-punch.x, -punch.y); }
    if (!s && 'filter' in g) g.filter = 'blur(3px)';   /* 타이틀: 메뉴 뒤 판은 흐리게(제목 · 일감 표가 크레인과 겹치지 않게) */
    sky(g, xpNow());
    if (!s) {
      /* 타이틀: 시안 장면(탑 4단 + 매달린 자석 블록이 천천히 흔들림) */
      const t = performance.now() / 1000;
      const st = { tower: [{ type: 'F', x: 540, w: 220, h: 40, m: 300, b: 0 }], phi: 0 };
      let b = 40; for (const [ty, x] of [['S', 540], ['L', 548], ['G', 544], ['D', 538]]) { const c = CARGO[ty]; st.tower.push({ type: ty, x, w: c.w, h: c.h, m: c.m, b }); b += c.h; }
      const demo = { stacks: [st], base: BASES.pad, psi: 0, t };
      drawGround(g, demo);
      drawStack(g, demo, st, towerMetrics(st.tower));
      drawCrane(g, { phase: 'CARRY', x: 330, L: 640, th: 0.1 * Math.sin(t * 1.9), t, grabbed: true, demo: true, cargo: CARGO.M, polarity: 1 }, paint);
      g.restore();
      if ('filter' in g) g.filter = 'none';
      const vg = g.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(236,244,250,0.78)'); vg.addColorStop(0.55, 'rgba(236,244,250,0.62)'); vg.addColorStop(1, 'rgba(236,244,250,0.30)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
      return;
    }
    if (s.def.wind) {
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 3;
      for (const k of streaks) { const len = 30 + Math.abs(s.wind) * 1.1; g.globalAlpha = k.a; g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(k.x - Math.sign(s.wind || 1) * len, k.y); g.stroke(); }
      g.globalAlpha = 1;
    }
    drawGround(g, s);
    let warn = false;
    for (const st of s.stacks) {
      if (st.gone) continue;
      const mt = towerMetrics(st.tower);
      if (!s.over && st.tower.length > 1 && Math.abs(leanOf(s, st)) > TOWER.warnRatio * mt.phiC) warn = true;
      drawStack(g, s, st, mt);
    }
    for (const d of debris) { g.save(); g.translate(d.x, d.y); g.rotate(d.a); drawCargo(d.type, 0, 0, Math.max(0, 1 - d.t / 1.6)); g.restore(); }
    drawField(g, s);
    const p = drawMarker(g, s);
    drawCrane(g, s, paint);
    if (ring) {
      const k = ring.t / 0.6, n = ring.n || 1, col = n >= 5 ? '240,182,48' : '47,191,110', grow = 30 + 8 * Math.min(n, 6);
      g.lineWidth = 6 + Math.min(n, 6);
      for (let r = 0; r < Math.min(1 + Math.ceil(n / 2), 4); r++) {
        const kk = (k - r * 0.22) * 1.6;
        if (kk > 0 && kk < 1) { g.strokeStyle = `rgba(${col},${1 - kk})`; rr(g, ring.x - ring.w / 2 - grow * kk, ring.y - ring.h / 2 - grow * kk, ring.w + 2 * grow * kk, ring.h + 2 * grow * kk, 12); g.stroke(); }
      }
    }
    if (stamp) drawStamp(g, stamp);
    g.lineJoin = 'round';
    for (const f of floaters) {
      g.globalAlpha = Math.max(0, 1 - f.t / 1.1); g.font = `800 ${f.big ? 64 : 40}px ${FONT}`; g.textAlign = 'center';
      g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,0.92)';
      g.strokeText(f.text, f.x, f.y - f.t * 70); g.fillStyle = f.col; g.fillText(f.text, f.x, f.y - f.t * 70);
    }
    g.globalAlpha = 1;
    g.restore();
    if (warn) {
      const a = CALM ? 0.25 : 0.18 + 0.16 * Math.sin(s.t * 6.28);
      for (const [x0, x1] of [[0, 44], [W, W - 44]]) {
        const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, `rgba(229,72,77,${a})`); gr.addColorStop(1, 'rgba(229,72,77,0)');
        g.fillStyle = gr; g.fillRect(Math.min(x0, x1), 0, 44, H - PANEL);
      }
    }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 0.45})`; g.fillRect(0, 0, W, H); }
    if (tint > 0) { g.fillStyle = `rgba(40,200,200,${tint * 0.22})`; g.fillRect(0, 0, W, H); }
    overlay(g, s, p);
    items(g, s);
    panel(g, s);
    if (mode !== 'play') { g.fillStyle = 'rgba(236,244,250,0.72)'; g.fillRect(0, 0, W, H); }
  }

  /* HUD 아래 카드들(시안): 정밀 연속 배지 · 다음 화물 · 흔들림 · 갑판 · 바람 · 남은 시간 · 단계 안내 */
  function overlay(g, s, p) {
    const top = 60;
    g.textBaseline = 'middle';
    if (s.combo >= 2) {
      const mult = 1 + PREC.comboStep * Math.min(s.combo, PREC.comboCap);
      const txt = `정밀 연속 ×${s.combo} · 점수 ${+mult.toFixed(2)}배`;
      g.font = `800 13px ${FONT}`; const tw = g.measureText(txt).width + 20;
      pill(g, 12, top, tw, 26, '#1D6B4C'); g.fillStyle = '#EFFFF5'; g.textAlign = 'left'; g.fillText(txt, 22, top + 13.5);
    }
    const nx = s.queue.slice(s.idx + 1, s.idx + 4);
    if (nx.length) {
      const w = 40 + nx.length * 22;
      pill(g, W - 12 - w, top, w, 26, 'rgba(255,255,255,0.86)');
      g.fillStyle = '#5A6778'; g.font = `700 11px ${FONT}`; g.textAlign = 'left'; g.fillText('다음', W - 12 - w + 9, top + 13.5);
      nx.forEach((t, i) => {
        const xx = W - 12 - w + 38 + i * 22;
        if (s.rares[s.idx + 1 + i]) { g.fillStyle = '#FFC93C'; rr(g, xx - 2, top + 6, 24, 15, 3); g.fill(); }
        g.fillStyle = QCOL[t]; rr(g, xx, top + 8, t === 'X' ? 20 : 16, 11, 2); g.fill();
      });
    } else if (!s.over) {
      pill(g, W - 12 - 76, top, 76, 26, 'rgba(255,255,255,0.86)'); g.fillStyle = '#1D6B4C'; g.font = `800 11px ${FONT}`; g.textAlign = 'center'; g.fillText('마지막 화물', W - 12 - 38, top + 13.5);
    }
    const cy = oy + 470 * sc;
    if (p) {
      const deg = Math.abs(p.thDeg), ok = deg <= precOf(s).thMax;
      pill(g, 12, cy, 108, 34, 'rgba(255,255,255,0.88)');
      g.fillStyle = '#3A4656'; g.font = `700 12px ${FONT}`; g.textAlign = 'left'; g.fillText('흔들림', 22, cy + 17.5);
      g.fillStyle = ok ? '#1F9D5A' : deg < 10 ? '#C98A12' : RED; g.font = `800 16px ${FONT}`; g.fillText(`${deg.toFixed(1)}°`, 64, cy + 17.5);
    }
    if (s.base.kind === 'deck') {
      const deg = s.psi * 180 / Math.PI, lvl = Math.abs(deg) < 1;
      pill(g, 12, cy + 40, 108, 30, lvl ? 'rgba(47,191,110,0.92)' : 'rgba(255,255,255,0.88)');
      g.fillStyle = lvl ? '#fff' : '#3A4656'; g.font = `700 12px ${FONT}`; g.textAlign = 'left'; g.fillText(lvl ? '갑판 수평' : `갑판 ${deg > 0 ? '↘' : '↙'} ${Math.abs(deg).toFixed(1)}°`, 22, cy + 55.5);
    }
    if (s.def.wind) {
      const w = s.wind, a = Math.abs(w), lv = a < 35 ? '약함' : a < 75 ? '보통' : '강함';
      const txt = `바람 ${w < 0 ? '←' : '→'} ${lv}`;
      g.font = `700 12px ${FONT}`; const tw = g.measureText(txt).width + 22;
      pill(g, W - 12 - tw, cy, tw, 34, 'rgba(255,255,255,0.88)'); g.fillStyle = a >= 75 ? '#B5541C' : '#3A4656'; g.textAlign = 'left'; g.fillText(txt, W - 12 - tw + 11, cy + 17.5);
    }
    const left = s.def.limitSec - s.t;
    if (left <= 15 && !s.over) {
      const txt = `남은 시간 ${Math.ceil(left)}초`; g.font = `800 13px ${FONT}`; const tw = g.measureText(txt).width + 22;
      pill(g, (W - tw) / 2, cy + 40, tw, 30, 'rgba(229,72,77,0.92)'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(txt, W / 2, cy + 55.5);
    }
    if (banner) {
      const a = Math.min(1, banner.t * 4, (3.4 - banner.t) * 3);
      const by = cy + 78;
      g.globalAlpha = Math.max(0, a); pill(g, 16, by, W - 32, 58, 'rgba(20,30,42,0.86)');
      g.fillStyle = '#FFFFFF'; g.font = `800 15px ${FONT}`; g.textAlign = 'left'; g.fillText(banner.title, 30, by + 20);
      g.fillStyle = '#C9D4E0'; g.font = `600 12px ${FONT}`;
      let tx = banner.text; const cut = tx.length;
      while (g.measureText(tx).width > W - 60 && tx.length > 4) tx = tx.slice(0, -1);
      if (tx.length < cut) tx = tx.slice(0, -1) + '…';
      g.fillText(tx, 30, by + 41); g.globalAlpha = 1;
    }
    g.textBaseline = 'alphabetic';
  }

  /* 판 안 지름길 칩(원어데이 안 · 훈련 4~8 · 일감) — 못 쓰는 때(받을 양 0)는 흐리게 */
  function items(g, s) {
    if (!shopOn() || s.over) return;
    g.textBaseline = 'middle';
    for (const k of ['stab', 'bal']) {
      const b = BTN[k], U = ITEM_UI[k], on = itemAvail(s, k), used = k === 'stab' ? s.stabUsed : s.balUsed;
      const active = (k === 'stab' && s.stabT > 0) || (k === 'bal' && s.balT > 0);
      g.globalAlpha = on || active ? 1 : 0.45;
      pill(g, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, active ? '#1C6FA8' : 'rgba(255,255,255,0.92)');
      g.fillStyle = active ? '#fff' : '#1B2430'; g.font = `800 13px ${FONT}`; g.textAlign = 'center';
      g.fillText(U.name, b.x, b.y - 7);
      const offer = K.platform.offer ? K.platform.offer(U.sku) : null;
      const n = U.ad ? adLeft(U.ad) : 0;
      const sub = used ? '이번 판 씀' : [n > 0 ? `광고 ${n}번` : null, offer ? `골드 ${offer.amount}` : null].filter(Boolean).join(' · ') || '오늘 끝';
      g.font = `700 10px ${FONT}`; g.fillStyle = active ? '#DDF0FF' : '#5A6778'; g.fillText(sub, b.x, b.y + 10);
    }
    g.globalAlpha = 1; g.textBaseline = 'alphabetic';
  }

  /* 조작 판 (화면 좌표 · 시안) */
  function panel(g, s) {
    const y0 = H - PANEL;
    const gr = g.createLinearGradient(0, y0, 0, H); gr.addColorStop(0, 'rgba(28,36,46,0.80)'); gr.addColorStop(1, 'rgba(20,26,34,0.94)');
    g.fillStyle = gr; g.fillRect(0, y0, W, PANEL);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, y0, W, 1);
    g.textBaseline = 'middle';
    let hint = '◀ ▶ 로 옮기고 · 흔들림이 멎으면 자석에서 손을 떼요';
    if (s.phase === 'CARRY' && !s.grabbed && s.waitT > 3) hint = '오른쪽 큰 단추를 눌러 자석을 켜요';
    else if (s.phase === 'CARRY' && s.cargo && s.cargo.field) hint = 'N 당김 · S 밂 — 탑의 자석 블록 가까이에서';
    else if (s.dxs[s.idx]) hint = '▼ 표시된 자리에 놓아야 탑이 균형을 잡아요';
    else if (s.base.kind === 'deck') hint = '흔들림이 멎고 갑판이 수평일 때 놓아요';
    else if (s.base.kind === 'mover') hint = '트럭이 가는 쪽으로 같이 달리며 놓아요';
    else if (s.base.kind === 'train' && s.train.shiftT >= 0) hint = '열차가 움직여요 — 멈추면 놓아요';
    else if (s.base.kind === 'truck') hint = '높이 제한선 아래로 — 두 칸에 나눠 실어요';
    g.fillStyle = '#C9D4E0'; g.font = `600 10.5px ${FONT}`; g.textAlign = 'left'; g.fillText(hint, 16, y0 + 20);
    for (const k of ['left', 'right']) {
      const b = BTN[k], dn = held(k) || (botAuto && ((k === 'right' && s.a > 0) || (k === 'left' && s.a < 0)));
      const yy = dn ? 2 : 0;
      g.fillStyle = dn ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.10)'; rr(g, b.x - b.w / 2, b.y - b.h / 2 + yy, b.w, b.h, 18); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5; g.stroke();
      const d = k === 'left' ? -1 : 1, cy = b.y + yy;
      g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(b.x - d * 7, cy - 16); g.lineTo(b.x + d * 9, cy); g.lineTo(b.x - d * 7, cy + 16); g.stroke();
    }
    const fld = s.phase === 'CARRY' && s.cargo && s.cargo.field;
    for (const [k, pv, txt, col] of [['polN', 1, 'N', '#D9473F'], ['polS', -1, 'S', '#3F78D6']]) {
      const b = BTN[k], on = s.polarity === pv;
      g.globalAlpha = fld ? 1 : 0.55;
      g.fillStyle = on ? col : 'rgba(255,255,255,0.12)'; rr(g, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 7); g.fill();
      g.fillStyle = on ? '#fff' : '#C9D4E0'; g.font = `800 13px ${FONT}`; g.textAlign = 'center'; g.fillText(txt, b.x, b.y + 1);
    }
    g.globalAlpha = 1;
    const m = BTN.mag, carrying = s.phase === 'CARRY';
    const dn = held('mag') || (botAuto && carrying && s.grabbed);
    const r = dn ? m.r - 3 : m.r;
    g.fillStyle = 'rgba(120,210,255,0.28)'; g.beginPath(); g.arc(m.x, m.y, r + 5, 0, 7); g.fill();
    const rg = g.createRadialGradient(m.x, m.y - r * 0.24, 4, m.x, m.y, r);
    if (dn) { rg.addColorStop(0, '#5BC2FF'); rg.addColorStop(1, '#1A6AA6'); } else if (carrying) { rg.addColorStop(0, '#3FA9E8'); rg.addColorStop(0.7, '#1C6FA8'); } else { rg.addColorStop(0, '#56606C'); rg.addColorStop(1, '#3A424C'); }
    g.fillStyle = rg; g.beginPath(); g.arc(m.x, m.y, r, 0, 7); g.fill();
    if (carrying && !s.grabbed) { g.strokeStyle = `rgba(160,230,255,${0.5 + 0.4 * Math.sin(s.t * 6)})`; g.lineWidth = 4; g.beginPath(); g.arc(m.x, m.y, r + 9, 0, 7); g.stroke(); }
    if (carrying && s.grabbed && s.cargoT > SIM.budget - 3.5) {
      const left = Math.max(0, (SIM.budget - s.cargoT) / 3.5);
      g.strokeStyle = YELLOW; g.lineWidth = 5; g.beginPath(); g.arc(m.x, m.y, r + 9, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2); g.stroke();
    }
    const [big, small] = !carrying ? ['자석', '다음 화물 오는 중'] : s.grabbed || dn ? ['떼면 낙하', '누르는 동안 자석 켜짐'] : ['눌러 잡기', '누르고 있다가 떼요'];
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = `800 21px ${FONT}`; g.fillText(big, m.x, m.y - 6);
    g.globalAlpha = 0.85; g.font = `600 11px ${FONT}`; g.fillText(small, m.x, m.y + 18); g.globalAlpha = 1;
    g.textBaseline = 'alphabetic';
  }

  /* 되감기용 사본 — 자리(stacks)를 깊게 복사(트럭 두 칸은 같은 짐칸을 나눠 씀 → 사본에서도 같게) */
  function cloneState(src) {
    const bases = new Map();
    const stacks = src.stacks.map((st) => {
      const b0 = st.tower[0]; if (!bases.has(b0)) bases.set(b0, { ...b0 });
      return { ...st, tower: [bases.get(b0), ...st.tower.slice(1).map((b) => ({ ...b }))] };
    });
    return { ...src, stacks, train: src.train ? { ...src.train } : null, events: [], landings: src.landings.slice(), queue: src.queue.slice(), dxs: src.dxs.slice(), plans: src.plans.slice() };
  }
  function snapshot() { snaps.push(cloneState(S)); if (snaps.length > 20) snaps.shift(); }

  function tickWorld(dt) {
    const wind = S && K.mode === 'play' ? S.wind : 0;
    for (const c of clouds) { c.x += (c.v + wind * 0.08) * dt; if (c.x > 1300) c.x = -260; if (c.x < -300) c.x = 1260; }
    for (const k of streaks) {
      k.x += (wind >= 0 ? 1 : -1) * (260 + Math.abs(wind) * 3) * dt;
      if (k.x > 1200 || k.x < -120) { k.x = k.x > 1200 ? -100 : 1180; k.y = -300 + Math.random() * 560; }
    }
  }

  /* kit 의 이어하기 · 2배 광고를 자리별 하루 상한에 맞춤 — kit 이 남기는 기록(track)으로 광고 쓴 횟수를 셈 */
  function hookAds() {
    const tr = K.oad.track.bind(K.oad);
    K.oad.track = (name, p = {}) => {
      if (name === 'cont_take' && p.via === 'ad') { adBook().cont++; saveNow(); }
      if (name === 'double_take' && p.via === 'ad') { adBook().dbl++; saveNow(); }
      return tr(name, p);
    };
    const base = K.cfg.cont.eligible;
    K.cfg.cont.eligible = (st, best, run) => {
      if (DEF.free) return false;   /* 훈련 1~3 은 이어하기 대신 무료 '다시' */
      if (!(st.delivered >= 4 || st.delivered >= st.total / 2)) return false;
      if (capLeft('cont') <= 0 && !(K.platform.offer && K.platform.offer('continue'))) return false;
      return base ? base(st, best, run) : true;
    };
  }

  return {
    hud: {
      left: [{ id: 'score', value: 0, big: true }, { id: 'prec', label: '정밀', value: '0 · 파손 0', bump: false }],
      right: [{ id: 'cargo', value: '0 / 0' }],
    },
    async init(k) {
      K = k; W = K.view.W; H = K.view.H; fit(); attach(); css();
      if (Q.get('xp') != null && K.save.data) K.save.data.xp = +Q.get('xp') || 0;   /* 시험: ?xp=2000 → 항만 Lv5 */
      hookAds();
      for (let i = 0; i < 5; i++) clouds.push({ x: Math.random() * 1080, y: -420 + i * 120 + Math.random() * 40, v: 6 + Math.random() * 10, a: 0.55 + Math.random() * 0.3, puffs: [[0, 0, 40 + Math.random() * 20], [50, 8, 30], [-46, 10, 28], [20, -18, 30]] });
      for (let i = 0; i < 9; i++) streaks.push({ x: Math.random() * 1080, y: -300 + Math.random() * 560, a: 0.25 + Math.random() * 0.4 });
      try { META = await (await fetch('assets/sprites.json')).json(); } catch (e) { META = {}; }
      let n = 0;
      await Promise.all(SPR_NAMES.map((nm) => new Promise((res) => {
        const im = new Image(); im.onload = im.onerror = () => { n++; if (K.loading) K.loading(0.1 + 0.85 * n / SPR_NAMES.length); res(); };
        im.src = 'assets/' + ((META[nm] && META[nm].file) || nm + '.png'); IMG[nm] = im;
      })));
      new MutationObserver(() => { if (K.mode === 'title') picker(); }).observe(document.body, { childList: true, subtree: true });
      window.__mc = { get s() { return S; }, auto(v) { botAuto = !!v; }, btn: (k2) => { const b = BTN[k2]; return { x: b.x * K.view.scale, y: b.y * K.view.scale }; }, item: (k2) => openItem(k2), shop: () => shopOn(), adLeft: (k2) => adLeft(k2) };
    },
    resize(v) { W = v.W; H = v.H; fit(); },
    start(run, k) { K = k; newRun(run); },
    update(dt) {
      if (SLOW > 1) dt /= SLOW;   /* ?slow=8 시험(영상 캡처용) — 게임 시간을 느리게 */
      tickWorld(dt);
      if (!S) return;
      for (const f of floaters) f.t += dt;
      floaters = floaters.filter((f) => f.t < 1.1);
      if (banner) { banner.t += dt; if (banner.t > 3.4) banner = null; }
      if (ring) { ring.t += dt; if (ring.t > 0.6 + 0.08 * (ring.n || 1)) ring = null; }
      if (stamp) { stamp.t += dt; if (stamp.t > 1.05) stamp = null; }
      if (punch) { punch.t += dt; if (punch.t > 0.28) punch = null; }
      squash = Math.max(0, squash - dt); tint = Math.max(0, tint - dt / 0.6);
      shake = Math.max(0, shake - dt * 4); flash = Math.max(0, flash - dt * 2.5);
      for (const d of debris) { d.t += dt; d.vy += PHYS.g * 0.5 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; }
      debris = debris.filter((d) => d.t < 1.6);
      if (!playing() || itemOpen) loops(false); else { loops(true); loopLevels(); }
      if (S.over) {
        if (endT < 0) endT = 0;
        endT += dt;
        if (endT > (S.collapsed ? 1.4 : 0.8) && !S.ended) {
          S.ended = true; loops(false);
          K.cfg.double = capLeft('dbl') > 0 ? { placement: 'double' } : false;   /* 결과 2배(실적) 광고는 하루 1번 */
          K.end(stats());
        }
        return;
      }
      if (freeze > 0 || itemOpen) { freeze -= dt; return; }
      if (hitstop > 0) { hitstop -= dt; return; }   /* 정밀 착지 순간 짧게 멈춤(손맛) */
      /* 초록 신호 — 놓으면 정밀이 되는 순간에 들어서면 작은 똑딱(떼는 순간을 귀로도) */
      if (S.phase === 'CARRY' && S.grabbed && S.cargo) {
        const p = predict(S), ok = !p.over && pinOk(S, p.e, p.vx, p.thDeg);
        if (ok && !pinReady && readyT <= 0) { K.feel.sfx('tick', { volume: 0.28, rate: 1.4 }); readyT = 0.5; }
        pinReady = ok;
      } else pinReady = false;
      readyT -= dt;
      acc += Math.min(dt, 0.1);
      while (acc >= SIM.dt - 1e-9) {
        acc -= SIM.dt;
        const inp = input();
        if (inp.hold && !lastHold && S.phase === 'CARRY' && !S.grabbed) {
          K.feel.sfx('shieldOn', { volume: 0.4 }); K.feel.vibe(6);
          fx(zapHit, S.x + S.L * Math.sin(S.th), WY.rail + S.L * Math.cos(S.th) + PHYS.asm, { palette: PAL.electric });
        }
        lastHold = !!inp.hold;
        step(S, inp);
        if (S.tick % 30 === 0) snapshot();
        if (S.events.length) onEvents();
        if (S.over) break;
      }
      if (S.phase === 'CARRY' && !S.grabbed && S.waitT > 4 && !coachShown && !botAuto) {
        coachShown = true;
        const m = BTN.mag;
        try { const c = K.ui.coach({ x: m.x, y: m.y, text: '자석 단추를 누르고 있어요', sub: '흔들림이 멎으면 손을 떼서 내려놓아요', gesture: 'tap', spot: m.r + 10 }); setTimeout(() => { if (c && c.close) c.close(); }, 3200); } catch (e) { /* */ }
      }
    },
    idle(dt) { tickWorld(dt || 1 / 60); },
    render,
    input() { /* 조작은 attach() 의 단추 · 키가 직접 받음(두 손가락 동시) */ },
    /* 이어하기 = 붕괴 3초 전으로 되감기 (명세 11.2 광고 리와인드의 자리) */
    revive() {
      const tgt = S.t - 3;
      let snap = null; for (const c of snaps) if (c.t <= tgt) snap = c;
      snap = snap || snaps[0];
      if (!snap) return;
      S = { ...cloneState(snap), over: false, collapsed: false, ended: false, endWhy: '' };
      snaps = snaps.filter((c) => c.t <= S.t); endT = -1; freeze = 1.2; acc = 0; debris = []; tint = 1;
      K.feel.sfx('teleport', { volume: 0.5 });
      K.ui.toast('3초 전으로 되감았어요', { kind: 'good', ms: 1400 });
      hud();
    },
    stats,
    result(st) {
      const g = gsave(), def = st.key === 'daily' ? DEF : byKey(st.key);
      const met = orderMet(def, st), xp = xpOf(def, st, met);
      if (st.clear) {
        g.stars = g.stars || {}; g.stars[def.key] = Math.max(g.stars[def.key] || 0, st.stars);
        if (def.mode === 'train') g.sel = TRAINING[Math.min(def.id, TRAINING.length - 1)].key;
      }
      if (met) { g.stamps = g.stamps || {}; g.stamps[def.key] = 1; }
      if (st.rare) g.rare = (g.rare || 0) + st.rare;
      let dLine = st.rare ? ` · 특대 ✓ (모두 ${g.rare}개)` : '';
      if (def.mode === 'daily') {
        const dr = g.dr = g.dr || markAttempt(null, def.day);
        if (dr.todayDay !== def.day) { dr.todayDay = def.day; dr.todayBest = 0; }
        const newBest = st.score > dr.todayBest; dr.todayBest = Math.max(dr.todayBest, st.score); dr.best = Math.max(dr.best || 0, st.score);
        if (st.clear) dr.cleared = def.day;
        dLine += ` · 연속 출근 ${dr.streak}일${newBest && st.score > 0 ? ' · 오늘 최고' : ''}`;
      }
      saveNow();
      const before = portOf(xp0), after = portOf(xp0 + xp);
      const pct = st.delivered ? Math.round(st.rate * 100) : 0;
      const lvUp = after.lv > before.lv;
      const opens = lvUp ? [...after.opens.map((b) => BASE_NAME[b]), ...after.parts.map((p) => { const [s2, id] = p.split('.'); return PARTS[s2][id].name; })].join(' · ') : '';
      const orderLine = def.order && met ? ` · 의뢰 ✓` : '';
      return {
        score: st.score, stars: st.stars, xp,
        praise: lvUp ? `항만이 넓어졌어요 — Lv${after.lv}` : st.collapsed ? '탑이 넘어갔어요 — 아래층이 어긋나면 위가 무너져요' : ['다시 해 봐요', '통과!', '좋은 손이에요', '완벽한 손'][st.stars],
        sub: lvUp ? `${after.name} · 새로 열림: ${opens}` : `배치 ${st.delivered}/${st.total} · 정밀 ${st.precision}(${pct}%)${orderLine}${dLine}`,
      };
    },
    perf: () => ({ sprites: S ? S.stacks.reduce((a, st) => a + st.tower.length, 0) + 8 + debris.length : 0 }),
    bot: {
      actions: () => ['auto', 'auto', 'auto', 'left', 'right', 'wait'],
      act(a) {
        if (a === 'auto') botAuto = true;
        else { botAuto = false; keys.left = a === 'left'; keys.right = a === 'right'; keys.mag = !keys.mag && Math.random() < 0.5; }
      },
      read: () => ({ progress: S ? S.idx * 100 + S.delivered * 50 + Math.floor(S.t) : 0, score: S ? S.score : 0 }),
      hint: () => 'auto',
      /* 판 시작 상태 — 고른 판(사전 탑)은 판마다 다를 수 있어 블록 수는 빼고 봄 */
      snapshot: () => S && { score: S.score, t: S.t, idx: S.idx, over: S.over },
      stuckSec: 20,
    },
  };
}
