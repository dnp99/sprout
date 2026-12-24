import { sql } from "drizzle-orm";
import { check, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./schema";

/**
 * Feature flags, edited by hand in Neon (docs/feature-flags.md). A flag with no
 * row is off, so shipping code never switches a feature on by itself.
 */
export const featureFlags = pgTable(
  "feature_flags",
  {
    key: text("key").primaryKey(),
    // "off" | "invited" | "everyone"
    mode: text("mode").notNull().default("off"),
    description: text("description"),
  },
  // Rows are typed by hand, so the database itself refuses a misspelled mode.
  (t) => [check("feature_flags_mode_check", sql`${t.mode} in ('off', 'invited', 'everyone')`)],
);

/** Who has a flag while its mode is "invited". Ignored in the other two modes. */
export const featureFlagUsers = pgTable(
  "feature_flag_users",
  {
    flagKey: text("flag_key")
      .notNull()
      .references(() => featureFlags.key, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.flagKey, t.userId] })],
);
