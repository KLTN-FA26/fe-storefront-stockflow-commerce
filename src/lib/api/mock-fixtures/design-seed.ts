/**
 * The designs the mock starts with (and starts again with after `__mock/reset`): one per status of
 * the docs' lifecycle, for the one mock customer the mock serves — a DRAFT kraft bag, a DRAFT cup
 * returned with a reason, a cup PENDING_REVIEW, an APPROVED cup with a logo (snapshot, SKU code),
 * and an ARCHIVED cup that is never listed. Ids are fixed so tests and links can name them. None of
 * them is in a project: the approved cup shows the way to a quote through one ("Xin báo giá", UX
 * round 3 K3). With `projects` (the app's mock, not the tests' stores) the demo's projects and their
 * own designs are seeded too (`design-seed-projects.ts`).
 */

import type { DesignDocument } from "@/features/product-design/engine/document/schema";

import { customerSkuCode } from "./design-rows";
import { bagDocument, blankSurface, cupDocument, seedText } from "./design-seed-documents";
import { seedProjects } from "./design-seed-projects";
import { createSeed, DAY, HOUR } from "./design-seed-rows";

import type { AssetRow, DesignMockState } from "./design-rows";

export { MOCK_PROJECT_IDS } from "./design-seed-projects";

export const MOCK_DESIGN_IDS = {
  draft: "7d51f000-0000-4000-8000-000000000001",
  returned: "7d51f000-0000-4000-8000-000000000002",
  pending: "7d51f000-0000-4000-8000-000000000003",
  approved: "7d51f000-0000-4000-8000-000000000004",
  archived: "7d51f000-0000-4000-8000-000000000005",
  /** The approved cup's snapshot. */
  approvedSnapshot: "7d51f000-0000-4000-8000-0000000000c1",
  /** The logo image on the approved cup's document. */
  logoAsset: "7d51f000-0000-4000-8000-0000000000e1",
} as const;

/** `public/logo.png`. */
const LOGO = {
  url: "/logo.png",
  sizeBytes: 48_733,
  sha256: "eb07bce8217af8e8867caccd328af5a7dc38fb3961a750d28c1733e614d9de55",
  widthPx: 480,
  heightPx: 480,
};

const draftBag = (): DesignDocument =>
  bagDocument("BAG-KRAFT-M", {
    background: {
      kind: "pattern",
      patternId: "dots",
      colors: ["#C9A27B", "#B58B63"],
      scale: 1,
      rotationDeg: 0,
    },
    elements: [seedText("el-bag-1", "Tiệm Bánh Hoa", { u: 130, v: 140 })],
  });

const approvedCup = (): DesignDocument =>
  cupDocument("CUP-PAPER-12OZ-WHT", {
    background: { kind: "color", color: "#F5EFE6" },
    elements: [
      seedText("el-cup-1", "Nhà Mình", { u: 150, v: 60 }),
      {
        id: "el-cup-2",
        type: "image",
        name: "Logo",
        hidden: false,
        locked: false,
        opacity: 1,
        placement: { u: 80, v: 60, rotationDeg: 0, scale: 1 },
        assetId: MOCK_DESIGN_IDS.logoAsset,
        naturalWidthPx: LOGO.widthPx,
        naturalHeightPx: LOGO.heightPx,
        widthMm: 30,
        heightMm: 30,
        flipX: false,
        flipY: false,
      },
    ],
  });

export async function seedDesignState(
  now: Date,
  { projects: withProjects = false }: { projects?: boolean } = {},
): Promise<{ state: DesignMockState; blobs: Array<[string, Blob]> }> {
  const seed = createSeed(now);
  const { ago } = seed;

  await seed.design(
    {
      id: MOCK_DESIGN_IDS.draft,
      sku: "BAG-KRAFT-M",
      name: "Túi kraft tiệm bánh Hoa",
      status: "DRAFT",
      version: 2,
      createdAt: ago(DAY),
      updatedAt: ago(HOUR),
    },
    draftBag(),
    [{ type: "CREATED", at: ago(DAY), version: 0, note: null }],
  );

  const reason = "Chữ quá sát mép trên của thân ly, vui lòng dời xuống một chút.";
  await seed.design(
    {
      id: MOCK_DESIGN_IDS.returned,
      sku: "CUP-PAPER-8OZ-WHT",
      name: "Ly cà phê Sáng 8oz",
      status: "DRAFT",
      version: 5,
      createdAt: ago(3 * DAY),
      updatedAt: ago(DAY),
      submittedAt: ago(2 * DAY),
      lastReturn: { reason, returnedAt: ago(DAY) },
    },
    cupDocument("CUP-PAPER-8OZ-WHT", {
      background: { kind: "none" },
      elements: [seedText("el-sang-1", "Cà phê Sáng", { u: 125, v: 50 })],
    }),
    [
      { type: "CREATED", at: ago(3 * DAY), version: 0, note: null },
      { type: "SUBMITTED_FOR_REVIEW", at: ago(2 * DAY), version: 4, note: null },
      { type: "RETURNED", at: ago(DAY), version: 5, note: reason },
    ],
  );
  await seed.submitted(MOCK_DESIGN_IDS.returned, ago(2 * DAY), "/print/cup-front-thuong.webp");

  await seed.design(
    {
      id: MOCK_DESIGN_IDS.pending,
      sku: "CUP-PET-500ML",
      name: "Ly trà sữa Mây 500ml",
      status: "PENDING_REVIEW",
      version: 3,
      createdAt: ago(2 * DAY),
      updatedAt: ago(3 * HOUR),
      submittedAt: ago(3 * HOUR),
    },
    cupDocument("CUP-PET-500ML", {
      background: { kind: "none" },
      elements: [seedText("el-may-1", "Trà sữa Mây", { u: 142, v: 74 })],
    }),
    [
      { type: "CREATED", at: ago(2 * DAY), version: 0, note: null },
      { type: "SUBMITTED_FOR_REVIEW", at: ago(3 * HOUR), version: 3, note: null },
    ],
  );
  await seed.submitted(MOCK_DESIGN_IDS.pending, ago(3 * HOUR), "/print/design-cup-pet.webp");

  const document = approvedCup();
  const { approval, note } = await seed.approval(
    MOCK_DESIGN_IDS.approvedSnapshot,
    customerSkuCode("CUP-PAPER-12OZ-WHT", 1),
    await seed.submitted(
      MOCK_DESIGN_IDS.approved,
      ago(4 * DAY),
      "/print/design-cup-paper-white.webp",
    ),
    document,
  );
  await seed.design(
    {
      id: MOCK_DESIGN_IDS.approved,
      sku: "CUP-PAPER-12OZ-WHT",
      name: "Ly cà phê Nhà Mình 12oz",
      status: "APPROVED",
      version: 5,
      createdAt: ago(5 * DAY),
      updatedAt: ago(3 * DAY),
      submittedAt: ago(4 * DAY),
      approvedAt: ago(3 * DAY),
      approval,
    },
    document,
    [
      { type: "CREATED", at: ago(5 * DAY), version: 0, note: null },
      { type: "SUBMITTED_FOR_REVIEW", at: ago(4 * DAY), version: 4, note: null },
      { type: "APPROVED", at: ago(3 * DAY), version: 5, note },
    ],
  );
  const logo: AssetRow = {
    designId: MOCK_DESIGN_IDS.approved,
    assetId: MOCK_DESIGN_IDS.logoAsset,
    originalName: "logo.png",
    contentType: "image/png",
    widthPx: LOGO.widthPx,
    heightPx: LOGO.heightPx,
    sizeBytes: LOGO.sizeBytes,
    checksum: LOGO.sha256,
    storedAt: ago(5 * DAY),
    uploadKey: null,
    url: LOGO.url,
  };

  await seed.design(
    {
      id: MOCK_DESIGN_IDS.archived,
      sku: "CUP-PAPER-8OZ-WHT",
      name: "Bản nháp cũ",
      status: "ARCHIVED",
      version: 1,
      createdAt: ago(6 * DAY),
      updatedAt: ago(5 * DAY),
    },
    cupDocument("CUP-PAPER-8OZ-WHT", blankSurface()),
    [
      { type: "CREATED", at: ago(6 * DAY), version: 0, note: null },
      { type: "ARCHIVED", at: ago(5 * DAY), version: 1, note: null },
    ],
  );

  const grouped = withProjects
    ? await seedProjects(seed)
    : { projects: [], projectEvents: [], projectQuoteRequests: [] };
  return {
    state: {
      designs: seed.designs,
      documents: seed.documents,
      assets: [logo],
      history: seed.history,
      files: seed.files,
      artifactUploads: [],
      ...grouped,
      library: [],
      reviewRounds: [],
      submissionUploads: [],
      failNextApproval: [],
      seq: { design: seed.designs.length, project: grouped.projects.length },
    },
    blobs: seed.blobs,
  };
}
