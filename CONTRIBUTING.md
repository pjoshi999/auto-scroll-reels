# Contributing

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Report a problem

Open [an issue](https://github.com/pjoshi999/auto-scroll-reels/issues/new/choose). For scrolling at the wrong moment,
say which input did it (the label on the page names it), what you were doing, and whether you had tuned
Auto Scroll Reels to your eyes. Please do not attach pictures or videos of your face.

## Set up

You need Node 22 or newer and pnpm 10.

```bash
git clone https://github.com/pjoshi999/auto-scroll-reels.git
cd auto-scroll-reels
pnpm install
pnpm dev
```

`pnpm dev` opens a separate Chrome with the extension loaded. You have to sign in to Instagram there once.

## Before you open a pull request

```bash
pnpm format
pnpm lint && pnpm typecheck && pnpm test
npx playwright install chromium   # the first time
pnpm build && pnpm test:e2e
```

- Keep a pull request to one change, and say what someone using Auto Scroll Reels will notice.
- A change to gesture or voice detection needs a test that plays the situation. Look at
  [`gestures.test.ts`](packages/core/test/gestures.test.ts) for how to write one.
- Add a line to [CHANGELOG.md](CHANGELOG.md) under "Unreleased" if people will notice the change.

## Rules that do not bend

- Camera frames and sound are never saved, and Auto Scroll Reels never sends them anywhere. The one exception is
  Chrome's own speech recognition, which people are told about before they turn it on.
- No analytics, in any form.
- Nothing that acts on someone's account, such as liking, following or commenting.
- No new permission or website access without an issue that discusses it first.

## Add support for another site

YouTube Shorts and TikTok would fit. The detection does not know about Instagram, only
[`reels.ts`](apps/extension/lib/reels.ts) does. Open an issue first so we can agree on how sites are chosen.

## Release

For maintainers: set the version in every `package.json`, move the "Unreleased" notes in the changelog
under it, commit, then push a tag such as `v0.2.0`. A workflow builds the zip and publishes the release.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).
