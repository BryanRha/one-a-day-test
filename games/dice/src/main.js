import { W, BASE_H, setH } from './config.js?v=6022a83e70';
import { audio } from './audio.js?v=6022a83e70';
import { WindFX } from './fx.js?v=6022a83e70';
import { BootScene } from './scenes/Boot.js?v=6022a83e70';
import { HomeScene } from './scenes/Home.js?v=6022a83e70';
import { AltarScene } from './scenes/Altar.js?v=6022a83e70';
import { RoadScene } from './scenes/Road.js?v=6022a83e70';
import { ArcadeScene } from './scenes/Arcade.js?v=6022a83e70';
import { DeckScene } from './scenes/Deck.js?v=6022a83e70';
import { PlayScene } from './scenes/Play.js?v=6022a83e70';
import { ResultScene } from './scenes/Result.js?v=6022a83e70';
import { installBack } from './oad.js?v=6022a83e70';
import { initBM } from './bmflow.js?v=6022a83e70';

async function start() {
  try { await Promise.all(['700', '800', '900'].map(w => document.fonts.load(`${w} 48px Pretendard`))); } catch { /* 기본 폰트 */ }
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: W, height: BASE_H, backgroundColor: '#05061A',
    scale: { mode: innerHeight / innerWidth > BASE_H / W ? Phaser.Scale.EXPAND : Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { activePointers: 2 }, fps: { target: 60 },
    pipeline: { WindFX },
    scene: [BootScene, HomeScene, DeckScene, AltarScene, RoadScene, ArcadeScene, PlayScene, ResultScene],
  });
  audio.attach(game);
  // Phaser 는 화면을 다시 열 때 같은 씬 객체를 재사용 → '진행 중' 표시(busy · leaving)가 지난번 값으로 남으면 버튼이 조용히 안 먹음
  //   (2026-11-03 제단: 뽑기 연출 중 뒤로가기 · '덱으로 이동' 뒤 다시 오면 뽑기가 안 됨). 모든 씬을 create() 전에 한곳에서 초기화
  //   runId: 화면을 열 때마다 +1 — await 뒤에 돌아온 옛 화면의 처리(골드 구매 등)가 새 화면 상태를 건드리지 않게 비교용
  //   씬 객체는 게임 준비(ready) 뒤에 만들어지므로 그때 붙임
  game.events.once('ready', () => game.scene.scenes.forEach(sc => sc.sys.events.on('start', () => { sc.busy = false; sc.leaving = false; sc.runId = (sc.runId || 0) + 1; })));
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
  initBM(game);   // 원어데이 BM: hello 한 번 · 광고/확인 창 동안 멈춤
  installBack(game, { home: 'Home', roots: [] });   // One a Day 뒤로가기: 한 단계씩
}
// One a Day 앱 안(iframe)에서는 앱이 캐시를 관리하므로 자체 서비스 워커는 쓰지 않음
const embedded = window.parent !== window;
if (!embedded && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
start();
