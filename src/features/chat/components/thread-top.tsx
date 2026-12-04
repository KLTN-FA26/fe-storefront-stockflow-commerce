import { GeneralQuoteRequest } from "./general-quote-request";
import { ProjectDossier } from "./project-dossier";
import { ThreadHeader } from "./thread-header";

import type { ChatThreadProps } from "../thread-types";
import type { ChatConversation } from "../types";

interface ThreadTopProps extends Omit<ChatThreadProps, "conversationId"> {
  conversation: ChatConversation;
  contractOrders: Readonly<Record<string, string>>;
}

/**
 * The thread's header bar: what the conversation is about, then its actions - a project's dossier
 * and quote picker, or in the general conversation "Yêu cầu báo giá" with its project chosen first.
 */
export function ThreadTop({
  conversation,
  contractOrders,
  renderProjectActions,
  renderGeneralQuote,
}: ThreadTopProps) {
  const project = conversation.project;
  return (
    <div className="bg-bg-surface border-border-default border-b px-4 py-3 sm:px-6">
      <ThreadHeader conversation={conversation} contractOrders={contractOrders} />
      {project ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <ProjectDossier projectId={project.id} />
          {renderProjectActions?.(project.id, conversation.id)}
        </div>
      ) : renderGeneralQuote ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <GeneralQuoteRequest renderGeneralQuote={renderGeneralQuote} />
        </div>
      ) : null}
    </div>
  );
}
