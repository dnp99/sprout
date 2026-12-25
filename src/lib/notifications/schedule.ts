/** Calendar parts avoid fixed UTC offsets, so Sunday evening follows daylight saving. */
export function weeklyReminderKey(now: Date, timeZone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)?.value;
    // The hourly scheduler may be delayed; allow the same evening until midnight.
    if (part("weekday") !== "Sun" || Number(part("hour")) < 19) return null;
    return `weekly:${part("year")}-${part("month")}-${part("day")}`;
  } catch {
    return null;
  }
}

const QUIET_FROM = 22;
const QUIET_UNTIL = 8;

/** When an alert that can wait may be sent: now, or 8 am if it is night there.
 *  Banks mostly post overnight. A clock change that night can shift it by an hour. */
export function afterQuietHours(now: Date, timeZone: string): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const hour = part("hour");
  if (hour >= QUIET_UNTIL && hour < QUIET_FROM) return now;
  const minutes = ((QUIET_UNTIL - hour + 24) % 24) * 60 - part("minute");
  return new Date(now.getTime() + minutes * 60_000);
}
