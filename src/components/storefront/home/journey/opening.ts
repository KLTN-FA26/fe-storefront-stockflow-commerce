import { JOURNEY_SPAN } from "./reel";

/**
 * Run by the browser as soon as the journey's markup is there, before React is: where the journey will run, it is
 * laid out for it at once. Left to the effect, a page opened further down first shows the stacked screens, which are
 * longer, and its scroll is put back at another place of the story. Only the opening screen is seen until then
 * (`data-opening`), and not even that on a page the browser itself opens further down: one that is loaded again or come
 * back to, or an address with a place in it. On any other it is a hand that has moved the page.
 *
 * A hand on the wheel before the film is there is not lost: its first two notches are kept (`data-held`, in pixels) and
 * given to the page as soon as it glides. A hand that turns on is followed by the browser itself, and so is one that has
 * waited a second and a half; the opening screen stands for either, and the film sets out from it.
 */
export const JOURNEY_OPENING_SCRIPT = `
(function(){
  try{
    var host = document.querySelector('[data-journey]');
    if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('WebGL2RenderingContext' in window)) return;
    host.style.setProperty('--span', '${JOURNEY_SPAN}');
    host.style.setProperty('--view-w', document.documentElement.clientWidth + 'px');
    host.dataset.opening = '';
    host.dataset.live = 'true';
    var entry = performance.getEntriesByType('navigation')[0];
    var own = !!entry && entry.type === 'navigate' && !location.hash;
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
    var held = 0, first = 0;
    var hold = function(event){
      if (host.dataset.opening !== '') return removeEventListener('wheel', hold);
      if (event.ctrlKey || event.deltaY <= 0) return;
      own = true;
      first = first || performance.now();
      if (held >= 200 || performance.now() - first > 1500) {
        removeEventListener('wheel', hold);
        delete host.dataset.held;
        scrollBy(0, held);
        return;
      }
      event.preventDefault();
      held += event.deltaY * (event.deltaMode ? 33 : 1);
      host.dataset.held = held;
    };
    addEventListener('scroll', further, { passive: true });
    addEventListener('keydown', hand, { passive: true });
    addEventListener('pointerdown', hand, { passive: true });
    addEventListener('wheel', hold, { passive: false });
  }catch(e){}
})();`;
