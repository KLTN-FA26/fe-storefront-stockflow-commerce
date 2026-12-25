"use client";

import { cta } from "@/components/storefront/cta";
import { PRINT_SAMPLE_ROUND_STATUS } from "@/constants/print-samples";
import { formatDate } from "@/lib/format/date";
import {
  hasPhotos,
  isSkuWaiting,
  skuTitle,
  type SampleAnswer,
  type SampleRound,
  type SampleSku,
} from "@/lib/print-samples";

import { nextToJudge } from "../answer-form";
import { needsCode } from "../samples";
import { useSampleAnswers } from "../use-sample-answers";
import { SampleAnswerConfirm } from "./sample-answer-confirm";
import { AnswerGiven } from "./sample-answer-given";
import { SampleChoice } from "./sample-choice";
import { SampleSkuRow } from "./sample-sku-row";

const rowId = (line: string) => `sample-sku-${line}`;
const SEND_ID = "sample-send";

/** Where an answer given moves on to the next of the goods, so does the keyboard. */
const focusOn = (id: string) =>
  requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));

interface SampleAnswersProps {
  round: SampleRound;
  orderId: string | null | undefined;
  designs: Readonly<Record<string, string>>;
  /** The round waits for this customer's answers (its production order is SAMPLE_PENDING on it). */
  canAnswer: boolean;
  /** Photos of the round with no SKU (uploaded before answers per SKU). */
  generalCount: number;
  /** The SKU whose print is on the stage. */
  line: string;
  onLine: (line: string) => void;
  /** What the customer wrote of the same goods in the round before. */
  before: { roundNo: number; note: string } | null;
}

/**
 * The customer's part of the slip. One SKU: two buttons, and approving asks to confirm at once. Several: each is answered
 * under its own name, the next one comes up by itself, and all go together.
 */
export function SampleAnswers({
  round,
  orderId,
  designs,
  canAnswer,
  generalCount,
  line,
  onLine,
  before,
}: SampleAnswersProps) {
  const answers = useSampleAnswers(round, onLine);
  const solo = round.skus.length === 1;
  const waiting = round.skus.filter(isSkuWaiting);
  const given = waiting.filter((sku) => answers.chosen[sku.productionOrderLineId]).length;
  const days = new Set(round.skus.map((sku) => sku.answeredAt && formatDate(sku.answeredAt)));
  // All approved on one day: said once for the round (`SampleRoundState`), not again of each of its goods.
  const said = round.status === PRINT_SAMPLE_ROUND_STATUS.APPROVED && days.size === 1;

  const choose = (of: string, value: SampleAnswer) => {
    answers.choose(of, value);
    if (value !== "APPROVED") return;
    if (solo) return answers.ask();
    goOn(of, value);
  };
  const goOn = (of: string, value: SampleAnswer) => {
    const next = nextToJudge(round.skus, { ...answers.chosen, [of]: value }, of);
    if (next) onLine(next);
    focusOn(next ? rowId(next) : SEND_ID);
  };

  const answerOf = (sku: SampleSku) => {
    const of = sku.productionOrderLineId;
    if (!isSkuWaiting(sku))
      return !solo && sku.note ? (
        <p className="text-note text-pretty whitespace-pre-line">{sku.note}</p>
      ) : null;
    if (!canAnswer) return null;
    if (!hasPhotos(sku, generalCount))
      return solo ? <p className="text-note text-ink-secondary">Chưa có ảnh mẫu.</p> : null;
    const again = answers.chosen[of] === "REPRINT_REQUESTED";
    const next = solo ? null : nextToJudge(round.skus, answers.chosen, of);
    return (
      <>
        {before && line === of ? (
          <p className="text-note mb-4 text-pretty">
            <span className="text-ink-secondary">Lần {before.roundNo} Quý khách ghi: </span>
            {before.note}
          </p>
        ) : null}
        <SampleChoice
          line={of}
          answers={answers}
          orderId={orderId}
          onChoose={(value) => choose(of, value)}
        >
          {solo && again ? (
            <button type="button" className={`${cta()} mt-4 cursor-pointer`} onClick={answers.ask}>
              Gửi yêu cầu in lại
            </button>
          ) : null}
          {again && next ? (
            <button
              type="button"
              className={`${cta({ look: "outline" })} mt-4 cursor-pointer`}
              onClick={() => goOn(of, "REPRINT_REQUESTED")}
            >
              Mặt hàng tiếp theo
            </button>
          ) : null}
        </SampleChoice>
      </>
    );
  };

  const only = round.skus[0];
  // An answered round of one kind of goods has said everything above (`SampleRoundState`).
  if (solo && !canAnswer) return null;
  return (
    <div className="mt-5">
      {solo && only ? (
        <section aria-label={skuTitle(only)} className="border-border-default border-t pt-5">
          {answerOf(only)}
        </section>
      ) : (
        round.skus.map((sku) => {
          const of = sku.productionOrderLineId;
          return (
            <SampleSkuRow
              key={of}
              id={rowId(of)}
              name={skuTitle(sku)}
              sku={sku.sku}
              code={needsCode(round, sku) ? (sku.sku ?? null) : null}
              design={sku.sku ? designs[sku.sku] : undefined}
              onStage={of === line}
              state={
                said ? null : (
                  <AnswerGiven
                    sku={sku}
                    chosen={answers.chosen[of]}
                    seen={hasPhotos(sku, generalCount)}
                    dated={canAnswer || days.size > 1}
                  />
                )
              }
              onShow={() => onLine(of)}
            >
              {answerOf(sku)}
            </SampleSkuRow>
          );
        })
      )}
      {answers.refusal ? (
        <p role="alert" className="text-note text-danger-ink mt-4 text-pretty">
          <span className="block font-semibold">Chưa gửi được trả lời</span>
          {answers.refusal}
        </p>
      ) : null}
      {canAnswer && waiting.length > 0 ? (
        <div className={solo ? "mt-4" : "border-border-default border-t pt-4"}>
          <p className="text-note text-ink-secondary text-pretty">
            {solo
              ? "Duyệt xong, chúng tôi in hàng loạt theo mẫu này. Duyệt rồi không đổi được."
              : "Chỉ in hàng loạt khi mọi mặt hàng đã được duyệt. Duyệt rồi không đổi được."}
          </p>
          {!solo && given > 0 ? (
            <button
              type="button"
              id={SEND_ID}
              className={`${cta({ look: given === waiting.length ? "solid" : "outline" })} mt-4 cursor-pointer`}
              onClick={answers.ask}
            >
              Gửi trả lời {given < waiting.length ? `${given}/${waiting.length} mặt hàng` : ""}
            </button>
          ) : null}
        </div>
      ) : null}
      <SampleAnswerConfirm
        round={round}
        asked={answers.asked}
        designs={designs}
        pending={answers.sending}
        onCancel={() => {
          answers.leave();
          // Nothing else on the page would show that the only SKU still counts as approved.
          if (solo && only && answers.chosen[only.productionOrderLineId] === "APPROVED")
            answers.choose(only.productionOrderLineId, "");
        }}
        onConfirm={answers.send}
      />
    </div>
  );
}
