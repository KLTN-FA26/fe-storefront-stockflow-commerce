/**
 * The demo customer's bell (BE SCRUM-147 inbox): one notice per step that waits for them, each linking where they act -
 * a print sample to answer (category PRINT_SAMPLE, the round as `sourceId`), a quote sent, a contract to sign and a
 * supplementary quote to accept. Category, texts, link, source and ids are as the BE posts them
 * (SalesDocumentNotificationListener, the `inbox.customer*.sent.*` texts of messages_vi.properties): a quote links to
 * `/account/quotes/{id}`, a contract to its order's `/account/orders/{id}` with the contract as `sourceId`.
 */
import { mockInstallmentId, MOCK_REVIEW_ORDER_ID } from "./installments";
import { MOCK_PENDING_CONTRACT_ORDER_ID } from "./orders";
import { MOCK_SAMPLE_ROUND_IDS } from "./print-samples-seed";
import { MOCK_QUOTE_IDS } from "./wf02";

/** The supplementary quote QT-20260905-9001-BS1 of the order awaiting its contract (mock-fixtures/quotes.ts). */
export const MOCK_SUPPLEMENT_QUOTE_ID = "5a1e0000-0000-4000-8000-000000000009";

/** The SENT contract HD-20260910-900001-1 of that order (mock-fixtures/contracts.ts `mockSentContract`). */
const MOCK_SENT_CONTRACT_ID = "c0a70000-0000-4000-8000-000000000001";

/** A notice as BE UserNotificationResponse sends it. */
export interface MockNotification {
  id: string;
  category: string;
  severity: "INFO" | "WARN" | "CRITICAL";
  title: string;
  body?: string;
  link: string | null;
  sourceType?: string;
  sourceId?: string;
  createdAt: string;
  readAt?: string;
  read: boolean;
}

const id = (n: number) => `5a1e7700-0000-4000-8000-${String(n).padStart(12, "0")}`;
const HOUR = 3_600_000;

/** Newest first: what waits for the customer, unread; one older notice already read. */
export function seedMockCustomerNotifications(now: Date = new Date()): MockNotification[] {
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR).toISOString();
  return [
    {
      id: id(6),
      category: "PAYMENT_REMINDER",
      severity: "WARN",
      title: "Đến hạn thanh toán",
      body: "Hợp đồng HD-20261007-000431-1, đợt 1: còn 14.904.000 ₫.",
      link: "/account/payments?installment=" + mockInstallmentId(MOCK_REVIEW_ORDER_ID, 1),
      sourceType: "INSTALLMENT",
      sourceId: mockInstallmentId(MOCK_REVIEW_ORDER_ID, 1),
      createdAt: at(0),
      read: false,
    },
    {
      id: id(1),
      category: "PRINT_SAMPLE",
      severity: "WARN",
      title: "Mẫu in lần 2 đang chờ Quý khách duyệt",
      body: "Xem ảnh mẫu Ly kraft cà phê nóng và Ly trà trái cây, rồi duyệt hoặc yêu cầu in lại.",
      // BE SampleRoundNotificationListener / SampleRoundEmailComposer.link: the print-sample page of the round.
      link: `/my-designs/print-samples?round=${MOCK_SAMPLE_ROUND_IDS.waiting}`,
      sourceType: "PRINT_SAMPLE_ROUND",
      sourceId: MOCK_SAMPLE_ROUND_IDS.waiting,
      createdAt: at(1),
      read: false,
    },
    {
      id: id(2),
      category: "QUOTE",
      severity: "INFO",
      title: "Báo giá bổ sung QT-20260905-9001-BS1 đang chờ Quý khách trả lời",
      body: "Sale đã gửi Quý khách báo giá bổ sung QT-20260905-9001-BS1, thay đổi đơn hàng của Quý khách. Mở báo giá để chấp nhận hoặc yêu cầu chỉnh sửa.",
      link: `/account/quotes/${MOCK_SUPPLEMENT_QUOTE_ID}`,
      sourceType: "QUOTE",
      sourceId: MOCK_SUPPLEMENT_QUOTE_ID,
      createdAt: at(3),
      read: false,
    },
    {
      id: id(3),
      category: "SALES_CONTRACT",
      severity: "INFO",
      title: "Hợp đồng HD-20260910-900001-1 của đơn SO-20260910-900001 đang chờ Quý khách ký",
      body: "Sale đã gửi Quý khách hợp đồng HD-20260910-900001-1 của đơn SO-20260910-900001 để ký. Mở đơn hàng để xem và ký hợp đồng.",
      link: `/account/orders/${MOCK_PENDING_CONTRACT_ORDER_ID}`,
      sourceType: "SALES_CONTRACT",
      sourceId: MOCK_SENT_CONTRACT_ID,
      createdAt: at(26),
      read: false,
    },
    {
      id: id(4),
      category: "QUOTE",
      severity: "INFO",
      title: "Báo giá QT-20261118-0105 đang chờ Quý khách trả lời",
      body: "Sale đã gửi Quý khách báo giá QT-20261118-0105. Mở báo giá để chấp nhận hoặc yêu cầu chỉnh sửa.",
      link: `/account/quotes/${MOCK_QUOTE_IDS.sent}`,
      sourceType: "QUOTE",
      sourceId: MOCK_QUOTE_IDS.sent,
      createdAt: at(30),
      readAt: at(28),
      read: true,
    },
  ];
}
