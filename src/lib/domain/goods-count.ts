import { formatNumber } from "@/lib/format/number";

/** "40 thùng (20.000 cái)", the contract's wording; goods counted without cartons say their pieces alone. */
export function cartonsText(cartons: number | null | undefined, pieces: number): string {
  if (cartons == null) return `${formatNumber(pieces)} cái`;
  return `${formatNumber(cartons)} thùng (${formatNumber(pieces)} cái)`;
}

/** "3 mặt hàng · 40 thùng", or pieces when one of them has no cartons. */
export function goodsSummary(
  lines: readonly { cartons?: number | null | undefined; pieces: number }[],
): string {
  const inCartons = lines.every(({ cartons }) => cartons != null);
  const all = lines.reduce((sum, line) => sum + (inCartons ? (line.cartons ?? 0) : line.pieces), 0);
  return `${formatNumber(lines.length)} mặt hàng · ${formatNumber(all)} ${inCartons ? "thùng" : "cái"}`;
}

/** "Ly giấy 12oz và 2 mặt hàng khác": what a list knows of a deal, the first thing in it and how many more. */
export function goodsOfDeal(
  first: string | null | undefined,
  lineCount: number | null | undefined,
): string | null {
  const name = first?.trim();
  if (!name) return lineCount == null ? null : `${formatNumber(lineCount)} mặt hàng`;
  const others = (lineCount ?? 1) - 1;
  return others > 0 ? `${name} và ${formatNumber(others)} mặt hàng khác` : name;
}
