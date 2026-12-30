import type { announcements } from "@/db/schema";
import type { AppLocale } from "@/lib/locale";

type Announcement = typeof announcements.$inferSelect;

/** The announcement in this language. Title and body stay together: when either is missing,
 *  both are English. */
export function announcementCopy(row: Announcement, locale: AppLocale) {
  const [title, body] = {
    "en-CA": [row.title, row.body],
    "fr-CA": [row.titleFr, row.bodyFr],
    "zh-Hans": [row.titleZhHans, row.bodyZhHans],
    "zh-Hant": [row.titleZhHant, row.bodyZhHant],
  }[locale];
  return title && body ? { title, body } : { title: row.title, body: row.body };
}
