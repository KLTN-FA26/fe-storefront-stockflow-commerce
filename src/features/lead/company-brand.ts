/** What a registered name begins with before the business is named: its legal form, then its lines of trade. */
const BEFORE = [
  ...["trach nhiem huu han", "doanh nghiep tu nhan", "mot thanh vien", "1 thanh vien"],
  ...["ho kinh doanh", "hop tac xa", "cong ty", "co phan", "hop danh", "chi nhanh", "tap doan"],
  ...["ctcp", "tnhh", "dntn", "cty", "mtv", "hkd", "htx", "cp"],
  ...["xuat nhap khau", "thuong mai", "dich vu", "san xuat", "phat trien", "dau tu"],
  ...["xnk", "tm", "dv", "sx", "va"],
];
const BETWEEN = String.raw`[\s\-–&/.,]`;
const HEAD = new RegExp(`^(?:${BEFORE.join("|")})(?=$|${BETWEEN})${BETWEEN}*`, "u");

/** The most a cup's front carries in two lines that are still read from where one stands. */
const ROOM = 32;

/** Without marks and capitals, letter for letter as long as the text it was made from. */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/giu, "d").toLowerCase();

/**
 * What a company is called, out of what it is registered as: "Công ty TNHH Thương mại Cà Phê Sáng" is "Cà Phê Sáng".
 * Empty where nothing is left, and never cut inside a word.
 */
export function brandOf(company: string): string {
  let name = company.normalize("NFC").trim();
  for (let head = HEAD.exec(plain(name)); head; head = HEAD.exec(plain(name)))
    name = name.slice(head[0].length);
  let brand = "";
  for (const word of name.split(/\s+/)) {
    const longer = `${brand} ${word}`.trim();
    if (longer.length > ROOM) break;
    brand = longer;
  }
  return brand;
}
