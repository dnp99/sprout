import type { Goal, RecurringItem } from "@/lib/types";
import type { GroupPersonalContext } from "@/lib/group-personal/dto";
/** App-facing group records keep dates as strings and money as integer cents. */
export interface GroupMember {
  id: string;
  name: string;
  role: string;
  status: string;
  userId: string | null;
}
export interface GroupCategory {
  sortOrder?: number;
  id: string;
  parentId?: string | null;
  name: string;
  emoji: string;
  color: string;
  archived: boolean;
}
export interface GroupShare {
  memberId: string;
  amountCents: number;
  weight: number;
}
export type CustomSplitMethod = "percentage" | "amount" | "shares";
/** A one-off split on a single expense. Values are basis points, cents or
 * whole-number parts by method; a zero states that a member owes nothing. */
export interface CustomSplit {
  method: CustomSplitMethod;
  values: { memberId: string; value: number }[];
}
export interface SplitSnapshot {
  /** Set when the record's own split was applied; absent means category rule. */
  customMethod?: CustomSplitMethod;
  amountCents: number;
  categoryId: string | null;
  payerId: string | null;
  occurredOn: string;
  kind: string;
  settlement: boolean;
  shares: GroupShare[];
}
export interface GroupSplitResult {
  snapshot: SplitSnapshot;
  review: "current" | "pending" | "excluded";
  reviewedVersion: number;
  calculatedAt: string;
}
export interface GroupEntry {
  /** Overrides the category rule for this record only. */
  customSplit?: CustomSplit | null;
  incomeSourceId?: string | null;
  recurringItemId?: string | null;
  roundupSweptAt?: string | null;
  splitResult?: GroupSplitResult | null;
  id: string;
  authorId: string;
  payerId: string | null;
  categoryId: string | null;
  kind: string;
  amountCents: number;
  merchant: string;
  note: string;
  occurredOn: string;
  refundOf: string | null;
  settlement: boolean;
  splitMethod: string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  voidedAt: string | null;
  shares: GroupShare[];
}
export interface GroupRepayment {
  id: string;
  senderId: string;
  recipientId: string;
  recordedBy: string;
  amountCents: number;
  occurredOn: string;
  note: string;
  reversedAt: string | null;
  reversalReason: string | null;
}
export interface GroupListItem {
  id: string;
  name: string;
  revision: number;
  archivedAt: string | null;
  memberId: string;
  role: string;
}
/** One card on the Groups page. */
export interface GroupSummary {
  id: string;
  /** Active members only. */
  members: GroupMember[];
  /** Everyone's spending in the requested month. */
  spendingCents: number;
  /** The caller's all-time balance: positive when the group owes them. */
  balanceCents: number;
}
export interface GroupSplitDefault {
  method: string;
  valid: boolean;
  participants: { memberId: string; weight: number }[];
}
export interface GroupSnapshot {
  merchantRules?: { id: string; pattern: string; label: string; categoryId: string }[];
  goals?: Goal[];
  recurring?: RecurringItem[];
  group: GroupListItem;
  members: GroupMember[];
  categories: GroupCategory[];
  incomeSources?: { id: string; name: string }[];
  splitDefaults: GroupSplitDefault;
  categorySplitRules?: {
    categoryId: string;
    participants: { memberId: string; weight: number }[];
  }[];
  categorySplits?: (GroupSplitDefault & { categoryId: string })[];
  entries: GroupEntry[];
  /** Complete visible calendar range, independent of ledger pagination. */
  calendarEntries?: GroupEntry[];
  /** Complete non-voided ledger for payer/category reporting, never a paged slice. */
  reportEntries?: GroupEntry[];
  totalEntries: number;
  page: number;
  repayments: GroupRepayment[];
  balances: Record<string, number>;
  transfers: { from: string; to: string; amountCents: number }[];
  budget: { poolCents: number; allocations: Record<string, number>; exists: boolean };
  summary: {
    spendingCents: number;
    incomeCents: number;
    yourShareCents: number;
    youPaidCents: number;
    categorySpending: Record<string, number>;
  };
  activity: {
    id: string;
    actorId: string | null;
    action: string;
    /** Who or what it was about; empty when the event did not record it. */
    subject?: string;
    reason: string;
    createdAt: string;
  }[];
  invites: { id: string; expiresAt: string; used: boolean; revoked: boolean }[];
  /** Who takes over if the requesting owner leaves; null when nobody can. */
  nextOwnerId?: string | null;
  /** Requester-only Personal share context (plan 036); never other members'. */
  personal?: GroupPersonalContext;
}
