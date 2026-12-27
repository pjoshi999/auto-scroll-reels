# Chrome Web Store listing

What goes in each field of the [developer dashboard](https://chrome.google.com/webstore/devconsole).
Upload `reelax-chrome.zip` from the [latest release](https://github.com/pjoshi999/reelax/releases/latest).

## Store listing

**Description**

> Scroll Instagram Reels on your computer without touching anything.
>
> Look down at the keyboard and the next reel plays. Look above the screen to go back. Or nod. Or say "next".
>
> CONTROLS
> • Eyes: look down for the next reel, up for the previous one
> • Head: nod down for next, up for previous
> • Voice: "next", "back", "pause", "play", "mute", "unmute"
> Each has its own switch. Alt+Shift+R turns everything on or off.
>
> YOUR CAMERA STAYS YOURS
> • Every frame is checked on your computer and then dropped. Nothing is saved or sent.
> • The camera runs only while Reels is on screen, and a label on the page shows it.
> • Voice is off until you turn it on. Chrome does the speech recognition and may send the sound to Google, unless you choose the on-device version in setup.
> • No account, no ads, no analytics.
>
> GOOD TO KNOW
> • You need a webcam and some light on your face.
> • Voice commands are in English.
> • Setup takes a minute and tunes Reelax to your own eyes.
>
> Reelax is free and open source: https://github.com/pjoshi999/reelax
> It is an independent project, not made by or connected to Instagram or Meta.

| Field            | Value                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------- |
| Category         | Accessibility                                                                         |
| Language         | English                                                                               |
| Store icon       | `apps/extension/public/icon/128.png`                                                  |
| Screenshots      | `store/1-controls.png`, `store/2-label.png`, `store/3-setup.png`, `store/4-popup.png` |
| Small promo tile | `store/promo-440x280.png`                                                             |
| Homepage         | https://reelax-beta.vercel.app                                                        |
| Support          | https://github.com/pjoshi999/reelax/issues                                            |

## Privacy practices

**Single purpose**

> Lets people scroll and control Instagram Reels hands-free, with eye movement, head movement or voice commands.

**Permission reasons**

| Permission                          | Reason                                                                                                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `offscreen`                         | The camera and microphone are read in an offscreen document, because a service worker cannot use them. It is open only while Instagram Reels is on screen. |
| `storage`                           | Saves the user's switches, sensitivity and eye tuning on their computer.                                                                                   |
| `scripting`                         | Adds the extension's own content script to Instagram tabs that were already open when it was installed, so they work without a reload.                     |
| Host: `https://www.instagram.com/*` | Scrolls, pauses and mutes the reel on screen, and shows a label that says when the camera is on. It runs on no other site.                                 |

**Remote code:** No. All JavaScript, WebAssembly and the face model are in the package.

**Data usage**

- Camera frames are processed in memory on the device. They are not collected or transmitted.
- Voice is optional and off at first. It uses Chrome's built-in speech recognition, which may send sound to
  Google. The extension discloses this before the user turns it on, and offers on-device recognition.
- Certify all three statements: no sale of data, no use outside the single purpose, no use for credit decisions.

**Privacy policy:** https://reelax-beta.vercel.app/privacy

## Test instructions

> No account is needed for setup: open the extension's setup page and allow the camera. The drawn eyes copy
> yours, and looking down or nodding shows "Next reel". To test on Instagram, sign in to any Instagram account
> and open https://www.instagram.com/reels/.
