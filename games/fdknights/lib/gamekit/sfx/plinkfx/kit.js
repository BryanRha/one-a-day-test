/* gamekit · plinkfx 시작 도우미 (원본 파일은 고치지 않고 감쌈)
   - 모바일 사파리 오디오 잠금: 첫 터치/키 입력에서 AudioContext.resume(). 원본 unlockAudio 는 첫 입력 한 번만 시도하므로,
     여기서는 실제로 'running' 이 될 때까지 계속 듣고, 탭을 나갔다 돌아왔을 때(iOS 가 다시 잠금) 다음 터치에 또 푼다.
   - 쓰는 소리만 미리 합성(preload) → 첫 재생 지연 없음
   - 탭 숨김 동안 멈춤 · 음량 · 끄기 저장(localStorage 키를 주면)
   - 원어데이 셸(oshook)은 AudioContext 를 감싸 멈춤 · 무음을 처리하므로 그대로 함께 동작(셸이 먼저 로드되면 됨)
     import { startSfx, SFX } from '<gamekit 사본>/sfx/plinkfx/kit.js';
     startSfx({ preload: ['click', 'coin', 'hit'], volume: 0.8, saveKey: 'mygame.sfx' });
     SFX.play('coin'); */
import * as SFX from './index.js';
export { SFX };

const EVENTS = ['pointerdown', 'touchend', 'keydown', 'click'];
let started = false, saveKey = null, level = 0.8;   /* 원본 volume() 은 읽기용이 없어서(인자 없이 부르면 1 로 바뀜) 여기서 기억 */

function save() {
  if (!saveKey) return;
  try { localStorage.setItem(saveKey, JSON.stringify({ volume: level, muted: SFX.muted() })); } catch (e) { /* 저장 못 해도 진행 */ }
}

/**
 * opts.preload: 미리 만들 소리 이름 배열(쓰는 것만)
 * opts.volume: 0~1 (저장값이 있으면 저장값 우선)
 * opts.saveKey: 음량 · 끄기를 저장할 localStorage 키(없으면 저장 안 함)
 * opts.silentSwitch: 'ignore'(기본 · 아이폰 무음 스위치가 켜져도 소리 남 = 원본 동작) | 'respect'(무음 스위치를 따름 · 다른 앱 음악과 섞임)
 */
export function startSfx({ preload = [], volume = 0.8, saveKey: key = null, silentSwitch = 'ignore' } = {}) {
  if (started) return SFX;
  started = true; saveKey = key;
  let v = volume, m = false;
  if (key) { try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (s) { v = +s.volume; m = !!s.muted; } } catch (e) { /* 무시 */ } }
  level = Number.isFinite(v) ? v : volume; SFX.volume(level); SFX.muted(m); syncBus();
  if (typeof AudioContext === 'undefined') return SFX;   /* 오디오 없는 환경(노드 · 아주 옛 브라우저) */
  const ctx = SFX.context();
  const go = () => {
    const s = navigator.audioSession;
    if (s) s.type = silentSwitch === 'respect' ? 'ambient' : 'playback';
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  };
  const listen = () => { for (const e of EVENTS) addEventListener(e, go, true); };
  const unlisten = () => { for (const e of EVENTS) removeEventListener(e, go, true); };
  listen();
  ctx.addEventListener('statechange', () => (ctx.state === 'running' ? unlisten() : listen()));
  /* 탭 숨김 동안 멈춤(원어데이 게임 관례) · 돌아오면 다시 켬. iOS 는 복귀 때 'interrupted'/'suspended' 일 수 있어 다음 터치에도 다시 풂 */
  let wasRunning = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wasRunning = ctx.state === 'running'; if (wasRunning) ctx.suspend().catch(() => {}); return; }
    if (wasRunning) ctx.resume().catch(() => {});
    if (ctx.state !== 'running') listen();
  });
  if (preload.length) SFX.preload(preload);
  return SFX;
}

/** 설정 화면용: 음량 0~1 */
export function setVolume(v) { level = Math.max(0, Math.min(1, +v || 0)); SFX.volume(level); syncBus(); save(); return level; }
/** 지금 음량 */
export const getVolume = () => level;
/** 설정 화면용: 끄기/켜기 */
export function setMuted(on) { SFX.muted(!!on); syncBus(); save(); return SFX.muted(); }
/** 지금 소리가 날 수 있는가(잠금 풀림) */
export const isUnlocked = () => typeof AudioContext !== 'undefined' && SFX.context().state === 'running';

/* ================= 배경음 · 녹음 소리 (0.8.1 · 스위치맨 소리 3판) =================
   plinkfx 원본(core)은 합성 소리만 내고 울리는 중 크기를 못 바꿈 → 여기서 파일(m4a · wav) 소리를 따로 냄.
   길: 소리 → [배경음 갈래 → 잠깐 줄이기(duck)] 또는 [녹음 소리 갈래] → 전체(음량 · 끄기 = setVolume · setMuted 와 같은 값) → 안전 리미터 → 스피커
     await loadSound('assets/sound/bgm.m4a');
     music('assets/sound/bgm.m4a', { volume: 0.5, loopStart: 2.7, loopEnd: 79.1, fade: 1 });
     duck(-6, { attack: 0.02, hold: 0.1, release: 0.4 });       배경음만 잠깐 줄임
     const h = playBuffer('assets/sound/door.m4a', { volume: 0.4, pan: -0.3 }); h.gain(0.1, 0.5); h.stop(0.2);
   반복은 <audio loop> 가 아니라 디코드한 버퍼 반복(AAC 앞 빈칸 때문에 이음매에서 '툭' 나는 것 막음) */
const bufs = new Map(), wait = new Map();
let out = null, lim = null, post = null, limDb = -3, musicBus = null, duckNode = null, sfxBus = null, cur = null, duckEnd = 0, duckDepth = 1;
function syncBus() { if (out) out.gain.value = SFX.muted() ? 0 : level; }
function buses() {
  if (out || typeof AudioContext === 'undefined') return !!out;
  const c = SFX.context();
  out = c.createGain();
  const k = lim = c.createDynamicsCompressor();
  k.threshold.value = limDb; k.knee.value = 3; k.ratio.value = 20; k.release.value = 0.1;
  post = c.createGain(); post.gain.value = unMakeup(limDb);
  out.connect(k).connect(post).connect(c.destination);
  musicBus = c.createGain(); duckNode = c.createGain(); sfxBus = c.createGain();
  musicBus.connect(duckNode).connect(out); sfxBus.connect(out);
  syncBus();
  return true;
}
/** 소리 파일을 받아 디코드(한 번만 · 같은 주소면 같은 약속을 돌려줌) */
export function loadSound(url) {
  if (bufs.has(url)) return Promise.resolve(bufs.get(url));
  if (wait.has(url)) return wait.get(url);
  if (typeof AudioContext === 'undefined') return Promise.resolve(null);
  const p = fetch(url).then((r) => { if (!r.ok) throw new Error('소리 파일 없음: ' + url); return r.arrayBuffer(); })
    .then((a) => SFX.context().decodeAudioData(a)).then((b) => { bufs.set(url, b); wait.delete(url); return b; })
    .catch((e) => { wait.delete(url); console.warn(e.message || e); return null; });
  wait.set(url, p);
  return p;
}
/**
 * 파일 소리 갈래의 안전 리미터 문턱(dBFS · 기본 -3). 합성(plinkfx) 갈래와 따로 막히므로 둘이 겹치면 합이 문턱을 넘을 수 있음
 * → 배경음 · 환경음이 작게 깔리는 게임은 -12 처럼 낮춰 합을 막음
 */
export function fileLimit(db) { limDb = Math.min(0, +db || 0); if (lim) { lim.threshold.value = limDb; post.gain.value = unMakeup(limDb); } }
/* 웹 오디오 압축기는 '자동 보충 이득'((1 / 0dB 입력 때 이득)^0.6)을 더해 작은 소리까지 키움 → 되돌려 파일 소리가 설계 크기 그대로 나게(문턱 -3 = -1.7dB · -12 = -6.8dB) */
function unMakeup(t) { const full = t - t / 20; return Math.pow(10, (0.6 * full) / 20); }
/** 받아 둔 소리인가 */
export const hasSound = (url) => bufs.has(url);
/**
 * 녹음 소리 한 번(또는 반복). 아직 안 받았거나 잠금 전이면 null.
 * o: volume · pan · delay(초) · rate · loop · loopStart · loopEnd · offset(시작 위치 초) · dur(길이 초) · fadeIn(초) · bus('sfx' | 'music')
 * 돌려줌: { gain(v, 초), stop(페이드 초), rate(r), node }
 */
export function playBuffer(url, o = {}) {
  const b = typeof url === 'string' ? bufs.get(url) : url;
  if (!b || !buses()) return null;
  const c = SFX.context();
  if (c.state !== 'running') return null;
  const at = c.currentTime + Math.max(0, o.delay || 0);
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = b; src.loop = !!o.loop; src.playbackRate.value = o.rate ?? 1;
  if (o.loop) { if (o.loopStart != null) src.loopStart = o.loopStart; if (o.loopEnd != null) src.loopEnd = o.loopEnd; }
  const v = o.volume ?? 1;
  if (o.fadeIn) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + o.fadeIn); } else g.gain.value = v;
  let n = src.connect(g);
  if (o.pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); n = n.connect(p); }
  n.connect(o.bus === 'music' ? musicBus : sfxBus);
  if (o.dur != null && !o.loop) src.start(at, o.offset || 0, o.dur); else src.start(at, o.offset || 0);
  let done = false;
  const h = {
    node: src,
    gain(x, sec = 0.05) { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(Math.max(0, x), t + Math.max(0.005, sec)); },
    stop(f = 0.02) { if (done) return; done = true; const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + Math.max(0.005, f)); try { src.stop(t + f + 0.02); } catch (e) { /* 이미 멈춤 */ } },
    rate(r) { src.playbackRate.setTargetAtTime(r, c.currentTime, 0.02); },
  };
  src.onended = () => { done = true; };
  return h;
}
/** 배경음: 앞 곡은 fade 초에 걸쳐 내리고 새 곡을 올림. 같은 주소가 이미 울리면 크기만 바꿈. 돌려줌: 손잡이(playBuffer 와 같음) */
export function music(url, o = {}) {
  const fade = o.fade ?? 1;
  if (cur && cur.url === url && !o.restart) { cur.h.gain(o.volume ?? 1, fade); return cur.h; }
  stopMusic(fade);
  const h = playBuffer(url, { loop: o.loop ?? true, loopStart: o.loopStart, loopEnd: o.loopEnd, volume: o.volume ?? 1, fadeIn: fade, offset: o.offset, bus: 'music' });
  cur = h ? { url, h } : null;
  return h;
}
/** 배경음 멈춤 */
export function stopMusic(fade = 0.5) { if (cur) { cur.h.stop(fade); cur = null; } }
/** 지금 배경음 주소(없으면 null) */
export const musicNow = () => (cur ? cur.url : null);
/** 배경음 갈래 전체 크기(판 안 · 결과 화면 사이 옮길 때) */
export function musicLevel(v, sec = 0.5) {
  if (!buses()) return;
  const c = SFX.context(), t = c.currentTime;
  musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(musicBus.gain.value, t); musicBus.gain.linearRampToValueAtTime(Math.max(0, v), t + Math.max(0.005, sec));
}
/**
 * 배경음만 잠깐 줄이기(조작음 · 중요한 소리가 들리게). 겹치면 더 깊은 쪽 · 더 늦게 끝나는 쪽을 따름.
 * db: 음수(-6 = 반쯤) · attack · hold · release: 초
 */
export function duck(db, { attack = 0.02, hold = 0, release = 0.3 } = {}) {
  if (!buses()) return;
  const c = SFX.context(), t = c.currentTime;
  const depth = Math.pow(10, Math.min(0, db) / 20), end = t + attack + hold;
  const deeper = t < duckEnd ? Math.min(duckDepth, depth) : depth;
  duckDepth = deeper; duckEnd = Math.max(t < duckEnd ? duckEnd : 0, end);
  const p = duckNode.gain;
  p.cancelScheduledValues(t); p.setValueAtTime(p.value, t);
  p.setTargetAtTime(deeper, t, Math.max(0.002, attack / 3));
  p.setTargetAtTime(1, duckEnd, Math.max(0.01, release / 3));
}
