// Ported from stockflow-ui/src/constants/storage-keys.ts

export const STORAGE_KEYS = {
  adminProductsConfig: "stockflow:admin:products:config",
  adminPurchaseOrdersConfig: "stockflow:admin:purchase-orders:config",
  adminReceiptsConfig: "stockflow:admin:receipts:config",
  adminInvoicesConfig: "stockflow:admin:invoices:config",
  adminVariantsConfig: "stockflow:admin:variants:config",
  storefrontCart: "stockflow:storefront:cart",
  /** Whether the chat thread's right panel is folded to its rail (desktop). */
  storefrontChatPanelCollapsed: "stockflow:storefront:chat:panel-collapsed",
} as const;
