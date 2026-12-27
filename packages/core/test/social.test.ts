import { describe, expect, it } from 'vitest';
import { parseNumber, SocialFlow } from '../src/social';

const talk = (...said: string[]) => {
  const flow = new SocialFlow();
  return { steps: said.map((text) => flow.hear(text)), busy: flow.busy };
};

describe('SocialFlow', () => {
  it('likes at once', () => {
    expect(talk('Like.')).toEqual({ steps: [{ do: 'like' }], busy: false });
    expect(talk('unlike this').steps).toEqual([{ do: 'unlike' }]);
  });

  it.each([
    'like and subscribe',
    'I like this',
    'like I was saying',
    'comment guide and I will send it to you',
    'share this with a friend',
    'post it',
    'send it',
    'repost it',
    'confirm',
    'cancel',
    '3',
  ])('does nothing for "%s" on its own', (said) => {
    expect(talk(said)).toEqual({ steps: [null], busy: false });
  });

  it('reposts only after a second word', () => {
    const flow = new SocialFlow();
    expect(flow.hear('repost')).toEqual({ do: 'ask', what: 'repost' });
    expect(flow.busy).toBe(true);
    for (const other of ['yes', 'next', 'post it', 'send it', 'repost']) {
      expect(flow.hear(other)).toBeNull();
    }
    expect(flow.hear('Confirm.')).toEqual({ do: 'confirm' });
    expect(flow.busy).toBe(false);
  });

  it.each(['report', 'Reposed this', 'we post'])('hears "%s" as repost', (said) => {
    expect(talk(said, 'repost it').steps).toEqual([
      { do: 'ask', what: 'repost' },
      { do: 'confirm' },
    ]);
  });

  it('takes a comment word for word, and can take it again', () => {
    expect(talk('comment', "so good, it's 10/10", 'change it', 'next', 'posted').steps).toEqual([
      { do: 'ask', what: 'comment' },
      { do: 'write', text: "So good, it's 10/10" },
      { do: 'ask', what: 'comment' },
      { do: 'write', text: 'Next' },
      { do: 'confirm' },
    ]);
  });

  it('sends to a number, and waits for one', () => {
    expect(talk('share', 'my friend', 'number too', 'post it', 'confirm').steps).toEqual([
      { do: 'ask', what: 'send' },
      null,
      { do: 'pick', number: 2 },
      null,
      { do: 'confirm' },
    ]);
  });

  it.each(['repost', 'comment', 'share'])('%s can be cancelled', (start) => {
    expect(talk(start, 'Never mind.')).toMatchObject({
      steps: [{ do: 'ask' }, { do: 'cancel' }],
      busy: false,
    });
  });
});

describe('parseNumber', () => {
  it.each([
    ['3', 3],
    ['Three.', 3],
    ['number four', 4],
    ['for', 4],
    ['won', 1],
  ])('%s is %i', (said, number) => expect(parseNumber(said)).toBe(number));
  it.each(['', 'ten', '12', 'three four'])('"%s" is not one', (said) =>
    expect(parseNumber(said)).toBeNull(),
  );
});
