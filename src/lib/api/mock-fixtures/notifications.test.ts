import { describe, expect, it } from "vitest";

import { seedMockCustomerNotifications } from "./notifications";
import { MOCK_SAMPLE_ROUND_IDS } from "./print-samples-seed";

describe("mock bell notices", () => {
  it("links a print sample to its round as BE does (SampleRoundNotificationListener)", () => {
    const notice = seedMockCustomerNotifications().find((n) => n.category === "PRINT_SAMPLE");
    expect(notice).toMatchObject({
      link: `/my-designs/print-samples?round=${MOCK_SAMPLE_ROUND_IDS.waiting}`,
      sourceType: "PRINT_SAMPLE_ROUND",
      sourceId: MOCK_SAMPLE_ROUND_IDS.waiting,
    });
  });
});
