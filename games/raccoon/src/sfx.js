/* 게임 고유 소리(신스) — plinkfx 에 없는 것만: 삐걱 · 센서 딸깍 + 형광등 웅 · 방 공기(거실 = TV 웅얼 · 주방 = 냉장고 웅 · 서재 = 시계 째깍)
   plinkfx 와 같은 AudioContext 를 씀(잠금 풀기 · 탭 숨김 멈춤을 같이 받음). 효과음 끄기(kit 설정) = 전부 0 */
export function createSfx(K) {
  const ctx = () => { try { return K.feel.SFX.context(); } catch (e) { return null; } };
  let master = null, amb = null;
  const on = () => K.feel.sfxOn && ctx() && ctx().state === 'running';
  function out() {
    const c = ctx(); if (!c) return null;
    if (!master) { master = c.createGain(); master.gain.value = 0.55; master.connect(c.destination); }
    return master;
  }
  function noiseBuf(c, sec) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } return b; }

  /** 삐걱 — 톱니파 + 저역 필터 흔들림(세기 0~1) */
  function creak(level = 0.6) {
    if (!on()) return; const c = ctx(), o = out(), t = c.currentTime;
    const osc = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(70 + Math.random() * 30, t); osc.frequency.linearRampToValueAtTime(52 + Math.random() * 20, t + 0.32);
    f.type = 'bandpass'; f.frequency.value = 620 + Math.random() * 300; f.Q.value = 7;
    lfo.frequency.value = 23 + Math.random() * 12; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * level, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    osc.connect(f); f.connect(g); g.connect(o); osc.start(t); lfo.start(t); osc.stop(t + 0.4); lfo.stop(t + 0.4);
  }
  /** 센서 딸깍 + 형광등 웅(120Hz) */
  function sensor() {
    if (!on()) return; const c = ctx(), o = out(), t = c.currentTime;
    const ck = c.createBufferSource(), cg = c.createGain(), cf = c.createBiquadFilter();
    ck.buffer = noiseBuf(c, 0.03); cf.type = 'highpass'; cf.frequency.value = 2400; cg.gain.setValueAtTime(0.5, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    ck.connect(cf); cf.connect(cg); cg.connect(o); ck.start(t);
    const hum = c.createOscillator(), hg = c.createGain(), hf = c.createBiquadFilter();
    hum.type = 'square'; hum.frequency.value = 120; hf.type = 'lowpass'; hf.frequency.value = 500;
    hg.gain.setValueAtTime(0.0001, t + 0.05); hg.gain.exponentialRampToValueAtTime(0.05, t + 0.15); hg.gain.setValueAtTime(0.05, t + 1.2); hg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    hum.connect(hf); hf.connect(hg); hg.connect(o); hum.start(t + 0.05); hum.stop(t + 2.5);
  }
  /** 방 공기 — 방에 들어갈 때 켜고 나가면 끔 */
  function ambience(kind) {
    stopAmb();
    if (!on()) return; const c = ctx(), o = out(), t = c.currentTime;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 1.2); g.connect(o);
    const nodes = [];
    const src = c.createBufferSource(); src.buffer = noiseBuf(c, 4); src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'living' ? 900 : 300;
    const ng = c.createGain(); ng.gain.value = kind === 'living' ? 0.05 : 0.035;
    src.connect(lp); lp.connect(ng); ng.connect(g); src.start(t); nodes.push(src);
    if (kind === 'living') {
      /* TV 웅얼: 대역 통과 소음을 말소리 빠르기로 흔듦 */
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 2;
      const vg = c.createGain(); vg.gain.value = 0.0; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 3.3; lg.gain.value = 0.05; l.connect(lg); lg.connect(vg.gain);
      const s2 = c.createBufferSource(); s2.buffer = noiseBuf(c, 3); s2.loop = true; s2.connect(bp); bp.connect(vg); vg.connect(g); s2.start(t); l.start(t); nodes.push(s2, l);
    } else if (kind === 'kitchen') {
      const h = c.createOscillator(), hg = c.createGain(); h.type = 'sine'; h.frequency.value = 58; hg.gain.value = 0.035; h.connect(hg); hg.connect(g); h.start(t); nodes.push(h);
    } else {
      /* 시계 째깍: 1초마다 짧은 딸깍 — 스케줄러 */
      let next = t + 0.3, alive = true;
      const tick = () => { if (!alive) return; const now = c.currentTime; while (next < now + 0.5) { const b = c.createBufferSource(), bg = c.createGain(), bf = c.createBiquadFilter(); b.buffer = noiseBuf(c, 0.015); bf.type = 'bandpass'; bf.frequency.value = 3200; bf.Q.value = 4; bg.gain.value = 0.09; b.connect(bf); bf.connect(bg); bg.connect(g); b.start(next); next += 1; } setTimeout(tick, 300); };
      tick(); nodes.push({ stop: () => { alive = false; } });
    }
    amb = { g, nodes };
  }
  function stopAmb() {
    if (!amb) return; const c = ctx(); const a = amb; amb = null;
    try { a.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.2); } catch (e) { /* */ }
    setTimeout(() => { for (const n of a.nodes) try { n.stop(); } catch (e) { /* */ } try { a.g.disconnect(); } catch (e) { /* */ } }, 900);
  }
  return { creak, sensor, ambience, stopAmb };
}
