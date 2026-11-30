/* 플립사이드 컷씬 엔진 (1막 · 2026-11-30 · cutscenes.md 3절 'H5 움직임 · 용량 · 저사양')
   영상이 아니라 '그림 레이어 + 코드 움직임': 하늘 · 먼 곳 · 가까운 곳 · 물(webp 투명 3~4장)을 4~8px 천천히 패럴랙스 · 빛 레이어 · 물 레이어만 캔버스 물결(줄마다 가로 흔들기)
   · 실제 게임 타일(tiles.js 구운 그림)이 CSS 3D 로 뒤집힘 · 컷 사이 = 판이 도는 전환(Y축 180°) · 글은 한 줄씩 0.25초 · 탭 = 글 다 보기 → 다음 컷 · 건너뛰기 언제나
   원화: assets/cut/manifest.json 에 있는 레이어만 씀(없으면 코드 아트) · 저사양(첫 컷 1초 평균 45fps 아래 · prefers-reduced-motion · 설정 '가벼운 연출') = 패럴랙스 · 물결 · 입자 끔 + 합친 그림(full) 느린 확대
   글: SCRIPT1.cuts(작가 세션) → 없으면 아래 뼈대
   window.CUT.play(el, id, { done(skipped), card, lite, from, replay }) · CUT.stop() */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search), FAST = Q.get('fast') === '1';
  const SPD = FAST ? 0.05 : 1;
  /* ---------- 원화 목록(manifest) — 원화 세션이 넣으면 읽음 ---------- */
  const ART = { m: null, bg: () => null, map: () => null, cut: () => null };
  window.FSART = ART;
  const base = 'assets/';
  ART.ready = fetch(base + 'cut/manifest.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(m => {
    if (!m) return; ART.m = m;
    const bg = new Set(m.bg || []), maps = new Set(m.maps || (Array.isArray(m.map) ? m.map : [])), mapStr = typeof m.map === 'string' ? m.map : null;
    ART.bg = name => (bg.has(name) ? `${base}bg/${name}.webp` : null);
    ART.map = name => (maps.has(name) ? `${base}map/${name}.webp` : mapStr && mapStr.replace(/\.webp$/, '') === name ? `${base}map/${mapStr}` : null);
    ART.cut = (id, n) => {
      /* 맨 위 목록 모양이 레이어 순서(아래 sky → 위 near)를 지킴 → 먼저 · 없으면 cuts 모양 */
      let L = null;
      if (Array.isArray(m[id])) { const c = m[id].find(x => x.n === n); if (c) L = (c.layers || []).concat(c.full ? ['full'] : []); }
      if (!L && m.cuts && m.cuts[id]) L = m.cuts[id][String(n)];
      return L && L.length ? L.map(l => ({ l, src: `${base}cut/${id}/${n}_${l}.webp` })) : null;
    };
    if (window.__fs && window.__fs.scr && /world|region/.test(window.__fs.scr)) window.__fs.show(window.__fs.scr);
  }).catch(() => { /* 원화 없음 → 코드 아트 */ });

  /* ---------- 뼈대 글(작가 글이 없을 때) ---------- */
  const L0 = (t, who, small) => ({ text: t, who: who || '', size: small ? 'small' : undefined });
  const SKEL = {
    'CS-00': [{ lines: [L0('세상은 한 장의 판이었다.'), L0('저녁마다 돌아, 밤과 낮을 나눠 가졌다.')] }, { lines: [L0('삼십 년 전, 두 사람이 손을 놓았다.'), L0('판은 반쯤 돈 채 멈췄다.')] },
      { lines: [L0('쪼개진 섬 사이로 배 한 척이 나선다.'), L0('물 아래서 등불이 깜박였다.', '', 1)], tutorial: ['배 세 자리에 짐을 실어요.', '같은 그림 셋이 모이면 한 배로 떠나요.'] }],
    'CS-01': [{ lines: [L0('닻이 오르고, 섬마다 불이 켜졌다.')] }, { lines: [L0('그물에 젖은 해도 한 조각이 걸렸다.'), L0('섬 너머에, 호수가 그려져 있었다.')] }],
    'CS-02': [{ lines: [L0('호수 아래에도 마을이 있었다.')] }, { lines: [L0('물에 놓친 해가, 아래에서 달로 떴다.'), L0('그쪽은 아직 저녁인가요?', '등불지기')] }],
    'CS-03': [{ lines: [L0('아래 부두 시간표, 마지막 배 칸.')] }, { lines: [L0('수면에 얇은 얼음이 끼기 시작했다.')] }],
    'CS-04': [{ lines: [L0('언덕 위, 그을린 온실.')] }, { lines: [L0('닦은 자리만 색이 살아났다.')] }],
    'CS-05': [{ lines: [L0('창 하나가 다 읽혔다.')] }, { lines: [L0('잠깐만 머물자.')] }],
    'CS-10': [{ lines: [L0('마지막 짐 하나를, 수면에 담근다.')] }, { lines: [L0('짐은 뒤집히며 내려가, 손에 닿았다.')] }, { lines: [L0('수면 한 겹을 두고, 처음 마주 본다.')] }, { lines: [L0('등대에서 만나요.', '등불지기')] }, { lines: [L0('지도 한가운데, 먼 불 하나가 켜졌다.')] }],
  };
  const KICK = { 'CS-00': '프롤로그', 'CS-01': '1부 · 뒤집힌 군도', 'CS-02': '2부 · 거울 호수', 'CS-03': '2부 · 거울 호수', 'CS-04': '3부 · 유리 온실', 'CS-05': '3부 · 유리 온실', 'CS-10': '1막 매듭' };
  /* 컷마다 코드 아트 장면 · 움직임 종류 */
  const SCENE = { 'CS-00': ['board', 'axis', 'boat'], 'CS-01': ['isles', 'chart'], 'CS-02': ['lakeTown', 'sunDrop'], 'CS-03': ['timetable', 'ice'], 'CS-04': ['greenhouse', 'wipe'], 'CS-05': ['window', 'memo'], 'CS-10': ['boatLast', 'handoff', 'split', 'lamp2', 'mapOut'] };

  /* ---------- 코드 아트 레이어(하늘 · 먼 곳 · 가까운 곳 · 물) ---------- */
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const svgL = (cls, body, defs) => `<svg class="cl ${cls}" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice"><defs>${defs || ''}<filter id="cg"><feGaussianBlur stdDeviation="2"/></filter></defs>${body}</svg>`;
  function stars(n, y0, y1, seed) { const r = rng(seed); let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${r() * 390}" cy="${y0 + r() * (y1 - y0)}" r="${.5 + r() * 1.2}" fill="#dce9f6" opacity="${.25 + r() * .55}"/>`; return s; }
  function snow(n, y0, y1, seed) { const r = rng(seed); let s = ''; for (let i = 0; i < n; i++) s += `<circle class="csnow" style="animation-delay:${-r() * 6}s" cx="${r() * 390}" cy="${y0 + r() * (y1 - y0)}" r="${.8 + r() * 1.6}" fill="#fff" opacity="${.3 + r() * .5}"/>`; return s; }
  const SURF = 470;
  const goldSky = `<linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141e29"/><stop offset=".55" stop-color="#43505a"/><stop offset="1" stop-color="#d09a62"/></linearGradient><linearGradient id="dp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17324c"/><stop offset=".6" stop-color="#0a1828"/><stop offset="1" stop-color="#050b13"/></linearGradient>`;
  const tower = (x, y, on, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M-8 0L-5 -54H5L8 0Z" fill="#cfc2a6"/><path d="M-5 -40H5M-6 -22H6" stroke="#9a3d2e" stroke-width="5"/><rect x="-7" y="-64" width="14" height="10" fill="#26323d"/><path d="M-9 -64L0 -74L9 -64Z" fill="#3a4652"/>${on ? `<circle class="clamp" cy="-59" r="5" fill="#ffd27a" filter="url(#cg)"/>` : ''}</g>`;
  const town = (y, flip, col) => [0, 1, 2, 3, 4, 5, 6].map(i => { const x = 20 + i * 52, hh = 26 + (i * 11) % 22; return flip ? `<path d="M${x} ${y}V${y + hh}L${x + 16} ${y + hh + 14}L${x + 32} ${y + hh}V${y}Z" fill="${col}"/><rect x="${x + 11}" y="${y + 8}" width="8" height="8" fill="#ffd27a" opacity=".55"/>` : `<path d="M${x} ${y}V${y - hh}L${x + 16} ${y - hh - 14}L${x + 32} ${y - hh}V${y}Z" fill="${col}"/><rect x="${x + 11}" y="${y - 16}" width="8" height="8" fill="#ffd27a" opacity=".7"/>`; }).join('');
  const boat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M-60 0Q0 22 60 0L50 14Q0 30 -50 14Z" fill="#1a232c"/><rect x="-30" y="-16" width="20" height="16" fill="#5a4630"/><rect x="-6" y="-16" width="20" height="16" fill="#6a5338"/><rect x="18" y="-14" width="18" height="14" fill="#5a4630"/><circle cx="-44" cy="-22" r="6" fill="#1a232c"/><path d="M-44 -16L-46 0" stroke="#1a232c" stroke-width="6"/></g>`;
  function layers(kind) {
    const sky = goldSky;
    switch (kind) {
      case 'board': return [svgL('sky', `<rect width="390" height="844" fill="#070c14"/>${stars(120, 0, 844, 3)}`), svgL('near', `<ellipse cx="195" cy="600" rx="150" ry="16" fill="#ffe7a6" opacity=".18" filter="url(#cg)"/>`)];
      case 'axis': return [svgL('sky', `<path d="M0 0H390L0 844Z" fill="#6b4a2a"/><path d="M390 0V844H0Z" fill="#1d3550"/>${snow(60, 0, 844, 5)}`, ''), svgL('near', `<path d="M70 520Q140 470 186 480L188 492Q140 490 80 540Z" fill="#e7c9a0"/><path d="M320 520Q250 470 204 480L202 492Q250 490 310 540Z" fill="#a9c7e0"/><rect class="cband" x="186" y="478" width="18" height="20" rx="6" fill="#fff4cf" opacity=".9" filter="url(#cg)"/>`)];
      case 'boat': case 'boatLast': return [svgL('sky', `<rect width="390" height="${SURF}" fill="url(#gs)"/><rect y="${SURF}" width="390" height="${844 - SURF}" fill="url(#dp)"/>${stars(50, SURF + 20, 840, 7)}`, sky),
        svgL('far', `<path d="M0 ${SURF - 40}L60 ${SURF - 80}L120 ${SURF - 50}L190 ${SURF - 96}L260 ${SURF - 58}L330 ${SURF - 86}L390 ${SURF - 60}V${SURF}H0Z" fill="#2a3540"/>`),
        svgL('near', `${boat(200, SURF - 6, 1.3)}<g opacity=".9"><rect x="70" y="${SURF + 150}" width="200" height="12" fill="#cfd8e0" opacity=".5"/><circle class="clamp blink" cx="230" cy="${SURF + 120}" r="6" fill="#ffd27a" filter="url(#cg)"/><path d="M226 ${SURF + 126}V${SURF + 170}" stroke="#2a3b4c" stroke-width="6"/></g>${snow(40, SURF + 10, 840, 9)}`),
        svgL('water', `<rect y="${SURF - 1}" width="390" height="3" fill="#e3eef6" opacity=".7"/>${[0, 1, 2, 3, 4].map(i => `<path class="cwave" style="animation-delay:${-i * .7}s" d="M0 ${SURF + 8 + i * 9}q30 -5 60 0t60 0t60 0t60 0t60 0t60 0t60 0" fill="none" stroke="#9fd6f5" stroke-width="1.2" opacity="${.45 - i * .07}"/>`).join('')}`)];
      case 'isles': return [svgL('sky', `<rect width="390" height="844" fill="url(#gs)"/>`, sky), svgL('far', [60, 140, 230, 320].map((x, i) => `<path d="M${x - 40} 520Q${x} ${470 - i * 6} ${x + 40} 520Z" fill="#26323d"/>${tower(x, 500 - i * 4, 1, .7)}`).join('') + `<path class="cline" d="M60 452L140 446L230 440L320 436" stroke="#ffe7a6" stroke-width="2" stroke-dasharray="4 5" fill="none"/>`), svgL('water', `<rect y="520" width="390" height="324" fill="#0e2234"/>`)];
      case 'chart': return [svgL('sky', `<rect width="390" height="844" fill="#101a22"/>`), svgL('near', `<g transform="rotate(-4 195 420)"><rect x="50" y="250" width="290" height="330" rx="6" fill="#cdbf9c"/><path d="M80 300Q140 280 200 320T320 300" stroke="#7a6648" stroke-width="2" fill="none"/><ellipse class="cfade" cx="250" cy="430" rx="60" ry="34" fill="none" stroke="#3d6c8c" stroke-width="2.4"/><text x="236" y="436" font-family="P" font-weight="800" font-size="14" fill="#3d6c8c" class="cfade">호수</text><path d="M290 560L330 548" stroke="#6b5a42" stroke-width="2"/></g>`)];
      case 'lakeTown': return [svgL('sky', `<rect width="390" height="${SURF}" fill="url(#gs)"/><rect y="${SURF}" width="390" height="${844 - SURF}" fill="url(#dp)"/>`, sky), svgL('far', town(SURF, 0, '#2c3742')), svgL('water', `<g class="cripple">${town(SURF + 2, 1, '#1b3149')}</g>${snow(50, SURF + 10, 840, 4)}<rect y="${SURF - 1}" width="390" height="3" fill="#e3eef6" opacity=".7"/><path d="M200 760a30 30 0 1 0 1 0" fill="none"/><circle cx="110" cy="720" r="22" fill="#e9e2c4" opacity=".85"/><circle cx="120" cy="714" r="20" fill="#0a1828"/>`)];
      case 'sunDrop': return [svgL('sky', `<rect width="390" height="${SURF}" fill="url(#gs)"/><rect y="${SURF}" width="390" height="${844 - SURF}" fill="url(#dp)"/>${snow(40, SURF + 10, 840, 8)}`, sky), svgL('water', `<rect y="${SURF - 1}" width="390" height="3" fill="#e3eef6" opacity=".8"/><circle class="clamp" cx="270" cy="${SURF + 180}" r="6" fill="#ffd27a" filter="url(#cg)"/>`)];
      case 'timetable': return [svgL('sky', `<rect width="390" height="844" fill="#0d1a26"/>`), svgL('near', `<rect x="70" y="260" width="250" height="300" rx="6" fill="#d8ccad"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M95 ${300 + i * 40}H${i === 5 ? 200 : 295}" stroke="#7a6648" stroke-width="${i === 5 ? 3 : 2}" opacity="${i === 5 ? 1 : .55}"/>${i < 5 ? `<path d="M95 ${296 + i * 40}L295 ${304 + i * 40}" stroke="#a04a3a" stroke-width="1.6" opacity=".6"/>` : ''}`).join('')}`)];
      case 'ice': return [svgL('sky', `<rect width="390" height="${SURF}" fill="#1a2532"/><rect y="${SURF}" width="390" height="${844 - SURF}" fill="url(#dp)"/>`, sky), svgL('water', `<rect y="${SURF - 30}" width="390" height="60" fill="#dff1fb" opacity=".25"/><path class="ccrack" d="M0 ${SURF}L70 ${SURF - 10}L120 ${SURF + 8}L190 ${SURF - 6}L250 ${SURF + 10}L320 ${SURF - 4}L390 ${SURF + 6}" stroke="#fff" stroke-width="2" fill="none"/><circle class="clamp blink" cx="200" cy="${SURF + 160}" r="6" fill="#ffd27a" filter="url(#cg)"/>`)];
      case 'greenhouse': return [svgL('sky', `<rect width="390" height="844" fill="url(#gs)"/>`, sky), svgL('far', `<path d="M0 620Q195 520 390 620V844H0Z" fill="#232a22"/>`), svgL('near', `<path d="M110 560V420A85 70 0 0 1 280 420V560Z" fill="#1a1622" stroke="#8a7a5a" stroke-width="2"/>${[0, 1, 2, 3].map(i => `<rect x="${124 + i * 38}" y="430" width="30" height="120" rx="10" fill="#2a2632" stroke="#5a4e3a"/>`).join('')}<circle class="clamp" cx="196" cy="580" r="5" fill="#ff9a4a" filter="url(#cg)"/>`)];
      case 'wipe': return [svgL('sky', `<rect width="390" height="844" fill="#120f18"/>`), svgL('near', `<rect x="70" y="250" width="250" height="360" rx="30" fill="#2a2632" stroke="#8a7a5a" stroke-width="2"/><g class="cwipe">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${90 + (i % 3) * 72}" y="${280 + Math.floor(i / 3) * 150}" width="64" height="136" rx="10" fill="${['#f6b947', '#5a88ec', '#c477d6', '#82cf6c', '#f28fb0', '#33bdb2'][i]}" opacity=".75"/>`).join('')}</g><rect class="csoot" x="70" y="250" width="250" height="360" rx="30" fill="#151a22" opacity=".85"/>`)];
      case 'window': return [svgL('sky', `<rect width="390" height="844" fill="#101420"/>`), svgL('near', `<path d="M90 600V330A105 90 0 0 1 300 330V600Z" fill="#1a1622" stroke="#cdb787" stroke-width="2"/>${[0, 1, 2].map(i => `<rect class="cday" x="${110 + i * 58}" y="350" width="50" height="230" rx="18" fill="${['#f6b947', '#94d8f2', '#f28fb0'][i]}" opacity=".7"/>`).join('')}<circle cx="196" cy="420" r="16" fill="#3a3044"/><path d="M180 470Q196 440 212 470V560H180Z" fill="#3a3044"/>`)];
      case 'memo': return [svgL('sky', `<rect width="390" height="844" fill="#0e1218"/>`), svgL('near', `<g transform="rotate(3 195 420)"><rect x="90" y="330" width="210" height="160" fill="#e9dfc6"/><text x="195" y="410" text-anchor="middle" font-family="P" font-weight="800" font-size="18" fill="#4a3c2a">잠깐만 머물자</text><path d="M200 450Q230 440 250 456" stroke="#4a3c2a" stroke-width="2" fill="none"/><path d="M250 330L300 490" stroke="#0e1218" stroke-width="10"/></g>`)];
      case 'handoff': return [svgL('sky', `<rect width="390" height="844" fill="url(#dp)"/>${snow(50, 0, 844, 12)}`, sky), svgL('water', `<rect y="300" width="390" height="3" fill="#e3eef6" opacity=".7"/><path d="M150 760Q190 690 196 640" stroke="#a9c7e0" stroke-width="16" stroke-linecap="round" fill="none"/>`)];
      case 'split': return [svgL('sky', `<rect width="390" height="422" fill="url(#gs)"/><rect y="422" width="390" height="422" fill="url(#dp)"/>${snow(40, 430, 844, 2)}`, sky), svgL('near', `<g class="cripple"><circle cx="195" cy="300" r="40" fill="#3a2e22"/><path d="M140 422Q195 330 250 422Z" fill="#3a2e22"/><circle cx="195" cy="544" r="40" fill="#1b2f44"/><path d="M140 422Q195 514 250 422Z" fill="#1b2f44"/></g><rect y="420" width="390" height="3" fill="#e3eef6" opacity=".8"/>`)];
      case 'lamp2': return [svgL('sky', `<rect width="390" height="844" fill="#07101a"/>${snow(60, 0, 844, 6)}`), svgL('near', `<circle class="clamp blink2" cx="195" cy="380" r="16" fill="#ffd27a" filter="url(#cg)"/><path d="M195 396V470" stroke="#2a3b4c" stroke-width="8"/>`)];
      case 'mapOut': return [svgL('sky', `<rect width="390" height="844" fill="#0b141c"/>`), svgL('near', `<g class="czoom"><ellipse cx="110" cy="620" rx="70" ry="50" fill="#2a3a2c" stroke="#d6b06a"/><ellipse cx="280" cy="500" rx="70" ry="54" fill="#1f3a55" stroke="#8fd3f0"/><ellipse cx="110" cy="340" rx="70" ry="50" fill="#2d283a" stroke="#b08ad8"/><ellipse cx="290" cy="220" rx="60" ry="40" fill="#152331" stroke="#3d5468"/><path class="cwave" d="M240 220q12 -6 24 0t24 0t24 0" stroke="#7fb3c7" fill="none"/><circle class="clamp" cx="210" cy="140" r="7" fill="#ffd27a" filter="url(#cg)"/><rect x="204" y="146" width="12" height="30" fill="#5d6f80"/></g>`)];
      default: return [svgL('sky', `<rect width="390" height="844" fill="#0b131b"/>`)];
    }
  }
  /* 실제 타일(구운 젤리 그림) 3D 상자 — f 앞면 · b 뒷면 */
  function tile3d(f, b, x, y, w, cls) {
    const TK = window.TK, h = w * 1.08, th = Math.round(w * .16);
    return `<div class="ctile ${cls || ''}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div class="cbox">
      <div class="cfa">${TK.one((f <= 1 ? 'F' : 'f') + f)}</div><div class="cfb">${TK.one((b <= 1 ? 'F' : 'f') + b)}</div>
      <div class="cside" style="width:${th}px;left:${w - th / 2}px;background:${TK.slab(f, b, 0, 0)}"></div></div></div>`;
  }
  function tiles(kind) {
    if (kind === 'board') return tile3d(0, 1, 120, 300, 150, 'spin');
    if (kind === 'axis') return tile3d(0, 1, 145, 160, 100, 'halt');
    if (kind === 'sunDrop') return tile3d(0, 1, 160, 200, 70, 'drop');
    if (kind === 'handoff') return tile3d(6, 7, 160, 200, 70, 'drop');
    if (kind === 'boatLast') return tile3d(4, 5, 250, 380, 50, '');
    return '';
  }

  function tilesOnArt(kind) {
    const t = kind === 'sunDrop' ? tile3d(0, 1, 160, 300, 70, 'onart') : tile3d(6, 7, 160, 380, 70, 'onart');
    return `<div class="cshadow ${kind}"></div>` + t;
  }
  /* ---------- 저사양 판정 ---------- */
  let LITE = null;
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function measure(cb) {
    if (LITE != null) return cb(LITE);
    if (reduce()) { LITE = true; return cb(LITE); }
    let n = 0; const t0 = performance.now();
    const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else { LITE = n < 45; cb(LITE); } };
    requestAnimationFrame(f);
  }

  /* ---------- 물결(원화의 물 레이어만 · 작은 캔버스에서 줄마다 가로 흔들기) ---------- */
  let RAF = 0, ripples = [];
  function rippleLoop() {
    cancelAnimationFrame(RAF);
    const tick = t => { for (const r of ripples) { if (!r.img.complete || !r.img.naturalWidth) continue; const c = r.cv, g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H);
      for (let y = 0; y < H; y += 2) { const dx = Math.sin(y * .06 + t * .002) * 3 * (y / H + .3); g.drawImage(r.img, 0, y * r.img.naturalHeight / H, r.img.naturalWidth, 2 * r.img.naturalHeight / H, dx, y, W, 2); } }
      if (ripples.length) RAF = requestAnimationFrame(tick); };
    RAF = requestAnimationFrame(tick);
  }

  /* ---------- 재생 ---------- */
  let ST = null;
  function stop() { if (ST) { clearTimeout(ST.t); ST.el.removeEventListener('click', ST.on); } ST = null; ripples = []; cancelAnimationFrame(RAF); }
  function cutsOf(id) { const s = window.SCRIPT1 && window.SCRIPT1.cuts && window.SCRIPT1.cuts[id]; return s && s.length ? s : SKEL[id] || []; }
  function frame(id, i, cuts, opt, lite) {
    const c = cuts[i], kind = (SCENE[id] || [])[i] || 'board', art = ART.cut(id, i + 1);
    let pic;
    if (art) {
      const full = art.find(a => a.l === 'full'), ls = art.filter(a => a.l !== 'full');
      if (lite || !ls.length) pic = `<div class="cl kb" style="background:url(${(full || art[0]).src}) center/cover"></div>`;
      else pic = ls.map(a => a.l === 'water' ? `<canvas class="cl water rip" width="390" height="844" data-src="${a.src}"></canvas>` : `<div class="cl ${a.l}" style="background:url(${a.src}) center/cover"></div>`).join('');
    } else pic = layers(kind).join('');
    const tl = (c.lines || []);
    const big = tl.filter(l => !l.who && l.size !== 'small'), small = tl.filter(l => !l.who && l.size === 'small'), said = tl.filter(l => l.who);
    const kick = KICK[id] + (id === 'CS-00' ? ` · ${i + 1} / ${cuts.length}` : '');
    /* 판 = 세계(play.md): 수면을 지나는 짐은 원화 위에도 실제 젤리 타일로 겹침(가운데 아래쪽 · 그림자) */
    const over = art && (kind === 'sunDrop' || kind === 'handoff') ? tilesOnArt(kind) : '';
    let h = `<div class="cpic${lite ? ' lite' : ''}" data-kind="${kind}">${pic}<div class="cl light"></div>${art ? over : tiles(kind)}</div><div class="cshade${art ? ' art' : ''}"></div>`;
    h += `<div class="ckick">${kick}</div><div class="cskip" data-c="skip">건너뛰기</div>`;
    /* 글 자리(시안 cut_prologue1): 첫 큰 글은 위 · 나머지 큰 글(금빛)과 작은 글은 아래 띠에 모음 — 인물 말 · 안내 카드 · 새 방식 카드가 있는 컷은 아래가 차 있어 예전 자리 */
    const busyBottom = said.length || c.tutorial || (opt.card && i === cuts.length - 1);
    const topBig = busyBottom ? big : big.slice(0, 1), botBig = busyBottom ? [] : big.slice(1);
    h += `<div class="ctext">${topBig.map((l, k) => `<div class="cln${k ? ' g' : ''}" style="animation-delay:${(.3 + k * .25) * SPD}s">${l.text}</div>`).join('')}</div>`;
    if (!busyBottom && (botBig.length || small.length)) h += `<div class="cbot">${botBig.map((l, k) => `<div class="cln g" style="animation-delay:${(.7 + k * .25) * SPD}s">${l.text}</div>`).join('')}${small.length ? `<div class="cs" style="animation-delay:${1.1 * SPD}s">${small.map(l => l.text).join('<br>')}</div>` : ''}</div>`;
    else if (small.length) h += `<div class="csmall" style="animation-delay:${(.9) * SPD}s">${small.map(l => l.text).join('<br>')}</div>`;
    if (said.length) h += `<div class="csaid${id === 'CS-10' && i === 3 ? ' center' : ''}">${said.map(l => `<div class="q">“${l.text}”</div><div class="who">— ${l.who}</div>`).join('')}</div>`;
    if (c.tutorial) { const TK = window.TK; h += `<div class="ctut"><div class="k">첫 짐 · 30초</div><div class="c1">${c.tutorial[0]}</div><div class="c2">${c.tutorial[1] || ''}</div><div class="c3">${TK.one('f6')}${TK.one('f6')}<i></i></div></div>`; }
    if (opt.card && i === cuts.length - 1 && window.WORLD1) h += `<div class="ccard">${window.WORLD1.modeCard(opt.card, true)}</div>`;
    h += `<div class="cdots">${cuts.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>`;
    h += `<div class="cnext">${i < cuts.length - 1 ? '눌러서 다음' : opt.card || c.tutorial ? '눌러서 시작' : '눌러서 닫기'}</div>`;
    return h;
  }
  function play(el, id, opt) {
    stop(); opt = opt || {};
    const cuts = cutsOf(id); if (!cuts.length) { opt.done && opt.done(false); return; }
    let i = Math.min(opt.from || 0, cuts.length - 1), shown = 0;
    ST = { el, t: 0, on: null };
    const render = (turn) => {
      const lite = opt.lite || LITE;
      el.innerHTML = `<div class="cutwrap${turn ? ' turn' : ''}${lite ? ' lite' : ''}">${frame(id, i, cuts, opt, lite)}</div>`;
      shown = 0; ripples = [];
      if (!lite) { el.querySelectorAll('canvas.rip').forEach(cv => { const img = new Image(); img.src = cv.dataset.src; ripples.push({ cv, img }); }); if (ripples.length) rippleLoop(); }
      clearTimeout(ST.t); ST.t = setTimeout(() => { shown = 1; const w = el.querySelector('.cutwrap'); if (w) w.classList.add('all'); }, 1500 * SPD);
      if (window.SND) try { window.SND.play(i ? 'flip' : 'reveal', 1); } catch (e) { /* 소리 없음 */ }
    };
    const end = skipped => { const d = opt.done; stop(); d && d(skipped); };
    ST.on = e => {
      if (e.target.closest('[data-c=skip]')) { end(true); return; }
      const w = el.querySelector('.cutwrap');
      if (!shown && w) { shown = 1; w.classList.add('all'); clearTimeout(ST.t); return; }
      if (i < cuts.length - 1) { i++; render(true); } else end(false);
    };
    el.addEventListener('click', ST.on); /* pointerdown 이 아니라 click — 컷씬이 끝나며 바뀐 화면에 손가락 뗀 click 이 떨어지는 '유령 누름' 막기 */
    /* 저사양 판정은 첫 컷을 보여 주면서 1초 잼 → 느리면 그 자리에서 가벼운 연출로 · 원화 목록이 오기 전이면 잠깐(최대 0.7초) 기다림 */
    if (!ART.m && ART.ready && !opt._waited) { let go = false; const g = () => { if (!go && ST && ST.el === el) { go = true; play(el, id, Object.assign({}, opt, { _waited: 1, from: i })); } }; ART.ready.then(g); setTimeout(g, 700); return; }
    render(false);
    if (opt.lite || FAST) LITE = LITE == null ? !!opt.lite || FAST : LITE;
    else measure(lite => { if (lite && ST && ST.el === el) { el.querySelectorAll('.cpic,.cutwrap').forEach(e => e.classList.add('lite')); ripples = []; } });
  }
  window.CUT = { play, stop, cutsOf, get lite() { return LITE; }, SKEL };
})();
