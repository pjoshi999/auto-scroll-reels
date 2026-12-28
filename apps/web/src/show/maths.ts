export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where v is between a and b, as 0 to 1. */
export const part = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** part, with a soft start and end. */
export const ease = (v: number, a: number, b: number) => smooth(part(v, a, b));
export const out = (t: number) => 1 - (1 - t) ** 4;
export const into = (t: number) => t ** 3;
/** Lands a little past the end and settles. */
export const spring = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6.2 * t) * Math.cos(9.5 * t);
/** A steady random number from 0 to 1 for each i. */
export const chance = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** The part of v past the last whole step, never negative. */
export const wrap = (v: number, step: number) => ((v % step) + step) % step;
/** How far to move towards a goal this frame, the same at any frame rate. */
export const follow = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);
