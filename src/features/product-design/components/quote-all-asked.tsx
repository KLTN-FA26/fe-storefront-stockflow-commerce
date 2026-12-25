"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

import { ACTION_BUTTON } from "./quote-request-parts";

/**
 * Every approved design of the project is on a request or a quote already: said plainly instead of a form none of whose
 * rows can be chosen, with the way to the project, whose slip tells how far each request is.
 */
export function QuoteAllAsked({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  // Read from the location, not usePathname: a dialog only ever renders on the client.
  const elsewhere = window.location.pathname !== STORE_ROUTES.design.project(projectId);
  return (
    <>
      <p className="text-support text-pretty">
        Các bản đã duyệt của dự án này đều đã được yêu cầu báo giá.
        {elsewhere ? " Trang dự án cho biết yêu cầu đang tới bước nào." : ""}
      </p>
      <DialogFooter className="gap-3">
        <Button
          type="button"
          variant={elsewhere ? "outline" : "default"}
          className={ACTION_BUTTON}
          onClick={onClose}
        >
          Đóng
        </Button>
        {elsewhere ? (
          <Button asChild className={ACTION_BUTTON}>
            <Link href={STORE_ROUTES.design.project(projectId)}>Mở dự án</Link>
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}
