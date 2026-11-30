// 소리 — WebAudio 합성만(음원 파일 없음). 빗소리 · 낮은 맥박(눈치에 따라 빨라짐) · 사이렌 · 엔진 · 차에 타면 드럼.
let ac = null, master, musicB, sfxB, vol = { master: 0.8, music: 0.8, sfx: 0.9 }, rainG, pulseG, engO, engG, engF, sirenO, sirenG, sirenL, drumOn = false, nextBeat = 0, nextDrum = 0, on = true;
export function audioInit() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createGain(); master.gain.value = on ? vol.master : 0; master.connect(ac.destination);
  /* 음악(비 · 맥박 · 드럼) / 효과(나머지) 두 갈래 — 설정에서 따로 조절 */
  musicB = ac.createGain(); musicB.gain.value = vol.music; musicB.connect(master);
  sfxB = ac.createGain(); sfxB.gain.value = vol.sfx; sfxB.connect(master);
  /* 비: 걸러 낸 잡음 */
  const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const n = ac.createBufferSource(); n.buffer = buf; n.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.4;
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 600;
  rainG = ac.createGain(); rainG.gain.value = 0.05; n.connect(bp); bp.connect(hp); hp.connect(rainG); rainG.connect(musicB); n.start();
  NOISE = buf;
  pulseG = ac.createGain(); pulseG.gain.value = 0.5; pulseG.connect(musicB);
  /* 엔진 */
  engO = ac.createOscillator(); engO.type = 'sawtooth'; engO.frequency.value = 40;
  engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 300;
  engG = ac.createGain(); engG.gain.value = 0; engO.connect(engF); engF.connect(engG); engG.connect(sfxB); engO.start();
  /* 사이렌: 두 음 오감 */
  sirenO = ac.createOscillator(); sirenO.type = 'triangle'; sirenO.frequency.value = 700;
  sirenL = ac.createOscillator(); sirenL.frequency.value = 0.9; const lg = ac.createGain(); lg.gain.value = 220; sirenL.connect(lg); lg.connect(sirenO.frequency);
  sirenG = ac.createGain(); sirenG.gain.value = 0; const sf = ac.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 1800;
  sirenO.connect(sf); sf.connect(sirenG); sirenG.connect(sfxB); sirenO.start(); sirenL.start();
}
let NOISE = null;
export function setSound(v) { on = v; if (master) master.gain.setTargetAtTime(v ? vol.master : 0, ac.currentTime, 0.05); }
/* 소리 크기 0~1: master · music · sfx */
export function setVolume(v) { Object.assign(vol, v); if (!ac) return; master.gain.setTargetAtTime(on ? vol.master : 0, ac.currentTime, 0.05); musicB.gain.setTargetAtTime(vol.music, ac.currentTime, 0.05); sfxB.gain.setTargetAtTime(vol.sfx, ac.currentTime, 0.05); }
function tone(f, dur, type = 'sine', vol = 0.2, when = 0, slide = 0, bus = sfxB) {
  if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus || master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, f = 3000, when = 0, type = 'highpass', bus = sfxB) {
  if (!ac || !NOISE) return; const t = ac.currentTime + when, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = NOISE; fl.type = type; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(bus || master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
export const sfx = {
  tap: () => tone(880, 0.06, 'triangle', 0.08),
  robTick: () => tone(1400 + Math.random() * 200, 0.03, 'square', 0.025),
  loot: () => { tone(988, 0.12, 'triangle', 0.16); tone(1319, 0.18, 'triangle', 0.14, 0.08); tone(1976, 0.25, 'sine', 0.08, 0.16); },
  spotted: () => { tone(220, 0.35, 'sawtooth', 0.12, 0, 0.6); noise(0.2, 0.08, 800); },
  wantedUp: () => { tone(523, 0.12, 'square', 0.08); tone(784, 0.18, 'square', 0.08, 0.1); },
  wantedDown: () => { tone(660, 0.12, 'sine', 0.1); tone(494, 0.2, 'sine', 0.08, 0.1); },
  door: () => { noise(0.08, 0.15, 400, 0, 'lowpass'); tone(90, 0.12, 'sine', 0.2); },
  bump: k => { noise(0.12, 0.2 * k + 0.05, 300, 0, 'lowpass'); tone(70, 0.15, 'sine', 0.3 * k); },
  boost: () => { noise(0.5, 0.12, 900, 0, 'bandpass'); tone(110, 0.5, 'sawtooth', 0.08, 0, 2.2); },
  caught: () => { tone(330, 0.2, 'square', 0.1); tone(262, 0.25, 'square', 0.1, 0.18); tone(196, 0.5, 'square', 0.1, 0.36); },
  escaped: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, i * 0.09)); tone(1568, 0.6, 'sine', 0.06, 0.4); },
  deny: () => tone(180, 0.12, 'square', 0.06),
  jam: () => { noise(0.35, 0.08, 4000, 0, 'bandpass'); tone(1200, 0.25, 'square', 0.03, 0, 0.3); },
  lure: () => { tone(2600, 0.05, 'triangle', 0.08, 0.25); tone(3100, 0.08, 'triangle', 0.06, 0.32); tone(2400, 0.06, 'triangle', 0.04, 0.4); },
  crouch: () => noise(0.06, 0.05, 1200),
  rope: () => { noise(0.18, 0.1, 2600, 0, 'bandpass'); tone(320, 0.3, 'sawtooth', 0.04, 0.05, 2.4); },
  ir: on => tone(on ? 1760 : 990, 0.09, 'sine', 0.06),
  rewind: () => { tone(400, 0.4, 'sine', 0.1, 0, 0.3); noise(0.4, 0.05, 2000); },
  validate: ok => ok ? [660, 880, 1175].forEach((f, i) => tone(f, 0.2, 'sine', 0.12, i * 0.1)) : [330, 262].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.14)),
};
/* 매 프레임: 눈치 · 수배 · 차 상태로 배경 소리 */
export function audioFrame(s, inCar, speed, dtReal) {
  if (!ac || !s) return;
  const t = ac.currentTime;
  const tension = s.wanted > 0 ? 1 : s.notice;
  const bpm = 64 + tension * 70 + s.wanted * 10;
  if (t > nextBeat) { nextBeat = t + 60 / bpm; tone(55, 0.35, 'sine', 0.22 + tension * 0.1, 0, 0, musicB); tone(110, 0.12, 'triangle', 0.03, 0, 0, musicB); }
  engG.gain.setTargetAtTime(inCar ? 0.05 + Math.min(1, speed / 260) * 0.05 : 0, t, 0.1);
  engO.frequency.setTargetAtTime(38 + speed * 0.28, t, 0.08); engF.frequency.setTargetAtTime(220 + speed * 3, t, 0.1);
  /* 사이렌: 가장 가까운 순찰차 거리로 크기 */
  let near = 1e9; if (s.wanted > 0) for (const c of s.cops) if (c.type === 'car' || c.type === 'reinf') near = Math.min(near, Math.hypot(c.x - s.p.x, c.y - s.p.y));
  sirenG.gain.setTargetAtTime(s.wanted > 0 ? Math.max(0.01, 0.07 * (1 - Math.min(1, near / 900))) : 0, t, 0.3);
  /* 차에 타면 드럼 */
  if (inCar && t > nextDrum) { const beat = 60 / 132 / 2; nextDrum = t + beat; drumOn = !drumOn; if (drumOn) tone(60, 0.15, 'sine', 0.3, 0, 0.5, musicB); else noise(0.05, 0.05, 6000, 0, 'highpass', musicB); }
  rainG.gain.setTargetAtTime(inCar ? 0.03 : 0.05, t, 0.5);
}
export function audioQuiet() { if (!ac) return; engG.gain.setTargetAtTime(0, ac.currentTime, 0.1); sirenG.gain.setTargetAtTime(0, ac.currentTime, 0.2); }
