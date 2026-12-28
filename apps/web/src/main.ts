import { startDemo } from './demo';
import { startHeads } from './heads';
import { startHover } from './hover';
import { blink, openLids } from './lids';
import { here, keepPlace } from './place';
import { startPlain } from './plain';
import { startChat } from './scenes/chat';
import { startCommands } from './scenes/commands';
import { startHands } from './scenes/hands';
import { startInstall } from './scenes/install';
import { startLike } from './scenes/like';
import { startLook } from './scenes/look';
import { startNod } from './scenes/nod';
import { startNowhere } from './scenes/nowhere';
import { startSay, WORDS } from './scenes/say';
import { startWall } from './scenes/wall';
import { Dust } from './show/dust';
import { Eyes } from './show/eyes';
import { Glass } from './show/gl';
import { Mask } from './show/mask';
import { Reels } from './show/reels';
import { calm, stage } from './show/stage';
import { Tiles } from './show/tiles';
import { loadType } from './show/type';
import { Voice } from './show/voice';
import { Tour } from './tour';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

startHover();
const typed = await loadType();
/** A phone held sideways has no room for the show. */
const flat = matchMedia('(orientation: landscape) and (height < 480px)');
const glass = calm || flat.matches || !typed ? null : Glass.create();
if (glass || flat.matches) flat.addEventListener('change', () => location.reload());
const before = here();
if (glass) {
  document.documentElement.classList.add('show');
  document.body.append(glass.canvas);
  stage.glass = glass;
  const eyes = new Eyes(glass);
  const reels = new Reels(glass);
  const tiles = new Tiles(glass);
  const mask = new Mask(glass);
  startLook(find('.look'), eyes, reels);
  startWall(find('.wall'), eyes, tiles);
  startNod(find('.nod'), eyes, tiles, mask);
  startSay(find('.say'), tiles, new Voice(glass, WORDS));
  startLike(find('.like'));
  startCommands(find('.commands'));
  startNowhere(find('.nowhere'), eyes, mask, new Dust(glass));
  startInstall(find('.install'));
  startChat(find('.chat'));
  startHands(find('.hands'), eyes);
  startHeads([...document.querySelectorAll<HTMLElement>('main h2')]);
  stage.watch(find('.facts'), () => 'dark');
  stage.watch(find('.bottom'), () => 'red');
  stage.start();
  void reels.load();
} else startPlain();
keepPlace(before);

/* The dock */

const auto = find('#auto');
const still = find('#still');
const tour = new Tour(() => auto.setAttribute('aria-pressed', String(tour.playing)));
auto.addEventListener('click', () => (tour.playing ? tour.stop() : tour.play()));
still.addEventListener('click', () => stage.play(!stage.playing));
stage.onPlay(() => {
  still.setAttribute('aria-label', stage.playing ? 'Pause animations' : 'Play animations');
  still.classList.toggle('paused', !stage.playing);
});
startDemo(tour);

/* Links to another place on the page */

if (!calm)
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    tour.stop();
    void blink(() => {
      if (location.hash === link.hash) document.querySelector(link.hash)?.scrollIntoView();
      else location.hash = link.hash;
      stage.snap();
    });
  });

void openLids();
