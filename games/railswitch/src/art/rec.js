/* 녹음 봇 전용(?rec=1 일 때만 켜짐): 소리가 스피커로 가는 길에 갈래를 하나 더 달아 PCM 을 모음 → __rec.wav() 가 WAV(base64)
   게임 소리 코드는 건드리지 않음 — 출력 노드에 연결되는 순간만 가로챔 */
if (new URLSearchParams(location.search).get('rec') === '1' && typeof AudioNode !== 'undefined') {
  const orig = AudioNode.prototype.connect;
  const taps = new WeakMap();
  const R = { on: false, L: [], Rr: [], sr: 44100 };
  window.__rec = R;
  AudioNode.prototype.connect = function (dst, ...rest) {
    const r = orig.call(this, dst, ...rest);
    if (dst instanceof AudioDestinationNode) {
      const c = dst.context;
      if (!taps.has(c)) {
        const sp = c.createScriptProcessor(4096, 2, 2);
        const z = c.createGain(); z.gain.value = 0;
        sp.onaudioprocess = (e) => { if (!R.on) return; R.L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.Rr.push(new Float32Array(e.inputBuffer.getChannelData(1))); };
        orig.call(sp, z); orig.call(z, c.destination);
        taps.set(c, sp); R.sr = c.sampleRate;
      }
      orig.call(this, taps.get(c));
    }
    return r;
  };
  R.start = () => { R.L = []; R.Rr = []; R.on = true; };
  R.wav = (sec) => {
    R.on = false;
    const n = Math.min(R.L.reduce((a, b) => a + b.length, 0), Math.round(sec * R.sr));
    const buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
    const W = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    W(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); W(8, 'WAVE'); W(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
    v.setUint32(24, R.sr, true); v.setUint32(28, R.sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); W(36, 'data'); v.setUint32(40, n * 4, true);
    let i = 0, o = 44;
    for (let k = 0; k < R.L.length && i < n; k++) for (let j = 0; j < R.L[k].length && i < n; j++, i++) {
      for (const ch of [R.L[k][j], R.Rr[k][j]]) { v.setInt16(o, Math.max(-1, Math.min(1, ch)) * 32767, true); o += 2; }
    }
    let s = ''; const u = new Uint8Array(buf);
    for (let k = 0; k < u.length; k += 0x8000) s += String.fromCharCode.apply(null, u.subarray(k, k + 0x8000));
    return btoa(s);
  };
}
