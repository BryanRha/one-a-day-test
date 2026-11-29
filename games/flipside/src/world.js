/* 플립사이드 '갈라진 세상' — 세계 화면 그림 · 글 (코드 아트 · 시안 story/world_map.png · world_intro.png · optC 군도 해도)
   main.js 가 상태를 넘기면 HTML 글을 돌려줌(그리기만) · 누름은 data-w 속성으로 main.js 가 받음
   글은 모두 우리 글(world.md 이야기 박자) — 판 안 대사 0 · 장면은 장 끝에만 · 두 줄 이하 */
(function () {
  'use strict';
  const COL = window.TK ? window.TK.COL : [];
  const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const tile = (f, x, y, w, extra) => `<div class="wt" style="left:${x}px;top:${y}px;width:${w}px;height:${w * 1.08}px;${extra || ''}">${f < 0 ? TK.one('h') : TK.one('f' + f)}</div>`;
  const star = (on, s = 13) => `<svg width="${s}" height="${s}" viewBox="0 0 20 20" style="display:inline-block;vertical-align:-2px"><path d="M10 1.8L12.5 7.2L18.3 7.8L13.9 11.7L15.2 17.5L10 14.5L4.8 17.5L6.1 11.7L1.7 7.8L7.5 7.2Z" fill="${on ? '#f0c867' : 'rgba(255,255,255,.14)'}"/></svg>`;
  const lock = (c = '#e9c47c', w = 14) => `<svg width="${w}" height="${w * 1.1}" viewBox="0 0 20 22"><rect x="3" y="9" width="14" height="11" rx="2.5" fill="none" stroke="${c}" stroke-width="2"/><path d="M6 9V6.5a4 4 0 0 1 8 0V9" fill="none" stroke="${c}" stroke-width="2"/></svg>`;
  const ICO = {
    back: `<svg width="20" height="20" viewBox="0 0 20 20"><path d="M12.5 4L6.5 10L12.5 16" fill="none" stroke="#e9dcc2" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    book: `<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 4.5C6 3.5 8.5 3.8 11 5.5C13.5 3.8 16 3.5 19 4.5V17.5C16 16.6 13.5 16.9 11 18.5C8.5 16.9 6 16.6 3 17.5Z" fill="none" stroke="#e9dcc2" stroke-width="1.8" stroke-linejoin="round"/><path d="M11 5.5V18.5" stroke="#e9dcc2" stroke-width="1.6"/></svg>`,
    gear: `<svg width="22" height="22" viewBox="0 0 24 24"><g fill="none" stroke="#e9dcc2" stroke-width="2"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3 5.5 5.5"/></g></svg>`,
  };
  const lakeDefs = () => `<filter id="wg" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="ripple" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .09" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>`;

  /* ================= 글 ================= */
  const REGIONS = [
    { id: 'isle', no: '1부', name: '뒤집힌 군도', mode: '손 3칸', f: 6 },
    { id: 'lake', no: '2부', name: '거울 호수', mode: '뒤집기', f: 0 },
    { id: 'glass', no: '3부', name: '유리 온실', mode: '추리', f: -1 },
    { id: 'tide', no: '4부', name: '물때 해협', mode: '물때', f: 3 },
    { id: 'tower', no: '5부', name: '이음매 등대', mode: '섞임', f: 1 },
  ];
  /* 군도 장 이름 · 장 끝 장면(한 컷 두 줄) · 여행 가방(장마다 하나) — 4 · 8장은 중간 사건(여러 컷) */
  const CHAP = [
    null,
    { name: '첫 짐', mech: '손 3칸 · 닫힘 · 터짐', f: 0, scene: [['짐을 다 부리자 첫 섬 등대에 불이 붙었다.', '물 아래에서 등불 하나가 한 번 깜박였다.']], item: ['첫 등대의 성냥', '젖지 않게 기름종이에 싼 성냥 세 개비.'] },
    { name: '안개 상자', mech: '빈 줄 없이 · 깊은 ?', f: 3, scene: [['두 번째 등대가 켜지자 두 불 사이로 짧은 항로가 생겼다.', '이제 안개가 껴도 배는 길을 잃지 않는다.']], item: ['항로 매듭 끈', '두 등대 사이 거리를 매듭으로 잰 끈.'] },
    { name: '짐표 없는 상자', mech: '큰 판 · 그림 아홉 열', f: 4, scene: [['안개 속에서 짐표 없는 상자들이 떠내려왔다.', '열어 보기 전엔 무엇이 들었는지 아무도 모른다.']], item: ['빈 짐표', '아무것도 적히지 않은 짐표. 뒷면에 물 얼룩.'] },
    { name: '부두 길이', mech: '새 장치 · 부두 길이(긴 줄 · 짧은 줄)', f: 7, big: 1,
      scene: [['밤사이 폭풍이 섬 하나를 끌고 갔다.', '아침에 보니 등대 하나가 바다에 없었다.'], ['남은 말뚝을 이어 부두를 길게 내었다.', '긴 부두 끝에 떠내려간 섬이 걸려 돌아왔다.'], ['섬 등대 넷이 다시 나란히 불을 켰다.', '물 아래 등불이 이번엔 두 번 깜박였다.']], item: ['폭풍 말뚝', '떠내려간 섬에서 뽑아 온 말뚝 한 토막.'] },
    { name: '밧줄 짐', mech: '새 장치 · 밧줄로 묶인 두 장', f: 8, scene: [['끊긴 밧줄을 다시 묶자 두 섬이 나란히 떠 있었다.', '매듭은 손에 올리는 순간 스르르 풀린다.']], item: ['두 겹 매듭', '한 번 풀면 같은 모양으로는 다시 묶이지 않는다.'] },
    { name: '기름통', mech: '새 장치 · 큰 짐(손 두 칸)', f: 2, scene: [['등대 기름통은 두 손으로 들어야 했다.', '무거운 것을 먼저 옮기자 배가 가벼워졌다.']], item: ['기름통 마개', '등대 기름 냄새가 아직 배어 있다.'] },
    { name: '부표', mech: '새 장치 · 한 칸짜리 부표', f: 5, scene: [['바다 한가운데 부표에 짐을 잠시 맡겨 두었다.', '돌아오는 길에도 짐은 그 자리에 있었다.']], item: ['부표 방울', '물결이 칠 때마다 한 번씩 운다.'] },
    { name: '그물에 걸린 해도', mech: '부두 길이 + 밧줄 + 큰 짐', f: 9, big: 1,
      scene: [['그물을 걷자 젖은 종이 한 장이 걸려 올라왔다.', '삼십 년 전 누군가 그린 해도의 한 조각이었다.'], ['모든 항로가 한 점으로 모여 있었다.', '세상 한가운데, 등대 하나.'], ['종이 귀퉁이에 두 사람의 서명이 반씩 남아 있었다.', '하나는 앞면 글씨, 하나는 뒷면 글씨였다.']], item: ['해도 조각', '세상 가운데 등대가 그려진 젖은 종이.'] },
    { name: '썰물과 밀물', mech: '손 칸 안에서 뒤집기', f: 6, scene: [['썰물과 밀물이 바뀌는 섬에서 짐을 돌려 실었다.', '같은 상자가 물때에 따라 이름을 바꾼다.']], item: ['물때 조개', '썰물엔 열리고 밀물엔 닫힌다.'] },
    { name: '비친 색', mech: '? 에 비친 집안 색', f: 1, scene: [['안개 낀 날, 상자 겉에 비친 색만 보고 실었다.', '마지막 등대에 불이 들자 멀리 호수가 반짝였다.']], item: ['안개 렌즈', '흐린 유리 한 조각. 비춰 보면 색만 남는다.'] },
    { name: '큰 배 · 작은 배', mech: '준비 중', f: 7, soon: 1 },
    { name: '항로의 끝', mech: '준비 중', f: 0, soon: 1 },
  ];
  const PROLOGUE = [
    { k: '프롤로그 · 1 / 3', a: '해가 지면 달이 떴고,<br>불이 꺼지면 물이 차올랐다.', b: '저녁마다 세상이 한 번씩 뒤집혔다.', c: '사람들은 그 순간을 그냥 \'저녁\'이라고 불렀다.', spin: 0 },
    { k: '프롤로그 · 2 / 3', a: '세상은 저녁마다 한 번씩 뒤집히는<br>한 장의 타일이었다.', b: '삼십 년 전 겨울, 반쯤 돌다가 멈췄다.', c: '앞면은 끝나지 않는 저녁, 뒷면은 끝나지 않는 겨울밤.<br>물에 비친 쪽에서, 오늘 처음 등불이 켜졌다.', spin: -58 },
    { k: '프롤로그 · 3 / 3', a: '떨어져 나간 섬들 사이로<br>짐을 실은 배 한 척이 나선다.', b: '멈춘 세상을, 한 번 더 뒤집으러.', c: '앞면의 사공은 말이 없다.<br>물 아래에서 등불 하나가 대답하듯 깜박인다.', boat: 1 },
  ];

  /* ================= 세계 지도 (시안 world_map.png) ================= */
  /* o = { lit, total, regions: [{ done, max, open, cur }], cont: { kicker, name, sub, btnA, btnB }, daily: { title, sub, done }, log: { title, sub, stamps, open }, bag, glass, practice } */
  function worldMap(o) {
    const SURF = 300, r = rng(5);
    let stars = ''; for (let i = 0; i < 60; i++) stars += `<circle cx="${r() * 390}" cy="${SURF + 20 + r() * 200}" r="${.5 + r() * 1}" fill="#cfe2f5" opacity="${.2 + r() * .5}"/>`;
    let snow = ''; for (let i = 0; i < 30; i++) snow += `<circle class="wsnow" cx="${r() * 390}" cy="${SURF + 10 + r() * 200}" r="${.7 + r() * 1.2}" fill="#fff" opacity="${.2 + r() * .4}"/>`;
    const litN = Math.min(4, Math.ceil(o.regions[0].done / 25));
    /* 군도: 섬 등대 넷 — 판 25개마다 하나씩 켜짐 */
    const isles = n => [[22, 14], [64, 10], [104, 16], [44, 8]].map(([x, h], i) => { const on = i < litN;
      return `<path d="M${x - 20} ${SURF}Q${x - 8} ${SURF - h - 6} ${x + 2} ${SURF - h}Q${x + 14} ${SURF - h + 2} ${x + 22} ${SURF}Z" fill="${n ? '#13263a' : '#232f39'}"/>
       <rect x="${x - 1.5}" y="${SURF - h - 16}" width="3" height="12" fill="${n ? '#1d3550' : '#2a3540'}"/><circle class="${on ? 'wlamp' : ''}" cx="${x}" cy="${SURF - h - 17}" r="${on ? 3 : 2}" fill="${on ? '#ffd27a' : n ? '#28405a' : '#3a4652'}"${on ? ' filter="url(#wg)"' : ''}/>`; }).join('')
      + `<path d="M58 ${SURF - 2}Q72 ${SURF + 3} 88 ${SURF - 2}L85 ${SURF - 6}H61Z" fill="${n ? '#13263a' : '#1c252e'}"/><rect x="66" y="${SURF - 13}" width="7" height="7" fill="${n ? '#13263a' : '#1c252e'}"/><rect x="74" y="${SURF - 11}" width="6" height="5" fill="${n ? '#13263a' : '#1c252e'}"/>`;
    const lake = n => { let s = ''; const xs = [142, 160, 176, 196, 214, 232]; xs.forEach((x, i) => { const h = 14 + (i * 7) % 12; s += `<path d="M${x} ${SURF}V${SURF - h}L${x + 7} ${SURF - h - 7}L${x + 14} ${SURF - h}V${SURF}Z" fill="${n ? '#1b3149' : '#1c2530'}"/>`; if (n) s += `<rect x="${x + 4}" y="${SURF - h + 4}" width="5" height="5" fill="#132536"/>`; }); return s; };
    const glass = n => {
      let s = `<path d="M262 ${SURF}Q300 ${SURF - 40} 380 ${SURF - 18}V${SURF}Z" fill="${n ? '#11223a' : '#1e2832'}"/>`;
      s += `<path d="M300 ${SURF - 22}V${SURF - 44}A22 22 0 0 1 344 ${SURF - 44}V${SURF - 22}Z" fill="${n ? '#0e1c2c' : '#1a222b'}" stroke="${n ? '#2a4664' : '#4a5560'}" stroke-width="1.4"/>`;
      for (let i = 0; i < 4; i++) s += `<rect x="${304 + i * 9.5}" y="${SURF - 46}" width="7" height="20" rx="2" fill="${n ? '#16283a' : '#26303a'}"/>`;
      return s;
    };
    /* 물때 해협: 오른쪽 아래 바다(뒷면 쪽) — 부표 등불 줄 · 잠김 */
    const Y = SURF + 78;
    const strait = `<g opacity=".9"><path d="M286 ${Y}C312 ${Y - 10} 348 ${Y + 6} 388 ${Y - 4}" stroke="#7fb3c7" stroke-width="1.2" fill="none" opacity=".35"/>
      <path d="M280 ${Y + 12}C310 ${Y + 4} 350 ${Y + 18} 388 ${Y + 8}" stroke="#7fb3c7" stroke-width="1" fill="none" opacity=".25"/>
      ${[300, 326, 352].map((x, i) => `<path d="M${x - 4} ${Y - 2 - i * 2}h8l-2 7h-4z" fill="#22384c"/><circle cx="${x}" cy="${Y - 6 - i * 2}" r="1.6" fill="#3b5670"/>`).join('')}</g>`;
    let h = `<svg class="abs" style="left:0;top:0" width="390" height="844"><defs>${lakeDefs()}
        <linearGradient id="wsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141f2a"/><stop offset=".55" stop-color="#34434f"/><stop offset="1" stop-color="#b48760"/></linearGradient>
        <linearGradient id="wdeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#10253a"/><stop offset=".7" stop-color="#091522"/><stop offset="1" stop-color="#0b131b"/></linearGradient>
        <radialGradient id="beam"><stop offset="0" stop-color="#ffe7a6" stop-opacity=".7"/><stop offset="1" stop-color="#ffe7a6" stop-opacity="0"/></radialGradient></defs>
      <rect width="390" height="${SURF}" fill="url(#wsky)"/>
      <path d="M0 ${SURF - 70}L60 ${SURF - 100}L120 ${SURF - 78}L195 ${SURF - 122}L270 ${SURF - 84}L330 ${SURF - 104}L390 ${SURF - 80}V${SURF}H0Z" fill="#26323d" opacity=".75"/>
      <g opacity=".85"><rect x="192" y="${SURF - 150}" width="7" height="34" fill="#1f2a34"/><path d="M190 ${SURF - 150}H201L195.5 ${SURF - 160}Z" fill="#1f2a34"/><circle cx="195.5" cy="${SURF - 146}" r="16" fill="url(#beam)" opacity=".35"/></g>
      ${isles(false)}${lake(false)}${glass(false)}
      <rect x="0" y="${SURF}" width="390" height="${844 - SURF}" fill="url(#wdeep)"/>${stars}
      <g filter="url(#ripple)"><g transform="translate(0 ${SURF * 2}) scale(1 -1)" opacity=".95">
        <path d="M0 ${SURF - 70}L60 ${SURF - 100}L120 ${SURF - 78}L195 ${SURF - 122}L270 ${SURF - 84}L330 ${SURF - 104}L390 ${SURF - 80}V${SURF}H0Z" fill="#0d1b2b" opacity=".9"/>
        ${isles(true)}${lake(true)}${glass(true)}</g></g>${strait}${snow}
      <path d="M130 ${SURF - 60}V${SURF + 100}M258 ${SURF - 60}V${SURF + 100}" stroke="#cdb787" stroke-width="1" stroke-dasharray="2 5" opacity=".3"/>
      <rect x="0" y="${SURF - 1}" width="390" height="2.5" fill="#e3eef6" opacity=".6"/><rect x="0" y="${SURF - 4}" width="390" height="9" fill="#e3eef6" opacity=".18" filter="url(#blur3)"/>
    </svg>`;
    h += `<div class="ico" data-w="settings" style="left:16px;top:16px">${ICO.gear}</div><div class="ico" data-w="bag" style="right:16px;top:16px">${ICO.book}</div>`;
    h += `<div class="abs shadowtxt" style="left:0;right:0;top:22px;text-align:center;pointer-events:none"><div class="k" style="color:#c9d6df">FLIPSIDE</div><div style="font:900 17px/1.3 P;color:#fff4df;margin-top:3px">갈라진 세상</div></div>`;
    h += `<div class="abs shadowtxt" style="left:18px;top:76px"><div class="s" style="color:#e7d8bf;font-size:11.5px">앞면 · 끝나지 않는 늦여름 저녁</div></div>`;
    h += `<div class="abs shadowtxt" data-w="lockR" data-r="4" style="left:150px;top:${SURF - 196}px;width:90px;text-align:center">${lock()}<div style="font:800 10.5px/1.25 P;color:#f1d396">이음매 등대</div><div style="font:700 9.5px/1.25 P;color:#a9b8c4">세 방식이 섞임</div></div>`;
    h += `<div class="abs shadowtxt" data-w="lockR" data-r="3" style="left:362px;top:${SURF + 52}px;width:24px;text-align:center;opacity:.9">${lock('#9fc7e0', 12)}</div><div class="abs shadowtxt" style="left:282px;top:${SURF + 54}px;font:800 10px/1.2 P;color:#bcd4ea;pointer-events:none">4부 물때 해협</div>`;
    h += `<div class="abs shadowtxt" style="left:18px;top:${SURF + 224}px"><div class="s" style="color:#bcd4ea;font-size:11.5px">뒷면 · 끝나지 않는 겨울밤</div></div>`;
    h += `<div class="abs shadowtxt" style="right:18px;top:${SURF + 224}px"><div class="s" style="color:#ffe1a0;font-size:11.5px">켜진 불 <b>${o.lit}</b> / ${o.total}</div></div>`;
    /* 지역 카드 3(군도 · 호수 · 온실) */
    const reg = (i, x) => {
      const R = REGIONS[i], g = o.regions[i], cur = g.cur, open = g.open;
      const bar = `<div style="height:4px;border-radius:2px;background:rgba(255,255,255,.12);margin-top:7px"><div style="width:${g.done / g.max * 100}%;height:4px;border-radius:2px;background:${cur ? '#5fe0c8' : 'linear-gradient(90deg,#f0d08a,#c99a4c)'}"></div></div>`;
      return `<div class="card wreg${cur ? ' cur' : ''}${open ? '' : ' lockd'}" data-w="region" data-r="${i}" style="left:${x}px;top:${SURF + 104}px;width:116px;height:112px;padding:10px 10px">
        <div class="k" style="font-size:9.5px;color:${cur ? '#9ff0de' : '#cdb787'}">${R.no}${i === 0 ? ' · 처음' : ''}</div>
        <div style="font:900 14px/1.2 P;color:#fff4df;margin-top:3px">${R.name}</div>
        <div class="s" style="font-size:10.5px;margin-top:2px">${open ? R.mode : '곧 열려요'}</div>${open ? bar : `<div style="margin-top:9px">${lock('#8c9aa6', 12)}</div>`}
        <div class="s" style="font-size:10px;margin-top:4px">${open ? `${g.done} / ${g.max}` : ''}</div>
        ${tile(R.f, 80, 58, 28, open ? '' : 'opacity:.55;filter:saturate(.4)')}</div>`;
    };
    h += reg(0, 8) + reg(1, 137) + reg(2, 266);
    const C = o.cont;
    h += `<div class="card" data-w="go" style="left:20px;right:20px;top:${SURF + 248}px;height:86px;padding:12px 16px">
       <div class="k" style="color:#9ff0de">${C.kicker}</div><div class="h" style="font-size:19px;margin-top:4px">${C.name}</div>
       <div class="s" style="margin-top:4px">${C.sub}</div></div>`;
    h += `<div class="wbtn" data-w="go" style="left:20px;right:20px;top:${SURF + 344}px;height:56px"><b>${C.btnA}</b><i>${C.btnB}</i></div>`;
    const D = o.daily;
    const rot = ['군도', '호수', '온실'].map((t, i) => `<span style="display:inline-block;padding:3px 6px;margin-right:3px;border-radius:6px;font:800 10px/1 P;${i === 0 ? 'background:rgba(95,224,200,.18);color:#9ff0de' : 'color:#5f6f7c'}">${t}</span>`).join('');
    h += `<div class="card" data-w="daily" style="left:20px;top:${SURF + 412}px;width:170px;height:80px;padding:11px 13px"><div style="font:900 13.5px/1.2 P">${D.title}${D.done ? ` <span style="font:800 10px/1 P;color:#9ff0de">완료</span>` : ''}</div><div class="s" style="font-size:11px;margin-top:3px">${D.sub}</div><div style="margin-top:7px">${rot}</div></div>`;
    const L = o.log;
    let dots = ''; for (let i = 0; i < 7; i++) dots += `<i class="wdot${i < L.stamps ? ' on' : ''}${i === 6 ? ' gift' : ''}"></i>`;
    h += `<div class="card" data-w="log" style="left:200px;top:${SURF + 412}px;width:170px;height:80px;padding:11px 13px"><div style="font:900 13.5px/1.2 P">배 일지</div><div class="s" style="font-size:11px;margin-top:3px">${L.sub}</div><div style="margin-top:8px">${L.open ? dots : `<span class="s" style="font-size:10.5px;color:#7f909d">${lock('#7f909d', 10)} 30판을 지나면 열려요</span>`}</div></div>`;
    h += `<div class="abs wfoot" style="left:0;right:0;top:${SURF + 506}px">
       <span data-w="bag">여행 가방 <b class="gold">${o.bag}</b>/10</span><span style="opacity:.35">|</span><span data-w="glass">유리 세트 <b class="gold">${o.glass}</b>/10</span><span style="opacity:.35">|</span><span data-w="practice">연습장 ${o.practice}</span></div>`;
    return h;
  }

  /* ================= 군도 해도 (장 12칸 · 판 100) ================= */
  /* o = { chapters: [{ n, open, done(판), stars, max, cur, soon }], sel(장 번호), lv: [{ n, open, stars, next }], lit } */
  const ISL = [null, [64, 470], [128, 520], [192, 486], [250, 530], [318, 486], [340, 404], [282, 356], [210, 380], [136, 360], [66, 384], [100, 250], [250, 220]];
  function islandPath(x, y, rx, ry, seed) {
    const r = rng(seed); let d = '';
    const n = 9; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = .78 + r() * .32; d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rx * k).toFixed(1)} ${(y + Math.sin(a) * ry * k).toFixed(1)}`; }
    return d + 'Z';
  }
  function regionMap(o) {
    let g = ''; for (let x = 0; x <= 390; x += 39) g += `<path d="M${x} 66V560" />`; for (let y = 66; y <= 560; y += 42) g += `<path d="M0 ${y}H390" />`;
    let route = '';
    for (let c = 1; c < 12; c++) { const [x1, y1] = ISL[c], [x2, y2] = ISL[c + 1], on = o.chapters[c].done >= 10; route += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${on ? '#e9c47c' : '#5d6b77'}" stroke-width="${on ? 1.8 : 1.2}" stroke-dasharray="4 5" opacity="${on ? .85 : .45}" fill="none"/>`; }
    let isl = '';
    for (let c = 1; c <= 12; c++) {
      const [x, y] = ISL[c], C = o.chapters[c];
      isl += `<path d="${islandPath(x, y + 12, 28, 17, 30 + c)}" fill="${C.open ? '#2c3a33' : '#1e2a2a'}" stroke="#cdb787" stroke-width="1" stroke-opacity="${C.open ? .55 : .25}" stroke-linejoin="round"/>`;
      /* 섬 등대: 장을 다 깨면 불 */
      if (C.done >= 10) isl += `<circle class="wlamp" cx="${x + 20}" cy="${y - 4}" r="2.6" fill="#ffd27a" filter="url(#wg)"/>`;
    }
    let h = `<svg class="abs" style="left:0;top:0" width="390" height="844"><defs>${lakeDefs()}
      <radialGradient id="sea" cx=".5" cy=".55" r=".75"><stop offset="0" stop-color="#173246"/><stop offset="1" stop-color="#0a1620"/></radialGradient>
      <filter id="fog"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="5"/><feColorMatrix values="0 0 0 0 .86  0 0 0 0 .91  0 0 0 0 .96  0 0 0 1.5 -.45"/></filter>
      <linearGradient id="fmg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="844"><stop offset=".07" stop-color="#fff" stop-opacity="0"/><stop offset=".14" stop-color="#fff"/><stop offset=".3" stop-color="#fff"/><stop offset=".36" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="fm"><rect y="0" width="390" height="844" fill="url(#fmg)"/></mask></defs>
      <rect width="390" height="844" fill="#0b131b"/><rect y="66" width="390" height="494" fill="url(#sea)"/>
      <g stroke="#cdb787" stroke-width=".6" opacity=".14" fill="none">${g}</g>${route}${isl}
      <rect y="0" width="390" height="844" filter="url(#fog)" opacity=".5" mask="url(#fm)"/>
      <g transform="translate(40 528)" opacity=".7"><circle r="18" fill="none" stroke="#cdb787" stroke-width="1"/><path d="M0 -24L5 0L0 24L-5 0Z" fill="#cdb787"/><path d="M-24 0L0 -4L24 0L0 4Z" fill="#cdb787" opacity=".6"/><text y="-28" text-anchor="middle" font-family="P" font-weight="800" font-size="9" fill="#cdb787">N</text></g>
    </svg>`;
    for (let c = 1; c <= 12; c++) {
      const [x, y] = ISL[c], C = o.chapters[c], sel = c === o.sel, w = sel ? 34 : 28;
      h += `<div class="wisl${sel ? ' sel' : ''}${C.open ? '' : ' lockd'}" data-w="chap" data-c="${c}" style="left:${x - 26}px;top:${y - 26}px">
        ${tile(C.open ? CHAP[c].f : -1, 26 - w / 2, 26 - w * .7, w, C.open ? '' : 'opacity:.6')}
        <div class="wil">${c}장${C.boss ? ' ◆' : ''}</div>${C.open && !C.soon ? `<div class="wis">${C.done}/10</div>` : C.soon ? `<div class="wis">준비 중</div>` : ''}</div>`;
    }
    h += `<div class="ico" data-w="world" style="left:16px;top:16px">${ICO.back}</div><div class="ico" data-w="bag" style="right:16px;top:16px">${ICO.book}</div>`;
    h += `<div class="abs shadowtxt" style="left:0;right:0;top:22px;text-align:center;pointer-events:none"><div class="k">SEA CHART · 1부</div><div style="font:900 17px/1.3 P;color:#fff4df;margin-top:3px">뒤집힌 군도</div></div>`;
    h += `<div class="abs shadowtxt" style="left:20px;top:82px"><div style="font:900 13.5px/1.2 P;color:#f1d396">켜진 불 ${o.lit} / 120</div><div class="s" style="font-size:11px;margin-top:2px">손 3칸 · 판 하나 = 불 하나</div></div>`;
    /* 고른 장 */
    const C = o.chapters[o.sel], CC = CHAP[o.sel];
    let st = 0; for (const l of o.lv) st += l.stars;
    h += `<div class="card" style="left:20px;right:20px;top:568px;height:96px">
      ${tile(CC.f, 16, 18, 46)}
      <div class="abs" style="left:78px;top:14px;right:14px"><div class="k" style="color:#9ff0de">뒤집힌 군도 · ${o.sel}장${C.boss ? ' · 큰 보스' : ''}</div><div class="h" style="font-size:19px;margin-top:4px">${CC.name}</div>
        <div class="s" style="margin-top:4px">${CC.mech}</div></div>
      <div class="abs s" style="right:16px;top:16px">${star(1)} ${st} / 30</div></div>`;
    /* 판 10칸 */
    h += `<div class="wlvs">${o.lv.map(l => `<div class="wlv${l.open ? '' : ' lockd'}${l.next ? ' next' : ''}${l.boss ? ' boss' : ''}${l.rest ? ' rest' : ''}" data-w="lv" data-n="${l.n}">
       <div class="no">${l.open ? l.n : lock('#6f7f8c', 12)}</div><div class="st">${l.open ? [0, 1, 2].map(i => star(i < l.stars, 9)).join('') : ''}</div></div>`).join('')}</div>`;
    const nx = o.lv.find(l => l.next) || o.lv.find(l => l.open && !l.stars);
    h += `<div class="wbtn" data-w="${C.soon ? 'soon' : 'chgo'}" style="left:20px;right:20px;top:766px;height:56px"><b>${C.soon ? '준비 중인 바다' : '출항'}</b><i>${C.soon ? '군도 11 · 12장은 다음 업데이트' : nx ? `${o.sel}장 · 판 ${nx.n}` : `${o.sel}장 · 다시 항해`}</i></div>`;
    return h;
  }

  /* ================= 프롤로그 (시안 world_intro.png) ================= */
  function introCut(i) {
    const P = PROLOGUE[i], SURF = 470, r = rng(23 + i);
    let stars = ''; for (let k = 0; k < 80; k++) stars += `<circle cx="${r() * 390}" cy="${SURF + 20 + r() * 360}" r="${.5 + r() * 1.1}" fill="#d9e8f7" opacity="${.2 + r() * .5}"/>`;
    let snow = ''; for (let k = 0; k < 50; k++) snow += `<circle class="wsnow" cx="${r() * 390}" cy="${SURF + 10 + r() * 370}" r="${.8 + r() * 1.5}" fill="#fff" opacity="${.2 + r() * .45}"/>`;
    let h = `<svg class="abs" style="left:0;top:0" width="390" height="844"><defs>${lakeDefs()}
        <linearGradient id="osky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#121c26"/><stop offset=".6" stop-color="#3e4a55"/><stop offset="1" stop-color="#c39467"/></linearGradient>
        <linearGradient id="odeep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16304a"/><stop offset=".5" stop-color="#0a1828"/><stop offset="1" stop-color="#050b13"/></linearGradient>
        <linearGradient id="otop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
        <linearGradient id="obot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b13" stop-opacity="0"/><stop offset=".45" stop-color="#050b13" stop-opacity=".85"/><stop offset="1" stop-color="#050b13"/></linearGradient></defs>
      <rect width="390" height="${SURF}" fill="url(#osky)"/>
      <path d="M0 ${SURF - 40}L80 ${SURF - 70}L160 ${SURF - 48}L240 ${SURF - 84}L320 ${SURF - 56}L390 ${SURF - 72}V${SURF}H0Z" fill="#26313b"/>
      <rect x="0" y="${SURF}" width="390" height="${844 - SURF}" fill="url(#odeep)"/>${stars}
      <g filter="url(#ripple)"><path d="M0 ${SURF + 40}L80 ${SURF + 70}L160 ${SURF + 48}L240 ${SURF + 84}L320 ${SURF + 56}L390 ${SURF + 72}V${SURF}H0Z" fill="#0d1d2d"/></g>${snow}
      <path d="M40 ${SURF + 2}Q62 ${SURF + 8} 86 ${SURF + 2}L82 ${SURF - 3}H44Z" fill="#141b22"/><path d="M60 ${SURF - 3}V${SURF - 20}" stroke="#141b22" stroke-width="2"/><circle class="${i === 1 ? 'wlamp' : ''}" cx="60" cy="${SURF - 23}" r="3.2" fill="${i >= 1 ? '#ffd27a' : '#3a4652'}" ${i >= 1 ? 'filter="url(#wg)"' : ''}/>
      <rect x="0" y="${SURF - 1}" width="390" height="2.5" fill="#e3eef6" opacity=".65"/><rect x="0" y="${SURF - 4}" width="390" height="9" fill="#e3eef6" opacity=".2" filter="url(#blur3)"/>
      <rect width="390" height="230" fill="url(#otop)"/><rect y="610" width="390" height="234" fill="url(#obot)"/></svg>`;
    if (P.boat) {
      /* 배 한 척 + 물 아래 등불 */
      h += `<svg class="abs wboat" style="left:120px;top:${SURF - 70}px" width="150" height="150" viewBox="0 0 150 150"><path d="M20 70Q75 90 130 70L120 82Q75 96 30 82Z" fill="#1a232c"/><path d="M74 70V18" stroke="#1a232c" stroke-width="3"/><path d="M76 20Q108 40 104 66H76Z" fill="#c9b18a" opacity=".85"/><path d="M72 24Q50 44 52 66H72Z" fill="#a8916a" opacity=".7"/>
        <g transform="translate(0 140) scale(1 -1)" opacity=".35"><path d="M20 70Q75 90 130 70L120 82Q75 96 30 82Z" fill="#0c1a28"/><path d="M76 20Q108 40 104 66H76Z" fill="#33506a"/></g></svg>
        <div class="abs wglow" style="left:204px;top:${SURF + 96}px;width:14px;height:14px;border-radius:50%;background:radial-gradient(circle,#fff1c8,#ffc766 45%,transparent 70%)"></div>`;
    } else {
      /* 3D 타일: 앞면(해) · 옆 켜 · 뒷면(달) */
      const FW = 150, FH = FW * 1.08, TH = 24;
      const side = TK.slab(0, 1, 0, 0);
      const box = (y, mirror) => `<div class="abs" style="left:${195 - FW / 2}px;top:${y}px;width:${FW}px;height:${FH}px;perspective:620px;${mirror ? 'transform:scaleY(-1);opacity:.6;filter:brightness(.8) saturate(.85)' : ''}">
         <div class="wbox${i === 0 ? ' wspin' : ''}" style="position:absolute;inset:0;transform-style:preserve-3d;transform:rotateY(${mirror ? 180 + P.spin : P.spin}deg) rotateZ(${mirror ? 0 : -3}deg)">
           <div style="position:absolute;inset:0;transform:translateZ(${TH / 2}px);backface-visibility:hidden">${TK.one('F0', 'wface')}</div>
           <div style="position:absolute;inset:0;transform:rotateY(180deg) translateZ(${TH / 2}px);backface-visibility:hidden">${TK.one('F1', 'wface')}</div>
           <div style="position:absolute;top:10px;bottom:10px;left:${FW - TH / 2}px;width:${TH}px;border-radius:6px;background:${side};transform:rotateY(90deg)"></div>
           <div style="position:absolute;top:10px;bottom:10px;left:${-TH / 2}px;width:${TH}px;border-radius:6px;background:${side};transform:rotateY(-90deg)"></div>
         </div></div>`;
      h += `<div class="abs" style="left:110px;top:${SURF - 6}px;width:170px;height:16px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,231,166,.5),transparent)"></div>`;
      h += box(SURF - FH - 4, false) + box(SURF + 4, true);
    }
    h += `<div class="skip" data-w="introskip">건너뛰기</div>`;
    h += `<div class="abs shadowtxt" style="left:24px;top:28px"><div class="k" style="color:#e7d8bf">${P.k}</div></div>`;
    h += `<div class="abs shadowtxt wfade" style="left:24px;right:24px;top:80px"><div style="font:800 20px/1.55 P;color:#fff6e6">${P.a}</div>
       <div style="font:800 20px/1.55 P;color:#f1d396;margin-top:10px">${P.b}</div></div>`;
    h += `<div class="abs shadowtxt wfade2" style="left:24px;right:24px;top:640px;text-align:center"><div class="s" style="font-size:13px;color:#cfdbe5;line-height:1.6">${P.c}</div></div>`;
    h += i < 2 ? `<div class="wbtn" data-w="intronext" style="left:110px;right:110px;top:748px;height:50px"><b>다음</b></div>`
      : `<div class="wbtn" data-w="introgo" style="left:70px;right:70px;top:740px;height:58px"><b>출항</b><i>1부 뒤집힌 군도</i></div>`;
    h += `<div class="abs" style="left:0;right:0;top:812px;display:flex;justify-content:center;gap:6px">${[0, 1, 2].map(k => `<i style="width:6px;height:6px;border-radius:50%;background:${k === i ? '#e9c47c' : 'rgba(255,255,255,.2)'}"></i>`).join('')}</div>`;
    return h;
  }

  /* ================= 장 끝 장면 · 중간 사건 (항해 일지 한 쪽) ================= */
  /* ch 장 · k 컷 번호 · o = { reward: '한 줄' } */
  function scene(ch, k, o) {
    const C = CHAP[ch], cut = C.scene[k], many = C.scene.length > 1;
    let lines = ''; for (let y = 150; y < 600; y += 30) lines += `<path d="M44 ${y}H346" />`;
    const r = rng(ch * 7 + k);
    let h = `<div class="abs" style="inset:0;background:radial-gradient(90% 60% at 50% 40%,#1d2a33,#0a1015 75%)"></div>
     <div class="abs wpage" style="left:22px;right:22px;top:76px;height:580px;border-radius:10px;background:linear-gradient(180deg,#1f2b34,#18222a);box-shadow:0 20px 40px rgba(0,0,0,.5),inset 0 0 0 1px rgba(205,183,135,.25)"></div>
     <svg class="abs" style="left:0;top:0" width="390" height="844"><defs>${lakeDefs()}</defs><g stroke="#cdb787" stroke-width=".7" opacity=".12">${lines}</g>${motif(ch, k, r)}</svg>`;
    h += `<div class="skip" data-w="sceneskip">${many && k < C.scene.length - 1 ? '건너뛰기' : '닫기'}</div>`;
    h += `<div class="abs" style="left:44px;top:100px"><div class="k" style="color:#cdb787">항해 일지 · ${ch}장${many ? ` · ${k + 1} / ${C.scene.length}` : ''}</div><div style="font:800 12px/1.3 P;color:#8c9aa6;margin-top:4px">${C.name}</div></div>`;
    h += `<div class="abs wfade" style="left:44px;right:44px;top:478px"><div style="font:800 18px/1.65 P;color:#f3ead7">${cut[0]}<br><span style="color:#cdb787">${cut[1]}</span></div></div>`;
    if (o && o.reward && k === C.scene.length - 1) h += `<div class="abs" style="left:0;right:0;top:682px;text-align:center"><span class="wchip g">${o.reward}</span></div>`;
    h += `<div class="wbtn" data-w="scenenext" style="left:70px;right:70px;top:740px;height:54px"><b>${many && k < C.scene.length - 1 ? '다음' : (o && o.btn) || '해도로'}</b></div>`;
    return h;
  }
  /* 장면 그림: 장마다 다른 한 컷(섬 · 등대 · 밧줄 · 통 · 부표 · 해도) */
  function motif(ch, k, r) {
    const isle = `<path d="M80 300C110 270 160 262 196 268C232 262 286 272 312 304C330 330 312 372 270 384C236 394 214 380 196 384C170 392 130 396 104 374C76 352 64 322 80 300Z" fill="#2a3832" stroke="#cdb787" stroke-width="1.2" stroke-opacity=".6"/>`;
    const waves = [0, 1, 2, 3].map(i => `<path d="M${60 + i * 6} ${410 + i * 12}q20 -8 40 0t40 0t40 0t40 0t40 0t40 0" fill="none" stroke="#7fb3c7" stroke-width="1.4" opacity="${.5 - i * .1}"/>`).join('');
    const tower = (x, y, on, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-8 0L-5 -54H5L8 0Z" fill="#cfc2a6"/><path d="M-5 -40H5M-6 -22H6" stroke="#9a3d2e" stroke-width="5"/><rect x="-7" y="-64" width="14" height="10" fill="#26323d"/><path d="M-9 -64L0 -74L9 -64Z" fill="#3a4652"/>${on ? `<circle class="wlamp" cy="-59" r="5" fill="#ffd27a" filter="url(#wg)"/><path d="M0 -59L-70 -80V-38Z" fill="#ffe7a6" opacity=".12"/>` : ''}</g>`;
    switch (ch) {
      case 1: return isle + waves + tower(196, 330, 1, 1.2);
      case 2: return isle + waves + tower(140, 330, 1) + tower(256, 330, 1) + `<path d="M140 270Q198 240 256 270" stroke="#e9c47c" stroke-width="1.6" stroke-dasharray="4 5" fill="none"/>`;
      case 3: return waves + [0, 1, 2, 3, 4].map(i => `<g transform="translate(${90 + i * 48} ${300 + (i % 2) * 22}) rotate(${(r() - .5) * 24})"><rect x="-18" y="-18" width="36" height="34" rx="4" fill="#3a3326" stroke="#cdb787" stroke-opacity=".5"/><path d="M-18 -4H18M0 -18V16" stroke="#cdb787" stroke-opacity=".35"/><text y="6" text-anchor="middle" font-family="P" font-weight="900" font-size="16" fill="#cdb787" opacity=".6">?</text></g>`).join('') + `<rect x="40" y="250" width="310" height="140" fill="#cfd8e0" opacity=".05"/>`;
      case 4: return k === 0 ? waves + `<path d="M60 220Q120 180 190 220T330 220" stroke="#9fb3c2" stroke-width="2" fill="none" opacity=".5"/><path d="M80 250Q150 200 220 250T350 240" stroke="#9fb3c2" stroke-width="1.5" fill="none" opacity=".35"/>` + tower(300, 380, 0, .8) + `<path d="M290 386L330 300" stroke="#7fb3c7" stroke-width="1" stroke-dasharray="3 4"/>`
        : k === 1 ? waves + [0, 1, 2, 3, 4, 5].map(i => `<rect x="${70 + i * 40}" y="${330 - (i % 2) * 6}" width="8" height="${60 + i * 6}" fill="#5a4a36"/>`).join('') + `<rect x="66" y="326" width="250" height="8" fill="#7a6648"/>` + isle.replace('fill="#2a3832"', 'fill="#2a3832" transform="translate(110 -40) scale(.5)"')
          : waves + [110, 170, 230, 290].map(x => tower(x, 360, 1, .8)).join('');
      case 5: return waves + `<path d="M90 320C140 290 250 350 300 320" stroke="#c9b18a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M90 330C140 300 250 360 300 330" stroke="#8b7653" stroke-width="2" fill="none" opacity=".6"/>` + isle.replace('<path d="M80', '<path transform="translate(-60 30) scale(.45)" d="M80') + isle.replace('<path d="M80', '<path transform="translate(230 30) scale(.45)" d="M80');
      case 6: return waves + [0, 1].map(i => `<g transform="translate(${150 + i * 90} 320)"><rect x="-26" y="-50" width="52" height="70" rx="10" fill="#6b4a2a" stroke="#cdb787" stroke-opacity=".4"/><path d="M-26 -30H26M-26 0H26" stroke="#3b2a18" stroke-width="5"/><ellipse cy="-50" rx="26" ry="6" fill="#8a6640"/></g>`).join('');
      case 7: return waves + `<g transform="translate(196 340)"><path d="M-22 20Q0 34 22 20L14 -10H-14Z" fill="#b8473a"/><path d="M-16 6H16" stroke="#f3ead7" stroke-width="5"/><path d="M0 -10V-44" stroke="#cfc2a6" stroke-width="3"/><circle class="wlamp" cy="-46" r="4" fill="#ffd27a" filter="url(#wg)"/></g><rect x="176" y="290" width="40" height="30" rx="5" fill="#3a3326" stroke="#cdb787" stroke-opacity=".5"/>`;
      case 8: return k === 0 ? waves + `<path d="M70 240L330 240L300 380L100 380Z" fill="none" stroke="#7f8a7a" stroke-width="1" opacity=".5"/>` + [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${80 + i * 38} 240L${110 + i * 30} 380" stroke="#7f8a7a" stroke-width=".8" opacity=".4"/>`).join('') + `<rect x="160" y="290" width="80" height="56" fill="#cdbf9c" opacity=".7" transform="rotate(-8 200 318)"/>`
        : `<rect x="70" y="200" width="250" height="210" fill="#cdbf9c" opacity=".14" stroke="#cdb787" stroke-opacity=".4"/>` + [[100, 380], [150, 230], [300, 250], [290, 390], [110, 260]].map(([x, y]) => `<path d="M${x} ${y}L196 305" stroke="#e9c47c" stroke-width="1.2" stroke-dasharray="3 4" opacity=".7"/>`).join('') + tower(196, 330, k === 1, .7) + (k === 2 ? `<text x="110" y="400" font-family="P" font-weight="800" font-size="12" fill="#e7d8bf" opacity=".6">— 앞</text><text x="250" y="400" font-family="P" font-weight="800" font-size="12" fill="#9fc7e0" opacity=".6" transform="scale(1 1)">뒤 —</text>` : '');
      case 9: return isle + waves + `<g transform="translate(150 300) rotate(-6)" opacity=".9">${'<path d="M-20 0L20 0" stroke="#e7d8bf"/>'}</g>` + `<text x="110" y="250" font-family="P" font-weight="800" font-size="11" fill="#e7d8bf">썰물</text><text x="252" y="250" font-family="P" font-weight="800" font-size="11" fill="#9fc7e0">밀물</text>`;
      case 10: return isle + waves + tower(196, 330, 1, 1.1) + `<rect x="40" y="200" width="310" height="200" fill="#cfd8e0" opacity=".06"/><path d="M40 430Q200 410 350 430" stroke="#9fd6f5" stroke-width="2" opacity=".5" fill="none"/>`;
      default: return isle + waves;
    }
  }
  /* 장면 위 타일(장의 그림) — HTML 로 겹침 */
  function sceneTiles(ch) {
    const f = CHAP[ch].f;
    if (ch === 9) return tile(6, 118, 270, 66, 'transform:rotate(-6deg)') + tile(7, 206, 270, 66, 'transform:rotate(6deg)');
    if (ch === 10) return tile(-1, 130, 268, 54, 'transform:rotate(-5deg)') + tile(-1, 206, 268, 54, 'transform:rotate(5deg)');
    return '';
  }

  window.WORLD = { REGIONS, CHAP, PROLOGUE, worldMap, regionMap, introCut, scene, sceneTiles, star, lock, ICO, tile };
})();
