// www → oneaday.kr 진행 옮기기 키 목록 (2026-12-01 운영 · team/dev/tasks/261201-toss-web/intent.md 2절 · 총괄 조건 ①)
//   www.oneaday.kr(원스토어 고정판)과 oneaday.kr(웹)은 저장 공간이 따로 → 웹 첫 실행에 한 번 www 쪽 저장을 받아 옴
//   받는 쪽(move-in.html) · 보내는 쪽(www 고정판 move.html — tools/os_pin.mjs 가 이 목록을 그대로 심음) 둘 다 이 목록만 주고받음
//   새 게임 저장은 catalog.js SAVES 에 넣으면 따라옴 · 앱 키는 아래 APP 에 (기기 전용 · 임시 값은 넣지 않음)
import { SAVES, SAVES_ALWAYS } from './catalog.js?v=b19f0c5b17';

/* 앱 상태 (계정 없이 이 기기에만 있는 것): 하루 기록 · 링 · 출석 · 영수증 · 점방 내 정보 · 한 단어 · 설치 · 화면 모드 · 기기 번호 */
const APP = ['oneaday_v1', 'oad_days', 'oad_did', 'oad_first', 'oad_set_at', 'oad_theme', 'oad_tab', 'oad_tabs4',
  'oad_receipts', 'oad_fortune_me', 'oad_fortune_partner', 'oad_fortune_pack', 'oad_fme_cloud', 'oad_freebie',
  'oad_oneword', 'oad_ow_dex', 'oad_ow_type', 'oad_ow_age', 'oad_nr_seen', 'oad_rank_nick_asked',
  'oad_installed', 'oad_install_done', 'oad_install_gift', 'oad_own_game', 'oad_own_set', 'oad_src1', 'oad_chat', 'oad_ai'];
/* 이름이 이렇게 시작하는 키 전부: 운세 상대별 기록 · 골드 표시 · 로그인 세션(구글 · Supabase — 같은 계정으로 이어짐) */
const PREFIX = ['oad_fortune_partner_', 'oad_gold_'];
const AUTH = /^sb-[a-z0-9]{10,40}-auth-token$/;

const games = [...Object.values(SAVES), ...Object.values(SAVES_ALWAYS)].flat();
export const MOVE_EXACT = [...new Set([...APP, ...games.filter(k => !k.endsWith('*'))])];
export const MOVE_PREFIX = [...PREFIX, ...games.filter(k => k.endsWith('*')).map(k => k.slice(0, -1))];
export const MOVE_AUTH = AUTH.source;
/* 이 키를 옮겨도 되나 */
export const movable = k => typeof k === 'string' && k.length <= 80 && (MOVE_EXACT.includes(k) || MOVE_PREFIX.some(p => k.startsWith(p)) || AUTH.test(k));
/* 웹 주소(oneaday.kr · 로컬 시험 oneaday.test) → 짝 www 주소 · 그 밖(test.oneaday.kr 등)은 옮기기 없음 */
export const APEX = ['oneaday.kr', 'oneaday.test'];
export const wwwOf = loc => (APEX.includes(loc.hostname) ? `${loc.protocol}//www.${loc.host}` : '');
