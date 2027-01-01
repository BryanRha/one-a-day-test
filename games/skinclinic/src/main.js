import { $, need, size, busy, live, frame, peek, skip, ST } from './ops.js?v=407b911c7c';
import * as S from './sfx.js?v=407b911c7c';
import * as K from './clinic.js?v=407b911c7c';
import * as T from './desk.js?v=407b911c7c';
import { PAT } from './data.js?v=407b911c7c';
import * as M from './music.js?v=407b911c7c';
import { installBack } from './oad.js?v=407b911c7c';

for (const b of document.querySelectorAll('.mute')) b.classList.toggle('off', S.isMute());
for (const b of document.querySelectorAll('.mute')) b.onclick = () => { S.wake(); S.setMute(!S.isMute()); for (const q of document.querySelectorAll('.mute')) q.classList.toggle('off', S.isMute()); };
const fit = () => { size(); K.lay(); }; addEventListener('resize', fit);
let pt = 0; function loop(t) { requestAnimationFrame(loop); const raw = t - pt; pt = t; const dt = Math.min(.04, raw / 1000 || .016); K.tick(dt); M.set(live() || T.live() ? 'op' : 'clinic'); if (live() && !window.__sim) frame(dt, raw); else if (T.live()) { ST.ms.push(raw); if (ST.ms.length > 600) ST.ms.shift(); } else { ST.ms.push(raw); if (ST.ms.length > 600) ST.ms.shift(); K.draw(dt); } }
addEventListener('error', (e) => console.error(e.message));
window.__st = () => ({ ...peek(), ...K.state(), ...T.peek() });
/* 어디를 눌러도 소리를 깨움(폰은 손을 뗄 때 허락됨) */
for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, S.wake, { passive: true, capture: true });
/* 폰 뒤로가기: 비교 화면 → 의원 · 시술 중 → 의원 · 열린 창 → 닫기 · 의원이면 앱이 게임을 닫음 */
installBack(() => { if (!$('done').hidden) { $('again').click(); return true; } if ($('top').hidden) { $('home').click(); return true; } if (!$('sheet').hidden && !$('sx').hidden) { $('sx').click(); return true; } return false; });
window.__M = M; window.__K = K; window.__skip = () => { skip(); T.skip(); };
/* 빠른 시험: 화면을 기다리지 않고 한 걸음씩 */
window.__step = (dt) => { K.tick(dt); if (live() && !window.__sim) frame(dt, 16); };
Promise.all([need('clinic', 'clinic.jpg'), need('dolls'), need('dolls2'), need('dolls3'), document.fonts ? document.fonts.load('900 16px P') : 0]).then(() => {
  size(); K.openDay(); K.hudTop(); K.lay(); $('load').hidden = true; requestAnimationFrame(loop);
  /* 첫 손님은 설명 없이 바로 진료 */
  if (!K.D.tot && !K.D.op.wash) { const w = setInterval(() => { const v = K.visits[0]; if (v && v.st === 'bench') { clearInterval(w); if (!busy()) K.begin(v); } }, 100); }
  /* 나머지 얼굴은 미리 받아 둠 */
  (async () => { for (const p of PAT) { try { await need(p.id); } catch (e) { /* 쓸 때 다시 받음 */ } } for (const k of ['cheek', 'nose', 'nose2']) try { await need(k); } catch (e) { /* 쓸 때 다시 받음 */ } })();
}).catch((e) => { console.error(e); $('load').innerHTML = '<b>그림을 못 불러왔어요</b><button onclick="location.reload()">다시 열기</button>'; });
