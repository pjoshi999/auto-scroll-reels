import type { Action } from '@auto-scroll-reels/core';

/** instagram.com/reels/ and the address of each reel in that feed. */
export function isReelsUrl(url: string | undefined): boolean {
  if (!url) return false;
  const { hostname, pathname } = new URL(url);
  return hostname === 'www.instagram.com' && /^\/reels(\/|$)/.test(pathname);
}

function distanceFromMiddle(element: Element): number {
  const { top, height } = element.getBoundingClientRect();
  return Math.abs(top + height / 2 - window.innerHeight / 2);
}

/** The reel in the middle of the window. */
export function currentVideo(): HTMLVideoElement | null {
  const videos = [...document.querySelectorAll('video')].filter(
    (video) => video.getBoundingClientRect().height > 200,
  );
  videos.sort((a, b) => distanceFromMiddle(a) - distanceFromMiddle(b));
  return videos[0] ?? null;
}

function scrollerOf(element: Element | null): HTMLElement | null {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight * 1.2) return node;
  }
  return null;
}

/** Instagram's buttons only have a name in the language of the page, so this is a fallback. */
function clickLabel(pattern: RegExp): boolean {
  for (const node of document.querySelectorAll('[aria-label]')) {
    if (!pattern.test(node.getAttribute('aria-label') ?? '')) continue;
    const button = node.closest<HTMLElement>('[role="button"], button');
    if (!button) continue;
    button.click();
    return true;
  }
  return false;
}

/**
 * Moves one reel.
 *
 * The feed is a scroll-snapping column where every reel is one screen high, so
 * scrolling by one screen always lands on a neighbour. That needs no labels and
 * no class names, which Instagram changes often.
 */
function step(direction: 1 | -1): boolean {
  const scroller = scrollerOf(currentVideo());
  if (scroller) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.scrollBy({
      top: direction * scroller.clientHeight,
      behavior: calm ? 'instant' : 'smooth',
    });
    return true;
  }
  return clickLabel(direction === 1 ? /next reel/i : /previous reel/i);
}

function setMuted(muted: boolean): boolean {
  // Use Instagram's own button when it can be read, so the next reel keeps the choice.
  if (clickLabel(muted ? /^audio is playing$/i : /^audio is muted$/i)) return true;
  const video = currentVideo();
  if (!video) return false;
  video.muted = muted;
  return true;
}

/** Does it, and says whether there was anything to do it to. */
export function perform(action: Action): boolean {
  switch (action) {
    case 'next':
      return step(1);
    case 'previous':
      return step(-1);
    case 'mute':
    case 'unmute':
      return setMuted(action === 'mute');
    case 'pause':
    case 'play': {
      const video = currentVideo();
      if (!video) return false;
      if (action === 'pause') video.pause();
      else void video.play().catch(() => {});
      return true;
    }
  }
}
