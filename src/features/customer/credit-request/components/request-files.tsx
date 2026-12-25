"use client";

import { FileText } from "lucide-react";
import { useRef, useState } from "react";

import { toast } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format/date";

import { FieldError } from "../../shared/field-error";
import { getCreditRequestFileUrl } from "../api";
import { describeCreditRequestError, useAttachCreditRequestFile } from "../mutations";
import { CREDIT_REQUEST_FILE_LIMITS } from "../schemas";

import type { CreditRequest } from "../schemas";

/**
 * The documents of a request: each may be downloaded, and one more added while the request is open (≤ 25 MB, ≤ 10 files).
 * A closed request without any has nothing to show here.
 */
export function RequestFiles({
  request,
  canAttach,
}: {
  request: CreditRequest;
  canAttach: boolean;
}) {
  const files = request.files ?? [];
  const attach = useAttachCreditRequestFile();
  const input = useRef<HTMLInputElement>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const full = files.length >= CREDIT_REQUEST_FILE_LIMITS.maxFiles;
  if (files.length === 0 && !canAttach) return null;

  const pick = (file: File | undefined) => {
    setTooLarge(false);
    attach.reset();
    if (!file) return;
    if (file.size > CREDIT_REQUEST_FILE_LIMITS.maxBytes) return setTooLarge(true);
    attach.mutate({ id: request.id, file });
  };
  const download = async (fileId: string) => {
    try {
      window.open(await getCreditRequestFileUrl(request.id, fileId), "_blank", "noopener");
    } catch (error: unknown) {
      toast.error(describeCreditRequestError(error));
    }
  };

  return (
    <section aria-labelledby="credit-request-files" className="mt-12 max-w-[44rem]">
      <h2 id="credit-request-files" className="text-sub font-semibold">
        Giấy tờ kèm theo
      </h2>
      {files.length > 0 ? (
        <ul className="border-border-default mt-3 border-t">
          {files.map((file) => (
            <li
              key={file.id}
              className="border-border-default text-support flex items-center gap-3 border-b py-1.5"
            >
              <FileText aria-hidden="true" className="text-ink-secondary size-5 shrink-0" />
              <span className="min-w-0 flex-1 break-words">{file.fileName}</span>
              <span className="text-note text-ink-secondary tabular-nums">
                {formatDate(file.uploadedAt)}
              </span>
              <Button
                type="button"
                variant="link"
                aria-label={`Tải ${file.fileName}`}
                onClick={() => void download(file.id)}
              >
                Tải
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {canAttach ? (
        <div className="mt-4 space-y-3">
          <p className="text-note text-ink-secondary">
            PDF, Word, Excel, JPEG hoặc PNG. Tối đa {CREDIT_REQUEST_FILE_LIMITS.maxFiles} tệp, mỗi
            tệp 25 MB.
          </p>
          <FieldError
            message={
              tooLarge
                ? "Tệp vượt 25 MB."
                : attach.error
                  ? describeCreditRequestError(attach.error)
                  : undefined
            }
          />
          <input
            ref={input}
            type="file"
            className="sr-only"
            tabIndex={-1}
            aria-label="Chọn giấy tờ"
            accept={CREDIT_REQUEST_FILE_LIMITS.accept}
            onChange={(event) => {
              pick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            disabled={attach.isPending || full}
            onClick={() => input.current?.click()}
          >
            {attach.isPending ? "Đang tải lên…" : "Thêm giấy tờ"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
