// 서재 (Choices 식): 작품 표지 · 화 목록(진행·잠금) · 곧 공개 모드(냥카페 · 오늘의 코디) · 코인
import { W, H, TITLE, TITLE_EN, VERSION } from '../config.js?v=674de61f99';
import { T, C, btn, iconBtn, panel, popup, toast } from '../ui.js?v=674de61f99';
import { audio } from '../audio.js?v=674de61f99';
import { load } from '../save.js?v=674de61f99';
import { SERIES, EPISODES, SEASONS, seasonOf, epNo, palOf } from '../episodes.js?v=674de61f99';
import { loadEp } from './Boot.js?v=674de61f99';
import { medal, TIERS } from '../replay.js?v=674de61f99';
import { cafeData } from '../cafe/state.js?v=674de61f99';
import { coordData, todayTheme, doneToday, wearNow } from '../coord/state.js?v=674de61f99';
import { buildLook } from '../coord/look.js?v=674de61f99';
import { waitLeft, fmtWait } from '../bm.js?v=674de61f99';
import { nextOffer } from '../bmui.js?v=674de61f99';
import { oadOn } from '../bm.js?v=674de61f99';
import { SPECIAL, hasCard } from '../special.js?v=674de61f99';
import { inOAD, exitToOAD } from '../oad.js?v=674de61f99';

export class LibraryScene extends Phaser.Scene {
  constructor() { super('Library'); }
  create(data) {
    // 새 버전이 배포됐으면 다시 불러옴 (열어 둔 채로 배포되면 옛 정답 데이터 + 새 그림이 섞여 정답이 안 맞음)
    fetch(`src/config.js?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.text()).then(t => { const m = t.match(/VERSION = '([^']+)'/); if (m && m[1] !== VERSION && this.scene.isActive()) location.reload(); }).catch(() => {});   // 게임 중에는 새로고침하지 않음 (서재에 있을 때만)
    const d = load();
    // 표지: 웹툰 2컷(도현) 크게 + 어둡게 + 제목 · 시즌마다 색(pal) · 닫힌 시즌(실서버의 시즌 3)은 '곧 공개' 카드만
    const nextUp0 = EPISODES.findIndex(e => (d.ep[e.id] || {}).step !== 'done'), lastOpen = SEASONS.filter(se => se.open !== false).pop().n;
    this.season = (data && data.season) || (nextUp0 >= 0 ? seasonOf(EPISODES[nextUp0]) : lastOpen); const SS = SEASONS[this.season - 1], P = palOf(this.season), shut = SS.open === false;
    this.add.rectangle(W / 2, H / 2, W, H, P.bg);
    const cov = this.add.image(W / 2, 0, shut || !this.textures.exists(SS.cover) ? 't11_2' : SS.cover).setOrigin(0.5, 0); cov.setScale(W / cov.width * 1.25); cov.y = -60; if (shut) cov.setTint(0x30302C);
    const g = this.add.graphics(); for (let i = 0; i < 60; i++) g.fillStyle(P.bg, i / 60).fillRect(0, 380 + i * 10, W, 10); g.fillStyle(P.bg, 1).fillRect(0, 980, W, H);
    // 위 막대(코인 · 설정): 스크롤해도 화면 위에 고정 (tick 에서 카메라 위치를 따라감)
    const head = this.head = this.add.container(0, 0).setDepth(20), hbg = this.add.graphics(); hbg.fillStyle(P.bg, 1).fillRect(0, 0, W, 150).fillStyle(P.line, 0.35).fillRect(0, 147, W, 3); hbg.setAlpha(0.55);
    // 왼쪽 위 '원어데이' (QA 시트 #1 · 룬 다이스 홈과 같은 방식) · 코인은 그 옆 · 오른쪽 설정
    this.exitBtn = btn(this, 160, 74, 240, 88, '↩ 원어데이', () => this.toOAD(), { style: 'brown', size: 28 });
    head.add([hbg, this.exitBtn, T(this, 310, 76, `● ${d.coins}`, 34, C.gold, { ox: 0, w: 900, shadow: true }), iconBtn(this, W - 76, 76, 'gear', () => this.settings(), 88, { dark: true })]);
    this.cameras.main.setBackgroundColor(P.bg); this.modal = false;
    T(this, 60, 760, `로맨스 미스터리 · 시즌 ${SS.n}`, 28, P.sub, { ox: 0, w: 800, shadow: true });
    T(this, 56, 840, SS.title, 104, '#FFFFFF', { ox: 0, w: 900, shadow: true });
    T(this, 62, 925, `${SS.en} — ${SS.tag}`, 26, C.sub, { ox: 0, w: 700, shadow: true });
    // 화 목록 (10화 · 위아래로 끌어서 스크롤)
    let y = 1010;
    // 시즌 탭
    SEASONS.forEach((se, k) => { const on = se.n === this.season, x = 60 + k * 300, tg = this.add.graphics(); tg.fillStyle(on ? P.tab : P.tabOff, 1).fillRoundedRect(x, y, 280, 76, 38);
      const tt = T(this, x + 140, y + 38, `시즌 ${se.n}`, 30, on ? '#FFFFFF' : C.sub, { w: 900 }); const z = this.add.zone(x + 140, y + 38, 280, 76).setInteractive({ useHandCursor: true }); z.on('pointerup', () => { if (this.dragged || on) return; audio.play('sfx_page', { volume: 0.5 }); this.scene.restart({ season: se.n }); }); });
    y += 110; const eps = EPISODES.filter(e => seasonOf(e) === this.season);
    if (shut) {   // 닫힌 시즌: 줄거리 · 그림 없이 '곧 공개' 카드 하나 (실서버)
      const sc = this.add.container(W / 2, y + 150), sg = this.add.graphics(); sg.fillStyle(P.card, 1).fillRoundedRect(-480, -140, 960, 280, 28).lineStyle(3, P.line, 1).strokeRoundedRect(-480, -140, 960, 280, 28); sc.add(sg);
      sc.add(T(this, 0, -60, '곧 공개', 52, '#FFFFFF', { w: 900 })); sc.add(T(this, 0, 20, SS.soon, 26, P.sub, { w: 800, wrap: 860 })); sc.add(T(this, 0, 92, `시즌 ${SS.n} · ${SS.title}`, 24, C.sub, { w: 800 }));
      y += 330;
    } else { T(this, 60, y, `에피소드 · ${eps.length}화 완결`, 34, C.text, { ox: 0, w: 900 }); y += 70; }
    const nextUp = EPISODES.findIndex(e => (d.ep[e.id] || {}).step !== 'done');
    this.cards = [];
    for (let i = 0; i < eps.length; i++) {
      const ep = eps[i], st = ep ? (d.ep[ep.id] || {}).step : null, open = !!ep, done = st === 'done', wl = waitLeft(ep);   // wl: 다음 화 기다리기 (0 = 열림)
      const card = this.add.container(W / 2, y + 70), bg = this.add.graphics();
      bg.fillStyle(open ? P.card : P.cardOff, 1).fillRoundedRect(-480, -66, 960, 132, 24).lineStyle(3, done ? 0xF0B65A : open ? P.line : P.lineOff, 1).strokeRoundedRect(-480, -66, 960, 132, 24);
      card.add(bg);
      if (open) card.add(this.add.image(-400, 0, this.thumb(ep)));   // 마스크 없이 미리 둥글게 잘라 둔 그림 (스크롤해도 안 깨짐)
      card.add(T(this, -300, -24, `${i + 1}화${open ? ' · ' + ep.teaser : ''}`, 24, open ? P.sub : C.dim, { ox: 0, w: 700 }));
      card.add(T(this, -300, 22, open ? ep.title : '다음 주 공개', 36, open ? C.text : C.dim, { ox: 0, w: 900 }));
      if (done) { const ms = ['hunt', 'evidence'].map(k => medal(ep.id, k)); ms.forEach((m, k) => { if (m >= 0) card.add(this.add.circle(300 + k * 34, 36, 13, TIERS[m].c)); }); }
      if ((d.hl || {})[ep.id]) card.add(T(this, 440, 30, '📰 이 화의 1면', 20, P.accent, { ox: 1, w: 900 }));   // 시즌 3 「마감 1면」에서 맞힌 제목 (다시 보기 창에서 읽음)
      if (wl) card.add(T(this, 440, 0, wl === Infinity ? '🔒' : `⏳ ${fmtWait(wl)}`, 26, wl === Infinity ? C.dim : '#FFD98A', { ox: 1, w: 900 }));
      else card.add(T(this, 440, done ? -14 : 0, done ? '다시 보기' : st && st !== 'intro' ? '이어 보기' : open ? '보기' : '🔒', 28, done ? C.gold : open ? P.sub : C.dim, { ox: 1, w: 900 }));
      if (open) { card.setSize(960, 132).setInteractive({ useHandCursor: true }).on('pointerup', p => { if (!this.dragged) this.play(ep); }); if (EPISODES.indexOf(ep) === nextUp) this.tweens.add({ targets: card, scale: 1.02, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
      this.cards.push(card); y += 156;
    }
    // 추억 앨범 (특별 선택지 보너스 장면의 추억 카드 · 이 시즌 10장) — 원어데이 안에서만
    if (oadOn() && !shut) {
      const got = eps.filter(e => hasCard(e.id)).length;
      y += 20; T(this, 60, y, '추억 앨범', 34, C.text, { ox: 0, w: 900 }); T(this, W - 60, y, `${got} / ${eps.length}`, 26, C.gold, { ox: 1, w: 900 }); y += 46;
      T(this, 60, y, '이야기 속 💗 특별 선택지에서 모여요 · 눌러서 다시 보기', 22, C.sub, { ox: 0, w: 700 }); y += 40;
      const cw = 176, ch = 230;
      eps.forEach((ep, i) => {
        const x = 60 + cw / 2 + (i % 5) * (cw + 10), cy = y + ch / 2 + Math.floor(i / 5) * (ch + 14), have = hasCard(ep.id), sp = SPECIAL[ep.id];
        const c = this.add.container(x, cy), g = this.add.graphics();
        g.fillStyle(have ? 0xFFF6F8 : P.cardOff, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 18).lineStyle(3, have ? 0xF0B65A : P.lineOff, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 18); c.add(g);
        const im = this.add.image(0, -40, this.thumb(ep)).setScale(1.12); if (!have) im.setAlpha(0.22); c.add(im);
        c.add(T(this, 0, 50, have ? sp.card : `${epNo(ep)}화`, have ? 19 : 22, have ? C.ink : C.dim, { w: 900, wrap: cw - 16 }));
        c.add(T(this, 0, 92, have ? '💗 다시 보기' : '🔒', 18, have ? '#E8628A' : C.dim, { w: 800 }));
        c.setSize(cw, ch).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.dragged) return;
          if (!have) return toast(this, `${epNo(ep)}화 이야기의 💗 특별 선택지에서 얻어요`);
          audio.play('sfx_page', { volume: 0.6 }); this.cameras.main.fadeOut(250, 30, 10, 26); this.cameras.main.once('camerafadeoutcomplete', () => loadEp(this, ep, () => this.scene.start('Story', { id: ep.id, part: 'special' }))); });
      });
      y += Math.ceil(eps.length / 5) * (ch + 14) + 10;
    }
    // 곧 공개 모드
    // 나만의 공간: 냥카페 (+ 오늘의 코디 준비 중)
    y += 30; T(this, 60, y, '나만의 공간', 34, C.text, { ox: 0, w: 900 }); y += 50;
    const st = cafeData(), cafeC = this.add.container(W / 2, y + 140), cg = this.add.graphics();
    cg.fillStyle(P.card, 1).fillRoundedRect(-480, -140, 960, 280, 28).lineStyle(3, 0xF0B65A, 1).strokeRoundedRect(-480, -140, 960, 280, 28);
    cafeC.add([cg, this.add.image(-290, 0, this.cafeThumb())]);
    cafeC.add(T(this, -60, -70, '서윤의 냥카페', 40, C.text, { ox: 0, w: 900 }));
    cafeC.add(T(this, -60, -16, '별로 꾸미고, 고양이 손님을 맞이해요', 24, C.sub, { ox: 0, w: 700 }));
    cafeC.add(T(this, -60, 46, `★ ${st.stars}   ·   손님 ${Object.keys(st.cafe.met).length} / 24`, 28, C.gold, { ox: 0, w: 900 }));
    cafeC.add(T(this, 440, 100, '들어가기 ›', 26, P.sub, { ox: 1, w: 900 }));
    cafeC.setSize(960, 280).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.dragged) return; audio.play('sfx_page', { volume: 0.6 }); this.cameras.main.fadeOut(250, 30, 10, 26); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Cafe')); });
    y += 300;
    // 오늘의 코디 카드: 오늘 입은 서윤 + 오늘의 상황
    const cd = coordData(), th = todayTheme(), done = doneToday(), coC = this.add.container(W / 2, y + 150), og = this.add.graphics();
    og.fillStyle(P.card, 1).fillRoundedRect(-480, -150, 960, 300, 28).lineStyle(3, done ? 0xF0B65A : P.line, 1).strokeRoundedRect(-480, -150, 960, 300, 28); coC.add(og);
    coC.add(T(this, -160, -82, '오늘의 코디', 40, C.text, { ox: 0, w: 900 }));
    coC.add(T(this, -160, -26, `오늘의 상황 · ${th.t}`, 26, P.sub, { ox: 0, w: 800 }));
    coC.add(T(this, -160, 26, `${th.by}: "${th.line}"`, 22, C.sub, { ox: 0, w: 700, wrap: 600, align: 'left' }));
    coC.add(T(this, 440, 112, done ? '오늘 완료 ✓' : '코디하러 가기 ›', 26, done ? C.gold : P.sub, { ox: 1, w: 900 }));
    if (!done) this.tweens.add({ targets: coC, scale: 1.015, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const w = wearNow(), ids = [w.o, w.hair, w.bag, w.prop].filter(Boolean), put = () => { const lk = buildLook(this, w.o, w, 270); lk.setPosition(-330, 140); coC.add(lk); };
    const need = ids.filter(k => !this.textures.exists(k)); if (need.length) { need.forEach(k => this.load.image(k, `assets/coord/${k}.webp`)); this.load.once('complete', put); this.load.start(); } else put();
    coC.setSize(960, 300).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.dragged) return; audio.play('sfx_page', { volume: 0.6 }); this.cameras.main.fadeOut(250, 30, 10, 26); this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Coord')); });
    y += 330;
    // 스크롤: 카메라를 위아래로 · 끌었으면 카드 탭 무시 · 마스크(썸네일)는 카메라와 함께 움직이도록 따로 옮김
    const cam = this.cameras.main; cam.setBounds(0, 0, W, Math.max(H, y)); this.dragged = false;
    this.input.on('pointerdown', p => { this.dragY = p.y; this.dragS = cam.scrollY; this.dragged = false; this.vel = 0; });
    this.input.on('pointermove', p => { if (!p.isDown || this.dragY == null || this.modal) return; const dy = p.y - this.dragY; if (Math.abs(dy) > 14) this.dragged = true; if (this.dragged) { const ns = Phaser.Math.Clamp(this.dragS - dy, 0, Math.max(0, y - H)); this.vel = ns - cam.scrollY; cam.scrollY = ns; } });
    this.input.on('pointerup', () => { this.dragY = null; }); this.input.on('pointerupoutside', () => { this.dragY = null; });
    const tick = () => { if (this.dragY == null && Math.abs(this.vel) > 0.5) { this.vel *= 0.92; cam.scrollY = Phaser.Math.Clamp(cam.scrollY + this.vel, 0, Math.max(0, y - H)); } head.y = cam.scrollY; hbg.setAlpha(Math.min(1, 0.55 + cam.scrollY / 400)); };
    this.events.on('update', tick); this.events.once('shutdown', () => this.events.off('update', tick));
    // 이어 볼 화가 화면 아래에 있으면 거기까지 내려 줌
    const ni = eps.indexOf(EPISODES[nextUp]); if (ni > 2) cam.scrollY = Phaser.Math.Clamp(1190 + ni * 156 - H * 0.55, 0, Math.max(0, y - H));
    this.input.on('wheel', (p, o, dx, dy) => { if (this.modal) return; cam.scrollY = Phaser.Math.Clamp(cam.scrollY + dy, 0, Math.max(0, y - H)); });
    this.cameras.main.fadeIn(300, 30, 10, 26); window.__lib = this;
    const auto = data && data.auto && EPISODES.find(e => e.id === data.auto); if (auto && seasonOf(auto) !== this.season) return this.scene.restart({ auto: data.auto, season: seasonOf(auto) }); if (auto) this.time.delayedCall(350, () => this.play(auto));
  }
  // 냥카페 썸네일: 카페 방 그림 창가 쪽을 둥글게
  cafeThumb() {
    const key = 'th_cafe'; if (this.textures.exists(key)) return key; const src = this.textures.get('cafe_room').getSourceImage(), w = 340, h = 240, c = this.textures.createCanvas(key, w, h), g = c.getContext();
    g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, h, 22); else g.rect(0, 0, w, h); g.clip(); g.drawImage(src, 180, 180, 680, 480, 0, 0, w, h); c.refresh(); return key;
  }
  // 서재 썸네일: 웹툰 3컷을 132x112 둥근 사각형으로 잘라 텍스처로 한 번 만들어 둠
  thumb(ep) {
    const key = `th_${ep.id}`; if (this.textures.exists(key)) return key;
    const src = this.textures.get(ep.toon[2].img).getSourceImage(), w = 132, h = 112, c = this.textures.createCanvas(key, w, h), g = c.getContext();
    const k = Math.max(w / src.width, h / src.height), sw = w / k, sh = h / k;
    g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, h, 18); else g.rect(0, 0, w, h); g.clip();
    g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h); c.refresh(); return key;
  }
  // 다 본 화: 원하는 단계만 골라 다시 (숨은 물건 · 증거는 다시 하기 등급)
  replayMenu(ep) {
    const p = popup(this, 900, 1000), c = p.content, go = (key, data) => { p.close(); this.cameras.main.fadeOut(250, 30, 10, 26); this.cameras.main.once('camerafadeoutcomplete', () => loadEp(this, ep, () => this.scene.start(key, data))); };
    c.add(T(this, 0, -410, `${epNo(ep)}화 · ${ep.title}`, 40, C.ink, { w: 900 }));
    const hl = (load().hl || {})[ep.id];
    c.add(T(this, 0, -355, hl ? `📰 이 화의 1면 「${hl}」` : '보고 싶은 단계를 골라요', hl ? 22 : 24, hl ? '#8A5A1E' : C.dim, { w: 800, wrap: 820 }));
    [['이야기 처음부터', null, () => go('Story', { id: ep.id, part: 'intro' })], ['단서 찾기 · 다시 하기', 'hunt', () => go('Hunt', { id: ep.id })], ['증거 대조 · 다시 하기', 'evidence', () => go('Evidence', { id: ep.id })], ['웹툰 결말 다시 보기', null, () => go('Toon', { id: ep.id })]].forEach(([t, kind, fn], i) => {
      const y = -230 + i * 150, row = this.add.container(0, y), g = this.add.graphics(); g.fillStyle(0xFFFFFF, 1).fillRoundedRect(-400, -60, 800, 120, 24).lineStyle(3, 0xF0D6DF, 1).strokeRoundedRect(-400, -60, 800, 120, 24); row.add(g);
      row.add(T(this, -360, 0, t, 32, C.ink, { ox: 0, w: 900 }));
      if (kind) { const m = medal(ep.id, kind), mg = this.add.graphics(); mg.fillStyle(m >= 0 ? TIERS[m].c : 0xE6DCE0, 1).fillCircle(320, 0, 40); row.add([mg, T(this, 320, 0, m >= 0 ? TIERS[m].n : '-', 20, '#3A2431', { w: 900 })]); }
      row.setSize(800, 120).setInteractive({ useHandCursor: true }).on('pointerup', () => { audio.play('sfx_click', { volume: 0.4 }); fn(); }); c.add(row);
    });
    c.add(T(this, 0, 380, '다시 하기 등급: 브론즈 → 실버(● 30 · ★ 1) → 골드(★ 2 · 코디 선물)', 22, '#C25A80', { w: 800, wrap: 800 }));
  }
  play(ep) { if (waitLeft(ep)) { audio.play('sfx_page', { volume: 0.5 }); this.modal = true; const p = nextOffer(this, ep, epNo(ep), () => this.scene.restart({ auto: ep.id })); p.root.once('destroy', () => { this.modal = false; }); return; }
    if ((load().ep[ep.id] || {}).step === 'done') { audio.play('sfx_page', { volume: 0.6 }); return this.replayMenu(ep); } audio.play('sfx_page', { volume: 0.6 }); const st = (load().ep[ep.id] || {}).step; this.cameras.main.fadeOut(250, 30, 10, 26); this.cameras.main.once('camerafadeoutcomplete', () => loadEp(this, ep, () => st === 'hunt' ? this.scene.start('Hunt', { id: ep.id }) : this.scene.start('Story', { id: ep.id, part: st === 'mid' || st === 'evidence' ? 'mid' : st === 'after' || st === 'toon' ? 'after' : st === 'hunt' ? 'hunt' : 'intro' }))); }
  /* 원어데이로: 원어데이 안이면 SDK 나가기(oad.js exitToOAD = oad:exit) · 단독 링크면 원어데이 사이트 (테스트 서버에서 열었으면 그 서버 첫 화면) */
  toOAD() {
    if (this.dragged) return;
    if (inOAD) return exitToOAD();
    const h = location.hostname, site = /(^|\.)oneaday\.kr$/.test(h) ? `${location.protocol}//${h}/` : 'https://oneaday.kr/';
    location.href = site;
  }
  settings() { this.modal = true; const d = load(), p = popup(this, 700, 420, { onClose: () => { this.modal = false; } }); p.content.add(T(this, 0, -120, '설정', 44, C.ink, { w: 900 })); const b = btn(this, 0, 40, 420, 110, d.sfx ? '효과음 켜짐' : '효과음 꺼짐', () => { const on = audio.toggleSfx(); b.setLabel(on ? '효과음 켜짐' : '효과음 꺼짐'); }, { style: 'cream' }); p.content.add(b); }
}
