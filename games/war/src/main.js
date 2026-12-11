import { W, BASE_H, setH } from './config.js?v=6ad6d0bc53';
import { audio } from './audio.js?v=6ad6d0bc53';
import { BootScene } from './scenes/Boot.js?v=6ad6d0bc53';
import { HomeScene } from './scenes/Home.js?v=6ad6d0bc53';
import { BriefScene } from './scenes/Brief.js?v=6ad6d0bc53';
import { PlayScene } from './scenes/Play.js?v=6ad6d0bc53';
import { ResultScene } from './scenes/Result.js?v=6ad6d0bc53';
import { StoryScene } from './scenes/Story.js?v=6ad6d0bc53';
import { EditorScene } from './scenes/Editor.js?v=6ad6d0bc53';
import { installBack } from './oad.js?v=6ad6d0bc53';
import { bm } from './oad_bm.js?v=6ad6d0bc53';

async function start() {
  try { await Promise.all(['700', '800', '900'].map(w => document.fonts.load(`${w} 48px Pretendard`))); } catch { /* 기본 폰트 */ }
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: W, height: BASE_H, backgroundColor: '#1E2010',
    scale: { mode: innerHeight / innerWidth > BASE_H / W ? Phaser.Scale.EXPAND : Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { activePointers: 2 }, fps: { target: 60 },
    scene: [BootScene, HomeScene, BriefScene, PlayScene, ResultScene, EditorScene, StoryScene],
  });
  // 안전망: 한 프레임에서 오류가 나도 게임 전체가 멈추지 않게 (requestAnimationFrame 이 끊기지 않도록)
  const step = game.step; let errN = 0;
  game.step = function (t, d) { try { step.call(this, t, d); } catch (err) { if (errN++ < 5) console.warn('프레임 오류', err); } };
  audio.attach(game);
  setH(game.scale.height);
  game.scale.on('resize', gs => setH(gs.height));
  // 화면이 넓어지면(폴더블 펼침 · 가로 회전) EXPAND 가 가로로 늘어나 화면이 왼쪽으로 쏠림
  //   → 넓을 땐 지금까지의 세로 길이 그대로 FIT(가운데 정렬), 다시 길어지면 EXPAND
  //   EXPAND 로 돌아갈 땐 화면 상자 비율 고정을 풀어야 함 — 안 풀면 가로→좁고 긴 창(폰 세로 회전)에서 위아래 띠 + 세로 찌그러짐
  let tallH = game.scale.height;
  const fitMode = () => { const sm = game.scale, tall = innerHeight / innerWidth > BASE_H / W;
    if (tall) { if (sm.scaleMode !== Phaser.Scale.EXPAND) { sm.scaleMode = Phaser.Scale.EXPAND; sm.displaySize.setAspectMode(0 /* Size.NONE: 부팅 때 EXPAND 와 같게 비율 고정 없음 (EXPAND 값 6 은 Size 가 몰라 9:16 상자가 그대로 남음) */); sm.setGameSize(W, BASE_H); } }
    else if (sm.scaleMode !== Phaser.Scale.FIT || sm.width !== W) { sm.scaleMode = Phaser.Scale.FIT; sm.displaySize.setAspectMode(Phaser.Scale.FIT); sm.setGameSize(W, tallH); }
    sm.refresh(); if (sm.scaleMode === Phaser.Scale.EXPAND) tallH = sm.height; };
  const refresh = () => [60, 250, 600].forEach(ms => setTimeout(fitMode, ms));
  addEventListener('resize', refresh); addEventListener('orientationchange', refresh);
  window.__game = game;
  installBack(game, { home: 'Home', roots: [] });   // One a Day 뒤로가기: 한 단계씩
  // 광고 · 결제 확인 창 동안 배경음 멈춤 (턴제라 게임은 멈출 필요 없음)
  bm.onPause = on => { const c = audio.current; if (!c) return; try { if (on) c.pause(); else if (!document.hidden) c.play().catch(() => {}); } catch { /* */ } };
}
const embedded = window.parent !== window;
if (!embedded && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
start();
