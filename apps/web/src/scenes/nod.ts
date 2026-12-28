import type { Eyes } from '../show/eyes';
import { COAL, INK } from '../show/gl';
import { EYE_AT, type Mask, type MaskPose, MOUTH_AT, project } from '../show/mask';
import { clamp, ease, follow, mix, part, spring } from '../show/maths';
import { stage } from '../show/stage';
import type { Tiles } from '../show/tiles';
import { fill, HOLE, Row } from '../show/type';

/** NOD: a face is the O. When it tips its head the letters roll on, then it swallows the page. */

const HOLD = 4.4;
/** When things happen, in screens of scrolling. The face rises while the last eyes of the wall shut. */
const FACE = [0.26, 1.05] as const;
const LETTERS = [0.59, 1.25] as const;
const TIP_UP = [1.65, 2.05] as const;
const TIP_DOWN = [2.3, 2.7] as const;
const MOUTH = [2.95, 3.35] as const;
const FLY = [3.1, 4.05] as const;

export function startNod(section: HTMLElement, eyes: Eyes, tiles: Tiles, mask: Mask): void {
  const back = section.querySelector<HTMLElement>('.back')!;
  const note = section.querySelector<HTMLElement>('.note')!;
  const word = section.querySelector<HTMLElement>('.word')!;
  let rows: Row[] = [];
  let wide: boolean | null = null;
  /** The middle and the height of the face. */
  const seat = { y: 0, size: 0 };

  stage.onSize(() => {
    const { width, height } = stage.frame;
    if (wide !== width > height) {
      wide = width > height;
      word.replaceChildren();
      rows = ['', 'red'].map((name) => {
        const layer = document.createElement('div');
        layer.className = name;
        word.append(layer);
        return new Row([layer], wide ? `N${HOLE}D` : 'NOD');
      });
    }
    const edge = clamp(width * 0.022, 16, 36);
    const bar = width < 700 ? 66 : 82;
    const box = {
      x: edge,
      y: bar,
      width: width - edge * 2,
      height: note.offsetTop - bar - 14,
    };
    const free = note.offsetTop - bar - 14;
    const hole = Math.min(width * 0.4, height * 0.66);
    Object.assign(
      seat,
      wide
        ? { y: height * 0.47, size: Math.min(height * 0.72, hole * 1.125) }
        : { y: bar + free * 0.6, size: Math.min(free * 0.76, width * 0.88) },
    );
    for (const row of rows) {
      row.hole = wide ? hole : 0;
      fill([row], wide ? box : { ...box, height: free * 0.4 }, 0);
    }
  });

  const turn = { yaw: 0, pitch: 0 };
  const gaze = { x: 0, y: 0 };
  let rolled = 0;
  let speed = 0;

  stage.pin(section, { hold: HOLD, stops: [1.5], over: true }, ({ at }, frame) => {
    const { width, height, dt, time, near, you } = frame;
    const shown = at >= LETTERS[0];
    const fly = part(at, ...FLY);
    const inside = fly >= 1;
    back.style.visibility = shown && at < HOLD ? 'visible' : 'hidden';
    back.classList.toggle('dark', inside);
    note.style.opacity = String(ease(at, 1, 1.3) * (1 - ease(at, MOUTH[0], MOUTH[1])));
    note.inert = at < 1.1 || at > MOUTH[1];
    if (at < FACE[0]) return undefined;

    /* The letters roll like reels do. */
    const tip = ease(at, ...TIP_UP) * (1 - ease(at, TIP_UP[1] + 0.05, TIP_DOWN[0] + 0.1));
    const down = ease(at, ...TIP_DOWN) * (1 - ease(at, TIP_DOWN[1] + 0.05, MOUTH[0] + 0.1));
    const goal = at > TIP_UP[0] + 0.2 && at < TIP_DOWN[0] + 0.2 ? 1 : 0;
    // A spring with some weight, so they land a little too far and come back.
    speed += ((goal - rolled) * 190 - speed * 17) * dt;
    rolled += speed * dt;
    const zoom = Math.exp(fly * fly * Math.log(15));
    const middle = { x: width / 2, y: seat.y };
    rows.forEach((row, i) => {
      row.letters.forEach((letter, j) => {
        const landed = spring(part(at, LETTERS[0] + j * 0.08, LETTERS[1] + j * 0.08));
        // The red row waits below the screen until the head is tipped.
        const fall = i ? 0 : (landed - 1) * height * (j % 2 ? -1 : 1);
        letter.dy = (i - rolled) * height * 1.05 + fall;
        letter.tall = 1 + Math.min(0.35, Math.abs(speed) * 0.05);
      });
      if (at < FLY[0] + 0.6) row.lean(frame.x, frame.y, 45 * frame.near, height * 0.35);
      row.apply();
    });
    word.style.transformOrigin = `${middle.x}px ${middle.y}px`;
    word.style.transform = `scale(${1 + (zoom - 1) * 0.35})`;
    word.style.visibility = fly > 0.8 ? 'hidden' : '';
    if (inside) return 'dark';

    /* The face */
    const calm = 1 - ease(at, MOUTH[0], FLY[0] + 0.2);
    const lone = { x: Math.sin(time * 0.6) * 0.5, y: Math.sin(time * 0.9) * 0.3 };
    const to = {
      x: mix(lone.x, (frame.x - middle.x) / (width * 0.5), near) * calm,
      y: mix(lone.y, (frame.y - middle.y) / (height * 0.5), near) * calm,
    };
    const quick = follow(dt, 0.12);
    turn.yaw = mix(turn.yaw, you ? 0 : to.x * 0.62, quick);
    turn.pitch = mix(turn.pitch, you ? you.pitch * 0.6 : to.y * 0.3, quick);
    gaze.x = mix(gaze.x, you ? 0 : clamp(to.x * 1.1, -1, 1), quick);
    gaze.y = mix(gaze.y, you ? you.gaze : clamp(to.y * 1.2 - tip * 0.9 + down * 0.9, -1, 1), quick);

    const landed = spring(part(at, ...FACE));
    const open = ease(at, ...MOUTH);
    const chatter = open * (1 - fly) * 0.06 * Math.sin(time * 22);
    const pose: MaskPose = {
      x: middle.x,
      y: middle.y + (1 - landed) * height * 1.1,
      scale: seat.size / 18,
      yaw: turn.yaw + (1 - landed) * 4,
      pitch: turn.pitch - tip * 0.62 + down * 0.5 - open * 0.12,
      roll: Math.sin(time * 0.7) * 0.03 * calm,
      mouth: open * 0.95 + chatter + tip * 0.12,
      eyes: 1 + tip * 0.25 + open * 0.35 - down * 0.2,
    };
    // Flies straight into the open mouth.
    const throat = { ...MOUTH_AT, y: MOUTH_AT.y - pose.mouth * 1.55, z: 3.2 };
    const mouth = project(pose, throat);
    pose.x = mix(mouth.x, width / 2, ease(fly, 0, 0.5)) + (pose.x - mouth.x) * zoom;
    pose.y = mix(mouth.y, height / 2, ease(fly, 0, 0.5)) + (pose.y - mouth.y) * zoom;
    pose.scale *= zoom;

    const hole = project(pose, throat);
    if (pose.mouth > 0.04)
      tiles.draw([
        {
          x: hole.x,
          y: hole.y,
          width: hole.scale * 5,
          height: hole.scale * (0.6 + pose.mouth * 4.4),
          turn: 0,
          round: hole.scale * 2.4,
          colour: COAL,
        },
      ]);
    const blink = Math.max(0, 1 - Math.abs((time % 4.1) - 0.1) / 0.1);
    const lid = you ? you.closed : blink;
    pose.eyes *= 1 - lid * 0.86;
    if (fly < 0.7)
      eyes.draw(
        [-1, 1].map((side) => {
          const ball = project(pose, { ...EYE_AT, x: EYE_AT.x * side });
          return {
            x: ball.x,
            y: ball.y,
            rx: ball.scale * 1.62,
            ry: ball.scale * 1.62,
            gx: gaze.x,
            gy: gaze.y,
            lid: 0,
            pupil: 1.1,
            skin: INK,
            ring: 0,
            iris: [0.88, 0.024, 0] as const,
          };
        }),
        time,
        { words: 0, iris: 0.74 },
      );
    mask.draw(pose, { wire: 0.1 + 0.9 * Math.max(tip, down) });
    return shown ? 'light' : undefined;
  });
}
