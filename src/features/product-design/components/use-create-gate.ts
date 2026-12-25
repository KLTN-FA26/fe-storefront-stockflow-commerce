"use client";

import { useDeviceFit } from "./desktop-only-gate";
import { DESIGN_NEEDS_COMPUTER } from "./new-design-action";

import type { Gate, ProjectActions } from "../project-rules";

/**
 * Creating a design in the project: the project's own gate, and a computer, since a new design opens the design tool
 * (SF-UX-8): a phone or tablet is told here, before the product dialog.
 */
export function useCreateGate(actions: ProjectActions): Gate {
  const unsupported = useDeviceFit() === "unsupported";
  return unsupported && actions.createDesign.allowed
    ? { allowed: false, reason: DESIGN_NEEDS_COMPUTER }
    : actions.createDesign;
}
