"use client";

import { JOURNEY_OPENING_SCRIPT } from "./opening";

/**
 * The opening script is for the page as served. Reached by a link from another page the journey sets itself up, the
 * script would not run, and React complains of an executable one: there it is only data.
 */
export function OpeningScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: JOURNEY_OPENING_SCRIPT }}
    />
  );
}
