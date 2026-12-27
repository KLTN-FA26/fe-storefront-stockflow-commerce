/**
 * Mock routes of Module 12, served by the store of `mock-fixtures/design-store.ts`, and the
 * reviewer simulation under `/__mock`. Responses use the ApiResponse envelope; the mock adapter
 * turns error statuses into ApiError.
 *
 * Every route is at the BE's path and in its shapes, errors and statuses (`mock-fixtures/
 * design-be-contract.ts` for designs, files and clones, `design-be-projects.ts` for projects, the
 * library and review rounds turn the store's rows into them); only `/__mock` is the mock's own. The
 * store keeps its rows in the shape the front end first defined.
 * The first matching pattern wins, so literal paths (`/designs/mine`) come before `/designs/:id`.
 */

import type { AxiosRequestConfig } from "axios";

import { artworkKindSchema } from "@/features/product-design/schemas-artwork";

import { registerMockRoute } from "./mock-adapter";
import { registerProjectRoutes, cloneAnswer } from "./mock-design-projects";
import {
  blobPart,
  bodyOf,
  formOf,
  headerOf,
  param,
  queryParams,
  respond,
} from "./mock-design-request";
import { artworkOf } from "./mock-fixtures/design-artwork";
import { MOCK_TEXT_TEMPLATES } from "./mock-fixtures/design-text-templates";
import { MOCK_SAMPLES, sampleDrawingOf } from "./mock-fixtures/library-samples";
import {
  beDecision,
  beDraft,
  beHistoryPage,
  beSnapshot,
  productOfId,
  viaBe,
} from "./mock-fixtures/design-be-contract";
import { printConfigFor } from "./mock-fixtures/design-print-configs";
import {
  asRecord,
  fail,
  fileRejected,
  invalid,
  ok,
  type DesignDto,
  type DesignEventDto,
  type MockResult,
} from "./mock-fixtures/design-rows";
import { openDesignStorage } from "./mock-fixtures/design-storage";
import { createDesignMockStore, type DesignMockStore } from "./mock-fixtures/design-store";

/**
 * 503: the design mock never started (logged once by `setUpDesignMock`), or is still starting
 * after `START_TIMEOUT_MS` (logged by `started`).
 */
const unavailable = () =>
  fail(503, "DESIGN_MOCK_UNAVAILABLE", "The design mock did not start; see the browser console");

/** How long a design request waits for the store to start, e.g. an IndexedDB open that hangs. */
const START_TIMEOUT_MS = 10_000;

/** The store once it started; null when it failed to, or did not within `START_TIMEOUT_MS`. */
async function started(ready: Promise<DesignMockStore>): Promise<DesignMockStore | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      console.warn(
        `[mock-design] The design mock has not started after ${START_TIMEOUT_MS / 1000} s; this request answers 503.`,
      );
      resolve(null);
    }, START_TIMEOUT_MS);
  });
  try {
    return await Promise.race([ready.catch(() => null), late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Registers the design routes over `store`. A pending store is waited for by each design request
 * only, so the rest of the mock never waits on it; a store that failed to start, or has not after
 * 10 s, answers 503.
 */
export function registerDesignMockRoutes(store: DesignMockStore | Promise<DesignMockStore>): void {
  const ready = Promise.resolve(store);
  ready.catch(() => undefined); // answered per request below, logged by `setUpDesignMock`

  const route = (
    method: string,
    pattern: string,
    run: (store: DesignMockStore, config: AxiosRequestConfig) => Promise<MockResult>,
  ) =>
    registerMockRoute(method, pattern, async (config) => {
      const store = await started(ready);
      return respond(store ? await run(store, config) : unavailable());
    });
  const id = (config: AxiosRequestConfig) => param(config, "id");

  /* ── Designs and their lifecycle, in the BE's contract (SF1) ── */

  // The store's design (`DesignDto`) as the BE's `DesignDraftResponse`.
  const draft = (data: unknown) => {
    const design = data as DesignDto;
    return beDraft(design, printConfigFor(design.product.slug, design.variant.sku)?.template.code);
  };
  const drafts = (page: unknown) => {
    const body = asRecord(page);
    return { ...body, items: (Array.isArray(body.items) ? body.items : []).map(draft) };
  };
  const nothing = () => null;

  route("GET", "/designs", (s, config) => {
    const query = queryParams(config);
    const status = typeof query.status === "string" ? query.status.trim().toUpperCase() : "";
    // The BE lists a design that is not archived: that status, or an unknown one, is a 400.
    if (status === "ARCHIVED") {
      return Promise.resolve(
        fail(
          400,
          "UNSUPPORTED_PARAMETER",
          "status must be one of [DRAFT, PENDING_REVIEW, APPROVED]",
        ),
      );
    }
    return s.list({ ...query, ...(status ? { status } : {}) }).then((r) => viaBe(r, drafts));
  });
  route("POST", "/designs/mine", async (s, config) => {
    const body = asRecord(bodyOf(config));
    for (const field of ["productId", "sku", "templateCode"] as const) {
      const value = body[field];
      if (typeof value !== "string" || !value.trim()) {
        return viaBe(invalid(field, `${field} must not be blank`), nothing);
      }
    }
    const product = productOfId(body.productId);
    if (!product) return fail(404, "NOT_FOUND", "Product not found");
    const sku = String(body.sku).trim();
    const found = asRecord(asRecord((await s.printConfig(product.slug, sku)).data).data);
    if (asRecord(found.template).code !== body.templateCode) {
      return fail(404, "PRINT_CONFIG_NOT_FOUND", "Customization template not found");
    }
    const { projectId, printMethodCode, printLayout } = body;
    // FE-02 §A2: both or neither.
    if ((printMethodCode === undefined) !== (printLayout === undefined)) {
      return viaBe(
        invalid("printMethodCode", "printMethodCode and printLayout go together"),
        nothing,
      );
    }
    const printChoice =
      printMethodCode === undefined
        ? undefined
        : { methodCode: printMethodCode, layout: printLayout };
    return viaBe(
      await s.create({ productSlug: product.slug, sku, name: body.name, projectId, printChoice }),
      draft,
      {
        status: 201,
      },
    );
  });
  // BE-18: the codes of the BE's `PrintFont`, in its order: the same fourteen the studio ships.
  route("GET", "/design-fonts", async () =>
    ok(
      [
        ["be-vietnam-pro", "Be Vietnam Pro"],
        ["montserrat", "Montserrat"],
        ["roboto-slab", "Roboto Slab"],
        ["playfair-display", "Playfair Display"],
        ["oswald", "Oswald"],
        ["dancing-script", "Dancing Script"],
        ["lobster", "Lobster"],
        ["pacifico", "Pacifico"],
        ["amatic-sc", "Amatic SC"],
        ["yeseva-one", "Yeseva One"],
        ["mali", "Mali"],
        ["great-vibes", "Great Vibes"],
        ["alfa-slab-one", "Alfa Slab One"],
        ["bungee", "Bungee"],
      ].map(([code, label]) => ({ code, label })),
    ),
  );
  route("GET", "/design-library-items/studio", async (_, config) => {
    const kind = artworkKindSchema.safeParse(queryParams(config).kind);
    return kind.success
      ? ok(artworkOf(kind.data))
      : invalid("kind", "kind must be one of [BACKGROUND, ELEMENT]");
  });
  route("GET", "/design-library-texts/studio", async () => ok(MOCK_TEXT_TEMPLATES));
  route("GET", "/design-library-samples/studio", async () => ok(MOCK_SAMPLES));
  route("GET", "/design-library-samples/studio/drawings/:key", async (_, config) => {
    const drawing = await sampleDrawingOf(param(config, "key"));
    return drawing ? ok(drawing) : fail(404, "NOT_FOUND", "No sample has this drawing");
  });
  route("GET", "/designs/:id", async (s, config) => viaBe(await s.get(id(config)), draft));
  route("POST", "/designs/:id/withdrawal", async (s, config) =>
    viaBe(await s.withdraw(id(config), bodyOf(config)), draft),
  );
  route("PUT", "/designs/:id/name", async (s, config) =>
    viaBe(await s.rename(id(config), bodyOf(config)), draft),
  );
  route("POST", "/designs/:id/archive", async (s, config) =>
    viaBe(await s.remove(id(config), bodyOf(config)), draft),
  );
  route("GET", "/designs/:id/history", async (s, config) => {
    const result = await s.history(id(config));
    return asRecord(result.data).success === true
      ? beHistoryPage(asRecord(result.data).data as DesignEventDto[], queryParams(config))
      : result;
  });
  route("GET", "/designs/:id/snapshot", async (s, config) => {
    const result = await s.snapshot(id(config));
    return asRecord(result.data).success === true
      ? beSnapshot(asRecord(result.data).data as DesignDto)
      : result;
  });
  // The layout: the BE's own shape (a stored layout keeps its own nulls: only the envelope's go).
  const record = (data: unknown) => data;
  route("GET", "/designs/:id/document", async (s, config) =>
    viaBe(await s.getDocument(id(config)), record, { shallow: true }),
  );
  // FE-02 §A5. ASSUMPTION (mock only): the mock has no server-side checks of its own; the browser's preflight is the
  // one that runs, so the stored document of a draft passes, with no colour count.
  route("POST", "/designs/:id/preflight", async (s, config) => {
    const found = await s.get(id(config));
    if (asRecord(found.data).success !== true) return found;
    return ok({ passed: true, reviewFlags: 0, issues: [] });
  });
  route("POST", "/designs/:id/print-choice", async (s, config) =>
    viaBe(await s.setPrintChoice(id(config), bodyOf(config)), record, { shallow: true }),
  );
  route("PUT", "/designs/:id/document", async (s, config) =>
    viaBe(await s.putDocument(id(config), bodyOf(config)), record, {
      shallow: true,
      // The BE's word for a layout over 1,000,000 bytes.
      codes: { PAYLOAD_TOO_LARGE: { status: 413, code: "REQUEST_BODY_TOO_LARGE", bare: true } },
    }),
  );
  route("GET", "/designs/:id/template", async (s, config) =>
    viaBe(await s.designTemplate(id(config)), record),
  );

  /* ── Projects, their library and review rounds (`mock-design-projects.ts`) ── */

  registerProjectRoutes(route);

  /* ── Images ── */

  // No `/designs/{id}/quote-requests`: only a project asks a quote (BE PR #560), so the adapter
  // answers 404 as the BE does now (`mock-design-projects.ts` has the project's).

  // The BE's contract (rows 12-15): refusals of a file are 415 / 413 with a message only.
  const asset = (data: unknown) => data;
  route("GET", "/designs/:id/assets", async (s, config) =>
    viaBe(await s.listAssets(id(config)), asset),
  );
  route("POST", "/designs/:id/assets", async (s, config) => {
    const file = blobPart(formOf(config), "file");
    if (!file) return viaBe(fileRejected("The file part is required"), asset);
    const key = headerOf(config, "Idempotency-Key");
    return viaBe(await s.uploadAsset(id(config), file, undefined, key), asset, { status: 201 });
  });
  // FE-02 §A7 (SF-9). ASSUMPTION (mock only): source files live in this tab's memory, not in the store; the format is
  // read off the extension alone (the BE reads the first bytes too).
  const sourceFiles = new Map<string, Array<Record<string, unknown>>>();
  route("GET", "/designs/:id/source-files", async (s, config) => {
    const found = await s.get(id(config));
    if (asRecord(found.data).success !== true) return found;
    return ok(sourceFiles.get(id(config)) ?? []);
  });
  route("POST", "/designs/:id/source-files", async (s, config) => {
    const designId = id(config);
    const found = await s.get(designId);
    if (asRecord(found.data).success !== true) return found;
    const file = blobPart(formOf(config), "file");
    if (!file) return viaBe(fileRejected("The file part is required"), asset);
    const name = file instanceof File ? file.name : "source";
    const format = name.split(".").pop()?.toLowerCase() ?? "";
    if (!["ai", "pdf", "eps", "svg", "cdr"].includes(format)) {
      return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Not a supported source file");
    }
    const list = sourceFiles.get(designId) ?? [];
    if (list.length >= 20)
      return fail(409, "DESIGN_SOURCE_FILE_LIMIT_REACHED", "20 source files already");
    const row = {
      sourceFileId: crypto.randomUUID(),
      designId,
      format: format.toUpperCase(),
      originalName: name,
      contentType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      checksum: "0".repeat(64),
      storedAt: new Date().toISOString(),
    };
    sourceFiles.set(designId, [row, ...list]);
    return ok(row, 201);
  });
  route("GET", "/designs/:id/source-files/:sourceFileId/download-url", async (s, config) => {
    const found = await s.get(id(config));
    if (asRecord(found.data).success !== true) return found;
    const fileId = param(config, "sourceFileId");
    return ok({
      url: `blob:mock/source/${fileId}`,
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
    });
  });
  route("POST", "/designs/:id/assets/library", async (s, config) => {
    const { assetId } = asRecord(bodyOf(config));
    if (typeof assetId !== "string" || !assetId.trim()) {
      return viaBe(invalid("assetId", "assetId must not be blank"), nothing);
    }
    // The library item's id is the file's `assetId` of the BE.
    const placed = await s.placeFromLibrary(id(config), { libraryItemId: assetId });
    return viaBe(placed, asset, { status: 201 });
  });
  route("GET", "/designs/:id/assets/:assetId/download-url", async (s, config) =>
    viaBe(await s.assetLink(id(config), param(config, "assetId")), asset),
  );
  // The mock does not measure pixels: it answers as the BE does for an image it could not tell (404 for none).
  route("GET", "/designs/:id/assets/:assetId/analysis", async (s, config) =>
    viaBe(await s.assetLink(id(config), param(config, "assetId")), () => ({
      format: "OTHER",
      outcome: "UNSURE",
      reason: "UNREADABLE",
      colourCount: 0,
      dominantColours: [],
      tone: "UNSURE",
      nearWhite: false,
      whiteBackground: false,
    })),
  );

  /* ── Submitting and after ── */

  // The BE's flow of one design (F-19): its files one by one, then the request for review.
  const artifact = (data: unknown) => data;
  route("POST", "/designs/:id/artifacts", async (s, config) => {
    const query = queryParams(config);
    const uploaded = await s.uploadArtifact(id(config), {
      role: query.role,
      file: blobPart(formOf(config), "file"),
      documentChecksum: query.documentChecksum,
      key: headerOf(config, "Idempotency-Key"),
    });
    return viaBe(uploaded, artifact, { status: 201 });
  });
  route("GET", "/designs/:id/artifacts", async (s, config) =>
    viaBe(await s.listArtifacts(id(config)), artifact),
  );
  route("GET", "/designs/:id/artifacts/:artifactId/download-url", async (s, config) =>
    viaBe(await s.artifactLink(id(config), param(config, "artifactId")), artifact),
  );
  // The studio's own refusal on the record (row 18): findings are `{rule, surfaceCode?, elementId?}`.
  route("POST", "/designs/:id/preflight-failures", async (s, config) => {
    const { version, issues } = asRecord(bodyOf(config));
    const reported = Array.isArray(issues) ? issues.map(asRecord) : [];
    if (
      reported.length < 1 ||
      reported.length > 50 ||
      reported.some((i) => typeof i.rule !== "string" || !i.rule.trim() || i.rule.length > 64)
    ) {
      return viaBe(invalid("issues", "1 to 50 findings, each with a rule"), nothing);
    }
    // The BE keeps the rule and where it is, and ignores any message.
    const kept = reported.map((i) => ({
      ruleId: i.rule,
      level: "fail",
      message: String(i.rule),
      surfaceCode: i.surfaceCode,
      elementId: i.elementId,
    }));
    const recorded = await s.recordPreflightFailure(id(config), { version, issues: kept });
    return viaBe(recorded, (event) => beDecision(event as DesignEventDto), { status: 201 });
  });
  route("POST", "/designs/:id/revisions", async (s, config) =>
    viaBe(await s.revise(id(config)), draft, {
      status: 200,
      // A revision of a design that is not approved is a plain conflict in the BE.
      codes: { INVALID_STATE: { status: 409, code: "CONFLICT" } },
    }),
  );
  // 201 `{design, notInProject?}`, the Idempotency-Key required (row 9).
  route("POST", "/designs/:id/clones", async (s, config) =>
    cloneAnswer(await s.clone(id(config), bodyOf(config), headerOf(config, "Idempotency-Key"))),
  );

  /* ── Catalogue ── */

  // The storefront by variant (kltn-docs 13 chốt lại 2026-12-02).
  route("GET", "/catalog/variants/:slug/customization", (s, config) =>
    s.customization(decodeURIComponent(param(config, "slug"))),
  );
  route("GET", "/catalog/designable-products", (s, config) => s.designable(queryParams(config)));

  /* ── Reviewer simulation (mock only, spec §4.3) ── */

  route("POST", "/__mock/designs/:id/approve", (s, config) => s.simulateApprove(id(config)));
  route("POST", "/__mock/designs/:id/return", (s, config) =>
    s.simulateReturn(id(config), bodyOf(config)),
  );
  route("POST", "/__mock/designs/:id/fail-next-approval", (s, config) =>
    s.simulateFailNextApproval(id(config), bodyOf(config)),
  );
  route("GET", "/__mock/design-rounds", (s) => s.simulateRounds());
  route("POST", "/__mock/design-rounds/:id/approve-all", (s, config) =>
    s.simulateApproveRound(id(config)),
  );
  route("POST", "/__mock/reset", (s) => s.reset());
  // Whether the mock data survives a reload: the panel says so when it does not.
  route("GET", "/__mock/storage", async (s) => ok({ persistent: s.persistent }));
}

/**
 * Registers the design routes now and opens the design mock's storage (IndexedDB, memory when the
 * browser refuses it) behind them: the one set-up path for the full mock and the design-only one.
 * Nothing waits for it but design requests; if it fails, they answer 503 and the console says why.
 */
export function setUpDesignMock(): Promise<DesignMockStore> {
  // The app's mock seeds the demo's project the quotes name (UX round 3, K16).
  const store = openDesignStorage().then((storage) =>
    createDesignMockStore({ storage, seedProjects: true }),
  );
  registerDesignMockRoutes(store);
  store.catch((error: unknown) => {
    console.error(
      "[mock-design] The design mock did not start; design requests answer 503.",
      error,
    );
  });
  return store;
}
