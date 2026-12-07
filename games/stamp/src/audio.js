/* 결재 쾅 — 소리 (WebAudio 로 그때그때 합성 · 소리 파일 없음)
   · 도장 '쾅': 낮은 쿵(사인 음정 하강) + 고무 눌림 잡음 + 책상 나무 울림 · 승인은 조금 밝게, 반려는 조금 무겁게
   · 틀림: 부드러운 두 음 내림(벌보다 위로 — 귀에 거슬리지 않게) · 종이 휙 · 규정 변경 종 · 폭주 연타음 · 승진 팡파르
   · 배경음: 가벼운 오피스 그루브(베이스 + 코드 + 하이햇) · 폭주 때 빨라짐
   · 끄기: 효과음 / 배경음 따로 · 저장은 main 이 함 · 광고 · 확인 창 · 탭 숨김 동안 멈춤(suspend)
   · 원어데이 사운드 점검(sound_check.mjs 'diary' 방식) 연결: isMuted() · musicOn() · tap() */
let ac = null, master = null, sfxBus = null, bgmBus = null, verb = null;
let sfxOn = true, bgmOn = true, hidden = false, held = false;

function ctx() {
  if (ac) return ac;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.7; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = sfxOn ? 1 : 0; sfxBus.connect(master);
    bgmBus = ac.createGain(); bgmBus.gain.value = bgmOn ? 0.16 : 0; bgmBus.connect(master);
    const len = ac.sampleRate * 0.9, buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5); }
    verb = ac.createConvolver(); verb.buffer = buf;
    const vg = ac.createGain(); vg.gain.value = 0.16; verb.connect(vg); vg.connect(sfxBus);
  } catch (e) { ac = null; }
  return ac;
}
function apply() {
  if (!ac) return;
  const t = ac.currentTime;
  sfxBus.gain.setTargetAtTime(sfxOn ? 1 : 0, t, 0.02);
  bgmBus.gain.setTargetAtTime(bgmOn ? 0.16 : 0, t, 0.05);
  const stop = hidden || held || (!sfxOn && !bgmOn);
  try { stop ? ac.suspend() : ac.resume(); } catch (e) { /* */ }
}
export function unlock() { const a = ctx(); if (a && a.state === 'suspended' && !hidden && !held) a.resume().catch(() => {}); }
export function setSfx(v) { sfxOn = !!v; apply(); }
export function setBgm(v) { bgmOn = !!v; apply(); if (bgmOn) startBgm(); }
export const isMuted = () => !sfxOn;
export const musicOn = () => bgmOn;
export const sfxState = () => sfxOn;
export function pause(p) { held = !!p; apply(); }
document.addEventListener('visibilitychange', () => { hidden = document.visibilityState === 'hidden'; apply(); });

const ok = () => sfxOn && ctx() && ac.state === 'running';
function out(node, wet = 0.3) { node.connect(sfxBus); if (verb && wet > 0) { const g = ac.createGain(); g.gain.value = wet; node.connect(g); g.connect(verb); } }
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f, t, a, peak, d, wet, f2) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  env(g, t, a, peak, d); o.connect(g); out(g, wet); o.start(t); o.stop(t + a + d + 0.05);
}
let nbuf = null;
function noise(t, d, peak, f0, f1, q = 1, wet = 0.15, type = 'bandpass', dest) {
  if (!nbuf) { const len = ac.sampleRate; nbuf = ac.createBuffer(1, len, ac.sampleRate); const x = nbuf.getChannelData(0); for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = nbuf;
  const bp = ac.createBiquadFilter(); bp.type = type; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + d);
  const g = ac.createGain(); env(g, t, 0.003, peak, d);
  s.connect(bp); bp.connect(g); if (dest) g.connect(dest); else out(g, wet);
  s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
}

export const sfx = {
  tap() { if (!ok()) return; const t = ac.currentTime; osc('triangle', 880, t, 0.002, 0.08, 0.05, 0.05); },
  /* 도장 쾅: kind 'A' | 'R' · combo 가 오르면 살짝 밝아짐 */
  stamp(kind, combo = 0, gold = false) {
    if (!ok()) return; const t = ac.currentTime;
    const up = Math.min(combo, 40) * 0.006;
    osc('sine', kind === 'A' ? 190 : 150, t, 0.002, 0.95, 0.16, 0.05, 48);          /* 쿵 */
    osc('triangle', kind === 'A' ? 420 * (1 + up) : 300, t, 0.001, 0.22, 0.06, 0.1, 160);  /* 나무 책상 '톡' */
    noise(t, 0.05, 0.55, 2600, 700, 0.8, 0.12);                                        /* 고무 눌림 */
    noise(t + 0.004, 0.11, 0.25, 900, 240, 1.2, 0.3, 'lowpass');                       /* 종이 울림 */
    if (gold) { osc('sine', 1568, t + 0.01, 0.002, 0.12, 0.4, 0.6); osc('sine', 2349, t + 0.03, 0.002, 0.08, 0.5, 0.6); }
  },
  /* 틀림: 부드럽게 두 음 내림 */
  miss() { if (!ok()) return; const t = ac.currentTime; osc('triangle', 330, t, 0.01, 0.2, 0.14, 0.1); osc('triangle', 247, t + 0.11, 0.01, 0.2, 0.22, 0.15); noise(t, 0.08, 0.12, 1200, 400, 1, 0.05); },
  whoosh() { if (!ok()) return; const t = ac.currentTime; noise(t, 0.2, 0.18, 600, 3200, 0.7, 0.05); },
  land() { if (!ok()) return; const t = ac.currentTime; noise(t, 0.05, 0.16, 1800, 900, 1.5, 0.02); osc('sine', 260, t, 0.002, 0.1, 0.05, 0); },
  /* 규정 변경 예고 종(두 번) */
  bell() { if (!ok()) return; const t = ac.currentTime; for (const k of [0, 0.32]) { osc('sine', 1318.5, t + k, 0.003, 0.3, 0.9, 0.6); osc('sine', 1318.5 * 2.76, t + k, 0.002, 0.07, 0.4, 0.6); osc('sine', 659.3, t + k, 0.004, 0.12, 0.7, 0.4); } },
  flip() { if (!ok()) return; const t = ac.currentTime; noise(t, 0.25, 0.2, 400, 2400, 0.8, 0.1); osc('triangle', 523, t + 0.05, 0.005, 0.15, 0.12, 0.3); osc('triangle', 784, t + 0.14, 0.005, 0.15, 0.2, 0.3); },
  fever() { if (!ok()) return; const t = ac.currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => osc('square', f, t + i * 0.06, 0.003, 0.07, 0.12, 0.3)); noise(t, 0.5, 0.15, 800, 6000, 0.6, 0.3); },
  feverEnd() { if (!ok()) return; const t = ac.currentTime; [1047, 784, 659].forEach((f, i) => osc('triangle', f, t + i * 0.07, 0.003, 0.1, 0.14, 0.3)); },
  combo(c) { if (!ok()) return; const t = ac.currentTime; const f = 660 * Math.pow(2, (Math.min(c, 60) % 24) / 24); osc('sine', f, t + 0.04, 0.002, 0.05, 0.08, 0.2); },
  promote() { if (!ok()) return; const t = ac.currentTime; [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]].forEach(([f, k]) => { osc('triangle', f, t + k, 0.005, 0.22, 0.35, 0.5); osc('sine', f * 2, t + k, 0.005, 0.06, 0.3, 0.5); }); osc('sine', 1047, t + 0.32, 0.01, 0.15, 1.1, 0.7); },
  floor() { if (!ok()) return; const t = ac.currentTime; osc('sine', 988, t, 0.002, 0.12, 0.25, 0.5); osc('sine', 1319, t + 0.08, 0.002, 0.1, 0.35, 0.5); },
  good() { if (!ok()) return; const t = ac.currentTime; osc('triangle', 784, t, 0.004, 0.16, 0.12, 0.3); osc('triangle', 1175, t + 0.09, 0.004, 0.16, 0.25, 0.4); },
  scatter() { if (!ok()) return; const t = ac.currentTime; for (let i = 0; i < 6; i++) noise(t + i * 0.07, 0.18, 0.12, 900 + i * 200, 2400, 0.8, 0.1); osc('triangle', 392, t, 0.01, 0.15, 0.3, 0.3); osc('triangle', 330, t + 0.25, 0.01, 0.15, 0.5, 0.4); },
  count() { if (!ok()) return; const t = ac.currentTime; osc('sine', 1046, t, 0.002, 0.1, 0.06, 0.1); },
};
export const tap = () => sfx.tap();

/* ── 배경음: 4마디 코드 진행 루프 (Fmaj7 · Em7 · Dm7 · Cmaj7) · 미리 예약(lookahead) ── */
const CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
const BASS = [[41, 0], [41, 1.5], [48, 2.5], [40, 0], [40, 1.5], [47, 2.5], [38, 0], [38, 1.5], [45, 2.5], [36, 0], [36, 1.5], [43, 3]];
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
let bgmTimer = null, nextBeat = 0, beat = 0, tempo = 100;
export function setTempo(t) { tempo = t; }
function bgmNote(type, f, t, d, peak) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; env(g, t, 0.01, peak, d); o.connect(g); g.connect(bgmBus); o.start(t); o.stop(t + d + 0.05); }
function schedule() {
  if (!ac || ac.state !== 'running' || !bgmOn) return;
  const spb = 60 / tempo;
  if (nextBeat < ac.currentTime - 0.2) nextBeat = ac.currentTime + 0.05;
  while (nextBeat < ac.currentTime + 0.3) {
    const bar = Math.floor(beat / 4) % 4, b = beat % 4, t = nextBeat;
    if (b === 0) for (const m of CH[bar]) bgmNote('triangle', mf(m + 12), t, spb * 1.6, 0.09);
    if (b === 2) for (const m of CH[bar].slice(1)) bgmNote('sine', mf(m + 12), t + spb * 0.5, spb * 0.4, 0.06);
    for (const [m, at] of BASS.slice(bar * 3, bar * 3 + 3)) if (Math.floor(at) === b) bgmNote('sine', mf(m), t + (at - b) * spb, spb * 0.8, 0.35);
    noise(t + spb * 0.5, 0.04, 0.08, 7000, 6000, 1, 0, 'highpass', bgmBus);
    if (b === 1 || b === 3) noise(t, 0.09, 0.12, 2200, 1400, 0.9, 0, 'bandpass', bgmBus);
    nextBeat += spb; beat++;
  }
}
export function startBgm() { if (!ctx()) return; if (!bgmTimer) bgmTimer = setInterval(schedule, 80); }
