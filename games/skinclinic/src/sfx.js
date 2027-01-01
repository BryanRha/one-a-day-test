/* 소리: 전부 그 자리에서 합성(파일 없음) */
const R = (a, b) => a + Math.random() * (b - a);
let ac = null, bus, wet, nb, last = {}, loops = {}, muted = false; try { muted = localStorage.getItem('skc_mute') === '1'; } catch (e) { /* 저장 못 읽는 환경 */ }
export const ctx = () => ac;
export const setMute = (m) => { muted = m; try { localStorage.setItem('skc_mute', m ? '1' : '0'); } catch (e) { /* 저장 못 하는 환경 */ } if (ac) bus.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, .02); };
export const isMute = () => muted;
export function wake() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const sr = ac.sampleRate, cp = ac.createDynamicsCompressor();
    cp.threshold.value = -15; cp.ratio.value = 5; cp.attack.value = .002; cp.release.value = .12;
    bus = ac.createGain(); bus.gain.value = muted ? 0 : 1; bus.connect(cp).connect(ac.destination);
    const ir = ac.createBuffer(2, sr * .4 | 0, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.4); }
    const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .16; wet.connect(cv).connect(bus);
    nb = ac.createBuffer(1, sr * 2, sr); const n = nb.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    const loop = (name, type, f, q) => { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(bus); s.start(0, R(0, 1)); loops[name] = { g, fl }; };
    loop('brush', 'bandpass', 900, .8); loop('cream', 'lowpass', 520, 2.5); loop('peel', 'bandpass', 700, 2.2); loop('sizzle', 'highpass', 5200, .7);
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 220; g.gain.value = 0; o.connect(g).connect(bus); o.start(); loops.hum = { g, fl: o };
  } catch (e) { ac = null; }
}
export function loop(name, vol, freq) { if (!ac || !loops[name]) return; const l = loops[name], t = ac.currentTime; l.g.gain.setTargetAtTime(vol, t, .03); if (freq) l.fl.frequency.setTargetAtTime(freq, t, .04); }
export function hush() { for (const k in loops) loop(k, 0); }
const env = (t, dur, vol, pan, atk) => { const a = ac.createGain(); a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + atk); a.gain.exponentialRampToValueAtTime(.0001, t + atk + dur); let o = a; if (ac.createStereoPanner) { o = ac.createStereoPanner(); o.pan.value = pan; a.connect(o); } o.connect(bus); o.connect(wet); return a; };
function ns(t, dur, f0, f1, Q, vol, pan = 0, atk = .002) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = nb; f.type = 'bandpass'; f.Q.value = Q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f).connect(env(t, dur, vol * Math.sqrt(Q), pan, atk)); s.start(t, Math.random()); s.stop(t + dur + .06); }
function tn(t, dur, f0, f1, vol, pan = 0, type = 'sine', atk = .002) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8); o.connect(env(t, dur, vol, pan, atk)); o.start(t); o.stop(t + dur + .06); }
const gate = (k, ms) => { if (!ac) return false; const t = ac.currentTime; if (t - (last[k] ?? -9) < ms) return false; last[k] = t; return t || 1e-6; };
const STEP = [1, 1.122, 1.26, 1.498, 1.682, 2];
/* 탁: 짧고 단단한 레이저 한 방 + 지지직 */
export function zap(k, pan, hit) { const t = gate('zap', .05); if (!t) return; const m = STEP[k % 6]; ns(t, .014, 6800, 3600, .8, .55, pan, .001); tn(t, .05, 2100 * m, 260 * m, hit ? .32 : .10, pan, 'triangle', .001); if (hit) { tn(t, .09, 150, 58, .5, pan); ns(t + .02, .20, 7600, 5200, 1.6, .10, pan, .01); } }
/* 타닥: 달군 팬의 쌀알처럼 */
export function crackle(n, pan) { const t = gate('ck', .022); if (!t) return; const c = Math.min(6, 1 + n / 14 | 0); for (let i = 0; i < c; i++) { const d = t + R(0, .07), f = R(1500, 5200); ns(d, R(.006, .016), f, f * .7, R(1.5, 5), R(.22, .55), pan + R(-.2, .2), .0008); if (Math.random() < .45) tn(d, .025, R(700, 1500), R(180, 320), R(.10, .24), pan, 'sine', .001); } }
/* 바삭: 딱지가 떨어짐 */
export function flake(sz, pan) { const t = gate('fl', .018); if (!t) return; const f = R(2400, 4300) / Math.sqrt(sz / 16); for (let i = 0; i < 3; i++) ns(t + i * R(.006, .014), .011, f * R(.8, 1.3), f * .7, 3, .5, pan, .0008); tn(t, .03, 640 * R(.85, 1.2), 240, .2, pan, 'triangle', .001); }
/* 쩌적: 팩이 살에서 떨어짐 */
export function tear(v, pan) { const t = gate('tr', .03); if (!t) return; const f = R(420, 950); ns(t, R(.03, .07), f, f * R(1.4, 2.2), R(3, 6), .35 + .5 * v, pan, .003); ns(t, .012, 3000, 1900, 1.5, .16 + .2 * v, pan); if (v > .5) tn(t, .06, 190, 90, .24 * v, pan); }
export function snap() { if (!ac) return; const t = ac.currentTime; ns(t, .16, 500, 2600, 3, .8); ns(t + .05, .03, 3800, 1500, 1, .7); tn(t + .05, .16, 170, 46, .8); tn(t + .06, .10, 320, 900, .42); ns(t + .10, .42, 1500, 380, .9, .22, 0, .05); }
const bell = (f, t, v) => { tn(t, .8, f, f * .999, v, 0, 'sine', .004); tn(t, .45, f * 2.76, f * 2.75, v * .28, 0, 'sine', .003); };
export function ding(k) { if (!ac) return; const t = ac.currentTime, f = 523 * STEP[k % 6] * (k > 5 ? 2 : 1); bell(f, t, .16); bell(f * 1.5, t + .06, .10); }
/* 퉁: 써마지 한 방 + 칙(냉각) */
export function thum(k, pan) { const t = gate('th', .05); if (!t) return; const m = STEP[k % 6]; tn(t, .16, 150 * m, 62 * m, .75, pan); tn(t, .07, 520 * m, 260 * m, .22, pan, 'triangle', .001); ns(t + .05, .16, 6200, 3600, 1, .12, pan, .02); }
/* 띠딕: 울쎄라 열점 */
export function ult(k, pan) { const t = gate('ul', .028); if (!t) return; tn(t, .035, 1500 + k * 60, 1300 + k * 60, .16, pan, 'square', .001); tn(t, .06, 120, 70, .3, pan); }
/* 뽁: 피지가 빠짐 */
export function pop(b, pan) { const t = gate('po', .03); if (!t) return; tn(t, .09, b ? 180 : R(300, 420), b ? 900 : R(1100, 1500), b ? .6 : .36, pan, 'sine', .001); ns(t, .05, 1200, 500, 2, .28, pan); }
/* 콤보 따라 올라가는 팡: 다섯 음계로 두 옥타브 반 */
const PEN = [0, 2, 4, 7, 9], up = (k) => 2 ** ((PEN[k % 5] + 12 * (k / 5 | 0)) / 12);
export function burst(k, pan, hard) { const t = gate('bu', .026); if (!t) return; const f = 262 * up(Math.min(13, k / (hard ? 2 : 3) | 0)); tn(t, .10, f * .6, f * 1.5, hard ? .42 : .26, pan, 'sine', .001); tn(t, .16, f * 2, f * 2, hard ? .10 : .05, pan, 'triangle', .001); ns(t, .055, 1500, 480, 1.6, hard ? .42 : .22, pan); if (hard) tn(t, .09, 170, 62, .42, pan); }
export function ripe(pan) { const t = gate('ri', .06); if (!t) return; tn(t, .12, 330, 620, .13, pan, 'sine', .01); }
export function chain(n) { if (!ac) return; const t = ac.currentTime, m = Math.min(8, 3 + (n / 3 | 0)); tn(t, .34, 120, 40, .8); ns(t, .3, 2400, 300, .8, .4); for (let i = 0; i < m; i++) bell(523 * up(i), t + .05 + i * .045, .09); }
export function fever() { if (!ac) return; const t = ac.currentTime; ns(t, .55, 300, 5200, 1, .34, 0, .3); for (let i = 0; i < 11; i++) tn(t + i * .04, .14, 392 * up(i), 392 * up(i), .15, 0, 'triangle', .002); tn(t + .44, .4, 130, 48, .8); }
export function boss() { if (!ac) return; const t = ac.currentTime; for (const d of [0, .28, .56]) { tn(t + d, .24, 88, 40, .95); ns(t + d, .07, 260, 120, 1, .4); } tn(t, .9, 66, 131, .25, 0, 'sawtooth', .3); }
export function crack(k) { if (!ac) return; const t = ac.currentTime; ns(t, .03, 2600, 900, 1, .9); ns(t + .035, .05, 1500, 500, 1.4, .7); tn(t, .2, 210 + k * 60, 60, .9); tn(t + .03, .12, 400 * k, 900 * k, .2, 0, 'triangle'); }
export function king() { if (!ac) return; const t = ac.currentTime; ns(t, .12, 600, 3000, 2, 1); tn(t, .15, 220, 1500, .8, 0, 'sine', .001); tn(t + .1, .7, 150, 32, 1); ns(t + .1, .8, 3200, 260, .7, .5, 0, .01); for (let i = 0; i < 9; i++) bell(523 * up(i), t + .42 + i * .07, .12); }
export function stick(pan) { const t = gate('st', .05); if (!t) return; ns(t, .05, 900, 400, 1, .5, pan); tn(t, .08, 260, 120, .4, pan); }
export function coin() { const t = gate('co', .06); if (!t) return; tn(t, .07, 1319, 1319, .16, 0, 'square'); tn(t + .07, .32, 1976, 1970, .15, 0, 'square'); }
export function door() { const t = gate('do', .3); if (t) { bell(1175, t, .07); bell(880, t + .16, .07); } }
export function chime() { if (!ac) return; const t = ac.currentTime;[523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, t + .12 + i * .08, .12)); }
export function tick() { const t = gate('tk', .04); if (t) { tn(t, .03, 900, 700, .14, 0, 'triangle'); } }
export function whoosh() { if (!ac) return; ns(ac.currentTime, .5, 300, 1600, .9, .2, 0, .2); }
export const buzz = (n) => { try { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; navigator.vibrate && navigator.vibrate(n); } catch (e) { /* 진동 없는 기기 */ } };
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
