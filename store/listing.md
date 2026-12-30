# Chrome Web Store listing

What goes in each field of the [developer dashboard](https://chrome.google.com/webstore/devconsole).
Upload `auto-scroll-reels-chrome.zip` from the [latest release](https://github.com/pjoshi999/auto-scroll-reels/releases/latest).

Store page: https://chromewebstore.google.com/detail/glhkcapakeficbgfifohdniakcodkpgm

## Store listing

**Description**

> Auto Scroll Reels moves Instagram Reels for you on your computer. It is hands-free: use your eyes, your head or your voice.
>
> Look up and the next reel plays. Look down to go back. Or tip your head. Or say "next". When a reel ends, the next one comes by itself.
>
> CONTROLS
> • Auto-scroll: the next reel when one ends
> • Eyes: look up for the next reel, down for the previous one
> • Head: tip it up for next, down for previous
> • Voice: "next", "back", "pause", "play", "mute", "unmute"
> • Like and share by voice (off at first): "like", "repost", "comment", "share". Auto Scroll Reels asks before it reposts, comments or sends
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
> • Setup takes a minute and tunes Auto Scroll Reels to your own eyes.
>
> Auto Scroll Reels is free and open source: https://github.com/pjoshi999/auto-scroll-reels
> It is an independent project, not made by or connected to Instagram or Meta.

| Field                 | Value                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Category              | Accessibility                                                                              |
| Language              | English                                                                                    |
| Store icon            | `apps/extension/public/icon/128.png`                                                       |
| Screenshots, in order | `store/1-look-up.png`, `2-auto-scroll.png`, `3-voice.png`, `4-switches.png`, `5-setup.png` |
| Small promo tile      | `store/promo-440x280.png`                                                                  |
| Homepage              | https://autoscrollreels.vercel.app                                                         |
| Support               | https://github.com/pjoshi999/auto-scroll-reels/issues                                      |

## Privacy practices

**Single purpose**

> Lets people scroll, control and react to Instagram Reels hands-free, with eye movement, head movement or voice commands.

**Permission reasons**

| Permission                          | Reason                                                                                                                                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `offscreen`                         | The camera and microphone are read in an offscreen document, because a service worker cannot use them. It is open only while Instagram Reels is on screen.                                                         |
| `storage`                           | Saves the user's switches, sensitivity and eye tuning on their computer.                                                                                                                                           |
| `scripting`                         | Adds the extension's own content script to Instagram tabs that were already open when it was installed, so they work without a reload.                                                                             |
| Host: `https://www.instagram.com/*` | Scrolls, pauses and mutes the reel on screen, presses its like, comment, repost and share buttons when the user says so and confirms, and shows a label that says when the camera is on. It runs on no other site. |

**Remote code:** No. All JavaScript, WebAssembly and the face model are in the package.

**Data usage**

- Camera frames are processed in memory on the device. They are not collected or transmitted.
- Voice is optional and off at first. It uses Chrome's built-in speech recognition, which may send sound to
  Google. The extension discloses this before the user turns it on, and offers on-device recognition.
- Comments the user dictates and names in Instagram's share window are used on the page only. They are not
  stored or sent anywhere but Instagram.
- Certify all three statements: no sale of data, no use outside the single purpose, no use for credit decisions.

**Privacy policy:** https://autoscrollreels.vercel.app/privacy

## Test instructions

> No account is needed for setup: open the extension's setup page and allow the camera. The drawn eyes copy
> yours, and looking up or tipping your head up shows "Next reel". To test on Instagram, sign in to any Instagram account
> and open https://www.instagram.com/reels/.
