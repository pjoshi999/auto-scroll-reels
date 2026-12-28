import { clamp } from './show/maths';
import { calm, stage } from './show/stage';

/** Seconds on a stop before the page moves on by itself. */
const REST = 2.4;
const KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/** Speeds up, keeps a steady pace, slows down. */
function glide(t: number): number {
  const ramp = 0.22;
  const pace = 1 / (1 - ramp);
  if (t < ramp) return (pace * t * t) / (2 * ramp);
  if (t > 1 - ramp) return 1 - (pace * (1 - t) ** 2) / (2 * ramp);
  return pace * (t - ramp / 2);
}

/**
 * Moves this page the way the extension moves Instagram: to the next stop when someone looks up or
 * says so, or all by itself. A hand on the wheel always wins.
 */
export class Tour {
  playing = false;
  private frame = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly onChange: () => void) {
    for (const type of ['wheel', 'touchmove'] as const)
      addEventListener(type, () => this.stop(), { passive: true });
    addEventListener('keydown', ({ key, target }) => {
      if (KEYS.has(key) && !(key === ' ' && target instanceof HTMLButtonElement)) this.stop();
    });
  }

  play(): void {
    this.playing = true;
    this.onChange();
    this.go(1, 0.95);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    if (!this.playing) return;
    this.playing = false;
    this.onChange();
  }

  /** `pace` is how many seconds one screen takes. */
  go(direction: 1 | -1, pace = 0.55): void {
    const spots = this.spots();
    const to =
      direction > 0
        ? spots.find((spot) => spot > scrollY + 12)
        : spots.findLast((spot) => spot < scrollY - 12);
    if (to === undefined) {
      this.stop();
      return;
    }
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    const rest = () => {
      if (this.playing) this.timer = setTimeout(() => this.go(1, 0.95), REST * 1000);
    };
    if (calm) {
      scrollTo(0, to);
      rest();
      return;
    }
    const from = scrollY;
    const ms = clamp((Math.abs(to - from) / innerHeight) * pace, 0.7, 7) * 1000;
    const start = performance.now();
    const step = (now: number) => {
      const t = clamp((now - start) / ms);
      scrollTo(0, from + (to - from) * glide(t));
      if (t < 1) this.frame = requestAnimationFrame(step);
      else rest();
    };
    this.frame = requestAnimationFrame(step);
  }

  /** Every place worth stopping at, from top to bottom. */
  private spots(): number[] {
    const end = document.documentElement.scrollHeight - innerHeight;
    const spots = [...document.querySelectorAll<HTMLElement>('main > section')].flatMap(
      (section) => {
        const { top, height } = section.getBoundingClientRect();
        const spare = height - innerHeight;
        // On a phone some sections are not held in place, so their stops do not count.
        const stops = stage.stops.filter(
          ({ element, at }) => element === section && at * innerHeight <= spare + 1,
        );
        if (stops.some(({ at }) => at > 0)) return stops.map((stop) => stage.where(stop));
        // A long one is read from its top to its end, a short one stands in the middle.
        return (spare > innerHeight * 0.35 ? [0, spare] : [spare / 2]).map(
          (offset) => scrollY + top + offset,
        );
      },
    );
    return [...new Set([...spots, end].map((spot) => Math.round(Math.min(spot, end))))].sort(
      (a, b) => a - b,
    );
  }
}
