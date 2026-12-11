/* gamekit starter · 배경음(코드로 만드는 잔잔한 패드) — 파일 없이 바로. 설정의 '배경음' 이 켜고 끔
   - plinkfx 와 같은 AudioContext 를 씀 → 첫 터치 잠금 풀기 · 탭 숨김 멈춤 · 원어데이 셸의 멈춤/무음이 같이 적용
   - 효과음 끄기(plinkfx muted)와 따로 감(배경음은 자기 gain 으로 바로 출력)
   - 게임 고유 곡을 쓰면 createGame({ music: { play(on), get on } }) 처럼 같은 꼴(play · on)로 바꿔 끼우면 됨
   music: { chords: [[57,60,64],[53,57,60],...], beat: 2.4(초/화음), wave: 'triangle'|'sine', level: 0.06 } */
export function createMusic(ctx, o = {}) {
  const chords = o.chords || [[57, 64, 67, 71], [53, 60, 64, 69], [50, 57, 62, 65], [55, 62, 65, 71]];
  const beat = o.beat || 2.8, wave = o.wave || 'triangle', level = o.level ?? 0.055;
  let on = false, timer = 0, i = 0, out = null;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function bus() {
    if (out) return out;
    out = ctx.createGain(); out.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cutoff || 1500; lp.Q.value = 0.4;
    out.connect(lp); lp.connect(ctx.destination);
    return out;
  }
  function chord() {
    if (!on) return;
    if (ctx.state !== 'running') { timer = setTimeout(chord, 400); return; }
    const t = ctx.currentTime, c = chords[i++ % chords.length], len = beat * 1.35;
    c.forEach((m, k) => {
      const os = ctx.createOscillator(), g = ctx.createGain();
      os.type = wave; os.frequency.value = hz(m); os.detune.value = (k % 2 ? 6 : -6);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1 / c.length, t + beat * 0.45); g.gain.linearRampToValueAtTime(0, t + len);
      os.connect(g); g.connect(bus()); os.start(t); os.stop(t + len + 0.05);
    });
    /* 가끔 높은 음 하나(반짝임) */
    if (i % 2 === 0) {
      const os = ctx.createOscillator(), g = ctx.createGain(); os.type = 'sine'; os.frequency.value = hz(c[c.length - 1] + 12);
      g.gain.setValueAtTime(0, t + beat * 0.5); g.gain.linearRampToValueAtTime(0.35, t + beat * 0.55); g.gain.exponentialRampToValueAtTime(0.001, t + beat * 1.3);
      os.connect(g); g.connect(bus()); os.start(t + beat * 0.5); os.stop(t + beat * 1.35);
    }
    timer = setTimeout(chord, beat * 1000);
  }
  return {
    get on() { return on; },
    play(v) {
      v = !!v; if (v === on) return; on = v;
      const g = bus().gain, t = ctx.currentTime;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v ? level : 0, t + (v ? 1.2 : 0.25));
      clearTimeout(timer); if (v) chord();
    },
  };
}
