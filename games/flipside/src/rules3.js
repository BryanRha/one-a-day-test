/* 플립사이드 ③ 손패 3칸 — 규칙 · 해결기 (studio_ideas.md ② 규칙 그대로)
   빈 줄 1 · 판 위 손 3칸 · 줄 끝 타일 한 장을 손에 맡길 수 있음 · 손의 같은 그림은 맞는 줄 위나 빈 줄로 함께 내려놓음
   손에 같은 그림 3장이 모이면 터짐 → 그 그림은 남은 장수만 모으면 줄이 닫힘 · '?' 는 끝에 드러날 때 열림
   수: { k:'m', from, to } 줄→줄 · { k:'tin', from } 줄→손 · { k:'tout', f, to } 손(그림 f)→줄 */
(function (root) {
  'use strict';
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function perRow(n) { return n <= 6 ? n : Math.ceil(n / 2); }
  function rowOf(n, c) { return Math.floor(c / perRow(n)); }
  const TRAY = 3;

  function mk(cols, L) {
    const rem = {}; for (const f of L.faces) rem[f] = L.H;
    return { cols, H: L.H, faces: L.faces.slice(), tray: [], rem, closed: 0, bursts: 0, total: L.faces.length, moves: 0, tsize: L.tray || TRAY };
  }
  /* L = { faces, H, filled, empty, hid, tray, seed } */
  function deal(L) {
    const r = rng(L.seed * 7919 + 31);
    const n = L.filled + L.empty;
    for (let tries = 0; tries < 400; tries++) {
      const all = []; for (const f of L.faces) for (let i = 0; i < L.H; i++) all.push(f);
      shuffle(all, r);
      const filled = []; for (let c = 0; c < L.filled; c++) filled.push([]);
      all.forEach((f, i) => filled[i % L.filled].push(f));
      if (filled.some(c => c.length > L.H || c.every(f => f === c[0]))) continue;
      const order = shuffle([...Array(n).keys()], r), emptySet = new Set(order.slice(0, L.empty));
      const cols = []; let id = 0, fi = 0;
      for (let c = 0; c < n; c++) {
        if (emptySet.has(c)) { cols.push([]); continue; }
        const src = filled[fi++];
        cols.push(src.map((f, i) => ({ id: id++, f, h: i < Math.min(L.hid || 0, src.length - 1) })));
      }
      return mk(cols, L);
    }
    throw new Error('판 만들기 실패');
  }
  function fromLevel(lv) {
    let id = 0;
    const cols = lv.cols.map(str => str ? str.split(' ').map(x => ({ id: id++, f: +x.replace('?', ''), h: x[0] === '?' })) : []);
    return mk(cols, lv);
  }
  function clone(s) {
    const rem = Object.assign({}, s.rem);
    return { cols: s.cols.map(c => c.map(t => ({ id: t.id, f: t.f, h: t.h }))), H: s.H, faces: s.faces, tray: s.tray.map(t => ({ id: t.id, f: t.f, h: false })), rem,
      closed: s.closed, bursts: s.bursts, total: s.total, moves: s.moves, tsize: s.tsize };
  }
  function top(c) { return c.length ? c[c.length - 1] : null; }
  function runLen(c) {
    const t = top(c); if (!t || t.h) return 0;
    let r = 1; while (r < c.length && !c[c.length - 1 - r].h && c[c.length - 1 - r].f === t.f) r++;
    return r;
  }
  function won(s) { return s.cols.every(c => !c.length) && !s.tray.length; }
  function canPlace(s, from, to) {
    if (from === to) return false;
    const a = s.cols[from], b = s.cols[to]; const t = top(a); if (!t || t.h) return false;
    if (b.length >= s.H) return false;
    if (!b.length) return true;
    const u = top(b); return !u.h && u.f === t.f;
  }
  function canTrayIn(s, from) { const t = top(s.cols[from]); return !!t && !t.h && s.tray.length < s.tsize; }
  function canTrayOut(s, f, to) {
    if (!s.tray.some(t => t.f === f)) return false;
    const b = s.cols[to]; if (b.length >= s.H) return false;
    if (!b.length) return true;
    const u = top(b); return !u.h && u.f === f;
  }
  function whyNot(s, from, to) { return s.cols[to].length >= s.H ? '이 줄은 꽉 찼어요' : '같은 그림 위나 빈 줄에만 놓을 수 있어요'; }
  function revealTop(s, c, ev) { const t = top(s.cols[c]); if (t && t.h) { t.h = false; ev.push({ k: 'reveal', c, ids: [t.id], step: 0, why: 'top' }); } }
  function settle(s, ev) {
    let step = 0, changed = true;
    while (changed) {
      changed = false;
      /* 손에 같은 그림 3장 → 터짐 */
      const cnt = {}; for (const t of s.tray) cnt[t.f] = (cnt[t.f] || 0) + 1;
      for (const f in cnt) if (cnt[f] >= 3) {
        const ids = s.tray.filter(t => t.f === +f).slice(0, 3).map(t => t.id);
        s.tray = s.tray.filter(t => !ids.includes(t.id)); s.rem[f] -= 3; s.bursts++; step++;
        ev.push({ k: 'burst', f: +f, ids, step }); changed = true;
      }
      for (let c = 0; c < s.cols.length; c++) {
        const col = s.cols[c];
        if (!col.length || col.some(t => t.h || t.f !== col[0].f)) continue;
        const f = col[0].f; if (col.length !== s.rem[f] || s.tray.some(t => t.f === f)) continue;
        step++; ev.push({ k: 'close', c, ids: col.map(t => t.id), f, step });
        s.cols[c] = []; s.rem[f] = 0; s.closed++; changed = true;
      }
    }
  }
  function apply(s, m) {
    const ev = [];
    if (m.k === 'm') {
      const a = s.cols[m.from], b = s.cols[m.to];
      const cnt = Math.min(runLen(a), s.H - b.length);
      const moved = a.splice(a.length - cnt, cnt); b.push(...moved);
      ev.push({ k: 'move', from: m.from, to: m.to, ids: moved.map(t => t.id), step: 0 });
      revealTop(s, m.from, ev);
    } else if (m.k === 'tin') {
      const t = s.cols[m.from].pop(); s.tray.push(t);
      ev.push({ k: 'tin', from: m.from, ids: [t.id], step: 0, slot: s.tray.length - 1 });
      revealTop(s, m.from, ev);
    } else if (m.k === 'tout') {
      const b = s.cols[m.to], room = s.H - b.length;
      const ids = s.tray.filter(t => t.f === m.f).slice(0, room).map(t => t.id);
      const moved = s.tray.filter(t => ids.includes(t.id)); s.tray = s.tray.filter(t => !ids.includes(t.id));
      b.push(...moved);
      ev.push({ k: 'tout', to: m.to, f: m.f, ids, step: 0 });
    }
    s.moves++;
    settle(s, ev);
    return ev;
  }
  function moves(s, opt) {
    opt = opt || {};
    const out = [], n = s.cols.length;
    for (let i = 0; i < n; i++) {
      const a = s.cols[i], t = top(a); if (!t || t.h) continue;
      const r = runLen(a);
      for (let j = 0; j < n; j++) {
        if (!canPlace(s, i, j)) continue;
        if (!s.cols[j].length && r === a.length && !opt.all) continue;
        out.push({ k: 'm', from: i, to: j });
      }
      if (canTrayIn(s, i)) out.push({ k: 'tin', from: i });
    }
    const seen = new Set();
    for (const t of s.tray) {
      if (seen.has(t.f)) continue; seen.add(t.f);
      let emptyDone = false;
      for (let j = 0; j < n; j++) {
        if (!canTrayOut(s, t.f, j)) continue;
        if (!s.cols[j].length) { if (emptyDone && !opt.all) continue; emptyDone = true; }
        out.push({ k: 'tout', f: t.f, to: j });
      }
    }
    return out;
  }
  function isStuck(s) { return !won(s) && moves(s, { all: 1 }).length === 0; }
  function key(s) { let k = ''; for (const c of s.cols) { for (const t of c) k += (t.h ? '?' : '') + t.f + ','; k += '|'; } return k + '#' + s.tray.map(t => t.f).sort().join(','); }
  function evalState(s) {
    let v = s.closed * 200 + s.bursts * 90;
    for (const c of s.cols) {
      if (!c.length) { v += 10; continue; }
      const r = runLen(c); v += r * r * 3;
      for (let x = 1; x < c.length; x++) if (!c[x].h && !c[x - 1].h && c[x].f !== c[x - 1].f) v -= 3;
      for (const t of c) if (t.h) v -= 1.5;
    }
    v -= s.tray.length * 4;
    const cnt = {}; for (const t of s.tray) cnt[t.f] = (cnt[t.f] || 0) + 1;
    for (const f in cnt) if (cnt[f] >= 2) v += 5;
    if (s.tray.length >= s.tsize) v -= 12;
    return v;
  }
  function solve(s0, width, maxDepth) {
    width = width || 300; maxDepth = maxDepth || 220;
    if (won(s0)) return { path: [] };
    const back = n => { const p = []; for (let x = n; x.m; x = x.up) p.push(x.m); return p.reverse(); };
    let beam = [{ s: s0, up: null, m: null }]; const seen = new Set([key(s0)]);
    for (let d = 0; d < maxDepth && beam.length; d++) {
      const next = [];
      for (const node of beam) {
        for (const m of moves(node.s)) {
          const x = clone(node.s); apply(x, m);
          const k = key(x); if (seen.has(k)) continue; seen.add(k);
          const nn = { s: x, up: node, m, v: evalState(x) };
          if (won(x)) return { path: back(nn) };
          next.push(nn);
        }
        node.s = null;
      }
      next.sort((a, b) => b.v - a.v);
      for (let i = width; i < next.length; i++) next[i].s = null;
      beam = next.slice(0, width);
    }
    return null;
  }
  function view(s) { const v = clone(s); for (const c of v.cols) for (const t of c) if (t.h) t.f = -1; return v; }
  function playBot(s0, kind, seed, maxMoves) {
    const r = rng(seed || 1); maxMoves = maxMoves || 300;
    let s = clone(s0); const visited = new Map(); const vk = x => key(kind === 'random' ? x : view(x)); visited.set(vk(s), 1);
    while (!won(s) && s.moves < maxMoves) {
      const mv = moves(s); if (!mv.length) break;
      let pick;
      if (kind === 'random') pick = mv[Math.floor(r() * mv.length)];
      else {
        const v = view(s); let best = -Infinity;
        for (const m of mv) {
          const x = clone(v); apply(x, m); let val = evalState(x) - 60 * (visited.get(key(x)) || 0); if (won(x)) val += 1e5;
          if (kind === 'look2' && !won(x)) { let b = -Infinity; for (const m2 of moves(x)) { const y = clone(x); apply(y, m2); let v2 = evalState(y) - 60 * (visited.get(key(y)) || 0); if (won(y)) v2 += 1e5; if (v2 > b) b = v2; } if (b > val) val = val * 0.3 + b * 0.7; }
          val += r() * 0.5; if (val > best) { best = val; pick = m; }
        }
      }
      apply(s, pick); const k = vk(s); visited.set(k, (visited.get(k) || 0) + 1);
    }
    return { win: won(s), moves: s.moves };
  }
  const flipsLeft = () => 0, canFlip = () => false;
  const API = { rng, deal, fromLevel, clone, top, runLen, won, canPlace, canTrayIn, canTrayOut, canFlip, flipsLeft, whyNot, apply, moves, isStuck, key, evalState, solve, view, playBot, perRow, rowOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FS3 = API;
})(typeof window !== 'undefined' ? window : globalThis);
