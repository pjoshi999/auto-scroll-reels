import { chance, clamp, mix, smooth } from '../show/maths';
import type { Frame } from '../show/stage';

interface Drop {
  x: number;
  y: number;
  born: number;
  size: number;
}

const circle = (x: number, y: number, r: number) =>
  `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0`;

/** Fills the gap between two circles. Drawn the same way round, so that nothing cancels out. */
function bridge(a: Drop, ra: number, b: Drop, rb: number): string {
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  if (far < 0.5 || ra + rb < 1) return '';
  const [nx, ny] = [-(b.y - a.y) / far, (b.x - a.x) / far];
  const at = ({ x, y }: Drop, r: number) => `${(x + nx * r).toFixed(1)} ${(y + ny * r).toFixed(1)}`;
  return `M${at(a, ra)}L${at(b, rb)}L${at(b, -rb)}L${at(a, -ra)}z`;
}

/** Seconds until a drop has dried. */
const LIFE = 1.15;

/** The trail the pointer leaves. Without a pointer it wanders over the letters on its own. */
export class Ink {
  private readonly drops: Drop[] = [];
  private readonly splash: Drop[] = [];
  /** The newest drop, also after it has dried. A pointer at rest leaves no more ink. */
  private last: Drop | undefined;
  private count = 0;

  /** The wet area as a clip path. `amount` thins it out. */
  path(frame: Frame, amount: number): string {
    const { time, life, width, height, x, y, near } = frame;
    const lone = {
      x: width * (0.5 + 0.4 * Math.sin(time * 0.53 + 0.6)),
      y: height * (0.5 + 0.34 * Math.sin(time * 0.91)),
    };
    const here = { x: mix(lone.x, x, near), y: mix(lone.y, y, near) };
    const { last } = this;
    const far = last ? Math.hypot(here.x - last.x, here.y - last.y) : 99;
    if (life > 1.6 && amount > 0 && far > 3) {
      const steps = Math.min(12, Math.ceil(far / 22));
      const size = clamp(height * 0.085 + far * 0.55, 40, height * 0.2);
      for (let i = 1; i <= steps; i++) {
        const [px, py] = last
          ? [mix(last.x, here.x, i / steps), mix(last.y, here.y, i / steps)]
          : [here.x, here.y];
        const n = this.count++;
        // The trail swells and thins like a loaded brush, and sheds drops when it is quick.
        const wet = size * (0.86 + 0.16 * Math.sin(n * 0.31) + 0.1 * Math.sin(n * 0.83));
        this.last = { x: px, y: py, born: life, size: last ? mix(last.size, wet, 0.3) : wet };
        this.drops.push(this.last);
        if (!last || far < 46 || chance(n) < 0.62) continue;
        const side = (chance(n + 7) < 0.5 ? -1 : 1) * size * (1.15 + chance(n + 3) * 0.9);
        this.splash.push({
          x: px - ((here.y - last.y) / far) * side,
          y: py + ((here.x - last.x) / far) * side,
          born: life,
          size: 5 + chance(n + 5) * size * 0.2,
        });
      }
    }
    let path = '';
    for (const list of [this.drops, this.splash]) {
      while (list.length && life - list[0]!.born > LIFE) list.shift();
      let before: (Drop & { r: number }) | null = null;
      for (const drop of list) {
        const age = (life - drop.born) / LIFE;
        const wet = age < 0.12 ? smooth(age / 0.12) : 1 - smooth((age - 0.12) / 0.88);
        const r = drop.size * amount * wet;
        if (r > 0.5) path += circle(drop.x, drop.y, r);
        // The drops of the trail run into one another.
        if (before && list === this.drops) path += bridge(before, before.r, drop, r);
        before = { ...drop, r };
      }
    }
    return `path("${path || 'M0 0'}")`;
  }
}
