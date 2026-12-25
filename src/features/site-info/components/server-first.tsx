import { Suspense, type ReactNode } from "react";

import { canReadOnServer } from "../server";

interface ServerFirstProps<T> {
  read: () => Promise<T | null>;
  /** The finished block; null when what was read does not fill it. */
  draw: (data: T) => ReactNode;
  /** The same block reading for itself in the browser. */
  live: ReactNode;
  /** What holds its place there until it has read. */
  loading: ReactNode;
}

/**
 * A block of a public page, drawn on the server from what the server read: its words are in the page's HTML and nothing
 * flashes or moves when the page wakes up. Where the server has nothing to draw from - no back end configured, one that
 * did not answer while the page was made, the mock, whose answers live in the browser - the block reads for itself in
 * the browser instead, and says so there when that fails too.
 *
 * The server's read has no Suspense boundary of its own: React may write such a boundary's content at the end of the
 * document, hidden until a script puts it in place, and the point is that the words are simply there.
 */
export function ServerFirst<T>({ read, draw, live, loading }: ServerFirstProps<T>) {
  const fallback = <Suspense fallback={loading}>{live}</Suspense>;
  return canReadOnServer() ? <Drawn read={read} draw={draw} fallback={fallback} /> : fallback;
}

async function Drawn<T>({
  read,
  draw,
  fallback,
}: Pick<ServerFirstProps<T>, "read" | "draw"> & { fallback: ReactNode }) {
  const data = await read();
  return (data === null ? null : draw(data)) ?? fallback;
}
