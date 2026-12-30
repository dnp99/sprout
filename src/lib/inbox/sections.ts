import type { InboxItem } from "./dto";

export interface InboxSection {
  key: "today" | "thisWeek" | "last30Days";
  rows: InboxItem[];
}

/** The bell's items by age, newest first, leaving out empty groups. Days are the person's own
 *  calendar days, so last night is not "Today"; "This week" is today and the six days before. */
export function inboxSections(items: InboxItem[], now = new Date()): InboxSection[] {
  const daysBack = (days: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  const today = daysBack(0);
  const week = daysBack(6);
  const sections: InboxSection[] = [
    { key: "today", rows: [] },
    { key: "thisWeek", rows: [] },
    { key: "last30Days", rows: [] },
  ];
  for (const item of items) {
    const at = new Date(item.at);
    sections[at >= today ? 0 : at >= week ? 1 : 2].rows.push(item);
  }
  return sections.filter(({ rows }) => rows.length);
}
