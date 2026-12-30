import { expect, it } from "vitest";
import { formatTimeAgo } from "@/lib/format";
import { announcementCopy } from "./announcement";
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

it("says briefly how long ago something happened", () => {
  const ago = (minutes: number) =>
    formatTimeAgo(new Date(now.getTime() - minutes * 60_000), "en-CA", now);
  expect(ago(-2)).toBe("this minute");
  expect(ago(59)).toMatch(/^59\s?min/);
  expect(ago(60)).toMatch(/^1\s?h/);
  expect(ago(1440)).toMatch(/^1\s?d/);
  expect(ago(4400)).toMatch(/^3\s?d/);
});
