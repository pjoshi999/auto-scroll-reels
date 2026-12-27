import { parseCommand } from './commands';
import type { Action } from './types';

/** Where speech is turned into text. */
export type SpeechPlace = 'device' | 'cloud';

export type VoiceProblem = 'unsupported' | 'mic-blocked' | 'offline';

export interface VoiceHandlers {
  onAction(action: Action): void;
  /** Gets every finished utterance first. True means it was dealt with. */
  onSaid?(transcript: string): boolean;
  /** While true, only onSaid is asked. */
  isBusy?(): boolean;
  /** A finished utterance that was no command. */
  onHeard?(transcript: string): void;
  onStart(place: SpeechPlace): void;
  onProblem(problem: VoiceProblem): void;
}

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  start(track?: MediaStreamTrack): void;
  abort(): void;
}

interface RecognitionClass {
  new (): Recognition;
  available?(options: { langs: string[]; processLocally: boolean }): Promise<string>;
  install?(options: { langs: string[]; processLocally: boolean }): Promise<boolean>;
}

interface ResultEvent extends Event {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

const LANG = 'en-US';
const LOCAL = { langs: [LANG], processLocally: true };
/** An unfinished guess has to stay the same this long before it counts. */
const SETTLE_MS = 300;
/** Words after a silence this long are a new utterance, whatever Chrome thinks. */
const GAP_MS = 700;
/** After this much silence an utterance is over. Someone dictating gets longer. */
const OVER_MS = 1300;
const OVER_BUSY_MS = 1700;
/** Pause between two sessions of our own making. */
const AGAIN_MS = 60;

function recognitionClass(): RecognitionClass | null {
  const scope = globalThis as unknown as Record<string, RecognitionClass | undefined>;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export type LocalSpeech = 'ready' | 'downloadable' | 'unavailable';

/** Whether Chrome can recognise speech on this computer, without a server. */
export async function localSpeech(): Promise<LocalSpeech> {
  try {
    const state = await recognitionClass()?.available?.(LOCAL);
    if (state === 'available') return 'ready';
    return state === 'downloadable' || state === 'downloading' ? 'downloadable' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Asks Chrome to download its on-device speech model. */
export async function installLocalSpeech(): Promise<boolean> {
  try {
    return (await recognitionClass()?.install?.(LOCAL)) ?? false;
  } catch {
    return false;
  }
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Listens for commands until stopped.
 *
 * With any sound in the room Chrome never thinks someone has finished: "next",
 * and "go back" ten seconds later, arrive as one long sentence. So this decides
 * itself when an utterance is over, and starts a new session after each one.
 *
 * The microphone track is opened with echo cancellation and handed to the
 * recogniser, which is meant to remove the reel's own sound before it is heard.
 */
export class VoiceControl {
  private recognition: Recognition | null = null;
  private stopped = true;
  private failures = 0;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private settle: ReturnType<typeof setTimeout> | undefined;
  private over: ReturnType<typeof setTimeout> | undefined;
  private place: SpeechPlace = 'cloud';

  constructor(private readonly handlers: VoiceHandlers) {}

  async start(track: MediaStreamTrack): Promise<void> {
    this.stop();
    this.stopped = false;
    const Recognition = recognitionClass();
    if (!Recognition) {
      this.handlers.onProblem('unsupported');
      return;
    }
    this.place = (await localSpeech()) === 'ready' ? 'device' : 'cloud';
    if (!this.stopped) this.listen(Recognition, track);
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.retry);
    clearTimeout(this.settle);
    clearTimeout(this.over);
    this.recognition?.abort();
    this.recognition = null;
  }

  private listen(Recognition: RecognitionClass, track: MediaStreamTrack): void {
    const recognition = new Recognition();
    this.recognition = recognition;
    recognition.lang = LANG;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 4;
    if (this.place === 'device') recognition.processLocally = true;

    /** Everything heard in this session, and the part of it that is already old. */
    let heard = '';
    let old = '';
    let changedAt = 0;
    let finished = false;

    /** Ends this session, so the next word starts with a clean slate. */
    const again = () => {
      finished = true;
      clearTimeout(this.settle);
      clearTimeout(this.over);
      if (this.stopped || this.recognition !== recognition) return;
      this.recognition = null;
      recognition.abort();
      clearTimeout(this.retry);
      this.retry = setTimeout(() => this.listen(Recognition, track), AGAIN_MS);
    };
    const finish = (said: string, guesses: string[] = [said]) => {
      if (finished || this.stopped) return;
      if (said && !this.handlers.onSaid?.(said)) {
        const action = guesses.map(parseCommand).find((found) => found !== null);
        if (action) this.handlers.onAction(action);
        else this.handlers.onHeard?.(said);
      }
      again();
    };

    recognition.addEventListener('start', () => this.handlers.onStart(this.place));
    recognition.addEventListener('result', (event) => {
      if (finished) return;
      this.failures = 0;
      const results = Array.from((event as ResultEvent).results);
      // Chrome splits an unfinished utterance: "go back" can arrive as "go" and " back".
      const text = tidy(results.map((result) => result[0]?.transcript ?? '').join(' '));
      const isFinal = results.at(-1)?.isFinal ?? false;
      const now = Date.now();
      if (text !== heard) {
        if (heard && now - changedAt > GAP_MS && !this.handlers.isBusy?.()) old = heard;
        heard = text;
        changedAt = now;
      } else if (!isFinal) return;
      const said = old && text.startsWith(`${old} `) ? text.slice(old.length + 1) : text;
      clearTimeout(this.settle);
      clearTimeout(this.over);
      if (isFinal) {
        const only = results.length === 1 && said === text ? results[0] : undefined;
        finish(said, only ? Array.from(only, (guess) => guess.transcript) : [said]);
        return;
      }
      const busy = this.handlers.isBusy?.() ?? false;
      const action = busy ? null : parseCommand(said);
      if (action) {
        this.settle = setTimeout(() => {
          if (finished || this.stopped) return;
          this.handlers.onAction(action);
          again();
        }, SETTLE_MS);
      }
      this.over = setTimeout(() => finish(said), busy ? OVER_BUSY_MS : OVER_MS);
    });
    recognition.addEventListener('error', (event) => {
      const { error } = event as Event & { error: string };
      if (error === 'not-allowed' || error === 'service-not-allowed') {
        this.stopped = true;
        this.handlers.onProblem('mic-blocked');
      } else if (error !== 'no-speech' && error !== 'aborted') {
        this.failures += 1;
        if (this.failures === 3) this.handlers.onProblem('offline');
      }
    });
    // Chrome ends a session after a while, or after silence. Start the next one.
    recognition.addEventListener('end', () => {
      if (this.stopped || this.recognition !== recognition) return;
      const wait = Math.min(250 * 2 ** this.failures, 15_000);
      this.retry = setTimeout(() => this.listen(Recognition, track), wait);
    });

    try {
      recognition.start(track);
    } catch {
      this.handlers.onProblem('unsupported');
    }
  }
}
