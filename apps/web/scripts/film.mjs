/**
 * Cuts the reels on the website: one film with all of them side by side, and a few stills.
 *
 * Needs ffmpeg, cwebp and a folder with the clips from clips.json, each saved as <id>.mp4:
 *   node apps/web/scripts/film.mjs ~/Downloads/clips
 */
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const source = process.argv[2];
if (!source) throw new Error('Name the folder with the clips.');
const target = fileURLToPath(new URL('../src/reels/', import.meta.url));
const clips = JSON.parse(readFileSync(join(target, 'clips.json'), 'utf8'));

const COLUMNS = 10;
const FPS = 24;
/** Every reel repeats after this many frames, and its end melts into its start for a few more. */
const LOOP = 96;
const MELT = 10;

/** Cuts a clip to 9 by 16. `side` says where, from 0 on the left to 1 on the right. */
const crop = ({ side = 0.5 }) => {
  const [a, b = a] = [side].flat();
  return `crop='min(iw,ih*9/16)':ih:'(iw-ow)*(${a}+(${b - a})*min(t*${FPS / LOOP},1))':0`;
};

/** The best moment of a clip as raw frames, each starting with its brightness and then its colours. */
async function cut(clip, width, height) {
  const length = LOOP + MELT;
  const filters = [
    `setpts=(PTS-STARTPTS)/${clip.speed ?? 1}`,
    `fps=${FPS}`,
    crop(clip),
    `scale=${width}:${height}:flags=lanczos:out_color_matrix=bt709:out_range=tv`,
    'format=yuv420p',
  ];
  const { stdout } = await run(
    'ffmpeg',
    // biome-ignore format: one option and its value per pair
    ['-v', 'error', '-ss', `${clip.from}`, '-i', join(source, `${clip.id}.mp4`), '-an',
      '-vf', filters.join(), '-frames:v', `${length}`, '-f', 'rawvideo', '-'],
    { encoding: 'buffer', maxBuffer: 2 ** 31 - 1 },
  );
  const size = (width * height * 3) / 2;
  if (stdout.length !== size * length) throw new Error(`${clip.id} is too short.`);
  for (let frame = 0; frame < MELT; frame++) {
    const start = frame * size;
    const end = (LOOP + frame) * size;
    const much = (frame + 0.5) / MELT;
    for (let i = 0; i < size; i++)
      stdout[start + i] = Math.round(
        stdout[end + i] + (stdout[start + i] - stdout[end + i]) * much,
      );
  }
  return stdout.subarray(0, size * LOOP);
}

/** Writes the film, with each reel `width` by `height`. */
async function film(name, width, height, quality) {
  const rows = Math.ceil(clips.length / COLUMNS);
  const wide = width * COLUMNS;
  const tall = height * rows;
  const reels = [];
  for (let i = 0; i < clips.length; i += 6)
    reels.push(
      ...(await Promise.all(clips.slice(i, i + 6).map((clip) => cut(clip, width, height)))),
    );
  const coder = spawn(
    'ffmpeg',
    // biome-ignore format: one option and its value per pair
    ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', `${wide}x${tall}`,
      '-r', `${FPS}`, '-colorspace', 'bt709', '-color_range', 'tv', '-i', '-',
      '-c:v', 'libx264', '-preset', 'veryslow', '-crf', `${quality}`, '-profile:v', 'high',
      '-level', '5.0', '-g', `${LOOP}`, '-refs', '4', '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-movflags', '+faststart', join(target, `${name}.mp4`)],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const size = (width * height * 3) / 2;
  for (let frame = 0; frame < LOOP; frame++) {
    const sheet = Buffer.alloc((wide * tall * 3) / 2, 128);
    reels.forEach((reel, i) => {
      // Each one starts somewhere else, so they never all melt at once.
      const at = ((frame + i * 37) % LOOP) * size;
      const x = (i % COLUMNS) * width;
      const y = Math.floor(i / COLUMNS) * height;
      for (let row = 0; row < height; row++)
        reel.copy(sheet, (y + row) * wide + x, at + row * width, at + (row + 1) * width);
      for (const plane of [0, 1])
        for (let row = 0; row < height / 2; row++) {
          const from = at + width * height * (1 + plane / 4) + (row * width) / 2;
          const to = wide * tall * (1 + plane / 4) + ((y / 2 + row) * wide) / 2 + x / 2;
          reel.copy(sheet, to, from, from + width / 2);
        }
    });
    if (!coder.stdin.write(sheet)) await once(coder.stdin, 'drain');
  }
  coder.stdin.end();
  const [code] = await once(coder, 'exit');
  if (code) throw new Error('ffmpeg could not write the film.');
}

const desk = mkdtempSync(join(tmpdir(), 'film-'));
/** Saves one frame as a WebP picture. */
async function picture(name, file, options, quality) {
  const frame = join(desk, `${name}.png`);
  await run('ffmpeg', ['-v', 'error', '-y', '-i', file, ...options, '-frames:v', '1', frame]);
  // biome-ignore format: one option and its value per pair
  await run('cwebp', ['-quiet', '-m', '6', '-q', `${quality}`, frame, '-o', join(target, `${name}.webp`)]);
}

const stills = clips.flatMap(({ still }, i) => (still === undefined ? [] : [i]));
await Promise.all([film('film', 288, 512, 27), film('film-small', 216, 384, 27)]);
await picture('film', join(target, 'film-small.mp4'), [], 74);
for (const i of stills) {
  const filters = `${crop(clips[i])},scale=406:720:flags=lanczos`;
  const options = ['-ss', `${clips[i].still}`, '-vf', filters];
  await picture(`still-${i}`, join(source, `${clips[i].id}.mp4`), options, 80);
}
rmSync(desk, { recursive: true });
