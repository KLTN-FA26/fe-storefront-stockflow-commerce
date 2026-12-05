"use client";

import { useEffect } from "react";

import { STORE_ROUTES } from "@/constants";

import type { FontRegistry } from "../../engine";
import type { Design } from "../../types";
import { SetPanel } from "../submit-set-panel";
import { SetRows, SetSummary } from "../submit-set-rows";
import { SetAnnouncer, SetSteps } from "../submit-set-states";
import { useSubmitSet } from "../use-submit-set";
import type { ExportRenderer } from "./export-renderer";

type Props = {
  projectId: string;
  /** The drafts chosen in the picker: fixed for the run. */
  designs: readonly Design[];
  fonts: FontRegistry;
  /** Closes the dialog: on "Huỷ" (the run stopped first), "Đóng", or once the round is open. */
  onClose: () => void;
  /** Test seam: a renderer of the review files (jsdom has no canvas). */
  newRenderer?: (() => ExportRenderer) | undefined;
};

/**
 * The submission of the chosen drafts inside the studio's "Gửi duyệt" dialog: the same run as the
 * submit page (`useSubmitSet`: check, confirm, draw and upload, open the review round), with no
 * quote request alongside (asked from the project page instead) and "Đóng" in place of "Về dự án". Once the round is open the dialog
 * closes and the studio follows the design into review.
 */
export function SubmitSetDialogRun({ projectId, designs, fonts, onClose, newRenderer }: Props) {
  const { state, run } = useSubmitSet({ projectId, designs, fonts, newRenderer });

  useEffect(() => {
    if (state.phase === "done") onClose();
  }, [state.phase, onClose]);

  return (
    <>
      <SetAnnouncer announcement={state.announcement} />
      <div className="-mx-1 grid min-h-0 flex-1 items-start gap-6 overflow-y-auto px-1 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <SetRows designs={designs} rows={state.rows} />
        </div>
        <div className="flex flex-col gap-5">
          <SetSteps step={state.step} />
          <span aria-hidden className="bg-border-default h-px" />
          <SetSummary rows={state.rows} count={designs.length} />
          <SetPanel
            state={state}
            count={designs.length}
            back={STORE_ROUTES.design.project(projectId)}
            onBack={onClose}
            onConfirm={() => run.confirm()}
            onRetry={() => run.retry()}
            onRecheck={run.recheck}
            onCancel={() => {
              run.stop(); // nothing more is sent: no round is opened
              onClose();
            }}
          />
        </div>
      </div>
    </>
  );
}
