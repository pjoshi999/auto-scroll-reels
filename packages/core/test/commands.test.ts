import { describe, expect, it } from 'vitest';
import { PHRASES, parseCommand } from '../src/commands';
import type { Action } from '../src/types';

describe('parseCommand', () => {
  it('knows every listed phrase', () => {
    for (const [action, phrases] of Object.entries(PHRASES)) {
      for (const phrase of phrases) expect(parseCommand(phrase)).toBe(action);
    }
  });

  it('never lists a phrase under two actions', () => {
    const all = Object.values(PHRASES).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it.each<[string, Action]>([
    [' Next.', 'next'],
    ['NEXT!', 'next'],
    ['next next next', 'next'],
    ['okay next', 'next'],
    ['next please', 'next'],
    ['Go back', 'previous'],
    ['Un-mute', 'unmute'],
  ])('hears %j as %s', (said, action) => {
    expect(parseCommand(said)).toBe(action);
  });

  it.each([
    '',
    '...',
    'what happened next will surprise you',
    'next to the window',
    'back in the day',
    'press play to start',
    'do not stop believing',
  ])('ignores %j', (said) => {
    expect(parseCommand(said)).toBeNull();
  });
});
