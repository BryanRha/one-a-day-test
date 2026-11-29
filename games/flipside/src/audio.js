/* 효과음 — 전부 WebAudio 로 직접 합성(음원 파일 없음)
   나무 · 도자기 타일 느낌: 짧은 잡음 + 낮은 사인 · 닫힘은 종(배음) · 칭찬은 오르는 화음 */
(function () {
  'use strict';
  let ctx = null, master = null, noiseBuf = null, on = true;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  function tone(freq, t, peak, dec, type, a, glideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dec);
    env(g, t, a || 0.004, peak, dec); o.connect(g); g.connect(master); o.start(t); o.stop(t + (a || 0.004) + dec + 0.05);
  }
  function noise(t, peak, dec, ftype, f0, f1, q) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = ftype || 'bandpass'; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dec); f.Q.value = q || 1.2;
    env(g, t, 0.003, peak, dec); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dec + 0.05);
  }
  /* 종: 기본음 + 맑은 배음 몇 개 */
  function bell(freq, t, peak, dec) {
    [[1, 1], [2.01, 0.42], [3.02, 0.2], [4.17, 0.1]].forEach(([m, a]) => tone(freq * m, t, peak * a, dec / Math.sqrt(m), 'sine', 0.003));
  }

  const SFX = {
    /* 집기: 높은 나무 딸깍 */
    pick() { const t = ctx.currentTime; noise(t, 0.35, 0.04, 'bandpass', 2600, 0, 3); tone(880, t, 0.12, 0.06, 'triangle', 0.002, 1200); },
    /* 놓기: 도자기 타일이 앉는 톡(장수만큼 짧게 겹침) */
    drop(n) { const t = ctx.currentTime; for (let i = 0; i < Math.min(n || 1, 4); i++) { const u = t + 0.03 + i * 0.045; noise(u, 0.4, 0.05, 'bandpass', 1500 - i * 80, 0, 2.2); tone(320 - i * 10, u, 0.22, 0.09, 'sine', 0.002, 200); } },
    /* 뒤집기: 바람 휙 + 끝에 탁 */
    flip() { const t = ctx.currentTime; noise(t, 0.22, 0.22, 'bandpass', 700, 3200, 1.4); noise(t + 0.2, 0.4, 0.05, 'bandpass', 2000, 0, 2.5); tone(520, t + 0.2, 0.12, 0.08, 'triangle', 0.002, 700); },
    /* 거절: 벌이 아닌 '음-음' 낮은 두 음 */
    no() { const t = ctx.currentTime; tone(240, t, 0.16, 0.09, 'sine', 0.01); tone(200, t + 0.1, 0.14, 0.12, 'sine', 0.01); },
    /* 닫힘: 종 세 음 · 연쇄마다 한 음씩 올라감 */
    close(k) { const t = ctx.currentTime; const base = [523.25, 587.33, 659.25, 698.46, 783.99, 880][Math.min(k || 0, 5)];
      bell(base, t, 0.22, 1.1); bell(base * 1.25, t + 0.08, 0.16, 1.0); bell(base * 1.5, t + 0.16, 0.16, 1.2); noise(t, 0.12, 0.4, 'highpass', 6000, 0, 0.7); },
    /* '?' 열림: 맑은 짧은 핑 여러 개 */
    reveal(n) { const t = ctx.currentTime; for (let i = 0; i < Math.min(n || 1, 6); i++) tone(1400 + i * 180, t + i * 0.06, 0.07, 0.12, 'sine', 0.002); },
    /* 되돌리기: 거꾸로 휙 */
    undo() { const t = ctx.currentTime; noise(t, 0.18, 0.16, 'bandpass', 2600, 700, 1.4); tone(600, t, 0.08, 0.12, 'sine', 0.004, 420); },
    /* 화면 단추 */
    ui() { const t = ctx.currentTime; tone(660, t, 0.08, 0.05, 'triangle', 0.002); },
    /* 판 클리어: 오르는 화음 + 종 */
    clear() { const t = ctx.currentTime; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(f, t + i * 0.09, 0.12, 0.5, 'triangle', 0.005); bell(f, t + i * 0.09, 0.08, 1.4); }); bell(1318.5, t + 0.45, 0.14, 1.8); },
    star(i) { const t = ctx.currentTime; bell([880, 1108.7, 1318.5][i] || 880, t, 0.16, 0.8); },
    hint() { const t = ctx.currentTime; tone(988, t, 0.08, 0.2, 'sine', 0.01); tone(1318.5, t + 0.08, 0.07, 0.3, 'sine', 0.01); },
  };

  window.SND = {
    init,
    play(name, arg) { if (!on || !ctx) return; try { SFX[name] && SFX[name](arg); } catch (e) { /* 소리 실패는 무시 */ } },
    set(v) { on = !!v; },
    get on() { return on; },
  };
})();
