import { clamp, follow, mix } from './show/maths';
import { paintPost } from './show/post';
import { calm, stage, type Tone } from './show/stage';

/** The address of each still, by its file name. */
const STILLS = import.meta.glob<string>('./reels/still-*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/**
 * The page without 3D graphics, and for everyone who asked for less motion: still posters, with
 * eyes that look at the pointer or copy the eyes in front of the camera.
 */
export function startPlain(): void {
  const grounds: [string, Tone][] = [
    ['.sheet', 'light'],
    ['.look .front', 'dark'],
    ['.wall', 'red'],
    ['.nod', 'light'],
    ['.say', 'dark'],
    ['.like', 'light'],
    ['.commands', 'light'],
    ['.nowhere', 'dark'],
    ['.facts', 'dark'],
    ['.install', 'light'],
    ['.chat', 'light'],
    ['.hands', 'red'],
    ['.bottom', 'red'],
  ];
  for (const [selector, tone] of grounds)
    stage.watch(document.querySelector<HTMLElement>(selector)!, () => tone);

  const eyes = [...document.querySelectorAll<HTMLElement>('.eye')];
  const gaze = eyes.map(() => ({ x: 0, y: 0 }));
  stage.watch(document.querySelector('main')!, (_, { x, y, near, dt, you, height }) => {
    eyes.forEach((eye, i) => {
      const box = eye.getBoundingClientRect();
      if (box.bottom < 0 || box.top > height) return;
      const goal = { x: 0, y: 0 };
      if (you) goal.y = Math.abs(you.pitch) > Math.abs(you.gaze) ? you.pitch : you.gaze;
      else if (!calm) {
        const [dx, dy] = [x - box.x - box.width / 2, y - box.y - box.height / 2];
        const reach = near / Math.max(height * 0.4, Math.hypot(dx, dy));
        Object.assign(goal, { x: dx * reach, y: dy * reach });
      }
      const now = gaze[i]!;
      now.x = mix(now.x, goal.x, follow(dt, 0.07));
      now.y = mix(now.y, goal.y, follow(dt, 0.07));
      eye.style.setProperty('--x', clamp(now.x, -1, 1).toFixed(2));
      eye.style.setProperty('--y', clamp(now.y, -1, 1).toFixed(2));
      eye.classList.toggle('shut', you?.closed === 1);
    });
    return undefined;
  });
  addReels();
  stage.start();
}

/** Puts a row of reels under the text about them. They take up their room before they are drawn. */
function addReels(): void {
  const strip = document.createElement('div');
  strip.className = 'strip';
  strip.setAttribute('aria-hidden', 'true');
  for (const [file, address] of Object.entries(STILLS)) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [405, 720];
    strip.append(canvas);
    void paint(canvas.getContext('2d')!, Number(file.match(/\d+/)), address);
  }
  document.querySelector('.look .front')!.append(strip);
}

async function paint(context: CanvasRenderingContext2D, reel: number, address: string) {
  const picture = new Image();
  picture.src = address;
  await picture.decode();
  const { width, height } = picture;
  context.drawImage(picture, 0, 0, context.canvas.width, context.canvas.height);
  context.scale(1.5, 1.5);
  await paintPost(context, reel, { picture, x: 0, y: 0, width, height });
}
