/* 플립사이드 '갈라진 세상' 통합 규칙 엔진 — rules3(손 3칸) 위에 판 옵션을 켜고 끔 (2026-11-29 · 첫 100판)
   판 옵션(L): cap[] 줄마다 높이(D1 부두 길이) · buoy[] 부표 줄 번호(D4 · 높이 1 · 그림 제한 없음)
               타일 글 '?4B~' = ? 가림 · 4 그림 · B 큰 짐(D3 · 손 2칸을 차지하고 같은 그림 '두 장 몫'으로 셈 — 시뮬에서 '2칸만 차지'로는
               최적 풀이가 큰 짐을 손에 한 번도 안 올려(0/90) 장치가 죽어서 바꿈 · 큰 짐 + 한 장 = 터짐) · ~ 바로 위 타일과 밧줄(D2 · 함께만 움직임 · 손에 실으면 풀림)
               flips 손 칸 안에서 뒤집기 횟수(9장 · 수 { k:'hf', f }) · fam 1 = '?' 에 집안 색(10장 · 짝 두 그림 중 하나)
               (1막 2026-11-30) lock [[줄, 척]] 닻 내린 섬 — 배가 n척(닫힘 + 터짐) 떠나기 전엔 그 줄에서 꺼내지도 놓지도 못함
                                order [그림…] 출항 순서(12-03 QA 고침) — 다 모인 줄은 깃발 차례가 올 때까지 그 자리에서 기다렸다가(줄은 둘 수 있음) 차례가 오면 바로 떠남
                                   · 손에서만 '못 둠': 차례 아닌 그림 3장째를 손에 넣는 수는 둘 수 없음(손이 대기 짐으로 막히지 않게)
                                   (11-30 '줄 닫힘까지 못 둠'은 다 모은 줄에 마지막 한 장을 못 놓아 다른 줄이 다 묶이는 막다른 길을 만들었음 — QA 2 · 8)
   공통 규칙: 줄 끝 타일(같은 그림 덩어리)을 같은 그림 위나 빈 줄로 · 손(기본 3칸)에 맡김 · 손에 같은 그림 3장 = 터짐
              한 줄이 그 그림의 '남은 장수 전부'로 차면(다 보이고 손에 같은 그림 없음) 닫힘 · '?' 는 끝에 드러날 때 열림
   수: { k:'m', from, to } 줄→줄 · { k:'tin', from } 줄→손 · { k:'tout', f, to } 손(그림 f)→줄 · { k:'hf', f } 손의 f 한 장 뒤집기
   함수 이름은 rules3 그대로(main.js · 봇 · 생성기가 같이 씀) */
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
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function mk(cols, L) {
    const rem = {}; for (const f of L.faces) rem[f] = 0;
    for (const c of cols) for (const t of c) rem[t.f] = (rem[t.f] || 0) + (t.w || 1);
    const n = cols.length;
    const cap = L.cap ? L.cap.slice() : Array(n).fill(L.H);
    const buoy = Array(n).fill(0); for (const b of L.buoy || []) { buoy[b] = 1; cap[b] = 1; }
    return { cols, H: L.H, cap, buoy, faces: L.faces.slice(), tray: [], rem, closed: 0, bursts: 0, total: closeable(cols, L), moves: 0,
      tsize: L.tray || TRAY, flips: L.flips || 0, flipMax: L.flips || 0, fam: L.fam ? 1 : 0,
      lock: L.lock ? L.lock.map(([c, need]) => ({ c, need })) : null, order: L.order ? { seq: L.order.slice(), idx: 0 } : null,
      tide: L.tide ? { n: L.tide.n, left: L.tide.n, ids: new Set(L.tide.ids) } : null };
  }
  /* 닫힘 막대 수(진행률 분모): 그림 종류 수(그림마다 한 번 닫히거나 터져서 사라짐) */
  function closeable(cols, L) { return L.faces.length; }
  function parseTok(x, id) {
    const m = /^(\?)?(\d)(B)?(~)?$/.exec(x); if (!m) throw new Error('타일 글 오류 ' + x);
    return { id, f: +m[2], h: !!m[1], w: m[3] ? 2 : 1, tie: !!m[4] };
  }
  /* 밧줄: 글에서 '~' 가 붙은 타일(아래)은 바로 위 타일과 묶임 → 두 타일에 서로의 id(r) */
  function tieUp(cols) {
    for (const c of cols) for (let i = 0; i < c.length; i++) {
      const t = c[i]; if (t.tie) { const u = c[i + 1]; if (u) { t.r = u.id; u.r = t.id; } }
      delete t.tie;
    }
  }
  function fromLevel(lv) {
    let id = 0;
    const cols = lv.cols.map(str => str ? str.split(' ').map(x => parseTok(x, id++)) : []);
    tieUp(cols);
    return mk(cols, lv);
  }
  /* 판 → 글(생성기 · 지문) */
  function toLevelCols(s) {
    return s.cols.map(c => c.map((t, i) => (t.h ? '?' : '') + t.f + (t.w === 2 ? 'B' : '') + (t.r != null && c[i + 1] && c[i + 1].id === t.r ? '~' : '')).join(' '));
  }
  /* L = { faces, H, filled, empty, hid, tray, seed, cap?, buoy?, rope?, big?, flips?, fam? } */
  function deal(L) {
    const r = rng(L.seed * 7919 + 31);
    const n = L.filled + L.empty + (L.buoy ? L.buoy.length : 0);
    for (let tries = 0; tries < 400; tries++) {
      const all = []; for (const f of L.faces) for (let i = 0; i < L.H; i++) all.push(f);
      shuffle(all, r);
      const filled = []; for (let c = 0; c < L.filled; c++) filled.push([]);
      all.forEach((f, i) => filled[i % L.filled].push(f));
      if (filled.some(c => c.length > L.H || c.every(f => f === c[0]))) continue;
      const order = shuffle([...Array(L.filled + L.empty).keys()], r), emptySet = new Set(order.slice(0, L.empty));
      const cols = []; let id = 0, fi = 0;
      for (let c = 0; c < L.filled + L.empty; c++) {
        if (emptySet.has(c)) { cols.push([]); continue; }
        const src = filled[fi++];
        cols.push(src.map((f, i) => ({ id: id++, f, h: i < Math.min(L.hid || 0, src.length - 1), w: 1 })));
      }
      /* 부표 줄은 끝에 붙임(빈 칸) */
      const Lx = Object.assign({}, L);
      if (L.buoy) { Lx.buoy = []; for (let k = 0; k < L.buoy.length; k++) { Lx.buoy.push(cols.length); cols.push([]); } }
      if (L.capPlan) Lx.cap = capFrom(L.capPlan, cols, L, r);
      /* 밧줄: 보이는 두 장(다른 그림) · 겹치지 않게 */
      if (L.rope) {
        const cand = [];
        cols.forEach(c => { for (let i = 0; i + 1 < c.length; i++) if (!c[i].h && !c[i + 1].h && c[i].f !== c[i + 1].f) cand.push([c, i]); });
        shuffle(cand, r); const used = new Set(); let k = 0;
        for (const [c, i] of cand) { if (k >= L.rope) break; if (used.has(c[i].id) || used.has(c[i + 1].id)) continue; c[i].r = c[i + 1].id; c[i + 1].r = c[i].id; used.add(c[i].id); used.add(c[i + 1].id); k++; }
        if (k < L.rope) continue;
      }
      /* 큰 짐: 아무 타일 중 L.big 장 */
      if (L.big) {
        const flat = []; cols.forEach(c => c.forEach(t => { if (t.r == null) flat.push(t); }));
        shuffle(flat, r); flat.slice(0, L.big).forEach(t => { t.w = 2; });
      }
      /* 닻(anchor = 척 수): 차 있는 줄 하나 · 출항 순서(orderK): 그림 순서를 섞어 앞 k개 */
      if (L.anchor) { const fi2 = cols.map((c, i) => c.length ? i : -1).filter(i => i >= 0); Lx.lock = [[fi2[Math.floor(r() * fi2.length)], L.anchor]]; }
      if (L.orderK) Lx.order = shuffle(L.faces.slice(), r).slice(0, L.orderK);
      const s = mk(cols, Lx);
      return s;
    }
    throw new Error('판 만들기 실패');
  }
  /* 부두 길이: 줄마다 H 이상(짧은 줄 = H · 긴 줄 = H+1~2) — 처음 쌓인 장수보다 낮을 수 없음 */
  function capFrom(plan, cols, L, r) {
    return cols.map((c, i) => Math.max(c.length, L.H + (plan[i % plan.length] || 0)));
  }
  function clone(s) {
    const rem = Object.assign({}, s.rem);
    return { cols: s.cols.map(c => c.map(t => ({ id: t.id, f: t.f, h: t.h, w: t.w, r: t.r, fam: t.fam }))), H: s.H, cap: s.cap, buoy: s.buoy, faces: s.faces,
      tray: s.tray.map(t => ({ id: t.id, f: t.f, h: false, w: t.w })), rem, closed: s.closed, bursts: s.bursts, total: s.total, moves: s.moves,
      tsize: s.tsize, flips: s.flips, flipMax: s.flipMax, fam: s.fam, lock: s.lock, order: s.order ? { seq: s.order.seq, idx: s.order.idx } : null,
      tide: s.tide ? { n: s.tide.n, left: s.tide.left, ids: s.tide.ids } : null };
  }
  /* 닻: 떠난 배(닫힘 + 터짐) 수가 모자란 줄 · 출항 순서: 지금 떠날 수 있는 그림인가 */
  const sent = s => s.closed + s.bursts;
  function locked(s, c) { if (!s.lock) return false; for (const L of s.lock) if (L.c === c && sent(s) < L.need) return true; return false; }
  function lockLeft(s, c) { if (!s.lock) return 0; for (const L of s.lock) if (L.c === c) return Math.max(0, L.need - sent(s)); return 0; }
  function mayGo(s, f) { const o = s.order; return !o || o.idx >= o.seq.length || o.seq[o.idx] === f; }
  const turnF = s => (s.order && s.order.idx < s.order.seq.length ? s.order.seq[s.order.idx] : null);
  function top(c) { return c.length ? c[c.length - 1] : null; }
  const capOf = (s, c) => s.cap[c];
  const trayW = s => { let w = 0; for (const t of s.tray) w += t.w || 1; return w; };
  /* 같은 그림 덩어리(보이는 것만) */
  function runLen(c) {
    const t = top(c); if (!t || t.h) return 0;
    let r = 1; while (r < c.length && !c[c.length - 1 - r].h && c[c.length - 1 - r].f === t.f) r++;
    return r;
  }
  /* 함께 움직여야 하는 묶음: 덩어리 맨 아래가 밧줄 위쪽이면 아래 짝까지(보여야 함) */
  function unitLen(c) {
    const r = runLen(c); if (!r) return 0;
    const lo = c[c.length - r], below = c[c.length - r - 1];
    if (lo.r != null && below && below.id === lo.r) return below.h ? 0 : r + 1;
    return r;
  }
  /* from → to 로 실제로 옮겨지는 장수(0 = 못 옮김) */
  function segLen(s, from, to) {
    if (from === to) return 0;
    if (locked(s, from) || locked(s, to)) return 0;
    const a = s.cols[from], b = s.cols[to];
    const u = unitLen(a); if (!u) return 0;
    const room = capOf(s, to) - b.length; if (room <= 0) return 0;
    let cnt = Math.min(u, room);
    /* 밧줄을 끊는 자리면 하나 덜 */
    const lo = a[a.length - cnt], below = a[a.length - cnt - 1];
    if (lo.r != null && below && below.id === lo.r) cnt--;
    if (cnt <= 0) return 0;
    if (!b.length) return cnt;
    const u2 = top(b), bot = a[a.length - cnt];
    return !u2.h && u2.f === bot.f ? cnt : 0;
  }
  function won(s) { return s.cols.every(c => !c.length) && !s.tray.length; }
  /* 출항 순서(못 둠): 이 수를 두면 일어나는 떠남(닫힘 · 터짐)이 깃발 차례대로인가 — 순서를 끄고 둬 본 뒤 사건 차례를 셈 */
  function orderOK(s, m) {
    const o = s.order; if (!o || o.idx >= o.seq.length) return true;
    /* 둬 본 뒤 손에 차례를 기다리는 같은 그림 3장(큰 짐은 두 장 몫)이 남으면 못 둠 — 줄은 기다려도 됨 */
    const x = clone(s); apply(x, m);
    const cnt = {}; for (const t of x.tray) cnt[t.f] = (cnt[t.f] || 0) + (t.w || 1);
    for (const f in cnt) if (cnt[f] >= 3) return false;
    return true;
  }
  /* 다 모였지만 깃발 차례를 기다리는 줄(화면 표시) */
  function waiting(s, c) {
    if (!s.order || s.order.idx >= s.order.seq.length) return false;
    const col = s.cols[c]; if (!col.length || col.some(t => t.h || t.f !== col[0].f)) return false;
    let cw = 0; for (const t of col) cw += t.w || 1;
    return cw === s.rem[col[0].f] && !s.tray.some(t => t.f === col[0].f) && !mayGo(s, col[0].f);
  }
  function canPlace0(s, from, to) { return segLen(s, from, to) > 0; }
  const canPlace = (s, from, to) => canPlace0(s, from, to) && orderOK(s, { k: 'm', from, to });
  /* 손에 맡기는 묶음: 끝 타일 하나(밧줄이면 둘 — 손에 실으면 풀림) */
  function tinIds(s, from) {
    const c = s.cols[from], t = top(c); if (!t || t.h) return null;
    const below = c[c.length - 2];
    if (t.r != null && below && below.id === t.r) { if (below.h) return null; return [below, t]; }
    return [t];
  }
  const canTrayIn = (s, from) => canTrayIn0(s, from) && orderOK(s, { k: 'tin', from });
  function canTrayIn0(s, from) {
    if (locked(s, from)) return false;
    const g = tinIds(s, from); if (!g) return false;
    let w = 0; for (const t of g) w += t.w || 1;
    return trayW(s) + w <= s.tsize;
  }
  const canTrayOut = (s, f, to) => canTrayOut0(s, f, to) && orderOK(s, { k: 'tout', f, to });
  function canTrayOut0(s, f, to) {
    if (!s.tray.some(t => t.f === f)) return false;
    if (locked(s, to)) return false;
    const b = s.cols[to]; if (b.length >= capOf(s, to)) return false;
    if (!b.length) return true;
    const u = top(b); return !u.h && u.f === f;
  }
  function canHandFlip(s, f) { return s.flips > 0 && s.tray.some(t => t.f === f) && orderOK(s, { k: 'hf', f }); }
  /* 둘 수 없는 이유가 깃발 차례면 한 줄(화면) */
  function whyOrder(s, m) {
    const ok0 = m.k === 'm' ? canPlace0(s, m.from, m.to) : m.k === 'tin' ? canTrayIn0(s, m.from) : m.k === 'tout' ? canTrayOut0(s, m.f, m.to) : true;
    if (!ok0 || orderOK(s, m)) return '';
    const NM = ['해', '달', '불', '물', '꽃', '눈', '새', '물고기', '새싹', '낙엽'], f = s.order.seq[s.order.idx];
    return `손에 세 장을 모으면 떠나야 해요 · 지금 깃발은 ${NM[f]} 차례`;
  }
  function whyNot(s, from, to) {
    const wo = from >= 0 ? whyOrder(s, { k: 'm', from, to }) : ''; if (wo) return wo;
    if (locked(s, to) || (from >= 0 && locked(s, from))) { const c = locked(s, to) ? to : from, k = lockLeft(s, c); return `닻 내린 섬이에요 · 배 ${k}척이 더 떠나면 풀려요`; }
    if (s.cols[to].length >= capOf(s, to)) return s.buoy[to] ? '부표에는 한 장만 맡길 수 있어요' : '이 줄은 꽉 찼어요';
    if (from >= 0) {
      const a = s.cols[from], u = unitLen(a), r = runLen(a);
      if (u > r && capOf(s, to) - s.cols[to].length < u && r <= 1) return '밧줄로 묶인 두 장은 함께 옮겨요 · 두 칸이 비어야 해요';
      if (u > r && s.cols[to].length) return '밧줄로 묶인 두 장은 아래 타일 기준으로 놓아요';
    }
    return '같은 그림 위나 빈 줄에만 놓을 수 있어요';
  }
  function revealTop(s, c, ev) { const t = top(s.cols[c]); if (t && t.h) { t.h = false; ev.push({ k: 'reveal', c, ids: [t.id], step: 0, why: 'top' }); } }
  function settle(s, ev) {
    let step = 0, changed = true;
    while (changed) {
      changed = false;
      /* 손에 같은 그림 3장(큰 짐은 두 장 몫) → 터짐 */
      const cnt = {}; for (const t of s.tray) cnt[t.f] = (cnt[t.f] || 0) + (t.w || 1);
      for (const f in cnt) if (cnt[f] >= 3 && mayGo(s, +f)) {
        const ids = []; let wsum = 0;
        for (const t of s.tray) if (t.f === +f && wsum < 3) { ids.push(t.id); wsum += t.w || 1; }
        s.tray = s.tray.filter(t => !ids.includes(t.id)); s.rem[f] -= wsum; s.bursts++; step++;
        ev.push({ k: 'burst', f: +f, ids, step }); changed = true; goNext(s, +f, ev, step);
        break;
      }
      for (let c = 0; c < s.cols.length; c++) {
        const col = s.cols[c];
        if (!col.length || col.some(t => t.h || t.f !== col[0].f)) continue;
        const f = col[0].f; let cw = 0; for (const t of col) cw += t.w || 1;
        if (cw !== s.rem[f] || s.tray.some(t => t.f === f)) continue;
        if (!mayGo(s, f)) continue;
        step++; ev.push({ k: 'close', c, ids: col.map(t => t.id), f, step });
        s.cols[c] = []; s.rem[f] = 0; s.closed++; changed = true; goNext(s, f, ev, step);
      }
    }
  }
  /* 출항 순서: 차례 그림이 떠나면 깃발 하나 넘어감 · 닻: 떠난 배 수가 닻 척 수에 닿으면 풀림 사건 */
  function goNext(s, f, ev, step) {
    if (s.order && s.order.idx < s.order.seq.length && s.order.seq[s.order.idx] === f) { s.order.idx++; ev.push({ k: 'flag', idx: s.order.idx, f, step }); }
    for (const L of s.lock || []) if (sent(s) === L.need && !ev.some(e => e.k === 'unlock' && e.c === L.c)) ev.push({ k: 'unlock', c: L.c, step });
  }
  function apply(s, m) {
    const ev = [];
    if (m.k === 'm') {
      const a = s.cols[m.from], b = s.cols[m.to];
      const cnt = segLen(s, m.from, m.to);
      const moved = a.splice(a.length - cnt, cnt); b.push(...moved);
      ev.push({ k: 'move', from: m.from, to: m.to, ids: moved.map(t => t.id), step: 0 });
      revealTop(s, m.from, ev);
    } else if (m.k === 'tin') {
      const g = tinIds(s, m.from), c = s.cols[m.from];
      c.splice(c.length - g.length, g.length);
      const slot = s.tray.length;
      for (const t of g) { delete t.r; s.tray.push(t); }
      ev.push({ k: 'tin', from: m.from, ids: g.map(t => t.id), step: 0, slot, cut: g.length > 1 });
      revealTop(s, m.from, ev);
    } else if (m.k === 'tout') {
      const b = s.cols[m.to], room = capOf(s, m.to) - b.length;
      const ids = s.tray.filter(t => t.f === m.f).slice(0, room).map(t => t.id);
      const moved = s.tray.filter(t => ids.includes(t.id)); s.tray = s.tray.filter(t => !ids.includes(t.id));
      b.push(...moved);
      ev.push({ k: 'tout', to: m.to, f: m.f, ids, step: 0 });
    } else if (m.k === 'hf') {
      const t = s.tray.find(x => x.f === m.f);
      const w = t.w || 1; s.rem[t.f] -= w; t.f ^= 1; s.rem[t.f] = (s.rem[t.f] || 0) + w; s.flips--;
      ev.push({ k: 'hflip', id: t.id, from: m.f, f: t.f, step: 0 });
    }
    s.moves++;
    /* 물때(4부 해협 시뮬용 · 첫 100판에는 없음): n수마다 물때 타일이 전부 짝으로 저절로 뒤집힘 — 남은 수 · 대상은 늘 보임 */
    if (s.tide && --s.tide.left <= 0) {
      s.tide.left = s.tide.n; const ids = [];
      for (const c of s.cols) for (const t of c) if (s.tide.ids.has(t.id)) { const w = t.w || 1; s.rem[t.f] -= w; t.f ^= 1; s.rem[t.f] = (s.rem[t.f] || 0) + w; ids.push(t.id); }
      for (const t of s.tray) if (s.tide.ids.has(t.id)) { const w = t.w || 1; s.rem[t.f] -= w; t.f ^= 1; s.rem[t.f] = (s.rem[t.f] || 0) + w; ids.push(t.id); }
      ev.push({ k: 'tide', ids, step: 0 });
    }
    settle(s, ev);
    return ev;
  }
  function moves(s, opt) {
    opt = opt || {};
    const out = [], n = s.cols.length;
    for (let i = 0; i < n; i++) {
      const a = s.cols[i], t = top(a); if (!t || t.h) continue;
      const u = unitLen(a);
      for (let j = 0; j < n; j++) {
        if (!canPlace0(s, i, j)) continue;
        if (!s.cols[j].length && u === a.length && !opt.all && !s.buoy[j] && !s.buoy[i]) continue;
        out.push({ k: 'm', from: i, to: j });
      }
      if (canTrayIn0(s, i)) out.push({ k: 'tin', from: i });
    }
    const seen = new Set();
    for (const t of s.tray) {
      if (seen.has(t.f)) continue; seen.add(t.f);
      let emptyDone = false;
      for (let j = 0; j < n; j++) {
        if (!canTrayOut0(s, t.f, j)) continue;
        if (!s.cols[j].length && !s.buoy[j]) { if (emptyDone && !opt.all) continue; emptyDone = true; }
        out.push({ k: 'tout', f: t.f, to: j });
      }
      if (s.flips > 0) out.push({ k: 'hf', f: t.f });
    }
    return s.order && s.order.idx < s.order.seq.length ? out.filter(m => orderOK(s, m)) : out;
  }
  function isStuck(s) { return !won(s) && moves(s, { all: 1 }).length === 0; }
  function key(s) {
    let k = '';
    for (const c of s.cols) { for (const t of c) k += (t.h ? '?' : '') + t.f + (t.w === 2 ? 'B' : '') + (t.r != null ? '~' : '') + ','; k += '|'; }
    return k + '#' + s.tray.map(t => t.f + (t.w === 2 ? 'B' : '')).sort().join(',') + '#' + s.flips + (s.tide ? '#' + s.tide.left : '') + (s.order ? '#o' + s.order.idx : '') + (s.lock ? '#l' + sent(s) : '');
  }
  function evalState(s) {
    let v = s.closed * 200 + s.bursts * 90 + (s.order ? s.order.idx * 60 : 0);
    for (const c of s.cols) {
      if (!c.length) { v += 10; continue; }
      const r = runLen(c); v += r * r * 3;
      for (let x = 1; x < c.length; x++) if (!c[x].h && !c[x - 1].h && c[x].f !== c[x - 1].f) v -= 3;
      for (const t of c) { if (t.h) v -= 1.5; if (t.r != null) v -= 1; }
    }
    const tw = trayW(s);
    v -= tw * 4;
    const cnt = {}; for (const t of s.tray) cnt[t.f] = (cnt[t.f] || 0) + (t.w || 1);
    for (const f in cnt) if (cnt[f] >= 2) v += 5;
    if (tw >= s.tsize) v -= 12;
    return v;
  }
  /* 해결기(가려진 것까지 앎 · 빔 탐색) · opt.ms = 시간 상한(넘으면 null) */
  function solve(s0, width, maxDepth, opt) {
    width = width || 300; maxDepth = maxDepth || 260;
    const t0 = opt && opt.ms ? now() : 0;
    if (won(s0)) return { path: [] };
    const back = n => { const p = []; for (let x = n; x.m; x = x.up) p.push(x.m); return p.reverse(); };
    let beam = [{ s: s0, up: null, m: null }]; const seen = new Set([key(s0)]);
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
        node.s = null;
      }
      next.sort((a, b) => b.v - a.v);
      for (let i = width; i < next.length; i++) next[i].s = null;
      beam = next.slice(0, width);
    }
    return null;
  }
  /* '한 칸 더'면 지금 자리에서 풀리나(손 판 = 손 +1칸) — 시간 상한 안에서만 · 넘으면 false(권유 안 함) */
  function solvableWithExtra(s, ms) {
    const x = clone(s); x.tsize += 1;
    const t0 = now();
    const r = solve(x, 60, 240, { ms: ms || 50 });
    return { ok: !!r, ms: Math.round(now() - t0) };
  }
  /* 보이는 것만: '?' 는 그림 -1(집안 색 판이면 fam 만 남김) */
  function view(s) { const v = clone(s); for (const c of v.cols) for (const t of c) if (t.h) { if (s.fam) t.fam = t.f & ~1; t.f = -1; } return v; }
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
  /* 판 지문: 줄 순서를 바꿔도 같은 판이면 같은 글 + 끝 타일 줄(11-19 '8판 = 6판' 재발 막기) */
  function fingerprint(lv) {
    const cols = lv.cols.filter(Boolean).slice().sort();
    const tops = lv.cols.map(c => c ? c.split(' ').pop() : '_').join(',');
    return { all: [lv.H, (lv.cap || []).join(','), cols.join('|'), (lv.order || []).join(','), JSON.stringify(lv.lock || '')].join('#'), tops: lv.faces.length + ':' + tops };
  }
  /* 진행률: 끝난 그림(닫힘 · 터져서 다 사라짐) ÷ 그림 수 */
  function progress(s) { let d = 0; for (const f of s.faces) if (!s.rem[f]) d++; return d / s.faces.length; }
  /* 오늘의 물빛: 판 하나를 다른 모습으로(줄 순서 뒤집기 · 그림 바꾸기 — 구조가 같아 풀림 그대로) · seed = 날짜 해시 */
  function dailyFrom(base, seed) {
    const FACES = [0, 3, 4, 7, 8, 2, 5, 6, 1, 9], rot = seed % 10, M = {};
    base.faces.forEach(f => { M[f] = FACES[(FACES.indexOf(f) + rot) % 10]; });
    if (new Set(Object.values(M)).size !== base.faces.length) for (const f of base.faces) M[f] = f;
    const n = base.cols.length, ord = [...Array(n).keys()].reverse();
    const cols = ord.map(i => base.cols[i] ? base.cols[i].split(' ').map(x => x.replace(/\d/, d => M[+d])).join(' ') : '');
    const lv = Object.assign({}, base, { daily: 1, faces: base.faces.map(f => M[f]), cols, base: base.n });
    if (base.cap) lv.cap = ord.map(i => base.cap[i]);
    if (base.buoy) lv.buoy = base.buoy.map(b => n - 1 - b);
    return lv;
  }
  const dailyPool = (levels, maxCh) => levels.filter(l => l.ch <= maxCh && !l.flips && !l.fam && !l.lock && !l.order && !l.boss && l.n > 3 && (l.role === 'learn' || l.role === 'deep') && l.daily5);
  const flipsLeft = s => s.flips, canFlip = () => false;
  const API = { waiting, orderOK, whyOrder, locked, lockLeft, mayGo, turnF, rng, deal, fromLevel, toLevelCols, clone, top, runLen, unitLen, segLen, won, canPlace, canTrayIn, canTrayOut, canHandFlip, canFlip, flipsLeft, whyNot, apply, moves, isStuck, key, evalState, solve, solvableWithExtra, view, playBot, perRow, rowOf, trayW, capOf, tinIds, fingerprint, progress, dailyFrom, dailyPool };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FSW = API;
})(typeof window !== 'undefined' ? window : globalThis);
