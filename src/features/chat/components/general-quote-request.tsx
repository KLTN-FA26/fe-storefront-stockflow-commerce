"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { STORE_ROUTES } from "@/constants";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { chatKeys } from "../chat-query-keys";

import type { ChatThreadProps } from "../thread-types";

type Props = { renderGeneralQuote: NonNullable<ChatThreadProps["renderGeneralQuote"]> };

/**
 * The general conversation's "Yêu cầu báo giá" slot: the project picker is the design feature's,
 * passed in by the page. Sent, the customer lands in that project's conversation, where the BE posts
 * the request's card (opening the conversation when the project had none).
 */
export function GeneralQuoteRequest({ renderGeneralQuote }: Props) {
  const canRead = useHasPermission(PERM.chatRead);
  const client = useQueryClient();
  const router = useRouter();
  if (!canRead) return null;
  return renderGeneralQuote((projectId) => {
    void client.invalidateQueries({ queryKey: chatKeys.all });
    router.push(STORE_ROUTES.chat.project(projectId));
  });
}
