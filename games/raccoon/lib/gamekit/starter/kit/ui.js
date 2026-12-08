/* gamekit starter · UI 부품 (DOM 오버레이 — 어떤 엔진 위에도 얹힘)
   button · icon · modal(팝업) · toast · hud · coach(튜토리얼 손가락/말풍선) · loading bar
   - 모든 버튼은 누를 때 테마 효과음(tap) · 진동(설정) · 누름 연출. sfx: false 로 끌 수 있음
   - 팝업은 쌓임(stack) — 뒤로가기는 맨 위 팝업부터 닫음(dismissible 일 때)
   - 글은 짧게 · 넘침은 봇(bot.js)이 잡음 */
import { h, sleep } from './dom.js';

/* 아이콘: 24 격자 · 선 2px · currentColor (직접 그림) */
const P = {
  gear: '<path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.5 7.5 0 0 0-2.6-1.5L14 2.6h-4l-.5 2.4a7.5 7.5 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9c.8.7 1.6 1.2 2.6 1.5l.5 2.4h4l.5-2.4c1-.3 1.8-.8 2.6-1.5l2.3.9 2-3.4-2-1.5Z"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/>',
  retry: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4.5V9h-4.5"/>',
  bag: '<path d="M5.5 8h13l-1 12h-11l-1-12Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  coin: '<circle cx="12" cy="12" r="8.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="1.6"/><path d="M12 8.6v6.8" stroke="rgba(0,0,0,.3)" stroke-width="1.8"/>',
  star: '<path d="M12 2.8l2.85 5.95 6.55.85-4.8 4.5 1.2 6.5L12 17.4l-5.8 3.2 1.2-6.5-4.8-4.5 6.55-.85L12 2.8Z" fill="currentColor" stroke="none"/>',
  heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" fill="currentColor" stroke="none"/>',
  sound: '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3v-5Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  vibe: '<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4 9v6M20 9v6"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  ad: '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M10.2 9.2v5.6l4.6-2.8-4.6-2.8Z" fill="currentColor"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11M12 9c-1.5-3.5-5.5-4-5.5-1.5S10 9 12 9Zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 9 12 9Z"/>',
  spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  trash: '<path d="M5 7h14M9.5 7V5h5v2M7 7l1 12.5h8L17 7"/>',
  finger: '<path d="M9.2 3.8c-1 0-1.7.8-1.7 1.8v9.1l-1.6-1.6c-.7-.7-1.9-.7-2.6 0-.6.6-.7 1.6-.1 2.3l4.6 5.6c1 1.2 2.5 1.9 4 1.9h3.4c2.6 0 4.7-2.1 4.7-4.7v-4.6c0-1-.8-1.8-1.8-1.8-.4 0-.7.1-1 .3 0-1-.8-1.7-1.8-1.7-.5 0-.9.2-1.2.5-.2-.8-.9-1.4-1.7-1.4-.4 0-.8.1-1.1.4V5.6c0-1-.7-1.8-1.7-1.8Z" fill="currentColor" stroke="rgba(0,0,0,.35)" stroke-width="1"/>',
};
export function icon(name, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'gk-ico ' + cls); s.setAttribute('aria-hidden', 'true');
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.innerHTML = P[name] || '';
  return s;
}

export function createUI({ root, feel, t }) {
  const stack = [];
  const toasts = h('div.gk-toasts');
  root.append(toasts);

  /** 버튼: { label, icon, kind: primary|ghost|quiet|gold|ad|danger|icon, sub, tag, a(data-a), sfx(false 면 무음), bm(BM 단추), gold(골드 단추 — 원어데이만), onClick } */
  function button(o) {
    const kids = [];
    if (o.icon) kids.push(icon(o.icon, o.iconCls || ''));
    if (o.label != null) kids.push(o.html ? h('span', { html: o.label }) : h('span', o.label));
    if (o.sub) kids.push(h('span.gk-sub', o.sub));
    if (o.tag) kids.push(h('span.gk-tag', o.tag));
    const b = h('button.gk-btn', { type: 'button', 'data-a': o.a, 'aria-label': o.aria || (o.label == null ? o.icon : null), 'data-gk-bm': o.bm ? '1' : null, 'data-gk-gold': o.gold ? '1' : null }, kids);
    for (const c of String(o.kind || '').split(' ').filter(Boolean)) b.classList.add(c);
    if (o.wide) b.classList.add('wide');
    if (o.disabled) b.disabled = true;
    let busy = false;
    b.addEventListener('click', async (e) => {
      if (busy || b.disabled) return;
      if (o.sfx !== false) feel.sfx(o.sfx || 'tap');
      feel.vibe(8);
      if (!o.onClick) return;
      busy = true;
      try { await o.onClick(e, b); } finally { busy = false; }
    });
    return b;
  }

  /** 팝업: { title, body(글 또는 요소), actions: [button 옵션], dismissible(기본 true), x(닫기 버튼), cls, onClose } → { el, close, card } */
  function modal(o) {
    const card = h('div.gk-modal', { role: 'dialog', 'aria-modal': 'true', class: 'gk-modal ' + (o.cls || '') });
    const scrim = h('div.gk-scrim.gk-enter', card);
    let closed = false;
    const m = {
      el: scrim, card, dismissible: o.dismissible !== false,
      close(why = 'close') {
        if (closed) return; closed = true;
        const i = stack.indexOf(m); if (i >= 0) stack.splice(i, 1);
        scrim.classList.add('gk-enter'); setTimeout(() => scrim.remove(), 260);
        if (o.onClose) o.onClose(why);
      },
      get open() { return !closed; },
    };
    if (o.title) card.append(h('h2.gk-display.gk-h3', o.title));
    if (o.body != null) card.append(typeof o.body === 'string' ? h('p', o.body) : o.body);
    if (o.actions && o.actions.length) card.append(h('div.gk-stack', o.actions.map((a) => button({ wide: true, ...a, onClick: async (e, b) => { const r = a.onClick ? await a.onClick(e, b) : undefined; if (r !== false && a.keep !== true) m.close(a.a || 'action'); } }))));
    if (o.x !== false && m.dismissible) card.append(button({ icon: 'x', kind: 'gk-x', a: 'close', aria: t('close'), sfx: 'close', onClick: () => m.close('x') }));
    if (m.dismissible) scrim.addEventListener('click', (e) => { if (e.target === scrim) { feel.sfx('close'); m.close('scrim'); } });
    root.append(scrim); stack.push(m);
    feel.sfx(o.sfx || 'open');
    requestAnimationFrame(() => requestAnimationFrame(() => scrim.classList.remove('gk-enter')));
    return m;
  }
  /** 맨 위 팝업을 닫음(뒤로가기) — 닫았으면 true */
  function closeTop() {
    const m = stack[stack.length - 1];
    if (!m) return false;
    if (m.dismissible) m.close('back');
    return true;   /* 못 닫는 팝업(이어하기 카운트다운 등)도 뒤로가기를 먹음 — 앱이 게임을 닫지 않게 */
  }

  function toast(text, { kind = '', ms = 2200 } = {}) {
    const el = h('div.gk-toast.gk-enter', { role: 'status' }, text);
    if (kind) el.classList.add(kind);
    toasts.append(el);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('gk-enter')));
    setTimeout(() => { el.classList.add('gk-leave'); setTimeout(() => el.remove(), 300); }, ms);
    return el;
  }

  /** 상단 HUD: hud({ items: [{ id, icon, label, value, big, kind:'hearts', max }], pause: fn, gold: bool }) */
  function hud(o) {
    const el = h('div.gk-hud');
    const parts = {};
    for (const it of o.left || []) el.append(parts[it.id] = chip(it));
    el.append(h('div.gk-grow'));
    for (const it of o.right || []) el.append(parts[it.id] = chip(it));
    if (o.pause) el.append(parts.pause = button({ icon: 'pause', kind: 'icon', a: 'pause', aria: t('pause'), onClick: o.pause }));
    function chip(it) {
      if (it.kind === 'hearts') {
        const c = h('div.gk-chip.gk-hearts-chip', h('span.gk-hearts'));
        c._max = it.max || 3; c._set = (v) => { const box = c.firstChild; box.replaceChildren(...Array.from({ length: c._max }, (_, i) => icon('heart', i < v ? '' : 'off'))); };
        c._set(it.value ?? c._max); return c;
      }
      const v = h('span.gk-num', it.value ?? 0);
      const c = h('div.gk-chip', { 'data-gk-bm': it.bm ? '1' : null }, it.icon ? icon(it.icon, it.iconCls || '') : null, it.label ? h('span.gk-lbl', it.label) : null, v);
      if (it.big) c.classList.add('big');
      c._set = (x) => { const s = typeof x === 'number' ? x.toLocaleString('ko-KR') : String(x); if (v.textContent !== s) { v.textContent = s; if (it.bump !== false) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } } };
      return c;
    }
    return {
      el,
      set(id, v) { const p = parts[id]; if (p && p._set) p._set(v); },
      max(id, n) { const p = parts[id]; if (p) { p._max = n; } },
      show(id, on) { const p = parts[id]; if (p) p.style.display = on ? '' : 'none'; },
      part: (id) => parts[id],
    };
  }

  /**
   * 튜토리얼 손가락 + 말풍선: coach({ x, y (스테이지 px) 또는 el, text, sub, gesture: 'tap'|'swipe-left'|'swipe-right', spot: 반지름(px · 주변 어둡게) })
   * → { nudge(text), close() }  (게임은 기대한 행동이 오면 close · 다른 행동이면 nudge 로 이유를 보여 줌 — 말없이 거절 X)
   */
  function coach(o) {
    const layer = h('div.gk-coach');
    const sr = root.getBoundingClientRect();
    let x = o.x, y = o.y;
    if (o.el) { const r = o.el.getBoundingClientRect(); x = r.left - sr.left + r.width / 2; y = r.top - sr.top + r.height / 2; }
    if (o.spot) layer.append(h('div.gk-spot', { style: { background: `radial-gradient(circle at ${x}px ${y}px, transparent ${o.spot}px, rgba(0,0,0,.5) ${o.spot + 40}px)` } }));
    const f = h('div.gk-finger', icon('finger'));
    if (o.gesture && o.gesture !== 'tap') f.classList.add(o.gesture);
    f.style.left = x + 'px'; f.style.top = y + 'px';
    f.firstChild.style.width = '100%'; f.firstChild.style.height = '100%';
    const below = y < sr.height * 0.32;
    const b = h('div.gk-bubble', o.text, o.sub ? h('small', o.sub) : null);
    if (below) b.classList.add('below');
    b.style.left = Math.max(150, Math.min(sr.width - 150, x)) + 'px';
    if (below) b.style.top = (y + 64) + 'px'; else b.style.bottom = (sr.height - y + 22) + 'px';
    layer.append(f, b);
    root.append(layer);
    return {
      el: layer,
      nudge(text) { if (text) b.firstChild.textContent = text; b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); feel.vibe(20); },
      close() { layer.style.transition = 'opacity 200ms'; layer.style.opacity = '0'; setTimeout(() => layer.remove(), 220); },
    };
  }

  /** 숫자를 부드럽게 올리기(결과 점수) */
  async function countUp(el, to, ms = 700) {
    const t0 = performance.now(); to = Math.round(to);
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e).toLocaleString('ko-KR');
      if (k >= 1) return;
      await sleep(16);
    }
  }

  return { button, modal, closeTop, toast, hud, coach, icon, countUp, get modals() { return stack.slice(); } };
}
