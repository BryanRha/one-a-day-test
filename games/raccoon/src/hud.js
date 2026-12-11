/* 행동 줄(아래 VIEW.barH) · 고정 스틱 · 단추 2개(구르기 · 던지기) · 망토 칩 · 도감 창 — DOM(kit 테마 토큰 --gk-*)
   단추는 차례로 열림(첫 방: 없음 → 캔 주우면 던지기 → 두 번째 방 구르기) · 던지기는 누르고 끌어 조준(포인터 캡처) */
import { VIEW, MOVE, LOOT, comboMul } from './constants.js?v=28aad55267';
import { FOOD_LIST, ROOMS } from './rooms.js?v=28aad55267';
import { drawFood } from './art.js?v=28aad55267';

const CSS = `
.rc-bar{position:absolute;left:0;right:0;bottom:0;height:${VIEW.barH}px;padding:12px 14px calc(8px + env(safe-area-inset-bottom,0px));box-sizing:border-box;display:flex;flex-direction:column;gap:4px;
  background:linear-gradient(180deg,rgba(11,14,21,.86) 0%,rgba(11,14,21,.94) 16%,rgba(11,14,21,.97) 100%);pointer-events:auto;user-select:none;-webkit-user-select:none;touch-action:none}
.rc-top{display:flex;align-items:baseline;gap:10px;min-width:0;height:26px}
.rc-sack{display:flex;align-items:baseline;gap:7px;font-weight:800;font-size:19px;white-space:nowrap;flex:none}
.rc-sack .rc-mul{color:var(--gk-accent);font-size:17px}
.rc-next{flex:1 1 auto;min-width:0;font-size:13px;font-weight:650;color:#c8ccd4;text-shadow:0 1px 2px rgba(0,0,0,.6);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right}
.rc-next b{color:var(--gk-text)}
.rc-ctl{flex:1 1 auto;display:flex;align-items:center;gap:10px;min-height:0}
.rc-bar.lefty .rc-ctl{flex-direction:row-reverse}
.rc-mid{flex:1 1 auto;min-width:0}
.rc-side{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.rc-bar.lefty .rc-side{align-items:flex-start}
.rc-bar.lefty .rc-btns{flex-direction:row-reverse}
.rc-stick{position:relative;flex:none;width:${VIEW.stickR * 2}px;height:${VIEW.stickR * 2}px;border-radius:50%;touch-action:none;
  background:radial-gradient(circle,rgba(110,231,183,.13) 0 ${Math.round(MOVE.crawlMax * 100) - 1}%,rgba(255,255,255,.16) ${Math.round(MOVE.crawlMax * 100) - 1}% ${Math.round(MOVE.crawlMax * 100)}%,rgba(255,255,255,.035) ${Math.round(MOVE.crawlMax * 100)}% ${Math.round(MOVE.walkMax * 100) - 1}%,rgba(255,255,255,.16) ${Math.round(MOVE.walkMax * 100) - 1}% ${Math.round(MOVE.walkMax * 100)}%,rgba(255,170,90,.09) ${Math.round(MOVE.walkMax * 100)}% 70.7%);
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.16),0 8px 20px rgba(0,0,0,.35)}
.rc-stick .rc-gl{position:absolute;left:50%;transform:translateX(-50%);font-size:9.5px;font-weight:750;letter-spacing:.5px;color:rgba(255,255,255,.34);pointer-events:none;white-space:nowrap}
.rc-stick .rc-knob{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;pointer-events:none;
  background:radial-gradient(circle at 38% 32%,rgba(255,255,255,.42),rgba(255,255,255,.12) 70%);box-shadow:inset 0 0 0 2px rgba(255,255,255,.35),0 4px 10px rgba(0,0,0,.4);
  display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#0b0e15;transition:background-color 120ms}
.rc-stick.on .rc-knob{background:var(--rc-k,#f0f0fa);box-shadow:0 0 0 6px color-mix(in srgb,var(--rc-k,#fff) 22%,transparent),0 4px 10px rgba(0,0,0,.4)}
.rc-stick.on{box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--rc-k,#fff) 55%,transparent),0 8px 20px rgba(0,0,0,.35)}
.rc-chip{display:inline-flex;align-items:center;gap:7px;height:44px;flex:none;min-width:44px;padding:0 13px 0 10px;border-radius:12px;border:0;font:inherit;font-size:14px;font-weight:800;
  color:#e8f2fa;background:color-mix(in srgb,var(--gk-accent2) 20%,#141824);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--gk-accent2) 75%,transparent);cursor:pointer}
.rc-chip svg{width:20px;height:20px;flex:none}
.rc-chip.ready{animation:rc-ready 2.2s var(--gk-ease) infinite}
@keyframes rc-ready{50%{box-shadow:inset 0 0 0 2px var(--gk-accent2),0 0 0 5px color-mix(in srgb,var(--gk-accent2) 22%,transparent),0 0 16px color-mix(in srgb,var(--gk-accent2) 45%,transparent)}}
.rc-chip.on{color:#0b1a14;background:var(--gk-good);box-shadow:none;animation:none}
.rc-chip[hidden]{display:none}
.rc-btns{display:flex;gap:12px;align-items:center}
.rc-btn{position:relative;width:${VIEW.btn}px;height:${VIEW.btn}px;border-radius:50%;border:0;padding:0;font:inherit;color:var(--gk-text);cursor:pointer;touch-action:none;
  background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.14),rgba(255,255,255,.04) 60%),var(--gk-surface);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.14),0 6px 16px rgba(0,0,0,.4);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;transition:transform 120ms}
.rc-btn:active,.rc-btn.press{transform:scale(.92)}
.rc-btn svg{width:26px;height:26px}
.rc-btn .rc-l{font-size:11px;font-weight:750;color:var(--gk-dim);line-height:1}
.rc-btn .rc-n{position:absolute;top:-4px;right:-4px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--gk-accent);color:var(--gk-accent-ink);font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center}
.rc-btn .rc-cd{position:absolute;inset:0;border-radius:50%;background:conic-gradient(rgba(0,0,0,.55) var(--p,0%),transparent 0)}
.rc-btn.off{opacity:.42}
.rc-btn[hidden]{display:none}
.rc-btn.new{animation:rc-pop 700ms var(--gk-ease) 2}
@keyframes rc-pop{40%{transform:scale(1.18);box-shadow:0 0 0 6px color-mix(in srgb,var(--gk-accent) 40%,transparent)}}
.rc-dex{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:4px 0 14px}
.rc-dex .c{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 2px;border-radius:12px;background:var(--gk-surface2)}
.rc-dex canvas{width:46px;height:46px}
.rc-dex .n{font-size:11px;line-height:1.2;color:var(--gk-dim);text-align:center;word-break:keep-all;min-height:26px}
.rc-dex .c.got .n{color:var(--gk-text)}
.rc-dex .c.leg{background:color-mix(in srgb,var(--gk-gold) 12%,var(--gk-surface2))}
.rc-dexhead{display:flex;justify-content:space-between;font-size:13px;color:var(--gk-dim);margin:0 2px 8px}
.rc-ch{display:flex;flex-direction:column;gap:6px;margin:6px 0 4px;text-align:left}
.rc-ch .r{display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:8px 10px;border-radius:10px;background:var(--gk-surface2)}
.rc-ch .s{letter-spacing:2px;color:var(--gk-dim)}
.rc-ch .s b{color:var(--gk-gold)}
.rc-scroll{max-height:min(56vh,460px);overflow:auto;margin:0 -6px;padding:0 6px}
`;
const SVG = {
  roll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v4.5h-4.5"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>',
  cloak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3c-3 0-5 2.5-5 5.5V12l-3 8h16l-3-8V8.5C17 5.5 15 3 12 3z"/><path d="M9.5 9.5h.01M14.5 9.5h.01" stroke-linecap="round" stroke-width="2.6"/></svg>',
  throw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="12" width="9" height="7" rx="2"/><path d="M8 12V9M14 7c2-3 5-3 6-1M17 4l3 2-2 3"/></svg>',
};

export function createHud(K, { onRoll, onThrowStart, onThrowMove, onThrowEnd, onCloak }) {
  if (!document.getElementById('rc-css')) { const s = document.createElement('style'); s.id = 'rc-css'; s.textContent = CSS; document.head.append(s); }
  const h = K.h;
  const sack = h('span', '자루 0'), mul = h('span.rc-mul', ''), next = h('div.rc-next', '야식을 주워요');
  /* 망토(1회성): 원형 행동 단추와 모양부터 다름 — 둥근 네모 토큰 · 푸른 테 · 쓸 수 있으면 숨 쉬듯 빛남 */
  const cloakT = h('span', '망토 ×0'), cloak = h('button.rc-chip', { type: 'button', 'data-a': 'rc_cloak', 'aria-label': '투명 망토', hidden: true }, cloakT);
  cloak.insertAdjacentHTML('afterbegin', SVG.cloak);
  const roll = h('button.rc-btn', { type: 'button', 'data-a': 'rc_roll', 'aria-label': '구르기', hidden: true });
  roll.innerHTML = SVG.roll + '<span class="rc-l">구르기</span><i class="rc-cd"></i>';
  const thr = h('button.rc-btn', { type: 'button', 'data-a': 'rc_throw', 'aria-label': '던지기', hidden: true });
  thr.innerHTML = SVG.throw + '<span class="rc-l">던지기</span><i class="rc-cd"></i><b class="rc-n">0</b>';
  /* 고정 스틱(대표 12-08): 받침은 늘 보임 · 구간 글씨는 은은하게(살살 · 걷기 · 달리기) */
  const knob = h('i.rc-knob', '');
  const stick = h('div.rc-stick', { 'data-a': 'rc_stick', 'aria-label': '이동 스틱' },
    h('span.rc-gl', { style: { top: `${Math.round(VIEW.stickR * (1 - MOVE.walkMax) * 0.5 - 5)}px` } }, '달리기'),
    h('span.rc-gl', { style: { top: `${Math.round(VIEW.stickR * (1 - (MOVE.crawlMax + MOVE.walkMax) / 2) - 5)}px` } }, '걷기'),
    knob);
  const el = h('div.rc-bar', h('div.rc-top', h('div.rc-sack', sack, mul), next), h('div.rc-ctl', stick, h('div.rc-mid'), h('div.rc-side', cloak, h('div.rc-btns', roll, thr))));
  /* 누르는 순간에 반응(click 은 손을 뗄 때라 늦음) */
  roll.addEventListener('pointerdown', (e) => { e.preventDefault(); roll.classList.add('press'); onRoll(); });
  roll.addEventListener('pointerup', () => roll.classList.remove('press'));
  roll.addEventListener('pointerleave', () => roll.classList.remove('press'));
  let aim = null;
  thr.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { thr.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    const p = K.toLogical(e.clientX, e.clientY); aim = { id: e.pointerId, x0: p.x, y0: p.y }; thr.classList.add('press'); onThrowStart();
  });
  thr.addEventListener('pointermove', (e) => { if (!aim || e.pointerId !== aim.id) return; const p = K.toLogical(e.clientX, e.clientY); onThrowMove(p.x - aim.x0, p.y - aim.y0); });
  const end = (e, cancel) => { if (!aim || e.pointerId !== aim.id) return; const p = K.toLogical(e.clientX, e.clientY); thr.classList.remove('press'); onThrowEnd(p.x - aim.x0, p.y - aim.y0, cancel); aim = null; };
  thr.addEventListener('pointerup', (e) => end(e, false));
  thr.addEventListener('pointercancel', (e) => end(e, true));
  cloak.addEventListener('click', () => onCloak());

  let last = '', lastK = '';
  return {
    el,
    mount(screen) { if (el.parentNode !== screen) screen.append(el); },
    /** 매 프레임(바뀐 것만 고침) */
    set(o) {
      const key = JSON.stringify(o);
      if (key === last) return; last = key;
      sack.textContent = `자루 ${o.n}`;
      mul.textContent = o.n >= 2 ? `×${comboMul(o.n).toFixed(2)}` : '';
      if (o.exitK > 0) next.replaceChildren('창문으로 나가는 중…');
      else if (o.n === 0) next.replaceChildren(o.first ? '스틱을 밀어요' : '야식을 주워요');
      else if (o.n >= 6) next.replaceChildren(h('b', '×2.00 최고'), ' · 창문으로 나가요');
      else next.replaceChildren('+1 → ', h('b', `×${comboMul(o.n + 1).toFixed(2)}`), ` · 지금 ${o.val}`);
      roll.hidden = !o.rollOn; thr.hidden = !o.throwOn;
      roll.classList.toggle('off', !!o.rollOff); thr.classList.toggle('off', !o.lures);
      roll.querySelector('.rc-cd').style.setProperty('--p', Math.round(o.rollCd * 100) + '%');
      thr.querySelector('.rc-cd').style.setProperty('--p', Math.round(o.lureCd * 100) + '%');
      thr.querySelector('.rc-n').textContent = String(o.lures);
      cloak.hidden = !o.cloakShow; cloakT.textContent = o.cloakOn ? '망토 쓰는 중' : `망토 ×${o.cloaks}`; cloak.classList.toggle('on', !!o.cloakOn); cloak.classList.toggle('ready', !o.cloakOn && o.cloaks > 0);
    },
    stick,
    /** 스틱이 시작되는 구역인가 — 단추 · 칩이 아니고, 스틱 쪽 절반(왼손 설정이면 오른쪽) */
    stickZone(e) {
      if (e.target.closest && e.target.closest('.rc-btn,.rc-chip')) return false;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
      return el.classList.contains('lefty') ? x > 0.44 : x < 0.56;
    },
    /** 받침 중심(논리 px) */
    stickCenter() { const r = stick.getBoundingClientRect(); return K.toLogical(r.left + r.width / 2, r.top + r.height / 2); },
    /** 손잡이 · 단 색(매 프레임 · 논리 px 편차) */
    knob(on, dx, dy, gear, lock) {
      const k = on ? `${on}|${Math.round(dx)}|${Math.round(dy)}|${gear}|${lock}` : '';
      if (k === lastK) return; lastK = k;
      stick.classList.toggle('on', !!on);
      if (!on) { knob.style.transform = ''; knob.textContent = ''; return; }
      const L = Math.hypot(dx, dy), m = Math.min(L, VIEW.stickR), x = L > 0 ? dx / L * m : 0, y = L > 0 ? dy / L * m : 0;
      knob.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      stick.style.setProperty('--rc-k', lock ? '#a0a5af' : gear === 'crawl' ? '#6ee7b7' : gear === 'sprint' ? '#ffaa5a' : '#f0f0fa');
      knob.textContent = L < 3 ? '' : gear === 'crawl' ? '살살' : gear === 'walk' ? '걷기' : gear === 'sprint' ? '달리기' : '';
    },
    setLefty(on) { el.classList.toggle('lefty', !!on); },
    pop(which) { const b = which === 'roll' ? roll : thr; b.classList.remove('new'); void b.offsetWidth; b.classList.add('new'); },
    btn: (which) => (which === 'roll' ? roll : which === 'cloak' ? cloak : thr),
  };
}

/** 도감 창 — 야식 21칸 + 방 도전 18칸 */
export function openDex(K, G) {
  const h = K.h, dex = G.dex || {}, ch = G.ch || {};
  const got = FOOD_LIST.filter((f) => dex[f.id]).length;
  const grid = h('div.rc-dex', FOOD_LIST.map((f) => {
    const has = !!dex[f.id];
    const cv = h('canvas', { width: 92, height: 92 });
    const g = cv.getContext('2d'); g.translate(46, 46);
    if (has) drawFood(g, f, 54, f.kind !== 'snack');
    else { g.globalAlpha = 0.5; g.fillStyle = '#2a2f3a'; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); g.fillStyle = '#6a7080'; g.font = '800 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2); }
    const label = has ? f.name : f.kind === 'legend' ? '전설 · 3%' : f.kind === 'golden' ? '황금' : f.kind === 'fridge' ? '냉장고' : '간식';
    return h('div.c' + (has ? '.got' : '') + (f.kind === 'legend' ? '.leg' : ''), cv, h('div.n', label));
  }));
  const rows = ROOMS.map((r) => {
    const c = ch[r.id] || {};
    const star = (k, t) => (c[k] ? h('b', '★') : '☆');
    return h('div.r', h('span', `${r.name} · ${r.sub}`), h('span.s', star('clean'), star('par'), star('six')));
  });
  const stars = ROOMS.reduce((a, r) => a + ['clean', 'par', 'six'].filter((k) => (ch[r.id] || {})[k]).length, 0);
  const body = h('div.rc-scroll',
    h('div.rc-dexhead', h('span', `야식 ${got} / ${FOOD_LIST.length}`), h('span', '전설은 방마다 3%')),
    grid,
    h('div.rc-dexhead', h('span', `방 도전 ${stars} / ${ROOMS.length * 3}`), h('span', '안 들킴 · 시간 · 6개')),
    h('div.rc-ch', rows));
  return K.ui.modal({ title: '야식 도감', body, actions: [{ label: '닫기', kind: 'quiet', a: 'dex_close' }] });
}
export { LOOT };
