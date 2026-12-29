/* 배경음악: 성 화면 · 전투 · 보스 세 곡을 이음매 없이 되풀이하고, 장면이 바뀌면 부드럽게 넘김. 손을 한 번 댄 뒤부터 울림 */
const V=new URL(import.meta.url).search,VOL={home:.42,battle:.36,boss:.42},buf={},busy={};let C=null,loops=null,cur=null,name=null,want=null,off=0,duckT=1;
async function load(n){if(buf[n]||busy[n])return;busy[n]=1;try{loops=loops||await fetch('music/loop.json'+V).then(r=>r.json());const a=await fetch(`music/${n}.m4a${V}`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()});buf[n]=await C.decodeAudioData(a)}catch(e){off=C.currentTime+8}busy[n]=0}
function fade(o,to,s){const p=o.g.gain,t=C.currentTime;p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);p.linearRampToValueAtTime(to,t+s)}
function stop(s=.8){if(!cur)return;const o=cur;cur=null;name=null;fade(o,0,s);o.s.stop(C.currentTime+s+.05)}
/* 처음 손을 댄 순간에 부름(소리는 그때부터 허락됨) */
export function wake(){if(C){if(C.state=='suspended'&&!document.hidden)C.resume();return}const A=globalThis.AudioContext||globalThis.webkitAudioContext;if(!A)return;C=new A();document.addEventListener('visibilitychange',()=>{document.hidden?C.suspend():C.resume()});globalThis.addEventListener('pagehide',()=>C.suspend());globalThis.addEventListener('pageshow',()=>C.resume())}
/* 매 장면 부름: 지금 어울리는 곡(없으면 null) · 멈춤이면 작게 */
export function set(n,duck=1){if(!C||C.state!='running')return;want=n;if(!n){stop(.4);return}if(name!=n){if(!buf[n]){if(C.currentTime>=off)load(n);return}
  stop(n=='boss'?.5:1.1);const s=C.createBufferSource(),g=C.createGain(),l=loops[n];s.buffer=buf[n];s.loop=true;s.loopStart=l[0];s.loopEnd=Math.min(l[1],buf[n].duration);g.gain.value=0;s.connect(g).connect(C.destination);s.start();cur={s,g};name=n;duckT=duck;fade(cur,VOL[n]*duck,n=='boss'?.4:1.2)}
 else if(duck!=duckT){duckT=duck;fade(cur,VOL[n]*duck,.5)}}
export const state=()=>({name,want,ctx:C&&C.state,have:Object.keys(buf),vol:cur&&cur.g.gain.value,t:C&&C.currentTime,dur:Object.fromEntries(Object.entries(buf).map(([k,b])=>[k,b.duration]))});
/* 어디를 눌러도 깨움(폰은 손을 뗄 때 소리가 허락됨) */
if(!new URLSearchParams(location.search).has('cap'))for(const e of['pointerup','click','keydown'])addEventListener(e,wake,{passive:true,capture:true});
