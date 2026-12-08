/* 엔진 공통 — 캐릭터 정의(데이터 형식 v1)
   게임 · 툴 · 서버가 주고받는 '이 캐릭터는 무엇을 입었나' 한 덩어리. 그림 · 동작은 라이브러리(avatar_lib.js)가 파츠에서 꺼낸다.

   {
     "format": "avatar-def", "v": 1, "rig": "dokkaebi-avatar",       // rig = 프로필 이름(profile_*.js)
     "gender": "Male" | "Female",
     "parts": { "body", "hair", "eyes", "mouth", "face", "faceAcc", "mouthAcc", "hat", "weapon", "sub" },   // 파츠 프리팹 이름 · 없으면 null
     "colors": { "hair": 990005 | "a83a2c", "eyes": … },              // 색 번호(게임 색표) 또는 6자리 hex
     "dye": { "body": { "0": "#c03030" }, "hat": {…}, "weapon": {…}, "sub": {…} },   // CustomDyeData 슬롯 번호 → 색
     "vehicle": null | "vehicle_01_0001_a",                           // 탈것 프리팹(탈것 동작 때 씀)
     "weaponClass": "auto" | "01" | "02" | "03"                       // 무기 계열(자동 = 무기 그림이 있는 계열)
   }
   도깨비 확장 모드 결과 JSON 의 ext 칸(평면 꼴)도 lookToDef 로 바로 바꿀 수 있다. */

export const AVATAR_DEF_VERSION = 1;
export const PART_SLOTS = ['body', 'hair', 'eyes', 'mouth', 'face', 'faceAcc', 'mouthAcc', 'hat', 'weapon', 'sub'];

export function makeDef(o = {}) {
  const parts = {}; for (const k of PART_SLOTS) parts[k] = (o.parts && o.parts[k]) || null;
  return { format: 'avatar-def', v: AVATAR_DEF_VERSION, rig: o.rig || 'dokkaebi-avatar', gender: o.gender || 'Male', parts,
    colors: Object.assign({}, o.colors), dye: JSON.parse(JSON.stringify(o.dye || {})), vehicle: o.vehicle || null, weaponClass: o.weaponClass || 'auto' };
}
/* 이전 판 · 평면 꼴을 v1 로 올림 (v 가 없으면 평면 꼴로 봄) */
export function upgradeDef(d) {
  if (!d) return makeDef();
  if (d.format === 'avatar-def' && d.v === AVATAR_DEF_VERSION) return d;
  if (d.format === 'avatar-def' && d.v > AVATAR_DEF_VERSION) throw new Error('avatar-def v' + d.v + ' 는 이 엔진(v' + AVATAR_DEF_VERSION + ')보다 새 판');
  return lookToDef(d);
}
/* 정의 → 라이브러리 look(평면 꼴) */
export function normalizeDef(def, extra = {}) {
  const d = upgradeDef(def); const p = d.parts || {};
  return Object.assign({ gender: d.gender, body: p.body, hair: p.hair || 'fake_hair', eyes: p.eyes, mouth: p.mouth, face: p.face || 'fake_face', faceAcc: p.faceAcc || null, mouthAcc: p.mouthAcc || null,
    hat: p.hat || null, weapon: p.weapon || null, sub: p.sub || null, hairColor: (d.colors || {}).hair || 0, eyeColor: (d.colors || {}).eyes || 0, dye: d.dye || {}, vehicle: d.vehicle || null,
    weaponClass: d.weaponClass || 'auto', motion: 'cls:cmn_idle', dir: 0 }, extra);
}
/* look(평면 꼴) → 정의 v1 */
export function lookToDef(x) {
  const parts = {}; for (const k of PART_SLOTS) parts[k] = x[k] && x[k] !== 'fake_hair' && x[k] !== 'fake_face' ? x[k] : null;
  return makeDef({ gender: x.gender, parts, colors: { hair: x.hairColor || 0, eyes: x.eyeColor || 0 }, dye: x.dye, vehicle: x.vehicle, weaponClass: x.weaponClass });
}
/* 표(catalog)에 대고 점검: 없는 파츠 · 성별 안 맞음 · 보조무기 종류 안 맞음 */
export function validateDef(def, lib) {
  const d = upgradeDef(def); const out = [];
  const gs = d.gender === 'Male' ? 'm' : 'w';
  for (const k of PART_SLOTS) {
    const n = d.parts[k]; if (!n) continue;
    const r = lib.find(k, n);
    if (!r) { out.push(k + ' 표에 없음: ' + n); continue; }
    if (r.gender && r.gender !== 'u' && r.gender !== gs) out.push(k + ' 성별 안 맞음: ' + n);
  }
  if (d.parts.sub && !lib.subKindOk(d.parts.weapon, d.parts.sub)) out.push('보조무기 종류가 무기와 안 맞음: ' + d.parts.weapon + ' + ' + d.parts.sub);
  if (!d.parts.body) out.push('몸 없음');
  return out;
}
