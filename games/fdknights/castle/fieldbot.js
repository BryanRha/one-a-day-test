// 싸움 상황을 읽고 움직이는 흉내 손: 난이도 재기(tools/)와 자동 싸움(?auto=1)이 함께 씀. 화면에 보이는 것만 보고 정함
import*as M from'./sim.js?v=d540ba0d';
const live=S=>S.en.filter(e=>!e.dead&&!e.fly&&!e.up&&e.st!='fling'),cen=(A,r)=>{let b=null,n=0;for(const e of A){const q=A.filter(o=>Math.hypot(o.x-e.x,(o.y-e.y)*1.2)<r).length;if(q>n)n=q,b=e}return b&&{x:b.x,y:b.y,n}};
/* 끌어올리는 동안 손가락의 좌우 자리 */export function aimX(S){const f=S.f;if(S.u=='lane'){if(S.fold.p>.05)return[88,195,302][f.ln];const n=[0,0,0];for(const e of S.en)if(!e.dead&&!e.fly&&e.y>268&&e.y<474)n[M.field.laneOf(e)]+=1+(e.y-268)/150;return[88,195,302][n.indexOf(Math.max(...n))]}
 if(S.u=='bell'){const p=f.posts.filter(p=>p.hp>0).sort((a,b)=>a.hp-b.hp)[0];return p?p.x:195}if(S.u=='dive'){const b=S.en.find(e=>e.up);if(b)return 195+Math.sin((f.bt+.75)*.62)*122}return null}
/* 접어도 되는 때인가: 1 됨 · 0 안 됨 · null 평소대로 */export function foldOk(S){const f=S.f;if(S.u=='folk'&&f.v.some(v=>!v.gone&&v.y>250&&v.y<474))return S.en.filter(e=>!e.dead&&e.y>268&&e.y<474).length>17&&f.v.filter(v=>!v.gone&&v.y>268&&v.y<474).length<2&&f.lost<2?null:0;if(S.u=='cart')return S.en.some(e=>e.k=='cart'&&!e.dead&&e.x>40&&e.x<350)?1:0;
 if(S.u=='lane'){let m=0;for(let l=0;l<3;l++)m=Math.max(m,S.en.filter(e=>!e.dead&&!e.fly&&e.y>268&&e.y<474&&M.field.laneOf(e)==l).length);return m>=5?1:0}return null}
/* 영웅이 갈 자리 */export function heroTo(S){const f=S.f,C=S.cmd;if(S.u=='nail'){const A=S.en.filter(e=>e.k=='stake'&&!e.dead).sort((a,b)=>Math.hypot(a.x-C.x,a.y-C.y)-Math.hypot(b.x-C.x,b.y-C.y))[0];if(A)return[A.x,A.y+30]}
 if(S.u=='folk'){const v=f.v.filter(v=>!v.gone).sort((a,b)=>b.y-a.y)[0];if(v)return[v.x,v.y]}
 if(S.u=='shade'){const s=f.sh;if(s.t<1.35){return[s.x>195?s.x-120:s.x+120,s.y+40]}const c=cen(live(S).filter(e=>e.y>300&&e.y<500),98);if(c)return[c.x,Math.min(c.y,500)]}
 if(S.u=='seal'){const p=S.en.filter(e=>e.k=='priest'&&!e.dead).sort((a,b)=>Math.hypot(a.x-C.x,a.y-C.y)-Math.hypot(b.x-C.x,b.y-C.y))[0];if(p)return[p.x,p.y+26]}return null}
/* 뽑은 탑을 놓을 자리 */export function handTo(S){const f=S.f;if(S.u=='moat'&&f.fill<f.need)return[195,520];if(S.u=='wheel'){const w=f.wh.find(w=>w.on);if(w)return[w.x,340]}if(S.u=='seal'&&live(S).filter(e=>e.k!='priest'&&Math.hypot(e.x-S.ram.x,e.y-S.ram.y)<110).length<7){const p=S.en.find(e=>e.k=='priest'&&!e.dead);if(p)return[p.x,p.y]}return null}
/* 바위 · 기름 · 둑 · 덫 · 말뚝 긋기. 한 번에 하나 */export function act(S){const f=S.f,A=live(S);if(S.u=='rock')for(const s of f.sl)if(s.cd<=0&&A.filter(e=>Math.abs(e.y-s.y)<32).length>=5)return M.field.tap(S,s.x,s.y-14);
 if(S.u=='fire'){if(!f.oil&&f.cd<=0){const y=380,P=[];for(let i=0;i<=8;i++)P.push([40+i*39,y+(i%2)*8]);return M.field.use(S,P)}if(f.oil&&!f.lit&&A.filter(e=>f.oil.some(p=>Math.hypot(p[0]-e.x,p[1]-e.y)<32)).length>=7)return M.field.use(S,[])}
 if(S.u=='dam'&&!f.fl&&f.lv>=.8&&A.filter(e=>e.y>250&&e.y<520).length>=6)return M.field.use(S,[]);
 if(S.u=='trap'&&f.n>0){const q=(f.nxt||[]).filter(q=>q.k!='bat')[0];if(q){const y=[430,390,350][f.k%3];if(!f.tr.some(t=>Math.hypot(t.x-q.x,t.y-y)<34))return M.field.use(S,[[195+(q.x-195)*.93,y]])}}
 const nl=S.u=='nail'?'stake':S.u=='seal'?'priest':0;if(nl&&S.pws.includes('rift')&&M.canPower(S,'rift')){const L=S.en.filter(e=>e.k==nl&&!e.dead).sort((a,b)=>a.x-b.x);if(L.length>1){const a=L[0],b=L[L.length-1];return M.power(S,'rift',[[a.x-20,a.y],[b.x+20,b.y]])}}return false}
