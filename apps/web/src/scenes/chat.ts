import { clamp, follow } from '../show/maths';
import { stage } from '../show/stage';

/** Seconds between a question and its answer. */
const ANSWERED = 1.1;
/** How wide the letters of the title are at rest. */
const STRETCH = 80;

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
  /** On a phone the title stands above the chat instead of next to it. */
  let above = false;

  stage.onSize(() => {
    above = stage.frame.width < 900;
    // One line more or less must not push the chat around.
    title.style.fontStretch = `${STRETCH}%`;
    title.style.height = '';
    if (above) title.style.height = `${title.offsetHeight}px`;
    for (const one of pairs) one.top = one.pair.offsetTop;
  });

  stage.watch(section, (_, { height, dt, speed }) => {
    const { top } = section.getBoundingClientRect();
    for (const one of pairs) {
      // How far up the screen the question is. Whoever scrolls on does not have to wait.
      const up = 0.8 - (top + one.top) / height;
      if (up > 0) one.since = Math.max(one.since + dt, (up / 0.3) * ANSWERED);
      one.pair.classList.toggle('asked', one.since > 0);
      one.pair.classList.toggle('typing', one.since > 0.3 && one.since < ANSWERED);
      one.pair.classList.toggle('answered', one.since >= ANSWERED);
    }
    const goal = above ? Math.max(-20, -Math.abs(speed) * 26) : clamp(speed * 26, -45, 45);
    sway += (goal - sway) * follow(dt, 0.1);
    title.style.fontStretch = `${(STRETCH + sway).toFixed(1)}%`;
    return 'light';
  });
}
