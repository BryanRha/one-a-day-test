// 결과: 도달 웨이브 · 처치 · 보스 · 최고 눈 · 받은 수정 · 새 해금
import { W, H } from '../config.js?v=6022a83e70';
import { T, C, fmt, panel, btn, iconBtn, rewardBlock, toast } from '../pui.js?v=6022a83e70';
import { audio } from '../audio.js?v=6022a83e70';
import { load } from '../save.js?v=6022a83e70';
import * as M from '../meta.js?v=6022a83e70';
import * as BM from '../bmflow.js?v=6022a83e70';
import { RUNES } from '../core/sim.js?v=6022a83e70';
import { rankScore } from '../core/daily.js?v=6022a83e70';

export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }
  create(r) {
    this.rkCard = this.rkTitle = this.rkSub = null;   /* 씬 재사용: 앞 판의 순위 카드를 들고 있지 않게 (11-28) */
    BM.refreshHello();   /* 다음 판 전에 가격 다시 확인 (v0.10.1) */
    this.busy = false; this.leaving = false; this.x2 = null;
    const bg = this.add.image(W / 2, H / 2, M.bgKey()); bg.setScale(Math.max(W / bg.width, H / bg.height));
    this.add.rectangle(W / 2, H / 2, W, H, 0x05061A, 0.6);
    const top = 260 + Math.max(0, (H - 1920) / 3);
    const A = M.ARCADE[r.mode];
    T(this, W / 2, top, r.newBest ? 'NEW RECORD' : A ? A.en : r.mode === 'daily' ? 'DAILY CHALLENGE' : 'EXPEDITION OVER', 32, r.newBest ? C.gold : C.sub, { w: 900, ls: 8 });
    if (A) T(this, W / 2, top + 44, A.name, 30, C.text, { w: 900 });
    T(this, W / 2, top + (A ? 150 : 130), r.mode === 'rush' ? `BOSS ${r.bossKills}` : `WAVE ${r.wave}`, 150, C.text, { w: 900, ls: 2 });
    if (r.newBest) { audio.play('sfx_wave', { volume: 0.8 }); this.time.delayedCall(200, () => this.cameras.main.flash(260, 255, 230, 200)); }
    const cy = top + 470;
    this.add.existing(panel(this, W / 2, cy, 900, 380));
    [['처치한 적', fmt(r.kills)], ['보스 처치', `${r.bossKills}`], ['최고 주사위', `${r.maxPips}눈${r.maxPips >= 7 ? ' · 각성' : ''}`], ['얻은 수정', `◆ ${r.crystals}`], ['명성 (미션 보상)', `+${r.fame || 0}`]].forEach(([k, v], i) => {
      const y = cy - 150 + i * 74; T(this, 150, y, k, 36, C.sub, { ox: 0, w: 800 }); const t = T(this, W - 150, y, v, 42, i === 3 ? '#8FE3FF' : i === 4 ? C.gold : C.text, { ox: 1, w: 900 }); if (i === 3) this.cryT = t;
    });
    if (r.keys) {   // 웨이브 이정표 → 제단 열쇠 + 수정
      const uy = cy + 300; T(this, W / 2, uy - 30, `웨이브 ${(r.msWaves || []).join(' · ') || ''} 이정표 달성 · 열쇠 +${r.keys}${r.msCrystals ? ` · ◆+${r.msCrystals}` : ''}`, 36, C.gold, { w: 900 });
      btn(this, W / 2, uy + 60, 420, 100, '룬 제단에서 뽑기', () => this.go('Altar'), { style: 'indigo', icon: 'i_star', size: 32 });
      audio.play('sfx_awaken', { volume: 0.7 });
    } else if (r.mode === 'run') {   // 다음 이정표 미리보기 (QA 18)
      const nm = M.nextMilestone();
      /* 홈 카드와 같은 형식 (QA 20): '보상' 꼬리표 + 한 줄에 한 항목 */
      if (nm) this.rwNext = rewardBlock(this, 250, cy + 236, [M.milestoneLine(nm), `지금 최고 웨이브 ${nm.best} · 처음 도달하면 받아요`], { size: 28, gap: 44 });
    }
    const rkY = r.rank ? (r.mode === 'run' ? cy + 520 : cy + 310) : 0;   /* 메인 원정은 위에 이정표 안내 · 제단 단추가 있어 그 아래로 (11-28) */
    if (r.rank) this.rankCard(r, rkY);
    if (r.items) T(this, W / 2, cy - 222, `아이템 ${r.items}번 사용한 판`, 22, C.dim, { w: 800 });
    // 광고 보고 수정 2배 (원어데이 안 · 하루 3번 · 소장자는 바로) — 판을 살리는 게 아니라 받은 보상만 한 번 더
    const add = Math.min(BM.AD.x2Cap, r.crystals || 0);
    const showX2 = add > 0 && BM.oadOn() && BM.x2Left() && (BM.owned() || BM.adReady()) && !r.bot;
    /* 단추 줄 자리: 순위 카드(높이 190)가 있으면 맨 위 단추(2배 단추 윗변 by-225 · 없으면 다시 입장 윗변 by-70)가 카드 아랫변 + 36 밑에서 시작 (QA 33 · 12-03 — 예전엔 2배 단추가 카드 아래 60px 를 덮음) */
    let by = cy + 700;
    if (r.rank) by = Math.max(by, rkY + 95 + 36 + (showX2 ? 225 : 70));
    by = Math.min(H - 150, by);
    if (showX2) {
      const own = BM.owned();
      this.x2 = btn(this, W / 2, by - 170, 700, 110, own ? `소장 혜택 · 수정 2배  ◆+${add}` : `광고 보고 수정 2배  ◆+${add}`, async () => {
        if (this.busy) return; this.busy = true; const run = this.runId, res = await BM.doubleReward(r.crystals); if (run !== this.runId) return; this.busy = false;
        if (!res.ok) { const m = BM.failMsg(res); if (m) toast(this, m, C.sub, by - 320); return; }
        this.x2.destroy(); this.cryT.setText(`◆ ${r.crystals + res.add}`); this.tweens.add({ targets: this.cryT, scale: 1.3, duration: 160, yoyo: true });
        audio.play('sfx_awaken', { volume: 0.7 }); toast(this, `수정 +${res.add}`, '#8FE3FF', by - 320);
      }, { style: 'green', icon: own ? 'i_crown' : 'i_film', size: 32 });
      T(this, W / 2, by - 98, `오늘 ${BM.x2Left()}번 남음`, 22, C.dim, { w: 800 });
    }
    btn(this, W / 2 + 90, by, 560, 140, A ? '아케이드로' : '다시 입장', () => A ? this.go('Arcade') : this.go('Play', { mode: r.mode }), { style: 'gold', icon: 'i_retry', size: 44 });
    iconBtn(this, W / 2 - 300, by - 4, 'i_home', () => this.go('Home'), 130);
    this.cameras.main.fadeIn(300, 5, 6, 26);
    window.__result = r;
  }
  /* 공통 랭킹 한 줄 (오늘의 도전 · 원어데이 안): 왼쪽 = 이번 주 순위 글(SDK bm.rank.line) · 오른쪽 = '순위 보기'(원어데이 순위표 시트)
     답이 오기 전엔 '기록을 올리는 중' · 밖/실패(standalone · off)면 카드를 거둠 · 로그인 안 함이면 그 안내만 */
  rankCard(r, y) {
    const c = this.add.container(W / 2, y), x0 = -410;
    c.add(panel(this, 0, 0, 900, 190, { tone: 'gold' }));
    const pts = rankScore(r);
    c.add(T(this, x0, -56, `이번 주 순위 · ${r.mode === 'run' ? '원정' : '도전'} 점수 ${fmt(pts)}`, 26, C.dim, { ox: 0, w: 700, fit: 560 }));
    const title = T(this, x0, 0, '기록을 올리는 중…', 40, C.gold, { ox: 0, w: 900, fit: 560 });
    const sub = T(this, x0, 52, `웨이브 ${r.wave} · 처치 ${fmt(r.kills)} — 같은 웨이브면 더 많이 잡은 쪽이 위`, 26, C.sub, { ox: 0, w: 700, fit: 560 });
    c.add([title, sub]);
    const b = btn(this, 300, 0, 240, 104, '순위 보기', () => BM.rankOpen(r.rankBoard), { style: 'indigo', icon: 'i_crown', size: 28 });
    c.add(b);
    this.rkCard = c; this.rkTitle = title; this.rkSub = sub;
    const run = this.runId;
    Promise.resolve(r.rank).then(res => {
      if (run !== this.runId || !c.scene) return;
      window.__rank = res;
      const ln = BM.rankLine(res);
      if (!ln) { c.destroy(); this.rkCard = null; return; }
      title.setText(ln.title);
      if (ln.sub) sub.setText(ln.sub);
      if (res && res.ok && res.newBest) this.tweens.add({ targets: title, alpha: 0.35, duration: 160, yoyo: true, repeat: 1 });
      if (res && !res.ok && res.reason === 'login') b.setVisible(false);
    });
  }
  // 넘어갈 때 판 끝 전면 광고를 한 번 물어봄 (앱이 그룹 · 간격 · 소장 · 첫날을 보고 정함 · 실패 순간엔 안 부름)
  async go(k, data) { if (this.leaving) return; this.leaving = true; await BM.afterRound(); this.cameras.main.fadeOut(220, 5, 6, 26); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(k, data)); }
}
