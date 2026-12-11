// 언어 — 화면 글은 모두 t(키) 로. 표는 strings.js 한 곳(번역가용). 판정 코드(sim · validate · patrolcheck · map · bots)는 한국어 원문 그대로 두고, 보일 때만 여기서 바꿈
import { STRINGS } from './strings.js?v=777828d376';
import { LEVEL } from './map.js?v=777828d376';

export const LANGS = ['ko', 'en'];
const KEY = 'tb.lang';
const pick = v => LANGS.includes(v) ? v : null;
const fromUrl = () => { try { const m = /[?&]lang=([a-z]{2})/.exec(location.search); return m ? pick(m[1]) : null; } catch (e) { return null; } };
const fromStore = () => { try { return pick(localStorage.getItem(KEY)); } catch (e) { return null; } };
const fromNav = () => { try { return /^ko/i.test(navigator.language || '') ? 'ko' : 'en'; } catch (e) { return 'en'; } };
/* 순서: 주소 ?lang= (저장 안 함) > 저장한 값 > 기기 언어(ko 면 한국어, 아니면 영어) */
let cur = fromUrl() || fromStore() || fromNav();
const listeners = [];

export function getLang() { return cur; }
export function setLang(v) {
  v = pick(v); if (!v || v === cur) return;
  cur = v;
  try { localStorage.setItem(KEY, v); } catch (e) { /* 무시 */ }
  applyDoc();
  listeners.forEach(f => f(v));
}
/* i18n.lang 으로 읽고 쓰기 */
export const i18n = { get lang() { return cur; }, set lang(v) { setLang(v); } };
export const onLangChange = f => listeners.push(f);

/* 글 하나: 지금 언어 → en → ko → 키 그대로. {이름} 채움 */
export function t(key, vars) {
  const e = STRINGS[key];
  let s = e ? (e[cur] ?? e.en ?? e.ko) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? String(vars[k]) : m);
  return s;
}
export const has = key => !!STRINGS[key];

/* 문서: <html lang> · 제목 · data-i18n(글) · data-i18n-aria(aria-label) */
export function applyDoc() {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = cur;
  document.title = t('doc.title');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

/* 지도 이름: map.js 의 LOOT · ESCAPES 는 한국어 name 그대로 → id 로 찾아 보임 */
/* 털 곳 이름: 지도별 키(loot.<지도>.<id>)가 있으면 그것 · 없으면 블록 1 키(loot.<id>) */
export const lootName = id => LEVEL && has('loot.' + LEVEL.id + '.' + id) ? t('loot.' + LEVEL.id + '.' + id) : t('loot.' + id);
/* 지도별 글: 키.<지도> 가 있으면 그것 */
export const lk = key => LEVEL && has(key + '.' + LEVEL.id) ? t(key + '.' + LEVEL.id) : t(key);
export const escapeName = id => t('esc.' + id);

/* 순찰 이름: 저장 · 서버에는 bots.js patrolName 의 한국어('수상한 문지기')가 남음 → 보일 때 낱말별로 바꿈.
   gen_patrols 가 붙인 ' Ⅱ' 같은 꼬리는 그대로. 모르는 이름이면 원문 그대로 */
const words = pre => { const a = []; for (let i = 0; STRINGS[pre + i]; i++) a.push(STRINGS[pre + i].ko); return a; };
const ADJ_KO = words('adj.'), NOUN_KO = words('noun.');
export function displayName(name) {
  if (!name || cur === 'ko') return name || '';
  const m = /^(\S+) (.+?)((?: [ⅠⅡⅢⅣⅤ]+)*)$/.exec(name);
  if (!m) return name;
  const a = ADJ_KO.indexOf(m[1]), n = NOUN_KO.indexOf(m[2]);
  if (a < 0 || n < 0) return name;
  return t('pname', { adj: t('adj.' + a), noun: t('noun.' + n) }) + m[3];
}

/* 서버 이유 코드 */
export const whyText = w => has('why.' + w) ? t('why.' + w) : String(w);

/* 한국어로 돌아오는 판정 글(validate.js 메시지 · 진행 이름 · patrolcheck 이유) → 지금 언어로. 모르면 원문 */
const KO_EXACT = {};
for (const k in STRINGS) if (/^(val|pc)\./.test(k) && !/\{/.test(STRINGS[k].ko)) KO_EXACT[STRINGS[k].ko] = k;
const lootByKo = ko => { for (let i = 0; STRINGS['loot.' + i]; i++) if (STRINGS['loot.' + i].ko === ko) return t('loot.' + i); return ko; };
export function trKo(text) {
  if (cur === 'ko' || !text) return text;
  if (KO_EXACT[text]) return t(KO_EXACT[text]);
  let m = /^(.+)까지 안 들키고 갈 길이 없어요$/.exec(text);
  if (m) return t('val.missTo', { names: m[1].split(' · ').map(lootByKo).join(' · ') });
  m = /^(\d+)초 만에 안 들키고 다 털어 나가는 길이 있어요$/.exec(text);
  if (m) return t('val.okA', { s: m[1] });
  return text;
}
