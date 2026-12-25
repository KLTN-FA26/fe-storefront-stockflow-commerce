import { describeApiError, hasErrorCode } from "@/lib/api/describe-error";
import { NotCustomerError } from "@/lib/auth/customer-session";

/**
 * Sign-in failures by BE `errorCode`. A wrong username and a wrong password are one answer
 * (UNAUTHORIZED) on purpose: the BE never says which, and neither does the form.
 */
const MESSAGE_BY_CODE: Record<string, string> = {
  UNAUTHORIZED: "Tên đăng nhập hoặc mật khẩu không đúng.",
  ACCOUNT_NOT_ACTIVE:
    "Tài khoản của Quý khách hiện không đăng nhập được. Vui lòng liên hệ nhân viên kinh doanh để được hỗ trợ.",
  ACCOUNT_TEMPORARILY_LOCKED:
    "Quý khách đã nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau ít phút.",
  // 5 sign-in attempts a minute per IP.
  RATE_LIMITED: "Quý khách thử đăng nhập quá nhanh. Vui lòng đợi khoảng một phút rồi thử lại.",
  CUSTOMER_NOT_FOUND:
    "Tài khoản chưa được liên kết với hồ sơ khách hàng. Vui lòng liên hệ nhân viên kinh doanh.",
  VALIDATION_FAILED: "Vui lòng nhập tên đăng nhập và mật khẩu.",
};

export function describeLoginError(error: unknown): string {
  if (error instanceof NotCustomerError) {
    return "Tài khoản này không phải tài khoản khách hàng, ví dụ tài khoản nhân viên. Quý khách vui lòng đăng nhập bằng tài khoản khách hàng.";
  }
  return describeApiError(error, MESSAGE_BY_CODE);
}

export const isWrongCredentials = (error: unknown) => hasErrorCode(error, "UNAUTHORIZED");

/**
 * The refusals whose text says to contact a salesperson: they come with the way to reach Sales, the request form
 * (`/mo-tai-khoan`). For a company that is already a customer the BE passes the request to its own Sales
 * (KE-HOACH sales owner §10.7), so it is the right door for a locked or unlinked account too.
 */
const CONTACT_SALES_CODES = [
  "ACCOUNT_NOT_ACTIVE",
  "CUSTOMER_NOT_FOUND",
  "PORTAL_INVITATION_INVALID",
];

export const asksToContactSales = (error: unknown) =>
  CONTACT_SALES_CODES.some((code) => hasErrorCode(error, code));

/** The link text under a refusal that says to contact Sales. */
export const CONTACT_SALES_LINK = "Gửi yêu cầu liên hệ";

/**
 * Activation failures by BE `errorCode`. A link that is unknown, expired, already used, replaced by a newer one or for
 * a customer no longer awaiting activation is one answer on purpose (PORTAL_INVITATION_INVALID); the BE judges the link
 * before the password, so VALIDATION_FAILED means the link is good and only the password was refused.
 */
const ACTIVATION_MESSAGE_BY_CODE: Record<string, string> = {
  PORTAL_INVITATION_INVALID:
    "Liên kết kích hoạt không hợp lệ, đã hết hạn hoặc đã được dùng. Vui lòng liên hệ nhân viên kinh doanh để nhận liên kết mới.",
  VALIDATION_FAILED: "Mật khẩu chưa đạt yêu cầu: 10–72 ký tự, có chữ hoa, chữ thường và chữ số.",
  // 10 activations a minute per IP.
  RATE_LIMITED: "Quý khách thử quá nhanh. Vui lòng đợi khoảng một phút rồi thử lại.",
};

export function describeActivationError(error: unknown): string {
  return describeApiError(error, ACTIVATION_MESSAGE_BY_CODE);
}

export const isInvitationInvalid = (error: unknown) =>
  hasErrorCode(error, "PORTAL_INVITATION_INVALID");

/** "Quên mật khẩu?" failures. Only the rate limit and an unconfigured server can refuse: the answer is otherwise one. */
const FORGOT_MESSAGE_BY_CODE: Record<string, string> = {
  // 5 requests per 5 minutes per IP.
  RATE_LIMITED: "Quý khách gửi quá nhiều lần. Vui lòng đợi vài phút rồi thử lại.",
  PASSWORD_RESET_UNAVAILABLE:
    "Chức năng đặt lại mật khẩu đang tạm ngưng. Vui lòng liên hệ nhân viên kinh doanh.",
  VALIDATION_FAILED: "Email không hợp lệ.",
};

export function describeForgotPasswordError(error: unknown): string {
  return describeApiError(error, FORGOT_MESSAGE_BY_CODE);
}

/**
 * Reset failures. A link that is unknown, used, replaced or expired is one answer on purpose (PASSWORD_RESET_INVALID);
 * VALIDATION_FAILED means only the password was refused.
 */
const RESET_MESSAGE_BY_CODE: Record<string, string> = {
  VALIDATION_FAILED: "Mật khẩu chưa đạt yêu cầu: 10–72 ký tự, có chữ hoa, chữ thường và chữ số.",
  PASSWORD_RESET_UNAVAILABLE: "Chức năng đặt lại mật khẩu đang tạm ngưng. Vui lòng thử lại sau.",
  RATE_LIMITED: "Quý khách thử quá nhanh. Vui lòng đợi khoảng một phút rồi thử lại.",
};

export function describeResetPasswordError(error: unknown): string {
  return describeApiError(error, RESET_MESSAGE_BY_CODE);
}

export const isResetLinkInvalid = (error: unknown) => hasErrorCode(error, "PASSWORD_RESET_INVALID");
