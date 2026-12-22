import { BRAND } from "@/constants";

import css from "./story.module.css";
import { serif } from "./type";

/** The hills of the print, one behind another; they take whatever width and height is left. */
const HILLS = [
  {
    fill: "var(--ground-wine)",
    path: "M0 300C160 292 270 40 400 34S640 150 740 158 910 96 1000 84V300Z",
  },
  {
    fill: "var(--stock-paper)",
    path: "M90 300C240 284 320 112 430 108S650 196 750 200 910 146 1000 134V300Z",
  },
  {
    fill: "var(--print-moss)",
    path: "M130 300C270 288 340 142 440 138S650 214 750 218 910 170 1000 158V300Z",
  },
  {
    fill: "var(--stock-paper)",
    path: "M240 300C360 292 420 206 500 204S680 250 770 252 920 218 1000 208V300Z",
  },
  {
    fill: "var(--ground-wine)",
    path: "M280 300C390 294 440 230 520 228S690 266 780 268 920 240 1000 231V300Z",
  },
] as const;

/** The band over the landing's footer, the last screen's own: the house's name, set large. */
export function FooterSign() {
  return (
    <div data-stop="" className={css.sign}>
      <svg aria-hidden="true" viewBox="0 0 1000 300" preserveAspectRatio="none">
        {HILLS.map(({ fill, path }, index) => (
          <path key={index} d={path} fill={fill} />
        ))}
      </svg>
      <div className="relative mx-auto w-full max-w-[var(--page-w)] px-[var(--page-x)]">
        <p className={serif.className}>
          {BRAND.wordmark.primary}
          {BRAND.wordmark.accent}
        </p>
      </div>
    </div>
  );
}
