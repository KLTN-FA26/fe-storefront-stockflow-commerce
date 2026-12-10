export interface Supplier {
  supplierId: string;
  name: string;
}

const missing = "—";

export function getSupplierName(_id: string): string {
  return missing;
}

export function getSupplier(_id: string): Supplier | undefined {
  return undefined;
}

export function getWarehouseName(_id: string): string {
  return missing;
}
