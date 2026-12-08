/* 엔진 공통 — 동작 상태 기계 (대기 → 이동 → 공격(콤보) → 피격 → 사망 · 탈것 타기/내리기)
   상태 정의: { action | action(ctx)→이름, loop?, priority(높을수록 끊고 들어감), cancel, next, duration?, terminal?, onEnter, onExit, onUpdate, onEvent:{타입: fn} }
     cancel  : 이 상태를 '같거나 낮은 우선순위' 요청이 끊을 수 있는 구간 — 'any' | 'none' | [시작초, 끝초] | 'afterHit'(타격 이벤트 뒤부터 끝까지)
     next    : 한 번 도는 동작이 끝나면(또는 duration 이 지나면) 갈 상태 이름 | fn(ctx)
   규칙(우선순위): 요청 상태의 priority > 지금 상태 priority → 바로 끊음 / 같거나 낮으면 지금 상태가 반복(loop)이거나 cancel 구간일 때만 / terminal(사망)은 아무도 못 끊음
   요청을 못 받으면 큐에 하나 담아 두었다가 끊기 구간이 열리거나 끝날 때 받는다(콤보 입력). */

export function createStateMachine(avatar, def, ctx = {}) {
  const ST = def.states; let cur = null, name = null, t = 0, hitSeen = false, queued = null;
  const log = [];
  function actionOf(s) { return typeof s.action === 'function' ? s.action(ctx, api) : s.action; }
  function cancelOpen() {
    const s = cur; if (!s) return true;
    if (s.terminal) return false;
    if (!s.cancel && s.loop) return true;          /* cancel 을 안 적은 반복 상태(대기 · 이동)는 언제든 */
    const c = s.cancel || 'none';
    if (c === 'any') return true;
    if (c === 'none') return false;
    if (c === 'afterHit') return hitSeen;
    if (Array.isArray(c)) return t >= c[0] && t <= c[1];
    return false;
  }
  function enter(n, o = {}) {
    const s = ST[n]; if (!s) throw new Error('상태 없음: ' + n);
    if (cur && cur.onExit) cur.onExit(ctx, api, n);
    const prev = name; cur = s; name = n; t = 0; hitSeen = false; queued = null;
    const a = actionOf(s); if (a) avatar.setAction(a, { restart: true, loop: s.loop != null ? s.loop : undefined, speed: s.speed });
    if (s.onEnter) s.onEnter(ctx, api, prev, o);
    log.push([+(ctx.now || 0).toFixed(2), prev, n]); if (log.length > 200) log.shift();
  }
  function request(n, o = {}) {
    const s = ST[n]; if (!s) return false;
    if (cur && cur.terminal) return false;
    if (n === name && !o.restart && cur.loop) return true;
    const ok = !cur || o.force || (s.priority || 0) > (cur.priority || 0) || cancelOpen();
    if (ok) { enter(n, o); return true; }
    if (o.queue !== false) queued = [n, o];
    return false;
  }
  function goNext() { const nx = typeof cur.next === 'function' ? cur.next(ctx, api) : cur.next; enter(nx || def.initial); }
  avatar.on('*', (e) => {
    if (!cur) return;
    if (e.type === 'hit') hitSeen = true;
    const h = cur.onEvent && cur.onEvent[e.type]; if (h) h(ctx, api, e);
  });
  avatar.on('end', () => {
    if (!cur || cur.loop || cur.duration != null || cur.terminal) return;
    if (queued) { const [n, o] = queued; queued = null; if (ST[n]) { enter(n, o); return; } }
    goNext();
  });
  const api = {
    get state() { return name; }, get time() { return t; }, get def() { return cur; }, get queued() { return queued; }, log, ctx,
    request, force: (n, o = {}) => request(n, Object.assign({ force: true }, o)), canCancel: cancelOpen, is: (n) => name === n,
    update(dt) {
      if (!cur) enter(def.initial);
      t += dt;
      if (cur.onUpdate) cur.onUpdate(ctx, api, dt);
      if (queued && cancelOpen() && !(cur.loop && !cur.cancel)) { const [n, o] = queued; queued = null; enter(n, o); return; }
      if (cur.duration != null && t >= cur.duration && !cur.terminal) { if (queued) { const [n, o] = queued; queued = null; enter(n, o); return; } goNext(); }
    },
    start(n) { enter(n || def.initial); return api; },
  };
  return api;
}

/* 전투 기본 상태 묶음(도깨비 데이터 근거) — 게임이 복사해서 고쳐 쓴다
   - 공격: 원작 기본 공격 그래프(base_attack*.graph)가 콤보 수(SwitchOnActorComboCount)로 동작 1/2(atka/atkb)를 번갈아 고르고 0.5초 재생(PlayAutoDirectionAnimation 0.5 · 속도 1.0) → 우리도 번갈아
   - 서기(std): 원작 std 클립(0.233초)에 'StdToIdleMotion' 이벤트 → 전투 대기에서 일반 대기로 돌아가는 전환 동작
   - 피격: 원작 PC 클립 896개에 피격 · 쓰러짐 클립이 없음(조사) → 피격은 동작 대신 번쩍임 + 밀림(지속 hitTime)
   - 사망: PC 사망 클립 없음 → 프롤로그 '쓰러짐'(avatar_prologue_fall · 한 방향 그림 + 반전). 의상 몸 120벌은 이 클립을 '꺼 둠'(길이 0 · 켜짐 0 — 프롤로그는 기본 몸만 씀) → 그때는 122벌 모두 가진 '앉기'(avatar_00_sit)
   - 탈것: petconfig PetRideSummonDelaySeconds = 1 → 타기 1초 · PetRideUnSummonDelaySeconds = 3 → 내린 뒤 3초 다시 못 탐 · 탈것 위에서는 원작도 공격 클립이 없음 → 공격 요청이 오면 먼저 내림 */
export function combatStates(o = {}) {
  const hitTime = o.hitTime ?? 0.25, stanceTime = o.stanceTime ?? 2.0, mountTime = o.mountTime ?? 1.0;
  return {
    initial: 'idle',
    states: {
      idle: { action: 'idle', loop: true, priority: 0 },
      stance: { action: 'atk_idle', loop: true, priority: 0, onUpdate: (c, sm) => { if (sm.time > stanceTime) sm.request('std'); } },
      std: { action: 'std', priority: 0, cancel: 'any', next: 'idle', onEvent: { toIdle: (c, sm) => sm.request('idle') } },
      move: { action: 'walk', loop: true, priority: 1 },
      attack: { action: (c) => ((c.combo = (c.combo || 0) + 1) % 2 ? 'atka' : 'atkb'), priority: 2, cancel: 'afterHit', next: 'stance' },
      hit: { action: 'atk_idle', loop: true, cancel: 'none', priority: 3, duration: hitTime, next: 'stance', onEnter: (c) => { c.avatar.flash = 0.12; } },
      dead: { action: (c) => (c.avatar.valid('fall') ? 'fall' : 'sit'), priority: 9, terminal: true },
      mount: { action: 'idle', loop: true, cancel: 'none', priority: 2, duration: mountTime, next: 'ride_idle', onEnter: (c) => { c.mounting = true; }, onExit: (c) => { c.mounting = false; } },
      ride_idle: { action: 'ride_idle', loop: true, priority: 0 },
      ride_move: { action: 'ride_walk', loop: true, priority: 1 },
      dismount: { action: 'idle', loop: true, cancel: 'none', priority: 2, duration: 0.15, next: 'stance', onEnter: (c) => { c.unSummonUntil = (c.now || 0) + 3; } },
    },
  };
}
