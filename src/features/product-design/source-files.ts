"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";

import { designPath, multipart, withSignal } from "./api-request";
import { designKeys } from "./queries";
import { downloadLinkDtoSchema } from "./schemas";

// A design's source files (FE-02 §A7, SF-9): the customer's own artwork (AI, PDF, EPS, SVG, CDR) kept beside the
// design for the producer. Owner only, on a DRAFT; recognised by extension AND first bytes; at most 50 MB, 20 a design;
// never deleted. 415 UNSUPPORTED_MEDIA_TYPE, 409 DESIGN_SOURCE_FILE_LIMIT_REACHED, 409 DESIGN_NOT_DRAFT, 429.

export const SOURCE_FILE_FORMATS = ["ai", "pdf", "eps", "svg", "cdr"] as const;
export const SOURCE_FILE_MAX_MB = 50;
export const SOURCE_FILE_MAX_COUNT = 20;

export const sourceFileSchema = z.object({
  sourceFileId: z.string().min(1),
  designId: z.string().min(1),
  /** The image taken from this file, if any. */
  assetId: z.string().nullish(),
  format: z.string().min(1),
  originalName: z.string(),
  contentType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
  checksum: z.string().min(1),
  storedAt: z.string().min(1),
});
export type SourceFile = z.infer<typeof sourceFileSchema>;

const sourceFilesPath = (designId: string, rest = "") =>
  designPath(designId, `/source-files${rest}`);

/** GET /designs/{id}/source-files: newest first. */
export async function listSourceFiles(
  designId: string,
  signal?: AbortSignal,
): Promise<SourceFile[]> {
  const { data } = await api.get<unknown>(sourceFilesPath(designId), withSignal(signal));
  return z.array(sourceFileSchema).parse(data);
}

/** POST /designs/{id}/source-files (multipart `file`); a retry with the same key is answered once. */
export async function uploadSourceFile(
  designId: string,
  file: File,
  idempotencyKey: string,
): Promise<SourceFile> {
  const body = new FormData();
  body.append("file", file, file.name);
  const { data } = await api.post<unknown>(
    sourceFilesPath(designId),
    body,
    multipart({ "Idempotency-Key": idempotencyKey }),
  );
  return sourceFileSchema.parse(data);
}

/** GET /designs/{id}/source-files/{sourceFileId}/download-url: a short-lived link, always an attachment. */
export async function sourceFileDownloadUrl(designId: string, sourceFileId: string) {
  const { data } = await api.get<unknown>(
    sourceFilesPath(designId, `/${encodeURIComponent(sourceFileId)}/download-url`),
  );
  return downloadLinkDtoSchema.parse(data);
}

export const sourceFileKeys = {
  of: (designId: string) => [...designKeys.detail(designId), "source-files"] as const,
};

export function useSourceFiles(designId: string) {
  return useQuery({
    queryKey: sourceFileKeys.of(designId),
    queryFn: ({ signal }) => listSourceFiles(designId, signal),
  });
}

export function useUploadSourceFile(designId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadSourceFile(designId, file, crypto.randomUUID()),
    onSuccess: () => client.invalidateQueries({ queryKey: sourceFileKeys.of(designId) }),
  });
}

/** Why a file is refused before it is sent: its extension, its size, the count. Null when it may go. */
export function sourceFileRefusal(file: File, count: number): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!(SOURCE_FILE_FORMATS as readonly string[]).includes(ext)) {
    return "Định dạng không hỗ trợ. Chỉ nhận AI, PDF, EPS, SVG, CDR.";
  }
  if (file.size > SOURCE_FILE_MAX_MB * 1024 * 1024) return `Tệp quá ${SOURCE_FILE_MAX_MB} MB.`;
  if (count >= SOURCE_FILE_MAX_COUNT) return `Đã đủ ${SOURCE_FILE_MAX_COUNT} tệp cho bản này.`;
  return null;
}
