// 작전 결과: 승패 · 별 · 전과 · 경험치 · 계급 · 새 지휘관
import { W, H } from '../config.js?v=6ad6d0bc53';
import { T, C, fmt, panel, btn, iconBtn, toast } from '../pui.js?v=6ad6d0bc53';
import { audio } from '../audio.js?v=6ad6d0bc53';
import { load } from '../save.js?v=6ad6d0bc53';
import * as M from '../meta.js?v=6ad6d0bc53';
import { COS } from '../core/data.js?v=6ad6d0bc53';
import { MAPS } from '../core/maps.js?v=6ad6d0bc53';
import { insignia } from './Home.js?v=6ad6d0bc53';
import { rankOn } from '../rank.js?v=6ad6d0bc53';
import { rankPopup, postScore } from '../rankui.js?v=6ad6d0bc53';
import { bm } from '../oad_bm.js?v=6ad6d0bc53';
import { supplyShow, supplyLeft, takeSupply, owned, between, track, autoShow } from '../bmwar.js?v=6ad6d0bc53';
import { SUPPORT } from '../core/support.js?v=6ad6d0bc53';

const PRAISE = ['완벽한 작전!', '훌륭한 지휘였어요!', '전선이 무너졌어요, 대승!', '역시 명지휘관!'];
export class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }
  create(r) {
    this.leaving = false; this.supplyC = null; this.supplyNote = null;   // 화면 객체를 다시 쓰므로 판마다 초기화
    this.add.rectangle(W / 2, H / 2, W, H, 0x262A14);
    if (r.mode === 'versus') return this.versus(r);
    if (r.mode === 'war' && r.week) return this.weekRoom(r);
    if (r.mode === 'war') return this.warRoom(r);
    const win = r.win, top = 230 + Math.max(0, (H - 1920) / 4), map = MAPS.find(m => m.id === r.mapId);
    if (win) { const ry = this.add.image(W / 2, top + 120, 'rays').setTint(0xFFD45A).setAlpha(0.35).setScale(2.2).setBlendMode('ADD'); this.tweens.add({ targets: ry, angle: 360, duration: 20000, repeat: -1 }); }
    T(this, W / 2, top, win ? 'VICTORY' : 'DEFEAT', 30, win ? C.gold : C.red, { w: 900, ls: 10 });
    T(this, W / 2, top + 110, win ? '작전 성공' : r.why === 'time' ? '작전 기한 종료' : '작전 실패', 110, C.text, { w: 900, stroke: '#2B2416', thick: 10 });
    const autoTip = !win && autoShow(r.mode, r.mapId);   /* 같은 작전 2번 넘게 막힘 → 출격 준비에서 자동 작전 (v0.12) */
    T(this, W / 2, top + 200, win ? (r.auto ? '자동 작전 성공 · 다음 작전이 열렸어요' : r.stars === 3 ? PRAISE[0] : PRAISE[1 + (r.day % 3)]) : autoTip ? '끝까지 잘 버텼어요 · 막히면 자동 작전도 있어요' : '전력을 정비하고 다시 도전해요', 32, win ? C.green : autoTip ? C.gold : C.sub, { w: 900 });
    if (win && r.auto && r.mode === 'campaign') T(this, W / 2, top + 250, '별 ★★ 는 직접 지휘로 더 받을 수 있어요', 24, C.sub, { w: 800 });
    // 별
    if (r.mode === 'campaign') for (let i = 0; i < 3; i++) {
      const on = i < r.stars, sx = W / 2 + (i - 1) * 140, st = T(this, sx, top + 320, '★', 120, on ? C.gold : '#4A4A30', { w: 900, shadow: on });
      if (on) { st.setScale(0); this.tweens.add({ targets: st, scale: 1, delay: 300 + i * 250, duration: 300, ease: 'Back.easeOut', onStart: () => audio.play('sfx_captured', { volume: 0.5, rate: 1 + i * 0.12 }) }); }
    }
    const cy = top + (r.mode === 'campaign' ? 640 : 520);
    this.add.existing(panel(this, W / 2, cy, 920, 400, { tone: 'paper' }));
    const rows = [['작전 일수', `${r.day}일${map ? ` (기준 ${map.par}일)` : ''}`], ['격파한 적', `${r.kills}기`], ['점령한 건물', `${r.captures}곳`], ['잃은 아군', `${r.lost}기`], ['경험치', `+${r.xp}`]];
    rows.forEach(([k, v], i) => { const y = cy - 150 + i * 74; T(this, 120, y, k, 32, '#4A3E1E', { ox: 0, w: 800, shadow: false }); T(this, W - 120, y, v, 36, i === 4 ? '#2F6A18' : '#2B2416', { ox: 1, w: 900, shadow: false }); });
    let y = cy + 260;
    if (r.rankUp) { const rk = M.rank(); insignia(this, W / 2 - 200, y, rk.k, 1.1); T(this, W / 2 - 140, y, `진급! ${r.rankUp}`, 44, C.gold, { ox: 0, w: 900 }); audio.play('sfx_power', { volume: 0.6 }); y += 110; }
    if (r.unlocked) { const im = this.add.image(W / 2 - 220, y + 20, `co_${r.unlocked}`); im.setScale(140 / im.height); T(this, W / 2 - 120, y + 20, `지휘관 ${COS[r.unlocked].name} 합류!`, 40, C.gold, { ox: 0, w: 900 }); y += 160; }
    if (supplyShow(r)) { this.supplyCard(r, y + 170); y += 370; }
    const by = Math.min(H - 130, y + 90);
    const next = win && r.mode === 'campaign' ? M.STAGES[M.STAGES.findIndex(s => s.id === r.mapId) + 1] : null;
    if (rankOn() && r.mode === 'daily') { const board = `daily:${M.dayKey()}`; if (win) postScore(board, -(r.day * 100 + r.lost), { day: r.day, lost: r.lost, co: r.co }); btn(this, W / 2, Math.min(H - 70, by + 150), 420, 96, '특수 작전 순위', () => rankPopup(this, board, '특수 작전 순위', x => `${x.extra.day}일 · 손실 ${x.extra.lost}`), { style: 'blue', size: 30 }); }
    btn(this, W / 2 + 90, by, 560, 140, next ? '다음 작전' : '다시 도전', () => this.go('Brief', { mode: r.mode, mapId: next ? next.id : r.mapId, sheet: autoTip || undefined }, win), { style: 'gold', icon: 'i_play', size: 42 });
    iconBtn(this, W / 2 - 300, by, 'i_home', () => this.go('Home'), 130);
    this.cameras.main.fadeIn(300, 20, 22, 10);
    window.__result = r;
  }
  // 작전 실패 후 '같은 배치로 다시' 보급 보너스 — 노력 먼저 인정 → 희망 한 줄 → [광고 보고 받기] (골드 가격이 서버에 있으면 같은 크기로 옆에)
  supplyCard(r, cy) {
    const sp = SUPPORT.supply, c = this.add.container(0, 0); this.supplyC = c;
    /* v0.13 시트 #10: 마지막 줄(20px)이 카드 아래 테두리에 걸쳐 잘려 보였음 → 카드를 키우고(280 → 340) 네 줄을 같은 간격 · 가운데 맞춤 · 마지막 줄 28px */
    c.add(this.add.existing(panel(this, W / 2, cy, 920, 340, { tone: 'gold' })));
    c.add(T(this, W / 2, cy - 118, r.kills ? `${r.day}일 동안 버티며 적 ${r.kills}기 격파!` : `${r.day}일 동안 끝까지 버텼어요!`, 36, C.gold, { w: 900 }));
    c.add(T(this, W / 2, cy - 64, `${sp.name}(${sp.desc})을 받고 같은 배치로 다시 출격할까요?`, 28, C.text, { w: 800, wrap: 840 }));
    const left = supplyLeft(), adOk = left > 0 && bm.info.ads && bm.info.ads.reward !== false, gold = bm.price('supply');
    const again = () => { track('supply_take', { m: r.mapId, mode: r.mode }); this.go('Play', { mode: r.mode, mapId: r.mapId, custom: r.custom || null, level: r.level, co: r.co, enemyCo: r.mode === 'free' ? undefined : r.enemyCo, tag: r.tag || null, enemyTag: r.enemyTag, limit: r.limit, support: 'supply' }); };
    const bw = gold ? 420 : 600, xs = gold ? [W / 2 - 220, W / 2 + 220] : [W / 2];
    if (adOk) {
      const b = btn(this, xs[0], cy + 30, bw, 110, owned() ? '소장 혜택 · 바로 받기' : '광고 보고 받기', async () => {
        b.setEnabled(false); const res = await takeSupply();
        if (res.ok) return again();
        b.setEnabled(true);
        if (res.reason === 'limit') { b.setEnabled(false); toast(this, '오늘 보급 보너스는 다 받았어요', C.sub); }
      }, { style: 'gold', icon: owned() ? null : 'i_film', size: 30 }); c.add(b);
    } else c.add(T(this, xs[0], cy + 30, '오늘 보급 보너스는 다 받았어요', 28, C.sub, { w: 800 }));
    if (gold) {   /* 서버 가격표에 'supply' 가 생기면 같은 크기로 (지금은 광고만) */
      const g = btn(this, xs[1], cy + 30, bw, 110, `🪙${gold} 받기`, async () => {
        g.setEnabled(false); const res = await bm.spend('supply');
        if (res.ok) return again();
        g.setEnabled(true); const msg = { short: '골드가 조금 모자라요', login: '로그인하면 쓸 수 있어요', limit: '오늘은 더 받을 수 없어요' }[res.reason]; if (msg) toast(this, msg, C.sub);
      }, { style: 'olive', size: 30, ls: 0 }); c.add(g);
    }
    c.add(this.supplyNote = T(this, W / 2, cy + 124, '지원 부대는 이번 한 판만 · 별 · 기록은 그대로', 28, C.text, { w: 800 }));
  }
  // 2인 대전 결과: 승자 지휘관 · 전과
  versus(r) {
    const top = 260 + Math.max(0, (H - 1920) / 4), win = r.winner, col = win === 1 ? C.blue : C.red;
    const ry = this.add.image(W / 2, top + 260, 'rays').setTint(win === 1 ? 0x7FB2FF : 0xFF7A60).setAlpha(0.35).setScale(2.2).setBlendMode('ADD'); this.tweens.add({ targets: ry, angle: 360, duration: 20000, repeat: -1 });
    T(this, W / 2, top, 'VICTORY', 30, col, { w: 900, ls: 10 });
    T(this, W / 2, top + 90, `${win === 1 ? '파랑' : '빨강'} 승리!`, 100, C.text, { w: 900, stroke: '#2B2416', thick: 10 });
    const face = this.add.image(W / 2, top + 380, `co_${r.cos[win]}`); face.setScale(320 / face.height);
    T(this, W / 2, top + 560, `${COS[r.cos[win]].name} 지휘관 · ${r.day}일 만에 ${r.why === 'hq' ? '본부 점령' : r.why === 'surrender' ? '상대 항복' : r.why === 'time' ? '기한 판정' : '적 전멸'}`, 30, C.gold, { w: 900 });
    this.add.existing(panel(this, W / 2, top + 760, 900, 220, { tone: 'paper' }));
    [1, 2].forEach((p, i) => { const y = top + 710 + i * 90; T(this, 120, y, p === 1 ? '파랑' : '빨강', 34, p === 1 ? '#1E4C94' : '#8E2414', { ox: 0, w: 900, shadow: false }); T(this, W - 120, y, `격파 ${r.kills[p]} · 손실 ${r.lost[p]}`, 32, '#2B2416', { ox: 1, w: 900, shadow: false }); });
    const by = Math.min(H - 130, top + 990);
    btn(this, W / 2 + 90, by, 560, 140, '다시 대전', () => this.go('Brief', { mode: 'free', versus: true, mapId: r.mapId, custom: r.custom }), { style: 'gold', icon: 'i_play', size: 42 });
    iconBtn(this, W / 2 - 300, by, 'i_home', () => this.go('Home'), 130);
    this.cameras.main.fadeIn(300, 20, 22, 10);
    window.__result = r;
  }
  // 주간 작전 결과 (공통 랭킹 'war:week'): 점수 · 세 칸 · 이번 주 순위 한 줄 · [다시 도전] [순위 보기]
  weekRoom(r) {
    const top = 200 + Math.max(0, (H - 1920) / 4), m = M.WAR.find(x => x.id === r.mapId), w = r.week && r.win ? M.weekScore(r, m.par) : null;
    const live = r.week.key === M.weekKey(), inApp = bm.info.ok;
    T(this, W / 2, top, 'WEEKLY OPERATION', 30, C.gold, { w: 900, ls: 8 });
    T(this, W / 2, top + 100, r.win ? `${m.name} 돌파!` : '작전 실패', 84, C.text, { w: 900, stroke: '#2B2416', thick: 10 });
    T(this, W / 2, top + 180, `이번 주 작전 · ${COS[r.co].name} 지휘관 · ${r.day}일`, 28, C.sub, { w: 800 });
    let y = top + 250;
    if (w) {
      const prev = (r.weekRes && r.weekRes.prev) || 0, best = !prev || w.total > prev;
      if (best) { const ry = this.add.image(W / 2, y + 110, 'rays').setTint(0xFFD45A).setAlpha(0.3).setScale(1.8).setBlendMode('ADD'); this.tweens.add({ targets: ry, angle: 360, duration: 20000, repeat: -1 }); }
      const num = T(this, W / 2, y + 110, '0', 150, C.gold, { w: 900, stroke: '#2B2416', thick: 12 }), cnt = { v: 0 };
      this.tweens.add({ targets: cnt, v: w.total, duration: 1100, delay: 250, ease: 'Cubic.easeOut', onUpdate: () => num.setText(fmt(cnt.v)), onComplete: () => { num.setText(fmt(w.total)); audio.play(best ? 'sfx_rank' : 'sfx_power', { volume: 0.7 }); this.tweens.add({ targets: num, scale: 1.08, duration: 140, yoyo: true }); } });
      T(this, W / 2, y + 220, best ? (prev ? `이번 주 최고 기록 갱신! (전 ${fmt(prev)})` : '이번 주 첫 기록!') : `이번 주 최고 ${fmt(prev)}점`, 30, best ? C.green : C.sub, { w: 900 });
      y += 290;
      this.add.existing(panel(this, W / 2, y + 160, 920, 340, { tone: 'paper' }));
      [['속도', w.speed, `${r.day}일 (기준 ${m.par}일)`], ['전력', w.power, `격파 ${r.kills}기`], ['기술', w.tech, `잃은 유닛 ${r.lost}기`]].forEach(([k, v, sub], i) => {
        const yy = y + 60 + i * 100, g = this.add.graphics(), over = v > 1000;
        T(this, 110, yy, k, 34, '#2B2416', { ox: 0, w: 900, shadow: false }); T(this, 110, yy + 38, sub, 22, '#6B5A2A', { ox: 0, w: 800, shadow: false });
        const bar = { k: 0 }; this.tweens.add({ targets: bar, k: Math.min(1, v / 1000), duration: 600, delay: 300 + i * 300, onUpdate: () => g.clear().fillStyle(0x000000, 0.15).fillRoundedRect(300, yy - 14, 460, 28, 14).fillStyle(over || v >= 900 ? 0xE8B020 : 0x6FAE3A, 1).fillRoundedRect(300, yy - 14, Math.max(28, 460 * bar.k), 28, 14) });
        T(this, W - 110, yy, over ? `${fmt(v)}+` : fmt(v), 38, over ? '#9A6A10' : '#2B2416', { ox: 1, w: 900, shadow: false });
      });
      y += 360;
    } else {
      T(this, W / 2, y + 30, '이겨야 점수가 남아요', 34, C.text, { w: 900 });
      T(this, W / 2, y + 84, '적은 늘 같은 수를 둬요 · 지난 판에서 막힌 길을 다르게 풀어 봐요', 26, C.sub, { w: 800, wrap: 860 });
      y += 160;
    }
    // 이번 주 순위 한 줄 (원어데이 안 · 이긴 판만 올림 — 결제 · 이어하기도 그대로, 이 판엔 도움 아이템이 없음)
    this.add.existing(panel(this, W / 2, y + 70, 920, 150, { tone: 'gold' }));
    const lt = T(this, W / 2, y + 44, '', 34, C.gold, { w: 900 }), ls = T(this, W / 2, y + 96, '', 24, C.text, { w: 800 });
    const say = (a, b = '') => { if (!lt.active) return; lt.setText(a); ls.setText(b); };
    if (!live) say('지난주 작전은 마감됐어요', '이번 주 작전은 전쟁실 맨 위에서');
    else if (!inApp) say('원어데이 앱에서 하면 이번 주 순위에 올라요', '기록은 이 폰에 남아요');
    else if (!w) { say('이번 주 순위', '불러오는 중…'); bm.rank.mine(M.WEEK_BOARD).then(x => { const me = x && x.ok && x.me; say(me ? (me.rank ? `이번 주 ${me.rank}위` : me.tier ? `상위 ${me.tier}% 안` : '이번 주 순위') : '이번 주 순위', me ? `내 최고 ${fmt(me.score)}점` : '이기면 첫 기록이 올라가요'); }).catch(() => say('이번 주 순위', '')); }
    else {
      say('이번 주 순위에 올리는 중…');
      const meta = { map: m.id, co: r.co, day: r.day, lost: r.lost, kills: r.kills, built: r.built, speed: w.speed, power: w.power, tech: w.tech, v: 1 };
      bm.rank.submit(M.WEEK_BOARD, w.total, { run: r.week.run || undefined, meta, assisted: false }).then(res => {
        window.__weekRes = res; track('week_submit', { m: m.id, s: w.total, ok: res && res.ok ? 1 : 0, why: res && res.reason });
        const ln = bm.rank.line(res);
        if (ln) return say(ln.title, ln.sub);
        say('지금은 순위에 올리지 못했어요', { offline: '연결되면 원어데이가 다시 보내요', fast: '조금 뒤 다시 이겨서 올려 주세요', limit: '한 시간에 올릴 수 있는 횟수를 넘었어요' }[res && res.reason] || '기록은 이 폰에 남아요');
      }).catch(() => say('지금은 순위에 올리지 못했어요', '기록은 이 폰에 남아요'));
    }
    y += 170;
    const by = Math.min(H - 260, y + 110);
    btn(this, W / 2 + 90, by, 560, 140, '다시 도전', () => this.go('Brief', { mode: 'war', mapId: r.mapId, week: true }), { style: 'gold', icon: 'i_play', size: 42 });
    iconBtn(this, W / 2 - 300, by, 'i_home', () => this.go('Home'), 130);
    if (inApp && live) btn(this, W / 2, by + 150, 420, 96, '순위 보기', () => bm.rank.open(M.WEEK_BOARD), { style: 'blue', size: 30 });
    this.cameras.main.fadeIn(300, 20, 22, 10);
    window.__result = r;
  }
  // 전쟁실 결과: 속도 · 전력 · 기술 막대 + 등급
  warRoom(r) {
    const top = 220 + Math.max(0, (H - 1920) / 4), m = M.WAR.find(x => x.id === r.mapId), w = r.war;
    T(this, W / 2, top, 'WAR ROOM', 30, C.gold, { w: 900, ls: 10 });
    T(this, W / 2, top + 100, r.win ? `${m.name} 돌파!` : '작전 실패', 84, C.text, { w: 900, stroke: '#2B2416', thick: 10 });
    if (!r.win) T(this, W / 2, top + 190, '이겨야 점수가 남아요 · 전력을 정비해 다시 도전', 30, C.sub, { w: 900 });
    let y = top + 260;
    if (w) {
      const RC = { S: '#FFD45A', A: '#9BE07A', B: '#8EC2FF', C: '#D8C8A0', D: '#B0A890' };
      const rk = T(this, W / 2, y + 120, w.rank, 220, RC[w.rank], { w: 900, stroke: '#2B2416', thick: 14 }); rk.setScale(0); this.tweens.add({ targets: rk, scale: 1, duration: 420, delay: 1500, ease: 'Back.easeOut', onStart: () => audio.play(w.rank === 'S' || w.rank === 'A' ? 'sfx_rank' : 'sfx_power', { volume: 0.7 }) });
      y += 300;
      this.add.existing(panel(this, W / 2, y + 170, 920, 400, { tone: 'paper' }));
      [['속도', w.speed, `${r.day}일 (기준 ${m.par}일)`], ['전력', w.power, `격파 ${r.kills}기`], ['기술', w.tech, `잃은 유닛 ${r.lost}기`]].forEach(([k, v, sub], i) => {
        const yy = y + 50 + i * 100, g = this.add.graphics();
        T(this, 110, yy, k, 34, '#2B2416', { ox: 0, w: 900, shadow: false }); T(this, 110, yy + 38, sub, 22, '#6B5A2A', { ox: 0, w: 800, shadow: false });
        g.fillStyle(0x000000, 0.15).fillRoundedRect(300, yy - 14, 480, 28, 14);
        const bar = { k: 0 }; this.tweens.add({ targets: bar, k: v / 100, duration: 600, delay: 300 + i * 350, onUpdate: () => g.clear().fillStyle(0x000000, 0.15).fillRoundedRect(300, yy - 14, 480, 28, 14).fillStyle(v >= 90 ? 0xE8B020 : 0x6FAE3A, 1).fillRoundedRect(300, yy - 14, Math.max(28, 480 * bar.k), 28, 14) });
        T(this, W - 110, yy, `${v}`, 40, '#2B2416', { ox: 1, w: 900, shadow: false });
      });
      T(this, W / 2, y + 340, `합계 ${w.total} / 300${r.warPrev && r.warPrev.total >= w.total ? ` · 최고 ${r.warPrev.total} (${r.warPrev.rank})` : ' · 새 최고 기록!'}`, 32, r.warPrev && r.warPrev.total >= w.total ? '#4A3E1E' : '#2F6A18', { w: 900, shadow: false });
      y += 400;
    }
    const by = Math.min(H - 290, y + 120);
    btn(this, W / 2 + 90, by, 560, 140, '다시 도전', () => this.go('Brief', { mode: 'war', mapId: r.mapId }), { style: 'gold', icon: 'i_play', size: 42 });
    if (rankOn()) { const board = `war:${r.mapId}`, see = () => rankPopup(this, board, `${m.name} 순위`, x => `${x.score}점 ${x.extra && x.extra.rank ? x.extra.rank : ''}`); btn(this, W / 2, by + 150, 420, 96, '순위표 보기', see, { style: 'blue', size: 30 }); if (w) postScore(board, w.total, { rank: w.rank, day: r.day, co: r.co }); }
    iconBtn(this, W / 2 - 300, by, 'i_home', () => this.go('Home'), 130);
    this.cameras.main.fadeIn(300, 20, 22, 10);
    window.__result = r;
  }
  async go(k, data, ad) {
    if (this.leaving) return; this.leaving = true;
    if (ad) await between();   // 전면 광고는 작전 사이(이긴 결과 → 다음 작전)에서만
    this.cameras.main.fadeOut(220, 20, 22, 10); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(k, data)); }
}
