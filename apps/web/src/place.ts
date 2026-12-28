import { stage } from './show/stage';

/** A part of the page, how far into it (0 to 1), and whether that was in the show. */
interface Place {
  part: number;
  far: number;
  show: boolean;
}

// The browser would look for the place too early: the show makes the page three times as long.
history.scrollRestoration = 'manual';

const parts = [...document.querySelectorAll<HTMLElement>('main > section, .bottom')];
const inShow = () => document.documentElement.classList.contains('show');

export function here(): Place {
  const boxes = parts.map((part) => part.getBoundingClientRect());
  const part = Math.max(
    0,
    boxes.findLastIndex(({ top }) => top < 1),
  );
  const { top, height } = boxes[part]!;
  return { part, far: -top / height, show: inShow() };
}

function go({ part, far, show }: Place): void {
  const element = parts[part];
  if (!element) return;
  const { top, height } = element.getBoundingClientRect();
  // The still page has the same parts, but they are shorter.
  const same = show === inShow() || (part === 0 && far < 0.2);
  const rest = Number(element.style.getPropertyValue('--rest')) * innerHeight;
  scrollTo(0, scrollY + top + (same ? far * height : rest));
}

/** Goes to where someone was before a refresh, or to the part the address names. */
function arrive(otherwise: Place): void {
  const saved = history.state as Place | null;
  const named = document.getElementById(location.hash.slice(1));
  if (saved || !named) go(saved ?? otherwise);
  else named.scrollIntoView();
  stage.snap();
}

/** Finds the place once the page has its final height, and remembers it from then on. */
export function keepPlace(before: Place): void {
  arrive(before);
  const back = () => arrive({ part: 0, far: 0, show: inShow() });
  addEventListener('popstate', back);
  // Safari keeps the whole page for the way back, but not the place.
  addEventListener('pageshow', (event) => event.persisted && back());
  let waiting = false;
  const save = () => {
    waiting = false;
    history.replaceState(here(), '');
  };
  addEventListener(
    'scroll',
    () => {
      if (!waiting) setTimeout(save, 300);
      waiting = true;
    },
    { passive: true },
  );
}
