"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { CoverGoods } from "@/components/storefront/desk/cover-goods";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { FirstOne } from "@/components/storefront/desk/first-one";
import { PageNotice } from "@/components/storefront/page-notice";
import { loginUrl } from "@/lib/auth/safe-next";
import { cn } from "@/lib/cn";

import { describeProjectError } from "../errors";
import { BARE_GOODS } from "./project-goods";
import { ProjectShelvesSkeleton } from "./project-shelf";
import { ProjectsCover } from "./projects-cover";

/** The page before it is known who looks at it: its cover as it will be, shelves where they will stand. */
export function ProjectListLoading() {
  return (
    <div data-full="">
      <ProjectsCover foot={<div className="h-12" />} />
      <div className={cn(deskColumn, "pt-10 pb-20")}>
        <ProjectShelvesSkeleton />
      </div>
    </div>
  );
}

/** Projects are the customer's own: a visitor is told what they are and shown the way in, and brought back here. */
export function ProjectsSignIn({ from }: { from: string }) {
  return (
    <div data-full="">
      <ProjectsCover
        aside={<CoverGoods goods={BARE_GOODS.slice(0, 3).map((name) => ({ said: [name] }))} />}
      />
      <div className={cn(deskColumn, "pt-10 pb-20")}>
        <PageNotice
          title="Đăng nhập để bắt đầu thiết kế"
          action={
            <Link href={loginUrl(from)} className={cta({ size: "screen" })}>
              Đăng nhập
            </Link>
          }
        >
          Bản thiết kế được lưu trong tài khoản của Quý khách và mở lại được bất cứ lúc nào.
        </PageNotice>
      </div>
    </div>
  );
}

export function ProjectLoadError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <PageNotice title="Chưa tải được danh sách dự án" onRetry={onRetry} retrying={retrying}>
      {describeProjectError(error)}
    </PageNotice>
  );
}

/** The page of the list broke while it was drawn: its cover stays, and it may be asked for again. */
export function ProjectListFailed({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div data-full="">
      <ProjectsCover />
      <div className={cn(deskColumn, "pt-10 pb-20")}>
        <ProjectLoadError error={error} onRetry={onRetry} retrying={false} />
      </div>
    </div>
  );
}

const WAY = [
  { title: "Thiết kế", text: "Chọn ly hay túi, đặt logo và chữ lên đó, xem ngay trên hình 3D." },
  { title: "Gửi duyệt", text: "Chúng tôi kiểm tra bản in được hay không, và báo chỗ cần sửa." },
  {
    title: "Xin báo giá",
    text: "Chọn một hoặc nhiều bản đã duyệt, điền số thùng, ngày và nơi giao.",
  },
] as const;

/** The customer has no project at all: the way to the first one, and from its designs to a quote. */
export function NoProjectsYet({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="space-y-12 pt-3">
      <FirstOne
        title="Quý khách chưa có dự án nào"
        goods={BARE_GOODS.slice(0, 3)}
        action={
          <button
            type="button"
            className={cn(cta({ look: "outline" }), "cursor-pointer")}
            onClick={onCreate}
          >
            Tạo dự án đầu tiên
          </button>
        }
      >
        Đặt tên cho đợt in sắp tới, ví dụ “Bộ ly quán Hoa”, rồi chọn ly hay túi để thiết kế.
      </FirstOne>
      <ol className="grid gap-x-12 gap-y-6 sm:grid-cols-3">
        {WAY.map(({ title, text }) => (
          <li key={title} className="border-border-strong border-t pt-3">
            <h3 className="text-support font-semibold">{title}</h3>
            <p className="text-support text-ink-secondary mt-1 text-pretty">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The Đã đóng tab has nothing in it (the customer may still have active projects). */
export function NoClosedProjects({ onShowActive }: { onShowActive: () => void }) {
  return (
    <PageNotice
      title="Chưa có dự án nào đã đóng"
      action={
        <button
          type="button"
          className={cn(cta({ look: "outline" }), "cursor-pointer")}
          onClick={onShowActive}
        >
          Xem dự án đang dùng
        </button>
      }
    >
      Dự án Quý khách đóng sẽ nằm ở đây, chỉ để xem lại.
    </PageNotice>
  );
}
