/**
 * The real socket: stompjs behind the small `RealtimeSocket` the connection drives. The only file that imports the
 * library, and imported by nothing but `import()` (`stomp-connection.ts`): a visitor with no session never downloads it.
 */

import { Client } from "@stomp/stompjs";

import type { RealtimeSocketFactory } from "./stomp-connection";

export const STOMP_HEARTBEAT_MS = 10_000;

export const createStompSocket: RealtimeSocketFactory = (url, token, handlers) => {
  const client = new Client({
    brokerURL: url,
    connectHeaders: { Authorization: `Bearer ${token}` },
    heartbeatIncoming: STOMP_HEARTBEAT_MS,
    heartbeatOutgoing: STOMP_HEARTBEAT_MS,
    reconnectDelay: 0, // reconnects are ours: a fresh token for each, with backoff
    onConnect: () => handlers.onConnect(),
    onStompError: (frame) => handlers.onStompError({ headers: frame.headers, body: frame.body }),
    onWebSocketClose: () => handlers.onWebSocketClose(),
  });
  return {
    activate: () => client.activate(),
    deactivate: () => client.deactivate(),
    subscribe: (destination, onBody) =>
      client.subscribe(destination, (message) => onBody(message.body)),
  };
};
