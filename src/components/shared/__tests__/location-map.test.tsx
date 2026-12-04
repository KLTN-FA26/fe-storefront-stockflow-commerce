import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import goongjs from "@goongmaps/goong-js";
import { connection } from "next/server";

import { goongFake } from "@/test/goong-js-fake";

import { GoongMapKey } from "../GoongMapKey";
import { LocationMap } from "../LocationMap";
import { MapKeyProvider } from "../MapKeyProvider";

vi.mock("@goongmaps/goong-js", () => import("@/test/goong-js-fake"));
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));

const SAIGON = { latitude: 10.774312, longitude: 106.703488 };
const HANOI = { latitude: 21.024772, longitude: 105.856934 };

const pinShown = () => screen.findByRole("img", { name: "Ghim vị trí" });

beforeEach(() => goongFake.reset());
afterEach(() => vi.unstubAllEnvs());

describe("LocationMap", () => {
  it("renders nothing without a key or without a point", () => {
    const { rerender, container } = render(<LocationMap apiKey="" point={SAIGON} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<LocationMap apiKey="test-key" point={null} />);
    expect(container).toBeEmptyDOMElement();
    expect(goongFake.maps).toHaveLength(0);
  });

  it("shows a labelled map with the pin on the point", async () => {
    render(<LocationMap apiKey="test-key" point={SAIGON} />);
    expect(screen.getByRole("region", { name: "Bản đồ vị trí" })).toBeInTheDocument();
    await pinShown();
    expect(goongjs.accessToken).toBe("test-key");
    expect(goongFake.map().center).toEqual([SAIGON.longitude, SAIGON.latitude]);
    expect(goongFake.pin().lngLat).toEqual([SAIGON.longitude, SAIGON.latitude]);
    expect(goongFake.pin().draggable).toBe(false);
  });

  it("flies to a new point and moves the pin there", async () => {
    const { rerender } = render(<LocationMap apiKey="test-key" point={SAIGON} />);
    await pinShown();
    rerender(<LocationMap apiKey="test-key" point={HANOI} />);
    expect(goongFake.map().flyTo).toHaveBeenCalledWith(
      expect.objectContaining({ center: [HANOI.longitude, HANOI.latitude] }),
    );
    expect(goongFake.pin().lngLat).toEqual([HANOI.longitude, HANOI.latitude]);
    expect(goongFake.maps).toHaveLength(1);
  });

  it("reports a dragged pin and does not fly to the point it was dragged to", async () => {
    const onPinMove = vi.fn(() => true);
    const { rerender } = render(
      <LocationMap apiKey="test-key" point={SAIGON} draggable onPinMove={onPinMove} />,
    );
    await pinShown();
    expect(goongFake.pin().draggable).toBe(true);
    act(() => goongFake.pin().drag(10.78, 106.7));
    expect(onPinMove).toHaveBeenCalledWith({ latitude: 10.78, longitude: 106.7 });
    rerender(
      <LocationMap
        apiKey="test-key"
        point={{ latitude: 10.78, longitude: 106.7 }}
        draggable
        onPinMove={onPinMove}
      />,
    );
    expect(goongFake.map().flyTo).not.toHaveBeenCalled();
  });

  it("puts the pin back when the drag is refused", async () => {
    render(<LocationMap apiKey="test-key" point={SAIGON} draggable onPinMove={() => false} />);
    await pinShown();
    act(() => goongFake.pin().drag(48.85, 2.35));
    expect(goongFake.pin().lngLat).toEqual([SAIGON.longitude, SAIGON.latitude]);
  });

  it("hides itself without WebGL", async () => {
    goongFake.supported = false;
    render(<LocationMap apiKey="test-key" point={SAIGON} />);
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Bản đồ vị trí" })).not.toBeInTheDocument(),
    );
    expect(goongFake.maps).toHaveLength(0);
  });

  it("hides itself when the map fails before loading, e.g. a refused key", async () => {
    render(<LocationMap apiKey="test-key" point={SAIGON} />);
    await pinShown();
    act(() => goongFake.map().emit("error"));
    expect(screen.queryByRole("region", { name: "Bản đồ vị trí" })).not.toBeInTheDocument();
  });

  it("removes the map when unmounted", async () => {
    const { unmount } = render(<LocationMap apiKey="test-key" point={SAIGON} />);
    await pinShown();
    const map = goongFake.map();
    unmount();
    expect(map.remove).toHaveBeenCalled();
  });
});

describe("the map key handed down by the page", () => {
  it("shows the map with the key of MapKeyProvider", async () => {
    render(
      <MapKeyProvider mapKey="page-key">
        <LocationMap point={SAIGON} />
      </MapKeyProvider>,
    );
    await pinShown();
    expect(goongjs.accessToken).toBe("page-key");
  });

  it("shows no map without a provider or with an empty key", () => {
    const { container, rerender } = render(<LocationMap point={SAIGON} />);
    expect(container).toBeEmptyDOMElement();
    rerender(
      <MapKeyProvider mapKey="">
        <LocationMap point={SAIGON} />
      </MapKeyProvider>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("reads GOONG_MAPTILES_KEY on the server, per request (GoongMapKey)", async () => {
    vi.stubEnv("GOONG_MAPTILES_KEY", "server-key");
    render(await GoongMapKey({ children: <LocationMap point={SAIGON} /> }));
    expect(connection).toHaveBeenCalled();
    await pinShown();
    expect(goongjs.accessToken).toBe("server-key");
  });

  it("hides the map when GOONG_MAPTILES_KEY is unset (GoongMapKey)", async () => {
    vi.stubEnv("GOONG_MAPTILES_KEY", "");
    const { container } = render(await GoongMapKey({ children: <LocationMap point={SAIGON} /> }));
    expect(container).toBeEmptyDOMElement();
  });
});
