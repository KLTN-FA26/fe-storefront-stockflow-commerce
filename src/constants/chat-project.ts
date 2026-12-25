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
  general: "Trao đổi chung",
  status: "Trạng thái mới nhất",
  waitingQuote: "Đang chờ báo giá",
  closedRequest: "Yêu cầu đã đóng",
  quoteRequest: "Xin báo giá mới",
  /** "Yêu cầu báo giá" from the general conversation: the project is chosen first. */
  chooseProject: "Chọn dự án",
  noProjects: "Chưa có dự án có bản đã duyệt.",
  noDesigns: "Dự án chưa có thiết kế đã duyệt.",
  retry: "Thử lại",
} as const;
