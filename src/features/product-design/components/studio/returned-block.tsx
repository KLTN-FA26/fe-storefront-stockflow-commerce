"use client";

import { MessageSquareWarning } from "lucide-react";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";

import { printAreaCodeSchema } from "../../engine/template/schema";
import { describePreflightRule, isBeRule } from "../../preflight-messages";
import { printChoiceText } from "../../print-labels";
import type { Design } from "../../types";
import { useLocateIssue } from "./preflight-panel";
import { useEditorState, useStudio } from "./studio-context";
import { useChangePrintChoice } from "./use-change-print-choice";

type LastReturn = NonNullable<Design["lastReturn"]>;

const WHO: Record<NonNullable<LastReturn["by"]>, string> = {
  SALES: "Sale",
  REVIEWER: "Điều phối sản xuất",
};

const timeOf = (iso: string) => (Number.isNaN(Date.parse(iso)) ? "—" : formatDateTime(iso));

/**
 * "Bị trả lại" (SF-8, FE-02 §A9 `lastReturn`): who sent the draft back (Sale or the Production Coordinator), when, the
 * note, the problems on each element (a click shows the element), and a suggested print choice with "Đổi"; then what
 * to do next - check again, draw the files again, send again.
 */
export function ReturnedBlock({ lastReturn }: { lastReturn: LastReturn }) {
  const { printConfig, template } = useStudio();
  const { kind } = template.model;
  const locate = useLocateIssue();
  const print = useEditorState((s) => s.document.print);
  const changer = useChangePrintChoice();
  const { suggestion } = lastReturn;
  const suggested = suggestion
    ? printConfig.printOptions.find(
        (o) => o.methodCode === suggestion.methodCode && o.printLayout === suggestion.layout,
      )
    : undefined;
  const alreadyThere =
    suggestion !== null &&
    print?.methodCode === suggestion.methodCode &&
    print.layout === suggestion.layout;

  return (
    <section
      role="region"
      aria-label="Trạng thái thiết kế"
      tabIndex={0}
      className="bg-warning/10 border-border-default focus-visible:ring-ring/50 flex max-h-64 flex-col gap-2 overflow-y-auto border-b px-[var(--card-pad)] py-2 outline-none focus-visible:ring-3 focus-visible:ring-inset"
    >
      <p className="text-ink-primary flex items-start gap-2 text-sm">
        <MessageSquareWarning aria-hidden className="text-warning mt-0.5 size-4 shrink-0" />
        <span className="min-w-0 whitespace-pre-line">
          {`Bị trả lại lúc ${timeOf(lastReturn.returnedAt)}${lastReturn.by ? ` (${WHO[lastReturn.by]})` : ""}: ${lastReturn.reason}`}
        </span>
      </p>
      {lastReturn.issues.length > 0 ? (
        <ul className="flex flex-col gap-1 pl-6">
          {lastReturn.issues.map((issue, i) => {
            const surface = printAreaCodeSchema.safeParse(issue.surfaceCode);
            // What is wrong, then the reviewer's own words; those alone where the problem has no name ("Khác").
            const problem = describePreflightRule({ rule: issue.rule });
            const named = !issue.note || isBeRule(issue.rule);
            return (
              <li key={`${issue.elementId ?? issue.rule}-${i}`}>
                <button
                  type="button"
                  disabled={!surface.success}
                  onClick={() =>
                    surface.success &&
                    locate({
                      surfaceCode: surface.data,
                      ...(issue.elementId ? { elementId: issue.elementId } : {}),
                    })
                  }
                  className="text-ink-primary hover:bg-bg-subtle focus-visible:ring-accent min-h-11 w-full rounded-[var(--r-md)] px-2 text-left text-sm outline-none focus-visible:ring-2 disabled:hover:bg-transparent"
                >
                  {named ? <span className="block">{problem}</span> : null}
                  {issue.note ? (
                    <span className={cn("block", named && "text-ink-secondary")}>{issue.note}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {suggestion ? (
        <div className="border-border-default bg-bg-surface flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-md)] border p-2">
          <span className="text-sm">
            {"Đề xuất: "}
            <span className="font-semibold">
              {suggested
                ? printChoiceText(suggested.methodName, suggested.printLayout, kind)
                : printChoiceText(suggestion.methodCode, suggestion.layout, kind)}
            </span>
          </span>
          {alreadyThere ? (
            <span className="text-ink-secondary text-xs">Đang dùng cách in này</span>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={changer.busy || !suggested}
              onClick={() => void changer.change(suggestion)}
              className="min-h-11 rounded-[var(--r-md)] px-4"
            >
              Đổi
            </Button>
          )}
        </div>
      ) : null}
      {changer.error ? <Alert tone="danger">{changer.error}</Alert> : null}
      <p className="text-ink-secondary pl-6 text-xs">
        Sửa xong: bấm Kiểm tra lại, xuất lại file rồi gửi duyệt lại.
      </p>
    </section>
  );
}
