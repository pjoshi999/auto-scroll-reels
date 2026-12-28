import type { SocialKind, SocialStep } from '@auto-scroll-reels/core';
import { currentVideo } from './reels';

export interface Choice {
  label: string;
  onClick(): void;
}

/** What this needs from the label on the page. */
export interface SocialUi {
  ask(text: string, choices: Choice[]): void;
  tell(text: string): void;
  number(elements: HTMLElement[]): void;
}

interface Flow {
  what: SocialKind;
  path: string;
  video: HTMLVideoElement;
  /** Whether Auto Scroll Reels stopped the reel and owes it a restart. */
  resume: boolean;
  /** True once everything is in place and only the last word is missing. */
  ready: boolean;
  opened: boolean;
  draft: string;
  people: HTMLElement[];
  person: string;
}

const NEEDS_ENGLISH = 'Set Instagram to English to use this';
const MAX_PEOPLE = 9;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function until<T>(read: () => T | null | false | undefined, ms: number): Promise<T | null> {
  for (const end = performance.now() + ms; performance.now() < end; await wait(60)) {
    const value = read();
    if (value) return value;
  }
  return null;
}

const plain = (text: string | null | undefined) =>
  (text ?? '').replace(/[\s\u200b\ufeff]+/g, ' ').trim();

const buttonOf = (node: Element | undefined) =>
  node?.closest<HTMLElement>('[role="button"], button') ?? null;

/**
 * A button of the reel on screen, by its exact name.
 *
 * Comments have like buttons too, and so do the reels above and below. So it
 * only looks beside this one video, and gives up unless exactly one fits.
 */
function reelButton(video: HTMLVideoElement, name: string): HTMLElement | null {
  let reel: Element | null = video.parentElement;
  while (reel?.querySelector('svg[aria-label="Comment"], svg[aria-label="Share"]') === null) {
    reel = reel.parentElement;
  }
  if (reel?.querySelectorAll('video').length !== 1) return null;
  const { top, bottom } = video.getBoundingClientRect();
  const found = [...reel.querySelectorAll('svg[aria-label]')].filter((icon) => {
    const box = icon.getBoundingClientRect();
    const beside = box.height > 0 && box.top >= top && box.bottom <= bottom;
    return beside && icon.getAttribute('aria-label') === name && !icon.closest('[role="dialog"]');
  });
  return found.length === 1 ? buttonOf(found[0]) : null;
}

const dialogs = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')];

/** The comment box. Instagram swaps the plain field for an editor on focus, so always ask again. */
function commentBox(): HTMLElement | null {
  for (const dialog of dialogs()) {
    for (const box of dialog.querySelectorAll<HTMLElement>('input, [role="textbox"]')) {
      const name = box.getAttribute('aria-label') ?? box.getAttribute('placeholder') ?? '';
      if (/^add a comment/i.test(name)) return box;
    }
  }
  return null;
}

const textIn = (box: HTMLElement | null) =>
  plain(box instanceof HTMLInputElement ? box.value : box?.textContent);

function shareWindow(): HTMLElement | null {
  return dialogs().find((dialog) => dialog.querySelector('input[placeholder="Search"]')) ?? null;
}

function textButton(dialog: HTMLElement | null | undefined, text: string): HTMLElement | null {
  const found = [
    ...(dialog?.querySelectorAll<HTMLElement>('[role="button"], button') ?? []),
  ].filter((button) => plain(button.textContent) === text);
  return found.length === 1 ? found[0]! : null;
}

const close = (dialog: HTMLElement | null | undefined) =>
  buttonOf(dialog?.querySelector('svg[aria-label="Close"]') ?? undefined)?.click();

/** The people in the share window that can be seen in full, in reading order. */
function peopleIn(dialog: HTMLElement): HTMLElement[] {
  return [...dialog.querySelectorAll<HTMLElement>('[role="button"]')]
    .filter((tile) => {
      if (!tile.querySelector('img') || !nameOf(tile)) return false;
      const { left, top, width, height } = tile.getBoundingClientRect();
      const inSight = (y: number) => {
        const hit = document.elementFromPoint(left + width / 2, y);
        return hit !== null && tile.contains(hit);
      };
      return height > 0 && inSight(top + 4) && inSight(top + height - 4);
    })
    .slice(0, MAX_PEOPLE);
}

function nameOf(tile: HTMLElement): string {
  const label = [...tile.querySelectorAll('span')].find(
    (span) => span.childElementCount === 0 && plain(span.textContent),
  );
  return plain(label?.textContent);
}

async function empty(box: HTMLElement): Promise<void> {
  box.focus();
  await wait(80);
  const editor = commentBox();
  if (!editor || !textIn(editor)) return;
  getSelection()?.selectAllChildren(editor);
  // The editor learns about the selection a moment later, and only listens to keys.
  await wait(80);
  const key = { key: 'Backspace', code: 'Backspace', keyCode: 8, which: 8 };
  editor.dispatchEvent(new KeyboardEvent('keydown', { ...key, bubbles: true, cancelable: true }));
  await wait(120);
}

/**
 * Likes, reposts, comments and sends on the reel on screen.
 *
 * The rules: never act on another reel than the one it started on, never press
 * a button it is not sure about, never press twice, and only claim what the page shows.
 */
export class Social {
  private flow: Flow | null = null;
  private queue: Promise<void> = Promise.resolve();
  private acting = false;

  constructor(
    private readonly ui: SocialUi,
    /** Tells the listener that the question is over. */
    private readonly onEnd: () => void,
  ) {
    setInterval(() => {
      if (this.flow && !this.acting && !this.sameReel(this.flow))
        void this.handle({ do: 'cancel' });
    }, 250);
  }

  /** While true, scrolling and every other command has to wait. */
  get busy(): boolean {
    return this.flow !== null;
  }

  handle(step: SocialStep): Promise<void> {
    this.queue = this.queue
      .then(() => this.run(step))
      .catch((error) => {
        console.error('Auto Scroll Reels could not finish', error);
        return this.end('Something went wrong. Nothing more was pressed');
      });
    return this.queue;
  }

  private async run(step: SocialStep): Promise<void> {
    if (step.do === 'like' || step.do === 'unlike') return this.like(step.do === 'like');
    if (step.do === 'ask') return this.ask(step.what);
    const { flow } = this;
    if (!flow) return;
    if (step.do === 'cancel') return this.cancel(flow);
    if (!this.sameReel(flow)) return this.end('The reel changed, so nothing was done');
    if (step.do === 'write') return this.write(flow, step.text);
    if (step.do === 'pick') return this.pick(flow, step.number);
    if (!flow.ready) return this.end('That was not ready yet, so nothing was done');
    flow.ready = false;
    this.acting = true;
    try {
      if (flow.what === 'repost') await this.repost(flow);
      else if (flow.what === 'comment') await this.post(flow);
      else await this.send(flow);
    } finally {
      this.acting = false;
    }
  }

  private sameReel(flow: Flow): boolean {
    return (
      location.pathname === flow.path &&
      currentVideo() === flow.video &&
      document.visibilityState === 'visible'
    );
  }

  private async like(on: boolean): Promise<void> {
    const video = currentVideo();
    if (this.flow || !video) return;
    const [from, to] = on ? ['Like', 'Unlike'] : ['Unlike', 'Like'];
    const button = reelButton(video, from);
    if (!button) {
      if (reelButton(video, to)) return this.ui.tell(on ? 'Already liked' : 'Not liked');
      return this.ui.tell(this.missing('like'));
    }
    button.click();
    const changed = await until(() => reelButton(video, to), 2000);
    if (changed) this.ui.tell(on ? 'Liked' : 'Like removed');
    else this.ui.tell('Instagram did not confirm that. Check the heart');
  }

  private async ask(what: SocialKind): Promise<void> {
    if (this.flow) {
      // "Change it": the box is open and holds the first try.
      if (what === 'comment' && this.flow.what === what) {
        this.flow.ready = false;
        this.prompt('Say your comment again');
      }
      return;
    }
    const video = currentVideo();
    if (!video) return this.onEnd();
    const name = { repost: 'Repost', comment: 'Comment', send: 'Share' }[what];
    const button = reelButton(video, name);
    const flow: Flow = {
      what,
      video,
      path: location.pathname,
      resume: !video.paused,
      ready: false,
      opened: false,
      draft: '',
      people: [],
      person: '',
    };
    this.flow = flow;
    if (!button) return this.end(this.missing(name.toLowerCase()));
    // Silence, so the reel cannot answer for the person.
    video.pause();

    if (what === 'repost') {
      flow.ready = true;
      return this.prompt('Repost this to your followers? Say “confirm” or “cancel”', 'Confirm');
    }
    if (what === 'comment') {
      if (!commentBox()) {
        button.click();
        flow.opened = true;
      }
      const box = await until(commentBox, 5000);
      if (!box) return this.end('The comment box did not open');
      if (textIn(box))
        return this.end('There is already a comment in the box. Finish that one first');
      return this.prompt('Say your comment');
    }
    if (shareWindow()) return this.end('The share window was already open. Close it first');
    button.click();
    flow.opened = true;
    const dialog = await until(shareWindow, 5000);
    if (!dialog) return this.end('The share window did not open');
    let count = 0;
    // People load one by one. Wait for the list to stop growing.
    const people = await until(() => {
      const now = peopleIn(dialog);
      const settled = now.length > 0 && now.length === count;
      count = now.length;
      return settled && now;
    }, 5000);
    if (!people) return this.end('Instagram showed nobody to send to');
    flow.people = people;
    this.ui.number(people);
    this.prompt('Who gets it? Say a number');
  }

  private async write(flow: Flow, text: string): Promise<void> {
    if (flow.what !== 'comment') return;
    const before = commentBox();
    if (!before) return this.end('The comment box closed');
    const old = textIn(before);
    if (old && old !== flow.draft)
      return this.end('You changed the comment, so it is yours to post');
    if (old) await empty(before);
    before.focus();
    await wait(120);
    const box = commentBox();
    if (!box || textIn(box)) return this.end('The comment box could not be emptied');
    box.focus();
    document.execCommand('insertText', false, text);
    flow.draft = plain(text);
    const written = await until(() => textIn(commentBox()) === flow.draft, 1500);
    if (!written) return this.end('The comment could not be typed. Nothing was posted');
    flow.ready = true;
    this.prompt(`“${text}” Say “confirm”, “change it” or “cancel”`, 'Confirm');
  }

  private async pick(flow: Flow, number: number): Promise<void> {
    const tile = flow.people[number - 1];
    if (flow.what !== 'send') return;
    if (!tile?.isConnected) return this.end(`There is no number ${number}. Nothing was sent`);
    flow.person = nameOf(tile);
    this.ui.number([]);
    tile.click();
    if (!(await until(() => textButton(shareWindow(), 'Send'), 3000))) {
      return this.end(
        'Auto Scroll Reels found no send button. Check the share window yourself',
        false,
      );
    }
    flow.ready = true;
    this.prompt(`Send it to ${flow.person}? Say “confirm” or “cancel”`, 'Confirm');
  }

  private async repost(flow: Flow): Promise<void> {
    const button = reelButton(flow.video, 'Repost');
    if (!button) return this.end('The repost button is gone. Nothing was reposted');
    button.click();
    const changed = await until(() => !reelButton(flow.video, 'Repost'), 4000);
    this.end(changed ? 'Reposted' : 'Instagram did not confirm the repost. Check the reel');
  }

  private async post(flow: Flow): Promise<void> {
    const box = commentBox();
    const button = textButton(box?.closest<HTMLElement>('[role="dialog"]'), 'Post');
    if (textIn(box) !== flow.draft) return this.end('The comment changed, so it was not posted');
    if (!button) return this.end('Auto Scroll Reels found no post button. Nothing was posted');
    button.click();
    const gone = await until(() => commentBox() && !textIn(commentBox()), 6000);
    if (gone) return this.end('Comment posted');
    this.end('Instagram did not confirm the comment. Check the list', false);
  }

  private async send(flow: Flow): Promise<void> {
    const button = textButton(shareWindow(), 'Send');
    if (!button) return this.end('The send button is gone. Nothing was sent');
    button.click();
    const closed = await until(() => !shareWindow(), 6000);
    if (closed) return this.end(`Sent to ${flow.person}`);
    this.end('Instagram did not confirm the message. Check your messages', false);
  }

  private async cancel(flow: Flow): Promise<void> {
    if (flow.what === 'comment') {
      const box = commentBox();
      // Instagram keeps drafts. Remove Auto Scroll Reels's own, never one the person changed.
      if (box && flow.draft && textIn(box) === flow.draft) await empty(box);
    }
    this.end('Cancelled');
  }

  private prompt(text: string, confirm?: string): void {
    const choices: Choice[] = [
      { label: 'Cancel', onClick: () => void this.handle({ do: 'cancel' }) },
    ];
    if (confirm) {
      choices.unshift({ label: confirm, onClick: () => void this.handle({ do: 'confirm' }) });
    }
    this.ui.ask(text, choices);
  }

  private missing(name: string): string {
    return document.documentElement.lang.startsWith('en')
      ? `This reel has no ${name} button`
      : NEEDS_ENGLISH;
  }

  /** Puts the page back and says how it went. */
  private end(text: string, tidy = true): void {
    const { flow } = this;
    this.flow = null;
    this.ui.number([]);
    this.ui.tell(text);
    this.onEnd();
    if (!flow) return;
    if (tidy && flow.opened) {
      close(
        flow.what === 'comment'
          ? commentBox()?.closest<HTMLElement>('[role="dialog"]')
          : shareWindow(),
      );
    }
    if (flow.resume && currentVideo() === flow.video) void flow.video.play().catch(() => {});
  }
}
