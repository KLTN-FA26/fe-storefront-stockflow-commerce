"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Undo2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert } from "@/components/shared";
import { hasErrorCode } from "@/lib/api/describe-error";

import { withdrawDesign } from "../../api";
import { describeDesignError } from "../../errors";
import { allowedActions } from "../../lifecycle";
import { invalidateDesign } from "../../mutations";
import type { Design } from "../../types";

const DECIDED = "Sale đã xử lý bản này nên không rút lại được. Đã tải lại trạng thái mới.";

/**
 * "Rút lại" (SF-8, FE-02 §A10) on a design still waiting for Sale: after a confirmation the design is a DRAFT again
 * (its row in the round WITHDRAWN, the round's quote request kept). Sale having decided meanwhile is said plainly and
 * the design read again.
 */
export function WithdrawButton({ design }: { design: Design }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!allowedActions(design).includes("withdraw")) return null;

  const withdraw = async () => {
    setBusy(true);
    setError(null);
    try {
      await withdrawDesign(design.id, design.version);
      setOpen(false);
    } catch (failure) {
      setError(
        hasErrorCode(failure, "DESIGN_NOT_IN_SALES_REVIEW")
          ? DECIDED
          : describeDesignError(failure),
      );
    } finally {
      setBusy(false);
      void invalidateDesign(client, design.id);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="min-h-11 rounded-[var(--r-md)] px-3"
      >
        <Undo2 aria-hidden className="mr-1.5 size-4" />
        Rút lại
      </Button>
      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="bg-bg-surface text-ink-primary rounded-[var(--r-xl)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rút lại bản thiết kế?</DialogTitle>
            <DialogDescription>
              Bản trở về nháp để bạn sửa tiếp. Yêu cầu báo giá của lượt vẫn giữ. Muốn duyệt lại thì
              gửi lại.
            </DialogDescription>
          </DialogHeader>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="min-h-11 rounded-[var(--r-md)] px-5"
            >
              Huỷ
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void withdraw()}
              className="min-h-11 rounded-[var(--r-md)] px-5"
            >
              Rút lại
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
