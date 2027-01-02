// 신의 빈 자리 여섯: 자리마다 싸움 전체에 걸리는 법 하나. 규칙만(그림 · 손짓은 lawview.js). 법은 겹칠 수 있음(S.law 배열)
export const LAWS=['sea','year','grow','bolt','debt','face'],GODS={gsea:'sea',gyear:'year',ggrow:'grow',gbolt:'bolt',gdebt:'debt',gface:'face'};
export const SEAF={rise:12,hold:3.6},YCD=3.2,RIPE=3.4,DEBT=12;
export default function(E){const{hurt,ev,cl,alive,blast,hurtWall,hitMan,cut,heal,doll,bolts,EN}=E,has=(S,k)=>S.law&&S.law.includes(k),seat=(S,k)=>S.m.seat==k;
const harm=(S,d)=>S.sg?hitMan(S,S.ram,d*2.6):hurtWall(S,d),foot=(S,e)=>alive(e)&&!e.fly&&!e.up&&!EN[e.k].pr;
function init(S){const L=S.law=S.node.law||null,w=S.lw={nb:0,use:0};if(S.m.seat=='debt')w.cr=3;if(seat(S,'face'))w.mt=3;w.hg=0;if(!L)return;
 if(has(S,'sea'))w.sea={v:.25,h:0};if(has(S,'year'))w.year={s:0,cd:0,g:0,gt:0};if(has(S,'grow'))w.grow={n:0};
 if(has(S,'bolt'))w.bolt={x:195,y:S.sg?452:236,c:.35,h:0,dr:0};if(has(S,'debt'))w.debt={on:0,n:0,need:0,t:0,cd:3,k:0};if(has(S,'face'))w.face={id:0,nx:1.2,cd:0,G:{}}}
/* ── 바다: 찬 만큼 세게. 가득 찼을 때 접으면 물이 들판을 쓸고 감 ── */
const foldMul=S=>{const w=S.lw;let m=1;if(w.sea)m*=.38+1.5*w.sea.v**5;if(w.bo)m*=1.6;return m};
function spend(S){const w=S.lw,q=w.sea;w.bo=0;if(!q)return;const v=q.v;q.v=0;q.h=0;if(v<.9)return;w.use++;ev(S,'seaflood',{});const k0=S.kill;for(const e of S.en)if(foot(S,e)){hurt(S,e,(e.bs?300:140)*S.hpm,{by:'law',big:1});if(!e.dead&&!e.bs){e.push=Math.max(e.push||0,S.sg?40:120);e.st2=Math.max(e.st2||0,.8)}}S.best=Math.max(S.best,S.kill-k0)}
/* 큰 힘이 떨어진 뒤(땅 접기 · 탑 내려치기) */function big(S,n){spend(S);if(seat(S,'sea')&&n>=(S.sg?4:10)){ev(S,'seaflood',{s:1});for(const e of S.en)if(foot(S,e)){hurt(S,e,45*S.hpm,{by:'law'});if(!e.dead&&!e.bs)e.push=Math.max(e.push||0,S.sg?26:80)}}}
/* ── 철: 종을 치면 여름과 겨울이 바뀜. 1 눈 옷(여름에 약함) · 2 불 옷(겨울에 약함) ── */
const weak=(S,e)=>e.coat?(e.coat==1)==(S.lw.year.s==0)?1:-1:0;
function bell(S,god){const q=S.lw.year;if(!q||!god&&(q.cd>0||S.ph!='play'||S.pick))return false;q.s^=1;q.cd=god?1.2:YCD;if(!god)S.lw.use++;let n=0;for(const e of S.en)if(foot(S,e)&&weak(S,e)>0&&!god){n++;if(!e.bs)e.st2=Math.max(e.st2||0,.7)}ev(S,'ring',{s:q.s,n,god});return true}
/* ── 자람: 금빛으로 익은 적을 거둠 ── */
function reap(S,x,y){const q=S.lw.grow;if(!q||S.ph!='play'||S.pick)return 0;const R=S.en.filter(e=>alive(e)&&e.ripe>0&&Math.hypot(e.x-x,(e.y-(e.bs?60:20)-y)*.9)<(e.bs?70:44));if(!R.length)return 0;const k0=S.kill;for(const e of R){e.ripe=0;e.gr=-9;if(e.bs){hurt(S,e,e.mx*.1,{by:'law',big:1});cut(S,e);e.st2=1.6}else hurt(S,e,1e6,{by:'law',q:1});ev(S,'reap',{x:e.x,y:e.y,bs:e.bs});blast(S,e.x,e.y,86,105*S.hpm,'law',{big:1})}S.lw.use++;S.best=Math.max(S.best,S.kill-k0);return R.length}
/* ── 벼락: 모은 만큼 많은 적에게 번짐 ── */
function strike(S,x,y){const q=S.lw.bolt;if(!q||S.ph!='play'||S.pick||q.c<.25)return 0;const c=q.c;let A=S.en.filter(e=>alive(e)&&!e.up&&!e.und),p={x,y},r=92,n=0;const P=[[x,y-60]],m=3+Math.round(c*c*19);while(n<m){let b=null,d=r;for(const e of A){const z=Math.hypot(e.x-p.x,(e.y-p.y)*1.2);if(z<d)d=z,b=e}if(!b)break;A=A.filter(e=>e!=b);P.push([b.x,b.y-16]);hurt(S,b,(b.bs?230:130)*(.45+.75*c)*S.hpm,{by:'law',big:1});if(!b.dead){b.st2=Math.max(b.st2||0,b.bs?.4:1);if(b.bs)cut(S,b)}n++;p=b;r=66}q.c=0;q.h=0;q.dr=0;S.lw.use++;S.best=Math.max(S.best,n);ev(S,'strike',{x,y,n,P,c});return n||1}
/* ── 장부: 큰 힘을 외상으로. 기한 안에 잡아서 갚음 ── */
function credit(S,god){const q=S.lw.debt;if(!q||q.on||!god&&(q.cd>0||S.ph!='play'||S.pick))return false;q.on=1;q.n=0;q.k++;q.need=god?7:8+Math.min(8,q.k*2);q.t=q.l=god?9:DEBT;S.cd[S.sg?'hand':'fold']=0;if(!god){S.lw.bo=1;S.lw.use++}ev(S,'credit',{god});return true}
/* ── 얼굴: 가면 무리 속 진짜 하나 ── */
function unmask(S,g,hit){const f=S.lw.face;if(f.G[g])return;f.G[g]=1;let n=0;for(const e of S.en)if(e.mask==g&&!e.dead){e.mask=0;n++;if(hit&&alive(e)){hurt(S,e,e.mx*.5,{by:'law',q:1});e.st2=Math.max(e.st2||0,2)}}ev(S,hit?'unmask':'maskoff',{n})}
function pickFace(S,x,y){const f=S.lw.face;if(!f||f.cd>0||S.ph!='play'||S.pick)return 0;let b=null,d=40;for(const e of S.en)if(alive(e)&&e.mask){const z=Math.hypot(e.x-x,(e.y-22-y)*.9);if(z<d)d=z,b=e}if(!b)return 0;S.lw.use++;if(b.real){ev(S,'found',{x:b.x,y:b.y});const g=b.mask,k0=S.kill;hurt(S,b,1e6,{by:'law',q:1});unmask(S,g,1);S.best=Math.max(S.best,S.kill-k0)}else{f.cd=1.3;b.rage=3;ev(S,'wrongface',{x:b.x,y:b.y})}return 1}
function veil(S,A){const f=S.lw.face;if(A.length<4)return 0;const g=++f.id,r=A[Math.floor(S.rnd()*A.length)];for(const e of A){e.mask=g;e.real=e===r?1:0}r.wk=-.1;r.wl=1.1;ev(S,'masked',{x:r.x,y:r.y,n:A.length});return 1}
/* ── 시간 ── */
function step(S,dt){const w=S.lw,L=S.law;
 if(seat(S,'face')&&(w.mt-=dt)<=0){w.mt=16;for(let i=0;i<4;i++)doll(S,S.cmd.x-60+i*40,Math.min(S.ar.bk,S.cmd.y-14),.6)}
 if(seat(S,'year')&&!w.fz&&(S.sg?S.ram.hp/S.ram.mx:S.wall/S.wmx)<.4){w.fz=1;for(const e of S.en)if(alive(e)){e.ice=e.bs?1.6:4;cut(S,e)}ev(S,'seatyear',{})}
 if(!L)return;const q=w.sea,y=w.year,c=w.bolt,d=w.debt,f=w.face;
 for(const e of S.en)if(!e.lw){e.lw=1;if(e.fly||EN[e.k].pr||e.half)continue;if(y&&!e.bs)e.coat=S.rnd()<.2?0:(Math.floor(S.t/8.5)%2==0)==(S.rnd()<.85)?2:1;if(y&&e.bs)e.coat=2;if(w.grow&&!e.bs&&S.rnd()<(e.k=='tur'?.36:.6)){e.gr=0;e.gs2=1/(3.4+S.rnd()*2.2)}}
 if(q){if(q.v<1){q.v=Math.min(1,q.v+dt/(S.sg?7:SEAF.rise));if(q.v>=1){q.h=q.god||SEAF.hold;q.god=0;ev(S,'seafull',{})}}else if(S.fold.st=='idle'&&(!S.sg||S.hand.st=='idle')&&(q.h-=dt)<=0){q.v=0;harm(S,18);for(const e of S.en)if(foot(S,e)&&!e.bs)e.y=Math.min(S.sg?590:540,e.y+(S.sg?16:44));ev(S,'seaover',{})}}
 if(y)y.cd=Math.max(0,y.cd-dt);
 if(w.grow)for(const e of S.en){if(!alive(e)||e.gr==null||e.gr<0)continue;if(e.ripe>0){e.ripe-=dt;if(e.ripe<=0){e.gr=-9;if(!e.bs){e.big=1;e.hp=e.mx=Math.max(e.mx*5.5,190*S.hpm);ev(S,'overgrow',{x:e.x,y:e.y})}}}else if(!(e.ice>0)){e.gr+=dt*(e.gs2||.2);if(e.gr>=1){e.ripe=RIPE;ev(S,'ripe',{x:e.x,y:e.y,bs:e.bs})}}}
 if(c){if(!c.dr){const hx=195,hy=S.sg?452:236;c.x+=(hx-c.x)*Math.min(1,dt*5);c.y+=(hy-c.y)*Math.min(1,dt*5)}if(c.c<1){c.c=Math.min(1,c.c+dt/7.5);if(c.c>=1){c.h=c.god||4.5;c.god=0;ev(S,'cloudfull',{})}}else if((c.h-=dt)<=0){c.c=0;c.dr=0;harm(S,18);if(!(S.cmd.down>0))hitMan(S,S.cmd,40);ev(S,'cloudover',{x:S.cmd.x,y:S.cmd.y})}}
 if(d){d.cd=Math.max(0,d.cd-dt);if(d.on){d.t-=dt;if(d.n>=d.need){d.on=0;d.cd=3.5;heal(S,4);ev(S,'paid',{})}else if(d.t<=0){d.on=0;d.cd=5;harm(S,17);ev(S,'unpaid',{})}}}
 if(f){f.cd=Math.max(0,f.cd-dt);if((f.nx-=dt)<=0){const A=S.en.filter(e=>foot(S,e)&&!e.bs&&!e.mask&&!e.fm&&e.y<(S.sg?520:390)&&e.a>.5).sort((a,b)=>a.y-b.y).slice(0,11);if(veil(S,A)){f.nx=5.2;for(const e of A)e.fm=1}else f.nx=.6}
  for(const e of S.en){e.rage=Math.max(0,(e.rage||0)-dt);if(e.mask&&e.real){e.wk=(e.wk||0)-dt;if(e.wk<=0){e.wl=Math.max(e.wl||0,.55);e.wk=2.4}e.wl=Math.max(0,(e.wl||0)-dt);if(e.dead)unmask(S,e.mask,0)}}}
}
function dmg(S,e,d,by){const w=S.lw;if(!w)return d;if(seat(S,'grow')&&(by=='cmd'||by=='hero'))d*=.85+.02*Math.min(38,w.hg);if(!S.law)return d;/* 오래 끌면 적이 지침: 안 끝나는 싸움 막기 */if(S.t>120)d*=1+(S.t-120)/28;if(w.year&&e.coat&&by!='law'){const q=weak(S,e);d*=q>0?1.75:e.bs?.8:.42}if(e.mask&&by!='law')d*=Math.min(1,.22+Math.max(0,S.t-110)/70);return d}
function die(S,e,by){const w=S.lw;if(w.debt?.on)w.debt.n++;if(seat(S,'grow')&&(by=='cmd'||by=='hero'))w.hg++}
const slow=(S,e)=>{const w=S.lw;if(!S.law)return 1;let m=1;if(w.year&&e.coat&&!e.bs)m*=weak(S,e)>0?.72:1.22;if(e.rage>0)m*=1.7;if(e.ripe>0)m*=.55;return m};
/* 신의 기술: 제 법을 직접 밀어붙임 */
function ability(S,e){const w=S.lw,k=GODS[e.k],A=S.en.filter(o=>foot(S,o)&&!o.bs);ev(S,'ability',{k2:e.k,x:e.x,y:e.y});
 if(k=='sea'&&w.sea){w.sea.v=.999;w.sea.god=3.4;const c=S.sg?'hand':'fold';S.cd[c]=Math.min(S.cd[c],1.4)}
 if(k=='year'&&w.year){bell(S,1);e.coat=w.year.s?1:2;for(const o of A)o.coat=w.year.s?1:2}
 if(k=='grow'&&w.grow){for(const o of A.sort(()=>S.rnd()-.5).slice(0,7))if(!(o.ripe>0)&&!o.big){o.gr=.55;o.gs2=.3}e.gr=.6;e.gs2=.4}
 if(k=='bolt'&&w.bolt){w.bolt.c=.999;w.bolt.god=3.2}
 if(k=='debt'&&w.debt){if(w.debt.on){w.debt.need+=4;ev(S,'credit',{god:1,more:1})}else credit(S,1)}
 if(k=='face'&&w.face){w.face.nx=5;veil(S,A.filter(o=>!o.mask).sort((a,b)=>Math.abs(a.y-e.y)-Math.abs(b.y-e.y)).slice(0,12));if(!(S.late>12))heal2(S,e)}}
const heal2=(S,e)=>{e.hp=Math.min(e.mx,e.hp+e.mx*.03)};
/* 맡은 자리의 힘: 장부 = 준비 안 된 큰 힘을 판마다 세 번 · 벼락 = 탑의 힘 뒤에 벼락 */
function loan(S){const w=S.lw,k=S.sg?'hand':'fold';if(!(w.cr>0)||S.ph!='play'||S.cd[k]<=.6)return false;w.cr--;S.cd[k]=0;if(S.sg)S.ram.hp=Math.max(1,S.ram.hp-S.ram.mx*.04);else S.wall=Math.max(1,S.wall-S.wmx*.04);ev(S,'loan',{n:w.cr});return true}
const cast=S=>{if(seat(S,'bolt'))bolts(S,5,70*S.hpm,.6)};
/* 손가락으로 누른 자리: 익은 적 → 가면 */const tap=(S,x,y)=>!S.law?0:reap(S,x,y)||pickFace(S,x,y);
return{has,init,step,dmg,die,slow,ability,foldMul,big,bell,reap,strike,credit,pickFace,tap,loan,cast,weak,foot}}
