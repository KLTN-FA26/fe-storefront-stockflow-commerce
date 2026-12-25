import { CardDesignAction } from "../card-design-action";

import type { ReactNode } from "react";

/** The cards' design button belongs to the lists of products only: the home page does not carry the design feature. */
export default function CatalogLayout({ children }: { children: ReactNode }) {
  return <CardDesignAction>{children}</CardDesignAction>;
}
