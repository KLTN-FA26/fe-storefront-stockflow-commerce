/**
 * The rows the design mock's seed writes (`design-seed.ts`, `design-seed-projects.ts`): a design with its document and
 * history, and the files of a submission. Dates are told back from `now`.
 */

import type { DesignDocument } from "@/features/product-design/engine/document/schema";
import { documentChecksum, sha256Hex } from "@/features/product-design/engine/export/checksum";

import { MOCK_PRINT_CONFIGS } from "./design-print-configs";
import {
  approvalNote,
  bundleChecksum,
  fileKey,
  type BundleRole,
  type DesignRow,
  type DocumentRow,
  type EventRow,
  type FileRow,
} from "./design-rows";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

type SeededDesign = Pick<
  DesignRow,
  "id" | "name" | "status" | "version" | "createdAt" | "updatedAt"
> &
  Partial<
    Pick<
      DesignRow,
      | "projectId"
      | "lastReturn"
      | "submittedAt"
      | "approvedAt"
      | "approval"
      | "print"
      | "unitsPerCarton"
    >
  > & {
    sku: string;
    /** In place of the catalogue's title of its product. */
    productTitle?: string;
  };

const bytesOf = (text: string) => new TextEncoder().encode(text);

export function createSeed(now: Date) {
  const designs: DesignRow[] = [];
  const documents: Record<string, DocumentRow> = {};
  const history: EventRow[] = [];
  const files: FileRow[] = [];
  const blobs: Array<[string, Blob]> = [];

  return {
    designs,
    documents,
    history,
    files,
    blobs,
    ago: (ms: number) => new Date(now.getTime() - ms).toISOString(),

    async design(
      { sku, productTitle, ...fields }: SeededDesign,
      document: DesignDocument,
      events: Array<Omit<EventRow, "designId">>,
    ) {
      const { product } = MOCK_PRINT_CONFIGS[sku]!;
      designs.push({
        seq: designs.length + 1,
        product: { slug: product.slug, title: productTitle ?? product.title },
        variant: { sku, label: sku },
        projectId: null,
        sourceSnapshotId: null,
        lastReturn: null,
        submittedAt: null,
        approvedAt: null,
        approval: null,
        ...fields,
      });
      documents[fields.id] = {
        designId: fields.id,
        document,
        checksum: await documentChecksum(document),
        updatedAt: fields.updatedAt,
      };
      history.push(...events.map((event) => ({ designId: fields.id, ...event })));
    },

    /**
     * The files of a submission: `preview` is a picture under `public/`, shown by its address, so its size and checksum
     * stand for nothing; the print file and the technical spec are placeholder blobs, not renderable PDFs.
     */
    async submitted(designId: string, storedAt: string, preview: string): Promise<FileRow[]> {
      const stored: FileRow[] = [
        {
          designId,
          role: "CUSTOMER_PREVIEW",
          name: "preview.webp",
          contentType: "image/webp",
          sizeBytes: 60_000,
          sha256: await sha256Hex(bytesOf(`${designId}:${preview}`)),
          storedAt,
          url: preview,
        },
      ];
      const placeholders: Array<[BundleRole, string]> = [
        ["PRINT_READY", "print-ready.pdf"],
        ["TECHNICAL_SPEC", "technical-spec.pdf"],
      ];
      for (const [role, name] of placeholders) {
        const bytes = bytesOf(`%PDF-1.4\n% design mock seed placeholder: ${role}\n%%EOF\n`);
        stored.push({
          designId,
          role,
          name,
          contentType: "application/pdf",
          sizeBytes: bytes.length,
          sha256: await sha256Hex(bytes),
          storedAt,
        });
        blobs.push([fileKey(designId, role), new Blob([bytes], { type: "application/pdf" })]);
      }
      files.push(...stored);
      return stored;
    },

    /** The approval of a submitted design, and the note its history carries. */
    async approval(
      snapshotId: string,
      skuCode: string,
      submitted: readonly FileRow[],
      document: DesignDocument,
    ) {
      const approval = {
        snapshotId,
        skuCode,
        bundleChecksum: await bundleChecksum(submitted, await documentChecksum(document)),
      };
      return { approval, note: approvalNote(approval) };
    },
  };
}

export type Seed = ReturnType<typeof createSeed>;
