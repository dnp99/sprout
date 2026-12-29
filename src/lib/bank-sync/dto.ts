/** Shapes shared by the bank sync API and the Accounts page. No tokens or Plaid ids
 *  for connections ever appear here. */

export interface BankConnection {
  id: string;
  institutionName: string;
  /** "choosing" = signed in at the bank, but accounts were not picked yet.
   *  "expiring" = still syncing, but the bank will want a new sign-in soon. */
  status: "choosing" | "active" | "expiring" | "needs_reconnect";
  startDate: string;
  /** When a sync last worked, or null before the first one. */
  lastSyncedAt: string | null;
  /** They agreed that Sprout saves balances, which date from `lastSyncedAt`. */
  showsBalances: boolean;
  accounts: BankAccount[];
}

/** Only deposit and credit card accounts can be connected. */
export interface BankAccount {
  id: string;
  name: string;
  mask: string | null;
  type: "depository" | "credit";
  /** Plaid's finer kind, or null until a sync has reported it. */
  subtype: string | null;
  /** Money in the account, or owed on a credit card (negative = in their favour). Null
   *  when unknown or not agreed to. */
  balanceCents: number | null;
}

export interface BankSyncStatus {
  /** Whether this person may connect. False with connections listed means the
   *  feature was switched off, and only disconnecting is offered. */
  enabled: boolean;
  connections: BankConnection[];
}

export interface BankAccountChoice {
  id: string;
  name: string;
  mask: string | null;
  /** Why it cannot be synced, or null when it can. */
  unavailable: "currency" | "type" | "connected" | null;
}

export interface BankAccountOptions {
  accounts: BankAccountChoice[];
  today: string;
  /** Plaid was asked for this much history, so nothing earlier can arrive. */
  earliest: string;
  /** Starting later is allowed, to begin fresh next month for example. */
  latest: string;
}

/** Reported by the bank but not posted yet: shown under Upcoming, counted nowhere. */
export interface BankPendingItem {
  id: string;
  /** Null when an earlier version of Sprout saved it. */
  accountId: string | null;
  merchant: string;
  amountCents: number;
  occurredOn: string;
}

/** Reported by the bank, but held by a group instead of Personal. Shown on Accounts only. */
export interface BankGroupItem extends BankPendingItem {
  accountId: string;
  /** As stored, so it may start with the group's emoji. */
  groupName: string;
}

/** Something a bank transaction might already be. */
export interface BankReviewMatch {
  id: string;
  /** In Personal, a group expense they paid, or a repayment in a group. */
  type: "entry" | "expense" | "repayment";
  merchant: string;
  amountCents: number;
  occurredOn: string;
  groupName: string | null;
}

/** One question in "Check these". */
export interface BankReviewItem {
  id: string;
  /** "new" = not in Personal until answered. "group" = in Personal, and a group
   *  expense for it was recorded later. "removed" = in Personal and edited, and the
   *  bank has since removed it. */
  question: "new" | "group" | "removed";
  accountName: string;
  merchant: string;
  amountCents: number;
  occurredOn: string;
  /** Likeliest first. Empty for "removed", or when they were deleted meanwhile. */
  matches: BankReviewMatch[];
  /** Its only match is almost certainly it, so it can be answered along with others. */
  clear: boolean;
}

/** "This group expense covers it", said about several purchases at once. */
export interface BankReviewCovered {
  id: string;
  /** The group expense that was shown. */
  matchId: string;
}

/** Each is saved in turn while the person waits. */
export const MAX_COVERED = 100;

export type BankReviewAnswer =
  /** It is this Personal entry. */
  | { action: "same"; transactionId: string }
  /** It belongs in Personal as well, or stays there. */
  | { action: "keep" }
  /** It does not belong in Personal, for example because a group covers it. */
  | { action: "leaveOut"; /** Refuse if this is no longer a match. */ matchId?: string };
