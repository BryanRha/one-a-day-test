// 로비: 마녀 선택·강화 · 고양이(입양/성장/장착/산책) · 부스터 · 미션 · 출석 · 업적 · 랭킹(명예의 전당) · 상점 · 설정 → 출발
import { W, H, SENS_NAME, SENS_ORDER } from '../config.js?v=14ab9b486e';
import { txt, fmt, fit, button, iconButton, currencyBar, popup, toast, rewardText, scrollArea } from '../ui.js?v=14ab9b486e';
import { audio } from '../audio.js?v=14ab9b486e';
import { load, save, reset } from '../save.js?v=14ab9b486e';
import { CATS } from '../core/run.js?v=14ab9b486e';
import * as M from '../meta.js?v=14ab9b486e';
import { wind, ELEMENT } from '../fx.js?v=14ab9b486e';
import { WITCHES, witchPower } from '../core/run.js?v=14ab9b486e';
import { bm } from '../oad_bm.js?v=14ab9b486e';
import { inOAD, exitToOAD } from '../oad.js?v=14ab9b486e';
import { hofPopup } from '../hof.js?v=14ab9b486e';
import { OUTFITS, OUTFIT_ORDER, AURORA_NEED, outfitShown, outfitUnlocked, activeOutfit, wear, buyGold, addAuroraAd, outfitKey, outfitFx } from '../outfit.js?v=14ab9b486e';

export class LobbyScene extends Phaser.Scene {
  constructor() { super('Lobby'); }

  create() {
    const d = load();
    if (!d.witches[d.witch]) d.witch = 'luna';
    this.view = d.witch;
    this.bg = this.add.tileSprite(W / 2, H / 2, W, H, 'bg_0');
    this.add.tileSprite(W / 2, H / 2, W, H, 'bg_cloudlayer').setAlpha(0.35).setName('cl');
    this.add.rectangle(W / 2, H / 2, W, H, 0x0E0830, 0.58);
    this.add.image(W / 2, H / 2, 'bg_vignette').setDisplaySize(W, H).setAlpha(0.8);
    this.cameras.main.fadeIn(300, 10, 6, 30);
    audio.music('bgm_lobby', this);

    this.bar = currencyBar(this, 70);
    // 왼쪽·오른쪽 메뉴
    const ly = 220, gap = 190;
    this.btn = {};
    this.btn.missions = iconButton(this, 95, ly, 'ico_mission', () => this.missionsPopup(), 140, { label: '미션' });
    this.btn.daily = iconButton(this, 95, ly + gap, 'ico_calendar', () => this.dailyPopup(), 140, { label: '출석' });
    this.btn.ach = iconButton(this, 95, ly + gap * 2, 'ico_trophy', () => this.achPopup(), 140, { label: '업적' });
    this.btn.rank = iconButton(this, W - 95, ly, 'star_on', () => hofPopup(this), 140,   /* 랭킹 = 원어데이 명예의 전당(진짜 사람)만 · 원어데이 밖이면 안내만 */ { label: '랭킹' });
    this.btn.cats = iconButton(this, W - 95, ly + gap, 'ico_cat', () => this.catsPopup(), 140, { label: '고양이' });
    this.btn.shop = iconButton(this, W - 95, ly + gap * 2, 'ico_shop', () => this.shopPopup(), 140, { label: '상점' });
    iconButton(this, W - 95, ly + gap * 3, 'ico_settings', () => this.settingsPopup(), 120);
    /* 의상 (원어데이 안에서만 — 인사가 끝나면 나타남) */
    this.btn.outfit = iconButton(this, 95, ly + gap * 3, 'ico_hat', () => this.outfitPopup(), 140, { label: '의상' }).setVisible(false);
    this.ofx = null; this.ofxId = null;
    bm.hello().then(() => { if (this.sys.isActive()) { this.btn.outfit.setVisible(outfitShown()); this.refresh(); } });

    // 무대: 마녀 + 고양이
    const cy = Math.min(H * 0.38, 760);
    this.stageY = cy;
    this.title = txt(this, W / 2, 210, '', 44, '#FFE8A8');
    this.name = txt(this, W / 2, 270, '', 80, '#FFFFFF');
    // 뒤에서 천천히 도는 빛줄기 + 은은한 후광 + 속성 입자
    this.rays = this.add.image(W / 2, cy - 20, 'rays').setScale(2.2).setAlpha(0.18).setBlendMode('ADD');
    this.tweens.add({ targets: this.rays, angle: 360, duration: 40000, repeat: -1 });
    this.glow = this.add.image(W / 2, cy - 20, 'glow').setScale(6).setAlpha(0.16).setBlendMode('ADD');
    this.tweens.add({ targets: this.glow, alpha: 0.08, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.stageFx = this.add.particles(W / 2, cy, 'spark', { x: { min: -330, max: 330 }, y: { min: -260, max: 260 }, speedY: { min: -60, max: -20 }, lifespan: 2200, scale: { start: 0.5, end: 0 }, alpha: { start: 0.9, end: 0 }, frequency: 90, blendMode: 'ADD' });
    this.witch = this.add.sprite(W / 2, cy + 60, 'witch_luna_0');
    wind(this.witch, 1, 0.012);
    this.lock = this.add.image(W / 2, cy, 'ico_lock').setScale(1.2).setVisible(false);
    this.catL = this.add.image(W / 2 - 290, cy + 140, 'cat_cheese');
    this.catR = this.add.image(W / 2 + 290, cy + 140, 'cat_cheese').setFlipX(true);
    this.tweens.add({ targets: this.witch, y: cy + 46, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // 고양이: 둥실 + 가끔 장난(깡충·한 바퀴·갸웃), 누르면 야옹 하고 깡충
    [this.catL, this.catR].forEach((c, i) => { c.trick = null; c.idleT = 1.5 + i * 2; c.side = i ? 1 : -1; });
    [this.catL, this.catR].forEach(c => wind(c, 2, 0.025));
    [this.catL, this.catR].forEach(c => c.setInteractive({ useHandCursor: true }).on('pointerup', () => { if (c.trick) return this.catsPopup(); c.trick = 'hop'; c.trickT = 0; audio.play('sfx_meow', { volume: 0.6 }); }));
    iconButton(this, 90, cy + 260, 'ico_back', () => this.switchWitch(-1), 110);
    iconButton(this, W - 90, cy + 260, 'ico_next', () => this.switchWitch(1), 110);

    // 마녀 정보·강화
    const iy = cy + 390;
    this.add.nineslice(W / 2, iy + 40, 'panel', null, 980, 250, 70, 70, 70, 70);
    this.desc = txt(this, W / 2 - 120, iy - 34, '', 36, '#D8CCFF');
    this.lvTxt = txt(this, W / 2 - 230, iy + 60, '', 50, '#FFFFFF');
    this.upBtn = button(this, W / 2 + 210, iy + 60, '', () => this.onWitchButton(), { key: 'btn_gold', w: 440, h: 130, size: 42, icon: 'cur_coin' });
    /* 마법 연구 (2026-12-08 · 원작 '판 안 아이템 강화 5종 × 8단계'): 판 중 아이템 · 마법탄이 오래감 */
    this.skillBtn = button(this, W / 2 + 372, iy - 36, '마법 연구', () => this.skillsPopup(), { key: 'btn_purple', w: 220, h: 84, size: 32 });
    this.skillBadge = this.add.circle(W / 2 + 470, iy - 70, 15, 0xFF3B6B).setStrokeStyle(5, 0xFFFFFF).setVisible(false);

    // 부스터
    const by = iy + 250;
    this.boost = {};
    /* 출발 준비 세 칸: 출발 대시 · 보호막(코인) · 마법 구슬(판매 없음 — 비행 · 보스 · 미션 · 광고로 모음, 누르면 고르는 창) */
    [...Object.keys(M.BOOSTERS), 'orb'].forEach((k, i) => {
      const x = W / 2 - 326 + i * 326;
      const c = this.add.container(x, by);
      const bg = this.add.nineslice(0, 0, 'card', null, 314, 150, 50, 50, 50, 50);
      const ic = this.add.image(-104, -2, k === 'dash' ? 'item_dash' : k === 'shield' ? 'shield' : 'orb_fan').setDisplaySize(k === 'orb' ? 100 : 86, k === 'orb' ? 100 : 86);
      const t1 = txt(this, 44, -30, k === 'orb' ? '마법 구슬' : M.BOOSTERS[k].name, 34, '#FFFFFF');
      const t2 = txt(this, 44, 26, '', 30, '#FFE14D');
      const chk = this.add.image(132, -54, 'ico_check').setDisplaySize(60, 60);
      c.add([bg, ic, t1, t2, chk]);
      c.setSize(314, 150).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        audio.play('sfx_click', { volume: 0.5 });
        if (k === 'orb') return this.orbPopup();
        d.boosters[k] = !d.boosters[k]; save(); this.refresh();
      });
      c.cost = t2; c.chk = chk; c.bg = bg; c.ic = ic;
      this.boost[k] = c;
    });
    // 입양 진행
    this.adoptBox = this.add.container(W / 2, by + 150);
    // 출발
    const sy = Math.max(by + 330, H - 190);
    this.bestTxt = txt(this, W / 2, sy - 120, '', 38, '#FFE8A8');
    // 오늘의 미션 미리보기 (빈 공간 채우기, 누르면 미션 창)
    const mTop = by + 220, mBot = sy - 170;
    this.missionBox = mBot - mTop > 200 ? this.add.container(W / 2, (mTop + mBot) / 2) : null;
    this.startBtn = button(this, W / 2, sy, '출발!', () => this.start(), { key: 'btn_gold', w: 620, h: 190, size: 78 });
    this.tweens.add({ targets: this.startBtn, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    /* 원어데이로 (QA 1): 원어데이 안 = 앱에 나가기(oad:exit) · 단독 링크 = 원어데이 사이트로 — 룬 다이스 홈과 같은 동작 */
    this.btn.oad = iconButton(this, 110, sy - 6, 'ico_home', () => this.toOAD(), 130, { label: '원어데이' });

    this.refresh();
    if (M.dailyState().can) this.time.delayedCall(450, () => this.dailyPopup());
    window.__lobby = this;
  }

  update(t, dms) {
    const dt = dms / 1000, ts = t / 1000;
    [this.catL, this.catR].forEach((c, i) => {
      if (!c.base) return;
      c.idleT -= dt;
      if (c.idleT <= 0 && !c.trick) { c.idleT = 2.5 + Math.random() * 3; c.trick = ['hop', 'spin', 'tilt'][Math.floor(Math.random() * 3)]; c.trickT = 0; }
      let oy = 0, a = 0, sx = 1;
      if (c.trick) {
        c.trickT += dt; const k = c.trickT / 0.6;
        if (k >= 1) c.trick = null;
        else if (c.trick === 'hop') { oy = -Math.sin(k * Math.PI) * 60; sx = 1 + Math.sin(k * Math.PI * 2) * 0.08; }
        else if (c.trick === 'spin') sx = Math.cos(k * Math.PI * 2);
        else a = Math.sin(k * Math.PI) * 16 * -c.side;
      }
      const br = Math.sin(ts * 4 + i * 2) * 0.03;
      c.y = this.stageY + 130 + Math.sin(ts * 2.6 + i * 1.6) * 14 + oy;
      c.setAngle(Math.sin(ts * 1.6 + i) * 4 + a).setScale(c.base * (1 + br) * sx * (c.side > 0 ? -1 : 1), c.base * (1 - br)).setFlipX(false);
    });
    this.bg.tilePositionY -= dms * 0.03; this.children.getByName('cl').tilePositionY -= dms * 0.06; }

  refresh() {
    const d = load(), id = this.view, info = M.WITCH_INFO[id], lv = d.witches[id] || 0;
    this.bar.refresh();
    this.title.setText(info.title);
    this.name.setText(info.name);
    this.witch.setTexture(lv ? outfitKey(this, `witch_${id}_portrait`) : `witch_${id}_portrait`).setTint(lv ? 0xFFFFFF : 0x2A2050);
    this.stageOutfit(lv ? activeOutfit() : null);
    this.lock.setVisible(!lv);
    this.glow.setTint(info.color); this.rays.setTint(info.color);
    const E = ELEMENT[WITCHES[id].element];
    this.stageFx.setParticleTint(E.tints[0]); this.stageFx.setTexture?.(E.tex);
    this.desc.setText(info.desc);
    const eq = d.equip;
    [this.catL, this.catR].forEach((c, i) => { c.setVisible(!!eq[i]); if (eq[i]) { fit(c.setTexture(`cat_${eq[i]}`), 200); c.base = c.scaleY; } });
    fit(this.witch, 560);
    if (lv) {
      const atk = Math.round(witchPower(lv).dmg * 100);
      this.lvTxt.setText(`Lv.${lv} / ${M.WITCH_MAX}  공격 ${fmt(atk)}%\n마법탄 ${M.shotTier(lv)}단계`).setLineSpacing(-4).setFontSize(40);
      if (lv >= M.WITCH_MAX) { this.upBtn.setLabel('최대 레벨'); this.upBtn.setEnabled(false); }
      else { this.upBtn.setLabel(`강화 ${fmt(M.witchUpCost(lv))}`); this.upBtn.setEnabled(d.coins >= M.witchUpCost(lv)); }
      this.upBtn.list[1].setTexture('cur_coin');
    } else {
      const [k, v] = Object.entries(info.unlock)[0];
      this.lvTxt.setText('잠겨 있어요');
      this.upBtn.setLabel(`해금 ${fmt(v)}`);
      this.upBtn.list[1].setTexture({ coins: 'cur_coin', gems: 'cur_gem', crystals: 'cur_crystal' }[k]);
      this.upBtn.setEnabled(d[k] >= v);
    }
    this.startBtn.setEnabled(!!lv);
    this.startBtn.setLabel(lv ? '출발!' : '잠긴 마녀');
    for (const [k, c] of Object.entries(this.boost)) {
      if (k === 'orb') {
        const on = !!(d.orbPick && d.orbs > 0);
        c.chk.setVisible(on); c.bg.setTint(on ? 0xFFE8A8 : 0xFFFFFF);
        c.ic.setTexture(`orb_${d.orbPick || 'fan'}`);
        c.cost.setText(on ? `${M.SHOT_INFO[d.orbPick].name} ×${d.orbs}` : `${d.orbs}개 있어요`).setColor(on ? M.SHOT_INFO[d.orbPick].css : '#FFE14D').setScale(1);
        c.cost.setScale(Math.min(1, 200 / c.cost.width));   /* 긴 이름(반딧불 나비 ×12)도 칸 안에 */
        continue;
      }
      const on = d.boosters[k];
      c.chk.setVisible(on); c.cost.setText(`${fmt(M.BOOSTERS[k].cost)} 코인`);
      c.bg.setTint(on ? 0xFFE8A8 : 0xFFFFFF);
    }
    this.bestTxt.setText(d.best ? `최고 점수 ${fmt(d.best)} · ${fmt(d.bestDist)}m` : '손가락을 좌우로 밀어 마녀를 움직여요!');
    if (this.missionBox) {
      const mb = this.missionBox, list = M.missions();
      mb.removeAll(true);
      mb.add(this.add.nineslice(0, 0, 'panel', null, 980, 250, 70, 70, 70, 70));
      mb.add(txt(this, -440, -86, '오늘의 미션', 36, '#FFE14D', { ox: 0 }));
      mb.add(txt(this, 440, -86, `${list.filter(m => m.done).length}/${list.length} 완료`, 30, '#D8CCFF', { ox: 1 }));
      list.slice(0, 3).forEach((m, i) => {
        const y = -26 + i * 52, k = Math.min(1, m.prog / m.goal);
        mb.add(txt(this, -440, y, `${m.done ? '✅' : '▫️'} ${m.text}`, 30, m.done ? '#9AF0B8' : '#FFFFFF', { ox: 0 }));
        mb.add(this.add.rectangle(170, y, 240, 18, 0x120830, 0.9).setOrigin(0, 0.5).setStrokeStyle(2, 0x8A6AD8));
        mb.add(this.add.rectangle(172, y, Math.max(3, 236 * k), 12, m.done ? 0x6EE7A8 : 0xFFC93C).setOrigin(0, 0.5));
      });
      mb.setSize(980, 250).setInteractive({ useHandCursor: true });
      mb.off('pointerup').on('pointerup', () => this.missionsPopup());
    }
    // 입양
    this.adoptBox.removeAll(true);
    if (d.adopt) {
      const have = d.paws[d.adopt] || 0, need = M.CAT_INFO[d.adopt].paws;
      this.adoptBox.add(fit(this.add.image(-380, 0, `cat_${d.adopt}`), 100).setTint(have >= need ? 0xFFFFFF : 0x6A5A90));
      this.adoptBox.add(txt(this, -300, -26, `입양 목표: ${M.CAT_INFO[d.adopt].name}`, 36, '#FFFFFF', { ox: 0 }));
      this.adoptBox.add(this.add.rectangle(-300, 22, 560, 30, 0x120830, 0.9).setOrigin(0, 0.5).setStrokeStyle(3, 0x8A6AD8));
      this.adoptBox.add(this.add.rectangle(-296, 22, Math.max(4, 552 * Math.min(1, have / need)), 22, 0xFF9EC4).setOrigin(0, 0.5));
      this.adoptBox.add(txt(this, 330, 20, `🐾 ${have}/${need}`, 34, '#FFE8A8', { ox: 0 }));
      this.adoptBox.setSize(900, 100).setInteractive({ useHandCursor: true });
      this.adoptBox.off('pointerup').on('pointerup', () => this.catsPopup());
    }
    // 알림 점 (마법 연구: 무기가 최대이거나, 연구 한 단계를 살 수 있고 무기 강화보다 쌀 때)
    const cheap = M.SKILL_ORDER.some(k => (d.skills[k] || 0) < M.SKILL_MAX && d.coins >= M.skillCost(d.skills[k] || 0));
    this.skillBadge.setVisible(cheap && ((d.witches[d.witch] || 1) >= M.WITCH_MAX || d.coins >= M.witchUpCost(d.witches[d.witch] || 1) + M.skillCost(0)));
    const n = M.notices();
    this.btn.missions.badge.setVisible(n.missions); this.btn.ach.badge.setVisible(n.ach); this.btn.daily.badge.setVisible(n.daily); this.btn.cats.badge.setVisible(n.cats);
  }

  switchWitch(dir) {
    const i = M.WITCH_ORDER.indexOf(this.view);
    this.view = M.WITCH_ORDER[(i + dir + M.WITCH_ORDER.length) % M.WITCH_ORDER.length];
    const d = load();
    if (d.witches[this.view]) { d.witch = this.view; save(); }
    this.witch.setX(W / 2 + dir * 80).setAlpha(0);
    this.tweens.add({ targets: this.witch, x: W / 2, alpha: 1, duration: 200 });
    this.refresh();
  }

  onWitchButton() {
    const id = this.view, d = load();
    if (!d.witches[id]) {
      if (M.unlockWitch(id)) { audio.play('sfx_upgrade'); toast(this, `${M.WITCH_INFO[id].name} 해금!`, '#FFE14D'); this.burst(); }
      else toast(this, '재화가 부족해요');
    } else {
      const before = M.shotTier(d.witches[id]);
      if (!M.upgradeWitch(id)) toast(this, '코인이 부족해요');
      else {
        audio.play('sfx_upgrade'); this.burst();
        const now = M.shotTier(d.witches[id]);
        if (now > before) { audio.play('sfx_boss_clear', { volume: 0.5 }); toast(this, `마법탄 ${now}단계로 진화!`, '#FFE14D'); }
      }
    }
    this.refresh();
  }

  burst() {
    const a = this.add.sprite(W / 2, this.stageY, 'sheet_ring').setScale(2.4).setBlendMode('ADD'); a.play('sheet_ring'); a.once('animationcomplete', () => a.destroy());
    for (let i = 0; i < 10; i++) { const s = this.add.image(W / 2, this.stageY, 'star_on').setScale(0.4); const ang = i / 10 * Math.PI * 2; this.tweens.add({ targets: s, x: W / 2 + Math.cos(ang) * 320, y: this.stageY + Math.sin(ang) * 320, alpha: 0, duration: 700, onComplete: () => s.destroy() }); }
  }

  /* 원어데이로: 원어데이 안이면 SDK 나가기(oad.js exitToOAD) · 단독 링크면 원어데이 사이트 (테스트 서버에서 열었으면 그 서버 첫 화면) */
  toOAD() {
    if (inOAD) return exitToOAD();
    const h = location.hostname, site = /(^|\.)oneaday\.kr$/.test(h) ? `${location.protocol}//${h}/` : 'https://oneaday.kr/';
    audio.stopMusic(); location.href = site;
  }
  start() {
    const d = load();
    if (!d.witches[d.witch]) return;
    const need = Object.entries(d.boosters).filter(([, on]) => on).reduce((a, [k]) => a + M.BOOSTERS[k].cost, 0);
    if (d.coins < need) { toast(this, '부스터 코인이 부족해요'); return; }
    audio.stopMusic();
    this.cameras.main.fadeOut(300, 10, 6, 30);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Play'));
  }

  // ── 마법 구슬 (테스터 시트 2 · 3): 출발 때 쓸 마법탄 고르기 + 광고로 받기 (상점에서 팔지 않음) ──
  orbPopup() {
    const ad = this.adRowOk('orb');
    const ph = ad ? 1390 : 1160;
    const pop = popup(this, '마법 구슬', ph, { onClose: () => this.refresh() });
    let busy = false;
    const draw = () => pop.redraw(b => {
      const d = load(), top = -ph / 2 + 150;
      b.add(this.add.image(-300, top + 10, 'orb_lance').setDisplaySize(90, 90));
      b.add(txt(this, -240, top - 12, `가진 구슬 ${d.orbs}개`, 44, '#FFE14D', { ox: 0 }));
      b.add(txt(this, -240, top + 40, '출발할 때 1개 써서 고른 마법탄으로 시작해요', 28, '#D8CCFF', { ox: 0 }));
      M.SHOT_ORDER.forEach((k, i) => {
        const info = M.SHOT_INFO[k], x = -215 + (i % 2) * 430, y = top + 250 + Math.floor(i / 2) * 290, on = d.orbPick === k;
        const card = this.add.nineslice(x, y, 'card', null, 410, 270, 50, 50, 50, 50).setTint(on ? 0xFFE8A8 : 0xFFFFFF);
        b.add(card);
        b.add(this.add.image(x - 120, y - 20, `orb_${k}`).setDisplaySize(130, 130));
        b.add(txt(this, x + 60, y - 56, info.name, 38, info.css));
        b.add(txt(this, x + 60, y + 4, info.desc, 26, '#FFFFFF', { wrap: 230 }));
        if (on) b.add(txt(this, x + 60, y + 82, '출발 때 써요 ✔', 28, '#FFE14D'));
        else b.add(txt(this, x + 60, y + 82, '누르면 골라요', 26, '#B8A6F0'));
        card.setInteractive({ useHandCursor: true }).on('pointerup', () => { M.setOrbPick(on ? null : k); audio.play('sfx_click', { volume: 0.5 }); draw(); });
      });
      let y = top + 860;
      b.add(txt(this, 0, y - 60, d.orbs > 0 ? (d.orbPick ? '한 번 더 누르면 쓰지 않아요' : '고르지 않으면 구슬을 아껴 둬요') : '구슬이 없으면 그냥 출발해요 · 비행 중에도 내려와요', 28, '#B8A6F0'));
      b.add(txt(this, 0, y, '얻는 곳: 비행 중 · 보스 격파 · 오늘의 미션' + (ad ? ' · 광고' : ''), 30, '#FFE8A8'));
      if (ad) this.adRow(b, y + 160, 'orb', 'orb_moth', '마법 구슬 1개', () => { M.grant({ orbs: 1 }); toast(this, '마법 구슬 1개 받았어요!', '#FFE14D'); if (pop.active && !pop.closing) draw(); }, () => busy, v => { busy = v; });
    });
    draw();
    window.__orbPop = pop;
  }
  /* 광고 보상 줄 (상점 별가루 · 마법 구슬 · 의상 공용): 원어데이 안에서 광고를 볼 수 있거나 오늘 이미 받아 '내일 또'를 보여 줄 때만 */
  adRowOk(place) { return bm.info.ok && (this.shopAdOk() || M.adLeft(place) < M.AD_DAY[place]); }
  adRow(b, y, place, icon, label, onGet, isBusy, setBusy) {
    b.add(this.add.nineslice(0, y + 20, 'card', null, 850, 200, 50, 50, 50, 50));
    b.add(txt(this, -380, y - 36, '무료 · 하루 ' + M.AD_DAY[place] + '번', 26, '#BFEFFF', { ox: 0 }));
    b.add(this.add.image(-320, y + 32, icon).setDisplaySize(100, 100));
    b.add(txt(this, -250, y + 14, label, 38, '#FFFFFF', { ox: 0 }));
    const n = M.adLeft(place), can = n > 0 && this.shopAdOk();
    b.add(txt(this, -250, y + 62, n > 0 ? `오늘 ${n}번 남았어요` : '오늘은 다 받았어요', 26, '#D8CCFF', { ox: 0 }));
    const bt = button(this, 230, y + 30, n <= 0 ? '내일 또 받아요' : bm.info.owned ? '소장 혜택 · 바로' : '광고 보고 받기', async () => {
      if (isBusy() || M.adLeft(place) <= 0) return; setBusy(true);
      const a = await bm.rewardedAd(place); setBusy(false);
      if (a.ok) { M.adUse(place); audio.play('sfx_coin'); onGet(); }
      else if (a.reason === 'limit') toast(this, '오늘은 여기까지예요');
    }, { key: 'btn_purple', w: 340, h: 110, size: 32, icon: 'ico_ad' });
    bt.setEnabled(can); b.add(bt);
    return bt;
  }

  // ── 고양이 ────────────────────────────────────────────
  // 팝업 안 내용은 draw() 로 그 자리에서 다시 그림 (닫았다 열지 않음)
  catsPopup() {
    const ph = Math.min(H - 160, 1640);
    const pop = popup(this, '고양이 친구들', ph, { onClose: () => this.refresh() });
    let scrollY = null;
    const draw = () => pop.redraw(b => {
      const d = load();
      const wy = -ph / 2 + 150;
      if (d.walk.cat) {
        const left = M.walkLeft();
        b.add(fit(this.add.image(-360, wy, `cat_${d.walk.cat}`), 80));
        b.add(txt(this, -280, wy - 20, `${M.CAT_INFO[d.walk.cat].name} 산책 중`, 38, '#FFFFFF', { ox: 0 }));
        b.add(txt(this, -280, wy + 26, left ? `${Math.ceil(left / 60000)}분 남음` : '돌아왔어요!', 32, '#FFE8A8', { ox: 0 }));
        const wc = M.walkCost(left);   /* 남은 비율 (10초 미만이면 0 → 곧 돌아와요) */
        if (left && !wc) b.add(txt(this, 270, wy, '곧 돌아와요', 34, '#FFE8A8'));
        else if (!left) b.add(button(this, 270, wy, '보상 받기', () => {
          const r = M.finishWalk(true); if (r) { audio.play('sfx_meow'); toast(this, rewardText(r), '#FFE14D'); this.bar.refresh(); redraw(); }
        }, { key: 'btn_gold', w: 330, h: 110, size: 36 }));
        else { const nb = this.walkNow(wc, redraw); nb.y = wy; b.add(nb); }   /* 바로 받기 한 버튼: 별가루가 N 이상이면 별가루 N · 모자라면 원어데이 골드 🪙N (같은 N) */
      } else b.add(txt(this, 0, wy, '장착하지 않은 고양이를 산책 보내면 30분 뒤 코인·간식을 가져와요', 32, '#D8CCFF', { wrap: 820 }));
      /* 원어데이 안: 광고 보고 바로 (원어데이 밖 · 광고 다 씀이면 이 줄 없음) */
      const extra = d.walk.cat && M.walkCost() > 0 ? this.walkOad(b, wy + 125, redraw) : 0;
      const area = scrollArea(this, pop.box, 0, -ph / 2 + 240 + extra, 900, ph - 290 - extra, b);
      const cw = 290, chh = 420;
      M.CAT_ORDER.forEach((id, i) => {
        const x = -cw + (i % 3) * cw, y = Math.floor(i / 3) * (chh + 20) + chh / 2;
        const c = this.add.container(x, y);
        const lv = d.cats[id] || 0, info = M.CAT_INFO[id], role = CATS[id].role;
        const eq = d.equip.includes(id), target = d.adopt === id;
        c.add(this.add.nineslice(0, 0, 'card', null, cw - 14, chh, 50, 50, 50, 50).setTint(eq ? 0xFFE8A8 : target ? 0xFFC0E0 : 0xFFFFFF));
        c.add(fit(this.add.image(0, -90, `cat_${id}`), 210).setTint(lv ? 0xFFFFFF : 0x3A2E60));
        c.add(txt(this, 0, 30, info.name, 38, '#FFFFFF'));
        c.add(txt(this, 0, 72, `${M.ROLE_NAME[role]} · ${lv ? `Lv.${lv}` : `🐾 ${d.paws[id] || 0}/${info.paws}`}`, 28, lv ? '#FFE8A8' : '#D8CCFF'));
        if (eq) c.add(txt(this, -cw / 2 + 50, -chh / 2 + 34, '장착', 28, '#FFE14D'));
        if (d.walk.cat === id) c.add(txt(this, -cw / 2 + 60, -chh / 2 + 34, '산책', 28, '#9AE8FF'));
        if (lv) c.add(button(this, 0, 150, '보기', () => this.catDetail(id, redraw), { key: 'btn_purple', w: 220, h: 90, size: 34 }));
        else if (M.canAdopt(id)) c.add(button(this, 0, 150, '입양!', () => { M.adopt(id); audio.play('sfx_meow'); toast(this, `${info.name}이(가) 가족이 되었어요!`, '#FFE14D'); redraw(); }, { key: 'btn_gold', w: 220, h: 90, size: 36 }));
        else if (target) c.add(txt(this, 0, 150, '입양 목표', 32, '#FF9EC4'));
        else c.add(button(this, 0, 150, '목표로', () => { M.setAdopt(id); audio.play('sfx_click', { volume: 0.5 }); redraw(); }, { key: 'btn_pink', w: 220, h: 90, size: 34 }));
        area.add(c);
      });
      area.contentH = Math.ceil(M.CAT_ORDER.length / 3) * (chh + 20) + 20;
      if (scrollY !== null) area.setScroll(scrollY);
      pop.area = area;
    });
    // 스크롤 위치를 유지한 채 다시 그림
    const redraw = () => { scrollY = pop.area ? pop.area.y : null; draw(); this.refresh(); };
    draw();
    /* 산책 중: 바로 받기 값이 내려가면(남은 비율) · 10초 아래로 내려가면 다시 그림 → 화면 값 = 실제 차감 */
    let wc = !load().walk.cat ? -1 : M.walkLeft() > 0 ? M.walkCost() * 10 + (this.walkPay(M.walkCost()) === 'gem' ? 1 : 2) : -2; const tk = this.time.addEvent({ delay: 2000, loop: true, callback: () => { if (!pop.active || pop.closing) return tk.remove(); const c = !load().walk.cat ? -1 : M.walkLeft() > 0 ? M.walkCost() * 10 + (this.walkPay(M.walkCost()) === 'gem' ? 1 : 2) : -2; if (c !== wc) { wc = c; redraw(); } } });
  }

  // 무대 위 의상 장식 (후광 · 가루) — 의상이 바뀔 때만 다시 만듦
  stageOutfit(id) {
    if (this.ofxId === id) return;
    if (this.ofx) this.ofx.destroy();
    this.ofx = id ? outfitFx(this, id, 1.5) : null; this.ofxId = id;
    if (this.ofx) { this.ofx.setPos(W / 2, this.stageY + 20); for (const p of this.ofx.parts) this.children.moveBelow(p, this.witch); }
  }

  // 의상 (겉모습만 · 능력치 없음): 기본 · 달빛 예복(소장자 전용) · 황금 별자리(🪙300) · 오로라 망토(광고 5번 모으기) — 2×2 칸
  outfitPopup() {
    const ph = 1440;
    const pop = popup(this, '의상', ph, { onClose: () => this.refresh() });
    let busy = false;
    const draw = () => pop.redraw(b => {
      const d = load(), cur = activeOutfit(), wid = d.witch;
      const list = [null, ...OUTFIT_ORDER];
      list.forEach((id, i) => {
        const x = -215 + (i % 2) * 430, y = -ph / 2 + 410 + Math.floor(i / 2) * 560;
        const o = id ? OUTFITS[id] : { name: '기본', desc: '처음 모습' };
        const open = !id || outfitUnlocked(id), on = cur === id;
        b.add(this.add.nineslice(x, y, 'card', null, 410, 540, 50, 50, 50, 50).setTint(on ? 0xFFE8A8 : 0xFFFFFF));
        if (id) { const fx = outfitFx(this, id, 0.5); fx.setPos(x, y - 110); b.add(fx.parts); }
        const pt = fit(this.add.image(x, y - 110, open ? outfitKey(this, `witch_${wid}_portrait`, id) : `witch_${wid}_portrait`), 250);
        if (!open && id) pt.setTint(0x6A5A9A);
        b.add(pt);
        b.add(txt(this, x, y + 60, o.name, 38, '#FFFFFF'));
        b.add(txt(this, x, y + 108, o.desc, 26, '#D8CCFF', { wrap: 360 }));
        const by = y + 196;
        if (on) b.add(txt(this, x, by, '입는 중', 36, '#FFE14D'));
        else if (open) b.add(button(this, x, by, '입기', () => { wear(id); audio.play('sfx_upgrade'); draw(); this.refresh(); }, { key: 'btn_purple', w: 240, h: 100, size: 36 }));
        else if (o.how === 'owner') b.add(txt(this, x, by, '소장하면 열려요', 30, '#FFC0E0'));
        else if (o.how === 'ad') this.auroraButton(b, x, by, () => busy, v => { busy = v; }, () => { if (pop.active && !pop.closing) draw(); this.refresh(); });
        else if (bm.price(o.sku) > 0) b.add(button(this, x, by, `🪙 ${fmt(bm.price(o.sku))}`, async () => {
          if (busy) return; busy = true;
          const r = await buyGold(); busy = false;
          if (r.ok) { audio.play('sfx_record'); toast(this, `${o.name} 열렸어요!`, '#FFE14D'); draw(); this.refresh(); }
          else { const m = { short: '골드가 조금 모자라요', limit: '오늘은 여기까지예요', login: '로그인하면 쓸 수 있어요' }[r.reason]; if (m) toast(this, m); }
        }, { key: 'btn_gold', w: 240, h: 100, size: 36 }));
        else b.add(txt(this, x, by, '준비 중', 30, '#B8A6F0'));
      });
      b.add(txt(this, 0, ph / 2 - 70, '의상은 겉모습만 바뀌어요 · 모든 마녀에게 어울려요', 30, '#B8A6F0'));
    });
    draw();
    window.__outfitPop = pop;
  }
  /* 오로라 망토 칸: 광고 n/5 막대 + 버튼 (하루 2번 · 소장자는 광고 없이 · 광고를 볼 수 없으면 안내만) */
  auroraButton(b, x, y, isBusy, setBusy, after) {
    const n = load().outfitAds || 0, left = M.adLeft('outfit'), can = this.shopAdOk() && left > 0;
    b.add(this.add.rectangle(x - 150, y - 66, 300, 14, 0x120830).setOrigin(0, 0.5).setStrokeStyle(2, 0x8A6AD8));
    b.add(this.add.rectangle(x - 148, y - 66, Math.max(3, 296 * n / AURORA_NEED), 8, 0x7AFFD8).setOrigin(0, 0.5));
    if (!this.shopAdOk() && left > 0) { b.add(txt(this, x, y, `광고 ${n}/${AURORA_NEED} · 광고가 켜지면 모아요`, 26, '#B8A6F0', { wrap: 360 })); return; }
    const bt = button(this, x, y, left <= 0 ? `내일 또 · ${n}/${AURORA_NEED}` : `${bm.info.owned ? '소장 혜택' : '광고 보기'} ${n}/${AURORA_NEED}`, async () => {
      if (isBusy() || M.adLeft('outfit') <= 0) return; setBusy(true);
      const a = await bm.rewardedAd('outfit'); setBusy(false);
      if (a.ok) {
        M.adUse('outfit'); const r = addAuroraAd();
        if (r.done) { audio.play('sfx_record'); toast(this, '오로라 망토 열렸어요! 바로 입었어요', '#7AFFD8'); }
        else { audio.play('sfx_coin'); toast(this, `오로라 망토 ${r.n}/${AURORA_NEED} · 하루 ${M.AD_DAY.outfit}번까지 모아요`, '#BFF6FF'); }
        after();
      } else if (a.reason === 'limit') toast(this, '오늘은 여기까지예요');
    }, { key: 'btn_purple', w: 330, h: 92, size: 30, icon: 'ico_ad' });
    bt.setEnabled(can); b.add(bt);
  }

  // 산책 바로 받기 (docs/bm-policy.md 1장 · 2-1 · 2026-10-29 버튼 2개): N = 5 × 남은 비율(M.walkCost) 하나
  //   별가루가 N 이상이면 별가루 N(확인 창 없이) · 모자라면 같은 버튼이 원어데이 골드 🪙N(서버 instN · 앱 확인 창) · 원어데이 밖이면 별가루만 (별가루 1 = 골드 1)
  //   누를 때 값을 다시 셈 · 창은 값 · 별가루/골드가 바뀌면 다시 그림(catsPopup 타이머)
  walkPay(n) { return load().gems >= n || bm.price(`inst${n}`) !== n ? 'gem' : 'gold'; }
  walkNow(n, redraw) {
    const gem = this.walkPay(n) === 'gem';
    const tell = reason => { const m = { short: '골드가 조금 모자라요', limit: '오늘은 여기까지예요', login: '로그인하면 쓸 수 있어요' }[reason]; if (m) toast(this, m); };
    return button(this, 270, 0, gem ? `바로 받기 ${n}` : `🪙 ${n} 바로 받기`, async () => {
      if (this._walkBusy) return; const g = M.walkCost(); if (!g) { toast(this, '곧 돌아와요 · 조금만 기다려요'); return redraw(); }
      if (this.walkPay(g) === 'gem') { const r = M.finishWalk(true); if (r) { audio.play('sfx_meow'); toast(this, rewardText(r), '#FFE14D'); this.bar.refresh(); redraw(); } else toast(this, '별가루가 부족해요'); return; }
      this._walkBusy = true; let r; try { r = await bm.spend(`inst${g}`); } finally { this._walkBusy = false; }
      if (r.ok) { const w = M.finishWalk('free'); if (w) { audio.play('sfx_meow'); toast(this, rewardText(w), '#FFE14D'); } else { load().gems += g; save(); toast(this, `이미 돌아왔어요 · 낸 만큼 별가루 ${g}로 돌려 드려요`); } this.bar.refresh(); redraw(); } else tell(r.reason);
    }, { key: gem ? 'btn_purple' : 'btn_gold', w: 330, h: 110, size: 34, icon: gem ? 'cur_gem' : null });
  }
  // 광고 보고 바로 (원어데이): 쓸 수 없으면 줄을 만들지 않음 (반환: 차지한 높이) · 앱 한도(hello().ads)도 남았을 때만
  walkOad(b, y, redraw) {
    const info = bm.info;
    const appOk = info.ads && info.ads.reward && !(Number.isFinite(info.ads.rewardLeft) && info.ads.rewardLeft <= 0);
    const adOk = info.ok && (info.owned || appOk) && M.adLeft('walk') > 0;
    if (!adOk) return 0;
    let busy = false;
    b.add(button(this, 0, y, info.owned ? '소장 혜택 · 바로' : '광고 보고 바로', async () => {
      if (busy) return; if (!M.walkCost()) { toast(this, '곧 돌아와요 · 조금만 기다려요'); return redraw(); } busy = true;
      const a = await bm.rewardedAd('walk'); busy = false;
      if (a.ok) { M.adUse('walk'); const r = M.finishWalk('free'); if (r) { audio.play('sfx_meow'); toast(this, rewardText(r), '#FFE14D'); this.bar.refresh(); } redraw(); } else if (a.reason === 'limit') toast(this, '오늘은 여기까지예요');
    }, { key: 'btn_gold', w: 560, h: 110, size: 34 }));
    return 130;
  }

  catDetail(id, redrawParent) {
    const pop = popup(this, M.CAT_INFO[id].name, 1260, { depth: 1100, onClose: () => redrawParent() });
    const draw = () => pop.redraw(b => {
      const d = load(), lv = d.cats[id], cost = M.catUpCost(lv), role = CATS[id].role;
      b.add(fit(this.add.image(0, -340, `cat_${id}`), 330));
      b.add(txt(this, 0, -140, `Lv.${lv}  ·  ${M.ROLE_NAME[role]}`, 50, '#FFE8A8'));
      let eff = M.CAT_INFO[id].desc;
      if (role === 'attack') eff += `\n털뭉치 위력 ${Math.round((1.6 + lv * 0.12) * 100)}% · 간격 ${Math.max(0.55, 1 - lv * 0.02).toFixed(2)}초`;
      else if (CATS[id].ability === 'magnet') eff += `\n끌어당기는 범위 ${240 + lv * 8}`;
      else if (CATS[id].ability === 'shield') eff += `\n보호막 간격 ${Math.max(12, 22 - lv * 0.4).toFixed(1)}초`;
      else if (CATS[id].ability === 'coin') eff += `\n코인 +${10 + lv}%`;
      else eff += `\n산책 보상 코인 ${M.walkReward(id).coins} · 간식 ${M.walkReward(id).treats}`;
      b.add(txt(this, 0, -40, eff, 36, '#FFFFFF', { wrap: 760 }));
      const eq = d.equip.includes(id);
      b.add(button(this, -200, 150, eq ? '빼기' : '장착', () => { M.toggleEquip(id); audio.play('sfx_meow', { volume: 0.5 }); draw(); }, { key: eq ? 'btn_purple' : 'btn_pink', w: 300, h: 120, size: 40 }));
      const wb = button(this, 200, 150, '산책 보내기', () => { if (M.startWalk(id)) { toast(this, '30분 뒤에 돌아와요'); draw(); } }, { key: 'btn_purple', w: 320, h: 120, size: 36 });
      wb.setEnabled(!eq && !d.walk.cat); b.add(wb);
      /* 성장 재화 (테스터 시트 2차 13번 '고양이 성장 쿠키(?)를 얼마나 가졌는지 · 얼마 빠지는지 모름'): 간식 · 코인을 아이콘 + 이름 + '필요 / 보유'로 보이고
         성장하면 빠진 만큼 떠오름 · 간식 얻는 곳 안내 */
      b.add(this.add.rectangle(0, 300, 860, 128, 0x120830, 0.72).setStrokeStyle(3, 0x8A6AD8, 0.8));
      b.add(txt(this, -400, 262, lv < M.CAT_MAX ? '성장에 필요 / 가진 것' : '가진 것', 28, '#B8A6F0', { ox: 0 }));
      const need = lv < M.CAT_MAX ? cost : { treats: 0, coins: 0 };
      [['treats', 'cur_treat', '간식', -205], ['coins', 'cur_coin', '코인', 215]].forEach(([k, ic, nm, x]) => {
        const lack = need[k] > d[k];
        b.add(this.add.image(x - 165, 312, ic).setDisplaySize(64, 64));
        b.add(txt(this, x - 120, 312, lv < M.CAT_MAX ? `${nm} ${fmt(need[k])} / ${fmt(d[k])}` : `${nm} ${fmt(d[k])}`, 38, lack ? '#FF8A9E' : '#FFFFFF', { ox: 0 }));
      });
      this.catPaid = this.catPaid || null;
      if (lv < M.CAT_MAX) {
        const ub = button(this, 0, 445, '성장하기', () => {
          if (M.upgradeCat(id)) { audio.play('sfx_upgrade'); this.catPaid = { id, ...cost }; draw(); this.bar.refresh(); }
          else toast(this, `${d.treats < cost.treats ? `간식이 ${cost.treats - d.treats}개` : `코인이 ${fmt(cost.coins - d.coins)}`} 모자라요`);
        }, { key: 'btn_gold', w: 560, h: 130, size: 44 });
        ub.setEnabled(d.treats >= cost.treats && d.coins >= cost.coins); b.add(ub);
      } else b.add(txt(this, 0, 445, '최대 레벨!', 50, '#FFE14D'));
      b.add(txt(this, 0, 548, '간식 얻는 곳: 비행 중 몬스터(탐험 고양이와 가면 더 자주) · 산책 · 오늘의 미션 · 출석 선물 · 상점', 28, '#D8CCFF', { wrap: 840 }));
      /* 방금 성장: 빠진 간식 · 코인이 그 자리에서 떠오름 */
      if (this.catPaid && this.catPaid.id === id) {
        const p = this.catPaid; this.catPaid = null;
        [[-205, `간식 −${fmt(p.treats)}`], [215, `코인 −${fmt(p.coins)}`]].forEach(([x, t2]) => {
          const f = txt(this, x, 300, t2, 46, '#FF7A9A', { thick: 9 }); b.add(f);
          this.tweens.add({ targets: f, y: 232, duration: 380, ease: 'Back.easeOut' });
          this.tweens.add({ targets: f, alpha: 0, delay: 1100, duration: 400, onComplete: () => f.destroy() });
        });
      }
    });
    draw();
  }

  // ── 미션 / 출석 / 업적 / 랭킹 / 상점 / 설정 ───────────────
  missionsPopup() {
    const pop = popup(this, '오늘의 미션', 1060, { onClose: () => this.refresh() });
    const draw = () => pop.redraw(b => {
      M.missions().forEach((m, i) => {
        const y = -300 + i * 250;
        b.add(this.add.nineslice(0, y, 'card', null, 860, 220, 50, 50, 50, 50).setTint(m.claimed ? 0x9088B0 : 0xFFFFFF));
        b.add(txt(this, -380, y - 50, m.text, 40, '#FFFFFF', { ox: 0 }));
        const prog = Math.min(m.goal, m.prog);
        b.add(this.add.rectangle(-380, y + 20, 440, 30, 0x120830).setOrigin(0, 0.5).setStrokeStyle(3, 0x8A6AD8));
        b.add(this.add.rectangle(-376, y + 20, Math.max(4, 432 * prog / m.goal), 22, 0x9AFFB8).setOrigin(0, 0.5));
        b.add(txt(this, -380, y + 70, `${fmt(prog)} / ${fmt(m.goal)} · 보상 ${rewardText(m.reward)}`, 30, '#D8CCFF', { ox: 0 }));
        if (m.claimed) b.add(txt(this, 280, y, '받음 ✔', 44, '#9AFFB8'));
        else {
          const bt = button(this, 280, y, '받기', () => { const r = M.claimMission(m.id); if (r) { audio.play('sfx_mission'); toast(this, rewardText(r), '#FFE14D'); this.bar.refresh(); draw(); } }, { key: 'btn_gold', w: 230, h: 110, size: 40 });
          bt.setEnabled(m.done); b.add(bt);
        }
      });
      b.add(txt(this, 0, 450, '미션은 매일 자정에 바뀌어요', 32, '#B8A6F0'));
    });
    draw();
  }

  dailyPopup() {
    const pop = popup(this, '출석 선물', 1000, { onClose: () => this.refresh() });
    const ICON = { coins: 'cur_coin', gems: 'cur_gem', treats: 'cur_treat', crystals: 'cur_crystal' };
    const draw = () => pop.redraw(b => {
      const st = M.dailyState();
      M.DAILY.forEach((r, i) => {
        const big = i === 6;
        const x = big ? 0 : -300 + (i % 3) * 300, y = big ? 230 : -260 + Math.floor(i / 3) * 230;
        const [k, v] = Object.entries(r)[0];
        const got = i < st.day || (i === st.day - 1 && !st.can) || (st.day === 0 && !st.can && i === 6);
        const today = i === st.day && st.can;
        b.add(this.add.nineslice(x, y, 'card', null, big ? 860 : 270, 210, 50, 50, 50, 50).setTint(today ? 0xFFE8A8 : got ? 0x8070A0 : 0xFFFFFF));
        b.add(txt(this, x, y - 70, `${i + 1}일`, 32, '#FFFFFF'));
        b.add(this.add.image(x, y, ICON[k]).setDisplaySize(90, 90).setAlpha(got ? 0.5 : 1));
        b.add(txt(this, x, y + 70, fmt(v), 36, '#FFE14D'));
        if (got) b.add(this.add.image(x + 70, y - 50, 'ico_check').setDisplaySize(70, 70));
      });
      const bt = button(this, 0, 410, st.can ? '선물 받기' : '내일 또 만나요', () => { const r = M.claimDaily(); if (r) { audio.play('sfx_mission'); toast(this, rewardText(r), '#FFE14D'); this.bar.refresh(); draw(); } }, { key: 'btn_gold', w: 500, h: 140 });
      bt.setEnabled(st.can); b.add(bt);
    });
    draw();
  }

  // 마법 연구: 다섯 가지 × 8단계 · 한 단계 (n+1) × 2,000 코인 [원작 숫자 그대로]
  skillsPopup() {
    const ph = Math.min(H - 160, 1380);
    const pop = popup(this, '마법 연구', ph, { onClose: () => this.refresh() });
    const draw = () => pop.redraw(b => {
      const d = load();
      b.add(txt(this, 0, -ph / 2 + 128, '판 중 아이템과 마법탄이 더 오래가요', 34, '#D8CCFF'));
      M.SKILL_ORDER.forEach((id, i) => {
        const S = M.SKILLS[id], n = d.skills[id] || 0, y = -ph / 2 + 260 + i * 212, max = n >= M.SKILL_MAX, cost = M.skillCost(n);
        b.add(this.add.nineslice(0, y, 'card', null, 880, 196, 50, 50, 50, 50));
        b.add(fit(this.add.image(-358, y - 6, S.icon), 104));
        b.add(txt(this, -282, y - 52, S.name, 40, '#FFFFFF', { ox: 0 }));
        b.add(txt(this, -282, y + 2, `${S.desc} · ${M.skillValue(id, n)}${S.unit}${max ? '' : ` → ${M.skillValue(id, n + 1)}${S.unit}`}`, 30, '#FFE8A8', { ox: 0 }));
        for (let k = 0; k < M.SKILL_MAX; k++) b.add(this.add.circle(-270 + k * 40, y + 56, 13, k < n ? 0xFFC93C : 0x2A1A5A).setStrokeStyle(3, 0x8A6AD8));
        if (max) b.add(txt(this, 300, y, '최대', 40, '#FFE14D'));
        else {
          const bt = button(this, 300, y, fmt(cost), () => {
            if (!M.upgradeSkill(id)) { toast(this, '코인이 부족해요'); return; }
            audio.play('sfx_upgrade'); audio.kit('level-up', { volume: 0.5 }); this.bar.refresh(); draw();
            toast(this, `${S.name} ${n + 1}단계!`, '#FFE14D');
          }, { key: 'btn_gold', w: 250, h: 110, size: 36, icon: 'cur_coin' });
          bt.setEnabled(d.coins >= cost); b.add(bt);
        }
      });
    });
    draw();
    window.__skillsPop = pop;
  }

  achPopup() {
    const ph = Math.min(H - 200, 1500);
    const pop = popup(this, '업적', ph, { onClose: () => this.refresh() });
    let scrollY = null;
    const draw = () => pop.redraw(b => {
      const area = scrollArea(this, pop.box, 0, -ph / 2 + 120, 900, ph - 170, b);
      M.ACHIEVEMENTS.forEach((a, i) => {
        const st = M.achState(a), y = i * 210 + 100;
        area.add(this.add.nineslice(0, y, 'card', null, 860, 190, 50, 50, 50, 50));
        area.add(this.add.image(-350, y, 'ico_trophy').setDisplaySize(100, 100).setTint(st.done ? 0xFFE14D : 0xFFFFFF));
        area.add(txt(this, -280, y - 40, st.done ? `${a.text.replace('{g}', fmt(a.goals[a.goals.length - 1]))} 완료` : st.text, 38, '#FFFFFF', { ox: 0 }));
        area.add(txt(this, -280, y + 30, `${'★'.repeat(st.tier)}${'☆'.repeat(a.goals.length - st.tier)}  ${fmt(Math.min(st.val, st.goal))}/${fmt(st.goal)}`, 32, '#FFE8A8', { ox: 0 }));
        if (!st.done) {
          const bt = button(this, 320, y, `${st.reward}`, () => { const g = M.claimAch(a.id); if (g) { audio.play('sfx_mission'); toast(this, `별가루 ${g}`, '#FFE14D'); this.bar.refresh(); scrollY = area.y; draw(); } }, { key: 'btn_gold', w: 200, h: 100, size: 38, icon: 'cur_gem' });
          bt.setEnabled(st.ready); area.add(bt);
        }
      });
      area.contentH = M.ACHIEVEMENTS.length * 210 + 20;
      if (scrollY !== null) area.setScroll(scrollY);
    });
    draw();
  }

  shopPopup() {
    /* 원어데이 안이면 아래에 '광고 보고 별가루'(무료 길 · QA 7) · '원어데이 골드' 칸을 더함 (밖이면 예전 그대로) */
    const oad = M.OAD_SHOP.filter(it => bm.price(it.id) > 0), ad = this.shopAdShown();
    const rows = (ad ? 1 : 0) + oad.length, up = Math.max(0, rows - 1) * 110, dy = rows ? -20 - up : 0;
    const pop = popup(this, '마법 상점', rows ? 1300 + up * 2 : 1260, { onClose: () => this.refresh() });
    const b = pop.box;
    const ICON = { coins: 'cur_coin', gems: 'cur_gem', treats: 'cur_treat', crystals: 'cur_crystal', paws: 'cur_paw' };
    M.SHOP.forEach((it, i) => {
      const x = -290 + (i % 3) * 290, y = -300 + dy + Math.floor(i / 3) * 420;
      const [gk] = Object.keys(it.give), [ck, cv] = Object.entries(it.cost)[0];
      b.add(this.add.nineslice(x, y, 'card', null, 270, 390, 50, 50, 50, 50));
      b.add(this.add.image(x, y - 80, ICON[gk]).setDisplaySize(130, 130));
      b.add(txt(this, x, y + 30, it.label, 36, '#FFFFFF'));
      b.add(button(this, x, y + 120, fmt(cv), () => { if (M.buy(it.id)) { audio.play('sfx_coin'); this.bar.refresh(); toast(this, `${it.label} 구매!`, '#FFE14D'); } else toast(this, it.give.paws && !load().adopt ? '입양 목표가 없어요' : '재화가 부족해요'); }, { key: 'btn_purple', w: 220, h: 100, size: 36, icon: ICON[ck] }));
    });
    b.add(txt(this, 0, rows ? 322 - up : 540, ad ? '별가루로 코인을 사서 마녀를 강화해요 · 미션·출석·보스에서도 얻어요' : '별가루는 미션·업적·출석·보스·별똥별에서 얻어요', ad ? 28 : 30, '#B8A6F0'));
    let y = 440 - up;
    if (ad) { this.shopAdRow(b, y, ICON); y += 220; }
    oad.forEach((it, i) => this.shopOadRow(b, it, y + i * 220, ICON));
    window.__shop = pop;
  }
  /* 광고 보고 별가루 (QA 7 · bm-policy 1장 '모든 골드 상품에 무료 길'): 광고 1회 = 별가루 20(= 🪙20 값) · 하루 2번 · 소장자는 광고 없이 바로
     칸은 원어데이 안에서 광고를 볼 수 있을 때, 또는 오늘 이미 받아서 '내일 또' 를 보여 줄 때만 */
  shopAdOk() { const info = bm.info; return !!(info.ok && (info.owned || (info.ads && info.ads.reward))); }
  shopAdShown() { return bm.info.ok && (this.shopAdOk() || M.adLeft('shop') < M.AD_DAY.shop); }
  shopAdRow(b, y, ICON) {
    b.add(this.add.nineslice(0, y + 40, 'card', null, 850, 200, 50, 50, 50, 50));
    b.add(txt(this, -380, y - 40, '무료 · 하루 ' + M.AD_DAY.shop + '번', 28, '#BFEFFF', { ox: 0 }));
    b.add(this.add.image(-320, y + 50, ICON.gems).setDisplaySize(110, 110));
    b.add(txt(this, -240, y + 30, `별가루 ${M.AD_GEMS}`, 44, '#FFFFFF', { ox: 0 }));
    const left = txt(this, -240, y + 84, '', 28, '#D8CCFF', { ox: 0 });
    b.add(left);
    let busy = false;
    const bt = button(this, 220, y + 45, '', async () => {
      if (busy || M.adLeft('shop') <= 0) return; busy = true;
      const a = await bm.rewardedAd('shop'); busy = false;
      if (!bt.active) { if (a.ok) { M.adUse('shop'); M.grant({ gems: M.AD_GEMS }); } return; }
      if (a.ok) { M.adUse('shop'); M.grant({ gems: M.AD_GEMS }); audio.play('sfx_coin'); this.bar.refresh(); toast(this, `별가루 ${M.AD_GEMS} 받았어요!`, '#FFE14D'); }
      else if (a.reason === 'limit') toast(this, '오늘은 여기까지예요');
      draw();
    }, { key: 'btn_purple', w: 360, h: 110, size: 36, icon: 'ico_ad' });
    b.add(bt);
    const draw = () => {
      const n = M.adLeft('shop'), can = n > 0 && this.shopAdOk();
      bt.setLabel(n <= 0 ? '내일 또 받아요' : bm.info.owned ? '소장 혜택 · 바로' : '광고 보고 받기');
      bt.setEnabled(can);
      left.setText(n > 0 ? `오늘 ${n}번 남았어요` : '오늘은 다 받았어요');
    };
    draw();
  }
  // 원어데이 골드 칸: 별가루 100 = 🪙100 — 가격은 서버(gold.js SHOP.witch)가 정하고, 게임은 받은 뒤 효과만
  shopOadRow(b, it, y, ICON) {
    const [gk] = Object.keys(it.give);
    b.add(this.add.nineslice(0, y + 40, 'card', null, 850, 200, 50, 50, 50, 50).setTint(0xFFE8A8));
    b.add(txt(this, -380, y - 40, '원어데이 골드', 28, '#FFE8A8', { ox: 0 }));
    b.add(this.add.image(-320, y + 50, ICON[gk]).setDisplaySize(110, 110));
    b.add(txt(this, -240, y + 50, it.label, 44, '#FFFFFF', { ox: 0 }));
    let busy = false;
    b.add(button(this, 240, y + 45, `🪙 ${fmt(bm.price(it.id))}`, async () => {
      if (busy) return; busy = true;
      const r = await bm.spend(it.id); busy = false;
      if (r.ok) { M.grant(it.give); audio.play('sfx_coin'); this.bar.refresh(); toast(this, `${it.label} 받았어요!`, '#FFE14D'); }
      else { const m = { short: '골드가 조금 모자라요', limit: '오늘은 여기까지예요', login: '로그인하면 쓸 수 있어요' }[r.reason]; if (m) toast(this, m); }
    }, { key: 'btn_gold', w: 300, h: 110, size: 40 }));
  }

  settingsPopup() {
    const pop = popup(this, '설정', 900);
    const b = pop.box, d = load();
    const row = (y, label, get, toggle) => {
      b.add(txt(this, -300, y, label, 46, '#FFFFFF', { ox: 0 }));
      const bt = button(this, 250, y, get() ? '켜짐' : '꺼짐', () => { toggle(); bt.setLabel(get() ? '켜짐' : '꺼짐'); }, { key: 'btn_purple', w: 240, h: 110, size: 40 });
      b.add(bt);
    };
    row(-250, '효과음', () => d.sfx, () => audio.toggleSfx());
    row(-110, '배경음', () => d.music, () => { audio.toggleMusic(); if (d.music) audio.music('bgm_lobby', this); });
    /* 조작 감도: 누를 때마다 느리게 → 보통 → 빠르게 */
    b.add(txt(this, -300, 30, '조작 감도', 46, '#FFFFFF', { ox: 0 }));
    const sb = button(this, 250, 30, SENS_NAME[d.sens] || SENS_NAME.mid, () => {
      const i = SENS_ORDER.indexOf(d.sens); d.sens = SENS_ORDER[(i + 1) % SENS_ORDER.length]; save();
      sb.setLabel(SENS_NAME[d.sens]);
    }, { key: 'btn_purple', w: 240, h: 110, size: 40 });
    b.add(sb);
    b.add(txt(this, 0, 150, '화면 아무 곳이나 누른 채 좌우로 밀기\n빠를수록 조금만 밀어도 멀리 가요', 32, '#D8CCFF'));
    let confirm = false;
    const rb = button(this, 0, 300, '처음부터 다시', () => { if (!confirm) { confirm = true; rb.setLabel('정말요? 한 번 더'); return; } reset(); pop.close(); this.scene.restart(); }, { key: 'btn_pink', w: 460, h: 110, size: 38 });
    b.add(rb);
  }
}
