import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PageStops } from "../page-stops";

const at = vi.hoisted(() => ({ path: "" }));
vi.mock("@/hooks/use-page-path", () => ({ usePagePath: () => at.path }));

describe("PageStops", () => {
  it("leaves the wheel to the browser on the products page", () => {
    at.path = "/san-pham";
    render(<PageStops />);
    // `fireEvent` answers false when a listener has taken the event over.
    expect(fireEvent.wheel(document.body, { deltaY: 100 })).toBe(true);
  });
});
