import { describe, expect, it } from "vitest";

import { seedMockCustomerNotifications } from "@/lib/api/mock-fixtures/notifications";

import { notificationDto } from "./schemas";
import { notificationTarget, resolveNotificationLink, toSafeNotificationPath } from "./link";

describe("toSafeNotificationPath — strict root-relative storefront policy (SCRUM-147)", () => {
  it.each([
    ["/account/orders", "/account/orders"],
    [
      "/account/orders/0e380000-0000-4000-8000-000000000201",
      "/account/orders/0e380000-0000-4000-8000-000000000201",
    ],
    ["/products?category=cups#top", "/products?category=cups#top"],
    ["/", "/"],
    ["/administrator", "/administrator"],
  ])("keeps the canonical in-app path %s", (raw, expected) => {
    expect(toSafeNotificationPath(raw)).toBe(expected);
  });

  it.each([
    ["back-office deep link (BE staff notice)", "/admin/inventory/alerts?kind=EXPIRED"],
    ["back-office root", "/admin"],
    ["back-office via dot segment", "/account/../admin/orders"],
    ["back-office via encoded dot segment", "/account/%2e%2e/admin"],
    ["BFF", "/api/backend/identity/me"],
    ["absolute URL", "https://evil.test/account"],
    ["same-origin absolute URL", "http://localhost:3000/account"],
    ["scheme", "javascript:alert(1)"],
    ["protocol-relative", "//evil.test/account"],
    ["backslash host", "/\\evil.test"],
    ["tab bypass (parser strips → //evil)", "/\t/evil.test"],
    ["newline bypass", "/\n/evil.test"],
    ["carriage return", "/account/\r/x"],
    ["NUL", "/account/\u0000"],
    ["space", "/account/ orders"],
    ["fullwidth solidus look-alike", "/／evil.test"],
    ["non-ASCII", "/tài-khoản"],
    ["encoded slash", "/%2F%2Fevil.test"],
    ["encoded backslash", "/%5Cevil.test"],
    ["relative path", "account/orders"],
    ["empty", ""],
    ["oversized", `/account/${"a".repeat(2100)}`],
  ])("rejects %s", (_, raw) => {
    expect(toSafeNotificationPath(raw)).toBeNull();
  });
});

describe("resolveNotificationLink — BE order links open the customer's order page", () => {
  const id = "0e380000-0000-4000-8000-000000000201";

  it("maps the handover notice link /orders/{id} to /account/orders/{id}", () => {
    expect(resolveNotificationLink(`/orders/${id}`)).toBe(`/account/orders/${id}`);
    expect(resolveNotificationLink(`/orders/${id.toUpperCase()}`)).toBe(
      `/account/orders/${id.toUpperCase()}`,
    );
  });

  it("leaves a link that is already a storefront path, and other paths, unchanged", () => {
    expect(resolveNotificationLink(`/account/orders/${id}`)).toBe(`/account/orders/${id}`);
    expect(resolveNotificationLink("/orders")).toBe("/orders");
    expect(resolveNotificationLink(`/orders/${id}/extra`)).toBe(`/orders/${id}/extra`);
    expect(resolveNotificationLink("/orders/not-a-uuid")).toBe("/orders/not-a-uuid");
  });

  it("still refuses unsafe links", () => {
    expect(resolveNotificationLink("//evil.test/orders")).toBeNull();
    expect(resolveNotificationLink("/admin/orders")).toBeNull();
  });
});

describe("resolveNotificationLink — one case per link prefix the BE writes for a customer", () => {
  const id = "418eb759-eb5d-9cac-e62d-4bd9b766c254";

  it("maps the old design decision link /designs/{id} to /design/{id} (SF-UX-13)", () => {
    expect(resolveNotificationLink(`/designs/${id}`)).toBe(`/design/${id}`);
    expect(resolveNotificationLink(`/designs/${id.toUpperCase()}`)).toBe(
      `/design/${id.toUpperCase()}`,
    );
  });

  it("keeps the new design link /design/{id} (R5-1) as it is", () => {
    expect(resolveNotificationLink(`/design/${id}`)).toBe(`/design/${id}`);
  });

  it("leaves a /designs path that is not one design's link unchanged", () => {
    expect(resolveNotificationLink("/designs")).toBe("/designs");
    expect(resolveNotificationLink("/designs/not-a-uuid")).toBe("/designs/not-a-uuid");
    expect(resolveNotificationLink(`/designs/${id}/files`)).toBe(`/designs/${id}/files`);
  });

  it("maps /orders/{id} to the customer's order page", () => {
    expect(resolveNotificationLink(`/orders/${id}`)).toBe(`/account/orders/${id}`);
  });

  it("opens a quote or contract notice where the BE links it (SalesDocumentNotificationListener)", () => {
    expect(resolveNotificationLink(`/account/quotes/${id}`)).toBe(`/account/quotes/${id}`);
    expect(resolveNotificationLink(`/account/orders/${id}`)).toBe(`/account/orders/${id}`);
  });

  it("opens the e-invoice and chat links where the BE points (they are storefront pages)", () => {
    expect(resolveNotificationLink(`/einvoices/${id}`)).toBe(`/einvoices/${id}`);
    expect(resolveNotificationLink(`/chat/${id}`)).toBe(`/chat/${id}`);
  });
});

it("maps a quote merge decision's project link to the customer project", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  expect(resolveNotificationLink("/design-projects/" + id)).toBe("/design/projects/" + id);
});

describe("notificationTarget — what became of a merge ask is among the quotes, not where designs are drawn", () => {
  const project = "11111111-1111-4111-8111-111111111111";
  const link = resolveNotificationLink(`/design-projects/${project}`);

  it("opens the quotes of the project the ask was made for", () => {
    expect(notificationTarget({ category: "QUOTE_MERGE_ASK", link, sourceId: project })).toBe(
      `/account/quotes?projectId=${project}`,
    );
  });

  it("still opens the project for a notice about its designs, and for one that names no project", () => {
    const page = `/design/projects/${project}`;
    expect(notificationTarget({ category: "DESIGN_REVIEW", link, sourceId: project })).toBe(page);
    expect(notificationTarget({ category: "QUOTE_MERGE_ASK", link, sourceId: null })).toBe(page);
  });
});

describe("notificationTarget — PRINT_SAMPLE opens the samples page (D137), QUOTE its quote", () => {
  const round = "5a3e0002-0000-4000-8000-000000000002";
  const page = `/my-designs/print-samples?round=${round}`;

  it("keeps the BE's link to the round, and builds it from sourceId when the link is missing or older", () => {
    expect(notificationTarget({ category: "PRINT_SAMPLE", link: page, sourceId: round })).toBe(
      page,
    );
    expect(notificationTarget({ category: "PRINT_SAMPLE", link: null, sourceId: round })).toBe(
      page,
    );
    expect(
      notificationTarget({ category: "PRINT_SAMPLE", link: "/somewhere", sourceId: round }),
    ).toBe(page);
    expect(notificationTarget({ category: "PRINT_SAMPLE", link: null, sourceId: "x" })).toBe(
      "/my-designs/print-samples",
    );
  });

  it("opens a QUOTE notice stored without a link at the quote its sourceId names", () => {
    const quote = "5a1e0000-0000-4000-8000-000000000001";
    expect(notificationTarget({ category: "QUOTE", link: null, sourceId: quote })).toBe(
      `/account/quotes/${quote}`,
    );
    expect(notificationTarget({ category: "QUOTE", link: null, sourceId: "x" })).toBeNull();
    expect(
      notificationTarget({ category: "QUOTE", link: `/account/quotes/${round}`, sourceId: quote }),
    ).toBe(`/account/quotes/${round}`);
  });

  it("leaves every other category's link alone", () => {
    expect(notificationTarget({ category: "ORDER", link: "/chat/1", sourceId: round })).toBe(
      "/chat/1",
    );
  });

  it("applies when the inbox row is parsed", () => {
    const row = notificationDto.parse({
      id: "0e380000-0000-4000-8000-000000000201",
      category: "PRINT_SAMPLE",
      severity: "INFO",
      title: "Mẫu in lần 2 đã sẵn sàng",
      sourceType: "PRINT_SAMPLE_ROUND",
      sourceId: round,
      createdAt: "2026-12-02T03:00:00Z",
      read: false,
    });
    expect(row.link).toBe(page);
  });
});

describe("the demo customer's mock bell (UX round 3)", () => {
  it("parses, and every notice opens the page where the customer acts", () => {
    const targets = seedMockCustomerNotifications(new Date("2026-12-04T03:00:00Z")).map(
      (notice) => notificationDto.parse(notice).link,
    );
    expect(targets).toEqual([
      "/account/payments?installment=1a5e0001-0000-4000-8000-000000000000",
      "/my-designs/print-samples?round=5a3e0002-0000-4000-8000-000000000002",
      "/account/quotes/5a1e0000-0000-4000-8000-000000000009",
      "/account/orders/0c0e0000-0000-4000-8000-000000000001",
      "/account/quotes/5a1e0000-0000-4000-8000-000000000001",
    ]);
  });
});
