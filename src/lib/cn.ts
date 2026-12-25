import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The public pages' type sizes (globals.css `--text-*`). Without this list tailwind-merge takes `text-note` for a colour
 * and drops whichever of `text-note text-ink-secondary` comes first.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "figure",
        "page-title",
        "chapter",
        "section",
        "sub",
        "lead",
        "read",
        "support",
        "note",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
