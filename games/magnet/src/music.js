/* 자석 크레인 배경음 — 낮 항만의 느긋한 그루브(코드로 합성 · 파일 없음 · 저작권 걱정 없음)
   층: 부드러운 패드(장7 화음) · 뜯는 베이스 · 마림바 같은 분산 화음 · 아주 작은 솔 소리 · 4바퀴마다 먼 뱃고동
   kit 의 배경음 자리(createGame({ music })) 꼴 그대로: play(on) · get on — 설정의 '배경음'이 켜고 끔
   소리 문맥은 kit 의 plinkfx 것을 빌림(첫 터치 잠금 풀기 · 탭 숨김 멈춤 · 원어데이 셸 무음이 같이 적용)
   '기다렸다 떼는' 게임이라 박이 재촉하지 않게: 84bpm · 큰 북 없음 · 음량 작게 */
const BPM = 84, BEAT = 60 / BPM, BAR = BEAT * 4;
const CHORDS = [
  { pad: [62, 66, 69, 73], bass: 38, arp: [74, 78, 81, 85] },   /* D 장7 */
  { pad: [59, 62, 66, 69], bass: 35, arp: [71, 74, 78, 81] },   /* B 단7 */
  { pad: [55, 59, 62, 66], bass: 31, arp: [67, 71, 74, 78] },   /* G 장7 */
  { pad: [57, 62, 64, 66], bass: 33, arp: [69, 74, 76, 78] },   /* A 6sus */
];
/* 8분음표 자리마다 분산 화음 음(-1 = 쉼) — 바퀴마다 같은 무늬라 귀에 익음 */
const ARP = [[0, -1, 2, 1, -1, 3, -1, 2], [-1, 1, -1, 2, 3, -1, 1, -1]];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createHarborMusic(getCtx, o = {}) {
  const level = o.level ?? 0.05;
  let on = false, ctx = null, out = null, timer = 0, next = 0, bar = 0, noise = null;
  function bus() {
    if (out) return out;
    out = ctx.createGain(); out.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 0.3;
    out.connect(lp); lp.connect(ctx.destination);
    const n = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise = n;
    return out;
  }
  function tone(type, f, t, len, peak, att = 0.01, det = 0) {
    const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = type; os.frequency.value = f; os.detune.value = det;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    os.connect(g); g.connect(out); os.start(t); os.stop(t + len + 0.05);
    return os;
  }
  function schedBar(t) {
    const c = CHORDS[bar % CHORDS.length];
    /* 패드 — 천천히 차오르고 다음 화음과 겹쳐 사라짐 */
    c.pad.forEach((m, k) => {
      const os = ctx.createOscillator(), g = ctx.createGain();
      os.type = 'triangle'; os.frequency.value = hz(m); os.detune.value = k % 2 ? 7 : -7;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + BAR * 0.35); g.gain.linearRampToValueAtTime(0, t + BAR * 1.25);
      os.connect(g); g.connect(out); os.start(t); os.stop(t + BAR * 1.3);
    });
    /* 베이스 — 1박 · 3박 반 */
    tone('sine', hz(c.bass + 12), t, BEAT * 1.6, 0.36, 0.008);
    tone('triangle', hz(c.bass + 12), t, BEAT * 0.5, 0.08, 0.005);
    tone('sine', hz(c.bass + 24), t + BEAT * 2.5, BEAT * 1.1, 0.2, 0.008);
    /* 마림바 — 사인 + 높은 배음이 빨리 사라짐 */
    ARP[bar % 2].forEach((ix, k) => {
      if (ix < 0) return;
      const tt = t + k * BEAT / 2, f = hz(c.arp[ix]);
      tone('sine', f, tt, 0.55, 0.12, 0.004);
      tone('sine', f * 4, tt, 0.08, 0.025, 0.002);
    });
    /* 솔(아주 작게) — 엇박 */
    for (let k = 0; k < 4; k++) {
      const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), tt = t + k * BEAT + BEAT / 2;
      src.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 7000;
      g.gain.setValueAtTime(k % 2 ? 0.05 : 0.03, tt); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.06);
      src.connect(hp); hp.connect(g); g.connect(out); src.start(tt); src.stop(tt + 0.08);
    }
    /* 먼 뱃고동 — 16마디마다 한 번(멀리서 · 낮게 미끄러짐) */
    if (bar % 16 === 8) {
      const os = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      os.type = 'sawtooth'; os.frequency.setValueAtTime(98, t + BEAT); os.frequency.linearRampToValueAtTime(93, t + BEAT * 4);
      lp.type = 'lowpass'; lp.frequency.value = 380;
      g.gain.setValueAtTime(0, t + BEAT); g.gain.linearRampToValueAtTime(0.09, t + BEAT * 1.6); g.gain.linearRampToValueAtTime(0, t + BEAT * 4.2);
      os.connect(lp); lp.connect(g); g.connect(out); os.start(t + BEAT); os.stop(t + BEAT * 4.3);
    }
    bar++;
  }
  function pump() {
    if (!on) return;
    if (!ctx) { try { ctx = getCtx(); } catch (e) { ctx = null; } }
    if (!ctx || ctx.state !== 'running') { timer = setTimeout(pump, 400); return; }
    bus();
    if (!out.__up) { out.__up = 1; const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(level, t + 1.5); }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
    while (next < ctx.currentTime + 0.6) { schedBar(next); next += BAR; }
    timer = setTimeout(pump, 250);
  }
  return {
    get on() { return on; },
    play(v) {
      v = !!v; if (v === on) return; on = v;
      clearTimeout(timer);
      if (v) { if (out) out.__up = 0; pump(); return; }
      if (out && ctx) { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.3); out.__up = 0; }
      next = 0;
    },
  };
}
