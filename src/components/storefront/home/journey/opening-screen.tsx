import { cta } from "@/components/storefront/cta";
import { QuoteLink } from "@/components/storefront/quote-link";
import { cn } from "@/lib/cn";

import { InkCard, NameHeadline } from "../hero-controls";
import heroCss from "../hero.module.css";
import css from "./journey.module.css";
import { Plate } from "./plate";

/** The first screen of the site: the visitor's name as the headline, beside the cup that carries it. */
export function OpeningScreen() {
  return (
    <div data-scene="hero" className={cn(css.scene, css.hero)}>
      <Plate id="P0">
        <canvas data-optics aria-hidden className={css.optics} />
      </Plate>
      <div className={heroCss.words}>
        <NameHeadline lead="Ly in thương hiệu" />
        <InkCard />
        <p data-body className={cn("text-lead", heroCss.lede)}>
          Ly giấy, ly nhựa và túi kraft in theo thiết kế riêng cho doanh nghiệp.
        </p>
        <div data-body className={heroCss.actions}>
          <QuoteLink className={cta({ size: "screen" })} />
          <a href="#gia-thi-truong" className="text-support inline-flex min-h-11 items-center">
            <span className="m-underline border-b border-current/40">Giá thị trường</span>
          </a>
        </div>
      </div>
      <p data-body className={cn("text-note", heroCss.note)}>
        Hình minh họa, màu in thực tế có thể khác màn hình.
      </p>
    </div>
  );
}
