"use client";

import { RotateCw } from "lucide-react";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { ACTION_BUTTON } from "./quote-request-parts";
import type { QuoteRequestReread } from "./use-quote-request-reread";

/**
 * What a re-read of the project's request says (`useQuoteRequestReread`): the notice once it is
 * read again ("Yêu cầu vừa thay đổi, vui lòng xem lại."), or that it could not be read, with
 * "Tải lại yêu cầu" to try again.
 */
export function QuoteRereadNotices({ reread }: { reread: QuoteRequestReread }) {
  const { notice, failed, rereading } = reread;
  return (
    <>
      {notice ? (
        <div role="alert">
          <Alert tone="warning">{notice}</Alert>
        </div>
      ) : null}
      {failed !== null ? (
        <div role="alert" className="grid gap-2">
          <Alert tone="danger">
            Yêu cầu vừa thay đổi nhưng chưa tải lại được. Hãy tải lại rồi xem lại trước khi gửi.
          </Alert>
          <Button
            type="button"
            variant="outline"
            className={cn(ACTION_BUTTON, "justify-self-start")}
            disabled={rereading}
            onClick={() => void reread.reread(failed)}
          >
            <RotateCw aria-hidden className="size-4" />
            Tải lại yêu cầu
          </Button>
        </div>
      ) : null}
    </>
  );
}
