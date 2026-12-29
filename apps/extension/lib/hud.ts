import type { SocialUi } from './social';
import type { StatusLine } from './words';

// Painted without a web font: Chrome would have to open the font file to every page.
const STYLE = `
:host { all: initial; }
.pill {
  position: fixed; top: 16px; right: 16px; z-index: 2147483000;
  display: flex; align-items: center; gap: 9px;
  padding: 7px 8px 7px 10px; border-radius: 999px;
  background: #1b1919; color: #fff; box-shadow: 0 0 0 1px #ffffff2e;
  font: 600 13px/1.3 system-ui, sans-serif;
  opacity: .72; transition: opacity 160ms, background-color 160ms;
}
.pill:hover, .pill:focus-within, .pill[data-tone=problem], .pill[data-tone=wait], .pill[data-flash], .pill[data-ask] { opacity: 1; }
.pill[hidden] { display: none; }

/* An eye: open when it works, shut while it waits, and a mark when something is wrong. */
.eye {
  flex: none; box-sizing: border-box; width: 20px; height: 20px; border-radius: 44%;
  background: radial-gradient(circle at 50% 42%, #1b1919 2.4px, #e10600 3px 6px, #fff 6.6px);
}
[data-tone=wait] .eye, [data-tone=off] .eye { height: 3px; border-radius: 2px; background: #a39c9a; }
[data-tone=problem] .eye { border-radius: 50%; background: #e10600; font-weight: 800; line-height: 20px; text-align: center; }
[data-tone=problem] .eye::before { content: "!" / ""; }

.pill[data-flash] { background: #e10600; }
.pill[data-flash] .eye {
  height: 20px; border-radius: 44%;
  background: radial-gradient(circle at 50% 42%, #1b1919 4.6px, #fff 5.2px);
}
.pill[data-flash] .eye::before { content: none; }

.pill[data-ask] { max-width: 420px; padding: 12px 12px 12px 16px; border-radius: 22px; font-size: 15px; }
.pill[data-ask] .eye { display: none; }

.choices { display: flex; gap: 6px; }
.choices:empty { display: none; }
button {
  padding: 4px 10px; border: 0; border-radius: 999px;
  background: #ffffff24; color: inherit; font: inherit; white-space: nowrap; cursor: pointer;
}
.pill[data-ask] button { padding: 7px 13px; }
button:hover { background: #ffffff3d; }
.pill .main { background: #e10600; }
.pill .main:hover { background: #ff2a1a; }
button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
button[hidden] { display: none; }

.number {
  position: fixed; z-index: 2147483000; display: grid; place-content: center;
  width: 30px; height: 30px; border-radius: 50%; background: #e10600; color: #fff;
  font: 700 17px/1 system-ui, sans-serif; box-shadow: 0 0 0 2px #fff; pointer-events: none;
}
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
  const eye = document.createElement('span');
  eye.className = 'eye';
  const text = document.createElement('span');
  const button = (label: string, onClick: () => void) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    node.addEventListener('click', onClick);
    return node;
  };
  const setup = button('Fix it', handlers.onSetup);
  setup.className = 'main';
  const off = button('Turn off', handlers.onOff);
  pill.append(eye, text, setup, off);
  const choices = document.createElement('span');
  choices.className = 'choices';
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
      if (options.length > 1) choices.firstElementChild?.classList.add('main');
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
