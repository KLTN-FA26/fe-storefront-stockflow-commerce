import { ChatOpening } from "@/components/storefront/chat-workspace";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Resolve documents to their project conversation; legacy fresh links use general chat. */
export default async function NewChatPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return (
    <ChatOpening
      kind={first(params.kind)}
      id={first(params.id)}
      attach={first(params.attach)}
      open={first(params.open)}
      delivery={first(params.delivery)}
      day={first(params.day)}
    />
  );
}
