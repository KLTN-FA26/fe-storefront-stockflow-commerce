"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { describeEvidenceError } from "./errors";
import { EvidenceUploadError, uploadEvidencePhoto, type EvidenceStage } from "./evidence-upload";
import { returnKeys } from "./queries";
import type { CustomerReturn } from "./schemas";

export type EvidenceItemStatus = "queued" | "working" | "done" | "failed";

/** Một ảnh trong hàng đợi tải lên một yêu cầu. Không bao giờ giữ URL ký. */
export interface EvidenceItem {
  key: string;
  file: File;
  status: EvidenceItemStatus;
  stage: EvidenceStage | null;
  /** 0–100 khi đang tải byte lên kho. */
  progress: number;
  /** Lời giải thích tiếng Việt khi `failed`. */
  error: string | null;
  /** Tệp đã lên kho nhưng chưa gắn: thử lại chỉ gắn (BE idempotent theo `uploadId`). */
  uploadId: string | null;
}

export interface EvidenceRunSummary {
  done: number;
  failed: number;
  /** Ảnh còn hỏng trong cả hàng đợi sau lượt này (kể cả ảnh không được thử lại lượt này). */
  remaining: number;
}

const STAGE_TEXT: Record<EvidenceStage, string> = {
  hashing: "Đang chuẩn bị ảnh",
  signing: "Đang chuẩn bị tải lên",
  uploading: "Đang tải lên",
  attaching: "Đang gắn vào yêu cầu",
};

/** Một ảnh của hàng đợi như ô ảnh (`EvidenceUploader`) hiện nó. */
export function evidenceItemView(item: EvidenceItem) {
  const activity = item.stage
    ? item.stage === "uploading"
      ? `${STAGE_TEXT.uploading} ${item.progress}%`
      : STAGE_TEXT[item.stage]
    : null;
  return {
    key: item.key,
    file: item.file,
    status: item.status,
    progress: item.progress,
    activity,
    error: item.error,
  };
}

let sequence = 0;
const nextKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}-${++sequence}`;

/**
 * Hàng đợi tải ảnh vấn đề lên một yêu cầu đã mở: từng ảnh một (điện thoại, mạng yếu), tiến độ và lỗi
 * theo từng ảnh, thử lại chỉ những ảnh hỏng — ảnh đã lên kho thì chỉ gắn lại. Mỗi ảnh gắn xong cập
 * nhật ngay bản chi tiết của yêu cầu trong cache; cuối lượt làm mới chi tiết và danh sách của đơn.
 */
export function useEvidenceUploads() {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<EvidenceItem[]>([]);
  const [busy, setBusy] = useState(false);
  const itemsRef = useRef<EvidenceItem[]>([]);
  const abort = useRef<AbortController | null>(null);
  const running = useRef(false);

  // Leaving the page stops the photo being sent; the return keeps what was attached.
  useEffect(() => {
    const inFlight = abort;
    return () => inFlight.current?.abort();
  }, []);

  const commit = useCallback((next: EvidenceItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const patch = useCallback(
    (key: string, change: Partial<EvidenceItem>) =>
      commit(itemsRef.current.map((item) => (item.key === key ? { ...item, ...change } : item))),
    [commit],
  );

  const process = useCallback(
    async (returnId: string, keys: readonly string[]): Promise<EvidenceRunSummary> => {
      if (running.current) return { done: 0, failed: 0, remaining: keys.length };
      running.current = true;
      setBusy(true);
      const controller = new AbortController();
      abort.current = controller;
      let done = 0;
      let failed = 0;
      let latest: CustomerReturn | null = null;
      try {
        for (const key of keys) {
          const item = itemsRef.current.find((entry) => entry.key === key);
          if (!item || item.status === "done") continue;
          if (controller.signal.aborted) break;
          patch(key, { status: "working", error: null, progress: 0, stage: null });
          try {
            latest = await uploadEvidencePhoto(returnId, item.file, {
              resumeUploadId: item.uploadId,
              onStage: (stage) => patch(key, { stage }),
              onProgress: (progress) => patch(key, { progress }),
              signal: controller.signal,
            });
            queryClient.setQueryData(returnKeys.detail(returnId), latest);
            patch(key, { status: "done", stage: null, progress: 100, uploadId: null });
            done += 1;
          } catch (error) {
            failed += 1;
            patch(key, {
              status: "failed",
              stage: null,
              error: describeEvidenceError(error),
              uploadId: error instanceof EvidenceUploadError ? error.uploadId : item.uploadId,
            });
          }
        }
      } finally {
        running.current = false;
        abort.current = null;
        setBusy(false);
        void queryClient.invalidateQueries({ queryKey: returnKeys.detail(returnId) });
        if (latest) {
          void queryClient.invalidateQueries({ queryKey: returnKeys.ofOrder(latest.orderId) });
        }
        void queryClient.invalidateQueries({ queryKey: returnKeys.lists() });
      }
      const remaining = itemsRef.current.filter((item) => item.status === "failed").length;
      return { done, failed, remaining };
    },
    [patch, queryClient],
  );

  /**
   * Tải thêm `files` lên yêu cầu `returnId`. Ảnh đã xong rời hàng đợi (chúng nằm trong chi tiết của
   * yêu cầu); ảnh còn hỏng ở lại để thử lại riêng.
   */
  const start = useCallback(
    (returnId: string, files: readonly File[]) => {
      const fresh: EvidenceItem[] = files.map((file) => ({
        key: nextKey(file),
        file,
        status: "queued",
        stage: null,
        progress: 0,
        error: null,
        uploadId: null,
      }));
      commit([...itemsRef.current.filter((item) => item.status === "failed"), ...fresh]);
      return process(
        returnId,
        fresh.map((item) => item.key),
      );
    },
    [commit, process],
  );

  /** Thử lại một ảnh hỏng, hoặc mọi ảnh hỏng khi không nói ảnh nào. */
  const retry = useCallback(
    (returnId: string, key?: string) => {
      const keys = itemsRef.current
        .filter((item) => item.status === "failed" && (key === undefined || item.key === key))
        .map((item) => item.key);
      return process(returnId, keys);
    },
    [process],
  );

  /** Bỏ một ảnh chưa tải xong khỏi hàng đợi (không gửi gì tới BE). */
  const discard = useCallback(
    (key: string) =>
      commit(
        itemsRef.current.filter((item) => item.key !== key || item.status === "working"),
      ),
    [commit],
  );

  const reset = useCallback(() => commit([]), [commit]);

  const failedCount = items.filter((item) => item.status === "failed").length;
  const doneCount = items.filter((item) => item.status === "done").length;
  return { items, busy, failedCount, doneCount, start, retry, discard, reset };
}
