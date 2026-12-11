// 효과음 / 배경음. 배경음은 처음 틀 때 받아 온다 (첫 로딩을 가볍게).
import { load, save } from './save.js?v=14ab9b486e';
/* gamekit 0.5.0 효과음(plinkfx · 코드로 만드는 소리) — 2026-12-08 고도화의 새 순간(새 적 · 전멸 · 가까이 배율 · 보스 등급 · 충격파 · 소나기)에만 씀
   게임 폴더 사본 lib/gamekit (node ~/dev/gamekit/tools/copy_to.mjs … --no-fx) · 켜고 끄기는 게임 설정(save.sfx)을 따름 */
import { startSfx, SFX as KIT } from '../lib/gamekit/sfx/plinkfx/kit.js?v=14ab9b486e';
export const KIT_SOUNDS = ['quest-new', 'unlock', 'combo-chain', 'coin-bag', 'achievement', 'victory', 'shockwave', 'warning', 'gem', 'level-up', 'boss-intro', 'highscore', 'sparkle', 'power-down', 'coin-double', 'pop'];

export const SFX = [
  'sfx_shot_star', 'sfx_shot_fire', 'sfx_shot_ice', 'sfx_shot_bolt', 'sfx_hit', 'sfx_kill_0', 'sfx_kill_1', 'sfx_kill_2',
  'sfx_coin', 'sfx_gem', 'sfx_item', 'sfx_boom_small', 'sfx_boom_big', 'sfx_warn', 'sfx_meteor', 'sfx_boss_warn', 'sfx_boss_clear',
  'sfx_shield', 'sfx_shield_break', 'sfx_dash', 'sfx_die', 'sfx_revive', 'sfx_click', 'sfx_upgrade', 'sfx_meow', 'sfx_mission',
  'sfx_record', 'sfx_result',
];
export const BGM = ['bgm_title', 'bgm_lobby', 'bgm_run', 'bgm_boss', 'bgm_elite'];

class AudioManager {
  constructor() { this.game = null; this.current = null; this.currentKey = null; this.last = {}; this.urlFor = k => `assets/audio/${k}.m4a`; }
  attach(game) { this.game = game; }
  play(key, opts = {}) {
    if (!this.game || !load().sfx) return;
    const now = performance.now();
    const gap = opts.gap ?? 45;
    if (this.last[key] && now - this.last[key] < gap) return;
    this.last[key] = now;
    try { this.game.sound.play(key, { volume: opts.volume ?? 0.7, rate: opts.rate ?? 1, detune: opts.detune ?? 0 }); } catch { /* 디코딩 실패 무시 */ }
  }
  /* gamekit 효과음: kit('combo-chain', { rate: 1.2, volume: 0.6 }) — 첫 터치 전엔 조용히 버려짐(모바일 잠금) */
  kit(name, o = {}) {
    if (!load().sfx) return;
    if (!this.kitOn) { this.kitOn = true; try { startSfx({ preload: KIT_SOUNDS, volume: 0.75 }); } catch { /* 오디오 없음 */ } }
    try { KIT.play(name, { volume: o.volume ?? 0.6, rate: o.rate ?? 1, cooldown: o.gap ?? 0.05 }); } catch { /* 소리 실패는 무시 */ }
  }
  kitStart() { if (!this.kitOn && load().sfx) { this.kitOn = true; try { startSfx({ preload: KIT_SOUNDS, volume: 0.75 }); } catch { /* */ } } }
  buzz(p) { if (!load().sfx) return; try { navigator.vibrate && navigator.vibrate(p); } catch { /* */ } }
  music(key, scene = null) {
    if (!this.game) return;
    if (this.currentKey === key && this.current) return;
    this.stopMusic();
    this.currentKey = key;
    if (!load().music) return;
    if (!this.game.cache.audio.exists(key)) {
      const sc = scene || this.game.scene.getScenes(true).slice(-1)[0];
      if (!sc) return;
      sc.load.audio(key, [this.urlFor(key)]);
      sc.load.once('complete', () => { if (this.currentKey === key && !this.current) { this.currentKey = null; this.music(key, sc); } });
      sc.load.start();
      return;
    }
    try { this.current = this.game.sound.add(key, { loop: true, volume: key === 'bgm_run' || key === 'bgm_boss' || key === 'bgm_elite' ? 0.38 : 0.45 }); this.current.play(); } catch { this.current = null; }
  }
  // 미리 받아 두기 (타이틀에서 비행·보스 곡을 조용히 받음)
  prefetch(scene, keys) {
    const need = keys.filter(k => !this.game.cache.audio.exists(k));
    if (!need.length) return;
    for (const k of need) scene.load.audio(k, [this.urlFor(k)]);
    scene.load.start();
  }
  stopMusic() { if (this.current) { this.current.stop(); this.current.destroy(); this.current = null; } }
  duck(v) { if (this.current) this.current.setVolume(v); }
  toggleSfx() { const d = load(); d.sfx = !d.sfx; save(); return d.sfx; }
  toggleMusic() {
    const d = load(); d.music = !d.music; save();
    if (!d.music) this.stopMusic(); else if (this.currentKey) { const k = this.currentKey; this.currentKey = null; this.music(k); }
    return d.music;
  }
}
export const audio = new AudioManager();
