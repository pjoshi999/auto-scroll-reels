import { clamp, follow, mix, part } from './show/maths';
import { stage } from './show/stage';

/** Seconds a heading takes to arrive. */
const ARRIVE = 0.75;

interface Letter {
  element: HTMLElement;
  /** The middle of the letter, from the corner of the heading. */
  x: number;
  y: number;
  /** How much the pointer pulls it up. */
  up: number;
}

/** Cuts a heading into letters. Screen readers and searches still get it in one piece. */
function split(head: HTMLElement): HTMLElement[] {
  const text = head.textContent!.trim();
  head.setAttribute('aria-label', text);
  const words = text.split(/\s+/).map((word) => {
    const box = document.createElement('span');
    box.className = 'part';
    box.setAttribute('aria-hidden', 'true');
    for (const char of word) {
      const letter = document.createElement('span');
      letter.textContent = char;
      box.append(letter);
    }
    return box;
  });
  head.replaceChildren(...words.flatMap((word, i) => (i ? [' ', word] : [word])));
  return words.flatMap((word) => [...word.children] as HTMLElement[]);
}

/**
 * Every heading hops in letter by letter, leans with the scrolling, and swells under the pointer
 * like the line of a sound wave.
 */
export function startHeads(heads: HTMLElement[]): void {
  const all = heads.map((head) => ({
    head,
    letters: split(head).map((element): Letter => ({ element, x: 0, y: 0, up: 0 })),
    size: 1,
    since: 0,
    still: false,
  }));

  stage.onSize(() => {
    for (const one of all) {
      const from = one.head.getBoundingClientRect();
      one.size = Number.parseFloat(getComputedStyle(one.head).fontSize);
      one.still = false;
      for (const letter of one.letters) {
        letter.element.style.transform = '';
        const box = letter.element.getBoundingClientRect();
        letter.x = box.x + box.width / 2 - from.x;
        letter.y = box.y + box.height / 2 - from.y;
      }
    }
  });

  stage.watch(document.querySelector('main')!, (_, { x, y, near, dt, height, speed }) => {
    const places = all.map(({ head }) => head.getBoundingClientRect());
    all.forEach((one, i) => {
      const { left, top, bottom } = places[i]!;
      const seen = bottom > 0 && top < height * 0.94 && !one.head.closest('[inert]');
      if (!seen) {
        if (bottom < 0 || top > height || one.head.closest('[inert]')) one.since = 0;
        if (one.since === 0 && !one.still) {
          for (const { element } of one.letters) element.style.opacity = '0';
          one.still = true;
        }
        return;
      }
      one.since += dt;
      const lean = clamp(speed * -5, -14, 14);
      const reach = one.size * 0.95;
      let moving = one.since < ARRIVE + 0.6 || Math.abs(lean) > 0.05;
      for (const letter of one.letters) {
        const [dx, dy] = [left + letter.x - x, top + letter.y - y];
        const pull = near * Math.exp(-(dx * dx + dy * dy) / (reach * reach));
        letter.up = mix(letter.up, pull, follow(dt, 0.09));
        if (letter.up > 0.002) moving = true;
      }
      if (!moving && one.still) return;
      one.still = !moving;
      one.letters.forEach(({ element, up }, n) => {
        const wait = (n / one.letters.length) * 0.4;
        const t = part(one.since, wait, wait + ARRIVE - 0.3);
        // Comes up from below, a little too far, and settles.
        const come = 1 - (1 - t) ** 3 * (1 - 1.9 * t);
        element.style.opacity = String(clamp(t * 4));
        element.style.transform = moving
          ? `translateY(${((1 - come) * 0.7 - up * 0.1).toFixed(3)}em)skewX(${lean.toFixed(1)}deg)scale(${(1 + up * 0.08).toFixed(3)},${(come * (1 + up * 0.5)).toFixed(3)})`
          : '';
      });
    });
    return undefined;
  });
}
