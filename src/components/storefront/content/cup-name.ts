import { useEffect, useMemo, useState } from "react";

import { loadCupFace } from "../cup-print";
import { NAME_ROUND, setCupName } from "../cup-print/artwork";
import { type Setting } from "../cup-print/lettering";
import { DEFAULT_NAME } from "../home/cup-demo-artwork";
import { useTriedPrint } from "../home/tried-print";

/** What is printed for a name somebody typed. */
export const printedName = (name: string) =>
  (name.trim() || DEFAULT_NAME).normalize("NFC").toLocaleUpperCase("vi");

/**
 * The visitor's name as it is set on the cup, in millimetres, `wide` at most; `null` until its lettering is there, for it
 * is seen in no other, and where there is no canvas to measure it on.
 */
export function useCupName(wide = NAME_ROUND): Setting | null {
  const { name } = useTriedPrint();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let gone = false;
    const show = () => !gone && setLoaded(true);
    loadCupFace().then(show, show);
    return () => {
      gone = true;
    };
  }, []);
  return useMemo(() => {
    const ctx = loaded ? document.createElement("canvas").getContext("2d") : null;
    return ctx && setCupName(ctx, printedName(name), wide);
  }, [loaded, name, wide]);
}
