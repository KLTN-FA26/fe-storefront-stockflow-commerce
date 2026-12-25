"use client";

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
import {
  canWithdrawReturn,
  describeReturnError,
  isWithdrawable,
  useCancelMyReturn,
  withdrawHeldByCount,
  type CustomerReturn,
} from "@/lib/returns";

/** Why a return that is still open cannot be withdrawn now; null while it can. */
function heldBy(request: CustomerReturn): string | null {
  if (canWithdrawReturn(request)) return null;
  // WF-05 BE-23: the warehouse is counting a parcel on a draft receipt.
  if (withdrawHeldByCount(request)) {
    return "Kho đang kiểm đếm một thùng hàng trả của yêu cầu này nên tạm thời chưa rút được yêu cầu. Khi kho xác nhận hoặc hủy lần kiểm đếm, trang sẽ cập nhật.";
  }
  // A parcel is already in the warehouse (WF-05 TH-3): Sales settle what came back.
  return "Kho đã nhận một phần hàng nên không rút được yêu cầu.";
}

/** The way out of a return while nothing of it has come back; a quiet action, asked about once more. */
export function ReturnWithdrawal({ request }: { request: CustomerReturn }) {
  const withdraw = useCancelMyReturn();
  const [confirming, setConfirming] = useState(false);
  if (!isWithdrawable(request.status)) return null;
  const held = heldBy(request);

  return (
    <section aria-labelledby="return-withdrawal-heading" className="desk-block text-note space-y-3">
      <h2 id="return-withdrawal-heading" className="text-support font-semibold">
        Không cần trả nữa?
      </h2>
      <p className="text-pretty">
        {held ?? "Quý khách rút được yêu cầu khi hàng chưa về đến kho."}
      </p>
      {withdraw.error ? (
        <p role="alert" className="text-danger-ink font-medium text-pretty">
          {describeReturnError(withdraw.error)}
        </p>
      ) : null}
      {held ? null : (
        <Button
          type="button"
          variant="outline"
          disabled={withdraw.isPending}
          onClick={() => setConfirming(true)}
        >
          {withdraw.isPending ? "Đang rút..." : "Rút yêu cầu trả hàng"}
        </Button>
      )}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rút yêu cầu trả hàng?</DialogTitle>
            <DialogDescription>
              Yêu cầu sẽ đóng lại. Nếu vẫn cần trả hàng, Quý khách gửi yêu cầu mới trong hạn trả
              hàng.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Quay lại
            </Button>
            <Button
              type="button"
              onClick={() => {
                setConfirming(false);
                withdraw.mutate({ returnId: request.id });
              }}
            >
              Rút yêu cầu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
