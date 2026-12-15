/* 게임 소리 되살리기 손잡이 (2026-12-15 운영 · 제보: 갤럭시 S25+ 안드로이드 17 에서 룬다이스 · 블록 · 마녀 · 판타지 디펜스 소리가 중간에 끊기고 앱을 나갔다 와야 돌아옴)
   빌드(tools/build.mjs)가 게임 html(games/ · 너랑) <head> 맨 앞에 원스토어 손잡이(oshook.js)보다 먼저 심음 · 원스토어 앱 · 웹 · 단독 링크 어디서나 켜짐 · 게임 코드는 고치지 않음
   왜: 안드로이드 웹뷰는 다른 앱(알림음 · 전화 · 음악 · 음성 비서)이 소리를 가져갔다 돌려주거나 이어폰 · 블루투스가 바뀌면, 소리 엔진(AudioContext)이 '켜짐(running)'인데
       실제로는 무음이거나 시간이 멈춘 채 남음. 이때 게임에는 아무 신호도 오지 않음(화면이 가려지지 않으니 visibilitychange 도 없음) → 게임은 모름
       앱을 나갔다 오면 고쳐지는 것 = 숨김 → 보임 때 게임(Phaser 등)이 엔진을 끊었다(suspend) 다시 켜서(resume) 소리 길을 새로 엶 — 같은 일을 이 손잡이가 앱을 나가지 않고 해 줌
   하는 일: 게임이 만든 소리 엔진 · audio/video 를 기억하고, 게임이 '켜 둔' 것만(게임이 스스로 끈 것 · 원스토어가 멈춘 것은 건드리지 않음)
     · 가벼운 되살리기(켜기만): 엔진이 '멈춤(suspended)' · '끊김(interrupted)' 으로 바뀌었는데 게임은 켜 둔 때 · 그 뒤 첫 터치
     · 다시 열기(끊었다 켜기 · 0.08초): 화면이 다시 보일 때 · 창 포커스가 돌아올 때 · 소리 장치가 바뀔 때(이어폰 · 블루투스) · 엔진 시간이 멈춘 때(1.5초마다 확인) ·
       한동안(12초) 손을 안 대다 처음 누를 때(알림음 뒤 무음을 알아챈 사람이 화면을 누르는 때) · 셸이 부를 때(광고 뒤 · 원스토어 재개)
   window.__oadSnd: kick(까닭, 다시열기) · state() (시험용) · 실제로 되살린 까닭은 셸(window.parent.__oadSndNote)에 알려 운영실 기록(snd_revive)으로 남김 */
(function () {
  if (window.__oadSnd) return;
  var ctxs = [], media = [], kicking = 0, lastTouch = Date.now(), lastHard = 0, IDLE = 12000, GAP = 80, log = [];
  var noop = function () {};
  /* 원스토어 손잡이가 멈춤 · 무음 중이면 되살리지 않음 (oshook 이 나중에 직접 켬) */
  function blocked() { try { var o = window.__oadOS; if (o && o.state) { var s = o.state(); return !!(s.paused || s.muted); } } catch (e) { /* */ } return false; }
  function hidden() { try { return document.visibilityState === 'hidden'; } catch (e) { return false; } }
  function note(why, n) {
    log.push(why + ':' + n); if (log.length > 40) log.shift();
    try { var P = window.parent; if (P !== window && P.__oadSndNote) P.__oadSndNote(why, n); } catch (e) { /* 다른 주소 */ }
  }
  ['AudioContext', 'webkitAudioContext'].forEach(function (k) {
    var A = window[k]; if (!A || A.__sg) return;
    var W = class extends A {
      constructor(o) { super(o); this.__want = true; this.__t = -1; this.__stall = 0; ctxs.push(this); var c = this; try { this.addEventListener('statechange', function () { onState(c); }); } catch (e) { /* */ } }
      /* 게임이 부른 켜기 · 끄기만 '게임의 뜻'으로 기억 (이 손잡이가 되살리며 부른 것은 빼고) */
      resume() { if (!kicking) this.__want = true; return super.resume(); }
      suspend() { if (!kicking) this.__want = false; return super.suspend(); }
      close() { this.__want = false; return super.close(); }
    };
    W.__sg = 1; window[k] = W;
  });
  var M = window.HTMLMediaElement && HTMLMediaElement.prototype, mPlay = M && M.play, mPause = M && M.pause;
  if (M && !M.__sg) {
    M.play = function () { if (media.indexOf(this) < 0) media.push(this); if (!kicking) this.__sgWant = true; return mPlay.apply(this, arguments); };
    M.pause = function () { if (!kicking) this.__sgWant = false; return mPause.apply(this, arguments); };
    M.__sg = 1;
  }
  /* 켜기 · 끄기는 맨 바깥 메서드로 부름 → 원스토어 손잡이의 멈춤 검사도 그대로 거침 */
  function on(c) { kicking++; try { var p = c.resume(); if (p && p.catch) p.catch(noop); } catch (e) { /* */ } kicking--; }
  function off(c) { kicking++; var p; try { p = c.suspend(); } catch (e) { p = null; } kicking--; return p; }
  /* hard = 켜진 엔진도 끊었다 다시 켬 (소리 길을 새로 엶) · 돌려줌: 손댄 엔진 · 소리 수 */
  function kick(why, hard) {
    if (blocked() || hidden()) return 0;
    var n = 0;
    if (hard) lastHard = Date.now();
    ctxs.forEach(function (c) {
      if (!c.__want || c.state === 'closed') return;
      if (c.state !== 'running') { on(c); n++; return; }
      if (!hard) return;
      var p = off(c); n++; c.__stall = 0;
      var back = function () { setTimeout(function () { if (c.__want && c.state !== 'closed' && c.state !== 'running' && !blocked()) on(c); }, GAP); };
      if (p && p.then) p.then(back, back); else back();
    });
    media.forEach(function (m) {
      if (!m.__sgWant || m.ended) return;
      try {
        if (m.paused) { kicking++; var q = mPlay.call(m); kicking--; if (q && q.catch) q.catch(noop); n++; }
        else if (hard) { kicking++; mPause.call(m); kicking--; n++; setTimeout(function () { if (m.__sgWant && m.paused && !blocked()) { kicking++; var r = mPlay.call(m); kicking--; if (r && r.catch) r.catch(noop); } }, GAP); }
      } catch (e) { kicking = 0; }
    });
    if (n) note(why, n);
    return n;
  }
  /* 엔진이 스스로 멈춤 · 끊김으로 바뀜(다른 앱이 소리를 가져감 등) — 게임이 켜 둔 것이면 바로 켜 봄 · 안 되면 다음 터치에서 */
  function onState(c) {
    if (c.__want && (c.state === 'suspended' || c.state === 'interrupted')) setTimeout(function () { if (c.__want && c.state !== 'running' && c.state !== 'closed') kick('state', false); }, 200);
  }
  var softT = 0;
  function later(why, ms, hard) { setTimeout(function () { if (hard && Date.now() - lastHard < 2500) { kick(why, false); return; } kick(why, hard); }, ms); }
  /* 게임 자신의 되살리기(Phaser 는 보임 0.1초 뒤 끊었다 켬)가 끝난 뒤에 한 번 더 확인 */
  document.addEventListener('visibilitychange', function () { if (!hidden()) later('visible', 450, true); });
  window.addEventListener('pageshow', function (e) { if (e && e.persisted) later('pageshow', 450, true); });
  window.addEventListener('focus', function () { later('focus', 350, true); });
  try { if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', function () { later('device', 300, true); }); } catch (e) { /* */ }
  /* 터치: 한동안 손을 안 댔으면 다시 열기 · 아니면 꺼진 엔진만 켬 (자동 재생 규칙상 터치 안에서 켜야 하는 때도 있음) */
  function touch() {
    var now = Date.now(), idle = now - lastTouch >= IDLE; lastTouch = now;
    if (idle && now - lastHard >= 2500) kick('idle_touch', true);
    else if (now - softT > 300) { softT = now; kick('touch', false); }
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (k) { window.addEventListener(k, touch, { capture: true, passive: true }); });
  /* 엔진 시간이 멈춤: '켜짐'인데 1.5초씩 두 번 연속 시간이 안 감 → 소리 길이 끊긴 것 → 다시 열기 */
  setInterval(function () {
    if (hidden() || blocked()) return;
    var stuck = false;
    ctxs.forEach(function (c) {
      if (!c.__want || c.state !== 'running') { c.__t = -1; c.__stall = 0; return; }
      var t = c.currentTime;
      if (c.__t >= 0 && t - c.__t < 0.05) { if (++c.__stall >= 2) stuck = true; } else c.__stall = 0;
      c.__t = t;
    });
    if (stuck) kick('stall', true);
  }, 1500);
  window.__oadSnd = {
    kick: function (why, hard) { return kick(why || 'shell', hard !== false); },
    state: function () { return { ctx: ctxs.map(function (c) { return c.state + (c.__want ? '' : '(off)'); }), media: media.filter(function (m) { return !m.paused; }).length, log: log.slice() }; },
    /* 시험용: 마지막 터치 시각을 옛날로 돌려 '한동안 안 누름'을 흉내 */
    _idle: function () { lastTouch = 0; lastHard = 0; },
    _ctx: function () { return ctxs.slice(); },
  };
})();
