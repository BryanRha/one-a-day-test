// 결과: 거리·점수(최고 기록) · 주운 재화 · 입양 진행 · 미션 진행 → 다시 날기 / 로비
import { W, H } from '../config.js?v=0.99.162';
import { txt, fmt, fit, button, iconButton, toast } from '../ui.js?v=0.99.162';
import { audio } from '../audio.js?v=0.99.162';
import { load } from '../save.js?v=0.99.162';
import { wind } from '../fx.js?v=0.99.162';
import { applyRun, CAT_INFO, missions, ranking, grant, adLeft, adUse, nextGoal } from '../meta.js?v=0.99.162';
import { GRADES } from '../core/run.js?v=0.99.162';
import { bm } from '../oad_bm.js?v=0.99.162';
import { outfitKey } from '../outfit.js?v=0.99.162';
import { hofShown, hofPopup, submitRun } from '../hof.js?v=0.99.162';

export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }
  init(r) { this.r = r; }
  create() {
    const r = this.r;
    const before = load().best;
    const out = applyRun(r);
    const d = load();
    const bg = this.add.image(W / 2, H, 'title_art').setOrigin(0.5, 1);
    bg.setScale(Math.max(W / bg.width, H / bg.height));
    this.add.rectangle(W / 2, H / 2, W, H, 0x0A0618, 0.45);
    this.cameras.main.fadeIn(300, 10, 6, 30);
    audio.play(out.newBest ? 'sfx_record' : 'sfx_result', { volume: 0.8 });
    this.time.delayedCall(2600, () => audio.music('bgm_lobby', this));

    const top = Math.max(120, H / 2 - 860);
    this.add.nineslice(W / 2, top + 640, 'panel', null, 960, 1180, 100, 100, 100, 100);
    this.add.image(W / 2, top + 60, 'ribbon').setDisplaySize(940, 200);
    /* 칭찬 먼저: 신기록 > 보스 격파 > 멋진 비행 */
    txt(this, W / 2, top + 52, out.newBest ? '최고 기록!' : r.bosses ? '보스 격파!' : '멋진 비행!', 70, '#FFFFFF', { stroke: '#22105A', thick: 12 });
    if (r.revived && r.afterRevive > 0) this.time.delayedCall(900, () => toast(this, out.newBest ? `역전! 이어하기로 신기록!` : `이어하기로 ${fmt(r.afterRevive)}m 더 날았어요!`, '#FFE14D', top + 470));
    if (out.newBest) {
      for (let i = 0; i < 24; i++) {
        const s = this.add.image(W / 2, top + 260, 'star_on').setScale(0.5);
        const a = Math.random() * Math.PI * 2, dist = 300 + Math.random() * 300;
        this.tweens.add({ targets: s, x: W / 2 + Math.cos(a) * dist, y: top + 260 + Math.sin(a) * dist, alpha: 0, angle: 360, duration: 1200, delay: 300, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
      }
    }
    // 마녀 초상화 + 점수
    const pt = fit(this.add.image(W / 2 - 300, top + 300, outfitKey(this, `witch_${r.witch}_portrait`)), 330); wind(pt, 1, 0.012);
    txt(this, W / 2 + 120, top + 190, '점수', 40, '#B8A6F0');
    const sc = txt(this, W / 2 + 120, top + 265, '0', 96, '#FFE14D');
    this.tweens.addCounter({ from: 0, to: r.score, duration: 900, ease: 'Cubic.easeOut', onUpdate: tw => sc.setText(fmt(tw.getValue())) });
    txt(this, W / 2 + 120, top + 360, `${fmt(r.dist)}m · 최고 ${fmt(Math.max(before, r.score))}`, 40, '#FFFFFF');
    // 순위 (주간)
    const rk = ranking(); const me = rk.findIndex(x => x.me) + 1;
    txt(this, W / 2 + 120, top + 420, `주간 순위 ${me}위`, 38, '#9AE8FF');

    // 주운 것
    const items = [['cur_coin', r.coins], ['cur_gem', r.gems], ['cur_treat', r.treats], ['cur_crystal', r.crystals]];
    const vals = items.map(([k, v], i) => {
      const x = W / 2 - 330 + i * 220, y = top + 560;
      this.add.rectangle(x, y, 190, 150, 0x120830, 0.7).setStrokeStyle(3, 0x8A6AD8);
      this.add.image(x, y - 22, k).setDisplaySize(80, 80);
      return txt(this, x, y + 46, `+${fmt(v)}`, 40, '#FFFFFF');
    });
    // 점수 내역 [원작: 점수 = 거리 + 사냥 + 보스] · 보스 등급 · 한 줄 전멸 · ×5
    const bk = r.sc || { dist: r.dist, hunt: 0, boss: 0, bonus: 0 };
    txt(this, W / 2, top + 668, `거리 ${fmt(bk.dist)} · 사냥 ${fmt(bk.hunt)} · 보스 ${fmt(bk.boss)}${bk.bonus ? ` · 전멸 ${fmt(bk.bonus)}` : ''}`, 34, '#D8CCFF');
    const ranks = (r.ranks || []).slice(-6);
    txt(this, W / 2, top + 724, `몬스터 ${fmt(r.kills)}${r.allKills ? ` · 한 줄 전멸 ${r.allKills}` : ''}${r.close5 ? ` · ×5 ${r.close5}` : ''}${r.bosses ? ` · 마법 구슬 +${r.bosses}` : ''}`, 36, '#FFE8A8');
    if (ranks.length) {
      /* 보스 등급 칩: 잡은 순서대로 (최근 6개) */
      const cw = 112, x0 = W / 2 - (ranks.length - 1) * cw / 2;
      txt(this, x0 - 100, top + 786, '보스', 32, '#B8A6F0', { ox: 1 });
      ranks.forEach((k, i) => {
        const col = { SSS: '#FFF27A', SS: '#FFD95A', S: '#FFB84D', A: '#FF9EC4', B: '#9AE8FF', C: '#D8C2FF', D: '#B8A6F0', X: '#9A8AB8' }[k];
        this.add.rectangle(x0 + i * cw, top + 786, cw - 14, 50, 0x120830, 0.8).setStrokeStyle(3, Phaser.Display.Color.HexStringToColor(col).color);
        const tt = txt(this, x0 + i * cw, top + 786, k === 'X' ? '놓침' : k, k === 'X' ? 30 : 34, col).setScale(0);
        this.tweens.add({ targets: tt, scale: 1, duration: 220, delay: 500 + i * 120, ease: 'Back.easeOut' });
      });
    }
    if (r.finals) this.time.delayedCall(700, () => toast(this, `그림자 여왕 격파 · ${r.finals}번째 밤 완주!`, '#FFE14D', top + 470));
    if (out.gradeGems) this.time.delayedCall(r.finals ? 2400 : 1500, () => toast(this, `처음 만난 몬스터 ${out.gradeGems / 2}종 · 별가루 +${out.gradeGems}`, '#9AE8FF', top + 470));
    // 성장 막대 (다음 강화까지): 이번 판 코인이 다음 강화를 얼마나 채웠는지 — '한 판 더'의 이유
    let y = top + 862;
    const goal = nextGoal();
    if (goal) {
      const have = d.coins, k = Math.min(1, have / goal.cost), ok = have >= goal.cost;
      txt(this, W / 2 - 400, y - 24, `다음 강화 · ${goal.name}`, 34, '#FFFFFF', { ox: 0 });
      txt(this, W / 2 + 400, y - 24, ok ? '강화할 수 있어요!' : `${fmt(have)} / ${fmt(goal.cost)}`, 32, ok ? '#FFE14D' : '#D8CCFF', { ox: 1 });
      this.add.rectangle(W / 2 - 400, y + 22, 800, 30, 0x120830).setOrigin(0, 0.5).setStrokeStyle(3, 0x8A6AD8);
      const before = Math.min(1, Math.max(0, have - r.coins) / goal.cost);
      const bar = this.add.rectangle(W / 2 - 396, y + 22, Math.max(4, 792 * before), 22, 0xFFC93C).setOrigin(0, 0.5);
      this.tweens.add({ targets: bar, width: Math.max(4, 792 * k), duration: 900, delay: 600, ease: 'Cubic.easeOut' });
      if (ok) this.tweens.add({ targets: bar, alpha: 0.55, duration: 500, yoyo: true, repeat: -1, delay: 1500 });
      y += 96;
    }
    // 입양 진행
    const cat = out.pawCat || d.adopt;
    if (cat) {
      const have = d.paws[cat] || 0, need = CAT_INFO[cat].paws;
      wind(fit(this.add.image(W / 2 - 330, y + 10, `cat_${cat}`), 120), 2, 0.025);
      txt(this, W / 2 - 220, y - 20, `${CAT_INFO[cat].name} 입양까지`, 36, '#FFFFFF', { ox: 0 });
      this.add.rectangle(W / 2 - 220, y + 40, 520, 36, 0x120830).setOrigin(0, 0.5).setStrokeStyle(3, 0x8A6AD8);
      const bar = this.add.rectangle(W / 2 - 216, y + 40, 4, 28, 0xFF9EC4).setOrigin(0, 0.5);
      this.tweens.add({ targets: bar, width: 512 * Math.min(1, have / need), duration: 700, delay: 400 });
      txt(this, W / 2 + 330, y + 40, `${have}/${need}`, 34, '#FFFFFF');
      if (r.paws) txt(this, W / 2 + 330, y - 20, `+${r.paws} 🐾`, 34, '#FFE14D');
      if (have >= need) txt(this, W / 2 + 330, y - 20, '입양 가능!', 32, '#FFE14D');
      y += 104;
    }
    // 미션: 칸이 남으면 세 줄 · 모자라면 한 줄 요약 (로비에서 자세히)
    const ms = missions(), room = Math.floor((top + 1060 - y) / 52);
    if (room >= ms.length) ms.forEach((m, i) => {
      const yy = y + 10 + i * 52;
      const prog = Math.min(m.goal, m.prog);
      txt(this, W / 2 - 400, yy, `${m.done ? '✔' : '·'} ${m.text}`, 32, m.done ? '#9AFFB8' : '#D8CCFF', { ox: 0 });
      txt(this, W / 2 + 400, yy, m.kind === 'runDist' ? (m.done ? '완료' : `${fmt(prog)}m`) : `${fmt(prog)}/${fmt(m.goal)}`, 30, '#FFFFFF', { ox: 1 });
    });
    else txt(this, W / 2, y + 10, `오늘의 미션 ${ms.filter(m => m.done).length}/${ms.length} 완료${ms.some(m => m.done && !m.claimed) ? ' · 보상 받으러 가요!' : ''}`, 34, '#9AFFB8');

    this.coins2x(r, vals[0], top + 1125);
    /* 명예의 전당 (원어데이 안): 판 점수를 올리고 버튼 · 이어하기 · 응원 선물 판도 순위에 오름 (assisted 는 기록용) */
    if (hofShown()) {
      iconButton(this, W / 2 + 400, top + 240, 'ico_trophy', () => hofPopup(this), 120, { label: '명예의 전당' });
      submitRun(r.score, !!(r.revived || r.helped)).then(msg => { if (msg && this.sys.isActive()) this.time.delayedCall(r.revived ? 2400 : 1200, () => toast(this, msg, '#FFE14D', top + 470)); });
    }
    const by = Math.min(H - 170, top + 1330);
    button(this, W / 2 + 160, by, '다시 날기', () => this.go('Play'), { key: 'btn_gold', w: 520, h: 160, icon: 'ico_retry' });
    iconButton(this, W / 2 - 300, by, 'ico_home', () => this.go('Lobby'), 160);
    window.__result = r;
  }
  // 원어데이 안에서만: 광고 보고 코인 2배 (하루 3번 · 소장자는 광고 없이) — 원어데이 밖이면 버튼 없음
  coins2x(r, label, y) {
    const info = bm.info;
    if (!info.ok || !(info.owned || (info.ads && info.ads.reward)) || r.coins < 10 || adLeft('coins2x') <= 0) return;
    const btn = button(this, W / 2, y, info.owned ? `소장 혜택 · 코인 2배 (+${fmt(r.coins)})` : `광고 보고 코인 2배 (+${fmt(r.coins)})`, async () => {
      if (btn.disabled) return; btn.setEnabled(false);
      const a = await bm.rewardedAd('coins2x');
      if (!a.ok) { btn.setEnabled(a.reason !== 'limit'); if (a.reason === 'limit') toast(this, '오늘은 여기까지예요'); return; }
      adUse('coins2x'); grant({ coins: r.coins });
      audio.play('sfx_coin'); label.setText(`+${fmt(r.coins * 2)}`).setColor('#FFE14D');
      this.tweens.add({ targets: label, scale: 1.4, yoyo: true, duration: 180 });
      btn.setLabel('코인 2배 받았어요!'); btn.setAlpha(1);
    }, { key: 'btn_gold', w: 700, h: 100, size: 34 });
    window.__coins2x = btn;
  }
  go(scene) {
    this.cameras.main.fadeOut(250, 10, 6, 30);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene));
  }
}
