import type { Action, EngineStatus, Settings, Source } from '@auto-scroll-reels/core';

const ACTIONS: Record<Action, string> = {
  next: 'Next reel',
  previous: 'Previous reel',
  play: 'Playing',
  pause: 'Paused',
  mute: 'Sound off',
  unmute: 'Sound on',
};

const SOURCES: Record<Source, string> = { eyes: 'eyes', head: 'head', voice: 'voice' };

export const describeAction = (action: Action, source: Source) =>
  `${ACTIONS[action]} (${SOURCES[source]})`;

export interface StatusLine {
  text: string;
  tone: 'on' | 'wait' | 'problem' | 'off';
  /** The setup page can fix this one. */
  setup?: true;
}

/** One line that says what Auto Scroll Reels is doing, worst news first. */
export function describeStatus(
  settings: Settings,
  status: EngineStatus,
  /** Whether Reels is on screen, so everything is about to start. */
  onReels = false,
): StatusLine {
  if (!settings.enabled) return { text: 'Auto Scroll Reels is off', tone: 'off' };
  const { camera, voice, face } = status;
  const usesCamera = settings.eyes || settings.head;
  if (!usesCamera && !settings.voice) {
    return settings.autoNext
      ? { text: 'Auto-scroll is on', tone: 'on' }
      : { text: 'Turn on eyes, head or voice', tone: 'off' };
  }
  if (usesCamera) {
    if (camera === 'blocked')
      return { text: 'The camera is blocked', tone: 'problem', setup: true };
    if (camera === 'missing')
      return { text: 'No camera found, or another app is using it', tone: 'problem' };
    if (camera === 'failed') return { text: 'Face tracking could not start', tone: 'problem' };
  }
  if (settings.voice) {
    if (voice === 'mic-blocked')
      return { text: 'The microphone is blocked', tone: 'problem', setup: true };
    if (voice === 'unsupported')
      return { text: 'This browser has no speech recognition', tone: 'problem' };
    if (voice === 'offline')
      return { text: 'Speech recognition cannot be reached', tone: 'problem' };
  }
  if (camera === 'starting' || voice === 'starting') return { text: 'Starting', tone: 'wait' };
  if (camera === 'on' && !face) return { text: 'Your face is not in the picture', tone: 'wait' };
  const seeing = camera === 'on';
  const hearing = voice === 'device' || voice === 'cloud';
  if (seeing && hearing) return { text: 'Watching and listening', tone: 'on' };
  if (seeing) return { text: 'Watching', tone: 'on' };
  if (hearing) return { text: 'Listening', tone: 'on' };
  if (onReels) return { text: 'Starting', tone: 'wait' };
  return { text: 'Ready. Open Instagram Reels', tone: 'off' };
}
