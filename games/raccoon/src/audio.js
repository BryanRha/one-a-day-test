/* 원어데이 사운드 점검(oneaday/tools/sound_check.mjs 'diary' 방식) 연결 — 소리는 kit(feel · music)이 다룸. 고칠 필요 없음 */
const K = () => window.__gk;
export const isMuted = () => !(K() && K().feel.sfxOn);
export const musicOn = () => !!(K() && K().music && K().music.on);
export const tap = () => K() && K().feel.sfx('tap');
