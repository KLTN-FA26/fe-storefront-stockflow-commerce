import { Button } from "@/components/ui/button";

import type { PreviewState } from "../engine/preview";

/** What went wrong with the camera, and what the visitor can do about it. */
const TROUBLE: Partial<Readonly<Record<PreviewState["camera"], { title: string; way: string }>>> = {
  refused: {
    title: "Trang chưa được dùng camera",
    way: "Bấm biểu tượng camera trên thanh địa chỉ, chọn cho phép, rồi bật lại.",
  },
  missing: {
    title: "Không thấy camera nào",
    way: "Máy này không có camera, hoặc camera đang bị tắt. Bạn vẫn xem được mẫu 3D như thường.",
  },
  busy: {
    title: "Camera đang bận",
    way: "Một ứng dụng khác đang dùng camera. Tắt ứng dụng đó rồi bật lại.",
  },
  unsupported: {
    title: "Trình duyệt này chưa dùng được",
    way: "Bạn thử lại bằng Chrome hoặc Edge mới nhất.",
  },
  failed: { title: "Camera chưa mở được", way: "Bạn thử bật lại giúp mình." },
};

/** Before the camera is on: what will happen, or why it did not. */
export function StartPanel({
  camera,
  onOpen,
}: {
  camera: PreviewState["camera"];
  onOpen: () => void;
}) {
  const trouble = TROUBLE[camera];
  return (
    <div className="absolute inset-0 grid place-items-center p-4">
      <div className="bg-bg-surface text-ink-primary w-full max-w-md rounded-[var(--r-xl)] p-6 shadow-[var(--sh-md)]">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">
          {trouble ? trouble.title : "Cầm thử trên tay"}
        </h2>
        <p className="text-ink-secondary mt-2" role={trouble ? "alert" : undefined}>
          {trouble
            ? trouble.way
            : "Bật camera rồi đưa tay ra như đang cầm thật. Hình chỉ dùng ngay trên máy bạn, không lưu và không gửi đi đâu."}
        </p>
        {trouble ? null : (
          <p className="text-ink-secondary mt-2 text-sm">
            Màu trên camera có thể khác màu in thật.
          </p>
        )}
        {/* Not `disabled` while the camera opens: the keyboard would lose its place just as the browser asks. */}
        {camera === "unsupported" ? null : (
          <Button
            autoFocus
            className="mt-5 h-11 px-5 aria-disabled:opacity-50"
            aria-disabled={camera === "opening"}
            onClick={onOpen}
          >
            {camera === "opening" ? "Đang mở camera…" : trouble ? "Bật lại" : "Bật camera"}
          </Button>
        )}
      </div>
    </div>
  );
}
