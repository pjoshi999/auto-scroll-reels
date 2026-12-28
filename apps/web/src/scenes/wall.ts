import type { EyePose, Eyes } from '../show/eyes';
import { INK, RED, type Rgb, SILVER } from '../show/gl';
import { chance, clamp, ease, follow, mix, part, spring } from '../show/maths';
import { stage } from '../show/stage';
import type { Tile, Tiles } from '../show/tiles';

/** A wall of eyes that watches the pointer, looks up all together, and shuts. */

const HOLD = 4;
/** When things happen, in screens of scrolling. */
const TILES = [0, 0.85] as const;
const OPEN = [0.7, 1.35] as const;
const UP = [2.1, 2.55] as const;
/** From the first row to the last. The next scene stands behind it by then. */
const SHUT = [2.95, 3.6] as const;

const SKIN: Rgb = [0.66, 0.02, 0];
const GREY: Rgb = [0.52, 0.5, 0.5];

export function startWall(section: HTMLElement, eyes: Eyes, tiles: Tiles): void {
  const back = section.querySelector<HTMLElement>('.back')!;
  const note = section.querySelector<HTMLElement>('.note')!;
  back.replaceChildren();
  let cell = 1;
  let columns = 1;
  let rows = 1;
  let free = new Set<number>();
  let rolled = 0;
  const gaze = { x: 0, y: 0 };

  stage.onSize(() => {
    const { width, height } = stage.frame;
    columns = Math.max(4, Math.round(width / clamp(width * 0.105, 88, 150)));
    cell = width / columns;
    rows = Math.ceil(height / cell);
    // No eyes where the text stands.
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = note;
    free = new Set();
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const [cx, cy] = [(x + 0.5) * cell, (y + 0.5) * cell];
        const beside = cx < offsetLeft - cell * 0.4 || cx > offsetLeft + offsetWidth + cell * 0.4;
        const above = cy < offsetTop - cell * 0.4 || cy > offsetTop + offsetHeight + cell * 0.9;
        if (!beside && !above) free.add(y * columns + x);
      }
  });

  stage.pin(section, { hold: HOLD, stops: [1.6], over: true }, ({ at }, frame) => {
    const { width, height, time, dt, near, you } = frame;
    const blocks: Tile[] = [];
    const poses: EyePose[] = [];
    const covered = at >= TILES[1];
    back.style.visibility = covered && at < SHUT[1] ? 'visible' : 'hidden';
    note.style.opacity = String(ease(at, 0.85, 1.2) * (1 - ease(at, SHUT[0], SHUT[0] + 0.3)));
    note.inert = at < 1 || at > SHUT[0];

    const lone = {
      x: width * (0.5 + 0.42 * Math.sin(time * 0.6)),
      y: height * (0.45 + 0.4 * Math.sin(time * 0.83)),
    };
    const target = { x: mix(lone.x, frame.x, near), y: mix(lone.y, frame.y, near) };
    const all = ease(at, UP[0], UP[0] + 0.12) * (1 - ease(at, UP[1], UP[1] + 0.12));
    const goal = at > UP[0] + 0.1 ? 1 : 0;
    rolled += (goal - rolled) * follow(dt, 0.13);
    if (you) {
      gaze.x = 0;
      gaze.y = mix(
        gaze.y,
        Math.abs(you.pitch) > Math.abs(you.gaze) ? you.pitch : you.gaze,
        follow(dt, 0.06),
      );
    }

    for (let y = 0; y <= rows; y++)
      for (let x = 0; x < columns; x++) {
        const cx = (x + 0.5) * cell;
        const cy = (y + 0.5) * cell;
        const luck = chance(y * columns + x);
        const out = Math.hypot(cx - width / 2, cy - height / 2) / Math.hypot(width, height);
        if (at < TILES[1]) {
          const grown = spring(
            part(at, TILES[0] + out * 1 + luck * 0.1, TILES[0] + out * 1 + 0.32 + luck * 0.1),
          );
          if (grown > 0)
            blocks.push({
              x: cx,
              y: cy,
              width: cell * grown * 1.02,
              height: cell * grown * 1.02,
              turn: (1 - grown) * 1.2,
              round: cell * 0.5 * Math.max(0, 1 - grown),
              colour: RED,
            });
        }
        const down = Math.min(1, cy / height);
        const shut = ease(at, SHUT[0] + down * 0.35, SHUT[0] + down * 0.35 + 0.28);
        if (shut > 0)
          blocks.push({
            x: cx,
            y: cy,
            width: cell * 1.02,
            height: cell * shut * 1.02,
            turn: 0,
            round: 0,
            colour: SILVER,
          });

        // Rolling the wall by a row leaves the clearing for the text where it is.
        const ey = cy - rolled * cell;
        if (y < rows && free.has(y * columns + x)) continue;
        if (y === rows && (rolled < 0.02 || free.has((rows - 1) * columns + x))) continue;
        const dx = target.x - cx;
        const dy = target.y - ey;
        const far = Math.hypot(dx, dy) || 1;
        const close = Math.exp(-((far / (cell * 1.9)) ** 2)) * Math.max(near, 0.55);
        const reach = Math.min(1, far / (cell * 2.2));
        const open = ease(at, OPEN[0] + out * 0.7, OPEN[0] + out * 0.7 + 0.22);
        const blink = Math.max(0, 1 - Math.abs(((time + luck * 9) % (3.4 + luck * 5)) - 0.1) / 0.1);
        const size =
          cell *
          0.43 *
          (1 + close * 0.42) *
          ease(at, 0.3 + out * 0.7, 0.75 + out * 0.7) *
          (1 - shut);
        if (size < 2) continue;
        const push = close * cell * 0.24;
        poses.push({
          x: cx - (dx / far) * push * Math.min(1, far / cell),
          y: ey - (dy / far) * push * Math.min(1, far / cell),
          rx: size,
          ry: size,
          gx: you ? gaze.x : (dx / far) * reach * (1 - all),
          gy: you ? gaze.y : mix((dy / far) * reach, -1, all),
          lid: Math.max(
            1 - open,
            you ? you.closed : blink,
            ease(at, SHUT[0] - 0.25, SHUT[0] + down * 0.3),
          ),
          pupil: 0.9 + close * 0.9 + luck * 0.25,
          skin: SKIN,
          ring: 0.1,
          iris: luck < 0.5 ? INK : luck < 0.8 ? GREY : RED,
        });
      }
    // The largest ones on top
    poses.sort((a, b) => a.rx - b.rx);
    if (at < SHUT[1]) {
      tiles.draw(blocks);
      eyes.draw(poses, time, { words: 0 });
    }
    return covered ? (at > SHUT[1] - 0.1 ? 'light' : 'red') : undefined;
  });
}
