import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EvidenceUploader, type EvidenceUploaderItem } from "../evidence-uploader";

const photo = (name: string, type = "image/jpeg") => new File(["x"], name, { type });
const item = (name: string, over: Partial<EvidenceUploaderItem> = {}): EvidenceUploaderItem => ({
  key: name,
  file: photo(name),
  status: "ready",
  ...over,
});
const field = {
  max: 3,
  accept: ["image/jpeg"],
  validate: (file: File) => (file.type === "image/jpeg" ? null : "Chỉ nhận ảnh JPEG"),
  label: "Ảnh chụp lỗi",
  hint: "Mỗi ảnh tối đa 15 MB.",
};

beforeEach(() => {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo");
  vi.spyOn(URL, "revokeObjectURL").mockReturnValue(undefined);
});

describe("EvidenceUploader", () => {
  it("takes what is dropped on it as far as there is room, and says why the rest is not taken", () => {
    const onAdd = vi.fn();
    render(<EvidenceUploader {...field} items={[item("co-san.jpg")]} onAdd={onAdd} />);
    const [one, two, three] = [photo("1.jpg"), photo("2.jpg"), photo("3.jpg")];
    fireEvent.drop(screen.getByRole("list", { name: "Ảnh đã chọn" }), {
      dataTransfer: { files: [photo("quay.mp4", "video/mp4"), one, two, three] },
    });
    expect(onAdd).toHaveBeenCalledExactlyOnceWith([one, two]);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "quay.mp4: Chỉ nhận ảnh JPEG · Tối đa 3 ảnh",
    );
    expect(screen.getByLabelText("Ảnh chụp lỗi")).toHaveAccessibleDescription(
      "Mỗi ảnh tối đa 15 MB. quay.mp4: Chỉ nhận ảnh JPEG · Tối đa 3 ảnh",
    );
  });

  it("has no field once there is no more room, or where nothing is taken", () => {
    const { rerender } = render(
      <EvidenceUploader {...field} taken={2} items={[item("1.jpg")]} onAdd={vi.fn()} />,
    );
    expect(screen.queryByLabelText("Ảnh chụp lỗi")).not.toBeInTheDocument();
    rerender(<EvidenceUploader {...field} items={[item("1.jpg")]} />);
    expect(screen.queryByLabelText("Ảnh chụp lỗi")).not.toBeInTheDocument();
    expect(screen.queryByText("Mỗi ảnh tối đa 15 MB.")).not.toBeInTheDocument();
  });

  it("says that a picked file does not open as a photo, and lets go of it", async () => {
    const onRemove = vi.fn();
    render(<EvidenceUploader {...field} items={[item("hong.jpg")]} onRemove={onRemove} />);
    fireEvent.error(screen.getByRole("img", { name: "hong.jpg" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Không mở được ảnh này");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bỏ ảnh hong.jpg" }));
    expect(onRemove).toHaveBeenCalledExactlyOnceWith("hong.jpg");
  });

  it("tells how far each photo is, and tries again the one that failed", async () => {
    const onRetry = vi.fn();
    render(
      <EvidenceUploader
        {...field}
        items={[
          item("1.jpg", { status: "working", progress: 40, activity: "Đang tải lên 40%" }),
          item("2.jpg", { status: "failed", error: "Mất kết nối khi tải ảnh." }),
          item("3.jpg", { status: "done" }),
        ]}
        onRemove={vi.fn()}
        onRetry={onRetry}
      />,
    );
    const [going, failed, done] = screen.getAllByRole("listitem");
    const bar = within(going!).getByRole("progressbar", { name: "Tiến độ tải 1.jpg" });
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect(going).toHaveTextContent("Đang tải lên 40%");
    expect(within(failed!).getByRole("alert")).toHaveTextContent("Mất kết nối khi tải ảnh.");
    expect(done).toHaveTextContent("Đã tải lên");
    // What is on its way or there already is not dropped here.
    expect(screen.getAllByRole("button", { name: /^Bỏ ảnh/ })).toHaveLength(1);
    await userEvent.click(within(failed!).getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledExactlyOnceWith("2.jpg");
  });
});
