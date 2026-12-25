import { useEffect, useRef, useState } from "react";

import { useShopName } from "../shop-name";
import { isOwn, triedPrint } from "../tried-print";
import { drawCupComposite } from "./cup-composite";
import { cupPhoto } from "./cup-photo";
import { type Running, setUpFilm } from "./set-up";

/** How long after the last letter the hand is taken to rest, in milliseconds. */
const RESTED = 240;

/**
 * Sets the film up on the elements it hands out, and gives the name and the colour to all that is printed: the cup of
 * the opening screen, and once the film runs its sheet and its stacks. Until there is another print than the first the
 * cup is a picture (`CUP_SAMPLE`), and nothing is drawn.
 */
export function useFilm() {
  const { ink, picked, printedName: name } = useShopName();
  const root = useRef<HTMLElement>(null);
  const cup = useRef<HTMLDivElement>(null);
  const printed = useRef<HTMLCanvasElement>(null);
  /** The band as a sheet of paper over the cup's photograph, once the journey runs. */
  const sheet = useRef<HTMLCanvasElement>(null);
  const setUp = useRef<ReturnType<typeof setUpFilm> | null>(null);
  const film = useRef<Running | null>(null);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  /** Whether the film runs or the screens are stacked; null as long as it is not decided. */
  const [live, setLive] = useState<boolean | null>(null);
  const look = useRef({ photo, ink, name });
  const own = isOwn({ name, ink: picked });
  /** Whoever comes back to this page with a print of their own never sees the first one again. */
  const [sampled] = useState(!own);
  const drawn = useRef(false);

  useEffect(() => {
    // The blank cup is what another print is drawn on, and what the film takes its band off.
    if (own || live) cupPhoto().then(setPhoto, () => undefined);
  }, [own, live]);

  useEffect(() => {
    look.current = { photo, ink, name };
    // Once the cup is drawn it stays so, with the first print too.
    drawn.current ||= own;
    if (!photo) return;
    const draw = () => {
      const canvas = printed.current;
      if (!canvas || !ink || !drawn.current) return;
      drawCupComposite(canvas, { photo, ink, text: name });
      canvas.dataset.drawn = "";
      setUp.current?.shown();
    };
    const band = film.current?.band;
    band?.mount(photo);
    band?.setLook(ink, name);
    if (ink) film.current?.direction.print(ink, name);
    // The sheet over it shows the new print at once; under it only the last pixels at its edges are seen.
    if (!band?.stands()) return draw();
    const later = window.setTimeout(draw, RESTED);
    return () => window.clearTimeout(later);
  }, [photo, ink, name, own]);

  useEffect(() => {
    film.current?.direction.setInk(ink);
  }, [ink]);

  useEffect(() => {
    const host = root.current;
    if (!host || !cup.current || !sheet.current) return;
    const made = setUpFilm(host, {
      cup: cup.current,
      sheet: sheet.current,
      ink: () => look.current.ink,
      runs(next) {
        film.current = next;
        setLive(next !== null);
        // What was there before it is given to it now.
        const now = look.current;
        if (now.photo) next?.band.mount(now.photo);
        next?.band.setLook(now.ink, now.name);
        if (now.ink) next?.direction.print(now.ink, now.name);
      },
    });
    setUp.current = made;
    if (!isOwn(triedPrint())) made.shown();
    return () => {
      film.current = null;
      made.end();
    };
  }, []);

  return { root, cup, printed, sheet, sampled, live, ink, name };
}
