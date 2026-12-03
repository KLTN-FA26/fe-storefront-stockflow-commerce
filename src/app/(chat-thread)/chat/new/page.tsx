import { ChatNewScreen, ChatNewTopicScreen } from "@/features/chat";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * `?kind=&id=`: the document the customer opens the conversation about (STORE_ROUTES.chat.about); `attach`, what the
 * linking page wants them to send there; `open=now`,
 * that the conversation is opened at once (STORE_ROUTES.chat.aboutNow); `fresh=1`, a new conversation on a topic
 * of its own, never about a document (STORE_ROUTES.chat.newTopic, chat overhaul D2).
 */
export default async function NewChatPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  if (first(params.fresh) === "1" && params.kind === undefined && params.id === undefined) {
    return <ChatNewTopicScreen />;
  }
  return (
    <ChatNewScreen
      kind={first(params.kind)}
      id={first(params.id)}
      attach={first(params.attach)}
      open={first(params.open)}
    />
  );
}
