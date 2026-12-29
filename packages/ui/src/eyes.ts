const SVG = 'http://www.w3.org/2000/svg';

export interface EyesPose {
  /** -1 looks up, 1 looks down. */
  gaze: number;
  /** -1 looks left, 1 looks right. */
  side?: number;
  /** 0 open, 1 shut. */
  closed: number;
}

export interface Eyes {
  readonly element: SVGSVGElement;
  set(pose: EyesPose): void;
}

let ids = 0;

type Attributes = Record<string, string | number>;

function el(name: string, attributes: Attributes, ...children: SVGElement[]): SVGElement {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

/** Between a circle and a box, like the Os on the website. */
function squircle(r: number): string {
  const k = r * 0.866;
  return `M0 ${-r}C${k} ${-r} ${r} ${-k} ${r} 0S${k} ${r} 0 ${r}S${-r} ${k} ${-r} 0S${-k} ${-r} 0 ${-r}Z`;
}

const gradient = (kind: string, attributes: Attributes, stops: [number, string][]) =>
  el(
    kind,
    attributes,
    ...stops.map(([offset, colour]) => el('stop', { offset, 'stop-color': colour })),
  );

const LID = 'var(--lid, var(--coal))';

/** Half the opening of an eye. The iris may leave it, the way it does on a real ball. */
const OPEN = 42;

/** The Auto Scroll Reels eyes. They copy whatever pose they are given. Their lids are painted in --lid. */
export function createEyes(): Eyes {
  const id = `eyes-${ids++}`;
  const part = (name: string, ...children: SVGElement[]) =>
    el('g', { 'data-part': name }, ...children);
  const across = `M-50 0Q0 9 50 0`;

  const eyes = [50, 152].map((x) => {
    const iris = part(
      'iris',
      el('circle', { r: 26, fill: `url(#${id}-iris)` }),
      // Dashes on a wide ring are the fibres of an iris.
      el('circle', {
        r: 18.5,
        fill: 'none',
        stroke: '#ffb9ab',
        'stroke-opacity': 0.34,
        'stroke-width': 12,
        'stroke-dasharray': '.75 1.777',
      }),
      el('circle', { r: 12, fill: '#131111' }),
    );
    const shine = part(
      'shine',
      el('path', { d: 'M-14-15l8-2.2v10.6l-8 1zM-4.4-17.6l6.4-1.2v10.4l-6.4 .8z', fill: '#fff' }),
      el('circle', { cx: 9, cy: 10, r: 2.6, fill: '#fff', 'fill-opacity': 0.55 }),
    );
    const upper = part(
      'lid',
      el('rect', { x: -50, width: 100, height: 20, fill: `url(#${id}-shade)`, class: 'shade' }),
      el('path', { d: `${across}V-120H-50Z`, fill: LID }),
      el('path', { d: across, class: 'crease' }),
    );
    const lower = part('lid', el('path', { d: `${across}V120H-50Z`, fill: LID }));
    const node = el(
      'g',
      { transform: `translate(${x} 50)` },
      el('path', { d: squircle(48.5), fill: LID }),
      el(
        'g',
        { 'clip-path': `url(#${id}-open)` },
        el('rect', { x: -50, y: -50, width: 100, height: 100, fill: `url(#${id}-ball)` }),
        iris,
        shine,
        lower,
        upper,
      ),
    );
    return { node, iris, shine, upper, lower };
  });

  const element = el(
    'svg',
    { viewBox: '0 0 202 100', class: 'eyes', 'aria-hidden': 'true' },
    el('clipPath', { id: `${id}-open` }, el('path', { d: squircle(OPEN) })),
    gradient('radialGradient', { id: `${id}-ball`, cx: 0.44, cy: 0.5, r: 0.56 }, [
      [0.5, '#fff'],
      [0.78, '#e3d2ce'],
      [1, '#7d6a67'],
    ]),
    gradient('radialGradient', { id: `${id}-iris` }, [
      [0.4, '#ff2a1a'],
      [0.72, '#d00500'],
      [0.9, '#8c0400'],
      [1, '#2b0504'],
    ]),
    gradient('linearGradient', { id: `${id}-shade`, x2: 0, y2: 1 }, [
      [0, 'rgb(20 12 12 / .5)'],
      [1, 'rgb(20 12 12 / 0)'],
    ]),
    ...eyes.map(({ node }) => node),
  ) as SVGSVGElement;

  return {
    element,
    set({ gaze, side = 0, closed }) {
      const up = Math.max(-1, Math.min(1, gaze));
      const across = Math.max(-1, Math.min(1, side));
      // Lids follow the gaze down, the way real ones do.
      const lid = Math.min(1, Math.max(closed, up * 0.34));
      const top = (-1.35 + lid * 1.55) * OPEN;
      const low = (1.3 - Math.max(0, lid - 0.2) * 1.35) * OPEN;
      for (const eye of eyes) {
        // A ball that turns shows its iris from the side.
        const turned = `scale(${1 - Math.abs(across) * 0.12}, ${1 - Math.abs(up) * 0.14})`;
        eye.iris.style.transform = `translate(${across * 18}px, ${up * 19}px) ${turned}`;
        eye.shine.style.transform = `translate(${across * 13}px, ${up * 14}px)`;
        eye.upper.style.transform = `translateY(${top}px)`;
        eye.lower.style.transform = `translateY(${low}px)`;
      }
      element.classList.toggle('shut', lid === 1);
    },
  };
}
