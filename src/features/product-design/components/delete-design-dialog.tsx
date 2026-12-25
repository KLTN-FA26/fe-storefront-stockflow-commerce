"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  describeDesignError,
  isDesignConflict,
  isDesignGone,
  isDesignStateChanged,
} from "../errors";
import { isReturned } from "../lifecycle";
import { useDeleteDesign } from "../mutations";
import { openQuoteRequest, useProjectQuoteRequests } from "../quote-request-queries";
import { FIELD_ERROR } from "./quote-request-status";
import { useDialogFocus } from "./use-dialog-focus";

import type { Design } from "../types";

/**
 * The design the dialog holds is out of date: it moved on (409 DESIGN_NOT_DRAFT), changed or
 * submitted in another tab (409 CONFLICT) or is gone (404). Deleting it again cannot work;
 * the list re-reads (the mutation does), and the card shows what the customer can do now.
 */
const isStale = (error: unknown) =>
  isDesignStateChanged(error) || isDesignConflict(error) || isDesignGone(error);

/**
 * Confirms the deletion of a DRAFT (docs 12 BR-16); stays open and says why when it is refused.
 * Refused because the draft is out of date, "Xóa" stays off and "Đóng" closes the dialog.
 */
export function DeleteDesignDialog({
  design,
  onClose,
}: {
  /** The draft to delete; `null` keeps the dialog closed. */
  design: Design | null;
  onClose: () => void;
}) {
  const remove = useDeleteDesign();
  const focus = useDialogFocus();
  // A returned draft may be a line of its project's open quote request (BE B40); deleting it leaves
  // the request, which closes when no line is left. A plain draft was never asked, so it reads none.
  const requests = useProjectQuoteRequests(design && isReturned(design) ? design.projectId : null);
  const openRequest = openQuoteRequest(requests.data);
  const asked = !!design && !!openRequest?.lines.some((line) => line.designId === design.id);
  const stale = isStale(remove.error);
  const close = () => {
    remove.reset();
    onClose();
  };
  return (
    <Dialog open={design !== null} onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent className="sm:max-w-lg" {...focus}>
        <DialogHeader>
          <DialogTitle>Xóa bản nháp này?</DialogTitle>
          <DialogDescription className="text-pretty">
            {design ? `“${design.name}” sẽ bị xóa và không khôi phục được.` : null}
          </DialogDescription>
        </DialogHeader>
        {asked ? (
          <p role="status" className="text-support text-pretty">
            {openRequest?.lineCount === 1
              ? "Yêu cầu báo giá của dự án chỉ có bản này nên cũng sẽ đóng."
              : "Bản này cũng sẽ ra khỏi yêu cầu báo giá đang mở của dự án."}
          </p>
        ) : null}
        {remove.error ? (
          <p role="alert" className={FIELD_ERROR}>
            {describeDesignError(remove.error)}
          </p>
        ) : null}
        <DialogFooter className="gap-3">
          <Button type="button" variant="outline" onClick={close}>
            {stale ? "Đóng" : "Giữ lại"}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="text-danger-ink"
            disabled={remove.isPending || !design || stale}
            onClick={() => {
              if (!design) return;
              remove.mutate({ id: design.id, version: design.version }, { onSuccess: close });
            }}
          >
            {remove.isPending ? "Đang xóa..." : "Xóa bản nháp"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
