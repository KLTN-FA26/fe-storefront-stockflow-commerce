"use client";

import { useState } from "react";

import { Facts } from "@/components/storefront/desk/paper";
import { PageNotice } from "@/components/storefront/page-notice";
import { Button } from "@/components/ui/button";
import { hasErrorCode } from "@/lib/api/describe-error";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { AskDialog } from "../../shared/ask-dialog";
import { FieldError } from "../../shared/field-error";
import { allowedCreditRequestActions } from "../lifecycle";
import { describeCreditRequestError, useWithdrawCreditRequest } from "../mutations";
import { useCreditRequest } from "../queries";
import {
  CreditRequestFrame,
  CreditRequestNotFound,
  CreditRequestSkeleton,
} from "./credit-request-states";
import { NewRequestButton } from "./new-request-button";
import { RequestFiles } from "./request-files";
import { RequestOutcome } from "./request-outcome";

/**
 * `/credit-requests/{id}` (handoff A4): the link of the "đề nghị đã có kết quả" notification. Our answer first, as a
 * letter over the cover's edge, with the accountant's reason when refused; then what was asked and its documents.
 * Another customer's request is a 404, shown as not found.
 */
export function CreditRequestDetail({ id }: { id: string }) {
  const signedIn = useSignedIn();
  const query = useCreditRequest(id, signedIn === true);
  const withdraw = useWithdrawCreditRequest();
  const [asking, setAsking] = useState(false);

  if (query.isPending) return <CreditRequestSkeleton />;
  if (query.isError) {
    if (hasErrorCode(query.error, "CREDIT_REQUEST_NOT_FOUND")) return <CreditRequestNotFound />;
    return (
      <CreditRequestFrame>
        <PageNotice
          title="Chưa tải được đề nghị"
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        >
          {describeCreditRequestError(query.error)}
        </PageNotice>
      </CreditRequestFrame>
    );
  }

  const request = query.data;
  const actions = allowedCreditRequestActions(request);
  const refusal = withdraw.error ? describeCreditRequestError(withdraw.error) : undefined;
  return (
    <CreditRequestFrame
      head={
        request.source === "SALES" ? (
          <p className="text-support">Nhân viên kinh doanh gửi thay Quý khách.</p>
        ) : null
      }
      answer={
        <RequestOutcome request={request}>
          {actions.includes("withdraw") ? (
            <>
              <FieldError message={refusal} />
              <Button
                type="button"
                variant="outline"
                className="mt-2"
                disabled={withdraw.isPending}
                onClick={() => setAsking(true)}
              >
                {withdraw.isPending ? "Đang rút…" : "Rút đề nghị"}
              </Button>
            </>
          ) : (
            <>
              <FieldError message={refusal} />
              {request.status === "REJECTED" || request.status === "WITHDRAWN" ? (
                <NewRequestButton>Gửi đề nghị mới</NewRequestButton>
              ) : null}
            </>
          )}
        </RequestOutcome>
      }
    >
      <section aria-labelledby="credit-request-asked">
        <h2 id="credit-request-asked" className="text-sub font-semibold">
          Nội dung đề nghị
        </h2>
        <Facts
          className="mt-4"
          facts={[
            { name: "Hạn mức", value: formatMoney(request.requestedLimit, request.currency) },
            { name: "Trả sau khi giao", value: `${request.requestedTermDays} ngày` },
            { name: "Gửi ngày", value: formatDate(request.submittedAt) },
          ]}
        />
        {request.reason ? (
          <p className="text-support mt-6 max-w-[40em] text-pretty whitespace-pre-line">
            {request.reason}
          </p>
        ) : null}
      </section>
      <RequestFiles request={request} canAttach={actions.includes("attach")} />
      <AskDialog
        open={asking}
        onOpenChange={setAsking}
        title="Rút đề nghị cấp hạn mức?"
        confirm="Rút đề nghị"
        onConfirm={() => withdraw.mutate({ id: request.id, version: request.version })}
      >
        <p>Đề nghị này sẽ kết thúc. Quý khách có thể gửi đề nghị mới sau.</p>
      </AskDialog>
    </CreditRequestFrame>
  );
}
