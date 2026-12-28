# How Auto Scroll Reels works

## The parts

| Part                                                                                          | Runs in           | Job                                                     |
| --------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------------------------- |
| [Service worker](../apps/extension/entrypoints/background.ts)                                 | Chrome, on demand | Decides when the camera may run, and passes messages on |
| [Offscreen page](../apps/extension/entrypoints/offscreen/main.ts)                             | A hidden page     | Camera, microphone, face model, detector                |
| [Content script](../apps/extension/entrypoints/instagram.content.ts)                          | The Instagram tab | Scrolls, pauses, mutes, shows the label                 |
| [Setup](../apps/extension/entrypoints/setup) and [popup](../apps/extension/entrypoints/popup) | Extension pages   | Permissions, tuning, switches                           |

A service worker cannot use a camera, and a content script would ask for permission in Instagram's
name. So the camera runs in an [offscreen page](https://developer.chrome.com/docs/extensions/reference/api/offscreen).
That page cannot show a permission question, which is why there is a setup page.

The worker opens the offscreen page when a Reels tab is on screen and closes it when there is none.
Closing the page is what releases the camera.

## From a face to "next"

[MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker)
gives 52 expression scores and a head position for each frame. Auto Scroll Reels keeps three numbers:

| Number   | Made from                                                 |
| -------- | --------------------------------------------------------- |
| `gaze`   | `eyeLookDown` minus `eyeLookUp`, averaged over both eyes  |
| `pitch`  | The up and down angle in the head's transformation matrix |
| `closed` | `eyeBlink`, averaged over both eyes                       |

These are readings from the drawn test face:

| Pose      | `gaze` | `pitch` |
| --------- | ------ | ------- |
| At rest   | 0.29   | -7°     |
| Eyes down | 0.68   | -6°     |
| Eyes up   | -0.23  | -6°     |
| Head down | -0.29  | 14°     |
| Head up   | 0.55   | -20°    |

Two things in that table shape the [detector](../packages/core/src/gestures.ts):

1. **Rest is not zero.** It depends on the face and on where the camera sits. The detector learns a
   resting position in the first two seconds, follows it slowly, and measures everything from there.
2. **A nod down reads as eyes up.** While the head tips down, the eyes roll up to stay on the screen.
   A simple version would scroll the wrong way on every nod. The detector ignores gaze that moves
   against the head.

A gesture has to leave rest, hold, and come back before the next one counts.

| It ignores            | Because                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Blinks                | A look has to hold for 320 ms, and 480 ms when it goes down. A blink takes 100 to 300 ms. |
| Shut eyes             | Gaze means nothing then. Tuning learns how far your lids drop when you only look down.    |
| Reading the caption   | The look has to pass a threshold, set by tuning                                           |
| Sinking into the sofa | A nod has to happen within 600 ms, and come back within 900 ms                            |
| Looking at your phone | The head stays down, and eyes that go along with the head do not count                    |

All the numbers are in `TUNING`, and [the tests](../packages/core/test/gestures.test.ts) play each of
these situations.

## From speech to "next"

Voice uses Chrome's `SpeechRecognition`. The microphone is opened with echo cancellation and its track
is handed to the recogniser, which is meant to remove the reel's own sound before it is heard.

- **Only a command said on its own counts.** "What happened next will surprise you" does nothing.
- **It decides itself when someone has finished.** With any sound in the room Chrome never does, and
  "next", "previous" and "go back" arrive as one long sentence. So after every command, and after 1.3
  seconds without a new word, Auto Scroll Reels ends the session and starts a new one.
- **It acts before Chrome is sure.** A final result takes about 1.7 seconds. An unfinished guess that
  stays the same for 300 ms is good enough, and roughly halves the wait.
- **Chrome splits unfinished speech.** "Go back" can arrive as "go" and " back". Everything unfinished
  is read as one utterance, and one utterance does one thing.

## Scrolling Instagram

The feed is a column with scroll snapping where each reel is one screen high. Auto Scroll Reels finds the video in
the middle of the window, walks up to the element that scrolls, and scrolls it by one screen. That needs
no class names, which change often, and no labels, which are translated.

## Liking, reposting, commenting and sending

Others can see these, so a misheard word must not be enough.

- **They ask first.** A repost, a comment and a message each need "confirm". Only like does not, and
  "like" never takes a like back.
- **Nothing else happens meanwhile.** The reel is paused so it cannot answer, eyes and head are ignored,
  and moving to another reel or waiting 25 seconds cancels.
- **Only this reel's own buttons.** Auto Scroll Reels looks beside the video on screen for a button with the exact
  English name, and gives up unless there is exactly one.
- **It says what it saw.** "Comment posted" means the box emptied. If Instagram does not react, Auto Scroll Reels
  says so and never presses twice.

The conversation is in [social.ts](../packages/core/src/social.ts), the page side in
[lib/social.ts](../apps/extension/lib/social.ts).

## Why MediaPipe is pinned to 0.10.35

MediaPipe Tasks 1.x sends usage counts to a Google server (operating system, version and timings, not
images). 0.10.35 has no such code. The extension's security policy would block it as well, and
[a test](../e2e/privacy.spec.ts) fails if it ever turns up in the build.

## Testing without a face

The browser tests need a webcam picture. Instead of a video of a real person, [a script](../e2e/puppet.ts)
draws a face that MediaPipe recognises, and turns poses into a video that Chrome plays as its webcam. The
tests know exactly when the eyes look down, and check that the feed moves then, and only then.
