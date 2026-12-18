"use client";

import { Download, FileUp } from "lucide-react";
import { useRef, useState } from "react";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { hasErrorCode } from "@/lib/api/describe-error";
import { formatFileSize } from "@/lib/format";

import { describeDesignError } from "../../errors";
import { allowedActions } from "../../lifecycle";
import {
  SOURCE_FILE_FORMATS,
  SOURCE_FILE_MAX_COUNT,
  sourceFileDownloadUrl,
  sourceFileRefusal,
  useSourceFiles,
  useUploadSourceFile,
} from "../../source-files";
import { useStudio } from "./studio-context";

const ACCEPT = SOURCE_FILE_FORMATS.map((ext) => `.${ext}`).join(",");

/** The upload's refusal in the customer's words (FE-02 §A7). */
function refusalOf(error: unknown): string {
  if (hasErrorCode(error, "UNSUPPORTED_MEDIA_TYPE"))
    return "Định dạng không hỗ trợ. Chỉ nhận AI, PDF, EPS, SVG, CDR.";
  if (hasErrorCode(error, "DESIGN_SOURCE_FILE_LIMIT_REACHED"))
    return `Đã đủ ${SOURCE_FILE_MAX_COUNT} tệp cho bản này.`;
  return describeDesignError(error);
}

/**
 * "Tệp nguồn" (SF-9, FE-02 §A7): the customer's own artwork files beside the design (AI, PDF, EPS, SVG, CDR, ≤ 50 MB,
 * 20 a design), for the producer. Added on a draft, never deleted; each downloads through a fresh short-lived link.
 */
export function SourceFilesSection() {
  const { design } = useStudio();
  const files = useSourceFiles(design.id);
  const upload = useUploadSourceFile(design.id);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const editable = allowedActions(design).includes("edit");
  const list = files.data ?? [];

  const add = (file: File) => {
    const refusal = sourceFileRefusal(file, list.length);
    if (refusal) {
      setError(refusal);
      return;
    }
    setError(null);
    upload.mutate(file, { onError: (failure) => setError(refusalOf(failure)) });
  };
  const download = async (id: string) => {
    try {
      const { url } = await sourceFileDownloadUrl(design.id, id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (failure) {
      setError(describeDesignError(failure));
    }
  };

  return (
    <section aria-label="Tệp nguồn" className="flex flex-col gap-2">
      <h3 className="text-ink-primary text-sm font-semibold">Tệp nguồn</h3>
      <p className="text-ink-secondary text-xs">
        Tệp gốc của bạn (AI, PDF, EPS, SVG, CDR, tối đa 50 MB) để xưởng in dùng khi cần. Không xoá
        được sau khi tải lên.
      </p>
      {list.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {list.map((file) => (
            <li key={file.sourceFileId} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate">
                {file.originalName}{" "}
                <span className="text-ink-tertiary text-xs">
                  ({formatFileSize(file.sizeBytes)})
                </span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Tải ${file.originalName}`}
                onClick={() => void download(file.sourceFileId)}
                className="size-11 shrink-0"
              >
                <Download aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {editable ? (
        <>
          <Button
            type="button"
            variant="outline"
            disabled={upload.isPending || list.length >= SOURCE_FILE_MAX_COUNT}
            onClick={() => input.current?.click()}
            className="min-h-11 self-start rounded-[var(--r-md)] px-4"
          >
            <FileUp aria-hidden className="mr-1.5 size-4" />
            {upload.isPending ? "Đang tải lên…" : "Thêm tệp nguồn"}
          </Button>
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            aria-label="Chọn tệp nguồn"
            tabIndex={-1}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) add(file);
            }}
          />
        </>
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </section>
  );
}
