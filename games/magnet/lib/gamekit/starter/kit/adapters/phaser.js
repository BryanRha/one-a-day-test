/* gamekit starter · Phaser 3 어댑터 — kit(화면 흐름 · UI · 저장 · BM · 봇)은 그대로, 게임 화면만 Phaser 가 그림
   쓰는 법(예: starter/example/phaser.html):
     import { phaserGame } from '<kit>/adapters/phaser.js';
     class Play extends Phaser.Scene {
       create(data) { this.kit = data.kit; this.run = data.run; ... 판 상태를 여기서 전부 새로 만듦(씬 재사용 함정 — 원어데이 규칙) }
       update(time, delta) { const K = this.kit; if (!K || K.mode !== 'play' || K.paused || K.hold || !this.run || this.run.ended) return;
                             const dt = delta / 1000 * K.speed; ...  끝나면 K.end({ score }) }
       revive() {}  result(stats) { return { score, stars, xp } }  bot = { actions, act, read, hint, snapshot }
     }
     createGame({ ..., loop: 'external', game: phaserGame(Phaser, { scene: Play, background: '#101318' }) });
   - Phaser 캔버스는 kit 무대(#gk-stage) 안 맨 아래에 들어가고, kit UI(DOM)가 그 위에 얹힘(누르기는 플레이 화면에서 Phaser 로 통과)
   - 새 판마다 scene.restart({ kit, run }) → create() 가 다시 불려 상태가 깨끗해짐 · 봇이 여러 판 연속으로 초기화를 검사
   - 논리 크기: 가로 kit.view.W(390) · 세로 kit.view.H(화면 비율) — FIT 배율은 kit 무대 크기를 따름 */
export function phaserGame(Phaser, { scene: SceneClass, key = 'play', background = '#000000', pixelArt = false, config = {} } = {}) {
  let K = null, game = null, startSnap = null, drawsNow = 0, drawsLast = 0;
  const S = () => game.scene.getScene(key);
  const G = {
    async init(kit) {
      K = kit;
      K.canvas.style.display = 'none';   /* kit 기본 캔버스는 안 씀 */
      const holder = document.createElement('div');
      holder.style.cssText = 'position:absolute;inset:0;z-index:0';
      K.stage.prepend(holder);
      game = new Phaser.Game({
        type: Phaser.AUTO, parent: holder, backgroundColor: background, pixelArt, banner: false, scene: [],
        width: K.view.W, height: Math.round(K.view.H),
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        ...config,
      });
      await new Promise((res) => { const w = () => (game.isBooted ? res() : setTimeout(w, 20)); w(); });
      game.scene.add(key, SceneClass, true, { kit: K, run: null });   /* run 없이 = 대기 화면(타이틀 뒤 배경) */
      await new Promise((res) => { const w = () => (S() && S().sys.settings.status >= 5 ? res() : setTimeout(w, 20)); w(); });
      /* 성능 표시용 draw call 세기(WebGL 일 때만 · 프레임마다) */
      const gl = game.renderer && game.renderer.gl;
      if (gl) for (const m of ['drawArrays', 'drawElements']) { const f = gl[m].bind(gl); gl[m] = (...a) => { drawsNow++; return f(...a); }; }
      game.events.on('prerender', () => { drawsNow = 0; });
      game.events.on('postrender', () => { drawsLast = drawsNow; });
    },
    /* 성능 표시(K.perf): WebGL draw call · 씬의 표시 물체 수 — 씬에 perf() 가 있으면 그 값을 더함 */
    perf() { const s = S(); const own = s && s.perf ? s.perf() : {}; return { draws: game.renderer && game.renderer.gl ? drawsLast : undefined, sprites: s ? s.children.length : 0, ...own }; },
    /* restart 는 다음 프레임에 일어남 → 새 create() 가 끝나는 순간(첫 update 전)에 '시작 상태'를 찍어 두고 그때 약속을 풂
       (봇의 초기화 비교는 이 사진으로 — 기다리는 사이 흐른 한두 프레임이 섞이지 않게) */
    start(run) {
      startSnap = null;
      return new Promise((res) => {
        const s0 = S();
        s0.sys.events.once('create', (s) => { startSnap = s.bot && s.bot.snapshot ? s.bot.snapshot() : null; res(); });
        s0.scene.restart({ kit: K, run });
      });
    },
    revive(run) { const s = S(); if (s.revive) s.revive(run); },
    result(stats, run) { const s = S(); return s.result ? s.result(stats, run) : { score: stats.score || 0, stars: 0, xp: 0 }; },
    stats() { const s = S(); return s.stats ? s.stats() : { score: 0 }; },
    get hud() { return SceneClass.hud || { left: [{ id: 'score', icon: 'star', value: 0, big: true }] }; },
    bot: {
      actions: () => { const s = S(); return s.bot ? s.bot.actions() : []; },
      act: (a) => { const s = S(); if (s.bot) s.bot.act(a); },
      read: () => { const s = S(); return s.bot ? s.bot.read() : { progress: 0 }; },
      hint: () => { const s = S(); return s.bot && s.bot.hint ? s.bot.hint() : null; },
      snapshot: () => { if (startSnap) { const v = startSnap; startSnap = null; return v; } const s = S(); return s.bot && s.bot.snapshot ? s.bot.snapshot() : null; },
    },
    get phaser() { return game; },
  };
  return G;
}
