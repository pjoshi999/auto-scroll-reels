import type { Glass } from './gl';
import { clamp, follow } from './maths';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The face in front of the camera, while the demo runs. Up is -1, down is 1. */
export interface You {
  gaze: number;
  pitch: number;
  closed: number;
}

export interface Frame {
  /** Seconds. Stands still while the show is paused. */
  readonly time: number;
  /** Seconds since the page opened. Never stands still. */
  readonly life: number;
  /** Seconds since the last frame. */
  readonly dt: number;
  readonly width: number;
  readonly height: number;
  /** How much of the bottom a phone may cover with its address bar. */
  readonly foot: number;
  /** Where the pointer is, a little behind the real one. */
  readonly x: number;
  readonly y: number;
  /** 1 while a mouse is on the page, 0 on a phone or after it has left. */
  readonly near: number;
  /** How fast the page scrolls, in screens a second. */
  readonly speed: number;
  readonly you: You | null;
}

/** Where a section stands. */
export interface View {
  /** 0 to 1 while it comes up from below. */
  enter: number;
  /** How many screens of scrolling it has been held in place for. */
  at: number;
  /** 0 to 1 while it leaves at the top. */
  leave: number;
  /** Where its top edge is on the screen, in pixels. */
  top: number;
}

/** What the bar and the dock lie on. */
export type Tone = 'light' | 'dark' | 'red';

/** Says what colour its ground is, once it covers what was there before. */
type Act = (view: View, frame: Frame) => Tone | undefined;

interface Scene {
  element: HTMLElement;
  act: Act;
  view: View;
  over: boolean;
  shown: boolean;
  top: number;
  height: number;
}

/** One loop for the whole page. A scene only says how it looks at a given moment. */
class Stage {
  /** Null when the page has to do without 3D graphics. */
  glass: Glass | null = null;
  playing = true;
  readonly frame = {
    time: 0,
    life: 0,
    dt: 0,
    width: 1,
    height: 1,
    foot: 0,
    x: 0,
    y: 0,
    near: 0,
    speed: 0,
    you: null as You | null,
  };
  /** Places worth stopping at, as a section and how many screens into it. */
  readonly stops: { element: HTMLElement; at: number }[] = [];
  private readonly scenes: Scene[] = [];
  private readonly sizers: (() => void)[] = [];
  private readonly players: (() => void)[] = [];
  private readonly pointer = { x: 0, y: 0, near: 0, moved: false };
  private scroll = 0;
  private last = 0;
  /** Where the scrolling last changed its direction. */
  private turned = 0;
  private slow = 0;

  /** Runs `act` on every frame in which the section is on screen. */
  watch(element: HTMLElement, act: Act): void {
    this.add(element, act, false);
  }

  /**
   * Holds a section in place for so many screens of scrolling. With `over`, it starts on top of the
   * last screen of the section before it, and stays hidden until then.
   */
  pin(
    element: HTMLElement,
    { hold, stops, over = false }: { hold: number; stops: number[]; over?: boolean },
    act: Act,
  ): void {
    element.style.setProperty('--hold', String(hold));
    // Where a link to this section leads: the first stop at which it has something to show.
    element.style.setProperty('--rest', String(stops.find(Boolean) ?? 0));
    element.classList.toggle('over', over);
    for (const at of stops) this.stops.push({ element, at });
    this.add(element, act, over);
  }

  private add(element: HTMLElement, act: Act, over: boolean): void {
    const view = { enter: 0, at: 0, leave: 0, top: 0 };
    this.scenes.push({ element, act, view, over, shown: true, top: 0, height: 0 });
  }

  /** Runs once the stage starts, and whenever the window changes size. */
  onSize(run: () => void): void {
    this.sizers.push(run);
  }

  start(): void {
    this.scroll = scrollY;
    this.measure();
    let { width, height } = this.frame;
    // Phones change the height all the time, as their address bar comes and goes.
    addEventListener('resize', () => {
      const size = this.size();
      if (size.width === width && size.height === height) return;
      ({ width, height } = size);
      this.measure();
    });
    new ResizeObserver(() => this.place()).observe(document.body);
    addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      if (!this.pointer.moved) Object.assign(this.frame, { x: event.clientX, y: event.clientY });
      Object.assign(this.pointer, { x: event.clientX, y: event.clientY, near: 1, moved: true });
    });
    document.documentElement.addEventListener('pointerleave', () => {
      this.pointer.near = 0;
    });
    this.glass?.canvas.addEventListener('webglcontextlost', () => location.reload());
    requestAnimationFrame((time) => {
      this.last = time;
      this.run(time);
    });
  }

  /** Starts or stops everything that moves by itself. */
  play(on: boolean): void {
    this.playing = on;
    for (const run of this.players) run();
  }

  /** Runs when the show is paused or goes on. */
  onPlay(run: () => void): void {
    this.players.push(run);
  }

  /** Shows the page as it is right now, instead of moving towards it. */
  snap(): void {
    this.scroll = scrollY;
  }

  /** Where on the page a stop is. */
  where({ element, at }: { element: HTMLElement; at: number }): number {
    const scene = this.scenes.find((one) => one.element === element);
    return (scene?.top ?? 0) + at * this.frame.height;
  }

  private size() {
    // Without the scroll bar, so letters reach the real edge.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;height:100lvh;visibility:hidden';
    document.body.append(probe);
    const height = probe.offsetHeight || innerHeight;
    probe.style.height = '100svh';
    const foot = height - (probe.offsetHeight || height);
    probe.remove();
    return { width: document.documentElement.clientWidth, height, foot };
  }

  private measure(): void {
    Object.assign(this.frame, this.size());
    this.glass?.resize(this.frame.width, this.frame.height);
    for (const run of this.sizers) run();
    this.place();
  }

  private place(): void {
    for (const scene of this.scenes) {
      scene.top = scene.element.getBoundingClientRect().top + scrollY;
      scene.height = scene.element.offsetHeight;
    }
  }

  private run = (time: number): void => {
    requestAnimationFrame(this.run);
    const { frame, pointer } = this;
    const dt = clamp((time - this.last) / 1000, 0.001, 0.05);
    this.pace(time - this.last);
    this.last = time;
    const before = this.scroll;
    this.scroll += (scrollY - this.scroll) * follow(dt, 0.08);
    if (Math.abs(scrollY - this.scroll) < 0.2) this.scroll = scrollY;
    // A jump, such as a link further down the page, does not play everything in between.
    if (Math.abs(scrollY - this.scroll) > frame.height * 2.5) this.scroll = scrollY;
    frame.dt = dt;
    frame.life += dt;
    if (this.playing) frame.time += dt;
    this.steer();
    frame.speed += ((this.scroll - before) / frame.height / dt - frame.speed) * follow(dt, 0.08);
    const chase = follow(dt, 0.06);
    frame.x += (pointer.x - frame.x) * chase;
    frame.y += (pointer.y - frame.y) * chase;
    frame.near += (pointer.near - frame.near) * follow(dt, 0.2);
    this.glass?.clear();
    const tones = { bar: 'light', dock: 'light' } as { bar: Tone; dock: Tone };
    for (const scene of this.scenes) this.show(scene, tones);
    this.glass?.done();
    const { dataset } = document.documentElement;
    if (dataset.bar !== tones.bar) dataset.bar = tones.bar;
    if (dataset.dock !== tones.dock) dataset.dock = tones.dock;
  };

  /** The bar leaves on the way down and comes back on the way up. */
  private steer(): void {
    const { classList } = document.documentElement;
    const moved = scrollY - this.turned;
    if (scrollY < 40) classList.remove('away');
    else if (Math.abs(moved) > 24) classList.toggle('away', moved > 0);
    if (Math.abs(moved) > 24) this.turned = scrollY;
    const start = this.frame.height * 0.45;
    classList.toggle('on-way', scrollY > start);
    // On the still page the text passes under the bar from the start.
    classList.toggle('pill', scrollY > (this.glass ? start : 8));
  }

  private show(scene: Scene, tones: { bar: Tone; dock: Tone }): void {
    const { height } = this.frame;
    const { view, element } = scene;
    const hold = Math.max(0, scene.height - height);
    const from = this.scroll - scene.top;
    const real = scrollY - scene.top;
    view.enter = clamp(from / height + 1);
    view.at = clamp(from, 0, hold) / height;
    view.leave = clamp((from - hold) / height);
    view.top = real < 0 ? -real : Math.min(0, hold - real);
    const visible = view.leave < 1 && (scene.over ? from >= 0 && real >= 0 : view.enter > 0);
    if (scene.over && visible !== scene.shown) element.toggleAttribute('data-waiting', !visible);
    // One more turn after it has gone, so nothing stays half done.
    const tone = visible || scene.shown ? scene.act(view, this.frame) : undefined;
    scene.shown = visible;
    if (!tone || !visible) return;
    const covers = (y: number) => -real <= y && scene.height - real > y;
    if (covers(36)) tones.bar = tone;
    if (covers(height - this.frame.foot - 40)) tones.dock = tone;
  }

  private pace(ms: number): void {
    if (!this.glass || document.hidden || ms > 200) return;
    this.slow = ms > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 30) return;
    this.slow = 0;
    this.glass.ease();
  }
}

export const stage = new Stage();
