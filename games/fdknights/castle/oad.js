// 원어데이 연결: 폰의 뒤로가기. 원어데이 밖(단독 주소)에서는 아무 일도 하지 않음 (규약은 gamekit starter/kit/oad.js 와 같음)
const inFrame=(()=>{try{return window.parent!==window}catch{return true}})(),post=m=>{if(inFrame)try{window.parent.postMessage(m,'*')}catch{}};
/* back() 이 true 면 게임이 처리, false 면 앱이 게임을 닫음 */
export function installBack(back){if(!inFrame)return;post({type:'oad:ready',back:true});const run=()=>{try{return!!back()}catch{return false}};
 addEventListener('message',e=>{if(!e.data||e.data.type!='oad:back'||e.source!==window.parent)return;post({type:'oad:back-result',handled:run()})});
 if('CloseWatcher'in window){let w=null;const arm=()=>{if(w)return;try{w=new CloseWatcher();w.onclose=()=>{w=null;run()?arm():post({type:'oad:exit'})}}catch{w=null}};arm();addEventListener('pointerdown',arm,true)}}
