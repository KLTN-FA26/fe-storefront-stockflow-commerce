import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FAQ } from "@/content/pages/faq";
import { faqStructuredData } from "@/content/structured-data";
import { printFactsDtoSchema } from "@/features/site-info/schemas";

import { FaqPage } from "../../faq-page";
import { withPrintFacts } from "../print-answers";

vi.mock("next/navigation", () => ({ usePathname: () => "/cau-hoi-thuong-gap" }));

const questions = FAQ.groups.flatMap(({ items }) => items);
const at = (address: string) => window.history.replaceState(null, "", address);
const open = () => screen.getAllByRole("button", { expanded: true });
const plain = (text: string | null) => (text ?? "").replace(/\s+/g, " ");

const method = (name: string, minOrderQuantity: number | null, leadTimeDays: number | null) => ({
  code: name,
  name,
  maxColours: 4,
  whiteInk: null,
  customerNote: null,
  minOrderQuantity,
  leadTimeDays,
});
const facts = (methods: object[], productTypes: object[] = []) =>
  printFactsDtoSchema.parse({ methods, productTypes });

afterEach(() => at("/"));

describe("FaqPage", () => {
  it("shows every question as a button, with one answered and every other answer on the page already", () => {
    render(<FaqPage faq={FAQ} />);
    for (const { q, point } of questions) {
      const button = screen.getByRole("button", { name: q });
      const answer = document.getElementById(button.getAttribute("aria-controls") ?? "");
      expect(plain(answer?.textContent ?? "")).toContain(plain(point));
    }
    expect(open()).toHaveLength(1);
    expect(screen.getAllByRole("region", { name: /\?$/ })).toHaveLength(1);
    expect(document.querySelectorAll('[hidden="until-found"]')).toHaveLength(questions.length - 1);
  });

  it("answers the question pressed, keeps the focus on it and the address with it", async () => {
    render(<FaqPage faq={FAQ} />);
    const button = screen.getByRole("button", { name: "Hủy đơn hàng có mất phí không?" });
    await userEvent.click(button);
    expect(open()).toEqual([button]);
    expect(button).toHaveFocus();
    expect(window.location.hash).toBe("#huy-don");
    const answer = screen.getByRole("region", { name: "Hủy đơn hàng có mất phí không?" });
    expect(plain(answer.textContent)).toContain("Không, nếu chưa bắt đầu sản xuất hàng loạt.");
    expect(within(answer).getByRole("link", { name: "Xem Hủy đơn hàng" })).toHaveAttribute(
      "href",
      "/huy-don",
    );
  });

  it("opens the question its address names, or the first one of a topic", () => {
    at("#theo-doi-xe");
    const { unmount } = render(<FaqPage faq={FAQ} />);
    expect(open()[0]).toHaveTextContent("Theo dõi xe ở đâu?");
    unmount();
    at("#thanh-toan");
    render(<FaqPage faq={FAQ} />);
    expect(open()[0]).toHaveTextContent("Thanh toán bằng cách nào?");
  });

  it("opens on its own question when the address cannot be read", () => {
    at("#50%");
    render(<FaqPage faq={FAQ} />);
    expect(open()[0]).toHaveTextContent("Có được duyệt mẫu in trước không?");
  });

  it("opens the answer the browser's own search has found a word in", () => {
    render(<FaqPage faq={FAQ} />);
    const answer = document.getElementById("hoa-don-dap");
    answer?.firstElementChild?.dispatchEvent(new Event("beforematch", { bubbles: true }));
    return screen.findByRole("region", { name: "Khi nào có hóa đơn?" });
  });
});

describe("withPrintFacts", () => {
  it("gives the first two questions the back end's figures, the smallest first and equal ones together", () => {
    const faq = withPrintFacts(
      FAQ,
      facts([
        method("In offset", 9000, 12),
        method("In lụa", 800, 4),
        method("In flexo", 9000, null),
      ]),
    );
    const [least, days] = faq.groups[0]?.items ?? [];
    expect([least?.before, least?.figure, least?.point]).toEqual([
      "Nên đặt từ",
      ["800 cái"],
      "với in lụa, 9.000 cái với in offset và in flexo.",
    ]);
    expect([days?.before, days?.figure, days?.point]).toEqual([
      "Khoảng",
      ["4 ngày"],
      "làm việc với in lụa, 12 ngày với in offset.",
    ]);
    expect(faq.groups.slice(1)).toEqual(FAQ.groups.slice(1));
  });

  it("says beside the smallest quantity what that method prints on one side only", () => {
    const goods = [
      { code: "WHITE", name: "Ly giấy trắng" },
      { code: "BROWN", name: "Ly giấy kraft" },
      { code: "PET", name: "Ly nhựa PET" },
    ];
    const offered = (...cells: string[]) => ({
      offers: cells.map((cell) => {
        const [productTypeCode, layout] = cell.split(" ");
        return { productTypeCode, layout };
      }),
    });
    const screen = offered("WHITE ONE_SIDE", "BROWN ONE_SIDE", "PET ONE_SIDE", "PET FULL_WRAP");
    const flexo = offered("WHITE ONE_SIDE", "PET ONE_SIDE");
    const faq = withPrintFacts(
      FAQ,
      facts(
        [
          { ...method("In lụa", 800, 4), ...screen },
          { ...method("In flexo", 9000, 9), ...flexo },
        ],
        goods,
      ),
    );
    const [least, days] = faq.groups[0]?.items ?? [];
    expect(least?.a).toBe(`Ly giấy in lụa chỉ in được một mặt. ${FAQ.groups[0]?.items[0]?.a}`);
    expect(days?.a).toBe(FAQ.groups[0]?.items[1]?.a);
  });

  it("says what holds in any case when there are no figures", () => {
    expect(withPrintFacts(FAQ, null)).toEqual(FAQ);
    expect(withPrintFacts(FAQ, facts([method("In lụa", null, null)]))).toEqual(FAQ);
  });
});

describe("faqStructuredData", () => {
  it("tells a search engine every question with its whole answer, the figure included", () => {
    const told = faqStructuredData(FAQ).mainEntity;
    expect(told).toHaveLength(questions.length);
    questions.forEach(({ q, before = "", figure = [], point }, index) => {
      expect(told[index]?.name).toBe(q);
      const text = told[index]?.acceptedAnswer.text ?? "";
      expect(text.startsWith([before, ...figure, point].filter(Boolean).join(" "))).toBe(true);
      expect(text).not.toMatch(/\]\(/);
    });
    expect(told.map(({ acceptedAnswer }) => acceptedAnswer.text)).toContainEqual(
      expect.stringContaining("Có. Mặc định 2 lần in mẫu không tính phí, cho từng mặt hàng."),
    );
  });
});
