import { chance, clamp, ease, mix, part, spring } from '../show/maths';
import { stage } from '../show/stage';

/** The five steps are dealt out like cards, and tilt towards the pointer. */

const HOLD = 2.1;
/** By now all five cards lie open. */
const REST = 1.6;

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

  /** Whether all five fit next to each other, under the text. */
  let row = false;
  stage.onSize(() => {
    const { width, height, foot } = stage.frame;
    // What is left for the cards between the text and the dock.
    section.classList.add('row');
    const free = height - foot - 92 - panel.offsetHeight - 18;
    row = width >= 900 && free >= 206;
    section.classList.toggle('row', row);
    section.style.setProperty('--card-height', `${Math.min(free, height * 0.42, 380)}px`);
    section.style.setProperty('--hold', String(row ? HOLD : 0));
    section.style.setProperty('--rest', String(row ? REST : 0));
    const home = { x: width * 0.76, y: (height - foot) * 0.33 };
    for (const one of cards) {
      const box = one.item.getBoundingClientRect();
      const origin = section.getBoundingClientRect();
      one.x = home.x - (box.left - origin.left + box.width / 2);
      one.y = home.y - (one.item.offsetTop + deck.offsetTop + box.height / 2);
      one.top = box.top - origin.top;
    }
  });

  stage.pin(section, { hold: HOLD, stops: [REST] }, ({ at, enter, top }, { dt, height, time }) => {
    panel.style.transform = row ? `translateY(${(1 - ease(enter, 0.2, 1)) * 90}px)` : '';
    cards.forEach(({ card, tilt, x, y, top: place }, i) => {
      const from = 0.12 + i * 0.2;
      const real = section.getBoundingClientRect().top;
      const k = row ? part(at, from, from + 0.62) : part((real + place) / height, 0.98, 0.62);
      const dealt = spring(k);
      const flat = row ? ease(k, 0.05, 0.6) : ease(k, 0, 0.9);
      const quick = 1 - Math.exp(-dt / 0.09);
      tilt.x += (tilt.tx - tilt.x) * quick;
      tilt.y += (tilt.ty - tilt.y) * quick;
      tilt.up += (tilt.tup - tilt.up) * quick;
      const lean = (chance(i + 2) - 0.5) * 5;
      const pile = row
        ? { x: x + i * 3, y: y - i * 4, turn: (chance(i + 8) - 0.5) * 16 }
        : { x: 0, y: 60, turn: 0 };
      const arc = Math.sin(clamp(k) * Math.PI) * (row ? -120 : 0);
      card.style.transform =
        `translate3d(${pile.x * (1 - dealt)}px,${pile.y * (1 - dealt) + arc - tilt.up * 14}px,${tilt.up * 60}px)` +
        `rotateZ(${mix(pile.turn, row ? lean * (1 - tilt.up) : 0, dealt)}deg)` +
        `rotateY(${(1 - flat) * -180 + tilt.x * 16}deg)rotateX(${tilt.y * -14 + Math.sin(time * 1.1 + i) * (row ? 1.5 : 0)}deg)`;
      card.style.setProperty('--shine', `${50 + tilt.x * 50}% ${50 + tilt.y * 50}%`);
      card.style.setProperty('--up', tilt.up.toFixed(3));
    });
    void top;
    return 'light';
  });
}
