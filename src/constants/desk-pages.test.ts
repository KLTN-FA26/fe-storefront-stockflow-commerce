import { describe, expect, it } from "vitest";

import { COMPANY_PLACES, DESK_PLACES, ORDER_LISTS, deskPlaceAt, deskToneAt } from "./desk-pages";
import { APP_ROUTES, STORE_ROUTES } from "./routes";

const { account, catalog, chat, design, printSamples } = STORE_ROUTES;
const ID = "0b7d3c1e-0000-4000-8000-000000000001";

const orders = DESK_PLACES.orders.href;
const payments = DESK_PLACES.payments.href;
const projects = DESK_PLACES.projects.href;
const goods = "/san-pham";

/** Every address a signed-in customer works at, as `usePathname` gives it: without its query. */
const PAGES = [
  [account.orders.list, "moss", orders],
  [account.orders.detail(ID), "moss", orders],
  [account.orders.newReturn(ID), "moss", orders],
  [account.orders.reorder(ID), "moss", orders],
  [account.quotes.list, "moss", orders],
  [account.quotes.detail(ID), "moss", orders],
  [account.quotes.request(ID, ID), "moss", orders],
  [printSamples.list, "moss", orders],
  [account.returns.list, "moss", orders],
  [account.returns.detail(ID), "moss", orders],
  // A talk may be about anything: it wears the colour of the orders and belongs to no entry.
  [chat.list, "moss", null],
  [chat.detail(ID), "moss", null],
  [chat.new, "moss", null],
  [account.payments, "indigo", payments],
  [account.invoices, "indigo", payments],
  [design.projects, "slate", projects],
  [design.project(ID), "slate", projects],
  [catalog.list, "white", goods],
  [catalog.detail("ly-giay-12oz"), "white", goods],
  [catalog.search, "white", goods],
  [account.home, "coffee", account.home],
  [account.addresses, "coffee", account.addresses],
  [`${account.addresses}/new`, "coffee", account.addresses],
  [`${account.addresses}/${ID}/edit`, "coffee", account.addresses],
  [account.security, "coffee", account.security],
  [account.creditRequest(ID), "coffee", account.home],
] as const;

describe("the colour and the place of a customer's page", () => {
  it.each(PAGES)("%s is %s, under %s", (pathname, tone, place) => {
    expect(deskToneAt(pathname)).toBe(tone);
    expect(deskPlaceAt(pathname)).toBe(place);
  });

  it("gives each entry of the header its own page, in its own colour", () => {
    for (const { href, tone } of Object.values(DESK_PLACES)) {
      expect(deskPlaceAt(href)).toBe(href === catalog.list ? goods : href);
      expect(deskToneAt(href)).toBe(tone);
    }
    const tones = Object.values(DESK_PLACES).map(({ tone }) => tone);
    expect(new Set(tones).size).toBe(tones.length);
  });

  it("finds each list on the foot of the orders among the orders, and what is the company's among its own pages", () => {
    for (const { href } of ORDER_LISTS) expect(deskPlaceAt(href)).toBe(orders);
    for (const { href, tone } of COMPANY_PLACES) {
      expect(deskPlaceAt(href)).toBe(href);
      expect(deskToneAt(href)).toBe(tone);
    }
  });
});

describe("a page that is none of the customer's desk", () => {
  it.each([
    ["the front page", APP_ROUTES.home],
    ["a public page", "/gioi-thieu"],
    ["the public page about paying", "/thanh-toan"],
    ["the sign-in page", APP_ROUTES.login],
    ["the design tool", design.detail(ID)],
    ["the start of the design tool", design.new],
  ])("%s has neither", (_name, pathname) => {
    expect(deskToneAt(pathname)).toBeNull();
    expect(deskPlaceAt(pathname)).toBeNull();
  });

  it("nor has one whose address merely begins like one of the desk", () => {
    expect(deskToneAt("/accounting")).toBeNull();
    // Still under the account, yet not among its orders.
    expect(deskPlaceAt(`${account.orders.list}-2025`)).toBe(account.home);
  });

  it("nor has an address that is not known yet", () => {
    for (const none of [null, undefined, ""]) {
      expect(deskToneAt(none)).toBeNull();
      expect(deskPlaceAt(none)).toBeNull();
    }
  });
});
