import { JOURNEY_SPAN } from "./reel";

/**
 * Run by the browser as soon as the journey's markup is there, before React is: where the journey will run, it is
 * laid out for it at once. Left to the effect, a page opened further down first shows the stacked screens, which are
 * longer, and its scroll is put back at another place of the story. Only the opening screen is seen until then
 * (`data-opening`), and not even that on a page opened further down.
 */
export const JOURNEY_OPENING_SCRIPT = `
(function(){
  try{
    var host = document.querySelector('[data-journey]');
    if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!document.createElement('canvas').getContext('webgl2')) return;
    host.style.setProperty('--span', '${JOURNEY_SPAN}');
    host.style.setProperty('--view-w', document.documentElement.clientWidth + 'px');
    host.dataset.opening = '';
    host.dataset.live = 'true';
    var further = function(){
      if (host.dataset.opening === undefined) return removeEventListener('scroll', further);
      if (scrollY > innerHeight * 0.2) host.dataset.opening = 'further';
    };
    addEventListener('scroll', further, { passive: true });
  }catch(e){}
})();`;
