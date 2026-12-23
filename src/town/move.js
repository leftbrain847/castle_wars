import { no } from './util.js';
// Lands in EC4.
export const moveReport = () => ({ ok: false, why: 'not_ready', cost: 0, back: 0 });
export const move = () => no('not_ready');
export function hurtCaravan() {}
export function moveStep() {}
