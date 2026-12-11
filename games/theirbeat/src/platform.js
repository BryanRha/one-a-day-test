// 플랫폼 층 — 폰 세로판과 PC(스팀) 가로판이 같은 시뮬레이션을 쓰고, 여기서만 갈린다.
// 가로 배치 판정 · 키 바꾸기 · 게임패드 · 메뉴 초점 이동(패드 · 방향키) · 데스크톱(Electron) 다리 · 스팀 연동 자리
import { t } from './i18n.js?v=777828d376';
const LS = 'tb.';
const load = (k, d) => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const keep = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* 저장 공간 부족은 무시 */ } };

/* 데스크톱(Electron preload 가 넣어 줌) — 브라우저에서는 null */
export const desktop = window.tbDesktop || null;
/* 스팀 연동: 데스크톱에서만 · 계정 · 앱 id 가 없으면 모든 호출이 조용히 아무것도 안 함 */
export const steam = {
  ok: () => !!(desktop && desktop.steam && desktop.steam.ok),
  achieve: id => { try { desktop && desktop.steam && desktop.steam.achieve(id); } catch (e) { /* 무시 */ } },
  stat: (id, v) => { try { desktop && desktop.steam && desktop.steam.stat(id, v); } catch (e) { /* 무시 */ } },
  board: (id, v, detail) => { try { desktop && desktop.steam && desktop.steam.board(id, v, detail); } catch (e) { /* 무시 */ } },
  name: () => (desktop && desktop.steam && desktop.steam.name) || null,
};

/* 가로판: 데스크톱 · ?pc=1 · 넓은 가로 창. ?pc=0 이면 PC 에서도 세로판 */
export function isWide() {
  if (/[?&]pc=0/.test(location.search)) return false;
  if (/[?&]pc=1/.test(location.search) || desktop) return true;
  return innerWidth >= 900 && innerWidth / innerHeight >= 1.2;
}
/* 가로판 오른쪽 판(지도 · 조작 안내) 폭 — 화면 가운데 계산에서 뺀다 */
export const SIDE = () => isWide() ? Math.round(Math.min(360, Math.max(280, innerWidth * 0.17))) : 0;

/* ── 키 바꾸기 ── */
/* [동작, 글 키(strings.js 'act.*')] */
export const ACTIONS = ['up', 'down', 'left', 'right', 'run', 'sneak', 'act', 'sec', 'tool', 'drop', 'pause'].map(a => [a, 'act.' + a]);
export const DEFAULT_KEYS = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], run: ['ShiftLeft', 'ShiftRight'], sneak: ['KeyC', 'ControlLeft'], act: ['Space', 'KeyF'], sec: ['KeyE', 'KeyQ'], tool: ['KeyR', 'KeyG'], drop: ['KeyX', 'KeyZ'], pause: ['Escape', 'KeyP'] };
export const keymap = Object.assign(JSON.parse(JSON.stringify(DEFAULT_KEYS)), load('keys', {}));
for (const a in DEFAULT_KEYS) if (!Array.isArray(keymap[a])) keymap[a] = DEFAULT_KEYS[a].slice(); /* 예전 저장에 없는 동작 */
export function bindKey(action, slot, code) {
  for (const a in keymap) keymap[a] = keymap[a].map(c => c === code ? null : c);
  keymap[action][slot] = code; keep('keys', keymap);
}
export function resetKeys() { for (const a in DEFAULT_KEYS) keymap[a] = DEFAULT_KEYS[a].slice(); keep('keys', keymap); }
const KEYNAME = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: () => t('key.ShiftRight'), ControlLeft: 'Ctrl', ControlRight: () => t('key.ControlRight'), AltLeft: 'Alt', Escape: 'Esc', Enter: 'Enter', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫' };
export const keyName = c => { if (!c) return '—'; const k = KEYNAME[c]; if (k) return typeof k === 'function' ? k() : k; return /^Numpad/.test(c) ? t('key.numpad', { k: c.replace(/^Numpad/, '') }) : c.replace(/^Key/, '').replace(/^Digit/, ''); };
export const keyOf = a => keyName((keymap[a] || []).find(Boolean));

const down = new Set();
let lastDevice = 'touch';
export const device = () => lastDevice;
const onDevice = d => { if (d !== lastDevice) { lastDevice = d; document.body.dataset.dev = d; devListeners.forEach(f => f(d)); } };
const devListeners = [];
export const onDeviceChange = f => devListeners.push(f);
let capture = null; /* 키 바꾸기 중: 다음 키 하나를 받음 */
export function captureKey(fn) { capture = fn; }
window.addEventListener('keydown', e => {
  onDevice('kb');
  if (capture) { e.preventDefault(); const f = capture; capture = null; f(e.code); return; }
  down.add(e.code);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) { if (!(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) e.preventDefault(); }
  pressed.add(e.code);
  if (e.code === 'F11' && desktop) { e.preventDefault(); desktop.toggleFullscreen && desktop.toggleFullscreen(); }
}, true);
window.addEventListener('keyup', e => { down.delete(e.code); });
window.addEventListener('blur', () => down.clear());
window.addEventListener('pointerdown', e => onDevice(e.pointerType === 'mouse' ? 'mouse' : 'touch'), true);
window.addEventListener('mousemove', () => { if (lastDevice === 'pad') onDevice('mouse'); }, true);
const pressed = new Set(); /* 이번 프레임에 새로 눌린 키 */
export const held = a => (keymap[a] || []).some(c => c && down.has(c));
export const hit = a => (keymap[a] || []).some(c => c && pressed.has(c));

/* ── 게임패드 (표준 배치: 0 A · 1 B · 2 X · 3 Y · 4 LB · 5 RB · 6 LT · 7 RT · 8 Back · 9 Start · 12~15 방향) ── */
export const PAD = { act: 0, back: 1, sec: 2, alt: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
export const pad = { on: false, lx: 0, ly: 0, rx: 0, ry: 0, b: [], p: [], name: '' };
let prevB = [];
const dz = v => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
function pollPad() {
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  let g = null; for (const q of ps) if (q && q.connected) { g = q; break; }
  pad.on = !!g; if (!g) { pad.b = []; pad.p = []; return; }
  pad.name = g.id;
  const b = g.buttons.map(x => x.pressed || x.value > 0.5);
  pad.p = b.map((v, i) => v && !prevB[i]); prevB = b; pad.b = b;
  let lx = dz(g.axes[0] || 0), ly = dz(g.axes[1] || 0); const m = Math.hypot(lx, ly); if (m > 1) { lx /= m; ly /= m; }
  pad.lx = lx; pad.ly = ly; pad.rx = dz(g.axes[2] || 0); pad.ry = dz(g.axes[3] || 0);
  if (b.some(Boolean) || m > 0.3 || Math.hypot(pad.rx, pad.ry) > 0.3) onDevice('pad');
}
export function rumble(ms = 120, strong = 0.6) {
  if (!settingsRef.rumble) return;
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of ps) if (g && g.vibrationActuator && g.vibrationActuator.playEffect) { try { g.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }); } catch (e) { /* 무시 */ } }
}
const settingsRef = { rumble: true };
export function setRumble(v) { settingsRef.rumble = v; }

/* 매 프레임 처음에 부름 → 끝에 endFrame */
export function beginFrame() { pollPad(); }
export function endFrame() { pressed.clear(); }
/* 이번 프레임의 눌림을 다 썼음(메뉴가 받은 키가 판에서 또 쓰이지 않게) */
export function consume() { pressed.clear(); pad.p = []; }

/* 도둑 판 입력: 키보드 + 패드를 합친 이동(크기 0.8 = 걷기 · 1 = 뛰기) */
export function moveVec() {
  let mx = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), my = (held('down') ? 1 : 0) - (held('up') ? 1 : 0);
  if (mx || my) { const l = Math.hypot(mx, my), sp = held('sneak') ? 0.42 : held('run') ? 1 : 0.8; return [mx / l * sp, my / l * sp]; }
  if (pad.on && Math.hypot(pad.lx, pad.ly) > 0.05) { const k = pad.b[PAD.lt] ? 0.45 : 1; return [pad.lx * k, pad.ly * k]; }
  return [0, 0];
}
export const padHeld = n => !!(pad.on && pad.b[n]);
export const padHit = n => !!(pad.on && pad.p[n]);

/* ── 메뉴 초점 이동: 패드(방향 · 스틱 · A · B) · 방향키 · Enter · Esc ── */
let navT = 0;
function focusables(root) {
  return [...root.querySelectorAll('button, input[type=range], [data-nav]')].filter(el => !el.disabled && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden');
}
export function menuNav(root, dt) {
  if (!root) return;
  const list = focusables(root); if (!list.length) return;
  let dir = null;
  if (pad.on) {
    if (pad.p[PAD.up]) dir = 'u'; else if (pad.p[PAD.down]) dir = 'd'; else if (pad.p[PAD.left]) dir = 'l'; else if (pad.p[PAD.right]) dir = 'r';
    navT -= dt;
    if (!dir && navT <= 0 && Math.hypot(pad.lx, pad.ly) > 0.6) { dir = Math.abs(pad.lx) > Math.abs(pad.ly) ? (pad.lx > 0 ? 'r' : 'l') : (pad.ly > 0 ? 'd' : 'u'); navT = 0.22; }
    if (Math.hypot(pad.lx, pad.ly) < 0.3) navT = 0;
  }
  const kbDir = pressed.has('ArrowUp') ? 'u' : pressed.has('ArrowDown') ? 'd' : pressed.has('ArrowLeft') ? 'l' : pressed.has('ArrowRight') ? 'r' : null;
  if (kbDir && !(document.activeElement && document.activeElement.type === 'range' && (kbDir === 'l' || kbDir === 'r'))) dir = kbDir;
  const cur = list.includes(document.activeElement) ? document.activeElement : null;
  if (dir) {
    if (!cur) list[0].focus({ preventScroll: false });
    else if (cur.type === 'range' && (dir === 'l' || dir === 'r') && pad.on && lastDevice === 'pad') { cur.value = +cur.value + (dir === 'r' ? 1 : -1) * (+cur.step || 1) * 5; cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); }
    else {
      const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      let best = null, bs = 1e9;
      for (const el of list) {
        if (el === cur) continue; const b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, dx = bx - ax, dy = by - ay;
        const ok = dir === 'u' ? dy < -4 : dir === 'd' ? dy > 4 : dir === 'l' ? dx < -4 : dx > 4; if (!ok) continue;
        const along = dir === 'u' || dir === 'd' ? Math.abs(dy) : Math.abs(dx), side = dir === 'u' || dir === 'd' ? Math.abs(dx) : Math.abs(dy);
        const sc = along + side * 2.2; if (sc < bs) { bs = sc; best = el; }
      }
      if (best) best.focus();
    }
    if (document.activeElement && document.activeElement.scrollIntoView) document.activeElement.scrollIntoView({ block: 'nearest' });
  }
  if (padHit(PAD.act)) { const el = cur || list[0]; if (el && el.tagName === 'BUTTON') el.click(); }
  if (padHit(PAD.back) || pressed.has('Escape')) { const b = root.querySelector('#bk, .back, [data-back], #cl, #c'); if (b) b.click(); }
}

/* ── 데스크톱 창(해상도 · 전체 화면) ── */
export const WINDOW_SIZES = [[1280, 720], [1600, 900], [1920, 1080], [2560, 1440]];
export function setDisplay(mode, size) {
  if (desktop && desktop.setDisplay) return desktop.setDisplay(mode, size);
  /* 브라우저: 전체 화면만 */
  try { if (mode === 'window') { if (document.fullscreenElement) document.exitFullscreen(); } else if (!document.fullscreenElement) document.documentElement.requestFullscreen(); } catch (e) { /* 무시 */ }
}
export function quitGame() { if (desktop && desktop.quit) desktop.quit(); }

/* ── 저장: 데스크톱은 스팀 클라우드 폴더(파일) 에도 같이 씀 · 브라우저는 localStorage 만 ── */
export function cloudSave(all) { if (desktop && desktop.save) try { desktop.save(all); } catch (e) { /* 무시 */ } }
export function cloudLoad() { try { return desktop && desktop.load ? desktop.load() : null; } catch (e) { return null; } }

/* ── 패드 가상 커서: 도면(순찰 짜기 · 다시 보기)처럼 자리를 찍어야 하는 화면 ──
   왼 스틱 = 커서 · A 누름/뗌 = 손가락 누름/뗌(녹화 중엔 누른 채 끌기) · B = 뒤로 */
const cur = { x: -1, y: -1, el: null, downEl: null, on: false };
export function padCursor(root, dt) {
  if (!pad.on || lastDevice !== 'pad') { if (cur.el) cur.el.style.display = 'none'; return; }
  const app = document.getElementById('app'), r = app.getBoundingClientRect();
  if (!cur.el) { cur.el = document.createElement('div'); cur.el.id = 'padcur'; app.appendChild(cur.el); }
  if (cur.x < 0) { cur.x = r.left + (r.width - SIDE()) / 2; cur.y = r.top + r.height / 2; }
  const sp = 900 * (pad.b[PAD.rb] ? 0.4 : 1);
  cur.x = Math.max(r.left, Math.min(r.right - 1, cur.x + pad.lx * Math.sqrt(Math.abs(pad.lx)) * sp * dt));
  cur.y = Math.max(r.top, Math.min(r.bottom - 1, cur.y + pad.ly * Math.sqrt(Math.abs(pad.ly)) * sp * dt));
  cur.el.style.display = 'block'; cur.el.style.transform = `translate(${cur.x - r.left}px, ${cur.y - r.top}px)`;
  const opt = (type) => ({ bubbles: true, cancelable: true, clientX: cur.x, clientY: cur.y, pointerId: 77, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 });
  cur.el.style.pointerEvents = 'none';
  const under = document.elementFromPoint(cur.x, cur.y);
  if (pad.p[PAD.act] && under) { cur.downEl = under; under.dispatchEvent(new PointerEvent('pointerdown', opt('pointerdown'))); }
  if (cur.downEl && pad.b[PAD.act]) cur.downEl.dispatchEvent(new PointerEvent('pointermove', opt('pointermove')));
  if (cur.downEl && !pad.b[PAD.act]) { const d = cur.downEl; cur.downEl = null; d.dispatchEvent(new PointerEvent('pointerup', opt('pointerup'))); if (under === d && d.closest('button')) d.closest('button').click(); }
  if (pad.ry) { const layer = root && root.firstElementChild; if (layer) layer.dispatchEvent(new WheelEvent('wheel', { deltaY: pad.ry * 900 * dt, bubbles: true })); }
  if (padHit(PAD.back)) { const b = root && root.querySelector('#bk, .back, #cl'); if (b) b.click(); }
}
