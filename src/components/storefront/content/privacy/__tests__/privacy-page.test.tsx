import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PRIVACY } from "@/content/pages/privacy";

import { PrivacyPage } from "../../privacy-page";

vi.mock("next/navigation", () => ({ usePathname: () => "/bao-mat" }));

const section = (id: string) => document.getElementById(id) as HTMLElement;

describe("PrivacyPage", () => {
  it("has one title, and a heading of the second rank for each part", () => {
    render(<PrivacyPage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(PRIVACY.title);
    const { account, notes, services, verification } = PRIVACY;
    for (const { id, title } of [account, ...notes, services, verification]) {
      expect(within(section(id)).getByRole("heading", { level: 2, name: title })).toBeVisible();
    }
  });

  it("keeps the addresses other pages and older links lead to", () => {
    render(<PrivacyPage />);
    for (const id of [
      "form-mo-tai-khoan",
      "trong-tai-khoan",
      "khi-ky",
      "nhat-ky",
      "dich-vu-ngoai",
      "trang-xac-minh",
    ]) {
      expect(section(id), id).toBeInTheDocument();
    }
  });

  it("gives every kind of data its purpose, and claims no number of them", () => {
    render(<PrivacyPage />);
    const { id, says, items } = PRIVACY.account;
    // The account keeps more than what is given to it: its log and the contracts have their own places on the page.
    expect(says).not.toMatch(/\d|loại/);
    expect(within(section(id)).getAllByRole("term")).toHaveLength(items.length);
    expect(within(section(id)).getAllByRole("definition")).toHaveLength(items.length);
    for (const { use } of items) expect(use).toMatch(/^để /);
  });

  it("names the five services and what each is given", () => {
    render(<PrivacyPage />);
    const { id, title, items } = PRIVACY.services;
    expect(title).toMatch(/^Năm /);
    expect(
      within(section(id))
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(items.map(({ name }) => name));
    expect(items).toHaveLength(5);
  });

  it("says in words what is under the black bars", () => {
    render(<PrivacyPage />);
    const { says, hidden } = PRIVACY.verification;
    for (const words of hidden) expect(says.toLowerCase()).toContain(words.toLowerCase());
  });
});
