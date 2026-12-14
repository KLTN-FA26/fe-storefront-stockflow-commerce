import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "@/components/shared/Toast";
import type { ApiError } from "@/lib/api/error";
import { customerCreditKeys } from "@/lib/customer-credits";
import {
  PAYABLE_TEXT,
  chooseMyPayable,
  refundKeys,
  type ChooseMyPayableInput,
  type OrderPayables,
} from "@/lib/refunds";

import { orderKeys } from "./queries";

/**
 * Khách chọn hoàn hay giữ làm khoản trừ một số tiền phải trả mình (hợp đồng API P8 §C2; TT-11). Thành công hay lỗi đều
 * tải lại phần hoàn của đơn (409 = số đã đổi), khoản trừ của khách và đơn (TT-14: đơn chỉ tự hoàn tất khi hết phải
 * hoàn). Lỗi do nơi gọi hiện ngay dưới số vừa chọn, không toast.
 */
export function useChooseMyPayable() {
  const queryClient = useQueryClient();
  return useMutation<OrderPayables, ApiError, ChooseMyPayableInput>({
    mutationFn: chooseMyPayable,
    onSuccess: () => toast.success(PAYABLE_TEXT.sent),
    onSettled: (_data, _error, { orderId }) => {
      void queryClient.invalidateQueries({ queryKey: refundKeys.ofOrder(orderId) });
      void queryClient.invalidateQueries({ queryKey: customerCreditKeys.all });
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
    },
  });
}
