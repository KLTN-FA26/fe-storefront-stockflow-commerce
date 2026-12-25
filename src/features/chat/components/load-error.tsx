"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import { describeBeRefusal } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";

import { cta } from "@/components/storefront/cta";
import { Notice } from "@/components/storefront/desk/notice";
import { PageNotice } from "@/components/storefront/page-notice";

import { CHAT_MESSAGE_BY_CODE } from "../labels";

import { talkColumn } from "./talk-column";

interface LoadErrorProps {
  title: string;
  error: unknown;
  onRetry?: (() => void) | undefined;
}

/** A part of the chat that could not be read. A 4xx shows the BE's own words; a 5xx / network failure offers a retry. */
export function LoadError({ className, ...failure }: LoadErrorProps & { className?: string }) {
  return (
    <Notice
      urgent
      title={failure.title}
      onRetry={failure.onRetry}
      {...(className ? { className } : {})}
    >
      {describeBeRefusal(failure.error, CHAT_MESSAGE_BY_CODE)}
    </Notice>
  );
}

/** Nothing but the address is asked with, so a refusal of it (400) is a wrong address as much as a 404 is. */
const isMissing = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 400);

/** The sheet of a talk that is not there, or that could not be read. On a phone the list is not beside it. */
export function TalkError({ title, error, onRetry }: LoadErrorProps) {
  const missing = isMissing(error);
  const list = (
    <Link href={STORE_ROUTES.chat.list} className={cn(cta({ look: "outline" }), "lg:hidden")}>
      Tất cả cuộc trò chuyện
    </Link>
  );
  return (
    <div className="bg-bg-surface text-ink-primary flex min-h-0 flex-1 items-center lg:rounded-t-[var(--r-md)]">
      <div className={cn(talkColumn, "pb-[12vh]")}>
        {missing ? (
          <PageNotice
            title="Không có cuộc trò chuyện này"
            action={
              <>
                <Link href={STORE_ROUTES.chat.new} className={cta()}>
                  Cuộc trò chuyện mới
                </Link>
                {list}
              </>
            }
          >
            Đường dẫn không đúng, hoặc cuộc trò chuyện không thuộc tài khoản của Quý khách.
          </PageNotice>
        ) : (
          <PageNotice title={title} onRetry={onRetry} action={list} alert>
            {describeBeRefusal(error, CHAT_MESSAGE_BY_CODE)}
          </PageNotice>
        )}
      </div>
    </div>
  );
}
