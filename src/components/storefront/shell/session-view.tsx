"use client";

import { useSignedIn } from "@/lib/auth/use-signed-in";

import type { ReactNode } from "react";

/** A box around a version would stand between it and the row or the grid it belongs to: there is none. */
const SEEN = {
  visitor: "contents [[data-session=customer]_&]:hidden",
  customer: "hidden [[data-session=customer]_&]:contents",
};

/**
 * What the site shows a visitor and what it shows a customer. The session lives in localStorage, so the server sends
 * both, and `data-session`, said before the first paint (session-mark.tsx), hides the one that is not meant: nothing
 * changes before the reader's eyes. Without a script it is the visitor's. Once the browser has read the session only
 * one of them is left. Mock mode counts as signed in, as everywhere else.
 */
function SeenBy({ who, children }: { who: keyof typeof SEEN; children: ReactNode }) {
  const signedIn = useSignedIn();
  if (signedIn === (who === "visitor")) return null;
  return <div className={SEEN[who]}>{children}</div>;
}

export function VisitorOnly({ children }: { children: ReactNode }) {
  return <SeenBy who="visitor">{children}</SeenBy>;
}

export function CustomerOnly({ children }: { children: ReactNode }) {
  return <SeenBy who="customer">{children}</SeenBy>;
}
