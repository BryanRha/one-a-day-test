/* One a Day 뒤로가기 연동 (오랜상회 · 수달 인양단 oad.js 와 같은 동작 · 원어데이 공통 규칙)
   · 앱이 { type: 'oad:back' } 를 보내면 → 게임이 화면별로 처리(back()) → 처리했으면 handled: true, 첫 화면이면 false (앱이 게임을 닫음)
   · iframe 안에 포커스가 있으면 폰 뒤로가기가 게임 쪽 CloseWatcher 로 오므로 그것도 같은 처리로
   · main.js 가 클래식 스크립트라 모듈 대신 window.OADBACK 으로 냄 (2026-11-29 운영 · 원어데이 등록) */
(function () {
  'use strict';
  const inOAD = (() => { try { return window.parent !== window; } catch (e) { return true; } })();
  const exitToOAD = () => { try { window.parent.postMessage({ type: 'oad:exit' }, '*'); } catch (e) { /* */ } };
  function installBack(back) {
    try { window.parent.postMessage({ type: 'oad:ready', back: true }, '*'); } catch (e) { /* */ }
    const run = () => { try { return !!back(); } catch (err) { console.warn(err); return false; } };
    window.addEventListener('message', e => {
      if (!e.data || e.data.type !== 'oad:back') return;
      const h = run();
      try { window.parent.postMessage({ type: 'oad:back-result', handled: h }, '*'); } catch (err) { /* */ }
    });
    if (inOAD && 'CloseWatcher' in window) {
      let w = null;
      const arm = () => { if (w) return; try { w = new CloseWatcher(); w.onclose = () => { w = null; if (run()) arm(); else exitToOAD(); }; } catch (e) { w = null; } };
      arm(); addEventListener('pointerdown', arm, true);
    }
  }
  window.OADBACK = { inOAD, exitToOAD, installBack };
})();
