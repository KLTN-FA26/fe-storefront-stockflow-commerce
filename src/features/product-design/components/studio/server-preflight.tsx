"use client";

import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { hasErrorCode } from "@/lib/api/describe-error";

import { runServerPreflight, type LayoutPreflight } from "../../api-preflight";
import { toPreflightIssues } from "../../design-mappers";
import { describeDesignError } from "../../errors";
import { allowedActions } from "../../lifecycle";
import type { ReportedPreflightIssue } from "../../types";
import { useLocateIssue } from "./preflight-panel";
import { isStored } from "./use-autosave";
import { useStudio } from "./studio-context";

const GROUPS = [
  { level: "BLOCK", title: "Chặn — phải sửa trước khi gửi" },
  { level: "REVIEW", title: "Cần soát — Điều phối sẽ xem lại" },
  { level: "NOTE", title: "Ghi chú" },
] as const;

const NOT_SAVED = "Chưa lưu được thay đổi. Hãy lưu thiết kế rồi kiểm tra lại.";
const RATE_LIMITED = "Bạn đã kiểm tra nhiều lần trong giờ qua. Hãy thử lại sau.";

type Finding = { level: string; issue: ReportedPreflightIssue };

/** The server's findings with their level (a missing one blocks, as an older BE meant). */
const findingsOf = (result: LayoutPreflight): Finding[] =>
  toPreflightIssues(result.issues).map((issue, i) => ({
    level: result.issues[i]?.level ?? "BLOCK",
    issue,
  }));

/**
 * "Kiểm tra với máy chủ" (SF-6, FE-02 §A5): saves what is pending, then runs the server's checks on the stored
 * document - the colours counted on the whole design, the plates, and every finding under Chặn / Cần soát / Ghi chú
 * (a click on one shows its element). Only a Chặn stops the round at the server; print files are checked on sending.
 */
export function ServerPreflight() {
  const { design, autosave } = useStudio();
  const locate = useLocateIssue();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LayoutPreflight | null>(null);
  if (!allowedActions(design).includes("submit")) return null;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await autosave.flush();
      if (!isStored(autosave.latestState())) {
        setError(NOT_SAVED);
        return;
      }
      setResult(await runServerPreflight(design.id));
    } catch (failure) {
      setError(hasErrorCode(failure, "RATE_LIMITED") ? RATE_LIMITED : describeDesignError(failure));
    } finally {
      setBusy(false);
    }
  };

  const findings = result ? findingsOf(result) : [];
  return (
    <section
      aria-label="Kiểm tra với máy chủ"
      className="border-border-default flex flex-col gap-3 border-t pt-4"
    >
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void run()}
        className="min-h-11 self-start rounded-[var(--r-md)] px-4"
      >
        <ShieldCheck aria-hidden className="mr-1.5 size-4" />
        {busy ? "Đang kiểm tra…" : "Kiểm tra với máy chủ"}
      </Button>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {result ? (
        <div role="status" className="flex flex-col gap-2">
          <Alert
            tone={result.passed ? "info" : "danger"}
            title={result.passed ? "Máy chủ: đạt" : "Máy chủ: có lỗi chặn"}
          >
            {[
              result.countedColours != null && result.colourLimit != null
                ? `${result.countedColours}/${result.colourLimit} màu`
                : null,
              result.plates != null ? `${result.plates} bản in` : null,
              result.reviewFlags === 0 ? "Tự đạt" : `${result.reviewFlags} mục Điều phối cần soát`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Alert>
          {GROUPS.map(({ level, title }) => {
            const own = findings.filter((finding) => finding.level === level);
            if (own.length === 0) return null;
            return (
              <div key={level} className="flex flex-col gap-1">
                <h3 className="text-ink-tertiary px-2 text-xs font-semibold">{title}</h3>
                <ul className="flex flex-col">
                  {own.map(({ issue }, i) => (
                    <li key={`${issue.ruleId}-${issue.elementId ?? i}`}>
                      <button
                        type="button"
                        disabled={!issue.surfaceCode}
                        onClick={() => locate(issue)}
                        className="text-ink-primary hover:bg-bg-subtle focus-visible:ring-accent flex min-h-11 w-full items-start rounded-[var(--r-md)] px-2 py-2.5 text-left text-sm outline-none focus-visible:ring-2 disabled:cursor-default disabled:hover:bg-transparent"
                      >
                        {issue.message}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
