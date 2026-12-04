"use client";

import { createContext, useContext, type ReactNode } from "react";

const MapKeyContext = createContext("");

/**
 * Hands the Goong map-tiles key, read on the server (`GoongMapKey`), to the maps below it. No provider or an
 * empty key → no map.
 */
export function MapKeyProvider({ mapKey, children }: { mapKey: string; children: ReactNode }) {
  return <MapKeyContext.Provider value={mapKey}>{children}</MapKeyContext.Provider>;
}

export function useMapKey(): string {
  return useContext(MapKeyContext);
}
