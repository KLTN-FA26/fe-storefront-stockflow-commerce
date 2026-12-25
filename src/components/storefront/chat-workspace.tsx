"use client";

import { CHAT_INBOX_PROJECTS_PAGE } from "@/constants/chat-project";

import { ChatNewScreen, ChatThreadScreen } from "@/features/chat";
import { ChatHome } from "@/features/chat/components/chat-home";
import { useProjects } from "@/features/product-design";
import { GeneralChatQuotePicker } from "@/features/product-design/components/general-chat-quote-picker";
import { ProjectChatQuotePicker } from "@/features/product-design/components/project-chat-quote-picker";

import type { ChatNewScreenProps } from "@/features/chat/components/use-chat-entry";

const projectActions = (projectId: string, conversationId: string) => (
  <ProjectChatQuotePicker projectId={projectId} conversationId={conversationId} />
);
/** The general conversation's "Yêu cầu báo giá": the project first, then the same picker. */
const generalQuote = (onSent: (projectId: string) => void) => (
  <GeneralChatQuotePicker onSent={onSent} />
);

/** The customer's design projects, for an opening screen to offer; without them it is still a place to write. */
const useProjectsToTalkAbout = () => useProjects(CHAT_INBOX_PROJECTS_PAGE).data?.items ?? [];

/** `/chat/new`: a talk not begun yet, about nothing or about the document the customer comes from. */
export function ChatOpening(props: ChatNewScreenProps) {
  return <ChatNewScreen {...props} projects={useProjectsToTalkAbout()} />;
}

function ChatStart() {
  return (
    <ChatHome
      projects={useProjectsToTalkAbout()}
      renderProjectActions={projectActions}
      renderGeneralQuote={generalQuote}
    />
  );
}

export function ChatWorkspace({ conversationId }: { conversationId?: string }) {
  return conversationId ? (
    <ChatThreadScreen
      conversationId={conversationId}
      renderProjectActions={projectActions}
      renderGeneralQuote={generalQuote}
    />
  ) : (
    <ChatStart />
  );
}
