"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";

import { useAddressBook } from "@/hooks/use-address-book";

import { getProjectQuoteOptions } from "../api-quote-requests";
import { projectKeys } from "../project-queries";
import {
  SEPARATE_DESTINATION,
  conflictsFromOptions,
  conflictSignature,
  mergeConflictsFromOptions,
  dealTargetId,
  quoteConflictRows,
  unapprovedForMerge,
  withForeseenReasons,
} from "../quote-options-rules";
import { quotePreparationRefusal } from "../quote-preparation-refusal";
import { useProjectQuoteRequests } from "../quote-request-queries";
import { keptDatesOf, type KeptDates } from "../quote-request-rules";
import { dealsOf, preparedQuoteInput } from "../quote-preparation-state";

import type { QuoteDeal, QuoteOptions } from "../quote-options-dto";
import type { QuoteConflict, WhenAlreadyAsked } from "../quote-options-schemas";
import type { Values } from "../quote-preparation-state";
import type { ProjectQuoteRequest, ProjectQuoteRequestInput } from "../types";

/**
 * Shared by the project, a design and a batch. A choice is never guessed or sent automatically.
 * `allowMerge` (an add through `quote-request-lines` only, flow audit §4.3) offers "Gộp vào báo giá
 * QT-… đang làm" beside "Báo giá riêng" when quote-options names a live deal of the address.
 */
export function useQuotePreparation(
  projectId: string,
  initialAddress?: string | null,
  editRequest?: ProjectQuoteRequest,
  { allowMerge = false }: { allowMerge?: boolean } = {},
) {
  const client = useQueryClient();
  const book = useAddressBook();
  const form = useForm<Values>({
    defaultValues: {
      deliveryAddressId: initialAddress ?? "",
      destination: SEPARATE_DESTINATION,
      choices: {},
    },
  });
  const typedAddress = useWatch({ control: form.control, name: "deliveryAddressId" });
  const destination = useWatch({ control: form.control, name: "destination" });
  const choices = useWatch({ control: form.control, name: "choices" });
  const addresses = book.addresses?.filter((address) => address.type === "SHIPPING") ?? [];
  const addressId = editRequest
    ? (editRequest.deliveryAddressId ?? "")
    : typedAddress || addresses.find((address) => address.defaultAddress)?.addressId || "";
  const options = useQuery({
    queryKey: projectKeys.quoteOptions(projectId, addressId),
    queryFn: ({ signal }) => getProjectQuoteOptions(projectId, addressId || undefined, signal),
    enabled: !book.isLoading && !book.error,
    retry: false,
    staleTime: 0,
  });
  const deals = dealsOf(options.data, allowMerge);
  const target = deals.find((deal) => dealTargetId(deal) === destination && deal.mergeable) ?? null;
  // A merge ask waiting on the chosen quote keeps its own dates: read from the project's requests.
  const requests = useProjectQuoteRequests(target?.pendingMergeAsk ? projectId : null);
  const [conflicts, setConflicts] = useState<QuoteConflict[]>([]);
  const [server, setServer] = useState<{ key: string; conflicts: QuoteConflict[] } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // The conflicts and their choices belong to one address and one destination.
  const scope = () => addressId + "|" + form.getValues("destination");
  const inputKey = (input: ProjectQuoteRequestInput) => JSON.stringify([scope(), input.lines]);
  const askDestinationAgain = (text: string) => {
    form.setValue("destination", "");
    setMessage(text);
    void client.invalidateQueries({ queryKey: projectKeys.quoteOptionsAll(projectId) });
  };
  const capture = (error: unknown, input: ProjectQuoteRequestInput) => {
    const refusal = quotePreparationRefusal(error, target?.quoteNumber);
    if (!refusal) return;
    if (refusal.conflicts) {
      // BE's null reasons read as the forecast named them, so the hint under a conflict holds still.
      const named = withForeseenReasons(refusal.conflicts, target !== null);
      setMessage(L.alreadyAsked);
      setServer({ key: inputKey(input), conflicts: named });
      setConflicts(named);
      form.setValue("choices", {});
    }
    if (refusal.destination) askDestinationAgain(refusal.destination);
    if (refusal.invalidAddress) {
      form.setError("deliveryAddressId", { message: L.addressInvalid });
      void book.refetch();
    }
  };
  /** The deal chosen, read again; null for the address's own request; "refused" when unusable. */
  const dealChosen = (fresh: QuoteOptions): QuoteDeal | null | "refused" => {
    const chosen = form.getValues("destination");
    const live = dealsOf(fresh, allowMerge);
    if (!chosen) {
      if (!live.some((deal) => deal.mergeable)) return null;
      setMessage(M.chooseDestination);
      return "refused";
    }
    if (chosen === SEPARATE_DESTINATION) return null;
    const deal = live.find((one) => dealTargetId(one) === chosen && one.mergeable);
    if (deal) return deal;
    askDestinationAgain(M.chooseDestination);
    return "refused";
  };
  /**
   * quote-options could not be read (an error, a timeout, a BE not deployed yet): the ask is sent
   * anyway, with a small note, and the BE decides. Only the choices the BE itself asked for (a
   * refusal of these very lines) must be made first; a merge target keeps the version last read.
   */
  const failOpen = (input: ProjectQuoteRequestInput): ProjectQuoteRequestInput | null => {
    const found = !editRequest && server?.key === inputKey(input) ? server.conflicts : [];
    setConflicts(found);
    const signature = conflictSignature(found, scope());
    const missing = found.some((conflict) => {
      const selected = form.getValues("choices")[conflict.designId];
      return selected?.signature !== signature || !conflict.choices.includes(selected.choice);
    });
    if (missing) {
      setMessage(L.alreadyAsked);
      return null;
    }
    setMessage(L.optionsUnchecked);
    return preparedQuoteInput(input, {
      addressId,
      deal: target,
      found,
      choices: form.getValues("choices"),
    });
  };
  const prepare = async (
    input: ProjectQuoteRequestInput,
  ): Promise<ProjectQuoteRequestInput | null> => {
    if (book.isLoading || book.error || checking) return null;
    setChecking(true);
    setMessage(null);
    form.clearErrors("deliveryAddressId");
    try {
      const fresh = await client
        .fetchQuery({
          queryKey: projectKeys.quoteOptions(projectId, addressId),
          queryFn: ({ signal }) =>
            getProjectQuoteOptions(projectId, addressId || undefined, signal),
          staleTime: 0,
          retry: false,
        })
        .catch(() => null);
      // Fail-open: the options are a forecast; the BE checks the ask again on submit and answers
      // a design asked again with 409 QUOTE_REQUEST_DESIGN_ALREADY_ASKED (`details.conflicts`).
      if (!fresh) return failOpen(input);
      const deal = dealChosen(fresh);
      if (deal === "refused") return null;
      if (deal && unapprovedForMerge(fresh, input).length > 0) {
        setMessage(M.approvedOnly);
        return null;
      }
      // BE request() replaces the complete named request and never reads whenAlreadyAsked: an edit
      // asks nothing about its own lines. Only an add (addLines) resolves designs asked again.
      const available = editRequest
        ? []
        : deal
          ? mergeConflictsFromOptions(fresh, input, deal)
          : conflictsFromOptions(fresh, input);
      const found = server?.key === inputKey(input) ? server.conflicts : available;
      setConflicts(found);
      const signature = conflictSignature(found, scope());
      const missing = found.some((conflict) => {
        const selected = form.getValues("choices")[conflict.designId];
        return selected?.signature !== signature || !conflict.choices.includes(selected.choice);
      });
      if (missing) {
        setMessage(L.alreadyAsked);
        return null;
      }
      return preparedQuoteInput(input, {
        addressId,
        deal,
        found,
        choices: form.getValues("choices"),
      });
    } catch (error) {
      capture(error, input);
      setMessage(L.optionsError);
      return null;
    } finally {
      setChecking(false);
    }
  };
  /**
   * The conflicts of what is typed now (`draft`, UX round 3 K5): a design already asked is asked
   * about as soon as it is picked, from the options read for the address. A refusal of the same
   * lines keeps the BE's own; an edit asks nothing, as `prepare` does.
   */
  const foresee = (draft: ProjectQuoteRequestInput): QuoteConflict[] => {
    if (editRequest || !options.data) return conflicts;
    if (server?.key === inputKey(draft)) return server.conflicts;
    return target
      ? mergeConflictsFromOptions(options.data, draft, target)
      : conflictsFromOptions(options.data, draft);
  };
  return {
    book,
    addresses,
    addressId,
    form,
    choices,
    options,
    deals,
    destination,
    target,
    /** What an add sending no date keeps: `openRequest`'s dates, or the chosen merge ask's. */
    keptDates: (openRequest: KeptDates | null | undefined) =>
      keptDatesOf(openRequest, target, requests.data),
    conflicts: quoteConflictRows(conflicts, options.data),
    foresee,
    /** The rows `QuoteConflictFields` shows for a list from `foresee`. */
    rowsOf: (raw: readonly QuoteConflict[]) => quoteConflictRows(raw, options.data),
    message,
    checking,
    prepare,
    capture,
    blocked: book.isLoading || !!book.error || checking,
    chooseDestination: (value: string) => {
      form.setValue("destination", value);
      setConflicts([]);
      setServer(null);
      setMessage(null);
    },
    /** `shown`: the conflicts on screen (`foresee`'s), else those the last send found. */
    choose: (
      designId: string,
      choice: WhenAlreadyAsked,
      shown: readonly QuoteConflict[] = conflicts,
    ) =>
      form.setValue(`choices.${designId}`, {
        choice,
        signature: conflictSignature(shown, scope()),
      }),
    selected: (designId: string, shown: readonly QuoteConflict[] = conflicts) =>
      choices?.[designId]?.signature === conflictSignature(shown, scope())
        ? choices[designId]?.choice
        : undefined,
  };
}
export type QuotePreparation = ReturnType<typeof useQuotePreparation>;
