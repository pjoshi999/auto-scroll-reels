import { parseCommand } from './commands';
import type { Action } from './types';

/** Where speech is turned into text. */
export type SpeechPlace = 'device' | 'cloud';

export type VoiceProblem = 'unsupported' | 'mic-blocked' | 'offline';

export interface VoiceHandlers {
  onAction(action: Action): void;
  onStart(place: SpeechPlace): void;
  onProblem(problem: VoiceProblem): void;
}

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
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

/**
 * Listens for commands until stopped.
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
    this.recognition?.abort();
    this.recognition = null;
  }

  private listen(Recognition: RecognitionClass, track: MediaStreamTrack): void {
    const recognition = new Recognition();
    this.recognition = recognition;
    recognition.lang = LANG;
    recognition.continuous = true;
    recognition.interimResults = true;
    if (this.place === 'device') recognition.processLocally = true;

    /** Results before this one belong to finished utterances. */
    let base = 0;
    /** Whether the current utterance already did something. One utterance, one action. */
    let acted = false;
    let guess = '';
    const act = (action: Action | null) => {
      if (!action || acted || this.stopped) return;
      acted = true;
      this.handlers.onAction(action);
    };

    recognition.addEventListener('start', () => this.handlers.onStart(this.place));
    recognition.addEventListener('result', (event) => {
      this.failures = 0;
      const results = Array.from((event as ResultEvent).results);
      for (let result = results[base]; result?.isFinal; result = results[base]) {
        clearTimeout(this.settle);
        act(parseCommand(result[0]?.transcript ?? ''));
        base += 1;
        acted = false;
        guess = '';
      }
      // Chrome splits an unfinished utterance: "go back" can arrive as "go" and " back".
      const heard = results
        .slice(base)
        .map((result) => result[0]?.transcript ?? '')
        .join(' ');
      if (heard === guess) return;
      guess = heard;
      clearTimeout(this.settle);
      const action = parseCommand(heard);
      if (action) this.settle = setTimeout(() => act(action), SETTLE_MS);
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
