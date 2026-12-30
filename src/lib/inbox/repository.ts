import { and, desc, eq, gt, gte, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { announcements, inboxProgress, notificationPreferences, users } from "@/db/schema";
import { DEFAULT_TIME_ZONE } from "@/lib/calendar";
import type { AppLocale } from "@/lib/locale";
import { readBankSyncNews } from "@/lib/notifications/bank-details";
import { readGroupNews } from "@/lib/notifications/group-details";
import { bankNotificationCopy, notificationCopy } from "@/lib/notifications/messages";
import { announcementCopy } from "./announcement";
import type { InboxItem, InboxUpdate } from "./dto";

const KEPT_DAYS = 30;
const MAX_ITEMS = 50;

/**
 * What the bell shows, newest first. Group and bank news is worked out from the records
 * themselves each time, so nothing financial is stored twice, and news about a deleted
 * record or a group the person left disappears by itself. It does not depend on push
 * notifications being on.
 */
export async function readInbox(
  userId: string,
  locale: AppLocale,
  now = new Date(),
): Promise<InboxItem[]> {
  const db = getDb();
  const [person] = await db
    .select({
      joinedAt: users.createdAt,
      timeZone: notificationPreferences.timeZone,
      readThrough: inboxProgress.readThrough,
      clearedThrough: inboxProgress.clearedThrough,
    })
    .from(users)
    .leftJoin(notificationPreferences, eq(notificationPreferences.userId, users.id))
    .leftJoin(inboxProgress, eq(inboxProgress.userId, users.id))
    .where(eq(users.id, userId));
  if (!person) return [];
  const read = person.readThrough?.getTime() ?? 0;
  const cleared = person.clearedThrough?.getTime() ?? 0;
  const since = new Date(Math.max(cleared, now.getTime() - KEPT_DAYS * 86_400_000));

  const [news, group, bank] = await Promise.all([
    db
      .select()
      .from(announcements)
      .where(
        and(
          gte(announcements.publishedAt, since),
          // What was new before someone signed up is not news to them.
          gte(announcements.publishedAt, person.joinedAt),
          lte(announcements.publishedAt, now),
          or(isNull(announcements.endsAt), gt(announcements.endsAt, now)),
        ),
      )
      .orderBy(desc(announcements.publishedAt))
      .limit(MAX_ITEMS),
    readGroupNews(userId, since, MAX_ITEMS),
    readBankSyncNews(userId, since, person.timeZone ?? DEFAULT_TIME_ZONE, MAX_ITEMS),
  ]);

  const items = [
    ...news.map((row) => ({
      id: `announcement:${row.id}`,
      kind: "announcement" as const,
      ...announcementCopy(row, locale),
      at: row.publishedAt,
      href: row.href,
    })),
    ...group.map(({ id, groupId, at, details }) => ({
      id: `group:${id}`,
      kind: "group" as const,
      ...notificationCopy(locale, details),
      at,
      href: `/groups/${groupId}/transactions`,
    })),
    ...bank.map(({ at, ...counts }) => ({
      id: `bank:${at.toISOString()}`,
      kind: "bank" as const,
      ...bankNotificationCopy(locale, counts),
      at,
      href: "/transactions",
    })),
  ];
  return (
    items
      // Compared here, in milliseconds: PostgreSQL keeps microseconds the browser never sees,
      // so an item would count as newer than its own time sent back.
      .filter(({ at }) => at.getTime() > cleared)
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, MAX_ITEMS)
      .map(({ at, ...item }) => ({
        ...item,
        at: at.toISOString(),
        unread: at.getTime() > read,
      }))
  );
}

/** Only ever moves forward, so an older tab cannot make news unread again. */
export async function updateInbox(userId: string, { type, through }: InboxUpdate) {
  const time = new Date(through);
  const column = type === "read" ? "readThrough" : "clearedThrough";
  await getDb()
    .insert(inboxProgress)
    .values({ userId, [column]: time })
    .onConflictDoUpdate({
      target: inboxProgress.userId,
      // greatest() skips a null.
      set: { [column]: sql`greatest(${inboxProgress[column]}, ${through}::timestamptz)` },
    });
}
