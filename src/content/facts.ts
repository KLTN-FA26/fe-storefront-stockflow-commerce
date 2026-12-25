/**
 * The figures the content pages repeat, written once. Each is the back end's default at the time of writing, with
 * its source; a contract may carry its own value, and the pages say "mặc định" where that is so. Print figures
 * (colours, minimums, lead times) are NOT here: they come from the back end (features/site-info), because staff change
 * them at runtime. Rows of docs/content-sources.md point at the same sources.
 */
export const FACTS = {
  /** BE application.yml `order.quote.draft-from-request-validity` P14D, "until Sales change it". */
  quoteValidityDays: 14,
  /** BE application.yml `order.contract.sign-days`; past it nothing is cancelled. */
  signDays: 7,
  /** BE application.yml `order.contract-signing.otp-lifetime`, ContractSignOtps.java:60-63: an e-mail code lasts 10 minutes, 5 wrong tries. */
  otpMinutes: 10,
  otpTries: 5,
  /** BE customer/api/DefaultPaymentSchedule.java:28: the signing installment, days from signing. */
  signingInstallmentDays: 3,
  /** BE payment/internal/domain/Installment.java:246: a fee item is due this many days after it is raised. */
  feeDueDays: 3,
  /** BE application.yml `order.contract.free-sample-rounds`. */
  freeSampleRounds: 2,
  /** BE application.yml `order.sample-reminder.after-days`. */
  sampleReminderDays: 2,
  /** BE application.yml `order.contract.quantity-tolerance-percent`. */
  tolerancePercent: 5,
  /** BE application.yml `order.contract.warranty-months`. */
  warrantyMonths: 6,
  /** BE application.yml `order.contract.penalty-percent`. */
  penaltyPercent: 8,
  /** BE application.yml `order.contract.failed-delivery-reply-days`. */
  failedDeliveryReplyDays: 7,
  /** BE V20270401000300__ordering_contract_shortfall_terms.sql:9, 28-29: default shortfall_choice_days. */
  shortfallChoiceDays: 7,
  /** BE order/internal/domain/ReturnPolicy.java:51-54 defaults(). */
  returnWindowDays: 7,
  returnShipDays: 14,
  returnPhotosMax: 10,
  /** BE application.yml `chat.*`. */
  chatDays: "thứ Hai đến thứ Bảy",
  chatHours: "08:00–17:30",
  chatFirstReplyMinutes: 15,
  chatResolveWorkingDays: 2,
  /** BE messages_vi.properties, contract clause `disputes.court`. */
  disputeTalkDays: 30,
  /** BE messages_vi.properties, contract clause `forceMajeure.notice`. */
  forceMajeureNoticeDays: 7,
} as const;
