import type { DesignDocument } from "../../engine";
import { saveFile } from "./save-file";

/**
 * Saves the document on screen as a JSON file named after the design: the customer's own copy when
 * an edit cannot be stored.
 */
export const downloadDocumentJson = (document: DesignDocument, designId: string) =>
  saveFile([JSON.stringify(document, null, 2)], "application/json", `thiet-ke-${designId}.json`);
