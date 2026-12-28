import type { Dust } from '../show/dust';
import type { Eyes } from '../show/eyes';
import { INK } from '../show/gl';
import { EYE_AT, type Mask, type MaskPose, project } from '../show/mask';
import { clamp, ease, follow, mix, part } from '../show/maths';
import { stage } from '../show/stage';
import { fill, Row } from '../show/type';

/** Privacy: a face turns into dust, the dust into three numbers, and the numbers into nothing. */

const HOLD = 6;
/** When things happen, in screens of scrolling. */
const SCAN = [0.75, 1.55] as const;
const FORM = [1.8, 2.6] as const;
const GONE = [3.35, 4.2] as const;
const WORD = [4, 4.7] as const;

export function startNowhere(section: HTMLElement, eyes: Eyes, mask: Mask, dust: Dust): void {
  const find = (selector: string) => section.querySelector<HTMLElement>(selector)!;
  const text = find('.text');
  const steps = [...section.querySelectorAll<HTMLElement>('.steps li')];
  const labels = find('.labels');
  const finder = find('.finder');
  const line = find('.scan');
  const words = [...section.querySelectorAll<HTMLElement>('.word')];
  for (const word of words) word.replaceChildren();
  const rows = [new Row(words, 'NO'), new Row(words, 'WHERE')];
  const box = { x: 0, y: 0, width: 1, height: 1 };
  /** The height of the face. */
  let size = 1;
  const turn = { yaw: 0, pitch: 0 };

  stage.onSize(() => {
    const { width, height, foot } = stage.frame;
    const edge = clamp(width * 0.022, 16, 36);
    const bar = width < 700 ? 66 : 82;
    const wide = width > 900 && width > height;
    const tall = height - foot;
    const free = text.offsetTop - 34;
    /** The labels take this much room to the left of the numbers. */
    const beside = labels.offsetWidth + 22;
    const high = wide
      ? Math.min(tall * 0.74, width * 0.46)
      : Math.min(free * 0.84, (width - edge * 2 - beside) * 1.3);
    size = wide ? Math.min(height * 0.7, width * 0.42) : Math.min(free * 0.8, width * 0.8);
    Object.assign(box, {
      x: wide ? width * 0.72 : (width + beside) / 2,
      y: wide ? tall * 0.48 : 16 + free / 2,
      width: high / 1.3,
      height: high,
    });
    labels.style.cssText = `right:${width - box.x + box.width / 2 + 22}px;top:${box.y - high / 2}px;height:${high}px`;
    fill(
      rows,
      { x: edge, y: bar, width: width - edge * 2, height: tall - bar - edge },
      clamp(height * 0.018, 8, 18),
    );
  });

  stage.pin(section, { hold: HOLD, stops: [0.55, 2.9, 4.9] }, ({ at, top }, frame) => {
    const { width, height, dt, time, x, y, near, you } = frame;
    const wide = width > 900 && width > height;
    const lone = { x: Math.sin(time * 0.5) * 0.7, y: Math.sin(time * 0.8) * 0.4 };
    const to = {
      x: mix(lone.x, (x - box.x) / (width * 0.5), near),
      y: mix(lone.y, (y - box.y) / (height * 0.5), near),
    };
    const quick = follow(dt, 0.12);
    turn.yaw = mix(turn.yaw, you ? 0 : to.x * 0.6, quick);
    turn.pitch = mix(turn.pitch, you ? you.pitch * 0.6 : to.y * 0.28, quick);
    const pose: MaskPose = {
      x: wide ? width * 0.7 : width / 2,
      y: box.y + top + Math.sin(time * 0.9) * 6,
      scale: size / 18,
      yaw: turn.yaw,
      pitch: turn.pitch,
      roll: 0,
      mouth: 0,
      eyes: 1,
    };
    const half = pose.scale * 10.4;
    const scan = part(at, ...SCAN);
    const cut = mix(pose.y - half, pose.y + half, scan);
    const form = part(at, ...FORM);
    const gone = part(at, ...GONE);

    if (scan < 1) {
      const blink = Math.max(0, 1 - Math.abs((time % 3.7) - 0.1) / 0.1);
      pose.eyes = 1 - Math.max(blink, you?.closed ?? 0) * 0.86;
      eyes.draw(
        [-1, 1]
          .map((side) => project(pose, { ...EYE_AT, x: EYE_AT.x * side }))
          .filter((ball) => ball.y > cut)
          .map((ball) => ({
            x: ball.x,
            y: ball.y,
            rx: ball.scale * 1.62,
            ry: ball.scale * 1.62,
            gx: clamp(to.x),
            gy: clamp(to.y, -1, 1),
            lid: 0,
            pupil: 1.1,
            skin: INK,
            ring: 0,
            iris: [0.88, 0.024, 0] as const,
          })),
        time,
        { words: 0, iris: 0.74 },
      );
      mask.draw(pose, { wire: 0.25 + ease(at, 0.3, 0.75) * 0.75, cut });
    }
    if (scan > 0 && gone < 1) {
      pose.eyes = 1;
      dust.draw(
        pose,
        { ...box, y: box.y + top },
        { form, gone, cut: scan < 1 ? cut : 1e5, time, x, y, near },
      );
    }

    /* The camera's frame, and the line that reads the face */
    const seen = ease(at, 0.05, 0.4) * (1 - ease(form, 0, 0.3));
    finder.style.opacity = String(seen);
    finder.style.transform = `translate(${pose.x}px,${pose.y - top}px)scale(${mix(1.25, 1, seen)})`;
    finder.style.setProperty('--size', `${half * 1.02}px`);
    line.style.opacity = scan > 0 && scan < 1 ? '1' : '0';
    line.style.transform = `translate(${pose.x}px,${cut - top}px)`;
    line.style.setProperty('--size', `${half * 1.02}px`);
    labels.style.opacity = String(ease(form, 0.75, 1) * (1 - ease(gone, 0, 0.25)));

    const now = at < FORM[0] - 0.1 ? 0 : at < GONE[0] - 0.15 ? 1 : 2;
    steps.forEach((step, i) => {
      step.classList.toggle('now', i === now);
      step.classList.toggle('past', i < now);
    });

    /* NOWHERE is written in the dark. The pointer is the only light. */
    const dark = ease(at, ...WORD);
    text.style.opacity = String(1 - ease(at, WORD[0] + 0.1, WORD[0] + 0.45));
    text.inert = at > WORD[0] + 0.3;
    for (const word of words) {
      word.style.visibility = dark > 0 ? 'visible' : 'hidden';
      word.style.opacity = String(dark);
    }
    if (dark > 0) {
      let n = 0;
      for (const row of rows)
        for (const letter of row.letters) {
          letter.dy = (1 - ease(at, WORD[0] + n * 0.04, WORD[0] + 0.45 + n * 0.04)) * height * 0.2;
          n++;
        }
      for (const row of rows) row.apply();
      const light = {
        x: mix(width * (0.5 + 0.42 * Math.sin(time * 0.8)), x, near),
        y: mix(height * (0.5 + 0.3 * Math.sin(time * 1.3)), y - top, near),
      };
      words[1]!.style.setProperty('--light', `${light.x.toFixed(1)}px ${light.y.toFixed(1)}px`);
    }
    return 'dark';
  });
}
