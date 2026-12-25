/**
 * HTTP client for uploads straight to the object store through a URL the BE signed (`UploadSlot`).
 *
 * Deliberately NOT `api` (client.ts): the signed URL is the credential, so neither the bearer token
 * nor the warehouse header may travel to the store, and the store's answer is not a BE envelope.
 * Under `USE_MOCK` the mock serves this client too: a signed upload is PUT to its own storage route
 * instead of an object store. The design-only mock leaves it alone (`followMockMode`).
 *
 * Never log or keep the URL: it is a short-lived credential (BE `UploadSlot` javadoc).
 */

import axios, { type AxiosProgressEvent } from "axios";

import { followMockMode } from "./mock-mode";

/** A 15 MB photo on a slow phone connection: well past the 15 s of the API client. */
const STORAGE_TIMEOUT_MS = 180_000;

export const storageClient = axios.create({ timeout: STORAGE_TIMEOUT_MS });

followMockMode(storageClient);

/**
 * Headers the browser sets itself and refuses to have set (Fetch "forbidden header names"). The
 * store's signature covers `content-length`, which the browser sends from the body anyway.
 */
const BROWSER_OWNED_HEADERS = new Set(["content-length", "host", "connection"]);

export interface SignedPut {
  url: string;
  method: string;
  headers?: Readonly<Record<string, string>> | null | undefined;
}

export interface SignedPutOptions {
  /** 0–100 while the bytes leave the browser. */
  onProgress?: ((percent: number) => void) | undefined;
  signal?: AbortSignal | undefined;
}

/** Whether a failed upload never reached the store (offline, DNS, CORS) — no HTTP answer at all. */
export function isNetworkFailure(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response && error.code !== "ERR_CANCELED";
}

/** PUT `file` to a signed URL with exactly the headers the signature covers. */
export async function putToSignedUrl(
  slot: SignedPut,
  file: Blob,
  { onProgress, signal }: SignedPutOptions = {},
): Promise<void> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(slot.headers ?? {})) {
    if (!BROWSER_OWNED_HEADERS.has(name.toLowerCase())) headers[name] = value;
  }
  await storageClient.request({
    url: slot.url,
    method: slot.method || "PUT",
    data: file,
    headers,
    // The body is the file itself, never JSON.
    transformRequest: [(data: unknown) => data],
    ...(signal ? { signal } : {}),
    onUploadProgress: (event: AxiosProgressEvent) => {
      if (!onProgress) return;
      const total = event.total ?? file.size;
      if (total > 0) onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
    },
  });
  onProgress?.(100);
}
