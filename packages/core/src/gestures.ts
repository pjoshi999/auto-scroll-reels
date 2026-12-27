import type { Calibration, FaceSample, Settings, Source } from './types';

/** Tuning constants. Times are in milliseconds, angles in degrees. */
export const TUNING = {
  /** Frames collected before the first resting position is known. */
  warmupMs: 900,
  /** Time spent there before that position is trusted and gestures can fire. */
  confirmMs: 800,
  /** An untrusted position is replaced this soon, for someone who started out looking away. */
  unconfirmedRelearnMs: 1200,
  /** Gaze change that counts as looking away, before sensitivity. */
  gazeUpThreshold: 0.18,
  gazeDownThreshold: 0.24,
  /** With a calibration, the share of the person's own range that counts. */
  calibratedShare: 0.6,
  /** A gaze threshold below this would fire on camera noise. */
  minGazeThreshold: 0.09,
  /** Longer than a blink (100 to 300 ms), shorter than feels slow. */
  gazeUpHoldMs: 320,
  /** People glance down much more often than up, so down has to be meant. */
  gazeDownHoldMs: 480,
  /** Head pitch change that counts as a nod, before sensitivity. */
  pitchThreshold: 9,
  pitchHoldMs: 100,
  /** A nod is quick. Slower than this is someone changing posture. */
  nodRiseMs: 600,
  /** A nod comes back this soon. A head that stays down is looking at a phone. */
  nodReturnMs: 900,
  /** Above this the eyes are shut and gaze means nothing. */
  closedLimit: 0.7,
  /** Room above someone's own lowered lids before the eyes count as shut. */
  lidMargin: 0.12,
  maxClosedLimit: 0.95,
  /** The head tipping this far means the eyes are only following or balancing it. */
  stillPitch: 3.5,
  /** Fraction of the threshold that counts as back at rest. */
  releaseShare: 0.5,
  releaseHoldMs: 140,
  cooldownMs: 700,
  /** How fast the resting position follows small drifts. */
  driftMs: 5000,
  /** After this long away from rest, the new position becomes the resting one. */
  relearnMs: 6000,
  /** A gap this long means the face left the picture. */
  gapMs: 1500,
  smoothingMs: 60,
} as const;

export interface Thresholds {
  gazeDown: number;
  gazeUp: number;
  pitch: number;
  closed: number;
}

/** 0 → 1.5x the movement, 0.5 → 1x, 1 → 0.6x. */
function sensitivityScale(sensitivity: number): number {
  const s = Math.min(1, Math.max(0, sensitivity));
  return s < 0.5 ? 1.5 - s : 1.4 - 0.8 * s;
}

export function thresholdsFor(sensitivity: number, calibration: Calibration | null): Thresholds {
  const scale = sensitivityScale(sensitivity);
  const gaze = (range: number | undefined, average: number) =>
    Math.max(
      TUNING.minGazeThreshold,
      (range === undefined ? average : range * TUNING.calibratedShare) * scale,
    );
  return {
    gazeDown: gaze(calibration?.down, TUNING.gazeDownThreshold),
    gazeUp: gaze(calibration?.up, TUNING.gazeUpThreshold),
    pitch: TUNING.pitchThreshold * scale,
    closed: Math.min(
      TUNING.maxClosedLimit,
      Math.max(TUNING.closedLimit, (calibration?.lids ?? 0) + TUNING.lidMargin),
    ),
  };
}

export interface Gesture {
  action: 'next' | 'previous';
  source: Extract<Source, 'eyes' | 'head'>;
}

export interface DetectorState {
  /** False until the resting position is known. */
  ready: boolean;
  /** Where gaze is between up (-1) and down (1), 1 being the trigger point. */
  gaze: number;
  pitch: number;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

interface Rest {
  gaze: number;
  pitch: number;
}

/**
 * Turns face samples into "next" and "previous".
 *
 * Up is next and down is previous, for eyes and head alike, the way a finger
 * swipes the feed.
 *
 * Everything is measured against a resting position that is learned and slowly
 * followed, so it works at any camera angle. A gesture has to leave rest, hold,
 * and come back before another one counts, which is what stops one long look
 * from skipping five reels.
 */
export class GestureDetector {
  private thresholds: Thresholds;
  private rest: Rest | null = null;
  /** The resting position before the last relearn, in case the person goes back to it. */
  private previousRest: Rest | null = null;
  private warmup: FaceSample[] = [];
  private smooth: { gaze: number; pitch: number } | null = null;
  private lastT = Number.NEGATIVE_INFINITY;

  private gazeSince = 0;
  private gazeSide = 0;
  private pitchSince = 0;
  private pitchSide = 0;
  /** A tip of the head that is a nod if it comes back in time. */
  private nod: { side: number; since: number } | null = null;
  private restSince: number | null = null;
  private awaySince: number | null = null;
  private lastRestT = 0;
  /** Time spent at the resting position, up to confirmMs. */
  private restedMs = 0;
  private armed = true;
  private quietUntil = 0;

  constructor(private settings: Pick<Settings, 'eyes' | 'head' | 'sensitivity' | 'calibration'>) {
    this.thresholds = thresholdsFor(settings.sensitivity, settings.calibration);
  }

  update(settings: Pick<Settings, 'eyes' | 'head' | 'sensitivity' | 'calibration'>): void {
    this.settings = settings;
    this.thresholds = thresholdsFor(settings.sensitivity, settings.calibration);
  }

  /** Forget the resting position and learn it again from the next frames. */
  recenter(): void {
    this.rest = null;
    this.previousRest = null;
    this.warmup = [];
    this.smooth = null;
    this.gazeSide = 0;
    this.pitchSide = 0;
    this.nod = null;
    this.restSince = null;
    this.awaySince = null;
    this.armed = true;
  }

  get state(): DetectorState {
    if (!this.rest || !this.smooth) return { ready: false, gaze: 0, pitch: 0 };
    const gaze = this.smooth.gaze - this.rest.gaze;
    return {
      ready: true,
      gaze: gaze / (gaze > 0 ? this.thresholds.gazeDown : this.thresholds.gazeUp),
      pitch: (this.smooth.pitch - this.rest.pitch) / this.thresholds.pitch,
    };
  }

  push(sample: FaceSample): Gesture | null {
    const { t } = sample;
    if (t - this.lastT > TUNING.gapMs) this.recenter();
    const dt = Math.max(0, Math.min(t - this.lastT, 200));
    this.lastT = t;

    if (!this.rest) {
      if (sample.closed < this.thresholds.closed) this.warmup.push(sample);
      const first = this.warmup[0];
      if (first && t - first.t >= TUNING.warmupMs && this.warmup.length >= 5) {
        this.rest = {
          gaze: median(this.warmup.map((s) => s.gaze)),
          pitch: median(this.warmup.map((s) => s.pitch)),
        };
        this.warmup = [];
        this.smooth = { ...this.rest };
        this.lastRestT = t;
        this.restedMs = 0;
      }
      return null;
    }

    const smooth = this.smooth ?? { gaze: sample.gaze, pitch: sample.pitch };
    const k = 1 - Math.exp(-dt / TUNING.smoothingMs);
    const eyesOpen = sample.closed < this.thresholds.closed;
    if (eyesOpen) smooth.gaze += (sample.gaze - smooth.gaze) * k;
    smooth.pitch += (sample.pitch - smooth.pitch) * k;
    this.smooth = smooth;

    const { gazeDown, gazeUp, pitch: pitchLimit } = this.thresholds;
    const rest = this.rest;
    const dGaze = smooth.gaze - rest.gaze;
    const dPitch = smooth.pitch - rest.pitch;

    const confirmed = this.restedMs >= TUNING.confirmMs;
    const share = TUNING.releaseShare;
    const nearRest = (r: Rest) => {
      const g = smooth.gaze - r.gaze;
      return (
        g < gazeDown * share &&
        g > -gazeUp * share &&
        Math.abs(smooth.pitch - r.pitch) < pitchLimit * share
      );
    };

    if (nearRest(rest)) {
      this.restSince ??= t;
      this.awaySince = null;
      this.lastRestT = t;
      this.restedMs += dt;
      const drift = 1 - Math.exp(-dt / TUNING.driftMs);
      if (eyesOpen) rest.gaze += dGaze * drift;
      rest.pitch += dPitch * drift;
      if (t - this.restSince >= TUNING.releaseHoldMs) this.armed = true;
    } else {
      this.restSince = null;
      this.awaySince ??= t;
      if (this.previousRest && nearRest(this.previousRest)) {
        // They were looking at something else for a while and have come back.
        this.rest = this.previousRest;
        this.previousRest = null;
        this.awaySince = null;
        this.gazeSide = 0;
        this.pitchSide = 0;
        this.armed = false;
        return null;
      }
      const patience = confirmed ? TUNING.relearnMs : TUNING.unconfirmedRelearnMs;
      if (t - this.awaySince >= patience) {
        this.previousRest = confirmed ? { ...rest } : null;
        this.rest = { gaze: smooth.gaze, pitch: smooth.pitch };
        this.awaySince = null;
        this.gazeSide = 0;
        this.pitchSide = 0;
        this.armed = false;
        return null;
      }
    }

    // The head: a quick tip past the threshold and back.
    const pitchSide = dPitch > pitchLimit ? 1 : dPitch < -pitchLimit ? -1 : 0;
    if (pitchSide !== this.pitchSide) {
      this.pitchSide = pitchSide;
      this.pitchSince = t;
    }
    const quick = this.pitchSince - this.lastRestT <= TUNING.nodRiseMs;
    if (pitchSide !== 0 && quick && t - this.pitchSince >= TUNING.pitchHoldMs) {
      this.nod ??= { side: pitchSide, since: this.pitchSince };
    }
    let nodded = 0;
    if (this.nod) {
      const inTime = t - this.nod.since <= TUNING.nodReturnMs;
      const back = Math.abs(dPitch) < pitchLimit * share;
      if (back && inTime) nodded = this.nod.side;
      if (back || !inTime) this.nod = null;
    }

    // The eyes: a longer look with the head still. When the head tips, the eyes
    // roll the other way to stay on the screen, or go along to look at a phone.
    let gazeSide = dGaze > gazeDown ? 1 : dGaze < -gazeUp ? -1 : 0;
    if (!eyesOpen || Math.abs(dPitch) > TUNING.stillPitch) gazeSide = 0;
    if (gazeSide !== this.gazeSide) {
      this.gazeSide = gazeSide;
      this.gazeSince = t;
    }
    const holdMs = gazeSide > 0 ? TUNING.gazeDownHoldMs : TUNING.gazeUpHoldMs;
    const looked = gazeSide !== 0 && t - this.gazeSince >= holdMs ? gazeSide : 0;

    if (!confirmed || !this.armed || t < this.quietUntil) return null;

    let gesture: Gesture | null = null;
    if (this.settings.head && nodded) {
      gesture = { action: nodded > 0 ? 'previous' : 'next', source: 'head' };
    } else if (this.settings.eyes && looked) {
      gesture = { action: looked > 0 ? 'previous' : 'next', source: 'eyes' };
    }
    if (gesture) {
      this.armed = false;
      this.restSince = null;
      this.quietUntil = t + TUNING.cooldownMs;
    }
    return gesture;
  }
}
