const SVG = 'http://www.w3.org/2000/svg';

export interface EyesPose {
  /** -1 looks up, 1 looks down. */
  gaze: number;
  /** 0 open, 1 shut. */
  closed: number;
}

export interface Eyes {
  readonly element: SVGSVGElement;
  set(pose: EyesPose): void;
}

let ids = 0;

function el(name: string, attributes: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/** The Auto Scroll Reels eyes. They copy whatever pose they are given. */
export function createEyes(lidColour = 'var(--sun)'): Eyes {
  const svg = el('svg', { viewBox: '0 0 200 104', class: 'eyes', 'aria-hidden': 'true' });
  const pupils: SVGElement[] = [];
  const lids: SVGElement[] = [];
  for (const x of [50, 150]) {
    const clip = `auto-scroll-reels-eye-${ids++}`;
    const shape = { cx: x, cy: 52, rx: 42, ry: 48 };
    const mask = el('clipPath', { id: clip });
    mask.append(el('ellipse', shape));
    const inside = el('g', { 'clip-path': `url(#${clip})` });
    const pupil = el('g', { 'data-part': 'pupil' });
    pupil.append(
      el('circle', { cx: x, cy: 52, r: 21, fill: '#17171c' }),
      el('circle', { cx: x + 7, cy: 44, r: 6, fill: '#fff' }),
    );
    const lid = el('g', { 'data-part': 'lid' });
    lid.append(
      el('rect', { x: x - 50, y: -104, width: 100, height: 104, fill: lidColour }),
      el('rect', { x: x - 50, y: -5, width: 100, height: 5, fill: '#17171c' }),
    );
    inside.append(el('ellipse', { ...shape, fill: '#fff' }), pupil, lid);
    svg.append(
      mask,
      inside,
      el('ellipse', { ...shape, fill: 'none', stroke: '#17171c', 'stroke-width': 5 }),
    );
    pupils.push(pupil);
    lids.push(lid);
  }
  return {
    element: svg as SVGSVGElement,
    set({ gaze, closed }) {
      const look = Math.max(-1, Math.min(1, gaze));
      // Lids follow the gaze down, the way real ones do.
      const lid = Math.max(closed, 0.12 + Math.max(0, look) * 0.3 - Math.max(0, -look) * 0.1);
      for (const pupil of pupils) pupil.style.transform = `translateY(${look * 22}px)`;
      for (const part of lids) part.style.transform = `translateY(${4 + Math.min(1, lid) * 98}px)`;
    },
  };
}
