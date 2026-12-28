/** Something Auto Scroll Reels can do to the reel on screen. */
export type Action = 'next' | 'previous' | 'play' | 'pause' | 'mute' | 'unmute';

/** Which input asked for it. */
export type Source = 'eyes' | 'head' | 'voice';

/** One camera frame, reduced to the three numbers the detector needs. */
export interface FaceSample {
  /** Milliseconds, from any monotonic clock. */
  t: number;
  /** Vertical gaze inside the head. Positive is down. Roughly -1 to 1. */
  gaze: number;
  /** Head pitch in degrees. Positive is chin down. */
  pitch: number;
  /** How closed the eyes are, 0 to 1. */
  closed: number;
}

/** How far this person's gaze moves from rest, measured during setup. */
export interface Calibration {
  down: number;
  up: number;
  /** The blink score while looking down. Lids drop with the gaze, some more than others. */
  lids: number;
}

export interface Settings {
  enabled: boolean;
  eyes: boolean;
  head: boolean;
  voice: boolean;
  /** Whether voice may also like, repost, comment and send. */
  social: boolean;
  /** Goes to the next reel when one has played to its end. */
  autoNext: boolean;
  /** 0 needs big movements, 1 reacts to small ones. */
  sensitivity: number;
  calibration: Calibration | null;
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  eyes: true,
  head: true,
  voice: false,
  social: false,
  autoNext: true,
  sensitivity: 0.5,
  calibration: null,
};
