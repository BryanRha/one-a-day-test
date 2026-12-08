// engine/2d/map — 불러오기 (map.json + meshes.bin + 팔레트 묶음)
// 팔레트 묶음(pack) = 원작 소품 · 스프라이트 · 바닥 그림 모음(palette.json + palette.bin). 맵의 물체가 o.pack 으로 가리킨다.
import { parseMap } from './map_format.js';

const dirOf = (u) => u.slice(0, u.lastIndexOf('/') + 1);
export async function loadMap(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('맵 없음 ' + url);
  const map = parseMap(await r.text());
  map._base = dirOf(url); map._url = url;
  if (map.palette.meshBin) { const b = await fetch(map._base + map.palette.meshBin); map._bin = await b.arrayBuffer(); }
  return map;
}
// 맵 객체를 그대로 받을 때(편집기 불러오기) — 메시 묶음은 base 기준
export async function attachMap(map, base) {
  map._base = base;
  if (map.palette.meshBin && !map._bin) { const b = await fetch(base + map.palette.meshBin); map._bin = await b.arrayBuffer(); }
  return map;
}
export async function loadPack(url) {
  const r = await fetch(url); const p = await r.json(); p._base = dirOf(url);
  if (p.palette.meshBin) p._bin = await (await fetch(p._base + p.palette.meshBin)).arrayBuffer();
  return p;
}
export async function loadPacks(map, resolve = (id) => id) {
  const out = {};
  for (const id of map.palette.packs || []) out[id] = await loadPack(resolve(id));
  return out;
}
