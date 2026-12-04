/**
 * Mock routes of the customer's credit requests (BE CreditRequestController, `/credit-requests`), over
 * `mock-fixtures/credit-requests.ts`. `/mine` before `/:id`, which would take it.
 */
import { registerMockRoute } from "./mock-adapter";
import { bodyOf, formOf, param, queryParams, respond } from "./mock-design-request";
import { createMockCreditRequestBook } from "./mock-fixtures/credit-requests";

import type { MockCreditRequestBook, MockCreditUpload } from "./mock-fixtures/credit-requests";

const BASE = "/credit-requests";

/** The multipart part `file`, duck-typed (a File from another realm in tests). */
function uploadOf(form: FormData | undefined): MockCreditUpload | null {
  const file: unknown = form?.get("file");
  if (typeof file !== "object" || file === null) return null;
  const name: unknown = Reflect.get(file, "name");
  const type: unknown = Reflect.get(file, "type");
  const size: unknown = Reflect.get(file, "size");
  return typeof name === "string" && typeof size === "number"
    ? { name, type: typeof type === "string" ? type : "", size }
    : null;
}

export function registerCreditRequestMockRoutes(
  customerId: string,
  book: MockCreditRequestBook = createMockCreditRequestBook(customerId),
): void {
  registerMockRoute("GET", `${BASE}/mine`, (config) => respond(book.page(queryParams(config))));
  registerMockRoute("POST", BASE, (config) => respond(book.submit(bodyOf(config))));
  registerMockRoute("GET", `${BASE}/:id/files/:fileId/download-url`, (config) =>
    respond(book.fileLink(param(config, "id"), param(config, "fileId"))),
  );
  registerMockRoute("POST", `${BASE}/:id/files`, (config) =>
    respond(book.attach(param(config, "id"), uploadOf(formOf(config)))),
  );
  registerMockRoute("POST", `${BASE}/:id/withdrawal`, (config) =>
    respond(book.withdraw(param(config, "id"), bodyOf(config))),
  );
  registerMockRoute("GET", `${BASE}/:id`, (config) => respond(book.get(param(config, "id"))));
}
