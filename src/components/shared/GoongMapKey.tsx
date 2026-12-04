import { connection } from "next/server";

import { MapKeyProvider } from "./MapKeyProvider";

import type { ReactNode } from "react";

/**
 * Server only (not in the shared barrel): reads `GOONG_MAPTILES_KEY` at request time — never baked into the
 * build — and hands it to the address maps below. Unset → the maps stay hidden, suggestions still work.
 */
export async function GoongMapKey({ children }: { children: ReactNode }) {
  await connection();
  return <MapKeyProvider mapKey={process.env.GOONG_MAPTILES_KEY ?? ""}>{children}</MapKeyProvider>;
}
