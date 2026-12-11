// 순찰 공유 서버 연결(시험 서버만) — 서버가 꺼져 있거나 안 닿으면 조용히 혼자 하기(봇 순찰 · 내 순찰)로 돌아간다(막힘 0).
// 계정: 기기 계정(표만 이 기기에 저장) · 스팀 계정이 생기면 hello 에 스팀 표를 실어 보냄(docs/server_schema.md)
import { SIM_VER } from './sim.js?v=777828d376';

/* 시험 서버(oneaday-test 의 Edge Function). 실서버는 대표 결정 뒤 따로 */
export const ENDPOINT = 'https://sicpmenbyeptkyslqisw.supabase.co/functions/v1/theirbeat-beat';
const KEY = 'tb.net';
const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
const put = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* 무시 */ } };
export const net = { on: !/[?&]offline=1/.test(location.search), last: null };

async function call(act, body = {}, auth = true, ms = 15000) {
  if (!net.on) return { ok: false, why: 'offline' };
  const me = get(), ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(ENDPOINT, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...(auth && me ? { Authorization: 'Bearer ' + me.token } : {}) }, body: JSON.stringify({ act, simVer: SIM_VER, ...body }) });
    const j = await r.json().catch(() => ({ ok: false, why: 'json' }));
    net.last = { act, status: r.status, ok: j.ok };
    return j;
  } catch (e) { net.last = { act, err: String(e.message || e) }; return { ok: false, why: 'network' }; } finally { clearTimeout(timer); }
}
/* 계정 받기(처음 한 번) — 표가 틀리면(서버 초기화 등) 새로 받음 */
export async function ensureAccount() {
  let me = get(); if (me && me.token) return me;
  const steamTicket = window.tbDesktop && window.tbDesktop.steam && window.tbDesktop.steam.ticket ? await window.tbDesktop.steam.ticket() : null;
  const r = await call('hello', steamTicket ? { steamTicket } : {}, false);
  if (!r.ok) return null;
  me = { token: r.token, id: r.id, kind: r.kind, at: Date.now() }; put(me); return me;
}
async function authed(act, body, ms) {
  if (!(await ensureAccount())) return { ok: false, why: 'no-account' };
  let r = await call(act, body, true, ms);
  if (r.why === 'auth') { put(null); if (await ensureAccount()) r = await call(act, body, true, ms); }
  return r;
}
export const assign = () => authed('assign', {});
export const report = (run, log, claim) => authed('report', { run, log, claim }, 30000);
export const upload = patrol => authed('upload', { patrol }, 30000);
export const news = since => authed('news', { since });
export const mine = () => authed('mine', {});
/* 이유 코드 → 화면 글은 strings.js 'why.*' (i18n.whyText) */
export { whyText } from './i18n.js?v=777828d376';
