import { normalise } from './commands';

/** The things that need a second word before they happen. */
export type SocialKind = 'repost' | 'comment' | 'send';

/** What the page has to do next. */
export type SocialStep =
  | { do: 'like' | 'unlike' }
  | { do: 'ask'; what: SocialKind }
  | { do: 'write'; text: string }
  | { do: 'pick'; number: number }
  | { do: 'confirm' | 'cancel' };

/**
 * What speech recognition writes for "repost". It is not a word it knows well. These
 * are safe to accept because they only open the question.
 */
const REPOST = ['repost', 're post', 'report', 'reports', 'reposed', 'reposted', 'we post'];

/** The first phrase of each list is the one we show. */
const START: [readonly string[], SocialStep][] = [
  [['like', 'like it', 'like this', 'like this reel'], { do: 'like' }],
  [['unlike', 'unlike it', 'unlike this', 'un like', 'remove like'], { do: 'unlike' }],
  [[...REPOST, ...REPOST.map((word) => `${word} this`)], { do: 'ask', what: 'repost' }],
  [
    ['comment', 'add a comment', 'write a comment', 'write a command', 'leave a comment'],
    { do: 'ask', what: 'comment' },
  ],
  [['share', 'share this', 'send this', 'send this reel'], { do: 'ask', what: 'send' }],
];

/** One word for all three, because it is heard well and reels rarely say it alone. */
const CONFIRM = ['confirm', 'confirmed', 'yes confirm'];
/** Also what people will try. "Post it" is often written down as "posted". */
const CONFIRM_TOO: Record<SocialKind, readonly string[]> = {
  repost: ['repost it'],
  comment: ['post it', 'posted'],
  send: ['send it'],
};
const CANCEL = ['cancel', 'cancel it', 'cancel that', 'never mind', 'nevermind'];
const REDO = ['change it', 'try again', 'say it again'];

/** Numbers, and what speech recognition writes instead of them. */
const NUMBERS: readonly (readonly string[])[] = [
  ['1', 'one', 'won'],
  ['2', 'two', 'to', 'too'],
  ['3', 'three', 'tree'],
  ['4', 'four', 'for'],
  ['5', 'five'],
  ['6', 'six'],
  ['7', 'seven'],
  ['8', 'eight', 'ate'],
  ['9', 'nine'],
];

export function parseNumber(transcript: string): number | null {
  const said = normalise(transcript).replace(/^number /, '');
  const index = NUMBERS.findIndex((words) => words.includes(said));
  return index < 0 ? null : index + 1;
}

function tidy(transcript: string): string {
  const text = transcript.replace(/\s+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The conversation around a repost, a comment or a message.
 *
 * These are public or reach another person, so one word is never enough. Each
 * starts with a word, may need an answer, and only happens after its own
 * confirmation. Everything else that is heard in between is ignored.
 */
export class SocialFlow {
  private what: SocialKind | null = null;
  private stage: 'answer' | 'confirm' = 'confirm';

  /** Whether an answer is awaited. Nothing else may act meanwhile. */
  get busy(): boolean {
    return this.what !== null;
  }

  reset(): void {
    this.what = null;
  }

  /** Takes one finished utterance and says what to do about it, if anything. */
  hear(transcript: string): SocialStep | null {
    const said = normalise(transcript);
    if (!said) return null;
    if (this.what === null) {
      const step = START.find(([phrases]) => phrases.includes(said))?.[1] ?? null;
      if (step?.do === 'ask') {
        this.what = step.what;
        this.stage = step.what === 'repost' ? 'confirm' : 'answer';
      }
      return step;
    }
    if (CANCEL.includes(said)) {
      this.reset();
      return { do: 'cancel' };
    }
    if (this.stage === 'answer') {
      if (this.what === 'comment') {
        this.stage = 'confirm';
        return { do: 'write', text: tidy(transcript) };
      }
      const number = parseNumber(transcript);
      if (number === null) return null;
      this.stage = 'confirm';
      return { do: 'pick', number };
    }
    if (CONFIRM.includes(said) || CONFIRM_TOO[this.what].includes(said)) {
      this.reset();
      return { do: 'confirm' };
    }
    if (this.what === 'comment' && REDO.includes(said)) {
      this.stage = 'answer';
      return { do: 'ask', what: 'comment' };
    }
    return null;
  }
}
