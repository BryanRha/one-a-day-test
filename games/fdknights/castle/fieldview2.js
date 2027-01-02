// 뒤에 더한 상황 · 적 · 돌벽 · 회오리의 그림과 손짓 (규칙은 field2.js · power.js)
import*as M from'./sim.js?v=4ceb551f';import{XB}from'./field2.js?v=4ceb551f';import{SETS,DUO,PDE,PAIR}from'./camp.js?v=4ceb551f';
export default function(X,V){const{I,txt,rr,glow,snd,buzz,cl,lp,PI,AT}=X,{say,pop,ring,shake,flash,slow,arrow,fr}=V,F=M.field,sc=M.sc,W=390;let g=X.g,aim=null,lk=null,wo=0,holdT=0;
const HB=()=>[328,X.H-262,38],line=(P,w,c,a=1)=>{g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();P.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();g.globalAlpha=1},
ell=(x,y,a,b,c,w=0,al=1)=>{g.globalAlpha=al;g.beginPath();g.ellipse(x,y,a,b,0,0,7);if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}else{g.fillStyle=c;g.fill()}g.globalAlpha=1},arc=(x,y,r,q,c,w)=>{g.strokeStyle='#142338';g.lineWidth=w+4;g.beginPath();g.arc(x,y,r,0,7);g.stroke();g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,r,-PI/2,-PI/2+PI*2*cl(q));g.stroke()};
const seen=()=>X.G.seen['h_'+X.S.u],tip=(s,x,y,z=17)=>txt(s,x,y,z,'#fff6d6','center','#1f4a58',6);
return{get aim(){return aim},reset(){aim=lk=null;holdT=0},
ground(){const S=X.S,f=S.f,T=X.T,u=S.u;
 if(f.pd)for(const p of f.pd){const a=p.a*cl(p.t);ell(p.x,p.y,64,42,'#ffd35a',0,.28*a);for(let i=0;i<3;i++){const q=(T*.5+i/3)%1;ell(p.x,p.y,64*q,42*q,'#fff0b0',3,a*(1-q))}glow(p.x,p.y,80,'#ffc83a',.4*a)}
 if(f.dr)for(const[x,y,c]of[[f.dr.ax,f.dr.ay,'#a86aff'],[f.dr.bx,f.dr.by,'#5fb0ff']]){const a=cl(f.dr.t),k=sc(y);glow(x,y-34*k,64,c,.6*a);g.globalAlpha=a;rr(x-25*k,y-76*k,50*k,80*k,5,'#3a2418');rr(x-19*k,y-70*k,38*k,72*k,3,'#150a2c');g.globalAlpha=1;for(let i=0;i<7;i++){const h=(T*.4+i*.29)%1;glow(x+Math.sin(i*5+T*2)*13*k,y-68*k*h,8,i%2?'#ffe9a8':c,a*Math.sin(h*PI))}}
 if(f.st)for(const q of f.st){const t=cl(q.t/1.7);ell(q.x,q.y,q.r,q.r*.66,'#ff4a2a',0,.18+.25*(1-t));ell(q.x,q.y,q.r,q.r*.66,'#ff6a4a',4,.9);ell(q.x,q.y,q.r*t,q.r*.66*t,'#ffd0a0',3,.9)}
 if(u=='sack')for(const s of f.fs){if(s.st==0){const q=cl(s.t/2.6);ell(s.x,s.y,40,26,'#ffe08a',0,.16+.2*(1-q));ell(s.x,s.y,40,26,'#ffe08a',3,.9);ell(s.x,s.y,40+46*q,26+30*q,'#fff6d6',3,.7)}else if(s.st==1){glow(s.x,s.y-10,44,'#ffd35a',.45+.2*Math.sin(T*7));if(s.hn)ell(s.x,s.y,24,14,'#ff4a2a',4,.8)}}
 if(u=='deer'){const a=.5+.25*Math.sin(T*4);glow(195,562,96,'#7af0b0',a);for(let i=0;i<3;i++){const y=520+((T*34+i*18)%54);line([[183,y-9],[195,y],[207,y-9]],5,'#c8ffd8',.8*Math.sin((y-520)/54*PI))}}
 if(XB(S)&&!S.open){const on=f.hp>0,y=F.x.shy(S),am=f.am>0;if(on){const q=am?1-f.am/3.2:0;if(am){const w=lp(40,10,q);line([[195,330],[195,S.ram.y-40]],w,'#ff3a1a',.22+.3*q);if(f.sh<=0)V.mark(195,y,52,32)}
   glow(195,316,60+q*40,am?'#ff5a2a':'#ffb04a',am?.6+.3*Math.sin(T*20):.25);g.fillStyle='#1a1226';g.globalAlpha=.55;g.beginPath();g.ellipse(195,322,98,34,0,0,7);g.fill();g.globalAlpha=1;fr('p_xbow',195,352+(am?q*-8:0),.5,{im:am&&Math.sin(T*24)>.6?1:0});if(am)arc(195,262,17,q,'#ff6a3a',6)}else fr('p_xbow',195,352,.42,{a:.4,r:.25})}
 if(u=='wheel'&&f.pl&&f.pl.hp>0&&!S.open){const p=f.pl;line([[60,352],[330,352]],5,'#1b1520',.8);line([[60,352],[330,352]],2,'#a59cab',.9);X.shadow(p.x,408,30);fr('p_plate',p.x+(p.fl>0?Math.sin(T*60)*5:0),410,.54,{a:p.fl>0?.7:1});for(let i=0;i<3;i++)ell(p.x-12+i*12,418,4,4,i<p.hp?'#ffe08a':'#3a2a30')}},
sprites(L){const S=X.S,f=S.f,T=X.T,u=S.u;
 for(const w of S.wl||[])L.push([w.y,()=>{const n=Math.max(2,Math.round(w.w/84)),k=w.w/n/220,u=cl(w.t*3);for(let i=0;i<n;i++){const x=w.x-w.w/2+(i+.5)*w.w/n,d=cl(w.a*1.6-i*.12);X.shadow(x,w.y,w.w/n*.5);g.save();g.beginPath();g.rect(x-60,w.y-90,120,94);g.clip();fr(w.t<1.1?'p_wall2':'p_wall',x,w.y+4+(1-d)*62+(1-u)*40,k,{f:i%2?-1:1});g.restore()}}]);
 if(S.wr){const H=S.wr;L.push([H.y+4,()=>{const r=H.r,c=H.fire?['#ff7a2a','#ffd35a','#fff0c0']:['#4aa8c0','#a8eef4','#ffffff'];X.shadow(H.x,H.y,r);glow(H.x,H.y-60,r*1.9,c[0],.5);for(let i=0;i<15;i++){const q=i/14,y=H.y-q*150,w=lp(.24,1.05,q)*r,x=H.x+Math.sin(T*5+q*4)*9*q,a=T*(13-q*5)+i*1.3;for(let j=0;j<2;j++){g.globalAlpha=.75-.35*q;g.strokeStyle=c[(i+j)%3];g.lineWidth=lp(5,9,q)*(j?.6:1);g.lineCap='round';g.beginPath();g.ellipse(x,y,w,w*.3,0,a+j*PI,a+j*PI+2.3);g.stroke()}}g.globalAlpha=1;if(Math.random()<.8)X.PT({x:H.x+(Math.random()-.5)*r*2,y:H.y,vx:(Math.random()-.5)*160,vy:-60,g:-40,t:0,l:.5,z:14,c:H.fire?'#ffb04a':'#d8c6a6',r:0,rv:0,k:1})}])}
 if(XB(S)&&f.sh>0){const y=F.x.shy(S);L.push([y,()=>{const im=X.sideT(),h=128,w=h*im.width/im.height;X.shadow(195,y,36);g.globalAlpha=cl(f.sh*3);g.drawImage(im,195-w/2,y-h+8,w,h);g.globalAlpha=1;arc(195,y-h-4,13,f.sh/2.6,'#7af0d0',4)}])}
 if(u=='sack')for(const s of f.fs)L.push([s.st==0?700:s.y,()=>{const q=s.st==0?cl(s.t/2.6):0,h=q*q*430+(s.st==2?Math.sin(cl(s.ft/.75)*PI)*130:0);X.shadow(s.x,s.y,20*(1.2-q));if(s.st==0)for(let i=1;i<4;i++)glow(s.x,s.y-h-20-i*20,24-i*4,'#ffe08a',.5);fr('p_sack',s.x,s.y+4-h,.36,{r:s.st==1?0:Math.sin(T*6+s.id)*.25,a:s.st==1&&s.l<2.5?.55+.45*Math.sin(T*16):1});if(s.st==1)arc(s.x,s.y-54,8,s.l/8,'#ffe08a',3)}]);
 if(u=='deer')for(const v of f.v)L.push([v.y,()=>{const up=v.vy<-12||v.gone==1,k=.44*sc(v.y),b=v.sc||v.gone==1?Math.abs(Math.sin(v.w*7))*9:0,a=v.gone?cl(1-v.ft):1;X.shadow(v.x,v.y,15*sc(v.y),a);if(!v.gone){ell(v.x,v.y,24*sc(v.y),9*sc(v.y),'#c8ffd8',2.5,.9);glow(v.x,v.y-24,40,'#7af0b0',v.sc?.8:.45)}if(v.hn)glow(v.x,v.y-20,34,'#ff4a3a',.6);fr(up?'deerb':'deer'+(v.sc?Math.floor(v.w*6)%2:Math.floor(v.w*2)%2),v.x,v.y-b,k,{a,r:cl(v.vx/500,-.25,.25),im:v.fl>0&&Math.sin(T*40)>0?1:0,f:v.i%2?-1:1});if(!v.gone&&v.hp<5.9){rr(v.x-13,v.y-92*sc(v.y),26,5,2,'#241b38');rr(v.x-12,v.y-91*sc(v.y),24*cl(v.hp/6),3,1,'#7af0b0')}}])},
/* 적 하나를 직접 그려야 할 때(땅속) */mound(e){const T=X.T,k=sc(e.y),x=e.x,y=e.y;X.shadow(x,y,20*k);for(const[a,b,r,c]of[[0,0,18,'#6a4a34'],[-13,3,11,'#7d5a40'],[13,3,11,'#5a3e2c'],[0,-4,12,'#8f6a4c']])ell(x+a*k,y+(b-4)*k-Math.abs(Math.sin(T*9+a))*2,r*k,r*.62*k,c);if(Math.random()<.35)X.PT({x:x+(Math.random()-.5)*24,y:y-6,vx:(Math.random()-.5)*60,vy:-60-Math.random()*40,g:260,t:0,l:.45,z:6,c:'#a57a5c',r:0,rv:4});if(e.fl>0)glow(x,y-8,26,'#fff',.5)},
over(dt){const S=X.S,f=S.f,T=X.T,u=S.u,C=S.cmd;
 for(const e of S.en){if(e.dead||e.k!='rope')continue;const y=e.y-34*sc(e.y);if(e.rp>0){const q=1-e.rp/1.15;ell(e.x,e.y,172,128,'#ff4a2a',3,.35+.3*q);g.setLineDash([10,7]);g.lineDashOffset=-T*60;line([[e.x,y],[C.x,C.y-34]],lp(3,8,q),'#ff4a2a',.9);g.setLineDash([]);arc(C.x,C.y-120*sc(C.y),12,q,'#ff5a3a',4)}else if(C.rt>0&&C.rk==e){line([[e.x,y],[(e.x+C.x)/2,(y+C.y)/2-14],[C.x,C.y-40]],7,'#4a2f1c');line([[e.x,y],[(e.x+C.x)/2,(y+C.y)/2-14],[C.x,C.y-40]],3,'#c89a62');ell(C.x,C.y-38,20,8,'#c89a62',4)}}
 if(f.st)for(const q of f.st){const h=cl(q.t/.7);if(q.t<.7)fr('p_rock',q.x,q.y+12-h*h*420,.42,{r:q.t*3})}
 if(XB(S)&&f.am>0&&!S.open){const q=1-f.am/3.2,y1=(f.sh>0?F.x.shy(S)-70:S.ram.y-56);g.setLineDash([14,9]);g.lineDashOffset=-T*90;line([[195,340],[195,y1]],lp(3,6,q),'#ff4a2a',.9);g.setLineDash([]);arrow(195,y1+6,1,'#ff6a4a')}
 if(XB(S)&&f.bolt){const y=lp(340,f.sh>0?F.x.shy(S)-60:S.ram.y-30,f.bolt.t);for(let i=0;i<5;i++)glow(195,y-i*22,30-i*4,i?'#ff7a2a':'#fff0b0',.8-i*.14);fr('p_bolt',195,y+30,.42)}
 if(u=='link'){for(const s of f.s){const rd=s.cd<=0,on=aim&&aim.L.includes(s.i),y=s.y-Math.sin(T*2+s.i)*4,z=on?1.35:rd?1+.07*Math.sin(T*5+s.i):.6;if(rd)glow(s.x,y,on?62:44,on?'#fff0b0':'#ffd35a',on?.95:.6);fr('p_star',s.x,y+30*z*.8,.4*z,{a:rd?1:.35,r:Math.sin(T+s.i)*.12});if(!rd)arc(s.x,y,19,1-s.cd/6.2,'#ffe08a',3)}
  if(aim&&aim.k=='link'){const P=aim.L.map(i=>[f.s[i].x,f.s[i].y]);if(aim.x!=null)P.push([aim.x,aim.y]);g.globalCompositeOperation='lighter';line(P,12,'#ff9a2a',.5);line(P,6,'#ffd35a',.9);line(P,2,'#fff');g.globalCompositeOperation='source-over';for(const i of aim.L)ell(f.s[i].x,f.s[i].y+24,58,40,'#ffe08a',3,.8);if(aim.L.length>1)txt('×'+aim.L.length,cl(aim.x??195,40,350),(aim.y??300)-46,26,'#ffe08a','center','#5a2436',6)}
  else if(!seen()&&S.t>1.2&&S.t<30&&!X.S.pick){const q=(T*.4)%1*3,i=Math.floor(q),A=f.s,a=A[i],b=A[i+1],x=lp(a.x,b.x,q-i),y=lp(a.y,b.y,q-i);line([[A[0].x,A[0].y],...A.slice(1,i+1).map(s=>[s.x,s.y]),[x,y]],5,'#fff6d6',.7);ell(x,y,15,15,'#fff',0,.95);ell(x,y,15,15,'#1f2d3f',3)}}
 if(lk){lk.t+=dt;const q=lk.t/.9;if(q>1)lk=null;else{g.globalCompositeOperation='lighter';line(lk.L,16*(1-q),'#ff9a2a',.6*(1-q));line(lk.L,6*(1-q),'#fff0b0',1-q);g.globalCompositeOperation='source-over';lk.L.forEach(([x,y],i)=>{const a=cl(1-Math.abs(lk.t-.12-i*.09)*5);if(a>0){const n=g.createLinearGradient(0,y-190,0,y+30);n.addColorStop(0,'#ffd35a00');n.addColorStop(1,'#fff6d0');g.globalAlpha=a;g.fillStyle=n;g.fillRect(x-24,y-190,48,220);g.globalAlpha=1;glow(x,y+24,80,'#ffe08a',a)}})}}
 if(u=='pull'&&f.b&&!f.b.dead){const e=f.b;if(e.up){const y=e.y-96,hx=300,hy=X.H-X.OY-300,sag=f.hold?4:46,q=f.w,c=f.br?'#ff6a4a':'#ffe9b0',P=[];for(let i=0;i<=12;i++){const v=i/12;P.push([lp(hx,e.x,v)+(f.tn>0?Math.sin(T*70+i)*4*f.tn:0),lp(hy,y+60,v)+Math.sin(v*PI)*sag])}line(P,7,'#3a2a1a',.9);line(P,4,c);if(f.br)glow(e.x,e.y-60,120+Math.sin(T*18)*14,'#fff0b0',.95);if(f.hold&&!f.br)for(let i=0;i<3;i++){const v=1-((T*1.6+i/3)%1),n=Math.min(11,Math.floor(v*12));glow(P[n][0],P[n][1],16,'#fff0b0',.9)}}}
 if(S.st_.land){const f2=S.sg?S.hand:S.fold,c=f2.chg||0;if(c>.03){const x=S.sg?S.hand.x:W/2,y=S.sg?S.hand.y-150:LAB();arc(x,y,20,c,c>=1?'#ff8a3a':'#e0b060',7);glow(x,y,40+30*c,'#ffb04a',.4+.5*c);if(c>=1)txt('두 배!',x,y+38,18,'#ffd35a')}}},
hud(){const S=X.S,f=S.f,T=X.T,u=S.u;if(S.ph!='play')return;
 if(u=='pull'&&f.b&&f.b.up){const[x,y,r]=HB(),on=f.hold,bad=f.br;glow(x,y,r*1.8,bad?'#ff4a2a':'#ffe08a',on?.95:.6);V.icon(16,x,y,r*(on?.92:1+.04*Math.sin(T*5)));arc(x,y,r+5,f.w,'#ffe08a',7);if(f.tn>0)arc(x,y,r+14,f.tn,'#ff4a2a',6);if(f.stun>0){g.globalAlpha=.6;ell(x,y,r,r,'#142338');g.globalAlpha=1}txt(bad?'떼기!':f.stun>0?'줄이 끊겼다':on?'당기는 중':'누르고 있기',x-4,y+r+17,bad?19:14,bad?'#ff9a7a':'#ffe9a8');if(!on&&!bad&&!f.stun&&!seen())arrow(x,y-r-18-Math.abs(Math.sin(T*5))*9,1)}
 if(!seen()&&S.t>1&&S.t<16&&!X.ban&&S.fold.st=='idle'){const OY=X.OY;if(u=='sack'){const s=f.fs.find(s=>s.st<2);if(s)tip('영웅을 끌어 자루 받기',W/2,s.y+OY+52)}if(u=='deer'&&f.v.length){const v=f.v[0],c=S.cmd;tip('사슴 위쪽으로 돌아가서 아래로 몰기',W/2,410+OY)}}
 if(XB(S)&&f.am>0&&f.sh<=0&&!X.ban)tip(S.hand.st=='held'?'지금 밀대 앞에!':'탑을 뽑아 밀대 앞 막기',W/2,F.x.shy(S)+X.OY+58,19)},
goal(){const S=X.S,f=S.f,u=S.u;if(u=='sack')return[f.ok/f.all,'받은 자루 '+f.ok+'/'+f.need+(f.lost?' · 놓침 '+f.lost:''),f.lost>3?'#ff7a5a':'#ffc93a'];if(u=='deer')return[f.ok/f.all,'들인 사슴 '+f.ok+'/'+f.need+(f.lost?' · 놓침 '+f.lost:''),f.lost>3?'#ff7a5a':'#7ae0a0'];if(u=='pull'&&!f.b)return[0,'별이 다가온다','#ffe08a'];if(u=='pull'&&f.b.up)return[f.w,'별 끌어내리기','#ffe08a'];return null},
gate(){const S=X.S,f=S.f;return S.u=='xbow'&&f.hp>0?'쇠뇌 '+f.hp+'/3':null},
down(x,y){const S=X.S,f=S.f,u=S.u,wy=y-X.OY;if(u=='pull'&&f.b&&f.b.up){const[bx,by,r]=HB(),e=f.b;if(Math.hypot(x-bx,y-by)<r+16||Math.hypot(x-e.x,wy-(e.y-60))<76){if(f.stun>0){snd('deny',.3);return'x'}f.hold=1;holdT=0;aim={k:'pull'};snd('bowTwang',.5);buzz(12);return'dev'}}
 if(u=='link'){let b=null,d=36;for(const s of f.s){const q=Math.hypot(s.x-x,s.y-wy);if(s.cd<=0&&q<d)d=q,b=s}if(b){aim={k:'link',L:[b.i],x,y:wy};snd('select',.7);buzz(8);return'dev'}}return 0},
move(x,y){const S=X.S;if(aim&&aim.k=='link'){const wy=y-X.OY;/* 빨리 그어도 지나간 별을 빠뜨리지 않게 잘게 나눠 봄 */const n=Math.max(1,Math.ceil(Math.hypot(x-aim.x,wy-aim.y)/12));for(let i=1;i<=n;i++){const px=lp(aim.x,x,i/n),py=lp(aim.y,wy,i/n);for(const s of S.f.s)if(s.cd<=0&&!aim.L.includes(s.i)&&Math.hypot(s.x-px,s.y-py)<30){aim.L.push(s.i);snd('powerup',.35,40,{rate:1+aim.L.length*.08});buzz(8)}}aim.x=x;aim.y=wy}},
up(){const a=aim;aim=null;if(!a)return;if(a.k=='pull')X.S.f.hold=0;if(a.k=='link'&&!F.x.link(X.S,a.L))snd('deny',.25)},
event(e){const S=X.S,k=e.k,done=()=>{const s=X.G.seen;if(S.f.uses>1&&!s['h_'+S.u])s['h_'+S.u]=1};
 if(k=='sackin')snd('swing',.25);
 else if(k=='sackok'){snd('coinBag',.7,40);if(e.air)snd('powerup',.35);pop(e.x,e.y-20,16,{c:['#ffd35a','#fff0b0','#e0a83a'],s:160,up:120,z:7});ring(e.x,e.y-8,44,'#ffe08a',.4,5);buzz(15);done()}
 else if(k=='sackland'){snd('landHeavy',.4);pop(e.x,e.y,6,{c:['#d8c0a0'],s:80,up:40,z:7})}
 else if(k=='sackup'){snd('swing',.5);ring(e.x,e.y,40,'#ffe08a',.4,4)}
 else if(k=='sacklost'){snd('deny',.5);pop(e.x,e.y,10,{c:['#d8a84a','#8a6a3a'],s:90,z:6});if(e.by=='e')say('자루를 빼앗겼다','','#ff9a8a',.9)}
 else if(k=='deerin'){snd('heal',.3)}
 else if(k=='deerok'){snd('heal',.6,60);snd('coinBag',.4);pop(e.x,Math.min(e.y,560)-20,14,{c:['#7af0b0','#fff'],s:110,up:70,g:-20,z:6});ring(195,556,60,'#7af0b0',.5,5);buzz(15);S.f.uses++;done()}
 else if(k=='deerlost'){snd('deny',.5);if(e.by=='fold')say(e.bk?'사슴이 놀라 흩어졌다':'사슴이 달아났다','사슴이 비켜난 뒤에 접기','#ff9a8a',1.5)}
 else if(k=='xaim'){snd('alarm',.5);snd('doorHeavy',.6);buzz([20,30,20])}
 else if(k=='xshot'){snd('bowTwang',1);snd('swing',.9);shake(8)}
 else if(k=='shieldup'){snd('landHeavy',.8);ring(e.x,e.y,70,'#7af0d0',.4,6)}
 else if(k=='xback'){snd('metalClang',1);snd('explosionBig',1);slow(.22);shake(24);flash(.35);buzz([40,20,90]);lk={L:[[195,e.y-40],[195,340]],t:0};pop(195,350,36,{c:['#ffb04a','#6a4a2a','#fff0b0'],w:70,s:260,up:120,z:11});say('화살이 튕겨 나갔다!',e.left?'남은 쇠뇌 '+e.left:'쇠뇌가 부서졌다','#ffe08a',1.5);done()}
 else if(k=='xhit'){snd('explosionBig',.9);shake(22);flash(.2);buzz(90);pop(e.x,e.y-30,26,{c:['#c8553a','#6a4a2a','#fff'],s:220,z:10});say('밀대가 화살에 맞았다','겨눌 때 탑으로 막기','#ff9a8a',1.5)}
 else if(k=='plate'){snd('metalClang',1);shake(12);pop(e.x,380,16,{c:['#cfd6e6','#ffe08a'],s:200,z:7});say(e.left?'가리개에 막혔다':'가리개가 부서졌다!',e.left?'가리개가 없는 쪽으로':'','#ffe08a',1.2)}
 else if(k=='tslam'&&S.f.pr3&&S.hand.auto&&S.f.fill<S.f.need&&!S.open&&!X.ban&&(S.f.tp3=(S.f.tp3||0)+1)<4){say('다리 자리에 놓기','점선 안으로 끌어다 놓기','#ffe08a',1.5);return false}
 else if(k=='unbridge'){snd('crateBreak',.9);say('적이 다리를 걷어 갔다','다리 앞 적부터 치우기','#ff9a8a',1.5);shake(10)}
 else if(k=='linked'){lk={L:e.L,t:0};snd('summon',.8);snd('thunderCrack',.5);snd('explosionBig',e.n>3?.9:.5);shake(6+e.n*3);if(e.n>3){slow(.35);flash(.05*e.n);say('별 '+e.n+'개를 이었다!',e.n>6?'하늘이 내려앉는다':'','#ffe08a',1.1)}buzz(20+e.n*12);done()}
 else if(k=='glow'){snd('alarm',.35);buzz([15,20,15])}
 else if(k=='ropecut'){aim=null;snd('bowTwang',1);snd('crateBreak',.8);shake(14);buzz([50,30,50]);say('줄이 끊겼다','별이 빛나면 손 떼기','#ff9a8a',1.4)}
 else if(k=='fall'&&S.u=='pull'){aim=null;S.f.uses+=2;done();return false}
 else if(k=='coinblock'){say('줄이 팽팽해 손을 못 썼다!','','#7af0d0',1.1);snd('jackpot',.5)}
 else if(k=='coin'){snd('coinBag',.8);say('준비 시간을 빼앗겼다','당기고 있으면 막을 수 있음','#ffb08a',1.5);for(let i=0;i<12;i++)X.PT({x:40+i*28,y:X.H-X.OY-90,vx:(e.x-40-i*28)*1.2,vy:-(X.H-X.OY-90-e.y)*1.2,g:0,t:-i*.02,l:.7,z:16,c:'#ffd35a',r:0,rv:0,k:1})}
 else if(k=='puddry'){snd('splash',.6);say('물웅덩이를 없앴다!','','#a8fff4',.9)}
 else if(k=='dooropen'){snd('doorHeavy',.8);snd('teleport',.5)}else if(k=='doorgo'){snd('teleport',.25,150);ring(e.x,e.y,30,'#8fc4ff',.3,4)}else if(k=='doorshut'){snd('doorHeavy',.9);say('문을 닫았다!','','#c8fff0',.9)}
 else if(k=='slabhit'){snd('landHeavy',1);snd('rockCrumble',.7);shake(15);buzz(40);ring(e.x,e.y,72,'#ffe9b0',.4,7);pop(e.x,e.y,20,{c:['#8a7a6a','#c8b090'],s:200,up:90,z:10})}
 else if(k=='cartboom'){snd('explosionBig',1);shake(20);flash(.25);buzz(70);pop(e.x,e.y-10,34,{c:['#ff7a2a','#ffd35a','#3a2a2a'],s:270,up:120,z:11});say('화약 수레였다!','붉은 수레는 보내기','#ff9a8a',1.5)}
 else if(k=='wallup'){snd('rockCrumble',.8);snd('landHeavy',.8);shake(9);buzz(25);pop(e.x,e.y,20,{c:['#d8d0c0','#8a8272'],w:e.w,s:110,up:70,z:8})}
 else if(k=='moledig'){snd('rockCrumble',.25,200);pop(e.x,e.y,5,{c:['#a57a5c'],s:80,up:50,z:6})}else if(k=='moleup')pop(e.x,e.y,8,{c:['#a57a5c','#6a4a34'],s:100,up:70,z:7});
 else if(k=='molepop'){snd('crateBreak',.5,60);pop(e.x,e.y,8,{c:['#a57a5c','#6a4a34'],s:140,up:90,z:7})}
 else if(k=='ropeaim'){snd('swing',.5);snd('alarm',.3)}else if(k=='ropemiss'){snd('swing',.4);S.rpm=(S.rpm||0)+1;if(S.rpm<3)say('줄을 피했다!','','#c8fff0',.8)}
 else if(k=='ropehit'){snd('bowTwang',.8);snd('growlSmall',.6);shake(10);buzz([30,20,30]);say('줄에 묶였다','붉은 줄이 보이면 물러나기','#ff9a8a',1.3)}
 else if(k=='split'){snd('metalClang',.4,80);pop(e.x,e.y-20,8,{c:['#a86aff','#cfd6e6'],s:120,z:6})}
 else if(k=='thiefgot'){snd('crateBreak',.6);snd('coinBag',.4);say('성벽 돌을 훔쳐 간다!','달아나기 전에 잡기','#ffb08a',1.2)}else if(k=='thiefback'){snd('heal',.6);say('돌을 되찾았다!','','#c8fff0',.9);pop(e.x,e.y-20,12,{c:['#cfd6e6','#7af0d0'],s:120,up:80,z:7})}else if(k=='thiefout')snd('deny',.3);
 else if(k=='whirl'){snd('oceanWave',.7);snd('swing',1);shake(8);buzz(30)}else if(k=='sucked')snd('swing',.2,90);
 else if(k=='whirlend'){snd('explosionBig',.8);shake(16);ring(e.x,e.y,120,'#a8eef4',.5,8);if(e.n>2){say(e.n+'명을 날렸다!',e.n>=12?'엄청나요!':'','#a8fff4',1.2);snd(e.n>8?'jackpot':'powerup',.5)}}
 else if(k=='combo'&&e.k2=='firewhirl'){say('불 회오리!','회오리가 불을 먹었다','#ff9a4a',1.7);flash(.3);snd('fireball',1);shake(14)}
 else if(k=='set'){const q=SETS.find(s=>s.k==e.k2);say(q.nm+' 묶음 완성!',q.de,q.c,2.4);snd('victory',.45);snd('powerup',.8);flash(.3);ring(195,420,300,q.c,.9,12)}
 else if(k=='duo'){const q=DUO.find(s=>s.k==e.k2);say(q.nm+'!',q.de,'#ffe08a',1.6);snd('jackpot',.7);flash(.3);shake(12);buzz([30,20,60])}
 else if(k=='pair'){say(PDE[S.hero],'','#c8fff0',1.1);snd('powerup',.7)}
 else if(k=='rush2'){say('병사 돌진!','','#b8f07a',.9);snd('roar',.5);snd('swordClash',.6)}
 else if(k=='skb')snd('thunderCrack',.6);else if(k=='skyset')snd('powerup',.3);
 else if(k=='starhelp'){V.star(e.k2)}
 else return false;return true}};function LAB(){return 236}}
