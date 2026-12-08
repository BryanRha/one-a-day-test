/* gamekit starter · 테마 토큰
   게임마다 색 · 글꼴 · 모서리 · 그림자 · 움직임 · 효과음 · 이펙트를 이 토큰으로 바꾼다(공통 캐릭터 톤 강요 X — 장르에 맞게).
   UI CSS(ui.css)는 전부 --gk-* 변수만 쓰므로, 토큰만 바꾸면 모든 화면이 따라 바뀐다.
     createGame({ theme: 'noir' })                       기본 테마 이름
     createGame({ theme: { ...THEMES.noir, accent: '#7fd1b9', sfx: { tap: 'click-soft' } } })   일부만 바꾸기
   기본 noir: 세련된 성인 취향(짙은 먹색 + 놋쇠 강조 · 얇은 선 · 깊은 그림자 · 차분한 움직임) */

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Apple SD Gothic Neo", Pretendard, "Noto Sans KR", "Segoe UI", Roboto, sans-serif';
const DISPLAY = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Apple SD Gothic Neo", Pretendard, "Noto Sans KR", sans-serif';

/* 효과음 이름은 plinkfx 274개 중에서(gamekit/demo/sfx.html 로 들어 보고 고름) */
const SFX_DEFAULT = {
  tap: 'click-soft', open: 'menu-open', close: 'menu-close', ok: 'confirm', cancel: 'cancel', toggle: 'toggle-on', toggleOff: 'toggle-off',
  error: 'deny', coin: 'coin', reward: 'coin-double', star: 'star', best: 'highscore', unlock: 'unlock', start: 'round-start',
  over: 'power-down', count: 'tick', page: 'swipe',
};
/* 이펙트 이름은 pixelfx 244개 중에서(gamekit/demo/fx.html) — copy_to.mjs --starter 가 이 셋을 자동으로 같이 복사 */
const FX_DEFAULT = { reward: 'ui/confetti', star: 'pickups/power-star', pop: 'pickups/collect-burst' };

export const THEMES = {
  noir: {
    name: 'noir', scheme: 'dark',
    bg: '#0e1014', bg2: '#171a21', surface: 'rgba(23,26,33,.88)', surface2: 'rgba(255,255,255,.055)', line: 'rgba(255,255,255,.09)',
    text: '#f3f1ec', dim: '#9aa0ab', accent: '#e4b25e', accentInk: '#1d1406', accent2: '#8fb7c9',
    good: '#73c69c', bad: '#e88371', gold: '#f2c55c', scrim: 'rgba(6,7,10,.62)',
    font: FONT, display: DISPLAY, displayWeight: 800, tracking: '-0.02em',
    radius: '20px', radiusSm: '13px', radiusPill: '999px',
    shadow: '0 18px 48px rgba(0,0,0,.5), 0 2px 0 rgba(255,255,255,.04) inset', shadowSm: '0 6px 18px rgba(0,0,0,.35)',
    blur: '14px', ease: 'cubic-bezier(.2,.8,.2,1)', dur: '260ms', press: '.96',
    fxPalette: 'gold', sfx: SFX_DEFAULT, fx: FX_DEFAULT,
  },
  paper: {
    name: 'paper', scheme: 'light',
    bg: '#f4efe6', bg2: '#e9e1d3', surface: 'rgba(255,252,246,.94)', surface2: 'rgba(40,30,20,.05)', line: 'rgba(40,30,20,.12)',
    text: '#26211b', dim: '#7c7266', accent: '#c4532f', accentInk: '#fff8f1', accent2: '#3d6b62',
    good: '#3f8a5f', bad: '#c4532f', gold: '#b8862b', scrim: 'rgba(38,33,27,.38)',
    font: FONT, display: DISPLAY, displayWeight: 800, tracking: '-0.025em',
    radius: '16px', radiusSm: '10px', radiusPill: '999px',
    shadow: '0 14px 36px rgba(60,40,20,.16), 0 1px 0 rgba(255,255,255,.7) inset', shadowSm: '0 4px 12px rgba(60,40,20,.12)',
    blur: '10px', ease: 'cubic-bezier(.2,.8,.2,1)', dur: '240ms', press: '.97',
    fxPalette: 'fire', sfx: { ...SFX_DEFAULT, tap: 'tap', page: 'page-turn' }, fx: FX_DEFAULT,
  },
  mint: {
    name: 'mint', scheme: 'dark',
    bg: '#0b1513', bg2: '#11201d', surface: 'rgba(16,30,27,.86)', surface2: 'rgba(255,255,255,.05)', line: 'rgba(180,255,230,.1)',
    text: '#eaf6f1', dim: '#8eaaa1', accent: '#7fd8b8', accentInk: '#06201a', accent2: '#e9c46a',
    good: '#7fd8b8', bad: '#f08a7e', gold: '#e9c46a', scrim: 'rgba(3,10,8,.6)',
    font: FONT, display: DISPLAY, displayWeight: 800, tracking: '-0.02em',
    radius: '22px', radiusSm: '14px', radiusPill: '999px',
    shadow: '0 18px 44px rgba(0,0,0,.45)', shadowSm: '0 6px 16px rgba(0,0,0,.3)',
    blur: '14px', ease: 'cubic-bezier(.2,.8,.2,1)', dur: '260ms', press: '.96',
    fxPalette: 'heal', sfx: { ...SFX_DEFAULT, tap: 'plink' }, fx: FX_DEFAULT,
  },
};

const VARS = {
  bg: 'bg', bg2: 'bg2', surface: 'surface', surface2: 'surface2', line: 'line', text: 'text', dim: 'dim', accent: 'accent', accentInk: 'accent-ink', accent2: 'accent2',
  good: 'good', bad: 'bad', gold: 'gold', scrim: 'scrim', font: 'font', display: 'display', displayWeight: 'display-weight', tracking: 'tracking',
  radius: 'radius', radiusSm: 'radius-sm', radiusPill: 'radius-pill', shadow: 'shadow', shadowSm: 'shadow-sm', blur: 'blur', ease: 'ease', dur: 'dur', press: 'press',
};

/** 이름이나 객체로 받은 테마를 완성된 토큰으로(빠진 값은 base 에서) */
export function resolveTheme(theme) {
  if (!theme) return { ...THEMES.noir };
  if (typeof theme === 'string') return { ...(THEMES[theme] || THEMES.noir) };
  const base = THEMES[theme.base] || THEMES.noir;
  return { ...base, ...theme, sfx: { ...base.sfx, ...(theme.sfx || {}) }, fx: { ...base.fx, ...(theme.fx || {}) } };
}

/** 토큰 → CSS 변수(root 요소에) */
export function applyTheme(root, theme) {
  const T = resolveTheme(theme);
  for (const [k, v] of Object.entries(VARS)) if (T[k] != null) root.style.setProperty('--gk-' + v, String(T[k]));
  root.dataset.gkScheme = T.scheme || 'dark';
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = T.bg;
  document.documentElement.style.background = T.bg;
  return T;
}
