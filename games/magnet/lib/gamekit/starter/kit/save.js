/* gamekit starter · 저장 (원어데이 저장 키 규칙)
   - 키 하나: '<게임 id>.v1' (예: stamp.v1 · ohaeng.v1) — 원어데이 catalog.js SAVES 에 이 키를 올리면 소장자 클라우드 저장이 따라온다
   - localStorage 에 JSON 한 덩어리 · 바뀌면 곧바로(0.25초 묶어서) 쓰고, 숨김 · pagehide · 원어데이 'oad:save' 때 바로 씀
   - 판 수 · 최고 · 누적 진행(xp) · 본 튜토리얼 · 설정 · 산 것 · 하루 한도 같은 공통 칸은 kit 이 씀, 게임 칸은 data.game 아래
   - 「기록 지우기」 → 기본값으로 + 원어데이에 'oad:reset'(계정 저장도 새 판으로 — 원어데이 cloud.js markReset)
   - 저장이 막힌 브라우저(사파리 사생활 보호 등)에서도 게임은 그대로 진행(메모리에만)
   - mirror(key, json): 쓸 때마다 같이 부름 — 플랫폼 층이 기기 저장(모바일 Preferences) · 스팀 클라우드에 같은 글을 둠(0.3.0) */

export const KIT_DEFAULTS = () => ({
  v: 1,
  plays: 0,            /* 시작한 판 수 */
  best: 0,             /* 최고 점수 */
  xp: 0,               /* 누적 진행(쓰는 재화 아님 — 꾸미기를 무료로 여는 기준 · 재화는 원어데이 골드 하나) */
  seen: {},            /* 본 튜토리얼 · 안내 */
  set: { sfx: 1, bgm: 1, vibe: 1, lang: '' },
  bought: {},          /* 골드로 산 것(원어데이 hello().items 와 합침 — 이 기기 즉시 반영용) */
  unlocked: {},        /* 무료 길로 연 것 */
  equip: {},           /* 칸별 쓰는 꾸미기 */
  short: 0,            /* 짧게 끝난 판 연속(응원 선물 조건) */
  help: { day: '', n: 0 },
  last: 0,             /* 마지막 저장 시각 */
  game: {},            /* 게임 칸 */
});

/** 날짜 열쇠(기기 시간대 · 하루 한도용) */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function merge(base, got) {
  if (!got || typeof got !== 'object' || Array.isArray(got)) return base;
  for (const k of Object.keys(base)) {
    if (!(k in got)) continue;
    const b = base[k], g = got[k];
    if (b && typeof b === 'object' && !Array.isArray(b) && g && typeof g === 'object' && !Array.isArray(g)) base[k] = merge(b, g);
    else if (typeof b === typeof g || b == null) base[k] = g;
  }
  for (const k of Object.keys(got)) if (!(k in base)) base[k] = got[k];   /* 모르는 칸도 버리지 않음(새 판 → 옛 판으로 내려가도 안전) */
  return base;
}

/**
 * createSave({ key: 'lantern.v1', game: { 기본값 }, migrate(data, fromV) })
 *   S.data            지금 기록(바로 고쳐도 됨) → S.save()
 *   S.save()          곧 씀(묶음) · S.flush() 지금 씀
 *   S.reset()         기본값으로 + oad:reset
 */
export function createSave({ key, game = {}, version = 1, migrate = null, mirror = null } = {}) {
  if (!key || !/^[a-z0-9_]+[.]v\d+$/i.test(key)) console.warn(`[gamekit] 저장 키 '${key}' — 원어데이 규칙은 '<게임id>.v1'`);
  const fresh = () => { const d = KIT_DEFAULTS(); d.v = version; d.game = structuredClone(game); return d; };
  let data = fresh(), ok = true, timer = 0;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      let got = JSON.parse(raw);
      if (got && got.v !== version && migrate) got = migrate(got, got.v) || got;
      data = merge(fresh(), got); data.v = version;
    }
  } catch (e) { ok = false; console.warn('[gamekit] 저장 읽기 실패 — 새 기록으로', e && e.message); }

  const S = {
    key,
    get data() { return data; },
    get ok() { return ok; },
    save() { clearTimeout(timer); timer = setTimeout(S.flush, 250); },
    flush() {
      clearTimeout(timer); timer = 0; data.last = Date.now();
      const json = JSON.stringify(data);
      try { localStorage.setItem(key, json); ok = true; } catch (e) { ok = false; }
      if (mirror) try { mirror(key, json); } catch (e) { /* 기기 · 클라우드 저장 실패해도 게임은 그대로 */ }
    },
    reset() {
      data = fresh(); S.flush();
      try { if (window.parent !== window) window.parent.postMessage({ type: 'oad:reset' }, location.origin); } catch (e) { /* 원어데이 밖 */ }
      return data;
    },
    /** 하루 한도 칸: S.daily('help') → { day, n } 오늘 것으로 맞춰 돌려줌 */
    daily(name) {
      const today = dayKey(); let d = data[name];
      if (!d || typeof d !== 'object') d = data[name] = { day: today, n: 0 };
      if (d.day !== today) { d.day = today; d.n = 0; }
      return d;
    },
  };
  const now = () => { if (timer) S.flush(); };
  addEventListener('pagehide', now);
  addEventListener('oad:save', S.flush);   /* 원어데이 원스토어 손잡이(oshook.js)가 보냄 */
  document.addEventListener('visibilitychange', () => { if (document.hidden) now(); });
  return S;
}
