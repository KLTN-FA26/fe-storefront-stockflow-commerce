// The mock of BE QuoteResponse.batchAmounts (HOP-DONG-API 18/12 §6.7): what each delivery batch of a quote
// comes to, worked out from the lines' cartons per batch, their carton price and surcharge, and the plate fees
// (all in batch 1). Indicative: the payment plan is the contract's.

/** What a line brings to the table: its cartons per batch and its prices. */
export interface MockBatchLine {
  lineNo: number;
  sku: string;
  unitsPerCarton: number;
  batchCartons?: number[];
  /** VND per piece; null while unpriced. */
  unitPrice: number | null;
  cartonSurchargePerCarton?: number;
  taxRate: number;
}

export interface MockBatchAmount {
  batchNo: number;
  deliveryDate?: string;
  cartons: number;
  units: number;
  goods: number;
  surcharge: number;
  plateFees: number;
  tax: number;
  total: number;
  lines: { lineNo: number; sku: string; cartons: number; cartonPrice: number; amount: number }[];
}

/**
 * One row per batch; empty when a line is unpriced or does not say its cartons per batch (an older quote).
 * VAT: each part at its line's rate (plate fees at `plateTaxRate`), half up per part, as BE Vat.of per line.
 */
export function mockBatchAmounts(
  lines: readonly MockBatchLine[],
  plateFees: number,
  plateTaxRate: number,
  deliveryDates: readonly string[] = [],
  vat: (net: number, rate: number) => number,
): MockBatchAmount[] {
  if (lines.length === 0) return [];
  if (lines.some((line) => line.unitPrice === null || !line.batchCartons)) return [];
  const batchCount = Math.max(...lines.map((line) => line.batchCartons?.length ?? 0));
  return Array.from({ length: batchCount }, (_, index) => {
    let goods = 0;
    let surcharge = 0;
    let tax = 0;
    let cartons = 0;
    let units = 0;
    const rows = lines.map((line) => {
      const inBatch = line.batchCartons?.[index] ?? 0;
      const cartonPrice = (line.unitPrice ?? 0) * line.unitsPerCarton;
      const amount = inBatch * cartonPrice;
      const lineSurcharge = inBatch * (line.cartonSurchargePerCarton ?? 0);
      goods += amount;
      surcharge += lineSurcharge;
      tax += vat(amount, line.taxRate) + vat(lineSurcharge, line.taxRate);
      cartons += inBatch;
      units += inBatch * line.unitsPerCarton;
      return { lineNo: line.lineNo, sku: line.sku, cartons: inBatch, cartonPrice, amount };
    });
    const plate = index === 0 ? plateFees : 0;
    tax += vat(plate, plateTaxRate);
    const date = deliveryDates[index];
    return {
      batchNo: index + 1,
      ...(date ? { deliveryDate: date } : {}),
      cartons,
      units,
      goods,
      surcharge,
      plateFees: plate,
      tax,
      total: goods + surcharge + plate + tax,
      lines: rows,
    };
  });
}
