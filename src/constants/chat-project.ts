export const CHAT_PROJECT_QUERY_ROOT = ["chat", "me"] as const;
export const CHAT_PROJECT_API = {
  conversations: "/chat/me/conversations",
  dossier: (projectId: string) => `/chat/me/projects/${encodeURIComponent(projectId)}/dossier`,
} as const;

/**
 * The customer's design projects "Trao đổi chung" offers for a quote: the first page of the BE's
 * largest (100), every status - a closed project still asks over its approved designs.
 */
export const CHAT_QUOTE_PROJECTS_PAGE = { page: 1, size: 100 } as const;

/** The ACTIVE design projects the chat's list offers to start a conversation about: the BE's largest page. */
export const CHAT_INBOX_PROJECTS_PAGE = { page: 1, size: 100, status: "ACTIVE" } as const;

export const CHAT_PROJECT_LABELS = {
  continuing: (title: string) => "Đang tiếp tục cuộc trò chuyện «" + title + "».",
  dismiss: "Đóng thông báo",
  designsError: "Không tải được thiết kế của dự án.",
  waitingQuote: "Đang chờ báo giá",
  closedRequest: "Yêu cầu đã đóng",
  general: "Trao đổi chung",
  projects: "Trao đổi theo dự án",
  /** The inbox's fold of a scope's older conversations, with how many it holds. */
  older: (count: number) => `Cũ (${count})`,
  choose: "Chọn dự án để trao đổi",
  empty: "Chưa có cuộc trao đổi",
  dossier: "Hồ sơ dự án",
  requests: "Yêu cầu báo giá",
  quotes: "Báo giá",
  orders: "Đơn hàng",
  contracts: "Hợp đồng",
  quoteRequest: "Yêu cầu báo giá",
  /** "Yêu cầu báo giá" from the general conversation: the project is chosen first. */
  chooseProject: "Chọn dự án",
  chooseProjectHint: "Yêu cầu báo giá được gửi vào cuộc trò chuyện của dự án bạn chọn.",
  noProjects: "Chưa có dự án nào có thiết kế đã duyệt để yêu cầu báo giá.",
  projectsError: "Không tải được danh sách dự án.",
  retry: "Thử lại",
  loading: "Đang tải…",
  error: "Không tải được hồ sơ dự án.",
  noDocuments: "Chưa có báo giá, hợp đồng hay đơn hàng nào.",
  noDesigns: "Dự án chưa có thiết kế đã duyệt.",
  closed: "Yêu cầu đã đóng",
  closedByStaff: "Sale đã đóng yêu cầu",
  merged: "Đã gộp vào báo giá",
  /** Outcome QUOTED: Sales drew a quote from the request. */
  quoted: "Đã lập báo giá",
  viewQuote: (number: string) => `Xem báo giá ${number}`,
  /** A sent quote Sales took back to change (revisionCause SALES_WITHDRAWN). */
  salesWithdrawn: "Sale đã thu hồi để sửa",
  salesWithdrawnNote: (note: string) => `Lý do: ${note}`,
  request: (count: number) => `Yêu cầu gồm ${count} thiết kế`,
  status: "Trạng thái mới nhất",
  viewCard: "Xem trong chat",
} as const;
