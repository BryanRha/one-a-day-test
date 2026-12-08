/* gamekit starter · 손맛(소리 · 진동 · 도트 이펙트) — gamekit 의 plinkfx kit.js · pixelfx safe.js 를 기본으로 연결
   - 소리: startSfx(첫 터치 잠금 풀기 · 미리 합성 · 탭 숨김 멈춤). 설정의 효과음 끄기 = SFX.muted(true) → 실제 출력 0
   - 이펙트: UI 위 투명 캔버스 한 장(#gk-fx · 누르기 통과)에 pixelfx 층. 보상 · 별 · 버튼 팡 같은 UI 연출에 씀
   - 끄기: createGame({ feel: { sfx: false } }) · { fx: false } · 설정 화면(효과음 · 진동)
   - 테마 토큰의 sfx · fx 이름으로 부름: feel.sfx('reward') → theme.sfx.reward 소리 · feel.fx('star', x, y) → theme.fx.star 이펙트
   - 경로: 이 파일은 <gamekit 사본>/starter/kit/ 에 있고, 소리 · 이펙트는 <gamekit 사본>/sfx · /fx (copy_to.mjs --starter 가 같이 넣음) */
import { startSfx, SFX, setMuted } from '../../sfx/plinkfx/kit.js';
import { createFxLayer } from '../../fx/pixelfx/safe.js';
import { PAL } from '../../fx/pixelfx/src/core/index.js';
import * as confetti from '../../fx/pixelfx/src/fx/ui/confetti.js';
import * as powerStar from '../../fx/pixelfx/src/fx/pickups/power-star.js';
import * as collectBurst from '../../fx/pixelfx/src/fx/pickups/collect-burst.js';

const KIT_FX = { 'ui/confetti': confetti, 'pickups/power-star': powerStar, 'pickups/collect-burst': collectBurst };

export function createFeel({ theme, sfx = true, fx = true, effects = {}, preload = [], saveKey = null, canvas = null, pixel = 2, haptic = null } = {}) {
  const FX = { ...KIT_FX, ...effects };
  let on = { sfx: !!sfx, vibe: true }, layer = null, W = 1, H = 1;
  if (sfx) {
    const names = new Set([...Object.values(theme.sfx || {}), ...preload]);
    startSfx({ preload: [...names].filter(Boolean), volume: 0.8, saveKey });
  }
  const F = {
    SFX,
    /** 토큰 이름(tap · ok · reward …) 또는 plinkfx 이름 그대로 */
    sfx(name, opt) {
      if (!sfx || !on.sfx || !name) return;
      const real = (theme.sfx && theme.sfx[name]) || name;
      try { SFX.play(real, opt); } catch (e) { /* 모르는 이름 · 잠금 중 — 조용히 */ }
    },
    setSfx(v) { on.sfx = !!v; if (sfx) setMuted(!v); },
    get sfxOn() { return on.sfx; },
    setVibe(v) { on.vibe = !!v; },
    vibe(ms = 12) {
      if (!on.vibe) return;
      if (haptic) { try { haptic(ms); } catch (e) { /* */ } return; }   /* 플랫폼 진동(모바일 Haptics 등) */
      /* 사람이 한 번도 누르지 않은 프레임에서 부르면 크롬이 콘솔 오류를 냄 → 사용자 활성 뒤에만 */
      if (!on.vibe || !navigator.vibrate || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
      try { navigator.vibrate(ms); } catch (e) { /* */ }
    },
    /** UI 이펙트 층 크기(스테이지 CSS px) */
    resize(w, h) {
      W = Math.max(1, Math.round(w)); H = Math.max(1, Math.round(h));
      if (!fx || !canvas) return;
      const dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      if (!layer) layer = createFxLayer({ width: W, height: H, pixel, max: 24 }); else layer.resize(W, H, pixel);
    },
    /** 이펙트: 토큰 이름(reward · star · pop) 또는 pixelfx id 또는 모듈. x, y 는 스테이지 CSS px */
    fx(name, x, y, opt = {}) {
      if (!fx || !layer) return null;
      const mod = typeof name === 'object' ? name : FX[(theme.fx && theme.fx[name]) || name];
      if (!mod) return null;
      const o = { ...opt };
      if (!o.palette && name !== 'reward' && theme.fxPalette && PAL[theme.fxPalette]) o.palette = PAL[theme.fxPalette];
      try { return layer.spawn(mod, x, y, o); } catch (e) { return null; }
    },
    /** 요소 한가운데에 이펙트 */
    fxAt(name, el, opt) {
      if (!el || !canvas) return null;
      const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
      /* pixelfx 효과는 기준점이 아래쪽(바닥에서 솟는 꼴) — 요소 한가운데에 오도록 내림 */
      const mod = typeof name === 'object' ? name : FX[(theme.fx && theme.fx[name]) || name];
      const m = mod && mod.meta, dy = m && m.size && m.origin ? (m.origin[1] - m.size[1] / 2) * pixel : 0;
      return F.fx(name, r.left - c.left + r.width / 2, r.top - c.top + r.height / 2 + dy, opt);
    },
    get busy() { return !!(layer && layer.count); },
    frame(dt) {
      if (!layer || !canvas) return;
      layer.update(dt);
      const g = canvas.getContext('2d'), dpr = canvas.width / W;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
      if (!layer.count) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); layer.draw(g);
    },
    clear() { if (layer) layer.clear(); },
  };
  return F;
}
