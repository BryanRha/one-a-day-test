/* 플립사이드 ② 추리로 뒤집는 정렬 — 규칙 · 단서 · 추리 엔진 · 해결기
   뒤집기 없음 · 그림 K 종 × H 장 · 줄 끝 덩어리를 같은 그림 위나 빈 줄로 · 같은 그림 H 장이면 닫힘('?' 가 섞여 있어도 — 추리로 닫기)
   '?' 는 단서로 읽는다. 단서 규칙은 clue 로 고름(시뮬 비교용):
     'A' 숫자: 줄 끝 바로 밑 '?' 의 숫자 = 그 줄 '?' 가운데 지금 끝 그림과 같은 장수(시안 가정)
     'B' 금실: 위아래로 맞닿은 두 타일이 같은 그림이면 금실로 이어져 보임(가려져 있어도)
     'C' 집안 + 금실: '?' 에 집안 색(짝 두 그림 중 하나)이 비치고, 맞닿은 같은 그림은 금실로 이어짐
     'E' 반쯤: '?' 마다 후보 그림 두 개가 보임(하나가 정답)
   추리 엔진: 타일마다 '될 수 있는 그림' 비트 묶음(dom)을 두고 단서 + 남은 장수로 좁힌다(사람이 하는 정도의 국소 추론)
   (1막 온실 2026-11-30) 타일 글 끝 's' = 짙은 그을음('?' 에 집안 색도 안 보임 · 납선과 남은 장수로만) · 'l' = 빛 한 줄기(처음부터 빛이 든 '?' · 그림이 비침) */
(function (root) {
  'use strict';
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const bit = f => 1 << f;
  /* C 집안: 짝(해·달 · 불·물 …) 두 그림 — '?' 의 색 띠가 집안을 알려 줌 */
  const fam = f => bit(f & ~1) | bit(f | 1);
  const pop = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
  const only = m => { let f = 0; while (!(m & 1)) { m >>= 1; f++; } return f; };
  function perRow(n) { return n <= 6 ? n : Math.ceil(n / 2); }
  function rowOf(n, c) { return Math.floor(c / perRow(n)); }

  /* ---------- 판 만들기 ----------
     L = { K(그림 수), faces(쓸 그림 번호들 · 없으면 0..K-1), H, filled, empty, hid, clump(같은 그림이 이어질 확률), clue, seed } */
  function deal(L) {
    const r = rng(L.seed * 7919 + 29);
    const faces = L.faces || [...Array(L.K).keys()];
    const H = L.H, n = L.filled + L.empty;
    for (let tries = 0; tries < 400; tries++) {
      const left = {}; faces.forEach(f => { left[f] = H; });
      const per = Math.ceil(faces.length * H / L.filled);
      const filled = []; let total = faces.length * H;
      for (let c = 0; c < L.filled; c++) {
        const len = Math.min(per, total - (L.filled - c - 1) * 1, H); const col = [];
        for (let i = 0; i < len && total > 0; i++) {
          const avail = faces.filter(f => left[f] > 0);
          let f;
          const prev = col.length ? col[col.length - 1] : -1;
          const famAvail = avail.filter(x => prev >= 0 && (x >> 1) === (prev >> 1));
          if (prev >= 0 && left[prev] > 0 && r() < (L.clump || 0)) f = prev;
          else if (famAvail.length && r() < (L.famClump || 0)) f = famAvail[Math.floor(r() * famAvail.length)];
          else f = avail[Math.floor(r() * avail.length)];
          col.push(f); left[f]--; total--;
        }
        filled.push(col);
      }
      if (total > 0) continue;
      if (filled.some(c => c.length > H || !c.length || c.every(f => f === c[0]))) continue;
      const order = shuffle([...Array(n).keys()], r);
      const emptySet = new Set(order.slice(0, L.empty));
      const cols = []; let id = 0, fi = 0;
      for (let c = 0; c < n; c++) {
        if (emptySet.has(c)) { cols.push([]); continue; }
        const src = filled[fi++];
        cols.push(src.map((f, i) => ({ id: id++, f, h: i < Math.min(L.hid || 0, src.length - 1) })));
      }
      const s = { cols, H, faces: faces.slice(), closedF: [], closed: 0, total: faces.length, moves: 0, clue: L.clue || 'B', links: [], cands: {}, cons: [] };
      if (s.clue === 'E') for (const c of cols) for (const t of c) if (t.h) { const o = faces.filter(f => f !== t.f); const d = o[Math.floor(r() * o.length)]; s.cands[t.id] = bit(t.f) | bit(d); }
      initKnowledge(s);
      return s;
    }
    throw new Error('판 만들기 실패');
  }
  function fromLevel(lv) {
    let id = 0;
    const cols = lv.cols.map(str => str ? str.split(' ').map(x => { const t = { id: id++, f: +x.replace(/[?sl]/g, ''), h: x[0] === '?' }; if (/s$/.test(x)) t.s = 1; if (/l$/.test(x)) t.l = 1; return t; }) : []);
    const s = { cols, H: lv.H, faces: lv.faces.slice(), closedF: [], closed: 0, total: lv.faces.length, moves: 0, clue: lv.clue || 'B', links: [], cands: {}, cons: [] };
    if (lv.cands) for (const k in lv.cands) s.cands[k] = lv.cands[k];
    initKnowledge(s);
    return s;
  }
  /* 금실(B): 처음 판에서 위아래로 맞닿은 같은 그림 쌍 — 가려진 타일은 움직이지 않으므로 끝까지 유효 */
  function initKnowledge(s) {
    s.dom = {};
    const all = s.faces.reduce((m, f) => m | bit(f), 0);
    for (const c of s.cols) for (let i = 0; i < c.length; i++) {
      const t = c[i];
      s.dom[t.id] = t.h ? (t.l ? bit(t.f) : t.s ? all : s.clue === 'E' ? s.cands[t.id] : s.clue === 'C' ? fam(t.f) : all) : bit(t.f);
      if ((s.clue === 'B' || s.clue === 'C') && i > 0) s.links.push([c[i - 1].id, t.id, c[i - 1].f === t.f]);
    }
    propagate(s);
  }
  function clone(s) {
    return { cols: s.cols.map(c => c.map(t => (t.s || t.l ? { id: t.id, f: t.f, h: t.h, s: t.s, l: t.l } : { id: t.id, f: t.f, h: t.h }))), H: s.H, faces: s.faces, closedF: s.closedF.slice(), closed: s.closed, total: s.total,
      moves: s.moves, clue: s.clue, noCount: s.noCount, links: s.links, cands: s.cands, cons: s.cons.slice(), dom: Object.assign({}, s.dom), cap: s.cap, nBase: s.nBase };
  }
  /* 부표(사업 11-30 '한 칸 더'): 판 끝에 한 장짜리 빈 줄 — 닫히지 않음 */
  const capOf = (s, c) => (s.cap ? s.cap[c] : s.H);
  function addBuoy(s) { const x = clone(s); const n = x.cols.length; x.nBase = n; x.cap = (s.cap || Array(n).fill(s.H)).concat([1]); x.cols.push([]); return x; }
  function solvableWithExtra(s, ms) {
    if (s.cap) return { ok: false, ms: 0 };
    const t0 = Date.now(), x = addBuoy(s), r = solve(x, 60, 200, { safe: true, ms: ms || 50 });
    return { ok: !!(r && r.path), ms: Date.now() - t0 };
  }
  function top(c) { return c.length ? c[c.length - 1] : null; }
  function runLen(c) {
    const t = top(c); if (!t || t.h) return 0;
    let r = 1; while (r < c.length && !c[c.length - 1 - r].h && c[c.length - 1 - r].f === t.f) r++;
    return r;
  }
  function won(s) { return s.cols.every(c => !c.length); }
  function canPlace(s, from, to) {
    if (from === to) return false;
    const a = s.cols[from], b = s.cols[to]; const t = top(a); if (!t || t.h) return false;
    if (b.length >= capOf(s, to)) return false;
    if (!b.length) return true;
    const u = top(b); return !u.h && u.f === t.f;
  }
  function whyNot(s, from, to) { return s.cols[to].length >= capOf(s, to) ? (capOf(s, to) === 1 ? '부표에는 한 장만 맡길 수 있어요' : '이 줄은 꽉 찼어요') : '같은 그림 위나 빈 줄에만 놓을 수 있어요'; }

  /* ---------- 단서 A: 지금 끝 그림과 같은 장수 (줄마다 하나) ---------- */
  function clueA(s, c) {
    const col = s.cols[c], t = top(col); if (!t || t.h) return null;
    const hid = col.filter(x => x.h); if (!hid.length) return null;
    return { at: hid[hid.length - 1].id, f: t.f, k: hid.filter(x => x.f === t.f).length, ids: hid.map(x => x.id) };
  }

  /* ---------- 추리: 단서 + 남은 장수로 dom 좁히기 ---------- */
  function propagate(s) {
    const D = s.dom;
    const live = []; for (const c of s.cols) for (const t of c) live.push(t);
    for (const t of live) if (!t.h) D[t.id] = bit(t.f);
    if (s.clue === 'A') for (let c = 0; c < s.cols.length; c++) { const q = clueA(s, c); if (q && !s.cons.some(x => x.at === q.at && x.f === q.f && x.ids.length === q.ids.length)) s.cons.push(q); }
    const liveIds = new Set(live.map(t => t.id));
    let changed = true, guard = 0;
    while (changed && guard++ < 40) {
      changed = false;
      const set = (id, m) => { if (m !== D[id] && m) { D[id] = m; changed = true; } };
      /* 남은 장수: 그림 f 가 판 위에 H 장(닫히지 않았으면) */
      for (const f of s.faces) {
        if (s.noCount || s.closedF.includes(f)) continue;
        const can = live.filter(t => D[t.id] & bit(f)), sure = can.filter(t => D[t.id] === bit(f));
        if (sure.length === s.H) for (const t of can) if (D[t.id] !== bit(f)) set(t.id, D[t.id] & ~bit(f));
        if (can.length === s.H) for (const t of can) set(t.id, bit(f));
      }
      if (s.clue === 'B' || s.clue === 'C') for (const [a, b, same] of s.links) {
        if (!liveIds.has(a) || !liveIds.has(b)) continue;
        if (same) { const m = D[a] & D[b]; set(a, m); set(b, m); }
        else { if (pop(D[a]) === 1) set(b, D[b] & ~D[a]); if (pop(D[b]) === 1) set(a, D[a] & ~D[b]); }
      }
      if (s.clue === 'A') for (const q of s.cons) {
        const ids = q.ids, can = ids.filter(id => D[id] & bit(q.f)), sure = ids.filter(id => D[id] === bit(q.f));
        if (sure.length === q.k) for (const id of can) if (D[id] !== bit(q.f)) set(id, D[id] & ~bit(q.f));
        if (can.length === q.k) for (const id of can) set(id, bit(q.f));
      }
    }
  }
  const known = (s, id) => pop(s.dom[id]) === 1;

  /* ---------- 수 두기 ---------- */
  function apply(s, m) {
    const ev = [];
    const a = s.cols[m.from], b = s.cols[m.to];
    const cnt = Math.min(runLen(a), capOf(s, m.to) - b.length);
    const moved = a.splice(a.length - cnt, cnt); b.push(...moved); s.moves++;
    ev.push({ k: 'move', from: m.from, to: m.to, ids: moved.map(t => t.id), step: 0 });
    const t = top(a);
    if (t && t.h) { const was = known(s, t.id); t.h = false; ev.push({ k: 'reveal', c: m.from, ids: [t.id], step: 0, why: 'top', sure: was }); }
    /* 닫힘 */
    let step = 0;
    /* ② 만의 닫힘: 줄이 같은 그림 H 장이면 '?' 가 섞여 있어도 닫힌다 — 추리로 쌓은 줄이 닫히며 '?' 가 맞았음을 보여 줌 */
    for (let c = 0; c < s.cols.length; c++) {
      const col = s.cols[c];
      if (col.length !== s.H || col.some(x => x.f !== col[0].f)) continue;
      const hidIds = col.filter(x => x.h).map(x => x.id);
      step++; ev.push({ k: 'close', c, ids: col.map(x => x.id), f: col[0].f, step, hidIds });
      s.cols[c] = []; s.closed++; s.closedF.push(col[0].f);
    }
    propagate(s);
    return ev;
  }
  /* safe: 모르는 '?' 를 여는 수는 뺌(추측 없는 해결기용) */
  function moves(s, opt) {
    opt = opt || {};
    const out = [], n = s.cols.length;
    for (let i = 0; i < n; i++) {
      const a = s.cols[i], t = top(a); if (!t || t.h) continue;
      const r = runLen(a);
      for (let j = 0; j < n; j++) {
        if (!canPlace(s, i, j)) continue;
        if (!s.cols[j].length && r === a.length && !opt.all) continue;
        if (opt.safe) { const cnt = Math.min(r, capOf(s, j) - s.cols[j].length); const nx = a[a.length - 1 - cnt]; if (nx && nx.h && !known(s, nx.id)) continue; }
        out.push({ k: 'm', from: i, to: j });
      }
    }
    return out;
  }
  function isStuck(s) {
    if (won(s)) return false;
    for (let i = 0; i < s.cols.length; i++) for (let j = 0; j < s.cols.length; j++) if (canPlace(s, i, j)) return false;
    return true;
  }
  function key(s) { let k = ''; for (const c of s.cols) { for (const t of c) k += (t.h ? '?' : '') + t.f + ','; k += '|'; } return k; }
  /* 판 → 글(생성기) */
  function toLevelCols(s) { return s.cols.map(c => c.map(t => (t.h ? '?' : '') + t.f + (t.h && t.s ? 's' : '') + (t.h && t.l ? 'l' : '')).join(' ')); }
  /* 짙은 그을음 k 장 · 빛 한 줄기 n 줄(가린 장수가 많은 줄부터) — 판 만들기 뒤에 덧씌움 */
  function addSoot(s, k, r) {
    const hids = []; s.cols.forEach(c => c.forEach(t => { if (t.h && !t.l) hids.push(t); }));
    shuffle(hids, r).slice(0, k).forEach(t => { t.s = 1; });
    initKnowledge(Object.assign(s, { links: [] }));
  }
  function addLens(s, n) {
    const cs = s.cols.map((c, i) => [c.filter(t => t.h && !t.s).length, i]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, n);
    for (const [, i] of cs) for (const t of s.cols[i]) if (t.h) { t.l = 1; t.s = 0; }
    initKnowledge(Object.assign(s, { links: [] }));
    return cs.map(x => x[1]);
  }
  function progress(s) { return s.closed / s.total; }
  function evalState(s) {
    let v = s.closed * 200;
    for (const c of s.cols) {
      if (!c.length) { v += 14; continue; }
      const r = runLen(c); v += r * r * 3;
      for (let x = 1; x < c.length; x++) if (!c[x].h && !c[x - 1].h && c[x].f !== c[x - 1].f) v -= 3;
      for (const t of c) if (t.h) v -= known(s, t.id) ? 0.5 : 1.5;
    }
    return v;
  }
  /* 해결기(빔). opt.safe = 모르는 '?' 를 열지 않는 길만(찍지 않고 풀리나) */
  function solve(s0, width, maxDepth, opt) {
    width = width || 300; maxDepth = maxDepth || 200; opt = opt || {};
    const t0 = opt.ms ? Date.now() : 0;
    if (won(s0)) return { path: [] };
    const back = n => { const p = []; for (let x = n; x.m; x = x.up) p.push(x.m); return p.reverse(); };
    let beam = [{ s: s0, up: null, m: null }]; const seen = new Set([key(s0)]);
    for (let d = 0; d < maxDepth && beam.length; d++) {
      if (t0 && Date.now() - t0 > opt.ms) return opt.timeout ? { timeout: true } : null;
      const next = [];
      for (const node of beam) {
        for (const m of moves(node.s, opt)) {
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
  /* 봇: 'random' | 'greedy' | 'look2' (아는 것만 — 추리로 확정된 '?' 는 아는 것으로 침) */
  function view(s) { const v = clone(s); for (const c of v.cols) for (const t of c) if (t.h) t.f = known(s, t.id) ? only(s.dom[t.id]) : -1; return v; }
  function playBot(s0, kind, seed, maxMoves) {
    const r = rng(seed || 1); maxMoves = maxMoves || 300;
    let s = clone(s0); const visited = new Map(); visited.set(key(s), 1);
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
      apply(s, pick); const k = key(s); visited.set(k, (visited.get(k) || 0) + 1);
    }
    return { win: won(s), moves: s.moves };
  }
  const flipsLeft = () => 0, canFlip = () => false;
  const API = { addBuoy, capOf, solvableWithExtra, toLevelCols, addSoot, addLens, progress, fam, rng, deal, fromLevel, clone, top, runLen, won, canPlace, canFlip, flipsLeft, whyNot, apply, moves, isStuck, key, evalState, solve, view, playBot, perRow, rowOf, known, clueA, propagate, pop, only, bit };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FS2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
