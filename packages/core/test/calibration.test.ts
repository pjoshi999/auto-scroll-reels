import { describe, expect, it } from 'vitest';
import { calibrate } from '../src/calibration';
import type { FaceSample } from '../src/types';

const record = (gaze: number, count = 30, closed = 0): FaceSample[] =>
  Array.from({ length: count }, (_, i) => ({
    t: i * 50,
    gaze: gaze + (i % 3) * 0.01,
    pitch: 0,
    closed,
  }));

describe('calibrate', () => {
  it('measures the distance from the centre', () => {
    const result = calibrate({ centre: record(0.3), down: record(0.7), up: record(-0.1) });
    expect(result.ok && result.calibration.down).toBeCloseTo(0.4);
    expect(result.ok && result.calibration.up).toBeCloseTo(0.4);
  });

  it('says so when the camera cannot see a difference', () => {
    const result = calibrate({ centre: record(0.3), down: record(0.33), up: record(-0.1) });
    expect(result).toEqual({ ok: false, reason: 'too-small' });
  });

  it('says so when the face was missing for most of a look', () => {
    const result = calibrate({ centre: record(0.3), down: record(0.7), up: record(-0.1, 2) });
    expect(result).toEqual({ ok: false, reason: 'no-face' });
  });

  it('keeps someone whose lids drop far when they look down', () => {
    const result = calibrate({
      centre: record(0.3),
      down: record(0.7, 30, 0.78),
      up: record(-0.1),
    });
    expect(result.ok && result.calibration.lids).toBeCloseTo(0.78);
  });
});
