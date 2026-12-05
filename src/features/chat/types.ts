import type { chatMergedSourceDtoSchema } from "./conversation-overhaul-schemas";
import type {
  chatDealSchema,
  chatDealsDtoSchema,
  chatMessageDealSchema,
  chatReplyToSchema,
} from "./deal-schemas";
import type { openConversationInputSchema } from "./open-conversation-input";
import type {
  acceptQuoteInputSchema,
  chatAttachmentDtoSchema,
  chatContextDtoSchema,
  chatConversationDtoSchema,
  chatConversationPageDtoSchema,
  chatDownloadLinkDtoSchema,
  chatMessageDtoSchema,
  chatMessagePageDtoSchema,
  chatReadMarkerDtoSchema,
  chatUnreadDtoSchema,
  quotePricingDtoSchema,
  rateInputSchema,
  requestChangesInputSchema,
  requestReprintInputSchema,
  sendTextInputSchema,
} from "./schemas";
import type { z } from "zod";

export type ChatContext = z.infer<typeof chatContextDtoSchema>;
export type ChatAttachment = z.infer<typeof chatAttachmentDtoSchema>;
export type ChatMessage = z.infer<typeof chatMessageDtoSchema>;
export type ChatCard = NonNullable<ChatMessage["card"]>;
export type ChatConversation = z.infer<typeof chatConversationDtoSchema>;
export type ChatConversationPage = z.infer<typeof chatConversationPageDtoSchema>;
export type ChatMessagePage = z.infer<typeof chatMessagePageDtoSchema>;
export type ChatReadMarker = z.infer<typeof chatReadMarkerDtoSchema>;
export type ChatUnread = z.infer<typeof chatUnreadDtoSchema>;
export type ChatDownloadLink = z.infer<typeof chatDownloadLinkDtoSchema>;
export type ChatMergedSource = z.infer<typeof chatMergedSourceDtoSchema>;
export type QuotePricing = z.infer<typeof quotePricingDtoSchema>;
export type ChatMessageDeal = z.infer<typeof chatMessageDealSchema>;
export type ChatReplyTo = z.infer<typeof chatReplyToSchema>;
export type ChatDeal = z.infer<typeof chatDealSchema>;
export type ChatDeals = z.infer<typeof chatDealsDtoSchema>;

export type OpenConversationInput = z.input<typeof openConversationInputSchema>;
export type SendTextInput = z.input<typeof sendTextInputSchema>;
export type AcceptQuoteInput = z.input<typeof acceptQuoteInputSchema>;
export type RequestChangesInput = z.input<typeof requestChangesInputSchema>;
export type RequestReprintInput = z.input<typeof requestReprintInputSchema>;
export type RateInput = z.input<typeof rateInputSchema>;

export interface SendAttachmentInput {
  file: File;
  caption?: string | undefined;
  clientMessageId: string;
  /** Chat by deal, as for a text (`SendTextInput`). */
  replyToId?: string | undefined;
  deal?: string | undefined;
}

export interface ChatListParams {
  projectId?: string | undefined;
  /** 1-based, as the UI counts; the wire is 0-based. */
  page: number;
  size: number;
}

export type CardActionBody =
  | ({ action: "ACCEPT" } & AcceptQuoteInput)
  | ({ action: "REQUEST_CHANGES" } & RequestChangesInput)
  /** D137: one SKU of the round when `productionOrderLineId` names it, else every SKU still waiting. */
  | { action: "APPROVE"; productionOrderLineId?: string | undefined }
  | ({
      action: "REQUEST_REPRINT";
      productionOrderLineId?: string | undefined;
    } & RequestReprintInput)
  | ({ action: "RATE" } & RateInput);
