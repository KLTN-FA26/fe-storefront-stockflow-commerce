import { RETURN_WINDOW_DAYS } from "@/lib/domain/return-window";
import { formatNumber } from "@/lib/format/number";

import { Facts } from "@/components/storefront/desk/paper";
import { ToneBadge } from "@/components/storefront/tone-badge";

import type { Contract } from "../contract-schemas";

/** The terms one asks about most, in figures; what was agreed apart from the standard contract in its own words. */
export function ContractTerms({ contract }: { contract: Contract }) {
  const standard = contract.standardTerms;
  const drafted = contract.status === "CHANGES_REQUESTED";
  const penalty = drafted ? null : (contract.penaltyPercent ?? standard?.penaltyPercent);
  const tolerance = drafted
    ? null
    : (contract.quantityTolerancePercent ?? standard?.quantityTolerancePercent);
  const warranty = drafted ? null : (contract.warrantyMonths ?? standard?.warrantyMonths);
  return (
    <section>
      <h3 className="text-support flex flex-wrap items-center gap-x-3 font-semibold">
        Điều khoản chính
        {contract.nonStandardTerms === true && !drafted ? (
          <ToneBadge size="sm" tone="warning" label="Khác chuẩn" />
        ) : null}
      </h3>
      <Facts
        size="md"
        className="mt-3"
        facts={[
          contract.freeSampleRounds != null
            ? { name: "In mẫu miễn phí", value: `${formatNumber(contract.freeSampleRounds)} lần` }
            : null,
          {
            name: "Thời hạn khiếu nại",
            value: `${formatNumber(contract.returnWindowDays ?? RETURN_WINDOW_DAYS)} ngày sau mỗi đợt giao`,
          },
          tolerance != null
            ? { name: "Dung sai số lượng", value: `${formatNumber(tolerance)}%` }
            : null,
          penalty != null ? { name: "Phạt vi phạm", value: `${formatNumber(penalty)}%` } : null,
          warranty != null ? { name: "Bảo hành", value: `${formatNumber(warranty)} tháng` } : null,
        ]}
      />
      {contract.specialTerms && !drafted ? (
        <div className="text-note mt-5 max-w-[60em]">
          <p className="text-ink-secondary">Điều khoản riêng</p>
          <p className="text-support break-words whitespace-pre-wrap">{contract.specialTerms}</p>
        </div>
      ) : null}
    </section>
  );
}
