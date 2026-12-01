import type { QueryClient } from "@tanstack/react-query";

import { recordPreflightFailure } from "../../api";
import type { PreflightIssue } from "../../engine";
import { isDesignGone, isDesignStateChanged } from "../../errors";
import { invalidateDesign } from "../../mutations";
import { designDocumentQuery, designKeys } from "../../queries";
import type { Design } from "../../types";
import { ExportError } from "./export-renderer";

// The checks a submission makes against the stored document before anything is drawn or sent:
// a design of a project's submission, loaded without the studio (`run-submission.ts`). A design is
// submitted only through its project (docs 12 BR-19, owner decision 2026-12-01).

const MESSAGES = {
  changed: "Thiết kế vừa thay đổi ở nơi khác. Hãy kiểm tra lại rồi gửi lại.",
} as const;

/**
 * The stored document is no longer the one the files were made from, and this tab did not store
 * it (another tab or device saved): nothing more is sent, autosave goes into conflict and the next
 * run exports anew.
 */
export class DocumentChangedError extends ExportError {}

/** The design whose stored document is read, and the cache it is read through. */
export type StoredDesign = { client: QueryClient; design: Design };

/** The stored document, read fresh: it carries the design's version counter and the checksum. */
export const readStored = ({ client, design }: StoredDesign) =>
  client.fetchQuery({ ...designDocumentQuery(design.id), staleTime: 0 });

/**
 * For a design no editor of this tab holds: reads the stored document fresh and answers its
 * version while it is still the one of `checksum`; any other was saved elsewhere
 * (`DocumentChangedError`).
 */
export async function storedVersionOf(ref: StoredDesign, checksum: string): Promise<number> {
  const stored = await readStored(ref);
  if (stored.checksum !== checksum) throw new DocumentChangedError(MESSAGES.changed);
  return stored.version;
}

/**
 * Records a submit the browser's preflight failed (docs 12 §5.3 PREFLIGHT_FAILED) and re-reads the
 * history that lists it. Answers the failure when the record could not be made (a design that
 * moved on or is gone is re-read), `undefined` once it is recorded.
 */
export async function recordFailure(ref: StoredDesign, issues: PreflightIssue[]): Promise<unknown> {
  const { client, design } = ref;
  try {
    const { version } = await readStored(ref);
    await recordPreflightFailure(design.id, { version, issues });
    void client.invalidateQueries({ queryKey: designKeys.history(design.id) });
    return undefined;
  } catch (error) {
    if (isDesignStateChanged(error) || isDesignGone(error))
      void invalidateDesign(client, design.id);
    return error;
  }
}
