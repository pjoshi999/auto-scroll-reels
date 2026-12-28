import { clamp, mix } from './maths';

/**
 * Letters that fill a box of any shape. The typeface goes from very narrow to very wide, so the
 * height picks the size and the width picks the stretch.
 */

export const FACE = "'Anybody Variable'";
const NARROW = 50;
export const WIDE = 150;
/** The height of a capital, as a share of the font size. */
const CAP = 0.675;
/** Between two letters, as a share of the font size. */
const GAP = 0.03;
/** Stands for an eye where a word has an O. */
export const EYE = '0';
/** Stands for an opening that something else shows through. */
export const HOLE = '_';

/** The width of each letter at its narrowest and widest, as a share of the font size. */
const widths = new Map<string, readonly [number, number]>([
  [EYE, [0.5, 0.95]],
  [HOLE, [0, 0]],
]);
/**
 * The empty space left and right of a letter at its widest, in thousandths of the font size. At its
 * narrowest it is 6. Only for letters that start or end a row. Safari cannot measure this.
 */
const SIDES: Record<string, readonly [number, number]> = {
  D: [70, 44],
  E: [60, 73],
  F: [49, 61],
  G: [40, 98],
  H: [70, 98],
  K: [70, 12],
  L: [70, 56],
  N: [70, 98],
  O: [40, 43],
  P: [70, 44],
  S: [48, 70],
  U: [66, 79],
  W: [27, 39],
};
/** From the top of a line to its capitals, as a share of the font size. */
let above = 0.2;

/** Waits for the typeface and measures it. False if it does not come. */
export async function loadType(): Promise<boolean> {
  // Safari runs scripts before it has read the styles, and does not know the typeface until then.
  for (let i = 0; !(await document.fonts.load(`900 100px ${FACE}`).catch(() => [])).length; i++) {
    if (i > 300) return false;
    await new Promise(requestAnimationFrame);
  }
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;visibility:hidden;font:900 200px/1 ${FACE};white-space:nowrap`;
  document.body.append(probe);
  const width = (letter: string, stretch: number) => {
    const span = document.createElement('span');
    span.textContent = letter;
    span.style.fontStretch = `${stretch}%`;
    probe.append(span);
    return span.getBoundingClientRect().width / 200;
  };
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    widths.set(letter, [width(letter, NARROW), width(letter, WIDE)]);
  const foot = document.createElement('i');
  foot.style.cssText = 'display:inline-block;width:1px;height:0';
  probe.append(foot);
  above = (foot.getBoundingClientRect().top - probe.getBoundingClientRect().top) / 200 - CAP;
  probe.remove();
  return true;
}

const share = (stretch: number) => (stretch - NARROW) / (WIDE - NARROW);

/** The width of a letter at a stretch, as a share of the font size. */
function advance(letter: string, stretch: number): number {
  const [narrow, wide] = widths.get(letter) ?? [0.37, 1.1];
  return mix(narrow, wide, share(stretch));
}

/** How far the ink of a letter starts from its left, or ends from its right. */
function bearing(letter: string, stretch: number, right: 0 | 1): number {
  const side = SIDES[letter];
  return side ? mix(6, side[right], share(stretch)) / 1000 : 0;
}

export interface Letter {
  readonly text: string;
  /** One for each layer the word is on. An eye has none. */
  readonly elements: HTMLElement[];
  /** The letter's box, in pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** How much wider it wants to be. The others make room. */
  pull: number;
  /** What a scene does to it on top of that, in pixels, degrees and times. */
  dx: number;
  dy: number;
  turn: number;
  wide: number;
  tall: number;
}

/** One line of big letters. */
export class Row {
  readonly letters: Letter[];
  private size = 0;
  private stretch = 100;
  private x = 0;
  private y = 0;
  private width = 0;
  /** The width of a HOLE, in pixels. */
  hole = 0;

  constructor(layers: HTMLElement[], text: string) {
    this.letters = [...text].map((char) => ({
      text: char,
      elements:
        char === EYE || char === HOLE
          ? []
          : layers.map((layer) => {
              const element = document.createElement('span');
              element.textContent = char;
              layer.append(element);
              return element;
            }),
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      pull: 0,
      dx: 0,
      dy: 0,
      turn: 0,
      wide: 1,
      tall: 1,
    }));
  }

  /** How tall the letters are when they reach from edge to edge at this stretch. */
  reach(width: number, stretch: number): number {
    return ((width - this.holes) / (this.sum(stretch) + this.gaps)) * CAP;
  }

  place(x: number, y: number, width: number, height: number): void {
    this.x = x;
    this.y = y;
    this.width = width;
    this.size = height / CAP;
    const room = (width - this.holes) / this.size - this.gaps;
    const [narrow, wide] = [this.sum(NARROW), this.sum(WIDE)];
    this.stretch = clamp(mix(NARROW, WIDE, (room - narrow) / (wide - narrow)), NARROW, WIDE);
    this.apply();
  }

  private get holes(): number {
    return this.letters.filter(({ text }) => text === HOLE).length * this.hole;
  }

  private get gaps(): number {
    return (this.letters.length - 1) * GAP;
  }

  private sum(stretch: number): number {
    return this.letters.reduce((sum, { text }) => sum + advance(text, stretch), 0);
  }

  /** Puts every letter where its place, its pull and its moves say. */
  apply(): void {
    const { size, stretch, letters } = this;
    let each = letters.map(({ pull }) => clamp(stretch + pull, NARROW, WIDE));
    const width = () => letters.reduce((sum, { text }, i) => sum + advance(text, each[i]!), 0);
    if (letters.some(({ pull }) => pull))
      for (let i = 0; i < 4; i++) {
        const back = (this.sum(stretch) - width()) / (this.sum(WIDE) - this.sum(NARROW));
        each = each.map((value) => clamp(value + back * (WIDE - NARROW), NARROW, WIDE));
      }
    // The first and the last letter reach the edges with their ink, not with the space around it.
    const left = bearing(letters[0]!.text, each[0]!, 0) * size;
    const right = bearing(letters.at(-1)!.text, each.at(-1)!, 1) * size;
    const spare = this.width - this.holes + left + right - width() * size;
    const gap = letters.length > 1 ? spare / (letters.length - 1) : 0;
    let x = this.x - left;
    letters.forEach((letter, i) => {
      letter.x = x;
      letter.y = this.y;
      letter.width = letter.text === HOLE ? this.hole : advance(letter.text, each[i]!) * size;
      letter.height = size * CAP;
      x += letter.width + gap;
      for (const { style } of letter.elements) {
        style.fontSize = `${size}px`;
        style.fontStretch = `${each[i]!.toFixed(1)}%`;
        style.transformOrigin = `${letter.width / 2}px ${(above + CAP / 2) * size}px`;
        style.transform =
          `translate(${letter.x + letter.dx}px,${letter.y - above * size + letter.dy}px)` +
          `rotate(${letter.turn}deg)scale(${letter.wide},${letter.tall})`;
      }
    });
  }

  /** Letters near the pointer get wider. */
  lean(x: number, y: number, amount: number, reach: number): void {
    for (const letter of this.letters) {
      const dx = letter.x + letter.width / 2 - x;
      const dy = letter.y + letter.height / 2 - y;
      letter.pull = amount * Math.exp(-(dx * dx + dy * dy) / (reach * reach));
    }
  }
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Stacks rows so that together they fill a box, all as tall as each other, unless one would then be
 * too long or too short for the width. Gives back the height it used.
 */
export function fill(rows: Row[], box: Box, gap: number): number {
  const room = box.height - gap * (rows.length - 1);
  const [least, most] = [WIDE, NARROW].map((stretch) =>
    rows.map((row) => row.reach(box.width, stretch)),
  );
  const sum = (heights: number[]) => heights.reduce((total, height) => total + height, 0);
  // With too little room for all of them to reach both edges, their letters stand a bit apart.
  const low = least!.map((height) => height * Math.min(1, room / sum(least!)));
  const at = (height: number) => rows.map((_, i) => clamp(height, low[i], most![i]));
  let [from, to] = [0, room];
  for (let i = 0; i < 24; i++) {
    const middle = (from + to) / 2;
    if (sum(at(middle)) < room) from = middle;
    else to = middle;
  }
  const heights = at(from);
  const left = room - sum(heights);
  let y = box.y + left / 2;
  rows.forEach((row, i) => {
    row.place(box.x, y, box.width, heights[i]!);
    y += heights[i]! + gap;
  });
  return box.height - left;
}
