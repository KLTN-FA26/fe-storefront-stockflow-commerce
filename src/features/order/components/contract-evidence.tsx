"use client";

import Link from "next/link";
import { FLOW_TEXT } from "@/constants/order-contract-signing-rules-text";
import { CopyFieldButton } from "@/components/storefront/copy-field-button";
import { Notice } from "@/components/storefront/desk/notice";
import { formatDateTime } from "@/lib/format/date";
import type { Contract } from "../contract-schemas";
import { formatVerificationCode, revisionEndText } from "../contract-signing-rules";
import type { Signature } from "../contract-signing-schemas";
import { useContractRevisions } from "../contract-signing-queries";
import { getRevisionDocument } from "../contract-signing-api";
import { ContractLinkButton } from "./contract-link-button";

/** What the check of a signed file says, for whoever wants to know; folded, as most only need who signed and when. */
function SignatureCheck({ inspection }: { inspection: NonNullable<Signature["inspection"]> }) {
  const genuine =
    inspection.valid &&
    inspection.coversWholeDocument &&
    inspection.matchesSentDocument &&
    !inspection.signers?.some((signer) => signer.certificateValidAtSigning === false);
  return (
    <div role="status" className="text-ink-secondary mt-2 space-y-1">
      {inspection.kind !== "SCAN" && inspection.kind !== "DIGITAL" && (
        <p>Không chấp nhận kết quả kiểm tra tài liệu này.</p>
      )}
      {inspection.kind === "SCAN" && <p>Bản scan, không có chữ ký số</p>}
      {inspection.kind === "DIGITAL" && (
        <p>{genuine ? "Chữ ký số hợp lệ" : "Chữ ký số chưa hợp lệ"}</p>
      )}
      {inspection.matchesSentDocument !== undefined && (
        <p>{inspection.matchesSentDocument ? "Khớp bản đã gửi" : "Không khớp bản đã gửi"}</p>
      )}
      {inspection.coversWholeDocument !== undefined && (
        <p>
          {inspection.coversWholeDocument
            ? "Chữ ký bao phủ toàn bộ tài liệu"
            : "Chữ ký không bao phủ toàn bộ tài liệu"}
        </p>
      )}
      {inspection.chainChecked === false && <p>Chưa kiểm tra chuỗi tin cậy của chứng thư.</p>}
      {inspection.signers?.map((signer, index) => (
        <p key={index} className="break-words">
          {signer.subject} {signer.issuer && `· Nơi cấp: ${signer.issuer}`}
          {signer.certificateValidAtSigning === true && " · Chứng thư có hiệu lực tại thời điểm ký"}
          {signer.certificateValidAtSigning === false &&
            " · Chứng thư không có hiệu lực tại thời điểm ký"}
        </p>
      ))}
    </div>
  );
}

/** One side's signature, as it stands at the foot of a contract: for whom, who signed, when and how. */
function SignatureDetails({
  signature,
  title,
  party,
}: {
  signature: Signature;
  title: string;
  party: string | null | undefined;
}) {
  return (
    <div className="border-ink-primary text-note border-t pt-3">
      <h4 className="text-ink-secondary">{title}</h4>
      {party ? <p>{party}</p> : null}
      <p className="text-sub mt-2 font-semibold">{signature.signerName}</p>
      {signature.signerTitle ? <p>{signature.signerTitle}</p> : null}
      {signature.signedAt ? (
        <p className="text-ink-secondary tabular-nums">{formatDateTime(signature.signedAt)}</p>
      ) : null}
      {signature.email ? <p className="text-ink-secondary break-all">{signature.email}</p> : null}
      {signature.otpVerified ? <p>Đã xác thực qua email</p> : null}
      {signature.testCertificate ? (
        <p className="text-ink-secondary mt-1 max-w-[36em] text-pretty">
          Chứng thư số dùng thử của hệ thống, không do tổ chức cung cấp dịch vụ chứng thực chữ ký số
          cấp.
        </p>
      ) : null}
      {signature.inspection ? <SignatureCheck inspection={signature.inspection} /> : null}
    </div>
  );
}

/** The code anybody holding a copy can check the contract by. */
function VerificationCode({ code }: { code: string }) {
  const shown = formatVerificationCode(code);
  return (
    <p className="text-note flex flex-wrap items-center gap-x-2">
      <span className="text-ink-secondary">Mã xác minh</span>{" "}
      <span className="text-support font-semibold break-all tabular-nums">{shown}</span>
      <CopyFieldButton value={shown} fieldName="mã xác minh" />
      <Link
        href={`/xac-minh-hop-dong/${encodeURIComponent(code)}`}
        className="font-semibold underline underline-offset-4"
      >
        Xác minh hợp đồng
      </Link>
    </p>
  );
}

/** Who signed the contract, side by side as at its foot, and how to prove it. */
export function ContractEvidence({ contract }: { contract: Contract }) {
  const { customerSignature, companySignature, verificationCode } = contract;
  const signed = ["SIGNED", "COMPLETED", "LIQUIDATED"].includes(contract.status);
  if (!customerSignature && !companySignature && !contract.customerSignedAt && !signed) return null;
  return (
    <section className="space-y-6">
      <h3 className="text-support font-semibold">Chữ ký</h3>
      {!customerSignature && contract.customerSignedAt ? (
        <p className="text-note">Khách hàng ký lúc {formatDateTime(contract.customerSignedAt)}</p>
      ) : null}
      {customerSignature || companySignature ? (
        <div className="grid gap-x-14 gap-y-6 @2xl:grid-cols-2">
          {customerSignature ? (
            <SignatureDetails
              title="Bên mua"
              party={contract.buyer?.name}
              signature={customerSignature}
            />
          ) : null}
          {companySignature ? (
            <SignatureDetails
              title="Bên bán"
              party={contract.seller?.name}
              signature={companySignature}
            />
          ) : null}
        </div>
      ) : null}
      {signed && verificationCode ? <VerificationCode code={verificationCode} /> : null}
    </section>
  );
}
function RevisionEnd({ text }: { text: string | null }) {
  return text ? <p className="break-words whitespace-pre-wrap">{text}</p> : null;
}
export function ContractRevisions({ contract }: { contract: Contract }) {
  const query = useContractRevisions(contract.orderId, (contract.revision ?? 1) > 1);
  if ((contract.revision ?? 1) <= 1 || query.data === null) return null;
  return (
    <section className="space-y-3">
      <h3 className="text-support font-semibold">
        Các phiên bản <span className="font-normal">(hiện tại là bản {contract.revision})</span>
      </h3>
      {query.isPending && (
        <p role="status" className="text-ink-secondary text-note">
          Đang tải lịch sử…
        </p>
      )}
      {query.isError && (
        <Notice
          urgent
          title="Chưa tải được lịch sử phiên bản"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
      <ol className="text-note border-border-default divide-border-default divide-y border-y empty:hidden">
        {query.data?.map((revision, index) => (
          <li key={revision.revision ?? index} className="space-y-1 py-4">
            <p className="font-semibold tabular-nums">
              Phiên bản {revision.revision ?? "?"}
              {revision.sentAt && ` · ${formatDateTime(revision.sentAt)}`}
            </p>
            <RevisionEnd text={revisionEndText(revision)} />
            {revision.changeRequestedAt && (
              <p className="text-ink-secondary">
                {revision.changeCause === "SUPPLEMENT"
                  ? FLOW_TEXT.revisionAmendedAt(formatDateTime(revision.changeRequestedAt))
                  : FLOW_TEXT.revisionRequestedAt(formatDateTime(revision.changeRequestedAt))}
              </p>
            )}
            {revision.documentAvailable && revision.revision && (
              <ContractLinkButton
                label={`Tải phiên bản ${revision.revision}`}
                load={() => getRevisionDocument(contract.orderId, revision.revision!)}
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
