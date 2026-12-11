/* 자석 크레인 — 회색 상자 시제품 (① 단계 · 손맛 확인용)
   규칙 · 물리는 sim.js(봇과 같은 함수) · 여기는 그림 · 조작 · kit 연결만
   조작: 왼손 ◀ ▶ (누르는 동안 가속) · 오른손 자석(누르고 있다가 떼면 낙하) · 키보드 ← → · 스페이스(누르고 떼기)
   그림: 회색 상자 + 화물 5종 표시(색 + 도형 이중 부호, 명세 7.4) — 아트는 시안(art/) 승인 뒤 */
import { WORLD, WY, SIM, PHYS, PREC, CARGO, STAGES, TOWER, newState, step, summary, predict, towerMetrics, towerTop, btnAcc } from './sim.js?v=0da858f600';
import { createPilot } from './controller.js?v=0da858f600';

const COL = { S: '#8FA0B5', M: '#E2554F', G: '#5FD6E8', D: '#F2A03D', L: '#5B6472' };
/* 조작 단추는 화면 좌표(논리 px · 아래 판 PANEL 높이 안) — 엄지가 닿는 곳(명세 3.4 · P5 '손은 아래') */
const PANEL = 176;
const btnAt = (W, H) => ({ left: { x: 66, y: H - 92, w: 104, h: 116 }, right: { x: 182, y: H - 92, w: 104, h: 116 }, mag: { x: W - 92, y: H - 92, r: 74 } });
const Q = new URLSearchParams(location.search);
const NUDGE_ON = Q.get('nudge') === '1';

export function createPlay() {
  let K = null, W = 390, H = 844, S = null, sc = W / 1080, oy = 0, BTN = btnAt(390, 844), banner = null;
  /* 판 맞춤: 바닥(1700u)이 조작 판 바로 위에 오게 — 레일 위 하늘은 HUD 아래로 */
  const fit = () => { sc = W / 1080; oy = (H - PANEL) - 1700 * sc; BTN = btnAt(W, H); };
  const ptr = new Map();   /* pointerId → 'left' | 'right' | 'mag' */
  const keys = { left: false, right: false, mag: false };
  let acc = 0, lastMv = 0, mvT = 0, botAuto = false, pilot = null, snaps = [], floaters = [], shake = 0, flash = 0, endT = -1, freeze = 0, lastHold = false;

  const hitBtn = (p) => {
    const m = BTN.mag; if (Math.hypot(p.x - m.x, p.y - m.y) <= m.r + 10) return 'mag';
    for (const k of ['left', 'right']) { const b = BTN[k]; if (Math.abs(p.x - b.x) <= b.w / 2 + 4 && Math.abs(p.y - b.y) <= b.h / 2 + 8) return k; }
    return null;
  };
  const playing = () => K && K.mode === 'play' && !K.paused && !K.hold && S && !S.over;
  const held = (k) => keys[k] || [...ptr.values()].includes(k);

  function attach() {
    const cv = K.canvas;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', (e) => {
      if (!playing()) return;
      const p = K.toLogical(e.clientX, e.clientY), b = hitBtn(p);
      if (!b) return;
      ptr.set(e.pointerId, b);
      try { cv.setPointerCapture(e.pointerId); } catch (er) { /* 없어도 됨 */ }
      if (b === 'mag') K.feel.sfx('zap', { volume: 0.35 });
      else K.feel.sfx('tick', { volume: 0.25 });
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
    };
    addEventListener('keydown', key(true)); addEventListener('keyup', key(false));
    addEventListener('blur', () => { keys.left = keys.right = keys.mag = false; ptr.clear(); });
  }

  function stageIdx() {
    const q = parseInt(Q.get('stage') || '', 10);
    if (q >= 1 && q <= STAGES.length) return q - 1;
    const g = K.save.data.game || {};
    return Math.min(STAGES.length - 1, g.next || 0);
  }

  function newRun(run) {
    const i = stageIdx();
    S = newState(i, { dampMul: run.gift ? 1.25 : 1 });
    acc = 0; snaps = []; floaters = []; shake = 0; flash = 0; endT = -1; freeze = 0; lastHold = false;
    ptr.clear(); keys.left = keys.right = keys.mag = false; botAuto = false; pilot = createPilot('ref');
    K.hud.set('score', 0); K.hud.set('cargo', `${S.stage.id}단계 · 0/${S.queue.length}`);
    banner = { t: 0, title: `${S.stage.id}. ${S.stage.name}`, text: S.stage.teach };
    if (run.gift) K.ui.toast('응원 선물 · 이번 판은 흔들림 잡는 장치가 조금 세요', { kind: 'good', ms: 2400 });
  }

  function input() {
    if (botAuto) return pilot(S);
    const mv = (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    if (mv !== lastMv) { lastMv = mv; mvT = 0; }
    if (mv) mvT += SIM.dt;
    return { acc: mv ? (NUDGE_ON ? btnAcc(mv, mvT) : mv * PHYS.aMax) : 0, hold: held('mag') };
  }

  function onEvents() {
    for (const e of S.events) {
      if (e.k === 'release') { K.feel.sfx('click', { volume: 0.6 }); K.feel.vibe(8); }
      else if (e.k === 'supply') K.feel.sfx('lockOpen', { volume: 0.25 });
      else if (e.k === 'land') {
        shake = Math.min(1, e.impact / 1400);
        K.feel.sfx(e.type === 'L' ? 'landHeavy' : 'thud', { volume: 0.7 });
        if (e.pin) {
          K.feel.sfx(e.combo >= 3 ? 'comboChain' : 'success', { volume: 0.6 });
          floaters.push({ x: e.x, y: e.y - 40, t: 0, text: e.combo > 1 ? `정밀! ×${e.combo}` : '정밀!', col: '#7CF0A6', big: 1 });
          K.feel.vibe(15);
        } else floaters.push({ x: e.x, y: e.y - 40, t: 0, text: Math.abs(e.e) > PREC.eMax ? `${Math.round(Math.abs(e.e))}u 어긋남` : '흔들림', col: '#F2D27A', big: 0 });
        floaters.push({ x: e.x + 90, y: e.y - 10, t: 0, text: `+${e.gain}`, col: '#E8ECF2', big: 0 });
        K.hud.set('score', S.score);
      } else if (e.k === 'break') { K.feel.sfx('glassBreak'); flash = 0.6; floaters.push({ x: e.x, y: e.y - 40, t: 0, text: '쨍 — 너무 세게 닿았어요', col: '#FF8A7A', big: 0 }); K.hud.set('score', S.score); }
      else if (e.k === 'explode') { K.feel.sfx('explosion'); flash = 1; shake = 1; K.hud.set('score', S.score); }
      else if (e.k === 'spill') { K.feel.sfx('whoosh'); floaters.push({ x: e.x, y: e.y - 40, t: 0, text: '빗나갔어요', col: '#FF8A7A', big: 0 }); K.hud.set('score', S.score); }
      else if (e.k === 'slip') { K.feel.sfx('whoosh'); floaters.push({ x: e.x, y: e.y, t: 0, text: '미끄러졌어요 — 천천히', col: '#FF8A7A', big: 0 }); K.hud.set('score', S.score); }
      else if (e.k === 'collapse') { K.feel.sfx('carCrash'); flash = 1; shake = 1; K.feel.vibe(60); }
      else if (e.k === 'finish') { if (e.why === 'done') K.feel.sfx('success'); K.hud.set('score', S.score); }
    }
    S.events.length = 0;
    K.hud.set('cargo', `${S.stage.id}단계 · ${S.delivered}/${S.queue.length}`);
  }

  function stats() { const r = summary(S); return { ...r, sec: Math.round(S.t) }; }

  /* ── 그림 (회색 상자) ── */
  function drawCargo(g, type, x, y, w, h, alpha = 1, polarity = 1) {
    g.globalAlpha = alpha * (type === 'G' ? 0.78 : 1);
    g.fillStyle = type === 'M' ? (polarity > 0 ? COL.M : '#4C7FE0') : COL[type];
    g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 4; g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = 'rgba(20,24,30,0.75)'; g.strokeStyle = 'rgba(20,24,30,0.75)'; g.lineWidth = 6;
    if (type === 'S') { g.fillRect(x - w / 2 + 10, y - 14, w - 20, 7); g.fillRect(x - w / 2 + 10, y + 7, w - 20, 7); }
    else if (type === 'G') { g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 20, y); g.lineTo(x, y + 24); g.lineTo(x - 20, y); g.closePath(); g.stroke(); }
    else if (type === 'D') { g.beginPath(); g.moveTo(x, y - 24); g.lineTo(x + 24, y + 18); g.lineTo(x - 24, y + 18); g.closePath(); g.stroke(); }
    else if (type === 'L') { for (const dx of [-26, 0, 26]) { g.beginPath(); g.arc(x + dx, y, 9, 0, 7); g.fill(); } }
    else if (type === 'M') { g.font = '800 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(polarity > 0 ? 'N' : 'S', x, y + 2); }
    g.globalAlpha = 1;
  }

  function render(g, mode) {
    if (!K) return;
    g.fillStyle = '#2A2F37'; g.fillRect(0, 0, W, H);
    if (mode !== 'play' && mode !== 'title') return;
    g.save();
    const sx = shake > 0 ? (Math.random() - 0.5) * 10 * shake : 0;
    g.translate(sx, oy); g.scale(sc, sc);
    /* 배경 격자 */
    g.fillStyle = '#343A44'; g.fillRect(0, -oy / sc, WORLD.W, 1700 + oy / sc);
    g.strokeStyle = 'rgba(255,255,255,0.04)'; g.lineWidth = 2;
    for (let x = 0; x <= WORLD.W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1680); g.stroke(); }
    for (let y = 0; y <= 1680; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(WORLD.W, y); g.stroke(); }
    /* 바닥 · 기초 */
    g.fillStyle = '#23272E'; g.fillRect(0, WY.plat, WORLD.W, 200);
    const s = S && mode === 'play' ? S : null;
    if (!s) { g.fillStyle = '#596270'; g.fillRect(WY.baseX - 110, 1600, 220, 40); g.restore(); return; }
    /* 레일 · 바람 */
    g.fillStyle = '#9A8F70'; g.fillRect(60, WY.rail - 8, WORLD.W - 120, 16);
    if (s.stage.wind) {
      const w = s.wind, len = Math.min(220, Math.abs(w) * 2.2);
      g.strokeStyle = 'rgba(200,220,255,0.55)'; g.lineWidth = 8; g.beginPath();
      g.moveTo(540 - Math.sign(w) * len / 2, 250); g.lineTo(540 + Math.sign(w) * len / 2, 250); g.stroke();
      g.fillStyle = 'rgba(200,220,255,0.55)'; g.font = '700 34px system-ui'; g.textAlign = 'center'; g.fillText('바람', 540, 220);
    }
    /* 탑 (기초 위에서 φ 만큼 기울어짐) */
    g.fillStyle = '#596270'; g.fillRect(WY.baseX - 110, 1600, 220, 40);
    const mt = towerMetrics(s.tower), warn = s.tower.length > 1 && Math.abs(s.phi) > TOWER.warnRatio * mt.phiC;
    g.save(); g.translate(WY.baseX, 1600); g.rotate(s.phi);
    for (let i = 1; i < s.tower.length; i++) { const b = s.tower[i]; drawCargo(g, b.type, b.x - WY.baseX, -(b.b - 40 + b.h / 2), b.w, b.h); }
    /* 관절 여유 막대 (초록 → 노랑 → 빨강) */
    for (const j of mt.joints) {
      const hi = s.tower[j.i + 1], r = Math.max(0, Math.min(1, j.ratio));
      g.fillStyle = r > 0.55 ? '#5FD08A' : r > 0.3 ? '#F2C14E' : '#FF5A4E';
      g.fillRect(hi.x - WY.baseX + hi.w / 2 + 10, -(j.jh - 40) - 30, 10, 30 * Math.max(0.15, r));
    }
    g.restore();
    /* 크레인 */
    const bx = s.x + s.L * Math.sin(s.th), by = WY.rail + s.L * Math.cos(s.th);
    const carrying = s.phase === 'CARRY' || s.phase === 'SUPPLY';
    const cl = carrying ? s.L : Math.max(120, s.L * (s.phase === 'RETURN' ? 0.5 : 0.85));
    const ex = carrying ? bx : s.x, ey = carrying ? by : WY.rail + cl;
    g.strokeStyle = '#C9D0DA'; g.lineWidth = 5; g.beginPath(); g.moveTo(s.x, WY.rail); g.lineTo(ex, ey); g.stroke();
    g.fillStyle = '#D9DEE6'; g.fillRect(s.x - 48, WY.rail - 28, 96, 56);
    g.save(); g.translate(ex, ey); g.rotate(carrying ? -s.th : 0);
    const on = carrying && (s.grabbed ? held('mag') || botAuto : true);
    g.fillStyle = '#3C4552'; g.fillRect(-55, 0, 110, PHYS.asm);
    g.fillStyle = on ? '#7FD6FF' : '#59616D'; g.fillRect(-50, PHYS.asm - 8, 100, 8);
    if (carrying && s.cargo) drawCargo(g, s.cargo.type, 0, PHYS.asm + s.cargo.h / 2, s.cargo.w, s.cargo.h);
    g.restore();
    if (s.phase === 'FALL') drawCargo(g, s.cargo.type, s.fx, s.fy, s.cargo.w, s.cargo.h);
    /* 착지 예측 마커 — 이 게임의 UI 핵심 (명세 13.2) */
    if (s.phase === 'CARRY' && s.cargo) {
      const p = predict(s), top = towerTop(s.tower), c = s.cargo;
      const pin = Math.abs(p.e) <= PREC.eMax && Math.abs(p.vx) <= PREC.vxMax && Math.abs(p.thDeg) <= PREC.thMax;
      const col = pin ? '#5FD08A' : Math.abs(p.e) < PREC.eNorm ? '#F2C14E' : '#FF5A4E';
      const gy = top.y - c.h / 2;
      g.globalAlpha = 0.28; g.fillStyle = col; g.fillRect(p.x - c.w / 2, gy - c.h / 2, c.w, c.h); g.globalAlpha = 1;
      g.strokeStyle = col; g.lineWidth = 5; g.setLineDash(p.impact > c.tol ? [10, 12] : []); g.strokeRect(p.x - c.w / 2, gy - c.h / 2, c.w, c.h); g.setLineDash([]);
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.setLineDash([8, 10]);
      g.beginPath(); g.moveTo(p.target, gy - c.h / 2 - 40); g.lineTo(p.target, top.y); g.stroke(); g.setLineDash([]);
      if (pin) { g.fillStyle = '#5FD08A'; g.font = '800 34px system-ui'; g.textAlign = 'center'; g.fillText('정밀', p.x, gy - c.h / 2 - 14); }
      /* 흔들림 계기 — 진폭 몇 도인지 (5° 안이면 초록) */
      const deg = Math.abs(p.thDeg);
      g.fillStyle = deg <= PREC.thMax ? '#5FD08A' : '#F2C14E'; g.font = '700 30px system-ui'; g.textAlign = 'left';
      g.fillText(`흔들림 ${deg.toFixed(1)}°`, 70, 420);
    }
    /* 떠오르는 글 */
    for (const f of floaters) {
      g.globalAlpha = Math.max(0, 1 - f.t / 1.1); g.fillStyle = f.col; g.font = `800 ${f.big ? 60 : 36}px system-ui`; g.textAlign = 'center';
      g.fillText(f.text, f.x, f.y - f.t * 70);
    }
    g.globalAlpha = 1;
    /* 기울기 경고 · 섬광 */
    if (warn) { const a = 0.25 + 0.2 * Math.sin(s.t * 6.28); g.strokeStyle = `rgba(255,70,60,${a})`; g.lineWidth = 40; g.strokeRect(0, -oy / sc, WORLD.W, 1700 + oy / sc); }
    if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 0.35})`; g.fillRect(0, 0, WORLD.W, WORLD.H); }
    g.restore();
    /* 조작 판 (화면 좌표) */
    g.fillStyle = '#1E2228'; g.fillRect(0, H - PANEL, W, PANEL);
    for (const k of ['left', 'right']) {
      const b = BTN[k], dn = held(k);
      g.fillStyle = dn ? '#5C6676' : '#3A414C'; g.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      g.fillStyle = '#E8ECF2'; g.beginPath();
      const d = k === 'left' ? -1 : 1; g.moveTo(b.x + d * 18, b.y); g.lineTo(b.x - d * 14, b.y - 22); g.lineTo(b.x - d * 14, b.y + 22); g.closePath(); g.fill();
    }
    const m = BTN.mag, dn = held('mag') || (botAuto && s.phase === 'CARRY');
    g.fillStyle = dn ? '#2F86B8' : '#3A414C'; g.beginPath(); g.arc(m.x, m.y, dn ? m.r - 3 : m.r, 0, 7); g.fill();
    g.strokeStyle = s.phase === 'CARRY' && !s.grabbed ? '#7FD6FF' : 'rgba(255,255,255,0.22)'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#E8ECF2'; g.font = '800 18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(dn ? '떼면 낙하' : s.phase === 'CARRY' && !s.grabbed ? '눌러 잡기' : '자석', m.x, m.y);
    g.textBaseline = 'alphabetic';
    /* 단계 안내 띠 (3초) */
    if (banner) {
      const a = Math.min(1, banner.t * 4, (3.2 - banner.t) * 3);
      g.globalAlpha = a; g.fillStyle = 'rgba(20,24,30,0.86)'; g.fillRect(16, 74, W - 32, 58);
      g.fillStyle = '#E8ECF2'; g.font = '800 16px system-ui'; g.textAlign = 'left'; g.fillText(banner.title, 30, 98);
      g.fillStyle = '#AEB8C6'; g.font = '600 13px system-ui'; g.fillText(banner.text, 30, 119); g.globalAlpha = 1;
    }
  }

  function snapshot() {
    const c = { ...S, tower: S.tower.map((b) => ({ ...b })), events: [], landings: S.landings.slice(), queue: S.queue.slice() };
    snaps.push(c); if (snaps.length > 20) snaps.shift();
  }

  return {
    hud: { left: [{ id: 'score', icon: 'star', value: 0, big: true }], right: [{ id: 'cargo', icon: 'spark', value: '' }] },
    init(k) {
      K = k; W = K.view.W; H = K.view.H; fit(); attach();
      /* 시험용 손잡이(tools/play_shots.mjs) — 상태 읽기 · 자동 조종 켜기 · 단추 자리(화면 px) */
      window.__mc = { get s() { return S; }, auto(v) { botAuto = !!v; }, btn: (k2) => { const b = BTN[k2]; return { x: b.x * K.view.scale, y: b.y * K.view.scale }; } };
    },
    resize(v) { W = v.W; H = v.H; fit(); },
    start(run, k) { K = k; newRun(run); },
    update(dt) {
      if (!S) return;
      for (const f of floaters) f.t += dt;
      if (banner) { banner.t += dt; if (banner.t > 3.2) banner = null; }
      floaters = floaters.filter((f) => f.t < 1.1);
      shake = Math.max(0, shake - dt * 4); flash = Math.max(0, flash - dt * 2.5);
      if (S.over) {
        if (endT < 0) endT = 0;
        endT += dt;
        if (endT > (S.collapsed ? 1.0 : 0.6) && !S.ended) { S.ended = true; K.end(stats()); }
        return;
      }
      if (freeze > 0) { freeze -= dt; return; }
      acc += dt;
      while (acc >= SIM.dt - 1e-9) {
        acc -= SIM.dt;
        const inp = input();
        if (inp.hold && !lastHold && S.phase === 'CARRY' && !S.grabbed && !botAuto) K.feel.vibe(6);
        lastHold = !!inp.hold;
        step(S, inp);
        if (S.tick % 30 === 0) snapshot();
        if (S.events.length) onEvents();
        if (S.over) break;
      }
    },
    idle() {},
    render,
    input() { /* 조작은 attach() 의 단추 · 키가 직접 받음(두 손가락 동시) */ },
    /* 이어하기 = 붕괴 3초 전으로 되감기 (명세 11.2 광고 리와인드의 자리) */
    revive() {
      const tgt = S.t - 3;
      let snap = null; for (const c of snaps) if (c.t <= tgt) snap = c;
      snap = snap || snaps[0];
      if (!snap) return;
      S = { ...snap, tower: snap.tower.map((b) => ({ ...b })), events: [], landings: snap.landings.slice(), queue: snap.queue.slice(), over: false, collapsed: false, ended: false, endWhy: '' };
      snaps = snaps.filter((c) => c.t <= S.t); endT = -1; freeze = 1.2; acc = 0;
      K.ui.toast('3초 전으로 되감았어요', { kind: 'good', ms: 1400 });
      K.hud.set('score', S.score);
    },
    stats,
    result(st) {
      if (st.clear) { const g = K.save.data.game || (K.save.data.game = {}); g.next = (st.stage % STAGES.length); K.save.flush && K.save.flush(); }
      const pct = st.delivered ? Math.round(st.rate * 100) : 0;
      return {
        score: st.score, stars: st.stars, xp: Math.max(2, Math.round(st.score / 60)),
        praise: st.collapsed ? '탑이 넘어갔어요 — 아래층이 어긋나면 위가 무너져요' : ['다시 해 봐요', '통과', '좋은 손이에요', '완벽한 손'][st.stars],
        sub: `${st.stage}단계 · 배치 ${st.delivered}/${st.total} · 정밀 ${st.precision}(${pct}%) · 파손 ${st.breaks} · 최대 콤보 ${st.maxCombo}`,
      };
    },
    perf: () => ({ sprites: S ? S.tower.length + 4 : 0 }),
    bot: {
      actions: () => ['auto', 'auto', 'auto', 'left', 'right', 'wait'],
      act(a) {
        if (a === 'auto') botAuto = true;
        else { botAuto = false; keys.left = a === 'left'; keys.right = a === 'right'; keys.mag = !keys.mag && Math.random() < 0.5; }
      },
      read: () => ({ progress: S ? S.idx * 100 + S.delivered * 50 + Math.floor(S.t) : 0, score: S ? S.score : 0 }),
      hint: () => 'auto',
      snapshot: () => S && { score: S.score, t: S.t, idx: S.idx, tower: S.tower.length, over: S.over },
      stuckSec: 20,
    },
  };
}
