import { describeBeRefusal } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";

/**
 * Customer-facing text for any failure reaching the address UI: the BE words what it refuses in Vietnamese, while a
 * failure of its own keeps the storefront's words, never the BE's developer text.
 */
export const describeError = (error: unknown): string => describeBeRefusal(error);

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;
