import type { ShareBasis } from "@/db/group-personal-schema";

/** A member's Group Settings → "My Personal ledger" choices for one group. */
export interface PersonalPrefs {
  showOption: boolean;
  lastChecked: boolean;
  addFromOthers: boolean;
  defaultCategoryId: string | null;
}

/** Plan 036 decisions: shown, checked, and adding from others' records — all on. */
export const DEFAULT_PERSONAL_PREFS: PersonalPrefs = {
  showOption: true,
  lastChecked: true,
  addFromOthers: true,
  defaultCategoryId: null,
};

/** Requester-only personal context carried in a group snapshot. Never includes
 * another member's settings or links. */
export interface GroupPersonalContext {
  prefs: PersonalPrefs;
  /** Group entry ids that have a copy in the requester's Personal ledger. */
  linkedEntryIds: string[];
  /** Remembered group category id → personal category id. */
  categoryMaps: Record<string, string>;
}

/** What a group save did to the requester's own Personal ledger (for the toast). */
export interface PersonalShareResult {
  action: "added" | "updated" | "removed";
  transactionId: string | null;
  amountCents: number;
  categoryId: string | null;
}

/** Link details attached to a personal transaction DTO. */
export interface TransactionGroupLink {
  groupId: string | null;
  groupName: string | null;
  groupEntryId: string | null;
  origin: "mine" | "others";
  basis: ShareBasis;
  detached: boolean;
}

export interface GroupPersonalNotice {
  id: string;
  kind: "othersAdded" | "voided";
  merchant: string;
  groupName: string;
  createdAt: string;
}
