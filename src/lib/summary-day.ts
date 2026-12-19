import { ledgerDay } from "./calendar";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Which day the summary treats as today. The client sends its local calendar
 *  day because the server only knows UTC. No zone is more than a day away from
 *  UTC, so anything further (or malformed) is a wrong clock and is ignored. */
export function summaryNow(today: string | null, now = new Date()): Date {
  if (!today || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return now;
  const day = ledgerDay(today);
  const serverDay = ledgerDay(now.toISOString().slice(0, 10));
  const distance = Math.abs(day.getTime() - serverDay.getTime());
  return distance <= DAY_MS ? day : now;
}
