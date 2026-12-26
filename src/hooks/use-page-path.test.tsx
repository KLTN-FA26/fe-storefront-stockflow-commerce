import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { usePagePath } from "./use-page-path";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

it.each([
  ["/", "/"],
  ["/index", "/"],
  ["/san-pham", "/san-pham"],
  ["/account/orders", "/account/orders"],
])("reads %s as %s", (asked, page) => {
  navigation.pathname = asked;
  expect(renderHook(() => usePagePath()).result.current).toBe(page);
});
