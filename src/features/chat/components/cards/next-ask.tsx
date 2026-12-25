"use client";

import { createContext, useContext } from "react";

const NextAskContext = createContext<string | null>(null);

/** The message id of the paper that waits for the customer now (the most pressing, `asksOf`). */
export const NextAsk = NextAskContext.Provider;

/**
 * How a paper draws its own action: solid on the one that waits for the customer now, outlined on every other, so a
 * talk with several open papers still has one button that stands out.
 */
export function useActionLook(messageId: string): "default" | "outline" {
  const next = useContext(NextAskContext);
  return next === null || next === messageId ? "default" : "outline";
}
