import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { backdropOf, usePaperColours } from "../components/studio/use-paper-colours";
import type { CustomizationTemplate, Hex } from "../engine";
import { cup12oz } from "../engine/__tests__/fixtures";
import { relativeLuminance } from "../engine/document/luminance";
import { renderArtworkPanel } from "./artwork-harness";

const cupOf = (material: string): CustomizationTemplate => ({
  ...cup12oz,
  model: { ...cup12oz.model, material } as CustomizationTemplate["model"],
});
const contrast = (a: Hex, b: Hex) => {
  const [dark, light] = [relativeLuminance(a), relativeLuminance(b)].toSorted((x, y) => x - y);
  return (light! + 0.05) / (dark! + 0.05);
};

function Sheet() {
  return <output>{usePaperColours().BODY ?? "white"}</output>;
}

describe("what a product is seen against", () => {
  it.each(["pet-clear", "pp"])("a cup of %s has a ground that black and white ink show on", (m) => {
    const ground = backdropOf(cupOf(m))!;
    expect(contrast(ground, "#000000")).toBeGreaterThan(4.5);
    expect(contrast(ground, "#ffffff")).toBeGreaterThan(2);
  });

  it("its sheet lies on the same ground as its 3D view", () => {
    renderArtworkPanel(<Sheet />, { template: cupOf("pet-clear") });
    expect(screen.getByRole("status")).toHaveTextContent(backdropOf(cupOf("pet-clear"))!);
  });

  it("a paper cup needs none: it hides what is behind it", () => {
    expect(backdropOf(cup12oz)).toBeNull();
  });
});

describe("the sheet of a product whose 3D file cannot be read", () => {
  afterEach(() => void vi.unstubAllGlobals());

  it.each([
    ["paper-white", "#f7f6f3"],
    ["kraft", "#b4875a"],
    ["a-material-of-later", "#f7f6f3"],
  ])("%s: has the colour of the model that stands in for it", async (material, colour) => {
    const fetchFile = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    vi.stubGlobal("fetch", fetchFile);
    renderArtworkPanel(<Sheet />, {
      template: cupOf(material),
      model3d: { url: `/${material}.glb`, surfaces: [] },
    });
    await waitFor(() => expect(fetchFile).toHaveBeenCalled());
    expect(screen.getByRole("status")).toHaveTextContent(colour);
  });
});
