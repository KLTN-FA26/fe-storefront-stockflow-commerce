import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { quietLink } from "./docket-links";
import { GoodsWindows } from "./goods-windows";

import type { ReactNode } from "react";

/** Three of our goods as they leave the store, before anything is printed on them. */
const BLANKS = ["Ly giấy trắng", "Ly nhựa PET trong", "Túi giấy kraft nâu"].map((name) => ({
  src: null,
  said: [name],
}));

/** Where there is no order to show yet: what one may ask for or send here. */
export function DocketStart({
  quote,
  onFile,
  children,
}: {
  /** "Yêu cầu báo giá" from a design project, when the page can offer it. */
  quote: ReactNode;
  /** Opens the file picker of the talk; absent where nothing can be written. */
  onFile?: (() => void) | undefined;
  children: ReactNode;
}) {
  const link = cn(quietLink, "font-semibold");
  return (
    <div className="flex flex-col gap-5 px-6 pt-5 pb-8">
      <GoodsWindows
        goods={BLANKS}
        sizes="(min-width: 80rem) 8vw, 33vw"
        className="big:h-48 h-36 w-full shrink-0"
      />
      <h2 className="text-sub font-semibold text-balance">
        {onFile ? "Quý khách có thể gửi ngay tại đây" : "Đặt in thêm"}
      </h2>
      {quote}
      <div>
        {onFile ? (
          <div className="pb-2">
            <button type="button" onClick={onFile} className={link}>
              Tệp in hoặc ảnh mẫu
            </button>
            <p className="text-note text-ink-secondary -mt-1.5">JPEG, PNG, WebP, PDF đến 20 MB</p>
          </div>
        ) : null}
        <Link href={STORE_ROUTES.catalog.list} className={link}>
          Chọn sản phẩm để in
        </Link>
        <Link href={STORE_ROUTES.design.projects} className={link}>
          Thiết kế của Quý khách
        </Link>
        {children}
      </div>
    </div>
  );
}
