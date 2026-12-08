/* 엔진 공통 — 동작 이벤트(타격 · 발소리 · 목소리 · 이펙트 · 전환 신호)
   이벤트 키 형식: { t(초 · 클립 시간), type, name, src }
     type: 'hit'(피해 판정) · 'foot'(발소리) · 'jump' · 'land' · 'voice'(기합) · 'sound' · 'fx' · 'toIdle'(서기 → 대기 전환 신호) · 그 밖은 원작 함수 이름 그대로
     src : 'clip'(원작 AnimationClip 이벤트) · 'graph'(원작 행동 트리 값) · 'rule'(데이터 규칙으로 찾음 — 근거는 rule 칸) · 'vehicle'(탈것 클립) · 'user'(게임이 붙임)
   데이터(events json, 게임이 만듦 · 도깨비 = _scripts/dkb_create/engine/build_events.py):
     { v:1, lists:[[[t, 원작함수, 인자]…]…], byPart:{ 파츠:{ 클립: lists 번호 } }, hit:{ actions:['atka','atkb'], byWeaponType:{Sword:0.27…}, default:0.23 } }
   규칙 타격(데이터에 타격 시점이 없는 공격 동작): 무기 렌더러 그림의 '주축 각도'(불투명 픽셀 2차 모멘트)를 키마다 재고,
   앞 키 대비 각도 변화가 가장 큰 키의 시각을 타격으로 본다 — 도트 클립은 회전을 '각도별 그림 교체'로 하므로 휘두르는 순간 = 각도가 가장 크게 바뀌는 키. */
import { sampleStep } from './rig_player.js';
import { expand } from './motion_compose.js';

function typeOf(fn, arg) {
  if (fn === 'PlaySoundForSurface') return /FOOT/.test(arg) ? 'foot' : /JUMP/.test(arg) ? 'jump' : /LAND/.test(arg) ? 'land' : 'sound';
  if (fn === 'PlaySound') return /VOX/.test(arg) ? 'voice' : 'sound';
  if (fn === 'StdToIdleMotion') return 'toIdle';
  return fn;
}

/* 스프라이트 하나의 불투명 픽셀 통계(무게중심 · 주축 각도 · 상자) — part.cache 에 둠 */
export function spriteStats(part, name, lut, skin) {
  const ck = 'st|' + name; const hit = part.cache.get(ck); if (hit) return hit;
  const s = part.sprites[name]; const tex = s && part.tex[s.tex]; if (!tex) return null;
  const [rx, ry, rw, rh] = s.rect; const w = Math.max(1, Math.round(rw)), h = Math.max(1, Math.round(rh));
  const x0 = Math.round(rx), y0 = tex.h - Math.round(ry) - h;
  const n = lut.length / 4, sn = skin ? skin.length / 4 : 0;
  let m = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, bx0 = 1e9, by0 = 1e9, bx1 = -1, by1 = -1;
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const px = x0 + xx, py = y0 + yy; if (px < 0 || py < 0 || px >= tex.w || py >= tex.h) continue;
    const i = tex.idx[py * tex.w + px]; let q, src;
    if (i < n) { src = lut; q = i * 4; } else if (skin) { src = skin; q = Math.min(i - n, sn - 1) * 4; } else continue;
    if (!src[q + 3] || (src[q] === 255 && src[q + 1] === 0 && src[q + 2] === 255)) continue;
    m++; sx += xx; sy += yy; sxx += xx * xx; syy += yy * yy; sxy += xx * yy;
    if (xx < bx0) bx0 = xx; if (xx > bx1) bx1 = xx; if (yy < by0) by0 = yy; if (yy > by1) by1 = yy;
  }
  let r = null;
  if (m) {
    const cx = sx / m, cy = sy / m, u20 = sxx / m - cx * cx, u02 = syy / m - cy * cy, u11 = sxy / m - cx * cy;
    r = { n: m, cx, cy, angle: 0.5 * Math.atan2(2 * u11, u20 - u02), elong: Math.sqrt(Math.max(0, (u20 - u02) ** 2 + 4 * u11 * u11)) / Math.max(1e-6, u20 + u02), box: [bx0, by0, bx1 + 1, by1 + 1], w, h };
  } else r = { n: 0, box: null, w, h };
  part.cache.set(ck, r); return r;
}

/* 규칙 타격: 무기 렌더러의 키마다 주축 각도 → 변화가 가장 큰 키 */
export function inferHit(P, weaponRels) {
  const L = P.layers.find((l) => weaponRels.includes(l.rel) && l.part.clips[P.clip] && l.part.clips[P.clip].tracks[l.rel] && (l.part.clips[P.clip].tracks[l.rel].sprite || []).some(([, s]) => s));
  if (!L) return null;
  const c = L.part.clips[P.clip]; const tr = c.tracks[L.rel]; const r = L.part.renderers[L.rel];
  const lut = L.lut || L.part.lut[r.baseLUT]; const skin = r.skinLUT ? L.part.lut[r.skinLUT] : null;
  const keys = []; let last = null;
  for (const [t, s] of tr.sprite) {
    if (t >= c.len - 1e-4 || !s || s === last) continue; last = s;
    if (sampleStep(tr.active, t) === 0) continue;
    const st = spriteStats(L.part, s, lut, skin); if (!st || !st.n) continue;
    keys.push({ t, s, a: st.angle * 180 / Math.PI, e: st.elong });
  }
  if (keys.length < 2) return null;
  let best = null;
  for (let i = 1; i < keys.length; i++) {
    let d = Math.abs(keys[i].a - keys[i - 1].a) % 180; if (d > 90) d = 180 - d;   /* 주축은 180도 대칭 */
    if (!best || d > best.d) best = { t: keys[i].t, d, from: keys[i - 1].s, to: keys[i].s, next: keys[i + 1] ? keys[i + 1].t : c.len };
  }
  /* t = 휘두른 그림이 처음 보이는 키 · next = 그 그림이 끝나는 키(타격 프레임 구간 [t, next)) */
  return best && { t: +best.t.toFixed(4), next: +best.next.toFixed(4), deg: +best.d.toFixed(1), rel: L.rel, keys: keys.length, from: best.from, to: best.to };
}

export function createEventTable(json, opt = {}) {
  const J = json || { lists: [], byPart: {}, hit: null };
  const ruleRe = opt.hitRule || /(_atk[ab]_|_spl[abc]_|^avatar_10_|_flog_)/;   /* 타격 규칙을 쓸 클립(대기 · 걷기 · 감정은 무기가 흔들려도 타격 아님) */
  const weaponRels = opt.weaponRels || ['Weapon', 'Weapon_back'];
  const cache = new Map();
  function clipEv(partName, clip) { const m = J.byPart[partName]; const i = m && m[clip]; return i == null ? [] : J.lists[i] || []; }
  /* 포즈 묶음 P 의 이벤트(정렬) */
  function forPose(P) {
    const ck = P.clip + '|' + P.layers.map((l) => l.part.name).join(',') + '|' + (P.veh ? P.veh.name : '') + '|' + (P.weaponType || '');
    if (cache.has(ck)) return cache.get(ck);
    const out = []; const seen = new Set();
    const push = (e) => { const k = e.type + '|' + e.name + '|' + e.t.toFixed(3); if (seen.has(k)) return; seen.add(k); out.push(e); };
    const names = [...new Set(P.layers.map((l) => l.part.name))];
    if (P.our) {
      /* 우리 동작: 구간마다 원작 클립 이벤트를 그 구간 시간으로 옮김(멈춤 구간은 없음) */
      for (const sg of expand(P.our, P.dirName, P.clsFor || (() => '01')).segs) {
        if (sg.hold) continue;
        for (const n of names) for (const [t, fn, arg] of clipEv(n, sg.src)) if (t >= sg.from - 1e-6 && t < sg.to - 1e-6) push({ t: +(sg.t0 + (t - sg.from) / sg.speed).toFixed(4), type: typeOf(fn, arg), name: arg || fn, src: 'clip', clip: sg.src });
        const act = (sg.src.match(/^avatar_0[123]_(atk[ab])_/) || [])[1];
        if (act && J.hit && J.hit.actions.includes(act)) { const h = (J.hit.byWeaponType || {})[P.weaponType] ?? J.hit.default; if (h >= sg.from && h < sg.to) push({ t: +(sg.t0 + (h - sg.from) / sg.speed).toFixed(4), type: 'hit', name: 'DamageToTarget', src: 'graph', clip: sg.src }); }
      }
    } else {
      for (const n of names) for (const [t, fn, arg] of clipEv(n, P.clip)) push({ t, type: typeOf(fn, arg), name: arg || fn, src: 'clip' });
      if (P.veh && P.veh.events) for (const e of P.veh.events) if (e.fn !== 'SortingOrder') push({ t: e.t, type: typeOf(e.fn, e.s), name: e.s || e.fn, src: 'vehicle' });
      const act = P.act; let hasHit = false;
      if (act && J.hit && J.hit.actions.includes(act)) { const h = (J.hit.byWeaponType || {})[P.weaponType] ?? J.hit.default; push({ t: h, type: 'hit', name: 'DamageToTarget', src: 'graph', weaponType: P.weaponType || null }); hasHit = true; }
      if (!hasHit && ruleRe.test(P.clip)) { const r = inferHit(P, weaponRels); if (r) push({ t: r.t, type: 'hit', name: 'rule', src: 'rule', rule: `무기 주축 각도 변화 최대 ${r.deg}° (${r.from} → ${r.to}, 키 ${r.keys}개)` }); }
    }
    out.sort((a, b) => a.t - b.t);
    cache.set(ck, out); return out;
  }
  return { forPose, inferHit: (P) => inferHit(P, weaponRels), json: J };
}

/* [t0, t1) 사이 이벤트를 차례로 부름 — 반복 동작이면 끝을 넘어갈 때 앞에서 다시 · 한 번 도는 동작의 끝(atEnd)에서는 t = 길이 이벤트(착지 등)도 */
export function fireBetween(list, t0, t1, len, loop, cb, atEnd) {
  if (!list.length || t1 <= t0) return;
  if (!loop || !len) { for (const e of list) if (e.t >= t0 - 1e-6 && (e.t < t1 - 1e-6 || (atEnd && e.t <= t1 + 1e-6))) cb(e); return; }
  let a = t0, guard = 0;
  while (a < t1 - 1e-9 && guard++ < 64) {
    const base = Math.floor(a / len + 1e-9) * len; const b = Math.min(t1, base + len);
    for (const e of list) { const et = base + e.t; if (et >= a - 1e-6 && et < b - 1e-6) cb(e); }
    a = b;
  }
}
