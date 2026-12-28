/** Small things that answer the pointer everywhere on the page. */

/** Puts a label on a roll, so it can move on like a reel does. */
function roll(element: HTMLElement): void {
  const label = document.createElement('span');
  label.className = 'roll';
  label.textContent = element.textContent;
  label.dataset.text = element.textContent ?? '';
  element.replaceChildren(label);
  element.classList.add('rolls');
}

export function startHover(): void {
  for (const link of document.querySelectorAll<HTMLElement>('.bar nav a, .bottom nav a, .btn'))
    roll(link);
  for (const button of document.querySelectorAll<HTMLElement>('.btn')) {
    const place = ({ clientX, clientY }: PointerEvent) => {
      const { left, top, width, height } = button.getBoundingClientRect();
      return { x: clientX - left, y: clientY - top, width, height };
    };
    // The ink comes in where the pointer does, and leaves with it.
    for (const type of ['pointerenter', 'pointerleave'] as const)
      button.addEventListener(type, (event) => {
        const { x, y } = place(event);
        button.style.setProperty('--x', `${x}px`);
        button.style.setProperty('--y', `${y}px`);
        if (type === 'pointerleave') button.style.translate = '';
      });
    button.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const { x, y, width, height } = place(event);
      button.style.translate = `${((x / width - 0.5) * 16).toFixed(1)}px ${((y / height - 0.5) * 12).toFixed(1)}px`;
    });
  }
}
