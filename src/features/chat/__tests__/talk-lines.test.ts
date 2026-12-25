import { describe, expect, it } from "vitest";

import { chatMessageDtoSchema } from "../schemas";
import { talkLinesOf } from "../talk-lines";

import { cardMessageJson, messageJson, quotePayload } from "./fixtures";

import type { Outgoing } from "../outgoing";

const tag = (key: string) => ({ key, design: false, label: key });

const says = (id: string, sentAt: string, fields: Record<string, unknown> = {}) =>
  chatMessageDtoSchema.parse(messageJson({ id, sentAt, ...fields }));

const settled = (id: string, sentAt: string, deal = "deal-1") =>
  chatMessageDtoSchema.parse(
    cardMessageJson(
      "QUOTE",
      quotePayload({ status: "CONVERTED" }),
      { state: "ACTED" },
      { id, sentAt, deal: tag(deal) },
    ),
  );

const cut = (lines: ReturnType<typeof talkLinesOf>) =>
  lines.map(({ message, first, last, day }) => [message?.id, first, last, day !== null]);

describe("the talk, line by line", () => {
  it("joins what one person said in one go, and cuts at another person, a pause and a new day", () => {
    const lines = talkLinesOf(
      [
        says("a", "2026-12-01T03:00:00Z"),
        says("b", "2026-12-01T03:02:00Z"),
        says("c", "2026-12-01T03:03:00Z", { senderType: "CUSTOMER" }),
        says("d", "2026-12-01T05:00:00Z", { senderType: "CUSTOMER" }),
        says("e", "2026-12-02T05:00:00Z", { senderType: "CUSTOMER" }),
      ],
      [],
    );
    expect(cut(lines)).toEqual([
      ["a", true, false, true],
      ["b", false, true, false],
      ["c", true, true, false],
      ["d", true, true, false],
      ["e", true, true, true],
    ]);
  });

  it("keeps words tagged with no deal in the run they go on from", () => {
    const lines = talkLinesOf(
      [
        says("a", "2026-12-01T03:00:00Z", { deal: tag("deal-1") }),
        says("b", "2026-12-01T03:01:00Z"),
      ],
      [],
    );
    expect(lines.map(({ first, last }) => [first, last])).toEqual([
      [true, false],
      [false, true],
    ]);
  });

  it("stacks the settled papers of a deal however many days lie between, and says those days no more", () => {
    const lines = talkLinesOf(
      [
        settled("quote", "2026-10-01T03:00:00Z"),
        settled("contract", "2026-10-05T03:00:00Z"),
        settled("other", "2026-10-06T03:00:00Z", "deal-2"),
        says("word", "2026-10-06T04:00:00Z"),
      ],
      [],
    );
    expect(cut(lines)).toEqual([
      ["quote", true, false, true],
      ["contract", false, true, false],
      ["other", true, true, true],
      ["word", true, true, false],
    ]);
  });

  it("says once that nobody took the goods: the shipment's own word gives way to the paper about it", () => {
    const word = (id: string, shipmentCode: string) =>
      chatMessageDtoSchema.parse(
        cardMessageJson(
          "ORDER_STATUS",
          { orderId: "o-1", orderNumber: "SO-1", shipmentCode, status: "DELIVERY_FAILED" },
          {},
          { id, sentAt: "2026-12-01T03:00:00Z" },
        ),
      );
    const paper = chatMessageDtoSchema.parse(
      cardMessageJson(
        "DELIVERY_FAILURE",
        { caseId: "f-1", orderId: "o-1", shipmentCode: "S1", status: "OPEN" },
        {},
        { id: "paper", sentAt: "2026-12-01T03:01:00Z" },
      ),
    );
    const ids = (...timeline: Parameters<typeof talkLinesOf>[0]) =>
      talkLinesOf(timeline, []).map(({ message }) => message?.id);
    expect(ids(word("s1", "S1"), word("s2", "S2"), paper)).toEqual(["s2", "paper"]);
    // Somebody answered it: the answer still leads to it.
    const answer = says("answer", "2026-12-01T04:00:00Z", {
      replyTo: { id: "s1", seq: 1, senderType: "SYSTEM", kind: "CARD" },
    });
    expect(ids(word("s1", "S1"), paper, answer)).toEqual(["s1", "paper", "answer"]);
  });

  it("marks where the talk turns to another deal", () => {
    const lines = talkLinesOf(
      [
        says("a", "2026-12-01T03:00:00Z", { deal: tag("deal-1") }),
        says("b", "2026-12-01T04:00:00Z", { deal: tag("deal-1") }),
        says("c", "2026-12-01T05:00:00Z", { deal: tag("deal-2") }),
      ],
      [],
    );
    expect(lines.map(({ turn }) => turn)).toEqual([true, false, true]);
  });

  it("puts what is on its way at the end, under the key the BE's copy will keep", () => {
    const outgoing: Outgoing = {
      clientMessageId: "sf-1",
      text: "Chào",
      file: null,
      tag: {},
      replyTo: null,
      at: "2026-12-01T03:01:00Z",
      status: "sending",
    };
    const mine = says("a", "2026-12-01T03:00:00Z", { senderType: "CUSTOMER" });
    const [, waiting] = talkLinesOf([mine], [outgoing]);
    expect(waiting).toMatchObject({ key: "sf-1", outgoing, first: false, last: true });
    const [, sent] = talkLinesOf(
      [mine, says("b", outgoing.at, { senderType: "CUSTOMER", clientMessageId: "sf-1" })],
      [],
    );
    expect(sent?.key).toBe("sf-1");
  });
});
