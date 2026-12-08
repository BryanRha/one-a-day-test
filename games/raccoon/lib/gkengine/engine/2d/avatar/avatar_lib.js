/* 엔진 공통 — 아바타 라이브러리(파츠 로더 + 조립기)
   '캐릭터 정의(파츠 목록 + 염색 + 무기 계열 + 탈것)' + '동작' + '방향' → 그릴 수 있는 포즈 묶음(P).
   도깨비 확장 모드(games/dokkaebi/create/ext.js)의 조립 코드를 그대로 옮겨 일반화했다(같은 입력이면 같은 그림 — 회귀 시트로 확인).
   게임 경로 · 표 · 색 목록은 cfg 로 받는다. 규격(겹침 · 방향 · 클립 이름)은 profile(profile_dokkaebi.js).

   cfg = {
     partsBase, vehiclesBase,                 파츠 · 탈것 폴더 URL(끝 '/')
     profile,                                 리그 규격
     catalog,                                 { slots:{칸:[{name,gender,type,kind,vci,pairSub…}]}, sets:[…], motions:[{base,dirs,dirList}], skillWeapon:{계열:파츠} }
     vehicles,                                { vehicles:[{part,headMode}], offTable:[…] } (없으면 탈것 없음)
     colorHex(group, id) → 'rrggbb'|null      헤어 · 눈 색 번호 → 색(문자열 hex 를 그대로 받으면 그 색)
     ourMotions() → [motion v1 …]             우리 동작 목록(motion_compose.js 형식)
     defVehicle                               탈것 동작인데 탈것이 없을 때
   }
   look(평면 꼴 — 확장 모드 X 와 같음) = { gender, body, hair, eyes, mouth, face, faceAcc, mouthAcc, hat, weapon, sub, hairColor, eyeColor, dye:{칸:{슬롯:hex}}, vehicle, motion, dir }
   캐릭터 정의 v1(avatar_def.js) 은 normalizeDef 로 look 이 된다. */
import { loadRigPart, drawRig, rigQuads, mergeRigClips, sampleStep } from './rig_player.js';
import { dyeLUT } from './dye.js';
import { compileFor, srcClips, mirrorTrack } from './motion_compose.js';

export function createAvatarLibrary(cfg) {
  const PR = cfg.profile; const DIRS = PR.dirs, ORDER = PR.order;
  const EP = cfg.partsBase, VP = cfg.vehiclesBase;
  const cat = () => cfg.catalog || { slots: {}, sets: [], motions: [], skillWeapon: {} };
  const ours = () => (cfg.ourMotions ? cfg.ourMotions() : []);

  /* ---------- 불러오기(같은 이름은 한 번만) ---------- */
  const parts = new Map(), groups = new Map(), vparts = new Map();
  function part(name) {
    if (!name) return Promise.resolve(null);
    if (!parts.has(name)) parts.set(name, loadRigPart(EP + name + '/').then((p) => { p.name = name; return p; }).catch((e) => { console.warn('avatar part', name, e); return null; }));
    return parts.get(name);
  }
  /* 동작 묶음(g/<묶음>.json)을 필요할 때만 받아 붙임 */
  async function partG(name, grp) {
    const p = await part(name); if (!p) return null;
    const k = name + '|' + grp;
    if (!groups.has(k)) groups.set(k, (async () => {
      if (!p.groupsMeta) p.groupsMeta = (await (await fetch(EP + name + '/part.json')).json()).groups || {};
      if (!p.groupsMeta[grp]) return;
      const j = await (await fetch(EP + name + '/g/' + grp + '.json')).json(); await mergeRigClips(p, j);
    })().catch((e) => console.warn('avatar grp', k, e)));
    await groups.get(k); return p;
  }
  /* 탈것 파츠(렌더러 Pet_Back · Pet_Front + RiddingSocket 위치 키) — part.json 한 파일에 클립까지 */
  function vpart(name) {
    if (!name || !VP) return Promise.resolve(null);
    if (!vparts.has(name)) vparts.set(name, loadRigPart(VP + name + '/').then(async (p) => { p.name = name; p.meta = await (await fetch(VP + name + '/part.json')).json(); return p; }).catch((e) => { console.warn('vehicle', name, e); return null; }));
    return vparts.get(name);
  }

  /* ---------- 표 조회 ---------- */
  const find = (k, n) => (cat().slots[k] || []).find((r) => r.name === n);
  const wType = (n) => { const w = find('weapon', n); return w ? w.type : null; };
  function subKindOk(wn, sn) { const st = PR.subKinds[wType(wn)]; const s = find('sub', sn); return !!(st && s && s.kind === st); }

  /* ---------- 염색 ---------- */
  const dyeCache = new Map();
  function dyedLUT(pt, rel, hex, slotIdx) {
    const r = pt.renderers[rel]; if (!hex || !r || !r.dye) return null;
    const k = pt.id + rel + hex + '|' + slotIdx;
    if (!dyeCache.has(k)) {
      const dy = slotIdx == null ? r.dye : { ...r.dye, slots: [r.dye.slots[slotIdx]].filter(Boolean) };
      dyeCache.set(k, dyeLUT(pt.lut[r.baseLUT], dy, hex));
    }
    return dyeCache.get(k);
  }
  /* 의상 염색: CustomDyeData 슬롯마다 색 하나 — 슬롯을 차례로 칠함 [근사 · 셰이더 수식 못 봄] */
  function costumeLUT(pt, rel, cols) {
    const r = pt.renderers[rel]; if (!r || !r.dye || !cols || !Object.keys(cols).length) return null;
    const k = pt.id + rel + JSON.stringify(cols);
    if (!dyeCache.has(k)) {
      let lut = pt.lut[r.baseLUT];
      r.dye.slots.forEach((s, i) => { if (cols[i]) lut = dyeLUT(lut, { ...r.dye, slots: [s] }, cols[i]); });
      dyeCache.set(k, lut);
    }
    return dyeCache.get(k);
  }
  const hexOf = (group, id) => (typeof id === 'string' && /^#?[0-9a-f]{6}$/i.test(id) ? id.replace('#', '') : (id && cfg.colorHex ? cfg.colorHex(group, id) : null));

  /* ---------- 레이어 만들기(칸 → 렌더러별 레이어) ---------- */
  async function buildLayers(x) {
    const names = { body: x.body, eyes: x.eyes, mouth: x.mouth, hair: x.hair === 'fake_hair' ? null : x.hair, face: x.face === 'fake_face' ? null : x.face,
      faceAcc: x.faceAcc, mouthAcc: x.mouthAcc, hat: x.hat, weapon: x.weapon, sub: x.sub && subKindOk(x.weapon, x.sub) ? x.sub : null };
    const L = {}; await Promise.all(Object.entries(names).map(async ([k, n]) => { L[k] = await part(n); }));
    /* 모자 프리팹 VisualChangeInfos: 경로(Null/Hair · Null/Hair_back)마다 State — 0 그대로 · 1 '_equip' 스프라이트 */
    const hatRec = x.hat && find('hat', x.hat); const hatVci = {};
    if (hatRec) for (const v of hatRec.vci || []) hatVci[v.Path.split('/').pop()] = v.State;
    const hatState = Math.max(0, ...Object.values(hatVci));
    const hairHex = hexOf('Dye_Color_hair', x.hairColor), eyeHex = hexOf('Dye_Color_eye', x.eyeColor);
    const dye = x.dye || {};
    const byRel = {};
    const add = (k, extra) => { const pt = L[k]; if (!pt) return; for (const rel of Object.keys(pt.renderers)) byRel[rel] = Object.assign({ part: pt, rel, slot: k }, extra ? extra(rel, pt) : {}); };
    const cd = (k) => (rel, pt) => { const lut = costumeLUT(pt, rel, dye[k]); return lut ? { lut, key: 'd' + JSON.stringify(dye[k]) } : {}; };
    add('body', cd('body')); add('eyes', (rel, pt) => { const l = dyedLUT(pt, rel, eyeHex); return l ? { lut: l, key: 'e' + eyeHex } : {}; });
    add('face'); add('mouth'); add('faceAcc'); add('mouthAcc');
    add('hair', (rel, pt) => { const l = dyedLUT(pt, rel, hairHex); const o = l ? { lut: l, key: 'h' + hairHex } : {};
      if (hatVci[rel] === 1) Object.assign(o, { spriteMap: (n) => { const e = n.split('@')[0] + '_equip'; return pt.sprites[e] ? e : n; }, key: 'eq' + (hairHex || '') });
      return o; });
    add('hat', cd('hat')); add('weapon', cd('weapon')); add('sub', cd('sub'));
    return { byRel, L, names, hatState };
  }
  /* 이 무기 파츠가 그 계열 · 동작 클립에 무기 그림을 실제로 갖고 있나 */
  function weaponHas(wp, cls, act, dir) {
    if (!wp) return true;
    const cl = wp.clips['avatar_' + cls + '_' + act + '_' + dir] || wp.clips['avatar_' + cls + '_' + act + '_down'];
    const tr = cl && cl.tracks; if (!tr) return false;
    return PR.weaponRels.some((n) => tr[n] && tr[n].sprite && tr[n].sprite.some(([, s]) => s));
  }
  /* 무기 계열: 기본 대기 그림이 있는 계열을 먼저, 그 동작 그림이 그 계열에 없으면 다른 계열 */
  async function clsPicker(lay, dirName) {
    const wp = lay.L.weapon;
    for (const c of PR.classes) await partG(lay.names.weapon, 'c' + c);
    let base = PR.classes[0]; if (wp) for (const c of PR.classes) if (weaponHas(wp, c, 'cmn_idle', 'down')) { base = c; break; }
    return (act) => { for (const c of [base, ...PR.classes]) if (weaponHas(wp, c, act, dirName)) return c; return base; };
  }
  async function resolveClip(x, lay, dirName) {
    const [kind, act] = x.motion.split(':');
    if (kind === 'cls') {
      const cf = await clsPicker(lay, dirName); const cls = x.weaponClass && x.weaponClass !== 'auto' ? x.weaponClass : cf(act);   /* 정의에 계열을 박았으면 그 계열 */
      return { clip: 'avatar_' + cls + '_' + act + '_' + dirName, cls, dirs: 5, act };
    }
    if (kind === 'ride') return { clip: 'avatar_00_ride_' + act + '_' + dirName, cls: null, dirs: 5, ride: true, vclip: 'avatar_00_ride_' + act + '_' + dirName, act: 'ride_' + act };
    if (kind === 'our') {
      const M = ours().find((m) => m.id === act); if (!M) return { clip: 'avatar_01_cmn_idle_' + dirName, cls: '01', dirs: 5 };
      const cf = await clsPicker(lay, dirName);
      return { clip: 'our|' + M.id + '|' + (M._v || 0) + '|' + dirName + '|' + cf('cmn_idle') + '|' + (lay.names.weapon || ''), cls: cf('atka'), dirs: 5, our: M, clsFor: cf, ride: !!M.ride,
        vclip: M.ride ? (M.vclip || 'avatar_00_ride_idle').replace('{dir}', dirName).replace(/(_(down|ledwn|left|leup|up))?$/, '_' + dirName) : null };
    }
    const m = cat().motions.find((z) => z.base === act);
    /* 한 방향만 있는 동작(프롤로그 등)은 그 방향 고정 · 방향 없는 동작(감정 표현)은 그대로 */
    if (m && m.dirList && m.dirList.length === 1) return { clip: act + '_' + m.dirList[0], cls: null, dirs: 0 };
    return { clip: m && m.dirs ? act + '_' + dirName : act, cls: null, dirs: m ? m.dirs : 0 };
  }
  /* look → 포즈 묶음 P { layers, clip, cls, flip, len, missing, veh, mirror, our, … } */
  async function prepare(x) {
    const lay = await buildLayers(x);
    const [dirName, flip] = DIRS[x.dir];
    const rc = await resolveClip(x, lay, dirName);
    const grp = PR.groupOf(rc.clip);
    /* 스킬 동작(avatar_10_<계열>)의 무기 칸 = 스킬 무기 파츠(이름 대응) */
    const fam = rc.clip.startsWith('avatar_10_') ? rc.clip.split('_')[2] : null;
    const skillW = fam && (cat().skillWeapon || {})[fam];
    if (skillW) { const sp = await partG(skillW, grp); if (sp) { for (const rel of Object.keys(sp.renderers)) lay.byRel[rel] = { part: sp, rel, slot: 'skillWeapon' }; for (const r of ['Shield', 'Shield_back', 'Dagger', 'Dagger_back', 'Arrow', 'Arrow_Back']) delete lay.byRel[r]; } }
    const names = Object.values(lay.names).filter(Boolean);
    let mirror = null;
    if (rc.our) {
      const grps = new Set(srcClips(rc.our, dirName, rc.clsFor).map(PR.groupOf));
      await Promise.all(names.flatMap((n) => [...grps].map((gq) => partG(n, gq))));
      const seen = new Set();
      for (const l of ORDER.map((r) => lay.byRel[r]).filter(Boolean)) { if (seen.has(l.part)) continue; seen.add(l.part); if (!l.part.clips[rc.clip]) compileFor(l.part, rc.our, dirName, rc.clsFor, rc.clip); }
      mirror = mirrorTrack(rc.our, dirName, rc.clsFor);
    } else await Promise.all(names.map((n) => partG(n, grp)));
    const layers = ORDER.map((r) => lay.byRel[r]).filter(Boolean);
    const missing = [...new Set(layers.filter((l) => !l.part.clips[rc.clip]).map((l) => l.slot))];
    const body = lay.L.body; let len = body && body.clips[rc.clip] ? body.clips[rc.clip].len : 0;
    let veh = null;
    if (rc.ride) {
      const vn = x.vehicle || cfg.defVehicle; const vp = await vpart(vn);
      if (vp && vp.clips[rc.vclip]) { veh = { part: vp, name: vn, clip: rc.vclip, len: vp.clips[rc.vclip].len, socket: vp.meta.clips[rc.vclip].socket, events: vp.meta.clips[rc.vclip].events };
        if (!rc.our) len = veh.len;
        const V = cfg.vehicles || { vehicles: [], offTable: [] };
        const vr = V.vehicles.find((z) => z.part === vn) || V.offTable.find((z) => z.part === vn);
        veh.headMode = vr && vr.headMode; }
    }
    /* 변신형 탈것: 몸 · 팔 · 모자 · 무기를 빼고 머리 파츠만 태움 */
    if (veh && veh.headMode) for (const l of layers.slice()) if (['body', 'hat', 'weapon', 'sub'].includes(l.slot)) layers.splice(layers.indexOf(l), 1);
    return { layers: layers.filter((l) => l.part.clips[rc.clip]), clip: rc.clip, cls: rc.cls, flip: !!flip && rc.dirs > 0, len, missing, hatState: lay.hatState, dirs: rc.dirs, names: lay.names, skillW,
      veh, mirror, our: rc.our || null, clsFor: rc.clsFor || null, noPause: !!(rc.ride || rc.our), act: rc.act || null, dirName, weaponType: wType(lay.names.weapon) };
  }

  /* ---------- 그리기: 탈것이면 뒤(Pet_Back) → 캐릭터(RiddingSocket 위치로) → 앞(Pet_Front) · '미러' 구간은 좌우 한 번 더 ---------- */
  function emitPose(emit, P, t, ox, oy, dir) {
    const flip = P.mirror ? P.flip !== !!sampleStep(P.mirror, t) : P.flip;
    const ls = PR.orderFor(P.layers, dir);
    if (!P.veh) { emit(ls, { clip: P.clip, t, ox, oy, flip }); return; }
    const v = P.veh, vt = v.len ? t % v.len : 0;
    const sx = (sampleStep(v.socket.x, vt) || 0) * PR.ppu, sy = (sampleStep(v.socket.y, vt) || 0) * PR.ppu;
    const vo = { clip: v.clip, t: vt, ox, oy, flip: P.flip };
    emit([{ part: v.part, rel: 'Pet_Back' }], vo);
    const body = P.layers.find((l) => l.slot === 'body'); const rl = body && body.part.clips[P.clip] ? body.part.clips[P.clip].len : 0;
    emit(ls, { clip: P.clip, t: P.our ? t : (rl ? t % rl : t), ox: Math.round(ox + (P.flip ? -sx : sx)), oy: Math.round(oy - sy), flip });
    emit([{ part: v.part, rel: 'Pet_Front' }], vo);
  }
  const draw = (g, P, t, ox, oy, dir) => emitPose((ls, o) => drawRig(g, ls, o), P, t, ox, oy, dir === undefined ? P.dirName : dir);
  const quads = (P, t, ox, oy, dir, out = []) => { emitPose((ls, o) => rigQuads(ls, o, out), P, t, ox, oy, dir === undefined ? P.dirName : dir); return out; };

  return { cfg, profile: PR, DIRS, ORDER, part, partG, vpart, find, wType, subKindOk, buildLayers, clsPicker, resolveClip, prepare, draw, quads, emitPose, hexOf };
}
