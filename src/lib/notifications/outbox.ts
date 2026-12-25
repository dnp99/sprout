import { and, eq, gt, ne } from "drizzle-orm";
import {
  groupMembers,
  notificationJobs,
  notificationPreferences,
  pushSubscriptions,
  sessions,
} from "@/db/schema";
import type { Transaction } from "@/lib/bank-sync/revocations";
import { calendarDateIn } from "@/lib/calendar";
import type { GroupTx } from "@/lib/groups/context";
import { bankEventKey, readBankNews } from "./bank-details";
import { afterQuietHours } from "./schedule";

/** Enqueue inside the ledger transaction, so retries and rollbacks cannot create phantom alerts. */
export async function queueGroupActivity(
  tx: GroupTx,
  groupId: string,
  actorId: string,
  eventId: string,
) {
  const [actor] = await tx.select().from(groupMembers).where(eq(groupMembers.id, actorId));
  if (!actor?.userId) return;
  const recipients = await tx
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .innerJoin(
      notificationPreferences,
      eq(notificationPreferences.userId, pushSubscriptions.userId),
    )
    .innerJoin(sessions, eq(sessions.id, pushSubscriptions.sessionId))
    .innerJoin(groupMembers, eq(groupMembers.userId, pushSubscriptions.userId))
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.status, "active"),
        ne(pushSubscriptions.userId, actor.userId),
        eq(notificationPreferences.groupActivity, true),
        gt(sessions.expiresAt, new Date()),
      ),
    );
  if (recipients.length)
    await tx
      .insert(notificationJobs)
      .values(
        recipients.map((s) => ({
          subscriptionId: s.id,
          groupId,
          kind: "group",
          dedupeKey: `group:${eventId}`,
        })),
      )
      .onConflictDoNothing();
}

/**
 * Tell the person's own devices what a sync brought, one alert per sync. Called
 * inside the sync's transaction with the time it stamped on its records.
 *
 * Purchases from before the bank was connected are history being loaded, which can
 * arrive over several syncs, so they are never announced.
 */
export async function queueBankActivity(
  tx: Transaction,
  userId: string,
  connectedAt: Date,
  at: Date,
) {
  const devices = await tx
    .select({ id: pushSubscriptions.id, timeZone: notificationPreferences.timeZone })
    .from(pushSubscriptions)
    .innerJoin(
      notificationPreferences,
      eq(notificationPreferences.userId, pushSubscriptions.userId),
    )
    .innerJoin(sessions, eq(sessions.id, pushSubscriptions.sessionId))
    .where(
      and(
        eq(pushSubscriptions.userId, userId),
        eq(notificationPreferences.bankActivity, true),
        gt(sessions.expiresAt, at),
      ),
    );
  if (!devices.length) return;
  const { timeZone } = devices[0];
  const event = { at, since: calendarDateIn(timeZone, connectedAt) };
  if (!(await readBankNews(tx, userId, event))) return;
  await tx
    .insert(notificationJobs)
    .values(
      devices.map(({ id }) => ({
        subscriptionId: id,
        kind: "bank",
        dedupeKey: bankEventKey(event),
        availableAt: afterQuietHours(at, timeZone),
      })),
    )
    .onConflictDoNothing();
}
