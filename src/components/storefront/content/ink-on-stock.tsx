import { cn } from "@/lib/cn";
import { STOCK_GROUNDS, type StockGround } from "@/content/pages/materials";

import { RichText } from "./rich-text";

const INKS = [
  { name: "Đỏ gạch", colour: "var(--print-brick)" },
  { name: "Xanh chàm", colour: "var(--print-indigo)" },
  { name: "Xanh rêu", colour: "var(--print-moss)" },
  { name: "Nâu cà phê", colour: "var(--print-coffee)" },
  { name: "Vàng nhạt", colour: "var(--print-pale)" },
  { name: "Trắng", colour: null },
] as const;

const GROUND: Readonly<Record<StockGround["code"], string>> = {
  WHITE: "bg-stock-white",
  KRAFT: "bg-stock-kraft",
  CLEAR: "bg-stock-clear",
};

/** The same inks on one ground: soaked in on paper and kraft, a film with its own white on plastic. */
function Patches({ ground }: { ground: StockGround["code"] }) {
  return (
    <div className={cn("border-border-default grid grid-cols-3 gap-3 border p-5", GROUND[ground])}>
      {INKS.map((ink) => (
        <span
          key={ink.name}
          className={cn(
            "aspect-[8/5]",
            ground !== "CLEAR" && "mix-blend-multiply",
            // White on paper is bare paper: only its outline can be shown.
            !ink.colour && ground !== "CLEAR" && "border-print-coffee/50 border border-dashed",
          )}
          style={{
            backgroundColor: ink.colour ?? (ground === "CLEAR" ? "var(--stock-white)" : undefined),
          }}
        />
      ))}
    </div>
  );
}

/** What a ground does to an ink, shown: the same six colours on white, on kraft and on clear plastic. */
export function InkOnStock() {
  return (
    <div>
      <ul className="grid grid-cols-3 gap-x-6">
        {STOCK_GROUNDS.map((ground) => (
          <li key={ground.code}>
            <Patches ground={ground.code} />
            <h3 className="text-ink-primary mt-4 text-lg font-semibold">{ground.name}</h3>
            <p className="text-ink-secondary text-note">{ground.goods}</p>
            <p className="text-read text-ink-primary mt-2 text-pretty">
              <RichText text={ground.text} />
            </p>
          </li>
        ))}
      </ul>
      <p className="text-ink-tertiary text-note mt-8">
        Hàng trên: đỏ gạch, xanh chàm, xanh rêu. Hàng dưới: nâu cà phê, vàng nhạt, trắng. Hình minh
        hoạ; màu in thật theo mẫu in bạn duyệt.
      </p>
    </div>
  );
}
