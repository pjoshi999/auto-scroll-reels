import type { Action, EngineStatus, Settings, SocialStep, Source } from '@auto-scroll-reels/core';

/** Everything the parts of the extension say to each other. */
export type Message =
  /** Offscreen page → background. */
  | { type: 'engine-ready' }
  | { type: 'engine-action'; action: Action; source: Source }
  | { type: 'engine-step'; step: SocialStep }
  | { type: 'engine-status'; status: EngineStatus }
  /** Background → offscreen page. */
  | { type: 'engine-settings'; settings: Settings }
  /** Camera and microphone off, but stay ready. */
  | { type: 'engine-rest' }
  /** Instagram tab → background. */
  | { type: 'page-hello' }
  | { type: 'page-off' }
  | { type: 'page-setup' }
  /** Instagram tab → offscreen page. The open question is over. */
  | { type: 'page-flow-end' }
  /** Background → Instagram tab. */
  | { type: 'page-action'; action: Action; source: Source }
  | { type: 'page-step'; step: SocialStep }
  | { type: 'page-state'; state: PageState };

export interface PageState {
  settings: Settings;
  status: EngineStatus;
}

export const IDLE: EngineStatus = { camera: 'off', face: false, voice: 'off' };
