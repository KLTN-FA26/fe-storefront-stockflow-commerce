import type { MockChatDeps, StoredConversation } from "./chat";

export function projectOfConversation(c: StoredConversation, deps: MockChatDeps) {
  const context = c.contexts.find((x) => x.kind === "DESIGN_PROJECT");
  if (context)
    return {
      id: context.refId,
      name: context.label ?? deps.describe?.(context.kind, context.refId)?.label ?? null,
    };
  const quoteContext = c.contexts.find((x) => x.kind === "QUOTE");
  const quote = quoteContext ? deps.quotePayload?.(quoteContext.refId) : null;
  if (typeof quote?.projectId === "string")
    return {
      id: quote.projectId,
      name: typeof quote.projectName === "string" ? quote.projectName : null,
    };
  const payload = c.messages.find((m) => typeof m.card?.payload.projectId === "string")?.card
    ?.payload;
  return typeof payload?.projectId === "string"
    ? {
        id: payload.projectId,
        name: typeof payload.projectName === "string" ? payload.projectName : null,
      }
    : null;
}

export function latestCardStatus(c: StoredConversation) {
  const message = c.messages.findLast(
    // BE latestOpenCardOf: the newest OPEN card, but never a rating survey (it waits on nobody's work).
    (m) => m.visibility === "CUSTOMER" && m.card?.state === "OPEN" && m.card.kind !== "CSAT_SURVEY",
  );
  const card = message?.card;
  if (!message || !card) return null;
  const p = card.payload;
  return {
    cardKind: card.kind,
    status: p.status ?? null,
    number: p.number ?? p.quoteNumber ?? p.contractNumber ?? p.orderNumber ?? null,
    messageId: message.id,
    seq: message.seq,
    sentAt: message.sentAt,
  };
}

/**
 * A project's dossier when no conversation is about it yet (BE reads it from the project, not from a
 * conversation): the project, with no card to point at. The chat mock does not read the design
 * mock's store, so its requests / quotes / orders are not listed here.
 */
export function emptyDossier(projectId: string, deps: MockChatDeps) {
  const described = deps.describe?.("DESIGN_PROJECT", projectId) ?? null;
  return {
    project: {
      id: projectId,
      name: described?.label ?? "Dự án",
      status: described?.status ?? "ACTIVE",
    },
    requests: [],
    quotes: [],
    orders: [],
  };
}

/** `statusOf`: where an order stands now; its contract's card does not say. */
export function dossierFromConversation(
  c: StoredConversation,
  deps: MockChatDeps,
  statusOf: (orderId: string) => string | null,
) {
  const project = projectOfConversation(c, deps);
  const cards = c.messages.filter((m) => m.visibility === "CUSTOMER" && m.card && !m.deleted);
  const location = (m: (typeof cards)[number]) => ({
    conversationId: c.id,
    messageId: m.id,
    seq: m.seq,
  });
  return {
    project: { id: project?.id, name: project?.name ?? "Dự án", status: "ACTIVE" },
    requests: cards
      .filter((m) => m.card?.kind === "QUOTE_REQUEST")
      .map((m) => {
        const p = m.card?.payload ?? {};
        const lines = Array.isArray(p.lines) ? p.lines : [];
        return {
          id: p.requestId,
          status: p.status ?? "OPEN",
          outcome: p.outcome ?? null,
          merge: p.merge ?? null,
          deliveryAddressLabel: p.deliveryAddressLabel ?? null,
          lineCount: lines.length,
          approvedCount: lines.filter((l) => l.designStatus === "APPROVED").length,
          card: location(m),
          // BE ProjectDossierService.Request: the quote drawn from it (outcome QUOTED), once sent.
          quoteId: p.outcome === "QUOTED" ? (p.quoteId ?? null) : null,
          quoteNumber: p.outcome === "QUOTED" ? (p.quoteNumber ?? null) : null,
        };
      }),
    quotes: cards
      .filter((m) => m.card?.kind === "QUOTE")
      .map((m) => {
        const p = m.card?.payload ?? {};
        return {
          quote: {
            id: p.quoteId,
            number: p.number,
            kind: p.kind ?? "STANDARD",
            baseNumber: p.baseNumber ?? null,
            status: p.status,
            revision: p.revision ?? 1,
            revising: p.revising ?? false,
            validUntil: p.validUntil,
            sentAt: p.sentAt,
            deliveryAddressLabel: null,
            revisionCause: p.revising ? (p.revisionCause ?? null) : null,
            revisionNote: p.revising ? (p.revisionNote ?? null) : null,
          },
          card: location(m),
        };
      }),
    orders: cards
      .filter((m) => m.card?.kind === "CONTRACT" && m.card.payload.orderNumber)
      .map((m) => {
        const p = m.card?.payload ?? {};
        return {
          id: p.orderId,
          number: p.orderNumber,
          status: statusOf(String(p.orderId)) ?? "PENDING_PAYMENT",
          total: p.totalAmount ?? 0,
          currency: p.currency ?? "VND",
          quoteNumber: null,
          amendments: [],
          contract: {
            contract: {
              id: p.contractId,
              number: p.number,
              status: p.status,
              revision: p.revision ?? 1,
              sentAt: p.sentAt,
              signBy: p.signBy,
            },
            card: location(m),
          },
        };
      }),
  };
}
