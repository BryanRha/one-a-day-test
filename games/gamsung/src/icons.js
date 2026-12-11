// 일감 · 머리 위 표시 아이콘 (QA 1129-20 「게임 아이콘이 연관된 모양으로 · 화분이면 화분 모양」)
//   예전: 일감 · 돌발 일 · 머신 표시가 이모지(🪴 🧽 🧺 🧁 💤 ⚡ ☕ 🍰 🔥 …) — 옛 폰에서는 네모(□)로 나오고, 나와도 가게 그림과 결이 달랐음
//   지금: 매장과 같은 코드 3D 툰 모델(화분 · 쟁반 · 행주 · 원두 로스터 · 우산꽂이 · 강아지 물그릇 …)을 작은 그림으로 한 번 그려서 씀 → 그림 = 실제 대상
//   처음 부를 때 한 번에 그림(작은 렌더러를 잠깐 만들고 버림 · ui.js furnThumbs 와 같은 방식) · 못 그리면 빈 동그라미(글자 없음)
import * as THREE from 'three';
import { box, cyl, sph, person, cup, tray, spill, letter, coinPile, FURN_MODEL, STATION, C } from './models.js?v=0210d6500d';

const ICON = new Map();
const R2 = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
/* 아이콘마다 모델 · 보는 각도(기본: 매장과 같은 쿼터뷰) */
const MAKE = {
  plant: g => { FURN_MODEL.fern(g); g.userData.zoom = 1.25; },   /* 화분 돌보기 = 고사리 화분 */
  clean: g => { box(84, 6, 60, C.woodL, 0, 40, 0, g); cyl(6, 8, 40, C.woodD, 0, 0, 0, g, 8); const s = spill(); s.scale.setScalar(1.5); s.position.set(-14, 46, 8); g.add(s);
    const cl = box(34, 6, 22, 0xF4F1EA, 18, 46, -8, g); cl.rotation.y = 0.5; const st = box(34, 2, 6, 0x87A86E, 18, 52, -8, g); st.rotation.y = 0.5; },   /* 치우기 = 얼룩 진 테이블 + 행주 */
  serve: g => { const t = tray('latte', [{ k: 'americano', n: 1 }, { k: 'latte', n: 1 }]); t.scale.setScalar(1.3); g.add(t); },   /* 가져다 드리기 = 잔이 놓인 쟁반 */
  dessert: g => { const t = tray('croffle'); t.scale.setScalar(1.3); g.add(t); },   /* 디저트 나르기 = 크로플 쟁반 */
  greet: g => { const P = person({ body: 0xE9E2D6, apron: 0xA92E2B, hair: 0x3A2A1E, pants: 0x3B2A20, bun: true, scarf: 0xE8C46A }); P.arms[1].rotation.x = -2.6; P.arms[1].rotation.z = -0.3; g.add(P.g); g.userData.zoom = 1.9; g.userData.up = 0.22; },   /* 첫인사 = 손 흔드는 사장님 */
  seat: g => FURN_MODEL.table2(g),   /* 자리 안내 = 2인 테이블 */
  takeout: g => { box(40, 50, 26, 0xC8A27A, -14, 0, 0, g); box(40, 6, 26, 0xA67A50, -14, 50, 0, g); box(24, 4, 2, C.red, -14, 30, 14, g); const c = cup('coldbrew'); c.position.set(22, 0, 10); c.scale.setScalar(1.2); g.add(c); },   /* 포장 = 종이 봉투 + 테이크아웃 잔 */
  wake: g => { const P = person({ body: 0xC9B79C, apron: 0x55684A, hair: 0x1E1A16, pants: 0x3B2A20 }); P.sit = true; P.anim(0, false); P.g.rotation.y = 0.5; P.body.rotation.x = 0.35; g.add(P.g); box(60, 40, 40, C.wood, 0, 0, -6, g); g.userData.zoom = 1.7; g.userData.up = 0.12; },   /* 동료 깨우기 = 꾸벅 조는 동료 */
  story: g => { const l = letter(); l.scale.setScalar(2.4); R2(l, 0.5, 0.2, 0); g.add(l); g.userData.zoom = 1.4; },   /* 단골 사연 = 손편지 */
  boss: g => { const P = person({ body: 0xE9E2D6, apron: 0xA92E2B, hair: 0x3A2A1E, pants: 0x3B2A20, bun: true, scarf: 0xE8C46A }); P.g.rotation.y = 0.35; g.add(P.g); g.userData.zoom = 2.6; g.userData.up = 0.36; },   /* 화면 밖 사장님 핀 (12-01 카메라 B안) */
  bar: g => { const c = cup('latte'); c.scale.setScalar(2); g.add(c); },   /* 카운터로 돌아가기 = 라떼 한 잔 */
  cup: g => { const c = cup('americano'); c.scale.setScalar(2); g.add(c); },   /* 머신이 쉼 = 빈 머신 앞 잔 */
  cake: g => { const c = cup('croffle'); c.scale.setScalar(2); g.add(c); },   /* 오븐이 쉼 = 크로플 접시 */
  roast: g => { STATION.roaster(g); },   /* 볶는 중 = 로스터 */
  coins: g => { const c = coinPile(60); c.scale.setScalar(2.2); g.add(c); },
  frame: g => { box(60, 84, 6, C.woodD, 0, 0, 0, g); box(50, 74, 2, 0xFFFDF8, 0, 5, 4, g); for (let i = 0; i < 3; i++) box(6, 40, 1, 0x2A1E16, -12 + i * 12, 22, 5.5, g); },   /* 보관한 시 액자 */
  box: g => { box(60, 44, 46, 0xC8A27A, 0, 0, 0, g); box(62, 6, 48, 0xA67A50, 0, 44, 0, g); box(62, 2, 8, 0xE8D8B8, 0, 50, 0, g); },   /* 보관함 */
  /* 아래 단추 · 위 작은 단추 (원어데이 ↩ 는 모든 게임 공통 단추라 그대로) */
  nav_menu: g => { const a = cup('coldbrew'), b2 = cup('latte'); a.scale.setScalar(2.1); b2.scale.setScalar(2.1); a.position.set(-20, 0, -8); b2.position.set(22, 0, 12); g.add(a, b2); g.userData.zoom = 1.25; },   /* 메뉴 = 마이감성 라떼 */
  nav_exp: g => { box(70, 6, 56, C.stone, 0, 0, 0, g); for (const [x, z] of [[-30, -22], [30, -22], [-30, 22], [30, 22]]) box(6, 60, 6, C.woodL, x, 6, z, g); box(70, 5, 6, C.woodL, 0, 60, -22, g); box(70, 5, 6, C.woodL, 0, 60, 22, g); box(6, 5, 50, C.woodL, -30, 36, 0, g); box(30, 18, 26, 0xC86A4A, 12, 6, 6, g); box(26, 4, 4, C.red, -6, 66, 0, g); g.userData.zoom = 1.1; },   /* 확장 = 짓는 중인 나무 뼈대 + 벽돌 */
  nav_crew: g => { [[0x55684A, -16], [0x6B4A30, 16]].forEach(([ap, x], i) => { const P = person({ body: [0xE9E2D6, 0xD9CBB5][i], apron: ap, hair: [0x2A1E16, 0x5A3A22][i], pants: 0x3B2A20, bun: !i }); P.g.position.set(x, 0, i * 10); g.add(P.g); }); g.userData.zoom = 1.6; g.userData.up = 0.2; },   /* 동료 = 앞치마 두른 두 사람 */
  nav_deco: g => { FURN_MODEL.sofa(g); g.userData.zoom = 1.15; },   /* 꾸미기 = 종이 스탠드 + 화분 */
  nav_reg: g => { const l = letter(); l.scale.setScalar(2.6); R2(l, 0.5, 0.2, 0); g.add(l); g.userData.zoom = 1.5; },   /* 단골 = 손편지 */
  nav_map: g => { [[-22, 0xE8DCC0, 0.14], [0, 0xD8E6C8, -0.14], [22, 0xE8DCC0, 0.14]].forEach(([x, c, r]) => { const p = box(24, 2, 62, c, x, 0, 0, g); p.rotation.z = r; }); box(30, 3, 4, 0x3A7AA8, 0, 4, 10, g).rotation.y = 0.7; cyl(1, 6, 14, C.red, 10, 4, -10, g, 8); sph(6, C.red, 10, 20, -10, g, 8, 6); },   /* 지도 = 접은 지도 + 핀 */
  mini_ord: g => { box(50, 4, 66, C.woodD, 0, 0, 0, g); box(44, 2, 58, 0xFFFDF8, 0, 4, 2, g); box(20, 6, 8, 0x9A9AA2, 0, 4, -30, g); for (let i = 0; i < 4; i++) box(32, 1, 3, i ? 0x8A7F74 : C.red, 0, 6.5, -16 + i * 11, g); },   /* 주문서 = 집게 판 */
  mini_att: g => { box(56, 44, 56, 0xF6EFE4, 0, 0, 0, g); box(60, 10, 60, 0xF6EFE4, 0, 40, 0, g); box(10, 52, 62, C.red, 0, 0, 0, g); box(62, 52, 10, C.red, 0, 0, 0, g); sph(9, C.red, -8, 56, 0, g, 8, 6); sph(9, C.red, 8, 56, 0, g, 8, 6); },   /* 출석 = 붉은 리본 선물 상자 */
  mini_ad: g => { box(70, 50, 30, 0x3B3B42, 0, 10, 0, g); box(58, 38, 2, 0x9AC8E0, 0, 16, 15, g); box(16, 10, 4, 0xF3C46A, 0, 30, 16.5, g); for (const x of [-24, 24]) box(4, 10, 4, 0x2A2A30, x, 0, 0, g); },   /* 광고 = 작은 텔레비전 */
  mini_shop: g => { box(52, 58, 30, 0xC8A27A, 0, 0, 0, g); box(54, 6, 32, 0xA67A50, 0, 58, 0, g); for (const x of [-12, 12]) box(3, 18, 3, 0x6B4A30, x, 62, 0, g); box(20, 20, 1, C.red, 0, 22, 15.5, g); },   /* 상점 = 종이 쇼핑백 */
  mini_set: g => { const G = new THREE.Group(); G.rotation.x = Math.PI / 2.6; g.add(G); cyl(26, 26, 12, 0x8A857C, 0, 0, 0, G, 20); for (let i = 0; i < 8; i++) { const t = box(12, 12, 12, 0x8A857C, Math.cos(i * Math.PI / 4) * 30, 0, Math.sin(i * Math.PI / 4) * 30, G); t.rotation.y = -i * Math.PI / 4; } cyl(9, 9, 14, 0xF6EFE4, 0, -1, 0, G, 14); },   /* 설정 = 톱니바퀴 */
  /* 돌발 일 (EVENTS) */
  ev_group: g => { [-26, 0, 26].forEach((x, i) => { const P = person({ body: [0xD9CBB5, 0xC9D2C8, 0xE3D3C0][i], hair: 0x2A1E16, pants: 0x3B2A20 }); P.g.position.set(x, 0, i === 1 ? -14 : 8); P.g.scale.setScalar(0.8); g.add(P.g); }); g.userData.zoom = 1.45; g.userData.up = 0.15; },
  ev_rain: g => { cyl(18, 16, 56, 0x6B4A30, 0, 0, 0, g, 12); cyl(19, 19, 4, 0x4A3220, 0, 52, 0, g, 12); [[-6, 0x3A5A8A], [7, C.red]].forEach(([x, c], i) => { const u = new THREE.Group(); u.position.set(x, 50, i * 6 - 3); u.rotation.z = x * 0.03; g.add(u); cyl(1.6, 1.6, 50, 0x2A2A30, 0, 0, 0, u, 6); cyl(1, 10, 40, c, 0, 14, 0, u, 8); const cn = cyl(18, 1, 14, c, 0, 46, 0, u, 10); cn.scale.set(1, 1, 1); }); g.userData.zoom = 1.15; },
  ev_dog: g => { const d = new THREE.Group(); d.position.set(-10, 0, 0); g.add(d); box(44, 26, 22, 0xE8C48A, 0, 14, 0, d); sph(15, 0xE8C48A, 26, 40, 0, d, 10, 8); box(8, 12, 6, 0x8A5A30, 26, 54, 10, d); box(8, 12, 6, 0x8A5A30, 26, 54, -10, d); sph(3, 0x2A1E16, 40, 40, 0, d, 6, 4); for (const [x, z] of [[-16, 8], [-16, -8], [14, 8], [14, -8]]) cyl(4, 4, 14, 0xE8C48A, x, 0, z, d, 6); cyl(16, 12, 10, 0x3A7AA8, 34, 0, 26, g, 14); cyl(13, 13, 2, 0xBFE4F2, 34, 9, 26, g, 14); },
  ev_poem: g => { [[-12, 0.3], [6, -0.2], [20, 0.6]].forEach(([x, r], i) => { const p = box(34, 1.5, 44, 0xFFFDF8, x, i * 3, i * 8 - 8, g); p.rotation.y = r; for (let k = 0; k < 3; k++) { const l = box(3, 0.6, 30, 0x2A1E16, x - 8 + k * 8, i * 3 + 1.6, i * 8 - 8, g); l.rotation.y = r; } }); },
  ev_spill: g => { const s = spill(); s.scale.setScalar(2.4); g.add(s); const cl = box(34, 6, 22, 0xF4F1EA, 22, 0, -12, g); cl.rotation.y = 0.5; const c = cup('americano'); c.rotation.z = 1.4; c.position.set(-24, 12, 10); g.add(c); },
  ev_photo: g => { box(64, 40, 26, 0x2A2A30, 0, 0, 0, g); box(20, 8, 16, 0x2A2A30, -16, 40, 0, g); R2(cyl(15, 15, 16, 0x5A5A62, 0, 20, 13, g, 16), Math.PI / 2, 0, 0); R2(cyl(10, 10, 18, 0x9AB8D8, 0, 20, 14, g, 14), Math.PI / 2, 0, 0); box(10, 6, 4, C.red, 22, 30, 13, g); },
  ev_tour: g => { [[-20, 0xE8DCC0, 0.12], [0, 0xD8E6C8, -0.12], [20, 0xE8DCC0, 0.12]].forEach(([x, c, r]) => { const p = box(22, 2, 56, c, x, 0, 0, g); p.rotation.z = r; }); box(6, 3, 30, C.red, -4, 3, 0, g).rotation.y = 0.6; sph(5, C.red, 14, 8, -8, g, 8, 6); },
  ev_flower: g => { box(24, 30, 18, 0xC8A27A, 0, 0, 0, g); for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * 10, z = Math.sin(a) * 8; cyl(1.4, 1.4, 34, 0x5A8A4A, x * 0.5, 26, z * 0.5, g, 5); sph(8, [0xF6B8C8, 0xFFF4E2, 0xF3C46A][i % 3], x, 62, z, g, 8, 6); } },
};

function draw() { if (ICON.size) return; ICON.set('', '');
  try { const N = 96, R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(N, N, false); R.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xFFF6EA, 0xA89880, 1.8)); const sun = new THREE.DirectionalLight(0xFFF0DC, 1.5); sun.position.set(300, 700, 500); sc.add(sun);
    for (const [id, fn] of Object.entries(MAKE)) { const g = new THREE.Group(); sc.add(g); try { fn(g); } catch (e) { console.warn('아이콘', id, e); sc.remove(g); continue; }
      const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), r = Math.max(24, Math.hypot(sz.x, sz.z) * 0.4 + sz.y * 0.42) * 1.02, z = g.userData.zoom || 1, rr = r / z, cam = new THREE.OrthographicCamera(-rr, rr, rr, -rr, 1, 6000); c.y += sz.y * (g.userData.up || 0);   /* 사람처럼 가는 것은 윗몸을 크게 */
      cam.position.set(c.x + 1500, c.y + 1650, c.z + 1500); cam.lookAt(c); R.render(sc, cam); ICON.set(id, R.domElement.toDataURL('image/png')); sc.remove(g); }
    R.dispose(); } catch (e) { console.warn('아이콘을 못 그렸어요', e); } }
export const ICON_IDS = Object.keys(MAKE);
export function iconUrl(id) { draw(); return ICON.get(id) || ''; }
/* <img> 한 개 (글자 · 이모지 없음) — 못 그렸으면 빈 칸 */
export function ico(id, cls = 'gi') { const u = iconUrl(id); return u ? `<img class="${cls}" src="${u}" alt="">` : `<b class="${cls} none"></b>`; }
/* 일감 아이콘: 돌발 일은 그 일의 그림 · 원두는 직접 그린 원두(bni) */
export function jobIcon(j) { if (!j) return ico('bar'); if (j.kind === 'bean') return '<u class="bni"></u>'; if (j.kind === 'event') return ico('ev_' + (j.ev?.def?.id || 'spill')); return MAKE[j.kind] ? ico(j.kind) : ico('bar'); }
