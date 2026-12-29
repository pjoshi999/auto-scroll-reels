import { chance, clamp, ease, mix, part, spring } from '../show/maths';
import { stage } from '../show/stage';

/** The steps are dealt out like cards, and tilt towards the pointer. */

/** The first card leaves the pile here, in screens of scrolling. The others follow. */
const FIRST = 0.12;
const NEXT = 0.2;
/** How long a card is on its way. */
const DEAL = 0.62;

export function startInstall(section: HTMLElement): void {
  const deck = section.querySelector<HTMLElement>('.deck')!;
  const panel = section.querySelector<HTMLElement>('.panel')!;
  const cards = [...deck.children].map((item) => {
    const card = document.createElement('div');
    card.className = 'card';
    const side = document.createElement('div');
    side.className = 'side';
    side.append(...item.childNodes);
    const rear = document.createElement('div');
    rear.className = 'rear';
    rear.setAttribute('aria-hidden', 'true');
    card.append(side, rear);
    item.append(card);
    const tilt = { x: 0, y: 0, up: 0, tx: 0, ty: 0, tup: 0 };
    item.addEventListener('pointermove', (event) => {
      const { clientX, clientY, pointerType } = event as PointerEvent;
      if (pointerType !== 'mouse') return;
      const box = item.getBoundingClientRect();
      tilt.tx = ((clientX - box.left) / box.width - 0.5) * 2;
      tilt.ty = ((clientY - box.top) / box.height - 0.5) * 2;
      tilt.tup = 1;
    });
    item.addEventListener('pointerleave', () => Object.assign(tilt, { tx: 0, ty: 0, tup: 0 }));
    return { item: item as HTMLElement, card, tilt, x: 0, y: 0, top: 0 };
  });
  /** By now all cards lie open. */
  const rest = FIRST + (cards.length - 1) * NEXT + DEAL + 0.06;
  const hold = rest + 0.5;

  /** Whether all of them fit next to each other, under the text. */
  let row = false;
  /** How large the cards are in the pile, so that it fits next to the title. */
  let piled = 1;
  /** How far they lean on the table, in degrees. A wide one would reach the dock. */
  let leaning = 5;
  stage.onSize(() => {
    const { width, height, foot } = stage.frame;
    // What is left for the cards between the text and the dock.
    section.classList.add('row');
    const free = height - foot - 92 - panel.offsetHeight - 18;
    row = width >= 900 && free >= 206;
    section.classList.toggle('row', row);
    section.style.setProperty('--card-height', `${Math.min(free, height * 0.42, 380)}px`);
    section.style.setProperty('--hold', String(row ? hold : 0));
    section.style.setProperty('--rest', String(row ? rest : 0));
    const home = { x: width * 0.76, y: (height - foot) * 0.33 };
    const wide = cards[0]!.item.offsetWidth;
    piled = Math.min(1, (width * 0.24) / wide);
    leaning = Math.min(5, 1300 / wide);
    for (const one of cards) {
      const box = one.item.getBoundingClientRect();
      const origin = section.getBoundingClientRect();
      one.x = home.x - (box.left - origin.left + box.width / 2);
      one.y = home.y - (one.item.offsetTop + deck.offsetTop + box.height / 2);
      one.top = box.top - origin.top;
    }
  });

  stage.pin(section, { hold, stops: [rest] }, ({ at, enter, top }, { dt, height, time }) => {
    panel.style.transform = row ? `translateY(${(1 - ease(enter, 0.2, 1)) * 90}px)` : '';
    cards.forEach(({ card, tilt, x, y, top: place }, i) => {
      const from = FIRST + i * NEXT;
      const real = section.getBoundingClientRect().top;
      const k = row ? part(at, from, from + DEAL) : part((real + place) / height, 0.98, 0.62);
      const dealt = spring(k);
      const flat = row ? ease(k, 0.05, 0.6) : ease(k, 0, 0.9);
      const quick = 1 - Math.exp(-dt / 0.09);
      tilt.x += (tilt.tx - tilt.x) * quick;
      tilt.y += (tilt.ty - tilt.y) * quick;
      tilt.up += (tilt.tup - tilt.up) * quick;
      const lean = (chance(i + 2) - 0.5) * leaning;
      const pile = row
        ? { x: x + i * 3, y: y - i * 4, turn: (chance(i + 8) - 0.5) * 16 }
        : { x: 0, y: 60, turn: 0 };
      const arc = Math.sin(clamp(k) * Math.PI) * (row ? -120 : 0);
      card.style.transform =
        `translate3d(${pile.x * (1 - dealt)}px,${pile.y * (1 - dealt) + arc - tilt.up * 14}px,${tilt.up * 60}px)` +
        `scale(${row ? mix(piled, 1, dealt) : 1})` +
        `rotateZ(${mix(pile.turn, row ? lean * (1 - tilt.up) : 0, dealt)}deg)` +
        `rotateY(${(1 - flat) * -180 + tilt.x * 16}deg)rotateX(${tilt.y * -14 + Math.sin(time * 1.1 + i) * (row ? 1.5 : 0)}deg)`;
      card.style.setProperty('--shine', `${50 + tilt.x * 50}% ${50 + tilt.y * 50}%`);
      card.style.setProperty('--up', tilt.up.toFixed(3));
    });
    void top;
    return 'light';
  });
}
