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
  level = Number.isFinite(v) ? v : volume; SFX.volume(level); SFX.muted(m);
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
export function setVolume(v) { level = Math.max(0, Math.min(1, +v || 0)); SFX.volume(level); save(); return level; }
/** 지금 음량 */
export const getVolume = () => level;
/** 설정 화면용: 끄기/켜기 */
export function setMuted(on) { SFX.muted(!!on); save(); return SFX.muted(); }
/** 지금 소리가 날 수 있는가(잠금 풀림) */
export const isUnlocked = () => typeof AudioContext !== 'undefined' && SFX.context().state === 'running';
