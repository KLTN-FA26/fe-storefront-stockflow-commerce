/** The parts of the journey's markup its direction moves (image-journey.tsx). What a scene does without is null. */
export function partsOf(host: HTMLElement) {
  const maybe = (selector: string, from: ParentNode = host) =>
    from.querySelector<HTMLElement>(selector);
  const one = (selector: string, from: ParentNode = host) => maybe(selector, from)!;
  const all = (selector: string, from: ParentNode = host) =>
    Array.from(from.querySelectorAll<HTMLElement>(selector));
  const scene = (id: string) => one(`[data-scene="${id}"]`);
  const [hero, desk, paper, dock, goods] = [
    scene("hero"),
    scene("design"),
    scene("papers"),
    scene("truck"),
    scene("shelf"),
  ];
  return {
    host,
    stage: host.firstElementChild as HTMLElement,
    all,
    hero,
    desk,
    deskTop: one("[data-frame]", desk),
    deskWords: one("[data-copy]", desk),
    caption: maybe("[data-caption]"),
    paper,
    paperTop: one("[data-frame]", paper),
    print: scene("print"),
    warehouse: scene("warehouse"),
    wall: maybe("[data-wall]"),
    dock,
    goods,
    ground: one("[data-frame]", goods),
    screen: one("[data-film]"),
    film: one("[data-film-canvas]") as HTMLCanvasElement,
    optics: one("[data-optics]") as HTMLCanvasElement,
    cupLayer: one("[data-cup-layer]"),
    sheet: one("[data-piece]"),
    truckLayer: one("[data-truck-layer]"),
    truckStill: one("[data-truck]") as HTMLImageElement,
    truckSlot: one("[data-truck-slot]"),
    brow: one("[data-brow]"),
    veil: one("[data-veil]"),
    rail: one("[data-rail]"),
    railFill: one("[data-rail-fill]"),
    told: maybe("[data-told]"),
  };
}
export type Parts = ReturnType<typeof partsOf>;
