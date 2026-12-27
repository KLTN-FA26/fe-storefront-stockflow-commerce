import {
  keepPreviousData,
  queryOptions,
  useInfiniteQuery,
  skipToken,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";

import { listArtwork, listTextTemplates } from "./api-artwork";
import { listDesignFontCodes } from "./api-fonts";
import {
  getAssetDownloadUrl,
  getDesign,
  getDesignDocument,
  getDesignHistory,
  filesOfSnapshot,
  getDesignPrintConfig,
  getDesignSnapshot,
  getDraftCount,
  listDesignAssets,
  listDesignFiles,
  listDesigns,
  printConfigOfSku,
  readProductCustomization,
  readVariantId,
} from "./api";
import { listSamples } from "./api-samples";
import type { ArtworkKind } from "./schemas-artwork";
import type { Design, DesignListParams, DownloadLink, PrintConfig } from "./types";

import { DRAFT_LIMIT } from "./design-mappers";
import { DESIGN_POLL_MS, projectQuery } from "./project-queries";
import { isUntouchedDocument } from "./selectors";
import { isUnderReview } from "./lifecycle";

export * from "./project-queries"; // the projects' keys and queries live in their own file

// Every per-design key nests under `detail(id)`, so deleting a design forgets all of it at once;
// writes that only change the design itself match `detail(id)` exactly. A short-lived link is
// outside it: re-reading a design must not hand its images new URLs.
export const designKeys = {
  all: ["designs"] as const,
  lists: () => [...designKeys.all, "list"] as const,
  list: (p: DesignListParams) => [...designKeys.lists(), p] as const,
  /** The designs in no project, read page after page on demand (`useAddableDesigns`). */
  addable: (size: number) => [...designKeys.lists(), "addable", size] as const,
  /** The font codes the BE accepts (BE-18): a fixed list, read once. */
  fonts: () => [...designKeys.all, "fonts"] as const,
  draftCount: () => [...designKeys.all, "draft-count"] as const,
  details: () => [...designKeys.all, "detail"] as const,
  detail: (id: string) => [...designKeys.details(), id] as const,
  history: (id: string) => [...designKeys.detail(id), "history"] as const,
  document: (id: string) => [...designKeys.detail(id), "document"] as const,
  assets: (id: string) => [...designKeys.detail(id), "assets"] as const,
  files: (id: string) => [...designKeys.detail(id), "files"] as const,
  /**
   * The approved design's frozen bundle (its files): read once, it never changes. The customer SKU comes with the
   * design itself (BE-2), not from here.
   */
  snapshot: (id: string) => [...designKeys.detail(id), "snapshot"] as const,
  /** The latest submission's files, or the approved snapshot's: two reads, two entries. */
  fileList: (id: string, approved: boolean) =>
    [...designKeys.files(id), approved ? "approved" : "latest"] as const,
  /** The variants a product's designs can be copied to, read for "Nhân bản sang quy cách khác". */
  cloneVariants: (productId: string) => [...designKeys.all, "clone-variants", productId] as const,
  /** A variant's id by its storefront slug, for the Sales chat about it. */
  variantId: (variantSlug: string) => [...designKeys.all, "variant-id", variantSlug] as const,
  downloadLink: (designId: string, assetId: string) =>
    [...designKeys.all, "download-link", designId, assetId] as const,
  /** The BE's colour reading of a placed image: an image never changes, so it is read once. */
  imageAnalysis: (designId: string, assetId: string) =>
    [...designKeys.detail(designId), "image-analysis", assetId] as const,
};

/** The design library, read by kind when its panel opens; staff change it now and then, so it is read again after a minute. */
export const artworkQuery = (kind: ArtworkKind) =>
  queryOptions({
    queryKey: ["design-artwork", kind] as const,
    queryFn: ({ signal }) => listArtwork(kind, signal),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });

/** The text templates of the design library, as `artworkQuery` reads the drawings. */
export const textTemplatesQuery = queryOptions({
  queryKey: ["design-text-templates"] as const,
  queryFn: ({ signal }) => listTextTemplates(signal),
  retry: retryTransient,
  ...QUERY_TIMES.detail,
});

/** The samples of the design library ("Mẫu"), as `artworkQuery` reads the drawings. */
export const samplesQuery = queryOptions({
  queryKey: ["design-samples"] as const,
  queryFn: ({ signal }) => listSamples(signal),
  retry: retryTransient,
  ...QUERY_TIMES.detail,
});

export const printConfigKeys = {
  all: ["print-configs"] as const,
  /** A variant's, from its customization (launcher, new design), by its storefront slug. */
  detail: (variantSlug: string) => [...printConfigKeys.all, variantSlug] as const,
  /** A variant's customization and title. */
  customization: (variantSlug: string) =>
    [...printConfigKeys.all, "customization", variantSlug] as const,
  /** A design's, from its own template (studio, export). */
  design: (designId: string) => [...printConfigKeys.all, "design", designId] as const,
};

export function useDesignList(params: DesignListParams) {
  return useQuery({
    queryKey: designKeys.list(params),
    queryFn: ({ signal }) => listDesigns(params, signal),
    placeholderData: keepPreviousData, // no flash between pages or tabs
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

/**
 * The customer's designs that are in no project, a page at a time, the next on request
 * (`fetchNextPage`): the box that adds designs to a project. The BE filters (`inProject=false`,
 * BE-15), so every page holds rows to offer and the page counts are right.
 */
export function useAddableDesigns(size: number) {
  return useInfiniteQuery({
    queryKey: designKeys.addable(size),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      listDesigns({ page: pageParam, size, inProject: false }, signal),
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

/**
 * The font codes the BE accepts in a print configuration (BE-18). The studio's font menu offers a
 * font only when the BE lists it too; the answer is a fixed list, so it is read once.
 */
export function useDesignFontCodes() {
  return useQuery({
    queryKey: designKeys.fonts(),
    queryFn: ({ signal }) => listDesignFontCodes(signal),
    retry: retryTransient,
    staleTime: Infinity,
    gcTime: QUERY_TIMES.master.gcTime,
  });
}

/**
 * The newest draft of this variant (in this project, or in none) that nobody has drawn on yet, for "Tiếp tục bản nháp
 * gần nhất?" (S08-11). Read fresh every time the launcher opens: a stale list could offer a draft that was edited since.
 * `pending` while it is being found out; any read that fails is "none": the launcher then just makes the design.
 */
export function useResumableDraft(sku: string, projectId: string | undefined, enabled: boolean) {
  const drafts = useQuery({
    queryKey: designKeys.list({ page: 1, size: DRAFT_LIMIT, status: "DRAFT" }),
    queryFn: ({ signal }) => listDesigns({ page: 1, size: DRAFT_LIMIT, status: "DRAFT" }, signal),
    enabled,
    staleTime: 0,
    refetchOnMount: "always",
    retry: retryTransient,
  });
  const newest = (drafts.data?.items ?? [])
    .filter((draft) => draft.variant.sku === sku && (draft.projectId ?? undefined) === projectId)
    .toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
  const record = useQuery({
    ...designDocumentQuery(newest?.id ?? ""),
    enabled: enabled && newest !== undefined,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  if (!enabled) return { status: "none" as const, draft: null };
  if (drafts.isPending && !drafts.isError) return { status: "pending" as const, draft: null };
  if (newest === undefined || drafts.isError) return { status: "none" as const, draft: null };
  if (record.isPending && !record.isError) return { status: "pending" as const, draft: null };
  return record.data && isUntouchedDocument(record.data.document)
    ? { status: "found" as const, draft: newest }
    : { status: "none" as const, draft: null };
}

/** "x/50 bản nháp" (docs 12 §4.1, B37). */
export function useDraftCount(enabled = true) {
  return useQuery({
    queryKey: designKeys.draftCount(),
    queryFn: ({ signal }) => getDraftCount(signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

/**
 * The query of one design, for `useDesign` and for a step that needs it fresh. Its project's name
 * and status come from the project's own query, read once and kept until a project-changing write
 * invalidates it (`reReadProject`, `reReadProjects`): the 5 s poll of a design in review re-reads
 * the design, never the whole project (Data M-6).
 */
export function designQuery(id: string) {
  return queryOptions({
    queryKey: designKeys.detail(id),
    queryFn: ({ signal, client }) =>
      getDesign(id, signal, (projectId) =>
        client.fetchQuery({ ...projectQuery(projectId), staleTime: Infinity }),
      ),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/** The one status that changes without the customer: the reviewer (Production Coordinator) approves or returns it. */
const awaitsReview = (design: Design | undefined) =>
  design !== undefined && isUnderReview(design.status);

/**
 * One design. While it is SALES_REVIEW or PENDING_REVIEW it is re-read every 5 s and whenever the window regains
 * focus, so the review's answer shows up without a reload; otherwise it is read like any detail.
 */
export function useDesign(id: string) {
  return useQuery({
    ...designQuery(id),
    refetchInterval: (query) => (awaitsReview(query.state.data) ? DESIGN_POLL_MS : false),
    refetchOnWindowFocus: (query) => (awaitsReview(query.state.data) ? "always" : true),
  });
}

/** The query of a design's stored document; a conflict reload fetches it fresh. */
export function designDocumentQuery(id: string) {
  return queryOptions({
    queryKey: designKeys.document(id),
    queryFn: ({ signal }) => getDesignDocument(id, signal),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/**
 * A design's document. A design always has one, so a 404 is an error, never "empty". The editor
 * owns the document while it is open and autosave writes it into this cache, so the query never
 * refetches behind its back.
 */
export function useDesignDocument(id: string, enabled: boolean) {
  return useQuery({
    ...designDocumentQuery(id),
    enabled,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useDesignAssets(id: string, enabled: boolean) {
  return useQuery({
    queryKey: designKeys.assets(id),
    queryFn: ({ signal }) => listDesignAssets(id, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

export function useDesignHistory(id: string) {
  return useQuery({
    queryKey: designKeys.history(id),
    queryFn: ({ signal }) => getDesignHistory(id, signal),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/** An approved design's snapshot: frozen at approval, so it is never stale and never read twice. */
const snapshotQuery = (id: string) =>
  queryOptions({
    queryKey: designKeys.snapshot(id),
    queryFn: ({ signal }) => getDesignSnapshot(id, signal),
    retry: retryTransient,
    staleTime: Infinity,
    gcTime: QUERY_TIMES.detail.gcTime,
  });

/**
 * The files of the latest submission (`[]` before one), or of the approved snapshot (`approved`):
 * each read under its own key, so one never answers for the other.
 */
export function useDesignFiles(id: string, enabled: boolean, approved = false) {
  const client = useQueryClient();
  return useQuery({
    queryKey: designKeys.fileList(id, approved),
    // The approved list is cut from the shared snapshot query: the studio reads `/snapshot` once.
    queryFn: approved
      ? async ({ signal }) =>
          filesOfSnapshot(id, await client.ensureQueryData(snapshotQuery(id)), signal)
      : ({ signal }) => listDesignFiles(id, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/**
 * A variant the BE does not list answers 404, and a product that cannot be customized 409
 * `PRODUCT_NOT_CUSTOMIZABLE`: both are an answer (`null`: no print configuration), not a failure.
 */
function noneWhenNotFound(error: unknown): null {
  if (
    error instanceof ApiError &&
    (error.status === 404 || error.code === "PRODUCT_NOT_CUSTOMIZABLE")
  ) {
    return null;
  }
  throw error;
}

/** The query of a variant's customization and title, which its print configuration is made from. */
export function productCustomizationQuery(variantSlug: string) {
  return queryOptions({
    queryKey: printConfigKeys.customization(variantSlug),
    queryFn: ({ signal }) => readProductCustomization(variantSlug, signal),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/** The query of a variant's print configuration: `null` when it has none (a 404, or no template listed). */
export function printConfigQuery(variantSlug: string) {
  return queryOptions({
    queryKey: printConfigKeys.detail(variantSlug),
    queryFn: ({ client }): Promise<PrintConfig | null> =>
      client
        // One attempt here: this query's own retry covers a transient failure.
        .fetchQuery({ ...productCustomizationQuery(variantSlug), retry: false })
        .then((read) => printConfigOfSku(read))
        .catch(noneWhenNotFound),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/** The query of a design's print configuration (its own template, F-23): `null` when it has none. */
export function designPrintConfigQuery(design: Pick<Design, "id" | "product" | "variant">) {
  return queryOptions({
    queryKey: printConfigKeys.design(design.id),
    queryFn: ({ signal }): Promise<PrintConfig | null> =>
      getDesignPrintConfig(design, signal).catch(noneWhenNotFound),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/** The print configuration a design is drawn on, once the design is read; `null` when it has none. */
export function useDesignPrintConfig(design: Design | undefined) {
  const query = designPrintConfigQuery(
    design ?? { id: "", product: { slug: null, title: "" }, variant: { sku: "", label: "" } },
  );
  return useQuery({ ...query, enabled: design !== undefined });
}

/**
 * The id of a variant by its storefront slug, so a "Chat tư vấn" can carry it as context (chat kind VARIANT).
 * Undefined while it loads or when it cannot be read: the link then opens the chat without a context instead of
 * failing.
 */
export function useVariantId(variantSlug: string, enabled = true) {
  return useQuery({
    queryKey: designKeys.variantId(variantSlug),
    queryFn: ({ signal }) => readVariantId(variantSlug, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  }).data;
}

/** The variant's print configuration, or `null` when it has none (catalog BR-14: no "Thiết kế"). */
export function usePrintConfig(variantSlug: string, enabled: boolean) {
  return useQuery({ ...printConfigQuery(variantSlug), enabled });
}

/** The print configurations of several variants, one query each, in the order of `slugs`. */
export function usePrintConfigs(variantSlugs: readonly string[]) {
  return useQueries({ queries: variantSlugs.map((slug) => printConfigQuery(slug)) });
}

/** A link is replaced this long before it expires, so an image never starts loading on a dead one. */
const LINK_EXPIRY_MARGIN_MS = 30_000;

/**
 * How long a short-lived link stays fresh: from the moment it was fetched until 30 s before
 * `expiresAt`. Zero when it is already that close, or when the date cannot be read.
 */
export function downloadLinkStaleTime(link: DownloadLink | undefined, fetchedAt: number) {
  const expiresAt = link ? Date.parse(link.expiresAt) : Number.NaN;
  return Number.isNaN(expiresAt) ? 0 : Math.max(expiresAt - fetchedAt - LINK_EXPIRY_MARGIN_MS, 0);
}

/**
 * The query of an image's short-lived link, cached until 30 s before `expiresAt`. Shared by
 * `useDownloadLink` and by callers that fetch links imperatively (one per image of a document).
 */
export function downloadLinkQuery(designId: string, assetId: string) {
  return queryOptions({
    queryKey: designKeys.downloadLink(designId, assetId),
    queryFn: ({ signal }) => getAssetDownloadUrl(designId, assetId, signal),
    staleTime: (query) => downloadLinkStaleTime(query.state.data, query.state.dataUpdatedAt),
    retry: retryTransient,
  });
}

/** An image's short-lived link; a list of images reads each once. No request without an id. */
export function useDownloadLink(
  designId: string,
  assetId: string | null | undefined,
  enabled: boolean,
) {
  const query = downloadLinkQuery(designId, assetId ?? "");
  const wanted = enabled && Boolean(assetId);
  return useQuery({ ...query, queryFn: wanted ? (query.queryFn ?? skipToken) : skipToken });
}
