/**
 * Storefront routes — same pattern as ADMIN_ROUTES but for (storefront) group.
 */

/**
 * The documents a customer may open a conversation about (BE chat ContextKind, the customer's subset). The storefront
 * opens a chat about a VARIANT (kltn-docs 16, chốt 2026-12-02); PRODUCT stays for older conversations.
 */
export type ChatContextKind =
  | "PRODUCT"
  | "VARIANT"
  | "CUSTOMER_SKU"
  | "DESIGN"
  | "DESIGN_PROJECT"
  | "QUOTE"
  | "ORDER"
  | "CONTRACT";

/**
 * What the page that sent the customer to the chat wants them to send there. `pdf`: the signed copy of the contract
 * the conversation is about. The thread shows a prompt with a button that opens the file picker; a browser opens a
 * picker only on a click, so the page never opens it by itself.
 */
export const CHAT_ATTACH_INTENTS = ["pdf"] as const;
export type ChatAttachIntent = (typeof CHAT_ATTACH_INTENTS)[number];

const attachQuery = (attach: ChatAttachIntent | undefined, joiner: "?" | "&") =>
  attach ? `${joiner}attach=${attach}` : "";

export const APP_ROUTES = {
  home: "/",
  login: "/login",
  /** The invitation e-mail's page (BE `stockflow.customer.portal-activation-url`); the token follows in `#token=`. */
  activate: "/portal/activate",
  /** "Quên mật khẩu?": the customer asks for a reset link by e-mail (HOP-DONG-API-B §B1). */
  forgotPassword: "/portal/forgot-password",
  /** The reset e-mail's page (BE `PASSWORD_RESET_URL`); the token follows in `#token=`. */
  resetPassword: "/portal/reset-password",
  /**
   * "Mở tài khoản doanh nghiệp / Yêu cầu tư vấn" (KE-HOACH sales owner §10.3, channel B): a business that is not a
   * customer leaves its details as a lead for Sales. Public: there is no self sign-up.
   */
  openAccount: "/mo-tai-khoan",
} as const;

export const STORE_ROUTES = {
  catalog: {
    list: "/catalog",
    /** The sizes of one kind of goods, by the place it has on the public page of the products (`productAnchor`). */
    kind: (anchor: string) => `/catalog?kind=${anchor}`,
    /** A variant's page (kltn-docs 13 chốt lại 2026-12-02): the storefront shows variants, not products. */
    detail: (slug: string) => `/catalog/variants/${slug}`,
    search: "/search",
  },
  design: {
    new: "/design/new",
    /** The launcher for a variant, by its storefront slug (kltn-docs 13 chốt lại 2026-12-02). */
    newFor: (
      variantSlug: string,
      projectId?: string | null,
      choice?: { methodCode: string; layout: string } | null,
    ) =>
      `/design/new?variant=${encodeURIComponent(variantSlug)}${projectId ? `&project=${encodeURIComponent(projectId)}` : ""}${choice ? `&method=${encodeURIComponent(choice.methodCode)}&layout=${encodeURIComponent(choice.layout)}` : ""}`,
    detail: (id: string) => `/design/${id}`,
    projects: "/design/projects",
    project: (id: string) => `/design/projects/${id}`,
    /**
     * The project page with the ask for a quote open at once ("Xin báo giá" on a design, UX round 3 K3), over that
     * design when it is named. What was asked is followed among the quotes (`account.quotes`), not here.
     */
    projectQuote: (id: string, designId?: string) =>
      `/design/projects/${id}?ask=quote${designId ? `&design=${encodeURIComponent(designId)}` : ""}`,
  },
  /**
   * The print samples to approve per SKU (D137). The BE's permission route, its bell notice and its e-mail link all name
   * `/my-designs/print-samples?round={id}`: change it together with the BE.
   */
  printSamples: {
    list: "/my-designs/print-samples",
    round: (roundId: string) => `/my-designs/print-samples?round=${encodeURIComponent(roundId)}`,
  },
  chat: {
    list: "/chat",
    /** A project's conversation, as the list opens it: the chat home resolves the current one. */
    project: (projectId: string) => `/chat?projectId=${encodeURIComponent(projectId)}`,
    detail: (id: string, attach?: ChatAttachIntent) => `/chat/${id}${attachQuery(attach, "?")}`,
    /**
     * Opens, or reuses, a conversation about one of the customer's own documents (BE C1: the only
     * way a customer attaches a context, BR-02). The chat page reads `kind`, `id` and `attach`.
     */
    about: (kind: ChatContextKind, id: string, attach?: ChatAttachIntent) =>
      `/chat/new?kind=${kind}&id=${encodeURIComponent(id)}${attachQuery(attach, "&")}`,
    /**
     * `about` one delivery of an order: the message box opens with "Về lần giao 2 ngày 24/12/2026: " written in it, for the
     * customer to go on from. `day` is a plain day (`2026-12-24`).
     */
    aboutDelivery: (orderId: string, delivery: number, day: string | null) =>
      `/chat/new?kind=ORDER&id=${encodeURIComponent(orderId)}&delivery=${delivery}${day ? `&day=${day}` : ""}`,
    /**
     * `about`, but the conversation is opened at once (no first message asked for) and the customer
     * lands in its thread: for a page whose action already put a card there, such as a quote
     * request (kltn-docs 12 §4.11, 16 §4.2 step 5).
     */
    aboutNow: (kind: ChatContextKind, id: string) =>
      `/chat/new?kind=${kind}&id=${encodeURIComponent(id)}&open=now`,
    /**
     * "Chat tư vấn" about nothing in particular: continues the newest open general conversation, or opens one
     * (BE `reused`, chat overhaul D2).
     */
    new: "/chat/new",
    /** "Cuộc trò chuyện mới": always a new general conversation, with a subject (chat overhaul D2, `fresh: true`). */
    /** A conversation "Chat tư vấn" continued instead of opening one: the thread says so once (D2). */
    continued: (id: string) => `/chat/${id}?continued=1`,
  },
  account: {
    home: "/account",
    profile: "/account/profile",
    orders: {
      list: "/account/orders",
      detail: (id: string) => `/account/orders/${id}`,
      /** Mở yêu cầu trả hàng cho đơn đã giao (kltn-docs 17 §4.10). */
      newReturn: (id: string) => `/account/orders/${id}/return`,
      /** "Đặt lại": the order read as new quote requests, one per design project (HOP-DONG-API-B §B6). */
      reorder: (id: string) => `/account/orders/${id}/reorder`,
    },
    returns: {
      list: "/account/returns",
      detail: (id: string) => `/account/returns/${id}`,
    },
    /** What the customer asked to be quoted, and the quotes Sales sent (kltn-docs 14, WF-02 D2). */
    quotes: {
      list: "/account/quotes",
      ofProject: (projectId: string) =>
        `/account/quotes?projectId=${encodeURIComponent(projectId)}`,
      detail: (id: string) => `/account/quotes/${id}`,
      /** One request, until its quote is there. The BE gives a request only among those of its project. */
      request: (projectId: string, id: string) => `/account/quotes/requests/${projectId}/${id}`,
    },
    /** The customer's installments to pay, overdue and due first (SF-UX-39). */
    payments: "/account/payments",
    invoices: "/account/invoices",
    /**
     * The customer's credit requests (BE PR #490). The detail is `/credit-requests/{id}` — the link the "đề nghị đã có
     * kết quả" notification carries; change it together with the BE.
     */
    creditRequest: (id: string) => `/credit-requests/${encodeURIComponent(id)}`,
    addresses: "/account/addresses",
    security: "/account/security",
  },
} as const;
