// 화면 크기: 가로 1080 고정, 세로는 기기 비율에 맞춰 늘어남 (최소 1920)
export const VERSION = '1.13.2';
export const W = 1080;
export const BASE_H = 1920;
export let H = BASE_H;
export function setH(h) { H = Math.round(h); }
export const FONT = 'Jua, sans-serif';
export const INK = '#2A1650';

/* 조작 감도: 손가락이 움직인 거리 × 배율만큼 마녀가 움직임. slow 는 예전 값(1.15) · mid 는 화면 절반 남짓 밀면 끝에서 끝까지 (2026-12-09) */
export const SENS = { slow: 1.15, mid: 1.6, fast: 2.1 };
export const SENS_NAME = { slow: '느리게', mid: '보통', fast: '빠르게' };
export const SENS_ORDER = ['slow', 'mid', 'fast'];
