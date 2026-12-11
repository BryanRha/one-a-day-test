// 레이스 화면: core/race.js 시뮬레이션을 고정 간격으로 돌리고 상태·사건을 그림·소리로 옮긴다.
import { W, H } from '../config.js?v=798bf6d9f2';
import { Race, LANES, CARS, FEVER_FULL, FEVER_TIME, CHANT, DODGE, laneX, ROAD_X, LANE_W } from '../core/race.js?v=798bf6d9f2';
// 스·트·레·스·차·차·차 — 한 글자씩 도레미파솔라도로 올라가며 커짐
const CHANT_VO = ['vo_seu', 'vo_teu', 'vo_re', 'vo_seu', 'vo_cha', 'vo_cha', 'vo_cha'];
const CHANT_ST = [0, 2, 4, 5, 7, 9, 12];
const CHANT_COL = ['#FF6B6B', '#FF9F43', '#FFD23F', '#6EE7A8', '#4DC3FF', '#7A8BFF', '#FF6FB5'];
import { decide, blockedSide } from '../core/ai.js?v=798bf6d9f2';
import { txt, fmt, fit, iconButton, button, popup, toast, soundToggles } from '../ui.js?v=798bf6d9f2';
import { audio } from '../audio.js?v=798bf6d9f2';
import { load, save } from '../save.js?v=798bf6d9f2';
import { carStats, CAR_INFO } from '../meta.js?v=798bf6d9f2';
import { ZONES } from './Boot.js?v=798bf6d9f2';
import { inOAD, exitToOAD } from '../oad.js?v=798bf6d9f2';
import { bm } from '../oad_bm.js?v=798bf6d9f2';
import { contOffer, COUNTDOWN } from '../core/cont.js?v=798bf6d9f2';
import { HELP } from '../core/help.js?v=798bf6d9f2';
import { helpCheck, helpNoteRun, track, adLeft, adUse } from '../bmflow.js?v=798bf6d9f2';
import { skinKey, activeSkin, SKINS } from '../skin.js?v=798bf6d9f2';

const DT = 1 / 60;
// 차종 → 그림 (승용차·경차는 색 여러 가지)
const CAR_KEYS = {
  sedan: ['traffic_sedan_blue', 'traffic_sedan_yellow', 'traffic_sedan_purple'],
  mini: ['traffic_mini_pink', 'traffic_mini_orange'],
  bus: ['traffic_bus'], truck: ['traffic_truck'], tanker: ['traffic_tanker'], police: ['traffic_police'],
  crate: ['boss_crate'], barrel: ['boss_barrel'],
};
const ITEM_KEY = { coin: 'item_coin', gold: 'item_gold', fuel: 'item_fuel', magnet: 'item_magnet', booster: 'item_booster', jump: 'item_jump' };
const ITEM_NAME = { fuel: '연료 +18', magnet: '자석!', booster: '부스터!', jump: '점프 충전!' };
const PL = 180;   // 내 차 길이(px)

class Pool {
  constructor(make) { this.make = make; this.live = new Map(); this.free = []; this.frame = 0; }
  begin() { this.frame++; }
  get(id) { let o = this.live.get(id); if (!o) { o = this.free.pop() || this.make(); o.setVisible(true).setActive(true); o._new = true; this.live.set(id, o); } else o._new = false; o._seen = this.frame; return o; }
  end() { for (const [id, o] of this.live) if (o._seen !== this.frame) { this.live.delete(id); o.setVisible(false).setActive(false); this.free.push(o); } }
}

export class PlayScene extends Phaser.Scene {
  constructor() { super('Play'); }

  create() {
    const d = load();
    this.race = new Race({ seed: (Date.now() & 0xffffff) + 1, H, driver: d.driver, car: carStats() });
    this.s = this.race.s;
    this.acc = 0; this.over = false; this.finished = false; this.paused = false; this.zone = 0; this.endT = 0; this.lowFuelT = 0;
    this.bot = new URLSearchParams(location.search).has('bot');
    this.slowT = 0; this.guide = (d.totals.dodges || 0) < 6 && !this.bot; this.guideN = 0; this.guideCar = null;
    this.botT = 0;
    /* 원어데이 BM: 장면은 판마다 재사용되므로 상태를 모두 초기화 */
    this.oadRevives = 0; this.reviveAt = 0; this.helped = false; this.asking = false; this.contOffers = [];
    this.runsBefore = d.totals.runs; this.bestDist = d.bestDist; this.bestScore = d.best;

    // 도로 (구역이 바뀌면 서서히 전환)
    this.roadA = this.add.tileSprite(W / 2, H / 2, W, H, 'road_0').setDepth(0);
    this.roadB = this.add.tileSprite(W / 2, H / 2, W, H, 'road_1').setDepth(1).setAlpha(0);
    this.L = { ground: this.add.layer().setDepth(5), cars: this.add.layer().setDepth(10), fly: this.add.layer().setDepth(30), fx: this.add.layer().setDepth(40) };
    this.speedLines = this.add.particles(0, 0, 'glow', { x: { min: 0, max: W }, y: -80, speedY: { min: 2600, max: 3400 }, lifespan: 700, scaleX: 0.05, scaleY: { min: 1.2, max: 2.2 }, alpha: { start: 0.5, end: 0 }, frequency: 22, quantity: 2, emitting: false, blendMode: 'ADD' }).setDepth(45);

    this.makeScenery();
    this.makePools();
    this.makePlayer();
    this.makeBoss();
    this.makeHud();
    this.makeInput();
    audio.music('bgm_race', this);
    audio.prefetch(this, ['bgm_fever', 'bgm_boss']);
    this.cameras.main.fadeIn(300, 20, 26, 50);
    if (!d.tips.practice && !this.bot) this.time.delayedCall(700, () => this.startPractice());
    else if (!this.bot && helpCheck()) this.offerHelp();
    window.__play = this;
  }

  // 길가 풍경: 구역별 장식이 양쪽 길가를 따라 흘러감 (도로보다 아래 깊이, 차보다 아래)
  makeScenery() {
    this.side = []; this.sideFree = []; this.sideY = [0, 120];
    this.L.side = this.add.layer().setDepth(3);
    for (let i = 0; i < 6; i++) for (const sd of [0, 1]) this.spawnSide(sd, -i * 330 - sd * 160 + H);
  }
  spawnSide(sd, y) {
    const list = ZONES[this.zone].side, key = list[Math.floor(Math.random() * list.length)];
    let o = this.sideFree.pop();
    if (!o) { o = this.add.image(0, 0, key); this.L.side.add(o); }
    o.setTexture(key).setVisible(true);
    const sz = key === 'side_lamp' || key === 'side_hydrant' ? 96 : key === 'side_shells' ? 104 : 132;
    o.setScale(sz / Math.max(o.width, o.height) * (0.9 + Math.random() * 0.2));
    o.setFlipX(sd === 1 && Math.random() < 0.5).setAngle((Math.random() - 0.5) * 20);
    o.setPosition(sd === 0 ? ROAD_X * 0.45 : W - ROAD_X * 0.45, y);
    o.sd = sd; this.side.push(o);
  }
  scrollScenery(dy) {
    let minY = [1e9, 1e9];
    for (const o of this.side) { o.y += dy; if (o.y < minY[o.sd]) minY[o.sd] = o.y; }
    for (let i = this.side.length - 1; i >= 0; i--) { const o = this.side[i]; if (o.y > H + 120) { o.setVisible(false); this.sideFree.push(o); this.side.splice(i, 1); } }
    for (const sd of [0, 1]) if (minY[sd] > -60) this.spawnSide(sd, minY[sd] - 260 - Math.random() * 180);
  }

  makeBoss() {
    // 경고: 상자가 떨어질 차로 (빨간 띠 + 느낌표)
    this.warnRect = this.add.rectangle(0, 0, LANE_W - 16, 100, 0xFF3B5B, 0.25).setOrigin(0.5, 0).setDepth(4).setVisible(false);
    this.warnIco = txt(this, 0, 0, '!', 110, '#FF3B5B', { stroke: '#FFFFFF', thick: 14 }).setDepth(44).setVisible(false);
    const c = this.add.container(0, -999).setDepth(31).setVisible(false);
    const sh = this.add.image(10, 30, 'glow').setTint(0x000000).setAlpha(0.4).setScale(5, 5.5);
    const img = this.add.image(0, 0, 'boss_truck'); img.setScale(400 / img.width);
    const hpBg = this.add.rectangle(0, 236, 360, 34, 0x101830, 0.85).setStrokeStyle(4, 0xFFFFFF);
    const hp = this.add.rectangle(-174, 236, 348, 22, 0xFF5A5A).setOrigin(0, 0.5);
    const name = txt(this, 0, 282, `심술 트럭`, 40, '#FFE14D', { stroke: '#101830', thick: 10 });
    c.add([sh, img, hpBg, hp, name]); c.img = img; c.hp = hp; c.nameT = name; c.k = img.scaleX;
    this.bossC = c;
  }
  baseMusic() { const b = this.s.boss; return b && b.phase !== 'leave' ? 'bgm_boss' : 'bgm_race'; }
  shootStar(dmg) {
    const s = this.s, b = s.boss; if (!b) return;
    for (let i = 0; i < dmg; i++) {
      const st = this.add.image(s.p.x + (i ? 40 : 0), s.p.y - 120, 'boss_star').setDepth(46).setScale(0.55).setBlendMode('ADD');
      this.tweens.add({ targets: st, x: b.x + (i ? 30 : -10), y: b.y + 60, duration: 300, delay: i * 90, ease: 'Quad.easeIn', onComplete: () => {
        st.destroy();
        audio.play('sfx_smash', { volume: 0.6, gap: 30 });
        this.burst.setParticleTint(0xFFE14D); this.burst.emitParticleAt(b.x, b.y + 60, 12);
        this.bossC.img.setTintFill(0xFFFFFF); this.time.delayedCall(70, () => this.bossC.img.clearTint());
        this.tweens.add({ targets: this.bossC.img, scaleX: this.bossC.k * 1.06, scaleY: this.bossC.k * 0.94, duration: 60, yoyo: true });
      } });
    }
    this.pop(b.x, b.y - 140, `-${dmg}`, '#FFE14D', 70);
  }

  makePools() {
    const L = this.L;
    this.pCar = new Pool(() => { const c = this.add.container(0, 0); const sh = this.add.image(10, 18, 'glow').setTint(0x000000).setAlpha(0.35); const sp = this.add.image(0, 0, 'traffic_sedan_blue'); const siren = this.add.image(0, -10, 'glow').setBlendMode('ADD').setVisible(false); c.add([sh, sp, siren]); c.sh = sh; c.sp = sp; c.siren = siren; L.cars.add(c); return c; });
    this.pItem = new Pool(() => { const c = this.add.container(0, 0); const g = this.add.image(0, 0, 'glow').setBlendMode('ADD').setScale(1.3).setAlpha(0.6); const sp = this.add.image(0, 0, 'item_coin'); c.add([g, sp]); c.g = g; c.sp = sp; L.ground.add(c); return c; });
    this.pOil = new Pool(() => { const i = this.add.image(0, 0, 'prop_oil'); L.ground.add(i); return i; });
    this.fxFree = [];
    this.flyers = [];
    // 체크포인트 아치: 바둑판 띠 + 깃발 기둥 + 글자
    const cp = this.add.container(0, -999);
    const g = this.add.graphics();
    for (let x = 0; x < W; x += 54) for (let r = 0; r < 2; r++) g.fillStyle(((x / 54) + r) % 2 ? 0x1E2A52 : 0xFFFFFF).fillRect(x, r * 27, 54, 27);
    cp.add([g, this.add.rectangle(40, -40, 22, 150, 0xFF6B3D), this.add.rectangle(W - 40, -40, 22, 150, 0xFF6B3D), this.add.rectangle(W / 2, -60, 640, 90, 0x1E2A52, 0.92).setStrokeStyle(6, 0xFFE14D), txt(this, W / 2, -62, 'CHECKPOINT', 60, '#FFE14D')]);
    L.ground.add(cp);
    this.cp = cp;
  }

  makePlayer() {
    const d = load();
    this.pShadow = this.add.image(0, 0, 'glow').setTint(0x000000).setAlpha(0.45);
    // 내 차 표식: 바닥에 노란 빛 (교통 차량과 구분)
    this.marker = this.add.image(0, 0, 'glow').setTint(0xFFE14D).setBlendMode('ADD').setAlpha(0.55);
    this.boostAura = this.add.sprite(0, 0, 'sheet_dash').setVisible(false).setScale(1.6, 2).setBlendMode('ADD').setTint(0xFF9A3C);
    this.exhaust = this.add.particles(0, 0, 'glow', { speedY: { min: 200, max: 360 }, speedX: { min: -40, max: 40 }, lifespan: 500, scale: { start: 0.35, end: 0.9 }, alpha: { start: 0.35, end: 0 }, tint: 0xDDDDDD, frequency: 40 });
    this.flame = this.add.particles(0, 0, 'glow', { speedY: { min: 500, max: 800 }, speedX: { min: -60, max: 60 }, lifespan: 260, scale: { start: 0.7, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xFFE14D, 0xFF8A1F, 0xFF4D2D], blendMode: 'ADD', frequency: 14, emitting: false });
    this.wind = this.add.particles(0, 0, 'glow', { x: { min: -90, max: 90 }, y: { min: -160, max: 60 }, speedY: { min: 900, max: 1300 }, lifespan: 260, scaleX: 0.06, scaleY: { start: 1.4, end: 0.5 }, alpha: { start: 0.6, end: 0 }, frequency: 20, emitting: false, blendMode: 'ADD' });
    /* 스킨(원어데이 · 겉모습만): 다시 칠한 차 + 바닥 빛 · 불꽃 색 */
    const sk = activeSkin(); this.skin = sk;
    if (sk) { this.marker.setTint(SKINS[sk].glow); this.flame.setParticleTint(SKINS[sk].flame[1]); }
    this.car = this.add.image(0, 0, skinKey(this, CAR_INFO[d.car].key, sk));
    this.carScale = 200 / this.car.height;
    this.car.setScale(this.carScale);
    this.L.cars.add([this.marker, this.pShadow, this.boostAura, this.exhaust, this.flame, this.wind, this.car]);
    this.burst = this.add.particles(0, 0, 'spark', { lifespan: { min: 300, max: 600 }, speed: { min: 200, max: 600 }, scale: { start: 0.6, end: 0 }, alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, blendMode: 'ADD', emitting: false }).setDepth(46);
    this.tilt = 0;
  }

  makeHud() {
    const D = 100;
    this.add.rectangle(W / 2, 0, W, 250, 0x101830, 0.55).setOrigin(0.5, 0).setDepth(D - 1);
    this.hDist = txt(this, 40, 70, '0m', 76, '#FFFFFF', { ox: 0 }).setDepth(D);
    this.hScore = txt(this, W / 2 + 30, 70, '0', 64, '#FFE14D').setDepth(D);
    this.add.image(W - 300, 150, 'item_coin').setDisplaySize(56, 56).setDepth(D);
    this.hCoin = txt(this, W - 262, 150, '0', 42, '#FFFFFF', { ox: 0 }).setDepth(D);
    iconButton(this, W - 76, 70, 'ic_pause', () => this.pause(), 112, { bg: 'rbtn' }).setDepth(D);   /* 차고 설정(렌치)과 같은 자리 · 같은 둥근 단추 */
    // 연료 게이지
    this.add.image(64, 162, 'item_fuel').setDisplaySize(64, 64).setDepth(D);
    this.add.rectangle(110, 162, 480, 40, 0x000000, 0.45).setOrigin(0, 0.5).setStrokeStyle(4, 0xFFFFFF, 0.7).setDepth(D);
    this.fuelBar = this.add.rectangle(114, 162, 472, 32, 0x6EE7C8).setOrigin(0, 0.5).setDepth(D);
    /* 응원 선물을 받은 판: 연료통이 커졌다는 표시 */
    this.giftTag = txt(this, 110 + 480 + 16, 162, `응원 +${HELP.fuel}`, 30, '#FFE14D', { ox: 0, stroke: '#101830', thick: 8 }).setDepth(D).setVisible(false);
    // 피버 게이지 (오른쪽 세로)
    this.add.rectangle(W - 34, H * 0.42, 30, 420, 0x000000, 0.4).setStrokeStyle(3, 0xFFFFFF, 0.6).setDepth(D);
    this.feverBar = this.add.rectangle(W - 34, H * 0.42 + 206, 22, 4, 0xFF8A1F).setOrigin(0.5, 1).setDepth(D);
    txt(this, W - 34, H * 0.42 - 240, '피버', 30, '#FFB36B').setDepth(D);
    // 콤보
    this.hCombo = txt(this, W / 2, 440, '', 96, '#FFE14D', { thick: 14 }).setDepth(D).setAlpha(0);
    this.hComboSub = txt(this, W / 2, 520, '', 38, '#FFFFFF').setDepth(D).setAlpha(0);
    // 스트레스 차차차 글자판: 칼치기를 이을 때마다 한 글자씩 켜짐 → 다 켜지면 피버
    this.chantBg = this.add.rectangle(W / 2, 312, 760, 100, 0x101830, 0.55).setStrokeStyle(4, 0xFFFFFF, 0.35).setDepth(D - 1);
    // 콤보 남은 시간 (이 줄이 다 줄면 글자가 처음부터)
    this.chantTime = this.add.rectangle(W / 2 - 370, 356, 740, 10, 0xFFE14D).setOrigin(0, 0.5).setDepth(D);
    this.chant = CHANT.map((ch, i) => txt(this, W / 2 - 320 + i * 96 + (i >= 4 ? 28 : 0), 312, ch, 64, '#5A6488', { stroke: '#101830', thick: 10 }).setDepth(D));
    // 점프 버튼
    this.jumpBtn = this.add.container(W - 130, H - 170).setDepth(D);
    this.jumpRing = this.add.graphics();
    this.jumpBtn.add([this.add.circle(0, 0, 92, 0x101830, 0.6), this.jumpRing, this.add.image(0, -4, 'item_jump').setDisplaySize(110, 110), txt(this, 0, 74, '점프', 30, '#FFFFFF')]);
    this.jumpBtn.setSize(190, 190).setInteractive().on('pointerdown', (p, x, y, e) => { e.stopPropagation(); this.race.jump(); });
  }

  // 화면 왼쪽/오른쪽 탭 → 차로 이동 · 좌우 밀기도 됨 · 위로 밀기 → 점프 · 공중에서도 좌우가 바로 먹음
  // 손가락마다 따로 기억(포인터 id) — 점프 버튼을 누른 손가락은 여기 안 들어옴(버튼이 전파를 멈춤)
  // 예전엔 버튼이 남긴 깃발이 다음 좌우 탭 하나를 버려서, 버튼으로 뛰면 공중에서 첫 탭이 안 먹었음(테스터 12-09)
  makeInput() {
    this.downs = {};
    this.input.on('pointerdown', p => { if (p.y < 250) return; this.downs[p.id] = { x: p.x, y: p.y }; });
    this.input.on('pointerup', p => {
      const d = this.downs[p.id]; if (!d) return;
      delete this.downs[p.id];
      const dx = p.x - d.x, dy = p.y - d.y;
      if (dy < -90 && Math.abs(dy) > Math.abs(dx)) this.race.jump();
      else if (Math.abs(dx) > 60) this.race.move(Math.sign(dx));
      else this.race.move(p.x < W / 2 ? -1 : 1);
    });
    const k = this.input.keyboard;
    // 같은 키 이벤트는 한 번만: Phaser 3.90 은 키가 들어올 때마다 그 프레임의 키 큐 전체를 다시 돌려서
    // 한 프레임에 두 키(점프 ↑ + 바로 →)가 오면 앞 키를 한 번 더 내보냄 → → 가 두 칸 가던 것 막음
    const seen = new WeakSet(), once = f => e => { if (seen.has(e)) return; seen.add(e); f(); };
    if (k) { k.on('keydown-LEFT', once(() => this.race.move(-1))); k.on('keydown-RIGHT', once(() => this.race.move(1))); k.on('keydown-UP', once(() => this.race.jump())); k.on('keydown-SPACE', once(() => this.race.jump())); }
  }

  // ── ① 첫 판 따라하기 (3단계, 연습 중엔 연료가 줄지 않음) ──
  startPractice() {
    this.tut = { step: 0, moves: 0, dodges: 0, t: 0 };
    this.guide = true;
    this.comboBase = this.race.d.combo; this.race.d.combo = Math.max(this.comboBase, 6);   // 연습 중엔 콤보 유지 시간을 넉넉히
    const c = this.add.container(W / 2, 700).setDepth(97);
    const box = this.add.rectangle(0, 0, 940, 230, 0x101830, 0.82).setStrokeStyle(5, 0xFFE14D);
    const step = txt(this, -430, -78, '', 30, '#FFE14D', { ox: 0 });
    const title = txt(this, 0, -14, '', 50, '#FFFFFF');
    const sub = txt(this, 0, 56, '', 32, '#9AE8FF');
    const skip = this.add.container(390, -78); skip.add([this.add.rectangle(0, 0, 150, 52, 0xFFFFFF, 0.15).setStrokeStyle(2, 0xFFFFFF, 0.6), txt(this, 0, 0, '건너뛰기', 26, '#FFFFFF')]);
    skip.setSize(150, 52).setInteractive({ useHandCursor: true }).on('pointerdown', (pt, x, y, e) => { e.stopPropagation(); this.endPractice(true); });
    c.add([box, step, title, sub, skip]);
    this.tutUI = { c, step, title, sub };
    this.nextPractice();
  }
  nextPractice() {
    const T = this.tut; T.step++; T.t = 0;
    this.race.s.practice = T.step;
    const S = [null,
      ['👈 화면 왼쪽 · 오른쪽을 탭 👉', '차로를 바꿔요 (세 번 해 보세요)'],
      ['앞차에 바짝 붙었다가 옆으로 휙!', '= 칼치기 · 가까울수록 PERFECT (세 번)'],
      ['칼치기를 계속 이어 가요!', '스·트·레·스·차·차·차 7글자를 채우면 피버'],
    ][T.step];
    if (!S) return this.endPractice(false);
    const U = this.tutUI;
    U.step.setText(`연습 ${T.step}/3`); U.title.setText(S[0]); U.sub.setText(S[1]);
    U.c.setScale(0.6).setAlpha(0); this.tweens.add({ targets: U.c, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    if (T.step > 1) audio.play('sfx_checkpoint', { volume: 0.5 });
    if (T.step === 3) this.tweens.add({ targets: this.chantBg, scaleX: 1.06, scaleY: 1.2, duration: 300, yoyo: true, repeat: 5 });
  }
  practiceEvent(e) {
    const T = this.tut; if (!T) return;
    if (T.step === 1 && e.type === 'lane' && ++T.moves >= 3) this.nextPractice();
    else if (T.step === 2 && e.type === 'honk' && ++T.dodges >= 3) this.nextPractice();
    else if (T.step === 3 && e.type === 'fever') this.time.delayedCall(600, () => this.endPractice(false));
  }
  endPractice(skipped) {
    if (!this.tut) return;
    this.tut = null; this.race.s.practice = 0; this.race.d.combo = this.comboBase;
    const d = load(); d.tips.practice = 1; d.tips.controls = 1; save();
    if (this.tutUI) { const c = this.tutUI.c; this.tweens.add({ targets: c, alpha: 0, scale: 0.8, duration: 200, onComplete: () => c.destroy() }); this.tutUI = null; }
    this.banner(skipped ? '바로 달려요!' : '연습 끝!', '이제 연료가 줄어요 · 체크포인트를 지나 멀리!', 0x2E9E6A);
  }

  // ── ② 처음 볼 때만 뜨는 짧은 팁 (잠깐 느리게) ──
  tipOnce(key, title, sub, color = 0x3B5BDB) {
    if (this.bot) return;
    const d = load(); d.tips.seen = d.tips.seen || {};
    if (d.tips.seen[key]) return; d.tips.seen[key] = 1; save();
    this.tipSlowT = 1.6;
    const c = this.add.container(W / 2, H * 0.47).setDepth(96);
    c.add([this.add.rectangle(0, 0, 920, 190, color, 0.9).setStrokeStyle(5, 0xFFFFFF), txt(this, 0, -34, title, 46, '#FFFFFF'), txt(this, 0, 38, sub, 32, '#FFF3C2')]);
    c.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, y: c.y - 40, delay: 2600, duration: 300, onComplete: () => c.destroy() });
  }

  update(time, dms) {
    if (this.paused) return;
    const real = Math.min(0.05, dms / 1000);
    // 슬로모션: 차차차! 순간(짧게) · 첫 칼치기 안내(길게)
    let k = 1;
    if (this.slowT > 0) { this.slowT -= real; k = 0.3; }
    if (this.guideOn) k = Math.min(k, 0.35);
    if (this.tipSlowT > 0) { this.tipSlowT -= real; k = Math.min(k, 0.35); }
    const dt = real * k;
    this.acc += dt;
    let n = 0;
    while (this.acc >= DT && n < 5) {
      this.acc -= DT; n++;
      if (this.bot && this.s.status === 'play') { this.botT -= DT; if (this.botT <= 0) { this.botT = 0.1; const d = decide(this.race, 0.85); if (d.dir) this.race.move(d.dir); if (d.jump) this.race.jump(); } }
      this.race.step(DT);
      for (const e of this.race.events) this.onEvent(e);
      this.race.events.length = 0;
    }
    if (this.acc > DT * 5) this.acc = 0;
    if (this.over) { this.endT += dt; this.s.speed *= Math.pow(0.25, dt); if (this.endT > 1.6 && !this.asking) { this.asking = true; this.askRevive(); } }
    this.draw(dt);
    this.updateGuide(real);
    if (!this.feverOn) audio.rate(1 + Math.min(20, this.s.combo) * 0.006);
    if (this.feverOn) this.chant.forEach((t, i) => t.setColor(CHANT_COL[(i + Math.floor(this.s.t * 10)) % 7]));
    this.speedLines.emitting = this.speedLines.emitting || this.s.combo >= 8;
  }

  draw(dt) {
    const s = this.s, p = s.p, t = s.t;
    const dy = s.speed * dt;
    this.roadA.tilePositionY -= dy; this.roadB.tilePositionY -= dy;
    this.scrollScenery(dy);
    const boost = s.feverT > 0 || s.booster > 0;
    this.speedLines.emitting = boost || s.speed > 1350;
    // 내 차: 차로 이동 중 기울기, 점프 시 커지고 그림자는 아래로
    const vx = p.x - (this.lastX ?? p.x); this.lastX = p.x;
    this.tilt += (Phaser.Math.Clamp(vx * 1.2, -16, 16) - this.tilt) * Math.min(1, dt * 14);
    const lift = p.z, sc = this.carScale * (1 + lift * 0.32);
    const shake = p.hit > 0 ? Math.sin(t * 80) * 6 : 0;
    this.car.setPosition(p.x + shake, p.y - lift * 70).setScale(sc).setAngle(this.tilt).setAlpha(p.hit > 0 && Math.floor(t * 20) % 2 ? 0.55 : 1);
    this.pShadow.setPosition(p.x + 14 + lift * 30, p.y + 22).setScale(1.4 * (1 - lift * 0.3), 2.1 * (1 - lift * 0.3)).setAlpha(0.45 - lift * 0.2);
    this.marker.setPosition(p.x, p.y + 10).setScale(2.1 + Math.sin(t * 5) * 0.1, 2.9 + Math.sin(t * 5) * 0.1).setAlpha(this.over ? 0 : 0.5);
    this.exhaust.setPosition(p.x, p.y + 100 - lift * 70); this.exhaust.emitting = !this.over;
    this.flame.setPosition(p.x, p.y + 110 - lift * 70); this.flame.emitting = boost;
    this.boostAura.setVisible(boost).setPosition(p.x, p.y - 10 - lift * 70);
    if (boost && !this.boostAura.anims.isPlaying) this.boostAura.play('sheet_dash');
    this.wind.setPosition(p.x, p.y); this.wind.emitting = p.slipOn;

    // 차들
    this.pCar.begin();
    for (const c of s.cars) {
      const o = this.pCar.get(c.id);
      if (o._new) { const ks = CAR_KEYS[c.kind]; o.sp.setTexture(ks[c.color % ks.length]); const k = (c.len + 12) / o.sp.height; o.sp.setScale(k); o.sh.setScale(c.w / 70, c.len / 70); o.siren.setVisible(c.kind === 'police'); o.setAngle(0).setAlpha(1); o.scaleBase = 1; }
      if (c.state === 'fly') { const f = 1 - c.ft / 1.2; o.setPosition(c.x, c.y).setAngle(c.rot * 57.3).setScale(1 + Math.sin(Math.min(1, f * 1.6) * Math.PI) * 0.6).setAlpha(Math.min(1, c.ft * 2)); o.sh.setVisible(false); }
      else {
        o.setPosition(c.x, c.y).setScale(1).setAngle((c.tx - c.x) * 0.12); o.sh.setVisible(true);
        if (c.kind === 'police') o.siren.setTint(Math.floor(t * 6) % 2 ? 0xFF3B5B : 0x3B7BFF).setScale(1.6).setAlpha(0.8);
      }
    }
    this.pCar.end();
    // 아이템 · 기름
    this.pItem.begin();
    for (const it of s.items) {
      const o = this.pItem.get(it.id);
      if (o._new) { o.sp.setTexture(ITEM_KEY[it.kind]); fit(o.sp, it.kind === 'coin' ? 70 : 104); o.g.setVisible(it.kind !== 'coin').setTint(it.kind === 'fuel' ? 0xFF5A5A : it.kind === 'booster' ? 0x5AA8FF : 0xFFE14D); }
      o.setPosition(it.x, it.y + Math.sin(t * 5 + it.id) * 6);
      if (it.kind === 'coin') o.sp.scaleX = Math.abs(Math.cos(t * 5 + it.id)) * o.sp.scaleY;
    }
    this.pItem.end();
    this.pOil.begin();
    for (const ol of s.oils) { const o = this.pOil.get(ol.id); if (o._new) fit(o, 170); o.setPosition(ol.x, ol.y); }
    this.pOil.end();
    this.cp.setY(s.cpY ?? -999);
    const b = s.boss;
    this.bossC.setVisible(!!b);
    if (b) {
      this.bossC.setPosition(b.x, b.y + Math.sin(t * 3) * 8).setAngle((laneX(b.lane) - b.x) * 0.03);
      this.bossC.hp.width = 348 * b.hp / b.max;
      const w = b.warn; this.warnRect.setVisible(!!w); this.warnIco.setVisible(!!w);
      if (w) { const blink = Math.floor(t * 10) % 2 ? 0.35 : 0.15; this.warnRect.setPosition(laneX(w.lane), b.y + 310).setSize(LANE_W - 16, H - b.y).setFillStyle(0xFF3B5B, blink); this.warnIco.setPosition(laneX(w.lane), b.y + 420).setScale(1 + Math.sin(t * 20) * 0.1); }
    } else { this.warnRect.setVisible(false); this.warnIco.setVisible(false); }

    // HUD
    this.hDist.setText(`${fmt(s.dist)}m`);
    this.scoreShown = (this.scoreShown ?? 0) + (s.score - (this.scoreShown ?? 0)) * Math.min(1, dt * 10);
    this.hScore.setText(fmt(Math.round(this.scoreShown)));
    this.hCoin.setText(fmt(s.coins));
    const f = s.fuel / s.fuelMax;
    this.fuelBar.width = 472 * f;
    this.fuelBar.fillColor = f < 0.25 ? (Math.floor(t * 6) % 2 ? 0xFF5A5A : 0xFFB0B0) : f < 0.5 ? 0xFFC93C : 0x6EE7C8;
    if (f < 0.3 && !this.over && !this.tut) this.tipOnce('fuel', '연료가 얼마 안 남았어요!', '빨간 연료통을 먹거나 체크포인트를 지나면 충전', 0xC2410C);
    if (s.oils.some(o => o.y > 300 && o.y < 900)) this.tipOnce('oil', '기름 웅덩이 조심!', '밟으면 옆으로 미끄러져요 · 점프(위로 밀기)로 넘어가요', 0x5A4A8A);
    if (f < 0.25 && !this.over) { this.lowFuelT -= dt; if (this.lowFuelT <= 0) { this.lowFuelT = 1.2; audio.play('sfx_lowfuel', { volume: 0.45 }); } }
    this.feverBar.height = 412 * (s.feverT > 0 ? s.feverT / FEVER_TIME : s.fever / FEVER_FULL);
    this.feverBar.fillColor = s.feverT > 0 ? (Math.floor(t * 10) % 2 ? 0xFFE14D : 0xFF8A1F) : 0xFF8A1F;
    this.hCombo.setAlpha(s.combo > 1 ? Math.min(1, s.comboT * 1.5) : 0);
    const ct = s.fever > 0 && s.feverT <= 0 ? s.comboT / this.race.d.combo : 0;
    this.chantTime.width = 740 * ct; this.chantTime.fillColor = ct < 0.3 ? (Math.floor(s.t * 8) % 2 ? 0xFF5A5A : 0xFFB0B0) : 0xFFE14D;
    this.hComboSub.setAlpha(this.hCombo.alpha);
    this.jumpRing.clear().lineStyle(12, p.jump >= 1 ? 0xFFE14D : 0x8A93B0).beginPath().arc(0, 0, 88, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.jump).strokePath();
    this.jumpBtn.setAlpha(p.jump >= 1 ? 1 : 0.65).setScale(p.jump >= 1 ? 1 + Math.sin(t * 6) * 0.03 : 1);
  }

  // 첫 칼치기 안내: 앞차에 붙으면 비어 있는 옆 차로에 화살표 + 느리게
  updateGuide(real) {
    if (!this.guide || this.over) { this.hideGuide(); return; }
    const s = this.s, p = s.p;
    if (p.air > 0 || p.moving) { this.hideGuide(); return; }
    let ahead = null, gap = 1e9;
    for (const c of s.cars) {
      if (c.state !== 'drive' || c.lane !== p.lane || c.dodged) continue;
      const g = (p.y - 90) - (c.y + c.len / 2);
      if (g > -20 && g < gap) { gap = g; ahead = c; }
    }
    // 차차! 거리쯤에서 안내 (너무 일찍 띄우면 점수가 안 나옴)
    if (!ahead || gap > DODGE[1] + 40 || gap < 0) { if (!ahead || gap > DODGE[0]) this.hideGuide(); return; }
    const sides = [-1, 1].filter(d => p.lane + d >= 0 && p.lane + d < LANES && !blockedSide(this.race, p.lane + d));
    if (!sides.length) { this.hideGuide(); return; }
    const dir = sides.length === 2 ? (p.lane < LANES / 2 ? 1 : -1) : sides[0];
    if (this.guideCar === ahead && this.guideG) { this.guideG.setX(laneX(p.lane + dir)); return; }
    this.hideGuide();
    this.guideCar = ahead; this.guideN++;
    this.guideOn = this.guideN <= 3;   // 처음 세 번은 느리게
    const g = this.add.container(laneX(p.lane + dir), p.y - 140).setDepth(96);
    const arrow = this.add.triangle(0, 0, 0, -80, 0, 80, dir * 120, 0, 0xFFE14D).setStrokeStyle(8, 0x1E2A52);
    g.add([arrow, txt(this, 0, -110, '지금 옆으로!', 54, '#FFE14D', { stroke: '#1E2A52', thick: 12 })]);
    this.tweens.add({ targets: arrow, x: dir * 24, duration: 260, yoyo: true, repeat: -1 });
    this.guideG = g;
  }
  hideGuide(ok = false) {
    this.guideOn = false;
    if (!this.guideG) return;
    const g = this.guideG; this.guideG = null;
    if (!ok) this.guideCar = null;
    this.tweens.add({ targets: g, alpha: 0, scale: ok ? 1.3 : 1, duration: 180, onComplete: () => g.destroy() });
  }

  onEvent(e) {
    const s = this.s, p = s.p;
    if (this.tut) this.practiceEvent(e);
    switch (e.type) {
      case 'honk': {
        // 칼치기 등급: 가까이서 뺄수록 크게
        const G = [null, ['GOOD', '#FFFFFF', 52], ['GREAT!', '#FFE14D', 60], ['PERFECT!', '#FF6FB5', 70]][e.grade];
        audio.play(`sfx_honk_${Math.min(4, e.grade - 1 + Math.floor((e.combo - 1) / 6))}`, { volume: 0.6, gap: 60 });
        if (e.chain === 1 && !this.tut) this.tipOnce('chain', '스! 첫 글자가 켜졌어요', '4초 안에 칼치기를 계속 이어 7글자를 채우면 피버!', 0xFF4D8D);
        if (e.chain > 0) {
          const i = e.chain - 1, ch = this.chant[i];
          audio.play(CHANT_VO[i], { volume: 0.5 + 0.5 * i / 6, rate: Math.pow(2, CHANT_ST[i] / 12), gap: 0 });
          this.pop(e.x, e.y + 40, CHANT[i], CHANT_COL[i], 72 + i * 12);
          ch.setColor(CHANT_COL[i]).setScale(1.8);
          this.tweens.add({ targets: ch, scale: 1.15, duration: 220, ease: 'Back.easeOut' });
          if (G && e.grade > 1) this.pop(e.x, e.y - 40, G[0], G[1], 40);
        } else this.pop(e.x, e.y + 40, G[0], G[1], G[2]);
        if (e.grade === 3) {
          this.slowT = 0.22;
          this.cameras.main.shake(120, 0.004); this.cameras.main.flash(90, 255, 200, 230, false);
          this.cameras.main.zoomTo(1.05, 90, 'Sine.easeOut', true); this.time.delayedCall(260, () => this.cameras.main.zoomTo(1, 220, 'Sine.easeInOut', true));
          this.burst.setParticleTint(0xFF6FB5); this.burst.emitParticleAt(this.s.p.x, this.s.p.y - 40, 16);
        }
        if (this.guide) { const d = load(); d.totals.dodges = (d.totals.dodges || 0) + 1; save(); if (d.totals.dodges >= 6) this.guide = false; this.hideGuide(true); }
        this.hCombo.setText(`콤보 ×${e.combo}`).setScale(1.35 + e.grade * 0.1);
        this.tweens.add({ targets: this.hCombo, scale: 1, duration: 160, ease: 'Back.easeOut' });
        const mult = 1 + Math.min(9, Math.floor(e.combo / 2)) * 0.5;
        this.hComboSub.setText(`점수 ×${mult.toFixed(1)}`);
        this.burst.setParticleTint(0xFFE14D); this.burst.emitParticleAt(e.x, p.y - 60, 6);
        break;
      }
      case 'comboEnd': break;
      case 'chainBreak':
        this.chant.forEach((t, i) => { if (i < e.left) return; this.tweens.killTweensOf(t); t.setColor('#5A6488').setScale(1); });
        this.tweens.add({ targets: this.chantBg, x: W / 2 + 12, duration: 50, yoyo: true, repeat: 3, onComplete: () => this.chantBg.setX(W / 2) });
        break;
      case 'smash': {
        audio.play(e.how === 'jump' ? 'sfx_boom' : 'sfx_smash', { volume: e.how === 'jump' ? 0.7 : 0.55, gap: 50 });
        this.fx('sheet_poof', e.x, e.y, 1.6);
        if (e.how === 'jump') { this.fx('sheet_boom', e.x, e.y, 1.4); this.cameras.main.shake(250, 0.012); this.pop(e.x, e.y - 80, `점프샷! +${fmt(e.pts)}`, '#FF8A1F', 64); }
        else this.pop(e.x, e.y - 60, `+${fmt(e.pts)}`, '#FFFFFF', 44);
        this.burst.setParticleTint(0xFFB36B); this.burst.emitParticleAt(e.x, e.y, 14);
        break;
      }
      case 'boom': this.fx('sheet_boom', e.x, e.y, 3); this.fx('sheet_ring', e.x, e.y, 3); this.cameras.main.shake(400, 0.02); audio.play('sfx_boom', { volume: 0.8 }); this.flash(0xFFD27A); break;
      case 'crash': audio.play('sfx_crash', { volume: 0.7 }); audio.buzz(80); this.cameras.main.shake(220, 0.014); this.fx('sheet_hit', e.x, e.y, 1.8, 0xFFE14D); this.pop(e.x, e.y - 80, '쿵! 연료 −8', '#FF6B6B', 52); break;
      case 'jump': audio.play('sfx_jump', { volume: 0.6 }); break;
      case 'land': audio.play('sfx_land', { volume: 0.5 }); this.fx('sheet_poof', p.x, p.y + 60, 0.9); break;
      case 'pick': this.onPick(e); break;
      case 'checkpoint': {
        audio.play('sfx_checkpoint', { volume: 0.7 });
        this.banner(`체크포인트 ${e.n}`, `연료 +${Math.round(e.add)}`, 0x2E9E6A);
        const z = Math.floor(e.n / 3) % ZONES.length;
        if (z !== this.zone) this.zoneChange(z);
        break;
      }
      case 'fever':
        this.feverOn = true;
        audio.play('sfx_fever', { volume: 0.8 });
        this.time.delayedCall(280, () => audio.play('vo_full', { volume: 1, gap: 0 }));
        audio.music('bgm_fever', this);
        this.banner('스트레스 차차차!', 'FEVER! 무적 질주 · 차를 날려 버려요', 0xFF4D8D);
        this.flash(0xFFE14D); this.cameras.main.shake(300, 0.012);
        this.chant.forEach((t, i) => this.tweens.add({ targets: t, scale: 1.5, y: 296, duration: 160, delay: i * 40, yoyo: true }));
        break;
      case 'booster': audio.play('sfx_fever', { volume: 0.6 }); break;
      case 'boostEnd':
        this.boostAura.stop();
        if (this.feverOn && s.feverT <= 0) { this.feverOn = false; audio.music(this.baseMusic(), this); this.chant.forEach(t => t.setColor('#5A6488').setScale(1)); }
        break;
      case 'slip': audio.play('sfx_slip', { volume: 0.5 }); this.pop(p.x, p.y - 260, '슬립스트림!', '#9AE8FF', 40); break;
      case 'oil': audio.play('sfx_skid', { volume: 0.6 }); this.pop(p.x, p.y - 200, '미끌!', '#D8CCFF', 48); break;
      case 'outOfFuel': this.onEnd(); break;
      case 'bossStart':
        audio.music(this.feverOn ? 'bgm_fever' : 'bgm_boss', this);
        this.bossC.nameT.setText(`심술 트럭 Lv.${e.n}`);
        if (load().tips.seen && load().tips.seen.boss) this.banner('보스 등장!', '칼치기 하면 별이 날아가요! 상자를 아슬아슬 피하세요', 0x8A2BE2);
        else this.tipOnce('boss', '보스 등장! 칼치기로 별을 쏴요', '빨간 차로엔 상자가 떨어져요 · PERFECT는 별 2발', 0x8A2BE2);
        this.cameras.main.shake(400, 0.008); audio.play('sfx_boom', { volume: 0.5 });
        break;
      case 'bossWarn': audio.play('sfx_lowfuel', { volume: 0.4 }); break;
      case 'bossDrop': audio.play('sfx_land', { volume: 0.6 }); this.fx('sheet_poof', e.x, e.y, 1.2); break;
      case 'bossHit': this.shootStar(e.dmg); break;
      case 'bossDown':
        this.time.delayedCall(320, () => {
          this.fx('sheet_boom', e.x, e.y, 3.2); this.fx('sheet_ring', e.x, e.y, 3); this.cameras.main.shake(500, 0.02); this.flash(0xFFE14D);
          audio.play('sfx_boom', { volume: 0.9 }); audio.play('sfx_fever', { volume: 0.7 });
          this.banner('보스 격파!', `코인 +${e.coins} · 연료 +30 · +${fmt(e.pts)}점`, 0xFF8A1F);
          if (!this.feverOn) audio.music('bgm_race', this);
        });
        break;
      case 'bossEscape': this.banner('보스가 도망갔어요', '다음엔 칼치기로 더 많이 맞혀요!', 0x1E2A52); if (!this.feverOn) audio.music('bgm_race', this); break;
    }
  }

  onPick(e) {
    if (e.kind === 'coin') audio.play('sfx_coin', { volume: 0.35, gap: 50 });
    else if (e.kind === 'gold') { audio.play('sfx_gold', { volume: 0.6 }); this.pop(e.x, e.y, '+10', '#FFE14D', 48); }
    else { audio.play(e.kind === 'fuel' ? 'sfx_fuel' : 'sfx_item', { volume: 0.6 }); this.pop(this.s.p.x, this.s.p.y - 240, ITEM_NAME[e.kind], '#FFFFFF', 56); }
    this.fx('sheet_pick', e.x, e.y, 0.9);
  }

  zoneChange(z) {
    this.zone = z;
    this.roadB.setTexture(`road_${z}`).setAlpha(0); this.roadB.tilePositionY = this.roadA.tilePositionY;
    this.tweens.add({ targets: this.roadB, alpha: 1, duration: 1500, onComplete: () => { this.roadA.setTexture(`road_${z}`); this.roadB.setAlpha(0); } });
    this.time.delayedCall(1700, () => this.banner(ZONES[z].name, '', 0x3B5BDB));
  }

  fx(key, x, y, scale = 1, tint = null) {
    let sp = this.fxFree.pop();
    if (!sp) { sp = this.add.sprite(0, 0, key).setBlendMode('ADD'); sp.on('animationcomplete', () => { sp.setVisible(false); this.fxFree.push(sp); }); this.L.fx.add(sp); }
    sp.setVisible(true).setPosition(x, y).setScale(scale);
    if (tint) sp.setTint(tint); else sp.clearTint();
    sp.play(key);
  }
  pop(x, y, str, col, size = 48) {
    const t = txt(this, x, y, str, size, col).setDepth(90).setScale(0.5);
    this.tweens.add({ targets: t, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, y: y - 110, alpha: 0, delay: 260, duration: 520, onComplete: () => t.destroy() });
  }
  banner(title, sub, color) {
    const c = this.add.container(W / 2, H * 0.3).setDepth(95);
    c.add([this.add.rectangle(0, 0, 900, sub ? 170 : 130, color, 0.92).setStrokeStyle(6, 0xFFFFFF), txt(this, 0, sub ? -26 : 0, title, 66, '#FFFFFF')]);
    if (sub) c.add(txt(this, 0, 46, sub, 38, '#FFF3C2'));
    c.setScale(0.5).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, y: c.y - 50, delay: 1300, duration: 300, onComplete: () => c.destroy() });
  }
  flash(col) { const f = this.add.rectangle(W / 2, H / 2, W, H, col, 0.6).setDepth(97).setBlendMode('ADD'); this.tweens.add({ targets: f, alpha: 0, duration: 350, onComplete: () => f.destroy() }); }

  onEnd() {
    this.over = true;
    audio.play('sfx_end', { volume: 0.8 });
    this.banner('연료가 바닥났어요!', `${fmt(this.s.dist)}m 달렸어요`, 0x1E2A52);
  }
  finish() {
    if (this.finished) return; this.finished = true;
    const s = this.s;
    const r = { dist: Math.floor(s.dist), score: s.score, coins: Math.floor(s.coins), combo: s.bestCombo, cp: s.checkpoints, ...s.stats,
      revived: this.oadRevives, afterRevive: this.oadRevives ? Math.floor(s.dist - this.reviveAt) : 0, helped: this.helped, offers: this.contOffers };
    if (!this.bot) helpNoteRun({ dist: s.dist, t: s.t, best: this.bestDist, runsBefore: this.runsBefore, quit: false, helped: this.helped });
    audio.stopMusic();
    this.cameras.main.fadeOut(350, 20, 26, 50);
    /* 판 끝: 전면 광고는 앱이 조건(그룹 · 간격 · 소장 · 첫날)에 맞을 때만 보여 줌 — 판마다 한 번 알림 */
    this.cameras.main.once('camerafadeoutcomplete', () => { (this.bot ? Promise.resolve() : bm.interstitial('round_end')).catch(() => {}).finally(() => this.scene.start('Result', r)); });
  }

  // ── 응원 선물 (다음 판 시작 때 · 노력 인정 먼저 · 거절 가능): 이번 판 연료통 +20 ──
  offerHelp() {
    track('help_offer', { gift: 'tank', fuel: HELP.fuel });
    this.paused = true;
    const pop = popup(this, '응원 선물', 960, { closable: false, depth: 2000, onBack: () => no() });
    const b = pop.box;
    b.add(txt(this, 0, -320, '최근 세 판, 포기하지 않고 달렸네요!', 48, '#FFE14D'));
    b.add(txt(this, 0, -245, '응원 선물 · 챙겨 드릴게요', 40, '#FFFFFF'));
    b.add(this.add.rectangle(0, -60, 820, 230, 0xFFFFFF, 0.1).setStrokeStyle(4, 0xFFE14D, 0.8));
    b.add(fit(this.add.image(-300, -60, 'item_fuel'), 160));
    b.add(txt(this, -190, -100, `연료통 +${HELP.fuel}`, 54, '#FFFFFF', { ox: 0 }));
    b.add(txt(this, -190, -26, '이번 판 내내 연료를 더 담아요', 34, '#9AE8FF', { ox: 0 }));
    const go = () => { pop.close(); this.time.delayedCall(160, () => { this.paused = false; }); };
    const yes = () => {
      this.helped = true; track('help_take', { gift: 'tank', fuel: HELP.fuel });
      const s = this.s; s.fuelMax += HELP.fuel; s.fuel = s.fuelMax;
      this.giftTag.setVisible(true);
      audio.play('sfx_fuel', { volume: 0.7 }); this.fx('sheet_ring', s.p.x, s.p.y, 1.4, 0xFFE14D);
      go(); this.time.delayedCall(250, () => this.banner('응원 연료통 장착!', `이번 판 연료 ${fmt(s.fuelMax)}까지`, 0x2E9E6A));
    };
    const no = () => { track('help_decline', { gift: 'tank', fuel: HELP.fuel }); go(); };
    b.add(button(this, 0, 150, '받을게요', yes, { key: 'btn_gold', w: 600, h: 140, size: 46 }));
    b.add(button(this, 0, 310, '혼자 해 볼게요', no, { key: 'btn_purple', w: 600, h: 130, size: 40 }));
    window.__helpPop = pop;
  }

  // ── 연료 바닥 → 이어하기 창: 희망일 때만 (core/cont.js) · 칭찬 먼저 → 희망 한 줄 → 10초 막대 → 끝나면 조용히 결과 ──
  //   첫 번째 = [광고 보고 이어하기 | 🪙20] 같은 크기 나란히 (소장자는 '소장 혜택 · 무료') · 두 번째 = 🪙40 만 · 판당 2번
  //   원어데이 밖이면 예전 그대로 바로 결과
  askRevive() {
    const s = this.s, B = s.boss && s.boss.phase === 'fight' ? s.boss : null;
    const st = { dist: s.dist, score: s.score, t: s.t, best: this.bestScore, bestDist: this.bestDist, runs: this.runsBefore, bossHp: B ? B.hp / B.max : null };
    const offer = this.bot ? null : contOffer(st, this.oadRevives, bm.info, adLeft('revive'), this.helped);
    this.contOffers.push({ kind: offer ? offer.kind : null, dist: Math.floor(s.dist) });
    if (!offer) return this.finish();
    const h = offer.h, first = offer.kind === 'first';
    const ph = 900;
    const pop = popup(this, h.kind === 'record' ? '신기록 질주 중!' : '조금만 더!', ph, { closable: false, depth: 2000, onBack: () => { if (!busy) { close(); this.finish(); } } });
    const b = pop.box;
    let y = -ph / 2 + 170;
    b.add(txt(this, 0, y, h.praise, 58, '#FFE14D')); y += 84;
    b.add(txt(this, 0, y, h.sub, 38, '#FFFFFF', { wrap: 860 })); y += 96;
    /* 남은 시간: 조용히 줄어드는 막대 + 작은 숫자 (광고 · 확인 창 동안은 게임 전체가 멈춰 막대도 멈춤) */
    const barW = 640;
    b.add(this.add.rectangle(-barW / 2 - 20, y, barW, 20, 0x101830).setOrigin(0, 0.5).setStrokeStyle(3, 0x9AE8FF));
    const bar = this.add.rectangle(-barW / 2 - 17, y, barW - 6, 14, 0x6EE7C8).setOrigin(0, 0.5); b.add(bar);
    const cnt = txt(this, barW / 2 + 30, y, `${COUNTDOWN}`, 40, '#9AE8FF'); b.add(cnt);
    let left = COUNTDOWN, busy = false;
    const timer = this.time.addEvent({ delay: 1000, repeat: COUNTDOWN - 1, callback: () => {
      left--; cnt.setText(`${left}`); bar.width = (barW - 6) * left / COUNTDOWN;
      if (left <= 0 && !busy) { close(); this.finish(); }
    } });
    const close = () => { timer.remove(); pop.close(); };
    y += 150;
    const go = how => { close(); this.oadRevives++; if (how === 'ad') adUse('revive'); this.doRevive(how); };
    /* 요청 중엔 버튼을 잠금 · 실패하면 부드러운 안내만 하고 창은 그대로 */
    const ask = async (fn, btn) => {
      if (busy) return false; busy = true;
      const r = await fn();
      busy = false;
      if (r && r.ok) return true;
      if (left <= 0) { close(); this.finish(); return false; }
      const msg = { short: '골드가 조금 모자라요', limit: '오늘은 여기까지예요 · 내일 또 만나요', login: '로그인하면 쓸 수 있어요' }[r && r.reason];
      if (msg) toast(this, msg, '#FFE8A8', H * 0.25);
      if (r && r.reason === 'limit' && btn) btn.setEnabled(false);
      return false;
    };
    if (first) {
      /* 광고 | 🪙20 — 같은 크기 나란히 (되는 것 하나면 가운데) */
      const two = offer.ad && offer.gold, bw = two ? 430 : 600;
      if (offer.ad) {
        const ab = button(this, two ? -225 : 0, y, offer.owner ? '소장 혜택 · 무료' : '광고 보고 이어하기', () => ask(() => bm.rewardedAd('revive'), ab).then(ok => ok && go('ad')), { key: 'btn_gold', w: bw, h: 150, size: 38 });
        b.add(ab);
      }
      if (offer.gold) {
        const gb = button(this, two ? 225 : 0, y, `🪙 ${offer.gold} 이어하기`, () => ask(() => bm.spend('continue'), gb).then(ok => ok && go('gold')), { key: 'btn_gold', w: bw, h: 150, size: 38 });
        b.add(gb);
      }
    } else {
      const gb = button(this, 0, y, `🪙 ${offer.gold} 한 번 더 이어하기`, () => ask(() => bm.spend('continue2'), gb).then(ok => ok && go('gold')), { key: 'btn_gold', w: 620, h: 150, size: 40 });
      b.add(gb);
    }
    b.add(txt(this, 0, y + 108, '연료 가득 · 잠깐 무적으로 다시 출발', 30, '#C8D4F0'));
    y += 220;
    b.add(button(this, 0, y, '결과 보기', () => { if (busy) return; close(); this.finish(); }, { key: 'btn_purple', w: 620, h: 130, size: 40 }));
    window.__revivePop = pop;
  }

  doRevive(how) {
    const s = this.s;
    this.over = false; this.endT = 0; this.asking = false; this.reviveAt = s.dist; this.revivedHow = how;
    this.race.revive();
    this.lastX = s.p.x;
    audio.play('sfx_fuel', { volume: 0.8 }); audio.play('sfx_honk_4', { volume: 0.6 });
    audio.music(this.feverOn ? 'bgm_fever' : this.baseMusic(), this);
    this.fx('sheet_ring', s.p.x, s.p.y, 2.2, 0x6EE7C8);
    this.flash(0x6EE7C8);
    this.banner('연료 가득!', '다시 달려요 · 잠깐 무적', 0x2E9E6A);
  }

  pause() {
    if (this.paused || this.over) return;
    this.paused = true; this.frozen = this.tweens.getTweens().filter(t => t.isPlaying()); this.frozen.forEach(t => t.pause()); this.anims.pauseAll(); audio.duck(0.1);
    const pop = popup(this, '잠시 멈춤', 880, { closable: false, depth: 2000, onBack: () => resume() });
    const resume = () => { pop.close(); this.time.delayedCall(160, () => { this.paused = false; (this.frozen || []).forEach(t => t.resume()); this.frozen = null; this.anims.resumeAll(); audio.duck(0.36); }); };
    pop.content.add(button(this, 0, -200, '계속 달리기', resume, { key: 'btn_gold', w: 520, h: 150 }));
    pop.content.add(button(this, 0, -40, '차고로', () => { pop.close(); this.paused = false; (this.frozen || []).forEach(t => t.resume()); this.frozen = null; this.anims.resumeAll(); audio.stopMusic(); this.scene.start('Lobby'); }, { key: 'btn_purple', w: 440, h: 120 }));
    /* 소리: 배경음을 켜면 멈춤 중이라 다시 작게 */
    pop.content.add(soundToggles(this, 0, 150, { size: 140, gap: 300, onMusic: on => { if (on) audio.duck(0.1); } }));
  }
  // 뒤로가기 (One a Day): 달리는 중이면 잠시 멈춤 창
  onBack() { if (!this.over && !this.paused) this.pause(); return true; }
}
