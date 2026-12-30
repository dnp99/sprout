import type { InboxUpdate } from "./dto";

/** The database stamps the news and this server checks it; their clocks can differ a little. */
const CLOCK_SLACK_MS = 60_000;

/** Null for anything else. A time still to come would hide news nobody has seen. */
export function parseInboxUpdate(value: unknown, now = new Date()): InboxUpdate | null {
  if (!value || typeof value !== "object") return null;
  const { type, through } = value as Record<string, unknown>;
  if ((type !== "read" && type !== "clear") || typeof through !== "string") return null;
  const time = new Date(through).getTime();
  if (isNaN(time) || time > now.getTime() + CLOCK_SLACK_MS) return null;
  return { type, through: new Date(time).toISOString() };
}
