// 작전 준비: 세로로 넘기는 작전 카드 목록 (다음 작전은 펼쳐서 · 잠긴 작전은 어둡게) → [출격] → 아래에서 올라오는 출격 준비(지휘관·난이도)
import { W, H } from '../config.js?v=6ad6d0bc53';
import { T, C, fmt, panel, btn, iconBtn, toast, popup } from '../pui.js?v=6ad6d0bc53';
import { audio } from '../audio.js?v=6ad6d0bc53';
import { load, save } from '../save.js?v=6ad6d0bc53';
import { pushBack } from '../oad.js?v=6ad6d0bc53';
import * as M from '../meta.js?v=6ad6d0bc53';
import { COS, WEATHER, UNITS } from '../core/data.js?v=6ad6d0bc53';
import { MAPS, WAR, campaignMap } from '../core/maps.js?v=6ad6d0bc53';
import { STORY } from '../story.js?v=6ad6d0bc53';
import { rankOn } from '../rank.js?v=6ad6d0bc53';
import { rankPopup } from '../rankui.js?v=6ad6d0bc53';
import { Sim } from '../core/sim.js?v=6ad6d0bc53';
import { SUPPORT } from '../core/support.js?v=6ad6d0bc53';
import { helpCheck, fails, track, autoShow, autoLeft, takeAuto, owned as ownedOAD } from '../bmwar.js?v=6ad6d0bc53';
import { bm } from '../oad_bm.js?v=6ad6d0bc53';
import { KITS, KIT_ORDER, kitMode, kitCount, takeKits, failMsg } from '../shop.js?v=6ad6d0bc53';
import { mapAdvice, RIVER_HOW } from '../advice.js?v=6ad6d0bc53';
import { firstGuide, modeGuide } from '../guide.js?v=6ad6d0bc53';
import { demoPlay, demoOffer } from '../demo.js?v=6ad6d0bc53';
import { paintKey } from '../color.js?v=6ad6d0bc53';

const LV = { easy: '쉬움', normal: '보통', hard: '어려움' };
const TCOL = { pipe: 0x8A8F96, seam: 0xC8A040, silo: 0x5A5048, silo_e: 0x6A6A5A, plain: 0x8DB05A, farm: 0x9BB45A, wheat: 0xD8B85A, forest: 0x3E7A34, mountain: 0x9A8C78, road: 0xC8A878, bridge: 0xB0A090, river: 0x4A9AD8, beach: 0xE8D8A0, sea: 0x2A6AB0, reef: 0x3A7A90, trench: 0x8A7A50 };
const RCOL = { S: '#FFD45A', A: '#9BE07A', B: '#8EC2FF', C: '#D8C8A0', D: '#B0A890' };
const TOPH = 200, CW = 1000, CX = (W - CW) / 2, SMALL = 200, BIG = 780;
export const customMaps = () => { try { return JSON.parse(localStorage.getItem('front_tactics_maps') || '[]').filter(Boolean); } catch { return []; } };

export class BriefScene extends Phaser.Scene {
  constructor() { super('Brief'); }
  create(data = {}) {
    const d = load();
    Object.assign(this, { weekGo: false, autoPop: null, kitSel: [], giftPop: null, data0: data, mode: data.mode || 'campaign', custom: data.custom || null, sheet: null, sheetIn: false, listC: null, vy: 0, dragFrom: null, dragged: false, mapId: null, unback: null });
    this.versus = this.mode === 'free' && !!data.versus;
    this.level = data.level || d.level || 'normal';
    this.co = data.co1 && (this.versus || d.cos[data.co1]) ? data.co1 : d.cos[d.co] ? d.co : 'ella';
    this.co2 = data.co2 || 'scarlet';
    this.tag = data.tag !== undefined ? data.tag : d.tag && d.tag !== this.co && d.cos[d.tag] ? d.tag : null;
    this.items = this.buildItems(d);
    // 고른 작전: 넘겨받은 것 · 아니면 다음에 할 작전
    const want = this.custom ? this.items.find(it => it.custom && it.custom.name === this.custom.name) : data.week ? this.items.find(it => it.week) : this.items.find(it => it.id === data.mapId && !it.week);
    this.sel = want || this.items.find(it => it.next) || this.items.find(it => it.open) || this.items[0];
    this.add.rectangle(W / 2, H / 2, W, H, 0x262A14).setScrollFactor(0);
    this.drawList(true);
    this.header(d);
    // 끌어서 넘기기 (관성) — 끈 뒤 손을 떼면 카드가 눌리지 않게
    this.input.on('pointerdown', p => { if (this.sheet) return; this.dragFrom = { y: p.y, s: this.cameras.main.scrollY }; this.dragged = false; this.vy = 0; });
    this.input.on('pointermove', p => { if (!this.dragFrom || !p.isDown) return; const dy = p.y - this.dragFrom.y; if (Math.abs(dy) > 14) this.dragged = true; if (this.dragged) { const cam = this.cameras.main, ny = Phaser.Math.Clamp(this.dragFrom.s - dy, 0, this.maxScroll); this.vy = cam.scrollY - ny; cam.scrollY = ny; } });
    this.input.on('pointerup', () => { this.dragFrom = null; this.time.delayedCall(30, () => { this.dragged = false; }); });
    this.input.on('wheel', (p, o, dx, dy) => { if (this.sheet) return; const cam = this.cameras.main; this.vy = 0; cam.scrollY = Phaser.Math.Clamp(cam.scrollY + dy, 0, this.maxScroll); });   /* PC 마우스 휠 */
    this.cameras.main.fadeIn(200, 20, 22, 10);
    audio.music(this.mode === 'war' ? 'bgm_warroom' : 'bgm_lobby', this);
    window.__brief = this;
    const shown = firstGuide(this, this.mode === 'campaign' ? null : this.mode, () => { if (this.mode === 'daily' && !this.sheet) this.openSheet(); });
    if ((this.mode === 'daily' && !shown) || data.sheet) this.time.delayedCall(250, () => this.openSheet());
    else if (this.mode === 'campaign' && !shown) demoOffer(this, popup, () => this.go('Play', demoPlay()));   /* 예전부터 하던 사람에게 시범을 한 번 권함 (v0.13 · 시트 #4) */
  }
  // 화면 고정(위 머리 · 출격 준비 시트)은 묶음의 자식까지 scrollFactor 0 이어야 터치가 맞음
  update() {
    if (!this.dragFrom && Math.abs(this.vy) > 0.5 && !this.sheet) { const cam = this.cameras.main; cam.scrollY = Phaser.Math.Clamp(cam.scrollY - this.vy, 0, this.maxScroll); this.vy *= 0.92; }
    const fix = o => { if (o.scrollFactorX !== 0) o.setScrollFactor(0); if (o.list) for (const c of o.list) fix(c); };
    for (const o of this.children.list) if (o.scrollFactorX === 0 || o.depth >= 100) fix(o);
  }
  tapOk() { return !this.dragged && !this.sheet; }

  // ── 목록 만들기 ──
  buildItems(d) {
    if (this.mode === 'daily') { const op = M.dailyOp(); return [{ id: op.map.id, map: op.map, open: true, next: true, daily: op }]; }
    if (this.mode === 'war') { const wk = M.weekOp(); return [{ id: 'week', map: wk.map, n: WAR.indexOf(wk.map) + 1, open: true, next: true, week: wk }, ...WAR.map((m, i) => ({ id: m.id, map: m, n: i + 1, open: true, best: d.war[m.id] || null, next: false }))]; }   /* 주간 작전(공통 랭킹)이 맨 위 · 펼쳐서 시작 */
    if (this.mode === 'free') return [...M.STAGES.filter((s, i) => M.stageOpen(i)).map(s => ({ id: s.id, map: MAPS.find(m => m.id === s.id), n: s.n, open: true })), ...customMaps().map((m, i) => ({ id: `c${i}`, map: m, custom: m, n: `내${i + 1}`, open: true }))];
    let first = true;
    return M.STAGES.map((s, i) => { const open = M.stageOpen(i), stars = d.stars[s.id] || 0, next = open && !stars && first; if (next) first = false; return { id: s.id, map: MAPS.find(m => m.id === s.id), st: s, n: s.n, open, stars, next }; });
  }
  header(d) {
    const g = this.add.graphics().setDepth(100).setScrollFactor(0);
    g.fillStyle(0x262A14, 1).fillRect(0, 0, W, TOPH - 30); for (let k = 0; k < 15; k++) g.fillStyle(0x262A14, 1 - k / 15).fillRect(0, TOPH - 30 + k * 4, W, 4);
    iconBtn(this, 76, 80, 'i_home', () => this.go('Home'), 92).setDepth(101);
    btn(this, W - 110, 80, 160, 70, '안내', () => modeGuide(this, this.mode, null, this.mode === 'campaign' ? { demo: () => this.go('Play', demoPlay()) } : {}), { style: 'ghost', size: 26 }).setDepth(101);
    T(this, W / 2, 66, { campaign: '일반 작전', daily: '특수 작전', free: '자유 대전', war: '전쟁실' }[this.mode], 46, C.text, { w: 900 }).setDepth(101).setScrollFactor(0);
    const sub = this.mode === 'campaign' ? `★ ${M.totalStars()} / ${M.STAGES.length * 3} · ${this.items.filter(i => i.stars).length}/${M.STAGES.length} 작전 완료`
      : this.mode === 'war' ? `S 등급 ${Object.values(d.war).filter(o => o.rank === 'S').length} / ${WAR.length} · 이기면 속도·전력·기술 점수`
        : this.mode === 'free' ? '열린 지도와 내 지도 · AI 대전 또는 둘이서' : '모두 같은 지도 · 가장 빨리 이겨요';
    T(this, W / 2, 124, sub, 24, C.gold, { w: 800 }).setDepth(101).setScrollFactor(0);
  }
  drawList(first) {
    if (this.listC) this.listC.destroy();
    const c = this.listC = this.add.container(0, 0); let y = TOPH + 10, selY = 0;
    const part = it => (this.mode === 'campaign' ? (it.n === 1 ? '1부 · 붉은 군단의 침공' : it.n === 16 ? '2부 · 설원과 사막의 전선' : null) : this.mode === 'war' ? (!it.week && it.n === 1 ? '전쟁실 지도 · 연습 · 등급' : null) : null);
    for (const it of this.items) {
      const ph = part(it); if (ph) { c.add(T(this, CX + 6, y + 30, ph, 30, C.gold, { ox: 0, w: 900, ls: 1 })); c.add(this.add.rectangle(CX + CW / 2 + 180, y + 30, CW - 400, 2, 0xFFD45A, 0.35)); y += 70; }
      const big = it === this.sel, h = big ? BIG + (it.week ? 90 : 0) : SMALL;   /* 주간 작전 카드는 규칙 두 줄만큼 더 큼 */
      if (big) selY = y;
      this.card(c, it, y, h, big); y += h + 22;
    }
    this.contentH = y + 120;
    this.maxScroll = Math.max(0, this.contentH - H);
    const cam = this.cameras.main, to = Phaser.Math.Clamp(selY - TOPH - 30, 0, this.maxScroll);
    if (first) cam.scrollY = to;
    else if (selY - cam.scrollY < TOPH || selY + BIG - cam.scrollY > H) this.tweens.add({ targets: cam, scrollY: to, duration: 260, ease: 'Cubic.easeOut' });
  }
  chip(c, x, y, s, col = '#FFF4D8', bg = 0x14160A) { const t = T(this, x + 16, y, s, 22, col, { ox: 0, w: 800, shadow: false }), w = t.width + 32, g = this.add.graphics(); g.fillStyle(bg, 0.55).fillRoundedRect(x, y - 19, w, 38, 19); c.add([g, t]); return w + 10; }
  face(c, co, x, y, sz, dark) {
    const im = this.add.image(x, y, `co_${co}`), fw = im.width; im.setCrop(0, 0, fw, fw * 0.92).setOrigin(0.5, (fw * 0.46) / im.height).setScale(sz / fw);
    if (dark) im.setTint(0x4A4A3C).setAlpha(0.7); c.add(im);
    const g = this.add.graphics(); g.lineStyle(5, dark ? 0x555544 : 0xFF6A55, 1).strokeRoundedRect(x - sz / 2 - 2, y - sz / 2 - 2, sz + 4, sz + 4, 20); c.add(g);
  }
  card(c, it, y, h, big) {
    const d = load(), map = it.map, locked = !it.open, eco = map.enemyCo || 'scarlet';
    const bg = this.add.graphics(); c.add(bg);
    if (big) bg.fillStyle(0xF3E6C0, 1).fillRoundedRect(CX, y, CW, h, 30).lineStyle(6, 0xFFD45A, 1).strokeRoundedRect(CX, y, CW, h, 30);
    else bg.fillStyle(locked ? 0x1C2010 : 0x3B4220, 1).fillRoundedRect(CX, y, CW, h, 26).lineStyle(3, it.next ? 0xFFD45A : 0x5A6436, 1).strokeRoundedRect(CX, y, CW, h, 26);
    const ink = big ? '#2B2416' : C.text;
    // 왼쪽: 적 지휘관 얼굴 (번호표)
    const fx = CX + 100, fy = y + 100; this.face(c, eco, fx, fy, 150, locked);
    const nb = this.add.graphics(); nb.fillStyle(locked ? 0x333328 : 0xFFD45A, 1).fillRoundedRect(CX + 14, y + 14, 76, 44, 22); c.add(nb);
    c.add(T(this, CX + 52, y + 36, it.daily ? '오늘' : it.week ? '주간' : `${it.n}`, 26, locked ? '#888870' : '#2B2416', { w: 900, shadow: false }));
    if (locked) c.add(this.add.image(fx, fy, 'i_lock').setDisplaySize(64, 64).setTint(0xC8C0A0));
    // 제목 · 태그
    const tx = CX + 200;
    c.add(T(this, tx, y + 44, it.week ? `이번 주 작전 · 전쟁실 ${it.n}` : this.mode === 'war' ? `전쟁실 ${it.n}` : it.custom ? '내 지도' : it.daily ? '특수 작전' : `작전 ${it.n}`, 22, big ? '#9A6A10' : C.gold, { ox: 0, w: 900, shadow: false, ls: 1 }));
    c.add(T(this, tx, y + 88, map.name, 40, locked ? '#77775F' : ink, { ox: 0, w: 900, shadow: !big }));
    if (locked) c.add(T(this, tx, y + 146, `작전 ${it.n - 1} 승리 시 개방`, 24, '#99997A', { ox: 0, w: 800, shadow: false }));
    else {
      let cx2 = tx; const tags = [];
      if (it.week) tags.push([`지휘관 ${COS[it.week.co].name}`, '#FFD45A']);
      if (!it.custom) tags.push([`적 ${COS[eco].name}`, '#FFB0A0']);
      if (map.fog) tags.push(['안개', '#D8C0FF']);
      const wp = map.weather; if (wp) for (const w of [...new Set([].concat(wp))].filter(w => w !== 'clear')) tags.push([WEATHER[w].name, '#BFE6FF']);
      if (map.rows && /(^|\s)s(\s|$)/.test(map.rows.join(' '))) tags.push(['해전', '#9AD0FF']);
      if (it.st && it.st.unlockCo && !d.cos[it.st.unlockCo]) tags.push([`합류 ${COS[it.st.unlockCo].name}`, '#9BE07A']);
      for (const [s, col] of tags.slice(0, 4)) { if (cx2 > CX + CW - 260) break; cx2 += this.chip(c, cx2, y + 146, s, col, big ? 0x2B2416 : 0x14160A); }
    }
    // 오른쪽: 별 · 등급 · 새 작전
    const rx = CX + CW - 40;
    if (this.mode === 'campaign' && !locked) c.add(T(this, rx, y + 60, '★'.repeat(it.stars) + '☆'.repeat(3 - it.stars), 40, big ? '#C89010' : C.gold, { ox: 1, w: 900, shadow: false }));
    if (it.week) { if (it.week.best) { c.add(T(this, rx - 20, y + 64, fmt(it.week.best), 50, big ? '#9A6A10' : C.gold, { ox: 1, w: 900, shadow: false })); c.add(T(this, rx - 20, y + 116, '이번 주 최고', 22, big ? '#5A4A22' : C.sub, { ox: 1, w: 800, shadow: false })); } else c.add(T(this, rx, y + 60, '도전 전', 24, big ? '#8A7A50' : C.dim, { ox: 1, w: 800, shadow: false })); }
    else if (this.mode === 'war') { if (it.best) { c.add(T(this, rx - 20, y + 70, it.best.rank, 72, RCOL[it.best.rank], { ox: 1, w: 900, stroke: '#2B2416', thick: 6 })); c.add(T(this, rx - 20, y + 128, `${it.best.total}점`, 22, big ? '#5A4A22' : C.sub, { ox: 1, w: 800, shadow: false })); } else c.add(T(this, rx, y + 60, '도전 전', 24, big ? '#8A7A50' : C.dim, { ox: 1, w: 800, shadow: false })); }
    if (it.next && !big) { const nw = this.add.container(rx - 50, y + 150); const g = this.add.graphics(); g.fillStyle(0xFF6A3D, 1).fillRoundedRect(-50, -20, 100, 40, 20); nw.add([g, T(this, 0, 0, 'NEW', 22, '#FFFFFF', { w: 900, shadow: false })]); c.add(nw); this.tweens.add({ targets: nw, scale: 1.08, duration: 600, yoyo: true, repeat: -1 }); }
    if (locked) { const sh = this.add.graphics(); sh.fillStyle(0x000000, 0.35).fillRoundedRect(CX, y, CW, h, 26); c.add(sh); }
    // 누르면 펼침
    const z = this.add.zone(CX + CW / 2, y + (big ? 100 : h / 2), CW, big ? 200 : h).setInteractive({ useHandCursor: true }); c.add(z);
    z.on('pointerup', () => { if (!this.tapOk()) return; if (locked) return toast(this, `작전 ${it.n - 1}을(를) 먼저 이기면 열려요`, C.sub, TOPH + 60); if (this.sel === it) return; audio.play('sfx_click', { volume: 0.4 }); this.sel = it; this.drawList(false); });
    if (big) this.detail(c, it, y, h);
  }
  // 펼친 카드: 설명 · 별 조건 · 작은 지도 · 팁 · [이야기] [출격]
  detail(c, it, y, h) {
    const d = load(), map = it.map, x0 = CX + 40, wTxt = 560, lines = [];
    lines.push([it.custom ? '직접 만든 지도' : map.desc, '#4A3E1E', 26]);
    if (this.mode === 'campaign') { lines.push([`별 ★ 승리 · ★ ${map.par}일 안 · ★ 잃은 유닛 ${M.lossCap(map.par)}기 이하`, '#7A5A10', 23]); const best = d.bestDays[map.id]; if (best) lines.push([`최단 승리 ${best}일`, '#2F6A18', 23]); }
    if (it.week) {
      const wk = it.week, left = Math.max(0, wk.ends - Date.now()), dd = Math.floor(left / 864e5), hh = Math.floor(left / 3600e3) % 24;
      lines.push([`모두 ${COS[wk.co].name} 지휘관 · 교대 · 보급품 · 되돌리기 없음`, '#7A5A10', 23]);
      lines.push([`속도 + 전력 + 기술 · 기준 ${map.par}일보다 하루 빠르면 +${Math.round(1000 / map.par)}점`, '#7A5A10', 23]);
      lines.push([wk.best ? `이번 주 최고 ${fmt(wk.best)}점 (${wk.day}일) · ${wk.tries}번 도전` : `이번 주 첫 도전 · 마감까지 ${dd ? `${dd}일 ` : ''}${hh}시간`, '#2F6A18', 23]);
    }
    else if (this.mode === 'war') { lines.push([`점수 = 속도 + 전력 + 기술 (각 100) · 기준 ${map.par}일`, '#7A5A10', 23]); lines.push([it.best ? `최고 ${it.best.total}점 · ${it.best.rank} 등급 (${it.best.day}일)` : '아직 기록 없음 · S 등급은 270점 이상', '#2F6A18', 23]); }
    if (it.daily) lines.push([it.daily.best ? `오늘 최단 ${it.daily.best}일 · ${it.daily.tries}번 도전` : '오늘 처음 도전 · 어려움', '#2F6A18', 23]);
    const E = COS[map.enemyCo || 'scarlet'];
    if (!it.custom) lines.push([`적 ${E.name} · ${E.desc}`, '#8E2414', 22]);
    let ly = y + 220; for (const [s, col, sz] of lines) { const t = T(this, x0, ly, s, sz, col, { ox: 0, oy: 0, w: 800, shadow: false, wrap: wTxt, align: 'left' }); c.add(t); ly += t.height + 14; }
    if (map.tip) { const t = T(this, x0, ly + 2, `팁 · ${map.tip}`, 21, '#6B5A2A', { ox: 0, oy: 0, w: 700, shadow: false, wrap: wTxt, align: 'left' }); c.add(t); ly += t.height + 14; }
    // 출격 전 조언 (v0.12 · 시트 #5 · #7): 이번 지도에 필요한 유닛 3종 · 강 건너는 법
    const adv = mapAdvice(it.custom || this.mode === 'free' ? map : campaignMap(map)), ay = Math.max(ly + 4, y + h - 306);
    const ag = this.add.graphics(); ag.fillStyle(0x2B2416, 0.08).fillRoundedRect(x0 - 14, ay - 8, CW - 52, 170, 20); c.add(ag);
    c.add(T(this, x0, ay + 16, '이번 작전 추천 유닛', 22, '#7A5A10', { ox: 0, w: 900, shadow: false }));
    adv.units.forEach((a, i) => {
      const ux = x0 + i * 300, im = this.add.image(ux + 34, ay + 76, paintKey(this, `u_${a.t}_b`)); im.setScale(64 / Math.max(im.width, im.height)); c.add(im);
      c.add(T(this, ux + 74, ay + 60, UNITS[a.t].name, 24, '#2B2416', { ox: 0, w: 900, shadow: false }));
      c.add(T(this, ux + 74, ay + 92, a.why, 18, '#5A4A22', { ox: 0, w: 700, shadow: false, wrap: 215, align: 'left' }));
    });
    if (adv.river) c.add(T(this, x0, ay + 136, '강 건너기 · 보병은 걸어서 · 전차·차량은 다리(=)로 · 헬기는 날아서', 24, '#1E5A8A', { ox: 0, w: 800, shadow: false }));   /* v0.13: 21 → 24px */
    this.mini(c, it.custom || this.mode === 'free' ? map : campaignMap(map), CX + CW - 200, y + 340, 300, 250);
    const by = y + h - 70;
    if (this.mode === 'campaign' && STORY[map.id]) c.add(btn(this, x0 + 150, by, 300, 96, '이야기', () => { if (this.tapOk()) { this.mapId = map.id; this.story(STORY[map.id].pre, ['Brief', { ...this.data0, mapId: map.id, tag: this.tag ?? null }]); } }, { style: 'ghost', size: 28 }));
    if (it.week && bm.info.ok) {   /* 원어데이 안: 순위표는 원어데이 시트 · 내 자리 한 줄 */
      c.add(btn(this, x0 + 150, by, 300, 96, '순위 보기', () => { if (this.tapOk()) bm.rank.open(M.WEEK_BOARD); }, { style: 'ghost', size: 28 }));
      const mt = T(this, x0 + 320, by, '', 22, '#5A4A22', { ox: 0, w: 800, shadow: false }); c.add(mt);
      bm.rank.mine(M.WEEK_BOARD).then(r => { if (!mt.active || !r || !r.ok || !r.me) return; const me = r.me; mt.setText(me.rank ? `${me.rank}위` : me.tier ? `상위 ${me.tier}%` : ''); }).catch(() => {});
    }
    if (this.mode === 'war' && !it.week && rankOn()) c.add(btn(this, x0 + 150, by, 300, 96, '순위표', () => { if (this.tapOk()) rankPopup(this, `war:${map.id}`, `${map.name} 순위`, x => `${x.score}점 ${x.extra && x.extra.rank ? x.extra.rank : ''}`); }, { style: 'ghost', size: 28 }));
    const go = btn(this, CX + CW - 250, by, 420, 110, '출격', () => { if (this.tapOk()) this.openSheet(); }, { style: 'gold', icon: 'i_play', size: 40 }); c.add(go);
    this.tweens.add({ targets: go, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ── 출격 준비 시트 (아래에서 올라옴) ──
  openSheet() {
    if (this.sheet) this.sheet.destroy();
    const d = load(), it = this.sel, map = it.map;
    this.custom = it.custom || null; this.mapId = it.custom ? null : it.week ? it.map.id : it.id;
    this.ai = this.mode === 'campaign' ? it.st.ai : this.mode === 'daily' || this.mode === 'war' ? 'hard' : this.level;
    const root = this.add.container(0, 0).setDepth(900).setScrollFactor(0); this.sheet = root;
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x0A0C06, 0.7).setInteractive(); root.add(dim);
    const box = this.add.container(0, 0); root.add(box);
    const owned = k => (it.week ? k === it.week.co : this.versus || d.cos[k]), keys = Object.keys(COS).filter(owned);   /* 주간 작전: 그 주 지휘관 하나 (없는 지휘관도 빌려 줌) */
    const rowsOf = n => Math.ceil(n / (n > 8 ? Math.ceil(n / 2) : 8)), rowH = n => 70 + (rowsOf(n) - 1) * 112 + 150;
    const kitsOn = kitMode(this.mode) && !this.versus, kitH = kitsOn ? 170 : 0;
    const sh = 150 + rowH(keys.length) + (this.versus ? rowH(16) : keys.length > 1 ? rowH(keys.length) : 0) + (this.mode === 'free' ? (this.versus ? 130 : 230) : 0) + kitH + 190;
    const top = H - sh;
    box.add(this.add.existing(panel(this, W / 2, top + sh / 2 + 20, W - 20, sh + 40, { r: 40 })));
    box.add(this.add.rectangle(W / 2, top + 26, 120, 10, 0xFFFFFF, 0.25));
    box.add(T(this, 60, top + 82, '출격 준비', 40, C.text, { ox: 0, w: 900 }));
    box.add(T(this, W - 60, top + 82, `${it.daily ? '특수 작전' : it.week ? '이번 주 작전' : this.mode === 'war' ? `전쟁실 ${it.n}` : it.custom ? '내 지도' : `작전 ${it.n}`} · ${map.name}`, 26, C.gold, { ox: 1, w: 800 }));
    let y = top + 150;
    if (this.mode === 'free') {
      box.add(btn(this, W / 2 - 250, y + 30, 460, 84, 'AI 상대', () => { this.versus = false; this.openSheet(); }, { style: this.versus ? 'ghost' : 'gold', size: 30 }));
      box.add(btn(this, W / 2 + 250, y + 30, 460, 84, '둘이서 (한 폰)', () => { this.versus = true; this.openSheet(); }, { style: this.versus ? 'gold' : 'ghost', size: 30 }));
      if (!this.versus) ['easy', 'normal', 'hard'].forEach((l, i) => box.add(btn(this, W / 2 + (i - 1) * 320, y + 130, 300, 76, LV[l], () => { d.level = l; save(); this.level = l; this.openSheet(); }, { style: this.level === l ? 'olive' : 'ghost', size: 28 })));
      y += this.versus ? 130 : 230;
    }
    const row = (label, cur, pool, pick, col) => {
      box.add(T(this, 60, y, label, 28, C.text, { ox: 0, w: 900 }));
      const ks = Object.keys(COS).filter(pool), pr = ks.length > 8 ? Math.ceil(ks.length / 2) : 8, step = Math.min(124, (W - 120) / pr), sz = step - 12;
      ks.forEach((k, i) => {
        const x = 60 + step / 2 + (i % pr) * step, cy = y + 82 + Math.floor(i / pr) * (sz + 16), on = k === cur;
        const im = this.add.image(x, cy, `co_${k}`), fw = im.width; im.setCrop(0, 0, fw, fw * 0.92).setOrigin(0.5, (fw * 0.46) / im.height).setScale(sz / fw); box.add(im);
        const g = this.add.graphics(); g.lineStyle(on ? 6 : 2, on ? col : 0x6E7A40, 1).strokeRoundedRect(x - sz / 2 - 2, cy - sz / 2 - 2, sz + 4, sz + 4, 16); box.add(g);
        const z = this.add.zone(x, cy, sz, sz).setInteractive({ useHandCursor: true }); z.on('pointerup', () => pick(k)); box.add(z);
      });
      const lastY = y + 82 + (Math.ceil(ks.length / pr) - 1) * (sz + 16) + sz / 2;
      const C1 = COS[cur]; box.add(T(this, 60, lastY + 34, C1 ? `${C1.name} · ${C1.desc}` : '고르면 전투 중 얼굴을 눌러 교대 · 두 게이지가 다 차면 합동 필살기', 22, C.sub, { ox: 0, w: 800, wrap: W - 120 }));
      y = lastY + 100;
    };
    if (it.week) row('이번 주 지휘관 (모두 같은 지휘관)', it.week.co, owned, () => toast(this, '이번 주는 모두 같은 지휘관으로 겨뤄요', C.sub), 0xFFD45A);
    else row(this.versus ? '파랑 지휘관' : '출전 지휘관', this.co, owned, k => { this.co = k; if (!this.versus) { d.co = k; save(); } if (this.tag === k) this.tag = null; this.openSheet(); }, 0xFFD45A);
    if (this.versus) row('빨강 지휘관', this.co2, () => true, k => { this.co2 = k; this.openSheet(); }, 0xFF6A55);
    else if (keys.length > 1 && !it.week) row('교대 지휘관 (선택 · 다시 누르면 해제)', this.tag, owned, k => { if (k === this.co) return toast(this, '출전 지휘관과 다른 지휘관을 골라요', C.sub); this.tag = this.tag === k ? null : k; d.tag = this.tag; save(); this.openSheet(); }, 0x9BE07A);
    if (kitsOn) this.kitRow(box, y - 20);
    const autoOn = !this.versus && autoShow(this.mode, this.mapId);
    if (autoOn) box.add(btn(this, 230, H - 100, 380, 130, '자동 작전', () => this.autoOffer(), { style: 'olive', icon: ownedOAD() ? null : 'i_film', size: 34 }));
    box.add(btn(this, autoOn ? W - 300 : W / 2, H - 100, autoOn ? 520 : 600, 130, '작전 개시', () => this.start(), { style: 'gold', icon: 'i_play', size: 44 }));
    if (!this.sheetIn) { box.y = sh; this.tweens.add({ targets: box, y: 0, duration: 260, ease: 'Cubic.easeOut' }); }
    this.sheetIn = true;
    const close = () => { if (!this.sheet) return; if (this.mode === 'daily') return this.go('Home'); const s = this.sheet; this.sheet = null; this.sheetIn = false; this.tweens.add({ targets: box, y: sh, duration: 200, ease: 'Cubic.easeIn', onComplete: () => s.destroy() }); };
    dim.on('pointerup', () => { if (this.mode !== 'daily') close(); });
    if (this.unback) this.unback();
    this.unback = pushBack(() => { if (!this.sheet) return false; close(); return true; });
    root.once('destroy', () => { if (this.unback && this.sheet !== root) { /* 새 시트가 이어받음 */ } });
    this.events.once('shutdown', () => { if (this.unback) { this.unback(); this.unback = null; } });
  }
  restart(o) { this.scene.restart({ ...this.data0, mapId: this.mapId || (this.sel && this.sel.id), custom: this.custom, level: this.level, versus: this.versus, co1: this.co, co2: this.co2, tag: this.tag ?? null, ...o }); }
  start(gift, autoplay) {
    if (this.giftPop && this.giftPop.active && !this.giftPop.closing) return;
    if (!this.mapId && !this.custom) { const it = this.sel; this.custom = it.custom || null; this.mapId = it.custom ? null : it.week ? it.map.id : it.id; this.ai = this.mode === 'campaign' ? it.st.ai : this.mode === 'daily' || this.mode === 'war' ? 'hard' : this.level; }
    const mode = this.versus ? 'versus' : this.mode, d = load();
    const play = { mode, mapId: this.custom ? null : this.mapId, custom: this.custom, level: this.ai, co: this.co, enemyCo: this.versus ? this.co2 : undefined, tag: this.versus || this.tag === this.co ? null : this.tag };
    if (this.sel && this.sel.week && mode === 'war') return this.startWeek(play);
    if (autoplay && mode === 'campaign') { play.autoplay = true; gift = gift || null; }
    // 응원 선물: 같은 캠페인 작전 3연속 패배 → 이번 출격 시작 때 (순위 경쟁 판 · 자유 대전엔 없음)
    if (gift === undefined && mode === 'campaign') { const kind = helpCheck(this.mapId); if (kind) return this.offerGift(kind); }
    if (gift) play.support = gift;
    if (kitMode(mode) && this.kitSel.length) { play.kits = takeKits(this.kitSel); this.kitSel = []; }
    const st = mode === 'campaign' && STORY[this.mapId];
    if (st && st.pre && !(d.seen || {})[this.mapId]) { (d.seen ||= {})[this.mapId] = 1; save(); return this.story(st.pre, ['Play', play]); }
    this.go('Play', play);
  }
  // 주간 작전 시작: 원어데이에 판 표(run)를 받고 그 주 지휘관으로 (밖 · 끊김이면 표 없이 — 기록은 이 폰에만)
  async startWeek(play) {
    if (this.weekGo) return; this.weekGo = true;
    const wk = M.weekOp(), r = await bm.rank.start(M.WEEK_BOARD).catch(() => null);
    track('week_start', { m: wk.map.id, co: wk.co, ok: r && r.ok ? 1 : 0 });
    this.go('Play', { ...play, mapId: wk.map.id, co: wk.co, tag: null, week: { key: wk.key, co: wk.co, run: r && r.ok ? r.run : null } });
  }
  // 보급품 고르기 (보급 상점에서 산 것 · 한 판 소모) — 누르면 켜고 끄기
  kitRow(box, y) {
    box.add(T(this, 60, y, '보급품 (출격마다 하나)', 28, C.text, { ox: 0, w: 900 }));
    const total = KIT_ORDER.reduce((a, k) => a + kitCount(k), 0);
    if (!total) { box.add(T(this, 60, y + 70, '보급 상점(홈)에서 훈장 · 광고로 받을 수 있어요', 24, C.sub, { ox: 0, w: 800 })); return; }
    KIT_ORDER.forEach((k, i) => {
      const K = KITS[k], n = kitCount(k), on = this.kitSel.includes(k), x = 60 + i * 470, cy = y + 80;
      const g = this.add.graphics(); g.fillStyle(0x14160A, on ? 0.8 : 0.4).fillRoundedRect(x, cy - 46, 450, 92, 22).lineStyle(on ? 5 : 2, on ? 0xFFD45A : 0x6E7A40, 1).strokeRoundedRect(x, cy - 46, 450, 92, 22); box.add(g);
      const im = this.add.image(x + 50, cy, paintKey(this, K.icon)); im.setScale(64 / Math.max(im.width, im.height)); if (!n) im.setAlpha(0.35); box.add(im);
      box.add(T(this, x + 96, cy - 14, `${K.name}  ×${n}`, 26, n ? C.text : C.dim, { ox: 0, w: 900 }));
      box.add(T(this, x + 96, cy + 20, on ? '이번 출격에 사용 ✓' : n ? '눌러서 사용' : '없음', 20, on ? C.gold : C.sub, { ox: 0, w: 800 }));
      const z = this.add.zone(x + 225, cy, 450, 92).setInteractive({ useHandCursor: true }); box.add(z);
      z.on('pointerup', () => { if (!n) return toast(this, '홈의 보급 상점에서 받을 수 있어요', C.sub); this.kitSel = on ? [] : [k]; this.openSheet();   /* 한 출격에 하나만 (효과 ≤ 광고 보급 보너스 · help_bot) */ });
    });
  }
  // 자동 작전 (같은 작전 2번 넘게 막힘): 노력 인정 → 광고 1번 / 골드 → 아군 AI 가 지휘
  autoOffer() {
    if (this.autoPop && this.autoPop.active && !this.autoPop.closing) return;
    const left = autoLeft(), gold = bm.price('auto'), adOk = left > 0 && bm.info.ads && bm.info.ads.reward !== false;
    const p = this.autoPop = popup(this, '자동 작전', 900, 900, { depth: 1100 });
    p.content.add(T(this, 0, -250, '여러 번 끝까지 지휘했어요, 멋져요!', 34, C.text, { w: 900 }));
    p.content.add(T(this, 0, -190, '이번 판은 아군 AI 에게 맡겨 볼까요?', 30, C.gold, { w: 800 }));
    const g = this.add.graphics(); g.fillStyle(0x14160A, 0.55).fillRoundedRect(-380, -140, 760, 210, 26); p.content.add(g);
    ['적 장군과 같은 두뇌가 우리 부대를 지휘해요', '언제든 [직접 지휘]로 이어받을 수 있어요', '자동으로 이기면 승리 별 1개 · 다음 작전이 열려요'].forEach((s, i) => p.content.add(T(this, -350, -96 + i * 60, `· ${s}`, 25, C.text, { ox: 0, w: 800 })));
    const go = () => { p.close(); track('auto_start', { m: this.mapId }); this.time.delayedCall(160, () => this.start(null, true)); };
    const bw = gold ? 360 : 560, xs = gold ? [-195, 195] : [0];
    if (adOk) {
      const b = btn(this, xs[0], 170, bw, 120, ownedOAD() ? '소장 혜택 · 바로' : '광고 보고 시작', async () => {
        b.setEnabled(false); const r = await takeAuto('ad'); if (r.ok) return go();
        b.setEnabled(true); const m = failMsg(r); if (m) toast(this, m, C.sub);
      }, { style: 'gold', icon: ownedOAD() ? null : 'i_film', size: 30 }); p.content.add(b);
    } else p.content.add(T(this, xs[0], 170, left ? '지금은 광고를 볼 수 없어요' : '오늘 광고 자동 작전은 다 썼어요', 24, C.sub, { w: 800, wrap: bw }));
    if (gold) {
      const b2 = btn(this, xs[1], 170, bw, 120, `🪙${gold} 시작`, async () => {
        b2.setEnabled(false); const r = await takeAuto('gold'); if (r.ok) return go();
        b2.setEnabled(true); const m = failMsg(r); if (m) toast(this, m, C.sub);
      }, { style: 'olive', size: 30, ls: 0 }); p.content.add(b2);
    }
    p.content.add(T(this, 0, 270, `광고 오늘 ${left}번 남음 · 막힌 작전만`, 24, C.sub, { w: 800 }));
    p.content.add(btn(this, 0, 370, 420, 90, '직접 해 볼게요', () => p.close(), { style: 'ghost', size: 28 }));
  }
  // 응원 선물 창: 노력 인정 → "응원 선물 · 챙겨 드릴게요" → [받을게요] [혼자 해 볼게요]
  offerGift(kind) {
    const sp = SUPPORT[kind], n = fails(this.mapId), m = { m: this.mapId, gift: kind, fails: n };
    track('help_offer', m);
    const p = this.giftPop = popup(this, '응원 선물', 900, 960, { closable: false, onBack: () => { track('help_decline', m); p.close(); } });
    p.content.add(T(this, 0, -250, `${n}번이나 끝까지 지휘했어요.`, 38, C.text, { w: 900 }));
    p.content.add(T(this, 0, -195, '포기하지 않는 지휘, 정말 멋져요!', 32, C.gold, { w: 800 }));
    const g = this.add.graphics(); g.fillStyle(0x14160A, 0.55).fillRoundedRect(-380, -140, 760, 230, 30); p.content.add(g);
    sp.units.forEach((t, i) => { const im = this.add.image(-250 + i * 120, -25, paintKey(this, `u_${t.split(':')[0]}_b`)); im.setScale(150 / Math.max(im.width, im.height)); p.content.add(im); });
    p.content.add(T(this, -130 + (sp.units.length - 1) * 60, -60, '응원 선물 · 챙겨 드릴게요', 30, C.text, { ox: 0, w: 900 }));
    p.content.add(T(this, -130 + (sp.units.length - 1) * 60, -10, `${sp.desc} — 본부 옆에서 합류`, 26, C.green, { ox: 0, w: 800 }));
    p.content.add(T(this, 0, 150, '이번 출격 한 번만 · 별 · 기록은 그대로', 24, C.sub, { w: 800 }));
    p.content.add(btn(this, 0, 260, 560, 120, '받을게요', () => { track('help_take', m); p.close(); this.time.delayedCall(160, () => this.start(kind)); }, { style: 'gold', size: 38 }));
    p.content.add(btn(this, 0, 380, 420, 90, '혼자 해 볼게요', () => { track('help_decline', m); p.close(); this.time.delayedCall(160, () => this.start(null)); }, { style: 'ghost', size: 28 }));
  }
  story(lines, next) {
    const id = this.mapId || (this.sel && this.sel.id), map = MAPS.find(m => m.id === id), stg = M.STAGES.find(s => s.id === id);
    this.go('Story', { lines, foe: map.enemyCo || 'scarlet', title: stg ? `작전 ${stg.n} · ${map.name}` : map.name, next });
  }
  // 작은 지도 그림 (지형 색 · 건물 · 시작 유닛)
  mini(c, map, cx, cy, mw, mh) {
    const s = new Sim(map), ts = Math.floor(Math.min(mw / s.w, mh / s.h)), x0 = cx - ts * s.w / 2, y0 = cy - ts * s.h / 2, g = this.add.graphics(); c.add(g);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const t = s.tile(x, y), col = TCOL[t.t] ?? 0x8DB05A;
      g.fillStyle(t.t === 'port' ? 0x2A6AB0 : col, 1).fillRect(x0 + x * ts, y0 + y * ts, ts, ts);
      if (['city', 'base', 'air', 'hq', 'port'].includes(t.t)) { const im = this.add.image(x0 + x * ts + ts / 2, y0 + y * ts + ts / 2, `b_${t.t}_${t.owner === 1 ? 'b' : t.owner === 2 ? 'r' : 'n'}`); im.setScale(ts * 1.1 / Math.max(im.width, im.height)); c.add(im); }
    }
    for (const u of s.units) { const im = this.add.image(x0 + u.x * ts + ts / 2, y0 + u.y * ts + ts / 2, `u_${u.type}_${u.p === 1 ? 'b' : 'r'}`); im.setScale(ts * 0.9 / Math.max(im.width, im.height)); c.add(im); }
    const f = this.add.graphics(); f.lineStyle(4, 0x2B2416, 0.8).strokeRoundedRect(x0 - 2, y0 - 2, ts * s.w + 4, ts * s.h + 4, 6); c.add(f);
  }
  go(k, data) { audio.stopMusic(); this.cameras.main.fadeOut(200, 20, 22, 10); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(k, data)); }
}
