"use client";

import { goodsName } from "@/lib/domain/goods-name";
import { formatNumber } from "@/lib/format/number";

import {
  amountOf,
  choiceUnit,
  lineName,
  lineSaid,
  piecesPerChoice,
  type ReturnableLine,
} from "../return-form";
import { GoodsChoice, GoodsChoices } from "./goods-choice";

/** What came of the goods, what of it can still go back, and what is not a whole carton. */
function Known({ line }: { line: ReturnableLine }) {
  const per = piecesPerChoice(line);
  // Said only where it differs: nothing returned yet means all that came can go back.
  const less = line.choosable > 0 && line.choosable * per !== line.delivered;
  // Two sizes of one design have one name: what it is printed on tells them apart, else the code.
  const kind = goodsName({ ...line, designName: null }) ?? line.sku;
  return (
    <>
      {kind === lineName(line) ? null : <p>{kind}</p>}
      <p>
        Đã giao {amountOf(line, line.delivered)}
        {per > 1 ? ` (${formatNumber(per)} cái/thùng)` : ""}
      </p>
      {line.claimed > 0 ? <p>Đã yêu cầu trả {amountOf(line, line.claimed)}</p> : null}
      {less ? (
        <p>
          Còn trả được {formatNumber(line.choosable)} {choiceUnit(line)}
        </p>
      ) : null}
      {line.leftover > 0 && !line.open ? (
        <p>
          Còn {formatNumber(line.leftover)} cái lẻ không đủ thùng, Quý khách nhắn cho chúng tôi để
          trả phần này.
        </p>
      ) : null}
    </>
  );
}

/**
 * The delivered goods and how many of each go back: whole cartons for goods ordered in cartons, as the warehouse takes
 * them. `beside`: the words of their delivery stand at their left.
 */
export function ReturnGoods({
  lines,
  valueOf,
  onChange,
  errorOf,
  describedBy,
  disabled,
  beside = false,
}: {
  lines: readonly ReturnableLine[];
  valueOf: (lineId: string) => number;
  onChange: (lineId: string, value: number) => void;
  errorOf: (lineId: string) => string | undefined;
  /** The id of what is wrong with all of them together: none was chosen. */
  describedBy?: string | undefined;
  disabled: boolean;
  beside?: boolean;
}) {
  return (
    <GoodsChoices count={lines.length} narrow={beside}>
      {lines.map((line) => {
        const value = valueOf(line.lineId);
        const name = lineName(line);
        const unit = choiceUnit(line);
        return (
          <GoodsChoice
            key={line.lineId}
            goods={{ name, said: lineSaid(line), src: line.previewUrl }}
            facts={<Known line={line} />}
            blocked={
              line.open
                ? "Yêu cầu trả trước chưa xong"
                : line.choosable === 0
                  ? "Không trả thêm được"
                  : null
            }
            value={value}
            max={line.choosable}
            onChange={(next) => onChange(line.lineId, next)}
            unit={unit}
            label={`Số ${unit} trả ${name} (${line.sku})`}
            shortcut={
              line.choosable > 1 && value < line.choosable
                ? { text: "Trả hết", label: `Trả hết ${name}`, value: line.choosable }
                : null
            }
            press={value > 0 ? 0 : 1}
            marked={value > 0 ? "chosen" : null}
            error={errorOf(line.lineId)}
            describedBy={describedBy}
            disabled={disabled}
            wide={!beside && lines.length === 1}
          />
        );
      })}
    </GoodsChoices>
  );
}
