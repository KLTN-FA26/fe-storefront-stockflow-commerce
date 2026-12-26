import { Blob as FileBlob } from "node:buffer";

import { vi } from "vitest";

/** A picture that is only its text. jsdom's Blob has no `text()`, and Node's `Response` does not know it. */
export const pictureOf = (text: string) =>
  new FileBlob([text], { type: "image/png" }) as unknown as Blob;

/** jsdom has neither the browser's caches nor addresses for files in memory: both are stood in for, one map each. */
export function browserFiles() {
  const caches = new Map<string, Map<string, Response>>();
  const keyOf = (request: RequestInfo | URL) =>
    request instanceof Request ? request.url : String(request);
  const cacheOf = (files: Map<string, Response>) => ({
    match: async (request: RequestInfo | URL) => files.get(keyOf(request))?.clone(),
    put: async (request: RequestInfo | URL, response: Response) => {
      files.delete(keyOf(request)); // put again, it is the newest
      files.set(keyOf(request), response);
    },
    delete: async (request: RequestInfo | URL) => files.delete(keyOf(request)),
    keys: async () => [...files.keys()],
  });
  vi.stubGlobal("caches", {
    open: async (name: string) => {
      const files = caches.get(name) ?? new Map<string, Response>();
      caches.set(name, files);
      return cacheOf(files);
    },
    delete: async (name: string) => caches.delete(name),
  });

  /** The files that have an address now, each by its text. */
  const addresses = new Map<string, Blob>();
  let made = 0;
  vi.stubGlobal(
    "URL",
    class extends URL {
      static override createObjectURL(file: Blob) {
        made += 1;
        addresses.set(`blob:page/${made}`, file);
        return `blob:page/${made}`;
      }
      static override revokeObjectURL(address: string) {
        addresses.delete(address);
      }
    },
  );
  return {
    caches,
    addresses,
    textAt: async (address: string) => (await addresses.get(address)?.text()) ?? null,
  };
}
