"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { useHydrated } from "@/hooks/use-hydrated";

import { DEFAULT_BADGE_TEXT, DEMO_SWATCHES, readToken } from "./cup-demo-artwork";

import type { StageMode } from "./stage/stage-mode";

interface ShopNameValue {
  /** What the visitor typed, as typed. Kept in memory only: never stored, never sent. */
  name: string;
  setName(name: string): void;
  swatch: number;
  setSwatch(index: number): void;
  /** The picked print colour as the browser resolves its token; empty before hydration. */
  ink: string;
  /** The name as printed on the carton label and the cup: the default while nothing is typed. */
  printedName: string;
  /** How the story is shown right now; `stacked` until the stage has decided. */
  mode: StageMode;
  setMode(mode: StageMode): void;
  /** A picture of the cup with the visitor's name, taken from the stage; absent until one was taken. */
  cupShot: string | null;
  setCupShot(shot: string | null): void;
}

const ShopNameContext = createContext<ShopNameValue | null>(null);

/**
 * Holds the shop's name and print colour the visitor tries on the opening screen, for the parts further down the
 * page that show them again: the cup, the carton label, the closing section.
 */
export function ShopNameProvider({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const [name, setName] = useState("");
  const [swatch, setSwatch] = useState(0);
  const [mode, setMode] = useState<StageMode>("stacked");
  const [cupShot, setCupShot] = useState<string | null>(null);
  // Theme tokens resolve in the browser only (light and dark give other blues).
  const ink = hydrated ? readToken(DEMO_SWATCHES[swatch]?.token ?? "--accent") : "";
  const value = useMemo<ShopNameValue>(
    () => ({
      name,
      setName,
      swatch,
      setSwatch,
      ink,
      printedName: name.trim().toUpperCase() || DEFAULT_BADGE_TEXT,
      mode,
      setMode,
      cupShot,
      setCupShot,
    }),
    [name, swatch, ink, mode, cupShot],
  );
  return <ShopNameContext.Provider value={value}>{children}</ShopNameContext.Provider>;
}

export function useShopName(): ShopNameValue {
  const value = useContext(ShopNameContext);
  if (!value) throw new Error("useShopName needs <ShopNameProvider>");
  return value;
}
