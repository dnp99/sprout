import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notificationPreferences } from "@/db/schema";
import { calendarDateIn, DEFAULT_TIME_ZONE } from "@/lib/calendar";

/** The sender's calendar day. Captures arrive from Siri or WhatsApp with no
 *  device clock, and the server runs in UTC, where a Toronto evening is already
 *  tomorrow. The saved notification time zone is the only one an account has;
 *  accounts without one use the same default. */
export async function captureToday(userId: string, now = new Date()): Promise<string> {
  const [row] = await getDb()
    .select({ timeZone: notificationPreferences.timeZone })
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId));
  return calendarDateIn(row?.timeZone ?? DEFAULT_TIME_ZONE, now);
}
