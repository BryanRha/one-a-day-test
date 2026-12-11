// 이야기 (Choices 식): 배경 · 인물 상반신(표정) · 이름표 말풍선 · 한 글자씩 · 선택지 → 다음 단계(hunt/evidence/toon)
import { W, H } from '../config.js?v=43084f34e1';
import { T, C, btn, iconBtn } from '../ui.js?v=43084f34e1';
import { audio } from '../audio.js?v=43084f34e1';
import { goPrev } from '../nav.js?v=43084f34e1';
import { load, save } from '../save.js?v=43084f34e1';
import { EPISODES, epNo, hero, palOf, seasonOf } from '../episodes.js?v=43084f34e1';
import { advance } from '../replay.js?v=43084f34e1';
import { SPECIAL, spShown, spOwned, tasteLeft, spPrice, spUnlock, addCard } from '../special.js?v=43084f34e1';
import { failText } from '../bm.js?v=43084f34e1';
import { toast } from '../ui.js?v=43084f34e1';

export class StoryScene extends Phaser.Scene {
  constructor() { super('Story'); }
  create(data) {
    this.ep = EPISODES.find(e => e.id === data.id);
    if (data.part === 'hunt') return this.scene.start('Hunt', { id: this.ep.id });
    // part 'special': 추억 앨범에서 보너스 장면만 다시 보기 (진행 단계는 건드리지 않음)
    this.part = data.part; this.lines = this.part === 'special' ? [...SPECIAL[this.ep.id].lines, { spDone: true }] : [...this.ep[this.part]]; this.i = -1; this.typing = null; this.busy = false; this.going = false;
    if (this.part !== 'special') advance(this.ep.id, this.part);
    this.P = palOf(seasonOf(this.ep));   // 시즌 색 (시즌 3: 앰버 이름표 · 앰버 테두리)
    this.bg = this.add.image(W / 2, H / 2, 'bg_flower'); this.fitBg();
    this.shade = this.add.rectangle(W / 2, H / 2, W, H, 0x1A0814, 0.12);
    this.face = this.add.image(W / 2, H - 470, 'c_seoyun_smile').setOrigin(0.5, 1).setAlpha(0);
    // 말풍선
    const by = H - 470; this.box = this.add.container(0, 0);
    const g = this.add.graphics(); g.fillStyle(0xFFFFFF, 0.97).fillRoundedRect(40, by, W - 80, 360, 36).lineStyle(4, this.P.line, 1).strokeRoundedRect(40, by, W - 80, 360, 36);
    this.tag = this.add.graphics(); this.who = T(this, 100, by, '', 34, '#FFFFFF', { ox: 0, w: 900 });
    this.line = T(this, 90, by + 60, '', 38, C.ink, { ox: 0, oy: 0, w: 700, wrap: W - 180, lh: 16, align: 'left' });
    this.more = T(this, W - 100, by + 315, '▼', 26, '#E8628A', { w: 900 }); this.tweens.add({ targets: this.more, y: this.more.y + 8, duration: 500, yoyo: true, repeat: -1 });
    this.box.add([g, this.tag, this.who, this.line, this.more]);
    this.choiceL = this.add.container(0, 0);
    iconBtn(this, 72, 76, 'back', () => goPrev(this), 88, { dark: true });
    T(this, W / 2, 76, `${epNo(this.ep)}화 · ${this.ep.title}`, 28, '#FFFFFF', { w: 800, shadow: true });
    this.input.on('pointerup', p => { if (p.y > 140) this.tap(); });
    this.cameras.main.fadeIn(300, 30, 10, 26); window.__story = this;
    this.next();
  }
  fitBg() { this.bg.setScale(Math.max(W / this.bg.width, H / this.bg.height)); }
  tap() { if (this.busy) return; if (this.typing) { this.typing.remove(); this.typing = null; this.line.setText(this.cur.t); this.more.setVisible(true); return; } this.next(); }
  next() {
    if (this.going) return; this.i++; const L = this.cur = this.lines[this.i]; if (!L) return;
    if (L.go) return this.go(L.go);
    if (L.spEnd) { if (addCard(this.ep.id)) this.time.delayedCall(200, () => toast(this, `추억 카드 「${SPECIAL[this.ep.id].card}」 · 추억 앨범에 넣었어요`, H * 0.3)); return this.next(); }
    if (L.spDone) { this.going = true; return goPrev(this); }
    if (L.bg && this.bg.texture.key !== L.bg) { const nb = this.add.image(W / 2, H / 2, L.bg).setAlpha(0).setDepth(-1); nb.setScale(Math.max(W / nb.width, H / nb.height)); this.tweens.add({ targets: nb, alpha: 1, duration: 500, onComplete: () => { this.bg.destroy(); this.bg = nb; nb.setDepth(0); } }); }
    if (L.sfx === 'buzz') { audio.play('sfx_hint', { volume: 0.6 }); audio.buzz([60, 40, 60]); this.cameras.main.shake(200, 0.004); }
    if (L.choice) return this.choice(L.choice);
    if (L.objection) return this.objection(L.objection);
    if (L.headline) return this.headline(L.headline);
    // 인물
    if (L.face && this.face.texture.key !== L.face) { this.face.setTexture(L.face); this.face.setScale(720 / this.face.height); this.face.setAlpha(0).setY(H - 450); this.tweens.add({ targets: this.face, alpha: 1, y: H - 470, duration: 260 }); }
    else if (L.face && this.face.alpha < 1) { this.face.setScale(720 / this.face.height); this.tweens.add({ targets: this.face, alpha: 1, duration: 260 }); }
    const by = H - 470, nameW = 50 + L.who.length * 38; this.tag.clear().fillStyle(this.P.tag, 1).fillRoundedRect(70, by - 36, nameW, 72, 36); this.who.setText(L.who).setY(by);
    this.type(L.t);
  }
  type(full) {
    this.more.setVisible(false); let n = 0; this.line.setText(''); this.typing?.remove();
    this.typing = this.time.addEvent({ delay: 30, repeat: full.length - 1, callback: () => { n++; this.line.setText(full.slice(0, n)); if (n >= full.length) { this.typing = null; this.more.setVisible(true); } } });
  }
  // 선택지 2개 (Choices 식): 고른 쪽 대답 한 줄 → 계속
  choice(list) {
    this.busy = true; this.box.setAlpha(0.35); const d = load();
    list.forEach((c, k) => {
      const b = btn(this, W / 2, H * 0.42 + k * 170, 860, 140, c.t, () => {
        d.choices[this.ep.id] = c.tag; save(); this.choiceL.removeAll(true); this.box.setAlpha(1); this.busy = false;
        this.cur = { t: c.r }; this.tag.clear().fillStyle(this.P.tag, 1).fillRoundedRect(70, H - 506, 50 + 2 * 38, 72, 36); this.who.setText(hero(this.ep).n); this.type(c.r);
      }, { style: k ? 'cream' : 'rose', size: 36 });
      b.setAlpha(0).y += 30; this.tweens.add({ targets: b, alpha: 1, y: b.y - 30, duration: 260, delay: k * 120 }); this.choiceL.add(b);
    });
    if (spShown(this.ep)) this.specialBtn(list.length);
  }
  // 셋째 버튼 「💗 특별 선택지 · 🪙30」: 무료 선택지는 늘 위에 · 광고로는 안 엶 · 첫 1회 맛보기 무료
  specialBtn(k) {
    const sp = SPECIAL[this.ep.id], own = spOwned(this.ep), tag = own ? '열림' : tasteLeft() ? '첫 1회 무료' : `🪙${spPrice(this.ep)}`;
    let busy = false;
    const b = btn(this, W / 2, H * 0.42 + k * 170 + 10, 860, 150, `💗 특별 선택지 · ${tag}\n${sp.t}`, async () => {
      if (busy) return; busy = true; const r = await spUnlock(this.ep); busy = false;
      if (!r.ok) { const m = failText(r); if (m) toast(this, m, H * 0.3); return; }
      if (r.via === 'taste') toast(this, '첫 특별 선택지는 선물이에요', H * 0.3);
      const d = load(); d.choices[this.ep.id] = 'special'; save();
      this.choiceL.removeAll(true); this.box.setAlpha(1); this.busy = false;
      this.lines.splice(this.i + 1, 0, ...sp.lines, { spEnd: true }); this.next();
    }, { style: 'gold', size: 30 });
    b.label.setLineSpacing(6);
    b.setAlpha(0).y += 30; this.tweens.add({ targets: b, alpha: 1, y: b.y - 30, duration: 260, delay: k * 120 }); this.choiceL.add(b);
  }
  // 이의 있음 (법정): 증거 셋 중 하나 · 틀리면 부드럽게 다시 · 맞히면 화면이 번쩍
  objection(o) {
    this.busy = true; this.box.setAlpha(0.35); this.choiceL.removeAll(true);
    const q = T(this, W / 2, H * 0.3, o.q, 36, '#FFFFFF', { w: 900, wrap: W - 140, shadow: true }); this.choiceL.add(q);
    o.opts.forEach((op, k) => {
      const b = btn(this, W / 2, H * 0.42 + k * 160, 880, 130, op.t, () => {
        const nm = hero(this.ep).n; this.tag.clear().fillStyle(this.P.tag, 1).fillRoundedRect(70, H - 506, 50 + nm.length * 38, 72, 36); this.who.setText(nm); this.box.setAlpha(1);
        if (!op.ok) { audio.play('sfx_miss', { volume: 0.5 }); this.cameras.main.shake(180, 0.006); this.cur = { t: op.r }; this.type(op.r); b.setAlpha(0.35).disableInteractive(); this.box.setAlpha(0.6); return; }
        this.choiceL.removeAll(true); this.busy = false; audio.play('sfx_clear', { volume: 0.8 }); this.cameras.main.flash(300, 255, 255, 255); this.cameras.main.shake(300, 0.01);
        const big = T(this, W / 2, H * 0.32, '이의 있음!', 110, '#FFE27A', { w: 900, shadow: true }).setDepth(80).setScale(0.3); this.tweens.add({ targets: big, scale: 1, duration: 300, ease: 'Back.easeOut', hold: 900, yoyo: false, onComplete: () => this.tweens.add({ targets: big, alpha: 0, delay: 700, duration: 400, onComplete: () => big.destroy() }) });
        this.cur = { t: op.r }; this.type(op.r);
      }, { style: 'cream', size: 30 });
      b.setAlpha(0).y += 30; this.tweens.add({ targets: b, alpha: 1, y: b.y - 30, duration: 260, delay: k * 120 }); this.choiceL.add(b);
    });
  }
  /* 마감 1면 (시즌 3 고유 장치 · 시즌 2 '이의 있음'과 같은 틀): 증거를 다 본 뒤 내일 자 1면 제목을 고름
     정답은 늘 '지금 확인된 사실만 담은 제목' · 틀려도 실패 없음 — 빨간 색연필로 긋고 하나의 혼잣말로 까닭 → 다시 고름
     맞히면 윤전기 소리 + 신문 1면이 찍혀 나오고 「1면 확정!」 · 맞힌 제목은 서재 그 화 카드에 '이 화의 1면'으로 남음 (save d.hl) */
  headline(o) {
    this.busy = true; this.box.setAlpha(0.35); this.choiceL.removeAll(true);
    const nm = hero(this.ep).n, speak = t => { this.tag.clear().fillStyle(this.P.tag, 1).fillRoundedRect(70, H - 506, 50 + nm.length * 38, 72, 36); this.who.setText(nm); this.cur = { t }; this.type(t); };
    const badge = this.add.graphics(); badge.fillStyle(0xC8312B, 1).fillRoundedRect(W / 2 - 150, H * 0.22 - 30, 300, 60, 30); this.choiceL.add(badge);
    this.choiceL.add(T(this, W / 2, H * 0.22, '✎ 마감 1면', 30, '#FFFFFF', { w: 900 }));
    this.choiceL.add(T(this, W / 2, H * 0.29, o.q, 36, '#FFFFFF', { w: 900, wrap: W - 140, shadow: true }));
    o.opts.forEach((op, k) => {
      const b = btn(this, W / 2, H * 0.4 + k * 176, 900, 150, op.t, () => {
        if (b.__off) return; this.box.setAlpha(1);
        if (!op.ok) {   // 부드럽게: 흔들지 않고 빨간 줄 한 번 · 그 보기만 흐리게
          b.__off = true; b.disableInteractive(); audio.play('sfx_miss', { volume: 0.35 }); b.setAlpha(0.45);
          const ln = this.add.graphics().lineStyle(6, 0xC8312B, 0.9); ln.lineBetween(-400, 6, 400, -6); ln.scaleX = 0; b.add(ln); this.tweens.add({ targets: ln, scaleX: 1, duration: 220 });
          speak(op.r); this.box.setAlpha(0.6); return;
        }
        this.choiceL.removeAll(true); this.press(op.t, () => { const d = load(); d.hl ||= {}; d.hl[this.ep.id] = op.t; save(); this.busy = false; speak(op.r); });
      }, { style: 'news', size: 28 });
      b.label.setWordWrapWidth(820, true).setAlign('center').setLineSpacing(4);
      b.setAlpha(0).y += 30; this.tweens.add({ targets: b, alpha: 1, y: b.y - 30, duration: 260, delay: k * 120 }); this.choiceL.add(b);
    });
  }
  // 윤전기 연출: 신문 1면이 위에서 찍혀 내려오고 「1면 확정!」 도장 → 잠깐 뒤 걷힘
  press(title, done) {
    audio.play('sfx_press', { volume: 0.8 }); audio.buzz([30, 40, 30, 40, 60]);
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x0E0C0A, 0).setDepth(70); this.tweens.add({ targets: dim, fillAlpha: 0.55, duration: 200 });
    const pg = this.add.container(W / 2, H * 0.36).setDepth(80), g = this.add.graphics(), pw = 860, ph = 640;
    g.fillStyle(0x000000, 0.3).fillRect(-pw / 2 + 10, -ph / 2 + 14, pw, ph).fillStyle(0xF4ECDA, 1).fillRect(-pw / 2, -ph / 2, pw, ph);
    g.fillStyle(0x1E1C1A, 1).fillRect(-pw / 2 + 40, -ph / 2 + 112, pw - 80, 4).fillRect(-pw / 2 + 40, -ph / 2 + 124, pw - 80, 2);
    for (let i = 0; i < 9; i++) { const yy = -ph / 2 + 380 + i * 26, half = i % 3 === 2; g.fillStyle(0x8A8070, 0.55).fillRect(-pw / 2 + 40, yy, half ? 300 : 370, 8).fillRect(30, yy, half ? 250 : 360, 8); }
    pg.add(g);
    pg.add(T(this, 0, -ph / 2 + 64, '한결일보', 64, '#1E1C1A', { w: 900, ls: 8 }));
    pg.add(T(this, 0, -ph / 2 + 240, title, 44, '#1E1C1A', { w: 900, wrap: pw - 110, lh: 10 }));
    const stamp = T(this, 210, ph / 2 - 70, '1면 확정!', 64, '#C8312B', { w: 900 }).setAngle(-8); pg.add(stamp);
    pg.setScale(1.5).setAlpha(0).setAngle(-4);
    this.tweens.add({ targets: pg, scale: 1, alpha: 1, angle: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => {
      this.cameras.main.shake(160, 0.004); stamp.setScale(2.2).setAlpha(0); this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
      this.time.delayedCall(1700, () => this.tweens.add({ targets: [pg, dim], alpha: 0, duration: 380, onComplete: () => { pg.destroy(); dim.destroy(); done(); } }));
    } });
  }
  go(k) {
    this.going = true; const d = load(), map = { hunt: 'Hunt', evidence: 'Evidence', toon: 'Toon' };
    advance(this.ep.id, k);
    this.cameras.main.fadeOut(250, 30, 10, 26); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(map[k], { id: this.ep.id }));
  }
  onBack() { return goPrev(this); }
}
