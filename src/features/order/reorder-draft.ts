import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { orderKeys } from "./queries";

/**
 * "Đặt lại" (HOP-DONG-API-B §B6): GET /orders/me/{orderId}/reorder-draft (sales-orders:READ, OWN) reads an old order as
 * a new quote request, one per design project. A line that cannot be asked again says why (`blockedReason`).
 */
const text = z.string().nullish();

export const reorderLineSchema = z.object({
  sku: z.string().min(1),
  designName: text,
  designId: text,
  designSnapshotId: text,
  cartons: z.number().int().nonnegative(),
  unitsPerCarton: z.number().int().nullish(),
  requestable: z.boolean(),
  blockedReason: text,
  purchasability: text,
});

export const reorderProjectSchema = z.object({
  projectId: z.string().min(1),
  projectName: z.string().min(1),
  projectStatus: text,
  lines: z.array(reorderLineSchema),
});

export const reorderDraftSchema = z.object({
  orderId: z.string().min(1),
  deliveryAddressId: text,
  desiredBatchCount: z.number().int().min(1).max(20).nullish(),
  projects: z.array(reorderProjectSchema),
  withoutProject: z
    .array(reorderLineSchema)
    .nullish()
    .transform((lines) => lines ?? []),
});

export type ReorderLine = z.infer<typeof reorderLineSchema>;
export type ReorderProject = z.infer<typeof reorderProjectSchema>;
export type ReorderDraft = z.infer<typeof reorderDraftSchema>;

/** What a customer reads for a line that is not asked again. */
const BLOCKED_REASON: Readonly<Record<string, string>> = {
  NO_DESIGN: "Hàng không in theo thiết kế",
  SKU_NOT_ACTIVE: "Mã hàng không còn dùng",
  PRODUCT_NOT_AVAILABLE: "Sản phẩm đã ngừng bán",
  DESIGN_NOT_APPROVED: "Thiết kế chưa được duyệt",
};

export const blockedReasonText = (reason: string | null | undefined) =>
  (reason && BLOCKED_REASON[reason]) ?? "Không đặt lại được";

/** The lines a project's request may carry: requestable, with a design, at most 20 (the endpoint's limit). */
export const MAX_REQUEST_LINES = 20;
export function requestableLines(project: ReorderProject): { designId: string; cartons: number }[] {
  return project.lines
    .filter((line) => line.requestable && line.designId && line.cartons > 0)
    .slice(0, MAX_REQUEST_LINES)
    .map((line) => ({ designId: line.designId as string, cartons: line.cartons }));
}

export async function getReorderDraft(
  orderId: string,
  signal?: AbortSignal,
): Promise<ReorderDraft> {
  const { data } = await api.get<unknown>(
    `/orders/me/${encodeURIComponent(orderId)}/reorder-draft`,
    signal ? { signal } : {},
  );
  return reorderDraftSchema.parse(data);
}

export function useReorderDraft(orderId: string) {
  return useQuery({
    queryKey: [...orderKeys.detail(orderId), "reorder-draft"],
    queryFn: ({ signal }) => getReorderDraft(orderId, signal),
    retry: false,
    ...QUERY_TIMES.detail,
  });
}
