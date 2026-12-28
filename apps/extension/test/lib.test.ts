import { DEFAULT_SETTINGS } from '@auto-scroll-reels/core';
import { describe, expect, it } from 'vitest';
import { IDLE } from '../lib/messages';
import { isReelsUrl } from '../lib/reels';
import { describeStatus } from '../lib/words';

describe('isReelsUrl', () => {
  it.each([
    'https://www.instagram.com/reels',
    'https://www.instagram.com/reels/',
    'https://www.instagram.com/reels/Dabc123/',
    'https://www.instagram.com/reels/?next=1',
  ])('yes: %s', (url) => expect(isReelsUrl(url)).toBe(true));

  it.each([
    undefined,
    'https://www.instagram.com/',
    'https://www.instagram.com/reels_fan/',
    'https://www.instagram.com/direct/inbox/',
    'https://example.com/reels/',
  ])('no: %s', (url) => expect(isReelsUrl(url)).toBe(false));
});

describe('describeStatus', () => {
  const watching = { camera: 'on', face: true, voice: 'off' } as const;

  it('says what is running', () => {
    expect(describeStatus(DEFAULT_SETTINGS, watching).text).toBe('Watching');
    const both = { ...DEFAULT_SETTINGS, voice: true };
    expect(describeStatus(both, { ...watching, voice: 'device' }).text).toBe(
      'Watching and listening',
    );
  });

  it('puts a problem before everything else, and offers setup when that helps', () => {
    const line = describeStatus(DEFAULT_SETTINGS, { ...IDLE, camera: 'blocked' });
    expect(line).toEqual({ text: 'The camera is blocked', tone: 'problem', setup: true });
  });

  it('does not complain about inputs that are switched off', () => {
    const voiceOnly = { ...DEFAULT_SETTINGS, eyes: false, head: false, voice: true };
    const status = { camera: 'blocked', face: false, voice: 'cloud' } as const;
    expect(describeStatus(voiceOnly, status).text).toBe('Listening');
  });
});
