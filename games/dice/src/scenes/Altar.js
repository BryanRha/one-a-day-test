// 룬 제단 (뽑기): 게임에서 번 수정·열쇠·매일 무료 1회로만 · 확률 공개 · 천장 · 10회 영웅 보장 · 중복은 등급업 카드
import { W, H } from '../config.js?v=6022a83e70';
import { T, C, fmt, btn, iconBtn, popup, toast } from '../pui.js?v=6022a83e70';
import { audio } from '../audio.js?v=6022a83e70';
import { load, save, syncPity } from '../save.js?v=6022a83e70';
import * as BM from '../bmflow.js?v=6022a83e70';
import * as M from '../meta.js?v=6022a83e70';
import { RUNES, RUNE_ORDER, RARITY, RARITY_NAME, RARITY_COLOR } from '../core/sim.js?v=6022a83e70';

const hex = n => '#' + n.toString(16).padStart(6, '0');

export class AltarScene extends Phaser.Scene {
  constructor() { super('Altar'); }
  create(data = {}) {
    this.busy = false; this.leaving = false; this.runId = (this.runId || 0) + 1;   /* 씬 재사용: 지난번 뽑기 연출 중에 나갔으면 busy 가 남아 있음 (main.js 에서도 초기화) · runId 로 옛 광고 · 결제 응답 무시 */
    if (syncPity()) save();   /* 다른 기기에서 쌓은 천장 기록이 더 나중이면 그쪽으로 (save.js) */
    const d = load();
    const bg = this.add.image(W / 2, H / 2, M.bgKey()); bg.setScale(Math.max(W / bg.width, H / bg.height));
    this.add.rectangle(W / 2, H / 2, W, H, 0x05061A, 0.55);
    iconBtn(this, 80, 92, 'i_home', () => this.go('Home'), 96);
    T(this, W / 2, 92, '룬 제단', 44, C.text, { w: 900 });
    this.add.image(W - 230, 92, 'i_star').setDisplaySize(44, 44).setTint(0x8FE3FF);
    this.cry = T(this, W - 198, 92, fmt(d.crystals), 34, '#8FE3FF', { ox: 0, w: 900 });
    T(this, W / 2, 160, `룬 ${M.ownedCount()}/${RUNE_ORDER.length} 수집`, 28, C.sub, { w: 800 });
    // 제단: 겹친 고리가 천천히 돌고 주사위들이 떠다님
    const by = H - 640, cy = Math.max(620, by - 600);
    this.cy = cy;
    const halo = this.add.image(W / 2, cy, 'glow').setTint(0x7A5CFF).setBlendMode('ADD').setScale(7).setAlpha(0.4);
    this.tweens.add({ targets: halo, alpha: 0.22, scale: 7.6, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    [[5.6, 0.4, 40000], [4.3, 0.35, -28000], [3, 0.6, 18000]].forEach(([sc, a, dur]) => { const r = this.add.image(W / 2, cy, 'ring').setTint(0xB59BFF).setBlendMode('ADD').setScale(sc).setAlpha(a); this.tweens.add({ targets: r, angle: dur > 0 ? 360 : -360, duration: Math.abs(dur), repeat: -1 }); });
    const showcase = ['growth', 'mirror', 'shift', 'hammer'];
    this.orb = showcase.map((r, i) => { const c = this.add.container(W / 2, cy); c.add([this.add.image(0, 0, `die_${r}`).setDisplaySize(160, 160), this.add.image(0, 0, `rune_${r}`).setDisplaySize(92, 92)]); c.a = i * Math.PI / 2; return c; });
    this.core = this.add.image(W / 2, cy, 'glow').setTint(0xFFE6A0).setBlendMode("ADD").setScale(2).setAlpha(0.8);
    this.tweens.add({ targets: this.core, scale: 2.4, alpha: 0.5, duration: 900, yoyo: true, repeat: -1 });
    T(this, W / 2, by - 170, `룬 ${RUNE_ORDER.length}종 · 전설 ${RUNE_ORDER.filter(r => RARITY[r] === 3).length}종`, 28, C.gold, { w: 800 });
    this.pityT = T(this, W / 2, by - 122, '', 26, C.sub, { w: 800 });
    // 버튼
    this.bFree = btn(this, W / 2, by, 760, 130, '', () => this.pull(load().legendTix > 0 ? 'legend' : M.freeToday() ? 'free' : 'key'), { style: 'green', size: 40 });
    this.b1 = btn(this, W / 2 - 200, by + 170, 360, 130, `1회  ◆${M.DRAW_COST}`, () => this.pull('one'), { style: 'indigo', size: 38 });
    this.b10 = btn(this, W / 2 + 200, by + 170, 360, 130, `10회  ◆${M.DRAW10_COST}`, () => this.pull('ten'), { style: 'gold', size: 38 });
    T(this, W / 2 + 200, by + 262, '영웅 이상 1개 보장 · 10% 할인', 22, C.gold, { w: 800 });
    /* 아래 줄: 확률 정보 · [광고 보고 열쇠](QA 23 · 원어데이 안에서만) · 오늘의 상점(QA 24 장밋빛) */
    const adOn = BM.oadOn(), sx = adOn ? 345 : 170, sw = adOn ? 250 : 300;
    btn(this, W / 2 - sx, by + 360, sw, 84, '확률 정보', () => this.odds(), { style: 'ghost', size: 26 });
    btn(this, W / 2 + sx, by + 360, sw, 84, '오늘의 상점', () => this.shop(), { style: 'shop', icon: adOn ? null : 'i_bag', size: 26 });
    this.keyAd = null;
    if (adOn) this.makeKeyAd(W / 2, by + 360);
    this.shopDot = null;
    if (M.shopGift()) { const dt = this.add.circle(W / 2 + sx + sw / 2 - 14, by + 330, 13, 0xFF5A7A).setStrokeStyle(3, 0x0B1026); this.tweens.add({ targets: dt, scale: 1.25, duration: 500, yoyo: true, repeat: -1 }); this.shopDot = dt; }
    this.refresh();
    if (data.shop) this.time.delayedCall(260, () => { if (!this.busy) this.shop(); });   /* 홈 · 컬렉션의 '오늘의 상점' 입구 (QA 13) */
    audio.music('bgm_lobby', this);
    this.cameras.main.fadeIn(220, 5, 6, 26);
    window.__altar = this;
  }
  update(t) { if (!this.orb) return; this.orb.forEach((o, i) => { const a = o.a + t / 2600; o.x = W / 2 + Math.cos(a) * 380; o.y = this.cy + Math.sin(a) * 170; o.setScale(0.8 + 0.25 * (Math.sin(a) + 1) / 2); o.setDepth(Math.sin(a) > 0 ? 3 : 1); }); }
  refresh() {
    const d = load(), free = M.freeToday();
    this.cry.setText(fmt(d.crystals));
    this.pityT.setText(`전설 확정까지 ${M.PITY - d.pity}회`);
    if (d.legendTix > 0) this.bFree.setLabel(`전설 확정권 사용 (${d.legendTix}장)`).setEnabled(true).setVisible(true);
    else if (free) this.bFree.setLabel('오늘의 무료 뽑기').setEnabled(true).setVisible(true);
    else if (d.keys > 0) this.bFree.setLabel(`열쇠로 뽑기 (${d.keys}개)`).setEnabled(true).setVisible(true);
    else this.bFree.setLabel('내일 무료 뽑기 · 웨이브 기록으로 열쇠').setEnabled(false).setVisible(true);
    this.b1.setEnabled(d.crystals >= M.DRAW_COST); this.b10.setEnabled(d.crystals >= M.DRAW10_COST);
  }
  pull(how) {
    if (this.busy) return;
    const res = how === 'legend' ? M.drawLegend() : M.draw(how);
    if (!res) return toast(this, BM.oadOn() ? '수정이 부족해요 · 메인 원정 · 미션 · 오늘의 상점에서 모아요' : '수정이 부족해요 · 미션과 메인 원정으로 모아요', C.sub);
    this.busy = true; this.refresh();
    // 제단이 빨려 들어가듯 모였다가 터짐 → 결과
    const best = Math.max(...res.map(o => o.rar));
    audio.play('sfx_power', { volume: 0.6, rate: 0.8 });
    this.tweens.add({ targets: this.core, scale: 4.5, alpha: 1, duration: 520, ease: 'Cubic.easeIn' });
    if (best >= 2) this.core.setTint(RARITY_COLOR[best]);
    this.time.delayedCall(560, () => { this.cameras.main.flash(260, ...(best === 3 ? [255, 210, 120] : [200, 190, 255])); this.core.setTint(0xFFE6A0).setScale(2); this.reveal(res); });
  }
  reveal(res) {
    const L = this.add.container(0, 0).setDepth(500);
    L.add(this.add.rectangle(W / 2, H / 2, W, H, 0x03040E, 1).setInteractive());   /* QA 시트 11-29 #31: 0.95 막 밑으로 제단 글자('룬 100종 · 전설 N종' · '전설 확정까지') · 버튼이 결과 글자 · 버튼과 겹쳐 비쳤음 → 완전히 가림 */
    const n = res.length, per = n === 1 ? 1 : 5, cw = n === 1 ? 380 : 188, chh = n === 1 ? 500 : 270;
    const top = H / 2 - (n === 1 ? 60 : 200);
    L.add(T(this, W / 2, top - (n === 1 ? 340 : 240), n === 1 ? '룬 획득' : '룬 10개 획득', 52, C.text, { w: 900 }));
    res.forEach((o, i) => {
      const x = W / 2 + ((i % per) - (per - 1) / 2) * (cw + 14), y = top + Math.floor(i / per) * (chh + 30);
      const c = this.add.container(x, y).setScale(0, 1); L.add(c);
      const col = RARITY_COLOR[o.rar], g = this.add.graphics();
      g.fillStyle(0x10153A, 0.96).fillRoundedRect(-cw / 2, -chh / 2, cw, chh, 22).lineStyle(o.rar >= 2 ? 5 : 3, col, 1).strokeRoundedRect(-cw / 2, -chh / 2, cw, chh, 22);
      const gl = this.add.image(0, -chh * 0.12, 'glow').setTint(col).setBlendMode('ADD').setScale(n === 1 ? 3.4 : 1.8).setAlpha(o.rar >= 2 ? 0.75 : 0.35);
      const s = n === 1 ? 230 : 120;
      c.add([gl, g, this.add.image(0, -chh * 0.12, `die_${o.r}`).setDisplaySize(s, s), this.add.image(0, -chh * 0.12, `rune_${o.r}`).setDisplaySize(s * 0.58, s * 0.58)]);
      c.add(T(this, 0, chh * 0.24, RUNES[o.r].name, n === 1 ? 52 : 28, C.text, { w: 900 }));
      c.add(T(this, 0, chh * 0.38, o.isNew ? 'NEW' : `카드 +1`, n === 1 ? 30 : 20, o.isNew ? C.gold : C.sub, { w: 900, ls: o.isNew ? 4 : 0 }));
      c.add(T(this, 0, -chh / 2 + 26, RARITY_NAME[o.rar], n === 1 ? 26 : 18, hex(col), { w: 900 }));
      if (o.rar >= 2) this.tweens.add({ targets: gl, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
      this.time.delayedCall(180 + i * 150, () => {
        this.tweens.add({ targets: c, scaleX: 1, duration: 180, ease: 'Back.easeOut' });
        audio.play(o.rar >= 2 ? 'sfx_awaken' : 'sfx_summon', { volume: o.rar >= 2 ? 0.55 : 0.4, rate: 1 + (i % 5) * 0.05 });
        if (o.rar === 3) { this.cameras.main.shake(180, 0.005); const b = this.add.image(x, y, 'ring').setTint(col).setBlendMode('ADD').setScale(0.3).setDepth(501); this.tweens.add({ targets: b, scale: 4, alpha: 0, duration: 600, onComplete: () => b.destroy() }); }
      });
    });
    const done = 180 + n * 150 + 300;
    this.time.delayedCall(done, () => {
      const best = Math.max(...res.map(o => o.rar)), nw = res.filter(o => o.isNew).length;
      const ey = top + (n === 1 ? chh / 2 + 90 : chh * 1.5 + 30 + 90);
      if (best === 3) L.add(T(this, W / 2, ey, '전설 룬!', 56, C.gold, { w: 900, ls: 4 }));
      else if (nw) L.add(T(this, W / 2, ey, `새 룬 ${nw}개!`, 48, C.gold, { w: 900 }));
      const ok = btn(this, nw ? W / 2 - 240 : W / 2, ey + 150, 440, 130, '확인', () => { L.destroy(); this.busy = false; this.refresh(); }, { style: nw ? 'ghost' : 'gold', size: 40 }); L.add(ok);
      if (nw) L.add(btn(this, W / 2 + 240, ey + 150, 440, 130, '덱으로 이동', () => this.go('Deck'), { style: 'gold', icon: 'i_grid', size: 36 }));
    });
  }
  /* QA 23 광고 보고 열쇠: 하루 BM.AD.key 번 · 소장자는 광고 없이 바로(횟수 같음) · 받은 열쇠는 위 '열쇠로 뽑기'에 바로 반영
     눈에 띄게: 하늘빛 버튼 + 은은한 빛 + 남은 횟수 꼬리표. 다 쓰면 '내일 다시'로 꺼짐 */
  makeKeyAd(x, y) {
    const own = BM.owned(), left = BM.keyLeft(), ready = own || BM.adReady();
    const glow = this.add.image(x, y - 4, 'glow').setTint(0x5EE3FF).setBlendMode('ADD').setScale(3.6, 1.3).setAlpha(left && ready ? 0.45 : 0);
    if (left && ready) this.tweens.add({ targets: glow, alpha: 0.15, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const label = !left ? '내일 다시' : !ready ? '오늘 광고 끝' : own ? '소장 혜택 열쇠' : '광고 보고 열쇠';
    const b = btn(this, x, y, 300, 84, label, () => this.takeKey(), { style: 'ad', icon: left && ready ? (own ? 'i_key' : 'i_film') : null, size: 26, ls: 0 });
    b.setEnabled(!!(left && ready));
    const tag = this.add.container(x + 118, y - 44); const tg = this.add.graphics(); tg.fillStyle(0x0B1026, 1).fillRoundedRect(-34, -17, 68, 34, 17).lineStyle(2, 0x5EE3FF, 1).strokeRoundedRect(-34, -17, 68, 34, 17);
    tag.add([tg, T(this, 0, 0, `${left}/${BM.AD.key}`, 20, '#8FE3FF', { w: 900, shadow: false })]);
    this.keyAd = { b, glow, tag };
    window.__keyAd = this.keyAd;
  }
  async takeKey() {
    if (this.busy || !BM.keyLeft()) return;
    this.busy = true; const run = this.runId, r = await BM.keyAd(); if (run !== this.runId) return; this.busy = false;
    if (!r.ok) { const m = BM.failMsg(r); if (m) toast(this, m, C.sub); this.redoKeyAd(); return; }
    audio.play('sfx_awaken', { volume: 0.6 });
    const { b } = this.keyAd, k = this.add.image(b.x, b.y, 'i_key').setDisplaySize(70, 70).setTint(0xFFE08A).setDepth(60);
    this.tweens.add({ targets: k, x: this.bFree.x, y: this.bFree.y, scale: k.scale * 1.4, duration: 520, ease: 'Cubic.easeInOut', onComplete: () => { k.destroy(); this.tweens.add({ targets: this.bFree, scale: 1.06, duration: 110, yoyo: true }); } });
    toast(this, '열쇠 +1 · 지금 바로 뽑아 보세요!', C.gold);
    this.refresh(); this.redoKeyAd();
  }
  redoKeyAd() { if (!this.keyAd) return; const { b, glow, tag } = this.keyAd, x = b.x, y = b.y; this.tweens.killTweensOf(glow); [b, glow, tag].forEach(o => o.destroy()); this.makeKeyAd(x, y); }
  shop() {
    // 원어데이 안: 무료 상자(광고 · 하루 1) · 수정 100(🪙100) 두 줄 더 — 뽑기를 광고 · 골드로 직접 주지는 않음
    const oad = BM.oadOn(), items = M.shop(), extra = oad ? 2 : 0, ph = 1100 + extra * 206;
    const p = popup(this, '오늘의 상점', 900, ph), c = p.content, top = -ph / 2 + 300;
    c.add(T(this, 0, top - 146, '매일 자정에 바뀌어요 · 가진 룬의 등급업 카드', 26, C.sub, { w: 800 }));
    const reopen = () => { p.close(); this.refresh(); if (this.shopDot && !M.shopGift()) this.shopDot.setVisible(false); this.time.delayedCall(160, () => this.shop()); };
    const card = (y, line) => { const g = this.add.graphics(); g.fillStyle(0x141A44, 0.9).fillRoundedRect(-400, y - 90, 800, 180, 28).lineStyle(2, line, 0.6).strokeRoundedRect(-400, y - 90, 800, 180, 28); c.add(g); };
    items.forEach((o, i) => {
      const y = top + i * 206;
      card(y, o.free ? 0x5BE39A : RARITY_COLOR[RARITY[o.r]]);
      if (o.free) { c.add(this.add.image(-300, y, 'i_star').setDisplaySize(80, 80).setTint(0x8FE3FF)); c.add(T(this, -220, y - 22, '오늘의 선물', 36, C.text, { ox: 0, w: 900 })); c.add(T(this, -220, y + 26, '수정 20 무료', 26, C.sub, { ox: 0, w: 800 })); }
      else { c.add(this.add.image(-300, y, `die_${o.r}`).setDisplaySize(120, 120)); c.add(this.add.image(-300, y, `rune_${o.r}`).setDisplaySize(68, 68)); c.add(T(this, -220, y - 22, `${RUNES[o.r].name} 카드 ×${o.qty}`, 36, C.text, { ox: 0, w: 900 })); c.add(T(this, -220, y + 26, `${RARITY_NAME[RARITY[o.r]]} · 등급업 재료`, 26, hex(RARITY_COLOR[RARITY[o.r]]), { ox: 0, w: 800 })); }
      if (o.sold) c.add(T(this, 290, y, '구매 완료', 30, C.dim, { w: 800 }));
      else c.add(btn(this, 290, y, 210, 96, o.free ? '받기' : `◆${o.price}`, () => { const r = M.buy(i); if (!r) return toast(this, '수정이 부족해요', C.sub); audio.play('sfx_power', { volume: 0.6 }); reopen(); toast(this, r.free ? '수정 +20' : `${RUNES[r.r].name} 카드 +${r.qty}`, C.gold); }, { style: o.free ? 'green' : 'indigo', size: 32 }));
    });
    if (!oad) return;
    // 무료 상자 (광고 1회 · 소장자는 바로) — 수정 20 + 가진 룬 카드 1장
    let y = top + items.length * 206;
    card(y, 0x5EE3FF);
    c.add(this.add.image(-300, y, 'i_film').setDisplaySize(80, 80).setTint(0x5EE3FF));
    c.add(T(this, -220, y - 22, '무료 상자', 36, C.text, { ox: 0, w: 900 }));
    c.add(T(this, -220, y + 26, `수정 20 + 룬 카드 1 · 하루 ${BM.AD.box}번`, 26, C.sub, { ox: 0, w: 800 }));
    const own = BM.owned(), boxLeft = BM.boxLeft();
    if (!boxLeft) c.add(T(this, 290, y, '내일 다시', 30, C.dim, { w: 800 }));
    else if (!own && !BM.adReady()) c.add(T(this, 290, y, '오늘 광고 끝', 28, C.dim, { w: 800 }));
    else c.add(btn(this, 290, y, 210, 96, own ? '바로 받기' : '광고 보기', async () => {
      if (this.busy) return; this.busy = true; const run = this.runId, r = await BM.freeBox(); if (run !== this.runId) return; this.busy = false;
      if (!r.ok) { const m = BM.failMsg(r); if (m) toast(this, m, C.sub); return; }
      audio.play('sfx_awaken', { volume: 0.6 }); reopen(); toast(this, `수정 +${r.crystals} · ${RUNES[r.rune].name} 카드 +1`, C.gold);
    }, { style: 'green', size: own ? 28 : 30 }));
    // 수정 100 = 🪙100 (서버 하루 5번 · 무료 길: 메인 원정 · 미션 · 출석 · 보상 길)
    y += 206; card(y, 0xF5C451);
    c.add(this.add.image(-300, y, 'i_star').setDisplaySize(80, 80).setTint(0x8FE3FF));
    c.add(T(this, -220, y - 22, '수정 100', 36, C.text, { ox: 0, w: 900 }));
    c.add(T(this, -220, y + 26, '원어데이 골드로 · 확률 · 천장 그대로', 26, C.sub, { ox: 0, w: 800, fit: 390 }));
    c.add(btn(this, 290, y, 210, 96, `🪙${BM.price('crystal100')}`, async () => {
      if (this.busy) return; this.busy = true; const run = this.runId, r = await BM.buyCrystals(); if (run !== this.runId) return; this.busy = false;
      if (!r.ok) { const m = BM.failMsg(r); if (m) toast(this, m, C.sub); return; }
      audio.play('sfx_power', { volume: 0.6 }); this.refresh(); toast(this, '수정 +100', '#8FE3FF');
    }, { style: 'gold', size: 32, ls: 0 }));
  }
  odds() {
    const p = popup(this, '확률 정보', 900, 1100), c = p.content;
    const d = load();
    [0, 1, 2, 3].forEach(k => { const all = RUNE_ORDER.filter(r => RARITY[r] === k), own = all.filter(r => d.unlocked[r]).length; c.add(T(this, 0, -330 + k * 100, `${RARITY_NAME[k]}  ${Math.round(M.ODDS[k] * 100)}%   ·   ${all.length}종 (보유 ${own})`, 34, hex(RARITY_COLOR[k]), { w: 900 })); });
    c.add(T(this, 0, 220, `· ${M.PITY}회 안에 전설이 반드시 나와요\n· 10회 뽑기는 영웅 이상 1개 보장\n· 같은 등급 안에서는 아직 없는 룬이 더 잘 나와요\n· 이미 가진 룬은 등급업 카드가 돼요\n· ${BM.oadOn() ? '수정은 게임에서 얻고, 원어데이 골드로도 살 수 있어요\n  (골드로 바로 뽑지는 않아요)\n· 광고로 받은 열쇠도 같은 확률 · 같은 천장이에요' : '수정은 게임 안에서만 얻어요 (구매 없음)'}`, 28, C.sub, { w: 700, lh: 14 }));
  }
  go(k) { if (this.leaving) return; this.leaving = true; audio.stopMusic(); this.cameras.main.fadeOut(200, 5, 6, 26); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(k)); }
}
