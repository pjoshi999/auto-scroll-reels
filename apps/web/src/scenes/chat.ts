import { clamp, follow } from '../show/maths';
import { stage } from '../show/stage';

/** The questions arrive as a chat: one is asked, someone types, the answer comes. */
export function startChat(section: HTMLElement): void {
  const pairs = [...section.querySelectorAll<HTMLElement>('dl > div')].map((pair) => {
    const [ask, answer] = [pair.querySelector('dt')!, pair.querySelector('dd')!];
    const dots = document.createElement('i');
    dots.className = 'dots';
    dots.setAttribute('aria-hidden', 'true');
    dots.innerHTML = '<b></b><b></b><b></b>';
    pair.append(dots);
    for (const bubble of [ask, answer])
      bubble.addEventListener('pointerenter', () => bubble.classList.add('liked'));
    return { pair, top: 0, since: 0 };
  });
  const title = section.querySelector<HTMLElement>('h2')!;
  let sway = 0;

  stage.onSize(() => {
    for (const one of pairs) one.top = one.pair.offsetTop;
  });

  stage.watch(section, (_, { height, dt, speed }) => {
    const { top } = section.getBoundingClientRect();
    for (const one of pairs) {
      if (top + one.top < height * 0.78) one.since += dt;
      one.pair.classList.toggle('asked', one.since > 0);
      one.pair.classList.toggle('typing', one.since > 0.45 && one.since < 1.35);
      one.pair.classList.toggle('answered', one.since >= 1.35);
    }
    sway += (clamp(speed * 26, -45, 45) - sway) * follow(dt, 0.1);
    title.style.fontStretch = `${(80 + sway).toFixed(1)}%`;
    return 'light';
  });
}
