import type { EyePose, Eyes } from '../show/eyes';
import { pupilOf } from '../show/eyes';
import { INK, RED } from '../show/gl';
import { chance, clamp, ease, follow, mix, out, part, spring, wrap } from '../show/maths';
import { COUNT } from '../show/post';
import { type Plate, plate, type Reels } from '../show/reels';
import { type Frame, stage } from '../show/stage';
import { EYE, fill, HOLE, Row, WIDE } from '../show/type';
import { Ink } from './ink';

/**
 * LOOK UP: two of the letters are eyes. Scrolling dives into one of them, where reels rush past,
 * and then line up and play by themselves.
 */

/** When things happen, in screens of scrolling. */
const DIVE = [0.12, 1.9] as const;
const WORDS = [2.15, 2.75, 3.35] as const;
const GATHER = [3.55, 4.75] as const;
const NOTHING = 4.35;
export const REST = 5.5;
const HOLD = 7;

/** Seconds a sample reel plays for. */
const LENGTH = 2.6;

export function startLook(section: HTMLElement, eyes: Eyes, reels: Reels): void {
  const find = (selector: string) => section.querySelector<HTMLElement>(selector)!;
  const back = find('.back');
  const front = find('.front');
  const sheet = find('.sheet');
  // The same page again in white on red, seen wherever there is ink.
  const red = sheet.cloneNode(true) as HTMLElement;
  red.classList.add('sheet--ink');
  red.inert = true;
  sheet.after(red);
  const sheets = [sheet, red];
  const pitches = sheets.map((layer) => layer.querySelector<HTMLElement>('.pitch')!);
  const flying = [...section.querySelectorAll<HTMLElement>('.fly')];
  const nothing = find('.nothing');
  const note = find('.note');
  const lines = sheets.map((layer) => layer.querySelector<HTMLElement>('.word')!);
  for (const line of [...lines, nothing]) line.replaceChildren();

  const look = new Row(lines, `L${EYE}${EYE}K`);
  const up = new Row(lines, 'UP');
  const words = [new Row([nothing], `D${HOLE}O`), new Row([nothing], `NOT${HOLE}HING`)];
  const ink = new Ink();
  const pair = look.letters.filter(({ text }) => text === EYE);
  const poses: EyePose[] = pair.map(() => ({
    x: 0,
    y: 0,
    rx: 1,
    ry: 1,
    gx: 0,
    gy: 0,
    lid: 1,
    pupil: 1,
    skin: INK,
    ring: 0.13,
    iris: RED,
  }));
  const plates = Array.from({ length: COUNT }, (_, i) => plate(i));

  stage.onSize(() => {
    const { width, height, foot } = stage.frame;
    const edge = clamp(width * 0.022, 16, 36);
    const bar = width < 700 ? 66 : 82;
    const bottom = height - foot;
    const wide = width > 900 && width > height;
    section.classList.toggle('wide', wide);
    const gap = clamp(height * 0.018, 8, 18);
    if (wide) {
      const both = bottom - bar - edge;
      // The text stays above the dock, and LOOK is never too low to reach both edges.
      const lower = Math.min(
        both - gap - look.reach(width - edge * 2, WIDE),
        Math.max(both * 0.47, pitches[0]!.offsetHeight + 72),
      );
      const used = fill(
        [look],
        { x: edge, y: bar, width: width - edge * 2, height: both - lower - gap },
        0,
      );
      const top = bar + used + gap;
      fill([up], { x: edge, y: top, width: width * 0.55, height: bottom - edge - top }, 0);
      for (const pitch of pitches) pitch.style.top = `${top}px`;
    } else {
      const room = bottom - bar - pitches[0]!.offsetHeight - 78 - gap * 2;
      const used = fill(
        [look, up],
        { x: edge, y: bar, width: width - edge * 2, height: room },
        gap,
      );
      for (const pitch of pitches) pitch.style.top = `${bar + used + gap * 2}px`;
    }
    // The spiral turns between the letters, or below them where the screen is narrow.
    words.forEach((row, i) => {
      row.hole = wide ? width * (i ? 0.47 : 0.38) : 0;
    });
    const tall = spiral(width, height);
    // The text ends where the spiral begins.
    note.style.maxWidth = wide ? `${width / 2 - tall * 0.76 - edge}px` : '';
    const box = { x: edge, y: bar, width: width - edge * 2 };
    seat = wide ? height / 2 : Math.min(height * 0.6, note.offsetTop - 12 - tall * 0.56);
    fill(words, { ...box, height: wide ? note.offsetTop - bar - 14 : height * 0.34 }, gap);
  });

  /** The middle of the spiral. */
  let seat = 0;
  let turned = 0;
  let playing = 0;
  let count = 0;
  let gaze = { x: 0, y: 0 };
  let hop = 0;

  /** Follows whoever is there: the face at the camera, the mouse, or nobody. */
  function glance({ time, dt, x, y, near, you, height }: Frame, eye: EyePose) {
    const beat = time % 5.2;
    const idle = {
      x: Math.sin(time * 0.7) * 0.5 * (beat > 3 ? 0 : 1),
      y: beat > 3 && beat < 4.1 ? -1 : Math.sin(time * 0.9) * 0.25,
    };
    const far = Math.hypot(x - eye.x, y - eye.y) || 1;
    const reach = Math.min(1, far / (height * 0.42));
    const seen = { x: ((x - eye.x) / far) * reach, y: ((y - eye.y) / far) * reach };
    const goal = you
      ? { x: 0, y: Math.abs(you.pitch) > Math.abs(you.gaze) ? you.pitch : you.gaze }
      : { x: mix(idle.x, seen.x, near), y: mix(idle.y, seen.y, near) };
    const quick = follow(dt, 0.07);
    gaze = { x: mix(gaze.x, goal.x, quick), y: mix(gaze.y, goal.y, quick) };
    return gaze;
  }

  stage.pin(section, { hold: HOLD, stops: [0, REST] }, ({ at }, frame) => {
    const { time, dt, width, height } = frame;
    const middle = { x: width / 2, y: height / 2 };
    const corner = Math.hypot(width, height) / 2;
    const dive = part(at, ...DIVE);

    /* The page of letters, seen from closer and closer. */
    const opening = clamp(frame.life - 0.35, 0, 1.4);
    const wide = spring(part(opening, 0.05, 1.2));
    look.lean(frame.x, frame.y, 34 * frame.near, height * 0.34);
    up.lean(frame.x, frame.y, 40 * frame.near, height * 0.4);
    for (const eye of pair) eye.pull += (wide - 1) * 75;
    look.apply();

    poses.forEach((pose, i) => {
      const letter = pair[i]!;
      pose.x = letter.x + letter.width / 2;
      pose.y = letter.y + letter.height / 2;
      pose.rx = letter.width / 2;
      pose.ry = letter.height / 2;
    });
    const target = poses[1]!;
    const looks = glance(frame, target);
    const steady = 1 - ease(at, DIVE[0], DIVE[0] + 0.5);
    const blink = Math.max(0, 1 - Math.abs((time % 5.2) - 4.55) / 0.09);
    const shut = Math.max(
      1 - out(part(opening, 0.45, 0.85)),
      frame.you ? frame.you.closed : blink * steady,
    );
    for (const pose of poses) {
      pose.gx = looks.x * steady;
      pose.gy = looks.y * steady;
      pose.lid = mix(0.1 + Math.max(0, pose.gy) * 0.18 - Math.max(0, -pose.gy) * 0.1, 1, shut);
      pose.pupil = 1 + 0.12 * Math.sin(time * 1.3) + ease(at, 0.6, 1.9) * 0.5;
    }

    // UP jumps when the eyes do what it says.
    hop = mix(hop, clamp(-looks.y * 1.6 - 0.5), follow(dt, 0.09));
    up.letters.forEach((letter, i) => {
      const push = hop * (0.75 + 0.25 * Math.sin(time * 9 + i * 1.6)) * steady;
      letter.tall = 1 + push * 0.1;
      letter.dy = -push * letter.height * 0.05;
    });
    up.apply();

    // Zooming at a steady rate: every bit of scrolling makes it larger by the same factor.
    const full = (corner * 1.15) / pupilOf({ ...target, gx: 0, gy: 0, pupil: 1.5 }).radius;
    const zoom = Math.exp(Math.log(full) * (dive * dive * (1.6 - 0.6 * dive)));
    const centre = {
      x: mix(target.x, middle.x, ease(dive, 0, 0.45)),
      y: mix(target.y, middle.y, ease(dive, 0, 0.45)),
    };
    const home = { x: target.x, y: target.y };
    for (const pose of poses) {
      pose.x = centre.x + (pose.x - home.x) * zoom;
      pose.y = centre.y + (pose.y - home.y) * zoom;
      pose.rx *= zoom;
      pose.ry *= zoom;
    }
    const near = target.rx < corner * 1.3;
    const inside = pupilOf(target).radius > corner;
    const move = `translate(${centre.x - home.x * zoom}px,${centre.y - home.y * zoom}px)scale(${zoom})`;
    for (const layer of sheets) {
      layer.style.visibility = near ? '' : 'hidden';
      if (near) layer.style.transform = move;
    }
    back.classList.toggle('dark', inside);
    red.style.clipPath = near ? ink.path(frame, 1 - ease(at, 0.02, 0.3)) : 'none';
    pitches[0]!.inert = at > 0.4;

    /* The reels: first a tunnel, then a spiral that turns by itself. */
    const gathered = part(at, ...GATHER);
    if (stage.playing && gathered >= 1) playing += dt / LENGTH;
    if (playing >= 1) {
      playing = 0;
      count++;
    }
    const goal = count + Math.round(at * 3);
    if (gathered > 0) turned += (goal - turned) * follow(dt, 0.16);
    arrange(plates, { frame, at, gathered, turned, playing });
    const tilt = gathered * frame.near;
    const lens = {
      far: height * 1.15,
      yaw: ((frame.x - middle.x) / width) * 0.3 * tilt,
      pitch: (-(frame.y - middle.y) / height) * 0.16 * tilt,
    };

    // Not at the very top, so the film costs nothing until somebody scrolls.
    reels.play(stage.playing && at > 0 && at < HOLD);
    if (at < HOLD) {
      if (!inside) eyes.draw(near ? poses : [target], time, { shine: 1 - ease(zoom, 2, 9) });
      const y = mix(middle.y, seat, ease(gathered, 0, 1));
      if (inside) reels.draw(plates, { ...lens, x: middle.x, y, zoom: 1, radius: corner * 2 });
      else
        for (const pose of near ? poses : [target]) {
          if (pose.lid > 0.7) continue;
          const pupil = pupilOf(pose);
          const zoomed = Math.min(1, pupil.radius / corner);
          reels.draw(plates, { ...lens, ...pupil, zoom: zoomed, radius: pupil.radius * 0.97 });
        }
    }

    flying.forEach((word, i) => {
      const depth = part(at, WORDS[i]! - 0.75, WORDS[i]! + 0.3);
      const size = 0.08 / (1.012 - depth) ** 1.05;
      word.style.visibility = depth > 0 && depth < 1 ? 'visible' : 'hidden';
      word.style.transform = `translate(-50%,-50%)scale(${size})rotate(${(1 - depth) * (i % 2 ? -9 : 9)}deg)`;
      word.style.opacity = String(ease(depth, 0.15, 0.6) * (1 - ease(depth, 0.955, 1)));
    });

    /* DO NOTHING */
    const leave = ease(at, HOLD - 1, HOLD - 0.55);
    nothing.style.visibility = at > NOTHING - 0.1 ? 'visible' : 'hidden';
    let n = 0;
    for (const row of words) {
      for (const letter of row.letters) {
        const t = part(at, NOTHING + n * 0.05, NOTHING + 0.5 + n * 0.05);
        letter.dy = (spring(t) - 1) * height * 1.1;
        letter.turn = (1 - out(t)) * (n % 2 ? 24 : -24);
        n++;
      }
      row.apply();
    }
    note.style.opacity = String(ease(at, NOTHING + 0.45, NOTHING + 0.8) * (1 - leave));
    note.inert = at < NOTHING + 0.4 || leave > 0.5;
    front.style.visibility = at >= HOLD ? 'hidden' : '';
    return inside ? 'dark' : 'light';
  });
}

/** The height of a reel on the spiral. */
function spiral(width: number, height: number): number {
  if (width > 900 && width > height) return Math.min(height * 0.54, width * 0.34);
  return Math.min(height * 0.36, width * 0.8);
}

interface Moment {
  frame: Frame;
  at: number;
  gathered: number;
  turned: number;
  playing: number;
}

function arrange(plates: Plate[], { frame, at, gathered, turned, playing }: Moment): void {
  const { width, height, time } = frame;
  const far = height * 1.15;
  const depth = far * 4.2;
  const flight = at * far * 1.5 + time * far * 0.16;
  const wide = width > 900 && width > height;
  const tall = spiral(width, height);
  const round = Math.min(width * 0.4, tall * 0.92);

  plates.forEach((one, i) => {
    // In the tunnel
    const angle = i * 2.39996 + at * 0.5;
    const z = wrap(i * (depth / COUNT) * 1.0 + flight, depth) - depth + far * 0.93;
    const reach = 0.8 + chance(i) * 0.5;
    const tunnel = {
      x: Math.cos(angle) * Math.max(width * 0.44, height * 0.42) * reach,
      y: Math.sin(angle) * height * 0.5 * reach,
      size: height * mix(0.42, 0.62, chance(i + 40)),
    };

    // On the spiral
    const place = wrap(i - turned + COUNT / 2, COUNT) - COUNT / 2;
    const spin = place * 0.62;
    const first = Math.max(0, 1 - Math.abs(place));
    const own = chance(i + 9) * 0.3;
    const k = ease(gathered, own, own + 0.7);
    const sway = Math.sin(k * Math.PI);

    one.x = mix(tunnel.x, Math.sin(spin) * round, k) + sway * Math.sin(i * 1.7) * height * 0.3;
    one.y = mix(tunnel.y, place * tall * 0.17, k) + sway * Math.cos(i * 2.3) * height * 0.24;
    one.z = mix(z, (Math.cos(spin) - 1) * round + first * tall * 0.12, k);
    one.size = mix(tunnel.size, tall, k);
    one.rx = mix(Math.sin(angle) * 0.55, 0, k) + sway * (chance(i + 3) - 0.5) * 5;
    one.ry = mix(-Math.cos(angle) * 0.85, spin % (Math.PI * 2), k);
    one.rz = mix((chance(i + 70) - 0.5) * 0.5, 0, k) + sway * (chance(i + 5) - 0.5) * 3;
    one.bend = clamp(frame.speed, -2.5, 2.5) * tall * 0.05 * k;
    one.light = mix(
      ease(z, far - depth, -far * 0.6),
      mix(0.36, 1, ((Math.cos(spin) + 1) / 2) ** 1.6),
      k,
    );
    // On a narrow screen there is text above and below the spiral, so it fades out in time.
    const over = wide
      ? 1
      : ease(one.y, -tall * 0.5, -tall * 0.34) * (1 - ease(one.y, tall * 0.2, tall * 0.34));
    one.alpha = mix(1 - ease(z, far * 0.62, far * 0.9), over, k);
    one.played = first > 0.9 && k >= 1 ? playing : -1;
  });
}
