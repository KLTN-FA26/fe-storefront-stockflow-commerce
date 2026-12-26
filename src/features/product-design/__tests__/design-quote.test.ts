import { describe, expect, it } from "vitest";

import { reservedQuoteDesignIds } from "../quote-request-rules";
import { designQuoteOf } from "../components/design-quote";
import { design, ids } from "./fixtures";
import { quoteRequest, requestLine } from "./project-fixtures";

import type { ProjectQuoteRequest } from "../types";

// Where one approved design is with its quotes: told of each by itself, since those of a project are quoted together or
// apart, and again.

const id = (n: number) => `9b000000-0000-4000-8000-00000000000${n}`;
const cup = design({ status: "APPROVED" });
const bag = design({ id: ids.revision, name: "Túi kraft", status: "APPROVED" });
type On = NonNullable<ProjectQuoteRequest["lines"][number]["alreadyOn"]>;

const answered = (quote: number | null, alreadyOn: On | undefined, over = {}) =>
  quoteRequest({
    id: id(quote ?? 9),
    status: "CLOSED",
    closedOutcome: "QUOTED",
    ...(quote ? { quoteId: id(quote), quoteNumber: `QT-${quote}` } : {}),
    lines: [requestLine(cup, { alreadyOn })],
    ...over,
  });
const on = (where: string, over: Partial<On[number]> = {}): On => [{ where, cartons: 10, ...over }];

describe("designQuoteOf", () => {
  it("is free while nothing was asked for it, whatever the others of the project are on", () => {
    expect(designQuoteOf(cup.id, [])).toEqual({ kind: "free", before: false });
    expect(designQuoteOf(cup.id, [quoteRequest({ lines: [requestLine(bag)] })])).toEqual({
      kind: "free",
      before: false,
    });
  });

  it("is asked for while its request is open, and waits to join a quote when that was asked", () => {
    const open = quoteRequest({ lines: [requestLine(cup), requestLine(bag)] });
    expect(designQuoteOf(cup.id, [open])).toEqual({ kind: "asked", request: open });
    const joining = quoteRequest({
      lines: [requestLine(cup)],
      merge: { quoteId: id(1), quoteNumber: "QT-1", state: "PENDING" },
    });
    expect(designQuoteOf(cup.id, [joining])).toEqual({ kind: "merging", request: joining });
  });

  it("is being quoted while the quote is not the customer's to see, a price being worked out included", () => {
    const writing = answered(null, on("QUOTE"));
    expect(designQuoteOf(cup.id, [writing])).toEqual({ kind: "drafting", request: writing });
    const costing = answered(null, on("PRICING"));
    expect(designQuoteOf(cup.id, [costing])).toEqual({ kind: "drafting", request: costing });
  });

  it("is on its quote while that one is in play, and one read without its places is taken to be", () => {
    const quote = { id: id(1), number: "QT-1" };
    const quoted = answered(1, on("QUOTE", { quoteId: id(1), number: "QT-1" }));
    expect(designQuoteOf(cup.id, [quoted])).toEqual({ kind: "quoted", quote });
    expect(designQuoteOf(cup.id, [answered(1, undefined)])).toEqual({ kind: "quoted", quote });
  });

  it("is free again once its quote is over: signed, or declined and run out", () => {
    for (const places of [on("SIGNED_CONTRACT"), []])
      expect(designQuoteOf(cup.id, [answered(1, places)])).toEqual({ kind: "free", before: true });
  });

  it("is told by the request that is open before any quote it had", () => {
    const again = quoteRequest({ lines: [requestLine(cup)] });
    expect(designQuoteOf(cup.id, [again, answered(1, on("SIGNED_CONTRACT"))])).toEqual({
      kind: "asked",
      request: again,
    });
  });

  it("is told by the quote that is in play, not by a newer one that is over", () => {
    // Every line of a design names all it is on, so both requests name quote 1.
    const places = on("QUOTE", { quoteId: id(1) });
    const over = answered(2, places);
    const live = answered(1, places);
    expect(designQuoteOf(cup.id, [over, live])).toMatchObject({ quote: { id: id(1) } });
  });

  it("finds the quote an unsigned order came of", () => {
    const places = on("SUPPLEMENT", { quoteId: null, baseQuoteId: id(1), number: "SO-7" });
    expect(designQuoteOf(cup.id, [answered(2, places), answered(1, places)])).toEqual({
      kind: "quoted",
      quote: { id: id(1), number: "QT-1" },
    });
  });

  it("is told by the reorder being priced, not by the signed quote it repeats", () => {
    const signed = { where: "SIGNED_CONTRACT", quoteId: id(1), number: "QT-1", cartons: 10 };
    const costing = { where: "PRICING", quoteId: id(7), cartons: 20 };
    const again = answered(null, [signed, costing]);
    expect(designQuoteOf(cup.id, [again, answered(1, [signed, costing])])).toEqual({
      kind: "drafting",
      request: again,
    });
  });

  it("is told by a deal we began ourselves, which no request of the customer is answered by", () => {
    const dropped = (alreadyOn: On) => [
      answered(null, alreadyOn, { closedOutcome: "CLOSED_BY_STAFF" }),
    ];
    const sent = on("QUOTE", { quoteId: id(4), number: "QT-4" });
    expect(designQuoteOf(cup.id, dropped(sent))).toEqual({
      kind: "quoted",
      quote: { id: id(4), number: "QT-4" },
    });
    // The number of such a place is the order's: the quote goes without one.
    const order = on("SUPPLEMENT", { baseQuoteId: id(4), number: "SO-7" });
    expect(designQuoteOf(cup.id, dropped(order))).toEqual({
      kind: "quoted",
      quote: { id: id(4), number: "" },
    });
    // Not the customer's to open yet, by any id the place names.
    for (const draft of [on("PRICING", { quoteId: id(4) }), on("QUOTE", { quoteId: id(4) })])
      expect(designQuoteOf(cup.id, dropped(draft))).toEqual({ kind: "drafting", request: null });
  });

  it("never offers a quote where the ask itself would not take the design", () => {
    const places: (On | undefined)[] = [
      undefined,
      [],
      on("PRICING"),
      on("QUOTE"),
      on("QUOTE", { quoteId: id(1), number: "QT-1" }),
      on("SUPPLEMENT", { baseQuoteId: id(1) }),
      on("SIGNED_CONTRACT", { quoteId: id(1) }),
    ];
    const every: ProjectQuoteRequest[][] = [
      [],
      [quoteRequest({ lines: [requestLine(cup)] })],
      ...places.flatMap((alreadyOn) => [
        [answered(1, alreadyOn)],
        [answered(null, alreadyOn)],
        [answered(1, alreadyOn, { closedOutcome: "MERGED" })],
        [answered(null, alreadyOn, { closedOutcome: "CLOSED_BY_STAFF" })],
      ]),
    ];
    for (const requests of every)
      if (reservedQuoteDesignIds(requests).has(cup.id))
        expect(designQuoteOf(cup.id, requests).kind).not.toBe("free");
  });
});
