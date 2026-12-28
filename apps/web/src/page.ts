import { createEyes } from '@auto-scroll-reels/ui/eyes';
import { createOrbs, type Orbs } from './orbs';
import { SCENES } from './scenes';

const all = <T extends Element>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
];

/** Glass under the bar once the page moves, and a line under the part you are in. */
export function startNav(): void {
  const bar = document.querySelector<HTMLElement>('.top')!;
  const links = all<HTMLAnchorElement>('nav a[href^="#"]', bar);
  const parts = links.map((link) => document.querySelector<HTMLElement>(link.hash)!);
  const update = () => {
    bar.toggleAttribute('data-moved', scrollY > 24);
    const middle = innerHeight * 0.45;
    links.forEach((link, i) => {
      const { top, bottom } = parts[i]!.getBoundingClientRect();
      if (top < middle && bottom > middle) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', update, { passive: true });
  update();
}

/** A strip of sample reels that moves one at a time, for ever. */
class Strip {
  private readonly strip = document.createElement('div');
  private index: number;

  constructor(slot: Element, first: number) {
    this.index = first % SCENES.length;
    this.strip.className = 'strip';
    this.strip.innerHTML = [...SCENES, SCENES[0]!].map((scene) => scene.art).join('');
    slot.prepend(this.strip);
    this.place(false);
  }

  step(direction: 1 | -1): void {
    const end = SCENES.length;
    if (direction > 0 && this.index === end) this.jump(0);
    if (direction < 0 && this.index === 0) this.jump(end);
    this.index += direction;
    this.place(true);
  }

  private jump(to: number): void {
    this.index = to;
    this.place(false);
    this.strip.getBoundingClientRect();
  }

  private place(smooth: boolean): void {
    this.strip.style.transition = smooth ? '' : 'none';
    this.strip.style.transform = `translateY(${-this.index * 100}%)`;
  }
}

/** Small previews of each way to scroll. They only run while someone can see them. */
export function startCards(playing: () => boolean): void {
  const seen = new Set<Element>();
  const watch = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) seen.add(target);
        else seen.delete(target);
      }
    },
    { threshold: 0.4 },
  );

  all<HTMLElement>('[data-card]').forEach((card, order) => {
    const slot = card.querySelector('.mini');
    const strip = slot ? new Strip(slot, order) : null;
    const eyeSlot = card.querySelector<HTMLElement>('[data-eyes]');
    const eyes = eyeSlot ? createEyes(card.dataset.card === 'head' ? '#c9c4c2' : '#2a2a2a') : null;
    if (eyes) eyeSlot!.append(eyes.element);
    eyes?.set({ gaze: 0, closed: 0 });
    const word = card.querySelector('.say');
    const say = (text: string) => {
      if (word) word.textContent = text;
    };

    const acts: Record<string, (turn: number) => () => void> = {
      auto: () => () => strip!.step(1),
      eyes: (turn) => {
        const way = turn % 3 === 2 ? -1 : 1;
        eyes!.set({ gaze: -way, closed: 0 });
        return () => strip!.step(way);
      },
      head: (turn) => {
        const way = turn % 3 === 2 ? -1 : 1;
        card.dataset.tip = way > 0 ? 'up' : 'down';
        return () => strip!.step(way);
      },
      voice: (turn) => {
        const way = turn % 3 === 2 ? -1 : 1;
        say(way > 0 ? 'next' : 'back');
        return () => strip!.step(way);
      },
      like: (turn) => {
        const words = ['like', 'repost', 'confirm'];
        say(words[turn % 3]!);
        if (turn % 3 === 0) strip!.step(1);
        return () => {
          card.dataset.liked = String(turn % 3);
        };
      },
      switches: (turn) => {
        const rows = all('.switches span', card);
        return () => rows[[1, 3, 1, 3][turn % 4]!]!.toggleAttribute('data-off');
      },
    };
    const act = acts[card.dataset.card!]!;

    let turn = 0;
    const beat = () => {
      if (playing() && seen.has(card) && !document.hidden && card.dataset.beat !== 'act') {
        card.dataset.beat = 'act';
        const move = act(turn++);
        setTimeout(move, 420);
        setTimeout(() => {
          card.dataset.beat = 'rest';
          delete card.dataset.tip;
          eyes?.set({ gaze: 0, closed: 0 });
        }, 1100);
      }
    };
    setTimeout(() => setInterval(beat, 2900), order * 430);
    card.addEventListener('pointerenter', beat);
    watch.observe(card);
  });
}

/** Three steps that follow the scroll: a face, its numbers, and nothing left. */
export function startStory(): void {
  const story = document.querySelector<HTMLElement>('.story')!;
  const eyes = createEyes('#c9c4c2');
  story.querySelector('[data-eyes]')!.append(eyes.element);
  eyes.set({ gaze: 0, closed: 0 });

  // Points on the face, like the ones the model finds.
  const points: [number, number][] = [];
  for (let ring = 1; ring <= 5; ring++)
    for (let i = 0; i < 6 + ring * 4; i++) {
      const turn = (i / (6 + ring * 4)) * Math.PI * 2 + ring * 0.35;
      points.push([200 + Math.cos(turn) * ring * 19.5, 236 + Math.sin(turn) * ring * 24]);
    }
  const lines = points.flatMap(([x, y], i) =>
    points
      .slice(i + 1)
      .filter(([u, v]) => Math.hypot(u - x, v - y) < 31)
      .map(([u, v]) => `M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}`),
  );
  story.querySelector('.mesh')!.innerHTML = `<path d="${lines.join('')}"/>${points
    .map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"/>`)
    .join('')}`;

  const update = () => {
    const { top, height } = story.getBoundingClientRect();
    const done = Math.max(0, Math.min(0.999, -top / Math.max(1, height - innerHeight)));
    const step = String(1 + Math.floor(done * 3));
    if (story.dataset.step === step) return;
    story.dataset.step = step;
    eyes.set({ gaze: step === '1' ? 0 : -0.9, closed: 0 });
  };
  addEventListener('scroll', update, { passive: true });
  update();
}

/** The eyes at the end of the page look where you scroll. */
export function startEnd(): Orbs {
  const eyes = createOrbs(document.getElementById('end-eyes')!);
  let last = scrollY;
  let rest: ReturnType<typeof setTimeout> | undefined;
  addEventListener(
    'scroll',
    () => {
      eyes.set({ gaze: Math.max(-1, Math.min(1, (scrollY - last) / 24)), closed: 0 });
      last = scrollY;
      clearTimeout(rest);
      rest = setTimeout(() => eyes.set({ gaze: 0, closed: 0 }), 260);
    },
    { passive: true },
  );
  return eyes;
}
