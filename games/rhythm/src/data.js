// 프로듀서 온에어 콘텐츠: 곡 · 캐스트 · 하루 방송(방송 전 · 생방송 채팅 · 개인 채널) · 칭찬 문구
//   기획: team/dev/tasks/261109-rhythm/ONAIR_PLAN.md (하루 스튜디오 · 시즌 1 「옥상의 30일」 1막 1~10화)
//   곡: Suno 유료 구독(회사 우동화 대표 계정)으로 2026-11-10~11 만든 10곡 — AUDIO_CREDITS.md
//   그림: 아바타(화면 속) = 그라나사 원화 · 방송 밖(화면 밖) · 오늘의 조각 = Figma 생성(얼굴 없음) — tools/art.py · ONAIR_PLAN 8장

export const GAME = { name: '프로듀서 온에어', en: 'PRODUCER ON AIR', studio: '하루 스튜디오' };
export const SEASON = { no: 1, title: '옥상의 30일', pages: 30 };

/* 캐스트: 아바타 이름 · 기수 · 화면 속 소개 · 얼굴 · 색 · 사고 수습 대사(방어 — v0.5 에 효과, 지금은 대사만)
   진짜 이름은 '오늘의 조각' 4단계에서만 공개 (v0.6) — 지금은 개인 채널에 ○○○ */
export const CASTS = {
  miyu: { name: '미유', en: 'MIYU', gen: '1기 리더', role: '새벽 종탑의 첫 소리', face: 'assets/img/f_miyu.jpg', color: '#F2D49A', fix: '숨 한 번 쉬고요. …네, 다시 같이.' },
  edel: { name: '에델', en: 'EDEL', gen: '1기', role: '목소리 없는 천사', face: 'assets/img/f_edel.jpg', color: '#9FF0FF', fix: '(채팅) …방금 거, 내 탓으로 해.' },
  bella: { name: '벨라', en: 'BELLA', gen: '2기 리더', role: '55초 디스코', face: 'assets/img/f_bella.jpg', color: '#FFC46B', fix: '방금 박자 일부러 늦춘 거예요~ 리믹스!' },
  liv: { name: '리브', en: 'LIV', gen: '2기', role: '기록 보관인', face: 'assets/img/f_liv.jpg', color: '#E8C9A0', fix: '한 줄 건너뛰었네요. 괜찮아요, 다음 쪽부터.' },
  tina: { name: '티나', en: 'TINA', gen: '3기 리더', role: '행진 대장', face: 'assets/img/f_tina.jpg', color: '#FFB48F', fix: '흔들려도 행진은 안 멈춘다. 다음 박!' },
  moa: { name: '모아', en: 'MOA', gen: '3기', role: '1등 막내', face: 'assets/img/f_moa.jpg', color: '#FF9AD5', fix: '지금 거 없던 걸로! …봤으면 잊어 줘!' },
  yuha: { name: '유하', en: 'YUHA', gen: '4기 리더', role: '바람 따라', face: 'assets/img/f_yuha.jpg', color: '#9FF0D8', fix: '바람이 한 번 쉬어 간 거야.' },
  media: { name: '메디아', en: 'MEDIA', gen: '오르골', role: '오르골 간판 · 완벽한 한 곡', face: 'assets/img/f_media.jpg', color: '#C9D8FF', fix: '오차 발생. …계속합니다.' },
  rose: { name: '로제', en: 'ROSE', gen: '1기 · 대표', role: '하루 스튜디오 대표', face: 'assets/img/f_rose.jpg', color: '#E6B0FF', fix: '방송은 내가 책임진다. 넌 손만 움직여.' },
  silva: { name: '실바', en: 'SILVA', gen: '1기', role: '옥상 정원', face: 'assets/img/f_silva.jpg', color: '#B8E6A0', fix: '잠깐 물 주고 올게요. …농담이에요, 계속 가요.' },
  kira: { name: '키라', en: 'KIRA', gen: '2기', role: '한정판 B사이드', face: 'assets/img/f_kira.jpg', color: '#FF9C9C', fix: '방금 거 한정판 B사이드예요. 어디서도 못 들어요!' },
  coral: { name: '코랄', en: 'CORAL', gen: '3기', role: '선장 아닌 승무원', face: 'assets/img/f_coral.jpg', color: '#B7A3FF', fix: '파도 한 번 탄 거야! 키는 내가 잡았어.' },
};
/* 캐스트 목록 12칸 (ONAIR_PLAN 3-2 시즌 1 인원) · join = 합류하는 화(그 화 방송을 끝까지 하면 합류) · 메디아는 오르골 소속(시즌 2) · 로제는 19화 방송 복귀
   theme = 옆자리 게스트로 앉혔을 때 방송 연출(themes.js) · guest = 게스트로 앉았을 때 오늘의 캐스트에게 하는 한마디 */
/* 받침에 맞는 조사: josa('에델', '이/가') → '에델이' · josa('코랄', '은/는') → '코랄은' (검수 B-3 「에델가」 「코랄는」) */
export const josa = (w, pair) => { const c = w.charCodeAt(w.length - 1), has = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0, [a, b] = pair.split('/'); return w + (has ? a : b); };
/* 잠긴 캐스트의 합류 단계 (검수 B-3 · 사업 B-1 — 지킬 수 없는 약속 금지): 'season2'(join 0) · 'soon'(아직 없는 화) · 'today' · 'next'(내일) · 'past'(놓친 화) · 'later' */
export function joinStage(join, homeNo, daysLen) { if (!join) return 'season2'; if (join > daysLen) return 'soon'; if (join === homeNo) return 'today'; if (join === homeNo + 1) return 'next'; return join < homeNo ? 'past' : 'later'; }
/* bio = 캐스트 목록 카드 한 줄 소개 (11자 이하 · 검수 B-3 글자 잘림) */
export const ROSTER = [
  { id: 'miyu', bio: '1기 리더 · 종탑', join: 1, theme: 'miyu', guest: '오늘은 옆에서 숨 같이 쉴게요.' },
  { id: 'bella', bio: '2기 리더 · 디스코', join: 2, theme: 'bella', guest: '게스트 벨라 왔어요~ 1분은 넘겨 볼까요?' },
  { id: 'tina', bio: '3기 리더 · 행진', join: 3, theme: 'tina', guest: '박은 내가 센다. 조율사는 손만.' },
  { id: 'liv', bio: '2기 · 기록 보관인', join: 4, theme: 'liv', guest: '오늘 방송도 옆에서 기록할게요.' },
  { id: 'moa', bio: '3기 · 1등 막내', join: 5, theme: 'moa', guest: '게스트라도 1등 게스트 할 거예요!' },
  { id: 'edel', bio: '1기 · 침묵의 천사', join: 6, theme: 'edel', guest: '…(채팅) 옆에 있을게.' },
  { id: 'yuha', bio: '4기 리더 · 바람', join: 7, theme: 'yuha', guest: '바람 부는 쪽으로 같이 가 보자.' },
  { id: 'media', bio: '오르골 간판', join: 0, theme: 'media', note: '시즌 2', guest: '' },
  { id: 'silva', bio: '1기 · 옥상 정원', join: 11, theme: 'silva', guest: '옆자리에 화분 하나 둘게요. 천천히 가요.' },
  { id: 'kira', bio: '2기 · B사이드', join: 12, theme: 'kira', guest: '게스트 키라! 오늘 방송도 한정판이에요!' },
  { id: 'coral', bio: '3기 · 승무원', join: 13, theme: 'coral', guest: '옆자리 승선 완료. 키는 내가 잡는다!' },
  { id: 'rose', bio: '스튜디오 대표', join: 19, theme: 'rose', guest: '대표가 옆에 있다. 긴장하지 마.' },
];
/* 대사에서 쓰는 특수 화자: pd = 나(프로듀서, 얼굴 없음) · sys = 지문 */

/* 곡: preview = [시작 초, 길이] (후렴 8마디) · tier = 곡 성격 */
const SUNO = { artist: '하루 스튜디오', badge: 'AI 작곡 · Suno', license: 'Suno 유료 구독 · 상업 이용' };
/* rev = 채보 판 번호 (v0.7.4 곡 컨셉 채보 = 2) · 전 판으로 친 기록이 있는 곡은 방송 목록에 「새 채보」 딱지를 한 번 */
const song = (id, title, en, preview, tier, rev = 2) => ({ id, title, en, ko: en, ...SUNO, audio: `assets/audio/${id}`, chart: `assets/charts/${id}.json`, preview, tier, rev });
export const SONGS = {
  s01: song('s01', '빛의 첫 소절', 'First Verse of Light', [92.07, 13.56], '보통'),
  s02: song('s02', '째깍째깍 디스코', 'Tick-Tock Disco', [23.88, 15.0], '쉬운 곡'),
  s03: song('s03', '행진하라, 조율사', 'March On, Tuner', [35.92, 14.16], '보통'),
  s04: song('s04', '책장 사이의 비트', 'Beats Between the Shelves', [76.82, 17.46], '쉬운 곡'),
  s05: song('s05', '1등 말고 너', 'Not No.1, But You', [64.06, 10.97], '어려운 곡'),
  s06: song('s06', '바람의 가야금', 'Gayageum of the Wind', [28.31, 13.32], '보통'),
  s07: song('s07', '완벽한 한 곡', 'The Perfect Song', [41.94, 10.04], '보스', 3),   /* rev 3 (v0.8): 보통 Lv9 → 8 — 스테이지 실패 도입 때 이 곡만 보통 실패율이 20배라 다듬음 */
  s08: song('s08', '목소리 없는 노래', 'Song Without a Voice', [68.85, 14.25], '쉬운 곡'),
  s09: song('s09', '하루 한 곡', 'One Track, One Day', [26.58, 12.8], '보통'),
  s10: song('s10', '잡음 너머', 'Beyond the Noise', [142.8, 10.94], '어려운 곡'),
  /* v0.7.2 2막 · 3막 앞 (Suno 2026-11-13 · K팝 11 · 12 · 16 · 17 · 18 / J팝 13 · 14 · 15 · 19 · 20) */
  s11: song('s11', '옥상 정원의 콧노래', 'Humming in the Rooftop Garden', [105.61, 15.99], '쉬운 곡'),
  s12: song('s12', '오늘만 한정판', 'Today-Only Limited', [129.54, 14.6], '보통'),
  s13: song('s13', '파도 한 번 탔다고', 'Just One Wave', [130.2, 12.7], '보통'),
  s14: song('s14', '화면 뒤의 나', 'The Me Behind the Screen', [133.03, 12.95], '어려운 곡'),
  s15: song('s15', '두 번째 소절', 'The Second Verse', [98, 14.21], '보통'),
  s16: song('s16', '장구와 브레이크', 'Janggu and Breaks', [134.04, 13.78], '보통'),
  s17: song('s17', 'B사이드 디스코', 'B-Side Disco', [131.91, 15.49], '쉬운 곡'),
  s18: song('s18', '그날 밤의 시청자', 'The Viewer That Night', [123.29, 13.4], '보통'),
  s19: song('s19', '6년 전 데모 테이프', 'The Demo Tape Six Years Ago', [136.21, 12.45], '보통'),
  s20: song('s20', '한 사람을 위한 무대', 'A Stage for Just One', [122.66, 13.07], '어려운 곡'),
  /* v0.7.7 3막 끝 · 4막 (Suno 2026-11-27 · K팝 21 · 22 · 27 · 29 · 30 / J팝 23 · 24 · 25 · 26 · 28) · 22번 제목은 대표 결정(11-27) */
  s21: song('s21', '1층 꽃집의 비밀', "The Flower Shop's Secret", [127.96, 17.39], '쉬운 곡'),
  s22: song('s22', '아침이 올 때까지', 'Until the Morning Comes', [103.06, 14.52], '보통'),
  s23: song('s23', '사람의 숨소리', 'The Sound of a Human Breath', [118.26, 12.97], '보스'),
  s24: song('s24', '알고 있었어', 'I Knew All Along', [68.23, 10.88], '어려운 곡'),
  s25: song('s25', '원본 파일', 'The Original File', [126.6, 16.31], '보통'),
  s26: song('s26', '나와, 같이 가자', 'Come Out, Let\'s Go Together', [114.91, 13.52], '보통'),
  s27: song('s27', '1분을 넘긴 밤', 'The Night Past One Minute', [131.13, 14.85], '보통'),
  s28: song('s28', '마지막 운항', 'The Last Voyage', [110.68, 14.68], '보통'),
  s29: song('s29', '여기 남을게', "I'll Stay Here", [116.66, 13.14], '어려운 곡'),
  s30: song('s30', '끝까지 송출', 'On Air to the End', [112.29, 12.61], '어려운 곡'),
  /* v0.7.5 연습곡 (대표 11-16 「연습곡으로 누구나 플레이 할 수 있게」) · 원곡은 파헬벨 「캐논」(17세기 · 저작권 만료) — 편곡 · 녹음은 Suno */
  s00: { ...song('s00', '캐논, 비트를 만나다', 'Canon Meets the Beat', [126.24, 12.8], '연습곡'), credit: '원곡 파헬벨 「캐논」 · 편곡 하루 스튜디오' },
  /* v0.7.7 번외 도전곡 (대표 11-27 「어려운 곡으로 하기엔 넘 좋을 듯」) · 원곡 파헬벨 「캐논」 · 편곡 · 녹음 Suno · 곡 이름 Canon Givis 는 받은 파일 이름 그대로 */
  x01: { ...song('x01', 'Canon Givis', 'Canon Givis', [76.43, 13.92], '도전곡'), credit: '원곡 파헬벨 「캐논」 · 편곡 하루 스튜디오' },
};

const P = (who, text, o) => ({ who, text, ...o });
const OFF = { roof: 'assets/img/off_rooftop.jpg', store: 'assets/img/off_store.jpg', hosp: 'assets/img/off_hospital.jpg', watch: 'assets/img/off_watch.jpg' };

/* 하루 = 오늘의 생방송 한 회:
   pre(방송 전 · 화면 밖) → 생방송(리듬 플레이 · live 채팅) → 결과 → dm(방송 후 개인 채널 + 오늘의 조각) → 방송 기록
   subs = [방송 전, 방송 후] 사무소 구독자 (이야기상 숫자 · 실력과 무관) */
/* 연습곡 (v0.7.5): 화가 아님 — 화 진행 · 소장 · 하루 순서와 상관없이 누구나 언제든 (방송 목록 맨 위)
   붙는 것: 곡 · 난이도별 최고 기록(S.best.s00)만 · 안 붙는 것: 이야기 · 개인 채널 · 조각 · 카드 · 구독자 · 하루 4판 상한 · 방송 기록 · 첫 달성 보상 · 명예의 전당
   배경은 옥상 방송실(새 그림 없음) · 노래 = 하루 스튜디오(캐스트 없음) */
export const PRACTICE = {
  no: 0, practice: true, song: 's00', cast: null, hero: OFF.roof, cut: OFF.roof, chapter: '연습곡', singer: '하루 스튜디오',
  hello: '방송 없이 손만 풀어 보는 곡이에요. 몇 번이든, 어느 난이도로든.',
  live: { open: '연습실 불 켰어요. 오늘은 기록만 남기고 부담 없이.', chat: ['연습 중', '손 푸는 중', '캐논이다', '이거 아는 노래', '박자 좋다', '한 번 더'], end: ['연습 끝!', '손 풀렸다'] },
  subs: [0, 0],
};
/* 번외 도전곡 (v0.7.7 · 대표 11-27): 화가 아님 — 연습곡 줄 아래 「도전곡」 줄 · 보통 · 어려움만(쉬움 칸 없음) · 30화 피날레를 끝까지 방송하면 열림(테스트 빌드 시험 모드는 처음부터)
   붙는 것 · 안 붙는 것은 연습곡과 같음(최고 기록만) · 순위 없음(서버 이번 주의 곡 차례에 안 넣음 — 운영 요청서 20261129) · 배경은 옥상 방송실(새 그림 없음) */
export const CHALLENGE = {
  no: -1, practice: true, challenge: true, song: 'x01', cast: null, hero: OFF.roof, cut: OFF.roof, chapter: '도전곡', singer: '하루 스튜디오', unlock: 30, diffs: ['normal', 'hard'],
  hello: '캐논을 가장 빠르게 뒤집은 편곡이에요. 손이 풀렸다면, 한번 붙어 봐요.',
  live: { open: '번외 도전곡. 오늘은 방송 말고, 손끝 하나로 끝까지.', chat: ['도전곡 왔다', '캐논 맞아?', '손가락 불탄다', '베이스 계단 미쳤다', '이거 깨면 고수', '한 번 더'], end: ['도전 성공!', '손끝 장인'] },
  subs: [0, 0],
};
export const DAYS = [
  {
    no: 1, song: 's01', cast: 'miyu', hero: 'assets/img/d2_hero.jpg', cut: 'assets/img/d2_cut.jpg',
    chapter: '첫 출근, 첫 무사고', place: '루미나 · 새벽 종탑',
    hello: '프로듀서님이세요? 오늘 밤도 한 곡만, 끝까지 같이 가요.',
    pre: { bg: OFF.roof, where: '옥상 컨테이너 방송실 · 밤 11시 40분', lines: [
      P('sys', '비 그친 옥상. 컨테이너 문에 「방송 중엔 노크 금지」 종이가 붙어 있다.'),
      P('rose', '왔네. 3년 만에 페이더 잡는 기분은?'),
      P('pd', '(대답 대신 콘솔 먼지를 손가락으로 쓸어 본다)'),
      P('rose', '구독자 312명. 지난주 방송 사고 네 번. 건물 계약은 30일 남았고.'),
      P('rose', '오늘 캐스트는 미유. 걱정되는 건 노래가 아니라 이 콘솔이지.'),
      P('miyu', '프로듀서님이세요? …저, 오늘은 사고 안 났으면 좋겠어요.'),
      P('miyu', '제 방송 기다리는 애들이 있어서요. 병원에서요.'),
      P('edel', '…잘 부탁해.', { dm: true }),
      P('rose', '15초 전. 큐는 네가 줘.'),
    ] },
    live: { open: '새벽 종탑에서 인사드려요, 미유예요. 오늘 밤도 한 곡만, 끝까지.',
      chat: ['ㅎㅇㅎㅇ', '오늘은 안 끊기나', '지난주 3번 끊긴 거 실화냐', '소리 왜 이렇게 깨끗함??', 'PD 바뀜?', '종소리 들어간 거 소름', '미유 숨소리까지 들림', '병원에서 보고 있어요 ㅠㅠ', '701호 애들 다 깨어 있음'],
      end: ['끝까지 안 끊겼다!!!', '첫 무사고 방송 축하', '새 PD 누구야'] },
    subs: [312, 347],
    dm: { with: 'miyu', lines: [
      P('miyu', '프로듀서님. 오늘 처음으로 끝까지 불렀어요. 지난달부터 한 번도 못 했거든요.'),
      P('miyu', '701호 지우가 \'오늘은 노래가 안 깨졌다\'고 했대요.'),
    ], choice: ['수고했어요', '내일도 끊기지 않게 할게요'], after: [
      P('miyu', '내일은 벨라 차례예요. 1분 안에 끝나니까 준비 단단히 하세요. 후후.'),
      P('miyu', '아, 그리고… 에델이 프로듀서님 손 좋다고 했어요. 걔가 칭찬하는 거 처음 봐요.'),
    ], piece: { img: 'assets/img/p01_miyu.jpg', step: 1, caption: '간호사 명찰을 뒤집어 놓은 탁자 위, 얼음이 다 녹은 아이스커피를 쥔 손' } },
    tomorrow: { who: 'bella', title: '째깍째깍 · 55초 안에 끝내야 하는 방송', text: '내일 저녁 7시, 시계방 카운터에서요. 손님 오면 끊어야 하니까 빨리요~', img: 'assets/img/d4_tease.jpg' },
  },
  {
    no: 2, song: 's02', cast: 'bella', hero: 'assets/img/v2_hero.jpg', cut: 'assets/img/v2_cut.jpg',
    chapter: '55초의 디스코', place: '루미나 · 태엽 거리',
    hello: '들려요~? 오늘도 1분 컷이에요. 한 박자도 버릴 시간 없어요!',
    pre: { bg: OFF.watch, where: '태엽 거리 뒤 시계방 카운터 · 저녁 6시 58분', lines: [
      P('sys', '벨라는 오늘 시계방 카운터에서 방송한다. 프로듀서는 옥상에서 원격으로 믹싱한다.'),
      P('bella', '들려요~? 아 잠깐만요, 손님! …아 아니네, 계속~!'),
      P('rose', '벨라 방송은 늘 1분 안이야. 손님이 오면 끊어야 하거든.'),
      P('bella', '그러니까 55초! 한 박자도 버릴 시간 없어요~'),
      P('rose', '짧은 방송일수록 사고가 크게 보여. 첫 박부터 정확하게.'),
    ] },
    live: { open: '태엽 거리에서 째깍째깍~ 벨라예요! 오늘도 1분 컷!',
      chat: ['1분 컷 방송 시작ㅋㅋ', '벨라 오늘은 손님 없길', '째깍째깍 중독됨', '박자 칼같다', '오 오늘 소리 좋다', 'PD 바뀐 거 맞네', '어 벌써 끝나감??'],
      end: ['55초 순삭', '한 번 더 해 줘', '손님 오기 전에 끝났다ㅋㅋ'] },
    subs: [347, 410],
    dm: { with: 'bella', lines: [
      P('bella', '프로듀서님! 오늘 처음으로 안 끊기고 끝까지 갔어요~'),
      P('bella', '사실 손님이 왔는데요, 노래 끝날 때까지 기다려 주셨어요.'),
      P('bella', '시계 고치러 오신 할아버지가 박자 좋다고 하셨어요. 헤헤.'),
    ], choice: ['55초, 완벽했어요', '다음엔 1분 넘겨 봐요'], after: [
      P('bella', '1분 넘기는 건… 언젠가요! 그날은 꼭 프로듀서님이 믹싱해 줘요.'),
      P('bella', '내일은 티나 대장님이에요. 시험 준비하세요~'),
    ], piece: { img: 'assets/img/p02_bella.jpg', step: 1, caption: '회중시계 뒷뚜껑을 여는 손, 구석엔 방송 중인 휴대폰' } },
    tomorrow: { who: 'tina', title: '행진하라 · 프로듀서 시험 방송', text: '내일 곡은 내가 고른다. 손 풀고 와.', img: 'assets/img/v3_tease.jpg' },
  },
  {
    no: 3, song: 's03', cast: 'tina', hero: 'assets/img/d3_hero.jpg', cut: 'assets/img/d3_cut.jpg',
    chapter: '조율사라는 이름', place: '루미나 · 깃발 광장',
    hello: '네가 새 믹싱? 말로는 못 믿어. 증명해 봐.',
    pre: { bg: OFF.roof, where: '옥상 컨테이너 방송실 · 밤 9시', lines: [
      P('tina', '네가 새 믹싱? 손 줘 봐. …굳은살은 있네.'),
      P('tina', '오늘 곡은 행진곡이야. 박 하나 흔들리면 다 같이 넘어져.'),
      P('rose', '티나는 사람을 시험해. 통과하면 끝까지 믿고.'),
      P('tina', '통과하면 별명 하나 붙여 준다. 떨어지면 내일부터 안 봐.'),
      P('tina', '큐 줘. 지금.'),
    ] },
    live: { open: '깃발 광장, 3기 대장 티나다. 오늘은 행진이다. 따라와.',
      chat: ['대장님 오셨다', '오늘 브라스 미쳤음', '행진 박자 칼같네', 'PD 시험 중이래ㅋㅋ', '티나가 웃었다 방금', '이거 통과각인데', '헤이! 헤이!'],
      end: ['통과다 통과', '새 PD 합격', '티나 표정 풀림'] },
    subs: [410, 520],
    dm: { with: 'tina', lines: [
      P('tina', '…통과.'),
      P('tina', '박이 안 흔들리는 손은 오랜만이다.'),
      P('tina', '오늘부터 넌 조율사다. 내가 부르면 그게 네 이름이야.'),
    ], choice: ['조율사, 좋네요', '시험은 끝인가요?'], after: [
      P('tina', '방송 끝날 때까지 시험이지. 대신 이제 내 편이다.'),
      P('tina', '내일은 리브. 도서관이니까 조용히 와.'),
    ], piece: { img: 'assets/img/p03_tina.jpg', step: 1, caption: '보면대 위, 지휘봉을 쥔 손 · 빈 관악부 연습실' } },
    tomorrow: { who: 'liv', title: '책장 사이 · 기록 보관실의 밤', text: '내일은 낭독 방송이에요. 기록 보관실에서 기다릴게요.', img: 'assets/img/v4_tease.jpg' },
  },
  {
    no: 4, song: 's04', cast: 'liv', hero: 'assets/img/v4_hero.jpg', cut: 'assets/img/v4_cut.jpg',
    chapter: '잠긴 폴더', place: '루미나 · 태엽 거리 도서관',
    hello: '쉿… 프로듀서님 맞으시죠? 오늘은 책장 사이로 걸어 볼게요.',
    pre: { bg: OFF.roof, where: '옥상 방송실 옆 기록 보관실 · 밤 10시', lines: [
      P('liv', '어서 오세요, 프로듀서님. 여기가 사무소 방송 기록이 다 모인 곳이에요.'),
      P('liv', '6년 치예요. 사고 난 방송도 전부 남겨 둬요. 기록은 지우는 게 아니니까요.'),
      P('sys', '책장 맨 아래, 「3년 전」이라고 적힌 폴더 하나에만 자물쇠가 걸려 있다.'),
      P('liv', '…그건 대표님 허락이 있어야 열어요. 오늘은 노래만 해요.'),
      P('liv', '책 읽어 주다 노래가 된 방송이에요. 그 문장, 같이 넘겨 주세요.'),
    ] },
    live: { open: '태엽 거리 도서관에서, 리브예요. 오늘은 책장 사이로 걸어 볼게요.',
      chat: ['낭독 방송인 줄 알았는데 비트 뭐야', '리브 목소리 너무 좋다', '재즈 피아노 좋다', '책장 넘기는 소리 들림', '오늘 PD 일 잘하네', '플루트 파트 최고', '밑줄 쳤다'],
      end: ['한 권 다 읽은 기분', '오늘도 기록 완료', '다음 장 기대'] },
    subs: [520, 690],
    dm: { with: 'liv', lines: [
      P('liv', '오늘 방송도 기록해 뒀어요. 사고 0회. 사무소 기록에선 처음 보는 숫자예요.'),
      P('liv', '…아까 그 폴더, 신경 쓰이셨죠?'),
    ], choice: ['조금요', '안 물어볼게요'], after: [
      P('liv', '언젠가 열게 될 거예요. 기록은 결국 누군가 읽으려고 남기는 거니까요.'),
      P('liv', '내일은 모아예요. …사실 내일이 모아 생일이래요. 아무한테도 말 안 했지만.'),
    ], piece: { img: 'assets/img/p04_liv.jpg', step: 1, caption: '대출 카드에 날짜 도장을 찍는 손, 옆엔 잠긴 기록 상자' } },
    tomorrow: { who: 'moa', title: '1등 말고 너 · 일간 순위 1등 도전', text: '내일 제 곡이 제일 빨라요! 1등 할 거니까 실수하지 마요!', img: 'assets/img/v5_tease.jpg' },
  },
  {
    no: 5, song: 's05', cast: 'moa', hero: 'assets/img/v5_hero.jpg', cut: 'assets/img/v5_cut.jpg',
    chapter: '1등보다 한 사람', place: '루미나 · 깃발 광장 순위판',
    hello: '드디어 왔네요! 오늘 곡은 제일 빨라요. 따라올 수 있어요?',
    pre: { bg: OFF.roof, where: '옥상 컨테이너 방송실 · 밤 11시', lines: [
      P('moa', '프로듀서님! 오늘 순위 3등이에요. 오늘 방송으로 1등 찍어야 해요!'),
      P('moa', '1등이면 다들 봐 주잖아요. …아니면 아무도 안 봐요.'),
      P('rose', '숫자는 내가 볼게. 넌 사람만 봐.'),
      P('moa', '그게 무슨 말이에요? 아 몰라, 빨리 큐 주세요!'),
      P('sys', '(미유가 옥상 구석 냉장고에 작은 상자 하나를 몰래 넣는다)'),
    ] },
    live: { open: '깃발 광장의 막내, 모아예요! 오늘 1등 갑니다!',
      chat: ['모아 텐션 무엇', '170bpm 실화?', '손가락 따라가다 쥐남', '1등 가자!!!', '오늘 PD 박자 소름', '모아 오늘 생일이라던데?', '생축!!!'],
      end: ['순위 1등 찍었다', '생일 축하해 모아', '1등보다 오늘 노래가 좋았음'] },
    subs: [690, 1020],
    dm: { with: 'moa', lines: [
      P('moa', '…1등 했어요. 근데 이상해요. 하나도 안 기뻐요.'),
      P('moa', '방송 끝나고 옥상 냉장고 열었는데 케이크가 있었어요.'),
      P('moa', '제 생일, 아무한테도 말 안 했는데요. 누구예요?'),
    ], choice: ['리브가 기록을 봤대요', '다들 알고 있었어요'], after: [
      P('moa', '…치. 다들 진짜.'),
      P('moa', '1등 말고요, 채팅에 생일 축하한다던 그 한 사람이 더 좋았어요.'),
      P('moa', '내일은 에델 언니예요. 언니 방송은… 프로듀서님이 꼭 잘해 줘요.'),
    ], piece: { img: 'assets/img/p05_moa.jpg', step: 1, caption: '촛불 하나 꽂은 컵케이크를 든 손, 침대 위엔 순위 화면' } },
    tomorrow: { who: 'miyu', title: '목소리 없는 노래 · 에델의 방송', text: '내일은 에델이에요. 3년 동안 생방송에서 목소리를 못 냈어요. …부탁해요.', img: 'assets/img/v6_tease.jpg' },
  },
  {
    no: 6, song: 's08', cast: 'edel', hero: 'assets/img/d1_hero.jpg', cut: 'assets/img/d1_cut.jpg',
    chapter: '3년 만의 첫 소리', place: '루미나 · 새벽 종탑 뒤 극장',
    hello: '…(채팅) 오늘은, 피아노. 50초.',
    pre: { bg: OFF.store, where: '24시 편의점 계산대 · 새벽 2시', lines: [
      P('sys', '에델은 오늘도 편의점 야간 근무 중이다. 방송은 채팅으로만 한다.'),
      P('edel', '…왔어?', { dm: true }),
      P('edel', '…오늘 곡, 피아노가 50초야. 그다음은… 나도 몰라.', { dm: true }),
      P('miyu', '에델은 3년 전 데뷔 방송이 끊긴 뒤로 생방송에서 목소리가 안 나와요.'),
      P('miyu', '그래도 오늘은 해 보겠대요. 프로듀서님이 믹싱한다니까.'),
      P('edel', '…50초 끝나면, 큐 줘.', { dm: true }),
    ] },
    live: { open: '…(채팅) 새벽 종탑. 에델. 오늘은… 피아노.',
      chat: ['에델 방송 오랜만', '오늘도 채팅 방송이지?', '피아노 너무 좋다', '50초 지났다', '?? 목소리??', '에델 목소리 처음 들어', '울면서 듣는 중', 'PD 누구냐 진짜'],
      end: ['에델이 노래했어', '3년 만이래', '오늘 이 방송 평생 기억함'] },
    subs: [1020, 2400],
    dm: { with: 'edel', lines: [
      P('edel', '…들렸어?'),
      P('edel', '…3년 만이야. 생방송에서 내 목소리.'),
      P('edel', '큐가… 딱 맞았어. 그때랑 똑같이.'),
    ], choice: ['그때요?', '잘 불렀어요'], after: [
      P('edel', '…아니야. 아무것도.'),
      P('edel', '…미유 언니가 울었어. 나 때문에. 고마워, 진짜로.'),
    ], piece: { img: 'assets/img/p06_edel.jpg', step: 1, caption: '편의점 계산대 위, 별 머리핀을 올려 둔 악보 공책' } },
    tomorrow: { who: 'yuha', title: '바람의 가야금 · 여행지 생방송', text: '내일은 바람 부는 데서 방송할게. 회선 좀 잘 잡아 줘.', img: 'assets/img/v7_tease.jpg' },
  },
  {
    no: 7, song: 's06', cast: 'yuha', hero: 'assets/img/v7_hero.jpg', cut: 'assets/img/v7_cut.jpg',
    chapter: '오르골이라는 이름', place: '루미나 · 바람 정원',
    hello: '새 프로듀서구나. 오늘은 산바람이랑 같이 할게.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 원격 연결 · 강원도 어느 산', lines: [
      P('yuha', '들려? 여기 바람이 좀 세. 그것도 같이 믹싱해 줘.'),
      P('rose', '유하는 바람 부는 대로 와. 오늘은 기차 타고 산에 갔대.'),
      P('yuha', '새 프로듀서구나. 손이 좋다는 소문, 산까지 왔어.'),
      P('yuha', '하나만 물어볼게. 「오르골」이라는 이름, 들어 봤어?'),
      P('rose', '…유하. 방송 전이야.'),
      P('yuha', '알았어, 알았어. 잡음도 사연이야. 들어 봐.'),
    ] },
    live: { open: '바람 정원에서, 유하야. 오늘은 산바람이랑 같이 할게.',
      chat: ['유하 여행 방송 왔다', '가야금 미쳤다', '바람 소리까지 좋음', '배경 어디야?', '국악 트랜스 맛집', '회선 하나도 안 끊김', 'PD 원격 믹싱 실력 뭐임'],
      end: ['산에서 생방이라니', '다음 여행지 어디?', '힐링 완료'] },
    subs: [2400, 4100],
    dm: { with: 'yuha', lines: [
      P('yuha', '좋은 믹싱이었어. 바람이 노래를 안 지웠네.'),
      P('yuha', '아까 오르골 얘기는… 로제가 싫어해. 우리 둘 다 거기서 나왔거든.'),
      P('yuha', '거긴 틀리지 않는 노래를 만들어. 사람 없이.'),
    ], choice: ['사람 없이요?', '지금은 안 물어볼게요'], after: [
      P('yuha', '언젠가 직접 듣게 될 거야. 그때 놀라지 마.'),
      P('yuha', '내일은 다 같이야. 사무소 첫 합동 방송. 주제가 연습해 둬.'),
    ], piece: { img: 'assets/img/p07_yuha.jpg', step: 1, caption: '기차 창가, 가야금 줄 위의 손과 기차표' } },
    tomorrow: { who: 'miyu', title: '하루 한 곡 · 하루 스튜디오 첫 합동 방송', text: '내일은 다 같이 불러요. 우리 사무소 주제가예요.', img: 'assets/img/v8_tease.jpg' },
  },
  {
    no: 8, song: 's09', cast: 'miyu', hero: 'assets/img/v8_hero.jpg', cut: 'assets/img/v8_cut.jpg', singer: '캐스트 모두',
    chapter: '구독자 1만', place: '루미나 · 축제 무대',
    hello: '오늘은 캐스트 모두가 모였어요. 주제가, 끝까지 들어 줘요.',
    pre: { bg: OFF.roof, where: '옥상 · 밤 10시 · 합동 방송 30분 전', lines: [
      P('sys', '옥상에 의자가 일곱 개 놓였다. 컨테이너 안이 처음으로 꽉 찼다.'),
      P('bella', '사람이 이렇게 많은 방송은 처음이에요~ 1분 넘어도 돼요?'),
      P('tina', '오늘은 내가 박 센다. 조율사, 큐만 줘.'),
      P('moa', '구독자 1만까지 몇 명 남았어요? 오늘 넘기죠?'),
      P('liv', '정확히 5,900명이요. 기록할 준비 됐어요.'),
      P('rose', '숫자 봐. 그리고 사람 봐. …가자.'),
    ] },
    live: { open: '하루 스튜디오 첫 합동 방송! 주제가 「하루 한 곡」, 끝까지 들어 줘요!',
      chat: ['전원 출동', '합동 방송 실화', '주제가 너무 좋아', 'One track, one day', '구독자 1만 가자', '에델도 노래함?!', '이 사무소 뭔데 이렇게 좋아'],
      end: ['1만 돌파!!!', '하루 스튜디오 사랑해', '끝까지 들었다'] },
    subs: [4100, 10300],
    dm: { with: 'group', title: '하루 스튜디오 단톡방', lines: [
      P('rose', '구독자 10,300. 6년 만에 처음 넘겼다.'),
      P('bella', '1분 넘겼어요!!! 57초지만요~'),
      P('tina', '…잘했다, 조율사.'),
      P('moa', '1등보다 좋은 거 찾았어요.'),
      P('edel', '…다음에도, 같이.'),
    ], choice: ['다들 수고했어요', '내일도 끝까지'], after: [
      P('rose', '좋아. 근데 하나만 말해 둘게.'),
      P('rose', '이 숫자를 싫어하는 데가 있어. 내일부터 조심해.'),
    ], piece: { img: 'assets/img/p08_all.jpg', step: 0, caption: '옥상 탁자 위로 포개진 일곱 개의 손' } },
    tomorrow: { who: 'tina', title: '잡음 너머 · 송출 방해', text: '내일 방송, 뭔가 이상하면 바로 말해. 끝까지 가는 거다.', img: 'assets/img/v9_tease.jpg' },
  },
  {
    no: 9, song: 's10', cast: 'tina', hero: 'assets/img/v9_hero.jpg', cut: 'assets/img/v9_cut.jpg',
    chapter: '잡음을 뚫고', place: '루미나 · 회색 하늘 성벽',
    hello: '봤어? 회선에 잡음이 낀다. 이번엔 진짜야.',
    pre: { bg: OFF.roof, where: '옥상 컨테이너 방송실 · 밤 11시 50분', lines: [
      P('sys', '방송 10분 전. 모니터의 파형에 정체 모를 회색 지직거림이 섞인다.'),
      P('liv', '송출 회선에 이상한 신호가 들어와요. 기록에 3년 전이랑 비슷한 모양이…'),
      P('rose', '…오르골이야. 1만 넘긴 사무소를 그냥 둘 리가 없지.'),
      P('tina', '조율사. 흔들려도 박은 내가 잡는다. 넌 끝까지 송출만 해.'),
      P('tina', '끊기면 우리가 지는 거고, 안 끊기면 이기는 거야.'),
    ] },
    live: { open: '깃발 광장, 티나다. 오늘 잡음이 좀 끼어도 놀라지 마. 뚫고 간다.',
      chat: ['화면 왜 지직거림', '잡음 뭐야 해킹?', '근데 노래는 안 끊김', 'PD 버티는 거 실화', '티나 목소리 더 커짐ㅋㅋ', '정글 비트 미쳤다', '뚫어!!!'],
      end: ['잡음 뚫었다', '이게 방송이지', '하루 스튜디오 강하다'] },
    subs: [10300, 14800],
    dm: { with: 'tina', lines: [
      P('tina', '…버텼다.'),
      P('tina', '잡음 너머로 끊긴 멜로디가 들렸어. 누가 부르다 만 노래 같은.'),
      P('tina', '오르골 놈들, 이런 짓을 3년 전에도 했을 거야.'),
    ], choice: ['3년 전에도요?', '다음에도 버틸게요'], after: [
      P('tina', '나중에 말해 줄게. 너도 알아야 할 이야기니까.'),
      P('tina', '그리고… 내일은 오르골이 정면으로 온다. 메디아야.'),
    ], piece: { img: 'assets/img/p09_tina.jpg', step: 2, caption: '방과 후 빈 연습실, 보면대 위 지휘봉과 노트북 속 회색 파형' } },
    tomorrow: { who: 'media', title: '완벽한 한 곡 · 오르골의 맞불 방송', text: '같은 시간대에 방송합니다. 오차 0.02초. 당신들은 0.3초.', img: 'assets/img/v10_tease.jpg' },
  },
  {
    no: 10, song: 's07', cast: 'media', hero: 'assets/img/v10_hero.jpg', cut: 'assets/img/v10_cut.jpg',
    chapter: '오르골의 선전포고', place: '오르골 송출 · 톱니 계단',
    hello: '하루 스튜디오 여러분. 오늘은 같은 시간대에 방송하죠.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 11시 55분 · 같은 시각 오르골 생방송', lines: [
      P('sys', '오르골 간판 캐스트 메디아가 하루 스튜디오와 같은 시간대에 맞불 방송을 열었다.'),
      P('media', '하루 스튜디오 여러분, 반가워요. 오늘은 같이 방송하죠.'),
      P('media', '사람은 틀립니다. 그래서 우리는 틀리지 않는 노래를 만들었어요.'),
      P('yuha', '소문으로는 메디아가 사람이 아니래. 들어 보면 알 거야.'),
      P('rose', '메디아 곡을 그대로 받아 칠 거야. 우리 방식으로.'),
      P('rose', '틀려도 끝까지 부른다. 그게 우리 답이야. …큐.'),
    ] },
    live: { open: '오르골의 메디아입니다. 오차 0.02초. 따라올 수 있다면.',
      chat: ['오르골 vs 하루 실화', '메디아 방송 동시 송출', '소름 돋는다', '180bpm 넘는 거 아님?', '하루 스튜디오 PD 버텨라', '사람이 이걸 한다고?', '완벽한 한 곡 말고 끝까지 가는 한 곡'],
      end: ['끝까지 갔다!!!', '오르골한테 안 졌다', '하루 스튜디오 2만 돌파'] },
    subs: [14800, 21000],
    dm: { with: 'media', lines: [
      P('media', '…끝까지 따라왔군요.'),
      P('media', '오차 0.3초. 그런데 한 번도 끊기지 않았어요.'),
      P('media', '틀리는데 멈추지 않는 노래. 그게 뭔지 저는 잘 모르겠네요.'),
    ], choice: ['직접 불러 보면 알아요', '다음엔 더 정확하게'], after: [
      P('media', '…회사에 보고하겠습니다. 오늘 일은.'),
      P('rose', '1막 끝. 잘했어. 진짜 시작은 지금부터야.'),
    ], piece: { img: 'assets/img/p10_media.jpg', step: 1, caption: '오르골 녹음 부스, 틀린 곳 하나 없는 악보 위의 손' } },
    tomorrow: { who: 'silva', title: '옥상 정원의 콧노래 · 1층 꽃집 사장님', text: '옥상에 화분 좀 올려도 될까요? …농담 아니에요.', img: 'assets/img/v11_tease.jpg' },
  },
  /* ---------- 2막 「전속 프로듀서」 11~17화 · 3막 「3년 전」 18~20화 (v0.7.2 · 곡 11~20 · ONAIR_PLAN 5장 줄기 · SUNO_PROMPTS_11-60 화별 설명) ---------- */
  {
    no: 11, song: 's11', cast: 'silva', hero: 'assets/img/v11_hero.jpg', cut: 'assets/img/v11_cut.jpg',
    chapter: '옥상 정원의 새 식구', place: '루미나 · 공중 정원',
    hello: '물 줄 시간이네요. 오늘 방송은 천천히 가요.',
    pre: { bg: OFF.roof, where: '옥상 방송실 앞 화단 · 밤 11시 30분', lines: [
      P('sys', '방송실 문 앞에 못 보던 화분이 줄지어 있다.'),
      P('silva', '아, 프로듀서님이죠? 1층 꽃집이에요. 화분 자리 좀 빌렸어요.'),
      P('rose', '내 오랜 친구. 오늘부터 우리 캐스트야.'),
      P('silva', '꽃 팔려고 켠 방송에 콧노래만 인기였거든요. …그래서 왔어요.'),
      P('pd', '(화분 사이로 마이크 선을 조심스럽게 깐다)'),
      P('silva', '천천히 가도 돼요. 꽃은 재촉하면 안 피니까.'),
    ] },
    live: { open: '공중 정원에서 인사드려요, 실바예요. 오늘은 콧노래 방송이에요.',
      chat: ['새 캐스트?', '목소리 포근하다', '꽃집 사장님 맞죠?', '콧노래 중독됨', '힐링 방송 실화', '물 줄 시간 ㅋㅋ', '화분 몇 개예요'],
      end: ['새 식구 환영', '실바 단골 됩니다', '오늘 잠 잘 오겠다'] },
    subs: [21000, 22800],
    dm: { with: 'silva', lines: [
      P('silva', '방송 끝나고 옥상 화분에 물 줬어요. 프로듀서님 박자에 맞춰서요.'),
      P('silva', '이 건물, 오래 지키고 싶어요. 꽃도, 방송실도.'),
    ], choice: ['꽃 이름이 뭐예요?', '자주 올라와 주세요'], after: [
      P('silva', '이름은 비밀이에요. 피면 알려 드릴게요.'),
      P('silva', '내일은 키라가 와요. 시끄러울 거예요. …좋은 쪽으로요.'),
    ], piece: { img: 'assets/img/p11_silva.jpg', step: 1, caption: '꽃집 앞치마를 두른 채 옥상 화분에 물을 주는 손' } },
    tomorrow: { who: 'kira', title: '오늘만 한정판 · 굿즈 담당의 데뷔', text: '자 이건 오늘만! 내일 방송, 오늘만이에요!', img: 'assets/img/v12_tease.jpg' },
  },
  {
    no: 12, song: 's12', cast: 'kira', hero: 'assets/img/v12_hero.jpg', cut: 'assets/img/v12_cut.jpg',
    chapter: '오늘만 한정판', place: '루미나 · 태엽 거리 시장',
    hello: '자 오늘만! 오늘만 한정판 방송이에요!',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 11시 40분', lines: [
      P('sys', '방송실 책상 위에 하루 스튜디오 굿즈가 산처럼 쌓였다.'),
      P('kira', '프로듀서님! 굿즈 담당 키라예요. 오늘부터 캐스트도 겸해요!'),
      P('bella', '얘 내 단짝이에요~ 말 많은 건 원래 그래요.'),
      P('kira', '홈쇼핑 말투는 직업병이에요. 레코드 가게에서 오래 팔았거든요.'),
      P('rose', '파는 건 좋은데, 방송 중엔 노래부터.'),
      P('kira', '알죠! 노래가 한정판이니까!'),
    ] },
    live: { open: '태엽 거리 시장에서 키라예요! 오늘 방송은 오늘만이에요!',
      chat: ['홈쇼핑 ㅋㅋㅋ', '랩 뭐야 잘해', '굿즈 어디서 사요', '벨라 단짝?', '한정판 실화', '오늘만 소리 몇 번째', '텐션 미쳤다'],
      end: ['오늘만 방송 끝', '키라 입덕', '다음 한정판 기다림'] },
    subs: [22800, 24600],
    dm: { with: 'kira', lines: [
      P('kira', '프로듀서님! 오늘 방송, 재고 0이에요. 다 팔렸다는 뜻!'),
      P('kira', '사실 저 예전에 오르골 굿즈 만들었어요. …오래 있진 않았지만요.'),
    ], choice: ['오르골이요?', '오늘 정말 좋았어요'], after: [
      P('kira', '그 얘긴 다음에! 오늘은 한정판 기분 좋게 끝내요.'),
      P('kira', '내일은 코랄 언니예요. 바다 냄새 날 거예요.'),
    ], piece: { img: 'assets/img/p12_kira.jpg', step: 1, caption: '레코드 가게 계산대, LP 더미에 작은 스티커를 붙이는 손' } },
    tomorrow: { who: 'coral', title: '파도 한 번 탔다고 · 여객선 위 생방송', text: '파도 한 번 탔다고 배가 안 가냐! 내일 배 위에서 보자.', img: 'assets/img/v13_tease.jpg' },
  },
  {
    no: 13, song: 's13', cast: 'coral', hero: 'assets/img/v13_hero.jpg', cut: 'assets/img/v13_cut.jpg',
    chapter: '파도 한 번 탔다고', place: '루미나 · 별빛 항구',
    hello: '파도 좀 친다고 쫄지 마. 오늘은 배 위에서 간다!',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 여객선 휴게실과 연결 · 밤 9시', lines: [
      P('sys', '모니터 한쪽에 흔들리는 화면이 뜬다. 여객선 휴게실이다.'),
      P('coral', '들려? 코랄이야. 배 위에서 연결했어. 바다는 원래 흔들려.'),
      P('tina', '저 녀석 내 술친구야. 목소리는 내가 보증한다.'),
      P('coral', '승객들한테 부르던 노래가 퍼졌대서 왔지. 선장 아니고 승무원이야.'),
      P('pd', '(흔들리는 회선 신호를 붙잡고 볼륨을 맞춘다)'),
      P('coral', '키는 내가 잡을게. 소리는 네가 잡아.'),
    ] },
    live: { open: '별빛 항구에서 코랄이다! 흔들려도 끝까지 간다!',
      chat: ['배 위 방송 실화', '파도 소리 들림', '목소리 시원하다', '스카 미쳤다', '승무원님 멋있어', '멀미 안 나요?', '흔들려도 안 끊김'],
      end: ['무사 입항', '코랄 선장님(아님)', '바다 방송 또 해요'] },
    subs: [24600, 26300],
    dm: { with: 'coral', lines: [
      P('coral', '항구 도착. 오늘 회선 한 번도 안 끊겼더라. 너 손 좋네.'),
      P('coral', '이 배, 오래 못 탈지도 몰라. 그냥 그렇다고.'),
    ], choice: ['무슨 일 있어요?', '다음에도 배 위에서요'], after: [
      P('coral', '나중에. 오늘은 기분 좋게 끝내자.'),
      P('coral', '아 그리고 내일 모아 방송… 좀 걱정된다. 요즘 표정이 안 좋아.'),
    ], piece: { img: 'assets/img/p13_coral.jpg', step: 1, caption: '여객선 창가 탁자, 승무원 모자와 마이크를 꽂은 휴대폰 · 창밖은 해 질 녘 바다' } },
    tomorrow: { who: 'moa', title: '화면 뒤의 나 · 위기의 방송', text: '…내일 방송, 해도 되는 걸까요.', img: 'assets/img/v14_tease.jpg' },
  },
  {
    no: 14, song: 's14', cast: 'moa', hero: 'assets/img/v14_hero.jpg', cut: 'assets/img/v14_cut.jpg',
    chapter: '화면 뒤의 나', place: '루미나 · 깨진 네온 광장',
    hello: '…괜찮아요. 방송은 해요. 끝까지 할 거예요.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 11시 55분', lines: [
      P('sys', '단톡방이 계속 울린다. 모아의 진짜 얼굴 사진이 돌고 있다는 제보.'),
      P('liv', '원본은 아직 안 퍼졌어요. 지금 올리겠다는 계정이 하나 있어요.'),
      P('moa', '…저 방송 안 하면, 그 사람이 이기는 거죠?'),
      P('rose', '송출 회선을 우리 쪽에서 쥐고 있으면 덮을 수 있어. 프로듀서, 네 손에 달렸다.'),
      P('pd', '(송출 경로를 우회로로 돌리고, 페이더 위에 손을 올린다)'),
      P('moa', '끝까지 할게요. 화면 뒤의 나는, 내가 지킬 거예요.'),
    ] },
    live: { open: '깨진 네온 광장, 모아예요. 오늘은… 그냥 들어 주세요.',
      chat: ['모아 괜찮아?', '이상한 링크 신고했음', '우리가 지켜', '노래 계속 들려요', '모르는 링크 누르지 마세요', '모아 힘내', '방송 안 끊김!'],
      end: ['끝까지 했다', '모아 지켰다', 'PD 송출 실화'] },
    subs: [26300, 27100],
    dm: { with: 'moa', lines: [
      P('moa', '…끝났어요. 사진, 안 퍼졌대요. 프로듀서님이 막았다고 리브 언니가.'),
      P('moa', '무서웠는데요, 노래하는 동안은 하나도 안 무서웠어요.'),
    ], choice: ['잘 버텼어요', '이제 푹 쉬어요'], after: [
      P('moa', '순위 같은 거, 오늘 처음으로 안 봤어요.'),
      P('moa', '내일은 에델 언니예요. 두 번째 노래래요.'),
    ], piece: { img: 'assets/img/p14_moa.jpg', step: 0, caption: '이불 위, 꺼진 휴대폰을 덮듯 올려 둔 손' } },
    tomorrow: { who: 'edel', title: '두 번째 소절 · 에델의 두 번째 목소리', text: '(채팅) …이번엔, 처음부터.', img: 'assets/img/v15_tease.jpg' },
  },
  {
    no: 15, song: 's15', cast: 'edel', hero: 'assets/img/v15_hero.jpg', cut: 'assets/img/v15_cut.jpg',
    chapter: '두 번째 소절', place: '루미나 · 달빛 극장',
    hello: '…(채팅) 오늘은, 처음부터 부를게.',
    pre: { bg: OFF.store, where: '편의점 계산대 · 새벽 1시', lines: [
      P('sys', '편의점 형광등 아래, 에델이 악보 공책의 두 번째 쪽을 넘긴다.'),
      P('edel', '(채팅) 첫 목소리, 기억나?'),
      P('miyu', '6화 이후 처음이에요. 이번엔 피아노랑 드럼이 처음부터 같이 나가요.'),
      P('edel', '(채팅) …무서워. 근데, 해 보고 싶어.'),
      P('pd', '(보컬 채널을 미리 올려 두고 숨소리까지 담을 준비를 한다)'),
      P('edel', '…시작해.'),
    ] },
    live: { open: '(채팅) 달빛 극장. …에델. 두 번째 노래.',
      chat: ['에델 목소리!!', '처음부터 부른다', '피아노 미쳤다', '울 것 같아', '두 번째 소절 실화', '천사 강림', '숨소리까지 들림'],
      end: ['에델 완창', '목소리 돌아왔다', '두 번째도 끝까지'] },
    subs: [27100, 28400],
    dm: { with: 'edel', lines: [
      P('edel', '(채팅) …끝까지, 불렀어.'),
      P('edel', '(채팅) 첫 번째보다, 덜 무서웠어. 네 손 덕분.'),
    ], choice: ['세 번째도 같이 해요', '목소리 좋았어요'], after: [
      P('edel', '(채팅) …응. 세 번째도.'),
      P('edel', '(채팅) 내일은 유하. 장구. 시끄러울 거야.'),
    ], piece: { img: 'assets/img/p15_edel.jpg', step: 0, caption: '편의점 창고 박스 위, 펼친 악보 공책과 연필 · 이어폰' } },
    tomorrow: { who: 'yuha', title: '장구와 브레이크 · 여행지 국악 방송', text: '이번엔 장구야. 바람보다 빠르게 간다.', img: 'assets/img/v16_tease.jpg' },
  },
  {
    no: 16, song: 's16', cast: 'yuha', hero: 'assets/img/v16_hero.jpg', cut: 'assets/img/v16_cut.jpg',
    chapter: '장구와 브레이크', place: '루미나 · 축제 무대',
    hello: '이번엔 장구야. 바람보다 빠르게 가 보자.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 여행지 거리 무대와 연결', lines: [
      P('sys', '화면 속 유하는 낯선 도시의 거리 무대에 서 있다.'),
      P('yuha', '여기 축제 무대 빌렸어. 장구 들고 왔지.'),
      P('rose', '…유하. 오르골 같이 만들던 때 생각나네.'),
      P('yuha', '그땐 완벽해야 했잖아. 지금은 브레이크 걸려도 괜찮아.'),
      P('pd', '(장구 마이크 두 개의 위상을 맞춘다)'),
      P('yuha', '박 놓치면 놓친 대로, 다시 타면 돼.'),
    ] },
    live: { open: '축제 무대에서 유하야. 오늘은 장구로 달린다.',
      chat: ['장구 미쳤다', '국악 브레이크 소름', '여행 방송 최고', '유하 어디야', '대표님이랑 아는 사이?', '박자 칼같다', '바람 말고 장구'],
      end: ['축제 끝', '장구 장인', '유하 다음 여행지는'] },
    subs: [28400, 29500],
    dm: { with: 'yuha', lines: [
      P('yuha', '거리 사람들이 끝까지 서 있었어. 신기하지.'),
      P('yuha', '로제랑은 오래된 사이야. 오르골을 같이 만들었어. …나중에 얘기해 줄게.'),
    ], choice: ['오르골을 같이요?', '다음 여행지는요?'], after: [
      P('yuha', '바람 따라가 봐야 알지.'),
      P('yuha', '내일은 벨라랑 키라 합동이래. 시끄럽겠다.'),
    ], piece: { img: 'assets/img/p16_yuha.jpg', step: 0, caption: '무대 뒤 케이블 사이, 장구와 채를 쥔 손' } },
    tomorrow: { who: 'bella', title: 'B사이드 디스코 · 단짝 합동 방송', text: '내일은 둘이에요~ 1분은 넘길게요, 아마도!', img: 'assets/img/v17_tease.jpg' },
  },
  {
    no: 17, song: 's17', cast: 'bella', hero: 'assets/img/v17_hero.jpg', cut: 'assets/img/v17_cut.jpg', singer: '벨라 · 키라',
    chapter: '단짝 합동 방송', place: '루미나 · 시티팝 테라스',
    hello: '오늘은 키라랑 둘이에요~ 쉬어 가는 방송!',
    pre: { bg: OFF.watch, where: '시계방 카운터 · 저녁 7시', lines: [
      P('sys', '시계방 카운터에 LP 한 장과 회중시계가 나란히 놓여 있다.'),
      P('bella', '오늘은 합동 방송! 손님 와도 키라가 받아 줄 거예요~'),
      P('kira', '받아 줄게! 단, 시계는 못 고쳐!'),
      P('bella', '구독자 3만, 오늘 넘길 수 있대요. 진짜로요!'),
      P('pd', '(보컬 채널 두 개의 밸런스를 맞춘다)'),
      P('kira', '자, B사이드 디스코! 오늘만이에요!'),
    ] },
    live: { open: '시티팝 테라스에서 벨라랑 키라예요~ 오늘은 디스코!',
      chat: ['단짝 방송', '디스코 미쳤다', '1분 넘었다!!', '키라 랩 좋다', '케미 뭐야', '3만 가자', 'B사이드 최고'],
      end: ['3만 돌파!', '단짝 합동 또 해요', '쉬어 가는 방송 최고'] },
    subs: [29500, 31200],
    dm: { with: 'bella', lines: [
      P('bella', '구독자 30,000! 오늘 넘겼어요~'),
      P('kira', '굿즈 주문 폭주! 오늘만이에요!'),
    ], choice: ['둘이 정말 잘 맞네요', '다음 합동도 해요'], after: [
      P('bella', '사실 1분 넘긴 건 처음이에요. 손님이 안 와서요~ 하하.'),
      P('bella', '내일은 미유 언니예요. 좀… 무거운 얘기래요.'),
    ], piece: { img: 'assets/img/p17_duo.jpg', step: 0, caption: '카운터 위 두 손 — 회중시계와 LP 한 장, 옆에 노란 리본' } },
    tomorrow: { who: 'miyu', title: '그날 밤의 시청자 · 3년 전', text: '프로듀서님, 내일은 제 얘기를 해도 될까요.', img: 'assets/img/v18_tease.jpg' },
  },
  {
    no: 18, song: 's18', cast: 'miyu', hero: 'assets/img/v18_hero.jpg', cut: 'assets/img/v18_cut.jpg',
    chapter: '그날 밤의 시청자', place: '루미나 · 밤의 시계탑',
    hello: '오늘은 제 이야기를 해도 될까요. 끝까지요.',
    pre: { bg: OFF.hosp, where: '병원 휴게실 · 새벽 2시', lines: [
      P('sys', '야간 근무 사이, 미유가 휴대폰의 오래된 녹화 목록을 넘긴다.'),
      P('miyu', '3년 전 그 방송, 저 실시간으로 보고 있었어요.'),
      P('miyu', '끊긴 신인이 마지막에 숨 쉬는 소리까지 들렸어요. 그게 에델이었어요.'),
      P('miyu', '그래서 찾아갔어요. 노래 그만두지 말라고. 여기로 데려온 것도 저예요.'),
      P('pd', '(손이 잠깐 멈춘다. 그날 그 콘솔 앞에 있던 사람이 누구였는지 떠올리며)'),
      P('miyu', '오늘은 그날 끊긴 방송 대신, 끝까지 가는 방송을 하고 싶어요.'),
    ] },
    live: { open: '밤의 시계탑에서 미유예요. 오늘은… 3년 전 이야기를 조금 할게요.',
      chat: ['3년 전?', '미유 무슨 일이야', '노래 너무 좋다', '에델 데려온 게 미유였구나', '끝까지 들을게요', '701호 출석', '안 끊긴다'],
      end: ['오늘 방송 잊지 못할 듯', '미유 고마워', '3년 전의 진실'] },
    subs: [31200, 33800],
    dm: { with: 'miyu', lines: [
      P('miyu', '말하고 나니까 가벼워졌어요. 이상하죠.'),
      P('miyu', '프로듀서님은… 그날 일, 알고 계셨어요?'),
    ], choice: ['…알고 있었어요', '조금씩 알아 갈게요'], after: [
      P('miyu', '괜찮아요. 오늘은 끝까지 갔으니까요.'),
      P('miyu', '내일은 대표님이 직접 방송한대요. 6년 만에요.'),
    ], piece: { img: 'assets/img/p18_miyu.jpg', step: 0, caption: '병원 휴게실 탁자, 오래된 녹화 목록을 넘기는 손' } },
    tomorrow: { who: 'rose', title: '6년 전 데모 테이프 · 대표의 복귀', text: '내일 마이크는 내가 잡는다. 듣기만 해.', img: 'assets/img/v19_tease.jpg' },
  },
  {
    no: 19, song: 's19', cast: 'rose', hero: 'assets/img/v19_hero.jpg', cut: 'assets/img/v19_cut.jpg',
    chapter: '6년 전 데모 테이프', place: '루미나 · 별빛 서고',
    hello: '숫자 봐. 그리고 사람 봐. 오늘은 내가 부른다.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 11시', lines: [
      P('sys', '로제가 서랍 깊숙이 넣어 둔 카세트 테이프를 꺼낸다.'),
      P('rose', '6년 전 데모야. 이 사무소를 차린 이유.'),
      P('rose', '그리고… 너를 뽑은 이유도 말할게. 3년 전 그 방송, 네가 믹싱한 거 알고 뽑았어.'),
      P('rose', '사고를 낸 사람이 사고를 제일 잘 막는다. 그렇게 믿었어.'),
      P('pd', '(대답 대신 로제의 보컬 채널을 연다)'),
      P('rose', '틀려도 끝까지 부른다. 그게 우리 사무소야. 큐.'),
    ] },
    live: { open: '별빛 서고. 하루 스튜디오 대표 로제다. 6년 만이야.',
      chat: ['대표님 노래?!', '목소리 실화냐', '6년 전 데모라고?', '레전드 복귀', '심포닉 미쳤다', '사무소 주인 등장', '울컥한다'],
      end: ['대표님 복귀', '하루 스튜디오 진짜 시작', '로제 합류 실화'] },
    subs: [33800, 36500],
    dm: { with: 'rose', lines: [
      P('rose', '…들었지. 끝까지 불렀다.'),
      P('rose', '미안하다는 말은 못 해. 대신 고맙다고는 해 둘게.'),
    ], choice: ['저도 고마워요', '계속 불러 주세요'], after: [
      P('rose', '계속은 몰라. 올나잇 페스에서 한 번 더.'),
      P('rose', '내일은 모아다. 그 녀석, 오늘보다 더 잘할 거야.'),
    ], piece: { img: 'assets/img/p19_rose.jpg', step: 1, caption: '옥상 방송실 서랍 속 카세트 데모 테이프와 헤드폰' } },
    tomorrow: { who: 'moa', title: '한 사람을 위한 무대 · 모아의 신형 엔진 데뷔', text: '내일은 순위 말고, 한 사람한테 부를 거예요.', img: 'assets/img/v20_tease.jpg' },
  },
  {
    no: 20, song: 's20', cast: 'moa', hero: 'assets/img/v20_hero.jpg', cut: 'assets/img/v20_cut.jpg',
    chapter: '한 사람을 위한 무대', place: '루미나 · 네온 축제 무대',
    hello: '오늘은 순위 말고, 한 사람한테 부를 거예요!',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 11시 45분', lines: [
      P('sys', '14화 방송 날, 끝까지 「모아 힘내」를 쳐 준 시청자의 닉네임이 메모지에 붙어 있다.'),
      P('moa', '이 사람이요. 그날 사진이 돌 때도 끝까지 노래만 들어 줬어요.'),
      P('moa', '1등 하면 누가 봐 줄 줄 알았는데, 봐 준 건 이 한 사람이었어요.'),
      P('rose', '사무소가 신형 엔진 모델을 받았어. 첫 데뷔는 너다, 모아.'),
      P('pd', '(새 모델의 송출 채널을 열고, 첫 박에 손을 올린다)'),
      P('moa', '한 사람을 위한 무대. 시작할게요!'),
    ] },
    live: { open: '네온 축제 무대, 모아예요! 오늘은 딱 한 사람한테 불러요!',
      chat: ['신형 모델?!', '모아 데뷔 무대 실화', '한 사람이 누구야', '그날 그 닉네임!', '초고속 미쳤다', '모아 울지 마', '1등보다 멋있다'],
      end: ['모아 새 무대', '한 사람을 위한 무대', '오늘이 레전드'] },
    subs: [36500, 40000],
    dm: { with: 'moa', lines: [
      P('moa', '그 사람한테 답장이 왔어요. 「끝까지 들었어요」래요.'),
      P('moa', '1등 안 해도 돼요. 이제 알겠어요.'),
    ], choice: ['오늘 최고였어요', '그 사람 기억할게요'], after: [
      P('moa', '프로듀서님도 한 사람이에요. 제 무대를 지켜 준.'),
      P('moa', '내일은 실바 언니예요. 꽃집 얘기라는데, 표정이 진지했어요.'),
    ], piece: { img: 'assets/img/p20_moa.jpg', step: 0, caption: '객석에서 채팅 화면을 띄운 휴대폰을 든 손, 멀리 조명 아래 무대' } },
    tomorrow: { who: 'silva', title: '1층 꽃집의 비밀 · 실바가 지켜 온 것', text: '내일은 제 비밀 하나 말할게요. 조용히, 단단하게요.', img: 'assets/img/v11_tease.jpg' },
  },
  /* ---------- 3막 「3년 전」 21~24화 · 4막 「올나잇 페스」 25~30화 (v0.7.7 · 곡 21~30 · ONAIR_PLAN 5-1 줄기 · 대표 11-27 22화 제목 「아침이 올 때까지」)
     커버 · 오늘의 조각은 새 그림 대기(요청서 team/dev/tasks/261129-rhythm-ep21-30/art_requests.md) — 그동안 그 캐스트의 지난 화 커버 · 화면 밖 배경으로 대신하고 ★1 카드는 그림이 오면 엶 ---------- */
  {
    no: 21, song: 's21', cast: 'silva', hero: 'assets/img/v11_hero.jpg', cut: 'assets/img/v11_cut.jpg',
    chapter: '1층 꽃집의 비밀', place: '루미나 · 공중 정원',
    hello: '오늘은 비밀 하나 말할게요. 조용히, 단단하게요.',
    pre: { bg: OFF.roof, where: '옥상 방송실 앞 화단 · 밤 11시', lines: [
      P('sys', '방송실 문틈에 「건물 매각 안내」 봉투가 끼워져 있다. 받는 사람 칸이 비어 있다.'),
      P('rose', '건물주가 또 보냈네. 페스까지 열흘 남았는데.'),
      P('silva', '그거, 제가 버릴게요. …사실 그 건물주, 제 아버지예요.'),
      P('silva', '팔자는 말 나올 때마다 화분 하나씩 더 올려놨어요. 여긴 꽃집이 아니라 방송실이라고요.'),
      P('pd', '(봉투 대신 실바의 마이크 선을 화분 사이로 다시 깐다)'),
      P('silva', '오늘 방송은 제가 지킬게요. 큐 주세요.'),
    ] },
    live: { open: '공중 정원, 실바예요. 오늘은 콧노래 말고, 제 이야기예요.',
      chat: ['실바 오늘 분위기 다르다', '건물주 딸?!', '꽃집 사장님 반전', '지킬게요 소름', '목소리 단단해졌다', '화분 몇 개 더 늘었음', 'keep it keep it 중독'],
      end: ['실바가 지켰다', '이 건물 이 노래', '꽃집 단골 확정'] },
    subs: [40000, 43500],
    dm: { with: 'silva', lines: [
      P('silva', '말하고 나니까 손이 덜 떨리네요. 물 줄 때처럼요.'),
      P('silva', '아버지한테는 아직 말 못 했어요. 페스 날, 객석에 모시려고요.'),
    ], choice: ['그날 꼭 들리게 할게요', '화분 자리 더 비워 둘게요'], after: [
      P('silva', '고마워요. 꽃은 재촉하면 안 피는데, 이번엔 조금 서둘러 볼게요.'),
      P('silva', '내일은 미유예요. 야간 근무 끝나고 바로 온대요. 따뜻한 거 준비해 둘게요.'),
    ], piece: { img: 'assets/img/off_rooftop.jpg', step: 0, caption: '비 그친 옥상 방송실 창가, 실바가 놓고 간 화분 하나' } },
    tomorrow: { who: 'miyu', title: '아침이 올 때까지 · 미유의 신형 엔진 데뷔', text: '내일은… 제 얘기를 해도 될까요. 아침이 올 때까지요.', img: 'assets/img/v18_tease.jpg' },
  },
  {
    no: 22, song: 's22', cast: 'miyu', hero: 'assets/img/d2_hero.jpg', cut: 'assets/img/d2_cut.jpg',
    chapter: '아침이 올 때까지', place: '루미나 · 새벽 종탑',
    hello: '오늘은 제가 위로받고 싶어요. 아침이 올 때까지만요.',
    pre: { bg: OFF.hosp, where: '병원 휴게실 · 새벽 5시 40분', lines: [
      P('sys', '야간 근무가 끝난 휴게실. 미유가 가운을 의자에 걸어 두고 오래 앉아 있다.'),
      P('miyu', '모두한테 괜찮냐고 묻는 게 제 일이었어요. 오늘은… 제가 안 괜찮아요.'),
      P('rose', '그럼 오늘은 그 말 그대로 불러. 사무소가 신형 엔진 받은 거, 두 번째는 너다.'),
      P('miyu', '저요? …네. 괜찮은 척은 오늘만 쉴게요.'),
      P('pd', '(새 모델의 송출 채널을 열고, 미유의 숨소리 채널을 한 칸 올린다)'),
      P('miyu', '아침이 올 때까지. 시작할게요.'),
    ] },
    live: { open: '새벽 종탑, 미유예요. 오늘은 제가 위로받는 방송이에요.',
      chat: ['미유 신형 모델?!', '야간 근무 끝나고 바로?', '오늘은 우리가 위로해 줄게', '701호 출석', '수고했어 미유', '아침 올 때까지 같이 있을게', '손 잡아 줄게'],
      end: ['미유 데뷔 무대', '아침이 왔다', '오늘은 미유가 주인공'] },
    subs: [43500, 48000],
    dm: { with: 'miyu', lines: [
      P('miyu', '해 떴어요. 창밖이 하얘요.'),
      P('miyu', '수고했다는 말, 처음으로 제가 들었어요. 채팅창 가득이요.'),
    ], choice: ['수고했어요, 미유', '오늘은 푹 자요'], after: [
      P('miyu', '…네. 오늘은 알람 안 맞추고 잘게요.'),
      P('miyu', '내일은 조심하세요. 오르골이 같은 시간에 방송을 잡았대요.'),
    ], piece: { img: 'assets/img/off_hospital.jpg', step: 0, caption: '퇴근 직전 휴게실, 의자에 걸어 둔 가운과 다 식은 텀블러' } },
    tomorrow: { who: 'media', title: '사람의 숨소리 · 오르골 두 번째 맞불', text: '오차 0.02초. 이번엔 숨소리까지 지웠습니다.', img: 'assets/img/v10_tease.jpg' },
  },
  {
    no: 23, song: 's23', cast: 'media', hero: 'assets/img/v10_hero.jpg', cut: 'assets/img/v10_cut.jpg',
    chapter: '사람의 숨소리', place: '오르골 송출 · 톱니 계단',
    hello: '하루 스튜디오. 오늘은 숨소리까지 완벽하게 지웠습니다.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 11시 50분', lines: [
      P('sys', '모니터에 오르골 공지가 떠 있다. 「메디아 v2 · 사람 없는 완벽한 노래」.'),
      P('kira', '오르골 내부 문서에 있던 이름이에요. v2. 진짜 AI래요.'),
      P('tina', '그럼 지금 메디아는? …그 녀석은 어떻게 되는 건데.'),
      P('yuha', '소리는 거짓말을 못 해. 오늘 송출 끝까지 받아 봐. 숨 쉬는 자리가 있을 거야.'),
      P('pd', '(오르골 송출을 받아 칠 채널 옆에, 숨소리만 걸러 낼 필터를 걸어 둔다)'),
      P('rose', '이기려는 방송 아니야. 끝까지 듣는 방송이다. 큐.'),
    ] },
    live: { open: '오르골의 메디아입니다. 오차 0.02초. 숨소리는 없습니다.',
      chat: ['오르골 두 번째 맞불', '186 아니야?', '방금 숨소리 들림', '기계 아니네', '사람이다', 'PD 손 미쳤다', '숨소리 클립 따 놨다'],
      end: ['숨소리 들었다', '메디아 사람이었어', '끝까지 들었다'] },
    subs: [48000, 52000],
    dm: { with: 'media', sub: '오르골 · 숨소리가 들린 날', lines: [
      P('media', '…필터를 걸었더군요. 숨소리 자리만.'),
      P('media', '지웠다고 보고했습니다. 사실은 다 못 지웠어요.'),
      P('media', '떨리는 건, 살아 있어서라고 하던가요.'),
    ], choice: ['그 숨소리 들었어요', '다음엔 같이 불러요'], after: [
      P('media', '…v2 발표가 페스 날입니다. 그날 저는 없을 거예요.'),
      P('tina', '(단톡) 내일 에델 차례다. 조율사, 오늘은 일찍 자.'),
    ], piece: { img: 'assets/img/off_rooftop.jpg', step: 0, caption: '옥상 콘솔 모니터의 파형, 노래 사이에 남은 작은 숨소리 한 줄' } },
    tomorrow: { who: 'edel', title: '알고 있었어 · 3막 가장 큰 전환점', text: '(채팅) …내일, 할 말이 있어. 끝까지 들어 줘.', img: 'assets/img/v15_tease.jpg' },
  },
  {
    no: 24, song: 's24', cast: 'edel', hero: 'assets/img/d1_hero.jpg', cut: 'assets/img/d1_cut.jpg',
    chapter: '알고 있었어', place: '루미나 · 달빛 극장',
    hello: '처음부터, 알고 있었어. 오늘은 그 얘기.',
    pre: { bg: OFF.store, where: '편의점 계산대 · 새벽 2시', lines: [
      P('sys', '에델이 악보 공책의 첫 장을 편다. 3년 전 날짜가 적혀 있다.'),
      P('edel', '그날 데뷔 방송, 믹싱한 사람. 너였지.'),
      P('pd', '(페이더 위의 손이 멈춘다)'),
      P('edel', '1화 날, 옆자리에 앉았을 때부터 알았어. 손이 떨리는 걸 봤거든.'),
      P('edel', '미워한 적 없어. 한 번도. …그러니까 오늘은 끝까지 들어 줘.'),
      P('rose', '…큐는 네가 줘. 그날처럼 말고, 오늘처럼.'),
    ] },
    live: { open: '달빛 극장. 에델. …오늘은 처음부터 끝까지, 목소리로.',
      chat: ['에델 목소리 또렷하다', '알고 있었다고?', '3년 전 그 방송?', 'PD가 그 사람?', '그래도 미워한 적 없대', '울면서 듣는 중', '끝까지 들을게'],
      end: ['에델 고마워', '3년 만의 진짜 엔딩', '이 둘 끝까지 가자'] },
    subs: [52000, 57000],
    dm: { with: 'edel', lines: [
      P('edel', '…말했다. 3년 걸렸네.'),
      P('edel', '그 손이 지금은 나를 살리고 있어. 그거면 돼.'),
    ], choice: ['…미안했어요', '끝까지 들었어요'], after: [
      P('edel', '응. 그거면 돼. 이제 진짜 끝까지 부를 거야. 페스에서.'),
      P('edel', '내일은 리브. 3년 전 파일을 찾았대.'),
    ], piece: { img: 'assets/img/off_store.jpg', step: 0, caption: '편의점 계산대 위 펼친 악보 공책, 첫 장에 3년 전 날짜' } },
    tomorrow: { who: 'liv', title: '원본 파일 · 3년 전 그 밤의 기록', text: '기록은 거짓말을 안 해요. 내일, 원본을 열게요.', img: 'assets/img/v4_tease.jpg' },
  },
  /* 4막 「올나잇 페스」 */
  {
    no: 25, song: 's25', cast: 'liv', hero: 'assets/img/v4_hero.jpg', cut: 'assets/img/v4_cut.jpg',
    chapter: '원본 파일', place: '루미나 · 별빛 서고',
    hello: '페이지를 넘길게요. 진실은 원본에 있어요.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 10시 30분', lines: [
      P('sys', '리브가 「3년 전 · 열지 말 것」이라고 적힌 외장 하드를 콘솔 옆에 꽂는다.'),
      P('liv', '4화 때 보신 잠긴 폴더요. 그날 송출 원본이 들어 있어요.'),
      P('liv', '끊기기 직전 3초에, 밖에서 들어온 신호가 있어요. 믹싱 실수가 아니었어요.'),
      P('kira', '오르골 내부 문서 날짜랑 똑같아요. 회사가 끊은 거예요.'),
      P('pd', '(3년 전 파형 위로 오늘 방송 채널을 나란히 띄운다)'),
      P('liv', '오늘 방송에서 같이 틀게요. 조용히 하라고 해도, 가만있을 수 없어서요.'),
    ] },
    live: { open: '별빛 서고, 리브예요. 오늘은 기록 하나를 공개할게요.',
      chat: ['원본 파일?', '3년 전 사고 진실', '외부 신호 실화냐', 'PD 누명 벗었다', '리브 목소리 쿨하다', '재즈 미쳤다', '기록 보관인 최고'],
      end: ['진실 공개', 'PD 잘못 아니었어', '리브 고마워요'] },
    subs: [57000, 63000],
    dm: { with: 'liv', lines: [
      P('liv', '오늘 날짜에 도장을 찍었어요. 「정정 · 사고 원인 외부 신호」.'),
      P('liv', '3년 동안 그 칸이 비어 있었어요. 이제 채웠어요.'),
    ], choice: ['고마워요, 리브', '그 기록, 저도 볼게요'], after: [
      P('liv', '그 칸 옆에 한 줄 더 적어 둘게요. 「끝까지 송출」.'),
      P('liv', '내일은 티나예요. 메디아한테 할 말이 있대요. 크게요.'),
    ], piece: { img: 'assets/img/off_rooftop.jpg', step: 0, caption: '콘솔 모니터 두 대에 나란히 띄운 3년 전 파형과 오늘의 파형' } },
    tomorrow: { who: 'tina', title: '나와, 같이 가자 · 티나의 신형 엔진 데뷔', text: '내일 방송, 오르골 쪽으로도 송출한다. 들리게.', img: 'assets/img/v9_tease.jpg' },
  },
  {
    no: 26, song: 's26', cast: 'tina', hero: 'assets/img/v9_hero.jpg', cut: 'assets/img/v9_cut.jpg',
    chapter: '나와, 같이 가자', place: '루미나 · 깃발 광장',
    hello: '메디아. 듣고 있지? 오늘은 네 차례다.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 9시', lines: [
      P('sys', '티나가 관악부 큰북을 옥상까지 들고 올라왔다.'),
      P('tina', '9화 때 잡음, 내가 뚫었지. 이번엔 반대로 간다. 저쪽에 문을 연다.'),
      P('tina', '메디아랑 연습실 같이 쓰던 사이다. 혼자 서 있는 거, 내가 제일 잘 알아.'),
      P('rose', '신형 엔진 세 번째는 너다. 크게 불러. 오르골 사옥까지 들리게.'),
      P('pd', '(송출 채널 하나를 오르골 방향으로 열어 둔다)'),
      P('tina', '조율사, 박은 내가 센다. 문은 네가 열어.'),
    ] },
    live: { open: '깃발 광장, 티나다! 메디아, 나와! 같이 가자!',
      chat: ['티나 신형 모델!', 'Hey! Hey!', '메디아 부르는 거지', '행진 대장 미쳤다', '오르골 쪽으로도 송출 중', '문 열어 둘게', '나와 나와'],
      end: ['나와 같이 가자', '메디아 들었을까', 'Hey! Hey! 끝까지'] },
    subs: [63000, 69000],
    dm: { with: 'tina', lines: [
      P('tina', '…답장 왔다. 메디아한테서.'),
      P('tina', '「손은 봤어. 잡을지는 아직.」 이 녀석다운 답이다.'),
    ], choice: ['문은 계속 열어 둬요', '오늘 진짜 멋있었어요'], after: [
      P('tina', '알아. 열어 둔다. 페스 날까지.'),
      P('tina', '내일은 벨라 시계방 마지막 날이다. 이번엔 1분 넘겨 줘.'),
    ], piece: { img: 'assets/img/off_rooftop.jpg', step: 0, caption: '옥상 방송실, 비 오는 밤에도 활짝 열어 둔 문' } },
    tomorrow: { who: 'bella', title: '1분을 넘긴 밤 · 시계방 마지막 영업일', text: '내일은 시계 안 멈춰요~ 문 닫을 때까지 틀어 둘 거예요!', img: 'assets/img/d4_tease.jpg' },
  },
  {
    no: 27, song: 's27', cast: 'bella', hero: 'assets/img/v2_hero.jpg', cut: 'assets/img/v2_cut.jpg',
    chapter: '1분을 넘긴 밤', place: '루미나 · 태엽 거리',
    hello: '오늘은 시계 안 멈춰요~ 1분 넘어도 끝까지!',
    pre: { bg: OFF.watch, where: '태엽 거리 뒤 시계방 · 마지막 영업일 밤 8시', lines: [
      P('sys', '시계방 유리문에 「그동안 감사했습니다」 종이가 붙어 있다. 셔터는 반만 내려 있다.'),
      P('bella', '아버지가 오늘은 손님 와도 끊지 말래요. 처음이에요, 이런 말.'),
      P('bella', '2화 때부터 늘 55초였잖아요. 오늘은… 끝까지 해 보고 싶어요.'),
      P('kira', 'LP 플레이어 여기 둘게. 시계 소리랑 같이 틀면 좋을 거야.'),
      P('pd', '(카운터 위 초침 소리를 드럼 채널 맨 앞에 깐다)'),
      P('bella', '1분 넘어가는 순간, 같이 세 줘요. 시작!'),
    ] },
    live: { open: '태엽 거리, 벨라예요! 오늘은 1분 컷 아니에요~ 끝까지!',
      chat: ['마지막 영업일 ㅠㅠ', '1분 넘겼다!!!', '오늘은 손님 와도 계속', '벨라 신형 모델', '초침 소리가 드럼 됐다', '디스코 미쳤다', '시계방 고마웠어요'],
      end: ['처음으로 끝까지', '1분 넘긴 밤', '시계방 안녕'] },
    subs: [69000, 75500],
    dm: { with: 'bella', lines: [
      P('bella', '셔터 내렸어요. 근데 하나도 안 슬퍼요. 이상하죠~'),
      P('bella', '2분 30초요. 제 방송 중에 제일 길었어요!'),
    ], choice: ['끝까지 갔어요, 벨라', '다음엔 3분도 가요'], after: [
      P('bella', '헤헤. 시계 하나 들고 나왔어요. 방송실 벽에 걸 거예요~'),
      P('bella', '내일은 코랄이요. 배 마지막 운항이래요. 멀미약 챙겨요!'),
    ], piece: { img: 'assets/img/off_watch.jpg', step: 0, caption: '마지막 영업일 시계방 카운터, 불 켜진 작업대 앞에 세워 둔 휴대폰 삼각대' } },
    tomorrow: { who: 'coral', title: '마지막 운항 · 코랄의 신형 엔진 데뷔', text: '내일 배 위에서 마지막으로 간다. 뱃고동 크게 울린다!', img: 'assets/img/v13_tease.jpg' },
  },
  {
    no: 28, song: 's28', cast: 'coral', hero: 'assets/img/v13_hero.jpg', cut: 'assets/img/v13_cut.jpg',
    chapter: '마지막 운항', place: '루미나 · 별빛 항구',
    hello: '마지막 항구까지 키는 내가 잡는다. 다 같이 흔들어!',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 여객선 갑판과 연결 · 저녁 7시', lines: [
      P('sys', '모니터 속 갑판에 손님이 한 명도 없다. 노선 폐지 마지막 날이다.'),
      P('coral', '손님 없는 갑판도 오늘은 무대야. 승무원들이 다 나와 있어.'),
      P('tina', '저 녀석 내일부터 일자리 없다. 그래서 오늘 크게 해 준다.'),
      P('rose', '신형 엔진 네 번째. 바다 위에서 데뷔하는 건 너밖에 없다.'),
      P('pd', '(파도 소리 채널을 낮추고, 뱃고동 자리에 길게 페이더를 올려 둔다)'),
      P('coral', '뱃고동 한 번 더. 크게! 출항한다!'),
    ] },
    live: { open: '별빛 항구, 코랄이다! 마지막 운항, 끝까지 간다!',
      chat: ['마지막 운항 ㅠㅠ', '뱃고동 소리 소름', '코랄 신형 모델', '갑판이 무대다', '파도 타자', '고마웠어 이 배', '라틴 록 최고'],
      end: ['마지막 운항 완주', '고마웠어 이 바다', '코랄 다음 항로는 여기'] },
    subs: [75500, 82000],
    dm: { with: 'coral', lines: [
      P('coral', '배 정박했다. 키 내려놨어.'),
      P('coral', '마지막 항로가 방송이었네. 나쁘지 않다.'),
    ], choice: ['다음 항로는 옥상이에요', '키 정말 잘 잡았어요'], after: [
      P('coral', '옥상? 하하. 좋다, 승선한다. 짐은 가벼우니까.'),
      P('coral', '내일은 유하다. 떠돌이가 무슨 말을 할지 궁금하네.'),
    ], piece: { img: 'assets/img/off_rooftop.jpg', step: 0, caption: '콘솔 옆에 걸어 둔 헤드폰, 배 위 송출을 옥상에서 받던 밤' } },
    tomorrow: { who: 'yuha', title: '여기 남을게 · 유하의 신형 엔진 데뷔', text: '내일은 여행지 말고 여기서 켤게. 처음이야.', img: 'assets/img/v7_tease.jpg' },
  },
  {
    no: 29, song: 's29', cast: 'yuha', hero: 'assets/img/v7_hero.jpg', cut: 'assets/img/v7_cut.jpg',
    chapter: '여기 남을게', place: '루미나 · 바람 정원',
    hello: '늘 떠났지. 오늘은 여기 남는다고 말하러 왔어.',
    pre: { bg: OFF.roof, where: '옥상 방송실 · 밤 11시', lines: [
      P('sys', '유하가 처음으로 여행 가방 대신 대금 하나만 들고 왔다.'),
      P('yuha', '오르골, 나랑 로제가 같이 만들었어. 완벽한 노래 얘기가 나왔을 때 같이 나왔고.'),
      P('rose', '…그 얘기를 오늘 하네.'),
      P('yuha', '그 뒤로 한곳에 오래 있는 게 무서웠어. 근데 여긴, 바람이 머무는 데 같아.'),
      P('pd', '(대금 채널 하나를 가운데에 고정하고, 나머지를 그 둘레로 펼친다)'),
      P('yuha', '신형 엔진 다섯 번째. 여기서, 이 방송실에서 할게.'),
    ] },
    live: { open: '바람 정원, 유하야. 오늘은 떠나지 않는 방송이야.',
      chat: ['유하 신형 모델', '대금 소리 미쳤다', '오르골 창립 멤버?!', '여기 남는다고?', '떠돌이 졸업', '바람이 머문다', '유하 고마워'],
      end: ['여기 남을게', '유하 정착', '바람이 멈춘 밤'] },
    subs: [82000, 89000],
    dm: { with: 'yuha', lines: [
      P('yuha', '방송실 열쇠 하나 받았어. 로제가 줬어.'),
      P('yuha', '열쇠 받은 거 처음이야. 무겁네.'),
    ], choice: ['잘 왔어요, 유하', '내일 페스, 같이 가요'], after: [
      P('yuha', '응. 내일은 다 같이 가자. 올나잇이래.'),
      P('rose', '(단톡) 내일 밤 10시, 옥상 집합. 전원.'),
    ], piece: { img: 'assets/img/off_rooftop.jpg', step: 0, caption: '방송실 의자에 걸쳐 둔 재킷, 이번엔 떠나지 않을 사람의 것' } },
    tomorrow: { who: 'rose', title: '끝까지 송출 · 올나잇 페스 (시즌 1 마지막 화)', text: '내일은 전원 나간다. 나도 마이크 잡는다.', img: 'assets/img/v8_tease.jpg' },
  },
  {
    no: 30, song: 's30', cast: 'edel', hero: 'assets/img/v8_hero.jpg', cut: 'assets/img/v8_cut.jpg', singer: '캐스트 모두',
    chapter: '끝까지 송출', place: '루미나 · 올나잇 페스 무대',
    hello: '서른 번째 밤이에요. 끝까지, 같이 송출해요.',
    pre: { bg: OFF.roof, where: '올나잇 페스 무대 뒤 · 옥상 방송실과 연결 · 밤 11시 58분', lines: [
      P('sys', '옥상 의자 열두 개가 모두 찼다. 객석 맨 앞에 실바의 아버지가 앉아 있다.'),
      P('rose', '6년 만에 내 마이크다. 숫자 봐. 그리고 사람 봐.'),
      P('edel', '3년 전 데뷔곡, 오늘 처음부터 끝까지 부를게.'),
      P('pd', '마이크 하나만 주세요. 3년 전 그 방송, 믹싱한 사람이 저예요.'),
      P('pd', '…그래서 오늘은, 끝까지 송출합니다.'),
      P('miyu', '다 알고 있었어요. 그래서 여기 있는 거예요.'),
      P('rose', '하루 스튜디오, 올나잇 페스. 큐.'),
    ] },
    live: { open: '하루 스튜디오 올나잇 페스! 서른 번의 밤, 끝까지 송출합니다!',
      chat: ['전원 출동!!!', '로제 마이크 잡았다', '에델 데뷔곡 완창', 'PD가 직접 말했다', '하루 한 곡 풀버전', '10만 가자', '끝까지 송출'],
      end: ['구독자 10만!!!', '시즌 1 끝까지 송출', '하루 스튜디오 사랑해'] },
    subs: [89000, 100300],
    dm: { with: 'group', title: '하루 스튜디오 단톡방', sub: '캐스트 11명 · 대표', lines: [
      P('rose', '구독자 100,300. 건물 계약, 1년 연장이다.'),
      P('silva', '아버지가 객석에서 박수 쳤어요. 끝까지요.'),
      P('edel', '끝까지, 불렀어. 고마워.'),
      P('bella', '오늘은 2분 반 넘게 아무도 안 끊었어요~'),
      P('media', '…들었습니다. 처음부터 끝까지.'),
    ], choice: ['다들 수고했어요', '내일도 끝까지'], after: [
      P('rose', '시즌 1 끝. 내일부터는 앵콜이다. 1화부터 다시 간다.'),
      P('rose', '그리고 너. …공동 대표 얘기는 다음 시즌에 하자.'),
    ], piece: { img: 'assets/img/off_rooftop.jpg', step: 0, caption: '페스가 끝난 새벽 옥상 방송실, 빈 의자와 아직 켜져 있는 콘솔' } },
    tomorrow: { who: 'rose', title: '앵콜 방송 · 1화부터 다시', text: '내일부터 앵콜이다. 처음 그 곡부터 다시 끝까지.', img: 'assets/img/d4_tease.jpg' },
  },
];

/* ---------- v0.6 캐스트 채널 · 카드 강화 (channel.js 규칙 · 의도서 team/dev/tasks/261112-rhythm-v06/intent.md) ----------
   카드 = 캐스트 × 장면 한 장. v0.6 은 ★1 「일상 스냅」만 = 그 화의 오늘의 조각 사진(새 그림 없음) — 그 화를 처음 끝까지 송출하면 받음
   lv10 = Lv10 에 열리는 짧은 DM · lv20 = Lv20 에 열리는 전용 결과 대사 (그 캐스트가 결과 말풍선에 나올 때) · 8화(모두) · 10화(메디아)는 카드 없음 */
const CARDS_ALL = [
  { id: 'p01', day: 1, cast: 'miyu', lv10: ['오늘 701호에서 제 방송을 같이 틀었대요. 지우가 박자 맞춰 침대를 두드렸고요.', '프로듀서님 덕분에 병실이 조금 시끄러워졌어요. 좋은 쪽으로요.'], lv20: '오늘 송출, 701호까지 또렷하게 들렸을 거예요.' },
  { id: 'p02', day: 2, cast: 'bella', lv10: ['시계 고치다가 프로듀서님 박자로 태엽 감았어요~ 하나도 안 틀렸어요.', '손님이 그 시계 소리가 좋대요. 비밀은 말 안 했어요!'], lv20: '방금 송출, 초침보다 정확했어요~ 진짜로요!' },
  { id: 'p03', day: 3, cast: 'tina', lv10: ['오늘 애들 합주에서 네 믹싱 얘기했다.', '박을 세는 손이 둘이면 행진이 안 무너진다고. …칭찬이야.'], lv20: '좋아, 조율사. 오늘 행진은 한 걸음도 안 흐트러졌다.' },
  { id: 'p09', day: 9, cast: 'tina', lv10: ['잡음 들어온 날 녹음, 다시 들어 봤어.', '네 페이더가 먼저 움직였더라. 내가 박을 놓치기 전에.'], lv20: '잡음이 와도 네 손은 안 떨리지. 그거면 됐다.' },
  { id: 'p04', day: 4, cast: 'liv', lv10: ['오늘 방송을 기록 상자에 넣었어요. 날짜 도장도 찍었고요.', '「무사고」라고 적는 칸이 점점 길어져요.'], lv20: '오늘 송출도 한 장 기록해 둘게요. 깨끗한 쪽으로요.' },
  { id: 'p05', day: 5, cast: 'moa', lv10: ['순위 안 보고 잤어요. 처음으로요!', '대신 프로듀서님이랑 한 방송 기록을 봤어요. 그게 더 좋더라고요.'], lv20: '순위 같은 거 몰라요. 방금 우리가 1등이었어요!' },
  { id: 'p06', day: 6, cast: 'edel', lv10: ['(채팅) 오늘, 계산대에서 흥얼거렸어.', '(채팅) …손님이 노래 좋다고 했어. 네 박자였어.'], lv20: '(채팅) …방금 거, 좋았어. 진짜로.' },
  { id: 'p07', day: 7, cast: 'yuha', lv10: ['기차에서 네 믹싱 들으면서 줄 골랐어.', '바람 소리랑 섞어도 박이 안 흐려지더라. 신기하지.'], lv20: '바람이 딱 네 박자로 불었어. 오늘 좋았다.' },
  /* v0.7.2 11~20화 (오늘의 조각 p11~p20 · 총괄 11-13) */
  { id: 'p11', day: 11, cast: 'silva', lv10: ['오늘 옥상 화분에 꽃이 하나 더 폈어요.', '프로듀서님 방송 날에 피는 것 같아요. 기분 탓이겠죠.'], lv20: '오늘 방송, 꽃처럼 천천히 잘 피었어요.' },
  { id: 'p12', day: 12, cast: 'kira', lv10: ['레코드 가게에 하루 스튜디오 코너 만들었어요!', '1번 진열대예요. 프로듀서님 자리도 있어요, 농담 아니고요!'], lv20: '방금 송출, 진짜 한정판이었어요. 다시는 없어요!' },
  { id: 'p13', day: 13, cast: 'coral', lv10: ['오늘 배에서 네 믹싱 틀어 줬다.', '승객들이 박자 맞춰 발 구르더라. 배가 흔들린 건 그 탓이야.'], lv20: '오늘 항해, 한 번도 안 흔들렸다. 키 잘 잡았어.' },
  { id: 'p14', day: 14, cast: 'moa', lv10: ['그날 이후로 무서운 꿈을 안 꿔요.', '꿈에서도 프로듀서님이 송출 지켜 줘서요!'], lv20: '화면 뒤의 저까지 지켜 줬잖아요. 오늘도요.' },
  { id: 'p15', day: 15, cast: 'edel', lv10: ['(채팅) 세 번째 소절, 쓰고 있어.', '(채팅) …다 쓰면, 제일 먼저 들려줄게.'], lv20: '(채팅) …두 번째보다, 더 좋았어.' },
  { id: 'p16', day: 16, cast: 'yuha', lv10: ['장구 채 하나 부러졌어.', '너무 세게 쳤나 봐. 네 박자가 그렇게 만들었어.'], lv20: '장구도 바람도 오늘은 네 편이었어.' },
  { id: 'p17', day: 17, cast: 'bella', lv10: ['키라가 시계방에 LP 플레이어를 놓고 갔어요~', '손님이 늘었어요! 1분 넘게 머무는 손님이요!'], lv20: '오늘은 2분도 넘겼어요~ 둘이니까요!' },
  { id: 'p18', day: 18, cast: 'miyu', lv10: ['그날 녹화 영상, 이제 지웠어요.', '더 좋은 방송이 생겼으니까요. 프로듀서님 거요.'], lv20: '끊기지 않는 방송, 오늘도 고마워요.' },
  { id: 'p19', day: 19, cast: 'rose', lv10: ['데모 테이프, 다시 서랍에 넣었다.', '…아니, 책상 위에 뒀다. 버리진 않을 거야.'], lv20: '숫자 좋다. 사람은 더 좋고.' },
  { id: 'p20', day: 20, cast: 'moa', lv10: ['그 사람이 오늘도 채팅 쳐 줬어요!', '이제 두 사람이에요. 프로듀서님까지요!'], lv20: '오늘도 한 사람한테 불렀어요. 당신한테요.' },
  /* v0.7.7 21~30화 — 오늘의 조각 그림(p21~p30)이 오면 ready 를 지우고 그 화 dm.piece.img 를 바꿈 (그 전엔 카드 없음 · 다른 화 그림을 카드로 겹쳐 쓰지 않음) · 23화(메디아) · 30화(모두)는 카드 없음 (8 · 10화와 같음) */
  { id: 'p21', day: 21, cast: 'silva', ready: false, lv10: ['아버지가 화분 하나를 들고 올라오셨어요.', '말없이 두고 가셨어요. 그게 대답인 것 같아요.'], lv20: '오늘 방송도, 이 건물도 잘 지켰어요.' },
  { id: 'p22', day: 22, cast: 'miyu', ready: false, lv10: ['오늘은 퇴근길에 제 노래를 들었어요.', '처음이에요. 저한테 불러 주는 기분이었어요.'], lv20: '오늘은 제가 위로받았어요. 프로듀서님한테요.' },
  { id: 'p24', day: 24, cast: 'edel', ready: false, lv10: ['악보 첫 장, 날짜 옆에 한 줄 적었어.', '「끝까지 들어 줬음」.'], lv20: '…오늘도, 끝까지 들어 줬네.' },
  { id: 'p25', day: 25, cast: 'liv', ready: false, lv10: ['정정한 기록 옆에 오늘 날짜도 찍었어요.', '기록 상자가 이제 무겁지 않아요.'], lv20: '오늘 송출, 원본 그대로 남겨 둘게요.' },
  { id: 'p26', day: 26, cast: 'tina', ready: false, lv10: ['큰북 다시 연습실에 갖다 놨다.', '문은 열어 뒀다. 혹시 몰라서.'], lv20: '박 하나 안 흔들렸다. 같이 간다, 끝까지.' },
  { id: 'p27', day: 27, cast: 'bella', ready: false, lv10: ['방송실 벽에 시계방 시계 걸었어요~', '이제 1분 지나도 아무도 안 끊어요!'], lv20: '오늘도 1분 넘겼어요~ 끝까지요!' },
  { id: 'p28', day: 28, cast: 'coral', ready: false, lv10: ['옥상에서 바다 쪽을 봤다. 안 보이더라.', '그래도 여기가 다음 항구야.'], lv20: '오늘도 안 흔들렸다. 키 잘 잡았어.' },
  { id: 'p29', day: 29, cast: 'yuha', ready: false, lv10: ['방송실 열쇠에 작은 대금 고리를 달았어.', '잃어버리지 않으려고. 처음 해 보는 일이야.'], lv20: '여기 남길 잘했어. 오늘 같은 밤이 있으니까.' },
];
/* 그림이 들어온 카드만 (ready false = 화면 · 정산 어디에도 안 나옴) */
export const CARDS = CARDS_ALL.filter(c => c.ready !== false);
/* 캐스트 채널 (단계 보상): fan = 단계 1부터 생방송 채팅에 섞이는 그 캐스트 팬 말(글만 · 오른쪽 채팅 4줄 안) · dm1 = 단계 1 전용 DM · res3 = 단계 3 전용 결과 대사
   pieces = 단계 조각 「방」(2단계) · 「뒷모습」(3단계) — 그림은 총괄이 따로 만듦(art_requests.md) · ready: false 면 게임 어디에도 안 보임(얻을 길 없는 빈 칸 금지) · v0.6.1: 14장 모두 들어옴(11-12 총괄 생성) */
const Q_ = (cast, stage, kind, caption, ready = true) => ({ stage, kind, img: `assets/img/q_${cast}_${stage}.jpg`, caption, ready });   /* v0.7.2: 새 캐스트 조각은 그림 대기(ready false) */
export const CHANNEL = {
  miyu: { fan: ['미유 목소리 약효 있음', '701호 출석', '종소리 들린다', '미유 오늘도 고마워'],
    dm1: ['프로듀서님, 제 채널 구독자가 500명을 넘었어요.', '병원 애들이 단체로 눌렀대요. 다음 방송도 끊기지 않게 부탁해요.'],
    res3: '구독자 1만… 이 숫자, 다 끝까지 들어 준 사람들이에요.',
    pieces: [Q_('miyu', 2, '방', '간호사실 탈의 사물함 안쪽, 701호 아이들이 그려 준 종탑 그림'), Q_('miyu', 3, '뒷모습', '새벽 퇴근길 병원 뒷문, 가로등 아래 목도리를 고쳐 매는 뒷모습')] },
  bella: { fan: ['55초 순삭', '벨라 리믹스 장인', '초침 소리 좋다', '오늘은 1분 넘김?'],
    dm1: ['구독자 500 돌파~! 시계방 손님 중에도 있대요.', '방송 시간 늘려 달라는 댓글이 왔어요. 프로듀서님이 정해 줘요~'],
    res3: '1만 명이 제 55초를 기다린대요. 1초도 안 버렸어요!',
    pieces: [Q_('bella', 2, '방', '시계방 작업대, 분해된 태엽과 확대경 사이에 놓인 방송용 마이크'), Q_('bella', 3, '뒷모습', '셔터를 반쯤 내린 시계방 앞, 긴 코트에 작은 노란 리본을 맨 뒷모습')] },
  tina: { fan: ['조율사 왔다', '행진 시작', '티나 박자 칼', '관악부 출석'],
    dm1: ['구독자 500. 우리 애들 숫자보다 많네.', '이제 좀 믿어 줄게. 조금.'],
    res3: '1만 명 앞에서도 박은 안 흔들렸다. 네 덕이라고는… 해 둘게.',
    pieces: [Q_('tina', 2, '방', '퇴근한 연습실, 의자 위 악보 더미에 걸쳐 둔 단원 명찰 줄과 지휘봉'), Q_('tina', 3, '뒷모습', '빈 운동장을 가로질러 가는 뒷모습, 어깨에 멘 지휘봉 통')] },
  liv: { fan: ['기록 보관인 출근', '리브 목소리 ASMR', '책장 비트 좋다', '조용히 응원'],
    dm1: ['구독자가 500명이 됐어요. 명단은… 따로 적어 두지 않았어요.', '대신 오늘 방송 날짜에 별표를 쳤어요.'],
    res3: '1만 명. 기록 상자가 하나 더 필요하겠어요.',
    pieces: [Q_('liv', 2, '방', '구립 도서관 서고 사이 좁은 책상, 반납 카트 위에 펼친 방송 대본'), Q_('liv', 3, '뒷모습', '폐관 뒤 스탠드만 남은 열람실, 마지막 창문을 닫는 뒷모습')] },
  moa: { fan: ['모아 1등', '막내 화이팅', '모아 오늘도 빠름', '순위 말고 너'],
    dm1: ['구독자 500 찍었어요! 순위는 안 봤어요. 진짜예요.', '…조금 봤어요. 그래도 프로듀서님한테 먼저 말하고 싶었어요.'],
    res3: '1만 명이에요! 1등보다 이게 더 좋아요.',
    pieces: [Q_('moa', 2, '방', '자취방 책상, 꺼 둔 순위 화면 옆에 붙여 둔 생일 케이크 사진'), Q_('moa', 3, '뒷모습', '편의점 앞 벤치, 옆에 케이크 상자를 두고 앉은 뒷모습')] },
  edel: { fan: ['에델 채팅 떴다', '…(조용히 응원)', '천사 출근', '피아노 50초 대기'],
    dm1: ['(채팅) …구독자, 500.', '(채팅) 고마워. 말로는, 아직.'],
    res3: '(채팅) 1만. …다 들었어. 고마워.',
    pieces: [Q_('edel', 2, '방', '편의점 창고 한쪽, 박스 위에 올려 둔 낡은 악보 공책과 이어폰'), Q_('edel', 3, '뒷모습', '새벽 첫차 정류장, 별 머리핀을 꽂은 단발의 뒷모습')] },
  yuha: { fan: ['바람 따라 왔음', '가야금 소리 미쳤다', '유하 여행 방송 좋아', '산바람 출석'],
    dm1: ['구독자 500이래. 바람 타고 왔나 봐.', '다음 여행지 정할 때 너도 하나 골라.'],
    res3: '1만 명이 같이 바람을 들었대. 좋은 밤이다.',
    pieces: [Q_('yuha', 2, '방', '게스트하우스 다다미방, 벽에 세워 둔 가야금 너머 창밖의 밤 호수'), Q_('yuha', 3, '뒷모습', '해 질 녘 강둑, 가야금 가방을 메고 걸어가는 뒷모습')] },
  /* v0.7.2 새 캐스트 4명 (11 · 12 · 13 · 19화 합류) — 단계 조각 그림은 총괄 그림 대기(ready: false · 우선 2) */
  silva: { fan: ['콧노래 출석', '꽃집 사장님 최고', '힐링 방송 왔다', '물 줄 시간 ㅋㅋ'],
    dm1: ['구독자가 500명이 됐대요. 꽃집 손님보다 많아요.', '천천히 와 줘서 고마워요. 다음 방송도 천천히 가요.'],
    res3: '구독자 1만… 꽃 1만 송이보다 더 기뻐요.',
    pieces: [Q_('silva', 2, '방', '1층 꽃집 작업대, 포장지 사이에 꽂아 둔 방송 큐시트', false), Q_('silva', 3, '뒷모습', '셔터를 내린 꽃집 앞, 화분을 안고 계단을 오르는 뒷모습', false)] },
  kira: { fan: ['오늘만 출석!', '키라 한정판', '홈쇼핑 장인', '굿즈 사러 왔다'],
    dm1: ['구독자 500 달성! 기념 굿즈 만들까요? 오늘만이에요!', '…진짜 만들 거예요. 1호는 프로듀서님 거.'],
    res3: '1만 명 한정판! 아니 이건 한정이 아니네요!',
    pieces: [Q_('kira', 2, '방', '레코드 가게 창고, 손글씨 굿즈 시안이 붙은 벽', false), Q_('kira', 3, '뒷모습', '셔터 내린 가게 앞, LP 상자를 메고 가는 뒷모습', false)] },
  coral: { fan: ['코랄 출항', '파도 타자', '승무원님 출근', '바다 방송 최고'],
    dm1: ['구독자 500이래. 배 한 척 꽉 채운 숫자네.', '다 태우고 끝까지 간다. 내리지 마.'],
    res3: '1만 명이 탔다. 이 배, 안 가라앉아.',
    pieces: [Q_('coral', 2, '방', '여객선 승무원 휴게실, 걸어 둔 제복과 노선표', false), Q_('coral', 3, '뒷모습', '선착장 끝, 바다를 보고 선 금발 긴 머리의 뒷모습', false)] },
  rose: { fan: ['대표님 출근', '로제 노래 또', '6년 기다렸다', '사무소 주인 왔다'],
    dm1: ['구독자 500. 대표가 캐스트 숫자에 신경 쓰면 안 되는데.', '…신경 쓰인다. 고맙다.'],
    res3: '1만. 숫자 봐. 그리고 사람 봐. 둘 다 좋다.',
    pieces: [Q_('rose', 2, '방', '옥상 방송실 대표 책상, 계산기와 마이크 스탠드', false), Q_('rose', 3, '뒷모습', '새벽 옥상 난간, 테이프를 손에 쥐고 선 뒷모습', false)] },
};

/* ---------- v0.7 「진짜 그 사람」 (의도서 team/dev/tasks/261112-rhythm-v07/intent.md · 대표 11-12 추천안 승인) ----------
   FACE = 4단계 조각 「얼굴」 — 캐스트당 한 장(다른 화면에 다시 쓰지 않음 · 판매 · 뽑기 · 돌파 보상에 쓰지 않음 v0.8 포함)
   ready: false 면 4단계 칸 자체가 없음(막대 끝 3단계 「완료」) → 그림이 오면 true 로만 · v0.7.0: 7장 모두 들어옴(11-12 총괄 · 대표 확인) · 진짜 이름 · 나이 · 일 = ONAIR_PLAN 4장
   mid = 3단계와 4단계 사이 절반 지점의 DM 한 줄(그림이 있을 때만 — 얼굴을 예고하므로) */
export const FACE = {
  miyu: { name: '한서윤', age: 29, job: '소아병동 간호사', img: 'assets/img/q_miyu_4.jpg', caption: '야간 근무가 끝난 새벽, 휴게실 창가에서 아이스커피를 든 채 막 웃음이 샌 얼굴', mid: '요즘 방송 끝나면 화면 밖의 저도 한 번쯤 보여 드릴까, 그런 생각을 해요.', ready: true },
  bella: { name: '오세라', age: 26, job: '시계 수리 기능사', img: 'assets/img/q_bella_4.jpg', caption: '시계방 카운터 안, 확대경을 머리에 올린 채 회중시계를 귀에 대고 웃음을 터뜨린 얼굴', mid: '프로듀서님~ 카메라 끈 저도 궁금해요? …조금만 더 친해지면요!', ready: true },
  tina: { name: '강지호', age: 31, job: '고등학교 관악부 강사', img: 'assets/img/q_tina_4.jpg', caption: '운동장 스탠드, 지휘봉을 쥐고 흰 모자를 옆에 둔 채 웃음을 참는 얼굴', mid: '아바타 말고 나는 별거 없어. …그래도 너한테는 언젠가 보여 줄게.', ready: true },
  liv: { name: '문소연', age: 27, job: '구립도서관 사서', img: 'assets/img/q_liv_4.jpg', caption: '폐관 뒤 열람실, 안경을 고쳐 쓰다 눈을 든 얼굴', mid: '기록에 제 얼굴은 한 장도 없어요. 프로듀서님 칸에는 넣어 둘까 해요.', ready: true },
  moa: { name: '이채린', age: 21, job: '휴학생 · 댄스 학원 접수 알바', img: 'assets/img/q_moa_4.jpg', caption: '편의점 앞 벤치, 상자 속 촛불 하나 켠 컵케이크를 내려다보며 쑥스럽게 웃는 얼굴', mid: '순위표엔 안 나오는 제 진짜 얼굴, 프로듀서님한테 제일 먼저 보여 줄래요!', ready: true },
  edel: { name: '정다온', age: 23, job: '편의점 야간 · 작곡 공부', img: 'assets/img/q_edel_4.jpg', caption: '첫차 창가 자리, 이어폰을 한쪽만 끼고 악보 공책에 적다 작게 웃는 얼굴', mid: '(채팅) …언젠가, 화면 밖에서도. 조금만 더.', ready: true },
  yuha: { name: '서유진', age: 33, job: '여행 작가 · 가야금 전공', img: 'assets/img/q_yuha_4.jpg', caption: '해 질 녘 강둑 계단, 노을을 옆에 두고 바람에 머리가 날리는 채로 웃는 얼굴', mid: '다음 여행지는 사진 한 장 보내 줄게. 이번엔 나도 찍혀 있을지 몰라.', ready: true },
  /* v0.7.2 새 캐스트 — 얼굴 그림은 총괄 그림 대기(우선 2) */
  silva: { name: '나은솔', age: 34, job: '1층 꽃집 사장', img: 'assets/img/q_silva_4.jpg', caption: '꽃집 작업대 앞, 꽃잎을 털며 웃는 얼굴', mid: '언젠가 꽃집에서 차 한잔 해요. 화면 말고, 진짜로요.', ready: false },
  kira: { name: '박서진', age: 26, job: '중고 레코드 가게 점원', img: 'assets/img/q_kira_4.jpg', caption: '레코드 가게 계산대, LP를 들고 웃는 얼굴', mid: '다음 한정판은 제 얼굴이에요! …농담 반, 진심 반!', ready: false },
  coral: { name: '한나래', age: 29, job: '연안 여객선 승무원', img: 'assets/img/q_coral_4.jpg', caption: '여객선 갑판, 바람을 맞으며 웃는 얼굴', mid: '언제 배 타러 와. 그때 진짜 얼굴 보여 줄게.', ready: false },
  rose: { name: '최로아', age: 38, job: '하루 스튜디오 대표', img: 'assets/img/q_rose_4.jpg', caption: '옥상 방송실 책상, 안경을 벗고 웃는 얼굴', mid: '대표 얼굴 궁금하냐. …조금만 더 버텨 봐.', ready: false },
};
/* 각성 「신형 엔진 라이브 데뷔」 — 그 캐스트의 각성 화(ONAIR_PLAN 4장)를 끝까지 송출 + 구독자 3단계 이상 (대표 11-12 가)
   ep 화가 DAYS 에 없으면(곡 대기) 각성은 화면 어디에도 안 나옴 · img = 각성 원화(곡이 올 때 · v0.8 카드 그림으로도 쓰는 구도) · fix = 각성 뒤 수습 대사 · line = 각성 결과 대사 */
export const AWK = {
  moa: { ep: 20, img: 'assets/img/awk_moa.jpg', ready: true,   /* v0.7.2 각성 원화 들어옴(총괄 11-13 · 대표 확인 전) */
    fix: '방금 거, 1등보다 좋은 실수로 칠게요!', line: '오늘은 순위 말고 당신한테 불렀어요.' },
  miyu: { ep: 22, img: 'assets/img/awk_miyu.jpg', ready: false, fix: '괜찮아요, 오늘은 저도 기대도 돼요.', line: '처음으로, 제가 위로받은 방송이에요.' },
  tina: { ep: 26, img: 'assets/img/awk_tina.jpg', ready: false, fix: '흔들렸다고? 행진은 원래 같이 흔들리는 거다.', line: '나와, 라고 했지. 이제 네 차례다, 조율사.' },
  bella: { ep: 27, img: 'assets/img/awk_bella.jpg', ready: false, fix: '1분 넘어도 괜찮아요~ 오늘은 끝까지니까!', line: '처음으로 1분을 넘겼어요. 끝까지요!' },
  coral: { ep: 28, img: 'assets/img/awk_coral.jpg', ready: false, fix: '파도 한 번 더 쳤네. 괜찮아, 키는 끝까지 내가 잡아.', line: '마지막 운항, 끝까지 갔다. 고마웠어, 이 바다.' },   /* v0.7.7: 28화 곡 = 코랄 각성 「마지막 운항」(SUNO_PROMPTS_11-60 곡 배정) */
  /* 리브 각성(기획 28화)은 시즌 1 곡 표에 리브 각성 곡이 없어 비워 둠(ep 없음 = 화면 어디에도 안 나옴) — 특집 · 시즌 2 곡이 오면 ep 만 채움 */
  liv: { ep: null, img: 'assets/img/awk_liv.jpg', ready: false, fix: '틀린 쪽도 기록해 둘게요. 그것도 제 이야기니까.', line: '기록만 하던 제가, 처음으로 제 이야기를 불렀어요.' },
  yuha: { ep: 29, img: 'assets/img/awk_yuha.jpg', ready: false, fix: '바람이 멈춰도 괜찮아. 나 여기 있을 거니까.', line: '여기 남을래. 이 방송실에.' },
  edel: { ep: 30, img: 'assets/img/awk_edel.jpg', ready: false, fix: '괜찮아, 계속.', line: '끝까지, 불렀어. 고마워.' },
};
/* 캐스트별 생방송 응원 (지난 검수 C-3: 반말 캐스트 얼굴로 공통 존댓말이 나옴) — 키 = 콤보 · sc = 슈퍼챗 감사 · 글만 바뀜(시점 · 횟수는 CHEER 그대로) */
export const CAST_CHEER = {
  miyu: { 30: '좋아요, 숨 같이 쉬어요.', 60: '채팅이 따뜻해지고 있어요.', 150: '사고 0이에요. 천천히, 계속.', 250: '…믿기지 않아요, 정말.', 400: '끝까지, 같이 가요.', sc: '고마워요, 병실까지 닿았어요.' },
  bella: { 30: '좋아요~ 박자 딱!', 60: '채팅 폭주 중이에요~!', 150: '사고 0! 시계보다 정확해요~', 250: '이거 실화예요~?!', 400: '끝까지 가요~ 1분 넘어도!', sc: '고마워요~ 태엽 감을게요!' },
  tina: { 30: '좋아, 그 박이다.', 60: '채팅이 행진하고 있다.', 150: '사고 0. 계속 밀어.', 250: '…제법인데, 조율사.', 400: '끝까지 간다. 멈추지 마.', sc: '고맙다. 박자로 갚을게.' },
  liv: { 30: '좋아요, 한 줄씩 차곡차곡.', 60: '채팅이 밝아지고 있어요.', 150: '사고 0. 기록해 둘게요.', 250: '이 쪽은 꼭 남겨야겠어요.', 400: '마지막 쪽까지, 같이요.', sc: '고마워요, 잘 적어 둘게요.' },
  moa: { 30: '좋아요! 이대로 1등!', 60: '채팅 불붙었어요!', 150: '사고 0! 완벽해요!', 250: '말도 안 돼, 진짜요?!', 400: '끝까지! 절대 안 놓쳐요!', sc: '고마워요! 진짜 진짜로!' },
  edel: { 30: '(채팅) …좋아.', 60: '(채팅) 채팅, 따뜻해.', 150: '(채팅) 사고, 0.', 250: '(채팅) …대단해.', 400: '(채팅) 끝까지. 같이.', sc: '(채팅) …고마워.' },
  yuha: { 30: '좋아, 바람 탔어.', 60: '채팅이 바람처럼 불어오네.', 150: '사고 0. 순풍이다.', 250: '…이런 날도 있구나.', 400: '끝까지 가 보자, 같이.', sc: '고마워. 다음 여행지에서 켤게.' },
  silva: { 30: '좋아요, 천천히 가요.', 60: '채팅에 꽃이 피네요.', 150: '사고 0이에요. 계속 가요.', 250: '…정말 잘 피었어요.', 400: '끝까지, 천천히 같이.', sc: '고마워요, 꽃 한 송이 드릴게요.' },
  kira: { 30: '좋아요! 이 박자 오늘만!', 60: '채팅 품절 직전!', 150: '사고 0! 완판이에요!', 250: '이건 진짜 한정판!', 400: '끝까지! 마감 임박!', sc: '감사합니다! 오늘만 특가 감사!' },
  coral: { 30: '좋아, 순풍이다.', 60: '채팅이 파도처럼 온다.', 150: '사고 0. 항로 그대로.', 250: '…이 배, 날아가겠다.', 400: '끝까지 간다. 내리지 마!', sc: '고맙다. 다음 배는 내가 쏜다.' },
  rose: { 30: '좋아. 그대로.', 60: '채팅 봐. 숫자 오른다.', 150: '사고 0. 계속.', 250: '…잘한다.', 400: '끝까지. 책임은 내가.', sc: '고맙다. 장부에 적어 둔다.' },
};

/* 송출 신호 (v0.8 · 스테이지 실패) 캐스트 한마디 — dl = 송출 지연 3초(애드리브로 시간 벌기) · bk = 복구 · dn = 끊긴 순간 카드(탓하지 않음 · 다시 가자)
   채팅 자리에 한 줄로만 (레인 위 말풍선 없음 · 대표 11-29) · 에델은 생방송에서 목소리가 안 나와 채팅으로 */
export const SIGNAL_TALK = {
  miyu: { dl: '잠깐, 제가 한 소절 더 이어 갈게요.', bk: '돌아왔어요. 같이 가요.', dn: '괜찮아요. 여기까지 같이 온 것도 진짜예요.' },
  bella: { dl: '잠깐만요~ 태엽 한 바퀴 더 감을게요!', bk: '복구! 시계보다 빨랐어요~', dn: '괜찮아요~ 다음 바퀴엔 꼭 끝까지!' },
  tina: { dl: '박은 내가 잡고 있다. 들어와.', bk: '좋아, 다시 행진이다.', dn: '괜찮다, 조율사. 다시 맞추면 된다.' },
  liv: { dl: '잠깐, 제가 한 줄 읽고 있을게요.', bk: '다시 이어졌어요. 계속 적어요.', dn: '여기까지 적어 둘게요. 다음 쪽에서 만나요.' },
  moa: { dl: '여기 한 소절 더 끌게요! 들어와요!', bk: '살았다! 역시 프로듀서님!', dn: '괜찮아요! 다음엔 끝까지 1등!' },
  edel: { dl: '(채팅) …내가, 이어 볼게.', bk: '(채팅) 돌아왔다.', dn: '(채팅) 괜찮아. 다시.' },
  yuha: { dl: '바람 한 줄기 더 불게. 들어와.', bk: '다시 순풍이야.', dn: '쉬어 가는 바람도 있지. 다시 가자.' },
  silva: { dl: '잠깐, 꽃 이야기 하나 할게요.', bk: '다시 피었어요.', dn: '괜찮아요, 꽃은 또 펴요.' },
  kira: { dl: '잠깐! 깜짝 안내 들어갑니다!', bk: '재입고 완료!', dn: '오늘은 여기서 품절! 곧 재입고해요!' },
  coral: { dl: '잠깐 닻 내린다. 따라와.', bk: '다시 출항이다!', dn: '괜찮다. 다음 배 타면 된다.' },
  rose: { dl: '시간은 내가 번다. 들어와.', bk: '좋아. 그대로 간다.', dn: '괜찮다. 책임은 내가 진다.' },
  media: { dl: '…신호 보정 중. 들어오세요.', bk: '복구 확인.', dn: '중단 기록. 다음 시도를 기다릴게요.' },
};
/* 끊긴 뒤 채팅 (응원만) · 실패 결과 칭찬 (얼마나 갔나 → 다음 한 걸음) */
export const FAIL_CHAT = ['괜찮아 다시 ㄱㄱ', '여기까지 온 게 어디야', '방금 거 좋았는데', '다음엔 간다', '라이브의 맛', '기다릴게요'];
export const FAIL_PRAISE = {
  more: n => `지난번보다 ${n}% 더 왔어요! 그 구간만 넘기면 끝까지 가요.`,
  far: '여기까지 온 거, 손이 기억하고 있어요. 다음엔 더 멀리 가요.',
  mid: '반 넘게 왔어요. 한 번 더 하면 훨씬 가까워져요.',
  early: '오늘 곡이 손에 조금 낯설었나 봐요. 한 단계 쉽게 먼저 가 봐도 좋아요.',
};

/* 생방송 채팅 공통 묶음 (미리 쓴 문장만 · 실시간 사용자 채팅 없음) — 판정 · 콤보 · 피버에 따라 섞어 흘림 */
export const CHAT = {
  nick: ['새벽세시', '종탑지기', '701호', '태엽덕후', '관악부OB', '책갈피', '깃발든자', '바람소리', '하루팬1호', '야간근무중', '리믹스장인', '막차탑승객', '옥상구경꾼', '페이더요정', '첫방부터봄'],
  good: ['오늘 소리 좋다', '믹싱 깔끔', '박자 칼같다', '와 이거지', '손 미쳤다', 'PD 일 잘하네', '끝까지 가자', '소름', 'ㄷㄷ', '귀 호강'],
  combo50: ['50콤보!', '안 끊긴다', '이 방송 레전드각'],
  combo100: ['100콤보 실화', '방송 사고 0', '하루 스튜디오 폼 미쳤다'],
  miss: ['괜찮아 괜찮아', '수습 장인', '오히려 좋아', '라이브의 맛', '사람이 부르는 거니까'],
  fever: ['드롭 미쳤다', '지금 화면 실화?', '손가락 불탄다', '여기가 하이라이트'],
};

/* 칭찬: 등급 · 상황별로 돌려 씀 (유능감 — 넉넉하게, 실수는 부드럽게) */
export const PRAISE = {
  SS: ['완벽한 송출이었어요. 채팅창이 숨을 멈췄어요.', '한 음도 안 놓치셨어요. 프로듀서님 정말이에요?', '이런 믹싱은 처음 들어 봐요.'],
  S: ['훌륭해요! 방송이 끝까지 반짝였어요.', '손끝이 노래랑 같이 숨 쉬었어요.', '오늘 방송, 오래 기억할게요.'],
  A: ['정말 좋았어요. 노래가 또렷하게 나갔어요.', '박자가 시청자들한테 그대로 갔어요.', '좋아요, 오늘도 무사고예요.'],
  B: ['끝까지 송출해 주셔서 고마워요. 노래가 살아났어요.', '중간중간 반짝이는 순간이 많았어요.', '이 정도면 충분해요. 채팅이 웃고 있어요.'],
  C: ['오늘 손이 조금 피곤했나 봐요. 그래도 끝까지 와 주셨잖아요.', '방송은 끝까지 들어 준 사람을 기억해요.', '한 번 더 하면 훨씬 가까워질 거예요.'],
  best: '새 기록이에요! 어제의 프로듀서님보다 한 걸음 더.',
  fc: '한 번도 끊기지 않았어요. 풀 콤보!',
  ap: '모든 음이 PERFECT. 올 퍼펙트예요!',
};
/* 생방송 중 캐스트 한마디 (콤보 이정표) */
export const CHEER = { 30: '좋아요, 그대로!', 60: '채팅이 밝아지고 있어요!', 150: '방송 사고 0이에요!', 250: '믿을 수 없어요…!', 400: '끝까지 함께해요!' };
