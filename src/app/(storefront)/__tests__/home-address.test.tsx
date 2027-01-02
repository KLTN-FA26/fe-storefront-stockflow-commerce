import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { prerender } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";

import StorefrontLayout from "../layout";
import HomePage from "../page";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

/** The home page in its frame, as the server writes it when it is asked for by this address. */
async function servedAt(pathname: string) {
  navigation.pathname = pathname;
  const { prelude } = await prerender(
    <QueryClientProvider client={new QueryClient()}>
      <StorefrontLayout>
        <HomePage />
      </StorefrontLayout>
    </QueryClientProvider>,
  );
  return new Response(prelude).text();
}

describe("the home page's HTML", () => {
  it("is the same at /index, the name of its file, by which Vercel draws it again every few minutes", async () => {
    const home = await servedAt("/");
    const page = document.createElement("div");
    page.innerHTML = home;
    expect(page.querySelector("main h1")).toHaveTextContent("Ly in thương hiệu");
    expect(await servedAt("/index")).toBe(home);
  });
});
