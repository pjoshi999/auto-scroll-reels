import { type Rgb, SILVER } from '../show/gl';
import { chance, clamp, ease, mix, out, part, spring } from '../show/maths';
import { stage } from '../show/stage';
import type { Tile, Tiles } from '../show/tiles';
import type { Voice } from '../show/voice';

/** SAY IT: each word is a sound wave made of its own letters, and does what it says. */

export const WORDS = ['NEXT', 'BACK', 'PAUSE', 'MUTE'];
const HOLD = 6;
/** When each word comes, in screens of scrolling, and when the last one has gone quiet. */
const COMES = [0.35, 1.75, 2.75, 3.75, 4.75] as const;
const FLOOD = [4.84, 5.65] as const;

const PALE: Rgb = [0.922, 0.863, 0.847];
const GREY: Rgb = [0.56, 0.54, 0.54];

export function startSay(section: HTMLElement, tiles: Tiles, voice: Voice): void {
  const back = section.querySelector<HTMLElement>('.back')!;
  const note = section.querySelector<HTMLElement>('.note')!;
  back.replaceChildren();
  const box = { x: 0, y: 0, width: 1, height: 1 };
  let clock = 0;

  stage.onSize(() => {
    const { width, height, foot } = stage.frame;
    const edge = clamp(width * 0.022, 16, 36);
    box.width = width - edge * 2;
    box.height = Math.min(height * 0.46, box.width * 0.62);
    box.x = width / 2;
    box.y = (height - foot) * 0.43;
    voice.fit(box.width, box.height);
  });

  stage.pin(section, { hold: HOLD, stops: [1.3, 3.1], over: true }, ({ at }, frame) => {
    const { width, height, dt } = frame;
    const shown = at >= 0.9 && at < HOLD;
    back.style.visibility = shown ? 'visible' : 'hidden';
    note.style.opacity = String(ease(at, 1.05, 1.35) * (1 - ease(at, FLOOD[0], FLOOD[0] + 0.3)));
    note.inert = at < 1.1 || at > FLOOD[0];
    if (at >= HOLD) return undefined;

    // PAUSE stops the sound.
    const still =
      ease(at, COMES[2] + 0.42, COMES[2] + 0.6) * (1 - ease(at, COMES[3] - 0.12, COMES[3]));
    if (stage.playing) clock += dt * (1 - still);
    const small = mix(0.02, 1, out(part(at, 0.05, 0.95)) ** 1.6);

    WORDS.forEach((_, i) => {
      const from = COMES[i]!;
      const to = COMES[i + 1]!;
      const come = spring(part(at, from, from + 0.42));
      const go = ease(at, to - 0.2, to + 0.06);
      if (at < from || go >= 1) return;
      // Next comes from below, back from above.
      const side = i === 1 ? -1 : 1;
      const after = i === 0 ? 1 : -1;
      const place = {
        ...box,
        width: box.width * small,
        height: box.height * small,
        y: box.y + (i ? (1 - come) * side * height * 0.9 : 0) + (i === 3 ? 0 : go * after * height),
      };
      const mute = i === 3 ? ease(at, from + 0.62, from + 0.92) : 0;
      const loud =
        (0.34 + 0.24 * Math.sin(clock * 3.1) ** 2 + frame.speed * 0.05) * (1 - mute) * small;
      const tall = i === 3 ? mix(1, 0.012, mute) * (1 - go) + 0.012 * go : 1;
      const front = i === 2 ? (mix3(SILVER, GREY, still) as Rgb) : SILVER;
      voice.draw(
        i,
        place,
        [
          ...[4, 3, 2, 1].map((k) => ({
            shift: -k * 0.13,
            loud: loud * (1 + k * 0.55) + k * 0.05,
            tall: tall * (1 + k * 0.16 * small * (1 - still * 0.6)),
            alpha: 1 - mute,
            colour: [0.88 * (1 - k * 0.2) + 0.02, 0.024, 0.02] as Rgb,
          })),
          {
            shift: 0,
            loud: loud * 0.6,
            tall,
            alpha: 1,
            colour: mute > 0.5 ? ([0.88, 0.024, 0] as Rgb) : front,
          },
        ],
        { time: clock, bars: width < 700 ? 40 : 76, x: frame.x, near: frame.near * (1 - mute) },
      );
    });

    /* The flat line swells into bars that fill the screen. */
    if (at > COMES[4]) {
      const bars = width < 700 ? 16 : 36;
      const each = width / bars;
      const line = ease(at, COMES[4], COMES[4] + 0.15);
      const blocks: Tile[] = [];
      for (let i = 0; i < bars; i++) {
        const far = Math.abs(i + 0.5 - bars / 2) / (bars / 2);
        const start = FLOOD[0] + far * 0.3 + chance(i + 30) * 0.12;
        const k = ease(at, start, start + 0.36);
        const beat = Math.sin(clock * 9 + i * 0.9) * Math.sin(k * Math.PI) * 0.12;
        blocks.push({
          x: (i + 0.5) * each,
          y: mix(box.y, height / 2, k),
          width: mix(each * 0.62, each + 1.5, ease(k, 0.55, 1)),
          height: Math.max(box.height * 0.012 * line, height * 1.02 * clamp(k + beat)),
          turn: 0,
          round: each * 0.3 * (1 - ease(k, 0.6, 0.95)),
          colour: mix3([0.88, 0.024, 0], PALE, ease(k, 0.02, 0.3)) as Rgb,
        });
      }
      tiles.draw(blocks);
    }
    return shown ? (at > FLOOD[1] - 0.1 ? 'light' : 'dark') : undefined;
  });
}

const mix3 = (a: Rgb, b: Rgb, t: number) =>
  a.map((value, i) => mix(value, b[i]!, t)) as unknown as Rgb;
