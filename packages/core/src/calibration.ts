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
  const gaze = (samples: FaceSample[]) => {
    const open = samples.filter((s) => s.closed < TUNING.closedLimit);
    return open.length < MIN_SAMPLES ? null : median(open.map((s) => s.gaze));
  };
  const centre = gaze(recordings.centre);
  const lookDown = gaze(recordings.down);
  const lookUp = gaze(recordings.up);
  if (centre === null || lookDown === null || lookUp === null) {
    return { ok: false, reason: 'no-face' };
  }
  const calibration = { down: lookDown - centre, up: centre - lookUp };
  if (calibration.down < MIN_RANGE || calibration.up < MIN_RANGE) {
    return { ok: false, reason: 'too-small' };
  }
  return { ok: true, calibration };
}
