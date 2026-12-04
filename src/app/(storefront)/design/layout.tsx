import { GoongMapKey } from "@/components/shared/GoongMapKey";

import type { ReactNode } from "react";

/** The design list and projects ask for quotes: their address picker may show the map (key read per request). */
export default function DesignListLayout({ children }: { children: ReactNode }) {
  return <GoongMapKey>{children}</GoongMapKey>;
}
