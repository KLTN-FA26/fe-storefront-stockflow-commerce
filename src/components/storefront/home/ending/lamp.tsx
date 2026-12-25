"use client";

import type { ReactNode } from "react";

import { inkCalled, INKS, SEASONAL } from "../cup-demo-artwork";
import { useShopName } from "../shop-name";

/** What stands over the valley, as on the cup: the star with the season's inks, the sun with those of every day. */
export function Lamp({ star, sun }: { star: ReactNode; sun: ReactNode }) {
  const { picked } = useShopName();
  return INKS.indexOf(inkCalled(picked)) < SEASONAL ? star : sun;
}
