import { describe, expect, it } from "vitest";

import {
  projectStanding,
  standingName,
  standingRest,
  waitsOnCustomer,
} from "../components/project-standing";
import { approvedDto, design, ids, returnedDto } from "./fixtures";

import type { Design, ProjectQuoteRequest } from "../types";

// Where a project stands: one answer for its shelf in the list and for its own page, from its designs and requests.

const id = (n: number) => `7c1f0a00-0000-4000-8000-0000000004${10 + n}`;
const approved = (n: number) => design(approvedDto({ id: id(n), name: `Bản ${n}` }));
const draft = (n: number) => design({ id: id(n), name: `Bản ${n}` });
const waiting = (n: number) => design({ id: id(n), name: `Bản ${n}`, status: "PENDING_REVIEW" });
const returned = (n: number) => design(returnedDto({ id: id(n), name: `Bản ${n}` }));

const requestOf = (
  designs: readonly Design[],
  over: Partial<ProjectQuoteRequest> = {},
): ProjectQuoteRequest => ({
  id: "9a000000-0000-4000-8000-000000000001",
  projectId: ids.project,
  projectName: "Bộ ly quán Hoa",
  status: "OPEN",
  version: 0,
  approvedCount: designs.length,
  lineCount: designs.length,
  requestedAt: "2026-11-26T08:00:00Z",
  lines: designs.map((held) => ({
    designId: held.id,
    designName: held.name,
    designStatus: held.status,
    cartons: 10,
  })),
  ...over,
});

const quoted = (designs: readonly Design[], over: Partial<ProjectQuoteRequest> = {}) =>
  requestOf(designs, { status: "CLOSED", closedOutcome: "QUOTED", ...over });
const QUOTE = {
  quoteId: "5a1e0000-0000-4000-8000-000000000001",
  quoteNumber: "QT-20261126-0001",
};
const MERGE: ProjectQuoteRequest["merge"] = {
  quoteId: QUOTE.quoteId,
  quoteNumber: QUOTE.quoteNumber,
  state: "PENDING",
};

const standing = (
  designs: readonly Design[],
  requests: readonly ProjectQuoteRequest[] | undefined = [],
  status: "ACTIVE" | "ARCHIVED" = "ACTIVE",
) => projectStanding({ status }, designs, requests);

describe("projectStanding", () => {
  it.each<[string, readonly Design[], readonly ProjectQuoteRequest[], string, string | null]>([
    ["nothing in it", [], [], "Chưa có bản thiết kế", null],
    ["drafts alone", [draft(1), draft(2)], [], "Đang thiết kế", "2 bản"],
    ["one with us, the other a draft", [waiting(1), draft(2)], [], "Đang duyệt", "2 bản"],
    ["one sent back", [waiting(1), returned(2)], [], "Cần sửa 1 bản", "2 bản"],
    ["one approved", [approved(1)], [], "Bản thiết kế đã duyệt", null],
    ["all approved", [approved(1), approved(2)], [], "Đã duyệt cả 2 bản", null],
    [
      "one approved of four",
      [approved(1), returned(2), waiting(3), draft(4)],
      [],
      "Đã duyệt 1/4 bản",
      "1 bản cần sửa, 1 bản đang duyệt, 1 bản nháp",
    ],
    ["asked", [approved(1)], [requestOf([approved(1)])], "Đang chờ báo giá", "1 bản"],
    [
      "asked, one of them sent back since",
      [approved(1), returned(2)],
      [requestOf([approved(1), returned(2)])],
      "Cần sửa 1 bản",
      "2 bản",
    ],
    [
      "asked, one of them a draft again",
      [approved(1), draft(2)],
      [requestOf([approved(1), draft(2)])],
      "Đang thiết kế",
      "2 bản",
    ],
    [
      "asked, another one sent back",
      [approved(1), returned(2)],
      [requestOf([approved(1)])],
      "Đang chờ báo giá",
      "2 bản",
    ],
    [
      "asked to join a quote",
      [approved(1)],
      [requestOf([approved(1)], { merge: MERGE })],
      "Chờ chúng tôi thêm vào QT-20261126-0001",
      "1 bản",
    ],
    [
      "its quote not sent yet",
      [approved(1)],
      [quoted([approved(1)])],
      "Đang soạn báo giá",
      "1 bản",
    ],
    ["quoted", [approved(1)], [quoted([approved(1)], QUOTE)], "Đã có báo giá", "1 bản"],
  ])("says where one stands with %s", (_, designs, requests, name, rest) => {
    const told = standing(designs, requests);
    expect(standingName(told)).toBe(name);
    expect(standingRest(told)).toBe(rest);
  });

  it("is closed whatever its designs and requests are", () => {
    const told = standing([approved(1)], [quoted([approved(1)], QUOTE)], "ARCHIVED");
    expect(told.kind).toBe("closed");
    expect(standingName(told)).toBe("Đã đóng");
  });

  it("is ready again once its request ended without a quote", () => {
    const withdrawn = requestOf([], { status: "CLOSED", closedOutcome: "WITHDRAWN" });
    expect(standing([approved(1)], [withdrawn])).toMatchObject({ kind: "ready", free: 1 });
  });

  it("leaves deleted designs out of every count", () => {
    const gone = design({ id: id(9), status: "ARCHIVED" });
    expect(standing([gone])).toMatchObject({ kind: "empty", drafts: 0 });
    expect(standingName(standing([gone, approved(1)]))).toBe("Bản thiết kế đã duyệt");
  });

  it("counts as free the approved designs that neither a request nor a quote in play holds", () => {
    const designs = [approved(1), approved(2), draft(3)];
    expect(standing(designs).free).toBe(2);
    expect(standing(designs, [requestOf([approved(1)])]).free).toBe(1);
    // A quote that ended frees its designs: the BE names it nowhere any more.
    const over = quoted([approved(1)], QUOTE);
    const ended = { ...over, lines: over.lines.map((line) => ({ ...line, alreadyOn: [] })) };
    expect(standing(designs, [ended]).free).toBe(2);
  });

  it("goes on with a design sent back before any draft", () => {
    expect(standing([draft(1), returned(2)]).resume?.id).toBe(id(2));
    expect(standing([waiting(1), draft(2), draft(3)]).resume?.id).toBe(id(2));
    expect(standing([approved(1)]).resume).toBeNull();
    // Of two sent back, the one that holds up the request.
    expect(standing([returned(1), returned(2)], [requestOf([returned(2)])]).resume?.id).toBe(id(2));
  });

  it("is waited for by the customer only while the next step is theirs", () => {
    const theirs = [
      standing([]),
      standing([draft(1)]),
      standing([returned(1)]),
      standing([approved(1)]),
      standing([approved(1)], [quoted([approved(1)], QUOTE)]),
      standing([returned(1)], [requestOf([returned(1)])]),
    ];
    const ours = [
      standing([waiting(1)]),
      standing([approved(1)], [requestOf([approved(1)])]),
      standing([approved(1)], [quoted([approved(1)])]),
      standing([approved(1)], [requestOf([approved(1)], { merge: MERGE })]),
      standing([approved(1)], [], "ARCHIVED"),
    ];
    expect(theirs.map(waitsOnCustomer)).toEqual(theirs.map(() => true));
    expect(ours.map(waitsOnCustomer)).toEqual(ours.map(() => false));
  });
});
