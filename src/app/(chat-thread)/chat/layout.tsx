import { Suspense } from "react";

import { ChatInbox } from "@/components/storefront/chat-inbox";
import { ChatPictures } from "@/components/storefront/chat-pictures";
import { ChatShell } from "@/features/chat/components/chat-shell";
import { ConversationListSkeleton } from "@/features/chat/components/chat-skeletons";

import type { ReactNode } from "react";

/** Every chat page shares the conversation list on the left (a messaging app, not a page per step). */
export default function ChatLayout({ children }: { children: ReactNode }) {
  return (
    <ChatPictures>
      <ChatShell
        inbox={
          // nuqs reads the list's page: Suspense keeps the rest of the route static.
          <Suspense fallback={<ConversationListSkeleton />}>
            <ChatInbox />
          </Suspense>
        }
      >
        {children}
      </ChatShell>
    </ChatPictures>
  );
}
