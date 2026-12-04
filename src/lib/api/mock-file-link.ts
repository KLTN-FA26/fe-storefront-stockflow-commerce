/**
 * A mock `DownloadLink` the browser can actually save. The mock books answer signed links on a made-up host
 * (`https://files.example/…`); a cross-origin link ignores the anchor's `download` attribute, so `saveFromLink` would
 * navigate the whole tab away to a page that does not exist (UX round 3, "Phụ": "Tải hợp đồng PDF"). In a browser the
 * link becomes a same-origin object URL of a tiny PDF, which downloads in place; elsewhere (jsdom has no
 * `URL.createObjectURL`) the link stays as the book wrote it, which the tests read.
 */
import { mockQuotePdf } from "./mock-fixtures/quotes";

import type { MockResult } from "./mock-fixtures/orders";

const MOCK_FILE_HOST = "https://files.example/";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The answer with its `data.url` on the made-up host swapped for a downloadable object URL. */
export function downloadableMockLink(result: MockResult): MockResult {
  if (typeof URL.createObjectURL !== "function" || !isRecord(result.data)) return result;
  const link = result.data.data;
  if (!isRecord(link) || typeof link.url !== "string" || !link.url.startsWith(MOCK_FILE_HOST))
    return result;
  const name = decodeURIComponent(link.url.slice(link.url.lastIndexOf("/") + 1));
  const blob = new Blob([mockQuotePdf(name.replace(/[^\x20-\x7E]/g, "_"))], {
    type: "application/pdf",
  });
  return { ...result, data: { ...result.data, data: { ...link, url: URL.createObjectURL(blob) } } };
}
