/* 엔진 공통 — 동작 합성기 ('우리 동작': 원작 클립 구간을 이어 붙이고 파츠 묶음 키를 얹은 새 동작)
   도깨비 확장 모드(games/dokkaebi/create/ours.js)에서 옮김 — 동작 편집기 UI 는 게임 쪽, 해석기는 엔진.
   그림을 새로 그리지 않는다: 그림 이름 대신 '어느 원작 클립의 몇 초'로 적어 두고, 파츠마다 자기 클립에서 같은 순간의 그림을 꺼낸다.
   결과는 파츠마다 원작 클립과 같은 꼴({len, tracks:{렌더러:{posx,posy,active,sprite}}})로 펼쳐 part.clips 에 넣는다 → rig_player drawRig 그대로.
   형식(motion v1): { id, name, ride, loop, vclip?, seq:[{src,from,to,speed,repeat,hold?,mirror}], tracks:{ '<묶음>[@방향]': {pose:[[t,{src,at}|null]], dx:[[t,px]], dy:[[t,px]], active:[[t,1|0|null]]} } } */
import { sampleStep } from './rig_player.js';

export const DIR5 = ['down', 'ledwn', 'left', 'leup', 'up'];
/* 파츠 묶음 → 렌더러(원작 프리팹 렌더러 이름). 'all' 은 모든 렌더러 · 묶음 키가 'all' 키보다 앞선다 */
export const GROUPS = [
  { k: 'all', ko: '전체', rels: null },
  { k: 'body', ko: '몸', rels: ['Body'] },
  { k: 'armA', ko: '앞팔', rels: ['Arm_A', 'Arm_C'] },
  { k: 'armB', ko: '뒷팔', rels: ['Arm_B'] },
  { k: 'head', ko: '머리', rels: ['Head', 'Head_B', 'Mouth', 'Mouth_Acc', 'Face_Acc', 'Hair', 'Hair_back', 'Helmet', 'Helmet_Back'] },
  { k: 'weapon', ko: '무기', rels: ['Weapon', 'Weapon_back'] },
  { k: 'sub', ko: '보조무기', rels: ['Shield', 'Shield_back', 'Dagger', 'Dagger_back', 'Arrow', 'Arrow_Back', 'Quiver'] },
];
const REL_GROUP = {}; for (const g of GROUPS) if (g.rels) for (const r of g.rels) REL_GROUP[r] = g.k;
/* 묶음마다 대표 렌더러(그림 라이브러리 · 썸네일용) */
export const REP = { all: 'Body', body: 'Body', armA: 'Arm_A', armB: 'Arm_B', head: 'Hair', weapon: 'Weapon', sub: 'Shield' };

/* 원작 클립 이름 틀: {cls} = 무기 계열(01/02/03 · 지금 무기에 맞게) · {dir} = 방향(down · ledwn · left · leup · up) */
export function fillSrc(src, dir, clsFor) {
  let s = src.replace('{dir}', dir);
  if (s.includes('{cls}')) { const act = s.replace(/^avatar_\{cls\}_/, '').replace(new RegExp('_' + dir + '$'), ''); s = s.replace('{cls}', clsFor(act)); }
  return s;
}
/* 구간 펼치기: 반복 · 속도 · 멈춤(hold) → 시간 줄 위 구간 목록 */
export function expand(M, dir, clsFor) {
  const segs = []; let t = 0;
  for (const q of M.seq || []) {
    const rep = Math.max(1, q.repeat || 1), sp = q.speed > 0 ? q.speed : 1;
    const dur = q.hold > 0 ? q.hold : Math.max(0, (q.to - q.from) / sp);
    for (let r = 0; r < rep; r++) { if (dur <= 0) continue; segs.push({ t0: t, t1: t + dur, src: fillSrc(q.src, dir, clsFor), from: q.from, to: q.to, speed: sp, hold: q.hold > 0, mirror: !!q.mirror, q }); t += dur; }
  }
  return { segs, len: +t.toFixed(4) };
}
const segAt = (segs, t) => segs.find((s) => t >= s.t0 - 1e-6 && t < s.t1 - 1e-6) || segs[segs.length - 1];
/* 키 목록 [[t, v]] 계단 값 — 값이 null 이면 '구간을 따라감' */
export function stepKey(list, t) { if (!list || !list.length) return undefined; let v; for (const [kt, kv] of list) { if (kt <= t + 1e-6) v = kv; else break; } return v; }
/* 파츠 하나 · 렌더러 하나 · 원작 클립 시각 → 상태 (엔진 poseOf 와 같은 규칙: 클립이 없으면 이 파츠는 그 동작에 없음) */
function sampleRel(part, clip, rel, t) {
  const c = part.clips[clip]; if (!c) return null;
  const tr = c.tracks[rel]; if (!tr) return { active: 0, sprite: null, x: 0, y: 0 };
  return { active: sampleStep(tr.active, t), sprite: sampleStep(tr.sprite, t) || null, x: sampleStep(tr.posx, t) || 0, y: sampleStep(tr.posy, t) || 0 };
}
/* 쓰이는 원작 클립(구간 + 포즈 키) — 묶음 파일을 미리 받으려고 */
export function srcClips(M, dir, clsFor) {
  const s = new Set(expand(M, dir, clsFor).segs.map((g) => g.src));
  for (const tr of Object.values(M.tracks || {})) for (const [, p] of tr.pose || []) if (p && p.src) s.add(fillSrc(p.src, dir, clsFor));
  return [...s];
}
/* 펼치기: 파츠마다 원작 클립 꼴로 만들어 part.clips[name] 에 넣는다 */
export function compileFor(part, M, dir, clsFor, name) {
  const { segs, len } = expand(M, dir, clsFor); if (!segs.length) return null;
  const T = new Set([0]);
  for (const s of segs) {
    T.add(+s.t0.toFixed(4));
    if (s.hold) continue;
    const c = part.clips[s.src]; if (!c) continue;
    for (const tr of Object.values(c.tracks)) for (const k of ['sprite', 'posx', 'posy', 'active']) for (const [kt] of tr[k] || []) if (kt >= s.from - 1e-6 && kt < s.to - 1e-6) T.add(+(s.t0 + (kt - s.from) / s.speed).toFixed(4));
  }
  for (const [tk, tr] of Object.entries(M.tracks || {})) { if (tk.includes('@') && !tk.endsWith('@' + dir)) continue; for (const k of ['pose', 'dx', 'dy', 'active']) for (const [kt] of tr[k] || []) if (kt < len) T.add(+kt.toFixed(4)); }
  const times = [...T].filter((t) => t < len - 1e-6).sort((a, b) => a - b);
  const tracks = {};
  for (const rel of Object.keys(part.renderers)) {
    /* 키 우선순위: 묶음@방향 > 묶음 > all@방향 > all ('@방향' = 그 방향에서만 쓰는 키 — 방향마다 어깨 위치가 조금 다를 때) */
    const g = REL_GROUP[rel]; const TT = M.tracks || {}; const trs = [g && TT[g + '@' + dir], g && TT[g], TT['all@' + dir], TT.all].filter(Boolean);
    const out = { posx: [], posy: [], active: [], sprite: [] };
    const push = (k, t, v) => { const L = out[k]; if (!L.length || L[L.length - 1][1] !== v) L.push([t, v]); };
    for (const t of times) {
      const s = segAt(segs, t); const st = s.hold ? s.from : s.from + (t - s.t0) * s.speed;
      let v = sampleRel(part, s.src, rel, Math.min(st, s.to - 1e-4));
      let dx = 0, dy = 0, act;
      for (const tr of trs.slice().reverse()) {   /* 'all' 먼저 · 묶음 키가 덮어씀 */
        const p = stepKey(tr.pose, t); if (p && p.src) { const pv = sampleRel(part, fillSrc(p.src, dir, clsFor), rel, p.at || 0); v = pv; }
        const ddx = stepKey(tr.dx, t), ddy = stepKey(tr.dy, t); if (ddx != null) dx = ddx; if (ddy != null) dy = ddy;
        const a = stepKey(tr.active, t); if (a != null) act = a;
      }
      if (!v) v = { active: 0, sprite: null, x: 0, y: 0 };
      push('active', t, act != null ? act : (v.active === 0 || !v.sprite ? 0 : 1));
      push('sprite', t, v.sprite);
      push('posx', t, +(v.x + dx / 50).toFixed(4)); push('posy', t, +(v.y + dy / 50).toFixed(4));
    }
    tracks[rel] = out;
  }
  const clip = { len, loop: M.loop !== false, ours: M.id, tracks };
  part.clips[name] = clip; return clip;
}
/* 구간의 좌우 반전(방향 미러) 키 */
export function mirrorTrack(M, dir, clsFor) { return expand(M, dir, clsFor).segs.map((s) => [s.t0, s.mirror]); }
