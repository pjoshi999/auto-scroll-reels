import type { SocialUi } from './social';
import type { StatusLine } from './words';

const STYLE = `
:host { all: initial; }
.pill {
  position: fixed; top: 16px; right: 16px; z-index: 2147483000;
  display: flex; align-items: center; gap: 9px;
  padding: 7px 8px 7px 13px; border-radius: 999px;
  background: #17171c; color: #fff; box-shadow: 0 0 0 1px #ffffff2e;
  font: 500 13px/1.3 system-ui, sans-serif;
  opacity: .62; transition: opacity 160ms, background-color 160ms, color 160ms;
}
.pill[data-ask] { opacity: 1; max-width: 420px; border-radius: 18px; padding: 12px 12px 12px 16px; font-size: 15px; }
.pill[data-ask] .dot { display: none; }
.pill[data-ask] button { padding: 7px 12px; white-space: nowrap; }
.pill[data-ask] .yes { background: #ffc933; color: #17171c; }
.number {
  position: fixed; z-index: 2147483000; display: grid; place-content: center;
  width: 30px; height: 30px; border-radius: 50%; background: #ffc933; color: #17171c;
  font: 700 17px/1 system-ui, sans-serif; box-shadow: 0 0 0 2px #17171c; pointer-events: none;
}
.pill:hover, .pill:focus-within, .pill[data-tone=problem], .pill[data-tone=wait], .pill[data-flash] { opacity: 1; }
.pill[hidden] { display: none; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #8a8a92; }
[data-tone=on] .dot { background: #ffc933; }
[data-tone=problem] .dot { background: #ff7b6e; }
.pill[data-flash] { background: #ffc933; color: #17171c; }
.pill[data-flash] .dot { background: #17171c; }
button {
  font: inherit; color: inherit; cursor: pointer; border: 0; border-radius: 999px;
  padding: 4px 9px; background: #ffffff24;
}
.pill[data-flash] button { background: #17171c1f; }
button:hover { background: #ffffff3d; }
button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
button[hidden] { display: none; }
`;

export interface Hud extends SocialUi {
  show(line: StatusLine | null): void;
  flash(text: string, ms?: number): void;
  remove(): void;
}

/** The small pill on Instagram that says the camera is on and what was just understood. */
export function createHud(handlers: { onOff(): void; onSetup(): void }): Hud {
  const host = document.createElement('auto-scroll-reels-hud');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = STYLE;

  const pill = document.createElement('div');
  pill.className = 'pill';
  pill.setAttribute('role', 'status');
  pill.hidden = true;
  const dot = document.createElement('span');
  dot.className = 'dot';
  const text = document.createElement('span');
  const button = (label: string, onClick: () => void) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.addEventListener('click', onClick);
    return node;
  };
  const setup = button('Fix it', handlers.onSetup);
  const off = button('Turn off', handlers.onOff);
  pill.append(dot, text, setup, off);
  const choices = document.createElement('span');
  choices.style.cssText = 'display:flex;gap:6px';
  const numbers = document.createElement('div');
  pill.append(choices);
  root.append(style, pill, numbers);
  document.documentElement.append(host);

  let line: StatusLine | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asking = false;
  const stopAsking = () => {
    asking = false;
    delete pill.dataset.ask;
    choices.replaceChildren();
    off.hidden = false;
  };
  const render = () => {
    pill.hidden = line === null;
    if (!line) return;
    pill.dataset.tone = line.tone;
    text.textContent = line.text;
    setup.hidden = !line.setup;
  };

  return {
    show(next) {
      line = next;
      if (asking || (pill.dataset.flash !== undefined && next !== null)) return;
      render();
    },
    ask(message, options) {
      clearTimeout(timer);
      stopAsking();
      delete pill.dataset.flash;
      asking = true;
      pill.hidden = false;
      pill.dataset.ask = '';
      text.textContent = message;
      setup.hidden = true;
      off.hidden = true;
      choices.append(...options.map(({ label, onClick }) => button(label, onClick)));
      if (options.length > 1) choices.firstElementChild?.classList.add('yes');
    },
    tell(message) {
      stopAsking();
      this.flash(message, 2600);
    },
    number(elements) {
      numbers.replaceChildren(
        ...elements.map((element, index) => {
          const { left, top } = element.getBoundingClientRect();
          const badge = document.createElement('span');
          badge.className = 'number';
          badge.textContent = String(index + 1);
          badge.style.left = `${left + 6}px`;
          badge.style.top = `${top + 4}px`;
          return badge;
        }),
      );
    },
    flash(message, ms = 900) {
      clearTimeout(timer);
      pill.dataset.flash = '';
      text.textContent = message;
      timer = setTimeout(() => {
        delete pill.dataset.flash;
        render();
      }, ms);
    },
    remove: () => host.remove(),
  };
}
