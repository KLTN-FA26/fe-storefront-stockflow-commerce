"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useState } from "react";

import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { FontRegistry } from "../../engine";
import { useProjectDesigns } from "../../project-queries";
import { designCardView } from "../../selectors";
import { DesignPicture } from "../design-picture";
import { designPanes } from "../project-goods";
import { DIALOG_FIXED_FOOTER } from "../quote-request-parts";
import type { Design } from "../../types";
import type { ExportRenderer } from "./export-renderer";
import { SubmitSetDialogRun } from "./submit-set-dialog-run";

type Props = {
  projectId: string;
  /** The design open in the studio: marked "Đang mở", chosen like any other. */
  currentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Called on "Gửi duyệt N bản" before the run starts: saves what is pending; false when it could
   * not be saved (the caller says so), and nothing is sent. `busy` while it saves.
   */
  onStart: () => Promise<boolean>;
  busy: boolean;
  fonts: FontRegistry;
  /** Test seam: a renderer of the review files (jsdom has no canvas). */
  newRenderer?: (() => ExportRenderer) | undefined;
};

/**
 * "Gửi duyệt" from the studio: the project's drafts as cards; the customer ticks those to send in
 * one round (none is ticked for them: the open design is only marked), then the same dialog checks,
 * confirms, uploads and opens the review round (`SubmitSetDialogRun`), with no page of its own. Only a DRAFT can be submitted (docs 12 BR-19), so only drafts are
 * listed. // Backend phải re-check (BR-19)
 */
export function SubmitPickerDialog({
  projectId,
  currentId,
  open,
  onOpenChange,
  onStart,
  busy,
  fonts,
  newRenderer,
}: Props) {
  const designs = useProjectDesigns(projectId);
  const drafts = (designs.data ?? []).filter((design) => design.status === "DRAFT");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  // The drafts being sent, fixed when the run starts (the run itself moves them out of DRAFT).
  const [running, setRunning] = useState<readonly Design[] | null>(null);
  // A draft that left the list (submitted elsewhere) is not sent.
  const picked = drafts.filter((design) => chosen.has(design.id));
  const close = useCallback(() => {
    setRunning(null);
    setChosen(new Set());
    onOpenChange(false);
  }, [onOpenChange]);
  const start = async () => {
    const list = picked;
    if (await onStart()) setRunning(list);
  };
  const toggle = (id: string, checked: boolean) =>
    setChosen((now) => {
      const next = new Set(now);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <Dialog open={open} onOpenChange={(next) => (busy || running ? undefined : !next && close())}>
      <DialogContent
        // While the run works it is left only by its own buttons ("Hủy" stops it first).
        showCloseButton={running === null}
        onEscapeKeyDown={(event) => running && event.preventDefault()}
        onInteractOutside={(event) => running && event.preventDefault()}
        className="bg-bg-surface border-border-default flex max-h-[88dvh] flex-col gap-4 overflow-hidden rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0 sm:max-w-4xl"
      >
        <DialogHeader>
          <DialogTitle className="text-ink-primary text-lg font-semibold">Gửi duyệt</DialogTitle>
          <DialogDescription className="text-ink-secondary text-sm">
            {running
              ? `${running.length} bản nháp được kiểm tra và gửi cùng lúc: bản nào chưa đạt thì không bản nào được gửi.`
              : "Chọn các bản nháp của dự án muốn gửi duyệt cùng lượt."}
          </DialogDescription>
        </DialogHeader>
        {running ? (
          <SubmitSetDialogRun
            projectId={projectId}
            designs={running}
            fonts={fonts}
            onClose={close}
            newRenderer={newRenderer}
          />
        ) : (
          <>
            <ul className="-mx-1 grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto px-1 sm:grid-cols-3">
              {designs.isPending ? (
                <li className="text-ink-secondary col-span-full text-sm">Đang tải...</li>
              ) : null}
              {drafts.map((design) => {
                const { title, subtitle } = designCardView(design);
                const current = design.id === currentId;
                const checked = chosen.has(design.id);
                return (
                  <li key={design.id}>
                    <label
                      className={cn(
                        "bg-bg-surface flex h-full cursor-pointer flex-col overflow-hidden rounded-[var(--r-lg)] border transition-colors",
                        checked ? "border-accent ring-accent/30 ring-2" : "border-border-default",
                      )}
                    >
                      <span className={cn("relative block aspect-[4/3]", designPanes)}>
                        <DesignPicture
                          design={design}
                          alt={`Bản xem trước ${title}`}
                          sizes="240px"
                          className="h-full"
                        />
                        <span className="bg-bg-surface border-border-default absolute top-2 left-2 flex size-8 items-center justify-center rounded-[var(--r-md)] border">
                          <Checkbox
                            checked={checked}
                            aria-label={`Chọn ${title} để gửi duyệt`}
                            onCheckedChange={(next) => toggle(design.id, next === true)}
                          />
                        </span>
                      </span>
                      <span className="flex flex-col gap-1 p-3">
                        <span className="text-ink-primary line-clamp-2 text-sm font-semibold">
                          {title}
                        </span>
                        <span className="text-ink-tertiary text-xs break-words">{subtitle}</span>
                        {current ? (
                          <span className="text-accent text-xs font-medium">Đang mở</span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <DialogFooter className={DIALOG_FIXED_FOOTER}>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-[var(--r-md)] px-4"
                disabled={busy}
                onClick={close}
              >
                Hủy
              </Button>
              <Button
                type="button"
                className="min-h-11 rounded-[var(--r-md)] px-4"
                disabled={busy || picked.length === 0}
                onClick={() => void start()}
              >
                {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
                {picked.length > 0 ? `Gửi duyệt ${picked.length} bản` : "Gửi duyệt"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
