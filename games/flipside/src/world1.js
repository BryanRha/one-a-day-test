/* 플립사이드 1막 '세 물가' — 세계 지도(3막 길 · 시안 mock/world_route.png) · 지역 해도 3 + 교차 · 장 끝 장면 · 새 방식 카드 (2026-11-30 재설계)
   그리기만 한다(HTML 글을 돌려줌) · 누름은 data-w 속성으로 main.js 가 받음 · 글은 SCRIPT1(작가 세션) → 없으면 아래 뼈대 글
   원화(assets/bg · assets/map)가 manifest 에 있으면 바탕으로 깔고, 없으면 코드 아트 */
(function () {
  'use strict';
  const S1 = () => window.SCRIPT1 || {};
  const W0 = window.WORLD;
  const tile = W0.tile, star = W0.star, lock = W0.lock, ICO = W0.ICO;
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const defs = () => `<filter id="wg" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter>`;

  /* ---------- 지역 · 장 ---------- */
  const REG = {
    isle: { no: '1부', name: '뒤집힌 군도', mode: '손 3칸 · 순서', col: '#e9c47c', fill: '#2c3a2f', chs: [1, 2, 3], bg: 'isles' },
    lake: { no: '2부', name: '거울 호수', mode: '뒤집기 · 수면', col: '#8fd3f0', fill: '#1f3a55', chs: [4, 5, 6], bg: 'lake' },
    green: { no: '3부', name: '유리 온실', mode: '추리 · 그을음', col: '#c7a0f0', fill: '#2f2a3d', chs: [7, 8, 9], bg: 'green' },
    cross: { no: '1막 매듭', name: '군도 4장', mode: '손 + 뒤집기', col: '#e9c47c', fill: '#2c3a2f', chs: [10], bg: 'isles' },
  };
  const chL = c => (c <= 3 ? c : c <= 6 ? c - 3 : c <= 9 ? c - 6 : 4) + '장';
  const regOfCh = c => (c <= 3 ? 'isle' : c <= 6 ? 'lake' : c <= 9 ? 'green' : 'cross');
  /* 장 이름 · 방식 · 대표 그림 — 판 데이터의 CHAPTERSA 와 같은 이름 */
  const CH = [null,
    { name: '첫 짐', mech: '손 3칸 · 닫힘 · 터짐', f: 0 }, { name: '항로', mech: '새 트릭 · 밧줄 짐', f: 3 }, { name: '닻과 깃발', mech: '새 트릭 · 닻 내린 섬 · 출항 순서', f: 4 },
    { name: '수면', mech: '새 방식 · 뒤집기 · 잔물결', f: 1 }, { name: '살얼음', mech: '새 트릭 · 얼음 수면', f: 5 }, { name: '물안개', mech: '새 트릭 · 물안개 · 비치지 않는 짐', f: 7 },
    { name: '그을린 창', mech: '새 방식 · 추리 · 짝 색 · 납선', f: 2 }, { name: '짙은 그을음', mech: '새 트릭 · 짙은 그을음', f: 9 }, { name: '빛 한 줄기', mech: '새 트릭 · 빛 한 줄기', f: 8 },
    { name: '건넴', mech: '교차 · 손 + 건넴(손 칸 뒤집기)', f: 6 }];
  /* 장 끝 글 뼈대(작가 글이 오면 SCRIPT1.chapterEnd 를 씀) */
  const END0 = { 10: ['첫 섬 등대에 불이 들어왔다.', '물 아래에서 무언가 한 번 깜박였다.'], 20: ['등대가 둘이면, 그 사이는 항로다.', '장부 첫 줄엔 순서대로 떠난다고 적혔다.'], 30: ['닻이 다 올랐다.', '이제 군도 바깥이 궁금해진다.'],
    40: ['물 아래의 등불지기는 질문이 많다.', '저녁은 어떤 색인가요.'], 50: ['한 번은 예, 두 번은 고마워요.', '오늘은 등불이 두 번 깜박였다.'], 60: ['아래 마을은', '누군가를 기다리고 있다.'],
    70: ['정원사는 창을 닦지 않고 지켜 왔다.', '읽을 사람이 올 줄 알았다고 했다.'], 80: ['낮의 창에는 한 사람.', '밤에는 다른 사람이 서 있다.'], 90: ['창 하나가', '삼십 년 만에 다 읽혔다.'], 100: ['손 안의 짐이 물빛으로 젖어 든다.', '건넬 수 있다. 이번에는.'] };
  const endLines = ch => { const e = S1().chapterEnd; return (e && e[String(ch * 10)]) || END0[ch * 10]; };
  const itemOf = ch => { const it = S1().items || {}; for (const k in it) if (it[k].ch === ch) return Object.assign({ key: k }, it[k]); return { name: CH[ch].name + ' 기념품', desc: '' }; };
  /* 원화가 있으면(manifest) 바탕 그림 */
  const art = () => window.FSART || { bg: () => null, map: () => null };

  /* ================= 세계 지도: 1막 3막 길 (시안 world_route) ================= */
  /* o = { lit, total, bar: [손 판 수, 뒤집기, 추리](각 30 · 교차 10은 손으로), chips: { hand, flip, ded }, ch: [null, { open, done, stars }×10], cur(장), card: { kicker, name, sub, btn }, lockText: { lake, green, cross }, daily, log, bag, practice } */
  /* 군도 · 매듭을 36px 위로(QA 3 — 아래 줄 단추와 글자 겹침) */
  const NODE = { isle: [[70, 654], [110, 614], [150, 640]], lake: [[235, 504], [282, 462], [330, 490]], green: [[70, 340], [112, 290], [152, 326]] };
  const DIAMOND = [130, 574];
  function blob(cx, cy, rx, ry, seed) {
    const r = rng(seed); let d = ''; const n = 12, pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = .9 + r() * .14; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; d += (i ? 'Q' : 'M' + ((pts[n - 1][0] + p[0]) / 2).toFixed(1) + ' ' + ((pts[n - 1][1] + p[1]) / 2).toFixed(1) + 'Q') + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' ' + m[0].toFixed(1) + ' ' + m[1].toFixed(1); }
    return d + 'Z';
  }
  function routeMap(o) {
    const r = rng(9);
    let dashes = ''; for (let i = 0; i < 46; i++) { const x = r() * 390, y = 60 + r() * 700; dashes += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}h${(8 + r() * 14).toFixed(0)}" />`; }
    const chOpen = c => o.ch[c] && o.ch[c].open, chDone = c => o.ch[c] && o.ch[c].done >= 10;
    /* 길(점선): 군도 1→2→3 → 호수 1→2→3 → 온실 1→2→3 → 매듭 */
    const seq = [...NODE.isle, ...NODE.lake, ...NODE.green, DIAMOND];
    let path = '';
    for (let i = 0; i < seq.length - 1; i++) {
      const [x1, y1] = seq[i], [x2, y2] = seq[i + 1], on = chDone(i + 1);
      const mx = (x1 + x2) / 2 + (i % 3 === 2 ? 0 : 8), my = (y1 + y2) / 2 - (i % 3 === 2 ? 0 : 14);
      path += `<path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="${on ? '#e9c47c' : '#b89b62'}" stroke-width="${on ? 2.2 : 1.8}" stroke-dasharray="5 6" opacity="${on ? .95 : .55}"/>`;
    }
    const bg = art().map('chart');
    /* 시안(어두운 남색 해도) 그대로 — 원화 해도가 있으면 결만 비치게 아주 옅게 */
    let h = `<div class="abs" style="inset:0;background:radial-gradient(120% 80% at 50% 45%,#13202c,#0b141c 70%)"></div>${bg ? `<div class="abs" style="inset:0;background:url(${bg}) center/cover;opacity:.16;filter:saturate(.3) brightness(.7)"></div>` : ''}`;
    h += `<svg class="abs" style="left:0;top:0" width="390" height="844"><defs>${defs()}<radialGradient id="lh"><stop offset="0" stop-color="#ffe7a6" stop-opacity=".55"/><stop offset="1" stop-color="#ffe7a6" stop-opacity="0"/></radialGradient></defs>
      <g stroke="#7f95a8" stroke-width="1" opacity=".16">${dashes}</g>
      <circle cx="334" cy="74" r="22" fill="url(#lh)" opacity="${o.ch[10] && o.ch[10].done >= 10 ? .9 : .35}"/><rect x="326" y="78" width="16" height="44" rx="4" fill="none" stroke="#5d6f80" stroke-width="1.6"/>
      <path d="${blob(290, 205, 70, 45, 4)}" fill="#152331" stroke="#3d5468" stroke-width="1.6" opacity=".85"/>
      <path d="${blob(105, 315, 75, 54, 7)}" fill="${chOpen(7) ? '#2d283a' : '#1d1f2b'}" stroke="#b08ad8" stroke-width="2" opacity="${chOpen(7) ? 1 : .7}"/>
      <path d="${blob(280, 474, 75, 60, 3)}" fill="${chOpen(4) ? '#1f3a55' : '#182633'}" stroke="#8fd3f0" stroke-width="2" opacity="${chOpen(4) ? 1 : .7}"/>
      <path d="${blob(110, 619, 70, 54, 11)}" fill="#2a3a2c" stroke="#d6b06a" stroke-width="2"/>
      ${path}</svg>`;
    /* 머리 */
    const tot = o.total || 100, segs = [['#e9c47c', o.bar[0]], ['#8fd3f0', o.bar[1]], ['#c7a0f0', o.bar[2]]];
    let bx = 0; const barH = segs.map(([c, v]) => { const w = v / tot * 150, s = `<i style="position:absolute;left:${bx}px;top:0;height:6px;width:${w}px;background:${c}"></i>`; bx += w; return s; }).join('');
    h += `<div class="abs" style="left:20px;top:20px"><div class="k" style="color:#9fb0bd;letter-spacing:.14em">1막 · 세 물가</div><div style="font:900 30px/1.15 P;color:#fff4df;margin-top:4px">켜진 불 ${o.lit} <span style="font:800 15px/1 P;color:#9fb0bd">/ ${tot}</span></div></div>`;
    h += `<div class="abs" style="left:20px;top:76px;width:150px;height:6px;border-radius:3px;overflow:hidden;background:rgba(255,255,255,.08)">${barH}</div>`;
    const chip = (t, on, c, key) => `<span class="w1chip${on ? ' done' : ''}" style="--c:${c}" data-w="practice" data-k="${key}">${t}${on ? ' ✓' : ''}</span>`;
    h += `<div class="abs" style="left:20px;top:90px;display:flex;gap:6px">${chip('손', o.chips.hand, '#e9c47c', 'hand')}${chip('뒤집기', o.chips.flip, '#8fd3f0', 'flip')}${chip('추리', o.chips.ded, '#c7a0f0', 'ded')}</div>`;
    h += `<div class="ico" data-w="settings" style="right:14px;top:14px">${ICO.gear}</div>`;
    /* 원어데이 로비로(QA 5) — 원어데이 앱 안에서만 */
    if (o.lobby) h += `<div class="ico w1home" data-w="lobby" style="right:66px;top:14px" aria-label="원어데이 로비"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 11.5L12 4.5L20 11.5M6.5 9.8V19.5H10.5V14.5H13.5V19.5H17.5V9.8" fill="none" stroke="#e9dcc2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`;
    /* 뒤 막(잠김) */
    h += `<div class="abs w1lab dim" data-w="lockR" data-r="tower" style="right:18px;top:132px;text-align:right"><b>5부 · 3막</b><br>이음매 등대</div>`;
    h += `<div class="abs w1lab dim" data-w="lockR" data-r="tide" style="left:250px;top:186px"><b>4부 · 2막</b><span class="big">물때 해협</span>물때</div>`;
    /* 지역 이름 · 장 노드 */
    const regLab = (k, x, y, sub) => { const R = REG[k], open = chOpen(R.chs[0]); return `<div class="abs w1lab${open ? '' : ' dim'}" data-w="region" data-r="${k}" style="left:${x}px;top:${y}px;--c:${R.col}"><b>${R.no}</b><span class="big">${R.name}</span><span class="m">${R.mode}</span>${sub}</div>`; };
    const subOf = (k, chs) => { const R = REG[k]; if (!chOpen(R.chs[0])) return o.lockText[k] || '잠김'; const d = chs.reduce((a, c) => a + (o.ch[c].done || 0), 0); return d >= chs.length * 10 ? `${chs[0]}~${chs[chs.length - 1]}장 끝 · 불 ${d}` : o.cur >= chs[0] && o.cur <= chs[chs.length - 1] ? `지금 ${o.cur - chs[0] + 1}장` : `불 ${d}`; };
    h += regLab('green', 190, 276, subOf('green', [7, 8, 9])) + regLab('lake', 250, 540, subOf('lake', [4, 5, 6])) + regLab('isle', 200, 604, subOf('isle', [1, 2, 3]));
    h += `<div class="abs w1lab${chOpen(10) ? '' : ' dim'}" data-w="chap" data-c="10" style="left:20px;top:494px;--c:#e9c47c"><b style="color:#f1d396">◆ 1막 매듭 · 군도 4장</b><br>손 + 뒤집기 · 판 91~100${chOpen(10) ? '' : `<br><span style="color:#7f909d">${o.lockText.cross || ''}</span>`}</div>`;
    const node = (c, x, y) => { const C = o.ch[c], R = REG[regOfCh(c)], cur = c === o.cur && C.open;
      return `<div class="w1node${C.open ? '' : ' lockd'}${C.done >= 10 ? ' done' : ''}${cur ? ' cur' : ''}" data-w="chap" data-c="${c}" style="left:${x - 17}px;top:${y - 17}px;--c:${R.col}">${(c - 1) % 3 + 1}</div>`; };
    [1, 2, 3].forEach((c, i) => { h += node(c, ...NODE.isle[i]); });
    [4, 5, 6].forEach((c, i) => { h += node(c, ...NODE.lake[i]); });
    [7, 8, 9].forEach((c, i) => { h += node(c, ...NODE.green[i]); });
    h += `<div class="w1node dia${o.ch[10].open ? '' : ' lockd'}${o.ch[10].done >= 10 ? ' done' : ''}${o.cur === 10 ? ' cur' : ''}" data-w="chap" data-c="10" style="left:${DIAMOND[0] - 17}px;top:${DIAMOND[1] - 17}px;--c:#e9c47c"><i></i></div>`;
    /* 아래 줄: 오늘의 물빛 · 배 일지 · 여행 가방 · 연습장 */
    const D = o.daily, L = o.log;
    h += `<div class="abs w1row" style="left:16px;right:16px;top:712px">
      <span data-w="daily" class="${D.done ? 'ok' : ''}">오늘의 물빛<small>${D.sub}</small></span>
      <span data-w="log" class="${L.open ? '' : 'off'}">배 일지<small>${L.open ? L.sub : '판 10 뒤'}</small></span>
      <span data-w="bag">여행 가방<small>${o.bag} / 10</small></span>
      <span data-w="practice">연습장<small>${o.practice ? o.practice + '개 열림' : '판 10 뒤'}</small></span></div>`;
    const C = o.card;
    h += `<div class="card w1card" data-w="go" style="left:16px;right:16px;top:752px;height:76px"><div class="abs" style="left:16px;top:12px;right:150px"><div class="k" style="color:${C.col || '#8fd3f0'}">${C.kicker}</div>
      <div class="h" style="font-size:19px;margin-top:5px">${C.name}</div><div class="s" style="margin-top:4px;font-size:11.5px">${C.sub}</div></div>
      <div class="w1go" data-w="go">${C.btn}</div></div>`;
    return h;
  }

  /* ================= 지역 해도 (장 3칸 + 판 10칸) ================= */
  /* o = { reg, chapters: [null, { n, open, done, stars, boss }×10], sel, lv: [{ n, open, stars, next, boss, rest }], lit, regLit } */
  const SPOT = { isle: [[92, 420], [196, 330], [300, 420]], lake: [[92, 330], [196, 420], [300, 330]], green: [[92, 410], [196, 320], [300, 410]], cross: [[196, 380]] };
  function regionBack(reg) {
    const r = rng(reg.length * 13);
    if (reg === 'lake') {
      let snow = ''; for (let i = 0; i < 40; i++) snow += `<circle cx="${r() * 390}" cy="${380 + r() * 180}" r="${.6 + r() * 1.2}" fill="#fff" opacity="${.15 + r() * .35}"/>`;
      return `<linearGradient id="rsk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2532"/><stop offset="1" stop-color="#b98a5f"/></linearGradient><linearGradient id="rdp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173350"/><stop offset="1" stop-color="#0a1522"/></linearGradient>
        </defs><rect width="390" height="844" fill="#0b131b"/><rect y="66" width="390" height="309" fill="url(#rsk)" opacity=".75"/><rect y="375" width="390" height="185" fill="url(#rdp)"/>${snow}
        <path d="M0 340L50 322L110 334L170 312L240 330L300 316L390 334V375H0Z" fill="#26323d" opacity=".8"/><path d="M0 410L50 428L110 416L170 438L240 420L300 434L390 416V375H0Z" fill="#0f2236" opacity=".9"/>
        <rect y="374" width="390" height="2.5" fill="#e3eef6" opacity=".6"/><defs>`;
    }
    if (reg === 'green') {
      let panes = ''; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const x = 8 + i * 42, y = 80 + j * 68, o = .05 + r() * .12; panes += `<rect x="${x}" y="${y}" width="38" height="64" rx="6" fill="${['#c7a0f0', '#e9c47c', '#8fd3f0', '#f28fb0'][Math.floor(r() * 4)]}" opacity="${o}"/>`; }
      return `</defs><rect width="390" height="844" fill="#0d0f16"/><g>${panes}</g><rect y="66" width="390" height="494" fill="#14101c" opacity=".55"/><path d="M0 560Q195 470 390 560" fill="#2a1e1a" opacity=".6"/><defs>`;
    }
    let g = ''; for (let x = 0; x <= 390; x += 39) g += `<path d="M${x} 66V560" />`; for (let y = 66; y <= 560; y += 42) g += `<path d="M0 ${y}H390" />`;
    return `<radialGradient id="sea" cx=".5" cy=".55" r=".75"><stop offset="0" stop-color="#173246"/><stop offset="1" stop-color="#0a1620"/></radialGradient></defs>
      <rect width="390" height="844" fill="#0b131b"/><rect y="66" width="390" height="494" fill="url(#sea)"/><g stroke="#cdb787" stroke-width=".6" opacity=".14" fill="none">${g}</g><defs>`;
  }
  function regionMap(o) {
    const R = REG[o.reg], spots = SPOT[o.reg], bg = art().bg(R.bg);
    let h = `<svg class="abs" style="left:0;top:0" width="390" height="844"><defs>${defs()}${regionBack(o.reg)}</defs>${bg ? `<image href="${bg}" x="0" y="66" width="390" height="494" preserveAspectRatio="xMidYMid slice" opacity=".9"/><rect y="66" width="390" height="494" fill="#0b131b" opacity=".25"/>` : ''}`;
    for (let i = 0; i < spots.length - 1; i++) { const [x1, y1] = spots[i], [x2, y2] = spots[i + 1], on = o.chapters[R.chs[i]].done >= 10; h += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${on ? R.col : '#5d6b77'}" stroke-width="1.8" stroke-dasharray="4 5" opacity="${on ? .9 : .5}"/>`; }
    h += `</svg>`;
    R.chs.forEach((c, i) => {
      const [x, y] = spots[i], C = o.chapters[c], sel = c === o.sel, w = sel ? 46 : 38;
      h += `<div class="w1isl${sel ? ' sel' : ''}${C.open ? '' : ' lockd'}" data-w="chap" data-c="${c}" style="left:${x - 40}px;top:${y - 40}px;--c:${R.col}">
        ${tile(C.open ? CH[c].f : -1, 40 - w / 2, 40 - w * .62, w, C.open ? '' : 'opacity:.6')}
        <div class="wil">${chL(c)}${C.boss ? ' ◆' : ''}</div><div class="wis">${C.open ? `${C.done}/10` : '잠김'}</div>${C.done >= 10 ? '<i class="lit"></i>' : ''}</div>`;
    });
    h += `<div class="ico" data-w="world" style="left:16px;top:16px">${ICO.back}</div><div class="ico" data-w="bag" style="right:16px;top:16px">${ICO.book}</div>`;
    h += `<div class="abs shadowtxt" style="left:0;right:0;top:22px;text-align:center;pointer-events:none"><div class="k" style="color:${R.col}">${R.no} · 1막</div><div style="font:900 17px/1.3 P;color:#fff4df;margin-top:3px">${R.name}</div></div>`;
    h += `<div class="abs shadowtxt" style="left:20px;top:82px"><div style="font:900 13.5px/1.2 P;color:${R.col}">켜진 불 ${o.regLit} / ${R.chs.length * 10}</div><div class="s" style="font-size:11px;margin-top:2px">${R.mode}</div></div>`;
    const C = o.chapters[o.sel], CC = CH[o.sel];
    let st = 0; for (const l of o.lv) st += l.stars;
    h += `<div class="card" style="left:20px;right:20px;top:568px;height:96px">${tile(CC.f, 16, 18, 46)}
      <div class="abs" style="left:78px;top:14px;right:14px"><div class="k" style="color:${R.col}">${o.reg === 'cross' ? '1막 매듭 · 군도 4장' : R.name + ' · ' + chL(o.sel)}${C.boss ? ' · 보스' : ''}</div><div class="h" style="font-size:19px;margin-top:4px">${CC.name}</div>
        <div class="s" style="margin-top:4px">${CC.mech}</div></div><div class="abs s" style="right:16px;top:16px">${star(1)} ${st} / 30</div></div>`;
    h += `<div class="wlvs">${o.lv.map(l => `<div class="wlv${l.open ? '' : ' lockd'}${l.next ? ' next' : ''}${l.boss ? ' boss' : ''}${l.rest ? ' rest' : ''}" data-w="lv" data-n="${l.n}">
       <div class="no${l.n >= 100 ? " n3" : ""}">${l.open ? l.n : lock("#6f7f8c", 12)}</div><div class="st">${l.open ? [0, 1, 2].map(i => star(i < l.stars, 9)).join('') : ''}</div></div>`).join('')}</div>`;
    const nx = o.lv.find(l => l.next) || o.lv.find(l => l.open && !l.stars);
    h += `<div class="wbtn" data-w="chgo" style="left:20px;right:20px;top:766px;height:56px"><b>${C.open ? '출항' : '잠김'}</b><i>${!C.open ? '앞 장을 마치면 열려요' : nx ? `${chL(o.sel)} · 판 ${nx.n}` : `${chL(o.sel)} · 다시 하기`}</i></div>`;
    /* 장 끝 장면 다시 보기: 지도 오른쪽 위(켜진 불 맞은편) — 12-05 테스터: 예전 자리(판 칸 줄과 같은 높이 676px)는 7~10 판 칸 위에 겹쳤음 */
    if (o.replay) h += `<div class="abs w1replay" data-w="replay" data-c="${o.sel}" style="right:20px;top:84px"><svg viewBox="0 0 16 16" width="12" height="12"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.4 5.2L11 8L6.4 10.8Z" fill="currentColor"/></svg><span>${chL(o.sel)} 끝 장면 다시 보기</span></div>`;
    return h;
  }

  /* ================= 장 끝 장면(D · 한 컷 두 줄) ================= */
  function motif(ch, r) {
    const reg = regOfCh(ch);
    const waves = [0, 1, 2, 3].map(i => `<path d="M${60 + i * 6} ${410 + i * 12}q20 -8 40 0t40 0t40 0t40 0t40 0t40 0" fill="none" stroke="#7fb3c7" stroke-width="1.4" opacity="${.5 - i * .1}"/>`).join('');
    const tower = (x, y, on, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-8 0L-5 -54H5L8 0Z" fill="#cfc2a6"/><path d="M-5 -40H5M-6 -22H6" stroke="#9a3d2e" stroke-width="5"/><rect x="-7" y="-64" width="14" height="10" fill="#26323d"/><path d="M-9 -64L0 -74L9 -64Z" fill="#3a4652"/>${on ? `<circle class="wlamp" cy="-59" r="5" fill="#ffd27a" filter="url(#wg)"/><path d="M0 -59L-70 -80V-38Z" fill="#ffe7a6" opacity=".12"/>` : ''}</g>`;
    const isle = `<path d="M80 300C110 270 160 262 196 268C232 262 286 272 312 304C330 330 312 372 270 384C236 394 214 380 196 384C170 392 130 396 104 374C76 352 64 322 80 300Z" fill="#2a3832" stroke="#cdb787" stroke-width="1.2" stroke-opacity=".6"/>`;
    const surf = `<rect x="40" y="330" width="310" height="2" fill="#e3eef6" opacity=".6"/>`;
    const lamp = (x, y, k) => `<circle class="wlamp" cx="${x}" cy="${y}" r="${k}" fill="#ffd27a" filter="url(#wg)"/>`;
    if (reg === 'isle' || ch === 10) {
      if (ch === 1) return isle + waves + tower(196, 330, 1, 1.2) + lamp(196, 440, 3);
      if (ch === 2) return isle + waves + tower(140, 330, 1) + tower(256, 330, 1) + `<path d="M140 270Q198 240 256 270" stroke="#e9c47c" stroke-width="1.6" stroke-dasharray="4 5" fill="none"/>`;
      if (ch === 3) return waves + [110, 170, 230, 290].map((x, i) => `<g transform="translate(${x} 340)"><path d="M0 -40V0M-10 -8Q0 4 10 -8" stroke="#9aa6b0" stroke-width="2.4" fill="none"/><circle cy="-44" r="4" fill="none" stroke="#9aa6b0" stroke-width="2"/></g>`).join('') + `<path d="M70 250L320 250" stroke="#e9c47c" stroke-dasharray="3 5" opacity=".5"/>`;
      return surf + `<g transform="translate(196 300)"><rect x="-22" y="-22" width="44" height="40" rx="6" fill="#3a3326" stroke="#cdb787" stroke-opacity=".6"/></g><g transform="translate(196 370)" opacity=".6"><rect x="-22" y="-18" width="44" height="40" rx="6" fill="#1d3550" stroke="#9fd6f5" stroke-opacity=".6"/></g>` + lamp(250, 400, 4);
    }
    if (reg === 'lake') {
      let snow = ''; for (let i = 0; i < 26; i++) snow += `<circle class="wsnow" cx="${50 + r() * 290}" cy="${340 + r() * 110}" r="${.8 + r()}" fill="#fff" opacity=".4"/>`;
      const town = (y, flip) => [0, 1, 2, 3, 4].map(i => { const x = 80 + i * 50, hh = 18 + (i * 7) % 14; return flip ? `<path d="M${x} ${y}V${y + hh}L${x + 12} ${y + hh + 10}L${x + 24} ${y + hh}V${y}Z" fill="#1b3149"/>` : `<path d="M${x} ${y}V${y - hh}L${x + 12} ${y - hh - 10}L${x + 24} ${y - hh}V${y}Z" fill="#2a3540"/>`; }).join('');
      return town(330, 0) + surf + town(332, 1) + snow + (ch === 5 ? lamp(200, 400, 4) + lamp(214, 400, 4) : ch === 6 ? `<path d="M60 336L330 340" stroke="#fff" stroke-width="1" opacity=".5" stroke-dasharray="2 3"/>` : lamp(250, 410, 4));
    }
    const pane = (x, y, c, o) => `<rect x="${x}" y="${y}" width="46" height="70" rx="20" fill="${c}" opacity="${o}" stroke="#cdb787" stroke-opacity=".5"/>`;
    return `<path d="M90 400V250A106 80 0 0 1 302 250V400Z" fill="#1a1622" stroke="#cdb787" stroke-opacity=".5"/>` + [0, 1, 2].map(i => pane(110 + i * 58, 270, ch === 9 ? ['#f6b947', '#5a88ec', '#c477d6'][i] : '#3a3044', ch === 9 ? .6 : .9)).join('') + (ch === 8 ? `<circle cx="196" cy="300" r="12" fill="#f3ead7" opacity=".3"/>` : '');
  }
  /* 장 끝 장면 그림 = 1막 원화 한 장의 한 부분(장 글과 맞는 순간) · [폴더, 컷 번호 또는 바탕 이름, 초점 x% y%, 확대 시작]
     12-05 대표 제보: 4장 끝(판 100)이 코드 도형 두 개만 있어 미완성처럼 보임 → 모든 장 끝을 원화 액자로 · 원화를 못 읽으면 코드 그림(motif)이 그 자리에 남음 */
  const SCENE_ART = {
    1: ['cut', 'CS-00/3', '50% 64%'], 2: ['cut', 'CS-01/1', '50% 34%'], 3: ['bg', 'isles', '50% 22%'],
    4: ['cut', 'CS-02/1', '50% 74%'], 5: ['cut', 'CS-02/2', '50% 50%'], 6: ['bg', 'lake', '50% 80%'],
    7: ['bg', 'green', '50% 48%'], 8: ['cut', 'CS-05/1', '50% 30%'], 9: ['cut', 'CS-04/2', '58% 34%'],
    10: ['cut', 'CS-10/2', '50% 46%'] };
  const sceneSrc = ch => { const a = SCENE_ART[ch]; if (!a) return null; return a[0] === 'bg' ? `assets/bg/${a[1]}.webp` : `assets/cut/${a[1]}_full.webp`; };
  /* 액자 자리(앱 좌표) — 판 카드 안 위쪽 · 글은 그 아래 일지 줄 위 */
  const FR = { x: 38, y: 142, w: 314, h: 350 };
  function scene(ch, o) {
    const lines = endLines(ch), R = REG[regOfCh(ch)], r = rng(ch * 7), src = sceneSrc(ch), A = SCENE_ART[ch];
    let rule = ''; for (let y = 542; y < 630; y += 30) rule += `<path d="M44 ${y}H346" />`;
    let motes = ''; for (let i = 0; i < 7; i++) motes += `<i style="left:${(8 + r() * 84).toFixed(1)}%;top:${(30 + r() * 60).toFixed(1)}%;animation-delay:${(-r() * 7).toFixed(2)}s;animation-duration:${(6 + r() * 4).toFixed(1)}s"></i>`;
    let h = `<div class="abs" style="inset:0;background:radial-gradient(90% 60% at 50% 40%,#1d2a33,#0a1015 75%)"></div>
     <div class="abs wpage" style="left:22px;right:22px;top:76px;height:560px;border-radius:10px;background:linear-gradient(180deg,#1f2b34,#18222a);box-shadow:0 20px 40px rgba(0,0,0,.5),inset 0 0 0 1px rgba(205,183,135,.25)"></div>
     <svg class="abs" style="left:0;top:0;pointer-events:none" width="390" height="844"><g stroke="#cdb787" stroke-width=".7" opacity=".12">${rule}</g></svg>`;
    /* 액자: 아래 = 코드 그림(원화를 못 읽을 때 보임) · 위 = 원화(천천히 다가감) · 물빛 결 · 떠다니는 빛 · 금 테 */
    h += `<div class="abs wart${o && o.lite ? ' lite' : ''}${src ? '' : ' noart'}" style="left:${FR.x}px;top:${FR.y}px;width:${FR.w}px;height:${FR.h}px;--c:${R.col}">
      <svg class="wmotif" width="${FR.w}" height="${FR.h}" viewBox="${FR.x} ${FR.y + 80} ${FR.w} ${FR.h}"><defs>${defs()}</defs>${motif(ch, r)}</svg>
      ${src ? `<img class="wimg" src="${src}" alt="" draggable="false" style="object-position:${A[2]}" onload="this.classList.add('on')" onerror="this.parentNode.classList.add('noart');this.remove()">` : ''}
      <b class="wshade"></b><b class="wsheen"></b><span class="wmotes">${motes}</span><b class="wedge"></b></div>`;
    h += `<div class="skip" data-w="sceneskip">닫기</div>`;
    h += `<div class="abs" style="left:44px;top:96px"><div class="k" style="color:${R.col}">${R.name} · ${chL(ch)} 끝</div><div style="font:800 12px/1.3 P;color:#8c9aa6;margin-top:4px">${CH[ch].name}</div></div>`;
    h += `<div class="abs wfade" style="left:44px;right:44px;top:510px"><div style="font:800 17px/1.62 P;color:#f3ead7;word-break:keep-all">${lines[0]}<br><span style="color:#cdb787">${lines[1] || ''}</span></div></div>`;
    if (o && o.reward) h += `<div class="abs" style="left:0;right:0;top:672px;text-align:center"><span class="wchip g">${o.reward}</span>${o.item ? `<div class="s" style="margin-top:8px;font-size:12px;color:#c9b99a;padding:0 40px;word-break:keep-all">${o.item}</div>` : ''}</div>`;
    h += `<div class="wbtn" data-w="scenenext" style="left:70px;right:70px;top:752px;height:54px"><b>${(o && o.btn) || '해도로'}</b></div>`;
    return h;
  }

  /* ================= 새 방식 카드(판 31 · 61 · 91 앞 — 컷씬 끝에 붙거나 혼자 뜸) ================= */
  const CARD0 = { lake: { title: '뒤집기 · 수면 건너기', desc: '손이 없어요. 물에 담근 짐은 짝 그림으로 뒤집혀요.' }, green: { title: '추리 · 그을음 읽기', desc: '그을린 조각엔 색만 비쳐요. 찍지 않아도 풀려요.' }, cross: { title: '건넴 · 손과 수면', desc: '배 세 자리가 돌아왔어요. 이제 손에서도 뒤집어요.' } };
  function modeCard(kind, inCut) {
    const c = Object.assign({}, CARD0[kind], (S1().modeCards || {})[kind] || {});
    const col = kind === 'lake' ? '#8fd3f0' : kind === 'green' ? '#c7a0f0' : '#e9c47c';
    const pic = kind === 'lake' ? tile(0, 0, 0, 52, 'position:absolute;left:8px;top:0') + `<i class="w1surf"></i>` + tile(1, 0, 0, 52, 'position:absolute;left:8px;top:62px;opacity:.85')
      : kind === 'green' ? `<div style="position:absolute;left:8px;top:16px">${tile(-1, 0, 0, 52, 'position:relative')}</div><i class="w1lead"></i>`
        : tile(6, 0, 0, 46, 'position:absolute;left:0;top:22px') + `<span class="w1arrow">⟳</span>` + tile(7, 0, 0, 46, 'position:absolute;left:58px;top:22px;opacity:.85');
    return `<div class="w1mode${inCut ? ' incut' : ''}" style="--c:${col}"><div class="tag">새 방식 · ${c.title.split(' · ')[0]}</div><div class="mt">${c.desc}</div><div class="pic">${pic}</div>${inCut ? '' : `<div class="wbtn" data-w="cardgo" style="position:relative;left:0;top:18px;height:52px"><b>시작</b><i>${c.title}</i></div>`}</div>`;
  }

  window.WORLD1 = { REG, CH, regOfCh, routeMap, regionMap, scene, modeCard, endLines, itemOf, SCENE_ART, sceneSrc };
})();
