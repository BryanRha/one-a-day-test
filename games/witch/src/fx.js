// 그림 한 장을 살아 움직이게 하는 효과 모음
// - WindFX: 화면 단위 후처리 셰이더. 그림의 가장자리(망토·머리카락·꼬리)만 바람에 흔들고 몸 중심·지팡이·빗자루는 고정
// - makeTextures: 빛망울·반짝이·눈꽃·빛줄기 텍스처를 코드로 생성
// - tipOf: 지팡이 끝 위치(그림에서 가장 위쪽의 불투명 점)를 찾아 탄이 나가는 자리와 맞춤
const FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform float uTime;
uniform float uAmp;
uniform float uMode;
uniform vec4 uBounds;
uniform float uVel;
varying vec2 outTexCoord;
void main() {
  vec2 uv = outTexCoord;
  vec2 size = uBounds.zw - uBounds.xy;
  vec2 l = (uv - uBounds.xy) / size;
  l.y = 1.0 - l.y;                       // 0 = 그림 위쪽
  float side = abs(l.x - 0.5) * 2.0;
  float w = 0.0;
  vec2 d = vec2(0.0);
  if (uMode < 0.5) {                     // 비행(뒷모습): 망토·머리카락 펄럭임, 지팡이·빗자루 고정
    w = smoothstep(0.15, 0.85, side) * smoothstep(0.12, 0.3, l.y) * (1.0 - smoothstep(0.72, 0.9, l.y));
    w += 0.35 * (1.0 - smoothstep(0.0, 0.45, side)) * smoothstep(0.2, 0.32, l.y) * (1.0 - smoothstep(0.5, 0.62, l.y));
    float sp = 1.0 + abs(uVel) * 1.5;   // 빨리 움직일수록 더 세게 펄럭
    d.x = sin(l.y * 15.0 - uTime * 9.0 * sp + l.x * 4.0) * w * sp;
    d.y = sin(l.x * 11.0 - uTime * 7.0 * sp) * 0.6 * w;
    // 움직이는 반대쪽으로 망토·머리카락이 끌려감 (아래쪽일수록 더 많이)
    float drag = smoothstep(0.15, 0.85, l.y) * (0.4 + 0.6 * smoothstep(0.0, 0.7, side));
    d.x += uVel * drag * 2.2;
  } else if (uMode < 1.5) {              // 초상화: 머리카락·망토 끝이 천천히 살랑
    w = smoothstep(0.35, 1.0, side) * smoothstep(0.25, 0.65, l.y);
    d.x = sin(l.y * 6.0 - uTime * 2.2) * w;
    d.y = sin(l.x * 5.0 - uTime * 1.7) * 0.3 * w;
  } else if (uMode > 2.5) {              // 몬스터: 날개(양옆) 퍼덕
    w = smoothstep(0.35, 1.0, side) * (1.0 - smoothstep(0.85, 1.0, l.y));
    d.y = sin(uTime * 12.0) * w;
    d.x = cos(uTime * 12.0) * w * 0.3 * sign(l.x - 0.5);
  } else {                               // 고양이: 꼬리·털 끝 살랑, 구름 일렁임
    w = smoothstep(0.3, 0.95, side) * smoothstep(0.2, 0.55, l.y) * (1.0 - smoothstep(0.75, 0.92, l.y));
    float cloud = smoothstep(0.78, 0.95, l.y);
    d.x = sin(uTime * 3.2 + l.y * 5.0) * w + sin(uTime * 2.0 + l.x * 9.0) * 0.4 * cloud + uVel * w * 1.5;
    d.y = sin(uTime * 2.4 + l.x * 7.0) * 0.5 * cloud;
  }
  vec2 s = uv - d * uAmp * size * vec2(1.0, -1.0);
  gl_FragColor = texture2D(uMainSampler, s);
}`;

export class WindFX extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) { super({ game, name: 'WindFX', fragShader: FRAG }); this.amp = 0.02; this.mode = 0; this.vel = 0; this.phase = Math.random() * 10; }
  onDraw(target) {
    const o = this.gameObject, r = this.renderer;
    const b = o.getBounds();
    const cam = o.scene.cameras.main;
    const x0 = (b.x - cam.scrollX) / r.width, x1 = (b.right - cam.scrollX) / r.width;
    const y0 = 1 - (b.bottom - cam.scrollY) / r.height, y1 = 1 - (b.y - cam.scrollY) / r.height;
    this.set1f('uTime', this.game.loop.time / 1000 + this.phase);
    this.set1f('uAmp', this.amp);
    this.set1f('uMode', this.mode);
    this.set1f('uVel', this.vel);
    this.set4f('uBounds', x0, y0, x1, y1);
    this.bindAndDraw(target);
  }
}

// mode: 0 비행 · 1 초상화 · 2 고양이
export function wind(obj, mode, amp) {
  const r = obj.scene.renderer;
  if (r.type !== Phaser.WEBGL) return obj;
  obj.setPostPipeline(WindFX);
  const p = obj.getPostPipeline(WindFX);
  const one = Array.isArray(p) ? p[p.length - 1] : p;
  if (one) { one.mode = mode; one.amp = amp; obj.wind = one; }
  return obj;
}

export function glow(obj, color, strength = 4) {
  if (obj.scene.renderer.type !== Phaser.WEBGL || !obj.preFX) return null;
  obj.preFX.setPadding(24);
  return obj.preFX.addGlow(color, strength, 0, false, 0.1, 12);
}

// 판 중 마법탄 그림 (코드 아트 · 2026-12-03): 구슬 orb_<종류> · 탄 sp_<종류>
const SP_RGB = { fan: [255, 217, 90], lance: [154, 240, 255], moth: [184, 255, 122], bloom: [255, 122, 184] };
function spTextures(canvas) {
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  for (const [k, c] of Object.entries(SP_RGB)) {
    /* 구슬: 바깥 빛 · 유리알 · 안쪽 무늬 (색이 바뀌어도 모양으로 구분되게) */
    canvas(`orb_${k}`, 160, 160, (g) => {
      const R0 = g.createRadialGradient(80, 80, 30, 80, 80, 80); R0.addColorStop(0, rgba(c, 0.75)); R0.addColorStop(1, rgba(c, 0));
      g.fillStyle = R0; g.fillRect(0, 0, 160, 160);
      const R1 = g.createRadialGradient(64, 58, 6, 80, 80, 52); R1.addColorStop(0, 'rgba(255,255,255,0.95)'); R1.addColorStop(0.35, rgba(c, 0.9)); R1.addColorStop(1, rgba(c.map(v => v * 0.35), 0.95));
      g.fillStyle = R1; g.beginPath(); g.arc(80, 80, 50, 0, Math.PI * 2); g.fill();
      g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.stroke();
      g.save(); g.translate(80, 82); g.strokeStyle = '#FFFFFF'; g.fillStyle = '#FFFFFF'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 6;
      g.shadowColor = rgba(c.map(v => v * 0.3), 1); g.shadowBlur = 6;
      if (k === 'fan') { for (const a of [-0.5, 0, 0.5]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 22); g.lineTo(0, -22); g.stroke(); star(g, 0, -26, 8); g.restore(); } }
      else if (k === 'lance') { g.beginPath(); g.moveTo(0, -32); g.lineTo(7, -14); g.lineTo(3, -14); g.lineTo(3, 22); g.lineTo(-3, 22); g.lineTo(-3, -14); g.lineTo(-7, -14); g.closePath(); g.fill(); g.lineWidth = 5; g.beginPath(); g.arc(0, 20, 14, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
      else if (k === 'moth') { for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 15, -8, 14, 18, sx * 0.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(sx * 11, 14, 9, 11, -sx * 0.4, 0, Math.PI * 2); g.fill(); } g.fillStyle = rgba(c.map(v => v * 0.4), 1); g.fillRect(-3, -16, 6, 34); }
      else { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.ellipse(0, -18, 6, 12, 0, 0, Math.PI * 2); g.fill(); g.restore(); } g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fillStyle = rgba(c, 1); g.fill(); }
      g.restore();
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(62, 54, 14, 8, -0.6, 0, Math.PI * 2); g.fill();
    });
  }
  /* 탄 */
  canvas('sp_fan', 64, 64, (g) => { const R = g.createRadialGradient(32, 32, 2, 32, 32, 30); R.addColorStop(0, '#FFFFFF'); R.addColorStop(0.4, rgba(SP_RGB.fan, 1)); R.addColorStop(1, rgba(SP_RGB.fan, 0)); g.fillStyle = R; star(g, 32, 32, 28); });
  canvas('sp_lance', 40, 160, (g) => {
    const L = g.createLinearGradient(0, 0, 0, 160); L.addColorStop(0, 'rgba(255,255,255,1)'); L.addColorStop(0.25, rgba(SP_RGB.lance, 0.95)); L.addColorStop(1, rgba(SP_RGB.lance, 0));
    g.fillStyle = L; g.beginPath(); g.moveTo(20, 0); g.quadraticCurveTo(38, 40, 26, 160); g.lineTo(14, 160); g.quadraticCurveTo(2, 40, 20, 0); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.moveTo(20, 4); g.quadraticCurveTo(26, 40, 21, 120); g.lineTo(19, 120); g.quadraticCurveTo(14, 40, 20, 4); g.fill();
  });
  canvas('sp_moth', 72, 60, (g) => {
    for (const sx of [-1, 1]) {
      const R = g.createRadialGradient(36 + sx * 14, 22, 2, 36 + sx * 14, 24, 22); R.addColorStop(0, '#FFFFFF'); R.addColorStop(0.45, rgba(SP_RGB.moth, 1)); R.addColorStop(1, rgba(SP_RGB.moth, 0.15));
      g.fillStyle = R; g.beginPath(); g.ellipse(36 + sx * 15, 22, 16, 20, sx * 0.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(36 + sx * 11, 44, 10, 12, -sx * 0.4, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#FFFFFF'; g.fillRect(34, 12, 4, 38);
  });
  canvas('sp_bloom', 88, 88, (g) => {
    g.translate(44, 44);
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); const L = g.createLinearGradient(0, 0, 0, -40); L.addColorStop(0, '#FFFFFF'); L.addColorStop(1, rgba(SP_RGB.bloom, 0.2)); g.fillStyle = L; g.beginPath(); g.ellipse(0, -22, 9, 20, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    const R = g.createRadialGradient(0, 0, 2, 0, 0, 20); R.addColorStop(0, '#FFFFFF'); R.addColorStop(1, rgba(SP_RGB.bloom, 1)); g.fillStyle = R; g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill();
  });
}
function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

export function makeTextures(scene) {
  const T = scene.textures;
  const canvas = (key, w, h, draw) => { if (T.exists(key)) return; const c = T.createCanvas(key, w, h); draw(c.getContext(), w, h); c.refresh(); };
  canvas('glow', 128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  canvas('spark', 64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(32, 0); g.quadraticCurveTo(36, 28, 64, 32); g.quadraticCurveTo(36, 36, 32, 64); g.quadraticCurveTo(28, 36, 0, 32); g.quadraticCurveTo(28, 28, 32, 0); g.fill();
  });
  canvas('flake', 48, 48, (g) => {
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 3; g.lineCap = 'round'; g.translate(24, 24);
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -20); g.moveTo(0, -12); g.lineTo(-6, -17); g.moveTo(0, -12); g.lineTo(6, -17); g.stroke(); g.rotate(Math.PI / 3); }
  });
  canvas('rays', 512, 512, (g) => {
    g.translate(256, 256);
    for (let i = 0; i < 16; i++) {
      const gr = g.createLinearGradient(0, 0, 0, -256); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(-22, -256); g.lineTo(22, -256); g.fill(); g.rotate(Math.PI * 2 / 16);
    }
  });
  spTextures(canvas);
  /* 보석(코인 묶음 10 · 20 · 30): 깎은 보석 — 값마다 색은 그릴 때 tint (흰 바탕) */
  canvas('jewel', 72, 72, (g) => {
    g.translate(36, 38);
    const P = [[0, -30], [22, -14], [22, 12], [0, 30], [-22, 12], [-22, -14]];
    g.fillStyle = '#E8E8F0'; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.moveTo(0, -30); g.lineTo(22, -14); g.lineTo(0, -4); g.lineTo(-22, -14); g.closePath(); g.fill();
    g.fillStyle = '#B8B8C8'; g.beginPath(); g.moveTo(0, -4); g.lineTo(22, 12); g.lineTo(0, 30); g.lineTo(-22, 12); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,20,80,0.9)'; g.lineWidth = 3; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(-8, -16, 6, 3, -0.5, 0, Math.PI * 2); g.fill();
  });
  canvas('circle', 256, 256, (g) => {
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 88, 0, Math.PI * 2); g.stroke();
    g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 - Math.PI / 2; g.lineTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); const b = a + Math.PI * 2 / 3; g.lineTo(128 + Math.cos(b) * 88, 128 + Math.sin(b) * 88); } g.closePath(); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillStyle = '#FFFFFF'; g.fillRect(128 + Math.cos(a) * 99 - 3, 128 + Math.sin(a) * 99 - 3, 6, 6); }
  });
}

// 그림에서 지팡이 끝(가장 위쪽 불투명 점)의 위치를 0~1 비율로
/* 몬스터 · 보스 원화 다시 칠하기 (2026-12-08 — 새 등급 · 정예 · 강화 · 최종 보스): 흰 · 검은 테두리 · 회색은 두고 색 있는 곳만 hue 쪽으로
   o: { hue, sat(채도 배율), lift(밝기 더함 · 음수면 어둡게), keepEyes(아주 밝은 곳 보존) } → 새 텍스처 키 */
const _hsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const _h2 = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
const _rgb = (h, s, l) => { if (!s) return [l * 255, l * 255, l * 255]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, k = h / 360; return [_h2(p, q, k + 1 / 3) * 255, _h2(p, q, k) * 255, _h2(p, q, k - 1 / 3) * 255]; };
export function recolor(scene, key, out, o) {
  if (scene.textures.exists(out) || !scene.textures.exists(key)) return out;
  const src = scene.textures.get(key).getSourceImage();
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height), px = img.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 8) continue;
    const [h, s, l] = _hsl(px[i], px[i + 1], px[i + 2]);
    if (l < 0.05 || (o.keepEyes && l > 0.9)) continue;
    const k = s < 0.12 ? (o.gray ?? 0.35) : 1;                       /* 회색(쇠 · 돌)은 조금만 물들임 */
    const L = Math.max(0.03, Math.min(0.95, l + (o.lift || 0) * (1 - Math.abs(l - 0.5))));
    const [r, gg, b] = _rgb(o.hue, Math.min(1, Math.max(0.35, s) * (o.sat ?? 1)), L);
    px[i] += (r - px[i]) * k; px[i + 1] += (gg - px[i + 1]) * k; px[i + 2] += (b - px[i + 2]) * k;
  }
  g.putImageData(img, 0, 0);
  scene.textures.addCanvas(out, c);
  return out;
}

/* 몬스터 그림 · 애니메이션 (2026-12-08 등급 13): 1~5등급 · 특수 칸은 원화 그대로 · 6~8등급은 예전 정예 원화(서리 · 불꽃 · 강철)
   정예 칸은 그 원화를 금빛으로 · 강화 9~13등급은 4~8등급을 핏빛으로 다시 칠함 · 보스 elite(정예) · final(최종)은 해적선 · 라이벌을 다시 칠함 */
export const ENEMY_KINDS = ['bat', 'ghost', 'pumpkin', 'crow', 'golem', 'frost', 'blaze', 'knight', 'firebat', 'chest', 'skull', 'eliteFire', 'eliteIce', 'eliteSteel'];
const ART = { frost: 'en_eliteIce_0', blaze: 'en_eliteFire_0', knight: 'en_eliteSteel_0' };
const XBASE = { crowX: 'en_crow_0', golemX: 'en_golem_0', frostX: 'en_eliteIce_0', blazeX: 'en_eliteFire_0', knightX: 'en_eliteSteel_0' };
export function ensureEnemyArt(scene, kind) {
  const key = `en_${kind}`;
  if (scene.anims.exists(key)) return key;
  let t = ART[kind] || `en_${kind}_0`;
  if (/^elite/.test(kind)) t = recolor(scene, `en_${kind}_0`, `en_${kind}__gold`, { hue: 44, sat: 1.1, lift: 0.18, keepEyes: true, gray: 0.6 });
  else if (XBASE[kind]) t = recolor(scene, XBASE[kind], `en_${kind}__x`, { hue: 352, sat: 1.15, lift: -0.12, keepEyes: true, gray: 0.5 });
  scene.anims.create({ key, frames: [{ key: t }], frameRate: 8, repeat: -1 });
  return key;
}
export function bossArt(scene, type) {
  if (type === 'elite') return recolor(scene, 'boss_ghostship', 'boss_elite', { hue: 350, sat: 1.2, lift: -0.05, keepEyes: true, gray: 0.55 });
  if (type === 'final') return recolor(scene, 'boss_rival', 'boss_final', { hue: 268, sat: 0.9, lift: -0.22, keepEyes: true, gray: 0.7 });
  return `boss_${type}`;
}

const tipCache = {};
export function tipOf(scene, key) {
  if (tipCache[key]) return tipCache[key];
  const src = scene.textures.get(key).getSourceImage();
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, Math.ceil(c.height * 0.3)).data;
  let tip = { x: 0.5, y: 0.03 };
  for (let y = 0, found = false; y < c.height * 0.3 && !found; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 200) { tip = { x: (x + 6) / c.width, y: (y + 10) / c.height }; found = true; break; }
  return (tipCache[key] = tip);
}

// 그림의 몸 중심 (불투명 픽셀의 무게중심, 0~1 비율) — 충돌 판정 자리에 몸을 맞춰 그리는 데 씀
const bodyCache = {};
export function bodyOf(scene, key) {
  if (bodyCache[key]) return bodyCache[key];
  const src = scene.textures.get(key).getSourceImage();
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let m = 0, sx = 0, sy = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 128) { m++; sx += x; sy += y; }
  return (bodyCache[key] = m ? { x: sx / m / c.width, y: sy / m / c.height } : { x: 0.5, y: 0.5 });
}

// 마녀 속성별 색·입자
export const ELEMENT = {
  star: { color: 0xC9A8FF, tints: [0xFFF6A8, 0xD8C2FF, 0xFFFFFF], tex: 'spark', glow: 0xB89AFF },
  fire: { color: 0xFF8A3A, tints: [0xFFB347, 0xFF6A2A, 0xFFE14D], tex: 'glow', glow: 0xFF6A3A },
  ice: { color: 0x9AE8FF, tints: [0xBFF4FF, 0xFFFFFF, 0x8AD8FF], tex: 'flake', glow: 0x7AD8FF },
  bolt: { color: 0xFFE14D, tints: [0xFFF04D, 0xFFFFFF, 0xFFD23F], tex: 'spark', glow: 0xFFD23F },
};
