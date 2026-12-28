import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

/** Where the drawn face looks. Every value is -1 (up) to 1 (down), except closed (0 to 1). */
export interface Pose {
  gaze?: number;
  pitch?: number;
  closed?: number;
}

/** A pose that starts at a time (seconds) and is held for a while. */
export interface Move extends Pose {
  at: number;
  for: number;
}

export interface Clip {
  name: string;
  seconds: number;
  moves: Move[];
}

const FPS = 30;
const OUT = join(import.meta.dirname, '.clips');

/**
 * Draws a face that MediaPipe recognises as one. Runs inside the browser.
 *
 * Using a drawing means no real person's video has to live in this repository,
 * and every test knows exactly where the eyes are looking.
 */
function draw(canvas: HTMLCanvasElement, pose: Required<Pose>): string {
  const c = canvas.getContext('2d')!;
  const { width: W, height: H } = canvas;
  const cx = W / 2;
  const cy = H / 2;
  const R = H * 0.27;
  const sin = Math.sin(pose.pitch * 0.5);
  const cos = Math.cos(pose.pitch * 0.5);
  /** Projects a height on the face, z being how far it sticks out. */
  const Y = (y: number, z: number) => cy + R * (y * cos + z * sin);
  const oval = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 7);
    c.fill();
  };

  const wall = c.createLinearGradient(0, 0, W, H);
  wall.addColorStop(0, '#8d99a3');
  wall.addColorStop(1, '#5f6a72');
  c.fillStyle = wall;
  c.fillRect(0, 0, W, H);
  oval(cx, cy + R * 2.35, R * 1.9, R * 1.1, '#2f4858');
  c.fillStyle = '#c98f6f';
  c.fillRect(cx - R * 0.42, cy + R * 0.8, R * 0.84, R * 0.75);
  oval(cx, cy - R * 0.25, R * 1.02, R * 1.22, '#2b1d16');

  const skin = c.createRadialGradient(cx - R * 0.2, cy - R * 0.2, R * 0.1, cx, cy, R * 1.4);
  skin.addColorStop(0, '#efbf9f');
  skin.addColorStop(0.7, '#d9a07e');
  skin.addColorStop(1, '#a86f52');
  oval(cx, Y(0.1, 0), R * 0.82, R * 1.12 * cos, skin);
  oval(cx, Y(-0.95, 0.1), R * 0.8, R * (0.32 - 0.1 * sin), '#2b1d16');

  for (const side of [-1, 1]) {
    const x = cx + side * R * 0.34;
    const y = Y(-0.12, 0.72);
    oval(x, y - R * 0.03, R * 0.23, R * 0.15, 'rgba(120,70,50,.28)');
    const lid = Math.max(pose.closed, Math.max(0, pose.gaze) * 0.55);
    const open = R * 0.095 * (1 - lid) * (1 + Math.max(0, -pose.gaze) * 0.25) + 0.5;
    const top = y + R * 0.06 - open * 1.7 - R * 0.04;
    c.save();
    c.beginPath();
    c.moveTo(x - R * 0.18, y + R * 0.02);
    c.quadraticCurveTo(x, top, x + R * 0.18, y + R * 0.02);
    c.quadraticCurveTo(x, y + R * 0.12, x - R * 0.18, y + R * 0.02);
    c.fillStyle = '#f6f3ef';
    c.fill();
    c.clip();
    const iris = y + pose.gaze * R * 0.075;
    oval(x, iris, R * 0.078, R * 0.078, '#4a2d1a');
    oval(x, iris, R * 0.036, R * 0.036, '#0b0706');
    oval(x - R * 0.02, iris - R * 0.025, R * 0.013, R * 0.013, '#fff');
    c.restore();
    c.strokeStyle = '#2a1710';
    c.lineCap = 'round';
    c.lineWidth = R * 0.028;
    c.beginPath();
    c.moveTo(x - R * 0.18, y + R * 0.02);
    c.quadraticCurveTo(x, top, x + R * 0.18, y + R * 0.02);
    c.stroke();
    c.lineWidth = R * 0.06;
    c.beginPath();
    c.moveTo(x - side * R * 0.17, Y(-0.38, 0.72));
    c.quadraticCurveTo(x + side * R * 0.03, Y(-0.46, 0.72), x + side * R * 0.22, Y(-0.36, 0.6));
    c.stroke();
  }

  c.strokeStyle = 'rgba(130,75,52,.55)';
  c.lineWidth = R * 0.03;
  c.beginPath();
  c.moveTo(cx - R * 0.07, Y(-0.1, 0.85));
  c.quadraticCurveTo(cx - R * 0.1, Y(0.1, 1), cx - R * 0.14, Y(0.22, 0.95));
  c.stroke();
  oval(cx, Y(0.16, 1.12), R * 0.07, R * 0.08, 'rgba(255,225,200,.45)');
  for (const side of [-1, 1])
    oval(cx + side * R * 0.065, Y(0.27, 1), R * 0.035, R * 0.02, '#7d4530');
  oval(cx, Y(0.3, 0.92), R * 0.17, R * 0.035, 'rgba(120,70,50,.25)');

  c.fillStyle = '#b4594f';
  c.beginPath();
  c.moveTo(cx - R * 0.27, Y(0.56, 0.78));
  c.quadraticCurveTo(cx - R * 0.08, Y(0.47, 0.88), cx, Y(0.51, 0.88));
  c.quadraticCurveTo(cx + R * 0.08, Y(0.47, 0.88), cx + R * 0.27, Y(0.56, 0.78));
  c.quadraticCurveTo(cx, Y(0.72, 0.86), cx - R * 0.27, Y(0.56, 0.78));
  c.fill();
  c.strokeStyle = '#6d2f2a';
  c.lineWidth = R * 0.018;
  c.beginPath();
  c.moveTo(cx - R * 0.26, Y(0.56, 0.78));
  c.quadraticCurveTo(cx, Y(0.6, 0.86), cx + R * 0.26, Y(0.56, 0.78));
  c.stroke();

  return canvas.toDataURL('image/jpeg', 0.92);
}

function poseAt(moves: Move[], t: number): Required<Pose> {
  const pose = { gaze: 0, pitch: 0, closed: 0 };
  for (const move of moves) {
    const ramp = 0.12;
    const amount = Math.min(1, Math.max(0, Math.min(t - move.at, move.at + move.for - t) / ramp));
    pose.gaze += (move.gaze ?? 0) * amount;
    pose.pitch += (move.pitch ?? 0) * amount;
    pose.closed += (move.closed ?? 0) * amount;
  }
  return pose;
}

/** Writes the clip as motion JPEG, the format Chrome's fake camera plays in a loop. */
export async function renderClip(clip: Clip): Promise<string> {
  // Named after what it shows, so a changed clip is never played from the old file.
  const id = createHash('sha1').update(JSON.stringify(clip)).digest('hex').slice(0, 8);
  const file = join(OUT, `${clip.name}-${id}.mjpeg`);
  if (existsSync(file)) return file;
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<canvas width="640" height="480"></canvas>');
  await page.evaluate(`window.draw = ${draw.toString()}`);
  const poses = Array.from({ length: clip.seconds * FPS }, (_, i) => poseAt(clip.moves, i / FPS));
  const frames = await page.evaluate(
    (list) =>
      list.map((pose) =>
        (window as unknown as { draw: typeof draw }).draw(document.querySelector('canvas')!, pose),
      ),
    poses,
  );
  await browser.close();
  writeFileSync(file, Buffer.concat(frames.map((f) => Buffer.from(f.split(',')[1]!, 'base64'))));
  return file;
}
