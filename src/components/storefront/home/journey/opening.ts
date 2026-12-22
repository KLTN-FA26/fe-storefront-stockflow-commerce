import { JOURNEY_SPAN } from "./reel";

/**
 * Run by the browser as soon as the journey's markup is there, before React is: where the journey will run, it is
 * laid out for it at once. Left to the effect, a page opened further down first shows the stacked screens, which are
 * longer, and its scroll is put back at another place of the story. Only the opening screen is seen until then
 * (`data-opening`), and not even that on a page the browser itself opens further down.
 *
 * On a slow line that takes seconds. The picture stands still for them whatever the scroll does, so the wheel is held:
 * it would only leave the page somewhere between two screens, and the film would have to begin in the dark. Never for
 * longer than eight seconds, should the rest of the page not come.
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
    var own = false, from = performance.now();
    var hand = function(){ own = true; };
    var further = function(){
      if (host.dataset.opening === undefined) {
        removeEventListener('scroll', further);
        removeEventListener('keydown', hand);
        removeEventListener('pointerdown', hand);
        return;
      }
      if (!own && scrollY > innerHeight * 0.2) host.dataset.opening = 'further';
    };
    var hold = function(event){
      if (host.dataset.opening !== '' || performance.now() - from > 8000) return removeEventListener('wheel', hold);
      if (!event.ctrlKey) event.preventDefault();
    };
    addEventListener('scroll', further, { passive: true });
    addEventListener('keydown', hand, { passive: true });
    addEventListener('pointerdown', hand, { passive: true });
    addEventListener('wheel', hold, { passive: false });
  }catch(e){}
})();`;
