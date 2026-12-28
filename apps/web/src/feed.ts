import { SCENES, type Scene } from './scenes';

/** A tiny endless feed with the same feel as the real one. */
export class Feed {
  private index = 0;

  constructor(
    private readonly element: HTMLElement,
    onReel: (scene: Scene) => void,
  ) {
    this.append(3);
    onReel(SCENES[0]!);
    element.addEventListener('scroll', () => {
      const index = Math.round(element.scrollTop / Math.max(1, element.clientHeight));
      if (index !== this.index) onReel(SCENES[index % SCENES.length]!);
      this.index = index;
      this.append(this.index + 3 - element.children.length);
    });
  }

  step(direction: 1 | -1): void {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.element.scrollTo({
      top: Math.max(0, this.index + direction) * this.element.clientHeight,
      behavior: calm ? 'instant' : 'smooth',
    });
  }

  private append(count: number): void {
    for (let i = 0; i < count; i++) {
      const scene = SCENES[this.element.children.length % SCENES.length]!;
      const reel = document.createElement('article');
      reel.innerHTML = scene.art;
      const caption = document.createElement('p');
      caption.textContent = scene.caption;
      reel.append(caption);
      this.element.append(reel);
    }
  }
}
