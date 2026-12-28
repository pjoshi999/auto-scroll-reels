import { chance, clamp, ease, mix, part, spring } from '../show/maths';
import { stage } from '../show/stage';
import { fill, type Letter, Row } from '../show/type';

/** LIKE: hearts rain down, pile up on the letters and can be shoved about with the mouse. */

const HOLD = 3.1;
/** The scene before turns the screen pale from the middle, and is done by now. */
const SHOWN = 0.86;
/** When each letter falls: the ones in the middle first, onto the first pale stripes. */
const FALLS = [0.56, 0.42, 0.48, 0.62] as const;
const LANDED = 1.1;

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  turn: number;
  spin: number;
  picture: number;
}

interface Block {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Drawn on a square from -12 to 12. */
const SHAPES = [
  // A heart, a speech bubble, a paper plane and the two arrows of a repost
  'M0 10.500C-14 1-11.500-9-6-9-3-9-1-7.500 0-5 1-7.500 3-9 6-9 11.500-9 14 1 0 10.500z',
  'M0-10a10 9.500 0 1 1-4.500 18.500L-9.500 10l1.300-4.600A9.500 9.500 0 0 1 0-10z',
  'M-11-2 11-10.500 3.500 11-.5 2.500z',
  'M-10-2v-2.500a4 4 0 0 1 4-4H4V-12l7 5.500L4-1v-3.500H-6V-2zM10 2v2.500a4 4 0 0 1-4 4H-4V12l-7-5.500L-4 1v3.500H6V2z',
];
const COLOURS = ['#e10600', '#ffffff', '#1b1919'];

function pictures(): HTMLCanvasElement[] {
  return SHAPES.flatMap((shape) =>
    COLOURS.map((colour) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      const context = canvas.getContext('2d')!;
      context.translate(80, 80);
      context.scale(6.4, 6.4);
      context.fillStyle = colour;
      context.fill(new Path2D(shape));
      return canvas;
    }),
  );
}

/** The solid parts of a letter, so things can rest on the foot of the L or inside the E. */
function solid({ text, x, y, width, height, dy }: Letter): Block[] {
  const box = (left: number, top: number, right: number, bottom: number) => ({
    left: x + left * width,
    top: y + dy + top * height,
    right: x + right * width,
    bottom: y + dy + bottom * height,
  });
  if (text === 'L') return [box(0.05, 0, 0.55, 1), box(0.05, 0.78, 0.96, 1)];
  if (text === 'E')
    return [
      box(0.05, 0, 0.5, 1),
      box(0.05, 0, 0.94, 0.2),
      box(0.05, 0.4, 0.9, 0.6),
      box(0.05, 0.8, 0.94, 1),
    ];
  if (text === 'K')
    return [
      box(0.05, 0, 0.5, 1),
      box(0.45, 0.3, 0.7, 0.7),
      box(0.65, 0, 0.98, 0.3),
      box(0.65, 0.7, 0.98, 1),
    ];
  return [box(0.12, 0, 0.88, 1)];
}

export function startLike(section: HTMLElement): void {
  const back = section.querySelector<HTMLElement>('.back')!;
  const front = section.querySelector<HTMLElement>('.front')!;
  const note = section.querySelector<HTMLElement>('.note')!;
  const word = section.querySelector<HTMLElement>('.word')!;
  word.replaceChildren();
  const row = new Row([word], 'LIKE');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  // The letters are above the stripes of the scene before, the hearts above the letters.
  front.prepend(word, canvas);
  const context = canvas.getContext('2d')!;
  const stamps = pictures();
  const balls: Ball[] = [];
  let count = 0;
  let owed = 0;
  let scale = 1;
  let before = { x: 0, y: 0 };
  let text: Block = { left: 0, top: 0, right: 0, bottom: 0 };

  stage.onSize(() => {
    const { width, height, foot } = stage.frame;
    const edge = clamp(width * 0.022, 16, 36);
    const tall = height - foot;
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = note;
    const [from, to] = [tall * 0.3, Math.min(tall * 0.72, offsetTop - 16)];
    fill([row], { x: edge, y: from, width: width - edge * 2, height: to - from }, 0);
    // The text is as solid as the letters above it are, so nothing covers it.
    text = {
      left: offsetLeft - 8,
      top: Math.min(offsetTop - 8, row.letters[0]!.y + row.letters[0]!.height),
      right: offsetLeft + offsetWidth,
      bottom: offsetTop + offsetHeight + 40,
    };
    scale = Math.min(devicePixelRatio, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.style.cssText = `width:${width}px;height:${height}px`;
  });

  function drop(ball: Partial<Ball>, width: number, height: number): Ball {
    const i = count++;
    const kind = chance(i) < 0.74 ? 0 : 1 + Math.floor(chance(i + 11) * 3);
    const colour = kind === 0 ? (chance(i + 5) < 0.72 ? 0 : 1) : 1 + (i % 2);
    return Object.assign(ball, {
      x: (0.06 + 0.88 * chance(i + 2)) * width,
      y: -height * (0.08 + 0.3 * chance(i + 3)),
      vx: (chance(i + 4) - 0.5) * 300,
      vy: 200,
      r: clamp(Math.min(width, height) * 0.036, 14, 34) * mix(0.62, 1.4, chance(i + 6) ** 2),
      turn: (chance(i + 7) - 0.5) * 2,
      spin: (chance(i + 8) - 0.5) * 6,
      picture: kind * 3 + colour,
    }) as Ball;
  }

  function step(dt: number, width: number, floor: number, blocks: Block[], shake: number): void {
    for (const ball of balls) {
      ball.vy += 2300 * dt;
      ball.vx += shake * (chance(ball.r) - 0.5) * 900 * dt;
      ball.vy -= Math.abs(shake) * 2600 * dt * chance(ball.r + 1);
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.turn += ball.spin * dt;
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i]!;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reach = (a.r + b.r) * 0.94;
        if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
        const far = Math.hypot(dx, dy);
        if (far >= reach || far < 0.01) continue;
        const [nx, ny] = [dx / far, dy / far];
        const push = (reach - far) * 0.5;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const along = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (along > 0) continue;
        const kick = along * 0.58;
        a.vx += nx * kick;
        a.vy += ny * kick;
        b.vx -= nx * kick;
        b.vy -= ny * kick;
      }
      for (const { left, top, right, bottom } of blocks) {
        const dx = a.x - clamp(a.x, left, right);
        const dy = a.y - clamp(a.y, top, bottom);
        const far = Math.hypot(dx, dy);
        const reach = a.r * 0.88;
        if (far >= reach) continue;
        if (far < 0.01) {
          // Inside the letter: leave by the nearest side.
          const ways = [a.x - left, right - a.x, a.y - top];
          const way = ways.indexOf(Math.min(...ways));
          if (way === 0) a.x = left - reach;
          else if (way === 1) a.x = right + reach;
          else a.y = top - reach;
          continue;
        }
        const [nx, ny] = [dx / far, dy / far];
        a.x += nx * (reach - far);
        a.y += ny * (reach - far);
        const along = a.vx * nx + a.vy * ny;
        if (along >= 0) continue;
        a.vx -= nx * along * 1.3;
        a.vy -= ny * along * 1.3;
        a.vx *= 0.985;
        a.spin = mix(a.spin, a.vx / a.r, 0.2);
      }
      if (a.y > floor - a.r * 0.88) {
        a.y = floor - a.r * 0.88;
        if (a.vy > 0) a.vy *= -0.3;
        a.vx *= 0.97;
        a.spin = mix(a.spin, a.vx / a.r, 0.3);
      }
      if (a.x < a.r || a.x > width - a.r) {
        a.x = clamp(a.x, a.r, width - a.r);
        a.vx *= -0.5;
      }
    }
  }

  stage.pin(section, { hold: HOLD, stops: [2], over: true }, ({ at, leave }, frame) => {
    const { width, height, dt, x, y, near } = frame;
    back.style.visibility = at >= SHOWN ? 'visible' : 'hidden';
    front.style.visibility = at >= FALLS[1] ? 'visible' : 'hidden';
    note.style.opacity = String(ease(at, 1.2, 1.5));
    note.inert = at < 1.2;
    if (at < FALLS[1]) {
      balls.length = 0;
      return undefined;
    }
    row.lean(x, y, 45 * near, height * 0.35);
    row.letters.forEach((letter, i) => {
      const landed = spring(part(at, FALLS[i]!, FALLS[i]! + 0.48));
      letter.dy = (landed - 1) * height;
    });
    row.apply();

    const most = width < 700 ? 70 : 170;
    if (stage.playing) {
      if (at > LANDED) owed += dt * (width < 700 ? 34 : 62);
      while (owed >= 1) {
        owed--;
        if (balls.length < most) balls.push(drop({}, width, height));
      }
      const blocks = [text, ...row.letters.flatMap(solid)];
      const hand = { vx: (x - before.x) / dt, vy: (y - before.y) / dt };
      for (const ball of balls) {
        const dx = ball.x - x;
        const dy = ball.y - y;
        const far = Math.hypot(dx, dy) || 1;
        const reach = ball.r + 74;
        if (near < 0.4 || far > reach) continue;
        ball.vx += (dx / far) * (reach - far) * 26 + hand.vx * 0.16;
        ball.vy += (dy / far) * (reach - far) * 26 + hand.vy * 0.16;
      }
      const shake = clamp(frame.speed, -3, 3) * (leave > 0 ? 0 : 1);
      for (let i = 0; i < 2; i++)
        step(Math.min(dt, 0.033) / 2, width, height - frame.foot, blocks, shake);
      before = { x, y };
    }

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const ball of balls) {
      const cos = Math.cos(ball.turn) * scale;
      const sin = Math.sin(ball.turn) * scale;
      context.setTransform(cos, sin, -sin, cos, ball.x * scale, ball.y * scale);
      const size = ball.r * 2.3;
      context.drawImage(stamps[ball.picture]!, -size / 2, -size / 2, size, size);
    }
    return at >= SHOWN ? 'light' : undefined;
  });
}
