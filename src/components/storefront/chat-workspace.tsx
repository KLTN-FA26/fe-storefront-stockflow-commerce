"use client";

import { ChatThreadScreen } from "@/features/chat";
import { ChatHome } from "@/features/chat/components/chat-home";
import { GeneralChatQuotePicker } from "@/features/product-design/components/general-chat-quote-picker";
import { ProjectChatQuotePicker } from "@/features/product-design/components/project-chat-quote-picker";

const projectActions = (projectId: string, conversationId: string) => (
  <ProjectChatQuotePicker projectId={projectId} conversationId={conversationId} />
);
/** The general conversation's "Yêu cầu báo giá": the project first, then the same picker. */
const generalQuote = (onSent: (projectId: string) => void) => (
  <GeneralChatQuotePicker onSent={onSent} />
);
export function ChatWorkspace({ conversationId }: { conversationId?: string }) {
  return conversationId ? (
    <ChatThreadScreen
      conversationId={conversationId}
      renderProjectActions={projectActions}
      renderGeneralQuote={generalQuote}
    />
  ) : (
    <ChatHome renderProjectActions={projectActions} />
  );
}
