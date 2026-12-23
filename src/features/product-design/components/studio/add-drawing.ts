import {
  addToLibrary,
  documentByteSize,
  documentForSave,
  MAX_DOCUMENT_BYTES,
  type DesignDocument,
} from "../../engine";
import type { ArtworkItem } from "../../schemas-artwork";

/** What the customer reads when one more drawing would make the design too large to store. */
export const TOO_MANY_DRAWINGS =
  "Thiết kế đã có quá nhiều mẫu khác nhau. Hãy bỏ bớt mẫu đang dùng rồi thử lại.";

/** The document with its own copy of `item`'s outlines (docs 12 §4.13): from here on the design no longer needs the library. */
export const withDrawing = (
  doc: DesignDocument,
  { key, name, width, height, shapes }: ArtworkItem,
): DesignDocument => addToLibrary(doc, key, { name, width, height, shapes });

/** Whether `doc`, as it would be saved, is larger than the server takes. */
export const isTooLarge = (doc: DesignDocument): boolean =>
  documentByteSize(documentForSave(doc)) > MAX_DOCUMENT_BYTES;
