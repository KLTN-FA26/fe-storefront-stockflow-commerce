/**
 * Mock routes of the customer's print samples (BE CustomerProductionSampleController, D137), over
 * `mock-fixtures/print-samples.ts`. Registered as the BE maps them; `/rounds` before `/:roundId`, which would take it.
 */
import { PRINT_SAMPLE_API } from "@/constants/print-samples";

import { registerMockRoute } from "./mock-adapter";
import { bodyOf, param, queryParams, respond } from "./mock-design-request";
import { createMockPrintSampleBook, type MockPrintSampleBook } from "./mock-fixtures/print-samples";

const ROUND = `${PRINT_SAMPLE_API.base}/:roundId`;

const int = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

export function registerPrintSampleMockRoutes(
  book: MockPrintSampleBook = createMockPrintSampleBook(),
): void {
  registerMockRoute("GET", PRINT_SAMPLE_API.rounds, (config) => {
    const params = queryParams(config);
    return respond(book.page(int(params.page, 0), Math.max(int(params.size, 20), 1)));
  });
  registerMockRoute("GET", PRINT_SAMPLE_API.awaiting, () => respond(book.awaiting()));
  registerMockRoute("GET", `${ROUND}/media/:mediaId/view-url`, (config) =>
    respond(book.mediaLink(param(config, "roundId"), param(config, "mediaId"))),
  );
  registerMockRoute("POST", `${ROUND}/answers`, (config) =>
    respond(book.answer(param(config, "roundId"), bodyOf(config))),
  );
  registerMockRoute("GET", ROUND, (config) => respond(book.round(param(config, "roundId"))));
}
