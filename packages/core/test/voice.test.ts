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

  /** Reports all results so far, the way Chrome does. A trailing "." marks a final one. */
  hear(...transcripts: string[]) {
    const results = transcripts.map((text) => ({
      0: { transcript: text.replace('.', '') },
      isFinal: text.endsWith('.'),
      length: 1,
    }));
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
    FakeRecognition.last.hear('next');
    expect(onAction).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    FakeRecognition.last.hear('next.');
    expect(onAction.mock.calls).toEqual([['next']]);
    FakeRecognition.last.hear('next.', ' next.');
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  // The exact sequence Chrome 159 sent for one spoken "go back".
  it('goes back once when Chrome splits the phrase', () => {
    const steps: [number, string[]][] = [
      [117, ['go']],
      [468, ['go back']],
      [671, ['go', ' back']],
      [1500, ['go back.']],
    ];
    for (const [ms, results] of steps) {
      FakeRecognition.last.hear(...results);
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
