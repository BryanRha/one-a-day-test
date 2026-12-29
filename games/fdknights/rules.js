// 한 판 규칙 표: 숫자는 여기서만 고침
export const KIND={
 cb:{n:'백호 쌍검',d:[18,30],rng:116,say:'한 마리를 빠르게 두 번 벱니다. 보스에 강합니다.',c:'#4f9be8'},
 lion:{n:'황금 사자',d:[0,46],rng:112,say:'크게 내려베어 여럿을 한꺼번에 맞힙니다.',c:'#e8a52e'},
 bull:{n:'황소 망치',d:[0,36],rng:114,say:'땅을 쳐서 기절시킵니다. 방패 몹에 강합니다.',c:'#8a6fe0'},
 eagle:{n:'독수리 궁수',d:[0,50],rng:172,say:'가장 멀리 쏩니다. 빠른 몹을 먼저 노립니다.',c:'#c08a4a'},
 bear:{n:'철벽 곰',d:[0,26],rng:50,say:'길로 나가 몹을 셋까지 막습니다. 오래 붙잡으면 밀치고 지나갑니다.',c:'#7f93b8'},
 stag:{n:'사슴 사제',d:[0,60],rng:185,say:'탱을 회복시키고 옆 병사의 피해를 올립니다.',c:'#5fbf6a'},
 turtle:{n:'방패 거북',d:[0,20],rng:70,say:'길로 나가 몹을 둘까지 막습니다. 맞을수록 단단해집니다.',c:'#5a9a4a'},
 fox:{n:'여우 술사',d:[0,34],rng:150,say:'불덩이를 던져 넓은 곳을 한꺼번에 때립니다.',c:'#f08a3a'},
 rabbit:{n:'토끼 종지기',d:[0,0],rng:170,say:'종을 쳐서 옆 병사를 빠르게 하고 저주를 풉니다.',c:'#3aa8a8'},
 rhino:{n:'코뿔소 돌격병',d:[0,30],rng:60,say:'길로 나가 막던 몹을 들이받아 뒤로 밀쳐 냅니다.',c:'#c89a6a'},
 cobra:{n:'코브라 석궁병',d:[0,28],rng:160,say:'독화살을 쏩니다. 독은 다섯 겹까지 쌓이고 방패도 뚫습니다.',c:'#3a9a7a'},
 owl:{n:'올빼미 점술사',d:[0,26],rng:190,say:'몹에게 별 표식을 남깁니다. 표식이 붙은 몹은 모두에게 더 아프게 맞습니다.',c:'#6a7ae0'}};
/* 한 판에 나오는 병사는 여섯: 종류가 너무 많으면 짝이 안 맞아 합성이 안 됨 */
export const DECK=['cb','lion','eagle','fox','bear','stag'],DECKN=6;
export const KS=Object.keys(KIND);
/* 영웅: 전직한 두 병사를 합쳐 부름(한 판에 종류마다 하나) · 필살기는 직접 누름 */
export const HERO={
 dragon:{n:'용 창기사',from:['flame','sun'],d:[0,58],rng:150,c:'#ff5a2a',say:'창으로 줄지어 선 몹을 한꺼번에 꿰뚫습니다.',u:'용의 불길',ud:'길을 따라 불길을 뿜어요',cd:24,ud1:80},
 phoenix:{n:'불사조 현자',from:['life','flame'],d:[0,60],rng:215,c:'#ffa02a',say:'탱을 크게 회복시키고 병사들의 피해를 올립니다.',u:'되살아나는 불꽃',ud:'쓰러진 병사를 모두 일으켜요',cd:26,t:8},
 tortoise:{n:'현무 수호자',from:['fort','frost'],d:[0,40],rng:50,c:'#9a5aff',say:'길로 나가 몹을 여섯까지 막습니다.',u:'현무의 벽',ud:'길 하나를 통째로 막아요',cd:24,t:6},
 kirin:{n:'기린 심판관',from:['storm','judge'],d:[0,58],rng:140,c:'#4ab8ff',say:'벼락 검으로 베고 번개가 둘에게 더 튑니다.',u:'하늘의 심판',ud:'화면 전체에 번개를 내려요',cd:28,ud1:62}};
export const HK=Object.keys(HERO),ALL=KS.concat(HK);for(const k of HK)KIND[k]=HERO[k];
export const ROLE={cb:'deal',lion:'deal',bull:'deal',eagle:'deal',bear:'tank',stag:'heal',turtle:'tank',fox:'deal',rabbit:'heal',rhino:'tank',cobra:'deal',owl:'heal',dragon:'deal',phoenix:'heal',tortoise:'tank',kirin:'deal'};
export const RATE={cb:18,lion:18,bull:18,eagle:18,bear:15,stag:13,turtle:15,fox:18,rabbit:13,rhino:15,cobra:18,owl:13};                      /* 소환에서 나올 비율(%) */
export const UPS={tank:{n:'탱',k:'bear',c:25,a:15,p:.30},deal:{n:'딜',k:'eagle',c:40,a:26,p:.24},heal:{n:'힐',k:'stag',c:25,a:15,p:.30}};
/* 탱: 체력 · 막는 수 · 쓰러진 뒤 다시 서는 시간 / 몹이 탱을 때리는 힘 / 힐: 회복량 · 피해 증가 */
export const TANK={keep:12,keepBoss:9,hp:170,mul:[0,1,1.9,3.6,6.8,12.5],cap:3,down:6,rest:.05};
export const BITE={dog:3,fast:2.4,iron:5,boss:22,boar:6,crow:2.5,scorp:5,vult:2.5,grow:1.12};
export const TURT={hp:1.1,cap:2,hard:.05,max:.5,frost:92};                          /* 거북: 한 대 맞을 때마다 받는 피해 -5%, 절반까지 */
/* 코뿔소: 한 번에 미는 거리 · 맞는 수 / 코브라: 한 겹이 1초에 주는 피해 · 이어지는 시간 · 겹 */
export const SHOVE={v:46,n:4,r:52,steel:1.6,stun:.35},VEN={v:9,t:5,max:5,king:10,boss:2,spread:88};
/* 올빼미: 표식이 이어지는 시간 · 더 받는 피해 · 별마다 · 한 번에 붙이는 수(달 올빼미) · 새벽 올빼미가 탱을 고치는 비율 */
export const OMEN={t:5.5,v:.4,star:.07,moon:3,dawn:.07};
/* 전갈: 땅 위 · 땅속에 있는 시간 · 탱에 걸려 튀어나왔을 때 기절 / 독수리: 활과 마법에 더 받는 피해 / 파라오: 부르는 간격 · 수 */
export const DIG={up:2.6,down:1.9,stun:2.4},FLY={weak:1.7,lift:26},PHAR={cd:7,n:2};
export const BELL={cd:1.9,v:.28,star:.05,t:3.8,max:5};                              /* 토끼: 공격 속도 */
export const BOAR={up:5,max:2.2,crash:2.6,hit:6,brk:2,life:2};                                 /* 멧돼지: 다 빨라지는 데 걸리는 시간 · 더해지는 빠르기 · 부딪힌 뒤 기절 · 부딪힘 피해 */
export const CURSE={cd:4.2,r:190,t:5};                                              /* 저주 술사: 병사를 멈춤 */
export const HEAL={v:40,cd:1.6,buff:.5,star:.12,t:3.8,max:6};
export const MUL=[0,1,2.25,5,11,24],MAX=5;                                          /* 별마다 피해 배수 */
export const RULE={gold:100,life:15,cost:20,up:1,two:.2,three:.035,shine:1.5,waves:12,len:17,brk:5.5,call:15,upCost:25,upAdd:15,upPow:.28}               /* up*: 병사별 강화 */;
// 전직: 별 셋이 되면 둘 중 하나를 고름
export const JOB={
 storm:{k:'cb',n:'폭풍 백호',d:'두 번째 칼이 넓어져 주변 여덟까지 벱니다'},
 kill:{k:'cb',n:'그림자 백호',d:'셋에 한 번꼴로 치명타, 피해 3배'},
 sun:{k:'lion',n:'태양 사자',d:'벤 자리가 3초 동안 불탑니다'},
 king:{k:'lion',n:'왕의 사자',d:'가까운 병사들의 피해가 25% 늘어납니다'},
 quake:{k:'bull',n:'지진 황소',d:'땅 치는 범위와 기절 시간이 1.5배'},
 crush:{k:'bull',n:'파쇄 황소',d:'맞은 적이 4초 동안 피해를 40% 더 받습니다'},
 bolt:{k:'eagle',n:'번개 독수리',d:'화살이 번개가 되어 셋에게 튑니다'},
 siege:{k:'eagle',n:'공성 독수리',d:'방패를 뚫고 보스에게 피해 2배'},
 fort:{k:'bear',n:'성채 곰',d:'몹을 다섯까지 막고 체력 +60%'},
 thorn:{k:'bear',n:'가시 곰',d:'맞을 때마다 때린 몹이 크게 다칩니다'},
 life:{k:'stag',n:'생명 사슴',d:'회복 2배, 쓰러진 탱을 바로 일으킵니다'},
 judge:{k:'stag',n:'심판 사슴',d:'치료할 때마다 몹에게 번개를 내립니다'},
 frost:{k:'turtle',n:'서리 거북',d:'둘레의 몹이 40% 느려집니다'},
 rock:{k:'turtle',n:'바위 거북',d:'쓰러지면 바위가 되어 계속 길을 막습니다'},
 flame:{k:'fox',n:'불꽃 여우',d:'불덩이가 터진 바닥이 3초 동안 불탑니다'},
 snow:{k:'fox',n:'눈꽃 여우',d:'맞은 몹이 1초 동안 얼어붙습니다'},
 march:{k:'rabbit',n:'행진 토끼',d:'종소리를 들은 병사의 피해도 30% 오릅니다'},
 clock:{k:'rabbit',n:'시계 토끼',d:'종을 칠 때마다 둘레의 몹이 3초 동안 느려집니다'},
 steel:{k:'rhino',n:'강철 코뿔소',d:'여덟까지 한꺼번에, 1.6배 멀리 밀칩니다'},
 lava:{k:'rhino',n:'용암 코뿔소',d:'들이받은 자리가 3초 동안 불탑니다'},
 venom:{k:'cobra',n:'맹독 코브라',d:'독이 열 겹까지 쌓이고 보스에게 독 피해 2배'},
 plague:{k:'cobra',n:'역병 코브라',d:'독에 걸린 몹이 쓰러지면 독이 옆으로 번집니다'},
 moon:{k:'owl',n:'달 올빼미',d:'표식을 한 번에 셋에게 남깁니다'},
 dawn:{k:'owl',n:'새벽 올빼미',d:'표식이 붙은 몹이 쓰러질 때마다 탱이 회복합니다'}};
// 중간 카드. one = 한 번만
export const CARD={
 tiger:{n:'질풍 칼날',d:'백호 공격 속도 +40%',k:'cb',one:1},
 lion:{n:'커다란 대검',d:'사자가 베는 범위 +35%',k:'lion',one:1},
 bull:{n:'울리는 망치',d:'황소 기절 시간 2배',k:'bull',one:1},
 eagle:{n:'매의 눈',d:'독수리가 넷에 한 번꼴로 치명타, 피해 3배',k:'eagle',one:1},
 bear:{n:'두꺼운 방패',d:'탱 체력 +50%',k:'bear',one:1},
 stag:{n:'따뜻한 빛',d:'사슴의 회복과 피해 증가 1.5배',k:'stag',one:1},
 turtle:{n:'겹겹 등껍질',d:'거북이 둘째 대부터 받는 피해가 절반',k:'turtle',one:1},
 fox:{n:'커다란 불씨',d:'여우의 불덩이가 터지는 범위 +40%',k:'fox',one:1},
 rabbit:{n:'맑은 종소리',d:'토끼가 올려 주는 공격 속도 1.5배',k:'rabbit',one:1},
 rhino:{n:'무거운 뿔',d:'코뿔소가 두 배 멀리 밀칩니다',k:'rhino',one:1},
 cobra:{n:'진한 독',d:'독 피해 +60%',k:'cobra',one:1},
 owl:{n:'또렷한 별빛',d:'표식이 붙은 몹이 받는 추가 피해 1.5배',k:'owl',one:1},
 weak:{n:'약점 노리기',d:'기절한 적에게 주는 피해 +70%',i:'star',one:1},
 boom:{n:'연쇄 폭발',d:'쓰러진 적이 터져 주변도 다칩니다',i:'boom',one:1},
 boss:{n:'대장 사냥',d:'보스에게 주는 피해 +60%',i:'skull',one:1},
 shine:{n:'빛나는 자리',d:'빛나는 받침 2곳 추가',i:'shine'},
 luck:{n:'행운의 소환',d:'높은 별이 나올 확률 2배',i:'luck',one:1},
 loot:{n:'전리품',d:'처치 골드 +35%',i:'coin',one:1},
 cheap:{n:'모집 할인',d:'소환 값 −10',i:'tag',one:1},
 atk:{n:'전군 함성',d:'모든 병사 피해 +20%',i:'sword'},
 range:{n:'긴 팔',d:'모든 병사 사거리 +15%',i:'range',one:1},
 life:{n:'성문 수리',d:'목숨 +5',i:'heart'}};
export const PICK_AT=[2,5,8,10];
/* 길목 · 순환에서만 나오는 카드(r): 숫자 대신 싸우는 모습이 바뀜 → 그 병사의 숫자 카드(NUM)는 빠짐 */
Object.assign(CARD,{
 dash:{n:'몰아 베기',d:'백호가 몹을 쓰러뜨리면 바로 다시 벱니다',k:'cb',one:1,r:1},
 whirl:{n:'회전 대검',d:'사자가 세 번째마다 한 바퀴 크게 벱니다',k:'lion',one:1,r:1},
 after:{n:'여진',d:'황소가 친 땅이 한 번 더 울립니다',k:'bull',one:1,r:1},
 pierce:{n:'꿰뚫는 화살',d:'독수리의 화살이 뒤의 몹까지 맞힙니다',k:'eagle',one:1,r:1},
 slam:{n:'방패 밀치기',d:'곰이 네 번째마다 앞의 몹을 밀쳐 냅니다',k:'bear',one:1,r:1},
 ward:{n:'빛의 가호',d:'사슴이 치료한 탱은 2초 동안 다치지 않습니다',k:'stag',one:1,r:1},
 split:{n:'쪼개지는 불',d:'여우의 불덩이가 셋으로 갈라져 또 터집니다',k:'fox',one:1,r:1},
 cheer:{n:'재촉하는 종',d:'토끼가 종을 칠 때마다 필살기가 빨리 찹니다',k:'rabbit',one:1,r:1},
 pool:{n:'독 웅덩이',d:'독 걸린 몹이 쓰러진 자리에 독이 고입니다',k:'cobra',one:1,r:1},
 pass:{n:'옮는 별빛',d:'표식 붙은 몹이 쓰러지면 표식이 옆으로 옮겨 갑니다',k:'owl',one:1,r:1},
 aid:{n:'지원군',d:'',i:'star',r:1}});
export const NUM=['tiger','lion','bull','eagle','bear','stag','fox','rabbit','cobra','owl'];
/* 길목 · 순환의 판: 카드를 일찍 자주 · 작은 몹은 셋으로 나눠 나옴(체력 · 골드 · 무는 힘도 나눔) */
/* rush: 길목의 한 떼가 다 나오는 시간(그 뒤 남는 시간이 '미리 부르기' 를 고르는 때) · call: 남은 1초의 골드 · 웨이브마다 · 이어 부르기 */
export const RICH={mad:80,rush:9,call:[2,.3,.15],life:20,wage:30,small:new Set(['dog','fast','vult']),road:[1,3,5,8,10,12],ring:[1,3,6,9,12,15],duel:[3,7,11],maze:[1,3,6,9,12],lane:[1,3,6,9],/* 작은 몹 하나가 몇이 되고 · 하나의 체력 */pack:{road:[3,.4],maze:[3,.4],lane:[3,.4]},big:{road:2.9,ring:2.9,duel:2.5,maze:2.2,lane:2.5,wall:2.9},/* 다섯 줄: 목표 영웅의 재료 값 */sale:.8,bite:.5,hold:.45,hp:{road:2.1,ring:1.6},gold:{road:2.2,ring:1.8},grow:{road:1.075,ring:1.02}};
export function dense(q,w,ring,n=3){const l=[],ln=q.ln&&[];if(ring){const n=Math.max(0,9-w)*2;let k=0;for(const m of q.list){l.push(m);if(k<n&&m!='boss'){l.push('dog');k++}}}else q.list.forEach((m,i)=>{for(let k=RICH.small.has(m)?n:1;k--;){l.push(m);if(ln)ln.push(q.ln[i])}});return{...q,list:l,ln,kinds:[...new Set(l)]}}
// 몹 종류
export const MOB={dog:{hp:1,v:44,sc:1,g:1,n:'사냥개'},fast:{hp:.62,v:80,sc:.86,g:1,n:'빠른 개'},iron:{hp:1.9,v:36,sc:1.16,g:1.6,n:'방패 개'},boar:{hp:3.1,v:32,sc:1.12,g:2,n:'돌진 멧돼지',tip:'점점 빨라져요. 탱으로 막으면 기절해요'},crow:{hp:1.5,v:36,sc:1.1,g:2,n:'저주 술사',tip:'병사를 멈춰요. 힐이 저주를 풀어요'},scorp:{hp:2.7,v:36,sc:1.05,g:2,n:'뼈 전갈',tip:'땅속에 숨으면 안 맞아요. 탱에 걸리면 튀어나와 기절해요'},vult:{hp:1.05,v:56,sc:1,g:1.4,n:'뼈 독수리',tip:'탱을 넘어 날아가요. 활과 마법에 약해요'},boss:{hp:15,v:25,sc:2.05,g:14,n:'보스'}};
const W=['d','d','df','dB','ddb','ffdc','dibd','dfcdB','bffd','iidc','fbdc','dibcdB'],M={b:'boar',c:'crow',d:'dog',f:'fast',i:'iron',B:'boss'};
export function wave(w){const s=W[Math.min(w,12)-1]&&w<=12?W[w-1]:w%4==0?'dibcBB':['bfdi','iidc','fbdc'][w%3],bs=[...s].filter(c=>c=='B').length,base=[...s].filter(c=>c!='B'),n=Math.min(26,Math.round(7+w*1.15)-bs*2),l=[];
 for(let i=0;i<n;i++)l.push(M[base[Math.floor(i/n*base.length*(base.length>1?2:1))%base.length]]);for(let i=0;i<bs;i++)l.splice(Math.floor(l.length*(.35+.5*i)),0,'boss');
 return{list:l,kinds:[...new Set(l)],hp:69*1.27**(w-1)}}

/* 사막: 빠른 개 자리에 독수리, 멧돼지 자리에 전갈(가끔은 원래 몹도 섞임) */
export const sand=(q,w)=>{const list=q.list.map(k=>k=='fast'&&w%3?'vult':k=='boar'&&w%4!=3?'scorp':k);return{...q,list,kinds:[...new Set(list)]}};
