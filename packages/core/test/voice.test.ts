import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VoiceControl } from '../src/voice';

class FakeRecognition extends EventTarget {
  static last: FakeRecognition;
  static count = 0;
  lang = '';
  continuous = false;
  interimResults = false;
  start = vi.fn(() => this.dispatchEvent(new Event('start')));
  abort = vi.fn();

  constructor() {
    super();
    FakeRecognition.last = this;
    FakeRecognition.count += 1;
  }

  /** Reports all results so far, the way Chrome does. A trailing "." marks a final one, "/" splits guesses. */
  hear(...transcripts: string[]) {
    const results = transcripts.map((text) => {
      const guesses = text.replace('.', '').split('/');
      return Object.assign(
        guesses.map((transcript) => ({ transcript })),
        { isFinal: text.endsWith('.') },
      );
    });
    this.dispatchEvent(Object.assign(new Event('result'), { results }));
  }

  fail(error: string) {
    this.dispatchEvent(Object.assign(new Event('error'), { error }));
    this.dispatchEvent(new Event('end'));
  }
}

const track = {} as MediaStreamTrack;

describe('VoiceControl', () => {
  const onAction = vi.fn();
  const onStart = vi.fn();
  const onProblem = vi.fn();
  let voice: VoiceControl;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
    FakeRecognition.count = 0;
    voice = new VoiceControl({ onAction, onStart, onProblem });
    await voice.start(track);
  });

  afterEach(() => {
    voice.stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('hands over the echo-cancelled track and says where speech goes', () => {
    expect(FakeRecognition.last.start).toHaveBeenCalledWith(track);
    expect(onStart).toHaveBeenCalledWith('cloud');
  });

  it('acts on a settled guess, once per utterance', () => {
    const session = FakeRecognition.last;
    session.hear('next');
    expect(onAction).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    session.hear('next.');
    expect(onAction.mock.calls).toEqual([['next']]);
  });

  // In a room with any sound Chrome never ends the utterance, so the second and
  // third command used to arrive as "next previous go back" and do nothing.
  it('listens afresh after every command', () => {
    for (const said of ['next', 'next', 'previous', 'go back']) {
      FakeRecognition.last.hear(said);
      vi.advanceTimersByTime(300);
      expect(FakeRecognition.last.abort).toHaveBeenCalled();
      vi.advanceTimersByTime(100);
    }
    expect(onAction.mock.calls).toEqual([['next'], ['next'], ['previous'], ['previous']]);
    expect(FakeRecognition.count).toBe(5);
  });

  it('ends an utterance itself, and hears a command after a silence', () => {
    FakeRecognition.last.hear('so today I want to show');
    vi.advanceTimersByTime(800);
    FakeRecognition.last.hear('so today I want to show next');
    vi.advanceTimersByTime(300);
    expect(onAction.mock.calls).toEqual([['next']]);
    vi.advanceTimersByTime(100);
    FakeRecognition.last.hear('what happened next');
    vi.advanceTimersByTime(1400);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(FakeRecognition.count).toBe(3);
  });

  it('looks at the other guesses of a finished utterance', () => {
    FakeRecognition.last.hear('necks/next.');
    expect(onAction.mock.calls).toEqual([['next']]);
  });

  // The exact sequence Chrome 159 sent for one spoken "go back".
  it('goes back once when Chrome splits the phrase', () => {
    const steps: [number, string[]][] = [
      [117, ['go']],
      [468, ['go back']],
      [671, ['go', ' back']],
      [1500, ['go back.']],
    ];
    const session = FakeRecognition.last;
    for (const [ms, results] of steps) {
      session.hear(...results);
      vi.advanceTimersByTime(ms);
    }
    expect(onAction.mock.calls).toEqual([['previous']]);
  });

  it('drops a guess that turns into a sentence', () => {
    FakeRecognition.last.hear('next');
    vi.advanceTimersByTime(200);
    FakeRecognition.last.hear('next', ' week we fly');
    vi.advanceTimersByTime(1000);
    FakeRecognition.last.hear('next week we fly to Rome.');
    vi.advanceTimersByTime(1000);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('gives finished speech away first, and guesses at nothing while busy', async () => {
    let busy = false;
    const onSaid = vi.fn((said: string) => {
      busy ||= said === 'comment';
      return busy;
    });
    voice.stop();
    voice = new VoiceControl({ onAction, onStart, onProblem, onSaid, isBusy: () => busy });
    await voice.start(track);
    // "Next" acts as a guess, so nobody else is asked about it.
    FakeRecognition.last.hear('next');
    vi.advanceTimersByTime(400);
    expect(onSaid).not.toHaveBeenCalled();
    FakeRecognition.last.hear('comment.');
    vi.advanceTimersByTime(100);
    // From here on it is dictation: no command, and a short silence does not end it.
    FakeRecognition.last.hear('next');
    vi.advanceTimersByTime(1000);
    FakeRecognition.last.hear('next week');
    vi.advanceTimersByTime(1700);
    expect(onSaid.mock.calls).toEqual([['comment'], ['next week']]);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('starts again when Chrome ends the session, and stays stopped when told to', () => {
    FakeRecognition.last.fail('no-speech');
    vi.advanceTimersByTime(250);
    expect(FakeRecognition.count).toBe(2);
    voice.stop();
    FakeRecognition.last.fail('aborted');
    vi.advanceTimersByTime(20_000);
    expect(FakeRecognition.count).toBe(2);
  });

  it('gives up when the microphone is blocked', () => {
    FakeRecognition.last.fail('not-allowed');
    vi.advanceTimersByTime(20_000);
    expect(onProblem).toHaveBeenCalledWith('mic-blocked');
    expect(FakeRecognition.count).toBe(1);
  });

  it('reports lasting network trouble', () => {
    for (let i = 0; i < 3; i++) {
      FakeRecognition.last.fail('network');
      vi.advanceTimersByTime(20_000);
    }
    expect(onProblem).toHaveBeenCalledWith('offline');
  });
});
