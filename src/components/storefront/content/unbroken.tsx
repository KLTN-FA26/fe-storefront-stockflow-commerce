/** Words of two syllables that read wrongly when a heading breaks between them. */
const PAIRS =
  /(dữ liệu|thiết kế|chuyển khoản|công ty|túi kraft|màn hình|yêu cầu|tài khoản|hợp đồng|hủy đơn|khiếu nại|đơn hàng|khách hàng|kinh doanh|thanh toán|số tiền|cấn trừ|chậm trả|giảm trừ|trách nhiệm|chất lượng|dịch vụ|sản xuất|vận chuyển|miễn phí|dung sai|biên bản|giao hàng|giao bù|bộ phận|thông tin|mặt hàng|hiệu lực|công nợ|hai bên|hủy bỏ|thương lượng|địa điểm|chúng tôi|doanh nghiệp|chấp nhận|chứng nhận|hiển thị|nội dung|thời gian|trước hạn|đến hạn|quá hạn|biểu mẫu|liên lạc|liên hệ|hệ thống|nhân viên|thành công|phụ trách|sau đó|nguyên chuyến|quan trọng|thống nhất|thanh lý|chi tiết|làm việc|phụ lục|chỉnh sửa|thay đổi|việt nam|tìm thấy)/i;

/** A heading whose two-syllable words stay on one line; what it says is unchanged. */
export function Unbroken({ text }: { text: string }) {
  return text.split(PAIRS).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** A figure stays with its unit: "7 ngày" never breaks after the 7. */
export function withUnits(text: string): string {
  return text.replace(
    /(\d%?) (?=(?:ngày|phút|giờ|tháng|vòng|ảnh|lần|tệp|MB|DPI)(?![\p{L}]))/gu,
    "$1\u00a0",
  );
}
