"use client";

import { formatNumber } from "@/lib/format/number";

import { GoodsChoice, GoodsChoices } from "./goods-choice";

import type { ReorderItem } from "../reorder-items";
import type { ReactNode } from "react";

/** The goods of the old order, each with as many cartons as then until another number is given; none leaves them out. */
export function ReorderGoods({
  goods,
  picturesPending,
  cartonsOf,
  onChange,
  whyNot,
  disabled = false,
}: {
  goods: readonly ReorderItem[];
  /** The order that has their pictures is still being read. */
  picturesPending: boolean;
  cartonsOf: (one: ReorderItem) => number;
  onChange?: (key: string, cartons: number) => void;
  /** The way on for goods that cannot be asked for again, under the reason. */
  whyNot?: (one: ReorderItem) => ReactNode;
  disabled?: boolean;
}) {
  return (
    <GoodsChoices count={goods.length}>
      {goods.map((one) => {
        const { key, name, kind, said, src, blocked, line } = one;
        const cartons = cartonsOf(one);
        const before = line.cartons;
        const per = line.unitsPerCarton;
        return (
          <GoodsChoice
            key={key}
            goods={{ name, said, src, pending: picturesPending }}
            facts={
              <>
                {kind ? <p>{kind}</p> : null}
                <p>
                  Trước đây đặt {formatNumber(before)} thùng
                  {per ? ` (${formatNumber(per)} cái/thùng)` : null}
                </p>
              </>
            }
            blocked={
              blocked ? (
                <>
                  <p>{blocked}</p>
                  {whyNot?.(one)}
                </>
              ) : null
            }
            value={cartons}
            onChange={(next) => onChange?.(key, next)}
            unit="thùng"
            label={`Số thùng đặt lại ${name} (${line.sku})`}
            shortcut={
              cartons > 0
                ? { text: "Không đặt", label: `Không đặt ${name}`, value: 0 }
                : before > 0
                  ? {
                      text: `Đặt ${formatNumber(before)} thùng`,
                      label: `Đặt ${formatNumber(before)} thùng ${name}`,
                      value: before,
                    }
                  : null
            }
            marked={cartons > 0 ? null : "left-out"}
            disabled={disabled}
            wide={goods.length === 1}
          />
        );
      })}
    </GoodsChoices>
  );
}
