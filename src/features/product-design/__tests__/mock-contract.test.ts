import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { artworkOf } from "@/lib/api/mock-fixtures/design-artwork";
import { MOCK_PRINT_CONFIGS } from "@/lib/api/mock-fixtures/design-print-configs";
import type { MockResult } from "@/lib/api/mock-fixtures/design-rows";
import { MOCK_DESIGN_IDS } from "@/lib/api/mock-fixtures/design-seed";
import { createMemoryStorage } from "@/lib/api/mock-fixtures/design-storage";
import { createDesignMockStore, type DesignMockStore } from "@/lib/api/mock-fixtures/design-store";

import { designArtifactDtoSchema } from "../design-dtos";
import { pngBytes } from "../engine/__tests__/fixtures";
import { sha256Hex } from "../engine/export/checksum";
import {
  designAssetDtoSchema,
  designDocumentRecordDtoSchema,
  designSchema,
  designEventSchema,
  designPageSchema,
  downloadLinkDtoSchema,
  draftCountSchema,
  preflightIssueSchema,
  printConfigSchema,
} from "../schemas";
import { artworkListDtoSchema } from "../schemas-artwork";

// The mock must answer what the feature's schemas parse: a contract drift between the design mock
// (src/lib/api/mock-fixtures/design-*) and schemas.ts fails here, not in a screen. The store's own
// rules are tested next to it; this file only parses what it answers.

const { returned, pending, approved } = MOCK_DESIGN_IDS;
const uuid = (n: number) => `5e5e0000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;

let store: DesignMockStore;
beforeEach(async () => {
  let n = 0;
  store = await createDesignMockStore({
    storage: createMemoryStorage(),
    newId: () => uuid(0x1000 + n++),
    readImageSize: async () => ({ widthPx: 1200, heightPx: 800 }),
    toUrl: (key) => `blob:mock/${key}`,
  });
});

/** The body of a 2xx answer, unwrapped from its envelope. */
function body(result: MockResult): unknown {
  expect(result.status, JSON.stringify(result.data)).toBeLessThan(300);
  return (result.data as { data: unknown }).data;
}
const parse = <S extends z.ZodType>(schema: S, result: MockResult): z.infer<S> =>
  schema.parse(body(result));

describe("the design library", () => {
  it.each(["BACKGROUND", "ELEMENT"] as const)("every %s of the mock reads", (kind) => {
    const sent = artworkOf(kind);
    const { groups, items } = artworkListDtoSchema.parse(sent);
    expect(items).toHaveLength(sent.items.length);
    expect(items.map((item) => item.colours.length).sort()).toEqual([1, 2, 3, 4]);
    for (const { groupId } of items) expect(groups.map((g) => g.id)).toContain(groupId);
    expect(new Set(items.map((item) => item.key)).size).toBe(items.length);
  });
});

describe("reads", () => {
  it("every listed design, its history, document, images and files parse", async () => {
    const page = parse(designPageSchema, await store.list({ page: 0, size: 200 }));
    expect(page.items.map((d) => d.status).sort()).toEqual([
      "APPROVED",
      "DRAFT",
      "DRAFT",
      "PENDING_REVIEW",
    ]);
    for (const { id } of page.items) {
      expect(parse(designSchema, await store.get(id)).id).toBe(id);
      parse(z.array(designEventSchema), await store.history(id));
      parse(designDocumentRecordDtoSchema, await store.getDocument(id));
      parse(z.array(designAssetDtoSchema), await store.listAssets(id));
      parse(z.array(designArtifactDtoSchema), await store.listArtifacts(id));
    }
    expect(parse(draftCountSchema, await store.draftCount())).toEqual({ drafts: 2, limit: 50 });
  });

  it("the approved design's image link parses", async () => {
    const [logo] = parse(z.array(designAssetDtoSchema), await store.listAssets(approved));
    expect(logo?.assetId).toBe(MOCK_DESIGN_IDS.logoAsset);
    parse(downloadLinkDtoSchema, await store.assetLink(approved, logo!.assetId));
  });

  it.each(Object.values(MOCK_PRINT_CONFIGS).map((c) => [c.sku, c.product.slug] as const))(
    "the print configuration of %s parses",
    async (sku, slug) => {
      expect(parse(printConfigSchema, await store.printConfig(slug, sku)).sku).toBe(sku);
    },
  );

  it("only the 12 oz white cup is served with a .glb, mapped to a print area it has", async () => {
    const withModels: string[] = [];
    for (const { sku, product } of Object.values(MOCK_PRINT_CONFIGS)) {
      const config = parse(printConfigSchema, await store.printConfig(product.slug, sku));
      if (!config.model3d) continue;
      withModels.push(sku);
      const areas = config.template.printAreas.map((area) => area.code);
      for (const { printAreaCode } of config.model3d.surfaces) {
        expect(areas).toContain(printAreaCode);
      }
    }
    expect(withModels).toEqual(["CUP-PAPER-12OZ-WHT"]);
    const cup = parse(
      printConfigSchema,
      await store.printConfig("ly-giay-2-lop-12oz", "CUP-PAPER-12OZ-WHT"),
    );
    expect(cup.model3d).toEqual({
      url: "/models/sample-cup-12oz.glb",
      surfaces: [{ printAreaCode: "BODY", meshName: "print:BODY" }],
    });
  });

  it("the default print configuration of a product the mock does not know parses", async () => {
    parse(printConfigSchema, await store.printConfig("tui-giay-la", "TUI-1"));
    parse(printConfigSchema, await store.printConfig("ly-nhua-la", "LY-1"));
  });
});

describe("writes", () => {
  it("create, rename, save, upload, revision and delete answer what the schemas parse", async () => {
    const created = parse(
      designSchema,
      await store.create({ productSlug: "tui-giay-kraft", sku: "BAG-KRAFT-M", name: "Túi" }),
    );
    const renamed = parse(
      designSchema,
      await store.rename(created.id, { name: "Túi mới", version: created.version }),
    );
    const record = parse(designDocumentRecordDtoSchema, await store.getDocument(created.id));
    parse(
      designDocumentRecordDtoSchema,
      await store.putDocument(created.id, { version: renamed.version, document: record.document }),
    );
    const png = new Blob([pngBytes(1200, 800)], { type: "image/png" });
    parse(designAssetDtoSchema, await store.uploadAsset(created.id, png, "logo.png", "k-1"));
    parse(designSchema, await store.revise(approved));
    const current = parse(designSchema, await store.get(created.id));
    const removed = parse(
      designSchema,
      await store.remove(created.id, { version: current.version }),
    );
    expect(removed.status).toBe("ARCHIVED");
  });

  it("a submission, a simulated return and approval, and a refused preflight parse", async () => {
    const issues = [{ ruleId: "EMPTY_DESIGN", level: "fail", message: "Thiết kế trống." }];
    const before = parse(designSchema, await store.get(returned));
    parse(
      designEventSchema,
      await store.recordPreflightFailure(returned, { version: before.version, issues }),
    );

    const refused = await store.submit(returned, {
      version: before.version,
      preflight: { result: "Fail", issues },
      checksums: {},
      files: {},
    });
    expect(refused.status).toBe(422);
    const details = (refused.data as { details?: { issues?: unknown } }).details;
    expect(z.array(preflightIssueSchema).parse(details?.issues)).toEqual(issues);

    const files = {
      CUSTOMER_PREVIEW: new Blob([pngBytes(1600, 900)], { type: "image/png" }),
      PRINT_READY: new Blob(["%PDF print"], { type: "application/pdf" }),
      TECHNICAL_SPEC: new Blob(["%PDF spec"], { type: "application/pdf" }),
    };
    const checksums = Object.fromEntries(
      await Promise.all(
        Object.entries(files).map(async ([role, file]) => [
          role,
          await sha256Hex(new Uint8Array(await file.arrayBuffer())),
        ]),
      ),
    );
    const submitted = parse(
      designSchema,
      await store.submit(returned, {
        version: before.version,
        preflight: { result: "Pass", issues: [] },
        checksums,
        files,
      }),
    );
    expect(submitted.status).toBe("PENDING_REVIEW");
    parse(z.array(designArtifactDtoSchema), await store.listArtifacts(returned));

    const back = parse(designSchema, await store.simulateReturn(returned, { reason: "Mờ" }));
    expect(back.lastReturn?.reason).toBe("Mờ");
    const approvedNow = parse(designSchema, await store.simulateApprove(pending));
    expect(approvedNow.approvedAt).not.toBeNull();
    // The store still keeps the approval (the BE's snapshot is served from it); the screens' design does not.
    expect((body(await store.get(pending)) as { approval: unknown }).approval).not.toBeNull();
    parse(z.array(designEventSchema), await store.history(pending));
  });
});
