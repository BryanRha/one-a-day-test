// 홈: 계급 · 캠페인 · 오늘의 작전 · 자유 대전 · 지휘관 · 오늘의 미션 · 연속 출석
import { W, H, TITLE, TITLE_EN } from '../config.js?v=6ad6d0bc53';
import { T, C, fmt, panel, btn, iconBtn, popup, toast } from '../pui.js?v=6ad6d0bc53';
import { audio } from '../audio.js?v=6ad6d0bc53';
import { load } from '../save.js?v=6ad6d0bc53';
import * as M from '../meta.js?v=6ad6d0bc53';
import { COS } from '../core/data.js?v=6ad6d0bc53';
import { rankOn } from '../rank.js?v=6ad6d0bc53';
import { rankPopup } from '../rankui.js?v=6ad6d0bc53';
import { bm } from '../oad_bm.js?v=6ad6d0bc53';
import { shopOn } from '../bmwar.js?v=6ad6d0bc53';
import { COLORS, COLOR_ORDER, colorOpen, teamColor, setColor, buyColor, paintKey } from '../color.js?v=6ad6d0bc53';
import { inOAD, exitToOAD } from '../oad.js?v=6ad6d0bc53';
import { KITS, KIT_ORDER, SHOPW, kitCount, adLeft, adOn, adNote, buyKit, coGold, recruit, restoreCos, failMsg, owned } from '../shop.js?v=6ad6d0bc53';
import { modeGuide } from '../guide.js?v=6ad6d0bc53';
import { demoPlay } from '../demo.js?v=6ad6d0bc53';

// 계급장: 이병~병장 갈매기 · 부사관 · 장교 다이아 · 장성 별
export function insignia(scene, x, y, k, s = 1) {
  const g = scene.add.graphics(); g.setPosition(x, y);
  g.fillStyle(0x2B2416, 1).fillRoundedRect(-34 * s, -34 * s, 68 * s, 68 * s, 12 * s).lineStyle(3 * s, 0xFFD45A, 0.9).strokeRoundedRect(-34 * s, -34 * s, 68 * s, 68 * s, 12 * s);
  const col = 0xFFD45A;
  if (k < 4) for (let i = 0; i <= k; i++) { const yy = (-12 + i * 10 - k * 4) * s; g.lineStyle(5 * s, col, 1).beginPath().moveTo(-18 * s, yy + 8 * s).lineTo(0, yy - 4 * s).lineTo(18 * s, yy + 8 * s).strokePath(); }
  else if (k < 7) { const n = k - 3; for (let i = 0; i < n; i++) g.fillStyle(col, 1).fillRect(-18 * s, (-14 + i * 11) * s, 36 * s, 6 * s); }
  else if (k < 13) { const n = ((k - 7) % 3) + 1, flower = k >= 10; for (let i = 0; i < n; i++) { const xx = (i - (n - 1) / 2) * 20 * s; if (flower) g.fillStyle(0xC9D2D8, 1).fillCircle(xx, 0, 8 * s); else g.fillStyle(col, 1).fillTriangle(xx, -10 * s, xx + 8 * s, 0, xx, 10 * s).fillTriangle(xx, -10 * s, xx - 8 * s, 0, xx, 10 * s); } }
  else { const n = k - 12; for (let i = 0; i < n; i++) { const xx = (i - (n - 1) / 2) * 16 * s; star(g, xx, 0, 9 * s, 0xE8EEF2); } }
  return g;
}
function star(g, x, y, r, col) { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr }); } g.fillStyle(col, 1).fillPoints(pts, true); }

export class HomeScene extends Phaser.Scene {
  constructor() { super('Home'); }
  create() {
    restoreCos();   /* 골드로 영입한 지휘관 (계정 items) */
    const d = load(), ci = M.checkIn(), sp = Math.max(0, (H - 1920) / 6); this.mBox = null; this.shopP = null;
    this.add.rectangle(W / 2, H / 2, W, H, 0x262A14);
    // 키 아트 + 아래로 배경색에 스며들게 + 제목
    const k = this.add.image(W / 2, 150, 'key_art').setOrigin(0.5, 0); k.setScale(W / k.width);
    const fade = this.add.graphics(); const kb = 150 + k.displayHeight;
    for (let i = 0; i < 40; i++) fade.fillStyle(0x262A14, i / 40).fillRect(0, kb - 200 + i * 5, W, 5);
    fade.fillStyle(0x262A14, 1).fillRect(0, kb, W, H);
    T(this, W / 2, 262, TITLE, 96, C.text, { w: 900, stroke: '#2B2416', thick: 12 });
    T(this, W / 2, 344, TITLE_EN, 28, C.gold, { w: 900, ls: 12, stroke: '#2B2416', thick: 6 });
    // 원어데이로 (v0.12 · 시트 #3 — 룬 다이스와 같은 방식) · 보급 상점 (시트 #1)
    btn(this, 140, 196, 230, 74, '‹ 원어데이', () => this.toOAD(), { style: 'ghost', size: 28 });
    btn(this, W - 150, 196, 250, 74, '보급 상점', () => this.shopPop(), { style: 'gold', size: 28 });
    // 위: 계급 · 훈장 · 출석
    const r = M.rank();
    this.add.existing(panel(this, W / 2, 84, W - 24, 140, { r: 24 }));
    insignia(this, 80, 84, r.k, 1);
    T(this, 134, 62, r.name, 36, C.gold, { ox: 0, w: 900 });
    const g = this.add.graphics(); g.fillStyle(0x000000, 0.5).fillRoundedRect(134, 94, 260, 16, 8).fillStyle(0xA6E07A, 1).fillRoundedRect(134, 94, Math.max(16, 260 * r.into / r.need), 16, 8);
    T(this, 410, 102, `${r.into}/${r.need}`, 20, C.sub, { ox: 0, w: 800 });
    T(this, W - 330, 62, `훈장 ${d.medals}`, 30, C.gold, { ox: 0, w: 900 });
    T(this, W - 330, 106, `${d.streak.count}일 연속 출석`, 22, C.sub, { ox: 0, w: 800 });
    iconBtn(this, W - 76, 84, 'i_gear', () => this.settings(), 92);
    // 캠페인
    const done = M.STAGES.findIndex(s => !d.stars[s.id]), next = done < 0 ? M.STAGES.length - 1 : done;
    let y = Math.max(610, 150 + k.displayHeight - 40) + sp;
    { const n = Object.keys(COS).length, extra = n > 12 ? 146 : 0; y = Math.max(520, Math.min(y, H - 1085 - extra - 3 * sp)); }   // 짧은 화면: 그림을 덜 보이고 아래 내용이 다 들어가게
    this.add.existing(panel(this, W / 2, y, 1000, 270, { tone: 'paper' }));
    T(this, 76, y - 92, 'OPERATIONS', 22, '#6B5A2A', { ox: 0, w: 900, ls: 6, shadow: false });
    T(this, 76, y - 44, '일반 작전', 52, '#2B2416', { ox: 0, w: 900, shadow: false });
    T(this, 76, y + 22, `다음: ${M.STAGES[next].n}. ${M.STAGES[next].name}`, 28, '#4A3E1E', { ox: 0, w: 800, shadow: false });
    T(this, 76, y + 70, `★ ${M.totalStars()} / ${M.STAGES.length * 3}`, 30, '#9A6A10', { ox: 0, w: 900, shadow: false });
    T(this, 250, y + 72, '이야기 · 별 · 지휘관 합류', 22, '#6B5A2A', { ox: 0, w: 800, shadow: false });
    { const gb = btn(this, 410, y - 96, 170, 58, '모드 안내', () => modeGuide(this, null, null, { demo: () => this.go('Play', demoPlay()) }), { style: 'ghost', size: 22 }); gb.label.setColor('#FFF8E6'); }
    btn(this, W - 230, y - 34, 320, 120, '출격', () => this.go('Brief', { mode: 'campaign' }), { style: 'gold', icon: 'i_play', size: 44 });
    const wr = Object.values(d.war || {}), wS = wr.filter(o => o.rank === 'S').length;
    btn(this, W - 230, y + 80, 320, 78, !M.weekOp().tries ? '전쟁실 · 주간 작전' : wr.length ? `전쟁실 · S ${wS}/${M.WAR.length}` : '전쟁실 · 점수 도전', () => this.go('Brief', { mode: 'war', week: true }), { style: 'olive', size: 26 });   /* 이번 주 작전(공통 랭킹)을 아직 안 했으면 그걸 먼저 알림 */
    // 이어하기 (앱을 나가도 그 턴부터)
    let rs = null; try { rs = JSON.parse(localStorage.getItem('front_tactics_resume') || 'null'); } catch { /* */ }
    if (rs) {
      const mp = M.STAGES.find(x => x.id === rs.mapId) || M.WAR.find(x => x.id === rs.mapId);
      const rb = btn(this, W / 2, y - 175, 720, 96, `이어하기 · ${mp ? mp.name : ''} DAY ${rs.sim.day}`, () => this.go('Play', { mode: rs.mode, mapId: rs.mapId, level: rs.level, co: rs.co, enemyCo: rs.enemyCo, tag: rs.tag, week: rs.week, resume: rs }), { style: 'blue', icon: 'i_play', size: 30 });
      this.tweens.add({ targets: rb, scale: 1.04, duration: 600, yoyo: true, repeat: -1 });
    }
    // 오늘의 작전 · 자유 대전
    y += 300 + sp;
    const op = M.dailyOp(), hw = 488;
    this.add.existing(panel(this, W / 2 - hw / 2 - 6, y, hw, 270, { tone: 'gold' }));
    T(this, 60, y - 96, 'SPECIAL OPERATION', 20, C.gold, { ox: 0, w: 900, ls: 3 });
    T(this, 60, y - 52, '특수 작전', 40, C.text, { ox: 0, w: 900 });
    T(this, 60, y - 4, `매일 새 지도 · ${op.map.name}`, 24, C.sub, { ox: 0, w: 800 });
    btn(this, W / 2 - hw / 2 - 6 - (rankOn() ? 60 : 0), y + 80, hw - 70 - (rankOn() ? 120 : 0), 90, op.best ? `도전 · 최단 ${op.best}일` : '도전', () => this.go('Brief', { mode: 'daily' }), { style: 'gold', size: 30 });
    if (rankOn()) btn(this, W / 2 - 6 - 80, y + 80, 110, 90, '순위', () => rankPopup(this, `daily:${M.dayKey()}`, '특수 작전 순위', x => `${x.extra.day}일 · 손실 ${x.extra.lost}`), { style: 'ghost', size: 24 });
    this.add.existing(panel(this, W / 2 + hw / 2 + 6, y, hw, 270));
    T(this, W / 2 + 36, y - 96, 'SKIRMISH', 20, C.green, { ox: 0, w: 900, ls: 3 });
    T(this, W / 2 + 36, y - 52, '자유 대전', 40, C.text, { ox: 0, w: 900 });
    T(this, W / 2 + 36, y - 4, 'AI 대전 · 둘이서 · 내 지도', 24, C.sub, { ox: 0, w: 800 });
    btn(this, W / 2 + hw / 2 + 6 - 108, y + 80, 200, 90, '시작', () => this.go('Brief', { mode: 'free' }), { style: 'olive', size: 30 });
    btn(this, W / 2 + hw / 2 + 6 + 108, y + 80, 200, 90, '지도 제작', () => this.go('Editor'), { style: 'ghost', size: 26 });
    // 지휘관
    y += 290 + sp;
    this.coY = y; this.sp0 = sp;
    T(this, 50, y - 110, `지휘관 ${Object.keys(COS).filter(k => d.cos[k]).length}/${Object.keys(COS).length}`, 34, C.text, { ox: 0, w: 900 });
    if (shopOn()) {   // 부대 색 (꾸미기) — 원어데이 안에서만
      const cb = btn(this, W - 170, y - 112, 250, 68, '부대 색', () => this.colorPop(), { style: 'ghost', size: 26 });
      cb.add(this.add.circle(-86, -4, 15, COLORS[teamColor()].hex).setStrokeStyle(3, 0xFFFFFF, 0.8)); cb.label.setX(16);
    }
    Object.keys(COS).forEach((k, i) => {
      const n = Object.keys(COS).length, per = n > 12 ? Math.ceil(n / 2) : n, step = Math.min(124, (W - 80) / per), sz = this.coSz(step, n), x = 40 + step / 2 + (i % per) * step, cy = y - 10 + Math.floor(i / per) * (sz + 50), own = d.cos[k];   // 많으면 두 줄
      const fr = this.add.image(x, cy, `co_${k}`); fr.setScale((sz + 30) / fr.height); if (!own) fr.setTint(0x333333);
      const m = this.make.graphics(); m.fillRoundedRect(x - sz / 2, cy - sz / 2, sz, sz, 16); fr.setMask(m.createGeometryMask());
      this.add.graphics().lineStyle(3, own ? COS[k].color : 0x555544, 1).strokeRoundedRect(x - sz / 2, cy - sz / 2, sz, sz, 16);
      T(this, x, cy + sz / 2 + 20, own ? COS[k].name : '잠김', sz < 100 ? 19 : 22, own ? C.text : C.dim, { w: 900 });
      const z = this.add.zone(x, cy, sz, sz).setInteractive({ useHandCursor: true }); z.on('pointerup', () => this.coInfo(k));
    });
    // 미션
    { const n = Object.keys(COS).length; if (n > 12) y += this.coSz(Math.min(124, (W - 80) / Math.ceil(n / 2)), n) + 50; }
    this.my = y + 290 + sp; this.drawMissions();
    audio.music('bgm_lobby', this);
    this.cameras.main.fadeIn(260, 20, 22, 10);
    if (ci) this.time.delayedCall(400, () => toast(this, `${ci.count}일 연속 출석 · 훈장 +${ci.bonus}`, C.gold, 260));
    window.__home = this;
  }
  titleArt(sp) {
    const y = 300 + sp * 0.6;
    ['u_htank_b', 'u_inf_b', 'u_heli_b'].forEach((k, i) => { const im = this.add.image(W / 2 + (i - 1) * 300, y - 20 + (i === 1 ? 20 : 0), k); im.setScale((i === 1 ? 180 : 200) / Math.max(im.width, im.height)); this.tweens.add({ targets: im, y: im.y - 10, duration: 1300 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); });
    T(this, W / 2, y + 120, TITLE, 92, C.text, { w: 900, stroke: '#2B2416', thick: 10 });
    T(this, W / 2, y + 190, TITLE_EN, 28, C.gold, { w: 900, ls: 12 });
  }
  coInfo(k) {
    const d = load(), co = COS[k], own = d.cos[k];
    const p = popup(this, `${co.name} · ${co.title}`, 920, 880);
    const im = this.add.image(-230, -60, `co_${k}`); im.setScale(420 / im.height); if (!own) im.setTint(0x333333); p.content.add(im);
    p.content.add(T(this, 40, -230, '특성', 26, C.gold, { ox: 0, w: 900 }));
    p.content.add(T(this, 40, -190, co.desc, 28, C.text, { ox: 0, w: 800, wrap: 380 }));
    p.content.add(T(this, 40, -100, `필살기 · ${co.power}`, 26, C.gold, { ox: 0, w: 900 }));
    p.content.add(T(this, 40, -64, co.pdesc, 22, C.text, { ox: 0, w: 800, wrap: 380 }));
    p.content.add(T(this, 40, 0, `초필살기 · ${co.superp}`, 26, '#FF8A6A', { ox: 0, w: 900 }));
    p.content.add(T(this, 40, 36, co.sdesc, 22, C.text, { ox: 0, w: 800, wrap: 380 }));
    const st = M.STAGES.find(s => s.unlockCo === k);
    if (!own) {
      p.content.add(T(this, 40, 130, st ? `일반 작전 ${st.n}. ${st.name} 승리로 합류` : '', 26, C.sub, { ox: 0, w: 800, wrap: 380 }));
      // 영입 (v0.12 · 시트 #1): 작전에서도 합류하는 지휘관을 먼저 데려옴 — 훈장 · 원어데이 골드
      p.content.add(T(this, 0, 222, `지금 영입하기 · 보유 훈장 ${d.medals}`, 24, C.gold, { w: 800 }));
      const gold = coGold(k), xs = gold ? [-200, 200] : [0];
      const done = r => { if (r.ok) { audio.play('sfx_captured', { volume: 0.6 }); toast(this, `${co.name} 지휘관 합류!`, C.gold); p.close(); if (this.shopP) this.shopP.close(); this.time.delayedCall(700, () => this.scene.restart()); return true; } const m = failMsg(r); if (m) toast(this, m, C.sub); return false; };
      const b1 = btn(this, xs[0], 320, 360, 110, `훈장 ${SHOPW.coMedal}`, async () => { b1.setEnabled(false); if (!done(await recruit(k, 'medal'))) b1.setEnabled(true); }, { style: d.medals >= SHOPW.coMedal ? 'gold' : 'ghost', size: 32 }); p.content.add(b1);
      if (gold) { const b2 = btn(this, xs[1], 320, 360, 110, `🪙${gold}`, async () => { b2.setEnabled(false); if (!done(await recruit(k, 'gold'))) b2.setEnabled(true); }, { style: 'olive', size: 32, ls: 0 }); p.content.add(b2); }
    }
    else p.content.add(btn(this, 0, 320, 440, 110, d.co === k ? '출전 중' : '이 지휘관으로 출전', () => { d.co = k; import('../save.js?v=6ad6d0bc53').then(m => m.save()); p.close(); this.scene.restart(); }, { style: d.co === k ? 'ghost' : 'gold', size: 32 }));
  }
  /* 원어데이로: 원어데이 안이면 SDK 나가기(oad.js exitToOAD = oad:exit) · 단독 링크면 원어데이 사이트 (테스트 서버에서 열었으면 그 서버 첫 화면) */
  toOAD() {
    if (inOAD) return exitToOAD();
    const h = location.hostname, site = /(^|\.)oneaday\.kr$/.test(h) ? `${location.protocol}//${h}/` : 'https://oneaday.kr/';
    audio.stopMusic(); location.href = site;
  }
  // 보급 상점 (v0.12 · 시트 #1 · #2): 보급품(한 판 소모) 훈장 · 골드 · 광고 / 지휘관 영입 훈장 · 골드
  shopPop() {
    if (this.shopP && this.shopP.active && !this.shopP.closing) return;
    const p = this.shopP = popup(this, '보급 상점', 1000, 1560);
    const draw = () => {
      p.content.removeAll(true);
      const d = load();
      const mg = this.add.graphics(); mg.fillStyle(0x14160A, 0.6).fillRoundedRect(-440, -650, 880, 90, 45); p.content.add(mg);
      p.content.add(T(this, -400, -605, `보유 훈장 ${d.medals}`, 34, C.gold, { ox: 0, w: 900 }));
      p.content.add(T(this, 400, -605, '오늘의 미션 · 출석으로 모여요', 22, C.sub, { ox: 1, w: 800 }));
      p.content.add(T(this, -440, -510, '보급품 · 한 판에 하나씩', 30, C.text, { ox: 0, w: 900 }));
      p.content.add(T(this, 440, -510, '일반 작전 · 자유 대전', 20, C.sub, { ox: 1, w: 800 }));
      KIT_ORDER.forEach((k, i) => {
        const K = KITS[k], y = -370 + i * 270, n = kitCount(k), g = this.add.graphics();
        g.fillStyle(0x14160A, 0.55).fillRoundedRect(-440, y - 115, 880, 230, 28).lineStyle(2, 0x6E7A40, 1).strokeRoundedRect(-440, y - 115, 880, 230, 28); p.content.add(g);
        const im = this.add.image(-350, y - 30, paintKey(this, K.icon)); im.setScale(120 / Math.max(im.width, im.height)); p.content.add(im);
        p.content.add(T(this, -350, y + 62, `보유 ${n}`, 24, n ? C.gold : C.sub, { w: 900 }));
        p.content.add(T(this, -260, y - 70, K.name, 36, C.text, { ox: 0, w: 900 }));
        p.content.add(T(this, -260, y - 26, K.desc, 22, C.sub, { ox: 0, w: 800, wrap: 640 }));
        const opts = [['medal', `훈장 ${K.medal}`, d.medals >= K.medal ? 'gold' : 'ghost']];
        if (bm.price(K.sku)) opts.push(['gold', `🪙${bm.price(K.sku)}`, 'olive']);
        if (adOn()) opts.push(['ad', owned() ? '소장 · 받기' : '광고 받기', 'blue']);
        const bw = opts.length === 3 ? 196 : 260;
        opts.forEach(([via, label, style], j) => {
          const b = btn(this, -260 + bw / 2 + j * (bw + 14), y + 58, bw, 84, label, async () => {
            b.setEnabled(false); const r = await buyKit(k, via);
            if (r.ok) { audio.play('sfx_captured', { volume: 0.6 }); toast(this, `${K.name} +1`, C.gold); draw(); return; }
            b.setEnabled(true); const m = failMsg(r); if (m) toast(this, m, C.sub);
          }, { style, icon: via === 'ad' && !owned() ? 'i_film' : null, size: 26, ls: 0 });
          p.content.add(b);
        });
      });
      { const an = adNote(); p.adNote = an ? an.kind : null; if (an) p.content.add(T(this, 0, 62, an.text, an.kind === 'test' ? 24 : 26, an.kind === 'test' ? '#BFEFFF' : an.kind === 'on' ? C.gold : C.sub, { w: 800, lh: 6, align: 'center' })); }   /* v0.13 시트 #2: 22 → 26px · 버튼이 없을 때도 까닭을 적음 */
      // 지휘관 영입
      p.content.add(T(this, -440, 140, '지휘관 영입', 30, C.text, { ox: 0, w: 900 }));
      p.content.add(T(this, 440, 140, '작전에서도 합류해요 · 먼저 데려오기', 20, C.sub, { ox: 1, w: 800 }));
      const locked = Object.keys(COS).filter(k => !d.cos[k]);
      if (!locked.length) p.content.add(T(this, 0, 300, '모든 지휘관이 합류했어요!', 32, C.gold, { w: 900 }));
      const per = 6, step = 146, sz = 120;
      locked.slice(0, 18).forEach((k, i) => {
        const x = -((Math.min(per, locked.length) - 1) * step) / 2 + (i % per) * step, y = 250 + Math.floor(i / per) * 186;
        const fr = this.add.image(x, y, `co_${k}`), fw = fr.width; fr.setCrop(0, 0, fw, fw * 0.92).setOrigin(0.5, (fw * 0.46) / fr.height).setScale(sz / fw); p.content.add(fr);
        const g = this.add.graphics(); g.lineStyle(3, COS[k].color, 1).strokeRoundedRect(x - sz / 2, y - sz / 2, sz, sz, 16); p.content.add(g);
        p.content.add(T(this, x, y + sz / 2 + 22, COS[k].name, 22, C.text, { w: 900 }));
        const z = this.add.zone(x, y, sz, sz).setInteractive({ useHandCursor: true }); z.on('pointerup', () => this.coInfo(k)); p.content.add(z);
      });
      if (locked.length > 18) p.content.add(T(this, 0, 700, `외 ${locked.length - 18}명 · 홈 지휘관 줄에서도 영입할 수 있어요`, 22, C.sub, { w: 800 }));
    };
    draw();
  }
  // 부대 색 고르기: 기본 · 골드(🪙 서버 가격) · 소장자 전용 — 겉모습만, 능력치 없음
  colorPop() {
    const p = popup(this, '부대 색', 920, 900), cur = teamColor();
    p.content.add(T(this, 0, -312, '아군 유닛 · 건물의 색만 바뀌어요 (능력치는 그대로)', 24, C.sub, { w: 800 }));
    COLOR_ORDER.forEach((k, i) => {
      const c = COLORS[k], y = -180 + i * 220, open = colorOpen(k), on = k === cur;
      const g = this.add.graphics(); g.fillStyle(0x14160A, on ? 0.75 : 0.45).fillRoundedRect(-410, y - 95, 820, 190, 28).lineStyle(on ? 5 : 2, on ? 0xFFD45A : 0x6E7A40, 1).strokeRoundedRect(-410, y - 95, 820, 190, 28); p.content.add(g);
      g.fillStyle(c.hex, 1).fillRoundedRect(-410, y - 95, 18, 190, { tl: 9, bl: 9, tr: 0, br: 0 });
      p.content.add(this.add.ellipse(-310, y + 52, 176, 56, c.hex, 0.95).setStrokeStyle(3, 0xFFFFFF, 0.9));
      const im = this.add.image(-310, y + 4, paintKey(this, 'u_ltank_b', k)); im.setScale(150 / Math.max(im.width, im.height)); p.content.add(im);
      p.content.add(T(this, -200, y - 34, c.name, 36, C.text, { ox: 0, w: 900 }));
      p.content.add(T(this, -200, y + 14, c.desc, 22, C.sub, { ox: 0, w: 800, wrap: 330 }));
      const bx = 270;
      if (on) p.content.add(T(this, bx, y, '사용 중', 30, C.gold, { w: 900 }));
      else if (open) p.content.add(btn(this, bx, y, 220, 90, '사용하기', () => { setColor(k); p.close(); this.scene.restart(); }, { style: 'gold', size: 28 }));
      else if (c.owner) p.content.add(btn(this, bx, y, 220, 90, '소장 전용', () => toast(this, '원어데이에서 이 게임을 소장하면 바로 열려요', C.sub), { style: 'ghost', size: 26 }));
      else if (c.sku && bm.price(c.sku)) {
        const b = btn(this, bx, y, 220, 90, `🪙${bm.price(c.sku)}`, async () => {
          b.setEnabled(false); const r = await buyColor();
          if (r.ok) { toast(this, `${c.name} 부대 색이 열렸어요!`, C.gold); p.close(); this.time.delayedCall(700, () => this.scene.restart()); return; }
          b.setEnabled(true); const msg = { short: '골드가 조금 모자라요', login: '로그인하면 살 수 있어요', limit: '오늘은 더 살 수 없어요', off: '지금은 살 수 없어요' }[r.reason]; if (msg) toast(this, msg, C.sub);
        }, { style: 'olive', size: 30, ls: 0 }); p.content.add(b);
      }
    });
  }
  drawMissions() {
    if (this.mBox) this.mBox.destroy();
    const my = this.my, c = this.add.container(0, 0); this.mBox = c;
    c.add(panel(this, W / 2, my, 1000, 330));
    c.add(T(this, 76, my - 120, '오늘의 미션', 34, C.text, { ox: 0, w: 900 }));
    M.missions().forEach((m, i) => {
      const y = my - 46 + i * 84, k = Math.min(1, m.prog / m.goal), g = this.add.graphics();
      c.add(T(this, 76, y - 12, m.text, 30, m.claimed ? C.dim : C.text, { ox: 0, w: 800 }));
      g.fillStyle(0x000000, 0.35).fillRoundedRect(76, y + 18, 520, 10, 5).fillStyle(m.done ? 0xA6E07A : 0xFFD45A, 1).fillRoundedRect(76, y + 18, Math.max(10, 520 * k), 10, 5); c.add(g);
      if (m.claimed) c.add(T(this, W - 160, y, '받음', 28, C.dim, { w: 800 }));
      else if (m.done) c.add(btn(this, W - 170, y + 4, 200, 72, `훈장 ${m.reward}`, () => { if (M.claim(m.id)) { audio.play('sfx_captured', { volume: 0.6 }); this.scene.restart(); } }, { style: 'gold', size: 26 }));
      else c.add(T(this, W - 160, y, `훈장 ${m.reward}`, 26, C.gold, { w: 800 }));
    });
  }
  // 지휘관 얼굴 크기: 두 줄이면 화면 아래 미션이 잘리지 않게 남은 높이에 맞춤
  coSz(step, n) { if (n <= 12) return step - 10; const room = H - 190 - (this.coY + 290 + this.sp0); return Math.max(64, Math.min(step - 10, room - 50)); }
  settings() {
    const d = load(), pop = popup(this, '설정', 760, 900);
    const row = (y, label, on, fn) => { pop.content.add(T(this, -260, y, label, 40, C.text, { ox: 0 })); const b = btn(this, 200, y, 220, 96, on ? '켜짐' : '꺼짐', () => { fn(); b.setLabel(b.label.text === '켜짐' ? '꺼짐' : '켜짐'); }, { style: on ? 'green' : 'ghost', size: 34 }); pop.content.add(b); };
    row(-90, '효과음', d.sfx, () => audio.toggleSfx()); row(30, '배경음악', d.music, () => audio.toggleMusic()); row(150, '전투 장면', d.cutscene !== false, () => { d.cutscene = d.cutscene === false; import('../save.js?v=6ad6d0bc53').then(m => m.save()); }); row(270, '지휘관 테마곡', d.coTheme !== false, () => { d.coTheme = d.coTheme === false; import('../save.js?v=6ad6d0bc53').then(m => m.save()); }); row(390, '전투 대사', d.talk !== false, () => { d.talk = d.talk === false; import('../save.js?v=6ad6d0bc53').then(m => m.save()); });
  }
  go(k, data) { audio.stopMusic(); this.cameras.main.fadeOut(220, 20, 22, 10); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(k, data)); }
}
