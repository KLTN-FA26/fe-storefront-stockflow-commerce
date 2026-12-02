import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "@/components/shared/Toast";
import { isForbiddenError } from "@/lib/api/describe-error";
import type { ApiError } from "@/lib/api/error";
import { myPermissionKeys } from "@/lib/auth/my-permissions";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";

import { addMyReturnPhoto, cancelMyReturn, openMyReturn } from "./api";
import { returnKeys } from "./queries";
import type { CustomerReturn, OpenReturnInput } from "./schemas";

/**
 * Mở / rút yêu cầu đổi trạng thái đơn (DELIVERED ↔ RETURN_REQUESTED): làm mới mọi thứ dưới gốc
 * `orders` — đơn, danh sách đơn, trả hàng của đơn.
 */
function useRefreshOrders() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ORDERS_QUERY_ROOT });
}

/**
 * Mở yêu cầu. Lỗi hay không cũng làm mới đơn và trả hàng của đơn (gốc `orders`): khi BE từ chối vì
 * điều kiện đã đổi (hạn, số còn trả được, yêu cầu khác vừa mở) form đọc lại `returnableQuantity` mới.
 * 403: quyền của tài khoản có thể vừa đổi — đọc lại quyền để trang ẩn thao tác.
 */
export function useOpenMyReturn() {
  const refresh = useRefreshOrders();
  const queryClient = useQueryClient();
  return useMutation<CustomerReturn, ApiError, OpenReturnInput>({
    mutationFn: openMyReturn,
    onSuccess: (opened) => {
      queryClient.setQueryData(returnKeys.detail(opened.id), opened);
    },
    onError: (error) => {
      if (isForbiddenError(error)) {
        void queryClient.invalidateQueries({ queryKey: myPermissionKeys.all });
      }
    },
    onSettled: refresh,
  });
}

/** Ảnh tải lần lượt: lỗi của một ảnh không chặn các ảnh khác; người gọi hiện lỗi từng ảnh. */
export function useAddMyReturnPhoto() {
  const queryClient = useQueryClient();
  return useMutation<CustomerReturn, ApiError, { returnId: string; file: File }>({
    mutationFn: ({ returnId, file }) => addMyReturnPhoto(returnId, file),
    onSuccess: (updated) => {
      queryClient.setQueryData(returnKeys.detail(updated.id), updated);
    },
    onSettled: (_data, _error, { returnId }) =>
      queryClient.invalidateQueries({ queryKey: returnKeys.detail(returnId) }),
  });
}

export function useCancelMyReturn() {
  const refresh = useRefreshOrders();
  return useMutation<CustomerReturn, ApiError, { returnId: string; reason?: string }>({
    mutationFn: ({ returnId, reason }) => cancelMyReturn(returnId, reason),
    onSuccess: () => toast.success("Đã rút yêu cầu trả hàng"),
    onSettled: refresh,
  });
}
