"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { DocumentChain, type DocumentChainStep } from "@/components/storefront/document-chain";

import { LANDING_LINKS } from "./data/landing-facts";
import { LandingSection, SectionLead, SectionLink, SectionTitle } from "./section";
import { Sheet, type SheetKind } from "./standins";

const PAPERS: readonly { kind: SheetKind; name: string; says: string }[] = [
  { kind: "D1", name: "Báo giá", says: "Giá theo thùng cho từng mẫu, ngày hết hiệu lực." },
  {
    kind: "D2",
    name: "Hợp đồng",
    says: "Các đợt giao, các đợt thanh toán, dung sai, bảo hành, mẫu in. Trang cuối có mã QR để kiểm hợp đồng.",
  },
  {
    kind: "D3",
    name: "Phiếu giao hàng",
    says: "Số thùng của từng lần giao, biển số xe, mã vận đơn.",
  },
  { kind: "D4", name: "Hoá đơn điện tử", says: "Một hoá đơn VAT cho mỗi lần giao." },
];

/** The account's five-step strip with sample states: where a deal stands, never a document number. */
const SAMPLE_CHAIN: readonly DocumentChainStep[] = [
  { label: "Báo giá", detail: "Đã chấp nhận" },
  { label: "Đơn hàng", detail: "Đang sản xuất" },
  { label: "Hợp đồng", detail: "Đã ký" },
  { label: "Thanh toán", detail: "Đã trả 1/3 đợt", state: "active" },
  { label: "Hoá đơn" },
];

/** Where the sheet `back` places behind the one on top rests: a step right and down, a slight turn. */
const REST = [
  "z-[3] translate-x-0 translate-y-0 rotate-0",
  "z-[2] translate-x-[5.5rem] translate-y-3 rotate-2",
  "z-[1] translate-x-[11rem] translate-y-6 rotate-[4deg]",
  "z-0 translate-x-[16.5rem] translate-y-9 rotate-[6deg]",
] as const;

/**
 * Section 6, the proof: the papers the system draws up for one deal. The sheets are dealt in the deal's own order
 * as the desk is scrolled past - quote, contract, delivery note, invoice - until the visitor picks one; picking a
 * name brings its sheet to the top (320 ms slide; a 150 ms cross-fade for reduced motion, which also deals nothing).
 */
export function DocumentDesk() {
  const [top, setTop] = useState(0);
  const desk = useRef<HTMLDivElement>(null);
  const picked = useRef(false);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.create({
        trigger: desk.current,
        start: "top 62%",
        end: "bottom 46%",
        onUpdate: (self) => {
          if (picked.current) return;
          setTop(Math.min(PAPERS.length - 1, Math.floor(self.progress * PAPERS.length)));
        },
      });
    });
    return () => media.revert();
  }, []);
  return (
    <LandingSection labelledBy="desk-title">
      <div className="grid grid-cols-12 items-start gap-x-6">
        <div className="col-span-5">
          <SectionTitle id="desk-title">Mỗi chặng để lại một tờ giấy</SectionTitle>
          <SectionLead className="mt-6">
            Hệ thống lập các chứng từ này cho mỗi đơn hàng. Bạn tải được từng tờ trong tài khoản.
          </SectionLead>
          <ul className="border-border-default mt-10 border-t">
            {PAPERS.map((paper, index) => (
              <li key={paper.kind} className="border-border-default border-b">
                <button
                  type="button"
                  aria-pressed={index === top}
                  onClick={() => {
                    picked.current = true;
                    setTop(index);
                  }}
                  className="focus-visible:ring-accent group flex w-full flex-col items-start gap-1 py-4 text-left focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      "font-display text-xl leading-7 font-semibold transition-colors",
                      index === top
                        ? "text-ink-primary"
                        : "text-ink-tertiary group-hover:text-ink-primary",
                    )}
                  >
                    {paper.name}
                  </span>
                  <span
                    className={cn(
                      "text-ink-secondary text-[0.9375rem] leading-6",
                      index === top ? "block" : "sr-only",
                    )}
                  >
                    {paper.says}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <SectionLink href={LANDING_LINKS.verifyContract} className="mt-8">
            Xác minh một hợp đồng
          </SectionLink>
        </div>
        <div className="col-span-7">
          <div
            ref={desk}
            className="relative isolate h-[34rem] overflow-hidden bg-[#1d140d] bg-[url(/landing/real/desk-wood.webp)] bg-cover bg-center"
            aria-hidden="true"
          >
            {PAPERS.map((paper, index) => {
              const back = (index - top + PAPERS.length) % PAPERS.length;
              return (
                <div
                  key={paper.kind}
                  className={cn(
                    "absolute top-12 left-14 aspect-[210/297] w-[19rem] origin-bottom-left shadow-[0_2px_4px_rgb(0_0_0/0.35),0_18px_36px_rgb(0_0_0/0.45)] transition-transform duration-[320ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                    REST[back],
                  )}
                >
                  <Sheet kind={paper.kind} />
                  {/* The desk's own evening light on the paper. */}
                  <span className="absolute inset-0 bg-[linear-gradient(105deg,#fff3df,#c9beb0)] mix-blend-multiply" />
                </div>
              );
            })}
          </div>
          <p className="text-ink-tertiary mt-2 text-sm leading-[1.375rem]">
            Chứng từ mẫu do hệ thống lập
          </p>
        </div>
      </div>
      <div className="mt-16">
        <p className="text-ink-secondary mb-4 text-[1.0625rem] leading-7">
          Trong tài khoản, năm mốc này cho bạn biết đơn đang ở đâu.{" "}
          <span className="text-ink-tertiary text-sm">Dữ liệu minh hoạ</span>
        </p>
        <DocumentChain steps={SAMPLE_CHAIN} />
      </div>
    </LandingSection>
  );
}
