import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./schema";

/**
 * News for everyone, written by hand in Neon (docs/notification-bell.md). English is
 * required; a language left empty shows the English text.
 */
export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    titleFr: text("title_fr"),
    bodyFr: text("body_fr"),
    titleZhHans: text("title_zh_hans"),
    bodyZhHans: text("body_zh_hans"),
    titleZhHant: text("title_zh_hant"),
    bodyZhHant: text("body_zh_hant"),
    // A page of Sprout, such as "/trends". Null = nothing to open.
    href: text("href"),
    // A later time schedules it.
    publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
    // Null = it leaves with everything else, after 30 days.
    endsAt: timestamp("ends_at", { withTimezone: true }),
  },
  (t) => [
    index("announcements_published_idx").on(t.publishedAt),
    // Only pages of Sprout: "//host" would leave it.
    check("announcements_href_check", sql`${t.href} ~ '^/[a-z]'`),
  ],
);

/** How far each person has read and cleared the bell. Its items are never copied here. */
export const inboxProgress = pgTable("inbox_progress", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  readThrough: timestamp("read_through", { withTimezone: true }),
  clearedThrough: timestamp("cleared_through", { withTimezone: true }),
});
