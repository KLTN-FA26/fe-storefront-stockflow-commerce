import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ImageGallery } from "../image-gallery";

const FRONT = { src: "https://cdn.example.vn/p/front.jpg", alt: "Mặt trước" };
const BACK = { src: "https://cdn.example.vn/p/back.jpg", alt: "Mặt sau" };
const CUP = ["CUP-PAPER-8OZ-WHT", "Ly giấy 2 lớp 8oz"];

describe("ImageGallery", () => {
  it("shows the first photograph large and turns to another", async () => {
    render(<ImageGallery images={[FRONT, BACK]} said={CUP} />);
    expect(screen.getByRole("img", { name: "Mặt trước" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem ảnh 1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(screen.getByRole("button", { name: "Xem ảnh 2" }));
    expect(screen.getByRole("img", { name: "Mặt sau" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Mặt trước" })).not.toBeInTheDocument();
  });

  it("goes round from the last photograph to the first, and back", async () => {
    render(<ImageGallery images={[FRONT, BACK]} said={CUP} />);
    await userEvent.click(screen.getByRole("button", { name: "Ảnh trước" }));
    expect(screen.getByRole("img", { name: "Mặt sau" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ảnh sau" }));
    expect(screen.getByRole("img", { name: "Mặt trước" })).toBeInTheDocument();
  });

  it("has nothing to turn to with one photograph; a placeholder does not count as one", () => {
    render(
      <ImageGallery images={[FRONT, { src: "/logo.png", alt: "Hình thay thế" }]} said={CUP} />,
    );
    expect(screen.getByRole("img", { name: "Mặt trước" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("holds the place while the photographs are asked for, then stands the bare product there", () => {
    const { rerender, container } = render(<ImageGallery images={[]} said={CUP} loading />);
    expect(screen.getByRole("status", { name: "Đang tải ảnh sản phẩm" })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    rerender(<ImageGallery images={[]} said={CUP} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeNull();
    expect(screen.queryByText("Chưa có ảnh sản phẩm này")).not.toBeInTheDocument();
  });

  it("does not pass the carton off as a lid or a box we have no picture of", () => {
    render(<ImageGallery images={[]} said={["BOX-TAKEAWAY-M", "Hộp giấy mang đi cỡ M"]} />);
    expect(screen.getByText("Chưa có ảnh sản phẩm này")).toBeInTheDocument();
  });
});
