"use client";

import { useSignedIn } from "@/lib/auth/use-signed-in";

import type { ReactNode } from "react";

/**
 * What the shell shows a visitor and what it shows a customer. Until the browser has read the session (it lives in
 * localStorage) the visitor's version is drawn, so a visitor never sees links that would send them to the login page
 * (landing script §6). Mock mode counts as signed in, as everywhere else.
 */
export function VisitorOnly({ children }: { children: ReactNode }) {
  return useSignedIn() === true ? null : children;
}

export function CustomerOnly({ children }: { children: ReactNode }) {
  return useSignedIn() === true ? children : null;
}
