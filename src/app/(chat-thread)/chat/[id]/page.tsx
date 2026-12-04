import { ChatWorkspace } from "@/components/storefront/chat-workspace";

export default async function ChatThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChatWorkspace key={id} conversationId={id} />;
}
