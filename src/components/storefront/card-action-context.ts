"use client";

import { createContext, type ReactNode } from "react";

/**
 * The card's second button, by its key (a variant's slug): the page around the grid supplies it, so the shared card
 * knows nothing of what it does (the storefront: "Thiết kế ngay", which asks for a project first).
 *
 * Apart from the card, because the layout that supplies it wraps pages with no card at all, the home page among them.
 */
export const CardActionContext = createContext<((key: string) => ReactNode) | null>(null);
