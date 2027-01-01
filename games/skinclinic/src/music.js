/* 배경음악: 의원 · 시술 두 곡을 이음매 없이 되풀이하고, 장면이 바뀌면 부드럽게 넘김. 다시 돌아오면 듣던 자리부터 */
import * as S from './sfx.js?v=407b911c7c';
import LOOP from './loops.js?v=407b911c7c';
const VOL = { clinic: .5, op: .42 }, buf = {}, busy = {}, pos = {}; let cur = null, off = 0, quiet = null;
async function load(n, C) {
  if (buf[n] || busy[n]) return; busy[n] = 1;
  try {
    const r = await fetch(new URL(`../music/${n}.mp4`, import.meta.url)); if (!r.ok) throw 0; const a = await r.arrayBuffer();
    /* 32kHz 로 풀어 메모리를 3분의 1 줄임(곡에 16kHz 위 소리가 거의 없음) */
    let O = C; try { O = new OfflineAudioContext(2, 1, 32000); } catch (e) { /* 지원 안 하면 그대로 */ } buf[n] = await O.decodeAudioData(a);
  } catch (e) { off = C.currentTime + 8; } busy[n] = 0;
}
const fade = (o, to, s, C) => { const p = o.g.gain, t = C.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + s); };
const at = (o, C) => { const [a, b] = LOOP[o.n], t = o.p + C.currentTime - o.t; return t < b ? t : a + (t - a) % (b - a); };
/* 매 장면 부름: 지금 어울리는 곡 */
export function set(n) {
  const C = S.ctx(); if (!C || C.state !== 'running') return; const m = S.isMute();
  if (cur && cur.n === n) { if (m !== quiet) { quiet = m; fade(cur, m ? 0 : VOL[n], .25, C); } return; }
  if (!buf[n]) { if (!m && C.currentTime >= off) load(n, C); return; }
  if (cur) { pos[cur.n] = at(cur, C); fade(cur, 0, 1.1, C); cur.s.stop(C.currentTime + 1.2); }
  const s = C.createBufferSource(), g = C.createGain(); s.buffer = buf[n]; s.loop = true; s.loopStart = LOOP[n][0]; s.loopEnd = Math.min(LOOP[n][1], buf[n].duration); g.gain.value = 0; s.connect(g).connect(C.destination);
  const p = pos[n] || 0; s.start(0, p); cur = { n, s, g, p, t: C.currentTime }; quiet = m; fade(cur, m ? 0 : VOL[n], 1.2, C);
}
export const state = () => ({ n: cur && cur.n, vol: cur && +cur.g.gain.value.toFixed(3), at: cur && +at(cur, S.ctx()).toFixed(2), have: Object.fromEntries(Object.entries(buf).map(([k, b]) => [k, [+b.duration.toFixed(3), b.sampleRate]])), ctx: S.ctx() && S.ctx().state });
