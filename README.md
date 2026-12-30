<div align="center">
  <img src="docs/logo.svg" width="84" alt="">
  <h1>Auto Scroll Reels</h1>
  <p><b>Scroll Instagram Reels on your computer with your eyes, your head or your voice.</b></p>
  <p>
    <a href="https://github.com/pjoshi999/auto-scroll-reels/actions/workflows/ci.yml"><img src="https://github.com/pjoshi999/auto-scroll-reels/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
    <a href="https://github.com/pjoshi999/auto-scroll-reels/releases/latest"><img src="https://img.shields.io/github/v/release/pjoshi999/auto-scroll-reels?color=e10600&labelColor=1b1919" alt="Latest release"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-e10600?labelColor=1b1919" alt="MIT licence"></a>
  </p>
  <p>
    <a href="https://autoscrollreels.vercel.app"><b>Try it in your browser</b></a> ·
    <a href="https://chromewebstore.google.com/detail/glhkcapakeficbgfifohdniakcodkpgm"><b>Add to Chrome</b></a> ·
    <a href="docs/how-it-works.md">How it works</a> ·
    <a href="CONTRIBUTING.md">Contribute</a>
  </p>
  <img src="docs/demo.webp" width="720" alt="The website acts out each way to scroll: eyes that look up, reels that play one after the other, a head that nods, a word as a sound wave, and hearts raining on the word like">
</div>

Auto Scroll Reels is a Chrome extension. It watches your eyes and head through the webcam, listens for a few
words if you let it, and moves the Reels feed for you. The camera picture never leaves your computer.

## Controls

|                    | Eyes                      | Head                 | Voice                                 |
| ------------------ | ------------------------- | -------------------- | ------------------------------------- |
| **Next reel**      | Look up, above the screen | Tip it up and back   | "next", "skip"                        |
| **Previous reel**  | Look down at the keyboard | Tip it down and back | "back", "previous"                    |
| **Stop and start** |                           |                      | "pause", "play"                       |
| **Sound**          |                           |                      | "mute", "unmute"                      |
| **Like**           |                           |                      | "like", "unlike"                      |
| **Repost**         |                           |                      | "repost", then "confirm"              |
| **Comment**        |                           |                      | "comment", your words, then "confirm" |
| **Send**           |                           |                      | "share", a number, then "confirm"     |

Up is next and down is back, like a swipe. When a reel ends, the next one comes by itself.

Like, repost, comment and send have a switch of their own, which is off at first. Auto Scroll Reels asks before
anything others can see, and "cancel" stops it. They need Instagram in English.

Auto-scroll, eyes, head and voice each have their own switch. `Alt+Shift+R` turns everything on or off.

## Install

Get it from the [Chrome Web Store](https://chromewebstore.google.com/detail/glhkcapakeficbgfifohdniakcodkpgm). You need Chrome 135 or newer on a computer.

1. Press **Add to Chrome**.
2. On the page that opens, allow the camera on every visit (not just this time) and tune it to your eyes.
3. Open [Instagram Reels](https://www.instagram.com/reels/).

To run a release without the store:

1. Download [`auto-scroll-reels-chrome.zip`](https://github.com/pjoshi999/auto-scroll-reels/releases/latest/download/auto-scroll-reels-chrome.zip) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**, top right.
3. Press **Load unpacked** and pick the unzipped folder.

## Privacy

- **Camera frames stay on your computer.** The face model ships inside the extension. The extension's
  [security policy](apps/extension/wxt.config.ts) only lets its pages connect to themselves. Chrome
  enforces that, and [a test](e2e/extension.spec.ts) checks that it does.
- **Voice is off until you turn it on.** Chrome does the speech recognition and may send the sound to
  Google. If your Chrome can recognise speech on the computer, the setup page offers that instead.
- **Both run only while Reels is on screen.** A label on the page shows it and can turn it off.
- **No account, no analytics.**

The full text is on the [privacy page](https://autoscrollreels.vercel.app/privacy).

## How it works

```mermaid
flowchart LR
  subgraph Hidden page
    cam[Webcam] --> face[MediaPipe face model] --> gestures[Gesture detector]
    mic[Microphone] --> speech[Chrome speech recognition] --> commands[Command parser]
  end
  gestures -- next / previous --> worker[Service worker]
  commands -- next / pause / mute --> worker
  worker --> page[Instagram tab]
```

A face model turns each frame into three numbers: where the eyes point, how the head is tilted and how
closed the eyes are. The detector compares them with your resting position, so it works at any camera
angle, and ignores blinks, glances and slow changes of posture. [How it works](docs/how-it-works.md)
explains the parts that were not obvious.

## Limits

- It needs light on your face, and glare on glasses can hide your eyes. Your head and voice still work.
- Voice commands are in English.
- Instagram changes its page now and then. Auto Scroll Reels avoids class names and labels where it can, but an
  update may still be needed.

## Development

You need Node 22 or newer and pnpm 10.

```bash
pnpm install
pnpm dev        # opens Chrome with the extension and reloads it as you edit
pnpm dev:web    # the website and its demo
```

| Folder                             | What is in it                                                        |
| ---------------------------------- | -------------------------------------------------------------------- |
| [`packages/core`](packages/core)   | Face tracking, gesture detection, voice commands. No extension code. |
| [`packages/ui`](packages/ui)       | Colours, type and the eyes                                           |
| [`apps/extension`](apps/extension) | The Chrome extension, built with [WXT](https://wxt.dev)              |
| [`apps/web`](apps/web)             | [autoscrollreels.vercel.app](https://autoscrollreels.vercel.app)     |
| [`e2e`](e2e)                       | Browser tests that use a drawn face as the webcam                    |

```bash
pnpm lint && pnpm typecheck && pnpm test   # fast checks
pnpm build && pnpm test:e2e                # the real extension in a real browser
```

[CONTRIBUTING.md](CONTRIBUTING.md) has the rest. Ideas and bug reports are welcome in
[issues](https://github.com/pjoshi999/auto-scroll-reels/issues).

## Licence

[MIT](LICENSE). Bundled third-party work is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Auto Scroll Reels is an independent project. It is not made by, or connected to, Instagram or Meta.
