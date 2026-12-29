import clips from '../reels/clips.json';

/** How many reels there are. */
export const COUNT = clips.length;

/** Where a reel is in a picture, in pixels of that picture. */
interface Part {
  picture: CanvasImageSource;
  x: number;
  y: number;
  width: number;
  height: number;
}

const FACE = "'Instrument Sans Variable', system-ui, sans-serif";
/** Like, comment and send, each 24 by 24. */
const BUTTONS = [
  'M12 20.4S3.300 15.400 3.300 9.200A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 8.700 2.700c0 6.200-8.700 11.200-8.700 11.200z',
  'M20.600 20.600l-1.300-4A8.700 8.700 0 1 0 16.600 19.300z',
  'M21.300 3.300 2.700 9.600l7.900 3.800 3.800 7.900zM21.300 3.300 10.600 13.400',
];

/**
 * Paints what lies on top of a reel: the buttons, who posted it and a line about it. On this canvas
 * a reel is 270 by 480.
 */
export async function paintPost(
  context: CanvasRenderingContext2D,
  reel: number,
  { picture, x, y, width, height }: Part,
): Promise<void> {
  await document.fonts.load(`600 13px ${FACE}`);
  const { name, line } = clips[reel]!;

  const shade = context.createLinearGradient(0, 300, 0, 480);
  shade.addColorStop(0, 'rgb(0 0 0 / 0)');
  shade.addColorStop(1, 'rgb(0 0 0 / 0.7)');
  context.fillStyle = shade;
  context.fillRect(0, 300, 270, 180);

  context.strokeStyle = context.fillStyle = '#fff';
  context.lineJoin = context.lineCap = 'round';
  // Keeps it all readable on a bright reel.
  context.shadowColor = 'rgb(0 0 0 / 0.5)';
  context.shadowBlur = 8;
  BUTTONS.forEach((path, i) => {
    context.save();
    context.translate(231, 268 + i * 39);
    context.lineWidth = 2;
    context.stroke(new Path2D(path));
    context.restore();
  });

  // A round piece of the reel itself is the profile picture.
  const ring = new Path2D();
  ring.arc(28, 425, 13.5, 0, Math.PI * 2);
  context.save();
  context.clip(ring);
  const side = width * 0.62;
  context.drawImage(
    picture,
    x + (width - side) / 2,
    y + height * 0.29,
    side,
    side,
    14,
    411,
    28,
    28,
  );
  context.restore();
  context.lineWidth = 1.5;
  context.stroke(ring);

  context.font = `650 13px ${FACE}`;
  context.fillText(name, 49, 429.5);
  const after = 49 + context.measureText(name).width + 9;
  context.font = `600 10.5px ${FACE}`;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(after, 417, context.measureText('Follow').width + 14, 17, 5);
  context.stroke();
  context.fillText('Follow', after + 7, 429);
  context.font = `450 12px ${FACE}`;
  context.fillText(line, 14, 456);
}
