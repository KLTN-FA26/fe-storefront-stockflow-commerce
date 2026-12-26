import { DeskCover, DeskTitle } from "@/components/storefront/desk/desk-page";

import type { ReactNode } from "react";

/** The cover of the list of projects, whoever looks at it and whatever its list is doing. */
export function ProjectsCover({
  action,
  aside,
  foot,
}: {
  action?: ReactNode;
  aside?: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <DeskCover tone="slate" aside={aside} foot={foot}>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        <div>
          <DeskTitle>Dự án thiết kế</DeskTitle>
          <p className="text-read mt-1 max-w-[44em] text-pretty">
            Gom các bản thiết kế của một đợt in vào một dự án, xin báo giá từng bản hoặc nhiều bản
            cùng lúc.
          </p>
        </div>
        {action}
      </div>
    </DeskCover>
  );
}
