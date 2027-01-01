// 신들의 모습: 적의 성 뒤 · 지평선 · 권능을 쓸 때 · 땅의 신이 일어설 때
import ST from'./story.js?v=6cc9ed16';
/* 얼굴 가운데(그림 비율) · 빛깔 */const FC={time:[.64,.27,'#ffb347'],wave:[.62,.27,'#4fe6e0'],giant:[.54,.25,'#ffc93a'],grav:[.5,.2,'#ffd97a'],storm:[.58,.3,'#7ab4ff'],star:[.62,.31,'#ffd97a'],mirror:[.55,.27,'#b8fff0'],earth:[.5,.2,'#ffd35a']};
export const PW={time:'시간',wave:'바다',giant:'황금',grav:'하늘',storm:'번개',star:'별',mirror:'거울'};
export default function(X){const{g,I,glow,cl,lp,PI}=X,W=390;let sg=null,hz=null,app=null,qk=0;
/* 신 하나: 얼굴 가운데를 x,y 에 맞춤 */function bust(k,x,y,w,o={}){const im=I['g_'+k];if(!im)return;const[fx,fy,c]=FC[k],T=X.T,br=1+Math.sin(T*1.5)*.012,b=Math.sin(T*1.1)*3;g.save();g.translate(x,y+b);g.rotate((o.r||0)+Math.sin(T*.8)*.008);g.scale(br,br);if(o.halo)glow(0,0,w*.6,c,o.halo*(o.a??1));g.globalAlpha=o.a??1;g.drawImage(im,-w*fx,-w*fy,w,w);g.globalAlpha=1;if(o.eye)glow(0,-w*.01,w*.17,c,o.eye*(o.a??1));g.restore()}
const ease=t=>1-(1-cl(t))**3;
return{bust,FC,
 /* 싸움이 새로 시작될 때 */reset(){sg={t:0,hurt:0,open:0,fall:0,said:0};hz=null;app=null;qk=0},
 /* 맞음 · 문 부서짐 · 탑 뽑힘 */hurt(v){if(sg)sg.hurt=Math.max(sg.hurt,v)},open(){if(sg)sg.open=.01},fall(){if(sg)sg.fall=.01},
 /* 공성전: 성 뒤에서 몸을 일으켜 내려다봄 */siege(k,big,dt,on){if(!sg)return;sg.t+=dt;sg.hurt=Math.max(0,sg.hurt-dt*1.6);if(sg.open)sg.open=Math.min(1,sg.open+dt*1.4);if(sg.fall)sg.fall=Math.min(1,sg.fall+dt*.75);const u=ease((sg.t-.15)/1.15),f=sg.fall*sg.fall,h=sg.hurt,w=big?lp(385,430,sg.open):300,j=h>0?Math.sin(X.T*70)*h*7:0;if(big&&!sg.said&&sg.t>.35){sg.said=1;on()}
  const sh=X.OY<-50,yy=Math.max(big?90:118,(sh?66:58)-X.OY);bust(k,(sh?104:195)+j,lp(300,yy,u)+h*9+f*330,sh?300:w,{a:(big?1:.62)*cl(u*1.6)*(1-f*.7),r:f*.5+j*.004,halo:big?.4:.2,eye:big?.22+.16*Math.sin(X.T*3)+sg.open*.25:.12})},
 /* 방어전: 대장이 나오면 지평선 위로 그 신이 솟음 */sky(k,dt,oy){if(k){if(!hz||hz.k!=k)hz={k,u:hz&&hz.u>.3?.3:0};hz.u=Math.min(1,hz.u+dt*.9)}else if(hz){hz.u-=dt*1.1;if(hz.u<=0)hz=null}if(!hz)return;const u=ease(hz.u);bust(hz.k,195,lp(330,Math.max(84,62-oy),u),370,{a:.96*u,halo:.4,eye:.2+.15*Math.sin(X.T*3)})},
 /* 빼앗은 권능: 그 신의 거대한 환영이 솟아 내리침 */cast(k){app={k,t:0}},
 castDraw(dt,H){if(!app)return;app.t+=dt;const t=app.t,L=.85;if(t>L){app=null;return}const c=FC[app.k][2],u=ease(t/.28),d=cl((t-.42)/.3),y=lp(H+60,H*.5,u)+d*d*H*.3,a=cl(t*7)*cl((L-t)*3.4);g.globalCompositeOperation='lighter';g.globalAlpha=a*.16;const q=g.createLinearGradient(0,H,0,H*.2);q.addColorStop(0,c);q.addColorStop(1,c+'00');g.fillStyle=q;g.fillRect(0,0,W,H);g.globalAlpha=1;g.globalCompositeOperation='source-over';bust(app.k,195,y,590+d*90,{a:a*.62,halo:.3,eye:.35})},
 /* 땅의 신(나): 접히는 땅 뒤에서 일어나 두 주먹으로 땅을 들어 올림 */earth(p,oy){if(p<.04)return;const u=cl(p*1.15);bust('earth',195,lp(300,Math.max(86-oy*.45,40-oy),u),lp(330,440,u),{a:cl(p*4),halo:.3,eye:.22})},
 fists(p,oy){const im=I.g_fists;if(!im||p<.3)return;const u=cl(p*1.15),w=lp(330,440,u),y=lp(300,Math.max(86-oy*.45,40-oy),u);g.globalAlpha=cl((p-.3)*3.4);g.drawImage(im,195-w*.5,y-w*.2+Math.sin(X.T*30)*p*1.2,w,w);g.globalAlpha=1},
 quake(v){qk=Math.max(qk,v)},
 /* 지평선까지 출렁: 배경 그림을 가로띠로 나눠 물결로 그림 */back(im,x,y,w,h,dt){if(qk<=.02){g.drawImage(im,x,y,w,h);return}qk=Math.max(0,qk-dt*.95);const n=40,sh=im.height/n,dh=h/n;g.drawImage(im,x,y,w,h);for(let i=0;i<n;i++){const d=Math.sin(i*.75-X.T*17)*qk*(4+i*.42);g.drawImage(im,0,i*sh,im.width,sh,x-6+Math.cos(i*.5-X.T*13)*qk*4,y+i*dh+d,w+12,dh+Math.abs(d)*.3+1.5)}},
 name:k=>ST.gods[k]&&ST.gods[k].name}}
