/** A finished reel may report it twice: once as "ended" and once by starting over. */
const TWICE_MS = 1500;

/** Calls back when a video has played to its end. */
export function onVideoEnd(listener: (video: HTMLVideoElement) => void): void {
  const last = new WeakMap<HTMLVideoElement, number>();
  let quietUntil = 0;
  const ended = (video: HTMLVideoElement) => {
    if (performance.now() < quietUntil) return;
    quietUntil = performance.now() + TWICE_MS;
    listener(video);
  };
  // Media events do not bubble, but they can be caught on the way down.
  const on = (type: string, handler: (video: HTMLVideoElement) => void) =>
    document.addEventListener(
      type,
      ({ target }) => target instanceof HTMLVideoElement && handler(target),
      true,
    );
  on('ended', ended);
  // A looping video never ends. It jumps from the last moment to the first.
  on('timeupdate', (video) => {
    const { currentTime, duration } = video;
    const before = last.get(video) ?? 0;
    last.set(video, currentTime);
    if (duration > 2 && before > duration - 0.8 && currentTime < 0.8) ended(video);
  });
}

/** Someone is reading comments, typing or choosing a person. The reel should stay. */
export function isOccupied(): boolean {
  const { activeElement } = document;
  const typing =
    activeElement instanceof HTMLElement &&
    (activeElement.isContentEditable || /^(INPUT|TEXTAREA)$/.test(activeElement.tagName));
  const open = [...document.querySelectorAll('[role="dialog"]')].some(
    (dialog) => dialog.getBoundingClientRect().height > 0,
  );
  return typing || open;
}
