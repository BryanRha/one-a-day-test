// 설치형: 단독 주소에서만 일꾼을 세움(원어데이 안 · 시험 서버 · 개발 주소는 제외). 시험은 localhost 에서 ?pwa=1
const top=(()=>{try{return window.parent===window}catch{return false}})(),h=location.hostname,dev=/^(localhost|127\.)/.test(h),on=top&&'serviceWorker'in navigator&&(dev?/[?&]pwa=1/.test(location.search):location.protocol=='https:'&&!/\.github\.io$|claude|oneaday/.test(h));
/* 새 판은 아직 아무것도 누르지 않았을 때만 바로 바꿔 엶. 이미 놀고 있으면 다음에 켤 때 */
export function pwa(){if(!on)return;let used=false,swap=false;addEventListener('pointerdown',()=>{used=true},{once:true,capture:true});const sw=navigator.serviceWorker,had=!!sw.controller;
 sw.addEventListener('controllerchange',()=>{if(swap)location.reload()});const offer=w=>{if(!w||!had||used)return;swap=true;w.postMessage({t:'skip'})};
 sw.register('sw.js').then(r=>{offer(r.waiting);r.addEventListener('updatefound',()=>{const w=r.installing;w&&w.addEventListener('statechange',()=>{if(w.state=='installed'&&sw.controller)offer(w)})});/* 설치한 앱이면 나머지 그림도 미리 담아 지하철에서도 됨 */const full=matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;if(full||dev)setTimeout(()=>sw.ready.then(r=>r.active&&r.active.postMessage({t:'all'})),dev?500:2e4)}).catch(()=>{})}
