import type { Action } from './types';

/** What people can say. The first phrase of each list is the one we show. */
export const PHRASES: Record<Action, readonly string[]> = {
  next: [
    'next',
    'next one',
    'next reel',
    'next video',
    'skip',
    'skip this',
    'skip it',
    'scroll',
    'scroll down',
    'down',
  ],
  // "Pose" and "paws" below are what speech recognition writes for "pause".
  previous: [
    'back',
    'go back',
    'previous',
    'previous one',
    'previous reel',
    'previous video',
    'last one',
    'scroll up',
    'up',
  ],
  pause: ['pause', 'pause it', 'stop', 'stop it', 'hold on', 'pose', 'paws', 'pause this'],
  play: ['play', 'play it', 'resume', 'continue'],
  mute: ['mute', 'mute it', 'sound off'],
  unmute: ['unmute', 'unmute it', 'un mute', 'sound on'],
};

const LOOKUP = new Map<string, Action>(
  (Object.entries(PHRASES) as [Action, readonly string[]][]).flatMap(([action, phrases]) =>
    phrases.map((phrase) => [phrase, action] as const),
  ),
);

const POLITE = /^(?:ok|okay|hey|please)\s+|\s+please$/g;

/** Lower case, no punctuation, no "please". Digits stay. */
export function normalise(transcript: string): string {
  return transcript
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(POLITE, '')
    .trim();
}

/**
 * Finds the command in something that was said.
 *
 * The whole utterance has to be a command. A reel that says "what happened next
 * will surprise you" must not skip itself.
 */
export function parseCommand(transcript: string): Action | null {
  const text = normalise(transcript);
  // "next next next" is one impatient "next".
  const words = text.split(' ');
  const said = words.every((word) => word === words[0]) ? words[0]! : text;
  return LOOKUP.get(said) ?? null;
}
