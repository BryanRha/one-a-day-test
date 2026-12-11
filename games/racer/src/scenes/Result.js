// 결과: 칭찬 → 드라이버 → 점수 카드 → 보상(코인 · 광고 2배) → 다시 달리기 → 차고로 · 명예의 전당
import { W, H } from '../config.js?v=798bf6d9f2';
import { txt, fmt, fit, button } from '../ui.js?v=798bf6d9f2';
import { audio } from '../audio.js?v=798bf6d9f2';
import { load, save } from '../save.js?v=798bf6d9f2';
import { wind } from '../fx.js?v=798bf6d9f2';
import { applyRun } from '../meta.js?v=798bf6d9f2';
import { bm } from '../oad_bm.js?v=798bf6d9f2';
import { canDouble, AD_DAY } from '../core/cont.js?v=798bf6d9f2';
import { adLeft, adUse } from '../bmflow.js?v=798bf6d9f2';
import { hallShown, submitLine, hallPopup } from '../hall.js?v=798bf6d9f2';

export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }
  init(r) { this.r = r; }
  create() {
    const r = this.r, out = applyRun(r), d = load();
    this.cameras.main.fadeIn(300, 20, 26, 50);
    const g = this.add.graphics();
    g.fillGradientStyle(0x2B4C9B, 0x2B4C9B, 0x7CC8FF, 0x7CC8FF, 1).fillRect(0, 0, W, H);
    audio.play(out.newBest ? 'sfx_checkpoint' : 'sfx_end', { volume: 0.7 });
    this.time.delayedCall(2200, () => audio.music('bgm_lobby', this));

    /* QA 11-29 차차차 2 · 7: 위에서 아래로 한 줄 흐름 — 칭찬 → 드라이버 → 점수 카드 → 보상(코인 · 「광고 보고 2배」) → 「다시 달리기」 → 「차고로 · 명예의 전당」
       높이를 먼저 모두 더한 뒤 남는 자리를 칸 사이에 고르게 나눔 (예전: 2배 버튼이 카드 아랫줄에 붙고, '이어 달려' 글이 드라이버 머리에 겹침) */
    const two = canDouble(r.coins, bm.info, AD_DAY.coins2x - adLeft('coins2x')), hall = hallShown();
    const title = out.newBest ? (r.revived ? '역전! 최고 기록!' : '최고 기록!') : r.dist >= 1500 ? '멋진 질주!' : '레이스 결과';
    const sub = r.revived && r.afterRevive > 0 ? `이어 달려 ${fmt(r.afterRevive)}m 더!` : '';
    const CARD = 560, DR = H < 2050 ? 250 : 340;
    const parts = [['title', 96 + (sub ? 58 : 0)], ['driver', DR], ['card', CARD], ['coins', 84 + (two ? 26 + 120 : 0) + (hall ? 76 : 0)], ['retry', 150], ['exit', 110]];
    const sum = parts.reduce((a, [, h]) => a + h, 0), gap = Math.max(26, Math.min(70, (H - 120 - sum) / (parts.length + 1)));
    let y = Math.max(50, (H - sum - gap * (parts.length - 1)) / 2);
    const at = {}; for (const [k, h] of parts) { at[k] = y; y += h + gap; }

    /* 칭찬 먼저 · 이어 달린 판은 '역전' (트로피는 이 게임 아이콘) */
    let ty = at.title + 48;
    const tt = txt(this, W / 2, ty, title, 88, '#FFE14D', { stroke: '#1E2A52', thick: 16 });
    if (out.newBest) { tt.x += 50; this.add.image(tt.x - tt.width / 2 - 56, ty, 'ic_trophy').setDisplaySize(96, 96); }
    if (sub) txt(this, W / 2, ty + 80, sub, 42, '#FFFFFF', { stroke: '#1E2A52', thick: 9 });
    const dr = fit(this.add.image(W / 2, at.driver + DR / 2, `driver_${d.driver}`), DR - 20);
    wind(dr, 1, 0.01);
    this.tweens.add({ targets: dr, y: dr.y - 10, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // 점수 카드
    const c0 = at.card;
    const card = this.add.graphics();
    card.fillStyle(0xFFFFFF, 0.96).fillRoundedRect(60, c0, W - 120, CARD, 36).lineStyle(6, 0x1E2A52).strokeRoundedRect(60, c0, W - 120, CARD, 36);
    txt(this, W / 2, c0 + 52, '점수', 40, '#5A6488', { stroke: '#FFFFFF' });
    const sc = txt(this, W / 2, c0 + 140, '0', 110, '#FF8A1F', { stroke: '#1E2A52', thick: 14 });
    this.tweens.addCounter({ from: 0, to: r.score, duration: 900, ease: 'Cubic.easeOut', onUpdate: tw => sc.setText(fmt(tw.getValue())) });
    const rows = [['달린 거리', `${fmt(r.dist)}m`], ['체크포인트', `${r.cp}개`], ['칼치기 · PERFECT', `${fmt(r.honks)} · ${r.perfects || 0}`], ['최고 콤보 · 피버', `×${r.combo} · ${r.fevers || 0}번`], ['점프샷 · 밀어내기', `${r.jumpshots} · ${r.rams}`]];
    rows.forEach(([k, v], i) => {
      const ry = c0 + 254 + i * 64;
      if (i % 2 === 0) this.add.rectangle(W / 2, ry, W - 200, 58, 0xEEF2FA).setOrigin(0.5);
      txt(this, 130, ry, k, 38, '#1E2A52', { ox: 0, stroke: '#FFFFFF' });
      txt(this, W - 130, ry, v, 40, '#3B5BDB', { ox: 1, stroke: '#FFFFFF' });
    });

    // 보상: 받은 코인 → (원어데이 안 · 하루 3번) 「광고 보고 2배」 큰 단추 → 명예의 전당 한 줄
    let by = at.coins + 42;
    const coinT = txt(this, W / 2 + 40, by, `+${fmt(r.coins)} 코인`, 56, '#FFFFFF', { stroke: '#1E2A52', thick: 10 });
    this.add.image(coinT.x - coinT.width / 2 - 44, by, 'item_coin').setDisplaySize(70, 70);
    by += 42;
    if (two) { by += 26 + 60; this.coins2x(r, coinT, W / 2, by); by += 60; }
    /* 명예의 전당 (원어데이 안 · 로그인한 누구나): 이어하기 · 응원 선물 판도 순위에 오름 (assisted 는 기록용) */
    if (hall) {
      const line = txt(this, W / 2, by + 50, '', 34, '#FFFFFF', { stroke: '#1E2A52', thick: 7 });
      bm.submitScore(r.score, { assisted: !!(r.revived || r.helped) }).then(res => { this.submit = res; const l = submitLine(res); if (l && line.active) line.setText(l.text).setColor(l.color); }).catch(() => {});
    }

    // 다음: 다시 달리기(가장 크게) → 아래 한 줄에 차고로 · 명예의 전당 (같은 크기 · 같은 간격)
    button(this, W / 2, at.retry + 75, '다시 달리기', () => this.go('Play'), { key: 'btn_gold', w: 640, h: 150, size: 54, icon: 'ic_uturn', iconSize: 0.66 });
    const ey = at.exit + 55;
    if (hall) {
      button(this, W / 2 - 165, ey, '차고로', () => this.go('Lobby'), { key: 'btn_purple', w: 310, h: 110, size: 40, icon: 'ic_garage', iconSize: 0.7 });
      button(this, W / 2 + 165, ey, '명예의 전당', () => hallPopup(this), { key: 'btn_purple', w: 310, h: 110, size: 34, icon: 'ic_trophy', iconSize: 0.7 });
    } else button(this, W / 2, ey, '차고로', () => this.go('Lobby'), { key: 'btn_purple', w: 400, h: 110, size: 40, icon: 'ic_garage', iconSize: 0.7 });
    window.__result = r;
  }
  // 결과 코인 2배: 광고 1회 (소장자는 광고 없이 바로 · 횟수는 같음) · 하루 3번 — 골드 상품이 아니라 광고 자리만
  coins2x(r, coinT, x, y) {
    const owner = !!bm.info.owned;
    const btn = button(this, x, y, owner ? '소장 혜택 · 코인 2배' : '광고 보고 코인 2배', async () => {
      if (btn.disabled) return; btn.setEnabled(false);
      const a = await bm.rewardedAd('coins2x');
      if (!a.ok) { if (a.reason !== 'limit') btn.setEnabled(true); else btn.setLabel('오늘은 여기까지'); return; }
      adUse('coins2x');
      const d = load(); d.coins += r.coins; save();
      coinT.setText(`+${fmt(r.coins * 2)} 코인`).setColor('#FFE14D');
      this.tweens.add({ targets: coinT, scale: 1.3, duration: 160, yoyo: true });
      audio.play('sfx_gold', { volume: 0.7 });
      btn.setLabel('2배 받았어요!');
    }, { key: 'btn_pink', w: 640, h: 120, size: 42, icon: owner ? 'ic_trophy' : 'ic_ad', iconSize: 0.62 });
    window.__coins2x = btn;
  }
  go(scene) { this.cameras.main.fadeOut(250, 20, 26, 50); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene)); }
}
