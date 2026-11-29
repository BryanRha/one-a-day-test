// 수달 인양단 배경음 파일 10곡 — ElevenLabs Music v2.5 (Vercel AI Gateway 경유 · 2026-11-29 생성 · 상업 이용 가능 · CREDITS.md)
//  대표 11-29 "배경음이 장송곡 같은 게 계속 나와" → 합성 곡(music.js) 대신 장면마다 m4a 를 재생. 합성 곡은 예비(파일을 못 받으면 그대로)
//  · 받기: 그 장면이 처음 필요할 때(첫 탭 · 판 시작 뒤) 한 곡씩 — 첫 진입 용량 X. 받는 동안 최대 WAIT 초는 조용히 기다렸다가 그래도 없으면 합성 곡
//  · 루프: 원곡 2분 안에서 박에 맞는 되돌이 지점 [S, E](도구로 찾음 — 이음매가 원곡의 S 자리 박과 같은 세기) · E 에서 S 로 XF 초 겹쳐 넘어감
//  · 적응형 층(예전 합성 곡의 층 대신): 0 평소(고역 조금 닫힘) · 1 적 발견(열림 + 음량 조금 ↑ + 짧은 긴장 신호) · 2 탈출 60초(열림 + 곡 박에 맞춘 초침 소리)
//  · 장면이 바뀌면 1.5초 겹쳐 바꿈(예전과 같음) · 디코드한 곡은 최대 KEEP 개만 기억(폰 메모리)
//  같은 모양(set · pump · now · songs)이라 audio.js · 측정 도구(m6d_loudness) · 미리듣기가 그대로 씀. load(id) = 미리 받기(측정용)
const BASE = new URL('./bgm/', import.meta.url).href;
/* f 파일 · loop [S, E] 초 · bpm · ph 첫 박(초) · gain = M6-D 배경음 버스 중앙값 맞춤 */
export const TRACKS = {
  hideout: { f: 'hideout', loop: [26.5432, 118.8629], bpm: 104, ph: 0.565, gain: 0.375 },
  result:  { f: 'result', once: true, bpm: 104, ph: 0.565, gain: 0.437 },
  ware:    { f: 'ware', loop: [6.3425, 117.7832], bpm: 112, ph: 0.525, gain: 0.367 },
  harbor:  { f: 'harbor', loop: [3.9827, 118.4798], bpm: 120, ph: 0, gain: 0.32 },
  tunnel:  { f: 'tunnel', loop: [4.7388, 118.9326], bpm: 124, ph: 0.474, gain: 0.31 },
  factory: { f: 'factory', loop: [4.0054, 116.5061], bpm: 128, ph: 0.459, gain: 0.321 },
  lab:     { f: 'lab', loop: [19.2518, 111.7925], bpm: 118, ph: 0.498, gain: 0.258 },
  boss:    { f: 'boss', loop: [3.9266, 118.7817], bpm: 140, ph: 0, gain: 0.34 },
  final:   { f: 'final', loop: [4.4076, 105.883], bpm: 136, ph: 0.432, gain: 0.31 },
  ending:  { f: 'ending', loop: [35.4194, 118.8978], bpm: 92, ph: 0.163, gain: 0.52 },
};
/* 장면 → 곡 순서 (dusk 하루 끝 = 결과 짧은 곡 한 번 → 은신처 곡) */
const PLAN = { hideout: ['hideout'], dusk: ['result', 'hideout'], ware: ['ware'], harbor: ['harbor'], tunnel: ['tunnel'], factory: ['factory'], lab: ['lab'], boss: ['boss'], final: ['final'], ending: ['ending'] };
const XF = 0.35, SWAP = 1.5, WAIT = 6, KEEP = 3;
const LV = [{ cut: 11000, g: 0.92 }, { cut: 20000, g: 1.06 }, { cut: 20000, g: 1.06 }];

export function createTracks({ ctx, out, synth = null, force = '' }) {
  const c = ctx, OFF = typeof OfflineAudioContext !== 'undefined' && c instanceof OfflineAudioContext;
  const buf = new Map(), ld = new Map(), bad = new Set(), used = new Map();
  let cur = null, tick = 0;
  function load(name) {
    if (buf.has(name)) return Promise.resolve(buf.get(name)); if (bad.has(name)) return Promise.resolve(null); if (ld.has(name)) return ld.get(name);
    const p = fetch(BASE + TRACKS[name].f + '.m4a').then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error('배경음 ' + r.status)))
      .then(a => new Promise((res, rej) => c.decodeAudioData(a, res, rej))).then(b => { buf.set(name, b); used.set(name, ++tick); evict(); return b; })
      .catch(e => { console.warn('배경음 파일', name, e?.message || e); bad.add(name); return null; }).finally(() => ld.delete(name));
    ld.set(name, p); return p;
  }
  /* 메모리: 지금 쓰는 곡을 빼고 오래 안 쓴 것부터 버림 */
  function evict() { if (buf.size <= KEEP) return; const keep = new Set(cur?.plan || []); const old = [...buf.keys()].filter(k => !keep.has(k)).sort((a, b) => (used.get(a) || 0) - (used.get(b) || 0)); while (buf.size > KEEP && old.length) buf.delete(old.shift()); }
  const ready = plan => plan.every(n => buf.has(n));
  const failed = plan => plan.some(n => bad.has(n));
  /* ───── 파일 재생 ───── */
  function startFile(tr, at) {
    const bus = c.createGain(); bus.gain.setValueAtTime(0.0001, at); bus.gain.setTargetAtTime(1, at, 0.45);
    const lvG = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.connect(lvG); lvG.connect(bus); bus.connect(out);
    Object.assign(tr, { mode: 'file', bus, lvG, lp, segs: [], step: 0, nextAt: at + 0.03, lastSig: -99, tickAt: 0 });
    level(tr, tr.lv, at, true);
  }
  /* 다음 조각: 계획의 곡을 차례로 · 마지막 곡은 루프 */
  function nextSeg(tr) {
    const plan = tr.plan, i = Math.min(tr.step, plan.length - 1), name = plan[i], T = TRACKS[name], b = buf.get(name); if (!b) return null;
    const last = i === plan.length - 1, first = tr.segs.length === 0 || tr.segs[tr.segs.length - 1].name !== name;
    const from = first ? 0 : T.loop[0] - XF, to = T.once || !last ? b.duration : T.loop[1];
    tr.step++; return { name, T, b, from, to, fadeIn: !first || tr.segs.length > 0, xf: first && tr.segs.length ? 1.0 : XF };
  }
  function schedule(tr, until) {
    while (tr.nextAt < until) {
      const sg = nextSeg(tr); if (!sg) return; const at = Math.max(tr.nextAt, c.currentTime + 0.01), len = sg.to - sg.from;
      const s = c.createBufferSource(); s.buffer = sg.b; const g = c.createGain(); s.connect(g); g.connect(tr.lp);
      const vol = sg.T.gain; if (sg.fadeIn) { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + sg.xf); } else g.gain.setValueAtTime(vol, at);
      g.gain.setValueAtTime(vol, at + len - XF); g.gain.linearRampToValueAtTime(0.0001, at + len);
      s.start(at, sg.from, len + 0.05); used.set(sg.name, ++tick);
      tr.segs.push({ name: sg.name, at, from: sg.from, len, s, g }); if (tr.segs.length > 4) tr.segs.shift();
      /* 다음 조각은 이 조각 끝 XF 초 전에 (원곡의 S 앞 XF 초부터 겹침 → E 와 S 가 같은 박에서 만남) · 결과 곡 → 은신처 곡은 1초 겹침 */
      const nx = TRACKS[tr.plan[Math.min(tr.step, tr.plan.length - 1)]]; tr.nextAt = at + len - (nx === sg.T ? XF : 1.0);
    }
  }
  /* 층 2: 곡 박에 맞춘 초침(높은 똑 · 마디 첫 박은 조금 크게) — 지금 울리는 조각의 원곡 시각으로 박을 셈 */
  function ticks(tr, until) {
    if (tr.lv < 2) return; const sg = tr.segs[tr.segs.length - 1]; if (!sg) return; const T = TRACKS[sg.name], spb = 60 / T.bpm;
    let t = Math.max(tr.tickAt, c.currentTime + 0.02);
    const bt = sg.from + (t - sg.at); let k = Math.ceil((bt - T.ph) / spb); let at = sg.at + (T.ph + k * spb - sg.from);
    for (; at < until && at < sg.at + sg.len; k++, at += spb) { if (at < t) continue; click(tr, at, k % 4 === 0 ? 0.11 : 0.06); }
    tr.tickAt = Math.max(t, at - 0.001);
  }
  function click(tr, at, v) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.setValueAtTime(2400, at); o.frequency.exponentialRampToValueAtTime(1500, at + 0.03); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; o.connect(hp); hp.connect(g); g.connect(tr.bus); o.start(at); o.stop(at + 0.06); }
  /* 층 1 · 2 로 올라갈 때 짧은 긴장 신호: 낮게 떨어지는 '둥' + 짧게 차오르는 바람 (8초에 한 번까지) */
  function signal(tr, at) {
    if (at - tr.lastSig < 8) return; tr.lastSig = at;
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(44, at + 0.5); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.5, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.7); o.connect(g); g.connect(tr.bus); o.start(at); o.stop(at + 0.75);
    const n = c.createBuffer(1, Math.round(c.sampleRate * 0.6), c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = n; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(500, at); bp.frequency.exponentialRampToValueAtTime(3200, at + 0.5); const g2 = c.createGain(); g2.gain.setValueAtTime(0.0001, at); g2.gain.linearRampToValueAtTime(0.09, at + 0.45); g2.gain.linearRampToValueAtTime(0.0001, at + 0.6);
    s.connect(bp); bp.connect(g2); g2.connect(tr.bus); s.start(at); s.stop(at + 0.6);
  }
  function level(tr, lv, at, first) {
    const up = lv > (tr.lvSet ?? 0); tr.lv = lv; tr.lvSet = lv; if (tr.mode !== 'file') return; const L = LV[lv] || LV[0], tau = first ? 0.05 : up ? 0.25 : 0.8;
    tr.lp.frequency.cancelScheduledValues(at); tr.lp.frequency.setTargetAtTime(L.cut, at, tau); tr.lvG.gain.cancelScheduledValues(at); tr.lvG.gain.setTargetAtTime(L.g, at, tau);
    if (up && !first) signal(tr, at); if (lv >= 2) tr.tickAt = at;
  }
  function stopFile(tr, at) { if (!tr || tr.mode !== 'file') return; tr.bus.gain.cancelScheduledValues(at); tr.bus.gain.setTargetAtTime(0.0001, at, 0.5); for (const s of tr.segs) { try { s.s.stop(at + SWAP + 2); } catch { /* */ } } const b = tr.bus; if (!OFF) setTimeout(() => { try { b.disconnect(); } catch { /* */ } }, (SWAP + 4) * 1000); }
  function stop(tr, at) { if (!tr) return; if (tr.mode === 'file') stopFile(tr, at); else if (tr.mode === 'synth') synth?.set(null, 0, null, at); }
  function useSynth(tr, at) { tr.mode = synth ? 'synth' : 'none'; synth?.set(tr.id, tr.lv, tr.color, at); }
  return {
    songs: Object.keys(PLAN),
    load(id) { return Promise.all((PLAN[id] || []).map(load)); },
    set(id, lv = 0, color = null, at = c.currentTime) {
      const plan = id && PLAN[id];
      const same = cur && cur.id === id && (cur.mode !== 'synth' || cur.color === color); /* 파일은 보스 지도 색이 달라도 같은 곡 */
      if (!same) {
        stop(cur, at); cur = null;
        if (plan) { cur = { id, color, plan, lv, lvSet: lv, mode: 'wait', since: at };
          if (force === 'synth' || failed(plan)) useSynth(cur, at); else if (ready(plan)) startFile(cur, at); else plan.forEach(load); }
      } else if (cur && cur.lv !== lv) { if (cur.mode === 'synth') { cur.lv = lv; synth?.set(id, lv, color, at); } else level(cur, lv, at); }
      if (cur) cur.color = color;
    },
    pump(until) {
      if (!cur) return; const now = c.currentTime;
      if (cur.mode === 'wait') { if (ready(cur.plan)) startFile(cur, now); else if (failed(cur.plan) || now - cur.since > WAIT) useSynth(cur, now); }
      else if (cur.mode === 'synth' && force !== 'synth' && ready(cur.plan)) { synth?.set(null, 0, null, now); startFile(cur, now); } /* 늦게라도 받으면 파일로 (1.5초 겹침) */
      if (cur.mode === 'file') { schedule(cur, until + 1.5); ticks(cur, until); }
      else if (cur.mode === 'synth') synth?.pump(until);
    },
    now: () => cur && { id: cur.id, lv: cur.lv, color: cur.color, mode: cur.mode, seg: cur.segs?.length ? cur.segs[cur.segs.length - 1].name : null },
    get cached() { return [...buf.keys()]; },
  };
}
