/* gamekit starter · 글 표 (한국어 기본 · 영어) — 게임은 createGame({ text: { ko: {...}, en: {...} } }) 로 덧붙이거나 바꾼다
   말투 원칙(원어데이): 칭찬은 넉넉히 · 실수는 부드럽게 · 짧게. {이름} 자리는 t('key', { 이름: 값 }) */
export const BASE = {
  ko: {
    loading: '불러오는 중', start: '시작', again: '다시 하기', home: '처음으로', shop: '꾸미기', settings: '설정',
    pause: '잠시 멈춤', resume: '이어서 하기', quit: '그만하고 결과 보기', close: '닫기', ok: '확인', cancel: '괜찮아요',
    sfx: '효과음', bgm: '배경음', vibe: '진동', lang: '언어', on: '켜짐', off: '꺼짐', reset: '기록 지우기',
    resetAsk: '이 기기의 기록을 모두 지울까요? 되돌릴 수 없어요.', resetDo: '지우기', resetDone: '처음부터 시작해요',
    score: '점수', best: '최고', newBest: '새 최고 기록', gold: '골드', stars: '별',
    reward: '이번 판 보상', double: '광고 보고 2배', doubleOwner: '소장 혜택으로 2배', doubled: '2배로 받았어요', adLeft: '오늘 {n}번 남음',
    contTitle: '조금만 더!', contBody: '{hope}', contAd: '광고 보고 이어하기', contGold: '이어하기', contNo: '여기까지 할게요',
    giftTitle: '응원 선물', giftBody: '{body}', giftTake: '받을게요', giftSkip: '혼자 해 볼게요',
    owned: '가진 것', equip: '쓰기', equipped: '쓰는 중', unlockAt: '{label} {n} 모으면 열림', unlocked: '새로 열렸어요',
    buy: '{n}', bought: '샀어요', short: '골드가 모자라요', cancelled: '다음에 해요', failed: '지금은 할 수 없어요 · 잠시 뒤 다시',
    login: '로그인하면 쓸 수 있어요', adNone: '오늘 광고를 다 봤어요', adOff: '지금은 광고가 없어요',
    tapToStart: '누르면 시작', soundHint: '소리를 켜려면 화면을 한 번 눌러 주세요',
    back: '뒤로',
    quitGame: '끝내기', quitAsk: '게임을 끝낼까요?', quitBody: '기록은 저장돼 있어요. 언제든 이어서 할 수 있어요.', quitYes: '끝내기', quitNo: '계속하기',
    contFree: '이어하기', doublePremium: '프리미엄 혜택으로 2배', premiumText: '프리미엄을 사면 열려요',
    restore: '구매 복원', restored: '구매를 되살렸어요 · {n}개', restoreNone: '되살릴 구매가 없어요', fullscreen: '전체 화면', dlc: 'DLC', privacy: '개인정보 처리방침', achieved: '업적',
    ctlKeysTitle: '조작', ctlKeys: '← → 또는 A D  움직이기\nEsc  멈춤 · 뒤로\nF11  전체 화면', ctlPadTitle: '게임패드', ctlPad: '십자키 · 스틱  움직이기\nⒶ 누르기 · Ⓑ 뒤로\n☰  멈춤',
  },
  en: {
    loading: 'Loading', start: 'Play', again: 'Play again', home: 'Home', shop: 'Style', settings: 'Settings',
    pause: 'Paused', resume: 'Resume', quit: 'End run', close: 'Close', ok: 'OK', cancel: 'No thanks',
    sfx: 'Sound', bgm: 'Music', vibe: 'Haptics', lang: 'Language', on: 'On', off: 'Off', reset: 'Erase data',
    resetAsk: 'Erase all progress on this device? This cannot be undone.', resetDo: 'Erase', resetDone: 'Starting fresh',
    score: 'Score', best: 'Best', newBest: 'New best', gold: 'Gold', stars: 'Stars',
    reward: 'This run', double: 'Watch ad · x2', doubleOwner: 'Owner perk · x2', doubled: 'Doubled', adLeft: '{n} left today',
    contTitle: 'So close!', contBody: '{hope}', contAd: 'Watch ad to continue', contGold: 'Continue', contNo: "I'm done",
    giftTitle: 'A little help', giftBody: '{body}', giftTake: 'Take it', giftSkip: "I'll try alone",
    owned: 'Owned', equip: 'Use', equipped: 'In use', unlockAt: 'Unlocks at {n} {label}', unlocked: 'Unlocked',
    buy: '{n}', bought: 'Purchased', short: 'Not enough gold', cancelled: 'Maybe later', failed: 'Not available now',
    login: 'Sign in to use this', adNone: 'No more ads today', adOff: 'No ads right now',
    tapToStart: 'Tap to start', soundHint: 'Tap once to enable sound',
    back: 'Back',
    quitGame: 'Quit', quitAsk: 'Quit the game?', quitBody: 'Your progress is saved. Come back any time.', quitYes: 'Quit', quitNo: 'Keep playing',
    contFree: 'Continue', doublePremium: 'Premium perk · x2', premiumText: 'Unlocks with Premium',
    restore: 'Restore purchases', restored: 'Restored {n} purchase(s)', restoreNone: 'Nothing to restore', fullscreen: 'Fullscreen', dlc: 'DLC', privacy: 'Privacy policy', achieved: 'Achievement',
    ctlKeysTitle: 'Controls', ctlKeys: '← → or A D  Move\nEsc  Pause · Back\nF11  Fullscreen', ctlPadTitle: 'Gamepad', ctlPad: 'D-pad · Stick  Move\nⒶ Select · Ⓑ Back\n☰  Pause',
  },
};

export function createText(extra = {}, lang = 'ko') {
  let cur = lang;
  const table = (l) => Object.assign({}, BASE[l] || BASE.ko, (extra && extra[l]) || {});
  let T = table(cur);
  const t = (key, vars) => {
    let s = key in T ? T[key] : (table('ko')[key] ?? key);
    if (vars) s = String(s).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
    return s;
  };
  t.lang = () => cur;
  t.set = (l) => { cur = BASE[l] ? l : 'ko'; T = table(cur); document.documentElement.lang = cur; return cur; };
  t.langs = () => Object.keys(BASE);
  return t;
}
