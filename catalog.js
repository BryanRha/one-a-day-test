// 게임 목록. 새 게임은 여기에 한 줄 추가하고 (level = 난이도 꼬리표 쉬움 · 보통 · 어려움 — 2026-12-03 운영 첫 값 · 사업 PD 가 고쳐도 됨)
// tools/build.mjs 의 GAMES 에 빌드 위치를 적으면 된다.
// order: 오늘의 게임 순환 순서 (모든 유저에게 같은 날 같은 게임)
export const LAUNCH = '2026-10-18';          // 1일차
export const PLANNED = 30;                   // 첫 출시 목표 게임 수 (컬렉션의 빈칸 수)

export const GAMES = {
  witch: {
    title: '고양이와 마녀', en: 'Cat & Witch', genre: '슈팅', color: '#7A4DE0',
    tagline: '빗자루 타고 고양이와 밤하늘을 날아요',
    desc: '몬스터 줄의 빈틈을 뚫고 얼마나 멀리 날 수 있을까요? 별똥별을 피하고, 보스를 물리치고, 고양이 친구를 모아 보세요.',
    path: 'games/witch/', logo: true, cover: 'covers/witch.png', icon: 'covers/witch_icon.png', time: '1~3분', level: '쉬움',
  },
  ocean: {
    title: '웨일 테일', en: 'Whale Tale', genre: '퍼즐', color: '#1E8FE6',
    tagline: '아기 고래 몽이와 바다 친구들을 맞춰요',
    desc: '같은 바다 친구 3개를 맞춰 터뜨리는 매치3 퍼즐. 500개 스테이지와 특수 블록 조합, 바다 마을 꾸미기까지.',
    path: 'games/ocean-tales/', logo: true, cover: 'covers/ocean.png', icon: 'covers/ocean_icon.png', time: '2~4분', level: '쉬움',
  },
  racer: {
    title: '스트레스 차차차', en: 'Stress Cha-Cha-Cha', genre: '레이싱', color: '#3B5BDB',
    tagline: '앞차에 닿기 직전 휙! 칼치기 콤보',
    desc: '동물 친구들의 꽉 막힌 도로 질주! 연료가 바닥나기 전에 체크포인트를 지나고, 앞차에 닿기 직전 옆으로 빠지는 칼치기를 이어 스·트·레·스·차·차·차를 완성하면 무적 피버 질주!. 점프로 차를 밟고 넘어가면 대박 점수.',
    path: 'games/racer/', cover: 'covers/racer.png', icon: 'covers/racer_icon.png', time: '1~3분', level: '쉬움',
  },
  blocks: {
    title: '블록 블리스', en: 'Block Bliss', genre: '퍼즐', color: '#4F72FF',
    tagline: '줄을 지우는 보석 블록 퍼즐',
    desc: '조각 3개를 판에 맞춰 가로·세로 줄을 지우는 블록 퍼즐. 최고 기록에 도전하는 클래식, 매주 96레벨로 그림 한 장을 완성하는 어드벤처, 매일 바뀌는 미션까지.',
    path: 'games/blocks/', logo: true, cover: 'covers/blocks.png', icon: 'covers/blocks_icon.png', time: '3~6분', level: '쉬움',
  },
  dice: {
    title: '룬 다이스', en: 'Rune Dice', genre: '디펜스', color: '#8E6BFF',
    tagline: '룬 주사위를 소환하고 합성해 제단을 지켜요',
    desc: '무작위로 소환되는 룬 주사위를 같은 종류·같은 눈끼리 합성해 강하게 키우는 디펜스. 웨이브마다 몰려오는 적과 5종의 보스를 막고 최고 웨이브에 도전하세요. 매일 모두 같은 덱으로 겨루는 오늘의 도전도 있어요.',
    path: 'games/dice/', logo: true, cover: 'covers/dice.png', icon: 'covers/dice_icon.png', time: '5~8분', level: '보통',
  },
  war: {
    title: '작전명 허스키', en: 'Operation Husky', genre: '전략', color: '#6E8338',
    tagline: '귀여운 부대를 지휘하는 턴제 전략',
    desc: '격자 전장에서 보병·전차·전투기·함선을 지휘해 적 본부를 점령하는 턴제 전략 게임. 공격 전에 정확한 피해와 반격을 미리 보여 줘요. 이야기가 있는 캠페인 25작전, 지휘관 16명과 필살기, 안개·날씨·잠수함, 점수를 겨루는 전쟁실, 둘이서 대전과 지도 제작까지.',
    path: 'games/war/', cover: 'covers/war.png', icon: 'covers/war_icon.png', time: '10~15분', level: '어려움',
  },
  archer: {
    title: '별빛 궁수', en: 'Star Archer', genre: '액션 RPG', color: '#5B48D8',
    tagline: '한 손으로 즐기는 던전 액션 RPG',
    desc: '끌어서 움직이고 멈추면 자동으로 쏴요. 방을 깰 때마다 능력 3개 중 하나를 골라 매번 다른 궁수를 만들어요. 숲·사막·얼음 동굴 3개 장, 장마다 방 20개와 보스. 영웅 4명, 장비 강화·합성, 오늘의 던전까지.',
    path: 'games/archer/', logo: true, cover: 'covers/archer.png', icon: 'covers/archer_icon.png', time: '5~10분', level: '보통',
  },
  seek: {
    title: '그 남자의 비밀', en: 'His Secret', genre: '로맨스 미스터리', color: '#E8628A',
    tagline: '숨은 단서를 찾고 그의 거짓말을 밝혀요',
    desc: '3주년 전날, 남자친구 도현이 "야근"이라며 연락을 끊었다. 그의 회사 빌딩 구석구석에서 숨은 단서를 찾고, 사진 두 장을 대조해 거짓말을 밝혀내세요. 한 화마다 숨은 물건 찾기 → 증거 대조 → 웹툰 결말로 이어지는 로맨스 미스터리. 시즌 2 「그 여자의 비밀」, 냥카페와 오늘의 코디까지.',
    path: 'games/seek/', logo: true, cover: 'covers/seek.png', icon: 'covers/seek_icon.png', time: '5~10분', level: '쉬움',
  },

  beauty: {
    title: 'K뷰티 레시피', en: 'K-Beauty Recipe', genre: '머지', color: '#E8507A',
    tagline: '같은 재료를 합쳐 할머니의 화장품 가게를 되살려요',
    desc: '할머니가 남긴 서울 골목의 한방 화장품 가게 「설화당」. 동백·쌀·인삼·녹차를 합쳐 손님 주문을 해결하고, 번 코인으로 가게를 고치고 꾸며요. 라이벌 화장품 회사의 방해와 원료 농장 청년과의 설렘까지, 이야기가 이어지는 머지 게임.',
    path: 'games/beauty/', logo: true, cover: 'covers/beauty.png', icon: 'covers/beauty_icon.png', time: '10~20분', level: '쉬움',
  },

  farm: {
    title: '더팜', en: 'The Farm', genre: '농장 SNG', color: '#3E8E2A',
    tagline: '공주가 맡은 시골 농장을 왕국 최고의 마을로',
    desc: '배추왕국의 라벤더 공주가 시골 농장을 맡았다! 밭에 작물을 심어 거두고, 젖소·닭을 키우고, 빵집·낙농 공방에서 물건을 만들어 마을 사람들의 주문과 왕국 기차에 실어 보내요. 집을 지어 주민을 늘리고 숲을 정리해 땅을 넓히는 농장 마을 만들기. 피처폰 명작 「더팜」 시리즈가 새로 돌아왔어요.',
    path: 'games/farm/', logo: true, cover: 'covers/farm.png', icon: 'covers/farm_icon.png', time: '10~15분', level: '보통',
  },
  ohaeng: {
    title: '왕관석 공방', en: 'Crownstone Workshop', genre: '물리 머지 퍼즐', color: '#C9962E',
    tagline: '원석을 합쳐 왕관석을 깎는 수박게임',
    desc: '위에서 원석을 떨어뜨려 같은 보석끼리 합쳐 더 큰 보석으로 세공하고, 결이 어긋난 보석끼리는 세게 부딪혀 쪼개는 물리 머지 퍼즐. 귀족의 의뢰서를 받아 광산을 한 층씩 내려가며 판마다 의뢰를 이뤄요. 마지막은 다섯 빛의 왕관석.',
    path: 'games/ohaeng/', cover: 'covers/ohaeng.png', icon: 'covers/ohaeng_icon.png', time: '1~3분', level: '쉬움',
  },
  stamp: {
    title: '결재 쾅', en: 'Stamp Rush', genre: '두 버튼 판단 아케이드', color: '#E0573F',
    tagline: '서류를 읽고 쾅 — 승인할까, 반려할까',
    desc: '올라오는 서류를 보고 승인과 반려를 순간 판단해 도장을 쾅! 머리 띠 색 · 서명 · 중복 도장 · 기한 · 긴급까지 규정이 하나씩 늘고, 판 중간에 규정이 뒤집히기도 해요. 찍은 서류로 탑을 쌓아 사장실 층까지 올라가 보세요.',
    path: 'games/stamp/', cover: 'covers/stamp.png', icon: 'covers/stamp_icon.png', time: '1~3분', level: '쉬움',
  },
  raccoon: {
    title: '너구리 몰래 야식 털기', en: 'Raccoon Midnight Heist', genre: '잠행 액션', color: '#F2B24C',
    tagline: '발소리가 보이는 잠행',
    desc: '잠든 집에 창문으로 숨어들어 야식을 자루에 담아 오는 잠행 게임. 살살 밀면 조용히, 자루가 무거울수록 발소리가 커져요. 집주인 · 로봇 청소기 · 고양이의 눈과 귀를 피해 들어온 창문으로 돌아 나와야 내 야식.',
    path: 'games/raccoon/', cover: 'covers/raccoon.png', icon: 'covers/raccoon_icon.png', time: '1~3분', level: '보통',
  },
  blade: {
    title: '애쉬 블레이드', en: 'Ash Blade', genre: '3D 액션 RPG', color: '#B0702A',
    tagline: '잿빛 숲을 대검 하나로 베어 가르는 3D 액션',
    desc: '재의 저주가 내려앉은 숲, 용병 카일이 대검을 든다. 공격 버튼을 누르고 있으면 이어지는 4연타, 대지 가르기·회오리 베기 같은 스킬, 공격 직전에 피하는 완벽한 회피와 분노 해방까지. 몰려오는 코볼트를 쓸어 버리고 거대한 보스를 쓰러뜨려 장비를 강화해요. 1장 10스테이지 · 무한의 탑 · 황금 동굴 · 자동 전투.',
    path: 'games/blade/', logo: true, cover: 'covers/blade.png', icon: 'covers/blade_icon.png', time: '5~10분', level: '보통',
  },
  bagel: {
    title: '마루미 베이글 하우스', en: 'Marumi Bagel House', genre: '가게 경영', color: '#F28C38',
    tagline: '굽고, 바르고, 나르고, 팔고! 내 베이글 가게 키우기',
    desc: '마루미베이글 매장을 직접 운영해요. 오븐에서 갓 구운 베이글을 쌓아 들고 계산대에 진열하면 손님이 줄을 서요. 번 돈으로 크림치즈 바·커피 머신·테이블·드라이브스루를 열고, 직원을 뽑아 가게가 저절로 돌아가게 만들어요.',
    path: 'games/bagel/', cover: 'covers/bagel.png', icon: 'covers/bagel_icon.png', time: '5~15분', level: '보통',
  },
  gamsung: {
    title: '감성커피', en: 'GAMSUNG COFFEE', genre: '카페 경영', color: '#A92E2B',
    tagline: '마음이 쉬어가는 곳, 나만의 감성 카페 꾸리기',
    desc: '부산 영도대교점에서 시작하는 작은 감성커피. 원두를 볶고 새벽숲·제주 블루솔트·마이감성 라떼를 내려 손님에게 내어 주세요. 나무와 돌과 바람으로 가게를 꾸밀수록 손님이 늘고, 매일 찾아오는 단골들의 사연을 끝까지 들으면 그 사람만의 「시 한 줄」 액자를 벽에 걸 수 있어요.',
    path: 'games/gamsung/', cover: 'covers/gamsung.png', icon: 'covers/gamsung_icon.png', time: '5~15분', level: '쉬움',
  },
  rhythm: {
    title: '프로듀서 온에어', en: 'Producer On Air', genre: '리듬 액션', color: '#E82448',
    tagline: '48명의 캐스트, 오늘 밤 방송은 내 손끝에서',
    desc: '버추얼 아이돌 방송국의 프로듀서가 되어 캐스트의 무대를 직접 믹싱해요. 네 줄로 떨어지는 노트를 박자에 맞춰 누르고, 길게 누르고, 콤보를 이어 가면 방송이 달아올라요. 매일 바뀌는 오늘의 곡은 마음껏 무료. 곡마다 캐스트의 이야기가 한 화씩 열려요.',
    path: 'games/rhythm/', cover: 'covers/rhythm.png', icon: 'covers/rhythm_icon.png', time: '2~3분', level: '보통',
  },
  diary: {
    title: '오늘의 다꾸', en: 'Daily Deco Diary', genre: '타일 퍼즐 · 다꾸', color: '#B4473A',
    tagline: '하루 한 판, 다이어리 한 장 — 터뜨린 스티커가 오늘을 꾸며요',
    desc: '맨 위 스티커를 눌러 아래 칸에 담고, 같은 그림 세 개를 모으면 뽁! 하루 세 판을 깨면 날짜 도장이 찍힌 오늘 페이지 한 장이 남아요. 그다음엔 판 수 제한 없이 스티커를 모아 여행 · 카페 · 계절 노트를 꾸며 보세요.',
    path: 'games/diary/', cover: 'covers/diary.png', icon: 'covers/diary_icon.png', time: '5~15분', level: '쉬움',
  },
  fdefense: {
    title: 'Fantasy Defense', en: 'Fantasy Defense', genre: '타워 디펜스', color: '#7A4B2A',
    tagline: '성문을 지켜라, 판타지 왕국의 마지막 방어선',
    desc: '전 세계 150개국 앱스토어 1위, 모바일 디펜스 게임의 시초 \'판타지 디펜스\'가 돌아왔어요! 전사 · 궁수 · 마법사 · 챔피언을 길목에 세워 몰려오는 몬스터 웨이브를 막아요. 병사를 강화하고 전직시키며, 영웅의 필살기 칼춤으로 위기를 뒤집으세요. 50개 스테이지와 무한 · 성문 부수기 모드가 기다려요.',
    path: 'games/fdefense/', cover: 'covers/fdefense.png', icon: 'covers/fdefense_icon.png', time: '8~15분', level: '보통',
  },
  fdknights: {   /* 2026-12-28 대표: 기존 fdefense 와 겹치지 않는 새 게임 · 테스트만(PROD_LIVE 에 없음) · 이름은 가칭 · 12-30 대표 "바꿔줘": 누르면 본 게임 「되찾는 왕국」(crown.html). 예전 여섯 모드는 games/fdknights/ 주소로 그대로 */
    title: '판타지 디펜스: 되찾는 왕국', en: 'Fantasy Defense: Reclaim', genre: '액션 디펜스', color: '#D8432E',
    tagline: '빼앗긴 왕국을 한 칸씩 되찾아라',
    desc: '긴 사냥이 왕국을 빼앗고 동물들을 철창 수레에 실어 갔어요. 황금 사자를 끌고 달려가 수레를 부수면 구한 동물이 병사가 돼요. 1분 싸움에서 이길 때마다 땅에 색이 돌아오고, 물방앗간 · 대장간 · 병영이 다시 서요. 기사를 모아 합동 기술을 터뜨리고, 뼈다귀 야영지에서는 성벽을 지키는 공성전을 벌이세요.',
    path: 'games/fdknights/crown.html', cover: 'covers/fdknights.png', icon: 'covers/fdknights_icon.png', time: '1~3분', level: '쉬움',
  },
  castle: {   /* 2026-12-31 대표 "빼앗은 성은 안 보이는데?" → 목록에도 넣음 · 테스트만(PROD_LIVE 에 없음) · 판타지 디펜스 묶음(games/fdknights) 안 castle/ 폴더 */
    title: '빼앗은 성', en: 'The Taken Castle', genre: '액션 디펜스', color: '#1F6F6B',
    tagline: '땅을 접어 적을 날려라',
    desc: '신전을 헐어 성을 세운 왕이 되어 네 땅을 정복하세요. 몰려오는 적은 땅을 통째로 접어 날려 버리고, 얼음 창과 땅 묶기로 성문을 지켜요. 쳐들어갈 때는 적의 탑을 뽑아 성문에 던져요. 이길 때마다 내 성이 자라고, 새 힘과 탑이 열려요.',
    path: 'games/fdknights/castle/index.html', cover: 'covers/castle.png', icon: 'covers/castle_icon.png', time: '1~3분', level: '보통',
  },
  skinclinic: {   /* 2026-12-31 대표 "원어데이 테스트서버에 올려줘" · 테스트만(PROD_LIVE 에 없음) · 이름은 가칭 */
    title: '내 피부과', en: 'My Skin Clinic', genre: '손맛 · 경영', color: '#1746C9',
    tagline: '별난 손님, 손으로 고쳐요',
    desc: '작은 피부과의 원장이 되어 보세요. 세안부터 진찰, 상담, 마취크림, 시술, 처방, 다음 예약까지 모두 내 손으로 해요. 피지 뽑기, 점 빼기, 잡티 레이저, 리프팅 등 열네 가지 시술은 손님의 증상에 따라 장비와 손동작이 달라져요. 복면을 못 벗는 레슬러, 변장한 형사, 은칠한 동상까지 열여덟 명의 별난 손님을 단골로 만들고 의원을 키우세요.',
    path: 'games/skinclinic/', cover: 'covers/skinclinic.png', icon: 'covers/skinclinic_icon.png', time: '3~5분', level: '쉬움',
  },
  hanson: {
    title: '오랜상회', en: 'Olden & Co.', genre: '감정 · 이야기', color: '#B2452E',
    tagline: '골목 끝 감정소, 오늘은 어떤 손님이 올까요',
    desc: '할머니께 물려받은 오랜골목 끝 감정소 「오랜상회」. 아침부터 골목 손님이 하나둘 물건을 들고 오고, 저녁엔 모두에게 같은 오늘의 주인공 손님이 찾아와요. 돋보기로 흠과 각인을 짚고, 손님 말에서 모순을 찾아, 사 줄지 · 깎을지 · 돌려보낼지 · 주인을 찾아 줄지 골라요. 선택은 단골 · 골목 · 파출소 평판과 일주일짜리 골목 이야기를 움직여요.',
    path: 'games/hanson/', cover: 'covers/hanson.png', icon: 'covers/hanson_icon.png', time: '5~15분', level: '보통',
  },
  camp: {
    title: '숲속 힐링 캠프', en: 'Forest Healing Camp', genre: '힐링 방치 경영', color: '#7FB26A',
    tagline: '고원 숲 캠핑장, 오늘도 손님이 쉬어 가요',
    desc: '소나무 숲 사이 작은 캠핑장을 꾸려요. 손님이 오면 셰프가 베이글을 굽고, 도우미가 날라요. 텐트 · 불멍 화로 · 계곡 놀이터를 짓고, 메뉴 17가지를 열고, 직원과 친해지고, 단골손님의 이야기를 하나씩 들어요. 떠나 있어도 캠프는 돌아가요. 웰컴센터 고양이 노을이도 잊지 말고 쓰다듬어 주세요.',
    path: 'games/camp/', cover: 'covers/camp.png', icon: 'covers/camp_icon.png', time: '5~15분', level: '쉬움',
  },
  pae: {
    title: '오늘의 패', en: "Today's Hand", genre: '카드 퍼즐', color: '#B3262B',
    tagline: '오늘의 운세로 섞인 한 벌, 열두 달을 넘겨라',
    desc: '그날의 운세로 섞인 꽃패 한 벌로 1월부터 12월까지 관문을 넘어요. 손패에서 골라 족보를 맞추면 점수가 미리 보이고, 제철 패는 두 배. 장터에서 부적을 사 모아 나만의 조합을 만들고, 계절마다 기다리는 계절신을 꺾어 보세요.',
    path: 'games/pae/', cover: 'covers/pae.png', icon: 'covers/pae_icon.png', time: '12~15분', level: '보통',
  },
  idle: {
    title: '여명기사단 키우기', en: 'Knights of Dawn: Idle', genre: '방치형 RPG', color: '#2A3A8A',
    tagline: '해가 사라진 대륙에 새벽을 되찾는 기사단',
    desc: '황혼의 왕이 해를 삼킨 지 백 년. 다시 켜진 첫 등불 아래 영웅 47명을 모아 10명의 기사단을 꾸리면, 자리를 비워도 알아서 싸우고 보상을 모아 둬요. 장비 상자를 열어 더 강한 장비를 찾고, 지역마다 봉인을 지키는 여덟 사도를 쓰러뜨려 여명석을 밝혀요. 쓰러뜨린 사도는 본래 모습으로 돌아와 동료가 돼요. 던전 · 결투장 · 토벌 의뢰 · 펫까지.',
    path: 'games/idle/', logo: true, cover: 'covers/idle.png', icon: 'covers/idle_icon.png', time: '2~5분', level: '쉬움',
  },

  tour: {
    title: 'K-다이스 투어', en: 'K-Dice Tour', genre: '보드게임', color: '#2E5FB8',
    tagline: '주사위를 굴려 한국 팔도의 땅을 사고 지어요',
    desc: '경복궁부터 제주 한라산까지, 한국 명소 32칸을 도는 여행 보드게임. 주사위를 굴려 땅을 사고 빌라·빌딩·호텔·랜드마크를 올려 통행료를 받아요. 상대 셋을 파산시키거나 한 줄·색 3개·관광지 4곳을 독점하면 우승! 성격이 다른 AI 상대와 한 판 15분.',
    path: 'games/tour/', logo: true, cover: 'covers/tour.png', icon: 'covers/tour_icon.png', time: '10~15분', level: '보통',
  },
  salvage: {
    title: '수달 인양단', en: 'Otter Salvage Crew', genre: '탈출 슈터', color: '#1F7F86',
    tagline: '물에 잠긴 창고, 들고 나오면 내 것',
    desc: '헤드램프를 켠 수달 대원이 물에 잠긴 창고로 내려가요. 상자를 뒤져 가방을 채우고, 드론과 해골을 작살총으로 막고, 물이 다 차기 전에 출구로! 쓰러지면 가방은 그 자리에 남아요. 건져 온 것으로 은신처 시설을 키우고, 작살총을 개조하고, 옷장에서 수달을 꾸며 보세요. 반려 수달 몽이도 함께해요.',
    path: 'games/salvage/', cover: 'covers/salvage.png', icon: 'covers/salvage_icon.png', time: '4~6분', level: '보통',
  },
  /* 2026-11-29 플립사이드(가제) 첫 100판 — 테스트 서버만(PROD_LIVE 에 없음) · 표지는 임시(프롤로그 2컷에서 잘라 냄 · 전용 커버 나오면 바꿈) */
  flipside: {
    title: '플립사이드', en: 'Flipside', genre: '정렬 퍼즐', color: '#2B3D73',
    tagline: '정렬 퍼즐인데, 모든 타일 뒷면에 짝 그림이 있다',
    desc: '같은 그림끼리 한 줄로 모으는 정렬 퍼즐. 그런데 모든 타일 뒷면에 짝 그림이 숨어 있어서, 한 장을 뒤집는 순간 판이 달라져요. 반쯤 돌다 멈춘 세상, 뒤집힌 군도를 따라 장마다 새 장치를 만나는 100판과 날마다 바뀌는 오늘의 물빛까지.',
    path: 'games/flipside/', cover: 'covers/flipside.png', icon: 'covers/flipside_icon.png', time: '2~4분', level: '보통',
  },
};
// 처음이라면 이 3개 (홈 추천 줄 · 2026-12-03 첫 플레이 감상): 쉽고 한 판이 짧은 게임 · 실서버에 없는 게임은 앱이 빼고 앞에서 3개
export const START = ['blocks', 'witch', 'ocean', 'racer', 'diary'];
// 별빛 궁수(archer)는 2026-10-22 사용자 요청으로 목록에서 내림 (CATALOG 항목·게임 소스는 남겨 둠)
// 게임 저장 키 (소장하면 계정 클라우드에 저장 · shell/cloud.js) — 끝이 * 면 그 이름으로 시작하는 키 전부
//   기기 전용 키(그래픽 설정 · 오류 기록)는 넣지 않음 · 새 게임을 올릴 때 꼭 채우기
export const SAVES = {
  witch: ['witch_whiskers_v1'], ocean: ['dessertpop_save_v1'], racer: ['honk_rush_v1'], blocks: ['panda_blocks_v1'],
  dice: ['rune_dice_v1'], war: ['front_tactics_v1', 'front_tactics_maps', 'front_tactics_resume'], seek: ['his_secret_v1'],
  beauty: ['kbeauty_v1'], farm: ['thefarm_v1', 'thefarm_puzzle_v1'], blade: ['ashblade_v1'], ohaeng: ['ohaeng.v1'], stamp: ['stamp.v1'], raccoon: ['raccoon.v1'], fdknights: ['fd.crown.1', 'fd.round.1'], skinclinic: ['skc_save'], castle: ['fd.c2', 'fd.pw'],
  bagel: ['marumi_v4', 'marumi_v3', 'marumi_v2', 'marumi_v1', 'marumi_slot_*'],   /* 2026-11-12 마루미 0.5.0 저장 v4 (v3 · v2 · v1 은 게임이 처음 열 때 v4 로 옮김 · 옛 키는 되돌리기용으로 같이 올림) */
  gamsung: ['gamsung_v2', 'gamsung_v1', 'gamsung_slot_*'],   /* 2026-11-10 감성커피 0.2.0 저장 v2 (v1 은 처음 열 때 v2 로 옮김 · 되돌리기용으로 같이 올림) */ pae: ['oad_pae_v1'], camp: ['camp_v1'], diary: ['oad_diary_v1'], fdefense: ['fdefense_v1', 'fdefense_resume_v1'],
  hanson: ['hanson_v1'], rhythm: ['onetrack_v1'],
  flipside: ['flipside.a1', 'flipside.w1', 'flipside.v1', 'flipside.m2', 'flipside.m3', 'flipside.stats'],   /* 2026-11-30 a1 = 1막 '세 물가' 본편(w1 에서 이어받음) · 2026-11-29 플립사이드: w1 본편 · v1 설정 + 연습 ① · m2 연습 ② · m3 옛 본편(처음 열 때 w1 로 이어받음) · stats 플레이 기록 */
  salvage: ['salvage_v4'],   /* 2026-11-05 수달 인양단 (v3 · v2 · v1 예전 키는 게임이 처음 열 때 v4 로 옮기므로 계정엔 v4 만) */   /* 2026-11-02 오랜상회 (목록 노출 순서는 총괄이 정함 — DAILY 에는 아직 없음) */
};
// 소장과 상관없이 로그인하면 계정에 저장하는 키 (결제 기록 · 뽑기 천장 — 분쟁 · 약속 보호)
export const SAVES_ALWAYS = { beauty: ['kbeauty_receipts_v1'], dice: ['rune_dice_pity_v1'] };
// 라이브러리 · 컬렉션 노출 기준 (2026-10-28 대표 승인)
//   DAILY = 오늘의 게임으로 하루씩 돌아가며 공개 (컬렉션 번호 #1… 는 이 순서, 바뀌지 않음) — 브랜드 게임도 같은 규칙 (2026-10-28 대표)
//   BRAND = 브랜드 콜라보 표시 + 라이브러리 '브랜드관'에 늘 노출 · 골드 규칙은 일반 게임과 같음(2026-11-09 대표 · 전체 소장에는 안 넣음 — 브랜드 매출 따로 집계)
//   ORDER = 지금 목록에 올라 있는 게임 전부 · 여기 없는 게임(내린 게임)은 라이브러리 · 컬렉션에서 숨김(소장했으면 '잠시 쉬는 중')
export const DAILY = ['witch', 'ocean', 'racer', 'blocks', 'dice', 'war', 'seek', 'beauty', 'farm', 'bagel', 'gamsung', 'pae', 'camp', 'diary', 'fdefense', 'hanson', 'salvage', 'rhythm', 'flipside', 'ohaeng', 'stamp', 'raccoon', 'fdknights', 'skinclinic', 'castle'];   /* 2026-12-31 castle(빼앗은 성) 맨 뒤 추가(테스트만) · 2026-12-31 skinclinic(내 피부과) 맨 뒤 추가(테스트만 · 실서버는 PROD_LIVE 로 가림) · 2026-12-28 fdknights(판타지 디펜스: 동물 기사단) 맨 뒤 추가(테스트만 · 실서버는 PROD_LIVE 로 가림) · 2026-12-08 raccoon(너구리 몰래 야식 털기) 맨 뒤 추가(테스트만 · 실서버는 PROD_LIVE 로 가림) · 2026-12-07 stamp(결재 쾅) 맨 뒤 추가(테스트만 · 실서버는 PROD_LIVE 로 가림) · 2026-12-06 ohaeng(오늘의 오행 머지) 맨 뒤 추가(테스트만 · 실서버는 PROD_LIVE 로 가림) · 2026-11-29 flipside 맨 뒤 추가(테스트만 · 실서버는 PROD_LIVE 로 가림 → 실서버 순환 · #번호 그대로) · 2026-11-05 salvage 추가(테스트 · 실서버는 RATING 으로 가림) · 2026-10-29 camp 추가(테스트 · 실서버는 RATING 으로 가림) · 2026-10-28 대표: 애쉬 블레이드(blade)는 게임성 보강 전까지 목록에서 빼고 보관 → RETIRED */
export const BRAND = ['bagel', 'gamsung'];
export const ORDER = DAILY.slice();
// 게임은 한 번 서비스하면 목록에서 내리지 않음 (2026-10-28 대표). 꼭 내려야 하면 DAILY 에서 빼고 여기에 넣음:
//   이미 결제(소장)한 사람 = 라이브러리에 그대로 보이고 플레이 가능 · 신규 = 안 보임 — 빌드(tools/build.mjs GAMES)에서는 절대 빼지 말 것
export const RETIRED = ['blade'];
// 실서버 노출 (게임물 등급분류 — team/dev/tasks/261028-service-check/biz.md ①): 여기 있는 게임만 실서버(oneaday.kr)에 보임 · 테스트 · 개발은 전부
//   { 게임: { grade: 'all' | '12' | '15' | '19', no: '등급분류번호' } } — 받으면 한 줄씩 추가 (등급 아이콘도 이 값으로 표시)
//   서버 server/api/_lib/gold.js RATED 와 같아야 함 (다르면 build.mjs 가 멈춤) · 목록은 대표 결정 전이라 비워 둠
export const RATING = {};
// 실서버(oneaday.kr)에 보이는 게임 = 테스트 서버에서 통과해 대표가 지정한 게임 (2026-11-16 대표: "테스트 통과되어 실서버에 올리는 프로세스")
//   테스트 · 개발은 늘 전부 보임 · 여기 없는 게임은 실서버 목록 · 오늘의 게임 순서 · 보관함 · 골드 구매에서 빠지고, 직접 주소(/games/<폴더>/)도 실서버 middleware 가 404
//   '실서버에 올린다' = 이 목록에 한 줄 + server/api/_lib/gold.js PROD_LIVE + server/middleware.js PROD_DIRS(폴더 이름) 에 같은 게임 (다르면 build.mjs 가 멈춤) → 테스트 배포 → 실서버 승격
//   2026-11-16 첫 공개 15개 · 빠진 것: salvage · rhythm(테스트 통과 전) · bagel(0.7.2 통과 뒤 넣음)
export const PROD_LIVE = ['witch', 'ocean', 'racer', 'blocks', 'dice', 'war', 'seek', 'beauty', 'farm', 'gamsung', 'pae', 'camp', 'diary', 'fdefense', 'hanson', 'bagel', 'rhythm'];   /* 2026-12-05 밤 대표: 플립사이드 실서버에서 다시 내림(테스터 41~ 안내 · 판정 보강 뒤 다음 주 재오픈) · 2026-12-05 대표: 플립사이드 실서버 새로 오픈(알림 창 첫 카드 · 진열장 NEW 와 같이 · team/dev/tasks/261205-prod-update) · 2026-11-29 대표: 수달(salvage) 실서버에서 내림 — 테스트 서버만 */
/* 새 게임 표시: 이 날짜(KST)까지 홈 진열장 아이콘에 NEW (앱 app.js isNew) */
export const NEW_UNTIL = { flipside: '2026-12-21T00:00:00+09:00' };
// 브랜드 매장 쿠폰(게임 성과 → 실물 쿠폰)을 실서버에서도 발급할지 — 서면 계약 · 게임위 자문 전까지 false
//   게임은 hello() 응답의 coupon 으로 받음 (false 면 쿠폰 화면 · 안내를 모두 숨김)
export const BRAND_COUPON_PROD = false;
// 테스트 · 개발에서도 쿠폰을 보일지 — 2026-11-27 대표 "마루미와 감성커피 쿠폰은 안 보이게 · 오늘 미팅하고 어떻게 할지 알려줄게" → false (미팅 결과가 오면 다시 정함)
export const BRAND_COUPON_TEST = false;
// 여명기사단 키우기(idle)는 2026-10-25 사용자 요청으로 목록에서 내림 — 보류 중 (CATALOG 항목·소스·idle/PROJECT_STATUS.md 남겨 둠)
// K-다이스 투어(tour)는 2026-10-24 사용자 요청으로 목록에서 내림 — 대전 네트워크(서버)가 붙으면 다시 올림 (CATALOG 항목·소스는 남겨 둠)

// 내일의 게임 예고 한 줄 (오늘 화면 '내일의 게임' 칸 · 제목은 가리고 분위기만) — 새 게임을 올리면 한 줄 추가
export const TEASE = {
  witch: '고양이 한 마리와 마녀 하나, 밤하늘을 가르는 탄막',
  ocean: '오늘 밤, 바다 깊은 곳의 보물 상자가 열려요',
  racer: '빵빵! 비키세요, 골목길 최고 속도 갑니다',
  blocks: '딱 한 줄만 더… 지워지는 소리가 기분 좋아요',
  dice: '주사위 다섯 개로 세우는 나만의 룬 성벽',
  diary: '스티커 세 장이 모이면 뽁, 오늘 페이지가 한 장 늘어요',
  fdefense: '내일 새벽, 성문 앞에 몬스터 대군이 몰려옵니다',
  camp: '솔숲 사이로 벚꽃잎, 오늘은 캠핑장이 문을 열어요',
  hanson: '골목 끝 감정소에 보따리를 든 손님이 와요',
  salvage: '헤드램프를 켜요, 물에 잠긴 창고에 뭔가 남아 있어요',
  war: '허스키 부대, 작전 개시까지 하루 남았습니다',
  seek: '그 남자가 숨긴 물건, 내일은 찾을 수 있을까요',
  beauty: '섞고 합쳐 완성하는 나만의 K뷰티 레시피',
  farm: '씨앗이 자라고 마을이 커지는, 느긋한 하루',
  blade: '재의 칼날이 다시 깨어납니다',
  bagel: '갓 구운 베이글 냄새에 손님이 줄을 서요',
  gamsung: '원두 볶는 소리, 마음이 쉬어 가는 카페',
  pae: '열두 달 꽃패, 오늘의 패로 넘길 수 있을까요',
  rhythm: '방송 3초 전, 캐스트가 무대 위에서 신호를 기다려요',
  flipside: '반쯤 돌다 멈춘 타일 한 장, 뒷면에는 뭐가 있을까요',
  raccoon: '불 꺼진 부엌, 냉장고 쪽에서 작은 발소리가 나요',
  fdknights: '철창 수레가 다리를 건너고 있어요. 황금 사자가 뒤쫓는 중이에요',
  castle: '무너진 신전 돌로 쌓은 성벽 위에서 북소리가 들려요',
  skinclinic: '새로 문 연 피부과 앞에 콧수염 손님이 두리번거리고 있어요',
};

// 그날 점쟁이가 오늘의 게임을 한 줄로 소개 (메인 B · 2026-10-28 사업 안 A) — 점쟁이 말투(반말 · 짧게) · “오늘은 ○○의 날.” 뒤에 붙음 · 새 게임을 올리면 한 줄 추가
export const PICK = {
  witch: '빈틈이 보이면 망설이지 말고 뚫어.',
  ocean: '한 번에 크게 터뜨리려 말고 작게 이어 가.',
  racer: '닿기 직전에 비켜. 그 한 끗이 오늘 네 운이다.',
  blocks: '딱 한 줄만 더. 욕심은 거기까지.',
  dice: '같은 것끼리 묶으면 강해진다. 사람도 그렇고.',
  war: '먼저 치지 말고 반격부터 계산해.',
  seek: '숨긴 건 늘 눈앞에 있어. 구석부터 봐.',
  beauty: '섞어야 새것이 나와. 아끼지 말고 합쳐.',
  farm: '서두르지 마. 심은 건 때가 되면 자란다.',
  blade: '물러설 때를 아는 놈이 끝까지 벤다.',
  bagel: '손이 빠르면 손님이 줄 선다. 굽고 또 구워.',
  gamsung: '단골 사연은 끝까지 들어. 네 복이 거기 있다.',
  pae: '패는 이미 섞였다. 제철 패를 아껴 둬.',
  diary: '같은 것 셋이 모이면 터진다. 오늘은 짝을 찾는 날.',
  fdefense: '길목 하나가 승부를 가른다. 서두르지 말고 자리를 봐.',
  camp: '서두르지 마. 쉬어 가는 손님이 복을 두고 간다.',
  hanson: '말과 물건이 어긋나는 곳, 거기에 진실이 있다.',
  salvage: '욕심은 가방만큼만. 들고 나와야 네 것이다.',
  rhythm: '박자는 거짓말을 안 해. 귀를 믿고 눌러.',
  flipside: '앞만 보지 마. 뒤집으면 짝이 보인다.',
  raccoon: '발소리를 줄여. 들키는 건 늘 욕심낸 다음이다.',
  fdknights: '빼앗기긴 쉽지. 되찾는 건 한 칸씩이야.',
  castle: '빼앗은 건 지키는 게 더 어렵다.',
  skinclinic: '남의 얼굴은 잘 보이지. 손이나 떨지 마.',
};
