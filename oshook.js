/* 원스토어 안 게임 화면 손잡이 (2026-11-24 운영) — 빌드(tools/build.mjs)가 게임 html <head> 맨 앞에 그대로 심음 · 게임 코드는 고치지 않음
   켜지는 때: 이 화면을 감싼 같은 주소 페이지가 원스토어 SDK 를 초기화했을 때만(window.parent.OAD_HOST === 'onestore') — 원어데이 앱 · 단독 링크 · 개발 서버에서는 아무것도 안 함
   하는 일 (부모 onestore.js 가 __oadOS 로 부름)
   · pause(): 게임 루프(requestAnimationFrame) 멈춤 · 소리(AudioContext · audio/video) 멈춤 · 화면이 숨은 것처럼 알림(visibilitychange — Phaser 등 게임의 자체 정지 · 저장도 같이 돎)
   · resume(): 되돌림 · mute(on): 무음 모드 · save(): 0.5초 안 동기 저장 기회 — 'oad:save' 이벤트 + 숨김 · pagehide 알림 (게임은 대부분 바뀔 때마다 localStorage 에 바로 씀)
   · 저장 공간은 손대지 않음 (원스토어 WebView 의 이 기기 저장 · 계정 기준 저장은 서버: 원스토어 playerId → 골드 · 소장 · 소장 게임 클라우드 저장) */
(function () {
  var P = null; try { if (window.parent !== window && window.parent.OAD_HOST === 'onestore') P = window.parent; } catch (e) { P = null; }
  if (!P || window.__oadOS) return;
  var paused = false, muted = false, held = [], ctxs = [], media = [];
  var raf = window.requestAnimationFrame && window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame && window.cancelAnimationFrame.bind(window);
  if (raf) {
    window.requestAnimationFrame = function (cb) { if (!paused) return raf(cb); held.push(cb); return -held.length; };
    window.cancelAnimationFrame = function (id) { if (id < 0) { held[-id - 1] = null; return; } return caf(id); };
  }
  ['AudioContext', 'webkitAudioContext'].forEach(function (n) {
    var A = window[n]; if (!A || A.__os) return;
    var W = class extends A {
      constructor(o) { super(o); ctxs.push(this); if (paused || muted) { try { this.suspend(); } catch (e) { /* */ } } }   /* 12-15: 무음 · 멈춤 중에 새로 만든 엔진도 멈춤 (자동 재생이 허용된 웹뷰는 '켜짐'으로 태어남) */
      resume() { if (paused || muted) return Promise.resolve(); return super.resume(); }
    };
    W.__os = 1; window[n] = W;
  });
  var play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (media.indexOf(this) < 0) media.push(this); if (paused || muted) { this.__osWant = true; return Promise.resolve(); } return play.apply(this, arguments); };
  var hid = false;
  /* 12-15: 보임으로 되돌릴 때 흉내 값을 지움 — 예전에는 한 번 멈춤 · 재개(또는 save)를 거치면 document.hidden 이 영영 '보임'으로 덮여,
     원스토어가 멈춤을 안 보낸 숨김(화면 끔 등)에서 게임 스스로의 소리 정지 · 재개(Phaser: 보임 때 엔진 끊었다 켬)가 돌지 않았음 */
  function vis(h) {
    hid = h;
    try { Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return hid; } }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return hid ? 'hidden' : 'visible'; } }); } catch (e) { /* */ }
    try { document.dispatchEvent(new Event('visibilitychange')); } catch (e) { /* */ }
    try { window.dispatchEvent(new Event(h ? 'blur' : 'focus')); } catch (e) { /* */ }
    if (!h) { try { delete document.hidden; delete document.visibilityState; } catch (e) { /* */ } }
  }
  /* 소리 되살리기 손잡이(sndguard.js — 빌드가 이 손잡이 앞에 심음)로 켜진 엔진까지 끊었다 다시 켬 · 없으면 예전 방식 */
  function revive(why) {
    var G = window.__oadSnd; if (G && G.kick) { G.kick(why, true); return; }
    ctxs.forEach(function (c) { try { var R = Object.getPrototypeOf(Object.getPrototypeOf(c)).resume; if (c.state === 'running') c.suspend().then(function () { setTimeout(function () { if (!paused && !muted) R.call(c); }, 150); }); else if (c.state !== 'closed') R.call(c); } catch (e) { /* */ } });
    media.forEach(function (m) { try { if (!m.paused) { m.pause(); setTimeout(function () { if (!paused && !muted) play.call(m).catch(function () {}); }, 150); } } catch (e) { /* */ } });
  }
  function hush() {
    ctxs.forEach(function (c) { try { if (c.state === 'running') c.suspend(); } catch (e) { /* */ } });
    media.forEach(function (m) { try { if (!m.paused) { m.__osWant = true; m.pause(); } } catch (e) { /* */ } });
  }
  function wake() {
    if (paused || muted) return;
    ctxs.forEach(function (c) { try { if (c.state === 'suspended') Object.getPrototypeOf(Object.getPrototypeOf(c)).resume.call(c); } catch (e) { /* */ } });
    media.forEach(function (m) { try { if (m.__osWant) { m.__osWant = false; play.call(m).catch(function () {}); } } catch (e) { /* */ } });
  }
  window.__oadOS = {
    pause: function () { if (paused) return; paused = true; hush(); vis(true); },
    /* 재개 · 무음 풀림 뒤에도 소리 길을 새로 엶 (12-15: 예전에는 멈춘 엔진만 켜서, 다른 앱에 소리를 뺏겼다 온 '켜짐인데 무음'은 광고 뒤에만 고쳐졌음) */
    resume: function () { if (!paused) return; paused = false; vis(false); var h = held; held = []; h.forEach(function (cb) { if (cb) raf(cb); }); wake(); setTimeout(function () { if (!paused && !muted) revive('os_resume'); }, 450); },
    mute: function (on) { var was = muted; muted = !!on; if (muted) hush(); else { wake(); if (was) setTimeout(function () { if (!paused && !muted) revive('os_unmute'); }, 300); } if (was !== muted) { try { if (P.__oadSndNote) P.__oadSndNote(muted ? 'os_mute' : 'os_unmute', ctxs.length); } catch (e) { /* */ } } },
    /* 광고 뒤 소리 되살리기 (대표 11-28 룬다이스 「보상광고 보고 오면 소리가 안 나요」): 원스토어 광고가 소리를 가져갔다 돌려주면 안드로이드 웹뷰는
       소리 엔진이 '켜짐'인데도 무음으로 남음 → 켜진 엔진을 직접 끊었다 다시 켜야 소리를 되찾음 · 게임 안 방식(Phaser · 직접 만든 소리)과 상관없이 */
    kick: function () { if (paused || muted) return; revive('shell'); },
    save: function () {
      try { window.dispatchEvent(new Event('oad:save')); } catch (e) { /* */ }
      if (!hid) { vis(true); vis(false); }
      try { window.dispatchEvent(new Event('pagehide')); } catch (e) { /* */ }
    },
    state: function () { return { paused: paused, muted: muted, ctx: ctxs.map(function (c) { return c.state; }), media: media.filter(function (m) { return !m.paused; }).length, held: held.length }; },
  };
  try { if (P.OAD_OS_MUTE) window.__oadOS.mute(true); } catch (e) { /* */ }
})();
