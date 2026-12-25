/** Thẻ "Giao thiếu N thùng" phía khách (P7 §C; 17 §4.16, §5.8; 16 BR-07). */
import { describe, expect, it } from "vitest";

import {
  chosenShortfallLabel,
  chosenShortfallText,
  customerShortfallCardSchema,
  offeredShortfallOptions,
  shortfallReasonText,
  shortfallStatusMeta,
  shortfallThresholdText,
} from "./shortfall-card";

import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

const card = customerShortfallCardSchema.parse(RAW_SHORTFALL);

describe("customerShortfallCardSchema — không lộ dữ liệu nội bộ (16 BR-07)", () => {
  it("bỏ ghi chú nội bộ, tên nhân viên, LPN, sự cố", () => {
    const json = JSON.stringify(card);
    for (const leaked of ["internalNote", "chosenByName", "LPN-0001", "incidentId"]) {
      expect(json).not.toContain(leaked);
    }
  });
  it("hướng lạ bị bỏ; trạng thái lạ → UNKNOWN", () => {
    expect(card.options.map((option) => option.choice)).toEqual([
      "MAKE_UP_WITH_NEXT_BATCH",
      "MAKE_UP_SEPARATE",
      "REDUCE",
    ]);
    expect(customerShortfallCardSchema.parse({ ...RAW_SHORTFALL, status: "X" }).status).toBe(
      "UNKNOWN",
    );
    expect(shortfallStatusMeta("X").label).toBe("Đang cập nhật");
  });
});

describe("hướng xử lý — khách chỉ xem, Sale chốt (GT-43)", () => {
  it("SENT = 'Chờ thống nhất cách xử lý'", () => {
    expect(shortfallStatusMeta("SENT").label).toBe("Chờ thống nhất cách xử lý");
  });
  it("các hướng còn chọn được chỉ hiện khi thẻ chờ Sale xử lý", () => {
    expect(offeredShortfallOptions(card).map((option) => option.choice)).toEqual([
      "MAKE_UP_WITH_NEXT_BATCH",
      "MAKE_UP_SEPARATE",
      "REDUCE",
    ]);
    expect(offeredShortfallOptions({ ...card, status: "ANSWERED" })).toEqual([]);
    expect(
      offeredShortfallOptions({
        ...card,
        options: card.options.map((option) => ({
          ...option,
          available: option.choice !== "MAKE_UP_WITH_NEXT_BATCH",
        })),
      }).map((option) => option.choice),
    ).toEqual(["MAKE_UP_SEPARATE", "REDUCE"]);
  });
  it("nhãn hướng đã chốt có số đợt", () => {
    expect(chosenShortfallLabel({ ...card, choice: "MAKE_UP_WITH_NEXT_BATCH" })).toBe(
      "Giao bù kèm đợt 2",
    );
    expect(chosenShortfallLabel(card)).toBeNull();
  });
  it.each([
    ["SALES", "Chúng tôi đã chọn: Bớt khỏi đơn"],
    ["UNDER_THRESHOLD", "Cách xử lý: Bớt khỏi đơn (trong dung sai của hợp đồng)"],
    ["EXPIRED", "Cách xử lý: Bớt khỏi đơn (đã quá hạn thống nhất)"],
    ["CUSTOMER", "Quý khách đã chọn: Bớt khỏi đơn"],
    [null, "Cách xử lý: Bớt khỏi đơn"],
  ] as const)("ai chốt: %s → %s", (choiceSource, text) => {
    expect(chosenShortfallText({ ...card, choice: "REDUCE", choiceSource })).toBe(text);
  });
  it("chưa chốt → không câu", () => {
    expect(chosenShortfallText(card)).toBeNull();
  });
});

describe("ngưỡng + lý do", () => {
  it("trên / trong ngưỡng / hợp đồng cũ (GT-27)", () => {
    expect(shortfallThresholdText(card)).toMatch(/vượt dung sai/);
    expect(shortfallThresholdText({ ...card, aboveThreshold: false })).toMatch(/được bớt/);
    expect(shortfallThresholdText({ ...card, legacyContract: true })).toBe(
      "Chúng tôi thống nhất với Quý khách cách xử lý phần thiếu.",
    );
  });
  it("lý do chỉ ở mức nhóm: hư / sai hàng / thất lạc", () => {
    expect(shortfallReasonText(["WET", "TORN", "MISSING"])).toBe("hư hỏng, thất lạc");
    expect(shortfallReasonText(["WRONG_ITEM"])).toBe("sai hàng");
    expect(shortfallReasonText(["NEW_CODE"])).toBeNull();
  });
});
