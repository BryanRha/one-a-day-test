/* 원어데이 연결: 뒤로가기 · 나가기 · 기록. 원어데이 밖(단독 주소)에서는 아무것도 안 함. 규약은 gamekit starter/kit/oad.js 와 같음 */
export const inFrame=(()=>{try{return window.parent!==window}catch(e){return true}})();
const post=(m,o=location.origin)=>{if(inFrame)try{window.parent.postMessage(m,o)}catch(e){}};
export const exit=()=>post({type:'oad:exit'},'*');
export const track=(name,p={})=>post({type:'oad:track',name:String(name).slice(0,20),p:{game:'skinclinic',...p}});
if(inFrame)addEventListener('error',e=>post({type:'oad:error',msg:String(e.message).slice(0,300)}));
/* back() 이 true 면 게임이 처리, false 면 앱이 게임을 닫음 */
export function installBack(back){post({type:'oad:ready',back:true},'*');const run=()=>{try{return!!back()}catch(e){return false}};
 addEventListener('message',e=>{if(!e.data||e.data.type!='oad:back'||inFrame&&e.source!==window.parent)return;post({type:'oad:back-result',handled:run()},'*')});
 if(inFrame&&'CloseWatcher'in window){let w=null;const arm=()=>{if(w)return;try{w=new CloseWatcher();w.onclose=()=>{w=null;run()?arm():exit()}}catch(e){w=null}};arm();addEventListener('pointerdown',arm,true)}}
