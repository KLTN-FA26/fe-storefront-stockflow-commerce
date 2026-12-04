import { ChatNewScreen } from "@/features/chat";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Resolve documents to their project conversation; legacy fresh links use general chat. */
export default async function NewChatPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <ChatNewScreen
      kind={first(params.kind)}
      id={first(params.id)}
      attach={first(params.attach)}
      open={first(params.open)}
    />
  );
}
