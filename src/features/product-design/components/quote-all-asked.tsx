import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

import { ACTION_BUTTON } from "./quote-request-parts";

/**
 * Every approved design of the project is on a request or a quote already: said plainly instead of a form none of whose
 * rows can be chosen, with the way to where those are followed.
 */
export function QuoteAllAsked({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  return (
    <>
      <p className="text-support text-pretty">
        Các bản đã duyệt của dự án này đều đã được yêu cầu báo giá.
      </p>
      <DialogFooter className="gap-3">
        <Button type="button" variant="outline" className={ACTION_BUTTON} onClick={onClose}>
          Đóng
        </Button>
        <Button asChild className={ACTION_BUTTON}>
          <Link href={STORE_ROUTES.account.quotes.ofProject(projectId)}>Xem báo giá của dự án</Link>
        </Button>
      </DialogFooter>
    </>
  );
}
