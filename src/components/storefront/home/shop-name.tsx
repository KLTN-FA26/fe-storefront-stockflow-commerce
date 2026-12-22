"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { EMPTY_NAME, INKS, LETTERING, SAMPLE_NAME } from "./cup-demo-artwork";

interface ShopNameValue {
  /** What the visitor typed, as typed. Kept in memory only: never stored, never sent. */
  name: string;
  setName(name: string): void;
  swatch: number;
  setSwatch(index: number): void;
  /** The picked ink; empty until the lettering's face is here, so nothing is ever printed in a stand-in face. */
  ink: string;
  /** The name as printed: the words standing in for it while the field is empty. */
  printedName: string;
}

const ShopNameContext = createContext<ShopNameValue | null>(null);

/** The longest a print waits for its face: after that it is drawn in what the browser has. */
const PATIENCE = 2500;

/**
 * Holds the shop's name and the ink the visitor tries on the opening screen, for everything further down that carries
 * them: the cup, the blanks at the press, the products.
 */
export function ShopNameProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState<string>(SAMPLE_NAME);
  const [swatch, setSwatch] = useState(0);
  const [lettered, setLettered] = useState(false);
  useEffect(() => {
    let gone = false;
    void Promise.race([
      // Both of the face's files: the Latin one and the one with the stacked Vietnamese marks.
      document.fonts.load(LETTERING, "Hạt Nâu Ễộữẵ").catch(() => []),
      new Promise((resolve) => window.setTimeout(resolve, PATIENCE)),
    ]).then(() => {
      if (!gone) setLettered(true);
    });
    return () => {
      gone = true;
    };
  }, []);
  const ink = lettered ? (INKS[swatch] ?? INKS[0]).colour : "";
  const value = useMemo<ShopNameValue>(
    () => ({
      name,
      setName,
      swatch,
      setSwatch,
      ink,
      printedName: name.trim() || EMPTY_NAME,
    }),
    [name, swatch, ink],
  );
  return <ShopNameContext.Provider value={value}>{children}</ShopNameContext.Provider>;
}

export function useShopName(): ShopNameValue {
  const value = useContext(ShopNameContext);
  if (!value) throw new Error("useShopName needs <ShopNameProvider>");
  return value;
}
