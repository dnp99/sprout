import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { accounts, transactions, users } from "./schema";

/**
 * Bank sync (plan 040). Personal data: everything here belongs to one user and
 * is never read by a group ledger. See docs/bank-sync.md.
 */

/** One bank sign-in (a Plaid "Item"), which can cover several accounts. */
export const bankConnections = pgTable(
  "bank_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    plaidItemId: text("plaid_item_id").notNull().unique(),
    institutionName: text("institution_name").notNull(),
    // Only ever ciphertext; see src/lib/bank-sync/token-crypto.ts.
    accessTokenEncrypted: text("access_token_encrypted").notNull(),
    // Which key encrypted the token, so keys can be rotated without downtime.
    keyVersion: integer("key_version").notNull(),
    // Last fully saved sync position. Null = never synced.
    cursor: text("cursor"),
    // "choosing" (accounts not picked yet) | "active"
    // | "expiring" (works, but the bank ends access soon) | "needs_reconnect"
    status: text("status").notNull().default("active"),
    // Chosen by the person (today until then); anything the bank dates earlier is ignored.
    startDate: date("start_date").notNull(),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    lastErrorCode: text("last_error_code"),
    // When the person agreed that Sprout saves balances. Null = none may be stored.
    balancesAcceptedAt: timestamp("balances_accepted_at", { withTimezone: true }),
    // When the stores' logos in its history were read. Null = read them with the next sync.
    logosReadAt: timestamp("logos_read_at", { withTimezone: true }),
    // An expiring lock, so a crashed sync cannot block the connection forever.
    syncLockedUntil: timestamp("sync_locked_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("bank_connections_user_idx").on(t.userId)],
);

/**
 * What the bank reported, kept apart from the ledger row the person sees and
 * edits. It outlives that row, so a deleted purchase is not added again, and
 * comparing the two shows whether the person changed an amount or date.
 */
export const bankTransactions = pgTable(
  "bank_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    plaidTransactionId: text("plaid_transaction_id").notNull().unique(),
    merchant: text("merchant").notNull(),
    // Signed cents in Sprout's convention (negative = expense), not Plaid's.
    amountCents: integer("amount_cents").notNull(),
    occurredOn: date("occurred_on").notNull(),
    // The ledger row this produced or matched. Null while in review, when
    // dismissed, or after the person deleted that row.
    transactionId: uuid("transaction_id").references(() => transactions.id, {
      onDelete: "set null",
    }),
    // False when it matched something the person entered, which sync must never delete.
    createdLedgerRow: boolean("created_ledger_row").notNull().default(false),
    // "linked" | "review" (waiting in Check these) | "dismissed" (not in Personal)
    // | "kept" (asked about a group expense; both stay)
    state: text("state").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("bank_transactions_user_state_idx").on(t.userId, t.state),
    index("bank_transactions_account_idx").on(t.accountId),
    // One ledger row can stand for at most one bank transaction.
    uniqueIndex("bank_transactions_transaction_uq").on(t.transactionId),
  ],
);

/**
 * Purchases the bank has not posted yet, shown under Upcoming and counted nowhere.
 * Gone when they post, vanish or the bank is disconnected.
 */
export const bankPending = pgTable(
  "bank_pending",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    connectionId: uuid("connection_id")
      .notNull()
      .references(() => bankConnections.id, { onDelete: "cascade" }),
    // Null only for purchases saved before this column existed. They go when they
    // post, so nothing fills it in.
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "cascade" }),
    plaidTransactionId: text("plaid_transaction_id").notNull().unique(),
    merchant: text("merchant").notNull(),
    amountCents: integer("amount_cents").notNull(),
    occurredOn: date("occurred_on").notNull(),
  },
  (t) => [index("bank_pending_connection_idx").on(t.connectionId)],
);

/**
 * Access tokens still to be revoked at Plaid after their connection is gone.
 * Deliberately holds no user reference: it must survive account deletion, and
 * must not keep any detail about the person who left.
 */
export const bankTokenRevocations = pgTable(
  "bank_token_revocations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accessTokenEncrypted: text("access_token_encrypted").notNull(),
    keyVersion: integer("key_version").notNull(),
    attempts: integer("attempts").notNull().default(0),
    availableAt: timestamp("available_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("bank_token_revocations_due_idx").on(t.availableAt)],
);

/**
 * Sprout's own copies of store logos, by store name, shared by everyone. Deliberately
 * holds nothing about who shopped there. See docs/merchant-logos.md.
 */
export const merchantLogos = pgTable("merchant_logos", {
  // In the image's address, so an address says nothing about the store asked for.
  id: uuid("id").defaultRandom().primaryKey(),
  // `merchantKey` of the store's name.
  merchantKey: text("merchant_key").notNull().unique(),
  // A PNG in base64, a few kilobytes.
  image: text("image").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type BankConnectionRow = typeof bankConnections.$inferSelect;
export type BankTransactionRow = typeof bankTransactions.$inferSelect;
export type BankTokenRevocationRow = typeof bankTokenRevocations.$inferSelect;
