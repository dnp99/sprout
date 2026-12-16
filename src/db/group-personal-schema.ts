import {
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { categories, transactions, users } from "./schema";
import { groupCategories, groupEntries, groupMembers, groups } from "./group-schema";

/**
 * Plan 036 — a member's own share of group expenses, copied into their own
 * Personal ledger. Every table here is personal data: it cascades with the
 * account, while group-side deletes only `set null` the link so a personal row
 * never disappears because someone else changed the group.
 */

/** Why a linked personal amount is what it is; recomputed on every group write. */
export type ShareBasis = {
  totalCents: number;
  shareCents: number;
  refundShareCents: number;
  /** Basis points of the member's split weight (10000 = 100%). */
  weight: number;
  source: "saved" | "estimate";
};

/** One row per personal copy. The copy itself is an ordinary `transactions` row. */
export const transactionGroupLinks = pgTable(
  "transaction_group_links",
  {
    transactionId: uuid("transaction_id")
      .primaryKey()
      .references(() => transactions.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
    groupEntryId: uuid("group_entry_id").references(() => groupEntries.id, {
      onDelete: "set null",
    }),
    // "mine" | "others" — who recorded the group expense.
    origin: text("origin").notNull(),
    shareBasis: jsonb("share_basis").$type<ShareBasis>().notNull(),
    // Set when the member edits the copy's amount/date by hand; sync then stops.
    detachedAt: timestamp("detached_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("transaction_group_links_user_entry_uq").on(t.userId, t.groupEntryId),
    index("transaction_group_links_group_idx").on(t.groupId),
  ],
);

/** Remembers which personal category a member picked for a group category. */
export const groupCategoryPersonalMaps = pgTable(
  "group_category_personal_maps",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupCategoryId: uuid("group_category_id")
      .notNull()
      .references(() => groupCategories.id, { onDelete: "cascade" }),
    personalCategoryId: uuid("personal_category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.groupCategoryId] })],
);

/** Group Settings → "My Personal ledger". An absent row means every default. */
export const groupMemberPersonalPrefs = pgTable("group_member_personal_prefs", {
  memberId: uuid("member_id")
    .primaryKey()
    .references(() => groupMembers.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  showOption: boolean("show_option").notNull().default(true),
  // "Checked by default", then the member's last choice in this group.
  lastChecked: boolean("last_checked").notNull().default(true),
  addFromOthers: boolean("add_from_others").notNull().default(true),
  defaultCategoryId: uuid("default_category_id").references(() => categories.id, {
    onDelete: "set null",
  }),
});

/** One-time Personal notices ("added from Costco", "removed — voided"). Names
 * are captured at write time because the group may later be unreachable. */
export const groupPersonalNotices = pgTable(
  "group_personal_notices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
    // "othersAdded" | "voided"
    kind: text("kind").notNull(),
    merchant: text("merchant").notNull(),
    groupName: text("group_name").notNull(),
    seenAt: timestamp("seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("group_personal_notices_user_idx").on(t.userId, t.seenAt)],
);

export type TransactionGroupLinkRow = typeof transactionGroupLinks.$inferSelect;
export type GroupMemberPersonalPrefsRow = typeof groupMemberPersonalPrefs.$inferSelect;
