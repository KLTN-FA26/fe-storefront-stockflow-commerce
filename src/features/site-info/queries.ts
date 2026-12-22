"use client";

import { useQuery } from "@tanstack/react-query";

import { getPrintFacts, getSellerProfile } from "./api";

export const siteInfoKeys = {
  all: ["site-info"] as const,
  sellerProfile: () => [...siteInfoKeys.all, "seller-profile"] as const,
  printFacts: () => [...siteInfoKeys.all, "print-facts"] as const,
};

/** Configuration that changes rarely: read once per visit, and a failure is not retried in a loop. */
const STABLE = { staleTime: 30 * 60_000, retry: 1, refetchOnWindowFocus: false } as const;

export function useSellerProfile() {
  return useQuery({ queryKey: siteInfoKeys.sellerProfile(), queryFn: getSellerProfile, ...STABLE });
}

export function usePrintFacts() {
  return useQuery({ queryKey: siteInfoKeys.printFacts(), queryFn: getPrintFacts, ...STABLE });
}
