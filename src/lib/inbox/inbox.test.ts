import { expect, it } from "vitest";
import { formatTimeAgo } from "@/lib/format";
import { announcementCopy } from "./announcement";
import type { InboxItem } from "./dto";
import { inboxSections } from "./sections";
import { parseInboxUpdate } from "./validation";

const now = new Date("2026-10-05T12:00:00Z");

it("accepts only a known change up to a time that has passed", () => {
  const through = "2026-10-05T11:00:00.000Z";
  expect(parseInboxUpdate({ type: "read", through }, now)).toEqual({ type: "read", through });
  expect(parseInboxUpdate({ type: "clear", through }, now)?.type).toBe("clear");
  for (const value of [
    null,
    {},
    { type: "delete", through },
    { type: "read", through: "soon" },
    { type: "read", through: 5 },
    { type: "read", through: "2026-10-05T12:05:00Z" },
  ])
    expect(parseInboxUpdate(value, now)).toBeNull();
});

it("shows an announcement in one language, never half of each", () => {
  const row = {
    title: "Trends is faster",
    body: "Give it a try.",
    titleFr: "Tendances est plus rapide",
    bodyFr: null,
    titleZhHans: "趋势更快了",
    bodyZhHans: "试试看。",
  } as Parameters<typeof announcementCopy>[0];
  const english = { title: "Trends is faster", body: "Give it a try." };
  expect(announcementCopy(row, "en-CA")).toEqual(english);
  expect(announcementCopy(row, "fr-CA")).toEqual(english);
  expect(announcementCopy(row, "zh-Hant")).toEqual(english);
  expect(announcementCopy(row, "zh-Hans")).toEqual({ title: "趋势更快了", body: "试试看。" });
});

it("groups by the person's own days, leaving out empty groups", () => {
  // Local times, as the groups follow the person's clock.
  const noon = new Date(2026, 9, 15, 12);
  const at = (id: string, day: number, hour: number) =>
    ({ id, at: new Date(2026, 9, day, hour).toISOString() }) as InboxItem;
  const sections = (items: InboxItem[]) =>
    inboxSections(items, noon).map(({ key, rows }) => [key, rows.map(({ id }) => id)]);
  expect(
    sections([at("a", 15, 1), at("b", 14, 23), at("c", 9, 0), at("d", 8, 23), at("e", 1, 9)]),
  ).toEqual([
    ["today", ["a"]],
    ["thisWeek", ["b", "c"]],
    ["last30Days", ["d", "e"]],
  ]);
  expect(sections([at("d", 8, 23)])).toEqual([["last30Days", ["d"]]]);
  expect(sections([])).toEqual([]);
});

it("says how long ago something happened", () => {
  const ago = (minutes: number) =>
    formatTimeAgo(new Date(now.getTime() - minutes * 60_000), "en-CA", now);
  expect(ago(-2)).toBe("this minute");
  expect(ago(59)).toBe("59 minutes ago");
  expect(ago(60)).toBe("1 hour ago");
  expect(ago(1440)).toBe("1 day ago");
  expect(ago(4400)).toBe("3 days ago");
});
