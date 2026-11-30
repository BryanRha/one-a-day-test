/* 플립사이드 규칙 · 판 만들기 · 해결기 — 화면과 봇 · 생성기가 같은 이 파일을 쓴다(그림 = 판정)
   줄 = 배열(안쪽 → 끝). 끝(배열 마지막)이 엄지 쪽 · 집을 수 있는 타일.
   타일 = { id, f: 면(0~9), h: 가려짐 }. 짝 = f ^ 1 (해0↔달1 · 불2↔물3 · 꽃4↔눈5 · 새6↔물고기7 · 새싹8↔낙엽9)
   한 줄이 같은 면 H 장(= 줄 높이)으로 차고 모두 보이면 닫혀 사라진다 → 같은 가로줄의 가장 가까운 양옆 줄 '?' 공개
   (1막 호수 2026-11-30) 얼음 수면 = flips(판의 뒤집기 횟수 · flipLimit) · 물안개 fog 1 = '?' 에 집안 색만 비침(화면 · 보기)
                         비치지 않는 짐 = 타일 글 끝 'o'(예 '3o' · '?3o') — 뒤집을 수 없음 */
(function (root) {
  'use strict';

  /* ---------- 난수 (씨앗 고정) ---------- */
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- 배치: 줄 6개 이하면 한 가로줄, 그 위는 두 가로줄 ---------- */
  function perRow(n) { return n <= 6 ? n : Math.ceil(n / 2); }
  function rowOf(n, c) { return Math.floor(c / perRow(n)); }

  /* ---------- 판 만들기 ----------
     L = { pairs, H, filled, empty, hid(줄마다 안쪽부터 가릴 장수), flips(한정 · 0 = 무제한), seed } */
  function deal(L) {
    if (L.board) {
      /* 손으로 짠 판: board = [[면...], ...] (빈 줄은 []) · hid 는 줄마다 같은 깊이 */
      let id = 0;
      const cols = L.board.map(src => src.map((f, i) => ({ id: id++, f, h: i < Math.min(L.hid || 0, src.length - 1) })));
      return { cols, H: L.H, closed: 0, total: L.pairs * 2, moves: 0, flips: 0, flipLimit: L.flips || 0, nextId: id };
    }
    const r = rng(L.seed * 7919 + 17);
    const K = L.pairs * 2, H = L.H, n = L.filled + L.empty;
    for (let tries = 0; tries < 500; tries++) {
      /* 짝마다 2H 장. skew 면 한쪽 면이 더 많게(H±d) → 뒤집기가 꼭 필요해짐('어느 면으로 쓸까') */
      const faces = [];
      let anySkew = false;
      for (let p = 0; p < L.pairs; p++) {
        let d = L.skew ? Math.round((r() * 2 - 1) * L.skew) : 0;
        if (d) anySkew = true;
        if (L.skew && p === L.pairs - 1 && !anySkew) d = r() < 0.5 ? 1 : -1;
        for (let i = 0; i < H + d; i++) faces.push(p * 2);
        for (let i = 0; i < H - d; i++) faces.push(p * 2 + 1);
      }
      shuffle(faces, r);
      const filled = []; for (let c = 0; c < L.filled; c++) filled.push([]);
      faces.forEach((f, i) => filled[i % L.filled].push(f));
      if (filled.some(c => c.length > H)) throw new Error('줄 높이보다 많이 담김');
      /* 처음부터 한 그림뿐인 줄 · 끝 덩어리가 줄 전체인 줄은 다시 섞음 */
      if (filled.some(c => c.every(f => f === c[0]) || (L.pairs > 1 && c.every(f => (f >> 1) === (c[0] >> 1))))) continue;
      const order = shuffle([...Array(n).keys()], r);
      const cols = []; let id = 0, fi = 0;
      for (let c = 0; c < n; c++) cols.push([]);
      const emptySet = new Set(order.slice(0, L.empty));
      for (let c = 0; c < n; c++) {
        if (emptySet.has(c)) continue;
        const src = filled[fi++];
        cols[c] = src.map((f, i) => ({ id: id++, f, h: i < Math.min(L.hid || 0, src.length - 1) }));
      }
      const s = { cols, H, closed: 0, total: K, moves: 0, flips: 0, flipLimit: L.flips || 0, nextId: id, fog: L.fog ? 1 : 0 };
      /* 비치지 않는 짐: 아무 타일 중 L.one 장(끝에 둘 때 고정점이 되게 보이는 타일 우선) */
      if (L.one) { const vis = []; cols.forEach(c => c.forEach(t => { if (!t.h) vis.push(t); })); shuffle(vis, r).slice(0, L.one).forEach(t => { t.o = 1; }); }
      return s;
    }
    throw new Error('판 만들기 실패');
  }

  /* levels.js 의 판 한 개 → 상태 */
  function fromLevel(lv) {
    let id = 0;
    const cols = lv.cols.map(str => str ? str.split(' ').map(x => { const t = { id: id++, f: +x.replace(/[?o]/g, ''), h: x[0] === '?' }; if (/o$/.test(x)) t.o = 1; return t; }) : []);
    return { cols, H: lv.H, closed: 0, total: lv.pairs * 2, moves: 0, flips: 0, flipLimit: lv.flips || 0, nextId: id, fog: lv.fog ? 1 : 0 };
  }
  /* 판 → 글(생성기) */
  function toLevelCols(s) { return s.cols.map(c => c.map(t => (t.h ? '?' : '') + t.f + (t.o ? 'o' : '')).join(' ')); }

  function clone(s) {
    const x = { cols: s.cols.map(c => c.map(t => (t.o ? { id: t.id, f: t.f, h: t.h, o: 1 } : { id: t.id, f: t.f, h: t.h }))), H: s.H, closed: s.closed, total: s.total,
      moves: s.moves, flips: s.flips, flipLimit: s.flipLimit, nextId: s.nextId, fog: s.fog };
    if (s.cap) { x.cap = s.cap; x.nBase = s.nBase; }
    return x;
  }
  /* 부표(사업 11-30 '한 칸 더' · 얼음 없는 호수 판 · 추리 판): 판 끝에 한 장짜리 빈 줄 하나 — 닫히지 않고 이웃 공개도 없음(가로줄 계산은 원래 줄 수로) */
  const capOf = (s, c) => (s.cap ? s.cap[c] : s.H);
  const rowS = (s, c) => (s.nBase != null && c >= s.nBase ? -1 - c : rowOf(s.nBase != null ? s.nBase : s.cols.length, c));
  function addBuoy(s) { const x = clone(s); const n = x.cols.length; x.nBase = s.nBase != null ? s.nBase : n; x.cap = (s.cap || Array(n).fill(s.H)).concat([1]); x.cols.push([]); return x; }

  function top(c) { return c.length ? c[c.length - 1] : null; }
  function runLen(c) {
    const t = top(c); if (!t || t.h) return 0;
    let r = 1; while (r < c.length && !c[c.length - 1 - r].h && c[c.length - 1 - r].f === t.f) r++;
    return r;
  }
  function won(s) { return s.cols.every(c => !c.length); }
  function flipsLeft(s) { return s.flipLimit ? s.flipLimit - s.flips : Infinity; }

  /* ---------- 할 수 있나 ---------- */
  /* 놓기: 다른 줄 · 자리가 있음 · 비었거나 끝 그림이 같음 */
  function canPlace(s, from, to) {
    if (from === to) return false;
    const a = s.cols[from], b = s.cols[to];
    const t = top(a); if (!t || t.h) return false;
    if (b.length >= capOf(s, to)) return false;
    if (!b.length) return true;
    const u = top(b); return !u.h && u.f === t.f;
  }
  function canFlip(s, c) { const t = top(s.cols[c]); return !!t && !t.h && !t.o && flipsLeft(s) > 0; }
  /* 거절 이유(짧게 · 화면에 띄움) */
  function whyNot(s, from, to) {
    const b = s.cols[to];
    if (b.length >= capOf(s, to)) return s.cap && capOf(s, to) === 1 ? '부표에는 한 장만 맡길 수 있어요' : '이 줄은 꽉 찼어요';
    const t = from >= 0 ? top(s.cols[from]) : null;
    if (t && t.o) return '테두리가 굵은 짐은 물에 비치지 않아요 · 그대로 놓을 곳을 찾아요';
    return '같은 그림 위나 빈 줄에만 놓을 수 있어요';
  }

  /* ---------- 수 두기 (s 를 직접 바꾸고 일어난 일을 돌려줌) ---------- */
  function revealTop(s, c, ev, step) {
    const t = top(s.cols[c]);
    if (t && t.h) { t.h = false; ev.push({ k: 'reveal', c, ids: [t.id], step, why: 'top' }); }
  }
  function settle(s, ev, step0) {
    let step = step0, changed = true;
    const n = s.cols.length;
    while (changed) {
      changed = false;
      for (let c = 0; c < n; c++) {
        const col = s.cols[c];
        if (col.length !== s.H || col.some(t => t.h || t.f !== col[0].f)) continue;
        step++;
        ev.push({ k: 'close', c, ids: col.map(t => t.id), f: col[0].f, step });
        s.cols[c] = []; s.closed++;
        /* 이웃 공개: 같은 가로줄에서 가장 가까운 안 빈 줄 양쪽 */
        const row = rowS(s, c);
        for (const d of [-1, 1]) {
          let nb = c + d;
          while (nb >= 0 && nb < n && rowS(s, nb) === row && !s.cols[nb].length) nb += d;
          if (nb < 0 || nb >= n || rowS(s, nb) !== row) continue;
          const ids = [];
          for (const t of s.cols[nb]) if (t.h) { t.h = false; ids.push(t.id); }
          if (ids.length) ev.push({ k: 'reveal', c: nb, ids, step, why: 'nb' });
        }
        changed = true;
      }
    }
    return ev;
  }
  /* m = { k:'m', from, to } | { k:'f', c } | { k:'fm', from, to }(뒤집고 바로 놓기 = 두 수) */
  function apply(s, m) {
    const ev = [];
    if (m.k === 'f' || m.k === 'fm') {
      const c = m.k === 'f' ? m.c : m.from;
      const t = top(s.cols[c]); t.f ^= 1; s.flips++; s.moves++;
      ev.push({ k: 'flip', c, id: t.id, f: t.f, step: 0 });
      settle(s, ev, 0);
      if (m.k === 'f') return ev;
      if (!s.cols[c].length) return ev; /* 뒤집자마자 닫힘 */
    }
    const from = m.from, to = m.to;
    const a = s.cols[from], b = s.cols[to];
    const cnt = Math.min(runLen(a), capOf(s, to) - b.length);
    const moved = a.splice(a.length - cnt, cnt);
    b.push(...moved); s.moves++;
    ev.push({ k: 'move', from, to, ids: moved.map(t => t.id), step: 0 });
    revealTop(s, from, ev, 0);
    settle(s, ev, 0);
    return ev;
  }

  /* ---------- 수 목록 (해결기 · 봇) ---------- */
  function moves(s, opt) {
    opt = opt || {};
    const out = [], n = s.cols.length;
    for (let i = 0; i < n; i++) {
      const a = s.cols[i], t = top(a); if (!t || t.h) continue;
      const r = runLen(a);
      for (let j = 0; j < n; j++) {
        if (!canPlace(s, i, j)) continue;
        if (!s.cols[j].length && r === a.length && !opt.all) continue; /* 줄 통째로 빈 줄에 = 의미 없음 */
        out.push({ k: 'm', from: i, to: j });
      }
      if (canFlip(s, i)) out.push({ k: 'f', c: i });
    }
    return out;
  }

  /* 막힘: 옮길 수가 하나도 없고, 어느 끝을 뒤집어도 닫히거나 옮길 곳이 생기지 않음 */
  function isStuck(s) {
    if (won(s)) return false;
    const n = s.cols.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (canPlace(s, i, j)) return false;
    if (flipsLeft(s) <= 0) return true;
    for (let i = 0; i < n; i++) {
      if (!canFlip(s, i)) continue;
      const x = clone(s); const ev = apply(x, { k: 'f', c: i });
      if (ev.some(e => e.k === 'close')) return false;
      for (let j = 0; j < n; j++) if (canPlace(x, i, j)) return false;
    }
    return true;
  }

  /* ---------- 판세 점수 ---------- */
  function key(s) {
    let k = '';
    for (const c of s.cols) { for (const t of c) k += (t.h ? '?' : '') + t.f + (t.o ? 'o' : '') + ','; k += '|'; }
    return k + (s.flipLimit ? '#' + s.flips : '') + (s.cap ? '#b' : '');
  }
  function evalState(s) {
    let v = s.closed * 200;
    const K = s.total, cnt = new Array(10).fill(0);
    for (const c of s.cols) {
      if (!c.length) { v += 14; continue; }
      const r = runLen(c);
      v += r * r * 3;
      /* 안쪽부터 같은 그림이 이어진 정도(바닥이 고른 줄은 잘 닫힘) */
      let b = 1; while (b < c.length && !c[b].h && !c[0].h && c[b].f === c[0].f) b++;
      if (!c[0].h && b === c.length) v += b * 4;
      for (let x = 1; x < c.length; x++) if (!c[x].h && !c[x - 1].h && c[x].f !== c[x - 1].f) v -= 3;
      for (const t of c) { if (!t.h) cnt[t.f]++; else v -= 1.5; }
    }
    if (s.flipLimit) v += (s.flipLimit - s.flips) * 4;
    return v;
  }

  /* ---------- 해결기: 가려진 것까지 알고 빔 탐색 → 가장 짧은 풀이 근사 ----------
     돌려줌: { path: [수...] } 또는 null(이 폭으로 못 찾음) */
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  function solve(s0, width, maxDepth, opt) {
    width = width || 400; maxDepth = maxDepth || 220;
    const t0 = opt && opt.ms ? now() : 0;
    if (won(s0)) return { path: [] };
    /* 노드는 부모 고리만 들고 있음(풀이를 통째로 복사하지 않아 메모리 작게) */
    const back = n => { const p = []; for (let x = n; x.m; x = x.up) p.push(x.m); return p.reverse(); };
    let beam = [{ s: s0, up: null, m: null }];
    const seen = new Set([key(s0)]);
    for (let d = 0; d < maxDepth && beam.length; d++) {
      if (t0 && now() - t0 > opt.ms) return opt.timeout ? { timeout: true } : null;
      const next = [];
      for (const node of beam) {
        for (const m of moves(node.s)) {
          const x = clone(node.s); apply(x, m);
          const k = key(x); if (seen.has(k)) continue; seen.add(k);
          const nn = { s: x, up: node, m, v: evalState(x) };
          if (won(x)) return { path: back(nn) };
          next.push(nn);
        }
        node.s = null; /* 펼친 노드의 판은 버림(부모 고리만 남김) */
      }
      next.sort((a, b) => b.v - a.v);
      for (let i = width; i < next.length; i++) next[i].s = null;
      beam = next.slice(0, width);
    }
    return null;
  }

  /* '한 칸 더'(호수): 얼음 판은 뒤집기 +2 · 얼음 없는 판은 권유 안 함 — 지금 자리에서 풀리나(시간 상한 안에서만) */
  function solvableWithExtra(s, ms, kind) {
    if (kind === 'buoy' && s.cap) return { ok: false, ms: 0 };
    if (kind !== 'buoy' && !s.flipLimit) return { ok: false, ms: 0 };
    const x = kind === 'buoy' ? addBuoy(s) : clone(s); if (kind !== 'buoy') x.flipLimit += 2; const t0 = now();
    const r = solve(x, 60, 220, { ms: ms || 50 });
    return { ok: !!(r && r.path), ms: Math.round(now() - t0) };
  }
  /* 진행률: 닫은 줄 ÷ 닫을 줄 수 */
  function progress(s) { return s.closed / s.total; }
  /* 보이는 것만 아는 보기(가려진 타일 면 = -1) */
  function view(s) { const v = clone(s); for (const c of v.cols) for (const t of c) if (t.h) t.f = -1; return v; }

  /* 보이는 것만 보는 2수 봇 · 탐욕 봇 · 무작위 봇 → { win, moves } */
  function playBot(s0, kind, seed, maxMoves) {
    const r = rng(seed || 1); maxMoves = maxMoves || 400;
    let s = clone(s0); const visited = new Map();
    const vk = x => key(kind === 'random' ? x : view(x));
    visited.set(vk(s), 1);
    while (!won(s) && s.moves < maxMoves) {
      const mv = moves(s); if (!mv.length) break;
      let pick;
      if (kind === 'random') {
        const fresh = mv.filter(m => { const x = clone(s); apply(x, m); return !visited.has(vk(x)); });
        const pool = fresh.length ? fresh : mv; pick = pool[Math.floor(r() * pool.length)];
      } else {
        const v = view(s); let best = -Infinity;
        for (const m of mv) {
          const x = clone(v); apply(x, m);
          let val = evalState(x) - 60 * (visited.get(key(x)) || 0);
          if (won(x)) val += 1e5;
          if (kind === 'look2' && !won(x)) {
            let b = -Infinity;
            for (const m2 of moves(x)) { const y = clone(x); apply(y, m2); let v2 = evalState(y) - 60 * (visited.get(key(y)) || 0); if (won(y)) v2 += 1e5; if (v2 > b) b = v2; }
            if (b > val) val = val * 0.3 + b * 0.7;
          }
          val += r() * 0.5;
          if (val > best) { best = val; pick = m; }
        }
      }
      apply(s, pick);
      const k = vk(s); visited.set(k, (visited.get(k) || 0) + 1);
    }
    return { win: won(s), moves: s.moves };
  }

  const API = { addBuoy, capOf, toLevelCols, solvableWithExtra, progress, rng, deal, fromLevel, clone, top, runLen, won, flipsLeft, canPlace, canFlip, whyNot, apply, moves, isStuck, key, evalState, solve, view, playBot, perRow, rowOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FS = API;
})(typeof window !== 'undefined' ? window : globalThis);
