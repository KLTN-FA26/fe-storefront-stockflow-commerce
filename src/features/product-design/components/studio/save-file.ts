/** Hands `parts` to the browser's download under `name` (an object URL, revoked once used). */
export function saveFile(parts: BlobPart[], type: string, name: string) {
  const url = URL.createObjectURL(new Blob(parts, { type }));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = name;
  window.document.body.append(link);
  link.click();
  link.remove();
  // After the click has handed the file to the browser's download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
