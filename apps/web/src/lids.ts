import { calm } from './show/stage';

/**
 * The page is seen through an eye: it opens when the page is ready, and blinks on the way to
 * another place.
 */
const lids = [...document.querySelectorAll<HTMLElement>('.lids i')];

function move(shut: boolean, ms: number): Promise<unknown> {
  return Promise.all(
    lids.map((lid, i) => {
      const away = `translateY(${i ? 105 : -105}%)`;
      const steps = [{ transform: away }, { transform: 'none' }];
      if (!shut) steps.reverse();
      const easing = shut ? 'cubic-bezier(0.5, 0, 0.8, 0.6)' : 'cubic-bezier(0.2, 0.7, 0.2, 1)';
      return lid.animate(steps, { duration: ms, easing, fill: 'forwards' }).finished;
    }),
  );
}

const layer = document.querySelector<HTMLElement>('.lids')!;

export async function openLids(): Promise<void> {
  layer.classList.add('ready');
  if (!calm) await move(false, 700);
  layer.hidden = true;
}

/** Blinks, and calls `then` while the eye is shut. */
export async function blink(then: () => void): Promise<void> {
  layer.hidden = false;
  await move(true, 190);
  then();
  // Two frames, so the new place is drawn before the eye opens again.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await move(false, 420);
  layer.hidden = true;
}
