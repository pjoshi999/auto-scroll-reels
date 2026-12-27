import { describe, expect, it } from 'vitest';
import { GestureDetector, thresholdsFor } from '../src/gestures';
import { DEFAULT_SETTINGS, type FaceSample, type Settings } from '../src/types';

type Pose = Partial<Omit<FaceSample, 't'>>;

const REST = { gaze: 0.29, pitch: -6, closed: 0.02 };

/** Plays poses at 20 fps with a little camera noise and collects what fires. */
class Player {
  t = 1000;
  fired: string[] = [];
  detector: GestureDetector;
  private seed = 7;

  constructor(settings: Partial<Settings> = {}) {
    this.detector = new GestureDetector({ ...DEFAULT_SETTINGS, ...settings });
  }

  private noise(size: number): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed / 2147483647 - 0.5) * 2 * size;
  }

  hold(ms: number, pose: Pose = {}): this {
    for (let elapsed = 0; elapsed < ms; elapsed += 50) {
      const base = { ...REST, ...pose };
      const gesture = this.detector.push({
        t: this.t,
        gaze: base.gaze + this.noise(0.02),
        pitch: base.pitch + this.noise(0.5),
        closed: base.closed,
      });
      if (gesture) this.fired.push(`${gesture.source}:${gesture.action}`);
      this.t += 50;
    }
    return this;
  }

  ramp(ms: number, from: Pose, to: Pose): this {
    const a = { ...REST, ...from };
    const b = { ...REST, ...to };
    for (let elapsed = 0; elapsed < ms; elapsed += 50) {
      const k = elapsed / ms;
      this.hold(50, {
        gaze: a.gaze + (b.gaze - a.gaze) * k,
        pitch: a.pitch + (b.pitch - a.pitch) * k,
      });
    }
    return this;
  }
}

// Values measured from MediaPipe, not guesses. See docs/how-it-works.md.
const EYES_DOWN = { gaze: 0.68 };
const EYES_UP = { gaze: -0.23 };
const NOD_DOWN = { pitch: 13, gaze: -0.2 };
const NOD_UP = { pitch: -19, gaze: 0.55 };

describe('GestureDetector', () => {
  it('does nothing while someone just watches', () => {
    expect(new Player().hold(60_000).fired).toEqual([]);
  });

  it('eyes up is next, eyes down is previous', () => {
    const p = new Player().hold(2000).hold(600, EYES_DOWN).hold(1500).hold(600, EYES_UP).hold(1000);
    expect(p.fired).toEqual(['eyes:previous', 'eyes:next']);
  });

  it('a nod up is next, a nod down is previous, although the eyes roll the other way', () => {
    const p = new Player().hold(2000).hold(350, NOD_DOWN).hold(1500).hold(350, NOD_UP).hold(1000);
    expect(p.fired).toEqual(['head:previous', 'head:next']);
  });

  it('a sweep from the bottom to the top is one "next"', () => {
    const p = new Player().hold(2000).hold(250, EYES_DOWN).hold(500, EYES_UP).hold(1500);
    expect(p.fired).toEqual(['eyes:next']);
  });

  it('a head that goes down to a phone is not a nod, and the eyes going along are no look', () => {
    const phone = { pitch: 14, gaze: 0.7 };
    expect(new Player().hold(2000).hold(4000, phone).hold(2000).fired).toEqual([]);
  });

  it('a nod does not fire the eyes when the head is switched off', () => {
    const p = new Player({ head: false })
      .hold(2000)
      .hold(900, NOD_DOWN)
      .hold(1500)
      .hold(900, NOD_UP);
    expect(p.hold(1000).fired).toEqual([]);
  });

  it('one long look scrolls once', () => {
    expect(new Player().hold(2000).hold(4000, EYES_UP).hold(1000).fired).toEqual(['eyes:next']);
  });

  it('ignores blinks, and gaze while the eyes are shut', () => {
    const p = new Player().hold(2000);
    for (let i = 0; i < 10; i++) p.hold(200, { closed: 0.5, gaze: 0.6 }).hold(700);
    p.hold(3000, { closed: 0.9, gaze: 0.7 }).hold(500);
    expect(p.fired).toEqual([]);
  });

  it('sees a look down through heavy lids once they were measured', () => {
    const heavy = { gaze: 0.68, closed: 0.78 };
    const calibration = { down: 0.39, up: 0.5, lids: 0.78 };
    const p = new Player({ calibration }).hold(2000).hold(600, heavy).hold(1000);
    expect(p.fired).toEqual(['eyes:previous']);
    expect(p.hold(3000, { gaze: 0.7, closed: 0.97 }).hold(500).fired).toHaveLength(1);
  });

  it('ignores a glance at the caption', () => {
    expect(new Player().hold(2000).hold(2500, { gaze: 0.41 }).hold(1000).fired).toEqual([]);
  });

  it('ignores slowly sinking into the sofa', () => {
    const p = new Player().hold(2000).ramp(4000, {}, { pitch: 8 }).hold(8000, { pitch: 8 });
    expect(p.fired).toEqual([]);
    // and the new posture is now the resting one
    p.hold(350, { pitch: 27, gaze: -0.2 }).hold(1000, { pitch: 8 });
    expect(p.fired).toEqual(['head:previous']);
  });

  it('coming back from a long look away is no gesture', () => {
    const p = new Player().hold(2000).hold(10_000, EYES_DOWN).hold(2000);
    expect(p.fired).toEqual(['eyes:previous']);
    expect(p.hold(600, EYES_UP).hold(500).fired).toEqual(['eyes:previous', 'eyes:next']);
  });

  it('learns the resting position again after the face was gone', () => {
    const p = new Player().hold(2000);
    p.t += 5000;
    p.hold(3000, { gaze: 0.7, pitch: 10 });
    expect(p.fired).toEqual([]);
  });

  it.each([
    ['down', EYES_DOWN],
    ['up', EYES_UP],
  ])('recovers when someone started out looking %s', (_, start) => {
    const p = new Player().hold(1300, start).hold(2500);
    expect(p.fired).toEqual([]);
    expect(p.hold(600, EYES_UP).hold(1500).fired).toEqual(['eyes:next']);
  });

  it('respects the switches', () => {
    const p = new Player({ eyes: false }).hold(2000).hold(600, EYES_DOWN).hold(1500);
    expect(p.fired).toEqual([]);
    expect(p.hold(350, NOD_UP).hold(500).fired).toEqual(['head:next']);
  });
});

describe('thresholdsFor', () => {
  it('gets smaller as sensitivity goes up', () => {
    const [low, mid, high] = [0, 0.5, 1].map((s) => thresholdsFor(s, null).gazeDown);
    expect(low).toBeGreaterThan(mid!);
    expect(mid).toBeGreaterThan(high!);
  });

  it('uses the measured range, but never goes down into camera noise', () => {
    const measured = thresholdsFor(0.5, { down: 0.5, up: 0.3, lids: 0.1 });
    expect(measured.gazeDown).toBeCloseTo(0.3);
    expect(measured.gazeUp).toBeCloseTo(0.18);
    expect(thresholdsFor(1, { down: 0.05, up: 0.05, lids: 0.1 }).gazeDown).toBe(0.09);
  });
});
