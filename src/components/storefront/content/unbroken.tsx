/** Words of two syllables that read wrongly when a heading breaks between them. */
const PAIRS =
  /(dữ liệu|thiết kế|chuyển khoản|công ty|túi kraft|màn hình|yêu cầu|tài khoản|hợp đồng|huỷ đơn|khiếu nại)/i;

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
