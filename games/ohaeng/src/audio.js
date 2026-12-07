/* 왕관석 공방 — 효과음 (WebAudio 로 그때그때 합성 · 소리 파일 없음)
   다섯 색 원석 = 다섯 음(초록 미 · 붉은 솔 · 노란 도 · 흰 레 · 푸른 라) → 세공할 때 그 색의 음으로 맑은 유리 종 · 쪼갤 땐 짧게 갈라지는 소리
   끄기: setOn(false) · 저장은 main 이 함 · 광고 · 확인 창 동안 멈춤(suspend) */
let ac = null, master = null, on = true, verb = null;
const TONE = [329.63, 392.0, 261.63, 293.66, 440.0, 523.25];

function ctx() {
  if (ac) return ac;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    /* 짧은 울림(가짜 잔향) */
    const len = ac.sampleRate * 1.2, buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb = ac.createConvolver(); verb.buffer = buf;
    const vg = ac.createGain(); vg.gain.value = 0.22; verb.connect(vg); vg.connect(master);
  } catch (e) { ac = null; }
  return ac;
}
export function unlock() { const a = ctx(); if (a && a.state === 'suspended') a.resume().catch(() => {}); }
export function setOn(v) { on = !!v; }
export function isOn() { return on; }
export function pause(p) { if (!ac) return; try { p ? ac.suspend() : ac.resume(); } catch (e) { /* */ } }

function out(node, wet = 0.5) { node.connect(master); if (verb && wet > 0) { const g = ac.createGain(); g.gain.value = wet; node.connect(g); g.connect(verb); } }
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f, t, a, peak, d, wet, detune = 0) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  env(g, t, a, peak, d); o.connect(g); out(g, wet);
  o.start(t); o.stop(t + a + d + 0.05);
  return o;
}
function noise(t, d, peak, f0, f1, q = 1, wet = 0.2) {
  const len = Math.ceil(ac.sampleRate * d), buf = ac.createBuffer(1, len, ac.sampleRate), x = buf.getChannelData(0);
  for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(); s.buffer = buf;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + d);
  const g = ac.createGain(); env(g, t, 0.004, peak, d);
  s.connect(bp); bp.connect(g); out(g, wet); s.start(t); s.stop(t + d + 0.02);
}
const ok = () => on && ctx() && ac.state === 'running';

export const sfx = {
  tick() { if (!ok()) return; const t = ac.currentTime; osc('triangle', 1046.5, t, 0.002, 0.07, 0.05, 0.1); },
  drop(t0) { if (!ok()) return; const t = ac.currentTime; osc('sine', 760 - t0 * 30, t, 0.002, 0.06, 0.07, 0.05); },
  /* 원석 닿음: 작은 유리 '틱' + 낮은 둔음(세기 따라) */
  land(v, tier) { if (!ok()) return; const t = ac.currentTime, a = Math.min(0.3, v / 2600); const f = 2400 - Math.min(tier, 9) * 140; osc('sine', f, t, 0.001, a * 0.35, 0.05, 0.15); osc('sine', 160 - Math.min(tier, 9) * 8, t, 0.002, a * 0.6, 0.09, 0.05); noise(t, 0.03, a * 0.3, 4000, 2500, 2, 0); },
  /* 세공: 맑은 유리잔 종(배음 2.76 · 5.4 = 종 소리 결) · 색마다 다섯 음 · 연속이면 반음씩 올라감 */
  merge(tier, combo) {
    if (!ok()) return; const t = ac.currentTime;
    const e = tier >= 10 ? 5 : tier >> 1, big = tier < 10 && (tier & 1);
    const f = TONE[e] * (big ? 1 : 2) * Math.pow(2, Math.min(combo - 1, 4) / 12);
    osc('sine', f, t, 0.003, 0.2, 1.1, 0.7);
    osc('sine', f * 2.76, t, 0.002, 0.07, 0.55, 0.7);
    osc('sine', f * 5.4, t, 0.001, 0.035, 0.25, 0.6);
    osc('triangle', f * 4, t + 0.03, 0.002, 0.02, 0.2, 0.5);
    noise(t, 0.04, 0.05, 7000, 9000, 3, 0.3);
  },
  /* 쪼개기: 짧게 갈라지는 소리(높은 잡음 터짐 + 딱) + 유리 조각 짤랑 */
  brk(tierLost) {
    if (!ok()) return; const t = ac.currentTime;
    noise(t, 0.09, 0.45, 5200, 1800, 1.2, 0.25);
    noise(t, 0.02, 0.3, 9000, 6000, 4, 0);
    osc('square', 1800, t, 0.001, 0.05, 0.03, 0);
    for (let i = 0; i < 4; i++) osc('sine', 2600 + ((i * 677) % 1400), t + 0.05 + i * 0.035, 0.001, 0.045, 0.12, 0.4);
    osc('sine', 110, t, 0.002, 0.22, 0.14, 0.1);
    void tierLost;
  },
  /* 겉돌 벗김: 돌 껍질 부서짐(낮은 잡음) + 속 보석 반짝 */
  free() { if (!ok()) return; const t = ac.currentTime; noise(t, 0.22, 0.38, 1400, 400, 0.8, 0.3); noise(t + 0.04, 0.12, 0.18, 3000, 1200, 1, 0.2); for (let i = 0; i < 4; i++) osc('sine', 1568 + i * 262, t + 0.12 + i * 0.05, 0.002, 0.07, 0.4, 0.7); },
  /* 왕관석: 다섯 음 종 아르페지오 + 낮은 울림 */
  taiji() {
    if (!ok()) return; const t = ac.currentTime;
    [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => { osc('sine', f, t + i * 0.08, 0.004, 0.17, 1.8, 0.85); osc('sine', f * 2.76, t + i * 0.08, 0.002, 0.04, 0.7, 0.8); });
    osc('sine', 65.4, t, 0.05, 0.35, 1.8, 0.3);
  },
  warn() { if (!ok()) return; const t = ac.currentTime; osc('sine', 330, t, 0.02, 0.09, 0.22, 0.2); osc('sine', 311, t + 0.25, 0.02, 0.07, 0.22, 0.2); },
  clear() { if (!ok()) return; const t = ac.currentTime; [523.25, 587.33, 659.25, 783.99, 880, 1046.5].forEach((f, i) => { osc('sine', f, t + i * 0.09, 0.004, 0.16, 1.0, 0.75); osc('sine', f * 2.76, t + i * 0.09, 0.002, 0.03, 0.4, 0.7); }); },
  star(i) { if (!ok()) return; const t = ac.currentTime; const f = [784, 988, 1175][i] || 1175; osc('sine', f, t, 0.003, 0.18, 0.7, 0.75); osc('sine', f * 2.76, t, 0.002, 0.04, 0.35, 0.6); },
  fail() { if (!ok()) return; const t = ac.currentTime; [440, 392, 329.63].forEach((f, i) => osc('sine', f, t + i * 0.16, 0.01, 0.12, 0.7, 0.6)); },
  card() { if (!ok()) return; const t = ac.currentTime; noise(t, 0.12, 0.08, 2500, 900, 0.7, 0.1); osc('sine', 659.25, t + 0.06, 0.006, 0.09, 0.5, 0.6); osc('sine', 987.77, t + 0.13, 0.006, 0.07, 0.5, 0.6); },
};
