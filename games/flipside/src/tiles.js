/* 플립사이드 타일 — 1안 '젤리 사탕 유리' (대표 11-29 확정 · 시안 team/dev/tasks/261129-flipside-finish/tile_mock)
   전용 그림 한 벌(같은 선 굵기 · 빛은 왼쪽 위)을 SVG 로 그린 뒤, 시작할 때 한 번 캔버스로 구워(비트맵) 판에는 이미지만 놓는다
   굽기 전에는 같은 SVG 를 그대로 보여 줌(시작이 멈추지 않게) → 구워지면 같은 자리의 src 만 바꿈
   TK.face(key) · TK.one(key) = <img> 글 · TK.url(key) · TK.edge(f, b, hid) = 옆면(두께 켜) 배경 · TK.stats = 굽기 시간 */
(function () {
  'use strict';
  const COL = [['#f6b947', '#d4861c', '#a8650f'], ['#a596ec', '#6c5ac4', '#4a3c98'], ['#f2684a', '#c73b25', '#97291a'], ['#33bdb2', '#15867f', '#0d5f5a'],
    ['#f28fb0', '#c9577e', '#9a3d5e'], ['#94d8f2', '#4ea4d0', '#2f7aa3'], ['#c477d6', '#8b3ea2', '#64297a'], ['#5a88ec', '#2c52bb', '#1d398a'],
    ['#82cf6c', '#479a39', '#2f7126'], ['#d18a45', '#9b5520', '#6f3a12']];
  const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const W = '#ffffff', K = '#000000';

  /* ---------- 전용 일러스트 세트 (100 × 100 · 가운데 50,50) ----------
     body = 바탕 실루엣(칠 · 굵은 선) · acc = 둘째 색 조각 · line = 안쪽 결 선(같은 굵기) · dot = 눈 같은 작은 점
     짝은 같은 실루엣 집안: 원반 → 초승달 · 불꽃 방울 → 물방울(튀는 불티 ↔ 물보라) · 꽃잎 5 → 결정 6 · 새 ↔ 물에 비친 물고기 · 두 잎 → 떨어진 한 잎 */
  const circ = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  const star4 = (x, y, R, r) => `M${x} ${y - R}Q${x + r} ${y - r} ${x + R} ${y}Q${x + r} ${y + r} ${x} ${y + R}Q${x - r} ${y + r} ${x - R} ${y}Q${x - r} ${y - r} ${x} ${y - R}Z`;
  const rot = (d, a) => ({ d, rot: a });
  function sunRays() {
    const out = [];
    for (let i = 0; i < 12; i++) {
      const a = i * 30, long = i % 2 === 0, r0 = 25, r1 = long ? 42 : 35, w = long ? 5 : 3.8;
      out.push(rot(`M${50 - w} ${50 - r0}Q50 ${50 - r1 - 3} ${50 + w} ${50 - r0}Z`, a));
    }
    return out;
  }
  function petals() {
    const out = [];
    for (let i = 0; i < 5; i++) out.push(rot('M50 50C38 42 33 24 43 16C46.5 14.5 49 16.5 50 20C51 16.5 53.5 14.5 57 16C67 24 62 42 50 50Z', i * 72));
    return out;
  }
  function arms() {
    const out = [];
    for (let i = 0; i < 6; i++) out.push(rot('M50 50L50 16M50 33L41 25.5M50 33L59 25.5M50 23.5L44.5 18.5M50 23.5L55.5 18.5', i * 60));
    return out;
  }
  const ICON = [
    { /* 해 */ body: [{ d: circ(50, 50, 21) }, ...sunRays()], acc: [{ d: circ(50, 50, 12.5) }], line: [circ(50, 50, 16.8)], dot: [] },
    { /* 달 */ body: [{ d: 'M42.81 22.46A30 30 0 1 0 76.41 61.64A26 26 0 0 1 42.81 22.46Z' }, { d: star4(77, 23, 8, 2.2) }, { d: star4(86, 40, 4.5, 1.3) }],
      acc: [{ d: circ(32, 58, 5.2) }, { d: circ(45, 73, 3.6) }, { d: circ(29, 43, 2.8) }], line: ['M26.4 44.1A23 23 0 0 0 40.1 73.6'], dot: [] },
    { /* 불 */ body: [{ d: 'M50 12C58 28 76 38 76 60C76 76 64 88 50 88C36 88 24 76 24 60C24 48 30 40 36 34C37 42 40 47 45 49C44 36 46 24 50 12Z' }, { d: circ(73, 24, 2.8) }, { d: circ(27, 27, 2.2) }],
      acc: [{ d: 'M50 50C55 58 63 62 63 71C63 79 57 84 50 84C43 84 37 79 37 71C37 65 41 61 44 57C45 61 47 63 49 64C48 59 48 55 50 50Z' }], line: ['M63 42C69 50 70 58 66 65'], dot: [] },
    { /* 물 */ body: [{ d: 'M50 12C58 28 76 42 76 62C76 77 64 88 50 88C36 88 24 77 24 62C24 42 42 28 50 12Z' }, { d: circ(76, 26, 3) }, { d: circ(24, 30, 2.3) }],
      acc: [{ d: 'M26.5 64C34 58.5 42 69.5 50 64C58 58.5 66 69.5 73.5 64C73 78 63 87 50 87C37 87 27 78 26.5 64Z' }], line: ['M36 56C35.5 47 39 40 44 34'], dot: [] },
    { /* 꽃 */ body: petals(), acc: [{ d: circ(50, 50, 9) }], line: [0, 72, 144, 216, 288].map(a => ({ d: 'M50 38L50 24', rot: a })).concat([circ(50, 50, 4.2)]), dot: [] },
    { /* 눈 */ body: arms().map(o => ({ ...o, s: 5.6 })).concat([{ d: circ(50, 15, 3.4) }, { d: circ(50, 85, 3.4) }, { d: circ(19.7, 32.5, 3.4) }, { d: circ(80.3, 32.5, 3.4) }, { d: circ(19.7, 67.5, 3.4) }, { d: circ(80.3, 67.5, 3.4) }]),
      acc: [{ d: 'M50 39.5L59.1 44.75V55.25L50 60.5L40.9 55.25V44.75Z' }], line: ['M50 45.2L54.2 47.6V52.4L50 54.8L45.8 52.4V47.6Z'], dot: [] },
    { /* 새 — 오른쪽을 보며 날개를 위로 */ body: [{ d: 'M90 48L80 46C77 40 70 38 64 41C58 44 54 48.5 47 51C38 54 29 54 21 52L6 44L14 56L4 66L23 60C34 64.5 50 66 62 61C71 57 77 53 80 50.5Z' }, { d: 'M50 50.5C40 41 33.5 31 33 17.5C43.5 25.5 51.5 36 56.5 48Z' }],
      acc: [{ d: 'M57.5 48.5C52.5 36 50.5 26 54 13C62.5 21.5 68.5 33.5 68.5 45.5Z' }], line: ['M60.5 44C57.5 36 56.5 28.5 57 21', 'M29 57.5C41 60.5 53 60 63.5 55.5'], dot: [[72.5, 45.2, 2.5]] },
    { /* 물고기 — 같은 방향 · 지느러미는 아래로(물에 비친 새) */ body: [{ d: 'M89 51.5C85 44 77 38 66 37C52 36 40 42 28 50L9 37.5L15.5 51L9 64.5L28 52C40 60 52 66 66 65C77 64 85 59 89 51.5Z' }, { d: 'M46 40.5C48.5 32 55.5 26 64.5 24C64.5 30 62.5 35 60.5 38.5Z' }],
      acc: [{ d: 'M57.5 62C53.5 71 53.5 79 57.5 87C64 81 68.5 73 68.5 63.5Z' }], line: ['M70 42C66 47 66 55 70 60', 'M54.5 44C58.5 48 58.5 54 54.5 58', 'M43.5 46C47 49 47 53 43.5 56'], dot: [[77.5, 48, 2.5]] },
    { /* 새싹 */ body: [{ d: 'M50 84C50 72 50 62 51 51', s: 5 }, { d: 'M50 60C40 61 26 55 20 38C36 36 48 44 50 60Z' }, { d: 'M51 52C52 36 64 24 82 22C83 40 70 52 51 52Z' }],
      acc: [{ d: 'M25 87C31 77 69 77 75 87Z' }], line: ['M47.5 57.5C40 52 32 46 25 41', 'M53.5 49.5C60 42 68 34 78 26'], dot: [] },
    { /* 낙엽 — 새싹 오른 잎이 자라 떨어진 모양 */ body: [{ d: 'M21 81C19 51 41 23 83 17C85 55 61 81 21 81Z' }, { d: 'M22 80C18 85 14 88 9 89.5', s: 4.6 }],
      acc: [{ d: 'M22 80C41 61 60 40 82 18C85 55 61 81 22 80Z' }], line: ['M22 80C41 61 60 40 81 19', 'M37 65L35.5 50', 'M37 65L52 67', 'M51 51L50.5 36', 'M51 51L66 53', 'M63 38L63 27', 'M63 38L74 39'], dot: [] },
  ];
  /* '?' 도 같은 손으로 그린 글자(글꼴 아님) */
  const QMARK = { body: [{ d: 'M35 37C35 25 43 18 52 18C62 18 68 25.5 68 33.5C68 42.5 61 45.5 56 49.5C52.5 52.5 51 55.5 51 62', s: 10 }, { d: circ(51, 77, 6.6) }], acc: [], line: [], dot: [] };

  /* ---------- 고정 난수(무늬 · 나전 가루 자리) ---------- */
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  const FW = 100, FH = 108, R = 20, T = 15; /* 앞면 크기 · 모서리 · 두께(옆면) */
  const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  const FACE = rr(0, 0, FW, FH, R);
  const tf = o => o.rot ? ` transform="rotate(${o.rot} 50 50)"` : '';
  const norm = x => typeof x === 'string' ? { d: x } : x;
  function shapes(list, fill, extra = '') {
    return list.map(norm).map(o => o.s ? `<path d="${o.d}"${tf(o)} fill="none" stroke="${fill}" stroke-width="${o.s}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
      : `<path d="${o.d}"${tf(o)} fill="${fill}" ${extra}/>`).join('');
  }
  function outline(list, stroke, w) {
    return list.map(norm).map(o => o.s ? `<path d="${o.d}"${tf(o)} fill="none" stroke="${stroke}" stroke-width="${o.s + w * 2}" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<path d="${o.d}"${tf(o)} fill="${stroke}" stroke="${stroke}" stroke-width="${w * 2}" stroke-linejoin="round"/>`).join('');
  }
  const lines = (ic, stroke, w, op = 1) => ic.line.map(norm).map(o => `<path d="${o.d}"${tf(o)} fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`).join('');
  const dots = (ic, fill) => ic.dot.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');



  /* ---------- defs(구울 때 SVG 마다 같이 넣음) ---------- */
  const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const rg = (id, stops, cx, cy, r) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  const BASE = lg('hi', [[0, W, .95], [.18, W, .35], [.5, W, 0]]) + lg('gloss', [[0, W, .78], [.55, W, .22], [1, W, .04]]) + lg('lo', [[0, K, 0], [.6, K, 0], [1, K, .45]])
    + rg('vig', [[0, K, 0], [.72, K, 0], [1, K, .32]], .5, .45, .72) + lg('smoke', [[0, '#4a5c72'], [.5, '#2b394b'], [1, '#1a2433']])
    + `<filter id="emb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="b"/><feSpecularLighting in="b" surfaceScale="5" specularConstant="1.05" specularExponent="16" lighting-color="#fff" result="s"><feDistantLight azimuth="225" elevation="46"/></feSpecularLighting><feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/><feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".8" k4="0"/></filter>`
    + `<filter id="b1" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter><filter id="b6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>`
    + `<clipPath id="cf"><path d="${FACE}"/></clipPath>`;
  const colDefs = f => { const [L, M, D] = COL[f]; return lg('g', [[0, mix(L, W, .28)], [.42, L], [.8, M], [1, mix(M, D, .35)]]) + rg('gg', [[0, mix(L, W, .45), .95], [.55, L, .35], [1, L, 0]], .5, 1.02, .62)
    + lg('rim', [[0, W, 0], [.62, W, 0], [.9, mix(L, W, .6), .85], [1, mix(L, W, .8), 1]]) + lg('ico', [[0, '#fffdf6'], [.6, mix(L, W, .82)], [1, mix(L, W, .6)]]); };

  /* ---------- 그림 굽기(젤): 크림빛 젤이 볼록 솟고 그림자는 아래로 ---------- */
  function icon(f, ic) {
    const q = f < 0, [L, M, D] = q ? ['#c9d4df', '#5d6d80', '#2a3646'] : COL[f];
    return `<g opacity=".6" transform="translate(1 4)" filter="url(#b1)">${shapes(ic.body, mix(D, K, .4))}</g>
      <g filter="url(#emb)">${shapes(ic.body, q ? '#f3dfae' : 'url(#ico)')}${shapes(ic.acc, q ? '#e6c47a' : mix(L, W, .35))}${lines(ic, mix(M, D, .4), 2.6, .7)}${dots(ic, mix(D, K, .3))}</g>`;
  }
  const place = (inner, buried) => buried ? `<g transform="translate(34 6) scale(.32)">${inner}</g>` : `<g transform="translate(13 16) scale(.74)">${inner}</g>`;
  /* 앞면 한 장: f 그림(-1 = '?') · fam = ② 추리의 '?' 집안 색(짝 두 색 반반) · plain = 그림 없음(판 고르기) */
  function face(f, o = {}) {
    const hid = f < 0, buried = !!o.buried;
    let s = '';
    if (hid) {
      if (o.soot) {
        /* 짙은 그을음(1막 온실): 숯빛 유리 · 색 없음 · 결 무늬만 */
        const r = rng(11);
        s += `<path d="${FACE}" fill="#151a22"/><g clip-path="url(#cf)" opacity=".55">${[0, 1, 2, 3, 4, 5].map(() => `<ellipse cx="${10 + r() * 80}" cy="${20 + r() * 80}" rx="${14 + r() * 20}" ry="${6 + r() * 8}" fill="#2a2f38" transform="rotate(${-20 + r() * 40} 50 54)"/>`).join('')}</g>`;
      } else if (o.fam != null) {
        const a = COL[o.fam][1], b = COL[o.fam + 1][1];
        s += `<path d="${FACE}" fill="url(#smoke)"/><g clip-path="url(#cf)"><path d="M-10 -10H118L-10 122Z" fill="${mix(a, '#222f3c', .42)}"/><path d="M118 -10V122H-10Z" fill="${mix(b, '#222f3c', .42)}"/></g>`;
      } else {
        /* 연기 낀 유리: 속에 여러 색이 희미하게 감돌아 칙칙하지 않음 */
        const r = rng(5);
        s += `<path d="${FACE}" fill="url(#smoke)"/><g clip-path="url(#cf)" filter="url(#b6)" opacity=".5"><circle cx="22" cy="96" r="20" fill="${COL[1][0]}"/><circle cx="56" cy="104" r="18" fill="${COL[3][0]}"/><circle cx="86" cy="92" r="17" fill="${COL[4][0]}"/><circle cx="74" cy="62" r="10" fill="${COL[0][0]}" opacity=".6"/></g>`;
        for (let i = 0; i < 7; i++) { const x = 12 + r() * 76, y = 40 + r() * 60; s += `<path d="${star4(x, y, 1.6 + r() * 2.2, .5)}" fill="#fff" opacity="${.35 + r() * .5}"/>`; }
      }
    } else s += `<path d="${FACE}" fill="url(#g)"/><path d="${FACE}" fill="url(#gg)"/>`;
    s += `<path d="${FACE}" fill="url(#vig)"/>`;
    if (!o.plain) s += place(icon(hid ? -1 : f, hid ? QMARK : ICON[f]), buried);
    s += `<path d="${rr(1.6, 1.6, FW - 3.2, FH - 3.2, R - 1.6)}" fill="none" stroke="url(#hi)" stroke-width="2.6"/>`;
    s += `<path d="${rr(2.4, 2.4, FW - 4.8, FH - 4.8, R - 2.4)}" fill="none" stroke="${hid ? 'url(#lo)' : 'url(#rim)'}" stroke-width="2.2"/>`;
    s += `<path d="M5 24Q5 5 24 5H76Q95 5 95 24V33Q52 52 5 40Z" fill="url(#gloss)" opacity="${hid ? .45 : .62}"/>`;
    s += buried ? `<ellipse cx="17" cy="11" rx="6" ry="2.2" fill="#fff" opacity=".7" transform="rotate(-16 17 11)"/>` : `<ellipse cx="25" cy="13.5" rx="12" ry="4" fill="#fff" opacity=".92" transform="rotate(-16 25 13.5)"/><circle cx="12.5" cy="25" r="2.2" fill="#fff" opacity=".85"/>`;
    s += `<path d="M86 70Q88 86 76 96" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".38"/>`;
    return svgDoc(`0 0 ${FW} ${FH}`, BASE + (hid ? '' : colDefs(f)), s);
  }
  /* 뒷면 메달(① 끝 타일 오른쪽 아래): 젤 구슬 */
  function badge(b) {
    const [, M] = COL[b];
    const s = `<circle cx="20" cy="22.5" r="16" fill="#000" opacity=".45" filter="url(#b1)"/><circle cx="20" cy="20" r="15" fill="${M}"/><circle cx="20" cy="20" r="15" fill="url(#gg)"/><circle cx="20" cy="20" r="14.2" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"/>
      <g transform="translate(9.5 9.5) scale(.21)">${shapes(ICON[b].body, '#fff8ea')}</g><ellipse cx="16" cy="13" rx="7" ry="3.4" fill="#fff" opacity=".7" transform="rotate(-20 16 13)"/>`;
    return svgDoc('0 0 40 40', BASE + colDefs(b), s);
  }
  const svgDoc = (vb, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><defs>${defs}</defs>${body}</svg>`;

  /* ---------- 구울 목록 · 크기(앞면 폭 px) ---------- */
  const JOBS = {};
  const job = (k, svg, w, h) => { JOBS[k] = { svg, w, h }; };
  const FWpx = 192, BIG = 320;
  for (let f = 0; f < 10; f++) {
    job('f' + f, face(f), FWpx, FWpx * FH / FW); job('fb' + f, face(f, { buried: 1 }), FWpx, FWpx * FH / FW);
    job('p' + f, face(f, { plain: 1 }), 160, 160 * FH / FW); job('m' + f, badge(f), 64, 64);
  }
  for (const f of [0, 1]) job('F' + f, face(f), BIG, BIG * FH / FW);
  job('hs', face(-1, { soot: 1 }), FWpx, FWpx * FH / FW); job('hsb', face(-1, { soot: 1, buried: 1 }), FWpx, FWpx * FH / FW);
  job('h', face(-1), FWpx, FWpx * FH / FW); job('hb', face(-1, { buried: 1 }), FWpx, FWpx * FH / FW); job('ph', face(-1, { plain: 1 }), 160, 160 * FH / FW);
  for (const a of [0, 2, 4, 6, 8]) { job('hf' + a, face(-1, { fam: a }), FWpx, FWpx * FH / FW); job('hfb' + a, face(-1, { fam: a, buried: 1 }), FWpx, FWpx * FH / FW); }

  /* 굽기 전: SVG 그대로(blob 주소) — 바로 쓸 수 있음 */
  const URL0 = {}, URL1 = {};
  for (const k in JOBS) URL0[k] = URL.createObjectURL(new Blob([JOBS[k].svg], { type: 'image/svg+xml' }));
  const url = k => URL1[k] || URL0[k];
  const stats = { ms: null, n: Object.keys(JOBS).length, done: false };
  /* 한 번 굽기: SVG → 캔버스 → PNG 비트맵 주소 → 이미 놓인 <img> 의 src 바꿈 */
  const ready = (async () => {
    const t0 = performance.now();
    await Promise.all(Object.keys(JOBS).map(k => new Promise(res => {
      const j = JOBS[k], im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = Math.round(j.w); c.height = Math.round(j.h);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(b => { if (b) URL1[k] = URL.createObjectURL(b); res(); }, 'image/png');
      };
      im.onerror = () => res();
      im.src = URL0[k];
    })));
    stats.ms = Math.round(performance.now() - t0); stats.done = true;
    document.querySelectorAll('img[data-tk]').forEach(im => { const u = URL1[im.dataset.tk]; if (u && im.src !== u) im.src = u; });
  })();

  const one = (k, cls) => `<img data-tk="${k}" class="${cls || ''}" src="${url(k)}" alt="" draggable="false">`;
  /* 타일 앞면 = 끝 타일용 + 묻힌 타일용 두 장(CSS 가 .t.buried 로 하나만 보임) */
  const faceImgs = (f, fam, big) => f === -2 ? one('hs', 'tt') + one('hsb', 'tb') : f < 0 ? (fam != null ? one('hf' + fam, 'tt') + one('hfb' + fam, 'tb') : one('h', 'tt') + one('hb', 'tb'))
    : one((big && (f === 0 || f === 1) ? 'F' : 'f') + f, 'tt') + one('fb' + f, 'tb');
  /* 옆면(두께) 배경: 앞 켜(제 색) · 이음 빛 · 뒤 켜(짝 색) — 위 절반은 앞면 뒤에 숨음 */
  function edge(f, b, hid) {
    if (hid) return 'linear-gradient(180deg,#263244 0 70%,#121923 70%)';
    const [L, M, D] = COL[f], [BL, BM, BD] = COL[b];
    return `linear-gradient(180deg,${mix(L, M, .5)} 0 56%,${mix(M, D, .4)} 56% 72%,rgba(255,255,255,.45) 72% 76%,${mix(BL, BM, .4)} 76% 86%,${mix(BM, BD, .35)} 86%)`;
  }
  /* 뒤집을 때 보이는 옆 두께(세로 판): 앞 켜 → 이음 → 뒤 켜, dir 1 = 왼쪽이 뒤 */
  function slab(f, b, hid, dir) {
    if (hid) return '#1c2532';
    const [, M, D] = COL[f], [BL, BM] = COL[b], fr = mix(M, D, .4), bk = mix(BL, BM, .4);
    return `linear-gradient(90deg,${dir ? bk : fr} 0 46%,rgba(255,255,255,.5) 46% 54%,${dir ? fr : bk} 54%)`;
  }
  /* UI 그림 기호(#i-S … #i-L)를 새 그림으로 바꿔 끼움 — 메모 · 손 칸 자리 · 뒤집기 단추가 같은 그림을 씀 */
  function symbols() {
    const SYM = ['S', 'M', 'F', 'W', 'B', 'N', 'R', 'P', 'G', 'L'];
    SYM.forEach((k, f) => {
      const el = document.getElementById('i-' + k); if (!el) return;
      el.setAttribute('viewBox', '0 0 100 100');
      el.innerHTML = shapes(ICON[f].body, 'currentColor') + `<g opacity=".55">${shapes(ICON[f].acc, 'currentColor')}</g>` + lines(ICON[f], 'rgba(0,0,0,.28)', 3) + dots(ICON[f], 'rgba(0,0,0,.4)');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', symbols); else symbols();
  window.TK = { url, one, faceImgs, edge, slab, ready, stats, COL };
})();
