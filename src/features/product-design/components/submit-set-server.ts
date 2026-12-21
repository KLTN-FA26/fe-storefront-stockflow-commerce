import { hasErrorCode } from "@/lib/api/describe-error";

import { runServerPreflight, type LayoutPreflight } from "../api-preflight";
import { toPreflightIssues } from "../design-mappers";
import type { ReportedPreflightIssue } from "../types";

// The server's checks in step 1 of "Gửi duyệt" (FE-02 §A5, owner decision 2026-12-21: the studio's
// "Kiểm tra với máy chủ" button is gone, what it showed is shown here): the colours read from the
// images too, the plates, and what goes to the coordinator. The round's opening checks again.

/** What the server found of a design that passed the browser's check. */
export type ServerCheck = {
  /** Chặn: the round would be refused on them. */
  blocks: ReportedPreflightIssue[];
  /** Cần soát: the coordinator looks at them; they do not stop the round. */
  review: ReportedPreflightIssue[];
  /** "2/3 màu · 2 bản in · Tự đạt", the parts the server answered. */
  summary: string;
};

const RATE_LIMITED_NOTE = "Máy chủ sẽ kiểm tra lại khi mở lượt duyệt.";

/** "2/3 màu · 2 bản in · Tự đạt" (or "N mục Điều phối cần soát"). */
export function summaryOf(result: LayoutPreflight): string {
  return [
    result.countedColours != null && result.colourLimit != null
      ? `${result.countedColours}/${result.colourLimit} màu`
      : null,
    result.plates != null ? `${result.plates} bản in` : null,
    result.reviewFlags === 0 ? "Tự đạt" : `${result.reviewFlags} mục Điều phối cần soát`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The server's answer sorted by its level (a missing level blocks, as an older BE meant). */
export function serverCheckOf(result: LayoutPreflight): ServerCheck {
  const issues = toPreflightIssues(result.issues);
  const levelOf = (i: number) => result.issues[i]?.level ?? "BLOCK";
  return {
    blocks: issues.filter((_, i) => levelOf(i) === "BLOCK"),
    review: issues.filter((_, i) => levelOf(i) === "REVIEW"),
    summary: summaryOf(result),
  };
}

/**
 * The server's checks of the stored design. Its hourly limit (429) does not stop the set: the
 * round's opening runs the same checks, so the row says so instead.
 */
export async function checkOnServer(designId: string): Promise<ServerCheck> {
  try {
    return serverCheckOf(await runServerPreflight(designId));
  } catch (error) {
    if (!hasErrorCode(error, "RATE_LIMITED")) throw error;
    return { blocks: [], review: [], summary: RATE_LIMITED_NOTE };
  }
}
