import { describe, expect, it } from "vitest";

import { customerReturnDtoSchema } from "@/lib/returns";
import { beReturn } from "@/lib/returns/__tests__/fixtures";

import { amountText, countText, returnedGoods } from "../goods";
import { historyLabel, returnStanding, returnWay } from "../progress";

const request = (over: Record<string, unknown> = {}) =>
  customerReturnDtoSchema.parse(beReturn(over));
const way = (over: Record<string, unknown> = {}) =>
  returnWay(request(over)).map(({ label, state, detail }) => [label, state, detail]);
const history = (...steps: [string, string][]) =>
  steps.map(([status, day]) => ({ status, occurredAt: `${day}T03:00:00Z` }));

describe("the way of a return", () => {
  it("waits for the approval first, then for the goods", () => {
    expect(way({ status: "REQUESTED", history: history(["REQUESTED", "2026-11-10"]) })).toEqual([
      ["Gửi yêu cầu", "done", "10/11/2026"],
      ["Duyệt", "current", null],
      ["Kho nhận hàng", "todo", null],
      ["Hoàn tiền", "todo", null],
    ]);
    expect(way()).toEqual([
      ["Gửi yêu cầu", "done", "10/11/2026"],
      ["Duyệt", "done", "11/11/2026"],
      ["Kho nhận hàng", "current", null],
      ["Hoàn tiền", "todo", null],
    ]);
  });

  it("stands at the refund from the day the goods are back until it is approved", () => {
    const receivedAt = "2026-11-15T03:00:00Z";
    for (const status of ["RECEIVED", "INSPECTED", "SETTLEMENT_PENDING"]) {
      expect(way({ status, receivedAt }).slice(2)).toEqual([
        ["Kho nhận hàng", "done", "15/11/2026"],
        ["Hoàn tiền", "current", null],
      ]);
    }
    expect(
      way({
        status: "RESOLVED",
        refundedAmount: 129_000,
        receivedAt,
        closedAt: "2026-11-18T03:00:00Z",
      }).at(-1),
    ).toEqual(["Duyệt hoàn tiền", "done", "18/11/2026"]);
  });

  it("ends without a refund where there was none (SF-01)", () => {
    expect(way({ status: "RESOLVED", outcome: "REFUSED" }).at(-1)?.[0]).toBe("Không hoàn tiền");
    expect(way({ status: "RESOLVED", refundedAmount: 0 }).at(-1)?.[0]).toBe("Không hoàn tiền");
  });

  it("shows no step a return never takes: refused, withdrawn, too late, nothing to send back", () => {
    const steps = history(["REQUESTED", "2026-11-10"], ["REJECTED", "2026-11-12"]);
    expect(way({ status: "REJECTED", history: steps })).toEqual([
      ["Gửi yêu cầu", "done", "10/11/2026"],
      ["Từ chối", "done", "12/11/2026"],
    ]);
    expect(
      way({
        status: "CANCELLED",
        history: history(["REQUESTED", "2026-11-10"], ["CANCELLED", "2026-11-11"]),
      }).map(([label]) => label),
    ).toEqual(["Gửi yêu cầu", "Quý khách rút yêu cầu"]);
    expect(way({ status: "CANCELLED" }).map(([label]) => label)).toEqual([
      "Gửi yêu cầu",
      "Duyệt",
      "Quý khách rút yêu cầu",
    ]);
    expect(way({ status: "EXPIRED" }).map(([label]) => label)).toEqual([
      "Gửi yêu cầu",
      "Duyệt",
      "Quá hạn gửi hàng",
    ]);
    expect(
      way({ status: "SETTLEMENT_PENDING", returnRequired: false }).map(([label]) => label),
    ).toEqual(["Gửi yêu cầu", "Duyệt", "Hoàn tiền"]);
  });

  it("says nothing of a state newer than this page", () => {
    expect(way({ status: "SOMETHING_NEW" })).toEqual([]);
  });
});

describe("where a return stands", () => {
  it("asks for a photo while there is none, and for the goods once it is approved", () => {
    expect(returnStanding(request({ status: "REQUESTED", evidence: [] })).says).toEqual([
      "Chưa có ảnh nào. Chúng tôi cần ít nhất một ảnh chụp lỗi để duyệt yêu cầu.",
    ]);
    expect(returnStanding(request()).state).toBe("Gửi hàng về kho chậm nhất 25/11/2026");
    expect(returnStanding(request({ returnDeadline: null })).state).toBe("Gửi hàng về kho");
  });

  it("says what is set off and what is transferred, each only when it is something, and never that it was paid", () => {
    const { state, says } = returnStanding(
      request({ status: "RESOLVED", refundedAmount: 129_000, offsetAmount: 50_000 }),
    );
    // The accountant records the transfer later, on the order (15 §4.5).
    expect(state).toBe("Được hoàn tiền");
    expect(says).toHaveLength(2);
    expect(says[0]).toMatch(/^Trừ 50\.000.* vào đợt thanh toán còn nợ\.$/);
    expect(says[1]).toMatch(/^Kế toán chuyển khoản 129\.000.* cho Quý khách\.$/);
    expect(
      returnStanding(request({ status: "RESOLVED", refundedAmount: 129_000, offsetAmount: 0 }))
        .says,
    ).toHaveLength(1);
  });

  it("tells who withdrew a claim how to ask again, not that it was withdrawn a second time", () => {
    const { state, says } = returnStanding(request({ status: "CANCELLED" }));
    expect(state).toBe("Đã rút");
    expect(says).toEqual(["Vẫn cần trả hàng, Quý khách gửi yêu cầu mới trong hạn trả hàng."]);
  });

  it("answers a refused claim with the reason and the note, and says what becomes of the goods", () => {
    expect(
      returnStanding(
        request({
          status: "RESOLVED",
          outcome: "REFUSED",
          refusalReason: "NOT_DEFECTIVE",
          refusalNote: "Màu đúng mẫu đã duyệt.",
          receivedAt: "2026-11-15T03:00:00Z",
        }),
      ),
    ).toEqual({
      state: "Đã xử lý, không hoàn tiền",
      says: [
        "Lý do: Không phát hiện lỗi.",
        "Màu đúng mẫu đã duyệt.",
        expect.stringContaining("vẫn là của Quý khách"),
      ],
    });
  });

  it("names a step of the history by how it ended, and a new one neutrally", () => {
    expect(historyLabel("RESOLVED", request({ status: "RESOLVED", outcome: "REFUSED" }))).toBe(
      "Đã xử lý, không hoàn tiền",
    );
    expect(historyLabel("RESOLVED", request({ status: "RESOLVED", refundedAmount: 129_000 }))).toBe(
      "Được hoàn tiền",
    );
    expect(historyLabel("SOMETHING_NEW", request())).toBe("Đang cập nhật");
  });
});

describe("how much goes back", () => {
  it("counts in cartons as long as they are whole", () => {
    expect(amountText(2000, 1000)).toBe("2 thùng (2.000 cái)");
    expect(amountText(1500, 1000)).toBe("1.500 cái");
    expect(amountText(1500, null)).toBe("1.500 cái");
  });

  it("adds the goods up in cartons, or in pieces when one of them does not fill its own", () => {
    const [line] = beReturn().lines;
    const both = request({
      lines: [
        { ...line, requestedQuantity: 2000 },
        { ...line, id: "7e7a1111-0000-4000-8000-000000000002", requestedQuantity: 500 },
      ],
    });
    const inCartonsOf = (unitsPerCarton: number) =>
      countText(
        returnedGoods(both, {
          [both.lines[0]!.orderLineId]: { lineId: both.lines[0]!.orderLineId, unitsPerCarton },
        }),
      );
    expect(inCartonsOf(500)).toBe("5 thùng");
    expect(inCartonsOf(1000)).toBe("2.500 cái");
    expect(countText(returnedGoods(both, undefined))).toBe("2.500 cái");
  });
});
