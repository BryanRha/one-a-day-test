// 화이트라벨 데모 — 파트너 꾸미기 설정 (2026-12-02 · team/strategy/whitelabel-page-brief.md 6장)
//   다음 파트너 미팅 때 '귀사 버전 데모'는 여기에 한 벌을 더 넣고 주소에 ?pt=<키> 를 붙이면 됨 (코드는 손대지 않음)
//   규칙: 지어낸 이름만 · 실제 회사 이름 · 로고 · 색을 따라 하지 않음 · 화면에 '데모' 표시는 늘 나옴
//   실제 포인트 · 결제 · 로그인 연동은 없음(W3-A — 첫 계약 뒤) · 숫자는 모두 예시
export const PARTNERS = {
  /* 기본: 가상 멤버십 · 커머스 「모레마켓」 (12-02 이름 검색으로 겹치는 서비스 못 찾음 — 쓰기 전 상표 검색 한 번 더) */
  moremarket: {
    name: '모레마켓', kind: '멤버십 · 커머스',
    color: '#0F7B6C', colorDark: '#3CC2AE', ink: '#FFFFFF', soft: 'rgba(15,123,108,.1)',
    /* 로고: 직접 그린 단순한 도형(두 개의 언덕 = 'ㅁ' 느낌) */
    logo: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M8 22v-7.5a3.5 3.5 0 0 1 7 0V22M15 22v-7.5a3.5 3.5 0 0 1 7 0V22" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="24.5" cy="9.5" r="2" fill="#fff"/></svg>',
    unit: 'P', pointName: '모레포인트', points: 12000,
    greet: '오늘도 한 판, 포인트로 즐겨요',
    /* 보일 게임 (원어데이 실제 게임 id · 6~8종) — 오늘의 무료 게임은 이 목록을 날짜로 돌림 */
    games: ['blocks', 'ocean', 'racer', 'witch', 'rhythm', 'seek', 'war', 'farm'],
    /* 포인트 → 골드 바꾸기 (예시 비율) */
    swaps: [[1000, 100, ''], [3000, 320, '+7%'], [5000, 550, '+10%']],
    dayCost: 30, attend: 10,
    nav: ['홈', '혜택', '게임', '마이'],
    credit: true,   /* 맨 아래 작은 '게임관 운영 One a Day' 표시 (계약 때 정함) */
  },

  /* 한패스(외국인 송금 앱) 제안용 (2026-12-22 · 제안서 team/intro/hanpass.html)
     한패스 실제 로고 · 대표 색 · 앱 화면은 따라 하지 않음(사칭 방지) — 이름 칸은 중립적인 '게임관' · 직접 그린 단순 도형 · 중립 남색
     글은 언어별(i18n.js) · 이 칸의 { ko, en, … } 값은 그 언어 글 · 숫자는 모두 예시 · 실제 월렛 · 송금 · 결제 연동 없음 */
  hanpass: {
    name: { ko: '게임관', en: 'Game Zone', vi: 'Khu trò chơi', zh: '游戏馆', th: 'โซนเกม', id: 'Zona Game', uz: 'Oʻyinlar', ne: 'गेम क्षेत्र', ru: 'Игры' },
    kind: '외국인 송금 앱 (제안용 예시)',
    color: '#34405E', colorDark: '#8E9CC4', ink: '#FFFFFF', soft: 'rgba(52,64,94,.1)',
    /* 로고: 직접 그린 단순한 도형(둥근 네모 + 재생 삼각형 + 작은 점) */
    logo: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M12.5 10.5v11l9-5.5z" fill="#fff"/><circle cx="24.5" cy="8" r="1.8" fill="#fff" opacity=".7"/></svg>',
    ribbon: {
      ko: '한패스 제안용 예시 · 실제 한패스 화면 아님 · 결제 없음',
      en: 'Sample for the Hanpass proposal · not the real Hanpass app · no payments',
      vi: 'Bản mẫu đề xuất cho Hanpass · không phải ứng dụng Hanpass thật · không thanh toán',
      zh: 'Hanpass 提案示例 · 非 Hanpass 真实画面 · 无实际支付',
      th: 'ตัวอย่างสำหรับข้อเสนอ Hanpass · ไม่ใช่แอป Hanpass จริง · ไม่มีการชำระเงิน',
      id: 'Contoh untuk proposal Hanpass · bukan aplikasi Hanpass asli · tanpa pembayaran',
      uz: 'Hanpass uchun taklif namunasi · haqiqiy Hanpass ilovasi emas · toʻlov yoʻq',
      ne: 'Hanpass प्रस्तावका लागि नमुना · वास्तविक Hanpass एप होइन · भुक्तानी हुँदैन',
      ru: 'Пример для предложения Hanpass · не настоящее приложение Hanpass · без оплаты',
    },
    money: true,   /* 잔액이 돈(원) — ko '50,000원' · 그 밖 '₩50,000' */
    unit: '원', points: 50000,
    pointName: { ko: '월렛', en: 'Wallet', vi: 'Ví', zh: '钱包', th: 'วอลเล็ต', id: 'Dompet', uz: 'Hamyon', ne: 'वालेट', ru: 'Кошелёк' },
    greet: {
      ko: '쉬는 시간에 한 판 어때요', en: 'Got a minute? Play a round', vi: 'Rảnh một chút? Chơi một ván nhé', zh: '有空吗？来玩一局吧',
      th: 'ว่างอยู่ไหม มาเล่นสักเกมกัน', id: 'Ada waktu luang? Main satu ronde yuk', uz: 'Boʻsh vaqtingiz bormi? Bir oʻyin oʻynang',
      ne: 'फुर्सद छ? एक खेल खेलौँ', ru: 'Есть минутка? Сыграйте партию',
    },
    /* 원어데이 실서비스 17종 전부 — catalog.js 에 없는 id 는 demo.js 가 저절로 뺌 */
    games: ['blocks', 'ocean', 'diary', 'pae', 'witch', 'racer', 'dice', 'fdefense', 'war', 'rhythm', 'camp', 'farm', 'beauty', 'gamsung', 'bagel', 'seek', 'hanson'],
    swaps: [[1000, 100, ''], [3000, 320, '+7%'], [5000, 550, '+10%']],
    dayCost: 30, attend: 10,
    nav: {
      ko: ['홈', '송금', '게임', '내 정보'], en: ['Home', 'Send', 'Games', 'Me'], vi: ['Trang chủ', 'Chuyển tiền', 'Trò chơi', 'Tôi'],
      zh: ['首页', '汇款', '游戏', '我的'], th: ['หน้าแรก', 'โอนเงิน', 'เกม', 'ฉัน'], id: ['Beranda', 'Kirim', 'Game', 'Saya'],
      uz: ['Asosiy', 'Oʻtkazma', 'Oʻyinlar', 'Men'], ne: ['गृह', 'पठाउने', 'गेम', 'म'], ru: ['Главная', 'Перевод', 'Игры', 'Я'],
    },
    credit: true,
    /* 송금 완료 선물: 송금이 끝날 때마다 골드 · 하루 몇 번까지 (모의 — 단추로 흉내) */
    remit: { gift: 50, perDay: 3 },
    /* 랭킹 예시: 여러 나라 이용자 · '내 나라' 는 고른 언어의 나라로 (흔한 이름 · 지어낸 예시) */
    rank: {
      all: [['🇻🇳', 'Minh', 48210], ['🇺🇿', 'Aziz', 41960], ['🇳🇵', 'Sujan', 40120]],
      mine: {
        ko: ['🇰🇷', '지호', '서연'], en: ['🇵🇭', 'Mark', 'Angel'], vi: ['🇻🇳', 'Minh', 'Lan'], zh: ['🇨🇳', 'Wei', 'Li Na'], th: ['🇹🇭', 'Somchai', 'Nok'],
        id: ['🇮🇩', 'Budi', 'Sari'], uz: ['🇺🇿', 'Aziz', 'Dilnoza'], ne: ['🇳🇵', 'Sujan', 'Anjali'], ru: ['🇷🇺', 'Dmitry', 'Olga'],
      },
    },
    /* 언어 고르기 (이 목록이 있을 때만 켜짐) — 고르는 순서: ?lang= → 이 탭에서 고른 것 → 기기 언어 → 한국어 */
    langs: ['ko', 'en', 'vi', 'zh', 'th', 'id', 'uz', 'ne', 'ru'],
    /* 기본 한국어 글(i18n.js ko) 중 '포인트' 말을 '월렛' 말로 — 다른 언어 글은 처음부터 월렛 말로 씀 */
    str: {
      ko: {
        ptsAria: '내 월렛', admS: '방문 · 재방문 · 월렛 사용 (예시 화면)', shopLbl: '월렛으로 골드 사기', payT: '월렛 결제',
        payTo: '결제하고 게임관 골드 {g}개를 받아요', mock: '모의 결제 · 실제 월렛 잔액은 빠지지 않아요', use: '결제하기',
        checking: '월렛 확인 중…', needBtn: '골드 {n}개 필요 · 월렛으로 사기', left: '남은 월렛 {amt}',
        prize: '매주 월요일 나라별 상위 10명에게 포인트 선물 (예시 — 상품은 한패스가 정함)',
        shopFine: '데모의 비율 · 숫자는 예시입니다. 실제 비율 · 골드 기한 · 환불 기준은 한패스 약관에 맞춰 함께 정합니다.',
      },
    },
  },
};
export const pick = key => PARTNERS[key] || PARTNERS.moremarket;
