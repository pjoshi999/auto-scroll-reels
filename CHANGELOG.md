# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.5.0] - 2026-12-30

### Added

- Install from the Chrome Web Store.
- The eyes in the popup look at your pointer, and shut when you turn Auto Scroll Reels off.

### Changed

- The website has a new look, and the reels in it are real videos. It acts out every way to scroll, and moves
  with your scrolling, your pointer and, if you turn it on, your camera.
- The extension has the same look: a new icon, popup, setup page and label. An open eye in the label means
  that the camera is on, a red label that a command was understood, and a red mark that something needs you.

### Fixed

- The popup fits its window, so the button at the bottom no longer needs scrolling.

## [0.4.0] - 2026-12-28

### Changed

- Instascroller is now called Auto Scroll Reels. The website moved to autoscrollreels.vercel.app, and old
  links still work.

## [0.3.0] - 2026-12-28

### Changed

- Reelax is now called Instascroller. The website moved to instascroller.vercel.app, and old links still work.

## [0.2.0] - 2026-12-28

### Added

- Auto-scroll: the next reel comes when one has ended.
- Like, repost, comment and send by voice. Off at first. Everything others can see needs "confirm".
- Setup shows what the microphone heard, so you can tell that it works.

### Changed

- Up is next and down is back, for eyes and head, like a swipe.
- A tip of the head only counts when it comes back up, so looking at a phone scrolls nothing.
- The face model stays ready for five minutes when you look at another tab. The camera still turns off.

### Fixed

- Voice stopped after the first command in any room that was not silent.
- "Pause" was often heard as "pose" and ignored.

## [0.1.2] - 2026-12-28

### Fixed

- Looking down or up during the first second no longer becomes the resting position, which made
  Reelax read every look back at the screen as "back".
- A font file that the security policy refused.

## [0.1.1] - 2026-12-28

### Changed

- New name for the Chrome Web Store, "Reelax: hands-free scroller", and an icon with the margin the
  store asks for.

## [0.1.0] - 2026-12-28

First release.

### Added

- Scroll Instagram Reels by looking down or up, or by nodding.
- Voice commands: next, back, pause, play, mute and unmute.
- A setup page with a live view of what Reelax sees, tuning to your own eyes, and on-device speech when
  Chrome has it.
- A label on Instagram that shows when the camera or microphone is on, with a button to turn it off.
- Switches for each input, a sensitivity setting, and `Alt+Shift+R` to turn Reelax on or off.
- A website where you can try it before installing.

[Unreleased]: https://github.com/pjoshi999/auto-scroll-reels/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/pjoshi999/auto-scroll-reels/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/pjoshi999/auto-scroll-reels/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/pjoshi999/auto-scroll-reels/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/pjoshi999/auto-scroll-reels/compare/v0.1.2...v0.2.0
[0.1.2]: https://github.com/pjoshi999/auto-scroll-reels/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/pjoshi999/auto-scroll-reels/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/pjoshi999/auto-scroll-reels/releases/tag/v0.1.0
