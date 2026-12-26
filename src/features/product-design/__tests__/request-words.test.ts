import { describe, expect, it } from "vitest";

import {
  isPastRequest,
  isTurnedDown,
  requestNote,
  requestSays,
  wantedDays,
} from "../components/request-words";

import { ids } from "./fixtures";
import { quoteRequest, requestLine } from "./project-fixtures";

// The words of a request: what it waits for or how it ended, and the one thing worth knowing of it in a list.

const line = (over: Parameters<typeof requestLine>[1] = {}) =>
  requestLine({ id: ids.design, name: "Ly cà phê Nhà Mình 12oz" }, over);
const returned = line({ designStatus: "DRAFT", returnReason: "Logo bị mờ" });

describe("a request for a quote, in words", () => {
  it.each([
    ["we closed", { status: "CLOSED", closedOutcome: "CLOSED_BY_STAFF" }, true],
    ["the customer took back", { status: "CLOSED", closedOutcome: null }, true],
    ["answered by a quote", { status: "CLOSED", closedOutcome: "QUOTED" }, false],
    ["put into a quote being written", { status: "CLOSED", closedOutcome: "MERGED" }, false],
    ["open", { status: "OPEN" }, false],
  ] as const)("one %s: over without a quote %s", (_, over, past) => {
    expect(isPastRequest(quoteRequest(over))).toBe(past);
  });

  const closedAt = "2026-12-10T03:00:00Z";
  const closed = { status: "CLOSED", closedOutcome: "CLOSED_BY_STAFF", closedAt } as const;
  const merge = { quoteId: ids.project, decidedAt: closedAt };
  // As the BE closes them: emptied by the customer, in nobody's name; a merge ask they closed, in theirs.
  const takenBack = [
    ["emptied", { ...closed, closedOutcome: null }],
    ["a merge ask closed", { ...closed, merge: { ...merge, state: "WITHDRAWN" } }],
  ] as const;

  it("says why one ended without a quote", () => {
    const { closeReason, ...said } = { ...closed, closeReason: "Hết phôi ly 12oz" };
    const why = "Lý do: Hết phôi ly 12oz";
    expect(requestSays(quoteRequest({ ...said, closeReason }))).toBe(why);
    expect(requestNote(quoteRequest({ ...said, closeReason }))).toBe(why);
    expect(requestSays(quoteRequest({ ...closed, closeReason: null }))).toBe(
      "Yêu cầu này đóng mà không có báo giá.",
    );
  });

  it.each(takenBack)("says the customer took it back: %s, its lines still on it", (_, over) => {
    const request = quoteRequest({ ...over, lines: [line()] });
    expect(requestSays(request)).toBe("Quý khách đã rút yêu cầu này.");
    expect(isTurnedDown(request)).toBe(false);
  });

  it("gives the reason a merge was declined for where that closed the request, not where it went on", () => {
    const declined = { ...merge, state: "DECLINED", declineReason: "Báo giá đã chốt" } as const;
    // Declined by nobody: the quote it was to join ran out.
    const request = quoteRequest({ ...closed, closedOutcome: null, merge: declined });
    expect(requestSays(request)).toBe("Lý do: Báo giá đã chốt");
    expect(isTurnedDown(request)).toBe(true);
    const later = { ...declined, decidedAt: "2026-12-01T03:00:00Z" };
    expect(requestSays(quoteRequest({ ...closed, closedOutcome: null, merge: later }))).toBe(
      "Quý khách đã rút yêu cầu này.",
    );
  });

  it("counts as turned down only one we closed without a quote", () => {
    expect(isTurnedDown(quoteRequest(closed))).toBe(true);
    expect(isTurnedDown(quoteRequest({ ...closed, closedOutcome: "QUOTED" }))).toBe(false);
    expect(isTurnedDown(quoteRequest())).toBe(false);
  });

  it("names what it waits for: the customer's designs first, then our review, then the quote", () => {
    const lines = [line(), returned];
    expect(requestSays(quoteRequest({ lines, approvedCount: 1, lineCount: 2 }))).toBe(
      "Quý khách sửa lại 1 bản. Báo giá được lập khi mọi bản đã duyệt.",
    );
    expect(requestSays(quoteRequest({ approvedCount: 1, lineCount: 3 }))).toBe(
      "Đã duyệt 1/3 bản. Báo giá được lập khi mọi bản đã duyệt.",
    );
    expect(requestSays(quoteRequest({ approvedCount: 1, lineCount: 1 }))).toBe(
      "Báo giá sẽ hiện tại trang này để Quý khách xem, chấp nhận hoặc yêu cầu sửa.",
    );
  });

  it("tells the days it was asked for, each delivery's when there are several", () => {
    const none = { desiredDeliveryDate: null, desiredDeliveryDates: [], desiredBatchCount: null };
    expect(wantedDays(quoteRequest(none))).toEqual([]);
    expect(wantedDays(quoteRequest({ ...none, desiredDeliveryDate: "2027-01-20" }))).toEqual([
      "20/01/2027",
    ]);
    expect(
      wantedDays(quoteRequest({ ...none, desiredDeliveryDates: ["2027-01-20", "2027-02-10"] })),
    ).toEqual(["Đợt 1: 20/01/2027", "Đợt 2: 10/02/2027"]);
    expect(
      wantedDays(
        quoteRequest({ ...none, desiredDeliveryDate: "2027-01-20", desiredBatchCount: 3 }),
      ),
    ).toEqual(["20/01/2027", "Chia 3 đợt giao"]);
  });

  it("says one thing of it in a list: what waits for the customer, else how far, else the day", () => {
    const day = { desiredDeliveryDate: "2027-01-20", desiredDeliveryDates: [] };
    expect(
      requestNote(quoteRequest({ ...day, lines: [returned], approvedCount: 0, lineCount: 1 })),
    ).toBe("Quý khách sửa lại 1 bản");
    expect(requestNote(quoteRequest({ ...day, approvedCount: 1, lineCount: 2 }))).toBe(
      "Đã duyệt 1/2 bản",
    );
    expect(requestNote(quoteRequest({ ...day, approvedCount: 1, lineCount: 1 }))).toBe(
      "Ngày giao mong muốn 20/01/2027",
    );
    expect(
      requestNote(
        quoteRequest({
          desiredDeliveryDate: null,
          desiredDeliveryDates: [],
          approvedCount: 1,
          lineCount: 1,
        }),
      ),
    ).toBeNull();
  });
});
