/** Thẻ "Giao thiếu N thùng" phía khách (P7 §C; 17 §4.16, §5.8; 16 BR-07). */
import { describe, expect, it } from "vitest";

import {
  canChooseShortfall,
  chosenShortfallLabel,
  customerShortfallCardSchema,
  shortfallChoiceInputSchema,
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

describe("chọn hướng (17 §4.16 bước 72, §5.8)", () => {
  it("chỉ thẻ 'Chờ bạn chọn' còn hướng làm được mới chọn được", () => {
    expect(canChooseShortfall(card)).toBe(true);
    expect(canChooseShortfall({ ...card, status: "ANSWERED" })).toBe(false);
    expect(
      canChooseShortfall({
        ...card,
        options: card.options.map((option) => ({ ...option, available: false })),
      }),
    ).toBe(false);
  });
  it("input chỉ nhận hướng còn làm được", () => {
    const options = card.options.map((option) =>
      option.choice === "MAKE_UP_WITH_NEXT_BATCH" ? { ...option, available: false } : option,
    );
    const schema = shortfallChoiceInputSchema({ options });
    expect(schema.safeParse({ choice: "MAKE_UP_WITH_NEXT_BATCH" }).success).toBe(false);
    expect(schema.safeParse({ choice: "MAKE_UP_SEPARATE" }).success).toBe(true);
  });
  it("nhãn hướng đã chọn có số đợt", () => {
    expect(chosenShortfallLabel({ ...card, choice: "MAKE_UP_WITH_NEXT_BATCH" })).toBe(
      "Giao bù kèm đợt 2",
    );
    expect(chosenShortfallLabel(card)).toBeNull();
  });
});

describe("ngưỡng + lý do", () => {
  it("trên / trong ngưỡng / hợp đồng cũ (GT-27)", () => {
    expect(shortfallThresholdText(card)).toMatch(/vượt dung sai/);
    expect(shortfallThresholdText({ ...card, aboveThreshold: false })).toMatch(/được bớt/);
    expect(shortfallThresholdText({ ...card, legacyContract: true })).toBe(
      "Bạn chọn cách xử lý phần thiếu.",
    );
  });
  it("lý do chỉ ở mức nhóm: hư / sai hàng / thất lạc", () => {
    expect(shortfallReasonText(["WET", "TORN", "MISSING"])).toBe("Hư hỏng, Thất lạc");
    expect(shortfallReasonText(["WRONG_ITEM"])).toBe("Sai hàng");
    expect(shortfallReasonText(["NEW_CODE"])).toBeNull();
  });
});
