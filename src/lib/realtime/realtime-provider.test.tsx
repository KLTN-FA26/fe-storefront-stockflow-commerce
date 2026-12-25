import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi, type Mock } from "vitest";

import type { IFrame, StompConfig } from "@stomp/stompjs";

import { useAuthStore } from "@/lib/auth/auth-store";
import { signIn, signOut } from "@/test/render";

import {
  RealtimeProvider,
  useRealtimeConnected,
  useRealtimeSubscription,
} from "./realtime-provider";
import { RealtimeConnection } from "./stomp-connection";

/** stompjs stood in for: whether it was loaded, and each client it made. */
const stomp = vi.hoisted(() => ({
  loads: 0,
  clients: [] as Array<{
    config: StompConfig;
    activate: Mock;
    deactivate: Mock;
    subscribe: Mock;
  }>,
}));
vi.mock("@stomp/stompjs", () => {
  stomp.loads += 1;
  return {
    Client: class {
      activate = vi.fn();
      deactivate = vi.fn(async () => undefined);
      subscribe = vi.fn(() => ({ unsubscribe: vi.fn() }));
      constructor(readonly config: StompConfig) {
        stomp.clients.push(this);
      }
    },
  };
});

function Probe() {
  useRealtimeSubscription("/topic/a", () => undefined);
  return <p>{useRealtimeConnected() ? "live" : "polling"}</p>;
}

/** Long enough for a dynamic import that was asked for to have come in. */
const settled = () =>
  act(async () => {
    await import("./stomp-socket");
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

afterEach(() => {
  vi.restoreAllMocks();
  signOut();
  stomp.clients.length = 0;
});

describe("RealtimeProvider", () => {
  it("opens no socket without NEXT_PUBLIC_WS_URL: everything stays on polling", () => {
    render(
      <RealtimeProvider enabled url="">
        <Probe />
      </RealtimeProvider>,
    );
    expect(screen.getByText("polling")).toBeInTheDocument();
  });

  it("loads the STOMP library with the session, not with the page, and follows the session through a visit", async () => {
    render(
      <RealtimeProvider enabled url="ws://test/ws">
        <Probe />
      </RealtimeProvider>,
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(stomp.loads).toBe(0);

    act(() => signIn());
    await waitFor(() => expect(stomp.clients).toHaveLength(1));
    const [client] = stomp.clients;
    expect(client?.activate).toHaveBeenCalledTimes(1);
    expect(client?.config).toMatchObject({
      brokerURL: "ws://test/ws",
      connectHeaders: { Authorization: "Bearer token" },
    });
    expect(screen.getByText("polling")).toBeInTheDocument();

    act(() => client?.config.onConnect?.({} as IFrame));
    expect(screen.getByText("live")).toBeInTheDocument();
    expect(client?.subscribe).toHaveBeenCalledWith("/topic/a", expect.any(Function));

    act(() => signOut());
    expect(screen.getByText("polling")).toBeInTheDocument();
    expect(client?.deactivate).toHaveBeenCalledTimes(1);
    await settled();
    expect(stomp.clients).toHaveLength(1); // nothing connects again without a session
  });

  it("connects nothing when the customer signs out while the library is still loading", async () => {
    render(
      <RealtimeProvider enabled url="ws://test/ws">
        <Probe />
      </RealtimeProvider>,
    );
    act(() => signIn());
    act(() => signOut());
    await settled();
    expect(stomp.clients).toHaveLength(0);
  });

  it("reconnects with the new token after a new sign-in", () => {
    const connection = new RealtimeConnection({
      url: "ws://test/ws",
      getToken: () => null,
      socketFactory: vi.fn(),
    });
    const tokenChanged = vi.spyOn(connection, "tokenChanged");
    render(
      <RealtimeProvider enabled connection={connection}>
        <Probe />
      </RealtimeProvider>,
    );
    act(() => signIn());
    expect(tokenChanged).toHaveBeenCalledTimes(1);
    act(() => useAuthStore.setState({ user: null }));
    expect(tokenChanged).toHaveBeenCalledTimes(1); // the token did not change
  });
});
