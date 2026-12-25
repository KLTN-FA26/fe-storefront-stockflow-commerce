import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ORDER_PROCESS } from "@/content/pages/order-process";

import { forget, tryPrint } from "../../../home/tried-print";
import { ProcessPage } from "../../process-page";

const { things, phases, holds } = ORDER_PROCESS;
const steps = phases.flatMap((phase) => phase.steps);

afterEach(() => act(forget));

describe("the opening of the process", () => {
  it("leads from every thing on the line to the step it comes from", () => {
    render(<ProcessPage />);
    things.forEach(({ label, step }) => {
      expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", `#${step}`);
      expect(document.getElementById(step)).not.toBeNull();
    });
  });

  it("counts the steps of either side", () => {
    render(<ProcessPage />);
    const yours = steps.filter((step) => step.yours).length;
    expect(screen.getByText(`${yours} bước`)).toBeInTheDocument();
    expect(screen.getByText(`${steps.length - yours} bước`)).toBeInTheDocument();
  });
});

describe("the contract", () => {
  it("is with the customer until there is a name, and then with that name", () => {
    render(<ProcessPage />);
    const buyers = () =>
      screen.getAllByText("BÊN MUA (BÊN B):").map((label) => label.parentElement?.textContent);
    expect(new Set(buyers())).toEqual(new Set(["BÊN MUA (BÊN B): Quý khách"]));
    act(() => tryPrint({ name: "Cà Phê Sáng" }));
    expect(new Set(buyers())).toEqual(new Set(["BÊN MUA (BÊN B): Cà Phê Sáng"]));
  });
});

describe("what holds an order up", () => {
  it("lets the order go on once every cause is done, and stops it again", async () => {
    const user = userEvent.setup();
    render(<ProcessPage />);
    const region = screen.getByRole("region", { name: holds.title });
    for (const { matter, open, done } of holds.items) {
      // With some done and some not, the title is still the one that holds for both.
      expect(within(region).getByRole("heading", { level: 2 })).toHaveTextContent(holds.title);
      await user.click(within(region).getByRole("button", { name: `${matter} ${open}` }));
      expect(
        within(region).getByRole("button", { name: `${matter} ${done}`, pressed: true }),
      ).toBeVisible();
    }
    expect(within(region).getByRole("heading", { level: 2 })).toHaveTextContent(holds.free);
    const first = holds.items[0]!;
    await user.click(within(region).getByRole("button", { name: `${first.matter} ${first.done}` }));
    expect(within(region).getByRole("heading", { level: 2 })).toHaveTextContent(holds.title);
  });
});
