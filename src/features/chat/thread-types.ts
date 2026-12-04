import type { ReactNode } from "react";

export interface ChatThreadProps {
  conversationId: string;
  /**
   * A project conversation's actions; `conversationId` is that conversation, which a quote request
   * sent from it names (BE uses it on a merge ask, flow audit §4.3).
   */
  renderProjectActions?: ((projectId: string, conversationId: string) => ReactNode) | undefined;
  /**
   * "Yêu cầu báo giá" in the general conversation: the project chosen first, then its quote picker;
   * `onSent` names the project the request went to.
   */
  renderGeneralQuote?: ((onSent: (projectId: string) => void) => ReactNode) | undefined;
}
