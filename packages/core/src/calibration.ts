import { median, TUNING } from './gestures';
import type { Calibration, FaceSample } from './types';

export type CalibrationResult =
  { ok: true; calibration: Calibration } | { ok: false; reason: 'no-face' | 'too-small' };

const MIN_SAMPLES = 8;
/** Below this the camera cannot tell the two looks apart. */
const MIN_RANGE = TUNING.minGazeThreshold / TUNING.calibratedShare;

/** Works out how far someone's gaze moves from three short recordings. */
export function calibrate(recordings: {
  centre: FaceSample[];
  down: FaceSample[];
  up: FaceSample[];
}): CalibrationResult {
  // The median drops blinks. Lids are not filtered out here, because someone whose
  // lids fall far when they look down would lose the whole recording.
  const middle = (samples: FaceSample[], read: (sample: FaceSample) => number) =>
    samples.length < MIN_SAMPLES ? null : median(samples.map(read));
  const centre = middle(recordings.centre, (s) => s.gaze);
  const lookDown = middle(recordings.down, (s) => s.gaze);
  const lookUp = middle(recordings.up, (s) => s.gaze);
  const lids = middle(recordings.down, (s) => s.closed);
  if (centre === null || lookDown === null || lookUp === null || lids === null) {
    return { ok: false, reason: 'no-face' };
  }
  const calibration = { down: lookDown - centre, up: centre - lookUp, lids };
  if (calibration.down < MIN_RANGE || calibration.up < MIN_RANGE) {
    return { ok: false, reason: 'too-small' };
  }
  return { ok: true, calibration };
}
