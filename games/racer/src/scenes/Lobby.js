// 차고: 메인 일러스트 + 드라이버 선택 · 자동차 선택 · 부품 강화 → 출발
import { W, H, VERSION } from '../config.js?v=798bf6d9f2';
import { txt, fmt, fit, button, iconButton, toast, popup, soundToggles } from '../ui.js?v=798bf6d9f2';
import { audio } from '../audio.js?v=798bf6d9f2';
import { load, save } from '../save.js?v=798bf6d9f2';
import { wind } from '../fx.js?v=798bf6d9f2';
import * as M from '../meta.js?v=798bf6d9f2';
import { bm } from '../oad_bm.js?v=798bf6d9f2';
import { helloOnce, adLeft, adUse, track } from '../bmflow.js?v=798bf6d9f2';
import { inOAD, exitToOAD } from '../oad.js?v=798bf6d9f2';
import { AD_DAY, AD_DRIVER, canDriverAd } from '../core/cont.js?v=798bf6d9f2';
import { hallShown, hallPopup } from '../hall.js?v=798bf6d9f2';
import { SKINS, SKIN_ORDER, skinShown, skinOpen, activeSkin, wear, buySkin, skinKey } from '../skin.js?v=798bf6d9f2';

// 게임 코인 가격 (코인 그림 + 숫자) — 🪙 는 원어데이 골드 전용이라 게임 코인엔 쓰지 않음
function coinTxt(scene, x, y, n, size) {
  const t = txt(scene, x + size * 0.6, y, fmt(n), size, '#C2410C', { stroke: '#FFFFFF', thick: 4 });
  scene.add.image(t.x - t.width / 2 - size * 0.65, y, 'item_coin').setDisplaySize(size * 1.1, size * 1.1);
  return t;
}

// 차고 위 알약 단추 (남색 + 노란 테 · 왼쪽 아이콘 그림) — 게임 방법 · 명예의 전당 · 원어데이 공용
function pill(scene, x, y, w, h, label, icon, onUp, o = {}) {
  const c = scene.add.container(x, y);
  c.add(scene.add.rectangle(0, 0, w, h, 0x1E2A52, 0.88).setStrokeStyle(4, 0xFFE14D));
  const t = txt(scene, icon ? 24 : 0, 0, label, o.size || 34, o.color || '#FFFFFF');
  c.add(t);
  if (icon === 'chev') { t.x = 14; const ax = t.x - t.width / 2 - 26, k = h * 0.16; c.add(scene.add.graphics().lineStyle(8, 0xFFE14D).beginPath().moveTo(ax + k * 0.6, -k).lineTo(ax - k * 0.6, 0).lineTo(ax + k * 0.6, k).strokePath()); }   /* 「‹ 원어데이」의 ‹ 는 직접 그림 (Jua 글꼴에 ‹ 가 없어 작게 나옴) */
  else if (icon) c.add(scene.add.image(t.x - t.width / 2 - 30, 0, icon).setDisplaySize(h * 0.72, h * 0.72));
  c.label = t;
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.95)).on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => { c.setScale(1); audio.play('sfx_click', { volume: 0.5 }); onUp(); });
  return c;
}

// 밝은 카드 (흰 바탕 + 남색 테두리)
function card(scene, x, y, w, h, on = false) {
  const g = scene.add.graphics();
  g.fillStyle(0x0B1630, 0.25).fillRoundedRect(x - w / 2 + 6, y - h / 2 + 10, w, h, 26);
  g.fillStyle(on ? 0xFFF3C2 : 0xFFFFFF, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 26);
  g.lineStyle(on ? 8 : 5, on ? 0xFF8A1F : 0x1E2A52, 1).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 26);
  return g;
}

export class LobbyScene extends Phaser.Scene {
  constructor() { super('Lobby'); }
  create() {
    this.cameras.main.setBackgroundColor('#BFE6FF');
    this.cameras.main.fadeIn(250, 20, 26, 50);
    audio.music('bgm_lobby', this);
    this.build();
    window.__lobby = this;
    /* 원어데이 hello 가 늦게 오면(앱 안) 한 번 더 그려서 스킨 · 명예의 전당 버튼을 보임 */
    if (!bm.info.ok) helloOnce().then(h => { if (h && h.ok && this.scene.isActive()) this.build(); });
  }

  build() {
    this.children.removeAll(true);
    this.driverTag = null; this.hallBtn = null; this.skinBtn = null;
    const d = load();
    // 하늘 그라데이션 + 메인 일러스트
    const g = this.add.graphics();
    g.fillGradientStyle(0x7CC8FF, 0x7CC8FF, 0xE8F6FF, 0xE8F6FF, 1).fillRect(0, 0, W, H);
    const art = this.add.image(W / 2, 0, 'key_art').setOrigin(0.5, 0);
    art.setScale(W / art.width);
    const artH = art.displayHeight;
    this.add.graphics().fillGradientStyle(0xE8F6FF, 0xE8F6FF, 0xE8F6FF, 0xE8F6FF, 0, 0, 1, 1).fillRect(0, artH - 160, W, 160);
    // 맨 위 줄: 왼쪽 「‹ 원어데이」(QA 11-29 차차차 5 · 다른 게임과 같은 공통 단추) · 오른쪽 설정(렌치) — 달리는 화면의 멈춤 단추와 같은 줄 · 같은 모양
    this.exitBtn = pill(this, 140, 70, 236, 84, '원어데이', 'chev', () => this.toOAD(), { size: 36 });
    this.setBtn = iconButton(this, W - 76, 70, 'ic_wrench', () => this.settingsPopup(), 112, { bg: 'rbtn' });
    // 로고 (일러스트 위 빈 하늘 · 맨 위 줄 아래)
    const logo = txt(this, W / 2, 196, '스트레스 차차차', 104, '#FFE14D', { stroke: '#1E2A52', thick: 20 });
    logo.setShadow(0, 10, '#0B1630', 0, true, true);
    this.tweens.add({ targets: logo, scale: 1.04, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    txt(this, W / 2, 278, 'STRESS CHA-CHA-CHA', 36, '#FFFFFF', { stroke: '#1E2A52', thick: 9 });
    // 코인 · 최고 기록
    const top = artH - 20;
    this.add.rectangle(W - 190, top - 60, 320, 76, 0x1E2A52, 0.88).setStrokeStyle(4, 0xFFE14D);
    this.add.image(W - 314, top - 60, 'item_coin').setDisplaySize(58, 58);
    txt(this, W - 172, top - 60, fmt(d.coins), 42, '#FFFFFF');
    // ③ 게임 방법 (언제든 다시 보기) · 이번 주 명예의 전당 (원어데이 안에서만) — 아이콘은 이 게임 그림(도로 표지판 · 체크무늬 우승컵)
    const hb = pill(this, 172, top - 60, 300, 76, '게임 방법', 'ic_help', () => this.helpPopup());
    if (!d.tips.practice) this.tweens.add({ targets: hb, scale: 1.06, duration: 500, yoyo: true, repeat: -1 });
    if (hallShown()) this.hallBtn = pill(this, W / 2 - 16, top - 60, 320, 76, '명예의 전당', 'ic_trophy', () => hallPopup(this), { color: '#FFE14D' });

    let y = top + 40;
    // 드라이버
    txt(this, 40, y, '드라이버', 46, '#1E2A52', { ox: 0, stroke: '#FFFFFF', thick: 8 });
    y += 170;
    const adDrv = this.driverAdOk();
    M.DRIVER_ORDER.forEach((id, i) => {
      const x = 140 + i * 267, info = M.DRIVER_INFO[id], own = d.drivers[id], on = d.driver === id;
      card(this, x, y, 248, 296, on);
      const pt = fit(this.add.image(x, y - 44, `driver_${id}`), 190);
      if (!own) pt.setTint(0x55607A);
      if (on) wind(pt, 1, 0.01);
      txt(this, x, y + 68, info.name, 38, '#1E2A52', { stroke: '#FFFFFF' });
      /* 광고로 바로 받을 수 있는 드라이버(QA 11-29 차차차 3): 가격 대신 분홍 '광고로 받기' 표 */
      if (!own && id === AD_DRIVER && adDrv) {
        const tag = this.add.container(x, y + 114);
        tag.add([this.add.image(0, 0, 'btn_pink').setDisplaySize(220, 52), this.add.image(-78, -2, bm.info.owned ? 'ic_trophy' : 'ic_ad').setDisplaySize(40, 40), txt(this, 18, -3, bm.info.owned ? '바로 받기' : '광고로 받기', 28, '#FFFFFF', { stroke: '#5A0A30', thick: 6 })]);
        this.tweens.add({ targets: tag, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.driverTag = tag;
      } else if (own) txt(this, x, y + 116, info.desc, 26, '#3B5BDB', { stroke: '#FFFFFF' }); else coinTxt(this, x, y + 116, info.cost, 28);
      const z = this.add.zone(x, y, 248, 296).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (!own && id === AD_DRIVER && adDrv) return this.driverAdPopup();
        if (M.buyDriver(id)) { audio.play('sfx_honk_2', { volume: 0.6 }); this.build(); } else toast(this, '코인이 부족해요');
      });
    });
    y += 200;
    // 자동차
    txt(this, 40, y, '자동차', 46, '#1E2A52', { ox: 0, stroke: '#FFFFFF', thick: 8 });
    // 스킨 (원어데이 안에서만 · 겉모습만)
    if (skinShown()) {
      const sk = activeSkin();
      const sb = button(this, W - 200, y - 6, sk ? SKINS[sk].name : '스킨', () => this.skinPopup(), { key: 'btn_pink', w: 300, h: 68, size: 30, icon: 'ic_spray', iconSize: 0.86 });
      this.skinBtn = sb;
    }
    y += 165;
    M.CAR_ORDER.forEach((id, i) => {
      const x = 190 + i * 350, info = M.CAR_INFO[id], own = d.cars[id], on = d.car === id;
      card(this, x, y, 320, 250, on);
      const c = fit(this.add.image(x - 92, y, on ? skinKey(this, info.key) : info.key), 200).setAngle(-12);
      if (!own) c.setTint(0x55607A);
      txt(this, x + 70, y - 50, info.name, 30, '#1E2A52', { stroke: '#FFFFFF' });
      if (own) txt(this, x + 70, y + 4, info.bonus ? `성능 +${info.bonus}단계` : '기본 차', 28, '#3B5BDB', { stroke: '#FFFFFF' }); else coinTxt(this, x + 70, y + 4, info.cost, 28);
      if (on) txt(this, x + 70, y + 56, '탑승 중', 30, '#E2620A', { stroke: '#FFFFFF' });
      const z = this.add.zone(x, y, 320, 250).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { if (M.buyCar(id)) { audio.play('sfx_honk_3', { volume: 0.6 }); this.build(); } else toast(this, '코인이 부족해요'); });
    });
    y += 190;
    // 부품 강화
    txt(this, 40, y, '부품 강화', 46, '#1E2A52', { ox: 0, stroke: '#FFFFFF', thick: 8 });
    y += 120;
    Object.entries(M.PARTS).forEach(([k, info], i) => {
      const x = 190 + i * 350, lv = d.parts[k];
      card(this, x, y, 320, 190);
      txt(this, x, y - 56, `${info.name} Lv.${lv}`, 34, '#1E2A52', { stroke: '#FFFFFF' });
      for (let j = 0; j < M.PART_MAX; j++) this.add.rectangle(x - 126 + j * 28, y - 12, 22, 18, j < lv ? 0xFF8A1F : 0xD8DEEA);
      const max = lv >= M.PART_MAX;
      const b = button(this, x, y + 46, max ? '최대' : fmt(M.partCost(lv)), () => { if (M.upgradePart(k)) { audio.play('sfx_item', { volume: 0.6 }); this.build(); } else toast(this, '코인이 부족해요'); }, { key: 'btn_purple', w: 250, h: 80, size: 30, icon: max ? null : 'item_coin' });
      b.setEnabled(!max && d.coins >= M.partCost(lv));
    });
    // 출발 (QA 11-29 차차차 6: 620×180 → 500×140 · 화면 아래 여백 확보 · 살짝 숨 쉬는 크기도 1.04 → 1.03)
    const GO_H = 140, sy = Math.max(y + 100 + GO_H / 2 + 30, H - 70 - GO_H / 2);
    // 내 기록 + 오늘의 팁 (빈 공간 채우기 · 부품 카드와 출발 단추 사이에 들어갈 때만)
    const room = (sy - GO_H / 2 - 40) - (y + 100 + 30);
    if (room > 270) {
      const ch = 270, ry = y + 100 + 30 + ch / 2 + Math.max(0, (room - ch) / 2), t = d.totals;
      card(this, W / 2, ry, W - 80, ch);
      txt(this, 80, ry - 96, '내 기록', 36, '#1E2A52', { ox: 0, stroke: '#FFFFFF' });
      /* 아이콘: 이 게임 그림(우승컵 · 도로 · 불꽃 · 심술 트럭) — 예전 이모지 대신 */
      const recs = [['ic_trophy', '최고 점수', fmt(d.best || 0)], ['ic_road', '최고 거리', `${fmt(d.bestDist || 0)}m`], ['ic_fever', '피버', `${fmt(t.fevers || 0)}번`], ['boss_truck', '보스 격파', `${fmt(t.bosses || 0)}번`]];
      recs.forEach(([ico, k, v], i) => {
        const x0 = 76 + i * 240;
        fit(this.add.image(x0 + 34, ry - 20, ico), ico === 'boss_truck' ? 66 : 60);
        txt(this, x0 + 82, ry - 38, k, 26, '#5A6488', { ox: 0, stroke: '#FFFFFF' });
        txt(this, x0 + 82, ry - 2, v, 32, '#3B5BDB', { ox: 0, stroke: '#FFFFFF' });
      });
      const TIPS = ['앞차에 바짝 붙었다가 휙! 가까울수록 PERFECT', '칼치기 7번을 끊기지 않게 이으면 피버!', '보스전: 칼치기 한 번에 별 한 발, PERFECT는 두 발', '점프로 차 위에 떨어지면 점프샷 대박 점수', '앞차 뒤에 붙어 달리면 슬립스트림 가속'];
      this.add.rectangle(W / 2, ry + 76, W - 140, 64, 0xFFF4C2).setStrokeStyle(3, 0xFFC93C);
      const tip = txt(this, W / 2 + 24, ry + 76, TIPS[(t.runs || 0) % TIPS.length], 28, '#1E2A52', { stroke: '#FFF4C2' });
      this.add.image(tip.x - tip.width / 2 - 30, ry + 76, 'ic_light').setDisplaySize(44, 44);
    }
    const go = button(this, W / 2, sy, '출발!', () => this.start(), { key: 'btn_gold', w: 500, h: GO_H, size: 62 });
    this.tweens.add({ targets: go, scale: 1.03, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.goBtn = go;
  }

  /* 원어데이로: 원어데이 안이면 SDK 나가기(oad.js exitToOAD = oad:exit) · 단독 링크면 원어데이 사이트 (테스트 서버에서 열었으면 그 서버 첫 화면) — 블록 블리스 · 룬 다이스와 같은 동작 */
  toOAD() {
    if (inOAD) return exitToOAD();
    const h = location.hostname, site = /(^|\.)oneaday\.kr$/.test(h) ? `${location.protocol}//${h}/` : 'https://oneaday.kr/';
    audio.stopMusic(); location.href = site;
  }

  // 광고로 바로 받는 드라이버 (core/cont.js canDriverAd) — 원어데이 안 · 앱 광고가 남았을 때만
  driverAdOk() { const d = load(); return canDriverAd(bm.info, !!d.drivers[AD_DRIVER], AD_DAY.driver - adLeft('driver')); }
  driverAdPopup() {
    const id = AD_DRIVER, info = M.DRIVER_INFO[id], owner = !!bm.info.owned;
    const pop = popup(this, '새 드라이버', 1100, { depth: 2000 });
    const c = pop.content;
    c.add(this.add.image(0, -250, 'glow').setTint(0x9AE8FF).setBlendMode('ADD').setScale(3.2, 2.6).setAlpha(0.5));
    const pt = fit(this.add.image(0, -250, `driver_${id}`), 340); c.add(pt);
    c.add(txt(this, 0, -40, `${info.animal} ${info.name}`, 58, '#FFE14D', { stroke: '#22105A', thick: 10 }));
    c.add(txt(this, 0, 30, info.desc, 40, '#9AE8FF', { stroke: '#22105A', thick: 8 }));
    c.add(txt(this, 0, 100, owner ? '소장 혜택으로 바로 내 드라이버가 돼요' : '광고 한 번 보면 바로 내 드라이버가 돼요', 32, '#FFFFFF', { stroke: '#22105A', thick: 6 }));
    let busy = false;
    const ab = button(this, 0, 230, owner ? '소장 혜택 · 바로 받기' : '광고 보고 바로 받기', async () => {
      if (busy) return; busy = true; ab.setEnabled(false);
      const a = await bm.rewardedAd('driver');
      busy = false;
      if (!a.ok) { ab.setEnabled(a.reason !== 'limit'); if (a.reason === 'limit') toast(this, '오늘 광고는 여기까지예요 · 코인으로도 데려올 수 있어요', '#FFE8A8'); return; }
      adUse('driver'); track('driver_ad', { driver: id, via: a.via || 'ad' });
      const d = load(); d.drivers[id] = true; d.driver = id; save();
      audio.play('sfx_honk_2', { volume: 0.7 }); audio.play('sfx_gold', { volume: 0.6 });
      pop.close(); toast(this, `${info.name} 합류! 바로 함께 달려요`, '#FFE14D');
    }, { key: 'btn_pink', w: 640, h: 140, size: 44, icon: owner ? 'ic_trophy' : 'ic_ad', iconSize: 0.62 });
    c.add(ab);
    const d = load(), can = d.coins >= info.cost;
    const cb = button(this, 0, 390, `코인 ${fmt(info.cost)}으로 데려오기`, () => { if (M.buyDriver(id)) { audio.play('sfx_honk_2', { volume: 0.6 }); pop.close(); } else toast(this, '코인이 부족해요'); }, { key: 'btn_purple', w: 560, h: 110, size: 36, icon: 'item_coin' });
    cb.setEnabled(can);
    c.add(cb);
    window.__driverPop = pop;
    pop.once('destroy', () => { if (this.scene.isActive()) this.build(); });
  }

  helpPopup() {
    const pop = popup(this, '게임 방법', 1500, { depth: 2000 });
    const rows = [
      ['car_player_c', '칼치기', '앞차에 바짝 붙었다가 옆으로 휙!\n가까울수록 GOOD → GREAT → PERFECT'],
      ['ico_fever', '스트레스 차차차 피버', '칼치기를 4초 안에 계속 이어 7글자를 채우면\n6초 무적! 부딪히거나 끊기면 처음부터'],
      ['boss_truck', '보스 심술 트럭', '체크포인트 3개마다 등장 · 빨간 차로를 피해요\n칼치기 = 별 1발 · PERFECT = 2발'],
      ['item_fuel', '연료 · 점프', '연료가 바닥나면 끝 · 연료통과 체크포인트로 충전\n위로 밀면 점프 · 차를 밟으면 점프샷'],
    ];
    rows.forEach(([key, t1, t2], i) => {
      const y = -500 + i * 300;
      pop.content.add(this.add.rectangle(0, y, 840, 270, 0xFFFFFF, 0.08).setStrokeStyle(3, 0xFFFFFF, 0.25));
      if (key === 'ico_fever') pop.content.add(txt(this, -300, y, '스트\n레스', 46, '#FF6FB5', { stroke: '#22105A', thick: 10 }));
      else pop.content.add(fit(this.add.image(-300, y, key), key === 'boss_truck' ? 220 : 180).setAngle(key === 'car_player_c' ? -15 : 0));
      pop.content.add(txt(this, -170, y - 60, t1, 44, '#FFE14D', { ox: 0, stroke: '#22105A', thick: 8 }));
      pop.content.add(txt(this, -170, y + 30, t2, 30, '#FFFFFF', { ox: 0, stroke: '#22105A', thick: 6 }));
    });
    pop.content.add(button(this, 0, 650, '연습 다시 하기', () => { const d = load(); d.tips.practice = 0; save(); pop.close(); this.start(); }, { key: 'btn_purple', w: 460, h: 120, size: 40 }));
  }

  // 스킨 창: 기본 · 오로라 펄(소장자 전용, 무료) · 네온 나이트(🪙 골드 · 한 번 사면 계속)
  skinPopup() {
    const pop = popup(this, '자동차 스킨', 1260, { depth: 2000, onClose: () => { if (this.scene.isActive()) this.build(); } });
    const draw = () => pop.redraw(c => {
      const d = load(), car = M.CAR_INFO[d.car].key, cur = activeSkin();
      c.add(txt(this, 0, -470, '겉모습만 바뀌어요 · 모든 차에 어울려요\n네온 나이트는 원어데이 골드로 한 번 사면 계속', 30, '#E8F0FF'));
      const rows = [['', '기본', '원래 색 그대로'], ...SKIN_ORDER.map(id => [id, SKINS[id].name, SKINS[id].desc])];
      rows.forEach(([id, name, desc], i) => {
        const y = -300 + i * 300, on = (cur || '') === id;
        c.add(this.add.rectangle(0, y, 860, 270, on ? 0xFFE14D : 0xFFFFFF, on ? 0.2 : 0.08).setStrokeStyle(4, on ? 0xFFE14D : 0xFFFFFF, on ? 1 : 0.3));
        if (id) c.add(this.add.image(-280, y, 'glow').setTint(SKINS[id].glow).setBlendMode('ADD').setScale(2.6, 1.8).setAlpha(0.6));
        c.add(fit(this.add.image(-280, y, id ? skinKey(this, car, id) : car), 230).setAngle(-12));
        c.add(txt(this, -120, y - 70, name, 44, '#FFFFFF', { ox: 0, stroke: '#22105A', thick: 8 }));
        c.add(txt(this, -120, y - 18, desc, 28, '#C8D4F0', { ox: 0, stroke: '#22105A', thick: 6 }));
        const open = !id || skinOpen(id), bx = 210, byy = y + 70;
        if (on) c.add(txt(this, bx, byy, '사용 중', 36, '#FFE14D', { stroke: '#22105A', thick: 8 }));
        else if (open) c.add(button(this, bx, byy, '사용하기', () => { wear(id || null); audio.play('sfx_item', { volume: 0.6 }); draw(); }, { key: 'btn_gold', w: 300, h: 90, size: 34 }));
        else if (SKINS[id].how === 'owner') {
          const ob = button(this, bx, byy, '소장자 전용', () => toast(this, '게임을 소장하면 무료로 열려요', '#FFE8A8'), { key: 'btn_purple', w: 300, h: 90, size: 32 });
          c.add(ob);
        } else {
          const gb = button(this, bx, byy, `🪙 ${bm.price('skin')} 골드`, async () => {
            if (gb.disabled) return; gb.setEnabled(false);
            const r = await buySkin();
            if (r.ok) { audio.play('sfx_gold', { volume: 0.7 }); toast(this, `${SKINS.neon.name} 장착!`, '#FFE14D'); draw(); return; }
            gb.setEnabled(true);
            const msg = { short: '골드가 조금 모자라요', login: '로그인하면 살 수 있어요', limit: '지금은 살 수 없어요' }[r.reason];
            if (msg) toast(this, msg, '#FFE8A8');
          }, { key: 'btn_gold', w: 300, h: 90, size: 36 });
          if (!bm.price('skin')) gb.setEnabled(false);
          c.add(gb);
        }
      });
    });
    draw();
    window.__skinPop = pop;
  }

  // 설정: 효과음 · 배경음 (달리는 중 '잠시 멈춤'에서도 똑같이 바꿀 수 있음)
  settingsPopup() {
    const pop = popup(this, '설정', 760, { depth: 2000 });
    pop.content.add(txt(this, 0, -190, '달리는 중에도 「잠시 멈춤」에서 바꿀 수 있어요', 30, '#E8F0FF', { stroke: '#22105A', thick: 6 }));
    pop.content.add(soundToggles(this, 0, 10, { size: 170, gap: 340 }));
    pop.content.add(txt(this, 0, 290, `스트레스 차차차 v${VERSION}`, 28, '#B8C2E0', { stroke: '#22105A', thick: 5 }));
    window.__setPop = pop;
  }

  start() {
    audio.stopMusic();
    audio.play('sfx_honk_4', { volume: 0.7 });
    this.cameras.main.fadeOut(300, 20, 26, 50);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Play'));
  }
}
