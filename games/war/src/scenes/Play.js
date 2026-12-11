// 전투 화면: 지도 · 유닛 선택 → 이동(파란 칸) → 행동(공격 · 점령 · 하차 · 대기) · 기지 생산 · 지휘관 필살기 · 상대 AI 턴
import { W, H } from '../config.js?v=6ad6d0bc53';
import { T, C, fmt, panel, btn, iconBtn, popup, toast } from '../pui.js?v=6ad6d0bc53';
import { audio } from '../audio.js?v=6ad6d0bc53';
import { load, save } from '../save.js?v=6ad6d0bc53';
import * as M from '../meta.js?v=6ad6d0bc53';
import { inOAD, exitToOAD, pushBack } from '../oad.js?v=6ad6d0bc53';
import { Sim, dist, hpOf } from '../core/sim.js?v=6ad6d0bc53';
import { AI, apply } from '../core/ai.js?v=6ad6d0bc53';
import { UNITS, UNIT_ORDER, TERRAIN, COS, FOOT, WEATHER, coInstant, base } from '../core/data.js?v=6ad6d0bc53';
import { MAPS, WAR, campaignMap } from '../core/maps.js?v=6ad6d0bc53';
import { STORY } from '../story.js?v=6ad6d0bc53';
import { TALK, RADIO } from '../talk.js?v=6ad6d0bc53';
import { withSupport, SUPPORT } from '../core/support.js?v=6ad6d0bc53';
import { COLORS, teamColor, paintKey } from '../color.js?v=6ad6d0bc53';
import { undoMode, undoFreeLeft, payUndo, owned, noteResult, track } from '../bmwar.js?v=6ad6d0bc53';
import { mapAdvice, RIVER_HOW } from '../advice.js?v=6ad6d0bc53';
import { runDemo, demoWanted } from '../demo.js?v=6ad6d0bc53';
import { bm } from '../oad_bm.js?v=6ad6d0bc53';

const TOP = 196, BOTTOM = 360;
const ACT_H = 140;   // 행동 단추 높이 (한 손 조작 · 44pt 이상)
const TEAM = { 1: 0x3E7FD8, 2: 0xD9472E }, TEAMS = { 1: 'b', 2: 'r' };
const BLD = { city: 'city', base: 'base', air: 'air', hq: 'hq', port: 'port' };
// 지휘관 테마곡 (Pixabay 곡을 성격별로 나눠 씀)
export const CO_THEME = { ella: 'heroic', jun: 'heroic', leon: 'heroic', bas: 'heroic', viktor: 'epic', titan: 'epic', doo: 'epic', kai: 'epic', marin: 'naval', sora: 'air', iris: 'spy', sera: 'spy', yuki: 'winter', hana: 'cheer', terra: 'cheer', scarlet: 'villain' };
const sleep = (sc, ms) => new Promise(r => sc.time.delayedCall(ms, r));
const SND = { inf: 'sfx_rifle', bazooka: 'sfx_bazooka', recon: 'sfx_mg', ltank: 'sfx_cannon', htank: 'sfx_cannon', arty: 'sfx_cannon', rocket: 'sfx_rocket', aa: 'sfx_mg', heli: 'sfx_mg', truck: 'sfx_mg' };
const MOVE_SND = { foot: 'sfx_move_foot', mech: 'sfx_move_foot', tire: 'sfx_move_car', tread: 'sfx_move_tank', air: 'sfx_move_heli' };

/* 생산 안내(턴 종료 때)를 띄울 범위: 일반 작전 1~4 · 3승 전 */
const BUILD_NUDGE = { stages: 4, wins: 3 };
/* 강 건너는 법 창을 띄울지: 강이 있는 지도 · 아직 못 본 사람 · 내 첫 턴 · 자동 시험 판 아님 */
const riverWanted = sc => !load().tips.river && !sc.auto && !sc.autoplay && sc.s.day === 1 && sc.s.turn === sc.me && mapAdvice(sc.simMap).river && !/[?&]auto(=|&|$)/.test(location.search);
export class PlayScene extends Phaser.Scene {
  constructor() { super('Play'); }
  create(data = {}) {
    const d = load();
    // 판마다 새로 시작 (Phaser 는 같은 화면 객체를 다시 쓰므로 지난 판 값이 남으면 끝나지 않거나 멈춤)
    Object.assign(this, { fogG: null, pendingEvs: null, unloadList: [], ended: false, ending: false, said: {}, talking: false, tileImg: null, seamT: null, wxLayer: null, wxKind: null, wxParts: null, paused: false, winWhy: null, enemySum: null, holdFast: false, dragFrom: null, dragged: false, nextIdx: -1, ghost: null, pending: null, tgts: [], spots: null, spotsCache: null, reach: null, autoAi: null, powers0: 0, captures: 0, hinted: false, powerHintObj: null, frozen: null, pw: null, danger: false, supportShown: false, undoPop: null, endAsk: null, demoOn: false, demoSkip: false, riverHint: false, autoBar: null, buildAsk: 0, riverPop: null });
    this.mode = data.mode || 'free';
    this.map = data.custom || MAPS.find(m => m.id === data.mapId) || WAR.find(m => m.id === data.mapId) || MAPS[0];
    this.simMap = ['campaign', 'daily', 'war'].includes(this.mode) ? campaignMap(this.map) : this.map;
    // 지원 부대 (광고 보급 보너스 · 응원 선물): 새로 시작할 때만 지도에 더함 (이어하기는 저장된 판에 이미 있음)
    this.support = data.support || (data.resume && data.resume.support) || null;
    if (data.support && !data.resume && SUPPORT[data.support] && !['daily', 'war', 'versus'].includes(this.mode)) this.simMap = withSupport(this.simMap, data.support);
    // 보급 상점 보급품 (v0.12): 새로 시작할 때만 · 일반 작전 · 자유 대전(AI)만 — Brief 에서 이미 꺼낸 것
    this.kits = (data.kits || (data.resume && data.resume.kits) || []).filter(k => SUPPORT['kit_' + k]);
    if (this.kits.length && !data.resume && ['campaign', 'free'].includes(this.mode)) for (const k of this.kits) this.simMap = withSupport(this.simMap, 'kit_' + k);
    // 자동 작전 (v0.12 · 같은 작전 2번 실패 + 광고): 아군도 적 AI 와 같은 두뇌가 지휘 · 한 번이라도 켜면 별은 승리 1개까지
    this.autoplay = this.mode === 'campaign' && !!(data.autoplay || (data.resume && data.resume.autoplay)); this.autoUsed = this.autoplay || !!(data.resume && data.resume.autoUsed);
    // 되돌리기: 아군 턴 시작 상태 (화면을 다시 만들어도 이어받음)
    this.snaps = (data.undo && data.undo.snaps) || []; this.undoN = (data.undo && data.undo.n) || 0;
    // 부대 색 (꾸미기): 2인 대전은 파랑 · 빨강 그대로
    this.colorK = this.mode === 'versus' ? 'blue' : teamColor(); TEAM[1] = COLORS[this.colorK].hex;
    this.week = this.mode === 'war' ? (data.week || (data.resume && data.resume.week) || null) : null;   /* 주간 작전(공통 랭킹) — 지휘관 · 판 표를 이어하기에도 */
    this.tagCo = this.week ? null : data.tag || null;
    this.level = data.level || 'normal';
    this.co = (this.week && this.week.co) || data.co || d.co || 'ella';
    this.enemyCo = data.enemyCo || this.map.enemyCo || 'scarlet';
    this.s = new Sim(this.simMap, [null, this.co, this.enemyCo], { limit: data.limit || this.map.par + 8, tag: [null, this.tagCo, data.enemyTag || this.map.enemyTag || null] });
    for (const su of (this.simMap.units || []).filter(u => u.support)) { const u = this.s.unitAt(su.x, su.y); if (u) u.support = 1; }
    this.data0 = data; this.resumed = !!data.resume && !data.undo; this.undone = !!data.undo;
    if (data.resume) { this.s.restore(data.resume.sim); this.captures = data.resume.captures || 0; this.powers0 = data.resume.powers || 0; }
    if (data.undo && data.undo.said) this.said = { ...data.undo.said };
    this.ai = new AI(this.level);
    this.auto = new URLSearchParams(location.search).has('auto');   // 테스트: 아군도 AI
    this.state = 'idle'; this.sel = null; this.busy = false; this.speed = 1; this.powers = this.powers0 || 0; this.captures = this.captures || 0; this.danger = false;
    // 지도 크기: 위 정보 · 아래 패널 사이에 맞춤
    const availH = H - TOP - BOTTOM - 20;
    this.ts = Math.floor(W / this.s.w);                     // 가로를 꽉 채움 (칸이 커짐)
    this.ox = Math.round((W - this.ts * this.s.w) / 2);
    const mapH = this.ts * this.s.h;
    this.oy = mapH <= availH ? Math.round(TOP + 10 + (availH - mapH) / 2) : TOP + 10;
    this.maxScroll = Math.max(0, mapH - availH);            // 넘치는 만큼 위아래로 끌어서 봄
    this.add.rectangle(W / 2, H / 2, W, H, 0x262A14);
    this.drawMap();
    this.hl = this.add.layer().setDepth(20);       // 이동·공격 범위 칸
    this.views = new Map();
    for (const u of this.s.units) this.makeUnit(u);
    this.add.rectangle(W / 2, TOP / 2, W, TOP, 0x262A14).setDepth(48);
    this.add.rectangle(W / 2, H - BOTTOM / 2 + 4, W, BOTTOM + 8, 0x262A14).setDepth(48);
    this.makeHud(); this.makePanel();
    this.input.on('pointerup', p => { if (this.holdFast) { this.holdFast = false; if (this.s.turn === 2 && this.speed < 14) this.speed = 2; } this.tap(p); });
    this.input.on('pointerdown', p => { if (this.s.turn === 2 && this.busy && this.speed < 14) { this.holdFast = true; this.speed = 5; } this.dragFrom = this.maxScroll && p.y > TOP && p.y < H - BOTTOM ? { y: p.y, s: this.cameras.main.scrollY } : null; this.dragged = false; });
    this.input.on('pointermove', p => { if (!this.dragFrom || !p.isDown) return; const dy = p.y - this.dragFrom.y; if (Math.abs(dy) > 14) this.dragged = true; if (this.dragged) this.cameras.main.scrollY = Phaser.Math.Clamp(this.dragFrom.s - dy, 0, this.maxScroll); });
    this.input.on('wheel', (p, o, dx, dy) => { if (this.maxScroll) this.cameras.main.scrollY = Phaser.Math.Clamp(this.cameras.main.scrollY + dy, 0, this.maxScroll); });   /* PC 마우스 휠로 지도 위아래 */
    audio.music('bgm_battle', this);
    this.cameras.main.fadeIn(300, 20, 22, 10);
    window.__play = this;
    const hq = this.s.tiles.findIndex(t => t.t === 'hq' && t.owner === 1); if (hq >= 0) this.follow(hq % this.s.w, (hq / this.s.w) | 0, true);
    this.time.delayedCall(350, () => this.startTurn());
  }

  // 사람이 조작하는 쪽: 2인 대전이면 지금 차례 · 아니면 파랑(1)
  get me() { return this.mode === 'versus' ? this.s.turn : 1; }
  tk(key) { return paintKey(this, key, this.colorK); }   // 아군 그림은 부대 색으로
  get foe() { return this.me === 1 ? 2 : 1; }
  human(p) { return this.mode === 'versus' || p === 1; }
  // 안개 속에서 보이는지 (보는 쪽 = me)
  vis(u) { return !!u && (u.p === this.me || this.s.canSee(this.me, u)); }   // 안개·잠수·은신 모두 canSee 가 판단
  unitSeen(x, y) { const u = this.s.unitAt(x, y); return this.vis(u) ? u : null; }
  // 화면 고정: 위·아래 정보칸과 팝업은 지도를 끌어도 그대로
  // 묶음(container) 안의 버튼도 고정해야 터치 위치가 맞음 (Phaser 는 터치 판정에 자식의 값을 씀) — 버튼이 나중에 추가되므로 매 프레임 확인
  update(time, delta) {
    if (this.wxLayer) this.stepWeather(Math.min(50, delta || 16));
    const fix = o => { if (o.scrollFactorX !== 0) o.setScrollFactor(0); if (o.list) for (const c of o.list) fix(c); };
    for (const o of this.children.list) if (o.scrollFactorX === 0 || (o.depth >= 48 && o.depth <= 50) || o.depth >= 800) fix(o);
  }

  // ── 날씨: 지도 위 비·눈·모래바람 (화면 고정, 입자는 update 에서 움직임) ──
  drawWeather() {
    const w = this.s.weather; if (w === this.wxKind) return;
    this.wxKind = w; if (this.wxLayer) { this.wxLayer.destroy(); this.wxLayer = null; this.wxParts = null; }
    if (w === 'clear') return;
    const top = TOP, bot = H - BOTTOM, c = this.add.container(0, 0).setDepth(47).setScrollFactor(0); this.wxLayer = c;
    c.add(this.add.rectangle(W / 2, (top + bot) / 2, W, bot - top, { rain: 0x1A2A44, snow: 0xFFFFFF, sand: 0xD8A050 }[w], { rain: 0.18, snow: 0.1, sand: 0.22 }[w]));
    const R = Phaser.Math.Between, parts = [];
    const n = { rain: 70, snow: 60, sand: 120 }[w];
    for (let i = 0; i < n; i++) {
      let o;
      if (w === 'rain') o = this.add.rectangle(R(0, W), R(top, bot), 3, R(26, 42), 0xA8C8FF, 0.45).setAngle(12);
      else if (w === 'snow') o = this.add.circle(R(0, W), R(top, bot), R(3, 7), 0xFFFFFF, R(55, 90) / 100);
      else o = this.add.rectangle(R(0, W), R(top, bot), R(10, 28), 4, 0xF6D29A, R(45, 80) / 100);
      o.vx = w === 'rain' ? -0.18 : w === 'snow' ? R(-3, 3) / 100 : R(60, 110) / 100; o.vy = w === 'rain' ? R(110, 150) / 100 : w === 'snow' ? R(8, 16) / 100 : R(-4, 4) / 100;
      o.ph = Math.random() * 6; c.add(o); parts.push(o);
    }
    this.wxParts = { parts, top, bot };
    // 지도 위쪽 가운데 날씨 표
    const label = `${WEATHER[w].name} · ${WEATHER[w].desc}`, chip = this.add.container(W / 2, top + 34).setScrollFactor(0);
    const tx = T(this, 0, 0, label, 24, '#FFF4D8', { w: 900, shadow: false }), bw = Math.min(W - 40, tx.width + 48);
    const bg = this.add.graphics().fillStyle(0x0E1008, 0.62).fillRoundedRect(-bw / 2, -24, bw, 48, 24); chip.add([bg, tx]); c.add(chip);
  }
  stepWeather(dt) {
    const { parts, top, bot } = this.wxParts || {}; if (!parts) return;
    for (const o of parts) {
      o.ph += dt * 0.002; o.x += (o.vx + (this.wxKind === 'snow' ? Math.sin(o.ph) * 0.04 : 0)) * dt; o.y += o.vy * dt;
      if (o.y > bot) o.y = top; if (o.y < top) o.y = bot; if (o.x > W + 20) o.x = -20; if (o.x < -20) o.x = W + 20;
    }
  }
  // 칸이 화면 밖이면 그 칸이 보이게 지도를 옮김
  follow(x, y, now) {
    if (!this.maxScroll) return;
    const cam = this.cameras.main, [, py] = this.xy(x, y), top = cam.scrollY + TOP + this.ts * 0.6, bot = cam.scrollY + H - BOTTOM - this.ts * 0.6;
    if (py >= top && py <= bot) return;
    const to = Phaser.Math.Clamp(py - (TOP + (H - BOTTOM)) / 2, 0, this.maxScroll);
    if (now) cam.scrollY = to; else this.tweens.add({ targets: cam, scrollY: to, duration: 220 / this.speed, ease: 'Sine.easeInOut' });
  }

  // ── 지도 ──
  xy(x, y) { return [this.ox + x * this.ts + this.ts / 2, this.oy + y * this.ts + this.ts / 2]; }
  cell(px, py) { const x = Math.floor((px - this.ox) / this.ts), y = Math.floor((py - this.oy) / this.ts); return this.s.tile(x, y) ? [x, y] : null; }
  drawMap() {
    const s = this.s, ts = this.ts;
    const kind = (x, y) => (s.tile(x, y) || {}).t;
    const roadish = t => ['road', 'bridge', 'city', 'base', 'air', 'hq'].includes(t);
    this.bld = new Map();
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const t = s.tile(x, y), [px, py] = this.xy(x, y);
      let key = `t_${t.t}`, ang = 0;
      if (t.t === 'road') {
        const h = roadish(kind(x - 1, y)) || roadish(kind(x + 1, y)), v = roadish(kind(x, y - 1)) || roadish(kind(x, y + 1));
        key = h && v ? 't_road_x' : 't_road_h'; if (!h && v) ang = 90;
      } else if (t.t === 'river') { key = 't_river_h'; const h = ['river', 'bridge'].includes(kind(x - 1, y)) || ['river', 'bridge'].includes(kind(x + 1, y)); if (!h) ang = 90; }
      else if (t.t === 'bridge') { key = 't_bridge_h'; if (kind(x - 1, y) === 'river' || kind(x + 1, y) === 'river') ang = 90; }
      else if (t.t === 'reef') key = 't_sea';
      else if (t.t === 'pipe' || t.t === 'seam') [key, ang] = this.pipeKey(x, y);
      else if (BLD[t.t]) key = t.t === 'port' ? 't_sea' : 't_plain';
      const im = this.add.image(px, py, key).setDisplaySize(ts + 1, ts + 1).setAngle(ang).setDepth(1);
      (this.tileImg ||= new Map()).set(y * s.w + x, im);
      if (t.t === 'seam') this.drawSeam(x, y);
      if (['plain', 'forest', 'farm', 'wheat', 'sea'].includes(t.t) && (x * 7 + y * 13) % 2) im.setFlipX(true);
      if (t.t === 'reef') { const g = this.add.graphics().setDepth(1.2); for (const [rx, ry, rr] of [[-0.22, -0.12, 0.13], [0.18, 0.05, 0.16], [-0.05, 0.22, 0.1], [0.25, -0.24, 0.08]]) { g.fillStyle(0x6E7468, 1).fillEllipse(px + rx * ts, py + ry * ts, rr * ts * 2.2, rr * ts * 1.5).fillStyle(0xA9AE9C, 1).fillEllipse(px + rx * ts - 3, py + ry * ts - 4, rr * ts * 1.4, rr * ts * 0.8).lineStyle(3, 0xD8F2FF, 0.6).strokeEllipse(px + rx * ts, py + ry * ts + 4, rr * ts * 2.6, rr * ts * 1.6); } }
      if (BLD[t.t]) this.drawBld(x, y);
    }
    // 지형 톤 낮추기 (유닛·건물이 앞으로 나와 보이게)
    this.add.rectangle(this.ox + s.w * ts / 2, this.oy + s.h * ts / 2, s.w * ts, s.h * ts, 0x2A2A18, 0.22).setDepth(1.5);
    // 칸 선
    const g = this.add.graphics().setDepth(2); g.lineStyle(2, 0x1A1C0C, 0.22);
    for (let x = 0; x <= s.w; x++) g.lineBetween(this.ox + x * ts, this.oy, this.ox + x * ts, this.oy + s.h * ts);
    for (let y = 0; y <= s.h; y++) g.lineBetween(this.ox, this.oy + y * ts, this.ox + s.w * ts, this.oy + y * ts);
    g.lineStyle(6, 0x14160A, 0.8).strokeRect(this.ox - 3, this.oy - 3, s.w * ts + 6, s.h * ts + 6);
  }
  // 파이프: 이웃 파이프에 따라 곧은 관 · 꺾인 관 · 교차 (꺾인 관 그림은 오른쪽+아래 연결)
  pipeKey(x, y) {
    const s = this.s, P = (a, b) => ['pipe', 'seam'].includes((s.tile(a, b) || {}).t);
    const L = P(x - 1, y), R = P(x + 1, y), U = P(x, y - 1), D = P(x, y + 1), n = L + R + U + D;
    if (s.tile(x, y).t === 'seam') return ['t_seam_h', (U || D) && !(L || R) ? 90 : 0];
    if (n >= 3) return ['t_pipe_x', 0];
    if (n === 2 && !(L && R) && !(U && D)) return ['t_pipe_l', R && D ? 0 : D && L ? 90 : L && U ? 180 : 270];
    return ['t_pipe_h', (U || D) && !(L || R) ? 90 : 0];
  }
  // 지형이 바뀐 칸 다시 그리기 (부서진 이음매 · 쏜 미사일 기지)
  redrawTile(x, y) {
    const s = this.s, t = s.tile(x, y), i = y * s.w + x, old = this.tileImg.get(i); if (!old) return;
    let key = `t_${t.t}`, ang = 0; if (t.t === 'pipe' || t.t === 'seam') [key, ang] = this.pipeKey(x, y);
    old.setTexture(key).setAngle(ang).setDisplaySize(this.ts + 1, this.ts + 1);
    if (this.seamT && this.seamT.get(i)) { this.seamT.get(i).destroy(); this.seamT.delete(i); }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = s.tile(x + dx, y + dy); if (n && n.t === 'pipe') { const [k2, a2] = this.pipeKey(x + dx, y + dy); this.tileImg.get((y + dy) * s.w + x + dx).setTexture(k2).setAngle(a2).setDisplaySize(this.ts + 1, this.ts + 1); } }
  }
  drawSeam(x, y) {
    const s = this.s, t = s.tile(x, y), i = y * s.w + x, [px, py] = this.xy(x, y); this.seamT ||= new Map();
    if (this.seamT.get(i)) this.seamT.get(i).destroy();
    if (t.t !== 'seam') return;
    const c = this.add.container(px + this.ts * 0.28, py - this.ts * 0.3).setDepth(3);
    c.add([this.add.circle(0, 0, this.ts * 0.17, 0x2B2416, 0.9).setStrokeStyle(3, 0xFFD45A), T(this, 0, 1, `${Math.ceil(t.hp / 10)}`, Math.round(this.ts * 0.2), '#FFE27A', { w: 900, shadow: false })]);
    this.seamT.set(i, c);
  }
  drawBld(x, y) {
    const t = this.s.tile(x, y), [px, py] = this.xy(x, y), ts = this.ts;
    const key = this.tk(`b_${BLD[t.t]}_${t.owner === 1 ? 'b' : t.owner === 2 ? 'r' : 'n'}`);
    let v = this.bld.get(`${x},${y}`);
    if (!v) { v = this.add.container(px, py).setDepth(4 + y * 0.01); v.plate = this.add.graphics(); v.img = this.add.image(0, ts * 0.4, key).setOrigin(0.5, 1); v.bar = this.add.graphics().setPosition(px, py).setDepth(30); v.add([v.plate, v.img]); this.bld.set(`${x},${y}`, v); }
    v.img.setTexture(key); const sc = ts * 0.92 / Math.max(v.img.width, v.img.height * 0.95); v.img.setScale(sc);
    const pc = t.owner === 1 ? TEAM[1] : t.owner === 2 ? TEAM[2] : 0x8C8C78;
    v.plate.clear().fillStyle(pc, t.owner ? 0.55 : 0.35).fillRoundedRect(-ts * 0.46, -ts * 0.46, ts * 0.92, ts * 0.92, ts * 0.14).lineStyle(4, pc, t.owner ? 0.95 : 0.5).strokeRoundedRect(-ts * 0.46, -ts * 0.46, ts * 0.92, ts * 0.92, ts * 0.14);
    v.bar.clear();
    if (t.cap < 20) { const w = ts * 0.8; v.bar.fillStyle(0x000000, 0.6).fillRoundedRect(-w / 2, -ts * 0.48, w, 12, 6).fillStyle(0xFFD45A, 1).fillRoundedRect(-w / 2, -ts * 0.48, w * (1 - t.cap / 20), 12, 6); }
  }

  // ── 유닛 ──
  // 유닛: 칸보다 크게 서 있는 말 + 흰 외곽선 + 팀 색 원판 + 큰 체력 배지 + 행동 상태(✓ · 발밑 빛)
  makeUnit(u) {
    const [px, py] = this.xy(u.x, u.y), ts = this.ts, c = this.add.container(px, py).setDepth(10 + u.y * 0.01);
    const key = this.tk(`u_${u.type}_${TEAMS[u.p]}`), foot = ts * 0.4;
    const glow = this.add.ellipse(0, foot - ts * 0.04, ts * 0.98, ts * 0.36, 0xFFF2A0, 0).setBlendMode('ADD');
    const ring = this.add.ellipse(0, foot - ts * 0.04, ts * 0.86, ts * 0.3, TEAM[u.p], 0.9).setStrokeStyle(3, 0xFFFFFF, 0.9);
    const probe = this.textures.get(key).getSourceImage();
    const k = Math.min(ts * 1.25 / probe.width, ts * 0.98 / probe.height);
    // 흰 외곽선: 같은 그림을 흰색으로 칠해 네 방향으로 살짝 밀어 깔기
    const outline = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1.5, -1.5], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5]].map(([dx, dy]) => this.add.image(dx * 1.4, foot + dy * 1.4, key).setOrigin(0.5, 1).setScale(k).setTintFill(0xFFFFFF));
    const img = this.add.image(0, foot, key).setOrigin(0.5, 1).setScale(k); img.base = k;
    if (UNITS[u.type].dom === 'air') { const lift = ts * 0.2; [img, ...outline].forEach(o => { o.y -= lift; this.tweens.add({ targets: o, y: o.y - 6, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }); }
    const hp = this.add.container(ts * 0.3, -ts * 0.28);
    const hpBg = this.add.circle(0, 0, ts * 0.18, 0x111111, 0.95).setStrokeStyle(4, 0xFFFFFF);
    const hpT = T(this, 0, 1, '', Math.round(ts * 0.25), '#FFFFFF', { w: 900, shadow: false });
    hp.add([hpBg, hpT]);
    const done = T(this, -ts * 0.32, -ts * 0.28, '✓', Math.round(ts * 0.3), '#FFFFFF', { w: 900, stroke: '#14160A', thick: 6 }).setVisible(false);
    const cargo = this.add.image(-ts * 0.32, -ts * 0.3, this.tk('u_inf_' + TEAMS[u.p])).setScale(k * 0.5).setVisible(false);
    c.add([glow, ring, ...outline, img, hp, done, cargo]);
    Object.assign(c, { img, outline, ring, glow, hp, hpBg, hpT, doneT: done, cargo, uid: u.id });
    this.views.set(u.id, c); this.syncUnit(u);
    return c;
  }
  face(c, u, dx) { if (!dx) return; const right = dx > 0, f = u.p === 1 ? !right : right; c.img.setFlipX(f); c.outline.forEach(o => o.setFlipX(f)); }
  syncUnit(u) {
    const c = this.views.get(u.id); if (!c) return;
    c.setVisible(!u.inside && this.vis(u));
    const n = hpOf(u); c.hp.setVisible(n < 10); c.hpT.setText(n);
    c.hpBg.setFillStyle(n <= 3 ? 0xD9301E : n <= 6 ? 0xE8A21C : 0x111111, 0.95);
    c.cargo.setVisible(u.cargo.length > 0);
    c.setAlpha(u.dive ? 0.6 : 1);
    const U = UNITS[u.type], mine = u.p === this.me, lowF = mine && U.fuel != null && U.day && u.fuel <= U.day * 2, noA = mine && U.ammo != null && u.ammo === 0;
    const tags = [u.dive ? (u.type === 'sub' ? '잠수' : '은신') : '', lowF ? '연료!' : '', noA ? '탄약!' : ''].filter(Boolean).join(' · ');
    if (tags && !c.diveT) { c.diveT = T(this, 0, -this.ts * 0.56, '', Math.round(this.ts * 0.2), '#BFE6FF', { w: 900, stroke: '#0A1830', thick: 6 }); c.add(c.diveT); }
    if (c.diveT) c.diveT.setVisible(!!tags).setText(tags).setColor(lowF || noA ? '#FFB54A' : '#BFE6FF');
    const myTurn = this.human(this.s.turn) && u.p === this.s.turn, dim = u.done && myTurn, ready = !u.done && myTurn && !this.s.over;
    c.img.setTint(dim ? 0x808080 : 0xFFFFFF); c.outline.forEach(o => o.setAlpha(dim ? 0.35 : 0.95));
    c.ring.setAlpha(dim ? 0.35 : 0.9); c.doneT.setVisible(dim);
    // 행동할 수 있는 아군: 발밑이 은은하게 숨 쉼
    if (ready && !c.pulse) { c.glow.setAlpha(0.15); c.pulse = this.tweens.add({ targets: c.glow, alpha: 0.55, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
    if (!ready && c.pulse) { c.pulse.stop(); c.pulse = null; c.glow.setAlpha(0); }
  }
  syncAll() { this.drawWeather(); for (const u of this.s.units) { if (!this.views.has(u.id)) this.makeUnit(u); this.syncUnit(u); } for (const [id, c] of this.views) if (!this.s.unit(id)) { c.destroy(); this.views.delete(id); } this.drawFog(); this.updateHud(); }
  // 안개: 보이지 않는 칸을 어둡게
  drawFog() {
    if (!this.s.fog) { if (this.fogG) this.fogG.clear(); return; }
    if (!this.fogG) this.fogG = this.add.graphics().setDepth(9);
    const g = this.fogG.clear(), ts = this.ts, v = this.s.visible(this.me);
    g.fillStyle(0x0A0E08, 0.55);
    for (let y = 0; y < this.s.h; y++) for (let x = 0; x < this.s.w; x++) if (!v.has(y * this.s.w + x)) g.fillRect(this.ox + x * ts, this.oy + y * ts, ts, ts);
  }

  // ── 위 정보 ──
  makeHud() {
    const D = 50, d = load();
    this.add.existing(panel(this, W / 2, 96, W - 24, 176, { r: 26 })).setDepth(D - 1);
    const face = this.add.image(96, 96, `co_${this.co}`).setDepth(D); face.setScale(130 / Math.max(face.width, face.height));
    const fm = this.make.graphics().setScrollFactor(0); fm.fillCircle(96, 96, 62); face.setMask(fm.createGeometryMask());
    this.coRing = this.add.circle(96, 96, 64).setStrokeStyle(5, TEAM[1]).setDepth(D);
    this.coFace = face; this.coName = T(this, 176, 58, COS[this.co].name, 32, C.text, { ox: 0, w: 900 }).setDepth(D);
    this.pwBarBg = this.add.graphics().setDepth(D); this.pwBar = this.add.graphics().setDepth(D);
    this.pwT = T(this, 176, 132, '', 24, C.sub, { ox: 0, w: 800 }).setDepth(D);
    this.pwBtn = btn(this, 330, 132, 170, 64, '필살기', () => this.usePower(), { style: 'gold', size: 24 }).setDepth(D).setVisible(false);
    this.dayT = T(this, W / 2 + 70, 60, '', 40, C.text, { w: 900, ls: 1 }).setDepth(D);
    this.turnT = T(this, W / 2 + 70, 112, '', 26, C.gold, { w: 900 }).setDepth(D);
    this.fundT = T(this, W - 140, 60, '', 34, C.gold, { ox: 1, w: 900 }).setDepth(D);
    this.add.image(W - 290, 60, 'i_star').setDisplaySize(34, 34).setTint(0xFFD45A).setDepth(D).setVisible(false);
    this.enT = T(this, W - 140, 112, '', 24, C.sub, { ox: 1, w: 800 }).setDepth(D);
    iconBtn(this, W - 72, 96, 'i_pause', () => this.pause(), 92).setDepth(D);
    // 교대 지휘관: 얼굴 옆 작은 원 (누르면 교대)
    this.tagFace = this.add.image(150, 150, 'co_ella').setDepth(D).setVisible(false);
    const tm = this.make.graphics().setScrollFactor(0); tm.fillCircle(150, 150, 30); this.tagFace.setMask(tm.createGeometryMask());
    this.tagRing = this.add.circle(150, 150, 32).setStrokeStyle(4, 0xFFD45A).setDepth(D).setVisible(false).setInteractive({ useHandCursor: true });
    this.tagRing.on('pointerup', () => this.askSwap());
  }
  askSwap() {
    const s = this.s, me = this.me, t2 = s.tag[me]; if (!t2 || this.busy || !this.human(s.turn)) return;
    const co = COS[t2], ok = s.canSwap(me), k = Math.floor(Math.min(1, s.tagPow[me] / co.need) * 100);
    const p = popup(this, '지휘관 교대', 820, 640);
    const im = this.add.image(-250, -60, `co_${t2}`); im.setScale(260 / im.height); p.content.add(im);
    p.content.add(T(this, -90, -150, `${co.name} · ${co.title}`, 32, C.text, { ox: 0, w: 900 }));
    p.content.add(T(this, -90, -100, co.desc, 24, C.sub, { ox: 0, w: 800, wrap: 440 }));
    p.content.add(T(this, -90, -30, `필살기 게이지 ${k}%`, 24, C.gold, { ox: 0, w: 800 }));
    p.content.add(T(this, 0, 90, ok ? '교대하면 이번 턴부터 이 지휘관의 특성이 적용돼요' : s.swapped[me] ? '이번 턴에는 이미 교대했어요' : '턴을 시작하고 아무것도 하기 전에만 교대할 수 있어요', 24, ok ? C.text : C.pink, { w: 800, wrap: 700 }));
    p.content.add(btn(this, 0, 210, 460, 110, ok ? '지금 교대' : '닫기', () => { p.close(); if (ok) { s.swap(); this.drain().then(() => this.updateHud()); } }, { style: ok ? 'gold' : 'ghost', size: 32 }));
  }
  updateHud() {
    const s = this.s, me = this.me, foe = this.foe, coK = s.cos[me], co = COS[coK], k = Math.min(1, s.power[me] / co.sneed), kn = co.need / co.sneed;
    if (this.coFace.texture.key !== `co_${coK}`) { this.coFace.setTexture(`co_${coK}`); this.coFace.setScale(130 / Math.max(this.coFace.width, this.coFace.height)); this.coName.setText(co.name); }
    this.coRing.setStrokeStyle(5, TEAM[me]);
    if (this.state === 'idle' && !this.sel) this.showInfo(null);
    const t2 = s.tag[me]; this.tagFace.setVisible(!!t2); this.tagRing.setVisible(!!t2);
    if (t2 && this.tagFace.texture.key !== `co_${t2}`) { this.tagFace.setTexture(`co_${t2}`); this.tagFace.setScale(64 / Math.max(this.tagFace.width, this.tagFace.height) * 1.4); }
    if (t2) this.tagRing.setStrokeStyle(4, s.canSwap(me) && this.human(s.turn) ? 0xFFD45A : 0x777766);
    this.dayT.setText(`DAY ${s.day} / ${s.limit}`);
    const vs = this.mode === 'versus';
    this.turnT.setText((vs ? (s.turn === 1 ? '파랑 차례' : '빨강 차례') : s.turn === 1 ? '아군 턴' : '적군 턴')).setColor(s.turn === 1 ? C.blue : C.red);
    this.fundT.setText(`자금 ${fmt(s.funds[me])}`);
    this.enT.setText(`${vs ? '상대' : '적'} 자금 ${s.fog ? '?' : fmt(s.funds[foe])} · 건물 ${s.props(me)}:${s.props(foe)}`);
    // 게이지: 필살기 칸 · 초필살기 칸 (눈금)
    this.pwBarBg.clear().fillStyle(0x000000, 0.5).fillRoundedRect(176, 92, 230, 16, 8).fillStyle(0xFFFFFF, 0.8).fillRect(176 + 230 * kn - 1, 88, 3, 24);
    this.pwBar.clear().fillStyle(s.powerOn[me] ? 0xFF8A3D : k >= 1 ? 0xFF6A3D : k >= kn ? 0xFFD45A : 0x8EC2FF, 1).fillRoundedRect(176, 92, Math.max(16, 230 * k), 16, 8);
    const ready = this.human(s.turn) && s.powerReady(me, 1) && !this.busy, sup = ready && s.powerReady(me, 2);
    this.pwBtn.setVisible(ready).setLabel(sup ? '초필살기' : '필살기'); this.pwT.setVisible(!ready).setText(s.powerOn[me] ? `${s.powerOn[me] === 2 ? co.superp : co.power} 발동 중!` : `필살기 ${Math.floor(Math.min(1, k / kn) * 100)}%`);
    if (this.endBtn) this.endBtn.setEnabled(this.human(s.turn) && !this.busy);
    this.updateIdle();
  }

  // ── 아래 패널: 지형 · 유닛 정보 · 행동 버튼 ──
  makePanel() {
    const y0 = H - BOTTOM / 2 - 6, D = 50;
    this.add.existing(panel(this, W / 2, y0, W - 24, BOTTOM - 16, { r: 26 })).setDepth(D - 1);
    this.info = this.add.container(0, 0).setDepth(D);
    this.acts = this.add.container(0, 0).setDepth(D);
    this.endBtn = btn(this, W - 150, H - 82, 250, 104, '턴 종료', () => this.askEnd(), { style: 'red', size: 34 }).setDepth(D);
    this.nextBtn = btn(this, 170, H - 82, 290, 104, '다음 유닛', () => this.nextUnit(), { style: 'olive', size: 30 }).setDepth(D);
    this.dangerBtn = btn(this, 470, H - 82, 270, 104, '위험 지역', () => this.toggleDanger(), { style: 'ghost', size: 30 }).setDepth(D);
    // 한 턴 되돌리기 (원어데이 안 · 캠페인 · 자유 대전만 — 순위 경쟁 판엔 없음)
    this.undoBtn = undoMode(this.mode) && !this.auto ? btn(this, 705, H - 82, 170, 104, '되돌리기', () => this.askUndo(), { style: 'ghost', size: 26 }).setDepth(D) : null;
    this.skipBtn = btn(this, W / 2, H - 82, 420, 104, '적 턴 건너뛰기 ▶▶', () => { this.speed = 14; this.skipBtn.setVisible(false); }, { style: 'ghost', size: 30 }).setDepth(D).setVisible(false);
    this.dangerLayer = this.add.layer().setDepth(19);
    this.showInfo(null);
  }
  // 현황판: 양쪽 지휘관 얼굴 · 필살기 게이지 · 유닛·건물 수 (적 필살기가 차면 경고)
  dashboard(y0) {
    const s = this.s, me = this.me, foe = this.foe, my = this.human(s.turn);
    this.info.add(T(this, W / 2, y0 + 4, my ? '유닛을 눌러 이동 · 기지·비행장·항구를 누르면 생산' : s.turn === me ? '' : '상대가 움직이는 중…', 22, C.sub, { w: 800 }));
    const side = (p, right) => {
      const co = s.cos[p], C0 = COS[co], cx = right ? W - 104 : 104, cy = y0 + 100, k = Math.min(1, s.power[p] / C0.sneed), kn = C0.need / C0.sneed;
      const fr = this.add.graphics(); fr.fillStyle(0x14160A, 0.9).fillRoundedRect(cx - 56, cy - 56, 112, 112, 18).lineStyle(4, p === 1 ? 0x5AA8FF : 0xFF6A55, 1).strokeRoundedRect(cx - 56, cy - 56, 112, 112, 18); this.info.add(fr);
      const im = this.add.image(cx, cy, `co_${co}`), fw = im.width; im.setCrop(0, 0, fw, fw * 0.92).setOrigin(0.5, (fw * 0.46) / im.height).setScale(104 / fw); this.info.add(im);
      const ox = right ? 1 : 0, tx = right ? cx - 76 : cx + 76, sign = right ? -1 : 1;
      this.info.add(T(this, tx, cy - 40, `${C0.name}${s.tag[p] ? ` +${COS[s.tag[p]].name}` : ''}`, 28, p === 1 ? C.blue : C.red, { ox, w: 900 }));
      const bw = 280, bx = right ? tx - bw : tx, g = this.add.graphics();
      g.fillStyle(0x000000, 0.5).fillRoundedRect(bx, cy - 12, bw, 16, 8).fillStyle(s.powerOn[p] ? 0xFF8A3D : k >= 1 ? 0xFF6A3D : k >= kn ? 0xFFD45A : 0x8EC2FF, 1).fillRoundedRect(right ? bx + bw - Math.max(16, bw * k) : bx, cy - 12, Math.max(16, bw * k), 16, 8).fillStyle(0xFFFFFF, 0.8).fillRect(right ? bx + bw - bw * kn : bx + bw * kn - 1, cy - 16, 3, 24);
      this.info.add(g);
      const units = s.mine(p).length, seeAll = p === me || !s.fog;
      this.info.add(T(this, tx, cy + 30, `유닛 ${seeAll ? units : '?'} · 건물 ${s.props(p)}`, 22, C.text, { ox, w: 800 }));
      if (p !== me && s.powerReady(p, 1)) { const w2 = T(this, tx, cy + 62, s.powerReady(p, 2) ? '⚠ 초필살기 준비됨!' : '⚠ 필살기 준비됨!', 22, '#FF8A70', { ox, w: 900 }); this.info.add(w2); this.tweens.add({ targets: w2, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 }); }
      else if (s.powerOn[p]) this.info.add(T(this, tx, cy + 62, `${s.powerOn[p] === 2 ? C0.superp : C0.power} 발동 중`, 22, C.gold, { ox, w: 900 }));
      else this.info.add(T(this, tx, cy + 62, `필살기 ${Math.floor(Math.min(1, k / kn) * 100)}%`, 20, C.sub, { ox, w: 800 }));
    };
    side(me, false); side(foe, true);
    this.info.add(T(this, W / 2, y0 + 100, 'VS', 34, C.gold, { w: 900, ls: 2 }));
  }
  showInfo(x, y) {
    this.info.removeAll(true);
    const y0 = H - BOTTOM + 34, ix = 48;
    if (x == null) return this.dashboard(y0);
    const t = this.s.tile(x, y), tr = TERRAIN[t.t], u = this.unitSeen(x, y);
    // 지형
    const tk = BLD[t.t] ? this.tk(`b_${BLD[t.t]}_${t.owner === 1 ? 'b' : t.owner === 2 ? 'r' : 'n'}`) : `t_${t.t === 'road' ? 'road_h' : t.t === 'river' ? 'river_h' : t.t === 'bridge' ? 'bridge_h' : t.t === 'reef' ? 'sea' : t.t}`;
    const ti = this.add.image(ix + 56, y0 + 56, tk); ti.setScale(104 / Math.max(ti.width, ti.height)); this.info.add(ti);
    this.info.add(T(this, ix + 124, y0 + 22, tr.name, 30, C.text, { ox: 0, w: 900 }));
    for (let k = 0; k < 4; k++) this.info.add(T(this, ix + 124 + k * 30, y0 + 62, '★', 28, k < tr.def ? C.gold : '#4A4A30', { ox: 0, w: 900, shadow: false }));
    this.info.add(T(this, ix + 250, y0 + 62, `방어 ${tr.def}`, 24, C.sub, { ox: 0, w: 800 }));
    const RULE = { river: '보병만 걸어서 건넘 · 차량은 다리로', mountain: '보병만 오름 · 차량은 못 감', sea: '배 · 하늘 유닛만', bridge: '차량도 강을 건너는 곳', reef: '배 · 하늘 유닛만 · 숨기 좋음', beach: '상륙정이 내리는 곳' }[t.t];
    if (RULE && !tr.prop && !u) this.info.add(T(this, ix + 124, y0 + 98, RULE, 22, C.cyan, { ox: 0, w: 800 }));
    if (tr.prop) this.info.add(T(this, ix + 124, y0 + 98, `${t.owner === this.me ? '아군' : t.owner ? '적군' : '중립'}${t.cap < 20 ? ` · 점령 ${20 - t.cap}/20` : ''}`, 24, t.owner === 1 ? C.blue : t.owner === 2 ? C.red : C.sub, { ox: 0, w: 800 }));
    // 유닛
    if (u) {
      const U = UNITS[u.type], ux = 400;
      const ui = this.add.image(ux + 60, y0 + 60, this.tk(`u_${u.type}_${TEAMS[u.p]}`)); ui.setScale(124 / Math.max(ui.width, ui.height)); this.info.add(ui);
      this.info.add(T(this, ux + 132, y0 + 20, `${U.name}`, 32, u.p === 1 ? C.blue : C.red, { ox: 0, w: 900 }));
      const n = hpOf(u), hb = this.add.graphics(); hb.fillStyle(0x000000, 0.5).fillRoundedRect(ux + 132, y0 + 46, 260, 18, 9).fillStyle(n <= 3 ? 0xD9301E : n <= 6 ? 0xE8A21C : 0x6FCB4A, 1).fillRoundedRect(ux + 132, y0 + 46, Math.max(18, 26 * n), 18, 9); this.info.add(hb);
      this.info.add(T(this, ux + 402, y0 + 55, `${n}/10`, 24, C.text, { ox: 0, w: 900 }));
      this.info.add(T(this, ux + 132, y0 + 86, `이동 ${this.s.moveOf(u)}${U.range ? ` · 사거리 ${this.s.rangeOf(u).join('~')}` : U.carry ? ` · 수송 ${u.cargo.length}/${U.carry.n}` : ''}`, 24, C.text, { ox: 0, w: 800 }));
      const sup = [U.fuel != null ? `연료 ${u.fuel}/${U.fuel}${U.day ? ` (매일 -${U.day})` : ''}` : '', U.ammo != null ? `탄약 ${u.ammo}/${U.ammo}` : ''].filter(Boolean).join(' · ');
      if (sup) this.info.add(T(this, ux + 132, y0 + 114, sup, 20, (U.fuel != null && U.day && u.fuel <= U.day * 2) || u.ammo === 0 ? '#FFB54A' : C.sub, { ox: 0, w: 800 }));
      // 상성: 강한 상대 · 조심할 상대 (각 2종)
      const others = UNIT_ORDER.filter(t => UNITS[t].range);
      const strong = others.slice().sort((a, b) => base(u.type, b) - base(u.type, a)).slice(0, 2).filter(t => base(u.type, t) >= 55);
      const weak = others.slice().sort((a, b) => base(b, u.type) - base(a, u.type)).slice(0, 2).filter(t => base(t, u.type) >= 55);
      let cx = 48;
      const chip = (label, list, col) => { if (!list.length) return; this.info.add(T(this, cx, y0 + 140, label, 22, col, { ox: 0, w: 900 })); cx += 88; for (const t of list) { const im = this.add.image(cx + 26, y0 + 138, `u_${t}_${u.p === 1 ? 'r' : 'b'}`); im.setScale(52 / Math.max(im.width, im.height)); this.info.add(im); this.info.add(T(this, cx + 58, y0 + 140, UNITS[t].name, 22, C.text, { ox: 0, w: 800 })); cx += 70 + UNITS[t].name.length * 22; } cx += 20; };
      chip('강함 ▲', strong, '#9BE07A'); chip('조심 ▼', weak, '#FF8A7A');
    }
  }
  setActs(list) {
    this.acts.removeAll(true);
    [this.endBtn, this.nextBtn, this.dangerBtn, this.undoBtn].forEach(b => b && b.setVisible(!list));
    if (!list) { this.updateIdle(); return; }
    /* 행동 줄 (11-29 QA 허스키 12 · 한 손 조작): 왼쪽부터 채우던 것 → 오른쪽 아래(엄지 자리)에 붙여 고정 · 차례는 그대로(취소 · 뒤로가 오른쪽 끝)
       높이 ACT_H = 폴드 접힘 344 폭에서도 44pt 이상 (W 1080 → 1pt = 3.14) */
    const n = list.length, w = Math.min(240, (W - 80 - (n - 1) * 16) / n), y = H - 24 - ACT_H / 2, x0 = W - 40 - n * w - (n - 1) * 16;
    list.forEach(([label, fn, style], i) => this.acts.add(btn(this, x0 + w / 2 + i * (w + 16), y, w, ACT_H, label, fn, { style: style || 'olive', size: 34 })));
  }

  // 다음 유닛 · 위험 지역
  updateIdle() {
    if (!this.nextBtn) return;
    const left = this.s.mine(this.me).filter(u => !u.done && !u.inside).length, h = this.human(this.s.turn);
    this.nextBtn.setLabel(left ? `다음 유닛 ${left}` : '모두 완료').setEnabled(left > 0 && h && !this.busy);
    this.dangerBtn.setEnabled(h && !this.busy);
    if (this.undoBtn) this.undoBtn.setEnabled(h && !this.busy && this.snaps.length > 0);
  }
  nextUnit() {
    if (this.busy || !this.human(this.s.turn)) return;
    if (this.busy || !this.human(this.s.turn)) return;
    const list = this.s.mine(this.me).filter(u => !u.done && !u.inside).sort((a, b) => a.y - b.y || a.x - b.x);
    if (!list.length) return;
    this.nextIdx = ((this.nextIdx ?? -1) + 1) % list.length;
    const u = list[this.nextIdx]; this.follow(u.x, u.y); this.showInfo(u.x, u.y); this.select(u);
    const c = this.views.get(u.id); if (c) this.tweens.add({ targets: c, scale: 1.18, duration: 120, yoyo: true });
  }
  toggleDanger() { this.danger = !this.danger; this.dangerBtn.setLabel(this.danger ? '위험 지역 끄기' : '위험 지역'); this.drawDanger(); }
  // 적 전부의 다음 턴 공격 범위 (빨간 그물)
  drawDanger() {
    this.dangerLayer.removeAll(true);
    if (!this.danger || !this.human(this.s.turn)) return;
    const set = new Set();
    for (const e of this.s.units) {
      if (e.p === this.me || e.inside || !this.vis(e)) continue; const r = this.s.rangeOf(e); if (!r) continue;
      const from = UNITS[e.type].indirect ? [[e.x, e.y]] : [...this.s.reach(e).values()].filter(v => v.stop).map(v => [v.x, v.y]);
      for (const [fx, fy] of from) for (let dx = -r[1]; dx <= r[1]; dx++) for (let dy = -r[1]; dy <= r[1]; dy++) { const dd = Math.abs(dx) + Math.abs(dy); if (dd >= r[0] && dd <= r[1] && this.s.tile(fx + dx, fy + dy)) set.add(`${fx + dx},${fy + dy}`); }
    }
    for (const k of set) {
      const [x, y] = k.split(',').map(Number), [px, py] = this.xy(x, y), ts = this.ts;
      const g = this.add.graphics(); g.fillStyle(0xFF2A10, 0.16).fillRect(px - ts / 2, py - ts / 2, ts, ts); g.lineStyle(2, 0xFF5030, 0.45);
      const x0 = px - ts / 2, y0 = py - ts / 2; for (let k = 18; k < ts * 2; k += 18) g.lineBetween(x0 + Math.min(k, ts), y0 + Math.max(0, k - ts), x0 + Math.max(0, k - ts), y0 + Math.min(k, ts));
      this.dangerLayer.add(g);
    }
  }
  // ── 한 턴 되돌리기: 아군 턴이 시작될 때마다 상태를 적어 둠 (이번 턴 · 지난 턴 두 개) ──
  pushSnap() {
    const sim = JSON.parse(JSON.stringify(this.s.snapshot()));
    this.snaps.push({ sim, key: JSON.stringify(sim), day: this.s.day, captures: this.captures, powers: this.powers, said: { ...this.said } });
    while (this.snaps.length > 2) this.snaps.shift();
  }
  askUndo() {
    if (this.busy || this.ended || !this.human(this.s.turn) || !this.snaps.length || this.paused) return;
    if (this.undoPop && this.undoPop.active && !this.undoPop.closing) return;
    const n = this.snaps.length, cur = this.snaps[n - 1], changed = JSON.stringify(this.s.snapshot()) !== cur.key;
    const idx = changed ? n - 1 : n - 2, to = this.snaps[idx];
    if (!to) return toast(this, '되돌릴 수 있는 지난 턴이 없어요', C.sub, TOP + 60);
    const free = undoFreeLeft(), price = bm.price('undo');
    const p = this.undoPop = popup(this, '한 턴 되돌리기', 820, 640);
    p.content.add(T(this, 0, -120, changed ? `DAY ${to.day} 아군 턴 처음으로` : `DAY ${to.day} 아군 턴 처음으로 (적 턴 전)`, 36, C.text, { w: 900, wrap: 720 }));
    p.content.add(T(this, 0, -50, changed ? '이번 턴에 한 이동 · 공격 · 생산을 모두 되돌려요' : '지난 턴부터 다시 지휘해요', 26, C.sub, { w: 800, wrap: 720 }));
    p.content.add(T(this, 0, 20, free ? `소장 혜택 · 오늘 무료 ${free}/3` : owned() ? '오늘 무료 되돌리기는 다 썼어요' : '', 26, C.gold, { w: 800 }));
    p.content.add(btn(this, -180, 170, 300, 120, '계속 지휘', () => p.close(), { style: 'olive', size: 30 }));
    p.content.add(btn(this, 180, 170, 300, 120, free ? '무료로 되돌리기' : `🪙${price} 되돌리기`, async () => {
      p.close(); if (this.busy || this.ended) return;
      this.busy = true; this.updateHud();
      const r = await payUndo();
      if (!r.ok) {
        this.busy = false; this.updateHud();
        const msg = { short: '골드가 조금 모자라요', login: '로그인하면 쓸 수 있어요', limit: '오늘 되돌리기는 다 썼어요', off: '지금은 쓸 수 없어요' }[r.reason];
        if (msg) toast(this, msg, C.sub, TOP + 60);
        return;
      }
      track('undo', { m: this.map.id, via: r.via || 'gold', day: this.s.day });
      this.doUndo(idx);
    }, { style: 'gold', size: free ? 28 : 30, ls: 0 }));
  }
  doUndo(idx) {
    const to = this.snaps[idx], keep = this.snaps.slice(0, idx);
    this.ended = true; audio.play('sfx_page', { volume: 0.6 });
    this.scene.restart({ ...this.data0, support: null, resume: { sim: to.sim, captures: to.captures, powers: to.powers, support: this.support, kits: this.kits, autoplay: this.autoplay, autoUsed: this.autoUsed }, undo: { snaps: keep, said: to.said, n: this.undoN + 1 } });
  }
  // 지원 부대 알림: 본부 옆에 합류한 유닛을 반짝
  showSupport() {
    if (this.ended) return;
    const names = [this.support, ...this.kits.map(k => 'kit_' + k)].map(k => SUPPORT[k]).filter(Boolean).map(sp => `${sp.name} · ${sp.desc}`);
    if (!names.length) return;
    toast(this, `${names.join(' / ')} — 합류했어요`, C.gold, TOP + 140);
    for (const u of this.s.units.filter(u => u.p === 1 && u.support)) { const c = this.views.get(u.id); if (!c) continue; this.follow(u.x, u.y); this.tweens.add({ targets: c, scale: 1.25, duration: 220, yoyo: true, repeat: 3 }); }
  }
  // 이어하기 저장 (아군 턴 시작마다)
  autosave() {
    if (this.auto || this.mode === 'versus' || this.map.custom) return;
    try { localStorage.setItem('front_tactics_resume', JSON.stringify({ mode: this.mode, mapId: this.map.id, level: this.level, co: this.co, enemyCo: this.enemyCo, tag: this.tagCo, captures: this.captures, powers: this.powers, support: this.support, kits: this.kits, autoplay: this.autoplay, autoUsed: this.autoUsed, week: this.week, sim: this.s.snapshot(), at: Date.now() })); } catch { /* */ }
  }

  // ── 범위 칸 ──
  clearHl() { this.hl.removeAll(true); }
  mark(x, y, col, a = 0.42, line = false) {
    const [px, py] = this.xy(x, y), r = this.add.rectangle(px, py, this.ts - 4, this.ts - 4, col, line ? 0 : a);
    if (line) r.setStrokeStyle(5, col, 0.95); this.hl.add(r); return r;
  }

  // ── 턴 ──
  async startTurn() {
    const s = this.s; this.syncAll();
    if (s.turn === 1 && this.enemySum) { const m = this.enemySum; this.enemySum = null; this.time.delayedCall(900, () => toast(this, m, m.includes('없음') ? C.green : C.pink, TOP + 60)); }
    if (this.resumed) { this.resumed = false; toast(this, `이어하기 · DAY ${s.day}`, C.gold, TOP + 60); }
    if (this.undone) { this.undone = false; toast(this, `한 턴 되돌렸어요 · DAY ${s.day}`, C.gold, TOP + 60); }
    if ((this.support || this.kits.length) && s.day === 1 && s.turn === 1 && !this.supportShown) { this.supportShown = true; this.time.delayedCall(1200, () => this.showSupport()); }
    if (this.mode === 'versus') { await this.handoff(); this.syncAll(); }
    else await this.banner(s.turn === 1 ? `DAY ${s.day}` : '적군 턴', s.turn === 1 ? '아군 턴 · 작전을 시작하세요' : COS[this.enemyCo].name + ' 장군이 움직여요', s.turn === 1 ? C.blue : C.red);
    this.themeMusic();
    await this.turnTalk();
    if (!this.human(s.turn)) { this.themeMusic(); this.speed = 2; this.setActs(null); [this.endBtn, this.nextBtn, this.dangerBtn, this.undoBtn].forEach(b => b && b.setVisible(false)); this.skipBtn.setVisible(true); await this.enemyTurn(); }
    else {
      this.themeMusic(); this.speed = 1; this.skipBtn.setVisible(false); if (this.undoBtn) this.pushSnap(); this.setActs(null); this.autosave(); this.drawDanger();
      if (this.auto) return this.enemyTurn(1);
      if (this.autoplay) { this.autoBarShow(); this.speed = 2; [this.endBtn, this.nextBtn, this.dangerBtn, this.undoBtn].forEach(b => b && b.setVisible(false)); return this.enemyTurn(1); }
      if (demoWanted(this)) return runDemo(this);   /* 첫 출전: AI 가 첫 턴을 천천히 시범 (v0.12 · 시트 #4) */
      if (!load().tips.war) this.tutorial();
      else if (riverWanted(this)) this.riverGuide();   /* 강이 있는 지도 첫 판(모든 모드) — v0.13 시트 #5 */
    }
  }
  // ── 전투 중 대화 (원작처럼 짧은 대사 장면) ──
  talkOn() { return load().talk !== false && !this.auto && this.speed <= 2; }
  line(p, key) { const co = this.s.cos[p]; return TALK[co] && TALK[co][key] ? [co, TALK[co][key], p === this.me || (this.mode !== 'versus' && p === 1) ? 'L' : 'R'] : null; }
  async say(key, ...lines) { if (this.said[key] || !this.talkOn()) return; this.said[key] = 1; lines = lines.filter(Boolean); if (lines.length) await this.talk(lines); }
  async turnTalk() {
    const s = this.s, me = this.mode === 'versus' ? 1 : 1, foe = 2;
    if (s.day === 1 && s.turn === 1) await this.say('intro', this.line(foe, 'intro'), this.line(me, 'intro'));
    if (s.turn === 1 && s.limit && s.limit - s.day === 3) await this.say('limit', ['radio', RADIO.limit(3), 'L']);
    // 본부 근처(2칸)에 상대 점령병
    for (const p of [1, 2]) {
      const hq = s.tiles.findIndex(t => t.t === 'hq' && t.owner === p); if (hq < 0) continue;
      const hx = hq % s.w, hy = (hq / s.w) | 0, q = p === 1 ? 2 : 1;
      if (s.units.some(u => u.p === q && !u.inside && UNITS[u.type].capture && dist(u.x, u.y, hx, hy) <= 2 && s.canSee(p, u))) await this.say('hq' + p, this.line(p, 'hq'));
    }
  }
  // 대사 창: 얼굴 · 이름표 · 글자 하나씩 · 누르면 다음 (안 누르면 잠시 뒤 저절로)
  talk(lines) {
    return new Promise(done => {
      this.talking = true;
      const root = this.add.container(0, 0).setDepth(940).setScrollFactor(0);
      const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x0A0C06, 0.35).setInteractive(); root.add(dim);
      const by = H - BOTTOM - 150, box = this.add.container(0, 0); root.add(box);
      let i = -1, typing = null, timer = null, full = '';
      const next = () => {
        if (timer) timer.remove(); if (typing) { typing.remove(); typing = null; }
        i++; box.removeAll(true);
        if (i >= lines.length) { this.tweens.add({ targets: root, alpha: 0, duration: 160, onComplete: () => { root.destroy(); this.talking = false; done(); } }); return; }
        const [co, text, side] = lines[i], radio = co === 'radio', L = side !== 'R';
        if (!radio) { const im = this.add.image(L ? 210 : W - 210, by - 60, `co_${co}`).setOrigin(0.5, 1); im.setScale(560 / im.height); if (!L) im.setFlipX(true); im.x += L ? -60 : 60; im.alpha = 0; box.add(im); this.tweens.add({ targets: im, x: L ? 210 : W - 210, alpha: 1, duration: 200, ease: 'Cubic.easeOut' }); }
        const pnl = panel(this, W / 2, by + 30, W - 60, 240, { r: 30 }); box.add(this.add.existing(pnl));
        const col = radio ? 0x9AB0C0 : L ? 0x8EC2FF : 0xFF8A70, name = radio ? '사령부 무전' : COS[co].name;
        const nt = T(this, L ? 90 : W - 90, by - 108, name, 32, '#14160A', { ox: L ? 0 : 1, w: 900, shadow: false }), nw = nt.width + 56, g = this.add.graphics();
        g.fillStyle(col, 1).fillRoundedRect(L ? 62 : W - 62 - nw, by - 134, nw, 52, 26); box.add([g, nt]);
        full = radio ? text.replace('사령부 무전: ', '') : text;
        const tt = T(this, 80, by - 50, '', 36, C.text, { ox: 0, oy: 0, w: 900, wrap: W - 160, shadow: false, align: 'left', lh: 12 }); box.add(tt);
        let n = 0; typing = this.time.addEvent({ delay: 22, repeat: full.length - 1, callback: () => { n++; tt.setText(full.slice(0, n)); if (n % 3 === 1) audio.play('sfx_talk', { volume: 0.16, gap: 60 }); if (n >= full.length) typing = null; } });
        timer = this.time.delayedCall(1800 + full.length * 55, next);
        box.tap = () => { if (typing) { typing.remove(); typing = null; tt.setText(full); return; } next(); };
      };
      dim.on('pointerup', () => box.tap && box.tap());
      const unback = pushBack(() => { box.tap && box.tap(); return true; }); root.once('destroy', unback);
      next();
    });
  }
  // 턴마다 그 지휘관의 테마곡 (설정에서 끄면 기본 전투곡)
  themeMusic() { const s = this.s, co = s.cos[s.turn]; if (load().coTheme === false || !co) return audio.music(s.turn === 1 || this.mode === 'versus' ? 'bgm_battle' : 'bgm_enemy', this); audio.music(`bgm_${CO_THEME[co] || 'heroic'}`, this); }
  banner(title, sub, col) {
    audio.play('sfx_turn', { volume: 0.6 });
    const c = this.add.container(W / 2, H / 2).setDepth(900).setAlpha(0);
    const bg = this.add.rectangle(0, 0, W, 210, 0x14160A, 0.85); const ln = this.add.rectangle(0, -105, W, 6, Phaser.Display.Color.HexStringToColor(col).color); const ln2 = this.add.rectangle(0, 105, W, 6, Phaser.Display.Color.HexStringToColor(col).color);
    c.add([bg, ln, ln2, T(this, 0, -24, title, 76, C.text, { w: 900, ls: 3 }), T(this, 0, 52, sub, 30, col, { w: 800 })]);
    return new Promise(r => { this.tweens.add({ targets: c, alpha: 1, duration: 200, hold: 700 / this.speed, yoyo: true, onComplete: () => { c.destroy(); r(); } }); });
  }
  // 2인 대전: 차례가 바뀌면 화면을 가리고 넘겨받은 사람이 눌러야 시작 (상대 진영을 못 보게)
  handoff() {
    const s = this.s, p = s.turn, col = p === 1 ? 0x1E4C94 : 0x8E2414;
    audio.play('sfx_turn', { volume: 0.6 });
    const c = this.add.container(0, 0).setDepth(990);
    c.add(this.add.rectangle(W / 2, H / 2, W, H, col, 1).setInteractive());
    const face = this.add.image(W / 2, H / 2 - 260, `co_${s.cos[p]}`); face.setScale(360 / face.height); c.add(face);
    c.add(T(this, W / 2, H / 2 + 20, `${p === 1 ? '파랑' : '빨강'} 차례 · DAY ${s.day}`, 64, C.text, { w: 900 }));
    c.add(T(this, W / 2, H / 2 + 100, `${COS[s.cos[p]].name} 지휘관에게 폰을 넘겨주세요`, 32, '#FFE9B0', { w: 800 }));
    c.add(T(this, W / 2, H / 2 + 220, '화면을 누르면 시작', 34, C.gold, { w: 900 }));
    return new Promise(r => c.list[0].once('pointerup', () => { c.destroy(); r(); }));
  }
  askEnd() {
    if (this.busy || !this.human(this.s.turn)) return;
    const left = this.s.mine(this.me).filter(u => !u.done && !u.inside).length;
    if (this.endAsk && this.endAsk.active && !this.endAsk.closing) return;
    /* v0.13 시트 #11: 초반 일반 작전에서 자금이 남았는데 빈 기지를 그냥 두고 턴을 넘기면 하루에 한 번 부드럽게 알려 줌 (생산을 몰라 작전 2에서 막히던 것) */
    const spot = this.buildSpot();
    if (spot && this.buildAsk !== this.s.day) {
      this.buildAsk = this.s.day; track('build_nudge', { m: this.map.id, day: this.s.day });
      const p = this.endAsk = popup(this, '자금이 남았어요', 820, 600);
      p.content.add(T(this, 0, -110, `자금 ${fmt(this.s.funds[this.me])} · 기지가 비어 있어요`, 34, C.gold, { w: 900 }));
      p.content.add(T(this, 0, -40, '기지를 누르면 새 유닛을 생산할 수 있어요\n부대가 많을수록 전선이 든든해져요', 28, C.text, { w: 800, lh: 10 }));
      p.content.add(btn(this, -190, 150, 340, 110, '생산하러 가기', () => { p.close(); this.follow(spot[0], spot[1]); const r = this.mark(spot[0], spot[1], 0xFFE27A, 0, true); this.tweens.add({ targets: r, alpha: 0.3, duration: 350, yoyo: true, repeat: 5 }); this.time.delayedCall(350, () => { if (!this.busy && !this.paused && this.state === 'idle' && this.human(this.s.turn) && !this.s.unitAt(spot[0], spot[1])) this.buildMenu(spot[0], spot[1]); }); }, { style: 'gold', size: 32 }));
      p.content.add(btn(this, 190, 150, 300, 110, '턴 종료', () => { p.close(); this.endTurn(); }, { style: 'red', size: 32 }));
      return;
    }
    if (!left) return this.endTurn();
    const p = this.endAsk = popup(this, '턴 종료', 760, 520);
    p.content.add(T(this, 0, -60, `아직 움직이지 않은 유닛이 ${left}기 있어요`, 30, C.sub, { w: 800 }));
    p.content.add(btn(this, -170, 110, 300, 110, '계속 지휘', () => p.close(), { style: 'olive', size: 32 }));
    p.content.add(btn(this, 170, 110, 300, 110, '턴 종료', () => { p.close(); this.endTurn(); }, { style: 'red', size: 32 }));
  }
  async endTurn() {
    if (this.ending || this.s.over || !this.human(this.s.turn)) return; this.ending = true;   // 연타로 두 번 불리면 적 턴이 겹쳐 멈춤
    this.cancelSel(); this.busy = true; this.setActs(null); this.updateHud();
    this.s.endTurn(); await this.drain();
    this.ending = false;
    if (this.s.over) return this.finish();
    this.busy = false; this.startTurn();
  }
  async enemyTurn(p = 2) {
    this.busy = true; this.updateHud(); this.showInfo(null);
    const before = { lost: this.s.stats.lost[1], props: this.s.props(1) };
    const ai = p === 2 ? this.ai : (this.autoAi ||= new AI('hard'));
    let guard = 0;
    while (this.s.turn === p && !this.s.over && guard++ < 400) {
      if (p === 1 && !this.auto && !this.autoplay) { this.busy = false; this.autoBarShow(); this.setActs(null); this.updateHud(); return; }   /* 자동 작전을 끄면 그 자리부터 직접 지휘 */
      while (this.paused) await sleep(this, 200);
      let a = { kind: 'end' };
      try { a = ai.next(this.s); apply(this.s, a); await this.drain(a); }
      catch (err) { console.warn('적 턴 오류 — 턴을 넘김', err); this.s.events.length = 0; if (this.s.turn === p) this.s.endTurn(); this.s.events.length = 0; break; }
      if (a.kind === 'end') break;
      await sleep(this, 90 / this.speed);
    }
    if (this.s.over) return this.finish();
    if (p === 2 && this.mode !== 'versus') { const lost = this.s.stats.lost[1] - before.lost, pl = before.props - this.s.props(1); const msg = [lost ? `아군 ${lost}기 손실` : '', pl > 0 ? `건물 ${pl}곳 빼앗김` : ''].filter(Boolean).join(' · '); this.enemySum = msg || '적 턴 동안 피해 없음!'; }
    this.busy = false; this.showInfo(null); this.startTurn();
  }

  // ── 사건 재생 (이동 · 공격 · 점령 · 생산 · 필살기) ──
  async drain() {
    const evs = this.s.events.splice(0); this.pendingEvs = evs;
    while (evs.length) await this.playEv(evs.shift());
    this.syncAll();
  }
  async playEv(e) {
    const sp = this.speed;
    if (e.type === 'move') {
      const c = this.views.get(e.id), u = this.s.unit(e.id); if (!c || !u || e.path.length < 2) return;
      // 안개: 보이는 칸을 지나지 않는 적의 이동은 보여 주지 않음
      const seenAny = u.p === this.me || !this.s.fog || e.path.some(([x, y]) => this.s.seen(this.me, x, y));
      if (!seenAny) { const [px, py] = this.xy(u.x, u.y); c.setPosition(px, py); return; }
      if (!this.human(u.p)) { this.follow(...e.path[e.path.length - 1]); await sleep(this, 120 / this.speed); }
      c.setVisible(!u.inside);
      audio.play(MOVE_SND[UNITS[u.type].mt], { volume: 0.45, gap: 200 });
      for (let i = 1; i < e.path.length; i++) {
        const [x, y] = e.path[i], [px, py] = this.xy(x, y); this.face(c, u, x - e.path[i - 1][0]);
        await new Promise(r => this.tweens.add({ targets: c, x: px, y: py, duration: 85 / sp, onComplete: r }));
        c.setDepth(10 + y * 0.01);
      }
    } else if (e.type === 'attack' || e.type === 'counter') {
      if (e.type === 'attack' && this.cutsceneOn()) { const nx = this.pendingEvs && this.pendingEvs[0]; const ctr = nx && nx.type === 'counter' && nx.a === e.d ? this.pendingEvs.shift() : null; await this.cutscene(e, ctr); }
      else await this.fight(e.a, e.d, e.dmg, e.type === 'counter');
    } else if (e.type === 'trap') {
      const [px, py] = this.xy(e.x, e.y); audio.play('sfx_cancel', { volume: 0.8 }); this.cameras.main.shake(160, 0.006);
      this.float(px, py - this.ts * 0.6, '매복! 적과 마주쳤어요', C.pink, 34);
      const ex = this.views.get(e.by); if (ex) { ex.setVisible(true); this.tweens.add({ targets: ex, scale: 1.15, duration: 160, yoyo: true }); }
      await sleep(this, 600 / sp);
    } else if (e.type === 'kill') {
      const c = this.views.get(e.id); this.boom(...this.xy(e.x, e.y), 1.4); audio.play('sfx_explode', { volume: 0.7 });
      if (c) { this.views.delete(e.id); this.tweens.add({ targets: c, alpha: 0, scale: 0.6, duration: 300, onComplete: () => c.destroy() }); }
      await sleep(this, 260 / sp);
      { const v = e.p, k = v === 1 ? 2 : 1; await this.say('lost' + v, this.line(k, 'kill'), this.line(v, 'lost')); if (this.s.mine(v).length > 0 && this.s.mine(v).length <= 2) await this.say('losing' + v, this.line(v, 'losing')); }
    } else if (e.type === 'capture') {
      const [px, py] = this.xy(e.x, e.y);
      audio.play(e.done ? 'sfx_captured' : 'sfx_capture', { volume: 0.7 });
      this.drawBld(e.x, e.y);
      if (!e.done && this.s.tile(e.x, e.y).t === 'hq') { const v = this.s.tile(e.x, e.y).owner; if (v) await this.say('cap' + v, this.line(v, 'capture')); }
      if (e.done) { const ow = this.s.tile(e.x, e.y).owner; this.float(px, py - this.ts * 0.6, e.t === 'hq' ? '본부 점령!' : '점령 완료!', ow === 1 ? C.gold : C.red, 36); if (ow === 1) this.captures++; this.flash(px, py, 0xFFD45A); }
      else this.float(px, py - this.ts * 0.6, `점령 ${20 - e.left}/20`, C.text, 28);
      await sleep(this, 420 / sp);
    } else if (e.type === 'build') {
      const u = this.s.unit(e.id); if (!u) return; const c = this.views.get(e.id) || this.makeUnit(u); if (!c.visible) return; c.setScale(0.3); audio.play('sfx_build', { volume: 0.6 });
      await new Promise(r => this.tweens.add({ targets: c, scale: 1, duration: 260 / sp, ease: 'Back.easeOut', onComplete: r }));
    } else if (e.type === 'power') await this.powerFx(e.p, e.lvl, e.tag);
    else if (e.type === 'load') { const c = this.views.get(e.id); if (c) c.setVisible(false); }
    else if (e.type === 'unload') { const c = this.views.get(e.id), [px, py] = this.xy(e.x, e.y); if (c) { c.setVisible(true); const [fx, fy] = this.xy(...[this.s.unit(e.from).x, this.s.unit(e.from).y]); c.setPosition(fx, fy); await new Promise(r => this.tweens.add({ targets: c, x: px, y: py, duration: 160 / sp, onComplete: r })); } }
    else if (e.type === 'seam') {
      const [px, py] = this.xy(e.x, e.y), a = this.views.get(e.a); if (a) { const au = this.s.unit(e.a); if (au) this.face(a, au, px - a.x); }
      audio.play(e.broken ? 'sfx_seam' : 'sfx_mg', { volume: 0.6 }); this.boom(px, py, e.broken ? 1.4 : 0.8); this.float(px, py - this.ts * 0.45, e.broken ? '파이프 파괴!' : `-${Math.ceil(e.dmg / 10)}`, C.gold, 34);
      if (e.broken) this.redrawTile(e.x, e.y); else this.drawSeam(e.x, e.y); await sleep(this, 420 / this.speed);
    }
    else if (e.type === 'silo' || e.type === 'explode') {
      const [tx, ty] = this.xy(e.x, e.y), r = e.type === 'silo' ? 2 : 3, dmg = e.type === 'silo' ? 3 : 5; this.follow(e.x, e.y);
      if (e.type === 'silo') { const [fx, fy] = this.xy(e.fx, e.fy), m = this.add.image(fx, fy, 'glow').setTint(0xFFD060).setBlendMode('ADD').setScale(0.5).setDepth(60); audio.play('sfx_missile', { volume: 0.7 }); await new Promise(res => this.tweens.add({ targets: m, x: tx, y: ty, duration: 600 / this.speed, ease: 'Cubic.easeIn', onComplete: () => { m.destroy(); res(); } })); this.redrawTile(e.fx, e.fy); }
      audio.play(e.type === 'explode' ? 'sfx_bomb' : 'sfx_explode', { volume: 0.9 }); this.cameras.main.shake(260, 0.012); this.cameras.main.flash(160, 255, 200, 120);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.abs(dx) + Math.abs(dy) > r || !this.s.tile(e.x + dx, e.y + dy)) continue; const [bx, by] = this.xy(e.x + dx, e.y + dy); this.time.delayedCall((Math.abs(dx) + Math.abs(dy)) * 60, () => this.boom(bx, by, 0.9)); }
      for (const o of this.s.siloHits(e.x, e.y, r)) { const c = this.views.get(o.id); if (c && c.visible && o.id !== e.id) this.float(c.x, c.y - this.ts * 0.45, `-${dmg}`, o.p === this.me ? C.pink : '#FFE27A', 34); }
      await sleep(this, 700 / this.speed); this.syncAll();
    }
    else if (e.type === 'crash') {
      const c = this.views.get(e.id), [px, py] = this.xy(e.x, e.y); audio.play('sfx_crash', { volume: 0.7 }); this.boom(px, py, 1.2);
      this.float(px, py - this.ts * 0.6, UNITS[e.ut] && UNITS[e.ut].dom === 'sea' ? '연료 바닥! 침몰' : '연료 바닥! 추락', C.pink, 32);
      if (c) { this.views.delete(e.id); this.tweens.add({ targets: c, alpha: 0, y: c.y + 40, duration: 500, onComplete: () => c.destroy() }); }
      await sleep(this, 500 / this.speed);
    }
    else if (e.type === 'supply') { const c = this.views.get(e.id), u = this.s.unit(e.id); if (c && c.visible && u && u.p === this.me) audio.play('sfx_supply', { volume: 0.4, gap: 300 }); if (c && c.visible && u && u.p === this.me) this.float(c.x, c.y - this.ts * 0.4, '보급', '#9BE07A', 24); }
    else if (e.type === 'lowfuel') { const c = this.views.get(e.id), u = this.s.unit(e.id); if (c && u && u.p === this.me) { this.float(c.x, c.y - this.ts * 0.5, '연료 부족!', '#FFB54A', 26); if (!this.fuelHint) { this.fuelHint = true; this.time.delayedCall(900, () => toast(this, '연료가 떨어지면 추락·침몰해요 · 비행장·항구·항모로 보급', '#FFB54A', TOP + 60)); } } }
    else if (e.type === 'swap') { audio.play('sfx_swap', { volume: 0.6 }); this.themeMusic(); toast(this, `지휘관 교대 · ${COS[e.co].name}`, C.gold, TOP + 60); this.updateHud(); }
    else if (e.type === 'dive') { const c = this.views.get(e.id), u = this.s.unit(e.id); if (c && u && u.p === this.me) { audio.play('sfx_dive', { volume: 0.6 }); this.float(c.x, c.y - this.ts * 0.5, e.on ? (u.type === 'sub' ? '잠수!' : '은신!') : (u.type === 'sub' ? '부상' : '출현'), '#BFE6FF', 30); } if (u) this.syncUnit(u); }
    else if (e.type === 'weather') { this.drawWeather(); if (RADIO[e.w]) await this.say('w' + e.w, ['radio', RADIO[e.w], 'L']); const W2 = WEATHER[e.w]; toast(this, e.w === 'clear' ? '날씨가 맑아졌어요' : `날씨: ${W2.name} · ${W2.desc}`, '#BFE6FF', TOP + 60); await sleep(this, 500 / this.speed); }
    else if (e.type === 'repair') { const c = this.views.get(e.id); if (c && c.visible) this.float(c.x, c.y - this.ts * 0.4, '+수리', C.green, 24); }
    this.syncAll();
  }
  async fight(aid, did, dmg, counter) {
    const a = this.views.get(aid), d = this.views.get(did), au = this.s.unit(aid) || { type: 'inf', p: 1 }, du = this.s.unit(did);
    if (!a || !d) return;
    if (du) this.follow(du.x, du.y);
    const sp = this.speed, U = UNITS[au.type];
    this.face(a, au, d.x - a.x);
    audio.play(SND[au.type], { volume: 0.6 });
    if (U.indirect) {   // 포탄이 포물선으로
      const sh = this.add.image(a.x, a.y - 20, 'glow').setTint(0xFFE0A0).setScale(0.35).setBlendMode('ADD').setDepth(60);
      const mx = (a.x + d.x) / 2, my = Math.min(a.y, d.y) - 220;
      await new Promise(r => this.tweens.addCounter({ from: 0, to: 1, duration: 420 / sp, onUpdate: tw => { const k = tw.getValue(); sh.setPosition((1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * mx + k * k * d.x, (1 - k) * (1 - k) * (a.y - 20) + 2 * (1 - k) * k * my + k * k * d.y); }, onComplete: () => { sh.destroy(); r(); } }));
    } else {           // 앞으로 살짝 돌진 + 총구 섬광 + 탄
      const dx = Math.sign(d.x - a.x) * 18, dy = Math.sign(d.y - a.y) * 18;
      this.tweens.add({ targets: a, x: a.x + dx, y: a.y + dy, duration: 80 / sp, yoyo: true });
      for (let k = 0; k < (['inf', 'recon', 'aa', 'heli'].includes(au.type) ? 3 : 1); k++) {
        const b = this.add.image(a.x, a.y - 10, 'glow').setTint(0xFFF0A0).setScale(0.18).setBlendMode('ADD').setDepth(60);
        this.tweens.add({ targets: b, x: d.x + (Math.random() - 0.5) * 20, y: d.y - 10 + (Math.random() - 0.5) * 20, duration: 140 / sp, delay: k * 60 / sp, onComplete: () => b.destroy() });
      }
      await sleep(this, 200 / sp);
    }
    this.boom(d.x, d.y, dmg > 40 ? 1.1 : 0.7); audio.play(dmg > 40 ? 'sfx_explode' : 'sfx_mg', { volume: 0.5, gap: 60 });
    this.tweens.add({ targets: d, x: d.x + 8, duration: 40, yoyo: true, repeat: 3 });
    this.float(d.x, d.y - this.ts * 0.45, `-${Math.ceil(dmg / 10) || 0}`, counter ? C.pink : '#FFE27A', 40);
    if (du) this.syncUnit(du);
    await sleep(this, 360 / sp);
  }
  boom(x, y, s = 1) {
    if (this.anims.exists('sheet_boom')) { const b = this.add.sprite(x, y, 'sheet_boom').setScale(s * this.ts / 140).setDepth(70); b.play('sheet_boom'); b.once('animationcomplete', () => b.destroy()); }
    const f = this.add.image(x, y, 'glow').setTint(0xFFB050).setBlendMode('ADD').setScale(0.3 * s).setDepth(69);
    this.tweens.add({ targets: f, scale: 1.4 * s, alpha: 0, duration: 320, onComplete: () => f.destroy() });
    for (let k = 0; k < 6; k++) { const p = this.add.image(x, y, 'spark').setTint(0xFFD080).setBlendMode('ADD').setScale(0.3).setDepth(70); const ang = Math.random() * Math.PI * 2, r = 40 + Math.random() * 50; this.tweens.add({ targets: p, x: x + Math.cos(ang) * r, y: y + Math.sin(ang) * r, alpha: 0, duration: 380, onComplete: () => p.destroy() }); }
  }
  flash(x, y, col) { const r = this.add.image(x, y, 'ring').setTint(col).setBlendMode('ADD').setScale(0.2).setDepth(65); this.tweens.add({ targets: r, scale: 1.2, alpha: 0, duration: 500, onComplete: () => r.destroy() }); }
  float(x, y, s, col, size = 34) { const t = T(this, x, y, s, size, col, { w: 900, stroke: '#14160A', thick: 6 }).setDepth(80); this.tweens.add({ targets: t, y: y - 50, alpha: 0, delay: 350, duration: 650, onComplete: () => t.destroy() }); }
  async powerFx(p, lvl = 1, tag = null) {
    const co = this.s.cos[p], c = this.add.container(0, H / 2).setDepth(950);
    audio.play('sfx_power', { volume: 0.8 }); this.cameras.main.flash(250, 255, 220, 140);
    const bg = this.add.rectangle(W / 2, 0, W, 340, p === 1 ? 0x1E4C94 : 0x8E2414, 0.92);
    const face = this.add.image(-200, 0, `co_${co}`); face.setScale(300 / face.height);
    c.add([bg, face, T(this, W / 2 + 120, -40, lvl === 2 ? COS[co].superp : COS[co].power, 70, C.gold, { w: 900, stroke: '#14160A', thick: 8 }), T(this, W / 2 + 120, 50, lvl === 2 ? COS[co].sdesc : COS[co].pdesc, 28, C.text, { w: 800, wrap: 640 })]);
    { const q = TALK[co] && TALK[co][lvl === 2 ? 'superp' : 'power']; if (q) c.add(T(this, W / 2 + 120, 112, `“${q}”`, 26, '#FFE9B0', { w: 800, wrap: 640 })); }
    if (lvl === 2) c.add(T(this, W / 2 + 120, -110, tag ? `합동 필살기 · ${COS[tag].name}` : '초필살기', 34, tag ? C.gold : '#FF8A6A', { w: 900, ls: 6 }));
    if (tag) { const f2 = this.add.image(-200, 60, `co_${tag}`); f2.setScale(220 / f2.height); c.addAt(f2, 1); this.tweens.add({ targets: f2, x: 330, duration: 360, delay: 120, ease: 'Back.easeOut' }); }
    this.tweens.add({ targets: face, x: 200, duration: 300, ease: 'Back.easeOut' });
    await sleep(this, 1900 / this.speed);
    await new Promise(r => this.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: () => { c.destroy(); r(); } }));
    if (p === 1) this.powers++;
    this.drawFog();
  }

  // ── 플레이어 입력 ──
  tap(p) {
    if (this.talking) return;
    if (this.busy || !this.human(this.s.turn) || this.s.over || this.paused) return;
    if (p.y < TOP || p.y > H - BOTTOM) return;
    if (this.dragged) { this.dragged = false; return; }
    if (this.state !== 'idle' && (!this.sel || (this.state !== 'move' && !this.ghost))) this.cancelSel();   // 선택이 꼬였으면 처음으로
    const c = this.cell(p.worldX, p.worldY); if (!c) return;
    const [x, y] = c, s = this.s;
    audio.play('sfx_click', { volume: 0.35 });
    if (this.state === 'idle') {
      const u = this.unitSeen(x, y), me = this.me;
      this.showInfo(x, y);
      if (u && u.p === me && !u.done) return this.select(u);
      if (u && u.p !== me) return this.showEnemyRange(u);
      const t = s.tile(x, y);
      if (!u && !s.unitAt(x, y) && t.owner === me && TERRAIN[t.t].builds) return this.buildMenu(x, y);
      this.clearHl(); return;
    }
    if (this.state === 'move') {
      const v = this.reach.get(`${x},${y}`);
      if (v && v.stop) return this.moveTo(x, y);
      /* v0.13 시트 #5: 전차 · 차량을 고른 채 강 칸을 누르면 그냥 선택이 풀려 '왜 못 가는지' 알 수 없었음 → 누를 때마다 까닭 + 다리 칸 반짝 (선택은 그대로) */
      if (this.sel && ['tire', 'tread'].includes(UNITS[this.sel.type].mt) && s.tile(x, y).t === 'river' && !this.unitSeen(x, y)) { this.riverNo(); return; }
      this.cancelSel(); return this.tap(p);
    }
    if (this.state === 'silo') { if (this.siloAt && this.siloAt[0] === x && this.siloAt[1] === y) return this.doSilo(); return this.aimSilo(x, y); }
    if (this.state === 'target') {
      const e = this.tgts.find(o => o.x === x && o.y === y);
      if (e) { if (this.pending === e) return this.doAttack(e); return this.preview(e); }
      this.toAct(); return;
    }
    if (this.state === 'unload') { if (this.spots.some(([a, b]) => a === x && b === y)) return this.doUnload(x, y); this.toAct(); }
  }
  select(u) {
    this.sel = u; this.state = 'move'; this.clearHl();
    this.reach = this.s.reach(u);
    audio.play('sfx_select', { volume: 0.5 });
    // 이동 가능 칸(파랑) · 공격 가능 칸(빨강 테두리)
    const atk = new Set();
    for (const v of this.reach.values()) {
      if (!v.stop) continue;
      this.mark(v.x, v.y, 0x5AA8FF, 0.4);
      const r = this.s.rangeOf(u); if (!r) continue;
      if (UNITS[u.type].indirect && (v.x !== u.x || v.y !== u.y)) continue;
      for (let dx = -r[1]; dx <= r[1]; dx++) for (let dy = -r[1]; dy <= r[1]; dy++) { const dd = Math.abs(dx) + Math.abs(dy); if (dd >= r[0] && dd <= r[1]) atk.add(`${v.x + dx},${v.y + dy}`); }
    }
    for (const k of atk) { const [x, y] = k.split(',').map(Number); if (!this.s.tile(x, y)) continue; const e = this.s.unitAt(x, y); if (e && e.p !== u.p) this.mark(x, y, 0xFF5040, 0.5, true); else if (UNITS[u.type].indirect) { const r = this.mark(x, y, 0xFF5040, 0, true); r.setStrokeStyle(3, 0xFF5040, 0.6); } }
    const sel = this.mark(u.x, u.y, 0xFFE27A, 0, true); this.tweens.add({ targets: sel, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });
    // 제자리에서 바로 쏠 수 있으면 [공격] 버튼 (원거리 무기는 움직이지 않아야 쏠 수 있음)
    const here = this.s.targets(u, u.x, u.y, false), list = [];
    const R0 = this.s.rangeOf(u);
    if (here.length) list.push(['공격', () => { this.ghost = [u.x, u.y]; this.toAct(); this.toTarget(); }, 'red']);
    else if (UNITS[u.type].indirect) list.push(['공격', () => toast(this, `사거리 ${R0[0]}~${R0[1]}칸 안에 적이 없어요 · 빨간 테두리 칸에 적이 오면 쏠 수 있어요`, C.sub, TOP + 60), 'ghost']);
    list.push(['취소', () => this.cancelSel(), 'ghost']);
    this.setActs(list);
    if (UNITS[u.type].indirect) toast(this, here.length ? '[공격]을 누르면 바로 포격해요' : '빨간 테두리 = 사거리 · 움직이면 이번 턴엔 못 쏴요', C.sub, TOP + 60);
    else if (!this.riverHint && ['tire', 'tread'].includes(UNITS[u.type].mt) && this.s.tiles.some(t => t.t === 'river')) { this.riverHint = true; toast(this, '전차 · 차량은 강에 못 들어가요 · 다리(=)로 건너거나 보병을 보내세요', C.cyan, TOP + 60); }
  }
  showEnemyRange(u) {
    this.clearHl(); const r = this.s.rangeOf(u); if (!r) return;
    const from = UNITS[u.type].indirect ? [[u.x, u.y]] : [...this.s.reach(u).values()].filter(v => v.stop).map(v => [v.x, v.y]);
    const set = new Set(); for (const [fx, fy] of from) for (let dx = -r[1]; dx <= r[1]; dx++) for (let dy = -r[1]; dy <= r[1]; dy++) { const dd = Math.abs(dx) + Math.abs(dy); if (dd >= r[0] && dd <= r[1] && this.s.tile(fx + dx, fy + dy)) set.add(`${fx + dx},${fy + dy}`); }
    for (const k of set) { const [x, y] = k.split(',').map(Number); this.mark(x, y, 0xFF5040, 0.3); }
  }
  cancelSel() {
    if (this.sel && this.ghost) { const c = this.views.get(this.sel.id), [px, py] = this.xy(this.sel.x, this.sel.y); c.setPosition(px, py).setDepth(10 + this.sel.y * 0.01); }
    this.sel = null; this.ghost = null; this.state = 'idle'; this.pending = null; this.clearHl(); this.setActs(null); this.showInfo(null);
  }
  async moveTo(x, y) {
    const u = this.sel, c = this.views.get(u.id), path = this.s.path(this.reach, x, y);
    // 안개: 길 위에 숨은 적이 있으면 바로 확정 (매복 처리)
    if (path.slice(1).some(([px, py]) => { const o = this.s.unitAt(px, py); return o && o.p !== u.p; })) { this.ghost = [x, y]; return this.commit(() => {}); }
    this.clearHl(); this.busy = true; this.acts.removeAll(true);   // 움직이는 동안 [취소]·[공격] 버튼을 누르면 선택이 꼬임
    if (path.length > 1) { audio.play(MOVE_SND[UNITS[u.type].mt], { volume: 0.45 }); for (let i = 1; i < path.length; i++) { const [px, py] = this.xy(...path[i]); this.face(c, u, path[i][0] - path[i - 1][0]); await new Promise(r => this.tweens.add({ targets: c, x: px, y: py, duration: 70, onComplete: r })); } }
    c.setDepth(10 + y * 0.01);
    this.busy = false; if (this.sel !== u) return; this.ghost = [x, y];
    // 빈 트럭에 올라타기
    const o = this.s.unitAt(x, y);
    if (o && o !== u && this.s.canLoad(u, o)) { this.commit(() => this.s.wait(u.id)); return; }
    this.toAct();
  }
  // 이동한 자리에서 할 수 있는 행동
  toAct() {
    if (!this.sel || !this.ghost) return this.cancelSel();
    const u = this.sel, [x, y] = this.ghost, s = this.s, moved = x !== u.x || y !== u.y;
    this.state = 'act'; this.clearHl(); this.pending = null;
    this.mark(x, y, 0xFFE27A, 0, true);
    this.tgts = [...s.targets(u, x, y, moved), ...s.seamTargets(u, x, y, moved)];
    const t = s.tile(x, y), list = [];
    if (this.tgts.length) list.push(['공격', () => this.toTarget(), 'red']);
    if (UNITS[u.type].capture && TERRAIN[t.t].prop && t.owner !== u.p) list.push(['점령', () => this.commit(() => s.capture(u.id)), 'gold']);
    if (u.cargo.length) { const sv = [u.x, u.y]; u.x = x; u.y = y; this.spotsCache = s.unloadSpots(u); u.x = sv[0]; u.y = sv[1]; if (this.spotsCache.length) list.push(['하차', () => this.toUnload(), 'blue']); }
    if (FOOT.includes(u.type) && t.t === 'silo') list.push(['발사', () => this.toSilo(), 'red']);
    if (u.type === 'bomb') list.push(['자폭', () => this.toBomb(), 'red']);
    if (UNITS[u.type].dive) list.push([u.dive ? (u.type === 'sub' ? '부상' : '출현') : (u.type === 'sub' ? '잠수' : '은신'), () => this.commit(() => s.dive(u.id)), 'blue']);
    list.push(['대기', () => this.commit(() => s.wait(u.id)), 'olive']);
    list.push(['취소', () => this.cancelSel(), 'ghost']);
    this.setActs(list); this.showInfo(x, y);
    if (UNITS[u.type].indirect && moved && s.rangeOf(u)) toast(this, '원거리 무기는 이동한 턴에 쏠 수 없어요', C.sub, TOP + 60);
    if (u.cargo.length && !this.spotsCache.length && UNITS[u.type].dom === 'sea') toast(this, '상륙정은 모래사장·항구에서 내릴 수 있어요', C.sub, TOP + 60);
  }
  toTarget() {
    this.state = 'target'; this.clearHl();
    for (const e of this.tgts) { const r = this.mark(e.x, e.y, 0xFF5040, 0.45); this.tweens.add({ targets: r, alpha: 0.2, duration: 450, yoyo: true, repeat: -1 }); }
    this.setActs([['뒤로', () => this.toAct(), 'ghost']]);
    this.info.removeAll(true); this.info.add(T(this, 48, H - BOTTOM + 70, '공격할 적을 누르세요 · 예상 피해가 보여요', 28, C.sub, { ox: 0, w: 800 }));
    if (this.tgts.length === 1) this.preview(this.tgts[0]);
  }
  // 공격 예상: 정확한 피해 · 반격 (운 없음)
  preview(e) {
    if (!this.sel || !this.ghost || !e) return this.cancelSel();
    const u = this.sel, [x, y] = this.ghost;
    const f = e.seam ? (() => { const d = this.s.seamDmg(u, e.x, e.y); return { dmg: d, counter: 0, kill: d >= e.hp }; })() : this.s.forecast(u, x, y, e);
    this.pending = e;
    this.info.removeAll(true);
    const y0 = H - BOTTOM + 40;
    const box = (bx, key, label, val, col) => {
      const im = this.add.image(bx + 60, y0 + 56, key); im.setScale(100 / Math.max(im.width, im.height)); this.info.add(im);
      this.info.add(T(this, bx + 124, y0 + 26, label, 24, C.sub, { ox: 0, w: 800 }));
      this.info.add(T(this, bx + 124, y0 + 76, val, 40, col, { ox: 0, w: 900 }));
    };
    const eAfter = Math.max(0, Math.ceil((e.hp - f.dmg) / 10)), uAfter = Math.max(0, Math.ceil((u.hp - f.counter) / 10));
    box(30, e.seam ? 't_seam_h' : this.tk(`u_${e.type}_${TEAMS[e.p]}`), `${e.seam ? '이음매' : UNITS[e.type].name} 피해`, f.kill ? (e.seam ? '파괴!' : '격파!') : `${hpOf(e)} → ${eAfter}`, f.kill ? C.gold : '#FFE27A');
    box(530, this.tk(`u_${u.type}_${TEAMS[u.p]}`), '반격', f.counter ? `${hpOf(u)} → ${uAfter}` : '없음', f.counter ? C.pink : C.green);
    this.setActs([['공격!', () => this.doAttack(e), 'red'], ['뒤로', () => this.toAct(), 'ghost']]);
    this.clearHl(); for (const t of this.tgts) this.mark(t.x, t.y, 0xFF5040, t === e ? 0.6 : 0.2, t !== e);
  }
  doAttack(e) { if (!this.sel) return; const id = this.sel.id; this.commit(() => (e.seam ? this.s.attackSeam(id, e.x, e.y) : this.s.attack(id, e.id))); }
  // 미사일 기지: 지도 어디든 고르기 → 반경 2칸 미리보기 → 한 번 더 누르거나 [발사!]
  toSilo() { this.state = 'silo'; this.siloAt = null; this.clearHl(); this.setActs([['뒤로', () => this.toAct(), 'ghost']]); this.info.removeAll(true); this.info.add(T(this, 48, H - BOTTOM + 70, '미사일을 떨어뜨릴 곳을 누르세요 · 반경 2칸 체력 -3 (아군도)', 26, C.sub, { ox: 0, w: 800 })); }
  aimSilo(x, y) {
    this.siloAt = [x, y]; this.clearHl();
    const hits = this.s.siloHits(x, y); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 2 && this.s.tile(x + dx, y + dy)) this.mark(x + dx, y + dy, 0xFF5040, 0.35);
    const foe = hits.filter(o => o.p !== this.me && this.vis(o)).length, own = hits.filter(o => o.p === this.me).length;
    this.info.removeAll(true); this.info.add(T(this, 48, H - BOTTOM + 70, `적 ${foe}기 · 아군 ${own}기가 맞아요 · 같은 칸을 한 번 더 누르면 발사`, 26, own ? C.pink : C.gold, { ox: 0, w: 800 }));
    this.setActs([['발사!', () => this.doSilo(), 'red'], ['뒤로', () => this.toAct(), 'ghost']]);
  }
  doSilo() { if (!this.sel || !this.siloAt) return; const id = this.sel.id, [x, y] = this.siloAt; this.siloAt = null; this.commit(() => this.s.launch(id, x, y)); }
  toBomb() {
    const [x, y] = this.ghost; this.state = 'bomb'; this.clearHl();
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3 && this.s.tile(x + dx, y + dy)) this.mark(x + dx, y + dy, 0xFF8A3D, 0.3);
    const sv = [this.sel.x, this.sel.y]; this.sel.x = x; this.sel.y = y; const hits = this.s.siloHits(x, y, 3).filter(o => o !== this.sel); this.sel.x = sv[0]; this.sel.y = sv[1];
    const foe = hits.filter(o => o.p !== this.me && this.vis(o)).length, own = hits.filter(o => o.p === this.me).length;
    this.info.removeAll(true); this.info.add(T(this, 48, H - BOTTOM + 70, `적 ${foe}기 · 아군 ${own}기 체력 -5 · 드론은 사라져요`, 26, own ? C.pink : C.gold, { ox: 0, w: 800 }));
    this.setActs([['폭발!', () => { const id = this.sel.id; this.commit(() => this.s.explode(id)); }, 'red'], ['뒤로', () => this.toAct(), 'ghost']]);
  }
  toUnload() { this.unloadList = []; this.nextUnloadSpot(); }
  nextUnloadSpot() {
    const u = this.sel, taken = this.unloadList;
    this.state = 'unload'; this.clearHl();
    this.spots = this.spotsCache.filter(([a, b]) => !taken.some(([c, d]) => a === c && b === d));
    for (const [x, y] of this.spots) this.mark(x, y, 0x5AFFA0, 0.45);
    for (const [x, y] of taken) this.mark(x, y, 0xFFE27A, 0.5);
    const more = taken.length > 0;
    this.setActs(more ? [['여기까지', () => this.doUnloadAll(), 'gold'], ['뒤로', () => this.toAct(), 'ghost']] : [['뒤로', () => this.toAct(), 'ghost']]);
    toast(this, `${taken.length + 1}번째로 내릴 자리를 누르세요`, C.sub, TOP + 60);
  }
  doUnload(x, y) {
    this.unloadList.push([x, y]);
    const u = this.sel; if (this.unloadList.length < u.cargo.length && this.spots.length > 1) return this.nextUnloadSpot();
    this.doUnloadAll();
  }
  doUnloadAll() { const id = this.sel.id, list = this.unloadList.slice(); this.commit(() => { for (const [x, y] of list) this.s.unload(id, x, y); const t = this.s.unit(id); if (t && !t.done) this.s.wait(id); }); }
  // 이동 확정 + 행동
  async commit(act) {
    if (this.busy || !this.sel || !this.ghost) return;   // 행동 버튼 연타
    const u = this.sel, [x, y] = this.ghost;
    this.busy = true; this.clearHl(); this.setActs(null);
    const c = this.views.get(u.id), [ox, oy] = this.xy(u.x, u.y); c.setPosition(ox, oy);   // 이동은 이미 보여 줬으므로 기록만
    try {
    this.s.move(u.id, x, y); this.s.events = this.s.events.filter(e => e.type !== 'move');
    const [px, py] = this.xy(u.x, u.y); c.setPosition(px, py);
    if (this.s.unit(u.id) && !this.s.unit(u.id).done) act();
    this.sel = null; this.ghost = null; this.state = 'idle';
    await this.drain();
    } catch (err) { console.warn('행동 처리 오류', err); this.s.events.length = 0; this.syncAll(); }
    this.sel = null; this.ghost = null; this.state = 'idle'; this.busy = false; this.showInfo(null); this.updateHud(); this.updateIdle(); this.drawDanger();
    if (this.s.over) return this.finish();
    // 모두 움직였으면 턴 종료 버튼 반짝
    if (!this.s.mine(this.me).some(u2 => !u2.done && !u2.inside)) this.tweens.add({ targets: this.endBtn, scale: 1.08, duration: 260, yoyo: true, repeat: 3 });
  }
  buildMenu(x, y) {
    const kind = TERRAIN[this.s.tile(x, y).t].builds, list = UNIT_ORDER.filter(t => UNITS[t].dom === kind), me = this.me;
    const rows = Math.ceil(list.length / 2), ph = 260 + rows * 170;
    const p = popup(this, { ground: '기지 생산', air: '비행장 생산', sea: '항구 생산' }[kind], 980, ph);
    const inst = coInstant(this.s.cos[me], this.s.lv(me));
    p.content.add(T(this, 0, -ph / 2 + 140, `자금 ${fmt(this.s.funds[me])} · ${inst ? '긴급 동원: 만든 유닛이 바로 움직여요!' : '만든 유닛은 다음 턴부터 움직여요'}`, 26, inst ? C.gold : C.sub, { w: 800 }));
    list.forEach((t, i) => {
      const U = UNITS[t], bx = (i % 2 ? 1 : -1) * 232, by = -ph / 2 + 260 + Math.floor(i / 2) * 170, cost = this.s.costOf(t, me), pipeOk = t !== 'piper' || this.s.pipeBase(x, y), ok = this.s.funds[me] >= cost && pipeOk;
      const g = this.add.graphics(); g.fillStyle(0x000000, ok ? 0.28 : 0.12).fillRoundedRect(bx - 222, by - 76, 444, 152, 20).lineStyle(2, ok ? 0xFFD45A : 0x666655, 0.6).strokeRoundedRect(bx - 222, by - 76, 444, 152, 20); p.content.add(g);
      const im = this.add.image(bx - 150, by, this.tk(`u_${t}_${TEAMS[me]}`)).setAlpha(ok ? 1 : 0.4); im.setScale(130 / Math.max(im.width, im.height)); p.content.add(im);
      p.content.add(T(this, bx - 70, by - 36, U.name, 30, ok ? C.text : C.dim, { ox: 0, w: 900 }));
      p.content.add(T(this, bx - 70, by + 6, fmt(cost) + (cost < U.cost ? ' ▼' : ''), 28, ok ? (cost < U.cost ? '#9BE07A' : C.gold) : C.dim, { ox: 0, w: 900 }));
      p.content.add(T(this, bx - 70, by + 44, pipeOk ? U.desc : '파이프와 이어진 기지에서만 만들어요', 18, pipeOk ? C.sub : C.pink, { ox: 0, w: 700, wrap: 280 }));
      const z = this.add.zone(bx, by, 444, 152).setInteractive({ useHandCursor: true }); p.content.add(z);
      z.on('pointerup', () => { if (!ok) return toast(this, pipeOk ? '자금이 부족해요' : '파이프와 이어진 기지에서만 만들어요', C.sub); p.close(); this.s.build(x, y, t); this.drain().then(() => this.updateHud()); });
    });
  }
  usePower() {
    const me = this.me, co = COS[this.s.cos[me]];
    if (this.busy || !this.s.powerReady(me, 1)) return;
    if (!this.s.powerReady(me, 2)) return this.firePower(1);
    const tg = this.s.powerReady(me, 3), p = popup(this, '필살기 선택', 900, tg ? 960 : 700), y0 = tg ? -230 : -120, gap = 230;
    const opt = (k, label, desc, style, lvl, col = C.sub) => { p.content.add(btn(this, 0, y0 + k * gap, 740, 140, label, () => { p.close(); this.firePower(lvl); }, { style, size: 30 })); p.content.add(T(this, 0, y0 + k * gap + 92, desc, 24, col, { w: 800, wrap: 760 })); };
    opt(0, `필살기 · ${co.power}`, co.pdesc, 'olive', 1);
    opt(1, `초필살기 · ${co.superp}`, co.sdesc, 'red', 2);
    if (tg) { const t2 = COS[this.s.tag[me]]; opt(2, `합동 필살기 · ${co.superp} + ${t2.superp}`, `두 지휘관의 초필살기를 한꺼번에! (${co.name} · ${t2.name})`, 'gold', 3, C.gold); }
  }
  async firePower(lvl) { if (this.busy || !this.human(this.s.turn)) return; this.busy = true; this.s.usePower(lvl); await this.drain(); this.busy = false; this.updateHud(); }
  /* 생산을 권할 자리: 일반 작전 앞쪽(작전 1~4) · 아직 3승 전 — 살 수 있는 유닛이 있는 빈 내 기지 [x, y] (없으면 null) */
  buildSpot() {
    if (this.mode !== 'campaign' || this.autoplay || this.demoOn || (load().wins || 0) >= BUILD_NUDGE.wins) return null;
    const st = M.STAGES.find(x => x.id === this.map.id); if (!st || st.n > BUILD_NUDGE.stages) return null;
    const s = this.s, me = this.me;
    for (let i = 0; i < s.tiles.length; i++) {
      const t = s.tiles[i], x = i % s.w, y = (i / s.w) | 0, kind = TERRAIN[t.t].builds;
      if (t.owner !== me || !kind || s.unitAt(x, y)) continue;
      if (UNIT_ORDER.some(u => UNITS[u].dom === kind && s.canBuild(x, y, u, me))) return [x, y];
    }
    return null;
  }
  /* 차량으로 강 칸을 눌렀을 때: 까닭 한 줄 + 지도에 있는 다리 칸을 잠깐 반짝 */
  riverNo() {
    const s = this.s, has = s.tiles.some(t => t.t === 'bridge');
    toast(this, has ? '전차 · 차량은 강에 못 들어가요 · 반짝이는 다리(=)로 건너요' : '전차 · 차량은 강에 못 들어가요 · 이 지도엔 다리가 없어 보병 · 헬기로 건너요', C.cyan, TOP + 60);
    s.tiles.forEach((t, i) => { if (t.t !== 'bridge') return; const [px, py] = this.xy(i % s.w, (i / s.w) | 0), r = this.add.rectangle(px, py, this.ts - 8, this.ts - 8).setStrokeStyle(6, 0x7FE0FF, 1).setDepth(30); this.tweens.add({ targets: r, alpha: 0.2, duration: 260, yoyo: true, repeat: 3, onComplete: () => r.destroy() }); });
  }
  /* 강 건너는 법 (v0.13 시트 #5): 그림 3칸(걸어서 · 다리로 · 날아서) — 강 있는 지도 첫 판에 한 번 + 일시정지 [작전 안내]에서 언제든 */
  riverGuide(force) {
    if (this.riverPop && this.riverPop.active && !this.riverPop.closing) return;
    if (!force) { const d = load(); d.tips.river = 1; save(); track('river_guide', { m: this.map.id, mode: this.mode }); }
    const has = this.s.tiles.some(t => t.t === 'bridge'), p = this.riverPop = popup(this, '강 건너는 법', 940, 1000);
    p.content.add(T(this, 0, -372, '이 지도엔 강이 있어요 · 유닛마다 건너는 길이 달라요', 26, C.sub, { w: 800 }));
    RIVER_HOW.forEach(([t, line], i) => {
      const y = -250 + i * 190, g = this.add.graphics(), ok = i !== 1;
      g.fillStyle(0x14160A, 0.6).fillRoundedRect(-420, y - 82, 840, 164, 24).lineStyle(2, ok ? 0x6E7A40 : 0x7FE0FF, 1).strokeRoundedRect(-420, y - 82, 840, 164, 24); p.content.add(g);
      const bg = this.add.image(-330, y, i === 1 ? 't_bridge_h' : 't_river_h'); bg.setDisplaySize(128, 128); if (i === 1) bg.setAngle(90); p.content.add(bg);
      const im = this.add.image(-330, y, this.tk(`u_${t}_b`)); im.setScale(104 / Math.max(im.width, im.height)); p.content.add(im);
      p.content.add(T(this, -240, y - 34, ['걸어서 건너요', '다리(=)로만 건너요', '날아서 건너요'][i], 34, ok ? C.text : C.cyan, { ox: 0, w: 900 }));
      p.content.add(T(this, -240, y + 26, line, 24, C.sub, { ox: 0, w: 800, wrap: 630, align: 'left' }));
    });
    p.content.add(T(this, 0, 300, has ? '일시정지 › 작전 안내 다시 보기에서 언제든 볼 수 있어요' : '이 지도엔 다리가 없어요 · 보병과 헬기로 건너요', 24, has ? C.sub : C.gold, { w: 800 }));
    p.content.add(btn(this, 0, 400, 420, 110, '알겠어요', () => p.close(), { style: 'gold', size: 36 }));
  }
  tutorial(head) {
    const d = load(); d.tips.war = 1; save();
    const p = popup(this, head ? '잘 보셨어요!' : '작전 안내', 940, 900);
    if (head) p.content.add(T(this, 0, -300, head, 26, C.gold, { w: 800, wrap: 820 }));
    const lines = ['① 아군 유닛을 누르면 갈 수 있는 칸이 파랗게', '② 칸을 누르면 이동 → 공격 · 점령 · 대기', '③ 공격 전에 정확한 피해와 반격이 보여요', '④ 야포·로켓포: 움직이지 않고 [공격] (사거리 빨간 칸)', '⑤ 보병으로 도시 점령 → 매일 자금 · 기지에서 생산', '적 본부를 점령하거나 적을 모두 무찌르면 승리!'];
    lines.forEach((s, i) => p.content.add(T(this, -390, -250 + i * 78, s, 30, i === 5 ? C.gold : C.text, { ox: 0, w: 800 })));
    const adv = mapAdvice(this.simMap);
    if (adv.river) p.content.add(T(this, 0, 225, '강 건너기 · 소총병·바주카병은 걸어서 · 전차·차량은 다리(=)로 · 헬기는 날아서', 24, C.cyan, { w: 800, wrap: 840 }));
    else if (this.map.tip) p.content.add(T(this, 0, 225, `팁 · ${this.map.tip}`, 26, C.green, { w: 800, wrap: 820 }));
    p.content.add(btn(this, 0, 350, 420, 110, head ? '직접 지휘하기' : '작전 시작', () => p.close(), { style: 'gold', size: 36 }));
  }

  // ── 일시정지 ──
  onBack() { if (!this.paused && !this.s.over) this.pause(); return true; }
  // 자동 작전 띠: 지도 위 '자동 작전 중' + [직접 지휘] (끄면 다음 행동부터 내가 지휘)
  autoBarShow() {
    if (this.autoBar) { this.autoBar.destroy(); this.autoBar = null; }
    if (!this.autoplay || this.s.over) return;
    const c = this.autoBar = this.add.container(0, 0).setDepth(850), y = TOP + 56;
    const g = this.add.graphics(); g.fillStyle(0x14160A, 0.88).fillRoundedRect(40, y - 40, W - 80, 80, 40).lineStyle(3, 0xFFD45A, 0.8).strokeRoundedRect(40, y - 40, W - 80, 80, 40); c.add(g);
    const t = T(this, 80, y - 2, '자동 작전 중 · 아군 AI 가 지휘해요', 28, C.gold, { ox: 0, w: 900 }); c.add(t);
    this.tweens.add({ targets: t, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });
    c.add(btn(this, W - 190, y - 2, 260, 66, '직접 지휘', () => { this.autoplay = false; track('auto_stop', { m: this.map.id, day: this.s.day }); c.destroy(); this.autoBar = null; toast(this, '이번 행동이 끝나면 직접 지휘해요', C.sub, TOP + 140); }, { style: 'ghost', size: 26 }));
  }
  pause() {
    if (this.paused) return; this.paused = true;
    const resume = () => { p.close(); this.time.delayedCall(150, () => { this.paused = false; }); };
    const p = popup(this, '작전 일시정지', 820, 1120, { closable: false, onBack: () => resume() });
    p.content.setY(-70);
    p.content.add(btn(this, 0, -230, 520, 130, '계속하기', resume, { style: 'gold', icon: 'i_play', size: 40 }));
    p.content.add(btn(this, 0, -80, 520, 100, `속도 ${this.speed === 1 ? '보통' : '빠르게'}`, () => { this.speed = this.speed === 1 ? 2 : 1; resume(); toast(this, this.speed === 2 ? '적 턴을 빠르게 보여 줘요' : '보통 속도', C.sub); }, { style: 'olive', size: 32 }));
    const d = load(), cut = btn(this, 0, 50, 520, 100, `전투 장면 ${d.cutscene === false ? '끔' : '켬'}`, () => { d.cutscene = d.cutscene === false; save(); cut.setLabel(`전투 장면 ${d.cutscene === false ? '끔' : '켬'}`); }, { style: 'olive', size: 32 }); p.content.add(cut);
    const tk = btn(this, 0, 165, 520, 100, `전투 대사 ${d.talk === false ? '끔' : '켬'}`, () => { d.talk = d.talk === false; save(); tk.setLabel(`전투 대사 ${d.talk === false ? '끔' : '켬'}`); }, { style: 'olive', size: 32 }); p.content.add(tk);
    /* v0.13 시트 #4 · #5: 안내를 놓쳤어도 전투 중 언제든 다시 — 조작법(+ 강이 있으면 건너는 법) */
    p.content.add(btn(this, 0, 290, 520, 100, '작전 안내 다시 보기', () => { resume(); this.time.delayedCall(260, () => { if (mapAdvice(this.simMap).river) this.riverGuide(true); else this.tutorial(); }); }, { style: 'ghost', size: 32 }));
    p.content.add(btn(this, 0, 440, 420, 96, '항복하고 나가기', () => { p.close(); this.paused = false; this.s.over = true; this.s.winner = this.foe; this.finish(true); }, { style: 'red', size: 30 }));
  }

  // ── 전투 장면 (원작처럼 양쪽 부대가 마주 보고 싸우는 컷신) ──
  cutsceneOn() { return load().cutscene !== false && this.speed <= 2; }
  async cutscene(e, ctr) {
    const s = this.s, ap = e.ap, A = { type: e.aType, p: ap, hp: e.aHp }, D = { type: e.dType, p: ap === 1 ? 2 : 1, hp: e.dHp };
    const au = s.unit(e.a), du = s.unit(e.d);
    const tileOf = u => (u ? s.tile(u.x, u.y).t : 'plain');
    const L = ap === 1 ? A : D, Rr = ap === 1 ? D : A;   // 파랑은 왼쪽 · 빨강은 오른쪽
    L.t = L === A ? tileOf(au) : tileOf(du); Rr.t = Rr === A ? tileOf(au) : tileOf(du);
    const c = this.add.container(0, 0).setDepth(960).setScrollFactor(0), cy = H / 2, bh = 560;
    let skip = false; const tws = [];   // 건너뛰면 남은 숫자 tween 을 꼭 정리 (지워진 글자에 그리면 게임 전체가 멈춤)
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x0A0C06, 0.75).setInteractive(); dim.on('pointerup', () => { skip = true; }); c.add(dim);
    const side = (S, x0) => {
      const key = { road: 't_road_h', river: 't_river_h', bridge: 't_bridge_h', city: 't_plain', base: 't_plain', air: 't_plain', port: 't_sea', hq: 't_plain' }[S.t] || `t_${S.t}`;
      const bg = this.add.image(x0 + W / 4, cy, this.textures.exists(key) ? key : 't_plain').setDisplaySize(W / 2, bh); c.add(bg);
      c.add(this.add.rectangle(x0 + W / 4, cy - bh / 2 + 70, W / 2, 140, 0x000000, 0.25));
      c.add(this.add.rectangle(x0 + W / 4, cy, W / 2 - 6, bh, 0, 0).setStrokeStyle(6, S.p === 1 ? 0x3E7FD8 : 0xD9472E));
      S.x0 = x0; S.sprites = [];
      const foot = FOOT.includes(S.type), n = foot ? Math.max(1, Math.ceil(S.hp / 20)) : 1, key2 = this.tk(`u_${S.type}_${TEAMS[S.p]}`);
      const slots = foot ? [[0.3, 0.38], [0.65, 0.3], [0.45, 0.55], [0.75, 0.6], [0.25, 0.72]] : [[0.5, 0.52]];
      for (let i = 0; i < n; i++) { const [fx, fy] = slots[i]; const im = this.add.image(x0 + (S.p === 1 ? fx : 1 - fx) * W / 2, cy - bh / 2 + fy * bh + 60, key2); im.setScale((foot ? 190 : 360) / Math.max(im.width, im.height)); if (UNITS[S.type].dom === 'air') im.y -= 60; c.add(im); S.sprites.push(im); }
      S.hpT = T(this, x0 + W / 4, cy - bh / 2 + 50, '', 46, C.text, { w: 900, stroke: '#14160A', thick: 8 }); c.add(S.hpT); S.hpT.setText(`${UNITS[S.type].name}  ${Math.ceil(S.hp / 10)}`);
    };
    side(L, 0); side(Rr, W / 2);
    c.add(this.add.rectangle(W / 2, cy, 8, bh, 0x14160A));
    c.setAlpha(0); await new Promise(r => this.tweens.add({ targets: c, alpha: 1, duration: 160, onComplete: r }));
    const wait = ms => skip ? Promise.resolve() : sleep(this, ms);
    const strike = async (Atk, Def, dmg) => {
      if (!Atk.sprites.length) return;
      audio.play(SND[Atk.type], { volume: 0.7 });
      for (const im of Atk.sprites) { const dx = Atk.p === 1 ? 24 : -24; this.tweens.add({ targets: im, x: im.x + dx, duration: 90, yoyo: true }); }
      const shots = UNITS[Atk.type].indirect ? 2 : FOOT.includes(Atk.type) ? Atk.sprites.length * 2 : 4;
      for (let k = 0; k < shots; k++) {
        const from = Atk.sprites[k % Atk.sprites.length], to = Def.sprites[k % Math.max(1, Def.sprites.length)] || { x: Def.x0 + W / 4, y: cy };
        const b = this.add.image(from.x + (Atk.p === 1 ? 60 : -60), from.y - 20, 'glow').setTint(0xFFF0A0).setBlendMode('ADD').setScale(0.25); c.add(b);
        const mz = this.add.image(b.x, b.y, 'glow').setTint(0xFFD060).setBlendMode('ADD').setScale(0.5); c.add(mz); this.tweens.add({ targets: mz, alpha: 0, scale: 0.9, duration: 120, onComplete: () => mz.destroy() });
        this.tweens.add({ targets: b, x: to.x, y: to.y - 10, duration: 220, delay: k * 70, onComplete: () => { b.destroy(); if (!c.active) return; const f = this.add.image(to.x, to.y, 'glow').setTint(0xFFB050).setBlendMode('ADD').setScale(0.3); c.add(f); this.tweens.add({ targets: f, scale: 1.3, alpha: 0, duration: 260, onComplete: () => f.destroy() }); } });
      }
      await wait(260 + shots * 70);
      if (dmg > 0) { audio.play(dmg > 40 ? 'sfx_explode' : 'sfx_mg', { volume: 0.6 }); this.cameras.main.shake(120, 0.005); }
      for (const im of Def.sprites) this.tweens.add({ targets: im, x: im.x + 10, duration: 40, yoyo: true, repeat: 3 });
      const before = Def.hp; Def.hp = Math.max(0, Def.hp - dmg);
      const tc = this.tweens.addCounter({ from: Math.ceil(before / 10), to: Math.ceil(Def.hp / 10), duration: 400, onUpdate: tw => { if (Def.hpT.active) Def.hpT.setText(`${UNITS[Def.type].name}  ${Math.round(tw.getValue())}`); } }); tws.push(tc);
      const keep = FOOT.includes(Def.type) ? Math.ceil(Def.hp / 20) : Def.hp > 0 ? 1 : 0;
      while (Def.sprites.length > keep) { const im = Def.sprites.pop(); this.tweens.add({ targets: im, alpha: 0, y: im.y + 30, angle: Def.p === 1 ? -25 : 25, duration: 360, onComplete: () => im.destroy() }); }
      await wait(520);
    };
    await strike(A, D, e.dmg);
    if (ctr && D.hp > 0) await strike(D, A, ctr.dmg);
    await wait(250);
    await new Promise(r => this.tweens.add({ targets: c, alpha: 0, duration: 160, onComplete: () => { for (const t of tws) t.remove(); this.tweens.killTweensOf(c.getAll()); c.destroy(); r(); } }));
  }

  // ── 끝 ──
  finish(surrender) {
    if (this.ended) return; this.ended = true; this.busy = true;
    const s = this.s, win = s.winner === 1;
    audio.stopMusic(); audio.play(win || this.mode === 'versus' ? 'sfx_win' : 'sfx_lose', { volume: 0.8 });
    try { localStorage.removeItem('front_tactics_resume'); } catch { /* */ }
    if (this.mode === 'versus') {   // 2인 대전: 기록·경험치 없이 승자만
      const r = { mode: 'versus', winner: s.winner, day: s.day, cos: s.cos.slice(), kills: s.stats.kills.slice(), lost: s.stats.lost.slice(), mapId: this.map.id, custom: this.map.custom ? this.map : null, why: surrender ? 'surrender' : this.winWhy };
      this.time.delayedCall(surrender ? 100 : 900, () => { this.cameras.main.fadeOut(500, 20, 22, 10); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Result', r)); });
      return;
    }
    const r = { mode: this.mode, mapId: this.map.id, win, day: s.day, lost: s.stats.lost[1], kills: s.stats.kills[1], captures: this.captures, built: s.stats.built[1], powers: this.powers, co: this.co, tag: this.tagCo, why: surrender ? 'surrender' : this.winWhy, dealt: s.stats.dealt.slice(), units0: (this.simMap.units || []).filter(u => u.p === 1 && !u.support).length, support: this.support, kits: this.kits, auto: this.autoUsed, undos: this.undoN, custom: this.map.custom ? this.map : null, enemyTag: this.data0.enemyTag, limit: this.data0.limit, week: this.week };
    const res = M.finish(r); r.fails = noteResult(r);
    const rd = { ...r, ...res, level: this.level, enemyCo: this.enemyCo }, st = this.mode === 'campaign' && win && STORY[this.map.id], d = load();
    const to = st && st.win && !(d.seenWin || {})[this.map.id] ? (((d.seenWin ||= {})[this.map.id] = 1), save(), ['Story', { lines: st.win, foe: this.enemyCo, title: '작전 성공', next: ['Result', rd] }]) : ['Result', rd];
    this.time.delayedCall(surrender ? 100 : 900, () => { this.cameras.main.fadeOut(500, 20, 22, 10); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(...to)); });
  }
}
