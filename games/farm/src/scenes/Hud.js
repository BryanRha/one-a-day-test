import { iso } from './Town.js?v=27d42f0905';
// 화면 고정 UI: 위 막대 · 버튼 · 건물/밭 창 · 주문 게시판 · 기차 · 헛간 · 건설 · 땅 넓히기 · 퀘스트 · 대화
import { W, H } from '../config.js?v=27d42f0905';
import { T, C, btn, popup, toast } from '../ui.js?v=27d42f0905';
import { audio } from '../audio.js?v=27d42f0905';
import { ITEMS, CROPS, RECIPES, BUILDS, XP_NEED, BARN, CHARS, ZONE, MAP, MINIS, seedCost, VOYAGES } from '../data.js?v=27d42f0905';
import { evBadge, onOrder, onTrainCar, onHarvest, login, loginClaim, LOGIN, fest, raceState, album, voyage, voyageSend, voyageBack } from '../events.js?v=27d42f0905';
import { carGem, trainN, trainCount, upgradeFactory, plane, loadCrate, PLANE_BONUS, zooCoins, zooCollect, matCount, payCost, missing, gemFill, matDrop, lastMats, newSite, finishSite, relic, relicClaim, market, marketBuy, lab, rl, labStart, bonusCrop, jobLeft, jobDur, finishJob, finishField, finishLab } from '../state.js?v=27d42f0905';
import { RESEARCH, RES_MAX, resCost, resTime } from '../data.js?v=27d42f0905';
import { taskCheck, coopBadge } from '../coop.js?v=27d42f0905';
import { spOpen, SP } from '../sparrow.js?v=27d42f0905';
import { wtOpen } from '../water.js?v=27d42f0905';
import { ptOpen } from '../patrol.js?v=27d42f0905';
import { pushBack, inOAD, exitToOAD } from '../oad.js?v=27d42f0905';
import { miniDone, boostR, dayNo, buildStep, facTime, animTime, heads, upgradeAnimal, facSlots, adSlotOn, adSlotFull, addAdSlot } from '../state.js?v=27d42f0905';
import { oadOn, isOwner, goldPrice, goldLabel, buy, goldMsg, canAd, adLeft, adLabel, rewardAd, roundEnd, AD_LIMIT, INST_MIN, instGold, instPrice, buyInst, STORAGE_PLUS, GOLD_DECO, OWNER_DECO, storageOn, decoOwned, ownerDeco, helpCheck, helpTake, helpDecline, HELP_N, adTotal, adsOpen } from '../store.js?v=27d42f0905';
import { HEARTS, HEART_PTS } from '../data.js?v=27d42f0905';
import { RELICS, RELIC_N, siteNeed } from '../data.js?v=27d42f0905';
import { FUP, APUP, AD_SLOT, TRAINS } from '../data.js?v=27d42f0905';
import { load, save, costOf, cropTime, joy, joyBonus, miniLeft, barnCap, barnUsed, has, add, canFit, gainXp, give, pop, popNow, popCap, countOf, canBuild, cropReady, tickFactory, queueJob, tickAnimal, feedAll, feedOne, iga, productOf, fillOrders, doOrder, dropOrder, train, loadCar, quest, questDone, questProg, claimQuest, progress, rent, payRent, digUp, zoneOf, zoneNext, zoneCost, rewardText } from '../state.js?v=27d42f0905';

const fmtT = s => s >= 3600 ? `${Math.floor(s / 3600)}시간 ${Math.floor(s % 3600 / 60)}분` : s >= 60 ? `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초` : `${Math.ceil(s)}초`;
const icon = (sc, x, y, k, s) => { const im = sc.add.image(x, y, k); im.setScale(s / Math.max(im.width, im.height)); return im; };
// 물건 아이콘 + 누르면 '어디서 얻나요' 창
const itemIc = (sc, x, y, k, s) => { const im = icon(sc, x, y, k, s); if (ITEMS[k]) im.setInteractive({ useHandCursor: true }).on('pointerup', () => sc.itemInfo(k)); return im; };

export class HudScene extends Phaser.Scene {
  constructor() { super('Hud'); }
  create() {
    this.d = load(); this.town = this.scene.get('Town'); this.zones = []; this.town.plantK = null;
    // 위 막대
    const g = this.add.graphics(); g.fillStyle(0x3E2A14, 0.88).fillRoundedRect(16, 18, W - 32, 112, 30);
    this.lvBadge = this.add.circle(80, 74, 44, 0x4E9BE8).setStrokeStyle(5, 0xFFFFFF); this.lvT = T(this, 80, 72, '', 34, '#FFFFFF', { w: 900 });
    this.xpBar = this.add.graphics();
    const pill = (x, k) => { icon(this, x, 74, k, 50); return T(this, x + 34, 74, '', 30, '#FFFFFF', { ox: 0, w: 900 }); };
    this.coinT = pill(310, 'coin'); this.gemT = pill(510, 'gem'); this.toolT = pill(680, 'tools'); this.popT = pill(850, 'pop');
    this.zone(0, 0, W, 140); this.zone(470, 20, 160, 110, () => { if (oadOn()) this.oadShop(); }); this.zone(640, 20, 180, 110, () => this.matsPanel()); this.zone(830, 20, 220, 110, () => { const pn = popNow(), pc = popCap(); toast(this, `주민 ${pn}명 · 상한 ${pc}명 · 집은 주민을 늘리고, 공공건물은 상한(더 지을 수 있는 집)을 늘려요`, H / 2); });
    // 오른쪽 버튼 · 아래 막대
    this.sideBtns = [['quest', '📜', '퀘스트', () => this.questPanel()], ['orders', 'orderboard', '주문', () => this.ordersPanel()], ['train', 'loco', '기차', () => this.trainPanel()], ['rent', 'pachulo', '월세', () => this.rentPanel()], ['people', 'heart', '사람들', () => this.go('People')], ['mini', 'sparrow', '놀이', () => this.miniPanel()], ['events', 'ticket', '이벤트', () => this.go('Events')], ['coop', 'trophy', '협동', () => this.go('Coop')], ['shop', 'gem', '골드 상점', () => this.oadShop()], ['ads', '📺', '광고 혜택', () => this.adHub()]].map(([id, ic, n, fn], k) => { const b = this.side(W - 80, 230 + k * 160, ic, n, fn); b.id = id; b.zr = this.zones[this.zones.length - 1]; return b; });
    const by = H - 120, bg = this.add.graphics(); bg.fillStyle(0x3E2A14, 0.88).fillRoundedRect(16, by - 76, W - 32, 160, 40); this.zone(0, by - 80, W, 200);
    this.bottomBtns = [['🏗', '건설', () => this.buildPanel()], ['barn', '헛간', () => this.barnPanel()], ['🔨', '땅', () => toast(this, '숲(넓히기 팻말)을 눌러 땅을 넓혀요', H / 2)], ['⚙', '설정', () => this.settings()]].map(([ic, n, fn], k) => { const b = this.bottom(150 + k * 260, by, ic, n, fn); b.id = n; return b; });   /* 건설 단추 자리는 손가락 길잡이가 이 값으로 (QA 1129-13) */
    this.barnBar = this.add.graphics(); this.barnBarT = T(this, 410, by + 19, '', 18, '#FFFFFF', { w: 900 }).setStroke('#1E1206', 4);   // 헛간 남은 칸
    this.qBanner = this.add.container(W / 2, 200); this.zone(W / 2 - 300, 160, 600, 80, () => this.questPanel());
    this.qHint = this.add.container(W / 2, 262);   /* 퀘스트 길잡이 한 줄 (questHint) */
    /* 원어데이로 (v0.20 · 룬다이스 홈과 같은 동작): 원어데이 안 = 나가기(oad:exit) · 단독 링크 = 원어데이 사이트 */
    this.oadBtn = btn(this, 122, 200, 196, 64, '‹ 원어데이', () => { if (this.town.mode) return; this.toOAD(); }, { size: 22, style: 'cream' }); this.zone(20, 164, 208, 72);
    this.placeBar = null; this.refresh(); window.__hud = this;
    this.time.delayedCall(700, () => this.storyCheck());
    this.placing0 = window.__placeNext; if (window.__placeNext) { const k = window.__placeNext; window.__placeNext = null; this.time.delayedCall(500, () => { if (!canBuild(k)) { this.startBuild(k); toast(this, `${BUILDS[k].n}을(를) 놓을 자리를 골라요`, H * 0.3); } }); }   /* 이벤트에서 받은 한정 장식 바로 놓기 */
    { const l = login(); if (!this.placing0 && this.d.quest >= 3 && !l.got && l.shown !== l.last) { l.shown = l.last; save(); this.time.delayedCall(1400, () => this.go('Events', { tab: 'login' })); } }   // 하루 첫 방문에만 출석 화면
  }
  toOAD() { save(); if (inOAD) return exitToOAD();
    const h = location.hostname, site = /(^|\.)oneaday\.kr$/.test(h) ? `${location.protocol}//${h}/` : 'https://oneaday.kr/';   /* 테스트 서버에서 열었으면 그 서버 첫 화면 */
    try { this.game.sound.stopAll(); } catch { /* */ } location.href = site; }
  zone(x, y, w, h, fn) { this.zones.push({ x, y, w, h }); if (fn) this.add.zone(x + w / 2, y + h / 2, w, h).setInteractive().on('pointerup', fn); }
  modal() { return !!this.spUi || this.children.list.some(o => o.depth >= 1000 && !o.__toast); }   /* 창 · 놀이 화면이 떠 있음 (지도 조작 전부 막음) · 잠깐 뜨는 알림(toast)은 아님 — 예전엔 알림이 떠 있는 1.7초 동안 지도 끌기 · 줌이 통째로 멈췄음 (v0.21.1) */
  blocking(p) { if (this.modal()) return true; return this.zones.some(z => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h); }
  /* 오른쪽 버튼 줄 (v0.21.1): 보이는 버튼만 위에서부터 · 화면이 짧으면(PC · 가로 넓은 창 H 1920) 간격을 줄여 아래 막대와 겹치지 않게
     — 간격 최대 160 · 터치 칸은 간격만큼(130 × 최소 150 = 폰 390 폭에서 54pt 이상) · 칸 사이가 붙어 손가락이 '버튼 없는 틈'에 떨어져 지도가 움찔하지 않게 */
  layoutSide() { const v = this.sideBtns.filter(b => b.visible), top = 230, last = H - 200 - 92, step = v.length > 1 ? Math.max(150, Math.min(160, (last - top) / (v.length - 1))) : 160;
    v.forEach((b, k) => { const y = Math.round(top + k * step); b.y = y; b.zr.y = y - step / 2 - 5; b.zr.h = step + 10; }); }
  side(x, y, ic, n, fn) { const c = this.add.container(x, y), g = this.add.graphics(); g.fillStyle(0xFFF6E0, 1).fillCircle(0, 0, 60).lineStyle(5, 0x8A5A2B, 1).strokeCircle(0, 0, 60); c.add(g); c.add(ic.length <= 2 ? T(this, 0, -4, ic, 52, '#000', { w: 900 }) : icon(this, 0, -4, ic, 92));
    const lg = this.add.graphics(); lg.fillStyle(0x8A5A2B, 1).fillRoundedRect(-54, 44, 108, 38, 19); c.add([lg, T(this, 0, 63, n, 22, '#FFFFFF', { w: 900 })]); c.badge = T(this, 44, -46, '', 24, '#FFFFFF', { w: 900 }); c.bg = this.add.circle(44, -46, 20, 0xE8352E).setVisible(false); c.add([c.bg, c.badge]);
    c.setSize(130, 150).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.town.mode) return; audio.play('sfx_tap', { volume: 0.6 }); fn(); }); this.zone(x - 65, y - 75, 130, 160); return c; }
  bottom(x, y, ic, n, fn) { const c = this.add.container(x, y); c.add(ic.length <= 2 ? T(this, 0, -18, ic, 56, '#000', { w: 900 }) : icon(this, 0, -18, ic, 90)); c.add(T(this, 0, 46, n, 24, '#FFFFFF', { w: 900 }));
    c.setSize(220, 150).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.town.mode) return; audio.play('sfx_tap', { volume: 0.6 }); fn(); }); return c; }
  refresh() {
    this.tickLive(); this.guide();
    const d = this.d; this.lvT.setText(String(d.lv)); this.coinT.setText(String(d.coins)); this.gemT.setText(String(d.gems)); this.toolT.setText(String(matCount())); { const pn = popNow(), pc = popCap(); this.popT.setText(`${pn}/${pc}`).setColor(pn >= pc ? '#FFD27A' : '#FFFFFF'); }
    this.xpBar.clear().fillStyle(0x1E1206, 1).fillRoundedRect(130, 100, 150, 16, 8).fillStyle(0x6FD0FF, 1).fillRoundedRect(130, 100, Math.max(16, 150 * d.xp / XP_NEED(d.lv)), 16, 8);
    { const L = lab(); if (L.done) { const R0 = RESEARCH.find(x => x.k === L.done); L.done = null; save(); audio.play('sfx_levelup', { volume: 0.7 }); toast(this, `🔬 연구 완료! ${R0.n} ${rl(R0.k)}단계 · ${R0.d(rl(R0.k))}`, H / 2); } }
    { const tc = taskCheck(); if (tc) { save(); if (tc.ok) { audio.play('sfx_levelup', { volume: 0.7 }); toast(this, `⛵ 레가타 과제 완료! ⭐${tc.t.pts}점`, H / 2); } else toast(this, '레가타 과제 시간이 지났어요', H / 2); } }
    { const u = barnUsed(), cp = barnCap(), k = Math.min(1, u / cp), bw = 150, bx = 410 - bw / 2, byy = H - 120 - 4; this.barnBar.clear().fillStyle(0x1E1206, 0.95).fillRoundedRect(bx - 3, byy - 3, bw + 6, 28, 14).fillStyle(k > 0.9 ? 0xE8352E : k > 0.75 ? 0xF0B65A : 0x5AAE3C, 1).fillRoundedRect(bx, byy, Math.max(22, bw * k), 22, 11); this.barnBarT.setText(`${u}/${cp}`).setPosition(410, byy + 11); }   // 헛간 아이콘 아래 · 막대 안에 숫자 (아래 막대 안쪽에 들어가게)
    fillOrders(); const t = train(), q = quest(), r = rent();
    const badge = (c, v) => { c.bg.setVisible(!!v); c.badge.setText(v ? String(v) : ''); };
    badge(this.sideBtns[0], q && questDone() ? '!' : 0); badge(this.sideBtns[1], d.orders.filter(o => o.at <= Date.now() && Object.entries(o.items).every(([k, n]) => has(k, n))).length);
    badge(this.sideBtns[2], [0, 1, 2].reduce((n, i) => { const tt = trainN(i); return n + (tt && !tt.away ? tt.cars.filter(c => !c.done && has(c.it, c.n)).length : 0); }, 0)); badge(this.sideBtns[3], !r.paid && d.coins >= r.goal ? '!' : 0);
    this.sideBtns[2].setAlpha(t ? 1 : 0.45);
    { const sb = this.sideBtns[8]; sb.setVisible(oadOn()); if (sb.input) sb.input.enabled = oadOn(); sb.zr.w = oadOn() ? 130 : 0; }   /* 골드 상점: 원어데이 안에서만 */
    { const sb = this.sideBtns[9], n = adTotal(), on = n > 0; sb.setVisible(on); if (sb.input) sb.input.enabled = on; sb.zr.w = on ? 130 : 0; badge(sb, n); }   /* 광고 혜택 입구 (테스터 시트 15): 원어데이 안 · 광고 켜진 그룹 · 오늘 남은 광고가 있을 때만 (그룹 A · 단독 링크 = 안 보임) */
    this.layoutSide();
    { const rs = raceState(), a = album(); badge(this.sideBtns[7], coopBadge()); badge(this.sideBtns[6], evBadge()); badge(this.sideBtns[5], 0); }
    this.qBanner.removeAll(true); if (q) { const g = this.add.graphics(), done = questDone(); g.fillStyle(done ? 0x5AAE3C : 0xFFF6E0, 0.96).fillRoundedRect(-300, -36, 600, 72, 36).lineStyle(4, 0x8A5A2B, 1).strokeRoundedRect(-300, -36, 600, 72, 36); this.qBanner.add([g, T(this, 0, 0, `📜 ${q.n}  ${done ? '완료! 눌러서 받기' : questProg()}`, 26, done ? '#FFFFFF' : '#3E2A14', { w: 900 })]); }
    this.qHint.removeAll(true); { const h = this.questHint(); if (h) { const t = T(this, 0, 0, h, 21, '#FFFFFF', { w: 800, wrap: 660 }), g = this.add.graphics(), bh = Math.max(44, t.height + 16); g.fillStyle(0x3E2A14, 0.82).fillRoundedRect(-t.width / 2 - 22, -bh / 2, t.width + 44, bh, 22); this.qHint.add([g, t]); } }
  }
  fly(from, key, label) { const to = key === 'coin' ? [345, 74] : key === 'xp' ? [80, 74] : key === 'gem' ? [545, 74] : key === 'tools' ? [715, 74] : [300, H - 120];
    for (let k = 0; k < 4; k++) { const im = icon(this, from[0], from[1], key, 64).setDepth(900); this.tweens.add({ targets: im, x: to[0], y: to[1], scale: im.scale * 0.6, duration: 500 + k * 70, delay: k * 50, ease: 'Cubic.easeIn', onComplete: () => im.destroy() }); }
    if (label) { const t = T(this, from[0], from[1] - 50, label, 34, '#FFFFFF', { w: 900 }).setStroke('#3E2A14', 8).setDepth(901); this.tweens.add({ targets: t, y: t.y - 70, alpha: 0, duration: 1100, delay: 200, onComplete: () => t.destroy() }); } }
  levelUps(ups) { if (!ups || !ups.length) return; const u = ups[ups.length - 1]; audio.play('sfx_levelup', { volume: 0.8 }); audio.duck(2400); const p = popup(this, 800, 620, { depth: 1200, onClose: () => this.storyCheck() }); p.content.add(T(this, 0, -220, `레벨 ${u.lv}!`, 70, '#4E9BE8', { w: 900 })); p.content.add(T(this, 0, -120, rewardText(u), 32, C.ink, { w: 900 }));
    const nb = Object.entries(BUILDS).filter(([k, B]) => B.lv === u.lv).map(([k, B]) => B.n), nc = Object.entries(CROPS).filter(([k, c]) => c.lv === u.lv).map(([k]) => ITEMS[k].n), nr = Object.entries(RECIPES).filter(([k, R]) => R.lv === u.lv).map(([k]) => ITEMS[k].n);
    const nw = [...nb, ...nc, ...nr]; if (nw.length) p.content.add(T(this, 0, -20, `새로 열림: ${nw.join(' · ')}`, 26, C.brown, { w: 800, wrap: 700 }));
    p.content.add(btn(this, 0, 190, 360, 100, '좋아요!', () => p.close(), { size: 32 })); this.refresh(); this.storyCheck(); }
  // ── 누른 것 처리
  objTap(o) {
    const B = BUILDS[o.b];
    if (o.site) return this.sitePanel(o);
    if (B.k === 'field') { if (o.crop && cropReady(o)) return this.harvest(o); if (o.crop) return this.growPanel(o); return this.plantPanel(o); }
    if (B.k === 'market') return this.marketPanel(); if (B.k === 'museum') return this.museumPanel();
    if (B.lab) return this.researchPanel(o);
    if (B.k === 'factory') { tickFactory(o); if (o.done.length) return this.collect(o); return this.factoryPanel(o); }
    if (B.k === 'animal') { tickAnimal(o); if (o.ready) return this.collect(o); return this.animalPanel(o); }
    if (B.k === 'mine') return this.go('Mine'); if (B.k === 'wedding') return this.go('People'); if (B.k === 'event') return this.go('Events'); if (B.k === 'harbor') return this.harborPanel(); if (B.k === 'airport') return this.planePanel();
    if (B.k === 'exhibit') { const c = zooCollect(o); if (!countOf('zoogate')) return toast(this, '동물원 입구를 지어야 손님이 와요', H / 2); if (!c) return toast(this, '아직 손님이 적어요 · 시간이 지나면 코인이 쌓여요', H / 2); save(); audio.play('sfx_coin'); this.fly(this.town.screenOf(o), 'coin', `+${c}`); this.town.drawObjs(); return this.refresh(); }
    if (B.k === 'zoo') { const ex = this.d.objs.filter(x => BUILDS[x.b].k === 'exhibit'); let c = 0; for (const x of ex) c += zooCollect(x); save(); if (c) { audio.play('sfx_coin'); this.fly(this.town.screenOf(o), 'coin', `+${c}`); this.town.drawObjs(); this.refresh(); } return toast(this, ex.length ? `동물 ${ex.length}종 · 손님 코인 ${c ? `+${c}` : '없음'} (최대 8시간 쌓여요)` : '판다 · 기린 · 펭귄 · 코끼리 우리를 지어 동물원을 채워요', H / 2); }
    this.infoPanel(o);
  }
  // 심기 모드 (타운십처럼): 고른 작물로 누르거나 문지른 빈 밭에 한 칸씩 · '그만' 이나 다른 곳을 누르면 끝
  plantOne(f, k) { if (!f || f.b !== 'field' || f.crop) return false; const cost = seedCost(k); if (this.d.coins < cost) { toast(this, `코인이 부족해요 · 씨앗 값 🪙${cost}`, H * 0.72); this.endPlant(); return false; }
    this.d.coins -= cost; f.crop = k; f.at = Date.now() + cropTime(k) * 1000; f.ripe = false; save(); audio.play('sfx_plant', { volume: 0.55 }); this.town.drawObjs(); this.refresh(); if (this.plantBar) { if (!this.d.objs.some(x => x.b === 'field' && !x.crop)) this.endPlant(); else this.plantBarT.setText(this.plantText(k)); } return true; }
  plantText(k) { const n = this.d.objs.filter(f => f.b === 'field' && !f.crop).length, c = seedCost(k); return `🌱 ${ITEMS[k].n} 심는 중 · 빈 밭 ${n}칸${c ? ` · 한 칸 🪙${c}` : ' · 무료'}  ·  아래에서 작물을 바꿀 수 있어요`; }
  // 심기 막대: 작물 줄(눌러서 바꾸기) · 빈 밭을 누르거나 문지르면 고른 작물이 그 칸에 심김
  startPlant(k) { this.endPlant(); if (!this.d.objs.some(f => f.b === 'field' && !f.crop)) return; this.town.plantK = k;
    const crops = Object.keys(CROPS).filter(c => CROPS[c].lv <= this.d.lv), per = 7, rows = Math.ceil(crops.length / per), bh = 120 + rows * 150, y = H - 210 - bh / 2, c = this.plantBar = this.add.container(W / 2, y), g = this.add.graphics();
    g.fillStyle(0x3E2A14, 0.94).fillRoundedRect(-500, -bh / 2, 1000, bh, 40); c.add(g);
    this.plantBarT = T(this, -90, -bh / 2 + 48, this.plantText(k), 24, '#FFFFFF', { w: 900, wrap: 780 }); c.add(this.plantBarT); c.add(btn(this, 400, -bh / 2 + 48, 160, 72, '그만', () => this.endPlant(), { size: 26, style: 'cream' }));
    this.seedBtns = crops.map((ck, i) => { const x = -390 + (i % per) * 130, yy = -bh / 2 + 160 + Math.floor(i / per) * 150, b = this.add.container(x, yy), bg = this.add.graphics(), cost = seedCost(ck);
      b.add([bg, icon(this, 0, -14, ck, 84), T(this, 0, 50, cost ? `🪙${cost}` : '무료', 20, '#FFE27A', { w: 900 })]); b.bg = bg; b.k = ck;
      b.setSize(120, 140).setInteractive({ useHandCursor: true }).on('pointerup', () => { this.town.plantK = ck; audio.play('sfx_tap', { volume: 0.6 }); this.plantBarT.setText(this.plantText(ck)); this.seedHi(); }); c.add(b); return b; });
    this.seedHi(); this.plantZone = { x: W / 2 - 500, y: y - bh / 2, w: 1000, h: bh }; this.zones.push(this.plantZone); }
  seedHi() { for (const b of this.seedBtns || []) { const on = b.k === this.town.plantK; b.bg.clear().fillStyle(on ? 0xFFE27A : 0xFFF6E0, on ? 1 : 0.9).fillRoundedRect(-60, -70, 120, 140, 22); if (on) b.bg.lineStyle(6, 0x5AAE3C, 1).strokeRoundedRect(-60, -70, 120, 140, 22); b.list[2].setColor(on ? '#3E2A14' : '#8A5A2B'); } }
  endPlant() { this.town.plantK = null; if (this.plantBar) { this.plantBar.destroy(); this.plantBar = null; this.zones = this.zones.filter(z => z !== this.plantZone); } }
  // 밭: 다 익은 같은 작물을 한 번에 거둠 (1개 심어 2개)
  harvest(o) {
    const list = this.d.objs.filter(f => f.b === 'field' && f.crop === o.crop && cropReady(f)); let n = 0, xp = 0;
    for (const f of list) { if (!canFit(2)) { toast(this, '헛간이 꽉 찼어요 · 헛간을 넓히거나 팔아요', H / 2); break; } { const b2 = (bonusCrop() ? 1 : 0) + (f.bonus ? 1 : 0); f.bonus = 0; add(f.crop, 2 + b2); n += 2 + b2; } xp += CROPS[f.crop].xp; f.crop = null; f.ripe = false; }
    if (!n) return; this.d.stats.harvest += n; progress('harvest', n); onHarvest(n); const ups = gainXp(xp), md = matDrop(n / 2); save();
    if (md) this.time.delayedCall(450, () => this.fly(this.town.screenOf(o), md, `+1 ${ITEMS[md].n}`)); audio.play('sfx_harvest', { volume: 0.7 }); audio.buzz(12);
    this.fly(this.town.screenOf(o), o.crop || list[0].crop || 'wheat', `+${n}`); this.town.drawObjs(); this.refresh(); this.levelUps(ups); this.fly(this.town.screenOf(o), 'xp');
  }
  plantPanel(o) {
    const crops = Object.entries(CROPS).filter(([k, c]) => c.lv <= this.d.lv), empty = this.d.objs.filter(f => f.b === 'field' && !f.crop), rows = Math.ceil(crops.length / 4), p = popup(this, 980, 500 + rows * 230);
    p.content.add(T(this, 0, -170 - rows * 115, '무엇을 심을까요?', 42, C.ink, { w: 900 })); p.content.add(T(this, 0, -115 - rows * 115, `씨앗 값을 내고 심어요 · 수확하면 2개 · 고른 뒤 다른 빈 밭을 누르거나 문질러 더 심어요`, 22, C.dim, { w: 900 }));
    crops.forEach(([k, c], i) => { const x = -345 + (i % 4) * 230, y = -40 - rows * 115 + 150 + Math.floor(i / 4) * 230, cc = this.add.container(x, y), g = this.add.graphics(), cost = seedCost(k), ok = this.d.coins >= cost;
      g.fillStyle(ok ? 0xFFF6E0 : 0xEEE6DC, 1).fillRoundedRect(-100, -100, 200, 200, 26).lineStyle(3, 0xC9A27A, 1).strokeRoundedRect(-100, -100, 200, 200, 26);
      cc.add([g, icon(this, 0, -30, k, 96), T(this, 0, 40, ITEMS[k].n, 22, C.ink, { w: 900 }), T(this, 0, 68, cost ? `🪙${cost} · ${fmtT(cropTime(k))}` : `무료 · ${fmtT(cropTime(k))}`, 18, ok ? C.brown : C.red, { w: 800 })]);
      cc.setSize(200, 200).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.d.coins < cost) return toast(this, `코인이 부족해요 · 씨앗 값 🪙${cost}`); p.close(); this.plantOne(o, k); this.startPlant(k); }); p.content.add(cc); });
  }
  collect(o) { const B = BUILDS[o.b]; let it, n = 0;
    if (B.k === 'factory') { while (o.done.length && canFit(1)) { it = o.done.shift(); add(it, 1); n++; progress('make', { it, n: 1 }); } }
    else { it = productOf(o.b); while (o.ready && canFit(1)) { o.ready--; add(it, 1); n++; } progress('make', { it, n }); }
    if (!n) return toast(this, '헛간이 꽉 찼어요 · 헛간을 넓히거나 팔아요', H / 2); const ups = gainXp(RECIPES[it].xp * n); save(); audio.play(o.b === 'cowbarn' ? 'sfx_moo' : o.b === 'coop' ? 'sfx_cluck' : 'sfx_coin', { volume: 0.6 }); this.fly(this.town.screenOf(o), it, `+${n}`); this.town.drawObjs(); this.refresh(); this.levelUps(ups); }
  factoryPanel(o) {
    tickFactory(o); const si = Math.max(0, o.q.indexOf(this._fsel)), sj = o.q[si], info = () => (o.q[si] === sj && sj ? { left: jobLeft(o, si) / 1000, dur: jobDur(o, si) / 1000, baseT: RECIPES[sj.it].t } : null);   /* 고른 칸 (기본 = 만드는 중인 첫 칸) */
    const B = BUILDS[o.b], rec = Object.entries(RECIPES).filter(([k, R]) => R.b === o.b), ar = this.instOn(info()) ? 130 : 0, br = 110, p = popup(this, 1000, 520 + rec.length * 170 + ar + br); const cap = facSlots(o), full = o.q.length + o.done.length >= cap;   /* br = 칸 버튼 줄 (보석 칸 · 광고 칸) */
    const top = -(260 + rec.length * 85 + (ar + br) / 2);
    const re = () => { this.town.drawObjs(); if (p.root.active && !p.root.closing) this.again(p, () => this.factoryPanel(o)); };
    if (ar) this.instRow(p, top + 324 + br, info, () => finishJob(o, si), re, `고른 칸: ${ITEMS[sj.it].n}${o.q.length > 1 ? ' · 칸을 눌러 바꿔요' : ''}`);   /* 고른 칸 즉시 완성 (보석/골드 · 광고) */ p.content.add(T(this, 0, top + 40, B.n, 44, C.ink, { w: 900 }));
    // 생산 칸: 다 된 것(✓, 눌러서 거두기) → 만드는 중(첫 칸은 남은 시간·막대) → 빈 칸 · 다 된 것도 칸을 차지해요
    const dn = o.done.length, slots = Math.max(cap, dn + o.q.length), pitch = Math.min(118, 920 / slots), cs = (pitch - 10) / 108;   /* 광고 칸 시간이 끝나도 이미 넣은 것은 칸에 그대로 보임 · 칸이 많으면 폭을 줄여 한 줄 */ p.content.add(T(this, 0, top + 92, `생산 칸 ${Math.min(cap, dn + o.q.length)}/${cap}${adSlotOn(o) ? ' (광고 칸 +' + AD_SLOT.n + ')' : dn + o.q.length > cap ? ' · 광고 칸이 끝나도 넣은 것은 그대로 완성' : ''}${dn ? ` · 다 된 것 ${dn}개는 눌러서 거둬요` : ''}`, 22, dn ? C.green : C.dim, { w: 900 }));
    for (let i = 0; i < slots; i++) { const x = (i - (slots - 1) / 2) * pitch, y = top + 190, g = this.add.graphics(), ad = i >= B.slots + (o.extra || 0);
      const hs = 54 * cs; if (i < dn) { g.fillStyle(0xDDF3CF, 1).fillRoundedRect(x - hs, y - hs, hs * 2, hs * 2, 18).lineStyle(4, 0x5AAE3C, 1).strokeRoundedRect(x - hs, y - hs, hs * 2, hs * 2, 18); p.content.add(g); p.content.add(icon(this, x, y - 4, o.done[i], 72 * cs)); p.content.add(T(this, x + 36 * cs, y - 36 * cs, '✓', 26, C.green, { w: 900 })); const z = this.add.zone(x, y, hs * 2, hs * 2).setInteractive({ useHandCursor: true }); z.on('pointerup', () => { this.collect(o); this.again(p, () => this.factoryPanel(o)); }); p.content.add(z); continue; }
      const j = o.q[i - dn]; g.fillStyle(i === dn && j ? 0xFFE9A8 : ad ? 0xE4F1FB : 0xF3EADF, 1).fillRoundedRect(x - hs, y - hs, hs * 2, hs * 2, 18); if (ad && !j) g.lineStyle(3, 0x7FB2DE, 1).strokeRoundedRect(x - hs, y - hs, hs * 2, hs * 2, 18); if (j && j === sj && o.q.length > 1) g.lineStyle(5, 0xE8A33A, 1).strokeRoundedRect(x - hs, y - hs, hs * 2, hs * 2, 18); p.content.add(g); if (!j) { if (ad) p.content.add(T(this, x, y, '📺', 34, '#000', { w: 900 }).setAlpha(0.55)); continue; } const first = i === dn; { p.content.add(icon(this, x, y - 6, j.it, 72 * cs));
        if (o.q.length > 1) { const z = this.add.zone(x, y, hs * 2, hs * 2).setInteractive({ useHandCursor: true }); z.on('pointerup', () => { this._fsel = j; audio.play('sfx_tap', { volume: 0.5 }); this.again(p, () => this.factoryPanel(o)); }); p.content.add(z); }
        if (!first && j === sj) p.content.add(T(this, x, y + 46, fmtT(jobLeft(o, i - dn) / 1000), 17, C.dim, { w: 900 })); if (first) { p.content.add(this.live(T(this, x, y + 46, fmtT((j.end - Date.now()) / 1000), 17, C.brown, { w: 900 }), j.end, () => { if (p.root.active && !p.root.closing) { tickFactory(o); this.town.drawObjs(); this.again(p, () => this.factoryPanel(o)); } })); const bg = this.add.graphics(), R0 = RECIPES[j.it], tot = R0.t * 1000 * FUP.k(o.up || 0), bar = () => { const k = Math.max(0, Math.min(1, 1 - (j.end - Date.now()) / tot)); bg.clear().fillStyle(0xE3D3C2, 1).fillRoundedRect(x - 46 * cs, y + 58, 92 * cs, 10, 5).fillStyle(0x5AAE3C, 1).fillRoundedRect(x - 46 * cs, y + 58, Math.max(10, 92 * cs * k), 10, 5); }; bar(); p.content.add(bg); this.live({ get active() { return bg.active; }, setText: bar }, j.end); } } }
    /* 칸 늘리기 줄 (칸 아래): [💎 칸 하나 더(계속 · 최대 3)] [▶ 광고 보고 칸 +2 · 4시간] (테스터 시트 17 · 막히는 곳은 광고로 · 원어데이 광고 켜진 그룹만) */
    { const yb = top + 300, ex = o.extra || 0, adOk = canAd('slot') && !adSlotFull(o), w = adOk ? 420 : 560, xg = adOk ? -225 : 0;
      if (ex < 3) p.content.add(btn(this, xg, yb, w, 80, `💎${6 + ex * 6} 칸 하나 더 (계속)`, () => { const c = 6 + ex * 6; if (this.d.gems < c) return toast(this, '보석이 부족해요'); this.d.gems -= c; o.extra = ex + 1; save(); audio.play('sfx_build', { volume: 0.6 }); this.refresh(); this.again(p, () => this.factoryPanel(o)); }, { size: 22, style: 'rose' }));
      else p.content.add(T(this, xg, yb, `보석 칸 3/3 (최대)`, 22, C.dim, { w: 900 }));
      if (adOk) p.content.add(btn(this, 225, yb, w, 80, adSlotOn(o) ? adLabel(`칸 +${AD_SLOT.n} 시간 +${AD_SLOT.h}시간`) : adLabel(`칸 +${AD_SLOT.n} · ${AD_SLOT.h}시간`), async () => { if (this._adBusy) return; this._adBusy = true; let r = false; try { r = await rewardAd('slot'); } finally { this._adBusy = false; } if (!r) return toast(this, isOwner() ? '지금은 받을 수 없어요 · 잠시 뒤 다시 해 봐요' : '광고를 끝까지 보면 받을 수 있어요', H / 2); addAdSlot(o); save(); audio.play('sfx_build', { volume: 0.6 }); toast(this, `${B.n} 생산 칸 +${AD_SLOT.n}!`, H / 2); this.refresh(); if (p.root.active && !p.root.closing) this.again(p, () => this.factoryPanel(o)); }, { size: 22, style: 'green' }));
      const on = adSlotOn(o), note = [on ? `📺 광고 칸 +${AD_SLOT.n} · ${fmtT((o.adSlot - Date.now()) / 1000)} 남음 · 끝나도 넣은 것은 그대로 완성` : '', adOk ? (isOwner() ? `소장 혜택 · 광고 없이 바로 · 오늘 ${adLeft('slot')}번 남음` : `광고 칸 오늘 ${adLeft('slot')}번 남음`) : ''].filter(Boolean).join(' · ');
      if (note) { const nt = T(this, 0, yb + 56, note, 19, on ? '#3C7FB8' : C.dim, { w: 900 }); p.content.add(nt); if (on) this.live(nt, o.adSlot, () => { if (p.root.active && !p.root.closing) { this.town.drawObjs(); this.again(p, () => this.factoryPanel(o)); } }, () => [`📺 광고 칸 +${AD_SLOT.n} · ${fmtT((o.adSlot - Date.now()) / 1000)} 남음 · 끝나도 넣은 것은 그대로 완성`, adOk ? (isOwner() ? `소장 혜택 · 오늘 ${adLeft('slot')}번 남음` : `광고 칸 오늘 ${adLeft('slot')}번 남음`) : ''].filter(Boolean).join(' · ')); } }
    rec.forEach(([k, R], i) => { const y = top + 350 + ar + br + i * 170, lock = (R.lv || 1) > this.d.lv, g = this.add.graphics(), ok = !lock && Object.entries(R.in).every(([a, n]) => has(a, n)); g.fillStyle(lock ? 0xEEE6DC : 0xFFFFFF, 1).fillRoundedRect(-460, y - 74, 920, 148, 26).lineStyle(3, ok ? 0x5AAE3C : 0xE3D3C2, 1).strokeRoundedRect(-460, y - 74, 920, 148, 26); p.content.add(g);
      p.content.add(icon(this, -390, y, k, 110)); p.content.add(T(this, -320, y - 36, ITEMS[k].n, 30, lock ? C.dim : C.ink, { ox: 0, w: 900 })); p.content.add(T(this, -320, y + 2, lock ? `레벨 ${R.lv}에 열려요` : `${facTime(o, k) < R.t - 0.5 ? '⚡' : ''}${fmtT(facTime(o, k))} · ⭐${R.xp}`, 20, C.dim, { ox: 0, w: 800 }));
      Object.entries(R.in).forEach(([a, n], j) => { const x = -110 + j * 120, hv = this.d.items[a] || 0; p.content.add(itemIc(this, x, y - 8, a, 64)); p.content.add(T(this, x, y + 44, `${hv}/${n}`, 20, hv >= n ? C.green : C.red, { w: 900 })); });
      if (!lock) p.content.add(btn(this, 360, y, 170, 90, '만들기', () => { const e = queueJob(o, k); if (e) return toast(this, e); save(); audio.play('sfx_gen', { volume: 0.6 }); this.town.drawObjs(); this.refresh(); this.again(p, () => this.factoryPanel(o)); }, { size: 26, style: ok && !full ? 'green' : 'cream' }).setAlpha(full ? 0.55 : 1)); });
    const ul = o.up || 0, uc = ul < FUP.max ? FUP.cost(o.b, ul) : null; p.content.add(T(this, 0, -top - 112, `공장 업그레이드 ${ul}/${FUP.max}단계 · 지금 만드는 시간 -${ul * 12}%${uc ? ` → 다음 -${(ul + 1) * 12}%` : ''}`, 22, C.brown, { w: 900 }));
    p.content.add(btn(this, 0, -top - 50, 360, 84, uc ? `🏭 공장 업그레이드` : '최고 단계 ✔', () => { if (!uc) return; p.close(); this.costPanel(`${BUILDS[o.b].n} 업그레이드`, `만드는 시간 -${(ul + 1) * 12}%`, uc, g => upgradeFactory(o, g), () => this.upDone(o)); }, { size: 26, style: uc ? 'gold' : 'cream' }));
  }
  /* 공장 업그레이드 완료 창 (v0.20): 예전엔 창이 닫히고 공장 창이 다시 열릴 뿐이라 됐는지 알기 어려웠음 */
  upDone(o) { const B = BUILDS[o.b], lv = o.up || 0, ex = Object.entries(RECIPES).find(([k, R]) => R.b === o.b && (R.lv || 1) <= this.d.lv) || Object.entries(RECIPES).find(([k, R]) => R.b === o.b);
    audio.play('sfx_levelup', { volume: 0.7 }); this.town.drawObjs(); const p = popup(this, 800, 680, { onClose: () => this.factoryPanel(o) });
    p.content.add(T(this, 0, -250, '업그레이드 완료!', 50, '#4E9BE8', { w: 900 })); p.content.add(icon(this, 0, -90, o.b, 220));
    p.content.add(T(this, 0, 60, `${B.n} ${lv}단계${lv >= FUP.max ? ' (최고)' : ''} · 만드는 시간 -${lv * 12}%`, 30, C.ink, { w: 900 }));
    if (ex) p.content.add(T(this, 0, 116, `${ITEMS[ex[0]].n} ${fmtT(ex[1].t)} → ${fmtT(facTime(o, ex[0]))}`, 26, C.green, { w: 900 }));
    p.content.add(btn(this, 0, 230, 360, 100, '좋아요!', () => p.close(), { size: 32 })); }
  animalPanel(o) {
    tickAnimal(o); const B = BUILDS[o.b], it = productOf(o.b), R = RECIPES[it], feed = Object.keys(R.in)[0], n = o.s.length, rows = Math.ceil(n / 3), hh = 1000 + (rows - 1) * 240, p = popup(this, 900, hh), top = -hh / 2;
    const EMO = { cowbarn: '🐄', coop: '🐔', sheeppen: '🐑', pigpen: '🐖', beehive: '🐝', goatpen: '🐐', duckpond: '🦆', alpacapen: '🦙' }, snd = { cowbarn: 'sfx_moo' }[o.b] || 'sfx_cluck';
    p.content.add(T(this, 0, top + 70, B.n, 44, C.ink, { w: 900 })); p.content.add(T(this, 0, top + 130, `${B.animal}${(B.animal.charCodeAt(B.animal.length - 1) - 0xAC00) % 28 ? '을' : '를'} 눌러 한 마리씩 먹이를 줘요 · ${ITEMS[feed].n} 1개 → ${ITEMS[it].n} 1개 (${animTime(it, o) < R.t - 0.5 ? '⚡' : ''}${fmtT(animTime(it, o))})`, 22, C.dim, { w: 900, wrap: 820 }));
    const redraw = () => { this.town.drawObjs(); this.refresh(); this.again(p, () => this.animalPanel(o)); };
    /* 동물 칸: 3마리 한 줄 · 우리 업그레이드로 4~6마리면 두 줄 (테스터 시트 12) */
    o.s.forEach((e, i) => { const r = Math.floor(i / 3), inRow = Math.min(3, n - r * 3), x = (i % 3 - (inRow - 1) / 2) * 250, y = top + 340 + r * 240, c = this.add.container(x, y), g = this.add.graphics(), hungry = !e;
      g.fillStyle(e ? 0xFFE9A8 : 0xF3EADF, 1).fillRoundedRect(-105, -105, 210, 210, 30); if (hungry) g.lineStyle(4, has(feed) ? 0x5AAE3C : 0xE3D3C2, 1).strokeRoundedRect(-105, -105, 210, 210, 30);
      const em = T(this, 0, -30, EMO[o.b] || '🐾', 80, '#000', { w: 900 }); const tt = T(this, 0, 60, e ? fmtT((e - Date.now()) / 1000) : has(feed) ? '눌러서 먹이 주기' : '배고파요', 22, e ? C.brown : hungry && has(feed) ? C.green : C.red, { w: 900 }); c.add([g, em, tt]); if (e) this.live(tt, e, () => { if (p.root.active && !p.root.closing) { tickAnimal(o); redraw(); } });
      if (hungry) { c.add(icon(this, 70, -70, feed, 56)); c.setSize(210, 210).setInteractive({ useHandCursor: true }).on('pointerup', () => { const er = feedOne(o, i); if (er) return toast(this, er); save(); audio.play(snd, { volume: 0.6 }); this.tweens.add({ targets: em, scale: 1.25, duration: 120, yoyo: true, onComplete: redraw }); }); }
      else this.tweens.add({ targets: em, y: em.y - 6, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      p.content.add(c); });
    const y1 = top + 340 + (rows - 1) * 240 + 180;
    p.content.add(T(this, 0, y1, `${ITEMS[feed].n} ${this.d.items[feed] || 0}개 있음${o.ready ? ` · 다 된 ${ITEMS[it].n} ${o.ready}개는 건물을 눌러 거둬요` : ''}`, 24, C.ink, { w: 900, wrap: 820 }));
    p.content.add(btn(this, 0, y1 + 120, 360, 100, '모두 먹이 주기', () => { const n = feedAll(o); if (!n) return toast(this, has(feed) ? '모두 배불러요' : `${iga(ITEMS[feed].n)} 없어요 · 사료 공장에서 만들어요`); save(); audio.play(snd, { volume: 0.6 }); redraw(); }, { size: 26, style: 'green' }));
    /* 우리 업그레이드 (APUP): 지금 단계 · 다음 효과 · 레벨이 모자라면 잠금 글 */
    const ul = o.up || 0, top5 = ul >= APUP.max, need = top5 ? 0 : APUP.lvNeed(o.b, ul), lock = !top5 && this.d.lv < need, cut = Math.round((1 - APUP.k(ul)) * 100);
    p.content.add(T(this, 0, y1 + 240, `우리 업그레이드 ${ul}/${APUP.max}단계 · ${B.animal} ${heads(o)}마리${cut ? ` · 시간 -${cut}%` : ''}${top5 ? '' : ` → 다음: ${APUP.say(ul)}`}`, 22, C.brown, { w: 900, wrap: 840 }));
    p.content.add(btn(this, 0, y1 + 320, 400, 84, top5 ? '최고 단계 ✔' : lock ? `🔒 레벨 ${need}에 열려요` : '🐾 우리 업그레이드', () => { if (top5) return; if (lock) return toast(this, `레벨 ${need}이 되면 ${APUP.say(ul)} 업그레이드를 할 수 있어요`, H / 2); p.close(); this.costPanel(`${B.n} 업그레이드`, APUP.say(ul), APUP.cost(o.b, ul), g => upgradeAnimal(o, g), () => this.animalUpDone(o)); }, { size: 26, style: top5 || lock ? 'cream' : 'gold' }));
  }
  /* 우리 업그레이드 완료 창 — 공장 완료 창(upDone)과 같은 모양 */
  animalUpDone(o) { const B = BUILDS[o.b], lv = o.up || 0, it = productOf(o.b), cut = Math.round((1 - APUP.k(lv)) * 100);
    audio.play('sfx_levelup', { volume: 0.7 }); this.town.drawObjs(); const p = popup(this, 800, 680, { onClose: () => this.animalPanel(o) });
    p.content.add(T(this, 0, -250, '업그레이드 완료!', 50, '#4E9BE8', { w: 900 })); p.content.add(icon(this, 0, -90, o.b, 220));
    p.content.add(T(this, 0, 60, `${B.n} ${lv}단계${lv >= APUP.max ? ' (최고)' : ''} · ${B.animal} ${heads(o)}마리`, 30, C.ink, { w: 900 }));
    p.content.add(T(this, 0, 116, APUP.steps[lv - 1] === 'n' ? `새 ${B.animal}이 왔어요 · 한 번에 ${heads(o)}개씩 거둬요` : `${ITEMS[it].n} ${fmtT(RECIPES[it].t)} → ${fmtT(animTime(it, o))} (-${cut}%)`, 26, C.green, { w: 900 }));
    p.content.add(btn(this, 0, 230, 360, 100, '좋아요!', () => p.close(), { size: 32 })); }
  infoPanel(o) { const B = BUILDS[o.b], p = popup(this, 800, 560); p.content.add(T(this, 0, -200, B.n, 44, C.ink, { w: 900 })); p.content.add(icon(this, 0, -60, o.b, 200)); p.content.add(T(this, 0, 80, B.give ? `주민 ${B.give}명이 살아요` : B.cap ? `인구 상한 +${B.cap}` : '', 26, C.dim, { w: 900 }));
    p.content.add(T(this, 0, 180, '건물을 꾹 누르면 옮기거나 돌릴 수 있어요', 24, C.dim, { w: 900 })); }
  // ── 건설
  buildPanel(tab = 'make', page = 0) {
    const TABS = [['make', '생산'], ['town', '마을'], ['deco', '장식']], kinds = { make: ['field', 'factory', 'animal', 'mine', 'harbor', 'airport'], town: ['house', 'public', 'museum', 'market', 'wedding', 'event', 'zoo', 'exhibit'], deco: ['deco'] };
    /* 짓기 퀘스트: 지금 실제로 지어야 하는 건물(buildStep — 인구가 모자라면 집, 상한에 걸리면 공공건물)이 있는 탭 · 쪽으로 바로 (v0.20: 빵집이 인구에 막히면 갈 곳이 없던 문제) */
    const auto = arguments.length === 0, qgl = quest() && !questDone() ? quest().goal : null, qg = this.questBuild(), st = qg ? buildStep(qg) : null, hk = st ? st.k : qgl && qgl.deco ? this.decoPick() : null;   /* 짓기 퀘스트 + 만들 건물이 아직 없는 생산 퀘스트(광산 · 빵집 …)도 (QA 1129-13) */
    if (auto && hk) tab = Object.keys(kinds).find(t => kinds[t].includes(BUILDS[hk].k)) || 'make'; else if (auto && qgl && qgl.deco) tab = 'deco';
    const owned = k => ((this.d.lim || {})[k] || 0) > 0, per = 12, all = Object.entries(BUILDS).filter(([k, B]) => kinds[tab].includes(B.k) && (!B.lim || owned(k)) && !(B.oad === 'owner' && !oadOn())).sort((a, b) => (owned(b[0]) ? 1 : 0) - (owned(a[0]) ? 1 : 0) || a[1].lv - b[1].lv);
    if (auto && hk) page = Math.max(0, Math.floor(all.findIndex(([k]) => k === hk) / per));
    const pages = Math.ceil(all.length / per), list = all.slice(page * per, page * per + per);
    const p = popup(this, 1020, 1640, { full: '건설' }), top = -760; p.content.add(T(this, 0, top + 30, '건설', 46, C.ink, { w: 900 }));
    TABS.forEach(([t, n], k) => p.content.add(btn(this, (k - 1) * 300, top + 110, 270, 80, n, () => { if (t !== tab) { p.close(); this.buildPanel(t, 0); } }, { size: 28, style: t === tab ? 'gold' : 'cream' })));
    if (hk && hk !== qg && tab !== 'deco') p.content.add(T(this, 0, top + 172, st.chain.length > 1 ? `${BUILDS[qg].n}: 인구 ${BUILDS[qg].pop}명 필요 → 먼저 ${BUILDS[hk].n}(인구 상한), 그다음 집을 지어요` : `${BUILDS[qg].n}: 인구 ${BUILDS[qg].pop}명 필요 → 먼저 ${BUILDS[hk].n}을(를) 지어요`, 22, '#C8762A', { w: 900 }));
    if (tab === 'deco') p.content.add(T(this, 0, top + 170, `매력 ${joy()} · 주문 코인 +${Math.round(joyBonus() * 100)}%`, 24, '#E8507A', { w: 900 }));
    list.forEach(([k, B], i) => { const x = -340 + (i % 3) * 340, y = top + 330 + Math.floor(i / 3) * 290, why = canBuild(k), cc = this.add.container(x, y), g = this.add.graphics(); g.fillStyle(why ? 0xEEE6DC : 0xFFFBF2, 1).fillRoundedRect(-155, -130, 310, 260, 26).lineStyle(3, why ? 0xD8C8B8 : 0x5AAE3C, 1).strokeRoundedRect(-155, -130, 310, 260, 26);
      cc.add([g, icon(this, 0, -46, k === 'field' ? 'soil' : k === 'mine' ? 'mine_b' : k, 150), T(this, 0, 52, B.n, 24, C.ink, { w: 900 }), T(this, 0, 86, why || (B.lim ? (B.oad === 'owner' ? '👑 소장자 전용 · 무료 · 겉모습만' : B.oad ? `✨ 특별 장식 · ${this.d.lim[k]}개 보관 중` : `🎁 계절 한정 · ${this.d.lim[k]}개 보관 중 · 무료`) : '') || `🪙${costOf(k)}${B.give ? ` · 주민 +${B.give}` : B.cap ? ` · 상한 +${B.cap}` : B.joy ? ` · 매력 +${B.joy}` : ''}${siteNeed(k) ? ' · 🧱자재' : ''}`, 18, why ? C.red : C.brown, { w: 800, wrap: 290 }), ...(B.pop && (!why || why.startsWith('코인')) ? [T(this, 0, 112, `👥 인구 ${B.pop}명 필요 ✓`, 16, C.green, { w: 800 })] : [])]); if (why) cc.list[1].setAlpha(0.5);
      if (k === qg && hk !== qg) cc.add(T(this, 0, -112, '📜 퀘스트', 18, '#C8762A', { w: 900 }));
      if (k === hk) { const hl = this.add.graphics(); hl.lineStyle(8, 0xFFD23A, 1).strokeRoundedRect(-160, -135, 320, 270, 30); cc.add(hl); this.tweens.add({ targets: hl, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 }); cc.add(T(this, 120, 100, '👆', 64, '#000', { w: 900 })); }
      cc.setSize(310, 260).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (why && k === qg && hk !== qg) { toast(this, why); p.close(); return this.buildPanel(); }   /* 막힌 퀘스트 건물 → 먼저 지을 건물 쪽으로 */ if (why) return toast(this, why); p.close(); this.startBuild(k); }); p.content.add(cc); });
    if (pages > 1) { p.content.add(btn(this, -200, 720, 200, 80, '◀', () => { if (page > 0) { p.close(); this.buildPanel(tab, page - 1); } }, { size: 30, style: 'cream' })); p.content.add(T(this, 0, 720, `${page + 1} / ${pages}`, 28, C.ink, { w: 900 })); p.content.add(btn(this, 200, 720, 200, 80, '▶', () => { if (page < pages - 1) { p.close(); this.buildPanel(tab, page + 1); } }, { size: 30, style: 'cream' })); }
  }
  go(key, data) { this.scene.stop(); this.town.scene.start(key, data); }
  // 마을 놀이: 샘의 밭 퍼즐(3매치) · 한스의 공방(머지) · 이안의 마을 순찰(숨은그림찾기)
  // 마을 놀이: 마을 화면 위에서 바로 (다른 화면으로 넘어가지 않음)
  miniPanel() { const p = popup(this, 900, 960, { full: '마을 놀이' }); p.content.add(T(this, 0, -344, `오늘 ${miniLeft()}번 남음 · 놀이마다 코인 · 경험치 · 호감도를 받아요`, 24, C.dim, { w: 900 }));
    const GAMES = [{ n: '샘의 참새 쫓기', who: 'sam', d: '내 밭에 내려앉는 참새를 눌러서 · 문질러서 쫓아요. 지킨 밭은 다음 수확이 1개 더!', go: () => this.spBegin() },
      { n: '한스의 물길 잇기', who: 'hans', d: '물길 조각을 돌려 댐에서 밭까지 물을 이어요. 물 댄 밭은 빨리 자라요!', go: () => this.wtBegin() }, { n: '이안의 마을 순찰', who: 'ian', d: '마을 곳곳에 숨은 불량배와 잃어버린 물건을 찾아요. 찾은 물건은 주인이 보답해요!', go: () => this.ptBegin() }];
    GAMES.forEach((G, i) => { const y = -190 + i * 230, g = this.add.graphics(); g.fillStyle(G.soon ? 0xF1EBE2 : 0xFFF6E0, 1).fillRoundedRect(-410, y - 100, 820, 200, 30).lineStyle(3, G.soon ? 0xDDD3C6 : 0xE8C27A, 1).strokeRoundedRect(-410, y - 100, 820, 200, 30); p.content.add(g);
      const f = this.add.image(-330, y + 6, G.who); f.setScale(184 / f.height); if (G.soon) f.setAlpha(0.55); p.content.add(f);
      p.content.add(T(this, -220, y - 40, G.n, 34, G.soon ? C.dim : C.ink, { ox: 0, w: 900 })); p.content.add(T(this, -220, y + 22, G.d, 21, C.dim, { ox: 0, w: 800, wrap: 400, align: 'left' }));
      if (G.soon) p.content.add(T(this, 310, y, '곧 열려요', 26, C.dim, { w: 900 })); else p.content.add(btn(this, 306, y, 184, 96, '시작하기', () => { if (miniLeft() <= 0) return toast(this, '오늘은 다 했어요 · 내일 또 해요'); p.close(); G.go(); }, { size: 30, style: 'green' })); });
  }
  // 마을의 화물칸을 눌러 바로 싣기 (1번 기차)
  loadCarAt(k, ti = 0) { const t = trainN(ti), c = t && t.cars[k]; if (!c) return; if (c.done) return toast(this, '이미 실었어요', H / 2); const r = loadCar(k, ti); if (!r) { this.itemInfo(c.it); return toast(this, `${ITEMS[c.it].n} ${c.n}개가 필요해요`, H * 0.3); }
    onTrainCar(); save(); audio.play('sfx_drop', { volume: 0.7 }); this.fly(this.town.screenTrain ? this.town.screenTrain() : [W / 2, H / 2], 'coin', rewardText(c.r)); this.refresh(); this.levelUps(r.ups); if (!r.left) this.town.drawStation(); else this.town.tick(); }
  // 컷씬 띠 (위아래 검은 띠 + 가운데 큰 글자)
  cutBars(on, msg) { if (this.cut) { this.cut.destroy(); this.cut = null; } if (!on) { this.spUi = null; return; } this.spUi = true; const c = this.cut = this.add.container(0, 0).setDepth(1400), t1 = this.add.rectangle(W / 2, -60, W, 160, 0x000000, 0.85), t2 = this.add.rectangle(W / 2, H + 60, W, 160, 0x000000, 0.85);
    c.add([t1, t2]); this.tweens.add({ targets: t1, y: 80, duration: 350 }); this.tweens.add({ targets: t2, y: H - 80, duration: 350 }); if (msg) { const m = T(this, W / 2, H * 0.22, msg, 60, '#FFFFFF', { w: 900 }).setStroke('#3E2A14', 12).setScale(0.3); c.add(m); this.tweens.add({ targets: m, scale: 1, duration: 420, ease: 'Back.easeOut' }); } }
  // ── 샘의 참새 쫓기 화면 (마을 위)
  spBegin() { audio.play('sfx_tap'); this.spUi = true; this.spBack = pushBack(() => { if (this.spSt) this.spSt.end = 0; return true; }); this.spSt = spOpen(this, r => { this.spBack(); this.spSt = null; this.spResult(r); }); }
  spHideBottom() {}
  // ── 이안의 마을 순찰
  ptBegin() { audio.play('sfx_tap'); this.spUi = true; const back = pushBack(() => true); ptOpen(this, r => { back(); this.spUi = null; this.ptResult(r); }); }
  ptResult(r) { const s = this.d; let ups = [], rw = null, love = 0;
    if (r.win) { const x = miniDone(4 + r.stars * 4); rw = x.r; ups = x.ups; if (!s.spouse) { love = 10 + r.stars * 8; s.love.ian = Math.min(HEARTS * HEART_PTS, s.love.ian + love); } s.gems += r.lost.length; } else miniDone(Math.min(4, r.found));
    save(); this.refresh();
    const p = popup(this, 900, 900, { size: 'M' }); audio.play(r.win ? 'sfx_levelup' : 'sfx_error', { volume: 0.7 });
    p.content.add(T(this, 0, -380, r.win ? '순찰 완료!' : '시간이 다 됐어요', 42, C.ink, { w: 900 })); [0, 1, 2].forEach(i => p.content.add(T(this, (i - 1) * 80, -300, '★', 64, i < r.stars ? C.gold : '#D8CFC2', { w: 900 })));
    const ian = this.add.image(-260, -80, 'ian'); ian.setScale(300 / ian.height); p.content.add(ian);
    p.content.add(T(this, 80, -150, `찾은 것 ${r.found}/${r.total}`, 32, C.ink, { w: 900 }));
    if (r.win) { p.content.add(T(this, 80, -90, r.lost.length ? `물건 주인들이 고마워하며 💎${r.lost.length}를 줬어요` : '', 22, C.dim, { w: 900, wrap: 480 })); p.content.add(T(this, 80, 0, rewardText(rw) + (love ? `  ❤️+${love}` : ''), 30, C.brown, { w: 900, wrap: 480 })); }
    p.content.add(T(this, 0, 180, r.win ? '"덕분에 마을이 평화로워졌습니다, 공주님."' : '"놓친 녀석들은 다음 순찰 때 꼭 잡겠습니다."', 26, C.dim, { w: 900 }));
    p.content.add(btn(this, 0, 320, 360, 100, '좋아요', () => { p.close(); this.levelUps(ups); if (r.win) roundEnd(); }, { size: 32, style: 'green' })); }
  // ── 한스의 물길 잇기
  wtBegin() { audio.play('sfx_tap'); const lv = (this.d.hansLv || 0) + 1; this.spUi = true; let st = null; const back = pushBack(() => { return true; });
    st = wtOpen(this, lv, r => { back(); this.spUi = null; this.wtResult(r); }); }
  wtResult(r) { const s = this.d; let ups = [], rw = null, love = 0, sped = 0;
    if (r.win) { s.hansLv = (s.hansLv || 0) + 1; const x = miniDone(4 + r.stars * 4); rw = x.r; ups = x.ups; if (!s.spouse) { love = 10 + r.stars * 8; s.love.hans = Math.min(HEARTS * HEART_PTS, s.love.hans + love); }
      const grow = s.objs.filter(o => o.b === 'field' && o.crop && o.at > Date.now()).sort((a, b) => b.at - a.at); for (const f of grow.slice(0, r.fields * 2)) { f.at = Date.now() + (f.at - Date.now()) * 0.4; sped++; } }
    else miniDone(0);
    save(); this.refresh(); this.town.drawObjs();
    const p = popup(this, 900, 900, { size: 'M' }); audio.play(r.win ? 'sfx_levelup' : 'sfx_error', { volume: 0.7 });
    p.content.add(T(this, 0, -380, r.win ? `물길 ${r.level}단계 성공!` : '아쉬워요!', 42, C.ink, { w: 900 })); [0, 1, 2].forEach(i => p.content.add(T(this, (i - 1) * 80, -300, '★', 64, i < r.stars ? C.gold : '#D8CFC2', { w: 900 })));
    const hans = this.add.image(-260, -80, 'hans'); hans.setScale(300 / hans.height); p.content.add(hans);
    if (r.win) { p.content.add(T(this, 80, -150, `물 댄 밭 ${r.fields}곳`, 32, C.ink, { w: 900 })); p.content.add(T(this, 80, -90, sped ? `자라는 밭 ${sped}칸이 60% 빨리 자라요` : '다음에 심는 작물도 쑥쑥 자랄 거예요', 22, C.dim, { w: 900, wrap: 480 })); p.content.add(T(this, 80, 0, rewardText(rw) + (love ? `  ❤️+${love}` : ''), 30, C.brown, { w: 900, wrap: 480 })); }
    else p.content.add(T(this, 80, -100, '이동을 다 썼어요\n다음엔 더 적게 돌려 봐요', 30, C.ink, { w: 900 }));
    p.content.add(T(this, 0, 180, r.win ? '"역시 공주님! 물길이 시원하게 뚫렸어요."' : '"괜찮아요, 다시 하면 돼요!"', 26, C.dim, { w: 900 }));
    p.content.add(btn(this, 0, 320, 360, 100, '좋아요', () => { p.close(); this.levelUps(ups); if (r.win) roundEnd(); }, { size: 32, style: 'green' })); }
  spResult(r) { this.spUi = null; add('wheat', r.wheat * 2); add('corn', r.corn * 2);
    const score = r.chased, { r: rw, ups } = miniDone(Math.min(20, score)), s = this.d; let love = 0; if (!s.spouse) { love = Math.min(40, 6 + score * 2); s.love.sam = Math.min(HEARTS * HEART_PTS, s.love.sam + love); } save(); this.refresh();
    const p = popup(this, 900, 900, { size: 'M' }), star = r.lost === 0 ? 3 : r.lost <= 2 ? 2 : 1; audio.play(star === 3 ? 'sfx_levelup' : 'sfx_coin', { volume: 0.8 });
    p.content.add(T(this, 0, -380, star === 3 ? '밭을 완벽하게 지켰어요!' : '참새 쫓기 끝!', 42, C.ink, { w: 900 })); [0, 1, 2].forEach(i => p.content.add(T(this, (i - 1) * 80, -300, '★', 64, i < star ? C.gold : '#D8CFC2', { w: 900 })));
    const sam = this.add.image(-260, -80, 'sam'); sam.setScale(300 / sam.height); p.content.add(sam);
    p.content.add(T(this, 80, -170, `쫓은 참새 ${score}마리`, 32, C.ink, { w: 900 })); p.content.add(T(this, 80, -110, `지킨 밭 ${r.kept}/${r.total}칸`, 30, r.lost ? C.brown : C.green, { w: 900 }));
    p.content.add(T(this, 80, -40, `지킨 밭에서 밀 ${r.wheat * 2} · 옥수수 ${r.corn * 2}개를 거뒀어요`, 22, C.dim, { w: 900 })); p.content.add(T(this, 80, 40, rewardText(rw) + (love ? `  ❤️+${love}` : ''), 30, C.brown, { w: 900, wrap: 480 }));
    p.content.add(T(this, 0, 180, star === 3 ? '"역시 공주님! 참새들이 다 도망갔어요!"' : '"휴, 덕분에 밭이 무사해요!"', 26, C.dim, { w: 900 }));
    p.content.add(btn(this, 0, 320, 360, 100, '좋아요', () => { p.close(); this.levelUps(ups); if (star >= 2) roundEnd(); }, { size: 32, style: 'green' })); }
  startBuild(k) { this.town.startPlace(k, null); this.placeUi(k); this.guide(); }
  startMove(o) { this.town.startPlace(o.b, o); this.placeUi(o.b, o); }
  placeUi(k, moving) {
    this.placeBar?.destroy(); const c = this.placeBar = this.add.container(W / 2, H - 330).setDepth(500), g = this.add.graphics(); g.fillStyle(0x3E2A14, 0.9).fillRoundedRect(-420, -80, 840, 160, 40); c.add(g);
    c.add(T(this, -380, -40, moving ? '끌어서 옮겨요' : `${BUILDS[k].n} · 끌어서 자리를 골라요`, 26, '#FFFFFF', { ox: 0, w: 900 }));
    this.okB = btn(this, 230, 20, 200, 90, '✓ 확인', () => this.placeOk2(k, moving), { size: 30, style: 'green' }); c.add(this.okB); c.add(btn(this, -200, 20, 200, 90, '✗ 취소', () => { this.town.endPlace(); c.destroy(); this.placeBar = null; }, { size: 28, style: 'cream' }));
    if (!['field', 'road', 'path'].includes(k)) c.add(btn(this, 15, 20, 180, 90, '↻ 회전', () => { audio.play('sfx_tap', { volume: 0.6 }); this.town.flipGhost(); }, { size: 26, style: 'cream' }));   // 타운십처럼 놓을 때 방향 바꾸기 (쿼터뷰라 좌우 뒤집기)
    this.zones.push(this.pz = { x: W / 2 - 420, y: H - 410, w: 840, h: 160 });
  }
  placeOk(ok) { if (this.okB) this.okB.setAlpha(ok ? 1 : 0.5); if (this.gHand) this.guide(); }
  placeOk2(k, moving) {
    const t = this.town; if (!t.ghostOk) return toast(this, '여기엔 놓을 수 없어요', H / 2); const gx = t.ghost.gx, gy = t.ghost.gy;
    if (moving) { moving.x = gx; moving.y = gy; moving.flip = t.ghostFlip || undefined; }
    else { const why = canBuild(k); if (why) return toast(this, why); const B = BUILDS[k]; this.d.coins -= costOf(k); if (B.lim) this.d.lim[k]--; const o = { id: ++this.d.seq, b: k, x: gx, y: gy }; if (t.ghostFlip) o.flip = true; o.site = newSite(k); if (o.site) this.time.delayedCall(300, () => toast(this, '🏗 공사장이 생겼어요 · 눌러서 벽돌·유리·석판을 채우면 완성!', H / 2)); if (B.k === 'factory') { o.q = []; o.done = []; } if (B.k === 'animal') { o.s = [0, 0, 0]; o.ready = 0; } if (k === 'field') o.crop = null; this.d.objs.push(o); progress('build', k); gainXp(B.k === 'field' ? 1 : 5); audio.play('sfx_build', { volume: 0.7 }); }
    save(); t.endPlace(); this.placeBar.destroy(); this.placeBar = null; this.zones = this.zones.filter(z => z !== this.pz); this.refresh();
    if (!moving && (k === 'field' || BUILDS[k].k === 'deco') && canBuild(k) === null) this.startBuild(k);   // 밭 · 장식은 이어서 여러 개   // 밭은 이어서 여러 칸
  }
  // ── 주문 게시판
  ordersPanel() {
    fillOrders(); const bar = oadOn() && (this.d.oBoost || canAd('boost') || goldPrice('boost')) ? 150 : 0, p = popup(this, 1020, 1500 + bar, { full: '주문 게시판' }), top = -700 - bar / 2;
    if (bar) { if (this.d.oBoost) { const g = this.add.graphics(); g.fillStyle(0xFFF1C9, 1).fillRoundedRect(-430, top + 128, 860, 84, 42).lineStyle(4, 0xF0B65A, 1).strokeRoundedRect(-430, top + 128, 860, 84, 42); p.content.add([g, T(this, 0, top + 170, '✨ 다음 주문 보상 +50% 준비됨 · 배달만 하면 돼요', 26, C.brown, { w: 900 })]); }
      else this.adRow(p, top + 160, 'boost', '보상 +50%', () => { this.d.oBoost = true; }, () => { if (p.root.active && !p.root.closing) { p.close(); this.ordersPanel(); } }, '다음 주문 1건'); } p.content.add(T(this, 0, top + 30, '주문 게시판', 46, C.ink, { w: 900 })); p.content.add(T(this, 0, top + 84, '마을 사람들의 부탁 · 매달 7·14·21·28일엔 브룩의 큰 주문', 22, C.dim, { w: 900 }));
    this.d.orders.forEach((o, i) => { const x = -245 + (i % 2) * 490, y = top + 300 + bar + Math.floor(i / 2) * 420, cc = this.add.container(x, y), g = this.add.graphics(), wait = o.at > Date.now(), ok = !wait && Object.entries(o.items).every(([k, n]) => has(k, n));
      g.fillStyle(o.brook ? 0xFFF1C9 : 0xFFFBF2, 1).fillRoundedRect(-225, -195, 450, 390, 30).lineStyle(o.brook ? 6 : 3, o.brook ? 0xF0B65A : ok ? 0x5AAE3C : 0xD8C8B8, 1).strokeRoundedRect(-225, -195, 450, 390, 30); cc.add(g);
      if (wait) { cc.add(T(this, 0, -20, '새 주문을 기다려요', 26, C.dim, { w: 900 })); cc.add(T(this, 0, 30, fmtT((o.at - Date.now()) / 1000), 24, C.brown, { w: 900 })); p.content.add(cc); return; }
      const f = this.add.image(-160, -130, o.face); f.setScale(110 / f.height); f.setCrop(0, 0, f.width, f.height * 0.75); cc.add(f); cc.add(T(this, -90, -150, CHARS[o.face] + (o.brook ? ' ★' : ''), 24, C.ink, { ox: 0, w: 900 }));
      Object.entries(o.items).forEach(([k, n], j, arr) => { const ix = (j - (arr.length - 1) / 2) * 130; cc.add(itemIc(this, ix, -20, k, 90)); const hv = this.d.items[k] || 0; cc.add(T(this, ix, 44, `${hv}/${n}`, 22, hv >= n ? C.green : C.red, { w: 900 })); });
      cc.add(T(this, 0, 100, `🪙${o.coins}  ⭐${o.xp}${o.tools ? `  🧰${o.tools}` : ''}${o.bm ? '  🧱1' : ''}`, 26, C.brown, { w: 900 }));
      cc.add(btn(this, 60, 160, 260, 70, '배달하기', () => { const r = doOrder(i); if (!r) return toast(this, '물건이 모자라요'); const pk = onOrder(); if (pk) this.time.delayedCall(900, () => toast(this, '📦 스티커 팩을 받았어요! (이벤트 → 스티커)', H / 2)); save(); audio.play('sfx_order', { volume: 0.7 }); audio.buzz([20, 40, 20]); p.close(); this.fly([W / 2, H / 2], 'coin', `+${r.o.coins}${r.o.bonusC ? ` (+${r.o.bonusC} 매력)` : ''}${r.o.boostC ? ` (+${r.o.boostC} 보너스)` : ''}`); this.refresh(); this.levelUps(r.ups); this.ordersPanel(); }, { size: 24, style: ok ? 'green' : 'cream' }));
      cc.add(btn(this, -160, 160, 90, 70, '🗑', () => { dropOrder(i); save(); p.close(); this.ordersPanel(); }, { size: 24, style: 'cream' })); p.content.add(cc); });
  }
  // ── 기차
  trainPanel(ti = 0) {
    const t = trainN(ti); if (!t) return toast(this, '기차는 레벨 2에 다니기 시작해요', H / 2);
    const p = popup(this, 1000, 1000, { full: '왕국 기차' }); p.content.add(T(this, 0, -430, '왕국 기차', 46, C.ink, { w: 900 }));
    TRAINS.forEach((lv, k) => { const on = k === ti, lock = this.d.lv < lv; p.content.add(btn(this, (k - 1) * 290, -350, 260, 70, lock ? `🔒 레벨 ${lv}` : `${k + 1}번 기차`, () => { if (lock || on) return; p.close(); this.trainPanel(k); }, { size: 24, style: on ? 'gold' : 'cream' })); });
    if (t.away) { p.content.add(icon(this, 0, -150, 'loco', 260)); p.content.add(T(this, 0, 50, '성에 물건을 배달하는 중이에요', 30, C.ink, { w: 900 })); p.content.add(this.live(T(this, 0, 110, `돌아오기까지 ${fmtT((t.back - Date.now()) / 1000)}`, 28, C.brown, { w: 900 }), t.back, () => { if (p.root.active && !p.root.closing) this.again(p, () => this.trainPanel(ti)); }, x => `돌아오기까지 ${fmtT(x)}`)); return; }
    p.content.add(T(this, 0, -282, '칸마다 물건을 실어요 · 다 채우면 성으로 떠나요', 24, C.dim, { w: 900 }));
    if (oadOn()) { if (t.boost) p.content.add(T(this, 0, 340, '✨ 이 기차의 남은 칸 보상 +50% 적용 중', 26, '#C8762A', { w: 900 })); else if (canAd('boost') || goldPrice('boost')) this.adRow(p, 336, 'boost', '보상 +50%', () => { t.boost = true; }, () => { if (p.root.active && !p.root.closing) { p.close(); this.trainPanel(ti); } }, '이 기차의 남은 칸'); }   /* 원어데이: 광고 보고 기차 보상 +50% */
    t.cars.forEach((c, k) => { const x = (k - 1) * 310, y = -60, g = this.add.graphics(), hv = this.d.items[c.it] || 0, ok = !c.done && hv >= c.n; g.fillStyle(c.done ? 0xE3F5DA : 0xFFFBF2, 1).fillRoundedRect(x - 140, y - 190, 280, 380, 28).lineStyle(3, ok ? 0x5AAE3C : 0xD8C8B8, 1).strokeRoundedRect(x - 140, y - 190, 280, 380, 28); p.content.add(g);
      p.content.add(itemIc(this, x, y - 100, c.it, 110)); p.content.add(T(this, x, y - 20, `${ITEMS[c.it].n} ${c.n}개`, 24, C.ink, { w: 900 })); p.content.add(T(this, x, y + 16, c.done ? '실음 ✓' : `${hv}/${c.n}`, 22, c.done ? C.green : hv >= c.n ? C.green : C.red, { w: 900 })); p.content.add(T(this, x, y + 64, rewardText(t.boost && !c.done ? boostR(c.r) : c.r), 22, t.boost && !c.done ? '#C8762A' : C.brown, { w: 800, wrap: 260 }));
      if (!c.done && !ok) { const gg = carGem(k, ti); p.content.add(btn(this, x, y + 230, 220, 70, `💎${gg} 바로 채우기`, () => { const r = loadCar(k, ti, true); if (!r) return toast(this, '보석이 모자라요'); onTrainCar(); save(); audio.play('sfx_drop', { volume: 0.7 }); p.close(); this.refresh(); this.levelUps(r.ups); if (!r.left) { this.town.drawStation(); this.trainPanel(ti); } else this.town.tick(); }, { size: 20, style: 'rose' })); }
      if (!c.done) p.content.add(btn(this, x, y + 140, 220, 80, '싣기', () => { const r = loadCar(k, ti); if (!r) return toast(this, '물건이 모자라요'); const bmk = Object.keys(this.d.trains ? (this.d.trains[ti].cars[k].bm || {}) : {})[0]; if (bmk) this.time.delayedCall(350, () => this.fly([W / 2, H / 2], bmk, `+1 ${ITEMS[bmk].n}`)); onTrainCar(); save(); audio.play('sfx_drop', { volume: 0.7 }); p.close(); this.refresh(); this.levelUps(r.ups); if (!r.left) { this.town.drawStation(); this.trainPanel(ti); } else this.town.tick(); }, { size: 26, style: ok ? 'green' : 'cream' })); });
  }
  // ── 비행기 주문
  planePanel() {
    const pl = plane(), p = popup(this, 1000, 1300, { full: '공항 · 이웃 왕국 화물' }), top = -600; p.content.add(T(this, 0, top + 30, '공항 · 이웃 왕국 화물', 44, C.ink, { w: 900 }));
    if (pl.away) { p.content.add(icon(this, 0, top + 300, 'plane', 300)); p.content.add(T(this, 0, top + 520, '이웃 왕국으로 날아가는 중', 32, C.ink, { w: 900 })); p.content.add(T(this, 0, top + 580, `다음 비행기까지 ${fmtT((pl.back - Date.now()) / 1000)}`, 28, C.brown, { w: 900 })); return; }
    p.content.add(T(this, 0, top + 90, `칸마다 보상 · 6칸을 다 채우면 ${rewardText(PLANE_BONUS)} 더!`, 24, C.dim, { w: 900 }));
    pl.crates.forEach((c, i) => { const x = -300 + (i % 3) * 300, y = top + 340 + Math.floor(i / 3) * 420, hv = this.d.items[c.it] || 0, ok = !c.done && hv >= c.n, g = this.add.graphics(); g.fillStyle(c.done ? 0xE3F5DA : 0xFFFBF2, 1).fillRoundedRect(x - 135, y - 180, 270, 380, 26).lineStyle(3, ok ? 0x5AAE3C : 0xD8C8B8, 1).strokeRoundedRect(x - 135, y - 180, 270, 380, 26); p.content.add(g);
      p.content.add(icon(this, x, y - 110, 'crate', 90)); p.content.add(itemIc(this, x, y - 40, c.it, 90)); p.content.add(T(this, x, y + 30, `${ITEMS[c.it].n} ${c.n}`, 22, C.ink, { w: 900 })); p.content.add(T(this, x, y + 64, c.done ? '실음 ✓' : `${hv}/${c.n}`, 22, c.done || hv >= c.n ? C.green : C.red, { w: 900 }));
      if (!c.done) p.content.add(btn(this, x, y + 140, 200, 76, '싣기', () => { const r = loadCrate(i); if (!r) return toast(this, '물건이 모자라요'); onTrainCar(); save(); audio.play(r.all ? 'sfx_levelup' : 'sfx_drop', { volume: 0.7 }); p.close(); this.refresh(); this.levelUps(r.ups); if (r.all) toast(this, '✈ 화물을 모두 채웠어요! 보너스를 받았어요', H / 2); else this.planePanel(); }, { size: 24, style: ok ? 'green' : 'cream' })); });
  }
  // ── 항구 무역
  harborPanel() {
    const v = voyage(), back = voyageBack(); if (back) { save(); audio.play('sfx_whistle', { volume: 0.7 }); this.refresh(); return toast(this, `배가 돌아왔어요! ${Object.entries(back).map(([k, n]) => `${ITEMS[k].n} ${n}`).join(' · ')}`, H / 2); }
    const p = popup(this, 1000, 1300, { full: '항구 무역' }), top = -610; p.content.add(T(this, 0, top + 30, '항구 무역', 46, C.ink, { w: 900 }));
    if (v) { p.content.add(icon(this, 0, top + 300, 'harbor', 320)); p.content.add(T(this, 0, top + 520, `${VOYAGES[v.i].n}에 가는 중`, 34, C.ink, { w: 900 })); p.content.add(this.live(T(this, 0, top + 580, `돌아오기까지 ${fmtT((v.back - Date.now()) / 1000)}`, 28, C.brown, { w: 900 }), v.back, null, x => `돌아오기까지 ${fmtT(x)}`)); return; }
    p.content.add(T(this, 0, top + 90, '물건을 실어 보내면 먼 섬의 진귀한 물건을 가져와요', 24, C.dim, { w: 900 }));
    p.content.add(btn(this, 0, top + 1160, 460, 100, '🏝 섬 원정 가기', () => { p.close(); this.go('Island'); }, { size: 30, style: 'green' }));
    VOYAGES.forEach((V, i) => { const y = top + 280 + i * 300, lock = this.d.lv < V.lv, g = this.add.graphics(); g.fillStyle(lock ? 0xEEE6DC : 0xFFFBF2, 1).fillRoundedRect(-460, y - 130, 920, 260, 28); p.content.add(g);
      const cargo = {}; Object.entries(this.d.items).filter(([k, n]) => n >= 3 && !ITEMS[k].rare && !['pickaxe', 'dynamite'].includes(k)).sort((a, b) => b[1] - a[1]).slice(0, V.need).forEach(([k]) => { cargo[k] = 3; });
      p.content.add(T(this, -420, y - 90, `${V.n} · ${fmtT(V.t)}`, 30, lock ? C.dim : C.ink, { ox: 0, w: 900 })); p.content.add(T(this, -420, y - 45, lock ? `레벨 ${V.lv}에 열려요` : `가져올 것: ${V.loot.map(k => ITEMS[k].n).join(' · ')}`, 20, C.dim, { ox: 0, w: 800 }));
      V.loot.forEach((k, j) => p.content.add(icon(this, 260 + j * 80, y - 70, k, 64)));
      const ck = Object.keys(cargo), ok = !lock && ck.length >= V.need; ck.forEach((k, j) => { p.content.add(icon(this, -400 + j * 110, y + 40, k, 70)); p.content.add(T(this, -400 + j * 110, y + 90, '×3', 20, C.brown, { w: 900 })); });
      if (!lock) p.content.add(btn(this, 320, y + 50, 220, 90, ok ? '출항' : '물건 부족', () => { if (!ok) return toast(this, `물건 ${V.need}가지(3개씩)가 필요해요`); voyageSend(i, cargo); save(); audio.play('sfx_whistle', { volume: 0.7 }); p.close(); toast(this, `${V.n}로 출항했어요! ⛵`, H / 2); }, { size: 26, style: ok ? 'green' : 'cream' })); });
  }
  // ── 헛간
  barnPanel() {
    const its = Object.entries(this.d.items).filter(([, n]) => n > 0), sto = oadOn() && goldPrice('storage') && !storageOn(), hh = Math.max(740, 460 + Math.ceil(its.length / 5) * 200) + (sto ? 190 : 0), p = popup(this, 1000, hh, { full: '헛간' }), top = -hh / 2 + 50, cost = BARN.matCost(this.d.barnLv);
    p.content.add(T(this, 0, top + 30, '헛간', 46, C.ink, { w: 900 })); p.content.add(T(this, 0, top + 86, `${barnUsed()} / ${barnCap()} · 눌러서 한 개씩 팔아요 (보물 지도는 열기)`, 24, C.dim, { w: 900 }));
    const g0 = this.add.graphics(); g0.fillStyle(0xEEE6DC, 1).fillRoundedRect(-400, top + 112, 800, 22, 11).fillStyle(barnUsed() / barnCap() > 0.9 ? 0xE8352E : 0x5AAE3C, 1).fillRoundedRect(-400, top + 112, Math.max(22, 800 * Math.min(1, barnUsed() / barnCap())), 22, 11); p.content.add(g0);
    /* 헛간 규칙 안내 (테스터 시트 16): 같은 물건도 개수만큼 칸을 씀 — 타운십과 같은 규칙이라 그대로, 화면에 한 줄로 알려 줌 */ p.content.add(T(this, 0, top + 168, '같은 물건도 개수만큼 칸을 차지해요 · 모자라면 아래 「헛간 넓히기」로 늘려요', 21, C.brown, { w: 900 }));
    its.forEach(([k, n], i) => { const x = -380 + (i % 5) * 190, y = top + 290 + Math.floor(i / 5) * 200, cc = this.add.container(x, y), g = this.add.graphics(); g.fillStyle(0xFFFBF2, 1).fillRoundedRect(-85, -85, 170, 170, 22); cc.add([g, icon(this, 0, -14, k, 100), T(this, 0, 58, `${n}`, 26, C.ink, { w: 900 })]);
      cc.setSize(170, 170).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (!has(k)) return; add(k, -1); if (k === 'map') { const g2 = 15 + Math.floor(Math.random() * 16); this.d.gems += g2; save(); audio.play('sfx_levelup'); toast(this, `보물 지도를 따라가 💎${g2}을 찾았어요!`, H / 2); cc.list[2].setText(`${this.d.items[k] || 0}`); this.refresh(); return; } this.d.coins += ITEMS[k].v; save(); audio.play('sfx_coin', { volume: 0.5 }); cc.list[2].setText(`${this.d.items[k] || 0}`); this.refresh(); }); p.content.add(cc); });
    if (sto) { p.content.add(T(this, 0, -top - 300, '원어데이 골드 · 한 번 사면 계속 (기기를 바꿔도 그대로)', 22, C.dim, { w: 900 })); p.content.add(btn(this, 0, -top - 230, 520, 96, `창고 +${STORAGE_PLUS}칸 · ${goldLabel('storage')}`, async () => { const r = await buy('storage'); if (!r.ok) { const m = goldMsg(r); if (m) toast(this, m); return; } audio.play('sfx_build', { volume: 0.8 }); this.refresh(); toast(this, `헛간이 ${STORAGE_PLUS}칸 넓어졌어요!`, H / 2); if (p.root.active && !p.root.closing) { p.close(); this.barnPanel(); } }, { size: 28, style: 'gold' })); }
    else if (storageOn()) p.content.add(T(this, 0, -top - 150, `✔ 원어데이 창고 +${STORAGE_PLUS}칸 적용 중`, 22, C.green, { w: 900 }));
    p.content.add(btn(this, 0, -top - 70, 520, 100, `헛간 넓히기 +${BARN.step}`, () => { p.close(); this.costPanel('헛간 넓히기', `${barnCap()} → ${barnCap() + BARN.step}칸`, { coins: 0, mats: cost }, g => { const e = payCost({ mats: cost }, g); if (!e) this.d.barnLv++; return e; }, () => this.barnPanel()); }, { size: 28, style: 'gold' }));
  }
  // ── 땅 넓히기
  expand(gx, gy) {
    const z = zoneOf(gx, gy); if (!zoneNext(z)) return toast(this, '열린 땅 옆부터 넓힐 수 있어요', H / 2);
    const c = zoneCost(); this.costPanel('숲을 정리할까요?', '새 땅 5×5칸', c, g => { const e = payCost(c, g); if (e) return e; this.d.zones.push(z); progress('zone', 1); this.levelUps(gainXp(10)); this.town.drawGround(); this.town.drawObjs(); return null; }, null, 'forest');
  }
  matsPanel() { audio.play('sfx_tap', { volume: 0.6 }); const p = popup(this, 900, 720); p.content.add(T(this, 0, -290, '건축 재료', 44, C.ink, { w: 900 }));
    [['barn', '헛간 넓히기 · 공장 업그레이드', ['hammer', 'nails', 'paint']], ['land', '땅 넓히기', ['saw', 'planks', 'rope']]].forEach(([, n, ks], r) => { const y = -170 + r * 250; p.content.add(T(this, 0, y - 20, n, 26, C.brown, { w: 900 }));
      ks.forEach((k, j) => { const x = (j - 1) * 230; p.content.add([icon(this, x, y + 70, k, 110), T(this, x, y + 145, `${ITEMS[k].n} ${this.d.items[k] || 0}`, 26, C.ink, { w: 900 })]); }); });
    p.content.add(T(this, 0, 300, '주문 · 기차 · 수확 · 이벤트 보상으로 얻어요', 24, C.dim, { w: 900 })); }
  // 남은 시간을 1초마다 줄여서 보여 줌 (타운십처럼 실시간) · 0이 되면 onDone (창을 다시 그림)
  live(t, end, onDone, fmt = s => fmtT(s)) { (this.lives = this.lives || []).push({ t, end, onDone, fmt }); return t; }
  tickLive() { this.lives = (this.lives || []).filter(l => l.t.active); for (const l of [...this.lives]) { if (!l.t.active) continue; /* 앞 항목의 onDone 이 창을 다시 그려 이 글자가 지워졌을 수 있음 */ const s = (l.end - Date.now()) / 1000; if (s <= 0) { this.lives = this.lives.filter(x => x !== l); if (l.onDone) l.onDone(); } else l.t.setText(l.fmt(s)); } }
  // ── 물건 정보: 가진 수 · 얻는 곳 · 바로 가기 (메뉴를 찾아다니지 않게)
  itemInfo(k) { const I = ITEMS[k]; if (!I) return; audio.play('sfx_tap', { volume: 0.5 }); const p = popup(this, 900, 600), d = this.d, have = d.items[k] || 0;
    p.content.add(icon(this, -280, -150, k, 170)); p.content.add(T(this, -160, -200, I.n, 42, C.ink, { ox: 0, w: 900 })); p.content.add(T(this, -160, -140, `가진 수 ${have}개 · 팔면 🪙${I.v}`, 26, C.dim, { ox: 0, w: 800 }));
    let src = '', go = null, goN = '';
    const R0 = RECIPES[k], C0 = CROPS[k];
    if (C0) { src = d.lv >= C0.lv ? `밭에 심어요 · 자라는 시간 ${fmtT(cropTime(k))}` : `레벨 ${C0.lv}에 심을 수 있어요`; const f = d.objs.find(o => o.b === 'field' && !o.crop) || d.objs.find(o => o.b === 'field'); if (f && d.lv >= C0.lv) { goN = '밭으로 가기'; go = () => this.goTo(f, () => { if (!f.crop) { this.plantPanel(f); } }); } }
    else if (R0) { const B = BUILDS[R0.b], o = d.objs.find(x => x.b === R0.b && !x.site); src = `${B.n}에서 만들어요${R0.lv && R0.lv > d.lv ? ` · 레벨 ${R0.lv}에 열려요` : ''} · ${fmtT(B.k === 'animal' ? animTime(k) : facTime(o, k))}`;
      if (o) { goN = `${B.n} 열기`; go = () => this.goTo(o, () => this.objTap(o)); } else { src += `\n아직 ${B.n}이(가) 없어요 (레벨 ${B.lv})`; goN = '건설 열기'; go = () => this.buildPanel(B.k === 'animal' || B.k === 'factory' ? 'make' : 'town'); } }
    else if (I.mat) src = '주문 · 기차 · 수확 · 이벤트 보상으로 얻어요';
    else if (I.bm) src = '기차 칸 · 주문 · 레벨업 · 섬 보물에서 얻어요';
    else if (['ironore', 'goldore', 'clay'].includes(k)) { src = '뒷산 광산에서 캐요'; if (countOf('mine')) { goN = '광산 가기'; go = () => this.go('Mine'); } }
    else if (I.rare) { src = '항구 무역 · 섬 원정에서 얻어요'; const h = d.objs.find(o => o.b === 'harbor'); if (h) { goN = '항구 열기'; go = () => this.harborPanel(); } }
    else src = '이벤트 · 보상으로 얻어요';
    p.content.add(T(this, 0, 20, src, 28, C.brown, { w: 800, wrap: 780 }));
    if (go) p.content.add(btn(this, 0, 180, 400, 100, goN, () => { this.closeAll(); go(); }, { size: 30, style: 'green' })); }
  // 열린 창을 모두 닫음 · 마을의 그 건물로 카메라를 옮긴 뒤 fn
  closeAll() { for (const o of this.children.list.filter(o => o.depth >= 1000 && o.type === 'Container')) o.destroy(); }
  goTo(o, fn) { const t = this.town, B = BUILDS[o.b], cam = t.cameras.main, [x, y] = iso(o.x + B.sz / 2, o.y + B.sz / 2); cam.pan(x, y - 140, 380, 'Sine.easeInOut'); if (o.b !== 'field') t.select(o); this.time.delayedCall(420, () => fn && fn()); }
  /* 퀘스트가 지금 지으라고 하는 건물: 짓기 퀘스트의 목표 · 생산 퀘스트인데 만들 건물(광산 · 빵집 …)이 아직 없으면 그 건물 */
  questBuild() { const q = quest(); if (!q || questDone()) return null; const g = q.goal, d = this.d; if (g.build && BUILDS[g.build]) return g.build;
    if (g.make) { const it = Object.keys(g.make)[0], R = RECIPES[it], b = R ? R.b : 'mine'; if (BUILDS[b] && !d.objs.some(o => o.b === b && !o.site)) return b; } return null; }
  /* 장식 퀘스트: 지금 살 수 있는 가장 싼 장식 하나를 짚어 줌 (건설 창 카드 · 놓기 손가락) */
  decoPick() { const d = this.d, L = Object.entries(BUILDS).filter(([k, B]) => B.k === 'deco' && !B.lim && !canBuild(k)).sort((a, b) => costOf(a[0]) - costOf(b[0])); return L.length ? L[0][0] : null; }
  // ── 안내 손가락: 지금 할 일 자리를 손가락으로 짚어 줌
  /* QA 1129-13 「건설 퀘스트인데 손가락이 건설 단추로 가지 않음 (건설에 들어가면 보임)」 — 모든 건설 퀘스트에 3단계
       ① 마을: 아래 「건설」 단추 (코인 · 레벨이 모자라면 주문 단추) ② 건설 창: 지을 건물 카드(buildPanel · hk) ③ 놓기: 빈 자리에 미리 놓고 「여기에 지어요」 + 「✓ 확인」
     예전엔 ① 이 14번 퀘스트 뒤 코인이 모자라면 사라졌고, 생산 퀘스트가 건물(광산 등)을 먼저 요구하면 14번 뒤엔 아예 없었고, ③ 놓기 중에는 손가락이 꺼졌음 · tools/build_guide_check.mjs */
  guide() { if (!this.gHand) { this.gHand = this.add.container(0, 0).setDepth(990); const ring = this.add.circle(0, 0, 54, 0xFFE27A, 0).setStrokeStyle(8, 0xFFE27A, 0.95), hand = T(this, 34, 50, '👆', 78, '#000', { w: 900 }); this.gHand.add([ring, hand]); this.gHand.ring = ring; this.tweens.add({ targets: ring, scale: 1.3, alpha: 0.4, duration: 650, yoyo: true, repeat: -1 }); this.tweens.add({ targets: hand, y: 64, x: 40, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
    const q = quest(), d = this.d, t = this.town, busy = this.modal() || t.plantK;   /* 잠깐 뜨는 알림(toast)은 손가락을 숨기지 않음 (v0.21.1 · build_guide_check ③ 흔들림의 원인) */ let pt = null;
    const side = id => { const b = this.sideBtns.find(b => b.id === id); return b ? [b.x, b.y] : null; }, bb = (this.bottomBtns || []).find(b => b.id === '건설'), build = bb ? [bb.x, bb.y - 10] : [150, H - 130];
    const qb = this.questBuild();
    /* ③ 놓기 중: 퀘스트 건물(또는 장식 퀘스트의 장식)을 놓는 중이면 확인 단추 */
    if (t.mode === 'place' && t.placing && !busy && q && !questDone() && (t.placing.b === (qb && buildStep(qb)?.k) || (q.goal.deco && BUILDS[t.placing.b]?.k === 'deco')) && this.okB && this.placeBar) { if (t.ghostOk) pt = [this.placeBar.x + this.okB.x, this.placeBar.y + this.okB.y]; }
    else if (q && !busy && !t.mode && !questDone()) { const g = q.goal, early = d.quest < 14, onTown = o => { if (!o) return null; const B = BUILDS[o.b], [x, y] = iso(o.x + B.sz / 2, o.y + B.sz / 2), cam = t.cameras.main; const sx = (x - cam.worldView.x) * cam.zoom, sy = (y - 40 - cam.worldView.y) * cam.zoom; return sx > 40 && sx < W - 40 && sy > 260 && sy < H - 260 ? [sx, sy] : null; };
      /* ① 짓기 · 건물이 먼저 필요한 생산 퀘스트: 모든 퀘스트 번호에서 (코인 · 레벨이 모자라면 주문으로) */
      if (qb) { const st = buildStep(qb); pt = st && (st.stop === 'coins' || st.stop === 'level') ? side('orders') : build; }
      else if (g.deco) pt = build;
      else if (g.gift) pt = side('people');
      else if (g.mini) pt = side('mini');
      else if (!early) pt = null;
      else if (g.harvest) pt = onTown(d.objs.find(o => o.b === 'field' && cropReady(o))) || onTown(d.objs.find(o => o.b === 'field' && !o.crop));
      else if (g.order) pt = side('orders');
      else if (g.train) pt = side('train');
      else if (g.make) { const it = Object.keys(g.make)[0], R = RECIPES[it], o = R && d.objs.find(x => x.b === R.b && !x.site); pt = o ? onTown(o) : null; }
      else if (g.zone) pt = [W / 2, H / 2];
      else if (g.rent) pt = side('rent'); }
    this.gHand.setVisible(!!pt); if (pt) this.gHand.setPosition(pt[0], pt[1]); this._gPt = pt; }
  /* 퀘스트 길잡이 한 줄 (v0.20): 지금 할 일 · 막혔으면 푸는 순서까지 (예: 빵집 ← 인구 ← 오두막 ← 인구 상한 ← 우물) */
  questHint() { const q = quest(); if (!q || questDone()) return ''; const g = q.goal, d = this.d;
    if (g.harvest) return '다 익은 밭을 눌러 거둬요';
    if (g.build) { const B = BUILDS[g.build], st = buildStep(g.build); if (!st) return ''; const N = BUILDS[st.k];
      if (st.k !== g.build) return st.stop === 'coins' ? `${B.n}에 필요한 ${N.n}: 코인 ${costOf(st.k)} 모으기 (주문 배달)` : st.chain.length > 1 ? `${B.n}: 인구 ${B.pop}명 필요 · ${N.n}(인구 상한) → 집 순서로 지어요` : `${B.n}: 인구 ${B.pop}명 필요 · 건설에서 ${N.n}부터 지어요`;
      return !st.why ? `건설에서 ${B.n}을(를) 골라 놓을 자리를 눌러요` : st.stop === 'level' ? `레벨 ${B.lv}에 열려요 · 주문과 수확으로 경험치를 모아요` : st.stop === 'coins' ? `코인 ${costOf(st.k)}이 필요해요 · 주문을 배달해 모아요` : st.why; }
    if (g.order) return '주문 게시판에서 물건을 배달해요';
    if (g.train) return '기차 칸에 물건을 모두 실으면 출발해요';
    if (g.make) { const it = Object.keys(g.make)[0], R = RECIPES[it], noTool = !(d.items.pickaxe) && !(d.items.dynamite); if (!R) return d.objs.some(o => o.b === 'mine' && !o.site) ? (noTool ? '광산에서 💎나 광고로 곡괭이를 얻어 바위를 깨요' : '광산에서 곡괭이로 바위를 깨면 나와요') : '먼저 건설에서 뒷산 광산을 지어요'; const B = BUILDS[R.b], has0 = d.objs.some(o => o.b === R.b && !o.site); return !has0 ? `먼저 건설에서 ${B.n}을(를) 지어요` : B.k === 'animal' ? `${B.n}에서 먹이를 주고 ${ITEMS[it].n}을(를) 거둬요` : B.k === 'mine' ? (noTool ? '광산에서 💎나 광고로 곡괭이를 얻어 바위를 깨요' : '광산에서 곡괭이로 바위를 깨요') : `${B.n}을(를) 눌러 ${ITEMS[it].n}을(를) 만들어요`; }
    if (g.zone) return '숲의 넓히기 팻말을 눌러 땅을 넓혀요';
    if (g.rent) return '월세 버튼에서 이번 주 목표 코인을 내요';
    if (g.level) return '주문 · 수확 · 생산으로 경험치를 모아요';
    if (g.deco) return '건설 → 장식에서 골라 마을에 놓아요';
    if (g.mini) return '놀이 버튼에서 놀이를 한 번 해요';
    if (g.gift) return '사람들 → 🎁 선물 · 가진 물건은 무엇이든 좋아요';
    if (g.hearts) return '사람들에게 좋아하는 것을 선물하면 하트가 빨리 차요';
    if (g.married) return '사람들에서 하트 5개인 사람에게 프러포즈해요';
    return ''; }
  // 같은 창을 내용만 바꿔 다시 그림 (닫고 여는 애니메이션 없이 → 깜빡이지 않음)
  // 창 왼쪽 위에 보여 줄 가진 재화
  wallet(...k) { return () => k.map(x => x === 'gem' ? `💎 ${this.d.gems}` : x === 'coin' ? `🪙 ${this.d.coins}` : '').join('   '); }
  again(p, fn) { p.kill(); this._instant = true; try { fn(); } finally { this._instant = false; } }
  // ── 연구소: 영구 강화 8가지 × 5단계
  researchPanel(o) { const L = lab(), rows = RESEARCH.length, info = () => { const c = lab().cur; return c && L.cur === c ? { left: Math.max(0, (c.end - Date.now()) / 1000), dur: resTime(rl(c.k) + 1), baseT: resTime(rl(c.k) + 1) } : null; }, ir = this.instOn(info()) ? 150 : 0, p = popup(this, 1000, 560 + rows * 170 + ir), top = -(280 + rows * 85 + ir / 2);
    if (ir) this.instRow(p, top + 170, info, () => finishLab(), () => { this.refresh(); if (p.root.active && !p.root.closing) this.again(p, () => this.researchPanel(o)); }, `연구 중: ${RESEARCH.find(r => r.k === L.cur.k).n}`);   /* 연구 즉시 완성 (보석/골드 · 광고) */
    p.content.add(T(this, 0, top + 40, '연구소', 44, C.ink, { w: 900 })); p.content.add(T(this, 0, top + 92, '한 번에 하나씩 연구해요 · 연구 재료(시약·톱니바퀴·설계도)는 연구소에서 만들어요', 22, C.dim, { w: 900, wrap: 900 }));
    RESEARCH.forEach((R0, i) => { const y = top + 200 + ir + i * 170, lv = rl(R0.k), max = lv >= RES_MAX, cur = L.cur && L.cur.k === R0.k, g = this.add.graphics(); g.fillStyle(cur ? 0xFFF3CF : 0xFFFFFF, 1).fillRoundedRect(-460, y - 74, 920, 148, 26).lineStyle(3, cur ? 0xE8A33A : 0xE3D3C2, 1).strokeRoundedRect(-460, y - 74, 920, 148, 26); p.content.add(g);
      p.content.add(icon(this, -400, y, R0.ic, 90)); p.content.add(T(this, -340, y - 40, R0.n, 28, C.ink, { ox: 0, w: 900 })); p.content.add(T(this, -340, y - 4, lv ? `지금: ${R0.d(lv)}` : '아직 연구 안 함', 19, C.dim, { ox: 0, w: 800 }));
      for (let k = 0; k < RES_MAX; k++) p.content.add(this.add.circle(-330 + k * 30, y + 36, 10, k < lv ? 0x5AAE3C : 0xDDD3C6));
      if (max) { p.content.add(T(this, 330, y, '최고 단계 ✔', 24, C.green, { w: 900 })); return; }
      const c = resCost(lv + 1); p.content.add(T(this, 20, y - 36, `다음: ${R0.d(lv + 1)}`, 19, C.brown, { w: 800 }));
      p.content.add(T(this, 20, y + 4, `🪙${c.coins} · ${fmtT(resTime(lv + 1))}`, 19, this.d.coins >= c.coins ? C.ink : C.red, { w: 800 }));
      Object.entries(c.items).forEach(([k, n], j) => { const x = -50 + j * 80, hv = this.d.items[k] || 0; p.content.add(icon(this, x, y + 42, k, 36)); p.content.add(T(this, x + 30, y + 42, `${hv}/${n}`, 16, hv >= n ? C.green : C.red, { ox: 0, w: 900 })); });
      if (cur) { const left = Math.max(0, (L.cur.end - Date.now()) / 1000); p.content.add(this.live(T(this, 340, y - 30, `연구 중 ${fmtT(left)}`, 20, C.brown, { w: 900 }), L.cur.end, () => { if (p.root.active && !p.root.closing) { lab(); this.refresh(); this.again(p, () => this.researchPanel(o)); } }, x => `연구 중 ${fmtT(x)}`)); p.content.add(T(this, 340, y + 20, '위에서 즉시 완성', 18, C.dim, { w: 900 })); }
      else p.content.add(btn(this, 340, y, 180, 84, L.cur ? '대기' : '연구', () => { const e = labStart(R0.k); if (e) return toast(this, e); save(); audio.play('sfx_build', { volume: 0.7 }); this.refresh(); this.again(p, () => this.researchPanel(o)); }, { size: 26, style: L.cur ? 'cream' : 'green' })); });
    p.content.add(btn(this, 0, -top - 50, 340, 84, '🧪 재료 만들기', () => { p.close(); this.factoryPanel(o); }, { size: 24, style: 'cream' })); }
  // ── 공사장: 벽돌 · 유리 · 석판
  sitePanel(o) { const B = BUILDS[o.b]; this.costPanel(`${B.n} 공사 중`, `자재를 채우면 완성돼요 · ${B.give ? `주민 +${B.give}` : `인구 상한 +${B.cap}`}`, { coins: 0, mats: o.site }, g => { const e = finishSite(o, g); if (e) return e; this.levelUps(gainXp(10 + Math.round(B.lv / 2))); this.town.drawObjs(); this.time.delayedCall(200, () => { audio.play('sfx_levelup', { volume: 0.7 }); toast(this, `🎉 ${B.n} 완성!`, H / 2); }); return null; }, null, 'site'); }
  // ── 밭 자라는 중: [📺 광고로 즉시 완성] [⚡ 즉시 완성 · 💎N/N골드]
  growPanel(o) { const info = () => (o.crop && !cropReady(o) ? { left: Math.max(0, (o.at - Date.now()) / 1000), dur: cropTime(o.crop), baseT: CROPS[o.crop].t } : null), left = info().left, row = this.instOn(info()), p = popup(this, 760, 560); p.content.add(T(this, 0, -200, `${ITEMS[o.crop].n} 자라는 중`, 40, C.ink, { w: 900 })); p.content.add(icon(this, 0, -70, o.crop, 150)); p.content.add(this.live(T(this, 0, 50, `${fmtT(left)} 남음`, 30, C.brown, { w: 900 }), o.at, () => { if (p.root.active && !p.root.closing) p.close(); }, x => `${fmtT(x)} 남음`));
    const re = () => { this.town.drawObjs(); if (p.root.active && !p.root.closing) { if (!o.crop || cropReady(o)) p.close(); else this.again(p, () => this.growPanel(o)); } };
    if (row) this.instRow(p, 160, info, () => finishField(o), re);   /* 이 밭 즉시 완성 (보석/골드 · 광고) */
    else p.content.add(T(this, 0, 160, '거의 다 자랐어요', 28, C.green, { w: 900 })); }
  // ── 시장: 오늘의 가판 8칸
  marketPanel() { const m = market(), p = popup(this, 1000, 1200, { full: '시장' }), top = -560; p.content.add(T(this, 0, top + 30, '시장', 46, C.ink, { w: 900 })); p.content.add(T(this, 0, top + 86, '오늘의 가판 · 매일 바뀌어요 · 모자란 재료를 코인으로 사요', 24, C.dim, { w: 900 }));
    m.st.forEach((c, i) => { const x = -360 + (i % 4) * 240, y = top + 290 + Math.floor(i / 4) * 360, g = this.add.graphics(); g.fillStyle(c.n ? 0xFFFBF2 : 0xEEE6DC, 1).fillRoundedRect(x - 110, y - 140, 220, 300, 24).lineStyle(3, 0xC9A27A, 1).strokeRoundedRect(x - 110, y - 140, 220, 300, 24); const nt = T(this, x, y + 30, `${ITEMS[c.it].n} · 남은 ${c.n}`, 20, C.ink, { w: 900, wrap: 200 });
      p.content.add([g, icon(this, x, y - 50, c.it, 110), nt, T(this, x, y + 62, `가진 것 ${this.d.items[c.it] || 0}`, 18, C.dim, { w: 800 })]);
      p.content.add(btn(this, x, y + 112, 190, 70, `🪙${c.price}`, () => { const e = marketBuy(i); if (e) return toast(this, e); save(); audio.play('sfx_coin', { volume: 0.6 }); this.refresh(); this.again(p, () => this.marketPanel()); }, { size: 24, style: 'green' })); });
  }
  // ── 박물관: 유물 세트
  museumPanel() { const r = relic(), p = popup(this, 1000, 1500, { full: '박물관' }), top = -710; p.content.add(T(this, 0, top + 30, '박물관', 46, C.ink, { w: 900 })); p.content.add(T(this, 0, top + 86, '광산과 섬에서 유물을 찾아 세트를 채워요', 24, C.dim, { w: 900 }));
    RELICS.forEach((S, i) => { const y = top + 260 + i * 290, done = r.done.includes(i), full = S.s.every(k => r.have[k]), g = this.add.graphics(); g.fillStyle(done ? 0xE6F6DC : 0xFFFBF2, 1).fillRoundedRect(-460, y - 120, 920, 250, 26).lineStyle(3, full && !done ? 0x5AAE3C : 0xC9A27A, 1).strokeRoundedRect(-460, y - 120, 920, 250, 26);
      p.content.add([g, T(this, -430, y - 88, `${S.n}${done ? '  ✔ 전시 중' : ''}`, 26, C.ink, { ox: 0, w: 900 }), T(this, 430, y - 88, rewardText(S.r), 22, C.brown, { ox: 1, w: 900 })]);
      S.s.forEach((k, j) => { const x = -360 + j * 170, has = (r.have[k] || 0) > 0 || done, im = icon(this, x, y + 10, k, 100); if (!has) im.setTint(0x333333).setAlpha(0.35); p.content.add([im, T(this, x, y + 80, RELIC_N[k], 18, has ? C.ink : C.dim, { w: 800 })]); });
      if (full && !done) p.content.add(btn(this, 340, y + 20, 200, 90, '전시하기', () => { const ups = relicClaim(i); if (!ups) return; save(); audio.play('sfx_levelup'); p.close(); this.refresh(); this.levelUps(ups); this.museumPanel(); }, { size: 26, style: 'green' })); });
  }
  // 비용 창: 코인 + 재료 3종 (가진/필요) · 모자라면 보석으로 채우기
  costPanel(title, sub, c, pay, after, art) {
    const p = popup(this, 860, 760), need = c.mats || {}, miss = missing(need), gem = gemFill(need);
    p.content.add(T(this, 0, -300, title, 42, C.ink, { w: 900 })); p.content.add(T(this, 0, -246, sub, 26, C.dim, { w: 900 })); if (art) p.content.add(icon(this, 0, -150, art, 150));
    const ks = Object.keys(need), y = art ? 0 : -110; ks.forEach((k, j) => { const x = (j - (ks.length - 1) / 2) * 230, hv = this.d.items[k] || 0, g = this.add.graphics(); g.fillStyle(0xFFFBF2, 1).fillRoundedRect(x - 95, y - 80, 190, 200, 24).lineStyle(4, hv >= need[k] ? 0x5AAE3C : 0xE8352E, 1).strokeRoundedRect(x - 95, y - 80, 190, 200, 24);
      p.content.add([g, itemIc(this, x, y - 10, k, 110), T(this, x, y + 70, `${hv}/${need[k]}`, 30, hv >= need[k] ? C.green : C.red, { w: 900 }), T(this, x, y + 104, ITEMS[k].n, 20, C.dim, { w: 900 })]); });
    /* 코인이 모자라면 누르기 전에 알림 (v0.20): 보석 채우기는 재료만 채움 — 예전엔 '💎로 채우기'를 눌러야 '코인이 모자라요'가 나와 고장처럼 보였음 */
    const lackC = Math.max(0, (c.coins || 0) - this.d.coins);
    if (c.coins) p.content.add(T(this, 0, y + 170, lackC ? `🪙 ${c.coins}  (가진 것 ${this.d.coins} · ${lackC} 모자라요)` : `🪙 ${c.coins}  (가진 것 ${this.d.coins})`, 30, lackC ? C.red : C.brown, { w: 900 }));
    p.content.add(T(this, 0, y + 214, lackC ? `코인은 주문을 배달하면 모여요${miss ? ' · 보석은 재료만 채워요' : ''}` : '재료는 주문 · 기차 · 수확 · 이벤트에서 얻어요', 22, lackC ? C.brown : C.dim, { w: 900 }));
    const done = g => { const e = pay(g); if (e) return toast(this, e); save(); audio.play('sfx_build', { volume: 0.8 }); p.close(); this.refresh(); after && after(); };
    if (lackC) p.content.add(btn(this, 0, 300, 380, 100, '주문 보러 가기', () => { p.close(); this.ordersPanel(); }, { size: 28, style: 'gold' }));
    else if (miss) p.content.add(btn(this, 0, 300, 380, 100, `💎${gem}로 재료 채우기`, () => done(true), { size: 26, style: 'rose' }));
    else p.content.add(btn(this, 0, 300, 380, 100, '좋아요', () => done(false), { size: 32, style: 'green' }));
    if (miss) { const it = helpCheck(need); if (it) this.time.delayedCall(260, () => this.helpGift(it, () => { if (p.root.active && !p.root.closing) { p.kill(); this.costPanel(title, sub, c, pay, after, art); } })); }   /* 그날 첫 재료 막힘 → 응원 선물 */
  }
  // ── 원어데이 응원 선물: 그날 처음 건축 재료가 모자라 막힌 순간 · 모자란 재료 1개 · 받기 / 혼자 해 볼게요 (닫아도 거절로 기록)
  helpGift(it, reopen) { let taken = false; const p = popup(this, 860, 760, { onClose: () => { if (!taken) helpDecline(it); } });
    const hans = this.add.image(-250, -60, 'hans'); hans.setScale(300 / hans.height); p.content.add(hans);
    p.content.add(T(this, 0, -270, '응원 선물', 44, C.ink, { w: 900 })); p.content.add(T(this, 90, -180, '마을을 정말 부지런히 키우고 있네요!', 26, C.ink, { w: 900, wrap: 520 }));
    p.content.add(T(this, 90, -120, '재료가 조금 모자라죠? 응원 선물 · 챙겨 드릴게요', 22, C.dim, { w: 800, wrap: 520 }));
    const g = this.add.graphics(); g.fillStyle(0xFFF1C9, 1).fillRoundedRect(-10, -70, 200, 190, 26).lineStyle(4, 0xF0B65A, 1).strokeRoundedRect(-10, -70, 200, 190, 26); p.content.add(g);
    p.content.add([icon(this, 90, 0, it, 110), T(this, 90, 90, `${ITEMS[it].n} ${HELP_N}개`, 24, C.brown, { w: 900 })]);
    p.content.add(btn(this, 0, 220, 420, 100, '고마워요, 받을게요', () => { taken = true; helpTake(it); audio.play('sfx_levelup', { volume: 0.6 }); this.fly([W / 2, H / 2], 'tools', `+${HELP_N} ${ITEMS[it].n}`); p.close(); this.refresh(); reopen && reopen(); }, { size: 28, style: 'green' }));
    p.content.add(btn(this, 0, 320, 300, 76, '혼자 해 볼게요', () => p.close(), { size: 22, style: 'cream' })); }
  // ── 즉시 완성 줄 (docs/bm-policy.md 1장 · 2-1): [📺 광고로 즉시 완성] [⚡ 즉시 완성 · N] — 버튼 2개 (2026-10-29 대표)
  //   N = 생산품 기본값 × 남은 비율(inst.instGold) 하나 · 보석 1 = 골드 1 이라 보석이 N개 이상이면 💎N(확인 창 없이 바로) · 모자라면 같은 버튼이 'N골드'(원어데이 골드 · 앱 확인 창)
  //   원어데이 밖이면 💎만 · 광고 = 크기와 상관없이 1회 1개 · 10초 미만이면 줄을 숨김 · 값 · 보석/골드가 바뀌면 글자 · 창을 따라 바꿈
  //   골드 결제 사이에 이미 끝났으면 낸 만큼 💎로 돌려줌 (버려지는 값 0) · 'N골드' 글자: 이 게임에서 🪙는 배추 코인 그림이라 쓰지 않음
  instOn(i) { return !!(i && i.left >= INST_MIN); }
  instPay(n) { return this.d.gems >= n || !instPrice(n) ? 'gem' : 'gold'; }
  instLabel(n) { return this.instPay(n) === 'gem' ? `⚡ 즉시 완성 · 💎${n}` : `⚡ 즉시 완성 · ${n}골드`; }
  instRow(p, y, info, finish, redraw, note) { const i0 = info(), n0 = i0 ? instGold(i0.baseT, i0.dur, i0.left) : 0, ad = canAd('speed'), w = ad ? 420 : 560, m0 = this.instPay(n0);
    const ok = () => { save(); audio.play('sfx_gen', { volume: 0.7 }); this.refresh(); redraw && redraw(); };
    const gb = btn(this, ad ? 225 : 0, y, w, 88, this.instLabel(n0), async () => { if (this._adBusy) return; const i = info(), n = i ? instGold(i.baseT, i.dur, i.left) : 0; if (!n) { toast(this, '거의 다 됐어요 · 조금만 기다려요', H / 2); return redraw && redraw(); }
      if (this.instPay(n) === 'gem') { if (this.d.gems < n) return toast(this, `보석이 모자라요 · 💎${n} 필요해요`, H / 2); this.d.gems -= n; finish(); return ok(); }
      this._adBusy = true; let r; try { r = await buyInst(n); } finally { this._adBusy = false; } if (!r.ok) { const m = goldMsg(r); if (m) toast(this, m, H / 2); return; } if (!finish()) { this.d.gems += n; toast(this, `이미 다 됐어요 · 낸 만큼 💎${n}로 돌려 드려요`, H / 2); } ok(); }, { size: 26, style: m0 === 'gem' ? 'rose' : 'gold' });
    p.content.add(gb);
    if (ad) p.content.add(btn(this, -225, y, w, 88, isOwner() ? '바로 완성 (소장 혜택)' : '📺 광고로 즉시 완성', async () => { if (this._adBusy) return; const i = info(); if (!i || i.left < INST_MIN) { toast(this, '거의 다 됐어요 · 조금만 기다려요', H / 2); return redraw && redraw(); } this._adBusy = true; let r = false; try { r = await rewardAd('speed'); } finally { this._adBusy = false; } if (!r) return toast(this, isOwner() ? '지금은 받을 수 없어요 · 잠시 뒤 다시 해 봐요' : '광고를 끝까지 보면 받을 수 있어요', H / 2); finish(); ok(); }, { size: 26, style: 'green' }));
    p.content.add(T(this, 0, y + 60, [note, m0 === 'gold' ? '보석이 모자라 원어데이 골드로' : '', ad ? (isOwner() ? `소장 혜택 · 광고 없이 바로 · 오늘 ${adLeft('speed')}번 남음` : `광고는 크기 상관없이 1개 · 오늘 ${adLeft('speed')}번 남음`) : ''].filter(Boolean).join(' · '), 19, C.dim, { w: 800 }));
    /* 남은 시간이 줄면 값도 내려감 → 글자 갱신 · 💎/골드가 바뀌면(보석이 모자라게 · 넉넉하게) 창을 다시 그림 · 10초 아래로 내려가면 줄을 숨김 */
    if (i0) this.live({ get active() { return p.root.active && gb.active; }, setText: () => { const i = info(); if (!i) return; const n = instGold(i.baseT, i.dur, i.left); if (!n) return; if (this.instPay(n) !== m0) { if (p.root.active && !p.root.closing) redraw && redraw(); return; } gb.setLabel(this.instLabel(n)); } }, Date.now() + (i0.left - INST_MIN) * 1000, () => { if (p.root.active && !p.root.closing) redraw && redraw(); }); }
  // ── 원어데이 광고 · 골드 줄: [광고 보고 …] [N골드 …] 같은 크기 나란히 · 광고 한도를 다 쓰면 골드만 · 골드 상품이 없으면 광고만
  //   run = 보상 주기 · redraw = 창 다시 그리기 · note = 무엇에 붙는지 (아래 작은 글)
  adRow(p, y, pl, what, run, redraw, note) { const ad = canAd(pl), gp = goldPrice(pl), both = ad && gp, w = both ? 420 : 560;
    const ok = () => { run(); save(); audio.play('sfx_gen', { volume: 0.7 }); this.refresh(); redraw && redraw(); };
    if (ad) p.content.add(btn(this, both ? -225 : 0, y, w, 88, adLabel(what), async () => { if (this._adBusy) return; this._adBusy = true; let r = false; try { r = await rewardAd(pl); } finally { this._adBusy = false; } if (!r) return toast(this, isOwner() ? '지금은 받을 수 없어요 · 잠시 뒤 다시 해 봐요' : '광고를 끝까지 보면 받을 수 있어요', H / 2); ok(); }, { size: 26, style: 'green' }));
    if (gp) p.content.add(btn(this, ad ? 225 : 0, y, w, 88, goldLabel(pl, what), async () => { const r = await buy(pl); if (!r.ok) { const m = goldMsg(r); if (m) toast(this, m, H / 2); return; } ok(); }, { size: 26, style: 'gold' }));
    p.content.add(T(this, 0, y + 60, [note, ad ? (isOwner() ? `소장 혜택 · 광고 없이 바로 · 오늘 ${adLeft(pl)}번 남음` : `오늘 ${adLeft(pl)}번 남음`) : ''].filter(Boolean).join(' · '), 19, C.dim, { w: 800 })); }
  /* ── 광고 혜택 창 (테스터 시트 15 · 12-03): 메인에서 광고 자리를 한눈에 — 주문 보상 +50% · 사료 공장 칸 +2 · 즉시 완성(가장 오래 남은 생산 열기)
     광고 자리 · 한도는 그대로(store.AD_LIMIT + 앱 게임당 한도) · 여기서 바로 받거나 그 창으로 보냄 */
  adHub() { if (!adsOpen()) return; const d = this.d, fm = d.objs.find(o => o.b === 'feedmill' && !o.site), p = popup(this, 940, 1240);
    const re = () => { this.refresh(); if (p.root.active && !p.root.closing) { if (adTotal() > 0) this.again(p, () => this.adHub()); else p.close(); } };
    const watch = async (pl, run, msg) => { if (this._adBusy) return; this._adBusy = true; let r = false; try { r = await rewardAd(pl); } finally { this._adBusy = false; } if (!r) return toast(this, isOwner() ? '지금은 받을 수 없어요 · 잠시 뒤 다시 해 봐요' : '광고를 끝까지 보면 받을 수 있어요', H / 2); run(); save(); audio.play('sfx_gen', { volume: 0.7 }); toast(this, msg, H / 2); re(); };
    p.content.add(T(this, 0, -560, '📺 광고 혜택', 46, C.ink, { w: 900 })); p.content.add(T(this, 0, -500, isOwner() ? `소장 혜택 · 광고 없이 바로 받아요 · 오늘 ${adTotal()}번 남음` : `광고 한 편으로 막힌 곳을 뚫어요 · 오늘 ${adTotal()}편 더 볼 수 있어요`, 22, C.dim, { w: 900 }));
    /* 가장 오래 남은 생산 (공장 칸 · 밭) — 즉시 완성 광고는 그 창에서 */
    let best = null; for (const o of d.objs) { const B = BUILDS[o.b]; if (o.site) continue; if (B.k === 'factory') { tickFactory(o); o.q.forEach((j, i) => { const l = jobLeft(o, i) / 1000; if (l >= INST_MIN && (!best || l > best.l)) best = { o, j, l }; }); } else if (o.b === 'field' && o.crop && !cropReady(o)) { const l = (o.at - Date.now()) / 1000; if (l >= INST_MIN && (!best || l > best.l)) best = { o, l }; } }
    const row = (y, ic, n, sub, right) => { const g = this.add.graphics(); g.fillStyle(0xFFFBF2, 1).fillRoundedRect(-440, y - 150, 880, 300, 30).lineStyle(3, 0xE8C27A, 1).strokeRoundedRect(-440, y - 150, 880, 300, 30); p.content.add([g, ic.length <= 2 ? T(this, -360, y - 40, ic, 80, '#000', { w: 900 }) : icon(this, -360, y - 40, ic, 120), T(this, -270, y - 92, n, 32, C.ink, { ox: 0, w: 900 }), T(this, -270, y - 46, sub, 21, C.dim, { ox: 0, oy: 0, w: 800, wrap: 640, align: 'left' })]); right(y + 84); };
    const done = (y, t) => p.content.add(T(this, 0, y, t, 24, C.green, { w: 900 })), none = (y, t) => p.content.add(T(this, 0, y, t, 22, C.dim, { w: 900 }));
    row(-300, 'orderboard', '주문 보상 +50%', '다음에 배달하는 주문 1건의 코인 · 경험치가 1.5배', y => d.oBoost ? done(y, '✔ 다음 주문 1건에 적용 중') : canAd('boost') ? p.content.add(btn(this, 0, y, 560, 88, adLabel('보상 +50%'), () => watch('boost', () => { d.oBoost = true; }, '다음 주문 보상 +50%!'), { size: 26, style: 'green' })) : none(y, '오늘은 다 받았어요 · 내일 다시 열려요'));
    row(30, 'feedmill', `사료 공장 칸 +${AD_SLOT.n} · ${AD_SLOT.h}시간`, `세 동물 사료를 한꺼번에 줄 세워요 · 다시 보면 ${AD_SLOT.h}시간 더 (최대 ${AD_SLOT.maxH}시간) · 다른 공장은 그 공장 창에서`, y => !fm ? none(y, '사료 공장을 지으면 열려요') : adSlotFull(fm) ? done(y, `✔ 칸 +${AD_SLOT.n} 적용 중 · ${fmtT((fm.adSlot - Date.now()) / 1000)} 남음`) : canAd('slot') ? p.content.add(btn(this, 0, y, 560, 88, adLabel(adSlotOn(fm) ? `칸 +${AD_SLOT.n} 시간 +${AD_SLOT.h}시간` : `칸 +${AD_SLOT.n} · ${AD_SLOT.h}시간`), () => watch('slot', () => addAdSlot(fm), `사료 공장 생산 칸 +${AD_SLOT.n}!`), { size: 26, style: 'green' })) : none(y, '오늘은 다 받았어요 · 내일 다시 열려요'));
    row(360, '⚡', '즉시 완성', '공장 · 밭 · 연구소 창의 [📺 광고로 즉시 완성] — 크기와 상관없이 한 칸을 바로', y => !canAd('speed') ? none(y, '오늘은 다 받았어요 · 내일 다시 열려요') : best ? p.content.add(btn(this, 0, y, 640, 88, `가장 오래 남은 ${ITEMS[best.j ? best.j.it : best.o.crop].n} 열기 (${fmtT(best.l)})`, () => { p.close(); if (best.j) { this._fsel = best.j; this.factoryPanel(best.o); } else this.growPanel(best.o); }, { size: 24, style: 'gold' })) : none(y, '지금 기다리는 생산이 없어요 · 공장에서 만들기를 눌러 봐요'));
  }
  // ── 원어데이 골드 상점 (원어데이 안에서만): 보석 100 · 창고 넓히기(영구) · 특별 장식(영구) · 소장자 전용 장식
  oadShop() { if (!oadOn()) return; const p = popup(this, 900, 940, { size: 'M' }); p.content.add(T(this, 0, -440, '원어데이 골드 상점', 42, C.ink, { w: 900 })); p.content.add(T(this, 0, -388, '골드는 원어데이에서 충전해요 · 광고 혜택은 공장 · 밭 · 주문 · 기차 창에', 21, C.dim, { w: 900 }));
    const row = (y, art, n, d, right) => { const g = this.add.graphics(); g.fillStyle(0xFFFBF2, 1).fillRoundedRect(-430, y - 92, 860, 184, 28).lineStyle(3, 0xE8C27A, 1).strokeRoundedRect(-430, y - 92, 860, 184, 28); p.content.add([g, icon(this, -340, y, art, 130), T(this, -255, y - 36, n, 30, C.ink, { ox: 0, w: 900 }), T(this, -255, y + 14, d, 19, C.dim, { ox: 0, w: 800, wrap: 400, align: 'left', oy: 0 })]); p.content.add(right(250, y)); };
    const reopen = () => { if (p.root.active && !p.root.closing) this.again(p, () => this.oadShop()); };
    const buyBtn = (item, done) => (x, y) => btn(this, x, y, 230, 88, goldLabel(item), async () => { const r = await buy(item); if (!r.ok) { const m = goldMsg(r); if (m) toast(this, m, H / 2); return; } audio.play('sfx_levelup', { volume: 0.6 }); this.refresh(); toast(this, done, H / 2); reopen(); }, { size: 28, style: 'gold' });
    const mark = s0 => (x, y) => T(this, x, y, s0, 22, C.green, { w: 900, wrap: 240 });
    let y = -250;
    if (goldPrice('gems100')) { row(y, 'gem', '보석 100개', '즉시 완성 · 재료 채우기 · 칸 늘리기에 써요', buyBtn('gems100', '💎100을 받았어요!')); y += 200; }
    if (goldPrice('storage')) { row(y, 'barn', `창고 넓히기 +${STORAGE_PLUS}칸`, '헛간이 영구히 넓어져요 · 기기를 바꿔도 그대로', storageOn() ? mark('✔ 적용 중') : buyBtn('storage', `헛간이 ${STORAGE_PLUS}칸 넓어졌어요!`)); y += 200; }
    if (goldPrice('deco')) { row(y, GOLD_DECO, `특별 장식 · ${BUILDS[GOLD_DECO].n}`, '겉모습만 (매력 · 능력치 없음) · 건설 → 장식에서 놓아요', decoOwned() ? mark('✔ 가졌어요') : buyBtn('deco', '황금 수정 분수를 받았어요! 건설 → 장식에서 놓아요')); y += 200; }
    { const st = ownerDeco(); row(y, OWNER_DECO, `소장자 전용 · ${BUILDS[OWNER_DECO].n}`, '더팜을 소장하면 무료로 · 겉모습만', st === 'open' ? mark('✔ 소장 혜택\n건설 → 장식') : mark('🔒 소장하면 열려요')); if (st !== 'open') p.content.list[p.content.list.length - 1].setColor(C.dim); } }
  dig() { const r = digUp(); if (!r) return; save(); audio.play('sfx_box', { volume: 0.7 }); const t = this.town; this.fly([W / 2, H / 2], r.coins ? 'coin' : r.gems ? 'gem' : r.tools ? 'tools' : 'wheat', `🐶 ${rewardText(r)}`); t.drawObjs(); this.refresh(); }
  // ── 퀘스트 · 이야기
  questPanel() {
    const q = quest(); if (!q) return toast(this, '1장의 이야기를 모두 끝냈어요! 2장은 곧 열려요', H / 2);
    const p = popup(this, 900, 760), done = questDone(); p.content.add(T(this, 0, -300, '퀘스트', 44, C.ink, { w: 900 }));
    const f = this.add.image(-300, -120, q.talk[0].face); f.setScale(220 / f.height); p.content.add(f);
    p.content.add(T(this, -160, -170, q.n, 36, C.ink, { ox: 0, w: 900 })); p.content.add(T(this, -160, -110, done ? '완료!' : `진행 ${questProg()}`, 28, done ? C.green : C.brown, { ox: 0, w: 900 })); p.content.add(T(this, -160, -50, `보상 ${rewardText(q.reward)}`, 26, C.dim, { ox: 0, w: 800 }));
    p.content.add(btn(this, done ? -190 : 0, 230, 300, 100, '대화 보기', () => { p.close(); this.talk(q.talk); }, { size: 28, style: 'cream' }));
    if (done) p.content.add(btn(this, 190, 230, 300, 100, '보상 받기', () => { p.close(); const r = claimQuest(); save(); audio.play('sfx_levelup', { volume: 0.7 }); this.fly([W / 2, H / 2], 'coin', rewardText(r.q.reward)); this.refresh(); this.levelUps(r.ups); this.storyCheck(); }, { size: 28, style: done ? 'green' : 'cream' }));
  }
  storyCheck() { if (this.children.list.some(o => o.depth >= 1000)) return this.time.delayedCall(700, () => this.storyCheck()); const q = quest(); if (q && this.d.talked !== this.d.quest) { this.d.talked = this.d.quest; save(); this.talk(q.talk); } }
  talk(lines) {
    const root = this.add.container(0, 0).setDepth(1100), dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.35).setInteractive(); root.add(dim); let i = -1;
    const face = this.add.image(W / 2 - 250, H - 380, lines[0].face).setOrigin(0.5, 1), box = this.add.graphics(), name = T(this, 120, H - 400, '', 32, '#FFFFFF', { ox: 0, w: 900 }), line = T(this, 90, H - 330, '', 34, C.ink, { ox: 0, oy: 0, w: 800, wrap: W - 180, align: 'left' });
    box.fillStyle(0xFFFBF2, 0.98).fillRoundedRect(40, H - 420, W - 80, 340, 36).lineStyle(5, 0x8A5A2B, 1).strokeRoundedRect(40, H - 420, W - 80, 340, 36); const tag = this.add.graphics(); root.add([face, box, tag, name, line]);
    const next = () => { i++; if (i >= lines.length) { root.destroy(); return; } const L = lines[i]; face.setTexture(L.face); face.setScale(620 / face.height); face.setX(L.face === 'princess' || L.face === 'princess_shock' ? W / 2 - 230 : W / 2 + 230); tag.clear().fillStyle(0x8A5A2B, 1).fillRoundedRect(80, H - 452, 60 + L.who.length * 34, 64, 32); name.setText(L.who).setY(H - 420); line.setText(L.t); audio.play('sfx_blip', { volume: 0.3 }); };
    dim.on('pointerup', next); next();
  }
  // ── 월세 (이달의 목표)
  rentPanel() { const r = rent(), p = popup(this, 860, 760); p.content.add(T(this, 0, -300, '이번 주 월세', 44, C.ink, { w: 900 })); const f = this.add.image(0, -150, 'pachulo'); f.setScale(220 / f.height); p.content.add(f);
    p.content.add(T(this, 0, 20, r.paid ? '이번 주 월세는 냈어요 ✓' : `파출로: "🪙${r.goal}, 이번 주 안에 부탁하오!"`, 28, r.paid ? C.green : C.ink, { w: 800, wrap: 760 })); p.content.add(T(this, 0, 80, '내면 💎8 · 🔨2 보너스 · 못 내도 쫓겨나진 않아요', 22, C.dim, { w: 800 }));
    if (!r.paid) p.content.add(btn(this, 0, 220, 360, 100, `🪙${r.goal} 내기`, () => { const ups = payRent(); if (!ups) return toast(this, '코인이 모자라요'); save(); audio.play('sfx_levelup', { volume: 0.6 }); p.close(); this.refresh(); this.levelUps(ups); toast(this, '월세 완료! 보너스를 받았어요', H / 2); }, { size: 32, style: this.d.coins >= r.goal ? 'green' : 'cream' })); }
  settings() { const p = popup(this, 760, 600); p.content.add(T(this, 0, -220, '설정', 44, C.ink, { w: 900 }));
    p.content.add(btn(this, 0, -80, 420, 96, load().music === false ? '배경음 켜기' : '배경음 끄기', () => { audio.toggleMusic(); p.close(); }, { size: 28, style: 'cream' }));
    p.content.add(btn(this, 0, 40, 420, 96, load().sfx === false ? '효과음 켜기' : '효과음 끄기', () => { audio.toggleSfx(); p.close(); }, { size: 28, style: 'cream' })); }
  onBack() { if (this.placeBar) { this.town.endPlace(); this.placeBar.destroy(); this.placeBar = null; return true; } return false; }
}
