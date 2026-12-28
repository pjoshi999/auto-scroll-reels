import { clamp, ease, follow, mix } from '../show/maths';
import { stage } from '../show/stage';

/**
 * The list of commands. The line in the middle of the screen stretches out, and a band slides over
 * the one under the pointer, from the side the pointer came from.
 */
export function startCommands(section: HTMLElement): void {
  const touch = matchMedia('(hover: none)');
  const rows = [...section.querySelectorAll<HTMLTableRowElement>('tbody tr')].map((row) => {
    const head = row.querySelector<HTMLElement>('th')!;
    const text = document.createElement('span');
    text.append(...head.childNodes);
    head.append(text);
    const band = document.createElement('span');
    band.className = 'band';
    band.setAttribute('aria-hidden', 'true');
    const said = [...row.querySelectorAll('td')].map((cell) => cell.textContent).filter(Boolean);
    const line = [text.textContent, ...said]
      .map((part, i) => `<${i ? 'i' : 'b'}>${part}</${i ? 'i' : 'b'}>`)
      .join('');
    band.innerHTML = `<span>${line.repeat(4)}</span>`;
    head.append(band);
    const swing = (event: PointerEvent, on: boolean) => {
      if (event.pointerType !== 'mouse') return;
      const { top, height } = row.getBoundingClientRect();
      row.style.setProperty('--from', event.clientY < top + height / 2 ? '-101%' : '101%');
      // The side has to be set before the band starts to move.
      if (on) void band.offsetWidth;
      row.classList.toggle('on', on);
    };
    row.addEventListener('pointerenter', (event) => swing(event, true));
    row.addEventListener('pointerleave', (event) => swing(event, false));
    return { row, head, text, narrow: 50, wide: 100, now: 50, top: 0, height: 0 };
  });

  stage.onSize(() => {
    for (const one of rows) {
      const room = one.head.clientWidth - one.text.offsetLeft - 28;
      const width = (stretch: number) => {
        one.text.style.fontStretch = `${stretch}%`;
        return one.text.offsetWidth;
      };
      const [narrow, wide] = [width(50), width(150)];
      one.wide = clamp(50 + ((room - narrow) / (wide - narrow)) * 100, 50, 150);
      one.top = one.row.offsetTop;
      one.height = one.row.offsetHeight;
    }
  });

  stage.watch(section, (_, { height, dt, speed }) => {
    const { top } = section.getBoundingClientRect();
    for (const one of rows) {
      const middle = (top + one.top + one.height / 2) / height;
      const close = 1 - ease(Math.abs(middle - 0.5), 0.02, 0.42);
      one.now = mix(one.now, mix(50, one.wide, close), follow(dt, 0.08));
      one.text.style.fontStretch = `${one.now.toFixed(1)}%`;
      one.text.style.transform = `skewX(${clamp(speed * -5, -16, 16)}deg)`;
      if (touch.matches)
        one.row.classList.toggle('on', Math.abs(middle - 0.5) * height < one.height / 2);
    }
    return 'light';
  });
}
