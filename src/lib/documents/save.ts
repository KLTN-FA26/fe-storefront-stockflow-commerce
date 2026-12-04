import type { DocumentFile } from "./api";

/** How long the object URL lives once the browser took the file. */
const OBJECT_URL_TTL_MS = 60_000;

/**
 * Saves the paper under the name the BE gave it. Not opened in a tab: a tab showing a blob URL saves
 * it as a random id, losing the Vietnamese name the customer files it by.
 */
export function saveDocument({ blob, fileName }: DocumentFile): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_TTL_MS);
}

/**
 * Saves a file the BE serves through a short-lived signed link (`DownloadLink`, answered with
 * `Content-Disposition: attachment`): the browser downloads it and the page stays where it is. No tab
 * is opened for it (a `window.open("")` left an empty about:blank tab behind the download), and the
 * file is not fetched through the API client, so the link's own signature is the only credential it
 * needs; the call that asked for the link is the authenticated one.
 */
export function saveFromLink(url: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = "";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}
