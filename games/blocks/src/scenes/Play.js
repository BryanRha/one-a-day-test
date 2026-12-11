// 게임 화면 (클래식 · 어드벤처 공용): 8×8 판 + 조각 3개 끌어 놓기. 로직은 core/board.js, 여기는 그림·소리·손맛.
import { W, H } from '../config.js?v=2faffec2fc';
import { Board, N, COMBO_KEEP } from '../core/board.js?v=2faffec2fc';
import { choose } from '../core/ai.js?v=2faffec2fc';
import { makeLevel } from '../core/levels.js?v=2faffec2fc';
import { TINT, THEMES } from './Boot.js?v=2faffec2fc';
import { T, C, fmt, btn, iconBtn, popup, toast } from '../pui.js?v=2faffec2fc';
import { audio } from '../audio.js?v=2faffec2fc';
import { sky } from '../sky.js?v=2faffec2fc';
import { load, save } from '../save.js?v=2faffec2fc';
import * as M from '../meta.js?v=2faffec2fc';
import { evaluateMoves, rateMove } from '../core/value.js?v=2faffec2fc';
import { inOAD, exitToOAD } from '../oad.js?v=2faffec2fc';
import { bm } from '../oad_bm.js?v=2faffec2fc';
import { contOffer, rowsOffer, advProgress, roundStars, COUNTDOWN, MAX_CONT, ROWS, ROWS_AD_DAY } from '../core/cont.js?v=2faffec2fc';
import { roundOver, afterRound, track, helpOn, itemPrice, buyUse, swapAdLeft, swapAdUsed, rowsAdLeft, rowsAdUsed, adShown, adReady, failMsg, testOff } from '../bmflow.js?v=2faffec2fc';
import { ITEMS, itemsOn, left as itemLeft, area as itemArea, AD_DAY } from '../core/items.js?v=2faffec2fc';

// 성우 대사: 상황별 버전 수 (같은 말이 연달아 나오지 않게 번갈아)
const VO = { hype: 3, good: 2, great: 2, excellent: 2, amazing: 2, unbelievable: 2, best: 4, allclear: 2, record: 2, levelclear: 2, onfire: 1, unstoppable: 1, comeback: 2 };
const VO_PRAISE = [null, 'good', 'great', 'excellent', 'amazing', 'unbelievable'];

const CELL = 116, BW = CELL * N;
const LIFT = 250;            // 끄는 동안 조각을 손가락 위로 띄우는 높이
const LIFT_MOUSE = 0;        // 마우스는 손가락처럼 가리지 않으니 커서 바로 아래에 (PC 에서 조각이 커서 위로 떠 보이던 것)
const TRAY_K = 0.52;
// 칭찬: 2줄 Good · 3줄 Great · 4줄 Excellent · 5줄 Amazing · 큰 콤보와 겹치면 Unbelievable
const PRAISE = [null, ['Good!', '#9BE7FF'], ['Great!', '#7CFFB2'], ['Excellent!', '#FFE07A'], ['Amazing!', '#FF9BD2'], ['Unbelievable!', '#C9A6FF']];
const buzz = ms => { try { if (load().sfx && navigator.vibrate) navigator.vibrate(ms); } catch { /* */ } };

export class PlayScene extends Phaser.Scene {
  constructor() { super('Play'); }

  create(data = {}) {
    const d = load(), q = new URLSearchParams(location.search);
    this.bot = q.has('bot');
    this.mode = data.mode || (q.has('adv') ? 'adv' : 'classic');
    const seed = data.seed || ((Date.now() & 0xffffff) + 1);
    if (this.mode === 'adv') {
      const a = M.adv(); this.n = data.n || Math.min(96, a.cleared + 1);
      this.level = makeLevel(this.n, undefined, a.season);
      this.b = new Board({ seed, level: this.level });
      this.theme = (this.n + a.season) % THEMES.length;
    } else {
      this.b = new Board({ seed });
      this.theme = d.theme % THEMES.length;
    }
    this.shown = 0; this.busy = false; this.paused = false; this.newBest = false; this.drag = null; this.revived = false;
    this.conts = 0; this.contGold = false; this.roundStars = 0; this.contPop = null; this.assisted = false; this.rowsUsed = false; this.rowsLit = null;
    /* 클래식 도구 줄 (QA 시트 #2 · #6): 판과 조각 사이 여백에 [폭탄][한 줄] 아이템 + [광고 보고 블록 바꾸기] — 원어데이 안 클래식만 */
    this.items = itemsOn(this.mode, this.bot) ? ITEMS.filter(it => itemPrice(it.sku) > 0) : [];
    this.used = {}; this.pick = null; this.swapDone = false; this.swapBtn = null; this.swapPulse = null; this.toolBar = null; this.runId = (this.runId || 0) + 1;   /* 씬 재사용: 지난 판 값 · 옛 결제/광고 응답 무시 */
    this.toolsOn = itemsOn(this.mode, this.bot) && (this.items.length > 0 || adShown());
    this.BX = (W - BW) / 2;
    if (this.toolsOn) { this.BY = Math.round(470 + Math.max(0, (H - 470 - 1540) / 2)); this.toolY = this.BY + BW + 88; this.trayY = this.BY + BW + 318; }
    else { this.BY = Math.round(470 + Math.max(0, (H - 470 - 1420) / 2)); this.trayY = Math.min(H - 210, this.BY + BW + 250); }

    this.skyObj = sky(this, this.theme, { calm: true }); this.bg = this.skyObj.bg;   /* 블록 하늘 (QA 시트 #9) — 판 화면은 구름 · 보석이 적고 흐리게 */
    this.makeHud(d);
    this.boardG = this.add.graphics().setDepth(5);
    this.cellImgs = [];
    this.drawBoard();
    this.cells = Array.from({ length: N }, () => new Array(N).fill(null));
    this.gemS = Array.from({ length: N }, () => new Array(N).fill(null));
    this.ghosts = []; this.lineGlow = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.b.g[r][c] >= 0) this.putCell(r, c, this.b.g[r][c], this.b.gem[r][c], 0);
    this.makeTray();
    this.stats = { best: 0, good: 0, inacc: 0, miss: 0 }; this.voiceCd = 0; this.lowSeen = false; this.voIdx = 0;
    this.makeGauge();
    this.makeComboFx();
    this.analyze();
    this.burst = this.add.particles(0, 0, 'spark', { lifespan: { min: 300, max: 650 }, speed: { min: 180, max: 560 }, scale: { start: 0.5, end: 0 }, alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, blendMode: 'ADD', emitting: false }).setDepth(60);
    this.chips = this.add.particles(0, 0, 'blk_0', { lifespan: { min: 450, max: 800 }, speedX: { min: -320, max: 320 }, speedY: { min: -620, max: -200 }, gravityY: 1600, scale: { start: 0.3, end: 0.05 }, rotate: { min: -180, max: 180 }, emitting: false }).setDepth(59);
    this.makeInput();
    if (this.toolsOn) this.makeTools();
    this.testNote();
    audio.music('bgm_game', this);
    this.cameras.main.fadeIn(260, 20, 12, 40);
    if (!d.tips.drag && !this.bot) this.time.delayedCall(600, () => this.dragHint());
    /* 응원 선물: 다음 판 시작 때 (이어하기를 권하는 '판 끝' 순간과 겹치지 않음) */
    this.helpBadge = null;
    const gift = this.bot ? null : this.checkHelp();
    if (gift) this.time.delayedCall(350, () => this.helpPop(gift, () => { if (this.mode === 'adv') this.goalIntro(); }));
    else if (this.mode === 'adv' && !this.bot) this.time.delayedCall(300, () => this.goalIntro());
    if (this.bot) this.time.addEvent({ delay: 360, loop: true, callback: () => this.botStep() });
    window.__play = this;
  }

  // ── 위쪽 정보 ──
  makeHud(d) {
    const D = 50;
    iconBtn(this, W - 80, 92, 'i_pause', () => this.pause(), 96).setDepth(D);
    if (this.mode === 'classic') {
      this.add.image(70, 92, 'i_crown').setDisplaySize(44, 44).setTint(0xF5C451).setDepth(D);
      this.hBest = T(this, 104, 92, fmt(d.best), 38, C.gold, { ox: 0, w: 900 }).setDepth(D);
      this.hScore = T(this, W / 2, 250, '0', 132, C.text, { w: 900, ls: 1 }).setDepth(D);
    } else {
      T(this, 70, 92, `레벨 ${this.n}`, 40, C.text, { ox: 0, w: 900 }).setDepth(D);
      if (this.level.hard) T(this, 250, 92, '어려움', 26, '#FF8FA8', { ox: 0, w: 900 }).setDepth(D);
      this.hScore = T(this, W / 2, 92, '0', 40, C.sub, { w: 900 }).setDepth(D);
      this.goalViews = [];
      const gs = this.b.goals, gw = 220, x0 = W / 2 - (gs.length - 1) * gw / 2;
      gs.forEach((g, i) => {
        const x = x0 + i * gw, y = 260, c = this.add.container(x, y).setDepth(D);
        const bgc = this.add.graphics(); bgc.fillStyle(0x1E1240, 0.85).fillRoundedRect(-95, -70, 190, 140, 28).lineStyle(2, 0xFFFFFF, 0.1).strokeRoundedRect(-95, -70, 190, 140, 28);
        c.add(bgc);
        let icon;
        if (g.type === 'gem') icon = this.add.image(0, -18, `gem_${g.g}`).setDisplaySize(70, 70);
        else if (g.type === 'score') icon = T(this, 0, -22, '점수', 30, C.gold, { w: 900 });
        else icon = T(this, 0, -22, '그림 블록', 28, C.pink, { w: 900 });
        const num = T(this, 0, 38, '', 36, C.text, { w: 900 });
        const chk = this.add.image(54, -44, 'i_check').setDisplaySize(40, 40).setTint(0x5BE39A).setVisible(false);
        c.add([icon, num, chk]);
        this.goalViews.push({ g, c, num, chk, icon });
      });
      this.updateGoals();
    }
    this.hCombo = T(this, W / 2, 408, '', 36, C.gold, { w: 900, ls: 2 }).setDepth(D).setAlpha(0);
    this.comboDots = [0, 1, 2].map(i => this.add.circle(W / 2 - 24 + i * 24, 440, 6, 0xF5C451).setDepth(D).setAlpha(0));
  }
  // ── 큰 콤보 화면 반응: 판 테두리 발광(3+ 금 · 6+ 분홍 · 10+ 무지개) + 줄 지울 때 화면 가장자리 맥동 ──
  makeComboFx() {
    this.frameG = this.add.graphics().setDepth(7).setBlendMode('ADD');
    // 가장자리 빛 (화면 네 변 안쪽으로 번지는 그라데이션)
    if (!this.textures.exists('edgeglow')) {
      const c = this.textures.createCanvas('edgeglow', 256, 512), g = c.getContext();
      const gr = g.createRadialGradient(128, 256, 60, 128, 256, 300); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.65, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 512); c.refresh();
    }
    this.edge = this.add.image(W / 2, H / 2, 'edgeglow').setDisplaySize(W * 1.05, H * 1.05).setDepth(84).setBlendMode('ADD').setAlpha(0);
    this.frameA = 0;
  }
  comboColor(combo, t = this.time.now) {
    if (combo >= 10) return Phaser.Display.Color.HSVToRGB(((t / 900) % 1), 0.75, 1).color;
    return combo >= 6 ? 0xFF6FB5 : 0xF5C451;
  }
  drawComboFx() {
    const combo = this.b.combo, want = combo >= 3 ? Math.min(1, 0.45 + (combo - 3) * 0.08) : 0;
    this.frameA += (want - this.frameA) * 0.1;
    const g = this.frameG; g.clear();
    if (this.frameA < 0.02) return;
    const p = 22, col = this.comboColor(combo), pulse = 0.75 + 0.25 * Math.sin(this.time.now / 160);
    const thick = combo >= 10 ? 14 : combo >= 6 ? 10 : 7;
    for (let k = 3; k >= 1; k--) g.lineStyle(thick * k, col, this.frameA * pulse * (0.16 / k)).strokeRoundedRect(this.BX - p - k * 3, this.BY - p - k * 3, BW + p * 2 + k * 6, BW + p * 2 + k * 6, 34 + k * 3);
    g.lineStyle(4, col, this.frameA * pulse).strokeRoundedRect(this.BX - p, this.BY - p, BW + p * 2, BW + p * 2, 34);
  }
  edgePulse(combo, lines) {
    if (combo < 2 && lines < 2) return;
    const col = combo >= 3 ? this.comboColor(combo) : 0x9BE7FF;
    this.tweens.killTweensOf(this.edge);
    this.edge.setTint(col).setAlpha(Math.min(0.85, 0.3 + combo * 0.05 + lines * 0.08));
    this.tweens.add({ targets: this.edge, alpha: 0, duration: 520 + Math.min(400, combo * 40), ease: 'Cubic.easeOut' });
    // 콤보 단계가 올라가는 순간: 판이 살짝 커졌다 돌아옴
    if (combo === 3 || combo === 6 || combo === 10) {
      this.cameras.main.zoomTo(1.025, 90, 'Quad.easeOut', true);
      this.time.delayedCall(120, () => this.cameras.main.zoomTo(1, 220, 'Quad.easeInOut', true));
      this.bigWord(combo >= 10 ? 'COMBO FEVER' : combo >= 6 ? 'HOT STREAK' : 'COMBO ON', combo >= 10 ? '#C9A6FF' : combo >= 6 ? '#FF9BD2' : '#FFE07A', 72, this.BY - 40);
    }
  }
  // ── AI 판세 게이지 (알파고 중계처럼): 지금 판에서 최선을 두면 앞으로 버틸 확률 ──
  makeGauge() {
    const y = 352, w = 560, x0 = W / 2 - w / 2, D = 50;
    this.gy = y; this.gw = w; this.gx = x0;
    this.gLabel = T(this, x0 - 20, y, '안정', 28, C.sub, { ox: 1, w: 800 }).setDepth(D);
    this.gTrack = this.add.graphics().setDepth(D);
    this.gTrack.fillStyle(0xFFFFFF, 0.1).fillRoundedRect(x0, y - 9, w, 18, 9);
    this.gFill = this.add.graphics().setDepth(D);
    this.gTxt = T(this, x0 + w + 20, y, '', 30, C.text, { ox: 0, w: 900 }).setDepth(D);
    this.gVal = 1; this.gShown = 1;
  }
  setGauge(v) { this.gVal = v; }
  drawGauge() {
    this.gShown += (this.gVal - this.gShown) * 0.12;
    const v = this.gShown, col = v >= 0.6 ? 0x5BE39A : v >= 0.3 ? 0xF5C451 : 0xFF6B7A;
    this.gFill.clear().fillStyle(col, 1).fillRoundedRect(this.gx, this.gy - 9, Math.max(18, this.gw * v), 18, 9);
    this.gTxt.setText(`${Math.round(v * 100)}%`).setColor(v >= 0.6 ? C.green : v >= 0.3 ? C.gold : '#FF8A96');
    this.gLabel.setText(v >= 0.6 ? '안정' : v >= 0.3 ? '주의' : '위험');
  }
  analyze() {
    if (this.b.over) { this.an = null; this.setGauge(this.b.won ? 1 : 0); return; }
    this.an = evaluateMoves(this.b);
    this.setGauge(this.an.best);
  }

  updateGoals() {
    if (!this.goalViews) return;
    for (const v of this.goalViews) {
      const g = v.g, left = g.type === 'score' ? Math.max(0, g.target - this.b.score) : Math.max(0, g.count - g.have);
      v.num.setText(left ? fmt(left) : '');
      v.chk.setVisible(!left);
    }
  }

  drawBoard() {
    const g = this.boardG, p = 22, th = THEMES[this.theme];
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(this.BX - p, this.BY - p + 14, BW + p * 2, BW + p * 2, 34);
    g.fillStyle(th.board, 0.92).fillRoundedRect(this.BX - p, this.BY - p, BW + p * 2, BW + p * 2, 34);
    g.lineStyle(2, 0xFFFFFF, 0.12).strokeRoundedRect(this.BX - p, this.BY - p, BW + p * 2, BW + p * 2, 34);
    this.cellImgs.forEach(c => c.destroy()); this.cellImgs = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) this.cellImgs.push(this.add.image(this.cx(c), this.cy(r), `cell_t${this.theme}`).setDisplaySize(CELL, CELL).setDepth(6));
  }
  // 판을 다 비우면 배경 테마가 바뀜 (원작처럼)
  nextTheme() {
    this.theme = (this.theme + 1) % THEMES.length;
    if (this.mode === 'classic') { const d = load(); d.theme = this.theme; save(); }
    const nb = this.add.image(W / 2, H / 2, `bg_t${this.theme}`).setDisplaySize(W, Math.max(H, W * 1300 / 540)).setAlpha(0).setDepth(-2.5);
    this.tweens.add({ targets: nb, alpha: 1, duration: 700, onComplete: () => { this.bg.destroy(); this.bg = nb; } });
    this.drawBoard();
    toast(this, `테마 · ${THEMES[this.theme].name}`, C.sub, this.BY - 60);
  }
  cx(c) { return this.BX + CELL * (c + 0.5); }
  cy(r) { return this.BY + CELL * (r + 0.5); }
  putCell(r, c, col, gem, pop = 1) {
    const s = this.add.image(this.cx(c), this.cy(r), `blk_${col}`).setDisplaySize(CELL, CELL).setDepth(10); s.col = col;
    if (pop) { const k = s.scaleX; s.setScale(k * 1.15); this.tweens.add({ targets: s, scale: k, duration: 150, ease: 'Back.easeOut' }); }
    this.cells[r][c] = s;
    if (gem >= 0) {
      const gs = this.add.image(s.x, s.y, `gem_${gem}`).setDisplaySize(CELL * 0.62, CELL * 0.62).setDepth(11); gs.k = gem; this.gemS[r][c] = gs;
      this.tweens.add({ targets: gs, angle: { from: -6, to: 6 }, duration: 900 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  // ── 조각 칸 ──
  makeTray() {
    const tg = this.add.graphics().setDepth(4);
    tg.fillStyle(0x1E1240, 0.55).fillRoundedRect(36, this.trayY - 168, W - 72, 336, 40).lineStyle(2, 0xFFFFFF, 0.08).strokeRoundedRect(36, this.trayY - 168, W - 72, 336, 40);
    this.slots = [190, 540, 890].map(x => ({ x, y: this.trayY, piece: null }));
    this.fillTray(false);
  }
  pieceContainer(t) {
    const s = t.shape, c = this.add.container(0, 0).setDepth(40);
    s.cells.forEach(([r, cc], i) => {
      const x = (cc - (s.wd - 1) / 2) * CELL, y = (r - (s.h - 1) / 2) * CELL;
      c.add(this.add.image(x, y, `blk_${t.color}`).setDisplaySize(CELL, CELL));
      if (t.gems && t.gems[i] >= 0) c.add(this.add.image(x, y, `gem_${t.gems[i]}`).setDisplaySize(CELL * 0.62, CELL * 0.62));
    });
    c.t = t;
    return c;
  }
  /* 조각 칸은 언제나 b.tray 상태를 그대로 그림: 이미 놓은 조각(used)은 빈칸.
     QA 시트 11-29 #1 — 이어하기(revive)는 남은 조각을 그대로 두는데 예전엔 놓은 조각까지 다시 그려 '집히지 않는 유령 조각'이 생겼음 */
  fillTray(anim = true) {
    this.b.tray.forEach((t, i) => {
      const sl = this.slots[i];
      if (sl.piece) sl.piece.destroy();
      sl.piece = null;
      if (!t || t.used) return;
      const c = this.pieceContainer(t);
      c.setPosition(sl.x, sl.y).setScale(TRAY_K);
      if (anim) { c.x = sl.x + 700; this.tweens.add({ targets: c, x: sl.x, duration: 340, delay: i * 70, ease: 'Cubic.easeOut' }); }
      sl.piece = c;
    });
    this.dimUnfit();
  }
  dimUnfit() { this.slots.forEach(sl => { const p = sl.piece; if (p && p.active) p.setAlpha(this.b.anyFit(p.t.shape) ? 1 : 0.35); }); }

  // ── 끌어 놓기 ──
  makeInput() {
    this.input.on('pointerdown', p => {
      if (this.pick) return this.pickDown(p);
      if (this.busy || this.paused || this.b.over || this.bot) return;
      const sl = this.slots.find(s => s.piece && s.piece.active && !s.piece.t.used && Math.abs(p.x - s.x) < 175 && Math.abs(p.y - s.y) < (this.toolsOn ? 168 : 190));
      if (!sl) return;
      this.drag = { sl, piece: sl.piece, lift: p.wasTouch ? LIFT : LIFT_MOUSE };   /* 터치만 손가락 위로 띄움 (Phaser 는 마우스 · 터치 이벤트를 따로 받음 — pointerType 없음) */
      audio.play('sfx_pick', { volume: 0.5 });
      this.tweens.killTweensOf(sl.piece);
      this.tweens.add({ targets: sl.piece, scale: 1, duration: 110, ease: 'Quad.easeOut' });
      sl.piece.setDepth(70);
      this.moveDrag(p);
      if (this.hint) { this.hint.destroy(); this.hint = null; const d = load(); d.tips.drag = 1; save(); }
    });
    this.input.on('pointermove', p => { if (this.drag) this.moveDrag(p); else if (this.pick) this.pickHover(p); });
    this.input.on('pointerup', () => { if (this.drag) this.dropDrag(); });
  }
  snapOf(piece) {
    const s = piece.t.shape;
    return { r: Math.round((piece.y - (s.h * CELL) / 2 - this.BY) / CELL), c: Math.round((piece.x - (s.wd * CELL) / 2 - this.BX) / CELL) };
  }
  moveDrag(p) {
    const pc = this.drag.piece;
    pc.setPosition(p.x, p.y - this.drag.lift);
    const { r, c } = this.snapOf(pc), idx = this.b.tray.indexOf(pc.t);
    const pv = this.b.preview(idx, r, c);
    const key = pv ? `${r},${c}` : null;
    if (key === this.drag.key) return;
    this.drag.key = key; this.drag.rc = pv ? { r, c } : null;
    this.clearPreview();
    if (!pv) return;
    for (const [dr, dc] of pc.t.shape.cells) {
      this.ghosts.push(this.add.image(this.cx(c + dc), this.cy(r + dr), `blk_${pc.t.color}`).setDisplaySize(CELL, CELL).setAlpha(0.5).setDepth(8));
      this.ghosts.push(this.add.image(this.cx(c + dc), this.cy(r + dr), 'ghost').setDisplaySize(CELL, CELL).setAlpha(0.6).setDepth(8));
    }
    const glow = (x, y, w, h) => { const g = this.add.rectangle(x, y, w, h, 0xFFFFFF, 0.1).setDepth(9); this.lineGlow.push(g); this.tweens.add({ targets: g, alpha: 0.32, duration: 280, yoyo: true, repeat: -1 }); };
    for (const rr of pv.rows) glow(W / 2, this.cy(rr), BW, CELL - 8);
    for (const cc of pv.cols) glow(this.cx(cc), this.BY + BW / 2, CELL - 8, BW);
    // 지워질 줄의 블록이 들고 있는 조각 색으로 바뀌어 보임 (원작)
    const tex = `blk_${pc.t.color}`;
    for (const rr of pv.rows) for (let x = 0; x < N; x++) { const s = this.cells[rr][x]; if (s) s.setTexture(tex); }
    for (const cc of pv.cols) for (let y = 0; y < N; y++) { const s = this.cells[y][cc]; if (s) s.setTexture(tex); }
  }
  clearPreview() {
    this.ghosts.forEach(g => g.destroy()); this.ghosts = [];
    this.lineGlow.forEach(g => { this.tweens.killTweensOf(g); g.destroy(); }); this.lineGlow = [];
    for (const row of this.cells) for (const s of row) if (s && s.texture.key !== `blk_${s.col}`) s.setTexture(`blk_${s.col}`);
  }
  dropDrag() {
    const { sl, piece, rc } = this.drag; this.drag = null;
    this.clearPreview();
    if (!rc) {
      audio.play('sfx_invalid', { volume: 0.45 });
      this.tweens.add({ targets: piece, x: sl.x, y: sl.y, scale: TRAY_K, duration: 220, ease: 'Cubic.easeOut', onComplete: () => piece.setDepth(40) });
      return;
    }
    this.placeAt(this.b.tray.indexOf(piece.t), rc.r, rc.c, piece);
  }

  // ── 놓기 → 지우기 연출 ──
  placeAt(idx, r, c, piece) {
    const an = this.an, rating = an ? rateMove(an, idx, r, c) : null;
    const before = this.gVal;
    const res = this.b.place(idx, r, c);
    if (!res) return;
    this.analyze();
    if (piece) piece.destroy();
    this.slots[idx].piece = null;
    audio.play('sfx_place', { volume: 0.55 }); audio.play('sfx_body_place', { volume: 0.5 });   // 또렷한 '탁' + 부드러운 몸통
    res.placed.forEach(([y, x], i) => this.putCell(y, x, res.color, res.gems ? res.gems[i] : -1));
    const pcx = res.placed.reduce((a, [, x]) => a + this.cx(x), 0) / res.placed.length, pcy = res.placed.reduce((a, [y]) => a + this.cy(y), 0) / res.placed.length;
    if (res.lines) this.clearFx(res, pcx, pcy);
    this.floatText(pcx, pcy - 40, `+${fmt(res.gained)}`, res.lines ? C.gold : C.text, res.lines ? 58 : 40);
    this.updateCombo(); this.updateGoals();
    this.moveFeedback(res, rating, before, an, pcx, pcy);
    if (res.lines) { M.track('lines', res.lines); if (res.lines >= 3) M.track('multi', res.lines); M.track('combo', res.combo); }
    if (res.allClear) M.track('allclear');
    if (res.dealt) this.time.delayedCall(res.lines ? 400 : 120, () => { audio.play('sfx_deal', { volume: 0.5 }); this.fillTray(true); });
    else this.dimUnfit();
    this.checkBest();
    if (res.won) { this.busy = true; this.time.delayedCall(900, () => this.advWin()); }
    else if (res.over) { this.busy = true; this.time.delayedCall(res.lines ? 1000 : 550, () => this.outOfMoves()); }
  }
  // 성우 보이스: 한 번에 하나, 우선순위가 높으면 끼어듦
  voice(kind, pri = 1) {
    const now = this.time.now;
    if (this.voiceT && now - this.voiceT < 1100 && pri <= (this.voicePri || 0)) return;
    this.voiceT = now; this.voicePri = pri;
    // 버전 고르기: 직전과 다른 것
    this.voLast = this.voLast || {};
    const n = VO[kind] || 1; let v = 1 + Math.floor(Math.random() * n); if (n > 1 && v === this.voLast[kind]) v = v % n + 1; this.voLast[kind] = v;
    // 콤보가 이어질수록 살짝 높고 빠르게 (고조감)
    const rate = 1 + Math.min(0.12, Math.max(0, this.b.combo - 2) * 0.02);
    audio.play(`vo_${kind}_${v}`, { volume: 1, gap: 0, rate }); audio.duck(0.14); this.time.delayedCall(1500, () => audio.duck(0.34));
  }
  // 수 평가 + 칭찬: 줄 지우기 칭찬 > 판 비우기 > 콤보 고비 > 역전 > 최선의 수(가끔)
  moveFeedback(res, rating, before, an, x, y) {
    this.voiceCd--;
    if (rating) {
      this.stats[rating.grade]++; this.stats.qSum = (this.stats.qSum || 0) + rating.q; this.stats.n = (this.stats.n || 0) + 1;
      this.moveScore(x, y, rating.q);
    }
    const after = this.gVal;
    if (res.allClear) { /* 판 비우기는 전용 연출 */ }
    else if (res.praise) this.voice(VO_PRAISE[res.praise], 2 + res.praise);
    else if (res.allClear) { /* allClearShow 가 직접 외침 */ }
    else if (res.combo === 5) this.voice('onfire', 3);
    else if (res.combo === 10 || (res.combo > 10 && res.combo % 5 === 0)) this.voice('unstoppable', 4);
    else if (this.lowSeen && before < 0.35 && after >= 0.6) { this.voice('comeback', 4); this.lowSeen = false; toast(this, '대역전!', C.green, 500); }
    else if (rating && rating.grade === 'best' && this.voiceCd <= 0 && an && an.moves.length > 3 && (res.lines || an.best - an.moves[Math.floor(an.moves.length / 2)].wr >= 0.12)) {
      this.voice('best', 1); this.voiceCd = 4;
    }
    if (after < 0.3) this.lowSeen = true;
  }
  // ── 판 전체 비우기: 가장 크게 칭찬 (슬로 · 섬광 · 빛줄기 · 불꽃놀이 · 꽃가루 · 함성 · 성우 두 번 · 별 보상) ──
  allClearShow() {
    this.busy = true;
    const cx = W / 2, cy = this.BY + BW / 2, cam = this.cameras.main;
    const d = load(); d.stars += 10; d.allClears = (d.allClears || 0) + 1; save(); this.roundStars += 10;
    buzz([60, 40, 90, 40, 160]);
    cam.flash(380, 255, 255, 255); cam.shake(500, 0.012);
    this.tweens.add({ targets: cam, zoom: 1.07, duration: 160, yoyo: true, hold: 240, ease: 'Quad.easeOut' });
    audio.play('sfx_allclear', { volume: 0.9 }); audio.play('sfx_cheer', { volume: 0.75 });
    this.voice('allclear', 9);
    this.time.delayedCall(1250, () => { this.voicePri = 0; this.voiceT = 0; this.voice('hype', 9); });
    // 빛줄기
    const rays = this.add.image(cx, cy, 'rays').setDepth(85).setBlendMode('ADD').setTint(0xFFE07A).setScale(0.2).setAlpha(0.9);
    this.tweens.add({ targets: rays, scale: 4.2, angle: 120, duration: 2400, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: rays, alpha: 0, delay: 1700, duration: 700, onComplete: () => rays.destroy() });
    // 판 칸이 무지개 물결로 반짝
    this.cellImgs.forEach((ci, k) => { const r = Math.floor(k / N), c = k % N; this.time.delayedCall((r + c) * 45, () => { ci.setTint(TINT[(r + c) % TINT.length]); this.time.delayedCall(320, () => ci.clearTint()); }); });
    // 거대한 글자: 한 글자씩 떨어져 튀어오름
    const word = 'ALL CLEAR', size = 132, chars = [...word], gap = size * 0.66, x0 = cx - (chars.length - 1) * gap / 2;
    const letters = chars.map((ch, i) => {
      const t = T(this, x0 + i * gap, cy - 60 - 500, ch, size, ['#FFE07A', '#7CFFB2', '#9BE7FF', '#FF9BD2', '#C9A6FF'][i % 5], { w: 900, stroke: '#1A0F33', thick: 14 }).setDepth(90);
      this.tweens.add({ targets: t, y: cy - 60, duration: 520, delay: 120 + i * 60, ease: 'Bounce.easeOut' });
      return t;
    });
    const sub = T(this, cx, cy + 70, 'PERFECT BOARD', 44, C.text, { w: 900, ls: 10 }).setDepth(90).setAlpha(0);
    const bonus = T(this, cx, cy + 150, `+${fmt(1000)}   ★ +10`, 56, C.gold, { w: 900, stroke: '#1A0F33', thick: 8 }).setDepth(90).setAlpha(0).setScale(0.5);
    this.tweens.add({ targets: sub, alpha: 1, delay: 800, duration: 300 });
    this.tweens.add({ targets: bonus, alpha: 1, scale: 1, delay: 1000, duration: 320, ease: 'Back.easeOut' });
    // 불꽃놀이 6발
    const fw = this.add.particles(0, 0, 'spark', { lifespan: { min: 700, max: 1200 }, speed: { min: 260, max: 760 }, gravityY: 500, scale: { start: 0.65, end: 0 }, alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, blendMode: 'ADD', emitting: false }).setDepth(88);
    for (let k = 0; k < 6; k++) this.time.delayedCall(250 + k * 230, () => {
      const x = 160 + Math.random() * (W - 320), y = 260 + Math.random() * (BW * 0.7);
      fw.setParticleTint(TINT[k % TINT.length]); fw.emitParticleAt(x, y, 36);
      if (k % 2 === 0) audio.play('sfx_fireworks', { volume: 0.45, gap: 0 });
    });
    // 꽃가루 (블록 조각이 위에서 쏟아짐)
    const conf = this.add.particles(0, 0, 'blk_0', { x: { min: 0, max: W }, y: -40, lifespan: 2600, speedY: { min: 380, max: 760 }, speedX: { min: -120, max: 120 }, scale: { start: 0.2, end: 0.12 }, rotate: { min: 0, max: 360 }, frequency: 26, quantity: 2 }).setDepth(87);
    this.time.addEvent({ delay: 120, repeat: 14, callback: () => conf.setTexture(`blk_${Math.floor(Math.random() * 7)}`) });
    this.time.delayedCall(1800, () => conf.stop());
    // 정리 → 테마 바뀜 → 계속
    this.time.delayedCall(2700, () => {
      [...letters, sub, bonus].forEach(t => this.tweens.add({ targets: t, alpha: 0, y: t.y - 60, duration: 300, onComplete: () => t.destroy() }));
      this.time.delayedCall(3200, () => { fw.destroy(); conf.destroy(); });
      if (this.mode === 'classic') this.nextTheme();
      this.busy = this.b.over;
    });
  }
  // AI 가 계산하듯 숫자가 빠르게 돌다가 '이 수의 가치 %' 에 멈춤
  moveScore(x, y, q) {
    const col = q >= 97 ? '#7CFFB2' : q >= 85 ? '#9BE7FF' : q >= 65 ? '#FFE07A' : '#FFB0A0';
    const cx = Phaser.Math.Clamp(x, 170, W - 170), cy = y + 46;
    const c = this.add.container(cx, cy).setDepth(77);
    const bgc = this.add.graphics(); bgc.fillStyle(0x1A0F33, 0.82).fillRoundedRect(-118, -44, 236, 88, 26).lineStyle(2, Phaser.Display.Color.HexStringToColor(col).color, 0.7).strokeRoundedRect(-118, -44, 236, 88, 26);
    const tag = T(this, -84, 0, 'AI', 24, C.sub, { w: 900, ls: 2 });
    const num = T(this, 22, 0, '00%', 48, C.text, { w: 900 });
    c.add([bgc, tag, num]); c.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 140, ease: 'Back.easeOut' });
    // 0.45초 동안 무작위로 돌다가 → 0.25초 동안 목표로 감속 → 착
    let t0 = this.time.now;
    const ev = this.time.addEvent({ delay: 34, loop: true, callback: () => {
      const el = this.time.now - t0;
      if (el < 450) num.setText(`${10 + Math.floor(Math.random() * 90)}%`);
      else if (el < 700) { const k = (el - 450) / 250; num.setText(`${Math.round(q - (1 - k) * (1 - k) * 25 * (Math.random() * 0.6 + 0.4))}%`); }
      else {
        ev.remove(); num.setText(`${q}%`).setColor(col);
        audio.play('sfx_pick', { volume: 0.35, rate: 0.8 + q / 250, gap: 0 });
        this.tweens.add({ targets: num, scale: 1.25, duration: 90, yoyo: true });
        if (q >= 97) { tag.setText('✦').setColor(col); this.burst.setParticleTint(0x7CFFB2); this.burst.emitParticleAt(cx, cy, 10); }
        this.tweens.add({ targets: c, alpha: 0, y: cy - 30, delay: 650, duration: 260, onComplete: () => c.destroy() });
      }
    } });
  }
  clearFx(res, pcx, pcy) {
    const lines = res.lines;
    audio.play(`sfx_clear_${Math.min(4, lines)}`, { volume: 0.6 }); audio.play(`sfx_body_${Math.min(4, lines)}`, { volume: 0.55 });
    if (res.combo >= 2) audio.play(`sfx_combo_${Math.min(8, res.combo - 1)}`, { volume: 0.6 });
    buzz(Math.min(80, 18 + lines * 14));
    this.edgePulse(res.combo, lines);
    for (const rr of res.rows) { this.sweep(W / 2, this.cy(rr), BW, CELL, false, TINT[res.color]); this.beam(pcx, this.cy(rr), false, TINT[res.color]); }
    for (const cc of res.cols) { this.sweep(this.cx(cc), this.BY + BW / 2, CELL, BW, true, TINT[res.color]); this.beam(this.cx(cc), pcy, true, TINT[res.color]); }
    let gemsGot = 0;
    for (const [y, x, col] of res.cleared) {
      const s = this.cells[y][x]; this.cells[y][x] = null;
      const gs = this.gemS[y][x]; this.gemS[y][x] = null;
      const delay = Math.hypot(this.cx(x) - pcx, this.cy(y) - pcy) * 0.3;
      if (gs) { gemsGot++; this.flyGem(gs, delay); }
      if (!s) continue;
      s.setDepth(12);
      // 하얗게 번쩍 → 네 조각으로 깨져 흩어짐
      this.tweens.add({ targets: s, scale: s.scaleX * 1.12, duration: 70, delay, ease: 'Quad.easeOut', onStart: () => s.setTintFill(0xFFFFFF), onComplete: () => {
        this.shatter(s.x, s.y, col, pcx, pcy);
        this.burst.setParticleTint(TINT[col]); this.burst.emitParticleAt(s.x, s.y, 2);
        s.destroy();
      } });
    }
    if (gemsGot) M.track('gems', gemsGot);
    const big = lines >= 2 || res.combo >= 3;
    this.cameras.main.shake(big ? 220 : 110, big ? 0.004 + lines * 0.002 : 0.0025);
    if (res.praise) { audio.play(`sfx_praise_${Math.min(3, res.praise)}`, { volume: 0.4 }); const [w, col] = PRAISE[res.praise]; this.bigWord(w, col, 96 + res.praise * 10); }
    if (res.combo >= 2) this.bigWord(`COMBO ${res.combo}`, C.gold, 64 + Math.min(40, res.combo * 4), this.BY + BW * 0.62);
    if (res.allClear) this.time.delayedCall(260, () => this.allClearShow());
  }
  // 보석이 위쪽 목표 칩으로 날아감
  flyGem(gs, delay) {
    const v = this.goalViews && this.goalViews.find(x => x.g.type === 'gem' && x.g.g === gs.k);
    gs.setDepth(65); this.tweens.killTweensOf(gs);
    if (!v) { this.tweens.add({ targets: gs, alpha: 0, scale: 0, delay, duration: 250, onComplete: () => gs.destroy() }); return; }
    this.tweens.add({ targets: gs, x: v.c.x, y: v.c.y - 18, delay: delay + 80, duration: 520, ease: 'Cubic.easeIn', onComplete: () => {
      gs.destroy(); audio.play('sfx_pick', { volume: 0.4, gap: 30 });
      this.tweens.add({ targets: v.c, scale: 1.12, duration: 80, yoyo: true });
    } });
  }
  // 블록이 네 조각으로 깨져 바깥으로 튀었다가 떨어짐
  shatter(x, y, col, ox, oy) {
    const key = `blk_${col}`, half = 64;
    const away = Math.atan2(y - oy, x - ox), push = 140 + Math.random() * 120;
    for (let q = 0; q < 4; q++) {
      const qx = q % 2, qy = q >> 1;
      const sh = this.add.image(x, y, key).setDisplaySize(CELL, CELL).setDepth(58).setCrop(qx * half, qy * half, half, half);
      const dir = Math.atan2(qy - 0.5, qx - 0.5), a = away * 0.6 + dir * 0.4 + (Math.random() - 0.5) * 0.6;
      const vx = Math.cos(a) * push * (0.8 + Math.random() * 0.5), vy = Math.sin(a) * push - 260 - Math.random() * 180;
      const spin = (Math.random() - 0.5) * 9, t0 = this.time.now, life = 520 + Math.random() * 200;
      this.tweens.addCounter({ from: 0, to: 1, duration: life, onUpdate: tw => {
        const t = tw.getValue() * life / 1000;
        sh.setPosition(x + vx * t, y + vy * t + 1700 * t * t / 2).setRotation(spin * t).setAlpha(1 - tw.getValue() * tw.getValue());
      }, onComplete: () => sh.destroy() });
    }
  }
  // 놓은 자리에서 줄 끝까지 달려가는 빛줄기
  beam(x, y, vertical, tint) {
    // 줄 전체 크기로 만들고, 놓은 자리에서부터 양끝으로 펼쳐짐 (scale 로 늘림 — 판 밖으로 안 나감)
    const L = BW + 20, cx = vertical ? x : W / 2, cy = vertical ? this.BY + BW / 2 : y;
    const core = this.add.rectangle(cx, cy, vertical ? 10 : L, vertical ? L : 10, 0xFFFFFF, 1).setDepth(57).setBlendMode('ADD');
    const glow = this.add.rectangle(cx, cy, vertical ? 46 : L, vertical ? L : 46, tint, 0.5).setDepth(56).setBlendMode('ADD');
    for (const o of [core, glow]) {
      // 시작은 놓은 자리 한 점에서
      const off = vertical ? (y - cy) : (x - cx);
      if (vertical) { o.setScale(1, 0.02); o.y = y; } else { o.setScale(0.02, 1); o.x = x; }
      this.tweens.add({ targets: o, scaleX: 1, scaleY: 1, x: cx, y: cy, duration: 200, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: o, alpha: 0, delay: 170, duration: 260, onComplete: () => o.destroy() });
    }
  }
  sweep(x, y, w, h, vertical, tint) {
    const g = this.add.image(x, y, 'glow').setDepth(14).setBlendMode('ADD').setTint(tint).setAlpha(0.6);
    g.setDisplaySize(vertical ? w * 0.9 : 80, vertical ? 80 : h * 0.9);
    this.tweens.add({ targets: g, displayWidth: vertical ? w * 0.9 : w * 1.05, displayHeight: vertical ? h * 1.05 : h * 0.9, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
  }
  bigWord(str, color, size, y = this.BY + BW * 0.38) {
    const t = T(this, W / 2, y, str, size, color, { w: 900, ls: 2, stroke: '#1A0F33', thick: Math.round(size * 0.1) }).setDepth(80).setScale(0.4).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: y - 80, alpha: 0, delay: 650, duration: 380, onComplete: () => t.destroy() });
  }
  floatText(x, y, str, color, size) {
    const t = T(this, x, y, str, size, color, { w: 900, stroke: '#1A0F33', thick: 6 }).setDepth(75);
    this.tweens.add({ targets: t, y: y - 110, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }
  updateCombo() {
    const b = this.b, on = b.combo >= 2;
    this.hCombo.setText(on ? `COMBO ×${b.combo}` : '').setAlpha(on ? 1 : 0);
    this.comboDots.forEach((dt, i) => dt.setAlpha(on ? (i < COMBO_KEEP - b.miss ? 1 : 0.2) : 0));
  }

  update() {
    if (this.gFill) this.drawGauge();
    if (this.frameG) this.drawComboFx();
    if (this.shown !== this.b.score) {
      this.shown += Math.max(1, Math.ceil((this.b.score - this.shown) * 0.18));
      if (this.shown > this.b.score) this.shown = this.b.score;
      this.hScore.setText(fmt(this.shown));
      if (this.mode === 'classic' && this.b.score > load().best) this.hBest.setText(fmt(this.b.score));
      if (this.mode === 'adv') this.updateGoals();
    }
  }

  goalIntro() {
    const c = this.add.container(W / 2, this.BY + BW / 2).setDepth(90);
    const g = this.add.graphics(); g.fillStyle(0x1A0F33, 0.92).fillRoundedRect(-400, -150, 800, 300, 36).lineStyle(2, 0xFFFFFF, 0.12).strokeRoundedRect(-400, -150, 800, 300, 36); c.add(g);
    c.add(T(this, 0, -90, `레벨 ${this.n}`, 56, C.text, { w: 900 }));
    let x = -((this.b.goals.length - 1) * 220) / 2;
    for (const goal of this.b.goals) {
      if (goal.type === 'gem') { c.add(this.add.image(x - 34, 34, `gem_${goal.g}`).setDisplaySize(80, 80)); c.add(T(this, x + 40, 34, `×${goal.count}`, 44, C.text, { w: 900 })); }
      else if (goal.type === 'score') c.add(T(this, x, 34, `${fmt(goal.target)}점`, 48, C.gold, { w: 900 }));
      else c.add(T(this, x, 34, '그림 블록 모두 지우기', 40, C.pink, { w: 900 }));
      x += 220;
    }
    c.setScale(0.85).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, delay: 1700, duration: 300, onComplete: () => c.destroy() });
  }
  dragHint() {
    const sl = this.slots.find(s => s.piece && this.b.anyFit(s.piece.t.shape)); if (!sl) return;
    const c = this.add.container(sl.x, sl.y).setDepth(90);
    c.add([this.add.circle(0, 0, 42, 0xFFFFFF, 0.3).setStrokeStyle(5, 0xFFFFFF), T(this, W / 2 - sl.x, -150, '조각을 끌어 판에 놓으세요', 40, C.text, { w: 800 })]);
    this.hint = c;
    this.tweens.add({ targets: c.list[0], x: { from: 0, to: W / 2 - sl.x }, y: { from: 0, to: this.BY + BW / 2 - sl.y }, duration: 1200, repeat: -1, repeatDelay: 300, ease: 'Sine.easeInOut' });
  }
  // ── 클래식 도구 줄 (QA 시트 #2 아이템 · #6 광고) ──
  makeTools() {
    const D = 45, y = this.toolY, g = this.add.graphics().setDepth(D - 1);
    g.fillStyle(0x1A0F33, 0.62).fillRoundedRect(36, y - 52, W - 72, 104, 34).lineStyle(2, 0xFFFFFF, 0.14).strokeRoundedRect(36, y - 52, W - 72, 104, 34);
    this.toolBar = this.items.map((it, i) => {
      const x = 160 + i * 232, c = this.add.container(x, y).setDepth(D), bg = this.add.graphics();
      const ic = this.add.image(-74, 0, it.id === 'bomb' ? 'i_bomb' : 'i_line').setDisplaySize(40, 40).setTint(it.id === 'bomb' ? 0xFF9A7A : 0x7FE7FF);
      const nm = T(this, -44, -16, it.name, 26, C.text, { ox: 0, w: 900, shadow: false }), pr = T(this, -44, 18, '', 22, C.gold, { ox: 0, w: 900, shadow: false });
      const bc = this.add.circle(96, -34, 14, 0xFF6F8E).setStrokeStyle(2, 0x1A0F33), bt = T(this, 96, -34, '', 17, '#FFFFFF', { w: 900, shadow: false });
      c.add([bg, ic, nm, pr, bc, bt]); c.setSize(216, 88).setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => c.setScale(0.95)); c.on('pointerout', () => c.setScale(1));
      c.on('pointerup', () => { c.setScale(1); this.useItem(it); });
      return { it, c, bg, pr, bc, bt };
    });
    if (adShown()) this.makeSwapAd(W - 36 - 24 - 190, y);
    this.drawTools();
  }
  drawTools() {
    for (const b of this.toolBar || []) {
      const rest = itemLeft(b.it, this.used), on = this.pick && this.pick.it === b.it;
      b.bg.clear().fillStyle(on ? 0xFF9A7A : 0xFFFFFF, on ? 0.22 : 0.08).fillRoundedRect(-108, -42, 216, 84, 26).lineStyle(on ? 3 : 2, on ? 0xFFD36A : 0xFFFFFF, on ? 1 : 0.2).strokeRoundedRect(-108, -42, 216, 84, 26);
      b.pr.setText(rest > 0 ? `🪙${itemPrice(b.it.sku)}` : '다 썼어요').setColor(rest > 0 ? C.gold : C.dim);
      b.bt.setText(String(rest)); b.bc.setVisible(rest > 0); b.bt.setVisible(rest > 0);
      b.c.setAlpha(rest > 0 ? 1 : 0.45);
    }
  }
  /* 테스트 · 개발 앱 전용 안내 (실서버엔 안 나옴 · bmflow.testOff): 이 기기가 BM 그룹 A(대조군)라 폭탄 · 한 줄이 꺼져 있을 때 판마다 한 번 */
  testNote() {
    window.__testNote = null;
    if (this.items.length || !itemsOn(this.mode, this.bot) || !testOff()) return;
    const c = this.add.container(W / 2, this.BY - 70).setDepth(58), g = this.add.graphics();
    g.fillStyle(0x1A0F33, 0.94).fillRoundedRect(-460, -56, 920, 112, 30).lineStyle(2, 0x7FE7FF, 0.7).strokeRoundedRect(-460, -56, 920, 112, 30);
    const msg = '테스트 안내 · 이 기기는 BM 그룹 A 라 폭탄 · 한 줄이 꺼져 있어요\n원어데이 설정 › 테스트: 게임 안 BM 그룹 › B';
    c.add([g, T(this, 0, 0, msg, 28, '#BFEFFF', { w: 800, lh: 8 })]); c.setAlpha(0); window.__testNote = msg;
    this.tweens.add({ targets: c, alpha: 1, duration: 260 });
    this.tweens.add({ targets: c, alpha: 0, delay: 9000, duration: 400, onComplete: () => c.destroy() });
  }
  // 광고 보고 블록 바꾸기: 아래 조각 3개를 새로 (판마다 1번 · 하루 AD_DAY 번 · 소장자는 광고 없이)
  makeSwapAd(x, y) {
    if (this.swapBtn) this.swapBtn.destroy();
    const own = !!bm.info.owned, dayLeft = swapAdLeft(AD_DAY), ok = !this.swapDone && dayLeft > 0 && adReady();
    const label = this.swapDone ? '블록 바꿈 완료' : !dayLeft ? '오늘 광고 끝' : !adReady() ? '광고 준비 중' : own ? '무료로 블록 바꾸기' : '광고 보고 블록 바꾸기';
    this.swapBtn = btn(this, x, y, 380, 84, label, () => this.swapAd(), { style: 'ad', icon: ok ? (own ? 'i_shuffle' : 'i_film') : null, size: 27, ls: 0 }).setDepth(46);
    this.swapBtn.setEnabled(ok);
    if (ok && !this.swapPulse) { const gl = this.add.image(x, y, 'glow').setTint(0xC77DFF).setBlendMode('ADD').setScale(4.4, 1.4).setAlpha(0.35).setDepth(44); this.swapPulse = gl; this.tweens.add({ targets: gl, alpha: 0.1, duration: 900, yoyo: true, repeat: -1 }); }
    if (!ok && this.swapPulse) { this.swapPulse.destroy(); this.swapPulse = null; }
  }
  async swapAd() {
    if (this.busy || this.paused || this.b.over || this.pick || this.swapDone || !swapAdLeft(AD_DAY)) return;
    this.busy = true; this.cancelPick();
    const run = this.runId = (this.runId || 0) + 1, r = await bm.rewardedAd('blocks_swap');
    if (run !== this.runId || !this.scene.isActive()) return;
    this.busy = false;
    if (!r || !r.ok) { const m = failMsg(r); if (m) toast(this, m, C.sub, this.toolY - 120); this.makeSwapAd(this.swapBtn.x, this.swapBtn.y); return; }
    swapAdUsed(); this.swapDone = true; this.assisted = true;   /* 명예의 전당: 도움 받은 판 */
    track('swap_ad', { game: 'blocks' });
    this.b.redeal(); audio.play('sfx_deal', { volume: 0.6 }); this.fillTray(true); this.analyze();
    this.bigWord('새 블록!', '#E6B8FF', 84, this.trayY - 200);
    this.makeSwapAd(this.swapBtn.x, this.swapBtn.y);
  }
  useItem(it) {
    if (this.busy || this.paused || this.b.over || this.drag) return;
    if (this.pick) { const same = this.pick.it === it; this.cancelPick(); if (same) return; }
    if (itemLeft(it, this.used) <= 0) return toast(this, `${it.name}은 한 판에 ${it.cap}번까지예요`, C.sub, this.toolY - 120);
    if (!this.b.g.some(row => row.some(v => v >= 0))) return toast(this, '판이 비어 있어요 · 지금도 잘하고 있어요!', C.sub, this.toolY - 120);
    // 칸 고르기: 판 위 안내 줄 (+ 한 줄은 가로/세로) · 다시 누르거나 취소 = 그만 (골드 그대로)
    const L = this.add.container(0, 0).setDepth(66), bar = this.add.container(W / 2, this.BY - 66), bg = this.add.graphics();
    bg.fillStyle(0x1A0F33, 0.94).fillRoundedRect(-490, -46, 980, 92, 30).lineStyle(3, 0xFFD36A, 0.9).strokeRoundedRect(-490, -46, 980, 92, 30);
    bar.add([bg, T(this, it.id === 'line' ? -260 : -120, 0, it.id === 'bomb' ? '비울 곳을 눌러요 · 3×3' : '비울 줄을 눌러요', 30, C.text, { w: 900, shadow: false })]);
    this.pick = { it, orient: 'row', L, marks: [] };
    if (it.id === 'line') {
      const tg = (o, x, name) => { const b2 = btn(this, x, -2, 130, 66, name, () => { this.pick.orient = o; this.pick.tg.forEach(t => t.b.setAlpha(t.o === o ? 1 : 0.5)); this.pickMark(this.pick.last); }, { style: 'indigo', size: 26 }); bar.add(b2); return { o, b: b2 }; };
      this.pick.tg = [tg('row', 40, '가로'), tg('col', 180, '세로')]; this.pick.tg[1].b.setAlpha(0.5);
    }
    bar.add(btn(this, 390, -2, 170, 66, '취소', () => this.cancelPick(), { style: 'ghost', size: 26 }));
    L.add(bar);
    this.drawTools();
  }
  cancelPick() { if (!this.pick) return; this.pick.marks.forEach(m => m.destroy()); this.pick.L.destroy(); this.pick = null; this.drawTools(); }
  cellAt(p) { const c = Math.floor((p.x - this.BX) / CELL), r = Math.floor((p.y - this.BY) / CELL); return r >= 0 && c >= 0 && r < N && c < N ? [r, c] : null; }
  pickMark(rc) {
    const pk = this.pick; if (!pk) return; pk.marks.forEach(m => m.destroy()); pk.marks = []; pk.last = rc; if (!rc) return;
    for (const [y, x] of itemArea(pk.it, rc[0], rc[1], pk.orient)) pk.marks.push(this.add.rectangle(this.cx(x), this.cy(y), CELL - 8, CELL - 8, 0xFFD36A, 0.28).setStrokeStyle(4, 0xFFD36A, 0.9).setDepth(15));
  }
  pickHover(p) { const rc = this.cellAt(p); if (rc) this.pickMark(rc); }
  async pickDown(p) {
    const pk = this.pick; if (!pk || this.busy) return;
    if (p.y < this.BY - 20) return;   /* 위 안내 줄 버튼은 그쪽에서 처리 */
    const rc = this.cellAt(p); if (!rc) { if (p.y > this.BY + BW + 20 && Math.abs(p.y - this.toolY) > 60) this.cancelPick(); return; }
    this.pickMark(rc);
    const cells = itemArea(pk.it, rc[0], rc[1], pk.orient);
    if (!cells.some(([y, x]) => this.b.g[y][x] >= 0)) return toast(this, '거기엔 비울 블록이 없어요', C.sub, this.BY - 150);
    const it = pk.it, orient = pk.orient; this.busy = true;
    const run = this.runId = (this.runId || 0) + 1, r = await buyUse(it.sku);
    if (run !== this.runId || !this.scene.isActive()) return;
    this.busy = false;
    if (!r.ok) { const m = failMsg(r); if (m) toast(this, m, C.sub, this.BY - 150); this.cancelPick(); return; }
    this.cancelPick();
    this.used[it.id] = (this.used[it.id] || 0) + 1; this.assisted = true;   /* 명예의 전당: 도움 받은 판 */
    this.applyClear(it, rc, cells, orient);
    this.drawTools();
  }
  // 아이템 효과: 블록이 깨져 흩어짐 (점수 · 콤보 없음) → 판세 다시 계산
  applyClear(it, [r0, c0], cells, orient) {
    const out = this.b.clearCells(cells), ox = this.cx(c0), oy = this.cy(r0);
    audio.play(it.id === 'bomb' ? 'sfx_clear_3' : 'sfx_clear_1', { volume: 0.65 }); buzz(it.id === 'bomb' ? 60 : 30);
    if (it.id === 'bomb') { const ring = this.add.image(ox, oy, 'glow').setTint(0xFF9A7A).setBlendMode('ADD').setScale(0.4).setDepth(57); this.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 420, onComplete: () => ring.destroy() }); this.cameras.main.shake(220, 0.008); }
    else this.beam(ox, oy, orient === 'col', 0x7FE7FF);
    for (const [y, x, col] of out) {
      const s2 = this.cells[y][x]; this.cells[y][x] = null; const gs = this.gemS[y][x]; if (gs) { this.gemS[y][x] = null; gs.destroy(); }
      if (!s2) continue;
      this.shatter(s2.x, s2.y, col, ox, oy); this.burst.setParticleTint(TINT[col]); this.burst.emitParticleAt(s2.x, s2.y, 3); s2.destroy();
    }
    this.floatText(ox, oy - 40, it.id === 'bomb' ? '펑!' : '싹!', '#FFD36A', 64);
    this.analyze(); this.dimUnfit();
  }
  botStep() {
    if (this.busy || this.paused || this.b.over || this.drag) return;
    const m = choose(this.b, 0.8); if (!m) return;
    this.placeAt(m.i, m.r, m.c, this.slots[m.i].piece);
  }

  // ── 응원 선물 (연속 실패 · core/help.js) ──
  //   조건이 맞으면 켜짐/꺼짐 두 그룹 모두 help_eligible(on 1/0) 기록 → 켜짐 그룹만 선물 창 (help_offer → help_take / help_decline)
  checkHelp() {
    const st = { mode: this.mode, n: this.n || 0 };
    const g = M.helpGiftNow(st); if (!g) return null;
    const on = helpOn(), p = { mode: this.mode, n: st.n, moves: g.moves, big: g.big ? 1 : 0 };
    track('help_eligible', { ...p, on: on ? 1 : 0 });
    M.helpShown(st);
    return on ? { ...g, p } : null;
  }
  helpPop(g, after) {
    track('help_offer', g.p);
    this.busy = true;
    const pop = popup(this, '응원 선물', 860, 760, { closable: false, depth: 2000, onBack: () => done(false) });
    const c = pop.content;
    c.add(this.add.image(0, -205, 'i_star').setDisplaySize(96, 96).setTint(0xF5C451));
    c.add(T(this, 0, -120, g.why, 36, C.text, { w: 800 }));
    c.add(T(this, 0, -70, g.big ? '끝까지 포기하지 않는 모습, 멋져요!' : '그 끈기, 충분히 대단해요!', 30, C.sub, { w: 800 }));
    c.add(T(this, 0, 12, `챙겨 드릴게요 — 처음 ${g.moves}수 동안\n줄 지우기 좋은 조각이 나와요`, 32, C.gold, { w: 800, lh: 10 }));
    let closed = false;
    const done = take => {
      if (closed) return; closed = true; pop.close();
      track(take ? 'help_take' : 'help_decline', g.p);
      if (take) { this.b.help = g.moves; this.assisted = true; this.showHelpBadge(); audio.play('sfx_best', { volume: 0.5 }); }
      this.time.delayedCall(200, () => { this.busy = false; after && after(); });
    };
    c.add(btn(this, 0, 155, 520, 130, '받을게요', () => done(true), { style: 'gold', icon: 'i_star', size: 42 }));
    c.add(btn(this, 0, 292, 520, 100, '혼자 해 볼게요', () => done(false), { style: 'ghost', size: 34 }));
    window.__helpPop = { done, g };
  }
  // 받은 선물은 화면에 보이게: '★ 응원 조각 · 남은 N수'
  showHelpBadge() {
    const y = this.toolsOn ? this.trayY + 196 : this.BY + BW + 46;   /* 도구 줄이 있으면 조각 칸 아래 */
    const t = T(this, W / 2, Math.min(H - 30, y), '', 30, C.gold, { w: 800 }).setDepth(40);
    this.helpBadge = t;
    const upd = () => {
      const left = (this.b.help || 0) - this.b.moves;
      if (left <= 0) { ev.remove(); this.tweens.add({ targets: t, alpha: 0, duration: 400, onComplete: () => t.destroy() }); this.helpBadge = null; return; }
      t.setText(`★ 응원 조각 · 남은 ${left}수`);
    };
    const ev = this.time.addEvent({ delay: 250, loop: true, callback: upd }); upd();
  }

  // ── 더 놓을 곳이 없을 때: 이어하기 (가운데 4×4 비우기) → 끝 ──
  //   원어데이 밖: 지금처럼 한 판에 한 번 무료 · 원어데이 안: 최고 기록 근처에서만 권유 (core/cont.js 규칙)
  //   첫 번째 = 광고 1회 또는 🪙20 (같은 크기) · 소장자는 무료 · 두 번째 = 🪙40 · 판당 최대 2번 · 카운트다운 10초
  contState() {
    const d = load(), b = this.b;
    return { mode: this.mode, score: b.score, best: d.best, plays: d.plays, moves: b.moves, n: this.n || 0, progress: advProgress(b.goals) };
  }
  outOfMoves() {
    audio.play('sfx_over', { volume: 0.6 });
    if (this.bot || this.conts >= MAX_CONT) return this.endGame();
    const offer = contOffer(this.contState(), this.conts, bm.info);
    window.__contOffer = offer;
    if (!offer) {
      /* 이어하기를 권하지 않는 막힘: 광고 '위쪽 두 줄 비우기' (테스터 시트 8 · core/cont.js rowsOffer) */
      const ro = rowsOffer(this.contState(), this.conts, this.rowsUsed, rowsAdLeft(ROWS_AD_DAY), this.b.topFilled(ROWS), bm.info);
      window.__rowsOffer = ro;
      return ro ? this.rowsPop(ro) : this.endGame();
    }
    if (offer.kind === 'free') return this.freeContPop();
    this.paidContPop(offer);
  }
  // 원어데이 밖: 예전 그대로
  freeContPop() {
    const pop = popup(this, '놓을 곳이 없어요', 820, 640, { closable: false, depth: 2000 });
    pop.content.add(T(this, 0, -110, '가운데 4×4 칸을 비우고 이어서 할까요?', 34, C.sub, { w: 700 }));
    pop.content.add(T(this, 0, -54, '한 판에 한 번', 28, C.dim, { w: 700 }));
    pop.content.add(btn(this, 0, 70, 520, 130, '이어하기', () => { pop.close(); this.conts++; this.revive(); }, { style: 'gold', icon: 'i_retry', size: 42 }));
    pop.content.add(btn(this, 0, 210, 420, 100, this.mode === 'adv' ? '포기하기' : '끝내기', () => { pop.close(); this.endGame(); }, { style: 'ghost', size: 34 }));
  }
  // 원어데이 안: 칭찬 먼저 → 광고 · 골드 (같은 크기) → 결과 보기 (조용히, 10초 뒤 자동)
  paidContPop(offer) {
    const second = offer.kind === 'second';
    const pop = popup(this, offer.h.praise, 900, 860, { closable: false, depth: 2000 });
    this.contPop = pop;
    const c = pop.content;
    c.add(T(this, 0, -300, offer.h.sub, 36, C.gold, { w: 800 }));
    c.add(T(this, 0, -235, '가운데 4×4 칸을 비우고 이어서 할 수 있어요', 32, C.sub, { w: 800 }));
    // 카운트다운 고리 (멈출 수 있음: 광고 · 확인 창 동안)
    const ring = this.add.graphics(), num = T(this, 0, -110, String(COUNTDOWN), 54, C.text, { w: 200 });
    c.add([ring, num]);
    let left = COUNTDOWN * 1000, hold = false, done = false;
    const draw = () => { ring.clear(); ring.lineStyle(10, 0xFFFFFF, 0.12).strokeCircle(0, -110, 62); ring.lineStyle(10, 0xF5C451, 1).beginPath(); ring.arc(0, -110, 62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (COUNTDOWN * 1000)), false); ring.strokePath(); num.setText(String(Math.ceil(left / 1000))); };
    draw();
    const tick = this.time.addEvent({ delay: 50, loop: true, callback: () => { if (hold || done) return; left -= 50; if (left <= 0) { left = 0; finish(false); } draw(); } });
    const finish = ok => {
      if (done) return; done = true; tick.remove(); this.contPop = null; pop.close();
      if (ok) this.revive(); else this.endGame();
    };
    const btns = [];
    const lock = on => { hold = on; btns.forEach(b => b.setEnabled(!on)); };
    const run = async (fn, gold) => {
      if (hold || done) return;
      lock(true);
      let r; try { r = await fn(); } catch { r = { ok: false, reason: 'error' }; }
      if (done) return;
      if (r && r.ok) { this.conts++; if (gold) this.contGold = true; finish(true); return; }
      lock(false);
      const why = r && r.reason;
      if (why === 'short') toast(this, '골드가 조금 모자라요', C.gold, H * 0.3);
      else if (why === 'limit') { toast(this, '오늘 받을 수 있는 광고 보상을 다 받았어요', C.sub, H * 0.3); if (adB) adB.dead = true; }
      else if (why === 'login') toast(this, '로그인하면 골드를 쓸 수 있어요', C.sub, H * 0.3);
      else if (why && why !== 'cancel') toast(this, '지금은 할 수 없어요', C.sub, H * 0.3);
      btns.forEach(b => { if (b.dead) b.setEnabled(false); });
    };
    let adB = null;
    const BY = 60, BWD = 380, BH = 150;
    if (second) {
      btns.push(btn(this, 0, BY, 560, BH, `🪙 ${offer.gold}  한 번 더`, () => run(() => bm.spend('continue2'), true), { style: 'gold', size: 42, ls: 0 }));
      c.add(T(this, 0, BY + 105, '마지막 이어하기예요', 28, C.dim, { w: 700 }));
    } else if (offer.owner) {
      btns.push(btn(this, 0, BY, 560, BH, '무료로 이어하기', () => run(() => bm.rewardedAd('continue'), false), { style: 'gold', icon: 'i_retry', size: 42 }));
      c.add(T(this, 0, BY + 105, '소장 혜택 · 판마다 한 번', 28, C.dim, { w: 700 }));
    } else {
      const two = offer.ad && offer.gold, x1 = two ? -200 : 0, x2 = two ? 200 : 0;
      if (offer.ad) { adB = btn(this, x1, BY, BWD, BH, '광고 보고', () => run(() => bm.rewardedAd('continue'), false), { style: 'gold', icon: 'i_film', size: 40 }); btns.push(adB); }
      if (offer.gold) btns.push(btn(this, x2, BY, BWD, BH, `🪙 ${offer.gold}`, () => run(() => bm.spend('continue'), true), { style: 'gold', size: 42, ls: 0 }));
      c.add(T(this, 0, BY + 105, '이어하기는 한 판에 두 번까지', 28, C.dim, { w: 700 }));
    }
    c.add(btns);
    const goRes = btn(this, 0, 290, 560, 110, '결과 보기', () => { if (!hold) finish(false); }, { style: 'ghost', size: 36 });
    c.add(goRes); btns.push(goRes);
    pop.cont = { finish, get left() { return left; }, offer };
  }
  /* 막혔을 때 광고 '위쪽 두 줄 비우기' (테스터 시트 8 · 대표 12-03): 비울 두 줄을 판 위에서 밝혀 보여 주고(그림 = 효과) 창은 그 아래에
     칭찬 먼저 → 광고 1회(소장자는 광고 없이) → 결과 보기 (10초 뒤 조용히 결과로) · 판마다 1번 · 하루 ROWS_AD_DAY 번 */
  rowsPop(ro) {
    const top = this.BY + CELL * ROWS, PH = 760, py = Math.min(H - PH / 2 - 20, top + 40 + PH / 2);
    const pop = popup(this, `${this.b.moves}수 동안 잘 버텼어요!`, 900, PH, { closable: false, depth: 2000, y: py, onBack: () => { if (!hold) finish(false); } });
    this.contPop = pop;
    this.lightRows(true);
    const c = pop.content;
    c.add(T(this, 0, -PH / 2 + 160, '위쪽 두 줄을 비우고 이어서 할 수 있어요', 34, C.gold, { w: 820 }));
    const RY = -PH / 2 + 290;
    const ring = this.add.graphics(), num = T(this, 0, RY, String(COUNTDOWN), 50, C.text, { w: 200 });
    c.add([ring, num]);
    let left = COUNTDOWN * 1000, hold = false, done = false;
    const draw = () => { ring.clear(); ring.lineStyle(10, 0xFFFFFF, 0.12).strokeCircle(0, RY, 56); ring.lineStyle(10, 0xF5C451, 1).beginPath(); ring.arc(0, RY, 56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / (COUNTDOWN * 1000)), false); ring.strokePath(); num.setText(String(Math.ceil(left / 1000))); };
    draw();
    const tick = this.time.addEvent({ delay: 50, loop: true, callback: () => { if (hold || done) return; left -= 50; if (left <= 0) { left = 0; finish(false); } draw(); } });
    const finish = ok => {
      if (done) return; done = true; tick.remove(); this.contPop = null; this.lightRows(false); pop.close();
      if (ok) this.clearRows(); else this.endGame();
    };
    const run = this.runId;
    const go = async () => {
      if (hold || done) return;
      hold = true; adB.setEnabled(false); goRes.setEnabled(false);
      let r; try { r = await bm.rewardedAd('blocks_rows'); } catch { r = { ok: false, reason: 'error' }; }
      if (done || run !== this.runId) return;
      if (r && r.ok) {
        rowsAdUsed(); this.rowsUsed = true; this.conts++; this.assisted = true;   /* 판을 살린 횟수에 하나로 셈 · 명예의 전당엔 그대로(assisted 는 기록용) */
        track('rows_ad', { game: 'blocks', via: r.via || 'ad' });
        finish(true); return;
      }
      hold = false; goRes.setEnabled(true);
      const m = failMsg(r); if (m) toast(this, m, C.sub, py - PH / 2 - 60);
      adB.setEnabled(!(r && r.reason === 'limit'));
    };
    const BY = 70;
    const adB = btn(this, 0, BY, 640, 150, ro.owner ? '무료로 두 줄 비우기' : '광고 보고 두 줄 비우기', go, { style: 'gold', icon: ro.owner ? 'i_shuffle' : 'i_film', size: 40 });
    c.add(adB);
    c.add(T(this, 0, BY + 108, `${ro.owner ? '소장 혜택' : '광고 1번'} · 판마다 한 번 · 오늘 ${ro.left}번 남음`, 28, C.dim, { w: 820 }));
    const goRes = btn(this, 0, BY + 240, 560, 110, '결과 보기', () => { if (!hold) finish(false); }, { style: 'ghost', size: 36 });
    c.add(goRes);
    pop.rows = { finish, go, get left() { return left; }, ro };
  }
  /* 비울 줄 밝히기: 어두운 막 위로 그 두 줄의 블록을 올리고 테두리를 깜빡임 */
  lightRows(on) {
    if (this.rowsLit) { this.rowsLit.g.forEach(o => { this.tweens.killTweensOf(o); o.destroy(); }); this.rowsLit.cells.forEach(s => s.active && s.setDepth(10)); this.rowsLit = null; }
    if (!on) return;
    const cells = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < N; c++) { const s = this.cells[r][c]; if (s) { s.setDepth(2001); cells.push(s); } }
    const y = this.BY + CELL * ROWS / 2, bg = this.add.rectangle(W / 2, y, BW + 16, CELL * ROWS + 16, 0x2A1650, 0.92).setDepth(2000.5);
    const fr = this.add.rectangle(W / 2, y, BW + 16, CELL * ROWS + 16).setStrokeStyle(8, 0xF5C451, 1).setDepth(2002);
    this.tweens.add({ targets: fr, alpha: 0.35, duration: 520, yoyo: true, repeat: -1 });
    this.rowsLit = { g: [bg, fr], cells };
  }
  clearRows() {
    this.b.clearTop(ROWS);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < N; c++) {
      const s = this.cells[r][c]; if (s) { this.cells[r][c] = null; this.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 260, delay: c * 30 + r * 60, onComplete: () => s.destroy() }); }
      const gs = this.gemS[r][c]; if (gs) { this.gemS[r][c] = null; gs.destroy(); }
    }
    audio.play('sfx_allclear', { volume: 0.6 });
    this.bigWord('이어서 가요!', '#7CFFB2', 96, this.BY + BW / 2);
    this.fillTray(true); this.updateGoals(); this.analyze();
    this.time.delayedCall(400, () => { this.busy = false; });
  }
  revive() {
    const again = this.revived; this.assisted = true;   /* 명예의 전당: 이어한 판은 도움 받은 판 */
    this.revived = true; this.b.revive();
    for (let r = 2; r < 6; r++) for (let c = 2; c < 6; c++) {
      const s = this.cells[r][c]; if (s) { this.cells[r][c] = null; this.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 260, delay: (r + c) * 30, onComplete: () => s.destroy() }); }
      const gs = this.gemS[r][c]; if (gs) { this.gemS[r][c] = null; gs.destroy(); }
    }
    audio.play('sfx_allclear', { volume: 0.6 });
    this.bigWord(again ? '한 번 더!' : '이어서 가요!', '#7CFFB2', 96, this.BY + BW / 2);
    this.fillTray(true); this.updateGoals(); this.analyze();
    this.time.delayedCall(400, () => { this.busy = false; });
  }
  /* 판 도중 최고 기록을 넘는 순간: 칭찬 + '넘는 만큼 별 보너스' 안내 (QA 시트 #5 — 결과에서만 알던 보너스를 판 안에서도 알게) */
  checkBest() {
    if (this.mode !== 'classic' || this.newBest) return;
    const best = load().best; if (!(best > 0 && this.b.score > best)) return;
    this.newBest = true; audio.play('sfx_best', { volume: 0.6 }); this.voice('record', 3);
    const tip = '최고 기록 갱신! · 넘는 만큼 ★ 보너스'; window.__bestTip = tip;
    toast(this, tip, C.gold, 500);
  }
  endGame() {
    if (this.mode === 'adv') return this.advFail();
    let i = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const s = this.cells[r][c]; if (s) this.time.delayedCall(i++ * 12, () => s.setTint(0x555A78)); }
    this.time.delayedCall(900, () => this.finishClassic());
  }
  finishClassic() {
    const b = this.b, d = load(), prev = d.best;
    d.plays++; M.helpNoteClassic(b.score, b.moves, prev); d.lines += b.lines; d.bestCombo = Math.max(d.bestCombo, b.bestCombo);
    if (b.score > d.best) d.best = b.score;
    if (d.todayBest.date !== M.dayKey()) d.todayBest = { date: M.dayKey(), score: 0 };
    d.todayBest.score = Math.max(d.todayBest.score, b.score);
    const base = roundStars(b.score); d.stars += base; this.roundStars += base;   /* 판 끝 기본 별 조각 (점수 구간) */
    const bonus = M.bestBonus(b.score, prev); if (bonus) { d.stars += bonus; this.roundStars += bonus; }   /* QA 시트 #5: 신기록 갱신 폭에 비례한 별 조각 (200점마다 1 · 2~50) */
    save();
    M.track('games'); M.track('score', b.score);
    const st = this.stats;
    roundOver();
    this.leave('Result', { assisted: this.assisted, conts: this.conts, contGold: this.contGold, stars: this.roundStars, score: b.score, best: d.best, newBest: b.score > prev && b.score > 0, prev, bonus, lines: b.lines, combo: b.bestCombo, moves: b.moves, acc: st.n ? Math.round(st.qSum / st.n) : 0, bestMoves: st.best });
  }
  advWin() {
    audio.play('sfx_best', { volume: 0.8 }); buzz([30, 40, 60]); this.voice('levelclear', 3);
    this.bigWord('LEVEL CLEAR', '#7CFFB2', 110, this.BY + BW / 2);
    const d = load(); d.plays++; d.lines += this.b.lines; save();
    M.advWin(); M.helpNoteAdv(this.n, true, this.b.moves); M.track('adv'); M.track('games'); roundOver();
    this.time.delayedCall(1300, () => afterRound().then(() => this.leave('Adventure', { justWon: true })));
  }
  advFail() {
    M.advLose(); M.helpNoteAdv(this.n, false, this.b.moves); M.track('games'); roundOver();
    const pop = popup(this, `레벨 ${this.n} 실패`, 820, 600, { closable: false, depth: 2000 });
    const left = this.b.goals.map(g => g.type === 'score' ? `${fmt(Math.max(0, g.target - this.b.score))}점` : `${Math.max(0, g.count - g.have)}개`).join(' · ');
    pop.content.add(T(this, 0, -90, `남은 목표 ${left}`, 34, C.sub, { w: 700 }));
    pop.content.add(btn(this, 0, 40, 520, 130, '다시 하기', () => { pop.close(); afterRound().then(() => this.scene.restart({ mode: 'adv', n: this.n })); }, { style: 'gold', icon: 'i_retry', size: 42 }));
    pop.content.add(btn(this, 0, 180, 420, 100, '홈으로', () => { pop.close(); afterRound().then(() => this.leave('Home')); }, { style: 'ghost', icon: 'i_home', size: 34 }));   /* QA 시트 #8: '그림으로' → '홈으로' */
  }
  leave(k, data) { audio.stopMusic(); this.cameras.main.fadeOut(300, 20, 12, 40); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(k, data)); }

  // 뒤로가기 (One a Day): 게임 중이면 일시정지 창
  onBack() { if (this.pick) { this.cancelPick(); return true; } if (!this.b.over && !this.paused) this.pause(); return true; }
  pause() {
    if (this.paused || this.b.over) return;
    this.paused = true;
    this.frozen = this.tweens.getTweens().filter(t => t.isPlaying()); this.frozen.forEach(t => t.pause());
    audio.duck(0.1);
    const pop = popup(this, '일시정지', 760, 700, { closable: false, depth: 2000, onBack: () => resume() });
    const resume = () => { pop.close(); this.time.delayedCall(160, () => { this.paused = false; (this.frozen || []).forEach(t => t.resume()); this.frozen = null; audio.duck(0.34); }); };
    pop.content.add(btn(this, 0, -120, 500, 130, '계속하기', resume, { style: 'gold', icon: 'i_play', size: 42 }));
    pop.content.add(btn(this, 0, 30, 420, 100, '홈으로', () => { pop.close(); this.paused = false; this.leave('Home'); }, { style: 'ghost', icon: 'i_home', size: 34 }));
    const d = load();
    const sI = iconBtn(this, -90, 190, d.sfx ? 'i_sound' : 'i_sound_off', () => { audio.toggleSfx(); sI.icon.setTexture(load().sfx ? 'i_sound' : 'i_sound_off'); }, 110);
    const mI = iconBtn(this, 90, 190, d.music ? 'i_music' : 'i_music_off', () => { audio.toggleMusic(); mI.icon.setTexture(load().music ? 'i_music' : 'i_music_off'); if (load().music) audio.duck(0.1); }, 110);
    pop.content.add([sI, mI]);
  }
}
