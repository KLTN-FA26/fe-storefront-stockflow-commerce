import type { Parts } from "./parts";
import { FILM_LENGTH, type Place, placeAt, stepAt } from "./reel";

/**
 * The names at the film's foot, and the keyboard's way through a film: the opening screen, the rail, the products. What
 * is not on the screen cannot take the focus, so the picture goes there first, and what waits for it takes it then.
 */
export function mountRail(
  parts: Parts,
  { goTo, now }: { goTo: (id: Place["id"], near?: boolean) => void; now: () => number },
) {
  const { rail, railFill, hero, goods, told, all } = parts;
  const names = all("button", rail);
  /** The moment each stage begins to be told, for the line. */
  const steps = [1, 2, 3, 4, 5].map((step) => {
    let at = 0;
    while (at < FILM_LENGTH && stepAt(at) < step) at += 0.02;
    return at;
  });
  steps.push(placeAt("dock").arrives);

  let awaited: (() => HTMLElement | undefined) | null = null;
  const reachable = (within: HTMLElement) =>
    all("a[href], button:not([disabled]), input", within).filter(
      (each) => each.tabIndex >= 0 && each.checkVisibility({ visibilityProperty: true }),
    );
  /** A film says nothing to those who do not see it: the place a name has led to is said in words. */
  const tell = (button: HTMLElement) => {
    if (!told) return;
    const at = names.indexOf(button);
    const name = button.textContent?.trim() ?? "";
    told.textContent = button.dataset.go === "shelf" ? name : `${at + 1}/5 ${name}`;
  };
  const press = (event: Event) => {
    const button = (event.target as Element).closest<HTMLElement>("[data-go]");
    if (!button) return;
    goTo(button.dataset.go as Place["id"]);
    tell(button);
    // This name is gone with the rail where it leads.
    if (button.dataset.go === "shelf") awaited = () => reachable(goods)[0];
  };
  const tab = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    if (event.shiftKey && event.target === names[0]) {
      goTo("counter");
      awaited = () => (now() === 0 ? reachable(hero).at(-1) : undefined);
    } else if (!event.shiftKey && event.target === names.at(-1)) {
      goTo("shelf");
      awaited = () => reachable(goods)[0];
    } else return;
    event.preventDefault();
  };
  /** The keyboard has come to something the film has left, or not yet reached: the picture goes there. */
  const focused = (event: FocusEvent) => {
    const target = event.target as Element;
    if (!target.matches(":focus-visible")) return;
    const at = now();
    if (hero.contains(target)) {
      if (at > placeAt("design").from) goTo("counter");
    } else if (at < placeAt("design").there - 0.1) {
      // The names are seen as soon as one of them has the focus, before the picture has come.
      rail.style.opacity = "1";
      goTo("design");
    } else if (at > placeAt("shelf").leaves + 0.1) goTo("dock");
  };
  /** What the product in front is, and what it costs, are told in one place: the keyboard has come to the other one. */
  const beside = (event: FocusEvent) => {
    const target = event.target as HTMLElement;
    if (target.tabIndex < 0 || !target.matches(":focus-visible")) return;
    const said = target.closest<HTMLElement>("[data-copy]")?.dataset.copy;
    const { leaves, arrives } = placeAt("price");
    if (said === "price" && now() < arrives - 0.1) goTo("price", true);
    if (said === "shelf" && now() > leaves + 0.1) goTo("shelf", true);
  };
  rail.addEventListener("click", press);
  rail.addEventListener("keydown", tab);
  rail.addEventListener("focusin", focused);
  hero.addEventListener("focusin", focused);
  goods.addEventListener("focusin", beside);

  return {
    /** Gives the focus to what the film has come to for it. */
    tick() {
      const next = awaited?.();
      if (!next) return;
      awaited = null;
      next.focus({ preventScroll: true });
    },
    show(at: number) {
      const step = stepAt(at);
      if (rail.dataset.at !== String(step)) {
        rail.dataset.at = String(step);
        names.forEach((name, index) => {
          if (index === step - 1) name.setAttribute("aria-current", "step");
          else name.removeAttribute("aria-current");
        });
      }
      const from = Math.max(1, step);
      const [low, high] = [steps[from - 1]!, steps[from]!];
      const part = Math.min(1, Math.max(0, (at - low) / (high - low)));
      railFill.style.transform = `scaleX(${((from - 1 + part) / 5).toFixed(4)})`;
      // Unseen it is still there for the keyboard, not for the pointer.
      const unseen = step === 0 && !rail.querySelector(":focus-visible");
      rail.style.pointerEvents = unseen || at > placeAt("shelf").leaves + 0.1 ? "none" : "";
    },
    dispose() {
      rail.removeEventListener("click", press);
      rail.removeEventListener("keydown", tab);
      rail.removeEventListener("focusin", focused);
      hero.removeEventListener("focusin", focused);
      goods.removeEventListener("focusin", beside);
    },
  };
}
