// 프리미엄 UI 키트: 깔끔한 글자 · 유리 패널 · 그라데이션 버튼 · 선 아이콘 (모두 코드로 그림 — 선명하고 가벼움)
import { W, H, FONT } from './config.js?v=6022a83e70';
import { audio } from './audio.js?v=6022a83e70';
import { pushBack } from './oad.js?v=6022a83e70';

export const C = {
  ink: '#0B1026', text: '#F4F6FF', sub: '#9AA3D6', dim: '#5E679A', gold: '#F5C451', cyan: '#5EE3FF', pink: '#FF6FAE', green: '#5BE39A',
};
export const fmt = n => Math.floor(n).toLocaleString('en-US');

// 가장 작은 글씨 (QA 30 · 2026-11-16 '제일 작은 글씨가 폰에서 보기 매우 힘듦'): 화면 가로 1080 기준 26px = 폰 390 에서 9.4px
//   예전엔 16~24px(폰 5.8~8.7px) 글씨가 화면마다 흩어져 있었음 → 글자를 만드는 한 곳(T)에서 바닥을 정해 어느 화면도 이보다 작게 못 씀
//   (새 글자를 작게 넣어도 자동으로 올라감 · tools/qa1116_e2e.mjs D 가 모든 화면 · 창에서 26px 미만 · 겹침 · 화면 밖을 검사)
export const MIN_FONT = 26;
// 글자: 굵기(700/800/900) · 자간 · 은은한 그림자 (굵은 외곽선 없이) · o.fit = 이 너비를 넘으면 가로로만 좁힘(높이는 그대로 — 긴 이름용)
export function T(scene, x, y, s, size = 44, color = C.text, o = {}) {
  size = Math.max(MIN_FONT, size);
  const t = scene.add.text(x, y, s, {
    fontFamily: FONT, fontStyle: String(o.w || 800), fontSize: `${size}px`, color, align: o.align || 'center',
    wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: true } : undefined, lineSpacing: o.lh ?? 6, resolution: 2,
    stroke: o.stroke || '#000000', strokeThickness: o.stroke ? (o.thick || 6) : 0,
  }).setOrigin(o.ox ?? 0.5, o.oy ?? 0.5);
  if (o.ls) t.setLetterSpacing(o.ls);
  if (o.fit) { const fit = () => t.setScale(1).setScale(t.width > o.fit ? Math.max(0.7, o.fit / t.width) : 1, 1), st = t.setText; fit(); t.setText = v => { st.call(t, v); fit(); return t; }; }
  if (o.shadow !== false) t.setShadow(0, Math.max(2, size * 0.06), 'rgba(0,0,0,0.45)', Math.max(4, size * 0.12), false, true);
  return t;
}

// 둥근 사각형 — 모서리 반지름이 높이·너비의 절반을 넘으면 arcTo 가 바깥으로 뾰족하게 튀므로(뿔 모양 자국) 반드시 줄임
const rr = (g, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
function canvasTex(scene, key, w, h, draw) { if (scene.textures.exists(key)) return key; const c = scene.textures.createCanvas(key, w, h); draw(c.getContext(), w, h); c.refresh(); return key; }

// 유리 패널 (반투명 남색 + 얇은 밝은 테두리 + 위쪽 은은한 빛)
export function panel(scene, x, y, w, h, o = {}) {
  const r = o.r ?? 36, key = `pnl2_${w}_${h}_${r}_${o.tone || 'n'}`;
  // 그림자가 잘리지 않게 여백을 넉넉히 (그림자 번짐 24 + 아래로 10)
  canvasTex(scene, key, w + 96, h + 96, (g) => {
    g.translate(48, 48);
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
    rr(g, 0, 0, w, h, r);
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (o.tone === 'gold') { gr.addColorStop(0, 'rgba(70,52,20,0.92)'); gr.addColorStop(1, 'rgba(36,26,12,0.92)'); }
    else { gr.addColorStop(0, 'rgba(30,38,86,0.9)'); gr.addColorStop(1, 'rgba(16,21,52,0.92)'); }
    g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
    rr(g, 1.5, 1.5, w - 3, h - 3, r - 1.5); g.lineWidth = 3; g.strokeStyle = o.tone === 'gold' ? 'rgba(245,196,81,0.55)' : 'rgba(255,255,255,0.10)'; g.stroke();
    const hl = g.createLinearGradient(0, 0, 0, Math.min(120, h * 0.4)); hl.addColorStop(0, 'rgba(255,255,255,0.07)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    rr(g, 3, 3, w - 6, Math.min(120, h * 0.4), r - 3); g.fillStyle = hl; g.fill();
  });
  return scene.add.image(x, y, key);
}

// 버튼: gold(주 버튼) · indigo(보조) · ghost(테두리만)
const STY = {
  gold: { a: '#FFE08A', b: '#F2B53A', c: '#C98612', text: '#2A1A00' },
  indigo: { a: '#7B8CFF', b: '#4F5FE0', c: '#3240B0', text: '#FFFFFF' },
  green: { a: '#8BF3B9', b: '#36C77B', c: '#21935A', text: '#06301B' },
  ghost: { a: 'rgba(255,255,255,0.10)', b: 'rgba(255,255,255,0.06)', c: 'rgba(255,255,255,0.25)', text: '#F4F6FF' },
  /* QA 24: 오늘의 상점 전용 (룬 컬렉션 ghost 와 한눈에 구분) · QA 23: 광고 보상 전용 (제단 화면에서 가장 먼저 눈에 띄게) */
  shop: { a: '#FFA8BE', b: '#EE5A84', c: '#B23860', text: '#FFFFFF' },
  ad: { a: '#8CF6FF', b: '#22C3EC', c: '#0B86B4', text: '#03263A' },
};
export function btn(scene, x, y, w, h, label, onClick, o = {}) {
  const st = STY[o.style || 'gold'], r = o.r ?? h / 2, key = `btn2_${o.style || 'gold'}_${w}_${h}`;
  // 그림자(번짐 18 · 아래 10)가 잘려 모서리에 각진 자국이 남지 않게 여백을 넉넉히 — 버튼 중심은 예전과 같게
  canvasTex(scene, key, w + 80, h + 80, (g) => {
    g.translate(40, 34);
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 18; g.shadowOffsetY = 10;
    rr(g, 0, 6, w, h - 6, r); g.fillStyle = st.c; g.fill(); g.shadowColor = 'transparent';
    rr(g, 0, 0, w, h - 8, r); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, st.a); gr.addColorStop(1, st.b); g.fillStyle = gr; g.fill();
    rr(g, 6, 5, w - 12, (h - 8) * 0.45, r * 0.8); const hl = g.createLinearGradient(0, 0, 0, h * 0.45); hl.addColorStop(0, 'rgba(255,255,255,0.45)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fill();
    if (o.style === 'ghost') { rr(g, 1, 1, w - 2, h - 10, r); g.lineWidth = 3; g.strokeStyle = st.c; g.stroke(); }
  });
  const c = scene.add.container(x, y);
  const img = scene.add.image(0, 0, key);
  c.add(img);
  let tx = 0;
  if (o.icon) { const ic = scene.add.image(-w / 2 + h * 0.55, -4, o.icon).setDisplaySize(h * 0.42, h * 0.42).setTint(Phaser.Display.Color.HexStringToColor(st.text).color); c.add(ic); tx = h * 0.18; }
  const t = T(scene, tx, -4, label, o.size || Math.round(h * 0.34), st.text, { w: 900, shadow: false, ls: o.ls ?? 1 });
  c.add(t); c.label = t;
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  let down = false;
  c.on('pointerdown', () => { if (c.disabled) return; down = true; c.setScale(0.96); });
  const up = fire => { if (!down) return; down = false; c.setScale(1); if (fire && !c.disabled) { audio.play('sfx_click', { volume: 0.5 }); onClick && onClick(); } };
  c.on('pointerup', () => up(true)); c.on('pointerout', () => up(false));
  c.setEnabled = on => { c.disabled = !on; c.setAlpha(on ? 1 : 0.45); return c; };
  c.setLabel = s => { t.setText(s); return c; };
  return c;
}

// 동그란 유리 아이콘 버튼
export function iconBtn(scene, x, y, icon, onClick, size = 104) {
  const key = `ib_${size}`;
  canvasTex(scene, key, size + 20, size + 20, g => {
    g.translate(10, 10); g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    const gr = g.createLinearGradient(0, 0, 0, size); gr.addColorStop(0, 'rgba(60,72,150,0.85)'); gr.addColorStop(1, 'rgba(24,30,74,0.9)'); g.fillStyle = gr; g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.stroke();
  });
  const c = scene.add.container(x, y);
  const ic = scene.add.image(0, 0, icon).setDisplaySize(size * 0.46, size * 0.46);
  c.add([scene.add.image(0, 0, key), ic]); c.icon = ic;
  c.setSize(size, size).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.92));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => { c.setScale(1); audio.play('sfx_click', { volume: 0.5 }); onClick && onClick(); });
  return c;
}

/* 유리 알약 버튼 (아이콘 + 짧은 글자) — 동그란 아이콘 버튼과 같은 유리 · 같은 높이. 원어데이로 나가기(QA 21) */
export function pillBtn(scene, x, y, w, h, icon, label, onClick) {
  const key = `pill_${w}_${h}`;
  canvasTex(scene, key, w + 20, h + 20, g => {
    g.translate(10, 10); rr(g, 2, 2, w - 4, h - 4, (h - 4) / 2);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(60,72,150,0.85)'); gr.addColorStop(1, 'rgba(24,30,74,0.9)'); g.fillStyle = gr; g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.16)'; g.stroke();
  });
  const c = scene.add.container(x, y), ic = scene.add.image(-w / 2 + h * 0.5, 0, icon).setDisplaySize(h * 0.42, h * 0.42);
  const t = T(scene, -w / 2 + h * 0.86, -1, label, Math.round(h * 0.3), C.text, { ox: 0, w: 800, shadow: false });
  c.add([scene.add.image(0, 0, key), ic, t]); c.icon = ic; c.label = t;
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.94));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => { c.setScale(1); audio.play('sfx_click', { volume: 0.5 }); onClick && onClick(); });
  return c;
}

/* 보상 묶음 (QA 20): 왼쪽에 '보상' 꼬리표 · 오른쪽에 한 줄에 한 항목. 모든 화면(홈 카드 · 아케이드 · 결과 이정표)이 같은 모양
   lines: 문자열 배열 · 첫 줄은 하늘색, 다음 줄은 연한 색 · 돌려줌 { objs, texts, h } */
export function rewardBlock(scene, x, y, lines, o = {}) {
  /* 글자 바닥(MIN_FONT)에 맞춰 꼬리표 · 줄 간격도 같이 큼 (작은 size 를 줘도 글자만 커져 받침을 넘지 않게) */
  const size = Math.max(MIN_FONT, o.size || 26), gap = Math.max(o.gap || 0, Math.round(size * 1.38)), tag = o.tag || '보상', tw = Math.round(size * 2.9), th = Math.round(size * 1.45);
  const g = scene.add.graphics();
  g.fillStyle(0xF5C451, 0.14).fillRoundedRect(x, y - th / 2, tw, th, th / 2).lineStyle(2, 0xF5C451, 0.7).strokeRoundedRect(x, y - th / 2, tw, th, th / 2);
  const tg = T(scene, x + tw / 2, y, tag, Math.round(size * 0.86), C.gold, { w: 900, shadow: false, fit: tw - 12 });
  const texts = lines.map((s, i) => T(scene, x + tw + 14, y + i * gap, s, size, i ? (o.sub || '#C3CAF0') : (o.color || '#8FE3FF'), { ox: 0, w: 800 }));
  return { objs: [g, tg, ...texts], texts, h: (lines.length - 1) * gap + th };
}

// 선 아이콘 (흰색, 틴트로 색 변경)
export function makeIcons(scene) {
  const S = 96, L = 8;
  const ic = (k, f) => canvasTex(scene, k, S, S, g => { g.strokeStyle = '#FFFFFF'; g.fillStyle = '#FFFFFF'; g.lineWidth = L; g.lineCap = 'round'; g.lineJoin = 'round'; f(g); });
  ic('i_pause', g => { g.fillRect(28, 22, 13, 52); g.fillRect(55, 22, 13, 52); });
  ic('i_play', g => { g.beginPath(); g.moveTo(32, 20); g.lineTo(76, 48); g.lineTo(32, 76); g.closePath(); g.fill(); });
  ic('i_home', g => { g.beginPath(); g.moveTo(18, 46); g.lineTo(48, 20); g.lineTo(78, 46); g.stroke(); g.beginPath(); g.moveTo(28, 40); g.lineTo(28, 76); g.lineTo(68, 76); g.lineTo(68, 40); g.stroke(); });
  ic('i_retry', g => { g.beginPath(); g.arc(48, 50, 26, -Math.PI * 0.9, Math.PI * 0.6); g.stroke(); g.beginPath(); g.moveTo(18, 22); g.lineTo(22, 42); g.lineTo(40, 36); g.stroke(); });
  ic('i_sound', g => { g.beginPath(); g.moveTo(18, 38); g.lineTo(32, 38); g.lineTo(50, 22); g.lineTo(50, 74); g.lineTo(32, 58); g.lineTo(18, 58); g.closePath(); g.fill(); g.beginPath(); g.arc(52, 48, 18, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(52, 48, 32, -0.8, 0.8); g.stroke(); });
  ic('i_sound_off', g => { g.beginPath(); g.moveTo(18, 38); g.lineTo(32, 38); g.lineTo(50, 22); g.lineTo(50, 74); g.lineTo(32, 58); g.lineTo(18, 58); g.closePath(); g.fill(); g.beginPath(); g.moveTo(62, 36); g.lineTo(84, 60); g.moveTo(84, 36); g.lineTo(62, 60); g.stroke(); });
  ic('i_music', g => { g.beginPath(); g.moveTo(38, 66); g.lineTo(38, 22); g.lineTo(74, 16); g.lineTo(74, 58); g.stroke(); g.beginPath(); g.arc(30, 68, 10, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(66, 60, 10, 0, Math.PI * 2); g.fill(); });
  ic('i_music_off', g => { g.globalAlpha = 0.5; g.beginPath(); g.moveTo(38, 66); g.lineTo(38, 22); g.lineTo(74, 16); g.lineTo(74, 58); g.stroke(); g.globalAlpha = 1; g.beginPath(); g.moveTo(20, 20); g.lineTo(80, 80); g.stroke(); });
  ic('i_crown', g => { g.beginPath(); g.moveTo(16, 70); g.lineTo(12, 30); g.lineTo(32, 48); g.lineTo(48, 20); g.lineTo(64, 48); g.lineTo(84, 30); g.lineTo(80, 70); g.closePath(); g.fill(); });
  ic('i_flame', g => { g.beginPath(); g.moveTo(48, 12); g.bezierCurveTo(70, 34, 80, 52, 70, 70); g.bezierCurveTo(62, 86, 34, 86, 26, 70); g.bezierCurveTo(18, 54, 30, 44, 34, 30); g.bezierCurveTo(40, 42, 44, 44, 48, 40); g.bezierCurveTo(52, 30, 50, 22, 48, 12); g.fill(); });
  ic('i_trophy', g => { g.beginPath(); g.moveTo(28, 16); g.lineTo(68, 16); g.lineTo(66, 44); g.bezierCurveTo(62, 58, 34, 58, 30, 44); g.closePath(); g.fill(); g.fillRect(43, 56, 10, 14); g.fillRect(30, 70, 36, 10); g.beginPath(); g.arc(24, 30, 10, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(72, 30, 10, -Math.PI * 0.5, Math.PI * 0.5); g.stroke(); });
  ic('i_star', g => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? 17 : 38; g.lineTo(48 + Math.cos(a) * rr2, 50 + Math.sin(a) * rr2); } g.closePath(); g.fill(); });
  ic('i_gear', g => { g.lineWidth = 9; g.beginPath(); g.arc(48, 48, 16, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(48 + Math.cos(a) * 26, 48 + Math.sin(a) * 26); g.lineTo(48 + Math.cos(a) * 36, 48 + Math.sin(a) * 36); g.stroke(); } });
  ic('i_close', g => { g.beginPath(); g.moveTo(26, 26); g.lineTo(70, 70); g.moveTo(70, 26); g.lineTo(26, 70); g.stroke(); });
  ic('i_lock', g => { g.fillRect(24, 44, 48, 36); g.beginPath(); g.arc(48, 42, 16, Math.PI, 0); g.stroke(); });
  ic('i_check', g => { g.lineWidth = 11; g.beginPath(); g.moveTo(20, 50); g.lineTo(40, 70); g.lineTo(78, 28); g.stroke(); });
  ic('i_grid', g => { for (const [x, y] of [[18, 18], [52, 18], [18, 52], [52, 52]]) g.fillRect(x, y, 26, 26); });
  ic('i_land', g => { g.lineWidth = 7; g.strokeRect(14, 18, 68, 60); g.beginPath(); g.moveTo(18, 72); g.lineTo(40, 44); g.lineTo(54, 60); g.lineTo(64, 50); g.lineTo(78, 72); g.closePath(); g.fill(); g.beginPath(); g.arc(64, 34, 7, 0, Math.PI * 2); g.fill(); });
  ic('i_film', g => { g.lineWidth = 7; g.strokeRect(16, 24, 64, 48); g.beginPath(); g.moveTo(42, 38); g.lineTo(58, 48); g.lineTo(42, 58); g.closePath(); g.fill(); });
  /* 원어데이로 나가기: 열린 문틀 + 왼쪽으로 나가는 화살표 (QA 21) */
  ic('i_exit', g => { g.beginPath(); g.moveTo(50, 18); g.lineTo(78, 18); g.lineTo(78, 78); g.lineTo(50, 78); g.stroke(); g.beginPath(); g.moveTo(62, 48); g.lineTo(18, 48); g.stroke(); g.beginPath(); g.moveTo(34, 32); g.lineTo(18, 48); g.lineTo(34, 64); g.stroke(); });
  // 판 안 아이템 아이콘: 자동 합성(두 칸이 하나로) · 룬 제거(지우개 X 칸) · 1성 교체(돌아가는 화살표 칸) · 폭탄
  ic('i_auto', g => { g.lineWidth = 7; g.strokeRect(12, 16, 28, 28); g.strokeRect(12, 54, 28, 28); g.beginPath(); g.moveTo(44, 30); g.lineTo(60, 48); g.lineTo(44, 66); g.stroke(); g.fillRect(62, 34, 26, 28); });
  ic('i_trash', g => { g.lineWidth = 7; g.strokeRect(20, 20, 56, 56); g.beginPath(); g.moveTo(34, 34); g.lineTo(62, 62); g.moveTo(62, 34); g.lineTo(34, 62); g.stroke(); });
  ic('i_swap', g => { g.lineWidth = 8; g.beginPath(); g.arc(48, 48, 26, -Math.PI * 0.85, Math.PI * 0.35); g.stroke(); g.beginPath(); g.moveTo(66, 74); g.lineTo(70, 56); g.lineTo(52, 58); g.closePath(); g.fill(); g.beginPath(); g.arc(48, 48, 7, 0, Math.PI * 2); g.fill(); });
  ic('i_bomb', g => { g.beginPath(); g.arc(44, 56, 28, 0, Math.PI * 2); g.fill(); g.lineWidth = 6; g.beginPath(); g.moveTo(62, 34); g.quadraticCurveTo(70, 18, 82, 20); g.stroke(); g.beginPath(); g.arc(84, 16, 6, 0, Math.PI * 2); g.fill(); });
  /* 열쇠(QA 23 광고 보상) · 가방(QA 24 오늘의 상점) */
  ic('i_key', g => { g.lineWidth = 9; g.beginPath(); g.arc(32, 48, 16, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(48, 48); g.lineTo(84, 48); g.moveTo(72, 48); g.lineTo(72, 62); g.moveTo(82, 48); g.lineTo(82, 60); g.stroke(); });
  ic('i_bag', g => { g.beginPath(); g.moveTo(18, 36); g.lineTo(78, 36); g.lineTo(72, 82); g.lineTo(24, 82); g.closePath(); g.fill(); g.lineWidth = 7; g.beginPath(); g.arc(48, 34, 14, Math.PI, 0); g.stroke(); });
}

/* 판 안 아이템 문장(紋章) — QA 시트 11-29 #32 '아이템 아이콘이 임시로 만든 것 같음'
   예전: 흰 선 아이콘(96 → 30px) 네 개 · 가격 앞 동전은 글꼴 이모지(🪙). 판 위 주사위와 같은 말투로 다시 그림:
   남색 유리 주사위 몸통 + 원소색 빛 테두리 + 흰 눈(pip) · 아이템마다 색 하나(자동 합성 금 · 제거 붉은 · 교체 하늘 · 폭탄 주황)
   128px 로 그려 54px 로 줄여 씀 (폰에서도 또렷하게 굵은 덩어리 위주) · 배경 원(상태 색)은 Play 의 ring 이 맡음 */
export function makeItemIcons(scene) {
  const S = 128, TAU = Math.PI * 2;
  /* 작은 유리 주사위: 가운데 (cx, cy) · 크기 s · 기울기 rot · 테두리 색 col · 눈 개수 n */
  const die = (g, cx, cy, s, rot, col, n, pipCol = '#FFFFFF') => {
    g.save(); g.translate(cx, cy); g.rotate(rot);
    g.shadowColor = col; g.shadowBlur = s * 0.28;
    rr(g, -s / 2, -s / 2, s, s, s * 0.24); g.fillStyle = '#0D1230'; g.fill(); g.shadowBlur = 0;
    const gr = g.createLinearGradient(0, -s / 2, 0, s / 2); gr.addColorStop(0, '#34407A'); gr.addColorStop(0.55, '#171E4A'); gr.addColorStop(1, '#0B0F2A');
    rr(g, -s / 2, -s / 2, s, s, s * 0.24); g.fillStyle = gr; g.fill();
    const ig = g.createRadialGradient(0, 0, s * 0.05, 0, 0, s * 0.62); ig.addColorStop(0, col + '88'); ig.addColorStop(1, col + '00');   /* 판 위 주사위처럼 원소색 안쪽 빛 */
    rr(g, -s / 2, -s / 2, s, s, s * 0.24); g.fillStyle = ig; g.fill();
    g.lineWidth = Math.max(3, s * 0.08); g.strokeStyle = col; g.stroke();
    rr(g, -s * 0.36, -s * 0.42, s * 0.72, s * 0.16, s * 0.08); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fill();
    const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]] }[n] || [];
    for (const [px, py] of P) {
      const x = px * s * 0.24, y = py * s * 0.24, r = s * (n === 1 ? 0.15 : 0.11);
      const pg = g.createRadialGradient(x, y, 0, x, y, r * 1.9); pg.addColorStop(0, pipCol); pg.addColorStop(0.5, pipCol); pg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = pg; g.beginPath(); g.arc(x, y, r * 1.9, 0, TAU); g.fill();
    }
    g.restore();
  };
  /* 굵은 곡선 화살표: 중심 (cx, cy) 반지름 r · a0 → a1 (시계 방향) · 끝에 화살촉 */
  const arcArrow = (g, cx, cy, r, a0, a1, col, lw) => {
    g.save(); g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = lw; g.shadowColor = col; g.shadowBlur = 8;
    g.beginPath(); g.arc(cx, cy, r, a0, a1 - 0.18); g.stroke();
    const ex = cx + Math.cos(a1) * r, ey = cy + Math.sin(a1) * r, tx = -Math.sin(a1), ty = Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1), h = lw * 2.1;
    g.fillStyle = col; g.beginPath(); g.moveTo(ex + tx * h, ey + ty * h); g.lineTo(ex - tx * h * 0.35 + nx * h, ey - ty * h * 0.35 + ny * h); g.lineTo(ex - tx * h * 0.35 - nx * h, ey - ty * h * 0.35 - ny * h); g.closePath(); g.fill();
    g.restore();
  };
  const spark = (g, x, y, r, col) => { g.save(); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = r; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); g.restore(); };

  /* 자동 합성: 금빛 고리 화살표가 한 바퀴 돌며 — 양옆 작은 주사위 둘이 가운데 큰 주사위(2눈)로 합쳐짐 */
  canvasTex(scene, 'it_auto', S, S, g => {
    arcArrow(g, 64, 64, 50, Math.PI * 0.72, Math.PI * 2.28, '#F5C451', 8);
    die(g, 30, 74, 26, -0.35, '#5EE3FF', 1); die(g, 98, 74, 26, 0.35, '#5EE3FF', 1);
    die(g, 64, 60, 50, 0, '#F5C451', 2, '#FFF2C2');
    spark(g, 64, 104, 9, '#FFF2C2');
  });
  /* 룬 제거: 붉은 테 주사위가 갈라져 두 조각으로 벌어지고 틈에서 붉은 빛 · 파편 */
  canvasTex(scene, 'it_remove', S, S, g => {
    const crack = [[52, 18], [66, 46], [56, 62], [72, 84], [62, 110]];
    const half = (side, dx, dy, rot) => {
      g.save(); g.translate(64 + dx, 64 + dy); g.rotate(rot); g.translate(-64, -64);
      g.beginPath(); g.moveTo(side < 0 ? 0 : 128, 0); for (const [x, y] of crack) g.lineTo(x, y); g.lineTo(side < 0 ? 0 : 128, 128); g.closePath(); g.clip();
      die(g, 64, 64, 76, 0, '#FF5A7A', 0);
      g.restore();
    };
    g.save(); g.strokeStyle = '#FF5A7A'; g.lineWidth = 6; g.shadowColor = '#FF2A55'; g.shadowBlur = 16; g.lineJoin = 'round';
    g.beginPath(); crack.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
    half(-1, -9, 3, -0.12); half(1, 9, -3, 0.12);
    g.save(); g.strokeStyle = '#FFD0DA'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); crack.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
    for (const [x, y, s, a] of [[106, 26, 11, 0.5], [18, 104, 9, -0.4], [112, 98, 7, 1.1]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#FF8DA3'; g.shadowColor = '#FF5A7A'; g.shadowBlur = 8; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, s * 0.6); g.lineTo(-s * 0.6, s * 0.4); g.closePath(); g.fill(); g.restore(); }
  });
  /* 1성 교체: 1눈 주사위를 하늘빛 화살표 두 개가 위 · 아래로 돌아 감싸며 바꿈 */
  canvasTex(scene, 'it_reroll', S, S, g => {
    arcArrow(g, 64, 64, 50, Math.PI * 1.08, Math.PI * 1.86, '#5EE3FF', 8);
    arcArrow(g, 64, 64, 50, Math.PI * 0.08, Math.PI * 0.86, '#B8F3FF', 8);
    die(g, 64, 64, 58, 0.12, '#5EE3FF', 1, '#F5C451');
  });
  /* 폭탄: 검은 쇠 구슬에 금빛 룬(원 + 세모) 각인 · 심지 끝 불꽃 */
  canvasTex(scene, 'it_bomb', S, S, g => {
    const cx = 58, cy = 72, r = 40;
    g.save(); g.shadowColor = '#FF9A3C'; g.shadowBlur = 22;
    const sg = g.createRadialGradient(cx - 14, cy - 16, 4, cx, cy, r); sg.addColorStop(0, '#A9B2E6'); sg.addColorStop(0.3, '#4A5490'); sg.addColorStop(0.75, '#1C2250'); sg.addColorStop(1, '#0E1130');
    g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); g.restore();
    g.lineWidth = 4; g.strokeStyle = '#FF9A3C'; g.beginPath(); g.arc(cx, cy, r - 2, Math.PI * 0.15, Math.PI * 1.05); g.stroke();   /* 아래쪽 주황 반사광 = 터지기 직전 */
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(cx, cy, r - 2, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    /* 룬 각인 */
    g.save(); g.strokeStyle = '#F5C451'; g.lineWidth = 3.5; g.shadowColor = '#F5C451'; g.shadowBlur = 8; g.lineJoin = 'round';
    g.beginPath(); g.arc(cx, cy + 2, 17, 0, TAU); g.stroke();
    g.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; g.lineTo(cx + Math.cos(a) * 13, cy + 2 + Math.sin(a) * 13); } g.closePath(); g.stroke();
    g.restore();
    /* 쇠 마개 + 심지 */
    g.save(); g.translate(cx + 26, cy - 30); g.rotate(0.75); rr(g, -10, -8, 20, 16, 4); const cg = g.createLinearGradient(0, -8, 0, 8); cg.addColorStop(0, '#8A93C0'); cg.addColorStop(1, '#2A3160'); g.fillStyle = cg; g.fill(); g.restore();
    g.save(); g.strokeStyle = '#D9B27A'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + 32, cy - 38); g.quadraticCurveTo(cx + 38, cy - 54, cx + 46, cy - 48); g.stroke(); g.restore();
    const fx = cx + 47, fy = cy - 49, fg = g.createRadialGradient(fx, fy, 0, fx, fy, 18);   /* 불꽃 빛이 그림 가장자리(128)에서 잘리지 않게 안쪽으로 */ fg.addColorStop(0, 'rgba(255,250,220,1)'); fg.addColorStop(0.35, 'rgba(255,190,80,0.9)'); fg.addColorStop(1, 'rgba(255,90,40,0)');
    g.fillStyle = fg; g.beginPath(); g.arc(fx, fy, 18, 0, TAU); g.fill();
    spark(g, fx, fy, 12, '#FFF2C2');
  });
  /* 원어데이 골드 동전 (가격 앞) — 이모지 대신: 금 원판 · 진한 테 · 안쪽 고리 · 가운데 마름모 돋을새김 · 위 광택 */
  canvasTex(scene, 'it_gold', 64, 64, g => {
    const gr = g.createLinearGradient(0, 6, 0, 58); gr.addColorStop(0, '#FFE9A6'); gr.addColorStop(0.5, '#F5C451'); gr.addColorStop(1, '#B8801A');
    g.fillStyle = '#8A5A0E'; g.beginPath(); g.arc(32, 34, 27, 0, TAU); g.fill();
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 27, 0, TAU); g.fill();
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,246,210,0.85)'; g.beginPath(); g.arc(32, 32, 19, 0, TAU); g.stroke();
    g.fillStyle = '#C98612'; g.beginPath(); g.moveTo(32, 20); g.lineTo(42, 32); g.lineTo(32, 44); g.lineTo(22, 32); g.closePath(); g.fill();
    g.fillStyle = '#FFF3C4'; g.beginPath(); g.moveTo(32, 20); g.lineTo(42, 32); g.lineTo(32, 32); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(25, 18, 10, 5, -0.5, 0, TAU); g.fill();
  });
}

/* 손가락 힌트 그림 (QA 19 '끌어서 합치기'): 검지를 편 손 · 흰 몸통 + 짙은 테두리 · 손끝이 (38%, 8%) */
export function makeHand(scene) {
  canvasTex(scene, 'i_hand', 128, 128, g => {
    const P = [[40, 8, 22, 64, 11], [30, 50, 66, 62, 22], [62, 44, 18, 30, 9], [78, 50, 16, 28, 8]];   /* 검지 · 손바닥 · 가운뎃손가락 · 약손가락 */
    g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#1A1240';
    for (const f of P) { rr(g, ...f); g.stroke(); }
    g.fillStyle = '#FFFFFF';
    for (const f of P) { rr(g, ...f); g.fill(); }
    g.fillStyle = 'rgba(120,110,190,0.35)'; rr(g, 44, 12, 14, 12, 6); g.fill();
  });
}

// 팝업: 어두운 막 + 유리 패널 + 제목
export function popup(scene, title, w = 900, h = 900, o = {}) {
  const root = scene.add.container(0, 0).setDepth(o.depth || 1000);
  const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x04060F, 0.72).setInteractive();
  root.add(dim);
  const box = scene.add.container(W / 2, o.y || H / 2);
  root.add(box);
  box.add(panel(scene, 0, 0, w, h, { r: 44 }));
  if (title) box.add(T(scene, 0, -h / 2 + 80, title, 56, C.text, { w: 900, ls: 1 }));
  const content = scene.add.container(0, 0); box.add(content);
  const close = () => { if (root.closing) return; root.closing = true; scene.tweens.add({ targets: box, scale: 0.92, alpha: 0, duration: 140, onComplete: () => { root.destroy(); o.onClose && o.onClose(); } }); scene.tweens.add({ targets: dim, alpha: 0, duration: 140 }); };
  if (o.closable !== false) { box.add(iconBtn(scene, w / 2 - 70, -h / 2 + 70, 'i_close', close, 88)); if (o.dimClose !== false) dim.on('pointerup', close); }
  // 뒤로가기 (One a Day): 맨 위 팝업부터 — 닫을 수 있으면 닫고, 닫기 없는 창은 onBack 이 있으면 그것(예: 일시정지 → 계속하기), 없으면 그대로 둠
  const unback = pushBack(() => { if (root.closing) return false; if (o.onBack) { o.onBack(); return true; } if (o.closable === false) return true; close(); return true; });
  root.once('destroy', unback);
  box.setScale(0.92); box.alpha = 0;
  scene.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 200, ease: 'Cubic.easeOut' });
  Object.assign(root, { box, content, close, w, h });
  return root;
}

// 알림: 어두운 알약 배경 위 글자 (어느 배경에서도 읽히게)
export function toast(scene, msg, color = C.text, y = H * 0.4) {
  const c = scene.add.container(W / 2, y).setDepth(3000).setAlpha(0);
  const t = T(scene, 0, 0, msg, 38, color, { w: 800, wrap: W - 160 });
  const bw = Math.min(W - 60, t.width + 80), bh = t.height + 34;
  const bg = scene.add.graphics(); bg.fillStyle(0x070A1E, 0.88).fillRoundedRect(-bw / 2, -bh / 2, bw, bh, Math.min(40, bh / 2)).lineStyle(2, 0xFFFFFF, 0.12).strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, Math.min(40, bh / 2));
  c.add([bg, t]);
  scene.tweens.add({ targets: c, alpha: 1, y: y - 20, duration: 180, yoyo: true, hold: 1100, onComplete: () => c.destroy() });
}
