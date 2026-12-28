import type { EyePose, Eyes } from '../show/eyes';
import { INK, RED } from '../show/gl';
import { clamp, follow, mix } from '../show/maths';
import { stage } from '../show/stage';
import { EYE, fill, HOLE, type Letter, Row, WIDE } from '../show/type';

const TWO = ['HANDS', `${EYE}FF`];
const ONE = [`HANDS${HOLE}${EYE}FF`];

/** HANDS OFF: the letters mean it, and get out of the way of the pointer. */
export function startHands(section: HTMLElement, eyes: Eyes): void {
  const word = section.querySelector<HTMLElement>('.word')!;
  let lines: string[] | undefined;
  let rows: Row[] = [];
  let letters: Letter[] = [];
  let moves: { vx: number; vy: number; spin: number }[] = [];
  const gaze = { x: 0, y: 0 };
  const box = { width: 1, height: 1 };

  stage.onSize(() => {
    const { width, height, foot } = stage.frame;
    const edge = clamp(width * 0.022, 16, 36);
    const gap = clamp(height * 0.018, 8, 18);
    const inside = width - edge * 2;
    // Two lines, if they can reach both edges without filling the screen. Or else one.
    const tall = height - foot;
    const least = TWO.reduce((sum, text) => sum + new Row([], text).reach(inside, WIDE), gap);
    const best = least < tall * 0.69 ? TWO : ONE;
    if (best !== lines) {
      lines = best;
      word.replaceChildren();
      rows = lines.map((text) => new Row([word], text));
      letters = rows.flatMap((row) => row.letters);
      moves = letters.map(() => ({ vx: 0, vy: 0, spin: 0 }));
    }
    for (const row of rows) row.hole = width * 0.02;
    const room = Math.min(Math.max(tall * 0.58, best === TWO ? least : 0), width * 1.25);
    box.width = width;
    box.height = fill(rows, { x: edge, y: 0, width: inside, height: room }, gap);
    fill(rows, { x: edge, y: 0, width: inside, height: box.height }, gap);
    word.style.height = `${box.height}px`;
  });

  stage.watch(section, (view, { x, y, near, dt, time, width, height, you }) => {
    const { top } = word.getBoundingClientRect();
    const step = Math.min(dt, 0.033);
    letters.forEach((letter, i) => {
      const move = moves[i]!;
      const cx = letter.x + letter.width / 2 + letter.dx;
      const cy = letter.y + letter.height / 2 + letter.dy + top;
      const [dx, dy] = [cx - x, cy - y];
      const far = Math.hypot(dx, dy) || 1;
      const reach = Math.max(letter.width, letter.height) * 0.85;
      const fear = Math.max(0, 1 - far / reach) * near;
      move.vx += ((dx / far) * fear * 15000 - letter.dx * 60 - move.vx * 7) * step;
      move.vy += ((dy / far) * fear * 15000 - letter.dy * 60 - move.vy * 7) * step;
      move.spin += (move.vx * 0.12 * (i % 2 ? 1 : -1) - letter.turn * 55 - move.spin * 6) * step;
      letter.dx += move.vx * step;
      letter.dy += move.vy * step;
      letter.turn += move.spin * step;
      const rise = 1 - clamp(view.enter * 1.5 - 0.35 - (i % 5) * 0.05);
      letter.tall = 1 - rise ** 2 * 0.75;
      if (rise > 0) letter.dy = Math.max(letter.dy, rise * rise * height * 0.25);
    });
    for (const row of rows) row.apply();

    const eye = letters.find(({ text }) => text === EYE)!;
    const pose: EyePose = {
      x: eye.x + eye.width / 2 + eye.dx,
      y: eye.y + eye.height / 2 + eye.dy + top,
      rx: eye.width / 2,
      ry: (eye.height / 2) * eye.tall,
      gx: 0,
      gy: 0,
      lid: 0,
      pupil: 1,
      skin: INK,
      ring: 0.13,
      iris: RED,
    };
    const lone = { x: width * (0.5 + 0.4 * Math.sin(time * 0.7)), y: top + box.height * 0.4 };
    const [dx, dy] = [mix(lone.x, x, near) - pose.x, mix(lone.y, y, near) - pose.y];
    const far = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, far / (height * 0.4));
    const quick = follow(dt, 0.06);
    gaze.x = mix(gaze.x, you ? 0 : (dx / far) * reach, quick);
    gaze.y = mix(gaze.y, you ? you.gaze : (dy / far) * reach, quick);
    const blink = Math.max(0, 1 - Math.abs((time % 4.4) - 0.1) / 0.1);
    Object.assign(pose, { gx: gaze.x, gy: gaze.y, lid: Math.max(0.05, you ? you.closed : blink) });
    // It gets nervous when the pointer is close.
    pose.pupil = 1.15 - 0.55 * near * Math.max(0, 1 - far / (height * 0.5));
    if (pose.y > -pose.ry && pose.y < height + pose.ry) eyes.draw([pose], time);
    return 'red';
  });
}
