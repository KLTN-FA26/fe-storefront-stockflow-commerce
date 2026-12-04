import { quoteShippingAddresses } from "./customer-addresses";
import { asRecord, fail } from "./design-rows";

import type { MockResult, ProjectQuoteRequestRow } from "./design-rows";

export function readQuoteAddress(
  body: Record<string, unknown>,
): { id: string | null } | { refused: MockResult } {
  const shipping = quoteShippingAddresses();
  const asked = body.deliveryAddressId;
  if (asked != null && !shipping.some((address) => address.addressId === asked))
    return { refused: invalidQuoteAddress() };
  return {
    id:
      typeof asked === "string"
        ? asked
        : (shipping.find((address) => address.defaultAddress)?.addressId ?? null),
  };
}

export const invalidQuoteAddress = () =>
  fail(400, "QUOTE_REQUEST_ADDRESS_INVALID", "Hãy chọn lại địa chỉ giao hàng.", {
    fieldErrors: [
      {
        field: "deliveryAddressId",
        message: "Địa chỉ giao hàng không hợp lệ.",
        code: "ShippingAddress",
      },
    ],
  });

/** Flow audit §3.2, BE askedAgain/choicesAgain, including the ADD ceiling and structured 409. */
export function resolveMockAsked(
  open: ProjectQuoteRequestRow | undefined,
  lines: Array<{
    designId: string;
    cartons: number;
    whenAlreadyAsked?: "REPLACE" | "ADD" | "SEPARATE";
  }>,
): { lines: Array<{ designId: string; cartons: number }> } | { refused: MockResult } {
  const conflicts: Record<string, unknown>[] = [];
  const fieldErrors: Array<{ field: string; message: string; code: string }> = [];
  const resolved = lines.map((line, index) => {
    const now = open?.lines.find((had) => had.designId === line.designId);
    if (!now) return line;
    const sum = now.cartons + line.cartons;
    const field = "lines[" + index + "]";
    if (line.whenAlreadyAsked === "ADD" && sum > 1_000_000) {
      fieldErrors.push({
        field: field + ".cartons",
        message: "Số thùng từ 1 đến 1.000.000.",
        code: "Range",
      });
      return line;
    }
    if (line.whenAlreadyAsked === "ADD") return { ...line, cartons: sum };
    if (
      line.whenAlreadyAsked === "REPLACE" ||
      (!line.whenAlreadyAsked && line.cartons === now.cartons)
    )
      return line;
    conflicts.push({
      index,
      designId: line.designId,
      where: "REQUEST",
      requestId: open?.id,
      cartonsNow: now.cartons,
      cartonsAsked: line.cartons,
      choices: sum <= 1_000_000 ? ["REPLACE", "ADD"] : ["REPLACE"],
      ...(line.whenAlreadyAsked === "SEPARATE" ? { reason: "SAME_ADDRESS_HAS_ONE_REQUEST" } : {}),
    });
    return line;
  });
  if (fieldErrors.length)
    return { refused: fail(400, "VALIDATION_FAILED", "Số thùng không hợp lệ.", { fieldErrors }) };
  if (conflicts.length)
    return {
      refused: fail(
        409,
        "QUOTE_REQUEST_DESIGN_ALREADY_ASKED",
        "Hãy chọn cách xử lý thiết kế đã yêu cầu báo giá.",
        {
          details: { conflicts },
          fieldErrors: lines.flatMap((line, index) =>
            conflicts.some((c) => c.designId === line.designId)
              ? [
                  {
                    field: "lines[" + index + "].whenAlreadyAsked",
                    message: "Chọn cách xử lý.",
                    code: "AlreadyAsked",
                  },
                ]
              : [],
          ),
        },
      ),
    };
  return { lines: resolved };
}

/** Batch field paths are relative to its quoteRequest. */
export function prefixQuoteRefusal(result: MockResult): MockResult {
  const body = asRecord(result.data);
  const errors = Array.isArray(body.fieldErrors)
    ? body.fieldErrors.map(asRecord).map((error) => ({
        ...error,
        field: "quoteRequest." + String(error.field),
      }))
    : [];
  return { ...result, data: { ...body, ...(errors.length ? { fieldErrors: errors } : {}) } };
}
